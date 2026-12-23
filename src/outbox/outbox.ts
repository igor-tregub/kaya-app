import { type Character, validateCharacter } from '../../shared/character';
import { type Tree, validateTree } from '../../shared/tree';
import { ApiError } from '../lib/api';

export const OUTBOX_KEY = 'kaya.outbox';
/** Older trees of hers than these are not told apart from another device's. */
const MAX_TRIED = 3;

export type AnswerEntry = {
  id: string;
  kind: 'answer';
  wordId: string;
  correct: boolean;
  at: number;
};
export type OutboxEntry =
  | { id: string; kind: 'character'; value: Character }
  /** `tried`: trees of hers it replaced, which may have arrived although no answer said so. */
  | { id: string; kind: 'tree'; base: Tree; value: Tree; tried?: Tree[] }
  | AnswerEntry;
/** What a screen adds: the id is the outbox's business. */
type WithoutId<E> = E extends unknown ? Omit<E, 'id'> : never;
export type NewEntry = WithoutId<OutboxEntry>;
type Waiting = { character: Character; tree: Tree };

export type Outbox = ReturnType<typeof createOutbox>;

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const character = (value: unknown) => {
  const result = validateCharacter(value);
  return result.ok ? result.character : null;
};
const tree = (value: unknown) => {
  const result = validateTree(value);
  return result.ok ? result.tree : null;
};

/** One stored entry, checked by hand; null if anything about it is wrong. */
function readEntry(value: unknown): OutboxEntry | null {
  if (!isRecord(value) || typeof value.id !== 'string') return null;
  const { id } = value;
  if (value.kind === 'character') {
    const doll = character(value.value);
    return doll && { id, kind: 'character', value: doll };
  }
  if (value.kind === 'tree') {
    const base = tree(value.base);
    const mine = tree(value.value);
    const tried = Array.isArray(value.tried) ? value.tried.map(tree).filter((one) => one !== null) : [];
    return base && mine && { id, kind: 'tree', base, value: mine, tried };
  }
  if (value.kind === 'answer') {
    const { wordId, correct, at } = value;
    if (typeof wordId !== 'string' || typeof correct !== 'boolean' || !Number.isInteger(at)) return null;
    return { id, kind: 'answer', wordId, correct, at: at as number };
  }
  return null;
}

// Storage can be blocked, full or hold anything. Without it the outbox lives in memory, as long as the app runs.
function readStored(): OutboxEntry[] {
  try {
    const stored = JSON.parse(localStorage.getItem(OUTBOX_KEY) ?? 'null') as unknown;
    if (!isRecord(stored) || stored.v !== 1 || !Array.isArray(stored.entries)) return [];
    return stored.entries.map(readEntry).filter((entry) => entry !== null);
  } catch {
    return [];
  }
}
function writeStored(entries: OutboxEntry[]) {
  try {
    if (entries.length > 0) localStorage.setItem(OUTBOX_KEY, JSON.stringify({ v: 1, entries }));
    else localStorage.removeItem(OUTBOX_KEY);
  } catch {
    // Kept in memory only.
  }
}

/** Our own API said no for certain: sending it again can't help. */
const refused = (error: unknown) => error instanceof ApiError && error.status < 500;

/**
 * What waits on this device to be sent: saves of the doll and the tree, and quiz answers, in the order they were made.
 * Without internet, with an expired login or a server error, it waits for the next `flush`.
 */
export function createOutbox({ send }: { send: (entry: OutboxEntry) => Promise<unknown> }) {
  let entries = readStored();
  let version = 0;
  let running: Promise<void> | null = null;
  let again = false;
  const listeners = new Set<() => void>();

  function set(next: OutboxEntry[]) {
    entries = next;
    version++;
    writeStored(entries);
    listeners.forEach((listener) => listener());
  }

  async function drain() {
    while (entries.length > 0) {
      const entry = entries[0]!;
      try {
        await send(entry);
      } catch (error) {
        if (!refused(error)) return;
      }
      set(entries.filter((one) => one.id !== entry.id));
    }
  }

  function flush(): Promise<void> {
    if (running) {
      again = true;
      return running;
    }
    running = (async () => {
      do {
        again = false;
        await drain();
      } while (again);
    })().finally(() => {
      running = null;
    });
    return running;
  }

  return {
    add(entry: NewEntry) {
      const id = crypto.randomUUID();
      // A newer doll or tree replaces one that waits. If that one is on its way, it is still removed only by its own id,
      // so the newer one is sent after it.
      const before = entry.kind === 'answer' ? undefined : entries.find((one) => one.kind === entry.kind);
      if (before?.kind === 'tree' && entry.kind === 'tree') {
        const tried = [...(before.tried ?? []), before.value].slice(-MAX_TRIED);
        set(entries.map((one) => (one === before ? { ...entry, id, base: before.base, tried } : one)));
      } else if (before) {
        set(entries.map((one) => (one === before ? ({ ...entry, id } as OutboxEntry) : one)));
      } else {
        set([...entries, { ...entry, id } as OutboxEntry]);
      }
      void flush();
    },
    flush,
    /** The newest doll or tree that hasn't arrived yet. */
    waiting<K extends keyof Waiting>(kind: K): Waiting[K] | null {
      const found = entries.findLast((one) => one.kind === kind);
      return found && found.kind !== 'answer' ? (found.value as Waiting[K]) : null;
    },
    count: () => entries.length,
    answers: (): AnswerEntry[] => entries.filter((one) => one.kind === 'answer'),
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    version: () => version,
  };
}
