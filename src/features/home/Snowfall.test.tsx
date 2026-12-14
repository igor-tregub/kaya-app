import { render } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import { Snowfall } from './Snowfall';

const root = document.documentElement;
afterEach(() => {
  vi.unstubAllGlobals();
  root.style.removeProperty('--theme-snowfall');
});

const flakes = () => render(<Snowfall />).container.querySelectorAll('span').length;

it('lets at most 30 flakes fall when the theme has snowfall', () => {
  root.style.setProperty('--theme-snowfall', '1');
  const n = flakes();
  expect(n).toBeGreaterThan(0);
  expect(n).toBeLessThanOrEqual(30);
});

it('is off when the theme turns it off', () => {
  root.style.setProperty('--theme-snowfall', '0');
  expect(flakes()).toBe(0);
});

it('is off under reduced motion', () => {
  root.style.setProperty('--theme-snowfall', '1');
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce') }));
  expect(flakes()).toBe(0);
});
