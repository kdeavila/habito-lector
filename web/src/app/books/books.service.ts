import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, throwError } from 'rxjs';

export type BookStatus = 'por_leer' | 'leyendo' | 'en_pausa' | 'abandonado' | 'terminado';

export type ReadingAction = 'start' | 'pause' | 'resume' | 'abandon' | 'finish';

export interface BookReading {
  readonly status: BookStatus;
  readonly currentPage: number | null;
  readonly startedAt: string | null;
  readonly pausedAt: string | null;
  readonly abandonedAt: string | null;
  readonly finishedAt: string | null;
  readonly updatedAt: string | null;
}

export interface LibraryBook {
  readonly id: string;
  readonly title: string;
  readonly author: string;
  readonly coverUrl: string | null;
  readonly totalPages: number | null;
  readonly archivedAt: string | null;
  readonly createdBy: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly reading: BookReading;
}

export interface BookInput {
  readonly title: string;
  readonly author: string;
  readonly coverUrl: string | null;
  readonly totalPages: number | null;
}

export type BookUpdate = Partial<BookInput>;

export interface BookFilters {
  readonly status?: BookStatus;
  readonly search?: string;
  readonly includeArchived?: boolean;
}

interface BooksResponse {
  readonly books: LibraryBook[];
}

interface BookResponse {
  readonly book: LibraryBook;
}

export class BookRequestError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'BookRequestError';
  }
}

@Injectable({ providedIn: 'root' })
export class BooksService {
  private readonly http = inject(HttpClient);

  list(filters: BookFilters = {}): Observable<LibraryBook[]> {
    let params = new HttpParams();
    if (filters.status) params = params.set('status', filters.status);
    if (filters.search?.trim()) params = params.set('search', filters.search.trim());
    if (filters.includeArchived) params = params.set('includeArchived', 'true');

    return this.http.get<BooksResponse>('/api/books', { params }).pipe(
      map((res) => res.books),
      catchError((error: unknown) => throwError(() => this.toError(error))),
    );
  }

  create(input: BookInput): Observable<LibraryBook> {
    return this.http.post<BookResponse>('/api/books', input).pipe(
      map((res) => res.book),
      catchError((error: unknown) => throwError(() => this.toError(error))),
    );
  }

  update(bookId: string, update: BookUpdate): Observable<LibraryBook> {
    return this.http.patch<BookResponse>(`/api/books/${bookId}`, update).pipe(
      map((res) => res.book),
      catchError((error: unknown) => throwError(() => this.toError(error))),
    );
  }

  archive(bookId: string): Observable<LibraryBook> {
    return this.http.post<BookResponse>(`/api/books/${bookId}/archive`, {}).pipe(
      map((res) => res.book),
      catchError((error: unknown) => throwError(() => this.toError(error))),
    );
  }

  restore(bookId: string): Observable<LibraryBook> {
    return this.http.post<BookResponse>(`/api/books/${bookId}/restore`, {}).pipe(
      map((res) => res.book),
      catchError((error: unknown) => throwError(() => this.toError(error))),
    );
  }

  setStatus(bookId: string, action: ReadingAction): Observable<LibraryBook> {
    return this.http.patch<BookResponse>(`/api/books/${bookId}/status`, { action }).pipe(
      map((res) => res.book),
      catchError((error: unknown) => throwError(() => this.toError(error))),
    );
  }

  private toError(error: unknown): BookRequestError {
    if (error instanceof BookRequestError) return error;

    if (error instanceof HttpErrorResponse) {
      if (error.status === 0) {
        return new BookRequestError(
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
        return new BookRequestError(serverMessage, code, error.status);
      }
      if (error.status === 401) {
        return new BookRequestError('Tu sesión venció. Vuelve a entrar.', code, 401);
      }
      if (error.status >= 500) {
        return new BookRequestError(
          'El servicio no respondió a tiempo. Inténtalo de nuevo.',
          code,
          error.status,
        );
      }
      return new BookRequestError(
        'No pudimos completar la acción. Inténtalo de nuevo.',
        code,
        error.status,
      );
    }

    return new BookRequestError(
      'No pudimos completar la acción. Inténtalo de nuevo.',
      'unknown',
      0,
    );
  }
}
