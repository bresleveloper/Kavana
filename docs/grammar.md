# The grammar of Kavana 0.4

The grammar is the core of the language. It says what can be written in a Kavana file, and nothing else. The ready-made webparts, such as `WebpartsCommon.Hero`, are outside the core: they are a library, and a library can be replaced or joined by another one.

This page has four parts:

1. [The grammar](#1-the-grammar)
2. [How to read each rule](#2-how-to-read-each-rule)
3. [Rules that the grammar does not show](#3-rules-that-the-grammar-does-not-show)
4. [Units, clauses and addresses](#4-units-clauses-and-addresses)

## 1. The grammar

A small site, as the grammar writes it:

```kavana
website BananaDisco {
    page Home at "/" {
        WebpartsCommon.Hero(title: "The Dancing Banana")
        webpart("three tiny bananas that wave when the mouse passes over them")
        Banana()
    }
}

webpart Banana() {
    webpart("a cute banana standing on a little stage")
}
```

A webpart of your own project is used by its bare name, `Banana()`. The word `new` before `webpart("...")` is still allowed and changes nothing. `@auth` alone means "any signed-in visitor".

The word `webpart` does two jobs, and the place tells them apart. At the top of a file, followed by a name, it declares a webpart of your own: `webpart Banana() { ... }`. Inside a page or a webpart, followed by `(`, it builds a webpart from words: `webpart("...")`.

Words in quotes are written as they are. `IDENT` is a name. `STRING` is text in quotes. Inside a `STRING`, `\"` writes a quote, `\\` writes a backslash, and `\n` writes a new line. A backslash before any other character stays a backslash, so `\d+` and `C:\temp` are read as they are written. The folder of an `import` line is the one `STRING` that is read as it is written: there `\n` is a backslash and the letter n too. `[ x ]` means x may be left out. `{ x }` means x may appear any number of times, also zero. `a | b` means one of the two.

```ebnf
file       = { decl } ;
decl       = { decorator } ( website | library | import | webpart | interface | data
                           | database | service | function | var | role | api | zone ) ;
decorator  = "@" IDENT [ "(" [ args ] ")" ] ;

website    = ( "website" named | appword ( named | [ brief ] ) )
             "{" { theme | layout | { decorator } ( page | zone ) } "}" ;
appword    = "app" | "webapp" | "mobile-app" | "desktop-app" ;                     (* new *)
named      = IDENT [ brief ] | brief IDENT ;                                       (* new *)
brief      = "(" words ")" ;                                                       (* new *)
zone       = "freedom-zone" [ IDENT ] zonebody ;                                   (* new *)
zonebody   = "{" ( STRING | wordlines ) "}" ;                                      (* new *)
theme      = "theme" "{" { IDENT ":" value } "}" ;
layout     = "layout" block ;
page       = "page" IDENT [ "at" STRING ] block ;

library    = "library" IDENT [ STRING ] [ "version" STRING ] ;                     (* new *)
import     = "import" IDENT "from" STRING [ "version" STRING ] ;                   (* new *)
name       = [ IDENT "." ] IDENT ;

webpart    = "webpart" IDENT [ "(" [ params ] ")" ] [ "implements" name { "," name } ] block ;
interface  = "interface" IDENT [ STRING ] "{" { signal } "}" ;
signal     = IDENT "(" [ params ] ")" [ STRING ] ;
data       = "data" IDENT "{" { { decorator } IDENT ":" type [ STRING ] } "}" ;
database   = "database" IDENT "{" { table } "}" ;
table      = { decorator } "table" IDENT [ STRING ] "{" { { decorator } IDENT ":" type [ STRING ] } "}" ;
service    = "service" IDENT [ STRING ] "{" { setting | function } "}" ;
setting    = "setting" IDENT ":" type [ "=" value ] ;
function   = "function" IDENT "(" [ params ] ")" "{" ( wordlines | { call | words } ) "}" ;
var        = "var" IDENT [ ":" type ] "=" value ;
role       = "role" IDENT [ STRING ] ;                                             (* new *)
api        = { decorator } "api" "{" { { decorator } entry } "}" ;                 (* new *)
entry      = IDENT "(" [ words ] ")" ;                                             (* new *)

params     = param { "," param } ;
param      = IDENT ":" type [ "=" value ] ;
type       = name [ "[" "]" ] [ "?" ] ;

block      = "{" { stmt } "}" ;
stmt       = wexpr | "var" IDENT "=" wexpr | "return" ( IDENT | wexpr ) | on | when | "body" ;
wexpr      = use | fromwords | "freedom-zone" zonebody ;
use        = name "(" [ args ] ")" [ block ] ;
fromwords  = [ "new" ] "webpart" "(" words ")" ;
on         = "on" sigref { "+" sigref } "=>" act ;
sigref     = IDENT [ "(" [ IDENT { "," IDENT } ] ")" ] ;
when       = "when" words "=>" act ;

act        = words | call | "{" { act } "}" ;
call       = ref "(" [ args ] ")" ;
ref        = IDENT { "." IDENT } ;
args       = arg { "," arg } ;
arg        = [ IDENT ":" ] value ;

words      = STRING | "{" wordlines "}" ;
wordlines  = wordline { [ "," ] wordline } ;
wordline   = ( "human" | "intent" | "unclear" ) ":" STRING
           | "agent" ":" ( STRING | "decisions" "(" STRING ")" ) ;

value      = STRING | NUMBER | COLOR | "true" | "false" | ref | "{" wordlines "}"
           | "[" [ value { "," value } ] "]"
           | "{" [ IDENT ":" value { "," IDENT ":" value } ] "}" ;
```

The smallest pieces:

| Piece | Form |
|---|---|
| `IDENT` | A letter or `_`, then letters, digits and `_`. |
| `STRING` | `"one line"` or `"""several lines"""`. |
| `NUMBER` | `12`, `1.5` |
| `COLOR` | `#RGB`, `#RRGGBB` or `#RRGGBBAA` |
| Comments | `// to the end of the line` and `/* a block */`. They belong to the user, except those of the review, which open with `//review agent comment`. They never reach a builder. |
| Spaces, line breaks | Not significant. `;` and `,` after a line are allowed and ignored. |
| Reserved words | `website library import page webpart interface data database table service setting function var role api theme layout body new return implements at on when true false` |
| Words with a `-` | `mobile-app`, `desktop-app` and `freedom-zone`. Each is one word. |

Three words are reserved: `library`, `import` and `role`. A reserved word can still name a field, a column or a value that is passed by name, so `{ name: "Noa Levi", role: "Founder" }` stays correct. The words `from`, `version` and `decisions` are read only in the one place where the grammar shows them. Everywhere else they are ordinary names. The words for an app, `app`, `webapp`, `mobile-app` and `desktop-app`, are read only at the start of a declaration, before a name, `(` or `{`, and `app` and `webapp` stay ordinary names everywhere else.

## 2. How to read each rule

| Rule | What it is | Example |
|---|---|---|
| `file`, `decl` | A file is a list of declarations. All files of a project share their names. | |
| `decorator` | A line that starts with `@`, above a declaration, a field or a column. Technology appears only here, and in the words of an app and of a freedom-zone. | `@vue`, `@auth(Owner)`, `@max(60)` |
| `website` | The project. A project has exactly one, a website or an app. A library alone has none. It holds the theme, the layout, the pages and freedom-zones. | `website StudioNoa { ... }` |
| `appword` | A word for an app, in place of `website`. | `mobile-app Tips { ... }` |
| `named`, `brief` | The name of the project, and words about it in brackets, before the name or after it. | `app("iPhone only") Tips` |
| `zone`, `zonebody` | A freedom-zone: free words for what Kavana has no word for. Also inside a page, in place of `webpart("...")`. | `freedom-zone Adder { "..." }` |
| `theme` | Exact design values, and one description: `mood`. | `theme { primary: #2F5D50 }` |
| `layout` | What surrounds every page. `body` marks where the page goes. | `layout { body }` |
| `page` | A page and its address. What is inside appears from top to bottom. | `page Home at "/" { ... }` |
| `library` | Makes the folder a library: its name, one sentence about it, and its version. | `library TeamOne "Webparts that team one shares." version "1.2.0"` |
| `import` | Says that the project uses a library, and in which folder the library is. | `import TeamOne from "libraries/TeamOne"` |
| `name` | A name. With the name of a library and a dot before it, it is a name of that library. | `Banana`, `TeamOne.Cards` |
| `webpart` | A webpart of your own: a function that builds one piece of a page and hands it back. | `webpart Banana() { ... }` |
| `interface`, `signal` | A contract: named signals with typed values. | `interface I_ArrowControl { pressUp(duration: ms) }` |
| `data` | The shape of a piece of data: fields and types. | `data Lead { name: text }` |
| `database`, `table` | Tables, and for every column its type and what it is for. | `table Leads "..." { name: text "..." }` |
| `service`, `setting` | One shared connection to something outside, with its settings and functions. | `service Email "..." { ... }` |
| `function` | Lines that run on the server, in order. Or one description as the whole body. | `function saveTheLead(lead: Lead) { ... }` |
| `var` (top level) | Content: a named value. | `var shots: image[] = ["a.jpg"]` |
| `role` | A named role, declared once. A page names it in `@auth(...)`. | `role Owner "The owner of the studio."` |
| `params`, `param` | The values a webpart, a function or a signal takes: name, type, and a default if there is one. | `(controls: I_ArrowControl)` |
| `type` | A type, with `[]` for a list and `?` for optional. **Changed:** a data shape of a library is written with the library's name. | `text?`, `Lead`, `WebpartsCommon.Card[]` |
| `block`, `stmt` | The lines inside a page, a webpart, the layout, or the children of a webpart. | |
| `use` | Places a webpart. **Changed:** a ready-made webpart is written with the name of its library, and a webpart of your own by its bare name. | `WebpartsCommon.Hero(title: "Hi")`, `Banana()` |
| `fromwords` | **Changed.** Builds a webpart from a description. | `webpart("a thin strip of client logos")` |
| `var` (in a block) | Gives a name to a webpart that a line builds. | `var banana = Banana()` |
| `return` | What a webpart with more than one line hands back. | `return banana` |
| `on`, `sigref` | What happens when a signal arrives. `on a + b` is the two together. | `on pressUp(duration) => "jump"` |
| `when` | Words that trigger something declared. | `when "the up arrow is let go" => controls.pressUp(duration)` |
| `act` | What comes after `=>`: a description, a call, or several of them in `{ }`. | |
| `call`, `ref`, `args`, `arg` | A call to a function, to a signal, to a function of a service, or to a built-in action. | `Email.send(to: "a@b.example")`, `goto(Home)` |
| `words` | A description. Short: one text, what the user said. Full: the lines below. | `"duck"` |
| `wordlines`, `wordline` | The lines of a full description: `human`, `intent`, and up to three `agent`. Or `human` and `unclear`. | see below |
| `value` | A text, a number, a color, `true` or `false`, a name, a list, an object, or a full description in place of a value. | `[Home, About]`, `{ icon: "🏠", title: "Homes" }` |

A full description, with everything it can hold:

```kavana
website StudioNoa {
    page Home at "/" {
        webpart({
            human:  "the four architects, each with a photo and a name",
            intent: "Four portraits in a row, each with the name of the person under it.",
            agent:  "Round portraits, all the same size.",
            agent:  "On a narrow screen they stand in two rows of two."
        })
    }
}
```

## 3. Rules that the grammar does not show

The tool applies these rules with no model.

### Descriptions

- A description has exactly one `human` line. The description of an entry of an `api` block may have none: the name of the entry is then its human line.
- It has an `intent` line or an `unclear` line, never both. A short description, `"..."`, has neither yet: it waits for review.
- It has at most three `agent` lines, and each is at most 120 characters long. The length is counted in characters as a person counts them: an emoji is one character, and so is a letter with its accent. An agent line is a decision: one short sentence about what was decided. It holds no reasons and no account of what was weighed.
- The tool itself never writes a fourth agent line, or a longer one. When there is no room for a new decision, the agent replaces a line or joins two.
- A source that already holds more, written by hand or by an earlier draft, is not an error. The description goes back to review, and the reviewer shortens it.
- The human line is the human's. When the tool turns a short description into three lines, or writes a description anew for any other reason, the human line keeps its text exactly as it stands in the file, quotes and all. The tool does not write it anew from its value, so a tab stays a tab, and a text of several lines keeps its lines.
- The tool reads and writes UTF-8 only. A Kavana file or a decisions file that is not saved as UTF-8 is an error of the check, `K003`: the message names the file and says to save it as UTF-8, and the tool writes nothing into that file. For a file of a library the error stands on the `import` line. While a file of the project itself cannot be read, no other error is reported.
- Where the tool writes into a file, the lines that it writes end as the other lines of that file end, and a file that starts with the byte order mark keeps it.
- Two versions of the same lines that met in a merge are not read at all. While a Kavana file or a decisions file holds the marks of a merge conflict (a line that starts with `<<<<<<<`, and after it a line that starts with `>>>>>>>`), the check gives one error, `K002`, on the first mark, and reports no other error of the project. Which version stays is for the user to say: an agent shows both versions and asks.
- Only a very large webpart, with many separate decisions, keeps them in a file: `agent: decisions("Seating.decisions.md")`. Then this is its only `agent` line. The file stands next to the Kavana file that names it, it goes into the repository with it, and every line in it is one decision of at most 120 characters. A change in the file is a change in the description. It is a file of its own, and its name ends with `.md`: the name of a Kavana file, of `kavana.json` or of a file of another kind is an error of the check, `K324`. The file belongs to the agents: every line in it is one decision, and when the decisions are given anew it is written whole again.

### Names

- `WebpartsCommon` is the library that comes with the language: 23 ready-made webparts, 7 data shapes and 3 lists of options. It is there in every project, with no import line.
- A ready-made webpart is always written with its library: `WebpartsCommon.Hero(...)`. Written alone, `Hero(...)`, it is an error, and the IDE offers to add the library's name.
- The same holds for the data shapes of a library, wherever a type is written: `WebpartsCommon.Card[]`.
- The options of a ready-made webpart stay as they are: `align: center`, `style: ghost`.
- A webpart or a data shape of your own project is written by its bare name. It may carry the same name as a ready-made one. `Hero()` is then yours, and `WebpartsCommon.Hero()` is the library's.
- Two things of one kind whose names differ only in upper and lower case letters are an error, `K022`: the webparts `Cards` and `cards`. In the code each is a file of its name in the same folder, and most file systems do not tell the two apart. A data shape and an interface count as one kind here, because their files share a folder. A page `Projects` next to a `var projects` is fine: two kinds, and two folders.
- The name of an interface starts with `I_`, and a name that starts with `I_` is kept for interfaces: `K023`, `K024`.
- Nothing in a project may be named `WebpartsCommon`.
- The built-in actions `goto`, `open` and `notify`, and the built-in value `now`, belong to the language and are written bare.

### Libraries of your own

A library is an ordinary Kavana source in a folder of its own, with one `library` line:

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

A project that uses it says so in one `import` line. Here the library is in a folder inside the project, and the line asks for one version:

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

The same library from a folder outside the project, with no version: `import TeamOne from "../team-one-library"`.

What a library holds:

- A library holds every declaration that a project holds: webparts, data shapes, interfaces, services, functions, databases with their tables, named values and roles.
- A library can use another library. It says so in an `import` line of its own.
- A project with a `website` can be a library too, if it has a `library` line. Whoever imports it gets what it declares, and not its site and its pages.
- The sentence and the version of the `library` line may be left out. A folder holds one `library` line.

The `import` line:

- There is one `import` line for each library, in any file of the project. The name is known in all the files.
- The name is the one the library declares. A different name is an error that says both.
- The folder is counted from the folder of the project, or it is a full path. A full path works on one computer only, so the tool gives a warning about it. The warning stops nothing.
- The folder may be on another computer, for example `\\server\share\TeamOne` on Windows. The tool opens no connection of its own: it reads the files there as it reads every file, and the operating system reaches that computer. The warning then says that the folder is on another computer, and names it. If the folder is not found, the error says that the folder is not there or that the computer cannot be reached.
- The folder is read as it is written, and both `\` and `/` separate folders in it. So a path of Windows works as it stands: `import TeamOne from "libraries\TeamOne"`. A message of the tool shows the folder as it was written. Nothing that the tool keeps holds it.
- A source that looks like an address is kept for a library that comes from git: one that starts with `https://`, `http://`, `ssh://`, `git@` or `file://`. That is decided and not built yet. The tool answers that it is not supported yet, and says to download the library into a folder and to import it from there.

Libraries do not import each other in a circle:

- If `TeamOne` imports `Design`, then `Design` does not import `TeamOne`, directly or through another library. C# and Go have the same rule for their projects and packages.
- A circle is an error from wherever it is checked: from a project that imports the libraries, and from each of the libraries when it is checked alone.
- The message stands on the `import` line that closes the circle, and it names the chain: TeamOne imports Design, and Design imports TeamOne.
- What two libraries both need goes into a third library, and both import it.
- A project that imports itself, and a library that imports the project that imports it, are errors by the same rule.

How the folder of a library is read:

- The Kavana files of a library are where its own `kavana.json` says, in `"source"`. `"source"` names a folder, and not a file. Without that setting, they are in its `src/` folder if it has one, and otherwise in the folder itself.
- An `import` line may name the folder of a library or the folder of its Kavana files: `"../team-one-library"` and `"../team-one-library/src"` are one library. Its folder is `../team-one-library` either way, and its own `import` lines are counted from there.
- All the Kavana files there belong to the library, also in the folders below. A folder below that holds a `library` line or a `kavana.json` is something of its own: another library, or another project. It is not read as part of this one.
- The same holds for a project. A folder under its Kavana files that holds a `library` line is not part of the project, and it comes in only through an `import` line.
- A folder below that is a link or a junction is not read, in a library and in a project. What stands somewhere else comes in through an `import` line.
- Inside a library, the folder of an `import` line is counted from the folder of that library.
- A decisions file of a library stands next to the Kavana file that names it, as in a project.

Versions:

- A version is numbers with dots between them: `1.2.0`.
- `version "1.2.0"` in an `import` line asks for exactly that version. There are no ranges. The tool checks that the library in the folder declares it. If the library declares another version, or none, it is an error that says what was asked for and what was found.
- Without a version, the project takes what is in the folder, as it is.
- Whoever keeps several versions of a library keeps each one in a folder of its own, and writes the folder of the wanted version in the `import` line.

Using a library:

- What comes from a library is always written with the name of the library and a dot before it: `TeamOne.Cards(...)`, `TeamOne.Product[]`, `TeamOne.Mailer.send(...)`, `implements TeamOne.I_Pausable`, `@auth(TeamOne.Admin)`.
- Inside the library itself, its own things are written without the name: `items: Product[]`.
- Only what the project uses is reviewed and built: what the project names, and what those things use in their turn. The code is built inside the project.
- What is wrong with the names of a library itself counts for the project also when the project does not use that thing: a name that is declared twice there, a reserved name, or two names of one kind that differ only by letter case. The library is then not in order, whoever uses it.
- In the code a thing of a library carries the two names joined: `TeamOne.Cards` is `TeamOneCards` there. So a name of the project that equals such a joined name is an error, `K022`, once the project uses that thing. Things of two libraries whose joined names are the same are the same error, and so are two libraries whose names differ only in upper and lower case letters: each library has a folder of its name in the code.
- A name that the project gives is never the name of a library that it imports, and never `WebpartsCommon`. This holds for a declaration, a page, a value of a webpart or of a function, a name inside a block, a name that a line gives to a value of a signal, and a setting. After such a name, `TeamOne.send()` would no longer say whether `TeamOne` is the library.
- A decorator above an `import` line or a `library` line is a warning, `K032`: these two lines describe nothing that is built, so a decorator says nothing there. Only `@note`, the note for readers, may stand above them.
- The server boundary holds for a library too: a service or a table of a library is reached only from a function.
- A function of a library that a page calls is an entry point of the site, like a function of the project. The list of entry points says which library it comes from.

What the agents do in a library:

- The tool and the agents treat a library as they treat the source of the project, in all six stages. The reviewer completes intent lines in it, and a decision of a builder is written into its agent line. This holds also when the folder is outside the project.
- The rules of the review hold there too. So text in a library that addresses an agent stops a build.
- One folder can serve several projects. What an agent of one project wrote in it looks to the other project like a change in the library, and whatever uses it there is reviewed and built again.

The messages of the check that belong to libraries:

| Message | Kind | When the tool gives it |
|---|---|---|
| `K070` | error | A folder holds two `library` lines. A folder is one library. |
| `K071` | error | A version that is not numbers with dots between them, in a `library` line or in an `import` line. |
| `K072` | error | The `import` line names no folder, or the folder was not found, or it holds no Kavana files. For a folder on another computer that was not found, the message says that too. |
| `K073` | error | The folder holds Kavana files and no `library` line, so it is not a library. Or its `library` line cannot be read, for example because the name is in quotes: the message then says what is wrong with that line, and where. |
| `K074` | error | The `import` line gives the library another name than the one it declares. The message says both, and the IDE offers the fix. The library is still read under the name it declares, so one wrong name is one error. |
| `K075` | error | The `import` line asks for a version, and the library in the folder declares another one, or none. The message says what was asked for and what was found. |
| `K076` | error | The source looks like an address. The message says that this is not supported yet, and to download the library into a folder and import it from there. |
| `K077` | warning | The folder is written as a full path, or it is on another computer: the message then says so, and names that computer. A warning stops nothing. `kavana check` prints it and counts it. |
| `K078` | error | Two folders hold a library of the same name, and the project reaches both, directly or through another library. The message shows each folder as its line writes it, with where it is counted from. |
| `K079` | error | The folder is the project itself or the library itself, or the line closes a circle of libraries. The message of a circle names the chain. |
| `K022` | error | Two names that become one file or one name in the code. The message names both. It is given for two things of one kind whose names differ only in upper and lower case letters, in a project or inside a library; for two libraries whose names differ only so; and for a name of the project that equals the name of a thing of a library with the two names joined, as `OneCards` next to `One.Cards`, once the project uses that thing. |

Six messages that the check already had speak of a library too: `K020` (a second `import` line for the same library, or a name that is the name of an imported library, wherever the project gives it), `K021` (something named `WebpartsCommon`, or an `import` line for it), `K032` (a decorator above an `import` line or a `library` line), `K108` (an unknown library, a library that has no such webpart, data shape or interface, or the name of a library written inside the library itself), `K110` (a library that has nothing of that name, or a webpart of a library that names a page of the library's own site) and `K210` (a library that has no such function, service or table).

The 23 ready-made webparts of `WebpartsCommon` are still inside the tool. They are not written as a Kavana library yet.

### Who may open a page

```kavana
role Owner "The owner of the studio."

@vue @python @tailwind
website StudioNoa {
    page Home at "/" {
        WebpartsCommon.Heading(text: "Studio Noa")
    }

    @auth(Owner)
    page Admin at "/admin" {
        WebpartsCommon.Heading(text: "Leads")
    }
}
```

- `@auth` closes what it stands above.
- `@auth` alone: any signed-in visitor.
- `@auth(Owner)`: only a visitor who has that role. It takes one role, and the role must be declared with `role`. `@auth("Owner")`, with quotes, where a role `Owner` is declared, in any case of letters, is an error of the check, `K033`, with a fix that removes the quotes.
- `@auth("google account")`: words that say how people sign in. `@auth(Owner, "user and password")`: a role and words. The words are a description like every other, one text or `human`, `intent` and `agent` lines. They hold for the whole site, wherever they stand, and they may say who may come in too, as in `@auth("only me")`.
- `@auth` stands above a page, an `api` block, one entry of it, a table or a database that has `@restApi` or `@restApiOData`, a `function`, a `freedom-zone` at the top of a file or directly in the website or app (never one inside a page, a webpart or the layout), and `website` or the app in its place. Above `website` or the app it closes every page that has no `@auth` of its own: the nearer one wins.
- What a closed page runs is closed with it. A function that a page runs, an api entry that is not in the REST API, and a freedom-zone that a page names in braces, with no `@auth` of their own, ask for sign-in when every page that uses them does. When an open page uses one too, or no page does, it is open. What the layout uses counts as used by every page. A table, or an entry in the REST API, is closed only by an `@auth` above it, above its `api` block or above its database. A freedom-zone may have an `@auth` of its own too. Its own `@auth` and that of the pages that name it hold together: the stricter one counts, and two different roles are both needed. When an open page names it, only its own counts.
- When the words do not say who can make an account: everyone can, if something asks for sign-in with no role. Nobody can by himself, if every `@auth` names a role.
- A role is given only by whoever runs the server, never by signing up.
- Keys that the sign-in needs, such as those of a Google account, go into the environment, never into the source.
- Who may open a page is written once. Two `@auth` lines above one page are an error of the check, `K031`: nobody can say which of the two was meant. The same holds above anything else.
- Nothing is built for a role by itself. It is a unit of the check and of the review, and the entry points and the map show it.
- When no `@auth` has words, the agent decides how people sign in, and the check gives one hint, `K402`. Sign-in needs a server side: without one the check gives a warning, `K400`.

### The rules of a column

- A rule above a column must fit the type of the column, hold a valid value, stand once, and stand above a column of a table: `K130` to `K133`. A value written in an `add` line must meet the rule of its column: `K134`.

## 4. Units, clauses and addresses

The tool splits a project into units, and every unit into clauses. An address is a unit, a slash and a clause: `webpart:Banana/on:pressUp`. The work order, the review, the notes and the tags inside the generated code all point at a place by its address.

**The rule: the name of a place is made of the words of the language.** A unit is named by the word that declares it, and a clause by the word that starts its line.

| Unit | Its clauses |
|---|---|
| `site` | `stack`, `form` (only for an app, or a website with words), `theme`, `layout`, `routes`, and one for every ready-made webpart the project uses: `WebpartsCommon.Hero`, `WebpartsCommon.Navbar`, ... |
| `page:Home` | `route`, `composition`, `webpart:1`, `webpart:2`, ... |
| `webpart:Banana` | `signature`, `composition`, `webpart:1`, `on:pressUp`, `on:pressLeft+pressRight` |
| `webpart:Arrows` | `signature`, `composition`, `webpart:1`, `when:controls.pressUp`, `when:controls.pressDown` |
| `interface:I_ArrowControl` | `about`, `signal:pressUp`, ... |
| `data:Lead` | `field:name`, ... |
| `database:StudioData` | `engine`, `tables` |
| `table:Leads` | `about`, `column:name`, ... |
| `service:Email` | `about`, `setting:apiKey`, `send/signature`, `send/body` |
| `function:saveTheLead` | `signature`, and `line:1`, `line:2`, ... or `body` |
| `var:services` | `value` |
| `role:Owner` | `about` |
| `zone:Adder` | `about` |
| `webpart:TeamOne.Cards` | The same clauses as a webpart of the project. |
| `data:TeamOne.Product`, `service:TeamOne.Mailer`, `function:TeamOne.saveTheOrder`, ... | The same clauses as the same kind of unit in the project. |

A project gets a unit for each thing of a library that it uses, and for nothing else of that library. The unit is named as the thing is written in a project: the library, a dot, the name. This holds also for a library that is used only through another library: its things are named by their own library, `webpart:Design.Badge`. So two libraries that a project uses, directly or not, cannot carry the same name.

The address of a clause that comes from a library is written like every address, with the name of the library in its unit: `webpart:TeamOne.Cards/webpart:1`, `service:TeamOne.Mailer/send/signature`.

The ready-made webparts of `WebpartsCommon` are not units yet. They are still inside the tool, each one is a single description, and so each one a project uses is one clause of the unit `site`.

### The keys of a unit

Besides the units of a page or a webpart, there are `role:Owner`, and the units of an imported library, such as `webpart:TeamOne.Cards`.

**How a `when` line gets its name.** The key is not taken from the words at all:

- It is what the line calls after `=>`, as written: `when "..." => controls.pressUp(duration)` is `when:controls.pressUp`.
- Several calls in `{ }` are joined in the order written: `when:controls.pressUp+notify`.
- A `when` line with only words after `=>` is `when:words`.
- A second line of the same unit with the same name gets `#2`, a third `#3`: `when:controls.pressUp#2`.

This mirrors the `on` line, which was always named by the signal it handles: `on:pressUp`. So editing the words of a `when` line is an edit of the same clause, and adding a `when` line, or changing the order of `when` lines, moves no other clause.

**What a number in a key means.** `webpart:2` is the second `webpart("...")` of its unit, and `line:2` is the second line of its function. Adding a line above renumbers the ones below it. Their description did not change, but their address did, so they go through the work order again.

### The tags in the generated code

The tags carry the same keys. A tag is a comment in the language of its file, so the tags work the same way in every language. A file names its unit in one of its first five lines, and every clause has its code between two tag lines:

```
<!-- kavana:unit webpart:Arrows -->
// kavana:clause webpart:1
// kavana:end
// kavana:clause when:controls.pressUp
// kavana:end
```

```
<!-- kavana:unit site -->
// kavana:clause WebpartsCommon.Hero
// kavana:end
```

The code of a unit that comes from a library carries the name of the library in its unit tag. The keys of its clauses are the keys of every webpart:

```
<!-- kavana:unit webpart:TeamOne.Cards -->
// kavana:clause webpart:1
// kavana:end
```

There is no conversion of a project from an earlier draft. A project of draft 2 or draft 3 is reviewed and built whole once with 0.4, and the tool says why. A project of 0.1, 0.2 or 0.3 needs no conversion.
