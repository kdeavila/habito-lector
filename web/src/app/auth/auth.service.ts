import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import {
  Observable,
  catchError,
  finalize,
  map,
  of,
  shareReplay,
  switchMap,
  tap,
  throwError,
} from 'rxjs';

export interface AuthUser {
  readonly id: string;
  readonly email: string;
  readonly name: string;
}

export type AuthStatus = 'unknown' | 'authenticated' | 'anonymous' | 'unavailable';

export type AuthNotice = 'expired' | 'signed-out' | null;

export type AuthErrorCode =
  | 'invalid_credentials'
  | 'email_taken'
  | 'invalid_input'
  | 'forbidden'
  | 'rate_limited'
  | 'upstream_unavailable'
  | 'network'
  | 'auth_error';

export class AuthRequestError extends Error {
  constructor(
    readonly code: AuthErrorCode,
    readonly status: number,
  ) {
    super(code);
    this.name = 'AuthRequestError';
  }
}

export interface Credentials {
  readonly email: string;
  readonly password: string;
}

export interface SignUpInput extends Credentials {
  readonly name: string;
}

interface MeResponse {
  readonly user: AuthUser;
}

const SESSION_TTL_MS = 60_000;

const KNOWN_CODES: readonly AuthErrorCode[] = [
  'invalid_credentials',
  'email_taken',
  'invalid_input',
  'forbidden',
  'rate_limited',
  'upstream_unavailable',
  'network',
  'auth_error',
];

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);

  private readonly userState = signal<AuthUser | null>(null);
  private readonly statusState = signal<AuthStatus>('unknown');
  private readonly noticeState = signal<AuthNotice>(null);

  private sessionRequest: Observable<AuthStatus> | null = null;
  private lastCheckedAt = 0;
  private hadSession = false;

  readonly user = this.userState.asReadonly();
  readonly status = this.statusState.asReadonly();
  readonly notice = this.noticeState.asReadonly();

  ensureSession(force = false): Observable<AuthStatus> {
    const current = this.statusState();

    if (!force) {
      if (current === 'authenticated' && Date.now() - this.lastCheckedAt < SESSION_TTL_MS) {
        return of(current);
      }
      if (current === 'anonymous' || current === 'unavailable') {
        return of(current);
      }
    }

    if (this.sessionRequest) return this.sessionRequest;

    const wasAuthenticated = this.hadSession;

    this.sessionRequest = this.http.get<MeResponse>('/api/me').pipe(
      tap((response) => {
        this.userState.set(response.user);
        this.statusState.set('authenticated');
        this.hadSession = true;
        this.lastCheckedAt = Date.now();
      }),
      map(() => 'authenticated' as const),
      catchError((error: unknown) => {
        if (error instanceof HttpErrorResponse && error.status === 401) {
          this.userState.set(null);
          this.statusState.set('anonymous');
          this.hadSession = false;
          this.lastCheckedAt = 0;
          if (wasAuthenticated) this.noticeState.set('expired');
          return of('anonymous' as const);
        }

        this.statusState.set('unavailable');
        return of('unavailable' as const);
      }),
      finalize(() => {
        this.sessionRequest = null;
      }),
      shareReplay({ bufferSize: 1, refCount: false }),
    );

    return this.sessionRequest;
  }

  signIn(credentials: Credentials): Observable<void> {
    this.clearNotice();

    return this.http.post<void>('/api/auth/sign-in/email', credentials).pipe(
      switchMap(() => this.ensureSession(true)),
      switchMap((status) => {
        if (status === 'authenticated') return of(undefined);
        if (status === 'unavailable') {
          return throwError(() => new AuthRequestError('network', 0));
        }
        return throwError(() => new AuthRequestError('auth_error', 401));
      }),
      catchError((error: unknown) => throwError(() => this.toError(error))),
    );
  }

  signUp(input: SignUpInput): Observable<void> {
    this.clearNotice();

    return this.http.post<void>('/api/auth/sign-up/email', input).pipe(
      switchMap(() => this.ensureSession(true)),
      switchMap((status) => {
        if (status === 'authenticated') return of(undefined);
        if (status === 'unavailable') {
          return throwError(() => new AuthRequestError('network', 0));
        }
        return throwError(() => new AuthRequestError('auth_error', 401));
      }),
      catchError((error: unknown) => throwError(() => this.toError(error))),
    );
  }

  signOut(): Observable<void> {
    return this.http.post<void>('/api/auth/sign-out', {}).pipe(
      map(() => {
        this.reset('signed-out');
      }),
      catchError((error: unknown) => {
        if (error instanceof HttpErrorResponse && error.status === 401) {
          this.reset('signed-out');
          return of(undefined);
        }
        return throwError(() => this.toError(error));
      }),
    );
  }

  clearNotice(): void {
    this.noticeState.set(null);
  }

  private reset(notice: AuthNotice): void {
    this.userState.set(null);
    this.statusState.set('anonymous');
    this.noticeState.set(notice);
    this.hadSession = false;
    this.lastCheckedAt = 0;
  }

  private toError(error: unknown): AuthRequestError {
    if (error instanceof AuthRequestError) return error;

    if (error instanceof HttpErrorResponse) {
      if (error.status === 0) return new AuthRequestError('network', 0);

      const payload: unknown = error.error;
      const code =
        payload && typeof payload === 'object'
          ? (payload as { error?: { code?: unknown } }).error?.code
          : undefined;

      return new AuthRequestError(this.mapCode(code, error.status), error.status);
    }

    return new AuthRequestError('auth_error', 0);
  }

  private mapCode(code: unknown, status: number): AuthErrorCode {
    if (typeof code === 'string' && KNOWN_CODES.includes(code as AuthErrorCode)) {
      return code as AuthErrorCode;
    }
    if (status === 429) return 'rate_limited';
    if (status >= 500) return 'upstream_unavailable';
    if (status === 401) return 'invalid_credentials';
    if (status === 403) return 'forbidden';
    return 'auth_error';
  }
}
