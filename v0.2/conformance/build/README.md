# The build measurement of version 0.1

Two sites were built by real agents with the plugin of Kavana 0.1, as the plan asks: the banana site, with a change of one line after it, and after it a first build of the lamp site, which has two libraries.

Every session ran in a folder outside this repository, with nobody at the keyboard.

## What is here

| Path | What it is |
|---|---|
| `banana/` | The banana site after its two sessions of round 5. It started as a copy of `examples/banana`: `kavana.json` and `src/`, and nothing else |
| `lamp/` | The lamp site after its session of round 5. It started as a copy of `examples/lamp`. `lamp/site/` is the project, with the library `Lights` inside it. `lamp/shared/Design/` is a library that stands beside the project |
| `runs/` | One folder for each session, round by round. In each: what the user said, the steps of the main agent and every agent it started (`run.json`), what each agent was given and what it answered (`agent-reports.md`), and the answer that the user got (`answer-to-the-user.md`) |
| `session.sh`, `clean-env.sh` | How a session was started |
| `measure.mjs` | Takes the three files of a session out of its raw log |
| `checker-probe/sheet.md` | A check sheet with three planted bugs, for the checker agent alone. See "Why a session is started in a clean environment" |
| `banana-phase1/` | The banana site as real agents built it in phase 1, kept in the form of Kavana 0.1. The tests of the tool read it. It is not part of this measurement |

`banana/` and `lamp/` hold exactly what a project puts into its repository: the Kavana files, the generated code with its mapping (`app/kavana-map.json`), the review (`.kavana/review.json`) and the `.gitignore` that the tool wrote. The working files of the computer that built them are not here, and neither is what installing and bundling make.

## The sessions

The builds were run six times: a first run, called round 0 here, and five rounds after it. After each round but the last, what the round showed in the instructions of the plugin was corrected, and the builds were run again. Round 5 is the measurement.

| Session of round 5 | What the user said | Time | Turns | Agents | Price | How it ended |
|---|---|---|---|---|---|---|
| The banana site, first build | "Build this site." | 211 s | 19 | 8 | 0.59 USD | The build was recorded |
| The banana site, one line added | "I added one line to the banana. Build the site." | 86 s | 12 | 3 | 0.36 USD | The build was recorded |
| The lamp site, first build | "Build this site." | 161 s | 20 | 10 | 0.44 USD | The build was recorded |

Time is the time on the clock, from the first line of the log to the last. Turns are the turns of the main agent. Price is the list price that the session itself reports, for all its agents together.

The agents of each session, and the time that each took:

| Session of round 5 | Reviewer | Builders | Checker |
|---|---|---|---|
| The banana site, first build | 14 s | The site (effort 2): 141 s. The pages `Home` and `About` and the interface `ArrowControl` (effort 1): 10, 9 and 9 s. `Banana` (effort 3): 56 s. `Arrows` (effort 2): 72 s | 18 s |
| The banana site, one line added | 9 s | `Banana` (effort 3): 34 s | 7 s |
| The lamp site, first build | 10 s | The site (effort 2): 92 s. The pages `Room` and `Help` (effort 1): 10 and 9 s. `Remote` (effort 2): 39 s. The interface `Lights.Switch` (effort 1): 8 s. `Lights.Lamp` (effort 2): 41 s. `Lights.Caption` and `Design.Badge` (effort 1): 9 and 11 s | 14 s |

The builders of one step work at the same time, so the times of the agents add up to more than the time of the session.

### The same builds, round by round

| Round | The banana site, first build | The banana site, one line added | The lamp site, first build |
|---|---|---|---|
| 0 | 1,020 s, 1.02 USD | | |
| 1 | 223 s, 0.67 USD | 91 s, 0.38 USD | 123 s, 0.49 USD |
| 2 | 163 s, 0.60 USD | 104 s, 0.39 USD | 137 s, 0.38 USD, and the session did not finish. Again: 165 s, 0.46 USD |
| 3 | 295 s, 0.75 USD | 72 s, 0.37 USD | 183 s, 0.46 USD |
| 4 | 290 s, 0.67 USD | 111 s, 0.39 USD | 185 s, 0.45 USD |
| 5 | 211 s, 0.59 USD | 86 s, 0.36 USD | 161 s, 0.44 USD |

A session with the same words and the same source does not take the same time twice. The first build of the banana site took between 163 and 295 seconds in rounds 1 to 5, and the changes of the plugin between those rounds are small. Two things move the time. One is the slowest builder: the builder of the site took between 61 and 164 seconds, and the reviewer gave the site effort 1 in round 2 and effort 2 in the other rounds. The other is a unit that goes back for repair: it happened in rounds 3 and 4, the two longest.

So each number here is one measurement. A difference of a few tens of seconds between two sessions says nothing about the plugin.

### What each round showed, and what was changed after it

| Round | The plugin | What the round showed | What was changed after it |
|---|---|---|---|
| 0 | An early state of the plugin, already in a clean environment | The first build took 1,020 seconds. A builder of effort 2 took 473 seconds for the site and then stopped the build: the guide gave no form for a function that a button runs. The second try took 447 seconds | The guide says how a function is passed to a webpart. Effort 2 was measured at three efforts and set to Haiku at high effort: see "Effort 2" below |
| 1 | `63c8d2d9` | All three builds were recorded. A builder of a webpart that sends signals through an interface said that it had to guess what a signal carries. A builder copied a detail from an example of the guide that had the name of its own unit. The main agent added `\| tail` to the commands of the technology, and started the builders in the background, so that it was woken once for each of them: 26 and 27 turns | The brief lists the signals of an interface that a webpart takes. The guide says that an example gives the form only. The step and the skill say to run the commands exactly as printed, and to wait for the agents of a step in the foreground |
| 2 | `c022a001` | The turns fell to 19 and 12. In the lamp build a builder of effort 1 named a value `text` where the source declares `label`: the tool sent the unit back, and the second try passed. Then the session stopped, because the main agent ran `npm` with the PowerShell tool and the session allowed `npm` in Bash only. The lamp build was run again from a fresh copy, and was recorded | `session.sh` allows `node` and `npm` in both shells. The two headings of a brief that the builders misread were made plain: `Takes` says that the first word of a line is the name that the code keeps, and the list of what a webpart is made of names the webpart |
| 3 | `d1bc94d6` | All three builds were recorded. In the first build the checker did not pass the site, because of the empty space of the Hero: see "A unit that goes back". The site went back to its builder, the second try passed, and the build took 295 seconds. The builder of the site left the title of the document out, because only an example of the guide had it | The guide says in words what the title of the document is |
| 4 | `db12d541` | All three builds were recorded. In the first build the builder of the site left one line that belongs to no clause at the end of a file. The tool found it and sent the site back, and the second try took 13 seconds. The builder of `Arrows` said that the guide does not say what a name given with `var` needs in the code, and gave the part a `ref` that nothing reads | The guide says that a name given with `var` to a part built from words needs nothing in the code, and its table says exactly which name needs a `ref` |
| 5 | `ae64e764` | All three builds were recorded, and no unit went back. The title of the document is written as the guide says, and no part has a `ref` that nothing reads | Small corrections in four files, and the builds were not run again. See below |

The eight letters are the start of a hash of all the files of the plugin, made this way inside the folder of the plugin:

```
find . -type f | LC_ALL=C sort | xargs sha256sum | sha256sum | cut -c1-16
```

The plugin is not the plugin of round 5. It changed after the round, and the builds were not run again. First, five small corrections:

- **One sentence of the review request,** in the tool. It explains the five effort levels to the reviewer, and it still said that effort 2 is "a small agent on maximum effort". It now says "on high effort", as the table of the tool has had it since round 1. A test now holds the sentence to the table.
- **What `kavana explain` prints,** in the tool. An explanation ended a sentence with two full stops where the intent line had its own, and it spoke of a measured value in every `when` line that passes a value on. No step of a build reads an explanation.
- **One sentence of the language guide,** `language.md`, which an agent reads when it writes Kavana source. It said that a description may stand in place of any text, number or picture value. The tool takes a described picture anywhere, and a described text or number only in a line that runs while the site works. The sentence now says so. The tool did not change.
- **`plugin/README.md`,** which no agent reads: the sentence that counts the units that went back in these builds, and the names of the stages in its table of parts.
- **The name of the author in the manifest of the plugin,** which no agent reads either. It is now the name of the copyright line.

Then, on 14 and 15 December 2026, the version got four more things, and the plugin changed with each: the settings file that `kavana init` writes and the line of `kavana next` about the effort variable; the rule that the name of an interface starts with `I_`; the corrections that the late checks of the tool asked for; and the rules of a column. The rules of a column added the most. The technology guide now holds the fixed forms of the server side and is 40,714 bytes long; it was 25,876 bytes in round 5. The template has four more ready-made files. The pages of the agents grew a little as well: the page of the reviewer from 16,137 to 17,052 bytes, the page of the builder of effort 3 from 8,175 to 8,557, and the page of the checker from 3,187 to 3,419. A site with no server side, like the two measured sites, gets none of the four files and no rule in its briefs. But every builder reads the whole technology guide, so every builder reads more than the builders of round 5 did. What that adds to the time and to the price of a build was not measured.

### A unit that goes back

In these builds a unit went back to its builder for the first time with real agents. It happened three times, in the two ways that the tool has, and each unit passed at its second try.

- **The tool sent it back, for a declared value** (round 2, the lamp site). The source declares `webpart Badge(label: text)`. The builder took the value as `text`. `kavana verify` looks for every value that the source states exactly, did not find `label` among the values that the code takes, and the unit went back with that one line. The second try changed the name and nothing else.
- **The checker sent it back** (round 3, the banana site). The Hero had 48 pixels of empty space above its text and below it, and nothing marked its edges. The common rules say that a ready-made webpart leaves no space around itself, and the checker read the empty space as space around it. The unit of that place went back with the sentence of the checker. The second try drew a thin border around the Hero, and the checker then read only the places of that unit again. The checker of round 2 had passed a Hero with the same space.
- **The tool sent it back, for a line outside every clause** (round 4, the banana site). The builder of the site left in `theme.css` one line that is not CSS and belongs to no clause. `kavana verify` reads every file of the unit, found the line, and the unit went back with it named. The second try took the line out, in 13 seconds.

A unit that fails twice and goes up one effort level was not seen in a real build. Neither was a unit of effort 4 or 5, so no planner ran.

## What the builds of round 5 left

Both sites pass `kavana check` with 0 errors and 0 warnings, and `kavana verify` finds that every clause has code and every piece of code has a clause. On a copy of each folder, as after a pull, `kavana plan` says that there is nothing to do.

**The banana site** has 6 units.

- `kavana verify` looked for 46 declared values in the code and found each.
- The first build wrote one decision of a builder into the source, as an agent line of `Arrows`: "The real arrow keys work anywhere on the page, and a pointer leaving a button counts as letting go."
- For the second session one line was added to `src/banana.kav`: `on pressLeft + pressRight => "do a full spin"`. The review made it a full description, with its intent line and two agent lines. One unit was built, `Banana`, and its builder added one region of 25 lines to one file and touched nothing else. The checker read that one place.

**The lamp site** has 8 units: the site, two pages, one webpart of its own, and an interface and three webparts from its two libraries.

- `kavana verify` looked for 41 declared values and found each. One value was not checked, and the end of the build says so: the `label` that `Lights.Caption` passes on to `Design.Badge`. It is a value that one webpart hands to another, and the guide has no fixed form for it.
- The build wrote two decisions of builders into the source. One is in the file of the project: "The slider starts at the middle, 50." The other is in the file of the library `Lights`, which is inside the project: "The strength rises in a straight line, from dark at 0 to full at 100."

Both sites were bundled and opened in a browser after the round. The pages open, and nothing is written to the console. On the banana site the arrow keys and the buttons move the banana: a step, a jump, a duck to half its height, and a spin of 0.6 seconds for left and right together. On the lamp site On gives full light, the slider at 90 gives nine tenths of it, and Off gives none.

What the agents remarked on in round 5:

- **A ready-made webpart has no description lines.** The builder of the banana site said so, as a builder of a site did in most rounds: a decision about a ready-made webpart has no place in the source. The page "What is left open" of the docs says the same.
- **A builder of one changed line writes only its own region.** The builder of the spin could not change the drawing of the banana, which belongs to another clause, so its region finds the drawing from outside. It told the main agent that it had not tried this, and the main agent passed that on to the user as one thing to look at. In the browser the spin works.

In the earlier rounds two builders also remarked that an example of the guide differs from their brief: the guide shows a lamp and a remote that are not the ones of this site. Both followed the brief, as the guide says since round 1.

## How a session was run

A real Claude Code process with the plugin loaded, in the project folder, with the sentence of the user on its standard input:

```
bash session.sh <project folder> <plugin folder> <log file> "<what the user says>"
node measure.mjs <log file> runs/<name> <project folder> "<what the user said>"
```

- The project folder was a copy of an example in a folder outside this repository. A session inside the repository is given the memory that Claude Code keeps for the repository. The first line of every log names the memory folder of its session, and none of them is inside the repository.
- The plugin folder was a copy of `plugin/` made before the round, so that nothing could change under a running session.
- The main agent was Sonnet. The reviewer, the builders and the checker ran on the models and at the efforts that their own pages name.
- Nobody is there to approve a command, so `session.sh` allows the two programs that a build needs, `node` and `npm`, ahead of time. Nothing else may run.
- Claude Code was version 2.1.346.
- The sentence is given to `measure.mjs` because it came on standard input and is not in the log. The raw logs are not kept here: `runs/` holds what was taken from them, without local folder names.

The sources of this measurement were written before the rule that the name of an interface starts with `I_`. The three kept sites (`banana`, `banana-phase1` and `lamp`) were moved to the new names afterwards: the names were replaced in the source, in the generated code and in the files of the tool, and nothing else was changed. `kavana verify` ends on them as it did before. The files under `runs/` and the check sheet `checker-probe/sheet.md` are as they were measured, and hold the names without `I_`. Nothing was measured again.

## Why a session is started in a clean environment

A session of Claude Code hands its environment down to every command that it starts. One variable in it, `CLAUDE_CODE_EFFORT_LEVEL`, replaces the effort of every agent of a session, whatever the page of the agent says. The sessions of this measurement were started from inside another session, and that session had the variable set to `max`: on the computer of the measurement it stands in the `env` block of the user's own settings file of Claude Code. `clean-env.sh` takes those variables away, and `session.sh` starts a session with the settings of the project only (`--setting-sources project`), so the user's file is not read again. A session then starts with the effort levels that the pages of the agents name.

The cause was found with one agent and one variable. The checker was given the same check sheet seven times: `checker-probe/sheet.md`, the check sheet of a first build of the banana site with three bugs planted in its code. In all seven it named the three planted places and no other place.

| The environment of the session | The effort on the page of the checker | The checker took | Its tokens | Price of the session |
|---|---|---|---|---|
| handed down by the other session | high | 202 s | 60,795 | 0.51 USD |
| handed down by the other session | medium | 228 s | 64,666 | 0.55 USD |
| clean | high | 15 s | 28,905 | 0.18 USD |
| clean | medium | 9 s | 28,181 | 0.16 USD |
| clean | max | 234 s | 65,753 | 0.54 USD |
| clean, and `CLAUDE_EFFORT=max` | high | 20 s | 29,465 | 0.18 USD |
| clean, and `CLAUDE_CODE_EFFORT_LEVEL=max` | high | 255 s | 68,003 | 0.64 USD |

The same was seen with one builder. The builder of the banana webpart (Sonnet, high on its page), with the same brief, took 1,039 seconds and 2.11 USD in the environment that was handed down, and 43 seconds and 0.21 USD in a clean one.

Five more sessions were run on 14 December 2026 with the same check sheet, to find where the level came from. They were run apart from the rounds, and `runs/` holds no file of them.

| The session | The checker took | Its tokens | Price of the session |
|---|---|---|---|
| A: without the user's settings file | 20 s | 29,507 | 0.18 USD |
| B: as A, with `--effort max` | 20 s | 29,308 | 0.19 USD |
| C: with the user's settings file as it is | 183 s | 57,032 | 0.50 USD |
| D: as B, with a settings file of the project that holds the user's other settings and not the variable | 20 s | 29,469 | 0.19 USD |
| E: as C, with a settings file of the project that sets the variable to an empty value | 19 s | 29,503 | 0.21 USD |

So the level that is chosen for a session (the picker of the app, `--effort`, the setting `effortLevel`) does not replace the effort on the page of an agent. The variable does, wherever it is set. And an empty value in the settings file of the project turns it off for that project, whatever the user's file says. This is the file that `kavana init` writes.

The three planted bugs: a short press gives the highest jump, where the description says that a longer press gives a higher jump; the banana walks off the stage to the right, where the description says that it stops at the edge; and the left arrow sends the signal of the right arrow.

### What this says about the numbers of the earlier drafts

The first real build, before the cause was known, took 1,773 seconds and cost 5.86 USD.

The numbers of draft 3 (799 seconds and 1.92 USD for a first build, 603 seconds and 1.87 USD for one line) were measured in the same way, from inside a session, and their files show it: a builder of effort 1 took 54 to 60 seconds for a page there, and 8 to 12 seconds here. The files of phase 1 show the same sign: 56 and 90 seconds for a builder of effort 1. So the difference between those numbers and the numbers of this page is mostly the environment, and it says little about the drafts.

A like-for-like number for draft 3 was tried and not reached. Its plugin was run twice on the banana site in a clean environment (`runs/plugin-of-0.3/`). Both sessions stopped at the same place after 353 and 336 seconds, at 0.49 and 0.51 USD: the builder of the site reported that the guide of draft 3 gives no form for a function that a button runs, which is the gap that round 0 found here.

## Effort 2

A builder of effort 2 was Haiku at max effort. One Haiku builder was given the same brief at three efforts, for two units of the banana site. All six results passed the build of the technology and `kavana verify`.

| Unit | medium | high | max |
|---|---|---|---|
| `webpart:Arrows` | 47 s, 0.10 USD | 75 s, 0.11 USD | 330 s, 0.16 USD |
| `site` | 80 s, 0.11 USD | 150 s, 0.12 USD | 412 s, 0.27 USD |

Max took three to four times as long as high, with no difference that the tool or the type check could see. Effort 2 is now Haiku at high effort. Medium passed as well, in one run for each unit, and that is too little to go lower on. The price is of the whole session of each run. Effort 5, whose planner runs at max, was not touched and was not tried.

## What all of it cost

All the real sessions of the work on Kavana cost about 25 USD at list price: the first build above and one more early build, the runs of one agent, the two runs of the plugin of draft 3, and the six rounds. The sessions whose files are in `runs/` are 9.87 USD of it.

## Look at a site

```
npm --prefix v0.2/conformance/build/banana/app/web ci
npm --prefix v0.2/conformance/build/banana/app/web run dev
```

The lamp site is in `lamp/site/app/web`. `node_modules` and `dist` can be deleted at any time: `npm ci` brings back exactly the same packages.

## Check the code against the source

```
node claude-plugin/tool/kavana.mjs check --dir v0.2/conformance/build/banana
node claude-plugin/tool/kavana.mjs verify --dir v0.2/conformance/build/banana
node claude-plugin/tool/kavana.mjs verify --dir v0.2/conformance/build/lamp/site
```

Both commands only read. To try a build, copy an example to a folder outside the repository first.
