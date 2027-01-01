export function calcularRachas(fechas: string[], hoy: string): { actual: number; mejor: number } {
  const dias = [
    ...new Set(fechas.map((fecha) => fecha.slice(0, 10)).filter((fecha) => fecha <= hoy)),
  ].sort();
  let actual = 0,
    mejor = 0,
    anterior = 0;
  for (const dia of dias) {
    const valor = Date.parse(`${dia}T00:00:00Z`);
    actual = valor - anterior === 86400000 ? actual + 1 : 1;
    mejor = Math.max(mejor, actual);
    anterior = valor;
  }
  const hoyValor = Date.parse(`${hoy}T00:00:00Z`);
  return { actual: hoyValor - anterior <= 86400000 ? actual : 0, mejor };
}
