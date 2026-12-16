import { type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import styles from './Toast.module.css';
import { type ToastAction, type ToastApi, ToastContext } from './toast-context';

const SUCCESS_MS = 2500;

interface SuccessToast {
  id: number;
  msg: string;
  low: boolean;
}
interface AttentionToast extends Omit<SuccessToast, 'low'> {
  action?: ToastAction;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [success, setSuccess] = useState<SuccessToast | null>(null);
  const [attention, setAttention] = useState<AttentionToast | null>(null);
  const nextId = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const viewport = useRef<HTMLDivElement>(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  // Publish how far down the toasts reach, so open sheets can sit below them instead of under them.
  const showing = (success !== null && !success.low) || attention !== null;
  useLayoutEffect(() => {
    const el = viewport.current;
    const root = document.documentElement;
    if (!el || !showing) {
      root.style.removeProperty('--toast-clearance');
      return;
    }
    const publish = () => root.style.setProperty('--toast-clearance', `${Math.ceil(el.getBoundingClientRect().bottom)}px`);
    publish();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(publish);
    observer?.observe(el);
    window.addEventListener('resize', publish);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', publish);
      root.style.removeProperty('--toast-clearance');
    };
  }, [showing]);

  const api = useMemo<ToastApi>(
    () => ({
      success(msg, { keepAttention = false, low = false } = {}) {
        const id = ++nextId.current;
        // A save that worked must not leave an old "No internet" on screen.
        if (!keepAttention) setAttention(null);
        setSuccess({ id, msg, low });
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setSuccess((current) => (current?.id === id ? null : current)), SUCCESS_MS);
      },
      attention(msg, action) {
        const id = ++nextId.current;
        setAttention({ id, msg, action });
        return id;
      },
      dismiss(id) {
        setAttention((current) => (id === undefined || current?.id === id ? null : current));
      },
    }),
    [],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      {/* Above sheets (z-toast > z-sheet). The two live regions stay mounted so screen readers announce reliably. */}
      {createPortal(
        <div ref={viewport} className={styles.viewport} data-toast-viewport>
          <div role="status" className={`${styles.region} ${success?.low ? styles.low : ''}`} data-place={success?.low ? 'low' : 'top'}>
            {success && (
              <div key={success.id} className={`${styles.toast} ${styles.success}`}>
                <span aria-hidden="true">✅</span>
                <span>{success.msg}</span>
              </div>
            )}
          </div>
          <div role="alert" className={styles.region}>
            {attention && (
              <div key={attention.id} className={`${styles.toast} ${styles.attention}`}>
                <span aria-hidden="true">⚠️</span>
                <span>{attention.msg}</span>
                {attention.action && (
                  <button
                    type="button"
                    className={styles.button}
                    onClick={() => {
                      const { onClick } = attention.action!;
                      setAttention(null);
                      onClick();
                    }}
                  >
                    {attention.action.label}
                  </button>
                )}
                <button type="button" className={styles.dismiss} aria-label="Dismiss" onClick={() => setAttention(null)}>
                  <span aria-hidden="true">✕</span>
                </button>
              </div>
            )}
          </div>
        </div>,
        document.body,
      )}
    </ToastContext.Provider>
  );
}
