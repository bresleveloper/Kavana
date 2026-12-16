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

## kavana:kavana-builder-1 — Build site unit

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
(none)
PROBLEM   library:Button declares the prop `onClick: function?`, and the guide's value table has no row for the type `function`, so it gives no way to build that prop. I did not guess a type and did not build any part of the site unit.

The report is at <project>/.kavana/reports/site.md.
```

## kavana:kavana-builder-1 — Build Home page

**It was given:**

```
brief: <project>/.kavana/briefs/page.Home.md
guide: <plugin>/skills/kavana/reference/stacks/vue-python.md
project: <project>
report: <project>/.kavana/reports/page.Home.md
```

**It answered:**

```
FILES     <project>/app/web/src/pages/Home.vue
FILES     <project>/.kavana/reports/page.Home.md

I wrote `pages/Home.vue` for the `page:Home` unit, with its one clause `composition` tagged. It imports Hero, Banana and Arrows by their `@/` paths, places them in order, and wires `Arrows.controls` to the `banana` template ref. I did not run npm, and I did not open any other unit's files.
```

## kavana:kavana-builder-1 — Build About page

**It was given:**

```
brief: <project>/.kavana/briefs/page.About.md
guide: <plugin>/skills/kavana/reference/stacks/vue-python.md
project: <project>
report: <project>/.kavana/reports/page.About.md
```

**It answered:**

```
FILES     <project>/app/web/src/pages/About.vue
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
FILES     <project>/app/web/src/contracts/ArrowControl.ts

I wrote the `ArrowControl` contract to `app/web/src/contracts/ArrowControl.ts`, with the four signals typed `number` for `duration` and the `ArrowControlSignals` list in declared order. The report is at `<project>/.kavana/reports/interface.ArrowControl.md`.
```

## kavana:kavana-builder-3 — Build Banana webpart

**It was given:**

```
brief: <project>/.kavana/briefs/webpart.Banana.md
guide: <plugin>/skills/kavana/reference/stacks/vue-python.md
project: <project>
report: <project>/.kavana/reports/webpart.Banana.md
```

**It answered:**

```
FILES     app/web/src/webparts/Banana.vue

I wrote the unit and the report, but nothing has been built or type-checked, since I have no shell. The file is `<project>/app/web/src/webparts/Banana.vue`.

I made no decisions to report.
```

## kavana:kavana-builder-2 — Build Arrows webpart

**It was given:**

```
brief: <project>/.kavana/briefs/webpart.Arrows.md
guide: <plugin>/skills/kavana/reference/stacks/vue-python.md
project: <project>
report: <project>/.kavana/reports/webpart.Arrows.md
```

**It answered:**

```
FILES     <project>/app/web/src/webparts/Arrows.vue
DECISION  webpart:Arrows/custom:1: The arrow keys work anywhere on the page, not only while the pad has focus.
```
