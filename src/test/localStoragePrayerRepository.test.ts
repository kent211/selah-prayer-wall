import { beforeEach, describe, expect, it } from 'vitest';
import { STORAGE_KEYS } from '@/lib/constants';
import {
  ActivePrayerLimitError,
  DuplicatePrayerError,
  LocalStoragePrayerRepository,
} from '@/services/localStoragePrayerRepository';

class MemoryStorage implements Storage {
  private map = new Map<string, string>();

  get length(): number {
    return this.map.size;
  }

  clear(): void {
    this.map.clear();
  }

  getItem(key: string): string | null {
    return this.map.has(key) ? this.map.get(key)! : null;
  }

  key(index: number): string | null {
    return Array.from(this.map.keys())[index] ?? null;
  }

  removeItem(key: string): void {
    this.map.delete(key);
  }

  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
}

describe('LocalStoragePrayerRepository', () => {
  let storage: MemoryStorage;

  beforeEach(() => {
    storage = new MemoryStorage();
  });

  it('seeds initial requests once and returns them in reverse chronological order', async () => {
    const repo = new LocalStoragePrayerRepository({ storage, seedIfEmpty: true });
    const prayers = await repo.listPrayers();

    expect(prayers.length).toBe(6);
    for (let i = 0; i < prayers.length - 1; i += 1) {
      const current = new Date(prayers[i].createdAt).getTime();
      const next = new Date(prayers[i + 1].createdAt).getTime();
      expect(current).toBeGreaterThanOrEqual(next);
    }

    // Re-instantiating simulates a page refresh and must not re-seed duplicates
    const refreshedRepo = new LocalStoragePrayerRepository({
      storage,
      seedIfEmpty: true,
    });
    const refreshedPrayers = await refreshedRepo.listPrayers();
    expect(refreshedPrayers.length).toBe(6);
  });

  it('stores null displayName for anonymous submissions and persists across reloads', async () => {
    const repo = new LocalStoragePrayerRepository({ storage, seedIfEmpty: false });
    const created = await repo.createPrayer({
      isAnonymous: true,
      displayName: 'Should Never Be Stored',
      category: 'Health',
      content: 'Please pray for a smooth recovery after my upcoming procedure.',
    });

    expect(created.isAnonymous).toBe(true);
    expect(created.displayName).toBeNull();

    const raw = storage.getItem(STORAGE_KEYS.requests);
    expect(raw).not.toBeNull();
    expect(raw).not.toContain('Should Never Be Stored');

    const reloadedRepo = new LocalStoragePrayerRepository({
      storage,
      seedIfEmpty: false,
    });
    const fetched = await reloadedRepo.getPrayerById(created.id);
    expect(fetched).not.toBeNull();
    expect(fetched?.isAnonymous).toBe(true);
    expect(fetched?.displayName).toBeNull();
  });

  it('prevents duplicate acknowledgments per participant and supports undo', async () => {
    const repo = new LocalStoragePrayerRepository({ storage, seedIfEmpty: false });
    const created = await repo.createPrayer({
      isAnonymous: false,
      displayName: 'Daniel',
      category: 'Studies',
      content: 'Praying for focus and calm as final exams approach next week.',
    });

    const first = await repo.toggleAcknowledgment(created.id);
    expect(first.hasPrayed).toBe(true);
    expect(first.prayingCount).toBe(1);

    const second = await repo.toggleAcknowledgment(created.id);
    expect(second.hasPrayed).toBe(false);
    expect(second.prayingCount).toBe(0);

    const third = await repo.toggleAcknowledgment(created.id);
    expect(third.hasPrayed).toBe(true);
    expect(third.prayingCount).toBe(1);
  });

  it('keeps personal saved prayers isolated from public prayer wall order', async () => {
    const repo = new LocalStoragePrayerRepository({ storage, seedIfEmpty: true });
    const beforeSave = await repo.listPrayers();
    const oldest = beforeSave[beforeSave.length - 1];

    const savedResult = await repo.toggleSaved(oldest.id);
    expect(savedResult.isSaved).toBe(true);

    const afterSave = await repo.listPrayers();
    expect(afterSave.map((p) => p.id)).toEqual(beforeSave.map((p) => p.id));

    const savedList = await repo.listSavedPrayers();
    expect(savedList.map((p) => p.id)).toEqual([oldest.id]);

    const unsavedResult = await repo.toggleSaved(oldest.id);
    expect(unsavedResult.isSaved).toBe(false);
    expect(await repo.listSavedPrayers()).toEqual([]);
  });

  it('rejects accidental duplicate submissions within the cooldown window', async () => {
    const repo = new LocalStoragePrayerRepository({ storage, seedIfEmpty: false });
    const content = 'Please pray for wisdom and steady peace in our household.';

    await repo.createPrayer({
      isAnonymous: false,
      displayName: 'Grace',
      category: 'Family',
      content,
    });

    await expect(
      repo.createPrayer({
        isAnonymous: false,
        displayName: 'Grace',
        category: 'Family',
        content,
      }),
    ).rejects.toBeInstanceOf(DuplicatePrayerError);
  });

  it('recovers gracefully from malformed JSON in storage', async () => {
    storage.setItem(STORAGE_KEYS.initialized, 'true');
    storage.setItem(STORAGE_KEYS.requests, '{not valid json');
    storage.setItem(STORAGE_KEYS.acknowledgments, 'not-an-array');
    storage.setItem(STORAGE_KEYS.encouragements, '{broken');
    storage.setItem(STORAGE_KEYS.savedPrayers, '12345');

    const repo = new LocalStoragePrayerRepository({ storage, seedIfEmpty: false });
    expect(await repo.listPrayers()).toEqual([]);
    expect(await repo.listSavedPrayers()).toEqual([]);
  });

  it('supports setting, switching, toggling off, and persisting quiet encouragements', async () => {
    const repo = new LocalStoragePrayerRepository({ storage, seedIfEmpty: false });
    const created = await repo.createPrayer({
      isAnonymous: false,
      displayName: 'Marcus',
      category: 'Work and Career',
      content: 'Praying for wisdom as I consider two job offers this week.',
    });

    const first = await repo.setEncouragement(created.id, 'Standing with you');
    expect(first.myEncouragement).toBe('Standing with you');
    expect(first.totalEncouragements).toBe(1);
    expect(first.encouragements['Standing with you']).toBe(1);

    const switched = await repo.setEncouragement(
      created.id,
      'Trusting God with you',
    );
    expect(switched.myEncouragement).toBe('Trusting God with you');
    expect(switched.totalEncouragements).toBe(1);
    expect(switched.encouragements['Standing with you']).toBe(0);
    expect(switched.encouragements['Trusting God with you']).toBe(1);

    const reloadedRepo = new LocalStoragePrayerRepository({
      storage,
      seedIfEmpty: false,
    });
    const reloaded = await reloadedRepo.getPrayerById(created.id);
    expect(reloaded?.myEncouragement).toBe('Trusting God with you');
    expect(reloaded?.totalEncouragements).toBe(1);

    const cleared = await reloadedRepo.setEncouragement(created.id, null);
    expect(cleared.myEncouragement).toBeNull();
    expect(cleared.totalEncouragements).toBe(0);
  });

  it('supports reporting a prayer, prevents duplicate reports, persists, and recovers from malformed reports JSON', async () => {
    const repo = new LocalStoragePrayerRepository({ storage, seedIfEmpty: false });
    const created = await repo.createPrayer({
      isAnonymous: false,
      displayName: 'Alex',
      category: 'Others',
      content: 'Praying for peace and discernment regarding an upcoming decision.',
    });

    const res = await repo.reportPrayer({
      prayerRequestId: created.id,
      reason: 'sensitive_personal_info',
      details: 'Includes a phone number in text.',
    });
    expect(res.reported).toBe(true);

    await expect(
      repo.reportPrayer({
        prayerRequestId: created.id,
        reason: 'spam',
      }),
    ).rejects.toThrow(/already reported/i);

    const reloadedRepo = new LocalStoragePrayerRepository({
      storage,
      seedIfEmpty: false,
    });
    const fetched = await reloadedRepo.getPrayerById(created.id);
    expect(fetched?.hasReported).toBe(true);

    storage.setItem(STORAGE_KEYS.reports, '{not valid json');
    const recovered = await reloadedRepo.getPrayerById(created.id);
    expect(recovered?.hasReported).toBe(false);
  });

  it('enforces 5 active requests per device, frees a slot when answered, and cascades permanent delete', async () => {
    const repo = new LocalStoragePrayerRepository({ storage, seedIfEmpty: false });
    const createdIds: string[] = [];

    for (let i = 1; i <= 5; i += 1) {
      const created = await repo.createPrayer({
        isAnonymous: true,
        category: 'Health',
        content: `Active prayer request number ${i} asking for peace and healing.`,
      });
      createdIds.push(created.id);
    }

    // Age the 5 existing records past the 10-minute burst window so we isolate
    // testing the 5-active-per-device cap independently from the burst rate limit.
    const existingRaw = JSON.parse(storage.getItem(STORAGE_KEYS.requests) ?? '[]') as Array<{
      createdAt: string;
    }>;
    const twentyMinutesAgo = new Date(Date.now() - 20 * 60 * 1000).toISOString();
    storage.setItem(
      STORAGE_KEYS.requests,
      JSON.stringify(existingRaw.map((item) => ({ ...item, createdAt: twentyMinutesAgo }))),
    );

    // 6th active request from same device must be blocked by the active cap
    await expect(
      repo.createPrayer({
        isAnonymous: true,
        category: 'Family',
        content: 'Sixth active prayer request that should exceed the device limit.',
      }),
    ).rejects.toBeInstanceOf(ActivePrayerLimitError);

    // Mark one prayer as answered -> moves off public wall, appears in listMyPrayers as answered, frees 1 slot
    const answered = await repo.markPrayerAnswered({
      prayerRequestId: createdIds[0],
      praiseNote: 'God provided healing and peace!',
    });
    expect(answered.status).toBe('answered');
    expect(answered.praiseNote).toBe('God provided healing and peace!');

    const publicWall = await repo.listPrayers();
    expect(publicWall.some((p) => p.id === createdIds[0])).toBe(false);
    expect(publicWall.length).toBe(4);

    // Now a new active request succeeds
    const replacement = await repo.createPrayer({
      isAnonymous: false,
      displayName: 'Hannah',
      category: 'Studies',
      content: 'Thankful for a free slot — praying for exam clarity this week.',
    });
    expect(replacement.isMine).toBe(true);

    // Permanently delete the answered prayer and verify cascade cleanup
    await repo.toggleAcknowledgment(createdIds[1]);
    await repo.toggleSaved(createdIds[1]);
    await repo.deletePrayerPermanently(createdIds[1]);

    const afterDelete = await repo.listMyPrayers();
    expect(afterDelete.some((p) => p.id === createdIds[1])).toBe(false);
    expect(storage.getItem(STORAGE_KEYS.acknowledgments)).not.toContain(createdIds[1]);
    expect(storage.getItem(STORAGE_KEYS.savedPrayers)).not.toContain(createdIds[1]);
  });
});
