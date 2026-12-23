# Kavana 0.2

Kavana is a programming language that sits one layer above the code. Structure is written as code: a website, its pages, webparts, interfaces, a database, services and functions. Descriptions are written in words. Agents turn the two into code, in the technology that the project picked.

This folder holds the sources and the checks of version 0.2. The docs and the plugin are next to it, in `../docs` and `../claude-plugin`: the tests read them, and the builds write into them. Nothing is read from an earlier version. Draft 2 is in commit 42f69e1, and draft 3 is in commit 6e95a00.

| Path | What it is |
|---|---|
| `ide-src/` | The source of the tool and of the IDE, and the tests |
| `conformance/stack-vue-python/` | The check of the Vue template and of its guide, from a clean copy |
| `conformance/rules/` | The check of the rules of a column: the same cases in the browser code, in the server code and in a real SQLite database, and the examples of the technology guide run for real |
| `conformance/server/`, `conformance/odata/` | The checks of the ready-made server of the template, and of its REST API of a table |
| `conformance/build/` | The build measurement: two sites built by real agents, with the time and the price of every session |
| `conformance/review/` | The 20 sources of the review experiment in the form of Kavana 0.1, for the tests |
| `../docs/` | The docs: every form of the language and everything the tool does, page by page. In English, and in Hebrew in `../docs/he/`. Start at `../docs/index.md` |
| `../docs/tutorial.html` | The tutorial, in Hebrew: the language lesson by lesson, with a pointer to the docs at each step |
| `../docs/ide.html` | The IDE, built from `ide-src/`: one HTML file, opened in a browser |
| `../docs/examples/` | Five projects. `banana` and `studio` are sites in one folder. `lamp` is a small site with two libraries, one inside the project and one beside it. `bakery-draft` is a draft that the review stops, on purpose. `banana-2` is the banana game with a server side, as a person wrote it, before the review: the code that agents built from it is in `../docs/banana-code` |
| `../claude-plugin/` | The plugin for Claude Code: the tool, the two skills, the ten agents, the technology guide and its template |

## What was measured

With version 0.1, two sites that real agents built were measured, each in a session of its own with nobody at the keyboard: the banana site, with a change of one line after it, and the lamp site with its two libraries.

| Session | Time | Agents | List price | How it ended |
|---|---|---|---|---|
| The banana site, first build | 211 s | 8 | 0.59 USD | The build was recorded |
| The banana site, one line added | 86 s | 3 | 0.36 USD | The build was recorded |
| The lamp site, first build | 161 s | 10 | 0.44 USD | The build was recorded |

These are the sessions of the last of five rounds, and each number is one measurement. Over the rounds, the first build of the banana site took between 163 and 295 seconds.

The first real build took 1,773 seconds and cost 5.86 USD. The cause was outside the plugin: a session that is started from inside another session of Claude Code is given the effort level of that session, and the level replaces the effort of every agent. The part "The effort of the agents" of `../claude-plugin/README.md` says how to see it.

The folder `conformance/build/` holds every session, the two sites as they were built, and what was found on the way.

Neither of the two measured sites has a server side. Sites with one were built in trials, which were not measured.

## Build and check

```
cd v0.2/ide-src
node build-cli.mjs ../../claude-plugin/tool
node build-agents.cjs ../../claude-plugin
node build.mjs ../../docs/ide.html
node build.mjs ../../claude-plugin/tool/ide.html
node build.mjs ../../docs/he/ide.html he
node build.mjs ../../claude-plugin/tool/ide-he.html he-empty
node build-stdlib.mjs ../../claude-plugin/skills/kavana/reference/stdlib-web.md
node build-docs.mjs ../../docs
node test1.mjs
node test2.mjs
node test3.mjs
node test4.mjs
node test5.mjs
node test6.mjs
node test7.mjs
node test7-ide.mjs
node test8.mjs
node test9.mjs
node test9-ide.mjs
node check-tutorial.mjs
cd ../..
claude plugin validate ./claude-plugin
node v0.2/conformance/stack-vue-python/check.mjs
node v0.2/conformance/rules/check.mjs
```

`test3.mjs` takes about 25 minutes. `ide-src/README.md` says what each test checks. The last two lines need the network and Python 3: the check of the template needs the network, and the check of the rules needs Python 3 and Node.js 24.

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
