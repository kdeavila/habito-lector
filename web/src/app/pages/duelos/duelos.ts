import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  HostListener,
  inject,
  Injector,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { type Observable, type Subscription } from 'rxjs';
import { API_URL } from '../../core/config';
import { ParejaService, primerNombre } from '../../core/pareja.service';
import { RegistroLecturaService } from '../../core/registro-lectura.service';
import { SessionService } from '../../core/session.service';
import { Chip } from '../../ui/chip/chip';
import { ConfirmDialog } from '../../ui/confirm-dialog/confirm-dialog';
import { Drawer } from '../../ui/drawer/drawer';
import { DuelScoreboard } from '../../ui/duel-scoreboard/duel-scoreboard';
import { FormError } from '../../ui/form-error/form-error';
import { Icon } from '../../ui/icon/icon';
import { ListRow } from '../../ui/list-row/list-row';
import { OptionCards } from '../../ui/option-cards/option-cards';
import { PageHeader } from '../../ui/page-header/page-header';
import { TintPanel } from '../../ui/tint-panel/tint-panel';
import {
  accionesDuelo,
  diaDeSemana,
  intervaloSemana,
  seccionesDuelos,
  textoCierre,
  textoResultado,
  type AccionDuelo,
  type Duelo,
  type DueloEnRevision,
  type ResumenDuelos,
  type ResultadoDuelo,
} from './duelo';

const URL_DUELOS = `${API_URL}/api/links/current/duels`;
const CAMBIO = 'Esto cambió mientras estabas aquí. Actualizamos la pantalla.';

@Component({
  selector: 'app-duelos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    PageHeader,
    TintPanel,
    DuelScoreboard,
    Chip,
    ListRow,
    Icon,
    Drawer,
    OptionCards,
    ConfirmDialog,
    FormError,
  ],
  templateUrl: './duelos.html',
  styleUrls: ['../../ui/drawer/drawer-form.css', './duelos.css'],
})
export class Duelos {
  private readonly http = inject(HttpClient);
  private readonly sesion = inject(SessionService);
  private readonly pareja = inject(ParejaService);
  private readonly registro = inject(RegistroLecturaService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly contenido = viewChild<ElementRef<HTMLElement>>('contenido');
  private lectura?: Subscription;
  private escritura?: Subscription;
  private solicitudPropuesta?: { semana: string; id: string };
  private readonly respuesta = signal<{ usuarioId: string; datos: ResumenDuelos } | null>(null);
  readonly datos = computed(() => {
    const respuesta = this.respuesta();
    return respuesta?.usuarioId === this.sesion.usuario()?.id ? (respuesta?.datos ?? null) : null;
  });
  readonly secciones = computed(() => {
    const datos = this.datos();
    return datos ? seccionesDuelos(datos) : null;
  });
  readonly tieneDuelos = computed(() => {
    const secciones = this.secciones();
    return !!(
      secciones?.active ||
      secciones?.inReview ||
      secciones?.upcoming.length ||
      secciones?.history.length
    );
  });
  // La API devuelve canPropose=true para el vínculo activo, incluso sin duelos.
  readonly vinculado = computed(
    () => !!this.datos() && (!!this.datos()?.canPropose || this.tieneDuelos()),
  );
  readonly nombrePareja = computed(() =>
    this.pareja.vinculo() ? this.pareja.nombrePareja() : 'Tu pareja',
  );
  readonly puedeProponer = computed(() => !!this.datos()?.canPropose && this.semanas().length > 0);
  readonly semanas = computed(() => this.datos()?.proposableWeeks ?? []);
  readonly opciones = computed(() =>
    this.semanas().map((weekStart) => {
      const etiqueta = intervaloSemana({ weekStart, weekEnd: diaDeSemana(weekStart, 6) });
      return {
        fecha: weekStart,
        etiqueta: etiqueta.charAt(0).toUpperCase() + etiqueta.slice(1),
        detalle: this.empieza(weekStart),
      };
    }),
  );
  readonly cargando = signal(false);
  readonly enviando = signal(false);
  readonly errorCarga = signal('');
  readonly errorAccion = signal('');
  readonly aviso = signal('');
  readonly propuesta = signal(false);
  readonly semana = signal('');
  readonly confirmacion = signal<{ duelo: Duelo; accion: Exclude<AccionDuelo, 'accept'> } | null>(
    null,
  );
  readonly ocupado = computed(() => this.cargando() || this.enviando() || !!this.errorCarga());
  readonly intervalo = intervaloSemana;
  readonly cierre = textoCierre;
  readonly acciones = accionesDuelo;

  constructor() {
    let usuarioAnterior: string | undefined;
    let registroAnterior = this.registro.ultimoRegistro();
    effect(() => {
      const usuario = this.sesion.usuario()?.id;
      const registro = this.registro.ultimoRegistro();
      if (usuario === usuarioAnterior && registro === registroAnterior) return;
      const cambioUsuario = usuario !== usuarioAnterior;
      usuarioAnterior = usuario;
      registroAnterior = registro;
      untracked(() => {
        if (cambioUsuario) {
          this.lectura?.unsubscribe();
          this.escritura?.unsubscribe();
          this.respuesta.set(null);
          this.cargando.set(false);
          this.enviando.set(false);
          this.errorCarga.set('');
          this.errorAccion.set('');
          this.aviso.set('');
          this.propuesta.set(false);
          this.confirmacion.set(null);
          this.solicitudPropuesta = undefined;
        }
        if (usuario) this.cargar(true);
      });
    });
  }

  @HostListener('window:focus')
  alRecuperarFoco(): void {
    if (!this.cargando() && !this.enviando()) this.cargar();
  }

  cargar(forzar = false): void {
    const usuarioId = this.sesion.usuario()?.id;
    if (!usuarioId || (!forzar && this.cargando())) return;
    this.lectura?.unsubscribe();
    this.cargando.set(true);
    this.errorCarga.set('');
    this.lectura = this.http
      .get<ResumenDuelos>(URL_DUELOS)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (datos) => {
          if (this.sesion.usuario()?.id !== usuarioId) return;
          this.respuesta.set({ usuarioId, datos });
          this.registro.actualizarAhoraDuelo(datos.now);
          this.cargando.set(false);
          if (this.propuesta() && !datos.proposableWeeks.includes(this.semana())) {
            this.semana.set('');
            this.errorAccion.set('Elige una semana disponible.');
          }
          // El resumen no incluye el nombre. Si la identidad del vínculo aún no coincide, consúltala.
          if (datos.canPropose !== this.pareja.vinculado() || this.pareja.vinculo() === undefined) {
            this.pareja
              .consultar()
              .pipe(takeUntilDestroyed(this.destroyRef))
              .subscribe({ error: () => undefined });
          }
        },
        error: () => {
          if (this.sesion.usuario()?.id !== usuarioId) return;
          this.cargando.set(false);
          this.errorCarga.set('No se pudieron cargar los duelos.');
        },
      });
  }

  abrirPropuesta(): void {
    if (this.ocupado() || !this.puedeProponer()) return;
    this.errorAccion.set('');
    this.aviso.set('');
    this.semana.set(this.semanas()[0]);
    this.propuesta.set(true);
  }

  cerrarPropuesta(): void {
    if (this.enviando()) return;
    this.propuesta.set(false);
    this.errorAccion.set('');
  }

  elegirSemana(semana: string): void {
    this.semana.set(semana);
    this.errorAccion.set('');
  }

  enviarPropuesta(evento: Event): void {
    evento.preventDefault();
    if (this.ocupado() || !this.propuesta()) return;
    const semana = this.semana();
    if (!this.datos()?.canPropose || !this.semanas().includes(semana)) {
      this.errorAccion.set('Elige una semana disponible.');
      return;
    }
    if (this.solicitudPropuesta?.semana !== semana) {
      this.solicitudPropuesta = { semana, id: crypto.randomUUID() };
    }
    this.ejecutar(
      this.http.post(URL_DUELOS, { weekStart: semana, requestId: this.solicitudPropuesta.id }),
      'Invitación enviada.',
    );
  }

  actuar(duelo: Duelo, accion: AccionDuelo): void {
    if (this.ocupado() || !accionesDuelo(duelo).includes(accion)) return;
    if (accion !== 'accept') {
      this.errorAccion.set('');
      this.confirmacion.set({ duelo, accion });
      return;
    }
    this.ejecutar(this.http.post(`${URL_DUELOS}/${duelo.id}/${accion}`, {}), 'Aceptaste el duelo.');
  }

  cerrarConfirmacion(): void {
    if (this.enviando()) return;
    this.confirmacion.set(null);
    this.errorAccion.set('');
  }

  confirmarAccion(): void {
    const confirmar = this.confirmacion();
    if (this.ocupado() || !confirmar) return;
    const base = `${URL_DUELOS}/${confirmar.duelo.id}`;
    this.ejecutar(
      confirmar.accion === 'withdraw'
        ? this.http.delete(`${base}/invitation`)
        : this.http.post(`${base}/${confirmar.accion}`, {}),
      confirmar.accion === 'reject'
        ? 'Rechazaste la invitación.'
        : confirmar.duelo.status === 'in_progress'
          ? 'Duelo cancelado.'
          : 'Invitación cancelada.',
    );
  }

  registrarPendiente(duelo: DueloEnRevision, ahora: string): void {
    if (this.ocupado()) return;
    this.registro.abrir({
      origen: 'duelos',
      semana: { desde: duelo.weekStart, hasta: duelo.weekEnd, ahora },
    });
  }

  resultado(codigo: ResultadoDuelo): string {
    const nombre = this.sesion.usuario()?.name;
    return textoResultado(codigo, nombre?.trim() ? primerNombre(nombre) : '', this.nombrePareja());
  }

  empieza(fecha: string): string {
    return `Empieza el lunes ${Number(fecha.slice(-2))}`;
  }

  private ejecutar(peticion: Observable<unknown>, exito: string): void {
    const usuarioId = this.sesion.usuario()?.id;
    this.enviando.set(true);
    this.aviso.set('');
    this.errorAccion.set('');
    this.escritura = peticion.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        if (usuarioId !== this.sesion.usuario()?.id) return;
        this.solicitudPropuesta = undefined;
        this.actualizarTrasAccion(exito);
      },
      error: (error: unknown) => {
        if (usuarioId !== this.sesion.usuario()?.id) return;
        if (error instanceof HttpErrorResponse && (error.status === 409 || error.status === 404)) {
          this.actualizarTrasAccion(CAMBIO);
          return;
        }
        this.enviando.set(false);
        this.errorAccion.set('No se pudo completar la acción. Inténtalo de nuevo.');
      },
    });
  }

  private actualizarTrasAccion(aviso: string): void {
    this.enviando.set(false);
    this.propuesta.set(false);
    this.confirmacion.set(null);
    this.aviso.set(aviso);
    this.cargar(true);
    afterNextRender(() => this.contenido()?.nativeElement.focus(), { injector: this.injector });
  }
}
