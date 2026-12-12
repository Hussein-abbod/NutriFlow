import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';
import { directionOf, useIntlLocale, useLanguageStore } from '@/lib/i18n';
import { cn } from '@/lib/utils/cn';
import type { DailyCaloriesDto } from '@/types/api';
import { weekdayLabel } from '../utils/progress';
import cardStyles from './DashboardCard.module.css';
import { WeeklyChartTooltip } from './WeeklyChartTooltip';
import styles from './WeeklyProgressCard.module.css';

export interface WeeklyProgressCardProps {
  weekly: DailyCaloriesDto[];
  calorieTarget: number;
}

const CHART_HEIGHT = 200;
const FALLBACK_TARGET = 2000;
const AXIS_TICK = { fontSize: 10, fontWeight: 600 };

/** Dashed target lines at every multiple of the target (fl_chart horizontalInterval). */
function targetLines(interval: number, maxY: number): number[] {
  const lines: number[] = [];
  for (let value = interval; value <= maxY; value += interval) lines.push(value);
  return lines;
}

/** `_WeeklyProgressCard`: last 7 days as gradient bars, coral when over the target. */
export function WeeklyProgressCard({ weekly, calorieTarget }: WeeklyProgressCardProps) {
  const gradientId = useId().replace(/:/g, '');
  const reducedMotion = usePrefersReducedMotion();
  const { t } = useTranslation(['dashboard', 'common']);
  const locale = useIntlLocale();
  // Right to left, the week reads from the right: oldest day on the right edge.
  const rtl = directionOf(useLanguageStore((state) => state.language)) === 'rtl';
  const kcal = (calories: number) => `${Math.round(calories)} ${t('common:units.kcal')}`;

  if (weekly.length === 0) {
    return (
      <div className={cn(cardStyles.card, cardStyles.padded)}>
        <p className={cardStyles.message}>{t('weekly.empty')}</p>
      </div>
    );
  }

  const days = weekly.map((entry) => ({
    key: entry.date,
    day: weekdayLabel(entry.date, locale),
    calories: entry.calories,
    over: entry.calories > calorieTarget,
  }));
  const maxY = Math.max(calorieTarget, ...days.map((day) => day.calories)) * 1.2;
  const interval = calorieTarget > 0 ? calorieTarget : FALLBACK_TARGET;

  return (
    <figure className={cn(cardStyles.card, styles.card)}>
      <div className={styles.chart} aria-hidden="true">
        <ResponsiveContainer
          width="100%"
          height={CHART_HEIGHT}
          initialDimension={{ width: 320, height: CHART_HEIGHT }}
        >
          <BarChart
            data={days}
            margin={{ top: 4, right: 0, bottom: 0, left: 0 }}
            accessibilityLayer={false}
          >
            <defs>
              <linearGradient id={`${gradientId}-ok`} x1="0" y1="1" x2="0" y2="0">
                <stop offset="0%" className={styles.okStart} />
                <stop offset="100%" className={styles.okEnd} />
              </linearGradient>
              <linearGradient id={`${gradientId}-over`} x1="0" y1="1" x2="0" y2="0">
                <stop offset="0%" className={styles.overStart} />
                <stop offset="100%" className={styles.overEnd} />
              </linearGradient>
            </defs>
            <CartesianGrid
              vertical={false}
              horizontalValues={targetLines(interval, maxY)}
              strokeWidth={2}
              strokeDasharray="6 4"
            />
            <XAxis
              dataKey="day"
              axisLine={false}
              tickLine={false}
              tick={AXIS_TICK}
              tickMargin={8}
              height={28}
              interval={0}
              reversed={rtl}
            />
            <YAxis hide domain={[0, maxY]} orientation={rtl ? 'right' : 'left'} />
            <Tooltip cursor={false} content={<WeeklyChartTooltip />} isAnimationActive={false} />
            <Bar
              dataKey="calories"
              barSize={18}
              radius={6}
              isAnimationActive={!reducedMotion}
              animationDuration={600}
            >
              {days.map((day) => (
                <Cell key={day.key} fill={`url(#${gradientId}-${day.over ? 'over' : 'ok'})`} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <table className="visually-hidden">
        <caption>{t('weekly.caption', { target: Math.round(calorieTarget) })}</caption>
        <thead>
          <tr>
            <th scope="col">{t('weekly.day')}</th>
            <th scope="col">{t('common:nutrients.calories')}</th>
          </tr>
        </thead>
        <tbody>
          {days.map((day) => (
            <tr key={day.key}>
              <th scope="row">{day.day}</th>
              <td>
                {kcal(day.calories)}
                {day.over && ` ${t('weekly.overTarget')}`}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
