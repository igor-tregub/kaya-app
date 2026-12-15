import { act, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, vi } from 'vitest';
import { useOverlayEdges } from './useOverlayEdges';

const bottoms = { sign: 130, plank: 210, card: 300 };

function Probe() {
  const sign = useRef<HTMLDivElement>(null);
  const plank = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const edges = useOverlayEdges(sign, plank, card);
  return (
    <>
      <div ref={sign} id="sign" />
      <div ref={plank} id="plank" />
      <div ref={card} id="card" />
      <p data-testid="edges">{`${edges.sign} ${edges.card}`}</p>
    </>
  );
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('keeps the tree below the plank, also when only the goal sign above it grows', () => {
  const observers = new Map<Element, () => void>();
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private callback: () => void) {}
      observe(element: Element) {
        observers.set(element, this.callback);
      }
      disconnect() {}
    },
  );
  const now = { ...bottoms };
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return { bottom: now[this.id as keyof typeof now] ?? 0 } as DOMRect;
  });

  render(<Probe />);
  expect(screen.getByTestId('edges')).toHaveTextContent('210 300');

  now.sign = 170;
  now.plank = 250;
  act(() => observers.get(document.getElementById('sign')!)?.());
  expect(screen.getByTestId('edges')).toHaveTextContent('250 300');
});
