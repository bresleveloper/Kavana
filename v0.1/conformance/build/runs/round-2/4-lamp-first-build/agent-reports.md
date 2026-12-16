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
app/web/src/library/Navbar.vue
app/web/src/library/Footer.vue
app/web/src/library/Heading.vue
app/web/src/library/TextBlock.vue
app/web/src/library/Button.vue

The report is written to `<project>/.kavana/reports/site.md`.

The site unit is built as a fresh build: all eight clause keys (theme, layout, routes and the five ready-made webparts) have their regions. No human, intent and agent lines contradict each other, and no decision or contradiction was needed. The `runFunction` and `isPicture` calls follow the guide's description, since I did not open the template files.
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

The page `page:Room` is built as `pages/Room.vue`. It places the heading, the lamp (`LightsLamp`, from `@/webparts/Lights/Lamp.vue`), the caption, and the remote, in that order, with the lamp passed to the remote through the `lamp` template ref. The clause `composition` is the only clause, and its regions are tagged in the script and in the template. I did not run the build.

The report is at `<project>/.kavana/reports/page.Room.md`.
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

I built `page:Help` as `pages/Help.vue` under `app/web/src/`, with the single `composition` clause. The root is the one-column div from the guide. The three webparts are placed in the brief's order: `DesignBadge` (from `@/webparts/Design/Badge.vue`), `TextBlock` and `Button` (from `@/library/`). The report is at `<project>/.kavana/reports/page.Help.md`.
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
app/web/src/webparts/Remote.vue (under `<project>/`)
DECISION webpart:Remote/when:controls.dim: The slider starts in the middle, at 50.

The report is at `<project>/.kavana/reports/webpart.Remote.md`.

The webpart imports the library contract from `@/contracts/Lights/Switch`. Its clause regions cover `signature`, `composition`, `webpart:1`, and the three `when` clauses. The buttons are side by side, and the slider sits under them at the width of both buttons together. The buttons use a minimum width so the row is wider than the slider's default intrinsic width. I did not run the build.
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
The Switch contract is built and the report is written.

FILES
app/web/src/contracts/Lights/Switch.ts

Written to `<project>/app/web/src/contracts/Lights/Switch.ts`, with the four clauses (`about`, `signal:turnOn`, `signal:turnOff`, `signal:dim`) tagged as the brief lists them. The `SwitchSignals` list is in the order turnOn, turnOff, dim.

Report: `<project>/.kavana/reports/interface.Lights.Switch.md`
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

The unit is built. The brief's human and intent lines agree, and no agent line contradicts the lines above it, so there is no PROBLEM, CONTRADICTION or decision to report.

The report is at `<project>/.kavana/reports/webpart.Lights.Lamp.md`.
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

The unit is built. `webpart:Lights.Caption` takes a `label` text prop under the `signature` clause and places `Design.Badge` with that label under the `composition` clause. The report is at `<project>/.kavana/reports/webpart.Lights.Caption.md`.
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

The unit `webpart:Design.Badge` is built as one Vue file. It takes a `label: string` prop and shows it as a single non-wrapping line in the primary color, inside a rounded pill. All three clause keys (`signature`, `composition`, `webpart:1`) have tagged regions. The report is written to `/.kavana/reports/webpart.Design.Badge.md` in the site folder.
```

## kavana:kavana-checker — Check code against source

**It was given:**

```
sheet: <project>/.kavana/check/sheet-1.md
```

**It answered:**

```
passed
```
