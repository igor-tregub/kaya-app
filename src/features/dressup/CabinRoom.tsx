import { type CSSProperties, memo, useState } from 'react';
import type { Slot } from '../../../shared/catalog';
import type { Character } from '../../../shared/character';
import { defaultTheme } from '../../../design-system/tokens/tokens';
import { ArtImage, slotTransform } from '../../art/ArtImage';
import { canvas, dollArt, type Point, type Rect, sceneArt } from '../../art/manifest';
import { type Spark, Sparkles } from '../games/Sparkles';
import { isPortrait, stageFit, type StageFit } from '../games/stageFit';
import { SceneDoll } from '../home/SceneDoll';
import { snowfallAllowed } from '../home/Snowfall';
import styles from './CabinRoom.module.css';

const { room } = sceneArt[defaultTheme];

/** Where the wardrobe begins in portrait. */
export const BOX_TOP = 0.51;

/** The whole height of the room, with the mirror in the middle of its part of the screen. */
export function roomFit(viewport: { width: number; height: number }): StageFit {
  const focusX = room.focusX[isPortrait(viewport) ? 'portrait' : 'landscape'];
  const what = { x: focusX - 300, y: 0, w: 600, h: canvas.scene.height };
  return stageFit(viewport, what, { share: BOX_TOP, gap: 26 });
}

/** Where things sit on the doll, on her canvas: the sparkles start there. */
const PLACE: Record<Slot, Point> = {
  hat: { x: 200, y: 90 },
  glasses: { x: 200, y: 236 },
  dress: { x: 200, y: 480 },
  shoes: { x: 200, y: 760 },
};

export interface CabinRoomProps {
  character: Character;
  fit: StageFit;
  /** What she has just put on; `id` is another one each time. */
  putOn: { id: number; slot: Slot } | null;
}

/** The warm cabin room with the doll in her mirror. */
export function CabinRoom({ character, fit, putOn }: CabinRoomProps) {
  const zoom = `translate(${fit.dx} ${fit.dy}) scale(${fit.scale})`;
  return (
    <>
      <Walls zoom={zoom} />
      {room.window.map((pane) => (
        <PaneSnow key={`${pane.x} ${pane.y}`} pane={pane} fit={fit} />
      ))}
      <svg className={styles.sheet} role="img" aria-label="The doll in the mirror">
        <g transform={zoom}>
          <g transform={slotTransform(dollArt.base, room.dollSlot)}>
            <SceneDoll character={character} pose={putOn ? 'wear' : 'idle'} />
            {putOn && (
              <g transform={`translate(${PLACE[putOn.slot].x} ${PLACE[putOn.slot].y}) scale(1.5)`}>
                <Sparkles sparks={[{ id: putOn.id, x: 0, y: 0 } satisfies Spark]} />
              </g>
            )}
          </g>
        </g>
      </svg>
    </>
  );
}

const Walls = memo(function Walls({ zoom }: { zoom: string }) {
  return (
    <svg className={`${styles.sheet} ${styles.still}`} aria-hidden="true">
      <g transform={zoom}>
        {room.layers.map((layer) => (
          <ArtImage key={layer.src} art={layer} />
        ))}
      </g>
    </svg>
  );
});

const FLAKES_PER_PANE = 7;

function randomFlake(_: unknown, index: number): CSSProperties {
  const size = 3 + Math.random() * 3;
  return {
    left: `${((index + Math.random()) / FLAKES_PER_PANE) * 100}%`,
    width: size,
    height: size,
    animationDuration: `${3 + Math.random() * 3}s`,
    animationDelay: `${-Math.random() * 6}s`,
  };
}

/** Snow behind one pane of the window. */
const PaneSnow = memo(function PaneSnow({ pane, fit }: { pane: Rect; fit: StageFit }) {
  const [flakes] = useState(() => (snowfallAllowed() ? Array.from({ length: FLAKES_PER_PANE }, randomFlake) : []));
  const { scale, dx, dy } = fit;
  const height = pane.h * scale;
  const place = { left: pane.x * scale + dx, top: pane.y * scale + dy, width: pane.w * scale, height, '--fall': `${height + 8}px` } as CSSProperties;
  return (
    <div className={styles.pane} style={place} aria-hidden="true">
      {flakes.map((style, i) => (
        <span key={i} className={styles.flake} style={style} />
      ))}
    </div>
  );
});
