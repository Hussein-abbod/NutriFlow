import { forwardRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '@/components/Icon/Icon';
import { TextField, type TextFieldProps } from '@/components/TextField/TextField';
import styles from './PasswordField.module.css';

export type PasswordFieldProps = Omit<TextFieldProps, 'type' | 'endAdornment'>;

/** Password input with the Flutter visibility toggle (visibility_off_outlined / visibility_outlined). */
export const PasswordField = forwardRef<HTMLInputElement, PasswordFieldProps>(
  function PasswordField({ icon = 'lockOutline', label, ...props }, ref) {
    const { t } = useTranslation();
    const [visible, setVisible] = useState(false);
    return (
      <TextField
        ref={ref}
        label={label}
        icon={icon}
        type={visible ? 'text' : 'password'}
        endAdornment={
          <button
            type="button"
            className={styles.toggle}
            onClick={() => setVisible((current) => !current)}
            aria-label={t(visible ? 'a11y.hideValue' : 'a11y.showValue', {
              label: label.toLowerCase(),
            })}
            aria-pressed={visible}
          >
            <Icon name={visible ? 'visibilityOutlined' : 'visibilityOffOutlined'} />
          </button>
        }
        {...props}
      />
    );
  },
);
