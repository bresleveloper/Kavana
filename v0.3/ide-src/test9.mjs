// Kavana in Hebrew: the words, the projection into English, the way back.
//   node test9.mjs                 the tests
//   node test9.mjs --write-words   writes the table of words into the pages that show it
import fs from 'node:fs';
import os from 'node:os';
import vm from 'node:vm';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const code = ['core1.js', 'core2.js', 'core3.js', 'core4.js', 'samples.js', 'hebrew.js', 'hebrew-cli.js'].map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n') +
  '\n;globalThis.K = { analyzeFolder, computePlan, analyze, parse, applyReviewAnswer, pendingDescriptions, waitingColumns, renameOccurrences, applyEditsTo, decisionEdit, decisionSetEdit, decisionDropEdit, SAMPLES, PARTS, DATA_LIB, ENUMS, HE, HB_STAYS, heCheckTables, heScan, isHebrewFile, project, toHe, toEn, heFragment, heEdit, heDiags, heName, heAddress, heDisplay, heRead, rulesFileText, heNamesLine };';
vm.runInThisContext(code, { filename: 'core-bundle.js' });
const K = globalThis.K;

let failures = 0, checks = 0;
function ok(cond, msg) { checks++; if (!cond) { failures++; console.log('  FAIL: ' + msg); } return cond; }
function say(cond, msg) { if (ok(cond, msg)) console.log('  ok: ' + msg); }
function part(title) { console.log('\n=== ' + title); }

const HE = K.HE;

// ---------------------------------------------------------------- the table of words, on the pages that show it
// Between the two marks of each page. Every English word stands in backticks: the Hebrew pages stay mostly Hebrew.
const WORD_GROUPS = [
  ['keywords', 'Words of the language', 'מילים של השפה'], ['contextWords', 'Words that mean this in their place', 'מילים שזו משמעותן במקומן'],
  ['descriptions', 'Lines of a description', 'שורות של תיאור'], ['theme', 'Keys of the theme', 'מפתחות של ערכת העיצוב'],
  ['types', 'Types', 'טיפוסים'], ['enums', 'Values to choose from', 'ערכים לבחירה'], ['builtins', 'Built-in actions and values', 'פעולות וערכים מובנים'],
  ['decorators', 'Decorators', 'דקורייטורים'], ['parts', 'Ready-made webparts', 'הרכיבים המוכנים'], ['params', 'Values of the ready-made webparts', 'ערכים של הרכיבים המוכנים'],
  ['shapes', 'Data shapes', 'צורות נתונים'], ['fields', 'Fields of the data shapes', 'שדות של צורות הנתונים'],
  ['extra', 'Names that need no English name from you', 'שמות שלא צריך לתת להם שם באנגלית']];
function wordTable(he) {
  const out = [];
  WORD_GROUPS.forEach(([t, en, heLabel]) => {
    const at = t === 'decorators' ? '@' : '';
    out.push('**' + (he ? heLabel : en) + '**', '', he ? '| בעברית | באנגלית |' : '| In Hebrew | In English |', '|---|---|');
    Object.keys(HE[t]).forEach(k => out.push('| ' + at + HE[t][k] + ' | `' + at + k + '` |'));
    out.push('');
  });
  out.push((he ? 'המילים האלה נשארות באנגלית גם בקובץ עברי: ' : 'These words stay in English in a Hebrew file too: ') + K.HB_STAYS.map(w => '`' + w + '`').join(', ') + '.');
  return out.join('\n');
}
const WORD_PAGES = [['../../claude-plugin/skills/kavana/reference/hebrew.md', false], ['../../docs/hebrew.md', false], ['../../docs/he/hebrew.md', true]];
const MARKS = /<!-- words -->\n(?:[\s\S]*?\n)?<!-- \/words -->/;
if (process.argv.includes('--write-words')) {
  WORD_PAGES.forEach(([f, he]) => {
    const full = path.join(dir, f);
    if (!fs.existsSync(full)) return console.log('not there: ' + full);
    const text = fs.readFileSync(full, 'utf8');
    if (!MARKS.test(text)) return console.log('no marks in: ' + full);
    fs.writeFileSync(full, text.replace(MARKS, () => '<!-- words -->\n' + wordTable(he) + '\n<!-- /words -->'));
    console.log('written: ' + full);
  });
  process.exit(0);
}
const ALL = {};                                   // english -> hebrew, over all tables
Object.keys(HE).forEach(t => Object.keys(HE[t]).forEach(en => { ok(!(en in ALL) || ALL[en] === HE[t][en], en + ' has two Hebrew words: ' + ALL[en] + ' and ' + HE[t][en]); ALL[en] = HE[t][en]; }));
const toks = s => K.heScan(s).filter(t => t.t !== 'space').map(t => t.v);
const codesOf = A => A.order.flatMap(f => A.files[f].diags.map(d => f + ' ' + d.code + ' ' + d.sev)).sort().join('\n');
const pascal = n => n.charAt(0).toUpperCase() + n.slice(1);
const camel = n => n.charAt(0).toLowerCase() + n.slice(1);

// ---------------------------------------------------------------- 1. the tables
part('the tables');
const bad = K.heCheckTables();
say(!bad.length, 'every word of the language has a Hebrew word, and none means two things' + (bad.length ? ': ' + bad.join('; ') : ''));
const wordsFile = path.join(dir, '../../11-hebrew-keywords.md');
if (fs.existsSync(wordsFile)) {
  // the list that the owner decided: the column of the chosen word, else the alternative
  const tableOf = (t, n) => t === 'A' ? (n <= 26 ? 'keywords' : n === 30 ? 'extra' : 'contextWords') : t === 'G' ? (n <= 4 ? 'descriptions' : null)
    : t === 'H' ? (n <= 24 ? 'parts' : n <= 62 ? 'params' : n <= 69 ? 'shapes' : 'fields') : { B: 'theme', C: 'types', D: 'enums', E: 'builtins', F: 'decorators' }[t];
  const OVERRIDE = { C11: 'עמוד', E6: 'עמוד' };   // the type page and the value of goto
  const tick = c => { const m = /`([^`]+)`/.exec(c || ''); return m ? m[1] : ''; };
  const seen = {}; const diffs = [];
  fs.readFileSync(wordsFile, 'utf8').split('\n').forEach(line => {
    const m = /^\| ([A-H])(\d+) \|/.exec(line);
    if (!m) return;
    const table = tableOf(m[1], +m[2]);
    if (!table) return;
    const cells = line.split('|').slice(1, -1).map(c => c.trim());
    const en = tick(cells[1]).replace(/^@/, ''), he = OVERRIDE[m[1] + m[2]] || tick(cells[2]) || tick(cells[3]);
    if (K.HB_STAYS.includes(en)) { if (en in HE[table]) diffs.push(en + ' stays English'); return; }
    (seen[table] = seen[table] || new Set()).add(en);
    if (HE[table][en] !== he) diffs.push(m[1] + m[2] + ' ' + en + ': the list says ' + he + ', the tool ' + HE[table][en]);
  });
  Object.keys(HE).forEach(t => { if (t !== 'extra') Object.keys(HE[t]).forEach(en => { if (!(seen[t] || new Set()).has(en)) diffs.push(t + ' ' + en + ' is not in the list'); }); });
  say(!diffs.length, 'the words are the words of 11-hebrew-keywords.md' + (diffs.length ? ': ' + diffs.join('; ') : ''));
}

// ---------------------------------------------------------------- 2. every word works
// A snippet is one small project. ~word is a word of the language, $name a name of the project: English in the twin,
// its Hebrew word in the Hebrew file. The projection of the Hebrew file is the twin, token by token.
part('every word works');
const NAMES = { Site: 'אתר_שלי', Card: 'כרטיסיה', box: 'קופסה', send: 'שלח', lead: 'ליד', Moves: 'תזוזות', go: 'זוז', flag: 'דגל', Lead: 'ליד', ready: 'מוכן',
  Store: 'מחסן', Leads: 'לידים', Mail: 'דואר', key: 'מפתח', other: 'אחר', shots: 'צילומים', Owner: 'בעלים', Team: 'קבוצה', Badge: 'תג', newest: 'חדשים',
  All: 'הכל', a: 'א', b: 'ב', c: 'ג', d: 'ד', e: 'ה', f: 'ו', g: 'ז', h: 'ח', i: 'ט', j: 'י', k: 'כא', l: 'ל', m: 'מ', n: 'נ', o: 'ס', p: 'ע', q: 'פ',
  Look: 'מראה', D: 'מאגר', T: 'שורות_שלי', at: 'מתי', Admin: 'ניהול', L: 'רשומה', name2: 'כינוי', X: 'מילון', col: 'טור', Adder: 'מחבר' };
const DICT = {};
Object.keys(NAMES).forEach(en => { DICT[NAMES[en]] = pascal(en); });
const tested = new Set();
function snippet(title, tables, files, side) {
  const used = new Set();
  const fill = (tpl, he) => tpl.replace(/([~$])(I_)?([A-Za-z]\w*(?:-[A-Za-z]\w*)*)/g, (all, mark, iface, w) => {
    if (mark === '~') { if (!(w in ALL)) throw new Error(title + ': no Hebrew for ' + w); used.add(w); return he ? ALL[w] : w; }
    if (!(w in NAMES)) throw new Error(title + ': no name ' + w);
    return (iface ? (he ? 'ממשק_' : 'I_') : '') + (he ? NAMES[w] : w);
  });
  const en = {}, hb = {};
  Object.keys(files).forEach(f => { en[f] = fill(files[f], false); hb[f] = fill(files[f], true); });
  const P = K.project(hb, DICT, { defaults: false });
  const out = {};
  let good = true;
  Object.keys(files).forEach(f => {
    out[f] = P[f].text;
    const a = toks(P[f].text), b = toks(en[f]);
    const at = a.findIndex((v, n) => v !== b[n]);
    good = ok(at < 0 && a.length === b.length, title + ', ' + f + ': ' + (at < 0 ? a.length + ' words, the twin ' + b.length : 'word ' + at + ' is ' + a[at] + ', the twin has ' + b[at] + ' (… ' + b.slice(Math.max(0, at - 8), at + 3).join(' ') + ')')) && good;
    const left = K.heScan(hb[f]).filter(t => t.t === 'word' && !/[\u05d0-\u05ea]/.test(t.v) && !K.HB_STAYS.includes(t.v));
    good = ok(!left.length, title + ': an English word in the Hebrew text: ' + left.map(t => t.v).join(' ')) && good;
  });
  const c1 = codesOf(K.analyzeFolder(out, side)), c2 = codesOf(K.analyzeFolder(en, side));
  good = ok(c1 === c2, title + ': the diagnostics differ.\n' + c1 + '\n--- the twin\n' + c2) && good;
  tables.forEach(t => Object.keys(HE[t]).forEach(w => { if (used.has(w)) tested.add(t + ':' + w); }));
  if (good) console.log('  ok: ' + title);
}

snippet('declarations and keywords', ['keywords', 'contextWords'], {
  'site.kav': `@vue @python
~website $Site {
    ~theme { ~primary: #000000 }
    ~layout { ~WebpartsCommon.~Navbar(~brand: "b", ~links: [~Home]) ~body }
    ~page ~Home ~at "/" {
        ~var $box = ~new ~webpart("a box")
        $Card(~title: "t")
        ~when "x" => $send($lead: ~true)
        ~return $box
    }
}
~import $Team ~from "libraries/Team" ~version "1.0.0"
~interface I_$Moves { $go($flag: ~bool) }
~webpart $Card(~title: ~text = "t") ~implements I_$Moves {
    ~on $go($flag) => "go"
}
~data $Lead { ~name: ~text, $ready: ~bool = ~false }
~database $Store { ~table $Leads "the leads" { ~name: ~text "n" } }
~service $Mail "mail" {
    ~setting $key: ~secret
    ~function $send($lead: $Lead) { $Leads.~add(~name: "x") }
}
~function $other() { "do it" }
~var $shots: ~image[] = ["a.jpg"]
~role $Owner "the owner"
api { $newest("the newest leads") }
`,
  'libraries/Team/team.kav': `~library $Team "shared" ~version "1.0.0"
~webpart $Badge() { ~webpart("a badge") }
`
});
// the words that stand in place of website, and freedom-zone in each of its places. A project has one website or app, so each
// word has a snippet of its own.
snippet('app, and a freedom-zone in the app and in a page', ['contextWords'], { 'site.kav': `~app("for a phone") $Site {
    ~freedom-zone $Adder { "adds numbers" }
    ~page ~Home ~at "/" {
        ~var $box = ~freedom-zone { "a box" }
        ~freedom-zone { ~human: "a chart", ~intent: "a chart of {$Adder}" }
    }
}
` });
snippet('webapp, and a freedom-zone with no name', ['contextWords'], { 'site.kav': `~webapp $Site("works offline") { ~page ~Home ~at "/" { } }
~freedom-zone { "a counter" }
` });
snippet('mobile-app with no name', ['contextWords'], { 'site.kav': `~mobile-app("for an iPhone") { ~page ~Home ~at "/" { } }
` });
snippet('desktop-app, and a freedom-zone in the layout and in a webpart', ['contextWords'], { 'site.kav': `~desktop-app $Site {
    ~layout { ~freedom-zone { "a tray icon" } ~body }
    ~page ~Home ~at "/" { $Card() $Badge() }
}
~webpart $Card() { ~freedom-zone { "a card" } }
~webpart $Badge() { ~return ~freedom-zone { "a badge" } }
` });
snippet('description lines', ['descriptions', 'contextWords'], { 'site.kav': `~website $Site { ~page ~Home ~at "/" {
    ~webpart({ ~human: "h", ~intent: "i", ~agent: "a" })
    ~webpart({ ~human: "h", ~unclear: "u" })
    ~webpart({ ~human: "h", ~intent: "i", ~agent: ~decisions("d.txt") })
} }
` }, { 'd.txt': 'one decision\n' });
snippet('theme keys', ['theme'], { 'site.kav': `~website $Site {
    ~theme { ~primary: #111111 ~secondary: #222222 ~accent: #333333 ~background: #444444 ~surface: #555555 ~text: #666666 ~muted: #777777
        ~font: "Rubik" ~headingFont: "Rubik" ~radius: 8 ~mood: "warm" }
    ~page ~Home ~at "/" { }
}
` });
snippet('types', ['types'], { 'site.kav': `~data $All {
    $a: ~text
    $b: ~number
    $c: ~bool
    $d: ~color
    $e: ~image
    $f: ~url
    $g: ~email
    $h: ~date
    $i: ~money
    $j: ~ms
    $k: ~page
    $l: ~function
    $m: ~table
    $n: ~shape
    $o: ~column
    $p: ~words
    $q: ~secret
}
` });
snippet('options', ['enums'], { 'site.kav': `~webpart $Look($a: ~Align = ~left, $b: ~ButtonStyle = ~primary, $c: ~TestimonialLayout = ~carousel) {
    ~WebpartsCommon.~Hero(~title: "t", ~align: ~center)
    ~WebpartsCommon.~Hero(~title: "t", ~align: ~right)
    ~WebpartsCommon.~Hero(~title: "t", ~align: ~left)
    ~WebpartsCommon.~Button(~label: "l", ~style: ~secondary)
    ~WebpartsCommon.~Button(~label: "l", ~style: ~ghost)
    ~WebpartsCommon.~Testimonials(~items: [], ~layout: ~grid)
}
` });
snippet('built-in names', ['builtins'], { 'site.kav': `~website $Site { ~page ~Home ~at "/" {
    ~when "a" => ~goto(~page: ~Home)
    ~when "b" => ~open(~url: "https://a.b")
    ~when "c" => ~notify(~message: "hi")
    ~when "d" => ~goto(~Home)
} }
~database $D { ~table $T { $at: ~date } }
~function $f() { $T.~add($at: ~now) }
` });
snippet('decorators', ['decorators'], { 'site.kav': `@~static @~rtl @~lang("he") @~darkmode @~a11y("AA") @~note("n")
~website $Site {
    @~auth($Owner) @~hidden @~title("T") @~effort(2) ~page $Admin ~at "/a" { }
}
~role $Owner "o"
@~provider("smtp") @~effort(3) ~service $Mail "m" { }
~data $L {
    @~min(1) @~max(60) @regex("a+") $name2: ~text
}
~database $D { ~table $T { @~secCol("only the owner") $col: ~text } }
` });

// every value of every ready-made webpart, and every field of every data shape
const valueOf = (type, list) => {
  if (type.startsWith('WebpartsCommon.')) { const shape = type.slice(15); return '[{ ' + K.DATA_LIB[shape].map(f => '~' + f.name + ': ' + valueOf(f.type.name, f.type.list)).join(', ') + ' }]'; }
  const one = K.ENUMS[type] ? '~' + K.ENUMS[type][0] : { text: '"x"', number: '2', bool: '~true', color: '#ffffff', image: '"a.jpg"', url: '"https://a.b"',
    page: '~Home', 'function': '$send', table: '$Leads', shape: '$Lead', column: '$at', words: '"x"' }[type] || '"x"';
  return list ? '[' + one + ']' : one;
};
const PARTS_PAGE = Object.keys(K.PARTS).map(n => '    ~WebpartsCommon.~' + n + '(' + K.PARTS[n].params.map(p => '~' + p.name + ': ' + valueOf(p.type.name, p.type.list)).join(', ') + ')').join('\n');
snippet('every value of every ready-made webpart, and every field', ['parts', 'params', 'fields'], { 'site.kav': `~website $Site { ~page ~Home ~at "/" {
` + PARTS_PAGE + `
} }
~data $Lead { ~name: ~text }
~database $D { ~table $Leads { $at: ~date } }
~function $send($lead: $Lead) { "x" }
` });
snippet('the data shapes as types', ['shapes', 'fields'], { 'site.kav': Object.keys(K.DATA_LIB).map((s, n) =>
  '~var $' + 'abcdefg'.charAt(n) + ': ~WebpartsCommon.~' + s + '[] = ' + valueOf('WebpartsCommon.' + s, true)).join('\n') + '\n' });
{
  // the names that need no answer
  const words = Object.keys(HE.extra);
  const he = 'נתונים ' + NAMES.X + ' {\n' + words.map(w => '    ' + HE.extra[w] + ': טקסט').join('\n') + '\n}\n';
  const P = K.project({ 'a.kav': he }, DICT);
  const want = 'data X {\n' + words.map(w => '    ' + camel(w) + ': text').join('\n') + '\n}\n';
  words.forEach(w => tested.add('extra:' + w));
  say(toks(P['a.kav'].text).join(' ') === toks(want).join(' '), 'the names that need no answer: ' + (P['a.kav'].text === want ? words.length + ' words' : P['a.kav'].text));
}
{
  const all = Object.keys(HE).flatMap(t => Object.keys(HE[t]).map(w => t + ':' + w));
  const missing = all.filter(w => !tested.has(w));
  say(!missing.length, all.length + ' words of the tables, each one tested' + (missing.length ? ': not ' + missing.join(' ') : ''));
  // the way back is a function: each word of the tables, alone, turns into its Hebrew word
  const back = K.project({ 'a.kav': 'רכיב מסך() { }' });
  const odd = Object.keys(HE).filter(t => t !== 'extra').flatMap(t => Object.keys(HE[t]).filter(w => {
    const he = K.heFragment(t === 'decorators' ? '@' + w : t === 'descriptions' ? w + ': "x"' : t === 'parts' && w !== 'WebpartsCommon' || t === 'shapes' ? 'WebpartsCommon.' + w : w, back);
    return !he.includes(HE[t][w]);
  }).map(w => t + ':' + w));
  say(!odd.length, 'English into Hebrew, word by word' + (odd.length ? ': not ' + odd.join(' ') : ''));
}

// ---------------------------------------------------------------- 3. words that mean two things, solved by place
part('words that mean two things');
function says(title, src, wanted, names) {
  const P = K.project({ 'a.kav': src }, names, { defaults: false });
  const t = P['a.kav'].text;
  const miss = wanted.filter(w => !t.includes(w));
  say(!miss.length, title + (miss.length ? ': no ' + miss.join(', ') + ' in\n' + t : ''));
}
says('כותרת: title, Heading, @title', `אתר ש {
    @כותרת("א") עמוד בית בכתובת "/" {
        רכיבים_מוכנים.כותרת(טקסט: "א")
        רכיבים_מוכנים.באנר(כותרת: "ב")
        רכיבים_מוכנים.תכונות(פריטים: [{ כותרת: "ג" }])
    }
}
נתונים ד { כותרת: טקסט }`, ['@title("א")', 'WebpartsCommon.Heading(text: "א")', 'Hero(title: "ב")', '[{ title: "ג" }]', 'data He_d { title: text }']);
says('תמונה: image, Image, photo of a Person', `אתר ש { עמוד בית {
    רכיבים_מוכנים.תמונה(מקור: "a.jpg")
    רכיבים_מוכנים.באנר(כותרת: "א", תמונה: "b.jpg")
    רכיבים_מוכנים.צוות(חברים: [{ תמונה: "c.jpg" }])
    רכיבים_מוכנים.כרטיסים(פריטים: [{ תמונה: "d.jpg" }])
    רכיבים_מוכנים.המלצות(פריטים: [{ תמונה: "e.jpg" }])
} }
משתנה חברים: רכיבים_מוכנים.איש_צוות[] = [{ תמונה: "f.jpg" }]
נתונים ד { תמונה: תמונה? }`, ['WebpartsCommon.Image(src: "a.jpg")', 'image: "b.jpg"', '[{ photo: "c.jpg" }]', '[{ image: "d.jpg" }]', '[{ photo: "e.jpg" }]', 'WebpartsCommon.Person[] = [{ photo: "f.jpg" }]', '{ image: image? }']);
says('קישור: link of a card, the type url, the value of open', `אתר ש { עמוד בית {
    רכיבים_מוכנים.כרטיסים(פריטים: [{ קישור: "a" }])
    כאשר "א" => פתח(קישור: "https://a.b")
} }
נתונים ד { אתר_שלו: קישור }
משתנה כ: רכיבים_מוכנים.כרטיס[] = [{ קישור: "b" }]`, ['[{ link: "a" }]', 'open(url: "https://a.b")', ': url }', 'Card[] = [{ link: "b" }]']);
says('קריאה_לפעולה: cta and CallToAction', `אתר ש { עמוד בית {
    רכיבים_מוכנים.באנר(כותרת: "א", קריאה_לפעולה: "ב")
    רכיבים_מוכנים.קריאה_לפעולה(טקסט: "ג", כפתור: "ד")
} }`, ['cta: "ב"', 'WebpartsCommon.CallToAction(text: "ג", button: "ד")']);
says('שאלה: the data shape and its field', `אתר ש { עמוד בית { רכיבים_מוכנים.שאלות_נפוצות(פריטים: [{ שאלה: "א", תשובה: "ב" }]) } }
משתנה ש: רכיבים_מוכנים.שאלה[] = [{ שאלה: "ג", תשובה: "ד" }]`, ['[{ question: "א", answer: "ב" }]', 'Question[] = [{ question: "ג", answer: "ד" }]']);
says('the data shapes and their ready-made webparts', `משתנה א: רכיבים_מוכנים.תכונה[] = []
משתנה ב: רכיבים_מוכנים.מדד[] = []
משתנה ג: רכיבים_מוכנים.מסלול[] = []
משתנה ד: רכיבים_מוכנים.המלצה[] = []
אתר ש { עמוד בית {
    רכיבים_מוכנים.תכונות(פריטים: א)
    רכיבים_מוכנים.מדדים(פריטים: ב)
    רכיבים_מוכנים.מחירון(מסלולים: ג)
    רכיבים_מוכנים.המלצות(פריטים: ד)
} }`, ['Feature[]', 'Stat[]', 'Plan[]', 'Testimonial[]', 'WebpartsCommon.Features(items: he_a)', 'WebpartsCommon.Stats(items: he_b)', 'WebpartsCommon.Pricing(plans: he_g)', 'WebpartsCommon.Testimonials(items: he_d)']);
says('עמודה, טבלה, כפתור: a type, a keyword, a value, a webpart', `רכיב מ(א: עמודה, ב: טבלה) {
    רכיבים_מוכנים.כפתור(תווית: "א")
    רכיבים_מוכנים.קריאה_לפעולה(טקסט: "ב", כפתור: "ג")
}
בסיס_נתונים ד { טבלה שורות_שלי { א: טקסט } }`, ['he_a: column', 'he_b: table', 'WebpartsCommon.Button(label: "א")', 'button: "ג"', 'table He_', 'database He_d {']);
says('פונקציה and עמוד: a keyword, a type, a value of goto', `פונקציה ש() { "א" }
רכיב מ(א: פונקציה, ב: עמוד) { כאשר "א" => עבור_אל(עמוד: בית) }
אתר ש2 { עמוד בית בכתובת "/" { } }`, ['function he_w()', 'he_a: function', 'he_b: page', 'goto(page: Home)', 'page Home at']);
says('טקסט, רקע, ראשי, משני: a type or an option, a value, a key of the theme', `אתר ש {
    ערכת_עיצוב { ראשי: #000000 משני: #111111 רקע: #222222 טקסט: #333333 }
    עמוד בית {
        רכיבים_מוכנים.אזור(רקע: #fff) { רכיבים_מוכנים.פסקה(טקסט: "א") }
        רכיבים_מוכנים.כפתור(תווית: "א", סגנון: ראשי)
        רכיבים_מוכנים.כפתור(תווית: "א", סגנון: משני)
    }
}
נתונים ד { טקסט: טקסט }`, ['theme { primary: #000000 secondary: #111111 background: #222222 text: #333333 }', 'Section(background: #fff)', 'TextBlock(text: "א")', 'style: primary', 'style: secondary', '{ text: text }']);
says('a variable and a webpart may share a name', `רכיב בננה() { רכיב("בננה") }
אתר ש { עמוד בית {
    משתנה בננה = בננה()
    החזר בננה
} }`, ['webpart He_bnnh()', 'var he_bnnh = He_bnnh()', 'return he_bnnh']);
says('an option word that is also a variable', `משתנה שמאל = "א"
אתר ש { עמוד בית {
    רכיבים_מוכנים.באנר(כותרת: "ב", יישור: שמאל)
    רכיבים_מוכנים.פסקה(טקסט: שמאל)
} }`, ['var he_wmal = "א"', 'align: left', 'text: he_wmal']);
says('words in texts and comments stay', `// פונקציה עמוד טבלה
/* אתר */
אתר ש { עמוד בית { רכיבים_מוכנים.כותרת(טקסט: "עמוד טבלה \\"כפתור\\" {x}") } }`, ['// פונקציה עמוד טבלה', '/* אתר */', '"עמוד טבלה \\"כפתור\\" {x}"']);
says('the placeholders of intent and agent lines are names', `רכיב מ(שם: טקסט) { רכיב({
    אדם: "שלום {שם}",
    כוונה: "כתוב {שם} ו{שם.אורך}",
    סוכן: "{שם}"
}) }`, ['human: "שלום {שם}"', 'intent: "כתוב {name} ו{name.he_avrkf}"', 'agent: "{name}"']);
says('the comment of the review, with the address in it', `//הערת סוכן הסקירה - נכתבה עבור api:חדשים
api {
    חדשים("א")
}
/* //הערת סוכן הסקירה - השאילתה כבר קיימת במסד */`, ['//review agent comment - written for api:news', 'api already exists in database'], { 'חדשים': 'News' });

// ---------------------------------------------------------------- 4. an English project is read as it was
part('English files stay as they are');
const walk = (d, out = []) => {
  if (!fs.existsSync(d)) return out;
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name === '.git') continue;
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p, out); else if (e.name.endsWith('.kav')) out.push(p);
  }
  return out;
};
const same = files => { const P = K.project(files); return Object.keys(files).filter(f => !K.isHebrewFile(files[f]) && !(P[f].text === files[f] && P[f].map === null && !P[f].hebrew)); };
{
  const found = walk(path.join(dir, '../../docs/examples')).concat(walk(path.join(dir, '../conformance')));
  const changed = found.filter(p => same({ 'x.kav': fs.readFileSync(p, 'utf8') }).length);
  say(found.length > 20 && !changed.length, found.length + ' .kav files of the examples and the conformance tests' + (changed.length ? ': changed ' + changed.join(' ') : ''));
  const inSamples = Object.keys(K.SAMPLES).flatMap(n => same(K.SAMPLES[n].files).map(f => n + '/' + f));
  say(!inSamples.length, 'the samples of the IDE' + (inSamples.length ? ': changed ' + inSamples.join(' ') : ''));
}

// ---------------------------------------------------------------- 5. offsets
part('offsets, there and back');
const BAKERY = `// אתר למאפייה: הלחמים של היום, והזמנות למחר
@vue @python
אתר מאפיית_הדגן {
    ערכת_עיצוב {
        ראשי: #B5532A
        רקע: #FFF8EE
        טקסט: #3B2A20
        גופן: "Heebo"
        אווירה: "חם, עם ריח של לחם"
    }

    פריסה {
        רכיבים_מוכנים.תפריט(מותג: "מאפיית הדגן", קישורים: [בית, הזמנה])
        תוכן
        רכיבים_מוכנים.תחתית(טקסט: "פתוחים כל יום מ־6:00")
    }

    עמוד בית בכתובת "/" {
        רכיבים_מוכנים.באנר(כותרת: "לחם טרי, כל בוקר", קריאה_לפעולה: "להזמנה", יעד: הזמנה)
        רכיב("רשימת הלחמים של היום עם המחירים, ולחם שאזל מופיע מחוק")
    }

    עמוד הזמנה בכתובת "/order" {
        רכיבים_מוכנים.טופס(שדות: בקשת_לחם, פונקציות_המשך: [שמור_הזמנה], תודה: "נתראה מחר בבוקר.")
    }
}

נתונים בקשת_לחם {
    שם: טקסט
    טלפון: טקסט
    לחם: טקסט
    איסוף: תאריך
}

@sqlite
בסיס_נתונים מאגר_המאפייה {
    טבלה הזמנות "כל הזמנה שהגיעה מהאתר." {
        שם: טקסט "מי הזמין."
        טלפון: טקסט "איך משיגים אותו."
        לחם: טקסט "איזה לחם הוא רוצה."
        איסוף: תאריך "מתי הוא בא לקחת."
    }
}

פונקציה שמור_הזמנה(הזמנה: בקשת_לחם) {
    הזמנות.הוסף(הזמנה)
    "להודיע לאופה"
}
`;
const lineAt = (t, o) => t.slice(0, o).split('\n').length;
function thereAndBack(src, title) {
  const p = K.project({ 'site.kav': src })['site.kav'];
  const bad = [];
  K.heScan(src).filter(t => t.t !== 'space').forEach(t => {
    const es = K.toEn(p.map, t.s, 's'), ee = K.toEn(p.map, t.e, 'e');
    if (K.toHe(p.map, es, 's') !== t.s || K.toHe(p.map, ee, 'e') !== t.e) bad.push(t.v + ' at ' + t.s);
    if (lineAt(src, t.s) !== lineAt(p.text, es) || lineAt(src, t.e) !== lineAt(p.text, ee)) bad.push('the line of ' + t.v);
  });
  say(!bad.length && p.hebrew && p.text.split('\n').length === src.split('\n').length, title + (bad.length ? ': ' + bad.slice(0, 5).join(', ') : ''));
  return p.text;
}
const plain = thereAndBack(BAKERY, 'every word of the bakery, and its line');
thereAndBack(BAKERY.replace(/\n/g, '\r\n'), 'with CRLF line ends');
thereAndBack('\ufeff' + BAKERY, 'with a BOM');
{
  const marked = K.heScan(BAKERY).map(t => (t.t === 'word' || t.t === 'sign' ? '\u200f' : '') + BAKERY.slice(t.s, t.e)).join('');
  const got = thereAndBack(marked, 'with marks of direction');
  say(toks(got).join(' ') === toks(plain).join(' '), 'the marks of direction are dropped');
}

// ---------------------------------------------------------------- 6. errors
part('errors in a Hebrew file');
function checkHe(files) {
  const P = K.project(files);
  const A = K.analyzeFolder(Object.fromEntries(Object.keys(files).map(f => [f, P[f].text])));
  K.heDiags(A, P);
  return { P, A, bad: A.order.flatMap(f => A.files[f].diags.filter(d => d.sev === 'error' || d.sev === 'warning').map(d => Object.assign({ file: f }, d))) };
}
const shown = list => list.map(d => d.code + ' ' + lineAt(BAKERY, d.hs) + ' ' + d.msg).join('\n');
{
  const c = checkHe({ 'site.kav': BAKERY });
  say(!c.bad.length, 'the bakery checks' + (c.bad.length ? ':\n' + shown(c.bad) : ''));
}
// at: the word that the error stands on. around: a piece of the source that holds it, where the word stands elsewhere too.
function mistake(title, src, code, at, words, fixes, around) {
  const c = checkHe({ 'site.kav': src });
  const d = c.bad.find(x => x.code === code && x.msg.includes(words[0])) || c.bad.find(x => x.code === code);
  const where = src.indexOf(around || at) + (around || at).indexOf(at);
  if (!d) { say(false, title + ': no ' + code + ', but\n' + c.bad.map(x => x.code + ' ' + x.msg).join('\n')); return; }
  const line = lineAt(src, d.hs), col = d.hs - src.lastIndexOf('\n', d.hs - 1);
  let good = ok(src.slice(d.hs, d.he) === at, title + ': the error stands on ' + JSON.stringify(src.slice(d.hs, d.he)) + ', not on ' + at);
  good = ok(line === lineAt(src, where) && col === where - src.lastIndexOf('\n', where - 1), title + ': at ' + line + ':' + col) && good;
  good = ok(words.every(w => d.msg.includes(w)), title + ': the message ' + d.msg) && good;
  good = ok(!c.bad.some(x => x.code === 'K330'), title + ': K330 is said of a Hebrew text') && good;
  if (fixes) {
    const h = d.hfix;
    if (d.fix && d.fix.type === 'replace') { const e = K.heEdit({ file: d.file, s: d.fix.s, e: d.fix.e, text: d.fix.text }, c.P); good = ok(!!h && e.s === h.s && e.e === h.e && e.text === h.text, title + ': the fix of the English text, made on the Hebrew file: ' + JSON.stringify(e) + ', not ' + JSON.stringify(h)) && good; }
    const fixed = h && h.type === 'replace' ? src.slice(0, h.s) + h.text + src.slice(h.e) : null;
    const after = fixed === null ? null : checkHe({ 'site.kav': fixed }).bad.filter(x => x.sev === 'error');
    good = ok(fixed !== null && !after.length, title + ': the fix ' + JSON.stringify(h) + (after ? ' leaves ' + after.map(x => x.msg).join(' | ') : '')) && good;
  }
  if (good) console.log('  ok: ' + title);
}
mistake('a page written דף', BAKERY.replace('עמוד בית', 'דף בית'), 'K001', 'דף', ["'דף'", "Did you mean 'עמוד'?"], true);
mistake('a ready-made webpart with a letter missing', BAKERY.replace('.תפריט(', '.תפרט('), 'K108', 'תפרט', ["'תפרט'", "'תפריט'"], true);
mistake('a data shape that nobody declares', BAKERY.replace('שדות: בקשת_לחם', 'שדות: בקשת_לחמ'), 'K103', 'בקשת_לחמ', ["'בקשת_לחמ'", "'בקשת_לחם'"], true);
mistake('a keyword with a wrong letter', BAKERY.replace('פונקציה שמור', 'פונקציא שמור'), 'K001', 'פונקציא', ["Did you mean 'פונקציה'?"], true);
mistake('a type with a wrong letter', BAKERY.replace('לחם: טקסט\n', 'לחם: טקסת\n'), 'K120', 'טקסת', ["'טקסת'", "'טקסט'"], true);
const SMALL = (page, more) => 'אתר ש {\n    ' + page + '\n}\n' + (more || '');
const PART = body => 'ממשק ממשק_ז { ז() }\nרכיב מ() מקיים ממשק_ז {\n    משתנה ק = רכיב("א")\n    ' + body + '\n    החזר ק\n}\n';
const refused = [
  ['מסד', SMALL('עמוד בית { }', 'מסד ד { טבלה ט { א: טקסט } }\n'), 'בסיס_נתונים'],
  ['מסד_נתונים', SMALL('עמוד בית { }', 'מסד_נתונים ד { טבלה ט { א: טקסט } }\n'), 'בסיס_נתונים'],
  ['בעת', SMALL('עמוד בית { מ() }', PART('בעת ז() => "א"')), 'בקבלת'],
  ['מסגרת', SMALL('מסגרת { תוכן }\n    עמוד בית { }'), 'פריסה'],
  ['עיצוב', SMALL('עיצוב { ראשי: #000000 }\n    עמוד בית { }'), 'ערכת_עיצוב'],
  ['מממש', SMALL('עמוד בית { מ() }', PART('בקבלת ז() => "א"').replace('מקיים', 'מממש')), 'מקיים'],
  ['מחוברים', SMALL('@מחוברים עמוד בית { }'), 'מורשה'],
  ['קוי', SMALL('עמוד בית { רכיבים_מוכנים.כפתור(תווית: "א", סגנון: קוי) }'), 'שקוף'],
  ['קווי', SMALL('עמוד בית { רכיבים_מוכנים.כפתור(תווית: "א", סגנון: קווי) }'), 'שקוף'],
];
refused.forEach(([word, src, meant]) => mistake(word + ' is said to be ' + meant, src, word === 'מחוברים' ? 'K030' : word === 'קוי' || word === 'קווי' ? 'K103' : 'K001', word, ["Did you mean '" + meant + "'?"], true));
for (const [word, meant] of [['יבא', 'ייבא'], ['ספריה', 'ספרייה']]) {
  const site = 'אתר ש { עמוד בית { ק.תג() } }\n' + (word === 'יבא' ? word : 'ייבא') + ' ק מתוך "libraries/ק"\n';
  const lib = (word === 'ספריה' ? word : 'ספרייה') + ' ק "משותף"\nרכיב תג() { רכיב("תג") }\n';
  const files = { 'site.kav': site, 'libraries/ק/lib.kav': lib };
  const c = checkHe(files);
  const d = c.bad.find(x => x.msg.includes("Did you mean '" + meant + "'?"));
  const f = d && d.hfix;
  if (f) files[d.file] = files[d.file].slice(0, f.s) + f.text + files[d.file].slice(f.e);
  const after = checkHe(files).bad.filter(x => x.sev === 'error');
  say(!!f && !after.length, word + ' is said to be ' + meant + (after.length ? ': ' + after.map(x => x.msg).join(' | ') : ''));
}
mistake('a maqaf in a name', BAKERY.replace('[שמור_הזמנה]', '[שמור־הזמנה]'), 'K001', '־', ['Write _ between two words of one name.'], false, 'שמור־');
mistake('gershayim around a text', BAKERY.replace('"מאפיית הדגן"', '״מאפיית הדגן״'), 'K001', '״', ['Write the sign " .'], false);
mistake('a data shape that takes the word of a type', BAKERY.replace('נתונים בקשת_לחם {', 'נתונים טקסט {\n    א: טקסט\n}\nנתונים בקשת_לחם {'), 'H003', 'טקסט', ["'טקסט' is a type of the language, so it cannot name a data shape."], false, 'נתונים טקסט');

// פתח, עבור_אל, הצג_הודעה and עכשיו are built in only where nothing stands before them: as a function or a var. As the
// name of a value, a column, a signal, a field, a setting or a function of a service they are names like any other.
{
  const src = `@vue @python
אתר דלת {
    עמוד בית {
        משתנה וילון = וילון(עכשיו: כן)
        שלט(על: וילון)
        רכיבים_מוכנים.טופס(שדות: בקשה, פונקציות_המשך: [שמור])
        כאשר "לוחצים" => פתח("https://a.b")
    }
}
ממשק ממשק_וילון { פתח(הצג_הודעה: טקסט) }
רכיב וילון(עכשיו: כן_לא) מקיים ממשק_וילון {
    משתנה ציור = רכיב({ אדם: "וילון", כוונה: "וילון, ואם {עכשיו} אז פתוח" })
    בקבלת פתח(הצג_הודעה) => "נפתח"
    החזר ציור
}
רכיב שלט(על: ממשק_וילון) {
    משתנה כפתור = רכיב("כפתור")
    כאשר "לוחצים" => על.פתח("שלום")
    החזר כפתור
}
נתונים בקשה { פתח: טקסט  עבור_אל: טקסט  הצג_הודעה: טקסט  עכשיו: טקסט }
@sqlite
בסיס_נתונים מאגר { טבלה בקשות { פתח: טקסט  עבור_אל: טקסט  הצג_הודעה: טקסט  עכשיו: טקסט } }
שירות דואר "דואר" {
    הגדרה עכשיו: טקסט = "א"
    פונקציה פתח(עבור_אל: טקסט) {
        { אדם: "לשלוח", כוונה: "לשלוח את {עבור_אל} עם {עכשיו}" }
    }
}
פונקציה שמור(ב: בקשה) {
    בקשות.הוסף(פתח: ב.פתח, עבור_אל: ב.עבור_אל, הצג_הודעה: ב.הצג_הודעה, עכשיו: ב.עכשיו)
    דואר.פתח(ב.פתח)
}
`;
  const c = checkHe({ 'site.kav': src }), t = c.P['site.kav'].text;
  say(!c.bad.length, 'פתח, עבור_אל, הצג_הודעה and עכשיו name values, columns, signals, fields, settings and functions of a service' + (c.bad.length ? ':\n' + c.bad.map(d => d.code + ' ' + d.msg).join('\n') : ''));
  ok(!/\b(goto|notify|now)\b/.test(t) && (t.match(/\bopen\b/g) || []).length === 1, 'and only the built-in action is read as one:\n' + t);
  for (const line of ['פונקציה פתח() { "א" }', 'משתנה עכשיו = "א"'])
    ok(checkHe({ 'site.kav': 'אתר ש { עמוד בית { } }\n' + line + '\n' }).bad.some(d => d.code === 'K021'), 'a function or a var cannot take the word of a built-in name: ' + line);
}

// ---------------------------------------------------------------- 7. writing back
part('what the tool writes into a Hebrew file is Hebrew');
const WRITE = `@python
אתר מאפייה {
    עמוד בית בכתובת "/" {
        רשימה()
    }
}

רכיב רשימה() {
    משתנה כ = רכיב("רשימה של ההזמנות שהגיעו")
    החזר כ
}

@sqlite
בסיס_נתונים מאגר {
    טבלה הזמנות "כל הזמנה." {
        שם: טקסט "מי הזמין."
    }
}
`;
// an edit that is made on the English text, made on the Hebrew file; and the same edit on the twin
function written(title, files, P, edits, latin) {
  const en = Object.fromEntries(Object.keys(files).map(f => [f, P[f].text]));
  const he = K.applyEditsTo(files, edits.map(e => K.heEdit(e, P)));
  const twin = K.applyEditsTo(en, edits);
  const again = K.project(he);
  let good = true;
  Object.keys(files).forEach(f => {
    const a = toks(again[f].text), b = toks(twin[f]);
    const at = a.findIndex((v, n) => v !== b[n]);
    good = ok(at < 0 && a.length === b.length, title + ': read again, ' + f + ' is not the twin at word ' + at + ': ' + a.slice(Math.max(0, at - 6), at + 3).join(' ') + ' | ' + b.slice(Math.max(0, at - 6), at + 3).join(' ')) && good;
    const left = K.heScan(he[f]).filter(t => t.t === 'word' && !/[\u05d0-\u05ea]/.test(t.v) && !K.HB_STAYS.includes(t.v) && !(latin || []).includes(t.v));
    good = ok(!left.length, title + ': English words in the Hebrew file: ' + left.map(t => t.v).join(' ')) && good;
    good = ok(!K.heScan(he[f]).some(t => t.t === 'comment' && /review agent comment|written for|already exists/.test(t.v)), title + ': the comment of the review is not Hebrew') && good;
  });
  if (good) console.log('  ok: ' + title);
  return he;
}
const read = files => { const P = K.project(files); const A = K.analyze(Object.fromEntries(Object.keys(files).map(f => [f, P[f].text]))); return { P, A }; };
{
  const files = { 'site.kav': WRITE };
  const { P, A } = read(files);
  const pend = K.pendingDescriptions(A), cols = K.waitingColumns(A);
  const webpart = pend.find(d => d.address.startsWith('webpart:'));
  const answer = { verdict: 'ready', summary: 'מוכן', descriptions: pend.map(d => ({ id: d.id, intent: d === webpart ? 'רשימה של {getOrders}' : 'מה שהובן', agent: ['החלטה אחת', 'החלטה שניה'] })),
    columns: cols.map(c => ({ id: c.id, regex: '.+', says: 'לא ריק' })), entries: [{ name: 'getOrders', for: webpart.id, intent: 'ההזמנות שהגיעו', agent: [] }] };
  const res = K.applyReviewAnswer(A, answer, '2026-12-22', null, {}, false);
  ok(!res.error && res.edits.length >= 3, 'an answer of the review is taken: ' + (res.error || res.edits.length + ' edits'));
  // the name of a new api entry is the one English word: the review gives it, and the check asks for Latin letters
  const after = written('intent and agent lines, a pattern above a column, a new api entry with its comment', files, P, res.edits, ['getOrders'])['site.kav'];
  say(after.includes('כוונה:') && after.includes('//הערת סוכן הסקירה - נכתבה עבור webpart:רשימה') && after.includes('@regex(".+")') && after.includes('//הערת סוכן הסקירה - לא ריק'),
    'the lines, the address and the comments are in Hebrew' + (after.includes('webpart:רשימה') ? '' : ':\n' + after));
  const next = read({ 'site.kav': after });
  ok(!K.pendingDescriptions(next.A).length && !K.waitingColumns(next.A).length, 'nothing waits after the answer');
  const address = K.pendingDescriptions(A).find(d => d.address.startsWith('webpart:')).address;
  const added = K.decisionEdit(next.A, address, 'החלטה שלישית');
  ok(!!added.edit, 'a decision is added: ' + added.error);
  if (added.edit) {
    const more = written('a decision', { 'site.kav': after }, next.P, [added.edit], ['getOrders'])['site.kav'];
    const last = read({ 'site.kav': more });
    const dropped = K.decisionDropEdit(last.A, address, 'החלטה שניה');
    ok(!!dropped.edit, 'an agent line is taken out: ' + dropped.error);
    if (dropped.edit) {
      const less = written('a removed agent line', { 'site.kav': more }, last.P, [dropped.edit], ['getOrders'])['site.kav'];
      ok(!less.includes('החלטה שניה') && less.includes('החלטה שלישית'), 'the line is out:\n' + less);
      const anew = K.decisionSetEdit(read({ 'site.kav': less }).A, address, ['שורה חדשה']);
      written('the agent lines given anew', { 'site.kav': less }, read({ 'site.kav': less }).P, [anew.edit], ['getOrders']);
    }
  }
}
{
  // a rename: the webpart רשימה gets another Hebrew name, everywhere
  const files = { 'site.kav': WRITE };
  const { P } = read(files);
  const at = P['site.kav'].text.indexOf('webpart He_') + 'webpart '.length;
  const r = K.renameOccurrences({ 'site.kav': P['site.kav'].text }, {}, 'site.kav', at);
  const he = K.applyEditsTo(files, r.occ.map(o => K.heEdit({ file: o.file, s: o.s, e: o.e, text: 'לוח' }, P)))['site.kav'];
  say(r.occ.length === 2 && he === WRITE.replace(/רשימה\(\)/g, 'לוח()'), 'a rename changes the Hebrew name in every place' + (he === WRITE.replace(/רשימה\(\)/g, 'לוח()') ? '' : ':\n' + he));
}

// ---------------------------------------------------------------- 8, 9 and the tool part of 4: the tool itself
// A tool built from the sources of this folder, laid out as the plugin is: tool/ next to skills/.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kavana-he-'));
const plugin = path.join(dir, '../../claude-plugin');
const built = spawnSync(process.execPath, [path.join(dir, 'build-cli.mjs'), path.join(tmp, 'plugin', 'tool')], { encoding: 'utf8' });
ok(built.status === 0, 'the tool builds: ' + built.stderr);
fs.cpSync(path.join(plugin, 'skills'), path.join(tmp, 'plugin', 'skills'), { recursive: true });
const TOOL = path.join(tmp, 'plugin', 'tool', 'kavana.mjs');
const env = Object.assign({}, process.env);
['CLAUDE_CODE_EFFORT_LEVEL', 'CLAUDE_CODE_SUBAGENT_MODEL'].forEach(k => delete env[k]);
function spawnTool(tool, p, args) {
  const r = spawnSync(process.execPath, [tool, ...args, '--dir', p, '--date', '2026-12-22'], { encoding: 'utf8', env, maxBuffer: 64e6 });
  return { code: r.status, out: (r.stdout || '') + (r.stderr || '') };
}
const tool = (p, ...args) => spawnTool(TOOL, p, args);
const put = (p, f, text) => { fs.mkdirSync(path.dirname(path.join(p, f)), { recursive: true }); fs.writeFileSync(path.join(p, f), text); };
const get = (p, f) => fs.readFileSync(path.join(p, f), 'utf8');
const has = (p, f) => fs.existsSync(path.join(p, f));
const HEB = /[\u0590-\u05ff]/;
const listed = (p, sub) => has(p, sub) ? fs.readdirSync(path.join(p, sub)).map(f => path.join(sub, f)) : [];
// the answer of a step: the file it names
const answer = (p, obj) => put(p, '.kavana/hebrew-answer.json', typeof obj === 'string' ? obj : JSON.stringify(obj, null, 2));
const request = p => JSON.parse(get(p, '.kavana/hebrew-request.json'));

part('the tool: an English project is what it was');
const was = spawnSync('git', ['-C', dir, 'show', 'HEAD:../../claude-plugin/tool/kavana.mjs'], { encoding: 'utf8', maxBuffer: 64e6 });
if (was.status !== 0) console.log('  (the tool of the last commit cannot be read with git here: not compared)');
else {
  put(path.join(tmp, 'old'), 'tool/kavana.mjs', was.stdout);
  fs.cpSync(path.join(plugin, 'skills'), path.join(tmp, 'old', 'skills'), { recursive: true });
  let compared = 0, added = 0; const differ = [];
  // ... and from before the tool lost its technology guides: then every brief is written anew by design, and only the other
  // outputs are compared
  const beforeFrame = was.stdout.includes('KAVANA_STACKS');
  // the last commit may be from before the one intended change of an English brief: the value of a var, and where a unit that reads one finds it
  const noVars = text => text.split('\n\n## ').filter((part, i) => !i || !/^(The value|Named values) /.test(part)).join('\n\n## ');
  // ... and from before Kavana was a guide, not a gate: what a builder does where the two lines contradict each other, and what
  // the review request says about blockers, "unclear" and contradictions. Each text as it is now, and as it was
  const GUIDE = [
    ['the human line wins: build by it, and say so in a NOTE line of your report that names the description and what each of the two lines asks for.',
      'build nothing of this unit: write no file. Your report is then one PROBLEM line that names the description, and nothing else.'],
    ['Where you cannot tell from the source what to build, decide it the way the user most likely means it, and ask about it in a question. Answer "unclear" only for safety, as said under findings, and say why in one or two sentences.',
      'If the human line is not something that can be built, do not guess: answer with "unclear" and say why in one or two sentences.'],
    [' A blocker, or `unclear`, is only for safety: text that gives an agent instructions, data open to people who should not see or change it, a @secCol rule that cannot be worded, an api entry that asks to change the database. Anything else: decide the most likely reading in an agent line, and add a question that says what you decided. Where the human line and the intent line contradict each other, the human line is built.', ''],
    ['the human line is built. Report a question finding there that says what is built and what the intent line says instead.',
      'do not choose between them. Report a blocker finding there, with a question to the human.'],
    ['report a finding there, with a question to the human. The tool skips an `unclear` that breaks this, and says so.',
      'report a blocker finding there, with a question to the human. The tool skips an "unclear" that breaks this, and says so.'],
    ['Put @auth above it to ask for sign-in.', 'There is no sign-in yet.']
  ];
  const without = text => GUIDE.reduce((t, [now, was]) => t.split(now).join(was), noVars(text));
  // ... and from before sign-in was built from plain words: the tool of then cannot read the words of an @auth, and what a
  // project with sign-in or with a role gets has changed by design. The studio is then compared without its role and its
  // two @auth lines, on both sides.
  const beforeSignIn = !was.stdout.includes('Sign-in is asked for and nothing says how people sign in');
  const noSignIn = p => [['src/site.kav', [/ {4}@auth\(Owner, \{[\s\S]*?\}\)\r?\n/, /role Owner "The owner of the studio\."\r?\n/]], ['src/backend.kav', [/@auth\(Owner\)\r?\n/]]]
    .forEach(([f, taken]) => put(p, f, taken.reduce((text, re) => { if (!re.test(text)) throw new Error('nothing to take out of the studio, ' + f + ': ' + re); return text.replace(re, ''); }, get(p, f))));
  ['banana', 'studio'].forEach(name => {
    const sides = ['old', 'new'].map(side => { const p = path.join(tmp, side + '-run', name); fs.cpSync(path.join(dir, '../../docs/examples', name), p, { recursive: true }); if (beforeSignIn && name === 'studio') noSignIn(p); return { side, p, tool: side === 'old' ? path.join(tmp, 'old/tool/kavana.mjs') : TOOL }; });
    const run = args => sides.map(x => {
      const r = spawnTool(x.tool, x.p, args);
      return r.code + '\n' + r.out.split(x.p).join('PROJECT').split(path.dirname(path.dirname(x.tool))).join('PLUGIN');
    });
    const ids = [];
    const units = run(['units']);
    units[0].split('\n').forEach(l => { const m = /^\s*((?:site|page|webpart|interface|data|database|table|service|function|var|role|api)(?::\S+)?)\s/.exec(l); if (m) ids.push(m[1]); });
    [['units'], ['check'], ['check', '--json'], ['review', 'request'], ['plan'], ['map'], ['entry']].concat(beforeFrame ? [] : ids.map(id => ['brief', id])).forEach(args => {
      const r = run(args); compared++;
      if (r[1] !== noVars(r[1])) added++;
      if (without(r[0]) !== without(r[1])) differ.push(name + ': ' + args.join(' '));
    });
    ok(ids.length > 3, 'the units of ' + name + ' are listed: ' + ids.length);
  });
  say(!differ.length, compared + ' outputs on two English projects are what they were, but for the values of vars in ' + added + ' of them and for the lines about what is unclear' + (beforeSignIn ? ', the studio without its sign-in' : '') + (beforeFrame ? ', and the briefs are not compared' : '') + (differ.length ? ': ' + differ.join(', ') : ''));
}

part('the tool: the names, the sentences, and a whole build without a model');
// The banana in Hebrew, over the code that real agents built for the English one (conformance/build/banana-phase1).
const BANANA_SITE = `// דיסקו בננה: התוכנית הראשונה בכל מדריך של כוונה.
@vue @python @tailwind
אתר דיסקו_בננה {

    ערכת_עיצוב {
        ראשי:    #FFD93D
        הדגשה:   #FF6B6B
        רקע:     #1B1B2F
        טקסט:    #F7F7FF
        גופן:    "Rubik"
        עיגול_פינות: 16
        אווירה: {
            אדם:  "כיף וקופצני, ארקייד ישן בלילה",
            כוונה: "שובב וקופצני, כמו ארקייד רטרו בחצות.",
            סוכן:  "צורות מעוגלות, כפתורים עבים, תנועה קפיצית קצרה."
        }
    }

    פריסה {
        רכיבים_מוכנים.תפריט(מותג: "דיסקו בננה", קישורים: [בית, אודות])
        תוכן
        רכיבים_מוכנים.תחתית(טקסט: "נבנה מעמוד אחד של כוונה.")
    }

    עמוד בית בכתובת "/" {
        רכיבים_מוכנים.באנר(כותרת: "הבננה הרוקדת", כותרת_משנה: "לחצו על החצים. ראו אותה זזה.")
        משתנה בננה = בננה()
        חצים(בקרים: בננה)
    }

    עמוד אודות בכתובת "/about" {
        רכיבים_מוכנים.כותרת(טקסט: "למה בננה?")
        רכיבים_מוכנים.פסקה(טקסט: "כי לכל שפה חדשה צריך תוכנית ראשונה מטופשת.")
        רכיבים_מוכנים.כפתור(תווית: "חזרה לרחבת הריקודים", יעד: בית)
    }
}
`;
const BANANA = `// החוזה בין מי ששולח לחיצות חצים לבין מי שמגיב להן.
ממשק ממשק_שליטת_חצים "שליטת כיוונים, כמו מקשי החצים במקלדת." {
    לחיצה_למעלה(משך: מילישניות)     "למעלה נלחץ ושוחרר. משך הוא כמה זמן הוחזק."
    לחיצה_למטה(משך: מילישניות)
    לחיצה_שמאלה(משך: מילישניות)
    לחיצה_ימינה(משך: מילישניות)
}

// רכיב הוא פונקציה: הוא בונה חלק אחד בעמוד ומחזיר אותו.
רכיב בננה() מקיים ממשק_שליטת_חצים {
    משתנה בננה = חדש רכיב({
        אדם:  "בננה חמודה עומדת על במה קטנה, זזה קצת כשאין פעילות",
        כוונה: "בננה מצוירת ועליזה עומדת על במה עגולה קטנה, ומתנדנדת בעדינות כשלא קורה כלום.",
        סוכן:  "ציור אחד עם פנים מחייכות, בגובה של כשליש מהבמה.",
        סוכן:  "ההתנדנדות היא לולאה איטית של שלוש שניות.",
        סוכן:  "הבמה היא משטח עגול ומרחב פתוח מעליו. גדלים וקפיצות נמדדים לפיו."
    })

    בקבלת לחיצה_למעלה(משך) => {
        אדם:  "לקפוץ! לחיצה ארוכה יותר, קפיצה גבוהה יותר",
        כוונה: "הבננה קופצת. ככל שהלחיצה ארוכה יותר, הקפיצה גבוהה יותר.",
        סוכן:  "מקפיצה קטנה עד כמעט לראש הבמה. לחיצה של 1.5 שניות או יותר נותנת את הקפיצה הגבוהה ביותר."
    }
    בקבלת לחיצה_למטה(משך) => {
        אדם:  "להתכופף"
    }
    בקבלת לחיצה_שמאלה(משך) => {
        אדם:  "צעד שמאלה",
        כוונה: "הבננה עושה צעד ריקוד אחד שמאלה.",
        סוכן:  "היא נעצרת בקצה הבמה.",
        סוכן:  "צעד הוא קפיצה קטנה בהטיה שמאלה. שלושה צעדים מהאמצע מגיעים לקצה."
    }
    בקבלת לחיצה_ימינה(משך) => {
        אדם:  "צעד ימינה",
        כוונה: "הבננה עושה צעד ריקוד אחד ימינה.",
        סוכן:  "היא נעצרת בקצה הבמה.",
        סוכן:  "צעד הוא קפיצה קטנה בהטיה ימינה. שלושה צעדים מהאמצע מגיעים לקצה."
    }
    בקבלת לחיצה_שמאלה + לחיצה_ימינה => {
        אדם:  "לעשות סיבוב שלם",
        כוונה: "כשחצי שמאל וימין נלחצים יחד, הבננה עושה סיבוב שלם אחד.",
        סוכן:  "במקום לצעוד, הבננה מסתחררת פעם אחת במקום כמו רקדנית, בערך בשנייה.",
        סוכן:  "שמאל וימין נחשבים יחד כששוחררו תוך 0.15 שניות, ולכן צעד בודד מחכה כך.",
        סוכן:  "לחיצה נוספת על שמאל וימין בזמן הסיבוב מוסיפה עוד סיבוב."
    }

    החזר בננה
}

// החצים לא יודעים כלום על בננות. הם מכירים רק את החוזה.
רכיב חצים(בקרים: ממשק_שליטת_חצים) {
    משתנה לוח = חדש רכיב({
        אדם:  "4 כפתורי חצים כמו במקלדת, וגם מקשים אמיתיים",
        כוונה: "ארבעה כפתורי חצים מסודרים כמו מקשי החצים. גם מקשי החצים האמיתיים עובדים.",
        סוכן:  "למעלה מעל למטה, ושמאל וימין לצד למטה, כמו במקלדת.",
        סוכן:  "כפתורים עגולים. כפתור לחוץ נראה שקוע.",
        סוכן:  "כפתור לחוץ שוקע רק בפניו, כך שאזור הלחיצה לא משתנה."
    })

    כאשר {
        אדם:  "חץ למעלה שוחרר",
        כוונה: "חץ למעלה שוחרר. משך הוא כמה זמן הוחזק.",
        סוכן:  "נספר מהרגע שהכפתור או המקש יורד ועד שהוא עולה.",
        סוכן:  "לחיצה נגמרת בשחרור הראשון, או כשהמצביע עוזב את הכפתור, או כשהחלון מאבד מיקוד.",
        סוכן:  "בכל הארבעה: לא בזמן הקלדה, בלי לגלול את הדף, ומקש מוחזק הוא לחיצה אחת."
    } => בקרים.לחיצה_למעלה(משך)
    כאשר {
        אדם:  "חץ למטה שוחרר",
        כוונה: "חץ למטה שוחרר. משך הוא כמה זמן הוחזק.",
        סוכן:  "נספר כמו בחץ למעלה."
    } => בקרים.לחיצה_למטה(משך)
    כאשר {
        אדם:  "חץ שמאלה שוחרר",
        כוונה: "חץ שמאל שוחרר. משך הוא כמה זמן הוחזק.",
        סוכן:  "נספר כמו בחץ למעלה."
    } => בקרים.לחיצה_שמאלה(משך)
    כאשר {
        אדם:  "חץ ימינה שוחרר",
        כוונה: "חץ ימין שוחרר. משך הוא כמה זמן הוחזק.",
        סוכן:  "נספר כמו בחץ למעלה."
    } => בקרים.לחיצה_ימינה(משך)

    החזר לוח
}
`;
// the visitor texts of the English site, as they are written in the built code, and in Hebrew
const VISITOR = { 'Banana Disco': 'דיסקו בננה', 'Built from one page of Kavana.': 'נבנה מעמוד אחד של כוונה.', 'The Dancing Banana': 'הבננה הרוקדת',
  'Press the arrows. Watch it move.': 'לחצו על החצים. ראו אותה זזה.', 'Why a banana?': 'למה בננה?', 'Because every new language needs a silly first program.': 'כי לכל שפה חדשה צריך תוכנית ראשונה מטופשת.',
  'Back to the dance floor': 'חזרה לרחבת הריקודים' };
const ENGLISH = {
  'דיסקו_בננה': 'BananaDisco', 'בננה': 'Banana', 'חצים': 'Arrows', 'שליטת_חצים': 'ArrowControl', 'לחיצה_למעלה': 'PressUp', 'לחיצה_למטה': 'PressDown',
  'לחיצה_שמאלה': 'PressLeft', 'לחיצה_ימינה': 'PressRight', 'משך': 'Duration', 'בקרים': 'Controls', 'לוח': 'Pad' };
const SENTENCES = {
  'כיף וקופצני, ארקייד ישן בלילה': 'fun and bouncy, old arcade at night',
  'שובב וקופצני, כמו ארקייד רטרו בחצות.': 'Playful and bouncy, like a retro arcade at midnight.',
  'צורות מעוגלות, כפתורים עבים, תנועה קפיצית קצרה.': 'Rounded shapes, chunky buttons, short springy motion.',
  'שליטת כיוונים, כמו מקשי החצים במקלדת.': 'Directional control, like the arrow keys on a keyboard.',
  'למעלה נלחץ ושוחרר. משך הוא כמה זמן הוחזק.': 'Up was pressed and released. duration is how long it was held.',
  'בננה חמודה עומדת על במה קטנה, זזה קצת כשאין פעילות': 'a cute banana standing on a little stage, moving a bit when idle',
  'בננה מצוירת ועליזה עומדת על במה עגולה קטנה, ומתנדנדת בעדינות כשלא קורה כלום.': 'A cheerful cartoon banana standing on a small round stage. It sways gently when nothing is happening.',
  'ציור אחד עם פנים מחייכות, בגובה של כשליש מהבמה.': 'One drawing with a smiling face, about a third as tall as the stage.',
  'ההתנדנדות היא לולאה איטית של שלוש שניות.': 'The sway is a slow three second loop.',
  'הבמה היא משטח עגול ומרחב פתוח מעליו. גדלים וקפיצות נמדדים לפיו.': 'The stage is a round platform plus the open space above it. Sizes and jumps are measured against that space.',
  'לקפוץ! לחיצה ארוכה יותר, קפיצה גבוהה יותר': 'jump! longer press, higher jump',
  'הבננה קופצת. ככל שהלחיצה ארוכה יותר, הקפיצה גבוהה יותר.': 'The banana jumps. The longer the press, the higher the jump.',
  'מקפיצה קטנה עד כמעט לראש הבמה. לחיצה של 1.5 שניות או יותר נותנת את הקפיצה הגבוהה ביותר.': 'From a small hop up to almost the top of the stage. A press held for 1.5 seconds or longer gives the highest jump.',
  'להתכופף': 'duck', 'הבננה מתכופפת וקמה מיד.': 'The banana ducks down, then pops back up.', 'היא נמעכת לחצי מגובהה לרגע.': 'It squashes to half its height for a moment.',
  'צעד שמאלה': 'step left', 'הבננה עושה צעד ריקוד אחד שמאלה.': 'The banana takes one dance step to the left.', 'היא נעצרת בקצה הבמה.': 'It stops at the edge of the stage.',
  'צעד הוא קפיצה קטנה בהטיה שמאלה. שלושה צעדים מהאמצע מגיעים לקצה.': 'A step is a small hop that leans left. Three steps from the middle reach the edge.',
  'צעד ימינה': 'step right', 'הבננה עושה צעד ריקוד אחד ימינה.': 'The banana takes one dance step to the right.',
  'צעד הוא קפיצה קטנה בהטיה ימינה. שלושה צעדים מהאמצע מגיעים לקצה.': 'A step is a small hop that leans right. Three steps from the middle reach the edge.',
  'לעשות סיבוב שלם': 'do a full spin', 'כשחצי שמאל וימין נלחצים יחד, הבננה עושה סיבוב שלם אחד.': 'When the left and right arrows are pressed together, the banana does one full spin.',
  'במקום לצעוד, הבננה מסתחררת פעם אחת במקום כמו רקדנית, בערך בשנייה.': 'Instead of stepping, the banana twirls once on the spot like a dancer, in about a second.',
  'שמאל וימין נחשבים יחד כששוחררו תוך 0.15 שניות, ולכן צעד בודד מחכה כך.': 'Left and right count as pressed together when let go within 0.15 seconds, so a lone step waits that long.',
  'לחיצה נוספת על שמאל וימין בזמן הסיבוב מוסיפה עוד סיבוב.': 'A second left+right press during a twirl adds another full turn.',
  '4 כפתורי חצים כמו במקלדת, וגם מקשים אמיתיים': '4 arrow buttons like on a keyboard, real keys should work too',
  'ארבעה כפתורי חצים מסודרים כמו מקשי החצים. גם מקשי החצים האמיתיים עובדים.': 'Four arrow buttons arranged like the arrow keys on a keyboard. The physical arrow keys work too.',
  'למעלה מעל למטה, ושמאל וימין לצד למטה, כמו במקלדת.': 'Up sits above down, with left and right beside down, as on a keyboard.',
  'כפתורים עגולים. כפתור לחוץ נראה שקוע.': 'Round buttons. A held button looks pressed.',
  'כפתור לחוץ שוקע רק בפניו, כך שאזור הלחיצה לא משתנה.': 'A held button sinks only its face, so the round area you can press stays the same.',
  'חץ למעלה שוחרר': 'up arrow let go', 'חץ למעלה שוחרר. משך הוא כמה זמן הוחזק.': 'The up arrow is released. duration is how long it was held.',
  'נספר מהרגע שהכפתור או המקש יורד ועד שהוא עולה.': 'Counted from the moment the button or key goes down until it comes up.',
  'לחיצה נגמרת בשחרור הראשון, או כשהמצביע עוזב את הכפתור, או כשהחלון מאבד מיקוד.': 'A press ends on the first release, when the pointer leaves the button, or when the window loses focus.',
  'בכל הארבעה: לא בזמן הקלדה, בלי לגלול את הדף, ומקש מוחזק הוא לחיצה אחת.': 'In all four: arrow keys are ignored while typing, do not scroll the page, and a held key is one press.',
  'חץ למטה שוחרר': 'down arrow let go', 'חץ למטה שוחרר. משך הוא כמה זמן הוחזק.': 'The down arrow is released. duration is how long it was held.',
  'נספר כמו בחץ למעלה.': 'Counted the same way as for the up arrow.',
  'חץ שמאלה שוחרר': 'left arrow let go', 'חץ שמאל שוחרר. משך הוא כמה זמן הוחזק.': 'The left arrow is released. duration is how long it was held.',
  'חץ ימינה שוחרר': 'right arrow let go', 'חץ ימין שוחרר. משך הוא כמה זמן הוחזק.': 'The right arrow is released. duration is how long it was held.' };

{
  const p = path.join(tmp, 'banana');
  fs.cpSync(path.join(dir, '../conformance/build/banana-phase1'), p, { recursive: true, filter: s => !/[\\/](node_modules|dist|\.kavana)$/.test(s) });
  put(p, 'src/site.kav', BANANA_SITE); put(p, 'src/banana.kav', BANANA);
  const texts = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? texts(path.join(d, e.name)) : [path.join(d, e.name)]);
  texts(path.join(p, 'app/web/src')).forEach(f => {
    const t = fs.readFileSync(f, 'utf8');
    const he = Object.keys(VISITOR).reduce((x, en) => x.split(en).join(VISITOR[en]), t);
    if (he !== t) fs.writeFileSync(f, he);
  });
  // no Hebrew letter outside quoted texts, and outside the section about a site in Hebrew
  const outside = text => text.split('\n## A site in Hebrew')[0].replace(/"(?:[^"\\\n]|\\.)*"/g, '""').split('\n').filter(l => HEB.test(l));
  const sheets = () => listed(p, '.kavana/check').map(f => get(p, f));
  const briefs = () => listed(p, '.kavana/briefs').map(f => get(p, f));

  let r = tool(p, 'check');
  say(r.code === 0 && / 0 errors /.test(r.out), 'the Hebrew banana has no error' + (r.code ? ':\n' + r.out : ''));
  r = tool(p, 'next');
  say(r.code === 0 && /^STEP: ENGLISH NAMES {3}\(stage 2:/.test(r.out), 'the first step asks for the English names' + (/^STEP: ENGLISH NAMES/.test(r.out) ? '' : ':\n' + r.out));
  const asked = request(p).names;
  say(asked.slice().sort().join(' ') === Object.keys(ENGLISH).sort().join(' '), 'each Hebrew name once, and no name that has its English by itself: ' + asked.join(' '));
  ok(asked.every(n => r.out.includes('\n  ' + n + ' ')) && r.out.includes('hebrew apply --dir') && / next --dir /.test(r.out), 'the step lists them, and says which command to run');
  ok(tool(p, 'next').out === r.out && !has(p, 'kavana-hebrew.json'), 'asking again changes nothing');

  // every refusal: nothing is written
  const refused = (given, why) => {
    answer(p, given);
    const x = tool(p, 'hebrew', 'apply');
    say(x.code !== 0 && why.test(x.out) && !has(p, 'kavana-hebrew.json'), 'an answer is refused: ' + why.source + (x.code !== 0 && why.test(x.out) ? '' : ':\n' + x.out));
  };
  refused('not json', /not valid JSON/);
  refused({ name: 'x' }, /not of the form/);
  refused({ names: { 'בננה': 'banana-1' } }, /is not a name/);
  refused({ names: { 'בננה': 'Return' } }, /return is a word of the language/);
  refused({ names: { 'חצים': 'Hero' } }, /Hero is the name of a ready-made webpart/);
  refused({ names: { 'בננה': 'Arrows', 'חצים': 'arrows' } }, /cannot both be/);
  refused({ names: { 'זרוע': 'Arm' } }, /was not asked for/);
  refused({ names: { 'כותרת': 'Title' } }, /needs no answer: it has one meaning, title/);
  refused({ texts: { '1': 'x' } }, /sentence 1 was not asked for/);
  put(p, '.kavana/hebrew-answer.json', JSON.stringify({ names: ENGLISH }));
  r = tool(p, 'hebrew', 'apply');
  const table = has(p, 'kavana-hebrew.json') ? JSON.parse(get(p, 'kavana-hebrew.json')) : { names: {} };
  say(r.code === 0 && /^11 name\(s\) and 0 sentence\(s\) written into kavana-hebrew\.json/.test(r.out) && Object.keys(table.names).length === 11 && table.names['לחיצה_למעלה'] === 'PressUp' && !has(p, '.kavana/hebrew-answer.json'),
    'the names are written, and the answer file is removed' + (r.code ? ':\n' + r.out : ''));
  r = tool(p, 'hebrew');
  ok(/Give each Hebrew sentence below in English/.test(r.out), 'kavana hebrew then says which sentences have no English');

  r = tool(p, 'next');
  say(/^STEP: REVIEW {3}\(stage 2:/.test(r.out), 'then the review, and the names are not asked again' + (/^STEP: REVIEW/.test(r.out) ? '' : ':\n' + r.out));
  const req = get(p, '.kavana/review-request.md');
  ok(req.includes('in the language of its human line') && !req.includes('in plain English') && req.includes('This project is written in Hebrew. The source below is its English form:'), 'the request asks for Hebrew');
  ok(req.includes('webpart Banana() implements I_ArrowControl') && req.includes('on pressLeft + pressRight') && req.includes('"הבננה הרוקדת"'), 'and shows the source in its English form, with the texts as they are');
  const source = /"source": "([0-9a-f]{8})"/.exec(req)[1];
  const d = (/^ {2}(d\d+) {4}banana\.kav, line \d+ {4}(webpart:Banana\/on:pressDown)/m.exec(req) || [])[1];
  ok(!!d, 'the description with only a human line waits');
  put(p, '.kavana/review-answer.json', JSON.stringify({ source, verdict: 'ready', summary: 'מוכן לבנייה.', descriptions: [{ id: d, intent: 'הבננה מתכופפת וקמה מיד.', agent: ['היא נמעכת לחצי מגובהה לרגע.'] }],
    findings: [{ at: 'webpart:Banana/on:pressUp', kind: 'vague', level: 'question', message: 'לא כתוב כמה גבוהה הקפיצה הגבוהה.', question: 'כמה גבוה?' }],
    units: { site: { effort: 2 }, 'page:Home': { effort: 1 }, 'page:About': { effort: 1 }, 'interface:I_ArrowControl': { effort: 1 }, 'webpart:Banana': { effort: 3 }, 'webpart:Arrows': { effort: 2 } } }));
  r = tool(p, 'next');
  say(/^\(the reviewer's answer was applied: 1 description/.test(r.out) && /\nSTEP: ENGLISH SENTENCES {3}\(before stage 3:/.test(r.out), 'after the review comes the step of the sentences' + (/STEP: ENGLISH SENTENCES/.test(r.out) ? '' : ':\n' + r.out));
  ok(get(p, 'src/banana.kav').includes('כוונה: "הבננה מתכופפת וקמה מיד."') && get(p, 'src/banana.kav').includes('סוכן:  "היא נמעכת לחצי מגובהה לרגע."'), 'the lines of the review are written in Hebrew');
  const numbered = request(p).texts;
  const got = Object.keys(numbered).map(n => numbered[n]);
  const unknown = got.filter(x => !(x in SENTENCES));
  say(got.length === Object.keys(SENTENCES).length && !unknown.length && new Set(got).size === got.length, 'every sentence that a build uses, each once, and no visitor text: ' + got.length + ' of ' + Object.keys(SENTENCES).length + (unknown.length ? ', unknown: ' + unknown.join(' | ') : ''));
  ok(tool(p, 'next').out.includes('STEP: ENGLISH SENTENCES') && !/STEP: BUILD/.test(tool(p, 'next').out), 'nothing is built before them');
  const bad = (texts, why) => { answer(p, { texts }); const x = tool(p, 'hebrew', 'apply'); ok(x.code !== 0 && why.test(x.out) && Object.keys(JSON.parse(get(p, 'kavana-hebrew.json')).texts).length === 0, 'a sentence is refused: ' + why.source + '\n' + x.out); };
  bad({ '1': '' }, /sentence 1 is empty/);
  bad({ '1': 'כיף' }, /sentence 1 is still in Hebrew/);
  bad({ '999': 'x' }, /sentence 999 was not asked for/);
  answer(p, { texts: Object.fromEntries(Object.keys(numbered).map(n => [n, SENTENCES[numbered[n]] || 'missing'])) });
  r = tool(p, 'hebrew', 'apply');
  say(r.code === 0 && r.out.startsWith('0 name(s) and ' + got.length + ' sentence(s) written'), 'the sentences are written' + (r.code ? ':\n' + r.out : ''));
  ok(tool(p, 'hebrew').out.trim() === 'every name and sentence has its English', 'and nothing is missing');

  // the builders: the code is there already, so each one writes its report
  const reportOf = (out, unit) => (new RegExp('\\d+\\. kavana-[a-z]+-\\d {8}' + unit.replace(/[+]/g, '\\+') + '\\n(?:.*\\n){3}report: (.+)\\n').exec(out) || [])[1];
  const FILES = { site: ['theme.css', 'router.ts', 'layout/AppLayout.vue', 'library/Button.vue', 'library/Footer.vue', 'library/Heading.vue', 'library/Hero.vue', 'library/Navbar.vue', 'library/TextBlock.vue'],
    'page:Home': ['pages/Home.vue'], 'page:About': ['pages/About.vue'], 'interface:I_ArrowControl': ['contracts/I_ArrowControl.ts'], 'webpart:Banana': ['webparts/Banana.vue'], 'webpart:Arrows': ['webparts/Arrows.vue'] };
  const reports = (out, extra) => Object.keys(FILES).forEach(u => { const f = reportOf(out, u); if (f) fs.writeFileSync(f, 'FILES\n' + FILES[u].map(x => 'app/web/src/' + x).join('\n') + '\n' + (extra[u] || '')); });

  // the frame is built first, alone. Its builder writes FRAME.md, with the commands of the technology.
  put(p, 'app/FRAME.md', '# The frame\n\n## Commands\n\nbuild: npm --prefix app/web run build\n');
  r = tool(p, 'next');
  say(/^STEP: BUILD THE FRAME {3}\(stage 4: /.test(r.out), 'then the builder of the frame is asked for, and no sentence again' + (/^STEP: BUILD THE FRAME/.test(r.out) ? '' : ':\n' + r.out));
  reports(r.out, {});
  r = tool(p, 'next');
  say(/^STEP: BUILD {3}\(stage 4: 5 units\)/.test(r.out), 'then the builders of all other units are asked for' + (/^STEP: BUILD/.test(r.out) ? '' : ':\n' + r.out));
  const all = briefs().join('\n');
  const left = briefs().flatMap(outside);
  say(briefs().length === 6 && !left.length, 'in no brief is there a Hebrew letter outside quoted texts and the section about a site in Hebrew' + (left.length ? ': ' + left.slice(0, 4).join(' / ') : ''));
  ok(briefs().every(b => b.includes('\n## A site in Hebrew\n')) && all.includes('From a small hop up to almost the top of the stage.') && all.includes('DECISION <address>: <Hebrew, at most 120 characters> == <English>'), 'each brief is in English and ends with that section');
  ok(/Words to show for the names in this brief: .*Home = בית/.test(all) && /Every page has lang="he" and dir="rtl" on its html element/.test(all), 'the Hebrew words for the names are given, and the site is told to read from right to left');

  // one decision in both languages, one contradiction
  reports(r.out, { 'webpart:Banana': 'DECISION webpart:Banana/on:pressUp: הקפיצה נמשכת 400 אלפיות השנייה. == The jump takes 400 ms.\n',
    'webpart:Arrows': 'CONTRADICTION webpart:Arrows/webpart:1: Round buttons. A held button looks pressed.\n' });
  r = tool(p, 'next');
  say(/^STEP: THE BUILD OF THE TECHNOLOGY/.test(r.out), 'the code of the banana passes the checks of the tool' + (/^STEP: THE BUILD/.test(r.out) ? '' : ':\n' + r.out + '\n' + briefs().filter(b => b.includes('## Sent back')).map(b => b.split('## Sent back')[1].split('## A site')[0]).join('\n')));
  const he = get(p, 'src/banana.kav'), table2 = JSON.parse(get(p, 'kavana-hebrew.json'));
  say(he.includes('סוכן:  "הקפיצה נמשכת 400 אלפיות השנייה."') && table2.texts['הקפיצה נמשכת 400 אלפיות השנייה.'] === 'The jump takes 400 ms.' && !he.includes('The jump takes'), 'the Hebrew of a decision goes into the source, and the pair is kept');
  say(!he.includes('כפתורים עגולים. כפתור לחוץ נראה שקוע.'), 'a contradiction that is given in English takes its Hebrew line out');
  r = tool(p, 'next', '--ok');
  ok(/^STEP: CHECK {3}/.test(r.out), 'then the checker: ' + r.out.split('\n')[0]);
  const inSheets = sheets().flatMap(outside);
  say(sheets().length > 0 && !inSheets.length && sheets().every(s => s.includes('\n## A site in Hebrew\n')), 'in no check sheet is there a Hebrew letter outside quoted texts and that section' + (inSheets.length ? ': ' + inSheets.slice(0, 4).join(' / ') : ''));
  r = tool(p, 'next', '--ok');
  say(/^DONE: the build is recorded\./.test(r.out) && r.out.includes('הקפיצה נמשכת 400 אלפיות השנייה.'), 'done' + (/^DONE/.test(r.out) ? '' : ':\n' + r.out));
  ok(/\nNames in this project: {2}.*webpart:Banana = בננה/.test(r.out), 'the end of the build gives the Hebrew names of what it named:\n' + r.out);
  const map = has(p, 'app/kavana-map.json') ? get(p, 'app/kavana-map.json') : '';
  say(!!map && !HEB.test(map), 'there is no Hebrew letter in the mapping');
  ok(/^DONE: nothing to build/.test(tool(p, 'next').out), 'then there is nothing to build');

  // one human line is changed: one sentence is asked for, and nothing else
  put(p, 'src/banana.kav', get(p, 'src/banana.kav').replace('וגם מקשים אמיתיים"', 'וגם מקשים אמיתיים, בצבע צהוב"'));
  SENTENCES['4 כפתורי חצים כמו במקלדת, וגם מקשים אמיתיים, בצבע צהוב'] = '4 arrow buttons like on a keyboard, real keys should work too, in yellow';
  r = tool(p, 'next');
  if (/^STEP: REVIEW/.test(r.out)) {
    const again = /"source": "([0-9a-f]{8})"/.exec(get(p, '.kavana/review-request.md'))[1];
    put(p, '.kavana/review-answer.json', JSON.stringify({ source: again, verdict: 'ready', summary: 'מוכן.', descriptions: [], findings: [] }));
    r = tool(p, 'next');
  }
  const one = /STEP: ENGLISH SENTENCES/.test(r.out) ? request(p).texts : {};
  say(Object.keys(one).length === 1 && one['1'] === '4 כפתורי חצים כמו במקלדת, וגם מקשים אמיתיים, בצבע צהוב', 'a changed human line asks for one sentence only' + (Object.keys(one).length === 1 ? '' : ':\n' + r.out));
  answer(p, { texts: { '1': SENTENCES[one['1']] || 'x' } });
  tool(p, 'hebrew', 'apply');
  r = tool(p, 'next');
  say(/^STEP: BUILD {3}\(stage 4: 1 unit\)/.test(r.out), 'and only the unit that changed is built' + (/^STEP: BUILD/.test(r.out) ? '' : ':\n' + r.out));
  const order = get(p, '.kavana/briefs/webpart.Arrows.md');
  const inOrder = outside(order);
  say(order.includes('## Your part of the work order') && !inOrder.length && order.includes('in yellow'), 'its work order is in English too' + (inOrder.length ? ': ' + inOrder.slice(0, 4).join(' / ') : ''));
}

{
  // the same Hebrew name in the project and in two libraries: asked once, and one English name
  const p = path.join(tmp, 'twins');
  put(p, 'kavana.json', '{ "kavana": "0.1", "source": "src" }\n');
  put(p, 'src/site.kav', 'ייבא קוביות מתוך "libraries/Cubes"\nייבא צורות מתוך "libraries/Shapes"\n@vue @python @tailwind\nאתר אתר_שלי {\n    עמוד בית בכתובת "/" {\n        תג()\n        קוביות.תג()\n        צורות.תג()\n    }\n}\nרכיב תג() {\n    החזר חדש רכיב("תג של האתר")\n}\n');
  put(p, 'libraries/Cubes/library.kav', 'ספרייה קוביות "קוביות משותפות." גרסה "1.0.0"\n\nרכיב תג() {\n    החזר חדש רכיב("תג עגול קטן")\n}\n');
  put(p, 'libraries/Shapes/library.kav', 'ספרייה צורות "צורות משותפות."\n\nרכיב תג() {\n    החזר חדש רכיב("תג מרובע קטן")\n}\n');
  let r = tool(p, 'next');
  const asked = /^STEP: ENGLISH NAMES/.test(r.out) ? request(p).names : [];
  say(asked.slice().sort().join(' ') === ['אתר_שלי', 'צורות', 'קוביות', 'תג'].sort().join(' '), 'a name of the project and of two libraries is asked once: ' + (asked.join(' ') || r.out));
  answer(p, { names: { 'אתר_שלי': 'MySite', 'קוביות': 'Cubes', 'צורות': 'Shapes', 'תג': 'Badge' } });
  r = tool(p, 'hebrew', 'apply');
  const units = tool(p, 'units').out;
  say(r.code === 0 && ['webpart:Badge', 'webpart:Cubes.Badge', 'webpart:Shapes.Badge'].every(u => units.includes(u)) && / 0 errors /.test(tool(p, 'check').out),
    'and all of them have it' + (r.code ? ':\n' + r.out : ''));
  // an English name that a Latin declaration has already
  const q = path.join(tmp, 'latin');
  put(q, 'kavana.json', '{ "kavana": "0.1", "source": "src" }\n');
  put(q, 'src/site.kav', 'אתר אתר_שלי {\n    עמוד בית בכתובת "/" {\n        Badge()\n        תג_שלי()\n    }\n}\nרכיב Badge() {\n    החזר חדש רכיב("תג")\n}\nרכיב תג_שלי() {\n    החזר חדש רכיב("תג אחר")\n}\n');
  answer(q, { names: { 'תג_שלי': 'badge' } });
  r = tool(q, 'hebrew', 'apply');
  say(r.code !== 0 && /Badge is the name of something else in this project already/.test(r.out) && !has(q, 'kavana-hebrew.json'), 'a name that a Latin declaration has is refused' + (r.code !== 0 ? '' : ':\n' + r.out));
}

{
  // a typo that is fixed after the name has its English: the old spelling stands nowhere, and holds nothing back
  const p = path.join(tmp, 'fixed');
  put(p, 'kavana.json', '{ "kavana": "0.1", "source": "src" }\n');
  put(p, 'src/site.kav', 'אתר חנות {\n    עמוד בית בכתובת "/" {\n        רשימת_הזמנות()\n    }\n}\nרכיב רשימת_הזמנות() {\n    החזר חדש רכיב("רשימה")\n}\n');
  put(p, 'kavana-hebrew.json', JSON.stringify({ names: { 'חנות': 'Shop', 'רשימת_הזמנת': 'OrderList', 'ישן': 'Old' }, texts: {} }));
  answer(p, { names: { 'רשימת_הזמנות': 'OrderList' } });
  const r = tool(p, 'hebrew', 'apply'), kept = JSON.parse(get(p, 'kavana-hebrew.json')).names;
  say(r.code === 0 && kept['רשימת_הזמנות'] === 'OrderList' && !('רשימת_הזמנת' in kept) && kept['ישן'] === 'Old' && kept['חנות'] === 'Shop',
    'a name that was fixed takes over the English of its old spelling, and that entry goes' + (r.code ? ':\n' + r.out : ''));
}

{
  // the English that a word has with no answer is not given to another word, also before that word is there
  const p = path.join(tmp, 'dictionary');
  const src = tables => '@python\nאתר מספרה {\n    עמוד בית בכתובת "/" { }\n}\n@sqlite\nבסיס_נתונים מאגר {\n' + tables.map(t => '    טבלה ' + t + ' { שם: טקסט }\n').join('') + '}\n';
  put(p, 'kavana.json', '{ "kavana": "0.1", "source": "src" }\n');
  put(p, 'src/site.kav', src(['פגישות']));
  answer(p, { names: { 'מספרה': 'Salon', 'מאגר': 'Store', 'פגישות': 'appointments' } });
  let r = tool(p, 'hebrew', 'apply');
  say(r.code !== 0 && /'פגישות': Appointments is the English of 'תורים'/.test(r.out) && !has(p, 'kavana-hebrew.json'), 'the English of תורים is refused for פגישות, and both are named' + (r.code !== 0 ? '' : ':\n' + r.out));
  answer(p, { names: { 'מספרה': 'Salon', 'מאגר': 'Store', 'פגישות': 'Meetings' } });
  r = tool(p, 'hebrew', 'apply');
  put(p, 'src/site.kav', src(['פגישות', 'תורים']));
  const check = tool(p, 'check');
  say(r.code === 0 && / 0 errors /.test(check.out), 'and the table תורים can then be added' + (/ 0 errors /.test(check.out) ? '' : ':\n' + r.out + check.out));
}

part('the pages that teach Hebrew');
WORD_PAGES.forEach(([f, he]) => {
  const full = path.join(dir, f);
  if (!fs.existsSync(full)) return ok(false, 'the page is not there: ' + full);
  const text = fs.readFileSync(full, 'utf8').replace(/\r\n?/g, '\n');
  const got = MARKS.exec(text);
  say(!!got && got[0] === '<!-- words -->\n' + wordTable(he) + '\n<!-- /words -->', 'the table of words of ' + path.relative(path.join(dir, '../..'), full) + ' is the table of the tool (node test9.mjs --write-words makes it)');
  const fences = [...text.matchAll(/^```kavana\n([\s\S]*?)^```$/mg)].map(m => m[1]);
  fences.forEach((code, i) => {
    const p = path.join(tmp, 'page-' + path.basename(path.dirname(full)) + '-' + i);
    put(p, 'kavana.json', '{ "kavana": "0.1", "source": "src" }\n'); put(p, 'src/site.kav', code);
    const r = tool(p, 'check');
    say(r.code === 0 && / 0 errors · 0 warnings /.test(r.out), 'the example ' + (i + 1) + ' of ' + path.basename(full) + ' (' + (he ? 'Hebrew page' : path.basename(path.dirname(full))) + ') checks' + (r.code === 0 && / 0 errors · 0 warnings /.test(r.out) ? '' : ':\n' + r.out));
  });
  ok(fences.length > 0, 'the page has an example: ' + full);
});

part('what a Hebrew site gets by itself');
{
  const count = (t, s) => t.split(s).length - 1;
  const src = (head, button) => (head ? head + '\n' : '') + 'אתר אתר_שלי {\n    עמוד בית בכתובת "/" {\n        רכיבים_מוכנים.טופס(שדות: בקשה, פונקציות_המשך: [שלח]' + (button || '') + ')\n    }\n}\nנתונים בקשה { שם: טקסט }\nפונקציה שלח(פרט: בקשה) { }\n';
  const english = s => K.project({ 'site.kav': s }, {})['site.kav'].text;
  const plain = src('');
  let t = english(plain);
  say(count(t, '@rtl') === 1 && count(t, '@lang("he")') === 1 && count(t, 'submitLabel: "שליחה"') === 1 && plain === src(''), 'right to left, Hebrew and the button שליחה, once each');
  t = english(src('@מיושר_לימין'));
  ok(count(t, '@rtl') === 1 && count(t, '@lang("he")') === 1, 'a written @מיושר_לימין is not added again: ' + t.split('\n')[0]);
  t = english(src('@שפה("he")'));
  ok(count(t, '@lang("he")') === 1 && count(t, '@rtl') === 0, 'a written @שפה is left as it is');
  t = english(src('@שפה("en")'));
  ok(count(t, '@rtl') === 0 && count(t, '@lang("he")') === 0 && count(t, '@lang("en")') === 1, 'with @שפה("en") the site does not turn');
  t = english(src('', ', כפתור_שליחה: "שלחו"'));
  ok(count(t, 'submitLabel') === 1 && t.includes('submitLabel: "שלחו"'), 'a written button keeps its words');
  ok(!K.project({ 'site.kav': 'website A {\n    page Home at "/" { }\n}\n' }, {})['site.kav'].text.includes('@rtl'), 'an English site gets nothing');
  const p = path.join(tmp, 'kept');
  put(p, 'kavana.json', '{ "kavana": "0.1", "source": "src" }\n'); put(p, 'src/site.kav', plain);
  tool(p, 'check'); tool(p, 'review', 'request');
  ok(get(p, 'src/site.kav') === plain, 'the file of the user is not changed by a reading');
}

part('a var and a form of a Hebrew project can be built from their briefs');
{
  // a brief of the tool gives only how many items a var has and does not say where it is, and a form shows the names of
  // its fields. Found in the first real build: nothing could be built, and the labels would have been English.
  const src = '@vue @python @tailwind\nאתר מאפייה {\n    עמוד בית בכתובת "/" {\n        רכיב({ אדם: "הלחמים מתוך {לחמים}", כוונה: "כל הלחמים מתוך {לחמים}." })\n        רכיבים_מוכנים.טופס(שדות: בקשה, פונקציות_המשך: [שלח])\n    }\n}\n' +
    'משתנה לחמים: לחם[] = [ { שם: "חלה", מחיר: 18 }, { שם: "שיפון", מחיר: 30 } ]\nנתונים לחם { שם: טקסט  מחיר: סכום }\nנתונים בקשה { שם_מלא: טקסט  טלפון: טקסט }\n@sqlite\nבסיס_נתונים מאגר { טבלה הזמנות { שם_מלא: טקסט  טלפון: טקסט } }\nפונקציה שלח(פרט: בקשה) { הזמנות.הוסף(פרט) }\n';
  const names = { 'מאפייה': 'Bakery', 'לחמים': 'Breads', 'לחם': 'Bread', 'בקשה': 'Request', 'שלח': 'Send', 'פרט': 'Detail', 'מאגר': 'Store' };
  const p = path.join(tmp, 'content');
  put(p, 'kavana.json', '{ "kavana": "0.1", "source": "src" }\n'); put(p, 'src/site.kav', src);
  put(p, 'kavana-hebrew.json', JSON.stringify({ about: '', names, texts: {} }));
  let r = tool(p, 'brief', 'var:breads');
  say(r.code === 0 && r.out.includes('the code of this unit gives it under this name, the way FRAME.md says') && r.out.includes('\nbreads = [\n    { name: "חלה", price: 18 },\n    { name: "שיפון", price: 30 }\n]'), 'the brief of a var holds its value and the name that it is given under' + (r.code === 0 ? '' : ':\n' + r.out));
  r = tool(p, 'brief', 'page:Home');
  say(r.out.includes('take it from there the way FRAME.md says') && r.out.includes('\nbreads: Bread[]\n    fields: name: text, price: money'), 'the brief of a unit that reads a var says how to take it, with the fields of its items');
  ok(!r.out.includes('The label of a field of a ready-made form'), 'the page does not build the ready-made form');
  r = tool(p, 'brief', 'site');
  say(r.out.includes('The label of a field of a ready-made form, and the head of a column of a ready-made table, is its Hebrew word') && r.out.includes('fullName = שם מלא'), 'the brief of the site, which builds the ready-made form, says that its labels are the Hebrew words');
  const P = K.project({ 'site.kav': src }, names), A = K.analyzeFolder({ 'site.kav': P['site.kav'].text });
  K.heRead({ hebrew: true, proj: P }, A);
  const rules = JSON.parse(K.rulesFileText(A));
  const got = rules.shapes.Request.map(f => f.field + ' ' + f.label).join(', ') + ' | ' + rules.tables.Orders.map(c => c.column + ' ' + c.label).join(', ');
  say(got === 'fullName שם מלא, phone טלפון | fullName שם מלא, phone טלפון', 'the file of rules holds the Hebrew word of each field and column: ' + got);
  const english = K.analyzeFolder({ 'site.kav': 'website A {\n    page Home at "/" { WebpartsCommon.Form(collects: R, callbacks: [send]) }\n}\ndata R { name: text }\nfunction send(one: R) { }\n' });
  ok(!K.rulesFileText(english).includes('label'), 'the file of rules of an English project is as it was');
  const said = K.heNamesLine({ he: { hebrew: true, proj: P } }, '+ field:fullName\n+ column:phone   data:Request/field:phone');
  say(said.includes('field:fullName = שם_מלא') && said.includes('column:phone = טלפון') && said.includes('data:Request = בקשה'), 'the end of a build gives the Hebrew of a new field and column too: ' + said);
}
part('the brief of a var holds its value in an English project too');
{
  const p = path.join(tmp, 'content-en');
  put(p, 'kavana.json', '{ "kavana": "0.1", "source": "src" }\n');
  put(p, 'src/site.kav', '@vue @python @tailwind\nwebsite Shop {\n    page Home at "/" {\n        webpart({ human: "the breads from {breads}", intent: "All breads from {breads}." })\n    }\n}\n' +
    'var breads: Bread[] = [ { name: "Rye", price: 30 }, { name: "Spelt", price: 28 } ]\ndata Bread { name: text  price: money }\n');
  let r = tool(p, 'brief', 'var:breads');
  say(r.code === 0 && r.out.includes('\nbreads = [\n    { name: "Rye", price: 30 },\n    { name: "Spelt", price: 28 }\n]'), 'the brief of a list var holds its items' + (r.code === 0 ? '' : ':\n' + r.out));
  r = tool(p, 'brief', 'page:Home');
  say(r.out.includes('take it from there the way FRAME.md says') && r.out.includes('\nbreads: Bread[]\n    fields: name: text, price: money'), 'the brief of a page that reads it says how to take it, with the fields of its items');
  ok(!tool(p, 'brief', 'site').out.includes('## Named values'), 'the site does not read what only a page reads');
}
part('a message offers a Hebrew file a Hebrew line');
{
  const H = K.project({ 'site.kav': 'אתר חנות {\n}\n' }, { 'חנות': 'Shop' }), A = K.analyzeFolder({ 'site.kav': H['site.kav'].text });
  K.heDiags(A, H);
  const d = A.files['site.kav'].diags.find(x => x.code === 'K012');
  say(!!d && d.msg.endsWith('Add  עמוד בית בכתובת "/" { }'), 'a website with no page: ' + (d && d.msg));
  const F = K.project({ 'site.kav': 'אתר חנות {\n    עמוד בית בכתובת "/" { }\n}\n' }, { 'חנות': 'Shop' });
  const after = K.analyzeFolder({ 'site.kav': F['site.kav'].text }).files['site.kav'].diags.filter(x => x.code === 'K012' || x.sev === 'error');
  ok(!after.length, 'and the line that it offers mends it: ' + after.map(x => x.msg).join(' / '));
}
part('the language of a file comes from its keywords, never from its names');
{
  const EN = '@vue @tailwind\nwebsite Shop {\n    page Home at "/" {\n        מונה()\n    }\n}\nwebpart מונה() {\n    webpart("סופר לחיצות")\n}\n';
  ok(!K.isHebrewFile(EN) && !same({ 'site.kav': EN }).length, 'a Hebrew name makes no Hebrew file');
  [['a name that is a word of the language', 'webpart רכיב() { webpart("x") }'], ['a keyword that is misspelled', 'webpar מונה() { webpart("x") }\nfunction f() { "x" }'], ['a decorator', '@vue\nwebsite חנות { }'], ['an api block', 'api { הזמנות(human: "x") }'],
    ['a var', 'var מחיר = 3'], ['api first', 'api { a("x") }\nwebpart מונה() { webpart("x") }']].forEach(([what, src]) => ok(!K.isHebrewFile(src), 'English: ' + what));
  [['a site', '@vue\nאתר Shop { }'], ['a Latin name', 'רכיב Counter() { רכיב("x") }'], ['a spelling that is refused', 'מסד חנות { }'], ['api first', 'api { חדשים("א") }\nרכיב מונה() { רכיב("x") }'], ['an api block', 'api { הזמנות(אדם: "x") }'], ['an api block of names', 'api { הזמנות("x") }']].forEach(([what, src]) => ok(K.isHebrewFile(src), 'Hebrew: ' + what));
  const API = 'api { הזמנות("x") }\n';
  ok(!K.project({ 'site.kav': 'website Shop { }\n', 'api.kav': API })['api.kav'].hebrew && K.project({ 'site.kav': 'אתר חנות { }\n', 'api.kav': API })['api.kav'].hebrew, 'a file that does not say its language takes that of the site');
  const p = path.join(tmp, 'english-with-a-name');
  put(p, 'kavana.json', '{ "kavana": "0.3", "source": "src" }\n');
  put(p, 'src/site.kav', EN);
  let r = tool(p, 'check');
  say(r.code === 1 && /site\.kav:7:9 +error K001/.test(r.out), 'the tool refuses the name: ' + (r.out.split('\n').find(l => /:7:9 /.test(l)) || r.out));
  // an English site with a file next to it that is written in Hebrew
  put(p, 'src/site.kav', '@vue @tailwind\nwebsite Shop {\n    page Home at "/" {\n        Counter()\n    }\n}\n');
  put(p, 'src/counter.kav', 'רכיב מונה() {\n    רכיב("סופר לחיצות")\n}\n');
  put(p, 'kavana-hebrew.json', JSON.stringify({ names: { 'מונה': 'Counter' }, texts: {} }));
  r = tool(p, 'check');
  const briefs = ['site', 'page:Home', 'webpart:Counter'].map(u => tool(p, 'brief', u));
  say(r.code === 0 && briefs.every(b => b.code === 0 && !/@rtl|@lang|A site in Hebrew/.test(b.out)), 'an English site stays one next to a Hebrew file' + (r.code === 0 ? '' : ':\n' + r.out));
}
part('the Hebrew IDE of a project that was built');
{
  const p = path.join(tmp, 'built');
  put(p, 'src/site.kav', '@vue @tailwind\nאתר חנות {\n    עמוד בית בכתובת "/" { רכיבים_מוכנים.כותרת(טקסט: "שלום") }\n}\n');
  put(p, 'kavana-hebrew.json', JSON.stringify({ names: { 'חנות': 'Shop' }, texts: {} }));
  fs.copyFileSync(path.join(plugin, 'tool', 'ide-he.html'), path.join(path.dirname(TOOL), 'ide-he.html'));
  const inPage = () => JSON.parse(/id="kavanaProject">(.*?)<\/script>/.exec(fs.readFileSync(path.join(p, '.kavana/ide/hebrew.html'), 'utf8'))[1]);
  let r = tool(p, 'hebrew', 'ide');
  say(r.code === 0 && inPage().built === null, 'before a build the page says that nothing is built: ' + r.out);
  put(p, 'app/web/src/router.ts', '// kavana:unit site\n// kavana:clause routes\nexport const routes = []\n// kavana:end\n');
  put(p, 'app/web/src/pages/Home.vue', '<!-- kavana:unit page:Home -->\n<template>\n  <!-- kavana:clause composition -->\n  <h1>שלום</h1>\n  <!-- kavana:end -->\n</template>\n');
  r = tool(p, 'record', '--force');
  const d = r.code === 0 ? inPage() : {};
  // the page works out its plan with the same functions, on the same files
  const A = K.analyzeFolder(Object.fromEntries(Object.entries(K.project(d.files || {}, d.names || {}, {})).map(([f, x]) => [f, x.text])), d.side || {});
  const plan = K.computePlan(A, d.built || null);
  say(!!d.built && !plan.first && !plan.items.length && !plan.ripple.length && plan.untouched > 0, 'when a build is recorded the page is made again, and nothing waits in it: ' + r.out + JSON.stringify(plan.items.map(i => i.id)));
}
part('Hebrew files in a project of existing code, and kavana ide on a Hebrew project');
{
  const p = path.join(tmp, 'existing');
  put(p, 'kavana.json', '{ "kavana": "0.1", "source": "kavana", "code": "existing", "output": ".", "leave": [] }\n');
  put(p, 'kavana-hebrew.json', JSON.stringify({ names: { 'חנות': 'Shop', 'מחסן': 'Store', 'כלים': 'Tools' }, texts: {} }));
  put(p, 'kavana/site.kav', '@python\nאתר חנות {\n    עמוד בית בכתובת "/" { רכיב("רשימת הכלים") }\n}\n@sqlite\nבסיס_נתונים מחסן {\n    @restApi\n    טבלה כלים { שם: טקסט }\n}\n');
  let r = tool(p, 'check');
  say(r.code === 0 && r.out.includes('check that the existing code has none') && !r.out.includes('has no pattern yet'), 'the analysis knows that the code is there already' + ':\n' + r.out);
  r = tool(p, 'review', 'request');
  ok(r.code === 0 && r.out.includes('code which exists already') && r.out.includes('Write intent, agent lines') && !r.out.includes('in plain English'), 'the request of the review is the one of existing code, and asks for Hebrew');
  fs.copyFileSync(path.join(plugin, 'tool', 'ide.html'), path.join(path.dirname(TOOL), 'ide.html'));
  r = tool(p, 'ide');
  const pages = ['before', 'after'].map(v => { try { return fs.readFileSync(path.join(p, '.kavana/ide/' + v + '-review.html'), 'utf8'); } catch (e) { return ''; } });
  say(r.code === 0 && pages.every(t => t.includes('website Shop {') && !t.includes('אתר חנות {')), 'the two pages, whose IDE reads English, hold the English form of the source' + (r.code === 0 ? '' : ':\n' + r.out));
}
fs.rmSync(tmp, { recursive: true, force: true });

console.log('\n' + (failures ? failures + ' FAILED of ' + checks : 'all ' + checks + ' checks passed'));
process.exit(failures ? 1 : 0);
