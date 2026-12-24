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
app/web/src/library/Hero.vue
app/web/src/library/Navbar.vue
app/web/src/library/TextBlock.vue

NOTE The ready-made webparts are described in words without human, intent and agent lines, so no decision can be recorded for them.

The report is at `<project>/.kavana/reports/site.md`.

The `site` unit is built: the theme, the routes, the layout and the six ready-made webparts. I ran no command, so `npm run build` has not been checked.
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

I built the page `page:Home` as `app/web/src/pages/Home.vue`, following the guide. The composition is the Hero from the ready-made library, then the Banana webpart with a template ref named `banana`, then Arrows wired to that ref through `:controls`. Both the script and the template hold a `composition` region, and no other clause is tagged. I made no decisions and found no problems.

The report is at `<project>/.kavana/reports/page.Home.md`.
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

I built the About page as one file with the `composition` region. It places the three ready-made webparts in the brief's order, inside the standard one-column page root, and imports them from `@/library/`. The Button's `target` is passed as the plain attribute `target="Home"`. I wrote no decisions and no problems.

Report written to `<project>/.kavana/reports/page.About.md`.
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

I wrote the contract `interface:ArrowControl` to `app/web/src/contracts/ArrowControl.ts`, with the four clause regions (`about`, `signal:pressUp`, `signal:pressDown`, `signal:pressLeft`, `signal:pressRight`). The `duration: ms` values are typed as `number`, and the signal list is `ArrowControlSignals`. The report is at `<project>/.kavana/reports/interface.ArrowControl.md`.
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
I built the Banana webpart as one file, and I ran nothing, so it has not been installed, type-checked or opened in a browser. I reported no decisions and found no contradictions.

- **Contract:** it implements `ArrowControl` through the template's `signals` helper and imports `@/contracts/ArrowControl`, which another builder writes.
- **Scene:** it is a banana with a smiling face on a round stage. The banana sways in a slow 3-second loop and is about a third as tall as the stage. The stage is the whole 240 px scene, with a round platform at the bottom.
- **Jump:** `pressUp` hops from 24 px up to 115 px, scaled by how long the press was held (capped at 1 second).
- **Duck:** `pressDown` squashes the banana to half its height for a moment.
- **Steps:** `pressLeft` and `pressRight` each move it 48 px, stopping at the edge of the stage.
- **Theme:** colors come only from the declared theme through Tailwind classes, and the motion is short and springy.

FILES
app/web/src/webparts/Banana.vue

The report is also written to `<project>/.kavana/reports/webpart.Banana.md`.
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
<project>/app/web/src/webparts/Arrows.vue
DECISION webpart:Arrows/webpart:1: The real arrow keys work anywhere on the page, and a pointer leaving a button counts as letting go.

The report is written to `<project>/.kavana/reports/webpart.Arrows.md`.

I built `webpart:Arrows` as one Vue file. It has the clauses `signature`, `composition`, `webpart:1`, and the four `when:controls.press*` clauses, each tagged as the brief lists them. The brief's descriptions were consistent, so there was no `PROBLEM`, and no agent line contradicted the lines above it.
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
