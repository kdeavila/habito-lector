import { Accompaniment } from '../../ui/accompaniment/accompaniment';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { catchError, forkJoin, map, of, tap } from 'rxjs';
import { ParejaService } from '../../core/pareja.service';
import { RitualService, RITUAL_VACIO, fraseRitual, type Ritual } from '../../core/ritual.service';
import { SessionService } from '../../core/session.service';
import { Chip } from '../../ui/chip/chip';
import { ConfirmDialog } from '../../ui/confirm-dialog/confirm-dialog';
import { FormError } from '../../ui/form-error/form-error';
import { PageHeader } from '../../ui/page-header/page-header';

@Component({
  selector: 'app-configuracion',
  imports: [Accompaniment, Chip, ConfirmDialog, FormError, FormsModule, PageHeader, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './configuracion.html',
  styleUrl: './configuracion.css',
})
export class Configuracion {
  readonly sesion = inject(SessionService);
  readonly pareja = inject(ParejaService);
  readonly accompaniment = viewChild(Accompaniment);
  private readonly rituales = inject(RitualService);
  private readonly router = inject(Router);
  private readonly destroy = inject(DestroyRef);
  readonly nombre = signal(this.sesion.usuario()?.name ?? '');
  readonly ritual = signal<Ritual>({ ...RITUAL_VACIO });
  private readonly nombreGuardado = signal(this.nombre());
  private readonly ritualGuardado = signal<Ritual>({ ...RITUAL_VACIO });
  readonly cargando = signal(true);
  readonly errorCarga = signal(false);
  readonly ocupado = signal(false);
  readonly confirmar = signal(false);
  readonly errorVinculo = signal('');
  readonly avisoVinculo = signal('');
  readonly error = signal(false);
  readonly guardado = signal(false);
  readonly tocado = signal(false);
  readonly errorSesion = signal('');
  readonly frase = computed(() => fraseRitual(this.ritual()));
  readonly cambios = computed(
    () =>
      this.nombre() !== this.nombreGuardado() ||
      JSON.stringify(this.ritual()) !== JSON.stringify(this.ritualGuardado()) ||
      !!this.accompaniment()?.changed(),
  );

  constructor() {
    this.cargar();
  }
  cargar(): void {
    this.cargando.set(true);
    this.errorCarga.set(false);
    this.rituales
      .consultar()
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: ({ ritual }) => {
          const valor = ritual ?? { ...RITUAL_VACIO };
          this.ritual.set({ ...valor });
          this.ritualGuardado.set({ ...valor });
          this.cargando.set(false);
        },
        error: () => {
          this.errorCarga.set(true);
          this.cargando.set(false);
        },
      });
  }
  actualizar(campo: keyof Ritual, valor: string): void {
    this.ritual.update((ritual) => ({ ...ritual, [campo]: valor }));
    this.guardado.set(false);
  }
  errorNombre(): string {
    const nombre = this.nombre().trim();
    return !nombre || nombre.length > 100 ? 'Indica un nombre de hasta 100 caracteres.' : '';
  }
  descartar(): void {
    this.nombre.set(this.nombreGuardado());
    this.ritual.set({ ...this.ritualGuardado() });
    this.accompaniment()?.discard();
    this.error.set(false);
    this.guardado.set(false);
    this.tocado.set(false);
  }
  guardar(): void {
    if (this.ocupado() || this.cargando() || this.errorCarga() || !this.cambios()) return;
    this.tocado.set(true);
    if (this.errorNombre()) {
      document.getElementById('nombre-cuenta')?.focus();
      return;
    }
    this.ocupado.set(true);
    this.error.set(false);
    this.guardado.set(false);
    const nombre = this.nombre().trim();
    const ritual = {
      when: this.ritual().when.trim(),
      place: this.ritual().place.trim(),
      reward: this.ritual().reward.trim(),
    };
    const guardarNombre =
      nombre !== this.nombreGuardado()
        ? this.sesion.cambiarNombre(nombre).pipe(
            tap((resultado) => {
              if (resultado.ok) {
                this.nombreGuardado.set(nombre);
                this.nombre.set(nombre);
              }
            }),
            map((resultado) => resultado.ok),
          )
        : of(true);
    const guardarRitual =
      JSON.stringify(ritual) !== JSON.stringify(this.ritualGuardado())
        ? this.rituales.guardar(ritual).pipe(
            tap(({ ritual: valor }) => {
              this.ritualGuardado.set({ ...valor });
              this.ritual.set({ ...valor });
            }),
            map(() => true),
            catchError(() => of(false)),
          )
        : of(true);
    forkJoin([guardarNombre, guardarRitual, this.accompaniment()?.save() ?? of(true)])
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe(([nombreOk, ritualOk, accompanimentOk]) => {
        this.ocupado.set(false);
        if (nombreOk && ritualOk && accompanimentOk) {
          this.nombre.set(nombre);
          this.ritual.set(ritual);
          this.guardado.set(true);
        } else this.error.set(true);
      });
  }
  salir(): void {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    this.errorSesion.set('');
    this.sesion
      .cerrarSesion()
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe((resultado) => {
        this.ocupado.set(false);
        if (resultado.ok) void this.router.navigateByUrl('/acceso');
        else this.errorSesion.set(resultado.error);
      });
  }
  finalizar(): void {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    this.errorVinculo.set('');
    this.pareja
      .finalizar()
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: () => {
          this.ocupado.set(false);
          this.confirmar.set(false);
          this.avisoVinculo.set('El vínculo ha finalizado.');
        },
        error: () => {
          this.ocupado.set(false);
          this.errorVinculo.set('No se pudo finalizar el vínculo. Inténtalo de nuevo.');
        },
      });
  }
  reintentarVinculo(): void {
    this.pareja
      .consultar()
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({ error: () => undefined });
  }
}
