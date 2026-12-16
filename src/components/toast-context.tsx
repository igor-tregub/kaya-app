import { createContext, useContext } from 'react';

export interface ToastAction {
  label: string;
  onClick(): void;
}

export interface SuccessOptions {
  /** Leave an attention toast on screen: it is about something else. */
  keepAttention?: boolean;
  /** At the lower edge, for what is seen on the home screen: the points fly up in the goal sign at the top. */
  low?: boolean;
}

export interface ToastApi {
  /** Polite, short-lived (auto-hides after 2.5 s). */
  success(msg: string, options?: SuccessOptions): void;
  /** Assertive and persistent until dismissed or its action is used. */
  attention(msg: string, action?: ToastAction): number;
  /** Removes the attention toast (its action belongs to something that is gone); with an id (from `attention`) only that one. */
  dismiss(id?: number): void;
}

export const ToastContext = createContext<ToastApi | null>(null);

export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error('useToast must be used inside <ToastProvider>');
  return api;
}
