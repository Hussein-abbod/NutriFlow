import { useTranslation } from 'react-i18next';
import { Button, Dialog } from '@/components';

export interface ClearChatDialogProps {
  open: boolean;
  clearing: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

/** Confirmation before "New Chat" deletes the conversation (Flutter cleared without asking). */
export function ClearChatDialog({ open, clearing, onCancel, onConfirm }: ClearChatDialogProps) {
  const { t } = useTranslation(['coach', 'common']);
  return (
    <Dialog
      open={open}
      onClose={clearing ? () => undefined : onCancel}
      title={t('clear.title')}
      actions={
        <>
          <Button variant="text" onClick={onCancel} disabled={clearing}>
            {t('common:actions.cancel')}
          </Button>
          <Button
            variant="text"
            loading={clearing}
            loadingLabel={t('clear.loading')}
            onClick={onConfirm}
          >
            {t('clear.confirm')}
          </Button>
        </>
      }
    >
      {t('clear.message')}
    </Dialog>
  );
}
