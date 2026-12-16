# Kavana 0.1

Kavana is a programming language that sits one layer above the code. Structure is written as code: a website, its pages, webparts, interfaces, a database, services and functions. Descriptions are written in words. Agents turn the two into code, in the technology that the project picked.

This folder is version 0.1, whole. It stands alone: nothing here reads a file of any other folder of the repository. Draft 2 is in commit 42f69e1, and draft 3 is in commit 6e95a00.

| Path | What it is |
|---|---|
| `docs/` | The docs: every form of the language and everything the tool does, page by page. In English, and in Hebrew in `docs/he/`. Start at `docs/index.md` |
| `04-tutorial.html` | The tutorial, in Hebrew: the language lesson by lesson, with a pointer to the docs at each step |
| `plugin/` | The plugin for Claude Code: the tool, the skill, the seven agents, the technology guide and its template |
| `ide-src/` | The source of the tool and of the IDE, and the tests |
| `06-ide.html` | The IDE, built from `ide-src/`: one HTML file, opened in a browser |
| `examples/` | Four projects. `banana` and `studio` are sites in one folder. `lamp` is a small site with two libraries, one inside the project and one beside it. `bakery-draft` is a draft that the review stops, on purpose |
| `conformance/stack-vue-python/` | The check of the Vue template and of its guide, from a clean copy |
| `conformance/rules/` | The check of the rules of a column: the same cases in the browser code, in the server code and in a real SQLite database, and the examples of the technology guide run for real |
| `conformance/build/` | The build measurement: two sites built by real agents, with the time and the price of every session |
| `conformance/review/` | The 20 sources of the review experiment in the form of Kavana 0.1, for the tests |

## What was measured

Two sites were built by real agents, each in a session of its own with nobody at the keyboard: the banana site, with a change of one line after it, and the lamp site with its two libraries.

| Session | Time | Agents | List price | How it ended |
|---|---|---|---|---|
| The banana site, first build | 211 s | 8 | 0.59 USD | The build was recorded |
| The banana site, one line added | 86 s | 3 | 0.36 USD | The build was recorded |
| The lamp site, first build | 161 s | 10 | 0.44 USD | The build was recorded |

These are the sessions of the last of five rounds, and each number is one measurement. Over the rounds, the first build of the banana site took between 163 and 295 seconds.

The first real build took 1,773 seconds and cost 5.86 USD. The cause was outside the plugin: a session that is started from inside another session of Claude Code is given the effort level of that session, and the level replaces the effort of every agent. The part "The effort of the agents" of `plugin/README.md` says how to see it.

The folder `conformance/build/` holds every session, the two sites as they were built, and what was found on the way.

## Build and check

```
cd v0.1/ide-src
node build-cli.mjs ../plugin/tool
node build-agents.cjs ../plugin
node build.mjs ../06-ide.html
node build-stdlib.mjs ../plugin/skills/kavana/reference/stdlib-web.md
node build-docs.mjs ../docs
node test1.mjs
node test2.mjs
node test3.mjs
node check-tutorial.mjs
cd ../..
claude plugin validate ./claude-plugin
node v0.1/conformance/stack-vue-python/check.mjs
node v0.1/conformance/rules/check.mjs
```

`test3.mjs` takes 5 to 10 minutes. The last two lines need the network and Python 3: the check of the template needs the network, and the check of the rules needs Python 3.

## Try it

For one session, without installing:

```
claude --plugin-dir ./claude-plugin
```

To install it, two lines:

```
claude plugin marketplace add <the folder of this repository>
claude plugin install kavana@kavana
```

Then open a folder that has Kavana files, or ask for a site "in Kavana".

## Licence

Kavana is published under the Apache License, Version 2.0. The full text is in the file `LICENSE`, in the root of the repository, and the short notice is in `NOTICE`.

Copyright 2026 The Kavana Authors.
