export interface Celebracion {
  id: string;
  title: string;
  goalSharedDays: number;
  status:
    | 'proposed'
    | 'in_progress'
    | 'unlocked'
    | 'planned'
    | 'enjoyed'
    | 'cancelled'
    | 'declined';
  startsOn: string | null;
  progressSharedDays: number;
  confirmedByMe: boolean;
  confirmedByPartner: boolean;
  proposedBy?: 'me' | 'partner';
  enjoyedAt?: string;
  cancelledAt?: string;
  plan: { fecha: string; nota: string; cambiadoPor: 'yo' | 'pareja'; cuando: string } | null;
  cancellationRequest: { id: string; de: 'yo' | 'pareja'; cuando: string } | null;
  canPlan: boolean;
  canRequestCancel: boolean;
  canRespondCancel: boolean;
  canWithdrawCancel: boolean;
  eligibilityLost: boolean;
}

export type CampoCelebracion = 'titulo' | 'meta' | 'fecha' | 'nota';

export function validarCelebracion(
  tipo: 'propuesta' | 'plan',
  titulo: string,
  meta: string,
  fecha: string,
  nota: string,
  hoy: string,
) {
  const errores: Partial<Record<CampoCelebracion, string>> = {};
  if (tipo === 'propuesta') {
    if (!titulo.trim() || titulo.trim().length > 120)
      errores['titulo'] = 'Escribe un título de entre 1 y 120 caracteres.';
    if (!/^\d+$/.test(meta) || Number(meta) < 1 || Number(meta) > 365)
      errores['meta'] = 'La meta debe ser un número entero entre 1 y 365 días compartidos.';
  } else {
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(fecha) ||
      !Number.isFinite(Date.parse(`${fecha}T00:00:00Z`)) ||
      new Date(`${fecha}T00:00:00Z`).toISOString().slice(0, 10) !== fecha ||
      fecha < hoy
    )
      errores['fecha'] = 'Elige una fecha válida, hoy o después.';
    if ([...nota].length > 140) errores['nota'] = 'La nota no puede superar 140 caracteres.';
  }
  return errores;
}
