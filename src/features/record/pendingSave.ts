import { isRealDate, toIsoDate } from '../../../shared/dates';
import type { ActivityDto } from '../../../shared/types';
import type { ToastApi } from '../../components/toast-context';
import { ApiError, OfflineError, SignInError } from '../../lib/api';
import { prepareToSpeak } from '../../lib/speech';
import type { CreateActivityInput } from '../../state/useAppState';

export type CountedRoute = { routeTypeId: string; count: number };

/** What she is saving, as filled in on the sheet. */
export interface ActivityEntry {
  activityTypeId: string;
  date: string;
  routes?: CountedRoute[];
  /** The balance when she pressed Save, for the bonus quiz. */
  balanceBefore: number;
  /** "🧗 Climbing": names the entry even if its activity type is gone by the time it is shown again. */
  title: string;
}

/**
 * The one save the server has not answered for certain. Its content never changes: the server stores the first
 * request it sees for a clientId, so re-sending exactly this can neither double nor alter the record.
 */
export interface PendingSave extends ActivityEntry {
  clientId: string;
}

export interface PendingSaveState {
  pending: PendingSave | null;
  sending: boolean;
  /** Refused while no sheet was open. It stays in storage until a sheet has shown it. */
  refused: PendingSave | null;
  /** A toast asked for the record sheet; the app goes home and HomeScreen opens it. */
  sheetRequested: boolean;
}

/** The open record sheet, as the store sees it. */
export interface OpenSheet {
  onSaved(activity: ActivityDto, balanceBefore: number): void;
  onRefused(entry: ActivityEntry): void;
}

export const TRY_AGAIN = 'Try again 🔄';
export const STORAGE_KEY = 'kaya.pendingSave';

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const isText = (value: unknown): value is string => typeof value === 'string' && value !== '';
const isRoute = (value: unknown): value is CountedRoute =>
  isObject(value) && isText(value.routeTypeId) && Number.isInteger(value.count);

function parsePendingSave(text: string): PendingSave | null {
  const value: unknown = JSON.parse(text);
  if (!isObject(value)) return null;
  const { clientId, activityTypeId, date, routes, balanceBefore, title } = value;
  if (!isText(clientId) || !isText(activityTypeId) || !isText(date) || !isRealDate(date)) return null;
  if (routes !== undefined && !(Array.isArray(routes) && routes.every(isRoute))) return null;
  if (typeof balanceBefore !== 'number' || !isText(title)) return null;
  return { clientId, activityTypeId, date, ...(routes && { routes }), balanceBefore, title };
}

// Storage can be blocked, full or hold anything. Without it the pending save still lives in memory.
function readStored(): PendingSave | null {
  try {
    const text = localStorage.getItem(STORAGE_KEY);
    return text === null ? null : parsePendingSave(text);
  } catch {
    return null;
  }
}

function writeStored(entry: PendingSave) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entry));
  } catch {
    // Kept in memory only.
  }
}

/** Only its own entry: another tab may have stored a newer one since. */
function removeStored(clientId: string) {
  try {
    if (readStored()?.clientId === clientId) localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing could be stored either.
  }
}

const requestBody = ({ clientId, activityTypeId, date, routes }: PendingSave): CreateActivityInput => ({
  clientId,
  activityTypeId,
  date,
  ...(routes && { routes }),
});

const isRecord = (value: unknown): value is ActivityDto =>
  isObject(value) && isText(value.id) && typeof value.points === 'number';

/** Our own API said no, so nothing is stored. Any other failure leaves open whether the record exists. */
const isRefusal = (error: unknown): error is ApiError =>
  error instanceof ApiError && error.status >= 400 && error.status < 500 && typeof error.body.error === 'string';

export type PendingSaveStore = ReturnType<typeof createPendingSaveStore>;

/** Owns the pending save and all its requests. Lives above the router, so no screen change can lose it. */
export function createPendingSaveStore({
  send,
  toast,
  refreshState,
}: {
  send: (input: CreateActivityInput) => Promise<unknown>;
  toast: ToastApi;
  /** A refusal usually means the activity types on screen are out of date. */
  refreshState: () => void;
}) {
  let state: PendingSaveState = { pending: readStored(), sending: false, refused: null, sheetRequested: false };
  let listener: ((state: PendingSaveState) => void) | null = null;
  let sheet: OpenSheet | null = null;
  const savedListeners = new Set<OpenSheet['onSaved']>();

  function set(change: Partial<PendingSaveState>) {
    state = { ...state, ...change };
    listener?.(state);
  }

  const offerRetry = (msg: string) => toast.attention(msg, { label: TRY_AGAIN, onClick: () => void retry() });

  async function retry() {
    const entry = state.pending;
    if (!entry || state.sending) return;
    // Still inside her tap; the quiz that follows begins without one.
    prepareToSpeak();
    set({ sending: true });
    toast.dismiss();
    let activity: unknown;
    try {
      activity = await send(requestBody(entry));
    } catch (error) {
      if (isRefusal(error)) refuse(entry, error.code);
      else uncertain(error);
      return;
    }
    // Outside the try: a mistake in what follows a save must not look like a failed save.
    if (isRecord(activity)) saved(entry, activity);
    else uncertain(new Error('not a record'));
  }

  function saved(entry: PendingSave, activity: ActivityDto) {
    removeStored(entry.clientId);
    set({ pending: null, sending: false });
    toast.success(activity.points > 0 ? `Saved! ⭐ +${activity.points}` : 'Saved! ⭐', { low: true });
    sheet?.onSaved(activity, entry.balanceBefore);
    savedListeners.forEach((l) => l(activity, entry.balanceBefore));
  }

  function uncertain(error: unknown) {
    set({ sending: false });
    // The sign-in screen replaces everything; the entry is offered again when the app starts after it.
    if (error instanceof SignInError) return;
    offerRetry(error instanceof OfflineError ? 'No internet.' : 'Something went wrong.');
  }

  function refuse(sent: PendingSave, code: string) {
    const entry = code === 'invalid_date' ? { ...sent, date: toIsoDate(new Date()) } : sent;
    set({ pending: null, sending: false, refused: sheet ? null : entry });
    refreshState();
    if (sheet) {
      removeStored(entry.clientId);
      sheet.onRefused(entry);
      toast.attention('Something went wrong.');
    } else {
      toast.attention('Something went wrong.', { label: TRY_AGAIN, onClick: requestSheet });
    }
  }

  const requestSheet = () => set({ sheetRequested: true });

  return {
    getState: () => state,

    /** Starts reporting changes, and reminds her of a save left over from before the app was closed. */
    connect(onChange: (state: PendingSaveState) => void) {
      listener = onChange;
      onChange(state);
      if (state.pending && !state.sending) offerRetry('Not saved yet.');
      return () => {
        listener = null;
      };
    },

    /** Called after every save, with or without an open sheet. */
    subscribeSaved(listener: OpenSheet['onSaved']) {
      savedListeners.add(listener);
      return () => void savedListeners.delete(listener);
    },

    /** Freezes the entry as the pending save and sends it. With one already pending, that one is sent again. */
    save(entry: ActivityEntry) {
      if (!state.pending) {
        const pending = { clientId: crypto.randomUUID(), ...entry };
        writeStored(pending);
        set({ pending });
      }
      void retry();
    },

    retry,
    requestSheet,

    /** Shows the reminder again after another message has taken its place. */
    remind() {
      if (state.pending && !state.sending) offerRetry('Not saved yet.');
      else if (state.refused) toast.attention('Something went wrong.', { label: TRY_AGAIN, onClick: requestSheet });
    },

    /** For Dad: forgets the entry, whatever the server thinks of it. Not while a request is under way. */
    discard() {
      const entry = state.pending ?? state.refused;
      if (!entry || state.sending) return;
      removeStored(entry.clientId);
      set({ pending: null, refused: null });
      toast.dismiss();
    },

    /** Returns content that was refused while no sheet was open, for editing. */
    sheetOpened(opened: OpenSheet): ActivityEntry | null {
      sheet = opened;
      // Its action belongs to the time before the sheet; the sheet has its own buttons.
      toast.dismiss();
      const entry = state.refused;
      set({ sheetRequested: false, refused: null });
      if (entry) removeStored(entry.clientId);
      return entry;
    },

    sheetClosed() {
      sheet = null;
      if (!state.pending) toast.dismiss();
      else if (!state.sending) offerRetry('Not saved yet.');
    },
  };
}
