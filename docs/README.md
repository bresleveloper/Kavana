# Kavana (כוונה)

**English** · [עברית](README.he.md)

A programming language one layer above the code: you write the structure as code and the behavior in words, and AI agents build a real Vue + Python site from it. Version 0.2, for trying out and for feedback.

## What is new in 0.2

- **[Writing in Hebrew](hebrew.md)**: Kavana files can be written in Hebrew, and there is [an IDE in Hebrew](https://bresleveloper.github.io/Kavana/he/ide.html), right to left. The generated code is in English
- **[Kavana for existing code](reverse.md)**: you already have a site? `/kavana:reverse` reads it and writes the Kavana files that describe it. Mapping changes nothing in your code. When the code changes, run it again and the Kavana files follow. When you change a Kavana file, an agent changes the code, and the tool stops where it cannot follow the change

## Where to start

- **[The tutorial](https://bresleveloper.github.io/Kavana/tutorial.html)** (in Hebrew): learn the language step by step, with the banana game at the top of the page
- **[The banana in the IDE, before the review](https://bresleveloper.github.io/Kavana/ide.html?sample=banana-pre-review)**: the code as a person wrote it, only in their own words
- **[The banana in the IDE, after the review](https://bresleveloper.github.io/Kavana/ide.html?sample=banana-post-review)**: the same code after an agent added what it understood (`intent`) and what it decided (`agent`)
- **[The source code of the banana](banana-code/web)**: the HTML, the CSS and the TypeScript (Vue files) that Kavana built from the files of the game
- **[Docs in English](index.md)**: the language, the tool and the plugin
- **[Docs in Hebrew (עברית)](he/index.md)**: the same pages, in Hebrew

## What is in the repository

- The folder [`claude-plugin`](../claude-plugin): the plugin for Claude Code. This is what you install
- The folder [`docs`](.): the docs, the tutorial, the IDE and the examples
- The folder [`v0.2`](../v0.2): the source code of the tool and of the IDE, and the tests

## Install

You need [Claude Code](https://claude.com/claude-code) and [Node.js](https://nodejs.org) (22.18 or later of the 22 line, or 24.11 or later: the packages of a site ask for it). To run a site that has a server you also need [Python](https://www.python.org) 3.10 or later.

**1. Add Kavana to Claude Code.** In a terminal:

```bash
claude plugin marketplace add bresleveloper/Kavana
```

**2. Install the plugin:**

```bash
claude plugin install kavana@kavana
```

**3. Build something.** Open an empty folder, run `claude` in it, and write to it:

```text
Build me a site in Kavana: one page with a button that tells a joke
```

That's it. Later, to update to a new version: `claude plugin update kavana@kavana`
