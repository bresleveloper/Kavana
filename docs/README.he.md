<div dir="rtl">

<h1 dir="rtl">Kavana (כוונה)</h1>

[English](README.md) · **עברית**

שפת תכנות שכבה אחת מעל הקוד: את המבנה כותבים כקוד, את ההתנהגות במילים, וסוכני AI בונים מזה אתר. גרסה 0.2, לניסיון ולפידבק.

</div>

*A programming language one layer above the code: AI agents build a real Vue + Python site from your structure and words.*

<div dir="rtl">

## מה חדש בגרסה 0.2

- **[כתיבה בעברית](he/hebrew.md)**: אפשר לכתוב קובצי Kavana בעברית, ויש [IDE בעברית](https://bresleveloper.github.io/Kavana/he/ide.html), מימין לשמאל. הקוד שנוצר כתוב באנגלית
- **[Kavana לקוד קיים](he/reverse.md)**: יש כבר אתר? `/kavana:reverse` קוראת אותו וכותבת את קובצי Kavana שמתארים אותו. המיפוי לא משנה דבר בקוד שלכם. כשהקוד משתנה, מריצים שוב וקובצי Kavana מתעדכנים לפיו. כשאתם משנים קובץ Kavana, סוכן משנה את הקוד, והכלי עוצר איפה שהוא לא יכול לעקוב אחרי השינוי

## מאיפה מתחילים

- **[ה־Tutorial](https://bresleveloper.github.io/Kavana/tutorial.html)**: ללמוד את השפה צעד אחר צעד, עם משחק הבננה בתחילת העמוד
- **[הבננה ב־IDE, לפני הסקירה](https://bresleveloper.github.io/Kavana/ide.html?sample=banana-pre-review)**: הקוד כמו שאדם כתב אותו, רק במילים שלו
- **[הבננה ב־IDE, אחרי הסקירה](https://bresleveloper.github.io/Kavana/ide.html?sample=banana-post-review)**: אותו קוד אחרי שסוכן הוסיף מה הבין (`intent`) ומה החליט (`agent`)
- **[קוד המקור של הבננה](banana-code/web)**: ה־HTML, ה־CSS וה־TypeScript (קובצי Vue) ש־Kavana בנתה מקובצי המשחק
- **[Docs בעברית](he/index.md)**: השפה, הכלי וה־plugin
- **[Docs באנגלית (English)](index.md)**: אותם דפים, באנגלית

## מה יש ברפוזיטורי

- התיקייה [`claude-plugin`](../claude-plugin): ה־plugin ל־Claude Code. זה מה שמתקינים
- התיקייה [`docs`](.): ה־docs, ה־tutorial, ה־IDE והדוגמאות
- התיקייה [`v0.2`](../v0.2): קוד המקור של הכלי ושל ה־IDE, והבדיקות

## התקנה

צריך [Claude Code](https://claude.com/claude-code) ו־[Node.js](https://nodejs.org) (גרסה 22.18 ומעלה בקו 22, או 24.11 ומעלה: זה מה שהחבילות של אתר דורשות). כדי להריץ אתר שיש לו שרת צריך גם [Python](https://www.python.org) בגרסה 3.10 ומעלה.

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

</div>
