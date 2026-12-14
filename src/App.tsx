import { useEffect } from 'react';
import { applyTheme } from '../design-system/tokens/tokens';

export function App() {
  // Guarantee the theme even when App is rendered without main.tsx.
  useEffect(() => applyTheme('winter'), []);

  return (
    <main>
      <h1>Kaya</h1>
    </main>
  );
}
