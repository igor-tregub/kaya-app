import type { Character } from '../../../shared/types';

/**
 * What the doll wears on the home screen and in the quiz while the saved character has no items at all. Display only, never saved.
 * Dress-up does not exist yet, so she could not be dressed otherwise: remove this once the
 * character game is registered in features/registry.ts (Task 20).
 */
const STARTER_OUTFIT = { hat: 'santa-hat', glasses: null, dress: 'winter-coat', shoes: 'fluffy-boots' };

export function withStarterOutfit(character: Character): Character {
  const undressed = !character.hat && !character.glasses && !character.dress && !character.shoes;
  return undressed ? { ...character, ...STARTER_OUTFIT } : character;
}
