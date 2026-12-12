import { z } from 'zod';
import { translated } from '@/lib/i18n';

/** backend: schemas.coach.MESSAGE_MAX_LENGTH */
export const COACH_MESSAGE_MAX_LENGTH = 2000;

export const coachMessageSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, translated('coach:composer.errors.empty'))
    .max(
      COACH_MESSAGE_MAX_LENGTH,
      translated('coach:composer.errors.tooLong', { max: COACH_MESSAGE_MAX_LENGTH }),
    ),
});

export type CoachMessageForm = z.input<typeof coachMessageSchema>;
export type CoachMessageValues = z.output<typeof coachMessageSchema>;
