<div dir="rtl">

# הרכיבים המוכנים

הרכיבים המוכנים הם הרכיבים (webparts) שבאים עם השפה. יש 23 כאלה, בספרייה בשם `WebpartsCommon`. הדף הזה מונה את כולם, עם כל ערך שכל אחד מהם מקבל.

הרשימות בדף הזה נוצרות מהכלי עצמו, ולכן הן תמיד אומרות מה שהכלי בודק.

## מהו רכיב מוכן

רכיב מוכן הוא שם שמייצג תיאור במילים. השם `WebpartsCommon.Hero` פירושו "the large opening block of a page: headline, supporting line, optional image and call to action" (הבלוק הגדול שפותח דף: כותרת ראשית, שורה שתומכת בה, תמונה שאינה חובה וקריאה לפעולה), ועוד כמה משפטים שאומרים איך הוא נראה ואיך הוא מתנהג.

שום קוד של רכיב מוכן לא נכתב מראש. כל פרויקט בונה את הרכיבים המוכנים שהוא משתמש בהם, מהתיאורים שלהם, בטכנולוגיה שהפרויקט בחר. לכן רכיב מוכן נראה כמו שאר האתר: הוא לוקח את הצבעים שלו, את הגופן שלו ואת הפינות שלו מתוך ערכת העיצוב של הפרויקט.

פרויקט בונה רק את הרכיבים המוכנים שהוא משתמש בהם. כל אחד מהם הוא סעיף של היחידה `site`, כמו `site/WebpartsCommon.Hero`. כשדף מתחיל להשתמש ברכיב מוכן שלא היה בשימוש קודם, נבנה רק הרכיב האחד הזה.

## איך כותבים רכיב מוכן

</div>

```kavana
website Bakery {
    page Home at "/" {
        WebpartsCommon.Hero(title: "Fresh bread", subtitle: "Every morning at six.", align: left)
        WebpartsCommon.Section(title: "Today") {
            WebpartsCommon.TextBlock(text: "Sourdough, rye, and a seeded loaf.")
        }
        WebpartsCommon.Features(items: reasons, columns: 2)
    }
}

var reasons: WebpartsCommon.Feature[] = [
    { icon: "🌾", title: "Local flour", text: "From a mill ten minutes away." },
    { icon: "🔥", title: "A wood oven", text: "Lit every night at two." }
]
```

<div dir="rtl">

- **תמיד עם `WebpartsCommon.` לפניו.** כשהוא כתוב לבדו, `Hero(...)`, זו שגיאה, וההודעה אומרת מה לכתוב.
- **ערכים ניתנים לפי שם,** והכלי בודק כל אחד מהם: שהרכיב מקבל ערך בשם הזה, שלערך יש הטיפוס הנכון, ושכל ערך חובה ניתן.
- **ערך שיש לו ברירת מחדל אפשר להשמיט.** כך גם ערך שמסומן כלא חובה.
- **אפשרויות** נכתבות כמילים בלי מירכאות: `align: left`. רשימות האפשרויות נמצאות בסוף הדף הזה.
- **רכיב שעוטף רכיבים אחרים** מקבל אותם ב־`{ }` אחרי הערכים שלו, כמו `WebpartsCommon.Section` כאן.
- **רשימה של פריטים** היא ערך בעל שם ברמה העליונה של קובץ, והטיפוס שלו הוא צורת נתונים של `WebpartsCommon`: `WebpartsCommon.Feature[]`. צורות הנתונים רשומות בהמשך הדף.

רכיב של הפרויקט יכול לשאת אותו שם כמו רכיב מוכן. אז `Hero()` הוא הרכיב של הפרויקט, ו־`WebpartsCommon.Hero()` הוא הרכיב המוכן.

## מה משותף לכולם

כל רכיב מוכן שומר על הכללים האלה, בכל פרויקט. בונה מקבל אותם יחד עם התיאור של כל רכיב.

</div>

<!-- generated: webparts-shared (by ide-src/build-docs.mjs, from the tool: do not edit by hand) -->
- It takes its colors, its font and the roundness of its corners from the theme of the site. It brings none of its own.
- It fills the width it is given and leaves no space around itself: the page decides the space between the webparts. Navbar and Footer are the exception: they belong to the layout and run across the whole window.
- The same thing looks the same everywhere on the site: a heading of one level has one size, a button of one style has one look, and all cards share the same padding and corners.
- On a narrow screen a row of several items wraps into fewer columns, down to one. Nothing is cut off, and nothing has to be scrolled sideways.
- A value that was left out leaves no gap behind: the part that would show it is not there at all.
- A text value is shown exactly as it is written.
- A link to a page shows the name of the page, with a space before every capital letter after the first: AboutUs reads About Us.
- An image value is the path or the address of a picture, or a description of one. For a description, a plain panel in the colors of the theme stands in for the picture and carries the description as its text for screen readers.
- Everything that can be pressed can also be reached and pressed with the keyboard, and every picture has a text for screen readers.
<!-- end generated -->

<div dir="rtl">

## 23 הרכיבים

לכל רכיב: מה הוא, איך הוא נראה ומתנהג, והערכים שהוא מקבל. ערך הוא חובה (required), או לא חובה (optional), או שיש לו ברירת מחדל (default) שמשמשת כשהערך מושמט.

</div>

<!-- generated: webparts (by ide-src/build-docs.mjs, from the tool: do not edit by hand) -->
### Layout

#### `WebpartsCommon.Section`

A band of the page that groups other webparts, with an optional title. It wraps other webparts: they are written inside its `{ }`.

- A band of the page that holds the webparts placed inside it, one under the other.
- A title stands above them as a heading, and a subtitle under the title in smaller text.
- A background color fills the whole band, and the text inside stays easy to read against it.
- Every section of the site has the same space above and below its content.

| Value | Type |  | What it is |
|---|---|---|---|
| `title` | `text?` | optional | Heading shown above the content. |
| `subtitle` | `text?` | optional | Smaller line under the title. |
| `background` | `color?` | optional | Background color of the band. |

#### `WebpartsCommon.Columns`

Lays its children out side by side. It wraps other webparts: they are written inside its `{ }`.

- Places the webparts inside it side by side, in count columns of equal width with gap pixels between them.
- When there are more webparts than columns, they go on in a new row.
- On a narrow screen the columns stand one under the other.

| Value | Type |  | What it is |
|---|---|---|---|
| `count` | `number` | default `2` | How many columns. |
| `gap` | `number` | default `24` | Space between columns, in pixels. |

#### `WebpartsCommon.Spacer`

Empty vertical space.

- An empty space of size pixels between the webpart above it and the one below it. It shows nothing.

| Value | Type |  | What it is |
|---|---|---|---|
| `size` | `number` | default `48` | Height in pixels. |

### Navigation

#### `WebpartsCommon.Navbar`

The top navigation bar.

- A bar across the top of every page. The brand stands at its start, after the logo when there is one.
- The links follow, one for each page, in the order given. The link of the page that is open looks different from the others.
- When sticky is true the bar stays at the top of the window while the page scrolls under it. When it is false the bar scrolls away with the page.
- On a narrow screen the links wrap under the brand, or fold into one button that opens them.

| Value | Type |  | What it is |
|---|---|---|---|
| `brand` | `text` | **required** | Site name shown at the start of the bar. |
| `links` | `page[]` | **required** | Pages to link to, in order. |
| `logo` | `image?` | optional | Logo image. |
| `sticky` | `bool` | default `true` | Stay visible while scrolling. |

#### `WebpartsCommon.Footer`

The bottom band of every page.

- A band across the bottom of every page, quieter than the rest of the page.
- It shows the text in small print, and after it the links, one for each page, in the order given.

| Value | Type |  | What it is |
|---|---|---|---|
| `text` | `text?` | optional | Small print, such as a copyright line. |
| `links` | `page[]?` | optional | Pages to link to. |

### Content

#### `WebpartsCommon.Hero`

The large opening block of a page: headline, supporting line, optional image and call to action.

- The large opening block of a page. The title is the largest text on the page, and the subtitle stands under it in smaller text.
- An image is shown large, above the text or beside it.
- When cta is given, a button with that label stands under the text and opens the target page. Without cta there is no button.
- align places the text and the button at the left, in the center or at the right of the block.

| Value | Type |  | What it is |
|---|---|---|---|
| `title` | `text` | **required** | The headline. |
| `subtitle` | `text?` | optional | Supporting line under the headline. |
| `image` | `image?` | optional | Picture, or a description of one. |
| `cta` | `text?` | optional | Label of the call-to-action button. |
| `target` | `page?` | optional | Page the button leads to. |
| `align` | `Align` | default `center` | Text alignment. |

#### `WebpartsCommon.Heading`

A heading.

- One line of heading text. level gives its rank: 1 is the largest and 6 the smallest.
- A screen reader announces it as a heading of that level.

| Value | Type |  | What it is |
|---|---|---|---|
| `text` | `text` | **required** | The heading text. |
| `level` | `number` | default `2` | Heading level, 1 to 6. |

#### `WebpartsCommon.TextBlock`

A paragraph of text.

- A paragraph of running text, in the reading size of the site.
- Long text wraps into lines of a comfortable length. A line break in the text starts a new paragraph.

| Value | Type |  | What it is |
|---|---|---|---|
| `text` | `text` | **required** | The text. |

#### `WebpartsCommon.Image`

A single image.

- One picture, as wide as the space it is given and never wider than the picture itself, with its proportions kept.
- alt is its text for screen readers. caption stands under the picture in small text.

| Value | Type |  | What it is |
|---|---|---|---|
| `src` | `image` | **required** | Path or address, or a description of the image. |
| `alt` | `text?` | optional | Text for screen readers. |
| `caption` | `text?` | optional | Caption under the image. |

#### `WebpartsCommon.Button`

A button that leads to a page or runs a function.

- A button with the label on it.
- Pressed, it opens the target page, or runs the onClick function on the server. Given both, the function runs first, and the page opens when the function has ended without a failure. While the function runs, the button shows that it is working and cannot be pressed again. When the function fails, the button says so in a few words.
- style says how much it stands out: primary is filled with the main color, secondary is quieter, and ghost has no fill at all.

| Value | Type |  | What it is |
|---|---|---|---|
| `label` | `text` | **required** | Text on the button. |
| `target` | `page?` | optional | Page to open. |
| `onClick` | `function?` | optional | Function to run on the server. |
| `style` | `ButtonStyle` | default `primary` | Visual weight. |

#### `WebpartsCommon.Features`

A grid of short features: icon, title, text.

- A grid of short features, columns of them in a row. Each shows its icon, its title in stronger text, and its text under the title.
- The title of the webpart stands above the grid as a heading.
- All the features of a row have the same height.

| Value | Type |  | What it is |
|---|---|---|---|
| `items` | `WebpartsCommon.Feature[]` | **required** | The features to show. |
| `title` | `text?` | optional | Heading above the grid. |
| `columns` | `number` | default `3` | How many per row. |

#### `WebpartsCommon.Cards`

A grid of cards, rows by columns, made from a list of items.

- A grid of cards, columns of them in a row: one card for each item of the list, in the order of the list.
- A card shows its image at the top, then its title, then its text. A card with a link opens the link when any part of it is pressed.
- rows limits how many rows are shown, and limit how many items. The rest are not shown.
- All the cards of a row have the same height, and all their images the same proportions.

| Value | Type |  | What it is |
|---|---|---|---|
| `items` | `WebpartsCommon.Card[]` | **required** | The list the cards are made from. |
| `rows` | `number?` | optional | How many rows to show. |
| `columns` | `number` | default `3` | How many cards per row. |
| `limit` | `number?` | optional | Show at most this many items. |

#### `WebpartsCommon.Gallery`

A grid of images.

- A grid of pictures, columns of them in a row, in the order given. All have the same proportions, and a picture of another shape is cropped around its middle.
- rows limits how many rows are shown. The rest are not shown.

| Value | Type |  | What it is |
|---|---|---|---|
| `images` | `image[]` | **required** | The images. |
| `rows` | `number?` | optional | How many rows to show. |
| `columns` | `number` | default `3` | How many images per row. |

#### `WebpartsCommon.Testimonials`

Quotes from clients.

- Quotes from people. Each shows the quote, then who said it, with their role and their photo when given.
- With the layout carousel one quote shows at a time, with a way to go to the next one and to the one before. With the layout grid all of them show at once.
- The title stands above them as a heading.

| Value | Type |  | What it is |
|---|---|---|---|
| `items` | `WebpartsCommon.Testimonial[]` | **required** | The quotes. |
| `title` | `text?` | optional | Heading above the quotes. |
| `layout` | `TestimonialLayout` | default `carousel` | One at a time, or all at once. |

#### `WebpartsCommon.Stats`

A row of big numbers with labels.

- A row of numbers. Each value is shown large, with its label under it in small text.
- The numbers share the row in equal parts.

| Value | Type |  | What it is |
|---|---|---|---|
| `items` | `WebpartsCommon.Stat[]` | **required** | The numbers. |

#### `WebpartsCommon.Team`

The people behind the site.

- A grid of people, columns of them in a row. Each shows the photo, the name, and under it the role and the bio when given.
- The title stands above the grid as a heading.
- All the photos have the same size and the same shape.

| Value | Type |  | What it is |
|---|---|---|---|
| `members` | `WebpartsCommon.Person[]` | **required** | The people. |
| `title` | `text?` | optional | Heading above the grid. |
| `columns` | `number` | default `4` | How many per row. |

#### `WebpartsCommon.Pricing`

Pricing plans side by side.

- The plans stand side by side, each in a panel of its own: the name, the price in large text, and the list of what is included, one line for each.
- A highlighted plan stands out from the others.
- The title stands above the plans as a heading.

| Value | Type |  | What it is |
|---|---|---|---|
| `plans` | `WebpartsCommon.Plan[]` | **required** | The plans. |
| `title` | `text?` | optional | Heading above the plans. |

#### `WebpartsCommon.FAQ`

Questions and answers that open and close.

- A list of questions. Each question is a line that can be pressed: pressing it opens its answer under it, and pressing it again closes the answer.
- When the page opens, all the answers are closed.
- The title stands above the list as a heading.

| Value | Type |  | What it is |
|---|---|---|---|
| `items` | `WebpartsCommon.Question[]` | **required** | The questions. |
| `title` | `text?` | optional | Heading above the list. |

#### `WebpartsCommon.CallToAction`

A band that asks the visitor to do one thing.

- A band that stands out from the page and asks for one thing: the title in large text, the text under it, and one button with its label.
- The button opens the target page, or runs the onClick function on the server. Given both, the function runs first, and the page opens when the function has ended without a failure.

| Value | Type |  | What it is |
|---|---|---|---|
| `title` | `text` | **required** | The ask. |
| `text` | `text?` | optional | One supporting sentence. |
| `button` | `text` | **required** | Label of the button. |
| `target` | `page?` | optional | Page the button leads to. |
| `onClick` | `function?` | optional | Function the button runs. |

### Forms and data

#### `WebpartsCommon.Form`

A form. It collects exactly the fields of one data shape and hands them to the callbacks. Callbacks run at the same time.

- A form with one input for each field of the data shape, in the order of the shape, each with the name of its field as its label.
- The kind of input follows the type of the field: an email field takes only an email address, a number field only a number, a bool field is a checkbox.
- Before the form is sent, every field is checked by the rules of the columns that it is written to, and what is wrong is said next to its field. The server checks the same rules when the form arrives: when it refuses a value, no callback runs, and the form says what is wrong next to that field.
- A field whose type ends with ? may stay empty. Every other field must be filled before the form can be sent, and a field that is missing or wrong says so next to itself.
- The send button carries submitLabel. Pressed, it hands the filled form to every callback, all at the same time. While they run, the form cannot be sent again.
- When all of them are done, the thanks text takes the place of the form. When one fails, the form stays as it was filled and says that it could not be sent.
- The title stands above the form as a heading.

| Value | Type |  | What it is |
|---|---|---|---|
| `collects` | `shape` | **required** | The data shape. One input per field, nothing else can be sent. |
| `callbacks` | `function[]` | **required** | Functions that receive the filled form. They run in parallel. |
| `title` | `text?` | optional | Heading above the form. |
| `submitLabel` | `text` | default `"Send"` | Text on the send button. |
| `thanks` | `text?` | optional | Shown after the form was sent. |

#### `WebpartsCommon.DataTable`

Shows the rows of a database table.

- A table with one row for each row of the database table, and one column for each of the columns given, in that order. Without columns it shows all of them.
- The head of each column is the name of the column.
- With newestFirst the rows are sorted by that column, the newest on top.
- When the table has no rows, it says that there is nothing to show yet.
- The title stands above the table as a heading.

| Value | Type |  | What it is |
|---|---|---|---|
| `rows` | `table` | **required** | The table to show. |
| `columns` | `column[]?` | optional | Which columns, in order. All of them when left out. |
| `title` | `text?` | optional | Heading above the table. |
| `newestFirst` | `column?` | optional | Sort by this column, newest on top. |

### Media

#### `WebpartsCommon.Map`

A map centered on an address.

- A map centered on the address, with a marker on it, at the zoom level given.
- The visitor can drag it and zoom it.

| Value | Type |  | What it is |
|---|---|---|---|
| `address` | `text` | **required** | The address to show. |
| `zoom` | `number` | default `14` | Zoom level. |

#### `WebpartsCommon.Video`

An embedded video.

- A player for the video at src, as wide as the space it is given, in the proportions of the video.
- It does not start by itself: the visitor starts it. caption stands under it in small text.

| Value | Type |  | What it is |
|---|---|---|---|
| `src` | `url` | **required** | Address of the video. |
| `caption` | `text?` | optional | Caption under the video. |
<!-- end generated -->

<div dir="rtl">

## צורות הנתונים

צורת נתונים אומרת אילו שדות יש לפריט אחד ברשימה. הצורות האלה באות עם הרכיבים המוכנים, והן נכתבות עם `WebpartsCommon.` לפניהן, כמו הרכיבים. הסימן `?` מסמן שדה שאפשר להשמיט.

</div>

<!-- generated: data-shapes (by ide-src/build-docs.mjs, from the tool: do not edit by hand) -->
| Shape | Fields |
|---|---|
| `WebpartsCommon.Feature` | `icon: text?`, `title: text`, `text: text` |
| `WebpartsCommon.Card` | `title: text`, `text: text?`, `image: image?`, `link: url?` |
| `WebpartsCommon.Testimonial` | `quote: text`, `author: text`, `role: text?`, `photo: image?` |
| `WebpartsCommon.Stat` | `value: text`, `label: text` |
| `WebpartsCommon.Person` | `name: text`, `role: text?`, `photo: image?`, `bio: text?` |
| `WebpartsCommon.Plan` | `name: text`, `price: text`, `features: text[]`, `highlighted: bool?` |
| `WebpartsCommon.Question` | `question: text`, `answer: text` |
<!-- end generated -->

<div dir="rtl">

## האפשרויות

ערך מאחד הטיפוסים האלה מקבל אחת מהמילים שברשימה, והיא נכתבת בלי מירכאות.

</div>

<!-- generated: options (by ide-src/build-docs.mjs, from the tool: do not edit by hand) -->
| Options | Values |
|---|---|
| `Align` | `left`, `center`, `right` |
| `ButtonStyle` | `primary`, `secondary`, `ghost` |
| `TestimonialLayout` | `carousel`, `grid` |
<!-- end generated -->

<div dir="rtl">

## מה הכלי בודק אחרי בנייה

אחרי בנייה, הכלי מחפש בקוד שנוצר כל ערך ששורה של המקור נותנת לרכיב מוכן: הטקסט, המספר, האפשרות, הדף, הפונקציה. ערך שלא נמצא בקוד מחזיר את היחידה לבונה שלה, וכך גם רכיב שכתוב במקור ולא נמצא בקוד. ערך שנמצא בקוד בצורה שהכלי לא יכול לקרוא בוודאות אינו מכשיל דבר, ובסוף הבנייה הוא רשום כערך שלא נבדק.

השאלה אם הקוד של רכיב מוכן עושה את מה שהתיאור שלו אומר נבדקת בידי סוכן, בשלב 5 של בנייה (אימות, Verify), כמו בכל תיאור אחר.

</div>
