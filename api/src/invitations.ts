import { and, eq, gt, isNull, lte } from 'drizzle-orm';
import { getSession, sessionFailureResponse } from './auth';
import type { AppConfig } from './config';
import { ensureReader } from './db/books';
import { DatabaseNotConfiguredError, getDb, type Database } from './db/client';
import { invitations } from './db/schema';
import { errorResponse, isAllowedOrigin, jsonResponse } from './http';
import { withQueryTiming } from './timing';
import { decryptInvitationCode, encryptInvitationCode } from './invitation-crypto';

export interface InvitationDependencies {
  readonly database?: Database;
  readonly now?: () => Date;
}

// Se excluyen 0, 1, I, L y O; el muestreo por rechazo evita sesgo.
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const VALIDITY_MS = 48 * 60 * 60 * 1000;

export async function hashInvitationCode(raw: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function newCode(): Promise<{ code: string; hash: string }> {
  let raw = '';
  const ceiling = 256 - (256 % ALPHABET.length);
  while (raw.length < 16) {
    for (const byte of crypto.getRandomValues(new Uint8Array(16))) {
      if (byte < ceiling) raw += ALPHABET[byte % ALPHABET.length];
      if (raw.length === 16) break;
    }
  }
  const code = raw.match(/.{4}/g)!.join('-');
  const hash = await hashInvitationCode(raw);
  return { code, hash };
}

export async function withInvitation(
  request: Request,
  config: AppConfig,
  deps: InvitationDependencies,
  fn: (db: Database, readerId: string, cookies: readonly string[]) => Promise<Response>,
): Promise<Response> {
  if (request.method !== 'GET' && !isAllowedOrigin(request, config)) {
    return errorResponse(request, config, 'forbidden', 403);
  }
  const session = await getSession(request, config);
  if (session.status !== 'authenticated' || !session.user) {
    if (session.status === 'authenticated')
      return errorResponse(request, config, 'internal_error', 500);
    return sessionFailureResponse(request, config, session);
  }
  let db: Database;
  try {
    db = deps.database ?? getDb(config);
  } catch (error) {
    if (error instanceof DatabaseNotConfiguredError)
      return errorResponse(request, config, 'database_not_configured', 503);
    throw error;
  }
  const user = session.user;
  return withQueryTiming(request, async () => {
    await ensureReader(db, user);
    return fn(db, user.id, session.setCookies);
  });
}

export async function createInvitation(
  request: Request,
  config: AppConfig,
  deps: InvitationDependencies,
): Promise<Response> {
  return withInvitation(request, config, deps, async (db, readerId, cookies) => {
    const { code, hash } = await newCode();
    const now = deps.now?.() ?? new Date();
    const expiresAt = new Date(now.getTime() + VALIDITY_MS);
    const id = crypto.randomUUID();
    let encryptedCode: string;
    try {
      encryptedCode = await encryptInvitationCode(code, config.inviteCodeKey, readerId, id);
    } catch {
      console.error(
        'No se pudo cifrar la invitación: verifica INVITE_CODE_KEY (32 bytes en base64).',
      );
      return errorResponse(
        request,
        config,
        'invitation_unavailable',
        503,
        'No se pudo generar la invitación.',
      );
    }
    const [created] = await db
      .insert(invitations)
      .values({ id, inviterId: readerId, codeHash: hash, encryptedCode, createdAt: now, expiresAt })
      .onConflictDoUpdate({
        target: invitations.inviterId,
        set: {
          id,
          codeHash: hash,
          encryptedCode,
          createdAt: now,
          expiresAt,
          cancelledAt: null,
          usedAt: null,
        },
      })
      .returning({
        id: invitations.id,
        createdAt: invitations.createdAt,
        expiresAt: invitations.expiresAt,
      });
    if (!created) throw new Error('No se pudo crear la invitación');
    return jsonResponse(
      request,
      config,
      {
        invitation: { ...created, code },
        message: 'Al generar una invitación nueva, el código anterior deja de funcionar.',
      },
      201,
      cookies,
    );
  });
}

export async function getInvitation(
  request: Request,
  config: AppConfig,
  deps: InvitationDependencies,
): Promise<Response> {
  return withInvitation(request, config, deps, async (db, readerId, cookies) => {
    const now = deps.now?.() ?? new Date();
    await db
      .update(invitations)
      .set({ encryptedCode: null })
      .where(and(eq(invitations.inviterId, readerId), lte(invitations.expiresAt, now)));
    const [invitation] = await db
      .select({
        id: invitations.id,
        createdAt: invitations.createdAt,
        expiresAt: invitations.expiresAt,
        encryptedCode: invitations.encryptedCode,
      })
      .from(invitations)
      .where(
        and(
          eq(invitations.inviterId, readerId),
          isNull(invitations.cancelledAt),
          isNull(invitations.usedAt),
          gt(invitations.expiresAt, now),
        ),
      )
      .limit(1);
    if (!invitation) return jsonResponse(request, config, { invitation: null }, 200, cookies);
    const { encryptedCode, ...publicInvitation } = invitation;
    let code: string | undefined;
    if (encryptedCode) {
      try {
        code = await decryptInvitationCode(
          encryptedCode,
          config.inviteCodeKey,
          readerId,
          invitation.id,
        );
      } catch {
        /* Legacy or unreadable ciphertext must not fail the request. */
      }
      if (code) {
        const checkTime = deps.now?.() ?? new Date();
        const [stillCurrent] = await db
          .select({ id: invitations.id })
          .from(invitations)
          .where(
            and(
              eq(invitations.id, invitation.id),
              eq(invitations.inviterId, readerId),
              eq(invitations.encryptedCode, encryptedCode),
              isNull(invitations.cancelledAt),
              isNull(invitations.usedAt),
              gt(invitations.expiresAt, checkTime),
            ),
          )
          .limit(1);
        if (!stillCurrent) return jsonResponse(request, config, { invitation: null }, 200, cookies);
      }
    }
    return jsonResponse(
      request,
      config,
      { invitation: { ...publicInvitation, ...(code ? { code } : {}) } },
      200,
      cookies,
    );
  });
}

export async function cancelInvitation(
  request: Request,
  config: AppConfig,
  deps: InvitationDependencies,
): Promise<Response> {
  return withInvitation(request, config, deps, async (db, readerId, cookies) => {
    const now = deps.now?.() ?? new Date();
    const [cancelled] = await db
      .update(invitations)
      .set({ cancelledAt: now, encryptedCode: null })
      .where(
        and(
          eq(invitations.inviterId, readerId),
          isNull(invitations.cancelledAt),
          isNull(invitations.usedAt),
          gt(invitations.expiresAt, now),
        ),
      )
      .returning({ id: invitations.id });
    if (!cancelled)
      return errorResponse(
        request,
        config,
        'invitation_not_found',
        404,
        'No tienes una invitación pendiente.',
      );
    return jsonResponse(request, config, { ok: true }, 200, cookies);
  });
}
