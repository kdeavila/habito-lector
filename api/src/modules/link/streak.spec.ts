import { describe, expect, it } from 'bun:test';
import { sharedStreak } from './streak';
describe('Racha compartida', () => {
  it('cuenta fechas únicas, conserva ayer y guarda el máximo', () => {
    expect(
      sharedStreak(
        ['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-29', '2026-12-30', '2026-12-30'],
        '2026-12-31',
      ),
    ).toEqual({ current: 2, best: 3 });
    expect(sharedStreak(['2026-12-20', '2026-12-21'], '2026-12-31')).toEqual({
      current: 0,
      best: 2,
    });
    expect(sharedStreak([], '2026-12-31')).toEqual({ current: 0, best: 0 });
  });
});
