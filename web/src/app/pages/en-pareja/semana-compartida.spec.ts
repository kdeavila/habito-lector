import { semanaCompartida, EstadisticasPareja } from './semana-compartida';

describe('Semana compartida recibida de la API', () => {
  const stats: EstadisticasPareja = {
    today: '2027-01-01',
    weekStart: '2026-12-28',
    sharedDays: 2,
    combinedReadingDays: 7,
    weekSharedDates: ['2026-12-28', '2026-12-31'],
  };
  it('mantiene lunes a domingo al cruzar mes y año y rellena solo fechas compartidas', () => {
    const semana = semanaCompartida(stats);
    expect(semana.map((d) => d.dia)).toEqual([28, 29, 30, 31, 1, 2, 3]);
    expect(semana.map((d) => d.estado)).toEqual([
      'read',
      'none',
      'none',
      'read',
      'today',
      'future',
      'future',
    ]);
    expect(semana[0].letra).toBe('L');
    expect(semana[6].letra).toBe('D');
  });
  it('un vínculo nuevo muestra cero lecturas sin inventar días', () => {
    expect(
      semanaCompartida({
        ...stats,
        sharedDays: 0,
        combinedReadingDays: 0,
        weekSharedDates: [],
      }).filter((d) => d.estado === 'read'),
    ).toHaveLength(0);
  });
  it('hoy compartido se rellena; duplicados no multiplican días y futuros no se rellenan', () => {
    const semana = semanaCompartida({
      ...stats,
      weekSharedDates: ['2027-01-01', '2027-01-01', '2027-01-02'],
    });
    expect(semana[4].estado).toBe('read');
    expect(semana[5].estado).toBe('future');
    expect(semana.filter((d) => d.estado === 'read')).toHaveLength(1);
  });
});
