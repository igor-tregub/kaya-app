import { isGoalReady } from '../../../shared/balance';
import { GoalProgress, type GoalProgressProps } from './GoalProgress';
import styles from './GoalSign.module.css';
import snow from './snowcap.module.css';

/** Wooden sign on two ropes. It glows when the goal is reached. */
export function GoalSign({ balance, goal }: GoalProgressProps) {
  return (
    <div className={styles.sign}>
      <div className={styles.ropes} aria-hidden="true" />
      <div
        data-testid="goal-sign"
        className={`${styles.board} ${snow.snowcap} ${isGoalReady(balance, goal) ? styles.ready : ''}`}
      >
        <GoalProgress balance={balance} goal={goal} />
      </div>
    </div>
  );
}
