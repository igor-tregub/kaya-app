import type { ActivityDto } from '../../../shared/types';
import styles from './FrostCard.module.css';
import { HistoryList } from './HistoryList';
import snow from './snowcap.module.css';

/** Frosted-ice panel over the scene with the latest activities. */
export function FrostCard({ activities }: { activities: ActivityDto[] }) {
  return (
    <section className={`${styles.card} ${snow.snowcap}`} aria-label="Recent activities">
      <h2 className={styles.title}>
        <span className={styles.icon} aria-hidden="true">
          📋
        </span>
        <span>
          Recent<span className={styles.long}> activities</span>
        </span>
      </h2>
      <HistoryList activities={activities} />
    </section>
  );
}
