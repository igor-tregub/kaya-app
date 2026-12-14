import { useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import type { AppState } from '../../../shared/types';
import { usePageHidden } from '../../lib/usePageHidden';
import { useToast } from '../../components/toast-context';
import { RecordActivitySheet } from '../record/RecordActivitySheet';
import { useRecordDraft } from '../record/useRecordDraft';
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
  /** Task 12 opens father mode here. */
  onDad?: () => void;
}

/** The main screen: the illustrated scene with the goal, recent activities and big buttons over it. */
export function HomeScreen({ state, onDad = nothingYet }: HomeScreenProps) {
  const navigate = useNavigate();
  const hidden = usePageHidden();
  const signRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const overlays = useOverlayEdges(signRef, cardRef);
  const toast = useToast();
  const [adding, setAdding] = useState(false);
  const draft = useRecordDraft();
  // Closing with an unanswered save behind it must not lose it: say so, and offer the way back.
  const closeSheet = () => {
    setAdding(false);
    if (draft.current) toast.attention('Not saved yet.', { label: 'Try again 🔄', onClick: () => setAdding(true) });
    else toast.dismiss();
  };
  const dressUp = () => void navigate('/game/character');
  const decorateTree = () => void navigate('/game/tree');

  return (
    <main className={`${styles.home} ${hidden ? styles.paused : ''}`}>
      <HomeScene state={state} overlays={overlays} onDollTap={dressUp} onTreeTap={decorateTree} />
      <Snowfall />
      <div className={styles.overlay}>
        <div ref={signRef} className={styles.sign}>
          <GoalSign balance={state.balance} goal={state.goal} />
        </div>
        <div ref={cardRef} className={styles.card}>
          <FrostCard activities={state.recent} />
        </div>
        <div className={styles.dad}>
          <RoundButton variant="dad" emoji="👨" label="Dad" onClick={onDad} />
        </div>
        <div className={styles.bottom}>
          <nav className={styles.menu} aria-label="Games">
            <RoundButton variant="menu" emoji="👗" label="Dress up" onClick={dressUp} />
            <RoundButton variant="menu" emoji="🎄" label="Tree" onClick={decorateTree} />
          </nav>
          <RoundButton variant="primary" emoji="+" label="Add activity" onClick={() => setAdding(true)} />
        </div>
      </div>
      <RecordActivitySheet
        open={adding}
        activityTypes={state.activityTypes}
        balance={state.balance}
        draft={draft}
        onClose={closeSheet}
        // Task 16 starts the bonus quiz here.
        onSaved={() => setAdding(false)}
      />
    </main>
  );
}
