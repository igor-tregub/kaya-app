import { sceneArt } from '../../art/manifest';
import { toScreen, toTree, treeFit } from './treeFit';

const sizes = [[1180, 820], [820, 1180], [744, 1133], [390, 844], [844, 390], [1366, 1024]] as const;

describe.each(sizes)('at %d × %d', (width, height) => {
  const fit = treeFit({ width, height }, sceneArt.winter);

  it('shows the whole tree with its star beside or above the box', () => {
    const star = toScreen(fit, { x: 0.4, y: -80 / 1200 });
    const left = toScreen(fit, { x: 0.06, y: 0.8 });
    const right = toScreen(fit, { x: 0.94, y: 0.8 });
    const foot = toScreen(fit, { x: 0.5, y: 1 });
    expect(star.y).toBeGreaterThanOrEqual(0);
    expect(left.x).toBeGreaterThanOrEqual(0);
    expect(right.x).toBeLessThanOrEqual(fit.area.width);
    expect(foot.y).toBeLessThanOrEqual(fit.area.height);
    // Big enough to play with.
    expect(foot.y - star.y).toBeGreaterThan(fit.area.height * 0.75);
  });

  it('covers the part of the screen that the box leaves free', () => {
    expect(fit.dx).toBeLessThanOrEqual(0);
    expect(fit.dy).toBeLessThanOrEqual(0);
    expect(fit.dx + 2400 * fit.scale).toBeGreaterThanOrEqual(fit.area.width);
    expect(fit.dy + 1350 * fit.scale).toBeGreaterThanOrEqual(fit.area.height - 0.01);
  });

  it('goes from the screen to the tree and back', () => {
    const middle = toScreen(fit, { x: 0.5, y: 0.5 });
    const { x, y } = toTree(fit, middle.x, middle.y);
    expect(x).toBeCloseTo(0.5);
    expect(y).toBeCloseTo(0.5);
  });
});
