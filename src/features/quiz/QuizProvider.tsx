import { useQueryClient } from '@tanstack/react-query';
import { createContext, type ReactNode, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { isGoalReady } from '../../../shared/balance';
import { toIsoDate } from '../../../shared/dates';
import { useToday } from '../../lib/useNow';
import { useAppState } from '../../state/useAppState';
import { completeDaily } from '../../state/useQuiz';
import { usePendingSave } from '../record/PendingSaveProvider';
import { createDailyQuizStore } from './dailyQuizStore';

/** After a save: time to see "Saved!" and the points before anything else comes. */
const AFTER_SAVE_MS = 1200;

export interface QuizGate {
  /** The quiz Kaya has to do now. Only the home screen shows it. */
  due: 'daily' | 'bonus' | null;
  /** Bulbs already lit in the due quiz. */
  lit: number;
  /** A quiz is on the screen: nothing but the record sheet or Dad interrupts it. */
  showing: boolean;
  setShowing(showing: boolean): void;
  /** True for a moment after a save: hold back the celebration and the quiz. */
  holding: boolean;
  /** The last save reached the goal, and she hasn't seen the celebration yet. */
  goalReached: boolean;
  celebrated(): void;
  /** Call after every save, also of a tree or a character: it earns a bonus quiz. */
  afterSave(): void;
  setLit(lit: number): void;
  /** Both end the due quiz; the daily one for the whole day. */
  finish(): void;
  skip(): void;
  /** The quiz can't be shown. It stays away until the app is opened again, and nothing counts as done. */
  fail(): void;
}

const QuizContext = createContext<QuizGate | null>(null);

/** Decides when a quiz is due. Mounted above the router, so no screen change can lose one. */
export function QuizProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  const { data: state } = useAppState();
  const { store: saves } = usePendingSave();
  const today = useToday();

  const [daily] = useState(() =>
    createDailyQuizStore({ complete: completeDaily, today: () => toIsoDate(new Date()) }),
  );
  useSyncExternalStore(daily.subscribe, daily.getEntry);

  useEffect(() => {
    daily.resend();
    window.addEventListener('online', daily.resend);
    return () => window.removeEventListener('online', daily.resend);
  }, [daily]);

  const [bonus, setBonus] = useState<{ lit: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const [goalReached, setGoalReached] = useState(false);
  const [holding, setHolding] = useState(false);
  const [showing, setShowing] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  let due: QuizGate['due'] = null;
  if (!failed) {
    if (state?.needsDailyQuiz && !daily.isDone(today)) due = 'daily';
    else if (bonus) due = 'bonus';
  }

  // The actions stay the same for as long as the app runs, and read what is true when they are called.
  const latest = useRef({ due, goal: state?.goal ?? null });
  latest.current = { due, goal: state?.goal ?? null };

  const actions = useMemo(() => {
    const end = () => {
      if (latest.current.due === 'daily') daily.finish();
      setBonus(null);
      // The words mastered in the Dad menu have changed.
      void client.invalidateQueries({ queryKey: ['state'] });
    };
    return {
      setShowing,
      celebrated: () => setGoalReached(false),
      afterSave() {
        setHolding(true);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setHolding(false), AFTER_SAVE_MS);
        // The daily quiz replaces the bonus, and several saves before a bonus quiz give one.
        if (latest.current.due === null) setBonus({ lit: 0 });
      },
      setLit(lit: number) {
        if (latest.current.due === 'daily') daily.setLit(lit);
        else setBonus((before) => before && { lit });
      },
      finish: end,
      skip: end,
      fail: () => setFailed(true),
    };
  }, [client, daily]);

  useEffect(
    () =>
      saves.subscribeSaved((activity, balanceBefore) => {
        const { goal } = latest.current;
        if (!isGoalReady(balanceBefore, goal) && isGoalReady(balanceBefore + activity.points, goal)) setGoalReached(true);
        actions.afterSave();
      }),
    [saves, actions],
  );

  const lit = due === 'daily' ? daily.lit(today) : (bonus?.lit ?? 0);
  const gate = useMemo<QuizGate>(
    () => ({ due, lit, showing, holding, goalReached, ...actions }),
    [due, lit, showing, holding, goalReached, actions],
  );
  return <QuizContext.Provider value={gate}>{children}</QuizContext.Provider>;
}

export function useQuizGate(): QuizGate {
  const gate = useContext(QuizContext);
  if (!gate) throw new Error('useQuizGate must be used inside <QuizProvider>');
  return gate;
}
