import type { ReactNode } from 'react';
import type { AppState } from '../../../shared/types';
import { Button } from '../../components/Button';
import { OfflineError } from '../../lib/api';
import { useAppState } from '../../state/useAppState';
import styles from './LoadGate.module.css';
import { MessageScreen } from './MessageScreen';

/** Never a blank screen: skeleton while loading, a calm message with "Try again" when the first load fails. */
export function LoadGate({ children }: { children: (state: AppState) => ReactNode }) {
  const { data, error, refetch, isFetching } = useAppState();

  if (data) return <>{children(data)}</>;

  if (error) {
    const offline = error instanceof OfflineError;
    return (
      <MessageScreen emoji={offline ? '📡' : '🤔'} title={offline ? 'No internet' : 'Something went wrong'}>
        <Button icon="🔄" loading={isFetching} onClick={() => void refetch()}>
          Try again
        </Button>
      </MessageScreen>
    );
  }

  return <LoadingView />;
}

export function LoadingView() {
  return (
    <div className={styles.skeleton} role="status" aria-label="Loading">
      <div className={styles.tile} />
      <div className={styles.tile} />
      <div className={styles.tile} />
    </div>
  );
}
