import { QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { BrowserRouter } from 'react-router';
import { applyTheme } from '../design-system/tokens/tokens';
import { FatherProvider } from './features/father/FatherProvider';
import { GameRestorer } from './features/games/GameRestorer';
import { QuizProvider } from './features/quiz/QuizProvider';
import { PendingSaveProvider } from './features/record/PendingSaveProvider';
import { SignInScreen } from './features/signin/SignInScreen';
import { getSignInRequired, subscribeSignInRequired } from './lib/api';
import { createQueryClient } from './lib/queryClient';
import { ToastProvider } from './components/Toast';
import { OutboxProvider } from './outbox/OutboxProvider';
import { AppRoutes } from './routes';
import { ErrorBoundary, loadHome } from './features/shell/ErrorBoundary';
import { AppUpdater } from './pwa/AppUpdater';
import type { Updates } from './pwa/updates';
import { keepLastState } from './state/lastState';
import { StateRefresher } from './state/StateRefresher';

/** It starts with home as last seen, so the app also opens without internet. */
function createClient() {
  const client = createQueryClient();
  keepLastState(client);
  return client;
}

function AppContent({ updates }: { updates?: Updates }) {
  const [client] = useState(createClient);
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
        <GameRestorer />
        <OutboxProvider>
          <PendingSaveProvider>
            <QuizProvider>
              <BrowserRouter>
                <FatherProvider>
                  {updates && <AppUpdater updates={updates} />}
                  <AppRoutes />
                </FatherProvider>
              </BrowserRouter>
            </QuizProvider>
          </PendingSaveProvider>
        </OutboxProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}

/** The error boundary is outside every provider, so it works even when one of them is what failed. */
export function App({ updates }: { updates?: Updates }) {
  const startAgain = () => {
    // A new version that waits may be the one that mends it.
    updates?.start();
    loadHome();
  };
  return (
    <ErrorBoundary reload={startAgain}>
      <AppContent updates={updates} />
    </ErrorBoundary>
  );
}
