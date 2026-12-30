export interface SemanaDuelo {
  weekStart: string;
  weekEnd: string;
}

export interface Duelo extends SemanaDuelo {
  id: string;
  status:
    | 'pending'
    | 'accepted'
    | 'in_progress'
    | 'in_review'
    | 'finalized'
    | 'rejected'
    | 'expired'
    | 'cancelled';
  invitedBy: 'me' | 'partner';
  expiresAt: string;
  canAccept: boolean;
  canReject: boolean;
  canCancel: boolean;
  canWithdraw: boolean;
}

export interface PuntajeDuelo {
  points: number;
  days: readonly string[];
}

interface DueloConMarcador extends Duelo {
  me: PuntajeDuelo;
  partner: PuntajeDuelo;
}

export type ResultadoDuelo = 'me_win' | 'partner_win' | 'tie' | 'shared_win' | 'no_activity';

export interface DueloEnRevision extends DueloConMarcador {
  provisionalResult: ResultadoDuelo;
  closesAt: string;
}

export interface DueloFinalizado extends SemanaDuelo {
  id: string;
  status: 'finalized';
  closedAt: string;
  result: ResultadoDuelo;
  mePoints: number;
  partnerPoints: number;
}

export interface ResumenDuelos {
  now: string;
  active: DueloConMarcador | null;
  inReview: DueloEnRevision | null;
  upcoming: Duelo[];
  history: DueloFinalizado[];
  canPropose: boolean;
  proposableWeeks: string[];
}

export type AccionDuelo = 'accept' | 'reject' | 'cancel' | 'withdraw';

export function accionesDuelo(duelo: Duelo): readonly AccionDuelo[] {
  if (duelo.status === 'pending') {
    if (duelo.invitedBy === 'me') return duelo.canWithdraw ? ['withdraw'] : [];
    return [
      ...(duelo.canAccept ? ['accept' as const] : []),
      ...(duelo.canReject ? ['reject' as const] : []),
    ];
  }
  return (duelo.status === 'accepted' || duelo.status === 'in_progress') && duelo.canCancel
    ? ['cancel']
    : [];
}

export function seccionesDuelos(datos: ResumenDuelos) {
  const { active, inReview, upcoming, history } = datos;
  return {
    active: active?.status === 'in_progress' ? active : null,
    inReview: inReview?.status === 'in_review' ? inReview : null,
    upcoming: upcoming.filter((duelo) => duelo.status === 'pending' || duelo.status === 'accepted'),
    history: history.filter((duelo) => duelo.status === 'finalized'),
  };
}

export function textoResultado(resultado: ResultadoDuelo, nombre: string, pareja: string): string {
  return {
    me_win: nombre ? `Victoria de ${nombre}` : 'Tu victoria',
    partner_win: `Victoria de ${pareja}`,
    tie: 'Empate',
    shared_win: 'Victoria compartida',
    no_activity: 'Sin actividad registrada',
  }[resultado];
}

const zona = 'America/Bogota';
const fechaCorta = new Intl.DateTimeFormat('es-CO', {
  timeZone: zona,
  day: 'numeric',
  month: 'long',
});
const fechaCierre = new Intl.DateTimeFormat('es-CO', {
  timeZone: zona,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});
const horaCierre = new Intl.DateTimeFormat('es-CO', {
  timeZone: zona,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
const diaCalendario = (fecha: string) => new Date(`${fecha}T12:00:00Z`);

export function diaDeSemana(lunes: string, offset: number): string {
  const fecha = diaCalendario(lunes);
  fecha.setUTCDate(fecha.getUTCDate() + offset);
  return fecha.toISOString().slice(0, 10);
}

export function intervaloSemana({ weekStart, weekEnd }: SemanaDuelo): string {
  const desde =
    weekStart.slice(0, 7) === weekEnd.slice(0, 7)
      ? Number(weekStart.slice(-2))
      : fechaCorta.format(diaCalendario(weekStart));
  return `del ${desde} al ${fechaCorta.format(diaCalendario(weekEnd))}`;
}

export function textoCierre(cierra: string): string {
  const instante = new Date(cierra);
  return `Se vuelve definitivo el ${fechaCierre.format(instante).replace(',', '')} a las ${horaCierre.format(instante)}.`;
}
