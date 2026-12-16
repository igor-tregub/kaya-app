import { useId, useState } from 'react';
import type { Bubble as BubbleItem, HangingItem, Ornament, Tree } from '../../../shared/tree';
import { TREE_CANVAS } from '../../../shared/tree';
import { ArtImage } from '../../art/ArtImage';
import { patternShapes } from '../../art/bubbleArt';
import { type ArtRef, treeArt } from '../../art/manifest';
import { Bubble, BubbleGloss } from './Bubble';
import styles from './TreeView.module.css';

/** A saved tree may hold an id this version of the app doesn't know: then there is no art, and the item is left out. */
const artOf = <T,>(catalog: Record<string, T>, id: string | null): T | undefined => (id === null ? undefined : catalog[id]);

const SMALL = 0.7;

/** A bubble or ornament in tree units, its hook at (0, 0). */
export function HangingArt({ item, gloss }: { item: BubbleItem | Ornament; gloss: string }) {
  if (item.kind === 'bubble') {
    return artOf(patternShapes, item.pattern) ? (
      <Bubble size={item.size} pattern={item.pattern} paint={item.paint} gloss={gloss} />
    ) : null;
  }
  const art = artOf<ArtRef>(treeArt.ornaments, item.ornament);
  return art ? <ArtImage art={art} x={0} y={0} height={item.size === 'large' ? art.height : art.height * SMALL} /> : null;
}

export interface TreeViewProps {
  tree: Tree;
  jiggling?: boolean;
  /** Left out: the item being dragged. */
  hiddenUid?: string | null;
  /** What has just been put on the tree pops up; a new `count` plays it again. */
  popping?: { what: HangingItem['uid'] | 'star'; count: number } | null;
}

/** The whole tree as an SVG group on its own canvas (1000 × 1200). */
export function TreeView({ tree, jiggling = false, hiddenUid = null, popping = null }: TreeViewProps) {
  const gloss = useId();
  // Nothing hangs in the air while the tree itself is still loading.
  const [settled, setSettled] = useState(false);
  const settle = () => setSettled(true);

  const rows = (group: 'tinsel' | 'garland') =>
    tree[group].flatMap((id, row) => {
      const art = artOf<ArtRef[]>(treeArt[group], id)?.[row];
      return art ? [art] : [];
    });
  const star = artOf<ArtRef>(treeArt.stars, tree.star);
  const pop = (what: string) => (popping?.what === what ? { key: popping.count, className: styles.pop } : { key: 0, className: '' });
  const starPop = pop('star');

  return (
    <g className={jiggling ? styles.jiggling : undefined}>
      <BubbleGloss id={gloss} />
      <ArtImage art={treeArt.tree} onLoad={settle} onError={settle} />
      <g style={{ visibility: settled ? undefined : 'hidden' }}>
        {rows('tinsel').map((art) => (
          <ArtImage key={art.src} art={art} />
        ))}
        <g className={styles.lights}>
          {rows('garland').map((art) => (
            <ArtImage key={art.src} art={art} className={styles.twinkle} />
          ))}
        </g>
        {tree.hanging.map((item) => {
          if (item.uid === hiddenUid) return null;
          const { key, className } = pop(item.uid);
          return (
            <g key={item.uid} data-uid={item.uid} transform={`translate(${item.x * TREE_CANVAS.width} ${item.y * TREE_CANVAS.height})`}>
              <g key={key} className={`${styles.item} ${className}`}>
                <HangingArt item={item} gloss={gloss} />
              </g>
            </g>
          );
        })}
        {star && <ArtImage key={starPop.key} art={star} {...treeArt.starPoint} className={`${styles.star} ${starPop.className}`} />}
      </g>
    </g>
  );
}
