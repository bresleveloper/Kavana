<div dir="rtl">

<h1 dir="rtl">Kavana (כוונה)</h1>

[English](README.md) · **עברית**

שפת תכנות שכבה אחת מעל הקוד: את המבנה כותבים כקוד, את ההתנהגות במילים, וסוכני AI בונים מזה אתר או אפליקציה. מה שאין לו מילה ב־Kavana נכנס לאזור חופשי, בכל שפת תכנות. גרסה 0.4, לניסיון ולפידבק.

</div>

*A programming language one layer above the code: AI agents build a real site or app from your structure and words, in the technology you name.*

<div dir="rtl">

## מאיפה מתחילים

- **[ה־Tutorial](https://bresleveloper.github.io/Kavana/tutorial.html)**: ללמוד את השפה צעד אחר צעד, עם משחק הבננה בתחילת העמוד
- **[סטודיו התמונות](https://bresleveloper.github.io/Kavana/image.html)**: מתארים תמונה במילים, משנים שורה, ורק החלק הזה מצויר מחדש. ב־Claude Code כותבים `Kavana image`
- **[הבננה ב־IDE, לפני הסקירה](https://bresleveloper.github.io/Kavana/ide.html?sample=banana-pre-review)**: הקוד כמו שאדם כתב אותו, רק במילים שלו
- **[הבננה ב־IDE, אחרי הסקירה](https://bresleveloper.github.io/Kavana/ide.html?sample=banana-post-review)**: אותו קוד אחרי שסוכן הוסיף מה הבין (`intent`) ומה החליט (`agent`)
- **[קוד המקור של הבננה](banana-code/web)**: ה־HTML, ה־CSS וה־TypeScript (קובצי Vue) ש־Kavana בנתה מקובצי המשחק
- **[Docs בעברית](he/index.md)**: השפה, הכלי וה־plugin
- **[Docs באנגלית (English)](index.md)**: אותם דפים, באנגלית

## מה יש ברפוזיטורי

- התיקייה [`claude-plugin`](../claude-plugin): ה־plugin ל־Claude Code. זה מה שמתקינים
- התיקייה [`docs`](.): ה־docs, ה־tutorial, ה־IDE והדוגמאות
- התיקייה [`v0.4`](../v0.4): קוד המקור של הכלי ושל ה־IDE, והבדיקות

## התקנה

צריך [Claude Code](https://claude.com/claude-code) ו־[Node.js](https://nodejs.org) (גרסה 22.18 ומעלה בקו 22, או 24.11 ומעלה). מה עוד צריך כדי לבנות ולהריץ אתר או אפליקציה תלוי בטכנולוגיה שאתם כותבים. אם לא כתבתם טכנולוגיה, האתר נבנה עם Vue ושרת ב־Python, ואז צריך גם [Python](https://www.python.org) בגרסה 3.10 ומעלה.

**1. להוסיף את Kavana ל־Claude Code.** בטרמינל:

</div>

```bash
claude plugin marketplace add bresleveloper/Kavana
```

<div dir="rtl">

**2. להתקין את ה־plugin:**

</div>

```bash
claude plugin install kavana@kavana
```

<div dir="rtl">

**3. לבנות משהו.** פותחים תיקייה ריקה, מריצים בה `claude`, וכותבים לו:

</div>

```text
תבנה לי אתר ב-Kavana: דף אחד עם כפתור שמספר בדיחה
```

<div dir="rtl">

זהו. בהמשך, לעדכון לגרסה חדשה: `claude plugin update kavana@kavana`

## מה חדש בגרסה 0.4

- **סטודיו התמונות**: מתארים תמונה במילים בקובץ `.kavi`, וסוכנים מציירים אותה כ־SVG. משנים שורה, לוחצים על שמירה, ורק החלק הזה מצויר מחדש. ב־Claude Code כותבים `Kavana image`. [על סטודיו התמונות](he/image.md)
- **תמונות ב־Blender**: מוסיפים שורה אחת, `@blender`, מעל תמונה, והיא מצוירת בתלת־ממד, עם חומר, אור וצל. צריך את [Blender](https://www.blender.org/download/), שהוא חינמי. [על ציור ב־Blender](he/image.md)
- **עומד בפני עצמו**: תמונה היא לא חלק מבנייה. אתר משתמש בתמונה גמורה, כמו בכל קובץ אחר

## מה חדש בגרסה 0.3

- **כניסה לחשבון ממילים פשוטות**: כותבים `@auth("google account")`, או `@auth(Owner, "user and password")`, מעל מה שרק מבקרים שנכנסו לחשבון רשאים להשתמש בו, והבנייה בונה את הכניסה לחשבון. [מי רשאי לפתוח דף](he/language.md#מי-רשאי-לפתוח-דף-role-auth)
- **תכנון על מערכת שכבר עובדת**: כותבים בקובצי Kavana שלה את מה שרוצים בהמשך, או מבקשים את זה מ־Claude, ושום דבר לא נבנה עד שאומרים. `kavana plan`, או הלשונית Plan ב־[IDE](he/ide.md), מראה מה בתכנון. `kavana next` בונה את הכול. בקוד קיים שמופה ל־Kavana, `kavana next --build page:Reports` בונה חלק אחד. בקוד גדול שמחולק לאזורים, שתי הפקודות צריכות גם `--area <name>`. [מתכננים משהו חדש](he/reverse.md#מתכננים-משהו-חדש)
- **אפליקציות ואזורים חופשיים**: כותבים `app`, `webapp`, `mobile-app` או `desktop-app` במקום `website`, ו־`freedom-zone` למה שאין לו מילה ב־Kavana, בכל שפת תכנות. [אפליקציה במקום אתר](he/language.md#אפליקציה-במקום-אתר)
- **בנייה בכל טכנולוגיה**: הבנייה משתמשת בטכנולוגיה שכתובה מעל `website`, ולא רק ב־Vue וב־Python. עד כה נוסו בנייות אמיתיות רק עם כמה טכנולוגיות
- **מיפוי של קוד בכל גודל ובכל שפה**: `/kavana:reverse` קוראת קוד בכל שפה, וקוד גדול ממופה אזור אחר אזור
- **בסיס נתונים שכבר בשימוש**: כששינוי נוגע במה שבסיס הנתונים מחזיק, הבנייה מוסיפה מיגרציה חדשה, כך שהשינוי יכול להגיע גם לבסיס נתונים שכבר יש בו נתונים
- **בעיות אבטחה ידועות**: בבנייה בודקים אם יש בחבילות בעיות כאלה. בעיה קריטית חוזרת פעם אחת כדי להעלות את הגרסה של החבילה, ומה שאי אפשר להעלות, נאמר בסוף. בנייה בקוד קיים שמופה ל־Kavana לא מוסיפה חבילות, ולא בודקת אותן

מה עוד לא נבנה ומה עוד לא נוסה: [מה שנשאר פתוח](he/open.md).

## מה חדש בגרסה 0.2

- **[כתיבה בעברית](he/hebrew.md)**: אפשר לכתוב קובצי Kavana בעברית, ויש [IDE בעברית](https://bresleveloper.github.io/Kavana/he/ide.html), מימין לשמאל. הקוד שנוצר כתוב באנגלית
- **[Kavana לקוד קיים](he/reverse.md)**: יש כבר אתר? `/kavana:reverse` קוראת אותו וכותבת את קובצי Kavana שמתארים אותו. המיפוי לא משנה דבר בקוד שלכם. כשהקוד משתנה, מריצים שוב וקובצי Kavana מתעדכנים לפיו. כשאתם משנים קובץ Kavana, סוכן משנה את הקוד, ואומרים לכם מה לבדוק

</div>
