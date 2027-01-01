import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, catchError, finalize, map, of, shareReplay, switchMap } from 'rxjs';
import { API_URL } from './config';

export interface Usuario {
  readonly id: string;
  readonly email: string;
  readonly name: string;
}

export type EstadoSesion = 'cargando' | 'autenticado' | 'anónimo';
export type ResultadoSesion = { ok: true } | { ok: false; error: string };

@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly http = inject(HttpClient);
  private readonly estadoInterno = signal<EstadoSesion>('cargando');
  private readonly usuarioInterno = signal<Usuario | null>(null);
  private solicitud: Observable<ResultadoSesion> | null = null;

  readonly estado = this.estadoInterno.asReadonly();
  readonly usuario = this.usuarioInterno.asReadonly();

  cargar(): Observable<ResultadoSesion> {
    if (this.solicitud) return this.solicitud;
    this.estadoInterno.set('cargando');
    this.solicitud = this.http.get<{ user: Usuario }>(`${API_URL}/me`).pipe(
      map(({ user }): ResultadoSesion => {
        this.usuarioInterno.set(user);
        this.estadoInterno.set('autenticado');
        return { ok: true };
      }),
      catchError((error: unknown): Observable<ResultadoSesion> => {
        this.usuarioInterno.set(null);
        if (error instanceof HttpErrorResponse && error.status === 401) {
          this.estadoInterno.set('anónimo');
          return of({ ok: true });
        }
        return of({ ok: false, error: 'No se pudo consultar la sesión. Inténtalo de nuevo.' });
      }),
      finalize(() => {
        this.solicitud = null;
      }),
      shareReplay({ bufferSize: 1, refCount: false }),
    );
    return this.solicitud;
  }

  iniciarSesion(correo: string, clave: string): Observable<ResultadoSesion> {
    return this.http
      .post(`${API_URL}/api/auth/sign-in/email`, { email: correo, password: clave })
      .pipe(
        switchMap(() => {
          try {
            sessionStorage.removeItem('habito-acompanamiento-cerrado');
          } catch {
            /* El almacenamiento puede estar deshabilitado. */
          }
          return this.cargar();
        }),
        map(
          (resultado): ResultadoSesion =>
            resultado.ok && this.estado() !== 'autenticado'
              ? { ok: false, error: 'No se pudo confirmar la sesión.' }
              : resultado,
        ),
        catchError((error: unknown) =>
          of({ ok: false, error: this.mensajeError(error) } as ResultadoSesion),
        ),
      );
  }

  crearCuenta(nombre: string, correo: string, clave: string): Observable<ResultadoSesion> {
    return this.http
      .post(`${API_URL}/api/auth/sign-up/email`, { name: nombre, email: correo, password: clave })
      .pipe(
        switchMap(() => {
          try {
            sessionStorage.removeItem('habito-acompanamiento-cerrado');
          } catch {
            /* El almacenamiento puede estar deshabilitado. */
          }
          return this.cargar();
        }),
        map(
          (resultado): ResultadoSesion =>
            resultado.ok && this.estado() !== 'autenticado'
              ? { ok: false, error: 'No se pudo confirmar la sesión. Inténtalo de nuevo.' }
              : resultado,
        ),
        catchError((error: unknown) =>
          of({ ok: false, error: this.mensajeError(error) } as ResultadoSesion),
        ),
      );
  }

  cambiarNombre(nombre: string): Observable<ResultadoSesion> {
    const usuario = this.usuario();
    return this.http.patch(`${API_URL}/api/me`, { name: nombre }).pipe(
      map((): ResultadoSesion => {
        if (usuario && this.usuario()?.id === usuario.id) {
          this.usuarioInterno.set({ ...usuario, name: nombre });
        }
        return { ok: true };
      }),
      catchError((error: unknown) =>
        of({ ok: false, error: this.mensajeError(error) } as ResultadoSesion),
      ),
    );
  }

  cerrarSesion(): Observable<ResultadoSesion> {
    return this.http.post(`${API_URL}/api/auth/sign-out`, {}).pipe(
      map((): ResultadoSesion => {
        this.usuarioInterno.set(null);
        this.estadoInterno.set('anónimo');
        return { ok: true };
      }),
      catchError((error: unknown) =>
        of({ ok: false, error: this.mensajeError(error) } as ResultadoSesion),
      ),
    );
  }

  private mensajeError(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 401) return 'Correo o clave incorrectos, o sesión expirada.';
      if (error.status === 403) return 'Este correo no tiene acceso a esta biblioteca privada.';
      if (error.status === 409) return 'Este correo ya tiene una cuenta. Prueba a entrar.';
      if (error.status === 400) return 'Revisa los datos e inténtalo de nuevo.';
      if (error.status === 429) return 'Demasiados intentos. Inténtalo más tarde.';
    }
    return 'No se pudo completar la solicitud. Inténtalo de nuevo.';
  }
}
