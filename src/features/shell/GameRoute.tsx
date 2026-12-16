import { Component, lazy, type ReactNode, Suspense, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { Button } from '../../components/Button';
import { games } from '../registry';
import { LoadingView } from './LoadGate';
import { MessageScreen, messageStyles } from './MessageScreen';

const HomeLink = () => (
  <Link to="/" className={messageStyles.button}>
    <span aria-hidden="true">🏠</span> Home
  </Link>
);

export function GameRoute() {
  const { id } = useParams();
  const game = games.find((g) => g.id === id);
  // `lazy` remembers a failure for ever, so every attempt gets a new one.
  const [attempt, setAttempt] = useState(0);
  const load = game?.load;
  const Game = useMemo(() => load && lazy(load), [load, attempt]);

  if (!Game) {
    return (
      <MessageScreen emoji="🎁" title="Coming soon">
        <HomeLink />
      </MessageScreen>
    );
  }

  return (
    <GameBoundary key={`${id}-${attempt}`} onRetry={() => setAttempt((n) => n + 1)}>
      <Suspense fallback={<LoadingView />}>
        <Game />
      </Suspense>
    </GameBoundary>
  );
}

/** A game that can't be loaded (no internet) or breaks: she can try again or go home. */
class GameBoundary extends Component<{ onRetry: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error) {
    console.error(error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    const offline = navigator.onLine === false;
    return (
      <MessageScreen emoji={offline ? '📡' : '🤔'} title={offline ? 'No internet' : 'Something went wrong'}>
        <Button variant="game" icon="🔄" onClick={this.props.onRetry}>
          Try again
        </Button>
        <HomeLink />
      </MessageScreen>
    );
  }
}
