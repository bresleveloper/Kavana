# What each agent was given, and what it answered

## kavana:kavana-reviewer — Review Kavana project

**It was given:**

```
request: <project>/.kavana/review-request.md
answer: <project>/.kavana/review-answer.json
```

**It answered:**

```
done
```

## kavana:kavana-builder-2 — Build site unit

**It was given:**

```
brief: <project>/.kavana/briefs/site.md
guide: <plugin>/skills/kavana/reference/stacks/vue-python.md
project: <project>
report: <project>/.kavana/reports/site.md
```

**It answered:**

```
FILES
app/web/src/theme.css
app/web/src/router.ts
app/web/src/layout/AppLayout.vue
app/web/src/library/Button.vue
app/web/src/library/Footer.vue
app/web/src/library/Heading.vue
app/web/src/library/Hero.vue
app/web/src/library/Navbar.vue
app/web/src/library/TextBlock.vue

NOTE The ready-made webparts have no human, intent and agent lines, so their choices (narrow Navbar wraps its links, Button texts "Working…" and "Failed, try again") cannot be written as decisions.

The report is at `<project>/.kavana/reports/site.md`. All nine clause keys of the site have a tagged region. No problem and no contradiction was found, and no build command was run.
```

## kavana:kavana-builder-1 — Build page Home

**It was given:**

```
brief: <project>/.kavana/briefs/page.Home.md
guide: <plugin>/skills/kavana/reference/stacks/vue-python.md
project: <project>
report: <project>/.kavana/reports/page.Home.md
```

**It answered:**

```
FILES
app/web/src/pages/Home.vue

The page is written in Vue with the `composition` region tagged, and the report is at `<project>/.kavana/reports/page.Home.md`.

The page places `Hero` from `@/library/Hero.vue` with the title and subtitle as plain attributes, then `Banana` with `ref="banana"`, then `Arrows` with `:controls="banana"`. The ref is made with `useTemplateRef`, as the guide requires for the wiring.
```

## kavana:kavana-builder-1 — Build page About

**It was given:**

```
brief: <project>/.kavana/briefs/page.About.md
guide: <plugin>/skills/kavana/reference/stacks/vue-python.md
project: <project>
report: <project>/.kavana/reports/page.About.md
```

**It answered:**

```
FILES
app/web/src/pages/About.vue

I built the About page as a single composition region, following the guide's page pattern. It places Heading, TextBlock and Button in that order, inside the standard one-column root. The Button passes `target="Home"` as a plain attribute, since pages are passed by name. The report is at `<project>/.kavana/reports/page.About.md`.
```

## kavana:kavana-builder-1 — Build interface ArrowControl

**It was given:**

```
brief: <project>/.kavana/briefs/interface.ArrowControl.md
guide: <plugin>/skills/kavana/reference/stacks/vue-python.md
project: <project>
report: <project>/.kavana/reports/interface.ArrowControl.md
```

**It answered:**

```
FILES
app/web/src/contracts/ArrowControl.ts

The contract `interface:ArrowControl` is built in `app/web/src/contracts/ArrowControl.ts`. It has the four tagged signal regions and the `about` region, plus the `ArrowControlSignals` list. The report is at `<project>/.kavana/reports/interface.ArrowControl.md`.
```

## kavana:kavana-builder-3 — Build webpart Banana

**It was given:**

```
brief: <project>/.kavana/briefs/webpart.Banana.md
guide: <plugin>/skills/kavana/reference/stacks/vue-python.md
project: <project>
report: <project>/.kavana/reports/webpart.Banana.md
```

**It answered:**

```
I built `webpart:Banana` and wrote the report. Nothing was built or run, as the guide says.

The component is `app/web/src/webparts/Banana.vue` under the project folder. It follows the guide's rules for a webpart that implements an interface, and the code is tagged with the seven clause keys from the brief.

- **Banana and stage:** a smiling banana, drawn as an SVG, about a third as tall as the stage. It stands on a round stage and sways in a three-second loop. It uses only the theme colors.
- **Jump:** a hold of 0 to 1000 ms scales the jump from a small hop to almost the top of the stage.
- **Duck:** the banana squashes to half its height, then pops back.
- **Steps:** a left or right press moves it one dance step, and it stops at the stage edge.

I reported one decision: a hold of one second or more makes the full jump.

The report is `.kavana/reports/webpart.Banana.md`:

```
FILES
app/web/src/webparts/Banana.vue
DECISION webpart:Banana/on:pressUp: A hold of one second or more makes the full jump; shorter holds scale up from a hop.
```
```

## kavana:kavana-builder-2 — Build webpart Arrows

**It was given:**

```
brief: <project>/.kavana/briefs/webpart.Arrows.md
guide: <plugin>/skills/kavana/reference/stacks/vue-python.md
project: <project>
report: <project>/.kavana/reports/webpart.Arrows.md
```

**It answered:**

```
FILES
app/web/src/webparts/Arrows.vue

NOTE The guide does not say how a var named in a webpart's composition is written; the name is given as ref="pad" on the root of the webpart.

The report is written to `<project>/.kavana/reports/webpart.Arrows.md`.

I built `webpart:Arrows` as a Vue file at `app/web/src/webparts/Arrows.vue`. It has the seven clause regions in the brief's clause keys, and no region is missing or extra.

The four arrow buttons sit in the keyboard layout, with Up above Down and Left and Right beside it. A press starts on pointer-down or on the first key-down (auto-repeat is ignored). It ends on the matching pointer-up or key-up, and the held time in milliseconds goes to `controls.pressUp`, `pressDown`, `pressLeft` or `pressRight`. Nothing was run, as the brief requires.
```

## kavana:kavana-builder-2 — Rebuild site unit

**It was given:**

```
brief: <project>/.kavana/briefs/site.md
guide: <plugin>/skills/kavana/reference/stacks/vue-python.md
project: <project>
report: <project>/.kavana/reports/site.md
```

**It answered:**

```
FILES
app/web/src/theme.css

The brief was a sent-back attempt. Its only listed fix was the stray `</content>` line outside every clause at line 21 of `app/web/src/theme.css`, so I removed that line and changed nothing else. The theme values already match the brief. The report is at `<project>/.kavana/reports/site.md`.
```

## kavana:kavana-checker — Check code against descriptions

**It was given:**

```
sheet: <project>/.kavana/check/sheet-1.md
```

**It answered:**

```
passed
```
