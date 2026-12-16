import { vi } from 'vitest';

/** jsdom has no canvas: this one accepts everything and counts the pictures made. */
export function stubCanvas() {
  const context = (canvas: HTMLCanvasElement) =>
    new Proxy({ canvas, createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) } as object, {
      get: (target, key) => (key in target ? Reflect.get(target, key) : () => undefined),
    });
  vi.stubGlobal('Path2D', class { moveTo() {} lineTo() {} closePath() {} arc() {} });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
    return context(this) as never;
  });
  let made = 0;
  return vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation(() => `data:image/png;base64,${++made}`);
}

/** Without a canvas, quietly. */
export const stubNoCanvas = () => vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
