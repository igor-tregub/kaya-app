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
import { type ArtRef, treeArt } from '../../art/manifest';
import { ChoiceChips } from '../../components/ChoiceChips';
import { useRovingRadio } from '../../components/useRovingRadio';
import { speak } from '../../lib/speech';
import snow from '../home/snowcap.module.css';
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
  const panelId = useId();
  const roving = useRovingRadio(TABS.length, TABS.findIndex((t) => t.id === tab), (index) => setTab(TABS[index]!.id));

  const sizes = <ChoiceChips label="Size" options={SIZES} value={size} onChange={setSize} onPress={speak} />;
  const say = (text: string) => (
    <p className={`${styles.say} ${full ? styles.isFull : ''}`} role="status">
      {full ? 'The tree is full! Take something off first.' : text}
    </p>
  );

  return (
    <section className={`${styles.box} ${snow.snowcap}`} aria-label="Ornament box">
      <div className={styles.tabs} role="tablist" aria-label="Decorations">
        {TABS.map(({ id, label, art, counted }, index) => (
          <button
            key={id}
            ref={roving.register(index)}
            type="button"
            role="tab"
            aria-selected={id === tab}
            aria-controls={panelId}
            aria-label={counted && full ? `${label}, full` : label}
            tabIndex={roving.tabIndex(index)}
            className={styles.tab}
            onClick={() => setTab(id)}
            onKeyDown={(event) => roving.onKeyDown(event, index)}
          >
            <img src={art.src} alt="" draggable={false} />
            <span className={styles.tabLabel}>{label}</span>
            {counted && full && <span className={styles.full}>Full</span>}
          </button>
        ))}
      </div>

      <div id={panelId} className={styles.inside} role="tabpanel" aria-label={TABS.find((t) => t.id === tab)!.label}>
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
      </div>
    </section>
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
  ids: readonly Id[];
  value: Id | null;
  onChange: (id: Id | null) => void;
  picture: (id: Id) => ReactNode;
  /** On the tree's green, so that pale colours can be seen. */
  green?: boolean;
}

/** One out of twelve, or none. The name is spoken. */
function Tiles<Id extends string>({ label, ids, value, onChange, picture, green = false }: TilesProps<Id>) {
  const cells: (Id | null)[] = [null, ...ids];
  const choose = (index: number) => {
    const id = cells[index] ?? null;
    speak(id === null ? 'None' : labelOf(id));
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
          aria-label={id === null ? 'None' : labelOf(id)}
          tabIndex={roving.tabIndex(index)}
          className={`${styles.tile} ${green && id !== null ? styles.green : ''}`}
          onClick={() => choose(index)}
          onKeyDown={(event) => roving.onKeyDown(event, index)}
        >
          {id === null ? <span aria-hidden="true">🚫</span> : picture(id)}
        </button>
      ))}
    </div>
  );
}
