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
I added the `[on:pressLeft+pressRight]` clause to `app/web/src/webparts/Banana.vue`. I haven't built or run it, since builders run no commands.

- **The spin:** It listens with `on.together(['pressLeft', 'pressRight'], ...)`. It turns the banana drawing once around its upright axis in 600 ms, with `rotateY` from 0 to 360 degrees, so it ends facing front. The banana stays where it is, because the clause never changes its horizontal position.
- **Where it is written:** The code is one new region at the end of the script, tagged `on:pressLeft+pressRight`. It reaches the drawing through the `stage` ref that the `webpart:1` region already declares. That way I touched no template or style region, and no other region changed.
- **Extra behavior:** A second spin request while one is running is ignored. The idle sway rests for the spin, as it does for the other moves.

The report has `FILES` only, with no decisions, contradictions or problems.

Files:
- `<project>/app/web/src/webparts/Banana.vue`
- `<project>/.kavana/reports/webpart.Banana.md`
```

## kavana:kavana-checker — Check built banana code

**It was given:**

```
sheet: <project>/.kavana/check/sheet-1.md
```

**It answered:**

```
passed
```
