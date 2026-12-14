import type { ReactNode } from 'react';
import type { AppState } from '../../../shared/types';
import { OfflineError } from '../../lib/api';
import { useAppState } from '../../state/useAppState';
import styles from './LoadGate.module.css';
import { MessageScreen, messageStyles } from './MessageScreen';

/** Never a blank screen: skeleton while loading, a calm message with "Try again" when the first load fails. */
export function LoadGate({ children }: { children: (state: AppState) => ReactNode }) {
  const { data, error, refetch, isFetching } = useAppState();

  if (data) return <>{children(data)}</>;

  if (error) {
    const offline = error instanceof OfflineError;
    return (
      <MessageScreen emoji={offline ? '📡' : '🤔'} title={offline ? 'No internet' : 'Something went wrong'}>
        <button type="button" className={messageStyles.button} disabled={isFetching} onClick={() => void refetch()}>
          <span aria-hidden="true">🔄</span> Try again
        </button>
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
