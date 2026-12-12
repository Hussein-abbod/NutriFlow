import { z } from 'zod';
import { translated } from '@/lib/i18n';
import { AGE_RANGE, HEIGHT_RANGE_CM, WEIGHT_RANGE_KG } from './limits';
import { numberField } from '@/lib/forms/numberField';

/** step_basic_info.dart: gender, age, height, weight. */
export const basicInfoSchema = z.object({
  gender: z.enum(['male', 'female'], translated('onboarding:errors.genderRequired')),
  age: numberField({ ...AGE_RANGE, integer: true, messageKey: 'onboarding:errors.ageRange' }),
  heightCm: numberField({ ...HEIGHT_RANGE_CM, messageKey: 'onboarding:errors.heightRange' }),
  weightKg: numberField({ ...WEIGHT_RANGE_KG, messageKey: 'onboarding:errors.weightRange' }),
});

export type BasicInfoFormValues = z.input<typeof basicInfoSchema>;
export type BasicInfo = z.output<typeof basicInfoSchema>;
