import { render, screen } from '@testing-library/react';
import { LightString } from './LightString';

const bulbs = () => [...document.querySelectorAll('[data-lit]')].map((b) => b.getAttribute('data-lit') === 'true');

it('has one bulb per right answer needed and lights them from the left', () => {
  const { rerender } = render(<LightString target={10} lit={4} />);
  expect(bulbs()).toEqual([true, true, true, true, false, false, false, false, false, false]);
  const bar = screen.getByRole('progressbar', { name: 'Right answers' });
  expect(bar).toHaveAttribute('aria-valuetext', '4 of 10');
  expect(bar).toHaveAttribute('aria-valuenow', '4');

  rerender(<LightString target={3} lit={3} />);
  expect(bulbs()).toEqual([true, true, true]);
});

it('uses no white or silver bulbs: they would look unlit', () => {
  render(<LightString target={10} lit={10} />);
  const colours = [...document.querySelectorAll<SVGElement>('[data-lit]')].map((b) => b.style.getPropertyValue('--bulb'));
  expect(new Set(colours).size).toBe(10);
  expect(colours).not.toContain('#FFFFFF');
  expect(colours).not.toContain('#B8C2CC');
});
