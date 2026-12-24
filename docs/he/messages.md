<div dir="rtl">

# ההודעות

הדף הזה מפרט את כל ההודעות של הבדיקה, לפי המספר שלהן. הבדיקה היא שלב 1 של בנייה, ואפשר להריץ אותה לבדה בכל רגע עם `kavana check`.

הרשימה נוצרת מהכלי עצמו, ולכן נמצאות בה בדיוק ההודעות שהכלי יכול להדפיס.

## איך הודעה נראית

</div>

```text
banana.kav:12:29  error K201  Banana implements I_ArrowControl but has no line for: pressRight.
6 units · 1 errors · 0 warnings · 0 waiting for review
```

<div dir="rtl">

הודעה מציינת את הקובץ, את השורה ואת העמודה. אחריהם באים הסוג שלה, המספר שלה, ומה לא בסדר. הודעות רבות אומרות גם מה לכתוב במקום זה.

השורה האחרונה סופרת: את היחידות של הפרויקט, את השגיאות, את האזהרות, ואת התיאורים שמחכים לסקירה. כשתיאור מסומן `unclear`, השורה סופרת גם אותו.

## סוגי ההודעות

| הסוג | האם הוא עוצר בנייה | מה המשמעות שלו |
|---|---|---|
| `error` | כן | שגיאה: משהו שאי אפשר לבנות כפי שהוא כתוב. מתקנים אותו במקור. |
| `warning` | לא | אזהרה: משהו שעובד, ושהמשתמש היה רוצה לדעת עליו. |
| `info` | לא | מידע: תיאור שמחכה לסקירה, או תיאור שהסקירה תקצר את שורות הסוכן שלו. זה רגיל לפני הסקירה, שלב 2. |
| `unclear` | בשלב 2 | לא ברור: תיאור שהסקירה, או אדם, סימנו כתיאור שאי אפשר לבנות. המשתמש כותב את שורת האדם מחדש. |
| `hint` | לא | רמז: הערה קטנה, למשל דבר שמוצהר ואף פעם לא משתמשים בו. מציגים אותו ב־IDE, וגם עם `kavana check --all`. |

## המספרים

המספר של הודעה אומר במה היא עוסקת:

| המספרים | במה הם עוסקים |
|---|---|
| `K001` עד `K003` | קריאה של קובץ: המילים והסימנים שלו, סימנים של התנגשות מיזוג, הקידוד. |
| `K010` עד `K063` | המבנה של פרויקט: האתר, שמות, דקורייטורים, ערכת העיצוב, הדפים, ה־layout (מה שעוטף כל דף), השורות של רכיב. |
| `K070` עד `K079` | ספריות ושורות `import`. |
| `K100` עד `K123` | רכיבים והערכים שלהם, שמות, טיפוסים וצורות נתונים. |
| `K130` עד `K138` | הכללים של עמודה. |
| `K200` עד `K213` | ממשקים ואותות, פונקציות, שירותים וטבלאות, והגבול בין צד הדפדפן לצד השרת. |
| `K300` עד `K340` | תיאורים והשורות שלהם, וסודות. |
| `K400` עד `K405` | מה שהאתר צריך, ומה שכדאי לדעת עליו: צד שרת, מנוע לבסיס נתונים, איך אנשים נכנסים לחשבון, מה פתוח לכולם, טבלה שעדיין לא מציגה שורות. |
| `K500` | משהו שמוצהר ואף פעם לא משתמשים בו. |

## ארבע הודעות שכדאי להכיר

- **`K002`: סימנים של התנגשות מיזוג.** קובץ Kavana או קובץ החלטות מחזיק שתי גרסאות של אותן שורות, ואף אחד עוד לא בחר. כל עוד זה המצב, הבדיקה לא מדווחת על שום שגיאה אחרת. המשתמש בוחר בין שתי הגרסאות, ואף אחד אחר לא.
- **`K003`: קובץ שלא שמור כ־UTF-8.** ההודעה מציינת את הקובץ. הכלי לא כותב דבר לתוך קובץ כזה. שומרים אותו כ־UTF-8 ומריצים את הבדיקה שוב.
- **`K310`: תיאור שסומן `unclear`.** זו אינה שגיאה של שלב 1. הבנייה נעצרת בשלב 2 ושואלת את המשתמש.
- **`K402`: איך אנשים נכנסים לחשבון.** כשמשהו מבקש כניסה לחשבון ואף `@auth` לא אומר במילים איך אנשים נכנסים, הסוכן מחליט, והבדיקה אומרת זאת ברמז אחד. כדי לבחור, כותבים מילים, למשל `@auth("google account")` או `@auth("user and password")`. רמז שני מופיע על עמוד שה-`@auth` שלו כולל מילים בלי תפקיד, תחת אתר שמבקש תפקיד: ה-`@auth` הקרוב יותר קובע, ולכן כל מי שנכנס לחשבון יכול לפתוח את העמוד, ו-`@auth(Owner, "...")` שומר על התפקיד. אזהרה מופיעה גם כשהדפים של אזור חופשי, של נקודת קצה (`api`) או של פונקציה מבקשים תפקיד שה-`@auth` שלהם עצמם לא מבקש: באזור החופשי גובר המחמיר מביניהם, ונקודת קצה ופונקציה נשארות עם ה-`@auth` שלהן. בפרויקט שמתאר קוד קיים, `K402` היא אזהרה על כל דבר שמבקש כניסה לחשבון: את הכניסה הזאת Kavana לא בנתה ולא בדקה.

## כל ההודעות

הרשימה אומרת במה כל הודעה עוסקת. ההודעה עצמה אומרת יותר: היא מציינת את הדבר, ולעיתים קרובות גם מה לכתוב במקום זה.

</div>

<!-- generated: messages (by ide-src/build-docs.mjs, from the tool: do not edit by hand) -->
| Code | Kind | What it is about |
|---|---|---|
| `K001` | error | The file cannot be read as Kavana: a word or a sign is missing, or one stands where it does not belong. The message says what was expected. |
| `K002` | error | A Kavana file or a decisions file holds the marks of a merge conflict that is not finished. While it stands, no other error is reported. |
| `K003` | error | A file is not UTF-8 text. The tool reads and writes UTF-8 only. |
| `K010` | warning | The project has no website or app yet. |
| `K011` | error | A second website or app is declared. A project has exactly one. |
| `K012` | warning | The website or app has no pages yet. |
| `K020` | error | A name is declared twice, or it is already the name of a library that is imported, or one library has two import lines. |
| `K021` | error | The name `WebpartsCommon` is taken. It is the library of the ready-made webparts, and it is part of the tool. |
| `K022` | error | Two names differ only in upper and lower case letters. In the code they would become one name, one file or one folder. |
| `K023` | error | The name of an interface does not start with `I_`, or no name comes after the `I_`. An interface is named as in `I_ArrowControl`. |
| `K024` | error | A name that starts with `I_` is given to something that is not an interface. Such names are kept for interfaces. |
| `K030` | warning | A decorator that the tool does not know. It is passed to the agent as it is. |
| `K031` | error, warning | Two decorators set the same thing: two technologies for one side of the site (a warning: the first one fills the side, and all are passed on), or two `@auth` lines above one thing (an error). |
| `K032` | warning | A decorator stands above something that it says nothing about, or `@auth` stands where it has nothing to close. |
| `K033` | error | `@auth` names something that is not a declared role, or a declared role in quotes. |
| `K040` | warning | A key that the theme does not have. |
| `K041` | error | A key of the theme got a value of the wrong type, such as a word where a color belongs. |
| `K050` | error, warning | Two pages share one address (an error), or an address does not start with "/" (a warning). |
| `K052` | error | The word `body` stands outside `layout { }`. |
| `K053` | warning | The layout has no `body`, so the pages have nowhere to appear. |
| `K060` | error | A webpart builds nothing yet, or it has more than one line and does not end with `return`. |
| `K061` | error | A line of a webpart builds a webpart that nothing holds: it has no name, and it is not what the webpart hands back. |
| `K062` | hint | A line comes after `return`, so it is never reached. |
| `K063` | error | A `return` stands where it does not belong, or a webpart has two. |
| `K070` | error | A folder holds two library lines. A folder is one library. |
| `K071` | error | A version is not written as numbers with dots between them. |
| `K072` | error | The folder of an import line was not found, or it holds no Kavana files, or the line names no folder. |
| `K073` | error | The folder of an import line holds no library line, or its library line cannot be read. |
| `K074` | error | An import line calls the library by another name than the library declares. |
| `K075` | error | An import line asks for a version that the folder does not hold. |
| `K076` | error | An import line names an address. A library is imported from a folder only. |
| `K077` | warning | An import line names a full path, or a folder on another computer. It works only where that path exists or that computer can be reached. |
| `K078` | error | Two folders hold a library of the same name. A project can use only one of them. |
| `K079` | error | An import line closes a circle of libraries, or a library or a project imports itself. |
| `K100` | error | A webpart that is not declared anywhere. |
| `K101` | error | A value, a field or a column is named that the thing does not have. |
| `K102` | error | A required value is missing. A description in words that is missing is reported here too. |
| `K103` | error | A value is of another type than the place takes. |
| `K104` | error, warning | More values are given than the thing takes (an error), or a decorator that takes no values got some (a warning). |
| `K105` | error | The same value, field or key is given twice. |
| `K106` | error | A webpart that takes no children has `{ }` with webparts inside. |
| `K107` | error | A ready-made webpart is written without `WebpartsCommon.` in front. |
| `K108` | error | The name of a library is used wrongly: the library is not imported, or it has no such thing, or a library writes its own name in front of its own things. |
| `K110` | error | A name that is not known in this place. |
| `K120` | error | A type that is not known, or one that cannot be used in this place. |
| `K121` | error | A data shape is asked for a field that it does not have. |
| `K122` | error | A value of a data shape leaves out fields that the shape requires. |
| `K123` | error | A ready-made data shape is written without `WebpartsCommon.` in front. |
| `K130` | error | A rule above a column does not fit the type of the column. |
| `K131` | error | A rule has a value that cannot be used: a pattern that is not a pattern, that browser and server read differently, or is too long, too deep or can be slow; a count that is not a whole number; a minimum above the maximum. |
| `K132` | error | The same rule is written twice above one column. |
| `K133` | error | A rule of a column is written above something else. |
| `K134` | error | A value that the source writes in an add line does not meet a rule of its column. |
| `K135` | warning | A column has a pattern that can repeat without a limit, and no largest length. |
| `K136` | error | A field of a form is written to two columns whose rules no value can meet together. |
| `K137` | error | A value of a form is written to a column with rules by a road on which the form cannot hold them. |
| `K138` | error | A decorator that Kavana no longer has: what it asked for is now always done. |
| `K200` | error | An interface that is not declared anywhere. |
| `K201` | error | A webpart implements an interface and has no `on` line for one of its signals. |
| `K202` | error | An `on` line names a signal that no interface of the webpart has. |
| `K203` | error | An `on` line stands outside a webpart, or in a webpart that implements no interface. |
| `K204` | error | Two `on` lines of one webpart answer the same signal, or the same signals together. |
| `K205` | error | An `on` line takes another number of values than the signal carries. A line for two signals together takes none. |
| `K210` | error | A function, a service or a table that is not declared anywhere. |
| `K211` | error | A service has no such function, a table has no such operation, or a webpart is asked for signals that it does not have. |
| `K212` | warning | A webpart takes a value of an interface and never sends it a signal. |
| `K213` | error | The browser side and the server side are mixed: a function calls something of the browser, or a page or a webpart uses a table or a service directly. |
| `K214` | error | A REST word, @restApi or @restApiOData, stands above a table, a database, an api, or one entry of an api, and nowhere else. |
| `K215` | error | An api entry takes no values yet. Leave the parentheses empty, or write in them, in words, what the entry gives. |
| `K216` | error | The name of an api entry is already taken by another declaration. |
| `K217` | error | A table with a REST API gives every row a key named id, so it cannot have a column of that name. Rename the column. |
| `K218` | error | An api entry is named in braces inside a description that cannot ask for it: a description of the server side, or one that is not the words of a webpart, of a when or of an on. It gives data to the browser. |
| `K219` | error | An api and a REST API stand in the project itself. In a library they are not built yet. |
| `K300` | warning | A name between `{ }` inside a description matches nothing that the place can see. |
| `K301` | warning | Something is empty: a description with no words, a form that nothing happens after, or a function that does nothing yet. |
| `K310` | unclear | The review could not read an intent from a human line. The line `unclear:` says why. A build stops here until the human line is written anew. |
| `K311` | info | A description has no intent line yet, or a text column has no pattern yet. The review writes it in stage 2. |
| `K320` | error | A description has no human line. |
| `K321` | error | A description has both an intent line and an `unclear` line. |
| `K322` | info | A description has more agent lines than the limit. The review joins lines or drops one. |
| `K323` | info | An agent line is longer than the limit. The review shortens it. |
| `K324` | error | The decisions file of a description has a name that is not allowed, or the file is not there. |
| `K325` | error | A description keeps its decisions both in agent lines and in a decisions file. |
| `K330` | warning | A description is not written in English. |
| `K340` | error | A setting of the type `secret` has a value in the source. A secret comes from the environment when the site runs. |
| `K400` | warning | Something needs a server, and the website has no decorator for the server side. |
| `K401` | warning | A database has no decorator that says which engine keeps it. |
| `K402` | hint, warning | A hint: no `@auth` says how people sign in, so the agent decides. A warning: the pages of a freedom-zone, api entry or function ask for a role that its own `@auth` does not, or, in existing code, Kavana did not build or check the sign-in. |
| `K403` | warning | A table has a REST API and no @auth: anyone who reaches the server can read, add, change and delete its rows. Put @auth above it to ask for sign-in. |
| `K404` | warning | Api entries have no @auth, and no page closes them: anyone who reaches the server can read what they give. Put @auth above it to ask for sign-in. |
| `K405` | warning | WebpartsCommon.DataTable gets no rows yet: it will show the columns of the table and stay empty. To show rows, describe a webpart of your own in words. |
| `K500` | hint | Something is declared and never used. |
<!-- end generated -->
