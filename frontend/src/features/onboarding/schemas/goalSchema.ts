import { z } from 'zod';
import { numberField } from '@/lib/forms/numberField';
import { currentLanguage, i18n, intlLocaleOf, translated } from '@/lib/i18n';
import type { GoalType } from '@/types/api';
import { GOAL_PERIOD_RANGE_WEEKS, WEIGHT_RANGE_KG } from './limits';

const GOAL_TYPES = [
  'lose_weight',
  'maintain_weight',
  'gain_weight',
] as const satisfies readonly GoalType[];

const goalType = z.enum(GOAL_TYPES, translated('onboarding:errors.goalRequired'));

const PERIOD_MESSAGE = translated('onboarding:errors.periodRange', { ...GOAL_PERIOD_RANGE_WEEKS });

const targetWeight = numberField({
  ...WEIGHT_RANGE_KG,
  messageKey: 'onboarding:errors.targetRange',
});

/** 70 → "70", 62.45 → "62.5", in the current language's number format. */
const formatWeight = (kg: number) =>
  new Intl.NumberFormat(intlLocaleOf(currentLanguage()), { maximumFractionDigits: 1 }).format(kg);

export interface GoalChoice {
  goalType: GoalType;
  /** `null` for maintain goals. */
  targetWeightKg: number | null;
  periodWeeks: number | null;
}

/**
 * step_goal_selection.dart. Lose/gain goals need a target on the right side of the current
 * weight (the backend checks the same rule) and a period from the slider.
 */
export function createGoalSchema(currentWeightKg: number) {
  return z
    .object({
      goalType: goalType.nullable().pipe(goalType),
      targetWeightKg: z.string(),
      periodWeeks: z
        .number(PERIOD_MESSAGE)
        .int(PERIOD_MESSAGE)
        .min(GOAL_PERIOD_RANGE_WEEKS.min, PERIOD_MESSAGE)
        .max(GOAL_PERIOD_RANGE_WEEKS.max, PERIOD_MESSAGE),
    })
    .transform((values, ctx): GoalChoice => {
      if (values.goalType === 'maintain_weight') {
        return { goalType: values.goalType, targetWeightKg: null, periodWeeks: null };
      }
      const target = targetWeight.safeParse(values.targetWeightKg);
      if (!target.success) {
        const message = i18n.t('onboarding:errors.targetRange', { ...WEIGHT_RANGE_KG });
        ctx.addIssue({ code: 'custom', path: ['targetWeightKg'], message });
        return z.NEVER;
      }
      const losing = values.goalType === 'lose_weight';
      const wrongDirection = losing
        ? target.data >= currentWeightKg
        : target.data <= currentWeightKg;
      if (wrongDirection) {
        const messageKey = losing
          ? 'onboarding:errors.targetBelow'
          : 'onboarding:errors.targetAbove';
        ctx.addIssue({
          code: 'custom',
          path: ['targetWeightKg'],
          message: i18n.t(messageKey, { weight: formatWeight(currentWeightKg) }),
        });
        return z.NEVER;
      }
      return {
        goalType: values.goalType,
        targetWeightKg: target.data,
        periodWeeks: values.periodWeeks,
      };
    });
}

export type GoalFormValues = z.input<ReturnType<typeof createGoalSchema>>;
