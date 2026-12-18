import { and, eq, gt, isNull } from 'drizzle-orm';
import { getSession, sessionFailureResponse } from './auth';
import type { AppConfig } from './config';
import { ensureReader } from './db/books';
import { DatabaseNotConfiguredError, getDb, type Database } from './db/client';
import { invitations } from './db/schema';
import { errorResponse, isAllowedOrigin, jsonResponse } from './http';
import { withQueryTiming } from './timing';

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
    const [created] = await db
      .insert(invitations)
      .values({ id, inviterId: readerId, codeHash: hash, createdAt: now, expiresAt })
      .onConflictDoUpdate({
        target: invitations.inviterId,
        set: { id, codeHash: hash, createdAt: now, expiresAt, cancelledAt: null, usedAt: null },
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
    const [invitation] = await db
      .select({
        id: invitations.id,
        createdAt: invitations.createdAt,
        expiresAt: invitations.expiresAt,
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
    return jsonResponse(request, config, { invitation: invitation ?? null }, 200, cookies);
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
      .set({ cancelledAt: now })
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
