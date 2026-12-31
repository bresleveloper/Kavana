# Kavana (כוונה)

**English** · [עברית](README.he.md)

A programming language one layer above the code: you write the structure as code and the behavior in words, and AI agents build a real site or app from it, in the technology you name. What Kavana has no word for goes into a freedom-zone, in any language. Version 0.4, for trying out and for feedback.

## Where to start

- **[The tutorial](https://bresleveloper.github.io/Kavana/tutorial.html)** (in Hebrew): learn the language step by step, with the banana game at the top of the page
- **[The image studio](https://bresleveloper.github.io/Kavana/image.html)** (in Hebrew): describe a picture in words, change a line, and only that part is drawn again. In Claude Code, write `Kavana image`
- **[The banana in the IDE, before the review](https://bresleveloper.github.io/Kavana/ide.html?sample=banana-pre-review)**: the code as a person wrote it, only in their own words
- **[The banana in the IDE, after the review](https://bresleveloper.github.io/Kavana/ide.html?sample=banana-post-review)**: the same code after an agent added what it understood (`intent`) and what it decided (`agent`)
- **[The source code of the banana](banana-code/web)**: the HTML, the CSS and the TypeScript (Vue files) that Kavana built from the files of the game
- **[Docs in English](index.md)**: the language, the tool and the plugin
- **[Docs in Hebrew (עברית)](he/index.md)**: the same pages, in Hebrew

## What is in the repository

- The folder [`claude-plugin`](../claude-plugin): the plugin for Claude Code. This is what you install
- The folder [`docs`](.): the docs, the tutorial, the IDE and the examples
- The folder [`v0.4`](../v0.4): the source code of the tool and of the IDE, and the tests

## Install

You need [Claude Code](https://claude.com/claude-code) and [Node.js](https://nodejs.org) (22.18 or later of the 22 line, or 24.11 or later). What else you need to build and run a site or an app depends on the technology you name. With no technology named, a site is built with Vue and a server in Python, and then you also need [Python](https://www.python.org) 3.10 or later.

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

## What is new in 0.4

- **The image studio**: describe a picture in words in a `.kavi` file, and agents draw it as an SVG. Change a line, press Save, and only that part is drawn again. In Claude Code, write `Kavana image`. See [the image studio](image.md)
- **Pictures with Blender**: add one line, `@blender`, above a picture, and it is drawn in 3D, with material, light and shadow. You need [Blender](https://www.blender.org/download/), which is free. See [drawing with Blender](image.md)
- **It stands alone**: a picture is no part of a build. A site uses a finished picture, as it uses any other file

## What is new in 0.3

- **Sign-in from plain words**: write `@auth("google account")`, or `@auth(Owner, "user and password")`, above what only signed-in visitors may use, and the build makes the sign-in. See [who may open a page](language.md#who-may-open-a-page-role-auth)
- **Planning on a system that works already**: write in its Kavana files what you want next, or ask Claude to, and nothing is built until you say so. `kavana plan`, or the Plan tab of the [IDE](ide.md), shows what is planned. `kavana next` builds all of it. On mapped existing code, `kavana next --build page:Reports` builds one part. In a large code base split into areas, both commands need `--area <name>`. See [planning something new](reverse.md#planning-something-new)
- **Apps and freedom-zones**: write `app`, `webapp`, `mobile-app` or `desktop-app` in place of `website`, and a `freedom-zone` for what Kavana has no word for, in any language. See [an app in place of a website](language.md#an-app-in-place-of-a-website)
- **Any technology builds**: a build uses the technology that you name above `website`, not only Vue and Python. Real builds were tried with only a few so far
- **Code of any size and language is mapped**: `/kavana:reverse` reads code in any language, and maps a large code base area by area
- **A database that is already in use**: when a change touches what the database holds, the build adds a new migration, so the change can reach a database that already has data
- **Known security problems**: a build has the packages checked for them. A critical one goes back once to be upgraded, and what cannot be upgraded is named at the end. A build of mapped existing code adds no package, and checks none

What is not built yet, and what was not tried: [What is left open](open.md).

## What is new in 0.2

- **[Writing in Hebrew](hebrew.md)**: Kavana files can be written in Hebrew, and there is [an IDE in Hebrew](https://bresleveloper.github.io/Kavana/he/ide.html), right to left. The generated code is in English
- **[Kavana for existing code](reverse.md)**: you already have a site? `/kavana:reverse` reads it and writes the Kavana files that describe it. Mapping changes nothing in your code. When the code changes, run it again and the Kavana files follow. When you change a Kavana file, an agent changes the code, and you are told what to check
