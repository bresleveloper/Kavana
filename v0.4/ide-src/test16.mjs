// Kavana for existing code, a plan that waits: kavana next --build. --build none has the Kavana files follow the code and
// builds nothing of what is planned (what the Kavana files say and the code does not do yet). --build <unit>,<unit> builds only
// these parts and what they need. Made-up agents write the files that the real ones would write (as in test8.mjs, and test10.mjs
// for areas). The tool is KAVANA_TOOL, or else the one of the plugin (node build-cli.mjs <folder> builds it). The last line is
// `N FAILURE(S)` or `ALL PASSED`, and the exit code is 1 when a check failed.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const TOOL = fs.realpathSync(path.resolve(process.env.KAVANA_TOOL || path.join(dir, '..', '..', 'claude-plugin', 'tool', 'kavana.mjs')));

// ------------------------------------------------------------------------------------------------ the helpers
let failures = 0, passes = 0;
function ok(cond, msg) { if (!cond) { failures++; console.log('  FAIL: ' + msg); } else { passes++; console.log('  ok: ' + msg); } }
function section(t) { console.log('\n=== ' + t); }
function crashed(e) { failures++; console.log('  FAIL: a check crashed: ' + (e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : e)); }
const S = (...lines) => lines.join('\n');
const J = (s) => JSON.stringify(s);
// the same value whatever the order of the keys
const canon = (x) => JSON.stringify(x, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((n) => [n, v[n]])) : v));
// a text against the text that it must be, with the first place where they differ
function same(label, got, want) {
  if (got === want) return ok(true, label);
  let i = 0; while (i < got.length && i < want.length && got[i] === want[i]) i++;
  const line = (t) => t.slice(0, i).split('\n').length;
  ok(false, label + '\n      first difference at line ' + line(got) + ': GOT ' + J(got.slice(Math.max(0, i - 40), i + 100)) + '\n                              WANTED ' + J(want.slice(Math.max(0, i - 40), i + 100)));
}

const TMP = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'kavana-test16-'));
process.on('exit', () => fs.rmSync(TMP, { recursive: true, force: true }));
let folders = 0;
function put(root, files) {
  for (const [name, text] of Object.entries(files)) { const f = path.join(root, name); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text, 'utf8'); }
}
function folder(files) { const root = path.join(TMP, 'p' + (++folders)); fs.mkdirSync(root); put(root, files); return root; }
const read = (root, name) => fs.readFileSync(path.join(root, name), 'utf8');
const there = (root, name) => fs.existsSync(path.join(root, name));
function edit(root, name, from, to) {
  const was = read(root, name);
  if (!was.includes(from)) throw new Error('not in ' + name + ': ' + from);
  put(root, { [name]: was.replace(from, to) });
}
function tool(root, ...args) {
  const r = spawnSync(process.execPath, [TOOL, ...args, '--dir', root, '--date', '2026-12-22'], { encoding: 'utf8', timeout: 120000,
    env: { ...process.env, KAVANA_HOME: path.join(TMP, 'home'), CLAUDE_CODE_EFFORT_LEVEL: '', CLAUDE_CODE_SUBAGENT_MODEL: '' } });
  return { code: r.status, out: r.stdout || '', err: r.stderr || '' };
}
// every file and folder under root with the hash of its bytes; leave: the names at the top that are left out
function snapshot(root, leave = []) {
  const got = [];
  (function walk(at) {
    for (const e of fs.readdirSync(path.join(root, at), { withFileTypes: true })) {
      const name = at ? at + '/' + e.name : e.name, full = path.join(root, name);
      if (leave.includes(name)) continue;
      if (e.isDirectory()) { got.push(name + '/'); walk(name); }
      else got.push(name + ' ' + crypto.createHash('sha1').update(fs.readFileSync(full)).digest('hex'));
    }
  })('');
  return got.sort().join('\n');
}
const codeOf = (root) => snapshot(root, ['kavana', '.kavana', '.claude', 'kavana.json', '.gitignore']);
const slash = (p) => p.replace(/\\/g, '/');
const CMD = (root, rest) => 'node "' + slash(TOOL) + '" ' + rest + ' --dir "' + slash(root) + '"';
const first = (out) => out.split('\n')[0];
const lastLine = (out) => out.trimEnd().split('\n').pop();
const said = (r) => r.out + r.err;
const inFile = (text, re) => { const m = re.exec(text); if (!m) throw new Error('not found ' + re + ' in ' + J(text.slice(0, 600))); return m[1]; };
// the arguments of the command that the output ends with
function command(out) {
  const all = [...out.matchAll(/^node "[^"]+" (.*?) --dir "[^"]*"$/gm)];
  if (!all.length) throw new Error('no command in ' + J(out));
  return all[all.length - 1][1].split(' ');
}

// ------------------------------------------------------------------------------------------------ the made-up agents
// the file that the step names, what the mapper answers into, the reviewer and the checker
const requestOf = (out) => fs.readFileSync(inFile(out, /request: (.*\.md)$/m), 'utf8');
const answerMap = (out, answer) => fs.writeFileSync(inFile(requestOf(out), /^answer:       (.*)$/m), J(answer));
function reviewer(out, findings = []) {
  const request = requestOf(out), about = /"about": "(\w+)"/.exec(request);
  fs.writeFileSync(inFile(out, /^answer: (.*)$/m), J({ source: inFile(request, /"source": "([0-9a-f]+)"/), ...(about ? { about: about[1] } : {}), verdict: 'ready', summary: 'A list of tools.',
    descriptions: [...request.matchAll(/^ {2}([de]\d+) /gm)].map((m) => ({ id: m[1], intent: 'Say what the code does.' })), findings }));
}
const sheetPaths = (out) => [...out.matchAll(/sheet: (.*\.md)$/gm)].map((m) => m[1]);
const checker = (out) => { for (const f of sheetPaths(out)) fs.writeFileSync(f.replace(/\.md$/, '.txt'), 'passed\n'); };
// one run from the step r to its end. The review and the check are made up; the mapper and the builder are given, when the run
// is to have these steps. Kept is what the agents were given: the requests, the reviews, the sheets and the work orders
function drive(root, r, agents = {}) {
  const ran = { steps: [], requests: [], reviews: [], sheets: [], orders: [] };
  for (let i = 0; i < 12; i++) {
    const m = /^STEP: (MAP|REVIEW|CHECK|BUILD) /.exec(r.out);
    if (!m) break;
    if (/^(MAP|BUILD)$/.test(m[1]) && !agents[m[1].toLowerCase()]) throw new Error('a step ' + m[1] + ' that the run is not to have, after ' + J(ran.steps) + ': ' + J(said(r)));
    ran.steps.push(m[1]);
    if (m[1] === 'REVIEW') { ran.reviews.push(requestOf(r.out)); (agents.review || reviewer)(r.out); }
    else if (m[1] === 'CHECK') { ran.sheets.push(...sheetPaths(r.out).map((f) => fs.readFileSync(f, 'utf8'))); (agents.check || checker)(r.out); }
    else if (m[1] === 'MAP') { ran.requests.push(requestOf(r.out)); agents.map(r.out); }
    else { ran.orders.push(fs.readFileSync(inFile(r.out, /^work: (.*)$/m), 'utf8')); agents.build(r.out); }
    r = tool(root, ...command(r.out));
  }
  ran.end = r;
  return ran;
}

// ------------------------------------------------------------------------------------------------ the app of test8, mapped
const APP = {
  'app/main.py': S('from flask import Flask, redirect, render_template, request', '', 'from db import get_db', '', 'app = Flask(__name__)', '', '',
    '@app.route("/")', 'def index():', '    tools = get_db().execute("SELECT * FROM tool ORDER BY name").fetchall()', '    return render_template("index.html", tools=tools)', '', '',
    '@app.route("/add", methods=["POST"])', 'def add():', '    name = request.form["name"]', '    if not name:', '        return "Name is required.", 400',
    '    db = get_db()', '    db.execute("INSERT INTO tool (name) VALUES (?)", (name,))', '    db.commit()', '    return redirect("/")', '', '',
    '@app.route("/<int:id>/remove", methods=["POST"])', 'def remove(id):', '    db = get_db()', '    db.execute("DELETE FROM tool WHERE id = ?", (id,))', '    db.commit()', '    return redirect("/")', ''),
  'app/templates/index.html': S('<!doctype html>', '<title>Tools</title>', '<link rel="stylesheet" href="/static/style.css">', '<h1>Tools</h1>',
    '<form action="/add" method="post">', '  <input name="name">', '  <button>Add</button>', '</form>',
    '<ul>', '  {% for tool in tools %}', '    <li>{{ tool["name"] }}', '      <form action="/{{ tool[\'id\'] }}/remove" method="post"><button>Remove</button></form>', '    </li>', '  {% endfor %}', '</ul>', ''),
  'app/schema.sql': S('DROP TABLE IF EXISTS tool;', '', 'CREATE TABLE tool (', '  id INTEGER PRIMARY KEY AUTOINCREMENT,', '  name TEXT NOT NULL', ');', ''),
  'app/static/style.css': S('body { font-family: sans-serif; }', 'h1 { color: #333; }', ''),
  '.env': 'SECRET_KEY=a-secret-from-the-env-5521\n',
  'tests/test_app.py': S('def test_add(db):', "    db.execute(\"insert into tool (name) values ('x')\")", '')
};
const SITE = S('@html @python @css', 'website ToolShed {', '    page ToolsPage at "/" {', '        webpart("to map")', '        webpart("to map")', '    }', '}',
  'function addTool(name: text) {', '    "to map"', '    "to map"', '}', 'function removeTool(id: number) {', '    "to map"', '}', '');
const STORE = S('@sqlite', 'database ShedData {', '    table Tools "The tools of the shed." {', '        name: text "The name of the tool."', '    }', '}', '');
const OUTLINE = { slices: [{ name: 'pages', kav: ['kavana/site.kav'], code: ['app/main.py', 'app/templates/index.html'] }, { name: 'store', kav: ['kavana/store.kav'], code: ['app/schema.sql', 'app/static/style.css'] }] };
const NAME_SAYS = 'refuse an empty name with the message Name is required';
const REMOVE_SAYS = 'remove the tool with this id, then show the list again';
const FORM_SAYS = 'a form that adds a tool by its name';
const SITE_DONE = S('@html @python @css', 'website ToolShed {', '    page ToolsPage at "/" {', '        webpart("every tool by its name, in the order of the names, each with a button that removes it")', '        webpart("' + FORM_SAYS + '")', '    }', '}',
  'function addTool(name: text) {', '    "' + NAME_SAYS + '"', '    "save the tool, then show the list again"', '}', 'function removeTool(id: number) {', '    "' + REMOVE_SAYS + '"', '}', '');
const PAGES_ANSWER = { clauses: { 'page:ToolsPage/webpart:1': ['app/main.py:8-11', 'app/templates/index.html:9-15'], 'page:ToolsPage/webpart:2': ['app/templates/index.html:5-8'],
  'function:addTool/line:1': ['app/main.py:14-18'], 'function:addTool/line:2': ['app/main.py:19-22'], 'function:removeTool/line:1': ['app/main.py:25-30'] },
  left: [{ at: 'app/main.py:1-5', why: 'setup', says: 'Imports and the app.' }, { at: 'app/templates/index.html:1-4', why: 'plumbing', says: 'The head of the page.' }], gaps: [] };
const STORE_ANSWER = { clauses: { 'database:ShedData/engine': ['app/schema.sql:1'], 'table:Tools/column:name': ['app/schema.sql:3-6'] },
  left: [{ at: 'app/static/style.css', why: 'style', says: 'The look of the page.' }], gaps: [{ at: 'table:Tools', says: 'The id of a tool is made by the database.' }] };
// the planner of a first mapping, made up: the next call of next is the first step
function planner(root) {
  const r = tool(root, 'next');
  if (!/^STEP: PLAN /.test(r.out)) throw new Error('no step of the plan: ' + J(said(r)));
  fs.writeFileSync(inFile(requestOf(r.out), /^answer:     (.*)$/m), J({ about: 'The shed of tools.', how: ['Each route becomes a function, and each page a page.'] }));
  const p = tool(root, 'next');
  if (!/^AREAS PLANNED: /.test(p.out)) throw new Error('not planned: ' + J(said(p)));
}
function atDone() {
  const root = folder(APP);
  tool(root, 'init', '--existing');
  planner(root);
  tool(root, 'next');
  put(root, { 'kavana/site.kav': SITE, 'kavana/store.kav': STORE, '.kavana/reverse/outline.json': J(OUTLINE) });
  tool(root, 'next');
  put(root, { 'kavana/site.kav': SITE_DONE, '.kavana/reverse/map/pages.json': J(PAGES_ANSWER), '.kavana/reverse/map/store.json': J(STORE_ANSWER) });
  const ran = drive(root, tool(root, 'next'));
  if (!/^DONE: THE CODE IS MAPPED/.test(ran.end.out)) throw new Error('not mapped: ' + J(said(ran.end)));
  return root;
}

// ------------------------------------------------------------------------------------------------ what is planned
const REMOVE_PLANNED = 'remove the tool with this id, write its name into a log, then show the list again';
const REMOVE_OTHER = 'remove the tool with this id, and keep its name in a log';
const REMOVE_CODE = 'remove the tool whose id is this one, then show the list again';
const FORM_PLANNED = 'a form that adds a tool by its name, and says how many there are';
// a new page whose code calls a new function, and a new page with two lines and nothing to call
const COUNT_PAGE = S('    page Count at "/count" {', '        webpart("a heading that says Tool count")', '        webpart("the number of tools")', '        when "the page is opened" => countTools()', '    }', '');
const PLAIN_PAGE = S('    page Count at "/count" {', '        webpart("a heading that says Tool count")', '        webpart("the number of tools in the table")', '    }', '');
const COUNT_FN = S('function countTools() {', '    "the number of tools in the table, as a text"', '}', '');
const planRemove = (root) => edit(root, 'kavana/site.kav', REMOVE_SAYS, REMOVE_PLANNED);
const addPage = (root, page) => edit(root, 'kavana/site.kav', '\n    }\n}\n', '\n    }\n' + page + '}\n');
const addFn = (root, fn) => put(root, { 'kavana/site.kav': read(root, 'kavana/site.kav') + fn });
const block = (root, re) => (re.exec(read(root, 'kavana/site.kav')) || [''])[0];
const FN_BLOCK = (name) => new RegExp('^function ' + name + '\\b[\\s\\S]*?^}$', 'm');
const PAGE_BLOCK = (name) => new RegExp('^    page ' + name + '\\b[\\s\\S]*?^    }$', 'm');
const lineOf = (root, re) => read(root, 'kavana/site.kav').split('\n').findIndex((x) => re.test(x)) + 1;

// the page Count built by hand: all of it, or the heading only
const WHOLE = { route: S('', '', '@app.route("/count")', 'def count():', '    total = len(get_db().execute("SELECT * FROM tool").fetchall())', '    return render_template("count.html", total=total)', ''),
  html: S('<!doctype html>', '<h1>Tool count</h1>', '<p>{{ total }} tools</p>', '') };
const PART = { route: S('', '', '@app.route("/count")', 'def count():', '    return render_template("count.html")', ''), html: S('<!doctype html>', '<h1>Tool count</h1>', '') };
const byHand = (root, by) => put(root, { 'app/main.py': read(root, 'app/main.py') + by.route, 'app/templates/count.html': by.html });
const HEAD_LEFT = { at: 'app/templates/count.html:1', why: 'plumbing', says: 'The head of the page.' };

// the builder of --build page:Count, made up: the code of the page and of countTools, and a place for each line that the order asks for
const BUILT = { route: S('', '', 'def count_tools():', '    return str(len(get_db().execute("SELECT * FROM tool").fetchall()))', '', '',
  '@app.route("/count")', 'def count():', '    return render_template("count.html", total=count_tools())', ''), html: S('<!doctype html>', '<h1>Tool count</h1>', '<p>{{ total }}</p>', '') };
const PLACES = { 'page:Count/webpart:1': 'app/templates/count.html:1-2', 'page:Count/webpart:2': 'app/templates/count.html:3', 'page:Count/when:countTools': 'app/main.py:37-39', 'function:countTools/line:1': 'app/main.py:33-34' };
function countBuilder(root, out) {
  const asked = [...fs.readFileSync(inFile(out, /^work: (.*)$/m), 'utf8').matchAll(/^ {4}(\S+) {8}PLACE or NONE$/gm)].map((m) => m[1]);
  byHand(root, BUILT);
  put(root, { '.kavana/reverse/build.txt': S(...asked.map((a) => 'PLACE ' + a + ': ' + PLACES[a]), 'done', '') });
}

// ------------------------------------------------------------------------------------------------ what the tool says
const FOLLOWING = 'STEP: MAP   (the Kavana files follow the code that changed)';
const BOTH = 'STEP: THE SAME PLACE CHANGED IN THE KAVANA FILES AND IN THE CODE. Nothing was written.';
const STOP_CHANGED = 'STOP: THE CODE CHANGED WHILE IT WAS BEING MAPPED. Nothing was written.';
const UPDATE_HEAD = 'THE CODE CHANGED. The Kavana files have to follow it. Touch nothing else.';
const UPDATE_TAIL = 'Your answer holds only the clauses that you described anew or whose place moved, each with all its places. Take out a description whose code is gone. Where the text is still true, leave it and answer only its places.';
const LISTS = (...lines) => J([UPDATE_HEAD, ...lines, UPDATE_TAIL]);
const listsOf = (t) => { const i = t.indexOf('\nTHE CODE CHANGED.'); return t.slice(i + 1, t.indexOf('\nANSWER\n')).trimEnd().split('\n'); };
const sentOf = (t) => { const i = t.indexOf('\nSENT BACK\n'); return i < 0 ? [] : t.slice(i + 11).trimEnd().split('\n'); };
// the two lines and the three of a clash while a plan waits, with the value of --build
const KEEP_BOTH = (root, want) => S('Keep both, without asking:', '1. Copy the Kavana files named above into .kavana/by-hand/.', '2. Run the line below: these parts follow the code, and everything else goes on.', CMD(root, 'next --code --build ' + want),
  '3. After DONE, put the words of the copy that are gone back into the Kavana files. They are planned again, and nothing is built.', '');
// the line of DONE that names what waits, taken apart
function waiting(out) {
  const m = /^PLANNED, NOT IN THE CODE YET \((\d+)\): (.*)\. To see it, run: (.*)$/m.exec(out);
  return m ? { n: Number(m[1]), ids: m[2].split(', ').sort(), run: m[3] } : null;
}
function waits(label, out, root, ids, area) {
  const w = waiting(out);
  ok(w !== null && w.n === ids.length && J(w.ids) === J([...ids].sort()) && w.run === CMD(root, 'plan' + (area ? ' --area ' + area : '')), label + ': ' + ids.join(', ') + ' ' + J(w || out));
}
function planJson(root, ...more) {
  const r = tool(root, 'plan', '--json', ...more);
  try { return JSON.parse(r.out); } catch { throw new Error('no JSON of kavana plan: ' + J(said(r))); }
}
const itemOf = (p, id) => p.items.find((x) => x.id === id) || { clauses: [] };
const opsOf = (item) => item.clauses.map((c) => c.op + ' ' + c.key);
function refused(root, value, what) {
  const before = snapshot(root), r = tool(root, 'next', '--build', value);
  ok(r.code !== 0 && said(r).includes(what) && said(r).includes('Nothing was done.') && snapshot(root) === before, '--build ' + value + ' is refused, and writes nothing: ' + what + ' ' + J(said(r)));
}
const mapOf = (root) => JSON.parse(read(root, 'kavana/kavana-map.json'));
// the units and the clauses that the mapping has of these units
const entriesOf = (map, ids) => canon([ids.map((id) => map.units[id] || null), Object.keys(map.clauses).filter((k) => ids.some((id) => k.startsWith(id + '/'))).sort().map((k) => [k, map.clauses[k]])]);

// ------------------------------------------------------------------------------------------------ 1, and 6 of the first run
section('(1) the code changes at one place and two others are planned: --build none');
try {
  const root = atDone(), waiters = ['function:removeTool', 'page:ToolsPage'];
  planRemove(root);
  edit(root, 'kavana/site.kav', FORM_SAYS, FORM_PLANNED);
  edit(root, 'app/main.py', 'Name is required.', 'A name is required.');
  const blocks = () => [block(root, FN_BLOCK('removeTool')), block(root, PAGE_BLOCK('ToolsPage'))];
  const words = blocks(), mapped = mapOf(root), code = codeOf(root);
  const r = tool(root, 'next', '--build', 'none');
  ok(first(r.out) === FOLLOWING, 'the Kavana files follow the code ' + J(said(r)));
  const ran = drive(root, r, { map: (out) => {
    edit(root, 'kavana/site.kav', 'the message Name is required', 'the message A name is required');
    answerMap(out, { clauses: { 'function:addTool/line:1': ['app/main.py:14-18'] }, left: [], gaps: [] });
  } });
  const lists = listsOf(ran.requests[0]);
  same('the mapper is asked about the changed place only', J(lists.filter((x) => !x.startsWith('PLANNED '))),
    LISTS('CHANGED     function:addTool/line:1    app/main.py:14-17        it says: ' + NAME_SAYS, 'NEW CODE    app/main.py:18-18'));
  ok(lists.filter((x) => x.startsWith('PLANNED ')).every((x) => waiters.some((id) => x.includes(' ' + id + ' '))), 'a PLANNED head names only what is planned ' + J(lists));
  ok(!ran.steps.includes('BUILD') && !there(root, '.kavana/before-build') && codeOf(root) === code, 'no builder step, no copy before a build, and no file of the code is changed ' + J(ran.steps));
  ok(ran.reviews.length > 0 && ran.reviews.concat(ran.sheets).every((t) => !t.includes('write its name into a log') && !t.includes('says how many there are')),
    '(6) neither the reviewer nor the checker sees the planned words ' + J(ran.reviews.concat(ran.sheets).filter((t) => t.includes('write its name into a log') || t.includes('says how many there are'))));
  const done = ran.end;
  ok(done.code === 0 && first(done.out) === 'DONE: THE KAVANA FILES FOLLOW THE CODE AGAIN. No file of the code was changed.', 'DONE ' + J(said(done)));
  waits('DONE names what waits', done.out, root, waiters);
  ok(lastLine(done.out).includes(CMD(root, 'next --build none')), 'and its last line has the command that goes on with the plan waiting ' + J(lastLine(done.out)));
  ok(words.every(Boolean) && J(blocks()) === J(words), 'the planned words are the same bytes ' + J(blocks()));
  const now = mapOf(root);
  ok(entriesOf(now, waiters) === entriesOf(mapped, waiters) && !read(root, 'kavana/kavana-map.json').includes('held by the plan'), 'the mapping of the waiting units is as before ' + J(entriesOf(now, waiters)));
  ok(now.clauses['function:addTool/line:1'].source !== mapped.clauses['function:addTool/line:1'].source, 'and that of addTool follows the code');
  const p = planJson(root), remove = itemOf(p, 'function:removeTool'), tools = itemOf(p, 'page:ToolsPage');
  ok(p.existing === true && p.running === false && J(p.changedCode) === '[]' && J(p.items.map((x) => x.id).sort()) === J(waiters) && p.items.every((x) => x.change === 'changed') &&
    p.built.includes('function:addTool') && !p.built.includes('function:removeTool'), 'kavana plan --json: the two are planned, addTool is in the code ' + J(p));
  ok(J(opsOf(remove)) === J(['~ line:1']) && remove.clauses[0].was.includes(REMOVE_SAYS) && remove.clauses[0].now.includes(REMOVE_PLANNED), 'removeTool: was and now ' + J(remove));
  ok(J(opsOf(tools)) === J(['~ webpart:2']) && tools.clauses[0].was.includes(FORM_SAYS) && tools.clauses[0].now.includes(FORM_PLANNED), 'ToolsPage: was and now ' + J(tools));
  const text = tool(root, 'plan').out;
  ok(first(text) === 'PLANNED, NOT IN THE CODE YET (2)' && [REMOVE_SAYS, FORM_SAYS].every((x) => text.includes('was:  ' + x)) && [REMOVE_PLANNED, FORM_PLANNED].every((x) => text.includes('now:  ' + x)), 'kavana plan still shows both, with was and now ' + J(text));
} catch (e) { crashed(e); }

// ------------------------------------------------------------------------------------------------ 2
section('(2) only planned things changed: --build none is DONE, and the mapping is as it was');
try {
  const root = atDone();
  planRemove(root); addPage(root, COUNT_PAGE); addFn(root, COUNT_FN);
  const map = read(root, 'kavana/kavana-map.json'), files = snapshot(root, ['.kavana']);
  const r = tool(root, 'next', '--build', 'none');
  ok(r.code === 0 && first(r.out) === 'DONE: NOTHING CHANGED SINCE THE MAPPING' && !/^STEP: /m.test(r.out), 'DONE, and no step ' + J(said(r)));
  waits('DONE names all that waits', r.out, root, ['function:countTools', 'function:removeTool', 'page:Count']);
  ok(read(root, 'kavana/kavana-map.json') === map && snapshot(root, ['.kavana']) === files && !there(root, '.kavana/reverse') && !there(root, '.kavana/before-build'), 'the mapping, the Kavana files and the code are the same bytes');
  const p = planJson(root);
  ok(J(p.items.map((x) => x.id + ' ' + x.change).sort()) === J(['function:countTools new', 'function:removeTool changed', 'page:Count new']) && J(itemOf(p, 'page:Count').needs) === J(['function:countTools']), 'kavana plan shows the three, and that the page needs the function ' + J(p.items));
} catch (e) { crashed(e); }

// ------------------------------------------------------------------------------------------------ 3
section('(3) a planned page that was built by hand whole leaves the plan');
try {
  const root = atDone();
  addPage(root, PLAIN_PAGE);
  const line = lineOf(root, /^    page Count at /);
  byHand(root, WHOLE);
  const r = tool(root, 'next', '--build', 'none');
  const ran = drive(root, r, { map: (out) => answerMap(out, { clauses: { 'page:Count/webpart:1': ['app/templates/count.html:2'], 'page:Count/webpart:2': ['app/main.py:33-36', 'app/templates/count.html:3'] }, left: [HEAD_LEFT], gaps: [] }) });
  const lists = ran.requests.length ? listsOf(ran.requests[0]) : [];
  ok((ran.requests[0] || '').split('\n').includes('PLANNED     page:Count    (kavana/site.kav, line ' + line + ')') && lists.some((x) => x.startsWith('NEW CODE    app/templates/count.html')) && lists.some((x) => x.startsWith('NEW CODE    app/main.py:')),
    'the mapper is told of the planned page beside the new code ' + J(lists));
  const done = ran.end;
  ok(/^DONE: /.test(done.out) && !ran.steps.includes('BUILD') && done.out.includes('\nPLANNED BEFORE, AND IN THE CODE NOW (1): page:Count\n') && !done.out.includes('PLANNED, NOT IN THE CODE YET') && !lastLine(done.out).includes('--build'),
    'DONE tells that the page is in the code now, and nothing waits ' + J(ran.steps) + J(said(done)));
  const p = planJson(root);
  ok(J(p.items) === '[]' && p.built.includes('page:Count'), 'kavana plan --json: nothing is planned, and the page is in the code ' + J(p));
  ok(first(tool(root, 'plan').out) === 'NOTHING IS PLANNED: THE CODE HAS ALL THAT THE KAVANA FILES SAY.', 'and kavana plan says so');
  const v = tool(root, 'verify');
  ok(v.out.endsWith('\nthe mapping is complete\n'), 'verify passes ' + J(said(v)));
  refused(root, 'page:Count', 'not planned: page:Count. Planned now: nothing.');
} catch (e) { crashed(e); }

section('(3) a planned page that was built by hand in part: only the missing line stays');
try {
  const root = atDone();
  addPage(root, PLAIN_PAGE);
  byHand(root, PART);
  const ran = drive(root, tool(root, 'next', '--build', 'none'), { map: (out) => answerMap(out, { clauses: { 'page:Count/webpart:1': ['app/main.py:33-35', 'app/templates/count.html:2'] }, left: [HEAD_LEFT], gaps: [] }) });
  ok(ran.reviews.concat(ran.sheets).every((t) => !t.includes('the number of tools in the table')), 'the line that the code does not do is neither reviewed nor checked ' + J(ran.reviews.concat(ran.sheets).filter((t) => t.includes('the number of tools in the table'))));
  const done = ran.end;
  ok(/^DONE: /.test(done.out) && !ran.steps.includes('BUILD') && !done.out.includes('PLANNED BEFORE'), 'DONE ' + J(ran.steps) + J(said(done)));
  waits('DONE: the page waits in part', done.out, root, ['page:Count (in part)']);
  const p = planJson(root), count = itemOf(p, 'page:Count');
  ok(p.items.length === 1 && count.change === 'changed' && J(opsOf(count)) === J(['+ webpart:2']), 'kavana plan shows exactly the missing line ' + J(p.items));
  ok(read(root, 'kavana/site.kav').includes('webpart("the number of tools in the table")'), 'its words stand as they were written ' + J(block(root, PAGE_BLOCK('Count'))));
  const map = read(root, 'kavana/kavana-map.json');
  const again = tool(root, 'next', '--build', 'none');
  ok(first(again.out) === 'DONE: NOTHING CHANGED SINCE THE MAPPING' && read(root, 'kavana/kavana-map.json') === map, 'a second run changes nothing ' + J(said(again)));
} catch (e) { crashed(e); }

section('(3) what the reviewer says of the missing line is not taken: it saw empty parentheses there');
try {
  const root = atDone();
  addPage(root, PLAIN_PAGE);
  byHand(root, PART);
  const finding = (at, message) => ({ at, kind: 'missing', level: 'question', message, question: 'What does it show?' });
  const review = (out) => reviewer(out, [finding('page:Count/webpart:2', 'Nothing stands between the parentheses.'), finding('page:Count/webpart:1', 'The heading has no size.')]);
  const ran = drive(root, tool(root, 'next', '--build', 'none'), { review, map: (out) => answerMap(out, { clauses: { 'page:Count/webpart:1': ['app/main.py:33-35', 'app/templates/count.html:2'] }, left: [HEAD_LEFT], gaps: [] }) });
  const done = ran.end, kept = JSON.parse(read(root, '.kavana/review.json')).findings.map((f) => f.at);
  ok(ran.reviews.length > 0 && /^DONE: /.test(done.out) && J(kept) === J(['page:Count/webpart:1']), 'the review keeps the finding about the line that is built, and not the one about the line that waits ' + J([ran.steps, kept]));
  ok(done.out.includes('The heading has no size.') && !done.out.includes('Nothing stands between the parentheses.'), 'and the user is not asked about their own planned line ' + J(said(done)));
} catch (e) { crashed(e); }

// a unit that waits whole has no place in what the reviewer sees, and it can still name one
section('(3) the same of a unit that waits whole');
try {
  const root = atDone();
  planRemove(root);
  edit(root, 'app/main.py', 'Name is required.', 'A name is required.');
  const review = (out) => reviewer(out, [{ at: 'function:removeTool/line:1', kind: 'missing', level: 'question', message: 'Nothing is written there.', question: 'What does it do?' }]);
  const ran = drive(root, tool(root, 'next', '--build', 'none'), { review, map: (out) => {
    edit(root, 'kavana/site.kav', 'the message Name is required', 'the message A name is required');
    answerMap(out, { clauses: { 'function:addTool/line:1': ['app/main.py:14-18'] }, left: [], gaps: [] });
  } });
  ok(ran.reviews.length > 0 && /^DONE: /.test(ran.end.out) && !ran.end.out.includes('Nothing is written there.'), 'it is not listed, neither at its place nor without one ' + J([ran.steps, said(ran.end)]));
} catch (e) { crashed(e); }

// ------------------------------------------------------------------------------------------------ 4
section('(4) a mapper that rewrites planned words is sent back; with a reason it passes, and the user is told');
try {
  const root = atDone();
  planRemove(root);
  edit(root, 'app/main.py', 'Name is required.', 'A name is required.');
  const answer = { clauses: { 'function:addTool/line:1': ['app/main.py:14-18'] }, left: [], gaps: [] };
  let r = tool(root, 'next', '--build', 'none');
  edit(root, 'kavana/site.kav', 'the message Name is required', 'the message A name is required');
  edit(root, 'kavana/site.kav', REMOVE_PLANNED, REMOVE_OTHER);
  answerMap(r.out, answer);
  r = tool(root, ...command(r.out));
  const back = /^STEP: MAP /.test(r.out) ? sentOf(requestOf(r.out)) : [];
  ok(back.some((x) => x.includes('function:removeTool/line:1: it is planned, and it changed: put back "' + REMOVE_PLANNED + '", or give the reason in `also`')), 'sent back, and told which words to put back ' + J(back.length ? back : said(r)));
  answerMap(r.out, { ...answer, also: [{ at: 'function:removeTool/line:1', says: 'the other words say the same, more shortly' }] });
  const ran = drive(root, tool(root, ...command(r.out)));
  const done = ran.end;
  ok(/^DONE: THE KAVANA FILES FOLLOW THE CODE AGAIN/.test(done.out) && done.out.includes(REMOVE_PLANNED), 'with the reason it passes, and DONE has the words as they were planned ' + J(said(done)));
  waits('DONE: removeTool still waits', done.out, root, ['function:removeTool']);
  const p = planJson(root), remove = itemOf(p, 'function:removeTool');
  ok(p.items.length === 1 && remove.clauses.length === 1 && remove.clauses[0].now.includes(REMOVE_OTHER), 'kavana plan shows the new words ' + J(p.items));
} catch (e) { crashed(e); }

// ------------------------------------------------------------------------------------------------ 5, and 6 of the build
section('(5) --build page:Count takes along the function that it calls, and builds nothing else');
try {
  const root = atDone();
  planRemove(root); addPage(root, COUNT_PAGE); addFn(root, COUNT_FN);
  const words = block(root, FN_BLOCK('removeTool'));
  const r = tool(root, 'next', '--build', 'page:Count');
  ok(first(r.out) === 'STEP: REVIEW   (the descriptions that changed, before they are built)', 'the review before the build ' + J(said(r)));
  const ran = drive(root, r, { build: (out) => countBuilder(root, out) });
  const review = ran.reviews[0] || '';
  ok(review.includes('a heading that says Tool count') && review.includes('the number of tools in the table, as a text') && !review.includes('write its name into a log'),
    '(6) the review before the build has the words of the parts to build, and not those of the part that waits');
  const order = (ran.orders[0] || '').split('\n'), at = (head) => order.findIndex((x) => x.startsWith(head)), k = order.indexOf('PLANNED, NOT FOR NOW: function:removeTool');
  ok(at('project: ') >= 0 && k > at('project: ') && k < at('CHANGED ('), 'the work order names the part that waits, under project: ' + J(ran.orders[0]));
  ok(order.includes('+ function:countTools') && order.includes('+ page:Count') && !order.some((x) => /^[+~-] function:removeTool$/.test(x)) && !(ran.orders[0] || '').includes('write its name into a log'),
    'it has the page and the function that the page calls, and nothing of removeTool');
  const done = ran.end;
  ok(/^DONE: THE CHANGED LINES OF THE KAVANA FILES WERE BUILT/.test(done.out), 'built and checked ' + J(ran.steps) + J(said(done)));
  ok(ran.sheets.every((t) => !t.includes('write its name into a log')), 'no sheet has the words that wait');
  waits('DONE: removeTool waits', done.out, root, ['function:removeTool']);
  ok(lastLine(done.out).includes(CMD(root, 'next --build none')), 'and the last line has --build none ' + J(lastLine(done.out)));
  const p = planJson(root);
  ok(J(p.items.map((x) => x.id)) === J(['function:removeTool']) && block(root, FN_BLOCK('removeTool')) === words, 'the rest stays planned, its words as they were ' + J(p.items));
} catch (e) { crashed(e); }

section('(5) --build site takes along nothing that only its pages use');
try {
  const root = atDone();
  addPage(root, COUNT_PAGE); addFn(root, COUNT_FN);
  edit(root, 'kavana/site.kav', 'website ToolShed {\n', 'website ToolShed {\n    theme {\n        primary: #ff0000\n    }\n');
  let r = tool(root, 'next', '--build', 'site');
  if (/^STEP: REVIEW /.test(first(r.out))) { reviewer(r.out); r = tool(root, ...command(r.out)); }
  ok(/^STEP: BUILD /.test(first(r.out)), 'it comes to its build ' + J(said(r)));
  const order = fs.readFileSync(inFile(r.out, /^work: (.*)$/m), 'utf8');
  const waitLine = (order.split('\n').find((x) => x.startsWith('PLANNED, NOT FOR NOW: ')) || '').slice(22).split(', ').sort();
  ok(order.split('\n').includes('~ site') && J(waitLine) === J(['function:countTools', 'page:Count']), 'the order is of the site alone: the page and its function wait ' + J(order));
} catch (e) { crashed(e); }

// ------------------------------------------------------------------------------------------------ 5b
// what the code of a part that waits does stays true while others are built, in the words that the mapping was made of
const OLD_LINE = (sheet) => sheet.includes('\nfunction:removeTool/line:1    ') && sheet.includes('\n        human    ' + REMOVE_SAYS + '\n');
const DENIED = 'function:removeTool/line:1: the description says that the list is shown again, and the code prints the id first';
// a checker that denies what the sheet asks about removeTool, once
function denying() {
  let done = false;
  return (out) => { for (const f of sheetPaths(out)) {
    const no = !done && fs.readFileSync(f, 'utf8').includes('\nfunction:removeTool/line:1    ');
    done = done || no;
    fs.writeFileSync(f.replace(/\.md$/, '.txt'), no ? DENIED + '\n' : 'passed\n');
  } };
}
section('(5b) --build: the builder and the check have what the part that waits does, in the words of the mapping');
try {
  const root = atDone(), mapped = mapOf(root);
  // planned: removeTool, which waits; and to build: a new page with its function, and a changed line of addTool, whose
  // code shares a file with that of removeTool (a unit that is all new has no file yet, and so nothing beside it)
  planRemove(root); addPage(root, COUNT_PAGE); addFn(root, COUNT_FN);
  edit(root, 'kavana/site.kav', 'save the tool, then show the list again', 'save the tool with its name trimmed, then show the list again');
  const del = '    db.execute("DELETE FROM tool WHERE id = ?", (id,))\n';
  let round = 0;
  // the builder also puts a line into the code of removeTool, names it with ALSO, and takes it out when it is sent back
  const build = (out) => {
    const order = fs.readFileSync(inFile(out, /^work: (.*)$/m), 'utf8');
    const asked = [...order.matchAll(/^ {4}(\S+) {8}PLACE or NONE$/gm)].map((m) => m[1]);
    const at = ++round === 1 ? 1 : 0;
    if (at) { byHand(root, BUILT); edit(root, 'app/main.py', '(name,))', '(name.strip(),))'); edit(root, 'app/main.py', del, del + '    print(id)\n'); }
    else edit(root, 'app/main.py', '    print(id)\n', '');
    const places = { ...PLACES, 'page:Count/when:countTools': 'app/main.py:' + (37 + at) + '-' + (39 + at), 'function:countTools/line:1': 'app/main.py:' + (33 + at) + '-' + (34 + at),
      'function:addTool/line:1': 'app/main.py:14-18', 'function:addTool/line:2': 'app/main.py:19-22' };
    put(root, { '.kavana/reverse/build.txt': S(...asked.map((a) => 'PLACE ' + a + ': ' + places[a]), 'ALSO function:removeTool/line:1: app/main.py:25-' + (30 + at) + ': ' + (at ? 'it prints the id' : 'put back'), 'done', '') });
  };
  const ran = drive(root, tool(root, 'next', '--build', 'page:Count,function:addTool'), { build: build, check: denying() });
  const stays = (ran.orders[0] || '').split('\nSTAYS TRUE')[1] || '';
  ok(/\nfunction:removeTool\/line:1 {4}app\/main\.py:25-30 {4}remove the tool with this id, then show the list again\n/.test(stays) && !(ran.orders[0] || '').includes('write its name into a log'),
    'STAYS TRUE has what the code of removeTool does, and not what is planned ' + J(stays));
  ok(ran.sheets.some(OLD_LINE) && ran.sheets.every((t) => !t.includes('write its name into a log')), 'and so does the sheet of the check ' + J(ran.sheets.map((t) => t.slice(0, 400))));
  const second = ran.orders[1] || '';
  ok(ran.orders.length === 2 && second.includes('\nSENT BACK\n') && second.includes(DENIED) && (second.split('\nSTAYS TRUE')[1] || '').includes('function:removeTool/line:1    ') && second.includes(REMOVE_SAYS),
    'what the check denies of it goes back to the builder ' + J(ran.steps) + J(second));
  const done = ran.end;
  ok(/^DONE: THE CHANGED LINES OF THE KAVANA FILES WERE BUILT/.test(done.out) && /\nALSO CHANGED \(1\)\n[^\n]*function:removeTool\/line:1: /.test(done.out), 'built and checked, and DONE names it ' + J(ran.steps) + J(said(done)));
  waits('DONE: removeTool still waits', done.out, root, ['function:removeTool']);
  ok(entriesOf(mapOf(root), ['function:removeTool']) === entriesOf(mapped, ['function:removeTool']) && !read(root, 'kavana/kavana-map.json').includes('held by the plan'),
    'and the mapping has removeTool as before ' + J(entriesOf(mapOf(root), ['function:removeTool'])));
} catch (e) { crashed(e); }

section('(5b) --build none: what the check denies of a waiting part stays open, and the mapper is not asked for it');
try {
  const root = atDone();
  planRemove(root);
  // code of addTool changes, in the file that holds the code of removeTool too: so the check reads removeTool again
  edit(root, 'app/main.py', 'Name is required.', 'A name is required.');
  const map = (out) => {
    edit(root, 'kavana/site.kav', 'the message Name is required', 'the message A name is required');
    answerMap(out, { clauses: { 'function:addTool/line:1': ['app/main.py:14-18'] }, left: [], gaps: [] });
  };
  const ran = drive(root, tool(root, 'next', '--build', 'none'), { map: map, check: denying() });
  ok(J(ran.steps.filter((x) => x === 'MAP')) === J(['MAP']) && ran.sheets.some(OLD_LINE), 'asked once of the mapper, and the check has the old words ' + J(ran.steps));
  const done = ran.end;
  ok(first(done.out).startsWith('DONE: RECORDED, AND THE CHECK STILL DISAGREES') && done.out.includes('\nTHE CHECK DISAGREES (1)\n  ' + DENIED + '\n'), 'DONE says what stays open ' + J(said(done)));
} catch (e) { crashed(e); }

// ------------------------------------------------------------------------------------------------ 7
section('(7) a place that changed on both sides, while a plan waits');
try {
  const root = atDone();
  planRemove(root); addFn(root, COUNT_FN);
  edit(root, 'app/main.py', 'WHERE id = ?', 'WHERE id IS ?');
  const before = snapshot(root);
  for (const want of ['none', 'function:countTools']) {
    const r = tool(root, 'next', '--build', want);
    ok(first(r.out) === BOTH && r.out.includes('\nfunction:removeTool    ') && !r.out.includes('\nfunction:countTools    ') && r.out.endsWith('\n' + KEEP_BOTH(root, want)),
      '--build ' + want + ': both are kept, with the three lines of a waiting plan and nothing after them ' + J(said(r)));
  }
  ok(snapshot(root) === before, 'no byte is written');
  const ran = drive(root, tool(root, 'next', '--code', '--build', 'none'), { map: (out) => {
    edit(root, 'kavana/site.kav', REMOVE_PLANNED, REMOVE_CODE);
    answerMap(out, { clauses: { 'function:removeTool/line:1': ['app/main.py:25-30'] }, left: [], gaps: [] });
  } });
  ok((ran.requests[0] || '').includes('\nAGAIN       function:removeTool:'), 'with --code the mapper describes removeTool again from the code ' + J(ran.requests[0]));
  ok(/^DONE: /.test(ran.end.out) && !ran.steps.includes('BUILD'), 'DONE ' + J(ran.steps) + J(said(ran.end)));
  waits('DONE: the new function still waits', ran.end.out, root, ['function:countTools']);
  ok(J(planJson(root).items.map((x) => x.id)) === J(['function:countTools']), 'kavana plan has countTools only');
  // line 3: the words of the copy come back, they are planned again, and nothing is built
  edit(root, 'kavana/site.kav', REMOVE_CODE, REMOVE_PLANNED);
  const r = tool(root, 'next', '--build', 'none');
  ok(first(r.out) === 'DONE: NOTHING CHANGED SINCE THE MAPPING', 'the words that come back build nothing ' + J(said(r)));
  waits('they are planned again', r.out, root, ['function:countTools', 'function:removeTool']);
} catch (e) { crashed(e); }

section('(7) more changed than one update takes, while a plan waits');
try {
  const root = atDone();
  planRemove(root); addFn(root, COUNT_FN);
  put(root, { 'app/big.py': Array.from({ length: 1600 }, (x, i) => 'x' + i + ' = ' + i).join('\n') + '\n' });
  const before = snapshot(root);
  const r = tool(root, 'next', '--build', 'none');
  ok(first(r.out) === BOTH && r.out.includes('\nToo much of the code changed for one update (1600 lines') && r.out.includes('\nfunction:removeTool    ') && r.out.includes('\nfunction:countTools    ') &&
    r.out.endsWith('\n' + KEEP_BOTH(root, 'none')) && snapshot(root) === before, 'every planned part is named, with the lines of a waiting plan, and no byte is written ' + J(said(r)));
  const kavs = [read(root, 'kavana/site.kav'), read(root, 'kavana/store.kav')];
  const t = tool(root, 'next', '--code', '--build', 'none');
  ok(first(t.out).startsWith('STEP: TOO MUCH CHANGED FOR ONE UPDATE') && J([read(root, 'kavana/site.kav'), read(root, 'kavana/store.kav')]) === J(kavs), 'with --code the code is planned anew, and the Kavana files stay ' + J(said(t)));
} catch (e) { crashed(e); }

// ------------------------------------------------------------------------------------------------ 8
section('(8) a run that was cut off goes on with a plain next; a run that was started otherwise is refused');
try {
  const root = atDone(), waiters = ['function:countTools', 'function:removeTool'];
  planRemove(root); addFn(root, COUNT_FN);
  edit(root, 'app/main.py', 'Name is required.', 'A name is required.');
  const start = tool(root, 'next', '--build', 'none');
  const asked = listsOf(requestOf(start.out));
  const again = tool(root, 'next');
  ok(first(again.out) === FOLLOWING && J(listsOf(requestOf(again.out))) === J(asked), 'a plain next goes on with the same step ' + J(said(again)));
  refused(root, 'function:countTools', 'a run is under way, started with --build none. Run  kavana next  to go on with it.');
  edit(root, 'kavana/site.kav', 'the message Name is required', 'the message A name is required');
  answerMap(again.out, { clauses: { 'function:addTool/line:1': ['app/main.py:14-18'] }, left: [], gaps: [] });
  const review = tool(root, 'next', '--build', 'none');
  ok(/^STEP: REVIEW /.test(review.out), 'the same value goes on ' + J(said(review)));
  const plain = tool(root, 'next');
  ok(/^STEP: REVIEW /.test(plain.out) && !requestOf(plain.out).includes('write its name into a log'), 'and so does a plain next: the plan still waits ' + J(said(plain)));
  const ran = drive(root, plain);
  ok(/^DONE: THE KAVANA FILES FOLLOW THE CODE AGAIN/.test(ran.end.out), 'DONE ' + J(said(ran.end)));
  waits('DONE: both wait', ran.end.out, root, waiters);
} catch (e) { crashed(e); }

section('(8) a run without --build, a run with --build <unit>, and a first mapping under way');
try {
  const plain = atDone();
  edit(plain, 'app/main.py', 'Name is required.', 'A name is required.');
  tool(plain, 'next');
  refused(plain, 'none', 'a run is under way, started without --build.');
  const one = atDone();
  planRemove(one); addFn(one, COUNT_FN);
  const r = tool(one, 'next', '--build', 'function:countTools');
  ok(/^STEP: REVIEW /.test(r.out), 'a run of one part ' + J(said(r)));
  refused(one, 'none', 'a run is under way, started with --build function:countTools.');
  const again = tool(one, 'next', '--build', 'function:countTools');
  ok(first(again.out) === first(r.out), 'the same value goes on ' + J(said(again)));
  const fresh = folder(APP);
  tool(fresh, 'init', '--existing'); planner(fresh); tool(fresh, 'next');
  refused(fresh, 'none', '--build is for code that is mapped already.');
} catch (e) { crashed(e); }

// ------------------------------------------------------------------------------------------------ 9, the areas of test10
const lines = (n, tag) => Array.from({ length: n }, (_, i) => tag + i + ' = ' + i).join('\n') + '\n';
const AREAS_APP = { 'orders/orders.py': lines(30, 'o'), 'orders/send.py': lines(20, 's'), 'members/members.py': lines(25, 'm'), 'data/a.py': lines(9000, 'a'), 'data/b.py': lines(7000, 'b') };
const AREAS_PLAN = { about: 'A shop of bread.', how: ['The order screens become pages, and taking an order a function.', 'The members are a table.'],
  areas: [{ name: 'orders', code: ['orders/'], why: 'Taking orders.' }, { name: 'members', code: ['members/members.py'], why: 'The members.' }], first: ['orders'], leave: [{ code: 'data/', why: 'Made-up data.' }] };
function areaOutliner(out) {
  const request = requestOf(out);
  const writeTo = inFile(request, /^write to:   (.*)\/$/m), area = path.basename(writeTo);
  const at = slash(path.relative(inFile(request, /^project:    (.*)$/m), writeTo));
  const files = request.slice(request.indexOf('\nFILES\n') + 7, request.indexOf('\n\nNOT READ')).split('\n').slice(1).map((l) => l.split('   ')[0]);
  put(writeTo, { [area + '.kav']: S('@python', 'function do' + area.charAt(0).toUpperCase() + area.slice(1) + '() {', '    "to map"', '}', '') });
  fs.writeFileSync(inFile(request, /^answer:     (.*)$/m), J({ slices: [{ name: area, kav: [at + '/' + area + '.kav'], code: files }] }));
}
function areaMapper(root, request) {
  const kavs = inFile(request, /^your files:   (.*?) +\(you may edit/m).split(', ');
  const files = inFile(request, /^your code:    (.*)$/m).split(', ');
  for (const k of kavs) edit(root, k, '"to map"', '"set the values of this part"');
  const count = (f) => read(root, f).split('\n').filter((x) => x.trim()).length;
  const left = files.map((f, i) => (i ? { at: f, why: 'plumbing', says: 'Values.' } : { at: f + ':3-' + count(f), why: 'plumbing', says: 'Values.' }));
  fs.writeFileSync(inFile(request, /^answer:       (.*)$/m), J({ clauses: { ['function:' + inFile(read(root, kavs[0]), /function (\w+)\(/) + '/line:1']: [files[0] + ':1-2'] }, left, gaps: [] }));
}
function areasDone() {
  const root = folder(AREAS_APP);
  tool(root, 'init', '--existing');
  let r = tool(root, 'next');
  for (let i = 0; i < 40 && /^(STEP:|AREA DONE:|AREAS PLANNED)/.test(r.out); i++) {
    if (/^STEP: PLAN /.test(r.out)) fs.writeFileSync(inFile(requestOf(r.out), /^answer:     (.*)$/m), J(AREAS_PLAN));
    else if (/^STEP: OUTLINE /.test(r.out)) areaOutliner(r.out);
    else if (/^STEP: MAP /.test(r.out)) for (const m of r.out.matchAll(/^kavana-mapper .*request: (.*)$/gm)) areaMapper(root, fs.readFileSync(m[1], 'utf8'));
    else if (/^STEP: REVIEW /.test(r.out)) reviewer(r.out);
    else if (/^STEP: CHECK /.test(r.out)) checker(r.out);
    r = tool(root, ...command(r.out));
  }
  if (!/^DONE: ALL 2 AREAS ARE MAPPED/.test(r.out)) throw new Error('not mapped: ' + J(said(r)));
  return root;
}

section('(9) a project of areas: what next says when a Kavana file changed, and --build none of one area');
try {
  const root = areasDone(), kav = 'kavana/orders/orders.kav';
  edit(root, kav, 'set the values of this part', 'set the values of this part, and print them');
  put(root, { [kav]: read(root, kav) + S('@python', 'function countOrders() {', '    "count the orders and print the number"', '}', '') });
  const r = tool(root, 'next');
  ok(r.out.includes('\n\n' + S('THE KAVANA FILES OF THESE AREAS CHANGED, AND THE CODE DOES NOT FOLLOW THEM YET (1)',
    '  orders   to have an agent change the code, run: ' + CMD(root, 'next --area orders'),
    '           to keep it as a plan and only follow the code, run: ' + CMD(root, 'next --area orders --build none'),
    'The second line builds nothing and needs no yes. Ask the user whether the change is theirs and whether the code should follow it, and run the first line only after a yes. What is planned: ' + CMD(root, 'plan'), '')),
    'the end of next has both lines under the area ' + J(said(r)));
  refused(root, 'none', 'in a project of areas --build goes with --area <name>.');
  put(root, { 'orders/send.py': read(root, 'orders/send.py') + 's_new = 1\n' });
  const ran = drive(root, tool(root, 'next', '--area', 'orders', '--build', 'none'), { map: (out) => answerMap(out, { clauses: {}, left: [{ at: 'orders/send.py:21-21', why: 'plumbing', says: 'A value.' }], gaps: [] }) });
  ok(ran.requests.length === 1 && !ran.requests[0].includes('and print them') && !ran.requests[0].includes('count the orders'), 'the mapper of the area is not given the planned words ' + J(ran.requests));
  const done = ran.end;
  ok(done.out.includes('DONE: THE KAVANA FILES FOLLOW THE CODE AGAIN') && !ran.steps.includes('BUILD'), 'the area follows its code ' + J(ran.steps) + J(said(done)));
  waits('its DONE names what waits', done.out, root, ['function:countOrders', 'function:doOrders'], 'orders');
  ok(done.out.includes(CMD(root, 'next --build none --area orders')), 'and the command that goes on with the plan waiting ' + J(done.out));
  const p = planJson(root, '--area', 'orders');
  ok(J(p.items.map((x) => x.id + ' ' + x.change).sort()) === J(['function:countOrders new', 'function:doOrders changed']), 'kavana plan of the area shows both ' + J(p.items));
} catch (e) { crashed(e); }

// ------------------------------------------------------------------------------------------------ 10
section('(10) the code changes while the mapper works, with a plan waiting: --ok');
try {
  const root = atDone(), waiters = ['function:countTools', 'function:removeTool'];
  planRemove(root); addFn(root, COUNT_FN);
  edit(root, 'app/main.py', 'Name is required.', 'A name is required.');
  tool(root, 'next', '--build', 'none');
  edit(root, 'app/main.py', 'ORDER BY name', 'ORDER BY id');
  const stop = tool(root, 'next');
  ok(first(stop.out) === STOP_CHANGED, 'the run stops ' + J(said(stop)));
  const ran = drive(root, tool(root, 'next', '--ok'), { map: (out) => {
    edit(root, 'kavana/site.kav', 'the message Name is required', 'the message A name is required');
    edit(root, 'kavana/site.kav', 'in the order of the names', 'in the order they were added');
    answerMap(out, { clauses: { 'function:addTool/line:1': ['app/main.py:14-18'], 'page:ToolsPage/webpart:1': ['app/main.py:8-11', 'app/templates/index.html:9-15'] }, left: [], gaps: [] });
  } });
  const lists = ran.requests.length ? listsOf(ran.requests[0]) : [];
  ok(['CHANGED     function:addTool/line:1    ', 'CHANGED     page:ToolsPage/webpart:1    '].every((h) => lists.some((x) => x.startsWith(h))) && !(ran.requests[0] || '').includes('write its name into a log'),
    'the mapper gets both changes of the code, and none of the planned words ' + J(lists));
  ok(/^DONE: THE KAVANA FILES FOLLOW THE CODE AGAIN/.test(ran.end.out) && !ran.steps.includes('BUILD'), 'DONE ' + J(ran.steps) + J(said(ran.end)));
  waits('DONE: the plan still waits', ran.end.out, root, waiters);
  ok(J(planJson(root).items.map((x) => x.id).sort()) === J(waiters), 'kavana plan shows the two');
} catch (e) { crashed(e); }

section('(10) the code changes before the build of --build page:Count: --ok');
try {
  const root = atDone();
  planRemove(root); addPage(root, COUNT_PAGE); addFn(root, COUNT_FN);
  tool(root, 'next', '--build', 'page:Count');
  edit(root, 'app/main.py', 'ORDER BY name', 'ORDER BY id');
  const stop = tool(root, 'next');
  ok(first(stop.out) === STOP_CHANGED, 'the run stops ' + J(said(stop)));
  const ran = drive(root, tool(root, 'next', '--ok'), { build: (out) => countBuilder(root, out), map: (out) => {
    edit(root, 'kavana/site.kav', 'in the order of the names', 'in the order they were added');
    answerMap(out, { clauses: { 'page:ToolsPage/webpart:1': ['app/main.py:8-11', 'app/templates/index.html:9-15'] }, left: [], gaps: [] });
  } });
  const order = (ran.orders[0] || '').split('\n');
  ok(ran.steps[0] === 'REVIEW' && ran.steps.includes('BUILD') && order.includes('PLANNED, NOT FOR NOW: function:removeTool') && order.includes('+ page:Count') && !order.includes('~ function:removeTool'),
    'after --ok the run goes on with the same --build ' + J(ran.steps) + J(ran.orders[0]));
  ok(/^DONE: THE CHANGED LINES OF THE KAVANA FILES WERE BUILT/.test(ran.end.out), 'DONE ' + J(said(ran.end)));
  waits('DONE: removeTool waits', ran.end.out, root, ['function:removeTool']);
} catch (e) { crashed(e); }

// the rules of sign-in that a work order carries: the one on a sign-in that the app has, and the one on the keys
const OWN_RULE = '- Where the app has a sign-in already, use that one and its check. Do not replace it or add a second, unless the words in CHANGED ask for another way in.';
const KEYS_RULE = '- Keys are only names of settings in the environment. While one is missing, nobody gets in. No test person, no default password and no way around the check, also not while developing.';
// the third rule as it reads for existing code: only what CHANGED closes gets closed
const ONE_RULE = '- One function of the shared code answers who is signed in and whether he may go on. It runs before anything else of a request. Close what CHANGED closes, and nothing else: everything else stays as open or as closed as the code has it.';
// the section of the order: its head, the one on a sign-in of the app, seven rules of sign-in and the one on the keys
function ruled(order) {
  const at = order.indexOf('\nSIGN-IN '), block = at < 0 ? [] : order.slice(at + 1).split('\n\n')[0].split('\n');
  return block.length === 10 && block[1] === OWN_RULE && block[2].startsWith('- Use the sign-in of the technology') && block[4] === ONE_RULE && block[8].startsWith('- A role is given only on the server') && block[9] === KEYS_RULE &&
    !order.includes('What is not under Open is closed') && !order.includes('FRAME.md');
}

// an @auth that is allowed above a function and above website: planned, built by a builder, or left to wait
section('(11) @auth above a function of a mapped project is built as a change of it');
try {
  const root = atDone();
  edit(root, 'kavana/site.kav', 'function removeTool(', '@auth\nfunction removeTool(');
  const code = codeOf(root), none = tool(root, 'next', '--build', 'none');
  waits('--build none: it waits', none.out, root, ['function:removeTool']);
  ok(codeOf(root) === code && read(root, 'kavana/site.kav').includes('@auth\nfunction removeTool('), 'and nothing is changed ' + J(said(none)));
  const ran = drive(root, tool(root, 'next'), { build: (out) => {
    edit(root, 'app/main.py', 'def remove(id):\n', 'def remove(id):\n    if "user" not in session:\n        return "Sign in first.", 401\n');
    put(root, { '.kavana/reverse/build.txt': S('PLACE function:removeTool/line:1: app/main.py:25-32', 'done', '') });
  } });
  ok((ran.orders[0] || '').includes('@auth removeTool(id: number)'), 'the builder is told ' + J([ran.steps, ran.orders[0] || said(ran.end)]));
  ok(/^DONE: THE CHANGED LINES OF THE KAVANA FILES WERE BUILT/.test(ran.end.out) && J(planJson(root).items) === '[]', 'and after DONE nothing is planned ' + J(said(ran.end)));
} catch (e) { crashed(e); }

section('(11) @auth above website of a mapped project is built for the pages that it closes');
try {
  const root = atDone();
  edit(root, 'kavana/site.kav', 'website ToolShed {', '@auth\nwebsite ToolShed {');
  const ran = drive(root, tool(root, 'next'), { build: (out) => {
    edit(root, 'app/main.py', 'def index():\n', 'def index():\n    if "user" not in session:\n        return "Sign in first.", 401\n');
    put(root, { '.kavana/reverse/build.txt': S('PLACE page:ToolsPage/webpart:1: app/main.py:8-13, app/templates/index.html:9-15', 'NONE page:ToolsPage/webpart:2: the form stays as it is', 'done', '') });
  } });
  ok((ran.orders[0] || '').includes('~ page:ToolsPage') && (ran.orders[0] || '').includes('/ @auth'), 'the builder is told of the page ' + J([ran.steps, ran.orders[0] || said(ran.end)]));
  ok(ruled(ran.orders[0] || ''), 'the first sign-in of the app, so the order has the rules of sign-in ' + J(ran.orders[0]));
  ok(/^DONE: THE CHANGED LINES OF THE KAVANA FILES WERE BUILT/.test(ran.end.out) && J(planJson(root).items) === '[]', 'and after DONE nothing is planned ' + J(said(ran.end)));
} catch (e) { crashed(e); }

// words above website on how people sign in, in a mapped project: the site is built with what is closed, unless the code
// closes something already, and the builder gets the rules of sign-in
const SIGN_IN_SAID = '@auth("google account")\nwebsite ToolShed {';
// the builder of the planned sign-in, made up: one function that answers who is signed in, and the page at "/" closed by it
function guardBuilder(root, out) {
  const asked = [...fs.readFileSync(inFile(out, /^work: (.*)$/m), 'utf8').matchAll(/^ {4}(\S+) {8}PLACE or NONE$/gm)].map((m) => m[1]);
  edit(root, 'app/main.py', 'app = Flask(__name__)\n', 'app = Flask(__name__)\n\n\ndef signed_in():\n    return "user" in session\n');
  edit(root, 'app/main.py', 'def index():\n', 'def index():\n    if not signed_in():\n        return "Sign in first.", 401\n');
  const places = { 'site/sign-in': 'app/main.py:8-9', 'page:ToolsPage/webpart:1': 'app/main.py:12-17, app/templates/index.html:9-15' };
  put(root, { '.kavana/reverse/build.txt': S(...asked.map((a) => (places[a] ? 'PLACE ' + a + ': ' + places[a] : 'NONE ' + a + ': it stays as it is')), 'done', '') });
}

section('(12) --build page:ToolsPage takes the planned sign-in of the site along, with the rules of sign-in');
try {
  const root = atDone();
  edit(root, 'kavana/site.kav', 'website ToolShed {', SIGN_IN_SAID);
  const p = tool(root, 'plan');
  ok(/\n~ page:ToolsPage [^\n]*\n(?: {4}[^\n]*\n)*? {4}needs: site \(planned too\)\n/.test(p.out) && J(itemOf(planJson(root), 'page:ToolsPage').needs) === J(['site']), 'plan: the page needs the site ' + J(said(p)));
  const ran = drive(root, tool(root, 'next', '--build', 'page:ToolsPage'), { build: (out) => guardBuilder(root, out) });
  const order = ran.orders[0] || '';
  ok(order.includes('\n~ site\n') && order.includes('\n    site/sign-in') && order.includes('\n~ page:ToolsPage\n') && !order.includes('PLANNED, NOT FOR NOW'), 'the order has the site and the page ' + J([ran.steps, order || said(ran.end)]));
  ok(ruled(order), 'and the rules of sign-in ' + J(order));
  ok(/^DONE: THE CHANGED LINES OF THE KAVANA FILES WERE BUILT/.test(ran.end.out) && J(planJson(root).items) === '[]', 'and after DONE nothing is planned ' + J(said(ran.end)));
} catch (e) { crashed(e); }

section('(12) a plain next gives the builder the rules of sign-in too');
try {
  const root = atDone();
  edit(root, 'kavana/site.kav', 'website ToolShed {', SIGN_IN_SAID);
  const ran = drive(root, tool(root, 'next'), { build: (out) => guardBuilder(root, out) });
  ok(ruled(ran.orders[0] || ''), 'the rules of sign-in ' + J([ran.steps, ran.orders[0] || said(ran.end)]));
  ok(/^DONE: THE CHANGED LINES OF THE KAVANA FILES WERE BUILT/.test(ran.end.out), 'DONE ' + J(said(ran.end)));
} catch (e) { crashed(e); }

// a mapped app that signs people in: its page at "/" was closed by a build
function closedApp() {
  const root = atDone();
  edit(root, 'kavana/site.kav', '    page ToolsPage', '    @auth\n    page ToolsPage');
  const ran = drive(root, tool(root, 'next'), { build: (out) => {
    edit(root, 'app/main.py', 'def index():\n', 'def index():\n    if "user" not in session:\n        return "Sign in first.", 401\n');
    put(root, { '.kavana/reverse/build.txt': S('PLACE page:ToolsPage/webpart:1: app/main.py:8-13, app/templates/index.html:9-15', 'NONE page:ToolsPage/webpart:2: the form stays as it is', 'done', '') });
  } });
  if (!/^DONE: THE CHANGED LINES/.test(ran.end.out)) throw new Error('the page was not closed: ' + J(said(ran.end)));
  return root;
}
// the first work order of a run: the reviews before it are made up, and the run is left there
function firstOrder(root, ...args) {
  let r = tool(root, ...args);
  for (let i = 0; i < 4 && /^STEP: REVIEW /.test(r.out); i++) { reviewer(r.out); r = tool(root, ...command(r.out)); }
  if (!/^STEP: BUILD /.test(r.out)) throw new Error('no work order: ' + J(said(r)));
  return fs.readFileSync(inFile(r.out, /^work: (.*)$/m), 'utf8');
}

section('(12) where a page is closed already, a new closed page does not need the site');
try {
  const root = closedApp();
  edit(root, 'kavana/site.kav', 'website ToolShed {', SIGN_IN_SAID);
  addPage(root, PLAIN_PAGE);
  const p = planJson(root);
  ok(J(p.items.map((x) => x.id).sort()) === J(['page:Count', 'site']) && J(itemOf(p, 'page:Count').needs) === J([]), 'the new page uses the sign-in that there is ' + J(p));
} catch (e) { crashed(e); }

// The rules go also with a sign-in that comes from the words above a page, and not where the app signs people in already and
// no words on sign-in change.
// The builder of a page Count that is closed, made up: its route after the last one, with the check
function countClosedBuilder(root, out) {
  const asked = [...fs.readFileSync(inFile(out, /^work: (.*)$/m), 'utf8').matchAll(/^ {4}(\S+) {8}PLACE or NONE$/gm)].map((m) => m[1]);
  put(root, { 'app/main.py': read(root, 'app/main.py') + S('', '', '@app.route("/count")', 'def count():', '    if "user" not in session:', '        return "Sign in first.", 401', '    return render_template("count.html")', ''),
    'app/templates/count.html': S('<!doctype html>', '<h1>Tool count</h1>', '<p>the tools</p>', '') });
  const places = { 'page:Count/access': 'app/main.py:33-37', 'page:Count/webpart:1': 'app/templates/count.html:1-2', 'page:Count/webpart:2': 'app/templates/count.html:3' };
  put(root, { '.kavana/reverse/build.txt': S(...asked.map((a) => (places[a] ? 'PLACE ' + a + ': ' + places[a] : 'NONE ' + a + ': it stays as it is')), 'done', '') });
}

section('(13) a first sign-in that comes from the words above a page has the rules of sign-in');
try {
  const root = atDone();
  addPage(root, '    @auth("user and password")\n' + PLAIN_PAGE);
  const ran = drive(root, tool(root, 'next'), { build: (out) => countClosedBuilder(root, out) });
  const order = ran.orders[0] || '';
  ok(ruled(order) && !order.includes('site/sign-in'), 'the order has the rules, with no words above website ' + J([ran.steps, order || said(ran.end)]));
  ok(/^DONE: THE CHANGED LINES OF THE KAVANA FILES WERE BUILT/.test(ran.end.out) && J(planJson(root).items) === '[]', 'and after DONE nothing is planned ' + J(said(ran.end)));
} catch (e) { crashed(e); }

section('(13) where the app signs people in and no words on sign-in change, the order has no rules of sign-in');
try {
  const root = closedApp();
  edit(root, 'kavana/site.kav', FORM_SAYS, FORM_PLANNED);
  const order = firstOrder(root, 'next');
  ok(order.includes('\n~ page:ToolsPage\n') && !order.includes('SIGN-IN'), 'a new text on a closed page ' + J(order));
} catch (e) { crashed(e); }
try {
  const root = closedApp();
  edit(root, 'kavana/site.kav', FORM_SAYS, FORM_PLANNED);
  addPage(root, '    @auth\n' + PLAIN_PAGE);
  const order = firstOrder(root, 'next', '--build', 'page:Count');
  ok(order.includes('\nPLANNED, NOT FOR NOW: page:ToolsPage\n') && order.includes('\n+ page:Count\n') && !order.includes('SIGN-IN'), 'a new closed page, while the closed one waits ' + J(order));
} catch (e) { crashed(e); }

console.log('\n' + passes + ' ok, ' + failures + ' failed');
console.log(failures ? failures + ' FAILURE(S)' : 'ALL PASSED');
process.exit(failures ? 1 : 0);
