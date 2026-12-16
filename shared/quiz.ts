export type Theme =
  | 'animals'
  | 'food'
  | 'clothes'
  | 'christmas'
  | 'sport'
  | 'home'
  | 'toys'
  | 'nature'
  | 'transport'
  | 'school';

/** One row of words.json: a word and where its picture comes from. */
export type WordEntry = {
  id: string;
  word: string;
  theme: Theme;
  /** Folder name in microsoft/fluentui-emoji, e.g. "Dog"; null for hand-drawn pictures. */
  fluent: string | null;
  source: 'fluent' | 'custom' | null;
  /** Replaces "Pick a <word>", e.g. "Pick the glasses". */
  prompt?: string;
  /** Replaces "This is a <word>", e.g. "These are glasses". Required with prompt. */
  reveal?: string;
  /** "/quiz/<id>.svg" once the file exists. */
  image: string | null;
};
