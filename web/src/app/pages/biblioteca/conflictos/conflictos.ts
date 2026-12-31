import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { API_URL } from '../../../core/config';
import { BookCover } from '../../../ui/book-cover/book-cover';
import { Drawer } from '../../../ui/drawer/drawer';
import { Icon } from '../../../ui/icon/icon';
interface Version {
  id: string;
  title: string;
  author: string;
  coverUrl: string | null;
  totalPages: number | null;
}
interface Conflicto {
  origin_id: string;
  mine: Version;
  partner: Version;
}
@Component({
  selector: 'app-conflictos-libros',
  imports: [BookCover, Drawer, Icon],
  templateUrl: './conflictos.html',
  styleUrl: './conflictos.css',
})
export class Conflictos {
  private readonly http = inject(HttpClient);
  private readonly destroy = inject(DestroyRef);
  readonly actualizado = output<void>();
  readonly pendientes = signal<Conflicto[]>([]);
  readonly abierto = signal(false);
  readonly actual = signal<Conflicto | null>(null);
  readonly elegido = signal<Version | null>(null);
  readonly ocupado = signal(false);
  readonly error = signal('');
  readonly aviso = signal('');
  constructor() {
    this.cargar();
  }
  cargar(): void {
    this.ocupado.set(true);
    this.http
      .get<{ conflicts: Conflicto[] }>(`${API_URL}/api/book-conflicts`)
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: ({ conflicts }) => {
          this.pendientes.set(conflicts);
          this.ocupado.set(false);
        },
        error: () => {
          this.error.set('No pudimos consultar los cambios de los libros.');
          this.ocupado.set(false);
        },
      });
  }
  revisar(c: Conflicto): void {
    this.actual.set(c);
    this.elegido.set(null);
    this.error.set('');
  }
  cerrar(): void {
    if (!this.ocupado()) {
      this.abierto.set(false);
      this.actual.set(null);
      this.elegido.set(null);
    }
  }
  guardar(): void {
    const c = this.actual(),
      elegido = this.elegido();
    if (!c || !elegido || this.ocupado()) return;
    this.ocupado.set(true);
    this.error.set('');
    this.http
      .post(`${API_URL}/api/book-conflicts/${c.origin_id}/resolve`, {
        selectedId: elegido.id,
        mine: c.mine,
        partner: c.partner,
      })
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: () => {
          this.ocupado.set(false);
          this.actual.set(null);
          this.elegido.set(null);
          this.aviso.set('Versión compartida actualizada.');
          this.actualizado.emit();
          this.cargar();
        },
        error: (error: HttpErrorResponse) => {
          this.ocupado.set(false);
          if (error.status === 409) {
            this.actual.set(null);
            this.elegido.set(null);
            this.error.set(
              'Las versiones cambiaron o ya no están disponibles. Revisa la lista actualizada.',
            );
            this.cargar();
          } else this.error.set('No pudimos guardar la versión. Puedes reintentar.');
        },
      });
  }
}
