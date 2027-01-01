import { Accompaniment } from '../../ui/accompaniment/accompaniment';
import { Menu, MenuItem, MenuTrigger } from '../../ui/menu/menu';
import { HttpClient } from '@angular/common/http';
import { Component, Injectable, OnDestroy, computed, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin, takeUntil, Subject } from 'rxjs';
import { API_URL } from '../../core/config';
import { RegistroLecturaService } from '../../core/registro-lectura.service';
import { SessionService } from '../../core/session.service';
import { RitualService, fraseRitual } from '../../core/ritual.service';
import { Book, BooksService } from '../biblioteca/books.service';
import { BookCover } from '../../ui/book-cover/book-cover';
import { DayMark } from '../../ui/day-mark/day-mark';
import { StatBlock } from '../../ui/stat-block/stat-block';
import { TintPanel } from '../../ui/tint-panel/tint-panel';
import { Shelf } from './shelf';
import { ParejaService } from '../../core/pareja.service';
import { semanaActual, hoyBogota, saludoBogota } from './fechas';

interface Lectura {
  bookId: string;
  sessionDate: string;
  createdAt: string;
}
interface Estadisticas {
  readingDays: number | string;
  currentPositionByBook: Record<string, number | null>;
}
@Injectable({ providedIn: 'root' })
export class SeleccionLibro {
  usuario = '';
  libro = '';
}

@Component({
  selector: 'app-inicio',
  imports: [
    Accompaniment,
    RouterLink,
    BookCover,
    DayMark,
    StatBlock,
    TintPanel,
    Shelf,
    Menu,
    MenuItem,
    MenuTrigger,
  ],
  templateUrl: './inicio.html',
  styleUrl: './inicio.css',
})
export class Inicio implements OnDestroy {
  readonly registro = inject(RegistroLecturaService);
  private version = 0;
  private readonly http = inject(HttpClient);
  private readonly books = inject(BooksService);
  private readonly sesion = inject(SessionService);
  private readonly rituales = inject(RitualService);
  readonly fraseRitual = signal('');
  private readonly seleccion = inject(SeleccionLibro);
  private readonly destroyed = new Subject<void>();
  private readonly reloj = setInterval(() => {
    const ahora = new Date();
    this.hoy.set(hoyBogota(ahora));
    this.saludo.set(saludoBogota(ahora));
  }, 60000);
  readonly cargando = signal(true);
  readonly error = signal(false);
  readonly libros = signal<Book[]>([]);
  readonly lecturas = signal<Lectura[]>([]);
  readonly estadisticas = signal<Estadisticas | null>(null);
  readonly seleccionado = signal('');
  readonly hoy = signal(hoyBogota());
  readonly nombre = computed(() => this.sesion.usuario()?.name.trim().split(/\s+/)[0] || '');
  readonly leyendo = computed(() => this.libros().filter((l) => l.reading.status === 'leyendo'));
  readonly libroActual = computed(
    () => this.leyendo().find((l) => l.id === this.seleccionado()) ?? null,
  );
  readonly dias = computed(() =>
    semanaActual(this.hoy(), new Set(this.lecturas().map((l) => l.sessionDate.slice(0, 10)))),
  );
  readonly pareja = inject(ParejaService);
  readonly saludo = signal(saludoBogota(new Date()));
  readonly leidoHoy = computed(() =>
    this.lecturas().some((l) => l.sessionDate.slice(0, 10) === this.hoy()),
  );
  readonly fechaTexto = computed(() => {
    const fecha = new Date(`${this.hoy()}T12:00:00Z`);
    const texto = new Intl.DateTimeFormat('es-CO', {
      timeZone: 'America/Bogota',
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }).format(fecha);
    return texto.charAt(0).toLocaleUpperCase('es') + texto.slice(1);
  });
  readonly posicion = computed(() => {
    const libro = this.libroActual();
    return libro
      ? (this.estadisticas()?.currentPositionByBook[libro.id] ?? libro.reading.currentPage)
      : null;
  });
  readonly diasLectores = computed(() => Number(this.estadisticas()?.readingDays ?? 0));
  readonly nombresDias = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
  constructor() {
    if (this.sesion.usuario())
      this.pareja
        .consultar()
        .pipe(takeUntil(this.destroyed))
        .subscribe({ error: () => undefined });
    this.cargar();
    this.rituales
      .consultar()
      .pipe(takeUntil(this.destroyed))
      .subscribe({
        next: ({ ritual }) => this.fraseRitual.set(ritual ? fraseRitual(ritual) : ''),
        error: () => this.fraseRitual.set(''),
      });
    effect(() => {
      const version = this.registro.ultimoRegistro();
      if (version !== this.version) {
        this.version = version;
        this.cargar(true);
      }
    });
  }
  cargar(silencioso = false): void {
    if (!silencioso) this.cargando.set(true);
    this.error.set(false);
    this.hoy.set(hoyBogota());
    forkJoin({
      libros: this.books.listar('', false),
      lecturas: this.http.get<{ sessions: Lectura[] }>(`${API_URL}/api/reading-sessions`),
      estadisticas: this.http.get<Estadisticas>(`${API_URL}/api/reading-stats`),
    })
      .pipe(takeUntil(this.destroyed))
      .subscribe({
        next: ({ libros, lecturas, estadisticas }) => {
          this.libros.set(libros.books);
          this.lecturas.set(lecturas.sessions);
          this.estadisticas.set(estadisticas);
          const usuario = this.sesion.usuario()?.id ?? '';
          if (this.seleccion.usuario !== usuario) {
            this.seleccion.usuario = usuario;
            this.seleccion.libro = '';
          }
          const activos = libros.books.filter((l) => l.reading.status === 'leyendo');
          const reciente = [...lecturas.sessions]
            .sort(
              (a, b) =>
                b.sessionDate.localeCompare(a.sessionDate) ||
                b.createdAt.localeCompare(a.createdAt),
            )
            .find((l) => activos.some((b) => b.id === l.bookId));
          const elegido =
            activos.find((l) => l.id === this.seleccion.libro)?.id ??
            reciente?.bookId ??
            activos[0]?.id ??
            '';
          this.seleccionado.set(elegido);
          this.cargando.set(false);
        },
        error: () => {
          this.error.set(true);
          this.cargando.set(false);
        },
      });
  }
  elegir(libro: Book): void {
    this.seleccion.libro = libro.id;
    this.seleccionado.set(libro.id);
  }
  ngOnDestroy(): void {
    clearInterval(this.reloj);
    this.destroyed.next();
    this.destroyed.complete();
  }
}
