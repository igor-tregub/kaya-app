import { useQueryClient } from '@tanstack/react-query';
import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import { useToast } from '../../components/toast-context';
import { useRecordActivity } from '../../state/useAppState';
import { createPendingSaveStore, type PendingSaveState, type PendingSaveStore } from './pendingSave';

interface PendingSaveApi extends PendingSaveState {
  store: PendingSaveStore;
}

const PendingSaveContext = createContext<PendingSaveApi | null>(null);

/** Mounted above the router: an activity being saved belongs to the app, not to the sheet that started it. */
export function PendingSaveProvider({ children }: { children: ReactNode }) {
  const toast = useToast();
  const client = useQueryClient();
  const { mutateAsync } = useRecordActivity();
  const [store] = useState(() =>
    createPendingSaveStore({
      send: mutateAsync,
      toast,
      refreshState: () => void client.invalidateQueries({ queryKey: ['state'] }),
    }),
  );
  const [state, setState] = useState(store.getState);
  useEffect(() => store.connect(setState), [store]);

  const api = useMemo(() => ({ ...state, store }), [state, store]);
  return <PendingSaveContext.Provider value={api}>{children}</PendingSaveContext.Provider>;
}

export function usePendingSave(): PendingSaveApi {
  const api = useContext(PendingSaveContext);
  if (!api) throw new Error('usePendingSave must be used inside <PendingSaveProvider>');
  return api;
}
