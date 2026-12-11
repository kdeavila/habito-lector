import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as schema from './src/db/schema';

const pglite = new PGlite();
const migrationDir = './drizzle';
const migrationFiles = ['0000_wonderful_james_howlett.sql', '0001_outstanding_mandarin.sql', '0002_lush_tinkerer.sql'];

for (const file of migrationFiles) {
  const sql = readFileSync(join(migrationDir, file), 'utf-8');
  try {
    pglite.exec(sql);
    console.log('Executed:', file);
  } catch (e) {
    console.error('Error in', file, ':', e.message);
  }
}

const db = drizzle(pglite, { schema });

// Test: create reader
try {
  await db.insert(schema.readers).values({
    id: 'test-user',
    email: 'test@test.com',
    name: 'Test'
  });
  console.log('Reader inserted');
} catch (e) {
  console.error('Error inserting reader:', e);
}

// Test: query reader
try {
  const reader = await db.select().from(schema.readers).where(({ id }) => id === 'test-user');
  console.log('Reader:', reader);
} catch (e) {
  console.error('Error querying reader:', e);
}

// Test: onConflictDoUpdate
try {
  await db.insert(schema.readers).values({
    id: 'test-user',
    email: 'test2@test.com',
    name: 'Test2'
  }).onConflictDoUpdate({
    target: schema.readers.id,
    set: {
      email: 'test2@test.com',
      name: 'Test2',
    }
  });
  console.log('Reader upserted');
} catch (e) {
  console.error('Error upserting reader:', e);
}

// Test: query reader again
try {
  const reader = await db.select().from(schema.readers).where(({ id }) => id === 'test-user');
  console.log('Reader after upsert:', reader);
} catch (e) {
  console.error('Error querying reader after upsert:', e);
}

pglite.close();