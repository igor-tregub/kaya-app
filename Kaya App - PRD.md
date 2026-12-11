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

## Release

All scope below ships **before Christmas (Dec 24, 2026)**. Art choices (see Assets) are made to fit this deadline.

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
6. Change the father mode PIN.

## Requirements

1. Ability to create a user character:  
   1. Define a name;  
   2. Dress a character:  
      1. Default character \- one fixed girl-like doll (fixed skin, hair and face), dressed in underwear;  
      2. Selection of one hat out of 12;  
      3. Selection of one glasses out of 12;  
      4. Selection of one dress out of 12;  
      5. Selection of one shoes out of 12;  
      6. Ability to leave selection empty for each attribute;  
      7. Doll and clothes are custom SVG layers drawn to fit the doll (a few base shapes recoloured or patterned to reach 12 per category).  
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
   2. Climbing activity \- sum of climbed routes, calculated per session and rounded down to whole points:  
      1. Squirrel \- 1/3 point (3 Squirrels = 1 point; e.g. 4 Squirrels in one session = 1 point, the remainder is not carried over);  
      2. Frog \- 1 point;  
      3. 4a \- 1 point;  
      4. 4b \- 2 points.  
   3. \[Father\] Ability to edit point values and add climbing route types (e.g. 4c). Changes apply to new records only; past records keep their points.  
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
       2. Ability to select a colouring pattern out of 12 pre-set patterns (e.g. stripes, dots, stars), each with 1-3 colour slots;  
       3. Each colour slot is filled from a palette of 12 pre-set colours.  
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
       4. Tapping a placed item allows changing or removing it.  
    8. Limits on number of ornaments:  
       1. Up to 30 bubbles and other ornaments combined;  
       2. 1 top star;  
       3. Up to 3 tinsel rows and up to 3 garland rows.  
    9. There is one tree. It can be edited or cleared at any time and is always shown on the main screen (no seasonal toggle).  
12. Following actions trigger English learning exercise:  
    1. First opening of the app in a day \- full quiz (10 correct answers);  
    2. Saving an activity \- short bonus round (3 correct answers);  
    3. Saving a character \- short bonus round (3 correct answers);  
    4. Saving a tree \- short bonus round (3 correct answers);  
    5. The save always completes before the quiz starts, so a record is never lost because of the quiz.  
13. English learning exercise \- words learning quiz to reach the target number of correct answers (10 or 3, see Req 12):  
    1. Each question is a simple question in English with a goal to select one correct card out of 4\. Example: Pick a dog;  
    2. The question is read aloud (browser text-to-speech), with a button to replay it;  
    3. 4 possible answers are shown as: Picture \+ English word;  
    4. One answer is correct;  
    5. If answered correctly, it adds one to the quiz score (counts toward the 10 or 3 target);  
    6. If answered wrongly, the correct answer is shown and a new question is asked;  
    7. Word list: about 400 concrete nouns in themed sets (animals, food, clothes, Christmas, sport, …);  
    8. Word selection favours words answered wrongly or not yet mastered;  
    9. Wrong answer cards come from the same theme as the correct word.  
14. English learning exercise in the app doesn't give goal points. The quiz score stays inside the quiz.  
15. Father mode:  
    1. Triggered by pressing a dedicated button and entering a PIN code;  
    2. The initial PIN is set during first setup (or from a Cloudflare secret at deploy time) and is never stored in the repository. The PIN is stored hashed in the database and checked by the server; father actions (edit/delete activities, goals, point rules, "Present given") are rejected by the API without it;  
    3. The father can change the PIN in father mode;  
    4. After 5 wrong PIN attempts, PIN entry is locked for 30 seconds (enforced by the server);  
    5. Father mode exits automatically after 5 minutes of inactivity or when the app goes to the background.  
16. Interface language is English (full immersion). Navigation relies heavily on icons, so Kaya does not need to read to use the app.

## Main Screen contains

1. Goal (or point balance and "Ask Dad for a new goal!" when no goal is active);  
2. Recent activities;  
3. Dressed Character;  
4. Decorated Christmas Tree;  
5. Menu with:  
   1. Character edit;  
   2. Christmas tree game  
6. Father mode button.

## Design System

Visual language, tokens, components and patterns: [design-system/README.md](design-system/README.md) (Winter theme, "cosy snowy day").

## Assets

1. Quiz pictures: **Microsoft Fluent Emoji** (MIT licence) wherever a matching noun exists;  
2. Quiz pictures use Fluent Emoji's **flat** style (SVG). Nouns not covered by Fluent Emoji get custom SVG pictures hand-drawn to match the flat style (same canvas, soft gradients, no outlines), each checked for recognisability before use. Words whose picture stays unclear are dropped from the list;  
3. Funny ornaments and star-like toys: Fluent Emoji, flat style (e.g. hot-dog);  
4. Bubbles, colouring patterns, tinsel and garlands: SVG with CSS colours;  
5. Doll and clothes: custom SVG layers (Req 1.2.7);  
6. All assets are listed in a manifest (each quiz word stores its picture path), so art can be replaced later without code changes.

## Tech stack

1. Frontend: React \+ Vite \+ TypeScript, delivered as an installable PWA (vite-plugin-pwa), built for tablets and working on phones;  
   1. Main target device: **Apple iPad** (Safari, installed to the Home Screen). Layout, touch targets, drag-and-drop and text-to-speech are designed and tested on iPad first, in both orientations;  
2. Backend: one Cloudflare Worker that serves the static frontend build and a Hono API;  
3. Database: Cloudflare D1 (SQLite), schema and migrations managed with Drizzle;  
4. Data is synced across devices through the backend;  
5. Access: the whole app is behind Cloudflare Access (Zero Trust login); father mode additionally needs the PIN (Req 15);  
6. Offline: the app shell and quiz content are cached so the app opens offline; saving needs a connection and shows a clear "try again" message when offline. No offline save queue.

## Architecture for future extensions

1. One family for now, but all records carry `family_id` and `child_id` so more children can be added later without a migration. No sign-up or account management;  
2. Activity types and their point rules are stored as data, not code, so new activity types need no code change;  
3. Games (character, Christmas tree, future games) and exercises (word quiz, future exercises) are self-contained modules registered in a small registry (id, menu tile, save hook, quiz trigger). No plugin system or dynamic loading;  
4. Visual theme: the app ships with one theme, **Winter** (the default). Colours, backgrounds and decorative elements come from theme tokens rather than being hard-coded, so more themes can be added later.

## Possible future extensions

1. More activity types;  
2. More games;  
3. More sophisticated English learning exercises;  
4. More children in the family;  
5. Change of the application theme (default theme: Winter).
