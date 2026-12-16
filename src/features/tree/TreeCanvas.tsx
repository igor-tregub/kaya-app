import { type KeyboardEvent, memo, type PointerEvent } from 'react';
import type { HangingItem, Tree } from '../../../shared/tree';
import { TREE_CANVAS } from '../../../shared/tree';
import { ArtImage } from '../../art/ArtImage';
import { BUBBLE_DROP, BUBBLE_RADIUS } from '../../art/bubbleArt';
import type { SceneArt } from '../../art/manifest';
import { describeItem } from './describeItem';
import { type Spark, Sparkles } from '../games/Sparkles';
import styles from './TreeCanvas.module.css';
import { toTree, type TreeFit } from './treeFit';
import { TreeView, type TreeViewProps } from './TreeView';

/** A finger reaches this far, so even a small bubble has a tap area of 60 px. */
const REACH_PX = 30;

/** From an item's hook down to its middle, in tree units. */
export function middleOf(item: Pick<HangingItem, 'kind' | 'size'>): number {
  if (item.kind === 'bubble') return BUBBLE_RADIUS[item.size] + BUBBLE_DROP;
  return item.size === 'large' ? 65 : 46;
}

/** The item nearest to a point on the screen, if it is within reach. */
export function itemAt(tree: Tree, fit: TreeFit, x: number, y: number): HangingItem | null {
  const at = toTree(fit, x, y);
  let best: HangingItem | null = null;
  let nearest = Infinity;
  for (const item of tree.hanging) {
    const distance = Math.hypot(
      (item.x - at.x) * TREE_CANVAS.width,
      item.y * TREE_CANVAS.height + middleOf(item) - at.y * TREE_CANVAS.height,
    );
    const reach = Math.max(REACH_PX / fit.unit, item.size === 'large' ? 50 : 36);
    // Of two equally near, the one in front.
    if (distance <= reach && distance <= nearest) {
      best = item;
      nearest = distance;
    }
  }
  return best;
}

export interface TreeCanvasProps extends Pick<TreeViewProps, 'hiddenUid' | 'popping'> {
  tree: Tree;
  fit: TreeFit;
  scene: SceneArt;
  sparks: Spark[];
  onPress: (event: PointerEvent<Element>) => void;
  /** Enter on an item, or a tap by VoiceOver. */
  onItem: (item: HangingItem) => void;
}

/** The clearing, zoomed in on the tree. Fingers are handled for the whole picture; keyboards get a button per item. */
export const TreeCanvas = memo(function TreeCanvas({ tree, fit, scene, hiddenUid, popping, sparks, onPress, onItem }: TreeCanvasProps) {
  const zoom = `translate(${fit.dx} ${fit.dy}) scale(${fit.scale})`;
  return (
    <>
      <svg className={styles.sheet} aria-hidden="true">
        <g transform={zoom}>
          {scene.layers.slice(0, -1).map((layer) => (
            <ArtImage key={layer.src} art={layer} />
          ))}
        </g>
      </svg>
      <svg className={`${styles.sheet} ${styles.drag}`} data-drag-area data-testid="tree-canvas" onPointerDown={onPress}>
        <g transform={zoom}>
          <g transform={fit.treeTransform}>
            <g aria-hidden="true">
              <TreeView tree={tree} hiddenUid={hiddenUid} popping={popping} />
            </g>
            <g role="group" aria-label="On the tree">
              {tree.hanging.map((item) => (
                <ItemButton key={item.uid} item={item} onItem={onItem} />
              ))}
            </g>
            <Sparkles sparks={sparks} />
          </g>
        </g>
      </svg>
    </>
  );
});

function ItemButton({ item, onItem }: { item: HangingItem; onItem: (item: HangingItem) => void }) {
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    onItem(item);
  };
  return (
    <circle
      className={styles.item}
      role="button"
      tabIndex={0}
      aria-label={describeItem(item)}
      cx={item.x * TREE_CANVAS.width}
      cy={item.y * TREE_CANVAS.height + middleOf(item)}
      r={item.size === 'large' ? 48 : 36}
      onKeyDown={onKeyDown}
      // A finger's tap is the canvas's business; this is the click a screen reader makes.
      onClick={(event) => event.detail === 0 && onItem(item)}
    />
  );
}
