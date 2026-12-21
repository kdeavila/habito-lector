import { saludoBogota, dosSemanas, hoyBogota, rotacionSello, rotuloMes } from './fechas';

describe('calendario de lectura', () => {
  it('comienza el lunes anterior y termina el domingo actual, incluso entre meses', () => {
    const dias = dosSemanas('2026-12-02', new Set(['2026-11-30', '2026-12-02']));
    expect(dias).toHaveLength(14);
    expect(dias[0].fecha).toBe('2026-11-23');
    expect(dias[13].fecha).toBe('2026-12-06');
    expect(dias[7].estado).toBe('leido');
    expect(dias[9].estado).toBe('leido');
    expect(dias[10].estado).toBe('futuro');
    expect(rotuloMes(dias)).toBe('nov–dic 2026');
  });
  it('distingue hoy sin registro, pasado y futuro', () => {
    const dias = dosSemanas('2026-12-07', new Set());
    expect(dias[6].estado).toBe('sin-registro');
    expect(dias[7].estado).toBe('hoy');
    expect(dias[8].estado).toBe('futuro');
  });
  it('calcula el día de Bogotá independientemente de UTC', () => {
    expect(hoyBogota(new Date('2026-12-07T04:59:59Z'))).toBe('2026-12-06');
    expect(hoyBogota(new Date('2026-12-07T05:00:00Z'))).toBe('2026-12-07');
  });
  it('produce la rotación estable indicada para cada día', () => {
    for (let dia = 1; dia <= 31; dia++) {
      expect(rotacionSello(dia)).toBe(((dia * 37) % 11) - 5);
      expect(rotacionSello(dia)).toBeGreaterThanOrEqual(-5);
      expect(rotacionSello(dia)).toBeLessThanOrEqual(5);
    }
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
