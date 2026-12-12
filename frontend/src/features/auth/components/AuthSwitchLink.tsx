import { Link } from 'react-router';
import styles from './AuthSwitchLink.module.css';

export interface AuthSwitchLinkProps {
  prompt: string;
  action: string;
  to: string;
}

/** "Don't have an account? Sign Up" under the auth forms, on the white sheet. */
export function AuthSwitchLink({ prompt, action, to }: AuthSwitchLinkProps) {
  return (
    <Link to={to} className={styles.link}>
      {prompt} <span className={styles.action}>{action}</span>
    </Link>
  );
}
