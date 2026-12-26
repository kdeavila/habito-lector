export function normalizarCodigo(codigo: string): string {
  return codigo.replace(/[\s-]/g, '').toUpperCase();
}

export function agruparCodigo(codigo: string): string[] {
  return normalizarCodigo(codigo).match(/.{1,4}/g) ?? [];
}
