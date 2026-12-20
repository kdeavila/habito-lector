import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/guards';
import { Shell } from './layout/shell/shell';
import { Acceso } from './pages/acceso/acceso';
import { Biblioteca } from './pages/biblioteca/biblioteca';
import { Inicio } from './pages/inicio/inicio';
import { Actividad } from './pages/actividad/actividad';
import { Logros } from './pages/logros/logros';
import { Configuracion, Duelos } from './pages/vacias/vacias';
import { EnPareja } from './pages/en-pareja/en-pareja';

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
      { path: 'en-pareja', component: EnPareja },
      { path: 'duelos', component: Duelos },
      { path: 'configuracion', component: Configuracion },
    ],
  },
];
