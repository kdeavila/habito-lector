export type RelativeDayKey = 'hoy' | 'ayer' | 'anteayer';

export interface AllowedDateOption {
  readonly key: RelativeDayKey;
  readonly label: string;
  readonly ymd: string;
  readonly displayDate: string;
  readonly iso: string;
}

const BOGOTA_TZ = 'America/Bogota';

const DATE_FORMATTER = new Intl.DateTimeFormat('es-CO', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

const SHORT_DATE_FORMATTER = new Intl.DateTimeFormat('es-CO', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

/**
 * Returns today's calendar date (YYYY-MM-DD) in America/Bogota (UTC-5).
 */
export function bogotaTodayYmd(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: BOGOTA_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const year = parts.find((p) => p.type === 'year')?.value ?? '1970';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

/**
 * Shifts a YYYY-MM-DD calendar date by `deltaDays` without local timezone drift.
 */
export function shiftYmd(ymd: string, deltaDays: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

/**
 * Extracts YYYY-MM-DD from an ISO timestamp or date string.
 */
export function toYmd(isoOrDate: string): string {
  return isoOrDate.slice(0, 10);
}

/**
 * Converts YYYY-MM-DD to UTC midnight ISO string matching API calendar validation.
 */
export function ymdToApiIso(ymd: string): string {
  return `${ymd}T00:00:00.000Z`;
}

export function formatSessionDate(ymdOrIso: string): string {
  const ymd = toYmd(ymdOrIso);
  const [y, m, d] = ymd.split('-').map(Number);
  return DATE_FORMATTER.format(new Date(Date.UTC(y, m - 1, d)));
}

export function formatShortDate(ymdOrIso: string): string {
  const ymd = toYmd(ymdOrIso);
  const [y, m, d] = ymd.split('-').map(Number);
  return SHORT_DATE_FORMATTER.format(new Date(Date.UTC(y, m - 1, d)));
}

export function getAllowedDateOptions(now: Date = new Date()): readonly AllowedDateOption[] {
  const today = bogotaTodayYmd(now);
  const yesterday = shiftYmd(today, -1);
  const dayBefore = shiftYmd(today, -2);

  return [
    {
      key: 'hoy',
      label: 'Hoy',
      ymd: today,
      displayDate: formatShortDate(today),
      iso: ymdToApiIso(today),
    },
    {
      key: 'ayer',
      label: 'Ayer',
      ymd: yesterday,
      displayDate: formatShortDate(yesterday),
      iso: ymdToApiIso(yesterday),
    },
    {
      key: 'anteayer',
      label: 'Anteayer',
      ymd: dayBefore,
      displayDate: formatShortDate(dayBefore),
      iso: ymdToApiIso(dayBefore),
    },
  ];
}

export function relativeDayLabel(ymdOrIso: string, now: Date = new Date()): RelativeDayKey | null {
  const ymd = toYmd(ymdOrIso);
  const today = bogotaTodayYmd(now);
  if (ymd === today) return 'hoy';
  if (ymd === shiftYmd(today, -1)) return 'ayer';
  if (ymd === shiftYmd(today, -2)) return 'anteayer';
  return null;
}

export function isYmdInWindow(ymdOrIso: string, now: Date = new Date()): boolean {
  return relativeDayLabel(ymdOrIso, now) !== null;
}
