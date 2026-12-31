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

## kavana:kavana-builder-1 — Build site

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
app/web/src/library/Navbar.vue
app/web/src/library/TextBlock.vue

The report is at `<project>/.kavana/reports/site.md`. The site unit is built as written. No decisions, contradictions or problems came up. I did not run the build, as the guide asks.
```

## kavana:kavana-builder-1 — Build page Room

**It was given:**

```
brief: <project>/.kavana/briefs/page.Room.md
guide: <plugin>/skills/kavana/reference/stacks/vue-python.md
project: <project>
report: <project>/.kavana/reports/page.Room.md
```

**It answered:**

```
FILES
app/web/src/pages/Room.vue

I wrote the page `page:Room` to `app/web/src/pages/Room.vue` and the report to `.kavana/reports/page.Room.md`. The page has the single clause `composition`, and it places the four webparts in the brief's order: the ready-made Heading, `LightsLamp` with `ref="lamp"`, `LightsCaption` with its label, and `Remote` wired to `lamp`. The brief had no intent or agent lines, so there were no decisions or contradictions to report.
```

## kavana:kavana-builder-1 — Build page Help

**It was given:**

```
brief: <project>/.kavana/briefs/page.Help.md
guide: <plugin>/skills/kavana/reference/stacks/vue-python.md
project: <project>
report: <project>/.kavana/reports/page.Help.md
```

**It answered:**

```
FILES
app/web/src/pages/Help.vue

The page is built as `app/web/src/pages/Help.vue`, with its single `composition` region. It places the Design badge, the text block and the Back button in order, each passing its declared values as plain attributes. The report is written to `.kavana/reports/page.Help.md`.
```

## kavana:kavana-builder-2 — Build webpart Remote

**It was given:**

```
brief: <project>/.kavana/briefs/webpart.Remote.md
guide: <plugin>/skills/kavana/reference/stacks/vue-python.md
project: <project>
report: <project>/.kavana/reports/webpart.Remote.md
```

**It answered:**

```
I built `webpart:Remote` as a Vue file and wrote the report. No decisions, contradictions or problems came up.

FILES
app/web/src/webparts/Remote.vue

The file takes `controls: Switch | null` from `@/contracts/Lights/Switch`, since `Lights.Switch` is a library interface. Its six clauses are tagged: `signature`, `when:controls.turnOn`, `when:controls.turnOff`, `when:controls.dim` in `<script>`, and `composition` with `webpart:1` in `<template>`. The On and Off buttons send on click, and the slider sends on every input event, so it sends while dragged. The buttons use the same classes as the guide's example, and the slider accent uses the primary color.
```

## kavana:kavana-builder-1 — Build interface Lights.Switch

**It was given:**

```
brief: <project>/.kavana/briefs/interface.Lights.Switch.md
guide: <plugin>/skills/kavana/reference/stacks/vue-python.md
project: <project>
report: <project>/.kavana/reports/interface.Lights.Switch.md
```

**It answered:**

```
FILES
app/web/src/contracts/Lights/Switch.ts

I built the `interface:Lights.Switch` contract in `<project>/app/web/src/contracts/Lights/Switch.ts`, following the guide's library rules. It declares the `Switch` interface with `turnOn()`, `turnOff()` and `dim(level: number)`, and the `SwitchSignals` list in the same order. The four clause keys are each tagged, and the interface comment is tagged `about`.

The report is at `<project>/.kavana/reports/interface.Lights.Switch.md`. It has no decisions, contradictions, notes or problems.
```

## kavana:kavana-builder-2 — Build webpart Lights.Lamp

**It was given:**

```
brief: <project>/.kavana/briefs/webpart.Lights.Lamp.md
guide: <plugin>/skills/kavana/reference/stacks/vue-python.md
project: <project>
report: <project>/.kavana/reports/webpart.Lights.Lamp.md
```

**It answered:**

```
FILES
app/web/src/webparts/Lights/Lamp.vue
NOTE The guide's Lamp example maps level with opacity 0.15 + level / 118, which leaves 0 not dark. This unit uses level / 100 so that 0 is dark, as the brief's intent line says.

I built `webpart:Lights.Lamp` in `app/web/src/webparts/Lights/Lamp.vue`. It implements `Lights.Switch` with `turnOn`, `turnOff` and `dim`, and carries all six clause keys. I made no decisions, since the agent lines settled the open points. The report is written to `<project>/.kavana/reports/webpart.Lights.Lamp.md`.
```

## kavana:kavana-builder-1 — Build webpart Lights.Caption

**It was given:**

```
brief: <project>/.kavana/briefs/webpart.Lights.Caption.md
guide: <plugin>/skills/kavana/reference/stacks/vue-python.md
project: <project>
report: <project>/.kavana/reports/webpart.Lights.Caption.md
```

**It answered:**

```
FILES
<project>/app/web/src/webparts/Lights/Caption.vue

I built `webpart:Lights.Caption` as `webparts/Lights/Caption.vue`. It takes `label: string` in the `signature` region and places `DesignBadge` with `:label="label"` in the `composition` region. The report is written to the report path.
```

## kavana:kavana-builder-1 — Build webpart Design.Badge

**It was given:**

```
brief: <project>/.kavana/briefs/webpart.Design.Badge.md
guide: <plugin>/skills/kavana/reference/stacks/vue-python.md
project: <project>
report: <project>/.kavana/reports/webpart.Design.Badge.md
```

**It answered:**

```
FILES
app/web/src/webparts/Design/Badge.vue

The unit is built as one Vue file with the `signature`, `composition` and `webpart:1` regions tagged. The label is a `label` text prop, taken from the brief's Takes section. Styling is Tailwind: a pill-shaped span, one line that never wraps, in the primary color. I did not run the build.

The report is at `<project>/.kavana/reports/webpart.Design.Badge.md`.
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
