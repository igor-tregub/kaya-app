import { type MutableRefObject, useRef } from 'react';

/**
 * A record that may already be stored on the server: its save ended without an answer (timeout, offline,
 * 5xx). The draft outlives the sheet, so closing and reopening resumes with the same clientId and content
 * instead of recording the activity a second time. It exists until a save succeeds.
 */
export interface RecordDraft {
  clientId: string;
  typeId: string | null;
  date: string;
  counts: Record<string, number>;
  /** The balance at the first attempt, for the bonus quiz. */
  balanceBefore: number;
}

export type RecordDraftRef = MutableRefObject<RecordDraft | null>;

export function useRecordDraft(): RecordDraftRef {
  return useRef<RecordDraft | null>(null);
}
