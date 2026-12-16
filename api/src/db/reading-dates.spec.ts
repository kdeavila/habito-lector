import { describe, expect, it } from 'bun:test';
import { getTodayInBogota, getValidReadingWindow, isDateInValidWindow } from './reading-sessions';

const at = (s: string) => new Date(s);
const day = (s: string) => at(`${s}T00:00:00.000Z`);
const account = at('2020-01-01T12:00:00Z');

describe('fechas calendario de Bogotá', () => {
  it('calcula el día con los límites de medianoche y de año', () => {
    for (const [instant, expected] of [
      ['2026-12-11T12:00:00Z', '2026-12-11'],
      ['2026-12-12T00:30:00Z', '2026-12-11'],
      ['2026-12-12T04:59:59Z', '2026-12-11'],
      ['2026-12-12T05:00:00Z', '2026-12-12'],
      ['2027-01-01T03:00:00Z', '2026-12-31'],
      ['2027-01-01T05:00:00Z', '2027-01-01'],
    ])
      expect(getTodayInBogota(at(instant))).toBe(expected);
  });
  it('incluye las tres fechas y rechaza mañana a las 19:30', () => {
    for (const now of [at('2026-12-11T12:00:00Z'), at('2026-12-12T00:30:00Z')]) {
      expect(getValidReadingWindow(now)).toEqual({
        today: '2026-12-11',
        yesterday: '2026-12-10',
        dayBeforeYesterday: '2026-12-09',
      });
      for (const fecha of ['2026-12-09', '2026-12-10', '2026-12-11'])
        expect(isDateInValidWindow(day(fecha), account, now).valid).toBe(true);
      expect(isDateInValidWindow(day('2026-12-12'), account, now).valid).toBe(false);
      expect(isDateInValidWindow(day('2026-12-08'), account, now).valid).toBe(false);
    }
    expect(getValidReadingWindow(at('2027-01-01T05:00:00Z'))).toEqual({
      today: '2027-01-01',
      yesterday: '2026-12-31',
      dayBeforeYesterday: '2026-12-30',
    });
  });
  it('compara la fecha de creación como instante en Bogotá', () => {
    const created = at('2026-12-11T02:00:00Z');
    const now = at('2026-12-12T00:30:00Z');
    expect(isDateInValidWindow(day('2026-12-10'), created, now).valid).toBe(true);
    expect(isDateInValidWindow(day('2026-12-09'), created, now).valid).toBe(false);
  });
});
