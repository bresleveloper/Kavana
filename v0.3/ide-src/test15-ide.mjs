// The Plan tab of the pages of `kavana ide`. For a project of existing code it says what is planned: what the Kavana files
// say and the code does not do yet, against what the mapping says was built. For a sample site the tab is as it was.
// The tool is KAVANA_TOOL, or else the one of the plugin. The page is built here from the sources, next to a copy of the tool.
// A page is run without a browser: its own script, with as much of a document as it asks for.
// The last line is `N FAILURE(S)` or `ALL PASSED`, and the exit code is 1 when a check failed.
import fs from 'node:fs';
import vm from 'node:vm';
import os from 'node:os';
import path from 'node:path';
import util from 'node:util';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const TOOL = path.resolve(process.env.KAVANA_TOOL || path.join(dir, '..', '..', 'claude-plugin', 'tool', 'kavana.mjs'));

// ------------------------------------------------------------------------------------------------ the helpers
let failures = 0, passes = 0;
function ok(cond, msg) { if (!cond) { failures++; console.log('  FAIL: ' + msg); } else { passes++; console.log('  ok: ' + msg); } }
function section(t) { console.log('\n=== ' + t); }
function crashed(e) { failures++; console.log('  FAIL: a check crashed: ' + (e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : e)); }
const J = (s) => JSON.stringify(s);
function same(label, got, want) {
  const good = util.isDeepStrictEqual(got, want);
  if (good) return ok(true, label);
  const a = typeof got === 'string' ? got : J(got) || 'undefined', b = typeof want === 'string' ? want : J(want) || 'undefined';
  let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++;
  ok(false, label + '\n      GOT    ' + J(a.slice(Math.max(0, i - 40), i + 120)) + '\n      WANTED ' + J(b.slice(Math.max(0, i - 40), i + 120)));
}
// a check that the others stand on: with no sense in going on without it
function need(cond, msg) { ok(cond, msg); if (!cond) throw new Error('the checks of this part stand on that one'); }

const TMP = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'kavana-test15-ide-')));
process.on('exit', () => fs.rmSync(TMP, { recursive: true, force: true }));

// the tool with the page next to it, as in the plugin
const KIT = path.join(TMP, 'tool');
fs.mkdirSync(KIT);
fs.copyFileSync(TOOL, path.join(KIT, 'kavana.mjs'));
const made = spawnSync(process.execPath, [path.join(dir, 'build.mjs'), path.join(KIT, 'ide.html')], { encoding: 'utf8', timeout: 120000 });

let folders = 0, answers = 0;
function put(root, files) {
  for (const [name, text] of Object.entries(files)) { const f = path.join(root, name); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text, 'utf8'); }
}
function folder(files) { const root = path.join(TMP, 'p' + (++folders)); fs.mkdirSync(root); put(root, files); return root; }
const read = (root, name) => fs.readFileSync(path.join(root, name), 'utf8');
function tool(root, args) {
  const r = spawnSync(process.execPath, [path.join(KIT, 'kavana.mjs'), ...args, '--dir', root, '--date', '2026-12-22'], { encoding: 'utf8', timeout: 120000, env: { ...process.env, KAVANA_HOME: path.join(TMP, 'home') } });
  return { code: r.status, out: r.stdout || '', err: r.stderr || '' };
}
// a file with the answer of an agent
function answerFile(a) { const f = path.join(TMP, 'answer-' + (++answers) + '.json'); fs.writeFileSync(f, J(a)); return f; }
// the review of a made-up agent: an intent line for every description that waits. intents: { address: its line }
function review(root, intents = {}) {
  const request = tool(root, ['review', 'request']).out;
  const source = /"source": "([0-9a-f]+)"/.exec(request), about = /"about": "(changes|project)"/.exec(request);
  const waiting = (request.split('\nWAITING (')[1] || '').split('\n\n')[0];
  const descriptions = [...waiting.matchAll(/^ {2}(d\d+) +\S+, line \d+ +(\S+)/gm)].map((m) => ({ id: m[1], intent: intents[m[2]] || 'Say what the code does.' }));
  return tool(root, ['review', 'apply', answerFile({ source: source ? source[1] : 'none', about: about ? about[1] : undefined, verdict: 'ready', summary: 'Their blog.', descriptions, findings: [] })]);
}
const stageOne = (root) => / · 0 errors · /.test(tool(root, ['check']).out);
// changes the Kavana file of a project, and says so when nothing changed
function write(root, change) {
  const was = read(root, 'kavana/site.kav'), now = change(was);
  need(now !== was, 'the Kavana file is changed');
  put(root, { 'kavana/site.kav': now });
  need(stageOne(root), '... and stage 1 passes');
}
const OPEN_TAG = '<script type="application/json" id="kavanaProject">';
// the two pages that `kavana ide` writes of the project as it is now
function pages(root) {
  const r = tool(root, ['ide']);
  need(r.code === 0 && r.err === '', 'ide writes the two pages ' + J([r.code, r.err]));
  const of = (view) => {
    const html = read(root, '.kavana/ide/' + view + '-review.html');
    const from = html.indexOf(OPEN_TAG) + OPEN_TAG.length;
    return { html, data: JSON.parse(html.slice(from, html.indexOf('</script>', from))) };
  };
  return { after: of('after'), before: of('before') };
}

// ------------------------------------------------------------------------------------------------ a page without a browser
// Each element that the script asks for is made when it is first asked for, and is the same one from then on. Nothing is
// parsed: what the script writes into innerHTML stays a text, and that text is what the checks read.
function element() {
  const kids = new Map(), listeners = {}, classes = new Set();
  const el = {
    innerHTML: '', textContent: '', value: '', className: '', title: '', hidden: false, dir: '', dataset: {},
    scrollTop: 0, scrollLeft: 0, scrollHeight: 0, clientWidth: 420, clientHeight: 600, offsetWidth: 100, offsetHeight: 20,
    selectionStart: 0, selectionEnd: 0,
    style: { setProperty() {}, getPropertyValue: () => '' },
    classList: {
      add: (...c) => c.forEach((x) => classes.add(x)), remove: (...c) => c.forEach((x) => classes.delete(x)), contains: (c) => classes.has(c),
      toggle: (c, on) => { const put = on === undefined ? !classes.has(c) : !!on; if (put) classes.add(c); else classes.delete(c); return put; }
    },
    querySelector: (s) => { if (!kids.has(s)) kids.set(s, element()); return kids.get(s); },
    querySelectorAll: () => [],
    addEventListener: (type, fn) => { (listeners[type] = listeners[type] || []).push(fn); },
    removeEventListener() {},
    fire: (type, e) => (listeners[type] || []).forEach((fn) => fn.call(el, { preventDefault() {}, stopPropagation() {}, ...e })),
    insertAdjacentHTML: (at, html) => { el.innerHTML = at === 'afterbegin' ? html + el.innerHTML : el.innerHTML + html; },
    appendChild() {}, remove() {}, focus() {}, blur() {}, select() {}, setAttribute() {}, removeAttribute() {}, getAttribute: () => null,
    setPointerCapture() {}, scrollIntoView() {}, closest: () => null, matches: () => false, contains: () => false,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 168, height: 21, right: 168, bottom: 21 }),
    setSelectionRange: (s, e) => { el.selectionStart = s; el.selectionEnd = e === undefined ? s : e; },
    setRangeText: (text, s, e) => { el.value = el.value.slice(0, s) + text + el.value.slice(e); el.selectionStart = el.selectionEnd = s + text.length; }
  };
  return el;
}
const AUX = ['preview', 'map', 'review', 'brief', 'plan', 'guide'];
// Runs the script of a page with the built-in editor (?lite), which needs no network.
function openPage(html) {
  const project = /<script type="application\/json" id="kavanaProject">([\s\S]*?)<\/script>/.exec(html)[1];
  const at = html.indexOf('<script>\n(function () {\n');
  const script = html.slice(at + '<script>\n'.length, html.indexOf('\n</script>', at));
  const root = element();
  const tabs = AUX.map((name) => { const t = element(); t.dataset.aux = name; return t; });
  const timers = new Map(); let timer = 0;
  const document = {
    querySelector: root.querySelector,
    querySelectorAll: (s) => s === '.atab' ? tabs : [],
    getElementById: (id) => id === 'kavanaProject' ? { textContent: project } : root.querySelector('#' + id),
    createElement: () => element(), addEventListener() {}, execCommand: () => false, activeElement: null,
    documentElement: element(), body: element(), head: element()
  };
  vm.runInContext(script, vm.createContext({
    document, window: { addEventListener() {}, matchMedia: () => ({ matches: false }), innerWidth: 1400, innerHeight: 900 },
    navigator: { onLine: false }, location: { search: '?lite' }, localStorage: { getItem: () => null, setItem() {} },
    getComputedStyle: () => ({ getPropertyValue: () => '' }), URLSearchParams, console,
    setTimeout: (fn) => { timers.set(++timer, fn); return timer; }, clearTimeout: (id) => { timers.delete(id); }
  }), { filename: 'page.js' });
  return {
    el: (s) => document.querySelector(s),
    flush: () => { for (let round = 0; round < 5 && timers.size; round++) { const due = [...timers.values()]; timers.clear(); due.forEach((fn) => fn()); } },
    // opens the Plan tab, and gives what stands in it
    plan() { tabs[AUX.indexOf('plan')].fire('click'); return this.el('#auxPlan').innerHTML; }
  };
}
// an edit in the editor of a page: the file is opened by its tab, its text is changed, and the timers of the page run
function edit(page, file, change) {
  page.el('#tabs').fire('click', { target: { closest: (s) => s === '.tab' ? { dataset: { file } } : null } });
  const ta = page.el('#editor').querySelector('.le-ta'), was = ta.value, now = change(was);
  need(now !== was, 'the text of ' + file + ' in the page is changed');
  ta.value = now;
  ta.fire('input', { inputType: 'insertReplacementText' });
  page.flush();
}

// ------------------------------------------------------------------------------------------------ what stands in the tab
const plain = (html) => html.replace(/<[^>]*>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
// the parts that the tab lists, as "new page:Reports", in the order of these words
const partsOf = (html) => [...html.matchAll(/<span class="tag tag-[\w-]+">([^<]*)<\/span><span class="uid">([^<]*)<\/span>/g)].map((m) => m[1] + ' ' + m[2]).sort();
const blockOf = (html, id) => html.split('<div class="plan-item">').slice(1).find((x) => x.includes('<span class="uid">' + id + '</span>')) || '';
const countOf = (page) => page.el('#planCount').hidden ? 0 : Number(page.el('#planCount').textContent);
const statusOf = (page) => page.el('#sbBuild').textContent;
const NOTHING = 'Nothing is planned.', ALL_THERE = 'The code has all that the Kavana files say.', REST = 'The rest is in the code.';
const NOTE = 'This tab compares the Kavana files with the code as it was mapped. Nothing is built from this page.';
const IN_THE_OTHER_PAGE = 'What is planned stands in the page after the review.';
const NOT_MAPPED = 'The code is not mapped to the end yet, so this tab does not say what is planned.';
// nothing of a build: no button, no work order, no effort
function noBuild(label, page, tab) {
  const found = /id="planBuild"|id="planCopy"|class="wo"|work order|effort|>Build</i.exec(tab);
  ok(!found && page.el('#btnBuild').hidden === true && page.el('#btnCopy').hidden === true, label + ': no Build, no work order and no effort ' + J(found && found[0]));
}

// ------------------------------------------------------------------------------------------------ a small app of existing code
const S = (...lines) => lines.join('\n');
const EXISTING = { kavana: '0.1', source: 'kavana', code: 'existing', output: '.', leave: [], commands: [] };
const APP = {
  'app/blog.py': S('from flask import Flask, redirect, render_template, request', '', 'from db import get_db', '',
    'app = Flask(__name__)', 'app.config["SECRET_KEY"] = "dev-only-secret-7421"', '', '',
    '@app.route("/")', 'def index():', '    posts = get_db().execute("SELECT * FROM post ORDER BY id DESC").fetchall()', '    return render_template("index.html", posts=posts)', '', '',
    '@app.route("/create", methods=["POST"])', 'def create():', '    title = request.form["title"]', '    if not title:', '        return "Title is required.", 400',
    '    db = get_db()', '    db.execute("INSERT INTO post (title) VALUES (?)", (title,))', '    db.commit()', '    return redirect("/")', '', '',
    '@app.route("/<int:id>/delete", methods=["POST"])', 'def delete(id):', '    db = get_db()', '    db.execute("DELETE FROM post WHERE id = ?", (id,))', '    db.commit()', '    return redirect("/")', ''),
  'app/templates/index.html': S('<!doctype html>', '<title>Blog</title>', '<link rel="stylesheet" href="/static/style.css">', '<h1>Posts</h1>',
    '<form action="/create" method="post">', '  <input name="title">', '  <button>Add</button>', '</form>',
    '<ul>', '  {% for post in posts %}', '    <li>{{ post["title"] }}', '      <form action="/{{ post[\'id\'] }}/delete" method="post"><button>Delete</button></form>', '    </li>', '  {% endfor %}', '</ul>', ''),
  'app/schema.sql': S('DROP TABLE IF EXISTS post;', '', 'CREATE TABLE post (', '  id INTEGER PRIMARY KEY AUTOINCREMENT,', '  title TEXT NOT NULL', ');', ''),
  'app/static/style.css': S('body { font-family: sans-serif; margin: 2em auto; max-width: 40em; }', 'h1 { color: #333; }', '')
};
const KAV = S('@vue @python @tailwind', 'website Blog {', '    page Home at "/" {',
  '        webpart({ human: "every post with its title, the newest first, and a button that deletes it" })', '        webpart({ human: "a form that adds a post" })', '    }', '}',
  '@sqlite', 'database Data {', '    table Posts {', '        title: text', '    }', '}',
  'function createPost(title: text) {', '    "refuse an empty title"', '    "add the post, then show the list"', '}',
  'function deletePost(id: number) {', '    "delete the post with this id"', '}', '');
// the answer of a made-up mapper: where the code of each description is
const PLACES = {
  clauses: {
    'page:Home/webpart:1': ['app/blog.py:9-12', 'app/templates/index.html:9-15'],
    'page:Home/webpart:2': ['app/templates/index.html:5-8'],
    'database:Data/engine': ['app/blog.py:3', 'app/schema.sql:1'],
    'table:Posts/column:title': ['app/schema.sql:3-6'],
    'function:createPost/line:1': ['app/blog.py:15-19'],
    'function:createPost/line:2': ['app/blog.py:20-23'],
    'function:deletePost/line:1': ['app/blog.py:26-31']
  },
  left: [
    { at: 'app/blog.py:1', why: 'plumbing', says: 'Imports.' },
    { at: 'app/blog.py:5-6', why: 'setup', says: 'Starts the app.' },
    { at: 'app/templates/index.html:1-4', why: 'plumbing', says: 'The head of the page.' },
    { at: 'app/static/style.css', why: 'style', says: 'The look of the page.' }
  ],
  gaps: []
};
// what somebody plans, written straight into the Kavana file
const NEW_PAGE = '    page Reports at "/reports" {\n        webpart({ human: "how many posts there are" })\n    }\n';
const NEW_TABLE = '    table Tags {\n        name: text\n    }\n';
const NEW_FUNCTION = 'function countPosts() {\n    "count the posts"\n}\n';
const DELETE_POST = /function deletePost\([^)]*\) \{[\s\S]*?\n\}\n/;
const PLANNED = ['changed function:createPost', 'new function:countPosts', 'new page:Reports', 'new table:Tags', 'removed function:deletePost'];

section('one app, mapped once: places, a review, record');
let BASE = null;
try {
  need(made.status === 0, 'the page is built from the sources ' + J((made.stderr || '').slice(0, 300)));
  const root = folder({ ...APP, 'kavana.json': J(EXISTING), 'kavana/site.kav': KAV });
  const placed = tool(root, ['places', answerFile(PLACES)]);
  const reviewed = review(root, { 'page:Home/webpart:2': 'A form that adds a post with {createPost}.' });
  const recorded = tool(root, ['record']);
  need(placed.code === 0 && reviewed.code === 0 && recorded.code === 0 && fs.existsSync(path.join(root, 'kavana', 'kavana-map.json')),
    'the app is mapped ' + J([placed.out.slice(-200), reviewed.err, recorded.err]));
  BASE = root;
} catch (e) { crashed(e); }
// every case works on a copy of the mapped app
function copy() {
  if (!BASE) throw new Error('there is no mapped app');
  const root = path.join(TMP, 'p' + (++folders));
  fs.cpSync(BASE, root, { recursive: true });
  return root;
}

section('nothing is planned: the data of both pages, and the tab');
try {
  const root = copy(), { after, before } = pages(root);
  const map = JSON.parse(read(root, 'kavana/kavana-map.json')), kept = JSON.parse(read(root, '.kavana/built-source.json'));
  const built = after.data.built || { units: {} };
  same('after: built holds the units, and nothing else', Object.keys(after.data.built || {}), ['units']);
  same('... those of the mapping', Object.keys(built.units).sort(), Object.keys(map.units).sort());
  ok(Object.entries(map.units).every(([id, u]) => !!built.units[id] && built.units[id].hash === u.source && built.units[id].contract === u.contract), '... each with its fingerprints');
  const clauseOf = (address) => { const i = address.indexOf('/'), u = built.units[address.slice(0, i)]; return u && u.clauses[address.slice(i + 1)]; };
  ok(Object.entries(map.clauses).every(([ad, c]) => !!clauseOf(ad) && clauseOf(ad).hash === c.source), '... and every clause with its own');
  same('... and with the text that this machine keeps of it', (clauseOf('function:createPost/line:1') || {}).text, kept['function:createPost/line:1'].text);
  same('before: built is there, and it is null', [before.data.view, 'built' in before.data, before.data.built], ['before', true, null]);

  const page = openPage(after.html), tab = page.plan(), text = plain(tab);
  ok(text.includes(NOTHING) && text.includes(ALL_THERE), 'the tab says that nothing is planned ' + J(text));
  ok(text.includes(NOTE), '... and what it compares');
  same('... and lists no part', partsOf(tab), []);
  noBuild('nothing planned', page, tab);
  same('the Plan tab has no count', countOf(page), 0);
  same('the status bar', statusOf(page), 'Nothing planned');

  // what was built comes from the mapping, not from the source that the page shows: an edit in the page is planned at once
  edit(page, 'site.kav', (t) => t.replace('refuse an empty title', 'refuse a title that is too long'));
  const edited = page.plan();
  same('an edit in the page: one part, changed', partsOf(edited), ['changed function:createPost']);
  ok(plain(edited).includes('1 of 6 parts are not in the code yet'), '... 1 of 6 ' + J(plain(edited).slice(0, 80)));
  same('... a count of 1 at the tab', countOf(page), 1);
  same('... and in the status bar', statusOf(page), '1 planned');
  page.el('#btnReset').fire('click');
  ok(plain(page.plan()).includes(NOTHING) && countOf(page) === 0, 'the page put back as it was made: nothing is planned again');
} catch (e) { crashed(e); }

section('a plan: a new page, a new table, a new function, a changed line and a function that is taken out');
try {
  const root = copy();
  write(root, (t) => t.replace('website Blog {\n', 'website Blog {\n' + NEW_PAGE).replace('database Data {\n', 'database Data {\n' + NEW_TABLE)
    .replace('refuse an empty title', 'refuse a title that is empty or only spaces').replace(DELETE_POST, '') + NEW_FUNCTION);
  const { after, before } = pages(root);
  const map = JSON.parse(read(root, 'kavana/kavana-map.json'));
  same('after: built is what the mapping says, not what the files say', Object.keys((after.data.built || { units: {} }).units).sort(), Object.keys(map.units).sort());
  same('before: built is null', before.data.built, null);

  const page = openPage(after.html), tab = page.plan(), text = plain(tab);
  same('the parts that are planned: no site (its list of pages) and no database (its list of tables)', partsOf(tab), PLANNED);
  ok(text.includes('5 of 9 parts are not in the code yet') && text.includes(REST), 'how many of how many, and the rest is in the code ' + J(text.slice(0, 100)));
  ok(text.includes(NOTE), 'the note says what the tab compares');
  ok(!text.includes(NOTHING), 'and it does not say that nothing is planned');
  ok(!/blocked|stage 2/i.test(text), 'planned words that no review has read block nothing here ' + J(text.slice(0, 120)));
  same('a count of 5 at the tab', countOf(page), 5);
  const changed = blockOf(tab, 'function:createPost');
  ok(changed.includes('<span class="ck">[line:1]</span>') && /<span class="was">[^<]*refuse an empty title/.test(changed) && changed.includes('refuse a title that is empty or only spaces'),
    'the changed line: what it was, and what it is now ' + J(plain(changed)));
  ok(blockOf(tab, 'page:Reports').includes('data-file="site.kav"'), 'a click on a new part goes to its place');
  noBuild('a plan', page, tab);

  const early = openPage(before.html), earlier = early.plan();
  ok(plain(earlier).includes(IN_THE_OTHER_PAGE), 'before the review: the tab says where the plan stands ' + J(plain(earlier)));
  same('... lists no part', partsOf(earlier), []);
  ok(!plain(earlier).includes(NOTHING) && !plain(earlier).includes(NOT_MAPPED), '... and does not say that nothing is planned, nor that the code is not mapped');
  noBuild('before the review', early, earlier);
  same('... with no count at the tab', countOf(early), 0);
  ok(!/\d+ (units? to build|planned)/.test(statusOf(early)), '... and no number in the status bar ' + J(statusOf(early)));

  // the planned words are reviewed: the source checks, so the status bar speaks of the plan
  need(review(root).code === 0, 'the planned words get their review');
  const again = openPage(pages(root).after.html), reviewed = again.plan();
  same('reviewed: the same five parts', partsOf(reviewed), PLANNED);
  same('... the same count', countOf(again), 5);
  same('... and the status bar', statusOf(again), '5 planned');
} catch (e) { crashed(e); }

section('only the list of pages of the site is left out, not the site');
try {
  const root = copy();
  write(root, (t) => t.replace('website Blog {\n', 'website Blog {\n    theme {\n        primary: #ff0000\n    }\n' + NEW_PAGE));
  const page = openPage(pages(root).after.html), tab = page.plan(), site = blockOf(tab, 'site');
  same('a theme and a new page: the site and the page', partsOf(tab), ['changed site', 'new page:Reports']);
  ok(site.includes('<span class="ck">[theme]</span>') && !site.includes('[routes]'), 'the site has its theme, and not its list of pages ' + J(plain(site)));
  same('... a count of 2', countOf(page), 2);
} catch (e) { crashed(e); }

section('a contract that changed: nothing is checked again, for nothing is built');
try {
  const root = copy();
  write(root, (t) => t.replace('function createPost(title: text)', 'function createPost(title: text, draft: bool)'));
  const { after } = pages(root);
  // the control: a plan of a build would check the page that names this function again
  const box = vm.createContext({});
  vm.runInContext(['core1.js', 'core2.js', 'core3.js', 'core4.js'].map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n') + '\nglobalThis.K = { analyzeFolder, computePlan };', box, { filename: 'core.js' });
  const A = box.K.analyzeFolder(after.data.files, {}, { existing: true });
  const again = Array.from(box.K.computePlan(A, after.data.built).ripple, (r) => r.id);
  ok(again.includes('page:Home'), 'the control: a plan of a build would check page:Home again ' + J(again));
  const page = openPage(after.html), tab = page.plan();
  same('the tab lists the function alone', partsOf(tab), ['changed function:createPost']);
  ok(!/re-check|tag-recheck/.test(tab), '... and no re-check');
  same('... a count of 1', countOf(page), 1);
} catch (e) { crashed(e); }

section('only who may use a table with a REST API changed: the tab lists it, as `kavana plan` does');
try {
  const kav = KAV.replace('@sqlite\ndatabase Data {', '@restApi\n@sqlite\ndatabase Data {');
  need(kav !== KAV, 'the tables of the app have a REST API');
  const root = folder({ ...APP, 'kavana.json': J(EXISTING), 'kavana/site.kav': kav });
  const placed = tool(root, ['places', answerFile(PLACES)]);
  const reviewed = review(root, { 'page:Home/webpart:2': 'A form that adds a post with {createPost}.' });
  const recorded = tool(root, ['record']);
  need(placed.code === 0 && reviewed.code === 0 && recorded.code === 0, 'it is mapped ' + J([placed.out.slice(-200), reviewed.err, recorded.out.slice(-300)]));
  const mapped = JSON.parse(read(root, 'kavana/kavana-map.json')).units['table:Posts'];
  same('the mapping says who may use the table', mapped && mapped.who, 'everyone');
  write(root, (t) => t.replace('@restApi\n', '@restApi\n@auth\n'));
  const listed = tool(root, ['plan']).out;
  ok(/who may use it:\s+was:\s+everyone\s+now:\s+signed-in visitors/.test(listed), '`kavana plan` says it ' + J(listed.slice(0, 600)));
  const { after } = pages(root);
  same('the page knows who might use it when it was mapped', ((after.data.built || { units: {} }).units['table:Posts'] || {}).who, 'everyone');
  const page = openPage(after.html), tab = page.plan(), table = blockOf(tab, 'table:Posts');
  ok(partsOf(tab).includes('changed table:Posts'), 'the tab lists the table ' + J(partsOf(tab)));
  ok(table.includes('who may use it') && table.includes('<span class="was">everyone</span>') && table.includes('<span>signed-in visitors</span>'), '... with who it was, and who it is now ' + J(plain(table)));
  same('... as many at the tab as it lists', countOf(page), partsOf(tab).length);
} catch (e) { crashed(e); }

section('a project whose code is not mapped to the end');
try {
  const root = folder({ ...APP, 'kavana.json': J(EXISTING), 'kavana/site.kav': KAV });
  need(tool(root, ['places', answerFile(PLACES)]).code === 0, 'a mapping that has not come to its record');
  const { after, before } = pages(root);
  same('built is null in both pages', [after.data.built, before.data.built], [null, null]);
  const page = openPage(after.html), tab = page.plan();
  ok(plain(tab).includes(NOT_MAPPED), 'after the review: the tab says why it says nothing ' + J(plain(tab)));
  ok(!plain(tab).includes(NOTHING) && !plain(tab).includes(IN_THE_OTHER_PAGE), '... not that nothing is planned, and not that the other page says it');
  same('... lists no part', partsOf(tab), []);
  noBuild('not mapped', page, tab);
  same('... with no count at the tab', countOf(page), 0);
  const early = openPage(before.html), earlier = early.plan();
  ok(plain(earlier).includes(IN_THE_OTHER_PAGE), 'before the review: the tab says where the plan stands ' + J(plain(earlier)));
  same('... and lists no part', partsOf(earlier), []);
} catch (e) { crashed(e); }

section('a sample site: the Plan tab is as it was');
try {
  need(made.status === 0, 'the page is built from the sources');
  const page = openPage(fs.readFileSync(path.join(KIT, 'ide.html'), 'utf8'));
  let tab = page.plan(), text = plain(tab);
  ok(text.includes('Nothing to do.') && text.includes('The last build matches the source:'), 'as it opens: nothing to do ' + J(text.slice(0, 120)));
  ok(tab.includes('id="planBuild"') && page.el('#btnBuild').hidden !== true, '... with its Build button');
  ok(text.includes('The plan is computed by comparing fingerprints of the source with the last build.'), '... and its note');
  ok(!text.includes(NOTHING) && !text.includes(NOTE), '... and none of the words for existing code');
  same('... no count', countOf(page), 0);
  same('... the status bar', statusOf(page), 'Build is up to date');

  // a new page changes the list of pages of the site, and a site that is built is told of it
  edit(page, 'site.kav', (t) => t.replace(/(website \w+ \{\n)/, '$1    page Extra at "/extra" {\n        WebpartsCommon.Heading(text: "Extra")\n    }\n'));
  tab = page.plan(); text = plain(tab);
  same('a new page: the site and the page', partsOf(tab), ['changed site', 'new page:Extra']);
  ok(blockOf(tab, 'site').includes('<span class="ck">[routes]</span>'), '... the site with its list of pages');
  ok(/2 of \d+ units need work/.test(text), '... 2 units need work ' + J(text.slice(0, 80)));
  ok(tab.includes('class="wo"') && tab.includes('# WORK ORDER') && tab.includes('id="planCopy"') && tab.includes('id="planBuild"') && /effort \d/.test(tab), '... with the work order, the effort and the buttons');
  same('... a count of 2', countOf(page), 2);
  same('... and the status bar', statusOf(page), '2 units to build');

  // a changed contract has the units that depend on it checked again
  edit(page, 'banana.kav', (t) => t.replace('pressUp(duration: ms)', 'pressUp(duration: ms, force: number)'));
  tab = page.plan();
  ok(tab.includes('<span class="tag tag-recheck">re-check</span>'), 'a signal that changed: its webparts are checked again ' + J(partsOf(tab)));
} catch (e) { crashed(e); }

console.log('\n' + passes + ' ok, ' + failures + ' failed');
console.log(failures ? failures + ' FAILURE(S)' : 'ALL PASSED');
process.exit(failures ? 1 : 0);
