import type { ComponentType } from 'react';

export interface GameModule {
  id: string;
  title: string;
  emoji: string;
  path: string;
  /** Its screen, loaded on demand. */
  load: () => Promise<{ default: ComponentType }>;
}

/** Games and exercises on the home screen and under /game/:id. Dress-up comes with Task 20. */
export const games: GameModule[] = [
  { id: 'tree', title: 'Christmas tree', emoji: '🎄', path: '/game/tree', load: () => import('./tree/TreeEditor') },
];

/** Quiz questions after saving an activity, and per day when the daily quiz is due. */
export const QUIZ_TARGET_AFTER_SAVE = 3;
export const QUIZ_TARGET_DAILY = 10;
