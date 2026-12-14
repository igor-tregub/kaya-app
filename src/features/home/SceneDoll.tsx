import { useEffect, useState } from 'react';
import type { Character } from '../../../shared/types';
import { ArtImage } from '../../art/ArtImage';
import { type ArtRef, clothesArt, dollArt, type Slot } from '../../art/manifest';
import { prefersReducedMotion } from '../../lib/motion';
import { usePageHidden } from '../../lib/usePageHidden';
import styles from './SceneDoll.module.css';

export type DollPose = 'idle' | 'hop' | 'tilt';

/** Clothes from back to front. */
const LAYER_ORDER: Slot[] = ['dress', 'shoes', 'glasses', 'hat'];
/** After this long she appears anyway, without the pictures that never answered. */
const GIVE_UP_MS = 10_000;
const BLINK_MS = 140;
const randomBlinkPause = () => 3000 + Math.random() * 3000;

/**
 * The doll in exactly the clothes given, drawn as an SVG group on her own canvas
 * (400 × 800): put it inside an `<svg>` or a `<g>` that places that canvas.
 * She appears only when she is fully dressed, and an old item stays on until the
 * new one has loaded, so she never flashes undressed.
 */
export function SceneDoll({ character, pose = 'idle' }: { character: Character; pose?: DollPose }) {
  const hidden = usePageHidden();
  const [settled, setSettled] = useState<ReadonlySet<string>>(new Set());
  const [shown, setShown] = useState(false);

  const worn = LAYER_ORDER.map((slot) => {
    const id = character[slot];
    return { slot, art: (id !== null && clothesArt[slot][id]) || null };
  });
  const needed = [dollArt.base, ...worn.flatMap(({ art }) => art ?? [])];
  if (!shown && needed.every((art) => settled.has(art.src))) setShown(true);

  useEffect(() => {
    const timer = setTimeout(() => setShown(true), GIVE_UP_MS);
    return () => clearTimeout(timer);
  }, []);

  const settle = (art: ArtRef) => setSettled((before) => new Set(before).add(art.src));

  return (
    <g
      data-testid="scene-doll"
      className={`${styles.doll} ${styles[pose]} ${hidden ? styles.paused : ''}`}
      style={{ visibility: shown ? undefined : 'hidden' }}
    >
      <ArtImage art={dollArt.base} onLoad={() => settle(dollArt.base)} onError={() => settle(dollArt.base)} />
      <Blink />
      {worn.map(({ slot, art }) => (
        <WornItem key={slot} art={art} onSettled={settle} />
      ))}
    </g>
  );
}

/** One clothing slot. While a new item loads, the previous one stays visible. */
function WornItem({ art, onSettled }: { art: ArtRef | null; onSettled: (art: ArtRef) => void }) {
  const [visible, setVisible] = useState<ArtRef | null>(null);
  if (art === null && visible !== null) setVisible(null);
  if (art === null) return null;

  const settle = () => {
    setVisible(art);
    onSettled(art);
  };
  return (
    <>
      {visible !== null && visible.src !== art.src && <ArtImage key={visible.src} art={visible} />}
      <ArtImage
        key={art.src}
        art={art}
        style={{ visibility: visible?.src === art.src ? undefined : 'hidden' }}
        onLoad={settle}
        onError={settle}
      />
    </>
  );
}

function Blink() {
  const [closed, setClosed] = useState(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const open = () => {
      setClosed(false);
      timer = setTimeout(close, randomBlinkPause());
    };
    const close = () => {
      if (document.visibilityState === 'hidden' || prefersReducedMotion()) return open();
      setClosed(true);
      timer = setTimeout(open, BLINK_MS);
    };
    timer = setTimeout(close, randomBlinkPause());
    return () => clearTimeout(timer);
  }, []);

  return <ArtImage art={dollArt.eyesClosed} style={{ visibility: closed ? undefined : 'hidden' }} />;
}
