import { eq } from 'drizzle-orm';
import type { Database } from '../../db/client';
import { rituals } from '../../db/schema';
import type { RitualInput } from './model';

export async function getRitual(db: Database, readerId: string): Promise<RitualInput | null> {
  const [ritual] = await db
    .select({ when: rituals.when, place: rituals.place, reward: rituals.reward })
    .from(rituals)
    .where(eq(rituals.readerId, readerId));
  return ritual ?? null;
}

export async function saveRitual(
  db: Database,
  readerId: string,
  ritual: RitualInput,
): Promise<RitualInput> {
  const values = {
    when: ritual.when.trim(),
    place: ritual.place.trim(),
    reward: ritual.reward.trim(),
  };
  await db
    .insert(rituals)
    .values({ readerId, ...values })
    .onConflictDoUpdate({
      target: rituals.readerId,
      set: values,
    });
  return values;
}
