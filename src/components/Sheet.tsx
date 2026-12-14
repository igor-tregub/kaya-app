import { type ReactNode, useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import styles from './Sheet.module.css';
import { useModal } from './useModal';

export interface SheetProps {
  open: boolean;
  /** Visible heading and the dialog's accessible name. */
  title: string;
  onClose: () => void;
  /** Child sheets keep this false so a stray tap never loses the input. */
  closeOnScrim?: boolean;
  /** `plain` (default, father screens) or `game`: a frosted-ice panel with a snow cap for child screens. */
  look?: 'plain' | 'game';
  /** A Back icon button in the header, left of the title. */
  onBack?: () => void;
  /** Back stays visible but does nothing. */
  backDisabled?: boolean;
  /** Work is running: ✕, Back and Escape do nothing and ✕/Back look disabled. */
  busy?: boolean;
  children: ReactNode;
}

/** Keeps the sheet inside the visible area when the iPad keyboard is up (the layout viewport does not shrink there). */
function useVisualViewportInsets(open: boolean, scrimRef: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const viewport = window.visualViewport;
    const scrim = scrimRef.current;
    if (!open || !viewport || !scrim) return;
    const update = () => {
      const top = viewport.offsetTop;
      const bottom = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
      scrim.style.setProperty('--vv-top', `${top}px`);
      scrim.style.setProperty('--vv-bottom', `${bottom}px`);
    };
    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    return () => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
    };
  }, [open, scrimRef]);
}

export function Sheet({ open, title, onClose, closeOnScrim = false, look = 'plain', onBack, backDisabled = false, busy = false, children }: SheetProps) {
  const titleId = useId();
  const scrimRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const pressedScrim = useRef(false);

  const noBack = busy || backDisabled;
  const close = busy ? () => {} : onClose;
  useModal(open, panelRef, close, { reachToasts: true });
  useVisualViewportInsets(open, scrimRef);

  if (!open) return null;

  // Portal to <body>: an ancestor's transform would otherwise become the containing block of `position: fixed`.
  return createPortal(
    <div
      ref={scrimRef}
      className={styles.scrim}
      data-testid="sheet-scrim"
      onPointerDown={(event) => {
        pressedScrim.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        if (closeOnScrim && pressedScrim.current && event.target === event.currentTarget) close();
        pressedScrim.current = false;
      }}
    >
      <div
        ref={panelRef}
        className={`${styles.panel} ${look === 'game' ? styles.game : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        <header className={styles.header}>
          {onBack && (
            <button type="button" className={styles.back} aria-label="Back" aria-disabled={noBack || undefined} onClick={() => !noBack && onBack()}>
              <span aria-hidden="true">←</span>
            </button>
          )}
          <h2 id={titleId} className={styles.title}>
            {title}
          </h2>
          <button type="button" className={styles.close} aria-label="Close" aria-disabled={busy || undefined} onClick={close}>
            <span aria-hidden="true">✕</span>
          </button>
        </header>
        <div className={styles.body}>{children}</div>
      </div>
    </div>,
    document.body,
  );
}

/** Put the primary action in here: it stays visible at the bottom while the sheet content scrolls. */
export function SheetFooter({ children }: { children: ReactNode }) {
  return <div className={styles.footer}>{children}</div>;
}
