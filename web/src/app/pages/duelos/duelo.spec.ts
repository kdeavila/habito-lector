import {
  accionesDuelo,
  intervaloSemana,
  seccionesDuelos,
  textoCierre,
  textoResultado,
  type Duelo,
  type ResumenDuelos,
} from './duelo';

const semana = { weekStart: '2026-12-28', weekEnd: '2027-01-03' };
const invitacion: Duelo = {
  ...semana,
  id: 'invitacion',
  status: 'pending',
  invitedBy: 'partner',
  expiresAt: '2026-12-28T05:00:00Z',
  canAccept: true,
  canReject: true,
  canWithdraw: false,
  canCancel: false,
};

describe('Duelos', () => {
  it('solo ofrece las acciones permitidas para la persona y la sección', () => {
    expect(accionesDuelo(invitacion)).toEqual(['accept', 'reject']);
    expect(accionesDuelo({ ...invitacion, canAccept: false })).toEqual(['reject']);
    expect(accionesDuelo({ ...invitacion, invitedBy: 'me', canWithdraw: true })).toEqual([
      'withdraw',
    ]);
    expect(accionesDuelo({ ...invitacion, invitedBy: 'me' })).toEqual([]);
    for (const status of ['accepted', 'in_progress'] as const) {
      expect(accionesDuelo({ ...invitacion, status, canCancel: true })).toEqual(['cancel']);
      expect(accionesDuelo({ ...invitacion, status, canCancel: false })).toEqual([]);
    }
    for (const status of ['in_review', 'finalized', 'expired', 'cancelled', 'rejected'] as const) {
      expect(accionesDuelo({ ...invitacion, status, canCancel: true })).toEqual([]);
    }
  });

  it('mapea las secciones que entrega la API sin separar un duelo por fecha en el cliente', () => {
    const marcador = { me: { points: 2, days: ['2026-12-28'] }, partner: { points: 0, days: [] } };
    const datos: ResumenDuelos = {
      now: '2026-12-30T04:59:59Z',
      active: { ...invitacion, ...marcador, id: 'en-curso', status: 'in_progress' },
      inReview: {
        ...invitacion,
        ...marcador,
        id: 'revision',
        status: 'in_review',
        provisionalResult: 'me_win',
        closesAt: '2026-12-30T05:00:00Z',
      },
      upcoming: [
        invitacion,
        { ...invitacion, status: 'cancelled' },
        { ...invitacion, status: 'accepted' },
      ],
      history: [],
      canPropose: true,
      proposableWeeks: [],
    };
    const vista = seccionesDuelos(datos);
    expect(vista.active?.me.points).toBe(2);
    expect(vista.inReview?.provisionalResult).toBe('me_win');
    expect(vista.upcoming.map(({ status }) => status)).toEqual(['pending', 'accepted']);
    expect(vista.history).toEqual([]);
    expect(seccionesDuelos({ ...datos, active: null, inReview: null, upcoming: [] })).toEqual({
      active: null,
      inReview: null,
      upcoming: [],
      history: [],
    });
  });

  it('traduce los cinco resultados del servidor, incluidos 7–7 y 0–0', () => {
    expect(textoResultado('me_win', 'Bruno', 'Ana')).toBe('Victoria de Bruno');
    expect(textoResultado('partner_win', 'Bruno', 'Ana')).toBe('Victoria de Ana');
    expect(textoResultado('tie', 'Bruno', 'Ana')).toBe('Empate');
    expect(textoResultado('shared_win', 'Bruno', 'Ana')).toBe('Victoria compartida');
    expect(textoResultado('no_activity', 'Bruno', 'Ana')).toBe('Sin actividad registrada');
  });

  it('formatea la medianoche de Bogotá y un rango que cruza el año', () => {
    expect(textoCierre('2026-12-30T05:00:00.000Z')).toBe(
      'Se vuelve definitivo el miércoles 30 de diciembre a las 00:00.',
    );
    expect(textoCierre('2026-12-30T04:59:00.000Z')).toBe(
      'Se vuelve definitivo el martes 29 de diciembre a las 23:59.',
    );
    expect(intervaloSemana(semana)).toBe('del 28 de diciembre al 3 de enero');
    expect(intervaloSemana({ weekStart: '2027-01-04', weekEnd: '2027-01-10' })).toBe(
      'del 4 al 10 de enero',
    );
  });
});
