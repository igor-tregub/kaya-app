import { useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { displayBalance, isGoalReady } from '../../../../shared/balance';
import type { AppState, GoalDto } from '../../../../shared/types';
import { Button } from '../../../components/Button';
import { EmptyState } from '../../../components/EmptyState';
import { useToast } from '../../../components/toast-context';
import { fetchAppState } from '../../../state/useAppState';
import { ConfirmDialog } from '../ConfirmDialog';
import { useFather } from '../FatherProvider';
import { FatherScreen, fatherStyles as styles } from '../FatherScreen';
import { ApiError } from '../../../lib/api';
import { PinCancelledError } from '../fatherSession';
import { useFatherAction } from '../useFatherAction';

/** Shows a change at once; the refetch that follows every father action confirms it. */
function usePatchState() {
  const client = useQueryClient();
  return (change: Partial<AppState>) =>
    client.setQueryData<AppState>(['state'], (state) => (state ? { ...state, ...change } : state));
}

export function GoalScreen({ state }: { state: AppState }) {
  const { goal, balance } = state;
  /** The balance after the present was given, until he moves on to the next goal. */
  const [left, setLeft] = useState<number | null>(null);
  /** The goal he is about to hand over, as the dialog names it. */
  const [giving, setGiving] = useState<GoalDto | null>(null);

  if (left !== null) {
    return (
      <FatherScreen title="Goal">
        <section className={styles.card}>
          <EmptyState
            emoji="🎁"
            text={`Present given! Kaya has ${displayBalance(left)} ⭐ left.`}
            action={
              <Button variant="father" size="md" onClick={() => setLeft(null)}>
                Set a new goal
              </Button>
            }
          />
        </section>
      </FatherScreen>
    );
  }

  return (
    <FatherScreen title="Goal">
      {goal && (
        <section className={styles.card} aria-label="Current goal">
          <h2 className={styles.strong}>{goal.name}</h2>
          <p>
            {displayBalance(balance)} of {goal.cost} ⭐
          </p>
          <div className={styles.actions}>
            <Button variant="father" size="md" icon="🎁" disabled={!isGoalReady(balance, goal)} onClick={() => setGiving(goal)}>
              Present given
            </Button>
            <p className={styles.secondary}>
              {isGoalReady(balance, goal) ? 'Ready!' : `${goal.cost - balance} more ⭐ to go`}
            </p>
          </div>
          {balance < 0 && (
            <p className={styles.secondary}>
              Balance: {balance} ⭐. Activities were deleted or lowered after points had been spent. Kaya sees 0.
            </p>
          )}
        </section>
      )}
      {/* A new form for each saved goal, so it starts from what is stored. */}
      <GoalForm key={goal ? `${goal.name}/${goal.cost}` : 'new'} goal={goal} />
      {giving && (
        <GivePresent
          goal={giving}
          balance={balance}
          onCancel={() => setGiving(null)}
          onGiven={(rest) => {
            setGiving(null);
            setLeft(rest);
          }}
        />
      )}
    </FatherScreen>
  );
}

interface GivePresentProps {
  goal: GoalDto;
  balance: number;
  onCancel: () => void;
  onGiven: (balanceLeft: number) => void;
}

/** What the server answers, and the dialog shows, when the goal was replaced behind Dad's back. */
const GOAL_CHANGED = 'The goal has changed.';

function GivePresent({ goal, balance, onCancel, onGiven }: GivePresentProps) {
  const { call } = useFather();
  const client = useQueryClient();
  const patchState = usePatchState();
  const toast = useToast();
  // As the dialog opened: a refetch behind it has the cost taken off already.
  const [shown] = useState(balance);

  const give = useFatherAction(
    async (): Promise<number | 'changed'> => {
      try {
        // The goal as the dialog shows it, so a different goal is never spent.
        const answer = await call<{ balance: number }>('/api/father/goal/redeem', {
          method: 'POST',
          body: { name: goal.name, cost: goal.cost },
        });
        return answer.balance;
      } catch (error) {
        if (error instanceof PinCancelledError) throw error;
        if (error instanceof ApiError && error.code === 'goal_changed') return 'changed';
        // If only the answer got lost, the goal is gone by now: the present is given.
        const now = await fetchAppState().catch(() => null);
        if (!now) throw error;
        client.setQueryData(['state'], now);
        if (now.goal) throw error;
        return now.balance;
      }
    },
    (rest) => {
      if (rest === 'changed') {
        // The refetch after every father action brings the new goal.
        onCancel();
        toast.attention(GOAL_CHANGED);
        return;
      }
      patchState({ goal: null, balance: rest });
      onGiven(rest);
    },
    { goal_not_ready: 'Not enough ⭐ yet.' },
  );

  return (
    <ConfirmDialog
      title={`Give "${goal.name}" now?`}
      confirmLabel="Present given"
      icon="🎁"
      busy={give.busy}
      onConfirm={give.start}
      onCancel={onCancel}
    >
      It costs {goal.cost} ⭐. Kaya will have {displayBalance(shown - goal.cost)} ⭐ left.
    </ConfirmDialog>
  );
}

const MAX_NAME = 60;
const MAX_COST = 10_000;

function GoalForm({ goal }: { goal: GoalDto | null }) {
  const { call } = useFather();
  const toast = useToast();
  const patchState = usePatchState();
  const [name, setName] = useState(goal?.name ?? '');
  const [cost, setCost] = useState(goal ? String(goal.cost) : '');
  const [replacing, setReplacing] = useState(false);

  const next: GoalDto = { name: name.trim(), cost: Number(cost) };
  const valid = next.name.length >= 1 && next.name.length <= MAX_NAME && next.cost >= 1 && next.cost <= MAX_COST;
  const changed = next.name !== goal?.name || next.cost !== goal?.cost;

  const save = useFatherAction(
    () => call<GoalDto>('/api/father/goal', { method: 'PUT', body: next }),
    (saved) => {
      setReplacing(false);
      patchState({ goal: saved });
      toast.success('Saved!');
    },
  );

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!valid || !changed) return;
    if (goal) setReplacing(true);
    else save.start();
  }

  return (
    <form className={styles.card} onSubmit={submit}>
      <h2>{goal ? 'Change the goal' : 'New goal'}</h2>
      <label className={styles.field}>
        What is the present?
        <input type="text" value={name} maxLength={MAX_NAME} autoComplete="off" readOnly={save.busy} onChange={(e) => setName(e.target.value)} />
      </label>
      <label className={styles.field}>
        How many points?
        <input
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          value={cost}
          maxLength={5}
          autoComplete="off"
          readOnly={save.busy}
          aria-describedby="goal-cost-hint"
          onChange={(e) => setCost(e.target.value.replace(/\D/g, ''))}
        />
      </label>
      <p id="goal-cost-hint" className={styles.secondary}>
        From 1 to {MAX_COST} ⭐
      </p>
      <Button variant="father" size="md" type="submit" loading={save.busy && !replacing} disabled={!valid || !changed}>
        Save goal
      </Button>
      {replacing && goal && (
        <ConfirmDialog
          title={`Replace "${goal.name}"?`}
          confirmLabel="Replace"
          busy={save.busy}
          onConfirm={save.start}
          onCancel={() => setReplacing(false)}
        >
          The new goal is "{next.name}" for {next.cost} ⭐. Kaya keeps her points.
        </ConfirmDialog>
      )}
    </form>
  );
}
