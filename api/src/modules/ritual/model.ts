import { t } from 'elysia';

export const ritualBody = t.Object(
  { when: t.String(), place: t.String(), reward: t.String() },
  { additionalProperties: false },
);

export type RitualInput = typeof ritualBody.static;
