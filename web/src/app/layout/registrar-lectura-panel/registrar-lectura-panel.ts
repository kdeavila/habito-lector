import { Icon } from '../../ui/icon/icon';
import { DayMark } from '../../ui/day-mark/day-mark';
import { OptionCards } from '../../ui/option-cards/option-cards';
import { FormError } from '../../ui/form-error/form-error';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  HostListener,
  OnDestroy,
  OnInit,
  computed,
  effect,
  untracked,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin, Subject, switchMap, takeUntil } from 'rxjs';
import { API_URL } from '../../core/config';
import { RegistroLecturaService } from '../../core/registro-lectura.service';
import { Book, BooksService } from '../../pages/biblioteca/books.service';
import { BookCover } from '../../ui/book-cover/book-cover';
import { ConfirmDialog } from '../../ui/confirm-dialog/confirm-dialog';
import { Drawer } from '../../ui/drawer/drawer';
import { mensajeExito, opcionesFecha } from './fechas-registro';
import { CampoDetalle, validarDetalles } from './validacion';

interface Lectura {
  bookId: string;
  sessionDate: string;
  createdAt: string;
}
interface Estadisticas {
  readingDays: number | string;
}
@Component({
  selector: 'app-registrar-lectura-panel',
  imports: [Icon, DayMark, OptionCards, FormsModule, BookCover, Drawer, ConfirmDialog, FormError],
  templateUrl: './registrar-lectura-panel.html',
  styleUrl: './registrar-lectura-panel.css',
})
export class RegistrarLecturaPanel implements OnInit, OnDestroy {
  readonly registro = inject(RegistroLecturaService);
  private readonly http = inject(HttpClient);
  private readonly books = inject(BooksService);
  private readonly destroyed = new Subject<void>();
  private timer?: ReturnType<typeof setInterval>;
  readonly libros = signal<Book[]>([]);
  readonly libroId = signal('');
  readonly opciones = signal(this.fechasRegistro());
  readonly fecha = signal(this.opciones()[0]?.fecha ?? '');
  readonly destino = computed(
    () =>
      ({
        inicio: 'Inicio',
        biblioteca: 'Biblioteca',
        duelos: 'Duelos',
      })[this.registro.solicitud()?.origen ?? 'inicio'],
  );
  readonly avisoFecha = signal(false);
  readonly cargando = signal(true);
  readonly enviando = signal(false);
  readonly error = signal('');
  readonly elegir = signal(false);
  readonly detalles = signal(false);
  readonly descartar = signal(false);
  readonly guardado = signal(false);
  readonly exito = signal(false);
  readonly mensaje = signal('');
  readonly resultadoFecha = signal('');
  readonly resultadoEtiqueta = signal('');
  readonly dias = signal(0);
  private anteriores = 0;
  paginas = '';
  ultima = '';
  minutos = '';
  comentario = '';
  readonly tocados = signal<Partial<Record<CampoDetalle, boolean>>>({});
  private libroInicial = '';
  private fechaInicial = this.fecha();
  readonly libro = computed(() => this.libros().find((l) => l.id === this.libroId()) ?? null);
  readonly sello = computed(() => {
    const fecha = this.resultadoFecha();
    if (!fecha) return { dia: '', mes: '' };
    const d = new Date(`${fecha}T12:00:00Z`);
    return {
      dia: String(d.getUTCDate()),
      mes: new Intl.DateTimeFormat('es-CO', { timeZone: 'UTC', month: 'short' })
        .format(d)
        .replace(/\./g, '')
        .toLocaleUpperCase('es'),
    };
  });
  constructor() {
    effect(() => {
      const solicitud = this.registro.solicitud();
      if (solicitud?.origen === 'duelos') untracked(() => this.actualizarFechas());
    });
  }
  ngOnInit(): void {
    this.cargar();
    if (this.registro.solicitud()?.origen !== 'duelos') {
      this.timer = setInterval(() => this.actualizarFechas(), 60000);
    }
  }
  ngOnDestroy(): void {
    clearInterval(this.timer);
    this.destroyed.next();
    this.destroyed.complete();
  }
  @HostListener('window:focus') volverFoco(): void {
    this.actualizarFechas();
  }
  actualizarFechas(): void {
    const actuales = this.fechasRegistro();
    this.opciones.set(actuales);
    if (!this.guardado() && !actuales.some((o) => o.fecha === this.fecha())) {
      this.fecha.set(actuales[0]?.fecha ?? '');
      this.avisoFecha.set(true);
    }
  }
  private fechasRegistro() {
    const solicitud = this.registro.solicitud();
    if (solicitud?.origen !== 'duelos') return opcionesFecha();
    const { desde, hasta, ahora } = solicitud.semana;
    return opcionesFecha(new Date(ahora)).filter(({ fecha }) => fecha >= desde && fecha <= hasta);
  }

  cargar(): void {
    this.cargando.set(true);
    this.error.set('');
    forkJoin({
      libros: this.books.listar('', false),
      lecturas: this.http.get<{ sessions: Lectura[] }>(`${API_URL}/api/reading-sessions`),
    })
      .pipe(takeUntil(this.destroyed))
      .subscribe({
        next: ({ libros, lecturas }) => {
          const activos = libros.books.filter((l) => l.reading.status === 'leyendo');
          this.libros.set(activos);
          const reciente = [...lecturas.sessions]
            .sort(
              (a, b) =>
                b.sessionDate.localeCompare(a.sessionDate) ||
                b.createdAt.localeCompare(a.createdAt),
            )
            .find((l) => activos.some((b) => b.id === l.bookId));
          const solicitado = this.registro.solicitud()?.libroId;
          const elegido =
            activos.find((l) => l.id === solicitado)?.id ??
            reciente?.bookId ??
            activos[0]?.id ??
            '';
          this.libroId.set(elegido);
          this.libroInicial = elegido;
          this.fechaInicial = this.fecha();
          this.cargando.set(false);
        },
        error: () => {
          this.error.set('No se pudieron cargar los libros. Inténtalo de nuevo.');
          this.cargando.set(false);
        },
      });
  }
  pedirCierre(): void {
    if (this.enviando()) return;
    if (
      !this.guardado() &&
      (this.paginas ||
        this.ultima ||
        this.minutos ||
        this.comentario ||
        this.libroId() !== this.libroInicial ||
        this.fecha() !== this.fechaInicial)
    )
      this.descartar.set(true);
    else this.registro.cerrar();
  }
  mensajeCampo(campo: CampoDetalle): string | undefined {
    if (!this.tocados()[campo]) return undefined;
    return validarDetalles(this, this.libro()?.totalPages ?? null)[campo];
  }
  tocar(campo: CampoDetalle): void {
    this.tocados.update((actual) => ({ ...actual, [campo]: true }));
  }
  confirmar(): void {
    if (this.enviando() || this.guardado()) return;
    this.actualizarFechas();
    if (!this.fecha()) {
      this.error.set('Ya no hay fechas disponibles de esa semana para registrar una lectura.');
      return;
    }
    if (!this.libroId()) {
      this.error.set('Elige un libro que estés leyendo.');
      return;
    }
    const errores = validarDetalles(this, this.libro()?.totalPages ?? null);
    const orden: CampoDetalle[] = ['paginas', 'ultima', 'minutos', 'comentario'];
    const primero = orden.find((campo) => errores[campo]);
    if (primero) {
      this.tocados.set({ paginas: true, ultima: true, minutos: true, comentario: true });
      this.detalles.set(true);
      const ids: Record<CampoDetalle, string> = {
        paginas: 'reading-pages',
        ultima: 'reading-last',
        minutos: 'reading-minutes',
        comentario: 'reading-comment',
      };
      setTimeout(() => document.getElementById(ids[primero])?.focus());
      return;
    }
    this.error.set('');
    this.enviando.set(true);
    const fecha = this.fecha();
    const etiqueta =
      this.opciones()
        .find((o) => o.fecha === fecha)
        ?.etiqueta.toLocaleLowerCase('es') ?? 'hoy';
    const body = {
      bookId: this.libroId(),
      sessionDate: fecha,
      pages: this.paginas.trim() ? Number(this.paginas) : null,
      lastPage: this.ultima.trim() ? Number(this.ultima) : null,
      minutes: this.minutos.trim() ? Number(this.minutos) : null,
      comment: this.comentario.trim() || null,
    };
    this.http
      .get<Estadisticas>(`${API_URL}/api/reading-stats`)
      .pipe(
        switchMap((stats) => {
          this.anteriores = Number(stats.readingDays);
          return this.http.post(`${API_URL}/api/reading-sessions`, body);
        }),
        takeUntil(this.destroyed),
      )
      .subscribe({
        next: () => {
          this.guardado.set(true);
          this.resultadoFecha.set(fecha);
          this.resultadoEtiqueta.set(etiqueta);
          this.registro.registrado();
          this.consultarResultado();
        },
        error: (e: unknown) => {
          this.enviando.set(false);
          this.error.set(this.mensajeError(e));
        },
      });
  }
  consultarResultado(): void {
    this.enviando.set(true);
    this.error.set('');
    this.http
      .get<Estadisticas>(`${API_URL}/api/reading-stats`)
      .pipe(takeUntil(this.destroyed))
      .subscribe({
        next: (stats) => {
          const total = Number(stats.readingDays);
          this.dias.set(total);
          this.mensaje.set(mensajeExito(this.anteriores, total));
          this.enviando.set(false);
          this.exito.set(true);
          setTimeout(() => document.getElementById('reading-panel-title')?.focus());
        },
        error: () => {
          this.enviando.set(false);
          this.error.set(
            'La lectura se guardó, pero no se pudo consultar el resumen. Inténtalo de nuevo.',
          );
        },
      });
  }
  private mensajeError(error: unknown): string {
    if (error instanceof HttpErrorResponse && typeof error.error?.error?.message === 'string')
      return error.error.error.message;
    return 'No se pudo guardar la lectura. Inténtalo de nuevo.';
  }
}
