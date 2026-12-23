# What each agent was given, and what it answered

## kavana:kavana-reviewer — Review banana source

**It was given:**

```
request: <project>/.kavana/review-request.md
answer: <project>/.kavana/review-answer.json
```

**It answered:**

```
done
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
I added the `on:pressLeft+pressRight` region to `webparts/Banana.vue`. Nothing was run or type-checked, as the guide says.

The new code calls `on.together(['pressLeft', 'pressRight'], ...)`. It plays a one-second full turn on the banana element and pauses the idle sway while it turns. A second spin is ignored while one is running. The banana ends facing front on the same spot. Every other region is unchanged.

I drove the spin with the browser's Web Animations API instead of the `tilt` state. The banana's `transform` has a 0.25s transition, so a `tilt` of 360 would have unwound backwards. The template and style regions belong to other clauses, so I left them alone. The new region finds the banana element from the component's root node.

I put `import { getCurrentInstance } from 'vue'` inside the new region rather than editing the existing import line. The guide doesn't say whether an import may sit inside a region, so a tag check may flag it.

My report is `<project>/.kavana/reports/webpart.Banana.md`. It lists one decision: the spin turns around the vertical axis, like a coin.

Files are in `<project>`:
- `app/web/src/webparts/Banana.vue`
```

## kavana:kavana-checker — Check banana code

**It was given:**

```
sheet: <project>/.kavana/check/sheet-1.md
```

**It answered:**

```
passed
```
