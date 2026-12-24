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

## kavana:kavana-builder-2 — Build site

**It was given:**

```
brief: <project>/.kavana/briefs/site.md
guide: <plugin>/skills/kavana/reference/stacks/vue-python.md
project: <project>
report: <project>/.kavana/reports/site.md
```

**It answered:**

```
PROBLEM site/WebpartsCommon.Button: the Button must run its onClick function on the server, but the guide gives no form for a function value and no way for a webpart to reach a server function (no address, no method, no reply), so the unit cannot be built as its brief describes it. No file of this unit is written.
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

I built the page `page:Home` as `app/web/src/pages/Home.vue`. It places the ready-made Hero with its title and subtitle, then `Banana` (bound to the ref `banana`), then `Arrows` with `controls` wired to that ref. The report is at `<project>/.kavana/reports/page.Home.md`.

I made no decisions and reported no problems. I did not run the build, as the brief and guide require.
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

I built the `page:About` unit as a single `composition` region: a one-column root with the Heading, TextBlock and Button, in that order, imported from `@/library/`. The Heading and TextBlock text, the Button label, and `target="Home"` are passed as plain attributes. The report is at `<project>/.kavana/reports/page.About.md`.
```

## kavana:kavana-builder-1 — Build ArrowControl interface

**It was given:**

```
brief: <project>/.kavana/briefs/interface.ArrowControl.md
guide: <plugin>/skills/kavana/reference/stacks/vue-python.md
project: <project>
report: <project>/.kavana/reports/interface.ArrowControl.md
```

**It answered:**

```
I built the `interface:ArrowControl` contract and wrote the report.

FILES
app/web/src/contracts/ArrowControl.ts

The file declares the interface with its four signals, each `duration` typed as `number` (the brief's `ms`), and the list `ArrowControlSignals`. Every piece is tagged with its clause: `about`, `signal:pressUp`, `signal:pressDown`, `signal:pressLeft`, `signal:pressRight`. No decisions, problems or notes were needed.

Report: `<project>/.kavana/reports/interface.ArrowControl.md`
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
I built the Banana webpart and wrote the report. I did not run the build or the type check, because builders run no command.

The webpart imports `ArrowControl` and `ArrowControlSignals` from `@/contracts/ArrowControl`, which another builder writes.

I reported one decision: a press of one second or longer gives the highest jump.

```
FILES
app/web/src/webparts/Banana.vue
DECISION webpart:Banana/on:pressUp: A press of one second or longer gives the highest jump.
```

Files:
- `<project>/app/web/src/webparts/Banana.vue`
- `<project>/.kavana/reports/webpart.Banana.md`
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
DECISION webpart:Arrows/when:controls.pressUp: The duration is sent in milliseconds.
DECISION webpart:Arrows/when:controls.pressDown: The duration is sent in milliseconds.
DECISION webpart:Arrows/when:controls.pressLeft: The duration is sent in milliseconds.
DECISION webpart:Arrows/when:controls.pressRight: The duration is sent in milliseconds.

The unit is built at `<project>/app/web/src/webparts/Arrows.vue`, and the report is at `<project>/.kavana/reports/webpart.Arrows.md`.

The four decisions fix the unit of `duration` as milliseconds, because the brief does not say it and the contract is not visible to me. No agent line contradicts the lines above it, and no description had to be given anew.
```

## kavana:kavana-builder-2 — Build site (retry)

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
NOTE The guide does not say how a webpart calls a server function: the Button posts to /api/functions/<name>, with dots as slashes, and onClick is a text.
NOTE The ready-made webparts have no intent lines, so their choices are not decisions: an image value is a picture when it is a path or an address, else a description.

The report is written to `<project>/.kavana/reports/site.md`.

All nine files of the `site` unit are written under `<project>/app/web/src/`. I did not run any command. The mood's agent line is built as written and no new decision is reported for it, and no agent line contradicts the lines above it.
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
