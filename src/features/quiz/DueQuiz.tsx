import { Component, lazy, type ReactNode, Suspense, useEffect, useState } from 'react';
import type { Character } from '../../../shared/types';
import { QUIZ_TARGET_AFTER_SAVE, QUIZ_TARGET_DAILY, QUIZ_TARGET_OWN } from '../registry';
import { LoadingView } from '../shell/LoadGate';
import { useQuizGate } from './QuizProvider';

const LOAD_TIMEOUT_MS = 15_000;

/** Loaded on demand, so the word list stays out of the first download. Very slow counts as failed. */
const loadQuizScreen = () =>
  lazy(() =>
    Promise.race([
      import('./QuizScreen'),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('The quiz took too long to load')), LOAD_TIMEOUT_MS)),
    ]),
  );
/** `lazy` remembers a failure for ever, so after one it is replaced and the next quiz loads again. */
let currentQuizScreen = loadQuizScreen();

/** The quiz that is due now. Whatever goes wrong in it, Kaya gets her home screen. */
export function DueQuiz({ character, paused, onDad }: { character: Character; paused: boolean; onDad: () => void }) {
  const [QuizScreen] = useState(() => currentQuizScreen);
  const { due, lit, straight, setLit, finish, fail, setShowing, setStraight } = useQuizGate();
  // For this quiz only: when it comes back after Dad mode, "Start" is there.
  const [autoStart] = useState(straight);
  useEffect(() => {
    setShowing(true);
    setStraight(false);
    return () => setShowing(false);
  }, [setShowing, setStraight]);

  const failed = () => {
    currentQuizScreen = loadQuizScreen();
    fail();
  };

  return (
    <QuizBoundary onFail={failed}>
      <Suspense fallback={<LoadingView />}>
        <QuizScreen
          target={due === 'daily' ? QUIZ_TARGET_DAILY : due === 'own' ? QUIZ_TARGET_OWN : QUIZ_TARGET_AFTER_SAVE}
          startLit={lit}
          character={character}
          paused={paused}
          autoStart={autoStart}
          onLit={setLit}
          onDone={finish}
          onDad={onDad}
        />
      </Suspense>
    </QuizBoundary>
  );
}

class QuizBoundary extends Component<{ onFail: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error) {
    console.error(error);
    this.props.onFail();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}
