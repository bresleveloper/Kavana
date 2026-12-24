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
I added the `[on:pressLeft+pressRight]` clause to `Banana.vue`. I haven't built or run it.

- **Script:** a region that calls `on.together(['pressLeft', 'pressRight'], ...)`. It does not touch `x`, so the banana stays where it is on the stage. It starts a one-second spin and then ends it.
- **Style:** a region with a 360 degree turn lasting 1 s. During the spin it replaces the idle sway on the drawing. The sway comes back when the class is removed.

Two things you might not expect:

- **Spin class set from script:** the spin class is added from the script, through the component's root element. The `webpart:1` template region isn't in the work order, so I couldn't add a class binding there.
- **Import inside the region:** I put the extra `import { getCurrentInstance } from 'vue'` inside the new region instead of changing the untagged import line at the top.

The report has one `NOTE` about the first point and no decisions.

Files are in `<project>`:
- `app/web/src/webparts/Banana.vue`
- `.kavana/reports/webpart.Banana.md`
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
