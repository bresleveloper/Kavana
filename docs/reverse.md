# Kavana for existing code

## What it does

You have a website with a server that was not built with Kavana. Kavana reads it and writes the Kavana files that describe it: its pages, what each one shows, what happens when something is sent, and its tables. A person who cannot program can read them. Mapping changes nothing in your code. After it you can go on from either side: change the code and the Kavana files follow, or change a Kavana file and an agent changes the code.

## Start

Commit your work first. Install [the plugin for Claude Code](plugin.md), open Claude Code in the folder of your project, and say `map this project to Kavana`, or type `/kavana:reverse`.

The tool first says which folders and files it leaves out, such as your tests. Agents then describe the rest, part by part. The tool checks that every line of code that it read is under a description, or is listed as left out, with a reason. An agent checks each description against its lines. At the end you are told what was done, or why it stopped.

## What you get

| What | Where | What it holds |
|---|---|---|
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

## The two pages

Both are [the IDE](ide.md) with your project in it, and they show no code.

- **Before the review:** each description as it was written from the code, in one line.
- **After the review:** also the intent of each description, and the findings of the review.

Claude Code starts a small server and gives you a link to each. The server listens only on the machine it runs on, and stops after 60 minutes without a visit. The two files also open straight from the disk.

If your project is on a remote machine, Claude Code also gives you a line like this one. Run it on your own computer, leave it open, and open the links there.

```text
ssh -N -L <port>:127.0.0.1:<port> <user>@<server address>
```

The pages hold your whole Kavana source: think before you share them.

When a page is opened, it loads its editor from a public server (`cdnjs.cloudflare.com`, or else `cdn.jsdelivr.net`). Add `?lite` to the end of the address to use the built-in editor instead: it works offline.

## After the code changed

Change the code, yourself or with an AI that knows nothing of Kavana. Then say `bring the Kavana files up to date`. What changed in the code is described again, and every description in a changed file is checked again. You are told what each changed description said before and says now. The code stays as it is.

When a Kavana file and the code changed at the same place, nothing is guessed: you are shown both and asked which side is right. The other side then follows it.

## After a Kavana file changed

Commit your work first. Change a line in a Kavana file, and say `build what I changed in the Kavana files`, or type `/kavana:reverse`.

1. The changed lines are reviewed.
2. One agent changes the code, in place, in the style of the code around it. The tool compares every file before and after: a change outside the places of your lines goes back to the agent, and the third time the run stops.
3. The commands of `"commands"` in `kavana.json` are run, such as your tests. They run on your computer, so you are shown the list and asked first, and again when the list changes. The approval is kept outside the project, in `~/.kavana/approved.json`.
4. A second agent checks the code against the descriptions, and you are told what changed.

Not every change is built. The tool builds only what it can follow in the lines of the code, and else it stops:

| It stops when | What you do |
|---|---|
| Lines or their steps changed their order, a line moved to another function, a function got a new name, or several lines of one function changed at once. A line with new words may also have moved, and nothing would show it. Nothing is written. | Change one line of a function at a time. Or change the code first, run `/kavana:reverse`, and answer that the code is right: the Kavana files then follow the code. This way always works. |
| No line of code changed for a changed description, or code of a line that you took out is still there, also when another line shares it. | You are asked whether the code does it already. The word of the agent is not enough. |
| New code stands on the wrong side of the lines around it, three times. | The same as in the first row. |
| The change needs a new column, a new package or a change of settings. | You decide, and the code is changed outside Kavana. |

Before the agent starts, the tool copies all files of the project, the code, `.env`, data and pictures too, into a new folder, `.kavana/before-build/1/`, then `2/` and so on. It never writes over a copy and never deletes one: delete them when you do not need them. When a file that is no code changed while the build was open, the tool stops, names it and says where the copy is. It puts nothing back by itself, for you or your running site may have made the change.

Do not edit the project while the agent works: nobody can tell your lines from the agent's. If you did: before the tool sends work back to the agent it makes another copy, and it lists what was sent back and which lines are gone since, with the folder that holds them. A line of yours that the agent wrote over before it reported has no copy.

At the end you are told that the changed lines were built and checked one by one. The order between the lines is not checked: read `git diff`.

## Settings

Two settings in `kavana.json` are for a project like this.

- `"leave"`: the folders and files that are not described. Your tests, and what `.gitignore` names plainly, are put there at the start, and you can change the list.
- `"commands"`: the checks of your project, such as `["python -m pytest"]`, which are run after an agent changed the code. The list is empty at the start.

Installed packages and folders of built files, such as `dist`, are left out in any case. The text of `.env` files and key files never goes into the map or the pages. Before an agent changes code, the tool copies them as they are, inside your project, into `.kavana/before-build/`, which stays out of git. The agents are told not to open them, but that is an instruction and not a lock: an agent that reads your code could open them.

## What it does not do

- Kavana did not build your code and does not vouch for its safety: not for its sign-in, its database queries or its defence against injections.
- It is for websites with a server, up to 15,000 lines of code in one run. Put what can wait into `leave`. One update takes at most 1,500 changed lines: after a larger change the code is mapped anew, and your Kavana files stay.
- It reads files of Python, JavaScript, TypeScript, Vue, Svelte, C#, Razor, PHP, Ruby, Go, Java, Kotlin, SQL, HTML, Jinja, CSS, SCSS, Less and more, also templates such as `.erb` and `.ejs`. Other files, minified files and files over 1 MB are not read. You are told of them, by kind. Pictures, fonts, archives, lock files, markdown and licences are passed over silently.
- A secret kept under a neutral name, such as `KEY2`, is not recognised: only its form, or a name such as `password` or `token`, gives it away. Look through the Kavana files and `kavana-map.json` before you publish them.
- An edit in one of the two pages does not reach your files.
- The Kavana files of existing code are written in English.

## How far it was tested

One trial in this version, on a small web app that others wrote: about 500 lines in 12 code files.

- The code was not changed, and the checks of the tool passed.
- About 11% of the lines are left out of the descriptions, each with a reason.
- Of 53 facts about the app that were listed beforehand, the Kavana files told 49. Among the missing: passwords are salted before they are stored, and the database sets the id.
- The checking agent found 5 of 5 errors that were planted in the Kavana files.
- 5 of 5 questions about the app were answered from the Kavana files alone.
- After a small change of the code (a longest title, checked in two places), the update changed only descriptions of those two places, and no line of the code.

Changing the code from a Kavana file was not tried with real agents yet. The tests of the tool play the agents.

## Known limits

- Whether things happen in the right order, such as a check before a write or an early return, rests on the checking agent, not on the tool. The tool stops only where it can see that an order changed, by the words of the lines or by the lines of the code, or where new code stands on the wrong side.
- That a line of code changed does not show that it does what the description says. That is judged by the checking agent and by your own tests. This includes a line that got new words and also turns its own steps around.
- Folders that hold installed packages or built files, such as `node_modules` and `dist`, are not watched and not copied while an agent changes the code. The same goes for the target of a link, and for git's own data except its settings and hooks. When the files to copy are over 500 MB, no agent is started. Each build makes a copy of its own.
- An import that the agent adds is let through without a description when it only brings in names that the file uses. In some languages an import runs code.
- The approval of the commands holds for their text. When a script that they start changes, you are not asked again.
- A new `@import` line in a style sheet, also one from another server, is not described.
- A change of a style sheet alone still takes a mapper and a check.
