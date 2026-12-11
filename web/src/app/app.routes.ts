import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './auth/auth.guards';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'inicio' },
  {
    path: 'acceso',
    title: 'Acceso · Hábito Lector',
    canActivate: [guestGuard],
    loadComponent: () => import('./pages/acceso/acceso').then((m) => m.AccesoPage),
  },
  {
    path: 'inicio',
    title: 'Inicio · Hábito Lector',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/inicio/inicio').then((m) => m.InicioPage),
  },
  {
    path: 'biblioteca',
    title: 'Biblioteca · Hábito Lector',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/biblioteca/biblioteca').then((m) => m.BibliotecaPage),
  },
  {
    path: 'actividad',
    title: 'Mi actividad · Hábito Lector',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/actividad/actividad').then((m) => m.ActividadPage),
  },
  {
    path: 'logros',
    title: 'Logros · Hábito Lector',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/logros/logros').then((m) => m.LogrosPage),
  },
  {
    path: 'pareja',
    title: 'En pareja · Hábito Lector',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/pareja/pareja').then((m) => m.ParejaPage),
  },
  {
    path: 'duelos',
    title: 'Duelos · Hábito Lector',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/duelos/duelos').then((m) => m.DuelosPage),
  },
  {
    path: 'configuracion',
    title: 'Configuración · Hábito Lector',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./pages/configuracion/configuracion').then((m) => m.ConfiguracionPage),
  },
  { path: '**', redirectTo: 'inicio' },
];
