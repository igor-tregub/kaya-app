import { formatActivityDate } from '../../../shared/dates';
import type { ActivityDto } from '../../../shared/types';
import { PointsBadge } from '../../components/PointsBadge';
import styles from './ActivityRow.module.css';
import { describeActivity } from './describeActivity';

export interface ActivityRowProps {
  activity: ActivityDto;
  now: Date;
  /** Also lists the climbed routes (father mode). */
  withRoutes?: boolean;
}

/** One history entry. A parent can shorten the description with `--activity-lines` and drop the ⭐ with `--activity-star: none`. */
export function ActivityRow({ activity, now, withRoutes = false }: ActivityRowProps) {
  return (
    <div className={styles.row}>
      <span className={styles.emoji} aria-hidden="true">
        {activity.emoji}
      </span>
      <div>
        <p className={styles.what} data-clampable>{withRoutes ? describeActivity(activity) : activity.name}</p>
        <p className={styles.when}>{formatActivityDate(activity.date, now)}</p>
      </div>
      <span className={styles.points}>
        <PointsBadge value={activity.points} signed />
      </span>
    </div>
  );
}
