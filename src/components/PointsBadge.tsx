import styles from './PointsBadge.module.css';
import { usePopKey } from './usePop';

export interface PointsBadgeProps {
  value: number;
  size?: 'sm' | 'lg';
  /** Renders +3 instead of 3 for positive values (activity rows, toasts). */
  signed?: boolean;
}

export function PointsBadge({ value, size = 'sm', signed = false }: PointsBadgeProps) {
  const popKey = usePopKey(value);
  const text = signed && value > 0 ? `+${value}` : String(value);
  return (
    <span key={popKey} className={`${styles.badge} ${size === 'lg' ? styles.lg : ''} ${popKey > 0 ? styles.pop : ''}`}>
      <span aria-hidden="true">⭐</span>
      <span>{text}</span>
      <span className={styles.srOnly}>points</span>
    </span>
  );
}
