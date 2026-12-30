import { Icon } from '../../ui/icon/icon';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { Drawer } from '../../ui/drawer/drawer';
import { ConfirmDialog } from '../../ui/confirm-dialog/confirm-dialog';
import { FormError } from '../../ui/form-error/form-error';
import { ListRow } from '../../ui/list-row/list-row';
import { Chip } from '../../ui/chip/chip';
import { CampoCelebracion, Celebracion, validarCelebracion } from './celebracion';
import { hoyBogota } from '../inicio/fechas';
import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { API_URL } from '../../core/config';
import { ParejaService, Vinculo, primerNombre } from '../../core/pareja.service';
import { SessionService } from '../../core/session.service';
import { Avatar } from '../../ui/avatar/avatar';
import { DayMark } from '../../ui/day-mark/day-mark';
import { PageHeader } from '../../ui/page-header/page-header';
import { StatBlock } from '../../ui/stat-block/stat-block';
import { TintPanel } from '../../ui/tint-panel/tint-panel';
import { EstadisticasPareja, semanaCompartida } from './semana-compartida';

interface ResumenPareja {
  link: Vinculo;
  stats: EstadisticasPareja;
  activeCelebration?: Celebracion | null;
  proposals?: Celebracion[];
  enjoyed?: Celebracion[];
  cancelled?: Celebracion[];
}

@Component({
  selector: 'app-pareja-vinculada',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    Icon,
    Avatar,
    DayMark,
    PageHeader,
    StatBlock,
    TintPanel,
    FormsModule,
    Drawer,
    ConfirmDialog,
    FormError,
    ListRow,
    Chip,
  ],
  templateUrl: './pareja-vinculada.html',
  styleUrls: ['../../ui/drawer/drawer-form.css', './pareja-vinculada.css'],
})
export class ParejaVinculada {
  readonly pareja = inject(ParejaService);
  readonly sesion = inject(SessionService);
  private readonly http = inject(HttpClient);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly contenidoPanel = viewChild<ElementRef<HTMLElement>>('contenidoPanel');
  private readonly encabezadoPropuestas =
    viewChild<ElementRef<HTMLElement>>('encabezadoPropuestas');
  private disparadorPanel: HTMLButtonElement | undefined;
  private focoAntesDelDescarte: HTMLElement | undefined;
  private valoresIniciales = '';
  readonly resumen = signal<ResumenPareja | null>(null);
  readonly cargando = signal(false);
  readonly error = signal(false);
  readonly enviando = signal(false);
  readonly errorAccion = signal('');
  readonly propuestaRechazada = signal('');
  readonly panel = signal<'propuesta' | 'plan' | null>(null);
  readonly confirmarDescarte = signal(false);
  private readonly camposValidados = signal<ReadonlySet<CampoCelebracion>>(new Set());
  private readonly intentoEnvio = signal(false);
  readonly confirmacion = signal<{
    titulo: string;
    texto: string;
    accion: string;
    url: string;
    metodo: 'POST' | 'PATCH' | 'DELETE';
    body: unknown;
    propuestaRechazada?: Pick<Celebracion, 'id' | 'title'>;
  } | null>(null);
  readonly hoy = signal(hoyBogota());
  readonly bloqueo = computed(() => this.enviando() || this.cargando() || this.error());
  readonly marcas = computed(() =>
    Array.from(
      { length: Math.min(this.resumen()?.activeCelebration?.goalSharedDays ?? 0, 30) },
      (_, i) => i,
    ),
  );
  tituloPropuesta = '';
  meta = '15';
  fechaPlan = '';
  notaPlan = '';
  private planId = '';
  private readonly cancelIds = new Map<string, string>();
  private readonly base = `${API_URL}/api/links/current/celebrations`;
  readonly titulo = computed(
    () => `${primerNombre(this.sesion.usuario()?.name)} y ${this.pareja.nombrePareja()}.`,
  );
  readonly semana = computed(() => {
    const datos = this.resumen();
    return datos ? semanaCompartida(datos.stats) : [];
  });
  readonly diasSemana = computed(() => this.semana().filter((dia) => dia.estado === 'read').length);

  constructor() {
    this.cargar();
  }

  cargar() {
    if (this.cargando()) return;
    const usuario = this.sesion.usuario();
    const vinculo = this.pareja.vinculo();
    this.cargando.set(true);
    this.error.set(false);

    this.http
      .get<{ overview: ResumenPareja | null }>(`${API_URL}/api/links/current/overview`)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ overview }) => {
          if (this.sesion.usuario() !== usuario || this.pareja.vinculo()?.id !== vinculo?.id)
            return;
          this.cargando.set(false);
          if (!overview) {
            this.pareja.vinculo.set(null);
            return;
          }
          if (overview.link.id !== vinculo?.id) {
            this.error.set(true);
            return;
          }
          this.resumen.set(overview);
          this.errorAccion.set('');
        },
        error: () => {
          if (this.sesion.usuario() !== usuario) return;
          this.cargando.set(false);
          this.error.set(true);
        },
      });
  }
  abrir(tipo: 'propuesta' | 'plan', disparador: HTMLButtonElement) {
    if (this.bloqueo()) return;
    this.hoy.set(hoyBogota());
    const actual = this.resumen()?.activeCelebration;
    if (tipo === 'plan' && !actual?.canPlan) return;
    this.planId = actual?.id ?? '';
    this.tituloPropuesta = '';
    this.meta = '15';
    this.fechaPlan = actual?.plan?.fecha ?? '';
    this.notaPlan = actual?.plan?.nota ?? '';
    this.valoresIniciales = this.valoresPanel(tipo);
    this.disparadorPanel = disparador;
    this.camposValidados.set(new Set());
    this.intentoEnvio.set(false);
    this.errorAccion.set('');
    this.panel.set(tipo);
  }
  private valoresPanel(tipo: 'propuesta' | 'plan'): string {
    return JSON.stringify(
      tipo === 'propuesta' ? [this.tituloPropuesta, this.meta] : [this.fechaPlan, this.notaPlan],
    );
  }

  pedirCierrePanel(): void {
    const tipo = this.panel();
    if (!tipo || this.enviando() || this.confirmarDescarte()) return;
    if (this.valoresPanel(tipo) === this.valoresIniciales) {
      this.cerrarPanel();
      return;
    }

    const activo = document.activeElement;
    const contenido = this.contenidoPanel()?.nativeElement;
    this.focoAntesDelDescarte =
      activo instanceof HTMLElement && contenido?.contains(activo) ? activo : undefined;
    this.confirmarDescarte.set(true);
  }

  seguirEditando(): void {
    this.confirmarDescarte.set(false);
    const anterior = this.focoAntesDelDescarte;
    this.focoAntesDelDescarte = undefined;
    afterNextRender(
      () => {
        const inicial = this.contenidoPanel()?.nativeElement.querySelector<HTMLElement>(
          '[data-modal-initial-focus]',
        );
        (anterior?.isConnected ? anterior : inicial)?.focus();
      },
      { injector: this.injector },
    );
  }

  cerrarPanel(): void {
    if (!this.panel() || this.enviando()) return;
    const disparador = this.disparadorPanel;
    this.confirmarDescarte.set(false);
    this.panel.set(null);
    this.focoAntesDelDescarte = undefined;
    this.disparadorPanel = undefined;
    afterNextRender(
      () => {
        if (disparador?.isConnected) disparador.focus();
      },
      { injector: this.injector },
    );
  }

  validarAlSalir(campo: CampoCelebracion, editado: boolean | null): void {
    if (editado && !this.camposValidados().has(campo)) {
      this.hoy.set(hoyBogota());
      this.camposValidados.update((campos) => new Set([...campos, campo]));
    }
  }

  mensajeCampo(campo: CampoCelebracion): string | undefined {
    const tipo = this.panel();
    if (!tipo || (!this.intentoEnvio() && !this.camposValidados().has(campo))) return;
    return this.validar(tipo)[campo];
  }

  private validar(tipo: 'propuesta' | 'plan') {
    return validarCelebracion(
      tipo,
      this.tituloPropuesta,
      this.meta,
      this.fechaPlan,
      this.notaPlan,
      this.hoy(),
    );
  }

  guardar() {
    const tipo = this.panel();
    if (!tipo || this.bloqueo() || this.confirmarDescarte()) return;
    this.hoy.set(hoyBogota());
    this.intentoEnvio.set(true);
    const [primero] = Object.keys(this.validar(tipo));
    if (primero) {
      afterNextRender(
        () => {
          this.contenidoPanel()
            ?.nativeElement.querySelector<HTMLElement>(`#celebracion-${primero}`)
            ?.focus();
        },
        { injector: this.injector },
      );
      return;
    }
    if (tipo === 'propuesta')
      this.ejecutar(this.base, 'POST', {
        title: this.tituloPropuesta.trim(),
        goalSharedDays: Number(this.meta),
      });
    else
      this.ejecutar(`${this.base}/${this.planId}/plan`, 'PATCH', {
        date: this.fechaPlan,
        note: this.notaPlan,
      });
  }
  decidir(c: Celebracion, decision: 'approve' | 'decline') {
    if (c.proposedBy !== 'partner') return;
    this.propuestaRechazada.set('');
    this.confirmacion.set({
      titulo: decision === 'approve' ? '¿Aprobar celebración?' : '¿Rechazar propuesta?',
      texto:
        decision === 'approve'
          ? `«${c.title}»: ${c.goalSharedDays} días compartidos, contados desde el día siguiente a la aprobación.`
          : `La propuesta «${c.title}» dejará de estar pendiente.`,
      accion: decision === 'approve' ? 'Aprobar' : 'Ahora no',
      url: `${this.base}/${c.id}/proposal`,
      metodo: 'PATCH',
      body: { decision },
      propuestaRechazada: decision === 'decline' ? { id: c.id, title: c.title } : undefined,
    });
  }
  retirar(c: Celebracion) {
    if (c.proposedBy !== 'me') return;
    this.confirmacion.set({
      titulo: '¿Retirar propuesta?',
      texto: `«${c.title}» quedará retirada.`,
      accion: 'Retirar propuesta',
      url: `${this.base}/${c.id}/proposal`,
      metodo: 'DELETE',
      body: null,
    });
  }
  solicitarCancelacion(c: Celebracion) {
    if (!c.canRequestCancel) return;
    const requestId = this.cancelIds.get(c.id) ?? crypto.randomUUID();
    this.cancelIds.set(c.id, requestId);
    this.confirmacion.set({
      titulo: '¿Solicitar cancelación?',
      texto: 'La celebración seguirá activa hasta que tu pareja acepte la cancelación.',
      accion: 'Solicitar cancelación',
      url: `${this.base}/${c.id}/cancellation`,
      metodo: 'POST',
      body: { requestId },
    });
  }
  responderCancelacion(c: Celebracion, decision: 'accept' | 'reject' | 'withdraw') {
    if (
      !c.cancellationRequest ||
      (decision === 'withdraw' ? !c.canWithdrawCancel : !c.canRespondCancel)
    )
      return;
    this.confirmacion.set({
      titulo:
        decision === 'accept'
          ? '¿Aceptar cancelación?'
          : decision === 'reject'
            ? '¿Rechazar cancelación?'
            : '¿Retirar solicitud?',
      texto:
        decision === 'accept'
          ? 'La celebración dejará de contar días y se conservará en el historial.'
          : 'La celebración seguirá activa.',
      accion:
        decision === 'accept'
          ? 'Aceptar cancelación'
          : decision === 'reject'
            ? 'Rechazar cancelación'
            : 'Retirar solicitud',
      url: `${this.base}/${c.id}/cancellation/${c.cancellationRequest.id}`,
      metodo: 'PATCH',
      body: { decision },
    });
  }
  quitarPlan(c: Celebracion) {
    if (!c.canPlan || !c.plan) return;
    this.confirmacion.set({
      titulo: '¿Quitar el plan?',
      texto: 'Se quitarán la fecha y la nota. La celebración conserva su avance.',
      accion: 'Quitar plan',
      url: `${this.base}/${c.id}/plan`,
      metodo: 'DELETE',
      body: null,
    });
  }
  disfrutar(c: Celebracion) {
    if (c.confirmedByMe || c.eligibilityLost || !['planned', 'unlocked'].includes(c.status)) return;
    this.confirmacion.set({
      titulo: '¿Ya disfrutaron esta celebración?',
      texto: 'Cuando ambos lo confirmen, se guardará en Celebraciones disfrutadas.',
      accion: 'Confirmar disfrute',
      url: `${this.base}/${c.id}/enjoy`,
      metodo: 'POST',
      body: {},
    });
  }
  confirmarAccion() {
    const c = this.confirmacion();
    if (c) this.ejecutar(c.url, c.metodo, c.body, c.propuestaRechazada);
  }
  cerrarConfirmacion() {
    if (!this.enviando()) {
      this.confirmacion.set(null);
      this.errorAccion.set('');
    }
  }
  private ejecutar(
    url: string,
    metodo: 'POST' | 'PATCH' | 'DELETE',
    body: unknown,
    rechazada?: Pick<Celebracion, 'id' | 'title'>,
  ) {
    if (this.bloqueo()) return;
    const usuario = this.sesion.usuario();
    this.enviando.set(true);
    this.errorAccion.set('');
    this.http
      .request(metodo, url, { body })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          if (this.sesion.usuario() !== usuario) return;
          this.enviando.set(false);
          this.cerrarPanel();
          this.confirmacion.set(null);
          if (rechazada) this.mostrarRechazo(rechazada);
          this.cancelIds.clear();
          this.cargar();
        },
        error: (error: unknown) => {
          if (this.sesion.usuario() !== usuario) return;
          this.enviando.set(false);
          const mensaje =
            error instanceof HttpErrorResponse && typeof error.error?.error?.message === 'string'
              ? error.error.error.message
              : 'No se pudo confirmar la acción. Consulta el estado antes de volver a intentarlo.';
          this.errorAccion.set(mensaje);
          if (!(error instanceof HttpErrorResponse) || error.status === 0 || error.status >= 500) {
            this.error.set(true);
            this.errorAccion.set(
              'No se pudo confirmar el resultado. Cierra este cuadro y pulsa Reintentar para consultar el estado antes de repetir la acción.',
            );
          }
        },
      });
  }

  private mostrarRechazo({ id, title }: Pick<Celebracion, 'id' | 'title'>): void {
    this.resumen.update((datos) =>
      datos
        ? { ...datos, proposals: datos.proposals?.filter((propuesta) => propuesta.id !== id) }
        : datos,
    );
    this.propuestaRechazada.set(`Rechazaste «${title}».`);
    afterNextRender(() => this.encabezadoPropuestas()?.nativeElement.focus(), {
      injector: this.injector,
    });
  }
  fecha(valor: string) {
    return new Intl.DateTimeFormat('es-CO', {
      timeZone: 'America/Bogota',
      dateStyle: 'long',
    }).format(new Date(valor.length === 10 ? `${valor}T12:00:00Z` : valor));
  }
}
