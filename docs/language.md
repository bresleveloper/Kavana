# The language

This page explains everything that can be written in a Kavana file. It follows the grammar: first a file and what it declares, then each kind of declaration, then the lines inside a page, a webpart and a function, and at the end the values.

Each section names, in its title, the rules of the grammar that it explains. The grammar itself is on the page [The grammar](grammar.md). The three lines of a description have a page of their own: [Descriptions](descriptions.md).

Every example on this page is a whole file. It can be saved as it is and checked with `kavana check`.

## Writing rules

- **Blocks** are closed in `{ }`. Indentation and line breaks do not matter. A `;` or a `,` after a line is allowed and changes nothing.
- **Comments** are `// to the end of the line` and `/* a block */`. Comments belong to the user. They never reach a builder, and a change in a comment builds nothing. An agent does not write comments into the source, with one exception: the review marks each pattern and each `api` entry that it adds, and each entry that it takes out, with a comment that opens with `//review agent comment`.
- **Names** are made of letters, digits and `_`, and start with a letter or `_`. By habit, a website, a page, a webpart, a data shape, a database, a table, a service, a role and a library are written `LikeThis`, and a function, a named value, a field and a column are written `likeThis`. An interface is written `I_LikeThis`, and its `I_` is a rule, not a habit.
- **Names say what things are for,** and not how they are kept: `received`, and not `created_at`.
- **Text** is written between double quotes. Text over several lines is written between triple quotes: `"""first line`, and so on, up to the closing `"""`. Between double quotes, `\"` is a quote, `\\` is a backslash and `\n` is a new line. A backslash before any other character stays a backslash, so `C:\temp` is read as it is written.
- **Files** are saved as UTF-8. A Kavana file in another encoding is an error of the check, `K003`.
- **One namespace.** All the files of a project share their names. A webpart that one file declares can be used in every other file. What comes from outside the project carries the name of where it comes from: `WebpartsCommon.Hero`, `TeamOne.Cards`.
- **Upper and lower case.** Two things of one kind whose names differ only in upper and lower case letters, such as two webparts `Cards` and `cards`, are an error, `K022`. In the generated code each would be a file of its name in the same folder.

### The words of the language

These words are reserved, except the words for an app, `app`, `webapp`, `mobile-app` and `desktop-app`: those are words of the language only at the start of a declaration, and elsewhere `app` is an ordinary name. A reserved word cannot name something that is declared. It can still name a field, a column or a value that is given by name, so `{ name: "Noa Levi", role: "Founder" }` is correct.

<!-- generated: keywords (by ide-src/build-docs.mjs, from the tool: do not edit by hand) -->
| Word | What it is |
|---|---|
| `website` | Declares the project: a website. It takes the place of main. Exactly one per project. Decorators above it pick the technology. Inside: theme, layout and pages. |
| `page` | Declares a page of the website. The webparts inside appear top to bottom, in the order written. Also the type of a value that refers to a page. |
| `webpart` | Declares a webpart: a function that builds one piece of a web page and hands it back. With one line inside, that line is what it hands back. With more lines, it ends with return. Inside a page or a webpart, webpart("...") builds one from your words. |
| `role` | Declares a role: a name for who may enter. Write it above what only that role may use: @auth(Owner). Nothing is built for a role by itself. |
| `library` | Makes this folder a library: its name, one sentence about it, and its version. A project takes it in with import. |
| `import` | Takes a library into the project: its name, and the folder it is in. Everything that comes from it is written with its name in front: TeamOne.Cards(...). |
| `interface` | Declares a contract: named signals with typed values. It says what can be said to a webpart, not what happens. |
| `data` | Declares the shape of a piece of data: its fields and their types. |
| `database` | Declares the database. Inside: its tables. The engine is chosen with a decorator such as @sqlite. |
| `table` | Declares a table of the database: its columns, their types, and what each one is for. Also the type of a value that refers to a table. |
| `service` | Declares a service: one shared connection to something outside, such as e-mail. It exposes functions. Use it with a dot: Email.send(...). |
| `setting` | A setting of a service. A setting of type secret has no value in the source. |
| `function` | Declares a function that runs on the server. Its lines run in order, one after the other. Also the type of a value that refers to a function. |
| `api` | Declares a block of api entries: named pieces of data that the server gives back to the browser. Each entry is one function that reads the database and returns a value. |
| `var` | Gives a name to something: a webpart on a page, or a piece of content. |
| `theme` | Design values of the site. Colors, fonts and radius are exact; mood is words. |
| `layout` | What surrounds every page. The word body marks where the page itself goes. |
| `body` | Inside layout: the place where the current page is shown. |
| `new` | Optional. new webpart(...) and webpart(...) mean the same thing. |
| `return` | Hands back the webpart that a webpart function built. Needed when the webpart has more than one line. |
| `implements` | The webpart promises to handle every signal of the interface. Each signal needs an on line. |
| `at` | Sets the address of a page. |
| `on` | Handles a signal of an implemented interface: on signal(values) => what happens. on a + b handles both arriving together. |
| `when` | Words trigger structure: when { what happens, in words } => target.signal(...). |
| `true` | Yes. |
| `false` | No. |
| `app` | Declares the project as an app, in place of website. Words in brackets say more about it, such as for which devices: app("iPhone only") Name. |
| `webapp` | Declares the project as a web app, in place of website: it runs in the browser and can be put on the home screen. |
| `mobile-app` | Declares the project as an app for phones, in place of website. Its pages are its screens. |
| `desktop-app` | Declares the project as a program with its own window, in place of website. Its pages are its screens. |
| `freedom-zone` | Free words for what Kavana has no word for, built in the language and with the tools that they name: freedom-zone Name { "what to build" }. |
<!-- end generated -->

Three more words, `from`, `version` and `decisions`, are read only in the one place where the grammar shows them. Everywhere else they are ordinary names.

## A file and what it declares (`file`, `decl`)

A Kavana file is a list of declarations, in any order. The order of the declarations changes nothing, and neither does the file a declaration is in.

| Declaration | What it declares | Section |
|---|---|---|
| `website` | The project itself: its theme, its layout and its pages. | [The website](#the-website-website-theme-layout-page) |
| `app`, `webapp`, `mobile-app`, `desktop-app` | An app, in place of the website. | [An app in place of a website](#an-app-in-place-of-a-website) |
| `webpart` | A webpart of your own: one piece of a page. | [Webparts](#webparts-webpart-use-fromwords) |
| `interface` | A contract between webparts: signals that one can send to another. | [Interfaces and signals](#interfaces-and-signals-interface-signal-on-when) |
| `data` | The shape of a piece of data. | [Data, a database, a service, functions](#data-a-database-a-service-functions-data-database-table-service-setting-function-var) |
| `database` | Tables that keep data. | the same section |
| `service` | One shared connection to something outside the system. | the same section |
| `function` | Lines that run on the server, in order. | the same section |
| `var` | A named value: content. | the same section |
| `freedom-zone` | Free words, for what Kavana has no word for. | [A freedom-zone](#a-freedom-zone-zone) |
| `role` | A role that a visitor can have. | [Who may open a page](#who-may-open-a-page-role-auth) |
| `library` | Makes the folder a library. | [Libraries](#libraries-library-import-name) |
| `import` | Says that the project uses a library. | the same section |

Above a declaration there may be lines that start with `@`. They are decorators (`decorator`): each says one thing about the declaration under it. The page [Types, decorators and the theme](types.md) lists them all.

## The website (`website`, `theme`, `layout`, `page`)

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

- **`website`** is the project, or an app in its place. A project has exactly one website or app. A library alone has none.
- **The decorators above it** choose the technology: one for the browser side, one for the server side, one for style. **Technology appears nowhere else,** except in the words of a website or an app, and in a freedom-zone. Change a decorator and the same system is built with something else. `@static` means that there is no server. A build can use any technology that you name there. So far real builds were tried with only a few: Vue with Python and SQLite; React and TypeScript with Supabase, or with Node and SQLite; and web apps in TypeScript with no server. The Supabase build was tried on a local PostgreSQL stand-in, not on a real Supabase.
- **`theme`** holds exact design values, such as colors, fonts and the roundness of corners, and one description, `mood`. The keys are listed on the page [Types, decorators and the theme](types.md).
- **`layout`** is what surrounds every page. The word `body` marks where the page itself goes.
- **`page Name at "/address" { ... }`** declares a page and its address. What is written inside appears on the page from top to bottom, in that order. A page is open to everyone, unless `@auth` stands above it, or above `website` or the app.

### An app in place of a website

Kavana builds apps too. Instead of `website`, write the word for the kind of app. Everything else is written the same way: the theme, the layout and the pages.

```kavana
mobile-app("iPhone only") PushUps {
    page Home at "/" {
        webpart("today's number of push-ups in large digits, and a button that adds one")
    }
}
```

| Word | What is built |
|---|---|
| `app` | A program that people use. Its words say for which devices. Where they do not, it runs in the browser and fits a phone and a computer. |
| `webapp` | An app that runs in the browser and can be put on the home screen. |
| `mobile-app` | An app for iPhone and Android, unless the words name one. The pages are its screens. |
| `desktop-app` | A program with its own window, for Windows, Mac and Linux, unless the words name one. The pages are its screens. |

- **Words in brackets** say more about the app, such as for which devices it is. They stand before the name or after it: `app("iPhone only") Tips` and `app Tips("iPhone only")` say the same. `website` takes words too. They are a description like every other, a short text or its lines, and the review writes its intent line. This is the place for words about devices, languages and tools.
- **The name may be left out.** `app { ... }` is an app named `App`.
- **A project has exactly one** website or app.
- **The lines above it** choose the technology, as they do above a website. Where they name none, the builder takes a well-known one for this kind of app and names it in `FRAME.md`. What cannot be built or started on your computer is said, and the rest is built.
- **The words for an app are not reserved.** They are words of the language only at the start of a declaration, before a name, `(` or `{`. Anywhere else `app` is an ordinary name, so a webpart or a table can still be called `app`. A wrong spelling, such as `mobile_app` or `mobileapp`, is an error, and the check offers the right one.

## Webparts (`webpart`, `use`, `fromwords`)

A piece of a page is a webpart. There are three kinds, and all three are placed on a page in the same way.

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

| Kind | How it is written | What it is |
|---|---|---|
| A ready-made webpart | `WebpartsCommon.Hero(title: "...")` | One of the webparts that come with the language. It is always written with `WebpartsCommon.` in front. It takes exact values by name, and the tool checks every value. All of them are on the page [The ready-made webparts](webparts.md). |
| A webpart from words | `webpart("...")` | A webpart that is built from a description. Writing `new` in front is allowed and changes nothing. |
| A webpart of your own | `OpeningHours()` | A webpart that the project declares with `webpart`. It has a name, it may take values, and it hands back one piece of a page. It is used by its bare name. |

The word `webpart` does two jobs, and the place tells them apart. At the top of a file, followed by a name, it declares a webpart of your own. Inside a page or a webpart, followed by `(`, it builds a webpart from words.

A ready-made webpart has no code that was written ahead of time. Its name stands for a description in words, and every project builds it from that description, in the technology that the project chose.

### Values and children

A webpart of your own says which values it takes, in the brackets after its name: a name and a type for each, and a default where there is one. Whoever places the webpart gives the values by name.

```kavana
website Shop {
    page Home at "/" {
        Greeting(name: "Noa")
        WebpartsCommon.Section(title: "Our breads") {
            Greeting(name: "Dan", times: 2)
        }
    }
}

webpart Greeting(name: text, times: number = 1) {
    webpart("a friendly greeting to {name}, shown {times} times")
}
```

- A value with a default may be left out. A value whose type ends with `?` may be left out too.
- The name of a value may be left out, and then the values are taken in the order in which the webpart declares them: `Greeting("Noa")`. Names are clearer, and the examples of these pages always write them.
- `{name}` inside a description refers to something declared: here, to a value of the webpart. The tool checks that the name exists.
- Some ready-made webparts wrap other webparts, such as `WebpartsCommon.Section`. The webparts inside are written in `{ }` after it. A webpart of your own takes no children.

### One line, or more than one (`block`, `stmt`, `var`, `return`)

A webpart with **one line** inside hands back that line. No `return` is needed.

A webpart with **more than one line** gives a name to what it builds, with `var`, and ends with `return`:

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

On a page, `var` does the same thing: it gives a name to the webpart that its line builds. The line places the webpart on the page exactly like the same line without `var`.

## Interfaces and signals (`interface`, `signal`, `on`, `when`)

Webparts talk to each other through an interface. An interface is a contract: named signals, each with typed values. It says what can be said to a webpart, and not what happens then.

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

- **`interface`** declares the signals. The sentence after its name, and after a signal, is a label: one ordinary sentence for the reader.
- **`implements`** says that a webpart receives the signals of an interface. Such a webpart must have one `on` line for every signal. A missing line is an error, `K201`.
- **`on signal(values) => ...`** says what happens when the signal arrives. Here the structure triggers the words.
- **`when "..." => target.signal(values)`** is the mirror image, on the side that sends: when what the words describe happens, the signal is sent. Here the words trigger the structure. A bare name that equals the name of a value of the signal, such as `duration`, means "the value that this description measures".
- **The wiring is on the page.** The page names the banana with `var`, and hands it to the arrows. The value `controls` has the type of the interface, so the tool checks that whatever is handed in really implements it. The arrows never know that it is a banana.

### Two signals together

`on a + b => ...` handles two signals that arrive together: within 150 milliseconds of each other. In this form the signals are written without their values.

When the line of the two together runs, the lines for `a` alone and for `b` alone do not. A signal that can be half of such a pair therefore waits 150 milliseconds before its own line runs. This is fixed by the language. A description cannot ask for another length of time, or for another condition.

### What comes after `=>` (`act`, `call`)

After `=>`, in an `on` line or in a `when` line, there is one of these, or several of them in `{ }`:

| After `=>` | Example |
|---|---|
| a description | `on pressDown(duration) => "duck"` |
| a signal of a webpart that was handed in | `when "..." => controls.pressUp(duration)` |
| a call to a function | `when "the big button is pressed" => saveTheOrder()` |
| a built-in action | `goto(Home)`, `open("https://example.com")`, `notify("Saved.")` |

The built-in actions are listed on the page [Types, decorators and the theme](types.md).

## Data, a database, a service, functions (`data`, `database`, `table`, `service`, `setting`, `function`, `var`)

```kavana
@vue @python @tailwind
website StudioNoa {

    page Contact at "/contact" {
        WebpartsCommon.Form(collects: Lead, callbacks: [emailTheOwner, saveTheLead], thanks: "Thank you.")
    }

    @auth
    page Admin at "/admin" {
        webpart("a table of everyone in {Leads}, the newest first")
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

- **`data`** declares the shape of a piece of data: fields and their types. A `?` after a type marks a field that may be empty.
- **`database`** holds tables. Every table and every column says in one sentence what it is for. The engine is a decorator, here `@sqlite`.
- **`service`** is one shared connection to something outside the system. It is declared once, and it is the only one of its kind in the system. A `setting` of the type `secret` never has a value in the source. The body of a function of a service is one description.
- **`function`** runs on the server. **Its lines run in order.** A line is a call to a service (`Email.send(...)`), a row added to a table (`Leads.add(...)`), a call to another function, or a line in words. A function may also have one description as its whole body.
- **`Table.add(shape, column: value)`** adds a row. The fields of the shape fill the columns of the same names, and every other column is given by name. `now` is the moment the line runs.
- **`var name: Type[] = [...]`** at the top of a file is content: a named value. An edit of a value there builds only that piece again. A data shape that comes with the ready-made webparts is written like them: `WebpartsCommon.Feature[]`.

### The rules of a column

```kavana
@vue @python @tailwind
website StudioNoa {
    page Home at "/" { }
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
```

A rule says what a column may take. It is written once, above the column.

| Written above a column | Its value | Fits a column of type |
|---|---|---|
| `@regex("pattern")` | one text: a pattern that the whole value must match | `text`, `email`, `url` |
| `@min(n)`, `@max(n)` | one number | `text`, `email`, `url`: the number of characters. `number`, `money`, `ms`: the value |
| `@secCol("...")` | a description: a rule in words | every type |

The types `email` and `url` are a rule by themselves: a column of type `email` takes only an e-mail address, and a column of type `url` only a web address. A column that may stay empty (`text?`) is checked only when it has a value. A column that must have a value does not take an empty text.

**Three places hold a rule.** A rule that is written once is held in three places:

- The form in the browser checks every field before it sends, and says next to the field what is wrong.
- The server checks again when the form arrives, before any function runs. It does not trust the browser. A value that a function gives a column by its name is checked too, before the row is written.
- The database holds the rule itself, as a constraint, wherever its engine can express it. Where the browser reaches the database itself, every rule stands in the database.

When a value does not meet a rule, no callback runs and no row is written.

**Which field is held to which rule.** The tool finds it from the source, with no model. A form collects a data shape, its callbacks receive it, and `Table.add(shape, ...)` fills the columns that have the same names. A value that is given to a column by its name (`owner: lead.name`) counts, and so does a shape or a field that a function hands on to another function. So does a function that is handed on as a value. A field that reaches two columns must meet the rules of both. When no value can meet both, it is an error (`K136`). A value in words (`{ ... }`) is a new value that a builder computes, so no field of the form carries its rule: the rule of its column is held when the row is written. That is so also when the words name a field of the form, as in `{ name: lead.name }`: to have the rule held at the form too, give the field itself (`name: lead.name`). A form checks the fields of the shape that it collects, and no deeper. So when a field of a shape inside that shape (`order.customer.mail`) is written to a column that has rules of its own, it is an error (`K137`): make the value a field of the collected shape itself. A rule of its own is one that you wrote above the column, or the type `email` or `url`. The scan and a pattern that the review wrote do not count: the server checks them before the row is written, whatever road the value took. `kavana entry` shows, next to every form, the rules of each field.

**A rule in words.** `@secCol` is a description like every other, with three lines. The review writes its intent line as an exact rule that code can check: which characters, how many, and what is never allowed. When it cannot word such a rule, it marks the description unclear, and the build stops until you answer. A builder turns the intent into code once. No model checks a value while the site runs. The rule is checked on the server, and the form shows the answer next to the field. A column carries at most one `@secCol`.

```kavana
@secCol({
    human:  "really a normal name of a person",
    intent: "Only letters of any language, spaces, hyphens, apostrophes and dots, with at least two letters. No digits and no other signs.",
    agent:  "A letter is whatever Unicode calls a letter. A combining mark counts with its letter."
})
```

**Every database is protected.** Two protections hold in every project with a database, and you write nothing for them. First, a value reaches a query only as a parameter, never as a part of its text. Second, every text that arrives passes two scans on the server before it is used or stored: two regular expressions. The general one refuses what looks like an injection into a query (`' or '1'='1`, `; drop table users`) or into a page (a script, a tag with an `on...=` handler, a `javascript:` address that runs code), and lets an honest text such as `O'Brien` pass. The other says what this field can be, as its rules say where there are any. A free text gets the general one and a length. The form shows a refusal next to the field. Where the browser reaches the database itself, both scans stand in the database. Every builder is told so, in every language and with every database, and the agent that checks the code reads it: a build in which it finds a value joined into a query, or a text that is not scanned, does not pass stage 5 (Verify).

**The pattern of a column.** The review writes it above every `text` column that has none, as `@regex`. It goes by what the source says about the column: its sentence, its rule in words, the name of its table, and what the project writes into it. The pattern is meant to let through every value that a person could honestly write there, in every language. A comment line above it says in words what it lets through. Until a column has a pattern, it waits for the review, like a description with no intent line (`K311`). For `email` and `url` the type is the pattern, and the review writes nothing. After a review, a table of a contact form can look like this:

```kavana
@vue @python @tailwind
website StudioNoa {
    page Home at "/" { }
}

@sqlite
database StudioData {
    table Leads "Everyone who filled in the contact form." {
        //review agent comment - Letters of any language, spaces, hyphens, apostrophes and dots.
        @regex("[^\x00-\x1F!-&(-,/-@\[-\x60{-\x7F]+")
        @min(2) @max(60)
        name:     text   "The visitor's full name."

        email:    email  "Where to write back."

        //review agent comment - Any text that holds no HTML tag.
        @regex("[^<]*(?:<(?![A-Za-z/!?])[^<]*)*")
        @max(2000)
        message:  text?  "What they asked for."

        received: date   "When the form arrived."
    }
}
```

The pattern is an ordinary `@regex`. You can change it, and a pattern that you wrote is kept as it is: the review never changes a pattern that stands. When a pattern no longer fits what the source says, the review asks you, with a new pattern in its question. For a new pattern, delete the old one with its comment line. The tool knows a pattern of the review by that line: it gives no `K135` for it, and does not count it for `K137`. So when you change such a pattern, delete its comment too, and the tool treats it as yours.

**The scan is one more net,** and not a replacement for parameters. What protects a query is that every value is a parameter, and what protects a page is that the text is escaped where it is shown. No scan catches every attempt, such as one that is encoded or split up, or of a kind that it does not know, such as prompt injection. A scan can also refuse an honest text that quotes a whole attempt, and it cannot be switched off for one column. Give a column that takes text from strangers a `@max`, so that a very long text is refused.

**A pattern.** A pattern is written only with what the browser and the server read in the same way. Where the language of the server or the database reads a pattern another way, the builder writes one that accepts and refuses the same values. The tool refuses the rest (`K131`) and says what to write instead: `\s`, `\p`, a backreference, a named group, a look behind, and a few more. A pattern has at most 1000 characters, and its groups stand at most 20 deep. It also refuses a group that repeats and that one text can fit in more than one way, as in `(a+)+`: such a pattern can take minutes on a short value. A group like `(-[a-z]+)*`, where every round starts with a character that the rest cannot hold, passes. So does a group with a largest count that can be read in a few ways only, such as the parts of an IPv4 address. The tool does not find every slow pattern: several repeats in a row that can take the same text pass, and six of them, as in `a*a*a*a*a*a*b`, take more than a second on 60 characters. A pattern from the review is held to more: the tool tries it on values that are made to be hard for it, as long as the column lets in (its `@max`, or 100,000 characters with none), and refuses one that would take very long. Write `@max` next to `@regex`, so that a very long text is refused before the pattern is tried (`K135` warns when a pattern of yours can repeat without a limit and `@max` is missing).

**What the tool checks.** In stage 1: a rule that does not fit the type of its column (`K130`), a value of a rule that is not valid, such as a pattern that is no pattern or a smallest that is greater than the largest (`K131`), the same rule twice (`K132`), a rule that stands where there is no column (`K133`), a value written in an `add` line that does not meet the rule of its column (`K134`), a field that no value can pass (`K136`), a value of a form that is written to a column with rules of its own by a road on which the form cannot hold them (`K137`), and a decorator that Kavana no longer has (`K138`). In stage 5: that every clause has code, or a report that says why it needs none. That the rules of the columns are in the code, and that a value reaches a query only as a parameter, the tool does not prove: every builder is told to, and the agent that checks the code reads it.

**What a changed rule rebuilds.** Only what holds the rule: the table of the column, and the form and the server code that check it. In a project that was built with 0.2, the form and the server read the rules from a file that the tool writes, so they follow with no build.

**Not built yet.** A rule above a field of a data shape. `@min` and `@max` above a date. Your own message to the visitor when a value is refused: the builder words it. Finding or fixing old rows that break a changed rule: those rows stay, and the rule holds for what is written from now on. A model that checks a value while the site runs. A security agent that checks the whole project at the end, from the list of entry points.

### The server boundary

Services and tables can be reached only from functions. A webpart reaches the server by calling a function: through the value `callbacks` of a form, through the value `onClick` of a button, or after `=>`.

This is what makes the list of entry points complete. Everything that can enter the system passes through a declared page, form or function, and the command `kavana entry` lists them all.

### Forms and callbacks

`WebpartsCommon.Form(collects: Lead, callbacks: [emailTheOwner, saveTheLead])` shows one input for each field of `Lead`, and can send nothing else. Every callback takes the shape as its first value.

When the form is sent, **all the callbacks receive it and run at the same time**. If one fails, the others still run. To do things in order, write one callback, and put the lines in order inside it.

`WebpartsCommon.DataTable(rows: Leads)` is the ready-made webpart for the rows of a table. No rows are brought to it yet: it shows the columns and stays empty (`K405`). To show rows, describe a webpart of your own in words, and say in them what to show of the table. On a page with `@auth`, such a webpart can show the history of everything that came in.

## Who may open a page (`role`, `@auth`)

`@auth` closes what it stands above.

```kavana
role Owner "The owner of the studio."

@vue @python @tailwind
website StudioNoa {
    page Home at "/" {
        WebpartsCommon.Heading(text: "Studio Noa")
    }

    @auth("google account")
    page Account at "/account" {
        WebpartsCommon.Heading(text: "Your account")
    }

    @auth(Owner)
    page Admin at "/admin" {
        WebpartsCommon.Heading(text: "Leads")
    }
}
```

| Above the page | Who may open it |
|---|---|
| nothing | everyone |
| `@auth` | every signed-in visitor |
| `@auth(Owner)` | only a signed-in visitor who has that role. It takes one role. |
| `@auth("google account")` | every signed-in visitor. The words say how people sign in. |
| `@auth(Owner, "user and password")` | only that role. The words say how people sign in. |

- `role Owner "..."` declares a role, once, at the top of a file. The sentence says who this is. A role that is named and nobody declared is an error. So is `@auth("Owner")`, with quotes, where a role `Owner` is declared (`K033`): as words, it would let in every signed-in visitor.
- The words are a description like every other: one text, or `human`, `intent` and `agent` lines. They hold for the whole site, wherever they stand, and they may say who may come in too, as in `@auth("only me")`. When no `@auth` has words, the agent decides how people sign in, and the check gives the hint `K402`.
- When the words do not say who can make an account: everyone can, if something asks for sign-in with no role. Nobody can by himself, if every `@auth` names a role.
- `@auth` also stands above an `api` block or one of its entries, a table or a database with a REST API, a `function`, a `freedom-zone` at the top of a file or directly in the website or app, and `website` or the app in its place. Above `website` or the app it closes every page that has no `@auth` of its own: the nearer one wins.
- What a closed page runs is closed with it: a function that it runs, an api entry that it shows and a freedom-zone that it names in braces, with no `@auth` of their own, ask for sign-in too, when every page that uses them does. When an open page uses one too, or no page does, it is open. A table, or an entry in the REST API, is closed only by an `@auth` above it, above its `api` block or above its database. A freedom-zone may have an `@auth` of its own too. Its own `@auth` and that of the pages that name it hold together: the stricter one counts, and two different roles are both needed. When an open page names it, only its own counts.
- A build makes the sign-in. The server checks who is asking at every request: hiding a page or a button protects nothing. See [The six stages of a build](stages.md).
- A role is given only by whoever runs the server, never by signing up. The page `FRAME.md`, about the generated code, says how, and the end of a build points to it.
- Keys that the sign-in needs, such as those of a Google account, go into the environment, never into the source. The end of a build names them, and while one is missing, nobody gets in.
- Sign-in needs a server side, such as `@python`. Without one the check gives a warning, `K400`.
- Who may open a page is written once. Two `@auth` lines above one page are an error of the check, `K031`.
- Nothing is built for a role by itself. It is checked and reviewed, and the list of entry points and the map show it.

## Data from the server: api and @restApi (`api`, `@restApi`, `@restApiOData`)

A webpart cannot use a table or a service directly. Data of the database reaches the browser in two ways, and both go through the server: an `api` block, which gives named pieces of data, and the REST API of a table, which lets the browser read and write its rows.

### An api block

An `api` block declares entries. Each entry is one function that reads the database and returns a value. An entry only reads, and it takes no values yet. Between its parentheses, write nothing, or write words that say what the entry gives:

- `getTopScore()` has no words. Its name is its human line.
- `getAvgRating("The average rating")` has words. They are its human line.
- `getWeeklyScore({ intent: "The highest score since last Sunday" })` has lines of its own. An `intent` line that you write yourself is kept, and the review does not write it. Without it, the review writes the intent line. You may also write `agent` lines, one decision each.

A webpart asks for an entry by writing its name in braces in its own words, such as `webpart("a strip with the highest score ever: {getTopScore}")`. While the answer is on its way, the webpart shows that it is loading, and it says in a few words when the answer fails. Only the words of a webpart, of a `when` line and of an `on` line may ask. A description of the server side may not (`K218`).

### The REST API of a table

`@restApi` above a table gives it a REST API at `/odata/<Table>`: list its rows, read one row, add a row, change a row and delete a row. One row is at `/odata/<Table>(<id>)`. `@restApiOData` gives the same, and it also takes the queries `$filter`, `$orderby`, `$top`, `$skip`, `$select` and `$count`.

Every row of such a table has a key named `id`, so the table cannot have a column of that name (`K217`). A webpart whose words name the table in braces, such as `{Ratings}`, may use its REST API.

### Who may reach the data

Without `@auth`, anyone who reaches the server can read what the entries of an api block give (`K404`), and can read, add, change and delete the rows of a table that has a REST API (`K403`). There is one exception: an entry that only closed pages show, and that is not in the REST API, is closed like those pages, also with no `@auth` above it. `@auth` above an api block or one of its entries, or above a table or a database with a REST API, asks for sign-in, as it does above a page. See "Who may open a page" above.

### Starting a built site

How a built site is started depends on its technology. The page `FRAME.md`, in the folder of the generated code, names the commands, and the end of a build says how to see the site. A project that was built with 0.2 with a server still starts with `python app/api/kavana/server.py`.

### Not built yet

- An api block or a REST API inside a library. They stand in the project itself (`K219`).
- Rows in `WebpartsCommon.DataTable`. It shows the columns of a table and stays empty (`K405`). To show rows, describe a webpart of your own in words.
- Running an agent from a command line. The agents run inside `Claude Code`.

The page [What is left open](open.md) says more.

## Libraries (`library`, `import`, `name`)

A library is ordinary Kavana source in a folder of its own, with one `library` line. A project takes it in with one `import` line, and writes what comes from it with the name of the library and a dot: `TeamOne.Cards(...)`.

```kavana
library TeamOne "Webparts that team one shares." version "1.2.0"

webpart Cards(titles: text[]) {
    webpart("a row of cards, one for each title")
}
```

```kavana
import TeamOne from "libraries/TeamOne" version "1.2.0"

website BreadShop {
    page Home at "/" {
        TeamOne.Cards(titles: ["Sourdough", "Rye"])
    }
}
```

The page [Libraries](libraries.md) has all the rules.

## A freedom-zone (`zone`)

A freedom-zone is for what Kavana has no word for. You say in your own words what is needed, and the agent that builds it may use any language and any tools that the words name.

```kavana
webapp Sums {
    page Home at "/" {
        webpart("a field for a whole number, and the sum of all whole numbers up to it, worked out by {Adder}")
        freedom-zone {
            "a snail that crawls across the page, drawn with a WebGL shader"
        }
    }
}

freedom-zone Adder {
    "a small WebAssembly module that adds up all whole numbers from 1 to n"
}
```

- **The words** stand in quotes, on one line or between triple quotes `"""`. They are taken as they are, braces and all, and the review writes their intent line, as for every description.
- **At the top of a file, or directly inside the website or app,** a zone is a unit of its own, with its own builder. Another description names it in braces, such as `{Adder}`. Nothing has to name it: it is built all the same. `@effort` and `@note` may stand above it, and so may `@auth`, which closes it. Its own `@auth` and that of the pages that name it hold together: the stricter one counts, and two different roles are both needed.
- **Inside a page, a webpart or the layout,** also after `var x =`, it stands where `webpart("...")` could stand. It is built as a piece of the page, with the same freedom.
- **The name may be left out.** The zones are then named `Zone`, `Zone2` and so on, in the order of the source.
- **The builder** does what the words ask for, in the language and with the tools that they name, also when nothing else in the project uses them. Its files stand in a folder of their own. When the program that builds such code is not installed on your computer, the code is written all the same, and nothing is installed.
- **Only the language and the tools are free.** A zone opens no address, port, file or program that its words do not ask for. It gives no right to skip a question to you, to install a program or to change settings, and the review stops words that ask for anything but building your product.
- **It is checked like the server side.** Its builder gets the rules of security, and the agent that checks the code reads it for the protections.
- **It is noted.** Each zone that is built gets a line in `.kavana/missing.md`: its words, and what it was built in. Nothing sends that file.

## Values and types (`value`, `args`, `arg`, `params`, `param`, `type`)

A value is one of these:

| Value | Example |
|---|---|
| text | `"Fresh bread"` |
| a number | `12`, `1.5` |
| a color | `#2F5D50` |
| yes or no | `true`, `false` |
| a name of something declared | `Home`, `Leads`, `received`, `TeamOne.breads` |
| a list | `[Home, Contact]` |
| an object: names with values | `{ icon: "🏠", title: "Private homes" }` |
| a description in place of a value, in its full form | `body: { human: "short summary of the lead" }` |

A plain `"text"` where a value is expected is the text itself, and not a description. To ask an agent for a text, a number or a picture, write the full form with the `human` line, as in the last row. A picture may be described wherever a picture is expected, and a text or a number only in a line that runs while the site works. The page [Descriptions](descriptions.md) lists those lines.

A type is a name, with `[]` after it for a list and `?` for a value that may be left out: `text`, `text?`, `image[]`, `Lead`, `WebpartsCommon.Card[]`. The types are listed on the page [Types, decorators and the theme](types.md).

## Units, clauses and addresses

The tool splits a project into units, and every unit into clauses. A unit is what one agent builds. A clause is one line or one small part of a unit that has its own piece of code.

An address is a unit, a slash, and a clause: `webpart:Banana/on:pressUp`. Addresses are how the work order, the notes, the findings of the review and the tags inside the generated code point at a place. The name of a place is made of the words of the language: a unit is named by the word that declares it, and a clause by the word that starts its line.

| Unit | Its clauses |
|---|---|
| `site` | `stack`, `form` (only for an app, or a website with words), `theme`, `layout`, `routes`, and one for each ready-made webpart that the project uses: `WebpartsCommon.Hero`, `WebpartsCommon.Navbar`, ... |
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
| `webpart:TeamOne.Cards`, `data:TeamOne.Product`, ... | the same clauses as the same kind of unit in the project |

- `webpart:1` is the first `webpart("...")` of its unit, in the order written, and `line:2` is the second line of its function. A `freedom-zone` inside a page counts as a webpart from words.
- A `when` line is named by what it calls after `=>`: `when "..." => controls.pressUp(duration)` is `when:controls.pressUp`. So an edit of the words of a `when` line is an edit of the same clause. Several calls in `{ }` are joined in the order written: `when:controls.pressUp+notify`. A `when` line with only words after `=>` is `when:words`, and a second line of the same name in one unit gets `#2`.
- A project gets a unit for each thing of a library that it uses, and for nothing else of that library.
- `kavana units` lists all the units of a project with their clauses, and `kavana explain <file>:<line>` gives the address of a line.

## What the tool checks, and what it cannot

The tool checks everything that is declared: names, types, values that must be given, that every signal has its line, that what is handed to a value of an interface type implements that interface, that a callback takes the shape of its form, that every column gets a value, that services and tables are used only from functions, that a role which a page names is declared, and that an imported library is in its folder and declares the version that was asked for. Every message of the check is on the page [The messages](messages.md).

The tool cannot check meaning. Whether a description can be built, whether the data it assumes exists, whether two descriptions contradict each other: that is the review, stage 2 of a build. Whether the code of a description does what its three lines say: that is the agent that checks the code, in stage 5 (Verify). It also reads in the code what the source states exactly, such as the address of a page or a color of the theme, and the protections: the tool does not prove those. The page [The six stages of a build](stages.md) explains both.
