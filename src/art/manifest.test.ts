import { Resvg } from '@resvg/resvg-js';
import { clothes, garlands, ornaments, slots, stars, tinsels } from '../../shared/catalog';
import { bareCrop, canvas, clothesArt, clothesThumb, dollArt, missingArt, placeholderArt, routeAnimals, sceneArt, treeArt } from './manifest';

/** Every picture in public/art, as the app requests it. */
const files = new Set(Object.keys(import.meta.glob(['/public/art/**/*.svg', '/public/quiz/*.svg'])).map((f) => f.replace('/public', '')));

it('lists the 7 winter scene layers in order, on the scene canvas', () => {
  expect(sceneArt.winter.layers.map((l) => l.src)).toEqual(
    ['sky', 'hills', 'forest', 'cabin', 'snowman', 'ground', 'foreground'].map(
      (n) => `/art/themes/winter/scene/${n}.svg`,
    ),
  );
  for (const layer of sceneArt.winter.layers) {
    expect(layer).toMatchObject({ width: 2400, height: 1350, anchor: { x: 0, y: 0 } });
  }
});

it('has the slots from design-system 4.19', () => {
  expect(sceneArt.winter).toMatchObject({
    dollSlot: { x: 1000, y: 1170, height: 520 },
    treeSlot: { x: 1370, y: 1190, height: 720 },
    portraitFocusX: 1200,
  });
});

it('draws the doll and all clothes on the same canvas', () => {
  const doll = { width: 400, height: 800, anchor: { x: 200, y: 790 } };
  expect(dollArt.base).toMatchObject(doll);
  expect(dollArt.eyesClosed).toMatchObject(doll);
  for (const items of Object.values(clothesArt)) {
    for (const item of Object.values(items)) expect(item).toMatchObject(doll);
  }
});

it('points only to files that exist', () => {
  const refs = [
    ...sceneArt.winter.layers,
    ...sceneArt.winter.room.layers,
    dollArt.base,
    dollArt.eyesClosed,
    ...Object.values(clothesArt).flatMap((items) => Object.values(items)),
    treeArt.tree,
    ...[treeArt.stars, treeArt.ornaments, treeArt.tinsel, treeArt.garland].flatMap((g) => Object.values(g).flat()),
    ...Object.values(treeArt.icons),
    ...Object.values(routeAnimals).map((src) => ({ src })),
    placeholderArt(canvas.star),
  ];
  expect(refs.map((r) => r.src).filter((src) => !files.has(src))).toEqual([]);
});

it('reports catalog items that still use the placeholder', () => {
  expect(missingArt()).toEqual([]);
  expect(
    missingArt({
      hat: { crown: clothesArt.hat.crown, 'top-hat': placeholderArt(canvas.doll) },
      tinsel: { half: [...treeArt.tinsel['tinsel-gold'].slice(0, 2), placeholderArt(canvas.tree)] },
    }),
  ).toEqual(['hat/top-hat', 'tinsel/half']);
});

it('has a picture for everything that can hang on the tree', () => {
  expect(Object.keys(treeArt.stars)).toEqual([...stars]);
  expect(Object.keys(treeArt.ornaments)).toEqual([...ornaments]);
  expect(Object.keys(treeArt.tinsel)).toEqual([...tinsels]);
  expect(Object.keys(treeArt.garland)).toEqual([...garlands]);
  for (const rows of [...Object.values(treeArt.tinsel), ...Object.values(treeArt.garland)]) expect(rows).toHaveLength(3);
});

it('has a picture on the doll canvas for each of the 48 clothes, without text', () => {
  const sources = import.meta.glob<string>('/public/art/clothes/*/*.svg', { eager: true, query: '?raw', import: 'default' });
  const names = Object.keys(sources).map((f) => f.slice('/public/art/clothes/'.length, -'.svg'.length));
  expect(names.filter((name) => !name.startsWith('hanger/')).sort()).toEqual(
    slots.flatMap((slot) => clothes[slot].map((id) => `${slot}/${id}`)).sort(),
  );
  for (const [file, svg] of Object.entries(sources)) {
    expect(svg, file).toContain('viewBox="0 0 400 800"');
    expect(svg, file).not.toContain('<text');
  }
  for (const slot of slots) expect(Object.keys(clothesArt[slot])).toEqual([...clothes[slot]]);
});

it('has a thumbnail inside the doll canvas for all clothes, and uses every file made for a hanger', () => {
  const thumbs = slots.flatMap((slot) => clothes[slot].map((id) => clothesThumb(slot, id)));
  expect(thumbs.map(({ art }) => art.src).filter((src) => !files.has(src))).toEqual([]);
  expect(thumbs.map(({ art }) => art.src).filter((src) => src.includes('/hanger/')).sort()).toEqual([...files].filter((f) => f.includes('/hanger/')).sort());
  for (const { x, y, w, h } of [...thumbs.map(({ crop }) => crop), ...Object.values(bareCrop)]) {
    expect(Math.min(x, y, 400 - x - w, 800 - y - h)).toBeGreaterThanOrEqual(0);
  }
});

it('shows every thing whole in the wardrobe', () => {
  const sources = import.meta.glob<string>('/public/art/clothes/*/*.svg', { eager: true, query: '?raw', import: 'default' });
  const cut = slots.flatMap((slot) =>
    clothes[slot].filter((id) => {
      const { art, crop } = clothesThumb(slot, id);
      const drawn = new Resvg(sources[`/public${art.src}`]!, { font: { loadSystemFonts: false } }).getBBox()!;
      const x2 = Math.min(400, drawn.x + drawn.width);
      const y2 = Math.min(800, drawn.y + drawn.height);
      return Math.max(0, drawn.x) < crop.x || Math.max(0, drawn.y) < crop.y || x2 > crop.x + crop.w || y2 > crop.y + crop.h;
    }),
  );
  expect(cut).toEqual([]);
});

it('draws every tree picture on the canvas of its group, without text', () => {
  const sources = import.meta.glob<string>('/public/art/tree/*/*.svg', { eager: true, query: '?raw', import: 'default' });
  const box = { icons: 'width="100" height="100"', stars: '0 0 200 200', ornaments: '0 0 100 120', tinsel: '0 0 1000 1200', garland: '0 0 1000 1200' };
  expect(Object.keys(sources)).toHaveLength(3 + 12 + 12 + 36 + 36);
  for (const [file, svg] of Object.entries(sources)) {
    const group = file.split('/')[4] as keyof typeof box;
    expect(svg, file).toContain(box[group]);
    expect(svg, file).not.toContain('<text');
  }
});
