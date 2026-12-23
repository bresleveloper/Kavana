# The six stages of a build

A build turns the Kavana files of a project into the generated code. It always goes through the same six stages, in the same order. This page says what happens in each stage, who does it, and what can stop it.

| # | Stage | Who | What goes in | What comes out | What stops it |
|---|---|---|---|---|---|
| 1 | Check | the tool | the Kavana files | a list of messages | any error |
| 2 | Review | one large agent | the whole source | intent lines and agent lines in the source, a pattern above each `text` column that had none, and findings | a description that is unclear or still waiting, a column that still waits for its pattern, a finding that is a blocker |
| 3 | Brief | the tool | the source, and what was built before | a work order, and one brief for each unit in it | nothing |
| 4 | Build | small agents, one for each unit | a brief, and the technology guide | the code of the unit, and a report | a builder that says the source cannot be built as written |
| 5 | Verify | the tool, then the build of the technology, then one agent | the code, and the source | passed, or the units that go back to their builders | a clause without code, code without a clause, a declared value that is not in the code, units that do not fit, code that does not do what its description says |
| 6 | Record | the tool | the code that passed | the mapping, next to the code | nothing |

Three of the six stages need no model at all. The tool does them, and they cost nothing.

## Who does what

- **The user** writes the Kavana files, answers the questions of the review, and says "build this site" to the main agent.
- **The main agent** is the session of Claude Code that the user talks with. It runs the tool, starts the other agents, and tells the user what happened, in terms of the Kavana source.
- **The tool** is the command `kavana`. It never calls a model. See the page [The tool](tool.md).
- **The agents of a build** are the reviewer, the builders, the planners and the checker. Each is started for one task. They only read files and write files: they run no command on the computer.

A build is run with one command, `kavana next`, again and again. Each time, it does everything that needs no model, and prints the one step that needs an agent, or a command for the main agent to run.

## Stage 1: Check

The tool reads every Kavana file of the project, and the files of the libraries that the project imports, and checks everything that is declared: names, types, values, signals, addresses of pages, the server boundary, the limits of a description, the rules of a column.

- An **error** stops the build. It is fixed in the source.
- A **warning** stops nothing. It names something that works, and that the user would want to know.
- A description that has no intent line yet is not an error, and neither is a column of type `text` that has no pattern yet. Both wait for the review, stage 2.

The page [The messages](messages.md) lists every message.

## Stage 2: Review

One large agent, the reviewer, reads the whole project and builds nothing. It answers one question: can an ordinary work order be made from this source?

What the review does:

- It writes an **intent line** for every description that has none, and with it up to three **agent lines** for what the human line leaves open.
- It writes a **pattern**, `@regex`, above every column of type `text` that has none, with a comment line that says what the pattern lets through. The section The rules of a column on the page [The language](language.md) says more.
- Where it cannot say what a human line means, it marks the description `unclear`, and the build stops.
- It keeps the three lines of every description in line with each other. A human line and an intent line that contradict each other are a blocker, with a question for the user. An agent line that contradicts the lines above it is corrected or deleted, and nobody is asked.
- It reports **findings**: something vague, something missing, two places that do not fit. A finding is a **blocker**, which stops the build, or a **question**, which does not.
- It sets the **effort level** of every unit, from 1 to 5.

**Only what changed is reviewed.** The first review of a project is about all of it. After that, a review is about what changed since the last one, so a small edit gets a small review.

**The user answers in their own words.** The main agent shows each finding next to its place, with its question. The user answers, or edits the source. The answer goes to the next review, and this repeats until nothing blocks.

**A finding is not built.** Builders are given the source, and nothing from the review. A suggestion of the review that the user accepts has to be written into the source before the build: as structure, as a word added to a human line, or as a decision in an agent line.

The review is saved in the file `.kavana/review.json`, which goes into the repository. A computer that pulls the project does not pay for a review of its own.

## Stage 3: Brief

The tool compares the source with what was built before, and writes a **work order**: which units are new, which changed and in which clauses, which were removed, and which are untouched.

- An edit of any of the three lines of a description changes its clause.
- Comments, spacing and the order of the declarations change nothing.
- A unit whose neighbor changed its contract is marked for a check, and is not built again.

For each unit of the work order the tool writes a **brief**: everything that the builder of that unit is given. A brief holds what kind of thing the unit is, the technology, its contract, every description of it with its three lines, and what is left open. For a unit that already exists, the brief names the clauses that changed, and the builder touches only those. The brief of a function, and of a service, also says what each data shape that it receives holds, and which columns the tables named by its lines have: the builder writes the queries with those names. The brief of a database always holds two musts, which no source has to ask for: a value reaches a query only as a parameter, and the server scans every column of type `text`, `email` or `url` for injections before a row is written.

This stage is why a change of one line is a change of one piece of code.

## Stage 4: Build

One small agent is started for each unit of the work order, and all of them work at the same time. The effort level of a unit decides which agent builds it:

| Level | Who builds |
|---|---|
| 1 and 2 | a small, fast model |
| 3 | a middle model |
| 4 and 5 | a large model writes a short plan first, and the middle model builds by the plan |

The exact models are on the page [The plugin for Claude Code](plugin.md).

- **The technology guide.** Builders lay out files and contracts the way a guide says, so that units built by different agents fit together. There is one guide so far: `@vue @python @tailwind`, with `@sqlite`. A project with another combination is not built: the build stops before the review, so nobody pays for a review of a project that cannot be built.
- **The fixed part.** A guide comes with a template: the files that are the same in every project of that technology. The tool copies them in, and no builder changes them.
- **A builder writes code, and a report.** It never edits the source. Where the three lines of a description left something open and the builder decided, the report says so, and the tool writes the decision into an agent line of that description. So a decision of an agent is always in the source, for everyone who reads it or pulls it.
- **A builder that cannot build.** When a unit cannot be built as the source describes it, the builder says so, the build stops, and the user is told.
- **Nothing is built for a role,** and Kavana does not build sign-in yet: a project with a page that has `@auth` stops before the review.

## Stage 5: Verify

Three checks, from the cheapest to the dearest.

**1. The tool.** Every piece of the generated code carries a tag that names the clause it was built from. The tool reads the tags and compares them with the source, with no model:

- a clause that has no code, and code that belongs to no clause;
- a file of the fixed part that was changed;
- a declared value that is not in the code. What the source states exactly is looked for in the code: the address and the name of every page, the values of the theme, the values that a line gives to a webpart, the signals of an interface, the fields of a data shape. A value that is not there at all fails the unit, like a value that differs: a webpart that the source places and the code does not hold, a signal or a field whose name is not in its place. A value that is there in a form that the tool cannot read with certainty fails nothing: it is counted as not checked, and the end of the build lists it with the reason;
- code that was changed although the work order does not name it. The tool keeps its own copy of the code as it was recorded, and puts such code back from the copy, with no model.

For a project with a server side, the tool also checks the rules of the columns in the code: the constraints of each table, the ready-made check of what arrives (`arrived`) for every parameter of a function that is a data shape, the ready-made check of what is written (`written`) wherever a function adds a row to a table, the form that sends through `sendForm`, and, in every project with a database, that a value reaches a query only as a parameter. The file of rules, `rules.json`, is written by the tool itself, and `kavana verify` compares it with the source.

**2. The build of the technology.** The technology has a build of its own, with a type check. It proves that the units fit each other: values, contracts, signals. The tool does not run it: the step prints the commands, and the main agent runs them.

**3. The checker.** One agent answers the question that the tool cannot: does the code of each description do what the description says, in its three lines together? After a change, it reads only the descriptions that changed.

A unit that does not pass goes back to its builder with what was found. A unit that fails twice at one effort level goes up one level. A unit that fails at every level stops the build, and the user is told.

## Stage 6: Record

The tool writes the **mapping**, the file `kavana-map.json` next to the code. For every clause of the source it holds where the code of the clause is, and a fingerprint of the source that the code was built from. The next build reads it, and that is how the tool knows what changed.

The build ends with a list:

- what was built, and by which agent;
- the decisions of the builders, which are now in the agent lines of the source;
- the decisions that were corrected or deleted, each with its place and its earlier wording;
- the code that the tool put back, the files that it deleted, the clauses that left the source and whose code was removed, and the code that was changed by hand;
- how many declared values were checked, and every one that was not checked, with the reason;
- the open questions of the review.

Nobody has looked at the site in a browser when a build ends. The last step says so, and prints the one command that shows the site.

## The steps of `kavana next`

The first line of what `kavana next` prints says what kind of step it is.

| First line | Meaning |
|---|---|
| `STEP: LOOK AT WHAT ARRIVED` | Only in a project that compares by git, after a pull. See the page [The project](project.md). |
| `STEP: REVIEW` | Start the reviewer. |
| `STEP: BUILD` | Start the builders, or the planners, that the step lists. |
| `STEP: THE BUILD OF THE TECHNOLOGY` | Run the commands that the step prints. |
| `STEP: CHECK` | Start the checker. |
| `STOP: ...` | The build waits for the user. The step says for what. |
| `DONE: ...` | The build is recorded, or there was nothing to build, or a library was checked and reviewed. When there was nothing to build, the tool first checks the code as `kavana verify` does, and the step names what it found: code that was changed outside a build is not put back and is not built again. The one exception is a newer Kavana with a newer fixed part, in a project where nobody changed a file of the fixed part since the last build: the new files are written, and the technology is built and recorded again. |

## The stops

| The stop | What it waits for |
|---|---|
| `THE SOURCE HAS ERRORS` | Stage 1 found errors. They are fixed in the source. |
| `THE USER HAS TO ANSWER` | A blocker of the review, a description marked `unclear`, or an empty description. |
| `THE REVIEWER'S ANSWER COULD NOT BE USED, TWICE` | The user is told, and the review can be tried again. |
| `THERE IS NO TECHNOLOGY GUIDE FOR THIS PROJECT` | The decorators name a combination that has no guide, or a database of the project or of a library is kept in an engine that the guide does not cover. |
| `SIGN-IN IS NOT BUILT YET` | A page has `@auth`. The stop names the pages, and says what still works: the check, the review, the entry points and the map. |
| `A UNIT COULD NOT BE BUILT AS THE SOURCE DESCRIBES IT` | A builder or a planner reported a problem. The user changes the source, or decides as the step says. |
| `A UNIT FAILED AT EVERY EFFORT LEVEL` | The user is told what did not pass. |
| `THE BUILD LEFT CODE THAT BELONGS TO NO UNIT` | The build did not finish cleanly. |
| `THE BUILD OF THE TECHNOLOGY FAILED, AND ITS MESSAGE NAMES NO FILE OF A UNIT` | A fault in the fixed part of the project, and not in the source. |
| `THE CHECKER DID NOT PASS THE BUILD, AND ITS ANSWER NAMES NO PLACE OF ITS SHEET` | The checker is started again. |
| `THE SOURCE NO LONGER PASSES STAGE 1` (or `STAGE 2`) | The source changed in the middle of the build. |

## A library alone

In the folder of a library, a build has two stages only: the whole library is checked and reviewed, and the build ends there. The code of a library is built in the project that imports it. See the page [Libraries](libraries.md).
