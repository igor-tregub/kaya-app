import styles from './AddActivityPlank.module.css';
import snow from './snowcap.module.css';

/** The "Add activity" button: a snowy green plank hanging on two ropes from the goal sign. */
export function AddActivityPlank({ onClick }: { onClick: () => void }) {
  return (
    <div className={styles.hanger}>
      <div className={styles.ropes} aria-hidden="true" />
      <button type="button" className={`${styles.plank} ${snow.snowcap}`} onClick={onClick}>
        <span className={styles.plus} aria-hidden="true">
          +
        </span>
        Add activity
      </button>
    </div>
  );
}
