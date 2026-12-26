import { dayState } from '../../ui/day-mark/day-mark';

export function hoyBogota(now = new Date()): string {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const parte = (tipo: string) => partes.find((p) => p.type === tipo)!.value;
  return `${parte('year')}-${parte('month')}-${parte('day')}`;
}
export function semanaActual(hoy: string, leidas: ReadonlySet<string>) {
  const fecha = new Date(`${hoy}T00:00:00Z`);
  const lunes = new Date(fecha);
  lunes.setUTCDate(fecha.getUTCDate() - ((fecha.getUTCDay() + 6) % 7));

  return Array.from({ length: 7 }, (_, i) => {
    const dia = new Date(lunes);
    dia.setUTCDate(lunes.getUTCDate() + i);
    const clave = dia.toISOString().slice(0, 10);
    return { fecha: clave, dia: dia.getUTCDate(), estado: dayState(clave, hoy, leidas.has(clave)) };
  });
}

export function saludoBogota(ahora: Date): string {
  const hora = Number(
    new Intl.DateTimeFormat('es-CO', {
      hour: '2-digit',
      hourCycle: 'h23',
      timeZone: 'America/Bogota',
    }).format(ahora),
  );
  if (hora < 12) return 'Buenos días';
  if (hora < 19) return 'Buenas tardes';
  return 'Buenas noches';
}
