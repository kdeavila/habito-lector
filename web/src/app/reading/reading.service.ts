import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, throwError } from 'rxjs';

export interface ReadingSessionBook {
  readonly id: string;
  readonly title: string;
  readonly author: string;
  readonly coverUrl: string | null;
  readonly totalPages: number | null;
  readonly archivedAt: string | null;
}

export interface ReadingSession {
  readonly id: string;
  readonly readerId: string;
  readonly bookId: string;
  readonly sessionDate: string;
  readonly pages: number | null;
  readonly minutes: number | null;
  readonly lastPage: number | null;
  readonly comment: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly book: ReadingSessionBook;
}

export interface CreateReadingSessionInput {
  readonly bookId: string;
  readonly sessionDate: string;
  readonly pages?: number | null;
  readonly minutes?: number | null;
  readonly lastPage?: number | null;
  readonly comment?: string | null;
}

export interface UpdateReadingSessionInput {
  readonly sessionDate?: string;
  readonly pages?: number | null;
  readonly minutes?: number | null;
  readonly lastPage?: number | null;
  readonly comment?: string | null;
}

export interface ReadingStats {
  readonly readingDays: number;
  readonly currentPositionByBook: Readonly<Record<string, string | null>>;
}

interface SessionsResponse {
  readonly sessions: ReadingSession[];
}

interface SessionResponse {
  readonly session: ReadingSession;
}

interface RawStatsResponse {
  readonly readingDays: number | string;
  readonly currentPositionByBook: Record<string, string | null>;
}

export class ReadingRequestError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'ReadingRequestError';
  }
}

@Injectable({ providedIn: 'root' })
export class ReadingService {
  private readonly http = inject(HttpClient);

  listSessions(bookId?: string): Observable<ReadingSession[]> {
    let params = new HttpParams();
    if (bookId) params = params.set('bookId', bookId);

    return this.http.get<SessionsResponse>('/api/reading-sessions', { params }).pipe(
      map((res) => res.sessions),
      catchError((error: unknown) => throwError(() => this.toError(error))),
    );
  }

  createSession(input: CreateReadingSessionInput): Observable<ReadingSession> {
    return this.http.post<SessionResponse>('/api/reading-sessions', input).pipe(
      map((res) => res.session),
      catchError((error: unknown) => throwError(() => this.toError(error))),
    );
  }

  updateSession(
    sessionId: string,
    input: UpdateReadingSessionInput,
  ): Observable<ReadingSession> {
    return this.http.patch<SessionResponse>(`/api/reading-sessions/${sessionId}`, input).pipe(
      map((res) => res.session),
      catchError((error: unknown) => throwError(() => this.toError(error))),
    );
  }

  deleteSession(sessionId: string): Observable<void> {
    return this.http.delete<{ ok: boolean }>(`/api/reading-sessions/${sessionId}`).pipe(
      map(() => undefined),
      catchError((error: unknown) => throwError(() => this.toError(error))),
    );
  }

  getStats(): Observable<ReadingStats> {
    return this.http.get<RawStatsResponse>('/api/reading-stats').pipe(
      map((res) => ({
        readingDays: Number(res.readingDays ?? 0),
        currentPositionByBook: res.currentPositionByBook ?? {},
      })),
      catchError((error: unknown) => throwError(() => this.toError(error))),
    );
  }

  private toError(error: unknown): ReadingRequestError {
    if (error instanceof ReadingRequestError) return error;

    if (error instanceof HttpErrorResponse) {
      if (error.status === 0) {
        return new ReadingRequestError(
          'No pudimos conectar con el servicio. Inténtalo de nuevo.',
          'network',
          0,
        );
      }

      const payload: unknown = error.error;
      const errObj =
        payload && typeof payload === 'object'
          ? (payload as { error?: { code?: unknown; message?: unknown } }).error
          : undefined;
      const code = typeof errObj?.code === 'string' ? errObj.code : 'request_failed';
      const serverMessage = typeof errObj?.message === 'string' ? errObj.message : null;

      if (serverMessage) {
        return new ReadingRequestError(serverMessage, code, error.status);
      }
      if (error.status === 401) {
        return new ReadingRequestError('Tu sesión venció. Vuelve a entrar.', code, 401);
      }
      if (error.status >= 500) {
        return new ReadingRequestError(
          'El servicio no respondió a tiempo. Inténtalo de nuevo.',
          code,
          error.status,
        );
      }
      return new ReadingRequestError(
        'No pudimos guardar el registro. Inténtalo de nuevo.',
        code,
        error.status,
      );
    }

    return new ReadingRequestError(
      'No pudimos guardar el registro. Inténtalo de nuevo.',
      'unknown',
      0,
    );
  }
}
