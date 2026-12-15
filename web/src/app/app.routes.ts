import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/guards';
import { Shell } from './layout/shell/shell';
import { Acceso } from './pages/acceso/acceso';
import { Biblioteca } from './pages/biblioteca/biblioteca';
import { Inicio } from './pages/inicio/inicio';
import { Configuracion, Duelos, EnPareja, Logros, MiActividad } from './pages/vacias/vacias';

export const routes: Routes = [
  { path: '', redirectTo: 'inicio', pathMatch: 'full' },
  { path: 'acceso', component: Acceso, canActivate: [guestGuard] },
  { path: '', component: Shell, canActivate: [authGuard], children: [
    { path: 'inicio', component: Inicio },
    { path: 'biblioteca', component: Biblioteca },
    { path: 'mi-actividad', component: MiActividad },
    { path: 'logros', component: Logros },
    { path: 'en-pareja', component: EnPareja },
    { path: 'duelos', component: Duelos },
    { path: 'configuracion', component: Configuracion },
  ] },
];
