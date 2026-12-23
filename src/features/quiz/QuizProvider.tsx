import { useQueryClient } from '@tanstack/react-query';
import { createContext, type ReactNode, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { isGoalReady } from '../../../shared/balance';
import { toIsoDate } from '../../../shared/dates';
import { useToday } from '../../lib/useNow';
import { useAppState } from '../../state/useAppState';
import type { GoalDto } from '../../../shared/types';
import { completeDaily } from '../../state/useQuiz';
import { usePendingSave } from '../record/PendingSaveProvider';
import { type BonusQuiz, readBonus, writeBonus } from './bonusQuizStorage';
import { createDailyQuizStore } from './dailyQuizStore';
import { type OwnQuiz, readOwn, writeOwn } from './ownQuizStorage';

export interface QuizGate {
  /** The quiz Kaya has to do now. Only the home screen shows it. */
  due: 'daily' | 'own' | 'bonus' | null;
  /** Bulbs already lit in the due quiz. */
  lit: number;
  /** Goes up with every quiz that ends, so that the next one starts afresh. */
  round: number;
  /** A quiz is on the screen: nothing but the record sheet or Dad interrupts it. */
  showing: boolean;
  setShowing(showing: boolean): void;
  /** She has just saved: the next quiz asks at once, without "Start". Not after Dad mode or a fresh start of the app. */
  straight: boolean;
  setStraight(straight: boolean): void;
  /** The last save reached the goal, and she hasn't seen the celebration yet. */
  goalReached: boolean;
  celebrated(): void;
  /** Her points before the activities whose points she hasn't seen go up at home yet. */
  pointsBefore: number | null;
  pointsSeen(): void;
  /** Call after every save, also of a tree or a character: it earns a bonus quiz. */
  afterSave(): void;
  /** She tapped the English button: her own lesson, asked at once. One that waits keeps its bulbs. */
  startOwn(): void;
  setLit(lit: number): void;
  /** Both end the due quiz; the daily one for the whole day. Ending her own lesson leaves a bonus round in place. */
  finish(): void;
  skip(): void;
  /** The quiz can't be shown now. Tried again when the internet returns, after a save and the next day; nothing counts as done. */
  fail(): void;
}

const QuizContext = createContext<QuizGate | null>(null);

const sameGoal = (a: GoalDto, b: GoalDto | null) => a.name === b?.name && a.cost === b.cost;

/** Decides when a quiz is due. Mounted above the router, so no screen change can lose one. */
export function QuizProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  const { data: state, dataUpdatedAt, isFetchedAfterMount, failureCount, isError } = useAppState();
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

  const [bonus, setBonus] = useState<BonusQuiz | null>(readBonus);
  useEffect(() => writeBonus(bonus), [bonus]);
  const [own, setOwn] = useState<OwnQuiz | null>(readOwn);
  useEffect(() => writeOwn(own), [own]);
  const [round, setRound] = useState(0);
  const [failedOn, setFailedOn] = useState<string | null>(null);
  useEffect(() => {
    const tryAgain = () => setFailedOn(null);
    window.addEventListener('online', tryAgain);
    return () => window.removeEventListener('online', tryAgain);
  }, []);

  // The goal a save has just reached. Once Dad has given the present or changed the goal, there is nothing to celebrate.
  const [reached, setReached] = useState<GoalDto | null>(null);
  if (reached && state && !sameGoal(reached, state.goal)) setReached(null);
  const goalReached = reached !== null;

  const [straight, setStraight] = useState(false);
  const [showing, setShowing] = useState(false);
  const [pointsBefore, setPointsBefore] = useState<number | null>(null);

  // The remembered state may be out of date (the quiz was done on another device), so the server is asked first. If it
  // can't be reached and the state is from another day, a new daily quiz is due, whatever that state says.
  const failed = isError || failureCount > 0;
  const fromBefore = toIsoDate(new Date(dataUpdatedAt)) < today;
  const needsDaily = state !== undefined && (isFetchedAfterMount || failed) && (state.needsDailyQuiz || (fromBefore && failed));

  let due: QuizGate['due'] = null;
  if (failedOn !== today) {
    if (needsDaily && !daily.isDone(today)) due = 'daily';
    else if (own) due = 'own';
    else if (bonus) due = 'bonus';
  }

  // The actions stay the same for as long as the app runs, and read what is true when they are called.
  const now = { due, showing, goal: state?.goal ?? null, balance: state?.balance ?? null };
  const latest = useRef(now);
  latest.current = now;

  const actions = useMemo(() => {
    const end = () => {
      if (latest.current.due === 'daily') daily.finish();
      setRound((before) => before + 1);
      // The words mastered in the Dad menu have changed.
      void client.invalidateQueries({ queryKey: ['state'] });
    };
    return {
      setShowing,
      setStraight,
      pointsSeen: () => setPointsBefore(null),
      celebrated: () => setReached(null),
      afterSave() {
        setFailedOn(null);
        // The daily quiz replaces the bonus. Several saves before a bonus quiz starts give one; a save during it, another.
        // Saves during her own lesson give one, after it.
        const { due, showing } = latest.current;
        if (!(showing && due === 'daily')) setStraight(true);
        if (due !== 'daily') setBonus((before) => (before ? { ...before, again: before.again || (showing && due === 'bonus') } : { lit: 0, again: false }));
      },
      startOwn() {
        setFailedOn(null);
        setStraight(true);
        setOwn((before) => before ?? { lit: 0 });
      },
      setLit(lit: number) {
        if (latest.current.due === 'daily') daily.setLit(lit);
        else if (latest.current.due === 'own') setOwn((before) => before && { lit });
        else setBonus((before) => before && { ...before, lit });
      },
      finish() {
        if (latest.current.due === 'own') {
          setOwn(null);
          return end();
        }
        const wasBonus = latest.current.due === 'bonus';
        setBonus((before) => (wasBonus && before?.again ? { lit: 0, again: false } : null));
        end();
      },
      skip() {
        if (latest.current.due === 'own') setOwn(null);
        else setBonus(null);
        end();
      },
      fail: () => setFailedOn(toIsoDate(new Date())),
    };
  }, [client, daily]);

  useEffect(
    () =>
      saves.subscribeSaved((activity, balanceBefore) => {
        const { goal, balance } = latest.current;
        if (!isGoalReady(balanceBefore, goal) && isGoalReady(balanceBefore + activity.points, goal)) setReached(goal);
        if (activity.points > 0) setPointsBefore((before) => before ?? balance);
        actions.afterSave();
      }),
    [saves, actions],
  );

  const lit = due === 'daily' ? daily.lit(today) : due === 'own' ? (own?.lit ?? 0) : (bonus?.lit ?? 0);
  const gate = useMemo<QuizGate>(
    () => ({ due, lit, round, showing, straight, goalReached, pointsBefore, ...actions }),
    [due, lit, round, showing, straight, goalReached, pointsBefore, actions],
  );
  return <QuizContext.Provider value={gate}>{children}</QuizContext.Provider>;
}

export function useQuizGate(): QuizGate {
  const gate = useContext(QuizContext);
  if (!gate) throw new Error('useQuizGate must be used inside <QuizProvider>');
  return gate;
}
