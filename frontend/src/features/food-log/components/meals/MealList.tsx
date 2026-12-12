import { useState } from 'react';
import { StaggeredEntrance } from '@/components';
import type { DayLogsDto, FoodLogItemDto, MealType } from '@/types/api';
import { MEALS } from '../../model/meals';
import { MealRow } from './MealRow';
import styles from './MealList.module.css';

/** Interval(i * 0.12, i * 0.12 + 0.5) over a 1000 ms controller, slide Offset(0, 0.15). */
const ENTRANCE = { step: 0.12, span: 0.5, controllerMs: 1000, slidePercent: 15 } as const;

export interface MealListProps {
  day: DayLogsDto;
  dailyCalories: number;
  onAdd: (meal: MealType) => void;
  onEdit: (item: FoodLogItemDto) => void;
  onRemove: (item: FoodLogItemDto) => void;
}

/**
 * All four meals in one card. Every meal starts folded, so the card stays short; the arrow of
 * a meal with food opens its table. Mount with `key={day.date}` so a new day starts folded too.
 */
export function MealList({ day, dailyCalories, onAdd, onEdit, onRemove }: MealListProps) {
  const [open, setOpen] = useState<Partial<Record<MealType, boolean>>>({});

  return (
    <div className={styles.card}>
      {MEALS.map((meal, index) => (
        <StaggeredEntrance key={meal.type} index={index} {...ENTRANCE}>
          <MealRow
            meal={meal}
            calorieTarget={dailyCalories * meal.share}
            logs={day[meal.type]}
            expanded={open[meal.type] === true}
            onToggle={() => setOpen((state) => ({ ...state, [meal.type]: !state[meal.type] }))}
            onAdd={() => onAdd(meal.type)}
            onEdit={onEdit}
            onRemove={onRemove}
          />
        </StaggeredEntrance>
      ))}
    </div>
  );
}
