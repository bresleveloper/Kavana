<div dir="rtl">

# טיפוסים, דקורייטורים וערכת העיצוב

הדף הזה מפרט את החלקים הקטנים והקבועים של השפה: הטיפוסים של ערכים, השמות המובנים, הדקורייטורים והמפתחות של ערכת העיצוב. הרשימות נוצרות מהכלי עצמו.

## טיפוסים

טיפוס אומר איזה סוג של ערך מתאים למקום. טיפוסים נכתבים אחרי `:`, בחמישה מקומות: ערך שרכיב, פונקציה או אות מקבלים, שדה של צורת נתונים, עמודה של טבלה, הגדרה של שירות, וערך בעל שם ברמה העליונה של קובץ.

</div>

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

<div dir="rtl">

עשרת הראשונים הם הטיפוסים הפשוטים. בשבעת האחרונים משתמשים הרכיבים המוכנים והשירותים: ערך מהטיפוס `page` הוא שם של דף, ערך מהטיפוס `function` הוא שם של פונקציה, וכן הלאה. הכלי בודק שהשם קיים ושהוא דבר מהסוג הזה.

מעל עמודה של טבלה, `email` ו־`url` הם גם כלל: הערך חייב להיות כתובת דואר, או כתובת של דף. עוד על כך ב"הכללים של עמודה" בדף [השפה](language.md).

### רשימה, וערך שאפשר להשמיט

| מה כותבים | משמעות |
|---|---|
| `text` | טקסט אחד |
| `text[]` | רשימה של טקסטים: `["Sourdough", "Rye"]` |
| `text?` | טקסט שאפשר להשמיט |
| `image[]?` | רשימה של תמונות שאפשר להשמיט |

### שמות אחרים שהם טיפוסים

| טיפוס | דוגמה | משמעות |
|---|---|---|
| צורת נתונים | `lead: Lead` | ערך שיש לו השדות של הצורה הזאת. |
| צורת נתונים של הרכיבים המוכנים | `WebpartsCommon.Feature[]` | רשימה של פריטים לרכיב מוכן. הצורות נמצאות בדף [הרכיבים המוכנים](webparts.md). |
| צורת נתונים של ספרייה | `TeamOne.Product[]` | נכתבת עם שם הספרייה. |
| ממשק | `controls: I_ArrowControl` | רכיב שמממש את הממשק הזה. הכלי בודק שמה שנמסר באמת מממש אותו. |
| אפשרויות | `align: Align` | אחת מרשימה קבועה של מילים, שנכתבת בלי מירכאות. |

</div>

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

<div dir="rtl">

## שמות מובנים

כמה שמות באים עם השפה, ואף אחד לא מצהיר עליהם.

</div>

<!-- generated: built-in (by ide-src/build-docs.mjs, from the tool: do not edit by hand) -->
| Name | Meaning |
|---|---|
| `goto(page: page)` | Go to a page of this site. |
| `open(url: url)` | Open a web address. |
| `notify(message: text)` | Show the visitor a short message. |
| `now` | The moment this line runs. |
| `Table.add(...)` | Add one row. Give a value for every column: pass a matching data shape, name columns one by one, or both. |
<!-- end generated -->

<div dir="rtl">

- `goto`, `open` ו־`notify` הם פעולות. כותבים אותם אחרי `=>`, בשורת `on` או בשורת `when`.
- `now` הוא ערך. כותבים אותו במקום שבו מצפים לתאריך, בתוך פונקציה.
- `add` שייך לטבלה. כותבים אותו כשורה של פונקציה: `Leads.add(lead, received: now)`.

## דקורייטורים

דקורייטור הוא שורה שמתחילה ב־`@`, מעל הצהרה. הוא אומר דבר אחד על ההצהרה שמתחתיו. הדקורייטורים הם המקום היחיד שבו מופיע שם של טכנולוגיה.

</div>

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

<div dir="rtl">

- **"Fills the role"** (ממלא את התפקיד) אומר שמעל אותה הצהרה יכול לעמוד רק דקורייטור אחד של אותו תפקיד. לאתר יש דקורייטור אחד לצד הדפדפן, אחד לצד השרת ואחד לסגנון. לבסיס נתונים יש מנוע אחד.
- **לשורת טכנולוגיה אחת יש מדריך עד כה:** `@vue @python @tailwind`, עם `@sqlite` לבסיס נתונים. פרויקט עם צירוף אחר אפשר לבדוק ולסקור. הוא לא נבנה: הבנייה נעצרת לפני הסקירה (Review) ואומרת זאת.
- **`@effort(n)`** מעל יחידה קובע כמה קשה לבנות אותה, מ־1 עד 5. בלעדיו, הסקירה קובעת את הרמה. הדף [התוסף ל־Claude Code](plugin.md) אומר איזה סוכן בונה בכל רמה.
- **`@auth`** מעל דף: הפרטים נמצאים תחת "מי רשאי לפתוח דף" בדף [השפה](language.md). Kavana עדיין לא בונה כניסה לחשבון.
- **`@note("...")`** היא הערה לקוראים של המקור. היא לא מועברת לשום סוכן, והיא לא משנה דבר בבנייה.
- דקורייטור שהכלי לא מכיר הוא לא שגיאה. הבדיקה (Check) מזהירה עליו (`K030`), והדקורייטור מועבר לסוכנים כמו שהוא כתוב. גם דקורייטור מעל הצהרה שהוא לא מתאים לה, כמו `@sqlite` מעל דף, מקבל אזהרה (`K032`).

</div>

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

<div dir="rtl">

## ערכת העיצוב

ערכת העיצוב מחזיקה את ערכי העיצוב המדויקים של אתר, ותיאור אחד. כל רכיב מוכן, וכל רכיב שנבנה ממילים, לוקח ממנה את המראה שלו.

</div>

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

<div dir="rtl">

- אתר משתמש רק בצבעים שערכת העיצוב שלו מצהירה עליהם, ובגוונים בהירים יותר שלהם. שום צבע אחר לא מופיע בו בשום מקום.
- ה־`mood` מנחה את הרווחים, את הצורות ואת התנועה. הוא אף פעם לא משנה ערך מדויק.
- `mood` הוא תיאור, ולכן יש לו שלוש השורות של כל תיאור. הפרטים בדף [תיאורים](descriptions.md).
- אחרי בנייה, הכלי מחפש בקוד שנוצר כל ערך מדויק של ערכת העיצוב. צבע שהקוד שינה מחזיר את האתר לבונה שלו.

</div>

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
