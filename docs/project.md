# The project

A Kavana project is a folder. This page says which files are in it, which of them go into the repository, and what the settings in `kavana.json` mean.

## The folder of a project

`kavana init` makes a folder a Kavana project. After a first build, the folder looks like this:

```text
bakery/
    kavana.json          the settings of the project
    src/                 the Kavana files
        site.kav
    app/                 the generated code
        kavana-map.json  the mapping
    .kavana/             the files of the tool
    .gitignore           with a block of lines that the tool keeps
    .claude/
        settings.json    a settings file of Claude Code, with one line that Kavana needs
```

There are two kinds of content here, and each has one name on these pages:

- **The Kavana files** are the source: the files that end with `.kav`, and the decisions files next to them. The user writes them, and the agents write into them.
- **The generated code** is what a build makes from the Kavana files. The user does not read it and does not edit it. Whatever the user wants changed is changed in the Kavana files.

## The settings: `kavana.json`

```text
{
  "kavana": "0.3",
  "source": "src",
  "output": "app",
  "repository": "everything",
  "compare": "content"
}
```

| Setting | Meaning |
|---|---|
| `"kavana"` | The version of the language that the project is written in. |
| `"source"` | The folder of the Kavana files. |
| `"output"` | The folder of the generated code. |
| `"repository"` | What goes into the repository: `"everything"` or `"kavana"`. |
| `"compare"` | How the tool finds what changed: `"content"` or `"git"`. |

A project of [existing code](reverse.md), made by `kavana init --existing`, has these too. There `"output"` is `"."`, the folder of the project itself.

| Setting | Meaning |
|---|---|
| `"code"` | `"existing"`: the Kavana files describe code that was there before. |
| `"leave"` | The folders and files of the code that are not described, as a list. |
| `"read"` | Kinds such as `".xml"`, or files and folders, that are read although they are left out by themselves, as a list. Files that may hold secrets are never read. |
| `"commands"` | The checks of the project, as a list, such as `["python -m pytest"]`. They run after an agent changed the code, and only after you approved exactly this list on this computer. |
| `"only"` | The folders and files to map first, as a list. Without it, all the code is mapped. `kavana only <path>` writes it, and `kavana only --all` takes it out. |

### The files of a large code base

Every first mapping starts with a plan, in `kavana/plan.md`. Code of more than 15,000 lines, and a part that is mapped first, is cut into areas, as the plan says. Each area has a folder of its own:

```text
kavana/
    plan.md           the plan: what the code is, and how it becomes Kavana
    areas.json        the list of the areas
    overview.md       the areas, in a table to read
    orders/           one area: its Kavana files, kavana-map.json and report.md
.kavana/
    areas/orders/     the working files of that area
```

The folder `kavana/` goes into the repository, and so do the `review.json` and `notes.json` of each area. The rest of `.kavana/areas/` stays on this computer. For this, the block in `.gitignore` of a project of existing code holds these lines:

```text
/.kavana/*
!/.kavana/review.json
!/.kavana/notes.json
!/.kavana/areas/
/.kavana/areas/*/*
!/.kavana/areas/*/review.json
!/.kavana/areas/*/notes.json
```

### The two folders

`"source"` names the folder of the Kavana files: a folder, and not a file.

`"output"` names the folder of the generated code: a folder of its own inside the project, named by its path from the folder of the project. It is not the folder of the project itself, not `.kavana`, not the folder of the Kavana files, not a folder inside or around one of them, and not a folder outside the project. `.git` is refused in the same way.

The reason is that the tool deletes files in the folder of the generated code. For any other value, every command answers with one line that starts with `kavana: kavana.json`, and no file is written or deleted.

### What goes into the repository: `"repository"`

| Value | Meaning |
|---|---|
| `"everything"` (the default) | The Kavana files, the generated code and the mapping all go into the repository. Whoever pulls the project has a site that runs, and a build there builds only what changed. |
| `"kavana"` | Only the Kavana files go in. The generated code and its mapping stay out. Whoever pulls the project has no code yet: the first build on that computer builds all of it. |

`.kavana/review.json` and `.kavana/notes.json` go into the repository with both settings, also when the generated code does not. Without the saved review, every computer that pulls the project would pay for a review of its own.

A known limit: two reviews on two computers change the same file, and git may report a conflict there.

### How the tool finds what changed: `"compare"`

| Value | Meaning |
|---|---|
| `"content"` (the default) | By content. The text of every clause is compared with the fingerprint, in the mapping, of the text that its code was built from. |
| `"git"` | For a project that many people work on. It needs a git repository, and the tool refuses the setting without one. After a pull, the main agent looks at what arrived before anything is built. |

With `"git"`, the tool learns that something arrived from one fact: the commit that the repository is at differs from the commit in the local record of this computer. The tool reads the commit from the files of the repository, and does not run git.

When the tool cannot tell which commit the repository is at, it says so in one line, and the build goes by content alone. That happens in a repository that keeps its branches in the reftable format, and where the file `HEAD` cannot be read.

`kavana next` then prints `STEP: LOOK AT WHAT ARRIVED`, with three git commands for the main agent. The third lists the commits between the two. When the only commits in that list are the ones that saved the last build on this machine, nothing arrived, and the main agent goes on. The main agent finishes a merge that is not finished, and asks the user where two versions of a description meet, or where what arrived raises a question. From there the build goes on by content, as with the default.

## The settings file of Claude Code: `.claude/settings.json`

`kavana init` also writes a settings file of Claude Code into the project folder:

```text
{
  "env": {
    "CLAUDE_CODE_EFFORT_LEVEL": ""
  }
}
```

Every agent of a build has an effort level, and its page names it. The environment variable `CLAUDE_CODE_EFFORT_LEVEL` of Claude Code replaces them all, and it can be set where nobody sees it. With this file, a session that is opened in the project folder has the variable empty, and every agent runs at the effort of its page. The page [The plugin for Claude Code](plugin.md) says more about the variable.

- The tool overwrites nothing. Into a settings file that is already there it adds only this line, and it leaves every other line as it is.
- Where the variable already stands in that file with a level, the tool leaves it and says so. Whoever wrote it there chose it.
- The file goes into the repository, in both modes of `"repository"`, so everyone who builds the project gets the same.
- A settings file is read when a session starts. After `kavana init`, open a new session.
- To take it out, delete the line, or the file when it holds nothing else. When the variable is set somewhere else, it then replaces the effort of the agents again, and `kavana next` says so in every step that starts agents.

## What goes into the repository

With the default settings:

| File | What it holds |
|---|---|
| `kavana.json` | The settings of the project. |
| The Kavana files, in `src/` | The source, with the decisions of the agents in its agent lines. |
| `app/` | The generated code, with `FRAME.md`, a page about it that the builders read. |
| `app/kavana-map.json` | The mapping. For every clause of the source: the file that holds its code, the tag that opens it there, the fingerprint of the source that it was built from, and the fingerprint of its code. For every unit: who built it. |
| `.kavana/review.json` | The last review: its verdict, its summary, the effort levels, the findings, the user's answers, and a fingerprint of every place that the reviewer saw. |
| `.kavana/notes.json` | Explanations by address, each with a date and the fingerprint of the place that it explains. |
| `.claude/settings.json` | The settings file of Claude Code that `kavana init` writes. It is in the repository in both modes. |

A file of the tool can arrive wrong, after a merge or an edit by hand. When the review, the notes or the mapping is not as the tool writes it, every command stops with one line that names the file, says what is wrong, and says what to do.

## What stays on one computer

Everything else in `.kavana/` is the working files of one computer, and the block in `.gitignore` keeps it out of the repository:

| File | What it holds |
|---|---|
| `.kavana/local.json` | The local record of this computer: the date of the last build that was recorded here, and the commit that the repository was at. |
| `.kavana/code/` | The tool's own copy of the code as it was recorded. Code that a builder changed without being asked is put back from it. |
| `.kavana/code-at-start/` | Files that somebody had changed by hand when a build started, as they were at that moment. |
| `.kavana/put-back/` | What the tool took out of files that a builder wrote into and that were not its own, under the same paths. It stays until the next build. |
| `.kavana/built-source.json` | The words of every clause as they were when its code was built, so that a work order can show what a clause said before. |
| `.kavana/build.json` | A build that is in the middle. It is deleted when the build is recorded. |
| `.kavana/plan.md`, `.kavana/last-build.md` | The last work order, and what the last build said when it finished. |
| `.kavana/briefs/`, `plans/`, `reports/`, `check/` and the review request | What the tool hands to the agents of a build, and what they hand back. |
| `.kavana/builder-notes.md` | Remarks of builders about a brief, the frame or the tool. They are listed in `.kavana/missing.md` too. |
| `.kavana/missing.md` | What Kavana had no way for in this project, one line each, with no code in it, and with what looks like a secret masked. Each freedom-zone that is built has its line there too. Nothing sends it: you may send it to the makers, in the [issues of the repository](https://github.com/bresleveloper/Kavana/issues). The rule behind it is on the page [The plugin](plugin.md). |
| `.kavana/by-hand/` | In a project of existing code: a copy of a file that your agent made before it changed the file by hand. |

A computer that has just pulled the project has none of these files, and nothing is missing. A build there starts from the mapping that came with the code, and the tool makes its own copy of the code at the start of the first build.

## The block in `.gitignore`

```text
# >>> kavana   (the Kavana tool writes the lines down to the closing mark; the rest of this file is yours)
# The working files of one machine stay out of the repository. The review and the notes go in, with the Kavana files.
/.kavana/*
!/.kavana/review.json
!/.kavana/notes.json
# What installing and bundling make is not part of the project.
node_modules/
dist/
# The database of the site holds what its visitors sent. It stays on the machine that runs the site.
/data.sqlite
/data.sqlite-journal
/data.sqlite-shm
/data.sqlite-wal
# <<< kavana
```

The tool keeps this block in line with the settings, and touches no other line of the file. With `"repository": "kavana"` the block gets one more line, for the folder of the generated code.

When the closing mark is missing, the tool deletes no line that is not its own: it writes its own lines anew, puts the closing mark back after them, and every other line stays below the block.

## Files in other encodings

The tool reads and writes UTF-8 only. A Kavana file or a decisions file in another encoding is an error of the check, `K003`, and the message names the file. The tool does not guess what other bytes mean, and it writes nothing into such a file. Save the file as UTF-8, and run the check again.

## A project that was built with an earlier draft

A project that was built with draft 2 or draft 3 has a file `.kavana/lock.json`. The tool does not use it: its fingerprints were made without the human lines. So the whole project is reviewed and built once. When that build is recorded, the tool deletes `lock.json` and says so.

## Git and the agent lines

The decisions of the agents are in the Kavana files, in the agent lines, so they travel with the source through every commit, pull and merge.

Two people may each build the same description, and each build may write its own decision. When the two meet, that is an ordinary merge conflict in a Kavana file. No agent chooses between the two versions: the user is shown both, and decides. See "Two versions of a description after a merge" on the page [Descriptions](descriptions.md).
