import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ParejaService } from '../../core/pareja.service';
import { SessionService } from '../../core/session.service';
import { Avatar } from '../../ui/avatar/avatar';
import { ConfirmDialog } from '../../ui/confirm-dialog/confirm-dialog';
import { Drawer } from '../../ui/drawer/drawer';
import { FormError } from '../../ui/form-error/form-error';
import { Icon } from '../../ui/icon/icon';
import { PageHeader } from '../../ui/page-header/page-header';

@Component({
  selector: 'app-configuracion',
  imports: [Avatar, ConfirmDialog, Drawer, FormError, FormsModule, Icon, PageHeader, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './configuracion.html',
  styleUrl: './configuracion.css',
})
export class Configuracion {
  readonly sesion = inject(SessionService);
  readonly pareja = inject(ParejaService);
  private readonly destroy = inject(DestroyRef);
  readonly editando = signal(false);
  readonly descartar = signal(false);
  readonly confirmar = signal(false);
  readonly ocupado = signal(false);
  readonly nombre = signal('');
  readonly tocado = signal(false);
  readonly error = signal('');
  readonly aviso = signal('');

  errorNombre(): string {
    const nombre = this.nombre().trim();
    return !nombre || nombre.length > 100 ? 'Indica un nombre de hasta 100 caracteres.' : '';
  }
  abrir(): void {
    this.nombre.set(this.sesion.usuario()?.name ?? '');
    this.tocado.set(false);
    this.error.set('');
    this.aviso.set('');
    this.editando.set(true);
  }
  cerrar(): void {
    if (this.ocupado() || this.descartar()) return;
    if (this.nombre() !== (this.sesion.usuario()?.name ?? '')) this.descartar.set(true);
    else this.editando.set(false);
  }
  guardar(): void {
    if (this.ocupado()) return;
    this.tocado.set(true);
    if (this.errorNombre()) {
      document.getElementById('nombre-cuenta')?.focus();
      return;
    }
    this.ocupado.set(true);
    this.error.set('');
    this.sesion
      .cambiarNombre(this.nombre().trim())
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe((resultado) => {
        this.ocupado.set(false);
        if (!resultado.ok) this.error.set(resultado.error);
        else {
          this.editando.set(false);
          this.aviso.set('Nombre actualizado.');
        }
      });
  }
  finalizar(): void {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    this.error.set('');
    this.pareja
      .finalizar()
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: () => {
          this.ocupado.set(false);
          this.confirmar.set(false);
          this.aviso.set('El vínculo ha finalizado.');
        },
        error: () => {
          this.ocupado.set(false);
          this.error.set('No se pudo finalizar el vínculo. Inténtalo de nuevo.');
        },
      });
  }
  reintentar(): void {
    this.pareja
      .consultar()
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({ error: () => undefined });
  }
}
