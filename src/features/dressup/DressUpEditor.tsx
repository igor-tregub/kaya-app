import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ClothesId, Slot } from '../../../shared/catalog';
import { type Character, knownCharacter } from '../../../shared/character';
import { prefersReducedMotion } from '../../lib/motion';
import { useViewport } from '../../lib/useViewport';
import { GameShell } from '../games/GameShell';
import { SPARKLE_MS } from '../games/Sparkles';
import { useGameSave } from '../games/useGameSave';
import { LoadGate } from '../shell/LoadGate';
import { BOX_TOP, CabinRoom, type CabinRoomProps, roomFit } from './CabinRoom';
import styles from './DressUpEditor.module.css';
import { Wardrobe } from './Wardrobe';

/** The dress-up game (PRD Req 1). */
export default function DressUpEditor() {
  return <LoadGate>{(state) => <DressUpGame saved={state.character} />}</LoadGate>;
}

function DressUpGame({ saved }: { saved: Character }) {
  const game = useGameSave({ game: 'character', saved, known: knownCharacter, savedMessage: 'Saved! 👗' });
  const { value: character, setValue: setCharacter } = game;
  const viewport = useViewport();
  const fit = useMemo(() => roomFit(viewport), [viewport]);

  const [putOn, setPutOn] = useState<CabinRoomProps['putOn']>(null);
  useEffect(() => {
    if (!putOn) return;
    const timer = setTimeout(() => setPutOn(null), SPARKLE_MS);
    return () => clearTimeout(timer);
  }, [putOn]);

  const worn = useRef(character);
  worn.current = character;
  const count = useRef(0);
  const wear = useCallback(
    (slot: Slot, id: ClothesId | null) => {
      if (worn.current[slot] === id) return;
      setCharacter((now) => ({ ...now, [slot]: id }));
      count.current += 1;
      setPutOn(id === null || prefersReducedMotion() ? null : { id: count.current, slot });
    },
    [setCharacter],
  );

  return (
    <GameShell
      title="Dress up"
      game={game}
      className={styles.room}
      boxTop={BOX_TOP}
      stage={<CabinRoom character={character} fit={fit} putOn={putOn} />}
      box={<Wardrobe character={character} onWear={wear} />}
    />
  );
}
