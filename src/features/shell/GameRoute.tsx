import { Suspense } from 'react';
import { Link, useParams } from 'react-router';
import { games } from '../registry';
import styles from './LoadGate.module.css';
import { MessageScreen, messageStyles } from './MessageScreen';

export function GameRoute() {
  const { id } = useParams();
  const game = games.find((g) => g.id === id);

  if (!game) {
    return (
      <MessageScreen emoji="🎁" title="Coming soon">
        <Link to="/" className={messageStyles.button}>
          <span aria-hidden="true">🏠</span> Home
        </Link>
      </MessageScreen>
    );
  }

  return (
    <Suspense fallback={<div className={styles.skeleton} role="status" aria-label="Loading" />}>
      <game.Editor />
    </Suspense>
  );
}
