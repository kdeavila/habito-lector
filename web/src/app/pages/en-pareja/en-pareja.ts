import {
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  OnDestroy,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import {
  EMPTY,
  Subject,
  catchError,
  firstValueFrom,
  forkJoin,
  switchMap,
  map,
  takeUntil,
  throwError,
  timeout,
} from 'rxjs';
import { SessionService } from '../../core/session.service';
import { Invitacion, ParejaService } from '../../core/pareja.service';
import { Chip } from '../../ui/chip/chip';
import { CodeBox } from '../../ui/code-box/code-box';
import { TintPanel } from '../../ui/tint-panel/tint-panel';
import { ConfirmDialog } from '../../ui/confirm-dialog/confirm-dialog';
import { FormError } from '../../ui/form-error/form-error';
import { PageHeader } from '../../ui/page-header/page-header';

const CODIGO_INVALIDO = 'Ese código no es válido o ya caducó.';

@Component({
  selector: 'app-en-pareja',
  imports: [FormsModule, PageHeader, ConfirmDialog, FormError, Chip, CodeBox, TintPanel],
  templateUrl: './en-pareja.html',
  styleUrl: './en-pareja.css',
})
export class EnPareja implements OnDestroy {
  readonly pareja = inject(ParejaService);
  readonly ocupado = signal(false);
  readonly cargando = signal(true);
  readonly error = signal('');
  readonly invitacion = signal<Invitacion | null>(null);
  readonly caducada = signal(false);
  readonly codigoGenerado = computed(() => this.invitacion()?.code ?? '');
  readonly invitante = signal<string | null>(null);
  readonly incierto = signal(false);
  readonly copiado = signal(false);
  readonly errorCodigo = signal('');
  readonly confirmarCancelacion = signal(false);
  readonly errorCancelacion = signal('');
  codigo = '';
  private destruido = false;
  private readonly cancelacion = new Subject<void>();
  private readonly destroyRef = inject(DestroyRef);
  private readonly sesion = inject(SessionService);
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);
  private usuarioId = this.sesion.usuario()?.id;
  private codigoConfirmado = '';
  constructor() {
    effect(() => {
      const id = this.sesion.usuario()?.id;
      if (id !== this.usuarioId) {
        this.usuarioId = id;
        this.cancelacion.next();
        this.codigo = '';
        this.codigoConfirmado = '';
        this.actualizarInvitacion(null);
        this.caducada.set(false);
        this.confirmarCancelacion.set(false);
        this.errorCodigo.set('');
        this.errorCancelacion.set('');
        this.invitante.set(null);
        this.ocupado.set(false);
        this.cargando.set(true);
        this.error.set('');
        this.incierto.set(false);
        if (id) this.cargar();
      }
    });
    this.cargar();
  }
  @HostListener('window:focus') alVolver() {
    if (this.invitacion() && !this.ocupado()) this.cargar();
  }
  ngOnDestroy() {
    this.destruido = true;
    this.actualizarInvitacion(null);
    this.cancelacion.next();
    this.cancelacion.complete();
    this.codigo = '';
    this.codigoConfirmado = '';
  }
  private reloj?: ReturnType<typeof setTimeout>;
  private relojCopia?: ReturnType<typeof setTimeout>;

  private reiniciarCopia() {
    clearTimeout(this.relojCopia);
    this.copiado.set(false);
  }

  private actualizarInvitacion(invitacion: Invitacion | null) {
    if (
      this.invitacion()?.id !== invitacion?.id ||
      this.codigoGenerado() !== (invitacion?.code ?? '')
    )
      this.reiniciarCopia();
    clearTimeout(this.reloj);
    if (!invitacion) {
      this.invitacion.set(null);
      return;
    }
    const restante = Date.parse(invitacion.expiresAt) - Date.now();
    this.caducada.set(restante <= 0);
    this.invitacion.set(restante > 0 ? invitacion : null);
    if (restante > 0) {
      this.reloj = setTimeout(
        () => this.actualizarInvitacion(invitacion),
        Math.min(restante, 2_147_483_647),
      );
    } else this.confirmarCancelacion.set(false);
  }

  cargar() {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    this.error.set('');
    forkJoin({ link: this.pareja.consultar(), invitacion: this.pareja.actual() })
      .pipe(takeUntil(this.cancelacion), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ invitacion: { invitation }, link: { link } }) => {
          const anterior = this.invitacion();
          const actual =
            invitation && anterior?.id === invitation.id
              ? { ...invitation, code: invitation.code ?? anterior.code }
              : invitation;
          if (link || !actual) {
            if (!link && anterior && Date.parse(anterior.expiresAt) <= Date.now())
              this.caducada.set(true);
            this.actualizarInvitacion(null);
          } else this.actualizarInvitacion(actual);
          this.incierto.set(false);
          this.cargando.set(false);
          this.ocupado.set(false);
        },
        error: () => {
          this.pareja.vinculo.set(undefined);
          this.actualizarInvitacion(null);
          this.error.set('No se pudo consultar el vínculo. Inténtalo de nuevo.');
          this.cargando.set(false);
          this.ocupado.set(false);
        },
      });
  }
  generar() {
    if (this.ocupado()) return;
    this.reiniciarCopia();
    this.ocupado.set(true);
    this.error.set('');
    this.pareja
      .crear()
      .pipe(
        switchMap(({ invitation }) =>
          this.pareja.actual().pipe(
            switchMap(({ invitation: actual }) => {
              if (actual?.id !== invitation.id) throw new Error('Invitación sustituida');
              return this.pareja
                .consultar()
                .pipe(
                  map(({ link }) =>
                    link ? null : { ...actual, code: actual.code ?? invitation.code },
                  ),
                );
            }),
          ),
        ),
        takeUntil(this.cancelacion),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (actual) => {
          this.actualizarInvitacion(actual);
          this.ocupado.set(false);
        },
        error: () => {
          this.actualizarInvitacion(null);
          this.error.set('No se pudo confirmar la invitación. Consulta de nuevo su estado.');
          this.ocupado.set(false);
        },
      });
  }
  cancelar() {
    if (this.ocupado()) return;
    this.reiniciarCopia();
    this.ocupado.set(true);
    this.errorCancelacion.set('');
    this.pareja
      .cancelar()
      .pipe(takeUntil(this.cancelacion), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.ocupado.set(false);
          this.actualizarInvitacion(null);
          this.caducada.set(false);
          this.confirmarCancelacion.set(false);
        },
        error: () => {
          this.ocupado.set(false);
          this.errorCancelacion.set('No se pudo cancelar. Inténtalo de nuevo.');
        },
      });
  }
  previsualizar() {
    if (this.ocupado()) return;
    this.errorCodigo.set('');
    this.error.set('');
    const codigo = this.codigo.replace(/[\s-]/g, '').toUpperCase();
    if (!/^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{16}$/.test(codigo)) {
      this.errorCodigo.set(CODIGO_INVALIDO);
      this.host.nativeElement.querySelector<HTMLInputElement>('#codigo')?.focus();
      return;
    }
    this.ocupado.set(true);
    this.pareja
      .vistaPrevia(codigo)
      .pipe(takeUntil(this.cancelacion), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ inviter }) => {
          this.invitante.set(inviter.name || 'otra persona');
          this.celebrarInvitacion();
          this.codigoConfirmado = codigo;
          setTimeout(() =>
            this.host.nativeElement.querySelector<HTMLButtonElement>('#confirmar-vinculo')?.focus(),
          );
          this.ocupado.set(false);
        },
        error: (error: unknown) => {
          if (error instanceof HttpErrorResponse && error.status === 404) {
            this.errorCodigo.set(CODIGO_INVALIDO);
            this.host.nativeElement.querySelector<HTMLInputElement>('#codigo')?.focus();
          } else this.error.set('No se pudo consultar la invitación. Inténtalo de nuevo.');
          this.ocupado.set(false);
        },
      });
  }
  private celebrarInvitacion() {
    const movimientoReducido = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (movimientoReducido.matches) return;
    const cuenta = this.sesion.usuario();
    const rect = this.host.nativeElement.querySelector('#continuar')?.getBoundingClientRect();
    // Excepción visual aprobada para la invitación válida.
    void import('canvas-confetti')
      .then(({ default: confetti }) => {
        if (this.destruido || this.sesion.usuario() !== cuenta || movimientoReducido.matches)
          return;
        void confetti({
          particleCount: 24,
          spread: 50,
          origin: {
            x: rect ? (rect.left + rect.width / 2) / innerWidth : 0.5,
            y: rect ? rect.top / innerHeight : 0.5,
          },
          colors: ['--color-primary', '--color-mint', '--color-forest-deep'].map((token) =>
            getComputedStyle(document.documentElement).getPropertyValue(token).trim(),
          ),
          disableForReducedMotion: true,
        });
      })
      .catch(() => undefined);
  }
  aceptar() {
    if (this.ocupado() || this.incierto()) return;
    this.ocupado.set(true);
    this.error.set('');
    this.pareja
      .aceptar(this.codigoConfirmado)
      .pipe(
        timeout(15000),
        catchError((error: unknown) => {
          if (error instanceof HttpErrorResponse && error.status === 404) {
            this.ocupado.set(false);
            this.invitante.set(null);
            this.codigoConfirmado = '';
            this.errorCodigo.set(CODIGO_INVALIDO);
            setTimeout(() =>
              this.host.nativeElement.querySelector<HTMLInputElement>('#codigo')?.focus(),
            );
            return EMPTY;
          }
          return throwError(() => error);
        }),
        switchMap(() => this.pareja.consultar()),
        takeUntil(this.cancelacion),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: ({ link }) => {
          this.ocupado.set(false);
          if (link) {
            this.codigo = '';
            this.actualizarInvitacion(null);
            this.invitante.set(null);
          } else {
            this.incierto.set(true);
            this.error.set(
              'No se pudo confirmar el vínculo. Consulta su estado antes de reintentar.',
            );
          }
        },
        error: () => {
          this.ocupado.set(false);
          this.incierto.set(true);
          this.error.set(
            'No se pudo confirmar el resultado. Consulta el estado antes de reintentar.',
          );
          this.pareja
            .consultar()
            .pipe(takeUntil(this.cancelacion), takeUntilDestroyed(this.destroyRef))
            .subscribe({
              next: ({ link }) => {
                if (link) {
                  this.codigo = '';
                  this.invitante.set(null);
                  this.incierto.set(false);
                  this.error.set('');
                }
              },
              error: () => {
                this.incierto.set(true);
              },
            });
        },
      });
  }
  async copiar() {
    const anterior = this.invitacion();
    if (this.ocupado() || !anterior?.code) return;
    this.ocupado.set(true);
    this.error.set('');
    const usuario = this.sesion.usuario();
    try {
      const verificacion = await firstValueFrom(
        forkJoin({ actual: this.pareja.actual(), estado: this.pareja.consultar() }).pipe(
          takeUntil(this.cancelacion),
          takeUntilDestroyed(this.destroyRef),
        ),
        { defaultValue: null },
      );
      if (!verificacion || this.destruido || usuario !== this.sesion.usuario()) return;
      const actual = verificacion.actual.invitation;
      if (verificacion.estado.link || actual?.id !== anterior.id) {
        this.actualizarInvitacion(verificacion.estado.link ? null : actual);
        if (!actual && Date.parse(anterior.expiresAt) <= Date.now()) this.caducada.set(true);
        this.error.set('La invitación cambió o ya no está disponible.');
        return;
      }
      this.actualizarInvitacion({ ...actual, code: actual.code ?? anterior.code });
      const codigo = this.codigoGenerado();
      if (!codigo) return;
      await navigator.clipboard.writeText(codigo);
      if (
        !this.destruido &&
        usuario === this.sesion.usuario() &&
        this.codigoGenerado() === codigo
      ) {
        this.reiniciarCopia();
        this.copiado.set(true);
        this.relojCopia = setTimeout(() => this.copiado.set(false), 2000);
      }
    } catch {
      if (!this.destruido && usuario === this.sesion.usuario()) {
        this.actualizarInvitacion(null);
        this.error.set('No se pudo copiar el código. Consulta de nuevo su estado.');
      }
    } finally {
      if (!this.destruido && usuario === this.sesion.usuario()) this.ocupado.set(false);
    }
  }

  cancelarConfirmacion() {
    this.invitante.set(null);
    this.codigoConfirmado = '';
    setTimeout(() => this.host.nativeElement.querySelector<HTMLInputElement>('#codigo')?.focus());
  }
  fecha(valor: string) {
    return new Intl.DateTimeFormat('es-CO', {
      timeZone: 'America/Bogota',
      dateStyle: 'long',
      timeStyle: 'short',
    }).format(new Date(valor));
  }
}
