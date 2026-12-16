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
PROBLEM   library:Button: its brief declares onClick as "function?", a server-side function to run, and the stack guide has no way to build a function-typed value. The guide's value table has no function type, the server side is untried, and this unit has no function unit to point the button at. No site files were written.

Report: <project>/.kavana/reports/site.md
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
FILES     app/web/src/pages/Home.vue

I wrote `pages/Home.vue` under the project's `app/web/src/`, with the `composition` clause tagged in its script and template regions. It composes Hero (library), Banana and Arrows in brief order, with Arrows wired to the Banana template ref, inside the one-column root from the guide. I did not build or run it.

Report written to `<project>/.kavana/reports/page.Home.md`.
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
<project>/.kavana/reports/page.About.md

I wrote the About page at `app/web/src/pages/About.vue`, with the composition clause in one column holding the Heading, TextBlock and Button in that order. The report is at `.kavana/reports/page.About.md`. I did not run npm, as the guide requires.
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
FILES     app/web/src/contracts/ArrowControl.ts

I wrote the contract file at `<project>/app/web/src/contracts/ArrowControl.ts`, with the `about` clause and the four `signal:` clauses tagged, and the report at `<project>/.kavana/reports/interface.ArrowControl.md`.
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

I wrote the Banana webpart and the report. I made no decisions and found no problems. Nothing was built or type-checked, because I have no shell. The file is `<project>/app/web/src/webparts/Banana.vue`.

I relied on the guide for `@/contracts/ArrowControl` and `@/kavana/signals`. I did not open either file.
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
DECISION  webpart:Arrows/when:976f2482: duration is the hold time in whole milliseconds, and the other three arrows count the same way.

The webpart is built in `app/web/src/webparts/Arrows.vue`. It sends `pressUp`, `pressDown`, `pressLeft` and `pressRight` to `controls`, using `?.` because the prop may be null. The four round buttons form a plus-shaped cross, and the arrow keys work through window listeners. The report is at `<project>/.kavana/reports/webpart.Arrows.md`.
```
