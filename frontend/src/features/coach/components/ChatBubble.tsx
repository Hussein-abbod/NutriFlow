import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils/cn';
import type { CoachMessageDto } from '@/types/api';
import { formatCoachText } from '../utils/formatCoachText';
import { CoachAvatar } from './CoachAvatar';
import styles from './ChatBubble.module.css';

/**
 * coach_ai_tab.dart `_ChatBubble`: slides in from its own side, avatar on the outside. The text
 * lines up by its own language (`dir="auto"`), whatever the app's language is.
 */
export function ChatBubble({ message }: { message: CoachMessageDto }) {
  const { t } = useTranslation('coach');
  const isUser = message.role === 'user';
  return (
    <li className={cn(styles.row, isUser ? styles.user : styles.coach)}>
      {!isUser && <CoachAvatar kind="coach" />}
      <div className={styles.bubble}>
        <span className="visually-hidden">{`${t(isUser ? 'speaker.user' : 'speaker.coach')} `}</span>
        <p dir="auto">{isUser ? message.content : formatCoachText(message.content)}</p>
      </div>
      {isUser && <CoachAvatar kind="user" />}
    </li>
  );
}
