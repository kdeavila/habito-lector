import { ParejaService } from '../../core/pareja.service';
import { Menu, MenuItem, MenuTrigger } from '../../ui/menu/menu';
import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { SessionService } from '../../core/session.service';
import { Avatar } from '../../ui/avatar/avatar';
import { NavItem } from '../../ui/nav-item/nav-item';
import { Icon } from '../../ui/icon/icon';
import { RegistroLecturaService } from '../../core/registro-lectura.service';
import { RegistrarLecturaPanel } from '../registrar-lectura-panel/registrar-lectura-panel';

@Component({
  selector: 'app-shell',
  imports: [
    RouterLink,
    RouterOutlet,
    Icon,
    Avatar,
    NavItem,
    RegistrarLecturaPanel,
    Menu,
    MenuItem,
    MenuTrigger,
  ],
  templateUrl: './shell.html',
  styleUrl: './shell.css',
})
export class Shell {
  readonly pareja = inject(ParejaService);
  readonly registro = inject(RegistroLecturaService);
  private readonly sesion = inject(SessionService);
  private readonly router = inject(Router);
  readonly usuario = this.sesion.usuario;
  readonly error = signal('');
  readonly cerrando = signal(false);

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
