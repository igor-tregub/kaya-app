import { TREE_CANVAS } from '../../../shared/tree';
import { slotTransform } from '../../art/ArtImage';
import { type Point, type SceneArt, treeArt } from '../../art/manifest';
import { type StageFit, stageFit } from '../games/stageFit';

export type TreeFit = StageFit & {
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
/** Where the box begins in portrait. */
export const BOX_TOP = 0.49;

/** Zooms the scene in on the tree. Everything on it is stored relative to the tree, so turning the iPad moves nothing. */
export function treeFit(viewport: { width: number; height: number }, scene: SceneArt): TreeFit {
  const { x, y, height } = scene.treeSlot;
  const tree = { x: x - (height * WIDE) / 2, y: y + height * 0.02 - height * TALL, w: height * WIDE, h: height * TALL };
  const fit = stageFit(viewport, tree, { share: BOX_TOP, gap: 30 });
  const { anchor } = treeArt.tree;
  const perUnit = height / TREE_CANVAS.height;
  return {
    ...fit,
    unit: fit.scale * perUnit,
    origin: { x: (x - anchor.x * perUnit) * fit.scale + fit.dx, y: (y - anchor.y * perUnit) * fit.scale + fit.dy },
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
