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
  it('incluye avisos de edición y archivo solo con un vínculo', () => {
    expect(textosBiblioteca(null).editar).toBe('');
    expect(textosBiblioteca(undefined).archivar).toBe('');
    const avisos = textosBiblioteca({ id: 'a', startedAt: '', partner: { name: ' Ana ' } });
    expect(avisos.agregar).toBe('Ana también lo verá.');
    expect(avisos.editar).toBe('Ana verá los cambios de título, autor y portada.');
    expect(avisos.archivar).toContain('Ana lo seguirá viendo igual.');
  });
});
