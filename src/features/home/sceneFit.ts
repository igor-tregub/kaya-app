import { canvas, type SceneArt } from '../../art/manifest';
import type { Viewport } from '../../lib/useViewport';

/** Half widths of the drawn doll (with her sway) and tree, as a share of their slot heights. */
const DOLL_REACH = 120 / 520;
const TREE_REACH = 290 / 720;
/** Share of a narrow screen's width that the doll and tree may fill. */
const FILL = 0.96;
/** The doll sways and the tree does not, so the pair looks centred slightly to the right. */
const NUDGE = 16;
/** Portrait only: height of the buttons, with their labels and gutter, along the bottom edge. */
const BOTTOM_BUTTONS_PX = 155;
/** Never smaller than this, however much the overlays take. */
const MIN_SCALE = 0.35;

/** Lower edges of the overlays above the doll and the tree, in CSS pixels from the top of the scene. */
export type OverlayEdges = { sign: number; card: number };
export type ActorsFit = { scale: number; dx: number; dy: number };

/**
 * Where the doll and tree go. On a portrait screen, which does not show the whole scene, both
 * stand on one ground line above the bottom buttons, inside the visible width, and are scaled
 * down together when the width, the goal sign or the activities card leaves too little room.
 * In landscape they stay on their ground and shrink towards it only when a tall goal sign
 * (long name, ready message, short window) would cover the tree's star.
 * Scene units; scale 1 without a shift leaves both in their slots.
 */
export function fitActors(
  { width, height, safeBottom }: Viewport,
  scene: SceneArt,
  overlays: OverlayEdges = { sign: 0, card: 0 },
): ActorsFit {
  const { dollSlot, treeSlot, portraitFocusX } = scene;
  const groundY = treeSlot.y;
  const starTop = Math.min(...scene.keepOut.map((zone) => zone.y));

  if (width >= height) {
    // The scene is scaled to cover the screen, so a window that is wide for its height crops the top and bottom.
    const unitsPerPx = 1 / Math.max(width / canvas.scene.width, height / canvas.scene.height);
    const cropTop = (canvas.scene.height - height * unitsPerPx) / 2;
    const scale = Math.max(
      MIN_SCALE,
      Math.min(1, (groundY - cropTop - overlays.sign * unitsPerPx) / (groundY - starTop)),
    );
    if (scale === 1) return { scale: 1, dx: 0, dy: 0 };
    const centre = (dollSlot.x - dollSlot.height * DOLL_REACH + treeSlot.x + treeSlot.height * TREE_REACH) / 2;
    return { scale, dx: centre * (1 - scale), dy: groundY * (1 - scale) };
  }

  const unitsPerPx = canvas.scene.height / height;
  const lowestFeetY = canvas.scene.height - (BOTTOM_BUTTONS_PX + safeBottom) * unitsPerPx;
  const newGroundY = Math.min(groundY, lowestFeetY + (groundY - dollSlot.y));

  const left = dollSlot.x - dollSlot.height * DOLL_REACH;
  const right = treeSlot.x + treeSlot.height * TREE_REACH;
  const fillable = width * unitsPerPx * FILL;
  const scale = Math.max(
    MIN_SCALE,
    Math.min(
      1,
      fillable / (right - left),
      (newGroundY - overlays.card * unitsPerPx) / (groundY - (dollSlot.y - dollSlot.height)),
      (newGroundY - overlays.sign * unitsPerPx) / (groundY - starTop),
    ),
  );

  const centre = (left + right) / 2;
  const furthestCentre = portraitFocusX + NUDGE + (fillable - (right - left) * scale) / 2;
  return {
    scale,
    dx: Math.min(centre, furthestCentre) - centre * scale,
    dy: newGroundY - groundY * scale,
  };
}
