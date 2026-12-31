# What is left open

This page lists what Kavana does not do yet, what it does and nobody has tried with real agents, and the limits that are known. It is here so that nobody counts on something that is not there.

Most of what is missing, and what is unclear, does not stop you. Your agent decides what is unclear the way you most likely mean it, adds what is missing in your project, tells you, and notes what was missing in `.kavana/missing.md`. Nothing sends that file. If you want to help, send it to the makers: the [issues of the repository](https://github.com/bresleveloper/Kavana/issues).

## What is not built yet

### A library that comes from an address

A library that comes from an address, such as a git repository, is not supported yet. A library is taken from a folder. An `import` line that names an address is an error of the check, `K076`, and the message says what to do in the meantime: download the library into a folder, and import it from there. The library and the project are written in exactly the same way, so moving from a folder to an address later changes one line.

### The ready-made webparts as a library in Kavana

`WebpartsCommon` stays inside the tool: the ready-made webparts are a dictionary that the tool holds, and not Kavana files in a folder. So a ready-made webpart has no description lines of its own, and a decision that a builder makes about one has no place in the source. Such a decision is listed at the end of the build, and it is not kept from build to build.

### A bridge between the IDE and the plugin

`kavana ide` and `kavana hebrew ide` put a project into a page of the IDE, and nothing comes back: an edit in that page does not reach the files of the project. In the IDE, a request for an agent is copied by hand, and the answer is pasted back.

### An agent run by a command line

`kavana.json` may name a command line for a kind of agent, and `kavana agents approve` approves it. Running it is not built yet: the agents run inside Claude Code. See [The tool](tool.md).

### Hebrew when existing code is mapped

The Kavana files of [existing code](reverse.md) are written in English, also for a user who writes Hebrew.

### The tutorial in English

The tutorial and the front page of the website are in Hebrew only.

## What is there, and was not tried with real agents

The tests of the tool cover everything on this list. No real build has gone through it yet.

- **A service, a function and a table of a library.** They are checked by the tests of the tool, like the rest of the server side.
- **A build in another technology.** Real builds were tried only with a few: Vue with Python and SQLite; React and TypeScript with Supabase, or with Node and SQLite; and web apps in TypeScript with no server. The Supabase build was tried on a local PostgreSQL stand-in, not on a real Supabase. The tests of the tool play a build in another technology with made-up agents.
- **`mobile-app` and `desktop-app`.** The words for a phone app and for a desktop program.
- **The REST API of a table.** A builder writes it, and no real build has written one yet.
- **Sign-in with an outside account,** such as Google. It needs keys from the provider, and no real sign-in through one was tried.
- **A unit that fails twice.** In the measured builds a unit went back to its builder three times, twice from the tool and once from the checker, and each passed at its second try. A unit that fails twice at one level and goes up one level, and a unit that fails at every level, were played only in the tests, with made-up agents.

## What was tried only in trials

Real agents built these in trial projects. None of those builds was measured.

- **A site with a server.** Trial builds made a form that saves to a database, functions, a service, tables and api entries. One of them, the banana game, is in `docs/banana-code`: a database with two tables, four api entries and a function that saves the score. `kavana verify` proves none of the values, rules or queries of that code: the agent that checks the code reads them.
- **The rules of a column, on a real site.** The checks of the rules and the two scans are written by builders, and an agent reads them: the tool does not prove them, and no real site with them as they are written now was tried yet. The tool refuses the patterns that are known to be slow, such as a group that repeats and can be read in more than one way, but it does not find every slow pattern: six repeats in a row that can take the same text take more than a second on a value of 60 characters, and `kavana check` waits as long when the source gives such a column such a value. A scan for injections knows the usual forms of an attack, and not every form: an attack that is encoded or split up passes. It can refuse an honest text that quotes a whole attack, and it cannot be switched off for one column, so a column that holds code or SQL on purpose will refuse some honest text. A pattern is not written anew when the project changes: the review never changes a pattern that stands, and where one no longer fits, it asks you, with a new pattern in its question. A field of a form that is handed on inside a value in words (`{ name: lead.name }`) is not followed: the rule of its column is held when the row is written, and not at the form. With hundreds of data shapes that feed one chain of functions, `kavana check` gets slow. When a rule changes, the rows that are there already stay. The rule holds for what is written from now on. Not built yet: a rule above a field of a data shape, `@min` and `@max` above a date, your own message to the visitor when a value is refused, finding or fixing old rows that break a changed rule, a model that checks a value while the site runs, and a security agent that checks the whole project at the end, from the list of entry points.
- **Building from a changed Kavana file in existing code.** Tried in two small trials on a copy of Flask's tutorial app, with one changed line each: one line of code changed, and the app's 24 tests passed. A third run built a planned new page into a copy of that app. A second agent checked its descriptions, and the page was not run. A large change was not tried. Building one part with `kavana next --build <part>` was not run with real agents, only `--build none`. See [Kavana for existing code](reverse.md).
- **Sign-in.** A trial build made sign-in with a user name and a password, with one role, in a site with React, TypeScript, Node and SQLite.
- **A change to a database that is in use.** In a trial a limit of a column was changed after the site was built, and a new migration was added. It was tried on a local PostgreSQL stand-in, not on a real Supabase.
- **Apps and freedom-zones.** A trial build made a web app with a freedom-zone.
- **The planners.** A planner plans the frame of a new site, and did so in trial builds, none of them measured. No measured build had a unit of effort level 4 or 5.

## Known limits

- **Two reviews on two computers.** The saved review goes into the repository, so that a computer that pulls the project does not pay for a review of its own. Two reviews on two computers change the same file, and git may report a conflict there.
- **A small change still pays for a whole session.** In the measured builds, a change of one line took 86 seconds and cost 0.36 USD, where the first build of the same site took 211 seconds and cost 0.59 USD. The review, the check and the turns of the main agent are there in every build, whatever its size.
- **One measurement is one measurement.** The same first build was run in five rounds, while the instructions of the plugin were corrected, and it took between 163 and 295 seconds. A difference of tens of seconds between two builds may be chance.
- **Values, rules, queries and sign-in are read, not proven.** The tool proves that every clause has code, or a reason why it needs none. What the source states exactly, the rules of the columns, that a value reaches a query only as a parameter, and that whatever is closed is refused to anyone who may not use it, an agent reads in the code, and an agent can miss something. That is weaker than a proof.
- **Nobody looks at the site.** A build ends when the code passes its checks. No agent opens the site in a browser.
- **Migrations of a removed unit.** The tool deletes the files of a unit that left the source, also migrations that already ran, and some database tools complain when such a file is missing.
- **Old migrations.** That an old migration file was kept is checked by its text alone. When a clause leaves the source, its marks still leave the old file, so the file changes.
- **One more agent than before.** The frame of a site is built before everything else, and a large model plans it, also for a tiny site. A project that was built with 0.2 keeps its code, and its first change costs one more agent, which writes `FRAME.md`. The times and prices above were measured before this.
- **A change of only who may use something** does not build the frame of the site again. It fails on the closed side: what you have just opened may stay closed.
- **A freedom-zone that no page or webpart names is open to everyone,** also when only a function of a closed page uses it. Write `@auth` above it.
- **Comments inside a long description.** When the review writes into a long description in a function or a webpart, the comments inside it are lost.
- **A build can add what you did not ask for.** In one trial the session added choices that nobody asked for, such as a sound. Read the Kavana files that it writes.
- **Planning on existing code.** Only a new part is recognised as built by hand, and a planned change of a part that exists is not. `kavana next --build` of a page does not take along a planned page that it links to. A planned line that was built by hand only in part can have its built half described twice.
- **A reserved word used as a name** gives a long list of errors, where one would do.
- **The Hebrew IDE draws some lines wrongly.** In code that runs right to left, a line that starts with a sign is drawn in the wrong order: `@vue @python @tailwind` looks like `vue @python @tailwind@`, and the color `#FFD93D` like `FFD93D#`. The text itself does not change.
- **The two pages of a mapped project load their editor from a public server,** and do not check that the file which arrived was not changed. With `?lite` at the end of the address they use the built-in editor.
- **Mapping does not make code short.** On a trial app of about 500 lines of code, the Kavana files had about 140 lines before the review and about 300 after it, not counting blank lines: the review turns each description into a block of five lines. Files that hold logic shrink the least.
- **`.kavana/missing.md` hides only secrets of a known form.** Read it before you send it. When existing code is mapped, its freedom-zones are not noted there.
- **How 0.3 was tried.** What is new in it was tried on Linux only, with the plugin loaded from its folder and not installed the usual way. A mapping in which the helper agents ask for permission was not tried.
- **How the image studio was tried.** It was tried on Windows, in Chrome and in Edge, with the plugin loaded from its folder and not installed the usual way. Real agents drew only a few changes and a few pictures. What happens when something goes wrong was tried with stand-in agents. It was not tried on macOS or Linux, over ssh, or on a phone. See [The image studio](image.md).
- **How drawing with Blender was tried.** With Blender 5.3 on Windows, on the processor only. The graphics card, other versions of Blender, macOS and Linux were not tried. One drawing took about a quarter of an hour or more. In the cat picture, hiding or moving a part can leave a trace, and a viewer without `mix-blend-mode` draws the lights and shadows wrong. See [The image studio](image.md).
- **A large code base was tried only in part.** Mapping a code base area by area is checked by the tests of the tool, with made-up agents. No code of more than 15,000 lines was mapped from start to end by real agents.
- **The effort variable, where it was not measured.** `kavana init` turns `CLAUDE_CODE_EFFORT_LEVEL` off through the settings file of the project. That was measured against a level in the user's own settings file, with Claude Code 2.1.346. Against a variable that is set in the shell, or in a managed settings file, it was not measured. See the page [The plugin for Claude Code](plugin.md).
- **An app is not seen on a device.** No app was tried on a real phone or in a real desktop window. Code whose tools are not on the computer, such as Swift, is written and not built.
