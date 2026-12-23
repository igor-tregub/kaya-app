import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import type { AppState } from '../../../shared/types';
import { Celebration } from '../../components/Celebration';
import { prepareToSpeak } from '../../lib/speech';
import { usePageHidden } from '../../lib/usePageHidden';
import { BulbIcon } from '../quiz/BulbIcon';
import { DueQuiz } from '../quiz/DueQuiz';
import { useQuizGate } from '../quiz/QuizProvider';
import { usePendingSave } from '../record/PendingSaveProvider';
import { RecordActivitySheet } from '../record/RecordActivitySheet';
import { AddActivityPlank } from './AddActivityPlank';
import { FrostCard } from './FrostCard';
import { GoalSign } from './GoalSign';
import { HomeScene } from './HomeScene';
import styles from './HomeScreen.module.css';
import { RoundButton } from './RoundButton';
import { Snowfall } from './Snowfall';
import { useOverlayEdges } from './useOverlayEdges';

const nothingYet = () => {};

export interface HomeScreenProps {
  state: AppState;
  /** Opens father mode. */
  onDad?: () => void;
  /** The PinPad is open over this screen. */
  dadAsking?: boolean;
}

/** The main screen, or the quiz in its place while one is due. An open record sheet and the celebration come first. */
export function HomeScreen({ state, onDad = nothingYet, dadAsking = false }: HomeScreenProps) {
  const [adding, setAdding] = useState(false);
  const { sheetRequested } = usePendingSave();
  useEffect(() => {
    if (sheetRequested) setAdding(true);
  }, [sheetRequested]);

  const { due, round, showing, goalReached, celebrated } = useQuizGate();
  const quizNow = due !== null && !adding && (showing || !goalReached);
  const balance = usePointsArriving(state.balance, !adding && !quizNow && !goalReached);
  if (quizNow) return <DueQuiz key={`${due}-${round}`} character={state.character} paused={dadAsking} onDad={onDad} />;

  return (
    <>
      <HomeView state={state} balance={balance} onDad={onDad} onAdd={() => setAdding(true)} />
      <RecordActivitySheet
        open={adding}
        activityTypes={state.activityTypes}
        balance={state.balance}
        onClose={() => setAdding(false)}
        onSaved={() => setAdding(false)}
      />
      <Celebration open={goalReached && !adding} title="Goal reached!" name={state.goal?.name} emoji="🎁" onClose={celebrated} />
    </>
  );
}

/** She sees the old number first; then the points of her activity go up before her eyes. */
const POINTS_GO_UP_MS = 600;

/** The points to show on the sign. Those of a new activity wait until she is at home and `free`, after the quiz. */
function usePointsArriving(balance: number, free: boolean): number {
  const { pointsBefore, pointsSeen } = useQuizGate();
  const waiting = pointsBefore !== null;
  useEffect(() => {
    if (!waiting || !free) return;
    const timer = setTimeout(pointsSeen, POINTS_GO_UP_MS);
    return () => clearTimeout(timer);
  }, [waiting, free, pointsSeen]);
  // Dad may have given the present meanwhile: never more than she has.
  return waiting ? Math.min(pointsBefore, balance) : balance;
}

/** The illustrated scene with the goal, recent activities and big buttons over it. */
function HomeView({ state, balance, onDad, onAdd }: { state: AppState; balance: number; onDad: () => void; onAdd: () => void }) {
  const navigate = useNavigate();
  const hidden = usePageHidden();
  const signRef = useRef<HTMLDivElement>(null);
  const addRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const overlays = useOverlayEdges(signRef, addRef, cardRef);
  const dressUp = () => void navigate('/game/character');
  const decorateTree = () => void navigate('/game/tree');
  const { startOwn } = useQuizGate();
  // The first question is spoken after the quiz has loaded, outside this tap: Safari needs a word in the tap itself.
  const learnEnglish = () => {
    prepareToSpeak();
    startOwn();
  };

  return (
    <main className={`${styles.home} ${hidden ? styles.paused : ''}`}>
      <HomeScene state={state} overlays={overlays} onDollTap={dressUp} onTreeTap={decorateTree} />
      <Snowfall />
      <div className={styles.overlay}>
        <div ref={signRef} className={styles.sign}>
          <GoalSign balance={balance} goal={state.goal} />
        </div>
        <div ref={addRef} className={styles.add}>
          <AddActivityPlank onClick={onAdd} />
        </div>
        <div ref={cardRef} className={styles.card}>
          <FrostCard activities={state.recent} />
        </div>
        <div className={styles.dad}>
          <RoundButton variant="dad" emoji="👨" label="Dad" onClick={onDad} />
        </div>
        <nav className={styles.menu} aria-label="Games">
          <RoundButton variant="menu" emoji="👗" label="Dress up" onClick={dressUp} />
          <RoundButton variant="menu" emoji="🎄" label="Tree" onClick={decorateTree} />
          <RoundButton variant="menu" emoji={<BulbIcon />} label="English" onClick={learnEnglish} />
        </nav>
      </div>
    </main>
  );
}
