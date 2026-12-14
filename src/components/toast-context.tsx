import { createContext, useContext } from 'react';

export interface ToastAction {
  label: string;
  onClick(): void;
}

export interface ToastApi {
  /** Polite, short-lived (auto-hides after 2.5 s). */
  success(msg: string): void;
  /** Assertive and persistent until dismissed or its action is used. */
  attention(msg: string, action?: ToastAction): void;
  /** Removes the attention toast (its action belongs to something that is gone). */
  dismiss(): void;
}

export const ToastContext = createContext<ToastApi | null>(null);

export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error('useToast must be used inside <ToastProvider>');
  return api;
}
