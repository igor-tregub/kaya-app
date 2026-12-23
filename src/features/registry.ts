import type { ComponentType } from 'react';

export interface GameModule {
  id: string;
  title: string;
  emoji: string;
  path: string;
  /** Its screen, loaded on demand. */
  load: () => Promise<{ default: ComponentType }>;
}

/** Games and exercises on the home screen and under /game/:id. */
export const games: GameModule[] = [
  { id: 'tree', title: 'Christmas tree', emoji: '🎄', path: '/game/tree', load: () => import('./tree/TreeEditor') },
  { id: 'character', title: 'Dress up', emoji: '👗', path: '/game/character', load: () => import('./dressup/DressUpEditor') },
];

/** Quiz questions after saving an activity, and per day when the daily quiz is due. */
export const QUIZ_TARGET_AFTER_SAVE = 3;
export const QUIZ_TARGET_DAILY = 10;
/** Right answers in a lesson she starts herself with the English button. */
export const QUIZ_TARGET_OWN = 10;
