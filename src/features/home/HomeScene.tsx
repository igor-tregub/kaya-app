import { type KeyboardEvent, type ReactNode, useEffect, useId, useRef, useState } from 'react';
import type { AppState, Character } from '../../../shared/types';
import { defaultTheme } from '../../../design-system/tokens/tokens';
import { ArtImage, slotTransform } from '../../art/ArtImage';
import { type ArtRef, canvas, dollArt, sceneArt, treeArt } from '../../art/manifest';
import { prefersReducedMotion } from '../../lib/motion';
import { usePageHidden } from '../../lib/usePageHidden';
import { useViewport } from '../../lib/useViewport';
import styles from './HomeScene.module.css';
import { SceneDoll } from './SceneDoll';
import { fitActors, type OverlayEdges } from './sceneFit';
import { SceneTree } from './SceneTree';

const scene = sceneArt[defaultTheme];
/** The hop and the jiggle play this long before the game opens. */
const TAP_ANIMATION_MS = 600;

/**
 * What the home doll wears while the saved character has no items at all. Display only, never saved.
 * Dress-up does not exist yet, so she could not be dressed otherwise: remove this once the
 * character game is registered in features/registry.ts (Task 20).
 */
const STARTER_OUTFIT = { hat: 'santa-hat', glasses: null, dress: 'winter-coat', shoes: 'fluffy-boots' };

function withStarterOutfit(character: Character): Character {
  const undressed = !character.hat && !character.glasses && !character.dress && !character.shoes;
  return undressed ? { ...character, ...STARTER_OUTFIT } : character;
}

/** One full-screen sheet of the scene canvas. Sheets lie on top of each other, so only the moving one is repainted. */
function SceneSheet({ className = '', children }: { className?: string; children: ReactNode }) {
  return (
    <svg
      className={`${styles.sheet} ${className}`}
      viewBox={`0 0 ${canvas.scene.width} ${canvas.scene.height}`}
      preserveAspectRatio="xMidYMid slice"
    >
      {children}
    </svg>
  );
}

function SceneLayers({ layers }: { layers: ArtRef[] }) {
  return (
    <SceneSheet className={styles.still}>
      <g aria-hidden="true">
        {layers.map((layer) => (
          <ArtImage key={layer.src} art={layer} />
        ))}
      </g>
    </SceneSheet>
  );
}

/** The scene without doll, tree, smoke or snow; fills its positioned parent. */
export function SceneBackdrop() {
  return <SceneLayers layers={scene.layers} />;
}

function Smoke() {
  const gradient = useId();
  if (!scene.smoke) return null;
  return (
    <g aria-hidden="true">
      <defs>
        <radialGradient id={gradient}>
          <stop offset="0" className={styles.smokeCore} />
          <stop offset="1" className={styles.smokeEdge} />
        </radialGradient>
      </defs>
      {[0, 1, 2].map((puff) => (
        <circle
          key={puff}
          className={styles.smoke}
          cx={scene.smoke!.x}
          cy={scene.smoke!.y}
          r={30}
          fill={`url(#${gradient})`}
        />
      ))}
    </g>
  );
}

function SceneButton({ label, onTap, children }: { label: string; onTap: () => void; children: ReactNode }) {
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    onTap();
  };
  return (
    <g className={styles.hit} role="button" aria-label={label} tabIndex={0} onClick={onTap} onKeyDown={onKeyDown}>
      {children}
    </g>
  );
}

export interface HomeSceneProps {
  state: AppState;
  /** On portrait screens the doll and tree stay below these. */
  overlays?: OverlayEdges;
  /** Called after the doll's hop. */
  onDollTap: () => void;
  /** Called after the tree's jiggle. */
  onTreeTap: () => void;
}

/** The illustrated home scene; fills its positioned parent. */
export function HomeScene({ state, overlays, onDollTap, onTreeTap }: HomeSceneProps) {
  const hidden = usePageHidden();
  const fit = fitActors(useViewport(), scene, overlays);
  const [tapped, setTapped] = useState<'doll' | 'tree' | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const tap = (what: 'doll' | 'tree', open: () => void) => {
    if (tapped) return;
    if (prefersReducedMotion()) return open();
    setTapped(what);
    timer.current = setTimeout(() => {
      setTapped(null);
      open();
    }, TAP_ANIMATION_MS);
  };

  return (
    <div className={`${styles.scene} ${hidden ? styles.paused : ''}`} data-testid="home-scene">
      <SceneLayers layers={scene.layers.slice(0, -1)} />
      <SceneSheet>
        <Smoke />
        <g data-testid="scene-actors" transform={`translate(${fit.dx} ${fit.dy}) scale(${fit.scale})`}>
          <g transform={slotTransform(treeArt.tree, scene.treeSlot)}>
            <SceneButton label="Decorate the tree" onTap={() => tap('tree', onTreeTap)}>
              <SceneTree jiggling={tapped === 'tree'} />
            </SceneButton>
          </g>
          <g transform={slotTransform(dollArt.base, scene.dollSlot)}>
            <SceneButton label="Dress up" onTap={() => tap('doll', onDollTap)}>
              <SceneDoll character={withStarterOutfit(state.character)} pose={tapped === 'doll' ? 'hop' : 'idle'} />
            </SceneButton>
          </g>
        </g>
      </SceneSheet>
      <SceneLayers layers={scene.layers.slice(-1)} />
    </div>
  );
}
