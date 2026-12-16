import { memo, type PointerEvent, type ReactNode, useId, useState } from 'react';
import {
  garlands,
  type GarlandId,
  labelOf,
  type OrnamentId,
  ornaments,
  type PatternId,
  patternIds,
  type StarId,
  stars,
  type TinselId,
  tinsels,
} from '../../../shared/catalog';
import type { HangingSize, Ornament, Tree } from '../../../shared/tree';
import { ArtImage } from '../../art/ArtImage';
import { BUBBLE_RADIUS } from '../../art/bubbleArt';
import { type ArtRef, type Rect, treeArt } from '../../art/manifest';
import { ChoiceChips } from '../../components/ChoiceChips';
import { useRovingRadio } from '../../components/useRovingRadio';
import { speak } from '../../lib/speech';
import { GameBox } from '../games/GameBox';
import { NothingMirror } from '../games/NothingMirror';
import { BallShine, BubbleGloss, PlainBall } from './Bubble';
import styles from './OrnamentBox.module.css';

type Tab = 'bubbles' | 'ornaments' | 'star' | 'tinsel' | 'garland';
export type RowGroup = 'tinsel' | 'garland';

const TABS: { id: Tab; label: string; art: ArtRef; counted?: true }[] = [
  { id: 'bubbles', label: 'Bubbles', art: treeArt.icons.bubbles, counted: true },
  { id: 'ornaments', label: 'Ornaments', art: treeArt.ornaments.bell, counted: true },
  { id: 'star', label: 'Star', art: treeArt.stars['gold-star'] },
  { id: 'tinsel', label: 'Tinsel', art: treeArt.icons.tinsel },
  { id: 'garland', label: 'Lights', art: treeArt.icons.lights },
];

const SIZES: { value: HangingSize; label: string }[] = [
  { value: 'small', label: 'Small' },
  { value: 'large', label: 'Large' },
];
const ROWS = [
  { value: '0', label: 'Top' },
  { value: '1', label: 'Middle' },
  { value: '2', label: 'Bottom' },
];

/** Where the tree is bare: its top, and branches. */
const NOTHING: Record<'star' | RowGroup, { name: string; crop: Rect }> = {
  star: { name: 'no star', crop: { x: 360, y: 20, w: 280, h: 280 } },
  tinsel: { name: 'no tinsel', crop: { x: 400, y: 330, w: 200, h: 200 } },
  garland: { name: 'no lights', crop: { x: 400, y: 420, w: 200, h: 200 } },
};

export interface OrnamentBoxProps {
  tree: Tree;
  /** 30 bubbles and ornaments hang on the tree. */
  full: boolean;
  onBubble: (size: HangingSize, pattern: PatternId) => void;
  /** A finger is on an ornament: it may become a drag or a tap. */
  onPressOrnament: (event: PointerEvent<Element>, ornament: Ornament) => void;
  /** Enter on an ornament. */
  onOrnament: (ornament: Ornament) => void;
  onStar: (star: StarId | null) => void;
  onRow: (group: RowGroup, row: number, id: TinselId | GarlandId | null) => void;
}

/** The wooden box: five compartments, one open at a time. */
export const OrnamentBox = memo(function OrnamentBox(props: OrnamentBoxProps) {
  const { tree, full } = props;
  const [tab, setTab] = useState<Tab>('bubbles');
  const [size, setSize] = useState<HangingSize>('large');
  const [row, setRow] = useState({ tinsel: 0, garland: 0 });

  const sizes = <ChoiceChips label="Size" options={SIZES} value={size} onChange={setSize} onPress={speak} />;
  const say = (text: string) => (
    <p className={`${styles.say} ${full ? styles.isFull : ''}`} role="status">
      {full ? 'The tree is full! Take something off first.' : text}
    </p>
  );

  return (
    <GameBox
      label="Ornament box"
      tabsLabel="Decorations"
      tabs={TABS.map(({ id, label, art, counted }) => ({
        id,
        label,
        picture: <img src={art.src} alt="" draggable={false} />,
        note: counted && full ? 'Full' : undefined,
      }))}
      tab={tab}
      onTab={setTab}
    >
      {tab === 'bubbles' && (
        <>
          {say('Pick a bubble to paint')}
          {sizes}
          <div className={styles.grid} role="group" aria-label="Patterns">
            {patternIds.map((pattern) => (
              <button key={pattern} type="button" className={styles.tile} aria-label={pattern} onClick={() => props.onBubble(size, pattern)}>
                <BallPicture pattern={pattern} />
              </button>
            ))}
          </div>
        </>
      )}
      {tab === 'ornaments' && (
        <>
          {say('Drag one to the tree')}
          {sizes}
          <div className={styles.grid} role="group" aria-label="Ornaments">
            {ornaments.map((ornament: OrnamentId) => {
              const item: Ornament = { kind: 'ornament', ornament, size };
              return (
                <button
                  key={ornament}
                  type="button"
                  className={`${styles.tile} ${styles.take}`}
                  aria-label={labelOf(ornament)}
                  onPointerDown={(event) => props.onPressOrnament(event, item)}
                  // A finger's tap comes through the line above; this is Enter, or a screen reader.
                  onClick={(event) => event.detail === 0 && props.onOrnament(item)}
                >
                  <img src={treeArt.ornaments[ornament].src} alt="" draggable={false} />
                </button>
              );
            })}
          </div>
        </>
      )}
      {tab === 'star' && (
        <Tiles
          label="Star"
          nothing={NOTHING.star}
          ids={stars}
          value={tree.star}
          onChange={props.onStar}
          picture={(id) => <img src={treeArt.stars[id].src} alt="" draggable={false} />}
        />
      )}
      {(tab === 'tinsel' || tab === 'garland') && (
        <>
          <div className={styles.rowChips}>
            <ChoiceChips
              label="Row"
              options={ROWS}
              value={String(row[tab])}
              onChange={(value) => setRow((before) => ({ ...before, [tab]: Number(value) }))}
              onPress={(value) => speak(ROWS[Number(value)]!.label)}
            />
          </div>
          <Tiles<TinselId | GarlandId>
            key={tab}
            label={tab === 'tinsel' ? 'Tinsel' : 'Lights'}
            nothing={NOTHING[tab]}
            ids={tab === 'tinsel' ? tinsels : garlands}
            value={tree[tab][row[tab]] ?? null}
            onChange={(id) => props.onRow(tab, row[tab], id)}
            green
            picture={(id) => (
              <svg viewBox={tab === 'tinsel' ? '430 360 140 110' : '410 435 180 150'}>
                <ArtImage art={(treeArt[tab] as Record<string, ArtRef[]>)[id]![0]!} />
              </svg>
            )}
          />
        </>
      )}
    </GameBox>
  );
});

function BallPicture({ pattern }: { pattern: PatternId }) {
  const gloss = useId();
  const r = BUBBLE_RADIUS.large;
  return (
    <svg viewBox="-46 -46 92 92" aria-hidden="true">
      <BubbleGloss id={gloss} />
      <PlainBall pattern={pattern} r={r} />
      <BallShine r={r} gloss={gloss} />
    </svg>
  );
}

interface TilesProps<Id extends string> {
  label: string;
  nothing: { name: string; crop: Rect };
  ids: readonly Id[];
  value: Id | null;
  onChange: (id: Id | null) => void;
  picture: (id: Id) => ReactNode;
  /** On the tree's green, so that pale colours can be seen. */
  green?: boolean;
}

/** One out of twelve, or none. The name is spoken. */
function Tiles<Id extends string>({ label, nothing, ids, value, onChange, picture, green = false }: TilesProps<Id>) {
  const cells: (Id | null)[] = [null, ...ids];
  const name = (id: Id | null) => (id === null ? nothing.name : labelOf(id));
  const choose = (index: number) => {
    const id = cells[index] ?? null;
    speak(name(id));
    onChange(id);
  };
  const roving = useRovingRadio(cells.length, cells.indexOf(value), choose);
  return (
    <div className={`${styles.grid} ${green ? styles.rows : ''}`} role="radiogroup" aria-label={label}>
      {cells.map((id, index) => (
        <button
          key={id ?? 'none'}
          ref={roving.register(index)}
          type="button"
          role="radio"
          aria-checked={id === value}
          aria-label={name(id)}
          tabIndex={roving.tabIndex(index)}
          className={`${styles.tile} ${green && id !== null ? styles.green : ''}`}
          onClick={() => choose(index)}
          onKeyDown={(event) => roving.onKeyDown(event, index)}
        >
          {id === null ? <NothingMirror art={treeArt.tree} crop={nothing.crop} /> : picture(id)}
        </button>
      ))}
    </div>
  );
}
