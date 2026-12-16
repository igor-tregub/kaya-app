/**
 * Kaya design system — typed token references for React code.
 *
 * CSS custom properties (tokens.css, winter.css) are the source of truth for styling.
 * This file gives components typed `var(...)` references, plus raw values that
 * JavaScript needs directly (animation timings, breakpoints, ornament palette).
 * Spec: design-system/README.md
 */

const v = <T extends string>(name: T) => `var(--${name})` as const;

/* ---------- Themes ---------- */

export const themes = ['winter'] as const;
export type ThemeId = (typeof themes)[number];
export const defaultTheme: ThemeId = 'winter';

/** Apply a theme by setting data-theme on <html>. */
export function applyTheme(theme: ThemeId = defaultTheme): void {
  document.documentElement.dataset.theme = theme;
}

/* ---------- Semantic colours (themed) ---------- */

export const color = {
  bg: v('color-bg'),
  surface: v('color-surface'),
  surfaceSunken: v('color-surface-sunken'),
  border: v('color-border'),
  borderStrong: v('color-border-strong'),

  text: v('color-text'),
  textSecondary: v('color-text-secondary'),
  textMuted: v('color-text-muted'),
  textOnAccent: v('color-text-on-accent'),

  primary: v('color-primary'),
  primaryPressed: v('color-primary-pressed'),
  primaryEdge: v('color-primary-edge'),
  primarySoft: v('color-primary-soft'),

  secondary: v('color-secondary'),
  secondaryPressed: v('color-secondary-pressed'),
  secondaryEdge: v('color-secondary-edge'),

  danger: v('color-danger'),

  success: v('color-success'),
  successStrong: v('color-success-strong'),
  successSoft: v('color-success-soft'),
  successText: v('color-success-text'),

  attention: v('color-attention'),
  attentionSoft: v('color-attention-soft'),
  attentionText: v('color-attention-text'),

  reward: v('color-reward'),
  rewardEdge: v('color-reward-edge'),
  rewardSoft: v('color-reward-soft'),
  rewardText: v('color-reward-text'),

  father: v('color-father'),
  fatherSoft: v('color-father-soft'),

  focus: v('color-focus'),
  scrim: v('color-scrim'),
} as const;

/** Game-styled UI materials (child screens only; README 3.10). */
export const material = {
  wood: v('material-wood'),
  woodEdge: v('material-wood-edge'),
  woodTrack: v('material-wood-track'),
  textOnWood: v('color-text-on-wood'),
  ice: v('material-ice'),
  iceBlur: v('material-ice-blur'),
  iceEdge: v('material-ice-edge'),
  outlineWidth: v('game-outline-width'),
  highlight: v('game-highlight'),
  snowcap: v('snowcap-image'),
} as const;

export const shadow = {
  1: v('shadow-1'),
  2: v('shadow-2'),
  3: v('shadow-3'),
} as const;

/* ---------- Scales (theme-independent) ---------- */

export const font = {
  family: v('font-family'),
  size: {
    '2xs': v('font-size-2xs'),
    xs: v('font-size-xs'),
    sm: v('font-size-sm'),
    md: v('font-size-md'),
    lg: v('font-size-lg'),
    xl: v('font-size-xl'),
    '2xl': v('font-size-2xl'),
    '3xl': v('font-size-3xl'),
  },
  weight: {
    regular: v('font-weight-regular'),
    bold: v('font-weight-bold'),
    heavy: v('font-weight-heavy'),
  },
  lineHeight: {
    tight: v('line-height-tight'),
    normal: v('line-height-normal'),
  },
} as const;

export const space = {
  1: v('space-1'),
  2: v('space-2'),
  3: v('space-3'),
  4: v('space-4'),
  5: v('space-5'),
  6: v('space-6'),
  7: v('space-7'),
  8: v('space-8'),
} as const;

export const size = {
  tapMin: v('tap-min'),
  tapComfort: v('tap-comfort'),
  tapFatherMin: v('tap-father-min'),
  icon: { sm: v('icon-sm'), md: v('icon-md'), lg: v('icon-lg'), xl: v('icon-xl') },
  quizCard: v('quiz-card-size'),
  pickerSwatch: v('picker-swatch-size'),
  contentMax: v('content-max'),
} as const;

export const radius = {
  sm: v('radius-sm'),
  md: v('radius-md'),
  lg: v('radius-lg'),
  pill: v('radius-pill'),
} as const;

export const zIndex = {
  base: 0,
  raised: 10,
  drag: 100,
  sheet: 200,
  overlay: 300,
  toast: 400,
  celebration: 500,
} as const;

/* ---------- Motion (raw values for JS-driven animation) ---------- */

export const duration = {
  fast: 120,
  base: 200,
  slow: 350,
  celebrate: 1600,
} as const;

export const easing = {
  standard: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
  bounce: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
  exit: 'cubic-bezier(0.4, 0, 1, 1)',
} as const;

/** True when the user asked the OS to reduce motion. Check before JS animations. */
export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/* ---------- Breakpoints (CSS media queries can't read variables) ---------- */

export const breakpoints = {
  /** Phones: < 700px */
  compact: 0,
  /** iPad portrait (mini 744 → Air/Pro 834): 700–1023px */
  regular: 700,
  /** iPad landscape: ≥ 1024px */
  wide: 1024,
} as const;

export const media = {
  regular: `(min-width: ${breakpoints.regular}px)`,
  wide: `(min-width: ${breakpoints.wide}px)`,
} as const;

/* ---------- Ornament palette (game content, not themed) ---------- */

/** The 12 preset colours for bubbles (PRD Req 11.2.3). `name` is spoken in English on tap. */
export const ornamentPalette = [
  { id: 'red', name: 'red', hex: '#D7263D' },
  { id: 'orange', name: 'orange', hex: '#F28C28' },
  { id: 'yellow', name: 'yellow', hex: '#F5C02E' },
  { id: 'lime', name: 'lime', hex: '#8BC34A' },
  { id: 'green', name: 'green', hex: '#2E9E5B' },
  { id: 'teal', name: 'teal', hex: '#1FA6A6' },
  { id: 'sky', name: 'sky blue', hex: '#3FA9F5' },
  { id: 'blue', name: 'blue', hex: '#2D5BD3' },
  { id: 'purple', name: 'purple', hex: '#7A4CC2' },
  { id: 'pink', name: 'pink', hex: '#F06BA8' },
  { id: 'white', name: 'white', hex: '#FFFFFF' },
  { id: 'silver', name: 'silver', hex: '#B8C2CC' },
] as const;

export type OrnamentColorId = (typeof ornamentPalette)[number]['id'];

/* ---------- Limits used by components ---------- */

export const limits = {
  /** Christmas tree (PRD Req 11.8) */
  tree: { hanging: 30, star: 1, tinselRows: 3, garlandRows: 3 },
  /** Stepper max routes per type in one session */
  routesPerType: 30,
} as const;
