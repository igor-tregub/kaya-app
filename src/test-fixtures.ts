import { STARTER_OUTFIT } from '../shared/character';
import type { ActivityDto, AppState } from '../shared/types';

export function makeActivity(overrides: Partial<ActivityDto> = {}): ActivityDto {
  return {
    id: 'a-1',
    activityTypeId: 'at-english',
    key: 'english',
    name: 'English',
    emoji: '📚',
    date: '2026-12-11',
    points: 2,
    details: { kind: 'flat', points: 2 },
    createdAt: 0,
    ...overrides,
  };
}

/** A complete /api/state answer with nothing recorded yet. */
export function makeState(overrides: Partial<AppState> = {}): AppState {
  return {
    child: { id: 'child-1', name: '' },
    balance: 0,
    goal: null,
    recent: [],
    activityTypes: [],
    needsDailyQuiz: false,
    character: STARTER_OUTFIT,
    tree: { star: null, hanging: [], tinsel: [null, null, null], garland: [null, null, null] },
    wordsMastered: 0,
    pinIsSet: false,
    ...overrides,
  };
}
