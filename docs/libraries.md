# Libraries

A library is ordinary Kavana source in a folder of its own, with one `library` line. Several projects can use the same library. A project takes a library in with one `import` line, and writes what comes from it with the name of the library and a dot: `TeamOne.Cards(...)`.

A library has no restrictions of its own: it is written in the same language, checked by the same check, reviewed by the same review, and built by the same builders.

## A library, and a project that uses it

The library, in the folder `libraries/TeamOne` of the project:

```kavana
library TeamOne "Webparts and services that team one shares." version "1.2.0"

data Product {
    name:  text
    price: text
    photo: image?
}

webpart Cards(items: Product[], columns: number = 3) {
    webpart("a grid of product cards: photo on top, then the name, then the price")
}

@provider("Resend")
service Mailer "Sends the emails of the company." {
    setting sender: email

    function send(to: email, subject: text, body: text) {
        "send one email, from the address in the setting sender"
    }
}
```

The project:

```kavana
import TeamOne from "libraries/TeamOne" version "1.2.0"

@vue @python @tailwind
website BreadShop {
    page Home at "/" {
        TeamOne.Cards(items: breads)
        WebpartsCommon.Button(label: "Tell the baker", onClick: tellTheBaker)
    }
}

var breads: TeamOne.Product[] = [ { name: "Sourdough", price: "$6" } ]

function tellTheBaker() {
    TeamOne.Mailer.send(to: "baker@example.com", subject: "A new order", body: "Someone is at the counter.")
}
```

## The `library` line

`library TeamOne "Webparts and services that team one shares." version "1.2.0"`

The line makes the folder a library. It gives the name of the library, one sentence about it, and its version. The sentence and the version may be left out. A version is numbers with dots between them.

A library holds whatever a project holds: webparts, data shapes, interfaces, services, functions, databases with their tables, named values and roles. Inside the library itself, its own things are written without its name: `Cards`, and not `TeamOne.Cards`.

A project with a `website` can be a library too, if it has a `library` line. Whoever imports it gets what it declares, and not its site and its pages.

## The `import` line

`import TeamOne from "libraries/TeamOne" version "1.2.0"`

The line says that the project uses a library, and in which folder the library is.

- **One line for each library,** in any file of the project. The name is then known in all the files.
- **The name** is the one that the library declares in its `library` line.
- **The folder** is counted from the folder of the project, as here, or from outside it: `import TeamOne from "../team-one-library"`. Inside a library, the folder of an `import` line is counted from the folder of that library.
- **Both `\` and `/`** separate folders, so a path of Windows works as it is written.
- **The line may name the folder of the library, or the folder of its Kavana files:** `"../team-one-library"` and `"../team-one-library/src"` are one library.
- **A full path** works too, and the check warns about it, because it works on one computer only.
- **A folder below a library or a project that is a link** to another place is not read.

### A folder on another computer

The folder may be on another computer, for example `\\server\share\TeamOne` on Windows. The tool opens no connection of its own: it reads the files there as it reads every file, through the file system of the computer. The check warns that the folder is on another computer, so that whoever reads the line knows that a build depends on that computer being reachable.

A library that comes from an address, such as a git repository, is not supported yet. Download it into a folder, and import it from there.

### Versions

`version "1.2.0"` in an `import` line asks for exactly that version. It is an error if the library in the folder declares another version, or none. Without a version in the `import` line, the project takes what is in the folder.

Whoever keeps several versions of a library keeps each in a folder of its own.

## Names

**What comes from a library is always written with its name and a dot:** `TeamOne.Cards(...)`, `TeamOne.Product[]`, `TeamOne.Mailer.send(...)`, `implements TeamOne.I_Pausable`, `@auth(TeamOne.Admin)`, and `{TeamOne.products}` inside a description. So two libraries can each have a `Cards`.

- In the generated code, a thing of a library carries the two names joined: `TeamOne.Cards` is `TeamOneCards` there. So a thing of the project never gets a name that equals such a joined name. It is an error, `K022`, once the project uses that thing.
- A name that the project gives is never the name of a library that it imports, and never `WebpartsCommon`: not a declaration, not a page, not a value of a webpart or of a function, not a name inside a block, not a setting. After such a name, `TeamOne.send()` would no longer say whether `TeamOne` is the library.
- A decorator above an `import` line or a `library` line says nothing, and the check warns about it (`K032`). Only `@note` may stand there.

## A library that uses another library

A library can use another library, with an `import` line of its own.

Libraries do not import each other in a circle: if `TeamOne` imports `Design`, then `Design` does not import `TeamOne`, directly or through another library. A library that imports itself is the same error. The error stands on the `import` line that closes the circle, and the message names the whole chain. What two libraries both need goes into a third one.

## What is reviewed, and what is built

- **Only what the project uses is reviewed and built:** what the project names, and what those things use in their turn. A webpart of the library that the project never places costs nothing.
- **The code is built inside the project,** like the code of every other unit, in a folder of its library. The address of such a unit carries the name of the library: `webpart:TeamOne.Cards`.
- **Agents write into a library as into the source of the project.** The review completes intent lines there, and a decision of a builder becomes an agent line there, also when the folder is outside the project. One folder can serve several projects: what an agent of one project wrote in it looks to the other project like a change in the library.
- **A file of a library that cannot be written.** A review and a build write into the files of a library. Before the first write, the tool checks that every file it is about to change can be written. When one cannot, for example a file in a shared folder that may only be read, the command ends with one line that names the file, and no file is changed.
- **The server boundary holds for a library too.** A function of a library that a page calls is an entry point of the site, and the list of entry points says which library it comes from.
- **The databases of the libraries are part of the technology.** The technology of a project covers every database that it uses, its own and those of its libraries: each engine needs a guide, and no engine stands in for another. A project whose library keeps a table in an engine that the guide does not cover is not built, and the stop names that database and the library it comes from.

## A library alone

A library is checked and reviewed in its own folder, with the same commands: `kavana check`, and `kavana next` for the review. Nothing is built there. The code of a library is built in the project that imports it.

## `WebpartsCommon`

The ready-made webparts are a library too, with the name `WebpartsCommon`. It is there in every project, with no `import` line, and nothing in a project may be named `WebpartsCommon`.

`WebpartsCommon` stays inside the tool: its webparts are a dictionary that the tool holds, and not Kavana files in a folder. All of them are on the page [The ready-made webparts](webparts.md).

## An example with two libraries

The folder `examples/lamp` holds a small site with two libraries:

| Folder | What it is |
|---|---|
| `site/` | The project. Its `src/site.kav` imports both libraries. |
| `site/libraries/Lights/` | A library inside the project, with a version. It declares an interface, two webparts that the site uses, and one that it does not use. It imports `Design` itself. |
| `shared/Design/` | A library outside the project, with no version. Both the site and `Lights` import it. |

The site was built by real agents from these files. Nothing was reviewed or built for the webpart that the site does not use.
