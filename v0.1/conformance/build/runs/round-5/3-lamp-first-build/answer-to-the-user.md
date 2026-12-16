The site is built, and the build is recorded. The technology build and the final check both passed. Nobody has looked at the site in a browser yet.

**What was built (8 units)**
- The site itself: theme, page addresses, layout, and the five ready-made webparts it uses.
- Two pages: `Room` and `Help`.
- Webparts: `Remote`, `Lights.Lamp`, `Lights.Caption` and `Design.Badge`.
- The `Lights.Switch` interface, with the signals `turnOn`, `turnOff` and `dim`.

**Decisions now in the source as agent lines**
- `Remote`: the slider starts at the middle, 50.
- `Lights.Lamp`, on `dim`: the strength rises in a straight line, from dark at 0 to full at 100.

**Other findings**
- No decisions were left out of the source.
- The review wrote no intent lines and raised no questions.
- No agent lines were corrected or deleted, and no code was put back or changed by hand.
- No files were deleted.
- 41 declared values were checked against the code, and each is in the code of its clause.
- One value could not be checked: the `label` that `Lights.Caption` passes to `Design.Badge`. The technology guide has no fixed form for that kind of value.

**To see the site**, run this and open the address it prints:

```
npm --prefix "<project>/app/web" run dev
```

I haven't started a server. Tell me if you want me to.
