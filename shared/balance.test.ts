import { displayBalance, isGoalReady } from './balance';

describe('balance', () => {
  it('never displays a negative balance', () => {
    expect(displayBalance(-4)).toBe(0);
    expect(displayBalance(0)).toBe(0);
    expect(displayBalance(12)).toBe(12);
  });
  it('goal is ready when balance reaches cost', () => {
    expect(isGoalReady(30, { name: 'Lego', cost: 30 })).toBe(true);
    expect(isGoalReady(29, { name: 'Lego', cost: 30 })).toBe(false);
    expect(isGoalReady(99, null)).toBe(false);
  });
});
