export interface AppConfig {
  readonly port: number;
  readonly appOrigin: string;
  readonly allowedOrigins: readonly string[];
  readonly databaseUrl?: string;
  readonly neonAuthBaseUrl?: string;
  readonly cookieSecret?: string;
  readonly allowedEmails: readonly string[];
  readonly authConfigured: boolean;
}

export class ConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigurationError';
  }
}

function readString(
  env: Readonly<Record<string, unknown>>,
  key: string,
): string | undefined {
  const value = env[key];
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function parseUrl(value: string, key: string): URL {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new ConfigurationError(`${key} must be a valid absolute URL`);
  }

  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new ConfigurationError(`${key} must use http or https`);
  }

  return url;
}

function parseOrigins(value: string | undefined): string[] {
  const source = value ?? 'http://localhost:4200';
  const origins = source
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => parseUrl(entry, 'APP_ORIGIN').origin);

  if (origins.length === 0) {
    throw new ConfigurationError('APP_ORIGIN must contain at least one origin');
  }

  return [...new Set(origins)];
}

function parseAllowedEmails(value: string | undefined): string[] {
  if (!value) return [];

  const emails = value
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);

  for (const email of emails) {
    if (!email.includes('@')) {
      throw new ConfigurationError(`ALLOWED_EMAILS contains an invalid email: ${email}`);
    }
  }

  return [...new Set(emails)];
}

export function readConfig(env: Readonly<Record<string, unknown>>): AppConfig {
  const appOriginValue = readString(env, 'APP_ORIGIN') ?? readString(env, 'WEB_ORIGIN');
  const allowedOrigins = parseOrigins(appOriginValue);
  const appOrigin = allowedOrigins[0]!;

  const portValue = readString(env, 'PORT');
  const port = portValue ? Number.parseInt(portValue, 10) : 3000;
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new ConfigurationError('PORT must be an integer between 1 and 65535');
  }

  const neonAuthBaseUrlValue = readString(env, 'NEON_AUTH_BASE_URL');
  const neonAuthBaseUrl = neonAuthBaseUrlValue
    ? parseUrl(neonAuthBaseUrlValue, 'NEON_AUTH_BASE_URL').toString().replace(/\/$/, '')
    : undefined;

  const cookieSecret = readString(env, 'NEON_AUTH_COOKIE_SECRET');
  if (cookieSecret && cookieSecret.length < 32) {
    throw new ConfigurationError('NEON_AUTH_COOKIE_SECRET must be at least 32 characters');
  }

  const allowedEmails = parseAllowedEmails(readString(env, 'ALLOWED_EMAILS'));
  const databaseUrl = readString(env, 'DATABASE_URL');

  const authConfigured = Boolean(
    neonAuthBaseUrl && cookieSecret && allowedEmails.length > 0,
  );

  return Object.freeze({
    port,
    appOrigin,
    allowedOrigins,
    databaseUrl,
    neonAuthBaseUrl,
    cookieSecret,
    allowedEmails,
    authConfigured,
  });
}

export function isAllowedEmail(config: AppConfig, email: string): boolean {
  return config.allowedEmails.includes(email.trim().toLowerCase());
}
