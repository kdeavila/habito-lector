import { neon } from '@neondatabase/serverless';
import { drizzle, type NeonHttpDatabase } from 'drizzle-orm/neon-http';
import type { AppConfig } from '../config';
import * as schema from './schema';
import { queryLogger, timingEnabled } from '../timing';

export type Database = NeonHttpDatabase<typeof schema>;

let cached: Database | undefined;
let cachedUrl: string | undefined;

export class DatabaseNotConfiguredError extends Error {
  constructor() {
    super('DATABASE_URL is not configured');
    this.name = 'DatabaseNotConfiguredError';
  }
}

export function getDb(config: AppConfig): Database {
  if (!config.databaseUrl) {
    throw new DatabaseNotConfiguredError();
  }

  if (!cached || cachedUrl !== config.databaseUrl) {
    cached = drizzle(neon(config.databaseUrl), {
      schema,
      ...(timingEnabled ? { logger: queryLogger } : {}),
    });
    cachedUrl = config.databaseUrl;
  }

  return cached;
}
