# Kavana for existing code

## What it does

You have a website with a server that was not built with Kavana. Kavana reads it and writes the Kavana files that describe it: its pages, what each one shows, what happens when something is sent, and its tables. A person who cannot program can read them. Mapping changes nothing in your code. After it you can go on from either side: change the code and the Kavana files follow, or change a Kavana file and an agent changes the code.

## Start

Commit your work first. Install [the plugin for Claude Code](plugin.md), open Claude Code in the folder of your project, and say `map this project to Kavana`, or type `/kavana:reverse`. You can also type just `/kavana`: Claude Code says what Kavana is and what your folder holds, and asks what you want.

Before anything is written, Claude Code tells you how large your code is and about how many agents it takes, that it is slow and uses your Claude limits, and that no line of your code changes. Then it asks whether it may start an Opus agent that first reads the code and writes a plan, and then runs the others: Haiku and Sonnet for the simple parts, Opus for the hard ones. You can start with a small part, such as one folder.

Every first mapping starts with that plan, also of ten lines. It is in `kavana/plan.md`, for you to read: what the code is, how it becomes Kavana, whether it is mapped in one go or area by area, and what is left out, and why. Then the mapping starts without a second question. When you asked only for the plan, it stops there.

The tool first says which folders and files it leaves out, such as your tests. Agents then describe the rest, part by part. Code that Kavana has no word for, such as a part in another language, is described in a freedom-zone. The tool checks that every line of code that it read is under a description, or is listed as left out, with a reason. An agent checks each description against its lines. At the end you are told what was done, or why it stopped.

You can stop at any time. The mapping runs in the background: you can go on talking and ask how far it is; closing the session stops it, and `go on with the mapping`, also in a new session, carries on from where it stood.

## What you get

| What | Where | What it holds |
|---|---|---|
| The plan | `kavana/plan.md` | What the code is, how it becomes Kavana, and what is left out. Written before anything is translated. |
| The Kavana files | `kavana/*.kav` | Your site, as structure and words. |
| The mapping | `kavana/kavana-map.json` | For each description, the places in the code that it tells of. |
| Two pages | `.kavana/ide/` | The Kavana files, to read in a browser. |
| The settings | `kavana.json` | The settings of Kavana for this project. |
| The saved review | `.kavana/review.json` | What the review said. It goes into the repository. |
| Lines in `.gitignore` | `.gitignore` | They keep the working files of this computer out of the repository. |
| A line in `.claude/settings.json` | `.claude/settings.json` | `CLAUDE_CODE_EFFORT_LEVEL` with an empty value, so that each agent runs at its own effort. |
| Questions | at the end of the run | Where something looks wrong, or can be read in two ways. |

If you already have a `.gitignore` or a `.claude/settings.json`, the tool adds its lines to the file and leaves the rest as it was.

Answer a question to Claude Code in your own words, and the answer is saved. A bug stays described as it is until the code changes. You are also told what was left out and why, and what Kavana has no word for.

One entry of the mapping, from a made-up app that keeps a list of tools:

```json
"function:addTool/line:1": {"source": "2ffc66ef", "code": "e89cc9dd", "places": [
  {"file":"app/main.py","mark":"@app.route(\"/add\", methods=[\"POST\"])","lines":5,"code":"4c99eef9","from":14}]}
```

It belongs to the description `"refuse an empty name with the message Name is required"`, the first line of the function `addTool`. Its code is 5 lines of `app/main.py`: `mark` is the first of them, and `from` is its line number when it was mapped. The mapping also holds a short fingerprint of every line of each file. By these the tool finds the place again, also after lines were added above it, and sees what changed. `source` and `code` are fingerprints of the description and of the code, by which the tool sees which side changed.

### A large code base

Code of more than 15,000 lines is mapped area by area, and so is a part that you ask for first, and smaller code when the plan leaves code out or finds more than one area in it. The plan names the areas, in their order. An area is one subject, with its pages, its server side and its tables. Each area is mapped by itself, one after the other, and a finished area stays when you stop.

| What | Where | What it holds |
|---|---|---|
| One area | `kavana/<area>/` | Its Kavana files, its mapping `kavana-map.json` and its report `report.md`. |
| The list of areas | `kavana/areas.json` | The areas, and the code of each. |
| The overview | `kavana/overview.md` | The areas, in a table to read. |
| The working files | `.kavana/areas/<area>/` | The state of each area. |

An area that could not be mapped is set aside with its reason, and the work goes on with the next.

## The two pages

Both are [the IDE](ide.md) with your project in it, and they show no code. In a large code base each area has its own two pages, made when you ask to read that area.

- **Before the review:** each description as it was written from the code, in one line.
- **After the review:** also the intent of each description, and the findings of the review.

Claude Code starts a small server and gives you a link to each. The server listens only on the machine it runs on, and stops after 60 minutes without a visit. The two files also open straight from the disk.

If your project is on a remote machine, Claude Code also gives you a line like this one. Run it on your own computer, leave it open, and open the links there.

```text
ssh -N -L <port>:127.0.0.1:<port> <user>@<server address>
```

The pages hold your whole Kavana source: think before you share them.

When a page is opened, it loads its editor from a public server (`cdnjs.cloudflare.com`, or else `cdn.jsdelivr.net`). Add `?lite` to the end of the address to use the built-in editor instead: it works offline.

## Planning something new

The Kavana files can say more than the code does. Write there what you want next, or ask Claude to: "in Kavana, plan a page with a monthly report, and build nothing yet". Until it is built, it is a plan, and it stands in the same files.

To see what is built and what is not, ask Claude, or run `kavana plan`. It lists what is planned, what is in the code already, and which files changed since the mapping. It changes nothing.

A plan can wait. `kavana next --build none` brings the Kavana files up to date with the code and builds nothing. A planned new part that somebody built meanwhile is found, and leaves the plan. When only some of its lines were built, the others stay planned. A planned change of a part that exists already is not recognised as built.

When you want it built, say so. `kavana next` builds all of the plan, and `kavana next --build page:Reports` builds one part, with what it needs. In a large code base split into areas, a plain `kavana next` does not build the plan: run `kavana next --area <name>` for one area. There every `--build`, also `--build none`, needs `--area <name>`.

## After the code changed

Change the code, yourself or with an AI that knows nothing of Kavana. Then say `bring the Kavana files up to date`. What changed in the code is described again, and every description in a changed file is checked again. You are told what each changed description said before and says now. The code stays as it is. In a large code base only the areas whose files changed are described again, and code that no area holds yet is planned and mapped as new areas.

When a Kavana file and the code changed at the same place, your agent keeps both: it copies the Kavana files, lets them follow the code, and then puts your words back into them, so that they are built into the code as it is now. Where your words and the new code contradict each other, the code's version stays, and you are told both. When you already said which side is right, that side is followed.

## After a Kavana file changed

A change that is a plan for later waits: see "Planning something new" above.

Commit your work first. Change a line in a Kavana file, and say `build what I changed in the Kavana files`, or type `/kavana:reverse`.

1. The changed lines are reviewed.
2. One agent changes the code, in place, in the style of the code around it. The tool compares every file before and after: a change outside the places of your lines goes back to the agent, and the third time the run stops.
3. The commands of `"commands"` in `kavana.json` are run, such as your tests. They run on your computer, so you are shown the list and asked first, and again when the list changes. The approval is kept outside the project, in `~/.kavana/approved.json`.
4. A second agent checks the code against the descriptions, and you are told what changed.

A change is built also where the tool cannot follow or check it, and the last step tells you what to look at:

- **The order.** When lines or their steps changed their order, a line moved to another function, a function got a new name, or several lines of one function changed at once, the change is built, but the order is not proven. It is named under `ORDER NOT PROVEN`: read `git diff`. When you change one line of a function at a time, the tool can follow more.
- **What the tool cannot see.** When no line of code changed for a changed description, or code of a line that you took out is still there, the checking agent reads those lines. The last step lists them: only the builder says that the code does them.
- **The check.** When the checking agent still disagrees after two rounds, the change is recorded with those lines open, and the last step says that first.

It still stops for these:

| It stops when | What you do |
|---|---|
| The builder three times puts new code on the wrong side of the lines around it, or changes code that is not part of your change. | Nothing is put back, and a copy of the files is kept. Say whether to try again, or put back what you do not want. |
| The change needs a new package or a change of settings. | You decide. After your yes, your agent makes the change, and the build runs again. |
| The change needs a new column. | You decide, and the code is changed outside Kavana. |

Before the agent starts, the tool copies all files of the project, the code, `.env`, data and pictures too, into a new folder, `.kavana/before-build/1/`, then `2/` and so on. It never writes over a copy and never deletes one: delete them when you do not need them. When a file that is no code changed while the build was open, the tool stops, names it and says where the copy is. It puts nothing back by itself, for you or your running site may have made the change.

Do not edit the project while the agent works: nobody can tell your lines from the agent's. If you did: before the tool sends work back to the agent it makes another copy, and it lists what was sent back and which lines are gone since, with the folder that holds them. A line of yours that the agent wrote over before it reported has no copy.

At the end you are told that the changed lines were built and checked one by one. The order between the lines is not checked: read `git diff`.

## Settings

Four settings in `kavana.json` are for a project like this.

- `"leave"`: the folders and files that are not described. Your tests, and what `.gitignore` names plainly, are put there at the start, and you can change the list.
- `"read"`: kinds such as `".xml"`, or files and folders, that are read although they are left out by themselves. Files that may hold secrets never are.
- `"commands"`: the checks of your project, such as `["python -m pytest"]`, which are run after an agent changed the code. The list is empty at the start.
- `"only"`: the folders and files to map first. When you choose a part, Claude Code writes it with `kavana only <path>`. Without it, all the code is mapped, and `kavana only --all` takes it out.

Installed packages and folders of built files, such as `dist`, are left out in any case. The text of `.env` files and key files never goes into the map or the pages. Before an agent changes code, the tool copies them as they are, inside your project, into `.kavana/before-build/`, which stays out of git. The agents are told not to open them, but that is an instruction and not a lock: an agent that reads your code could open them.

## What it does not do

- Kavana did not build your code and does not vouch for its safety: not for its sign-in, its database queries or its defence against injections.
- It is meant for websites with a server, of any size, and every trial of it was on a website with a server. Other code, such as a phone or desktop app, is not refused, but mapping it was not tried. Above 15,000 lines of code it works in areas of up to 15,000 lines each, and a single larger file is an area of its own. One update follows at most 1,500 changed lines. After a larger change you are told how much changed, and asked, and the code is mapped anew, with a new plan. Your Kavana files stay.
- It reads code in any language: every text file counts, whatever its ending, also with none. Not read: files that are no text, files over 1 MB, files that a program packed into a few very long lines, what `.gitignore` names, and kinds that hold data or settings, such as `.json`, `.yml`, `.xml`, `.csv` and translations. You are told of them, by kind. To have one read, name it in `"read"`. Pictures, fonts, archives, lock files, markdown and licences are passed over silently.
- A secret kept under a neutral name, such as `KEY2`, is not recognised: only its form, or a name such as `password` or `token`, gives it away. Look through the Kavana files and `kavana-map.json` before you publish them.
- An edit in one of the two pages does not reach your files.
- The Kavana files of existing code are written in English.

## How far it was tested

The first trial, on a small web app that others wrote: about 500 lines in 12 code files.

- The code was not changed, and the checks of the tool passed.
- About 11% of the lines are left out of the descriptions, each with a reason.
- Of 53 facts about the app that were listed beforehand, the Kavana files told 49. Among the missing: passwords are salted before they are stored, and the database sets the id.
- The checking agent found 5 of 5 errors that were planted in the Kavana files.
- 5 of 5 questions about the app were answered from the Kavana files alone.
- After a small change of the code (a longest title, checked in two places), the update changed only descriptions of those two places, and no line of the code.

A second trial, on a large code base: a copy of CTFd, about 58,000 lines. One area of 922 lines was mapped to the end, in about ten minutes, for about $3 at API list prices. Stopping and going on in a new session was tried, and so was the case where a subagent cannot start agents of its own. The whole of a large code base was not mapped.

Changing the code from a Kavana file was tried with real agents in two small trials, on a copy of Flask's tutorial app, with one changed line in a Kavana file each time. In each, one line of code changed, and the app's 24 tests passed. A third run built a planned new page into a copy of the same app. A second agent checked its descriptions, and the page was not run. A large change was not tried. Building one part with `kavana next --build <part>` was not run with real agents, only `--build none`.

## Known limits

- Whether things happen in the right order, such as a check before a write or an early return, rests on the checking agent, not on the tool. The tool names an order as not proven only where it can see that it changed, by the words of the lines or by the lines of the code. Where new code stands on the wrong side, the work goes back to the builder.
- That a line of code changed does not show that it does what the description says. That is judged by the checking agent and by your own tests. This includes a line that got new words and also turns its own steps around.
- Folders that hold installed packages or built files, such as `node_modules` and `dist`, are not watched and not copied while an agent changes the code. The same goes for the target of a link, and for git's own data except its settings and hooks. When the files to copy are larger than half of the free space on the disk, the largest files that are no code are left out of the copy, and named. No agent is started only when the code itself does not fit. Each build makes a copy of its own.
- An import that the agent adds is let through without a description when it only brings in names that the file uses. In some languages an import runs code.
- The approval of the commands holds for their text. When a script that they start changes, you are not asked again.
- A new `@import` line in a style sheet, also one from another server, is not described.
- A change of a style sheet alone still takes a mapper and a check.
- What one area of a large code base uses of another is told in words, not linked: the pages of an area show that area alone.
- In a large code base the tool compares only the code of the area that is being mapped. After a mapping, look at `git status`: only Kavana's own files should have changed.
- Addresses, forms and writes to a table are found by their common forms. In a language with other forms the checking agent has to find them.
