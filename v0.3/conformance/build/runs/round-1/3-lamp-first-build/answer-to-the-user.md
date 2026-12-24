The site is built, and the build passed its checks. Nobody has looked at it in a browser yet.

**What was built (8 units, all new):**
- The site itself, with its theme, layout and page routes.
- Two pages: **Room** and **Help**.
- Webparts: **Remote**, **Lights.Lamp**, **Lights.Caption** and **Design.Badge**.
- The **Lights.Switch** interface from the Lights library. It defines turning on, turning off and dimming.

**Checks:**
- The technology build passed, and the checker agent confirmed the code does what each description says.
- 41 declared values were found in the code of their clauses.
- 1 could not be checked: the label that Lights.Caption passes to Design.Badge. This kind of value has no fixed form in the technology guide.

**Decisions and changes to the source:**
- The review found no questions.
- Builders made no new decisions, so no agent lines were added.
- The review and builders corrected no lines and deleted none.
- No existing code was put back or changed by hand, and the tool deleted no files.
- The build did not write into the Lights library files.

**One note from a builder:** a guide example for the Lamp maps brightness so that level 0 stays slightly lit. The builder used a plain scale instead, so 0 is dark, as the Lamp's intent line says.

To see the site, run:
```
npm --prefix "<project>/app/web" run dev
```
I haven't started a server. Tell me if you want me to.
