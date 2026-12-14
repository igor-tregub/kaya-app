import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { displayBalance } from '../../../shared/balance';
import { formatActivityDate } from '../../../shared/dates';
import type { AppState } from '../../../shared/types';
import { Button } from '../../components/Button';
import { useNow } from '../../lib/useNow';
import { usePendingSave } from '../record/PendingSaveProvider';
import { TRY_AGAIN } from '../record/pendingSave';
import { ConfirmDialog } from './ConfirmDialog';
import styles from './FatherMenu.module.css';
import { fatherStyles } from './FatherScreen';

export function FatherMenu({ state }: { state: AppState }) {
  const { goal } = state;
  const balance = displayBalance(state.balance);
  const items = [
    { to: 'goal', emoji: '🎁', label: 'Goal', detail: goal ? `${goal.name}: ${balance} of ${goal.cost} ⭐` : `No goal yet. Kaya has ${balance} ⭐` },
    { to: 'rules', emoji: '⭐', label: 'Point rules', detail: 'English and climbing routes' },
    { to: 'history', emoji: '📋', label: 'Full history', detail: 'Change or delete activities' },
    { to: 'pin', emoji: '🔑', label: 'Change PIN', detail: 'For Dad mode' },
  ];

  return (
    <main className={fatherStyles.screen}>
      <h1>Dad menu</h1>
      <UnsavedActivity />
      <nav className={styles.items} aria-label="Dad menu">
        {items.map((item) => (
          <Link key={item.to} to={`/dad/${item.to}`} className={`${fatherStyles.card} ${styles.item}`}>
            <span className={styles.emoji} aria-hidden="true">
              {item.emoji}
            </span>
            <span className={styles.text}>
              <span className={styles.label}>{item.label}</span>
              <span className={`${fatherStyles.secondary} ${styles.detail}`}>{item.detail}</span>
            </span>
          </Link>
        ))}
      </nav>
      <p className={styles.stats}>Words mastered: {state.wordsMastered}</p>
    </main>
  );
}

/** An activity Kaya saved that never got a clear answer. Only here can it be dropped. */
function UnsavedActivity() {
  const now = useNow();
  const { pending, refused, sending, store } = usePendingSave();
  const [confirming, setConfirming] = useState(false);
  const client = useQueryClient();
  const entry = pending ?? refused;
  if (!entry) return null;

  return (
    <section className={fatherStyles.card} aria-label="Not saved yet">
      <p className={fatherStyles.strong}>
        Not saved yet: {entry.title}, {formatActivityDate(entry.date, now)}
      </p>
      <div className={fatherStyles.actions}>
        {/* A refused entry has to be changed first, in the record sheet on Home. */}
        <Button variant="father" size="md" loading={sending} onClick={() => (pending ? void store.retry() : store.requestSheet())}>
          {TRY_AGAIN}
        </Button>
        <Button variant="secondary" size="md" disabled={sending} onClick={() => setConfirming(true)}>
          Throw away
        </Button>
      </div>
      {confirming && !sending && (
        <ConfirmDialog
          title="Throw away this activity?"
          confirmLabel="Throw away"
          variant="danger"
          onCancel={() => setConfirming(false)}
          onConfirm={() => {
            setConfirming(false);
            store.discard();
            // The server may have stored it after all.
            void client.invalidateQueries({ queryKey: ['state'] });
            void client.invalidateQueries({ queryKey: ['father'] });
          }}
        >
          It may already be saved. Check the history after throwing it away.
        </ConfirmDialog>
      )}
    </section>
  );
}
