# Kavana 0.4: the docs

Kavana is a programming language that sits one layer above the code. Structure is written as code: a website or an app, its pages, webparts, interfaces, a database, services and functions. Descriptions are written in words. What Kavana has no word for goes into a freedom-zone, in any language. Agents turn it all into code, in the technology the project chose.

A Kavana file reads like pseudo-code. A person who cannot program can read it line by line and say what the system does. Whoever writes Kavana never has to read the generated code.

These pages are the reference: everything the language has, and everything the tool does. To learn Kavana step by step, read the tutorial first (`tutorial.html`, in the folder of these pages; it is in Hebrew). The tutorial teaches, and these pages are where things are looked up.

## A first look

This is a whole site. It has one page, with a headline and one webpart that is described in words.

```kavana
@vue @python @tailwind
website Bakery {
    page Home at "/" {
        WebpartsCommon.Hero(title: "Fresh bread", subtitle: "Every morning at six.")
        webpart("today's breads in a row, each with its name under it")
    }
}
```

- `website Bakery` is the project.
- The line with the `@` signs chooses the technology. Technology appears nowhere else, except in the words of a website or an app, and in a freedom-zone.
- `page Home at "/"` declares a page and its address.
- `WebpartsCommon.Hero(...)` places a ready-made webpart: one of the webparts that come with the language. It takes exact values.
- `webpart("...")` builds a webpart from a description. What is between the quotes is what the user said, in the user's own words.

## The six stages of a build

A build turns the Kavana files into code. It always passes the same six stages, and one command of the tool runs them: `kavana next`.

![The six stages of a build, drawn as a circle: Check, Review, Brief, Build, Verify, Record](six-stages.svg)

| # | Stage | Who | What happens |
|---|---|---|---|
| 1 | Check | the tool | Every Kavana file is read and checked: names, types, values, contracts. An error stops the build. |
| 2 | Review | one large agent | The agent reads the whole project before anything is built. It writes what each description means into the source, and asks the user about what cannot be built as written. |
| 3 | Brief | the tool | The tool finds what changed since the last build, and writes a brief for each unit that has to be built. |
| 4 | Build | small agents, one for each unit | First one agent builds the frame: what belongs to no single unit. Then each agent builds one unit from its brief. What it decides on the way is written into the source. |
| 5 | Verify | the tool, then an agent | The tool compares the code with the source. Then the build and the checks of the technology run. Then one agent checks that the code does what the descriptions say, and keeps the protections. |
| 6 | Record | the tool | The tool writes down what was built from what, so that the next build touches only what changed. |

After a build is recorded, the next change starts the circle again. A change of one line passes the same six stages, and builds one piece of code.

The page [The six stages of a build](stages.md) has each stage in full.

## The pages

| Page | What it holds |
|---|---|
| [The language](language.md) | Everything that can be written in a Kavana file: every declaration, and every line inside a page, a webpart and a function. |
| [The grammar](grammar.md) | The grammar itself, rule by rule, with what each rule means. It is the core of the language. |
| [Descriptions](descriptions.md) | The three lines of a description: what the user said, what it means, and what the agents decided. |
| [Libraries](libraries.md) | Kavana source in a folder of its own, that several projects use. |
| [The ready-made webparts](webparts.md) | The 23 webparts of `WebpartsCommon`, with every value each one takes. |
| [Types, decorators and the theme](types.md) | The types of values, the lines that start with `@`, and the keys of the theme. |
| [The tool](tool.md) | The command `kavana`: every command and what it does. |
| [The six stages of a build](stages.md) | What happens in each stage, who does it, and what stops it. |
| [The project](project.md) | The files of a project, its settings, and what goes into the repository. |
| [The messages](messages.md) | Every message of the check, by its number. |
| [The plugin for Claude Code](plugin.md) | How to install the plugin, and how to build a site with it. |
| [Kavana for existing code](reverse.md) | A site that was not built with Kavana: how Kavana writes the Kavana files that describe it. |
| [The IDE](ide.md) | The editor in the browser: one HTML file. |
| [Writing in Hebrew](hebrew.md) | How to write Kavana files in Hebrew, and what stays in English. |
| [The image studio](image.md) | A picture that is described in words and drawn by agents: change a line, and only that part is drawn again. |
| [What is left open](open.md) | What Kavana does not do yet, and what was not tried. |

## The words of these pages

A few words are used on every page, always with the same meaning.

| Word | Meaning |
|---|---|
| the Kavana files | The source: the files that end with `.kav`. They are what a person reads and edits. |
| the generated code | The code that the agents write from the Kavana files. Nobody edits it by hand. |
| a unit | One thing that is built by one agent: the site itself, a page, a webpart, an interface, a function and so on. |
| the frame | The code of the unit `site`: what belongs to no single unit, such as the packages, the settings and the shared code. It is built first, and its page `FRAME.md` tells the other agents about it. |
| a clause | One line or one small part of a unit, that has its own piece of code. A change of one clause builds one piece of code. |
| a description | Words in place of structure. It has three lines: `human`, `intent` and `agent`. |
| a ready-made webpart | A webpart that comes with the language, such as `WebpartsCommon.Hero`. |
| the tool | The command `kavana`. It never calls a model. |
| an agent | A model that does one job in a build: the reviewer, a builder, a planner or the checker. |
| the user | The person who writes the Kavana files and asks for a build. The messages of the tool also say "the human": the same person, named after the `human` line of a description. |

## Licence

Kavana is published under the Apache License, Version 2.0: the language, the tool, the plugin, the ready-made webparts, the IDE, the examples and these pages. The full text is in the file `LICENSE`, in the root of the repository.

Copyright 2026 The Kavana Authors.
