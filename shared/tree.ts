// Types only. The item catalog and limits arrive in Task 17, which narrows the ids.
export type HangingItem = { uid: string; x: number; y: number; size: 'small' | 'large' } & (
  | { kind: 'bubble'; pattern: string; colors: string[] }
  | { kind: 'ornament'; ornament: string }
);

export type Tree = {
  star: string | null;
  hanging: HangingItem[];
  tinsel: (string | null)[];
  garland: (string | null)[];
};
