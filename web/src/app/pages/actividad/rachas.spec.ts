import { calcularRachas } from './rachas';
describe('Rachas individuales', () => {
  it('cuenta fechas únicas, mantiene ayer y conserva el récord', () => {
    expect(
      calcularRachas(
        ['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-29', '2026-12-30', '2026-12-30'],
        '2026-12-31',
      ),
    ).toEqual({ actual: 2, mejor: 3 });
    expect(calcularRachas(['2026-12-20', '2026-12-21'], '2026-12-31')).toEqual({
      actual: 0,
      mejor: 2,
    });
    expect(calcularRachas(['2026-12-31', '2027-01-01'], '2026-12-31')).toEqual({
      actual: 1,
      mejor: 1,
    });
    expect(calcularRachas([], '2026-12-31')).toEqual({ actual: 0, mejor: 0 });
  });
});
