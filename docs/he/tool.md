<div dir="rtl">

# הכלי

הכלי הוא הפקודה `kavana`. הוא עושה את כל מה שבבנייה לא צריך מודל: בודק את קובצי Kavana, מכין את הסקירה, מוצא מה השתנה, כותב את התדריכים, כותב את ההחלטות של הבונים לתוך המקור, משווה את הקוד שנוצר למקור, ורושם מה נבנה.

הכלי אף פעם לא קורא למודל, לא מריץ שום תוכנה אחרת, ולא פותח שום חיבור משלו. הוא קורא קבצים וכותב קבצים. כשהוא מקבל את אותם קבצים, הוא נותן תמיד את אותה תשובה.

## איך מריצים אותו

הכלי הוא קובץ אחד בלי תלויות: `claude-plugin/tool/kavana.mjs`. הוא צריך את Node.js.

</div>

```text
node claude-plugin/tool/kavana.mjs <command> [--dir <project folder>]
```

<div dir="rtl">

בדפים האלה הפקודה נכתבת `kavana <command>`. בלי `--dir`, הפרויקט הוא התיקייה שבה מריצים את הפקודה.

בבנייה עם התוסף ל־Claude Code אף אחד לא מקליד את הפקודות האלה: הסוכן הראשי מריץ אותן. הן נועדו גם כדי להסתכל על פרויקט ביד, ואת כל אחת מהן אפשר להריץ בכל רגע.

## הפקודות

הרשימה אומרת לאיזה שלב של בנייה שייכת כל פקודה. בבנייה יש שישה שלבים: שלב 1 הוא בדיקה (Check), שלב 2 הוא סקירה (Review), שלב 3 הוא תדריך (Brief), שלב 4 הוא בנייה (Build), שלב 5 הוא אימות (Verify) ושלב 6 הוא רישום (Record). הדף [ששת השלבים של בנייה](stages.md) מסביר אותם.

</div>

<!-- generated: commands (by ide-src/build-docs.mjs, from the tool: do not edit by hand) -->
| Command | What it does |
|---|---|
| `kavana init [--existing]` | A new project: its settings (kavana.json), the folder of the Kavana files, the .gitignore, and .claude/settings.json (it turns CLAUDE_CODE_EFFORT_LEVEL off for the project). --existing: for code that is there already, which Kavana describes |
| `kavana look` | What this folder is, and for existing code how large it is and how it can be mapped. It writes nothing |
| `kavana only <path>… \| --all` | Existing code: map these folders and files first; --all: all of it |
| `kavana next [--ok \| --failed \| --not-run "<what, and why>" \| --retry \| --go-on]` | The whole build, one step at a time: does what needs no agent, and prints the one step that does. --critical "<package and version: the problem; the first version without it>": the answer to the build of the technology when a package of the project has a known critical security problem. --code or --source: existing code, the side that is right, when a STOP asks for it. --go-on: existing code, a session was cut off while agents worked, so the agents that never answered are not counted. --build none: existing code, follow the code and build nothing of what is planned. --build UNIT,UNIT: existing code, build only these planned parts and what they need. In a code base split into areas, --build goes with --area, and a plain next does not build what is planned |
| `kavana agents` | Who does the work of each kind of agent: an agent of the plugin, a Claude agent with its own model and effort, or a command line |
| `kavana agents approve` | Approve the command lines of this project on this computer. Run it only after the user said yes to exactly those lines |
| `kavana commands` | The checks of a project of existing code, "commands" in kavana.json, and whether this computer approved them |
| `kavana commands approve <code>` | Approve exactly the list that was shown, for this folder on this computer. Run it only after the user said yes to it |
| `kavana missing ["<what>" "<instead>"]` | What Kavana had no way for in this project, and what was done instead: a line each in .kavana/missing.md, masked and never twice. Without words it prints the file. Nothing sends it |
| `kavana check [--json] [--all]` | Stage 1: parse and check every .kav file |
| `kavana review request [--all]` | Stage 2: print the review request for the agent. After the first review it is about what changed; --all asks for all of it |
| `kavana review apply <answer.json \| ->` | Stage 2: write the agent's lines into the source, save the review. --all: the answer is about the whole project |
| `kavana review status` | Stage 2: what still stands between the source and a build |
| `kavana review reply <id> "<answer>"` | Stage 2: save the human's answer to a finding |
| `kavana brief [unit] [--write]` | Stage 3: the brief of one unit, or of all of them |
| `kavana plan [--json]` | Stage 3: what the source asks for and the mapping says was not built yet, as a work order. Existing code: what is planned in the Kavana files and not in the code yet, and what is in it |
| `kavana decide <address> "<text>"` | Stage 4: write a builder's decision into an agent line of its own, in a description |
| `kavana decide <address> --set "<line>"…` | The agent lines of that description, given anew: one to three lines |
| `kavana places <answer.json>…` | Existing code: turn the ranges that the mappers answered into places in the code, keep them in .kavana/places.json, and check them |
| `kavana verify [--json \| --sheets]` | Stage 5: every clause has code, every mark names a clause, no file is left unclaimed, and a change stayed inside the clauses of its work order. --sheets: existing code whose mapping passes, write the check sheets of every place |
| `kavana record [--force \| --accept-touched]` | Stage 6: write the mapping next to the code, and the local record of this machine. --accept-touched: see verify |
| `kavana map [--json]` | What talks to what, and the loose ends |
| `kavana entry` | Everything that can come in from outside |
| `kavana explain <file>:<line> [--question]` | What the tool knows about a place; --question prints the question for the agent |
| `kavana note <address> "<text>"` | Save an explanation, dated today, tied to the place as it is written now |
| `kavana notes` | All notes, and whether each is still up to date |
| `kavana units` | All units, their effort level and their clauses |
| `kavana ide` | Two pages of the IDE in .kavana/ide/ (of an area: .kavana/areas/<name>/ide/), the project before and after its review, and the line that serves them |
| `kavana hebrew [apply [file] \| ide]` | A project written in Hebrew: what waits for its English; apply writes it; ide: the Hebrew IDE with the project |
<!-- end generated -->

<div dir="rtl">

`kavana help` מדפיסה את אותה רשימה, ו־`kavana help --json` נותנת אותה כנתונים.

**סוכן שרץ בשורת פקודה עוד לא עובד.** ב־`kavana.json` אפשר לציין שורת פקודה לסוג של סוכן. אז `kavana next` עוצר: קודם כדי לקבל אישור, ש־`kavana agents approve` כותבת מחוץ לפרויקט, בקובץ `~/.kavana/approved.json` (או בתיקייה שהמשתנה `KAVANA_HOME` מציין), ואחרי האישור משום שהרצה של שורת פקודה עוד לא נבנתה.

## פרויקט חדש: `kavana init`

`kavana init` הופכת תיקייה לפרויקט Kavana. היא כותבת את ההגדרות (`kavana.json`), יוצרת את התיקייה `src/` בשביל קובצי Kavana, וכותבת בלוק של שורות לתוך `.gitignore`. היא כותבת גם את הקובץ `.claude/settings.json`, קובץ הגדרות של Claude Code שמבטל בפרויקט את המשתנה `CLAUDE_CODE_EFFORT_LEVEL`: עוד על כך בדף [הפרויקט](project.md). היא לא דורסת שום דבר שכבר נמצא שם. הדף [הפרויקט](project.md) מסביר כל אחד מהקבצים האלה.

## בנייה שלמה: `kavana next`

`kavana next` מריצה בנייה צעד אחד בכל פעם. בכל פעם שמריצים אותה, היא עושה את כל מה שלא צריך מודל, ואז מדפיסה את הצעד האחד שצריך מישהו אחר: סוכן שצריך להפעיל, או פקודה שצריך להריץ. השורה הראשונה של מה שהיא מדפיסה אומרת איזה סוג של צעד זה: `STEP` (צעד), `STOP` (עצירה) או `DONE` (סיום).

| הצורה | המשמעות |
|---|---|
| `kavana next` | להמשיך בבנייה, עד הצעד הבא. |
| `kavana next --ok` | הצעד שהודפס עבר. |
| `kavana next --failed` | הצעד שהודפס לא עבר. מה שהוא אמר נמצא בקובץ `.kavana/failed.txt`. |
| `kavana next --not-run "<what, and why>"` | תוכנה שפקודה של הטכנולוגיה צריכה לא נמצאת במחשב הזה. הבנייה נמשכת, וסופה אומר מה לא רץ. |
| `kavana next --critical "<package and version: the problem; the first version without it>"` | לחבילה של הפרויקט יש בעיית אבטחה קריטית ידועה. בפעם הראשונה הבונה של השלד מעלה את הגרסה שלה. אחרי זה הבנייה נמשכת, וסופה אומר מה נשאר. |
| `kavana next --retry` | לשלוח שוב לבונה שלה יחידה שעצרה את הבנייה, או לנסות את הסקירה שוב. אחרי עצירה שמסתיימת ב־`THREE TIMES` או ב־`TWICE` הסוכן שלכם מריץ אותה פעם אחת בלי לשאול. |
| `kavana next --go-on` | קוד קיים: סשן נקטע בזמן שסוכנים עבדו. להמשיך, בלי לספור את הסוכנים שלא ענו. |
| `kavana next --area <name>` | קוד גדול: לעבוד על האזור הזה. עם `--retry`, להחזיר אזור שהושם בצד. |
| `kavana next --build none` | קוד קיים: לעדכן את קובצי Kavana לפי הקוד, ולא לבנות שום דבר ממה שבתכנון. התכנון מחכה. בקוד שמחולק לאזורים, `--build` צריך גם `--area <name>`, ו־`kavana next` לבדה לא בונה את התכנון. |

הרצה של `kavana next` פעמיים ברצף מדפיסה את אותו צעד ולא משנה דבר. `--ok` ו־`--failed` מתקבלות רק כתשובה לצעד שביקש אותן, ורק כל עוד הקוד הוא כפי שהיה כשהצעד הודפס.

כשמשתנה הסביבה `CLAUDE_CODE_EFFORT_LEVEL` מוגדר, כל צעד שמפעיל סוכנים נושא שורה אחת נוספת, שמתחילה ב־`FOR THE USER:`. היא אומרת מה הרמה, ושכל סוכן של הבנייה רץ בה ולא ברמה שכתובה בדף שלו. שום דבר לא נעצר.

הדף [ששת השלבים של בנייה](stages.md) מפרט כל צעד וכל עצירה.

## כשמשהו חסר ב־Kavana: `kavana missing`

מה שאין ל־Kavana דרך לעשות, הסוכן שלכם מוסיף בפרויקט שלכם, וממשיך. `kavana missing "<what was missing>" "<what was done instead>"` כותבת על כך שורה אחת בקובץ `.kavana/missing.md`, ו־`kavana missing` לבדה מדפיסה את הנתיב ואת הקובץ. גם הכלי כותב בקובץ, למשל דקורייטורים שהוא לא מכיר, מה שלמיפוי לא היו מילים בשבילו, הערות של בונים, אזור שהושם בצד, וכל אזור חופשי שנבנה. כל שורה קצרה, מה שנראה כמו סוד מוסתר, וכל דבר נרשם פעם אחת. שום דבר לא שולח את הקובץ. רוצים לעזור? שלחו אותו ליוצרים: [ה־issues של הרפוזיטורי](https://github.com/bresleveloper/Kavana/issues).

## שלב 1 (בדיקה): `kavana check`

`kavana check` קוראת את כל קובצי Kavana של הפרויקט, ואת הקבצים של הספריות שהפרויקט מייבא, ובודקת את כל מה שמוצהר. כל שורה ממה שהיא מדפיסה היא הודעה אחת:

</div>

```text
banana.kav:12:29  error K201  Banana implements I_ArrowControl but has no line for: pressRight.
6 units · 1 errors · 0 warnings · 0 waiting for review
```

<div dir="rtl">

- הודעה מציינת את הקובץ, את השורה ואת העמודה, ואחריהם את הסוג שלה, את המספר שלה, ומה לא בסדר. הדף [ההודעות](messages.md) מפרט את כל המספרים.
- השורה האחרונה סופרת: את היחידות, את השגיאות, את האזהרות, ואת התיאורים שמחכים לסקירה.
- הפקודה מסתיימת בכישלון כשיש שגיאה, ובהצלחה בכל מקרה אחר.
- `--json` נותנת את ההודעות כנתונים. `--all` מדפיסה גם את הרמזים.

## שלב 2 (סקירה): `kavana review ...`

| הפקודה | למה היא משמשת |
|---|---|
| `kavana review request` | מדפיסה את מה שהסוכן הסוקר קורא: ההוראות, כל תיאור שמחכה, הממצאים הקודמים, והמקור כולו. אחרי הסקירה הראשונה היא שואלת רק על מה שהשתנה. `--all` שואלת שוב על כל הפרויקט. |
| `kavana review apply <answer.json>` | מקבלת את התשובה של הסוכן הסוקר. היא כותבת את שורות הכוונה ואת שורות הסוכן לתוך המקור, מתייקת את הממצאים, ושומרת את הסקירה. עם `-` במקום הקובץ, התשובה נקראת מהקלט הסטנדרטי. עם `--all`, התשובה עוסקת בכל הפרויקט. |
| `kavana review status` | מדפיסה מה עדיין עומד בין המקור לבין בנייה: שגיאות, תיאור שמחכה, ממצא חוסם, או שום דבר. |
| `kavana review reply <id> "<answer>"` | שומרת את התשובה של המשתמש לממצא אחד. הבקשה הבאה מעבירה אותה לסוכן הסוקר. |

## שלב 3 (תדריך): `kavana plan` ו־`kavana brief`

`kavana plan` משווה את המקור למה שנבנה, ומדפיסה הזמנת עבודה (work order): אילו יחידות חדשות, אילו השתנו ובאילו סעיפים, אילו הוסרו, ואילו נשארו כמו שהיו.

</div>

```text
# WORK ORDER
Plan: 0 changed · 6 added · 0 removed · 0 to re-check · 0 untouched

## ADD site    [effort 3 of 5: Sonnet, high]
Build from its brief.

## ADD page:Home    [effort 1 of 5: Haiku, low]
Build from its brief.
```

<div dir="rtl">

בקוד קיים, `kavana plan` מפרטת מה כתוב בקובצי Kavana והקוד עוד לא עושה, מה כבר בקוד, ואילו קבצים השתנו מאז המיפוי. היא לא מפעילה שום סוכן ולא כותבת דבר.

`kavana brief <unit>` מדפיסה את התדריך של יחידה אחת: כל מה שהבונה שלה מקבל. `kavana brief` לבדה מדפיסה את כולם. עם `--write`, התדריכים נכתבים כקבצים לתוך `.kavana/briefs/`, ולא מודפסים.

## שלב 4 (בנייה): `kavana decide`

`kavana decide <address> "<text>"` כותבת החלטה אחת לשורת סוכן של התיאור שבכתובת הזאת. עם `--set`, היא נותנת מחדש את כל שורות הסוכן של אותו תיאור, מאחת עד שלוש.

בבנייה, הכלי עושה את זה בעצמו. `kavana decide` היא גם הדרך שבה החלטה שהמשתמש קיבל מהסקירה נכנסת למקור.

## שלב 5 (אימות): `kavana verify`

`kavana verify` קוראת את הסימנים בקוד שנוצר ומשווה אותם למקור, בלי מודל. היא מדווחת על סעיף שאין לו קוד, על קוד שמציין יחידה או סעיף שאינם במקור, על סימן שלא נסגר, על קובץ שאף תיאור לא טוען לו, ועל קוד ששונה אף שהזמנת העבודה לא ציינה אותו. `--json` נותנת את אותו הדבר כנתונים. את מה שהמקור קובע במדויק, ואת ההגנות, היא לא מוכיחה: הסוכן שבודק את הקוד קורא אותם.

בפרויקט שנבנה עם 0.2 ושיש בקוד שנוצר שלו `rules.json` או `entry.json`, הכלי ממשיך לכתוב אותם מהמקור, ו־`kavana next` כותבת אותם מחדש כשהם שונים.

## שלב 6 (רישום): `kavana record`

`kavana record` כותבת את המיפוי ליד הקוד, ואת הרישום המקומי של המחשב הזה. היא מסרבת כל עוד המקור לא עובר את שלב 1 או את שלב 2, וכל עוד `kavana verify` מדווחת על בעיה. היא מסרבת גם כשהקוד של יחידה לא נמצא בתיקייה של הקוד שנוצר, ואומרת איזו יחידה, גם עם `--force`: רישום אומר מה נבנה.

- `--accept-touched` רושמת בנייה אף שנגעו בקוד שהזמנת העבודה לא מציינת, אחרי שמישהו הסתכל עליו.
- `--force` רושמת אף ששלב לא עובר. היא קיימת בשביל תיקון של פרויקט ביד. בנייה עם `kavana next` אף פעם לא משתמשת בה.

## להסתכל על פרויקט

הפקודות האלה לא משנות דבר. הן עונות על שאלות על המקור.

### `kavana units`

כל היחידות של הפרויקט, רמת המאמץ של כל אחת, והסעיפים שלה:

</div>

```text
site    effort 3 (guess)    stack, theme, layout, routes, WebpartsCommon.Button, WebpartsCommon.Hero, WebpartsCommon.Navbar
page:Home    effort 1 (guess)    route, composition
webpart:Banana    effort 3 (guess)    signature, composition, webpart:1, on:pressUp, on:pressDown
```

<div dir="rtl">

אחרי הרמה כתוב מאין היא באה: `guess` הוא הניחוש הראשון של הכלי, `agent` הוא מה שהסקירה קבעה, ו־`you` הוא שורת `@effort` במקור. בשורה של תפקיד כתוב שלא נבנה בשבילו דבר.

### `kavana map`

מה מדבר עם מה: איזה דף מציג איזה רכיב, איזה רכיב שולח אותות לאיזה רכיב, איזה דף קורא לאיזו פונקציה, ואיזו פונקציה מוסיפה שורות לאיזו טבלה. בסוף באים הקצוות הפתוחים: דברים שמוצהרים ושום דבר לא משתמש בהם.

</div>

```text
pages: Home (/), About (/about)
webparts: Banana (implements I_ArrowControl), Arrows

page:Home  shows  webpart:Banana
page:Home  shows  webpart:Arrows
webpart:Arrows  sends signals to  webpart:Banana   [I_ArrowControl]
```

<div dir="rtl">

### `kavana entry`

כל מה שיכול להיכנס למערכת מבחוץ: כל דף עם מי שרשאי לפתוח אותו, כל טופס עם מה שהוא יכול לשלוח ועם הפונקציות שמקבלות אותו, כל שירות עם הסודות שהוא לוקח מהסביבה, וכל טבלה עם מי שכותב אליה ומי שקורא ממנה. ליד טופס הרשימה אומרת אילו כללים חלים על כל שדה שלו, ומאיזו עמודה בא כל כלל. גם כל נקודת קצה של `api` וכל ממשק REST של טבלה מופיעים בה, עם מי שרשאי להשתמש בהם. כשמשהו מבקש כניסה לחשבון, הרשימה אומרת גם מי רשאי להריץ את הפונקציות שטופס או כפתור מגיעים אליהן.

</div>

```text
[page] /  (page:Home)
    Home: open to everyone
    accepts: nothing: a page takes no values
```

<div dir="rtl">

הרשימה נכונה רק למקור שעובר את שלב 1. כשיש במקור שגיאות, הפקודה אומרת זאת לפני הרשימה, ומסתיימת בכישלון.

### `kavana explain`

`kavana explain <file>:<line>` אומרת מה הכלי יודע על מקום אחד: הכתובת שלו, איזה סוג של דבר הוא, ומה השורה שלו אומרת. `--question` מדפיסה שאלה על המקום הזה, בשביל סוכן שיענה עליה במילים רגילות.

</div>

```text
webpart:Banana/on:pressUp    webpart Banana, signal

When the signal pressUp arrives, this happens: The banana jumps. The longer the press, the higher the jump.
```

<div dir="rtl">

### `kavana note` ו־`kavana notes`

`kavana note <address> "<text>"` שומרת הסבר על מקום אחד, עם התאריך של היום. ההסבר קשור למקום כפי שהוא עכשיו. `kavana notes` מפרטת את כל ההסברים, ואומרת על כל אחד אם המקום שלו השתנה מאז שההסבר נכתב.

## שתי האפשרויות שכל פקודה מקבלת

| האפשרות | המשמעות |
|---|---|
| `--dir <folder>` | התיקייה של הפרויקט. בלעדיה, התיקייה שבה מריצים את הפקודה. |
| `--json` | במקום שבו פקודה מציעה את האפשרות הזאת: אותה תשובה כנתונים, בשביל תוכנה אחרת. |

אפשרות שפקודה לא מכירה היא שגיאה. הכלי אומר איזו אפשרות זאת, מציג את צורת השימוש של הפקודה, ולא עושה דבר.

## מה הכלי לא עושה

- **הכלי לא קורא למודל.** כל תשובה של הכלי באה מהקבצים בלבד.
- **הכלי לא מריץ תוכנות.** כשפקודה של הטכנולוגיה צריכה לרוץ, למשל התקנה של חבילות או בנייה, הכלי מדפיס את הפקודה, והסוכן הראשי מריץ אותה.
- **הכלי לא פותח חיבור משלו.** ספרייה שנמצאת בתיקייה במחשב אחר נקראת כקבצים, דרך מערכת הקבצים של המחשב. עוד על כך בדף [ספריות](libraries.md).
- **הכלי לא כותב מחוץ לפרויקט,** חוץ מאשר לתוך הקבצים של ספרייה שהפרויקט מייבא מתיקייה שמחוץ לו.
- **הכלי לא שופט משמעות.** האם אפשר לבנות תיאור, והאם הקוד עושה את מה שתיאור אומר: אלה שאלות לסוכנים.

</div>
