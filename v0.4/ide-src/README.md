# Source of the `kavana` tool and of the IDE, version 0.4

Two things are built from this folder, from the same language core:

- `../../claude-plugin/tool/kavana.mjs`, the command-line tool that the Claude Code plugin uses;
- `../../docs/ide.html`, the IDE: one self-contained HTML file.

Three more are written from the tool itself, so that they cannot grow old: the pages of six agents of the plugin, the list of the ready-made webparts in the plugin, and the lists inside the docs.

The description of the whole folder is in `../README.md`.

## The parts

| File | What it holds |
|---|---|
| `core1.js` | The dictionary of the ready-made webparts, the decorators, the types, the lexer and the tolerant parser |
| `core2.js` | The check, units and fingerprints, libraries and the import line, the plan and the work order, the briefs, the map, the entry points, and the review of stage 2 (request, answer, what still stands before a build, notes) |
| `core3.js` | Editor services (completion, hover, signature help, rename, quick fixes, formatting, "explain this line"), the structural preview, the layout of the map |
| `core4.js` | Reading the marks in the generated code and comparing them with the source (`verifyBuild`), which unit owns which file, the fingerprints of the code, the mapping, and the check sheet for the checker agent |
| `hebrew.js` | Kavana in Hebrew: the words, the English projection of a Hebrew file with its map of places, the way back for every edit and message. The tool and the Hebrew page use it |
| `hebrew-cli.js` | Only in the tool: `kavana-hebrew.json`, the two steps of `kavana next` that ask for English, briefs and check sheets in English, `kavana hebrew` |
| `samples.js` | The sample projects of the IDE and of the tests. Their reviews and notes are sample data written by hand |
| `ui1.js` | State, the built-in editor (works offline), the Monaco integration |
| `ui2.js` | The panels (Preview, Map, Review, Brief, Plan, Guide; Problems, Output, Notes, Changes), the commands, start-up |
| `ide-he.js`, `ide-he-labels.js`, `samples-he.js` | Only in the Hebrew page: the screen texts, the editor right to left, the samples in Hebrew |
| `style.css`, `shell.html` | Styling and the skeleton of the page |
| `cli.js` | The commands of the tool: `init`, `next`, `look`, `only`, `check`, `review`, `brief`, `plan`, `decide`, `verify`, `record`, `map`, `entry`, `explain`, `note`, `notes`, `units`. It reads the Kavana files of a folder and keeps its working files in `.kavana/` |
| `reverse.js`, `reverse-next.js`, `areas.js` | Existing code, in the tool only: places, coverage and the mapping, the steps of `kavana next` that map a project, and the areas of a large code base |

`core1.js` to `core4.js` and `hebrew.js` have no DOM dependencies and never call a model. The tool is these files, `agents.js`, `hebrew-cli.js`, `reverse.js`, `reverse-next.js`, `areas.js` and `cli.js`; the IDE is the first three plus the `ui` files. So the IDE and the tool can never disagree about what a source means.

## Build

```
node build-cli.mjs ../../claude-plugin/tool          # the tool: one file, no dependencies
node build-agents.cjs ../../claude-plugin            # the builders, the planners and the checker of the plugin
node build.mjs ../../docs/ide.html              # the IDE
node build.mjs ../../claude-plugin/tool/ide.html   # the same page, next to the tool: kavana ide puts a project into it
node build.mjs ../../docs/he/ide.html he      # the IDE in Hebrew, right to left
node build.mjs ../../claude-plugin/tool/ide-he.html he-empty   # the page that `kavana hebrew ide` puts a project into
node build-stdlib.mjs ../../claude-plugin/skills/kavana/reference/stdlib-web.md   # the list of the ready-made webparts, from the dictionary
node build-docs.mjs ../../docs                # the lists inside the docs, in English and in docs/he
node build-image.mjs ../../docs/image-studio.html   # the image studio on the web: the page of claude-plugin/image with its example, and the drawing in image-demo-trees.svg
node build-image.mjs ../../docs/image-studio-blender.html cat   # the same page for the cat that Blender drew, with its code, and the gray cat in image-demo-cat.svg and .py
```

`build-agents.cjs` writes six pages. The other seven, in `../../claude-plugin/agents/`, are written by hand, and the script leaves them alone: the reviewer and, for existing code, the map lead, the map planner, the outliner, the mapper, the map checker and the builder of existing code.

A second run of each command changes no byte.

## Check

```
node test1.mjs               # the language core: the samples, the one-line change, the forms of 0.1, libraries, the review, error cases
node test2.mjs               # editor services: completion, hover, fixes, formatting, explain, the map, the Changes panel
node test9.mjs               # Kavana in Hebrew: every word, the projection and the way back, and a whole build of the tool with no model. --write-words writes the table of words into the pages
node test9-ide.mjs           # the Hebrew page without a browser
node test3.mjs               # the tool, end to end, on copies of ../../docs/examples and of ../conformance/build/banana-phase1. Build the tool first. About 25 minutes
node test4.mjs               # who does the work of each kind of agent: the setting "agents", command lines and their approval
node test5.mjs               # the word `api`, the two REST words and the messages of the check
node test6.mjs               # api entries and the REST API of a table in the tool
node check-tutorial.mjs      # the tutorial, ../../docs/tutorial.html: every example passes the check of the tool, and every word of the language is in an example
node test7.mjs               # existing code: places, the setting, verify and record. Build the tool first
node test7-ide.mjs           # kavana ide: the two pages and their server
node test8.mjs               # existing code: kavana next, with made-up agents. Build the tool first
node test10.mjs              # a large code base: the areas, look, only and the models, with made-up agents. Build the tool first
node test11.mjs              # a guide, not a gate: what is large, unclear or missing does not stop the work, and what protects the user still does, with made-up agents. Build the tool first
node test12.mjs              # a technology that Kavana does not know, with made-up agents: the frame, the marks, the files that no description claims. Build the tool first
node test17.mjs              # the image studio, claude-plugin/image: its server, with a stand-in for claude, and its page on the web. Build the page first
node test18.mjs              # the image studio with @blender: its server and blender.mjs, with stand-ins for claude and for Blender
```

`test3.mjs` runs the tool as a program, in folders of its own outside this folder. It holds, among others: every example through the check, a whole build through `kavana next` in which made-up agents stand in for the real ones, the copy of the code that the tool keeps, libraries, the files that the tool reads and writes, the docs, and what the pages of the plugin say against what the tool does.

Everything here reads only files of this folder: nothing is read from draft 2 (commit 42f69e1) or from draft 3 (commit 6e95a00).

## Licence

Kavana is published under the Apache License, Version 2.0. The full text is in the file `LICENSE`, in the root of the repository.

Copyright 2026 The Kavana Authors.
