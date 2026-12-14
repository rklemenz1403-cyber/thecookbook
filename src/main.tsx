import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import { ToastProvider } from './components';
import { ensureSeeded } from './db';
// Style Guide (src/styleguide, aktualisieren mit `npm run styleguide`), danach die Kochbuch-Styles
import './styleguide/dist/fonts.css';
import './styleguide/dist/tokens.css';
import './styleguide/dist/typography.css';
import './styleguide/dist/layout.css';
import './styleguide/dist/komponenten.css';
import './styleguide/dist/icons.css';
import './styleguide/dist/elemente.css';
import './styles.css';

registerSW({ immediate: true });

ensureSeeded().finally(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <ToastProvider>
        <App />
      </ToastProvider>
    </StrictMode>,
  );
});
