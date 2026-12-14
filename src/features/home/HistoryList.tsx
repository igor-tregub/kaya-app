import { type RefObject, useLayoutEffect, useRef, useState } from 'react';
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
  const listRef = useRef<HTMLUListElement>(null);
  const moreToSee = useMoreToSee(listRef, activities.length);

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
      <ul ref={listRef} className={`${styles.list} ${styles.preview}`}>
        {rows(PREVIEW)}
      </ul>
      {moreToSee && (
        <button type="button" className={styles.more} onClick={() => setOpen(true)}>
          <span className={styles.morePill}>
            <span aria-hidden="true">👀 </span>Show more
          </span>
        </button>
      )}
      <Sheet open={open} look="game" title="Recent activities" onClose={() => setOpen(false)}>
        <ul className={styles.list}>{rows(MAX)}</ul>
      </Sheet>
    </>
  );
}

/**
 * Whether the sheet has more to show than the card: more activities than rows the card shows (it
 * hides rows on short screens), or a description the card cuts off. Only the browser's layout
 * knows, so it is measured again whenever the list or the window changes size.
 */
function useMoreToSee(list: RefObject<HTMLUListElement | null>, total: number): boolean {
  const [more, setMore] = useState(total > PREVIEW);

  useLayoutEffect(() => {
    const element = list.current;
    if (!element) return;
    const measure = () => {
      const rows = [...element.children] as HTMLElement[];
      const shown = rows.filter((row) => getComputedStyle(row).display !== 'none');
      const cut = shown.some((row) =>
        [...row.querySelectorAll<HTMLElement>('[data-clampable]')].some((text) => text.scrollHeight > text.clientHeight),
      );
      setMore(total > shown.length || cut);
    };
    measure();
    window.addEventListener('resize', measure);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(element);
    return () => {
      window.removeEventListener('resize', measure);
      observer?.disconnect();
    };
  }, [list, total]);

  return more;
}
