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

describe('Nombre de pareja en los textos compartidos', () => {
  it('usa solo el primer nombre en todos los avisos', () => {
    const textos = textosBiblioteca({
      id: 'v',
      startedAt: '',
      partner: { name: '  Ana María López  ' },
    });
    expect(textos.agregar).toBe('Ana también lo verá.');
    expect(textos.editar).toBe('Ana verá los cambios de título, autor y portada.');
    expect(textos.archivar).toBe(' Ana lo seguirá viendo igual.');
    expect(textos.titulo).toBe('Nuestra biblioteca');
    expect(textos.subtitulo).toBe('Los libros de los dos, en un solo estante.');
    expect(textos.unidad).toBe('libros compartidos');
    expect(textosBiblioteca(null).subtitulo).toBe('Tus libros, en un solo estante.');
    expect(textosBiblioteca(null).archivar).toBe('');
  });
});
