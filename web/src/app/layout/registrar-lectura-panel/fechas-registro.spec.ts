import { opcionesFecha, mensajeExito } from './fechas-registro';
describe('opciones de registro', () => {
  it('respeta medianoche de Bogotá y el cambio de mes', () => {
    expect(opcionesFecha(new Date('2027-01-01T04:59:59Z')).map((x) => x.fecha)).toEqual([
      '2026-12-31',
      '2026-12-30',
      '2026-12-29',
    ]);
    expect(opcionesFecha(new Date('2027-01-01T05:00:00Z')).map((x) => x.fecha)).toEqual([
      '2027-01-01',
      '2026-12-31',
      '2026-12-30',
    ]);
    expect(opcionesFecha(new Date('2026-03-01T12:00:00Z')).map((x) => x.fecha)).toEqual([
      '2026-03-01',
      '2026-02-28',
      '2026-02-27',
    ]);
  });
  it('elige el mensaje según los días devueltos por la API', () => {
    expect(mensajeExito(4, 5)).toBe('Tu tarjeta suma un día más. Ya llevas 5 días lectores.');
    expect(mensajeExito(5, 5)).toBe('Esa sesión quedó guardada. Tu día ya estaba sellado.');
  });
});
