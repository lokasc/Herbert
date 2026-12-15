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
| **Intro** | `Patient_Introduction` (never shown in Unity — the scene starts in "base") | Plays first, in the room, laid out like the interview. *Begin examination* moves on to the bedside menu (`snapshot.intro`) |
| **Bedside ("base")** | Patient + bottom bar | Patient on the bed, tags: **Patient interview**, **Chart**, **Physical exam ›** (asks the nurse to confirm — see §4) |
| **Patient interview** | `Ask_Patient_Questions` + Herbert dialogue + choice buttons | A dating-sim style conversation over the scene (see "Conversation") |
| **Patient chart** | `Look_at_Chart` + each chart node | Clipboard. Rows are a vertical list; opening one writes its text on the sheet |
| **Nurse feedback** | `Nurse_Feedback` + NurseButton | A direct message (round avatar, chat bubble) over everything, tap to go on |
| **Physical exam** | free camera + `SymptomHitbox` colliders | Pan/zoom canvas; invisible hotspots over body parts |
| **Quiz + results** | `McqDebrief` / `ScoringScreen` stubs | Quiz on the chart sheet, then score breakdown (see §4b) |

### Conversation (`DialogueCard`)
One message at a time, always starting at the same height (48% down), with the
options under it, so nothing above moves when they appear.

| Speaker | Look |
|---|---|
| Herbert | A cream box with his name inside it and a tail pointing up at him |
| You | A sage box with "You" inside it, in the same place |
| Thoughts / narrator | No box, no name, *italic* |
| The nurse | A direct message at the top of the screen (big portrait); the conversation hides behind it. Her "Are you sure?" replies sit at the bottom, like all options |

* **Tap anywhere** (or Space / Enter) to finish a line or go on. Every message,
  Herbert's and the nurse's alike, carries the same "Tap to continue" cue
  (`TapCue`). A lone `[Continue]` in the ink is that tap, never a button. The
  nurse can't be dismissed for the first 450 ms, so fast tapping doesn't skip her.
* **Options** are full-width paper strips, one to a line. All text in the game
  is left-aligned.
* **Interview topics** are the tan tags instead, one to a line, with the ways
  out ("Review the chart", "Return to patient") as strips under them. The block
  starts higher as topics unlock (never above 37% down), so they fit without
  scrolling. The four symptom topics are
  always there (ticked and not pressable once asked); the chart-linked ones
  join when their chart row is read, with a note that more are coming.
* **Chart and quiz:** all text is written on the sheet. Moving back or on
  ("← Return…", "← Back to results", "Start the quiz →", "← Restart game") is
  one style: plain writing with an arrow (`<Option back>` / `<Option forward>`).

### Notifications
Top left: an icon and one line, no box, gone after 4.5 s (`Notices`). A chart
row that opens a topic says "New topic unlocked: …" (the engine watches the
`*_chart_question` variables); the ink's own "you reviewed / you can now ask"
lines are dropped. Other `#system_message` lines (something found out) show as
written. `public/assets/ui/notice-icon.svg` is a placeholder for the team's art.

### Type
One typeface (Source Serif 4) for everything, sentence case, italic for
thoughts and asides. There is **one reading size** (`--t-body`) for speech,
options, names, tags, chart and quiz; `--t-note` for italic asides and
`--t-display` for screen titles; `--t-lead` is only the quiz question
(`app/ui.css`).

**Colour says what a box is:** cream = Herbert (and notes, panels), sage = you,
tan = something to tap, white = the nurse.

### Style sheet (`app/ui.css`)
Boxes, buttons, options and text live in one file; `globals.css` only lays
screens out. Use these before writing a new style:

| Class | For |
|---|---|
| `.ui-box` | any panel: cream paper, the one outline (`--edge`), the one shadow |
| `.option` (`<Option>`) | a choice: a full-width strip |
| `.btn` | a compact button (zoom) |
| `.topicbtn` (`<TopicButton>`) | an interview topic: the tan tag |
| `.coach` | a how-to note |
| `.ui-title`, `.ui-body`, `.ui-note` | heading, paragraph, italic aside |
| `.tapcue` | "Tap to continue" |

### Nudges and counts
The interview shows no count of topics left; the exam panel shows how many
findings were examined ("3 / 7 examined"). When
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
  output line is classified (speaker prefix `You:`/`Herbert:`/`Nurse:` (`Player:` still works),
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
| `interview` | conversation (also intro + exam dialogue) | default, `switchState("interview")` |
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
`#system_message` (notifications, see "Notifications"), `#empathyscore` (debug line, hidden),
`#angry` / `#happy` (Herbert reaction), `#repeat_question` (annoyed styling),
`#checkchartagain` (chart shortcut choice style).

Variables are read live from ink (debug panel, chart ✓, exam progress).
Press **`** (backtick) or open `/?debug` to see the case timer, quiz tier
points, every variable and hotspot outlines. **Ctrl+Shift+R** restarts (Unity's Ctrl+R).

### Where the ink comes from
`ink/ChartAndInterview.ink` and `ink/PhysicalExam.ink` are the Dec 12 Drive
files (`Herbert_Scene1_12_12.ink` and `PhysicalExam12_12.ink`, in the "Ink
Files" folder) plus these edits, which should go back to the writers:

1. Auscultation chart row, `Auscultation_Node` and the heart-rate interview
   flags removed (the S3 is found in the physical exam).
2. `give_empathy` caps empathy at 5, in both files; the scoring comment at the
   top of the interview file says so.
3. Exam: four choices (water-pill and vegetables in the abdomen, both crackles
   explanations) had their `~ give_empathy` line *after* the divert, so it never
   ran; the divert now comes last.
4. Exam: JVD choices are sticky (`+`), because the neck can be tapped again.
5. Exam: typo "separatio" fixed.
6. Exam: "I’m as stupid as you think" → "I’m **not** as stupid as you think".
7. Chart: every row's two notifications ("You have reviewed …" / "You can now
   ask him about it later.") → one: "New information available during
   interview." This also fixes the oxygen row, which said "heart rate".
8. Chart: no trailing period on "SpO2: 92%" and "Last Hospital Visit: One month ago".
9. Interview hub: "Return to the Scene 1 menu" → "Return to patient".

The Dec 12 files already contain what earlier fixes had to patch in by hand:
the exam starts on the consent question (no "Hi." + Continue), "on a scale
**from** 1 to 10", and the diet question no longer leaves the topic flags
behind (see below).

**Speaker prefix.** The player is now `YOU:` (it was `PLAYER:`). The engine
accepts both (`SPEAKER_RE` in `engine.ts`), and `DialogueCard` strips a `YOU:`
prefix from choice labels, so `+ [YOU: "Do you drink alcohol?"]` shows as
*Do you drink alcohol?*.

**Flag behaviour.** Topic and interview flags (`main_complaint_topics_question`,
`other_complaint_topics_question`, `drinking_topics_question`,
`medications_question_asked`, `history_question_asked`, `oxygen_question_asked`,
`age_question_asked`, `bloodpressure_question_asked`) are now set in the
*response* knot, after the player has picked a reply, not when the topic is
entered (`drinking_topics_question` only in the "how much" reply). Likewise the exam findings (`JVD_examined`, `S3gallop_examined`,
`clubbing_examined`, `bibasilarCrackles_examined`, `scalyPlaques_examined`) are
set only by the good reply, and the new `abdomen_examined` and `feet_examined`
follow the same rule. The "Herbert gets annoyed" lines for repeated topics
(`#repeat_question`) are gone from the ink; the engine still styles the tag if
it comes back.

Flagged, not changed (for the writers):
* `Drinking_Question_2` still sets `wife_topics_question` as soon as it is
  reached, before the player picks a reply, so the diet/wife quiz question
  unlocks even if Herbert never talks about his wife.
* Furosemide keeps "(a diuretic, also called a “water pill”)": the doc's ink
  (Tab 6) still has it and the Unlocks tab uses "water pill" as a clue.
* The `#checkchartagain` tag sits after the choice brackets, so it tags the
  output, not the choice, and the chart-shortcut style never applies.
* `abdomen_examined` and `feet_examined` are new and not read by the web yet
  (the exam counter and quiz use the older flags).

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

## 4. Physical exam

`lib/game/content.ts → HOTSPOTS` maps ellipses (percent of the patient
box) to ink knots: neck→JVD, heart→S3 gallop, lungs (two ellipses, one per
side)→crackles, abdomen→swelling, arm→scaly plaques, hand→clubbing,
legs→lower-extremity swelling: **7 regions for the 7 findings** the counter
counts. The two lung ellipses light up together and show one "Lungs" label.
Hotspots are invisible until hovered (label + glow); examined ones leave no
mark and can't be opened again (`engine.examine` ignores visited knots). Wheel/pinch zoom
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
the only exits are **Finish exam** and, from the debrief, **Restart game**.
The panel at the bottom is the count, three outlined zoom buttons and "Pinch or
scroll to zoom".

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

The quiz is written on the chart sheet in the chart's own format (title, note,
ruled rows with a mark column), from the "Quiz time" notice to the results.
Each question says how many questions were unlocked out of the total ("You
unlocked 10 of 11 questions"). The results group the questions into **Interview
& chart**, **Physical exam** and **Putting it together** (`McqQuestion.section`),
each with "x of y unlocked". Tapping a question you unlocked shows your own answer and *Back to results*;
the right answer is never shown. A question you never unlocked is greyed out and shows its text with
a lock and "You didn't unlock this question"; it doesn't open, so its possible
answers stay hidden.

### Art
In use from the Drive UI folder: tags and chart clipboard (9), chart sheet (8),
topic tags (14/16: interview topics), scrollbar (15/18). The speech bubble (6) is a thought bubble, and the folder
(13), reply buttons (17), notification panel (10) and nurse frame (11) don't fit this layout, so boxes
and options are drawn in CSS (`--line`, `--wobble`) until the team's art
arrives: Herbert's box, the options, the nurse's message, the notice icon.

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

* Unity's Herbert is a rigged 2D-animation skeleton with bone-deformed
  sprites. The web **body** (torso, legs, arms, scaly plaques, neck) is Unity's
  own render of it, at the first frame of the idle animation:
  `scripts/herbert-rig/render_unity.py` copies the project, draws it headless
  and writes `public/assets/herbert/body.webp`. The **head and face parts stay
  separate** so CSS can blink, flap the mouth and react to `#angry`/`#happy`;
  `scripts/herbert-rig/export.py` writes their placement (and the canvas
  bounds) to `lib/game/rig.generated.ts`. After a prefab or art change run
  `export.py`, then `render_unity.py` (both need Pillow + numpy). Unity's
  breathing animation is approximated with a CSS scale.
* He is seated on the bed in front of the pillow: `.room` is scaled to 125% and
  anchored low, `.patient` sits a bit lower.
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
