import { describe, expect, it } from 'vitest';
import {
  bogotaTodayYmd,
  getAllowedDateOptions,
  isYmdInWindow,
  relativeDayLabel,
  shiftYmd,
} from './reading-dates';

describe('reading-dates (America/Bogota)', () => {
  it('computes Bogota date across UTC midnight boundary', () => {
    // 2026-12-12T02:30:00Z is 2026-12-11 21:30 in America/Bogota (UTC-5)
    const now = new Date('2026-12-12T02:30:00.000Z');
    expect(bogotaTodayYmd(now)).toBe('2026-12-11');
  });

  it('builds Hoy / Ayer / Anteayer options within 3-day window', () => {
    const now = new Date('2026-12-11T18:00:00.000Z');
    const options = getAllowedDateOptions(now);
    expect(options.map((o) => [o.key, o.ymd])).toEqual([
      ['hoy', '2026-12-11'],
      ['ayer', '2026-12-10'],
      ['anteayer', '2026-12-09'],
    ]);
  });

  it('detects dates inside and outside the 3-day window', () => {
    const now = new Date('2026-12-11T18:00:00.000Z');
    expect(isYmdInWindow('2026-12-11T00:00:00.000Z', now)).toBe(true);
    expect(isYmdInWindow('2026-12-09T00:00:00.000Z', now)).toBe(true);
    expect(isYmdInWindow('2026-12-08T00:00:00.000Z', now)).toBe(false);
    expect(isYmdInWindow('2026-12-12T00:00:00.000Z', now)).toBe(false);
    expect(relativeDayLabel('2026-12-10T00:00:00.000Z', now)).toBe('ayer');
    expect(shiftYmd('2026-03-01', -1)).toBe('2026-02-28');
  });
});
