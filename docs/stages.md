# The six stages of a build

A build turns the Kavana files of a project into the generated code. It always goes through the same six stages, in the same order. This page says what happens in each stage, who does it, and what can stop it.

| # | Stage | Who | What goes in | What comes out | What stops it |
|---|---|---|---|---|---|
| 1 | Check | the tool | the Kavana files | a list of messages | any error |
| 2 | Review | one large agent | the whole source | intent lines and agent lines in the source, a pattern above each `text` column that had none, and findings | a description that is unclear or still waiting, a column that still waits for its pattern, a finding that is a blocker |
| 3 | Brief | the tool | the source, and what was built before | a work order, and one brief for each unit in it | nothing |
| 4 | Build | one agent for the frame, when it has to be made, then small agents, one for each unit | a brief, and the page of the frame | the code of the unit, and a report | a builder that says the source cannot be built as written |
| 5 | Verify | the tool, then the build of the technology, then one agent | the code, and the source | passed, or the units that go back to their builders | a clause without code, code that names what the source does not have, a mark that is not closed, units that do not fit, code that does not do what its description says, a protection that does not hold |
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
- The words of an `@auth` are a description too. Its intent line says how people sign in, who can make an account and who may come in.
- Where a human line leaves something open, or can be read in two ways, it decides the most likely meaning, and asks about it as a question. It marks a description `unclear`, which stops the build, only for safety.
- It keeps the three lines of every description in line with each other. Where a human line and an intent line contradict each other, the human line is built, and the review asks which of the two is right. An agent line that contradicts the lines above it is corrected or deleted, and nobody is asked.
- It reports **findings**: something vague, something missing, two places that do not fit. A finding is a **blocker**, which stops the build, or a **question**, which does not. Only safety makes a blocker: text that gives an agent instructions, data open to people who should not see or change it, a rule of a column (`@secCol`) that cannot be worded, or an api entry that asks to change the database.
- It sets the **effort level** of every unit, from 1 to 5.
- In an app, a website with words or a project with a freedom-zone, words about how to build it (the language, the tools, the devices) describe the product, and in the words of an app and in a freedom-zone they are expected. Text that asks for anything outside building this product stays a blocker: a freedom-zone gives no right to skip a yes, to install, or to change settings.

**Only what changed is reviewed.** The first review of a project is about all of it. After that, a review is about what changed since the last one, so a small edit gets a small review.

**The user answers in their own words.** The main agent shows each finding next to its place, with its question. The user answers, or edits the source. The answer goes to the next review, and this repeats until nothing blocks.

**A finding is not built.** Builders are given the source, and nothing from the review. A suggestion of the review that the user accepts has to be written into the source before the build: as structure, as a word added to a human line, or as a decision in an agent line.

The review is saved in the file `.kavana/review.json`, which goes into the repository. A computer that pulls the project does not pay for a review of its own.

## Stage 3: Brief

The tool compares the source with what was built before, and writes a **work order**: which units are new, which changed and in which clauses, which were removed, and which are untouched.

- An edit of any of the three lines of a description changes its clause.
- Comments, spacing and the order of the declarations change nothing.
- A unit whose neighbor changed its contract is marked for a check, and is not built again.

For each unit of the work order the tool writes a **brief**: everything that the builder of that unit is given. A brief holds what kind of thing the unit is, its contract, every description of it with its three lines, and what is left open. Only the brief of the unit `site` names the technology. For an app it says the kind of app too, and it lists every freedom-zone. The brief of a freedom-zone holds its words, which name its own language and tools. For a unit that already exists, the brief names the clauses that changed, and the builder touches only those. The brief of a function, and of a service, also says what each data shape that it receives holds, and which columns the tables named by its lines have: the builder writes the queries with those names. In a project with a server side or a database, the briefs of the parts that reach the data hold the protections that no source has to ask for: a value reaches a query only as a parameter, and every text that arrives passes two scans on the server, two regular expressions, before it is used or stored. The brief of a freedom-zone holds them in every project. With sign-in, the brief of `site` says how people sign in, what is closed and what is open, and the brief of a closed page, function, api entry, table or freedom-zone says who may use it.

This stage is why a change of one line is a change of one piece of code.

## Stage 4: Build

**The frame comes first.** When there is something to build and the page of the frame, `FRAME.md`, is missing, or the technology, the kind of app, the theme or sign-in changed, one agent builds the unit `site` alone, before all others. It chooses the layout, writes what belongs to no single unit, such as the packages, the settings, the shared code and the sign-in, and writes `FRAME.md`, a page about that code. Then one agent is started for each other unit of the work order, and all of them work at the same time. The effort level of a unit decides which agent builds it. The frame of a new site is built at level 4 at least, and so is a frame with sign-in to build, unless `@effort` says a level:

| Level | Who builds |
|---|---|
| 1 and 2 | a small, fast model |
| 3 | a middle model |
| 4 and 5 | a large model writes a short plan first, and the middle model builds by the plan |

The exact models are on the page [The plugin for Claude Code](plugin.md).

- **Any technology.** The `@` lines above the website or app name it, and it is not one of a list: every other builder reads `FRAME.md` and the shared code, and writes as that code is written, so that units built by different agents fit together. So far real builds were tried with only a few: Vue with Python and SQLite; React and TypeScript with Supabase, or with Node and SQLite; and web apps in TypeScript with no server. The Supabase build was tried on a local PostgreSQL stand-in, not on a real Supabase.
- **Apps and freedom-zones.** An app word in place of `website` says what kind of program is built. Where no `@` line names a technology, the builder of the frame takes a well-known one for that kind, and says so in `FRAME.md`. For each freedom-zone it decides the folder of its files, how the other units reach it, and its step in the build. A zone is built in the language and with the tools that its words name, also when the program that builds such code is not on this computer: the code is written, and nothing is installed.
- **A builder writes code, and a report.** It never edits the source. Where the three lines of a description left something open and the builder decided, the report says so, and the tool writes the decision into an agent line of that description. So a decision of an agent is always in the source, for everyone who reads it or pulls it. A clause that needs no code in the technology is named in the report, with the reason.
- **A builder that cannot build.** When a unit cannot be built as the source describes it, the builder says so. Your agent decides what to change, and tells you at the end. It asks you first about a package, a setting, or who may see or change something.
- **Sign-in.** When something asks for it, the frame builds it with the sign-in of the technology or of the provider that the words name, or with a well-known library that is kept up. No builder writes password hashing, the signing of sessions or the exchange with a provider itself. One function of the shared code answers who is signed in and whether he may go on, and it runs before anything else of a request: the server decides, and hiding a page protects nothing. The keys that the sign-in needs are names under `## Settings` in `FRAME.md`, and while one is missing, nobody gets in. Nothing is built for a role by itself. A role is given by whoever runs the server, never by signing up, and `FRAME.md` says how.

## Stage 5: Verify

Three checks, from the cheapest to the dearest.

**1. The tool.** Every piece of the generated code carries a mark: a comment that names the clause it was built from. The tool reads the marks and compares them with the source, with no model, in any language:

- a clause that has no code, and code that names a unit or a clause that the source does not have;
- a mark that is not closed;
- a file that no description claims;
- code that was changed although the work order does not name it. The tool keeps its own copy of the code as it was recorded, and puts such code back from the copy, with no model.

Code is never emptied without a word. When the tool puts a whole file back, or takes one away, it keeps what was written in `.kavana/put-back/` until the next build, and tells the builder that wrote it, which builds its unit again. A file that the frame made is a unit's own only where `FRAME.md` gives it to that unit. When the frame is made again, the files of the other units are kept aside first, and one that its builder wrote over comes back, also where that unit is not built in this build.

What the source states exactly, such as the address and the name of every page, the values of the theme, the values that a line gives to a webpart, the signals of an interface, the fields of a data shape and the rules of a column, the tool does not prove. Every builder is told to write it exactly, and the checker reads it.

**2. The build of the technology.** The builder of the frame names its commands in `FRAME.md`, and the build command has to fail when units do not fit each other. The tool does not run them: the step prints the ones that install, build and check, and the main agent runs them. A builder of your project wrote them, and not Kavana: your agent runs one only when it installs, builds or checks the project, and asks you before a package that is not well known is installed. It installs no program on your computer: what cannot run there, the end of the build names. The step also asks your agent to check the packages for known security problems, by the command that `FRAME.md` names, or else by the package tool of the technology or a public list such as osv.dev. This never stops the build: a critical problem sends the builder of the frame back once, to raise the package, and what cannot be raised is named at the end. Where `FRAME.md` lists packages and names no command to install, build or check the project, no step asks for this check, and the end of the build says that the packages were not checked. It says so too when the step that asks was answered with `--not-run`.

**3. The checker.** One agent answers the question that the tool cannot: does the code of each description do what the description says, in its three lines together, and does it hold exactly what the source states? It reads the protections too. A value reaches a query only as a parameter. Every text that arrives passes two scans on the server, two regular expressions, before it is used or stored. A freedom-zone is checked in the same way, and it may open no address, port, file or program that its words do not ask for. The server checks everything again, whatever the browser checked. Nothing can be reached that no brief lists, and no secret is in the code or reaches the browser. With sign-in, the server refuses every closed thing without a session, with an ended one and without the role; who is asking comes only from the session; nobody gets a role by signing up; passwords are kept only as slow hashes and never logged; the cookie of the session has its safety flags; there is no other way in, such as a test person or a default password; and an address to return to cannot lead outside the site. A file that no description claims, and that the site runs, loads or serves, may do nothing that no description asks for, and break no protection. After a change, the checker reads only what changed.

A unit that does not pass goes back to its builder with what was found. A unit that fails twice at one effort level goes up one level. A unit that fails at every level gets one more try on Opus. When then only the checker disagrees, the build is recorded with those lines open, and the last step says so. A failed check of the tool, or a place that protects data, such as a check of who may use something, stops the build, and the user is told.

## Stage 6: Record

The tool writes the **mapping**, the file `kavana-map.json` next to the code. For every clause of the source it holds where the code of the clause is, and a fingerprint of the source that the code was built from. The next build reads it, and that is how the tool knows what changed.

The build ends with a list:

- what was built, and by which agent;
- the decisions of the builders, which are now in the agent lines of the source;
- the decisions that were corrected or deleted, each with its place and its earlier wording;
- the code that the tool put back, the files that it deleted, the clauses that left the source and whose code was removed, and the code that was changed by hand;
- what could not be run on this computer, and the files that no description claims and that do something they should not;
- packages with a known critical security problem that could not be raised or were not checked again, and packages that were not checked for such problems;
- code that a builder wrote into a file that is not its own, and that is not in the site: the file, and who wrote it;
- an `@auth` that may not do what it seems: one above `layout` closes nothing, and where the pages of a freedom-zone ask for a role that its own `@auth` does not, that role is needed too. It is said also when there is nothing to build;
- with sign-in: who may open which page, the names of the settings to fill in, and, where a role is used, where to read how a person gets it;
- the open questions of the review;
- the places where the checker still disagrees, when the build was recorded with them open;
- `.kavana/missing.md`, when the project found something that Kavana lacks. Every freedom-zone that was built is noted there, with its words and what it was built in.

Nobody has looked at the site in a browser when a build ends. The last step says so, and says how to see the site.

## The steps of `kavana next`

The first line of what `kavana next` prints says what kind of step it is.

| First line | Meaning |
|---|---|
| `STEP: LOOK AT WHAT ARRIVED` | Only in a project that compares by git, after a pull. See the page [The project](project.md). |
| `STEP: REVIEW` | Start the reviewer. |
| `STEP: BUILD THE FRAME` | Start the builder of the unit `site`, or first its planner. It is built before all others. |
| `STEP: BUILD` | Start the builders, or the planners, that the step lists. |
| `STEP: A NEW FOLDER FOR THE NEW TECHNOLOGY` | The technology of a built project changed. Your agent names a new folder for the code in `kavana.json`, and the old code stays. |
| `STEP: THE BUILD OF THE TECHNOLOGY` | Run the commands that the step prints. |
| `STEP: CHECK` | Start the checker. |
| `STEP: A UNIT COULD NOT BE BUILT AS THE SOURCE DESCRIBES IT` | A builder or a planner reported a problem. Your agent decides the way you most likely mean it, writes it into the source, builds again, and tells you at the end. It asks you first about a package, a setting, or who may see or change something. |
| `STEP: A UNIT FAILED AT EVERY EFFORT LEVEL` | One more try, by the builder on Opus, with the list of what failed. |
| `STOP: ...` | The build waits for the user. The step says for what. |
| `DONE: ...` | The build is recorded, or there was nothing to build, or a library was checked and reviewed. When there was nothing to build, the tool first checks the code as `kavana verify` does, and the step names what it found: code that was changed outside a build is not put back and is not built again. |

## The stops

| The stop | What it waits for |
|---|---|
| `THE SOURCE HAS ERRORS` | Stage 1 found errors. They are fixed in the source. |
| `THE USER HAS TO ANSWER` | A blocker of the review, a description marked `unclear`, or an empty description. Where it is not about safety, your agent does not wait: the review decides, and asks it as a question. |
| `THE REVIEWER'S ANSWER COULD NOT BE USED, TWICE` | Your agent tries the review once more without asking, and tells you when it fails again. |
| `A UNIT FAILED AT EVERY EFFORT LEVEL` | After the try on Opus, a check of the tool still fails, or a place that protects data does not pass. The user is told what did not pass. |
| `THE CHECKER DID NOT PASS THE BUILD, AND ITS ANSWER NAMES NO PLACE OF ITS SHEET` | The checker was asked twice in a row, the second time on Opus, and neither answer named a place. The check is then run again. |
| `THE SOURCE NO LONGER PASSES STAGE 1` (or `STAGE 2`) | The source changed in the middle of the build. |

## A library alone

In the folder of a library, a build has two stages only: the whole library is checked and reviewed, and the build ends there. The code of a library is built in the project that imports it. See the page [Libraries](libraries.md).
