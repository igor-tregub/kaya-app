import type { ComponentType, LazyExoticComponent } from 'react';
import type { AppState } from '../../shared/types';

export interface GameModule {
  id: string;
  title: string;
  emoji: string;
  path: string;
  Editor: LazyExoticComponent<ComponentType>;
  Preview: ComponentType<{ state: AppState }>;
}

/** Games and exercises on the home screen and under /game/:id. Empty until Tasks 18 and 20. */
export const games: GameModule[] = [];

/** Quiz questions after saving an activity, and per day when the daily quiz is due. */
export const QUIZ_TARGET_AFTER_SAVE = 3;
export const QUIZ_TARGET_DAILY = 10;
