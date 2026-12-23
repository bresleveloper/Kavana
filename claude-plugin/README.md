# Kavana for Claude Code

Kavana is a programming language that sits one layer above the code. Structure is written as code: a website, its pages, webparts, interfaces, a database, services and functions. Descriptions are written in words. It reads like pseudo-code, so a person who cannot program can follow what a system does, line by line.

This plugin teaches Claude Code to work with Kavana projects (`*.kav` files).

Kavana files can be written in Hebrew: [how](https://github.com/bresleveloper/Kavana/blob/master/docs/hebrew.md).

## What is inside

| Part | What it does |
|---|---|
| `skills/kavana` | The skill: how a build is run, the rules, and the language reference |
| `skills/reverse` | The skill `/kavana:reverse`, for a website that was not built with Kavana: maps it to Kavana files, with two pages to read them in, and brings the files up to date after the code changed, or changes the code after a Kavana file changed |
| `skills/kavana/reference/stacks` | The technology guides. Each says exactly where every unit goes, how units meet, and how a declared value is written in the code. Each comes with a template: the fixed part of a project, with locked versions. There is one guide today, for Vue |
| `tool/kavana.mjs` | The tool. One file, no dependencies. It never calls a model, runs no other program, and opens no connection of its own: it reads only files, and an import line can name a folder on another computer. It checks the source, prepares the review, plans what changed, writes the briefs, writes the decisions of the builders into the source, compares the generated code with the source, puts back code that nobody asked to change, and records a build. `kavana next` runs a whole build one step at a time |
| `tool/ide.html`, `tool/serve-ide.mjs` | The IDE, and a small server for the two pages of a mapped project. The server listens on this machine only, and stops after 60 minutes without a visit |
| `agents/kavana-reviewer` | Stage 2 (Review): reads the project before anything is built. After the first review, only what changed |
| `agents/kavana-builder-1` to `-3` | Stage 4 (Build): builders, chosen by the effort level of each unit. A builder reads files and writes files, and runs no command on the computer. What it decides it reports, and the tool writes it into the source |
| `agents/kavana-planner-4`, `-5` | Stage 4 (Build), for the hardest units: writes a short plan that a builder then follows. It builds nothing and starts no agent |
| `agents/kavana-checker` | Stage 5 (Verify): answers one question about each description: does its code do what the description says, in its three lines together? It reads one file and changes nothing |
| `agents/kavana-outliner`, `-mapper`, `-map-checker` | For existing code: outlines the Kavana files, writes the descriptions, and checks them against the code |
| `agents/kavana-builder-existing` | For existing code: changes the code in place after a Kavana file changed |

## Install it

The repository is also the place that the plugin is installed from. Two lines install it:

```
claude plugin marketplace add <the folder of this repository>
claude plugin install kavana@kavana
```

The first line tells Claude Code where the repository is. The second installs the plugin from it. After that the plugin is available in every session of Claude Code, in the terminal and in the app.

To load the plugin for one session, without installing:

```
claude --plugin-dir ./claude-plugin
```

Then open a folder that has `.kav` files, or ask for a site "in Kavana".

The tool can also be run on its own:

```
node claude-plugin/tool/kavana.mjs init --dir <a new folder>
node claude-plugin/tool/kavana.mjs check --dir docs/examples/banana
node claude-plugin/tool/kavana.mjs next --dir <a copy of docs/examples/banana>
node claude-plugin/tool/kavana.mjs verify --dir v0.2/conformance/build/banana-phase1
```

## The effort of the agents

Every agent of the plugin names its own model and its own effort on its page: the small model at low effort for a small unit, and up to the large model for a plan. The table is in `skills/kavana/reference/stages.md`.

One setting of Claude Code replaces them all: the environment variable `CLAUDE_CODE_EFFORT_LEVEL`. When it is set, every agent of a build runs at that level, whatever its page says. A build then takes several times longer and costs several times more, and what it builds is no different.

This was measured on one check sheet, with the same files of the plugin. The checker, whose page says `high`, answered in 15 seconds when the variable was not set, and in 4 minutes with `CLAUDE_CODE_EFFORT_LEVEL=max`. Both answers named the same three faults.

### Where the variable can be set

- In the shell that starts Claude Code.
- In the `env` block of a settings file of Claude Code: the user's own (`~/.claude/settings.json`), a project's (`.claude/settings.json`), or a managed one. There it holds for every session that reads the file, and nothing on the screen shows it.

A session also hands its environment down to every command it starts. So a build that is started from inside another session, with `claude -p`, gets the variable when that session has it.

The level that is chosen for a session is a different thing: the picker of the app, the flag `--effort`, or the setting `effortLevel`. It does not replace the effort on the page of an agent. Only the variable does.

### Kavana turns the variable off for its own projects

`kavana init` writes a settings file of Claude Code into the project folder, `.claude/settings.json`:

```
{
  "env": {
    "CLAUDE_CODE_EFFORT_LEVEL": ""
  }
}
```

A session that is opened in the project folder then has the variable empty, and every agent runs at the effort of its page. The level that the user chose stays for every other project. The file goes into the repository, so everyone who builds the project gets the same.

`kavana init` overwrites nothing. Into a settings file that is already there it adds only this line. Where the variable already stands in that file with a level, the tool leaves it and says so.

This was measured with Claude Code 2.1.346, with `max` in the user's own settings file: the checker took 183 seconds without the file of the project, and 19 seconds with it.

To take it out, delete the line from `.claude/settings.json`, or the file when it holds nothing else. When the variable is set somewhere else, it then replaces the effort of the agents again.

### How to see what a session has, and what to do

When the variable is set, `kavana next` says so. Every step that starts agents carries one line for the user, with the level. The main agent passes it on when the build starts, and in a few words at its end. Nothing stops. The agent of a session can also be asked to print the variable:

```
echo $CLAUDE_CODE_EFFORT_LEVEL
```

There are two things to do about it:

- Take the line out of the settings file that sets it, and choose the level of a session with the picker of the app, with `--effort`, or with `effortLevel`.
- Or leave it there, and run `kavana init` in the project. The empty value in the settings file of the project turns the variable off for this project, and the user's level stays for every other project.

A settings file is read when a session starts, so open a new session afterwards.

## What has not been tried

- **A site with a server, beyond trials.** Real agents have built, in trial projects that were not measured, a form that saves to a database, functions, a service, tables and api entries. The code of one of them, the banana game, is in `docs/banana-code`. `kavana verify` reads the code of the server side only for the rules of the columns and for the form of an api entry, and says so. The fixed forms of that code were also run on cases against a real SQLite database.
- **Sign-in.** It is not built yet. `kavana check` gives a warning on every page that has `@auth`, and `kavana next` stops before the review for a project that has one. How a visitor signs in, and how a person gets a role, are not settled yet.
- **Another technology.** There is one guide, for `@vue @python @tailwind` with `@sqlite`.
- **The planners.** A planner ran in one trial build, for one unit of effort 4. No measured build had a unit of effort 4 or 5.
- **A unit that fails twice.** In the real builds a unit went back to its builder in three builds: the tool sent two back, the checker sent one, and each passed at its second try. A unit that fails twice and goes up one effort level was not seen.
- **A library that comes from an address.** A library is taken from a folder on the disk.

`kavana ide` and `kavana hebrew ide` put a project into a page of the browser IDE. Nothing comes back: an edit in that page does not reach the files of the project.

## Licence

Kavana is published under the Apache License, Version 2.0. The full text is in the file `LICENSE`, next to this file, and the short notice is in `NOTICE`. The same two files stand in the root of the repository, and they cover all of it.

Copyright 2026 The Kavana Authors.
