import { useInfiniteQuery } from '@tanstack/react-query';
import { useState } from 'react';
import type { ActivityDto, ActivityTypeDto } from '../../../../shared/types';
import { Button } from '../../../components/Button';
import { EmptyState } from '../../../components/EmptyState';
import { useNow } from '../../../lib/useNow';
import { ActivityRow } from '../../home/ActivityRow';
import { useFather } from '../FatherProvider';
import { FatherScreen, fatherStyles as styles } from '../FatherScreen';
import { EditActivitySheet } from './EditActivitySheet';

type Page = { items: ActivityDto[]; nextCursor: string | null };

export function HistoryScreen({ activityTypes }: { activityTypes: ActivityTypeDto[] }) {
  const { call } = useFather();
  const now = useNow();
  const [editing, setEditing] = useState<ActivityDto | null>(null);

  // A refetch loads all shown pages again, one after the other, each from the end of the one before:
  // after an edit or a deletion nothing is missing or doubled.
  const list = useInfiniteQuery({
    queryKey: ['father', 'activities'],
    queryFn: ({ pageParam, signal }) =>
      call<Page>(`/api/father/activities${pageParam ? `?cursor=${encodeURIComponent(pageParam)}` : ''}`, { signal }),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
  });
  const activities = list.data?.pages.flatMap((page) => page.items);

  const tryAgain = (load: () => Promise<unknown>) => (
    <Button variant="secondary" size="md" icon="🔄" loading={list.isFetching} onClick={() => void load()}>
      Try again
    </Button>
  );

  return (
    <FatherScreen title="Full history">
      {list.isPending && (
        <div className={styles.list} role="status" aria-label="Loading">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className={styles.skeleton} />
          ))}
        </div>
      )}
      {list.isError && !activities && <EmptyState emoji="🤔" text="The list could not be loaded." action={tryAgain(list.refetch)} />}
      {activities?.length === 0 && <EmptyState emoji="⛄" text="No activities yet." />}
      {activities && activities.length > 0 && (
        <ul className={styles.list} aria-label="All activities">
          {activities.map((activity) => (
            <li key={activity.id}>
              <button type="button" className={styles.row} onClick={() => setEditing(activity)}>
                <ActivityRow activity={activity} now={now} withRoutes />
                <span aria-hidden="true">✏️</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {activities && list.isError && (
        <div className={styles.line}>
          <p>The list could not be loaded.</p>
          {tryAgain(list.isFetchNextPageError ? list.fetchNextPage : list.refetch)}
        </div>
      )}
      {list.hasNextPage && !list.isError && (
        // Not during a refetch: asking for a page would cancel it and keep the old list.
        <Button
          variant="secondary"
          size="md"
          loading={list.isFetchingNextPage}
          disabled={list.isFetching && !list.isFetchingNextPage}
          onClick={() => void list.fetchNextPage()}
        >
          Load more
        </Button>
      )}
      {editing && (
        <EditActivitySheet
          activity={editing}
          type={activityTypes.find((t) => t.id === editing.activityTypeId) ?? null}
          onClose={() => setEditing(null)}
        />
      )}
    </FatherScreen>
  );
}
