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
<project>/app/web/src/theme.css
<project>/app/web/src/router.ts
<project>/app/web/src/layout/AppLayout.vue
<project>/app/web/src/library/Button.vue
<project>/app/web/src/library/Footer.vue
<project>/app/web/src/library/Heading.vue
<project>/app/web/src/library/Hero.vue
<project>/app/web/src/library/Navbar.vue
<project>/app/web/src/library/TextBlock.vue

The site unit is built: the theme, the routes, the layout and the nine ready-made webparts, all tagged with their clause keys. The report is at <project>/.kavana/reports/site.md.

I found no contradictions and made no new decisions, so the report has only the FILES list. I did not run the build.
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

The page is built as its brief describes: the Hero from the ready-made library, then the Banana webpart with a template ref `banana`, then the Arrows webpart wired to it through `:controls="banana"`. All code sits in the `composition` clause. The report is written to `<project>/.kavana/reports/page.Home.md`.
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

I built the About page as a single column with the three ready-made webparts in the order the brief gives: Heading, TextBlock, Button. The Button's target is passed as the page name `Home`. The code is tagged with the `composition` clause only, which is the only clause key in the brief. I made no decisions and found no problems.

The report is at `<project>/.kavana/reports/page.About.md`.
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

I built the `interface:ArrowControl` contract in `app/web/src/contracts/ArrowControl.ts`, with the `about` region and the four signal regions, and the `ArrowControlSignals` list in signal order. The report is at `<project>/.kavana/reports/interface.ArrowControl.md`. No decisions, problems or contradictions came up.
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
FILES
app/web/src/webparts/Banana.vue

I wrote the webpart to `<project>/app/web/src/webparts/Banana.vue`. It is untested: I ran no build or type check, as instructed.

I made no decisions, and no agent line contradicts the lines above it. The report file has only the `FILES` line.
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
DECISION webpart:Arrows/when:controls.pressUp: A press with the pointer counts until the pointer is let go, even off the button.
DECISION webpart:Arrows/when:controls.pressUp: Auto-repeat of a held key is ignored, so a hold sends one signal.

The report is written to `<project>/.kavana/reports/webpart.Arrows.md`.

The unit is built as `webpart:Arrows`, with every clause key tagged and the four arrow buttons in the keyboard layout. It imports `ArrowControl` from `@/contracts/ArrowControl`, which is another unit's file, and does not write it.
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
