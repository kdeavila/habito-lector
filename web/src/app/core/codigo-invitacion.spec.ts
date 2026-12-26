import { agruparCodigo, normalizarCodigo } from './codigo-invitacion';

describe('Código de invitación', () => {
  it('agrupa los dieciséis caracteres en cuatro bloques de cuatro', () => {
    expect(agruparCodigo('8JE4-HZ5K-XZAA-Z5PT')).toEqual(['8JE4', 'HZ5K', 'XZAA', 'Z5PT']);
    expect(agruparCodigo('8JE4HZ5KXZAAZ5PT')).toEqual(['8JE4', 'HZ5K', 'XZAA', 'Z5PT']);
  });

  it('convierte a mayúsculas y quita guiones y espacios antes de enviar', () => {
    expect(normalizarCodigo(' 8je4- hz5k\t xzaa-z5pt ')).toBe('8JE4HZ5KXZAAZ5PT');
  });
});
