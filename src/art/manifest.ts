import type { ThemeId } from '../../design-system/tokens/tokens';
import { clothes, type ClothesId, garlands, type GarlandId, type OrnamentId, ornaments, type Slot, type StarId, stars, type TinselId, tinsels } from '../../shared/catalog';

/** One picture file on a fixed canvas. `anchor` is the point of the canvas that is put on a slot. */
export type ArtRef = { src: string; width: number; height: number; anchor: { x: number; y: number } };

export type Point = { x: number; y: number };
export type SlotPlace = { x: number; y: number; height: number };
export type Rect = { x: number; y: number; w: number; h: number };

export type SceneArt = {
  /** Drawn in order; the doll and the tree stand between the last two. */
  layers: ArtRef[];
  dollSlot: SlotPlace;
  treeSlot: SlotPlace;
  /** Scene x that stays in the middle when a narrow screen crops the sides. */
  portraitFocusX: number;
  /** The doll's face (with its sway) and the tree's star: no overlay may cover them. */
  keepOut: Rect[];
  /** Top of the chimney, where the smoke starts. */
  smoke: Point | null;
  /** The cabin room of the dress-up game, on a canvas of the same size. */
  room: {
    /** Drawn in order, all behind the doll. */
    layers: ArtRef[];
    dollSlot: SlotPlace;
    /** The panes of the window: snow falls in them. */
    window: Rect[];
    /** Scene x that stays in the middle: in landscape the window is in the picture, too. */
    focusX: { landscape: number; portrait: number };
  };
};

export type { Slot } from '../../shared/catalog';

const PLACEHOLDER_SRC = '/art/placeholder.svg';

type Canvas = Omit<ArtRef, 'src'>;

/** Canvases from design-system §9.2. Any file can be swapped for a PNG of the same canvas. */
export const canvas = {
  scene: { width: 2400, height: 1350, anchor: { x: 0, y: 0 } },
  doll: { width: 400, height: 800, anchor: { x: 200, y: 790 } },
  tree: { width: 1000, height: 1200, anchor: { x: 500, y: 1180 } },
  ornament: { width: 100, height: 120, anchor: { x: 50, y: 0 } },
  icon: { width: 100, height: 100, anchor: { x: 50, y: 50 } },
  star: { width: 200, height: 200, anchor: { x: 100, y: 190 } },
} as const satisfies Record<string, Canvas>;

const art = (on: Canvas, file: string): ArtRef => ({ ...on, src: `/art/${file}` });

/** For a catalog item that has no picture yet. `missingArt()` lists every use. */
export const placeholderArt = (on: Canvas): ArtRef => ({ ...on, src: PLACEHOLDER_SRC });

const forEach = <Id extends string, T>(ids: readonly Id[], make: (id: Id) => T) =>
  Object.fromEntries(ids.map((id) => [id, make(id)])) as Record<Id, T>;

const treeRows = (group: 'tinsel' | 'garland', id: string): ArtRef[] =>
  [1, 2, 3].map((row) => art(canvas.tree, `tree/${group}/${id}-row${row}.svg`));

export const sceneArt: Record<ThemeId, SceneArt> = {
  winter: {
    layers: ['sky', 'hills', 'forest', 'cabin', 'snowman', 'ground', 'foreground'].map((name) =>
      art(canvas.scene, `themes/winter/scene/${name}.svg`),
    ),
    dollSlot: { x: 1000, y: 1170, height: 520 },
    treeSlot: { x: 1370, y: 1190, height: 720 },
    portraitFocusX: 1200,
    keepOut: [
      { x: 900, y: 715, w: 200, h: 165 },
      { x: 1310, y: 434, w: 120, h: 120 },
    ],
    smoke: { x: 775, y: 500 },
    room: {
      layers: ['wall', 'window', 'mirror'].map((name) => art(canvas.scene, `themes/winter/room/${name}.svg`)),
      dollSlot: { x: 1150, y: 1200, height: 960 },
      window: [
        { x: 450, y: 330, w: 142, h: 199 },
        { x: 618, y: 330, w: 142, h: 199 },
        { x: 450, y: 555, w: 142, h: 160 },
        { x: 618, y: 555, w: 142, h: 160 },
      ],
      focusX: { landscape: 1045, portrait: 1150 },
    },
  },
};

export const dollArt: { base: ArtRef; eyesClosed: ArtRef } = {
  base: art(canvas.doll, 'doll/base.svg'),
  eyesClosed: art(canvas.doll, 'doll/eyes-closed.svg'),
};

const clothesOf = <S extends Slot>(slot: S) =>
  forEach<ClothesId<S>, ArtRef>(clothes[slot], (id) => art(canvas.doll, `clothes/${slot}/${id}.svg`));

export const clothesArt: { [S in Slot]: Record<ClothesId<S>, ArtRef> } = {
  hat: clothesOf('hat'),
  glasses: clothesOf('glasses'),
  dress: clothesOf('dress'),
  shoes: clothesOf('shoes'),
};

/** The doll without a thing, for taking it off ("no hat"): the part of her canvas to show. */
export const bareCrop: Record<Slot, Rect> = {
  hat: { x: 36, y: 40, w: 328, h: 328 },
  glasses: { x: 66, y: 100, w: 268, h: 268 },
  dress: { x: 70, y: 346, w: 260, h: 260 },
  shoes: { x: 110, y: 614, w: 180, h: 180 },
};

const thumbCrop: Record<Slot, Rect> = {
  hat: { x: 30, y: 0, w: 350, h: 240 },
  glasses: { x: 44, y: 142, w: 312, h: 186 },
  dress: { x: 36, y: 344, w: 328, h: 356 },
  shoes: { x: 98, y: 664, w: 204, h: 136 },
};
/** Things that are much smaller or reach further than the others of their kind. */
const ownCrop: Partial<Record<ClothesId, Rect>> = {
  'cowboy-hat': { x: 2, y: 0, w: 396, h: 240 },
  'top-hat': { x: 20, y: 0, w: 360, h: 240 },
  beret: { x: 16, y: 0, w: 380, h: 240 },
  earmuffs: { x: 2, y: 36, w: 396, h: 258 },
  helmet: { x: 30, y: 0, w: 340, h: 370 },
  'party-hat': { x: 90, y: 0, w: 232, h: 170 },
  'funny-glasses': { x: 44, y: 142, w: 312, h: 206 },
  monocle: { x: 152, y: 172, w: 206, h: 246 },
  'princess-dress': { x: 30, y: 346, w: 340, h: 362 },
};
/** Dresses whose file paints the doll's arms or shoulders, too: on the hanger they have a file without her. */
const withSkin: ClothesId<'dress'>[] = ['snow-dress', 'sun-dress', 'star-dress', 'swimsuit', 'leotard', 'polka-dot-dress', 'princess-dress'];

/** A thing as it stands or hangs in the wardrobe: its picture and the part of it to show. */
export function clothesThumb(slot: Slot, id: ClothesId): { art: ArtRef; crop: Rect } {
  const bare = (withSkin as ClothesId[]).includes(id);
  return {
    art: bare ? art(canvas.doll, `clothes/hanger/${id}.svg`) : (clothesArt[slot] as Record<string, ArtRef>)[id]!,
    crop: ownCrop[id] ?? thumbCrop[slot],
  };
}

export const treeArt: {
  tree: ArtRef;
  /** Where a star's anchor goes, in tree canvas coordinates. */
  starPoint: Point;
  stars: Record<StarId, ArtRef>;
  ornaments: Record<OrnamentId, ArtRef>;
  /** Rows 1–3, top to bottom. */
  tinsel: Record<TinselId, ArtRef[]>;
  garland: Record<GarlandId, ArtRef[]>;
  /** For the type buttons of the ornament box. */
  icons: Record<'bubbles' | 'tinsel' | 'lights', ArtRef>;
} = {
  tree: art(canvas.tree, 'tree/tree.svg'),
  starPoint: { x: 500, y: 110 },
  stars: forEach(stars, (id) => art(canvas.star, `tree/stars/${id}.svg`)),
  ornaments: forEach(ornaments, (id) => art(canvas.ornament, `tree/ornaments/${id}.svg`)),
  tinsel: forEach(tinsels, (id) => treeRows('tinsel', id)),
  garland: forEach(garlands, (id) => treeRows('garland', id)),
  icons: forEach(['bubbles', 'tinsel', 'lights'], (id) => art(canvas.icon, `tree/icons/${id}.svg`)),
};

/** Pictures for climbing routes that are named after an animal, by that word. Others get a climbing hold. */
export const routeAnimals: Record<string, string> = {
  squirrel: '/art/routes/squirrel.svg',
  frog: '/quiz/frog.svg',
};

type Catalog = Record<string, Record<string, ArtRef | ArtRef[]>>;

const catalogArt = (): Catalog => ({
  ...clothesArt,
  stars: treeArt.stars,
  ornaments: treeArt.ornaments,
  tinsel: treeArt.tinsel,
  garland: treeArt.garland,
});

/** Catalog items still drawn with the placeholder (in any row), as `group/id`. */
export function missingArt(catalog: Catalog = catalogArt()): string[] {
  return Object.entries(catalog).flatMap(([group, items]) =>
    Object.entries(items)
      .filter(([, refs]) => [refs].flat().some((ref) => ref.src === PLACEHOLDER_SRC))
      .map(([id]) => `${group}/${id}`),
  );
}
