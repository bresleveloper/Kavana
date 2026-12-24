The site is built, and the Kavana checks and the technology build both passed. Nobody has looked at it in a browser yet.

**What was built (6 units)**
- **site**: the theme, the page routes and the shared layout, with the ready-made navbar, footer, hero, heading, text block and button.
- **page Home**: a hero, then the Banana, then the Arrows controls wired to it.
- **page About**: a heading, a text block and a button that goes back to Home.
- **interface ArrowControl**: the four signals the arrows send (up, down, left and right presses).
- **webpart Banana**: a smiling banana on a round stage.
  - It sways in a loop.
  - It jumps for up.
  - It squashes and pops back for down.
  - It takes one dance step for left or right, and stops at the stage edge.
- **webpart Arrows**: four arrow buttons laid out like keyboard arrows. Each works by pointer or by key, and sends how long it was held, in milliseconds.

**Decision now in the source**
- `webpart:Banana/on:pressUp`: a hold of one second or more makes the full jump, and shorter holds scale up from a hop. It is now an agent line in the source.

**Not written into the source**
- The builders chose two things for the ready-made webparts: the narrow navbar wraps its links, and the button shows "Working…" and "Failed, try again". They were not written down because those webparts have no description lines to hold them.

**Other results**
- The review corrected or deleted no lines, wrote no new intent lines and raised no open questions.
- The tool put back no code, deleted no files, and found no hand-changed code.
- 46 declared values were checked against the code and all were found. None went unchecked.
- A stray `</content>` line in the theme file made the first site build fail. It was sent back to the builder and fixed.
- This version of Kavana can't build sign-in. The site has no role-restricted pages, so that doesn't affect it.

To see the site, run:
`npm --prefix "<project>/app/web" run dev`
