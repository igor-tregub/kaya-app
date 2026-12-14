import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import styles from './Toast.module.css';
import { type ToastAction, type ToastApi, ToastContext } from './toast-context';

const SUCCESS_MS = 2500;

interface SuccessToast {
  id: number;
  msg: string;
}
interface AttentionToast extends SuccessToast {
  action?: ToastAction;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [success, setSuccess] = useState<SuccessToast | null>(null);
  const [attention, setAttention] = useState<AttentionToast | null>(null);
  const nextId = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const api = useMemo<ToastApi>(
    () => ({
      success(msg) {
        const id = ++nextId.current;
        setSuccess({ id, msg });
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setSuccess((current) => (current?.id === id ? null : current)), SUCCESS_MS);
      },
      attention(msg, action) {
        setAttention({ id: ++nextId.current, msg, action });
      },
    }),
    [],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      {/* Above sheets (z-toast > z-sheet). The two live regions stay mounted so screen readers announce reliably. */}
      {createPortal(
        <div className={styles.viewport} data-toast-viewport>
          <div role="status" className={styles.region}>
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
