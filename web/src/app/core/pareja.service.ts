import { HttpClient } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { finalize, Observable, shareReplay, tap } from 'rxjs';
import { API_URL } from './config';
import { SessionService } from './session.service';

export interface Vinculo {
  id: string;
  startedAt: string;
  partner: { name: string | null };
}
export interface Invitacion {
  id: string;
  createdAt: string;
  expiresAt: string;
  code?: string;
}

export function primerNombre(nombre: string | null | undefined): string {
  return nombre?.trim().split(/\s+/)[0] || 'Tu pareja';
}

export function textosBiblioteca(vinculo: Vinculo | null | undefined) {
  const nombre = primerNombre(vinculo?.partner.name);
  const avisos = {
    agregar:
      vinculo === undefined
        ? 'El libro quedará en la biblioteca.'
        : vinculo
          ? `${nombre} también lo verá.`
          : 'Se añadirá a tu biblioteca.',
    editar: vinculo ? `${nombre} verá los cambios de título, autor y portada.` : '',
    archivar: vinculo ? ` ${nombre} lo seguirá viendo igual.` : '',
  };

  if (vinculo === undefined) {
    return {
      ...avisos,
      titulo: 'Biblioteca',
      subtitulo: 'Libros y lecturas.',
      estanteria: 'Estantería',
      unidad: 'libros',
      unidadSingular: 'libro',
    };
  }
  return vinculo
    ? {
        ...avisos,
        titulo: 'Nuestra biblioteca',
        subtitulo: 'Los libros de los dos, en un solo estante.',
        estanteria: 'Nuestra estantería',
        unidad: 'libros compartidos',
        unidadSingular: 'libro compartido',
      }
    : {
        ...avisos,
        titulo: 'Mi biblioteca',
        subtitulo: 'Tus libros, en un solo estante.',
        estanteria: 'Tu estantería',
        unidad: 'libros',
        unidadSingular: 'libro',
      };
}

@Injectable({ providedIn: 'root' })
export class ParejaService {
  private readonly http = inject(HttpClient);
  private readonly sesion = inject(SessionService);
  readonly vinculo = signal<Vinculo | null | undefined>(undefined);
  readonly vinculado = computed(() => !!this.vinculo());
  readonly error = signal(false);
  private solicitud?: { usuario: string; respuesta: Observable<{ link: Vinculo | null }> };
  readonly textos = computed(() => textosBiblioteca(this.vinculo()));
  readonly nombrePareja = computed(() => primerNombre(this.vinculo()?.partner.name));
  private usuarioId = this.sesion.usuario()?.id;
  private version = 0;
  constructor() {
    effect((onCleanup) => {
      const id = this.sesion.usuario()?.id;
      if (id) {
        try {
          // Elimina códigos guardados por el cliente anterior.
          sessionStorage.removeItem(`habito-invitacion:${id}`);
        } catch {
          /* El almacenamiento puede estar deshabilitado. */
        }
      }
      if (id !== this.usuarioId) {
        this.version++;
        this.usuarioId = id;
        this.vinculo.set(undefined);
        this.error.set(false);
        this.solicitud = undefined;
      }
      if (id && untracked(() => this.vinculo()) === undefined) {
        const subscription = untracked(() =>
          this.consultar().subscribe({ error: () => undefined }),
        );
        onCleanup(() => subscription.unsubscribe());
      }
    });
  }
  consultar() {
    const usuario = this.sesion.usuario();
    const version = this.version;
    if (this.solicitud && this.solicitud.usuario === usuario?.id) return this.solicitud.respuesta;
    this.error.set(false);
    const respuesta = this.http.get<{ link: Vinculo | null }>(`${API_URL}/api/links/current`).pipe(
      tap({
        next: ({ link }) => {
          if (this.sesion.usuario()?.id === usuario?.id && version === this.version)
            this.vinculo.set(link);
        },
        error: () => {
          if (this.sesion.usuario()?.id === usuario?.id && version === this.version) {
            this.vinculo.set(undefined);
            this.error.set(true);
          }
        },
      }),
      finalize(() => {
        if (this.solicitud?.respuesta === respuesta) this.solicitud = undefined;
      }),
      shareReplay({ bufferSize: 1, refCount: true }),
    );
    this.solicitud = { usuario: usuario?.id ?? '', respuesta };
    return respuesta;
  }
  actual() {
    return this.http.get<{ invitation: Invitacion | null }>(`${API_URL}/api/invitations/current`);
  }
  crear() {
    return this.http.post<{ invitation: Invitacion & { code: string } }>(
      `${API_URL}/api/invitations`,
      {},
    );
  }
  cancelar() {
    return this.http.delete(`${API_URL}/api/invitations/current`);
  }
  finalizar() {
    const usuario = this.sesion.usuario()?.id;
    return this.http.delete<{ ok: boolean }>(`${API_URL}/api/links/current`).pipe(
      tap(() => {
        if (this.sesion.usuario()?.id === usuario) {
          this.version++;
          this.solicitud = undefined;
          this.vinculo.set(null);
          this.error.set(false);
        }
      }),
    );
  }
  vistaPrevia(code: string) {
    return this.http.post<{ inviter: { name: string | null } }>(
      `${API_URL}/api/invitations/preview`,
      { code },
    );
  }
  aceptar(code: string) {
    return this.http.post<{ ok: boolean }>(`${API_URL}/api/invitations/accept`, { code });
  }
}
