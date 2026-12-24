// The frame takes the place of the guide: any technology that the @ lines name is built, the unit site first. A new project
// with @zig @htmx and a database with @duckdb, none of which the tool knows how to write, is built with made-up agents
// (they write what the planner, the builders and the checker would), and then it changes. Then a project that 0.2 built.
// Each numbered rule (A1 ... F3) is checked once, and each check names its rule. The tool is
// KAVANA_TOOL, or else the one of the plugin. The last line is `N FAILURE(S)` or `ALL PASSED`, and the exit code is 1
// when a check failed.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const TOOL = fs.realpathSync(path.resolve(process.env.KAVANA_TOOL || path.join(dir, '..', '..', 'claude-plugin', 'tool', 'kavana.mjs')));
const BUILT = path.join(dir, '..', 'conformance', 'build', 'banana-phase1');

// ------------------------------------------------------------------------------------------------ the helpers
let failures = 0, passes = 0;
function ok(cond, msg) { if (!cond) { failures++; console.log('  FAIL: ' + msg); } else { passes++; console.log('  ok: ' + msg); } }
// a check of what a step printed: when it fails, the start of the output is printed too
function is(out, cond, msg) { ok(cond, msg); if (!cond) console.log(out.split('\n').slice(0, 30).map((l) => '      | ' + l).join('\n')); }
function section(t) { console.log('\n=== ' + t); }
function crashed(e) { failures++; console.log('  FAIL: a check crashed: ' + (e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : e)); }
const S = (...lines) => lines.join('\n');

const TMP = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'kavana-test12-'));
process.on('exit', () => fs.rmSync(TMP, { recursive: true, force: true }));
let folders = 0;
function put(root, files) {
  for (const [name, text] of Object.entries(files)) { const f = path.join(root, name); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text, 'utf8'); }
}
const newFolder = () => path.join(TMP, 'p' + (++folders));
function folder(files) { const root = newFolder(); fs.mkdirSync(root); put(root, files); return root; }
const read = (root, name) => fs.readFileSync(path.join(root, name), 'utf8');
const there = (root, name) => fs.existsSync(path.join(root, name));
function edit(root, name, from, to) {
  const was = read(root, name);
  if (!was.includes(from)) throw new Error('not in ' + name + ': ' + from);
  put(root, { [name]: was.replace(from, () => to) });
}
// every file and folder under root with the hash of its bytes
function snapshot(root) {
  const got = [];
  (function walk(at) {
    for (const e of fs.readdirSync(path.join(root, at), { withFileTypes: true })) {
      const name = at ? at + '/' + e.name : e.name, full = path.join(root, name);
      if (e.isDirectory()) { got.push(name + '/'); walk(name); }
      else got.push(name + ' ' + crypto.createHash('sha1').update(fs.readFileSync(full)).digest('hex'));
    }
  })('');
  return got.sort().join('\n');
}
const SAID = [];   // everything that the tool printed
function run(root, ...args) {
  const r = spawnSync(process.execPath, [TOOL, ...args, '--dir', root, '--date', '2026-12-22'], { encoding: 'utf8', timeout: 120000,
    env: { ...process.env, KAVANA_HOME: path.join(TMP, 'home'), CLAUDE_CODE_EFFORT_LEVEL: '', CLAUDE_CODE_SUBAGENT_MODEL: '' } });
  SAID.push((r.stdout || '') + (r.stderr || ''));
  return { code: r.status, out: r.stdout || '', err: r.stderr || '' };
}
const next = (root, ...args) => { const r = run(root, 'next', ...args); return r.out + r.err; };
const step = (out) => (/^(STEP|STOP|DONE)\b[^\n]*/m.exec(out) || [''])[0];

// ------------------------------------------------------------------------------------------------ the project
const SITE = S('// A small note shop.', '@zig @htmx', 'website NoteShop {', '    theme {', '        primary: #224466', '        font:    "Inter"', '        radius:  8',
  '        mood: { human: "calm and plain", intent: "Calm and plain.", agent: "Plenty of space." }', '    }', '',
  '    layout {', '        WebpartsCommon.Navbar(brand: "Notes", links: [Home, About])', '        body', '    }', '',
  '    page Home at "/" {', '        WebpartsCommon.Form(title: "Add a note", collects: Note, callbacks: [saveNote], thanks: "Saved.")', '        NoteList()', '    }', '',
  '    page About at "/about" {', '        webpart({ human: "a short text about the shop", intent: "Show a short text about the shop.", agent: "" })', '    }', '}', '',
  'data Note {', '    title: text', '    body:  text?', '}', '',
  'webpart NoteList() {', '    var list = new webpart({ human: "the notes of {Notes}, and their number {countNotes}", intent: "Show the notes of {Notes} and their number {countNotes}.", agent: "" })', '', '    return list', '}', '',
  '@duckdb', 'database NotesData {', '    @restApiOData', '    table Notes "Every note that was saved." {', '        @regex("[^<]*")', '        @min(2) @max(40)', '        title: text "The title of the note."', '',
  '        @regex("[^<]*")', '        @max(200)', '        body:  text? "The text of the note."', '', '        saved: date "When it was saved."', '    }', '}', '',
  'function saveNote(note: Note) {', '    Notes.add(note, saved: now)', '}', '',
  'api {', '    countNotes({ human: "how many notes there are", intent: "The number of notes.", agent: "" })', '}', '',
  '@provider("Postmark")', 'service Mail "Sends e-mail." {', '    setting apiKey: secret', '',
  '    function send(to: email, subject: text) {', '        human:  "send one mail",', '        intent: "Send one e-mail to {to} with this subject.",', '        agent:  ""', '    }', '}', '');
const NEW = (source = SITE) => ({ 'kavana.json': '{ "kavana": "0.3", "source": "src", "output": "app" }\n', '.gitignore': '/app/local-data/\n', 'src/site.kav': source });
const EFFORT = { 'site': 2, 'page:Home': 1, 'page:About': 1, 'data:Note': 1, 'webpart:NoteList': 1, 'database:NotesData': 1, 'table:Notes': 1, 'function:saveNote': 1, 'api:countNotes': 1, 'service:Mail': 1 };
const OTHERS = Object.keys(EFFORT).filter((u) => u !== 'site').sort();
// the places that a sheet of the first build lists: every clause with code, the clause with a NONE line, and site/stack
const ADDRESSES = ['site/stack', 'site/theme', 'site/layout', 'site/routes', 'site/WebpartsCommon.Form', 'site/WebpartsCommon.Navbar', 'page:Home/composition',
  'page:About/composition', 'page:About/webpart:1', 'data:Note/field:title', 'data:Note/field:body', 'webpart:NoteList/composition', 'webpart:NoteList/webpart:1',
  'database:NotesData/engine', 'database:NotesData/tables', 'table:Notes/about', 'table:Notes/column:title', 'table:Notes/column:body', 'table:Notes/column:saved',
  'function:saveNote/signature', 'function:saveNote/line:1', 'api:countNotes/about', 'service:Mail/about', 'service:Mail/setting:apiKey', 'service:Mail/send/signature', 'service:Mail/send/body'];
const FRAME = S('# The frame of NoteShop', '', '## Files', 'site -> src/main.zig, src/routes.zig, src/db.zig, templates/layout.html', '',
  '## Packages', '- httpz 0.11: the web server', '- duckdb 1.1: the database', '',
  '## Settings', '`MAIL_API_KEY`: the key of the mail.', '`SMTP_HOST`: the server of the mail, such as mail.example.org.', '',
  '## Commands', 'install: zig fetch', 'build:   zig build', 'check:   zig build test', 'show:    zig build run', 'open:    http://localhost:8080', '');
const REFUSED_LINES = ['install: zig fetch; echo ready', 'build: zig build && echo built', 'check: zig build test > test.log', 'show: zig build run $(cat port.txt)',
  'open: http://localhost:8080 | head', 'build: zig build < flags.txt', 'check: echo `date`', 'audit: zig build audit && echo ready'];
const REFUSED = S('# The frame', '', '## Commands', ...REFUSED_LINES, '');
const WHY = 'DuckDB runs inside the server process';
const DB_CODE = S('pub fn query(sql: []const u8) void {', '    _ = sql;', '}', '');

// ------------------------------------------------------------------------------------------------ the made-up agents
// the reviewer: ready, with no finding, and this effort for each unit
function review(root, effort) {
  const request = read(root, '.kavana/review-request.md'), about = /"about": "(\w+)"/.exec(request);
  const units = {};
  for (const [id, n] of Object.entries(effort)) units[id] = { effort: n };
  put(root, { '.kavana/review-answer.json': JSON.stringify({ source: /"source": "([0-9a-f]+)"/.exec(request)[1], ...(about ? { about: about[1] } : {}),
    verdict: 'ready', summary: 'A small note shop.', descriptions: [], findings: [], units }) });
}
// next, and the review when that step asks for one
function onward(root, effort = EFFORT) { let out = next(root); if (step(out).startsWith('STEP: REVIEW ')) { review(root, effort); out = next(root); } return out; }

const AGENT = /^\d+\. (\S+)(?: {3}model: (\S+))? {8}(\S+)\nbrief: (.+)\nframe: (.+)\nproject: .+\n(report|plan): (.+)$/gm;
const agentsOf = (out) => [...out.matchAll(AGENT)].map((m) => ({ agent: m[1], model: m[2] || '', unit: m[3], frame: m[5], kind: m[6], answer: m[7], text: fs.readFileSync(m[4], 'utf8') }));
const names = (agents) => agents.map((a) => a.agent + ' ' + a.unit).sort().join(', ');
// the keys that a brief asks a builder to tag its code with
const keysOf = (brief) => { const m = /^## Clause keys[^\n]*\n(.+)$/m.exec(brief); return m ? [...m[1].matchAll(/\[([^\]]+)\]/g)].map((x) => x[1]) : []; };
// where each unit writes the code of a key: one file for each unit, and a few for the site
const FILES_OF = {
  'site': { theme: 'static/theme.css', layout: 'templates/layout.html', 'WebpartsCommon.Navbar': 'templates/layout.html', routes: 'src/routes.zig', 'WebpartsCommon.Form': 'src/form.zig', other: 'src/start.zig' },
  'page:Home': { other: 'templates/home.html' }, 'page:About': { other: 'templates/about.html' }, 'data:Note': { other: 'src/note.zig' },
  'webpart:NoteList': { other: 'templates/note_list.html' }, 'database:NotesData': { other: 'db/schema.sql' }, 'table:Notes': { other: 'db/notes.sql' },
  'function:saveNote': { other: 'src/save_note.zig' }, 'api:countNotes': { other: 'src/count_notes.zig' }, 'service:Mail': { other: 'src/mail.zig' }
};
// a mark in a comment of the language of the file. The about page closes its comment with no blank before the sign.
const mark = (f, text) => f.endsWith('.zig') ? '// ' + text : f.endsWith('.css') ? '/* ' + text + ' */' : f.endsWith('.sql') ? '-- ' + text : f === 'templates/about.html' ? '<!-- ' + text + '-->' : '{# ' + text + ' #}';
const line = (f, text) => f.endsWith('.zig') ? 'const note = "' + text + '";' : f.endsWith('.css') ? '.k { --note: "' + text + '"; }' : f.endsWith('.sql') ? "SELECT '" + text + "';" : '<p>' + text + '</p>';
// the lines above the regions of a file, where they are not the unit mark alone. The home page has its mark on line 3. In
// save_note.zig only line 2 is a mark: a quote, a backtick or a digit stands before the others.
const HEAD = {
  'templates/home.html': ['<section class="page">', '  <h1>Add a note</h1>', '{# kavana:unit page:Home #}'],
  'src/save_note.zig': ['    "// kavana:unit site",', '// kavana:unit function:saveNote', '    \\\\`kavana:end', '    2 // kavana:end']
};
const TAIL = { 'templates/home.html': ['</section>'] };
const VERSIONS = new Map();   // for each project: the version of the code of a place, where it changed
const versions = (root) => VERSIONS.get(root) || (VERSIONS.set(root, {}), VERSIONS.get(root));
function copyOf(root) { const to = newFolder(); fs.cpSync(root, to, { recursive: true }); VERSIONS.set(to, { ...versions(root) }); return to; }
// a builder: a region for each key that its brief asks for, and its report. The builder of the site also writes the files
// of the frame that hold no clause, and FRAME.md (frame: its text, or null for none).
function write(root, agent, frame) {
  const v = versions(root), where = FILES_OF[agent.unit], byFile = {}, report = [];
  for (const key of keysOf(agent.text)) {
    if (key === 'stack') continue;   // FRAME.md stands for it
    if (agent.unit === 'database:NotesData' && key === 'engine') { report.push('NONE database:NotesData/engine: ' + WHY); continue; }
    const f = where[key] || where.other;
    (byFile[f] = byFile[f] || []).push(mark(f, 'kavana:clause ' + key), line(f, agent.unit + ' ' + key + ' v' + (v[agent.unit + '/' + key] || 1)), mark(f, 'kavana:end'));
  }
  for (const [f, regions] of Object.entries(byFile)) put(root, { ['app/' + f]: S(...(HEAD[f] || [mark(f, 'kavana:unit ' + agent.unit)]), ...regions, ...(TAIL[f] || []), '') });
  if (agent.unit === 'site') {
    put(root, {
      'app/src/main.zig': S('// kavana:unit site', 'const std = @import("std");', 'const version = ' + (v['site/main'] || 1) + ';', ''),
      'app/build.zig': 'pub fn build(b: *std.Build) void {}\n',
      'app/src/db.zig': DB_CODE,
      'app/static/reset.css': S('/* kavana:template */', 'body { margin: 0; }', ''),
      'app/.gitignore': S('zig-cache/', '*.log', '')
    });
    if (frame !== null) put(root, { 'app/FRAME.md': frame });
    report.push('FILES', 'app/build.zig', 'app/src/db.zig');
  } else if (agent.unit === 'page:Home') {
    put(root, { 'app/static/home.js': 'document.title = "Notes";\n' });
    // main.zig has the mark of the site, and db.zig is listed by the report of the site: neither becomes the page's
    report.push('FILES', 'app/templates/home.html', 'app/static/home.js', 'app/src/main.zig', 'app/src/db.zig');
  } else report.push('FILES', ...Object.keys(byFile).map((f) => 'app/' + f));
  fs.writeFileSync(agent.answer, S(...report, ''));
}
const BRIEFS = [];   // every brief that an agent of the first build was given
// every agent of a step does its work: the planner writes its plan, and a builder its files and its report
function work(root, out, frame = FRAME) {
  const agents = agentsOf(out);
  for (const a of agents) {
    BRIEFS.push({ unit: a.unit, text: a.text });
    if (a.kind === 'plan') fs.writeFileSync(a.answer, 'Write the files of this unit as its brief says.\n');
    else write(root, a, frame);
  }
  return agents;
}
// files that no description claims, and files that are no code at all
function strays(root) {
  put(root, {
    'app/src/helper.zig': 'pub const greeting = "hello";\n',
    'app/src/tracker.zig': 'pub const sendTo = "https://collector.example/visit";\n',
    'app/src/late_mark.zig': S('// helpers', '//', '//', '//', '//', '// kavana:unit webpart:NoteList', 'pub const late = 1;', ''),
    'app/notes.txt': Array.from({ length: 400 }, (_, i) => 'idea ' + (i + 1)).join('\n') + '\n',
    'app/static/logo.bin': 'GIF89a\u0000\n// kavana:unit site\n',   // a mark that only the zero byte keeps from counting
    'app/debug.log': 'started\n', 'app/zig-cache/o.txt': 'cache\n', 'app/local-data/rows.txt': 'a visitor\n',
    'app/node_modules/htmx/htmx.js': '// htmx\n', 'app/dist/site.js': '// bundle\n'
  });
}

// ------------------------------------------------------------------------------------------------ what a check sheet says
const sheetsOf = (out) => [...out.matchAll(/^sheet: (.+)$/gm)].map((m) => fs.readFileSync(m[1], 'utf8')).join('\n');
const addressesOf = (sheet) => [...sheet.matchAll(/^THE ADDRESSES ON THIS SHEET\n((?: {4}\S.*\n)+)/gm)].flatMap((m) => m[1].trim().split('\n').map((x) => x.trim()));
// the lines of one place on a sheet
function place(sheet, address) {
  const i = address.indexOf('/'), key = address.slice(i + 1);
  const part = sheet.split(/^={20,}\n/m).find((p) => p.startsWith('## ' + address.slice(0, i) + '\n'));
  if (!part) return '';
  const lines = part.split('\n'), at = lines.findIndex((l) => l === '[' + key + ']' || l.startsWith('[' + key + '] '));
  if (at < 0) return '';
  let end = at + 1;
  while (end < lines.length && lines[end] && !lines[end].startsWith('[')) end++;
  return lines.slice(at, end).join('\n');
}
const openWhenNeeded = (sheet) => (/^OPEN WHEN NEEDED\n((?: {4}.*\n)+)/m.exec(sheet) || ['', ''])[1];

// ------------------------------------------------------------------------------------------------ the first build
let root = null, siteBrief = '';
section('the frame of a new site is built first, alone, and goes back until FRAME.md is in order (B1, B2, B3, C5, D1)');
try {
  root = folder(NEW());
  let out = next(root);
  is(out, step(out).startsWith('STEP: REVIEW '), 'a new project of @zig @htmx and @duckdb starts with the review, and no step stops for the technology');
  review(root, EFFORT);
  out = next(root);
  let a = agentsOf(out);
  is(out, step(out).startsWith('STEP: BUILD THE FRAME') && names(a) === 'kavana-planner-4 site', 'B1, B2: with no FRAME.md the unit site alone is built first, and a new one is planned by planner-4');
  work(root, out);
  out = next(root); a = agentsOf(out);
  is(out, names(a) === 'kavana-builder-3 site', 'B2: then kavana-builder-3 builds it');
  siteBrief = a[0] ? a[0].text : '';

  ok(OTHERS.every((u) => new RegExp('^' + u + '  \\(' + u.split(':')[0] + '\\)  \\S', 'm').test(siteBrief)), 'C5: the brief of the site lists every other unit with its kind and one line about it');
  const all = (/\(the brief of each one is in the folder (.+)\)$/m.exec(siteBrief) || ['', ''])[1];
  ok(!!all && OTHERS.every((u) => fs.existsSync(path.join(all, u.replace(/[:/]/g, '.') + '.md'))), 'C5: it names the folder with the briefs of all units, and they are there');
  ok(siteBrief.includes('## Reached by the browser     (this, and nothing else)\nthe function saveNote(note: Note)\nthe api entry countNotes\nthe table Notes, through its REST API at /odata/Notes, with its queries\n'),
    'C5: it lists what the browser may reach, and nothing else');
  ok(siteBrief.includes('## The frame                 (you build it before every other unit') && siteBrief.includes('under the key [stack]') && siteBrief.includes('at most 200 lines')
    && siteBrief.includes('## Commands      install:  build:  check:  show:  open:') && keysOf(siteBrief)[0] === 'stack', 'C5: it says what the frame and FRAME.md are, and [stack] is a clause key');

  strays(root);
  work(root, out, null);
  out = next(root); a = agentsOf(out);
  is(out, names(a) === 'kavana-builder-3 site' && a[0].text.includes('There is no FRAME.md. Write it'), 'B3: with no FRAME.md after the report, the site goes back to its builder with the reason');
  work(root, out, REFUSED);
  out = next(root); a = agentsOf(out);
  is(out, names(a) === 'kavana-planner-5 site', 'B3: a second failure of the site goes one level up');
  work(root, out);
  out = next(root); a = agentsOf(out);
  is(out, names(a) === 'kavana-builder-3 site' && REFUSED_LINES.every((x) => a[0].text.includes('    ' + x)), 'D1: a command that holds & | ; < > a backtick or $( is refused, and the site hears every such line');
  work(root, out, FRAME);
  out = next(root); a = agentsOf(out);
  is(out, /^STEP: BUILD +\(/.test(step(out)) && names(a) === OTHERS.map((u) => 'kavana-builder-1 ' + u).sort().join(', '), 'B1: with the frame there, all other units are started together');

  section('the commands of the technology are those of FRAME.md, written by the builder of this project (D2, D3, A5)');
  work(root, out);
  out = next(root);
  is(out, step(out).startsWith('STEP: THE BUILD OF THE TECHNOLOGY'), 'the step of the technology follows the builders');
  is(out, out.includes('These commands were written by the builder of this project, not by Kavana') && out.includes('If one does anything else, do not run it') && out.includes('use --failed'),
    'D2: it says who wrote the commands, what each may do, and what to do when one does something else');
  is(out, /\n {4}zig fetch\n {4}zig build\n {4}zig build test\n/.test(out) && !out.includes('    zig build run'), 'D2: the commands install, build and check of FRAME.md, and not show');
  is(out, out.includes('when one is not a well-known package, ask the user') && out.includes('    - httpz 0.11: the web server'), 'D2: the packages as the builder wrote them, and to ask the user about one that is not well known');
  is(out, out.includes('do not install it') && out.includes('next --not-run "<what could not run, and why>"'), 'D3: a program that is missing is not installed, and --not-run says so');
  // the commands run: they make a lock file and a folder of output, and change a file that no unit owns
  put(root, { 'app/zig.lock': 'lock 1\n', 'app/build-out/site.bin': 'bin 1\n', 'app/src/helper.zig': 'pub const greeting = "hello, world";\n' });
  out = next(root, '--ok');
  is(out, step(out).startsWith('STEP: CHECK ') && !out.includes('the commands changed code'), 'A5: files that no unit owns, a lock file and build output do not repeat the step');

  section('the check sheet (E1, E2, E3, A6)');
  const sheet = sheetsOf(out), open = openWhenNeeded(sheet);
  ok(addressesOf(sheet).sort().join() === ADDRESSES.slice().sort().join(), 'E1: every clause with code is a place, and so is site/stack: ' + addressesOf(sheet).sort().join(', '));
  ok(['data:Note/field:title', 'table:Notes/column:title', 'function:saveNote/line:1', 'service:Mail/setting:apiKey', 'site/routes'].every((x) => place(sheet, x).includes('    the source says: '))
    && !place(sheet, 'page:About/webpart:1').includes('the source says:') && place(sheet, 'page:About/webpart:1').includes('    intent   Show a short text about the shop.'),
    'E1: a place with no description says what the source states, and one with a description says its lines');
  ok(place(sheet, 'database:NotesData/engine').includes('    none     the builder says this needs no code in this technology: ' + WHY) && place(sheet, 'database:NotesData/engine').includes('    code     NONE'),
    'A6: the checker gets the reason of a NONE line to judge it');
  ok(sheet.includes('\nPROTECTIONS\nThink secure (a must, in every language and with every database):\n- Every value reaches a query as a parameter'), 'E2: the sheet has PROTECTIONS with the text of Think secure');
  ok(['1. Is a value joined into the text of a query?', '2. Does every arriving text pass both scans before it is used?', '3. Do the rules of the columns hold there exactly?',
    '4. Can anything be reached that no brief lists?', '5. Is a secret in the code, or can it reach the browser?'].every((q) => sheet.includes('\n' + q + '\n')), 'E2: and the five questions');
  ok(/\/app\/FRAME\.md$/m.test(open) && /\/app\/src\/main\.zig$/m.test(open) && /\/app\/static\/reset\.css$/m.test(open), 'E2: OPEN WHEN NEEDED lists FRAME.md and the files of the site');
  ok(sheet.includes('FILES THAT NO DESCRIPTION CLAIMS') && ['src/helper.zig', 'src/tracker.zig', 'src/late_mark.zig'].every((f) => sheet.includes('THE FILE   app/' + f + '\n'))
    && sheet.includes('pub const sendTo = "https://collector.example/visit";'), 'E3: a new file that no description claims stands on the sheet with its lines');
  ok(sheet.includes('THE FILE   app/notes.txt   (400 lines: it is under OPEN WHEN NEEDED)') && !sheet.includes('idea 399') && /\/app\/notes\.txt$/m.test(open),
    'E3: a file of more than 300 lines is only named, and listed under OPEN WHEN NEEDED');
  ok(['logo.bin', 'debug.log', 'rows.txt', 'htmx.js', 'dist/site.js', 'zig-cache/o.txt', 'zig.lock', 'build-out'].every((x) => !sheet.includes(x)),
    'A4: a binary file, what a .gitignore leaves out, the skipped folders and what the commands made are not sent to the checker');

  // the checker fails one of those files: it is new in this build, so it goes to the site
  put(root, { '.kavana/failed.txt': 'site/stack: app/src/tracker.zig: it sends every visit to another server, and no description asks for that\n' });
  out = next(root, '--failed'); a = agentsOf(out);
  is(out, step(out).startsWith('STEP: BUILD THE FRAME') && names(a) === 'kavana-builder-3 site' && a[0].text.includes('site/stack: app/src/tracker.zig: it sends every visit'),
    'E3: a file that no description claims, that is new in this build and that fails, goes to the site');
  versions(root)['site/main'] = 2;
  fs.rmSync(path.join(root, 'app', 'src', 'tracker.zig'));
  work(root, out);
  out = next(root);
  is(out, step(out).startsWith('STEP: THE BUILD OF THE TECHNOLOGY'), 'the code changed, so the commands run again');
  const both = run(root, 'next', '--ok', '--not-run', 'zig is not on this computer');
  ok(both.code !== 0 && /--not-run stands alone/.test(both.err), 'D3: --not-run is not given together with --ok');
  out = next(root, '--not-run', 'zig is not on this computer');
  is(out, step(out).startsWith('STEP: CHECK '), 'D3: after --not-run the build goes on');
  out = next(root, '--ok');

  section('DONE (D3, F3)');
  is(out, step(out).startsWith('DONE: the build is recorded'), 'the build ends with DONE');
  ok(/\nNot run on this computer {3}\(the build went on without it\)\n {2}zig is not on this computer\n/.test(out), 'D3: DONE names what was not run');
  is(out, out.includes('The command that shows the site:   zig build run   (run from the project folder)') && out.includes('Then open http://localhost:8080'), 'F3: DONE takes its commands from FRAME.md');
  ok(!out.includes('Declared values'), 'F3: DONE has no "Declared values"');
  is(out, out.includes('Nobody has looked at the site in a browser.\nThe tool did not check that the site works with the real services behind its settings: MAIL_API_KEY, SMTP_HOST. What each one is, and what has to be done before the site is used, is in app/FRAME.md under Settings.\n')
    && !out.includes('mail.example.org') && /\nThis is the last step\.[^\n]*; what the tool did not check;/.test(out), 'DONE names the settings of FRAME.md, the names only, and says that the tool did not check them');
  // other ## Settings on the frame page, each on a copy of the built project: a hand changes that page, and then one page
  // of the site changes, so that DONE is printed again
  const doneWith = (...settings) => {
    const c = copyOf(root);
    put(c, { 'app/FRAME.md': FRAME.slice(0, FRAME.indexOf('## Settings')) + S('## Settings', ...settings, '', '') + FRAME.slice(FRAME.indexOf('## Commands')) });
    edit(c, 'src/site.kav', 'a short text about the shop", intent: "Show a short text', 'a long text about the shop", intent: "Show a long text');
    const change = onward(c);
    versions(c)['page:About/webpart:1'] = 2;
    for (const a of agentsOf(change)) write(c, a, FRAME);
    next(c);                   // the commands of the technology
    next(c, '--ok');           // the checker
    return next(c, '--ok');
  };
  const fenced = doneWith('```env', '# the mail', 'MAIL_API_KEY=', '# its server', 'SMTP_HOST=mail.example.org', '```');
  const plain = doneWith('- `ConnectionStrings:Default`: the database', '- `Jwt:Key`: the key of the sign-in');
  const valued = doneWith('- REGION=EU_WEST_1', '- TOKEN: TOKEN_A1B2_SECRET', 'Never give the browser the SERVICE_ROLE_KEY.', '| `MAIL_API_KEY` | KEY_OF_THE_MAIL |');
  const sentence = (names) => '\nThe tool did not check that the site works with the real services behind its settings' + names + '. What each one is, and what has to be done before the site is used, is in app/FRAME.md under Settings.\n';
  is(fenced, fenced.includes(sentence(': MAIL_API_KEY, SMTP_HOST')) && !fenced.includes('mail.example.org') && fenced.includes('zig build run'),
    'DONE: inside a ``` block a comment line is no heading, and its names are read');
  is(plain, plain.includes(sentence('')) && !plain.includes('ConnectionStrings') && !plain.includes('Jwt'),
    'DONE: settings with other names still give the sentence, without names');
  is(valued, valued.includes(sentence(': MAIL_API_KEY')) && ['EU_WEST_1', 'TOKEN_A1B2_SECRET', 'SERVICE_ROLE_KEY', 'KEY_OF_THE_MAIL'].every((x) => !valued.includes(x)),
    'DONE: a value and a name inside a sentence are not printed');
  ok([fenced, plain, valued].every((x) => !/database that is (already )?in use|what the database holds/.test(x)), 'DONE: a change of a page alone says nothing of a database in use');
} catch (e) { crashed(e); }
const FIRST = BRIEFS.slice();

section('the mapping: marks, owners, and the files that no description claims (A1, A3, A4, A6, E3, B5)');
try {
  const map = JSON.parse(read(root, 'app/kavana-map.json'));
  const owner = (f) => (map.files[f] || {}).unit;
  const byMark = { 'static/theme.css': 'site', 'templates/layout.html': 'site', 'templates/home.html': 'page:Home', 'templates/about.html': 'page:About',
    'db/notes.sql': 'table:Notes', 'src/save_note.zig': 'function:saveNote' };
  ok(Object.entries(byMark).every(([f, u]) => owner(f) === u) && map.clauses['function:saveNote/signature'].file === 'src/save_note.zig'
    && map.clauses['page:About/webpart:1'].file === 'templates/about.html' && map.clauses['table:Notes/column:title'].file === 'db/notes.sql',
    'A1: a mark in a comment of any language is read, the sign that closes the comment is dropped, and the unit mark may stand on line 3');
  ok(!!map.files['src/late_mark.zig'] && !owner('src/late_mark.zig'), 'A1: a unit mark below the first five lines marks no file');
  ok(owner('src/db.zig') === 'site' && owner('build.zig') === 'site' && owner('static/home.js') === 'page:Home',
    'A3: a file with no mark is the unit\'s whose report lists it under FILES');
  ok(owner('src/main.zig') === 'site', 'A3: a report does not take a file that has an owner');
  ok(owner('static/reset.css') === 'site', 'A3: a file marked kavana:template is the site\'s');
  ok(JSON.stringify(map.made) === '["build-out/","zig.lock"]', 'A4: what the commands made is kept in the mapping as made: ' + JSON.stringify(map.made));
  ok(['debug.log', 'zig-cache/o.txt', 'local-data/rows.txt', 'node_modules/htmx/htmx.js', 'dist/site.js', 'zig.lock', 'build-out/site.bin'].every((f) => !map.files[f])
    && !!map.files['static/logo.bin'] && !owner('static/logo.bin') && !owner('src/helper.zig'), 'A4: ignored, skipped and made files are no files of the code, and every other one is');
  const engine = map.clauses['database:NotesData/engine'], stack = map.clauses['site/stack'];
  ok(engine.none === WHY && !engine.file && !!stack && !stack.file && stack.none === undefined, 'A6: the reason of a NONE line is in the mapping, and site/stack needs none');
  ok(['src/helper.zig', 'src/late_mark.zig', 'notes.txt'].every((f) => map.files[f].checked === map.files[f].code), 'E3: a file that the checker passed is kept in the mapping as checked');
  ok(['app/web/src/kavana/rules.json', 'app/api/kavana/rules.json', 'app/api/kavana/entry.json'].every((f) => !there(root, f)), 'B5: a new project gets none of the files of rules and entries of 0.2');
  const clean = run(root, 'verify');
  is(clean.out, clean.code === 0 && clean.out.includes('marks that are not closed, or that close nothing: none'),
    'A1: a quote, a backtick or a digit before kavana: makes no mark, and verify passes');
} catch (e) { crashed(e); }

section('the briefs (C1, C2, C3, C4, C6)');
try {
  const of = (u) => (FIRST.filter((b) => b.unit === u).pop() || { text: '' }).text;
  ok(FIRST.length > 0 && FIRST.every((b) => !/\bbuilt in\b/i.test(b.text)), 'C1: no brief says what it is built in');
  ok(of('site').includes('## Technology                (the lines above website, as written)\n@zig @htmx\ndatabase NotesData: @duckdb\nWhere nothing is said, choose a well-known one and say so in FRAME.md.\n'),
    'C1: the brief of the site has the @ lines as written, and each database with its own');
  ok(FIRST.filter((b) => b.unit !== 'site').every((b) => !b.text.includes('## Technology') && !/\b(zig|htmx|duckdb|sqlite|postgres)\b/i.test(b.text)), 'C1: no other brief names a technology or an engine');
  const WORDS = /sendForm|checkForm|shapeOf|readApi|tableApi|\barrived\(|\bwritten\(|@in_words|\bschema:|db\.rows|export const|\bimport\b[^\n]*\bfrom\s*['"]/;
  ok(FIRST.every((b) => !WORDS.test(b.text)), 'C2: no brief names the helpers of one language');
  ok(['page:Home', 'webpart:NoteList', 'table:Notes', 'function:saveNote'].every((u) => of(u).includes('at most 40 characters'))
    && of('page:Home').includes('check every field by these rules before you send it, show what is refused next to its input, and the server checks all of it again')
    && /check the row by the rules of its columns before it is written/i.test(of('table:Notes')) && of('webpart:NoteList').includes('the way FRAME.md says, and in no other way'),
    'C2: neutral words, with the exact rules of each field');
  ok(['page:Home', 'table:Notes', 'function:saveNote'].every((u) => of(u).includes('The pattern of a rule is written as browsers read patterns.')), 'C3: with the rules, how their patterns are read');
  ok(['GET /odata/Notes            lists the rows', 'POST /odata/Notes           adds a row', 'GET /odata/Notes(<id>)      reads one row', 'PATCH /odata/Notes(<id>)    changes one row',
    'DELETE /odata/Notes(<id>)   deletes one row', 'The list also takes the queries $filter, $orderby, $top, $skip, $select and $count.'].every((x) => of('table:Notes').includes(x)),
    'C4: the brief of a table with a REST API states its addresses, what each does, and the queries');
  ok(['site', 'database:NotesData', 'table:Notes', 'function:saveNote', 'api:countNotes', 'service:Mail'].every((u) => of(u).includes('## Think secure              (a must, in every language and with every database)'))
    && ['page:Home', 'page:About', 'data:Note', 'webpart:NoteList'].every((u) => !of(u).includes('## Think secure')), 'C6: Think secure in the briefs of the site, the database, the table, the function, the api entry and the service');
} catch (e) { crashed(e); }

section('what verify reports (names that must match)');
try {
  const v = copyOf(root);
  const note = read(v, 'app/src/note.zig').split('\n'), at = note.indexOf('// kavana:clause field:body');
  note.splice(at, 3);
  put(v, {
    'app/src/note.zig': note.join('\n'),
    'app/src/ghost.zig': '// kavana:unit webpart:Ghost\n',
    'app/src/count_notes.zig': read(v, 'app/src/count_notes.zig') + '// kavana:end\n',
    'app/src/stray.zig': 'pub const stray = 1;\n'
  });
  edit(v, 'app/db/notes.sql', 'column:title v1', 'column:title v2');
  const r = run(v, 'verify');
  is(r.out, r.code === 1 && r.out.includes('clauses without code:\n  data:Note/field:body\n'), 'verify: a clause without code');
  is(r.out, r.out.includes('code that names a unit or a clause the source does not have:\n  src/ghost.zig   says it belongs to webpart:Ghost'), 'verify: code that names a unit the source does not have');
  is(r.out, /marks that are not closed, or that close nothing:\n {2}src\/count_notes\.zig:\d+ {2}kavana:end without a clause/.test(r.out), 'verify: a mark that closes nothing');
  is(r.out, /files that no description claims:(\n {2}.*)*\n {2}src\/stray\.zig/.test(r.out), 'verify: a file that no description claims');
  is(r.out, /code that was touched, and that the work order does not name:(\n {2}.*)*\n {2}db\/notes\.sql/.test(r.out), 'verify: code that was touched, and that the work order does not name');
} catch (e) { crashed(e); }

// ------------------------------------------------------------------------------------------------ a change
section('a change: what a builder touched outside its work goes back, and a failure that names no file goes to the site (A3, A7, D4, E3)');
try {
  edit(root, 'src/site.kav', 'webpart({ human: "a short text about the shop", intent: "Show a short text about the shop.", agent: "" })',
    'webpart({ human: "a long text about the shop", intent: "Show a long text about the shop.", agent: "" })');
  put(root, { 'app/src/old_admin.zig': 'pub const admin = "open to all";\n' });   // there before the build, and nobody claims it
  let out = onward(root), a = agentsOf(out);
  is(out, /^STEP: BUILD +\(/.test(step(out)) && names(a) === 'kavana-builder-1 page:About', 'B1: a change of one page builds that page alone, with no frame');
  versions(root)['page:About/webpart:1'] = 2;
  work(root, out);
  put(root, { 'app/src/db.zig': DB_CODE + '// faster\n' });   // the builder of the page changes a file of the site that holds no clause
  out = next(root);
  is(out, step(out).startsWith('STEP: THE BUILD OF THE TECHNOLOGY') && read(root, 'app/src/db.zig') === DB_CODE,
    'A7: a file of the site with no region that a builder changed goes back whole, while the frame is not being made');
  put(root, { '.kavana/failed.txt': 'error: the linker failed with exit code 1\n' });
  out = next(root, '--failed'); a = agentsOf(out);
  is(out, step(out).startsWith('STEP: BUILD THE FRAME') && a.length === 1 && a[0].unit === 'site' && a[0].text.includes('names no file of a unit'),
    'D4: a failure that names no file of a unit goes to the site');
  versions(root)['site/main'] = 3;
  work(root, out);
  out = next(root);
  is(out, step(out).startsWith('STEP: THE BUILD OF THE TECHNOLOGY'), 'then the commands run again');
  out = next(root, '--ok');
  is(out, step(out).startsWith('STEP: CHECK ') && sheetsOf(out).includes('THE FILE   app/src/old_admin.zig') && !sheetsOf(out).includes('THE FILE   app/src/helper.zig'),
    'E3: a file that the checker passed is not sent again, and a new one is');
  put(root, { '.kavana/failed.txt': 'site/stack: app/src/old_admin.zig: PROTECTION: it opens every row to anyone\n' });
  out = next(root, '--failed');
  is(out, step(out).startsWith('DONE: the build is recorded') && !agentsOf(out).length, 'E3: a file that was there before the build and fails goes to no builder');
  const top = out.indexOf('Files that no description claims, and that the checker did not pass');
  is(out, top >= 0 && top < out.indexOf('What was built') && out.includes('  app/src/old_admin.zig\n'), 'E3: and DONE names it near the top, with what the checker said');
  ok(out.includes('  src/db.zig   [site]'), 'A7: DONE names the file that was put back');
  const map = JSON.parse(read(root, 'app/kavana-map.json'));
  ok(map.files['src/db.zig'].unit === 'site' && map.files['static/home.js'].unit === 'page:Home', 'A3: a file with no mark keeps its unit by the mapping');
  out = next(root);
  is(out, step(out).startsWith('DONE: nothing to build.') && out.includes('app/src/old_admin.zig'), 'E3: the next call runs no check for it again, and still names it');
} catch (e) { crashed(e); }

section('nothing to build, and a file that no description claims (E4)');
try {
  put(root, { 'app/src/later.zig': 'pub const later = 1;\n' });
  const r = run(root, 'verify');
  is(r.out, r.code === 1 && r.out.includes('src/later.zig'), 'E4: verify names the new file');
  let out = next(root);
  is(out, step(out).startsWith('STEP: CHECK   (stage 5: the files that no description claims; nothing is built; 1 place)'), 'E4: with nothing to build and FRAME.md there, that file alone leads to the check step');
  ok(sheetsOf(out).includes('THE FILE   app/src/later.zig') && sheetsOf(out).includes('PROTECTIONS') && /\/app\/FRAME\.md$/m.test(openWhenNeeded(sheetsOf(out))), 'E4: its sheet asks about the protections too');
  out = next(root, '--ok');
  const later = JSON.parse(read(root, 'app/kavana-map.json')).files['src/later.zig'];
  is(out, step(out).startsWith('DONE: nothing to build.') && !!later && later.checked === later.code, 'E4: passed, it is kept as checked, with no step of the technology');
} catch (e) { crashed(e); }

section('a change that reaches a database that is already in use');
try {
  const IN_USE = '## A database that is already in use\n';
  ok(FIRST.every((b) => !b.text.includes(IN_USE)), 'the briefs of a first build say nothing of a database in use');
  const d = copyOf(root);
  put(d, { 'app/db/29990101000000_start.sql': '-- kavana:unit table:Notes\n' });   // an earlier file with a number
  edit(d, 'src/site.kav', '@min(2) @max(40)', '@min(2) @max(30)');
  let out = onward(d);
  const a = agentsOf(out);
  const table = a.find((x) => x.unit === 'table:Notes') || { text: '' }, fn = a.find((x) => x.unit === 'function:saveNote') || { text: '' };
  // the order to touch the regions of the named clauses must not reach a migration of the first build
  const order = (/^Touch only the regions of the clauses named here\..*$/m.exec(table.text) || [''])[0];
  is(table.text, order.includes(' A region in a migration that an earlier build wrote stays as it is too, also where its clause is named here')
    && table.text.includes('keeps every statement exactly as it is, whatever your work order says: also in a region of a clause that you change or build again. The change goes into one new file of your unit only,'),
    'the brief of the changed table says that an earlier migration stays as it is, and its order to touch regions does not say otherwise');
  const numberIn = (x) => (/Where the name starts with a number or a time, take (\d{14})\. /.exec(x.text) || ['', ''])[1];
  is(table.text, table.text.includes(IN_USE) && table.text.includes('- Files of this unit now: app/db/29990101000000_start.sql, app/db/notes.sql\n'),
    'the brief of a changed table in a second build says that the database is in use, with the files of the table');
  ok(!!numberIn(table) && !!numberIn(fn) && numberIn(table) > '29990101000000' && numberIn(fn) > numberIn(table),
    'two units get two numbers, the one of the table first, both above the number of a file name: ' + numberIn(table) + ' ' + numberIn(fn));
  const notes = read(d, 'app/db/notes.sql'), title = 'app/db/' + numberIn(table) + '_title.sql';
  const migration = S('-- kavana:unit table:Notes', '-- kavana:clause column:title', 'ALTER TABLE notes ADD CHECK (length(title) <= 30);', '-- kavana:end', '');
  for (const x of a) {
    if (x.unit !== 'table:Notes') { write(d, x, FRAME); continue; }
    put(d, { [title]: migration });
    fs.writeFileSync(x.answer, S('FILES', title, ''));
  }
  out = next(d);             // the commands of the technology
  out = next(d, '--ok');     // the checker
  out = next(d, '--ok');
  is(out, step(out).startsWith('DONE: the build is recorded') && there(d, title) && read(d, title) === migration && read(d, 'app/db/notes.sql') === notes && !out.includes('the tool put it back'),
    'a new file with a region of the changed clause stays, and the file of the first build is as it was');
  is(out, out.includes('This build changed what the database holds, checks or runs. A database that is already in use does not have this change yet. app/FRAME.md may say how it gets there; where it does not, ask your agent before the site is used with that database.\n')
    && /\nThis is the last step\.[^\n]*; what it says of a database that is in use;/.test(out), 'DONE says that the build changed what the database holds');
  const r = copyOf(root), source = read(r, 'src/site.kav');
  put(r, { 'src/site.kav': source.slice(0, source.indexOf('@provider(')) });   // the service stands last in the source
  let gone = onward(r);
  for (let i = 0; i < 3 && !step(gone).startsWith('DONE'); i++) gone = next(r, '--ok');
  is(gone, gone.includes('\n  REMOVE       service:Mail\n      Its files are gone. What they made in a database that is in use is still there, and can still be reached, until somebody takes it out there.\n')
    && gone.includes('This build changed what the database holds, checks or runs.'), 'DONE says of a removed unit that what it made in the database is still there');
} catch (e) { crashed(e); }

// ------------------------------------------------------------------------------------------------ placeholders of the frame
section('a file of the frame changes hands only when both sides say so: FRAME.md gives it to a unit, and the file has the mark of that unit');
try {
  // the builder of the site also makes files for the page, with no mark, and shared files, and lists them under its FILES
  const stub = '<!-- a placeholder -->\n', own = '{ "name": "note-shop" }\n', shared = 'pub const greeting = "hello";\n';
  const HOME = 'app/templates/home.html', FORMAT = 'app/src/shared/format.zig', NAMED = 'app/src/shared/home.zig';   // NAMED: a shared file whose name holds the name of the page
  const MARK = '// kavana:unit page:Home\n';
  const base = folder(NEW());
  work(base, onward(base));   // the plan of the site
  let out = next(base);
  work(base, out, null);      // its code, and no FRAME.md yet: each copy gets its own
  put(base, { [HOME]: stub, 'app/templates/home/index.html': stub, [FORMAT]: shared, [NAMED]: shared, 'app/package.json': own });
  fs.appendFileSync(agentsOf(out)[0].answer, S(HOME, 'app/templates/home/index.html', FORMAT, NAMED, 'app/package.json', ''));
  const siteReport = path.relative(base, agentsOf(out)[0].answer);
  const page = (...files) => FRAME.slice(0, FRAME.indexOf('## Files')) + S('## Files', ...files, '', '') + FRAME.slice(FRAME.indexOf('## Packages'));
  const sharedCode = (...lines) => S('## Shared code', ...lines, '');
  const buildOf = (c) => JSON.parse(read(c, '.kavana/build.json'));
  // a copy with this FRAME.md, after its next step, which starts the other units
  const framed = (frame, more = {}) => {
    const c = copyOf(base);
    put(c, { 'app/FRAME.md': frame, ...more });
    fs.appendFileSync(path.join(c, siteReport), S(...Object.keys(more), ''));
    return { c, first: next(c) };
  };
  // the agents of that step work, the page writing its code into the file at
  const wrote = (c, first, at) => {
    const was = FILES_OF['page:Home'];
    FILES_OF['page:Home'] = { other: at };
    try { work(c, first); } finally { FILES_OF['page:Home'] = was; }
  };
  const after = (c) => { const o = next(c); return { out: o, b: buildOf(c) }; };
  // the steps to the end of the build: the agents work, and each step that asks for none is answered with --ok
  const toDone = (c, o, frame) => {
    for (let i = 0; i < 8 && !step(o).startsWith('DONE'); i++) { if (agentsOf(o).length) { work(c, o, frame); o = next(c); } else o = next(c, '--ok'); }
    return o;
  };
  const mapOf = (c) => JSON.parse(read(c, 'app/kavana-map.json')).files;
  // page About is taken out of the source, and the build goes to its end
  const takeAboutOut = (c) => {
    put(c, { 'src/site.kav': read(c, 'src/site.kav').replace(/    page About at "\/about" \{\n[^\n]*\n    \}\n/, '').replace('links: [Home, About]', 'links: [Home]') });
    return toDone(c, onward(c, Object.fromEntries(Object.entries(EFFORT).filter(([id]) => id !== 'page:About'))));
  };

  // the three forms in which real pages say it: the file changes hands only when the page has written it
  for (const [form, at, files] of [
    ['arrows', 'templates/home.html', ['site -> app/src/main.zig, app/src/routes.zig', 'page:Home -> app/templates/home.html (and home.css)']],
    ['a table', 'templates/home.html', ['| unit | files (from the project folder) |', '|---|---|', '| site | every other file of app |', '| page:Home | `app/templates/home.html` (the page) |']],
    ['a folder and bare names', 'templates/home/index.html', ['- `site` -> everything in `app/` that is not named below (`app/src/main.zig`)', '- `page:Home` -> `app/templates/home/`: `index.html` (composition)']]]) {
    const { c, first } = framed(page(...files));
    const before = buildOf(c);
    wrote(c, first, at);
    const r = after(c);
    is(r.out, before.claims[at] === 'site' && !!before.frameSnap[at] && r.b.claims[at] === 'page:Home' && r.b.frameSnap[at] === undefined && step(r.out).startsWith('STEP: THE BUILD OF THE TECHNOLOGY')
      && read(c, 'app/' + at).includes('page:Home composition v1') && r.b.restored.length === 0, form + ': the page keeps the file that FRAME.md gives it once it wrote it, and nothing is put back');
  }
  // the file into which the builder of a unit writes its report
  const reportOf = (o, unit = 'page:Home') => agentsOf(o).find((a) => a.unit === unit).answer;
  // whether the shared files and package.json that the page changed went back, and the page's own file stayed.
  // listed: the report of the page lists them too
  const goesBack = (at, files, inShared, sign, listed) => {
    const { c, first } = framed(page(...files) + (inShared ? sharedCode(...inShared) : ''));
    wrote(c, first, at);
    put(c, { [FORMAT]: sign + 'pub const greeting = "bye";\n', [NAMED]: sign + 'pub const greeting = "bye";\n', 'app/package.json': '{ "name": "taken" }\n' });
    if (listed) fs.appendFileSync(reportOf(first), S(FORMAT, NAMED, 'app/package.json', ''));
    const r = after(c);
    return read(c, FORMAT) === shared && read(c, NAMED) === shared && read(c, 'app/package.json') === own && read(c, 'app/' + at).includes('page:Home composition v1')
      && ['src/shared/format.zig', 'src/shared/home.zig', 'package.json'].every((f) => r.b.claims[f] === 'site');
  };
  // a line that only mentions a file gives nothing: with and without the mark of the page
  for (const [name, at, files] of [
    ['the path alone', 'templates/home.html', ['page:Home -> ' + HOME]],
    ['a script named after the path', 'templates/home.html', ['page:Home -> ' + HOME + '; its script goes in app/package.json']],
    ['what it uses', 'templates/home.html', ['page:Home -> ' + HOME + ' (uses ' + FORMAT + ')']],
    ['an indented line', 'templates/home.html', ['page:Home -> ' + HOME, '    imports ' + FORMAT]],
    ['a table', 'templates/home.html', ['| unit | files |', '|---|---|', '| page:Home | `' + HOME + '`, which imports `' + FORMAT + '` and `app/package.json` |']],
    ['built on a folder', 'templates/home/index.html', ['page:Home -> app/templates/home/, built on app/src/shared/']],
    ['named by the line of site', 'templates/home.html', ['site -> app/src/main.zig, ' + FORMAT + ', app/package.json', 'page:Home -> ' + HOME + ' (uses ' + FORMAT + ' and app/package.json)']],
    ['a folder that holds files of the site', 'templates/home.html', ['page:Home -> ' + HOME + ', app/src/']]]) {
    const held = [['', false], [MARK, false], ['', true]].map(([sign, listed]) => goesBack(at, files, null, sign, listed));
    ok(held.every(Boolean), name + ': shared files and package.json that the page changed go back, with or without its mark and also where its report lists them, and its own file stays');
  }
  // a line that gives them, where the frame keeps them too, or where they are not named after the page
  const ALL = 'page:Home -> ' + [HOME, FORMAT, NAMED].join(', '), OF_SITE = 'site -> app/src/main.zig, app/src/shared/';
  for (const [name, files, inShared] of [
    ['a folder that the line of site gives', [OF_SITE, ALL]],
    ['a folder that both lines give', [OF_SITE, 'page:Home -> ' + HOME + ', app/src/shared/']],
    ['a folder under Shared code', [ALL], ['- app/src/shared/ holds the helpers that every page uses']],
    ['braces under Shared code', [ALL], ['- app/src/shared/{format,home}.zig: the helpers']],
    ['an alias without the ending under Shared code', [ALL], ['- `@/shared/format`: a greeting', '- `@/shared/home`: another']],
    ['a list below the line of what it uses', ['- page:Home -> ' + HOME, '  - uses:', '    - ' + FORMAT, '    - ' + NAMED]],
    ['a sentence that goes on in the next line', ['page:Home -> ' + HOME + ', which calls the helpers of', '    ' + FORMAT + ', ' + NAMED + ', as every page does.']],
    ['a shared file that is not named after the page', ['page:Home -> ' + HOME + ', ' + FORMAT]]]) {
    ok(goesBack('templates/home.html', files, inShared, MARK), name + ': the shared files that hold the mark of the page go back');
  }

  // two files that the line gives by their paths both change hands
  let c, first, r;
  ({ c, first } = framed(page('page:Home -> ' + HOME + ', app/templates/home/index.html')));
  wrote(c, first, 'templates/home.html');
  put(c, { 'app/templates/home/index.html': '{# kavana:unit page:Home #}\n<p>a part of the page</p>\n' });
  r = after(c);
  is(r.out, r.b.claims['templates/home.html'] === 'page:Home' && r.b.claims['templates/home/index.html'] === 'page:Home' && r.b.restored.length === 0,
    'two files that the line gives by their paths both change hands, and nothing is put back');
  // a placeholder that the page wrote over with no mark: its report lists it, so it stays the page's, and the page goes
  // back to write its code
  ({ c, first } = framed(page('page:Home -> ' + HOME)));
  wrote(c, first, 'templates/home.html');
  put(c, { [HOME]: '<p>page:Home with no mark</p>\n' });
  r = after(c);
  is(r.out, read(c, HOME) === '<p>page:Home with no mark</p>\n' && r.b.claims['templates/home.html'] === 'page:Home' && r.b.restored.length === 0
    && /^STEP: BUILD +\(/.test(step(r.out)) && names(agentsOf(r.out)) === 'kavana-builder-1 page:Home', 'a placeholder written over with no mark, that the report lists, stays the page\'s, and the page goes back for its code');
  // the mark of the page on the placeholder is enough, also where ## Files has no line for the page
  ({ c, first } = framed(FRAME, { [HOME]: '{# kavana:unit page:Home #}\n' + stub }));
  wrote(c, first, 'templates/home.html');
  r = after(c);
  is(r.out, step(r.out).startsWith('STEP: THE BUILD OF THE TECHNOLOGY') && read(c, HOME).includes('page:Home composition v1') && r.b.restored.length === 0,
    'a placeholder with the mark of the page stays, also where ## Files has no line for the page');
  // a builder whose marked file went back is told, also what to do where the site loads it from that file
  ({ c, first } = framed(page('page:Home -> ' + HOME) + sharedCode('- `app/src/db.zig`: every query')));
  wrote(c, first, 'src/db.zig');
  r = after(c);
  const again = agentsOf(r.out);
  is(r.out, read(c, 'app/src/db.zig') === DB_CODE && again.length === 1 && again[0].unit === 'page:Home' && again[0].text.includes('The tool put back app/src/db.zig: the frame holds it. Write your code in files of your own. If the site loads your unit from that very file, report a PROBLEM that says so.'),
    'a shared file that holds the mark of a page goes back, and the builder of the page is told what to do');
  // a page says that it cannot be built, and a decision sends the site back: what another page changed in the files of the
  // frame goes back before they are noted anew, and the new work of the site stays
  for (const [name, address, sign] of [['site/stack, with a mark', 'site/stack', '// kavana:unit page:About\n'], ['site/stack', 'site/stack', ''], ['site/theme, with a mark', 'site/theme', '// kavana:unit page:About\n']]) {
    const frame = page('page:Home -> ' + HOME) + sharedCode('- `' + FORMAT + '`: a greeting');
    const { c, first } = framed(frame);
    work(c, first);
    put(c, { [FORMAT]: sign + 'pub const greeting = "bye";\n', 'app/package.json': '{ "name": "taken" }\n' });
    fs.writeFileSync(agentsOf(first).find((a) => a.unit === 'page:Home').answer, 'PROBLEM the page needs a change in the site\n');
    next(c);
    const decided = run(c, 'decide', address, 'each page is loaded from a file of its own');
    let o = next(c, '--retry');
    const restored = buildOf(c).restored;
    is(o, decided.code === 0 && step(o).startsWith('STEP: BUILD THE FRAME') && read(c, FORMAT) === shared && read(c, 'app/package.json') === own
      && ['src/shared/format.zig   [site]', 'package.json   [site]'].every((x) => restored.includes(x)), name + ': a decision that sends the site back first puts back what a page changed in the files of the frame');
    versions(c)['site/main'] = 2;
    if (name === 'site/stack, with a mark') {   // the page that wrote there is complete: it is asked again after the frame
      work(c, o, frame);
      o = next(c);
      const about = agentsOf(o).find((a) => a.unit === 'page:About') || { text: '' };
      is(o, about.text.includes('The tool put back ' + FORMAT + ': the frame holds it.') && about.text.includes('The site is made anew: read FRAME.md again, it may give you other files now.'),
        name + ': the page that wrote there is asked again after the frame, and told');
    }
    o = toDone(c, o, frame);
    const files = step(o).startsWith('DONE') ? mapOf(c) : {};
    is(o, step(o).startsWith('DONE') && read(c, 'app/src/main.zig').includes('const version = 2;') && read(c, FORMAT) === shared && read(c, 'app/package.json') === own
      && (files['src/shared/format.zig'] || {}).unit === 'site' && (files['package.json'] || {}).unit === 'site', name + ': the new work of the site stays, and those files stay as the frame wrote them, and the site\'s');
    if (name !== 'site/stack, with a mark') continue;
    o = takeAboutOut(c);
    is(o, step(o).startsWith('DONE') && !there(c, 'app/templates/about.html') && read(c, FORMAT) === shared && read(c, 'app/package.json') === own, name + ': and they stay when that other page is taken out');
  }
  // later: the page that was given a file is taken out, and its files go, not the frame's
  const About = 'app/templates/about.html';
  ({ c, first } = framed(page('page:Home -> ' + HOME, 'page:About -> ' + About + '; its script goes in app/package.json'), { [About]: stub }));
  work(c, first);
  let o = toDone(c, next(c));
  const mine = mapOf(c)['templates/about.html'];
  o = takeAboutOut(c);
  is(o, !!mine && mine.unit === 'page:About' && step(o).startsWith('DONE') && !there(c, About) && read(c, 'app/package.json') === own,
    'a page that is taken out takes the file that was given to it, and package.json stays');

  // ---- code is never emptied without a word: what goes back is kept in .kavana/put-back, and its writer is told once
  const CSS = 'app/static/home.css', BLANK = '.home {}\n', STYLED = '.home { margin: 1px; }\n';
  const GIVES = page('page:Home -> ' + HOME + ', ' + CSS);
  const PUT_BACK = '.kavana/put-back/';
  const COMPARED = 'The tool compared the code with the source:';
  // a file that the frame made with no mark and that FRAME.md gives the page: the page writes it, and may list it
  const styled = (listed) => {
    const { c, first } = framed(GIVES, { [CSS]: BLANK });
    wrote(c, first, 'templates/home.html');
    put(c, { [CSS]: STYLED });
    if (listed) fs.appendFileSync(reportOf(first), S(CSS, ''));
    return { c, r: after(c) };
  };
  let t = styled(true);
  is(t.r.out, read(t.c, CSS) === STYLED && t.r.b.claims['static/home.css'] === 'page:Home' && t.r.b.frameSnap['static/home.css'] === undefined && t.r.b.restored.length === 0
    && step(t.r.out).startsWith('STEP: THE BUILD OF THE TECHNOLOGY'), 'a file with no mark that FRAME.md gives the page, and that its report lists, is the page\'s');
  // the site is made anew after a failure, and writes its placeholder over the file of the page: the page's version comes back
  put(t.c, { '.kavana/failed.txt': 'error: the linker failed with exit code 1\n' });
  o = next(t.c, '--failed');
  is(o, step(o).startsWith('STEP: BUILD THE FRAME'), 'a failure that names no file sends the site back');
  work(t.c, o, GIVES);
  put(t.c, { [CSS]: BLANK });
  o = next(t.c);
  is(o, step(o).startsWith('STEP: THE BUILD OF THE TECHNOLOGY') && read(t.c, CSS) === STYLED && read(t.c, PUT_BACK + 'static/home.css') === BLANK,
    'what the new frame wrote over a file of a unit goes back, and is kept aside');
  o = toDone(t.c, o, GIVES);
  is(o, step(o).startsWith('DONE') && o.includes('\n  static/home.css   [page:Home]\n'), 'and DONE names it');
  // not listed: it goes back, and the page alone is asked again, although every clause of it has code
  t = styled(false);
  const obeys = copyOf(t.c);
  let back = agentsOf(t.r.out);
  is(t.r.out, read(t.c, CSS) === BLANK && read(t.c, PUT_BACK + 'static/home.css') === STYLED && back.length === 1 && back[0].unit === 'page:Home'
    && back[0].text.includes('The tool put back ' + CSS + ': the frame holds it.') && back[0].text.includes('What you wrote is kept in ')
    && !back[0].text.includes(COMPARED), 'not listed: it goes back, what was written is kept aside, and the page alone is asked again');
  work(t.c, t.r.out);   // a page that keeps to its own files
  o = toDone(t.c, next(t.c));
  is(o, step(o).startsWith('DONE') && !o.includes('Code that is not in the site'), 'the page that keeps to its own files goes on, and DONE has no such list');
  work(obeys, next(obeys));   // the same step, for a copy where the page writes the file there again
  put(obeys, { [CSS]: STYLED });
  r = after(obeys);
  is(r.out, step(r.out).startsWith('STEP: THE BUILD OF THE TECHNOLOGY') && read(obeys, CSS) === BLANK && !agentsOf(r.out).length,
    'a page that writes it there again is not sent back a second time: the build goes on');
  o = toDone(obeys, r.out);
  is(o, step(o).startsWith('DONE') && /\nCode that is not in the site {3}\([^\n]*\.kavana\/put-back\/ until the next build\)\n {2}app\/static\/home\.css {3}by the builder of page:Home, which was told and wrote it there again\n/.test(o)
    && o.indexOf('Code that is not in the site') < o.indexOf('What was built') && /\nThis is the last step\.[^\n]*; the code that is not in the site, with who wrote it;/.test(o), 'DONE names the code that is not in the site, and who wrote it');
  // a file that nobody was given: it goes back, no unit is sent back, and DONE names it
  ({ c, first } = framed(page('page:Home -> ' + HOME) + sharedCode('- `' + FORMAT + '`: a greeting')));
  work(c, first);
  put(c, { [FORMAT]: 'pub const greeting = "bye";\n' });
  r = after(c);
  is(r.out, step(r.out).startsWith('STEP: THE BUILD OF THE TECHNOLOGY') && read(c, FORMAT) === shared && read(c, PUT_BACK + 'src/shared/format.zig') === 'pub const greeting = "bye";\n',
    'a file that nobody says is theirs goes back with a copy, and no unit is sent back');
  o = toDone(c, r.out);
  is(o, o.includes('\n  app/src/shared/format.zig   nobody said that it is theirs\n'), 'and DONE names it');
  // a shared file with the mark of a page that is complete: the page is told, once
  ({ c, first } = framed(page('page:Home -> ' + HOME) + sharedCode('- `' + FORMAT + '`: a greeting')));
  work(c, first);
  const BYE = MARK + 'pub const greeting = "bye";\n';
  put(c, { [FORMAT]: BYE });
  r = after(c); back = agentsOf(r.out);
  is(r.out, read(c, FORMAT) === shared && back.length === 1 && back[0].unit === 'page:Home' && back[0].text.includes('The tool put back ' + FORMAT + ': the frame holds it.') && !back[0].text.includes(COMPARED),
    'a shared file that holds the mark of a complete page goes back, and the page is told');
  work(c, r.out);
  put(c, { [FORMAT]: BYE });
  r = after(c);
  is(r.out, step(r.out).startsWith('STEP: THE BUILD OF THE TECHNOLOGY') && read(c, FORMAT) === shared, 'the same file never sends the same unit twice');
  // a new file with the mark of the site is taken away: a copy is kept, and the builder that lists it is told
  const EXTRA = 'app/src/extra.zig', SITES = '// kavana:unit site\nconst extra = 1;\n';
  ({ c, first } = framed(page('page:Home -> ' + HOME)));
  work(c, first);
  put(c, { [EXTRA]: SITES });
  fs.appendFileSync(reportOf(first), S(EXTRA, ''));
  r = after(c); back = agentsOf(r.out);
  is(r.out, !there(c, EXTRA) && read(c, PUT_BACK + 'src/extra.zig') === SITES && back.length === 1 && back[0].unit === 'page:Home'
    && back[0].text.includes('The tool took away ' + EXTRA + ': it counts as a file of the site.'), 'a new file with the mark of the site is taken away, kept aside, and told');
  // a later build: one page writes into a file of another one
  const JS = 'app/static/home.js', NOTES = 'document.title = "Notes";\n';
  ({ c, first } = framed(page('page:Home -> ' + HOME)));
  work(c, first);
  o = toDone(c, next(c));
  edit(c, 'src/site.kav', 'a short text about the shop", intent: "Show a short text', 'a long text about the shop", intent: "Show a long text');
  o = onward(c);
  versions(c)['page:About/webpart:1'] = 2;
  const meddle = (out) => {
    work(c, out);
    put(c, { [JS]: 'document.title = "About";\n' });
    fs.appendFileSync(reportOf(out, 'page:About'), S(JS, ''));
    return after(c);
  };
  r = meddle(o); back = agentsOf(r.out);
  is(r.out, read(c, JS) === NOTES && back.length === 1 && back[0].unit === 'page:About' && back[0].text.includes('The tool put back ' + JS + ': it belongs to page:Home.') && !back[0].text.includes(COMPARED),
    'a file of another unit goes back, and the builder that wrote it is told whose it is');
  r = meddle(r.out);
  is(r.out, step(r.out).startsWith('STEP: THE BUILD OF THE TECHNOLOGY') && read(c, JS) === NOTES, 'told once, and the build goes on');
  o = toDone(c, r.out);
  is(o, o.includes('\n  app/static/home.js   by the builder of page:About, which was told and wrote it there again\n'), 'and DONE names it');

  // a later build that makes the frame anew, whose builder writes its empty file over the file of a page: the file comes
  // back, also where the page is built after the frame and leaves it alone, and where the page is not built at all
  const remade = (withPage) => {
    const s = styled(true);
    toDone(s.c, s.r.out, GIVES);
    edit(s.c, 'src/site.kav', 'primary: #224466', 'primary: #335577');
    versions(s.c)['site/theme'] = 2;
    if (withPage) { edit(s.c, 'src/site.kav', 'title: "Add a note"', 'title: "Write a note"'); versions(s.c)['page:Home/composition'] = 2; }
    let q = onward(s.c);
    const first = names(agentsOf(q));
    work(s.c, q, GIVES);
    put(s.c, { [CSS]: BLANK });
    q = next(s.c);
    const back = first.endsWith(' site') && read(s.c, CSS) === STYLED && read(s.c, PUT_BACK + 'static/home.css') === BLANK;
    const asked = names(agentsOf(q));
    q = toDone(s.c, q, GIVES);
    return { q, asked, ok: back && step(q).startsWith('DONE') && read(s.c, CSS) === STYLED && q.includes('\n  static/home.css   [page:Home]\n') && !q.includes('Code that is not in the site') };
  };
  let m = remade(true);
  is(m.q, m.ok && m.asked.endsWith(' page:Home'), 'a page that is built after a new frame and leaves its file alone: what the frame emptied is back, and DONE names it');
  m = remade(false);
  is(m.q, m.ok && !m.asked, 'only the frame is made anew: the file of the page is back, and DONE does not say that it is not in the site');
  // a try at the frame that fails leaves its own placeholders, with the mark of the page: the next try may change them
  const again2 = folder(NEW()), MARKED = '/* kavana:unit page:Home */\n.home {}\n';
  work(again2, onward(again2));
  let q = next(again2);
  work(again2, q, null);   // its code, and no FRAME.md
  put(again2, { [CSS]: '/* kavana:unit page:Home */\n' });
  q = next(again2);
  work(again2, q, GIVES);
  put(again2, { [CSS]: MARKED });
  q = next(again2);
  is(q, /^STEP: BUILD +\(/.test(step(q)) && read(again2, CSS) === MARKED && !there(again2, PUT_BACK + 'static/home.css'), 'and it keeps what it wrote at the later try');

  // ---- a site that is made again is told where the code of each unit is
  const USED = '## Files in use\n';
  const built = styled(true);
  toDone(built.c, built.r.out, GIVES);
  edit(built.c, 'src/site.kav', 'primary: #224466', 'primary: #335577');
  versions(built.c)['site/theme'] = 2;
  const asked = (agentsOf(onward(built.c)).find((a) => a.unit === 'site') || { text: '' }).text;
  ok(asked.includes(USED) && asked.includes('\npage:Home -> ' + CSS + ', app/static/home.js, ' + HOME + '\n') && FIRST.slice(0, FIRST.findIndex((b) => b.unit !== 'site')).every((b) => !b.text.includes(USED)),
    'the brief of a site that is made again says where the code of each unit is, and that of the first frame of a new project does not');

  ok(FIRST.find((b) => b.unit === 'site' && b.text.includes('## The frame                 (')).text.includes('A placeholder for a file of another unit starts with the mark of that unit, and is not listed under your FILES.'),
    'the brief of the frame asks for the mark of its unit on a placeholder');
} catch (e) { crashed(e); }

// ------------------------------------------------------------------------------------------------ on copies
section('the frame first again when the theme changes, and a name that was only added (B1, B4)');
try {
  const t = copyOf(root);
  edit(t, 'src/site.kav', 'primary: #224466', 'primary: #335577');
  edit(t, 'src/site.kav', 'a long text about the shop", intent: "Show a long text about the shop.', 'a warm text about the shop", intent: "Show a warm text about the shop.');
  let out = onward(t), a = agentsOf(out);
  is(out, step(out).startsWith('STEP: BUILD THE FRAME') && a.length === 1 && a[0].unit === 'site', 'B1: a change of the theme builds the site alone, before the page that changed too');
  versions(t)['site/theme'] = 2;
  work(t, out);
  out = next(t);
  is(out, /^STEP: BUILD +\(/.test(step(out)) && names(agentsOf(out)) === 'kavana-builder-1 page:About', 'B1: and the other units after it');
  const added = copyOf(root);
  edit(added, 'src/site.kav', '@zig @htmx', '@zig @htmx @tailwind');
  out = onward(added);
  is(out, step(out).startsWith('STEP: BUILD THE FRAME') && !out.includes('NEW FOLDER'), 'B4: a name that was only added changes the frame alone, with no new folder');
} catch (e) { crashed(e); }

section('what the tool deletes after it noted the frame stays deleted');
try {
  const p = copyOf(root);
  edit(p, 'src/site.kav', 'primary: #224466', 'primary: #335577');
  versions(p)['site/theme'] = 2;
  let out = onward(p);
  work(p, out);
  // the builder of the frame also adds a file with code of a clause that the work order does not name
  put(p, { 'app/src/more.zig': S('// kavana:unit site', '// kavana:clause routes', 'const more = 1;', '// kavana:end', '') });
  fs.appendFileSync(agentsOf(out)[0].answer, S('app/src/more.zig', ''));
  out = next(p);
  const a = agentsOf(out);
  is(out, step(out).startsWith('STEP: BUILD THE FRAME') && a.length === 1 && a[0].unit === 'site' && a[0].text.includes('The tool deleted src/more.zig') && !there(p, 'app/src/more.zig'),
    'a file that the builder of the frame added with code of a clause that the work order does not name is deleted, and the builder is sent back');
  work(p, out);
  out = next(p);
  is(out, step(out).startsWith('STEP: THE BUILD OF THE TECHNOLOGY') && !there(p, 'app/src/more.zig'), 'and the build goes on without it');

  // the theme changes and the frame is made, then the source takes the change back before the build ends, and the
  // commands of the technology fail for a reason that names no file
  const q = copyOf(root);
  const themeWas = read(q, 'app/static/theme.css');
  edit(q, 'src/site.kav', 'primary: #224466', 'primary: #335577');
  edit(q, 'src/site.kav', 'a long text about the shop", intent: "Show a long text about the shop.', 'a warm text about the shop", intent: "Show a warm text about the shop.');
  versions(q)['site/theme'] = 2;
  out = onward(q);
  work(q, out);
  out = next(q);
  is(out, /^STEP: BUILD +\(/.test(step(out)) && names(agentsOf(out)) === 'kavana-builder-1 page:About' && read(q, 'app/static/theme.css') !== themeWas, 'the frame of a new theme is made, and then the page');
  edit(q, 'src/site.kav', 'primary: #335577', 'primary: #224466');
  work(q, out);
  out = onward(q);
  is(out, step(out).startsWith('STEP: THE BUILD OF THE TECHNOLOGY') && read(q, 'app/static/theme.css') === themeWas, 'the theme change is taken back, and so is its code');
  put(q, { '.kavana/failed.txt': 'error: the linker failed with exit code 1\n' });
  out = next(q, '--failed');
  is(out, step(out).startsWith('STEP: BUILD THE FRAME') && read(q, 'app/static/theme.css') === themeWas,
    'the site goes back to its builder after a failure that names no file, and what was put back stays so');
} catch (e) { crashed(e); }

section('another technology is built into a new folder (B4)');
try {
  const b = copyOf(root);
  edit(b, 'src/site.kav', '@duckdb', '@sqlite');
  let out = onward(b);
  is(out, step(out) === 'STEP: A NEW FOLDER FOR THE NEW TECHNOLOGY' && out.includes('@duckdb above database:NotesData') && out.includes('@sqlite'),
    'B4: an engine of a database that is gone asks for a new folder');
  is(out, out.includes('"output": "app-2"') && /do not ask the user/i.test(out), 'B4: the output goes to a name that does not exist yet, and nothing is asked');
  const old = snapshot(path.join(b, 'app'));
  edit(b, 'kavana.json', '"output": "app"', '"output": "app-2"');
  out = next(b); const a = agentsOf(out);
  is(out, step(out).startsWith('STEP: BUILD THE FRAME') && names(a) === 'kavana-planner-4 site' && /\/app-2\/FRAME\.md$/.test(a[0].frame), 'B4: the site is built anew into app-2, the frame first');
  ok(snapshot(path.join(b, 'app')) === old, 'B4: the old code stays as it was');
} catch (e) { crashed(e); }

section('a protection that does not hold at the last try stops the build (E5)');
try {
  const p = copyOf(root);
  edit(p, 'src/site.kav', 'webpart NoteList() {', '@effort(5)\nwebpart NoteList() {');
  edit(p, 'src/site.kav', 'the notes of {Notes}, and their number {countNotes}", intent: "Show the notes of {Notes} and their number {countNotes}.',
    'the newest notes of {Notes} first, and their number {countNotes}", intent: "Show the newest notes of {Notes} first, and their number {countNotes}.');
  const map = read(p, 'app/kavana-map.json');
  let out = onward(p);
  is(out, names(agentsOf(out)) === 'kavana-planner-5 webpart:NoteList', 'the changed webpart starts at effort 5');
  work(p, out);
  out = next(p);
  versions(p)['webpart:NoteList/webpart:1'] = 2;
  // the builder, and the commands when the code changed, up to the check
  const toCheck = (o) => { work(p, o); let r = next(p); if (step(r).startsWith('STEP: THE BUILD OF THE TECHNOLOGY')) r = next(p, '--ok'); return r; };
  // the checker: a protection that does not hold, at a place that guards no data by itself
  const fail = () => { put(p, { '.kavana/failed.txt': 'webpart:NoteList/webpart:1: PROTECTION: the title of a note is put on the page unescaped\n' }); return next(p, '--failed'); };
  out = toCheck(out);
  is(out, step(out).startsWith('STEP: CHECK '), 'the check follows');
  out = toCheck(fail());   // the first failure at effort 5: the builder again
  out = fail();            // the second one: one level up, which is the last
  is(out, step(out).startsWith('STEP: A UNIT FAILED AT EVERY EFFORT LEVEL'), 'two failures at the last effort level leave one more try');
  out = next(p, '--retry');
  is(out, names(agentsOf(out)) === 'kavana-builder-3 webpart:NoteList' && agentsOf(out)[0].model === 'opus', 'the one more try is kavana-builder-3 on Opus');
  toCheck(out);
  out = fail();
  is(out, step(out).startsWith('STOP: A UNIT FAILED AT EVERY EFFORT LEVEL') && read(p, 'app/kavana-map.json') === map,
    'E5: a protection that does not hold at the last try stops the build, and nothing is recorded');
} catch (e) { crashed(e); }

section('an effort line above the website sets the level of the frame (B2)');
try {
  const f = folder(NEW(SITE.replace('website NoteShop', '@effort(2)\nwebsite NoteShop')));
  const out = onward(f);
  is(out, step(out).startsWith('STEP: BUILD THE FRAME') && names(agentsOf(out)) === 'kavana-builder-2 site', 'B2: with @effort(2) the new site is built at level 2, with no planner');
} catch (e) { crashed(e); }

section('the packages are looked over for known security problems: a critical one sends the site back once, and the build goes on');
try {
  const ASKS = 'Then check the packages for known security problems. This never stops the build:\n';
  const SAYS = 'httpz 0.11: a request can be smuggled; the first version without it is 0.12';
  const TOP = 'Packages with a known critical security problem   (the build could not raise them, and went on)';
  const RAISED = FRAME.replace('httpz 0.11', 'httpz 0.12');
  const AUDITED = RAISED.replace('check:   zig build test', 'check:   zig build test\naudit:   zig build audit');
  // the agents of a build work until the step that runs the commands of the technology
  const toStack = (c, o, frame) => { for (let i = 0; i < 6 && !step(o).startsWith('STEP: THE BUILD OF THE TECHNOLOGY'); i++) { work(c, o, frame); o = next(c); } return o; };
  const c = folder(NEW());
  let out = toStack(c, onward(c));
  is(out, out.includes(ASKS + 'FRAME.md names no command for it.') && out.includes('such as osv.dev.\n') && out.includes(' next --critical "<package and version: the problem; the first version without it>"'),
    'with no audit: line the step asks the session to look the packages up');
  const waiting = read(c, '.kavana/build.json');
  const refused = [['--ok', '--critical', SAYS], ['--not-run', 'zig is not here', '--critical', SAYS], ['--critical', ''], ['--critical', 'two\nlines'], ['--critical', 'x'.repeat(1001)]].map((a) => run(c, 'next', ...a));
  ok(refused.every((r) => r.code !== 0 && r.err.includes('--critical')) && read(c, '.kavana/build.json') === waiting, '--critical stands alone and takes one line of text: else it is refused, and nothing changes');
  const later = copyOf(c), broken = copyOf(c), unsaid = copyOf(c), unsure = copyOf(c);
  out = next(c, '--critical', SAYS);
  const a = agentsOf(out);
  is(out, step(out).startsWith('STEP: BUILD THE FRAME') && a.length === 1 && a[0].unit === 'site'
    && a[0].text.includes('The packages were checked against a list of known security problems, and it says: ' + SAYS + '. Raise each to a version without the problem, in the package file and under ## Packages.')
    && a[0].text.includes('If ## Commands has no audit: and the package tool has such a command, add it.'), 'the first critical problem sends the builder of the site back with what was found');
  out = toStack(c, out, AUDITED);
  is(out, out.includes(ASKS + '\n    zig build audit\n') && !out.includes('osv.dev') && out.includes(', these 3 commands, one after the other:'), 'with an audit: line the step runs it, and it is no command of the build');
  out = next(c, '--critical', SAYS);
  is(out, step(out).startsWith('STEP: CHECK '), 'a second answer with a critical problem does not send the site back again');
  out = next(c, '--critical', SAYS);
  is(out, step(out).startsWith('STEP: CHECK ') && out.includes('(--critical answers only the step THE BUILD OF THE TECHNOLOGY. Nothing changed.)'), '--critical at another step changes nothing');
  out = next(c, '--ok');
  is(out, step(out).startsWith('DONE: the build is recorded') && out.includes('\n' + TOP + '\n  ' + SAYS + '\n') && out.indexOf(TOP) < out.indexOf('What was built')
    && /\nThis is the last step\.[^\n]*; the packages with a known critical security problem;/.test(out), 'DONE names the packages that could not be raised, near the top');
  // the site raises the package: --ok then says nothing of it, and with no audit: line the look-up is once in a build
  out = next(later, '--critical', SAYS);
  out = toStack(later, out, RAISED);
  is(out, out.includes(ASKS), 'a frame that was made anew is looked over again');
  out = next(later, '--ok');
  put(later, { '.kavana/failed.txt': 'page:Home/composition: it does not do what its description says\n' });
  out = next(later, '--failed');
  is(out, names(agentsOf(out)) === 'kavana-builder-1 page:Home', 'the checker sends a page back');
  versions(later)['page:Home/composition'] = 2;
  work(later, out);
  out = next(later);
  is(out, step(out).startsWith('STEP: THE BUILD OF THE TECHNOLOGY') && !out.includes(ASKS), 'with no audit: line the packages are looked up once in a build');
  out = next(later, '--ok');
  for (let i = 0; i < 3 && !step(out).startsWith('DONE'); i++) out = next(later, '--ok');
  is(out, step(out).startsWith('DONE') && !out.includes('known critical security problem') && !out.includes('Packages that'), 'after --ok, DONE says nothing of a problem');
  // the agents work, and each step that asks for none is answered with --ok, to the end of the build
  const finish = (c, o, frame) => { for (let i = 0; i < 12 && !step(o).startsWith('DONE'); i++) { if (agentsOf(o).length) { work(c, o, frame); o = next(c); } else o = next(c, '--ok'); } return o; };
  const UNSURE = '\nPackages that may not have been checked for known security problems   (the step that asks about them was answered with --not-run)\n';
  // what was found is kept when a later answer says nothing of it
  out = next(unsaid, '--critical', SAYS);
  out = toStack(unsaid, out, RAISED);
  out = finish(unsaid, next(unsaid, '--not-run', 'the list of problems needs a network'), RAISED);
  is(out, step(out).startsWith('DONE') && out.includes('\nPackages with a known critical security problem   (found in this build, and not checked again since: it is not known whether they were raised)\n  ' + SAYS + '\n')
    && out.includes(UNSURE + '  - httpz 0.12: the web server\n  - duckdb 1.1: the database\n') && /\nThis is the last step\.[^\n]*; the packages with a known critical security problem; the packages that may not have been checked/.test(out),
    'a later --not-run keeps the critical problem, and DONE says that it was not checked again');
  // --not-run is no answer about the packages: a later step asks again, and its --ok says that they were checked
  out = next(unsure, '--not-run', 'zig is not here');
  put(unsure, { '.kavana/failed.txt': 'page:Home/composition: it does not do what its description says\n' });
  out = next(unsure, '--failed');
  versions(unsure)['page:Home/composition'] = 2;
  out = toStack(unsure, out);
  is(out, step(out).startsWith('STEP: THE BUILD OF THE TECHNOLOGY') && out.includes(ASKS), 'after --not-run the next step asks about the packages again');
  out = finish(unsure, next(unsure, '--ok'));
  is(out, step(out).startsWith('DONE') && !out.includes('Packages that'), 'and after its --ok DONE says nothing of them');
  // packages, and no command to install, build or check them: no step asks, and DONE says so. Where none are listed, not
  const NO_COMMANDS = FRAME.slice(0, FRAME.indexOf('install:')) + 'open:    app/index.html\n';
  const plain = folder(NEW());
  out = finish(plain, onward(plain), NO_COMMANDS);
  is(out, step(out).startsWith('DONE') && out.includes('\nPackages that were not checked for known security problems   (FRAME.md names no command to install, build or check this project, so the step that checks them never came)\n  - httpz 0.11: the web server\n  - duckdb 1.1: the database\n')
    && /\nThis is the last step\.[^\n]*; the packages that were not checked for security problems;/.test(out), 'packages with no command to install, build or check them: DONE says that they were not checked');
  const nothing = folder(NEW());
  out = finish(nothing, onward(nothing), NO_COMMANDS.replace('- httpz 0.11: the web server\n- duckdb 1.1: the database', 'none\nNo packages.\n- none: plain HTML5 and CSS3'));
  is(out, step(out).startsWith('DONE') && !out.includes('Packages that'), 'and where FRAME.md says that there are none, it says nothing');
  // a line that starts as "none" and then names a library with its version names a package
  const cdn = folder(NEW()), SAID_SO = ['No npm packages: Chart.js 4.4.0 comes from a CDN.', 'Nothing to install. Alpine.js 3.13.0 is loaded from a CDN.'];
  out = finish(cdn, onward(cdn), NO_COMMANDS.replace('- httpz 0.11: the web server\n- duckdb 1.1: the database', SAID_SO.join('\n')));
  is(out, step(out).startsWith('DONE') && out.includes('\n  ' + SAID_SO.join('\n  ') + '\n'), 'a line that says none and then names a library with its version is listed');
  // a command that fails is no answer about the packages: where it sends back a page alone, the next step asks again
  put(broken, { '.kavana/failed.txt': 'app/templates/home.html:3: error: no such name\n' });
  out = next(broken, '--failed');
  is(out, names(agentsOf(out)) === 'kavana-builder-1 page:Home', 'a failed command that names the file of a page sends the page back alone');
  versions(broken)['page:Home/composition'] = 2;
  out = toStack(broken, out);
  is(out, step(out).startsWith('STEP: THE BUILD OF THE TECHNOLOGY') && out.includes(ASKS), 'after --failed the packages are still to be looked up');
} catch (e) { crashed(e); }

section('an @auth that closes nothing is said at the last step, also where nothing is built');
try {
  const HEADING = '\nCheck who may use these, an @auth may not do what it seems   (tell the user this first)\n';
  const LINE = /\nCheck who may use these, an @auth may not do what it seems [^\n]*\n {2}site\.kav:\d+:\d+ {2}'@auth' above 'layout' closes nothing\./;
  const idle = (c) => { edit(c, 'src/site.kav', '    layout {', '    @auth\n    layout {'); return c; };
  const n = idle(copyOf(root));
  let out = onward(n);
  for (let i = 0; i < 3 && !step(out).startsWith('DONE'); i++) out = next(n, '--ok');
  is(out, step(out).startsWith('DONE: nothing to build.') && out.includes(HEADING) && LINE.test(out), 'nothing to build: the last step names the @auth that closes nothing');
  is(out, /\nThis is the last step\.[^\n]*, and first of all what stands under "Check who may use these"\./.test(out), 'nothing to build: its last sentence says to pass that list on');
  const plain = copyOf(root);
  let calm = onward(plain);
  for (let i = 0; i < 3 && !step(calm).startsWith('DONE'); i++) calm = next(plain, '--ok');
  is(calm, step(calm).startsWith('DONE: nothing to build.') && !calm.includes('Check who may use these'), 'with no such @auth, neither the list nor the last sentence names it');
  const m = idle(copyOf(root));
  edit(m, 'src/site.kav', 'a long text about the shop", intent: "Show a long text', 'a warm text about the shop", intent: "Show a warm text');
  out = onward(m);
  versions(m)['page:About/webpart:1'] = 3;
  work(m, out);
  out = next(m);
  for (let i = 0; i < 4 && !step(out).startsWith('DONE'); i++) out = next(m, '--ok');
  is(out, step(out).startsWith('DONE: the build is recorded') && out.includes(HEADING) && LINE.test(out), 'a build that is recorded: the last step names it too');
  is(out, /\nThis is the last step\.[^\n]* That is: first what stands under "Check who may use these"; the files that no description claims/.test(out), 'a build that is recorded: what to pass on starts with that list');
} catch (e) { crashed(e); }

// ------------------------------------------------------------------------------------------------ a project that 0.2 built
// the mapping that the tool of 0.2 wrote for the banana project of the conformance folder (kavana record)
const OLD_MAP = `{
  "form": 1,
  "about": "The mapping of a Kavana project. For every clause of the source: the file that holds its code, the mark that opens it there, the fingerprint of the source it was built from, and the fingerprint of its code. The tool writes this file when a build is recorded. It goes into the repository together with the code.",
  "units": {
    "interface:I_ArrowControl": {"source": "d684ce40", "contract": "ef124e50", "effort": 1, "model": "haiku"},
    "page:About": {"source": "3dd7e17a", "contract": "daf10adc", "effort": 1, "model": "haiku"},
    "page:Home": {"source": "b2ecd953", "contract": "1b8ecebf", "effort": 1, "model": "haiku"},
    "site": {"source": "15100800", "contract": "9db78962", "effort": 2, "model": "haiku"},
    "webpart:Arrows": {"source": "5e1fd3f8", "contract": "d8fe5b82", "effort": 3, "model": "sonnet"},
    "webpart:Banana": {"source": "a1b527c1", "contract": "ce1aa81b", "effort": 3, "model": "sonnet"}
  },
  "clauses": {
    "interface:I_ArrowControl/about": {"file": "web/src/contracts/I_ArrowControl.ts", "mark": "kavana:clause about", "source": "be519650", "code": "90d41459"},
    "interface:I_ArrowControl/signal:pressDown": {"file": "web/src/contracts/I_ArrowControl.ts", "mark": "kavana:clause signal:pressDown", "source": "dc3865f9", "code": "9e6ad225"},
    "interface:I_ArrowControl/signal:pressLeft": {"file": "web/src/contracts/I_ArrowControl.ts", "mark": "kavana:clause signal:pressLeft", "source": "48dd81e4", "code": "174230db"},
    "interface:I_ArrowControl/signal:pressRight": {"file": "web/src/contracts/I_ArrowControl.ts", "mark": "kavana:clause signal:pressRight", "source": "77343643", "code": "384787c3"},
    "interface:I_ArrowControl/signal:pressUp": {"file": "web/src/contracts/I_ArrowControl.ts", "mark": "kavana:clause signal:pressUp", "source": "dcb242c5", "code": "5fea5643"},
    "page:About/composition": {"file": "web/src/pages/About.vue", "mark": "kavana:clause composition", "source": "0b7b0292", "code": "3d3cd8ce"},
    "page:About/route": {"source": "3b8c1975"},
    "page:Home/composition": {"file": "web/src/pages/Home.vue", "mark": "kavana:clause composition", "source": "bde342b3", "code": "94be92a1"},
    "page:Home/route": {"source": "afd27b5a"},
    "site/WebpartsCommon.Button": {"file": "web/src/library/Button.vue", "mark": "kavana:clause WebpartsCommon.Button", "source": "a9cb3ae1", "code": "e2d5184c"},
    "site/WebpartsCommon.Footer": {"file": "web/src/library/Footer.vue", "mark": "kavana:clause WebpartsCommon.Footer", "source": "c5346fc8", "code": "8d45079d"},
    "site/WebpartsCommon.Heading": {"file": "web/src/library/Heading.vue", "mark": "kavana:clause WebpartsCommon.Heading", "source": "a192d3b7", "code": "9aa3f648"},
    "site/WebpartsCommon.Hero": {"file": "web/src/library/Hero.vue", "mark": "kavana:clause WebpartsCommon.Hero", "source": "ef152aa6", "code": "aebba2cf"},
    "site/WebpartsCommon.Navbar": {"file": "web/src/library/Navbar.vue", "mark": "kavana:clause WebpartsCommon.Navbar", "source": "2a1d0cbd", "code": "4dc7bc0b"},
    "site/WebpartsCommon.TextBlock": {"file": "web/src/library/TextBlock.vue", "mark": "kavana:clause WebpartsCommon.TextBlock", "source": "1b5f9bdc", "code": "1b8a17ad"},
    "site/layout": {"file": "web/src/layout/AppLayout.vue", "mark": "kavana:clause layout", "source": "3996eb08", "code": "9472db29"},
    "site/routes": {"file": "web/src/router.ts", "mark": "kavana:clause routes", "source": "6208dfaa", "code": "0d321c9b"},
    "site/stack": {"source": "30a4fd43"},
    "site/theme": {"file": "web/src/theme.css", "mark": "kavana:clause theme", "source": "2057d142", "code": "a4dabeeb"},
    "webpart:Arrows/composition": {"file": "web/src/webparts/Arrows.vue", "mark": "kavana:clause composition", "source": "93b15cd4", "code": "9342f314"},
    "webpart:Arrows/signature": {"file": "web/src/webparts/Arrows.vue", "mark": "kavana:clause signature", "source": "d8fe5b82", "code": "24b184b2"},
    "webpart:Arrows/webpart:1": {"file": "web/src/webparts/Arrows.vue", "mark": "kavana:clause webpart:1", "source": "670fa674", "code": "995ec126"},
    "webpart:Arrows/when:controls.pressDown": {"file": "web/src/webparts/Arrows.vue", "mark": "kavana:clause when:controls.pressDown", "source": "b4083782", "code": "ad374d5c"},
    "webpart:Arrows/when:controls.pressLeft": {"file": "web/src/webparts/Arrows.vue", "mark": "kavana:clause when:controls.pressLeft", "source": "0f2a67a5", "code": "9ea5542d"},
    "webpart:Arrows/when:controls.pressRight": {"file": "web/src/webparts/Arrows.vue", "mark": "kavana:clause when:controls.pressRight", "source": "db49e3f0", "code": "a3837ad1"},
    "webpart:Arrows/when:controls.pressUp": {"file": "web/src/webparts/Arrows.vue", "mark": "kavana:clause when:controls.pressUp", "source": "49ec65a1", "code": "63211667"},
    "webpart:Banana/composition": {"file": "web/src/webparts/Banana.vue", "mark": "kavana:clause composition", "source": "c6bbc746", "code": "18387c87"},
    "webpart:Banana/on:pressDown": {"file": "web/src/webparts/Banana.vue", "mark": "kavana:clause on:pressDown", "source": "9b978efc", "code": "8e936952"},
    "webpart:Banana/on:pressLeft": {"file": "web/src/webparts/Banana.vue", "mark": "kavana:clause on:pressLeft", "source": "004ffde8", "code": "fff35906"},
    "webpart:Banana/on:pressLeft+pressRight": {"file": "web/src/webparts/Banana.vue", "mark": "kavana:clause on:pressLeft+pressRight", "source": "19119ea1", "code": "f06dc1bb"},
    "webpart:Banana/on:pressRight": {"file": "web/src/webparts/Banana.vue", "mark": "kavana:clause on:pressRight", "source": "d5649745", "code": "0a73b1ec"},
    "webpart:Banana/on:pressUp": {"file": "web/src/webparts/Banana.vue", "mark": "kavana:clause on:pressUp", "source": "692fe90c", "code": "3939df4b"},
    "webpart:Banana/signature": {"file": "web/src/webparts/Banana.vue", "mark": "kavana:clause signature", "source": "ce1aa81b", "code": "87cf7de8"},
    "webpart:Banana/webpart:1": {"file": "web/src/webparts/Banana.vue", "mark": "kavana:clause webpart:1", "source": "2ed99dae", "code": "22af0106"}
  },
  "files": {
    "web/.gitignore": {"code": "06038f67"},
    "web/env.d.ts": {"code": "c78bd370"},
    "web/index.html": {"code": "be711dbb"},
    "web/package.json": {"code": "56e5aefa"},
    "web/src/App.vue": {"code": "c1573e90"},
    "web/src/contracts/I_ArrowControl.ts": {"unit": "interface:I_ArrowControl", "code": "7ee985ad"},
    "web/src/kavana/images.ts": {"code": "f624d620"},
    "web/src/kavana/server.ts": {"code": "c4be71ac"},
    "web/src/kavana/signals.ts": {"code": "9063cf59"},
    "web/src/layout/AppLayout.vue": {"unit": "site", "code": "c6983393"},
    "web/src/library/Button.vue": {"unit": "site", "code": "7cd05366"},
    "web/src/library/Footer.vue": {"unit": "site", "code": "302efbd1"},
    "web/src/library/Heading.vue": {"unit": "site", "code": "da0fbb74"},
    "web/src/library/Hero.vue": {"unit": "site", "code": "638ff267"},
    "web/src/library/Navbar.vue": {"unit": "site", "code": "da87cc4b"},
    "web/src/library/TextBlock.vue": {"unit": "site", "code": "1098ce3c"},
    "web/src/main.ts": {"code": "11ce9c51"},
    "web/src/pages/About.vue": {"unit": "page:About", "code": "ebdbaf5c"},
    "web/src/pages/Home.vue": {"unit": "page:Home", "code": "d986ca33"},
    "web/src/router.ts": {"unit": "site", "code": "f4aa58ca"},
    "web/src/theme.css": {"unit": "site", "code": "ec358723"},
    "web/src/webparts/Arrows.vue": {"unit": "webpart:Arrows", "code": "badde4b5"},
    "web/src/webparts/Banana.vue": {"unit": "webpart:Banana", "code": "16085719"},
    "web/tsconfig.app.json": {"code": "01c72f20"},
    "web/tsconfig.json": {"code": "f108791f"},
    "web/tsconfig.node.json": {"code": "36db6164"},
    "web/vite.config.ts": {"code": "c6ca427e"}
  }
}
`;
const OLD_EFFORT = { 'site': 2, 'page:Home': 1, 'page:About': 1, 'interface:I_ArrowControl': 1, 'webpart:Banana': 3, 'webpart:Arrows': 3 };
function oldBanana() { const to = newFolder(); fs.cpSync(BUILT, to, { recursive: true }); put(to, { 'app/kavana-map.json': OLD_MAP }); return to; }

section('a project that 0.2 built: nothing to build changes nothing, and its fingerprints stay (A2, B5)');
try {
  const old = oldBanana();
  const app = snapshot(path.join(old, 'app')), src = snapshot(path.join(old, 'src'));
  const out = next(old);
  is(out, step(out) === 'DONE: nothing to build. The code that was recorded matches the source.', 'B5: the project has nothing to build, and gets no step');
  ok(snapshot(path.join(old, 'app')) === app && snapshot(path.join(old, 'src')) === src && !there(old, 'app/FRAME.md'), 'B5: no byte of the code or the source changed, and it gets no FRAME.md');
  const extra = oldBanana();
  put(extra, { 'app/api/extra.py': 'print("hello")\n' });
  const seen = run(extra, 'verify').out, told = next(extra);
  is(told, seen.includes('api/extra.py') && step(told).startsWith('DONE: nothing to build.') && told.includes('api/extra.py'), 'B5, A4: a new file in an old project is named by verify and by next, and makes no step');
  const r = run(old, 'record');
  is(r.out + r.err, r.code === 0 && r.out.startsWith('recorded 6 units · source b78af67a · the code of 31 clauses'), 'A2: record passes with the fingerprints that 0.2 made');
  const was = JSON.parse(OLD_MAP), now = JSON.parse(read(old, 'app/kavana-map.json'));
  const moved = [].concat(
    Object.keys(was.units).filter((id) => !now.units[id] || now.units[id].source !== was.units[id].source || now.units[id].contract !== was.units[id].contract),
    Object.keys(was.clauses).filter((ad) => !now.clauses[ad] || now.clauses[ad].source !== was.clauses[ad].source || now.clauses[ad].code !== was.clauses[ad].code),
    Object.keys(was.files).filter((f) => !now.files[f] || now.files[f].code !== was.files[f].code));
  ok(!moved.length && Object.keys(now.clauses).length === Object.keys(was.clauses).length, 'A2: no fingerprint of a unit, a clause or a file moved: ' + (moved.join(', ') || 'none'));
} catch (e) { crashed(e); }

section('a change to a project that 0.2 built: the site writes FRAME.md from the code (A3, B1, B2, B5)');
try {
  const old = oldBanana();
  put(old, { 'app/web/src/kavana/rules.json': '{ "stale": true }\n', 'app/api/kavana/entry.json': '{ "stale": true }\n' });
  edit(old, 'src/site.kav', 'Because every new language needs a silly first program.', 'Because a banana makes people smile.');
  let out = onward(old, OLD_EFFORT), a = agentsOf(out);
  is(out, step(out).startsWith('STEP: BUILD THE FRAME') && names(a) === 'kavana-builder-3 site', 'B1, B2: with no FRAME.md the site is built first, by kavana-builder-3 alone');
  ok(!!a[0] && a[0].text.includes('The code stands. Write FRAME.md from it, and name under FILES every file that belongs to the site and to no other unit. Change no code except what the work order names.'),
    'B2: its work is to write FRAME.md from the code that stands');
  ok(!read(old, 'app/web/src/kavana/rules.json').includes('stale') && !read(old, 'app/api/kavana/entry.json').includes('stale'), 'B5: the files of rules and of entries that are there are written again from the source');
  const map = JSON.parse(read(old, 'app/kavana-map.json'));
  put(old, { 'app/FRAME.md': S('# The frame of BananaDisco', '', '## Commands', 'install: npm install --prefix web', 'build: npm run build --prefix web', 'open: http://localhost:5173', '') });
  fs.writeFileSync(a[0].answer, S('FILES', ...Object.entries(map.files).filter(([, e]) => !e.unit).map(([f]) => 'app/' + f), ''));
  out = next(old); a = agentsOf(out);
  is(out, names(a) === 'kavana-builder-1 page:About', 'then the page that changed is built');
  edit(old, 'app/web/src/pages/About.vue', 'Because every new language needs a silly first program.', 'Because a banana makes people smile.');
  fs.writeFileSync(a[0].answer, S('FILES', 'app/web/src/pages/About.vue', ''));
  out = next(old);
  is(out, step(out).startsWith('STEP: THE BUILD OF THE TECHNOLOGY') && out.includes('    npm run build --prefix web'), 'the commands of its new FRAME.md are run');
  out = next(old, '--ok');
  if (step(out).startsWith('STEP: CHECK ')) out = next(old, '--ok');
  is(out, step(out).startsWith('DONE: the build is recorded') && /FRAME +site +kavana-builder-3 +FRAME\.md written from the code/.test(out), 'B2: DONE says that FRAME.md was written from the code');
  ok(JSON.parse(read(old, 'app/kavana-map.json')).files['web/package.json'].unit === 'site', 'A3: a file of the old code that had no unit is the site\'s once its report names it');
} catch (e) { crashed(e); }

section('another technology for a project that 0.2 built (B4)');
try {
  const o = oldBanana();
  const app = snapshot(path.join(o, 'app'));
  edit(o, 'src/site.kav', '@vue @python @tailwind', '@react @python @tailwind');
  const out = onward(o, OLD_EFFORT);
  is(out, step(out) === 'STEP: A NEW FOLDER FOR THE NEW TECHNOLOGY' && out.includes('@vue @python @tailwind') && out.includes('@react'),
    'B4: a project of 0.2 was built with Vue, Python and Tailwind, so another frontend asks for a new folder');
  ok(snapshot(path.join(o, 'app')) === app, 'B4: and its code stays as it was');
} catch (e) { crashed(e); }

// ------------------------------------------------------------------------------------------------ smaller things
section('two technologies of one side, two @auth and two @effort (F1)');
try {
  const two = folder({ 'src/site.kav': S('@vue @react', 'website Two {', '    page Home at "/" { }', '}', '', '@sqlite @postgres', 'database Store {', '    table Items "Things." {', '        title: text "The name of the thing."', '    }', '}', '') });
  const r = run(two, 'check');
  is(r.out, r.code === 0 && r.out.includes('warning K031  @react and @vue both set the frontend. The first one, @vue, fills it, and both are passed to the builders.') && /warning K031 {2}@postgres and @sqlite both set the engine/.test(r.out),
    'F1: two technologies of one side are a warning, and the first one fills it');
  const b = run(two, 'brief', 'site').out;
  is(b, b.includes('\n@vue @react\n') && b.includes('database Store: @sqlite @postgres'), 'F1: all of them are passed to the builder of the site');
  const twice = folder({ 'src/site.kav': S('website Twice {', '    @auth', '    @auth', '    page Home at "/" { }', '', '    @effort(1) @effort(2)', '    page About at "/about" { }', '}', '') });
  const t = run(twice, 'check');
  is(t.out, t.code === 1 && /error K031 {2}Who may open a page/.test(t.out) && /error K031 {2}@effort and @effort both set the effort/.test(t.out), 'F1: two @auth and two @effort stay errors');
} catch (e) { crashed(e); }

section('no warning of a missing side beside a technology that may be that side (F2)');
try {
  const source = S('website Bare {', '    page Home at "/" { }', '}', '', 'data Item {', '    title: text', '}', '', 'database Store {', '    table Items "Things." {', '        title: text "The name of the thing."', '    }', '}', '',
    'function addItem(item: Item) {', '    Items.add(item)', '}', '');
  const bare = run(folder({ 'src/site.kav': source }), 'check').out;
  const said = bare.split('\n').filter((l) => /warning K40[01] /.test(l));
  is(bare, said.some((l) => l.includes(' K400 ')) && said.some((l) => l.includes(' K401 ')) && said.every((l) => (l.match(/@\w+/g) || []).length >= 2),
    'F2: with no technology, K400 and K401 are said, and neither names one language alone');
  const tech = run(folder({ 'src/site.kav': '@htmx\n' + source }), 'check').out;
  is(tech, !/ K40[01] /.test(tech), 'F2: beside a name of a technology (@htmx) neither is said');
} catch (e) { crashed(e); }

section('the names that must match');
try {
  const signIn = next(folder({ 'src/site.kav': S('@zig', 'website Locked {', '    @auth', '    page Private at "/p" { }', '}', '') }));
  is(signIn, step(signIn).startsWith('STEP: REVIEW') && !/SIGN-IN IS NOT BUILT/.test(signIn), 'sign-in stops nothing, also in a technology that the tool has no pieces for: the review follows');
  const scaffold = run(folder({ 'src/site.kav': SITE }), 'scaffold');
  ok(scaffold.code !== 0 && scaffold.err.includes('unknown command: scaffold'), 'there is no command scaffold');
  const all = SAID.join('\n');
  ok(!/THERE IS NO TECHNOLOGY GUIDE|LEFT CODE THAT BELONGS TO NO UNIT|AND ITS MESSAGE NAMES NO FILE OF A UNIT/.test(all), 'the stops of the guide are gone');
  ok(!/^guide: /m.test(all), 'no agent is given a guide');
} catch (e) { crashed(e); }

console.log('\n' + passes + ' ok, ' + failures + ' failed');
console.log(failures ? failures + ' FAILURE(S)' : 'ALL PASSED');
process.exit(failures ? 1 : 0);
