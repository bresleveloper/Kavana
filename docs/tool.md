# The tool

The tool is the command `kavana`. It does everything in a build that needs no model: it checks the Kavana files, prepares the review, finds what changed, writes the briefs, writes the decisions of the builders into the source, compares the generated code with the source, and records what was built.

The tool never calls a model, runs no other program, and opens no connection of its own. It reads files and writes files. Given the same files, it always gives the same answer.

## How it is run

The tool is one file with no dependencies: `claude-plugin/tool/kavana.mjs`. It needs Node.js.

```text
node claude-plugin/tool/kavana.mjs <command> [--dir <project folder>]
```

On these pages the command is written `kavana <command>`. Without `--dir`, the project is the folder that the command is run in.

In a build with the plugin for Claude Code, nobody types these commands: the main agent runs them. They are also made for looking at a project by hand, and every one of them can be run at any time.

## The commands

The list says which stage of a build each command belongs to. A build has six stages: stage 1 is Check, stage 2 is Review, stage 3 is Brief, stage 4 is Build, stage 5 is Verify and stage 6 is Record. The page [The six stages of a build](stages.md) explains them.

<!-- generated: commands (by ide-src/build-docs.mjs, from the tool: do not edit by hand) -->
| Command | What it does |
|---|---|
| `kavana init [--existing]` | A new project: its settings (kavana.json), the folder of the Kavana files, the .gitignore, and .claude/settings.json (it turns CLAUDE_CODE_EFFORT_LEVEL off for the project). --existing: for code that is there already, which Kavana describes |
| `kavana look` | What this folder is, and for existing code how large it is and how it can be mapped. It writes nothing |
| `kavana only <path>… \| --all` | Existing code: map these folders and files first; --all: all of it |
| `kavana next [--ok \| --failed \| --not-run "<what, and why>" \| --retry \| --go-on]` | The whole build, one step at a time: does what needs no agent, and prints the one step that does. --critical "<package and version: the problem; the first version without it>": the answer to the build of the technology when a package of the project has a known critical security problem. --code or --source: existing code, the side that is right, when a STOP asks for it. --go-on: existing code, a session was cut off while agents worked, so the agents that never answered are not counted. --build none: existing code, follow the code and build nothing of what is planned. --build UNIT,UNIT: existing code, build only these planned parts and what they need. In a code base split into areas, --build goes with --area, and a plain next does not build what is planned |
| `kavana agents` | Who does the work of each kind of agent: an agent of the plugin, a Claude agent with its own model and effort, or a command line |
| `kavana agents approve` | Approve the command lines of this project on this computer. Run it only after the user said yes to exactly those lines |
| `kavana commands` | The checks of a project of existing code, "commands" in kavana.json, and whether this computer approved them |
| `kavana commands approve <code>` | Approve exactly the list that was shown, for this folder on this computer. Run it only after the user said yes to it |
| `kavana missing ["<what>" "<instead>"]` | What Kavana had no way for in this project, and what was done instead: a line each in .kavana/missing.md, masked and never twice. Without words it prints the file. Nothing sends it |
| `kavana check [--json] [--all]` | Stage 1: parse and check every .kav file |
| `kavana review request [--all]` | Stage 2: print the review request for the agent. After the first review it is about what changed; --all asks for all of it |
| `kavana review apply <answer.json \| ->` | Stage 2: write the agent's lines into the source, save the review. --all: the answer is about the whole project |
| `kavana review status` | Stage 2: what still stands between the source and a build |
| `kavana review reply <id> "<answer>"` | Stage 2: save the human's answer to a finding |
| `kavana brief [unit] [--write]` | Stage 3: the brief of one unit, or of all of them |
| `kavana plan [--json]` | Stage 3: what the source asks for and the mapping says was not built yet, as a work order. Existing code: what is planned in the Kavana files and not in the code yet, and what is in it |
| `kavana decide <address> "<text>"` | Stage 4: write a builder's decision into an agent line of its own, in a description |
| `kavana decide <address> --set "<line>"…` | The agent lines of that description, given anew: one to three lines |
| `kavana places <answer.json>…` | Existing code: turn the ranges that the mappers answered into places in the code, keep them in .kavana/places.json, and check them |
| `kavana verify [--json \| --sheets]` | Stage 5: every clause has code, every mark names a clause, no file is left unclaimed, and a change stayed inside the clauses of its work order. --sheets: existing code whose mapping passes, write the check sheets of every place |
| `kavana record [--force \| --accept-touched]` | Stage 6: write the mapping next to the code, and the local record of this machine. --accept-touched: see verify |
| `kavana map [--json]` | What talks to what, and the loose ends |
| `kavana entry` | Everything that can come in from outside |
| `kavana explain <file>:<line> [--question]` | What the tool knows about a place; --question prints the question for the agent |
| `kavana note <address> "<text>"` | Save an explanation, dated today, tied to the place as it is written now |
| `kavana notes` | All notes, and whether each is still up to date |
| `kavana units` | All units, their effort level and their clauses |
| `kavana ide` | Two pages of the IDE in .kavana/ide/ (of an area: .kavana/areas/<name>/ide/), the project before and after its review, and the line that serves them |
| `kavana hebrew [apply [file] \| ide]` | A project written in Hebrew: what waits for its English; apply writes it; ide: the Hebrew IDE with the project |
<!-- end generated -->

`kavana help` prints the same list, and `kavana help --json` gives it as data.

**An agent run by a command line does not work yet.** `kavana.json` may name a command line for a kind of agent. Then `kavana next` stops: first for an approval, which `kavana agents approve` writes outside the project, in `~/.kavana/approved.json` (or in the folder that the variable `KAVANA_HOME` names), and after the approval because the run of a command line is not built yet.

## A new project: `kavana init`

`kavana init` makes a folder a Kavana project. It writes the settings (`kavana.json`), makes the folder `src/` for the Kavana files, and writes a block of lines into `.gitignore`. It also writes `.claude/settings.json`, a settings file of Claude Code that turns `CLAUDE_CODE_EFFORT_LEVEL` off for the project: see the page [The project](project.md). It overwrites nothing that is already there. The page [The project](project.md) explains each of these files.

## A whole build: `kavana next`

`kavana next` runs a build one step at a time. Each time it is run, it does everything that needs no model, and then prints the one step that needs somebody else: an agent to start, or a command to run. The first line of what it prints says what kind of step it is: `STEP`, `STOP` or `DONE`.

| Form | Meaning |
|---|---|
| `kavana next` | Go on with the build, up to the next step. |
| `kavana next --ok` | The step that was printed passed. |
| `kavana next --failed` | The step that was printed did not pass. What it said is in the file `.kavana/failed.txt`. |
| `kavana next --not-run "<what, and why>"` | A program that a command of the technology needs is not on this computer. The build goes on, and its end says what was not run. |
| `kavana next --critical "<package and version: the problem; the first version without it>"` | A package of the project has a known critical security problem. The first time, the builder of the frame raises it. After that the build goes on, and its end names what stays. |
| `kavana next --retry` | Send a unit that stopped the build to its builder again, or try the review again. After a stop that ends in `THREE TIMES` or `TWICE`, your agent runs it once without asking. |
| `kavana next --go-on` | Existing code: a session was cut off while agents worked. Go on, and do not count the agents that never answered. |
| `kavana next --area <name>` | A large code base: work on this one area. With `--retry`, take back an area that was set aside. |
| `kavana next --build none` | Existing code: bring the Kavana files up to date with the code, and build nothing of what is planned. The plan waits. With areas, `--build` needs `--area <name>`, and a plain `kavana next` does not build the plan. |

Running `kavana next` twice in a row prints the same step and changes nothing. `--ok` and `--failed` are accepted only as the answer to the step that asked for them, and only while the code is as it was when the step was printed.

When the environment variable `CLAUDE_CODE_EFFORT_LEVEL` is set, every step that starts agents carries one more line, which starts with `FOR THE USER:`. It names the level, and says that every agent of the build runs at it and not at the level of its page. Nothing stops.

The page [The six stages of a build](stages.md) lists every step and every stop.

## What Kavana lacks: `kavana missing`

What Kavana has no way for, your agent adds in your project, and goes on. `kavana missing "<what was missing>" "<what was done instead>"` writes one line about it into `.kavana/missing.md`, and `kavana missing` alone prints the path and the file. The tool writes into the file too, such as decorators that it does not know, what a mapping had no words for, remarks of builders, an area that was set aside, and every freedom-zone that was built. Each line is short, what looks like a secret is masked, and each thing is written once. Nothing sends the file. If you want to help, send it to the makers: the [issues of the repository](https://github.com/bresleveloper/Kavana/issues).

## Stage 1 (Check): `kavana check`

`kavana check` reads every Kavana file of the project, and the files of the libraries that the project imports, and checks everything that is declared. Each line of what it prints is one message:

```text
banana.kav:12:29  error K201  Banana implements I_ArrowControl but has no line for: pressRight.
6 units · 1 errors · 0 warnings · 0 waiting for review
```

- A message names the file, the line and the column, then its kind, its number, and what is wrong. The page [The messages](messages.md) lists every number.
- The last line counts: the units, the errors, the warnings, and the descriptions that wait for the review.
- The command ends with a failure when there is an error, and with success otherwise.
- `--json` gives the messages as data. `--all` prints the hints too.

## Stage 2 (Review): `kavana review ...`

| Command | What it is for |
|---|---|
| `kavana review request` | Prints what the reviewer reads: the instructions, every description that waits, the earlier findings, and the whole source. After the first review it asks only about what changed. `--all` asks about the whole project again. |
| `kavana review apply <answer.json>` | Takes the answer of the reviewer. It writes the intent lines and the agent lines into the source, files the findings, and saves the review. With `-` in place of the file, the answer is read from the standard input. With `--all`, the answer is about the whole project. |
| `kavana review status` | Prints what still stands between the source and a build: errors, a description that waits, a blocker, or nothing. |
| `kavana review reply <id> "<answer>"` | Saves the user's answer to one finding. The next request carries it to the reviewer. |

## Stage 3 (Brief): `kavana plan` and `kavana brief`

`kavana plan` compares the source with what was built, and prints a work order: which units are new, which changed and in which clauses, which were removed, and which are untouched.

```text
# WORK ORDER
Plan: 0 changed · 6 added · 0 removed · 0 to re-check · 0 untouched

## ADD site    [effort 3 of 5: Sonnet, high]
Build from its brief.

## ADD page:Home    [effort 1 of 5: Haiku, low]
Build from its brief.
```

For existing code, `kavana plan` lists what the Kavana files say and the code does not do yet, what is in the code already, and which files changed since the mapping. It starts no agent and writes nothing.

`kavana brief <unit>` prints the brief of one unit: everything that its builder is given. `kavana brief` alone prints all of them. With `--write`, the briefs are written as files into `.kavana/briefs/`, and not printed.

## Stage 4 (Build): `kavana decide`

`kavana decide <address> "<text>"` writes one decision into an agent line of the description at that address. With `--set`, it gives all the agent lines of that description anew, one to three of them.

In a build, the tool does this by itself. `kavana decide` is also how a decision that the user accepted from the review gets into the source.

## Stage 5 (Verify): `kavana verify`

`kavana verify` reads the marks in the generated code and compares them with the source, with no model. It reports a clause that has no code, code that names a unit or a clause that the source does not have, a mark that is not closed, a file that no description claims, and code that was changed although the work order did not name it. `--json` gives the same as data. What the source states exactly, and the protections, it does not prove: the agent that checks the code reads them.

In a project that was built with 0.2 and holds `rules.json` or `entry.json` in its generated code, the tool goes on writing them from the source, and `kavana next` writes one again when it differs.

## Stage 6 (Record): `kavana record`

`kavana record` writes the mapping next to the code, and the local record of this computer. It refuses while the source does not pass stage 1 or stage 2, and while `kavana verify` reports a problem. It also refuses when the code of a unit is not in the output folder, and names the unit, also with `--force`: a record says what was built.

- `--accept-touched` records a build although code was touched that the work order does not name, after somebody has looked at it.
- `--force` records although a stage does not pass. It is there for repairing a project by hand. A build with `kavana next` never uses it.

## Looking at a project

These commands change nothing. They answer questions about the source.

### `kavana units`

All the units of the project, the effort level of each, and its clauses:

```text
site    effort 3 (guess)    stack, theme, layout, routes, WebpartsCommon.Button, WebpartsCommon.Hero, WebpartsCommon.Navbar
page:Home    effort 1 (guess)    route, composition
webpart:Banana    effort 3 (guess)    signature, composition, webpart:1, on:pressUp, on:pressDown
```

After the level comes where it is from: `guess` is the first guess of the tool, `agent` is what the review set, and `you` is an `@effort` line in the source. For a role the line says that nothing is built for it.

### `kavana map`

What talks to what: which page shows which webpart, which webpart sends signals to which, which page calls which function, and which function adds rows to which table. It ends with the loose ends: things that are declared and that nothing uses.

```text
pages: Home (/), About (/about)
webparts: Banana (implements I_ArrowControl), Arrows

page:Home  shows  webpart:Banana
page:Home  shows  webpart:Arrows
webpart:Arrows  sends signals to  webpart:Banana   [I_ArrowControl]
```

### `kavana entry`

Everything that can come into the system from outside: every page with who may open it, every form with what it can send and which functions get it, every service with the secrets it takes from the environment, and every table with who writes to it and who reads it. Next to a form, the list says which rules hold for each of its fields, and which column each rule comes from. Each api entry and each REST API of a table is there too, with who may use it. When something asks for sign-in, the list also says who may run the functions that a form or a button reaches.

```text
[page] /  (page:Home)
    Home: open to everyone
    accepts: nothing: a page takes no values
```

The list is right only for a source that passes stage 1. When the source has errors, the command says so before the list, and ends with a failure.

### `kavana explain`

`kavana explain <file>:<line>` says what the tool knows about one place: its address, what kind of thing it is, and what its line means. `--question` prints a question about that place for an agent, for an answer in plain words.

```text
webpart:Banana/on:pressUp    webpart Banana, signal

When the signal pressUp arrives, this happens: The banana jumps. The longer the press, the higher the jump.
```

### `kavana note` and `kavana notes`

`kavana note <address> "<text>"` saves an explanation of one place, with the date of today. The note is tied to the place as it is now. `kavana notes` lists all the notes, and says of each whether its place has changed since the note was written.

## The two options that every command takes

| Option | Meaning |
|---|---|
| `--dir <folder>` | The folder of the project. Without it, the folder that the command is run in. |
| `--json` | Where a command offers it: the same answer as data, for another program. |

An option that a command does not know is an error. The tool names the option, shows the usage of the command, and does nothing.

## What the tool does not do

- **It does not call a model.** Every answer of the tool comes from the files alone.
- **It does not run programs.** Where a command of the technology has to run, such as the installation of packages or the build, the tool prints the command, and the main agent runs it.
- **It opens no connection of its own.** A library in a folder on another computer is read as files, through the file system of the computer. See the page [Libraries](libraries.md).
- **It does not write outside the project,** except into the files of a library that the project imports from a folder outside it.
- **It does not judge meaning.** Whether a description can be built, and whether the code does what a description says, are questions for agents.
