export type CampoDetalle = 'paginas' | 'ultima' | 'minutos' | 'comentario';
export type ErroresDetalle = Partial<Record<CampoDetalle, string>>;
export interface DetallesLectura {
  paginas: string;
  ultima: string;
  minutos: string;
  comentario: string;
}

// Estos límites corresponden a api/src/reading-session-validation.ts.
export function validarDetalles(
  datos: DetallesLectura,
  totalPaginas: number | null,
): ErroresDetalle {
  const errores: ErroresDetalle = {};
  const campos = [
    { clave: 'paginas', etiqueta: 'El número de páginas leídas', max: 2000 },
    { clave: 'ultima', etiqueta: 'La última página', max: 10000 },
    { clave: 'minutos', etiqueta: 'El número de minutos', max: 1440 },
  ] as const;
  for (const { clave, etiqueta, max } of campos) {
    const valor = datos[clave].trim();
    if (!valor) continue;
    const numero = Number(valor);
    if (!/^\d+$/.test(valor) || !Number.isSafeInteger(numero) || numero < 1 || numero > max) {
      errores[clave] = `${etiqueta} debe ser un número entero entre 1 y ${max}.`;
    } else if (clave !== 'minutos' && totalPaginas !== null && numero > totalPaginas) {
      errores[clave] = `${etiqueta} no puede superar las ${totalPaginas} páginas del libro.`;
    }
  }
  if (datos.comentario.trim().length > 1000)
    errores.comentario = 'El comentario no puede superar 1000 caracteres.';
  return errores;
}
