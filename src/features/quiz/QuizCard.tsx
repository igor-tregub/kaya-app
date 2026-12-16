import type { QuizWord } from '../../../shared/quiz';
import snow from '../home/snowcap.module.css';
import styles from './QuizCard.module.css';

export type QuizCardState = 'idle' | 'correct' | 'wrong' | 'revealed' | 'dimmed';

export interface QuizCardProps {
  word: QuizWord;
  state: QuizCardState;
  /** Only then the written word appears: before, she could match its letters with the sign. */
  answered: boolean;
  onPick: () => void;
}

export function QuizCard({ word, state, answered, onPick }: QuizCardProps) {
  const badge = state === 'wrong' ? '🤔' : state === 'correct' || state === 'revealed' ? '✓' : null;
  return (
    <button
      type="button"
      className={`${styles.card} ${snow.snowcap} ${answered ? styles.answered : ''}`}
      data-state={state}
      aria-label={word.word}
      onClick={onPick}
    >
      {badge && (
        <span className={styles.badge} aria-hidden="true">
          {badge}
        </span>
      )}
      <span className={styles.plate}>
        <img className={styles.picture} src={word.image} alt="" draggable={false} />
        {answered && (
          <span data-word className={styles.word}>
            {word.word}
          </span>
        )}
      </span>
    </button>
  );
}
