// Kavana for existing code, planning on a system that works already: kavana plan, what the Kavana files say and the code does
// not do yet, and what is in the code, and the refusals of kavana next --build that need no run. A made-up app is mapped once
// (as test8.mjs does it, and test10.mjs for the areas), and every case works on a copy of its folder. The tool is
// KAVANA_TOOL, or else the one of the plugin (node build-cli.mjs <folder> builds it). The last line is `N FAILURE(S)` or
// `ALL PASSED`, and the exit code is 1 when a check failed.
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
const slash = (p) => p.replace(/\\/g, '/');
const sorted = (list) => (list || []).slice().sort();

const TMP = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'kavana-test15-'));
process.on('exit', () => fs.rmSync(TMP, { recursive: true, force: true }));
let folders = 0;
function put(root, files) {
  for (const [name, text] of Object.entries(files)) { const f = path.join(root, name); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text, 'utf8'); }
}
function folder(files) { const root = path.join(TMP, 'p' + (++folders)); fs.mkdirSync(root); put(root, files); return root; }
function copy(from) { const root = path.join(TMP, 'p' + (++folders)); fs.cpSync(from, root, { recursive: true }); return root; }
const read = (root, name) => fs.readFileSync(path.join(root, name), 'utf8');
const there = (root, name) => fs.existsSync(path.join(root, name));
// a text of a file with one part for another; the part must be there
function swap(text, from, to) {
  if (typeof from === 'string' ? !text.includes(from) : !from.test(text)) throw new Error('not in the file: ' + from);
  return text.replace(from, to);
}
const edit = (root, name, from, to) => put(root, { [name]: swap(read(root, name), from, to) });
// the number of the line on which a part of a text stands
function lineOf(text, part) { const i = text.indexOf(part); if (i < 0) throw new Error('not in the text: ' + part); return text.slice(0, i).split('\n').length; }

const env = () => ({ ...process.env, KAVANA_HOME: path.join(TMP, 'home'), CLAUDE_CODE_EFFORT_LEVEL: '', CLAUDE_CODE_SUBAGENT_MODEL: '' });
function run(args, cwd) {
  const r = spawnSync(process.execPath, [TOOL, ...args], { cwd: cwd, encoding: 'utf8', timeout: 300000, maxBuffer: 64e6, env: env() });
  return { code: r.status, out: r.stdout || '', err: r.stderr || '' };
}
// in the folder of the project: a tool that loses --dir still works on the copy
const tool = (root, ...args) => run([...args, '--dir', root, '--date', '2026-12-22'], root);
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
// a command, and whether it left every byte and every file of the project as it was
function looked(root, ...args) { const was = snapshot(root), r = tool(root, ...args); return { ...r, wrote: snapshot(root) !== was }; }
const first = (out) => out.split('\n')[0];
const CMD = (root, rest) => 'node "' + slash(TOOL) + '" ' + rest + ' --dir "' + slash(root) + '"';
const NEXT = (root, more = '') => CMD(root, 'next' + more);
const jsonOf = (r) => { try { return JSON.parse(r.out); } catch (e) { return null; } };

// ------------------------------------------------------------------------------------------------ what kavana plan prints
// the entries of the PLANNED list: { sign, id, head, lines }
function entries(out) {
  const lines = out.split('\n'), at = lines.findIndex((l) => /^PLANNED, NOT IN THE CODE YET \(\d+\)$/.test(l)), got = [];
  for (let i = at + 1; at >= 0 && i < lines.length; i++) {
    const m = /^([+~-]) (\S+)/.exec(lines[i]);
    if (m) got.push({ sign: m[1], id: m[2], head: lines[i], lines: [] });
    else if (got.length && lines[i].startsWith('    ')) got[got.length - 1].lines.push(lines[i]);
    else break;
  }
  return got;
}
const entry = (list, id) => list.find((e) => e.id === id) || { head: '', lines: [] };
// the head of the IN THE CODE list and its lines, one for each kind
function inCode(out) {
  const lines = out.split('\n'), at = lines.findIndex((l) => /^IN THE CODE \(\d+\)$/.test(l)), got = [];
  for (let i = at + 1; at >= 0 && i < lines.length && lines[i].startsWith('  '); i++) got.push(lines[i]);
  return { head: at >= 0 ? lines[at] : '', lines: got.sort() };
}
const NOTHING = 'NOTHING IS PLANNED: THE CODE HAS ALL THAT THE KAVANA FILES SAY.';
const YES = 'An agent then changes the code: run one of these only after the user said yes to it.';
const RUNNING = 'A run is under way here. What it finds is not in this list yet.';
const ONE_PART = 'To build one part of it, with what it needs, run:';
// the two ways to build at the end of a plan: all of it, and one part of those that are planned
function offersBuild(out, root, ids, area = '') {
  const lines = out.split('\n'), at = lines.indexOf(ONE_PART);
  return out.includes(S('To build all of the plan, run:', NEXT(root, area), ONE_PART, '')) && at >= 0 && ids.some((id) => lines[at + 1] === NEXT(root, ' --build ' + id + area)) && lines[at + 2] === YES;
}

// ------------------------------------------------------------------------------------------------ the app: three routes (test8.mjs)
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

// the made-up agents of the first mapping of the app
const SITE = S('@html @python @css', 'website ToolShed {', '    page ToolsPage at "/" {', '        webpart("to map")', '        webpart("to map")', '    }', '}',
  'function addTool(name: text) {', '    "to map"', '    "to map"', '}', 'function removeTool(id: number) {', '    "to map"', '}', '');
const STORE = S('@sqlite', 'database ShedData {', '    table Tools "The tools of the shed." {', '        name: text "The name of the tool."', '    }', '}', '');
const OUTLINE = { slices: [{ name: 'pages', kav: ['kavana/site.kav'], code: ['app/main.py', 'app/templates/index.html'] }, { name: 'store', kav: ['kavana/store.kav'], code: ['app/schema.sql', 'app/static/style.css'] }] };
const SAVE_SAYS = 'save the tool, then show the list again', REMOVE_SAYS = 'remove the tool with this id, then show the list again';
const SITE_DONE = S('@html @python @css', 'website ToolShed {', '    page ToolsPage at "/" {', '        webpart("every tool by its name, in the order of the names, each with a button that removes it")', '        webpart("a form that adds a tool by its name")', '    }', '}',
  'function addTool(name: text) {', '    "refuse an empty name with the message Name is required"', '    "' + SAVE_SAYS + '"', '}', 'function removeTool(id: number) {', '    "' + REMOVE_SAYS + '"', '}', '');
const PAGES_ANSWER = {
  clauses: {
    'page:ToolsPage/webpart:1': ['app/main.py:8-11', 'app/templates/index.html:9-15'], 'page:ToolsPage/webpart:2': ['app/templates/index.html:5-8'],
    'function:addTool/line:1': ['app/main.py:14-18'], 'function:addTool/line:2': ['app/main.py:19-22'], 'function:removeTool/line:1': ['app/main.py:25-30']
  },
  left: [{ at: 'app/main.py:1-5', why: 'setup', says: 'Imports and the app.' }, { at: 'app/templates/index.html:1-4', why: 'plumbing', says: 'The head of the page.' }],
  gaps: []
};
const STORE_ANSWER = {
  clauses: { 'database:ShedData/engine': ['app/schema.sql:1'], 'table:Tools/column:name': ['app/schema.sql:3-6'] },
  left: [{ at: 'app/static/style.css', why: 'style', says: 'The look of the page.' }],
  gaps: [{ at: 'table:Tools', says: 'The id of a tool is made by the database.' }]
};
const mapper = (root, slice, answer, kav) => put(root, { ...kav, ['.kavana/reverse/map/' + slice + '.json']: JSON.stringify(answer) });

// every first mapping starts with a plan: the planner, made up, and AREAS PLANNED
function firstPlan(root) {
  const r = tool(root, 'next'), request = /^request: (.*)$/m.exec(r.out);
  if (!/^STEP: PLAN /.test(r.out) || !request) throw new Error('no step of the plan: ' + r.out + r.err);
  fs.writeFileSync(/^answer:     (.*)$/m.exec(fs.readFileSync(request[1], 'utf8'))[1], JSON.stringify({ about: 'The shed of tools.', how: ['Each route becomes a function, and each page a page.'] }));
  const p = tool(root, 'next');
  if (!/^AREAS PLANNED: /.test(p.out)) throw new Error('not planned: ' + p.out + p.err);
}
// a new project at the map step: the mapping is under way, and there is no mapping yet
function atMap() {
  const root = folder(APP);
  tool(root, 'init', '--existing');
  firstPlan(root);
  tool(root, 'next');
  put(root, { 'kavana/site.kav': SITE, 'kavana/store.kav': STORE, '.kavana/reverse/outline.json': JSON.stringify(OUTLINE) });
  const r = tool(root, 'next');
  if (!/^STEP: MAP /.test(r.out)) throw new Error('no map step: ' + r.out + r.err);
  return root;
}
function reviewAnswer(root) {
  const request = read(root, '.kavana/review-request.md'), about = /"about": "(\w+)"/.exec(request);
  put(root, { '.kavana/review-answer.json': JSON.stringify({ source: /"source": "([0-9a-f]+)"/.exec(request)[1], ...(about ? { about: about[1] } : {}), verdict: 'ready', summary: 'A list of tools.',
    descriptions: [...request.matchAll(/^ {2}([de]\d+) /gm)].map((m) => ({ id: m[1], intent: 'Say what the code does.' })), findings: [] }) });
}
const sheetNames = (out) => [...out.matchAll(/^kavana-map-checker {3}sheet: .*\/check\/([a-z0-9-]+)\.md$/gm)].map((m) => m[1]);
// the app, mapped to the end
function mappedApp() {
  const root = atMap();
  mapper(root, 'pages', PAGES_ANSWER, { 'kavana/site.kav': SITE_DONE });
  mapper(root, 'store', STORE_ANSWER, {});
  tool(root, 'next');
  reviewAnswer(root);
  let r = tool(root, 'next');
  for (let i = 0; i < 9 && sheetNames(r.out).length; i++) {
    put(root, Object.fromEntries(sheetNames(r.out).map((s) => ['.kavana/reverse/check/' + s + '.txt', 'passed\n'])));
    r = tool(root, 'next');
  }
  if (!/^DONE: /.test(r.out) || !there(root, 'kavana/kavana-map.json')) throw new Error('the app was not mapped: ' + r.out + r.err);
  return root;
}

// ------------------------------------------------------------------------------------------------ the plan of four changes
// a new page that names a new function, a new function, a changed line, and a function that is taken out
const PAGE_SAYS = 'a line that says how many tools there are', COUNT_SAYS = 'count the tools and give the number';
const TRIM_SAYS = 'save the tool with its name trimmed, then show the list again';
const NEW_PAGE = S('    page Reports at "/reports" {', '        webpart({', '            human:  "' + PAGE_SAYS + '",', '            intent: "One line with the number that {countTools} gives.",', '            agent:  ""', '        })', '    }', '');
const NEW_FUNCTION = S('function countTools() {', '    "' + COUNT_SAYS + '"', '}', '');
function planFour(root) {
  let t = read(root, 'kavana/site.kav');
  const end = t.lastIndexOf('}', t.indexOf('function addTool('));   // where the block of the website ends
  t = t.slice(0, end) + NEW_PAGE + t.slice(end);
  t = swap(t, SAVE_SAYS, TRIM_SAYS);
  t = swap(t, /function removeTool\([\s\S]*?\n\}\n/, '');
  put(root, { 'kavana/site.kav': t + (t.endsWith('\n') ? '' : '\n') + NEW_FUNCTION });
  return root;
}
const FOUR_IDS = ['function:addTool', 'function:countTools', 'function:removeTool', 'page:Reports'];
// the first lines of the four entries, as the Kavana file stands now
function fourHeads(root) {
  const t = read(root, 'kavana/site.kav'), at = (part) => 'kavana/site.kav, line ' + lineOf(t, part);
  return ['~ function:addTool    ' + at('function addTool('), '+ function:countTools    ' + at('function countTools('), '- function:removeTool    (taken out)', '+ page:Reports    ' + at('page Reports ')];
}
const LINE_2 = '    line:2    was:  ' + SAVE_SAYS + '        now:  ' + TRIM_SAYS;
const NEEDS = '    needs: function:countTools (planned too)';
const UNKNOWN = '(what it said is not kept on this machine)';
const ALL_BUILT = ['database:ShedData', 'function:addTool', 'function:removeTool', 'page:ToolsPage', 'site', 'table:Tools'];
const ALL_IN_CODE = ['  database (1): ShedData', '  function (2): addTool, removeTool', '  page (1): ToolsPage', '  site', '  table (1): Tools'];
const BUILT_BESIDE = ['database:ShedData', 'page:ToolsPage', 'site', 'table:Tools'];
const IN_CODE_BESIDE = ['  database (1): ShedData', '  page (1): ToolsPage', '  site', '  table (1): Tools'];
const changeCode = (root) => edit(root, 'app/main.py', 'Name is required.', 'A name is required.');

let MAPPED = null, FOUR = null;
section('a made-up app is mapped once');
try {
  MAPPED = mappedApp();
  FOUR = planFour(copy(MAPPED));
  const found = jsonOf(tool(FOUR, 'check', '--json'));
  ok(there(FOUR, 'kavana/kavana-map.json') && there(FOUR, '.kavana/built-source.json') && found && !found.some((d) => d.severity === 'error'),
    'mapped, and the four changes leave the Kavana files without an error ' + J(found));
} catch (e) { crashed(e); }

// ================================================================================================ nothing planned
section('nothing planned: the code has all that the Kavana files say');
try {
  const root = copy(MAPPED), r = looked(root, 'plan');
  ok(r.code === 0 && r.err === '' && first(r.out) === NOTHING && !r.wrote, 'the first line, exit 0, and no file of the project changes ' + J([r.code, r.out, r.err, r.wrote]));
  const got = inCode(r.out);
  ok(got.head === 'IN THE CODE (6)' && J(got.lines) === J(ALL_IN_CODE), 'all six parts are in the code ' + J(got));
  ok(!r.out.includes('PLANNED, NOT IN THE CODE YET') && !r.out.includes('THE CODE CHANGED') && !r.out.includes('To build') && !r.out.includes('To have') && !r.out.includes('--build') && !r.out.includes(RUNNING),
    'and nothing to build, nothing to follow, no run ' + J(r.out));
  const j = looked(root, 'plan', '--json'), data = jsonOf(j) || {};
  ok(j.code === 0 && !j.wrote && data.existing === true && J(data.items) === J([]) && J(sorted(data.built)) === J(ALL_BUILT) && J(data.changedCode) === J([]) && data.running === false,
    'the same as JSON ' + J([j.code, j.out, j.err]));
} catch (e) { crashed(e); }

// ================================================================================================ the four changes
section('a new page, a new function, a changed line and a taken-out function are exactly these four entries');
try {
  const root = copy(FOUR), r = looked(root, 'plan');
  ok(r.code === 0 && r.err === '' && first(r.out) === 'PLANNED, NOT IN THE CODE YET (4)' && !r.wrote, 'four are planned, exit 0, and no file of the project changes ' + J([r.code, r.out, r.err, r.wrote]));
  const got = entries(r.out);
  ok(J(sorted(got.map((e) => e.head))) === J(sorted(fourHeads(root))), 'each with its sign, its file and its line ' + J([got.map((e) => e.head), fourHeads(root)]));
  ok(J(entry(got, 'function:addTool').lines) === J([LINE_2]), 'the changed line, was and now, and nothing else of that function ' + J(entry(got, 'function:addTool')));
  ok(J(sorted(entry(got, 'function:countTools').lines)) === J(sorted(['    signature    new: countTools()', '    line:1    new: ' + COUNT_SAYS])), 'the new function ' + J(entry(got, 'function:countTools')));
  ok(J(sorted(entry(got, 'function:removeTool').lines)) === J(sorted(['    signature    was:  removeTool(id: number)', '    line:1    was:  ' + REMOVE_SAYS])), 'the function that is taken out ' + J(entry(got, 'function:removeTool')));
  const page = entry(got, 'page:Reports').lines, PARTS = ['    route    new: /reports', '    webpart:1    new: ' + PAGE_SAYS, NEEDS];
  ok(PARTS.every((l) => page.includes(l)) && page.every((l) => PARTS.includes(l) || l.startsWith('    composition')), 'the new page, with the planned function that it needs ' + J(page));
  ok(got.filter((e) => e.lines.some((l) => l.startsWith('    needs:'))).length === 1, 'and no other entry needs anything ' + J(got));
  const code = inCode(r.out);
  ok(code.head === 'IN THE CODE (4)' && J(code.lines) === J(IN_CODE_BESIDE), 'the rest is in the code ' + J(code));
  ok(offersBuild(r.out, root, FOUR_IDS) && r.out.trimEnd().endsWith(YES), 'at the end the two ways to build, and the yes of the user ' + J(r.out));
  ok(!r.out.includes('THE CODE CHANGED') && !r.out.includes('may be in it already') && !r.out.includes('--build none') && !r.out.includes(RUNNING), 'the code did not change, and no run waits ' + J(r.out));
} catch (e) { crashed(e); }

section('the same as JSON');
try {
  const root = copy(FOUR), r = looked(root, 'plan', '--json'), data = jsonOf(r);
  ok(r.code === 0 && r.err === '' && !r.wrote && data && data.existing === true && data.running === false && J(data.changedCode) === J([]), 'one JSON object, and no file changes ' + J([r.code, r.out, r.err, r.wrote]));
  const items = (data && data.items) || [], item = (id) => items.find((x) => x.id === id) || {};
  const clauses = (id) => (item(id).clauses || []).filter((c) => c.key !== 'composition');
  ok(J(sorted(items.map((x) => x.id))) === J(FOUR_IDS) && J(['function:addTool', 'function:countTools', 'function:removeTool', 'page:Reports'].map((id) => item(id).change)) === J(['changed', 'new', 'removed', 'new']),
    'the four, with what happens to each ' + J(items));
  ok(J(item('page:Reports').needs) === J(['function:countTools']) && ['function:addTool', 'function:countTools', 'function:removeTool'].every((id) => J(item(id).needs) === J([])), 'and what each needs ' + J(items.map((x) => [x.id, x.needs])));
  const t = read(root, 'kavana/site.kav');
  ok([['function:addTool', 'function addTool('], ['function:countTools', 'function countTools('], ['page:Reports', 'page Reports ']].every(([id, part]) => item(id).file === 'kavana/site.kav' && item(id).line === lineOf(t, part)),
    'with file and line ' + J(items.map((x) => [x.id, x.file, x.line])));
  const changed = clauses('function:addTool');
  ok(changed.length === 1 && changed[0].op === '~' && changed[0].key === 'line:2' && String(changed[0].was).includes(SAVE_SAYS) && String(changed[0].now).includes(TRIM_SAYS), 'the changed clause ' + J(changed));
  const added = clauses('function:countTools'), gone = clauses('function:removeTool'), page = clauses('page:Reports');
  ok(J(sorted(added.map((c) => c.op + ' ' + c.key))) === J(['+ line:1', '+ signature']) && added.some((c) => String(c.now).includes(COUNT_SAYS)) &&
    J(sorted(gone.map((c) => c.op + ' ' + c.key))) === J(['- line:1', '- signature']) && gone.some((c) => String(c.was).includes(REMOVE_SAYS)) &&
    J(sorted(page.map((c) => c.op + ' ' + c.key))) === J(['+ route', '+ webpart:1']) && page.some((c) => String(c.now).includes(PAGE_SAYS)),
    'the clauses of the new and of the taken-out parts ' + J([added, gone, page]));
  ok(J(sorted(data && data.built)) === J(BUILT_BESIDE), 'and what is in the code ' + J(data && data.built));
} catch (e) { crashed(e); }

section('without built-source.json the old words are not known, and plan makes no file anew');
try {
  const root = copy(FOUR);
  fs.rmSync(path.join(root, '.kavana', 'built-source.json'));
  const r = looked(root, 'plan'), got = entries(r.out);
  ok(r.code === 0 && first(r.out) === 'PLANNED, NOT IN THE CODE YET (4)' && !r.wrote && !there(root, '.kavana/built-source.json'), 'the same four, and nothing is written ' + J([r.code, r.out, r.err, r.wrote]));
  ok(J(entry(got, 'function:addTool').lines) === J(['    line:2    was:  ' + UNKNOWN + '        now:  ' + TRIM_SAYS]), 'the changed line says that the old words are not kept ' + J(entry(got, 'function:addTool')));
  ok(J(sorted(entry(got, 'function:removeTool').lines)) === J(sorted(['    signature    was:  ' + UNKNOWN, '    line:1    was:  ' + UNKNOWN])), 'and so does what was taken out ' + J(entry(got, 'function:removeTool')));
  const other = copy(FOUR);
  fs.rmSync(path.join(other, '.gitignore'), { force: true });
  const p = looked(other, 'plan');
  ok(p.code === 0 && !p.wrote && !there(other, '.gitignore'), 'plan writes no .gitignore either ' + J([p.code, p.err, p.wrote]));
} catch (e) { crashed(e); }

// ================================================================================================ the code changed
section('code that changed since the mapping, with a plan');
try {
  const root = copy(FOUR);
  changeCode(root);
  const r = looked(root, 'plan');
  ok(r.code === 0 && !r.wrote && first(r.out) === 'PLANNED, NOT IN THE CODE YET (4)' && J(sorted(entries(r.out).map((e) => e.id))) === J(FOUR_IDS), 'the plan is the same ' + J([r.code, r.out, r.err, r.wrote]));
  ok(r.out.includes(S('THE CODE CHANGED SINCE THE MAPPING (1): app/main.py', 'Some of the plan may be in it already. To have the Kavana files follow the code, and build nothing, run:', NEXT(root, ' --build none'), '')),
    'the changed file is named, with the way to follow it and build nothing ' + J(r.out));
  ok(offersBuild(r.out, root, FOUR_IDS), 'and the ways to build stand after it ' + J(r.out));
  const data = jsonOf(looked(root, 'plan', '--json')) || {};
  ok(J(data.changedCode) === J(['app/main.py']) && data.running === false && (data.items || []).length === 4, 'the same as JSON ' + J(data));
} catch (e) { crashed(e); }

section('code that changed, and nothing planned');
try {
  const root = copy(MAPPED);
  put(root, { 'app/main.py': read(root, 'app/main.py') + '\n\n' });
  const blank = looked(root, 'plan');
  ok(blank.code === 0 && first(blank.out) === NOTHING && !blank.out.includes('THE CODE CHANGED') && J((jsonOf(tool(root, 'plan', '--json')) || {}).changedCode) === J([]), 'blank lines are no change of the code ' + J(blank.out));
  changeCode(root);
  const r = looked(root, 'plan');
  ok(r.code === 0 && r.err === '' && !r.wrote && first(r.out) === NOTHING && r.out.includes('THE CODE CHANGED SINCE THE MAPPING (1): app/main.py') && r.out.includes(S('To have the Kavana files follow it, run:', NEXT(root), '')),
    'nothing is planned, and the Kavana files can follow the code ' + J([r.code, r.out, r.err, r.wrote]));
  ok(!r.out.includes('--build') && !r.out.includes('To build') && !r.out.includes('may be in it already'), 'there is nothing to build ' + J(r.out));
  const data = jsonOf(tool(root, 'plan', '--json')) || {};
  ok(J(data.items) === J([]) && J(data.changedCode) === J(['app/main.py']), 'the same as JSON ' + J(data));
} catch (e) { crashed(e); }

// ================================================================================================ errors, no mapping, a run
section('Kavana files with errors: their lines, and exit 1');
try {
  const root = copy(FOUR);
  edit(root, 'kavana/site.kav', 'function countTools() {', 'function countTools() {{');
  for (const args of [['plan'], ['plan', '--json']]) {
    const r = looked(root, ...args), said = r.out + r.err;
    ok(r.code === 1 && !r.wrote && (args.length > 1 || /kavana\/site\.kav:\d+:\d+ {2}error K\d+ {2}/.test(said)) && !/PLANNED, NOT IN THE CODE YET|IN THE CODE \(|NOTHING IS PLANNED/.test(said),
      'kavana ' + args.join(' ') + ': the errors, and no list ' + J([r.code, r.out, r.err, r.wrote]));
  }
} catch (e) { crashed(e); }

section('no mapping yet: said in one line, and exit 2');
try {
  const NOT_MAPPED = 'the code is not mapped yet, so nothing says what is in it. Run  kavana next  first. Nothing was done.';
  const fresh = folder(APP);
  tool(fresh, 'init', '--existing');
  for (const [label, root] of [['right after init', fresh], ['while the first mapping is under way', atMap()]]) {
    for (const args of [['plan'], ['plan', '--json']]) {
      const r = looked(root, ...args);
      ok(r.code === 2 && (r.out + r.err).includes(NOT_MAPPED) && !r.wrote, label + ', kavana ' + args.join(' ') + ' ' + J([r.code, r.out, r.err, r.wrote]));
    }
  }
} catch (e) { crashed(e); }

section('a run under way: the last line says so');
try {
  const root = copy(MAPPED);
  changeCode(root);
  const step = tool(root, 'next');
  const r = looked(root, 'plan');
  ok(/^STEP: MAP /.test(step.out) && r.code === 0 && !r.wrote && r.out.trimEnd().endsWith('\n' + RUNNING), 'while the Kavana files follow the code ' + J([first(step.out), r.code, r.out, r.err, r.wrote]));
  ok((jsonOf(tool(root, 'plan', '--json')) || {}).running === true, 'and "running" is true as JSON');
  const build = copy(FOUR), asked = tool(build, 'next');
  const p = looked(build, 'plan');
  ok(/^STEP: /.test(asked.out) && p.code === 0 && !p.wrote && first(p.out) === 'PLANNED, NOT IN THE CODE YET (4)' && p.out.trimEnd().endsWith('\n' + RUNNING), 'while the plan is being built ' + J([first(asked.out), p.code, p.out, p.err, p.wrote]));
} catch (e) { crashed(e); }

// ================================================================================================ look, brief, decide, a site
section('look names the command');
try {
  const root = copy(FOUR), r = looked(root, 'look'), lines = r.out.split('\n'), at = lines.indexOf('To see what is planned and not in the code yet, run:');
  ok(r.code === 0 && !r.wrote && at >= 0 && lines[at + 1].trim() === CMD(root, 'plan') && at < lines.indexOf('To read it in a browser, run:'), 'before the line of the browser ' + J([r.out, r.err, r.wrote]));
  const under = (head) => { const i = lines.indexOf(head); return i < 0 ? '' : lines[i + 1].trim(); };
  ok(lines.includes('PLANNED, NOT IN THE CODE YET: 4 parts. A plain next builds what is planned: an agent then changes the code.') &&
    under('To bring the Kavana files up to date with the code and build nothing of the plan, run:') === CMD(root, 'next --build none') &&
    under('To build what is planned, only after the user said yes to it, run:') === CMD(root, 'next') && !r.out.includes('To bring it up to date after'),
    'while something is planned it says so, and how to follow the code and build nothing ' + J(r.out));
  const clean = looked(copy(MAPPED), 'look').out;
  ok(clean.includes('\nTo bring it up to date after the code or the Kavana files changed, run:\n  ') && !clean.includes('PLANNED'), 'with nothing planned, as before ' + J(clean));
} catch (e) { crashed(e); }

section('the parts of a page are given by their words, not by their numbers');
try {
  const root = copy(MAPPED);
  edit(root, 'kavana/site.kav', /(page ToolsPage at "\/" \{\n)/, '$1        webpart("a search box")\n');
  const r = looked(root, 'plan'), line = r.out.split('\n').find((l) => l.startsWith('    composition (its parts)')) || '';
  ok(line.includes('was:  "every tool by its name') && /now: {2}"a search box", then "every tool by its name.*", then "a form that adds a tool by its name"$/.test(line), 'was and now, part by part ' + J(r.out));
  ok(!r.out.includes('webpart#') && !looked(copy(FOUR), 'plan').out.includes('webpart#'), 'and no part is a number only ' + J(r.out));
} catch (e) { crashed(e); }

// @auth above a function and above website: in code that is there already no clause says who may use what, and
// a plan of one still counts
section('sign-in above a function and above website is planned, and not taken as done');
try {
  const fn = copy(MAPPED);
  edit(fn, 'kavana/site.kav', 'function removeTool(', '@auth\nfunction removeTool(');
  const f = looked(fn, 'plan');
  ok(f.out.startsWith('PLANNED, NOT IN THE CODE YET (1)\n~ function:removeTool ') && f.out.includes('    signature    was:  removeTool(id: number)        now:  @auth removeTool(id: number)') && !f.wrote,
    'above a function ' + J([f.out, f.err]));
  ok(looked(fn, 'look').out.includes('\nPLANNED, NOT IN THE CODE YET: 1 part. '), 'and look counts it ' + J(looked(fn, 'look').out));
  const site = copy(MAPPED);
  edit(site, 'kavana/site.kav', 'website ToolShed {', '@auth\nwebsite ToolShed {');
  const s = looked(site, 'plan');
  ok(s.out.startsWith('PLANNED, NOT IN THE CODE YET (1)\n~ page:ToolsPage ') && /\n {4}route {4}was: {2}\/ +now: {2}\/ @auth\n/.test(s.out) && !s.wrote,
    'above website, every page that it closes ' + J([s.out, s.err]));
  ok(looked(site, 'look').out.includes('\nPLANNED, NOT IN THE CODE YET: 1 part. '), 'and look counts it ' + J(looked(site, 'look').out));
} catch (e) { crashed(e); }

section('brief and decide still refuse existing code');
try {
  const root = copy(FOUR);
  for (const args of [['brief'], ['brief', 'page:ToolsPage'], ['decide', 'function:addTool/line:1', 'Trim the name.']]) {
    const r = looked(root, ...args);
    ok(r.code === 2 && r.err.includes('kavana ' + args[0] + ' is for a project that Kavana builds. This one describes existing code. Nothing was done.') && !r.wrote, 'kavana ' + args.join(' ') + ' ' + J([r.code, r.err, r.wrote]));
  }
} catch (e) { crashed(e); }

const NEEDS_VALUE = '--build needs none, or the parts to build as kavana plan names them, with commas between them. Nothing was done.';
const ONLY_EXISTING = '--build is for a project of existing code. Nothing was done.';
const ONLY_MAPPED = '--build is for code that is mapped already. Nothing was done.';
function refused(label, root, args, says) {
  const r = looked(root, ...args);
  ok(r.code !== 0 && (r.out + r.err).includes(says) && !r.wrote, label + ' ' + J([r.code, r.out, r.err, r.wrote]));
}
// what a refusal of names that are not planned says: the names, and what is planned now
function notPlanned(root, value) {
  const r = looked(root, 'next', '--build', value), m = /not planned: (.*?)\. Planned now: (.*?)\. Nothing was done\./.exec(r.out + r.err);
  return { r: r, fine: r.code !== 0 && !r.wrote && !!m, names: m ? sorted(m[1].split(/,\s*/)) : [], now: m ? sorted(m[2].split(/,\s*/)) : [] };
}

section('a site that Kavana builds: plan is as before, and --build is refused');
try {
  const root = folder({ 'src/site.kav': S('@html @python @css', 'website Bakery {', '    page Home at "/" {', '        webpart("the breads of today")', '    }', '}', '') });
  const r = tool(root, 'plan');
  ok(r.code === 2 && r.out.startsWith('NOT READY TO BUILD: ') && r.out.includes('# WORK ORDER\nPlan: 0 changed · 2 added · 0 removed') && !/PLANNED, NOT IN THE CODE YET|IN THE CODE \(|NOTHING IS PLANNED/.test(r.out) && there(root, '.kavana/plan.md'),
    'the work order, and .kavana/plan.md ' + J([r.code, r.out, r.err]));
  const data = jsonOf(tool(root, 'plan', '--json'));
  ok(data && data.gate && data.existing === undefined && data.items.length === 2 && data.items.every((i) => i.change === 'new'), 'and as JSON ' + J(data));
  refused('next --build none', root, ['next', '--build', 'none'], ONLY_EXISTING);
  refused('next --build page:Home', root, ['next', '--build', 'page:Home'], ONLY_EXISTING);
} catch (e) { crashed(e); }

section('--build: the refusals that need no run');
try {
  const root = copy(FOUR);
  refused('--build followed by another option has no value', root, ['next', '--build'], NEEDS_VALUE);
  refused('--build with an empty value', root, ['next', '--build', ''], NEEDS_VALUE);
  const was = snapshot(root), end = run(['next', '--build'], root);
  ok(end.code !== 0 && (end.out + end.err).includes(NEEDS_VALUE) && snapshot(root) === was, '--build as the last word has no value ' + J([end.code, end.out, end.err]));

  refused('with --source', root, ['next', '--build', 'none', '--source'], '--build goes with --code, not with --source. Nothing was done.');

  const one = notPlanned(root, 'page:Nope');
  ok(one.fine && J(one.names) === J(['page:Nope']) && J(one.now) === J(FOUR_IDS), 'a name that is not planned: it, and all that is planned ' + J(one.r));
  const two = notPlanned(root, 'page:Nope,page:Reports,page:ToolsPage');
  ok(two.fine && J(two.names) === J(['page:Nope', 'page:ToolsPage']), 'only the names that are not planned: a part that is in the code is one of them ' + J(two.r));
  const none = notPlanned(copy(MAPPED), 'page:Nope');
  ok(none.fine && J(none.names) === J(['page:Nope']) && J(none.now) === J(['nothing']), 'with nothing planned it says nothing is ' + J(none.r));

  const fresh = folder(APP);
  tool(fresh, 'init', '--existing');
  const under = atMap();
  for (const [label, at] of [['before any mapping', fresh], ['while the first mapping is under way', under]]) {
    refused(label + ', --build none', at, ['next', '--build', 'none'], ONLY_MAPPED);
    refused(label + ', --build page:Reports', at, ['next', '--build', 'page:Reports'], ONLY_MAPPED);
  }
} catch (e) { crashed(e); }

// ================================================================================================ areas (test10.mjs)
const codeLines = (n, tag) => Array.from({ length: n }, (_, i) => tag + i + ' = ' + i).join('\n') + '\n';
const SHOP = () => ({
  'orders/orders.py': codeLines(30, 'o'), 'orders/send.py': codeLines(20, 's'),
  'members/members.py': codeLines(25, 'm'),
  'data/a.py': codeLines(9000, 'a'), 'data/b.py': codeLines(7000, 'b')
});
const SHOP_PLAN = { about: 'A shop of bread.', how: ['The order screens become pages, and taking an order a function.', 'The members are a table.'], areas: [{ name: 'orders', code: ['orders/'], why: 'Taking orders.' }, { name: 'members', code: ['members/members.py'], why: 'The members.' }], first: ['orders'], leave: [{ code: 'data/', why: 'Made-up data.' }] };
const command = (out) => { const all = [...out.matchAll(/^node "[^"]+" (.*?) --dir "[^"]*"$/gm)]; return all.length ? all[all.length - 1][1].split(' ') : null; };
const inFile = (text, re) => { const m = re.exec(text); if (!m) throw new Error('not found ' + re + ' in ' + text.slice(0, 300)); return m[1]; };
const camel = (name) => name.split('-').map((x) => x.charAt(0).toUpperCase() + x.slice(1)).join('');
function shopPlanner(out) {
  const request = fs.readFileSync(inFile(out, /^request: (.*)$/m), 'utf8');
  fs.writeFileSync(inFile(request, /^answer:     (.*)$/m), J(SHOP_PLAN));
}
// one Kavana file with one function for each area
function shopOutliner(out) {
  const request = fs.readFileSync(inFile(out, /^request: (.*)$/m), 'utf8');
  const writeTo = inFile(request, /^write to:   (.*)\/$/m), area = path.basename(writeTo);
  const at = slash(path.relative(inFile(request, /^project:    (.*)$/m), writeTo));
  const files = request.slice(request.indexOf('\nFILES\n') + 7, request.indexOf('\n\nNOT READ')).split('\n').slice(1).map((l) => l.split('   ')[0]);
  fs.mkdirSync(writeTo, { recursive: true });
  fs.writeFileSync(path.join(writeTo, area + '.kav'), S('@python', 'function do' + camel(area) + '() {', '    "to map"', '}', ''));
  fs.writeFileSync(inFile(request, /^answer:     (.*)$/m), J({ slices: [{ name: area, kav: [at + '/' + area + '.kav'], code: files }] }));
}
function shopMapper(root, line) {
  const request = fs.readFileSync(inFile(line, /request: (.*)$/), 'utf8');
  const kav = inFile(request, /^your files:   (.*?) +\(you may edit/m).split(', ');
  const files = inFile(request, /^your code:    (.*)$/m).split(', ');
  let fn = '';
  for (const k of kav) {
    const text = fs.readFileSync(path.join(root, k), 'utf8');
    fs.writeFileSync(path.join(root, k), text.replace('"to map"', '"set the values of this part"'));
    fn = fn || inFile(text, /function (\w+)\(/);
  }
  const lines = (f) => fs.readFileSync(path.join(root, f), 'utf8').split('\n').filter((x) => x.trim()).length;
  const left = files.map((f, i) => (i ? { at: f, why: 'plumbing', says: 'Values.' } : { at: f + ':3-' + lines(f), why: 'plumbing', says: 'Values.' }));
  fs.writeFileSync(inFile(request, /^answer:       (.*)$/m), J({ clauses: { ['function:' + fn + '/line:1']: [files[0] + ':1-2'] }, left: left, gaps: [] }));
}
function shopReviewer(out) {
  const request = fs.readFileSync(inFile(out, /^request: (.*)$/m), 'utf8'), about = /"about": "(\w+)"/.exec(request);
  fs.writeFileSync(inFile(out, /^answer: (.*)$/m), J({ source: inFile(request, /"source": "([0-9a-f]+)"/), ...(about ? { about: about[1] } : {}), verdict: 'ready',
    summary: 'Sets values.', descriptions: [...request.matchAll(/^ {2}([de]\d+) /gm)].map((m) => ({ id: m[1], intent: 'Set the values.' })), findings: [] }));
}
function shopAct(root, out) {
  if (/^STEP: PLAN /.test(out)) shopPlanner(out);
  else if (/^STEP: OUTLINE/.test(out)) shopOutliner(out);
  else if (/^STEP: MAP/.test(out)) for (const line of out.split('\n').filter((l) => l.startsWith('kavana-mapper '))) shopMapper(root, line);
  else if (/^STEP: REVIEW/.test(out)) shopReviewer(out);
  else if (/^STEP: CHECK/.test(out)) for (const line of out.split('\n').filter((l) => l.startsWith('kavana-map-checker '))) fs.writeFileSync(inFile(line, /sheet: (.*)$/).replace(/\.md$/, '.txt'), 'passed\n');
  else throw new Error('no agent for: ' + first(out));
}
// as the lead does: the steps, and the command that each ends with, until the first line is no STEP
function shopDrive(root) {
  let r = tool(root, 'next');
  for (let i = 0; i < 60 && /^STEP: /.test(r.out); i++) { shopAct(root, r.out); r = tool(root, ...command(r.out)); }
  return r;
}

// PARTLY: orders is mapped and members waits. SHOPPED: both are mapped. data is left out by the plan in both
let PARTLY = null, SHOPPED = null;
section('a made-up code base in two areas is mapped');
try {
  const root = folder(SHOP());
  tool(root, 'init', '--existing');
  const r = tool(root, 'next');
  shopAct(root, r.out);
  tool(root, ...command(r.out));
  const one = shopDrive(root);
  if (first(one.out).startsWith('AREA DONE: orders')) PARTLY = copy(root);
  const two = shopDrive(root), end = tool(root, 'next');
  if (first(end.out) === 'DONE: ALL 2 AREAS ARE MAPPED TO KAVANA.') SHOPPED = root;
  ok(PARTLY && SHOPPED, 'one area, then both ' + J([first(one.out), first(two.out), first(end.out), one.err, two.err, end.err]));
} catch (e) { crashed(e); }

const SEND_SAYS = 'send the orders of the day by mail';
const ORDERS_KAV = 'kavana/orders/orders.kav';
function planOrders(root) {
  const t = read(root, ORDERS_KAV);
  put(root, { [ORDERS_KAV]: t + (t.endsWith('\n') ? '' : '\n') + S('function sendOrders() {', '    "' + SEND_SAYS + '"', '}', '') });
  return root;
}
const sendHead = (root) => '+ function:sendOrders    ' + ORDERS_KAV + ', line ' + lineOf(read(root, ORDERS_KAV), 'function sendOrders(');
const areaLines = (out) => out.split('\n').filter((l) => /^AREA /.test(l));
// the areas that a line of the list of all areas names, sorted: NOTHING IS PLANNED IN (2): orders, members
function named(out, head) { const m = new RegExp('^' + head + ' \\(\\d+\\): (.*)$', 'm').exec(out); return m ? sorted(m[1].split(', ')) : []; }
const NOTHING_IN = 'NOTHING IS PLANNED IN', NOT_MAPPED_YET = 'NOT MAPPED YET';
// the areas of the JSON of all areas, by their names, and those that it says are not mapped
const areaOf = (data, name) => ((data && data.areas) || []).find((a) => a.name === name);
const mappedSaid = (data) => !!data && data.existing === true && Array.isArray(data.areas) && Array.isArray(data.notMapped) && !data.notMapped.some((n) => n === 'orders' || n === 'members');

section('areas: nothing planned, with and without --area');
try {
  const root = copy(SHOPPED), r = looked(root, 'plan');
  ok(r.code === 0 && r.err === '' && !r.wrote && J(named(r.out, NOTHING_IN)) === J(['members', 'orders']) && areaLines(r.out).length === 0 && !/PLANNED, NOT IN THE CODE YET/.test(r.out),
    'all areas in one call ' + J([r.code, r.out, r.err, r.wrote]));
  ok(!named(r.out, NOT_MAPPED_YET).some((n) => n === 'orders' || n === 'members'), 'no mapped area is said to be not mapped ' + J(r.out));
  const j = looked(root, 'plan', '--json'), data = jsonOf(j);
  ok(j.code === 0 && !j.wrote && mappedSaid(data) && ['orders', 'members'].every((n) => areaOf(data, n) && J(areaOf(data, n).items) === J([])), 'the same as JSON ' + J([j.code, j.out, j.err]));
  const one = looked(root, 'plan', '--area', 'orders'), code = inCode(one.out);
  ok(one.code === 0 && !one.wrote && first(one.out) === NOTHING && code.head === 'IN THE CODE (1)' && J(code.lines) === J(['  function (1): doOrders']), 'one area ' + J([one.code, one.out, one.err, one.wrote]));
} catch (e) { crashed(e); }

section('areas: a plan in one area');
try {
  const root = planOrders(copy(SHOPPED)), r = looked(root, 'plan'), lines = r.out.split('\n');
  ok(r.code === 0 && r.err === '' && !r.wrote && J(areaLines(r.out)) === J(['AREA orders']) && lines.indexOf('AREA orders') < lines.indexOf('PLANNED, NOT IN THE CODE YET (1)'),
    'the area with a plan stands above its plan ' + J([r.code, r.out, r.err, r.wrote]));
  ok(J(entries(r.out).map((e) => e.head)) === J([sendHead(root)]) && J(sorted(entry(entries(r.out), 'function:sendOrders').lines)) === J(sorted(['    signature    new: sendOrders()', '    line:1    new: ' + SEND_SAYS])),
    'its one entry ' + J(entries(r.out)));
  ok(J(named(r.out, NOTHING_IN)) === J(['members']) && lines.includes(NEXT(root, ' --area orders')), 'then the areas without a plan, and the command that names the area ' + J(r.out));
  const one = looked(root, 'plan', '--area', 'orders');
  ok(one.code === 0 && !one.wrote && first(one.out) === 'PLANNED, NOT IN THE CODE YET (1)' && areaLines(one.out).length === 0 && offersBuild(one.out, root, ['function:sendOrders'], ' --area orders'),
    'with --area orders: the plan of that area, and its two ways to build ' + J([one.code, one.out, one.err]));
  const other = looked(root, 'plan', '--area', 'members');
  ok(other.code === 0 && !other.wrote && first(other.out) === NOTHING, 'with --area members: nothing ' + J([other.code, other.out, other.err]));
  const j = looked(root, 'plan', '--json'), data = jsonOf(j), orders = areaOf(data, 'orders') || {}, members = areaOf(data, 'members') || {};
  ok(j.code === 0 && !j.wrote && mappedSaid(data) && (orders.items || []).length === 1 && orders.items[0].id === 'function:sendOrders' && orders.items[0].change === 'new' && orders.items[0].file === ORDERS_KAV &&
    J(members.items) === J([]), 'the same as JSON ' + J([j.code, j.out, j.err]));
  const byArea = jsonOf(tool(root, 'plan', '--area', 'orders', '--json')) || {};
  ok(byArea.existing === true && J((byArea.items || []).map((i) => i.id)) === J(['function:sendOrders']) && J(byArea.built) === J(['function:doOrders']), 'and of one area as JSON ' + J(byArea));
} catch (e) { crashed(e); }

section('a planned site needs only what is its own, not what its pages use');
try {
  const root = copy(FOUR);
  put(root, { 'kavana/site.kav': swap(read(root, 'kavana/site.kav'), 'website ToolShed {\n', 'website ToolShed {\n    theme {\n        primary: #ff0000\n    }\n') });
  const got = entries(looked(root, 'plan').out), site = entry(got, 'site');
  ok(site && site.sign === '~' && !site.lines.some((l) => l.startsWith('    needs:')), 'the new theme makes the site planned, and it needs no page and no function ' + J(got.map((e) => [e.head, e.lines.filter((l) => l.startsWith('    needs:'))])));
} catch (e) { crashed(e); }

section('areas: every Kavana file of an area is taken out: --area lists its units as taken out');
try {
  const root = copy(SHOPPED);
  // the Kavana files of the area go, its mapping stays
  const at = path.join(root, 'kavana', 'orders');
  fs.readdirSync(at).filter((f) => f.endsWith('.kav')).forEach((f) => fs.rmSync(path.join(at, f)));
  const one = looked(root, 'plan', '--area', 'orders');
  ok(one.code === 0 && !one.wrote && first(one.out) === 'PLANNED, NOT IN THE CODE YET (1)' && J(entries(one.out).map((e) => e.sign + ' ' + e.id)) === J(['- function:doOrders']),
    'with --area: its one unit is taken out ' + J([one.code, one.out, one.err, one.wrote]));
} catch (e) { crashed(e); }

section('areas: an area that is not mapped yet');
try {
  const root = copy(PARTLY), r = looked(root, 'plan');
  ok(r.code === 0 && !r.wrote && J(named(r.out, NOTHING_IN)) === J(['orders']) && named(r.out, NOT_MAPPED_YET).includes('members') && !named(r.out, NOT_MAPPED_YET).includes('orders'),
    'members is said to be not mapped yet ' + J([r.code, r.out, r.err, r.wrote]));
  const data = jsonOf(tool(root, 'plan', '--json')) || {};
  ok((data.notMapped || []).includes('members') && !(data.notMapped || []).includes('orders') && areaOf(data, 'orders') && !areaOf(data, 'members'), 'the same as JSON ' + J(data));
  const next = tool(root, 'next', '--build', 'none', '--area', 'members');
  ok(next.code !== 0 && (next.out + next.err).includes(ONLY_MAPPED) && !there(root, 'kavana/members') && !there(root, '.kavana/areas/members/reverse.json'), '--build for it is refused, and its mapping does not start ' + J([next.code, next.out, next.err]));
} catch (e) { crashed(e); }

section('areas: code that changed');
try {
  const root = planOrders(copy(SHOPPED));
  edit(root, 'orders/orders.py', 'o1 = 1\n', 'o1 = 111\n');
  edit(root, 'members/members.py', 'm1 = 1\n', 'm1 = 111\n');
  const r = looked(root, 'plan');
  ok(r.code === 0 && !r.wrote && r.out.includes(S('THE CODE CHANGED SINCE THE MAPPING (1): orders/orders.py', 'Some of the plan may be in it already. To have the Kavana files follow the code, and build nothing, run:', NEXT(root, ' --build none --area orders'), '')),
    'in the area with a plan ' + J([r.code, r.out, r.err, r.wrote]));
  const data = jsonOf(looked(root, 'plan', '--json')) || {}, changed = (name) => (areaOf(data, name) || {}).changedCode;
  ok(J(changed('orders')) === J(['orders/orders.py']) && J(changed('members')) === J(['members/members.py']), 'as JSON, in every area ' + J(data));
  const members = looked(root, 'plan', '--area', 'members');
  ok(members.code === 0 && !members.wrote && first(members.out) === NOTHING && members.out.includes('THE CODE CHANGED SINCE THE MAPPING (1): members/members.py') && members.out.includes(S('To have the Kavana files follow it, run:', NEXT(root, ' --area members'), '')),
    'and of an area without a plan when it is named ' + J([members.out, members.err]));
} catch (e) { crashed(e); }

section('areas: --build without --area is refused, and look names the command');
try {
  const root = planOrders(copy(SHOPPED));
  const WHICH = 'in a project of areas --build goes with --area <name>. Nothing was done.';
  refused('next --build none', root, ['next', '--build', 'none'], WHICH);
  refused('next --build function:sendOrders', root, ['next', '--build', 'function:sendOrders'], WHICH);
  const wrong = looked(root, 'next', '--build', 'function:nope', '--area', 'orders');
  ok(wrong.code !== 0 && !wrong.wrote && (wrong.out + wrong.err).includes('not planned: function:nope. Planned now: function:sendOrders. Nothing was done.'), 'in an area, a name that is not planned there ' + J([wrong.code, wrong.out, wrong.err, wrong.wrote]));
  const r = looked(root, 'look'), lines = r.out.split('\n'), at = lines.indexOf('To see what is planned and not in the code yet, run:');
  ok(r.code === 0 && !r.wrote && at >= 0 && lines[at + 1].trim() === CMD(root, 'plan'), 'look: one command for all areas ' + J([r.out, r.err, r.wrote]));
  ok(lines.includes('PLANNED, NOT IN THE CODE YET: orders (1 part). A next with --area builds what is planned there: an agent then changes the code.') &&
    lines.some((l) => l.trim() === CMD(root, 'next --area orders --build none')) && lines.some((l) => l.trim() === CMD(root, 'next --area <name>')) && !r.out.includes('To bring it up to date after'),
    'look: what is planned in which area, and how to build nothing of it ' + J(r.out));
  const clean = looked(copy(SHOPPED), 'look').out;
  ok(clean.includes('\nTo bring it up to date after the code or the Kavana files changed, run:\n  ') && !clean.includes('PLANNED'), 'look: with nothing planned, as before ' + J(clean));
} catch (e) { crashed(e); }

console.log('\n' + passes + ' checks passed');
console.log(failures ? failures + ' FAILURE(S)' : 'ALL PASSED');
process.exit(failures ? 1 : 0);
