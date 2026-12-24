/* =====================================================================
   Kavana language core, 0.3.
   Everything in this section is deterministic: no model, and no connection of its own.
   1. catalog   2. lexer   3. parser
   ===================================================================== */
'use strict';

// ---------------------------------------------------------------- 1. CATALOG
function parseTypeStr(s) {
  let t = String(s).trim(), optional = false, list = false;
  if (t.endsWith('?')) { optional = true; t = t.slice(0, -1); }
  if (t.endsWith('[]')) { list = true; t = t.slice(0, -2); }
  return { name: t, list: list, optional: optional };
}
function P(name, type, doc, def) {
  const t = parseTypeStr(type);
  return { name: name, type: t, doc: doc || '', def: def, required: !t.optional && def === undefined };
}

const SCALARS = {
  text: 'Any text, in quotes.',
  number: 'A number, such as 3 or 1.5.',
  bool: 'true or false.',
  color: 'A color: #RGB, #RRGGBB or #RRGGBBAA.',
  image: 'The path or address of an image. Or a description of the image you want, as words.',
  url: 'A web address, in quotes.',
  email: 'An e-mail address, in quotes.',
  date: 'A date and time. The built-in value now means the moment something happens.',
  money: 'An amount of money, as a number.',
  ms: 'A length of time in milliseconds.'
};
const SPECIAL_TYPES = {
  page: 'A page of this website, by name.',
  'function': 'A function, by name. Functions run on the server.',
  table: 'A table of the database, by name.',
  shape: 'The name of a data shape.',
  column: 'A column of the table named in the same call.',
  words: 'A description in words. It is always three lines: what the human said, the intent, and what the agent added.',
  secret: 'A secret such as an API key. It never appears in the source; it comes from the environment.'
};
const ENUMS = {
  Align: ['left', 'center', 'right'],
  ButtonStyle: ['primary', 'secondary', 'ghost'],
  TestimonialLayout: ['carousel', 'grid']
};
const DATA_LIB = {
  Feature: [P('icon', 'text?', 'An emoji or icon name.'), P('title', 'text', 'Short name of the feature.'), P('text', 'text', 'One or two sentences.')],
  Card: [P('title', 'text', 'Card title.'), P('text', 'text?', 'Supporting text.'), P('image', 'image?', 'Picture, or a description of one.'), P('link', 'url?', 'Where the card leads.')],
  Testimonial: [P('quote', 'text', 'What the person said.'), P('author', 'text', 'Who said it.'), P('role', 'text?', 'Their role or company.'), P('photo', 'image?', 'Portrait.')],
  Stat: [P('value', 'text', 'The number, as shown.'), P('label', 'text', 'What it counts.')],
  Person: [P('name', 'text', 'Full name.'), P('role', 'text?', 'Job title.'), P('photo', 'image?', 'Portrait.'), P('bio', 'text?', 'A short bio.')],
  Plan: [P('name', 'text', 'Plan name.'), P('price', 'text', 'Price as shown, e.g. "$9 / month".'), P('features', 'text[]', 'What is included.'), P('highlighted', 'bool?', 'Mark as the recommended plan.')],
  Question: [P('question', 'text', 'The question.'), P('answer', 'text', 'The answer.')]
};

// The ready-made webparts. This is a dictionary: a ready-made webpart has no code written ahead of time, in any
// technology. Each one is a typed signature (group, params), one sentence about it (doc) and its full description
// in words (words). At build time the description goes into the brief, and an agent builds the webpart from it
// in whatever technology the project chose. A project writes them with the name of their library in front:
// WebpartsCommon.Hero(...). The data shapes too: WebpartsCommon.Card[].
const LIB_NAME = 'WebpartsCommon';
const PARTS = {
  Section: { group: 'Layout', children: true, doc: 'A band of the page that groups other webparts, with an optional title.',
    words: ['A band of the page that holds the webparts placed inside it, one under the other.', 'A title stands above them as a heading, and a subtitle under the title in smaller text.', 'A background color fills the whole band, and the text inside stays easy to read against it.', 'Every section of the site has the same space above and below its content.'],
    params: [P('title', 'text?', 'Heading shown above the content.'), P('subtitle', 'text?', 'Smaller line under the title.'), P('background', 'color?', 'Background color of the band.')] },
  Columns: { group: 'Layout', children: true, doc: 'Lays its children out side by side.',
    words: ['Places the webparts inside it side by side, in count columns of equal width with gap pixels between them.', 'When there are more webparts than columns, they go on in a new row.', 'On a narrow screen the columns stand one under the other.'],
    params: [P('count', 'number', 'How many columns.', '2'), P('gap', 'number', 'Space between columns, in pixels.', '24')] },
  Spacer: { group: 'Layout', doc: 'Empty vertical space.',
    words: ['An empty space of size pixels between the webpart above it and the one below it. It shows nothing.'],
    params: [P('size', 'number', 'Height in pixels.', '48')] },
  Navbar: { group: 'Navigation', doc: 'The top navigation bar.',
    words: ['A bar across the top of every page. The brand stands at its start, after the logo when there is one.', 'The links follow, one for each page, in the order given. The link of the page that is open looks different from the others.', 'When sticky is true the bar stays at the top of the window while the page scrolls under it. When it is false the bar scrolls away with the page.', 'On a narrow screen the links wrap under the brand, or fold into one button that opens them.'],
    params: [P('brand', 'text', 'Site name shown at the start of the bar.'), P('links', 'page[]', 'Pages to link to, in order.'), P('logo', 'image?', 'Logo image.'), P('sticky', 'bool', 'Stay visible while scrolling.', 'true')] },
  Footer: { group: 'Navigation', doc: 'The bottom band of every page.',
    words: ['A band across the bottom of every page, quieter than the rest of the page.', 'It shows the text in small print, and after it the links, one for each page, in the order given.'],
    params: [P('text', 'text?', 'Small print, such as a copyright line.'), P('links', 'page[]?', 'Pages to link to.')] },
  Hero: { group: 'Content', doc: 'The large opening block of a page: headline, supporting line, optional image and call to action.',
    words: ['The large opening block of a page. The title is the largest text on the page, and the subtitle stands under it in smaller text.', 'An image is shown large, above the text or beside it.', 'When cta is given, a button with that label stands under the text and opens the target page. Without cta there is no button.', 'align places the text and the button at the left, in the center or at the right of the block.'],
    params: [P('title', 'text', 'The headline.'), P('subtitle', 'text?', 'Supporting line under the headline.'), P('image', 'image?', 'Picture, or a description of one.'), P('cta', 'text?', 'Label of the call-to-action button.'), P('target', 'page?', 'Page the button leads to.'), P('align', 'Align', 'Text alignment.', 'center')] },
  Heading: { group: 'Content', doc: 'A heading.',
    words: ['One line of heading text. level gives its rank: 1 is the largest and 6 the smallest.', 'A screen reader announces it as a heading of that level.'],
    params: [P('text', 'text', 'The heading text.'), P('level', 'number', 'Heading level, 1 to 6.', '2')] },
  TextBlock: { group: 'Content', doc: 'A paragraph of text.',
    words: ['A paragraph of running text, in the reading size of the site.', 'Long text wraps into lines of a comfortable length. A line break in the text starts a new paragraph.'],
    params: [P('text', 'text', 'The text.')] },
  Image: { group: 'Content', doc: 'A single image.',
    words: ['One picture, as wide as the space it is given and never wider than the picture itself, with its proportions kept.', 'alt is its text for screen readers. caption stands under the picture in small text.'],
    params: [P('src', 'image', 'Path or address, or a description of the image.'), P('alt', 'text?', 'Text for screen readers.'), P('caption', 'text?', 'Caption under the image.')] },
  Button: { group: 'Content', doc: 'A button that leads to a page or runs a function.',
    words: ['A button with the label on it.', 'Pressed, it opens the target page, or runs the onClick function on the server. Given both, the function runs first, and the page opens when the function has ended without a failure. While the function runs, the button shows that it is working and cannot be pressed again. When the function fails, the button says so in a few words.', 'style says how much it stands out: primary is filled with the main color, secondary is quieter, and ghost has no fill at all.'],
    params: [P('label', 'text', 'Text on the button.'), P('target', 'page?', 'Page to open.'), P('onClick', 'function?', 'Function to run on the server.'), P('style', 'ButtonStyle', 'Visual weight.', 'primary')] },
  Features: { group: 'Content', doc: 'A grid of short features: icon, title, text.',
    words: ['A grid of short features, columns of them in a row. Each shows its icon, its title in stronger text, and its text under the title.', 'The title of the webpart stands above the grid as a heading.', 'All the features of a row have the same height.'],
    params: [P('items', 'Feature[]', 'The features to show.'), P('title', 'text?', 'Heading above the grid.'), P('columns', 'number', 'How many per row.', '3')] },
  Cards: { group: 'Content', doc: 'A grid of cards, rows by columns, made from a list of items.',
    words: ['A grid of cards, columns of them in a row: one card for each item of the list, in the order of the list.', 'A card shows its image at the top, then its title, then its text. A card with a link opens the link when any part of it is pressed.', 'rows limits how many rows are shown, and limit how many items. The rest are not shown.', 'All the cards of a row have the same height, and all their images the same proportions.'],
    params: [P('items', 'Card[]', 'The list the cards are made from.'), P('rows', 'number?', 'How many rows to show.'), P('columns', 'number', 'How many cards per row.', '3'), P('limit', 'number?', 'Show at most this many items.')] },
  Gallery: { group: 'Content', doc: 'A grid of images.',
    words: ['A grid of pictures, columns of them in a row, in the order given. All have the same proportions, and a picture of another shape is cropped around its middle.', 'rows limits how many rows are shown. The rest are not shown.'],
    params: [P('images', 'image[]', 'The images.'), P('rows', 'number?', 'How many rows to show.'), P('columns', 'number', 'How many images per row.', '3')] },
  Testimonials: { group: 'Content', doc: 'Quotes from clients.',
    words: ['Quotes from people. Each shows the quote, then who said it, with their role and their photo when given.', 'With the layout carousel one quote shows at a time, with a way to go to the next one and to the one before. With the layout grid all of them show at once.', 'The title stands above them as a heading.'],
    params: [P('items', 'Testimonial[]', 'The quotes.'), P('title', 'text?', 'Heading above the quotes.'), P('layout', 'TestimonialLayout', 'One at a time, or all at once.', 'carousel')] },
  Stats: { group: 'Content', doc: 'A row of big numbers with labels.',
    words: ['A row of numbers. Each value is shown large, with its label under it in small text.', 'The numbers share the row in equal parts.'],
    params: [P('items', 'Stat[]', 'The numbers.')] },
  Team: { group: 'Content', doc: 'The people behind the site.',
    words: ['A grid of people, columns of them in a row. Each shows the photo, the name, and under it the role and the bio when given.', 'The title stands above the grid as a heading.', 'All the photos have the same size and the same shape.'],
    params: [P('members', 'Person[]', 'The people.'), P('title', 'text?', 'Heading above the grid.'), P('columns', 'number', 'How many per row.', '4')] },
  Pricing: { group: 'Content', doc: 'Pricing plans side by side.',
    words: ['The plans stand side by side, each in a panel of its own: the name, the price in large text, and the list of what is included, one line for each.', 'A highlighted plan stands out from the others.', 'The title stands above the plans as a heading.'],
    params: [P('plans', 'Plan[]', 'The plans.'), P('title', 'text?', 'Heading above the plans.')] },
  FAQ: { group: 'Content', doc: 'Questions and answers that open and close.',
    words: ['A list of questions. Each question is a line that can be pressed: pressing it opens its answer under it, and pressing it again closes the answer.', 'When the page opens, all the answers are closed.', 'The title stands above the list as a heading.'],
    params: [P('items', 'Question[]', 'The questions.'), P('title', 'text?', 'Heading above the list.')] },
  CallToAction: { group: 'Content', doc: 'A band that asks the visitor to do one thing.',
    words: ['A band that stands out from the page and asks for one thing: the title in large text, the text under it, and one button with its label.', 'The button opens the target page, or runs the onClick function on the server. Given both, the function runs first, and the page opens when the function has ended without a failure.'],
    params: [P('title', 'text', 'The ask.'), P('text', 'text?', 'One supporting sentence.'), P('button', 'text', 'Label of the button.'), P('target', 'page?', 'Page the button leads to.'), P('onClick', 'function?', 'Function the button runs.')] },
  Form: { group: 'Forms and data', doc: 'A form. It collects exactly the fields of one data shape and hands them to the callbacks. Callbacks run at the same time.',
    words: ['A form with one input for each field of the data shape, in the order of the shape, each with the name of its field as its label.', 'The kind of input follows the type of the field: an email field takes only an email address, a number field only a number, a bool field is a checkbox.', 'Before the form is sent, every field is checked by the rules of the columns that it is written to, and what is wrong is said next to its field. The server checks the same rules when the form arrives: when it refuses a value, no callback runs, and the form says what is wrong next to that field.', 'A field whose type ends with ? may stay empty. Every other field must be filled before the form can be sent, and a field that is missing or wrong says so next to itself.', 'The send button carries submitLabel. Pressed, it hands the filled form to every callback, all at the same time. While they run, the form cannot be sent again.', 'When all of them are done, the thanks text takes the place of the form. When one fails, the form stays as it was filled and says that it could not be sent.', 'The title stands above the form as a heading.'],
    params: [P('collects', 'shape', 'The data shape. One input per field, nothing else can be sent.'), P('callbacks', 'function[]', 'Functions that receive the filled form. They run in parallel.'), P('title', 'text?', 'Heading above the form.'), P('submitLabel', 'text', 'Text on the send button.', '"Send"'), P('thanks', 'text?', 'Shown after the form was sent.')] },
  DataTable: { group: 'Forms and data', doc: 'Shows the rows of a database table.',
    words: ['A table with one row for each row of the database table, and one column for each of the columns given, in that order. Without columns it shows all of them.', 'The head of each column is the name of the column.', 'With newestFirst the rows are sorted by that column, the newest on top.', 'When the table has no rows, it says that there is nothing to show yet.', 'The title stands above the table as a heading.'],
    params: [P('rows', 'table', 'The table to show.'), P('columns', 'column[]?', 'Which columns, in order. All of them when left out.'), P('title', 'text?', 'Heading above the table.'), P('newestFirst', 'column?', 'Sort by this column, newest on top.')] },
  Map: { group: 'Media', doc: 'A map centered on an address.',
    words: ['A map centered on the address, with a marker on it, at the zoom level given.', 'The visitor can drag it and zoom it.'],
    params: [P('address', 'text', 'The address to show.'), P('zoom', 'number', 'Zoom level.', '14')] },
  Video: { group: 'Media', doc: 'An embedded video.',
    words: ['A player for the video at src, as wide as the space it is given, in the proportions of the video.', 'It does not start by itself: the visitor starts it. caption stands under it in small text.'],
    params: [P('src', 'url', 'Address of the video.'), P('caption', 'text?', 'Caption under the video.')] }
};
// What all the ready-made webparts share: the rules that give a site one look. Like the descriptions above,
// they say what a visitor sees and nothing about a technology.
const PARTS_SHARED = [
  'It takes its colors, its font and the roundness of its corners from the theme of the site. It brings none of its own.',
  'It fills the width it is given and leaves no space around itself: the page decides the space between the webparts. Navbar and Footer are the exception: they belong to the layout and run across the whole window.',
  'The same thing looks the same everywhere on the site: a heading of one level has one size, a button of one style has one look, and all cards share the same padding and corners.',
  'On a narrow screen a row of several items wraps into fewer columns, down to one. Nothing is cut off, and nothing has to be scrolled sideways.',
  'A value that was left out leaves no gap behind: the part that would show it is not there at all.',
  'A text value is shown exactly as it is written.',
  'A link to a page shows the name of the page, with a space before every capital letter after the first: AboutUs reads About Us.',
  'An image value is the path or the address of a picture, or a description of one. For a description, a plain panel in the colors of the theme stands in for the picture and carries the description as its text for screen readers.',
  'Everything that can be pressed can also be reached and pressed with the keyboard, and every picture has a text for screen readers.'
];
// inside the tool a ready-made data shape is always named with its library
for (const k of Object.keys(PARTS)) for (const p of PARTS[k].params) if (DATA_LIB[p.type.name]) p.type.name = LIB_NAME + '.' + p.type.name;
const CUSTOM_CLASS = 'webpart';
const CUSTOM_DOC = 'Builds a webpart from words. One line in your own words is enough to start: webpart("..."). After review the description is three lines: human, intent, agent.';
const AGENT_LINES = 3, AGENT_CHARS = 120;
// How long a text is, in characters as a person counts them: an emoji is one, and so is a letter with its accent or
// its points. The units of the encoding are not characters: one emoji is two of them (ט40).
let GRAPHEMES = null;
function charCount(s) {
  s = String(s === undefined || s === null ? '' : s);
  if (!/[^\x00-\x7f]/.test(s)) return s.length;   // plain Latin text: every unit is one character
  if (GRAPHEMES === null) { try { GRAPHEMES = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : false; } catch (e) { GRAPHEMES = false; } }
  if (!GRAPHEMES) return Array.from(s).length;     // where nothing tells characters apart: one for each code point
  let n = 0; const it = GRAPHEMES.segment(s)[Symbol.iterator]();
  while (!it.next().done) n++;
  return n;
}
function tooLongForAgent(s) { return String(s).length > AGENT_CHARS && charCount(s) > AGENT_CHARS; }
const WORD_KEYS = { human: 'What the human said, in their own words. Kept as written. A detail that is written only here still binds the build.', intent: 'The gist of what was understood from the human line. Written by the human, or by the agent from the human line. The build follows the three lines together.',
  agent: 'What an agent decided because the lines above left it open: one to three short lines, one decision each. Edit a line to change the choice.', unclear: 'Written by the review only for safety, where a guess could do harm. The build stops until the human line is written anew.' };

// Technology lives only in decorators. Everything else describes the product.
const DECORATORS = {
  vue: { target: 'website', role: 'frontend', label: 'Vue', doc: 'Build the browser side with Vue.' },
  react: { target: 'website', role: 'frontend', label: 'React', doc: 'Build the browser side with React.' },
  svelte: { target: 'website', role: 'frontend', label: 'Svelte', doc: 'Build the browser side with Svelte.' },
  angular: { target: 'website', role: 'frontend', label: 'Angular', doc: 'Build the browser side with Angular.' },
  html: { target: 'website', role: 'frontend', label: 'plain HTML, CSS and JavaScript', doc: 'No framework: plain HTML, CSS and JavaScript.' },
  python: { target: 'website', role: 'backend', label: 'Python', doc: 'Build the server side in Python.' },
  node: { target: 'website', role: 'backend', label: 'Node.js', doc: 'Build the server side in Node.js.' },
  dotnet: { target: 'website', role: 'backend', label: 'C# (ASP.NET Core)', doc: 'Build the server side in C#.' },
  static: { target: 'website', role: 'backend', label: 'no server', doc: 'No server at all. Functions, services and databases are not available.' },
  tailwind: { target: 'website', role: 'style', label: 'Tailwind CSS', doc: 'Style with Tailwind CSS.' },
  css: { target: 'website', role: 'style', label: 'plain CSS', doc: 'Style with hand-written CSS.' },
  bootstrap: { target: 'website', role: 'style', label: 'Bootstrap', doc: 'Style with Bootstrap.' },
  next: { target: 'website', role: null, tech: true, label: 'Next.js', doc: 'Build the site with Next.js.' },
  nuxt: { target: 'website', role: null, tech: true, label: 'Nuxt', doc: 'Build the site with Nuxt.' },
  astro: { target: 'website', role: null, tech: true, label: 'Astro', doc: 'Build the site with Astro.' },
  solid: { target: 'website', role: null, tech: true, label: 'SolidJS', doc: 'Build the site with SolidJS.' },
  htmx: { target: 'website', role: null, tech: true, label: 'htmx', doc: 'Build the site with htmx.' },
  typescript: { target: 'website', role: null, tech: true, label: 'TypeScript', doc: 'Build the site in TypeScript.' },
  javascript: { target: 'website', role: null, tech: true, label: 'JavaScript', doc: 'Build the site in JavaScript.' },
  express: { target: 'website', role: null, tech: true, label: 'Express', doc: 'Build the site with Express.' },
  nest: { target: 'website', role: null, tech: true, label: 'NestJS', doc: 'Build the site with NestJS.' },
  django: { target: 'website', role: null, tech: true, label: 'Django', doc: 'Build the site with Django.' },
  flask: { target: 'website', role: null, tech: true, label: 'Flask', doc: 'Build the site with Flask.' },
  fastapi: { target: 'website', role: null, tech: true, label: 'FastAPI', doc: 'Build the site with FastAPI.' },
  java: { target: 'website', role: null, tech: true, label: 'Java', doc: 'Build the site in Java.' },
  spring: { target: 'website', role: null, tech: true, label: 'Spring Boot', doc: 'Build the site with Spring Boot.' },
  go: { target: 'website', role: null, tech: true, label: 'Go', doc: 'Build the site in Go.' },
  php: { target: 'website', role: null, tech: true, label: 'PHP', doc: 'Build the site in PHP.' },
  laravel: { target: 'website', role: null, tech: true, label: 'Laravel', doc: 'Build the site with Laravel.' },
  ruby: { target: 'website', role: null, tech: true, label: 'Ruby', doc: 'Build the site in Ruby.' },
  rails: { target: 'website', role: null, tech: true, label: 'Ruby on Rails', doc: 'Build the site with Ruby on Rails.' },
  rust: { target: 'website', role: null, tech: true, label: 'Rust', doc: 'Build the site in Rust.' },
  kotlin: { target: 'website', role: null, tech: true, label: 'Kotlin', doc: 'Build the site in Kotlin.' },
  deno: { target: 'website', role: null, tech: true, label: 'Deno', doc: 'Build the site with Deno.' },
  bun: { target: 'website', role: null, tech: true, label: 'Bun', doc: 'Build the site with Bun.' },
  scss: { target: 'website', role: null, tech: true, label: 'SCSS', doc: 'Style with SCSS.' },
  sass: { target: 'website', role: null, tech: true, label: 'Sass', doc: 'Style with Sass.' },
  less: { target: 'website', role: null, tech: true, label: 'Less', doc: 'Style with Less.' },
  shadcn: { target: 'website', role: null, tech: true, label: 'shadcn/ui', doc: 'Style with shadcn/ui.' },
  mui: { target: 'website', role: null, tech: true, label: 'MUI', doc: 'Style with MUI.' },
  supabase: { target: 'website', also: ['database'], role: null, tech: true, label: 'Supabase', doc: 'Build the site with Supabase, and keep the tables in Supabase.' },
  firebase: { target: 'website', also: ['database'], role: null, tech: true, label: 'Firebase', doc: 'Build the site with Firebase, and keep the tables in Firebase.' },
  rtl: { target: 'website', role: null, label: 'right-to-left', doc: 'The site reads right to left.' },
  lang: { target: 'website', role: 'language', label: 'site language', doc: 'The language of the site, e.g. @lang("he").', arg: 'text' },
  darkmode: { target: 'website', role: null, label: 'dark mode', doc: 'Provide a dark color scheme as well.' },
  a11y: { target: 'website', role: 'accessibility', label: 'accessibility level', doc: 'Target accessibility level, e.g. @a11y("AA").', arg: 'text' },
  sqlite: { target: 'database', role: 'engine', label: 'SQLite', doc: 'Keep the tables in a SQLite file.' },
  postgres: { target: 'database', role: 'engine', label: 'PostgreSQL', doc: 'Keep the tables in PostgreSQL.' },
  mongo: { target: 'database', role: 'engine', label: 'MongoDB', doc: 'Keep the tables in MongoDB.' },
  mysql: { target: 'database', role: 'engine', label: 'MySQL', doc: 'Keep the tables in MySQL.' },
  mariadb: { target: 'database', role: 'engine', label: 'MariaDB', doc: 'Keep the tables in MariaDB.' },
  sqlserver: { target: 'database', role: 'engine', label: 'SQL Server', doc: 'Keep the tables in SQL Server.' },
  oracle: { target: 'database', role: 'engine', label: 'Oracle Database', doc: 'Keep the tables in Oracle Database.' },
  redis: { target: 'database', role: 'engine', label: 'Redis', doc: 'Keep the tables in Redis.' },
  firestore: { target: 'database', role: 'engine', label: 'Firestore', doc: 'Keep the tables in Firestore.' },
  provider: { target: 'service', role: 'provider', label: 'outside provider', doc: 'The outside provider this service talks to, e.g. @provider("Resend").', arg: 'text' },
  restApi: { target: 'api', also: ['table', 'database', 'entry'], role: null, label: 'REST API', doc: 'Publish a table, a database, an api or one entry as a REST API.' },
  restApiOData: { target: 'api', also: ['table', 'database', 'entry'], role: null, label: 'OData REST API', doc: 'Publish a table, a database, an api or one entry as an OData REST API, with queries.' },
  auth: { target: 'page', also: ['api', 'entry', 'website', 'function', 'zone'], role: null, label: 'requires sign-in', doc: 'Closes what it stands above: only signed-in visitors may use it. With a role, only that role: @auth(Owner). Words say how people sign in, such as @auth("google account"), and both may stand together. Above website, or above app and the like, it closes every page that has no @auth of its own. It also stands above a page, an api or one entry, a function, a freedom-zone, and a table or database with a REST API.', arg: 'role' },
  hidden: { target: 'page', role: null, label: 'not in navigation', doc: 'The page exists but is left out of menus.' },
  title: { target: 'page', role: 'title', label: 'browser title', doc: 'The title shown in the browser tab, e.g. @title("About us").', arg: 'text' },
  effort: { target: 'unit', also: ['website'], role: 'effort', label: 'build effort',doc: 'How hard this is to build, from 1 to 5. The agent sets it during review; write it here to overrule the agent.', arg: 'number' },
  note: { target: 'any', role: null, label: 'a note for readers', doc: 'A note for the people who read the source. The tool passes it to no agent, and it changes nothing in a build.', arg: 'text' },
  // The rules of a column (decision 37). They stand above a column of a table.
  regex: { target: 'column', role: null, rule: true, label: 'pattern', doc: 'The whole value has to match this pattern. For a column of type text, email or url. The review writes one for every text column that has none.', arg: 'text' },
  min: { target: 'column', role: null, rule: true, label: 'smallest value', doc: 'The smallest value: for a text the number of characters, for a number the number itself.', arg: 'bound' },
  max: { target: 'column', role: null, rule: true, label: 'largest value', doc: 'The largest value: for a text the number of characters, for a number the number itself.', arg: 'bound' },
  secCol: { target: 'column', role: null, rule: true, label: 'rule in words', doc: 'A rule in words. The review turns it into an exact rule, and a builder into code, once.', arg: 'words' }
};
// The decorators that the language had and has no more, each with what the message of K138 says of it: what it asked for is now always done.
const GONE_DECORATORS = {
  sqlParamsOnly: 'Queries with parameters are now a fixed rule of every database: every builder is told so, and the checking agent reads the code for it.',
  scanForInjects: 'Every text that arrives is now scanned for injections, with nothing written above it.'
};
const UNIT_TARGETS = { webpart: 1, page: 1, 'function': 1, service: 1, 'entry': 1, zone: 1 };

// Who builds a unit of a given effort level.
const EFFORT = [null,
  { level: 1, model: 'Haiku', effort: 'low', how: 'One small agent. For a well described unit, such as a banner.' },
  { level: 2, model: 'Haiku', effort: 'high', how: 'One small agent, thinking harder.' },
  { level: 3, model: 'Sonnet', effort: 'high', how: 'One mid-size agent.' },
  { level: 4, model: 'Opus', effort: 'medium', how: 'A large agent writes a short plan and builds nothing. A mid-size agent then builds the unit from its brief and that plan.' },
  { level: 5, model: 'Opus', effort: 'max', how: 'The same, with a more careful plan.' }
];

// >>> the messages
// Every message of the check, by its code: the kind under which the tool gives it, and what it is about.
// The docs list the messages from here (docs/messages.md), and a test holds that this list and the tool agree.
const MESSAGES = {
  K001: { kinds: 'error', about: 'The file cannot be read as Kavana: a word or a sign is missing, or one stands where it does not belong. The message says what was expected.' },
  K002: { kinds: 'error', about: 'A Kavana file or a decisions file holds the marks of a merge conflict that is not finished. While it stands, no other error is reported.' },
  K003: { kinds: 'error', about: 'A file is not UTF-8 text. The tool reads and writes UTF-8 only.' },
  K010: { kinds: 'warning', about: 'The project has no website or app yet.' },
  K011: { kinds: 'error', about: 'A second website or app is declared. A project has exactly one.' },
  K012: { kinds: 'warning', about: 'The website or app has no pages yet.' },
  K020: { kinds: 'error', about: 'A name is declared twice, or it is already the name of a library that is imported, or one library has two import lines.' },
  K021: { kinds: 'error', about: 'The name `WebpartsCommon` is taken. It is the library of the ready-made webparts, and it is part of the tool.' },
  K022: { kinds: 'error', about: 'Two names differ only in upper and lower case letters. In the code they would become one name, one file or one folder.' },
  K023: { kinds: 'error', about: 'The name of an interface does not start with `I_`, or no name comes after the `I_`. An interface is named as in `I_ArrowControl`.' },
  K024: { kinds: 'error', about: 'A name that starts with `I_` is given to something that is not an interface. Such names are kept for interfaces.' },
  K030: { kinds: 'warning', about: 'A decorator that the tool does not know. It is passed to the agent as it is.' },
  K031: { kinds: 'error, warning', about: 'Two decorators set the same thing: two technologies for one side of the site (a warning: the first one fills the side, and all are passed on), or two `@auth` lines above one thing (an error).' },
  K032: { kinds: 'warning', about: 'A decorator stands above something that it says nothing about, or `@auth` stands where it has nothing to close.' },
  K033: { kinds: 'error', about: '`@auth` names something that is not a declared role, or a declared role in quotes.' },
  K040: { kinds: 'warning', about: 'A key that the theme does not have.' },
  K041: { kinds: 'error', about: 'A key of the theme got a value of the wrong type, such as a word where a color belongs.' },
  K050: { kinds: 'error, warning', about: 'Two pages share one address (an error), or an address does not start with "/" (a warning).' },
  K052: { kinds: 'error', about: 'The word `body` stands outside `layout { }`.' },
  K053: { kinds: 'warning', about: 'The layout has no `body`, so the pages have nowhere to appear.' },
  K060: { kinds: 'error', about: 'A webpart builds nothing yet, or it has more than one line and does not end with `return`.' },
  K061: { kinds: 'error', about: 'A line of a webpart builds a webpart that nothing holds: it has no name, and it is not what the webpart hands back.' },
  K062: { kinds: 'hint', about: 'A line comes after `return`, so it is never reached.' },
  K063: { kinds: 'error', about: 'A `return` stands where it does not belong, or a webpart has two.' },
  K070: { kinds: 'error', about: 'A folder holds two library lines. A folder is one library.' },
  K071: { kinds: 'error', about: 'A version is not written as numbers with dots between them.' },
  K072: { kinds: 'error', about: 'The folder of an import line was not found, or it holds no Kavana files, or the line names no folder.' },
  K073: { kinds: 'error', about: 'The folder of an import line holds no library line, or its library line cannot be read.' },
  K074: { kinds: 'error', about: 'An import line calls the library by another name than the library declares.' },
  K075: { kinds: 'error', about: 'An import line asks for a version that the folder does not hold.' },
  K076: { kinds: 'error', about: 'An import line names an address. A library is imported from a folder only.' },
  K077: { kinds: 'warning', about: 'An import line names a full path, or a folder on another computer. It works only where that path exists or that computer can be reached.' },
  K078: { kinds: 'error', about: 'Two folders hold a library of the same name. A project can use only one of them.' },
  K079: { kinds: 'error', about: 'An import line closes a circle of libraries, or a library or a project imports itself.' },
  K100: { kinds: 'error', about: 'A webpart that is not declared anywhere.' },
  K101: { kinds: 'error', about: 'A value, a field or a column is named that the thing does not have.' },
  K102: { kinds: 'error', about: 'A required value is missing. A description in words that is missing is reported here too.' },
  K103: { kinds: 'error', about: 'A value is of another type than the place takes.' },
  K104: { kinds: 'error, warning', about: 'More values are given than the thing takes (an error), or a decorator that takes no values got some (a warning).' },
  K105: { kinds: 'error', about: 'The same value, field or key is given twice.' },
  K106: { kinds: 'error', about: 'A webpart that takes no children has `{ }` with webparts inside.' },
  K107: { kinds: 'error', about: 'A ready-made webpart is written without `WebpartsCommon.` in front.' },
  K108: { kinds: 'error', about: 'The name of a library is used wrongly: the library is not imported, or it has no such thing, or a library writes its own name in front of its own things.' },
  K110: { kinds: 'error', about: 'A name that is not known in this place.' },
  K120: { kinds: 'error', about: 'A type that is not known, or one that cannot be used in this place.' },
  K121: { kinds: 'error', about: 'A data shape is asked for a field that it does not have.' },
  K122: { kinds: 'error', about: 'A value of a data shape leaves out fields that the shape requires.' },
  K123: { kinds: 'error', about: 'A ready-made data shape is written without `WebpartsCommon.` in front.' },
  K130: { kinds: 'error', about: 'A rule above a column does not fit the type of the column.' },
  K131: { kinds: 'error', about: 'A rule has a value that cannot be used: a pattern that is not a pattern, that browser and server read differently, or is too long, too deep or can be slow; a count that is not a whole number; a minimum above the maximum.' },
  K132: { kinds: 'error', about: 'The same rule is written twice above one column.' },
  K133: { kinds: 'error', about: 'A rule of a column is written above something else.' },
  K134: { kinds: 'error', about: 'A value that the source writes in an add line does not meet a rule of its column.' },
  K135: { kinds: 'warning', about: 'A column has a pattern that can repeat without a limit, and no largest length.' },
  K136: { kinds: 'error', about: 'A field of a form is written to two columns whose rules no value can meet together.' },
  K137: { kinds: 'error', about: 'A value of a form is written to a column with rules by a road on which the form cannot hold them.' },
  K138: { kinds: 'error', about: 'A decorator that Kavana no longer has: what it asked for is now always done.' },
  K200: { kinds: 'error', about: 'An interface that is not declared anywhere.' },
  K201: { kinds: 'error', about: 'A webpart implements an interface and has no `on` line for one of its signals.' },
  K202: { kinds: 'error', about: 'An `on` line names a signal that no interface of the webpart has.' },
  K203: { kinds: 'error', about: 'An `on` line stands outside a webpart, or in a webpart that implements no interface.' },
  K204: { kinds: 'error', about: 'Two `on` lines of one webpart answer the same signal, or the same signals together.' },
  K205: { kinds: 'error', about: 'An `on` line takes another number of values than the signal carries. A line for two signals together takes none.' },
  K210: { kinds: 'error', about: 'A function, a service or a table that is not declared anywhere.' },
  K211: { kinds: 'error', about: 'A service has no such function, a table has no such operation, or a webpart is asked for signals that it does not have.' },
  K212: { kinds: 'warning', about: 'A webpart takes a value of an interface and never sends it a signal.' },
  K213: { kinds: 'error', about: 'The browser side and the server side are mixed: a function calls something of the browser, or a page or a webpart uses a table or a service directly.' },
  K214: { kinds: 'error', about: 'A REST word, @restApi or @restApiOData, stands above a table, a database, an api, or one entry of an api, and nowhere else.' },
  K215: { kinds: 'error', about: 'An api entry takes no values yet. Leave the parentheses empty, or write in them, in words, what the entry gives.' },
  K216: { kinds: 'error', about: 'The name of an api entry is already taken by another declaration.' },
  K217: { kinds: 'error', about: 'A table with a REST API gives every row a key named id, so it cannot have a column of that name. Rename the column.' },
  K218: { kinds: 'error', about: 'An api entry is named in braces inside a description that cannot ask for it: a description of the server side, or one that is not the words of a webpart, of a when or of an on. It gives data to the browser.' },
  K219: { kinds: 'error', about: 'An api and a REST API stand in the project itself. In a library they are not built yet.' },
  K300: { kinds: 'warning', about: 'A name between `{ }` inside a description matches nothing that the place can see.' },
  K301: { kinds: 'warning', about: 'Something is empty: a description with no words, a form that nothing happens after, or a function that does nothing yet.' },
  K310: { kinds: 'unclear', about: 'The review could not read an intent from a human line. The line `unclear:` says why. A build stops here until the human line is written anew.' },
  K311: { kinds: 'info', about: 'A description has no intent line yet, or a text column has no pattern yet. The review writes it in stage 2.' },
  K320: { kinds: 'error', about: 'A description has no human line.' },
  K321: { kinds: 'error', about: 'A description has both an intent line and an `unclear` line.' },
  K322: { kinds: 'info', about: 'A description has more agent lines than the limit. The review joins lines or drops one.' },
  K323: { kinds: 'info', about: 'An agent line is longer than the limit. The review shortens it.' },
  K324: { kinds: 'error', about: 'The decisions file of a description has a name that is not allowed, or the file is not there.' },
  K325: { kinds: 'error', about: 'A description keeps its decisions both in agent lines and in a decisions file.' },
  K330: { kinds: 'warning', about: 'A description is not written in English.' },
  K340: { kinds: 'error', about: 'A setting of the type `secret` has a value in the source. A secret comes from the environment when the site runs.' },
  K400: { kinds: 'warning', about: 'Something needs a server, and the website has no decorator for the server side.' },
  K401: { kinds: 'warning', about: 'A database has no decorator that says which engine keeps it.' },
  K402: { kinds: 'hint, warning', about: 'A hint: no `@auth` says how people sign in, so the agent decides. A warning: the pages of a freedom-zone, api entry or function ask for a role that its own `@auth` does not, or, in existing code, Kavana did not build or check the sign-in.' },
  K403: { kinds: 'warning', about: 'A table has a REST API and no @auth: anyone who reaches the server can read, add, change and delete its rows. Put @auth above it to ask for sign-in.' },
  K404: { kinds: 'warning', about: 'Api entries have no @auth, and no page closes them: anyone who reaches the server can read what they give. Put @auth above it to ask for sign-in.' },
  K405: { kinds: 'warning', about: 'WebpartsCommon.DataTable gets no rows yet: it will show the columns of the table and stay empty. To show rows, describe a webpart of your own in words.' },
  K500: { kinds: 'hint', about: 'Something is declared and never used.' }
};
// <<< the messages

const THEME_KEYS = {
  primary: { type: 'color', doc: 'The main brand color. Identical in every build.' },
  secondary: { type: 'color', doc: 'A second brand color.' },
  accent: { type: 'color', doc: 'A color for highlights and calls to action.' },
  background: { type: 'color', doc: 'Page background.' },
  surface: { type: 'color', doc: 'Background of cards and panels.' },
  text: { type: 'color', doc: 'Main text color.' },
  muted: { type: 'color', doc: 'Color of secondary text.' },
  font: { type: 'text', doc: 'Font family for body text.' },
  headingFont: { type: 'text', doc: 'Font family for headings.' },
  radius: { type: 'number', doc: 'Corner radius, in pixels.' },
  mood: { type: 'words', doc: 'The design direction, in words. Three lines, like every description.' }
};

const BUILTIN_ACTIONS = {
  goto: { doc: 'Go to a page of this site.', params: [P('page', 'page', 'The page to open.')] },
  open: { doc: 'Open a web address.', params: [P('url', 'url', 'The address to open.')] },
  notify: { doc: 'Show the visitor a short message.', params: [P('message', 'text', 'What to say.')] }
};
const BUILTIN_VALUES = { now: { type: parseTypeStr('date'), doc: 'The moment this line runs.' } };
const TABLE_OPS = { add: 'Add one row. Give a value for every column: pass a matching data shape, name columns one by one, or both.' };

const KEYWORD_DOCS = {
  website: 'Declares the project: a website. It takes the place of main. Exactly one per project. Decorators above it pick the technology. Inside: theme, layout and pages.',
  page: 'Declares a page of the website. The webparts inside appear top to bottom, in the order written. Also the type of a value that refers to a page.',
  webpart: 'Declares a webpart: a function that builds one piece of a web page and hands it back. With one line inside, that line is what it hands back. With more lines, it ends with return. Inside a page or a webpart, webpart("...") builds one from your words.',
  role: 'Declares a role: a name for who may enter. Write it above what only that role may use: @auth(Owner). Nothing is built for a role by itself.',
  library: 'Makes this folder a library: its name, one sentence about it, and its version. A project takes it in with import.',
  'import': 'Takes a library into the project: its name, and the folder it is in. Everything that comes from it is written with its name in front: TeamOne.Cards(...).',
  'interface': 'Declares a contract: named signals with typed values. It says what can be said to a webpart, not what happens.',
  data: 'Declares the shape of a piece of data: its fields and their types.',
  database: 'Declares the database. Inside: its tables. The engine is chosen with a decorator such as @sqlite.',
  table: 'Declares a table of the database: its columns, their types, and what each one is for. Also the type of a value that refers to a table.',
  service: 'Declares a service: one shared connection to something outside, such as e-mail. It exposes functions. Use it with a dot: Email.send(...).',
  setting: 'A setting of a service. A setting of type secret has no value in the source.',
  'function': 'Declares a function that runs on the server. Its lines run in order, one after the other. Also the type of a value that refers to a function.',
  api: 'Declares a block of api entries: named pieces of data that the server gives back to the browser. Each entry is one function that reads the database and returns a value.',
  'var': 'Gives a name to something: a webpart on a page, or a piece of content.',
  theme: 'Design values of the site. Colors, fonts and radius are exact; mood is words.',
  layout: 'What surrounds every page. The word body marks where the page itself goes.',
  body: 'Inside layout: the place where the current page is shown.',
  'new': 'Optional. new webpart(...) and webpart(...) mean the same thing.',
  'return': 'Hands back the webpart that a webpart function built. Needed when the webpart has more than one line.',
  'implements': 'The webpart promises to handle every signal of the interface. Each signal needs an on line.',
  at: 'Sets the address of a page.',
  on: 'Handles a signal of an implemented interface: on signal(values) => what happens. on a + b handles both arriving together.',
  when: 'Words trigger structure: when { what happens, in words } => target.signal(...).',
  'true': 'Yes.',
  'false': 'No.'
};
// The words that stand where website stands (app words), and the word of a freedom-zone. Unlike the words above they are not
// reserved: the parser reads them only where a declaration starts (and freedom-zone also inside a page or a webpart), so that
// app stays an ordinary name everywhere else. That is why they are a table of their own and not part of KEYWORD_DOCS.
const PLACE_WORDS = {
  app: 'Declares the project as an app, in place of website. Words in brackets say more about it, such as for which devices: app("iPhone only") Name.',
  webapp: 'Declares the project as a web app, in place of website: it runs in the browser and can be put on the home screen.',
  'mobile-app': 'Declares the project as an app for phones, in place of website. Its pages are its screens.',
  'desktop-app': 'Declares the project as a program with its own window, in place of website. Its pages are its screens.',
  'freedom-zone': 'Free words for what Kavana has no word for, built in the language and with the tools that they name: freedom-zone Name { "what to build" }.'
};
// words of earlier drafts: say what replaced them
const OLD_WORDS = {
  part: "In a website the keyword is 'webpart'.",
  custom: "Write  webpart(...)  instead of custom(...).",
  customWebPart: "Write  webpart(...)  instead of customWebPart(...).",
  let: "Use 'var' to name a piece of content.",
  action: "Use 'function'. A function has lines that run in order.",
  store: "Declare a table inside a database:  database Name { table Rows { ... } }"
};
// A name from the source is looked up in these tables as it is written. A table without a prototype holds only
// its own names, so a webpart that is called constructor or toString is found in none of them.
function ownNamesOnly() { for (let i = 0; i < arguments.length; i++) Object.setPrototypeOf(arguments[i], null); }
ownNamesOnly(SCALARS, SPECIAL_TYPES, ENUMS, DATA_LIB, PARTS, WORD_KEYS, DECORATORS, GONE_DECORATORS, UNIT_TARGETS, THEME_KEYS, BUILTIN_ACTIONS, BUILTIN_VALUES, TABLE_OPS, KEYWORD_DOCS, PLACE_WORDS, OLD_WORDS);
// a map from names of the source to anything, for the same reason
function nameMap(o) { return Object.assign(Object.create(null), o || {}); }
const FONT_HINTS = ['Inter', 'Rubik', 'Heebo', 'Assistant', 'Fraunces', 'Playfair Display', 'IBM Plex Sans', 'Space Grotesk', 'Nunito', 'Lora'];

// ---------------------------------------------------------------- 2. LEXER
const KEYWORDS = new Set(['website', 'library', 'import', 'page', 'webpart', 'interface', 'data', 'database', 'table', 'service', 'setting', 'function', 'var', 'role', 'api',
  'theme', 'layout', 'body', 'new', 'return', 'implements', 'at', 'on', 'when', 'true', 'false']);
const DECL_KW = new Set(['website', 'library', 'import', 'webpart', 'interface', 'data', 'database', 'service', 'function', 'role', 'api']);

function dedent(s) {
  let lines = s.replace(/\r/g, '').split('\n');
  while (lines.length && !lines[0].trim()) lines.shift();
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  let min = Infinity;
  for (const l of lines) { if (!l.trim()) continue; const m = l.match(/^[ \t]*/)[0].length; if (m < min) min = m; }
  if (!isFinite(min)) min = 0;
  return lines.map(function (l) { return l.slice(min); }).join('\n');
}

function lex(src) {
  const toks = [], errs = [], comments = [];
  const n = src.length;
  let i = 0;
  function push(t, s, e, extra) {
    const tok = { t: t, s: s, e: e, v: src.slice(s, e) };
    if (extra) Object.assign(tok, extra);
    toks.push(tok);
    return tok;
  }
  const isIdStart = function (c) { return (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z') || c === '_'; };
  const isIdPart = function (c) { return isIdStart(c) || (c >= '0' && c <= '9'); };
  const isDigit = function (c) { return c >= '0' && c <= '9'; };
  const isHex = function (c) { return isDigit(c) || (c >= 'a' && c <= 'f') || (c >= 'A' && c <= 'F'); };
  while (i < n) {
    const c = src[i];
    if (c === ' ' || c === '\t' || c === '\r' || c === '\n') { i++; continue; }
    if (c === '/' && src[i + 1] === '/') {
      const s = i; while (i < n && src[i] !== '\n') i++;
      comments.push({ s: s, e: i }); continue;
    }
    if (c === '/' && src[i + 1] === '*') {
      const s = i; const end = src.indexOf('*/', i + 2);
      i = end < 0 ? n : end + 2;
      comments.push({ s: s, e: i, block: true, open: end < 0 }); continue;
    }
    if (c === '"') {
      const s = i;
      if (src.startsWith('"""', i)) {
        const end = src.indexOf('"""', i + 3);
        if (end < 0) {
          errs.push({ s: s, e: s + 3, msg: 'This """ text is never closed. Add """ where it ends.' });
          push('str', s, n, { val: dedent(src.slice(s + 3)), open: true, multi: true, vs: s + 3, ve: n });
          i = n;
        } else {
          push('str', s, end + 3, { val: dedent(src.slice(s + 3, end)), multi: true, vs: s + 3, ve: end });
          i = end + 3;
        }
        continue;
      }
      // The folder of an import line is read as it is written: a backslash there separates folders, as in a path
      // of Windows, and escapes nothing. It is the text that stands right after  import Name from
      const k = toks.length;
      const asWritten = k >= 2 && toks[k - 1].v === 'from' && (toks[k - 2].v === 'import' || (k >= 3 && toks[k - 3].v === 'import'));
      i++;
      let val = '', closed = false;
      while (i < n) {
        const d = src[i];
        if (d === '\n') break;
        // \" is a quote, \\ is a backslash and \n is a new line. A backslash before any other character stays a
        // backslash, so \d+ and C:\temp are read as they are written (ט31).
        if (!asWritten && d === '\\' && i + 1 < n && (src[i + 1] === '"' || src[i + 1] === '\\' || src[i + 1] === 'n')) { val += src[i + 1] === 'n' ? '\n' : src[i + 1]; i += 2; continue; }
        if (d === '"') { closed = true; i++; break; }
        val += d; i++;
      }
      if (!closed) errs.push({ s: s, e: i, msg: 'This text is never closed. Add a " at the end.' });
      push('str', s, i, { val: val, open: !closed, vs: s + 1, ve: closed ? i - 1 : i });
      continue;
    }
    if (c === '#') {
      let j = i + 1; while (j < n && isHex(src[j])) j++;
      const len = j - i - 1;
      const clean = (len === 3 || len === 4 || len === 6 || len === 8) && !(j < n && isIdPart(src[j]));
      if (!clean) {
        while (j < n && isIdPart(src[j])) j++;
        errs.push({ s: i, e: Math.max(j, i + 1), msg: 'Not a color. Write #RGB, #RRGGBB or #RRGGBBAA, for example #FFD93D.' });
        push('color', i, Math.max(j, i + 1), { bad: true });
      } else push('color', i, j);
      i = Math.max(j, i + 1);
      continue;
    }
    if (isDigit(c) || (c === '-' && isDigit(src[i + 1] || ''))) {
      let j = i + 1; while (j < n && isDigit(src[j])) j++;
      if (src[j] === '.' && isDigit(src[j + 1] || '')) { j++; while (j < n && isDigit(src[j])) j++; }
      push('num', i, j); i = j; continue;
    }
    if (isIdStart(c)) {
      let j = i + 1; while (j < n && isIdPart(src[j])) j++;
      // mobile-app, desktop-app and freedom-zone are one word each (web-app and capitals too, so that the parser can name the
      // right word). Before, a - in front of a letter stood in no source that passes, so no such source reads differently.
      if (src[j] === '-') {
        const m = /^-(app|zone)(?![A-Za-z0-9_])/i.exec(src.slice(j, j + 6));
        if (m && (m[1].toLowerCase() === 'zone' ? /^freedom$/i : /^(mobile|desktop|web)$/i).test(src.slice(i, j))) j += m[0].length;
      }
      const v = src.slice(i, j);
      push(KEYWORDS.has(v) ? 'kw' : 'id', i, j); i = j; continue;
    }
    const two = src.substr(i, 2);
    if (two === '=>' || two === '->') { push('p', i, i + 2); i += 2; continue; }
    if ('{}()[],;:.=+@?'.indexOf(c) >= 0) { push('p', i, i + 1); i++; continue; }
    let j = i + 1;
    while (j < n && !/[\s"#{}()\[\],;:.=+@?\/A-Za-z0-9_-]/.test(src[j])) j++;
    errs.push({ s: i, e: j, msg: "Unexpected text '" + src.slice(i, j) + "'. Words in a human language go inside quotes." });
    i = j;
  }
  return { toks: toks, errs: errs, comments: comments };
}

// ---------------------------------------------------------------- 3. PARSER
// Tolerant recursive descent: never throws, always makes progress, returns a partial tree.
// The marks that a merge leaves in a file where two versions of the same lines met and nobody has chosen yet:
// a line that starts with <<<<<<<, and after it a line that starts with >>>>>>>. { s, e } of the first mark, or null.
function conflictMark(text) {
  const src = String(text === undefined || text === null ? '' : text);
  const open = /^<{7}(?![^ \t\r\n])[^\r\n]*/m.exec(src);
  if (!open) return null;
  return /^>{7}(?![^ \t\r\n])/m.test(src.slice(open.index + open[0].length)) ? { s: open.index, e: open.index + open[0].length } : null;
}
// what the check says about them: who is the user's to choose is never chosen by a tool or by an agent
const CONFLICT_RULE = 'Which version stays is for the user to say, and for nobody else: an agent that meets this shows the user both versions and asks. Until the marks are gone, no other error is reported.';
function parse(src) {
  const L = lex(src);
  const toks = L.toks;
  const diags = L.errs.map(function (e) { return { s: e.s, e: Math.max(e.e, e.s + 1), sev: 'error', code: 'K001', msg: e.msg }; });
  const EOF = { t: 'eof', s: src.length, e: src.length, v: '' };
  let p = 0;
  const peek = function (k) { return toks[p + (k || 0)] || EOF; };
  const next = function () { return p < toks.length ? toks[p++] : EOF; };
  const last = function () { return toks[p - 1] || toks[toks.length - 1] || EOF; };
  const lastEnd = function () { return p > 0 ? toks[p - 1].e : 0; };
  const isP = function (v, k) { const t = peek(k); return t.t === 'p' && t.v === v; };
  const isKw = function (v, k) { const t = peek(k); return t.t === 'kw' && t.v === v; };
  const isId = function (v, k) { const t = peek(k); return t.t === 'id' && t.v === v; };
  const isName = function (k) { const t = peek(k); return t.t === 'id' || t.t === 'kw'; };
  const eof = function () { return peek().t === 'eof'; };
  // b stands in the line where a ends. A line that stops early is reported on its last word, and not on whatever
  // the next line starts with.
  const sameLine = function (a, b) { return b.t !== 'eof' && src.slice(a.e, b.s).indexOf('\n') < 0; };
  // freedom zone, written in two words before { , a text, or a name and { , is read as one word, so that the error and the fix
  // of freedomzone meet it.
  for (let i = 0; i + 2 < toks.length; i++) {
    const a = toks[i], b = toks[i + 1], c = toks[i + 2], d = toks[i + 3] || EOF;
    const opens = function (t) { return t.t === 'p' && t.v === '{'; };
    if (a.t === 'id' && a.v.toLowerCase() === 'freedom' && b.t === 'id' && b.v.toLowerCase() === 'zone' && sameLine(a, b) && (opens(c) || c.t === 'str' || (c.t === 'id' && opens(d)))) toks.splice(i, 2, { t: 'id', v: src.slice(a.s, b.e), s: a.s, e: b.e });
  }
  function err(tok, msg, fix) {
    const t = tok.t === 'eof' ? last() : tok;
    const s = tok.t === 'eof' ? Math.max(t.e - 1, 0) : t.s;
    diags.push({ s: s, e: Math.max(t.e, s + 1), sev: 'error', code: 'K001', msg: msg, fix: fix || null });
  }
  function expectP(v, ctx) {
    if (isP(v)) return next();
    if (p > 0) { const l = toks[p - 1]; diags.push({ s: Math.max(l.e - 1, l.s), e: l.e, sev: 'error', code: 'K001', msg: "Expected '" + v + "' " + (ctx || '') + '.' }); }
    else err(peek(), "Expected '" + v + "' " + (ctx || '') + '.');
    return null;
  }
  function skipSeps() { while (isP(';') || isP(',')) next(); }
  function nameTok(what) {
    if (peek().t === 'id') return next();
    if (peek().t === 'kw') { err(peek(), "'" + peek().v + "' is a reserved word and cannot be used as " + what + '.'); return null; }
    err(peek(), 'Expected ' + what + '.');
    return null;
  }
  // webpart Name ... declares a webpart;  webpart("...")  builds one from words
  const isFromWords = function (k) { k = k || 0; return isKw('webpart', k) && isP('(', k + 1); };
  const startsDecl = function () { const t = peek(); return (t.t === 'kw' && DECL_KW.has(t.v) && !isFromWords()) || startsPlaceDecl(); };
  // a name, or a name with its library in front, followed by (
  const isCallStart = function (k) { k = k || 0; return peek(k).t === 'id' && (isP('(', k + 1) || (isP('.', k + 1) && peek(k + 2).t === 'id' && isP('(', k + 3))); };
  // ---- the app words and freedom-zone (PLACE_WORDS). mobile_app, Webapp and the like are read as the word that they mean,
  // with an error and a fix.
  const PLACE_SPELLED = new Map([['app', 'app'], ['webapp', 'webapp'], ['mobileapp', 'mobile-app'], ['desktopapp', 'desktop-app'], ['freedomzone', 'freedom-zone']]);
  const spelledPlace = function (t) { return t.t === 'id' ? PLACE_SPELLED.get(t.v.toLowerCase().replace(/[-_ \t]/g, '')) || null : null; };
  // Such a word at the start of a declaration, or null: before a name, ( or {. A word with - is never a name.
  const placeAt = function () {
    const t = peek(), w = spelledPlace(t);
    if (!w) return null;
    const n = peek(1);
    return t.v.indexOf('-') >= 0 || n.t === 'id' || (n.t === 'kw' && !DECL_KW.has(n.v)) || isP('(', 1) || isP('{', 1) || (w === 'freedom-zone' && n.t === 'str') ? w : null;
  };
  // freedom-zone where a line builds something. A webpart of the user may be called freedom_zone, so that spelling is read
  // as the word only before {.
  const zoneHere = function (k) {
    k = k || 0;
    return spelledPlace(peek(k)) === 'freedom-zone' && (peek(k).v === 'freedom-zone' || /\s/.test(peek(k).v) || isP('{', k + 1) || (peek(k + 1).t === 'id' && isP('{', k + 2)));
  };
  // the blank that a line starts with, and whether a token is the first of its line
  const indentOf = function (t) { return /^[ \t]*/.exec(src.slice(src.lastIndexOf('\n', t.s - 1) + 1))[0].length; };
  const firstOfLine = function (t) { return src.slice(src.lastIndexOf('\n', t.s - 1) + 1, t.s).trim() === ''; };
  const isNameAt = function (k) { return peek(k).t === 'id' && peek(k).v.indexOf('-') < 0; };
  // An app word or a named freedom-zone that starts a declaration. The words are not reserved, so it takes the exact word at the
  // left edge and the whole form: an app by { , by its name and { or ( , or by words and then a name and { , or only { where what
  // a website holds follows (a webpart may be called app and take children); a zone by its name and { . Where a body still
  // runs, this says that its } is missing.
  function startsPlaceDecl() {
    const t = peek(), w = spelledPlace(t);
    if (!w || t.v !== w || !firstOfLine(t) || indentOf(t) !== 0) return false;
    if (w === 'freedom-zone') return isNameAt(1) && isP('{', 2);
    if (isP('{', 1)) return true;
    if (isNameAt(1) && sameLine(t, peek(1))) return isP('{', 2) || isP('(', 2);
    if (!isP('(', 1) || !(peek(2).t === 'str' || isP('{', 2))) return false;
    let k = 2;
    for (let depth = 0; peek(k).t !== 'eof' && (depth || !isP(')', k)); k++) depth += isP('(', k) || isP('{', k) ? 1 : isP(')', k) || isP('}', k) ? -1 : 0;
    if (isNameAt(k + 1)) return isP('{', k + 2);
    return isP('{', k + 1) && (isKw('page', k + 2) || isKw('theme', k + 2) || isKw('layout', k + 2) || isP('@', k + 2));
  }
  // inside a body, a freedom-zone with a name that is not indented deeper than the line of the body's { is a declaration of
  // its own: the } before it is missing. Inside a zone, which holds no zone, one with no name says the same.
  const zoneBeside = function (open, unnamed) { const t = peek(); return spelledPlace(t) === 'freedom-zone' && firstOfLine(t) && ((isNameAt(1) && isP('{', 2)) || (!!unnamed && isP('{', 1))) && indentOf(t) <= indentOf(open); };
  // the same for what a website holds, after a zone inside it:  page Name,  layout {,  theme {  and a decorator
  const partBeside = function (open) { const t = peek(); return firstOfLine(t) && indentOf(t) <= indentOf(open) && ((isKw('page') && isNameAt(1)) || ((isKw('layout') || isKw('theme')) && isP('{', 1)) || isP('@')); };
  // asWord is how the editor knows that this id is a word of the language here
  const markPlace = function (t, w) {
    t.asWord = true;
    if (t.v !== w) err(t, 'The word is written ' + w + (t.v.toLowerCase() === w ? ', in small letters.' : '.'), { type: 'replace', s: t.s, e: t.e, text: w, title: 'Change to ' + w });
  };
  const startsTopVar = function () { return isKw('var') && peek(1).t === 'id' && (isP(':', 2) || (isP('=', 2) && !isCallStart(3) && !isKw('new', 3) && !isFromWords(3) && !zoneHere(3))); };
  const isWordsStart = function (k) { k = k || 0; const a = peek(k + 1); return isP('{', k) && a.t === 'id' && WORD_KEYS[a.v] !== undefined && isP(':', k + 2); };
  const strNode = function (t) { return { kind: 'str', value: t.val, tok: t, s: t.s, e: t.e }; };
  // names that earlier drafts used for a webpart built from words, and the word webpart with a capital letter
  const isOldCustom = function (tok) { return tok.t === 'id' && (tok.v === 'custom' || /^custom_?webpart$/i.test(tok.v) || tok.v.toLowerCase() === CUSTOM_CLASS); };

  // ---- words: what the human said, the intent, what the agent added
  function parseWordsEntries(node) {
    while (!isP('}') && !eof()) {
      if (isP(',') || isP(';')) { next(); continue; }
      if (startsDecl() || isP(')') || isP(']')) break;
      const st = p;
      if (peek().t === 'id' || peek().t === 'kw') {
        const k = next(); let v = null, file = null;
        if (expectP(':', "after '" + k.v + "'")) {
          if (peek().t === 'str') v = strNode(next());
          else if (k.v === 'agent' && isId('decisions') && isP('(', 1)) {
            // agent: decisions("file")  the decisions of a very large webpart are kept in a file
            const dk = next(); next();
            if (peek().t === 'str') { const ft = next(); file = { value: ft.val, tok: ft, s: dk.s, e: ft.e }; } else err(peek().t === 'eof' ? dk : peek(), 'decisions( is followed by the name of the file, in quotes.');
            const close = expectP(')', 'to close decisions(');
            if (file && close) file.e = close.e;
          }
          else err(peek().t === 'eof' ? k : peek(), "'" + k.v + "' is followed by text in quotes.");
        }
        node.entries.push({ key: k.v, keyTok: k, value: v, file: file });
        if (WORD_KEYS[k.v] === undefined) err(k, "A description has the lines human, intent and agent. '" + k.v + "' is not one of them.");
        else if (k.v === 'agent') {
          // one decision on each agent line
          if (file) { if (node.decisions) err(k, 'A description names one decisions file.'); else node.decisions = file; }
          else { const a = v || { kind: 'str', value: '', tok: null, s: k.s, e: k.e }; a.keyTok = k; node.agents.push(a); if (!node.agent) node.agent = a; }
        }
        else if (node[k.v]) err(k, "'" + k.v + "' appears twice.");
        else node[k.v] = v || { kind: 'str', value: '', tok: null, s: k.s, e: k.e };
      } else err(peek(), 'Expected one of the lines of a description: human, intent or agent.');
      if (p === st) next();
    }
  }
  // a text in the place of a description: a description of one line, the human line
  function shortWords(h) { return { kind: 'words', short: true, human: h, intent: null, agent: null, agents: [], decisions: null, unclear: null, entries: [], s: h.s, e: h.e, closed: true }; }
  function parseWords() {
    const t = peek();
    if (t.t === 'str') { next(); return shortWords(strNode(t)); }
    const open = next();
    const node = { kind: 'words', short: false, human: null, intent: null, agent: null, agents: [], decisions: null, unclear: null, entries: [], s: open.s, e: open.e, closed: false };
    parseWordsEntries(node);
    const close = expectP('}', 'to close the description');
    node.e = close ? close.e : lastEnd(); node.closed = !!close;
    return node;
  }

  // ---- values
  function parseValue() {
    const t = peek();
    if (isWordsStart()) return parseWords();
    if (t.t === 'str') { next(); return strNode(t); }
    if (t.t === 'num') { next(); return { kind: 'num', value: Number(t.v), s: t.s, e: t.e }; }
    if (t.t === 'color') { next(); return { kind: 'color', value: t.v, bad: !!t.bad, s: t.s, e: t.e }; }
    if (t.t === 'kw' && (t.v === 'true' || t.v === 'false')) { next(); return { kind: 'bool', value: t.v === 'true', s: t.s, e: t.e }; }
    if (isP('[')) return parseList();
    if (isP('{')) return parseObject();
    if (t.t === 'id') return parseRef();
    err(t, 'Expected a value here.');
    return null;
  }
  function parseRef() {
    const first = next();
    const path = [{ name: first.v, s: first.s, e: first.e }];
    let dangling = false;
    while (isP('.')) {
      next();
      if (isName()) { const t = next(); path.push({ name: t.v, s: t.s, e: t.e }); }
      else { dangling = true; err(last(), 'Expected a name after the dot.'); break; }
    }
    return { kind: 'ref', path: path, dangling: dangling, s: first.s, e: lastEnd() };
  }
  function parseList() {
    const open = next(); const items = [];
    while (!isP(']') && !eof()) {
      if (isP(',')) { next(); continue; }
      if (isP(')') || isP('}') || startsDecl()) break;
      const st = p; const v = parseValue();
      if (v) items.push(v);
      if (p === st) next();
    }
    const close = expectP(']', 'to close the list');
    return { kind: 'list', items: items, s: open.s, e: close ? close.e : lastEnd(), closed: !!close };
  }
  function parseObject() {
    const open = next(); const entries = [];
    while (!isP('}') && !eof()) {
      if (isP(',') || isP(';')) { next(); continue; }
      const keyed = isName() && isP(':', 1);
      if (!keyed && (isP(')') || isP(']') || startsDecl())) break;
      const st = p;
      if (isName()) {
        const k = next(); let v = null;
        if (expectP(':', "after '" + k.v + "'")) v = parseValue();
        entries.push({ key: k.v, keyTok: k, value: v });
      } else { err(peek(), 'Expected a field name, like  title: "..."'); }
      if (p === st) next();
    }
    const close = expectP('}', 'to close the object');
    return { kind: 'obj', entries: entries, s: open.s, e: close ? close.e : lastEnd(), closed: !!close };
  }

  // ---- shared pieces
  function parseArgs() {
    const open = next(); const args = [];
    while (!isP(')') && !eof()) {
      if (isP(',')) { next(); continue; }
      const named = isName() && isP(':', 1);
      if (!named && (isP('}') || isP('=>') || startsDecl() || isKw('on') || isKw('when') || isKw('page') || isKw('return') || isKw('var'))) break;
      const st = p;
      let nm = null;
      if (named) { nm = next(); next(); }
      const value = (isP(',') || isP(')')) ? (err(peek(), 'Expected a value' + (nm ? " for '" + nm.v + "'" : '') + '.'), null) : parseValue();
      args.push({ name: nm ? nm.v : null, nameTok: nm, value: value, s: nm ? nm.s : (value ? value.s : peek().s), e: lastEnd() });
      if (p === st) next();
    }
    const close = expectP(')', 'to close the list of values');
    return { args: args, s: open.s, e: close ? close.e : lastEnd(), closed: !!close };
  }
  function parseType() {
    const t = peek();
    if (!(t.t === 'id' || (t.t === 'kw' && (t.v === 'page' || t.v === 'function' || t.v === 'table')))) { err(t, 'Expected a type, such as text, number or the name of a data shape.'); return null; }
    next();
    const ty = { name: t.v, lib: null, base: t.v, list: false, optional: false, s: t.s, e: t.e, baseS: t.s };
    if (t.t === 'id' && isP('.')) {
      next();
      if (peek().t === 'id') { const b = next(); ty.lib = t.v; ty.base = b.v; ty.name = t.v + '.' + b.v; ty.baseS = b.s; }
      else { ty.lib = t.v; ty.base = ''; ty.name = t.v + '.'; ty.baseS = lastEnd(); err(last(), 'Expected the name of a data shape after the dot.'); }
    }
    ty.nameE = lastEnd();
    if (isP('[') && isP(']', 1)) { next(); next(); ty.list = true; }
    if (isP('?')) { next(); ty.optional = true; }
    ty.e = lastEnd();
    return ty;
  }
  function parseParams() {
    const open = next(); const params = [];
    while (!isP(')') && !eof()) {
      if (isP(',')) { next(); continue; }
      const typed = isName() && isP(':', 1);
      if (!typed && (isP('{') || isP('}') || isP('=>') || startsDecl())) break;
      const st = p;
      if (isName()) {
        const nm = next(); let type = null, def = null;
        if (expectP(':', "after '" + nm.v + "' (write  " + nm.v + ': type)')) type = parseType();
        if (isP('=')) { next(); def = parseValue(); }
        params.push({ name: nm.v, nameTok: nm, type: type, def: def, s: nm.s, e: lastEnd() });
      } else err(peek(), 'Expected a named value, like  name: text');
      if (p === st) next();
    }
    const close = expectP(')', 'to close the list');
    return { params: params, s: open.s, e: close ? close.e : lastEnd() };
  }
  function parseDecorators() {
    const out = [];
    while (isP('@')) {
      const at = next();
      if (peek().t !== 'id' && peek().t !== 'kw') { err(at, 'Expected a decorator name after @, such as @vue.'); continue; }
      const nm = next();
      const d = { name: nm.v, nameTok: nm, args: [], s: at.s, e: nm.e };
      if (isP('(')) { const a = parseArgs(); d.args = a.args; d.e = a.e; }
      out.push(d);
    }
    return out;
  }
  // @auth where it closes nothing: above what nothing asks who may use it (theme, layout, data, var, interface), or with
  // nothing below it. It is never dropped without a word (K032). The fix takes it out, with its line when nothing else
  // stands there. where: where it stands. more: where it would close what was probably meant.
  function idleAuth(decs, where, more) {
    decs.forEach(function (d) {
      if (d.name !== 'auth') return;
      const ls = src.lastIndexOf('\n', d.s - 1) + 1, nl = src.indexOf('\n', d.e), le = nl < 0 ? src.length : nl;
      let s = d.s, e = d.e;
      if (/^[ \t\r]*$/.test(src.slice(e, le))) { while (s > ls && /[ \t]/.test(src[s - 1])) s--; if (s === ls && nl >= 0) e = nl + 1; }
      else while (/[ \t]/.test(src[e])) e++;
      diags.push({ s: d.s, e: d.e, sev: 'warning', code: 'K032', msg: "'@auth' " + where + ' closes nothing. Write it above what only signed-in visitors may use, such as a page, an api entry or a function' + (more || '') + '. Or delete it.',
        fix: { type: 'replace', s: s, e: e, text: '', title: "Delete '@auth'" } });
    });
  }
  function parseCall() {
    const ref = parseRef();
    const call = { kind: 'call', path: ref.path, args: [], s: ref.s, e: ref.e, hasArgs: false, dangling: ref.dangling };
    if (isP('(')) { const a = parseArgs(); call.args = a.args; call.argsS = a.s; call.argsE = a.e; call.argsClosed = a.closed; call.e = a.e; call.hasArgs = true; }
    else if (!ref.dangling) err(last(), "Expected '(' after '" + ref.path.map(function (x) { return x.name; }).join('.') + "'.");
    return call;
  }

  // ---- actions (right-hand side of =>)
  function parseAct() {
    const t = peek();
    if (t.t === 'str' || isWordsStart()) return parseWords();
    if (isP('{')) {
      const open = next(); const acts = [];
      while (!isP('}') && !eof()) {
        skipSeps(); if (isP('}') || eof() || startsDecl()) break;
        const st = p; const a = parseAct(); if (a) acts.push(a);
        if (p === st) next();
      }
      const close = expectP('}', 'to close the block');
      return { kind: 'actblock', acts: acts, s: open.s, e: close ? close.e : lastEnd() };
    }
    if (t.t === 'id') return parseCall();
    err(t, 'Expected what happens after =>: a description in words, or a call such as controls.pressUp(...).');
    return null;
  }

  // ---- statements
  function parseBlock(what) {
    if (!isP('{')) { expectP('{', 'to open ' + what); return null; }
    const open = next(); const stmts = [];
    let closedEarly = false;
    while (!isP('}') && !eof()) {
      skipSeps(); if (isP('}') || eof()) break;
      if (startsDecl() || isKw('page') || isKw('theme') || isKw('layout') || startsTopVar() || zoneBeside(open)) { closedEarly = true; break; }
      const st = p; const s = parseStmt();
      if (s) stmts.push(s);
      if (p === st) { err(peek(), "'" + peek().v + "' cannot start a line here."); next(); }
    }
    let close = null;
    if (closedEarly) diags.push({ s: open.s, e: open.e, sev: 'error', code: 'K001', msg: "This '{' is never closed. Add '}' before '" + peek().v + "'." });
    else close = expectP('}', 'to close ' + what);
    return { stmts: stmts, s: open.s, e: close ? close.e : lastEnd(), closed: !!close };
  }
  function parseCustom(bind, startTok) {
    // webpart ( words ), with or without 'new' in front      |  earlier forms: customWebPart ( ... ), custom ( "..." )
    const nm = next();
    const node = { kind: 'custom', words: null, bind: bind, s: bind ? bind.s : startTok.s, e: nm.e, kwTok: startTok, nameTok: nm, hasArgs: false };
    if (nm.t !== 'kw') err(nm, nm.v === 'custom' ? OLD_WORDS.custom : nm.v.toLowerCase() === CUSTOM_CLASS ? 'The word is written ' + CUSTOM_CLASS + ', in small letters.' : OLD_WORDS.customWebPart, { type: 'replace', s: nm.s, e: nm.e, text: CUSTOM_CLASS, title: 'Change to ' + CUSTOM_CLASS });
    if (!expectP('(', 'after ' + CUSTOM_CLASS + ': give it a description')) return node;
    node.hasArgs = true; node.argsS = lastEnd() - 1;
    if (peek().t === 'str' || isWordsStart()) node.words = parseWords();
    else if (!isP(')')) err(peek(), CUSTOM_CLASS + ' takes one thing: a description, as text in quotes or as { human: ..., intent: ..., agent: ... }.');
    while (!isP(')') && !eof() && !isP('}') && !startsDecl() && peek().t !== 'kw') { err(peek(), CUSTOM_CLASS + " takes only one description. Remove '" + peek().v + "'."); next(); }
    const close = expectP(')', 'to close ' + CUSTOM_CLASS + '(');
    node.argsClosed = !!close; node.argsE = lastEnd();
    node.e = lastEnd();
    return node;
  }
  function parseUse(bind) {
    // Name(...)   |   Library.Name(...)
    const first = next(); let nm = first, lib = null;
    if (isP('.')) {
      next(); lib = first;
      if (peek().t === 'id') nm = next();
      else { err(last(), "Expected the name of a webpart after '" + first.v + ".'"); return { kind: 'use', name: null, nameTok: null, lib: lib.v, libTok: lib, bind: bind, args: [], block: null, s: bind ? bind.s : first.s, e: lastEnd(), hasArgs: false }; }
    }
    const node = { kind: 'use', name: nm.v, nameTok: nm, lib: lib ? lib.v : null, libTok: lib, bind: bind, args: [], block: null, s: bind ? bind.s : first.s, e: nm.e, hasArgs: false };
    if (isP('(')) { const a = parseArgs(); node.args = a.args; node.argsS = a.s; node.argsE = a.e; node.argsClosed = a.closed; node.e = a.e; node.hasArgs = true; }
    else { err(nm, "Expected '(' after '" + nm.v + "'. To use a webpart write  " + nm.v + '(...)'); return node; }
    if (isP('{')) { node.block = parseBlock('the children of ' + nm.v); if (node.block) node.e = node.block.e; }
    return node;
  }
  // The words of a freedom-zone stand in braces: one text in quotes, or the lines of a description, as the review writes
  // them. The words keep the braces: a tool that writes the description anew replaces the whole of { }.
  function parseZoneBody(node, head) {
    const says = 'The words of a freedom-zone stand in braces, in quotes:  ' + head + ' { "what to build" }';
    const braced = function (w, s, e, closed) { node.hasArgs = true; node.argsS = s; node.argsE = e; node.argsClosed = closed; if (w) w.braces = { s: s, e: e }; node.words = w; };
    if (isWordsStart()) { const w = parseWords(); w.isBody = true; braced(w, w.s, w.e, w.closed); return; }
    // words outside the braces, before them or before the name:  freedom-zone Adder "what" { }   freedom-zone("what") Adder { }
    // and a name that was written in quotes:  freedom-zone "Adder" { }. A fix moves words into empty braces only: what braces
    // hold is never thrown away.
    const paren = isP('(') && peek(1).t === 'str' && isP(')', 2), n = paren ? 3 : 1, words = peek(paren ? 1 : 0);
    if (words.t === 'str') {
      const name = isNameAt(n) && sameLine(peek(n - 1), peek(n)) ? peek(n) : null;
      if (name || isP('{', n)) {
        if (!paren && !name && node.kind === 'zone' && !node.name && /^[\p{L}_][\p{L}\p{N}_]*$/u.test(words.val)) {
          next();
          diags.push({ s: words.s, e: words.e, sev: 'error', code: 'K001', msg: 'A name is written without quotes:  freedom-zone ' + words.val + ' { "what to build" }', fix: { type: 'replace', s: words.s, e: words.e, text: words.val, title: 'Take the quotes off the name' } });
          parseZoneBody(node, 'freedom-zone ' + words.val);
          return;
        }
        const from = lastEnd(), first = peek(), to = peek(n - 1);
        for (let i = 0; i < n; i++) next();
        if (name) { next(); if (node.kind === 'zone' && !node.name) { node.name = name.v; node.nameTok = name; } }
        // a zone inside a page takes no name: its fix drops the name with the words
        const drop = { s: from, e: name && node.kind !== 'zone' ? name.e : to.e, text: '' }, quoted = src.slice(words.s, words.e);
        const fault = { s: first.s, e: to.e, sev: 'error', code: 'K001', msg: 'The words of a freedom-zone stand in braces' + (node.kind === 'zone' ? ', after its name:  freedom-zone ' + (node.name || 'Name') + ' ' : ':  freedom-zone ') + '{ "what to build" }', fix: null };
        diags.push(fault);
        if (!isP('{')) {   // a name and no braces
          const after = drop.e === name.e ? [{ s: from, e: name.e, text: ' { ' + quoted + ' }' }] : [drop, { s: name.e, e: name.e, text: ' { ' + quoted + ' }' }];
          fault.fix = { type: 'edits', title: 'Put the words in braces', edits: after };
          braced(shortWords(strNode(words)), first.s, to.e, true);
          return;
        }
        if (isP('}', 1)) {   // empty braces take the words; what else stands between them stays
          const open = next(), close = next();
          fault.fix = { type: 'edits', title: 'Put the words in the braces', edits: [drop, { s: open.e, e: open.e, text: ' ' + quoted + (close.s === open.e ? ' ' : '') }] };
          braced(shortWords(strNode(words)), open.s, close.e, true);
          return;
        }
        parseZoneBody(node, 'freedom-zone' + (node.name ? ' ' + node.name : ''));
        return;
      }
    }
    if (peek().t === 'str') {
      const t = next();
      diags.push({ s: t.s, e: t.e, sev: 'error', code: 'K001', msg: says, fix: { type: 'replace', s: t.s, e: t.e, text: '{ ' + src.slice(t.s, t.e) + ' }', title: 'Put the words in braces' } });
      braced(shortWords(strNode(t)), t.s, t.e, true);
      return;
    }
    if (isP('(') && peek(1).t === 'str' && isP(')', 2)) {
      const open = next(), t = next(), close = next();
      diags.push({ s: open.s, e: close.e, sev: 'error', code: 'K001', msg: says, fix: { type: 'edits', title: 'Use braces', edits: [{ s: open.s, e: open.e, text: ' {' }, { s: close.s, e: close.e, text: '}' }] } });
      braced(shortWords(strNode(t)), open.s, close.e, true);
      return;
    }
    if (!isP('{')) { expectP('{', 'after ' + head + ': write what to build in quotes between { and }'); return; }
    const open = next();
    let w = null;
    skipSeps();
    if (peek().t === 'str') { w = shortWords(strNode(next())); skipSeps(); }
    if (!isP('}') && !eof() && !zoneBeside(open, true) && !partBeside(open)) {
      // text without quotes, or a second text: one error, and the rest up to the closing brace is passed over
      const first = peek();
      let depth = 0, end = -1;
      for (let k = p; k < toks.length && end < 0; k++) {
        if (toks[k].t === 'p' && toks[k].v === '{') depth++;
        else if (toks[k].t === 'p' && toks[k].v === '}') { if (!depth) end = k; else depth--; }
      }
      // after the text, a word of the language, a decorator or a declaration means that the } is missing, and expectP below says so
      if (w ? !(first.t === 'kw' || isP('@') || startsDecl()) : end >= 0 || !startsDecl()) {
        const inner = end < 0 ? '' : src.slice(open.e, toks[end].s).trim();
        const quote = !w && inner && inner.indexOf('"""') < 0;
        err(first, w ? 'A freedom-zone holds one text. Write its words as one text, on several lines between """ and """.' : says,
          quote ? { type: 'replace', s: open.e, e: toks[end].s, text: /["\\\n]/.test(inner) ? ' """\n' + inner + '\n""" ' : ' "' + inner + '" ', title: 'Put the words in quotes' } : null);
        if (end >= 0) p = end;
        else while (!eof() && !startsDecl()) next();
        if (!w) { expectP('}', 'to close the freedom-zone'); return; }   // said already: not also that it has no words
      }
    }
    const close = expectP('}', 'to close the freedom-zone');
    // a zone that is not closed and has no words says one thing: that it is not closed
    if (close || w) braced(w, open.s, close ? close.e : lastEnd(), !!close);
  }
  // freedom-zone { "..." } inside a page, a webpart or a layout: a webpart built from words, with zone: true
  function parseZoneHere(bind) {
    const kw = next();
    markPlace(kw, 'freedom-zone');
    const node = { kind: 'custom', zone: true, words: null, bind: bind, s: bind ? bind.s : kw.s, e: kw.e, kwTok: kw, nameTok: kw, hasArgs: false };
    if (peek().t === 'id' && isP('{', 1)) { const nm = next(); err(nm, "A freedom-zone inside a page or a webpart takes no name. Remove '" + nm.v + "'.", { type: 'replace', s: kw.e, e: nm.e, text: '', title: "Remove '" + nm.v + "'" }); }
    parseZoneBody(node, 'freedom-zone');
    node.e = lastEnd();
    return node;
  }
  function parseWexpr(bind) {
    // a webpart expression: webpart(...)  |  new webpart(...)  |  freedom-zone { ... }  |  Name(...) [ { children } ]  |  Library.Name(...) [ { children } ]
    if (isKw('new')) {
      const nw = next();
      if (zoneHere()) { err(nw, "'new' goes only before " + CUSTOM_CLASS + '(...).', { type: 'replace', s: nw.s, e: peek().s, text: '', title: "Remove 'new'" }); return parseZoneHere(bind); }
      if (isFromWords() || (isOldCustom(peek()) && !isP('.', 1))) return parseCustom(bind, nw);
      if (peek().t !== 'id') { err(nw, 'Expected ' + CUSTOM_CLASS + '(...) after new.'); return null; }
      err(nw, "'new' goes only before " + CUSTOM_CLASS + '(...). Other webparts are called like functions:  ' + peek().v + '(...)', { type: 'replace', s: nw.s, e: peek().s, text: '', title: "Remove 'new'" });
      return parseUse(bind);
    }
    if (isFromWords()) return parseCustom(bind, peek());
    if (zoneHere()) return parseZoneHere(bind);
    if (isOldCustom(peek()) && isP('(', 1)) return parseCustom(bind, peek());
    if (peek().t === 'id') return parseUse(bind);
    return null;
  }
  function parseStmt() {
    if (isKw('on')) return parseOn();
    if (isKw('when')) return parseWhen();
    if (isKw('body')) { const t = next(); return { kind: 'body', s: t.s, e: t.e }; }
    if (isP('@')) { const ds = parseDecorators(); if (ds.length) err(ds[0].nameTok, 'Decorators go above a declaration, not above a line inside it.'); return null; }
    if (isKw('return')) {
      const kw = next(); const node = { kind: 'return', value: null, s: kw.s, e: kw.e, kwTok: kw };
      if (isKw('new') || isFromWords() || isCallStart() || zoneHere()) node.value = parseWexpr(null);
      else if (peek().t === 'id') { const t = next(); node.value = { kind: 'ref', path: [{ name: t.v, s: t.s, e: t.e }], s: t.s, e: t.e }; }
      else err(peek().t === 'eof' ? kw : peek(), 'return is followed by the webpart to hand back: a name, or a webpart such as Section(...).');
      node.e = lastEnd();
      return node;
    }
    if (isKw('var')) {
      const kw = next();
      if (peek().t !== 'id') { err(peek().t === 'eof' ? kw : peek(), 'Expected a name after var.'); return null; }
      const b = next(); const bind = { name: b.v, s: kw.s, e: b.e, ns: b.s, ne: b.e };
      if (!expectP('=', "after the name: write  var " + b.v + ' = ...')) return { kind: 'use', name: null, nameTok: null, bind: bind, args: [], block: null, s: kw.s, e: lastEnd() };
      const w = parseWexpr(bind);
      if (w) return w;
      err(last(), "Expected a webpart after '=', for example  var " + b.v + ' = Banana()');
      return { kind: 'use', name: null, nameTok: null, bind: bind, args: [], block: null, s: kw.s, e: lastEnd() };
    }
    if (peek().t === 'id' && isP('=', 1)) {
      // old form: name = Part()
      const b = next(); next();
      err(b, "Write  var " + b.v + ' = ...  to give this a name.', { type: 'insert', at: b.s, text: 'var ', title: "Add 'var'" });
      return parseWexpr({ name: b.v, s: b.s, e: b.e, ns: b.s, ne: b.e }) || { kind: 'use', name: null, nameTok: null, bind: { name: b.v, s: b.s, e: b.e, ns: b.s, ne: b.e }, args: [], block: null, s: b.s, e: lastEnd() };
    }
    if (isKw('new') || isFromWords() || peek().t === 'id') return parseWexpr(null);
    return null;
  }
  function parseOn() {
    const kw = next(); const signals = [];
    for (;;) {
      if (peek().t !== 'id') { err(peek(), "Expected a signal name after '" + last().v + "'."); break; }
      const t = next(); const sig = { name: t.v, s: t.s, e: t.e, params: [] };
      if (isP('(')) {
        next();
        while (!isP(')') && !eof()) {
          if (isP(',')) { next(); continue; }
          if (peek().t === 'id') { const pt = next(); sig.params.push({ name: pt.v, s: pt.s, e: pt.e }); if (isP(':')) { err(peek(), 'No types here: the interface already declares them. Write only the name.'); next(); if (isName()) parseType(); } }
          else break;
        }
        expectP(')', 'after the names');
      }
      signals.push(sig);
      if (isP('+')) { next(); continue; }
      break;
    }
    let act = null;
    if (expectP('=>', 'after the signal: write  on signal(...) => { human: "..." }')) act = parseAct();
    return { kind: 'on', signals: signals, act: act, s: kw.s, e: lastEnd(), kwTok: kw };
  }
  function parseWhen() {
    const kw = next(); let cond = null;
    if (peek().t === 'str' || isWordsStart()) cond = parseWords();
    else err(peek().t === 'eof' ? kw : peek(), 'when is followed by what happens, in words:  when { human: "the button is clicked" } => ...');
    let act = null;
    if (expectP('=>', 'after the description')) act = parseAct();
    return { kind: 'when', cond: cond, act: act, s: kw.s, e: lastEnd(), kwTok: kw };
  }

  // ---- declarations
  // The words of an app or a website, in brackets, before its name or after it:  app("iPhone only") Name {
  function parseBrief(node) {
    if (!isP('(')) return;
    next();
    if (peek().t === 'str' || isWordsStart()) {
      const w = parseWords();
      if (node.words) err({ t: 'str', s: w.s, e: w.e }, 'The words of the ' + node.form + ' are written once, before its name or after it.'); else node.words = w;
    } else if (!isP(')') && !eof() && !isP('{') && !isP('}') && !startsDecl()) { const t = peek(); parseValue(); err(t, 'The brackets after ' + node.form + ' hold words, in quotes:  ' + node.form + '("iPhone only") Name'); }
    while (!isP(')') && !eof() && !isP('{') && !isP('}') && !startsDecl()) { err(peek(), 'The brackets after ' + node.form + " hold one description. Remove '" + peek().v + "'."); next(); }
    expectP(')', 'to close ' + node.form + '(');
  }
  // website Name { ... }, and the same with an app word (place) in the place of website
  function parseWebsite(decs, place) {
    const kw = next();
    if (place) markPlace(kw, place);
    const form = place || 'website';
    const node = { kind: 'website', name: null, nameTok: null, decorators: decs, theme: null, layout: null, pages: [], s: decs.length ? decs[0].s : kw.s, e: kw.e, kwTok: kw, form: form, formTok: kw, words: null, zones: [] };
    parseBrief(node);
    // an app may go without a name (the check names it App); a website says its name
    const nm = !place || peek().t === 'id' || peek().t === 'kw' ? nameTok('the ' + form + ' name') : null;
    if (nm) { node.name = nm.v; node.nameTok = nm; }
    parseBrief(node);
    node.e = lastEnd();
    if (!expectP('{', 'to open the ' + form)) return node;
    const one = form === 'website' ? 'A website' : 'An app';
    let early = false;
    const every = ", or above '" + form + "' to close every page";   // for an @auth that closes nothing here
    while (!isP('}') && !eof()) {
      skipSeps(); if (isP('}') || eof()) break;
      const st = p;
      const ds = parseDecorators();
      // a ; or , after a decorator ends nothing: it still stands above what comes next. Else an @auth was lost without a
      // word, and the page below it was open to everyone
      while (ds.length && (isP(';') || isP(','))) { skipSeps(); ds.push.apply(ds, parseDecorators()); }
      if (isKw('theme')) {
        idleAuth(ds, "above 'theme'", every);
        const tk = next(); const th = { entries: [], s: tk.s, e: tk.e, kwTok: tk };
        if (expectP('{', 'after theme')) {
          while (!isP('}') && !eof()) {
            skipSeps(); if (isP('}') || eof()) break;
            if ((startsDecl() && !isP(':', 1)) || isKw('page') || isKw('layout')) break;
            const s2 = p;
            if (isName() && !isKw('page')) {
              const k = next(); let v = null;
              if (expectP(':', "after '" + k.v + "'")) v = parseValue();
              th.entries.push({ key: k.v, keyTok: k, value: v });
            } else err(peek(), 'Expected a theme key, like  primary: #FFD93D');
            if (p === s2) next();
          }
          expectP('}', 'to close theme');
        }
        th.e = lastEnd();
        if (node.theme) diags.push({ s: tk.s, e: tk.e, sev: 'error', code: 'K020', msg: one + ' has one theme block.' }); else node.theme = th;
      } else if (isKw('layout')) {
        idleAuth(ds, "above 'layout'", every);
        const lk = next(); const b = parseBlock('layout');
        const lay = { block: b, s: lk.s, e: lastEnd(), kwTok: lk };
        if (node.layout) diags.push({ s: lk.s, e: lk.e, sev: 'error', code: 'K020', msg: one + ' has one layout block.' }); else node.layout = lay;
      } else if (isKw('page')) {
        const pk = next(); const pn = nameTok('the page name');
        const pg = { kind: 'page', name: pn ? pn.v : null, nameTok: pn, route: null, routeTok: null, decorators: ds, body: null, s: ds.length ? ds[0].s : pk.s, e: lastEnd(), kwTok: pk };
        if (isKw('at')) { next(); if (peek().t === 'str') { const rt = next(); pg.route = rt.val; pg.routeTok = rt; } else err(peek(), 'Expected the address in quotes after at, for example  at "/about"'); }
        pg.body = parseBlock('page ' + (pg.name || ''));
        pg.e = lastEnd();
        node.pages.push(pg);
      } else if (placeAt() === 'freedom-zone') node.zones.push(parseZone(ds));
      else if (startsDecl() || startsTopVar()) { early = true; break; }
      else if (!ds.length) { err(peek(), 'Inside ' + form + " you can write theme, layout, page or freedom-zone. '" + peek().v + "' is not one of them."); next(); }
      else if (isP('}') || eof()) idleAuth(ds, 'at the end of the ' + form + ', with nothing below it,', every);
      if (p === st) next();
    }
    if (early) diags.push({ s: kw.s, e: nm ? nm.e : kw.e, sev: 'error', code: 'K001', msg: form + " is never closed. Add '}' before '" + peek().v + "'." });
    else expectP('}', 'to close the ' + form);
    node.e = lastEnd();
    return node;
  }
  // freedom-zone Name { "what to build" }, at the start of a declaration or directly inside the website. The name may be
  // left out: the check names such zones Zone, Zone2 and so on.
  function parseZone(decs) {
    const kw = next();
    markPlace(kw, 'freedom-zone');
    const node = { kind: 'zone', name: null, nameTok: null, decorators: decs, words: null, s: decs.length ? decs[0].s : kw.s, e: kw.e, kwTok: kw, hasArgs: false };
    if (peek().t === 'id') { const nm = next(); node.name = nm.v; node.nameTok = nm; }
    else if (peek().t === 'kw' && isP('{', 1)) { nameTok('the name of the freedom-zone'); next(); }
    parseZoneBody(node, 'freedom-zone' + (node.name ? ' ' + node.name : ''));
    node.e = lastEnd();
    return node;
  }
  function parseWebpart(decs, kw) {
    const nm = nameTok('the webpart name');
    const node = { kind: 'webpart', name: nm ? nm.v : null, nameTok: nm, decorators: decs, params: [], impls: [], body: null, s: decs.length ? decs[0].s : kw.s, e: lastEnd(), kwTok: kw };
    if (isP('(')) { const ps = parseParams(); node.params = ps.params; }
    if (isKw('implements')) {
      const ik = next(); node.implTok = ik;
      for (;;) {
        if (peek().t !== 'id') { err(peek().t === 'eof' ? ik : peek(), 'Expected the name of an interface after implements.'); break; }
        const t = next(); const im = { name: t.v, lib: null, base: t.v, s: t.s, e: t.e, baseS: t.s };
        if (isP('.') && peek(1).t === 'id') { next(); const b = next(); im.lib = t.v; im.base = b.v; im.name = t.v + '.' + b.v; im.e = b.e; im.baseS = b.s; }
        node.impls.push(im);
        if (isP(',')) { next(); continue; }
        break;
      }
    }
    node.body = parseBlock('webpart ' + (node.name || ''));
    node.e = lastEnd();
    return node;
  }
  function parseInterface(decs) {
    idleAuth(decs, 'above an interface');
    const kw = next(); const nm = nameTok('the interface name');
    const node = { kind: 'interface', name: nm ? nm.v : null, nameTok: nm, decorators: decs, doc: null, signals: [], s: kw.s, e: lastEnd(), kwTok: kw };
    if (peek().t === 'str') node.doc = next().val;
    if (!expectP('{', 'to open the interface')) return node;
    while (!isP('}') && !eof()) {
      skipSeps(); if (isP('}') || eof() || startsDecl()) break;
      const st = p;
      if (peek().t === 'id') {
        const t = next(); const sg = { name: t.v, nameTok: t, params: [], doc: null, s: t.s, e: t.e };
        if (isP('(')) sg.params = parseParams().params; else err(t, "A signal needs parentheses, even when empty:  " + t.v + '()');
        if (peek().t === 'str') sg.doc = next().val;
        sg.e = lastEnd();
        node.signals.push(sg);
      } else err(peek(), 'Expected a signal, like  pressUp(duration: ms)');
      if (p === st) next();
    }
    expectP('}', 'to close the interface');
    node.e = lastEnd();
    return node;
  }
  function parseFields(what) {
    // name: type "what it is for", with any number of decorators above it
    const out = [];
    const bodyEnds = function () { return isP('}') || eof() || (startsDecl() && !isP(':', 1)) || (isKw('table') && !isP(':', 1)); };
    while (!isP('}') && !eof()) {
      skipSeps(); if (bodyEnds()) break;
      const first = p, was = diags.length;
      const decs = parseDecorators();
      if (decs.length && bodyEnds()) {
        // Decorators with nothing after them. Before the end of this body they have no line to belong to. Before another
        // declaration the body was never closed, and the decorators are that declaration's: whoever called reads them.
        if (isP('}') || eof()) err(decs[decs.length - 1].nameTok, 'A decorator must be followed by ' + what + ', like  name: text');
        else { p = first; diags.length = was; }
        break;
      }
      const st = p;
      if (isName()) {
        const t = next(); const f = { name: t.v, nameTok: t, type: null, doc: null, decorators: decs, s: decs.length ? decs[0].s : t.s, e: t.e };
        if (expectP(':', "after '" + t.v + "' (write  " + t.v + ': type)')) f.type = parseType();
        if (peek().t === 'str') f.doc = next().val;
        f.e = lastEnd();
        out.push(f);
      } else err(peek(), 'Expected ' + what + ', like  name: text');
      if (p === st) next();
    }
    return out;
  }
  function parseData(decs) {
    idleAuth(decs, 'above a data shape');
    const kw = next(); const nm = nameTok('the name of the data shape');
    const node = { kind: 'data', name: nm ? nm.v : null, nameTok: nm, decorators: decs, fields: [], s: kw.s, e: lastEnd(), kwTok: kw };
    if (!expectP('{', 'to open the data shape')) return node;
    node.fields = parseFields('a field');
    expectP('}', 'to close the data shape');
    node.e = lastEnd();
    return node;
  }
  function parseDatabase(decs) {
    const kw = next(); const nm = nameTok('the database name');
    const node = { kind: 'database', name: nm ? nm.v : null, nameTok: nm, decorators: decs, doc: null, tables: [], s: decs.length ? decs[0].s : kw.s, e: lastEnd(), kwTok: kw };
    if (peek().t === 'str') node.doc = next().val;
    if (!expectP('{', 'to open the database')) return node;
    while (!isP('}') && !eof()) {
      skipSeps(); if (isP('}') || eof() || startsDecl()) break;
      const first = p, was = diags.length;
      const decs = parseDecorators();
      if (decs.length && (isP('}') || eof() || startsDecl())) {
        // Decorators with nothing after them: see parseFields
        if (isP('}') || eof()) err(decs[decs.length - 1].nameTok, 'A decorator must be followed by a table, like  table Leads { name: text }');
        else { p = first; diags.length = was; }
        break;
      }
      const st = p;
      if (isKw('table')) {
        const tk = next(); const tn = nameTok('the table name');
        const tb = { kind: 'table', name: tn ? tn.v : null, nameTok: tn, doc: null, columns: [], decorators: decs, s: decs.length ? decs[0].s : tk.s, e: lastEnd(), kwTok: tk, db: node.name };
        if (peek().t === 'str') tb.doc = next().val;
        if (expectP('{', 'to open the table')) { tb.columns = parseFields('a column'); expectP('}', 'to close the table'); }
        tb.e = lastEnd();
        node.tables.push(tb);
      } else err(peek(), "Inside a database you declare tables:  table Leads { name: text }");
      if (p === st) next();
    }
    expectP('}', 'to close the database');
    node.e = lastEnd();
    return node;
  }
  function parseApi(decs) {
    const kw = next();
    const node = { kind: 'api', name: null, decorators: decs, entries: [], s: decs.length ? decs[0].s : kw.s, e: lastEnd(), kwTok: kw, closed: false };
    if (!expectP('{', 'to open the api block')) return node;
    while (!isP('}') && !eof()) {
      skipSeps(); if (isP('}') || eof() || startsDecl()) break;
      const first = p, was = diags.length;
      const entryDecs = parseDecorators();
      if (entryDecs.length && (isP('}') || eof() || startsDecl())) {
        if (isP('}') || eof()) err(entryDecs[entryDecs.length - 1].nameTok, 'A decorator must be followed by an entry, like  getTopScore()');
        else { p = first; diags.length = was; }
        break;
      }
      const st = p;
      if (peek().t === 'id' || peek().t === 'kw') {
        const nt = peek().t === 'id' ? next() : null;
        if (!nt) {
          // a reserved word is no name: one error says it, and the parentheses after it are read and left
          nameTok('the name of an api entry'); next();
          if (isP('(')) parseArgs();
          if (p === st) next();
          continue;
        }
        const entry = { kind: 'entry', name: nt.v, nameTok: nt, decorators: entryDecs, words: null, s: entryDecs.length ? entryDecs[0].s : nt.s, e: nt.e, hasArgs: false, argsS: -1, argsE: -1, argsClosed: false };
        if (!isP('(')) { expectP('(', 'after the entry name'); node.entries.push(entry); if (p === st) next(); continue; }
        // nothing in the parentheses, one text, or one block of a description: that is the entry. Anything else is one error (K215), at the parentheses.
        const a = parseArgs();
        entry.hasArgs = true; entry.argsS = a.s; entry.argsE = a.e; entry.argsClosed = a.closed;
        const one = a.args.length === 1 && !a.args[0].name ? a.args[0].value : null;
        if (one && one.kind === 'str') entry.words = shortWords(one);
        else if (one && one.kind === 'words') entry.words = one;
        else if (a.args.length) entry.value = a.args;
        entry.e = lastEnd();
        node.entries.push(entry);
      } else err(peek(), "Inside an api block you declare entries:  getTopScore()");
      if (p === st) next();
    }
    const close = expectP('}', 'to close the api block');
    node.closed = !!close; node.e = lastEnd();
    return node;
  }
  function parseFunctionRest(decs, kw, owner) {
    const nm = nameTok('the function name');
    const node = { kind: 'function', name: nm ? nm.v : null, nameTok: nm, decorators: decs, params: [], words: null, steps: [], s: decs.length ? decs[0].s : kw.s, e: lastEnd(), kwTok: kw, owner: owner || null, bodyS: -1, bodyE: -1, closed: false };
    if (isP('(')) node.params = parseParams().params; else expectP('(', 'after the function name');
    if (!isP('{')) { expectP('{', 'to open the function'); node.e = lastEnd(); return node; }
    const open = next(); node.bodyS = open.s;
    const a = peek();
    if (a.t === 'id' && WORD_KEYS[a.v] !== undefined && isP(':', 1)) {
      // the whole body is one description
      const w = { kind: 'words', short: false, human: null, intent: null, agent: null, agents: [], decisions: null, unclear: null, entries: [], s: open.s, e: open.e, closed: false, isBody: true };
      parseWordsEntries(w);
      const close = expectP('}', 'to close the function');
      w.e = close ? close.e : lastEnd(); w.closed = !!close; node.closed = !!close;
      node.words = w;
    } else {
      while (!isP('}') && !eof()) {
        skipSeps(); if (isP('}') || eof()) break;
        if (startsDecl() || isKw('setting') || startsTopVar()) break;
        const st = p;
        if (peek().t === 'str' || isWordsStart()) node.steps.push(parseWords());
        else if (zoneHere()) { err(peek(), 'A freedom-zone does not stand in a function. Write it at the top of a file, or inside the website, a page or a webpart.'); parseZoneHere(null); }
        else if (peek().t === 'id') node.steps.push(parseCall());
        else err(peek(), "A function line is a call such as Email.send(...), or a description in words. '" + peek().v + "' is neither.");
        if (p === st) next();
      }
      const close = isP('}') ? next() : (diags.push({ s: open.s, e: open.e, sev: 'error', code: 'K001', msg: "This '{' is never closed. Add '}' where the function ends." }), null);
      node.closed = !!close;
    }
    node.bodyE = lastEnd(); node.e = lastEnd();
    return node;
  }
  function parseService(decs) {
    const kw = next(); const nm = nameTok('the service name');
    const node = { kind: 'service', name: nm ? nm.v : null, nameTok: nm, decorators: decs, doc: null, settings: [], functions: [], s: decs.length ? decs[0].s : kw.s, e: lastEnd(), kwTok: kw, closed: false };
    if (peek().t === 'str') node.doc = next().val;
    if (!expectP('{', 'to open the service')) return node;
    node.bodyS = lastEnd() - 1;
    while (!isP('}') && !eof()) {
      skipSeps(); if (isP('}') || eof()) break;
      if (startsDecl() && !isKw('function')) break;
      const st = p;
      if (isKw('setting')) {
        const sk = next(); const sn = nameTok('the setting name');
        const stg = { name: sn ? sn.v : null, nameTok: sn, type: null, value: null, s: sk.s, e: lastEnd() };
        if (expectP(':', 'after the setting name (write  setting apiKey: secret)')) stg.type = parseType();
        if (isP('=')) { next(); stg.value = parseValue(); }
        stg.e = lastEnd();
        node.settings.push(stg);
      } else if (isKw('function')) node.functions.push(parseFunctionRest([], next(), node.name));
      else err(peek(), "Inside a service you write settings and functions. '" + peek().v + "' is neither.");
      if (p === st) next();
    }
    const close = expectP('}', 'to close the service');
    node.closed = !!close; node.e = lastEnd();
    return node;
  }
  function parseVar(decs) {
    idleAuth(decs, "above a 'var'");
    const kw = next(); const nm = nameTok('a name');
    const node = { kind: 'var', name: nm ? nm.v : null, nameTok: nm, decorators: decs, type: null, value: null, s: kw.s, e: lastEnd(), kwTok: kw };
    if (isP(':')) { next(); node.type = parseType(); }
    if (expectP('=', 'and then a value')) node.value = parseValue();
    node.e = lastEnd();
    return node;
  }
  function parseRole(decs) {
    // role Owner "The owner of the studio."
    const kw = next(); const nm = nameTok('the name of the role');
    const node = { kind: 'role', name: nm ? nm.v : null, nameTok: nm, decorators: decs, doc: null, s: decs.length ? decs[0].s : kw.s, e: lastEnd(), kwTok: kw };
    if (peek().t === 'str') node.doc = next().val;
    node.e = lastEnd();
    return node;
  }
  function parseVersion(node) {
    // version "1.2.0"   the word version is read only here
    if (!isId('version')) return;
    const vk = next();
    if (peek().t === 'str') { const vt = next(); node.version = vt.val; node.versionTok = vt; }
    else err(sameLine(vk, peek()) ? peek() : vk, 'version is followed by the version in quotes, for example  version "1.2.0"');
  }
  function parseLibrary(decs) {
    // library TeamOne "The webparts of team one." version "1.2.0"
    const kw = next(); const nm = nameTok('the name of the library');
    const node = { kind: 'library', name: nm ? nm.v : null, nameTok: nm, decorators: decs, doc: null, version: null, versionTok: null, s: decs.length ? decs[0].s : kw.s, e: lastEnd(), kwTok: kw };
    if (peek().t === 'str') node.doc = next().val;
    parseVersion(node);
    node.e = lastEnd();
    return node;
  }
  function parseImport(decs) {
    // import TeamOne from "libraries/TeamOne" version "1.2.0"
    const kw = next();
    // import from "folder": the name is missing, and the word from is not it
    const noName = isId('from') && peek(1).t === 'str';
    if (noName) err(kw, 'An import line says the name of the library first:  import Name from ' + src.slice(peek(1).s, peek(1).e));
    const nm = noName ? null : nameTok('the name of the library');
    const node = { kind: 'import', name: nm ? nm.v : null, nameTok: nm, decorators: decs, from: null, fromTok: null, version: null, versionTok: null, s: decs.length ? decs[0].s : kw.s, e: lastEnd(), kwTok: kw };
    if (isId('from')) {
      const fk = next();
      if (peek().t === 'str') { const ft = next(); node.from = ft.val; node.fromTok = ft; }
      else err(sameLine(fk, peek()) ? peek() : fk, 'from is followed by the folder of the library, in quotes.');
    } else err(nm || kw, 'Say where the library is:  import ' + (nm ? nm.v : 'Name') + ' from "folder"');
    parseVersion(node);
    node.e = lastEnd();
    return node;
  }
  function parseDecl() {
    const decs = parseDecorators();
    const t = peek();
    const place = placeAt();
    if (place) return place === 'freedom-zone' ? parseZone(decs) : parseWebsite(decs, place);
    if (t.t === 'kw') {
      switch (t.v) {
        case 'website': return parseWebsite(decs);
        case 'library': return parseLibrary(decs);
        case 'import': return parseImport(decs);
        case 'role': return parseRole(decs);
        case 'webpart': if (isFromWords()) break; return parseWebpart(decs, next());
        case 'interface': return parseInterface(decs);
        case 'data': return parseData(decs);
        case 'database': return parseDatabase(decs);
        case 'service': return parseService(decs);
        case 'api': return parseApi(decs);
        case 'function': return parseFunctionRest(decs, next(), null);
        case 'var': return parseVar(decs);
      }
    }
    if (t.t === 'id' && OLD_WORDS[t.v] && (peek(1).t === 'id')) {
      // a keyword of draft 2: explain, then read it as the new form where that is possible
      const swap = { part: 'webpart', let: 'var', action: 'function' }[t.v];
      err(t, OLD_WORDS[t.v], swap ? { type: 'replace', s: t.s, e: t.e, text: swap, title: "Change to '" + swap + "'" } : null);
      if (t.v === 'part') return parseWebpart(decs, next());
      if (t.v === 'let') return parseVar(decs);
      if (t.v === 'action') return parseFunctionRest(decs, next(), null);
      next(); return null;
    }
    if (decs.length) { if (!eof()) err(t, 'A decorator must be followed by a declaration, such as website or webpart.'); else idleAuth(decs, 'at the end of a file, with nothing below it,'); return { kind: 'orphan', decorators: decs, s: decs[0].s, e: lastEnd() }; }
    if (t.t === 'kw' && t.v === 'page') err(t, 'A page is declared inside website { }.');
    else if (t.t === 'kw' && (t.v === 'theme' || t.v === 'layout')) err(t, "'" + t.v + "' is declared inside website { }.");
    else if (t.t === 'kw' && t.v === 'table') err(t, 'A table is declared inside database { }.');
    else if (t.t === 'kw' && t.v === 'setting') err(t, 'A setting is declared inside service { }.');
    else if (t.t === 'p' && t.v === '}') err(t, "This '}' has no matching '{'.");
    else if (isFromWords()) err(t, CUSTOM_CLASS + '(...) builds a webpart from words. It goes inside a page or a webpart.');
    else err(t, "Expected a declaration: website, app, webapp, mobile-app, desktop-app, library, import, webpart, interface, data, database, service, function, api, var, role or freedom-zone. Found '" + t.v + "'.");
    next();
    return null;
  }

  const decls = [];
  while (!eof()) {
    skipSeps(); if (eof()) break;
    const st = p; const d = parseDecl();
    if (d) decls.push(d);
    if (p === st) next();
  }
  // A word with a - in it is a word of the language where it starts a declaration or a freedom-zone, and never a name.
  toks.forEach(function (t) {
    if (t.t !== 'id' || t.asWord || t.v.indexOf('-') < 0 || diags.some(function (d) { return d.s === t.s; })) return;
    diags.push({ s: t.s, e: t.e, sev: 'error', code: 'K001', msg: "'" + t.v + "' cannot stand here. " + (spelledPlace(t) === 'freedom-zone' ? 'It starts a freedom-zone.' : 'It stands only where website stands, at the start of the project.') + ' A name has no - in it.', fix: null });
  });
  // Two versions of the same lines, between the marks of a merge: nothing that the parse says about them is of use.
  const mark = conflictMark(src);
  if (mark) return { ast: { decls: decls }, conflict: true, toks: toks, comments: L.comments,
    diags: [{ s: mark.s, e: mark.e, sev: 'error', code: 'K002', msg: 'Two versions of the same lines meet here: these are the marks of a merge conflict that is not finished. ' + CONFLICT_RULE, fix: null }] };
  return { ast: { decls: decls }, diags: diags, toks: toks, comments: L.comments };
}
