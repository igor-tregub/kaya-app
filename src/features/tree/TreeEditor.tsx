import { type PointerEvent, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { defaultTheme } from '../../../design-system/tokens/tokens';
import { type GarlandId, labelOf, type PatternId, type StarId, type TinselId } from '../../../shared/catalog';
import {
  type Bubble,
  EMPTY_TREE,
  freeSpot,
  type HangingItem,
  type HangingSize,
  isInsideTree,
  knownTree,
  type Ornament,
  type Tree,
  TREE_CANVAS,
  TREE_LIMITS,
} from '../../../shared/tree';
import { type Point, sceneArt, treeArt } from '../../art/manifest';
import { useToast } from '../../components/toast-context';
import { prefersReducedMotion } from '../../lib/motion';
import { speak } from '../../lib/speech';
import { useViewport } from '../../lib/useViewport';
import { AskDialog } from '../games/AskDialog';
import { same } from '../games/gameDraft';
import { GameShell } from '../games/GameShell';
import { type Spark, SPARKLE_MS } from '../games/Sparkles';
import { useGameSave } from '../games/useGameSave';
import { RoundButton } from '../home/RoundButton';
import { LoadGate } from '../shell/LoadGate';
import { BubbleGloss } from './Bubble';
import { describeItem } from './describeItem';
import { mergeTree } from './mergeTree';
import { OrnamentBox, type RowGroup } from './OrnamentBox';
import { PaintStudio } from './PaintStudio';
import { PlacedItemMenu } from './PlacedItemMenu';
import { itemAt, middleOf, TreeCanvas } from './TreeCanvas';
import styles from './TreeEditor.module.css';
import { BOX_TOP, toScreen, toTree, treeFit } from './treeFit';
import { HangingArt, type TreeViewProps } from './TreeView';
import { type DragPoint, useDrag } from './useDrag';

/** The Christmas tree game (PRD Req 11). */
export default function TreeEditor() {
  return <LoadGate>{(state) => <TreeGame saved={state.tree} />}</LoadGate>;
}

const scene = sceneArt[defaultTheme];
/** On touch the item is drawn this far above the finger, so that she can see it; there it also lands. */
const LIFT_PX = 36;
const FLY_BACK_MS = 350;
/** Where the sparkles of a row begin, in tree units. */
const ROW_Y = { tinsel: [430, 650, 880], garland: [520, 750, 980] } as const;

type Held = {
  item: Bubble | Ornament;
  /** Set for an item that is on the tree already. */
  uid: string | null;
  /** Where it flies back to. */
  home: () => Point;
};
type Hung = { popping: NonNullable<TreeViewProps['popping']>; sparks: Spark[] };

function TreeGame({ saved }: { saved: Tree }) {
  const toast = useToast();
  const viewport = useViewport();
  const fit = useMemo(() => treeFit(viewport, scene), [viewport]);
  const game = useGameSave({ game: 'tree', saved, known: knownTree, savedMessage: 'Saved! 🎄', merge: mergeTree });
  const { value: tree, setValue: setTree, saving } = game;
  const full = tree.hanging.length >= TREE_LIMITS.hanging;

  const [studio, setStudio] = useState<{ item: Bubble; uid: string | null } | null>(null);
  const [menuUid, setMenuUid] = useState<string | null>(null);
  const [clearing, setClearing] = useState(false);
  const menuItem = tree.hanging.find((item) => item.uid === menuUid);
  useEffect(() => setMenuUid(null), [viewport, saving]);

  // ---------- Hanging things up ----------

  const [hung, setHung] = useState<Hung | null>(null);
  const count = useRef(0);
  const celebrate = (what: string, places: Point[]) => {
    count.current += 1;
    const sparks = prefersReducedMotion() ? [] : places.map(({ x, y }, i) => ({ id: count.current * 10 + i, x, y }));
    setHung({ popping: { what, count: count.current }, sparks });
  };
  const sparks = hung?.sparks;
  useEffect(() => {
    if (!sparks?.length) return;
    const timer = setTimeout(() => setHung((now) => now && { ...now, sparks: [] }), SPARKLE_MS);
    return () => clearTimeout(timer);
  }, [sparks]);

  const boxRef = useRef<HTMLDivElement>(null);
  /** At 30 nothing more is added: the box says so. */
  const refuse = () => {
    speak('The tree is full!');
    if (prefersReducedMotion()) return;
    boxRef.current?.animate?.(
      [0, -8, 8, -8, 0].map((x) => ({ transform: `translateX(${x}px)` })),
      { duration: 400 },
    );
  };

  const hang = (item: Bubble | Ornament, at: Point, uid: string = crypto.randomUUID()) => {
    const next = { uid, ...item, x: at.x, y: at.y } as HangingItem;
    // On top of the others, also when it was only moved.
    setTree((now) => ({ ...now, hanging: [...now.hanging.filter((i) => i.uid !== uid), next] }));
    celebrate(uid, [{ x: at.x * TREE_CANVAS.width, y: at.y * TREE_CANVAS.height + middleOf(item) }]);
  };
  const change = (uid: string, edit: (item: HangingItem) => HangingItem) => {
    setTree((now) => ({ ...now, hanging: now.hanging.map((item) => (item.uid === uid ? edit(item) : item)) }));
    celebrate(uid, []);
  };
  const hangAnywhere = (ornament: Ornament) => {
    speak(labelOf(ornament.ornament));
    if (full) refuse();
    else hang(ornament, freeSpot(tree));
  };

  // ---------- Dragging ----------

  const [held, setHeld] = useState<Held | null>(null);
  const ghostRef = useRef<SVGGElement>(null);
  const ghostAt = useRef<{ point: Point; scale: number }>({ point: { x: 0, y: 0 }, scale: 1 });
  const flight = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(flight.current), []);

  // Moved by hand, not through React: the rest of the screen stays as it is while the finger moves.
  const placeGhost = () => {
    const { point, scale } = ghostAt.current;
    if (ghostRef.current) ghostRef.current.style.transform = `translate(${point.x}px, ${point.y}px) scale(${scale})`;
  };
  useLayoutEffect(placeGhost, [held]);

  /** Where the hook is while a finger holds the item by its middle. */
  const hookAt = ({ x, y, touch }: DragPoint, item: Bubble | Ornament): Point => {
    const middle = middleOf(item) * fit.unit;
    return { x, y: y - middle - (touch ? LIFT_PX + middle / 2 : 0) };
  };
  const letGo = () => {
    clearTimeout(flight.current);
    setHeld(null);
  };
  const flyBack = ({ home }: Held) => {
    if (prefersReducedMotion() || !ghostRef.current) return letGo();
    ghostRef.current.classList.add(styles.back!);
    ghostAt.current = { point: home(), scale: fit.unit };
    placeGhost();
    flight.current = setTimeout(() => setHeld(null), FLY_BACK_MS);
  };

  const grab = useDrag<Held>({
    onTap: ({ item, uid }, at) => {
      if (uid === null) return hangAnywhere(item as Ornament);
      const target = itemAt(tree, fit, at.x, at.y);
      if (target) openMenu(target);
    },
    onMove: (what, at) => {
      if (what.uid === null && full) {
        if (held === null && !refused.current) refuse();
        refused.current = true;
        return;
      }
      ghostAt.current = { point: hookAt(at, what.item), scale: fit.unit * 1.1 };
      placeGhost();
      if (held !== what) setHeld(what);
    },
    onDrop: (what, at) => {
      if (what.uid === null && full) return;
      const hook = hookAt(at, what.item);
      const { x, y } = toTree(fit, hook.x, hook.y);
      if (!isInsideTree(x, y)) return flyBack(what);
      letGo();
      hang(what.item, { x, y }, what.uid ?? undefined);
    },
    onCancel: flyBack,
  });
  const refused = useRef(false);
  const press = (event: PointerEvent<Element>, what: Held) => {
    // A second finger must not take away what the first one holds.
    if (!event.isPrimary) return;
    refused.current = false;
    letGo();
    grab(event, what);
  };

  const openMenu = (item: HangingItem) => {
    speak(describeItem(item));
    setMenuUid(item.uid);
  };
  const pressTree = (event: PointerEvent<Element>) => {
    const item = itemAt(tree, fit, event.clientX, event.clientY);
    if (item) press(event, { item, uid: item.uid, home: () => toScreen(fit, item) });
  };
  const pressOrnament = (event: PointerEvent<Element>, item: Ornament) => {
    const tile = event.currentTarget;
    press(event, {
      item,
      uid: null,
      home: () => {
        const r = tile.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 4 };
      },
    });
  };

  // ---------- The box ----------

  // The box is drawn again only when the tree changes, so its callbacks keep their identity and read the latest.
  const latest = useRef({ full, refuse, hangAnywhere, pressOrnament, openMenu, pressTree, celebrate });
  latest.current = { full, refuse, hangAnywhere, pressOrnament, openMenu, pressTree, celebrate };
  const onBubble = useCallback((size: HangingSize, pattern: PatternId) => {
    if (latest.current.full) return latest.current.refuse();
    setStudio({ item: { kind: 'bubble', pattern, paint: null, size }, uid: null });
  }, []);
  const onStar = useCallback((star: StarId | null) => {
    setTree((now) => ({ ...now, star }));
    if (star) latest.current.celebrate('star', [{ x: treeArt.starPoint.x, y: treeArt.starPoint.y - 80 }]);
  }, []);
  const onRow = useCallback((group: RowGroup, row: number, id: TinselId | GarlandId | null) => {
    setTree((now) => ({ ...now, [group]: now[group].map((old, i) => (i === row ? id : old)) }));
    if (id) latest.current.celebrate(group, [380, 500, 620].map((x) => ({ x, y: ROW_Y[group][row]! })));
  }, []);
  const onPressOrnament = useCallback((event: PointerEvent<Element>, item: Ornament) => latest.current.pressOrnament(event, item), []);
  const onOrnament = useCallback((item: Ornament) => latest.current.hangAnywhere(item), []);
  const onPressTree = useCallback((event: PointerEvent<Element>) => latest.current.pressTree(event), []);
  const onItem = useCallback((item: HangingItem) => latest.current.openMenu(item), []);

  // Said once per visit.
  const hinted = useRef(false);
  const paintDone = (paint: string | null) => {
    const { item, uid } = studio!;
    setStudio(null);
    if (uid !== null) return change(uid, (old) => ({ ...old, paint }) as HangingItem);
    hang({ ...item, paint }, freeSpot(tree));
    if (!hinted.current) toast.success('Drag it wherever you like!', { keepAttention: true });
    hinted.current = true;
  };

  const isEmpty = same(tree, EMPTY_TREE);

  return (
    <GameShell
      title="Christmas tree"
      game={game}
      boxTop={BOX_TOP}
      boxRef={boxRef}
      stage={
        <TreeCanvas
          tree={tree}
          fit={fit}
          scene={scene}
          hiddenUid={held?.uid ?? null}
          popping={hung?.popping ?? null}
          sparks={sparks ?? NO_SPARKS}
          onPress={onPressTree}
          onItem={onItem}
        />
      }
      tools={<RoundButton variant="tool" emoji="🧹" label="Clear" onClick={() => !isEmpty && setClearing(true)} />}
      box={
        <OrnamentBox
          tree={tree}
          full={full}
          onBubble={onBubble}
          onPressOrnament={onPressOrnament}
          onOrnament={onOrnament}
          onStar={onStar}
          onRow={onRow}
        />
      }
    >
      {held && (
        <svg className={styles.ghost} data-testid="dragged" aria-hidden="true">
          <BubbleGloss id="ghost-gloss" />
          <g ref={ghostRef} className={styles.lifted}>
            <HangingArt item={held.item} gloss="ghost-gloss" />
          </g>
        </svg>
      )}

      {menuItem && (
        <PlacedItemMenu
          key={menuItem.uid}
          item={menuItem}
          at={toScreen(fit, menuItem)}
          onPaint={() => {
            setMenuUid(null);
            if (menuItem.kind === 'bubble') setStudio({ item: menuItem, uid: menuItem.uid });
          }}
          onResize={() => {
            setMenuUid(null);
            change(menuItem.uid, (item) => ({ ...item, size: item.size === 'large' ? 'small' : 'large' }));
          }}
          onRemove={() => {
            setMenuUid(null);
            setTree((now) => ({ ...now, hanging: now.hanging.filter((item) => item.uid !== menuItem.uid) }));
          }}
          onClose={() => setMenuUid(null)}
        />
      )}

      {studio && <PaintStudio item={studio.item} onDone={paintDone} onClose={() => setStudio(null)} />}

      {clearing && (
        <AskDialog
          question="Take everything off the tree?"
          yes={{
            label: 'Yes, clear it',
            icon: '🧹',
            onClick: () => {
              setClearing(false);
              setTree(EMPTY_TREE);
            },
          }}
          no={{ label: 'No', onClick: () => setClearing(false) }}
          onClose={() => setClearing(false)}
        />
      )}
    </GameShell>
  );
}

const NO_SPARKS: Spark[] = [];
