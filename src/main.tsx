import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { STRINGS } from '@/data/strings';
import { LOCALE } from '@/i18n/locale';
import './index.css';

document.documentElement.lang = LOCALE;
document.title = STRINGS.app.title;
document
  .querySelector('meta[name="description"]')
  ?.setAttribute('content', `${STRINGS.app.title} — ${STRINGS.app.tagline}`);

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Elemento #root ausente em index.html');
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
