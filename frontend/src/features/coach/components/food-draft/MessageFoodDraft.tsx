import type { CoachMessageDto } from '@/types/api';
import { FoodDraftCard } from './FoodDraftCard';
import { LoggedFoodNote } from './LoggedFoodNote';
import styles from './MessageFoodDraft.module.css';

/** Under a coach reply: its food draft, or the meal it was added to. Nothing otherwise. */
export function MessageFoodDraft({ message }: { message: CoachMessageDto }) {
  if (message.food_log) {
    return (
      <li className={styles.slot}>
        <LoggedFoodNote logged={message.food_log} />
      </li>
    );
  }
  if (!message.food_draft) return null;
  return (
    <li className={styles.slot}>
      <FoodDraftCard
        messageId={message.id}
        reportedAt={message.created_at}
        draft={message.food_draft}
      />
    </li>
  );
}
