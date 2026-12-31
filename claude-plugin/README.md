# Kavana for Claude Code

Kavana is a programming language that sits one layer above the code. Structure is written as code: a website or an app, its pages, webparts, interfaces, a database, services and functions. Descriptions are written in words. What Kavana has no word for goes into a freedom-zone, built in any language. It reads like pseudo-code, so a person who cannot program can follow what a system does, line by line.

This plugin teaches Claude Code to work with Kavana projects (`*.kav` files).

Kavana files can be written in Hebrew: [how](https://github.com/bresleveloper/Kavana/blob/master/docs/hebrew.md).

## What is inside

| Part | What it does |
|---|---|
| `skills/kavana` | The skill: how a build is run, the rules, and the language reference. Typed alone, `/kavana` says what Kavana is and what the folder holds, and asks what you want |
| `skills/reverse` | The skill `/kavana:reverse`, for a website or an app that was not built with Kavana: maps it to Kavana files, with two pages to read them in, and brings the files up to date after the code changed, plans new things on it, or changes the code after a Kavana file changed. A code base of any size is mapped, a large one area by area, after a plan that you can read, and only after you said yes |
| `tool/kavana.mjs` | The tool. One file, no dependencies. It never calls a model, runs no other program, and opens no connection of its own: it reads only files, and an import line can name a folder on another computer. It checks the source, prepares the review, plans what changed, writes the briefs, writes the decisions of the builders into the source, compares the generated code with the source, puts back code that nobody asked to change, and records a build. `kavana next` runs a whole build one step at a time |
| `tool/ide.html`, `tool/serve-ide.mjs` | The IDE, and a small server for the two pages of a mapped project. The server listens on this machine only, and stops after 60 minutes without a visit |
| `skills/image` | The skill `/kavana:image`, or say "Kavana image": opens the image studio, for a picture that is described in words in a `.kavi` file and drawn as an SVG next to it |
| `image/` | The image studio: a page in the browser, and a small server for it on this machine only. Save writes the description and the drawing, and agents draw again only what changed, each with `claude -p`, on your Claude plan. Opened by the skill, it stops after 60 minutes without use. With `@blender` above a picture, agents write Python that builds it, and the studio runs Blender on that code on this machine; before it runs code that it did not write there, it asks |
| `agents/kavana-reviewer` | Stage 2 (Review): reads the project before anything is built. After the first review, only what changed |
| `agents/kavana-builder-1` to `-3` | Stage 4 (Build): builders, chosen by the effort level of each unit. A builder reads files and writes files, and runs no command on the computer. What it decides it reports, and the tool writes it into the source |
| `agents/kavana-planner-4`, `-5` | Stage 4 (Build), for the hardest units: writes a short plan that a builder then follows. It builds nothing and starts no agent |
| `agents/kavana-checker` | Stage 5 (Verify): reads what the tool cannot prove. Does the code of each description do what it says, in its three lines together, and hold exactly what the source states? Are the protections in place, and does a file that no description claims do something it should not? It changes nothing |
| `agents/kavana-map-lead` | For existing code: runs the tool, starts the agents that it names, and reports after the plan and after each area |
| `agents/kavana-map-planner` | For existing code: reads it first and plans the mapping, before anything is translated: what the code is, how it becomes Kavana, one mapping or areas, and what is left out |
| `agents/kavana-outliner`, `-mapper`, `-map-checker` | For existing code: outlines the Kavana files, writes the descriptions, and checks them against the code |
| `agents/kavana-builder-existing` | For existing code: changes the code in place after a Kavana file changed |

## A guide, not a gate

Nothing that Kavana lacks and nothing that is unclear stops your work: not a size, a language, a decorator, a form of the language, or an open question. Your agent counts first, plans and goes on in small steps. What is unclear, it decides the way you most likely mean it, and tells you at the end what it decided and what is still open. What is missing, it adds in your project, and notes in `.kavana/missing.md`. A part of your product that Kavana has no word for is written as a freedom-zone, and noted there too. Nothing sends that file. If you want to help, send it to the makers: the issues of https://github.com/bresleveloper/Kavana.

Your agent still asks you, and waits for your yes: before a command line is approved, before the first mapping of your code, before a package or a setting that another agent asks for, before a package that is not well known is installed, about who may see or change something, and before it touches a change when it does not know whose it is.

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

Then open a folder that has `.kav` files, or ask for a site or an app "in Kavana". Or type `/kavana` in any folder, and you are asked what you want.

The tool can also be run on its own:

```
node claude-plugin/tool/kavana.mjs init --dir <a new folder>
node claude-plugin/tool/kavana.mjs check --dir docs/examples/banana
node claude-plugin/tool/kavana.mjs next --dir <a copy of docs/examples/banana>
node claude-plugin/tool/kavana.mjs verify --dir v0.4/conformance/build/banana-phase1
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

- **A site with a server, beyond trials.** Real agents have built, in trial projects that were not measured, a form that saves to a database, functions, a service, tables and api entries. The code of one of them, the banana game, is in `docs/banana-code`. These trials ran when Kavana still had fixed code of its own for one technology; now the builder of the unit `site` writes it, and the tool does not prove the rules of the columns or the queries.
- **Sign-in with an outside account.** A build makes the sign-in that the words of `@auth` ask for, such as `@auth("google account")`. No real sign-in through an outside account was tried: it needs keys from the provider.
- **Another technology.** Any technology builds. So far real builds were tried with only a few: Vue with Python and SQLite; React and TypeScript with Supabase, or with Node and SQLite; and web apps in TypeScript with no server. The Supabase build was tried on a local PostgreSQL stand-in, not on a real Supabase.
- **The planners.** A planner plans the frame of a new site, and did so in trial builds, none of them measured. No measured build had a unit of effort 4 or 5.
- **A unit that fails twice.** In the real builds a unit went back to its builder in three builds: the tool sent two back, the checker sent one, and each passed at its second try. A unit that fails twice and goes up one effort level was not seen.
- **A library that comes from an address.** A library is taken from a folder on the disk.
- **An app on a device.** No app was tried on a real phone or in a real desktop window. Neither was code in a language whose tools are not on the computer, such as Swift: it is written and not built.
- **A large code base, from start to end.** Mapping area by area was tried only in part. No code of more than 15,000 lines was mapped as a whole by real agents.
- **The image studio, away from Windows.** It was tried on Windows only, not on macOS or Linux, over ssh or on a phone, and with the plugin loaded from its folder. Drawing with Blender was tried with Blender 5.3, on the processor only.

`kavana ide` and `kavana hebrew ide` put a project into a page of the browser IDE. Nothing comes back: an edit in that page does not reach the files of the project.

## Licence

Kavana is published under the Apache License, Version 2.0. The full text is in the file `LICENSE`, next to this file, and the short notice is in `NOTICE`. The same two files stand in the root of the repository, and they cover all of it.

Copyright 2026 The Kavana Authors.
