import { Book } from '../biblioteca/books.service';

export interface SesionLogro {
  sessionDate: string;
}
export type EstadoLogro = 'desbloqueado' | 'pendiente' | 'no-disponible';
export interface Logro {
  nombre: string;
  descripcion: string;
  ilustracion: string;
  estado: EstadoLogro;
  progreso?: string;
  avance?: number;
}
export interface GrupoLogros {
  titulo: string;
  requierePareja?: boolean;
  logros: Logro[];
}

/** Un null indica que la fuente de datos no pudo consultarse. */
export function crearCatalogo(
  sesiones: SesionLogro[] | null,
  libros: Book[] | null,
): GrupoLogros[] {
  const dias =
    sesiones === null
      ? null
      : new Set(sesiones.map((sesion) => sesion.sessionDate.slice(0, 10))).size;
  const meta = (
    nombre: string,
    descripcion: string,
    objetivo: number,
    ilustracion: string,
  ): Logro => ({
    nombre,
    descripcion,
    ilustracion,
    estado: dias === null ? 'no-disponible' : dias >= objetivo ? 'desbloqueado' : 'pendiente',
    ...(dias === null ? {} : { avance: Math.min(dias / objetivo, 1) }),
    ...(dias !== null && dias < objetivo
      ? { progreso: `${dias} de ${objetivo} días lectores` }
      : {}),
  });
  const disponible = (nombre: string, descripcion: string, ilustracion: string): Logro => ({
    nombre,
    descripcion,
    ilustracion,
    estado: 'no-disponible',
  });
  return [
    {
      titulo: 'Progreso lector',
      logros: [
        meta('La primera página', '1 día lector', 1, '/logros/primera-pagina.webp'),
        meta('Pequeñas semillas', '7 días acumulados', 7, '/logros/pequeñas-semillas.webp'),
        meta(
          'El poder de lo pequeño',
          '30 días acumulados',
          30,
          '/logros/poder-de-lo-pequeño.webp',
        ),
        meta('Una nueva identidad', '100 días acumulados', 100, '/logros/nueva-identidad.webp'),
        {
          nombre: 'Primera aventura',
          descripcion: 'Primer libro terminado',
          ilustracion: '/logros/primera-aventura.webp',
          estado:
            libros === null
              ? 'no-disponible'
              : libros.some((libro) => libro.reading.status === 'terminado')
                ? 'desbloqueado'
                : 'pendiente',
          ...(libros === null
            ? {}
            : { avance: libros.some((libro) => libro.reading.status === 'terminado') ? 1 : 0 }),
        },
      ],
    },
    {
      titulo: 'Conexión',
      requierePareja: true,
      logros: [
        disponible(
          'Nuestra primera página',
          'Primer día compartido',
          '/logros/nuestra-primera-pagina.webp',
        ),
        disponible('Entre Páginas', '10 días compartidos', '/logros/entre-paginas.webp'),
        disponible(
          'Nuestra pequeña biblioteca',
          'Ambos terminan su primer libro',
          '/logros/nuestra-pequeña-biblioteca.webp',
        ),
        disponible(
          'Más allá de las palabras',
          'Primera reflexión literaria compartida',
          '/logros/mas-alla-del-las-palabras.webp',
        ),
      ],
    },
    {
      titulo: 'Resiliencia',
      logros: [
        disponible(
          'Volver a comenzar',
          'Condición pendiente de definición.',
          '/logros/volver-a-comenzar.webp',
        ),
      ],
    },
  ];
}
