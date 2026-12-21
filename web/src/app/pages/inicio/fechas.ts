export type EstadoSello = 'leido' | 'sin-registro' | 'hoy' | 'futuro';
export interface DiaCalendario {
  fecha: string;
  dia: number;
  estado: EstadoSello;
  rotacion: number;
}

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
export function rotacionSello(dia: number): number {
  return ((dia * 37) % 11) - 5;
}
export function dosSemanas(hoy: string, leidas: ReadonlySet<string>): DiaCalendario[] {
  const fecha = new Date(`${hoy}T00:00:00Z`);
  const lunes = new Date(fecha);
  lunes.setUTCDate(fecha.getUTCDate() - ((fecha.getUTCDay() + 6) % 7) - 7);
  return Array.from({ length: 14 }, (_, i) => {
    const d = new Date(lunes);
    d.setUTCDate(lunes.getUTCDate() + i);
    const clave = d.toISOString().slice(0, 10);
    const dia = d.getUTCDate();
    const estado: EstadoSello = leidas.has(clave)
      ? 'leido'
      : clave === hoy
        ? 'hoy'
        : clave > hoy
          ? 'futuro'
          : 'sin-registro';
    return { fecha: clave, dia, estado, rotacion: rotacionSello(dia) };
  });
}
export function rotuloMes(dias: DiaCalendario[]): string {
  const primero = new Date(`${dias[0].fecha}T00:00:00Z`),
    ultimo = new Date(`${dias[13].fecha}T00:00:00Z`);
  const mes = (d: Date) =>
    new Intl.DateTimeFormat('es-CO', { month: 'short', timeZone: 'UTC' })
      .format(d)
      .replace(/\.$/, '');
  if (primero.getUTCFullYear() !== ultimo.getUTCFullYear())
    return `${mes(primero)} ${primero.getUTCFullYear()}–${mes(ultimo)} ${ultimo.getUTCFullYear()}`;
  return `${mes(primero)}${primero.getUTCMonth() === ultimo.getUTCMonth() ? '' : '–' + mes(ultimo)} ${ultimo.getUTCFullYear()}`;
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
