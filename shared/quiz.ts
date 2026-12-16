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

/** A word that can be shown: it has a picture. */
export type QuizWord = { id: string; word: string; theme: Theme; prompt?: string; reveal?: string; image: string };

export type WordProgress = {
  wordId: string;
  /** Right answers in a row. */
  streak: number;
  correctCount: number;
  wrongCount: number;
  /** When it was mastered first; a later wrong answer does not take it back. */
  masteredAt: number | null;
};

export type Question = {
  answer: QuizWord;
  /** Exactly 4, shuffled, the answer among them. */
  options: QuizWord[];
  prompt: string;
};

const OPTION_COUNT = 4;
const RECENT_COUNT = 5;
const MASTERED_STREAK = 3;

export function playableWords(all: WordEntry[]): QuizWord[] {
  return all.flatMap(({ id, word, theme, prompt, reveal, image }) =>
    image === null ? [] : [{ id, word, theme, prompt, reveal, image }],
  );
}

const withArticle = (word: string) => `${/^[aeiou]/i.test(word) ? 'an' : 'a'} ${word}`;

export const promptFor = (w: QuizWord): string => w.prompt ?? `Pick ${withArticle(w.word)}`;
export const revealFor = (w: QuizWord): string => w.reveal ?? `This is ${withArticle(w.word)}`;

/** How often a word is asked compared with others. */
export function wordWeight(p: WordProgress | undefined): number {
  if (!p) return 3;
  if (p.streak === 0 && p.wrongCount > 0) return 5;
  return p.masteredAt === null ? 3 : 1;
}

function shuffle<T>(items: T[], rng: () => number): T[] {
  const list = [...items];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

/** `recentIds`: the words asked so far, oldest first. Needs at least 4 words. */
export function pickQuestion(
  words: QuizWord[],
  progress: ReadonlyMap<string, WordProgress>,
  recentIds: string[],
  rng: () => number,
): Question {
  const recent = new Set(recentIds.slice(-RECENT_COUNT));
  const fresh = words.filter((w) => !recent.has(w.id));
  const candidates = fresh.length >= OPTION_COUNT ? fresh : words;

  const weights = candidates.map((w) => wordWeight(progress.get(w.id)));
  let at = rng() * weights.reduce((sum, weight) => sum + weight, 0);
  let index = 0;
  while (index < candidates.length - 1 && at >= weights[index]) at -= weights[index++];
  const answer = candidates[index];

  const others = shuffle(words.filter((w) => w.id !== answer.id), rng);
  const sameTheme = others.filter((w) => w.theme === answer.theme);
  const otherThemes = others.filter((w) => w.theme !== answer.theme);
  const wrong = [...sameTheme, ...otherThemes].slice(0, OPTION_COUNT - 1);

  return { answer, options: shuffle([answer, ...wrong], rng), prompt: promptFor(answer) };
}

export function applyAnswer(p: WordProgress | undefined, wordId: string, correct: boolean, now: number): WordProgress {
  const { correctCount, wrongCount, streak, masteredAt } = p ?? {
    correctCount: 0,
    wrongCount: 0,
    streak: 0,
    masteredAt: null,
  };
  if (!correct) return { wordId, streak: 0, correctCount, wrongCount: wrongCount + 1, masteredAt };
  return {
    wordId,
    streak: streak + 1,
    correctCount: correctCount + 1,
    wrongCount,
    masteredAt: masteredAt ?? (streak + 1 >= MASTERED_STREAK ? now : null),
  };
}
