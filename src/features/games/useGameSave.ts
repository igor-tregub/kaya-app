import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { AppState } from '../../../shared/types';
import { useNavigate } from 'react-router';
import { useToast } from '../../components/toast-context';
import { prepareToSpeak } from '../../lib/speech';
import { useOutbox } from '../../outbox/outboxContext';
import { useQuizGate } from '../quiz/QuizProvider';
import { gameDraft, same, type Saved, type SavedGame } from './gameDraft';

export interface GameSaveOptions<G extends SavedGame> {
  game: G;
  /** The saved one as it is in the state. */
  saved: Saved<G>;
  /** Leaves out what this version of the app doesn't know. */
  known: (value: Saved<G>) => Saved<G>;
  savedMessage: string;
}

/**
 * What a game works on, and all about keeping it: the draft on the device, saving, leaving. A save goes into the
 * outbox, which sends it, now or when the internet is back: for her it is saved at once, with or without internet.
 */
export function useGameSave<G extends SavedGame>({ game, saved, known, savedMessage }: GameSaveOptions<G>) {
  type T = Saved<G>;
  const navigate = useNavigate();
  const toast = useToast();
  const outbox = useOutbox();
  const client = useQueryClient();
  const { afterSave } = useQuizGate();
  const draft = useMemo(() => gameDraft(game), [game]);

  /** What she finds when the game opens on this saved one. */
  const beginWith = (base: T) => {
    const start = known(base);
    return { base, start, value: draft.read(base)?.value ?? start };
  };
  const [opened, setOpened] = useState(() => beginWith(saved));
  const { base, start } = opened;
  const [value, setValue] = useState<T>(opened.value);
  const changed = !same(value, start);
  useEffect(() => {
    if (changed) draft.write({ base, value });
    else draft.clear();
  }, [draft, base, value, changed]);

  const [saving, setSaving] = useState(false);
  const busy = useRef(false);

  // The game may have opened on the remembered home. Until she has done something, a newer saved one (from another
  // device) takes its place; after that, the state doesn't touch her work.
  const untouched = value === opened.value;
  useEffect(() => {
    if (!untouched || busy.current || same(saved, base)) return;
    const next = beginWith(saved);
    setOpened(next);
    setValue(next.value);
  }, [saved]);

  const save = () => {
    if (busy.current) return;
    // Still inside her tap; the quiz that follows begins without one.
    prepareToSpeak();
    busy.current = true;
    setSaving(true);
    if (game === 'tree') {
      // The tree is joined with the server's later, from the one the server last had: the game may have opened on a
      // waiting tree of hers that never got there. (A waiting tree's own base is kept by the outbox.)
      const server = client.getQueryData<AppState>(['state'])?.tree ?? (base as Saved<'tree'>);
      outbox.add({ kind: 'tree', base: server, value: value as Saved<'tree'> });
    } else outbox.add({ kind: 'character', value: value as Saved<'character'> });
    draft.clear();
    // Before the way home, so that the quiz is there at once.
    afterSave();
    void navigate('/');
    toast.success(savedMessage, { keepAttention: true, low: true });
  };

  /** Home without saving. */
  const leave = () => {
    draft.clear();
    void navigate('/');
  };

  return { value, setValue, changed, saving, save, leave };
}

export type GameSave = Pick<ReturnType<typeof useGameSave>, 'changed' | 'saving' | 'save' | 'leave'>;
