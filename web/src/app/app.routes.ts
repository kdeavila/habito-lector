import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/guards';
import { Shell } from './layout/shell/shell';
import { Acceso } from './pages/acceso/acceso';
import { Biblioteca } from './pages/biblioteca/biblioteca';
import { Inicio } from './pages/inicio/inicio';
import { Actividad } from './pages/actividad/actividad';
import { Logros } from './pages/logros/logros';
import { Configuracion } from './pages/configuracion/configuracion';

export const routes: Routes = [
  { path: '', redirectTo: 'inicio', pathMatch: 'full' },
  { path: 'acceso', component: Acceso, canActivate: [guestGuard] },
  {
    path: '',
    component: Shell,
    canActivate: [authGuard],
    children: [
      { path: 'inicio', component: Inicio },
      { path: 'biblioteca', component: Biblioteca },
      { path: 'mi-actividad', component: Actividad },
      { path: 'logros', component: Logros },
      {
        path: 'en-pareja',
        loadComponent: () => import('./pages/en-pareja/en-pareja').then((m) => m.EnPareja),
      },
      {
        path: 'duelos',
        loadComponent: () => import('./pages/duelos/duelos').then((m) => m.Duelos),
      },
      { path: 'configuracion', component: Configuracion },
    ],
  },
];
