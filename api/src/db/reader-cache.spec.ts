import { describe, expect, it } from 'bun:test';
import { ReaderCache } from './reader-cache';

describe('reader cache', () => {
  it('reuses an upsert and refreshes after expiry or identity changes', async () => {
    const cache = new ReaderCache();
    const db = {};
    let time = 0;
    let calls = 0;
    const upsert = async () => {
      calls++;
    };
    const user = { id: 'one', name: 'Ana', email: 'ana@example.com' };
    const ensure = (value = user) => cache.ensure(db, value, upsert, () => time);

    await Promise.all([ensure(), ensure()]);
    await ensure();
    expect(calls).toBe(1);
    time += 10 * 60 * 1000;
    await ensure();
    expect(calls).toBe(2);
    await ensure({ ...user, name: 'Ana María' });
    expect(calls).toBe(3);
    await ensure({ ...user, name: 'Ana María', email: 'new@example.com' });
    expect(calls).toBe(4);
    await cache.ensure({}, user, upsert, () => time);
    expect(calls).toBe(5);
  });

  it('does not cache a failed upsert', async () => {
    const cache = new ReaderCache();
    const db = {};
    const user = { id: 'one', name: 'Ana', email: 'ana@example.com' };
    await expect(
      cache.ensure(db, user, async () => {
        throw new Error('failed');
      }),
    ).rejects.toThrow();
    let calls = 0;
    await cache.ensure(db, user, async () => {
      calls++;
    });
    expect(calls).toBe(1);
  });
});
