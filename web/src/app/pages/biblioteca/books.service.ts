import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { API_URL } from '../../core/config';
export type BookStatus = 'por_leer' | 'leyendo' | 'en_pausa' | 'abandonado' | 'terminado';
export type ReadingAction = 'start' | 'pause' | 'resume' | 'abandon' | 'finish';
export interface Book {
  id: string;
  title: string;
  author: string;
  coverUrl: string | null;
  totalPages: number | null;
  archivedAt: string | null;
  reading: { status: BookStatus; currentPage: number | null };
}
export interface BookInput {
  title: string;
  author: string;
  coverUrl: string | null;
  totalPages: number | null;
}
@Injectable({ providedIn: 'root' })
export class BooksService {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_URL}/api/books`;
  listar(search: string, archived: boolean) {
    let params = new HttpParams();
    if (search) params = params.set('search', search);
    if (archived) params = params.set('includeArchived', 'true');
    return this.http.get<{ books: Book[] }>(this.url, { params });
  }
  guardar(book: BookInput, id?: string) {
    return id
      ? this.http.patch<{ book: Book }>(`${this.url}/${id}`, book)
      : this.http.post<{ book: Book }>(this.url, book);
  }
  estado(id: string, action: ReadingAction) {
    return this.http.patch(`${this.url}/${id}/status`, { action });
  }
  archivar(id: string) {
    return this.http.post(`${this.url}/${id}/archive`, {});
  }
  restaurar(id: string) {
    return this.http.post(`${this.url}/${id}/restore`, {});
  }
}
