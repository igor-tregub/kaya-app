import { afterEach, expect, it, vi } from 'vitest';
import { prefersReducedMotion } from './motion';

afterEach(() => vi.unstubAllGlobals());

it('is false where matchMedia does not exist (jsdom)', () => {
  expect(prefersReducedMotion()).toBe(false);
});

it('follows the reduce-motion media query', () => {
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce') }));
  expect(prefersReducedMotion()).toBe(true);
});
