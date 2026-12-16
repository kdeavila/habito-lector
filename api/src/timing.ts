import { AsyncLocalStorage } from 'node:async_hooks';

declare const process: { env?: Record<string, string | undefined> } | undefined;
export const timingEnabled = typeof process !== 'undefined' && process.env?.['TIMING'] === '1';
interface Timing {
  start: number;
  sessionMs: number;
  queries: number;
  authCalls: number;
  authMs: number;
  sessionMode: string;
}
const requests = new WeakMap<Request, Timing>();
const current = new AsyncLocalStorage<Timing>();
const sessionContext = new AsyncLocalStorage<{ timing: Timing; base: URL }>();

// Only intercept fetch while timing is enabled. Async-local context keeps concurrent
// requests separate and limits the measurement to session checks against Auth.
if (timingEnabled) {
  const originalFetch = globalThis.fetch;
  const timedFetch = async (...[input, init]: Parameters<typeof fetch>) => {
    const context = sessionContext.getStore();
    const target = input instanceof Request ? input.url : String(input);
    let matches = false;
    if (context) {
      try {
        const url = new URL(target);
        matches =
          url.origin === context.base.origin &&
          (url.pathname === context.base.pathname ||
            url.pathname.startsWith(`${context.base.pathname.replace(/\/$/, '')}/`));
      } catch {
        /* Let the original fetch handle invalid URLs. */
      }
    }
    if (!context || !matches) return originalFetch(input, init);
    context.timing.authCalls++;
    const start = performance.now();
    try {
      return await originalFetch(input, init);
    } finally {
      context.timing.authMs += performance.now() - start;
    }
  };
  Object.setPrototypeOf(timedFetch, originalFetch);
  globalThis.fetch = timedFetch as typeof fetch;
}

export function startTiming(request: Request): void {
  if (timingEnabled)
    requests.set(request, {
      start: performance.now(),
      sessionMs: 0,
      queries: 0,
      authCalls: 0,
      authMs: 0,
      sessionMode: 'N/A',
    });
}
export function finishTiming(request: Request): void {
  const t = requests.get(request);
  if (!t) return;
  console.log(
    `[timing] ${request.method} ${new URL(request.url).pathname} total_ms=${(performance.now() - t.start).toFixed(1)} session_ms=${t.sessionMs.toFixed(1)} session=${t.sessionMode} auth_http=${t.authCalls} auth_http_ms=${t.authMs.toFixed(1)} sql=${t.queries}`,
  );
  requests.delete(request);
}
export async function timeSession<T>(
  request: Request,
  baseUrl: string | undefined,
  fn: () => Promise<T>,
): Promise<T> {
  const t = requests.get(request);
  if (!t) return fn();
  const start = performance.now();
  if (!baseUrl) {
    t.sessionMode = 'SIN_CONFIGURAR';
    try {
      return await fn();
    } finally {
      t.sessionMs += performance.now() - start;
    }
  }
  let completed = false;
  try {
    const result = await sessionContext.run({ timing: t, base: new URL(baseUrl) }, fn);
    completed = true;
    return result;
  } finally {
    t.sessionMs += performance.now() - start;
    t.sessionMode = t.authCalls ? 'REMOTA' : completed ? 'LOCAL' : 'ERROR';
  }
}
export function withQueryTiming<T>(request: Request, fn: () => Promise<T>): Promise<T> {
  const t = requests.get(request);
  return t ? current.run(t, fn) : fn();
}
export const queryLogger = {
  logQuery(): void {
    const t = current.getStore();
    if (t) t.queries++;
  },
};
// Drizzle's neon-http batch bypasses its query logger.
export function countBatchQueries(count: number): void {
  const t = current.getStore();
  if (t) t.queries += count;
}
