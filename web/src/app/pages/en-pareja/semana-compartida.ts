import { dayState } from '../../ui/day-mark/day-mark';

export interface EstadisticasPareja {
  today: string;
  sharedDays: number;
  showStreaks?: boolean;
  streak?: { current: number; best: number };
  combinedReadingDays: number;
  weekStart: string;
  weekSharedDates: string[];
}

// Las fechas compartidas vienen calculadas por la API; nunca se consultan lecturas de la pareja.
export function semanaCompartida(stats: EstadisticasPareja) {
  const compartidos = new Set(stats.weekSharedDates.filter((fecha) => fecha <= stats.today));
  return Array.from({ length: 7 }, (_, indice) => {
    const fecha = new Date(`${stats.weekStart}T00:00:00Z`);
    fecha.setUTCDate(fecha.getUTCDate() + indice);
    const clave = fecha.toISOString().slice(0, 10);
    const compartido = compartidos.has(clave);
    return {
      fecha: clave,
      dia: fecha.getUTCDate(),
      letra: ['L', 'M', 'X', 'J', 'V', 'S', 'D'][indice],
      estado: dayState(clave, stats.today, compartido),
      etiqueta: `${clave}: ${compartido ? 'día compartido' : clave > stats.today ? 'día futuro' : 'sin día compartido registrado'}`,
    };
  });
}
