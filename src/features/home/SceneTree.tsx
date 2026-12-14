import { useState } from 'react';
import { ArtImage } from '../../art/ArtImage';
import { treeArt } from '../../art/manifest';
import { usePageHidden } from '../../lib/usePageHidden';
import styles from './SceneTree.module.css';

/** The look of the approved sample, until TreeView (Task 18) draws the saved decorations here. */
const STARTER_STAR = treeArt.stars['gold-star']!;
const STARTER_LIGHTS = treeArt.garland['garland-warm-white']!;

/** The Christmas tree as an SVG group on its own canvas (1000 × 1200). */
export function SceneTree({ jiggling = false }: { jiggling?: boolean }) {
  const hidden = usePageHidden();
  // The lights and star wait for the tree, so they never hang in the air.
  const [treeSettled, setTreeSettled] = useState(false);
  const settle = () => setTreeSettled(true);

  return (
    <g
      data-testid="scene-tree"
      className={`${jiggling ? styles.jiggling : ''} ${hidden ? styles.paused : ''}`}
    >
      <ArtImage art={treeArt.tree} onLoad={settle} onError={settle} />
      <g style={{ visibility: treeSettled ? undefined : 'hidden' }}>
        <g className={styles.lights}>
          {STARTER_LIGHTS.map((row) => (
            <ArtImage key={row.src} art={row} className={styles.twinkle} />
          ))}
        </g>
        <ArtImage art={STARTER_STAR} {...treeArt.starPoint} className={styles.star} />
      </g>
    </g>
  );
}
