import { TREE_CANVAS } from '../../../shared/tree';
import { slotTransform } from '../../art/ArtImage';
import { canvas, type Point, type SceneArt, treeArt } from '../../art/manifest';

export type TreeFit = {
  /** Places the scene canvas on the screen. */
  scale: number;
  dx: number;
  dy: number;
  /** Where the box leaves the tree visible, from the top left corner, in CSS pixels. */
  area: { width: number; height: number };
  /** CSS pixels per unit of the tree canvas. */
  unit: number;
  /** The tree canvas's corner on the screen. */
  origin: Point;
  /** Maps the tree canvas into the scene. */
  treeTransform: string;
};

/** Height of the tree with its star and the snow at its foot, and its width, as a share of the tree slot's height. */
const TALL = 780 / 720;
const WIDE = 540 / 720;
/** Space left around the tree. */
const MARGIN = 24;

const isShort = (height: number) => height < 560;

/**
 * Zooms the scene in on the tree: in landscape it fills the part left of the ornament box, in portrait the part above
 * it (there the box stands on the snow below the picture). The picture always covers its part. The shares are those of
 * TreeEditor.module.css. Everything on the tree is stored relative to the tree, so turning the iPad moves nothing.
 */
export function treeFit({ width, height }: { width: number; height: number }, scene: SceneArt): TreeFit {
  const portrait = height > width;
  const area = portrait
    ? { width, height: height * 0.49 - 30 }
    : { width: width * (isShort(height) ? 0.48 : 0.58), height };
  // Behind the box the picture may end, but on a wide screen some of it shows around the box.
  const coverWidth = portrait ? width : isShort(height) ? Math.min(width, area.width + 40) : width;
  const { x, y, height: treeHeight } = scene.treeSlot;

  const margin = Math.min(MARGIN, height * 0.03);
  const scale = Math.max(
    Math.min((area.height - 2 * margin) / (treeHeight * TALL), (area.width - 2 * margin) / (treeHeight * WIDE), 2),
    coverWidth / canvas.scene.width,
    area.height / canvas.scene.height,
  );
  const top = y + treeHeight * 0.02 - treeHeight * TALL;
  const inRange = (wanted: number, least: number) => Math.min(0, Math.max(least, wanted));
  const dx = inRange(area.width / 2 - x * scale, coverWidth - canvas.scene.width * scale);
  const dy = inRange((area.height - treeHeight * TALL * scale) / 2 - top * scale, area.height - canvas.scene.height * scale);

  const { anchor } = treeArt.tree;
  const perUnit = treeHeight / TREE_CANVAS.height;
  return {
    scale,
    dx,
    dy,
    area,
    unit: scale * perUnit,
    origin: { x: (x - anchor.x * perUnit) * scale + dx, y: (y - anchor.y * perUnit) * scale + dy },
    treeTransform: slotTransform(treeArt.tree, scene.treeSlot),
  };
}

/** A point on the screen as 0..1 of the tree canvas. */
export const toTree = ({ unit, origin }: TreeFit, x: number, y: number): Point => ({
  x: (x - origin.x) / unit / TREE_CANVAS.width,
  y: (y - origin.y) / unit / TREE_CANVAS.height,
});

export const toScreen = ({ unit, origin }: TreeFit, place: Point): Point => ({
  x: place.x * TREE_CANVAS.width * unit + origin.x,
  y: place.y * TREE_CANVAS.height * unit + origin.y,
});
