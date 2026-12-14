import { useState } from 'react';
import { displayBalance, isGoalReady } from '../../../shared/balance';
import type { GoalDto } from '../../../shared/types';
import { PointsBadge } from '../../components/PointsBadge';
import styles from './GoalProgress.module.css';

export interface GoalProgressProps {
  balance: number;
  goal: GoalDto | null;
}

/** The goal, a bar with a present at its end and the numbers. Styled for the wooden GoalSign. */
export function GoalProgress({ balance, goal }: GoalProgressProps) {
  const points = displayBalance(balance);
  const gain = useGain(points);

  if (!goal) {
    return (
      <div className={styles.noGoal}>
        <PointsBadge value={points} size="lg" />
        <p className={styles.ask}>Ask Dad for a new goal!</p>
      </div>
    );
  }

  const ready = isGoalReady(balance, goal);
  const reached = Math.min(points, goal.cost);
  return (
    <div className={`${styles.progress} ${ready ? styles.ready : ''}`}>
      <p className={styles.name}>
        <span className={styles.target} aria-hidden="true">
          🎯
        </span>
        <span className={styles.nameText}>{goal.name}</span>
      </p>
      {ready && <p className={styles.readyLabel}>Ready! Ask Dad 🎉</p>}
      <div className={styles.row}>
        <div
          className={styles.bar}
          role="progressbar"
          aria-label={goal.name}
          aria-valuemin={0}
          aria-valuemax={goal.cost}
          aria-valuenow={reached}
          aria-valuetext={`${points} of ${goal.cost} points`}
        >
          <div className={styles.track}>
            <div className={styles.fill} data-testid="goal-fill" style={{ width: `${(reached / goal.cost) * 100}%` }} />
          </div>
          <span className={styles.gift} aria-hidden="true">
            🎁
          </span>
          {gain && (
            <span key={gain.key} className={styles.gain} aria-hidden="true">
              +{gain.amount}
            </span>
          )}
        </div>
        <p className={styles.numbers}>
          {points} / {goal.cost} ⭐
        </p>
      </div>
    </div>
  );
}

/** The points added by the last change, or null after a loss (or before any change). `key` replays the animation. */
function useGain(points: number): { amount: number; key: number } | null {
  const [last, setLast] = useState({ points, amount: 0, key: 0 });
  if (last.points !== points) setLast({ points, amount: points - last.points, key: last.key + 1 });
  return last.amount > 0 ? last : null;
}
