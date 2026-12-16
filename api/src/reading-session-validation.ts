// Límites de los datos opcionales de una sesión de lectura.
const MAX_PAGES = 2000;
const MAX_LAST_PAGE = 10000;
const MAX_MINUTES = 1440;
const MAX_COMMENT = 1000;

export interface SessionDetails {
  pages: number | null;
  minutes: number | null;
  lastPage: number | null;
  comment: string | null;
}

export function validateSessionDetails(
  body: Record<string, unknown>,
  totalPages: number | null,
  existing: SessionDetails = { pages: null, minutes: null, lastPage: null, comment: null },
): { ok: true; value: SessionDetails } | { ok: false; message: string } {
  const result: SessionDetails = {
    pages: existing.pages,
    minutes: existing.minutes,
    lastPage: existing.lastPage,
    comment: existing.comment,
  };
  const fields = [
    { key: 'pages', label: 'El número de páginas leídas', max: MAX_PAGES },
    { key: 'lastPage', label: 'La última página', max: MAX_LAST_PAGE },
    { key: 'minutes', label: 'El número de minutos', max: MAX_MINUTES },
  ] as const;
  for (const { key, label, max } of fields) {
    const value = body[key];
    if (value === undefined) continue;
    if (value === null) {
      result[key] = null;
      continue;
    }
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > max) {
      return { ok: false, message: `${label} debe ser un número entero entre 1 y ${max}.` };
    }
    if (key !== 'minutes' && totalPages !== null && value > totalPages) {
      return {
        ok: false,
        message: `${label} no puede superar las ${totalPages} páginas del libro.`,
      };
    }
    result[key] = value;
  }
  const comment = body['comment'];
  if (comment !== undefined) {
    if (comment === null) result.comment = null;
    else if (typeof comment !== 'string')
      return { ok: false, message: 'El comentario debe ser texto o null.' };
    else {
      const trimmed = comment.trim();
      if (trimmed.length > MAX_COMMENT)
        return { ok: false, message: `El comentario no puede superar ${MAX_COMMENT} caracteres.` };
      result.comment = trimmed || null;
    }
  }
  return { ok: true, value: result };
}
