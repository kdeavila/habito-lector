import {
  Component,
  ElementRef,
  HostListener,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { SessionService } from '../../core/session.service';
import { Icon } from '../../ui/icon/icon';
import { RegistroLecturaService } from '../../core/registro-lectura.service';
import { RegistrarLecturaPanel } from '../registrar-lectura-panel/registrar-lectura-panel';

@Component({
  selector: 'app-shell',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, Icon, RegistrarLecturaPanel],
  templateUrl: './shell.html',
  styleUrl: './shell.css',
})
export class Shell {
  readonly registro = inject(RegistroLecturaService);
  private readonly sesion = inject(SessionService);
  private readonly router = inject(Router);
  private readonly element = inject(ElementRef<HTMLElement>);
  private readonly cuenta = viewChild<ElementRef<HTMLButtonElement>>('cuenta');
  readonly usuario = this.sesion.usuario;
  readonly menuAbierto = signal(false);
  readonly error = signal('');
  readonly cerrando = signal(false);
  readonly iniciales = computed(() =>
    (() => {
      const partes = (this.usuario()?.name ?? '')
        .trim()
        .split(/\s+/)
        .filter(
          (parte) =>
            parte && !['de', 'del', 'la', 'las', 'los', 'y'].includes(parte.toLocaleLowerCase()),
        );
      return [partes[0], partes.length > 1 ? partes[partes.length - 1] : '']
        .filter(Boolean)
        .map((parte) => Array.from(parte)[0].toLocaleUpperCase())
        .join('');
    })(),
  );

  cerrarMenu(): void {
    if (!this.menuAbierto()) return;
    this.menuAbierto.set(false);
    this.cuenta()?.nativeElement.focus();
  }

  @HostListener('document:keydown.escape') escapar(): void {
    this.cerrarMenu();
  }
  @HostListener('document:click', ['$event']) fuera(evento: MouseEvent): void {
    const area = this.element.nativeElement.querySelector('.account-area');
    if (this.menuAbierto() && evento.target instanceof Node && !area?.contains(evento.target))
      this.cerrarMenu();
  }

  salir(): void {
    if (this.cerrando()) return;
    this.cerrando.set(true);
    this.error.set('');
    this.sesion.cerrarSesion().subscribe((resultado) => {
      this.cerrando.set(false);
      if (resultado.ok) void this.router.navigateByUrl('/acceso');
      else this.error.set(resultado.error);
    });
  }
}
