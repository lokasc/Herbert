# Herbert Web — design document

A web port of the Unity visual novel *Herbert*: a training game where a nursing
student assesses a patient (Herbert Bower) with heart failure. **Ink drives the
content and scoring; the web app is a thin, replaceable skin on top of it.**

Status: playable. **Only the web version is being worked on now**; the Unity
project is left as it is.

---

## 1. What the player does

| Screen | Unity equivalent | Web |
|---|---|---|
| **Intro** | `Patient_Introduction` (never shown in Unity — the scene starts in "base") | Plays first, in the room, in the same layout as the interview (you in the folder, Herbert in his bubble) with a how-to note. *Begin examination* moves on to the bedside menu (`snapshot.intro`) |
| **Bedside ("base")** | Patient + bottom bar | Patient on the bed, tags: **Patient interview**, **Chart**, **Physical exam ›** (asks the nurse to confirm — see §4) |
| **Patient interview** | `Ask_Patient_Questions` + Herbert dialogue + choice buttons | The *Herbert* folder card, with Herbert zoomed in (1.5×) like the Unity scene. A scrolling **message log** per topic (see "Interview card" below) |
| **Patient chart** | `Look_at_Chart` + each chart node | Clipboard. Rows are a vertical list; opening one writes its text on the sheet |
| **Nurse feedback** | `Nurse_Feedback` + NurseButton | Framed portrait + speech bubble over everything, tap to dismiss |
| **Physical exam** | free camera + `SymptomHitbox` colliders | Pan/zoom canvas; invisible hotspots over body parts |
| **Quiz + results** | `McqDebrief` / `ScoringScreen` stubs | Quiz in the interview folder (answers are reply buttons), then score breakdown (see §4b) |

### Interaction language
* **Hover** — tags and the chart icon grow and tilt slightly; replies and topic
  tags switch to their hover art (`Buttons.tsx`).
* **Select** — the pressed art shows for ~300 ms (`useDelayedPress`), *then*
  the choice fires, so the selection is visible.
* Choice flavours (derived from the ink text/tags, see `choiceKind`):
  normal `›`, **Continue** (handwritten, painted right arrow), **Return …**
  (muted, painted left arrow), `#checkchartagain` (italic, `☰`). Only the
  button itself is clickable; tapping elsewhere on the card does nothing.

### Interview card (message log)
New UI from the art folder in Drive (numbers are the file names there):
* **Topics** on the question hub ("Ask about his diet") are tan tags
  (14_Topic_Button) and turn into the red **selected-topic tag** (16) that
  heads the card while that topic is discussed.
* Herbert's lines sit in the **speech bubble** (6), the player's lines on the
  right in the pressed reply colour, narration in italics in the middle.
* The player's options are **reply buttons** (17, default / hover / pressed);
  actions that aren't spoken (unquoted in the ink) are in italics. The picked
  reply is added to the log, because the ink's bracketed choices never print it.
* The log scrolls with the painted **scrollbar** and **up/down arrows** (15,
  18), stays pinned to the newest line unless the player scrolls up, and starts
  over at the hub or when the card closes (`engine.transcript` / `topic`).
* Tap the newest line to finish typing or show the next one.

### Speakers (who says what, and how it looks)

One system for the whole game; the names come from the ink's `HERBERT:` /
`PLAYER:` / `NURSE:` prefixes (every spoken line already has one) and from the
picked reply.

| Speaker | Name | Look | Where |
|---|---|---|---|
| Herbert | "Herbert" (plum) | Speech bubble (6) | **Top** of the room, above his head |
| The player | "You" (green) | Reply colour (17), right-aligned | **Bottom**, in the paper folder, above the choices |
| The nurse | "Nurse" (blue) | Framed portrait (11) + speech bubble (6) | Over everything, modal, tap to dismiss |
| Narrator | none (it is the game talking) | Plain italic on the paper | Top of the folder (a prompt, a stage direction) |

**The rule: you talk at the bottom, everybody else at the top.** You ask in
the folder and he answers in his bubble; his bubble clears when you speak and
fills when he answers; your line stays in the folder while he answers, so both
halves of the exchange are always on screen. Names are hand-written, the same
size as buttons, and sentence case.

### Type scale (`--t-*` in `globals.css`)

Everything is **sentence case: no all-caps, no tracking, no monospace.** Two
families, two jobs: the serif is for what is *said or read*; the handwriting
(Caveat) is for what you *press* or what *titles* something. Sizes are
container units on the 9:16 stage, and **only these exist**:

| Token | Size | Family | For |
|---|---|---|---|
| `--t-display` | 9cqw | hand | Screen titles (Patient Chart, Results, Quiz time) |
| `--t-title` | 6.6cqw | hand | The selected topic header |
| `--t-action` | 5.6cqw | hand | Every button, tag, arrow, speaker name, hotspot label |
| `--t-lead` | 5.6cqw | serif | The one fact to read: a score, a chart value |
| `--t-body` | 4.8cqw | serif | All spoken or read text: bubbles, replies, chart, quiz, nurse |
| `--t-small` | 4cqw | serif | The previous line, notes, hints, the results list |
| `--t-caption` | 3.4cqw | serif | The smallest anything gets (counters, chart keys, "tap to continue") |

A new element picks a token; it does not invent a size.

### Nudges (no counters)
The player is never shown how many topics or findings are left. Instead, when
every interview topic has been asked (all 9 knots in `INTERVIEW_TOPIC_KNOTS`),
the **Physical exam** tag glows and bobs; when every exam finding has been
examined, the **Finish exam** tag does the same (`snapshot.interviewDone` /
`examDone`, `.tag--nudge`).
* Chart rows show a **✓** once that chart node has been read.
* Herbert's mouth moves while his line types; he blinks; the whole figure
  breathes; `#angry` shakes his head, `#happy` nods.
* Layout is a **9:16 portrait stage** (same as the 1080×1920 Unity scene),
  centered; everything inside is sized in `cqw` so it scales like a poster.

## 2. Architecture

```
ink/*.ink ──(scripts/build-ink.mjs, inkjs compiler)──► public/ink/*.json
                                                           │ fetch
lib/game/engine.ts   GameEngine = the "Ink wrapper"        ▼
   ├─ StoryRunner ×2   (main story, physical-exam story)
   └─ Snapshot  ──useSyncExternalStore──► components/*
```

* **`lib/game/engine.ts`** is framework-free (no React). It owns the ink
  stories and exposes an immutable `Snapshot` plus actions
  (`choose`, `advanceLine`, `openChart`, `openInterview`, `requestPhysical`,
  `examine(knot)`, `requestEndExam`, `dismissNurse`, `reset` …).
* Ink is pumped **one beat at a time** — run until the next choice — and each
  output line is classified (speaker prefix `Player:`/`Herbert:`/`Nurse:`,
  tags). This replaces Unity's click-per-`Continue()` loop; the UI then steps
  through a beat's lines locally.
* **`switchState("chart"|"interview"|"base"|"explore")`** is bound as an ink
  external function exactly like Unity; it sets the UI mode.
* Bottom-bar buttons jump with `ChoosePathString("Look_at_Chart")` /
  `("Ask_Patient_Questions")`, as `InkIntegration.StartChart/StartInterview` do.
  Exam hotspots do the same with their knot.
* **Two stories, one score.** `PhysicalExam.ink` is a separate file with its
  own `empathy`; the engine copies empathy main→exam on entry and back on
  exit so the score carries over.
* Visit counts (`Knot == 1` in ink, exam "was it examined?") need
  `countAllVisits`, which the build script turns on.

### UI modes (`snapshot.mode`)

| mode | shown | set by |
|---|---|---|
| `interview` | folder card (also intro + exam dialogue) | default, `switchState("interview")` |
| `chart` | clipboard | `switchState("chart")` |
| `base` | bottom bar | `switchState("base")` |
| `explore` | exam HUD + hotspots, pan/zoom | `switchState("explore")` (web-added, see §3) |
| `debrief` | quiz, then results | exam story reaches `END` |

Nurse lines (`#nursenotification`) are not a mode: they overlay the current
card; dismissing auto-picks the lone `[Continue]` choice that follows.

### Files
```
app/                 layout (fonts), page, globals.css (all styling)
components/          Game (loader + stage), Patient, DialogueCard, ChartSheet,
                     Overlays (nurse, bottom bar, exam HUD, debrief,
                     sound, debug), Buttons (topic / reply / nav buttons), ScrollArea
hooks/               useTypewriter, usePanZoom
lib/game/            engine, types, content (hotspots, chart rows), mcq, clock
ink/                 working copies of the .ink files
scripts/             build-ink, sync-ink-from-unity
public/assets/       optimized copies of the Unity art (webp) + music
```

## 3. Ink conventions the web relies on

Tags (from the header of `ChartAndInterview.ink`): `#nursenotification`,
`#system_message` (in-game notifications such as "You can now review …": the
engine drops them, nothing is shown), `#empathyscore` (debug line, hidden),
`#angry` / `#happy` (Herbert reaction), `#repeat_question` (annoyed styling),
`#checkchartagain` (chart shortcut choice style).

Variables are read live from ink (debug panel, chart ✓, exam progress).
Press **`** (backtick) or open `/?debug` to see the case timer, quiz tier
points, every variable and hotspot outlines. **Ctrl+Shift+R** restarts (Unity's Ctrl+R).

### Where the ink comes from
`ink/` holds the latest Drive versions (`Herbert_Scene1_1125.ink` and
`PhysicalExam4.ink`) plus these edits, which should go back to the writers:

1. Auscultation chart row and heart-rate interview topic removed (the S3 is
   found in the physical exam).
2. `give_empathy` caps empathy at 5, in both files.
3. Exam: four choices had their `~ give_empathy` line *after* the divert, so it
   never ran; the divert now comes last.
4. Exam: JVD choices are sticky (`+`), because the neck can be tapped again.
5. Exam: typo "separatio" fixed.
6. Exam: "I’m as stupid as you think" → "I’m **not** as stupid as you think".
7. Chart: the oxygen row said "reviewed Herbert's heart rate" → "oxygen levels".
8. Chart: every row's two notifications ("You have reviewed …" / "You can now
   ask him about it later.") → one: "New information available during interview."
9. Chart: no trailing period on "SpO2: 92%" and "Last Hospital Visit: One month ago".
10. Interview: "on a scale **from** 1 to 10" (the question and Herbert's echo).
11. Interview hub: "Return to the Scene 1 menu" → "Return to patient".
12. Exam: the opening `PLAYER: "Hi."` + Continue removed; the exam starts on
    the consent question.

Flagged, not changed (for the writers):
* `Drinking_Question_2` sets `wife_topics_question` as soon as it is reached,
  before the player picks a reply, so the diet/wife quiz question unlocks even
  if Herbert never talks about his wife. Several topic flags are likewise set
  on entering a topic rather than when the information comes out.
* Furosemide keeps "(a diuretic, also called a “water pill”)": the doc's ink
  (Tab 6) still has it and the Unlocks tab uses "water pill" as a clue.
* The `#checkchartagain` tag sits after the choice brackets, so it tags the
  output, not the choice, and the chart-shortcut style never applies.

The engine copies `empathy`, `medications_question_asked` and
`oxygen_question_asked` from the interview story into the exam story.

`npm run sync-ink` overwrites `ink/` with the **older** files in
`../Assets/Ink`, so don't run it unless Unity has been brought up to date.

### Things noticed in the ink (not changed)
* `Patient_Introduction` is never reached in Unity; the web plays it.
* `Scene1_Player_Decision` still lists "Ask Patient Questions (Scene1)" and
  "Proceed to Physical Exam (Scene2)", and `Patient_Physical` is a stub. The web
  ignores those choices in `base` mode and uses the buttons instead.
* "I notice some **scaly plaques on your side**" vs. the art: the plaque sprites
  sit on Herbert's *arm* in the Unity rig, so the hotspot is on the arm.
* Chart list items written as `- Furosemide …` compile as ink *gathers*. They
  render fine but a `#list_item` tag would be more robust.
* Typos that reach the player: `Diet_Question_Response_3` nurse line ends in
  ``questions``.``; `Other_Symptoms_Question` first choice has an unmatched `"`.
* `Drinking_Question_Response_3` (orange juice…) is unreachable — option 3
  points at `Response_1`.

## 4. Physical exam

`lib/game/content.ts → HOTSPOTS` maps ellipses (percent of the patient
box) to ink knots: neck→JVD, heart→S3 gallop, lungs (two ellipses, one per
side)→crackles, abdomen→swelling, arm→scaly plaques, hand→clubbing,
legs→lower-extremity swelling: **7 regions for the 7 findings** the counter
shows. The two lung ellipses light up together and show one "Lungs" label.
Hotspots are invisible until hovered (label + glow); examined ones get a green
ring and can't be opened again (`engine.examine` ignores visited knots). Wheel/pinch zoom
(1–3.5×), drag/one-finger pan, WASD/arrows, +/−. A drag never counts as a
click. Flow: consent question → body → click part → dialogue + nurse feedback →
back to body → **Finish exam** → the nurse asks "Are you sure? After this, I will be
asking you a few questions about the patient." → *Yes, finish the exam*
(→ `End_Exam` → debrief) / *Not yet*.

**The physical exam is one-way.** Tapping *Physical exam ›* makes the nurse ask,
in the same portrait + bubble as her feedback: "Going to the physical
examination will end the patient interview and you won't be able to go back. Are
you sure?" — *Yes, start the physical exam* / *Not yet*. The nurse overlay is
modal (the dimmed scene is not clickable). After *Yes* there is no bedside
menu, chart or interview any more (`engine.requestPhysical → confirmPhysical`; leaving the exam is
`requestEndExam → endExam`);
the only exits are **Finish exam** and, from the debrief, **Start over**.
The zoom controls are cardboard tags to match the rest of the UI.

## 4b. Quiz and scoring

`lib/game/mcq.ts` holds the questions, answer key and gates. Questions and key
come from the "MCQ" tab of the NPC Narrative doc. **Every question is worth 1**;
score = correct / **all** 11 questions x 100. A question that was never unlocked
isn't shown and counts as missed.

Only the questions that tab gives a VAR for are gated; when it lists two, both
must be true. Exam findings (`JVD_examined` …) are read from the exam story,
everything else from the interview story. The "tier" column is
**not scored**: it is the Systems Bible importance of the closest bank question,
shown in the debug panel (with the score it would give) for the team to discuss.

| Question | Shown when | Tier (debug only) |
|---|---|---|
| Why the diet declined | `wife_topics_question` | 1 |
| Main complaint | `main_complaint_topics_question` | 2 |
| Other symptoms | `other_complaint_topics_question` | 2 |
| Drinking history | `drinking_topics_question` | 1 |
| Preferred way to get information | always | 1 |
| Fluid retention | `medications_question_asked` | 3 |
| Lung crackles | `oxygen_question_asked` and `bibasilarCrackles_examined` | 2 |
| Finger clubbing | `clubbing_examined` | 2 |
| Breathing position | `JVD_examined` | 3 |
| Goal before next visit | always | 2 |
| Diagnosis | always | 5 |

Empathy is a separate system: no question is locked behind the empathy score.

The quiz header says how many questions were unlocked out of the total ("You
unlocked 10 of 11 questions"). The results group the questions into **Interview
& chart**, **Physical exam** and **Putting it together** (`McqQuestion.section`),
each with "x of y unlocked". Tapping any question opens a review: the options
with the correct one marked, and the player's own pick if it was wrong (or
"Never unlocked"), and *Back to results*.

### Interview layout (`DialogueCard`)

* **Top:** Herbert's current line in his speech bubble (the world is shifted a
  little so his head clears it). It types out; tap it to finish or go on. It
  shows only while his line is newer than yours.
* **Bottom, the folder** (the paper style of the old UI, now the one place for
  "your side"), top to bottom: the red topic header while inside a topic → the
  narrator's prompt ("Would you like to ask Herbert a question?") → **what you
  last said** (reply art; it types when it is an ink `PLAYER:` line, and is
  static while he answers) → the how-to note in the intro → the choices (topics,
  replies, Continue/Return arrows). It appears when there is something for it
  and **is always the same height** (`--folder-h`, 62% of the screen; the
  content scrolls inside, pinned to the newest line). In a conversation the
  latest line and Continue sit at the bottom so they don't move while you click
  through; the topic hub starts at the top. The chart is likewise a fixed
  `--chart-h`, and Herbert stays put (one world transform) across interview,
  chart and quiz, so screens swap without anything jumping.
* **Choices ease in** (`Reveal`): the space opens over 0.4 s so what is already
  in the folder slides rather than jumps, then the choices fade up one after
  another (about 0.12 s later, 55 ms apart). Reduced-motion turns it off.
* **Tap anywhere** (or Space / Enter) to finish the line being typed or go on;
  the choices only fire from their own buttons (`.tapzone` under the bubble and
  the folder).
* **Topics are always listed.** The ink makes each topic a once-only choice, so
  they used to vanish until the hub was empty. Now the four symptom topics
  (`INTERVIEW_TOPICS` in `content.ts`) are always on the hub, ticked and not
  pressable once asked; the five chart-linked ones join when their chart row is
  read, with a note ("More topics open up as you read the chart"). The chart
  rows were already always listed (ticked once read).
* The thread comes from the engine's `transcript` (reset at each hub) plus the
  lines of the current beat.

**Tutorial.** The intro is the same layout, in the room (it used to be a log
on the full-screen chart): you speak first in the folder, Herbert answers at
the top, and a how-to note walks the first taps: "Tap the message to show all of
it" → "Tap Herbert's message to go on" → "Tap a reply to say it" / "Tap a
topic…" / "Tap the arrow to go on". In the room, until the first topic has been
asked, a note says what Patient interview and Chart are for. (The exam has its
own hint panel.)

### UI roles (one look per job)

Art is from the Drive UI folder; the components live in `components/Buttons.tsx`.

| Role | Look | Used for |
|---|---|---|
| Pick a topic / thing to look at | Tan tag (14), turns red (16) when pressed; **one per line, never wrapped** | Interview hub topics, chart rows (✓ once seen), zoom −/%/+ |
| Say something | Green reply (17), right-aligned | The player's spoken lines (quoted in the ink), the quiz answers, the nurse's "Yes" |
| Go on / back / do something | Handwriting + painted arrow (18) | Continue, Return…, "Review the chart…", Begin examination, Start the quiz, Start over, Not yet |
| Switch room | Scene tag / chart clipboard (9) | Physical exam, Patient interview, Finish exam, Chart |
| Say-aloud text | Speech bubble (6) for Herbert **and the nurse**, reply-pressed for the player | Herbert's bubble, the nurse's cards |
| Info panel | Notification (10) | The exam HUD hint, how-to notes |
| Paper | Folder (13) for the interview and quiz, chart sheet (8) for the chart | Cards |

How a choice is classified is `choiceKind` in `DialogueCard.tsx` (topic / reply /
action / chart / continue / back). The highlighter, the hand-drawn outline
buttons and the plain CSS boxes are gone. Results rows reuse the chart's list
look (mark, text, chevron); the quiz review draws the options as static replies
(correct = hover art, the player's wrong pick = pressed art, tinted red).
Missing art (ask the team): a nurse-specific bubble, zoom icons, exam HUD panel.

### Timers

`lib/game/clock.ts` (`CaseClock`, saved with the game, counts only while the game
is open). There are two (only the quiz one is on screen):

* **Case timer: counts up, no limit, not shown.** Starts when the chart becomes
  reachable and stops when the quiz opens. The wall clock that used to show it
  was removed (the player never sees it); the engine still keeps the time (it is
  in the debug panel) in case the results want to use it.
* **Quiz timer: counts down from 5:00** (`QUIZ_TIME_LIMIT_MS`). Before the first
  question a notice explains it and the player presses *Start the quiz*
  (`engine.startQuiz`); the countdown (`QuizClock`, the same `7_timer_base` art
  with amber digits, red and blinking in the last minute) runs in the corner. It
  stops when the last question is answered. At zero (`engine.expireQuiz`) every
  unanswered but unlocked question counts as missed (outcome `timeout`, shown as
  "Out of time") and the quiz goes to the results.

Not built: the two empathy time stops, gift panel.

### Empathy in the results

Scoring is all-equal (see above). Under the score the results show one line for
the player's empathy (0–5): `lib/game/empathy.ts` holds the ranges and the
lines. **The text there is placeholder** for the narrative team to write; change
the lines or the ranges freely.

## 5. Art status / known gaps

* Unity's Herbert is a rigged 2D-animation skeleton. `scripts/herbert-rig/export.py`
  reads `Assets/Scenes/Herbert.prefab`, composes every sprite's world transform
  from the bone hierarchy (rest pose) and flattens the **body** (torso, legs,
  arms, scaly plaques, neck sprite) into `public/assets/herbert/body.webp`.
  The **head and face parts stay separate** so CSS can blink, flap the mouth and
  react to `#angry`/`#happy`; their placement is generated into
  `lib/game/rig.generated.ts`. Re-run it (`python3 -I herbert-web/scripts/herbert-rig/export.py`,
  needs Pillow + numpy) if the prefab or art changes. This reproduces the rest
  pose only — Unity's breathing animation is approximated with a CSS scale.
* Herbert's far leg (viewer's right) is posed in `export.py` (`POSE`): in the
  prefab it is crossed behind the near knee and its thigh's flat cut shows, so
  the shin and foot are moved/rotated to hang down from it. The figure box (and
  so every hotspot) is unchanged. He is seated on the bed in front of the
  pillow: `.room` is scaled to 125% and anchored low, `.patient` sits a bit lower.
* Hotspots are % of that figure box; the export prints reference points.
* Eye sprites: only `eye1` (open), `eye3` (narrowed, used for angry) and
  `eye4` (blink) are used; `eye2` is unused.
* Sprites are `webp` copies in `public/assets` (Unity originals untouched).
* `1_HeartSong.mp3` is included behind an opt-in ♪ button (browsers block
  autoplay).

## 6. Open questions

1. ~~**Desktop layout.**~~ **Decided: keep the portrait column** (faithful to
   the Unity scene, works on phones; desktop gets side margins).
2. ~~**Should the empathy score be visible?**~~ **Decided: debug panel only.**
   The player will see it through the gift panel (not built yet).
3. **Repeatable topics** (ink comment "TO ASK THE GROUP"): main topics are `*`
   (vanish) vs chart follow-ups `+` (sticky). The UI just follows ink.
4. **Exam discoverability.** Hotspots are hidden like Unity's colliders. If
   players struggle, add a "tap to reveal hints" toggle (the debug outline
   already exists).
5. ~~**Timers.**~~ **Decided:** the case timer counts up with no limit; the quiz
   has a 5:00 countdown. Gifts are not designed yet.
6. **Persistence / analytics** (save progress, send scores to an instructor)?

## 7. Running it

```bash
cd herbert-web
npm install
npm run dev        # compiles ink/*.ink first (predev), then Next on :3000
npm run ink        # recompile ink only
npm run build
```
Edit `ink/*.ink` and re-run `npm run ink` (or restart dev) — reload the page.
