import { t } from 'elysia';
export const settingsBody = t.Object({
  enabled: t.Optional(t.Boolean()),
  showStreaks: t.Optional(t.Boolean()),
});
export const actionBody = t.Object({
  action: t.Union([t.Literal('pause'), t.Literal('resume'), t.Literal('dismiss')]),
});
export type Action = typeof actionBody.static;
