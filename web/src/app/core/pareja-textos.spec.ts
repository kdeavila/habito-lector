import { textosBiblioteca } from './pareja.service';

describe('Textos de la biblioteca', () => {
  it('mantiene una presentación neutral hasta conocer el vínculo', () => {
    expect(textosBiblioteca(undefined).titulo).toBe('Biblioteca');
  });
  it('distingue una biblioteca individual de la compartida', () => {
    expect(textosBiblioteca(null).estanteria).toBe('Tu estantería');
    expect(textosBiblioteca({ id: 'a', startedAt: '', partner: { name: null } }).estanteria).toBe(
      'Nuestra estantería',
    );
  });
});
