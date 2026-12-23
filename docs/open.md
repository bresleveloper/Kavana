# What is left open

This page lists what Kavana does not do yet, what it does and nobody has tried with real agents, and the limits that are known. It is here so that nobody counts on something that is not there.

## What is not built yet

### Sign-in

Kavana does not build sign-in yet. A project with a page that has `@auth` can be checked and reviewed. `kavana check` gives a warning on every such page, and `kavana next` stops before the review, names the pages, and says what still works: the check, the review, the entry points and the map.

How a visitor signs in, and how a person gets a role, are not settled yet. Nothing is built for a role.

One thing about `@auth` is known and not corrected. Adding `@auth` to a page builds that page again and not the router, because the list of the pages that need sign-in is not part of the fingerprint of the routes. It does not matter while sign-in is not built, and it is settled together with it.

### A library that comes from an address

A library that comes from an address, such as a git repository, is not supported yet. A library is taken from a folder. An `import` line that names an address is an error of the check, `K076`, and the message says what to do in the meantime: download the library into a folder, and import it from there. The library and the project are written in exactly the same way, so moving from a folder to an address later changes one line.

### The ready-made webparts as a library in Kavana

`WebpartsCommon` stays inside the tool: the ready-made webparts are a dictionary that the tool holds, and not Kavana files in a folder. So a ready-made webpart has no description lines of its own, and a decision that a builder makes about one has no place in the source. Such a decision is listed at the end of the build, and it is not kept from build to build.

### Another technology

There is one technology guide, for `@vue @python @tailwind` with `@sqlite`. The tool accepts other decorators, and a project with another combination can be checked and reviewed. It is not built.

### A bridge between the IDE and the plugin

`kavana ide` and `kavana hebrew ide` put a project into a page of the IDE, and nothing comes back: an edit in that page does not reach the files of the project. In the IDE, a request for an agent is copied by hand, and the answer is pasted back.

## What is there, and was not tried with real agents

The tests of the tool cover everything on this list. No real build has gone through it yet.

- **A service, a function and a table of a library.** They are checked by the tests of the tool, like the rest of the server side.
- **Building from a changed Kavana file in existing code.** The tests of the tool play its agents. See [Kavana for existing code](reverse.md).
- **A unit that fails twice.** In the measured builds a unit went back to its builder three times, twice from the tool and once from the checker, and each passed at its second try. A unit that fails twice at one level and goes up one level, and a unit that fails at every level, were played only in the tests, with made-up agents.

## What was tried only in trials

Real agents built these in trial projects. None of those builds was measured.

- **A site with a server.** Trial builds made a form that saves to a database, functions, a service, tables and api entries. One of them, the banana game, is in `docs/banana-code`: a database with two tables, four api entries and a function that saves the score. In the code of the server side `kavana verify` looks only for the rules of the columns (the constraints, the two ready-made checks, the queries) and for the form of an api entry; it looks for no other declared value there, and says so.
- **The rules of a column, on a real site.** The checks of the browser, of the server and of SQLite were run on cases, and they agree. Real builders have written the fixed forms of the guide in trial builds only. The tool refuses the patterns that are known to be slow, such as a group that repeats and can be read in more than one way, but it does not find every slow pattern: six repeats in a row that can take the same text take more than a second on a value of 60 characters, and `kavana check` waits as long when the source gives such a column such a value. The fixed pattern of the scan for injections knows the usual forms of an attack, and not every form: an attack that is encoded or split up by comments passes. It can refuse an honest text that quotes a whole attack, and it cannot be switched off for one column, so a column that holds code or SQL on purpose will refuse some honest text. Columns of type `image`, `color` and `date` are not scanned, and neither is a value of a form that is written to no column. A pattern is not written anew when the project changes: the review never changes a pattern that stands, and where one no longer fits, it asks you, with a new pattern in its question. A field of a form that is handed on inside a value in words (`{ name: lead.name }`) is not followed: the rule of its column is held when the row is written, and not at the form. With hundreds of data shapes that feed one chain of functions, `kavana check` gets slow. Not built yet: a rule above a field of a data shape, `@min` and `@max` above a date, your own message to the visitor when a value is refused, a rule that changes when the table already holds rows that break it, a model that checks a value while the site runs, and a security agent that checks the whole project at the end, from the list of entry points.
- **How the browser side reaches a function of the server.** The template holds one file for it, and no webpart knows more than the name of the function. The details inside that file are a first choice.
- **The planners.** A planner ran in one trial build, for one unit of effort level 4. No measured build had a unit of effort level 4 or 5.

## Known limits

- **Two reviews on two computers.** The saved review goes into the repository, so that a computer that pulls the project does not pay for a review of its own. Two reviews on two computers change the same file, and git may report a conflict there.
- **A small change still pays for a whole session.** In the measured builds, a change of one line took 86 seconds and cost 0.36 USD, where the first build of the same site took 211 seconds and cost 0.59 USD. The review, the check and the turns of the main agent are there in every build, whatever its size.
- **One measurement is one measurement.** The same first build was run in five rounds, while the instructions of the plugin were corrected, and it took between 163 and 295 seconds. A difference of tens of seconds between two builds may be chance.
- **Declared values that are not checked.** A value that one webpart passes on to another, and a value of the server side other than the rules of the columns, are not looked for in the code. The end of a build lists every value that was not checked, with the reason.
- **Nobody looks at the site.** A build ends when the code passes its checks. No agent opens the site in a browser.
- **The effort variable, where it was not measured.** `kavana init` turns `CLAUDE_CODE_EFFORT_LEVEL` off through the settings file of the project. That was measured against a level in the user's own settings file, with Claude Code 2.1.346. Against a variable that is set in the shell, or in a managed settings file, it was not measured. See the page [The plugin for Claude Code](plugin.md).
