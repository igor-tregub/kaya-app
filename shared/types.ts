import type { Tree } from './tree';

export type { HangingItem, Tree } from './tree';

export type RouteSnapshot = { routeTypeId: string; name: string; points: number; perRoutes: number; count: number };

export type ActivityDetails = { kind: 'flat'; points: number } | { kind: 'routes'; routes: RouteSnapshot[] };

export type ActivityDto = {
  id: string;
  activityTypeId: string;
  key: string;
  name: string;
  emoji: string;
  date: string;
  points: number;
  details: ActivityDetails;
  createdAt: number;
};

export type RouteTypeDto = { id: string; name: string; points: number; perRoutes: number; archived: boolean };

export type ActivityTypeDto = {
  id: string;
  key: string;
  name: string;
  emoji: string;
  kind: 'flat' | 'routes';
  points: number | null;
  routes: RouteTypeDto[];
};

export type GoalDto = { name: string; cost: number };

export type Character = {
  name: string;
  hat: string | null;
  glasses: string | null;
  dress: string | null;
  shoes: string | null;
};

export type AppState = {
  child: { id: string; name: string };
  balance: number;
  goal: GoalDto | null;
  /** At most 15, newest first. */
  recent: ActivityDto[];
  activityTypes: ActivityTypeDto[];
  needsDailyQuiz: boolean;
  character: Character;
  tree: Tree;
  wordsMastered: number;
  pinIsSet: boolean;
};
