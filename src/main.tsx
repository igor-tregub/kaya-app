import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import '../design-system/tokens/tokens.css';
import '../design-system/tokens/winter.css';
import '../design-system/tokens/base.css';
import { applyTheme } from '../design-system/tokens/tokens';
import { App } from './App';
import { createUpdates } from './pwa/updates';

// Set before the first render so there is no unthemed flash.
applyTheme();

const updates = createUpdates({ register: registerSW });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App updates={updates} />
  </StrictMode>,
);
