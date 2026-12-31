import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { API_URL } from './config';

export interface Ritual {
  when: string;
  place: string;
  reward: string;
}

export const RITUAL_VACIO: Ritual = { when: '', place: '', reward: '' };

export function fraseRitual(ritual: Ritual): string {
  const cuando = ritual.when.trim();
  const lugar = ritual.place.trim();
  const gusto = ritual.reward.trim();
  const lectura = [cuando, lugar ? `en ${lugar}` : ''].filter(Boolean).join(', ');
  return [lectura ? `Leo ${lectura}.` : '', gusto ? `Después: ${gusto}.` : '']
    .filter(Boolean)
    .join(' ');
}

@Injectable({ providedIn: 'root' })
export class RitualService {
  private readonly http = inject(HttpClient);
  consultar() {
    return this.http.get<{ ritual: Ritual | null }>(`${API_URL}/api/ritual`);
  }
  guardar(ritual: Ritual) {
    return this.http.put<{ ritual: Ritual }>(`${API_URL}/api/ritual`, ritual);
  }
}
