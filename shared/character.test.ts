import { clothes, clothesLabel, slots } from './catalog';
import { type Character, knownCharacter, readCharacter, STARTER_OUTFIT, storeCharacter, validateCharacter } from './character';

const nothing: Character = { hat: null, glasses: null, dress: null, shoes: null };

it('has 12 different things of each kind', () => {
  expect(slots).toEqual(['hat', 'glasses', 'dress', 'shoes']);
  for (const slot of slots) expect(new Set(clothes[slot]).size, slot).toBe(12);
});

it('names things as they are spoken', () => {
  expect(clothesLabel('hat', 'santa-hat')).toBe('santa hat');
  expect(clothesLabel('glasses', 'round')).toBe('round glasses');
  expect(clothesLabel('glasses', 'cat-eye')).toBe('cat eye glasses');
  expect(clothesLabel('glasses', 'sunglasses')).toBe('sunglasses');
  expect(clothesLabel('glasses', 'ski-goggles')).toBe('ski goggles');
  expect(clothesLabel('glasses', 'monocle')).toBe('monocle');
});

describe('validateCharacter', () => {
  it('accepts every item, nothing at all, and the starter outfit; unknown fields are dropped', () => {
    for (const slot of slots) {
      for (const id of clothes[slot]) {
        const character = { ...nothing, [slot]: id };
        expect(validateCharacter(character)).toEqual({ ok: true, character });
      }
    }
    expect(validateCharacter({ ...nothing, name: 'x', v: 1 })).toEqual({ ok: true, character: nothing });
    expect(validateCharacter(STARTER_OUTFIT)).toEqual({ ok: true, character: STARTER_OUTFIT });
  });

  it.each([
    ['an unknown hat', { ...nothing, hat: 'banana' }, 'unknown_item'],
    ['a dress as a hat', { ...nothing, hat: 'tutu' }, 'unknown_item'],
    ['a word every object knows', { ...nothing, hat: 'constructor' }, 'unknown_item'],
    ['a number', { ...nothing, shoes: 3 }, 'invalid_body'],
    ['a missing slot', { hat: null, glasses: null, dress: null }, 'invalid_body'],
    ['no object', null, 'invalid_body'],
    ['a list', [], 'invalid_body'],
  ])('refuses %s', (_, body, error) => {
    expect(validateCharacter(body)).toEqual({ ok: false, error });
  });
});

it('leaves out what this version does not know', () => {
  const saved = { ...STARTER_OUTFIT, hat: 'hat-of-tomorrow' } as unknown as Character;
  expect(knownCharacter(saved)).toEqual({ ...STARTER_OUTFIT, hat: null });
  expect(knownCharacter(STARTER_OUTFIT)).toEqual(STARTER_OUTFIT);
});

it('tells "never saved" from "saved with nothing on"', () => {
  expect(readCharacter('{"name":"","hat":null,"glasses":null,"dress":null,"shoes":null}')).toEqual(STARTER_OUTFIT);
  expect(readCharacter(storeCharacter(nothing))).toEqual(nothing);
  const crown: Character = { ...nothing, hat: 'crown' };
  expect(readCharacter(storeCharacter(crown))).toEqual(crown);
});
