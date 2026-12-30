import { Icon } from '../../ui/icon/icon';
import { Chip } from '../../ui/chip/chip';
import { ParejaService } from '../../core/pareja.service';
import { PageHeader } from '../../ui/page-header/page-header';
import { HttpClient } from '@angular/common/http';
import { Component, OnDestroy, computed, effect, inject, signal } from '@angular/core';
import { catchError, forkJoin, of, Subject, takeUntil } from 'rxjs';
import { API_URL } from '../../core/config';
import { RegistroLecturaService } from '../../core/registro-lectura.service';
import { Book, BooksService } from '../biblioteca/books.service';
import { crearCatalogo, SesionLogro } from './catalogo';

@Component({
  imports: [Icon, PageHeader, Chip],
  selector: 'app-logros',
  templateUrl: './logros.html',
  styleUrl: './logros.css',
})
export class Logros implements OnDestroy {
  private readonly http = inject(HttpClient);
  private readonly books = inject(BooksService);
  private readonly registro = inject(RegistroLecturaService);
  private readonly destroyed = new Subject<void>();
  private version = 0;
  private requestId = 0;
  readonly pareja = inject(ParejaService);
  readonly cargando = signal(true);
  readonly error = signal(false);
  readonly sesiones = signal<SesionLogro[] | null>(null);
  readonly libros = signal<Book[] | null>(null);
  readonly grupos = computed(() => crearCatalogo(this.sesiones(), this.libros()));
  readonly reunidos = computed(
    () =>
      this.grupos()
        .flatMap((grupo) => grupo.logros)
        .filter((logro) => logro.estado === 'desbloqueado').length,
  );
  constructor() {
    this.pareja
      .consultar()
      .pipe(takeUntil(this.destroyed))
      .subscribe({ error: () => undefined });
    this.cargar();
    effect(() => {
      const v = this.registro.ultimoRegistro();
      if (v !== this.version) {
        this.version = v;
        this.cargar(true);
      }
    });
  }
  cargar(silencioso = false): void {
    const id = ++this.requestId;
    if (!silencioso) this.cargando.set(true);
    this.error.set(false);
    forkJoin({
      sesiones: this.http
        .get<{ sessions: SesionLogro[] }>(`${API_URL}/api/reading-sessions`)
        .pipe(catchError(() => of(null))),
      libros: this.books.listar('', true).pipe(catchError(() => of(null))),
    })
      .pipe(takeUntil(this.destroyed))
      .subscribe(({ sesiones, libros }) => {
        if (id !== this.requestId) return;
        this.sesiones.set(sesiones?.sessions ?? null);
        this.libros.set(libros?.books ?? null);
        this.error.set(sesiones === null || libros === null);
        this.cargando.set(false);
      });
  }
  ngOnDestroy(): void {
    this.destroyed.next();
    this.destroyed.complete();
  }
}
