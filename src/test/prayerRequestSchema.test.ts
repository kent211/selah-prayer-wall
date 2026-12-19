import { describe, expect, it } from 'vitest';
import { prayerRequestSchema } from '@/features/prayer-request/schemas/prayerRequestSchema';
import { MAX_PRAYER_LENGTH } from '@/lib/constants';

describe('prayerRequestSchema', () => {
  it('accepts a valid named prayer request', () => {
    const result = prayerRequestSchema.safeParse({
      isAnonymous: false,
      displayName: 'Hannah',
      category: 'Health',
      content: 'Please pray for my father as he recovers from surgery this week.',
      website: '',
    });
    expect(result.success).toBe(true);
  });

  it('requires a name or nickname when not anonymous', () => {
    const result = prayerRequestSchema.safeParse({
      isAnonymous: false,
      displayName: ' ',
      category: 'Family',
      content: 'Praying for peace and wisdom for our family during this move.',
      website: '',
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((i) => i.path[0] === 'displayName')).toBe(
        true,
      );
    }
  });

  it('accepts an anonymous request without a display name', () => {
    const result = prayerRequestSchema.safeParse({
      isAnonymous: true,
      displayName: '',
      category: 'Personal Struggles',
      content: 'Asking for strength and peace during a difficult season.',
      website: '',
    });
    expect(result.success).toBe(true);
  });

  it('rejects content shorter than 10 characters after sanitizing', () => {
    const result = prayerRequestSchema.safeParse({
      isAnonymous: true,
      category: 'Others',
      content: '   Too short   ',
      website: '',
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((i) => i.path[0] === 'content')).toBe(true);
    }
  });

  it('rejects content exceeding MAX_PRAYER_LENGTH', () => {
    const result = prayerRequestSchema.safeParse({
      isAnonymous: true,
      category: 'Studies',
      content: 'a'.repeat(MAX_PRAYER_LENGTH + 1),
      website: '',
    });
    expect(result.success).toBe(false);
  });

  it('rejects invalid categories', () => {
    const result = prayerRequestSchema.safeParse({
      isAnonymous: true,
      category: 'Unknown Category',
      content: 'Please pray for clarity in my decisions this coming month.',
      website: '',
    });
    expect(result.success).toBe(false);
  });

  it('rejects submissions where the honeypot field is filled', () => {
    const result = prayerRequestSchema.safeParse({
      isAnonymous: true,
      category: 'Others',
      content: 'Please pray for peace and encouragement today.',
      website: 'https://spam.example',
    });
    expect(result.success).toBe(false);
  });
});
