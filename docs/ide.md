# The IDE

The IDE is one page in the browser for reading and writing Kavana files. It is the file `ide.html` of this folder (`he/ide.html` is the same page in Hebrew): open it in a browser, and it works. Nothing is installed. What is written in it stays in the browser, and is sent nowhere.

The IDE and the tool are built from the same code of the language. So the two never disagree about what a source means: an error in the IDE is the same error that `kavana check` reports.

## What the IDE does, and what it does not

Everything that the tool can know with no model is live in the IDE, while the user types: the check, the suggestions, the map, the entry points, the briefs and the work order.

The IDE does not call a model, and it does not build a site. Three things need an agent: the review of stage 2, the answer to "explain this line", and the build itself. For each of them, the IDE gives a request to copy. The user pastes it to any agent, and pastes the answer back.

The plugin for Claude Code does the same three things with real agents. It does not connect to the IDE yet. See the page [The plugin for Claude Code](plugin.md).

## The page

| Part | Where | What it shows |
|---|---|---|
| Explorer | left | The files of the project, and the sample projects. A button puts a sample back as it was. |
| Catalog | left | Everything that can be written in the open file: the webparts of the project and of its libraries, the ready-made webparts, the decorators, the keys of the theme and the types. A click writes one into the file. |
| Outline | left | What the open file declares. |
| The editor | middle | The open Kavana file. |
| Preview, Map, Review, Brief, Plan, Guide | right | Six tabs, each a view of the same source. |
| Problems, Output, Notes, Changes | bottom | Four panels. |

### The six tabs

| Tab | What it shows |
|---|---|
| Preview | A drawing of the structure of a page, made from the source alone: which webparts, in what order, and what is connected to what. A ready-made webpart is sketched, and a webpart that is built from words is shown as its words. It is not the real page: the real page is built by agents. |
| Map | What talks to what in the whole system, and under it the list of everything that can come in from outside. |
| Review | Stage 2: the request for the reviewer, a place to paste the answer, and the findings, each next to its place. |
| Brief | Stage 3: the brief of every unit, exactly as a builder gets it. |
| Plan | The work order: what a build would build now, by comparing the source with the last build. |
| Guide | Twelve things to try. Each has a button that does the step on a sample. |

### The four panels

| Panel | What it shows |
|---|---|
| Problems | The messages of the check, for all the files. A click goes to the place. |
| Output | What the IDE did, step by step. |
| Notes | The saved explanations of places in the source, each with its date. |
| Changes | What the last answer of an agent, or the last rename, changed in the source. |

## What an agent changed

An answer of an agent is written into the source: the review writes intent lines and agent lines, and it may correct a decision or delete one. The user has to see what was written.

So the IDE has a panel named Changes. When an answer of an agent is written into the source, the panel shows what it changed, as before a commit: the lines as they were, in red, and the lines as they are now, in green. A long stretch of unchanged lines is folded into one line that says how many lines it hides. A click on a line goes to that line in the editor.

The panel shows a rename in the same way, because a rename also changes many places at once.

## In the editor

| Key | What it does |
|---|---|
| `Ctrl+Space` | Suggestions for the place of the cursor. Inside a page, webparts are offered. Inside a call, its values. After the name of a value, only values of the right type. After the name of a library and a dot, what the library holds. Above a column of a table, the list offers the rules of a column. |
| Hover | What a name is: its values, its type, and who uses it. |
| `F12`, or `Ctrl` with a click | Go to the declaration, also in another file. |
| `F2` | Rename everywhere. |
| `Ctrl+.` | Quick fixes. For example, a webpart that implements an interface and lacks a line for one signal gets the missing line. |
| `Ctrl+Shift+Space` | The values that a call takes. |
| `Ctrl+I` | Explain this line: what the tool knows about the place, and the note that is saved there. |
| `Shift+Alt+F` | Format the file. |
| `Ctrl+Shift+B` | Build. In the IDE this records the work order as done, so that the next change can be seen as a change. No code is built. |

The editor is Monaco, the editor of VS Code, when the browser is online. Without a network the IDE uses a simpler editor of its own, with the same checks and suggestions.

## The sample projects

| Sample | What it shows |
|---|---|
| Banana Disco | Two webparts that talk through an interface. |
| Banana Game (before review) | A game with a server, as a person wrote it: every description is the human words only. |
| Banana Game (after review) | The same game after a real review wrote intent and agent lines into `game.kav`. |
| Studio Noa (company site) | A site of a company, with a form, a function, a service, a database and a role. |
| Corner Bakery (first draft) | A first draft that has not passed the review, with one description that cannot be built yet. |
| Lamp Room (with libraries) | A site that imports two libraries. |

A link can open a sample directly: add `?sample=banana-pre-review` or `?sample=banana-post-review` to the address of the IDE.

The review of Banana Game (after review) is the record of a real review. The other reviews and the notes of the samples are sample data that was written by hand. No agent runs in the IDE.

## The button "Copy prompt"

The briefs of a project are a complete request for a build. The button copies all of them. Pasted to an agent, they give the site. This is a way to try a build without the plugin. The plugin does more: it reviews first, it gives each unit to a builder of the right size, and it checks what was built.
