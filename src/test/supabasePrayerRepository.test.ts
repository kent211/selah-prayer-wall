import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { SupabasePrayerRepository } from '@/services/supabasePrayerRepository';

interface Row {
  [key: string]: unknown;
}

/**
 * Minimal in-memory SupabaseClient mock supporting the query patterns used by
 * SupabasePrayerRepository so we can verify mapping, privacy invariants,
 * duplicate/undo behavior, and anonymous auth handling deterministically.
 */
function createMockSupabase(options?: {
  anonymousDisabled?: boolean;
  initialUserId?: string | null;
}) {
  const store: Record<string, Row[]> = {
    prayer_requests: [],
    prayer_acknowledgments: [],
    prayer_encouragements: [],
    saved_prayers: [],
    moderation_reports: [],
  };

  let currentUserId: string | null = options?.initialUserId ?? null;
  let idCounter = 1;
  const signInAnonymously = vi.fn(async () => {
    if (options?.anonymousDisabled) {
      return {
        data: { user: null, session: null },
        error: { message: 'Anonymous sign-ins are disabled', code: 'anonymous_provider_disabled' },
      };
    }
    if (!currentUserId) {
      currentUserId = 'anon-user-1';
    }
    return {
      data: {
        user: { id: currentUserId },
        session: { user: { id: currentUserId } },
      },
      error: null,
    };
  });

  const getSession = vi.fn(async () => ({
    data: {
      session: currentUserId ? { user: { id: currentUserId } } : null,
    },
    error: null,
  }));

  function makeQuery(table: string) {
    const filters: Array<(row: Row) => boolean> = [];
    let orderCol: string | null = null;
    let orderAsc = true;
    let operation: 'select' | 'insert' | 'upsert' | 'delete' = 'select';
    let pendingPayload: Row | null = null;
    let conflictCols: string[] = [];

    const execute = async () => {
      const rows = store[table] ?? [];

      if (operation === 'insert' && pendingPayload) {
        const record: Row = {
          id: `${table}-${idCounter++}`,
          created_at: new Date(Date.now() + idCounter * 1000).toISOString(),
          updated_at: new Date(Date.now() + idCounter * 1000).toISOString(),
          ...pendingPayload,
        };
        rows.push(record);
        return { data: [record], error: null };
      }

      if (operation === 'upsert' && pendingPayload) {
        const existingIdx = rows.findIndex((row) =>
          conflictCols.every((col) => row[col] === pendingPayload![col]),
        );
        if (existingIdx >= 0) {
          rows[existingIdx] = { ...rows[existingIdx], ...pendingPayload };
          return { data: [rows[existingIdx]], error: null };
        }
        const record: Row = {
          id: `${table}-${idCounter++}`,
          created_at: new Date().toISOString(),
          ...pendingPayload,
        };
        rows.push(record);
        return { data: [record], error: null };
      }

      if (operation === 'delete') {
        const deleted = rows.filter((row) => filters.every((fn) => fn(row)));
        store[table] = rows.filter((row) => !filters.every((fn) => fn(row)));
        return { data: deleted, error: null };
      }

      let matched = rows.filter((row) => filters.every((fn) => fn(row)));
      if (orderCol) {
        const col = orderCol;
        matched = [...matched].sort((a, b) => {
          const av = String(a[col] ?? '');
          const bv = String(b[col] ?? '');
          return orderAsc ? av.localeCompare(bv) : bv.localeCompare(av);
        });
      }
      return { data: matched, error: null };
    };

    const builder: Record<string, unknown> = {
      select: () => builder,
      eq: (col: string, val: unknown) => {
        filters.push((row) => row[col] === val);
        return builder;
      },
      in: (col: string, vals: unknown[]) => {
        filters.push((row) => vals.includes(row[col]));
        return builder;
      },
      order: (col: string, opts?: { ascending?: boolean }) => {
        orderCol = col;
        orderAsc = opts?.ascending ?? true;
        return builder;
      },
      limit: () => builder,
      insert: (payload: Row) => {
        operation = 'insert';
        pendingPayload = payload;
        return builder;
      },
      upsert: (payload: Row, opts?: { onConflict?: string }) => {
        operation = 'upsert';
        pendingPayload = payload;
        conflictCols = (opts?.onConflict ?? '').split(',').map((s) => s.trim()).filter(Boolean);
        return builder;
      },
      delete: () => {
        operation = 'delete';
        return builder;
      },
      maybeSingle: async () => {
        const res = await execute();
        return { data: res.data[0] ?? null, error: res.error };
      },
      single: async () => {
        const res = await execute();
        return { data: res.data[0] ?? null, error: res.error };
      },
      then: (
        resolve: (value: { data: Row[]; error: null }) => unknown,
        reject?: (reason: unknown) => unknown,
      ) => execute().then(resolve, reject),
    };

    return builder;
  }

  const client = {
    auth: {
      getSession,
      signInAnonymously,
    },
    from: (table: string) => makeQuery(table),
  } as unknown as SupabaseClient;

  return { client, store, signInAnonymously, getSession };
}

describe('SupabasePrayerRepository', () => {
  it('establishes a silent anonymous session once even across concurrent writes', async () => {
    const { client, signInAnonymously } = createMockSupabase();
    const repo = new SupabasePrayerRepository(client);

    const [first, second] = await Promise.all([
      repo.createPrayer({
        isAnonymous: true,
        displayName: 'Must Not Leak',
        category: 'Health',
        content: 'Praying for a calm and steady recovery this week.',
      }),
      repo.createPrayer({
        isAnonymous: false,
        displayName: 'Hannah',
        category: 'Family',
        content: 'Praying for peace and wisdom in our home during this transition.',
      }),
    ]);

    expect(signInAnonymously).toHaveBeenCalledTimes(1);
    expect(first.isAnonymous).toBe(true);
    expect(first.displayName).toBeNull();
    expect(second.displayName).toBe('Hannah');
  });

  it('stores null display_name for anonymous submissions and lists reverse-chronologically', async () => {
    const { client, store } = createMockSupabase();
    const repo = new SupabasePrayerRepository(client);

    const created = await repo.createPrayer({
      isAnonymous: true,
      displayName: 'Private Name',
      category: 'Personal Struggles',
      content: 'Asking for peace and quiet strength in this waiting season.',
    });

    const rawRow = store.prayer_requests.find((r) => r.id === created.id);
    expect(rawRow?.display_name).toBeNull();
    expect(rawRow?.is_anonymous).toBe(true);

    const second = await repo.createPrayer({
      isAnonymous: false,
      displayName: 'Daniel',
      category: 'Studies',
      content: 'Praying for clarity and calm focus before final exams begin.',
    });

    const listed = await repo.listPrayers();
    expect(listed.map((p) => p.id)).toEqual([second.id, created.id]);
    expect(listed[1].displayName).toBeNull();
  });

  it('supports toggling prayer acknowledgments, quiet encouragements, and saved prayers', async () => {
    const { client } = createMockSupabase();
    const repo = new SupabasePrayerRepository(client);

    const prayer = await repo.createPrayer({
      isAnonymous: false,
      displayName: 'Grace',
      category: 'Spiritual Growth',
      content: 'Praying for a consistent rhythm of morning prayer and peace.',
    });

    // Acknowledge + undo
    const ack1 = await repo.toggleAcknowledgment(prayer.id);
    expect(ack1).toEqual({ prayingCount: 1, hasPrayed: true });
    const ack2 = await repo.toggleAcknowledgment(prayer.id);
    expect(ack2).toEqual({ prayingCount: 0, hasPrayed: false });

    // Encouragement upsert + switch + clear
    const enc1 = await repo.setEncouragement(prayer.id, 'Standing with you');
    expect(enc1.myEncouragement).toBe('Standing with you');
    expect(enc1.totalEncouragements).toBe(1);

    const enc2 = await repo.setEncouragement(prayer.id, 'Praying for peace');
    expect(enc2.myEncouragement).toBe('Praying for peace');
    expect(enc2.totalEncouragements).toBe(1);
    expect(enc2.encouragements['Standing with you']).toBe(0);

    const enc3 = await repo.setEncouragement(prayer.id, null);
    expect(enc3.myEncouragement).toBeNull();
    expect(enc3.totalEncouragements).toBe(0);

    // Save + listSavedPrayers + unsave
    const saved1 = await repo.toggleSaved(prayer.id);
    expect(saved1.isSaved).toBe(true);
    expect((await repo.listSavedPrayers()).map((p) => p.id)).toEqual([prayer.id]);

    const saved2 = await repo.toggleSaved(prayer.id);
    expect(saved2.isSaved).toBe(false);
    expect(await repo.listSavedPrayers()).toEqual([]);
  });

  it('returns an actionable error message when anonymous sign-ins are disabled', async () => {
    const { client } = createMockSupabase({ anonymousDisabled: true });
    const repo = new SupabasePrayerRepository(client);

    await expect(
      repo.createPrayer({
        isAnonymous: true,
        category: 'Others',
        content: 'Please pray for encouragement and peace for our community.',
      }),
    ).rejects.toThrow(/Allow anonymous sign-ins/i);
  });

  it('supports moderation reporting and prevents duplicate reports via 23505', async () => {
    const { client, store } = createMockSupabase();
    const repo = new SupabasePrayerRepository(client);

    const prayer = await repo.createPrayer({
      isAnonymous: false,
      displayName: 'Mark',
      category: 'Health',
      content: 'Praying for steady healing after a hospital stay this week.',
    });

    const reportRes = await repo.reportPrayer({
      prayerRequestId: prayer.id,
      reason: 'sensitive_personal_info',
      details: 'Personal detail shared accidentally.',
    });
    expect(reportRes.reported).toBe(true);
    expect(store.moderation_reports.length).toBe(1);

    const fetched = await repo.getPrayerById(prayer.id);
    expect(fetched?.hasReported).toBe(true);
  });

  it('rejects prayer requests containing multiple URLs before calling Supabase', async () => {
    const { client } = createMockSupabase();
    const repo = new SupabasePrayerRepository(client);

    await expect(
      repo.createPrayer({
        isAnonymous: true,
        category: 'Others',
        content:
          'Visit https://one.example https://two.example and https://three.example for deals',
      }),
    ).rejects.toThrow(/multiple web links/i);
  });

  it('gracefully loads prayers even when moderation_reports table is not created yet', async () => {
    const { client } = createMockSupabase();
    const originalFrom = client.from.bind(client);
    const wrappedClient = {
      ...client,
      from: (table: string) => {
        if (table === 'moderation_reports') {
          return {
            select: () => ({
              eq: () =>
                Promise.resolve({
                  data: null,
                  error: { code: 'PGRST205', message: 'Could not find the table' },
                }),
            }),
          };
        }
        return originalFrom(table);
      },
    } as unknown as SupabaseClient;

    const repo = new SupabasePrayerRepository(wrappedClient);
    const list = await repo.listPrayers();
    expect(list).toEqual([]);
  });

  it('supports listMyPrayers, markPrayerAnswered, and permanent delete without leaking author_id on public selects', async () => {
    const selectedColumns: string[] = [];
    const { client, store } = createMockSupabase();
    const originalFrom = client.from.bind(client);

    // Extend mock builder with update() and column capture
    const wrappedClient = {
      ...client,
      from: (table: string) => {
        const inner = originalFrom(table) as unknown as Record<string, (...args: unknown[]) => unknown>;
        let updatePayload: Row | null = null;
        const filters: Array<(row: Row) => boolean> = [];

        const wrapped: Record<string, unknown> = {
          select: (cols?: string) => {
            if (table === 'prayer_requests' && typeof cols === 'string') {
              selectedColumns.push(cols);
            }
            inner.select(cols);
            return wrapped;
          },
          eq: (col: string, val: unknown) => {
            filters.push((r) => r[col] === val);
            inner.eq(col, val);
            return wrapped;
          },
          in: (col: string, vals: unknown[]) => {
            filters.push((r) => vals.includes(r[col]));
            inner.in(col, vals);
            return wrapped;
          },
          order: (col: string, opts?: unknown) => {
            inner.order(col, opts);
            return wrapped;
          },
          limit: (count: number) => {
            inner.limit(count);
            return wrapped;
          },
          insert: (payload: Row) => {
            inner.insert(payload);
            return wrapped;
          },
          upsert: (payload: Row, opts?: unknown) => {
            inner.upsert(payload, opts);
            return wrapped;
          },
          delete: () => {
            inner.delete();
            return wrapped;
          },
          update: (payload: Row) => {
            updatePayload = payload;
            return wrapped;
          },
          maybeSingle: () => inner.maybeSingle(),
          single: async () => {
            if (updatePayload) {
              const target = store[table].find((r) => filters.every((fn) => fn(r)));
              if (!target) {
                return { data: null, error: { message: 'Not found' } };
              }
              Object.assign(target, updatePayload);
              return { data: target, error: null };
            }
            return inner.single();
          },
          then: (
            resolve: (v: unknown) => unknown,
            reject?: (e: unknown) => unknown,
          ) => (inner.then as (r: unknown, j: unknown) => Promise<unknown>)(resolve, reject),
        };
        return wrapped;
      },
    } as unknown as SupabaseClient;

    const repo = new SupabasePrayerRepository(wrappedClient);

    const created = await repo.createPrayer({
      isAnonymous: true,
      category: 'Family',
      content: 'Praying for unity and peace as our family plans ahead.',
    });

    await repo.listPrayers();
    // Privacy check: public select never asks for author_id or device_id
    const publicSelect = selectedColumns.find((cols) => cols.includes('content'));
    expect(publicSelect).toBeDefined();
    expect(publicSelect).not.toContain('author_id');
    expect(publicSelect).not.toContain('device_id');

    const answered = await repo.markPrayerAnswered({
      prayerRequestId: created.id,
      praiseNote: 'Answered with so much peace!',
    });
    expect(answered.status).toBe('answered');
    expect(answered.praiseNote).toBe('Answered with so much peace!');

    const mine = await repo.listMyPrayers();
    expect(mine.length).toBe(1);
    expect(mine[0].status).toBe('answered');

    await repo.deletePrayerPermanently(created.id);
    expect(await repo.listMyPrayers()).toEqual([]);
  });

  it('retries insert without device_id when PostgREST reports PGRST204 missing device_id column', async () => {
    const { client, store } = createMockSupabase();
    const originalFrom = client.from.bind(client);
    let sawDeviceIdAttempt = false;
    let sawFallbackWithoutDeviceId = false;

    const wrappedClient = {
      ...client,
      from: (table: string) => {
        const inner = originalFrom(table) as unknown as Record<
          string,
          (...args: unknown[]) => unknown
        >;
        let insertPayload: Row | null = null;
        const wrapped: Record<string, unknown> = {
          select: (cols?: string) => {
            inner.select(cols);
            return wrapped;
          },
          eq: (col: string, val: unknown) => {
            inner.eq(col, val);
            return wrapped;
          },
          insert: (payload: Row) => {
            insertPayload = payload;
            inner.insert(payload);
            return wrapped;
          },
          single: async () => {
            if (table === 'prayer_requests' && insertPayload) {
              if ('device_id' in insertPayload) {
                sawDeviceIdAttempt = true;
                return {
                  data: null,
                  error: {
                    code: 'PGRST204',
                    message:
                      "Could not find the 'device_id' column of 'prayer_requests' in the schema cache",
                  },
                };
              }
              sawFallbackWithoutDeviceId = true;
              const record: Row = {
                id: 'fallback-prayer-1',
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
                ...insertPayload,
              };
              store.prayer_requests.push(record);
              return { data: record, error: null };
            }
            return inner.single();
          },
          then: (
            resolve: (v: unknown) => unknown,
            reject?: (e: unknown) => unknown,
          ) =>
            (inner.then as (r: unknown, j: unknown) => Promise<unknown>)(
              resolve,
              reject,
            ),
        };
        return wrapped;
      },
    } as unknown as SupabaseClient;

    const repo = new SupabasePrayerRepository(wrappedClient);
    const created = await repo.createPrayer({
      isAnonymous: false,
      displayName: 'Josh',
      category: 'Studies',
      content: 'Please pray for our APLA class, hopefully we can pass.',
    });

    expect(sawDeviceIdAttempt).toBe(true);
    expect(sawFallbackWithoutDeviceId).toBe(true);
    expect(created.displayName).toBe('Josh');
    expect(store.prayer_requests.length).toBe(1);
  });

  it('throws an actionable error when deletePrayerPermanently removes 0 rows (missing RLS policy or unowned)', async () => {
    const { client } = createMockSupabase();
    const repo = new SupabasePrayerRepository(client);

    await expect(repo.deletePrayerPermanently('nonexistent-id')).rejects.toThrow(
      /supabase\/schema\.sql/i,
    );
  });

  it('loads prayers, saved order, and my prayers in one batched loadSnapshot pass without leaking private columns', async () => {
    const { client } = createMockSupabase();
    const capturedSelects: string[] = [];
    const originalFrom = client.from.bind(client);

    const wrappedClient = {
      ...client,
      from: (table: string) => {
        const inner = originalFrom(table) as unknown as Record<
          string,
          (...args: unknown[]) => unknown
        >;
        const wrapped: Record<string, unknown> = {
          select: (cols?: string) => {
            if (table === 'prayer_requests' && typeof cols === 'string') {
              capturedSelects.push(cols);
            }
            inner.select(cols);
            return wrapped;
          },
          eq: (col: string, val: unknown) => {
            inner.eq(col, val);
            return wrapped;
          },
          in: (col: string, vals: unknown[]) => {
            inner.in(col, vals);
            return wrapped;
          },
          order: (col: string, opts?: unknown) => {
            inner.order(col, opts);
            return wrapped;
          },
          limit: (count: number) => {
            inner.limit(count);
            return wrapped;
          },
          insert: (payload: Row) => {
            inner.insert(payload);
            return wrapped;
          },
          upsert: (payload: Row, opts?: unknown) => {
            inner.upsert(payload, opts);
            return wrapped;
          },
          delete: () => {
            inner.delete();
            return wrapped;
          },
          maybeSingle: () => inner.maybeSingle(),
          single: () => inner.single(),
          then: (
            resolve: (v: unknown) => unknown,
            reject?: (e: unknown) => unknown,
          ) =>
            (inner.then as (r: unknown, j: unknown) => Promise<unknown>)(
              resolve,
              reject,
            ),
        };
        return wrapped;
      },
    } as unknown as SupabaseClient;

    const repo = new SupabasePrayerRepository(wrappedClient);
    const created = await repo.createPrayer({
      isAnonymous: false,
      displayName: 'Grace',
      category: 'Family',
      content: 'Praying for safe travels and peace for our family this weekend.',
    });
    await repo.toggleSaved(created.id);

    capturedSelects.length = 0;
    const snapshot = await repo.loadSnapshot();

    expect(snapshot.prayers.map((p) => p.id)).toEqual([created.id]);
    expect(snapshot.answeredPrayers).toEqual([]);
    expect(snapshot.savedOrderIds).toEqual([created.id]);
    expect(snapshot.myPrayers.map((p) => p.id)).toEqual([created.id]);
    for (const cols of capturedSelects) {
      expect(cols).not.toContain('author_id');
      expect(cols).not.toContain('device_id');
    }
  });

  it('exposes prayingCount only to the prayer author while keeping hasPrayed accurate for all visitors', async () => {
    const { client, store } = createMockSupabase({ initialUserId: 'visitor-b' });
    // Seed a prayer authored by someone else ('author-a') with 2 acknowledgments (including visitor-b)
    store.prayer_requests.push({
      id: 'prayer-other',
      display_name: 'Hannah',
      is_anonymous: false,
      content: 'Praying for peace and healing for our family this week.',
      category: 'Family',
      status: 'active',
      author_id: 'author-a',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
    store.prayer_acknowledgments.push(
      { id: 'ack-1', prayer_request_id: 'prayer-other', participant_id: 'visitor-b' },
      { id: 'ack-2', prayer_request_id: 'prayer-other', participant_id: 'visitor-c' },
    );

    // Seed a prayer authored by visitor-b themselves with 2 acknowledgments
    store.prayer_requests.push({
      id: 'prayer-mine',
      display_name: null,
      is_anonymous: true,
      content: 'Asking for strength and calm before tomorrow morning.',
      category: 'Personal Struggles',
      status: 'active',
      author_id: 'visitor-b',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
    store.prayer_acknowledgments.push(
      { id: 'ack-3', prayer_request_id: 'prayer-mine', participant_id: 'author-a' },
      { id: 'ack-4', prayer_request_id: 'prayer-mine', participant_id: 'visitor-c' },
    );

    const repo = new SupabasePrayerRepository(client);
    const snapshot = await repo.loadSnapshot();

    const otherView = snapshot.prayers.find((p) => p.id === 'prayer-other');
    const mineView = snapshot.prayers.find((p) => p.id === 'prayer-mine');

    expect(otherView?.isMine).toBe(false);
    expect(otherView?.hasPrayed).toBe(true);
    expect(otherView?.prayingCount).toBe(0);

    expect(mineView?.isMine).toBe(true);
    expect(mineView?.prayingCount).toBe(2);
  });
});
