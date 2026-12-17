import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { isModalOpen } from '../components/useModal';
import { useFather } from '../features/father/FatherProvider';
import { useQuizGate } from '../features/quiz/QuizProvider';
import { usePendingSave } from '../features/record/PendingSaveProvider';
import type { Updates } from './updates';

/** Lets a new version take over at a quiet moment, so that nothing ever reloads under her hands. Mounted once. */
export function AppUpdater({ updates }: { updates: Updates }) {
  const { pathname } = useLocation();
  const { active, asking } = useFather();
  const { showing, straight } = useQuizGate();
  const { sending } = usePendingSave();
  const quiet = pathname === '/' && !active && !asking && !showing && !straight && !sending;

  useEffect(() => {
    const startIfQuiet = () => {
      if (updates.mayStart(quiet && !isModalOpen())) updates.start();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') return;
      updates.opened();
      updates.check();
      startIfQuiet();
    };
    startIfQuiet();
    const unsubscribe = updates.subscribe(startIfQuiet);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      unsubscribe();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [updates, quiet]);

  useEffect(() => {
    document.addEventListener('pointerdown', updates.touched, true);
    document.addEventListener('keydown', updates.touched, true);
    return () => {
      document.removeEventListener('pointerdown', updates.touched, true);
      document.removeEventListener('keydown', updates.touched, true);
    };
  }, [updates]);

  return null;
}
