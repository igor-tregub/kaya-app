import { QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { BrowserRouter } from 'react-router';
import { applyTheme } from '../design-system/tokens/tokens';
import { FatherProvider } from './features/father/FatherProvider';
import { PendingSaveProvider } from './features/record/PendingSaveProvider';
import { SignInScreen } from './features/signin/SignInScreen';
import { getSignInRequired, subscribeSignInRequired } from './lib/api';
import { createQueryClient } from './lib/queryClient';
import { ToastProvider } from './components/Toast';
import { AppRoutes } from './routes';
import { StateRefresher } from './state/StateRefresher';

export function App() {
  const [client] = useState(createQueryClient);
  const signInRequired = useSyncExternalStore(subscribeSignInRequired, getSignInRequired);

  // Guarantee the theme even when App is rendered without main.tsx.
  useEffect(() => {
    applyTheme('winter');
  }, []);

  if (signInRequired) return <SignInScreen />;

  return (
    <QueryClientProvider client={client}>
      <ToastProvider>
        <StateRefresher />
        <PendingSaveProvider>
          <BrowserRouter>
            <FatherProvider>
              <AppRoutes />
            </FatherProvider>
          </BrowserRouter>
        </PendingSaveProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}
