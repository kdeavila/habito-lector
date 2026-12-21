import {
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  OnDestroy,
  effect,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import confetti from 'canvas-confetti';
import { FormsModule } from '@angular/forms';
import {
  EMPTY,
  Subject,
  catchError,
  forkJoin,
  switchMap,
  takeUntil,
  throwError,
  timeout,
} from 'rxjs';
import { SessionService } from '../../core/session.service';
import { Invitacion, ParejaService } from '../../core/pareja.service';
import { ConfirmDialog } from '../../ui/confirm-dialog/confirm-dialog';
import { FormError } from '../../ui/form-error/form-error';
import { PageHeader } from '../../ui/page-header/page-header';

@Component({
  selector: 'app-en-pareja',
  imports: [FormsModule, PageHeader, ConfirmDialog, FormError],
  templateUrl: './en-pareja.html',
  styleUrl: './en-pareja.css',
})
export class EnPareja implements OnDestroy {
  readonly pareja = inject(ParejaService);
  readonly ocupado = signal(false);
  readonly cargando = signal(true);
  readonly error = signal('');
  readonly invitacion = signal<Invitacion | null>(null);
  readonly codigoGenerado = signal('');
  readonly invitante = signal<string | null>(null);
  readonly incierto = signal(false);
  readonly copiado = signal(false);
  readonly errorCodigo = signal('');
  readonly errorFormulario = signal('');
  readonly confirmarCancelacion = signal(false);
  readonly errorCancelacion = signal('');
  readonly avisoStorage = signal(false);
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
        this.borrarGuardado(this.usuarioId);
        this.usuarioId = id;
        this.cancelacion.next();
        this.codigo = '';
        this.codigoConfirmado = '';
        this.codigoGenerado.set('');
        this.copiado.set(false);
        this.invitacion.set(null);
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
    if (this.codigoGenerado() && !this.ocupado()) this.cargar();
  }
  ngOnDestroy() {
    this.destruido = true;
    clearTimeout(this.reloj);
    this.cancelacion.next();
    this.cancelacion.complete();
    this.codigo = '';
    this.codigoGenerado.set('');
  }
  private clave(id = this.usuarioId) {
    return `habito-invitacion:${id}`;
  }
  private borrarGuardado(id = this.usuarioId) {
    if (!id) return;
    try {
      sessionStorage.removeItem(this.clave(id));
    } catch {
      this.avisoStorage.set(true);
    }
  }
  private guardar(id: string, code: string) {
    if (!this.usuarioId) return;
    try {
      sessionStorage.setItem(this.clave(), JSON.stringify({ id, code }));
    } catch {
      this.avisoStorage.set(true);
    }
  }
  private recuperar(): { id: string; code: string } | null {
    if (!this.usuarioId) return null;
    try {
      const value = sessionStorage.getItem(this.clave());
      if (!value) return null;
      const data: unknown = JSON.parse(value);
      if (
        data &&
        typeof data === 'object' &&
        'id' in data &&
        'code' in data &&
        typeof data.id === 'string' &&
        typeof data.code === 'string'
      )
        return { id: data.id, code: data.code };
    } catch {
      this.avisoStorage.set(true);
    }
    return null;
  }
  private reloj?: ReturnType<typeof setTimeout>;
  private programarCaducidad() {
    clearTimeout(this.reloj);
    const fecha = this.invitacion()?.expiresAt;
    if (!fecha) return;
    this.reloj = setTimeout(
      () => {
        this.codigoGenerado.set('');
        this.invitacion.set(null);
        this.borrarGuardado();
      },
      Math.max(0, new Date(fecha).getTime() - Date.now()),
    );
  }
  cargar() {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    this.error.set('');
    const codigoMemoria = this.codigoGenerado();
    const invitacionMemoria = this.invitacion();
    this.codigoGenerado.set('');
    forkJoin({ link: this.pareja.consultar(), invitacion: this.pareja.actual() })
      .pipe(takeUntil(this.cancelacion), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ invitacion, link }) => {
          if (this.destruido) return;
          const guardado =
            this.recuperar() ??
            (codigoMemoria && invitacionMemoria
              ? { id: invitacionMemoria.id, code: codigoMemoria }
              : null);
          if (
            !link.link &&
            invitacion.invitation &&
            guardado?.id === invitacion.invitation.id &&
            new Date(invitacion.invitation.expiresAt).getTime() > Date.now()
          )
            this.codigoGenerado.set(guardado.code);
          else if (guardado) this.borrarGuardado();
          this.invitacion.set(invitacion.invitation);
          this.programarCaducidad();
          this.incierto.set(false);
          this.cargando.set(false);
          this.ocupado.set(false);
        },
        error: () => {
          if (this.destruido) return;
          this.pareja.vinculo.set(undefined);
          this.codigoGenerado.set('');
          this.error.set('No se pudo consultar el vínculo. Inténtalo de nuevo.');
          this.cargando.set(false);
          this.ocupado.set(false);
        },
      });
  }
  generar() {
    if (this.ocupado()) return;
    this.copiado.set(false);
    this.ocupado.set(true);
    this.error.set('');
    this.codigoGenerado.set('');
    this.borrarGuardado();
    let codigoPendiente = '';
    this.pareja
      .crear()
      .pipe(
        switchMap(({ invitation }) =>
          this.pareja.actual().pipe(
            switchMap(({ invitation: actual }) => {
              if (actual?.id !== invitation.id) throw new Error('Invitación sustituida');
              this.invitacion.set(actual);
              this.guardar(invitation.id, invitation.code);
              codigoPendiente = invitation.code;
              return this.pareja.consultar();
            }),
          ),
        ),
        takeUntil(this.cancelacion),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: ({ link }) => {
          if (!this.destruido) {
            this.ocupado.set(false);
            if (link) {
              this.borrarGuardado();
              this.codigoGenerado.set('');
            } else {
              this.codigoGenerado.set(codigoPendiente);
              this.programarCaducidad();
            }
          }
        },
        error: () => {
          if (!this.destruido) {
            this.codigoGenerado.set('');
            this.error.set('No se pudo confirmar la invitación. Consulta de nuevo su estado.');
            this.ocupado.set(false);
          }
        },
      });
  }
  cancelar() {
    if (this.ocupado()) return;
    this.copiado.set(false);
    this.ocupado.set(true);
    this.errorCancelacion.set('');
    this.pareja
      .cancelar()
      .pipe(takeUntil(this.cancelacion), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.ocupado.set(false);
          this.codigoGenerado.set('');
          this.invitacion.set(null);
          this.borrarGuardado();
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
    this.errorFormulario.set('');
    const codigo = this.codigo;
    if (
      !/^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{16}$/.test(codigo.replace(/[\s-]/g, '').toUpperCase())
    ) {
      this.errorCodigo.set('Revisa el código de invitación.');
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
          if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            const rect = this.host.nativeElement
              .querySelector('#continuar')
              ?.getBoundingClientRect();
            void confetti({
              particleCount: 24,
              spread: 50,
              origin: {
                x: rect ? (rect.left + rect.width / 2) / innerWidth : 0.5,
                y: rect ? rect.top / innerHeight : 0.5,
              },
              // Excepción visual aprobada para la invitación válida.
              colors: ['--color-primary', '--color-mint', '--color-forest-deep'].map((token) =>
                getComputedStyle(document.documentElement).getPropertyValue(token).trim(),
              ),
              disableForReducedMotion: true,
            });
          }
          this.codigoConfirmado = codigo;
          setTimeout(() =>
            this.host.nativeElement.querySelector<HTMLButtonElement>('#confirmar-vinculo')?.focus(),
          );
          this.ocupado.set(false);
        },
        error: (error: unknown) => {
          if (error instanceof HttpErrorResponse && error.status === 404) {
            this.errorCodigo.set('La invitación no está disponible. Revisa el código.');
            this.host.nativeElement.querySelector<HTMLInputElement>('#codigo')?.focus();
          } else
            this.errorFormulario.set('No se pudo consultar la invitación. Inténtalo de nuevo.');
          this.ocupado.set(false);
        },
      });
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
            this.errorCodigo.set('La invitación no está disponible. Revisa el código.');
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
            this.borrarGuardado();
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
    if (this.ocupado()) return;
    this.ocupado.set(true);
    const id = this.usuarioId;
    try {
      const verificacion = await new Promise<{ invitation: Invitacion | null; link: boolean }>(
        (resolve, reject) =>
          forkJoin({ actual: this.pareja.actual(), estado: this.pareja.consultar() }).subscribe({
            next: (x) => resolve({ invitation: x.actual.invitation, link: !!x.estado.link }),
            error: reject,
          }),
      );
      if (this.destruido || id !== this.usuarioId) return;
      if (
        verificacion.link ||
        !verificacion.invitation ||
        verificacion.invitation.id !== this.invitacion()?.id
      ) {
        this.codigoGenerado.set('');
        this.borrarGuardado();
        this.error.set('La invitación cambió o ya no está disponible.');
        return;
      }
      await navigator.clipboard.writeText(this.codigoGenerado());
      if (!this.destruido && id === this.usuarioId) this.copiado.set(true);
    } catch {
      if (!this.destruido && id === this.usuarioId) {
        this.codigoGenerado.set('');
        this.copiado.set(false);
        this.error.set(
          'No se pudo verificar el código. Consulta de nuevo el estado antes de copiar.',
        );
      }
    } finally {
      if (!this.destruido && id === this.usuarioId) this.ocupado.set(false);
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
