# The Kavana language, version 0.2

Kavana is a layer above the code. Structure is written as code. Descriptions are written in words. A person who cannot program must be able to read a Kavana file line by line and say what the system does.

This guide is complete for version 0.2. What comes with the language, and first of all the ready-made webparts, is in `stdlib-web.md`.

## Writing rules

- Blocks are delimited by `{ }`. Indentation and line breaks do not matter. `;` and `,` after a line are optional.
- Comments are `// to the end of the line` and `/* a block */`. Comments belong to the human. They never reach a builder and never cause a rebuild. An agent does not write comments into the source. The one exception is the review, which marks what it adds or takes out with a comment that says `//review agent comment`.
- Names are letters, digits and `_`, starting with a letter or `_`. By convention `PascalCase` for websites, pages, webparts, data shapes, databases, tables, services, roles and libraries, and `camelCase` for functions, vars, fields and columns. An interface is `I_` and then `PascalCase`, and the `I_` is a rule (K023).
- These words are reserved: `website library import page webpart interface data database table service setting function var role api theme layout body new return implements at on when true false`. A reserved word cannot name something that is declared. It can still name a field, a column or a value that is passed by name: `{ name: "Noa Levi", role: "Founder" }`.
- Names say what things are for, not how they are stored: `received`, not `created_at`.
- Text is written in English for now, between double quotes. Text over several lines is written between triple quotes: `"""first line` and so on, up to the closing `"""`. Between double quotes, `\"` is a quote, `\\` is a backslash and `\n` is a new line. A backslash before any other character stays a backslash, so `\d+` and `C:\temp` are read as they are written.
- Files are saved as UTF-8. A Kavana file or a decisions file in another encoding is an error of the check, `K003`, and the tool writes nothing into it. Where the tool writes into a file, the lines that it writes end as the other lines of that file end, and a file that starts with the byte order mark keeps it.
- All files of a project share one namespace. A webpart declared in one file can be used in every other file. What comes from outside the project carries the name of where it comes from: `WebpartsCommon.Hero`, `TeamOne.Cards`.
- Letter case alone does not separate two things of one kind. Two webparts `Cards` and `cards` are an error, `K022`, because their names differ only in upper and lower case letters: in the code each is a file of its name in the same folder. A data shape and an interface count as one kind here. A page `Projects` next to a `var projects` is fine.

## The project

```kavana
@vue @python @tailwind
website StudioNoa {

    theme {
        primary:    #2F5D50
        background: #FAF7F2
        font:       "Inter"
        mood:       "calm and warm, like a gallery"
    }

    layout {
        WebpartsCommon.Navbar(brand: "Studio Noa", links: [Home, Contact])
        body
        WebpartsCommon.Footer(text: "Studio Noa Architects")
    }

    page Home at "/" {
        WebpartsCommon.Hero(title: "Homes that feel like you")
    }

    page Contact at "/contact" {
        WebpartsCommon.Heading(text: "Write to us")
    }
}
```

- `website` is the project. It takes the place of `main`. There is exactly one per project.
- The lines that start with `@` are decorators. They choose the technology: one for the browser side, one for the server side, one for style. **Technology appears nowhere else.** Change a decorator and the same system is built with something else. `@static` means there is no server.
- One technology line has a guide so far: `@vue @python @tailwind`. A project with another technology line can be checked and reviewed. It is not built: `kavana next` stops before the review and says so.
- `theme` holds exact design values (colors, fonts, corner radius) and one description, `mood`.
- `layout` is what surrounds every page. The word `body` marks where the page itself goes.
- `page Name at "/address" { ... }` declares a page. What is written inside appears from top to bottom, in that order. A page is open to everyone unless `@auth` stands above it (see "Who may open a page").

## Webparts

A piece of a page is a webpart. There are three kinds, and all three are used the same way.

```kavana
website Shop {
    page Home at "/" {
        WebpartsCommon.Hero(title: "Fresh bread", subtitle: "Every morning.")
        webpart("today's breads in a row, each with its name under it")
        OpeningHours()
    }
}

webpart OpeningHours() {
    webpart("the opening hours for each day of the week, with today highlighted")
}
```

- **A ready-made webpart**, such as `WebpartsCommon.Hero`. The ready-made webparts are the webparts that come with the language. One is always written with `WebpartsCommon.` in front; written alone, `Hero(...)`, it is an error. It takes typed values by name, and the tool checks every value. No code of it was written ahead of time: its name stands for a description in words, and every project builds it from that description, in the technology the project chose.
- **`webpart("...")`**, a webpart built from a description. Writing `new` in front is allowed and changes nothing.
- **Your own webpart**, declared with `webpart`. It is a function: it has a name, it may take values, and it hands back one piece of a page. It is used by its bare name: `OpeningHours()`.

The word `webpart` does two jobs, and the place tells them apart. At the top of a file, followed by a name, it declares a webpart of your own. Inside a page or a webpart, followed by `(`, it builds a webpart from words.

### One line, or more than one

A webpart with **one line** inside hands back that line. No `return` is needed.

A webpart with **more than one line** names what it builds with `var` and ends with `return`:

```kavana
interface I_Pausable {
    pause()
}

webpart Clock() implements I_Pausable {
    var clock = new webpart("big numbers that count down to midnight")

    on pause() => "the numbers stop and turn grey"

    return clock
}

website Demo {
    page Home at "/" {
        Clock()
    }
}
```

"One line" means one statement. A description that has grown to several lines is still one statement.

## Descriptions: always three lines

Wherever the language expects words, the human writes one line:

```kavana
webpart Banana() {
    webpart("a cute banana standing on a little stage, moving a bit when idle")
}

website Demo {
    page Home at "/" {
        Banana()
    }
}
```

Before anything is built, the review (stage 2) turns it into three lines, inside the source:

```kavana
webpart Banana() {
    webpart({
        human:  "a cute banana standing on a little stage, moving a bit when idle",
        intent: "A cheerful cartoon banana standing on a small round stage. It sways gently when nothing is happening.",
        agent:  "One drawing with a smiling face, about a third as tall as the stage.",
        agent:  "The sway is a slow three second loop."
    })
}

website Demo {
    page Home at "/" {
        Banana()
    }
}
```

| Line | Written by | What it is |
|---|---|---|
| `human` | the human | What was said, in the human's own words. An agent never changes it on its own: it writes there only what the human said, in the human's words. This is the line to edit when the human wants something else: an edit of it builds that clause again. A detail that is written only here binds the build. |
| `intent` | the review, or the human by hand | The gist of what the human line means. It is not a full specification, and it does not have to change when a detail of the human line changes. The agent that talks with the human never writes it. |
| `agent` | agents | What agents decided where the two lines above left something open. One decision on each line: one short sentence of at most 120 characters, with no reasons in it. The length is counted in characters as a person counts them: an emoji is one character. At most three lines. Kept across builds. The human may edit a line, or delete it. |
| `unclear` | the agent only | Written instead of `intent` when the human line is not something that can be built. The build stops until the human rewrites the human line and removes this line. |

**A build follows the three lines together.** A builder is given all three, and so is the agent that checks the code afterwards.

- **The human line is the human's.** When the tool turns a short description into three lines, or writes a description anew for any other reason, the human line keeps its text exactly as it stands in the file, quotes and all. The tool never writes it anew from its value.
- **After the human line was edited,** the review decides whether what is meant has changed, and writes the intent line anew only if it has. Then that clause is built again.
- **A human line and an intent line that contradict each other** stop the build. The review reports it and asks the human which of the two is right. No agent guesses, and that clause is not built until one of the two lines is corrected. If the human line is right, the intent line is deleted, and the review writes it anew. If the intent line is right, the human line gets the human's correction, in the human's own words.
- **An agent line always yields to the two lines above it.** When a decision contradicts one of them, the review corrects or deletes the decision, and the build goes on. Nobody is asked. The end of the build lists every decision that was corrected or deleted this way, with its earlier wording.
- **When there is no room for a new decision,** an agent replaces a line or joins two. The tool never writes a fourth agent line, or a longer one. A source that already holds more is not an error: the description goes back to the review, which shortens it.
- **Two versions of a description after a merge.** Two people may each have built the same description, and each build may have written its own decision into the agent lines. That is an ordinary merge conflict. While a Kavana file or a decisions file holds the marks of a merge conflict, the check reports one error, `K002`, and nothing else. No agent chooses between the two versions: the human is shown both, and says which stays.
- **Only a very large webpart,** with many separate decisions, keeps them in a file: `agent: decisions("Seating.decisions.md")`. Then this is its only agent line. The file stands next to the Kavana file that names it, and every line in it is one decision of at most 120 characters. A change in the file is a change in the description. It is a file of its own, and its name ends with `.md`: the name of a Kavana file, of `kavana.json` or of a file of another kind is an error of the check, `K324`. The file belongs to the agents: every line in it is one decision, and when the decisions are given anew it is written whole again.

The source does not record who wrote an intent line. When the last review ran, and what it found, is kept in `.kavana/review.json`.

A description can appear:

- as the argument of `webpart(...)`;
- after `=>` in an `on` line, and as the condition of a `when` line;
- as the `mood` of the theme;
- as a line of a function, or as the whole body of a service function;
- as the value of `@secCol(...)` above a column of a table: a rule in words (see "The rules of a column");
- in place of a value, in the full form only: `body: { human: "short summary of the lead" }`. A picture may be described wherever a picture is expected. A text or a number may be described only in a line that runs while the site works: a signal that is sent, `notify(...)`, a call to a function or to a service, and a row added to a table. Everywhere else a text or a number is given exactly, and a description there is an error (`K103`). A plain `"text"` in a value position is literal text, not a description.

`{name}` inside a description refers to something declared: a value of the webpart or function, a setting, a top-level `var`, a table. The tool checks that the name exists. A value, a function or a table of a library is named with the library: `{TeamOne.products}`.

Labels of declared things (an interface, a signal, a table, a column, a service, a role, a library) are one ordinary sentence. They are for the reader. They are not descriptions.

## Interfaces: how webparts talk

```kavana
interface I_ArrowControl "Directional control, like the arrow keys." {
    pressUp(duration: ms)    "Up was pressed and released. duration is how long it was held."
    pressDown(duration: ms)
}

webpart Banana() implements I_ArrowControl {
    var banana = new webpart("a cute banana on a little stage")

    on pressUp(duration)   => "jump! longer press, higher jump"
    on pressDown(duration) => "duck"

    return banana
}

webpart Arrows(controls: I_ArrowControl) {
    var pad = new webpart("two arrow buttons, up and down")

    when "the up arrow is let go; duration is how long it was held"   => controls.pressUp(duration)
    when "the down arrow is let go; duration is how long it was held" => controls.pressDown(duration)

    return pad
}

website BananaDisco {
    page Home at "/" {
        var banana = Banana()
        Arrows(controls: banana)
    }
}
```

The name of an interface always starts with `I_`: `I_ArrowControl`. So it is clear, wherever the name stands, that it is an interface. An interface with another name is an error of stage 1 (Check, `K023`), and the message says what to write. A name that starts with `I_` is kept for interfaces: a page, a webpart, a table or any other declaration with such a name is an error (`K024`).

- An `interface` is a contract: named signals with typed values. It says what can be said to a webpart, not what happens.
- A webpart that `implements` an interface must have one `on` line for every signal. A missing line is an error.
- `on a + b => ...` handles two signals that arrive together: within 150 milliseconds of each other. In this form the signals are written without their values. When it fires, the lines for `a` alone and for `b` alone do not. A signal that can be half of such a pair therefore waits 150 milliseconds before its own line runs. This is fixed by the language. A description cannot ask for another length of time or another condition.
- The sending side is the mirror image: `when <description> => target.signal(values)`. A bare name that equals the signal's own value name, such as `duration`, means "the value this description measures".
- Wiring happens on the page: name the banana with `var`, and hand it to the arrows. A `var` line places its webpart on the page exactly like the same line without `var`; it only adds a name. The value `controls` is typed with the interface, so the tool checks that whatever is handed in really implements it. The arrows never know that it is a banana.
- After `=>` there can also be a call to a function, or one of the built-in actions `goto(Page)`, `open("https://...")`, `notify("message")`.

## Data, a database, a service, functions

```kavana
@vue @python @tailwind
website StudioNoa {

    page Contact at "/contact" {
        WebpartsCommon.Form(collects: Lead, callbacks: [emailTheOwner, saveTheLead], thanks: "Thank you.")
    }

    @auth
    page Admin at "/admin" {
        WebpartsCommon.DataTable(rows: Leads, newestFirst: received)
    }
}

data Lead {
    name:    text
    email:   email
    message: text?
}

@sqlite
database StudioData {
    table Leads "Everyone who filled in the contact form." {
        name:     text   "The visitor's full name."
        email:    email  "Where to write back."
        message:  text?  "What they asked for."
        received: date   "When the form arrived."
    }
}

@provider("Resend")
service Email "Sends e-mail on behalf of the studio." {
    setting apiKey: secret
    setting sender: email = "hello@studionoa.example"

    function send(to: email, subject: text, body: text) {
        human: "send one email from {sender}"
    }
}

function emailTheOwner(lead: Lead) {
    Email.send(
        to: "noa@studionoa.example",
        subject: "New lead",
        body: { human: "short summary of the lead" }
    )
}

function saveTheLead(lead: Lead) {
    Leads.add(lead, received: now)
}

var services: WebpartsCommon.Feature[] = [
    { icon: "🏠", title: "Private homes", text: "From the first sketch to the keys." }
]
```

- `data` declares the shape of a piece of data: fields and types. `?` marks an optional field.
- `database` holds tables. Every table and every column says in one sentence what it is for. The engine is a decorator. The technology of a project covers every database it uses, its own and those of its libraries: each engine needs a guide, and no engine stands in for another.
- `service` is one shared connection to something outside. It is declared once and is the only instance in the system. A `setting` of type `secret` never has a value in the source. The body of a service function is one description.
- `function` runs on the server. **Its lines run in order.** A line is a call to a service (`Email.send(...)`), a row added to a table (`Leads.add(...)`), a call to another function, or a line in words.
- `Table.add(shape, column: value)`: the fields of the shape fill the columns of the same names, and every remaining column is given by name. `now` is the moment the line runs.
- `var name: Type[] = [...]` at the top level is content. Editing a value there rebuilds only that piece. A data shape that comes with the ready-made webparts is written like them: `WebpartsCommon.Feature[]`.

### The rules of a column

A column can carry rules above it: what it may take, and what it may not. Rules may share a line, or each may stand on a line of its own.

```kavana
@vue @python @tailwind
website StudioNoa {

    page Contact at "/contact" {
        WebpartsCommon.Form(collects: Lead, callbacks: [saveTheLead], thanks: "Thank you.")
    }
}

data Lead {
    name:    text
    email:   email
    message: text?
}

@sqlite
database StudioData {
    table Leads "Everyone who filled in the contact form." {
        @min(2) @max(60)
        @secCol("really a normal name of a person")
        name:     text   "The visitor's full name."

        email:    email  "Where to write back."

        @max(2000)
        message:  text?  "What they asked for."

        received: date   "When the form arrived."
    }
}

function saveTheLead(lead: Lead) {
    Leads.add(lead, received: now)
}
```

| Above a column | Value | Fits a column of type |
|---|---|---|
| `@regex("pattern")` | one text | `text`, `email`, `url` |
| `@min(n)`, `@max(n)` | one number | `text`, `email`, `url` (the number of characters), `number`, `money`, `ms` (the value) |
| `@secCol("in words")` | a description | every type |

- The types `email` and `url` are a rule by themselves. They need no decorator.
- A column whose type ends with `?` may stay empty. Its rules are checked only when there is a value.
- On a text, `@min` and `@max` count characters: an emoji is one, and a letter with a separate accent mark is two. A value equal to the bound passes.

**A rule is written once, and held in three places.**

- **The form in the browser** checks every field before it sends, and says what is wrong next to the field.
- **The server** checks again when the form arrives, before any function runs. A value that an `add` line writes is checked before it is written.
- **The database** holds the rule as a constraint where its engine can. SQLite holds `@min` and `@max`. The server holds every other rule.

**Which field is held to which rule.** A form collects one data shape and hands it to its callbacks. The tool reads from the source which column each field is written to: an `add` line with the shape as its unnamed value (`Leads.add(lead, ...)`) writes every field to the column of the same name, and a named value that is a field of the shape (`Leads.add(owner: lead.name)`) writes that field to that column. A call that hands the shape, or a field of it, to another function is followed into that function in the same way, and so is a function that is given as a value. A field is held to the rules of every column that it reaches, through every form that collects its shape. A field that reaches no column is held to no rule of a column, and is not scanned. A line in words, a value in words and a call to a service reach no column: the rule of a column is held when the row is written.

**A rule in words.** `@secCol` is a description like every other, and one column has one. Its human line says what is wanted, and the review writes its intent line as an exact rule that code can check: which characters, how many, in which order, and what is never allowed.

```kavana
@secCol({
    human:  "really a normal name of a person",
    intent: "Only letters of any language, spaces, hyphens, apostrophes and dots, with at least two letters. No digits and no other signs.",
    agent:  "A letter is whatever Unicode calls a letter. A combining mark counts with its letter."
})
```

When the review cannot word such a rule, it marks the description unclear, and the build stops until the user answers. A builder turns the rule into code once, as one function that answers yes or no. No model runs when the site runs. The function is checked on the server for every value, and the form shows the answer next to the field.

**Every database is protected.** Two protections hold in every project with a database, and you write nothing for them. A value reaches a query only as a parameter, never as a part of its text: this is a fixed part of the brief of every database, the tool checks it in the generated code, and a build that breaks it does not pass stage 5 (Verify). And every column of type `text`, `email` or `url` is scanned for injections: the server holds one fixed set of patterns, the same in every project, that refuses what looks like an injection attempt, when a form arrives and before a row is written.

**The pattern of a column.** Next to the scan, which is the same everywhere, a column of type `text` has a pattern that fits it: `@regex` above the column. The review writes one for every `text` column that has none, from what the source says about the column: its sentence, its rule in words, the name of its table and what the project writes into it. A comment line above it says in words what it lets through:

```kavana
//review agent comment - Letters of any language, spaces, hyphens, apostrophes and dots.
@regex("[^\x00-\x1F!-&(-,/-@\[-\x60{-\x7F]+")
```

A `text` column with no pattern waits for the review (`K311`), as a description with no intent line does. You can change a pattern, and a `@regex` of your own is kept as it is. To get a new one, delete the pattern with its comment line. For `email` and `url` the type is the pattern.

The scan is one more net: what protects a query is the parameter, and what protects a page is that Vue escapes the text that it shows. The scan does not catch an attempt that is encoded or split up, or a kind of attack that it does not know, and it refuses an honest text that quotes a whole attempt. Nothing switches it off for one column.

**A pattern** is run in two engines, one in the browser and one on the server, so only what means the same in both is allowed. The whole value has to match it. The tool refuses a pattern that uses `\s`, `\p`, a back reference, `\c`, `\u{...}`, a named group, a look behind, a class inside a class, an empty class, `^` or `$` anywhere but at the start or the end, a count above 1000, a group with flags, more than 1000 characters, groups more than 20 deep, or a group that repeats and that one text can fit in more than one way, as in `(a+)+`. Write `@max` next to `@regex`: a value that is longer than the maximum is refused before the pattern is tried, so the check stays quick.

**What the tool checks in a rule.**

- Stage 1, the check of the source:
  - `K130`: a rule that does not fit the type of its column.
  - `K131`: a value of a rule that cannot be used: an empty pattern, a pattern that is not a pattern, that the two engines read differently, that is too long, too deep or can be very slow, a bound that is not a whole number, or a minimum above the maximum.
  - `K132`: the same rule twice above one column.
  - `K133`: a rule above something that is not a column.
  - `K134`: a value that an `add` line writes, and that does not meet a rule of its column.
  - `K135`, a warning: a pattern that can repeat without a limit, in a column with no `@max`. It is not said of a pattern that the review wrote.
  - `K136`: a field of a form that is written to two columns whose rules no value can meet together.
  - `K137`: a value of a form that is written to a column with rules by a road on which the form cannot hold them: a field of a shape inside the collected shape, or a function that is given as a value and that the tool cannot find. The scan, and a pattern that the review wrote, do not count here.
  - `K138`: `@sqlParamsOnly` or `@scanForInjects`, which Kavana no longer has: what they asked for is now always done. Delete the decorator, with its block if it has one.
  - `K311`, for information: a column of type `text` that has no pattern yet. It waits for the review.
- Stage 5, the check of the generated code: the constraints of every column and the calls of the ready-made checks are in the code, every query hands its values over as parameters, and the file of rules is what the source gives now.

**Not built yet.**

- A rule above a field of a data shape. The rule stands above the column that the field is written to.
- `@min` and `@max` on a date.
- A message of your own to the visitor when a value is refused. The builder words it.
- A changed rule for a table that already holds rows that break it.
- A model that checks a value while the site runs.

### The server boundary

Services and tables are reachable only from functions. A webpart reaches the server by calling a function: through `callbacks`, through `onClick`, or after `=>`. This is what makes the list of entry points complete: everything that can enter the system passes through a declared page, form or function.

Data of the database reaches the browser in two ways, both through the server:

- An `api` block declares entries. Each entry is one function that reads the database and returns a value. An entry only reads and takes no values: between its parentheses, nothing, or words that say what it gives, or a block with `intent` and `agent` lines (`K215`).
- A webpart asks for an entry by writing `{entryName}` in its words. Only the words of a webpart, of a `when` line and of an `on` line may ask (`K218`).
- `@restApi` above a table gives it a REST API at `/odata/<Table>`: list, one, add, change and delete. `@restApiOData` adds `$filter`, `$orderby`, `$top`, `$skip`, `$select` and `$count`. Every row has a key `id`, so no column may be named `id` (`K217`).
- Without `@auth`, anyone who reaches the server can read what the entries give, and for a table with a REST API also read, add, change and delete its rows (`K403`, `K404`).
- `@auth` above an api block or a table with a REST API asks for sign-in. Kavana checks and reviews it, and does not build it (`K402`).
- Not built yet: sign-in; an api block or a REST API inside a library (`K219`); rows in `WebpartsCommon.DataTable` (`K405`); running an agent from a command line.
- A built site with a server starts with `python app/api/kavana/server.py`, and is then at `http://127.0.0.1:8000/`.

### Forms and callbacks

`WebpartsCommon.Form(collects: Lead, callbacks: [emailTheOwner, saveTheLead])` shows one input for each field of `Lead` and can send nothing else. Every callback takes the shape as its first value. When the form is sent, **all callbacks receive it and run at the same time**. If one fails, the others still run.

To do things in order, write one callback and put the lines in order inside it.

`WebpartsCommon.DataTable(rows: Leads)` shows the rows of a table. A page with `@auth` that shows a table is the history of everything that came in.

## Who may open a page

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

- A page with nothing above it is open to everyone.
- `@auth` alone: every signed-in visitor may open the page.
- `@auth(Owner)`: only a signed-in visitor who has that role. It takes one role.
- Who may open a page is written once. Two `@auth` lines above one page are an error of the check, `K031`.
- `role Owner "..."` declares a role, once, at the top of a file. The sentence says who this is. A role that a page names and nobody declared is an error. Nothing is built for a role: it is checked and reviewed, and the entry points and the map show it.
- The list of entry points (`kavana entry`) says, for every page, who may open it. The list is right only for a source that passes stage 1: when the source has errors, the command says so before the list and ends with a failure, and the map of the IDE says the same above its list.
- **Kavana does not build sign-in yet.** The check gives a warning, `K402`, on every page that has `@auth`. A project with such a page can be checked and reviewed. It cannot be built: `kavana next` stops before the review, names the pages, and says what still works. How a visitor signs in, and how a person gets a role, are set when the first site with a server is built.
- Open: putting `@auth` above a page, or taking it away, builds that page again and not the router, because the list of the pages that need sign-in is not part of the clause `site/routes`. Sign-in is not built yet, so this is settled together with it.

## Libraries

A library is ordinary Kavana source in a folder of its own, with one `library` line: its name, one sentence about it, and its version.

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

A project that uses it says so in one `import` line: the name, and the folder where the library is.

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

- **What comes from a library is always written with its name and a dot:** `TeamOne.Cards(...)`, `TeamOne.Product[]`, `TeamOne.Mailer.send(...)`, `implements TeamOne.I_Pausable`, `@auth(TeamOne.Admin)`. So two libraries can each have a `Cards`. Inside the library itself, its own things are written without the name.
- **A library holds whatever a project holds:** webparts, data shapes, interfaces, services, functions, databases with their tables, named values and roles. It can use another library, with an `import` line of its own. The sentence and the version of the `library` line may be left out. A project with a `website` can be a library too, if it has a `library` line: whoever imports it gets what it declares, and not its site and its pages.
- **The `import` line.** There is one for each library, in any file of the project, and the name is known in all the files. The name is the one the library declares. The folder is counted from the folder of the project, as here, or from outside it: `import TeamOne from "../team-one-library"`. Inside a library, the folder of an `import` line is counted from the folder of that library. Both `\` and `/` separate folders in it, so a path of Windows works as it is written. A full path works too, and the tool warns about it, because it works on one computer only. The folder may be on another computer (`\\server\share\TeamOne` on Windows): the tool opens no connection of its own and reads the files there as it reads every file, and the warning says that the folder is on another computer. The line may name the folder of the library or the folder of its Kavana files: `"../team-one-library"` and `"../team-one-library/src"` are one library. A folder below a library or a project that is a link or a junction is not read. A library that comes from an address, such as a git repository, is not supported yet: download it into a folder, and import it from there.
- **Names.** In the code a thing of a library carries the two names joined: `TeamOne.Cards` is `TeamOneCards` there. So a thing of the project never gets a name that equals such a joined name: it is an error, `K022`, once the project uses that thing. A name that the project gives is also never the name of a library that it imports, and never `WebpartsCommon`: not a declaration, not a page, not a value of a webpart or of a function, not a name inside a block, not a setting. After such a name, `TeamOne.send()` would no longer say whether `TeamOne` is the library.
- **Decorators.** A decorator above an `import` line or a `library` line says nothing, and the check warns about it (`K032`). Only `@note` may stand there.
- **No circles.** Libraries do not import each other in a circle: if `TeamOne` imports `Design`, then `Design` does not import `TeamOne`, directly or through another library. It is an error on the `import` line that closes the circle, and the message names the chain. What two libraries both need goes into a third one.
- **Versions.** A version is numbers with dots between them. `version "1.2.0"` in an `import` line asks for exactly that version, and it is an error if the library in the folder declares another one, or none. Without a version the project takes what is in the folder. Whoever keeps several versions of a library keeps each in a folder of its own.
- **Only what the project uses is reviewed and built:** what the project names, and what those things use in their turn. The code is built inside the project, like the code of every other unit.
- **Agents write into a library as into the source of the project.** The review completes intent lines there, and a decision of a builder becomes an agent line there, also when the folder is outside the project. One folder can serve several projects: what an agent of one project wrote in it looks to the other project like a change in the library.
- **The server boundary holds for a library too.** A function of a library that a page calls is an entry point of the site, and the list of entry points says which library it comes from.
- **A library alone** is checked and reviewed in its own folder. Nothing is built there: the code of a library is built in the project that imports it.

`WebpartsCommon`, where the ready-made webparts are, is there in every project with no `import` line. Nothing in a project may be named `WebpartsCommon`.

## Units, clauses and addresses

The tool splits a project into units, and every unit into clauses. An address is a unit, a slash, and a clause. Addresses are how the plan, the notes, the review findings and the tags inside the generated code point at a place. The name of a place is made of the words of the language: a unit is named by the word that declares it, and a clause by the word that starts its line.

| Unit | Clauses |
|---|---|
| `site` | `stack`, `theme`, `layout`, `routes`, and one for each ready-made webpart the project uses: `WebpartsCommon.Hero`, `WebpartsCommon.Navbar`, ... |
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
| `webpart:TeamOne.Cards`, `data:TeamOne.Product`, `service:TeamOne.Mailer`, ... | the same clauses as the same kind of unit in the project |

Examples: `webpart:Banana/on:pressUp`, `function:saveTheLead/line:1`, `site/theme`. `kavana units` lists them all, and `kavana explain <file>:<line>` gives the address of a line.

- `webpart:1` is the first `webpart("...")` of its unit, in the order written, and `line:2` is the second line of its function.
- A `when` line is named by what it calls after `=>`: `when "..." => controls.pressUp(duration)` is `when:controls.pressUp`. So editing the words of a `when` line is an edit of the same clause. Several calls in `{ }` after `=>` are joined in the order written: `when:controls.pressUp+notify`. A `when` line with only words after `=>` is `when:words`, and a second line of the same name in one unit gets `#2`.
- A role is a unit of the check and of the review. Nothing is built for it.
- A project gets a unit for each thing of a library that it uses, and for nothing else of that library.

## What the tool checks, and what it cannot

The tool checks everything declared: names, types, required values, that every signal has its line, that what is handed to an interface-typed value implements it, that a callback takes the form's shape, that every column gets a value, that services and tables are used only from functions, that a role a page names is declared, and that an imported library is in its folder and declares the version that was asked for. The exact rules of a column are checked in the source and in the generated code, and a rule in words only for its place there: whether its function does what its intent line says is for the agent that checks the code. In every project with a database the tool also checks in the generated code that a value reaches a query only as a parameter. The scan for injections is ready-made code of the server, so no builder writes it.

After a build, the tool also looks in the code for what the source states exactly: the address of every page, the values of the theme, the values that a line gives to a webpart, the signals of an interface, the fields of a data shape. A value that it finds wrong, or does not find at all, sends the unit back to its builder. A value that is there in a form that it cannot read with certainty fails nothing: it is listed as not checked, at the end of the build.

The tool cannot check meaning. Whether a description can be built, whether the data it assumes exists, whether two descriptions contradict each other: that is the review, stage 2. Whether the code of a description does what its three lines say: that is the agent that checks the code, in stage 5.
