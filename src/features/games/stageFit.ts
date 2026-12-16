import { canvas, type Rect } from '../../art/manifest';

export type StageFit = {
  /** Places the scene canvas on the screen. */
  scale: number;
  dx: number;
  dy: number;
  /** Where the box leaves the picture visible, from the top left corner, in CSS pixels. */
  area: { width: number; height: number };
};

/** Space left around the thing the game is about. */
const MARGIN = 24;

const isShort = (height: number) => height < 560;
export const isPortrait = ({ width, height }: { width: number; height: number }) => height > width;

/**
 * Zooms a scene in on `what` (in scene units): in landscape it fills the part left of the box, in portrait the part
 * above it, which ends `above.gap` px before the share `above.share` of the height (there the box stands on the ground
 * below the picture). The picture always covers its part. The shares are those of GameShell.module.css.
 */
export function stageFit(viewport: { width: number; height: number }, what: Rect, above: { share: number; gap: number }): StageFit {
  const { width, height } = viewport;
  const portrait = isPortrait(viewport);
  const area = portrait
    ? { width, height: height * above.share - above.gap }
    : { width: width * (isShort(height) ? 0.48 : 0.58), height };
  // Behind the box the picture may end, but on a wide screen some of it shows around the box.
  const coverWidth = portrait ? width : isShort(height) ? Math.min(width, area.width + 40) : width;

  const margin = Math.min(MARGIN, height * 0.03);
  const scale = Math.max(
    Math.min((area.height - 2 * margin) / what.h, (area.width - 2 * margin) / what.w, 2),
    coverWidth / canvas.scene.width,
    area.height / canvas.scene.height,
  );
  const inRange = (wanted: number, least: number) => Math.min(0, Math.max(least, wanted));
  const dx = inRange(area.width / 2 - (what.x + what.w / 2) * scale, coverWidth - canvas.scene.width * scale);
  const dy = inRange(area.height / 2 - (what.y + what.h / 2) * scale, area.height - canvas.scene.height * scale);
  return { scale, dx, dy, area };
}
