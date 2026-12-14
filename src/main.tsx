import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../design-system/tokens/tokens.css';
import '../design-system/tokens/winter.css';
import '../design-system/tokens/base.css';
import { applyTheme } from '../design-system/tokens/tokens';
import { App } from './App';

// Set before the first render so there is no unthemed flash.
applyTheme();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
