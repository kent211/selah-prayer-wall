import { z } from 'zod';
import { MAX_REPORT_DETAILS_LENGTH } from '@/lib/constants';
import { sanitizeText } from '@/lib/sanitize';

const REPORT_REASONS = [
  'spam',
  'sensitive_personal_info',
  'inappropriate',
  'harassment',
  'other',
] as const;

export const moderationReportSchema = z.object({
  prayerRequestId: z.string().min(1, 'Missing prayer request identifier.'),
  reason: z.enum(REPORT_REASONS, {
    errorMap: () => ({ message: 'Please select a reason for this report.' }),
  }),
  details: z
    .string()
    .optional()
    .default('')
    .transform((val) => sanitizeText(val))
    .refine((val) => val.length <= MAX_REPORT_DETAILS_LENGTH, {
      message: `Please keep additional notes within ${MAX_REPORT_DETAILS_LENGTH} characters.`,
    }),
});

export type ModerationReportFormInput = z.input<typeof moderationReportSchema>;
export type ModerationReportFormValues = z.output<typeof moderationReportSchema>;
