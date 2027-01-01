import { describe, expect, it } from 'bun:test';
import { suggestion, type State } from './service';
const state: State = {
  enabled: true,
  showStreaks: true,
  pausedAt: null,
  resumedAt: null,
  dismissedUntil: null,
  lastReadingDate: '2026-12-27',
};
describe('Acompañamiento: fechas Bogotá', () => {
  it('espera tres días completos y cambia en medianoche Bogotá', () => {
    expect(suggestion(state, new Date('2026-12-31T04:59:59Z'))).toBeNull();
    expect(suggestion(state, new Date('2026-12-31T05:00:00Z'))).toBe('return-3');
  });
  it('respeta silencio, pausa, preferencia y primera lectura', () => {
    const now = new Date('2026-12-31T12:00:00Z');
    expect(suggestion({ ...state, lastReadingDate: null }, now)).toBe('first-reading');
    for (const extra of [
      { enabled: false },
      { pausedAt: '2026-12-01T12:00:00Z' },
      { lastReadingDate: '2026-12-31' },
    ])
      expect(suggestion({ ...state, ...extra }, now)).toBeNull();
    expect(suggestion({ ...state, dismissedUntil: now.toISOString() }, now)).toBe('return-3');
  });
  it('elige los tramos de siete y catorce días completos', () => {
    const now = new Date('2026-12-31T05:00:00Z');
    expect(suggestion({ ...state, lastReadingDate: '2026-12-23' }, now)).toBe('return-7');
    expect(suggestion({ ...state, lastReadingDate: '2026-12-16' }, now)).toBe('return-14');
  });
  it('concede tres fechas completas tras terminar pausa incluso sin historial', () => {
    const s = { ...state, lastReadingDate: null, resumedAt: '2026-12-27T23:00:00Z' };
    expect(suggestion(s, new Date('2026-12-31T04:59:59Z'))).toBeNull();
    expect(suggestion(s, new Date('2026-12-31T05:00:00Z'))).toBe('first-reading');
  });
});
