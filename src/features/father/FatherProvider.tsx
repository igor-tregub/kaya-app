import { useQueryClient } from '@tanstack/react-query';
import { createContext, type ReactNode, useContext, useEffect, useLayoutEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { useNavigate } from 'react-router';
import { setFatherTokenSource } from '../../lib/api';
import { FatherModeBar } from './FatherModeBar';
import { createFatherSession, type FatherSession } from './fatherSession';
import { PinPad } from './PinPad';
import { useAutoExit } from './useAutoExit';

export interface FatherApi extends Pick<FatherSession, 'enter' | 'setupPin' | 'exit' | 'requirePin' | 'cancelPin' | 'call'> {
  active: boolean;
  /** The PinPad is open. */
  asking: boolean;
  token: string | null;
}

const FatherContext = createContext<FatherApi | null>(null);

/** Father mode for the whole app: the session, the bar at the top and the PinPad. Inside the router. */
export function FatherProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  const navigate = useNavigate();
  const [session] = useState(createFatherSession);
  const { token, asking } = useSyncExternalStore(session.subscribe, session.getState);
  const active = token !== null;

  useLayoutEffect(() => {
    setFatherTokenSource(() => session.getState().token);
    return () => setFatherTokenSource(() => null);
  }, [session]);

  useAutoExit(active, session.exit);

  // What only Dad may see does not stay in memory after he leaves.
  useEffect(() => {
    if (!active) client.removeQueries({ queryKey: ['father'] });
  }, [active, client]);

  const api = useMemo<FatherApi>(() => {
    const { enter, setupPin, exit, requirePin, cancelPin, call } = session;
    return { active: token !== null, asking, token, enter, setupPin, exit, requirePin, cancelPin, call };
  }, [session, token, asking]);

  const done = () => {
    session.exit();
    void navigate('/', { replace: true });
  };

  return (
    <FatherContext.Provider value={api}>
      {active && <FatherModeBar onDone={done} />}
      {children}
      {asking && <PinPad enter={session.enter} setupPin={session.setupPin} onClose={session.cancelPin} />}
    </FatherContext.Provider>
  );
}

export function useFather(): FatherApi {
  const api = useContext(FatherContext);
  if (!api) throw new Error('useFather must be used inside <FatherProvider>');
  return api;
}
