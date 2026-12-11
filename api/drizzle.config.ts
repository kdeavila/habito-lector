import { resolve } from 'node:path';
import { config as loadEnv } from 'dotenv';
import { defineConfig } from 'drizzle-kit';

loadEnv({ path: resolve(process.cwd(), '../.env'), quiet: true });
loadEnv({ path: resolve(process.cwd(), '.env'), quiet: true });

const url = process.env['DATABASE_URL'];

if (!url) {
  console.warn('DATABASE_URL no está definida: se puede generar la migración, pero no aplicarla.');
}

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url: url ?? 'postgresql://user:password@localhost:5432/habito_lector',
  },
  strict: true,
  verbose: true,
});
