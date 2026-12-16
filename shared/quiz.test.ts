import {
  applyAnswer,
  pickQuestion,
  playableWords,
  practiceGroup,
  promptFor,
  type QuizWord,
  revealFor,
  type Theme,
  type WordEntry,
  type WordProgress,
  wordWeight,
} from './quiz';

const word = (id: string, theme: Theme = 'animals', extra: Partial<QuizWord> = {}): QuizWord => ({
  id,
  word: id,
  theme,
  image: `/quiz/${id}.svg`,
  ...extra,
});
const entry = (id: string, image: string | null): WordEntry => ({
  id,
  word: id,
  theme: 'animals',
  fluent: null,
  source: null,
  image,
});
const progress = (wordId: string, p: Partial<WordProgress>): WordProgress => ({
  wordId,
  streak: 0,
  correctCount: 0,
  wrongCount: 0,
  masteredAt: null,
  ...p,
});
/** mulberry32 */
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const none = new Map<string, WordProgress>();
const ids = (words: QuizWord[]) => words.map((w) => w.id);

describe('sentences', () => {
  it('asks for a word with the right article, or with its own prompt', () => {
    expect(promptFor(word('dog'))).toBe('Pick a dog');
    expect(promptFor(word('apple'))).toBe('Pick an apple');
    expect(promptFor(word('glasses', 'clothes', { prompt: 'Pick the glasses' }))).toBe('Pick the glasses');
  });

  it('names the answer the same way', () => {
    expect(revealFor(word('dog'))).toBe('This is a dog');
    expect(revealFor(word('apple'))).toBe('This is an apple');
    expect(revealFor(word('glasses', 'clothes', { reveal: 'These are glasses' }))).toBe('These are glasses');
  });
});

describe('playableWords', () => {
  it('drops words without a picture', () => {
    expect(ids(playableWords([entry('dog', '/quiz/dog.svg'), entry('yak', null)]))).toEqual(['dog']);
  });
});

describe('wordWeight', () => {
  it('favours wrong answers, then new and half-learned words, then mastered ones', () => {
    expect(wordWeight(undefined)).toBe(3);
    expect(wordWeight(progress('a', { wrongCount: 1 }))).toBe(5);
    expect(wordWeight(progress('a', { streak: 1, wrongCount: 1 }))).toBe(3);
    expect(wordWeight(progress('a', { streak: 2 }))).toBe(3);
    expect(wordWeight(progress('a', { streak: 3, masteredAt: 1 }))).toBe(1);
  });

  it('practises a mastered word again after a wrong answer', () => {
    expect(wordWeight(progress('a', { streak: 0, wrongCount: 1, masteredAt: 1 }))).toBe(5);
  });
});

const mastered = (id: string, p: Partial<WordProgress> = {}) => progress(id, { streak: 3, correctCount: 3, masteredAt: 1, ...p });
const mapOf = (...list: WordProgress[]) => new Map(list.map((p) => [p.wordId, p]));

describe('practiceGroup', () => {
  // 20 words in each of 4 themes, in list order: animals-0, animals-1, …
  const themes: Theme[] = ['animals', 'food', 'home', 'toys'];
  const all = themes.flatMap((theme) => Array.from({ length: 20 }, (_, i) => word(`${theme}-${i}`, theme)));

  it('starts with 30 words: the first ones of every theme', () => {
    const group = practiceGroup(all, none);
    expect(group.size).toBe(30);
    for (const theme of themes) expect(group).toContain(`${theme}-0`);
    expect(group).toContain('toys-6');
    expect(group).not.toContain('toys-7');
  });

  it('stays the same while nothing is mastered', () => {
    const before = practiceGroup(all, none);
    const after = practiceGroup(all, mapOf(progress('food-2', { streak: 2 }), progress('toys-1', { wrongCount: 1 })));
    expect(after).toEqual(before);
  });

  it('lets one new word in for each mastered one', () => {
    const before = practiceGroup(all, none);
    const after = practiceGroup(all, mapOf(mastered('animals-0')));
    expect(after.size).toBe(30);
    expect(after).not.toContain('animals-0');
    expect([...after].filter((id) => !before.has(id))).toHaveLength(1);
  });

  it('keeps words she has already started, wherever they are in the list', () => {
    expect(practiceGroup(all, mapOf(progress('toys-19', { streak: 1 })))).toContain('toys-19');
  });

  it('takes a mastered word back when she got it wrong, until she gets it right', () => {
    expect(practiceGroup(all, mapOf(mastered('toys-19', { streak: 0, wrongCount: 1 })))).toContain('toys-19');
    expect(practiceGroup(all, mapOf(mastered('toys-19', { streak: 1, wrongCount: 1 })))).not.toContain('toys-19');
  });

  it('gets smaller at the very end, and empty when everything is mastered', () => {
    const known = all.map((w) => mastered(w.id));
    expect(practiceGroup(all, mapOf(...known.slice(5))).size).toBe(5);
    expect(practiceGroup(all, mapOf(...known)).size).toBe(0);
  });
});

describe('pickQuestion', () => {
  const animals = ['dog', 'cat', 'cow', 'pig', 'fox', 'owl', 'bee', 'ant', 'bat', 'hen'].map((id) => word(id));
  const food = ['egg', 'pie', 'pear', 'milk'].map((id) => word(id, 'food'));
  const everything = (words: QuizWord[]) => new Set(ids(words));
  const count = (times: number, ask: () => { answer: QuizWord }) => {
    const counts: Record<string, number> = {};
    for (let i = 0; i < times; i++) {
      const { id } = ask().answer;
      counts[id] = (counts[id] ?? 0) + 1;
    }
    return counts;
  };

  it('offers the answer and three other words of its theme, in changing order', () => {
    const rng = seeded(1);
    const places = new Set<number>();
    const words = [...animals, ...food];
    for (let i = 0; i < 300; i++) {
      const q = pickQuestion(words, everything(words), none, [], rng);
      expect(new Set(ids(q.options)).size).toBe(4);
      expect(q.options.every((o) => o.theme === q.answer.theme)).toBe(true);
      expect(q.prompt).toBe(promptFor(q.answer));
      places.add(q.options.indexOf(q.answer));
    }
    expect(places).toEqual(new Set([0, 1, 2, 3]));
  });

  it('tops up from other themes when a theme is too small', () => {
    const rng = seeded(2);
    const words = [word('dog'), word('cat'), ...food];
    for (let i = 0; i < 100; i++) {
      const q = pickQuestion(words, everything(words), none, [], rng);
      expect(new Set(ids(q.options)).size).toBe(4);
      if (q.answer.theme === 'animals') expect(ids(q.options)).toEqual(expect.arrayContaining(['dog', 'cat']));
    }
  });

  it('asks only words of the practice group, with wrong cards from all words', () => {
    const rng = seeded(6);
    const shown = new Set<string>();
    const group = new Set(['dog', 'cat', 'cow', 'pig', 'fox', 'owl']);
    const asked = count(500, () => {
      const q = pickQuestion(animals, group, none, [], rng);
      q.options.forEach((o) => shown.add(o.id));
      return q;
    });
    expect(new Set(Object.keys(asked))).toEqual(group);
    expect(shown).toEqual(everything(animals));
  });

  it('does not ask the last 5 words again', () => {
    const rng = seeded(3);
    const recent = ['ant', 'dog', 'cat', 'cow', 'pig', 'fox'];
    const asked = count(500, () => pickQuestion(animals, everything(animals), none, recent, rng));
    for (const id of recent.slice(1)) expect(asked).not.toHaveProperty(id);
    expect(asked).toHaveProperty('ant');
  });

  it('allows recent words again when fewer than 4 others are left', () => {
    const rng = seeded(4);
    const words = animals.slice(0, 5);
    const asked = count(200, () => pickQuestion(words, everything(words), none, ['dog', 'cat'], rng));
    expect(asked).toHaveProperty('dog');
  });

  it('asks a wrongly answered word more often than a new one (5 to 3)', () => {
    const rng = seeded(5);
    const known = mapOf(progress('dog', { wrongCount: 1 }));
    const asked = count(20_000, () => pickQuestion(animals, everything(animals), known, [], rng));
    expect(asked.dog! / asked.cat!).toBeGreaterThan(1.4);
    expect(asked.dog! / asked.cat!).toBeLessThan(1.95);
  });

  it('repeats mastered words in about 1 of 6 questions, however many there are', () => {
    const rng = seeded(7);
    const known = Array.from({ length: 200 }, (_, i) => word(`known-${i}`, 'food'));
    const words = [...animals, ...known];
    const all = mapOf(...known.map((w) => mastered(w.id)));
    const asked = count(6000, () => pickQuestion(words, everything(animals), all, [], rng));
    const repeats = Object.entries(asked).reduce((sum, [id, n]) => sum + (id.startsWith('known') ? n : 0), 0);
    expect(repeats / 6000).toBeGreaterThan(0.14);
    expect(repeats / 6000).toBeLessThan(0.2);
  });

  it('still asks when every word is mastered, or none of the group has a picture here', () => {
    const rng = seeded(8);
    const known = mapOf(...animals.map((w) => mastered(w.id)));
    expect(pickQuestion(animals, new Set(), known, [], rng).options).toHaveLength(4);
    expect(pickQuestion(animals, new Set(['elsewhere']), none, [], rng).options).toHaveLength(4);
  });
});

describe('applyAnswer', () => {
  it('masters a word after 3 right answers in a row and keeps it mastered', () => {
    let p = applyAnswer(undefined, 'dog', true, 10);
    p = applyAnswer(p, 'dog', true, 20);
    expect(p.masteredAt).toBeNull();
    p = applyAnswer(p, 'dog', true, 30);
    expect(p).toEqual({ wordId: 'dog', streak: 3, correctCount: 3, wrongCount: 0, masteredAt: 30 });
    p = applyAnswer(p, 'dog', true, 40);
    expect(p.masteredAt).toBe(30);
    p = applyAnswer(p, 'dog', false, 50);
    expect(p).toEqual({ wordId: 'dog', streak: 0, correctCount: 4, wrongCount: 1, masteredAt: 30 });
  });

  it('starts the row again after a wrong answer', () => {
    let p = applyAnswer(undefined, 'dog', true, 1);
    p = applyAnswer(p, 'dog', true, 2);
    p = applyAnswer(p, 'dog', false, 3);
    p = applyAnswer(p, 'dog', true, 4);
    expect(p).toMatchObject({ streak: 1, masteredAt: null });
  });
});
