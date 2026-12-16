import { Injectable, computed, signal } from '@angular/core';
export type OrigenRegistro = 'inicio' | 'biblioteca';
export interface SolicitudRegistro {
  libroId?: string;
  origen: OrigenRegistro;
}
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
  cerrar(): void {
    this.solicitudInterna.set(null);
  }
  registrado(): void {
    this.registroInterno.update((n) => n + 1);
  }
}
