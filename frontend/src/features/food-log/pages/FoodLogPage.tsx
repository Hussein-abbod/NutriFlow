import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { tabPaths } from '@/app/router/tabs';
import { ErrorState, Spinner } from '@/components';
import { useCurrentUser } from '@/features/auth';
import type { CoachContextState } from '@/features/coach';
import { getErrorMessage } from '@/lib/api';
import { notifyTargetReached } from '@/lib/notifications';
import type { FoodLogDto, FoodLogItemDto, MealType } from '@/types/api';
import { useDayLogs } from '../api/useFoodLogQueries';
import { AddFoodSheet } from '../components/add-food/AddFoodSheet';
import { AiAdviceSheet } from '../components/AiAdviceSheet';
import { DayStrip } from '../components/DayStrip';
import { FoodLogHeader } from '../components/FoodLogHeader';
import { EditLoggedItemSheet } from '../components/meals/EditLoggedItemSheet';
import { MealList } from '../components/meals/MealList';
import { NutritionGaugeCard } from '../components/nutrition-gauge/NutritionGaugeCard';
import { ReminderPrompt } from '../components/ReminderPrompt';
import { RemoveItemDialog } from '../components/RemoveItemDialog';
import { useSelectedDay } from '../hooks/useSelectedDay';
import { summarizeNutrition } from '../model/nutrients';
import { useAdviceStore } from '../store/adviceStore';
import styles from './FoodLogPage.module.css';

/** screens/tabs/food_log_tab.dart */
export function FoodLogPage() {
  const { t } = useTranslation('foodLog');
  const { today, selectedDay, selectDay } = useSelectedDay();
  const user = useCurrentUser().data;
  const dayLogs = useDayLogs(selectedDay);
  const [addingTo, setAddingTo] = useState<MealType | null>(null);
  const [editing, setEditing] = useState<FoodLogItemDto | null>(null);
  const [removing, setRemoving] = useState<FoodLogItemDto | null>(null);
  const nutrition = summarizeNutrition(user ?? null, dayLogs.data ?? null);
  const dailyCalories = nutrition.calories.target;
  const consumed = nutrition.calories.eaten;
  const loadedToday = selectedDay === today && dayLogs.isSuccess;

  useEffect(() => {
    if (loadedToday) notifyTargetReached(consumed, dailyCalories, today);
  }, [loadedToday, consumed, dailyCalories, today]);

  return (
    <main className={styles.page}>
      <FoodLogHeader fullName={user?.full_name} />
      <DayStrip today={today} selectedDay={selectedDay} onSelect={selectDay} />
      <NutritionGaugeCard summary={nutrition} />
      {loadedToday && consumed > 0 && <ReminderPrompt />}

      {dayLogs.isPending ? (
        <div className={styles.status}>
          <Spinner label={t('pages.loadingMeals')} />
        </div>
      ) : dayLogs.isError ? (
        <div className={styles.status}>
          <ErrorState
            message={getErrorMessage(dayLogs.error)}
            onRetry={() => void dayLogs.refetch()}
          />
        </div>
      ) : (
        <MealList
          key={dayLogs.data.date}
          day={dayLogs.data}
          dailyCalories={dailyCalories}
          onAdd={setAddingTo}
          onEdit={setEditing}
          onRemove={setRemoving}
        />
      )}

      <AddFoodSheet meal={addingTo} date={selectedDay} onClose={() => setAddingTo(null)} />
      <EditLoggedItemSheet item={editing} onClose={() => setEditing(null)} />
      <RemoveItemDialog item={removing} onClose={() => setRemoving(null)} />
      <MealAdvice remainingCalories={dailyCalories - consumed} />
    </main>
  );
}

/** Shows the advice of the meal just logged once (FoodLogTab._showAdviceIfAvailable). */
function MealAdvice({ remainingCalories }: { remainingCalories: number }) {
  const navigate = useNavigate();
  const lastSubmittedLog = useAdviceStore((state) => state.lastSubmittedLog);
  const clearAdvice = useAdviceStore((state) => state.clearAdvice);

  const discussWithCoach = (log: FoodLogDto) => {
    clearAdvice();
    const state: CoachContextState = {
      coachContext: { foodLogId: log.id, advice: log.ai_advice ?? '' },
    };
    void navigate(tabPaths.coach, { state });
  };

  return (
    <AiAdviceSheet
      log={lastSubmittedLog}
      remainingCalories={remainingCalories}
      onClose={clearAdvice}
      onDiscussWithCoach={discussWithCoach}
    />
  );
}
