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

All eight files are written under `<project>/`, and the report is at `.kavana/reports/site.md`. I found no contradiction between the human and intent lines, and no agent line contradicts them, so there is no PROBLEM, CONTRADICTION or DECISION line. I did not read the template files under `app/web/src/kavana/`; the calls to `runFunction` and `isPicture` follow the signatures given in the guide.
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

I built the `page:Room` unit at `<project>/app/web/src/pages/Room.vue`, following the composition order in the brief. The report is at `<project>/.kavana/reports/page.Room.md`.

The page places the heading, the lamp (`LightsLamp`, bound as `lamp`), the caption and the remote, with `Remote` wired to `lamp`. No decisions were needed and nothing was flagged.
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

The page `page:Help` is built in `app/web/src/pages/Help.vue`, with the three webparts of the composition in their order and the spacing of a page. The report is written to `<project>/.kavana/reports/page.Help.md`.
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

I built `webpart:Remote` as `<project>/app/web/src/webparts/Remote.vue`, and the report is at `<project>/.kavana/reports/webpart.Remote.md`.

- The file has all six clause keys from the brief, each tagged once: `signature`, `composition`, `webpart:1`, `when:controls.turnOn`, `when:controls.turnOff` and `when:controls.dim`.
- `controls` is typed `Switch | null`, with `Switch` imported from `@/contracts/Lights/Switch`.
- The On and Off buttons fire on click, which matches "a press counts when the button is let go". The slider fires on input, so it sends while dragged.
- The buttons sit side by side in a two-column grid, and the slider spans both columns below them, as the agent line and the intent line ask.
- Colors use only the declared names (`bg-primary`, `text-background`, `accent-primary`), and the shape uses `rounded-site`.
- I wrote no decisions, no contradictions and no problems. I did not build or run the project.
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

I wrote the contract `interface:Lights.Switch` as `<project>/app/web/src/contracts/Lights/Switch.ts`. It holds the `Switch` interface with `turnOn`, `turnOff` and `dim(level: number)`, the `about` comment, and the `SwitchSignals` list, all tagged with the clause keys from the brief. The report is at `<project>/.kavana/reports/interface.Lights.Switch.md`. No decisions or problems came up.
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

The lamp is built as `webparts/Lights/Lamp.vue`, implementing the imported `Lights.Switch` contract. It starts dark, and the glow is a soft box-shadow ring in the primary color. Its opacity follows the level, so turnOn sets 100, turnOff sets 0, and dim sets the clamped value, with a 0.25 s transition for smooth changes. I made no decisions and found no contradictions. The report is at `<project>/.kavana/reports/webpart.Lights.Lamp.md`.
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

NOTE The brief's Builds line names Design.Badge, while the unit is webpart:Lights.Caption. The file places Design.Badge as its only element, with label bound to the label prop.

The unit is built as `app/web/src/webparts/Lights/Caption.vue`. It has the `signature` region (`label: string` prop) and the `composition` region (a centered div holding `<DesignBadge :label="label" />`, imported from `@/webparts/Design/Badge.vue`). No decisions were needed, and no agent line contradicts the lines above it.

The report is at `<project>/.kavana/reports/webpart.Lights.Caption.md`.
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

NOTE The brief does not name the prop that carries the text. The file takes it as `text`, the name the human line suggests.

I built the library webpart `webpart:Design.Badge` as one file, `app/web/src/webparts/Design/Badge.vue`. It has the three clause regions `signature`, `composition` and `webpart:1`. The label uses the primary color, the theme radius, and `whitespace-nowrap` so it never wraps. The report is at `<project>/.kavana/reports/webpart.Design.Badge.md`.
```

## kavana:kavana-builder-1 — Rebuild webpart Badge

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

I fixed the one item the sent-back section lists. The prop was named `text`, but the brief's Takes section declares `label: text`. The `signature` region now takes `label: string`, and the `webpart:1` span shows `{{ label }}`. Nothing else in the file changed, and the `composition` and `webpart:1` tags are intact.

The report is at `<project>/.kavana/reports/webpart.Design.Badge.md`.
```
