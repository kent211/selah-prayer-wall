import { z } from 'zod';
import {
  MAX_NAME_LENGTH,
  MAX_PRAYER_LENGTH,
  MIN_NAME_LENGTH,
  MIN_PRAYER_LENGTH,
  PRAYER_CATEGORIES,
} from '@/lib/constants';
import { sanitizeSingleLine, sanitizeText } from '@/lib/sanitize';

export const prayerRequestSchema = z
  .object({
    isAnonymous: z.boolean(),
    displayName: z
      .string()
      .max(MAX_NAME_LENGTH + 20, `Please keep your name under ${MAX_NAME_LENGTH} characters.`)
      .optional()
      .default(''),
    category: z.enum(PRAYER_CATEGORIES, {
      errorMap: () => ({ message: 'Please choose a category for your prayer request.' }),
    }),
    content: z
      .string()
      .transform((val) => sanitizeText(val))
      .refine((val) => val.length >= MIN_PRAYER_LENGTH, {
        message: `Please share at least ${MIN_PRAYER_LENGTH} characters so others know how to pray with you.`,
      })
      .refine((val) => val.length <= MAX_PRAYER_LENGTH, {
        message: `Please keep your prayer request within ${MAX_PRAYER_LENGTH} characters.`,
      }),
    /** Silent honeypot field to catch basic automated submissions. */
    website: z
      .string()
      .optional()
      .default('')
      .refine((val) => val.trim() === '', {
        message: 'Unable to process submission.',
      }),
  })
  .superRefine((data, ctx) => {
    if (!data.isAnonymous) {
      const cleaned = sanitizeSingleLine(data.displayName ?? '');
      if (cleaned.length < MIN_NAME_LENGTH) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['displayName'],
          message: `Please enter your name or nickname (at least ${MIN_NAME_LENGTH} characters), or toggle Share anonymously.`,
        });
      } else if (cleaned.length > MAX_NAME_LENGTH) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['displayName'],
          message: `Please keep your name under ${MAX_NAME_LENGTH} characters.`,
        });
      }
    }
  });

export type PrayerRequestFormInput = z.input<typeof prayerRequestSchema>;
export type PrayerRequestFormValues = z.output<typeof prayerRequestSchema>;
