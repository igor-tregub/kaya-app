import { useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Button } from './Button';
import styles from './Celebration.module.css';
import { Confetti } from './Confetti';
import { useModal } from './useModal';

export interface CelebrationProps {
  open: boolean;
  title: string;
  /** What it is about, e.g. the present. */
  name?: string;
  emoji: string;
  onClose: () => void;
}

/** Under reduced motion: the same text on a static card, no confetti. */
export function Celebration({ open, title, name, emoji, onClose }: CelebrationProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useModal(open, panelRef, onClose, { focusFirst: true });

  if (!open) return null;

  return createPortal(
    <div className={styles.overlay} data-testid="celebration-overlay" onClick={onClose}>
      <Confetti />
      {/* The scroller is separate from the overlay so falling confetti never creates scrollable overflow. */}
      <div className={styles.scroller}>
        <div
          ref={panelRef}
          className={styles.card}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          tabIndex={-1}
        >
          <span className={styles.emoji} aria-hidden="true">
            {emoji}
          </span>
          {name && <p className={styles.name}>{name}</p>}
          <h2 id={titleId} className={styles.title}>
            {title}
          </h2>
          {/* No onClick: the tap bubbles to the overlay, which closes (once) for a tap anywhere. */}
          <Button>
            Continue <span aria-hidden="true">▶</span>
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
