import type { AuthUser } from '../auth';

const TTL_MS = 10 * 60 * 1000;
type Entry = { name: string; email: string; expiresAt: number };

/** Each database client has its own cache, including clients injected by tests. */
export class ReaderCache {
  private readonly entries = new WeakMap<object, Map<string, Entry>>();
  private readonly pending = new WeakMap<object, Map<string, Promise<void>>>();

  async ensure(
    db: object,
    user: AuthUser,
    upsert: () => Promise<void>,
    now = Date.now,
  ): Promise<void> {
    let entries = this.entries.get(db);
    if (!entries) {
      entries = new Map();
      this.entries.set(db, entries);
    }
    let pending = this.pending.get(db);
    if (!pending) {
      pending = new Map();
      this.pending.set(db, pending);
    }
    const name = user.name.trim();
    const email = user.email.trim().toLowerCase();

    // Wait for an in-flight upsert of this reader, then recheck the requested data.
    while (pending.has(user.id)) await pending.get(user.id);
    const cached = entries.get(user.id);
    if (cached && cached.expiresAt > now() && cached.name === name && cached.email === email)
      return;

    const task = (async () => {
      await upsert();
      entries.set(user.id, { name, email, expiresAt: now() + TTL_MS });
    })();
    pending.set(user.id, task);
    try {
      await task;
    } finally {
      pending.delete(user.id);
    }
  }
}

export const readerCache = new ReaderCache();
