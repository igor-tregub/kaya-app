import type { ReactNode } from 'react';
import styles from './RoundButton.module.css';
import snow from './snowcap.module.css';

export interface RoundButtonProps {
  /** `tool`: the menu look in the size of the Dad button; on phones its label is only read out. */
  variant: 'menu' | 'dad' | 'tool';
  /** An emoji, or a drawn picture. */
  emoji: ReactNode;
  label: string;
  onClick: () => void;
}

/** Big round game button over the scene, with its label on a small ice pill. */
export function RoundButton({ variant, emoji, label, onClick }: RoundButtonProps) {
  return (
    <button type="button" className={`${styles.button} ${styles[variant]}`} onClick={onClick}>
      <span className={`${styles.disc} ${snow.snowcap}`} aria-hidden="true">
        {emoji}
      </span>
      <span className={styles.label}>{label}</span>
    </button>
  );
}
