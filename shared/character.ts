import { clothes, type ClothesId, type Slot, slots } from './catalog';

/** What the doll wears. */
export type Character = { [S in Slot]: ClothesId<S> | null };

/** What she wears until Kaya has saved something. */
export const STARTER_OUTFIT: Character = { hat: 'santa-hat', glasses: null, dress: 'winter-coat', shoes: 'fluffy-boots' };

const isKnown = (slot: Slot, id: unknown) => id === null || (clothes[slot] as readonly unknown[]).includes(id);
const fromSlots = (read: (slot: Slot) => unknown) =>
  Object.fromEntries(slots.map((slot) => [slot, read(slot)])) as unknown as Character;

export type CharacterError = 'invalid_body' | 'unknown_item';

/** Checks a character from outside (a request, the draft on the device). The result holds known fields only. */
export function validateCharacter(c: unknown): { ok: true; character: Character } | { ok: false; error: CharacterError } {
  if (typeof c !== 'object' || c === null) return { ok: false, error: 'invalid_body' };
  const given = c as Record<string, unknown>;
  if (slots.some((slot) => given[slot] !== null && typeof given[slot] !== 'string')) return { ok: false, error: 'invalid_body' };
  if (slots.some((slot) => !isKnown(slot, given[slot]))) return { ok: false, error: 'unknown_item' };
  return { ok: true, character: fromSlots((slot) => given[slot]) };
}

/** Saved clothes without those this version of the app doesn't know, so that the rest can be changed and saved again. */
export const knownCharacter = (c: Character): Character => fromSlots((slot) => (isKnown(slot, c[slot]) ? c[slot] : null));

/** The text in the database. Its mark `v` tells "saved with nothing on" from "never saved" (the first row has none). */
export const storeCharacter = (c: Character): string => JSON.stringify({ v: 1, ...c });

export function readCharacter(json: string): Character {
  const stored = JSON.parse(json) as Character & { v?: number };
  return stored.v === undefined ? STARTER_OUTFIT : fromSlots((slot) => stored[slot] ?? null);
}
