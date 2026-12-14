import { useState } from 'react';
import type { ActivityDto } from '../../../shared/types';
import { EmptyState } from '../../components/EmptyState';
import { Sheet } from '../../components/Sheet';
import { useNow } from '../../lib/useNow';
import { ActivityRow } from './ActivityRow';
import styles from './HistoryList.module.css';

const PREVIEW = 3;
const MAX = 15;

/** The last 3 activities; "Show more" opens the last 15 in a sheet. */
export function HistoryList({ activities }: { activities: ActivityDto[] }) {
  const now = useNow();
  const [open, setOpen] = useState(false);

  if (activities.length === 0) {
    return (
      <div className={styles.empty}>
        <EmptyState emoji="⛄" text="No activities yet — add your first one!" />
      </div>
    );
  }

  const rows = (count: number) =>
    activities.slice(0, count).map((a) => (
      <li key={a.id}>
        <ActivityRow activity={a} now={now} />
      </li>
    ));

  return (
    <>
      <ul className={`${styles.list} ${styles.preview}`}>{rows(PREVIEW)}</ul>
      <button
        type="button"
        className={`${styles.more} ${activities.length > PREVIEW ? '' : styles.onlyWhenShortened}`}
        onClick={() => setOpen(true)}
      >
        <span className={styles.morePill}>
          <span aria-hidden="true">👀 </span>Show more
        </span>
      </button>
      <Sheet open={open} title="Recent activities" onClose={() => setOpen(false)}>
        <ul className={styles.list}>{rows(MAX)}</ul>
      </Sheet>
    </>
  );
}
