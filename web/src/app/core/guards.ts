import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map, of } from 'rxjs';
import { SessionService } from './session.service';

function comprobarSesion() {
  const sesion = inject(SessionService);
  const router = inject(Router);
  const comprobacion = sesion.estado() === 'cargando' ? sesion.cargar() : of({ ok: true as const });
  return { sesion, router, comprobacion };
}

export const authGuard: CanActivateFn = () => {
  const { sesion, router, comprobacion } = comprobarSesion();
  return comprobacion.pipe(
    map((resultado) =>
      resultado.ok ? sesion.estado() === 'autenticado' || router.createUrlTree(['/acceso']) : false,
    ),
  );
};

export const guestGuard: CanActivateFn = () => {
  const { sesion, router, comprobacion } = comprobarSesion();
  return comprobacion.pipe(
    map((resultado) =>
      resultado.ok ? sesion.estado() !== 'autenticado' || router.createUrlTree(['/inicio']) : false,
    ),
  );
};
