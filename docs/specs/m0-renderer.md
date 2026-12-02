# Spec: M0 renderer and abstract skin

| Item | Value |
|---|---|
| Cycle | 1 (M0) |
| Date | 2026-12-02 |
| Author | designer |
| Implements | REN-2, REN-3, REN-4 (count only), REN-7, NAR-1, NAR-2, NAR-3, NAR-5, NAR-6, NAR-7, REC-2, REC-6 (display side), CUS-1, CUS-2, CUS-3 |
| Visual reference | `mockups/index.html`, `mockups/screens/*.png` |
| Implemented by | ui-builder, in `src/renderer/` and `skins/abstract/` |
| Consumes | `src/core/engine.ts` (`snapshot`), `src/core/replay.ts` (`sessionTimeAt`), `src/core/config.ts` |

## 1. Purpose

Replay a stored session as one friendly spark that holds one plain object, with the goal, the progress and one caption, so that a creator can record a first video in a phone shape or a wide shape.

## 2. Parts of the screen

The **stage** is the recorded frame. It has these parts and nothing more:

| # | Part | Content | Owner |
|---|---|---|---|
| 1 | Goal line | "Goal:" (dust) + one sentence (cream) | renderer |
| 2 | Progress row | Step segments + "Step N of M", or the elapsed time when there is no plan | renderer |
| 3 | Chispa | The lead agent: spark (state asset), name above it, one object disc at the lower right, a label under the disc | skin + renderer |
| 4 | Helper count | Small stars + "+N helpers". Only when the session has more than one agent | renderer |
| 5 | Caption | Maximum one. Optional small agent name above it | renderer |
| 6 | Brand | "chispa agent", small, lower right | renderer |

The **control bar** (section 9) is not part of the stage and never shows in the record view.

Not on the stage, ever: file names, session names, paths, event text other than `say` text, error details, raw lines, numbers of tokens or lines, timestamps other than the elapsed time.

## 3. Units and stage size

- The stage is a CSS size container (`container-type: size`), as in the mockup. All stage sizes below are in `cqh` (percent of the stage height) or `cqw` (percent of the stage width). 1 cqh = 19.2 px at 1080 x 1920 and 10.8 px at 1920 x 1080.
- The stage fills the viewport with letterbox. Vertical: `width = min(100vw, 100vh * 9/16)`, aspect 9:16. Wide: `width = min(100vw, 100vh * 16/9)`, aspect 16:9. Centred. Outside the stage: `--night`. No border radius and no shadow on the stage (the mockup "record view" look).
- Layout choice (`layout` URL parameter, section 10): `vertical`, `wide`, or `auto` (default). `auto` = vertical when viewport height >= viewport width, otherwise wide. Re-evaluate on resize; no animation on a layout change.
- The stage element carries the data attributes: `data-layout="vertical|wide"`, `data-level="0|1|2"`, `data-mood="<displayed state>"`, `data-motion="full|reduced"`, class `skin-<name>`.

## 4. Layout

### 4.1 Vertical, 1080 x 1920 (first layout)

Grid: three rows `auto / minmax(0, 1fr) / auto`, one column. Padding: top 5 cqh, sides 7 cqw, bottom 6 cqh.

```
+--------------------------------------------+
|  Goal: make a birthday website for Ana     |  goal text 2.5cqh, max 2 lines
|  [====][====][    ][    ][    ] Step 3 of 5|  pips 1cqh high, label 1.9cqh
|                                            |
|                  Builder                   |  name 1.7cqh, dust
|            .  -  -  -  -  .                |
|          /     \    /      \              |
|         |     ( o  o )      |             |  spark: 41.6% of height
|          \      /  \   .--------.          |  (min(74cqw, 46cqh))
|            ' -  -  -  |  BOOK  |          |  object disc: 40% of spark
|                       '--------'          |
|  * * +2 helpers      Family notes          |  count 1.8cqh | tag 1.9cqh
|                                            |
|            Reads a document                |  caption 4.6cqh bold
|                                            |  (caption area min 17cqh)
|                               chispa agent |  brand 1.9cqh
+--------------------------------------------+
```

With a helper in focus, the caption block is:

```
|                  Writer                    |  .by 2.3cqh, dust
|                  Writes                    |  caption 4.6cqh
```

### 4.2 Wide, 1920 x 1080

Grid: rows `auto / minmax(0, 1fr)`, columns `46% / minmax(0, 1fr)`. Padding 6 cqh top and bottom, 5 cqw sides. The goal block spans both columns. The chispa is in the left column, the caption in the right column, left-aligned and vertically centred.

```
+------------------------------------------------------------------------------+
| Goal: make a birthday website for Ana                                         |
| [=========][=========][         ][         ][         ]          Step 3 of 5  |
|                                                                               |
|            Builder                                                            |
|        .  -  -  -  .                                                          |
|      |   ( o  o )    |                Looks on the internet                   |
|        ' -  -  .-------.                                                      |  caption 7.4cqh
|                | GLOBE |                                                      |
|                '-------'                                                     |
| * * +2 helpers                                                                |
|                                                                 chispa agent  |
+------------------------------------------------------------------------------+
```

At caption level 0 in the wide layout the grid becomes one column and the chispa is centred (there is no caption to balance it).

### 4.3 Size table

| Element | Vertical | Wide | Notes (mockup class) |
|---|---|---|---|
| Goal text | 500 2.5cqh/1.25 Figtree | same cqh | `.goal-text`; max 2 lines, `text-wrap: balance`, then ellipsis |
| Goal to progress gap | 1.6 cqh | same | `.goal` |
| Pip height / gap | 1 cqh / 0.8 cqh | same | `.pip`, radius 99px, 1px border |
| "Step N of M" | 500 1.9cqh Figtree, tabular nums | same | `.steps-n`, gap 1.2 cqh to pips |
| Spark size `--s` | `min(74cqw, 46cqh)` = 41.6% H | `min(40cqw, 62cqh)` = 62% H | see 4.4 for long captions |
| Name above spark | 600 `max(1.7cqh, 0.85em)` Figtree, top -1.1em | same | `.name`; `em = --s / 20` |
| Object disc | 40% of `--s`, right -4%, bottom 2% | same | `.prop` |
| Object icon | 58% of disc | same | `.prop svg`, stroke 3.2 of a 48 grid |
| Label under disc | 600 1.9cqh Figtree, 1.2cqh below disc | same | `.tag`; one line, max width 40cqw, ellipsis |
| Helper count | 600 1.8cqh Figtree, stars 1.3cqh, gap 0.8cqh | same | `.more`; anchored bottom-left of the chispa area |
| Caption, template | 700 4.6cqh/1.12 Bricolage, -0.015em | 700 7.4cqh | `.caption` |
| Caption, said text | 500 4.1cqh | 500 6.2cqh | `.caption.said` |
| Caption area min height | 17 cqh | none (centred) | `.caption` |
| Agent name above caption | 600 2.3cqh/1.6 Figtree, dust | same | `.caption .by` |
| Brand | 700 1.9cqh Bricolage, dust, opacity 0.7, right 4cqw, bottom 2.2cqh | same | `.brand` |

REN-3 check: the smallest caption sentence size is 4.1 cqh (said, vertical). No rule may make caption sentence text smaller than 4.0 cqh. The `.by` name and the other labels are labels, not the caption sentence.

### 4.4 Long said text (vertical)

A `say` text can have 140 characters (about 5 lines at 4.1 cqh). The caption row is `auto`, so it grows. The chispa area shrinks, and the renderer must then compute `--s = min(74cqw, 46cqh, 82% of the chispa area height)` (measure the area with a ResizeObserver; do not nest a second size container, because that changes what `cqh` means for the children). The caption font size does not shrink below the sizes in 4.3. In the wide layout 140 characters fit in the right column at 6.2 cqh; no change is necessary.

### 4.5 Background

As the mockup `.stage` background, driven by `--hue` of the displayed state (`data-mood`):
`radial-gradient(60% 42% at 50% 46%, color-mix(in srgb, var(--hue) 26%, transparent), transparent 70%)`, then `radial-gradient(120% 60% at 50% 110%, rgba(176,54,127,0.16), transparent 70%)`, then `var(--night)`. Hue change: 0.6 s ease. This rule lives in `skin.css`.

## 5. Skin folder contract (CUS-2, CUS-3)

### 5.1 Files

```
skins/abstract/
  skin.json            manifest (5.2)
  skin.css             all visual rules of the skin (5.4)
  LICENSE.md           CC BY 4.0, credit line
  states/
    idle.svg  thinks.svg  acts.svg  speaks.svg
    waits.svg success.svg setback.svg done.svg
  objects/
    read.svg  look.svg  browse.svg  write.svg  run.svg
    check.svg delegate.svg plan.svg ask_human.svg tool.svg
    retry.svg done.svg          (state marks: setback, done)
```

8 state assets, 10 action objects, 2 state marks. File names are exactly the state and action names of the engine.

### 5.2 `skin.json`

```json
{
  "name": "abstract",
  "version": 1,
  "licence": "CC-BY-4.0",
  "credit": "Chispa Agent abstract skin, MindGap",
  "viewBox": "-160 -160 320 320",
  "states": {
    "idle": "states/idle.svg", "thinks": "states/thinks.svg", "acts": "states/acts.svg",
    "speaks": "states/speaks.svg", "waits": "states/waits.svg", "success": "states/success.svg",
    "setback": "states/setback.svg", "done": "states/done.svg"
  },
  "objects": {
    "read": "objects/read.svg", "look": "objects/look.svg", "browse": "objects/browse.svg",
    "write": "objects/write.svg", "run": "objects/run.svg", "check": "objects/check.svg",
    "delegate": "objects/delegate.svg", "plan": "objects/plan.svg",
    "ask_human": "objects/ask_human.svg", "tool": "objects/tool.svg"
  },
  "stateObjects": { "waits": "ask_human", "setback": "retry", "done": "done" },
  "marks": { "retry": "objects/retry.svg", "done": "objects/done.svg" },
  "colours": {
    "night": "#0B0F14", "night2": "#121923", "cream": "#E9E3D7", "dust": "#A79F92",
    "line": "rgba(233,227,215,0.16)", "glint": "#FFF4DA",
    "amber": "#EB8F2C", "ember": "#CF6A00",
    "sky": "#5FA8D3", "skyDeep": "#2F6E96",
    "magenta": "#B0367F", "magentaDeep": "#7A1F55",
    "leaf": "#8CC56B", "leafDeep": "#4E8A32",
    "rest": "#9A7B52", "restDeep": "#6B5334"
  }
}
```

Rules for the manifest:
- All 8 `states` keys and all 10 `objects` keys are required. A skin with a missing key fails validation (5.5).
- Each path is relative to the skin folder, matches `^[a-z0-9_/-]+\.svg$`, and has no `..`.
- `stateObjects` maps a non-acts state to an object key or a mark key. A state that is not in the map has no object. In the `acts` state the object is always the engine `action`.
- `colours` keys become CSS custom properties on the stage: camelCase to kebab-case with `--` prefix (`night2` -> `--night-2`, `skyDeep` -> `--sky-deep`, `rest` -> `--rest`).

### 5.3 SVG asset format

- State assets: one complete inline-able `<svg>` with `viewBox="-160 -160 320 320"`, built from the mockup `sparkSVG()` parts. Each file contains only the parts that its state uses (for example `idle.svg` has only the sleepy eyes; `waits.svg` has the two pulse circles; `thinks.svg` has the three thought dots as SVG circles, see 6.2).
- All colour comes from CSS classes and custom properties (`var(--hue)`, `var(--hue-2)`, `var(--cream)`, `var(--night)`, `var(--glint)`). No hard-coded colour except in a gradient stop that uses a class.
- An `id` in a file (gradients) must contain the token `__UID__`, for example `id="bodyFill__UID__"` and `fill="url(#bodyFill__UID__)"`. The renderer replaces each `__UID__` with a unique string for each inserted copy. This is the only text change the renderer makes.
- Object assets: `viewBox="0 0 48 48"`, line icons, `fill="none"`, `stroke="currentColor"`. Paths exactly as the mockup `<symbol id="i-…">` elements (`i-done` keeps `stroke-width="5"`, `i-run` keeps its dashed ring, `i-delegate` keeps its eye strokes of width 4).
- Allowed elements: `svg g path circle ellipse rect line polyline polygon defs radialGradient linearGradient stop`. The renderer removes anything else, each `on*` attribute, and each `href` that does not start with `#`. (Skins are local files, but the sanitizer keeps a bad skin from running code.)

### 5.4 `skin.css`

- Each selector starts with `.skin-abstract` (the class that the renderer puts on the stage), so a skin cannot change the layout or the control bar.
- The skin styles only these renderer hooks: `.stage` background, `.avatar[data-state][data-action]`, `.avatar .state-layer svg` and its parts, `.prop`, `.prop.show`, `.prop .obj svg`, `.more i` (the star shape), and the `--hue` / `--hue-2` mapping for each `[data-state]` and `[data-mood]`.
- It uses only `var(--token)` colours from 5.2.
- It holds all keyframes of section 6 and the reduced-motion poses of 6.4.

### 5.5 How the renderer loads a skin

1. Skin name = `config.skin`, default `abstract`. It must match `^[a-z0-9-]+$`; otherwise use `abstract`.
2. Fetch `/skins/<name>/skin.json` from the local server. Validate it (5.2 rules).
3. Fetch `skin.css` (insert as a `<link>`), all state assets and all object and mark assets, in parallel, before the first frame. Sanitize each SVG (5.3). Keep them as text in memory.
4. Put the colour tokens on the stage as custom properties, then apply `config.colours` over them. A config colour is used only when its key exists in the skin `colours` and its value matches `^#[0-9a-fA-F]{6}$`. Other keys and values are ignored with a note in the control bar.
5. If any step fails for a skin that is not `abstract`, load `abstract` and show a note in the control bar ("The chosen look could not load. The standard look shows."). If `abstract` fails, show the load error screen (section 13).
6. Timeout for the full load: 5 s.

The renderer contains no skin name, no SVG path data and no state colour. It knows only the hooks in 5.4 and the keys in 5.2.

### 5.6 Avatar DOM (made by the renderer, same for each skin)

```html
<div class="avatar" data-state="acts" data-action="read" style="--x:50%;--y:50%;--s:…">
  <div class="state-layer">  <!-- inline state svg; two layers during a crossfade -->
  <div class="prop show"><div class="obj"><!-- inline object svg --></div><span class="tag">Family notes</span></div>
  <span class="name">Builder</span>
</div>
```

`data-action` is set only in the `acts` state.

## 6. States, objects and motion

### 6.1 Colour of each state (`--hue` / `--hue-2`)

| State | `--hue` | `--hue-2` |
|---|---|---|
| idle | `--rest` (#9A7B52, brown) | `--rest-deep` |
| thinks, acts, speaks | `--amber` | `--ember` |
| waits | `--sky` | `--sky-deep` |
| success, done | `--leaf` | `--leaf-deep` |
| setback | `--magenta` | `--magenta-deep` |

### 6.2 Common parts (all values from the mockup; transform units are viewBox units)

- Glow: circle r 158, radial gradient `--hue` at 0.55 opacity to 0.
- Orbit a: ring r 140 (cream, 0.14 opacity, stroke 1.5) with motes r 6 at (140, 0) and r 3.5 at (-99, -99). Spin 14 s linear, infinite.
- Orbit b: ring r 118 with mote r 4.5 at (0, 118). Spin 22 s linear, infinite, reverse.
- Body: the four-point star path of the mockup, radial gradient `--glint` -> `--hue` (0.55) -> `--hue-2`, plus a centre glow circle r 52 at 0.18. Default motion `bob`: translateY(-7) at 50 %, 4 s ease-in-out, infinite.
- Open eyes: ellipses rx 9 ry 13 at (±22, -4), glints r 3 at (-19, -9) and (25, -9). Blink 5 s: scaleY 1 -> 0.1 at 97 % -> 1, origin at the centre of each eye.
- Eye gaze change: transform transition 0.35 s ease.
- Thought dots (thinks only), cream: r 4.8 at (92.8, -98.4), r 7.2 at (112, -112), r 10.4 at (136.8, -130.4). Each: opacity 1 -> 0.35 -> 1, 1.2 s ease-in-out, infinite, delays 0 / 0.15 / 0.3 s.

### 6.3 The eight states

Each row has a different eye shape, a different motion, or a different object (REN-7). Check with colour removed (greyscale screenshot): every pair of states still differs.

| State | Eyes | Motion | Object | Caption (level 1) |
|---|---|---|---|---|
| idle | Closed (sleepy arcs, stroke 7) | Body `breathe` scale 1.035 at 50 %, 6 s ease-in-out; body opacity 0.7; orbits 60 s | none | "Rests" |
| thinks | Open, gaze translate(5, -12) | Bob; orbit a 3.2 s, orbit b 5 s; three thought dots | none | "Thinks" |
| acts | Open, gaze translate(13, 9) (at the object) | `work`: rotate(5deg) translate(4,3) <-> rotate(9deg) translate(9,8), 1.1 s ease-in-out | engine `action` (6.5), label under disc | action template |
| speaks | Open, gaze translate(0, -5); mouth visible | Bob; mouth `talk` scaleY 0.35 <-> 1 at translate(0, 34), 0.42 s ease-in-out | none | the said text |
| waits | Open, gaze to the viewer (no translate) | Body still; two pulse rings r 100, scale 0.75 -> 1.5, opacity 0.7 -> 0, 2.4 s ease-out, second ring delay 1.2 s | raised hand (`ask_human`) | "Waits for a person" |
| success | Happy arcs + smile | `hop`: translateY(-22) scale(1.05, 0.97) at 45 %, 0.9 s cubic-bezier(.3, 1.6, .5, 1); 8 rays (stroke 6, `--hue`) spin 9 s linear | none | "A step is done" |
| setback | Worried: small eyes rx 7 ry 9, slanted brows, small frown | `droop`: rotate(-9deg) translateY(12) <-> rotate(-6deg) translateY(16), 2.6 s ease-in-out; orbits paused at 0.4 opacity | try-again arrow (`retry`) | "That did not work. Tries again." |
| done | Happy arcs + smile | `breathe` 5 s ease-in-out; rays shown, still | check mark (`done`) | "The work is done" |

Caption texts are produced by the engine; this column is the expected output and the preview text (10.1).

### 6.4 Reduced motion

When `prefers-reduced-motion: reduce` matches, or the URL has `motion=0`, set `data-motion="reduced"`: no keyframe animation and no transition on the stage. A plain `animation: none` would remove signals, so each state gets a still pose:

| State | Still pose |
|---|---|
| idle | Sleepy eyes, body opacity 0.7, scale 1 |
| thinks | Gaze up, three dots at full opacity |
| acts | Pose of `work` at 0 % (rotate 5deg, translate 4, 3), object |
| speaks | Mouth at scaleY 1 (open) |
| waits | Both pulse rings shown at scale 1.1 and 1.35, opacity 0.45 and 0.25 |
| success | Happy face, rays shown, body lifted translateY(-10) |
| setback | Worried face, rotate(-9deg) translateY(12), orbits at 0.4 opacity |
| done | Happy face, rays shown, check object |

State changes, object changes and captions swap at once. Success and done stay different by the object (done has the check mark).

### 6.5 Action objects (the object disc)

Disc: cream background, icon colour `--night`, ring `0 0 0 0.4em color-mix(in srgb, var(--cream) 18%, transparent)`, shadow `0 0.9em 2.2em rgba(0,0,0,0.45)`.

| Action | Object | File |
|---|---|---|
| read | open book | `objects/read.svg` |
| look | magnifier | `objects/look.svg` |
| browse | globe | `objects/browse.svg` |
| write | pencil | `objects/write.svg` |
| run | gears (dashed ring) | `objects/run.svg` |
| check | checklist | `objects/check.svg` |
| delegate | small spark with eyes | `objects/delegate.svg` |
| plan | folded map | `objects/plan.svg` |
| ask_human | raised hand | `objects/ask_human.svg` |
| tool | toolbox | `objects/tool.svg` |

An action that is unknown or `null` in the `acts` state shows `tool`. The label under the disc is the engine `label` (public label); none when empty. It is hidden at caption level 0.

### 6.6 Transitions

| Change | Motion |
|---|---|
| First frame / restart | Avatar `arrive`: scale 0.3 -> 1, opacity 0 -> 1, 0.5 s cubic-bezier(.3, 1.5, .5, 1) |
| State change | Crossfade of the two state layers, 0.3 s ease-in-out; `--hue` and background 0.6 s ease |
| Object appears | Disc scale 0 -> 1, 0.45 s cubic-bezier(.3, 1.5, .5, 1) |
| Object changes | Old disc scale 1 -> 0, 0.2 s ease-in; then the new disc appears as above |
| Object goes | Disc scale 1 -> 0, 0.2 s ease-in |
| Same object, new label | Label crossfade 0.2 s |
| Pip turns on | Background and border 0.4 s ease |

Minimum time on screen (wall clock, so 16x and "fit" replays stay readable): a displayed state stays at least 0.6 s; success, setback, waits and done stay at least 1.2 s. When a hold ends, the renderer shows the newest snapshot. If a success, setback, waits or done was seen during the hold and was not shown, it shows that one first (newest of them), then the newest snapshot.

## 7. Captions (NAR-1, NAR-2, NAR-3, NAR-7)

- One caption element on the stage. It shows `snapshot.caption` or nothing. Never two captions, also not during a transition (old out, then new in).
- Level comes from URL `level`, else `config.captionLevel`, default 1. The engine makes the text for levels 1 and 2 (template text, or said text at level 2). The renderer only displays it.

| Level | Caption | Label under disc | `.by` name |
|---|---|---|---|
| 0 | hidden (`visibility: hidden`, the vertical caption area keeps its height) | hidden | hidden |
| 1 | engine text; `kind: 'template'` style | shown | shown when needed (8) |
| 2 | engine text; `kind: 'said'` uses `.said` style, `kind: 'template'` uses the template style | shown | shown when needed |

- Text is inserted as text, never as HTML.
- Transition: old caption opacity 1 -> 0, 0.15 s ease-in; new caption `rise` (opacity 0 -> 1, translateY 1cqh -> 0), 0.4 s ease-out. A new caption key is `agent + text`; the same key does not restart the motion.
- Minimum caption time: 1.5 s wall clock. A newer caption waits; when the hold ends, the newest waiting caption shows and older waiting captions are dropped, with the same priority rule as 6.6 (a success, setback, waits or done caption is not dropped).
- Vertical: centred, `text-wrap: balance`, top-aligned in an area of min 17 cqh. Wide: left-aligned, vertically centred in the right column.

## 8. More than one agent in M0 (no constellation)

The constellation (lines, light, several chispas, focus ring) is M3 and is not built now. In M0:

- The stage shows one chispa: `snapshot.lead`. If `lead` is missing, use the first agent in the snapshot. If there are no agents, see section 13.
- The name above the chispa is the display name of the lead (`config` agent display names, else the public role name).
- Helper count: when `helperCount > 0`, show at the bottom-left of the chispa area: `min(helperCount, 3)` small four-point stars (mockup `.more i` clip-path, colour `--amber`) then "+1 helper" or "+N helpers". At level 0 only the stars and "+N" show (no word).
- When `snapshot.caption.agent` is not the lead (a helper is in focus):
  - The caption shows the helper display name above it in `.by` style (2.3 cqh, dust).
  - The first star of the count twinkles: scale 1 -> 1.4 -> 1, 1.2 s ease-in-out, infinite (still at scale 1.4 in reduced motion). This is the shape signal that a helper does the work.
  - If the lead state is `idle`, the chispa shows `acts` with the `delegate` object instead, so the picture does not sleep while a helper works. All other lead states show as they are.
- `data-mood` copies the displayed chispa state.
- A session with any number of agents, agents that start late, or helpers with no `start` event must not cause an error. The count is the only sign of them.

## 9. Replay controls and record view

### 9.1 Control bar (creator only)

Shown when not in the record view. A pill fixed at the bottom centre of the viewport, over the stage, background `--night-2` at 92 % opacity, border 1px `--line`, Figtree 0.9rem, chips as the mockup `.chips button` (pressed = cream fill). Controls use `rem` sizes, not stage units.

```
( Pause )  ( Restart )  | 1x | 4x | 16x | Fit [ 60 ] s |  | Phone | Wide | Auto |  | No text | Short | Words |  ( Record view )
  0:42 / 1:50                                        2 lines skipped
```

- Play/Pause (one button, the word changes), Restart, speed chips 1x / 4x / 16x / Fit, with a number field for N (seconds, 10 to 3600, default 60). Choosing Fit uses N. Changing N while Fit is on reschedules from the current session time.
- Layout chips and caption level chips (same as the URL parameters).
- Status line: wall position / wall length of the replay, and notes (skipped lines, colour override ignored, skin fallback). No file name, no session name, no raw text.
- Record view button.
- The bar hides after 3 s with no pointer move, tap or key, and shows again on any of them (fade 0.2 s). The stage size and position do not change when the bar shows or hides, so what the creator sees is what records.
- At the end of the replay the Play button reads "Play again".

### 9.2 Record view

- Entered by `?rec=1`, by the Record view button, or the key `H`.
- Hides the control bar completely (not rendered, not only transparent) and hides the cursor after 2 s with no move.
- Inside the record view: a single tap or `Space` plays or pauses; a double tap or `Escape` leaves the record view (not when it was entered by `?rec=1` and the URL also has `lock=1`).
- With `?rec=1` the replay holds the first frame (goal, chispa arriving, empty caption) and waits for a tap or `Space`, so the creator can start the phone recorder first. `delay=<s>` (0 to 30) starts the replay by itself after s seconds instead. Nothing on the stage counts down.
- Without `rec=1` the replay starts by itself after the skin and session load.

### 9.3 Keys

| Key | Action |
|---|---|
| Space | Play / pause |
| Home | Restart |
| 1 / 2 / 3 | 1x / 4x / 16x |
| F | Fit to N seconds |
| H | Toggle record view |
| Escape | Leave record view |

## 10. URL parameters

All are optional. An invalid value is ignored (default used) and named in the control bar note in plain words.

| Parameter | Values | Default | Effect |
|---|---|---|---|
| `session` | `^[a-z0-9_-]{1,64}$` | `config.session` | Session to replay. The server resolves the name; the renderer never sends a path |
| `speed` | `1`, `4`, `16` | `1` | Replay speed |
| `fit` | integer 10 to 3600 | none | Fit the replay into N seconds; wins over `speed` |
| `layout` | `vertical`, `wide`, `auto` | `auto` | Section 3 |
| `level` | `0`, `1`, `2` | `config.captionLevel` | Caption level |
| `rec` | `1` | off | Record view |
| `lock` | `1` | off | With `rec=1`: Escape and double tap do not leave the record view |
| `delay` | 0 to 30 | none | With `rec=1`: start after s seconds |
| `motion` | `0` | full | Force the reduced-motion poses (deterministic screenshots) |
| `preview` | a state name | none | Preview mode (10.1) |
| `action` | an action name | `read` | With `preview=acts`. `action` alone implies `preview=acts` |
| `helpers` | 0 to 9 | 0 | Preview only: helper count |
| `focus` | `helper` | lead | Preview only: caption belongs to a helper named "Writer" |

### 10.1 Preview mode

`?preview=<state>[&action=<a>]` shows one frozen frame with no session and no replay. State loops (breath, orbits) keep running unless `motion=0`. The control bar shows only layout, level and Record view.

Fixed preview content (from the mockup; no free text from the URL is displayed):

| Item | Value |
|---|---|
| Goal | `config.goal`, else "make a birthday website for Ana" |
| Progress | 2 done of 5 ("Step 3 of 5"); `done` state: 5 of 5 |
| Agent name | "Builder" |
| Labels | read "Family notes", look "Photos", write "Invitation", others none |
| Level 1 captions | as 6.3; acts uses the section 7 templates of the requirements |
| Level 2 said text | read "I read the notes from the family of Ana.", look "I look for the photos that we have.", browse "I look for ideas for a birthday page.", write "I write the invitation text.", run "I put the page together.", check "I make sure that each link opens.", delegate "I ask a helper to do this part.", plan "First the plan: five steps.", ask_human "Waits for a person" (template), tool "I use a tool for the colours.", speaks "The page will be warm and simple." |

QA screenshot URLs: `?preview=<each of 8 states>&rec=1&layout=vertical` at 1080 x 1920; `?preview=acts&action=<each of 10>&rec=1&layout=vertical`; `?preview=acts&action=browse&rec=1&layout=wide`, `?preview=waits&rec=1&layout=wide`, `?preview=done&rec=1&layout=wide` at 1920 x 1080; plus `?preview=acts&action=write&helpers=2&focus=helper&rec=1` for the M0 team rule.

## 11. Goal and progress (NAR-5, NAR-6)

- Goal: `snapshot.goal`, else `config.goal`. Shown as "Goal: " (dust) + text (cream). No goal: the goal line is not shown; the progress row stays.
- Progress, `snapshot.progress = {done, total}` with total >= 1:
  - total <= 12: one pip for each step; pips `0 .. done-1` are filled cream, the others are a dust outline (filled vs outline is a shape signal, not only colour).
  - total > 12: one bar, outline dust, filled cream to `done / total`.
  - Text: "Step N of M", N = min(done + 1, total), M = total. When `ended` or done >= total: all pips filled and "Step M of M".
- No plan (`progress = null`): the progress row shows the elapsed session time in place of the pips, same style as "Step N of M": "Time: 45 s", "Time: 12 min", "Time: 1 h 05 min". At the end: "Done in 1 h 05 min". This is session time from `replay.sessionTimeAt`, not wall time, so a 2-hour session fitted into 60 s shows its real length. The text updates at most once per second.

## 12. Fonts and no network

- Bricolage Grotesque (captions, brand) and Figtree (everything else), from `@fontsource-variable/bricolage-grotesque` and `@fontsource-variable/figtree` (SIL OFL 1.1). Copy the `latin` and `latin-ext` woff2 files at build time to the renderer's static folder (for example `src/renderer/fonts/`). Use the file with the `wght` axis; for Bricolage also the `opsz` axis if the package has it.
- `@font-face` with `font-display: block` (local files, so the block is short and no fallback font flashes in a recording). Fallback stacks as the mockup.
- Remove the Google Fonts link of the mockup. The renderer page has a CSP meta tag: `default-src 'self'; connect-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; font-src 'self'`. Any outside request then fails visibly in QA.
- Record the font sources and licences in `docs/ASSETS.md` (task for the ui-builder).

## 13. Empty and error states

The stage never shows a raw line, a file name, a session name, a path or an error code. Details go to the control bar (not in the record view) and to the browser console.

| Case | Stage | Control bar |
|---|---|---|
| Loading (skin + session) | `--night` only, no spinner | "Loading…" |
| Session not found | Idle chispa (name hidden), caption "No work to show yet" (level 0: no caption), goal if the config has one, no progress row | "This session was not found." |
| Zero valid events | Same as "not found" | "This session has no events." |
| Some invalid lines | Normal replay; invalid lines are skipped | "N lines skipped" |
| All lines invalid | Same as "zero valid events" | "N lines skipped. Nothing to show." |
| Unknown state from the engine | Shows `idle` | none |
| Unknown or null action in `acts` | Shows `tool` | none |
| No agents but events exist | Idle chispa, no name | none |
| Skin load fails, fallback works | Standard look | "The chosen look could not load. The standard look shows." |
| Abstract skin fails | `--night`, one centred line "The picture could not load" (Figtree 2.5cqh, dust) | "The look files could not load." |
| End of replay | Holds the last frame: `done` state, caption "The work is done", all pips filled or "Done in …". No overlay, no button on the stage. Loops continue (breath) | Play button reads "Play again" |
| Session ends without `end` event | Holds the last frame as it is | Play again |

Nothing in this list may throw; a failed snapshot for one frame keeps the previous frame.

## 14. Non-goals (M0)

- Constellation: several chispas, lines, light on a line, focus ring, "record of work" picture (M3, CON-3, CON-5, CON-8).
- Live mode, WebSocket reconnect, QR pairing (M1, M2).
- Transparent background for OBS (REN-5), MP4 export and highlight cut (REC-4, REC-5).
- A scrub bar or a seek to a time. Only play, pause and restart.
- Changing caption templates or language (CUS-5); the engine owns the text.
- More skins, a skin editor, or skins loaded from outside the repo's `skins/` folder.
- Light theme. The stage is one dark world.
- Sound.
- Any developer data on screen (counts of lines, tokens, cost, times of single events).
