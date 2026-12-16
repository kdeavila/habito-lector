import { validarDetalles } from './validacion';

describe('validación de detalles de lectura', () => {
  const vacios = { paginas: '', ultima: '', minutos: '', comentario: '' };
  it('acepta valores opcionales y límites cuando no hay total', () => {
    expect(validarDetalles(vacios, null)).toEqual({});
    expect(
      validarDetalles(
        { paginas: '2000', ultima: '10000', minutos: '1440', comentario: 'x'.repeat(1000) },
        null,
      ),
    ).toEqual({});
    expect(
      validarDetalles({ paginas: '1', ultima: '1', minutos: '1', comentario: '' }, null),
    ).toEqual({});
  });
  it('rechaza números fuera de rango y valores que no son enteros', () => {
    expect(
      Object.keys(
        validarDetalles(
          { paginas: '2001', ultima: '10001', minutos: '1441', comentario: 'x'.repeat(1001) },
          null,
        ),
      ),
    ).toEqual(['paginas', 'ultima', 'minutos', 'comentario']);
    for (const entrada of ['0', '-1', '+1', '1.5', '1e2']) {
      expect(validarDetalles({ ...vacios, paginas: entrada }, null).paginas).toBe(
        'El número de páginas leídas debe ser un número entero entre 1 y 2000.',
      );
    }
  });
  it('valida cada página contra el total conocido', () => {
    expect(validarDetalles({ ...vacios, paginas: '320', ultima: '320' }, 320)).toEqual({});
    const errores = validarDetalles(
      { ...vacios, paginas: '321', ultima: '321', minutos: '321' },
      320,
    );
    expect(errores.paginas).toBe(
      'El número de páginas leídas no puede superar las 320 páginas del libro.',
    );
    expect(errores.ultima).toBe('La última página no puede superar las 320 páginas del libro.');
    expect(errores.minutos).toBeUndefined();
  });
  it('conserva los límites generales incluso con total superior', () => {
    expect(validarDetalles({ ...vacios, paginas: '2001', ultima: '10001' }, 12000)).toEqual({
      paginas: 'El número de páginas leídas debe ser un número entero entre 1 y 2000.',
      ultima: 'La última página debe ser un número entero entre 1 y 10000.',
    });
  });
});
