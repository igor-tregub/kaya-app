import { Suspense } from 'react';
import { Link, useParams } from 'react-router';
import { games } from '../registry';
import { LoadingView } from './LoadGate';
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
    <Suspense fallback={<LoadingView />}>
      <game.Editor />
    </Suspense>
  );
}
