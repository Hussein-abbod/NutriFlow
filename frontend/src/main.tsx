import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from '@/app/App';
import { initLanguage } from '@/lib/i18n';
import { initPwa } from '@/lib/platform/pwa';
import { initTheme } from '@/lib/theme';
import '@/styles/global.css';

initLanguage();
initTheme();
initPwa();

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Root element #root not found');

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
