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
  tickPath,
} from './gaugeGeometry';
import styles from './FocusRing.module.css';

const CX = 155;
const CY = 138;
const RADIUS = 108;
const TICKS = 54;
const TICK_INNER = RADIUS - 30;
const TICK_OUTER = RADIUS - 24;
const KNOB_RADIUS = 13;
/** Cropped to the ring, its stroke and the knob (no empty margin around it). */
const VIEW_BOX = '30 12 250 222';

const TRACK = arcPath(CX, CY, RADIUS, GAUGE_START, GAUGE_END);

/**
 * The big 270° ring: fills to the share eaten, with the amount left in the middle. "723 of
 * 2827 kcal eaten" is read out by screen readers only, so the card stays clean.
 */
export function FocusRing({ nutrient }: { nutrient: NutrientSummary }) {
  const { t } = useTranslation(['foodLog', 'common']);
  const progress = useTweenedValue(progressOf(nutrient), GAUGE_ANIMATION_MS);
  const left = useCountUp(nutrient.target - nutrient.eaten, GAUGE_ANIMATION_MS);
  const over = nutrient.eaten > nutrient.target;
  const end = angleAt(progress);
  const knob = polarPoint(CX, CY, RADIUS, end);
  const litTicks = Math.floor(TICKS * progress);
  const percent = percentOf(nutrient);
  const eaten = Math.round(nutrient.eaten);
  const target = Math.round(nutrient.target);
  const unit = t(`common:units.${nutrient.unit}`);
  const eatenOf = t('gauge.eatenOf', { eaten, target, unit });

  return (
    <div className={styles.ring} data-nutrient={nutrient.key} data-over={over || undefined}>
      <div className={styles.face}>
        <svg
          className={styles.graphic}
          viewBox={VIEW_BOX}
          role="progressbar"
          aria-label={t('gauge.eatenLabel', { nutrient: t(`common:nutrients.${nutrient.key}`) })}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.min(100, percent)}
          aria-valuetext={eatenOf}
        >
          <path className={styles.track} d={TRACK} />
          <path className={styles.fill} d={arcPath(CX, CY, RADIUS, GAUGE_START, end)} />
          <path
            className={styles.tickOff}
            d={tickPath(CX, CY, TICK_INNER, TICK_OUTER, TICKS, litTicks + 1, TICKS)}
          />
          {litTicks > 0 && (
            <path
              className={styles.tickOn}
              d={tickPath(CX, CY, TICK_INNER, TICK_OUTER, TICKS, 0, litTicks)}
            />
          )}
          <circle className={styles.knob} cx={knob.x} cy={knob.y} r={KNOB_RADIUS} />
        </svg>
        <p className={styles.readout}>
          <span className={styles.value}>{Math.abs(left)}</span>
          <span className={styles.unit}>
            {over ? t('gauge.over', { unit }) : t('gauge.left', { unit })}
          </span>
        </p>
        <p className={styles.badge}>{percent}%</p>
      </div>
    </div>
  );
}
