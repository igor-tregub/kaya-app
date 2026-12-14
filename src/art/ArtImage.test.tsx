import { act, fireEvent, render } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import { ArtImage, slotTransform } from './ArtImage';
import { type ArtRef, dollArt } from './manifest';

it('puts the anchor of the art on the slot', () => {
  const { container } = render(
    <svg>
      <ArtImage art={dollArt.base} x={1000} y={1170} height={520} />
    </svg>,
  );
  const image = container.querySelector('image')!;
  expect(image).toHaveAttribute('href', '/art/doll/base.svg');
  expect(Number(image.getAttribute('x'))).toBeCloseTo(1000 - 200 * 0.65);
  expect(Number(image.getAttribute('y'))).toBeCloseTo(1170 - 790 * 0.65);
  expect(Number(image.getAttribute('width'))).toBeCloseTo(260);
  expect(Number(image.getAttribute('height'))).toBeCloseTo(520);
});

it('draws the whole canvas from (0, 0) when no place is given', () => {
  const { container } = render(
    <svg>
      <ArtImage art={dollArt.base} />
    </svg>,
  );
  const image = container.querySelector('image')!;
  expect(image).toHaveAttribute('x', '0');
  expect(image).toHaveAttribute('y', '0');
  expect(image).toHaveAttribute('height', '800');
});

it('gives the same placement as a transform', () => {
  expect(slotTransform(dollArt.base, { x: 1000, y: 1170, height: 520 })).toBe('translate(870 656.5) scale(0.65)');
});

it('draws nothing when the file fails, instead of a giant broken-picture icon', () => {
  const onError = vi.fn();
  const ui = (art: ArtRef) => (
    <svg>
      <ArtImage art={art} onError={onError} />
    </svg>
  );
  const { container, rerender } = render(ui(dollArt.base));
  fireEvent.error(container.querySelector('image')!);
  expect(onError).toHaveBeenCalledTimes(1);
  expect(container.querySelector('image')).not.toBeInTheDocument();

  rerender(ui(dollArt.eyesClosed));
  expect(container.querySelector('image')).toBeInTheDocument();
});

describe('retrying a failed file', () => {
  afterEach(() => vi.restoreAllMocks());

  const failed = () => {
    const view = render(
      <svg>
        <ArtImage art={dollArt.base} />
      </svg>,
    );
    fireEvent.error(view.container.querySelector('image')!);
    expect(view.container.querySelector('image')).not.toBeInTheDocument();
    return view.container;
  };

  it('tries again when the browser comes back online', () => {
    const container = failed();
    act(() => void window.dispatchEvent(new Event('online')));
    expect(container.querySelector('image')).toBeInTheDocument();
  });

  it('tries again when the page becomes visible, not when it goes to the background', () => {
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    const container = failed();
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    expect(container.querySelector('image')).not.toBeInTheDocument();
    visibility.mockReturnValue('visible');
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    expect(container.querySelector('image')).toBeInTheDocument();
  });

  it('waits for the next sign when the retry fails too', () => {
    const container = failed();
    act(() => void window.dispatchEvent(new Event('online')));
    fireEvent.error(container.querySelector('image')!);
    expect(container.querySelector('image')).not.toBeInTheDocument();
    act(() => void window.dispatchEvent(new Event('online')));
    expect(container.querySelector('image')).toBeInTheDocument();
  });
});

it('starts loading only once it is in the page: React drops a load event that comes earlier', () => {
  const connected: boolean[] = [];
  const setAttribute = Element.prototype.setAttribute;
  vi.spyOn(Element.prototype, 'setAttribute').mockImplementation(function (this: Element, name, value) {
    if (name === 'href') connected.push(this.isConnected);
    setAttribute.call(this, name, value);
  });
  const { container } = render(
    <svg>
      <ArtImage art={dollArt.base} />
    </svg>,
  );
  expect(connected).toEqual([true]);
  expect(container.querySelector('image')).toHaveAttribute('href', dollArt.base.src);
  vi.restoreAllMocks();
});
