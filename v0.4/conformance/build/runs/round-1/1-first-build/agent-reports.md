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
NOTE The ready-made webparts carry no human, intent or agent lines, so they were built from their words without a check against lines.

The report is at `<project>/.kavana/reports/site.md`. The files are under `<project>/app/web/src/`.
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
FILES
app/web/src/pages/Home.vue

I built the page `page:Home` as `app/web/src/pages/Home.vue`. Its one clause, `composition`, holds the single-column root with the ready-made Hero, then the Banana webpart bound by the `banana` ref, then Arrows wired to `banana`. The report is written to `.kavana/reports/page.Home.md`. I did not run the build.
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
FILES
app/web/src/pages/About.vue

I built the About page as a Vue file in `app/web/src/pages/About.vue`. It places the three ready-made webparts in order (Heading, TextBlock, Button) inside the one-column root that the guide requires, tagged with the `composition` clause. The Button passes the page `Home` by name. I did not add any decisions or notes.

The report is at `<project>/.kavana/reports/page.About.md`.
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
FILES
app/web/src/contracts/ArrowControl.ts

I wrote the contract `interface:ArrowControl` to `app/web/src/contracts/ArrowControl.ts`. It has the four signals `pressUp`, `pressDown`, `pressLeft` and `pressRight`, each taking `duration: number`, and the list `ArrowControlSignals` in the declared order. Every clause key from the brief has its region. The report is at `<project>/.kavana/reports/interface.ArrowControl.md`.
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
I wrote the Banana webpart. I haven't built or run it, since builders run no commands.

The stage is a 288 px square with a round platform at the bottom. The banana is about a third as tall as the stage, drawn as one SVG with a smiling face, and it sways in a 3-second loop when idle. All seven clause keys have a region, tagged as the guide shows.

- **Jump:** `pressUp` lifts the banana from 24 px for a short press to 160 px at a one-second press, then it drops back after 300 ms.
- **Duck:** `pressDown` squashes it to half its height for 350 ms.
- **Steps:** `pressLeft` and `pressRight` move it 50 px, and it stops at ±100 px, the edge of the platform.

The report has no decisions, contradictions or problems.

Files are in `<project>`:
- `app/web/src/webparts/Banana.vue`
- `.kavana/reports/webpart.Banana.md`

FILES
app/web/src/webparts/Banana.vue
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
FILES
app/web/src/webparts/Arrows.vue

DECISION webpart:Arrows/webpart:1: Arrow keys work anywhere on the page, not only while a button has focus.
DECISION webpart:Arrows/when:controls.pressUp: Duration is in milliseconds, and the pointer leaving the button counts as let go.
DECISION webpart:Arrows/when:controls.pressDown: Duration is in milliseconds, and the pointer leaving the button counts as let go.
DECISION webpart:Arrows/when:controls.pressLeft: Duration is in milliseconds, and the pointer leaving the button counts as let go.
DECISION webpart:Arrows/when:controls.pressRight: Duration is in milliseconds, and the pointer leaving the button counts as let go.
NOTE The brief does not list the signals of ArrowControl; the code assumes each takes one duration as a number.

The report is written to `<project>/.kavana/reports/webpart.Arrows.md`. The webpart is in `<project>/app/web/src/webparts/Arrows.vue`. I did not run the build.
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
