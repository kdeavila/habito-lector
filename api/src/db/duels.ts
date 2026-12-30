import { sql } from 'drizzle-orm';
import type { BatchItem } from 'drizzle-orm/batch';
import type { Database } from './client';
import { countBatchQueries } from '../timing';

export const duelNow = sql`current_setting('habito.duel_now')::timestamptz`;
export const duelToday = sql`(${duelNow} at time zone 'America/Bogota')::date`;

export function finalizarDuelosVencidos(db: Database, readerId: string, ahora?: Date) {
  return db.execute(
    sql`select finalizar_duelos_vencidos(${readerId}, ${ahora?.toISOString() ?? null}::timestamptz)`,
  );
}

/** El bloqueo y la escritura deben compartir transacción y sentencias separadas. */
export async function conCierreDeDuelos<T extends BatchItem<'pg'> & PromiseLike<unknown>>(
  db: Database,
  readerId: string,
  ahora: Date | undefined,
  consulta: (tx: Database) => T,
): Promise<Awaited<T>> {
  try {
    if (typeof db.batch === 'function') {
      // Neon HTTP ejecuta el lote en una transacción READ COMMITTED.
      countBatchQueries(2);
      const [, result] = await db.batch([
        finalizarDuelosVencidos(db, readerId, ahora),
        consulta(db),
      ]);
      return result as Awaited<T>;
    }
    // PGlite implementa transacciones interactivas sobre el mismo cliente.
    const result = await db.transaction(async (transaction) => {
      const tx = transaction as unknown as Database;
      await finalizarDuelosVencidos(tx, readerId, ahora);
      return await consulta(tx);
    });
    return result as Awaited<T>;
  } catch {
    // Un fallo en el cierre también puede propagarse desde una ruta de sesiones.
    // No adjuntar el error de Drizzle, que puede contener parámetros personales.
    throw new Error('No se pudo completar la operación protegida por el cierre de duelos.');
  }
}
