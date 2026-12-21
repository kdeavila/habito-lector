import { dayState, puntosDia } from './day-mark';
import { paletaPortada } from '../book-cover/book-cover';
it('mantiene la paleta estable y distribuye títulos entre seis motivos', () => {
  expect(paletaPortada('Árbol')).toEqual(paletaPortada('Árbol'));
  expect(new Set(Array.from('abcdefghijkl', (x) => paletaPortada(x)[2])).size).toBe(6);
});
it('muestra hasta tres puntos y cuenta el resto', () => {
  expect(puntosDia([])).toEqual({ visibles: [], extra: 0 });
  expect(puntosDia(['a', 'b', 'c', 'd', 'e'])).toEqual({ visibles: ['a', 'b', 'c'], extra: 2 });
});
it('prioriza la lectura y distingue hoy, pasado y futuro', () => {
  const hoy = '2026-12-21';
  expect(dayState(hoy, hoy, true)).toBe('read');
  expect(dayState(hoy, hoy, false)).toBe('today');
  expect(dayState('2026-12-20', hoy, false)).toBe('none');
  expect(dayState('2026-12-22', hoy, false)).toBe('future');
});
