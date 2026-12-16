The site is built, and the build is recorded. Nobody has looked at it in a browser yet.

**What was built (8 units)**
- The site itself: layout, theme and the ready-made webparts it uses.
- Two pages: `Room` and `Help`.
- The `Remote` webpart.
- The `Lights.Switch` interface.
- Three webparts: `Lights.Lamp`, `Lights.Caption` and `Design.Badge`.

**Decision now in the source**
- In `webpart:Lights.Lamp`, an agent line now says: when dark, the round body stays visible as a dark disc with a thin primary outline. The `Lights` library files were not edited by hand, but that library's source now holds this line. Any other project that uses the same folder will see it.

**Checks**
- 41 declared values were found in the code of their clauses.
- 1 could not be checked with certainty: the `label` given to `Design.Badge` in `webpart:Lights.Caption`'s composition. The technology guide gives no fixed form for a value of that kind. The check agent read the code against the descriptions and passed it.
- The technology build also passed, so the units fit each other.
- The review raised no findings or open questions.
- Nothing was corrected, deleted or put back, and no files were deleted.

**One note from a builder**
- The guide's `Remote` example puts the slider in the same row as the buttons. Your description puts it underneath, so the builder followed your description.

**To see the site**, run:
```
npm --prefix "<project>/app/web" run dev
```
I haven't started a server. I can start one if you want.
