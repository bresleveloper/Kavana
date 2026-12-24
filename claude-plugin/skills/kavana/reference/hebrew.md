# Kavana in Hebrew

A Kavana file may be written in Hebrew: the words of the language, the names and the descriptions. The site or the app is built in Hebrew and reads from right to left, and the generated code is in English. The rest of the language is as `language.md` says.

## Rules

1. One file is written in one language. Its language is that of its keywords: a Hebrew name in an English file is an error. A project that is already in English stays in English. A Latin file name (`site.kav`) is fine.
2. Write the words of the language in Hebrew, from the table below. `api`, `regex` and the names of technologies stay English.
3. A name of several words is written with `_`: `רשימת_הזמנות`.
4. The name of an interface starts with `ממשק_`.
5. A name has no gershayim (`״`) and no maqaf (`־`).
6. Name a function in the imperative: `שמור_הזמנה`.
7. A var and a webpart may share a name: `משתנה בננה = בננה()`.
8. No word of the language can be a name, so `תוכן`, `תפקיד`, `עמוד`, `טבלה`, `הגדרה` and `פריסה` are taken. Write `תוכן_המאמר`. The words for an app, `אפליקציה`, `אפליקציית_רשת`, `אפליקציית_נייד` and `אפליקציית_מחשב`, and the word `אזור_חופשי`, are not taken: each means this only where a declaration starts, and `אזור_חופשי` also where a webpart can stand.
9. Descriptions are written in Hebrew, and so is every text that a visitor sees.
10. Never write an English translation into a Kavana file. `kavana next` asks for the English names and sentences, and the tool keeps them in `kavana-hebrew.json`, next to `kavana.json`. It goes into the repository.

## Example

A bakery: the breads of today, and orders for tomorrow.

```kavana
// אתר למאפייה: הלחמים של היום, והזמנות למחר
@vue @python @tailwind
אתר מאפיית_הדגן {
    ערכת_עיצוב {
        ראשי: #B5532A
        רקע: #FFF8EE
        טקסט: #3B2A20
        גופן: "Heebo"
        אווירה: "חם, עם ריח של לחם"
    }

    פריסה {
        רכיבים_מוכנים.תפריט(מותג: "מאפיית הדגן", קישורים: [בית, הזמנה])
        תוכן
        רכיבים_מוכנים.תחתית(טקסט: "פתוחים כל יום משש בבוקר.")
    }

    עמוד בית בכתובת "/" {
        רכיבים_מוכנים.באנר(כותרת: "לחם טרי, כל בוקר", קריאה_לפעולה: "להזמנה", יעד: הזמנה)
        רכיב("רשימת הלחמים של היום עם המחירים, ולחם שאזל מופיע מחוק")
    }

    עמוד הזמנה בכתובת "/order" {
        רכיבים_מוכנים.טופס(שדות: בקשת_לחם, פונקציות_המשך: [שמור_הזמנה], תודה: "נתראה מחר בבוקר.")
    }
}

נתונים בקשת_לחם {
    שם: טקסט
    טלפון: טקסט
    לחם: טקסט
    איסוף: תאריך
}

@sqlite
בסיס_נתונים מאגר_המאפייה {
    טבלה הזמנות "כל הזמנה שהגיעה מהאתר." {
        שם: טקסט "מי הזמין."
        טלפון: טקסט "איך משיגים אותו."
        לחם: טקסט "איזה לחם הוא רוצה."
        איסוף: תאריך "מתי הוא בא לקחת."
    }
}

פונקציה שמור_הזמנה(הזמנה: בקשת_לחם) {
    הזמנות.הוסף(הזמנה)
    "להודיע לאופה על הזמנה חדשה"
}
```

A Hebrew site is right to left and its language is Hebrew without any line that says so, and the button of a ready-made form says שליחה. `@שפה("en")` above the website or the app turns this off.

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
