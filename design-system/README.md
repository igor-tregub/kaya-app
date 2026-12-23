# Kaya Design System — Winter

Version 0.1 · Theme: **Winter** ("cosy snowy day") · Main device: Apple iPad (Safari, Home Screen PWA)

This is the visual language for the Kaya app described in [Kaya App - PRD.md](../Kaya%20App%20-%20PRD.md). It defines tokens, components and patterns so every screen looks and behaves the same, and so new themes can be added later without touching screens.

| File | What it holds |
|---|---|
| [tokens/tokens.css](tokens/tokens.css) | Theme-independent scales: spacing, type, radius, sizing, motion, z-index |
| [tokens/winter.css](tokens/winter.css) | The Winter theme: palette and semantic colour tokens, shadows, background |
| [tokens/base.css](tokens/base.css) | Base element styles and iPad/Safari touch rules |
| [tree-sample.html](tree-sample.html) | Playable sample of the Christmas tree game. Approved 2026-12-16: the reference for the game. Saving is a stand-in, and only some items are drawn |
| [dress-up-sample.html](dress-up-sample.html) | Playable sample of the dress-up game: cabin room, mirror, wardrobe. Approved 2026-12-16 |
| [tokens/tokens.ts](tokens/tokens.ts) | Typed references to the CSS variables, plus raw values JavaScript needs (motion timings, breakpoints, ornament palette) |
| [style-sample.html](style-sample.html) | Style sample of the illustrated home scene (doll, tree, cabin, game-styled overlays). Approved 2026-12-14: the reference for all further art |
| [quiz-sample.html](quiz-sample.html) | Playable style sample of the English quiz. Approved 2026-12-14: the reference for the quiz screen. Its pictures are system emoji standing in for Fluent flat ones |
| [preview.html](preview.html) | Visual preview built on the real token files: colours with live contrast checks, type, spacing, motion and interactive component mock-ups |

**Viewing the preview:** it must be served over HTTP (browsers block some features on `file://`). From the repo root run `python3 -m http.server 4321` and open http://localhost:4321/design-system/preview.html (or `style-sample.html`).

Import order in the app: `tokens.css` → `winter.css` → `base.css`.

---

## 1. Principles

1. **No reading required.** Kaya is a young child and the UI is in English, a language she is learning. Every action has an icon (or Fluent Emoji) plus a short English label; important prompts are also spoken.
2. **Big and forgiving.** Touch targets are at least 60 pt, controls sit at least 12 pt apart, and every destructive action is reachable only in father mode.
3. **Reward, never punish.** Correct answers and earned points get bright, bouncy feedback. Wrong quiz answers get a calm "here's the right one", never red crosses or buzzers.
4. **Colour is never the only signal.** Every state also changes an icon, a shape or a label.
5. **Theme through tokens only.** Components use semantic tokens (`--color-primary`), never palette values (`--winter-berry-500`) or hex codes. A new theme replaces one file.
6. **A picture-book world.** Kaya's screens look like a kids' game: a painted snowy scene, a chibi doll, glossy ornaments, wooden signs and frosted-ice panels. Father-mode screens stay plain and clean.
7. **Calm by default, joyful at moments.** The resting UI is soft and quiet; motion and colour peak at the moments that matter (points earned, goal reached, quiz finished).

---

## 2. Theming architecture

Three layers:

| Layer | Example | Lives in | Changes per theme? |
|---|---|---|---|
| Palette (primitives) | `--winter-berry-500` | `winter.css` | Yes (each theme has its own palette) |
| Semantic tokens | `--color-primary`, `--shadow-2`, `--theme-background` | `winter.css` | Yes (same names, new values) |
| Scales | `--space-4`, `--font-size-lg`, `--radius-md` | `tokens.css` | No |

- The theme is set with `data-theme="winter"` on `<html>`. `:root` also falls back to Winter, so the app is styled even before the attribute is set.
- **Rule:** components may only read semantic tokens and scales. Palette variables are private to their theme file.
- **Adding a theme later** (PRD future extension): copy `winter.css`, rename the palette prefix, re-map every semantic token, check contrast (section 3.1), add the id to `themes` in `tokens.ts`.
- Theme-able beyond colour: UI materials (wood, ice, snow caps, section 3.10), the home scene and the cabin room (section 9), background art (`--theme-background`), snowfall decoration (`--theme-snowfall`), and later sound sets. The doll, clothes, tree and ornaments are shared by all themes. Shape, spacing and type stay the same across themes so layouts never break.

---

## 3. Tokens

### 3.1 Colour

#### Winter palette (primitives)

| Family | Tokens | Role |
|---|---|---|
| Snow / Ice | `snow #FFFFFF`, `ice-50 #F3F8FC`, `ice-100 #E4F0F8`, `ice-200 #C9E1F1`, `ice-300 #B3D3EA`, `ice-400 #8DB8D8`, `ice-600 #4F84B0` | Backgrounds, surfaces, borders |
| Navy | `navy-500 #5A7299`, `navy-700 #3A5580`, `navy-900 #14284B` | Text, father mode |
| Berry | `berry-100 #FBE3E5`, `berry-500 #C62D3C`, `berry-600 #A8222F`, `berry-700 #7E1823` | Delete (father mode only) |
| Pine | `pine-100 #DFF2E8`, `pine-500 #2E7D5B`, `pine-600 #1F6A4A`, `pine-700 #155238` | Primary actions, success, correct answers |
| Gold | `gold-100 #FFF3D6`, `gold-400 #F5B83D`, `gold-600 #B7791F`, `gold-700 #8A5A0B` | Points, stars, rewards |
| Amber | `amber-100 #FDEBD7`, `amber-500 #D9730D`, `amber-700 #8F4A06` | Gentle attention (offline, "oops") |

#### Semantic colour tokens

| Token | Winter value | Use |
|---|---|---|
| `--color-bg` | ice-50 | App background (under `--theme-background`) |
| `--color-surface` | snow | Tiles, cards, sheets |
| `--color-surface-sunken` | ice-100 | Wells, progress track, picker backgrounds |
| `--color-border` | ice-200 | Decorative dividers and card outlines |
| `--color-border-strong` | ice-600 | Borders that define a control (3.99:1 on snow) |
| `--color-text` | navy-900 | Main text and icons |
| `--color-text-secondary` | navy-700 | Supporting text (dates, captions) |
| `--color-text-muted` | navy-500 | Placeholders, disabled labels (large text only) |
| `--color-text-on-accent` | snow | Text on primary/success/father fills |
| `--color-primary` / `-pressed` / `-edge` | pine-500 / 600 / 700 | Main action button fill, pressed fill, 3D bottom edge. Green since 2026-12-16; red was too aggressive |
| `--color-primary-soft` | pine-100 | Selected chip background |
| `--color-secondary` / `-pressed` / `-edge` | ice-200 / 300 / 400 | Secondary button |
| `--color-success` / `-strong` / `-soft` / `-text` | pine-500 / 600 / 100 / 700 | Correct answer, saved, points added |
| `--color-attention` / `-soft` / `-text` | amber-500 / 100 / 700 | Offline, wrong quiz pick (gentle) |
| `--color-reward` / `-edge` / `-soft` / `-text` | gold-400 / 600 / 100 / 700 | Points badge, progress fill, stars |
| `--color-father` / `-soft` | navy-900 / ice-100 | Father mode banner and controls |
| `--color-danger` / `-edge` | berry-600 / 700 | Delete (father mode only) |
| `--color-focus` | navy-900 | Focus ring (with a 2 px snow gap) |
| `--color-scrim` | navy-900 @ 45% | Behind sheets and dialogs |

#### Checked contrast (WCAG 2.1)

| Pair | Ratio | Passes |
|---|---|---|
| text on surface | 14.6 | AAA |
| text on bg | 13.7 | AAA |
| text-secondary on bg | 7.0 | AAA |
| text-muted on surface | 4.9 | AA |
| text-on-accent on primary | 5.0 | AA |
| text-on-accent on success-strong | 6.5 | AA |
| text on reward (navy on gold) | 8.2 | AAA |
| reward-text on reward-soft | 5.4 | AA |
| success-text on success-soft | 7.8 | AAA |
| attention-text on attention-soft | 5.7 | AA |
| border-strong on surface | 4.0 | UI 3:1 ✓ |
| attention ring on surface | 3.3 | UI 3:1 ✓ |

**Never** use `--color-reward` (gold) as text or as a thin line on snow (1.8:1). Gold is a fill, with navy text on it or a `--color-reward-edge` outline around it.

#### Ornament palette (game content, not theme)

The 12 preset colours from PRD Req 11.2.3. They are content, so they do not change with the theme. Each swatch speaks its English name when tapped (free vocabulary practice).

| Name | Hex | Name | Hex |
|---|---|---|---|
| red | `#D7263D` | teal | `#1FA6A6` |
| orange | `#F28C28` | sky blue | `#3FA9F5` |
| yellow | `#F5C02E` | blue | `#2D5BD3` |
| lime | `#8BC34A` | purple | `#7A4CC2` |
| green | `#2E9E5B` | pink | `#F06BA8` |
| white | `#FFFFFF` | silver | `#B8C2CC` |

White and silver swatches get a `--color-border-strong` outline so they stay visible on light surfaces.

### 3.2 Typography

Font stack: `ui-rounded, "SF Pro Rounded", "Nunito", system-ui, sans-serif`. On iPad Safari `ui-rounded` gives SF Pro Rounded for free, with no font download.

| Token | Size | Weight | Line height | Use |
|---|---|---|---|---|
| `--font-size-2xs` | 14 px | 800 | 1.1 | Only the type buttons of the ornament box, whose icons speak for themselves |
| `--font-size-xs` | 16 px | 500 | 1.3 | Father-mode fine print only |
| `--font-size-sm` | 18 px | 500 | 1.3 | Dates, captions |
| `--font-size-md` | 20 px | 500 | 1.3 | Body, list rows (the child minimum) |
| `--font-size-lg` | 24 px | 700 | 1.3 | Button labels, tile titles |
| `--font-size-xl` | 32 px | 800 | 1.1 | Screen titles, quiz question on phones |
| `--font-size-2xl` | 40 px | 800 | 1.1 | Quiz question, goal name |
| `--font-size-3xl` | 56 px | 800 | 1.1 | Big numbers (points, score), celebrations |

Weights: `--font-weight-regular 500`, `--font-weight-bold 700`, `--font-weight-heavy 800`. No text smaller than 18 px on child screens. Sentence case everywhere; no all-caps (harder for early readers).

**Emoji next to text** (titles, buttons, tiles) sit in their own inline-block box, `min-width: 1.4em`, followed by a `--space-2` gap. Emoji glyphs are often wider than their text advance, so a plain space makes them touch the word.

### 3.3 Spacing

4-pt base: `--space-1 4` · `--space-2 8` · `--space-3 12` · `--space-4 16` · `--space-5 24` · `--space-6 32` · `--space-7 48` · `--space-8 64`.

| Context | Token |
|---|---|
| Gap between tappable items | `--space-3` minimum |
| Inside buttons and chips | `--space-3` vertical, `--space-5` horizontal |
| Inside tiles and cards | `--space-5` |
| Between tiles on the main screen | `--space-5` |
| Screen edge gutter | `--space-6` (plus safe-area insets) |

### 3.4 Sizing and touch

| Token | Value | Use |
|---|---|---|
| `--tap-min` | 60 px | Smallest tappable target on child screens |
| `--tap-comfort` | 72 px | Main buttons, steppers, picker swatches |
| `--tap-father-min` | 44 px | Father-mode-only controls (Apple's minimum) |
| `--icon-sm` / `-md` / `-lg` / `-xl` | 24 / 32 / 48 / 64 px | Icons and emoji |
| `--quiz-card-size` | 130–230 px landscape, up to 280 px portrait | Quiz answer card (square, 2×2 grid); scales with the screen |
| `--picker-swatch-size` | 88 px | 12-item picker cells |
| `--content-max` | 1180 px | Max content width on large iPads |

### 3.5 Radius

`--radius-sm 12` (chips, swatches) · `--radius-md 20` (buttons, rows) · `--radius-lg 28` (tiles, sheets, quiz cards) · `--radius-pill 999` (badges, progress bar, round icon buttons).

### 3.6 Elevation

Blue-tinted, soft shadows (theme tokens, because the tint is theme-specific):

| Token | Use |
|---|---|
| `--shadow-1` | Resting tiles and cards |
| `--shadow-2` | Raised: dragged ornament, open picker |
| `--shadow-3` | Sheets and dialogs |
| `--press-depth` (6 px) | "Chunky" 3D bottom edge on buttons; pressing moves the button down by this amount |

### 3.7 Motion

| Token | Value | Use |
|---|---|---|
| `--duration-fast` | 120 ms | Press feedback |
| `--duration-base` | 200 ms | State changes, chip selection |
| `--duration-slow` | 350 ms | Sheets, screen transitions |
| `--duration-celebrate` | 1600 ms | Confetti / snow burst, goal reached |
| `--ease-standard` | `cubic-bezier(.2,.8,.2,1)` | Most motion |
| `--ease-bounce` | `cubic-bezier(.34,1.56,.64,1)` | Rewards: points pop, correct card, star snap |
| `--ease-exit` | `cubic-bezier(.4,0,1,1)` | Things leaving the screen |

With `prefers-reduced-motion: reduce`, durations collapse to near zero, bounce becomes standard, and snowfall is turned off. Celebrations then show a static "well done" card.

### 3.8 Layers (z-index)

`--z-base 0` · `--z-raised 10` · `--z-drag 100` · `--z-sheet 200` · `--z-overlay 300` · `--z-toast 400` · `--z-celebration 500`.

### 3.9 Breakpoints

Media queries can't read CSS variables, so breakpoints live in `tokens.ts` and in the table below.

| Name | Width | Devices | Main screen layout |
|---|---|---|---|
| `compact` | < 700 px | Phones | One column |
| `regular` | 700–1023 px | iPad portrait (mini 744 → Air/Pro 834) | 2 columns, tree and character side by side |
| `wide` | ≥ 1024 px | iPad landscape | 3 columns |

### 3.10 Materials (game-styled UI)

Child screens use three "materials" on top of the colour tokens. They are theme tokens (a Spring theme could use painted wood and leaves instead).

| Token | Winter value | Use |
|---|---|---|
| `--material-wood` | vertical gradient wood-300 → wood-500 with faint grain lines | Goal sign, tree-game ornament box, wardrobe shelves |
| `--material-wood-edge` | wood-700 `#5E3519` | 3 px outline and 6 px bottom edge of wooden pieces |
| `--color-text-on-wood` | cream `#FFF7E8` (5.0:1 on wood-500) | Text on wooden signs, always heavy weight |
| `--material-ice` | white at 78 % over the scene + `backdrop-filter: blur(12px)` | Recent-activities card, popovers over the scene |
| `--material-ice-strong` | white at 97 % + the same blur | Sheets on child screens (`look="game"`): text stays AA over any scene |
| `--material-ice-edge` | white at 90 %, 2 px, plus an inner glow | Ice panel outline |
| `--snowcap-image` | SVG data URI of a soft, lumpy snow cap | Placed on the top edge of signs, panels and round buttons |
| `--game-outline` | 3 px, the darker shade of the fill | Chunky outline on game buttons |
| `--game-highlight` | white at 35 %, inset top 40 % | Glossy top highlight on game buttons |
| `--game-{add,menu,dad}` / `-light` / `-edge` | pine, ice-blue, navy | RoundButton and AddActivityPlank fill, lit centre, and outline + bottom edge |
| `--material-rope`, `--material-wood-shade`, `--material-wood-groove`, `--material-ice-glow`, `--game-reward-light` | — | Small parts: sign ropes, text shade on wood, track groove, ice inner glow, top of the gold bar |
| `--material-floor` | `#C98B52` | Cabin floor behind the wardrobe in portrait, where the picture ends |
| `--material-cupboard` | gradient `#FFF9F0` → `#FBEEDB` | Inside of the wardrobe |
| `--material-shelf-light`, `--material-shelf`, `--material-shelf-edge` | `#D09A63`, `#A0673A`, `#6E3F1E` | Boards and rails, hangers, the frame of the little mirror |
| `--material-metal` | `#7F90A3` | Hooks of the hangers |

Rules: text on ice uses `--color-text`; text on wood uses `--color-text-on-wood`. Snow caps are decoration (`aria-hidden`). Father mode uses none of the materials.

---

## 4. Components

All components: label + icon, at least `--tap-min`, visible pressed state, `:focus-visible` ring (`--color-focus`, 3 px, 2 px gap) for iPads with keyboards.

### 4.1 Button

The one component for actions.

| Variant | Fill / text | Use when |
|---|---|---|
| `primary` | `--color-primary` / on-accent, 3D edge `--color-primary-edge` | The one main action on a screen: Save, Start quiz |
| `secondary` | `--color-secondary` / text, edge `--color-secondary-edge` | Other actions: Cancel, Show more |
| `ghost` | transparent / text | Low-emphasis actions in father mode |
| `danger` | `--color-danger` / on-accent | Delete, father mode only, always followed by a confirm dialog |
| `father` | `--color-father` / on-accent | Father mode actions (Present given, Save goal) |

| Prop | Type | Default | Description |
|---|---|---|---|
| `variant` | `'primary' \| 'secondary' \| 'ghost' \| 'danger' \| 'father'` | `'primary'` | |
| `size` | `'md' \| 'lg'` | `'lg'` | `lg` = `--tap-comfort` high (child); `md` = `--tap-min` |
| `icon` | `ReactNode` | — | Fluent Emoji or icon before the label |
| `loading` | `boolean` | `false` | Shows a spinner, keeps width, blocks taps |
| `disabled` | `boolean` | `false` | |

| State | Visual | Behaviour |
|---|---|---|
| Default | Fill + 6 px bottom edge + `--shadow-1` | — |
| Pressed | Moves down `--press-depth`, edge disappears, `-pressed` fill, `--duration-fast` | Triggers on release |
| Disabled | 40% opacity, no edge | Not tappable; avoid in child screens (hide the button instead) |
| Loading | Label replaced by spinner (snowflake spinning) | Not tappable |

### 4.2 IconTile

Big square button with a Fluent Emoji and a label underneath. Used for the main menu (Character, Christmas tree) and activity type choice (English, Climbing).

- Size 120–160 px square, `--radius-lg`, `--color-surface`, `--shadow-1`.
- Selected: `--color-primary-soft` fill and a 3 px `--color-primary` ring plus a check badge.
- Accessibility: `role="button"` (or `radio` inside a choice group), name = the label.

### 4.3 Tile (card)

Plain card for father-mode screens and lists. The main screen no longer uses tiles: it uses the Scene with overlays (4.19–4.22).

- `--color-surface`, `--radius-lg`, `--space-5` padding, `--shadow-1`, title in `--font-size-lg` with a leading emoji.
- Character and Tree tiles are tappable as a whole (open the editor) and show a small "✏️ Edit" chip in the corner.

### 4.4 GoalProgress

Shows the active goal (PRD Req 2). On the main screen it sits inside the GoalSign (4.20); on wood the goal name and numbers use `--color-text-on-wood`.

| Part | Spec |
|---|---|
| Goal name | `--font-size-2xl`, heavy |
| Bar | 26 px high, `--radius-pill`, track `--color-surface-sunken`, fill `--color-reward` with a 2 px `--color-reward-edge` outline |
| End marker | 🎁 Fluent Emoji at the end of the track |
| Numbers | "12 / 30 ⭐" in `--font-size-xl`, always shown (the bar alone is not enough) |

| State | Visual |
|---|---|
| In progress | As above |
| Points added | Fill animates to the new value with `--ease-bounce`; "+3" pops up on the bar, never over the goal's name |
| Ready | Full bar, gift wiggles, label "Ready! Ask Dad 🎉" |
| No goal | EmptyState: points balance + "Ask Dad for a new goal!" |

Accessibility: `role="progressbar"` with `aria-valuenow`, `aria-valuemax`, `aria-valuetext="12 of 30 points"`.

### 4.5 PointsBadge

Pill with ⭐ and a number. `--color-reward` fill, `--color-text` number, `--radius-pill`. Sizes `sm` (list rows) and `lg` (headers). When it changes it pops (scale 1 → 1.2 → 1, `--ease-bounce`).

### 4.6 ActivityRow

One history entry (PRD Req 4).

- Layout: activity emoji (📚 English, 🧗 Climbing) · title ("English" / "Climbing"; only father mode adds the routes: "Climbing: 2× Frog, 1× 4b") · date ("Today", "Yesterday", "Mon 8 Dec") · `PointsBadge sm` "+3".
- Height about 52 px (emoji 26 px plus padding); the rows are not tappable for the child, so they need not reach `--tap-min`. Father mode: tapping opens the edit sheet; a trailing ✏️ is shown.

### 4.7 Stepper

Number of climbed routes per route type.

- Big − and + buttons (`--tap-comfort`, round), number in `--font-size-2xl` between them.
- Minimum 0, maximum 30. At 0 the − button fades to 40%; at max the + button does.
- Each + press gives a small bounce on the number.
- Accessibility: `role="spinbutton"`, `aria-valuenow`, label "Frog routes".

### 4.8 ChoiceChips

A single-choice row of chips: date (Today / Yesterday / pick day), size (Small / Large), route type.

- Chip: `--tap-min` high, `--radius-sm`, `--color-surface`, `--color-border-strong` outline.
- Selected: `--color-primary-soft` fill, 3 px `--color-primary` ring, ✓ icon. Selection is never colour alone.
- Accessibility: `role="radiogroup"` with `role="radio"` chips.

### 4.9 OptionGrid

The 12-item picker used everywhere the PRD says "one out of 12": hats, glasses, dresses, shoes, bubble patterns, colours, stars, ornaments, tinsel, garland.

| Prop | Type | Description |
|---|---|---|
| `options` | `{ id, label, render }[]` | Items to show (render = SVG preview or emoji) |
| `value` | `string \| null` | Selected id; `null` = none |
| `allowNone` | `boolean` | Adds a "None" cell first (🚫 + "None"). Required for character slots (PRD Req 1.1.6) |
| `columns` | `number` | 4 on `regular`, 6 on `wide` |
| `speakLabel` | `boolean` | Speaks the English name on tap (default true for colours and quiz-like content) |

- Cell: `--picker-swatch-size`, `--radius-sm`, `--color-surface-sunken`.
- Selected cell: 3 px `--color-primary` ring + ✓ badge in the corner.
- Tapping a cell updates the live preview at once; nothing is saved until the editor's Save button.

### 4.10 QuizCard

One of 4 answer cards (PRD Req 13): a chunky ice tile with a plain white middle, so the picture and word stay easy to recognise. Reference: [quiz-sample.html](quiz-sample.html).

| Part | Spec |
|---|---|
| Tile | `--quiz-card-size` square, `--radius-lg`, `--color-secondary` with `--game-highlight`, outline and 8 px bottom edge in `--color-secondary-edge`, snow cap on top |
| Plate | `--color-surface`, `--radius-md`, 9 px inside the tile. No texture behind the picture |
| Picture | Fluent Emoji (flat style) or a custom SVG drawn in the same style, about 58 % of the card; shrinks to 46 % when the word appears |
| Word | **Hidden until she answers**, then shown on all 4 cards; about 14 % of the card (18–32 px), heavy, up to two lines. Showing it earlier would let her match letters with the sign instead of learning the meaning |

| State | Visual | Behaviour |
|---|---|---|
| Idle | Picture only, no word | Tappable |
| Pressed | Sinks 7 px onto its bottom edge | — |
| Correct (picked) | Tile `--color-success`, edge `--color-success-text`, plate `--color-success-soft`, ✓ badge, pop | Words appear, next bulb lights, doll hops, next question after 1.5 s (time to see the word) |
| Wrong (picked) | Tile `--color-reward`, edge `--color-attention`, plate `--color-attention-soft`, 🤔 badge, stays pressed. No red, no ✗ | Words appear, doll tilts her head kindly |
| Revealed correct | Same colours as Correct, gently bobbing | Sign shows and speaks "This is a cat"; "Next ▶" appears |
| Dimmed | 40 % opacity | Other cards after an answer |

The first tap locks all cards, so a fast double tap counts once. Accessibility: the cards are buttons in a `role="group"` named by the question; each card's name is the word.

### 4.11 QuizSign, LightString and quiz doll

- **QuizSign:** wooden sign with a snow cap (`--material-wood`), question in `--font-size-2xl` (`--font-size-xl` on phones), and a round ice 🔊 button (`--tap-comfort`) that repeats what the sign says. `aria-live="polite"`.
- **LightString:** a wire with one bulb per right answer needed (10 or 3). Unlit bulbs are pale ice; lit bulbs are larger, coloured (ornament palette without white and silver) and glow. Bulbs never go out. `role="progressbar"`, `aria-valuetext="4 of 10"`.
- **Doll:** the same doll as on the home screen, in the clothes Kaya saved. Hops on a right answer, tilts on a wrong one. Decorative (`aria-hidden`).
- No timer, ever.

### 4.12 PinPad

Father mode entry (PRD Req 15).

- 4 dots + a 3×4 keypad (1–9, ⌫, 0, ✓), keys `--tap-father-min` at least, `--color-father` theme.
- Wrong PIN: dots shake (`--duration-slow`), then clear, with "3 tries left". After 5 wrong tries, wait 30 seconds (enforced by the server): the keys are off and "Wait 30 s" counts down.
- Digits are never shown. A hardware keyboard works too (digits, Backspace, Enter).
- First use and "Change PIN": the new PIN is entered twice; different entries start again. Both warn "Remember this PIN. It can't be shown again."
- Lives in a Sheet with the title "Dad mode".

### 4.13 Sheet

Bottom sheet (portrait) or centred dialog (landscape) for: record activity, edit activity, define goal, PIN.

- `--color-surface`, `--radius-lg` top corners, `--shadow-3`, `--color-scrim` behind, opens with `--duration-slow` `--ease-standard`.
- Always has a visible close button (✕, `--tap-min`) top-right. Child sheets don't close on scrim tap (prevents losing input by accident).
- Accessibility: `role="dialog"`, `aria-modal="true"`, focus moves in and is trapped.
- `look`: `plain` (default, father screens) or `game` (child screens: `--material-ice-strong` with `--material-ice-edge`, an inner glow and a snow cap, like FrostCard). Used by the record sheet and "Recent activities".
- `onBack`: a Back icon button (≥ 60 px, name "Back") in the header, left of the title, for multi-step sheets.
- `backDisabled`: Back looks disabled and does nothing, while ✕ still works.
- `busy`: while work is running ✕, Back and Escape do nothing and the buttons look disabled (a save must not be abandoned half-way).

### 4.14 Toast

Short message at the top: "Saved!" (success) or "No internet. Try again 🔄" (attention, with a Try again button). What Kaya saved ("Saved! ⭐ +3", a game) shows at the lower edge (`low`), so it never covers the goal sign, where the points fly up. Success toasts auto-hide after 2.5 s; attention toasts stay until dismissed or retried. `role="status"` (success) / `role="alert"` (attention).

### 4.15 EmptyState

Emoji (64 px) + one short sentence + optional action. Used for "Ask Dad for a new goal!", "No activities yet — add your first one!", an empty tree.

### 4.16 Celebration

Full-screen overlay for: goal reached, points earned after a save. Finishing a quiz celebrates on the quiz screen itself (5.3).

- The card has the game look (frosted ice, snow cap) and names the present over "Goal reached!".
- Snow-and-confetti burst in ornament palette colours, `--duration-celebrate`, big text in `--font-size-3xl`.
- Tap anywhere or "Continue ▶" to close. Never blocks for more than 3 s without a way out.
- Reduced motion: a static card with the same text.

### 4.17 FatherModeBar

Shown at the top while father mode is on, so it's always obvious.

- Full-width `--color-father` bar, "👨 Dad mode" + "Done" button, which leads Home. It raises `--safe-top` by its height, so screens, sheets and toasts start below it.
- Father mode exits on its own after 5 minutes of no activity, or when the app goes to the background. Father screens and sheets close and unsaved input is dropped.
- If only the server session has expired, the next request opens the PinPad over the form and is then sent again; closing the pad keeps the form.

### 4.18 Tree game: OrnamentBox, PaintStudio and TreeCanvas

For the Christmas tree game (PRD Req 11). Reference: [tree-sample.html](tree-sample.html), approved 2026-12-16.

- **OrnamentBox:** wooden box with a snow cap (`--material-wood`) and five type buttons: Bubbles, Ornaments, Star, Tinsel, Lights. Their icons are drawn decorations, never emoji. An unselected button is a sunken wooden compartment; the selected one is pine green (`--game-add*`) with a gold frame (`--color-reward`) and a larger icon. Phones show the icons only. Inside is a plain white area; on an iPad everything fits without scrolling.
- **Bubbles:** size chips and the 12 patterns, all white with pale blue-grey shapes. A tap opens the PaintStudio.
- **Ornaments:** size chips and a grid. Tiles are dragged straight to the tree, or tapped to hang on a free spot.
- **Star, Tinsel, Lights:** one tap puts them on. The first tile takes them off: the round mirror of the wardrobe with a picture of the bare tree, spoken "no star", "no tinsel", "no lights". Tinsel and lights have row chips Top / Middle / Bottom; their tiles are pine green, so that pale colours can be seen.
- **PaintStudio:** pop-up "Paint your bubble!" (frosted ice, snow cap) with one bubble as big as the screen allows, 12 round paints (the chosen one has a green ring), ↩ Undo, 🧽 Wash, ✔ Done and ✕. The colour follows the finger; a round brush shows where. A stroke stays in the part where it began, so the pattern stays sharp. A pointing finger shows the movement until the first stroke. Done hangs the bubble on a free spot.
- **TreeCanvas:** hanging items drop only inside the tree outline; outside, they fly back with `--ease-bounce`. Items are lifted while dragged (scale 1.1, shadow) and shown above the finger. Pointer Events with `touch-action: none`, not HTML5 drag-and-drop, which is unreliable on iPad Safari. The star snaps to the top, tinsel and lights to 3 fixed rows each.
- **Tap on an item:** 🎨 Paint (bubbles), ➖ Smaller / ➕ Bigger, 🗑️ Remove. A tap takes the nearest item, with a reach of at least 30 px.
- **Full:** at 30 bubbles and ornaments together, both type buttons show "Full", the box says "The tree is full! Take something off first." and wiggles, and nothing is added.
- **Questions** (Clear, leaving with changes, throwing a painting away): a game sheet with two big answers, the recommended one pine green (`Button` variant `game`).
- Buttons over the scene: 🏠 Home and 🧹 Clear top-left, ✔ Save (pine green, off without changes) top-right.

### 4.19 Scene

The full-screen illustrated home scene (PRD Main Screen).

| Part | Spec |
|---|---|
| Canvas | One wide picture, `viewBox="0 0 2400 1350"` (16:9), drawn from the theme's scene layers (section 9) |
| Fit | `cover`. Landscape shows it all; portrait crops the sides around the focal point x = 1200, so the doll and tree stay in view |
| Doll slot | Feet at (1000, 1170), height 520 (doll canvas scaled 0.65) |
| Tree slot | Trunk base at (1370, 1190), height 720 (tree canvas scaled 0.6) |
| Narrow screens | When the visible scene is too narrow for both (phones), doll and tree are scaled down together around the ground line so neither is cropped |
| Idle animation | Falling snow, doll blinks every 3–6 s and sways ±1.5°, garland lights twinkle, chimney smoke drifts. All off under reduced motion |
| Tap doll | Doll does a happy hop (600 ms), then opens dress-up. The whole doll moves, so clothes with sleeves always stay aligned |
| Tap tree | Ornaments jiggle (600 ms), then opens the tree game |

Accessibility: the doll and tree are buttons named "Dress up" and "Decorate the tree"; the scene picture itself is decorative.

### 4.20 GoalSign

Wooden sign hanging from two ropes at the top of the scene: `--material-wood`, `--material-wood-edge`, snow cap on top, `--radius-md`. Contains the goal name (`--font-size-xl`, `--color-text-on-wood`), the GoalProgress bar (gold fill on a dark wood track) and "12 / 30 ⭐". No goal: points badge + "Ask Dad for a new goal!". Ready: the sign glows gold and the gift wiggles.

### 4.21 FrostCard

Frosted-ice panel over the scene for recent activities (3 rows, "Show more" expands to 15 in a Sheet). `--material-ice`, `--material-ice-edge`, `--radius-lg`, snow cap on top, max width 380 px.

### 4.22 RoundButton

Big round game button over the scene: 88 px (`--tap-comfort` + ring), fill colour + `--game-outline` + `--game-highlight` + small snow cap, emoji 44 px with a label below on a small ice pill. Variants: menu (ice-blue, 👗 / 🎄 / a drawn, lit Christmas bulb for English, like the quiz bulbs, in `--color-reward`), dad (navy, 👨, smaller: 64 px).

### 4.23 AddActivityPlank

The main button of the home screen: a pine-green plank "+ Add activity" with a snow cap, hanging on two ropes from the GoalSign. `--game-add`, `--game-add-edge`, `--game-highlight`, `--radius-md`, height `--tap-comfort` (phones `--tap-min`). On narrow portrait screens it has no ropes and the label may take two lines.

---

## 5. Patterns

### 5.1 Main screen

The Scene (4.19) fills the screen; overlays respect safe areas.

- `wide` (iPad landscape): GoalSign top-centre; FrostCard with recent activities top-left; Dad RoundButton top-right; menu RoundButtons (👗 🎄 💡) bottom-left; AddActivityPlank under the GoalSign. Doll and tree stand in the middle of the clearing.
- `regular` (iPad portrait) and `compact` (phones): GoalSign top, full width minus gutters; Dad button top-right corner; scene cropped around doll and tree; FrostCard hangs under the GoalSign (in portrait the doll stands lower and the card must not cover her); AddActivityPlank under the GoalSign, beside the FrostCard.
- "Add activity" was moved from the bottom-right corner on 2026-12-15, to be close to the goal and the activities; [style-sample.html](style-sample.html) still shows the old place.
- Overlays never cover the doll's face or the tree's star (keep-out zones defined in scene coordinates in the art manifest).

### 5.2 Record activity

Sheet (game look, Back in the header on step 2) → step 1 choose type (two large IconTiles: 📚 English, 🧗 Climbing) → step 2 details (English: date chips only; Climbing: date chips + one Stepper per route type, its worth drawn to be counted (three small squirrels = ⭐; above five the number is written, "10 × 🐿️"), with a live "= 3 ⭐" total) → primary "Save" → Toast "Saved! ⭐ +3" at the lower edge + points pop on GoalProgress → bonus quiz (3 correct).

**Date:** chips show only "Today", "Yesterday" and "📅 Another day", which opens the rest of the last 8 days; an older chosen day stays as the selected chip with its label. The chosen calendar date never changes by itself (at midnight only the labels do). Arrow keys move through the open list; a tap or Enter chooses and closes it.

**Routes:** each has a picture, so she need not read: the animal of its name (Squirrel, Frog; `routeAnimals` in the art manifest), or else a climbing hold in a colour of its own. A tap on the picture says the name, and so does the first one counted. The total and Save are there from the start, Save off at 0: if the row came with the first count, the sheet would grow and a quick second tap would hit another route.

**Saving:** pressing Save freezes the entry as the one *pending save*, owned by the app (not the sheet) and kept on the device until the server has answered for certain. While a request runs the sheet cannot be closed. Without a certain answer the sheet shows the entry locked (day, steppers and Back dimmed and off) and "Save" becomes "Try again 🔄", which sends the identical request. The sheet can be closed; "Add activity" then brings back the locked entry, so a new activity cannot start before this one is settled. Nothing is ever re-sent without a tap.

### 5.3 Save → quiz flow (PRD Req 12)

1. Save completes on the server first.
2. The quiz opens with its first question at once, without home and without "Start ▶"; "Saved!" shows over it for a moment. A silent word spoken inside the tap on Save lets the iPad read the question aloud. If the save reached the goal, the Celebration "Goal reached! 🎁" comes first, and closing it opens the question. While pictures are still loading, a snowflake turns in place of the cards.
3. "Start ▶" comes first when the quiz doesn't follow her Save: the daily quiz, a quiz left when the app was closed, and after Dad mode (the iPad speaks only after a tap, and she may not be looking yet).
4. After the last right answer the cards leave, the sign says "Great job!", all bulbs twinkle, snow and confetti fall, and the doll hops. "Continue ▶" leads home. After an activity the sign shows the old number for 0.6 s, then "+2" pops up and the bar grows.

Daily first-open quiz uses the same screen with a target of 10. It never opens over the "Add activity" window, in Dad mode or in a game.

**No way out but finishing:** there is no close button. The round Dad button sits top-right, as on the home screen: PIN → Dad menu, where the card "English quiz: not finished yet" offers "Skip quiz". Without that tap the quiz is back when he leaves. Lit bulbs are kept, also when the app is closed; the question is a new one. While the PinPad is open the quiz does not move on. If the quiz can't load, the home screen opens.

**Main button** (Start, Next, Continue): pine green (`--game-add*`), like the "Add activity" plank. The red in quiz-sample.html is outdated.

**Layout:** the home scene is the background, blurred (7 px) and lightened with 35 % `--color-bg`; it is static, with no snowfall, so nothing competes with the cards. Landscape: sign and lights on top, doll left, cards right, main button bottom-right. Portrait: sign, lights, cards, then the doll bottom-left and the main button bottom-right. Phones on their side: the four cards in one row. Portrait screens under 700 px high: no doll during the questions.

### 5.4 Editors (Character, Tree)

Both editors are game screens with their own illustrated setting; tabs, Save (primary) and Cancel (secondary) are game-styled. Leaving with unsaved changes asks "Keep your changes?" with Save / Don't save.

- **Dress-up (cabin room):** reference: [dress-up-sample.html](dress-up-sample.html), approved 2026-12-16. Warm wooden wall, a window with falling snow, the doll inside a mirror frame on the left (60 %). On the right, a wardrobe: tabs as wooden labels (Hats, Glasses, Dresses, Shoes; drawn icons, no emoji) and items as illustrated thumbnails on shelves (hats, glasses, shoes) or hangers (dresses). First comes "nothing": a little round mirror with the doll without that item (bare hair, face, undershirt, bare feet). Putting an item on: sparkle puff + small pose (300 ms). Portrait: doll on top, wardrobe below.
- **Tree game (outdoors):** the home clearing zoomed in on the tree (left 60 %), the OrnamentBox on the right; portrait: tree on top, box below. Adding an item plays a sparkle. Details in §4.18.

### 5.5 Father mode

Entered via PinPad. Shows FatherModeBar; ActivityRows become editable; a "Dad" menu appears with: Goal, Points, Point rules, Route types, Change PIN, Full history. Delete always opens a confirm dialog: "Delete this activity? Kaya will lose 3 ⭐." with danger + secondary buttons.

The menu also shows an activity that is still not saved ("Not saved yet: …") with "Try again 🔄" and "Throw away" (confirm). It is the only place to drop an entry the server never accepts.

### 5.6 Feedback and errors

| Situation | Pattern |
|---|---|
| Saved | Success Toast + points animation |
| Opened without internet | Home as last seen; both games and the quiz work. Only an app that has never been online shows "No internet" with "Try again" |
| Offline when saving | Attention Toast "No internet." + "Try again 🔄"; the sheet stays open with the entry locked (§5.2). The toast's button works on every screen |
| Server error or unclear answer when saving | Same as offline, text "Something went wrong." |
| Sheet closed, or app started, with a pending save | Attention Toast "Not saved yet." + "Try again 🔄" |
| Save refused by the server (nothing stored) | Attention Toast "Something went wrong."; the entry can be edited in the sheet and saved again (a refused day goes back to Today). If the sheet is closed, the toast's "Try again 🔄" opens it with the entry filled in |
| Loading | Skeleton tiles in `--color-surface-sunken`, no spinners longer than 1 s without a skeleton |
| Wrong quiz answer | QuizCard "Revealed correct" state, spoken sentence ("This is a cat"), Next |

---

## 6. iPad and Safari rules

- `viewport-fit=cover`; pad with `env(safe-area-inset-*)` (the home indicator and rounded corners).
- Use `100dvh`, not `100vh` (Safari toolbars).
- `touch-action: manipulation` on all controls (no double-tap zoom); `touch-action: none` on drag areas.
- `-webkit-touch-callout: none` and `user-select: none` on game elements, pictures and buttons (no long-press menus).
- `-webkit-tap-highlight-color: transparent`; our own pressed states replace it.
- Speech (`speechSynthesis`) and sounds start only after a user tap. Pick an `en-US` or `en-GB` voice and slow it a little (rate 0.9).
- Home Screen PWA: `theme-color` = `--color-bg` value (`#F3F8FC`), `display: standalone`, landscape and portrait both supported.
- Test on: iPad (10th gen, 820×1180) and iPad mini (744×1133) in both orientations.

---

## 7. Do's and Don'ts

| ✅ Do | ❌ Don't |
|---|---|
| Use semantic tokens (`--color-primary`) | Use palette variables or hex codes in components |
| Pair every icon with an English label | Ship icon-only buttons on child screens |
| Speak quiz prompts and colour names | Rely on Kaya reading instructions |
| Show wrong answers calmly with the right one | Use red, ✗, buzzers or "Wrong!" |
| Put delete and edit behind father mode | Put destructive actions on child screens |
| Use gold as a fill with navy text | Use gold for text or thin lines on white |
| Keep targets ≥ 60 px, gaps ≥ 12 px | Pack small targets together |
| Respect reduced motion | Animate without a reduced-motion fallback |

---

## 8. Open questions

- **Sound set:** which sounds for correct, gentle wrong, points and celebration (and should they be theme tokens)? Proposal: one short, soft set; a mute toggle in father mode.
- **App icon and splash screen:** not covered yet; should follow the Winter palette.

---

## 9. Illustration and art manifest

### 9.1 Style

- **Chibi characters:** head about 40 % of the doll's height, big shiny eyes with two highlights, rosy cheeks, short rounded limbs.
- **Painted look in SVG:** every shape has a base gradient, a soft shadow side and a highlight; no flat fills on large shapes. Outlines are a darker shade of the fill (never black), 3–6 px at canvas scale.
- **Light:** soft daylight from the upper left; shadows fall to the lower right in blue-grey (`#9DB7D3` at 35–50 %), never black.
- **Winter scene palette:** the Winter tokens plus wood browns, pine greens (`#2F6B4F` → `#4E9A6F`) and warm window yellow (`#FFD27A`).
- **Doll:** generic cute girl, brown bob with a fringe, brown eyes, light skin. She does not portray a real child.

### 9.2 Swap-ready files

Every piece is its own file on a fixed canvas, so any SVG can later be replaced with an AI-generated or bought PNG of the same canvas without code changes. Files live in `public/art/`.

| Group | Path | Canvas | Anchor |
|---|---|---|---|
| Scene layers (theme) | `art/themes/winter/scene/{sky,hills,forest,cabin,snowman,ground,foreground}.svg` | 2400 × 1350 | full canvas, drawn in this order; doll and tree slots between `ground` and `foreground` |
| Cabin room (theme) | `art/themes/winter/room/{wall,window,mirror}.svg` | 2400 × 1350 | full canvas |
| Doll | `art/doll/{base,eyes-closed}.svg` | 400 × 800 | feet centre (200, 790) |
| Clothes | `art/clothes/<slot>/<id>.svg` | 400 × 800 | same canvas as the doll; drawn to fit it |
| Dresses on the hanger | `art/clothes/hanger/<id>.svg` | 400 × 800 | only for dresses whose own file also paints the doll's arms or shoulders: the same dress without her |
| Tree | `art/tree/tree.svg` | 1000 × 1200 | trunk base (500, 1180); star point (500, 110) |
| Lights / tinsel / garland | `art/tree/{tinsel,garland}/<id>-row<1-3>.svg` | 1000 × 1200 | full canvas, one file per row |
| Ornaments | `art/tree/ornaments/<id>.svg` | 100 × 120 | hook (50, 0); body centre (50, 65) |
| Stars | `art/tree/stars/<id>.svg` | 200 × 200 | bottom (100, 190), placed on the tree's star point |

Bubbles are drawn in code (`src/art/bubbleArt.ts`, React SVG): 12 patterns, each a list of polygons, with the child's own painting on top. The three icons of the ornament box that are not decorations themselves are in `art/tree/icons/` (100 × 100). `scripts/draw-tree-rows.ts` draws all tinsels and lights.

### 9.3 Manifest

`src/art/manifest.ts` maps every catalog id to its file and anchor, plus per-theme scene data: layer list, doll and tree slots, portrait focal point and overlay keep-out zones. Code only reads the manifest, never file paths directly.

**Loading:** preload the doll and every worn item before showing or switching them (keep the previous item visible until the new one has loaded), so the doll never flashes undressed.
