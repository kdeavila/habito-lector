import { saludoBogota, semanaActual, hoyBogota } from './fechas';

describe('calendario de lectura', () => {
  it('muestra la semana de lunes a domingo, incluso entre meses', () => {
    const dias = semanaActual('2026-12-02', new Set(['2026-11-30', '2026-12-02']));
    expect(dias).toHaveLength(7);
    expect(dias[0].fecha).toBe('2026-11-30');
    expect(dias[6].fecha).toBe('2026-12-06');
    expect(dias[0].estado).toBe('read');
    expect(dias[2].estado).toBe('read');
    expect(dias[3].estado).toBe('future');
  });
  it('distingue hoy sin registro, pasado y futuro', () => {
    const dias = semanaActual('2026-12-07', new Set());
    expect(dias[0].estado).toBe('today');
    expect(dias[1].estado).toBe('future');
    expect(semanaActual('2026-12-08', new Set())[0].estado).toBe('none');
  });
  it('calcula el día de Bogotá independientemente de UTC', () => {
    expect(hoyBogota(new Date('2026-12-07T04:59:59Z'))).toBe('2026-12-06');
    expect(hoyBogota(new Date('2026-12-07T05:00:00Z'))).toBe('2026-12-07');
  });
});

it('cambia el saludo a mediodía y a las 19 en Bogotá', () => {
  for (const [hora, texto] of [
    ['16:59', 'Buenos días'],
    ['17:00', 'Buenas tardes'],
    ['23:59', 'Buenas tardes'],
    ['00:00', 'Buenas noches'],
  ]) {
    expect(saludoBogota(new Date('2026-12-20T' + hora + ':00Z'))).toBe(texto);
  }
});
