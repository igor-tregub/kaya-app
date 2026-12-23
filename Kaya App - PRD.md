## Persona

Kaya is a curious, active child in early primary school. English is not her first language and she is learning it. She does sports, including regular climbing sessions with her father.  
Kaya likes to learn.

## Problem Statement

In order to motivate Kaya to learn English and try more complex climbing routes, the family introduced gamification. Kaya earns points that she can later exchange for presents.  
Kaya doesn't record her points consistently.

Kaya doesn't practice English enough.

## Goal and Success Metric

Goal: give Kaya a tool that will allow her to record her progress towards goals and learn English at the same time.

Success criteria: all activities are recorded and while doing so Kaya learns English words.

How success is measured:

1. For the first month, the father compares app records against the family calendar weekly;  
2. The app counts English words mastered (a word is mastered after 3 correct answers in a row);  
3. No analytics stack.

## Users

Child \- records progress towards goals, practices English words, plays simple games in the app  
Father \- defines goals, manages activity types and how many points each gives, corrects records

## Use Cases

Child:

1. View progress towards goal;  
2. Record an activity;  
3. View past activities;  
4. Practice English words;  
5. Dress a character;  
6. Play the "Dress Christmas tree" game.

Father:

1. Everything that child can do;  
2. Define a goal;  
3. Mark a present as given;  
4. Edit and delete past activities;  
5. Edit point values and climbing route types;  
6. Change the number of points Kaya has;  
7. Change the father mode PIN.

## Requirements

1. Ability to dress a character (it has no name; decided on 2026-12-16):  
   1. Dress a character:  
      1. Default character \- one fixed chibi-style doll (big head, big shiny eyes, rosy cheeks; brown bob with a fringe, brown eyes, light skin), dressed in underwear. The doll is generic and does not portray the real child;  
         At the start she wears a Santa hat, a winter coat and fluffy boots. After the first save she wears exactly what was saved, also nothing but underwear;  
      2. Selection of one hat out of 12;  
      3. Selection of one glasses out of 12;  
      4. Selection of one dress out of 12;  
      5. Selection of one shoes out of 12;  
      6. Ability to leave selection empty for each attribute;  
      7. Doll and clothes are richly illustrated layers (gradients, shading, highlights, soft textures), in the look of casual kids' dress-up games, drawn to fit the doll;  
      8. The dress-up game takes place inside a cosy cabin room: warm wooden wall, a window with snow outside, and a mirror frame around the doll. Items are shown as illustrated thumbnails on wardrobe shelves and hangers, grouped by category. Putting an item on plays a sparkle puff and a small pose.  
2. Ability to view a goal:  
   1. Ability to view name of a goal;  
   2. Ability to see progress bar toward the goal (current balance / goal cost);  
   3. When no goal is active, the main screen shows the point balance and "Ask Dad for a new goal!". Recording activities still works and points accumulate.  
3. Ability to record an activity. Two activities are available:  
   1. English \- an offline English lesson or homework session, recorded with one tap;  
   2. Climbing session:  
      1. Ability to select type and provide amount of completed climbing routes;  
      2. Default options:  
         1. Squirrel;  
         2. Frog;  
         3. 4a;  
         4. 4b.  
   3. Activity date defaults to today; the child can pick any day up to 7 days back;  
   4. Records count immediately, with no approval step. The father corrects mistakes afterwards (Req 5, 6).  
4. Ability to view history of activities:  
   1. Latest 3 activities are shown by default;  
   2. Child can expand to see up to 15 latest activities;  
   3. Father mode shows the full history (paged) for editing and deleting.  
5. \[Father\] Ability to edit past activity;  
6. \[Father\] Ability to delete past activity;  
7. Default activity reward:  
   1. English activity \- 2 points;  
   2. Climbing activity \- points are calculated per session and per route type, each rounded down to whole points, then added up (with the default rules this equals rounding the sum down):  
      1. Squirrel \- 1/3 point (3 Squirrels = 1 point; e.g. 4 Squirrels in one session = 1 point, the remainder is not carried over);  
      2. Frog \- 1 point;  
      3. 4a \- 1 point;  
      4. 4b \- 2 points.  
   3. \[Father\] Ability to edit point values and add climbing route types (e.g. 4c). Changes apply to new records only; past records keep their points.  
   4. \[Father\] Ability to set the number of points Kaya has (0 to 10000). Activities keep their own points, and the change is not shown in the activity list.  
8. \[Father\] Ability to define a goal:  
   1. Name of a goal;  
   2. Cost of a goal.  
9. One goal is active at a time;  
10. When a goal is reached:  
    1. A celebration screen is shown and the goal shows as "Ready!";  
    2. The father taps "Present given" in father mode, which subtracts the goal cost from the balance;  
    3. Unused points are kept for future goals;  
    4. The father then defines the next goal;  
    5. No log of reached goals or given presents is kept.  
11. Ability to play a "dress a Christmas tree" game:  
    1. Ability to add Ornaments:  
       1. Bubbles;  
       2. Top star;  
       3. Other bubble-like ornaments;  
       4. Tinsel;  
       5. Garland.  
    2. Bubbles:  
       1. Ability to select Small or Large;  
       2. Ability to select a pattern out of 12 pre-set patterns (e.g. stripes, dots, stars), all shown white;  
       3. After that a pop-up shows the bubble big, and the child paints it by moving a finger over it, with 12 pre-set colours. A stroke stays inside the part where it began (e.g. the stars, or the ball around them), and any number of colours can be used;  
       4. A finished bubble hangs itself on a free place on the tree and can then be dragged elsewhere. It can be painted again later.  
    3. Top star \- selection out of 12 pre-set top stars: 9 regular stars, 3 \- funny star-like toys;  
    4. Other bubble-like ornaments:  
       1. Ability to select Small or Large;  
       2. Ability to select out of 12 pre-set ornaments: 9 regular christmas ornaments, 3 \- funny ornaments (e.g. hot-dog);  
    5. Tinsel \- select out of 12 pre-set tinsels;  
    6. Garland \- select out of 12 pre-set garlands;  
    7. Placement:  
       1. Bubbles and ornaments are placed by free drag-and-drop anywhere inside the tree outline;  
       2. The top star snaps to the top of the tree;  
       3. Tinsel and garland are placed in fixed rows;  
       4. Tapping a placed item allows making it smaller or bigger, painting it (bubbles) or removing it.  
    8. Limits on number of ornaments:  
       1. Up to 30 bubbles and other ornaments combined;  
       2. 1 top star;  
       3. Up to 3 tinsel rows and up to 3 garland rows.  
    9. There is one tree. It can be edited or cleared at any time and is always shown on the main screen (no seasonal toggle);  
    10. The game takes place outdoors in the same snowy clearing as the main screen, zoomed in on the tree, so the decorated tree looks exactly as it does at home. Ornaments come from a wooden box with compartments; dropping one on the tree plays a small sparkle;  
    11. Tree, star, ornaments, tinsel and garlands are richly illustrated (glossy highlights, reflections, shading), in the look of casual kids' games.  
12. Following actions trigger English learning exercise:  
    1. First opening of the app in a day \- full quiz (10 correct answers);  
    2. Saving an activity \- short bonus round (3 correct answers);  
    3. Saving a character \- short bonus round (3 correct answers);  
    4. Saving a tree \- short bonus round (3 correct answers);  
    5. The save always completes before the quiz starts, so a record is never lost because of the quiz.  
    6. Every saved activity gives a bonus round, also one that was saved later with "Try again". After a save (activity, character or tree) the first question comes at once, without the main screen or a Start button; if the goal was reached, the celebration comes first. The points go up on the main screen after the quiz. The daily quiz, an unfinished quiz after the app was closed and a quiz after father mode begin with Start;  
    7. When the daily quiz is due, it replaces the bonus round. Several saves before a bonus round starts give one round; a save during a bonus round gives another one after it;  
    8. The child can't close a quiz before it is finished. Only the father can skip it, in father mode (behind his PIN). Skipping the daily quiz counts for that day;  
    9. An unfinished quiz and its lights are kept when the app is closed or the father steps in (the daily quiz until the end of the day);  
    10. If the quiz can't be loaded, the main screen opens instead. It is tried again when the internet returns, after the next save and on the next day.  
    11. The child can also start a lesson herself with the English button (a lit Christmas bulb) on the main screen: 10 correct answers, the first question at once, as often as she likes. It follows the rules above: no closing, kept when the app is closed, no points. The daily quiz comes first; a lesson waits until it is finished or skipped.  
13. English learning exercise \- words learning quiz to reach the target number of correct answers (10 or 3, see Req 12):  
    1. Each question is a simple question in English with a goal to select one correct card out of 4\. Example: Pick a dog;  
    2. The question is read aloud (browser text-to-speech), with a button to replay it;  
    3. 4 possible answers are shown as pictures only, so the word can't be found by matching letters with the question. The English words appear on all 4 cards after the child answers;  
    4. One answer is correct;  
    5. If answered correctly, it adds one to the quiz score (counts toward the 10 or 3 target);  
    6. If answered wrongly, the correct card lights up, a full sentence is shown and spoken (e.g. "This is a cat"), and the child taps Next for a new question. Progress is never taken away;  
    7. Word list: about 400 concrete nouns in themed sets (animals, food, clothes, Christmas, sport, …);  
    8. The child practises about 30 words at a time, starting with the easier words of every theme. When a word is mastered, a new one takes its place. Words answered wrongly come up more often, and about 1 question in 6 repeats a mastered word;  
    9. Wrong answer cards come from the same theme as the correct word;  
    10. Look: the quiz is part of the winter world. The home scene is softly blurred behind it, the question is on a snow-capped wooden sign, answers are chunky ice tiles with a plain white middle, and the dressed character stands beside them and hops on a right answer. Progress is a string of Christmas lights: each right answer lights one bulb. Approved on 2026-12-14: [design-system/quiz-sample.html](design-system/quiz-sample.html).  
14. English learning exercise in the app doesn't give goal points. The quiz score stays inside the quiz.  
15. Father mode:  
    1. Triggered by pressing a dedicated button and entering a PIN code;  
    2. The initial PIN is set during first setup (or from a Cloudflare secret at deploy time) and is never stored in the repository. The PIN is stored hashed in the database and checked by the server; father actions (edit/delete activities, goals, points, point rules, "Present given") are rejected by the API without it;  
    3. The father can change the PIN in father mode;  
    4. After 5 wrong PIN attempts, PIN entry is locked for 30 seconds (enforced by the server);  
    5. Father mode exits automatically after 5 minutes of inactivity or when the app goes to the background.  
16. Interface language is English (full immersion). Navigation relies heavily on icons, so Kaya does not need to read to use the app.

## Main Screen

The main screen is a full-screen illustrated winter scene, like a picture from a kids' game.

1. Scene: soft snowy hills and a pine forest in the back, a small wooden cabin with warm lit windows and a smoking chimney, a snowman, falling snow and a pale blue daytime sky. In the foreground, on a snowy clearing, stand the dressed character and the decorated Christmas tree;  
2. Overlays on top of the scene:  
   1. Goal \- a wooden sign with a snow cap at the top (or point balance and "Ask Dad for a new goal!" when no goal is active);  
   2. Recent activities \- a small frosted-ice card;  
   3. Big round buttons: Add activity, Dad (father mode), and a menu with Character (👗) and Christmas tree (🎄);  
3. Gentle idle animations: falling snow, the doll blinks and sways slightly, tree lights twinkle, chimney smoke drifts. All animations stop when the device's Reduce Motion setting is on;  
4. Tapping the doll makes her do a happy hop, then opens the dress-up game. Tapping the tree makes the ornaments jiggle, then opens the tree game. The menu buttons open the same games;  
5. Orientation: one wide scene. Landscape shows all of it; portrait (and phones) crops the sides, keeps the doll and tree centred, and rearranges the overlays (goal sign at the top, activities card at the bottom);  
6. Father mode screens stay plain and clean (no scene, no game styling).

## Design System

Visual language, tokens, components and patterns: [design-system/README.md](design-system/README.md) (Winter theme, "cosy snowy day").

## Assets

1. Quiz pictures: **Microsoft Fluent Emoji** (MIT licence) wherever a matching noun exists;  
2. Quiz pictures use Fluent Emoji's **flat** style (SVG). Nouns not covered by Fluent Emoji get custom SVG pictures hand-drawn to match the flat style (same canvas, soft gradients, no outlines), each checked for recognisability before use. Words whose picture stays unclear are dropped from the list;  
3. Funny ornaments and star-like toys: Fluent Emoji, flat style (e.g. hot-dog);  
4. Bubbles, colouring patterns, tinsel and garlands: SVG with CSS colours;  
5. Scene, doll, clothes, tree and ornaments: richly illustrated SVGs, hand-drawn for now (Req 1.1.7, 11.11, Main Screen);  
6. Art is **swap-ready**: every piece (each scene layer, the doll, each clothing item, each ornament) is a separate file on a fixed canvas with anchor points, listed in an art manifest. Replacing an SVG with an AI-generated or bought PNG of the same canvas needs no code change;  
7. Bubbles are drawn in code (procedural): 12 patterns, with the child's own painting on top;  
8. All assets are listed in a manifest (each quiz word stores its picture path), so art can be replaced later without code changes;  
9. Before the full art set is drawn, one style sample (home scene with the doll in 2 outfits, the decorated tree, cabin, snowman, and the game-styled goal sign and buttons) is approved by the father. Approved on 2026-12-14: [design-system/style-sample.html](design-system/style-sample.html) is the reference for all further art.

## Tech stack

1. Frontend: React \+ Vite \+ TypeScript, delivered as an installable PWA (vite-plugin-pwa), built for tablets and working on phones;  
   1. Main target device: **Apple iPad** (Safari, installed to the Home Screen). Layout, touch targets, drag-and-drop and text-to-speech are designed and tested on iPad first, in both orientations;  
2. Backend: one Cloudflare Worker that serves the static frontend build and a Hono API;  
3. Database: Cloudflare D1 (SQLite), schema and migrations managed with Drizzle;  
4. Data is synced across devices through the backend;  
5. Access: the whole app is behind Cloudflare Access (Zero Trust login); father mode additionally needs the PIN (Req 15). A login lasts one month; when it expires, the app shows "Ask Dad to sign in";  
6. Offline: the whole app with all its pictures is stored on the iPad, so it opens offline and shows the home screen as last seen; both games and the quiz work. Without internet the doll, the tree and quiz answers are saved on the iPad as usual ("Saved!", shown at home at once) and sent by themselves, in order, when the internet is back; the quiz keeps choosing words from her progress. Saving an activity needs a connection and shows a clear "try again" message when offline (no offline queue for activities).

## Architecture for future extensions

1. One family for now, but all records carry `family_id` and `child_id` so more children can be added later without a migration. No sign-up or account management;  
2. Activity types and their point rules are stored as data, not code, so new activity types need no code change;  
3. Games (character, Christmas tree, future games) and exercises (word quiz, future exercises) are self-contained modules registered in a small registry (id, menu tile, save hook, quiz trigger). No plugin system or dynamic loading;  
4. Visual theme: the app ships with one theme, **Winter** (the default). Colours, UI materials (wood, ice, snow caps) and decorative elements come from theme tokens rather than being hard-coded, so more themes can be added later. The home scene and the cabin room belong to the theme: a future theme supplies its own scene layers through the art manifest, while the doll, clothes and tree are shared by all themes.

## Possible future extensions

1. More activity types;  
2. More games;  
3. More sophisticated English learning exercises;  
4. More children in the family;  
5. Change of the application theme (default theme: Winter).
