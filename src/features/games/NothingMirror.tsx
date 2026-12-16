import { ArtImage } from '../../art/ArtImage';
import type { ArtRef, Rect } from '../../art/manifest';
import styles from './NothingMirror.module.css';

/** "Nothing" in a game's box: a little round mirror showing the doll or the tree without it. */
export function NothingMirror({ art, crop }: { art: ArtRef; crop: Rect }) {
  return (
    <span className={styles.mirror} data-testid="nothing-mirror">
      <svg viewBox={`${crop.x} ${crop.y} ${crop.w} ${crop.h}`} aria-hidden="true">
        <ArtImage art={art} />
      </svg>
    </span>
  );
}
