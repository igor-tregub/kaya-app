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
/** Words practised at a time: few enough that each comes back within days. */
export const PRACTICE_GROUP_SIZE = 30;
/** This share of the questions repeats mastered words, so they are not forgotten. */
const REPEAT_SHARE = 1 / 6;

export function playableWords(all: WordEntry[]): QuizWord[] {
  return all.flatMap(({ id, word, theme, prompt, reveal, image }) =>
    image === null ? [] : [{ id, word, theme, prompt, reveal, image }],
  );
}

const withArticle = (word: string) => `${/^[aeiou]/i.test(word) ? 'an' : 'a'} ${word}`;

export const promptFor = (w: QuizWord): string => w.prompt ?? `Pick ${withArticle(w.word)}`;
export const revealFor = (w: QuizWord): string => w.reveal ?? `This is ${withArticle(w.word)}`;

/** How often a word is asked compared with others in the same group. */
export function wordWeight(p: WordProgress | undefined): number {
  if (!p) return 3;
  if (isForgotten(p)) return 5;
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

/** Got wrong the last time it was asked. */
const isForgotten = (p: WordProgress) => p.streak === 0 && p.wrongCount > 0;

/**
 * The ids of the words she is learning now. Words she has started come first; the rest are new ones, the first
 * of every theme, then the second, and so on (the list has the easier words first). It follows from her progress
 * alone, so it stays the same from day to day until she masters a word and the next one takes its place.
 */
export function practiceGroup(all: QuizWord[], progress: ReadonlyMap<string, WordProgress>): Set<string> {
  const placeInTheme = new Map<string, number>();
  const seen = new Map<Theme, number>();
  for (const { id, theme } of all) {
    const place = seen.get(theme) ?? 0;
    placeInTheme.set(id, place);
    seen.set(theme, place + 1);
  }
  const isStarted = (w: QuizWord) => (progress.has(w.id) ? 0 : 1);
  return new Set(
    all
      .filter((w) => {
        const p = progress.get(w.id);
        return !p || p.masteredAt === null || isForgotten(p);
      })
      .sort((a, b) => isStarted(a) - isStarted(b) || placeInTheme.get(a.id)! - placeInTheme.get(b.id)!)
      .slice(0, PRACTICE_GROUP_SIZE)
      .map((w) => w.id),
  );
}

/**
 * `words`: all that can be shown, at least 4; the wrong cards come from them. The answer comes from the practice
 * group, or now and then from the mastered words. `recentIds`: the words asked so far, oldest first.
 */
export function pickQuestion(
  words: QuizWord[],
  practice: ReadonlySet<string>,
  progress: ReadonlyMap<string, WordProgress>,
  recentIds: string[],
  rng: () => number,
): Question {
  const learning = words.filter((w) => practice.has(w.id));
  const mastered = words.filter((w) => !practice.has(w.id) && (progress.get(w.id)?.masteredAt ?? null) !== null);
  const repeat = mastered.length > 0 && (learning.length === 0 || rng() < REPEAT_SHARE);
  const group = repeat ? mastered : learning.length > 0 ? learning : words;

  const recent = new Set(recentIds.slice(-RECENT_COUNT));
  const fresh = group.filter((w) => !recent.has(w.id));
  const candidates = fresh.length >= OPTION_COUNT ? fresh : group;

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
