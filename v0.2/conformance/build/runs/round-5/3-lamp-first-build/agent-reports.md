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

All eight files are written under `<project>/`, and the report is at `.../site/.kavana/reports/site.md`. The `site` unit covers the clauses theme, routes, layout, and the five ready-made webparts. I found no contradiction between the human and intent lines, and I took no decisions, so the report has only the `FILES` line.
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
I built the page `Room` in `app/web/src/pages/Room.vue` and wrote the report.

The page has the four webparts in the brief's order, under the one-column root. The `Lamp` is a template ref named `lamp`, and `Remote` takes it as `:controls`. Its `composition` region covers the template and the ref line.

The brief gives no decisions and no contradictions, so the report holds only the `FILES` line:

```
FILES
app/web/src/pages/Room.vue
```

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

The page `page:Help` is built at `app/web/src/pages/Help.vue` with its single `composition` region. The report is at `.kavana/reports/page.Help.md`.

I did not run the build, as the guide asks.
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
DECISION webpart:Remote/webpart:1: The slider starts at the middle, 50.

The unit is built. `webpart:Remote` is written to `app/web/src/webparts/Remote.vue`, with all six clause regions (`signature`, `composition`, `webpart:1`, and the three `when` clauses). The report is at `.kavana/reports/webpart.Remote.md`.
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

I wrote the `Lights.Switch` contract at `<project>/app/web/src/contracts/Lights/Switch.ts`. It has the four tagged clauses (`about`, `signal:turnOn`, `signal:turnOff`, `signal:dim`) and the `SwitchSignals` list in declared order. The report is at `<project>/.kavana/reports/interface.Lights.Switch.md`.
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
DECISION webpart:Lights.Lamp/on:dim: The strength rises in a straight line, from dark at 0 to full at 100.

I built `webpart:Lights.Lamp` as `app/web/src/webparts/Lights/Lamp.vue` and wrote the report to `.kavana/reports/webpart.Lights.Lamp.md`.

The file has a region for each of the six clause keys. The signals come from `@/contracts/Lights/Switch`, which another builder writes. The lamp starts dark, and each signal sets its level. The fade is a 0.25 s opacity transition and the glow is a box shadow in the primary color. I did not run any command.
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
app/web/src/webparts/Lights/Caption.vue

Built `webpart:Lights.Caption` as `app/web/src/webparts/Lights/Caption.vue`. It takes `label: string` under the `signature` clause and places `DesignBadge` with `:label="label"` under the `composition` clause. The report is at `<project>/.kavana/reports/webpart.Lights.Caption.md`.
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

The unit `webpart:Design.Badge` is built as one Vue file. It takes `label: string`, and renders it in a single non-wrapping pill in the primary color. The report is at `<project>/.kavana/reports/webpart.Design.Badge.md`.
```

## kavana:kavana-checker — Check generated code

**It was given:**

```
sheet: <project>/.kavana/check/sheet-1.md
```

**It answered:**

```
passed
```
