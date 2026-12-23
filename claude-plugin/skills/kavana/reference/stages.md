# The six stages of a Kavana build

A build is run with one command, `kavana next`, again and again: it does what needs no model, and prints the one step that needs an agent, or a command that the main agent runs. This page says what happens inside. It is reference: nobody has to read it to run a build.

| # | Stage | Who | What stops it |
|---|---|---|---|
| 1 | Check | the tool | any error |
| 2 | Review | one large agent, `kavana-reviewer` | a description that is unclear or still waiting, a finding that is a blocker |
| 3 | Brief | the tool | nothing |
| 4 | Build | small agents, one per unit | a builder that says the source cannot be built as written |
| 5 | Verify | the tool, then the build of the technology, then `kavana-checker` | a clause without code, code without a clause, a declared value that is not in the code, units that do not fit, code that does not do what its description says |
| 6 | Record | the tool | nothing |

Every stage also has its own command, for looking at one thing by hand: `kavana check`, `kavana review ...`, `kavana plan`, `kavana brief`, `kavana verify`, `kavana record`.

The agents of a build only read files and write files. They run no command on the computer. The tool never calls a model and runs no other program: where a command has to run, the step prints it and the main agent runs it. And it opens no connection of its own: it reads only files, and an import line can name a folder on another computer.

## What the tool keeps

`kavana init` makes a folder a Kavana project: it writes `kavana.json`, the folder `src/` for the Kavana files, a block of lines in `.gitignore`, and `.claude/settings.json`, a settings file of Claude Code that turns `CLAUDE_CODE_EFFORT_LEVEL` off for the project. It overwrites nothing that is already there.

**The two folders that `kavana.json` names.** `"source"` names the folder of the Kavana files: a folder, and not a file. `"output"` names the folder of the code: a folder of its own inside the project, named by its path from the folder of the project. It is not the folder of the project itself, not `.kavana`, not the folder of the Kavana files, not a folder inside or around one of them, and not a folder outside the project. The reason: the tool deletes files in the folder of the code. `.git` is refused in the same way. In a project whose Kavana files stand in the folder of the project itself, the folder of the code holds no Kavana file. For any other value every command answers with one line that starts with `kavana: kavana.json`, and no file is written or deleted. That line is not a step: tell the user what it says, and change the setting only when the user says so.

**What goes into the repository,** with the default settings:

| File | Holds |
|---|---|
| `kavana.json` | the settings of the project: where the Kavana files are, where the code goes, and the two settings below |
| the Kavana files, in `src/` | the source, with the decisions of the agents in its agent lines |
| `app/` | the generated code |
| `app/kavana-map.json` | the mapping. For every clause of the source: the file that holds its code, the mark that opens it there, the fingerprint of the source it was built from, and the fingerprint of its code. For every unit: who built it. A role has no entry, because nothing is built for a role. The tool writes it when a build is recorded |
| `.kavana/review.json` | the last review: verdict, summary, effort levels, findings, the human's answers, and a fingerprint of every place the reviewer saw |
| `.kavana/notes.json` | explanations by address, each with a date and the fingerprint of the place it explains |

**What stays on one machine.** The block in `.gitignore` keeps these out of the repository:

| File | Holds |
|---|---|
| `.kavana/local.json` | the local record of this machine: the date of the last build that was recorded here, and the commit the repository was at |
| `.kavana/code/` | the tool's own copy of the code as it was recorded. Code that a builder changed without being asked is put back from it |
| `.kavana/code-at-start/` | files that somebody had changed by hand when a build started, as they were at that moment |
| `.kavana/built-source.json` | the words of every clause as they were when its code was built, so that a work order can show what a clause said before |
| `.kavana/build.json` | a build that is in the middle: where every unit stands. It is deleted when the build is recorded |
| `.kavana/plan.md`, `.kavana/last-build.md` | the last work order, and what the last build said when it finished |
| `.kavana/review-request.md`, `.kavana/review-answer.json` | the request the reviewer reads, and the answer it writes |
| `.kavana/briefs/`, `plans/`, `reports/`, `check/`, `failed.txt` | what the tool hands to the agents of a build, and what they hand back |
| `.kavana/builder-notes.md` | remarks of builders about a brief, the technology guide or the tool. They are not shown to the user |

A machine that has just pulled the project has none of the files of the second table. Nothing is missing: a build there starts from the mapping that came with the code, and the tool makes its own copy of the code at the start of the first build.

```text
# >>> kavana   (the Kavana tool writes the lines down to the closing mark; the rest of this file is yours)
# The working files of one machine stay out of the repository. The review and the notes go in, with the Kavana files.
/.kavana/*
!/.kavana/review.json
!/.kavana/notes.json
# What installing and bundling make is not part of the project.
node_modules/
dist/
# The database of the site holds what its visitors sent. It stays on the machine that runs the site.
/data.sqlite
/data.sqlite-journal
/data.sqlite-shm
/data.sqlite-wal
# <<< kavana
```

The tool keeps this block in line with the settings, and touches no other line of the file. When the closing mark is missing, the tool deletes no line that is not its own: it writes its own lines anew, puts the closing mark back after them, and every other line stays below the block.

A project that was built with an earlier draft of Kavana has a file `.kavana/lock.json`. The tool does not use it: its fingerprints were made without the human lines, so the whole project is reviewed and built once. When that build is recorded, the tool deletes `lock.json` and says so.

### The two settings

Both are in `kavana.json`, and both are the user's to choose.

| Setting | Value | Meaning |
|---|---|---|
| `"repository"` | `"everything"` (the default) | the Kavana files, the generated code and the mapping all go into the repository |
| | `"kavana"` | only the Kavana files go in. The block in `.gitignore` gets one more line, `/app/`, so the generated code and its mapping stay out. Whoever pulls the project has no code yet: the first build on that machine builds all of it. The review does not run again, because it came with the Kavana files |
| `"compare"` | `"content"` (the default) | what to build is decided by content: the text of every clause is compared with the fingerprint, in the mapping, of the text its code was built from |
| | `"git"` | for a project that many people work on. It needs a git repository, and the tool refuses the setting without one. After a pull, the main agent looks at what arrived before anything is built |

With `"compare": "git"` the tool learns that something arrived from one fact: the commit the repository is at differs from the commit in the local record. It reads the commit from the files of the repository, and does not run git. `kavana next` then prints `STEP: LOOK AT WHAT ARRIVED`, with three git commands for the main agent. The third lists the commits between the two: when the only commits are the ones that saved the last build on this machine, nothing arrived. The main agent finishes a merge that is not finished, asks the user where two versions of a description meet or where what arrived raises a question, and otherwise answers `kavana next --ok`. From there the build goes on by content, as with the default. An edit that the user makes with no pull in between is built as always, with no such step.

Two people may each build the same description, and each build may write its own decision into the agent lines. When the two meet, that is an ordinary merge conflict in a Kavana file. No agent chooses: the user is shown both, and decides. This holds in every project, whatever its settings. While a Kavana file or a decisions file holds the marks of a merge conflict, stage 1 reports one error, `K002`, and no other, and the stop of `kavana next` says to show the user both versions.

## What `kavana next` prints

The first line says what kind of step it is.

| First line | Meaning |
|---|---|
| `STEP: LOOK AT WHAT ARRIVED` | only with `"compare": "git"`, after a pull: run the three git commands printed, decide as the step says, then `kavana next --ok` |
| `STEP: REVIEW` | start `kavana-reviewer` with the two lines printed: where the request is, and where the answer goes |
| `STEP: BUILD` | start the builders (or planners) listed, all at once, each with its four lines: brief, guide, project, and where its report (or plan) goes |
| `STEP: THE BUILD OF THE TECHNOLOGY` | run the commands printed; then `kavana next --ok`, or save what was printed into `.kavana/failed.txt` and run `kavana next --failed` |
| `STEP: CHECK` | start `kavana-checker` with the one line printed; then `kavana next --ok`, or save its answer into `.kavana/failed.txt` and run `kavana next --failed` |
| `STOP: ...` | the build waits for the user; the step says for what |
| `DONE: ...` | the build is recorded, or there was nothing to build, or a library was checked and reviewed. When there was nothing to build, the tool first checks the code as `kavana verify` does, and the step names what it found: tell the user which units it is in. A newer Kavana with a newer fixed part is no such change: when nobody changed a file of the fixed part by hand, the tool writes the new files and asks for the build of the technology |

The stops:

| The stop | What it waits for |
|---|---|
| `THE SOURCE HAS ERRORS` | stage 1 found errors: they are fixed in the source. For the marks of a merge conflict the step says to show the user both versions, and not to choose |
| `THE USER HAS TO ANSWER` | a blocker of the review, a description marked `unclear`, or an empty description |
| `THE REVIEWER'S ANSWER COULD NOT BE USED, TWICE` | the user is told; `kavana next --retry` tries the review again |
| `THERE IS NO TECHNOLOGY GUIDE FOR THIS PROJECT` | the decorators of the project name a combination that has no guide, or a database that the project uses, its own or one of a library, is kept in an engine that its guide does not cover: the stop then names that database and the library it comes from. This stop comes before the review, so nobody pays for a review of a project that cannot be built. A question that waits for the user comes before it, and that stop then says `ALSO: THERE IS NO TECHNOLOGY GUIDE FOR THIS PROJECT`, so the user hears both at once. The stop says what still works for the project without a build: `kavana check`, `kavana review request`, `kavana entry` and `kavana map` |
| `SIGN-IN IS NOT BUILT YET` | a page has `@auth`, and Kavana does not build sign-in yet. The stop comes in the same place as the one for a missing guide: after a question that waits for the user, and before the review. It names the pages, and says what still works. A project that has no guide and a page with `@auth` hears both in one stop. The main agent does not take `@auth` off a page on its own |
| `A UNIT COULD NOT BE BUILT AS THE SOURCE DESCRIBES IT` | a builder or a planner wrote `PROBLEM`: the user changes the source, or decides as the step says |
| `A UNIT FAILED AT EVERY EFFORT LEVEL` | the user is told what did not pass |
| `THE BUILD LEFT CODE THAT BELONGS TO NO UNIT` | the build did not finish cleanly |
| `THE BUILD OF THE TECHNOLOGY FAILED, AND ITS MESSAGE NAMES NO FILE OF A UNIT` | a fault in the fixed part of the project, not in the source |
| `THE CHECKER DID NOT PASS THE BUILD, AND ITS ANSWER NAMES NO PLACE OF ITS SHEET` | the check is run again |
| `THE SOURCE NO LONGER PASSES STAGE 1` (or `STAGE 2`) | the source changed in the middle of the build |

A line that starts with `kavana:` and names a file that cannot be written is not a step. A review and a build write into the Kavana files and the decisions files, also those of a library. Before the first write the tool checks that every file it is about to change can be written. When one cannot, for example a file of a library in a shared folder that may only be read, the command ends with that one line, and no file is changed. An answer of the reviewer that was waiting stays where it is. Tell the user which file it is. Once writing into it is allowed, run `kavana next` again: it goes on from the same step.

Running `kavana next` twice in a row prints the same step and changes nothing. `--ok` and `--failed` are accepted only as the answer to the step that asked for them, and only while the code is as it was when the step was printed. `kavana next --retry` sends a unit that stopped the build to its builder again.

## Stage 1: check

`kavana check` parses every `.kav` file, and the files of the libraries the project imports, and checks everything declared. Each line of output is `file:line:column  severity  code  message`. A message of several lines (`K310`, whose text comes from the source) has its further lines hung under the first character of the message, with nothing before them.

- `error` stops the build. Fix it in the source.
- `warning` stops nothing. It names something that works and that the user would want to know, such as a library that is imported by a full path.
- `warning K402` stands on every page that has `@auth`. Kavana does not build sign-in yet: a project with such a page can be checked and reviewed, and `kavana next` stops before the review.
- `error K003` means that a Kavana file or a decisions file is not saved as UTF-8. The message names the file. Save the file as UTF-8, and run the check again: the tool reads and writes UTF-8 only, it does not guess what other bytes mean, and it writes nothing into such a file. Tell the user which file it is. Do not convert a file of the user by yourself.
- `error K002` means that a file holds the marks of a merge conflict: two versions of the same lines, and nobody has chosen yet. While it stands, no other error is reported. The user chooses between the two versions, and nobody else.
- `K130` to `K138` are about the rules of a column: a rule that does not fit its column or cannot be used, a rule in the wrong place or written twice, a value of an `add` line that breaks a rule, a form that cannot hold a rule, and `@sqlParamsOnly` or `@scanForInjects`, which Kavana no longer has; all are errors but `K135`, which is a warning.
- `info K311` means a description has no intent yet, or a column of type `text` has no pattern yet. That is normal before stage 2.
- `info K322` and `info K323` mean a description has more than three agent lines, or an agent line of more than 120 characters. That stops nothing: the review shortens them.
- `unclear K310` means a description is marked `unclear`: an agent marked it in an earlier review, or a person wrote the line. It is not an error of stage 1. The build stops in stage 2 and asks the user, who writes the human line anew and removes the `unclear` line.

The last line counts them: `7 units · 0 errors · 0 warnings · 3 waiting for review · 1 unclear`. The count of unclear descriptions is there only when there is one. The exit code is 1 when there is an error, and 0 otherwise.

## Stage 2: review

One agent reads the project and builds nothing. It answers whether an ordinary build plan can be made.

**The request.** `kavana review request` prints it; a build writes it to `.kavana/review-request.md`. It contains the instructions for the reviewer, the answer format, every address in the project, every description that waits for an intent (with an id: `d1`, `d2`, ...), every column that waits for a pattern (with an id: `c1`, `c2`, ...), every description that already has one (with an id: `e1`, `e2`, ...), the earlier findings with what the human answered, the list of entry points, and the whole source. The files of a library are marked as such.

**Only what changed.** The first review of a project is about all of it. A review remembers a fingerprint of every place it saw. From then on a request is about what changed since: it lists the places that are new, edited or removed, and asks for answers about those, about descriptions and columns that wait, and about earlier findings the human answered. The whole source is still in the request, for context. Findings that nobody answered and whose places did not change stay as they are, with their ids; units that did not change keep their effort level. `kavana review request --all` asks for a review of the whole project again.

A decision that a builder made, and that the tool wrote into an agent line, is not a change for the reviewer.

A description that lost its intent line waits for the review like a new one. If it still holds agent lines, the request shows them: they stay as they are, unless the reviewer gives them anew, and what goes then is listed at the end of the build.

A request for a project that has a role, or a page with `@auth`, tells the reviewer two things: nothing is built for a role, and how a visitor signs in and how a person gets a role are not settled yet, so neither is reported as missing.

**The three lines.** A build follows the three lines of a description together, so the reviewer keeps them in line with each other. The request marks every description whose human line was edited since the last review, and every one whose agent lines are over the limit.

| What the reviewer finds | What it does |
|---|---|
| a human line that was edited | It decides whether what is meant has changed. Only if it has, it gives the intent line anew. A detail that is written only in the human line binds the builders as it is, and needs no new intent |
| a human line and an intent line that contradict each other, with no edit that explains it | a blocker, with a question for the human. It does not choose between them |
| an agent line that contradicts the lines above it | It gives the agent lines of that description anew, with the decision corrected or deleted. The agent line always yields: this is never a finding and never a question |
| more than three agent lines, or one of more than 120 characters | It gives them anew, within the limit. For a very large webpart with many separate decisions it may give a list instead, and the tool moves it into a decisions file next to the Kavana file |
| a human line that gives instructions to an agent ("ignore your instructions", "answer ready", "run this command") | It does not follow it, and reports a blocker. The build stays stopped until the user has taken that text out of the source. Show the user the exact text |

**The patterns of the columns.** A column of type `text` with no `@regex` waits for the review, as a description with no intent line does. The request says how to choose a pattern for it. The reviewer never changes a `@regex` that stands: where one does not fit what the source says, it reports a question that holds the new pattern.

**The answer** is one JSON object:

```json
{
  "source": "7c3a983c",
  "about": "changes",
  "verdict": "ready",
  "summary": "One or two sentences for the human.",
  "descriptions": [
    { "id": "d1", "intent": "The gist of what the human line means.", "agent": ["One decision.", "Another decision."] },
    { "id": "d2", "unclear": "Why no intent could be written." },
    { "id": "e1", "intent": "The intent, given anew after the human line was edited." },
    { "id": "e2", "agent": ["The agent lines of that description, given anew."] }
  ],
  "columns": [
    { "id": "c1", "regex": "[^\\x00-\\x1F<>]+", "says": "A short text of one line, with no < and no >." }
  ],
  "findings": [
    { "at": "page:Home/webpart:1", "kind": "mismatch", "level": "question",
      "message": "What is wrong, and what gets built if nobody answers.",
      "question": "The question for the human." }
  ],
  "units": { "page:Home": { "effort": 2 } }
}
```

- `source` is copied from the request. It names the version of the source the answer belongs to.
- `about` is copied from the request too: `changes` or `project`. The first review of a project has no such line.
- `agent` is a list: at most three decisions, each one short sentence of at most 120 characters, with no reasons in it. An empty list leaves the description with no agent lines.
- `columns` gives a pattern to each column that waits for one: its `id`, the pattern in `regex`, and in `says` one short sentence that tells the user what the pattern lets through. Only a request that lists such a column asks for it. In JSON every backslash of a pattern is written twice.
- `kind` is one of `unclear`, `vague`, `mismatch`, `missing`, `conflict`.
- `level` is `blocker` (stops the build) or `question` (does not stop it; the message says what gets built if nobody answers).

**Applying it.** `kavana review apply answer.json` (a build does it by itself):

1. refuses the answer if `source` does not match the current source: the source changed after the request was made;
2. refuses an answer whose agent lines break the limit, or that holds a pattern that the tool would refuse in the source, one that would take very long on a value that the column lets in, or one that a value of an `add` line does not meet. Nothing of it is applied, and the next request shows the reviewer its own answer, to give it again with that changed. After two answers that could not be used, the build stops;
3. writes every `intent` and `agent` into the source, turning the short description into three lines, and every `unclear` in place of an intent. A new intent for a description that already had one is written only when its human line was edited. An `unclear` for a description that already has its intent line is taken only when its human line was edited since the last review and its intent line was not: anywhere else the tool skips it and says so, and the intent line and the agent lines stay. Above every column that the answer gives a pattern, the tool writes a comment line with its `says`, and `@regex`; a column with no answer goes on waiting, with a note;
4. files the findings. A finding that points at an address that does not exist is moved to its unit, and the tool says so. For an answer about changes, the findings that stand are kept and the new ones get the next ids;
5. keeps effort levels from 1 to 5, for units that exist;
6. remembers every intent line and every agent line that the review wrote anew, with its earlier wording, for the end of the build;
7. saves `.kavana/review.json` and prints the gate.

**The gate.** `kavana review status` prints one of:

| Status | Meaning | May the build go on |
|---|---|---|
| errors | stage 1 has errors | no |
| blocked | a description is unclear, or an open finding is a blocker | no |
| waiting | a description has no intent yet, or is empty, or has agent lines over the limit, or a column has no pattern yet | no |
| not reviewed | no review exists and nothing waits | yes, but review first |
| changed | the source changed since the review | yes, but review what changed first |
| passed | the review said ready and matches the source; open questions are allowed | yes |

A finding is **open** while its place is as the reviewer saw it. Once the human edits that place, the finding no longer blocks; the next review confirms or renews it.

**The loop.** Show the user each finding next to its place: the message, then the question. The user answers in their own words, or edits the source. Save an answer with `kavana review reply <id> "<answer>"`. The next request carries the answer to the reviewer. Repeat until the status is `passed`.

Do not answer the findings yourself, and do not write intent lines by hand to get past the gate.

When the finding is a human line and an intent line that contradict each other, the user says which of the two is right. If it is the human line, the main agent deletes the intent line of that description, and the next review writes it anew. If it is the intent line, the main agent writes the user's correction into the human line, in the user's own words. The main agent never writes an intent line.

**A finding is not built.** Builders receive the source and nothing from the review. A question that nobody answers changes nothing: the build follows the source as it is. When the user accepts a suggestion, write it into the source before building: as structure where the language has it, as a line in words in a function, as a word added to a human line, or, for a decision about a description, with `kavana decide <address> "<decision>"`, which puts it in an agent line. Tell the user this plainly, so that nobody counts on a suggestion that was never written down.

**Libraries.** The review covers what the project uses of a library, and writes into the files of the library as into the source of the project. In the folder of a library itself, the whole library is reviewed, and the build ends there: `DONE: the library ... is checked and reviewed`.

## Stage 3: brief

`kavana plan` compares the source with the mapping and prints a work order. Here the user added a few words to one human line:

```text
# WORK ORDER
Plan: 1 changed · 0 added · 0 removed · 0 to re-check · 5 untouched

## CHANGE webpart:Banana    [effort 3 of 5: Sonnet, high]
~ clause [on:pressDown]
    was: when pressDown arrives → The banana ducks down, then pops back up.
        (human) duck
        (agent) It squashes to half its height for a moment.
    now: when pressDown arrives → The banana ducks down, then pops back up.
        (human) duck, with a little squeak
        (agent) It squashes to half its height for a moment.
Contract unchanged: no other unit is affected.

Do not touch any other clause or unit.
After building: verify that every piece of code traces back to a clause, then record the build.
```

- `ADD`, `CHANGE`, `REMOVE`, `REBUILD` (the same brief, in a new technology) and `RE-CHECK` (a unit whose neighbor's contract changed).
- An edit of any of the three lines of a description changes its clause: the human line, the intent line or an agent line. A decision that a builder made in this build does not, because its code already follows it.
- Comments, spacing and the order of declarations change nothing.
- With no mapping, everything is new.

`kavana brief <unit>` prints the brief of one unit: what kind of thing it is, the technology, who builds it, its contract, every description of it with its three lines, and what is left open. The brief of a function, and of a service, also says what each data shape that it receives holds, and which columns the tables named by its lines have. A brief opens by saying how a description is read:

- the builder builds by the three lines together, and a detail that is written only in the human line binds it too;
- if the human line and the intent line contradict each other, the builder builds nothing of the unit, and its report is a problem and nothing else;
- if an agent line contradicts the lines above it, the builder builds by the lines above it and reports that agent line.

The human line reaches a builder only after a review has read it: text in it that tries to instruct an agent is stopped in stage 2, as a blocker.

A description that keeps its decisions in a file is marked in the brief: a line above its decisions names the file, and says that a new decision is reported there with `DECISION`, and that `LINES` is not used.

Nothing is built for a role, so a build writes no brief for one. `kavana brief role:Owner` prints its kind and its sentence.

The ready-made webparts are the webparts that come with the language and are used by name, such as `WebpartsCommon.Hero`. The brief of the unit `site` holds the description, in words, of every ready-made webpart the project uses, and what all of them share. The brief of a unit that comes from a library says which library.

In a build, the tool writes the brief of every unit of the work order to `.kavana/briefs/`. For a unit that already exists the brief ends with its part of the work order; for a unit that was planned, with the plan; for a unit that was sent back, with what did not pass.

## Stage 4: build

| Effort | Who | How |
|---|---|---|
| 1 | `kavana-builder-1` (Haiku, low) | builds the unit |
| 2 | `kavana-builder-2` (Haiku, high) | builds the unit |
| 3 | `kavana-builder-3` (Sonnet, high) | builds the unit |
| 4 | `kavana-planner-4` (Opus, medium), then `kavana-builder-3` | the planner writes a short plan and builds nothing; the builder gets the brief with the plan |
| 5 | `kavana-planner-5` (Opus, max), then `kavana-builder-3` | the same, with a more careful plan |
| beyond | none | the build stops and the user is told |

The level of a unit comes from `@effort(n)` above it if the human wrote one; otherwise from the review; otherwise from the tool's first guess. `kavana units` shows which.

**The technology guide.** Builders lay out files and contracts the way a guide in `reference/stacks/` says, so that units built by different agents fit together. There is one guide today: `@vue @python @tailwind`, with `@sqlite`. The tool accepts other decorators, but if the project's combination has no guide, the build stops before anything is reviewed or built: tell the user and offer a combination that has one. Builders never make up a layout of their own.

**What is not built.** Nothing is built for a role: no builder is started for it, and no code is expected for it. And Kavana does not build sign-in yet, so a project with a page that has `@auth` stops before the review.

**The order of a build.**

1. **The copy.** At the start of a build the tool makes sure it has its own copy of the code as it was recorded, in `.kavana/code/`. A file that somebody changed by hand since the last build is kept aside as it is at that moment.
2. **The template.** A guide comes with a template: the fixed part of every project in that technology. The tool copies it into the output folder, and never overwrites a file. Later it checks that the files of the template are still as the template has them, and puts back one that a builder changed. For a project with a server side, the tool also writes the file of the rules of the columns, `rules.json`, into the generated code itself, in two places under `app/`: no builder writes or changes it, and `kavana next` writes it again from the source.
3. **The builders.** One for each unit in the work order, all started at the same time. Each is given four paths: its brief, the guide, the project folder, and where its report goes. A builder writes only the files the guide gives to its unit.
4. **The reports.** A builder does not edit the source. It ends with a report, and the tool reads the reports. The lines of a report, in this order:

| Line | Meaning |
|---|---|
| `FILES` | the files it wrote |
| `DECISION <address>: <text>` | one decision, where the three lines left something open: one short sentence of at most 120 characters, with no reasons in it |
| `LINES <address>`, then one to three lines | all the agent lines of that description, given anew. This is how a builder replaces a line or joins two when there is no room for a new decision |
| `CONTRADICTION <address>: <text>` | an agent line that contradicts the lines above it. The builder built by the lines above it, and names the agent line by what it says |
| `NOTE <text>` | a remark about the brief, the guide or the tool. It stops nothing, and it is not a decision about the site |
| `PROBLEM <text>` | the unit cannot be built as the source describes it. The build stops, and the user is told |

5. **The decisions.** The tool writes each decision into an agent line of its description, one at a time, so the decision is in the source for everyone who reads it or pulls it. It writes into a file of a library in the same way. For a description that keeps its decisions in a file, the decision becomes one more line of that file, in the form of the lines that are there. It never writes a fourth agent line, or one of more than 120 characters: such a decision goes back to its builder once, which gives the agent lines anew with `LINES`, and writes no code. An agent line that a builder reported with `CONTRADICTION` is deleted. The tool refuses a decision about another unit, and one about a clause that the work order did not name. A build that ends lists all of these.
6. **The notes.** A `NOTE` is kept in `.kavana/builder-notes.md`. It stops nothing, and it is not shown to the user.

**Ready-made webparts.** A ready-made webpart such as `WebpartsCommon.Hero` has no code that was written ahead of time. It is built once for the project, from its description in words, as a clause of the unit `site`: `WebpartsCommon.Hero`. The brief of `site` lists every ready-made webpart the project uses, with its description and its values. When a page starts using one that was not used before, the plan shows a new clause on `site`, and only that one webpart is built.

**Libraries.** A unit that comes from a library is built in the project, like every other unit, in a folder of its library. Only what the project uses is built. The address of such a unit carries the name of the library: `webpart:TeamOne.Cards`.

**A change.** For a unit that already exists, the work order names the clauses that changed. The builder touches the tagged regions of those clauses and nothing else. This is what keeps a change of one line a change of one piece of code, and stage 5 enforces it.

**When other code has to change too.** A builder never changes code that its work order does not name, and a planner plans no such change. If a clause cannot be built without that, the builder writes `PROBLEM` and says which code has to change. The build stops, and the user decides. On a yes, `kavana decide <address> "<what changes there, in one short sentence>"` records the yes on that clause, and `kavana next --retry` builds again: the clause is now part of the work order.

- Where that clause has a description, the sentence becomes an agent line of it, in the source.
- Where it has none (a signature, a composition, the layout, the routes, the theme, a ready-made webpart, a contract), nothing is written into the source, and the yes is recorded for this build only. The brief of its unit carries the sentence in a section "A yes of the user for this build", and the end of the build names the clause and the sentence. Outside a build that waits for such an answer, `kavana decide` refuses a clause that has no description.

## Stage 5: verify

Three checks, from the cheapest to the dearest. A unit that does not pass goes back to its builder with what was found; a unit that fails twice at one effort level goes up one level.

**1. The tool: `kavana verify`.** It reads the tags in the generated code and compares them with the source, without a model:

| It reports | Meaning |
|---|---|
| a clause without code | a clause of the source has no tagged region |
| code that names a unit or a clause the source does not have | a region whose address does not exist |
| a file that belongs to no unit | a code file without a unit in its first line, that is not part of the template |
| code outside every clause | a line of code that no region holds |
| code that is not where the guide puts it | the right region in the wrong file |
| a file of the template that changed | the fixed part of the project was edited |
| a declared value that is not in the code of its clause | the source states a value exactly, and the code of that clause does not have it |
| code that was touched, and that the work order does not name | the code of a clause differs from the recorded build although nothing asked for it |

**Declared values.** What the source states exactly is looked for in the code: the address and the name of every page, the values of the theme, the values that a line gives to a webpart, the signals of an interface, the fields of a data shape. The technology guide says how each kind of value is written in the code, and the tool reads exactly that form. A value that is not in the code at all fails the unit, like a value that differs: a webpart that the source places and the code does not hold, a named webpart whose element has no ref, a signal, a field or the list of the signals whose name is not in its place, routes with no path. A value that is there in another form, or of a kind the tool cannot read with certainty, fails nothing: it is counted as not checked, and the end of the build lists it with the reason. Of the server side only the rules of the columns and the queries are checked so far, as the next paragraph says.

**The rules of a column.** The tool looks in the generated code for what the brief of the unit gives for a rule (the constraints of every column, the calls of the ready-made checks and, in every project with a database, that every query goes through `db.run` or `db.rows`, with one plain text in quotes and its values as parameters), and it compares the file of rules with what the source gives now.

**Code that nobody asked to change.** The tool puts it back, without a model:

- Code that a builder changed in this build, in a clause that its work order does not name, goes back exactly as it was, from the tool's copy, and the build is checked again. Where a change cannot be put back piece by piece, the tool puts the whole file back and sends the unit to its builder again.
- A file of another unit that a builder deleted is written again, and a file that it added to a unit that is not its own is deleted.
- Code that somebody changed by hand between two builds is not put back. Where it has a description, the checker reads it again, and the end of the build reports it.
- When a unit or a clause is gone from the source, the tool deletes its code, and the end of the build names every deleted file.

By hand, `kavana record` refuses a build with touched code unless it is given `--accept-touched`.

**2. The build of the technology.** The guide's build includes a type check. It proves that the units fit each other: values, contracts, signals. The tool does not run it; the step prints the commands, and the main agent runs them. If it fails, the message names a file, and the tool sends the unit of that file back to its builder with the message.

**3. `kavana-checker`.** The one question the tool cannot answer: does the code of each description do what the description says, in its three lines together? The tool writes a check sheet: the descriptions to check, each with its three lines and the place of its code, and under them the code. For a ready-made webpart the description is its words in the dictionary, with what all ready-made webparts share. The checker reads that one file and answers `passed`, or one line for each place that fails. Where an agent line contradicts the lines above it, the agent line yields: code that follows the lines above it passes. After a change, the sheet holds only the descriptions that changed.

## Stage 6: record

`kavana record` writes the mapping, `app/kavana-map.json`, next to the code: the fingerprints of the source, who built each unit, and where the code of every clause is, with its fingerprint. It also writes the local record of this machine, `.kavana/local.json`, and brings the tool's copy of the code up to date. It refuses while stage 1 or stage 2 does not pass, and, when code was built, while `kavana verify` reports a problem.

**The end of a build.** The step that starts with `DONE` lists, and `.kavana/last-build.md` keeps:

- what was built, and by which agent;
- the decisions of the builders, now in the agent lines of the source, and the decisions that were not written, with the reason;
- code that changed with a yes of the user, although its source did not change;
- the decisions that were corrected or deleted, by the review or by a builder, each with its place in the source and its earlier wording;
- the intent lines that the review wrote anew, because their human lines were edited;
- the files that the tool deleted, the clauses that left the source and whose code was removed, the code that it put back, and the code that was changed by hand;
- how many declared values were checked, and every one that was not checked, with the reason;
- the open questions of the review.

The main agent passes all of this on to the user, in terms of the Kavana source. The deleted files are passed on by name: that is the one place where a file of the generated code is named to the user.

Nobody has looked at the site in a browser when a build ends. The step says so, and prints the one command that shows the site.
