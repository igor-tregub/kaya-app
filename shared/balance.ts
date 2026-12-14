import type { GoalDto } from './types';

export function isGoalReady(balance: number, goal: GoalDto | null): boolean {
  return goal !== null && balance >= goal.cost;
}

/** The real balance can go below zero (an old activity edited after a present); the UI never shows that. */
export function displayBalance(balance: number): number {
  return Math.max(0, balance);
}
