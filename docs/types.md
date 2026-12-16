# Types, decorators and the theme

This page lists the small fixed parts of the language: the types of values, the built-in names, the decorators, and the keys of the theme. The lists are made from the tool itself.

## Types

A type says what kind of value fits in a place. Types are written after a `:`, in five places: a value that a webpart, a function or a signal takes, a field of a data shape, a column of a table, a setting of a service, and a named value at the top of a file.

<!-- generated: types (by ide-src/build-docs.mjs, from the tool: do not edit by hand) -->
| Type | Meaning |
|---|---|
| `text` | Any text, in quotes. |
| `number` | A number, such as 3 or 1.5. |
| `bool` | true or false. |
| `color` | A color: #RGB, #RRGGBB or #RRGGBBAA. |
| `image` | The path or address of an image. Or a description of the image you want, as words. |
| `url` | A web address, in quotes. |
| `email` | An e-mail address, in quotes. |
| `date` | A date and time. The built-in value now means the moment something happens. |
| `money` | An amount of money, as a number. |
| `ms` | A length of time in milliseconds. |
| `page` | A page of this website, by name. |
| `function` | A function, by name. Functions run on the server. |
| `table` | A table of the database, by name. |
| `shape` | The name of a data shape. |
| `column` | A column of the table named in the same call. |
| `words` | A description in words. It is always three lines: what the human said, the intent, and what the agent added. |
| `secret` | A secret such as an API key. It never appears in the source; it comes from the environment. |
<!-- end generated -->

The first ten are the simple types. The last seven are used by the ready-made webparts and by services: a value of the type `page` is the name of a page, a value of the type `function` is the name of a function, and so on. The tool checks that the name exists and that it is a thing of that kind.

Above a column of a table, `email` and `url` are also a rule: the value must be an e-mail address, or a web address. See "The rules of a column" in the page [The language](language.md).

### A list, and a value that may be left out

| Written | Meaning |
|---|---|
| `text` | one text |
| `text[]` | a list of texts: `["Sourdough", "Rye"]` |
| `text?` | a text that may be left out |
| `image[]?` | a list of pictures that may be left out |

### Other names that are types

| Type | Example | Meaning |
|---|---|---|
| a data shape | `lead: Lead` | A value with the fields of that shape. |
| a data shape of the ready-made webparts | `WebpartsCommon.Feature[]` | A list of items for a ready-made webpart. The shapes are on the page [The ready-made webparts](webparts.md). |
| a data shape of a library | `TeamOne.Product[]` | Written with the name of the library. |
| an interface | `controls: I_ArrowControl` | A webpart that implements that interface. The tool checks that what is handed in really implements it. |
| options | `align: Align` | One of a fixed list of words, written without quotes. |

```kavana
data Bread {
    name:   text
    price:  money
    photo:  image?
    seeds:  text[]
}

interface I_Oven {
    heat(degrees: number)
}

webpart Shelf(breads: Bread[], oven: I_Oven, title: text = "Today") {
    var shelf = new webpart("a shelf with one card for each bread, under the title {title}")

    when "the last bread is taken off the shelf" => oven.heat(220)

    return shelf
}

webpart Stove() implements I_Oven {
    var stove = new webpart("a small oven with a glowing window")

    on heat(degrees) => "the window glows brighter, the hotter it is"

    return stove
}

website Bakery {
    page Home at "/" {
        var stove = Stove()
        Shelf(breads: today, oven: stove)
    }
}

var today: Bread[] = [
    { name: "Sourdough", price: 6, seeds: ["sesame", "poppy"] }
]
```

## Built-in names

A few names come with the language, and nobody declares them.

<!-- generated: built-in (by ide-src/build-docs.mjs, from the tool: do not edit by hand) -->
| Name | Meaning |
|---|---|
| `goto(page: page)` | Go to a page of this site. |
| `open(url: url)` | Open a web address. |
| `notify(message: text)` | Show the visitor a short message. |
| `now` | The moment this line runs. |
| `Table.add(...)` | Add one row. Give a value for every column: pass a matching data shape, name columns one by one, or both. |
<!-- end generated -->

- `goto`, `open` and `notify` are actions. They are written after `=>`, in an `on` line or a `when` line.
- `now` is a value. It is written where a date is expected, inside a function.
- `add` belongs to a table. It is written as a line of a function: `Leads.add(lead, received: now)`.

## Decorators

A decorator is a line that starts with `@`, above a declaration. It says one thing about the declaration under it. Decorators are the only place where technology is named.

<!-- generated: decorators (by ide-src/build-docs.mjs, from the tool: do not edit by hand) -->
| Decorator | Goes above | Fills the role | Meaning |
|---|---|---|---|
| `@vue` | a website | frontend | Build the browser side with Vue. |
| `@react` | a website | frontend | Build the browser side with React. |
| `@svelte` | a website | frontend | Build the browser side with Svelte. |
| `@angular` | a website | frontend | Build the browser side with Angular. |
| `@html` | a website | frontend | No framework: plain HTML, CSS and JavaScript. |
| `@python` | a website | backend | Build the server side in Python. |
| `@node` | a website | backend | Build the server side in Node.js. |
| `@dotnet` | a website | backend | Build the server side in C#. |
| `@static` | a website | backend | No server at all. Functions, services and databases are not available. |
| `@tailwind` | a website | style | Style with Tailwind CSS. |
| `@css` | a website | style | Style with hand-written CSS. |
| `@bootstrap` | a website | style | Style with Bootstrap. |
| `@rtl` | a website |  | The site reads right to left. |
| `@lang("...")` | a website | language | The language of the site, e.g. @lang("he"). |
| `@darkmode` | a website |  | Provide a dark color scheme as well. |
| `@a11y("...")` | a website | accessibility | Target accessibility level, e.g. @a11y("AA"). |
| `@sqlite` | a database | engine | Keep the tables in a SQLite file. |
| `@postgres` | a database | engine | Keep the tables in PostgreSQL. |
| `@mongo` | a database | engine | Keep the tables in MongoDB. |
| `@provider("...")` | a service | provider | The outside provider this service talks to, e.g. @provider("Resend"). |
| `@restApi` | a table or a database or a entry or a api |  | Publish a table, a database, an api or one entry as a REST API. |
| `@restApiOData` | a table or a database or a entry or a api |  | Publish a table, a database, an api or one entry as an OData REST API, with queries. |
| `@auth`, `@auth(Role)` | a api or a entry or a page |  | Only signed-in visitors may open this page. With a role, only that role: @auth(Owner). Sign-in is not built yet: a project with such a page can be checked and reviewed, and it cannot be built. |
| `@hidden` | a page |  | The page exists but is left out of menus. |
| `@title("...")` | a page | title | The title shown in the browser tab, e.g. @title("About us"). |
| `@effort(1..5)` | a page, a webpart, a function, a service | effort | How hard this is to build, from 1 to 5. The agent sets it during review; write it here to overrule the agent. |
| `@note("...")` | anything |  | A note for the people who read the source. The tool passes it to no agent, and it changes nothing in a build. |
| `@regex("...")` | a column |  | The whole value has to match this pattern. For a column of type text, email or url. |
| `@min(n)` | a column |  | The smallest value: for a text the number of characters, for a number the number itself. |
| `@max(n)` | a column |  | The largest value: for a text the number of characters, for a number the number itself. |
| `@secCol("...")` | a column |  | A rule in words. The review turns it into an exact rule, and a builder into code, once. |
| `@scanForInjects` | a database or a column |  | A scan for injections: a rule in words whose sentence is built into the language. The review writes what is allowed or refused for this column, and a builder builds that check, once. Above a database it covers every text column. |
| `@sqlParamsOnly` | a database |  | A value reaches a query only as a parameter. The tool checks it in the generated code. |
<!-- end generated -->

- **"Fills the role"** means that only one decorator of that role may stand above the same declaration. A website has one decorator for the browser side, one for the server side and one for style. A database has one engine.
- **One technology line has a guide so far:** `@vue @python @tailwind`, with `@sqlite` for a database. A project with another combination can be checked and reviewed. It is not built: the build stops before the review and says so.
- **`@effort(n)`** above a unit sets how hard it is to build, from 1 to 5. Without it, the review sets the level. The page [The plugin for Claude Code](plugin.md) says which agent builds at each level.
- **`@auth`** above a page: see "Who may open a page" on the page [The language](language.md). Kavana does not build sign-in yet.
- **`@note("...")`** is a note for the people who read the source. It is passed to no agent, and it changes nothing in a build.
- A decorator that the tool does not know is not an error. The check warns about it (`K030`), and the decorator is passed to the agents as it is written. A decorator above a declaration that it does not fit, such as `@sqlite` above a page, gets a warning too (`K032`).

```kavana
@vue @python @tailwind
@lang("en")
website Bakery {

    @title("Fresh bread every morning")
    page Home at "/" {
        Oven()
    }

    @hidden
    page Thanks at "/thanks" {
        WebpartsCommon.Heading(text: "Thank you")
    }
}

@effort(4)
@note("The baker asked for this one. Ask her before changing it.")
webpart Oven() {
    webpart("a drawing of the oven, with the bread of the hour inside it")
}
```

## The theme

The theme holds the exact design values of a site, and one description. Every ready-made webpart, and every webpart that is built from words, takes its look from it.

<!-- generated: theme-keys (by ide-src/build-docs.mjs, from the tool: do not edit by hand) -->
| Key | Type | Meaning |
|---|---|---|
| `primary` | `color` | The main brand color. Identical in every build. |
| `secondary` | `color` | A second brand color. |
| `accent` | `color` | A color for highlights and calls to action. |
| `background` | `color` | Page background. |
| `surface` | `color` | Background of cards and panels. |
| `text` | `color` | Main text color. |
| `muted` | `color` | Color of secondary text. |
| `font` | `text` | Font family for body text. |
| `headingFont` | `text` | Font family for headings. |
| `radius` | `number` | Corner radius, in pixels. |
| `mood` | a description | The design direction, in words. Three lines, like every description. |
<!-- end generated -->

- A site uses only the colors that its theme declares, and lighter shades of them. No other color appears anywhere in it.
- The `mood` guides spacing, shapes and motion. It never changes an exact value.
- `mood` is a description, so it has the three lines of every description. See the page [Descriptions](descriptions.md).
- After a build, the tool looks for every exact value of the theme in the generated code. A color that the code changed sends the site back to its builder.

```kavana
website Bakery {
    theme {
        primary:     #B4572A
        background:  #FBFAF7
        text:        #1F2937
        font:        "Inter"
        headingFont: "Fraunces"
        radius:      10
        mood:        "warm and plain, like brown paper and flour"
    }

    page Home at "/" {
        WebpartsCommon.Heading(text: "Fresh bread")
    }
}
```
