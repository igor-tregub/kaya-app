import { canvas, type Rect } from '../../art/manifest';
import { stageFit } from './stageFit';

const above = { share: 0.5, gap: 20 };
const thing: Rect = { x: 900, y: 300, w: 400, h: 800 };
const sizes = [[1180, 820], [820, 1180], [744, 1133], [390, 844], [844, 390], [1366, 1024]] as const;

describe.each(sizes)('at %d × %d', (width, height) => {
  const { scale, dx, dy, area } = stageFit({ width, height }, thing, above);

  it('shows the whole thing beside or above the box', () => {
    expect(thing.x * scale + dx).toBeGreaterThanOrEqual(0);
    expect((thing.x + thing.w) * scale + dx).toBeLessThanOrEqual(area.width);
    expect(thing.y * scale + dy).toBeGreaterThanOrEqual(0);
    expect((thing.y + thing.h) * scale + dy).toBeLessThanOrEqual(area.height);
  });

  it('leaves no gap around the picture', () => {
    expect(dx).toBeLessThanOrEqual(0);
    expect(dy).toBeLessThanOrEqual(0);
    expect(dx + canvas.scene.width * scale).toBeGreaterThanOrEqual(area.width);
    expect(dy + canvas.scene.height * scale).toBeGreaterThanOrEqual(area.height - 0.01);
  });
});

it('ends above the box in portrait', () => {
  expect(stageFit({ width: 800, height: 1000 }, thing, above).area).toEqual({ width: 800, height: 480 });
});

it('keeps covering its part when the thing is as high as the picture', () => {
  const { scale, dy } = stageFit({ width: 1180, height: 820 }, { x: 900, y: 0, w: 300, h: 1350 }, above);
  expect(scale).toBeCloseTo(820 / 1350);
  expect(dy).toBeCloseTo(0);
});
