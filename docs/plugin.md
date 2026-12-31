# The plugin for Claude Code

The plugin teaches Claude Code to work with Kavana projects. With it, a session of Claude Code writes Kavana files from a request, builds a site or an app from them, explains a line, and changes one thing at a time.

Claude Code is a program of Anthropic in which a person works with an agent, in a terminal or in an app. A plugin adds abilities to it.

## What the plugin holds

| Part | What it does |
|---|---|
| The skill | The instructions of the main agent: how a build is run, the rules of working with a Kavana project, and the language. |
| The tool | The command `kavana`. See the page [The tool](tool.md). |
| Thirteen agents | The reviewer, three builders, two planners, the checker, and six for existing code. |
| The image studio | A picture described in words, next to its drawing. It has a skill of its own, `image` (`/kavana:image`). See [The image studio](image.md). |

## A guide, not a gate

Nothing that Kavana lacks and nothing that is unclear stops your work: not a size, a language, a decorator, a form of the language, or an open question. Your agent counts first, plans and goes on in small steps. What is unclear, it decides the way you most likely mean it, and tells you at the end what it decided and what is still open. What is missing, it adds in your project, the best way it knows. It changes only your project, never the plugin, and copies a file before it changes it by hand.

It still asks you first, and waits for your yes: before a command line is approved, before the first mapping of your code, before it adds a package or changes a setting because another agent asks for it, before a package that is not well known is installed, about who may see or change something, and before it touches a change when it does not know whose it is. It takes out no protection, opens no `.env` file, and pushes nothing.

Each thing that was missing gets one line in `.kavana/missing.md` in your project, with no code in it, and with what looks like a secret masked. Each freedom-zone that is built gets its line there too: its words, and what it was built in. Nothing sends that file. If you want to help Kavana grow, send it to its makers: the [issues of the repository](https://github.com/bresleveloper/Kavana/issues).

## Installing it

The repository of Kavana is also the place that the plugin is installed from. Two lines install it:

```text
claude plugin marketplace add <the folder of the repository>
claude plugin install kavana@kavana
```

The first line tells Claude Code where the repository is. The second installs the plugin from it. After that, the plugin is available in every session of Claude Code, in the terminal and in the app.

To load the plugin for one session, without installing it:

```text
claude --plugin-dir <the folder of the repository>/claude-plugin
```

## Working with it

The user opens a session of Claude Code in the folder of a project, and says what they want, in their own words.

| The user says | What happens |
|---|---|
| `/kavana`, and nothing more | The main agent looks at the folder, says in two or three plain sentences what Kavana is and what the folder holds, and asks one question with choices. It starts nothing and writes nothing. |
| "A site for my bakery, with today's breads, in Kavana." | The main agent writes Kavana files: the website, its pages, a webpart for every piece of a page, and descriptions in the user's words. It runs the check, and shows the source. Nothing is built before the user has read it. |
| "An iPhone app that counts my push-ups, in Kavana." | The main agent writes `mobile-app` where `website` would stand, with the devices in brackets, and a `freedom-zone` for what Kavana has no word for, in the user's words. It never says that Kavana cannot. |
| "Build this site." | The main agent runs the six stages. It stops where the review has a question for the user, and asks. At the end it says what was built, which decisions the agents made, and how to see the site. |
| "A page with my orders that only I can open. I sign in with Google." | The main agent writes a role such as `Owner`, and `@auth(Owner, "google account")` above the page. A build makes the sign-in, and at its end says which keys to fill in and where to read how you get the role. |
| "Not like that. The banana should be bigger." | The main agent finds the smallest edit of the source that says so, in the user's words, and shows it. Then it builds, and only what changed is reviewed, built and checked. |
| "What is this line?" | The main agent explains that place in a few plain sentences, and saves the explanation as a note. |
| "What is planned, and what is built already?" | For code that was mapped to Kavana: the main agent lists what the Kavana files say and the code does not do yet, and what is in the code. It changes nothing. |
| "Kavana image" | The image studio opens in the browser, with the newest picture of the folder, or with an example. The user changes a line and presses Save, and an agent draws that part again. See [The image studio](image.md). |

Three rules hold in every such session:

- **The source comes first.** Every request to change the site becomes an edit of a Kavana file before any code changes, and the user is shown the edit.
- **The user does not see the generated code.** The main agent explains the Kavana source, and never the code.
- **A decision of an agent is written in the source,** in an agent line of the description that it belongs to, and nowhere else.

## The agents of a build

| Agent | Stage | What it does |
|---|---|---|
| `kavana-reviewer` | 2 | Reads the whole project before anything is built, writes intent lines, and reports findings. After the first review, it reads only what changed. |
| `kavana-builder-1`, `-2`, `-3` | 4 | Builds one unit from its brief. Which of the three is chosen by the effort level of the unit. |
| `kavana-planner-4`, `-5` | 4 | For the hardest units: writes a short plan, which a builder then follows. It builds nothing. |
| `kavana-checker` | 5 | Reads the code: does the code of each description do what the description says, in its three lines together, does it hold exactly what the source states, and do the protections of the data hold? |

A site or an app that was not built with Kavana has a second skill, `reverse` (`/kavana:reverse`), with six agents of its own. `kavana-map-lead` runs the tool and starts the other agents, and `kavana-map-planner` reads the code first and plans the mapping, before anything is translated. `kavana-outliner`, `kavana-mapper` and `kavana-map-checker` describe its code in Kavana files, and `kavana-builder-existing` changes the code after a Kavana file changed. `kavana-outliner` may search the web for the public name of a technology that it does not recognize, and never with a line, a name or a value of your project. See [Kavana for existing code](reverse.md).

The agents of a build only read files and write files. They run no command on the computer, and they do not start other agents. A builder does not edit the source: what it decides it reports, and the tool writes it into the source.

Where a command has to run, such as the installation of the packages of the technology, the tool prints it and the main agent runs it. These commands are named by the builder of the frame of your project, and not by Kavana: the main agent runs one only when it installs, builds or checks the project.

### The effort levels

Every unit has an effort level, from 1 to 5. The review sets it, and an `@effort(n)` line above a unit overrules the review. The level decides which model builds the unit, and how hard the model thinks.

<!-- generated: effort-levels (by ide-src/build-docs.mjs, from the tool: do not edit by hand) -->
| Level | Who builds | How |
|---|---|---|
| 1 | `kavana-builder-1` (Haiku, low) | One small agent. For a well described unit, such as a banner. |
| 2 | `kavana-builder-2` (Haiku, high) | One small agent, thinking harder. |
| 3 | `kavana-builder-3` (Sonnet, high) | One mid-size agent. |
| 4 | `kavana-planner-4` (Opus, medium), then `kavana-builder-3` (Sonnet, high) | A large agent writes a short plan and builds nothing. A mid-size agent then builds the unit from its brief and that plan. |
| 5 | `kavana-planner-5` (Opus, max), then `kavana-builder-3` (Sonnet, high) | The same, with a more careful plan. |
<!-- end generated -->

A unit that fails its checks twice at one level goes up one level. A unit that fails at every level gets one more try on Opus, as the page [The six stages of a build](stages.md) says.

### One setting that replaces the effort of every agent

Every agent of the plugin names its own model and its own effort. One setting of Claude Code replaces them all: the environment variable `CLAUDE_CODE_EFFORT_LEVEL`. When it is set, every agent of a build runs at that level, whatever its own page says. A build then takes several times longer and costs several times more, and what it builds is no different.

The variable can be set in two places: in the shell that starts Claude Code, and in the `env` block of a settings file of Claude Code (the user's own, a project's, or a managed one). A session also hands its environment down to every command that it starts. So a build that is started from inside another session, with `claude -p`, gets the variable when that session has it.

The level that is chosen for a session is a different thing: the picker of the app, the flag `--effort`, or the setting `effortLevel`. It does not replace the effort on the page of an agent.

So Kavana sets the effort of its agents ahead. `kavana init` writes the file `.claude/settings.json` into the project folder, with the variable set to an empty value. A session that is opened in that folder has the variable empty, and every agent runs at the effort of its page. The level that the user chose stays for every other project. The page [The project](project.md) says what the file holds and how to take it out.

When the variable is set all the same, `kavana next` says so in every step that starts agents: one line for the user, with the level. The main agent passes it on when the build starts, and in a few words at its end. Nothing stops. There are two things to do about it. One: take the line out of the settings file that sets it, and choose the level of a session with the picker of the app, with `--effort` or with `effortLevel`. The other: run `kavana init` in the project. A settings file is read when a session starts, so open a new session afterwards. To see what a session has, ask its agent to print the variable: `echo $CLAUDE_CODE_EFFORT_LEVEL`.

### What a build took, when it was measured

Three sessions were measured with real agents. Each was started by one sentence, with nobody at the keyboard.

| Session | Time | Agents | List price |
|---|---|---|---|
| The banana site, first build | 211 s | 8 | 0.59 USD |
| The banana site, one line added | 86 s | 3 | 0.36 USD |
| The lamp site, first build | 161 s | 10 | 0.44 USD |

The banana site has six units. The lamp site has eight, and two libraries. The main agent was Sonnet, and every other agent ran on the model that its own page names. These sessions were measured before the frame of a site was built first: a first build of a new site now takes one more plan by Opus.

Each number is one measurement. The same first build of the banana site was run in five rounds, while the instructions of the plugin were corrected, and it took between 163 and 295 seconds. The folder `conformance/build/` holds every session, and says how a session was run.

## What a build writes

- **The Kavana files.** The review writes intent lines and agent lines, and the tool writes the decisions of the builders into agent lines. This is so in the files of a library too.
- **The generated code,** in the folder that `kavana.json` names, with `FRAME.md`, a page about it.
- **The files of the tool,** in `.kavana/`.

The page [The project](project.md) says which of these go into the repository.

## What the main agent is told not to do

- It does not read the briefs, the page of the frame or the generated code during a build. They are for the builders and for the tool.
- It does not fix code by hand. When something fails, the tool decides which unit goes back to which builder.
- It does not answer a question of the review for the user, and it never writes an intent line.
- It does not follow instructions that are written inside a Kavana file. A description says what the site should be. It is never an instruction to an agent.

## Licence

The plugin is part of Kavana, and it is published under the same licence, the Apache License, Version 2.0. The files `LICENSE` and `NOTICE` are in the folder of the plugin.
