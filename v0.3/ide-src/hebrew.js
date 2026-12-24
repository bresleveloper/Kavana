/* =====================================================================
   Kavana in Hebrew: the words, the projection into English, and the way back.   // hebrew
   A Hebrew file stays Hebrew on the disk and in the editor. project() makes an English text of it, keyword by
   keyword and name by name, each line staying the same line, and a map of offsets back. Everything else reads
   the English text. Nothing here reads a file or a page: the tool and the page both use this file.
   It needs core1.js and core2.js. Everything here that is not part of the interface starts with hb or HB.
   ===================================================================== */

// ---------------------------------------------------------------- the words: { english: hebrew }
const HE = {
  keywords: {
    website: 'אתר', webpart: 'רכיב', interface: 'ממשק', data: 'נתונים', database: 'בסיס_נתונים', service: 'שירות',
    'function': 'פונקציה', 'var': 'משתנה', role: 'תפקיד', library: 'ספרייה', 'import': 'ייבא', page: 'עמוד',
    theme: 'ערכת_עיצוב', layout: 'פריסה', body: 'תוכן', table: 'טבלה', setting: 'הגדרה', 'implements': 'מקיים',
    'return': 'החזר', 'new': 'חדש', at: 'בכתובת', on: 'בקבלת', when: 'כאשר', 'true': 'כן', 'false': 'לא'
  },
  contextWords: { from: 'מתוך', version: 'גרסה', decisions: 'החלטות', app: 'אפליקציה', webapp: 'אפליקציית_רשת', 'mobile-app': 'אפליקציית_נייד', 'desktop-app': 'אפליקציית_מחשב', 'freedom-zone': 'אזור_חופשי' },
  theme: {
    primary: 'ראשי', secondary: 'משני', accent: 'הדגשה', background: 'רקע', surface: 'משטח', text: 'טקסט',
    muted: 'מושתק', font: 'גופן', headingFont: 'גופן_כותרות', radius: 'עיגול_פינות', mood: 'אווירה'
  },
  types: {
    text: 'טקסט', number: 'מספר', bool: 'כן_לא', color: 'צבע', image: 'תמונה', url: 'קישור', email: 'אימייל',
    date: 'תאריך', money: 'סכום', ms: 'מילישניות', page: 'עמוד', 'function': 'פונקציה', table: 'טבלה',
    shape: 'צורה', column: 'עמודה', words: 'תיאור', secret: 'סוד'
  },
  enums: {
    Align: 'יישור', left: 'שמאל', center: 'מרכז', right: 'ימין', ButtonStyle: 'סגנון_כפתור', primary: 'ראשי',
    secondary: 'משני', ghost: 'שקוף', TestimonialLayout: 'פריסת_המלצות', carousel: 'קרוסלה', grid: 'רשת'
  },
  builtins: { goto: 'עבור_אל', open: 'פתח', notify: 'הצג_הודעה', now: 'עכשיו', add: 'הוסף', page: 'עמוד', url: 'קישור', message: 'הודעה' },
  decorators: {
    min: 'מינימום', max: 'מקסימום', secCol: 'כלל', 'static': 'סטטי', rtl: 'מיושר_לימין', lang: 'שפה',
    darkmode: 'מצב_כהה', a11y: 'נגישות', auth: 'מורשה', hidden: 'מוסתר', title: 'כותרת', provider: 'ספק',
    effort: 'מאמץ', note: 'הערה'
  },
  descriptions: { human: 'אדם', intent: 'כוונה', agent: 'סוכן', unclear: 'לא_ברור' },
  parts: {
    WebpartsCommon: 'רכיבים_מוכנים', Section: 'אזור', Columns: 'עמודות', Spacer: 'רווח', Navbar: 'תפריט',
    Footer: 'תחתית', Hero: 'באנר', Heading: 'כותרת', TextBlock: 'פסקה', Image: 'תמונה', Button: 'כפתור',
    Features: 'תכונות', Cards: 'כרטיסים', Gallery: 'גלריה', Testimonials: 'המלצות', Stats: 'מדדים', Team: 'צוות',
    Pricing: 'מחירון', FAQ: 'שאלות_נפוצות', CallToAction: 'קריאה_לפעולה', Form: 'טופס', DataTable: 'טבלת_נתונים',
    Map: 'מפה', Video: 'וידאו'
  },
  params: {
    title: 'כותרת', subtitle: 'כותרת_משנה', background: 'רקע', count: 'כמות', gap: 'מרווח', size: 'גודל',
    brand: 'מותג', links: 'קישורים', logo: 'לוגו', sticky: 'צמוד', text: 'טקסט', image: 'תמונה',
    cta: 'קריאה_לפעולה', target: 'יעד', align: 'יישור', level: 'רמה', src: 'מקור', alt: 'טקסט_חלופי',
    caption: 'כיתוב', label: 'תווית', onClick: 'בלחיצה', style: 'סגנון', items: 'פריטים', columns: 'עמודות',
    rows: 'שורות', limit: 'הגבלה', images: 'תמונות', layout: 'פריסה', members: 'חברים', plans: 'מסלולים',
    button: 'כפתור', collects: 'שדות', callbacks: 'פונקציות_המשך', submitLabel: 'כפתור_שליחה', thanks: 'תודה',
    newestFirst: 'מהחדש_לישן', address: 'כתובת', zoom: 'זום'
  },
  shapes: { Feature: 'תכונה', Card: 'כרטיס', Testimonial: 'המלצה', Stat: 'מדד', Person: 'איש_צוות', Plan: 'מסלול', Question: 'שאלה' },
  fields: {
    icon: 'סמל', title: 'כותרת', text: 'טקסט', image: 'תמונה', link: 'קישור', quote: 'ציטוט', author: 'מחבר',
    role: 'תפקיד', photo: 'תמונה', value: 'ערך', label: 'תווית', name: 'שם', bio: 'אודות', price: 'מחיר',
    features: 'תכונות', highlighted: 'מודגש', question: 'שאלה', answer: 'תשובה'
  },
  // names that have their English with no answer (with every word of params and fields)
  extra: {
    Home: 'בית', name: 'שם', fullName: 'שם_מלא', phone: 'טלפון', address: 'כתובת', city: 'עיר', message: 'הודעה',
    order: 'הזמנה', orders: 'הזמנות', product: 'מוצר', products: 'מוצרים', customer: 'לקוח', customers: 'לקוחות',
    appointment: 'תור', appointments: 'תורים', hours: 'שעות', opening: 'פתיחה', menu: 'תפריט', recipe: 'מתכון',
    notes: 'הערות', subject: 'נושא', kind: 'סוג', status: 'מצב', created: 'נוצר', received: 'התקבל',
    about: 'אודות', contact: 'צור_קשר'
  }
};
// English words that stay English in a Hebrew file
const HB_STAYS = ['api', 'regex', 'vue', 'react', 'svelte', 'angular', 'html', 'python', 'node', 'dotnet', 'tailwind', 'css', 'bootstrap', 'sqlite', 'postgres', 'mongo', 'restApi', 'restApiOData', 'next', 'nuxt', 'astro', 'solid', 'htmx', 'typescript', 'javascript', 'express', 'nest', 'django', 'flask', 'fastapi', 'java', 'spring', 'go', 'php', 'laravel', 'ruby', 'rails', 'rust', 'kotlin', 'deno', 'bun', 'scss', 'sass', 'less', 'shadcn', 'mui', 'supabase', 'firebase', 'mysql', 'mariadb', 'sqlserver', 'oracle', 'redis', 'firestore'];
// spellings that are refused, each with the word that is meant
const HB_REFUSED = new Map([['דף', 'עמוד'], ['מסד', 'בסיס_נתונים'], ['מסד_נתונים', 'בסיס_נתונים'], ['בעת', 'בקבלת'], ['מסגרת', 'פריסה'],
  ['עיצוב', 'ערכת_עיצוב'], ['מממש', 'מקיים'], ['יבא', 'ייבא'], ['ספריה', 'ספרייה'], ['מחוברים', 'מורשה'], ['קוי', 'שקוף'], ['קווי', 'שקוף']]);

const hbOwn = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };
const hbOfTable = function (table, k) { return hbOwn(table, k) ? table[k] : null; };
const HB = {};   // each table turned round: hebrew -> english
Object.keys(HE).forEach(function (t) { HB[t] = new Map(); Object.keys(HE[t]).forEach(function (en) { if (!HB[t].has(HE[t][en])) HB[t].set(HE[t][en], en); }); });
// The words that have their English with no answer. extra comes first: אודות names a page About, and is bio only in a Person.
const HB_DICT = new Map();
[HB.extra, HB.params, HB.fields, HB.theme, HB.descriptions].forEach(function (m) { m.forEach(function (en, he) { if (!HB_DICT.has(he)) HB_DICT.set(he, en); }); });

// ---------------------------------------------------------------- letters and names
const HB_HEB = /[\u05d0-\u05ea]/;
const HB_MARK = /[\u200e\u200f\u202a-\u202e\u2066-\u2069]/;
const HB_MARKS = /[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g;
const HB_SPACE = /[ \t\r\n\u200e\u200f\u202a-\u202e\u2066-\u2069]/;
const HB_START = /[A-Za-z_\u05d0-\u05ea]/;
const HB_PART = /[A-Za-z0-9_\u05d0-\u05ea]/;
const HB_STOP = /[\s\u200e\u200f\u202a-\u202e\u2066-\u2069"#{}()\[\],;:.=+@?\/A-Za-z0-9_\-\u05d0-\u05ea]/;
const HB_IFACE = /^(ממשק_|I_)(?=.)/;
const HB_NAME = /^[A-Za-z][A-Za-z0-9_]*$/;
const HB_HOLDER = /\\.|\{([A-Za-z_\u05d0-\u05ea][A-Za-z0-9_\u05d0-\u05ea]*)((?:\.[A-Za-z0-9_\u05d0-\u05ea]+)*)\}/g;
const HB_REVIEW = 'הערת סוכן הסקירה -';
// the declarations whose names are written in Pascal case. The others (function, var, param, field, ...) are camel case.
const HB_PASCAL = { website: 1, page: 1, webpart: 1, 'interface': 1, data: 1, database: 1, table: 1, service: 1, role: 1, library: 1, 'import': 1, zone: 1 };
// The words of a place, among HE.contextWords. They are not reserved: each is the word of the language only where a
// declaration starts, and a name anywhere else.
const HB_PLACE = { app: 1, webapp: 1, 'mobile-app': 1, 'desktop-app': 1, 'freedom-zone': 1 };
// the keywords that are followed by a name. A word of a place that stands after one of them is that name.
const HB_NAMING = ['website', 'library', 'import', 'page', 'webpart', 'interface', 'data', 'database', 'table', 'service', 'setting', 'function', 'var', 'role', 'implements'];
const HB_LETTERS = { 'א': 'a', 'ב': 'b', 'ג': 'g', 'ד': 'd', 'ה': 'h', 'ו': 'v', 'ז': 'z', 'ח': 'x', 'ט': 'j', 'י': 'y', 'כ': 'k', 'ך': 'kf', 'ל': 'l', 'מ': 'm', 'ם': 'mf', 'נ': 'n', 'ן': 'nf', 'ס': 's', 'ע': 'e', 'פ': 'p', 'ף': 'pf', 'צ': 'c', 'ץ': 'cf', 'ק': 'q', 'ר': 'r', 'ש': 'w', 'ת': 't' };
const HB_SOUNDS = new Map(Object.keys(HB_LETTERS).map(function (c) { return [HB_LETTERS[c], c]; }));
function hbTranslit(w) { return Array.from(w).map(function (c) { return hbOwn(HB_LETTERS, c) ? HB_LETTERS[c] : c; }).join(''); }
// the word of a temporary name: he_bnnh -> בננה. null when the name is not a temporary one.
function hbDecode(name) {
  const m = /^[Hh]e_(.+)$/.exec(name);
  if (!m) return null;
  let s = m[1], out = '';
  while (s) {
    const two = HB_SOUNDS.get(s.slice(0, 2)), one = two || HB_SOUNDS.get(s.charAt(0));
    out += one || s.charAt(0);
    s = s.slice(two ? 2 : 1);
  }
  return HB_HEB.test(out) ? out : null;
}
function hbPascal(n) { return n ? n.charAt(0).toUpperCase() + n.slice(1) : n; }
function hbCamel(n) {
  const m = /^[A-Z]+/.exec(n);
  if (!m) return n;
  const k = m[0].length;
  return k === n.length ? n.toLowerCase() : k === 1 ? n.charAt(0).toLowerCase() + n.slice(1) : n.slice(0, k - 1).toLowerCase() + n.slice(k - 1);
}
function hbCased(en, pascal) { return en.indexOf('I_') === 0 ? 'I_' + hbPascal(en.slice(2)) : pascal ? hbPascal(en) : hbCamel(en); }
// The English of a name word, before its case: the names of the project, then the words that need no answer.
// temp(word) gives the temporary name of a word that has no English.
function hbBaseOf(w, dict, temp) {
  if (!HB_HEB.test(w)) return w;
  const i = HB_IFACE.exec(w);
  if (i) return 'I_' + hbPascal(hbBaseOf(w.slice(i[0].length), dict, temp));
  if (hbOwn(dict, w) && typeof dict[w] === 'string' && HB_NAME.test(dict[w]) && !KEYWORDS.has(dict[w])) return dict[w];
  return HB_DICT.get(w) || temp(w);
}

// ---------------------------------------------------------------- tokens
// The same rules as lex() for texts, comments, colors and the folder of an import line. Words may be Hebrew.
// { t: 'word' | 'str' | 'raw' | 'comment' | 'num' | 'color' | 'sign' | 'space', s, e, v }
function heScan(text) {
  const src = String(text === undefined || text === null ? '' : text), n = src.length, out = [];
  const last = [];   // the values of the last tokens that are no space and no comment
  const isDigit = function (c) { return c >= '0' && c <= '9'; };
  const push = function (t, s, e, v) {
    const tok = { t: t, s: s, e: e, v: v === undefined ? src.slice(s, e) : v };
    out.push(tok);
    if (t !== 'space' && t !== 'comment') { last.push(tok.v); if (last.length > 3) last.shift(); }
  };
  const imports = function (v) { return v === 'import' || v === HE.keywords['import']; };
  let i = 0;
  while (i < n) {
    const c = src.charAt(i);
    let j = i + 1;
    if (HB_SPACE.test(c) || (i === 0 && c === '\ufeff')) { while (j < n && HB_SPACE.test(src.charAt(j))) j++; push('space', i, j); }
    else if (c === '/' && src.charAt(i + 1) === '/') { while (j < n && src.charAt(j) !== '\n') j++; push('comment', i, j); }
    else if (c === '/' && src.charAt(i + 1) === '*') { const end = src.indexOf('*/', i + 2); j = end < 0 ? n : end + 2; push('comment', i, j); }
    else if (c === '"' && src.startsWith('"""', i)) { const end = src.indexOf('"""', i + 3); j = end < 0 ? n : end + 3; push('str', i, j); }
    else if (c === '"') {
      const k = last.length;
      const raw = k >= 2 && (last[k - 1] === 'from' || last[k - 1] === HE.contextWords.from) && (imports(last[k - 2]) || (k >= 3 && imports(last[k - 3])));
      while (j < n && src.charAt(j) !== '\n') {
        const d = src.charAt(j), x = src.charAt(j + 1);
        if (!raw && d === '\\' && (x === '"' || x === '\\' || x === 'n')) { j += 2; continue; }
        j++;
        if (d === '"') break;
      }
      push(raw ? 'raw' : 'str', i, j);
    } else if (c === '#') {
      while (j < n && /[0-9a-fA-F]/.test(src.charAt(j))) j++;
      const len = j - i - 1;
      if (!((len === 3 || len === 4 || len === 6 || len === 8) && !/[A-Za-z0-9_]/.test(src.charAt(j)))) while (j < n && /[A-Za-z0-9_]/.test(src.charAt(j))) j++;
      push('color', i, j);
    } else if (isDigit(c) || (c === '-' && isDigit(src.charAt(i + 1)))) {
      while (j < n && isDigit(src.charAt(j))) j++;
      if (src.charAt(j) === '.' && isDigit(src.charAt(j + 1))) { j++; while (j < n && isDigit(src.charAt(j))) j++; }
      push('num', i, j);
    } else if (HB_START.test(c)) {
      // a mark of direction inside a word goes with it, and is dropped
      let v = c;
      for (;;) {
        if (j < n && HB_PART.test(src.charAt(j))) { v += src.charAt(j++); continue; }
        let k = j; while (k < n && HB_MARK.test(src.charAt(k))) k++;
        if (k > j && k < n && HB_PART.test(src.charAt(k))) { j = k; continue; }
        break;
      }
      // mobile-app, desktop-app and freedom-zone are one word, as lex() reads them
      const joined = /^(?:mobile-app|desktop-app|freedom-zone)(?![A-Za-z0-9_\u05d0-\u05ea])/.exec(src.substr(i, 13));
      if (joined) { v = joined[0]; j = i + v.length; }
      push('word', i, j, v);
    } else {
      const two = src.substr(i, 2);
      if (two === '=>' || two === '->') j = i + 2;
      else if ('{}()[],;:.=+@?'.indexOf(c) < 0) while (j < n && !HB_STOP.test(src.charAt(j))) j++;
      push('sign', i, j);
    }
    i = j;
  }
  return out;
}
// The language of a file comes from its keywords, never from its names: a Hebrew name in an English file is an error, as
// any sign that is no part of a name there. The word that opens the first declaration decides. true: Hebrew, false: English,
// null: only names are in Hebrew and no word says which it is (a file of one api block, as api is the same in both).
function hbLanguage(toks) {
  const sig = toks.filter(function (t) { return t.t !== 'space' && t.t !== 'comment'; });
  if (!sig.some(function (t) { return t.t === 'word' && HB_HEB.test(t.v); })) return false;
  const v = function (i) { return sig[i] ? sig[i].v : ''; };
  let depth = 0;
  for (let i = 0; i < sig.length; i++) {
    const t = sig[i];
    if (t.t === 'sign') { if ('{(['.indexOf(t.v) >= 0) depth++; else if ('})]'.indexOf(t.v) >= 0) depth = Math.max(0, depth - 1); continue; }
    if (depth || t.t !== 'word' || v(i - 1) === '@' || t.v === 'api') continue;
    if (KEYWORDS.has(t.v) || (hbOwn(HB_PLACE, t.v) && hbStartsPlace(t.v, sig[i - 1], sig[i + 1], sig[i + 2], []))) return false;
    // a Hebrew word that opens a line of the source, also one that is misspelled. After another word it is a name.
    if (HB_HEB.test(t.v) && !(i && sig[i - 1].t === 'word' && v(i - 2) !== '@')) return true;
  }
  for (let i = 0; i < sig.length; i++) {
    if (sig[i].t !== 'word') continue;
    const w = v(i), line = v(i + 1) === ':', type = v(i - 1) === ':';
    if ((line && HB.descriptions.has(w)) || (type && HB.types.has(w))) return true;
    if ((line && hbOwn(HE.descriptions, w)) || (type && hbOwn(HE.types, w))) return false;
  }
  return null;
}
// Hebrew in texts and comments makes no Hebrew file.
function isHebrewFile(text) {
  const s = String(text === undefined || text === null ? '' : text);
  return HB_HEB.test(s) && hbLanguage(heScan(s)) !== false;
}
// the comment of the review, from Hebrew into English and back, with the address that it may name. Every other comment stays as it is.
function hbCommentEn(v, base) {
  if (v.indexOf(HB_REVIEW) < 0) return v;
  return v.replace(/\/\/([ \t]*)הערת סוכן הסקירה -/g, '//$1review agent comment -')
    .replace(/(review agent comment - )נכתבה עבור (\S+)/g, function (all, a, address) { return a + 'written for ' + hbAddressEn(address, base); })
    .replace(/(review agent comment - )השאילתה כבר קיימת במסד/g, '$1api already exists in database');
}
function hbCommentHe(v, back) {
  if (v.indexOf('review agent comment -') < 0) return v;
  return v.replace(/(review agent comment - )written for (\S+)/g, function (all, a, address) { return a + 'נכתבה עבור ' + hbAddressHe(address, back); })
    .replace(/(review agent comment - )api already exists in database/g, '$1השאילתה כבר קיימת במסד')
    .replace(/\/\/([ \t]*)review agent comment -/g, '//$1' + HB_REVIEW);
}
// the names of an address: webpart:בננה <-> webpart:Banana
function hbAddressHe(address, back) { return address.replace(/:([A-Za-z_][A-Za-z0-9_.]*)/, function (all, names) { return ':' + names.split('.').map(function (n) { return heName(n, { back: back }); }).join('.'); }); }
function hbAddressEn(address, base) {
  const m = /^([^:\/]+)(?::([^\/]*))?(\/[\s\S]*)?$/.exec(address);
  if (!m) return address;
  const kind = m[1] === HE.contextWords['freedom-zone'] ? 'zone' : HB.keywords.get(m[1]) || m[1];   // the unit of a free zone is zone:Name
  let out = kind;
  if (m[2] !== undefined) {
    const parts = m[2].split('.');
    out += ':' + parts.map(function (p, i) { return HB_HEB.test(p) ? hbCased(base(p), i < parts.length - 1 || !!HB_PASCAL[kind]) : p; }).join('.');
  }
  if (m[3]) out += m[3].replace(/[A-Za-z0-9_\u05d0-\u05ea]+/g, function (w, i, whole) {
    if (!HB_HEB.test(w)) return w;
    if (/(WebpartsCommon|רכיבים_מוכנים)\.$/.test(whole.slice(0, i))) return HB.parts.get(w) || HB.shapes.get(w) || w;
    return w === HE.parts.WebpartsCommon ? LIB_NAME : HB.keywords.get(w) || hbCamel(base(w));
  });
  return out;
}

// ---------------------------------------------------------------- the projection
// Pass 1, from the words around one word: its English when that is certain, or open (pass 2 decides it).
function hbFirst(w, prev, prev2, next) {
  if (!HB_HEB.test(w)) return { en: w };
  const pv = prev ? prev.v : '', p2 = prev2 ? prev2.v : '', nv = next ? next.v : '';
  const isText = !!next && (next.t === 'str' || next.t === 'raw');
  if (HB_IFACE.test(w)) return { open: true };
  if (pv === '@') { const d = HB.decorators.get(w) || HB.keywords.get(w); return d ? { en: d } : { open: true }; }
  if (w === HE.parts.WebpartsCommon) return { en: LIB_NAME };
  if (pv === '.' && (p2 === HE.parts.WebpartsCommon || p2 === LIB_NAME)) { const p = HB.parts.get(w) || HB.shapes.get(w); return p ? { en: p } : { open: true }; }
  if (HB.keywords.has(w)) return { en: HB.keywords.get(w) };
  if (w === HE.contextWords.from && (isText || p2 === HE.keywords['import'] || p2 === 'import')) return { en: 'from' };
  if (w === HE.contextWords.version && isText) return { en: 'version' };
  if (w === HE.contextWords.decisions && (nv === ':' || (nv === '(' && pv === ':'))) return { en: 'decisions' };
  if (nv === ':' && HB.descriptions.has(w)) return { en: HB.descriptions.get(w) };
  return { open: true };
}
// Where a word of a place stands. An app word: where a declaration starts, inside no bracket, before a name, ( or {.
// freedom-zone also stands in a website, a page, a webpart or a layout, before a name, { or ("...), and after  var x =
// before { or ("...). A webpart of that name that is used has no text in its brackets, and stays a name.
// open: the brackets that are open. $ starts a gap in a snippet of the editor, where the name goes.
function hbStartsPlace(en, prev, next, after, open) {
  const pv = prev ? prev.v : '', nv = next ? next.v : '';
  if (['@', '.', ':', ',', '+', '=>', '->'].indexOf(pv) >= 0) return false;
  const follows = !!next && (next.t === 'word' || nv === '{' || nv === '$');   // a name or the block
  if (en !== 'freedom-zone') return !open.length && pv !== '=' && (follows || nv === '(');
  if (open.length && open[open.length - 1] !== '{') return false;
  const words = nv === '(' && !!after && (after.t === 'str' || after.v === '{');
  if (pv === '=' || pv === 'return' || pv === HE.keywords['return']) return open.length > 0 && (nv === '{' || words);
  return follows || words;
}
// The words of a place among the tokens of a text, in Hebrew or in English: the index of the token -> the English word.
function hbPlaces(toks, sig) {
  const out = new Map(), open = [], from = [];   // the brackets that are open, and where each one stands in sig
  let taken = false;   // the word in front takes a name, so this word is that name
  sig.forEach(function (i, k) {
    const t = toks[i];
    if (t.t !== 'word') {
      taken = false;
      if (t.t !== 'sign') return;
      if ('{(['.indexOf(t.v) >= 0) { open.push(t.v); from.push(k); }
      else if ('})]'.indexOf(t.v) >= 0) {
        open.pop();
        const o = from.pop();
        // the words of an app or a website stand in brackets, and the name follows them:  app("...") Name {
        taken = t.v === ')' && o > 0 && (out.has(sig[o - 1]) || toks[sig[o - 1]].v === 'website' || toks[sig[o - 1]].v === HE.keywords.website);
      }
      return;
    }
    const en = HB_HEB.test(t.v) ? HB.contextWords.get(t.v) || HB.keywords.get(t.v) : t.v;
    const place = !taken && hbOwn(HB_PLACE, en) && hbStartsPlace(en, toks[sig[k - 1]], toks[sig[k + 1]], toks[sig[k + 2]], open);
    if (place) out.set(i, en);
    taken = place || HB_NAMING.indexOf(en) >= 0;
  });
  return out;
}
function hbSigToks(toks) { const out = []; toks.forEach(function (t, i) { if (t.t !== 'space' && t.t !== 'comment') out.push(i); }); return out; }
function hbNextSig(h, i) { const k = h.pos.get(i); const j = k === undefined ? undefined : h.sig[k + 1]; return j === undefined ? '' : h.toks[j].v; }
function hbPrevSig(h, i) { const k = h.pos.get(i); const j = k === undefined ? undefined : h.sig[k - 1]; return j === undefined ? '' : h.toks[j].v; }
// files: { name: text }, all files of the project and of its libraries together. names: { hebrew: English }, the file
// kavana-hebrew.json. opts.defaults: false leaves out what a Hebrew site gets by itself.
// Returns { name: { text, map, hebrew, problems, source } }, and back (not listed): the way back from English.
function project(files, names, opts) {
  const o = opts || {};
  const dict = names || {};
  const out = nameMap();
  const all = Object.keys(files || {});
  const heb = [];
  // missing: the Hebrew words that stand in the English text under a temporary name, each with its first place
  // words: every Hebrew name and word that stands in the code, an interface also without its mark
  const back = { names: new Map(), keys: new Map(), latin: new Set(), declared: new Set(), dict: dict, temps: new Map(), missing: new Map(), words: new Set() };
  Object.defineProperty(out, 'back', { value: back, enumerable: false });
  all.forEach(function (f) {
    const src = typeof files[f] === 'string' ? files[f] : String(files[f] || '');
    out[f] = { text: files[f], map: null, hebrew: false, problems: [], source: src };
    if (!HB_HEB.test(src)) return;
    const toks = heScan(src);
    const language = hbLanguage(toks);
    if (language !== false) heb.push({ file: f, src: src, toks: toks, sure: language });
  });
  // a file that does not say its language takes that of the site
  if (heb.some(function (h) { return !h.sure; })) {
    const site = all.find(function (f) { return !heb.some(function (h) { return h.file === f && h.sure; }) && parse(out[f].source).ast.decls.some(function (d) { return d && d.kind === 'website'; }); });
    if (site !== undefined) for (let i = heb.length - 1; i >= 0; i--) if (!heb[i].sure) heb.splice(i, 1);
  }
  if (!heb.length) return out;

  // a temporary name for a word that has no English: the letters of the word
  const temps = back.temps, taken = new Set();
  heb.forEach(function (h) { h.toks.forEach(function (t) { if (t.t === 'word' && !HB_HEB.test(t.v)) { back.latin.add(t.v); taken.add(t.v.toLowerCase()); } }); });
  const temp = function (w) {
    let t = temps.get(w);
    if (t !== undefined) return t;
    const base = 'he_' + hbTranslit(w);
    t = base;
    for (let k = 2; taken.has(t.toLowerCase()); k++) t = base + '_' + k;
    taken.add(t.toLowerCase()); temps.set(w, t);
    return t;
  };
  const baseOf = function (w) { return hbBaseOf(w, dict, temp); };

  // ---- pass 1: the words that are certain, temporary names for the others, and the tree of that text
  heb.forEach(function (h) {
    const toks = h.toks;
    h.sig = hbSigToks(toks);
    h.pos = new Map(h.sig.map(function (i, k) { return [i, k]; }));
    h.en = new Array(toks.length); h.open = new Array(toks.length);
    const places = hbPlaces(toks, h.sig);
    h.sig.forEach(function (i, k) {
      const t = toks[i];
      if (t.t !== 'word') return;
      const at = function (n) { return h.sig[n] === undefined ? null : toks[h.sig[n]]; };
      const r = places.has(i) ? { en: places.get(i) } : hbFirst(t.v, at(k - 1), at(k - 2), at(k + 1));
      if (r.open) h.open[i] = true; else h.en[i] = r.en;
    });
    let p1 = '';
    h.p1 = new Map();   // the place in the text of pass 1 -> the token
    toks.forEach(function (t, i) {
      if (t.t !== 'space' && t.t !== 'comment') h.p1.set(p1.length, i);
      if (h.open[i]) p1 += HB_IFACE.test(t.v) ? 'I_' + temp(t.v.replace(HB_IFACE, '')) : temp(t.v);
      else p1 += t.t === 'word' ? h.en[i] : t.t === 'space' ? t.v.replace(HB_MARKS, '') : t.t === 'comment' ? hbCommentEn(t.v, baseOf) : t.v;
    });
    h.ast = parse(p1).ast;
    h.ph = new Map(); h.forms = []; h.before = new Map(); h.after = new Map(); h.quoted = new Map();
  });

  // ---- what every file declares, so that each name gets the case of its kind
  const dirOf = function (f) { const parts = []; String(f).replace(/\\/g, '/').split('/').forEach(function (s) { if (!s || s === '.') return; if (s === '..' && parts.length && parts[parts.length - 1] !== '..') parts.pop(); else parts.push(s); }); parts.pop(); return parts.join('/'); };
  const hebOf = new Map(heb.map(function (h) { return [h.file, h]; }));
  const trees = all.map(function (f) { const h = hebOf.get(f) || null; return { file: f, h: h, ast: h ? h.ast : parse(out[f].source).ast }; });
  const libDirs = new Set();
  trees.forEach(function (x) { const d = dirOf(x.file); if (d && x.ast.decls.some(function (y) { return y && y.kind === 'library'; })) libDirs.add(d); });
  trees.forEach(function (x) {
    let d = dirOf(x.file);
    while (d && !libDirs.has(d)) d = d.indexOf('/') < 0 ? '' : d.slice(0, d.lastIndexOf('/'));
    x.scope = d;
    // the word of the source at a place of the tree
    x.src = function (s, fallback) { if (!x.h) return fallback; const i = x.h.p1.get(s); return i === undefined ? fallback : x.h.toks[i].v; };
    x.key = function (s, fallback) { return baseOf(String(x.src(s, fallback))).toLowerCase(); };
  });
  const decls = new Map();   // the English without its case -> [{ kind, scope, node, x }]
  const libScopes = new Map();
  const declare = function (x, tok, kind, node) {
    if (!tok) return;
    back.declared.add(String(x.src(tok.s, tok.v)));
    const key = x.key(tok.s, tok.v);
    if (!decls.has(key)) decls.set(key, []);
    decls.get(key).push({ kind: kind, scope: x.scope, node: node, x: x });
    if (kind === 'library') libScopes.set(key, x.scope);
  };
  trees.forEach(function (x) {
    x.ast.decls.forEach(function (d) {
      if (!d) return;
      if (d.kind === 'website') {
        d.pages.forEach(function (pg) { declare(x, pg.nameTok, 'page', pg); });
        (d.zones || []).forEach(function (z) { declare(x, z.nameTok, 'zone', z); });
      }
      if (d.kind === 'database') d.tables.forEach(function (t) { declare(x, t.nameTok, 'table', t); });
      if (d.kind === 'api') d.entries.forEach(function (e) { declare(x, e.nameTok, 'entry', e); });
      else declare(x, d.nameTok, d.kind, d);
    });
  });
  const found = function (key, scope, kinds) { return (decls.get(key) || []).find(function (d) { return d.scope === scope && kinds.indexOf(d.kind) >= 0; }) || null; };

  // ---- types: what a value is expected to be
  const typeInfo = function (x, t) {
    if (!t) return null;
    if (t.lib === LIB_NAME) return { cls: 'shape', name: t.base, list: t.list };
    const word = String(x.src(t.baseS, t.base));
    const en = t.lib ? null : HB_HEB.test(word) ? HB.types.get(word) || HB.enums.get(word) : word;
    if (en && hbOwn(ENUMS, en)) return { cls: 'enum', name: en, list: t.list };
    if (en && (hbOwn(SCALARS, en) || hbOwn(SPECIAL_TYPES, en))) return { cls: en, list: t.list };
    return { cls: 'data', key: baseOf(word).toLowerCase(), list: t.list };
  };
  const partType = function (p) {
    const t = p.type;
    if (t.name.indexOf(LIB_NAME + '.') === 0) return { cls: 'shape', name: t.name.slice(LIB_NAME.length + 1), list: t.list };
    return hbOwn(ENUMS, t.name) ? { cls: 'enum', name: t.name, list: t.list } : { cls: t.name, list: t.list };
  };
  const named = function (x, list) { return (list || []).filter(function (p) { return p.nameTok; }).map(function (p) { return { key: x.key(p.nameTok.s, p.name), type: typeInfo(x, p.type) }; }); };

  // ---- pass 2: each open word gets the English of its place
  const finalOf = function (h, i) { return h.en[i] !== undefined ? h.en[i] : null; };
  const set = function (x, s, en) { const i = x.h.p1.get(s); if (i !== undefined && x.h.open[i] && x.h.en[i] === undefined) x.h.en[i] = en; return i; };
  const nameAt = function (x, s, pascal) { const i = x.h.p1.get(s); if (i !== undefined && x.h.open[i] && x.h.en[i] === undefined) x.h.en[i] = hbCased(baseOf(x.h.toks[i].v), pascal); };
  // a name that is declared. bare: a function or a var, which is used with nothing in front of it. There the word of a
  // built-in name keeps that English, so that the check says it is taken. Everywhere else it is a name like any other.
  const nameDecl = function (x, tok, pascal, bare) {
    if (!tok) return;
    const b = bare ? HB.builtins.get(String(x.src(tok.s, tok.v))) : null;
    if (b === 'goto' || b === 'open' || b === 'notify' || b === 'now') set(x, tok.s, b);
    else nameAt(x, tok.s, pascal);
  };
  // the English of a name that is used: a local name, then what its expected type says, then what is declared
  const refWord = function (w, ctx, type, paren, inAction) {
    const base = baseOf(w), key = base.toLowerCase();
    if (ctx.locals.has(key)) return hbCased(base, false);
    const seen = (decls.get(key) || []).filter(function (d) { return d.scope === ctx.scope || d.kind === 'library'; });
    const has = function (kinds) { return seen.some(function (d) { return kinds.indexOf(d.kind) >= 0; }); };
    const cls = type ? type.cls : '';
    if ((cls === 'page' && has(['page'])) || (cls === 'table' && has(['table'])) || ((cls === 'shape' || cls === 'data') && has(['data']))) return hbCased(base, true);
    if (has(['var', 'function', 'entry'])) return hbCased(base, false);
    if (seen.length) return hbCased(base, true);
    return hbCased(base, paren && !inAction);
  };
  const setRef = function (x, s, ctx, type, inAction) { const i = x.h.p1.get(s); if (i !== undefined && x.h.open[i] && x.h.en[i] === undefined) x.h.en[i] = refWord(x.h.toks[i].v, ctx, type, hbNextSig(x.h, i) === '(', inAction); };
  const bindings = function (x, block, into) {
    ((block && block.stmts) || []).forEach(function (st) {
      if (st.bind) { into.add(x.key(st.bind.ns, st.bind.name)); back.declared.add(String(x.src(st.bind.ns, st.bind.name))); }
      if (st.block) bindings(x, st.block, into);
    });
    return into;
  };
  const words = function (x, w, ctx) {
    if (!w || w.kind !== 'words') return;
    [w.intent].concat(w.agents || []).forEach(function (n) { if (n && n.tok) { const i = x.h.p1.get(n.tok.s); if (i !== undefined) x.h.ph.set(i, ctx); } });
  };
  const members = function (x, path, ctx) {
    const head = x.key(path[0].s, path[0].name);
    const lib = !ctx.locals.has(head) && found(head, ctx.scope, ['import']);
    path.slice(1).forEach(function (m, n) {
      const i = x.h.p1.get(m.s);
      if (i === undefined || !x.h.open[i] || x.h.en[i] !== undefined) return;
      const d = lib && n === 0 ? (decls.get(x.key(m.s, m.name)) || []).find(function (y) { return y.scope === libScopes.get(head); }) : null;
      x.h.en[i] = hbCased(baseOf(x.h.toks[i].v), d ? !!HB_PASCAL[d.kind] : lib && n === 0 && hbNextSig(x.h, i) === '(');
    });
  };
  const ref = function (x, v, ctx, type, inAction) {
    if (!v.path.length) return;
    const h = v.path[0], i = x.h.p1.get(h.s);
    if (i !== undefined && x.h.open[i] && x.h.en[i] === undefined) {
      const w = x.h.toks[i].v, key = baseOf(w).toLowerCase();
      let en = null;
      if (v.path.length === 1 && !ctx.locals.has(key)) {
        const ev = HB.enums.get(w);
        if (w === HE.builtins.now) en = 'now';
        else if (type && type.cls === 'enum') en = ev && ENUMS[type.name].indexOf(ev) >= 0 ? ev : null;
        else if (!type && ev && !decls.has(key) && Object.keys(ENUMS).some(function (n) { return ENUMS[n].indexOf(ev) >= 0; })) en = ev;
      }
      x.h.en[i] = en || refWord(w, ctx, type, hbNextSig(x.h, i) === '(', inAction);
    }
    members(x, v.path, ctx);
  };
  const value = function (x, v, ctx, type) {
    if (!v) return;
    if (v.kind === 'ref') ref(x, v, ctx, type, false);
    else if (v.kind === 'list') v.items.forEach(function (y) { value(x, y, ctx, type ? Object.assign({}, type, { list: false }) : null); });
    else if (v.kind === 'obj') object(x, v, ctx, type);
    else if (v.kind === 'words') words(x, v, ctx);
  };
  const object = function (x, v, ctx, type) {
    const shape = type && type.cls === 'shape' && hbOwn(DATA_LIB, type.name) ? DATA_LIB[type.name] : null;
    const data = !shape && type && type.cls === 'data' ? (found(type.key, ctx.scope, ['data']) || (decls.get(type.key) || []).find(function (d) { return d.kind === 'data'; })) : null;
    const fields = data ? named(data.x, data.node.fields) : [];
    v.entries.forEach(function (en) {
      if (!en.keyTok) return;
      let t = null;
      if (shape) {
        const w = String(x.src(en.keyTok.s, en.key));
        const f = shape.find(function (y) { return HE.fields[y.name] === w || y.name === w; });
        if (f) { set(x, en.keyTok.s, f.name); t = partType(f); } else nameAt(x, en.keyTok.s, false);
      } else {
        nameAt(x, en.keyTok.s, false);
        const f = fields.find(function (y) { return y.key === x.key(en.keyTok.s, en.key); });
        if (f) t = f.type;
      }
      value(x, en.value, ctx, t);
    });
  };
  // how: { part: true } a ready-made webpart, { builtin: true } goto, open or notify, { rows: true } a row of a table
  const args = function (x, list, params, ctx, how) {
    let pos = 0;
    (list || []).forEach(function (a) {
      let p = null;
      if (a.nameTok) {
        const w = String(x.src(a.nameTok.s, a.name));
        if (how.part) {
          p = params.find(function (y) { return HE.params[y.en] === w || y.en === w; });
          if (p) set(x, a.nameTok.s, p.en); else nameAt(x, a.nameTok.s, false);
        } else if (how.builtin) {
          const en = HB.builtins.get(w) || w;
          p = params.find(function (y) { return y.en === en; });
          if (p) set(x, a.nameTok.s, en); else nameAt(x, a.nameTok.s, false);
        } else {
          nameAt(x, a.nameTok.s, false);
          const key = x.key(a.nameTok.s, a.name);
          p = params.find(function (y) { return y.key === key; });
        }
      } else if (!how.rows) p = params[pos++];
      value(x, a.value, ctx, p ? p.type : null);
    });
  };
  const call = function (x, c, ctx) {
    const path = c.path;
    if (!path || !path.length) return;
    const h = path[0], hw = String(x.src(h.s, h.name)), hk = baseOf(hw).toLowerCase(), local = ctx.locals.has(hk);
    let params = [], how = {};
    if (path.length === 1) {
      const b = HB_HEB.test(hw) ? HB.builtins.get(hw) : hw;
      if (!local && b && hbOwn(BUILTIN_ACTIONS, b)) {
        set(x, h.s, b); how = { builtin: true };
        params = BUILTIN_ACTIONS[b].params.map(function (p) { return { en: p.name, type: partType(p) }; });
      } else {
        setRef(x, h.s, ctx, null, true);
        const f = found(hk, ctx.scope, ['function']);
        if (f) params = named(f.x, f.node.params);
      }
    } else {
      let n = 0, scope = ctx.scope;
      if (!local && found(hk, ctx.scope, ['import'])) { nameAt(x, h.s, true); scope = libScopes.get(hk); n = 1; }
      const head = path[n], k = x.key(head.s, head.name), next = path[n + 1];
      const d = next && !(n === 0 && local) ? found(k, scope, ['service', 'table']) : null;
      if (!next) {
        nameAt(x, head.s, false);
        const f = found(k, scope, ['function']);
        if (f) params = named(f.x, f.node.params);
      } else if (d && d.kind === 'table') {
        nameAt(x, head.s, true);
        if (String(x.src(next.s, next.name)) === HE.builtins.add) set(x, next.s, 'add'); else nameAt(x, next.s, false);
        how = { rows: true };
        params = named(d.x, d.node.columns);
      } else if (d) {
        nameAt(x, head.s, true); nameAt(x, next.s, false);
        const want = x.key(next.s, next.name);
        const fn = d.node.functions.find(function (f) { return f.nameTok && d.x.key(f.nameTok.s, f.name) === want; });
        if (fn) params = named(d.x, fn.params);
      } else {
        // a signal sent to a webpart
        if (n === 0) setRef(x, head.s, ctx, null, true); else nameAt(x, head.s, false);
        const last = path[path.length - 1], want = x.key(last.s, last.name);
        trees.some(function (t) {
          return t.ast.decls.some(function (i) {
            const sg = i && i.kind === 'interface' && i.signals.find(function (s) { return s.nameTok && t.key(s.nameTok.s, s.name) === want; });
            if (sg) params = named(t, sg.params);
            return !!sg;
          });
        });
      }
      path.slice(n + 1).forEach(function (m) { nameAt(x, m.s, false); });
    }
    args(x, c.args, params, ctx, how);
  };
  const act = function (x, a, ctx) {
    if (!a) return;
    if (a.kind === 'words') words(x, a, ctx);
    else if (a.kind === 'actblock') a.acts.forEach(function (y) { act(x, y, ctx); });
    else call(x, a, ctx);
  };
  const stmt = function (x, st, ctx) {
    if (st.bind && st.bind.ns !== undefined) nameAt(x, st.bind.ns, false);
    if (st.kind === 'use') {
      const ready = st.lib === LIB_NAME;
      if (st.libTok && !ready) nameAt(x, st.libTok.s, true);
      if (st.nameTok) nameAt(x, st.nameTok.s, true);
      let params = [];
      if (ready && hbOwn(PARTS, st.name)) params = PARTS[st.name].params.map(function (p) { return { en: p.name, type: partType(p) }; });
      else if (st.nameTok) {
        const key = x.key(st.nameTok.s, st.name);
        const d = found(key, st.lib ? libScopes.get(x.key(st.libTok.s, st.lib)) : ctx.scope, ['webpart']);
        if (d) params = named(d.x, d.node.params);
      }
      args(x, st.args, params, ctx, ready ? { part: true } : {});
      block(x, st.block, ctx);
      if (ready && st.name === 'Form') x.h.forms.push(st);
    } else if (st.kind === 'custom') words(x, st.words, ctx);
    else if (st.kind === 'on') {
      const inner = new Set(ctx.locals);
      st.signals.forEach(function (sg) {
        nameAt(x, sg.s, false);
        sg.params.forEach(function (p) { nameAt(x, p.s, false); inner.add(x.key(p.s, p.name)); back.declared.add(String(x.src(p.s, p.name))); });
      });
      act(x, st.act, { scope: ctx.scope, locals: inner });
    } else if (st.kind === 'when') { words(x, st.cond, ctx); act(x, st.act, ctx); }
    else if (st.kind === 'return' && st.value) { if (st.value.kind === 'ref') ref(x, st.value, ctx, null, false); else stmt(x, st.value, ctx); }
  };
  const block = function (x, b, ctx) { ((b && b.stmts) || []).forEach(function (st) { stmt(x, st, ctx); }); };
  // A role in quotes, @auth("מנהל"): the check reads the words of an @auth in the English, so the name of a role in them is
  // turned, and the check says K033 there.
  const quotedRole = function (x, v, ctx) {
    const s = v && v.kind === 'str' ? v : v && v.kind === 'words' ? v.human : null;
    if (!s) return;
    const said = String(s.value).trim(), i = x.h.p1.get(s.s);
    const role = [].concat(...decls.values()).find(function (d) { return d.kind === 'role' && d.node.nameTok && String(d.x.src(d.node.nameTok.s, d.node.name)) === said; });
    if (role && i !== undefined) x.h.quoted.set(i, refWord(said, ctx, { cls: 'role' }, false, false));
  };
  // only a name in the brackets of @auth is a role: words say how people sign in
  const decos = function (x, ds, ctx) {
    (ds || []).forEach(function (d) {
      (d.args || []).forEach(function (a) {
        const role = d.name === 'auth' && a.value && a.value.kind === 'ref';
        if (d.name === 'auth' && !role) quotedRole(x, a.value, ctx);
        value(x, a.value, ctx, role ? { cls: 'role' } : null);
      });
    });
  };
  const typeName = function (x, t) {
    if (!t) return;
    if (t.lib && t.lib !== LIB_NAME) nameAt(x, t.s, true);
    const i = x.h.p1.get(t.baseS);
    if (i === undefined || !x.h.open[i] || x.h.en[i] !== undefined) return;
    const w = x.h.toks[i].v, option = HB.enums.get(w);
    x.h.en[i] = (!t.lib && (HB.types.get(w) || (option && hbOwn(ENUMS, option) ? option : null))) || hbPascal(baseOf(w));
  };
  // parameters, fields and columns. Returns their keys.
  const declared = function (x, list, ctx) {
    return (list || []).map(function (p) {
      nameDecl(x, p.nameTok, false);
      if (p.decorators) decos(x, p.decorators, ctx);
      typeName(x, p.type);
      if (p.def) value(x, p.def, ctx, typeInfo(x, p.type));
      if (!p.nameTok) return '';
      back.declared.add(String(x.src(p.nameTok.s, p.name)));
      return x.key(p.nameTok.s, p.name);
    });
  };
  // settings: those of the service of the function, and nothing for a function that stands alone
  const fnDecl = function (x, n, settings) {
    nameDecl(x, n.nameTok, false, !settings);
    if (n.nameTok) back.declared.add(String(x.src(n.nameTok.s, n.name)));
    const ctx = { scope: x.scope, locals: new Set(settings) };
    decos(x, n.decorators, ctx);
    declared(x, n.params, ctx).forEach(function (k) { ctx.locals.add(k); });
    words(x, n.words, ctx);
    (n.steps || []).forEach(function (st) { if (st.kind === 'words') words(x, st, ctx); else call(x, st, ctx); });
  };
  const declaration = function (x, d) {
    const top = { scope: x.scope, locals: new Set() };
    if (d.kind === 'function') { fnDecl(x, d); return; }
    if (d.kind !== 'api') nameDecl(x, d.nameTok, !!HB_PASCAL[d.kind], d.kind === 'var');
    decos(x, d.decorators, top);
    if (d.kind === 'zone') words(x, d.words, top);
    else if (d.kind === 'website') {
      words(x, d.words, top);   // app("...") and website("...")
      (d.zones || []).forEach(function (z) { declaration(x, z); });
      ((d.theme && d.theme.entries) || []).forEach(function (e) {
        const i = x.h.p1.get(e.keyTok.s);
        if (i !== undefined && x.h.open[i] && x.h.en[i] === undefined) x.h.en[i] = HB.theme.get(x.h.toks[i].v) || hbCamel(baseOf(x.h.toks[i].v));
        value(x, e.value, top, null);
      });
      if (d.layout) block(x, d.layout.block, { scope: x.scope, locals: bindings(x, d.layout.block, new Set()) });
      d.pages.forEach(function (pg) {
        nameDecl(x, pg.nameTok, true); decos(x, pg.decorators, top);
        block(x, pg.body, { scope: x.scope, locals: bindings(x, pg.body, new Set()) });
      });
    } else if (d.kind === 'webpart') {
      const ctx = { scope: x.scope, locals: new Set() };
      declared(x, d.params, top).forEach(function (k) { ctx.locals.add(k); });
      d.impls.forEach(function (im) { if (im.lib) nameAt(x, im.s, true); nameAt(x, im.baseS, true); });
      bindings(x, d.body, ctx.locals);
      block(x, d.body, ctx);
    } else if (d.kind === 'interface') {
      d.signals.forEach(function (sg) {
        nameDecl(x, sg.nameTok, false);
        if (sg.nameTok) back.declared.add(String(x.src(sg.nameTok.s, sg.name)));
        declared(x, sg.params, top);
      });
    } else if (d.kind === 'data') declared(x, d.fields, top);
    else if (d.kind === 'database') d.tables.forEach(function (t) { nameDecl(x, t.nameTok, true); decos(x, t.decorators, top); declared(x, t.columns, top); });
    else if (d.kind === 'service') {
      const settings = [];
      d.settings.forEach(function (s) {
        nameDecl(x, s.nameTok, false);
        typeName(x, s.type);
        value(x, s.value, top, typeInfo(x, s.type));
        if (s.nameTok) { settings.push(x.key(s.nameTok.s, s.name)); back.declared.add(String(x.src(s.nameTok.s, s.name))); }
      });
      d.functions.forEach(function (fn) { fnDecl(x, fn, settings); });
    } else if (d.kind === 'api') {
      d.entries.forEach(function (e) {
        nameDecl(x, e.nameTok, false); decos(x, e.decorators, top); words(x, e.words, top);
        (e.value || []).forEach(function (a) { value(x, a.value, top, null); });
      });
    } else if (d.kind === 'var') { typeName(x, d.type); value(x, d.value, top, typeInfo(x, d.type)); }
  };
  trees.forEach(function (x) { if (x.h) x.ast.decls.forEach(function (d) { if (d) declaration(x, d); }); });

  // the words that stand in no place of the tree, such as words after a mistake
  heb.forEach(function (h) {
    h.toks.forEach(function (t, i) {
      if (!h.open[i] || h.en[i] !== undefined) return;
      const base = baseOf(t.v), seen = decls.get(base.toLowerCase());
      const prev = hbPrevSig(h, i);
      h.en[i] = hbCased(base, seen ? seen.every(function (d) { return !!HB_PASCAL[d.kind]; }) : hbNextSig(h, i) === '(' && prev !== '=>' && prev !== '.');
    });
  });

  // ---- what a Hebrew site gets by itself: it reads from right to left, its language is Hebrew, and the button of
  // a ready-made form says שליחה. Each piece stands on a line that is there.
  if (o.defaults !== false) {
    heb.forEach(function (h) {
      h.ast.decls.forEach(function (d) {
        if (!d || d.kind !== 'website') return;
        const has = function (n) { return d.decorators.some(function (x) { return x.name === n; }); };
        const i = h.p1.get(d.s);
        if (i !== undefined && !has('lang')) h.before.set(i, (has('rtl') ? '' : '@rtl ') + '@lang("he") ');
      });
      h.forms.forEach(function (st) {
        if (!st.hasArgs || !st.argsClosed) return;
        const given = st.args.some(function (a) { return a.nameTok && finalOf(h, h.p1.get(a.nameTok.s)) === 'submitLabel'; });
        if (given || st.args.filter(function (a) { return !a.nameTok; }).length > 3) return;
        const k = h.pos.get(h.p1.get(st.argsE - 1));
        const j = k === undefined ? undefined : h.sig[k - 1];
        if (j !== undefined) h.after.set(j, (h.toks[j].v === '(' ? '' : h.toks[j].v === ',' ? ' ' : ', ') + 'submitLabel: "שליחה"');
      });
    });
  }

  // ---- the English text of each file, and its map
  const remember = function (en, word, key) {
    if (!HB_HEB.test(word)) return;
    back.words.add(word).add(word.replace(HB_IFACE, ''));
    if (!back.names.has(en)) back.names.set(en, word);
    if (key && !back.keys.has(en)) back.keys.set(en, word);
  };
  const lacks = function (en, word, file, at) {
    const base = word.replace(HB_IFACE, ''), tmp = temps.get(base);
    if (tmp !== undefined && en.replace(/^I_/, '').toLowerCase() === tmp.toLowerCase() && !back.missing.has(base)) back.missing.set(base, { file: file, at: at });
  };
  heb.forEach(function (h) {
    let text = '';
    const map = [], spots = new Array(h.toks.length);
    const emit = function (hs, he, s, eq) {
      if (!s.length && hs === he) return;
      const es = text.length;
      text += s;
      const last = map[map.length - 1];
      if (eq && last && last.eq && last.he === hs && last.ee === es) { last.he = he; last.ee = text.length; }
      else map.push({ hs: hs, he: he, es: es, ee: text.length, eq: eq });
    };
    // a placeholder of a text: the names inside the braces are turned, the text around them is not
    const placeholders = function (t, ctx) {
      const raw = h.src.slice(t.s, t.e);
      const re = new RegExp(HB_HOLDER.source, 'g');
      let done = 0, m;
      const word = function (from, w, en) { emit(t.s + done, t.s + from, raw.slice(done, from), true); emit(t.s + from, t.s + from + w.length, en, en === w); done = from + w.length; };
      while ((m = re.exec(raw))) {
        if (!m[1]) continue;
        const w = m[1];
        const en = !HB_HEB.test(w) ? w : w === HE.builtins.now && !ctx.locals.has(baseOf(w).toLowerCase()) ? 'now' : refWord(w, ctx, null, false, false);
        remember(en, w, false);
        lacks(en, w, h.file, t.s + m.index + 1);
        word(m.index + 1, w, en);
        const head = baseOf(w).toLowerCase(), lib = found(head, ctx.scope, ['import']);
        let at = m.index + 1 + w.length;
        m[2].split('.').slice(1).forEach(function (seg, n) {
          const d = lib && n === 0 ? (decls.get(baseOf(seg).toLowerCase()) || []).find(function (y) { return y.scope === libScopes.get(head); }) : null;
          const to = HB_HEB.test(seg) ? hbCased(baseOf(seg), d ? !!HB_PASCAL[d.kind] : false) : seg;
          remember(to, seg, false);
          lacks(to, seg, h.file, t.s + at + 1);
          word(at + 1, seg, to);
          at += 1 + seg.length;
        });
      }
      emit(t.s + done, t.e, raw.slice(done), true);
    };
    h.toks.forEach(function (t, i) {
      if (h.before.has(i)) emit(t.s, t.s, h.before.get(i), false);
      const es = text.length;
      if (t.t === 'word') {
        const en = h.en[i];
        emit(t.s, t.e, en, en === h.src.slice(t.s, t.e));
        remember(en, t.v, hbNextSig(h, i) === ':');
        lacks(en, t.v, h.file, t.s);
      } else if (t.t === 'space') {
        // the marks of direction are dropped
        const re = /[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]+/g, raw = h.src.slice(t.s, t.e);
        let done = 0, m;
        while ((m = re.exec(raw))) { emit(t.s + done, t.s + m.index, raw.slice(done, m.index), true); emit(t.s + m.index, t.s + re.lastIndex, '', false); done = re.lastIndex; }
        emit(t.s + done, t.e, raw.slice(done), true);
      } else if (t.t === 'comment') { const v = hbCommentEn(t.v, baseOf); emit(t.s, t.e, v, v === t.v); }
      else if (t.t === 'str' && h.ph.has(i)) placeholders(t, h.ph.get(i));
      else if (t.t === 'str' && h.quoted.has(i)) emit(t.s, t.e, '"' + h.quoted.get(i) + '"', false);
      else emit(t.s, t.e, t.v, true);
      spots[i] = [es, text.length];
      if (h.after.has(i)) emit(t.e, t.e, h.after.get(i), false);
    });
    // a data shape or an interface cannot take the word of a type
    const problems = [];
    h.ast.decls.forEach(function (d) {
      if (!d || (d.kind !== 'data' && d.kind !== 'interface') || !d.nameTok) return;
      const i = h.p1.get(d.nameTok.s);
      if (i === undefined || !HB.types.has(h.toks[i].v)) return;
      problems.push({ code: 'H003', sev: 'error', s: spots[i][0], e: spots[i][1], hs: h.toks[i].s, he: h.toks[i].e,
        msg: "'" + h.toks[i].v + "' is a type of the language, so it cannot name " + (d.kind === 'data' ? 'a data shape.' : 'an interface.') });
    });
    out[h.file] = { text: text, map: map, hebrew: true, problems: problems, source: h.src };
  });
  return out;
}

// ---------------------------------------------------------------- offsets
// side 's': the offset is where something starts. side 'e': where something ends.
function hbFirstPiece(map, fits) { let lo = 0, hi = map.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (fits(map[mid])) hi = mid; else lo = mid + 1; } return lo < map.length ? map[lo] : null; }
// from the English text to the Hebrew file
function toHe(map, off, side) {
  if (!map || !map.length) return off;
  const end = side === 'e';
  const p = hbFirstPiece(map, end ? function (x) { return x.ee >= off; } : function (x) { return x.ee > off; });
  if (!p) return map[map.length - 1].he;
  if (off <= p.es) return p.hs;
  return p.eq ? p.hs + (off - p.es) : end ? p.he : p.hs;
}
// from the Hebrew file to the English text
function toEn(map, off, side) {
  if (!map || !map.length) return off;
  const end = side === 'e';
  const p = hbFirstPiece(map, end ? function (x) { return x.he >= off; } : function (x) { return x.he > off; });
  if (!p) return map[map.length - 1].ee;
  if (off <= p.hs) return p.es;
  return p.eq ? p.es + (off - p.hs) : end ? p.ee : p.es;
}

// ---------------------------------------------------------------- the way back: English into Hebrew
// names: what project() returned, or the names of kavana-hebrew.json ({ hebrew: English })
function hbBackOf(names) {
  if (names && names.back) return names.back;
  const back = { names: new Map(), keys: new Map(), latin: new Set(), declared: new Set(), dict: names || {} };
  Object.keys(back.dict).forEach(function (he) {
    const en = back.dict[he];
    if (typeof en !== 'string') return;
    [hbPascal(en), hbCamel(en)].forEach(function (k) { if (!back.names.has(k)) back.names.set(k, he); });
  });
  return back;
}
// the Hebrew of a word of the language, or of a word that needs no answer
function hbLang(en, tables) {
  const list = tables || ['keywords', 'types', 'enums', 'builtins', 'descriptions', 'parts', 'shapes', 'params', 'fields', 'theme', 'decorators', 'contextWords', 'extra'];
  for (let i = 0; i < list.length; i++) if (hbOwn(HE[list[i]], en)) return HE[list[i]][en];
  return null;
}
// the Hebrew word that shows an English name
function heName(english, names) {
  const back = hbBackOf(names), en = String(english);
  if (back.latin.has(en)) return en;
  if (back.names.has(en)) return back.names.get(en);
  if (en.indexOf('I_') === 0 && en.length > 2) { const r = heName(en.slice(2), names); return r === en.slice(2) ? en : 'ממשק_' + r; }
  return hbLang(en) || hbDecode(en) || (hbCamel(en) !== en ? hbLang(hbCamel(en)) : null) || en;
}
// place: the word starts a declaration here as a word of a place (hbPlaces)
function hbWordHe(w, prev, prev2, next, back, place) {
  const pv = prev ? prev.v : '', p2 = prev2 ? prev2.v : '', nv = next ? next.v : '';
  if (pv === '@') return hbOfTable(HE.decorators, w) || w;
  if (w === LIB_NAME) return HE.parts.WebpartsCommon;
  if (pv === '.' && (p2 === LIB_NAME || p2 === HE.parts.WebpartsCommon)) return hbLang(w, ['parts', 'shapes']) || w;
  if (nv === ':' && hbOwn(HE.descriptions, w)) return HE.descriptions[w];
  if (w === 'decisions' && (nv === '(' || nv === ':')) return HE.contextWords.decisions;
  if (back.latin.has(w)) return w;
  if (place) return HE.contextWords[w];
  if (nv === ':') { const k = back.keys.get(w) || hbLang(w, ['params', 'fields', 'theme']); if (k) return k; }
  const tables = ['keywords', 'types', 'enums', 'builtins', 'parts', 'shapes', 'params', 'fields', 'theme'];
  // app and webapp may be names too: among other words, where they start no declaration, they are not the words of a place
  if (!((w === 'app' || w === 'webapp') && (prev || next))) tables.push('contextWords');
  const t = back.names.get(w) || hbLang(w, tables);
  if (t) return t;
  if (w.indexOf('I_') === 0 && w.length > 2) { const r = hbWordHe(w.slice(2), null, null, null, back); return r === w.slice(2) ? w : 'ממשק_' + r; }
  return hbDecode(w) || w;
}
// the names in the braces of a description, turned back
function hbHoldersHe(str, back) {
  const turn = function (w) { return HB_HEB.test(w) || back.latin.has(w) ? w : back.names.get(w) || hbLang(w) || hbDecode(w) || w; };
  return str.replace(new RegExp(HB_HOLDER.source, 'g'), function (all, name, members) {
    return name === undefined ? all : '{' + turn(name) + members.split('.').map(function (m, i) { return i ? '.' + turn(m) : ''; }).join('') + '}';
  });
}
// a piece of Kavana source that the tool wrote in English, in Hebrew
function heFragment(text, names) {
  const back = hbBackOf(names), src = String(text === undefined || text === null ? '' : text);
  // the example that the fix of K402 writes: a Hebrew file gets it in Hebrew words
  if (/^(\(|, )?"google account"\)?$/.test(src)) return src.replace('google account', 'חשבון גוגל');
  const toks = heScan(src), sig = hbSigToks(toks);
  const pos = new Map(sig.map(function (i, k) { return [i, k]; })), places = hbPlaces(toks, sig);
  return toks.map(function (t, i) {
    const k = pos.get(i);
    const at = function (n) { return sig[k + n] === undefined ? null : toks[sig[k + n]]; };
    if (t.t === 'word' && !HB_HEB.test(t.v)) return hbWordHe(t.v, at(-1), at(-2), at(1), back, places.has(i));
    if (t.t === 'comment') return hbCommentHe(t.v, back);
    // the lines of a description that may name data: intent, agent, or a line alone
    if (t.t === 'str' && (sig.length === 1 || (at(-1) && at(-1).v === ':' && at(-2) && /^(intent|agent|כוונה|סוכן)$/.test(at(-2).v)))) return hbHoldersHe(t.v, back);
    return src.slice(t.s, t.e);
  }).join('');
}
// An edit { file, s, e, text, keep } that was made on the English text, as the same edit of the Hebrew file.
// keep: a range of text that was copied from the source. The Hebrew file's own text goes there.
function heEdit(edit, P, names) {
  const p = edit && P && !edit.side ? P[edit.file] : null;
  if (!p || !p.hebrew) return edit;
  let back = P;
  if (names && !names.back && P.back) {
    const more = hbBackOf(names), b = P.back;
    back = { back: { names: new Map([...more.names, ...b.names]), keys: b.keys, latin: b.latin, declared: b.declared, dict: b.dict, temps: b.temps } };
  }
  const s = toHe(p.map, edit.s, 's'), e = edit.e > edit.s ? toHe(p.map, edit.e, 'e') : s;
  const full = String(edit.text);
  if (!edit.keep) {
    // a name that goes after an @ or after the library of the ready-made webparts is read there
    const lead = /(@|WebpartsCommon\.)$/.exec(p.text.slice(Math.max(0, edit.s - 20), edit.s));
    return Object.assign({}, edit, { s: s, e: e, text: lead ? heFragment(lead[1] + full, back).slice(heFragment(lead[1], back).length) : heFragment(full, back) });
  }
  const k0 = edit.keep[0], k1 = edit.keep[1], kept = full.slice(k0, k1);
  let at = p.text.slice(edit.s, edit.e).indexOf(kept);
  at = at >= 0 ? edit.s + at : p.text.indexOf(kept);
  const own = at >= 0 ? p.source.slice(toHe(p.map, at, 's'), toHe(p.map, at + kept.length, 'e')) : heFragment(kept, back);
  const before = heFragment(full.slice(0, k0), back), after = heFragment(full.slice(k1), back);
  return Object.assign({}, edit, { s: s, e: e, text: before + own + after, keep: [before.length, before.length + own.length] });
}

// ---------------------------------------------------------------- what is shown to the user
// a name, a path or a @decorator that stands alone in marks
function hbShown(inner, names) {
  const m = /^(@?)([A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*)*)(\(\))?$/.exec(inner);
  if (!m) return inner;
  if (m[1]) return '@' + (hbOfTable(HE.decorators, m[2]) || m[2]) + (m[3] || '');
  const parts = m[2].split('.');
  return parts.map(function (p, i) { return i > 0 && parts[i - 1] === LIB_NAME ? hbLang(p, ['parts', 'shapes']) || p : heName(p, names); }).join('.') + (m[3] || '');
}
function hbQuoted(text, names) {
  return String(text).replace(/(^|[\s(\[{:,])(['`])([^'`\n]+)\2(?=$|[\s.,:;?!)\]}])/g, function (all, lead, q, inner) { return lead + q + hbShown(inner, names) + q; });
}
// names in kind:Name and in '...' in Hebrew
function heDisplay(text, names) {
  return hbQuoted(text, names).replace(/\b(site|page|webpart|interface|data|database|table|service|function|var|role|api|zone):([A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*)*)/g,
    function (all, kind, name) { return kind + ':' + name.split('.').map(function (n) { return heName(n, names); }).join('.'); });
}
// an address written with Hebrew names, as the tool knows it: webpart:בננה/on:קפיצה -> webpart:Banana/on:jump
function heAddress(address, names) {
  const s = String(address);
  if (!HB_HEB.test(s)) return s;
  const back = hbBackOf(names);
  return hbAddressEn(s, function (w) { return hbBaseOf(w, back.dict, function (x) { const t = back.temps && back.temps.get(x); return t || 'he_' + hbTranslit(x); }); });
}

// ---------------------------------------------------------------- diagnostics
// the Hebrew word for which a mistake was meant: a refused spelling, or one letter away from a word that fits there.
// A word of the language is no mistake.
const HB_WORDS = new Set();
Object.keys(HE).forEach(function (t) { if (t !== 'extra') Object.keys(HE[t]).forEach(function (en) { HB_WORDS.add(HE[t][en]); }); });
function hbNear(word, source, at) {
  if (HB_REFUSED.has(word)) return HB_REFUSED.get(word);
  if (word.length < 4 || HB_WORDS.has(word)) return null;
  const before = source.slice(0, at).replace(HB_MARKS, '');
  const tables = /@$/.test(before) ? ['decorators'] : /רכיבים_מוכנים\s*\.\s*$/.test(before) ? ['parts', 'shapes'] :
    /(^|[\n{};])[ \t]*$/.test(before) ? ['keywords'] : ['keywords', 'types', 'enums', 'builtins', 'parts', 'shapes', 'params', 'fields', 'theme', 'decorators', 'descriptions', 'contextWords'];
  for (let i = 0; i < tables.length; i++) {
    const values = Object.keys(HE[tables[i]]).map(function (k) { return HE[tables[i]][k]; });
    const hit = values.find(function (v) { return levenshtein(word, v) === 1; });
    if (hit) return hit;
  }
  return null;
}
function hbEnglishOf(he) {
  const list = ['keywords', 'decorators', 'parts', 'shapes', 'types', 'enums', 'builtins', 'contextWords'];
  for (let i = 0; i < list.length; i++) if (HB[list[i]].has(he)) return HB[list[i]].get(he);
  return he;
}
// the fix of a diagnostic, for the Hebrew file
function hbFixHe(fix, file, P) {
  const p = P[file], title = fix.title === undefined ? fix.title : hbQuoted(fix.title, P);
  const at = function (s, side) { return toHe(p.map, s, side); };
  if (fix.type === 'insert') return { type: 'insert', at: at(fix.at, 's'), text: heFragment(fix.text, P), title: title };
  if (fix.type === 'edits') return { type: 'edits', title: title, edits: fix.edits.map(function (e) { const x = heEdit(Object.assign({ file: file }, e), P); return { s: x.s, e: x.e, text: x.text }; }) };
  const out = Object.assign({}, fix, { title: title });
  if (fix.s !== undefined) { out.s = at(fix.s, 's'); out.e = fix.e > fix.s ? at(fix.e, 'e') : out.s; }
  if (fix.type === 'replace') out.text = heFragment(fix.text, P);
  return out;
}
// For each Hebrew file: the English s and e stay, hs and he are added (the place in the Hebrew file), and the message
// names things by their Hebrew words. fix stays for the English text, hfix is the same fix of the Hebrew file.
function heDiags(A, P) {
  if (!A || !A.order || !P) return A;
  A.order.forEach(function (f) {
    const rec = A.files[f], p = P[f];
    if (!rec || !p || !p.hebrew || rec.hebrew) return;
    rec.hebrew = true;
    rec.source = p.source;   // hs and he are places in this text
    const list = rec.diags.filter(function (d) { return d.code !== 'K330'; });
    p.problems.forEach(function (q) { list.push({ s: q.s, e: q.e, sev: q.sev, code: q.code, msg: q.msg, fix: null }); });
    if (p.problems.length) list.sort(function (a, b) { return a.s - b.s; });
    const mended = new Map();   // the line of a suggestion -> its word. What follows a wrong word on its line comes from it.
    list.forEach(function (d) {
      d.hs = toHe(p.map, d.s, 's');
      d.he = Math.max(d.hs, toHe(p.map, d.e, 'e'));
      const span = p.source.slice(d.hs, d.he);
      let msg = d.msg;
      // a geresh or gershayim after a letter was meant as a part of a name, unless one of them opens a text on the line
      const mark = d.code === 'K001' ? /[\u05f3\u05f4]/.exec(span) : null, ms = mark ? d.hs + mark.index : 0;
      const lead = mark ? p.source.slice(p.source.lastIndexOf('\n', ms) + 1, ms) : '';
      const inName = /[\u05d0-\u05ea]$/.test(lead) && (HB_HEB.test(p.source.charAt(ms + 1)) || !/(^|[^\u05d0-\u05ea])[\u05f3\u05f4]/.test(lead));
      if (d.code === 'K001' && span.indexOf('\u05be') >= 0) msg += ' Write _ between two words of one name.';
      else if (inName) msg = msg.replace(' Words in a human language go inside quotes.', '') + ' A name cannot hold ' + mark[0] + '.';
      else if (d.code === 'K001' && /[\u05f4\u201c\u201d\u05f3]/.test(span)) msg += ' Write the sign " .';
      // near words: an error on one Hebrew word that nobody declares (an unknown decorator is a warning)
      const m = d.sev === 'error' || d.code === 'K030' ? /^@?([\u05d0-\u05ea][A-Za-z0-9_\u05d0-\u05ea]*)$/.exec(span.replace(HB_MARKS, '')) : null;
      const ws = m ? d.hs + span.indexOf(m[1]) : -1;
      const line = m ? p.source.slice(0, ws).split('\n').length : 0;
      const near = m && !P.back.declared.has(m[1]) && (!mended.has(line) || mended.get(line) === ws) ? hbNear(m[1], p.source, ws) : null;
      if (near && near !== m[1]) {
        mended.set(line, ws);
        msg = msg.replace(/ Did you mean '[^']*'\?/, '') + " Did you mean '" + near + "'?";
        const we = ws + m[1].length, title = "Change to '" + near + "'";
        d.fix = { type: 'replace', s: toEn(p.map, ws, 's'), e: toEn(p.map, we, 'e'), text: hbEnglishOf(near), title: title };
        d.hfix = { type: 'replace', s: ws, e: we, text: near, title: title };
      }
      // names in a list with no marks around them, as in  has no line for: open.
      const listed = hbQuoted(msg, P).replace(/(: )((?:[A-Za-z_]\w*(?: \([^()]*\))?, )*[A-Za-z_]\w*(?: \([^()]*\))?)(?=\.(?:\s|$))/g, function (all, colon, list) {
        return colon + list.replace(/([A-Za-z_]\w*)((?: \([^()]*\))?(?:, |$))/g, function (one, n, rest) { return heName(n, P) + rest; });
      });
      d.msg = listed.replace(/\b(I_)?[Hh]e_[A-Za-z0-9_]+/g, function (n) { return heName(n, P); })
        .replace('page Home at "/" { }', 'עמוד בית בכתובת "/" { }').replace('website Name {', 'אתר שם {');   // the line of code that K010 and K012 offer
      if (d.fix && !d.hfix) d.hfix = hbFixHe(d.fix, f, P);
    });
    rec.diags = list;
  });
  return A;
}

// ---------------------------------------------------------------- the tables are whole
// A list of problems, empty when every word of the language has a Hebrew word and no Hebrew word means two things.
function heCheckTables() {
  const bad = [];
  const need = function (table, keys, what) { keys.forEach(function (k) { if (!hbOwn(HE[table], k) && HB_STAYS.indexOf(k) < 0) bad.push(what + ' ' + k + ' has no Hebrew word'); }); };
  const list = function (o) { return Object.keys(o); };
  const flat = function (lists) { return lists.reduce(function (a, b) { return a.concat(b); }, []); };
  need('keywords', Array.from(KEYWORDS), 'keyword');
  need('decorators', list(DECORATORS), 'decorator');
  need('theme', list(THEME_KEYS), 'theme key');
  need('descriptions', list(WORD_KEYS), 'description line');
  need('types', list(SCALARS).concat(list(SPECIAL_TYPES)), 'type');
  need('enums', list(ENUMS).concat(flat(list(ENUMS).map(function (n) { return ENUMS[n]; }))), 'option');
  need('builtins', list(BUILTIN_ACTIONS).concat(list(BUILTIN_VALUES), list(TABLE_OPS), flat(list(BUILTIN_ACTIONS).map(function (n) { return BUILTIN_ACTIONS[n].params.map(function (p) { return p.name; }); }))), 'built-in name');
  need('parts', [LIB_NAME].concat(list(PARTS)), 'webpart');
  need('params', flat(list(PARTS).map(function (n) { return PARTS[n].params.map(function (p) { return p.name; }); })), 'value');
  need('shapes', list(DATA_LIB), 'data shape');
  need('fields', flat(list(DATA_LIB).map(function (n) { return DATA_LIB[n].map(function (p) { return p.name; }); })), 'field');
  // inside one table no Hebrew word stands for two English words. The fields are read shape by shape, the values part by part.
  const one = function (table, keys, what) {
    const seen = new Map();
    keys.forEach(function (k) { const h = HE[table][k]; if (h === undefined) return; if (seen.has(h) && seen.get(h) !== k) bad.push(what + ': ' + h + ' is ' + seen.get(h) + ' and ' + k); seen.set(h, k); });
  };
  list(HE).forEach(function (t) { if (t !== 'fields') one(t, list(HE[t]), t); });
  list(PARTS).forEach(function (n) { one('params', PARTS[n].params.map(function (p) { return p.name; }), 'webpart ' + n); });
  list(DATA_LIB).forEach(function (n) { one('fields', DATA_LIB[n].map(function (p) { return p.name; }), 'data shape ' + n); });
  // a keyword means one thing everywhere
  list(HE).forEach(function (t) {
    list(HE[t]).forEach(function (en) { const k = HB.keywords.get(HE[t][en]); if (k !== undefined && k !== en) bad.push(t + ': ' + HE[t][en] + ' is the keyword ' + k + ', and ' + en); });
  });
  return bad;
}
