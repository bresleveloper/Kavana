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
FILES
app/web/src/theme.css
app/web/src/router.ts
app/web/src/layout/AppLayout.vue
app/web/src/library/Button.vue
app/web/src/library/Footer.vue
app/web/src/library/Heading.vue
app/web/src/library/Navbar.vue
app/web/src/library/TextBlock.vue

The site unit is built, and all eight files are under `<project>/app/web/src/`. The report is at `<project>/.kavana/reports/site.md`.

I did not record any decisions. Only descriptions with an intent line take decisions, and the ready-made webparts have none. The mood's agent line matches its human and intent lines, so there was no contradiction to report.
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

The page `page:Room` is built as `app/web/src/pages/Room.vue`, with its single clause `composition` tagged in both the script and the template. The report is written to `<project>/.kavana/reports/page.Room.md`.

The page places four webparts in order: the `Heading` ready-made webpart (`One lamp`, level 1), `LightsLamp` (ref `lamp`, imported from `@/webparts/Lights/Lamp.vue`), `LightsCaption` (label "The lamp on the table", from `@/webparts/Lights/Caption.vue`), and `Remote` with `:controls="lamp"`. I did not build the library units themselves.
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

I wrote `page:Help` as `<project>/app/web/src/pages/Help.vue`, with its single `composition` region holding the three webparts in the brief's order inside the one-column root. The report is at `<project>/.kavana/reports/page.Help.md`.

The brief has no human, intent or agent lines, so there were no decisions or conflicts to report. I did not open the Kavana source or any other unit's files, and I did not run any command.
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
FILES
app/web/src/webparts/Remote.vue
NOTE The guide's Remote example puts the slider in the same row as the buttons, but the brief says the slider is under them. The brief was followed.

I built `webpart:Remote` in `app/web/src/webparts/Remote.vue` and wrote the report to `<project>/.kavana/reports/webpart.Remote.md`.

The three lines of each description agreed with each other, so there was no PROBLEM and no CONTRADICTION. The file has all six clause keys, each in its own region. The slider's value is held under `webpart:1`, because the template and the `dim` clause both use it.
```

## kavana:kavana-builder-1 — Build interface Switch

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

I built the `Lights.Switch` contract as a single file at `<project>/app/web/src/contracts/Lights/Switch.ts`. It holds the `Switch` interface with `turnOn()`, `turnOff()` and `dim(level: number)`, each in its own tagged region, plus the `SwitchSignals` list in the declared order. The `about` region carries the sentence of the interface. The report is at `<project>/.kavana/reports/interface.Lights.Switch.md`.
```

## kavana:kavana-builder-2 — Build webpart Lamp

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
DECISION webpart:Lights.Lamp/webpart:1: When dark, the round body stays visible as a dark disc with a thin primary outline.

The unit is built and the report is written to `<project>/.kavana/reports/webpart.Lights.Lamp.md`. No human and intent lines contradict each other, and no agent line contradicts the lines above it.
```

## kavana:kavana-builder-1 — Build webpart Caption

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
app/web/src/webparts/Lights/Caption.vue

NOTE The brief gives no human, intent or agent lines for the clauses signature and composition, so the build follows the composition list only.

The report is at <project>/.kavana/reports/webpart.Lights.Caption.md.

The unit file is at <project>/app/web/src/webparts/Lights/Caption.vue. It takes `label: string` and places `<DesignBadge :label="label" />`, which imports `@/webparts/Design/Badge.vue`. That file belongs to another unit, and I did not open it.
```

## kavana:kavana-builder-1 — Build webpart Badge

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

Built `webpart:Design.Badge` as a Vue file in `app/web/src/webparts/Design/Badge.vue`. It takes one `label: string` prop and shows it in a non-wrapping, rounded-full pill on the primary color, with dark text. The clause regions are `signature`, `composition` and `webpart:1`. No decisions were needed and no problems were found.

Report written to `<project>/.kavana/reports/webpart.Design.Badge.md`.
```

## kavana:kavana-checker — Check built code

**It was given:**

```
sheet: <project>/.kavana/check/sheet-1.md
```

**It answered:**

```
passed
```
