<div dir="rtl">

# Kavana (כוונה)

שפת תכנות שנמצאת שכבה אחת מעל הקוד. את המבנה של האתר כותבים כקוד, את מה שכל חלק עושה כותבים במילים, וסוכני AI בונים מזה אתר אמיתי ב־Vue וב־Python.

גרסה 0.1, לניסיון ולפידבק.

*Kavana is a programming language one layer above the code: you write the structure as code and the behavior in words, and AI agents build a real Vue + Python site from it. [Docs in English](index.md), [installation](#התקנה) at the bottom.*

## איך זה נראה

</div>

```
@vue @python @tailwind
website Jokes {
    page Home at "/" {
        WebpartsCommon.Heading(text: "Jokes")
        TellMe()
    }
}

webpart TellMe() {
    webpart("a big button that shows a random joke about programmers")
}
```

<div dir="rtl">

## מאיפה מתחילים

- **[Tutorial](https://bresleveloper.github.io/Kavana/tutorial.html)**: ללמוד את השפה צעד אחר צעד, בעברית
- **[Docs בעברית](he/index.md)** או **[Docs in English](index.md)**: השפה, הכלי, ה־plugin
- **[דוגמה: משחק הבננה](examples/banana-2/src)**: אתר עם משחק, טבלת שיאים, `api` ודירוג בכוכבים. הקוד הראשי נמצא ב־[site.kav](examples/banana-2/src/site.kav) וב־[game.kav](examples/banana-2/src/game.kav)
- **[IDE בדפדפן](https://bresleveloper.github.io/Kavana/ide.html)**: לכתוב Kavana ולראות את המבנה, בלי להתקין כלום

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
