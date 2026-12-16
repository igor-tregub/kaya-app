import {
  applyAnswer,
  pickQuestion,
  playableWords,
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

describe('pickQuestion', () => {
  const animals = ['dog', 'cat', 'cow', 'pig', 'fox', 'owl', 'bee', 'ant', 'bat', 'hen'].map((id) => word(id));
  const food = ['egg', 'pie', 'pear', 'milk'].map((id) => word(id, 'food'));

  it('offers the answer and three other words of its theme, in changing order', () => {
    const rng = seeded(1);
    const places = new Set<number>();
    for (let i = 0; i < 300; i++) {
      const q = pickQuestion([...animals, ...food], none, [], rng);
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
      const q = pickQuestion(words, none, [], rng);
      expect(new Set(ids(q.options)).size).toBe(4);
      if (q.answer.theme === 'animals') expect(ids(q.options)).toEqual(expect.arrayContaining(['dog', 'cat']));
    }
  });

  it('does not ask the last 5 words again', () => {
    const rng = seeded(3);
    const recent = ['ant', 'dog', 'cat', 'cow', 'pig', 'fox'];
    const asked = new Set(Array.from({ length: 500 }, () => pickQuestion(animals, none, recent, rng).answer.id));
    for (const id of recent.slice(1)) expect(asked).not.toContain(id);
    expect(asked).toContain('ant');
  });

  it('allows recent words again when fewer than 4 others are left', () => {
    const rng = seeded(4);
    const words = animals.slice(0, 5);
    const asked = new Set(Array.from({ length: 200 }, () => pickQuestion(words, none, ['dog', 'cat'], rng).answer.id));
    expect(asked).toContain('dog');
  });

  it('asks a wrongly answered word about 5 times as often as a mastered one', () => {
    const rng = seeded(5);
    const known = new Map([
      ['dog', progress('dog', { wrongCount: 1 })],
      ['cat', progress('cat', { streak: 3, masteredAt: 1 })],
    ]);
    const count: Record<string, number> = { dog: 0, cat: 0 };
    for (let i = 0; i < 10_000; i++) {
      const { id } = pickQuestion(animals, known, [], rng).answer;
      if (id in count) count[id]++;
    }
    expect(count.dog / count.cat).toBeGreaterThan(4);
    expect(count.dog / count.cat).toBeLessThan(6);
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
