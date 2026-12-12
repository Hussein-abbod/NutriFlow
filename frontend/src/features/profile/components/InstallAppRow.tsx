import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, showSnackbar } from '@/components';
import { needsManualInstall, promptInstall, usePwaStore } from '@/lib/platform/pwa';
import { SettingRow } from './SettingRow';

/**
 * Install NutriFlow on the home screen: the browser's own dialog where it offers one
 * (Chrome, Edge, Android), instructions on iPhone / iPad, nothing once installed.
 */
export function InstallAppRow() {
  const { t } = useTranslation('profile');
  const canPrompt = usePwaStore((state) => state.installPrompt !== null);
  const [manual] = useState(needsManualInstall);
  if (!canPrompt && !manual) return null;

  const install = async () => {
    if (await promptInstall()) showSnackbar(t('settings.install.installed'));
  };

  return (
    <SettingRow
      icon="fileDownload"
      label={t('settings.install.label')}
      description={canPrompt ? t('settings.install.description') : t('settings.install.manual')}
    >
      {canPrompt && (
        <Button variant="outlined" onClick={() => void install()}>
          {t('settings.install.action')}
        </Button>
      )}
    </SettingRow>
  );
}
