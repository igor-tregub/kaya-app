import type { ReactNode } from 'react';
import styles from './Tile.module.css';

export interface TileProps {
  title: string;
  emoji: string;
  /** Makes the whole tile one button. */
  onClick?: () => void;
  /** Shows the small "Edit" chip in the corner (for clickable tiles that open an editor). */
  editChip?: boolean;
  children?: ReactNode;
}

export function Tile({ title, emoji, onClick, editChip, children }: TileProps) {
  const heading = (
    <>
      <span className={styles.emoji} aria-hidden="true">
        {emoji}
      </span>
      {title}
    </>
  );
  const chip = editChip && (
    <span className={styles.chip}>
      <span aria-hidden="true">✏️</span>Edit
    </span>
  );

  if (onClick) {
    return (
      <button type="button" className={`${styles.tile} ${styles.clickable} ${editChip ? styles.withChip : ''}`} onClick={onClick}>
        {chip}
        <span className={styles.title}>{heading}</span>
        {children}
      </button>
    );
  }
  return (
    <section className={`${styles.tile} ${editChip ? styles.withChip : ''}`}>
      {chip}
      <h2 className={styles.title}>{heading}</h2>
      {children}
    </section>
  );
}
