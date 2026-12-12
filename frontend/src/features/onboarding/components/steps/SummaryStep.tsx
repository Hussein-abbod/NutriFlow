import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { GlassCard, Icon, Spinner } from '@/components';
import { useCountUp } from '@/hooks/useCountUp';
import type { NutritionTargetsDto } from '@/types/api';
import { STEP, stepFormId } from '../../constants';
import { useNumberFormat } from '../../hooks/useNumberFormat';
import { MacroTargetCard } from '../MacroTargetCard';
import { StepHeader } from '../StepHeader';
import stepStyles from './Step.module.css';
import styles from './SummaryStep.module.css';

export interface SummaryStepProps {
  targets: NutritionTargetsDto | null;
  /** Goal period for lose/gain goals; `null` hides the timeline card (maintain). */
  periodWeeks: number | null;
  onConfirm: () => void;
}

/** step_summary.dart: the calculated daily targets, then "Confirm & Finish". */
export function SummaryStep({ targets, periodWeeks, onConfirm }: SummaryStepProps) {
  const { t } = useTranslation('onboarding');
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    onConfirm();
  };
  return (
    <form
      id={stepFormId(STEP.summary)}
      className={stepStyles.step}
      onSubmit={onSubmit}
      noValidate
      aria-label={t('summary.formLabel')}
    >
      {targets ? (
        <PlanSummary targets={targets} periodWeeks={periodWeeks} />
      ) : (
        <div className={styles.loading}>
          <Spinner color="var(--color-white)" label={t('summary.loading')} />
        </div>
      )}
    </form>
  );
}

function PlanSummary({
  targets,
  periodWeeks,
}: {
  targets: NutritionTargetsDto;
  periodWeeks: number | null;
}) {
  const { t } = useTranslation(['onboarding', 'common']);
  const { whole } = useNumberFormat();
  const calories = useCountUp(targets.daily_calories, 1200);
  const kcal = t('common:units.kcal');
  return (
    <>
      <StepHeader
        icon="celebration"
        size="large"
        title={t('summary.title')}
        subtitle={t('summary.subtitle')}
      />

      <GlassCard
        className={styles.calories}
        padding={28}
        opacity={0.15}
        blurAmount={16}
        tone="onGradient"
      >
        <p className={styles.caloriesLabel}>{t('summary.dailyCalories')}</p>
        <p className={styles.caloriesValue}>
          <span aria-hidden="true">{whole(calories)}</span>
          <span className="visually-hidden">
            {t('measure.value', { value: whole(targets.daily_calories), unit: kcal })}
          </span>
        </p>
        <p className={styles.caloriesUnit} aria-hidden="true">
          {kcal}
        </p>
      </GlassCard>

      <div className={styles.macros}>
        <MacroTargetCard
          title={t('common:nutrients.protein')}
          grams={targets.daily_protein}
          icon="fitnessCenter"
          tone="protein"
        />
        <MacroTargetCard
          title={t('common:nutrients.carbs')}
          grams={targets.daily_carbs}
          icon="grain"
          tone="carbs"
        />
        <MacroTargetCard
          title={t('common:nutrients.fat')}
          grams={targets.daily_fat}
          icon="waterDrop"
          tone="fat"
        />
      </div>

      {periodWeeks !== null && (
        <GlassCard
          className={styles.timeline}
          padding={20}
          opacity={0.1}
          blurAmount={12}
          tone="onGradient"
        >
          <span className={styles.timelineBadge}>
            <Icon name="calendarToday" size={20} />
          </span>
          <div>
            <p className={styles.timelineLabel}>{t('summary.timeline')}</p>
            <p className={styles.timelineValue}>
              {t('summary.weeksToGoal', { count: periodWeeks })}
            </p>
          </div>
        </GlassCard>
      )}
    </>
  );
}
