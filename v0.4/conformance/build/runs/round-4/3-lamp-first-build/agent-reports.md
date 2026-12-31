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
<project>/app/web/src/theme.css
<project>/app/web/src/router.ts
<project>/app/web/src/layout/AppLayout.vue
<project>/app/web/src/library/Button.vue
<project>/app/web/src/library/Footer.vue
<project>/app/web/src/library/Heading.vue
<project>/app/web/src/library/Navbar.vue
<project>/app/web/src/library/TextBlock.vue

NOTE The ready-made webparts have no human, intent or agent lines, so no decision could be recorded for them. The Button's failure words, "Failed, try again", are my own choice.

The report is at <project>/.kavana/reports/site.md.

The site unit is built. I wrote the theme, the routes, the layout and the five ready-made webparts (Button, Footer, Heading, Navbar, TextBlock), each with its clause tags. The human, intent and agent lines do not contradict each other, and no agent line yields. I did not run any command.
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

The page is built in Vue, with the composition in the order of the brief: the heading, the lamp (`LightsLamp`, from `@/webparts/Lights/Lamp.vue`, with `ref="lamp"`), the caption (`LightsCaption`, from `@/webparts/Lights/Caption.vue`), then the remote bound to the lamp. The file is tagged `page:Room` with the single clause `composition`.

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
The Help page is built at `pages/Help.vue`, and the report is written.

FILES
app/web/src/pages/Help.vue

The page holds the three webparts in the brief's order inside the one-column root, tagged with the `composition` clause. The badge is imported from `@/webparts/Design/Badge.vue` and placed as `<DesignBadge>`, following the library naming rule. The ready-made TextBlock and Button are imported from `@/library/`. The Button's `target` is passed as the plain attribute `target="Room"`, the page's name.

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
DECISION webpart:Remote/when:controls.dim: The slider starts at the middle, 50.

I built `webpart:Remote` as `app/web/src/webparts/Remote.vue` and wrote the report to `.kavana/reports/webpart.Remote.md` under the project. I did not run any command.

The three lines of each description agree with each other, and the agent lines contradict nothing, so there is no `PROBLEM` or `CONTRADICTION` line. The slider sits under the two buttons, and its width is held to the width of the button row. The `Lights.Switch` import is `@/contracts/Lights/Switch`, which is the library path in the guide.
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

I built the `interface:Lights.Switch` contract as the guide describes it. The file has the unit tag, four clause regions (`about`, `signal:turnOn`, `signal:turnOff`, `signal:dim`), the `Switch` interface, and the `SwitchSignals` list in declared order. The brief had no human, intent or agent lines, so there were no decisions or contradictions to report.

Report written to: <project>/.kavana/reports/interface.Lights.Switch.md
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
NOTE The guide's Lamp example uses opacity 0.15 + level / 118, which is not dark at level 0. This unit uses level / 100 so that 0 is dark, as the brief's intent says.

The unit is built. I wrote `app/web/src/webparts/Lights/Lamp.vue` with the clauses signature, composition, webpart:1, on:turnOn, on:turnOff and on:dim. I left out the `on:turnOff+turnOn` blink from the guide example, because the brief has no such clause. The report is at `<project>/.kavana/reports/webpart.Lights.Lamp.md`.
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

I built `webpart:Lights.Caption` as a single file at `<project>/app/web/src/webparts/Lights/Caption.vue`. It takes `label: string` in the `signature` region and places `<DesignBadge :label="label" />` in the `composition` region, importing it from `@/webparts/Design/Badge.vue`. The report is at `<project>/.kavana/reports/webpart.Lights.Caption.md`.

I did not open the `.kav` source, as instructed, so the build relies on the brief's composition line. The `Design.Badge` unit is assumed to exist at `webparts/Design/Badge.vue`, as the guide's library rules give it.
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

I built `webpart:Design.Badge` as a single Vue file at `<project>/app/web/src/webparts/Design/Badge.vue`. It takes the `label` text prop and shows it as one non-wrapping line in the primary color, inside a rounded border. The `signature`, `composition` and `webpart:1` clauses are tagged, and no new decisions were needed.

The report is at `<project>/.kavana/reports/webpart.Design.Badge.md`.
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
