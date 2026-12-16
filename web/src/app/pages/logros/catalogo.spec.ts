import { Book } from '../biblioteca/books.service';
import { crearCatalogo } from './catalogo';

describe('catálogo de logros', () => {
  const session = (date: string) => ({ sessionDate: `${date}T00:00:00.000Z` });
  const libro = (status: Book['reading']['status'], archivedAt: string | null = null): Book => ({
    id: '1',
    title: 'Libro',
    author: 'Autor',
    coverUrl: null,
    totalPages: null,
    archivedAt,
    reading: { status, currentPage: null },
  });
  const todos = (sessions: ReturnType<typeof session>[] | null, books: Book[] | null) =>
    crearCatalogo(sessions, books).flatMap((group) => group.logros);
  it('incluye exactamente el catálogo y no inventa estados de conexión o resiliencia', () => {
    const logros = todos([], []);
    expect(logros).toHaveLength(10);
    expect(
      logros
        .slice(5)
        .every((logro) => logro.estado === 'no-disponible' && logro.avance === undefined),
    ).toBe(true);
    expect(logros.find((logro) => logro.nombre === 'Volver a comenzar')?.descripcion).toBe(
      'Condición pendiente de definición.',
    );
  });
  it('cuenta fechas distintas y no sesiones ni días consecutivos', () => {
    const logros = todos([session('2026-01-01'), session('2026-01-01'), session('2026-01-05')], []);
    expect(logros[0].estado).toBe('desbloqueado');
    expect(logros[0].avance).toBe(1);
    expect(logros[0].progreso).toBeUndefined();
    expect(logros[1].estado).toBe('pendiente');
    expect(logros[1].progreso).toBe('2 de 7 días lectores');
    expect(logros[1].avance).toBeCloseTo(2 / 7);
  });
  it('aplica los umbrales acumulados del catálogo', () => {
    const sesiones = Array.from({ length: 100 }, (_, i) => ({
      sessionDate: new Date(Date.UTC(2026, 0, 1 + i)).toISOString(),
    }));
    expect(
      todos(sesiones.slice(0, 7), [])
        .slice(0, 4)
        .map((l) => l.estado),
    ).toEqual(['desbloqueado', 'desbloqueado', 'pendiente', 'pendiente']);
    expect(
      todos(sesiones, [])
        .slice(0, 4)
        .every((l) => l.estado === 'desbloqueado'),
    ).toBe(true);
  });
  it('incluye los libros terminados archivados', () => {
    expect(todos([], [libro('terminado', '2026-01-01')])[4].estado).toBe('desbloqueado');
    expect(todos([], [libro('leyendo')])[4].estado).toBe('pendiente');
  });
  it('mantiene indeterminado cada estado cuya fuente falló', () => {
    const sinSesiones = todos(null, [libro('terminado')]);
    expect(sinSesiones.slice(0, 4).every((l) => l.estado === 'no-disponible' && !l.progreso)).toBe(
      true,
    );
    expect(sinSesiones[4].estado).toBe('desbloqueado');
    const sinLibros = todos([session('2026-01-01')], null);
    expect(sinLibros[0].estado).toBe('desbloqueado');
    expect(sinLibros[4].estado).toBe('no-disponible');
  });
});
