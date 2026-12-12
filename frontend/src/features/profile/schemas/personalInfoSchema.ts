import { z } from 'zod';
import { fullNameField } from '@/features/auth';
import { AGE_RANGE, HEIGHT_RANGE_CM, WEIGHT_RANGE_KG } from '@/features/onboarding';
import { numberField } from '@/lib/forms/numberField';
import type { UserDto } from '@/types/api';

/** "Personal Information" of profile_tab.dart, with the backend's ranges (PUT /users/profile). */
export const personalInfoSchema = z.object({
  fullName: fullNameField,
  age: numberField({ ...AGE_RANGE, integer: true, messageKey: 'profile:errors.ageRange' }),
  heightCm: numberField({ ...HEIGHT_RANGE_CM, messageKey: 'profile:errors.heightRange' }),
  weightKg: numberField({ ...WEIGHT_RANGE_KG, messageKey: 'profile:errors.weightRange' }),
});

export type PersonalInfoForm = z.input<typeof personalInfoSchema>;
export type PersonalInfo = z.output<typeof personalInfoSchema>;

const asText = (value: number | null) => (value === null ? '' : String(value));

export function personalInfoFromUser(user: UserDto): PersonalInfoForm {
  return {
    fullName: user.full_name ?? '',
    age: asText(user.age),
    heightCm: asText(user.height_cm),
    weightKg: asText(user.weight_kg),
  };
}
