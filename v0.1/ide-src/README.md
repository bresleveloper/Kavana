# Source of the `kavana` tool and of the IDE, version 0.1

Two things are built from this folder, from the same language core:

- `../plugin/tool/kavana.mjs`, the command-line tool that the Claude Code plugin uses;
- `../06-ide.html`, the IDE: one self-contained HTML file.

Three more are written from the tool itself, so that they cannot grow old: the pages of six agents of the plugin, the list of the ready-made webparts in the plugin, and the lists inside the docs.

The description of the whole folder is in `../README.md`.

## The parts

| File | What it holds |
|---|---|
| `core1.js` | The dictionary of the ready-made webparts, the decorators, the types, the lexer and the tolerant parser |
| `core2.js` | The check, units and fingerprints, libraries and the import line, the plan and the work order, the briefs, the map, the entry points, and the review of stage 2 (request, answer, what still stands before a build, notes) |
| `core3.js` | Editor services (completion, hover, signature help, rename, quick fixes, formatting, "explain this line"), the structural preview, the layout of the map |
| `core4.js` | Reading the tags in the generated code and comparing them with the source (`verifyBuild`), the values that the source declares exactly, the fingerprints of the code, the mapping, the profile of a technology (where the files of each unit go), and the check sheet for the checker agent |
| `samples.js` | The sample projects of the IDE and of the tests. Their reviews and notes are sample data written by hand |
| `ui1.js` | State, the built-in editor (works offline), the Monaco integration |
| `ui2.js` | The panels (Preview, Map, Review, Brief, Plan, Guide; Problems, Output, Notes, Changes), the commands, start-up |
| `style.css`, `shell.html` | Styling and the skeleton of the page |
| `cli.js` | The commands of the tool: `init`, `next`, `check`, `review`, `brief`, `plan`, `scaffold`, `decide`, `verify`, `record`, `map`, `entry`, `explain`, `note`, `notes`, `units`. It reads the Kavana files of a folder and keeps its working files in `.kavana/` |

`core1.js` to `core4.js` have no DOM dependencies and never call a model. The tool is these four files plus `cli.js`; the IDE is the first three plus the `ui` files. So the IDE and the tool can never disagree about what a source means.

## Build

```
node build-cli.mjs ../plugin/tool          # the tool: one file, no dependencies
node build-agents.cjs ../plugin            # the builders, the planners and the checker of the plugin
node build.mjs ../06-ide.html              # the IDE
node build-stdlib.mjs ../plugin/skills/kavana/reference/stdlib-web.md   # the list of the ready-made webparts, from the dictionary
node build-docs.mjs ../docs                # the lists inside the docs, in English and in docs/he
```

`build-agents.cjs` writes six pages. The page of the reviewer, `../plugin/agents/kavana-reviewer.md`, is written by hand, and the script leaves it alone.

A second run of each of the five changes no byte.

## Check

```
node test1.mjs               # the language core: the samples, the one-line change, the forms of 0.1, libraries, the review, error cases
node test2.mjs               # editor services: completion, hover, fixes, formatting, explain, the map, the Changes panel
node test3.mjs               # the tool, end to end, on copies of ../examples and of ../conformance/build/banana-phase1. Build the tool first. About 25 minutes
node check-tutorial.mjs      # the tutorial, ../04-tutorial.html: every example passes the check of the tool, and every word of the language is in an example
```

`test3.mjs` runs the tool as a program, in folders of its own outside this folder. It holds, among others: every example through the check, a whole build through `kavana next` in which made-up agents stand in for the real ones, the values that the source declares, the copy of the code that the tool keeps, libraries, the files that the tool reads and writes, the docs, and what the pages of the plugin say against what the tool does.

One more check lives outside this folder, because it needs the network:

```
node ../conformance/stack-vue-python/check.mjs    # the Vue template and its guide, built from a clean copy (runs npm ci), and the commands that kavana next prints
```

Everything here reads only files of this folder: nothing is read from draft 2 (commit 42f69e1) or from draft 3 (commit 6e95a00).

## Licence

Kavana is published under the Apache License, Version 2.0. The full text is in the file `LICENSE`, in the root of the repository.

Copyright 2026 The Kavana Authors.
