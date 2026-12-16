import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useToast } from '../../components/toast-context';
import { ApiError, OfflineError } from '../../lib/api';
import { useSaveGame } from '../../state/useAppState';
import { useQuizGate } from '../quiz/QuizProvider';
import { usePendingSave } from '../record/PendingSaveProvider';
import { TRY_AGAIN } from '../record/pendingSave';
import { gameDraft, same, type Saved, type SavedGame } from './gameDraft';

/** More saves in a row without an answer are not told apart. */
const MAX_SENT = 3;

export interface GameSaveOptions<G extends SavedGame> {
  game: G;
  /** The saved one as it is in the state. */
  saved: Saved<G>;
  /** Leaves out what this version of the app doesn't know. */
  known: (value: Saved<G>) => Saved<G>;
  savedMessage: string;
}

/** What a game works on, and all about keeping it: the draft on the device, saving, trying again, leaving. */
export function useGameSave<G extends SavedGame>({ game, saved, known, savedMessage }: GameSaveOptions<G>) {
  type T = Saved<G>;
  const navigate = useNavigate();
  const toast = useToast();
  const client = useQueryClient();
  const { store: activitySaves } = usePendingSave();
  const { afterSave } = useQuizGate();
  const { mutateAsync: send } = useSaveGame(game);
  const draft = useMemo(() => gameDraft(game), [game]);

  /** What she finds when the game opens on this saved one. */
  const beginWith = (base: T) => {
    const found = draft.read(base);
    const start = known(base);
    return { base, start, value: found?.value ?? start, sent: found?.sent ?? draft.readRestore()?.sent ?? [] };
  };
  const [opened, setOpened] = useState(() => beginWith(saved));
  const { base, start } = opened;
  const [value, setValue] = useState<T>(opened.value);
  // Those that may or may not have reached the server: a save without an answer, now or before.
  const sent = useRef<T[]>(opened.sent);
  const changed = !same(value, start);
  useEffect(() => {
    if (changed || sent.current.length > 0) draft.write({ base, sent: sent.current, value });
    else draft.clear();
  }, [draft, base, value, changed]);

  const [saving, setSaving] = useState(false);
  const busy = useRef(false);

  // The game may have opened on the remembered home. Until she has done something, a newer saved one (from another
  // device) takes its place, or her save would overwrite it; after that, an answer of the server doesn't touch her work.
  const untouched = value === opened.value;
  useEffect(() => {
    if (!untouched || busy.current || same(saved, base)) return;
    const next = beginWith(saved);
    sent.current = next.sent;
    setOpened(next);
    setValue(next.value);
  }, [saved]);

  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
    };
  }, []);
  // The game takes away its own warning only. An activity that isn't saved yet may have one, too: it comes back.
  const warning = useRef<number | null>(null);
  const dropWarning = useCallback(() => {
    if (warning.current === null) return;
    toast.dismiss(warning.current);
    warning.current = null;
    activitySaves.remind();
  }, [toast, activitySaves]);
  useEffect(() => dropWarning, [dropWarning]);

  const save = async () => {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    dropWarning();
    // Written down before it is sent: the app may be closed while it waits.
    const before = sent.current;
    sent.current = [...before, value].slice(-MAX_SENT);
    draft.write({ base, sent: sent.current, value });
    draft.clearRestore();
    try {
      await send(value);
      draft.clear();
      if (here.current) void navigate('/');
      toast.success(savedMessage, { keepAttention: true, low: true });
      afterSave();
    } catch (error) {
      busy.current = false;
      // Our own API said no: that one is certainly not stored.
      if (error instanceof ApiError && error.status < 500) sent.current = before;
      if (!here.current) return;
      setSaving(false);
      warning.current = toast.attention(error instanceof OfflineError ? 'No internet.' : 'Something went wrong.', {
        label: TRY_AGAIN,
        onClick: () => void latestSave.current(),
      });
    }
  };
  // She can go on playing before she tries again.
  const latestSave = useRef(save);
  latestSave.current = save;

  /** Home without saving. */
  const leave = () => {
    draft.clear();
    if (sent.current.length > 0) {
      draft.writeRestore(start, sent.current);
      void client.invalidateQueries({ queryKey: ['state'] });
    }
    void navigate('/');
  };

  return { value, setValue, changed, saving, save: () => void save(), leave };
}

export type GameSave = Pick<ReturnType<typeof useGameSave>, 'changed' | 'saving' | 'save' | 'leave'>;
