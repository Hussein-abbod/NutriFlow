import { useTranslation } from 'react-i18next';
import { useCountUp } from '@/hooks/useCountUp';
import { useTweenedValue } from '@/hooks/useTweenedValue';
import { percentOf, progressOf, type NutrientSummary } from '../../model/nutrients';
import {
  angleAt,
  arcPath,
  GAUGE_ANIMATION_MS,
  GAUGE_END,
  GAUGE_START,
  polarPoint,
} from './gaugeGeometry';
import styles from './MacroDial.module.css';

const CENTER = 32;
const RADIUS = 24;
const TRACK = arcPath(CENTER, CENTER, RADIUS, GAUGE_START, GAUGE_END);

export interface MacroDialProps {
  nutrient: NutrientSummary;
  selected: boolean;
  onSelect: () => void;
}

/** A small ring for one macro; pressing it shows that macro in the big ring. */
export function MacroDial({ nutrient, selected, onSelect }: MacroDialProps) {
  const { t } = useTranslation(['foodLog', 'common']);
  const progress = useTweenedValue(progressOf(nutrient), GAUGE_ANIMATION_MS);
  const eaten = useCountUp(nutrient.eaten, GAUGE_ANIMATION_MS);
  const end = angleAt(progress);
  const knob = polarPoint(CENTER, CENTER, RADIUS, end);
  const target = Math.round(nutrient.target);
  const name = t(`common:nutrients.${nutrient.key}`);
  const unit = t(`common:units.${nutrient.unit}`);

  return (
    <button
      type="button"
      className={styles.dial}
      data-nutrient={nutrient.key}
      data-over={nutrient.eaten > nutrient.target || undefined}
      aria-pressed={selected}
      aria-label={t('gauge.dialLabel', {
        nutrient: name,
        eaten: Math.round(nutrient.eaten),
        target,
        unit,
      })}
      onClick={onSelect}
    >
      <svg className={styles.graphic} viewBox="0 0 64 64" aria-hidden="true">
        <path className={styles.track} d={TRACK} />
        <path className={styles.fill} d={arcPath(CENTER, CENTER, RADIUS, GAUGE_START, end)} />
        <circle className={styles.knob} cx={knob.x} cy={knob.y} r={5} />
      </svg>
      <span className={styles.text}>
        <span className={styles.heading}>
          <span className={styles.name}>{name}</span>
          <span className={styles.percent}>{percentOf(nutrient)}%</span>
        </span>
        <span className={styles.amount}>
          {eaten}
          <span className={styles.goal}>
            {' '}
            / {target} {unit}
          </span>
        </span>
      </span>
    </button>
  );
}
