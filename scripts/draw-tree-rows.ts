/**
 * Draws the tinsels and strings of lights, three rows each, from the colours below.
 *
 *   npx tsx scripts/draw-tree-rows.ts   → public/art/tree/{tinsel,garland}/*.svg
 */
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { GarlandId, TinselId } from '../shared/catalog';

const out = path.resolve(import.meta.dirname, '../public/art/tree');

type Point = [number, number];
/** Start, control point and end of each row's hanging curve, top to bottom. */
const TINSEL_ROWS: [Point, Point, Point][] = [
  [[369, 364], [500, 466], [631, 396]],
  [[279, 584], [500, 686], [721, 616]],
  [[300, 814], [500, 916], [700, 846]],
];
const LIGHT_ROWS: { curve: [Point, Point, Point]; bulbs: number }[] = [
  { curve: [[369, 484], [500, 556], [631, 456]], bulbs: 3 },
  { curve: [[277, 714], [500, 786], [723, 686]], bulbs: 7 },
  { curve: [[174, 944], [500, 1016], [826, 916]], bulbs: 10 },
];

const pathOf = ([a, b, c]: [Point, Point, Point]) => `M${a.join(' ')} Q${b.join(' ')} ${c.join(' ')}`;
const svg = (defs: string, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1200" width="1000" height="1200"><defs>${defs}</defs>${body}</svg>\n`;

/** Light edge, body, shaded edge, outline, and the bright threads. */
type Metal = { light: string; body: string; shade: string; line: string; thread: string };
const metal = (light: string, body: string, shade: string, line: string, thread: string): Metal => ({ light, body, shade, line, thread });

const gold = metal('#FFF1B8', '#F5C02E', '#B7791F', '#8A5A0B', '#FFF7D6');
const silver = metal('#FFFFFF', '#C3CFDB', '#7F90A3', '#56677A', '#FFFFFF');
const red = metal('#FFB3BC', '#D7263D', '#8E1428', '#5E0E1B', '#FFD9DE');
const green = metal('#D3F7C4', '#7CCB3F', '#3F8A22', '#24560F', '#F0FFE4');
const blue = metal('#BFD6FF', '#2D5BD3', '#1B3A8C', '#11265E', '#DCE8FF');
const purple = metal('#E0CCFF', '#8E55DB', '#5A2E9C', '#3A1C6B', '#F1E6FF');
const pink = metal('#FFD6E8', '#F06BA8', '#A83A70', '#742248', '#FFEAF3');
const white = metal('#FFFFFF', '#F4F8FC', '#C5D3E0', '#8497AB', '#FFFFFF');
const orange = metal('#FFE0B8', '#F28C28', '#B15A0E', '#7A3B06', '#FFF0DC');
const sky = metal('#D3EDFF', '#3FA9F5', '#1C6FB0', '#0F4878', '#EAF7FF');

/** One metal; several in turn along the strand; or all of them flowing into each other. */
const tinsels: Record<TinselId, { metals: Metal[]; flowing?: true }> = {
  'tinsel-gold': { metals: [gold] },
  'tinsel-silver': { metals: [silver] },
  'tinsel-red': { metals: [red] },
  'tinsel-green': { metals: [green] },
  'tinsel-blue': { metals: [blue] },
  'tinsel-purple': { metals: [purple] },
  'tinsel-pink': { metals: [pink] },
  'tinsel-white': { metals: [white] },
  'tinsel-rainbow': { metals: [red, orange, gold, green, sky, purple], flowing: true },
  'tinsel-gold-red': { metals: [gold, red] },
  'tinsel-silver-blue': { metals: [silver, blue] },
  'tinsel-multicolor': { metals: [red, gold, green, blue, pink] },
};
const TURN = 34;

function tinsel({ metals, flowing }: (typeof tinsels)[TinselId], curve: [Point, Point, Point]): string {
  const d = pathOf(curve);
  const down = (id: string, m: Metal) =>
    `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${m.light}"/><stop offset="0.5" stop-color="${m.body}"/><stop offset="1" stop-color="${m.shade}"/></linearGradient>`;
  const first = metals[0]!;
  const line = metals.length > 1 ? '#56677A' : first.line;
  const strand = (stroke: string, extra = ' stroke-linecap="round"') =>
    `<path d="${d}" stroke="${stroke}" stroke-width="22"${extra} fill="none"/>`;

  let defs = down('tin', first);
  let body = strand('url(#tin)');
  if (flowing) {
    const stops = metals.map((m, i) => `<stop offset="${i / (metals.length - 1)}" stop-color="${m.body}"/>`).join('');
    defs = `<linearGradient id="tin" x1="0" y1="0" x2="1" y2="0">${stops}</linearGradient>`;
  } else {
    metals.slice(1).forEach((m, i) => {
      defs += down(`tin${i + 2}`, m);
      body += strand(
        `url(#tin${i + 2})`,
        ` stroke-dasharray="${TURN} ${TURN * (metals.length - 1)}" stroke-dashoffset="${-TURN * (i + 1)}"`,
      );
    });
  }
  const dark = metals.length > 1 ? '#56677A' : first.shade;
  const thread = metals.length > 1 ? '#FFFFFF' : first.thread;
  return svg(
    defs,
    `<path d="${d}" stroke="${line}" stroke-width="26" stroke-linecap="round" fill="none" opacity="0.35" transform="translate(4 6)"/>` +
      body +
      `<path d="${d}" stroke="${thread}" stroke-width="22" stroke-dasharray="3 9" fill="none" opacity="${metals.length > 1 ? 0.6 : 0.9}"/>` +
      `<path d="${d}" stroke="${dark}" stroke-width="16" stroke-dasharray="2 13" stroke-dashoffset="5" fill="none" opacity="${metals.length > 1 ? 0.45 : 0.7}"/>`,
  );
}

type Light = {
  /** Centre and edge of the glow around a bulb. */
  glow: [string, string];
  /** Bright spot, middle and edge of the glass. */
  glass: [string, string, string];
  /** Drawn around (0, 0) instead of a plain bulb. */
  shape?: string;
};
const light = (glow: Light['glow'], glass: Light['glass'], shape?: string): Light => ({ glow, glass, shape });

const warm = light(['#FFF6C8', '#FFD27A'], ['#FFFFFF', '#FFF3C4', '#FFC861']);
const lit = {
  red: light(['#FF9BA6', '#FF5A6A'], ['#FFE1E4', '#FF4D60', '#C4162D']),
  green: light(['#C0FFB0', '#6BE05A'], ['#F0FFE9', '#6FE055', '#2E9E2B']),
  blue: light(['#A9C8FF', '#5C92FF'], ['#E6EFFF', '#5B8DFF', '#1F49C4']),
  gold: light(['#FFD75E', '#FFAE00'], ['#FFF6D0', '#FFC107', '#D48806']),
  pink: light(['#FFC4DF', '#FF7DB8'], ['#FFF0F7', '#FF7DB8', '#D43F86']),
  purple: light(['#DCC0FF', '#A56BFF'], ['#F5ECFF', '#A974F5', '#6A34B8']),
};

const round = (n: number) => Math.round(n * 10) / 10;
const starPoints = Array.from({ length: 10 }, (_, i) => {
  const r = i % 2 ? 7.5 : 17;
  const a = -Math.PI / 2 + (i * Math.PI) / 5;
  return `${round(r * Math.cos(a))},${round(r * Math.sin(a))}`;
}).join(' ');
const flake = [0, 60, 120].map((a) => `<path transform="rotate(${a})" d="M0 -16 V16 M0 -9 L-5 -14 M0 -9 L5 -14 M0 9 L-5 14 M0 9 L5 14"/>`).join('');
/** A peppermint: white with six curved red stripes. */
const mint =
  `<circle r="14" fill="#FFFFFF"/>` +
  [0, 60, 120, 180, 240, 300].map((a) => `<path transform="rotate(${a})" d="M0 0 Q8 -3 7 -12 A14 14 0 0 1 13 -5 Q8 0 0 0 Z" fill="#E2344F"/>`).join('') +
  `<circle r="14" fill="none" stroke="#B5182F" stroke-width="2"/>`;

/** One kind of light, or several in turn. */
const garlands: Record<GarlandId, Light[]> = {
  'garland-warm-white': [warm],
  'garland-multicolor': [lit.red, lit.gold, lit.blue, lit.green, lit.pink],
  'garland-red': [lit.red],
  'garland-green': [lit.green],
  'garland-blue': [lit.blue],
  'garland-gold': [lit.gold],
  'garland-pink': [lit.pink],
  'garland-purple': [lit.purple],
  'garland-candy': [light(['#FFE3E7', '#FFB3BC'], warm.glass, mint)],
  'garland-stars': [
    light(['#FFF6C8', '#FFD27A'], ['#FFFFFF', '#FFE78A', '#F5B82E'], `<polygon points="${starPoints}" fill="url(#bulb)" stroke="#C98A12" stroke-width="2" stroke-linejoin="round"/>`),
  ],
  'garland-snowflakes': [
    light(['#E3F5FF', '#9AD4FA'], warm.glass, `<g fill="none" stroke-linecap="round"><g stroke="#4B93C9" stroke-width="6.5">${flake}</g><g stroke="#FFFFFF" stroke-width="3.5">${flake}</g></g>`),
  ],
  'garland-rainbow': [light(['#FFFFFF', '#D9E6FF'], warm.glass, '<ellipse rx="10" ry="15" fill="url(#bow)" stroke="#FFFFFF" stroke-width="2"/>')],
};
const BOW =
  '<linearGradient id="bow" x1="0" y1="0" x2="0" y2="1"><stop offset="0.1" stop-color="#FF4D60"/><stop offset="0.35" stop-color="#FFC107"/><stop offset="0.6" stop-color="#5BD34A"/><stop offset="0.9" stop-color="#4F86FF"/></linearGradient>';

function garland(id: GarlandId, { curve, bulbs }: (typeof LIGHT_ROWS)[number]): string {
  const lights = garlands[id];
  const suffix = (i: number) => (i === 0 ? '' : String(i + 1));
  const defs = lights
    .map(
      ({ glow, glass }, i) =>
        `<radialGradient id="glow${suffix(i)}" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${glow[0]}" stop-opacity="0.95"/><stop offset="1" stop-color="${glow[1]}" stop-opacity="0"/></radialGradient>` +
        `<radialGradient id="bulb${suffix(i)}" cx="0.4" cy="0.35" r="0.7"><stop offset="0" stop-color="${glass[0]}"/><stop offset="0.5" stop-color="${glass[1]}"/><stop offset="1" stop-color="${glass[2]}"/></radialGradient>`,
    )
    .join('');
  const [a, b, c] = curve;
  const drawn = Array.from({ length: bulbs }, (_, n) => {
    const t = (n + 1) / (bulbs + 1);
    const at = (k: 0 | 1) => (1 - t) ** 2 * a[k] + 2 * t * (1 - t) * b[k] + t ** 2 * c[k];
    const x = Math.round(at(0));
    const y = Math.round(at(1) + 14);
    const i = n % lights.length;
    const { shape } = lights[i]!;
    return (
      `<circle cx="${x}" cy="${y}" r="30" fill="url(#glow${suffix(i)})"/>` +
      `<rect x="${x - 5}" y="${y - 16}" width="10" height="9" rx="2" fill="#2A3A30"/>` +
      (shape
        ? `<g transform="translate(${x} ${y + 4})">${shape}</g>`
        : `<ellipse cx="${x}" cy="${y + 2}" rx="8" ry="12" fill="url(#bulb${suffix(i)})"/>`)
    );
  });
  return svg(
    defs + (id === 'garland-rainbow' ? BOW : ''),
    `<path d="${pathOf(curve)}" stroke="#1A3A2A" stroke-width="5" fill="none"/>${drawn.join('')}`,
  );
}

for (const row of [0, 1, 2]) {
  for (const [id, look] of Object.entries(tinsels)) {
    await writeFile(path.join(out, `tinsel/${id}-row${row + 1}.svg`), tinsel(look, TINSEL_ROWS[row]!));
  }
  for (const id of Object.keys(garlands) as GarlandId[]) {
    await writeFile(path.join(out, `garland/${id}-row${row + 1}.svg`), garland(id, LIGHT_ROWS[row]!));
  }
}
