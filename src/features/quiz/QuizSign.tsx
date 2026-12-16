import snow from '../home/snowcap.module.css';
import styles from './QuizSign.module.css';

/** The wooden sign with the question. Without `onSay` it has no loudspeaker. */
export function QuizSign({ id, text, onSay }: { id: string; text: string; onSay?: () => void }) {
  return (
    <div className={`${styles.sign} ${snow.snowcap}`}>
      <h1 id={id} data-testid="quiz-sign-text" className={styles.text} aria-live="polite">
        {text}
      </h1>
      {onSay && (
        <button type="button" className={styles.say} aria-label="Say it again" onClick={onSay}>
          <span aria-hidden="true">🔊</span>
        </button>
      )}
    </div>
  );
}
