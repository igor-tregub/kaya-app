/** Everything that can hang on the tree. The ids are stored with a saved tree: never rename or remove one. */

/** Value: how many parts of the bubble can be painted (the ball, then its pattern). */
export const patterns = {
  solid: 1,
  stripes: 2,
  dots: 2,
  stars: 2,
  zigzag: 2,
  snowflakes: 2,
  hearts: 2,
  checks: 2,
  swirl: 3,
  bands: 3,
  confetti: 3,
  diamonds: 3,
} as const;
export type PatternId = keyof typeof patterns;
export const patternIds = Object.keys(patterns) as PatternId[];

export const ornaments = [
  'pinecone',
  'bell',
  'candy-cane',
  'snowflake',
  'gingerbread',
  'angel',
  'heart',
  'icicle',
  'reindeer',
  'hot-dog',
  'pizza',
  'dinosaur',
] as const;
export type OrnamentId = (typeof ornaments)[number];

export const stars = [
  'gold-star',
  'silver-star',
  'red-star',
  'six-point-star',
  'eight-point-star',
  'glitter-star',
  'comet-star',
  'snowflake-star',
  'rainbow-star',
  'star-struck',
  'dizzy-star',
  'sun-face',
] as const;
export type StarId = (typeof stars)[number];

export const tinsels = [
  'tinsel-gold',
  'tinsel-silver',
  'tinsel-red',
  'tinsel-green',
  'tinsel-blue',
  'tinsel-purple',
  'tinsel-pink',
  'tinsel-white',
  'tinsel-rainbow',
  'tinsel-gold-red',
  'tinsel-silver-blue',
  'tinsel-multicolor',
] as const;
export type TinselId = (typeof tinsels)[number];

export const garlands = [
  'garland-warm-white',
  'garland-multicolor',
  'garland-red',
  'garland-green',
  'garland-blue',
  'garland-gold',
  'garland-pink',
  'garland-purple',
  'garland-candy',
  'garland-stars',
  'garland-snowflakes',
  'garland-rainbow',
] as const;
export type GarlandId = (typeof garlands)[number];

/** The paints. Same list and order as `ornamentPalette` in the design tokens; a painting stores the position + 1. */
export const colors = [
  'red',
  'orange',
  'yellow',
  'lime',
  'green',
  'teal',
  'sky',
  'blue',
  'purple',
  'pink',
  'white',
  'silver',
] as const;
export type ColorId = (typeof colors)[number];

/** The English name of an item, as it is shown and spoken: "tinsel-gold-red" → "gold red". */
export const labelOf = (id: string): string => id.replace(/^(tinsel|garland)-/, '').replaceAll('-', ' ');
