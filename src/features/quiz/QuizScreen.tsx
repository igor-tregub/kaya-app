import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { applyAnswer, type Question, revealFor } from '../../../shared/quiz';
import type { Character } from '../../../shared/types';
import { Confetti } from '../../components/Confetti';
import { speak, stopSpeaking } from '../../lib/speech';
import { useOptionalOutbox } from '../../outbox/outboxContext';
import { sendAnswer } from '../../state/useQuiz';
import { SceneBackdrop } from '../home/HomeScene';
import { RoundButton } from '../home/RoundButton';
import { type DollPose, SceneDoll } from '../home/SceneDoll';
import { LightString } from './LightString';
import { QuizCard, type QuizCardState } from './QuizCard';
import styles from './QuizScreen.module.css';
import { QuizSign } from './QuizSign';
import { useQuizPictures } from './useQuizPictures';

/** Time to see the word on the card after a right answer. */
const NEXT_AFTER_MS = 1500;

export interface QuizScreenProps {
  /** Right answers needed. */
  target: number;
  /** Bulbs already lit, when the quiz was interrupted before. */
  startLit?: number;
  character: Character;
  /** Holds back the next question, while Dad enters his PIN. */
  paused?: boolean;
  /** The first question comes by itself: she has just tapped Save. */
  autoStart?: boolean;
  /** After each right answer, with the number of bulbs now lit. */
  onLit: (lit: number) => void;
  /** "Continue", after the last right answer. */
  onDone: () => void;
  onDad: () => void;
}

/**
 * The English quiz (design-system 4.10, 4.11, 5.3). It has no way out for Kaya but finishing it: that is
 * the rule. Throws when there is nothing to ask; whoever shows it falls back to the home screen.
 */
export default function QuizScreen({ target, startLit = 0, character, paused = false, autoStart = false, onLit, onDone, onDad }: QuizScreenProps) {
  const signId = useId();
  const { status, nextQuestion, progress } = useQuizPictures();
  const outbox = useOptionalOutbox();
  const [phase, setPhase] = useState<'start' | 'question' | 'finished'>(startLit >= target ? 'finished' : 'start');
  const [lit, setLit] = useState(Math.min(startLit, target));
  const [question, setQuestion] = useState<Question | null>(null);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const asked = useRef<string[]>([]);

  // Nothing is said about a screen she has left.
  useEffect(() => () => stopSpeaking(), []);

  if (status === 'failed' && phase === 'start') throw new Error('No quiz pictures could be loaded');

  const answered = pickedId !== null;
  const right = question !== null && pickedId === question.answer.id;

  function ask() {
    const next = nextQuestion(asked.current);
    asked.current.push(next.answer.id);
    setQuestion(next);
    setPickedId(null);
    setPhase('question');
    speak(next.prompt);
  }

  const starting = autoStart && phase === 'start' && status === 'ready' && !paused;
  useLayoutEffect(() => {
    if (starting && asked.current.length === 0) ask();
  }, [starting]);

  function finish() {
    setPhase('finished');
    speak('Great job!');
  }

  function pick(id: string) {
    if (!question || answered) return;
    const { answer } = question;
    const correct = id === answer.id;
    setPickedId(id);
    progress.set(answer.id, applyAnswer(progress.get(answer.id), answer.id, correct, Date.now()));
    sendAnswer(outbox, answer.id, correct);
    if (!correct) return speak(revealFor(answer));
    const nowLit = lit + 1;
    setLit(nowLit);
    onLit(nowLit);
  }

  // After a right answer the quiz goes on by itself.
  const goOn = useRef(() => {});
  goOn.current = lit >= target ? finish : ask;
  const advancing = phase === 'question' && right && !paused;
  useEffect(() => {
    if (!advancing) return;
    const timer = setTimeout(() => goOn.current(), NEXT_AFTER_MS);
    return () => clearTimeout(timer);
  }, [advancing]);

  function cardState(id: string): QuizCardState {
    if (!answered) return 'idle';
    if (id === question?.answer.id) return right ? 'correct' : 'revealed';
    return id === pickedId ? 'wrong' : 'dimmed';
  }

  let sign = 'Word time!';
  if (phase === 'finished') sign = 'Great job!';
  else if (question) sign = answered && !right ? revealFor(question.answer) : question.prompt;

  let pose: DollPose = 'idle';
  if (phase === 'finished' || right) pose = 'hop';
  else if (answered) pose = 'tilt';

  return (
    <main className={`${styles.quiz} ${styles[phase]}`}>
      <div className={styles.backdrop} aria-hidden="true">
        <SceneBackdrop />
      </div>
      <div className={styles.wash} />

      <div className={styles.layout}>
        <div className={styles.sign}>
          <QuizSign id={signId} text={sign} onSay={phase === 'question' ? () => speak(sign) : undefined} />
        </div>
        <div className={styles.dad}>
          <RoundButton variant="dad" emoji="👨" label="Dad" onClick={onDad} />
        </div>
        <div className={styles.lights}>
          <LightString target={target} lit={lit} twinkling={phase === 'finished'} />
        </div>
        <div className={styles.doll} aria-hidden="true">
          <svg viewBox="0 0 400 800">
            <SceneDoll character={character} pose={pose} />
          </svg>
        </div>
        {phase === 'question' && question && (
          <div className={styles.cards} role="group" aria-labelledby={signId}>
            {question.options.map((word) => (
              <QuizCard
                key={`${asked.current.length}-${word.id}`}
                word={word}
                state={cardState(word.id)}
                answered={answered}
                onPick={() => pick(word.id)}
              />
            ))}
          </div>
        )}
        {phase === 'start' && autoStart && (
          <span className={`${styles.soon} ${styles.waiting}`} aria-hidden="true">
            ❄️
          </span>
        )}
        {phase === 'start' && !autoStart && <GoButton label="Start" loading={status !== 'ready'} onClick={ask} />}
        {phase === 'question' && answered && !right && <GoButton label="Next" onClick={ask} />}
        {phase === 'finished' && <GoButton label="Continue" onClick={onDone} />}
      </div>

      {phase === 'finished' && <Confetti pieces={60} snow />}
    </main>
  );
}

function GoButton({ label, loading = false, onClick }: { label: string; loading?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      className={styles.go}
      aria-busy={loading || undefined}
      aria-disabled={loading || undefined}
      onClick={loading ? undefined : onClick}
    >
      {label}{' '}
      <span className={loading ? styles.waiting : undefined} aria-hidden="true">
        {loading ? '❄️' : '▶'}
      </span>
    </button>
  );
}
