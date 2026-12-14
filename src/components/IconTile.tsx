import styles from './IconTile.module.css';

export interface IconTileProps {
  emoji: string;
  label: string;
  /** Omit for a plain menu tile; pass true/false when the tile is one of a set of choices. */
  selected?: boolean;
  /** A bigger tile with a clear edge, for the main choice on a screen. */
  large?: boolean;
  onClick: () => void;
}

export function IconTile({ emoji, label, selected, large, onClick }: IconTileProps) {
  return (
    <button
      type="button"
      className={`${styles.tile} ${selected ? styles.selected : ''} ${large ? styles.large : ''}`}
      aria-pressed={selected}
      onClick={onClick}
    >
      {selected && (
        <span className={styles.check} aria-hidden="true">
          ✓
        </span>
      )}
      <span className={styles.emoji} aria-hidden="true">
        {emoji}
      </span>
      <span className={styles.label}>{label}</span>
    </button>
  );
}
