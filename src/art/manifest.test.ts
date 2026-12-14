import { canvas, clothesArt, dollArt, missingArt, placeholderArt, sceneArt, treeArt } from './manifest';

/** Every picture in public/art, as the app requests it. */
const files = new Set(Object.keys(import.meta.glob('/public/art/**/*.svg')).map((f) => f.replace('/public', '')));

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
    dollArt.base,
    dollArt.eyesClosed,
    ...Object.values(clothesArt).flatMap((items) => Object.values(items)),
    treeArt.tree,
    ...[treeArt.stars, treeArt.ornaments, treeArt.tinsel, treeArt.garland].flatMap((g) => Object.values(g).flat()),
    placeholderArt(canvas.star),
  ];
  expect(refs.map((r) => r.src).filter((src) => !files.has(src))).toEqual([]);
});

it('reports catalog items that still use the placeholder', () => {
  expect(missingArt()).toEqual([]);
  expect(
    missingArt({
      hat: { crown: clothesArt.hat.crown!, 'top-hat': placeholderArt(canvas.doll) },
      tinsel: { half: [...treeArt.tinsel['tinsel-gold']!.slice(0, 2), placeholderArt(canvas.tree)] },
    }),
  ).toEqual(['hat/top-hat', 'tinsel/half']);
});
