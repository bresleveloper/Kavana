// The check of the tutorial, ../../docs/tutorial.html: ט8 of 08-notes-for-v0.1.md, with decisions 13 and 23.
//
//   1. Every Kavana example of the tutorial passes the check of the tool.
//   2. Every word of the language is in at least one example. The words are taken from the tool itself.
//   3. The table at the end has a row for every section of the language guide, and each row names a lesson.
//   4. The six stages stand at the end as one table, and they are not a lesson.
//   5. Each of the 19 things that decision 13 lists leaves a trace in an example or in the text.
//   6. No form of an earlier version is left, no word that the project does not use, and what the page says of the
//      tool (a message number, a command, the count of the ready-made webparts) and of a measured build (a time, a
//      price) is what the tool and the measurement of this version hold.
//   7. Every link leads to a file of this version, and the table of contents lists the lessons as they are.
//   8. The reference sheet at the end names every word of the language.
//
// And what the owner decided for this round (decision 46, and the two decisions of the day before it):
//   9. Everything is version 0.2: the four places that name the version say 0.2, and no other number of a Kavana version stands anywhere.
//  10. The page never says "this version", and tells no history.
//  11. The two new lessons stand after "מי רשאי לפתוח דף" and before "טיפוסים", in the same part of the table of contents.
//  12. The lesson on data from the server: the words alone, the source after the review with its api block, a pointer to the docs,
//      and the word entry (נקודת קצה) explained in the sentence where it first appears.
//  13. The lesson on a REST API for a table: @restApi above a table that stands in its database, the rules of the columns hold, the open API is warned about,
//      @auth is written above the table beside @restApi, and a column named id is refused only in a table with @restApi (the tool is asked).
//  14. An example that shows a message names it (data-shows), the tool gives exactly the named messages, and the lesson says them.
//  15. No example has @auth outside the lesson on who may open a page (and the lesson on a REST API, where a sentence may show it).
//  16. The lesson on interfaces says the rule of the name in its text: I_, the refusal of stage 1, the names kept, I_ alone; the box of K023 is
//      tied to the wrong name that gives it.
//  17. The lesson on the rules of a column says the decision: once, next to the column, in the database, kept in three places, said once;
//      and that the two protections of a database are automatic: nothing is written for them, a value reaches a query only as a parameter,
//      and every text is scanned, by one fixed pattern and by one pattern of the column, which the review writes (an example shows it).
//      It points to the docs for what the scan cannot catch, and the reference sheet says the protections in one row. The page names
//      neither of the decorators that asked for them before, and the tool refuses each of the two (K138).
//  18. The lesson on types says that no rows are brought to DataTable yet, and points to the lesson on data from the server.
//  19. The lesson on the lines that start with @ lists @restApi (with a pointer) and @restApiOData (in the docs), with no example of them.
//  20. The words that the tutorial leaves to the docs are in no example, stand in the reference sheet with the words that
//      they are in the docs, and the sentence that says that the tutorial teaches the whole language says so; the row of
//      api { entry() } says plainly that the review writes the entry, and that how to write one yourself is in the docs.
//  21. Every place that names a lesson by its number is a link to a lesson that is there, with the number and the title of it.
//  22. The lesson on the tool says what program the tool runs, and that a project can choose who does the work of an agent.
//  23. The reference sheet and the table of the whole language by lesson name the new lessons and the new words.
//  24. The page is well formed: every tag that it opens, it closes.
//  25. A webpart reaches the server in three ways (a function, an entry of api, the REST API of a table): the lesson on the server boundary names
//      them and leads to their lessons, nothing says "one way", and the list of entry points and what the review writes hold the entry too;
//      and "only from functions" (the rule K213), in the short spelling or the long one, has its subject, a webpart, in the lessons on the boundary and on the tool.
//  26. A box that quotes a message of the tool says what the tool says, word for word: the tool is given the example that gives the message.
//  27. A number word that counts what the page lists is the count of it: a list or a table after a colon, the stages, the decorators, the operations.
//  28. @auth stands in three places (above a page, above an entry, above a table with @restApi): the row of the list of lines that start with @,
//      and the row of the reference sheet, name all three and lead to the three lessons.
//
// It reads only files of this version (ט14): the tutorial, core1.js for the lists of the tool, the built tool for the
// check of each example, the language guide of the plugin, the docs, and the measurement of the builds
// (conformance/build/README.md).
//
// usage: node check-tutorial.mjs [<tutorial.html>]        (after build-cli.mjs: the examples are given to the built tool)
//
// WHAT AN EXAMPLE IS. Every <pre><code> of the page is a Kavana example, and the page colors it as Kavana. What the tool
// prints, and what is typed in a terminal, stands in <pre class="plain">, with no <code> inside.
// An example that is a part of a file names a frame: <pre data-frame="NAME">. A frame is a whole Kavana file with one line
// that holds only the word <example>. It stands in the page as
//     <script type="text/plain" class="kav-frame" id="frame-NAME"> ... </script>
// where no reader sees it. The check puts the example in the place of that line, and gives the whole file to the tool.
// A library that an example declares is kept, and an example that imports it finds it in the folder its import line names.
// An example gives the tool no warning, but one K402 for each line that holds only @auth. An example that is meant to show
// other warnings names them: <pre data-shows="K403 K404">. The tool must then give exactly those warnings, and no other.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(dir, '..');
const file = process.argv[2] ? path.resolve(process.argv[2]) : path.join(root, '..', 'docs', 'tutorial.html');
const tool = path.join(root, '..', 'claude-plugin', 'tool', 'kavana.mjs');
const guide = path.join(root, '..', 'claude-plugin', 'skills', 'kavana', 'reference', 'language.md');
const docs = path.join(root, '..', 'docs');
const measurement = path.join(root, 'conformance', 'build', 'README.md');
const read =(f) => fs.readFileSync(f, 'utf8').replace(/\r\n?/g, '\n');

vm.runInThisContext(fs.readFileSync(path.join(dir, 'core1.js'), 'utf8') + '\n;globalThis.C = { PARTS, DATA_LIB, DECORATORS, SCALARS, SPECIAL_TYPES, BUILTIN_ACTIONS, BUILTIN_VALUES, TABLE_OPS, KEYWORD_DOCS, WORD_KEYS, MESSAGES };');
const C = globalThis.C;

const html = read(file);
let failed = 0;
const say = (fine, what, details) => {
  if (!fine) failed++;
  console.log((fine ? 'ok    ' : 'FAIL  ') + what);
  (details || []).slice(0, 40).forEach((d) => console.log('        ' + d));
  if ((details || []).length > 40) console.log('        … and ' + (details.length - 40) + ' more');
};

// ---------------------------------------------------------------- reading the page
const decode = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lrm;|&rlm;/g, '')
  .replace(/&nbsp;/g, ' ').replace(/&#(\d+);/g, (all, n) => String.fromCodePoint(Number(n))).replace(/&amp;/g, '&');
const text = (s) => decode(s.replace(/<[^>]+>/g, ''));
const flat = (s) => text(s).replace(/\s+/g, ' ').trim();
const lineOf = (at) => html.slice(0, at).split('\n').length;
const body = html.replace(/<style[\s\S]*?<\/style>/g, (m) => m.replace(/[^\n]/g, ' '));       // same length, so that places stay right
const script = (html.match(/<script>([\s\S]*?)<\/script>/) || [])[1] || '';

// the numbered lessons, in the order of the page
const lessons = [];
{ const re = /<section id="l(\d+)"[^>]*>([\s\S]*?)<\/section>/g; let m;
  while ((m = re.exec(body))) lessons.push({ id: 'l' + m[1], n: Number(m[1]), at: m.index, end: m.index + m[0].length, html: m[2],
    num: flat((/<span class="num">([\s\S]*?)<\/span>/.exec(m[2]) || [])[1] || ''), title: flat((/<h2[^>]*>([\s\S]*?)<\/h2>/.exec(m[2]) || [])[1] || '') }); }
const lessonAt = (at) => lessons.find((l) => at >= l.at && at < l.end);
const where = (at) => { const l = lessonAt(at); return (l ? 'lesson ' + l.n : 'outside the lessons') + ', line ' + lineOf(at); };

// the frames, and the examples
const frames = {};
{ const re = /<script type="text\/plain" class="kav-frame" id="frame-([\w-]+)">([\s\S]*?)<\/script>/g; let m;
  while ((m = re.exec(html))) frames[m[1]] = m[2].replace(/^\n/, ''); }
const examples = [];
{ const re = /<pre\b([^>]*)>\s*<code>([\s\S]*?)<\/code>\s*<\/pre>/g; let m;
  while ((m = re.exec(body))) examples.push({ at: m.index, frame: (/\bdata-frame="([^"]+)"/.exec(m[1]) || [])[1] || null,
    // the warnings that the example is meant to show: data-shows="K403 K404"; null when it names none
    shows: /\bdata-shows="[^"]*"/.test(m[1]) ? /\bdata-shows="([^"]*)"/.exec(m[1])[1].split(/\s+/).filter(Boolean) : null,
    code: text(m[2]).replace(/\s+$/, '') + '\n' }); }
const allCode = examples.map((e) => e.code).join('\n');
const prose = text(body.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<pre\b[\s\S]*?<\/pre>/g, ' ')).replace(/[ \t]+/g, ' ');

// ---------------------------------------------------------------- 1. every example passes the check of the tool
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kavana-tutorial-'));
const put = (f, s) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s, 'utf8'); };
// the tool starts without CLAUDE_CODE_EFFORT_LEVEL: what it prints must not depend on the environment of whoever runs the check
const toolEnv = Object.assign({}, process.env); delete toolEnv.CLAUDE_CODE_EFFORT_LEVEL;
const runTool = (args) => { const r = spawnSync(process.execPath, [tool].concat(args), { encoding: 'utf8', env: toolEnv }); return { status: r.status, out: (r.stdout || '') + (r.stderr || '') }; };
if (!fs.existsSync(tool)) { console.error('check-tutorial: the built tool is not there (' + tool + '). Build it first: node build-cli.mjs ../../claude-plugin/tool'); process.exit(1); }
{
  const libraries = {}, bad = []; let whole = 0, framed = 0;
  // a library goes into the folder that an import line names, and so do the libraries that it imports in its turn
  const bring = (code, from, top, depth) => {
    const re = /^\s*import\s+(\w+)\s+from\s+"([^"]+)"/mg; let m;
    while ((m = re.exec(code))) {
      if (!libraries[m[1]] || /^(\w+:|[\\/])/.test(m[2]) || depth > 5) continue;
      const to = path.resolve(from, m[2]);
      if (!to.startsWith(top + path.sep)) continue;
      if (!fs.existsSync(path.join(to, 'library.kav'))) { put(path.join(to, 'library.kav'), libraries[m[1]]); bring(libraries[m[1]], to, top, depth + 1); }
    }
  };
  examples.forEach((e, k) => {
    let code = e.code;
    if (e.frame) {
      const f = frames[e.frame];
      if (f === undefined) { bad.push(where(e.at) + ': the example names the frame "' + e.frame + '", and the page has no such frame'); return; }
      const lines = f.split('\n'), i = lines.findIndex((l) => l.trim() === '<example>');
      if (i < 0 || lines.filter((l) => l.trim() === '<example>').length !== 1) { bad.push(where(e.at) + ': the frame "' + e.frame + '" must have exactly one line that holds only <example>'); return; }
      lines.splice(i, 1, e.code.replace(/\n$/, '')); code = lines.join('\n'); framed++;
    } else whole++;
    e.whole = code;
    const lib = /^\s*library\s+(\w+)/m.exec(code); if (lib) libraries[lib[1]] = code;
    const top = path.join(tmp, String(k + 1)), p = path.join(top, 'w', 'w', 'w', 'project');
    put(path.join(p, 'kavana.json'), JSON.stringify({ kavana: '0.2', source: 'src' }));
    put(path.join(p, 'src', 'site.kav'), code);
    bring(code, p, top, 0);
    const r = runTool(['check', '--dir', p]);
    const sum = /(\d+) errors? · (\d+) warnings? · (\d+) waiting for review(?: · (\d+) unclear)?/.exec(r.out);
    const signIn = (code.match(/^[ \t]*@auth\b/mg) || []).length, unclear = (code.match(/\bunclear\s*:/g) || []).length;
    // the warnings that the tool gives are exactly the ones that the example names; with no name, one K402 for each @auth line
    const expected = (e.shows || Array(signIn).fill('K402')).slice().sort();
    const given = r.out.split('\n').map((l) => / warning (K\d+) /.exec(l)).filter(Boolean).map((x) => x[1]).sort();
    const fine = r.status === 0 && sum && Number(sum[1]) === 0 && Number(sum[2]) === given.length && given.join(' ') === expected.join(' ') && Number(sum[4] || 0) === unclear;
    if (!fine) bad.push(where(e.at) + ': ' + code.split('\n').find((l) => l.trim()).trim().slice(0, 60) + '\n          ' +
      (given.join(' ') !== expected.join(' ') ? 'warnings expected: [' + expected.join(' ') + '], the tool gave: [' + given.join(' ') + ']\n          ' : '') +
      r.out.trim().split('\n').filter((l) => !/ info K311 /.test(l)).slice(0, 5).map((l) => l.slice(0, 200)).join('\n          '));
  });
  say(examples.length > 0 && !bad.length, 'every Kavana example passes the check of the tool: ' + examples.length + ' examples (' + whole + ' whole files, ' + framed + ' completed by a frame), ' + bad.length + ' not clean', bad);
  const unused = Object.keys(frames).filter((n) => !examples.some((e) => e.frame === n));
  say(!unused.length, 'every frame completes an example' + (unused.length ? ': no example names ' + unused.join(', ') : ' (' + Object.keys(frames).length + ' frames)'));
}

// ---------------------------------------------------------------- 2. every word of the language is in an example
// a type counts when a person can write it: the tool is asked, with a value of a webpart and with a setting of a service
const writable = Object.keys(C.SCALARS).concat(Object.keys(C.SPECIAL_TYPES)).filter((name) => {
  const p = path.join(tmp, 'type-' + name);
  put(path.join(p, 'kavana.json'), JSON.stringify({ kavana: '0.4', source: 'src' }));
  put(path.join(p, 'src', 'site.kav'), 'website Probe { page Home at "/" { P() } }\nwebpart P(v: ' + name + ') { webpart("a small sign on the page") }\n@provider("X")\nservice S "A probe." { setting k: ' + name + '  function f() { "do one thing" } }\n');
  const refused = runTool(['check', '--dir', p]).out.split('\n').map((l) => /^site\.kav:(\d+):\d+\s+error K120 /.exec(l)).filter(Boolean).map((m) => Number(m[1]));
  return !(refused.includes(2) && refused.includes(4));
});
// The decorators that the tutorial leaves to the docs, by the decision of the owner for this round. No example has them (check 20).
const leftToDocs = ['restApiOData'];
{
  const tokens =(src) => { const re = /\/\/[^\n]*|\/\*[\s\S]*?\*\/|"""[\s\S]*?"""|"(?:[^"\\\n]|\\.)*"|@[A-Za-z_]\w*|#[0-9A-Fa-f]{3,8}\b|\d+(?:\.\d+)?|=>|[A-Za-z_]\w*|\S/g; const out = []; let m;
    while ((m = re.exec(src))) { const t = m[0]; if (t.startsWith('//') || t.startsWith('/*')) continue; out.push(t[0] === '"' ? '"' : t); } return out; };
  const T = examples.map((e) => tokens(e.code));
  const seen = (test) => T.some((t) => t.some((x, i) => test(x, t[i - 1], t[i + 1])));
  const groups = [
    ['words of the language', Object.keys(C.KEYWORD_DOCS), (w) => seen((x, prev, next) => x === w && next !== ':' && prev !== '.')],
    ['lines of a description', Object.keys(C.WORD_KEYS), (w) => seen((x, prev, next) => x === w && next === ':')],
    ['types', writable, (w) => seen((x, prev) => x === w && prev === ':')],
    ['decorators', Object.keys(C.DECORATORS).filter((w) => !leftToDocs.includes(w)), (w) => seen((x) => x === '@' + w)],
    ['built-in actions', Object.keys(C.BUILTIN_ACTIONS), (w) => seen((x, prev, next) => x === w && next === '(' && prev !== '.')],
    ['built-in values', Object.keys(C.BUILTIN_VALUES), (w) => seen((x, prev, next) => x === w && next !== ':' && prev !== '.')],
    ['actions of a table', Object.keys(C.TABLE_OPS), (w) => seen((x, prev, next) => x === w && prev === '.' && next === '(')]
  ];
  const missing = [];
  groups.forEach((g) => { const gone = g[1].filter((w) => !g[2](w)); if (gone.length) missing.push(g[0] + ': ' + gone.join(', ')); });
  say(!missing.length, 'every word of the language is in an example: ' + groups.map((g) => g[1].length + ' ' + g[0]).join(', ') + ', and ' + leftToDocs.length + ' left to the docs (' + leftToDocs.map((w) => '@' + w).join(', ') + ')', missing.map((m) => 'in no example: ' + m));
}

// ---------------------------------------------------------------- 3. the table of ט8
{
  const sections = read(guide).split('\n').filter((l) => /^#{2,3} /.test(l)).map((l) => l.replace(/^#+ /, '').trim());
  const table = /<table\b[^>]*\bid="sections"[^>]*>([\s\S]*?)<\/table>/.exec(body);
  const bad = [];
  if (!table) bad.push('the page has no <table id="sections">');
  else {
    const rows = table[1].split(/<tr\b/).slice(1).map((r) => ({ name: (/\bdata-section="([^"]+)"/.exec(r) || [])[1], html: r })).filter((r) => r.name !== undefined);
    sections.forEach((s) => {
      const mine = rows.filter((r) => decode(r.name) === s);
      if (mine.length !== 1) { bad.push('the section "' + s + '" of the language guide has ' + (mine.length ? mine.length + ' rows' : 'no row')); return; }
      const links = (mine[0].html.match(/href="#(l\d+)"/g) || []).map((h) => h.slice(7, -1));
      if (!links.length) bad.push('the row of "' + s + '" names no lesson');
      links.forEach((id) => { if (!lessons.some((l) => l.id === id)) bad.push('the row of "' + s + '" names ' + id + ', and the page has no such lesson'); });
      if (!text(mine[0].html.replace(/^[^>]*>/, '')).includes(s)) bad.push('the row of "' + s + '" does not show the name of the section as the language guide has it');
    });
    rows.forEach((r) => { if (!sections.includes(decode(r.name))) bad.push('the row "' + r.name + '" is no section of the language guide'); });
    if (table.index < (lessons.length ? lessons[lessons.length - 1].end : 0)) bad.push('the table stands before the end of the lessons');
  }
  say(!bad.length, 'the table at the end has a row for every section of the language guide, and each row names a lesson: ' + sections.length + ' sections', bad);
}

// ---------------------------------------------------------------- 4. the six stages
{
  const names = read(path.join(docs, 'stages.md')).split('\n').map((l) => /^\| (\d) \| ([A-Za-z]+) \|/.exec(l)).filter(Boolean).map((m) => m[2]);
  const table = /<table\b[^>]*\bid="stages"[^>]*>([\s\S]*?)<\/table>/.exec(body);
  const bad = []; let hebrew = [];
  if (names.length !== 6) bad.push('the page of the docs on the stages does not list six stages (' + names.join(', ') + ')');
  if (!table) bad.push('the page has no <table id="stages">');
  else {
    const head = (table[1].match(/<th\b[^>]*>[\s\S]*?<\/th>/g) || []).map(flat);
    [['the stage', /השלב/], ['who does it', /מי/], ['what goes in', /מה נכנס/], ['what comes out', /מה יוצא/], ['what stops it', /מה עוצר/]]
      .forEach((c) => { if (!head.some((h) => c[1].test(h))) bad.push('the table has no column for ' + c[0] + ' (' + c[1].source + ')'); });
    const rows = table[1].split(/<tr\b/).slice(1).map((r) => (r.match(/<td\b[^>]*>[\s\S]*?<\/td>/g) || []).map(flat)).filter((r) => r.length);
    if (rows.length !== 6) bad.push('the table has ' + rows.length + ' rows, and there are six stages');
    rows.forEach((r, i) => {
      const cell = r.find((c) => /\([A-Za-z]+\)/.test(c)) || '';
      if (names[i] && !cell.includes('(' + names[i] + ')')) bad.push('row ' + (i + 1) + ' is not the stage ' + names[i] + ': ' + (cell || r[0] || '').slice(0, 40));
      hebrew.push(cell.replace(/\([A-Za-z]+\)/, '').replace(/^[\d.\s]+/, '').trim());
      if (r.length < 5 || r.some((c) => c.length < 2)) bad.push('row ' + (i + 1) + ' does not fill all five columns');
    });
    if (table.index < (lessons.length ? lessons[lessons.length - 1].end : 0)) bad.push('the table stands before the end of the lessons');
    if (lessonAt(table.index)) bad.push('the table stands inside lesson ' + lessonAt(table.index).n);
  }
  hebrew = hebrew.filter(Boolean);
  lessons.forEach((l) => {
    const t = flat(l.html);
    const english = names.filter((n) => t.includes('(' + n + ')')).length;
    const heads = hebrew.filter((h) => new RegExp('<b>\\s*' + h + '[.:<]').test(l.html)).length;
    if (english >= 5 || (hebrew.length === 6 && heads >= 5)) bad.push('lesson ' + l.n + ' ("' + l.title + '") still goes through the six stages one by one');
  });
  say(!bad.length, 'the six stages stand at the end as one table (the stage, who does it, what goes in, what comes out, what stops it), and they are not a lesson', bad);
}

// ---------------------------------------------------------------- 5. the 19 things of decision 13
{
  const inCode = (re) => re.test(allCode), inProse = (re) => re.test(prose), inPage = (re) => re.test(text(body));
  const settingSeen = examples.some((e) => { const m = /setting\s+(\w+)\s*:\s*\w+\s*=\s*"/.exec(e.code); return m && e.code.includes('{' + m[1] + '}'); });
  const lineInWords = examples.some((e) => { const re = /(^|\n)function\s+\w+\s*\([^)]*\)\s*\{([\s\S]*?)\n\}/g; let m;
    while ((m = re.exec(e.code))) { const L = m[2].split('\n').map((l) => l.trim()).filter(Boolean); if (L.length > 1 && L.some((l) => /^"[^"]*"$/.test(l))) return true; } return false; });
  const things = [
    [1, '@static: a site with no server', inCode(/@static\b/) && inProse(/בלי שרת/)],
    [2, 'after =>: a call to a function, goto, open and notify; and onClick', inCode(/=>\s*goto\(/) && inCode(/=>\s*open\(/) && inCode(/=>\s*notify\(/) && inCode(/=>\s*(?!goto\b|open\b|notify\b)[a-z]\w*\s*\(/) && inCode(/\bonClick\s*:/)],
    [3, 'what "together" means in on a + b: within 150 milliseconds', inCode(/\bon\s+\w+\s*\+\s*\w+\s*=>/) && inProse(/150/)],
    [4, 'a bare name in a when line: the value that the description measures', inCode(/when[^\n]*=>\s*\w+\.\w+\(\s*[a-z]\w*\s*\)/) && inProse(/מודד/)],
    [5, 'the sentence about an interface and about a signal', inCode(/interface\s+\w+\s+"[^"]+"\s*\{/) && inCode(/(^|\n)\s*\w+\([^)\n]*\)\s+"[^"\n]+"/)],
    [6, 'a line in words inside a function', lineInWords],
    [7, 'a setting with a value to start with, and {name} that points at it', settingSeen],
    [8, 'the server boundary', inProse(/גבול השרת/)],
    [9, 'one line means one statement: a description of three lines needs no return', inCode(/webpart\s+\w+\s*\([^)]*\)\s*\{\s*webpart\(\{[^}]*\}\)\s*\}/) && inProse(/פקודה אחת/)],
    [10, 'where a description may stand, and that plain text in the place of a value is text', inCode(/mood\s*:\s*["{]/) && inCode(/service\s+\w+[^{]*\{[\s\S]*?function\s+\w+\s*\([^)]*\)\s*\{\s*("|human\s*:)/) && inProse(/טקסט ולא תיאור|טקסט, ולא תיאור/)],
    [11, 'the writing rules: a block comment, the letter case of names, one set of names for all the files', inCode(/\/\*[\s\S]*?\*\//) && inPage(/PascalCase/) && inPage(/camelCase/)],
    [12, 'units, clauses and addresses, with kavana units and kavana explain', inPage(/\b(webpart|page|function):\w+\/[\w:+.]+/) && inPage(/kavana units/) && inPage(/kavana explain/)],
    [13, 'layout and the word body, explained', inCode(/\blayout\s*\{[\s\S]*?\bbody\b/) && lessons.some((l) => /<code>layout<\/code>/.test(l.html) && /<code>body<\/code>/.test(l.html))],
    [14, '{name} inside a description', inCode(/"[^"\n]*\{[A-Za-z_][\w.]*\}[^"\n]*"/) && lessons.some((l) => /<code>\{\w+\}<\/code>/.test(l.html))],
    [15, '@tailwind, explained', inCode(/@tailwind\b/) && lessons.some((l) => /<code>@tailwind<\/code>/.test(l.html))],
    [16, '@provider("...") above a service, explained', inCode(/@provider\("[^"]+"\)\s*\n\s*service\b/) && lessons.some((l) => /<code>@provider/.test(l.html))],
    [17, '? for a field that may be left out, explained', inCode(/:\s*\w+(\[\])?\?/) && lessons.some((l) => /<code>\?<\/code>/.test(l.html))],
    [18, 'a description in the place of a value', inCode(/\b(?!mood\b)\w+\s*:\s*\{\s*human\s*:/)],
    [19, 'Table.add: how the columns are filled, and now', inCode(/\.add\([^)]*\bnow\b[^)]*\)/) && lessons.some((l) => /<code>now<\/code>/.test(l.html))]
  ];
  const gone = things.filter((t) => !t[2]);
  say(!gone.length, 'each of the 19 things that decision 13 lists leaves a trace in an example or in the text', gone.map((t) => 'no trace of thing ' + t[0] + ': ' + t[1]));
}

// ---------------------------------------------------------------- 6. no earlier form, and no word that the project does not use
{
  const bad = [];
  // what a reader sees, and the script of the page apart: the script is code, and its < and > are no tags
  const all = text(body.replace(/<script>[\s\S]*?<\/script>/, ' '));
  if (/customWebPart/.test(html)) bad.push('customWebPart is still in the page (line ' + lineOf(html.indexOf('customWebPart')) + ')');
  // a ready-made webpart, or a data shape of the ready-made webparts, is written with WebpartsCommon. in front
  const parts = Object.keys(C.PARTS).join('|'), shapes = Object.keys(C.DATA_LIB).join('|');
  { const re = /<(code|pre)\b([^>]*)>([\s\S]*?)<\/\1>/g; let m;
    while ((m = re.exec(body))) {
      if (/\bclass="[^"]*\bwrong\b/.test(m[2])) continue;
      const t = text(m[3]);
      const own = (name) => new RegExp('\\bwebpart\\s+' + name + '\\s*\\(|\\bdata\\s+' + name + '\\b').test(m[1] === 'pre' ? t : '');
      const a = new RegExp('(^|[^.\\w])(' + parts + ')\\s*\\(').exec(t), b = new RegExp('(^|[^.\\w])(' + shapes + ')\\[\\]').exec(t);
      if (a && !own(a[2])) bad.push('a ready-made webpart without WebpartsCommon. in front: ' + a[2] + '(   (' + where(m.index) + ')');
      if (b && !own(b[2])) bad.push('a data shape of the ready-made webparts without WebpartsCommon. in front: ' + b[2] + '[]   (' + where(m.index) + ')');
    } }
  [[/אינו בונה כלום/, 'the sentence of lesson 5 that decision 13 calls wrong: a fix of the human line builds nothing'],
    [/מה חסר בו: השורה הראשונה/, 'the sentence of lesson 10 that decision 13 calls wrong: the brief lacks the human line'],
    // everything is version 0.2 (decision 46): the hole for the digit 2 is the version of the page; check 9 looks at every other place
    [/language v0\.[013-9]\b|בגרסה 0\.[013-9]\b/, 'the number of a version of Kavana that is not 0.2'],
    [/\[custom:\d+\]/, 'a clause named in the form of 0.2: [custom:1]'],
    [/not in the library|רכיבים מהספרייה|רכיב מהספרייה, עם|בספרייה \d+ רכיבים/, 'the ready-made webparts called "the library": a library is Kavana source that a project imports'],
    // not ממשיכה (goes on), not לעמוד (to stand), and not עמודת (the column of)
    [/מאגר/, 'מאגר (the project says רפוזיטורי)'], [/(?<!מ)משיכ[הת]|מושכ?[יך]ם? את/, 'משיכה (the project says פול)'], [/מעטפת פקודות/, 'מעטפת פקודות'],
    [/רכיבי ספרי/, 'רכיבי ספרייה (the project says הרכיבים המוכנים)'], [/עותק של ה?פרויקט/, 'עותק של הפרויקט'], [/קונפליקט/, 'קונפליקט'],
    [/מסד נתונים|מסד הנתונים/, 'מסד נתונים (the project says בסיס נתונים)'], [/מבנה נתונים/, 'מבנה נתונים (the project says צורת נתונים)'],
    [/התחברות/, 'התחברות (the project says כניסה לחשבון)'], [/גולש/, 'גולש (the project says מבקר)'], [/אופציונלי/, 'אופציונלי (the project says לא חובה)'],
    [/קוואנה/, 'קוואנה (the name is written Kavana)'], [/פלאגין/, 'פלאגין (the project says תוסף)'], [/קומפוננט/, 'קומפוננטה (the project says רכיב)'],
    [/מיל(ת|ות) מפתח/, 'מילת מפתח (the project says מילה של השפה)'], [/התיעוד/, 'התיעוד (the project says ה־docs)'],
    [/מכונה/, 'מכונה (the project says מחשב)'], [/קו?בצי ה־?src/, 'קובצי ה־src (the project says קובצי Kavana)'], [/(?<!ל)עמוד(?![הות])/, 'עמוד (the project says דף)'],
    [/[A-Za-z]:\\\\?Users|\/Users\/|\/home\/\w/, 'a path of one computer']
  ].forEach((w) => { const m = w[0].exec(all) || w[0].exec(script); if (m) bad.push(w[1] + ': "' + m[0] + '"'); });
  // what the page says about the tool is taken from the tool
  const said = all + '\n' + script;
  const codes = Array.from(new Set(said.match(/\bK\d{3}\b/g) || [])).filter((k) => !C.MESSAGES[k]);
  if (codes.length) bad.push('a message number that the tool does not have: ' + codes.join(', '));
  // the list that the tool gives of its commands, and help itself, which has just printed that list
  const listed = JSON.parse(runTool(['help', '--json']).out).map((c) => c.usage.split(' ')[0]).concat(['help']);
  const named = Array.from(new Set((said.match(/\bkavana ([a-z]+)\b/g) || []).map((c) => c.split(' ')[1]))).filter((c) => !listed.includes(c));
  if (named.length) bad.push('a command that the tool does not have: ' + named.map((c) => 'kavana ' + c).join(', '));
  const counted = /(\d+) (?:ה)?רכיבים (?:ה)?מוכנים/.exec(all);
  if (counted && Number(counted[1]) !== Object.keys(C.PARTS).length) bad.push('the page counts ' + counted[1] + ' ready-made webparts, and the tool has ' + Object.keys(C.PARTS).length);
  // a time or a price of a build that the page states is one that the measurement of this version holds
  { const re = /(\d+(?:\.\d+)?) (שניות|דולר)/g; let m, measured = null;
    while ((m = re.exec(all))) {
      if (measured === null) measured = fs.existsSync(measurement) ? read(measurement) : '';
      const unit = m[2] === 'שניות' ? 's' : 'USD';
      if (!new RegExp('(^|[^\\d.,])' + m[1].replace('.', '\\.') + ' ' + unit + '\\b').test(measured)) bad.push('a ' + (unit === 's' ? 'time' : 'price') + ' that the measurement of this version does not hold: ' + m[1] + ' ' + unit + '   (conformance/build/README.md)');
    } }
  say(!bad.length, 'no form of an earlier version is left, no word that the project does not use, and what is said of the tool and of the measured builds is in them', bad);
}

// ---------------------------------------------------------------- 7. links, and the table of contents
{
  const bad = []; let inside = 0;
  const ids = new Set((body.match(/\bid="([^"]+)"/g) || []).map((m) => m.slice(4, -1)));
  { const re = /\bhref="([^"]+)"/g; let m;
    while ((m = re.exec(body))) {
      const h = decode(m[1]);
      if (/^(https?:|mailto:)/.test(h)) continue;
      if (h[0] === '#') { if (!ids.has(h.slice(1))) bad.push('the link ' + h + ' leads to nothing on the page (line ' + lineOf(m.index) + ')'); continue; }
      const target = h.split('#')[0];
      // this version stands alone (ט14): a link that leaves its folder is dead wherever the folder is copied to
      if (path.isAbsolute(target) || !path.resolve(docs, target).startsWith(path.resolve(docs) + path.sep)) { bad.push('the link ' + h + ' leads out of the folder of this version (line ' + lineOf(m.index) + ')'); continue; }
      inside++;
      if (!fs.existsSync(path.join(docs, target))) bad.push('the link ' + h + ' leads to a file that is not there (line ' + lineOf(m.index) + ')');
      const he = /^he\/(.+\.md)$/.exec(target);
      if (he && !fs.existsSync(path.join(docs, he[1]))) bad.push('the link ' + h + ' leads to a Hebrew page of the docs that has no English page of its name');
    } }
  if (!/href="https:\/\/github.com\/bresleveloper\/Kavana\/blob\/master\/docs\/he\//.test(body)) bad.push('the page points at no page of the docs');
  say(!bad.length, 'every link leads somewhere, and none leaves the folder of this version: ' + inside + ' links to files', bad);

  const toc = /<nav class="toc"[^>]*>([\s\S]*?)<\/nav>/.exec(body), wrong = [];
  const listed = toc ? (toc[1].match(/<li><a href="#l\d+">[\s\S]*?<\/a><\/li>/g) || []).map((l) => ({ id: /#(l\d+)/.exec(l)[1], title: flat(l) })) : [];
  lessons.forEach((l, i) => {
    if (l.n !== i + 1 || l.num !== String(i + 1)) wrong.push('the lesson at place ' + (i + 1) + ' has the id ' + l.id + ' and shows the number ' + l.num);
    if (!listed[i] || listed[i].id !== l.id || listed[i].title !== l.title) wrong.push('the table of contents has at place ' + (i + 1) + ': ' + (listed[i] ? listed[i].id + ' "' + listed[i].title + '"' : 'nothing') + ', and the lesson is ' + l.id + ' "' + l.title + '"');
  });
  if (listed.length !== lessons.length) wrong.push('the table of contents lists ' + listed.length + ' lessons, and the page has ' + lessons.length);
  say(!wrong.length && lessons.length > 0, 'the table of contents lists the lessons as they are: ' + lessons.length + ' lessons, numbered in order', wrong);
}

// ---------------------------------------------------------------- 8. the reference sheet
{
  const sheet = /<section id="sheet"[^>]*>([\s\S]*?)<\/section>/.exec(body);
  const code = sheet ? (sheet[1].match(/<code>[\s\S]*?<\/code>/g) || []).map(text).join('\n') : '';
  const has = (re) => re.test(code), gone = [];
  const words = Object.keys(C.KEYWORD_DOCS).concat(Object.keys(C.WORD_KEYS), writable, Object.keys(C.BUILTIN_VALUES));
  words.forEach((w) => { if (!has(new RegExp('(^|[^\\w@])' + w + '(?!\\w)'))) gone.push(w); });
  Object.keys(C.DECORATORS).forEach((w) => { if (!has(new RegExp('@' + w + '(?!\\w)'))) gone.push('@' + w); });
  Object.keys(C.BUILTIN_ACTIONS).forEach((w) => { if (!has(new RegExp('(^|[^\\w.])' + w + '\\('))) gone.push(w + '(...)'); });
  Object.keys(C.TABLE_OPS).forEach((w) => { if (!has(new RegExp('\\.' + w + '\\('))) gone.push('.' + w + '(...)'); });
  const after = sheet && sheet.index > (lessons.length ? lessons[lessons.length - 1].end : 0);
  say(!!sheet && after && !gone.length, 'the reference sheet at the end names every word of the language: ' + (words.length + Object.keys(C.DECORATORS).length + Object.keys(C.BUILTIN_ACTIONS).length + Object.keys(C.TABLE_OPS).length) + ' words',
    (sheet ? [] : ['the page has no <section id="sheet">']).concat(sheet && !after ? ['the sheet stands before the end of the lessons'] : [], gone.length ? ['not in the sheet: ' + gone.join(', ')] : []));
}

// ================================================================ what the owner decided for this round
// Decision 46 (everything is version 0.2) and the decisions of the day before it: the name of an interface, and the rules
// of a column; and of the new server things, the tutorial teaches data from the server in words alone, and @restApi above a table.
// The lessons that the checks below look at are found by the title that they have in the table of contents.
const TITLE = { auth: 'מי רשאי לפתוח דף', data: 'נתונים מהשרת', rest: 'REST API לטבלה', types: 'טיפוסים', contract: 'חוזה',
  column: 'כללים של עמודה', lines: 'שורות שמתחילות ב־@', tool: 'לעבוד עם הכלי', boundary: 'גבול השרת', where: 'היכן כותבים תיאור',
  read: 'לקרוא מערכת', agent: 'לעבוד עם סוכן' };
const lesson = {}; Object.keys(TITLE).forEach((k) => { lesson[k] = lessons.find((l) => l.title === TITLE[k]); });
// what a lesson says in words: its text without the examples (the boxes of the messages stay)
const proseOf = (l) => (l ? flat(l.html.replace(/<pre\b[\s\S]*?<\/pre>/g, ' ')) : '');
const exOf = (l) => (l ? examples.filter((e) => e.at >= l.at && e.at < l.end) : []);
const wholeOf = (e) => e.whole || e.code;
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// what a text must say is a list of pieces: a regular expression, and what it stands for
const lacks = (t, pieces) => pieces.filter((p) => !p[0].test(t)).map((p) => 'the text does not say: ' + p[1]);
const missing = (key) => (lesson[key] ? [] : ['the page has no lesson "' + TITLE[key] + '"']);
const sheetRows = (() => { const s = /<section id="sheet"[^>]*>([\s\S]*?)<\/section>/.exec(body); return s ? s[1].split(/<tr\b/).slice(1) : []; })();
const pageText = text(body.replace(/<script>[\s\S]*?<\/script>/, ' '));
// a small project of one source (and the libraries that it imports), given to the tool: what the tool prints is what a box of the page may quote
let probes = 0;
const toolOnSource = (src, libraries) => {
  const p = path.join(tmp, 'probe-' + (++probes), 'w', 'w', 'w', 'project');
  put(path.join(p, 'kavana.json'), JSON.stringify({ kavana: '0.2', source: 'src' }));
  put(path.join(p, 'src', 'site.kav'), src);
  (libraries || []).forEach((lib) => put(path.join(p, 'libraries', lib.name, 'library.kav'), lib.code));
  return runTool(['check', '--dir', p]);
};
// the messages that the tool prints: [kind, code, words]
const messagesOf = (out) => out.split('\n').map((l) => /^\S+:\d+:\d+\s+(error|warning|unclear|info|hint)\s+(K\d{3})\s+(.*)$/.exec(l)).filter(Boolean).map((m) => [m[1], m[2], m[3].replace(/\s+/g, ' ').trim()]);
// the number words of Hebrew, one to ten, and "ארבעה עשר" for the teens; a prefix of one or two letters (ב, ו, מ, ש, כ, ל) may stand in front
// (twelve is "שנים עשר": the word שנים is a number only in front of עשר, for alone it means years)
const UNITS = [['אחד', 1], ['אחת', 1], ['שניים', 2], ['שתיים', 2], ['שני', 2], ['שתי', 2], ['שלושה', 3], ['שלוש', 3], ['ארבעה', 4], ['ארבע', 4], ['חמישה', 5], ['חמש', 5],
  ['ששת', 6], ['שישה', 6], ['שש', 6], ['שבעה', 7], ['שבע', 7], ['שמונה', 8], ['תשעה', 9], ['תשע', 9], ['עשרה', 10], ['עשר', 10]];
const NUMBER = '(?:' + UNITS.map((u) => u[0]).join('|') + '|שנים(?= עשר))(?: (?:עשר|עשרה))?';
const numberValue = (w) => { const p = w.split(' '); return (p[0] === 'שנים' ? 2 : UNITS.find((u) => u[0] === p[0])[1]) + (p[1] ? 10 : 0); };
// every number word in a text, as numbers; and the one that stands right before some words
const numbersIn = (t) => Array.from(t.matchAll(new RegExp('(?<![א-ת])[ובלמשכ]{0,2}(' + NUMBER + ')(?![א-ת])', 'g')), (m) => numberValue(m[1]));
const numberBefore = (t, after) => { const m = new RegExp('(?<![א-ת])[ובלמשכ]{0,2}(' + NUMBER + ')(?= ' + after + ')').exec(t); return m ? numberValue(m[1]) : null; };
// the term for an api entry, in the forms that the text has it
const ENTRY_WORD = /נקוד(?:ות|ת) (?:ה)?קצה/;
// "only from functions" in the ways that the page may spell it (the short one and the long one), and the word for a webpart (רכיב, with the letters that may stand in front of it)
const ONLY_FUNCTIONS = /רק (?:מתוך |דרך |מ|ב)פונקצי/;
const WEBPART_WORD = /(?<![א-ת])[ובלמשכה]{0,2}רכיב(?:ים)?(?![א-ת])/;

// ---------------------------------------------------------------- 9. everything is version 0.2
{
  const bad = [], seen = new Set();
  const flag = (at, what) => { const k = lineOf(at) + what; if (!seen.has(k)) { seen.add(k); bad.push(what + ' (line ' + lineOf(at) + ')'); } };
  // a number after a word for a version, anywhere in the page: the script and the style too
  { const re = /(?:גרסה|version|\bv|\bfor|kavana)\W{0,4}(0\.(\d+)(?:\.\d+)?)/gi; let m;
    while ((m = re.exec(html))) if (m[2] !== '2') flag(m.index, 'a version of Kavana that is not 0.2: "' + m[0] + '"'); }
  // any other 0.N outside the script: a price or a time has its unit after it
  { const src = html.replace(/<script>[\s\S]*?<\/script>/, (m) => m.replace(/[^\n]/g, ' ')), re = /(?<![\w.])0\.(\d+)(?:\.\d+)?(?![%\w.])(?!\s*(?:דולר|שניות|seconds|USD))/g; let m;
    while ((m = re.exec(src))) if (m[1] !== '2') flag(m.index, 'the number "' + m[0] + '" stands where a version of Kavana may stand'); }
  [[/<div class="wordmark"><span>language v0\.2<\/span>/, 'the label at the top says language v0.2, as the page has it'],
    [/<meta name="description" content="[^"]*גרסה 0\.2[^"]*"/, 'the description of the page names the version 0.2'],
    [/החוברת מלמדת את כל השפה של גרסה 0\.2/, 'the sentence that the tutorial teaches the whole language names the version 0.2'],
    [/<footer>[^<]*גרסה 0\.2[^<]*<\/footer>/, 'the last line of the page names the version 0.2']
  ].forEach((p) => { if (!p[0].test(html)) bad.push('missing: ' + p[1]); });
  say(!bad.length, 'everything is version 0.2: the label, the description, the sentence of the whole language and the last line say 0.2, and no other version of Kavana is named', bad);
}

// ---------------------------------------------------------------- 10. never "this version", and no history
{
  const bad = [];
  [[/גרסה (?:הזאת|הזו|זו|זאת|הנוכחית)/g, 'it says "this version": say that a thing is not built yet (עוד לא נבנה)'],
    [/\bthis version\b/gi, 'it says "this version"'],
    [/added for|since 0\.|(?:נוסף|נוספה|נוספו|חדש|חדשה|חדשים|שונה|שונתה)\s+ב־?(?:גרסה|0\.)|מאז גרסה|הגרסה הקודמת|גרסאות קודמות|בגרסאות הקודמות/g, 'it tells history of the language']
  ].forEach((w) => { let m; while ((m = w[0].exec(html))) bad.push(w[1] + ': "' + m[0] + '" (line ' + lineOf(m.index) + ')'); });
  say(!bad.length, 'the page never says "this version", and tells no history of the language', bad);
}

// ---------------------------------------------------------------- 11. the two new lessons are in place
{
  const order = lessons.map((l) => l.title), bad = missing('auth').concat(missing('data'), missing('rest'), missing('types'));
  if (!bad.length) {
    const i = order.indexOf(TITLE.auth);
    if (order[i + 1] !== TITLE.data || order[i + 2] !== TITLE.rest || order[i + 3] !== TITLE.types)
      bad.push('after the lesson "' + TITLE.auth + '" come "' + TITLE.data + '", "' + TITLE.rest + '" and "' + TITLE.types + '"; the page has: ' + order.slice(i + 1, i + 4).join(', '));
    // the part of the table of contents that each of them stands in
    const toc = /<nav class="toc"[^>]*>([\s\S]*?)<\/nav>/.exec(body), part = {}; let now = '';
    (toc ? toc[1].split('<li').slice(1) : []).forEach((li) => { const p = /^ class="part">([\s\S]*?)<\/li>/.exec(li), a = /^><a href="#(l\d+)">/.exec(li); if (p) now = flat(p[1]); else if (a) part[a[1]] = now; });
    [lesson.data, lesson.rest].forEach((l) => { if (part[l.id] !== part[lesson.auth.id]) bad.push('the lesson "' + l.title + '" stands in the part "' + part[l.id] + '" of the table of contents, and "' + TITLE.auth + '" in the part "' + part[lesson.auth.id] + '"'); });
    [lesson.data, lesson.rest].forEach((l) => { const n = proseOf(l).split(/\s+/).length; if (n > 250) bad.push('the lesson "' + l.title + '" has ' + n + ' words outside its examples, and it must be short'); });
  }
  say(!bad.length, 'the two new lessons stand after "' + TITLE.auth + '" and before "' + TITLE.types + '", in the same part of the table of contents, and are short', bad);
}

// ---------------------------------------------------------------- 12. data from the server, in words alone
{
  const l = lesson.data, bad = missing('data');
  if (l) {
    const ex = exOf(l), t = proseOf(l);
    const alone = ex.find((e) => /\bwebpart\s*\(\s*"[^"\n]+"\s*\)/.test(wholeOf(e)) && /^\s*table\s+\w+/m.test(wholeOf(e)) && !/\bapi\b/.test(wholeOf(e)));
    const after = ex.find((e) => /^\s*api\s*\{/m.test(wholeOf(e)));
    if (!alone) bad.push('no example of the lesson is a webpart that asks for data in words alone: a webpart("…") line, a table, and no api block');
    if (!after) bad.push('no example of the lesson is the source after the review, with its api block');
    if (alone && after) {
      const human = (/\bwebpart\s*\(\s*"([^"\n]+)"\s*\)/.exec(wholeOf(alone)) || [])[1], w = wholeOf(after), block = /^\s*api\s*\{([\s\S]*?)\n\}/m.exec(w);
      const entries = block ? Array.from(block[1].matchAll(/^    ([A-Za-z_]\w*)\s*\(/gm), (m) => m[1]) : [];
      const outside = block ? w.replace(block[0], '') : w, tables = Array.from(w.matchAll(/^\s*table\s+(\w+)/gm), (m) => m[1]);
      const named = Array.from(outside.matchAll(/\bintent\s*:\s*"((?:[^"\\]|\\.)*)"/g), (m) => m[1]).join(' ');
      if (entries.length !== 1) bad.push('the api block of the source after the review has ' + entries.length + ' entries: the review writes one entry for the data');
      else if (!named.includes('{' + entries[0] + '}')) bad.push('the intent line of the webpart does not name the entry {' + entries[0] + '} in braces');
      if (block && !Array.from(block[1].matchAll(/\{(\w+)\}/g), (m) => m[1]).some((n) => tables.includes(n))) bad.push('the entry does not name, in braces, the table that it reads');
      if (!human || !new RegExp('\\bhuman\\s*:\\s*"' + esc(human) + '"').test(w)) bad.push('the human line of the source after the review is not the words of the first example');
      // the review marks the entry that it writes with a comment that names the webpart (design 41, section 7)
      const name = (/\bwebpart\s+(\w+)\s*\(/.exec(wholeOf(alone)) || [])[1];
      if (!name || !new RegExp('^[ \\t]+//review agent comment - written for webpart:' + esc(name) + '[ \\t]*$', 'm').test(block ? block[1] : '')) bad.push('the api block of the source after the review has no line "//review agent comment - written for webpart:' + (name || 'Name') + '" above its entry');
    }
    bad.push(...lacks(t, [[/רק במילים|במילים בלבד/, 'the user writes the words alone'], [/שורת (?:ה)?כוונה/, 'the review writes the intent line of the webpart'],
      [/נקודת קצה אחת/, 'and one entry (נקודת קצה) for the data'], [/בלוק בשם api/, 'in a block named api'], [/ההערה שמעל נקודת הקצה/, 'the comment above the entry says for which webpart it was written'],
      [/כבר בשלב 1/, 'stage 1 gives the warning (the tool gives it in kavana check)'], [/K404/, 'the message K404, for an entry that has no @auth'], [/docs/, 'the docs explain the api block']]));
    // a new word is explained where it first appears: the entry (נקודת קצה) in the first sentence of this lesson that has it, and on the page
    const firstEntry = (txt) => txt.split(/(?<=[.?!])\s+/).find((s) => ENTRY_WORD.test(s)), explained = (s) => /כתובת בשרת/.test(s);
    { const s = firstEntry(t);
      if (!s) bad.push('the lesson never says נקודת קצה');
      else if (!explained(s)) bad.push('the word נקודת קצה is used before it is explained: the first sentence of the lesson that has it does not say that it is an address on the server (כתובת בשרת)'); }
    { const first = lessons.find((x) => ENTRY_WORD.test(proseOf(x))), s = first ? firstEntry(proseOf(first)) : null;
      if (s && first !== l && !explained(s)) bad.push('the word נקודת קצה first appears in lesson ' + first.n + ', and the first sentence that has it there does not say what it is (כתובת בשרת)'); }
    if (!/href="https:\/\/github.com\/bresleveloper\/Kavana\/blob\/master\/docs\/he\/language\.md"/.test(l.html)) bad.push('the lesson does not point at the page of the docs on the language (docs/he/language.md), where the api block is explained');
    if (/restApi/.test(l.html)) bad.push('the lesson says something of a REST API: that is the next lesson');
  }
  say(!bad.length, 'the lesson "' + TITLE.data + '": a webpart that asks for data in words alone, the source after the review with one entry in its api block, a pointer to the docs, and the word entry explained where it first appears', bad);
}

// ---------------------------------------------------------------- 13. @restApi above a table
{
  const l = lesson.rest, bad = missing('rest');
  if (l) {
    const t = proseOf(l), e = exOf(l).find((x) => /^\s*@restApi\s*\n\s*table\s+\w+/m.test(wholeOf(x)));
    if (!e) bad.push('no example puts @restApi right above a table');
    else {
      const w = wholeOf(e), tables = Array.from(w.matchAll(/^\s*table\s+(\w+)/gm), (m) => m[1]);
      if (tables.length !== 2) bad.push('the project of the example has ' + tables.length + ' tables, and it has two: the scores and the ratings');
      if (!/^\s*@min\(1\)\s+@max\(5\)\s*\n\s*\w+\s*:\s*number/m.test(w)) bad.push('a rating is not 1 to 5 stars by @min(1) @max(5) above its column');
      if (/\bapi\s*\{|@restApiOData|@auth\b/.test(w)) bad.push('the example holds an api block, @restApiOData or @auth: the lesson is about @restApi above a table');
      // the table stands in its database block in what the reader sees, and not only in the frame that the reader does not see
      if (!/^@sqlite\s*\n\s*database\s+\w+\s*\{[\s\S]*^[ \t]+@restApi\s*\n[ \t]+table\s+\w+/m.test(e.code)) bad.push('the example does not show the table inside its database block: @sqlite, database …, and @restApi above the table in it');
      // K217: a column named id is refused only in a table that has a REST API; the tool says it, and the lesson says that it is only there
      const withId = (table) => w.replace(new RegExp('^([ \\t]*)(table\\s+' + table + '\\b[^\\n]*\\n)', 'm'), (all, ind, head) => ind + head + ind + '    id: number "A key of my own."\n');
      const idOf = (table) => messagesOf(toolOnSource(withId(table)).out).filter((m) => m[1] === 'K217');
      const rated = tables.find((n) => new RegExp('^[ \\t]*@restApi\\s*\\n[ \\t]*table\\s+' + n + '\\b', 'm').test(w)), other = tables.find((n) => n !== rated);
      if (!rated || !other) bad.push('the example has no table with @restApi and one without');
      else {
        if (idOf(rated).length !== 1) bad.push('the tool does not refuse a column named id in the table ' + rated + ' that has @restApi (K217)');
        if (idOf(other).length) bad.push('the tool refuses a column named id in the table ' + other + ' that has no @restApi, and the lesson says that only a table with @restApi refuses it');
      }
    }
    { const ss = t.split(/(?<=[.?!])\s+/), k = ss.filter((x) => x.includes('K217'));
      if (k.length !== 1) bad.push('the lesson names K217 in ' + k.length + ' sentences, and it names it once');
      else if (!/בטבלה עם @restApi/.test(k[0])) bad.push('the sentence that names K217 does not say that the tool refuses a column named id in a table with @restApi');
      if (!ss.some((x) => /בטבלה בלי @restApi/.test(x) && /\bid\b/.test(x))) bad.push('no sentence says that a table without @restApi may have a column named id'); }
    // where @auth stands: above the table, beside @restApi (lesson 19 taught it for a page)
    { const a = t.split(/(?<=[.?!])\s+/).find((x) => /ליד @restApi/.test(x));
      if (!a || !/@auth/.test(a) || !/מעל הטבלה/.test(a)) bad.push('no sentence says that @auth is written above the table, beside @restApi'); }
    bad.push(...lacks(t, [[/REST API/, 'what a REST API is'], [/כל השורות/, 'the list of all the rows'], [/שורה אחת/, 'one row'], [/להוסיף שורה/, 'add a row'], [/לשנות שורה/, 'change a row'], [/למחוק שורה/, 'delete a row'],
      [/כל מי שמגיע לשרת/, 'with no @auth it is open to everyone who reaches the server'], [/כבר בשלב 1/, 'stage 1 warns about it'], [/K403/, 'the message K403'],
      [/לבדוק ולסקור/, 'with @auth the project can be checked and reviewed'], [/אי אפשר לבנות/, 'and cannot be built yet']]));
    if (!t.split(/(?<=[.:?!])\s+/).some((s) => /כל כתיבה/.test(s) && /כללים|כלל/.test(s))) bad.push('no sentence says that the rules of the columns hold for every write');
    if (lesson.auth && !new RegExp('href="#' + lesson.auth.id + '"').test(l.html)) bad.push('the sentence about @auth does not point at the lesson "' + TITLE.auth + '"');
    if (/restApiOData/.test(l.html)) bad.push('the lesson says something of @restApiOData, which the tutorial leaves to the docs');
  }
  say(!bad.length, 'the lesson "' + TITLE.rest + '": @restApi above a table in a project of two tables, the five things it gives, the rules of the columns for every write, the warning when it is open; the table stands in its database, @auth stands above the table, and a column named id is refused only with @restApi', bad);
}

// ---------------------------------------------------------------- 14. an example that shows a warning names it
{
  const bad = [];
  examples.forEach((e) => (e.shows || []).forEach((k) => {
    if (!C.MESSAGES[k]) { bad.push(where(e.at) + ': the example names ' + k + ', and the tool has no such message'); return; }
    if (!String(C.MESSAGES[k].kinds).includes('warning')) bad.push(where(e.at) + ': the example names ' + k + ', and it is no warning');
    const l = lessonAt(e.at);
    if (!l || !proseOf(l).includes(k)) bad.push(where(e.at) + ': the example names ' + k + ', and the text of its lesson never says it');
  }));
  [['data', 'K404'], ['rest', 'K403'], ['types', 'K405']].forEach((p) => {
    if (!lesson[p[0]]) { bad.push(...missing(p[0])); return; }
    if (!exOf(lesson[p[0]]).some((e) => (e.shows || []).includes(p[1]))) bad.push('an example of the lesson "' + TITLE[p[0]] + '" must name ' + p[1] + ', the warning that the tool gives for it');
  });
  say(!bad.length, 'an example that shows a warning names it (data-shows), the tool gives exactly those (check 1), and its lesson says them: ' + examples.filter((e) => e.shows).length + ' examples name a warning', bad);
}

// ---------------------------------------------------------------- 15. no @auth, but in its lesson
{
  const bad = [], allowed = [lesson.auth, lesson.rest].filter(Boolean), has = (e) => /^[ \t]*@auth\b/m.test(wholeOf(e));
  examples.forEach((e) => { if (has(e) && !allowed.includes(lessonAt(e.at))) bad.push(where(e.at) + ': an example has @auth, and it stands outside the lesson "' + TITLE.auth + '"'); });
  say(!bad.length && !!lesson.auth, 'no example has @auth outside the lesson "' + TITLE.auth + '": a line that only silences a warning is no part of an example (' + examples.filter(has).length + ' examples have it)', bad.concat(missing('auth')));
}

// ---------------------------------------------------------------- 16. the name of an interface
{
  const bad = missing('contract');
  if (lesson.contract) bad.push(...lacks(proseOf(lesson.contract), [[/שם של ממשק מתחיל תמיד ב־I_/, 'the name of an interface starts with I_'], [/I_ArrowControl/, 'as in I_ArrowControl'],
    [/כבר בשלב 1/, 'the tool refuses another name already in stage 1'], [/אומר מה לכתוב/, 'and says what to write'], [/K023/, 'with its message K023'],
    [/שמור לממשקים בלבד/, 'a name that starts with I_ is kept for interfaces'], [/K024/, 'and the message of that, K024'], [/I_ לבדו אינו שם/, 'I_ alone is not a name']]));
  // the box of K023 is tied to what gives it: the paragraph before it shows the wrong name that the box speaks of
  if (lesson.contract) {
    const box = /<p>((?:(?!<\/p>)[\s\S])*)<\/p>\s*<div class="err"><b>K023<\/b>([\s\S]*?)<\/div>/.exec(lesson.contract.html), wrong = box ? (/instead of (\w+)/.exec(flat(box[2])) || [])[1] : null;
    if (!box) bad.push('the box of K023 does not stand right after a paragraph');
    else if (!wrong || !box[1].includes('<code>interface ' + wrong + '</code>')) bad.push('the paragraph before the box of K023 does not show the wrong name that gives it: <code>interface ' + (wrong || 'ArrowControl') + '</code>');
  }
  say(!bad.length, 'the lesson "' + TITLE.contract + '" says the rule of the name of an interface in its text: I_, the refusal in stage 1, the names that are kept, and I_ alone; the box of K023 is tied to the wrong name that gives it', bad);
}

// ---------------------------------------------------------------- 17. the rules of a column, and the protections that are automatic
// The decorators that asked for what is now always done. The language has them no more.
const GONE = ['sqlParamsOnly', 'scanForInjects'];
{
  const l = lesson.column, bad = missing('column');
  if (l) {
    const t = proseOf(l), noExamples = l.html.replace(/<pre\b[\s\S]*?<\/pre>/g, ' ');
    bad.push(...lacks(t, [[/פעם אחת/, 'a rule is written once'], [/ליד העמודה/, 'next to the column'], [/בבסיס הנתונים/, 'in the database'],
      [/נשמר בשלושה מקומות/, 'and it is kept in three places'], [/בכל מקום שהמנוע שלו יודע לבטא אותו/, 'the database keeps it wherever its engine can say it'],
      [/על כל בסיס נתונים/, 'the two protections hold for every database'], [/לא כותבים בשבילן דבר/, 'they are automatic: nothing is written for them'],
      [/רק כפרמטר/, 'a value reaches a query only as a parameter'], [/לא עוברת את שלב 5/, 'a build that does not hold it does not pass stage 5'],
      [/נסרק נגד הזרקות/, 'every text is scanned for injections'], [/תבנית קבועה אחת, זהה בכל פרויקט/, 'by one fixed pattern, the same in every project'],
      [/תבנית שמתאימה לעמודה/, 'and by one pattern that fits the column'], [/הטיפוס עצמו הוא התבנית/, 'for email and url that pattern is the type'],
      [/כותבת אותה הסקירה/, 'and for text the review writes it'], [/לא תחליף לפרמטרים/, 'the scan is one more net, and no replacement for parameters']]));
    // the layers are said once, in the precise words: "every layer" is not said besides the three places
    if (/כל שכבה/.test(t)) bad.push('the lesson says "כל שכבה" (every layer), and then says in which three places the rule is kept: say it once, in the precise words');
    ['@min', '@max', '@regex', '@secCol'].forEach((w) => { if (!new RegExp('<code>[^<]*' + esc(w)).test(noExamples)) bad.push('the text does not name ' + w + ' in code'); });
    // the reader sees what the review writes above a column: its comment, and @regex right under it
    if (!exOf(l).some((e) => /^[ \t]*\/\/review agent comment - [^\n]+\n[ \t]*@regex\(/m.test(e.code))) bad.push('no example of the lesson shows the pattern that the review writes: its comment, and @regex right below it');
    // what the scan cannot catch is in the docs, and the paragraph that says that the scan is no replacement points there
    const limits = (noExamples.match(/<p>[^]*?<\/p>/g) || []).find((p) => /לא תחליף לפרמטרים/.test(p));
    if (!limits || !/href="https:\/\/github.com\/bresleveloper\/Kavana\/blob\/master\/docs\/he\/language\.md"/.test(limits)) bad.push('the paragraph that says that the scan is no replacement for parameters does not point at the page of the language in the docs (docs/he/language.md)');
    // the tool is asked: each of the old decorators, above the database of the example, is refused with K138
    const db = exOf(l).find((e) => /^database\s+\w+/m.test(wholeOf(e)));
    if (!db) bad.push('no example of the lesson declares a database');
    else GONE.forEach((w) => {
      const said = messagesOf(toolOnSource(wholeOf(db).replace(/^database\b/m, '@' + w + '\ndatabase')).out).filter((m) => m[1] === 'K138');
      if (said.length !== 1 || said[0][0] !== 'error' || !said[0][2].startsWith('@' + w + ' ')) bad.push('the tool does not refuse @' + w + ' above the database of the example with K138');
    });
    // the reference sheet says the protections in one row, which says that nothing is written for them and leads to the lesson
    const rows = sheetRows.filter((r) => /הזרקות/.test(r));
    if (rows.length !== 1 || !/כפרמטר/.test(rows[0]) || !/בלי לכתוב דבר/.test(rows[0]) || !rows[0].includes('<a class="ln" href="#' + l.id + '">' + l.n + '</a>')) bad.push('the reference sheet speaks of injections in ' + rows.length + ' rows, and one row says both protections, "בלי לכתוב דבר" (nothing is written for them), and leads to lesson ' + l.n);
  }
  // nowhere on the page, in no text, example or frame, a decorator that is gone
  GONE.forEach((w) => { const at = html.indexOf(w); if (at >= 0) bad.push('the page still names @' + w + ' (line ' + lineOf(at) + ')'); });
  say(!bad.length, 'the lesson "' + TITLE.column + '" says the decision: a rule is written once, next to the column, in the database, and is kept in three places, said once; it names the ready rules and the rule in words, and it says that the two protections are automatic; the page names neither of the old decorators, and the tool refuses them (K138)', bad);
}

// ---------------------------------------------------------------- 18. DataTable gets no rows yet
{
  const l = lesson.types, bad = missing('types').concat(missing('data'));
  if (l && lesson.data) {
    bad.push(...lacks(proseOf(l), [[/DataTable/, 'WebpartsCommon.DataTable'], [/עוד לא מגיעות שורות/, 'no rows are brought to it yet'], [/K405/, 'the warning K405']]));
    if (!new RegExp('href="#' + lesson.data.id + '"').test(l.html)) bad.push('the lesson does not point at the lesson "' + TITLE.data + '"');
    if (!exOf(l).some((e) => /WebpartsCommon\.DataTable/.test(wholeOf(e)) && (e.shows || []).includes('K405'))) bad.push('the example of DataTable does not name its warning K405');
  }
  say(!bad.length, 'the lesson "' + TITLE.types + '" says that no rows are brought to DataTable yet, and points at the lesson "' + TITLE.data + '"', bad);
}

// ---------------------------------------------------------------- 19. the lines that start with @
{
  const l = lesson.lines, bad = missing('lines').concat(missing('rest'));
  if (l && lesson.rest) {
    // the row of a word is the row whose first cell is that word (another row may name it in its text: the row of @auth names @restApi)
    const rows = l.html.split(/<tr\b/).slice(1), of = (w) => rows.filter((r) => new RegExp('<td><code>@' + w + '</code></td>').test(r));
    const one = of('restApi'), two = of('restApiOData');
    if (one.length !== 1) bad.push('the list has ' + one.length + ' rows of @restApi, and one is wanted');
    else if (!new RegExp('href="#' + lesson.rest.id + '"').test(one[0])) bad.push('the row of @restApi does not point at the lesson "' + TITLE.rest + '"');
    if (two.length !== 1) bad.push('the list has ' + two.length + ' rows of @restApiOData, and one is wanted');
    else if (!/ב־docs/.test(flat(two[0]))) bad.push('the row of @restApiOData does not say that it is in the docs (ב־docs)');
    if (one.length === 1 && two.length === 1 && one[0] === two[0]) bad.push('@restApi and @restApiOData stand in one row, and each has a row of its own');
    if (exOf(l).some((e) => /@restApi|^\s*api\s*\{/m.test(wholeOf(e)))) bad.push('an example of the list has @restApi or an api block: they have lessons of their own');
    if (/<h3>\s*REST API/.test(l.html)) bad.push('the lesson still has the part "REST API"');
  }
  say(!bad.length, 'the lesson "' + TITLE.lines + '" lists @restApi (with a pointer to its lesson) and @restApiOData (in the docs), and has no example of either', bad);
}

// ---------------------------------------------------------------- 20. what the tutorial leaves to the docs
{
  const bad = [], lead = (body.match(/<p>[^]*?<\/p>/g) || []).find((p) => /מלמדת את כל השפה/.test(p)) || '';
  leftToDocs.forEach((w) => {
    if (!C.DECORATORS[w]) bad.push('@' + w + ' is no decorator of the tool, and it stands in the list of the words left to the docs');
    if (examples.some((e) => new RegExp('@' + w + '\\b').test(wholeOf(e)))) bad.push('@' + w + ' stands in an example, so the tutorial does not leave it to the docs: take it out of the list');
    const row = sheetRows.find((r) => new RegExp('<code>[^<]*@' + w + '\\b').test(r));
    if (!row) bad.push('the reference sheet has no row of @' + w);
    else if (!/ב־docs/.test(flat(row))) bad.push('the row of @' + w + ' in the reference sheet does not say that it is in the docs (ב־docs)');
    if (!lead) bad.push('the page has no sentence that says that the tutorial teaches the whole language');
    else if (!lead.includes('@' + w) || !/[בל]־(?:<a[^>]*>)?docs/.test(lead)) bad.push('the sentence that says that the tutorial teaches the whole language does not say that it leaves @' + w + ' to the docs');
  });
  // the word api: the tutorial shows what the review writes, and the way to write the block yourself is in the docs
  const rApi = sheetRows.find((r) => /<code>api \{ entry\(\) \}<\/code>/.test(r));
  if (!rApi || !/ב־docs/.test(flat(rApi))) bad.push('the row api { entry() } of the reference sheet does not say that the way to write an api block yourself is in the docs');
  // and it says it plainly: the review writes the entry, and how to write one yourself is in the docs
  if (rApi) {
    bad.push(...lacks(flat(rApi), [[/הסקירה כותבת אותה\./, 'that the review writes the entry'], [/איך כותבים אחת בעצמכם: ב־docs/, 'how to write one yourself: in the docs']]).map((m) => 'the row api { entry() } of the reference sheet: ' + m));
    if (/ואת הכתיבה|מסבירים/.test(flat(rApi))) bad.push('the row api { entry() } of the reference sheet says again "ואת הכתיבה בעצמכם מסבירים ב־docs", and it says plainly how to write one yourself: in the docs');
  }
  if (!lead || !/\bapi\b/.test(flat(lead))) bad.push('the sentence that says that the tutorial teaches the whole language does not say that it leaves the writing of an api block to the docs');
  say(!bad.length, 'what the tutorial leaves to the docs (' + leftToDocs.map((w) => '@' + w).join(', ') + ', and the writing of an api block) is in no example, stands in the reference sheet with the words that it is in the docs (the row of api { entry() } says it plainly), and the sentence of the whole language says so', bad);
}

// ---------------------------------------------------------------- 21. a lesson that is named by its number
{
  const bad = [], src = body.replace(/<script[\s\S]*?<\/script>/g, (m) => m.replace(/[^\n]/g, ' ')), byId = {}; lessons.forEach((l) => { byId[l.id] = l; });
  let links = 0;
  // a link to a lesson: the number and the title that it shows are the number and the title of that lesson
  { const re = /<a\b[^>]*\bhref="#(l\d+)"[^>]*>([\s\S]*?)<\/a>/g; let m;
    while ((m = re.exec(src))) {
      links++; const l = byId[m[1]], t = flat(m[2]);
      if (!l) { bad.push('line ' + lineOf(m.index) + ': a link to ' + m[1] + ', and the page has no such lesson'); continue; }
      const n = /^(?:שיעור\s+)?(\d+)(?:\.\s*(.*))?$/.exec(t);
      if (n && Number(n[1]) !== l.n) bad.push('line ' + lineOf(m.index) + ': the link "' + t + '" leads to lesson ' + l.n + ' "' + l.title + '"');
      else if (n && n[2] !== undefined && n[2] !== l.title) bad.push('line ' + lineOf(m.index) + ': the link "' + t + '" leads to lesson ' + l.n + ' "' + l.title + '"');
    } }
  // a lesson named by its number in the text is a link, so that the number cannot stay behind when the lessons move
  { const rest = src.replace(/<a\b[^>]*>[\s\S]*?<\/a>/g, (m) => m.replace(/[^\n]/g, ' ')), re = /שיעור(?:ים)?\s+\d+(?:\s+עד\s+\d+)?/g; let m;
    while ((m = re.exec(rest))) bad.push('line ' + lineOf(m.index) + ': "' + m[0] + '" names a lesson by its number, and it is no link'); }
  say(!bad.length && links > 0, 'every place that names a lesson by its number is a link to a lesson that is there, with the number and the title of it: ' + links + ' links to lessons', bad);
}

// ---------------------------------------------------------------- 22. what the tool runs
{
  const l = lesson.tool, bad = missing('tool');
  if (/לא מריץ שום תוכנה|אינו מריץ שום תוכנה|לא מריץ תוכנה/.test(pageText)) bad.push('the page still says that the tool runs no program: the one it runs is the command line of an agent');
  if (l) {
    bad.push(...lacks(proseOf(l), [[/לא קורא למודל/, 'the tool calls no model itself'], [/לא פותח שום חיבור/, 'and opens no connection itself'], [/התוכנה האחת שהוא מריץ/, 'the one program that it runs'],
      [/שורת הפקודה/, 'is the command line'], [/kavana\.json/, 'that kavana.json gives an agent'], [/אחרי שהמחשב הזה אישר/, 'after this computer approved it'], [/מי עושה את העבודה של כל סוכן/, 'a project can choose who does the work of each agent']]));
    const p = (l.html.match(/<p>[^]*?<\/p>/g) || []).find((x) => /מי עושה את העבודה של כל סוכן/.test(flat(x)));
    if (p && !/href="https:\/\/github.com\/bresleveloper\/Kavana\/blob\/master\/docs\/he\/\w+\.md"/.test(p)) bad.push('the sentence about who does the work of each agent does not point at a page of the docs');
  }
  say(!bad.length, 'the lesson "' + TITLE.tool + '" says which program the tool runs (the command line of an agent, after this computer approved it), and that a project can choose who does the work of each agent', bad);
}

// ---------------------------------------------------------------- 23. the reference sheet and the table of the whole language
{
  const bad = [];
  [['api \\{ entry\\(\\) \\}', 'data', 'api { entry() }'], ['@restApi', 'rest', '@restApi']].forEach((p) => {
    if (!lesson[p[1]]) { bad.push(...missing(p[1])); return; }
    const r = sheetRows.find((x) => new RegExp('<code>' + p[0] + '</code>').test(x));
    if (!r) bad.push('the reference sheet has no row of ' + p[2]);
    else if (!new RegExp('<a class="ln" href="#' + lesson[p[1]].id + '">' + lesson[p[1]].n + '</a>').test(r)) bad.push('the row of ' + p[2] + ' in the reference sheet does not lead to lesson ' + lesson[p[1]].n);
  });
  // the table of the whole language by lesson names every lesson, but the ones that its note says it leaves out
  const sec = /<table\b[^>]*\bid="sections"[^>]*>([\s\S]*?)<\/table>/.exec(body), note = (body.match(/<p class="aside">שני שיעורים אינם בטבלה[^]*?<\/p>/) || [''])[0];
  const ids = (s) => new Set((s.match(/href="#(l\d+)"/g) || []).map((h) => h.slice(7, -1))), inTable = ids(sec ? sec[1] : ''), inNote = ids(note);
  const out = lessons.filter((l) => !inTable.has(l.id)).map((l) => l.id);
  if (!sec) bad.push('the page has no <table id="sections">');
  if (out.join(' ') !== Array.from(inNote).join(' ')) bad.push('the lessons that are in no row of the table of the whole language by lesson are ' + (out.join(', ') || 'none') + ', and its note names ' + (Array.from(inNote).join(', ') || 'none') + ' (the note says: two lessons)');
  say(!bad.length, 'the reference sheet leads to the new lessons, and the table of the whole language by lesson names every lesson but the two that its note leaves out', bad);
}

// ---------------------------------------------------------------- 24. the page is well formed
{
  // a tag that stays open, or one that is closed twice, moves the rest of the page (a missing </td> is no error that a browser tells)
  const src = body.replace(/<script[\s\S]*?<\/script>/g, (m) => m.replace(/[^\n]/g, ' ')), bad = [];
  ['section', 'div', 'nav', 'header', 'footer', 'p', 'span', 'a', 'b', 'code', 'pre', 'ul', 'ol', 'li', 'table', 'tr', 'td', 'th', 'h1', 'h2', 'h3'].forEach((t) => {
    const open = (src.match(new RegExp('<' + t + '(?=[\\s>])', 'g')) || []).length, close = (src.match(new RegExp('</' + t + '>', 'g')) || []).length;
    if (open !== close) bad.push('<' + t + '> is opened ' + open + ' times, and closed ' + close + ' times');
  });
  say(!bad.length, 'the page is well formed: every tag that it opens, it closes', bad);
}

// ---------------------------------------------------------------- 25. a webpart reaches the server in three ways
{
  const bad = missing('boundary').concat(missing('data'), missing('rest'), missing('read'), missing('agent'), missing('tool'));
  if (!bad.length) {
    const t = proseOf(lesson.boundary);
    // the lesson on the server boundary names the three ways, and leads to the two lessons that teach the two new ones
    if (!/בשלוש דרכים/.test(t)) bad.push('the lesson "' + TITLE.boundary + '" does not say that a webpart reaches the server in three ways');
    [lesson.data, lesson.rest].forEach((x) => { if (!new RegExp('href="#' + x.id + '"').test(lesson.boundary.html)) bad.push('the lesson "' + TITLE.boundary + '" does not lead to the lesson "' + x.title + '", which teaches one of the three ways'); });
    [[/קורא לפונקציה/, 'a function'], [ENTRY_WORD, 'an entry (נקודת קצה)'], [/REST API של טבלה/, 'the REST API of a table']].forEach((w) => { if (!w[0].test(t)) bad.push('the lesson "' + TITLE.boundary + '" does not name one of the three ways: ' + w[1]); });
    // what the page said when there was one way is gone
    [[/בדרך אחת/, 'a webpart reaches the server "in one way"'], [/דף, טופס או פונקציה/, 'everything that comes in goes through a page, a form or a function'], [/רק מתוך פונקציות/, 'services and tables are reached "only from functions"']]
      .forEach((w) => { const m = w[0].exec(pageText); if (m) bad.push('the page still says: ' + w[1] + ' ("' + m[0] + '", line ' + lineOf(html.indexOf(m[0])) + ')'); });
    // "only from functions" is the rule K213, and it is a rule of a webpart: with no subject it reads as a rule about everything, now that lessons 20 and 21 give the other ways.
    // The clause that says it, in the lesson on the boundary and in the lesson on the tool, in the short spelling or the long one, names a webpart.
    [lesson.boundary, lesson.tool].forEach((l) => {
      proseOf(l).split(/(?<=[.?!:])\s+|[,;]\s*/).filter((c) => ONLY_FUNCTIONS.test(c) && !WEBPART_WORD.test(c))
        .forEach((c) => bad.push('the lesson "' + l.title + '" says "' + c + '", and no webpart (רכיב) is its subject: beside the lessons "' + TITLE.data + '" and "' + TITLE.rest + '" it reads as a rule about everything'));
    });
    // the list of entry points is complete because of the boundary, and it holds all the ways in
    const closed = t.split(/(?<=[.?!])\s+/).find((s) => /רשימת נקודות הכניסה שלמה/.test(s));
    if (!closed) bad.push('the lesson "' + TITLE.boundary + '" does not say that the list of entry points is complete');
    else [[/דף/, 'a page'], [/טופס/, 'a form'], [/פונקציה/, 'a function'], [ENTRY_WORD, 'an entry'], [/REST API/, 'the REST API of a table']].forEach((w) => { if (!w[0].test(closed)) bad.push('the sentence that says that the list is complete does not name ' + w[1]); });
    // the lesson on reading a system says that the list holds the entry and the REST API too, with the lessons that teach them
    const closing = (lesson.read.html.match(/<p>[^]*?<\/p>/g) || []).find((p) => /לא יכול להיכנס למערכת/.test(flat(p)));
    if (!closing) bad.push('the lesson "' + TITLE.read + '" has no sentence that says that what is not in the list cannot come in');
    else {
      if (!ENTRY_WORD.test(flat(closing)) || !/REST API/.test(flat(closing))) bad.push('the paragraph of the lesson "' + TITLE.read + '" that says that what is not in the list cannot come in does not say that an entry and the REST API of a table are in the list');
      [lesson.data, lesson.rest].forEach((x) => { if (!new RegExp('href="#' + x.id + '"').test(closing)) bad.push('that paragraph does not lead to the lesson "' + x.title + '"'); });
    }
    // what the review writes, in the two places that list it: it writes the entry too (lesson "' + TITLE.data + '")
    const stages = /<table\b[^>]*\bid="stages"[^>]*>([\s\S]*?)<\/table>/.exec(body), review = stages ? stages[1].split(/<tr\b/).find((r) => /\(Review\)/.test(r)) : null;
    if (!review) bad.push('the table of the six stages has no row of the review');
    else if (!ENTRY_WORD.test(flat(review))) bad.push('the row of the review in the table of the six stages says what it writes (intent lines, agent lines), and not the entry (נקודת קצה)');
    const step = lesson.agent.html.split(/<tr\b/).find((r) => /<code>STEP: REVIEW<\/code>/.test(r));
    if (!step) bad.push('the lesson "' + TITLE.agent + '" has no row STEP: REVIEW');
    else if (!ENTRY_WORD.test(flat(step))) bad.push('the row STEP: REVIEW of the lesson "' + TITLE.agent + '" says what the review writes (intent lines, agent lines), and not the entry (נקודת קצה)');
  }
  say(!bad.length, 'a webpart reaches the server in three ways (a function, an entry, the REST API of a table): the lesson "' + TITLE.boundary + '" names them and leads to their lessons, nothing says "one way", the list of entry points and what the review writes hold the entry too, and "only from functions" has its subject, a webpart', bad);
}

// ---------------------------------------------------------------- 26. a box that quotes the tool, quotes it word for word
{
  // Each <div class="err"> of the page quotes one message of the tool. The page does not show the wrong code that gives most of them, so each message
  // has a recipe here: the example of the lesson that holds the box, with the small change that gives the message, and the check gives it to the tool.
  // What the tool prints is compared with the box, word for word (a run of spaces is one space). A message of the tool in a <pre class="plain"> is held the same way.
  const bad = [];
  const boxes = []; { const re = /<div class="err"><b>(K\d{3})<\/b>([\s\S]*?)<\/div>/g; let m; while ((m = re.exec(body))) boxes.push({ at: m.index, code: m[1], words: flat(m[2]) }); }
  const plain = []; { const re = /<pre class="plain">([\s\S]*?)<\/pre>/g; let m;
    while ((m = re.exec(body))) text(m[1]).split('\n').forEach((l) => { const x = /^\S+:\d+:\d+\s+(?:error|warning|unclear|info|hint)\s+(K\d{3})\s+(.*)$/.exec(l); if (x) plain.push({ at: m.index, code: x[1], words: x[2].replace(/\s+/g, ' ').trim() }); }); }
  const RECIPES = {
    // lesson 2: a ready-made webpart written without WebpartsCommon.
    K107: { pick: /WebpartsCommon\.Hero\(/, edits: [['WebpartsCommon.Hero(', 'Hero(']] },
    // lesson 6: the example is the one that gives it (a line unclear: stops the build)
    K310: { pick: /\bunclear\s*:/ },
    // lesson 8: an interface without I_ in its name, and a webpart that has no line for one of its signals
    K023: { pick: /\binterface I_ArrowControl\b/, edits: [[/I_ArrowControl/g, 'ArrowControl']] },
    K201: { pick: /\bwebpart Banana\(\) implements I_ArrowControl\b/, edits: [[/^[ \t]*on pressRight\(duration\)[^\n]*\n/m, '']] },
    // lesson 9: a webpart that does not implement the interface is given to Arrows
    K103: { pick: /Arrows\(controls: banana\)/, edits: [['var banana = Banana()', 'var logo = Logo()'], ['Arrows(controls: banana)', 'Arrows(controls: logo)']], add: '\nwebpart Logo() {\n    webpart("a small round logo")\n}\n' },
    // lesson 15: Leads.add without the value of one column
    K102: { pick: /Leads\.add\(lead, received: now\)/, edits: [['Leads.add(lead, received: now)', 'Leads.add(lead)']] },
    // lesson 16: a line of a webpart that calls a service itself
    K213: { pick: /WebpartsCommon\.Form\(/, add: '\nwebpart Notifier() {\n    var button = new webpart("a button that tells the owner")\n    when "the button is pressed" => Email.send(to: "noa@studionoa.example", subject: "Hi", body: "Hi")\n    return button\n}\n' },
    // lesson 17: a rule that does not fit the column, two rules that cannot both be met, and a value in the source that breaks a rule
    K130: { pick: /@min\(2\) @max\(60\)/, edits: [[/^([ \t]*)received:/m, (all, ind) => ind + '@regex("^[0-9-]{9,11}$")\n' + ind + 'received:']] },
    K131: { pick: /@min\(2\) @max\(60\)/, edits: [['@min(2) @max(60)', '@min(80) @max(60)']] },
    K134: { pick: /@min\(2\) @max\(60\)/, add: '\nfunction saveTheName() {\n    Leads.add(name: "X", email: "x@studionoa.example", received: now)\n}\n' },
    // lesson 26: the name of a webpart of a library without the name of the library
    K100: { pick: /Lights\.Lamp\(\)/, edits: [['var lamp = Lights.Lamp()', 'var lamp = Lamp()']], library: /^\s*library\s+Lights\b/m }
  };
  const said = {};
  boxes.forEach((b) => {
    const r = RECIPES[b.code], l = lessonAt(b.at);
    if (!r) { bad.push(where(b.at) + ': the box of ' + b.code + ' has no recipe: write here which example of its lesson gives it (RECIPES of this check)'); return; }
    const e = l ? exOf(l).find((x) => r.pick.test(x.code)) : null;
    if (!e) { bad.push(where(b.at) + ': no example of the lesson fits the recipe of ' + b.code + ' (' + r.pick + ')'); return; }
    let src = wholeOf(e);
    for (const ed of (r.edits || [])) { const n = src.replace(ed[0], ed[1]); if (n === src) { bad.push(where(b.at) + ': the change of the recipe of ' + b.code + ' finds nothing to change in the example (' + ed[0] + ')'); return; } src = n; }
    src += r.add || '';
    const libraries = [];
    if (r.library) {
      const le = exOf(l).find((x) => r.library.test(x.code));
      if (!le) { bad.push(where(b.at) + ': the recipe of ' + b.code + ' needs a library, and no example of the lesson declares it'); return; }
      libraries.push({ name: /^\s*library\s+(\w+)/m.exec(le.code)[1], code: wholeOf(le) });
    }
    const given = messagesOf(toolOnSource(src, libraries).out).find((m) => m[1] === b.code);
    if (!given) { bad.push(where(b.at) + ': the tool does not give ' + b.code + ' for the example of the recipe'); return; }
    said[b.code] = given[2];
    if (given[2] !== b.words) bad.push(where(b.at) + ': the box of ' + b.code + ' is not what the tool says\n          the box:  ' + b.words + '\n          the tool: ' + given[2]);
  });
  plain.forEach((p) => {
    if (said[p.code] === undefined) bad.push(where(p.at) + ': a message of the tool, ' + p.code + ', stands in a block of output, and no box of the page has it to compare with');
    else if (said[p.code] !== p.words) bad.push(where(p.at) + ': the message ' + p.code + ' in a block of output is not what the tool says\n          the page: ' + p.words + '\n          the tool: ' + said[p.code]);
  });
  Object.keys(RECIPES).filter((k) => !boxes.some((b) => b.code === k)).forEach((k) => bad.push('the recipe of ' + k + ' has no box on the page: take it out'));
  say(!bad.length && boxes.length > 0, 'every box that quotes a message of the tool says what the tool says, word for word: ' + boxes.length + ' boxes and ' + plain.length + ' lines of output, each given to the tool with the example that gives it', bad);
}

// ---------------------------------------------------------------- 27. a number word that counts what the page lists
{
  // A number word in a sentence is the count of something that the page itself shows, in the same place or in another: a table, a list, the examples.
  const bad = [], src = body.replace(/<script[\s\S]*?<\/script>/g, (m) => m.replace(/[^\n]/g, ' ')); let general = 0, named = 0;
  const hold = (at, said, counted, what) => { if (said !== counted) bad.push(at + ': the sentence says ' + said + ', and ' + what + ' ' + counted); };
  // 1. a paragraph that ends with a colon, says a number, and is followed at once by a list or a table: the number is the count of its items (or its rows, but the head)
  { const re = /<p\b[^>]*>((?:(?!<\/p>)[\s\S])*?):\s*<\/p>\s*(<ul\b[^>]*>[\s\S]*?<\/ul>|<ol\b[^>]*>[\s\S]*?<\/ol>|<table\b[\s\S]*?<\/table>|<div class="tablewrap[^>]*>\s*<table\b[\s\S]*?<\/table>)/g; let m;
    while ((m = re.exec(src))) {
      const last = flat(m[1] + ':').split(/(?<=[.?!])\s+/).pop(), n = numbersIn(last);
      if (!n.length) continue;
      const list = /^<[uo]l/.test(m[2]), head = (m[2].match(/<thead\b[\s\S]*?<\/thead>/) || [''])[0];
      const items = list ? (m[2].match(/<li\b/g) || []).length : (m[2].match(/<tr\b/g) || []).length - (head.match(/<tr\b/g) || []).length;
      general++; hold(where(m.index + m[0].indexOf(last.slice(0, 12))), n[n.length - 1], items, 'the ' + (list ? 'list' : 'table') + ' that follows ("' + last.slice(0, 60) + '") has');
    } }
  // 2. the sentences whose count is something else on the page
  const six = /<section id="six"[^>]*>([\s\S]*?)<\/section>/.exec(body), stages = /<table\b[^>]*\bid="stages"[^>]*>([\s\S]*?)<\/table>/.exec(body);
  if (!six || !stages) bad.push('the page has no section of the six stages with its table');
  else {
    // "three of the six stages need no model: the tool does them" is the count of the rows where the tool alone does the stage
    const n = numberBefore(flat(six[1]), 'מששת השלבים אינם צריכים מודל');
    if (n === null) bad.push('the section of the six stages has no sentence "N מששת השלבים אינם צריכים מודל" with a number word');
    else { named++; hold('the section of the six stages', n, stages[1].split(/<tr\b/).slice(1).map((r) => (r.match(/<td\b[^>]*>[\s\S]*?<\/td>/g) || []).map(flat)).filter((r) => r.length && r[1] === 'הכלי').length, 'the count of the stages that the tool does alone (the second column says only הכלי) is'); }
  }
  { // "two lessons are not in the table": the lessons that no row of the table of the whole language names
    const sec = /<table\b[^>]*\bid="sections"[^>]*>([\s\S]*?)<\/table>/.exec(body), note = /<p class="aside">([^<]*?) שיעורים אינם בטבלה/.exec(body);
    if (!sec || !note) bad.push('the page has no sentence "N שיעורים אינם בטבלה" after the table of the whole language');
    else { const inTable = new Set((sec[1].match(/href="#(l\d+)"/g) || []).map((h) => h.slice(7, -1))), n = numbersIn(note[1]);
      named++; hold('the note of the table of the whole language', n[0], lessons.filter((l) => !inTable.has(l.id)).length, 'the count of the lessons that no row of the table names is'); } }
  if (lesson.lines) { // "twelve you already met": the decorators that the examples of the lessons before it write
    const n = numberBefore(proseOf(lesson.lines), 'כבר פגשתם');
    if (n === null) bad.push('the lesson "' + TITLE.lines + '" has no sentence "N כבר פגשתם" with a number word');
    else { const met = new Set(); examples.filter((e) => e.at < lesson.lines.at).forEach((e) => (e.code.replace(/\/\/[^\n]*/g, '').replace(/"(?:[^"\\\n]|\\.)*"/g, '""').match(/(?<![\w"])@[A-Za-z]\w*/g) || []).forEach((d) => met.add(d)));
      named++; hold('the lesson "' + TITLE.lines + '"', n, met.size, 'the count of the different decorators in the examples of the lessons before it is'); } }
  if (lesson.rest) { // "five operations": the operations that the sentence lists after its colon
    const t = proseOf(lesson.rest), n = numberBefore(t, 'פעולות: '), list = /פעולות: ([^.]*)\./.exec(t);
    if (n === null || !list) bad.push('the lesson "' + TITLE.rest + '" has no sentence "… N פעולות: …" that lists them');
    else { named++; hold('the lesson "' + TITLE.rest + '"', n, list[1].split(/,\s*|\s+ו(?=ל)/).length, 'the count of the operations that the sentence lists is'); } }
  if (lesson.where) { // "six places, five of them numbered in the example"
    const t = proseOf(lesson.where), six6 = numberBefore(t, 'מקומות כאלה'), five = numberBefore(t, 'מהם ממוספרים בדוגמה'), ol = (lesson.where.html.match(/<ol\b[^>]*>[\s\S]*?<\/ol>/) || [''])[0];
    const marks = new Set(Array.from(((exOf(lesson.where)[0] || { code: '' }).code).matchAll(/\/\/ (\d+)\s*$/gm), (m) => m[1])).size;
    if (six6 === null || five === null) bad.push('the lesson "' + TITLE.where + '" has no sentence "N מקומות כאלה. N מהם ממוספרים בדוגמה" with number words');
    else { named += 3;
      hold('the lesson "' + TITLE.where + '"', five, (ol.match(/<li\b/g) || []).length, 'the count of the items of the list after the example is');
      hold('the lesson "' + TITLE.where + '"', five, marks, 'the count of the numbers in the comments of the example is');
      hold('the lesson "' + TITLE.where + '"', six6, five + 1, 'the count of the numbered places and the one more that the sentence names in code (@secCol) is'); }
    if (t && !/@secCol/.test(t.split(/(?<=[.?!])\s+/).filter((s) => /מקומות כאלה|ממוספרים בדוגמה/.test(s)).join(' '))) bad.push('the sentence about the six places does not name the sixth, @secCol'); }
  { // "two things it leaves to the docs"
    const lead = (body.match(/<p>[^]*?<\/p>/g) || []).find((p) => /מלמדת את כל השפה/.test(p)), n = lead ? numberBefore(flat(lead), 'דברים היא משאירה') : null;
    if (n === null) bad.push('the sentence that says that the tutorial teaches the whole language has no "N דברים היא משאירה" with a number word');
    else { named++; hold('the sentence of the whole language', n, leftToDocs.length + 1, 'the count of the decorators left to the docs and the writing of an api block is'); } }
  say(!bad.length && general > 0, 'a number word that counts what the page lists is the count of it: ' + general + ' sentences that a list or a table follows, and ' + named + ' counts of the six stages, the lessons of the table, the decorators met, the operations, the places and the things left to the docs', bad);
}

// ---------------------------------------------------------------- 28. @auth stands in three places
{
  // above a page (lesson 19), above an entry (lesson 20) and above a table with @restApi (lesson 21); the two rows that list the lines that start with @ name all three
  const bad = missing('lines').concat(missing('auth'), missing('data'), missing('rest')), rows = [];
  if (!bad.length) {
    rows.push(['the list of the lesson "' + TITLE.lines + '"', lesson.lines.html.split(/<tr\b/).slice(1).filter((r) => /<td><code>@auth<\/code>/.test(r))]);
    rows.push(['the reference sheet', sheetRows.filter((r) => /<code>@auth<\/code>/.test(r) && /<code>role R/.test(r))]);
    rows.forEach((x) => {
      if (x[1].length !== 1) { bad.push(x[0] + ' has ' + x[1].length + ' rows of @auth, and one is wanted'); return; }
      const t = flat(x[1][0]);
      [[/דף/, 'a page'], [ENTRY_WORD, 'an entry (נקודת קצה)'], [/טבלה עם @restApi/, 'a table with @restApi']].forEach((w) => { if (!w[0].test(t)) bad.push('the row of @auth in ' + x[0] + ' does not name a place where it stands: ' + w[1]); });
      [lesson.auth, lesson.data, lesson.rest].forEach((l) => { if (!new RegExp('href="#' + l.id + '"').test(x[1][0])) bad.push('the row of @auth in ' + x[0] + ' does not lead to the lesson "' + l.title + '"'); });
    });
  }
  say(!bad.length, '@auth stands in three places (above a page, above an entry, above a table with @restApi): the row of the list of lines that start with @ and the row of the reference sheet name all three, and lead to their lessons', bad);
}

fs.rmSync(tmp, { recursive: true, force: true });
console.log(failed ?'\n' + failed + ' CHECK' + (failed === 1 ? '' : 'S') + ' FAILED' : '\nALL PASSED');
process.exit(failed ? 1 : 0);
