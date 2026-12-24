# Writing in Hebrew

Kavana files can be written in Hebrew: the structure, the names and the descriptions. The site or the app that is built is in Hebrew, right to left. The generated code is in English.

## Getting started

1. Install [the plugin for Claude Code](plugin.md).
2. Open a session in an empty folder and say in Hebrew what you want, for example: "אתר למאפייה שלי, עם הלחמים של היום, ב־Kavana" (a site for my bakery, with the breads of today, in Kavana). Claude writes the `kav` files in Hebrew.
3. Claude writes a Hebrew page into the folder, `.kavana/ide/hebrew.html`, and gives its path. Open it in a browser to see the code, the preview and the problems.

## Example

```kavana
@vue @python @tailwind
אתר מאפייה {
    עמוד בית בכתובת "/" {
        רכיבים_מוכנים.באנר(כותרת: "לחם טרי", כותרת_משנה: "כל בוקר בשש.")
        רכיב("הלחמים של היום בשורה, ומתחת לכל אחד השם שלו")
    }
}
```

- `@vue @python @tailwind` names the technology. Without such a line, the builder of the frame chooses a well-known one and says so in `FRAME.md`.
- `אתר מאפייה` is the project, and `עמוד בית` is its first page.
- `רכיבים_מוכנים.באנר(...)` places a ready-made webpart, with exact values.
- `רכיב("...")` builds a webpart from your words.

## What stays in English, and why

- The generated code is written in English, so every Hebrew name also has an English one. They are kept in `kavana-hebrew.json`, next to `kavana.json`. Claude gives the English names during the build, and you can change them in that file.
- The messages of the tool, the notes on the ready-made webparts and the briefs for the agents are in English. Most names inside the messages are shown in Hebrew, but not all: the name of a ready-made webpart can be in English, as in `WebpartsCommon.Hero has no value named ...`.
- The language of a file is that of its keywords, and a file is meant to hold one language. In an English file a Hebrew name is an error. The other way is not checked: in a Hebrew file, an English name, or a line such as `page Two at "/t"`, passes. A project that is already in English stays in English.

## Names

- A name of several words is written with `_`, for example `רשימת_הזמנות`.
- The name of an interface starts with `ממשק_`.
- A name has no gershayim and no maqaf.
- A word of the language, such as `תוכן`, `תפקיד`, `עמוד`, `טבלה`, `הגדרה` and `פריסה`, cannot be a name.
- The words for an app, `אפליקציה`, `אפליקציית_רשת`, `אפליקציית_נייד` and `אפליקציית_מחשב`, and the word `אזור_חופשי`, are not reserved: each means this only where a declaration starts, and `אזור_חופשי` also where a webpart can stand.

## The Hebrew page

The [page with the samples](https://bresleveloper.github.io/Kavana/he/ide.html) lets you try it without installing anything: an editor that reads right to left, the check of errors, completion and an explanation of every line. The page written for your project looks the same. Changes in the page are kept in the browser only.

## The words

<!-- words -->
**Words of the language**

| In Hebrew | In English |
|---|---|
| אתר | `website` |
| רכיב | `webpart` |
| ממשק | `interface` |
| נתונים | `data` |
| בסיס_נתונים | `database` |
| שירות | `service` |
| פונקציה | `function` |
| משתנה | `var` |
| תפקיד | `role` |
| ספרייה | `library` |
| ייבא | `import` |
| עמוד | `page` |
| ערכת_עיצוב | `theme` |
| פריסה | `layout` |
| תוכן | `body` |
| טבלה | `table` |
| הגדרה | `setting` |
| מקיים | `implements` |
| החזר | `return` |
| חדש | `new` |
| בכתובת | `at` |
| בקבלת | `on` |
| כאשר | `when` |
| כן | `true` |
| לא | `false` |

**Words that mean this in their place**

| In Hebrew | In English |
|---|---|
| מתוך | `from` |
| גרסה | `version` |
| החלטות | `decisions` |
| אפליקציה | `app` |
| אפליקציית_רשת | `webapp` |
| אפליקציית_נייד | `mobile-app` |
| אפליקציית_מחשב | `desktop-app` |
| אזור_חופשי | `freedom-zone` |

**Lines of a description**

| In Hebrew | In English |
|---|---|
| אדם | `human` |
| כוונה | `intent` |
| סוכן | `agent` |
| לא_ברור | `unclear` |

**Keys of the theme**

| In Hebrew | In English |
|---|---|
| ראשי | `primary` |
| משני | `secondary` |
| הדגשה | `accent` |
| רקע | `background` |
| משטח | `surface` |
| טקסט | `text` |
| מושתק | `muted` |
| גופן | `font` |
| גופן_כותרות | `headingFont` |
| עיגול_פינות | `radius` |
| אווירה | `mood` |

**Types**

| In Hebrew | In English |
|---|---|
| טקסט | `text` |
| מספר | `number` |
| כן_לא | `bool` |
| צבע | `color` |
| תמונה | `image` |
| קישור | `url` |
| אימייל | `email` |
| תאריך | `date` |
| סכום | `money` |
| מילישניות | `ms` |
| עמוד | `page` |
| פונקציה | `function` |
| טבלה | `table` |
| צורה | `shape` |
| עמודה | `column` |
| תיאור | `words` |
| סוד | `secret` |

**Values to choose from**

| In Hebrew | In English |
|---|---|
| יישור | `Align` |
| שמאל | `left` |
| מרכז | `center` |
| ימין | `right` |
| סגנון_כפתור | `ButtonStyle` |
| ראשי | `primary` |
| משני | `secondary` |
| שקוף | `ghost` |
| פריסת_המלצות | `TestimonialLayout` |
| קרוסלה | `carousel` |
| רשת | `grid` |

**Built-in actions and values**

| In Hebrew | In English |
|---|---|
| עבור_אל | `goto` |
| פתח | `open` |
| הצג_הודעה | `notify` |
| עכשיו | `now` |
| הוסף | `add` |
| עמוד | `page` |
| קישור | `url` |
| הודעה | `message` |

**Decorators**

| In Hebrew | In English |
|---|---|
| @מינימום | `@min` |
| @מקסימום | `@max` |
| @כלל | `@secCol` |
| @סטטי | `@static` |
| @מיושר_לימין | `@rtl` |
| @שפה | `@lang` |
| @מצב_כהה | `@darkmode` |
| @נגישות | `@a11y` |
| @מורשה | `@auth` |
| @מוסתר | `@hidden` |
| @כותרת | `@title` |
| @ספק | `@provider` |
| @מאמץ | `@effort` |
| @הערה | `@note` |

**Ready-made webparts**

| In Hebrew | In English |
|---|---|
| רכיבים_מוכנים | `WebpartsCommon` |
| אזור | `Section` |
| עמודות | `Columns` |
| רווח | `Spacer` |
| תפריט | `Navbar` |
| תחתית | `Footer` |
| באנר | `Hero` |
| כותרת | `Heading` |
| פסקה | `TextBlock` |
| תמונה | `Image` |
| כפתור | `Button` |
| תכונות | `Features` |
| כרטיסים | `Cards` |
| גלריה | `Gallery` |
| המלצות | `Testimonials` |
| מדדים | `Stats` |
| צוות | `Team` |
| מחירון | `Pricing` |
| שאלות_נפוצות | `FAQ` |
| קריאה_לפעולה | `CallToAction` |
| טופס | `Form` |
| טבלת_נתונים | `DataTable` |
| מפה | `Map` |
| וידאו | `Video` |

**Values of the ready-made webparts**

| In Hebrew | In English |
|---|---|
| כותרת | `title` |
| כותרת_משנה | `subtitle` |
| רקע | `background` |
| כמות | `count` |
| מרווח | `gap` |
| גודל | `size` |
| מותג | `brand` |
| קישורים | `links` |
| לוגו | `logo` |
| צמוד | `sticky` |
| טקסט | `text` |
| תמונה | `image` |
| קריאה_לפעולה | `cta` |
| יעד | `target` |
| יישור | `align` |
| רמה | `level` |
| מקור | `src` |
| טקסט_חלופי | `alt` |
| כיתוב | `caption` |
| תווית | `label` |
| בלחיצה | `onClick` |
| סגנון | `style` |
| פריטים | `items` |
| עמודות | `columns` |
| שורות | `rows` |
| הגבלה | `limit` |
| תמונות | `images` |
| פריסה | `layout` |
| חברים | `members` |
| מסלולים | `plans` |
| כפתור | `button` |
| שדות | `collects` |
| פונקציות_המשך | `callbacks` |
| כפתור_שליחה | `submitLabel` |
| תודה | `thanks` |
| מהחדש_לישן | `newestFirst` |
| כתובת | `address` |
| זום | `zoom` |

**Data shapes**

| In Hebrew | In English |
|---|---|
| תכונה | `Feature` |
| כרטיס | `Card` |
| המלצה | `Testimonial` |
| מדד | `Stat` |
| איש_צוות | `Person` |
| מסלול | `Plan` |
| שאלה | `Question` |

**Fields of the data shapes**

| In Hebrew | In English |
|---|---|
| סמל | `icon` |
| כותרת | `title` |
| טקסט | `text` |
| תמונה | `image` |
| קישור | `link` |
| ציטוט | `quote` |
| מחבר | `author` |
| תפקיד | `role` |
| תמונה | `photo` |
| ערך | `value` |
| תווית | `label` |
| שם | `name` |
| אודות | `bio` |
| מחיר | `price` |
| תכונות | `features` |
| מודגש | `highlighted` |
| שאלה | `question` |
| תשובה | `answer` |

**Names that need no English name from you**

| In Hebrew | In English |
|---|---|
| בית | `Home` |
| שם | `name` |
| שם_מלא | `fullName` |
| טלפון | `phone` |
| כתובת | `address` |
| עיר | `city` |
| הודעה | `message` |
| הזמנה | `order` |
| הזמנות | `orders` |
| מוצר | `product` |
| מוצרים | `products` |
| לקוח | `customer` |
| לקוחות | `customers` |
| תור | `appointment` |
| תורים | `appointments` |
| שעות | `hours` |
| פתיחה | `opening` |
| תפריט | `menu` |
| מתכון | `recipe` |
| הערות | `notes` |
| נושא | `subject` |
| סוג | `kind` |
| מצב | `status` |
| נוצר | `created` |
| התקבל | `received` |
| אודות | `about` |
| צור_קשר | `contact` |

These words stay in English in a Hebrew file too: `api`, `regex`, `vue`, `react`, `svelte`, `angular`, `html`, `python`, `node`, `dotnet`, `tailwind`, `css`, `bootstrap`, `sqlite`, `postgres`, `mongo`, `restApi`, `restApiOData`, `next`, `nuxt`, `astro`, `solid`, `htmx`, `typescript`, `javascript`, `express`, `nest`, `django`, `flask`, `fastapi`, `java`, `spring`, `go`, `php`, `laravel`, `ruby`, `rails`, `rust`, `kotlin`, `deno`, `bun`, `scss`, `sass`, `less`, `shadcn`, `mui`, `supabase`, `firebase`, `mysql`, `mariadb`, `sqlserver`, `oracle`, `redis`, `firestore`.
<!-- /words -->
