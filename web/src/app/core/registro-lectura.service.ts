import { Injectable, computed, signal } from '@angular/core';
export type OrigenRegistro = 'inicio' | 'biblioteca' | 'duelos';
export type SolicitudRegistro = { libroId?: string } & (
  | { origen: Exclude<OrigenRegistro, 'duelos'> }
  | { origen: 'duelos'; semana: { desde: string; hasta: string; ahora: string } }
);
@Injectable({ providedIn: 'root' })
export class RegistroLecturaService {
  private readonly solicitudInterna = signal<SolicitudRegistro | null>(null);
  private readonly registroInterno = signal(0);
  readonly solicitud = this.solicitudInterna.asReadonly();
  readonly abierto = computed(() => this.solicitudInterna() !== null);
  readonly ultimoRegistro = this.registroInterno.asReadonly();
  abrir(solicitud: SolicitudRegistro): void {
    if (!this.abierto()) this.solicitudInterna.set(solicitud);
  }
  actualizarAhoraDuelo(ahora: string): void {
    const actual = this.solicitudInterna();
    if (actual?.origen === 'duelos' && actual.semana.ahora !== ahora) {
      this.solicitudInterna.set({ ...actual, semana: { ...actual.semana, ahora } });
    }
  }
  cerrar(): void {
    this.solicitudInterna.set(null);
  }
  registrado(): void {
    this.registroInterno.update((n) => n + 1);
  }
}
