/// <reference types="vite/types/importMeta.d.ts" />
import type { Theme, WordEntry } from './quiz';
import wordsJson from './words.json';

const words = wordsJson as WordEntry[];
const pictures = Object.keys(import.meta.glob('../public/quiz/*.svg', { query: '?raw' })).map((path) =>
  path.replace('../public', ''),
);
const customSvgs = import.meta.glob<string>('../art/quiz-custom/*.svg', { query: '?raw', import: 'default', eager: true });
const customIds = Object.keys(customSvgs).map((path) => path.replace(/^.*\/|\.svg$/g, ''));

const THEMES: Theme[] = [
  'animals', 'food', 'clothes', 'christmas', 'sport', 'home', 'toys', 'nature', 'transport', 'school',
];

describe('words.json', () => {
  it('has unique kebab-case ids and unique words', () => {
    expect(new Set(words.map((w) => w.id)).size).toBe(words.length);
    expect(new Set(words.map((w) => w.word.toLowerCase())).size).toBe(words.length);
    expect(words.filter((w) => !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(w.id))).toEqual([]);
  });

  it('has about 400 words, at least 30 in each theme', () => {
    expect(words.length).toBeGreaterThanOrEqual(380);
    expect(words.length).toBeLessThanOrEqual(420);
    const small = THEMES.filter((theme) => words.filter((w) => w.theme === theme).length < 30);
    expect(small).toEqual([]);
    expect(words.filter((w) => !THEMES.includes(w.theme))).toEqual([]);
  });

  it('has a reveal sentence for every own prompt, and the other way round', () => {
    expect(words.filter((w) => (w.prompt === undefined) !== (w.reveal === undefined))).toEqual([]);
  });

  it('points only to pictures that exist, and every picture belongs to a word', () => {
    const images = words.flatMap((w) => (w.image === null ? [] : [w.image]));
    expect(images.filter((image) => !pictures.includes(image))).toEqual([]);
    expect(pictures.filter((picture) => !images.includes(picture))).toEqual([]);
    expect(words.filter((w) => w.image !== null && w.image !== `/quiz/${w.id}.svg`)).toEqual([]);
  });

  it('marks exactly the hand-drawn words as custom', () => {
    expect(words.filter((w) => w.source === 'custom').map((w) => w.id).sort()).toEqual([...customIds].sort());
  });

  it('has hand-drawn pictures on the Fluent canvas, without text', () => {
    const wrong = Object.entries(customSvgs).filter(([, svg]) => !svg.includes('viewBox="0 0 32 32"') || /<text/.test(svg));
    expect(wrong.map(([path]) => path)).toEqual([]);
  });
});
