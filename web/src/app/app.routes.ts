import { Component, inject, signal } from '@angular/core';
import { Router, Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/guards';
import { SessionService } from './core/session.service';
import { Acceso } from './pages/acceso/acceso';

@Component({
  selector: 'app-inicio',
  template: `<h1>Inicio</h1><button type="button" (click)="salir()">Cerrar sesión</button>@if (error()) { <p role="alert">{{ error() }}</p> }`,
})
class Inicio {
  private readonly sesion = inject(SessionService);
  private readonly router = inject(Router);
  readonly error = signal('');
  salir(): void {
    this.sesion.cerrarSesion().subscribe((resultado) => {
      if (resultado.ok) void this.router.navigateByUrl('/acceso');
      else this.error.set(resultado.error);
    });
  }
}

export const routes: Routes = [
  { path: '', redirectTo: 'inicio', pathMatch: 'full' },
  { path: 'acceso', component: Acceso, canActivate: [guestGuard] },
  { path: 'inicio', component: Inicio, canActivate: [authGuard] },
];
