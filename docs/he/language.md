<div dir="rtl">

# השפה

הדף הזה מסביר את כל מה שאפשר לכתוב בקובץ Kavana. הוא מסודר לפי הדקדוק: קודם קובץ ומה שמוצהר בו, אחר כך כל סוג של הצהרה, אחר כך השורות שבתוך דף, רכיב ופונקציה, ובסוף הערכים.

כל פרק מציין בכותרת שלו את הכללים של הדקדוק שהוא מסביר. הדקדוק עצמו נמצא בדף [הדקדוק](grammar.md). לשלוש השורות של תיאור יש דף משלהן: [תיאורים](descriptions.md).

כל דוגמה בדף הזה היא קובץ שלם. אפשר לשמור אותה כמו שהיא ולבדוק אותה עם `kavana check`.

## כללי כתיבה

- **בלוקים** סגורים בתוך `{ }`. להזחה ולשבירות שורה אין משמעות. מותר לכתוב `;` או `,` אחרי שורה, וזה לא משנה דבר.
- **הערות** הן `// to the end of the line` (עד סוף השורה) ו־`/* a block */` (בלוק). ההערות שייכות למשתמש. הן אף פעם לא מגיעות לבונה, ושינוי בהערה לא בונה דבר. סוכן לא כותב הערות לתוך המקור, חוץ מהסקירה: היא מסמנת, בהערה שנפתחת ב־`//review agent comment`, כל תבנית וכל נקודת קצה (`api`) שהוסיפה, וכל נקודת קצה שהוציאה.
- **שמות** מורכבים מאותיות, ספרות ו־`_`, ומתחילים באות או ב־`_`. את השמות של אתר, דף, רכיב, צורת נתונים, בסיס נתונים, טבלה, שירות, תפקיד וספרייה נהוג לכתוב `LikeThis`, ואת השמות של פונקציה, ערך בעל שם, שדה ועמודה נהוג לכתוב `likeThis`. את השם של ממשק כותבים `I_LikeThis`, וה־`I_` שלו הוא כלל, לא מנהג.
- **שמות אומרים למה הדברים משמשים,** ולא איך שומרים אותם: `received`, ולא `created_at`.
- **טקסט** נכתב בין מירכאות כפולות. טקסט של כמה שורות נכתב בין מירכאות משולשות: `"""first line`, וכן הלאה, עד ה־`"""` הסוגר. בין מירכאות כפולות, `\"` הוא סימן מירכאות, `\\` הוא לוכסן הפוך ו־`\n` הוא שורה חדשה. לוכסן הפוך לפני כל תו אחר נשאר לוכסן הפוך, ולכן `C:\temp` נקרא כמו שהוא כתוב.
- **קבצים** נשמרים כ־UTF-8. קובץ Kavana בקידוד אחר הוא שגיאה של הבדיקה (Check), `K003`.
- **מרחב שמות אחד.** השמות משותפים לכל הקבצים של פרויקט. ברכיב שקובץ אחד מצהיר עליו אפשר להשתמש בכל קובץ אחר. מה שבא מחוץ לפרויקט נושא את השם של המקום שממנו הוא בא: `WebpartsCommon.Hero`, `TeamOne.Cards`.
- **אותיות גדולות וקטנות.** שני דברים מאותו סוג שהשמות שלהם נבדלים רק באותיות גדולות וקטנות, כמו שני רכיבים `Cards` ו־`cards`, הם שגיאה, `K022`. בקוד שנוצר כל אחד מהם היה קובץ בשמו, באותה תיקייה.

### המילים של השפה

המילים האלה שמורות, חוץ מהמילים לאפליקציה, `app`, `webapp`, `mobile-app` ו־`desktop-app`: הן מילים של השפה רק בתחילת הצהרה, ובכל מקום אחר `app` הוא שם רגיל. מילה שמורה לא יכולה לשמש שם לדבר שמצהירים עליו. היא עדיין יכולה לשמש שם לשדה, לעמודה או לערך שניתן לפי שם, ולכן `{ name: "Noa Levi", role: "Founder" }` כתוב נכון.

</div>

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

<div dir="rtl">

שלוש מילים נוספות, `from`, `version` ו־`decisions`, נקראות כמילים של השפה רק במקום האחד שבו הדקדוק מראה אותן. בכל מקום אחר הן שמות רגילים.

## קובץ ומה שמוצהר בו (`file`, `decl`)

קובץ Kavana הוא רשימה של הצהרות, בכל סדר. הסדר של ההצהרות לא משנה דבר, וגם לא הקובץ שבו נמצאת הצהרה.

| הצהרה | על מה היא מצהירה | פרק |
|---|---|---|
| `website` | הפרויקט עצמו: ערכת העיצוב שלו, ה־layout שלו (מה שעוטף כל דף) והדפים שלו. | [האתר](#האתר-website-theme-layout-page) |
| `app`, `webapp`, `mobile-app`, `desktop-app` | אפליקציה, במקום האתר. | [אפליקציה במקום אתר](#אפליקציה-במקום-אתר) |
| `webpart` | רכיב של הפרויקט: חלק אחד של דף. | [רכיבים](#רכיבים-webpart-use-fromwords) |
| `interface` | חוזה בין רכיבים: אותות שרכיב אחד יכול לשלוח לרכיב אחר. | [ממשקים ואותות](#ממשקים-ואותות-interface-signal-on-when) |
| `data` | הצורה של פיסת נתונים. | [נתונים, בסיס נתונים, שירות, פונקציות](#נתונים-בסיס-נתונים-שירות-פונקציות-data-database-table-service-setting-function-var) |
| `database` | טבלאות ששומרות נתונים. | אותו פרק |
| `service` | חיבור משותף אחד למשהו שמחוץ למערכת. | אותו פרק |
| `function` | שורות שרצות בשרת, לפי הסדר. | אותו פרק |
| `var` | ערך בעל שם: תוכן. | אותו פרק |
| `freedom-zone` | מילים חופשיות, למה שאין לו מילה ב־Kavana. | [אזור חופשי](#אזור-חופשי-zone) |
| `role` | תפקיד שיכול להיות למבקר. | [מי רשאי לפתוח דף](#מי-רשאי-לפתוח-דף-role-auth) |
| `library` | הופכת את התיקייה לספרייה. | [ספריות](#ספריות-library-import-name) |
| `import` | אומרת שהפרויקט משתמש בספרייה. | אותו פרק |

מעל הצהרה יכולות לעמוד שורות שמתחילות ב־`@`. אלה דקורייטורים (`decorator`): כל אחד אומר דבר אחד על ההצהרה שמתחתיו. הדף [טיפוסים, דקורייטורים וערכת העיצוב](types.md) מפרט את כולם.

## האתר (`website`, `theme`, `layout`, `page`)

</div>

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

<div dir="rtl">

- **`website`** הוא הפרויקט, או אפליקציה שעומדת במקומו. בפרויקט יש בדיוק אתר אחד או אפליקציה אחת. בספרייה לבדה אין אף אחד.
- **הדקורייטורים שמעליו** בוחרים את הטכנולוגיה: אחד לצד הדפדפן, אחד לצד השרת, אחד לסגנון. **טכנולוגיה לא מופיעה בשום מקום אחר,** חוץ מאשר במילים של אתר או של אפליקציה ובאזור חופשי. מחליפים דקורייטור, ואותה מערכת נבנית במשהו אחר. `@static` אומר שאין שרת. אפשר לבנות בכל טכנולוגיה שאתם מציינים שם. עד כה נוסו בנייות אמיתיות רק עם כמה: Vue עם Python ו־SQLite; ‏React ו־TypeScript עם Supabase, או עם Node ו־SQLite; ואפליקציות web ב־TypeScript בלי שרת. הבנייה עם Supabase נוסתה על PostgreSQL מקומי שמחליף אותו, ולא על Supabase אמיתי.
- **`theme`** היא ערכת העיצוב. היא מחזיקה ערכי עיצוב מדויקים, כמו צבעים, גופנים ועיגול הפינות, ותיאור אחד, `mood`. המפתחות מפורטים בדף [טיפוסים, דקורייטורים וערכת העיצוב](types.md).
- **`layout`** הוא מה שעוטף כל דף. המילה `body` מסמנת איפה נכנס הדף עצמו.
- **`page Name at "/address" { ... }`** מצהיר על דף ועל כתובת הדף. מה שכתוב בפנים מופיע בדף מלמעלה למטה, באותו סדר. דף פתוח לכולם, אלא אם `@auth` עומד מעליו, או מעל `website` או מעל האפליקציה.

### אפליקציה במקום אתר

ב־Kavana בונים גם אפליקציות. במקום `website` כותבים את המילה לסוג האפליקציה. כל השאר נכתב באותה דרך: ערכת העיצוב, ה־layout והדפים.

</div>

```kavana
mobile-app("iPhone only") PushUps {
    page Home at "/" {
        webpart("today's number of push-ups in large digits, and a button that adds one")
    }
}
```

<div dir="rtl">

| מילה | מה נבנה |
|---|---|
| `app` | תוכנה שאנשים משתמשים בה. המילים שלה אומרות לאילו מכשירים. כשהן לא אומרות, היא רצה בדפדפן ומתאימה לטלפון ולמחשב. |
| `webapp` | אפליקציה שרצה בדפדפן, ואפשר להוסיף אותה למסך הבית. |
| `mobile-app` | אפליקציה ל־iPhone ול־Android, אלא אם המילים מציינות אחד מהם. הדפים הם המסכים שלה. |
| `desktop-app` | תוכנה עם חלון משלה, ל־Windows, ל־Mac ול־Linux, אלא אם המילים מציינות אחד מהם. הדפים הם המסכים שלה. |

- **מילים בסוגריים** אומרות עוד על האפליקציה, למשל לאילו מכשירים היא. הן עומדות לפני השם או אחריו: `app("iPhone only") Tips` ו־`app Tips("iPhone only")` אומרים אותו דבר. גם `website` מקבל מילים. הן תיאור כמו כל תיאור, טקסט קצר או השורות שלו, והסקירה כותבת את שורת הכוונה שלו. כאן המקום למילים על מכשירים, שפות וכלים.
- **אפשר להשמיט את השם.** `app { ... }` היא אפליקציה בשם `App`.
- **בפרויקט יש בדיוק אחד:** אתר או אפליקציה.
- **השורות שמעליה** בוחרות את הטכנולוגיה, כמו מעל אתר. כשהן לא מציינות טכנולוגיה, הבונה בוחר טכנולוגיה מוכרת לסוג הזה של אפליקציה, ורושם אותה ב־`FRAME.md`. מה שאי אפשר לבנות או להפעיל במחשב שלכם, נאמר לכם, והשאר נבנה.
- **המילים לאפליקציה לא שמורות.** הן מילים של השפה רק בתחילת הצהרה, לפני שם, `(` או `{`. בכל מקום אחר `app` הוא שם רגיל, ולכן רכיב או טבלה עדיין יכולים להיקרא `app`. כתיב שגוי, כמו `mobile_app` או `mobileapp`, הוא שגיאה, והבדיקה מציעה את הכתיב הנכון.
- **בקובץ בעברית** כותבים `אפליקציה`, `אפליקציית_רשת`, `אפליקציית_נייד` ו־`אפליקציית_מחשב`.

## רכיבים (`webpart`, `use`, `fromwords`)

חלק של דף הוא רכיב. יש שלושה סוגים, ואת שלושתם מציבים בדף באותה דרך.

</div>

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

<div dir="rtl">

| סוג | איך כותבים אותו | מה הוא |
|---|---|---|
| רכיב מוכן | `WebpartsCommon.Hero(title: "...")` | אחד מהרכיבים שבאים עם השפה. כותבים אותו תמיד עם `WebpartsCommon.` לפניו. הוא מקבל ערכים מדויקים לפי שם, והכלי בודק כל ערך. כולם נמצאים בדף [הרכיבים המוכנים](webparts.md). |
| רכיב שנבנה ממילים | `webpart("...")` | רכיב שנבנה מתיאור. מותר לכתוב `new` לפניו, וזה לא משנה דבר. |
| רכיב של הפרויקט | `OpeningHours()` | רכיב שהפרויקט מצהיר עליו עם `webpart`. יש לו שם, הוא יכול לקבל ערכים, והוא מחזיר חלק אחד של דף. משתמשים בו בשמו בלבד. |

המילה `webpart` עושה שתי עבודות, והמקום מבדיל ביניהן. ברמה העליונה של קובץ, כשאחריה בא שם, היא מצהירה על רכיב של הפרויקט. בתוך דף או רכיב, כשאחריה בא `(`, היא בונה רכיב ממילים.

לרכיב מוכן אין קוד שנכתב מראש. השם שלו מייצג תיאור במילים, וכל פרויקט בונה אותו מהתיאור הזה, בטכנולוגיה שהפרויקט בחר.

### ערכים וילדים

רכיב של הפרויקט אומר אילו ערכים הוא מקבל, בסוגריים שאחרי השם שלו: שם וטיפוס לכל ערך, וברירת מחדל אם יש. מי שמציב את הרכיב נותן את הערכים לפי שם.

</div>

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

<div dir="rtl">

- ערך שיש לו ברירת מחדל אפשר להשמיט. גם ערך שהטיפוס שלו מסתיים ב־`?` אפשר להשמיט.
- אפשר להשמיט את השם של ערך, ואז הערכים נלקחים בסדר שבו הרכיב מצהיר עליהם: `Greeting("Noa")`. כתיבה עם שמות ברורה יותר, והדוגמאות בדפים האלה תמיד כותבות אותם.
- `{name}` בתוך תיאור מפנה לדבר שהוצהר: כאן, לערך של הרכיב. הכלי בודק שהשם קיים.
- יש רכיבים מוכנים שעוטפים רכיבים אחרים, כמו `WebpartsCommon.Section`. את הרכיבים שבפנים כותבים בתוך `{ }` אחריו. רכיב של הפרויקט לא מקבל ילדים.

### שורה אחת, או יותר מאחת (`block`, `stmt`, `var`, `return`)

רכיב שיש בו **שורה אחת** מחזיר את השורה הזאת. לא צריך `return`.

רכיב שיש בו **יותר משורה אחת** נותן שם למה שהוא בונה, עם `var`, ומסתיים ב־`return`:

</div>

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

<div dir="rtl">

"שורה אחת" פירושה הוראה אחת. תיאור שגדל לכמה שורות הוא עדיין הוראה אחת.

בדף, `var` עושה אותו דבר: הוא נותן שם לרכיב שהשורה שלו בונה. השורה מציבה את הרכיב בדף בדיוק כמו אותה שורה בלי `var`.

## ממשקים ואותות (`interface`, `signal`, `on`, `when`)

רכיבים מדברים זה עם זה דרך ממשק. ממשק הוא חוזה: אותות עם שמות, ולכל אות ערכים עם טיפוסים. הוא אומר מה אפשר לומר לרכיב, ולא מה קורה אז.

</div>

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

<div dir="rtl">

השם של ממשק מתחיל תמיד ב־`I_`: `I_ArrowControl`. כך ברור, בכל מקום שהשם מופיע, שזה ממשק. ממשק בשם אחר הוא שגיאה של שלב 1 (בדיקה, `K023`), וההודעה אומרת מה לכתוב. שם שמתחיל ב־`I_` שמור לממשקים: דף, רכיב, טבלה או כל הצהרה אחרת בשם כזה הם שגיאה (`K024`).

- **`interface`** מצהיר על האותות. המשפט שאחרי השם שלו, ואחרי אות, הוא תווית: משפט רגיל אחד בשביל הקורא.
- **`implements`** אומר שרכיב מקבל את האותות של ממשק. לרכיב כזה חייבת להיות שורת `on` אחת לכל אות. שורה חסרה היא שגיאה, `K201`.
- **`on signal(values) => ...`** אומר מה קורה כשהאות מגיע. כאן המבנה מפעיל את המילים.
- **`when "..." => target.signal(values)`** הוא תמונת הראי, בצד ששולח: כשקורה מה שהמילים מתארות, האות נשלח. כאן המילים מפעילות את המבנה. שם שעומד לבדו ושווה לשם של ערך של האות, כמו `duration`, פירושו "הערך שהתיאור הזה מודד".
- **החיווט נעשה בדף.** הדף נותן לבננה שם עם `var`, ומוסר אותה אל החצים. לערך `controls` יש הטיפוס של הממשק, ולכן הכלי בודק שמה שנמסר באמת מממש אותו. החצים אף פעם לא יודעים שזאת בננה.

### שני אותות יחד

`on a + b => ...` מטפל בשני אותות שמגיעים יחד: בהפרש של 150 אלפיות שנייה לכל היותר זה מזה. בצורה הזאת כותבים את האותות בלי הערכים שלהם.

כשהשורה של השניים יחד רצה, השורות של `a` לבדו ושל `b` לבדו לא רצות. לכן אות שיכול להיות חצי של זוג כזה מחכה 150 אלפיות שנייה לפני שהשורה שלו רצה. זה קבוע בשפה. תיאור לא יכול לבקש משך זמן אחר, או תנאי אחר.

### מה בא אחרי `=>` (`act`, `call`)

אחרי `=>`, בשורת `on` או בשורת `when`, בא אחד מאלה, או כמה מהם בתוך `{ }`:

| אחרי `=>` | דוגמה |
|---|---|
| תיאור | `on pressDown(duration) => "duck"` |
| אות של רכיב שנמסר | `when "..." => controls.pressUp(duration)` |
| קריאה לפונקציה | `when "the big button is pressed" => saveTheOrder()` |
| פעולה מובנית | `goto(Home)`, `open("https://example.com")`, `notify("Saved.")` |

הפעולות המובנות מפורטות בדף [טיפוסים, דקורייטורים וערכת העיצוב](types.md).

## נתונים, בסיס נתונים, שירות, פונקציות (`data`, `database`, `table`, `service`, `setting`, `function`, `var`)

</div>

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

<div dir="rtl">

- **`data`** מצהיר על הצורה של פיסת נתונים: שדות והטיפוסים שלהם. `?` אחרי טיפוס מסמן שדה שיכול להישאר ריק.
- **`database`** מחזיק טבלאות. כל טבלה וכל עמודה אומרות במשפט אחד למה הן משמשות. המנוע הוא דקורייטור, כאן `@sqlite`.
- **`service`** הוא חיבור משותף אחד למשהו שמחוץ למערכת. מצהירים עליו פעם אחת, והוא היחיד מסוגו במערכת. ל־`setting` מהטיפוס `secret` אין אף פעם ערך במקור. הגוף של פונקציה של שירות הוא תיאור אחד.
- **`function`** רצה בשרת. **השורות שלה רצות לפי הסדר.** שורה היא קריאה לשירות (`Email.send(...)`), הוספה של שורה לטבלה (`Leads.add(...)`), קריאה לפונקציה אחרת, או שורה במילים. לפונקציה יכול להיות גם תיאור אחד שהוא כל הגוף שלה.
- **`Table.add(shape, column: value)`** מוסיף שורה לטבלה. השדות של הצורה ממלאים את העמודות שיש להן אותם שמות, וכל עמודה אחרת ניתנת לפי שם. `now` הוא הרגע שבו השורה רצה.
- **`var name: Type[] = [...]`** ברמה העליונה של קובץ הוא תוכן: ערך בעל שם. עריכה של ערך כזה בונה מחדש רק את החלק הזה. צורת נתונים שבאה עם הרכיבים המוכנים נכתבת כמוהם: `WebpartsCommon.Feature[]`.

### הכללים של עמודה

</div>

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

<div dir="rtl">

כלל אומר מה מותר לעמודה לקבל. כותבים אותו פעם אחת, מעל העמודה.

| מה כותבים מעל עמודה | הערך | מתאים לעמודה מהטיפוס |
|---|---|---|
| `@regex("pattern")` | טקסט אחד: תבנית שכל הערך חייב להתאים לה | `text`, `email`, `url` |
| `@min(n)`, `@max(n)` | מספר אחד | `text`, `email`, `url`: מספר התווים. `number`, `money`, `ms`: הערך |
| `@secCol("...")` | תיאור: כלל במילים | כל טיפוס |

הטיפוסים `email` ו־`url` הם כלל בעצמם: עמודה מהטיפוס `email` מקבלת רק כתובת דואר, ועמודה מהטיפוס `url` רק כתובת של דף. עמודה שמותר להשאיר ריקה (`text?`) נבדקת רק כשיש בה ערך. עמודה שחייבת לקבל ערך לא מקבלת טקסט ריק.

**שלושה מקומות שומרים על כלל.** כלל שנכתב פעם אחת נשמר בשלושה מקומות:

- הטופס בדפדפן בודק כל שדה לפני השליחה, ואומר ליד השדה מה לא בסדר.
- השרת בודק שוב כשהטופס מגיע, לפני שפונקציה כלשהי רצה. הוא לא סומך על הדפדפן. גם ערך שפונקציה נותנת לעמודה בשמה נבדק, לפני שהשורה נכתבת.
- בסיס הנתונים מחזיק את הכלל בעצמו, כאילוץ (constraint), בכל מקום שהמנוע שלו יודע לבטא אותו. כשהדפדפן ניגש ישירות לבסיס הנתונים, כל הכללים עומדים בתוכו.

כשערך לא עומד בכלל, שום פונקציה חוזרת לא רצה ושום שורה לא נכתבת.

**איזה שדה חייב באיזה כלל.** הכלי מוצא זאת מהמקור, בלי מודל. טופס אוסף צורת נתונים, הפונקציות החוזרות שלו מקבלות אותה, ו־`Table.add(shape, ...)` ממלא את העמודות שיש להן אותו שם. גם ערך שניתן לעמודה בשמה (`owner: lead.name`) נחשב, וגם צורה או שדה שפונקציה מעבירה לפונקציה אחרת. גם פונקציה שמועברת כערך נחשבת. שדה שמגיע לשתי עמודות חייב לעמוד בכללים של שתיהן. כשאין ערך שיכול לעמוד בשתיהן, זו שגיאה (`K136`). ערך במילים (`{ ... }`) הוא ערך חדש שבונה מחשב, ולכן שום שדה של הטופס לא נושא את הכלל שלו: הכלל של העמודה שלו נשמר כשהשורה נכתבת. כך גם כשהמילים מזכירות שדה של הטופס, כמו `{ name: lead.name }`: כדי שהכלל יישמר גם בטופס, נותנים את השדה עצמו (`name: lead.name`). טופס בודק את השדות של הצורה שהוא אוסף, ולא עמוק מזה. לכן כששדה של צורה שנמצאת בתוך הצורה הזאת (`order.customer.mail`) נכתב לעמודה שיש לה כללים משלה, זו שגיאה (`K137`): הפכו את הערך לשדה של הצורה שהטופס אוסף. כלל משלה הוא כלל שכתבתם מעליה, או הטיפוס `email` או `url`. הסריקה ותבנית שכתבה הסקירה לא נחשבות: השרת בודק אותן לפני שהשורה נכתבת, לא משנה באיזו דרך הערך הגיע. הפקודה `kavana entry` מראה, ליד כל טופס, את הכללים של כל שדה.

**כלל במילים.** `@secCol` הוא תיאור כמו כל תיאור, עם שלוש שורות. הסקירה כותבת את שורת הכוונה שלו ככלל מדויק, שקוד יכול לבדוק: אילו תווים מותרים, כמה, ומה אסור תמיד. כשהיא לא מצליחה לנסח כלל כזה, היא מסמנת את התיאור כלא ברור, והבנייה נעצרת עד שתענו. בונה הופך את הכוונה לקוד פעם אחת. שום מודל לא בודק ערך בזמן שהאתר רץ. הכלל נבדק בצד השרת, והטופס מציג את התשובה ליד השדה. עמודה נושאת לכל היותר `@secCol` אחד.

</div>

```kavana
@secCol({
    human:  "really a normal name of a person",
    intent: "Only letters of any language, spaces, hyphens, apostrophes and dots, with at least two letters. No digits and no other signs.",
    agent:  "A letter is whatever Unicode calls a letter. A combining mark counts with its letter."
})
```

<div dir="rtl">

**כל בסיס נתונים מוגן.** שתי הגנות חלות על כל בסיס נתונים, ואתם לא כותבים בשבילן דבר. ראשית, ערך מגיע אל שאילתה רק כפרמטר, ולעולם לא כחלק מהטקסט שלה. שנית, כל טקסט שמגיע עובר בשרת שתי סריקות לפני שמשתמשים בו או שומרים אותו: שני ביטויים רגולריים. הכללי מסרב למה שנראה כמו הזרקה לשאילתה (`' or '1'='1`, `; drop table users`) או לדף (סקריפט, תגית עם `on...=`, כתובת `javascript:` שמריצה קוד), ומקבל טקסט תמים כמו `O'Brien`. השני אומר מה השדה הזה יכול להיות, לפי הכללים שלו כשיש כאלה. טקסט חופשי מקבל את הכללי ואורך. הטופס מציג את הסירוב ליד השדה. כשהדפדפן ניגש ישירות לבסיס הנתונים, שתי הסריקות עומדות בתוכו. כך אומרים לכל בונה, בכל שפה ועם כל בסיס נתונים, והסוכן שבודק את הקוד קורא אותו: בנייה שבה הוא מוצא ערך שחובר לתוך שאילתה, או טקסט שלא נסרק, לא עוברת את שלב 5 (אימות).

**התבנית של עמודה.** הסקירה כותבת אותה, כ־`@regex`, מעל כל עמודת `text` שאין לה תבנית. את התבנית היא גוזרת ממה שהמקור אומר על העמודה: המשפט שלה, הכלל במילים שלה, שם הטבלה ומה שהפרויקט כותב אליה. התבנית אמורה לקבל כל ערך שאדם יכול לכתוב שם בתום לב, בכל שפה. שורת הערה מעליה אומרת במילים מה היא מקבלת. עד שיש לעמודה תבנית, היא מחכה לסקירה, כמו תיאור שאין לו שורת כוונה (`K311`). ל־`email` ול־`url` הטיפוס עצמו הוא התבנית, והסקירה לא כותבת דבר. אחרי סקירה, טבלה של טופס יצירת קשר יכולה להיראות כך:

</div>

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

<div dir="rtl">

התבנית היא `@regex` רגיל. אפשר לשנות אותה, ותבנית שכתבתם בעצמכם נשארת כמו שהיא: הסקירה אף פעם לא משנה תבנית שכבר כתובה. כשתבנית כבר לא מתאימה למה שהמקור אומר, הסקירה שואלת אתכם, והשאלה מציעה תבנית חדשה. רוצים שהסקירה תכתוב אותה מחדש? מוחקים אותה יחד עם שורת ההערה שלה. לפי השורה הזאת הכלי מזהה תבנית של הסקירה: הוא לא נותן עליה `K135`, ולא מביא אותה בחשבון ב־`K137`. לכן כשאתם משנים תבנית כזאת, מחקו גם את ההערה, והכלי יתייחס אליה כתבנית שלכם.

**הסריקה היא רשת נוספת,** ולא תחליף לפרמטרים. מה שמגן על שאילתה הוא שכל ערך הוא פרמטר, ומה שמגן על דף הוא שטקסט מוצג כטקסט (escaping), ולא כקוד. שום סריקה לא תופסת כל ניסיון, למשל ניסיון מקודד או מפוצל, או מסוג שהיא לא מכירה, כמו הזרקת פרומפט (טקסט שמנסה לתת הוראות למודל שקורא אותו). סריקה גם עלולה לסרב לטקסט תמים שמצטט התקפה שלמה, ואי אפשר לכבות אותה לעמודה אחת. לעמודה שמקבלת טקסט מזרים כדאי לתת `@max`, כדי שטקסט ארוך מאוד יידחה.

**תבנית.** תבנית נכתבת רק במה שהדפדפן והשרת קוראים באותה צורה. כשהשפה של השרת או בסיס הנתונים קוראים תבנית אחרת, הבונה כותב תבנית שמקבלת ומסרבת אותם ערכים. את השאר הכלי דוחה (`K131`), ואומר מה לכתוב במקומו: `\s`, `\p`, הפניה לאחור, קבוצה בעלת שם, מבט לאחור, ועוד כמה. בתבנית יש לכל היותר 1000 תווים, והקבוצות שלה עומדות לכל היותר 20 זו בתוך זו. הוא דוחה גם קבוצה שחוזרת ושאותו טקסט מתאים לה ביותר מדרך אחת, כמו `(a+)+`: תבנית כזאת יכולה לקחת דקות על ערך קצר. קבוצה כמו `(-[a-z]+)*`, שבה כל סיבוב מתחיל בתו ששאר הקבוצה לא יכול להכיל, עוברת. עוברת גם קבוצה שיש לה מספר חזרות מרבי ושאפשר לקרוא אותה רק בכמה דרכים, כמו החלקים של כתובת IPv4. הכלי לא מוצא כל תבנית איטית: כמה חזרות ברצף שיכולות לקחת את אותו טקסט עוברות, ושש כאלה, כמו `a*a*a*a*a*a*b`, לוקחות יותר משנייה על 60 תווים. מתבנית שהסקירה נותנת נדרש יותר: הכלי מנסה אותה על ערכים שנבנו כדי להקשות עליה, באורך שהעמודה מקבלת (לפי ה־`@max` שלה, ובלעדיו 100,000 תווים), ודוחה תבנית שהבדיקה בה הייתה נמשכת זמן רב מאוד. ליד `@regex` כותבים `@max`, כדי שטקסט ארוך מאוד יידחה לפני שהתבנית נבדקת (`K135` מזהיר כשתבנית שלכם יכולה לחזור בלי גבול ו־`@max` חסר).

**מה הכלי בודק.** בשלב 1: כלל שלא מתאים לטיפוס של העמודה שלו (`K130`), ערך לא תקין של כלל, כמו תבנית שאיננה תבנית או מינימום שגדול מהמקסימום (`K131`), אותו כלל פעמיים (`K132`), כלל שעומד במקום שאין בו עמודה (`K133`), ערך שכתוב בשורת `add` ולא עומד בכלל של העמודה שלו (`K134`), שדה ששום ערך לא יכול לעבור (`K136`), ערך של טופס שנכתב לעמודה שיש לה כללים משלה בדרך שבה הטופס לא יכול לשמור עליהם (`K137`), ודקורייטור שכבר לא קיים ב־Kavana (`K138`). בשלב 5: שלכל סעיף יש קוד, או דוח שאומר למה הוא לא צריך קוד. את הכללים של העמודות בקוד, ושערך מגיע לשאילתה רק כפרמטר, הכלי לא מוכיח: לכל בונה אומרים זאת, והסוכן שבודק את הקוד קורא אותו.

**מה נבנה מחדש כשכלל משתנה.** רק מה שמחזיק את הכלל: הטבלה של העמודה, והטופס וקוד השרת שבודקים אותו. בפרויקט שנבנה עם 0.2, הטופס והשרת קוראים את הכללים מקובץ שהכלי כותב, ולכן הם מתעדכנים בלי בנייה.

**עוד לא נבנה.** כלל מעל שדה של צורת נתונים. `@min` ו־`@max` מעל תאריך. הודעה משלכם למבקר כשערך נדחה: הבונה מנסח אותה. איתור או תיקון של שורות ישנות שלא עומדות בכלל ששונה: השורות האלה נשארות, והכלל חל על מה שנכתב מעכשיו. מודל שבודק ערך בזמן שהאתר רץ. סוכן אבטחה שבודק את כל הפרויקט בסוף, לפי רשימת נקודות הכניסה.

### גבול השרת

לשירותים ולטבלאות אפשר להגיע רק מפונקציות. רכיב מגיע לשרת בקריאה לפונקציה: דרך הערך `callbacks` של טופס, דרך הערך `onClick` של כפתור, או אחרי `=>`.

בזכות זה רשימת נקודות הכניסה שלמה. כל מה שיכול להיכנס למערכת עובר דרך דף, טופס או פונקציה שהוצהרו, והפקודה `kavana entry` מפרטת את כולם.

### טפסים ופונקציות חוזרות

`WebpartsCommon.Form(collects: Lead, callbacks: [emailTheOwner, saveTheLead])` מציג תיבת קלט אחת לכל שדה של `Lead`, ולא יכול לשלוח שום דבר אחר. כל פונקציה חוזרת (callback) מקבלת את הצורה כערך הראשון שלה.

כשהטופס נשלח, **כל הפונקציות החוזרות מקבלות אותו ורצות באותו זמן**. אם אחת נכשלת, האחרות רצות בכל זאת. כדי לעשות דברים לפי הסדר, כותבים פונקציה חוזרת אחת, ושמים בתוכה את השורות לפי הסדר.

`WebpartsCommon.DataTable(rows: Leads)` הוא הרכיב המוכן לשורות של טבלה. עדיין לא מגיעות אליו שורות: הוא מציג את העמודות ונשאר ריק (`K405`). כדי להציג שורות, מתארים רכיב משלכם במילים, ואומרים בהן מה להציג מהטבלה. בדף עם `@auth`, רכיב כזה יכול להציג את ההיסטוריה של כל מה שנכנס.

## מי רשאי לפתוח דף (`role`, `@auth`)

`@auth` סוגר את מה שהוא עומד מעליו.

</div>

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

<div dir="rtl">

| מעל הדף | מי רשאי לפתוח אותו |
|---|---|
| שום דבר | כולם |
| `@auth` | כל מבקר שנכנס לחשבון |
| `@auth(Owner)` | רק מבקר שנכנס לחשבון ויש לו התפקיד הזה. הדקורייטור מקבל תפקיד אחד. |
| `@auth("google account")` | כל מבקר שנכנס לחשבון. המילים אומרות איך אנשים נכנסים לחשבון. |
| `@auth(Owner, "user and password")` | רק התפקיד הזה. המילים אומרות איך אנשים נכנסים לחשבון. |

- `role Owner "..."` מצהיר על תפקיד, פעם אחת, ברמה העליונה של קובץ. המשפט אומר מי זה. תפקיד שמציינים ואף אחד לא הצהיר עליו הוא שגיאה. גם `@auth("Owner")`, במירכאות, כשמוצהר תפקיד `Owner`, הוא שגיאה (`K033`): כמילים, הוא היה מכניס כל מבקר שנכנס לחשבון.
- המילים הן תיאור ככל תיאור: טקסט אחד, או שורות `human`, `intent` ו־`agent`. הן חלות על כל האתר, לא משנה איפה הן עומדות, והן יכולות לומר גם מי רשאי להיכנס, כמו `@auth("only me")`. כשלאף `@auth` אין מילים, הסוכן מחליט איך אנשים נכנסים לחשבון, והבדיקה נותנת את הרמז `K402`.
- כשהמילים לא אומרות מי יכול לפתוח לעצמו חשבון: אם משהו מבקש כניסה לחשבון בלי תפקיד, כל אחד יכול. אם כל `@auth` מציין תפקיד, אף אחד לא יכול לפתוח חשבון בעצמו.
- `@auth` עומד גם מעל בלוק `api` או מעל אחת מנקודות הקצה שלו, מעל טבלה או בסיס נתונים עם ממשק REST, מעל `function`, מעל `freedom-zone` שנמצא ברמה העליונה של קובץ או ישירות בתוך האתר או האפליקציה, ומעל `website` או האפליקציה שבמקומו. מעל `website` או אפליקציה הוא סוגר כל דף שאין לו `@auth` משלו: הקרוב יותר גובר.
- מה שדף סגור מריץ נסגר איתו: פונקציה שהוא מריץ, נקודת קצה שהוא מציג ואזור חופשי שהוא מציין בסוגריים מסולסלים, בלי `@auth` משלהם, מבקשים כניסה לחשבון גם הם, כשכל דף שמשתמש בהם מבקש. כשגם דף פתוח משתמש באחד מהם, או כשאף דף לא משתמש בו, הוא פתוח. טבלה, או נקודת קצה שנמצאת בממשק ה־REST, נסגרת רק על ידי `@auth` מעליה, מעל בלוק ה־`api` שלה או מעל בסיס הנתונים שלה. לאזור חופשי יכול להיות גם `@auth` משלו. ה־`@auth` שלו וזה של הדפים שמציינים אותו חלים יחד: המחמיר מביניהם קובע, ושני תפקידים שונים נדרשים שניהם. כשדף פתוח מציין אותו, קובע רק ה־`@auth` שלו.
- את הכניסה לחשבון בונים יחד עם האתר. השרת בודק בכל בקשה מי שואל: להסתיר דף או כפתור לא מגן על שום דבר. עוד על כך בדף [ששת השלבים של בנייה](stages.md).
- תפקיד נותן רק מי שמריץ את השרת. הרשמה אף פעם לא נותנת תפקיד. הדף `FRAME.md`, שעוסק בקוד שנוצר, אומר איך נותנים אותו, וסוף הבנייה מפנה אליו.
- מפתחות שהכניסה לחשבון צריכה, למשל של חשבון Google, נכנסים למשתני הסביבה, ואף פעם לא למקור. בסוף הבנייה מופיעים השמות שלהם, וכל עוד אחד מהם חסר, אף אחד לא נכנס.
- כניסה לחשבון צריכה צד שרת, למשל `@python`. בלעדיו הבדיקה נותנת אזהרה, `K400`.
- מי רשאי לפתוח דף כותבים פעם אחת. שתי שורות `@auth` מעל דף אחד הן שגיאה של הבדיקה, `K031`.
- לתפקיד כשלעצמו לא נבנה דבר. הוא נבדק ונסקר, ורשימת נקודות הכניסה והמפה מציגות אותו.

## הנתונים מהשרת: api ו־@restApi (`api`, `@restApi`, `@restApiOData`)

רכיב לא יכול להשתמש בטבלה או בשירות ישירות. נתונים של בסיס הנתונים מגיעים לדפדפן בשתי דרכים, ושתיהן עוברות דרך השרת: בלוק `api`, שנותן פריטים בשם, וממשק REST של טבלה, שמאפשר לדפדפן לקרוא ולכתוב את השורות שלה.

### בלוק `api`

בלוק `api` מצהיר על נקודות קצה. כל נקודת קצה היא פונקציה אחת שקוראת את בסיס הנתונים ומחזירה ערך. נקודת קצה רק קוראת, ועדיין היא לא מקבלת ערכים. בין הסוגריים לא כותבים כלום, או כותבים מילים שאומרות מה נקודת הקצה נותנת:

- `getTopScore()` בלי מילים. השם שלה הוא השורה האנושית שלה.
- `getAvgRating("The average rating")` עם מילים. המילים הן השורה האנושית שלה.
- `getWeeklyScore({ intent: "The highest score since last Sunday" })` יש לה שורות משלה. שורת `intent` שכותבים בעצמכם נשמרת, והסקירה לא כותבת אותה. בלי שורה כזאת הסקירה כותבת את שורת הכוונה. אפשר גם לכתוב שורות `agent`, החלטה אחת בכל שורה.

רכיב מבקש נקודת קצה כשכותבים את השם שלה בסוגריים מסולסלים, בתוך המילים של הרכיב עצמו, למשל `webpart("a strip with the highest score ever: {getTopScore}")`. בזמן שהתשובה בדרך, הרכיב מציג שהוא טוען, ואומר במילים מעטות כשהתשובה נכשלת. רק המילים של רכיב, של שורת `when` ושל שורת `on` יכולות לבקש. תיאור של צד השרת לא יכול (`K218`).

### ממשק REST של טבלה

`@restApi` מעל טבלה נותן לה ממשק REST ב־`/odata/<Table>`: רשימה של השורות, קריאה של שורה אחת, הוספה של שורה, שינוי של שורה ומחיקה של שורה. שורה אחת נמצאת ב־`/odata/<Table>(<id>)`. `@restApiOData` נותן את אותו דבר, ומוסיף את השאילתות `$filter`, `$orderby`, `$top`, `$skip`, `$select` ו־`$count`.

לכל שורה בטבלה כזאת יש מפתח בשם `id`, ולכן לטבלה אין עמודה בשם הזה (`K217`). רכיב שהמילים שלו מציינות את הטבלה בסוגריים מסולסלים, כמו `{Ratings}`, יכול להשתמש בממשק ה־REST שלה.

### מי יכול להגיע לנתונים

בלי `@auth`, כל מי שמגיע לשרת יכול לקרוא את מה שנקודות הקצה של בלוק `api` נותנות (`K404`), ויכול לקרוא, להוסיף, לשנות ולמחוק את השורות של טבלה שיש לה ממשק REST (`K403`). נקודת קצה שאין לה `@auth` משלה נסגרת בכל זאת במקרה אחד: כשרק דפים סגורים מציגים אותה, והיא לא בממשק ה־REST. `@auth` מעל בלוק `api` או מעל אחת מנקודות הקצה שלו, או מעל טבלה או בסיס נתונים עם ממשק REST, מבקש כניסה לחשבון, בדיוק כמו מעל דף. הפרטים נמצאים למעלה, תחת "מי רשאי לפתוח דף".

### הפעלה של אתר שנבנה

איך מפעילים אתר שנבנה תלוי בטכנולוגיה שלו. הדף `FRAME.md`, בתיקייה של הקוד שנוצר, מציין את הפקודות, וסוף הבנייה אומר איך רואים את האתר. פרויקט שנבנה עם 0.2 ויש לו שרת עדיין מתחיל עם `python app/api/kavana/server.py`.

### עדיין לא נבנה

- בלוק `api` או ממשק REST בתוך ספרייה. הם נמצאים בפרויקט עצמו (`K219`).
- שורות ב־`WebpartsCommon.DataTable`. הרכיב מציג את העמודות של הטבלה ונשאר ריק (`K405`). כדי להציג שורות, מתארים רכיב משלכם במילים.
- הפעלת סוכן משורת הפקודה. הסוכנים רצים בתוך `Claude Code`.

הדף [מה שנשאר פתוח](open.md) מפרט יותר.

## ספריות (`library`, `import`, `name`)

ספרייה היא מקור רגיל של Kavana שנמצא בתיקייה משלו, ויש בו שורת `library` אחת. פרויקט מייבא אותה בשורת `import` אחת, וכותב את מה שבא ממנה עם שם הספרייה ונקודה: `TeamOne.Cards(...)`.

</div>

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

<div dir="rtl">

כל הכללים נמצאים בדף [ספריות](libraries.md).

## אזור חופשי (`zone`)

אזור חופשי הוא למה שאין לו מילה ב־Kavana. אתם אומרים במילים שלכם מה צריך, והסוכן שבונה אותו יכול להשתמש בכל שפה ובכל כלי שהמילים מציינות.

</div>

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

<div dir="rtl">

- **המילים** כתובות בין מירכאות, בשורה אחת או בין מירכאות משולשות `"""`. הן נלקחות כמו שהן, כולל הסוגריים המסולסלים, והסקירה כותבת את שורת הכוונה שלהן, כמו בכל תיאור.
- **ברמה העליונה של קובץ, או ישירות בתוך האתר או האפליקציה,** אזור חופשי הוא יחידה בפני עצמה, ויש לו בונה משלו. תיאור אחר מציין אותו בסוגריים מסולסלים, כמו `{Adder}`. לא חייבים לציין אותו: הוא נבנה בכל מקרה. `@effort` ו־`@note` יכולים לעמוד מעליו, וגם `@auth`, שסוגר אותו. ה־`@auth` שלו וזה של הדפים שמציינים אותו חלים יחד: המחמיר מביניהם קובע, ושני תפקידים שונים נדרשים שניהם.
- **בתוך דף, רכיב או ה־layout,** גם אחרי `var x =`, הוא עומד במקום שבו יכול לעמוד `webpart("...")`. הוא נבנה כחלק מהדף, עם אותו חופש.
- **אפשר להשמיט את השם.** אז האזורים נקראים `Zone`, `Zone2` וכן הלאה, לפי הסדר במקור.
- **הבונה** עושה את מה שהמילים מבקשות, בשפה ובכלים שהן מציינות, גם כששום דבר אחר בפרויקט לא משתמש בהם. הקבצים שלו נמצאים בתיקייה משלהם. כשהתוכנה שבונה קוד כזה לא מותקנת במחשב שלכם, הקוד נכתב בכל זאת, ושום דבר לא מותקן.
- **רק השפה והכלים חופשיים.** אזור חופשי לא פותח כתובת, פורט, קובץ או תוכנה שהמילים שלו לא מבקשות. הוא לא נותן זכות לדלג על שאלה אליכם, להתקין תוכנה או לשנות הגדרות, והסקירה עוצרת מילים שמבקשות כל דבר חוץ מבניית המוצר שלכם.
- **בודקים אותו כמו את צד השרת.** הבונה שלו מקבל את כללי האבטחה, והסוכן שבודק את הקוד קורא אותו לפי ההגנות.
- **הוא נרשם.** כל אזור חופשי שנבנה מקבל שורה בקובץ `.kavana/missing.md`: המילים שלו, ובמה הוא נבנה. שום דבר לא שולח את הקובץ.
- **בקובץ בעברית** כותבים `אזור_חופשי`.

## ערכים וטיפוסים (`value`, `args`, `arg`, `params`, `param`, `type`)

ערך הוא אחד מאלה:

| ערך | דוגמה |
|---|---|
| טקסט | `"Fresh bread"` |
| מספר | `12`, `1.5` |
| צבע | `#2F5D50` |
| כן או לא | `true`, `false` |
| שם של דבר שהוצהר | `Home`, `Leads`, `received`, `TeamOne.breads` |
| רשימה | `[Home, Contact]` |
| אובייקט: שמות עם ערכים | `{ icon: "🏠", title: "Private homes" }` |
| תיאור במקום ערך, בצורה המלאה שלו | `body: { human: "short summary of the lead" }` |

`"text"` רגיל, במקום שבו מצפים לערך, הוא הטקסט עצמו, ולא תיאור. כדי לבקש מסוכן טקסט, מספר או תמונה, כותבים את הצורה המלאה עם שורת `human`, כמו בשורה האחרונה של הטבלה. תמונה אפשר לתאר בכל מקום שמחכה לתמונה, וטקסט או מספר רק בשורה שרצה כשהאתר פועל. הדף [תיאורים](descriptions.md) מונה את השורות האלה.

טיפוס הוא שם, עם `[]` אחריו לרשימה ועם `?` לערך שאפשר להשמיט: `text`, `text?`, `image[]`, `Lead`, `WebpartsCommon.Card[]`. הטיפוסים מפורטים בדף [טיפוסים, דקורייטורים וערכת העיצוב](types.md).

## יחידות, סעיפים וכתובות

הכלי מחלק פרויקט ליחידות, וכל יחידה לסעיפים. יחידה היא מה שסוכן אחד בונה. סעיף הוא שורה אחת או חלק קטן אחד של יחידה, שיש לו קטע קוד משלו.

כתובת היא יחידה, לוכסן וסעיף: `webpart:Banana/on:pressUp`. בכתובות משתמשים הזמנת העבודה, ההסברים, הממצאים של הסקירה (Review) והתגיות שבתוך הקוד שנוצר כדי להצביע על מקום. השם של מקום מורכב מהמילים של השפה: יחידה נקראת על שם המילה שמצהירה עליה, וסעיף על שם המילה שפותחת את השורה שלו.

| יחידה | הסעיפים שלה |
|---|---|
| `site` | `stack`, `form` (רק באפליקציה, או באתר שיש לו מילים), `theme`, `layout`, `routes`, וסעיף אחד לכל רכיב מוכן שהפרויקט משתמש בו: `WebpartsCommon.Hero`, `WebpartsCommon.Navbar`, ... |
| `page:Home` | `route`, `composition`, `webpart:1`, `webpart:2`, ... |
| `webpart:Banana` | `signature`, `composition`, `webpart:1`, `on:pressUp`, `on:pressLeft+pressRight` |
| `webpart:Arrows` | `signature`, `composition`, `webpart:1`, `when:controls.pressUp`, `when:controls.pressDown` |
| `interface:I_ArrowControl` | `about`, `signal:pressUp`, ... |
| `data:Lead` | `field:name`, ... |
| `database:StudioData` | `engine`, `tables` |
| `table:Leads` | `about`, `column:name`, ... |
| `service:Email` | `about`, `setting:apiKey`, `send/signature`, `send/body` |
| `function:saveTheLead` | `signature`, ו־`line:1`, `line:2`, ... או `body` |
| `var:services` | `value` |
| `role:Owner` | `about` |
| `zone:Adder` | `about` |
| `webpart:TeamOne.Cards`, `data:TeamOne.Product`, ... | אותם סעיפים כמו של יחידה מאותו סוג בפרויקט |

- `webpart:1` הוא ה־`webpart("...")` הראשון ביחידה שלו, לפי סדר הכתיבה, ו־`line:2` היא השורה השנייה של הפונקציה שלה. `freedom-zone` שבתוך דף נספר כמו רכיב ממילים.
- שורת `when` נקראת על שם מה שהיא קוראת לו אחרי `=>`: `when "..." => controls.pressUp(duration)` הוא `when:controls.pressUp`. לכן עריכה של המילים של שורת `when` היא עריכה של אותו סעיף. כמה קריאות בתוך `{ }` מחוברות לפי סדר הכתיבה: `when:controls.pressUp+notify`. שורת `when` שיש בה רק מילים אחרי `=>` היא `when:words`, ושורה שנייה באותו שם ביחידה אחת מקבלת `#2`.
- פרויקט מקבל יחידה לכל דבר של ספרייה שהוא משתמש בו, ולשום דבר אחר של אותה ספרייה.
- `kavana units` מציג את כל היחידות של פרויקט עם הסעיפים שלהן, ו־`kavana explain <file>:<line>` נותן את הכתובת של שורה.

## מה הכלי בודק, ומה הוא לא יכול לבדוק

הכלי בודק את כל מה שמוצהר: שמות, טיפוסים, ערכים שחובה לתת, שלכל אות יש שורה משלו, שמה שנמסר לערך שהטיפוס שלו הוא ממשק מממש את הממשק הזה, שפונקציה חוזרת מקבלת את הצורה של הטופס שלה, שכל עמודה מקבלת ערך, שבשירותים ובטבלאות משתמשים רק מתוך פונקציות, שתפקיד שדף מציין הוצהר, ושספרייה מיובאת נמצאת בתיקייה שלה ומצהירה על הגרסה שהתבקשה. כל הודעה של הבדיקה נמצאת בדף [ההודעות](messages.md).

הכלי לא יכול לבדוק משמעות. האם אפשר לבנות תיאור, האם הנתונים שהוא מניח קיימים, האם שני תיאורים סותרים זה את זה: זאת העבודה של הסקירה, שלב 2 של בנייה. האם הקוד של תיאור עושה את מה ששלוש השורות שלו אומרות: זאת העבודה של הסוכן שבודק את הקוד, בשלב 5 (אימות, Verify). הוא קורא בקוד גם את מה שהמקור קובע במדויק, כמו הכתובת של דף או צבע של ערכת העיצוב, ואת ההגנות: את אלה הכלי לא מוכיח. הדף [ששת השלבים של בנייה](stages.md) מסביר את שניהם.

</div>
