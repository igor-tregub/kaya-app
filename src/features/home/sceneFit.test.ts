import { sceneArt } from '../../art/manifest';
import { fitActors, type OverlayEdges } from './sceneFit';

const scene = sceneArt.winter;
const fit = (width: number, height: number, safeBottom = 0, overlays?: OverlayEdges) =>
  fitActors({ width, height, safeBottom }, scene, overlays);

it.each([
  [1180, 820],
  [1133, 744],
  [844, 390],
])('leaves the doll and tree in their slots in landscape (%i×%i)', (w, h) => {
  expect(fit(w, h)).toEqual({ scale: 1, dx: 0, dy: 0 });
});

it.each([
  [820, 1180],
  [744, 1133],
  [585, 820],
  [390, 844],
  [375, 667],
  [375, 820],
  [320, 1180],
])('keeps both inside the visible part and above the bottom buttons (%i×%i)', (w, h) => {
  const { scale, dx, dy } = fit(w, h);
  const pxPerUnit = h / 1350;
  const toPx = (x: number) => (x * scale + dx - 1200) * pxPerUnit + w / 2;
  expect(toPx(880)).toBeGreaterThanOrEqual(0);
  expect(toPx(1640)).toBeLessThanOrEqual(w);
  const feet = (scene.dollSlot.y * scale + dy) * pxPerUnit;
  expect(feet).toBeLessThanOrEqual(h - 140);
});

it('stands higher when the home indicator pushes the buttons up', () => {
  expect(fit(390, 844, 34).dy).toBeLessThan(fit(390, 844, 0).dy);
});

it('shrinks both so they stay below a tall goal sign and activities card', () => {
  const [w, h] = [390, 844];
  const overlays = { sign: 256, card: 500 };
  const { scale, dy } = fit(w, h, 34, overlays);
  const toPxY = (y: number) => ((y * scale + dy) * h) / 1350;
  expect(scale).toBeLessThan(fit(w, h, 34).scale);
  expect(toPxY(scene.dollSlot.y - scene.dollSlot.height)).toBeGreaterThanOrEqual(overlays.card - 0.01);
  expect(toPxY(scene.keepOut[1]!.y)).toBeGreaterThanOrEqual(overlays.sign - 0.01);
});

it('keeps the approved size while the overlays leave room', () => {
  expect(fit(390, 844, 0, { sign: 118, card: 364 })).toEqual(fit(390, 844));
  expect(fit(820, 1180, 0, { sign: 136, card: 441 }).scale).toBe(1);
});
