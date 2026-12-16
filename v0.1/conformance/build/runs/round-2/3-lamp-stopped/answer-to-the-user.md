I couldn't finish the build. The environment blocked `npm ci`, the first of the two technology-build commands, because it needs approval. I haven't run it by another route to get around that.

**Done so far**
- The review ran and wrote nothing new into the source. It had no findings and no open questions.
- All 8 units are built: the site layout and theme, the pages `Room` and `Help`, the webparts `Remote`, `Lights.Lamp`, `Lights.Caption` and `Design.Badge`, and the `Lights.Switch` interface.
- The tool sent `Design.Badge` back once, and the second pass fixed it. The builder had named the text prop `text`, but the source declares it as `label`.
- No builder made a decision that needed to go into the source as an agent line.

**What's left**
Two commands that prove the units fit together:
1. `npm --prefix "<project>/app/web" ci`
2. `npm --prefix "<project>/app/web" run build`

If you approve running them (or run them yourself), I'll continue with `kavana next --ok`. That step checks the code against the source and records the build. If either command fails, send me its output and the tool will decide which unit goes back to a builder.

Nobody has looked at the site in a browser yet. The final `DONE` step prints the command for viewing it.
