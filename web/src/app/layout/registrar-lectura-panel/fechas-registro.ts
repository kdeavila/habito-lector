import { hoyBogota } from '../../pages/inicio/fechas';
export interface OpcionFecha {
  fecha: string;
  etiqueta: 'Hoy' | 'Ayer' | 'Anteayer';
  detalle: string;
}
export function opcionesFecha(now: Date = new Date()): OpcionFecha[] {
  const hoy = hoyBogota(now);
  const [year, month, day] = hoy.split('-').map(Number);
  const nombres = ['Hoy', 'Ayer', 'Anteayer'] as const;
  return nombres.map((etiqueta, i) => {
    const d = new Date(Date.UTC(year, month - 1, day - i, 12));
    const fecha = d.toISOString().slice(0, 10);
    const detalle = new Intl.DateTimeFormat('es-CO', {
      timeZone: 'UTC',
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    })
      .format(d)
      .replace(/\./g, '')
      .replace(/,/g, '');
    return {
      fecha,
      etiqueta,
      detalle: detalle.charAt(0).toLocaleUpperCase('es') + detalle.slice(1),
    };
  });
}
export function mensajeExito(antes: number, despues: number): string {
  return despues > antes
    ? `Tu tarjeta suma un día más. Ya llevas ${despues} días lectores.`
    : 'Esa sesión quedó guardada. Tu día ya estaba sellado.';
}
