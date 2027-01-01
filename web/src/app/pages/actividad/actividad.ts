import { calcularRachas } from './rachas';
import { Icon } from '../../ui/icon/icon';
import { OptionCards } from '../../ui/option-cards/option-cards';
import { PageHeader } from '../../ui/page-header/page-header';
import { FormError } from '../../ui/form-error/form-error';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  HostListener,
  OnDestroy,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin, Subject, takeUntil } from 'rxjs';
import { API_URL } from '../../core/config';
import { RegistroLecturaService } from '../../core/registro-lectura.service';
import { opcionesFecha } from '../../layout/registrar-lectura-panel/fechas-registro';
import { CampoDetalle, validarDetalles } from '../../layout/registrar-lectura-panel/validacion';
import { hoyBogota } from '../inicio/fechas';
import { BookCover, paletaPortada } from '../../ui/book-cover/book-cover';
import { ConfirmDialog } from '../../ui/confirm-dialog/confirm-dialog';
import { Drawer } from '../../ui/drawer/drawer';
import { StatBlock } from '../../ui/stat-block/stat-block';
import { TintPanel } from '../../ui/tint-panel/tint-panel';
import { ListRow } from '../../ui/list-row/list-row';
import { DayMark, dayState } from '../../ui/day-mark/day-mark';

interface Sesion {
  id: string;
  bookId: string;
  sessionDate: string;
  pages: number | null;
  lastPage: number | null;
  minutes: number | null;
  comment: string | null;
  createdAt: string;
  book: { title: string; author: string; coverUrl: string | null; totalPages: number | null };
}
interface Stats {
  readingDays: number | string;
}
@Component({
  selector: 'app-actividad',
  imports: [
    Icon,
    OptionCards,
    FormsModule,
    BookCover,
    ConfirmDialog,
    Drawer,
    DayMark,
    StatBlock,
    TintPanel,
    ListRow,
    FormError,
    PageHeader,
  ],
  templateUrl: './actividad.html',
  styleUrl: './actividad.css',
})
export class Actividad implements OnDestroy {
  private readonly http = inject(HttpClient);
  private readonly registro = inject(RegistroLecturaService);
  private readonly destroyed = new Subject<void>();
  private version = 0;
  private requestId = 0;
  private reloj = setInterval(() => this.actualizarHoy(), 60000);
  readonly hoy = signal(hoyBogota());
  readonly mes = signal(this.hoy().slice(0, 7));
  readonly seleccionado = signal<string | null>(this.hoy());
  readonly sesiones = signal<Sesion[]>([]);
  readonly total = signal(0);
  readonly mostrarRachas = signal(false);
  readonly rachas = computed(() =>
    calcularRachas(
      this.sesiones().map((s) => s.sessionDate),
      this.hoy(),
    ),
  );
  readonly cargando = signal(true);
  readonly error = signal('');
  readonly edicion = signal<Sesion | null>(null);
  readonly descartando = signal(false);
  readonly eliminar = signal<Sesion | null>(null);
  readonly enviando = signal(false);
  readonly errorEdicion = signal('');
  readonly errorEliminar = signal('');
  readonly opciones = signal(opcionesFecha());
  readonly fechaEdicion = signal('');
  readonly detalles = signal(true);
  readonly tocados = signal<Partial<Record<CampoDetalle, boolean>>>({});
  paginas = '';
  ultima = '';
  minutos = '';
  comentario = '';
  private valoresIniciales = '';
  readonly diasSemana = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
  readonly librosPorDia = computed(() => {
    const dias = new Map<string, Map<string, string>>();
    for (const sesion of this.sesiones()) {
      const fecha = sesion.sessionDate.slice(0, 10);
      const libros = dias.get(fecha) ?? new Map<string, string>();
      libros.set(sesion.bookId, sesion.book.title);
      dias.set(fecha, libros);
    }
    return dias;
  });
  readonly textoEliminar = computed(() => {
    const sesion = this.eliminar();
    if (!sesion) return '';
    const fecha = sesion.sessionDate.slice(0, 10);
    const quedaOtra = this.sesiones().some(
      (otra) => otra.id !== sesion.id && otra.sessionDate.slice(0, 10) === fecha,
    );
    const efecto = quedaOtra
      ? 'Ese día seguirá sellado porque tienes otra sesión.'
      : 'Ese día dejará de contar como día lector.';
    return `Se borrará tu sesión de «${sesion.book.title}» del ${this.formatearFecha(fecha).toLocaleLowerCase('es')}. ${efecto}`;
  });
  readonly sesionesDia = computed(() =>
    this.sesiones()
      .filter((s) => s.sessionDate.slice(0, 10) === this.seleccionado())
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  );
  readonly mesTexto = computed(() => {
    const d = new Date(`${this.mes()}-01T12:00:00Z`);
    const v = new Intl.DateTimeFormat('es-CO', {
      timeZone: 'UTC',
      month: 'long',
      year: 'numeric',
    }).format(d);
    return v.charAt(0).toLocaleUpperCase('es') + v.slice(1);
  });
  readonly fechaTexto = computed(() => {
    const fecha = this.seleccionado();
    return fecha ? this.formatearFecha(fecha) : 'Sin día seleccionado';
  });
  readonly celdas = computed(() => {
    const [y, m] = this.mes().split('-').map(Number);
    const primer = new Date(Date.UTC(y, m - 1, 1));
    const dias = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const offset = (primer.getUTCDay() + 6) % 7;
    return [
      ...Array.from({ length: offset }, () => null),
      ...Array.from({ length: dias }, (_, i) => {
        const fecha = `${this.mes()}-${String(i + 1).padStart(2, '0')}`;
        const libros =
          fecha > this.hoy() ? [] : Array.from(this.librosPorDia().get(fecha)?.values() ?? []);
        const estado = dayState(fecha, this.hoy(), libros.length > 0);
        const cantidad = libros.length === 1 ? '1 libro' : `${libros.length} libros`;
        const descripcion = libros.length
          ? `${cantidad}: ${libros.join(', ')}`
          : {
              today: 'hoy sin registro',
              future: 'día futuro',
              none: 'sin registro',
              read: 'lectura registrada',
            }[estado];
        return {
          fecha,
          dia: i + 1,
          estado,
          colores: libros.map((titulo) => paletaPortada(titulo)[0]),
          etiqueta: `${this.formatearFecha(fecha)}, ${descripcion}`,
        };
      }),
    ];
  });
  readonly fechaEditable = computed(() => {
    const s = this.edicion();
    return !!s && this.opciones().some((o) => o.fecha === s.sessionDate.slice(0, 10));
  });
  constructor() {
    this.http
      .get<{ showStreaks: boolean }>(`${API_URL}/api/accompaniment`)
      .pipe(takeUntil(this.destroyed))
      .subscribe({
        next: (s) => this.mostrarRachas.set(s.showStreaks),
        error: () => this.mostrarRachas.set(false),
      });
    this.cargar();
    effect(() => {
      const v = this.registro.ultimoRegistro();
      if (v !== this.version) {
        this.version = v;
        this.cargar(true);
      }
    });
  }
  ngOnDestroy(): void {
    clearInterval(this.reloj);
    this.destroyed.next();
    this.destroyed.complete();
  }
  @HostListener('window:focus') volverFoco(): void {
    this.actualizarHoy();
  }
  actualizarHoy(): void {
    this.hoy.set(hoyBogota());
    if (!this.seleccionado() && this.mes() === this.hoy().slice(0, 7))
      this.seleccionado.set(this.hoy());
    const opciones = opcionesFecha();
    this.opciones.set(opciones);
    const original = this.edicion()?.sessionDate.slice(0, 10);
    if (
      original &&
      this.fechaEdicion() !== original &&
      (!opciones.some((o) => o.fecha === original) ||
        !opciones.some((o) => o.fecha === this.fechaEdicion()))
    ) {
      this.fechaEdicion.set(original);
      this.errorEdicion.set(
        'Cambió el día y la fecha elegida ya no está disponible. Revisa la fecha antes de guardar.',
      );
    }
  }
  cargar(silencioso = false): void {
    const id = ++this.requestId;
    if (!silencioso) this.cargando.set(true);
    this.error.set('');
    forkJoin({
      sesiones: this.http.get<{ sessions: Sesion[] }>(`${API_URL}/api/reading-sessions`),
      stats: this.http.get<Stats>(`${API_URL}/api/reading-stats`),
    })
      .pipe(takeUntil(this.destroyed))
      .subscribe({
        next: ({ sesiones, stats }) => {
          if (id !== this.requestId) return;
          this.sesiones.set(sesiones.sessions);
          this.total.set(Number(stats.readingDays));
          this.cargando.set(false);
        },
        error: () => {
          if (id !== this.requestId) return;
          this.error.set('No se pudo cargar tu actividad. Inténtalo de nuevo.');
          this.cargando.set(false);
        },
      });
  }
  cambiarMes(delta: number): void {
    const [y, m] = this.mes().split('-').map(Number);
    const d = new Date(Date.UTC(y, m - 1 + delta, 1));
    this.mes.set(d.toISOString().slice(0, 7));
    const mesActual = this.hoy().slice(0, 7);
    const mes = this.mes();
    this.seleccionado.set(mes === mesActual ? this.hoy() : mes < mesActual ? `${mes}-01` : null);
  }
  seleccionarDia(fecha: string): void {
    if (fecha <= this.hoy()) this.seleccionado.set(fecha);
  }
  formatearFecha(fecha: string): string {
    const d = new Date(`${fecha}T12:00:00Z`);
    const t = new Intl.DateTimeFormat('es-CO', {
      timeZone: 'UTC',
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }).format(d);
    return t.charAt(0).toLocaleUpperCase('es') + t.slice(1);
  }
  abrirEdicion(s: Sesion): void {
    this.actualizarHoy();
    this.edicion.set(s);
    this.fechaEdicion.set(s.sessionDate.slice(0, 10));
    this.paginas = s.pages?.toString() ?? '';
    this.ultima = s.lastPage?.toString() ?? '';
    this.minutos = s.minutes?.toString() ?? '';
    this.comentario = s.comment ?? '';
    this.detalles.set(true);
    this.tocados.set({});
    this.errorEdicion.set('');
    this.valoresIniciales = this.valores();
  }
  private valores(): string {
    return JSON.stringify([
      this.fechaEdicion(),
      this.paginas,
      this.ultima,
      this.minutos,
      this.comentario,
    ]);
  }
  pedirCierre(): void {
    if (this.enviando()) return;
    if (this.valores() !== this.valoresIniciales) this.descartando.set(true);
    else this.edicion.set(null);
  }
  tocar(c: CampoDetalle): void {
    this.tocados.update((v) => ({ ...v, [c]: true }));
  }
  mensajeCampo(c: CampoDetalle): string | undefined {
    return this.tocados()[c]
      ? validarDetalles(this, this.edicion()?.book.totalPages ?? null)[c]
      : undefined;
  }
  guardar(): void {
    const s = this.edicion();
    if (!s || this.enviando()) return;
    const fechaAntes = this.fechaEdicion();
    this.actualizarHoy();
    if (fechaAntes !== this.fechaEdicion()) return;
    const errores = validarDetalles(this, s.book.totalPages);
    const orden: CampoDetalle[] = ['paginas', 'ultima', 'minutos', 'comentario'];
    const primero = orden.find((c) => errores[c]);
    if (primero) {
      this.tocados.set({ paginas: true, ultima: true, minutos: true, comentario: true });
      this.detalles.set(true);
      setTimeout(() => document.getElementById(`edit-${primero}`)?.focus());
      return;
    }
    const original = s.sessionDate.slice(0, 10);
    const fecha = this.fechaEdicion();
    if (
      fecha !== original &&
      (!this.fechaEditable() || !this.opciones().some((o) => o.fecha === fecha))
    ) {
      this.errorEdicion.set('La fecha solo se puede cambiar entre hoy, ayer y anteayer.');
      return;
    }
    const body = {
      pages: this.paginas.trim() ? Number(this.paginas) : null,
      lastPage: this.ultima.trim() ? Number(this.ultima) : null,
      minutes: this.minutos.trim() ? Number(this.minutos) : null,
      comment: this.comentario.trim() || null,
      ...(fecha !== original ? { sessionDate: fecha } : {}),
    };
    this.enviando.set(true);
    this.errorEdicion.set('');
    this.http
      .patch(`${API_URL}/api/reading-sessions/${s.id}`, body)
      .pipe(takeUntil(this.destroyed))
      .subscribe({
        next: () => {
          this.enviando.set(false);
          this.edicion.set(null);
          this.seleccionado.set(fecha);
          this.mes.set(fecha.slice(0, 7));
          this.registro.registrado();
        },
        error: (e: unknown) => {
          this.enviando.set(false);
          this.errorEdicion.set(this.mensajeError(e));
        },
      });
  }
  pedirEliminar(s: Sesion): void {
    this.errorEliminar.set('');
    this.eliminar.set(s);
  }
  cancelarEliminar(): void {
    if (!this.enviando()) this.eliminar.set(null);
  }
  borrar(): void {
    const s = this.eliminar();
    if (!s || this.enviando()) return;
    this.enviando.set(true);
    this.http
      .delete(`${API_URL}/api/reading-sessions/${s.id}`)
      .pipe(takeUntil(this.destroyed))
      .subscribe({
        next: () => {
          this.enviando.set(false);
          this.eliminar.set(null);
          this.edicion.set(null);
          this.registro.registrado();
        },
        error: (e: unknown) => {
          this.enviando.set(false);
          this.errorEliminar.set(this.mensajeError(e));
        },
      });
  }
  private mensajeError(e: unknown): string {
    if (e instanceof HttpErrorResponse && typeof e.error?.error?.message === 'string')
      return e.error.error.message;
    return 'No se pudo completar la operación. Inténtalo de nuevo.';
  }
}
