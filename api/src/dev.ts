import { createApp } from './app';
import { readConfig } from './config';

declare const process: { env: Record<string, string | undefined> };

const config = readConfig(process.env);
const app = createApp(config);

app.listen({ port: config.port, hostname: 'localhost' });

console.log(`API local en http://localhost:${config.port}`);

if (!config.authConfigured) {
  console.warn(
    'Auth sin configurar: completa NEON_AUTH_BASE_URL, NEON_AUTH_COOKIE_SECRET y ALLOWED_EMAILS en .env',
  );
}

if (!config.databaseUrl) {
  console.warn('Base de datos sin configurar: completa DATABASE_URL en .env');
}
