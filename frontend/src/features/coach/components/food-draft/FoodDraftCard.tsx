import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import type { CoachFoodDraftDto } from '@/types/api';
import { useFoodDraft } from '../../hooks/useFoodDraft';
import { DraftItemRow } from './DraftItemRow';
import { DraftTotalBar } from './DraftTotalBar';
import { MealPicker } from './MealPicker';
import styles from './FoodDraftCard.module.css';

export interface FoodDraftCardProps {
  messageId: number;
  reportedAt: string;
  draft: CoachFoodDraftDto;
}

/** The foods the coach found in "I ate …", for the user to check and add to a meal. */
export function FoodDraftCard({ messageId, reportedAt, draft }: FoodDraftCardProps) {
  const { t } = useTranslation('coach');
  const food = useFoodDraft(messageId, draft);
  const hintId = useId();
  const needsMeal = food.meal === null;
  const empty = food.items.length === 0;

  return (
    <section className={styles.card} aria-label={t('draft.label')}>
      {/* While the meal is being saved nothing in the card can change. */}
      <fieldset className={styles.fields} disabled={food.adding}>
        <MealPicker
          meal={food.meal}
          onChange={food.setMeal}
          reportedAt={reportedAt}
          hintId={hintId}
        />
        {needsMeal && (
          <p id={hintId} className={styles.hint}>
            {t('draft.pickMeal')}
          </p>
        )}

        {empty ? (
          <p className={styles.empty}>{t('draft.empty')}</p>
        ) : (
          <ul className={styles.items} aria-label={t('draft.found')}>
            {food.items.map((item) => (
              <li key={item.key}>
                <DraftItemRow
                  item={item}
                  onQuantityChange={(quantity) => food.setQuantity(item.key, quantity)}
                  onUnitChange={(unit) => food.setUnit(item.key, unit)}
                  onRemove={() => food.remove(item.key)}
                />
              </li>
            ))}
          </ul>
        )}

        <DraftTotalBar
          totals={food.totals}
          itemCount={food.items.length}
          canAdd={!needsMeal && !empty}
          adding={food.adding}
          onAdd={food.add}
          describedBy={needsMeal ? hintId : undefined}
        />
      </fieldset>
    </section>
  );
}
