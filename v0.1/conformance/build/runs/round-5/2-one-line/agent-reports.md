# What each agent was given, and what it answered

## kavana:kavana-reviewer — Review changed Kavana source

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
I added the `on:pressLeft+pressRight` clause to the Banana webpart, and no other region changed. I ran nothing, so the type check and build are still to come.

When left and right arrive together, the banana does one clockwise turn on the spot in 600 ms and ends facing front. It uses `on.together(['pressLeft', 'pressRight'], ...)` as the guide shows.

- **Workaround:** The `webpart:1` template region isn't in the work order, so I couldn't bind a spin state there. The new region finds the banana's drawing through the component's root element and animates it with `element.animate`. For the same reason, its `import { getCurrentInstance } from 'vue'` sits inside the clause region, not with the other imports.
- **Unchecked:** I haven't confirmed that the root-element lookup finds the drawing when the template root is a fragment. In dev mode the top-level comments make it one.

I reported no decisions.

FILES
app/web/src/webparts/Banana.vue
NOTE The spin region finds its drawing through the component's root element, because the webpart:1 template region (not in the work order) has no ref or class to bind a spin state to.

The report is in `<project>/.kavana/reports/webpart.Banana.md`.
```

## kavana:kavana-checker — Check banana code against source

**It was given:**

```
sheet: <project>/.kavana/check/sheet-1.md
```

**It answered:**

```
passed
```
