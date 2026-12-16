import { memo, useEffect, useState } from 'react';
import { clothes, type ClothesId, clothesLabel, type Slot, slots } from '../../../shared/catalog';
import type { Character } from '../../../shared/character';
import { ArtImage } from '../../art/ArtImage';
import { type ArtRef, bareCrop, clothesArt, clothesThumb, dollArt, type Rect } from '../../art/manifest';
import { useRovingRadio } from '../../components/useRovingRadio';
import { speak } from '../../lib/speech';
import { GameBox } from '../games/GameBox';
import styles from './Wardrobe.module.css';

const TABS: Record<Slot, { label: string; say: string; icon: ArtRef; crop: Rect }> = {
  hat: { label: 'Hats', say: 'Pick a hat', icon: clothesArt.hat.crown, crop: { x: 96, y: 4, w: 208, h: 140 } },
  glasses: { label: 'Glasses', say: 'Pick glasses', icon: clothesArt.glasses.round, crop: { x: 66, y: 176, w: 268, h: 120 } },
  dress: { label: 'Dresses', say: 'Pick a dress', icon: clothesArt.dress['party-dress'], crop: { x: 72, y: 346, w: 256, h: 320 } },
  shoes: { label: 'Shoes', say: 'Pick shoes', icon: clothesArt.shoes.sneakers, crop: { x: 116, y: 696, w: 168, h: 104 } },
};
const NOTHING: Record<Slot, string> = { hat: 'no hat', glasses: 'no glasses', dress: 'no dress', shoes: 'no shoes' };

/** A part of a picture drawn on the doll's canvas. */
function Part({ art, crop, at = 'xMidYMid' }: { art: ArtRef; crop: Rect; at?: string }) {
  return (
    <svg viewBox={`${crop.x} ${crop.y} ${crop.w} ${crop.h}`} preserveAspectRatio={at} aria-hidden="true">
      <ArtImage art={art} />
    </svg>
  );
}

const boxTabs = slots.map((slot) => ({ id: slot, label: TABS[slot].label, picture: <Part art={TABS[slot].icon} crop={TABS[slot].crop} /> }));

export interface WardrobeProps {
  character: Character;
  onWear: (slot: Slot, id: ClothesId | null) => void;
}

/** Four compartments: hats, glasses and shoes stand on boards, dresses hang on a rail. */
export const Wardrobe = memo(function Wardrobe({ character, onWear }: WardrobeProps) {
  const [slot, setSlot] = useState<Slot>('hat');
  return (
    <GameBox
      label="Wardrobe"
      tabsLabel="Clothes"
      tabs={boxTabs}
      tab={slot}
      onTab={(next) => {
        speak(TABS[next].label);
        setSlot(next);
      }}
      insideClass={styles.inside}
    >
      <p className={styles.say}>{TABS[slot].say}</p>
      <Shelf key={slot} slot={slot} worn={character[slot]} onWear={onWear} />
    </GameBox>
  );
});

function Shelf({ slot, worn, onWear }: { slot: Slot; worn: ClothesId | null; onWear: WardrobeProps['onWear'] }) {
  // Dresses with a file of their own for the hanger: the one for the doll is loaded now, so that it is there when tapped.
  useEffect(() => {
    for (const [id, { src }] of Object.entries(clothesArt[slot])) {
      if (src !== clothesThumb(slot, id as ClothesId).art.src) new Image().src = src;
    }
  }, [slot]);

  const cells: (ClothesId | null)[] = [null, ...clothes[slot]];
  const name = (id: ClothesId | null) => (id === null ? NOTHING[slot] : clothesLabel(slot, id));
  const choose = (index: number) => {
    const id = cells[index] ?? null;
    speak(name(id));
    onWear(slot, id);
  };
  const roving = useRovingRadio(cells.length, cells.indexOf(worn), choose);
  return (
    <div className={`${styles.shelves} ${slot === 'dress' ? styles.rail : ''}`} role="radiogroup" aria-label={TABS[slot].label}>
      {cells.map((id, index) => (
        <button
          key={id ?? 'none'}
          ref={roving.register(index)}
          type="button"
          role="radio"
          aria-checked={id === worn}
          aria-label={name(id)}
          tabIndex={roving.tabIndex(index)}
          className={styles.cell}
          onClick={() => choose(index)}
          onKeyDown={(event) => roving.onKeyDown(event, index)}
        >
          {id === null ? (
            <span className={styles.mirror}>
              <Part art={dollArt.base} crop={bareCrop[slot]} />
            </span>
          ) : (
            <>
              {slot === 'dress' && <Hanger />}
              {/* On the board, or right under the hanger. */}
              <Part {...clothesThumb(slot, id)} at={slot === 'dress' ? 'xMidYMin' : 'xMidYMax'} />
            </>
          )}
        </button>
      ))}
    </div>
  );
}

function Hanger() {
  return (
    <svg className={styles.hanger} viewBox="0 0 46 40" aria-hidden="true">
      <path className={styles.hook} d="M23 16 V10 Q23 3 29 5" />
      <path className={styles.bar} d="M23 16 L3 32 H43 Z" />
    </svg>
  );
}
