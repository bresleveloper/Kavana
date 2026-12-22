<div dir="rtl">

# Kavana (כוונה)

שפת תכנות שכבה אחת מעל הקוד: את המבנה כותבים כקוד, את ההתנהגות במילים, וסוכני AI בונים מזה אתר. גרסה 0.1, לניסיון ולפידבק.

</div>

*A programming language one layer above the code: AI agents build a real Vue + Python site from your structure and words.*

<div dir="rtl">

## מאיפה מתחילים

- **[Tutorial](https://bresleveloper.github.io/Kavana/tutorial.html)**: ללמוד את השפה צעד אחר צעד
- **[הבננה ב־IDE, לפני הסקירה](https://bresleveloper.github.io/Kavana/ide.html?sample=banana-pre-review)**: הקוד כמו שאדם כתב אותו, רק במילים שלו
- **[הבננה ב־IDE, אחרי הסקירה](https://bresleveloper.github.io/Kavana/ide.html?sample=banana-post-review)**: אותו קוד אחרי שסוכן הוסיף מה הבין (`intent`) ומה החליט (`agent`)
- **[קוד המקור של הבננה](examples/banana-2/src)**: קובצי Kavana של המשחק, כמו שהם ברפוזיטורי
- **[Docs בעברית](he/index.md)**: השפה, הכלי וה־plugin
- **[Docs in English](index.md)**: the language, the tool and the plugin

## מה יש ברפוזיטורי

- [`claude-plugin/`](../claude-plugin): ה־plugin ל־Claude Code. זה מה שמתקינים
- [`docs/`](.): ה־docs, ה־tutorial, ה־IDE והדוגמאות
- [`v0.1/`](../v0.1): קוד המקור של הכלי ושל ה־IDE, והבדיקות

## התקנה

צריך [Claude Code](https://claude.com/claude-code) ו־[Node.js](https://nodejs.org). כדי להריץ אתר שיש לו שרת צריך גם [Python](https://www.python.org) בגרסה 3.10 ומעלה.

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
