import type { ParseKeys } from 'i18next';
import type { IconName } from '@/components/Icon/icons';
import type { ActivityLevel, Gender, GoalType } from '@/types/api';

/**
 * onboarding_screen.dart pages, in order. Step 0 is the sign-up form for guests
 * (`/register`) and the "Welcome back" screen for signed-in users (`/onboarding`).
 */
export const ONBOARDING_STEPS = [
  'welcome',
  'basic-info',
  'activity',
  'goal',
  'allergies',
  'summary',
] as const;

export type OnboardingStepId = (typeof ONBOARDING_STEPS)[number];

export const ONBOARDING_STEP_COUNT = ONBOARDING_STEPS.length;

/** Index of each step in ONBOARDING_STEPS. */
export const STEP = {
  welcome: 0,
  basicInfo: 1,
  activity: 2,
  goal: 3,
  allergies: 4,
  summary: 5,
} as const;

export type OnboardingStepIndex = (typeof STEP)[keyof typeof STEP];

/** `<form id>` of each step; the shared Next button submits the current one. */
export const stepFormId = (step: OnboardingStepIndex) =>
  `onboarding-${ONBOARDING_STEPS[step]}-form`;

/** A key of the onboarding translations; constants hold keys, components translate them. */
export type OnboardingTextKey = ParseKeys<'onboarding'>;

export interface ChoiceOption<TValue extends string> {
  /** Sent to the API as is; only the label is translated. */
  value: TValue;
  labelKey: OnboardingTextKey;
  icon: IconName;
}

export const GENDER_OPTIONS: readonly ChoiceOption<Gender>[] = [
  { value: 'male', labelKey: 'basicInfo.genders.male', icon: 'male' },
  { value: 'female', labelKey: 'basicInfo.genders.female', icon: 'female' },
];

export interface ActivityOption extends ChoiceOption<ActivityLevel> {
  descriptionKey: OnboardingTextKey;
}

export const ACTIVITY_OPTIONS: readonly ActivityOption[] = [
  {
    value: 'sedentary',
    labelKey: 'activity.levels.sedentary.label',
    descriptionKey: 'activity.levels.sedentary.description',
    icon: 'weekend',
  },
  {
    value: 'lightly_active',
    labelKey: 'activity.levels.lightlyActive.label',
    descriptionKey: 'activity.levels.lightlyActive.description',
    icon: 'directionsWalk',
  },
  {
    value: 'moderately_active',
    labelKey: 'activity.levels.moderatelyActive.label',
    descriptionKey: 'activity.levels.moderatelyActive.description',
    icon: 'fitnessCenter',
  },
  {
    value: 'very_active',
    labelKey: 'activity.levels.veryActive.label',
    descriptionKey: 'activity.levels.veryActive.description',
    icon: 'directionsRun',
  },
  {
    value: 'extra_active',
    labelKey: 'activity.levels.extraActive.label',
    descriptionKey: 'activity.levels.extraActive.description',
    icon: 'localFireDepartment',
  },
];

export const GOAL_OPTIONS: readonly ChoiceOption<GoalType>[] = [
  { value: 'lose_weight', labelKey: 'goal.types.loseWeight', icon: 'trendingDown' },
  { value: 'maintain_weight', labelKey: 'goal.types.maintainWeight', icon: 'balance' },
  { value: 'gain_weight', labelKey: 'goal.types.gainWeight', icon: 'trendingUp' },
];

/** `value` is the English name stored for the user; `labelKey` is what the chip shows. */
export const COMMON_ALLERGIES = [
  { value: 'Eggs', labelKey: 'allergies.options.eggs', icon: 'eggOutlined' },
  { value: 'Milk/Dairy', labelKey: 'allergies.options.milk', icon: 'localDrinkOutlined' },
  { value: 'Peanuts', labelKey: 'allergies.options.peanuts', icon: 'spaOutlined' },
  { value: 'Tree Nuts', labelKey: 'allergies.options.treeNuts', icon: 'forestOutlined' },
  { value: 'Wheat/Gluten', labelKey: 'allergies.options.wheat', icon: 'grassOutlined' },
  { value: 'Soy', labelKey: 'allergies.options.soy', icon: 'grainOutlined' },
  { value: 'Fish', labelKey: 'allergies.options.fish', icon: 'setMealOutlined' },
  { value: 'Shellfish', labelKey: 'allergies.options.shellfish', icon: 'waterOutlined' },
  { value: 'Sesame', labelKey: 'allergies.options.sesame', icon: 'cookieOutlined' },
] as const satisfies readonly { value: string; labelKey: OnboardingTextKey; icon: IconName }[];

export type CommonAllergy = (typeof COMMON_ALLERGIES)[number]['value'];

/** Starting values of step_basic_info.dart / step_goal_selection.dart. */
export const DEFAULT_BASIC_INFO = { age: 25, gender: 'male', heightCm: 170, weightKg: 70 } as const;
export const DEFAULT_GOAL_PERIOD_WEEKS = 12;
/** Suggested change when a lose/gain goal is picked and no target was typed yet. */
export const SUGGESTED_GOAL_CHANGE_KG = 5;
