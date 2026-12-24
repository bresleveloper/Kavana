// Kavana for a large code base: the areas (areas.js). kavana next, look and only, --area, --go-on and the models.
// Made-up agents do what each step prints, and run the command that it ends with, as the lead agent does. The tool is
// KAVANA_TOOL, or else the one of the plugin (node build-cli.mjs <folder> builds it). The last line is `N FAILURE(S)` or
// `ALL PASSED`, and the exit code is 1 when a check failed.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import vm from 'node:vm';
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

const TMP = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'kavana-test10-'));
process.on('exit', () => fs.rmSync(TMP, { recursive: true, force: true }));
let folders = 0;
function put(root, files) {
  for (const [name, text] of Object.entries(files)) { const f = path.join(root, name); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text, 'utf8'); }
}
function folder(files) { const root = path.join(TMP, 'p' + (++folders)); fs.mkdirSync(root); put(root, files); return root; }
const read = (root, name) => fs.readFileSync(path.join(root, name), 'utf8');
const there = (root, name) => fs.existsSync(path.join(root, name));
const json = (root, name) => JSON.parse(read(root, name));
function tool(root, ...args) {
  const r = spawnSync(process.execPath, [TOOL, ...args, '--dir', root, '--date', '2026-12-22'], { encoding: 'utf8', timeout: 300000, maxBuffer: 64e6,
    env: { ...process.env, KAVANA_HOME: path.join(TMP, 'home'), CLAUDE_CODE_EFFORT_LEVEL: '', CLAUDE_CODE_SUBAGENT_MODEL: '' } });
  return { code: r.status, out: r.stdout || '', err: r.stderr || '' };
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
const code = (n, tag) => Array.from({ length: n }, (_, i) => tag + i + ' = ' + i).join('\n') + '\n';

// ------------------------------------------------------------------------------------------------ the made-up agents
const first = (out) => out.split('\n')[0];
// the command that a step ends with, as its arguments
const command = (out) => { const all = [...out.matchAll(/^node "[^"]+" (.*?) --dir "[^"]*"$/gm)]; return all.length ? all[all.length - 1][1].split(' ') : null; };
const inFile = (text, re) => { const m = re.exec(text); if (!m) throw new Error('not found ' + re + ' in ' + text.slice(0, 300)); return m[1]; };
const camel = (name) => name.split('-').map((x) => x.charAt(0).toUpperCase() + x.slice(1)).join('');

function plannerAgent(out, plan) {
  const request = fs.readFileSync(inFile(out, /^request: (.*)$/m), 'utf8');
  fs.writeFileSync(inFile(request, /^answer:     (.*)$/m), typeof plan === 'string' ? plan : J(plan));
}
// one Kavana file with one function for each slice. o.files: one slice per file, o.levels: the level of each slice,
// o.website: the first file holds a website too, as a project that is not mapped in areas needs
function outlinerAgent(out, o) {
  const request = fs.readFileSync(inFile(out, /^request: (.*)$/m), 'utf8');
  const writeTo = inFile(request, /^write to:   (.*)\/$/m), area = path.basename(writeTo);
  const at = slash(path.relative(inFile(request, /^project:    (.*)$/m), writeTo));
  // the first line under FILES says how ways are found
  const files = request.slice(request.indexOf('\nFILES\n') + 7, request.indexOf('\n\nNOT READ')).split('\n').slice(1).map((l) => l.split('   ')[0]);
  const parts = o.files ? files.map((f) => [f]) : [files];
  fs.mkdirSync(writeTo, { recursive: true });
  const slices = parts.map((p, i) => {
    const name = i ? area + '-' + (i + 1) : area;
    fs.writeFileSync(path.join(writeTo, name + '.kav'), S('@python', ...(o.website && !i ? ['website Polls {', '}'] : []), 'function do' + camel(name) + '() {', '    "to map"', '}', ''));
    return { name: name, kav: [at + '/' + name + '.kav'], code: p, ...(o.levels && o.levels[i] ? { level: o.levels[i] } : {}) };
  });
  fs.writeFileSync(inFile(request, /^answer:     (.*)$/m), o.badOutline ? 'no answer here' : J({ slices: slices }));
}
function mapperAgent(root, line, o) {
  const request = fs.readFileSync(inFile(line, /request: (.*)$/), 'utf8');
  const kav = inFile(request, /^your files:   (.*?) +\(you may edit/m).split(', ');
  const files = inFile(request, /^your code:    (.*)$/m).split(', ');
  const answer = inFile(request, /^answer:       (.*)$/m);
  if (o.badMap && o.badMap.test(answer)) return fs.writeFileSync(answer, 'nothing');
  if (o.update && /\/update\.json$/.test(answer)) return fs.writeFileSync(answer, J(o.update));
  let fn = '';
  for (const k of kav) {
    const text = fs.readFileSync(path.join(root, k), 'utf8');
    fs.writeFileSync(path.join(root, k), text.replace('"to map"', o.says || '"set the values of this part"'));
    fn = fn || inFile(text, /function (\w+)\(/);
  }
  const lines = (f) => fs.readFileSync(path.join(root, f), 'utf8').split('\n').filter((x) => x.trim()).length;
  // o.why: what the lines that are left out are said to be; a way in or out is left out only as not-in-kavana
  const why = o.why || 'plumbing';
  const left = files.map((f, i) => (i ? { at: f, why: why, says: 'Values.' } : { at: f + ':3-' + lines(f), why: why, says: 'Values.' }));
  fs.writeFileSync(answer, J({ clauses: { ['function:' + fn + '/line:1']: [files[0] + ':1-2'] }, left: left, gaps: [] }));
}
function reviewerAgent(out, o) {
  const request = fs.readFileSync(inFile(out, /^request: (.*)$/m), 'utf8'), about = /"about": "(\w+)"/.exec(request);
  fs.writeFileSync(inFile(out, /^answer: (.*)$/m), J({ source: inFile(request, /"source": "([0-9a-f]+)"/), ...(about ? { about: about[1] } : {}), verdict: 'ready',
    summary: o.summary || 'Sets values.', descriptions: [...request.matchAll(/^ {2}([de]\d+) /gm)].map((m) => ({ id: m[1], intent: 'Set the values.' })), findings: o.findings || [] }));
}
function checkerAgent(line, o) {
  const sheet = inFile(line, /sheet: (.*)$/);
  const text = fs.readFileSync(sheet, 'utf8');
  const address = /(function:\w+\/line:1)/.exec(text);
  fs.writeFileSync(sheet.replace(/\.md$/, '.txt'), o.disagree && address ? address[1] + ': the code does something else\n' : 'passed\n');
}
// what a step says, done. o: what the made-up agents do differently
function act(root, out, o = {}) {
  if (/^STEP: PLAN /.test(out)) plannerAgent(out, o.plan || PLAN);
  else if (/^STEP: OUTLINE/.test(out)) outlinerAgent(out, o);
  else if (/^STEP: MAP/.test(out)) for (const line of out.split('\n').filter((l) => l.startsWith('kavana-mapper '))) mapperAgent(root, line, o);
  else if (/^STEP: REVIEW/.test(out)) reviewerAgent(out, o);
  else if (/^STEP: CHECK/.test(out)) for (const line of out.split('\n').filter((l) => l.startsWith('kavana-map-checker '))) checkerAgent(line, o);
  else throw new Error('no agent for: ' + first(out));
}
// as the lead does: the steps, and the command that each ends with, until the first line is no STEP
function drive(root, args = ['next'], o = {}) {
  let r = tool(root, ...args);
  const seen = [r];
  for (let i = 0; i < 60 && /^STEP: /.test(r.out); i++) {
    act(root, r.out, o);
    r = tool(root, ...command(r.out));
    seen.push(r);
  }
  return { last: r, seen: seen, steps: seen.map((x) => first(x.out)) };
}

// ------------------------------------------------------------------------------------------------ the app: two small parts and data
const APP = () => ({
  'orders/orders.py': code(30, 'o'), 'orders/send.py': code(20, 's'),
  'members/members.py': code(25, 'm'),
  'data/a.py': code(9000, 'a'), 'data/b.py': code(7000, 'b')
});
const PLAN = { about: 'A shop of bread.', how: ['The order screens become pages, and taking an order a function.', 'The members are a table.'], areas: [{ name: 'orders', code: ['orders/'], why: 'Taking orders.' }, { name: 'members', code: ['members/members.py'], why: 'The members.' }], first: ['orders'], leave: [{ code: 'data/', why: 'Made-up data.' }] };
const EXISTING = J({ kavana: '0.3', source: 'kavana', code: 'existing', output: '.' });
function project(more = {}) { const root = folder({ ...APP(), ...more }); tool(root, 'init', '--existing'); return root; }
// a project whose areas are planned: orders first, then members; data is left out
function planned() { const root = project(); const r = tool(root, 'next'); act(root, r.out, { plan: PLAN }); tool(root, ...command(r.out)); return root; }
// the plan of a project of up to 15,000 lines, which names no area: one mapping
const SMALL_PLAN = { about: 'A small program.', how: ['Each file becomes a function.'] };
// kavana next with a made-up planner: the plan step, and the step after it
function planFirst(root, plan = SMALL_PLAN) {
  const r = tool(root, 'next');
  if (!/^STEP: PLAN /.test(r.out)) return r;
  plannerAgent(r.out, plan);
  const p = tool(root, ...command(r.out));
  return /^AREAS PLANNED: /.test(p.out) ? tool(root, ...command(p.out)) : p;
}
// ... and mapped to the end
function mapped(o) { const root = planned(); for (let i = 0; i < 6; i++) { const r = drive(root, ['next'], o || {}); if (/^DONE/.test(r.last.out)) return { root, end: r.last }; } throw new Error('no end'); }

// ================================================================================================ the plan
section('more than 15,000 lines: the plan of the areas, and no STOP');
try {
  const root = project();
  const before = snapshot(path.join(root, 'data')) + snapshot(path.join(root, 'orders'));
  const r = tool(root, 'next');
  ok(r.code === 0 && first(r.out) === 'STEP: PLAN   (5 files, 16075 lines of code)' && r.out.includes('Start the agent kavana-map-planner. Give it exactly this line and nothing else:\n\nrequest: ' + slash(root) + '/.kavana/areas-plan/request.md\n'),
    'the step of the planner, and no STOP ' + J([r.code, r.out, r.err]));
  const request = read(root, '.kavana/areas-plan/request.md');
  ok(request.startsWith('You are planning how existing code is translated to Kavana. Nothing is translated before your plan.') && request.includes('"how"') && request.includes('16075 lines of code in 5 files') && request.includes('\ndata/   16000\n') && request.includes('THE AREAS THAT THE TOOL WOULD CUT')
    && request.includes('"leave"') && request.includes('answer:     ' + slash(root) + '/.kavana/areas-plan/answer.json'), 'the request holds the size, the tree of the folders, the cut of the tool and the form of the answer ' + J(request));
  const again = tool(root, 'next', '--go-on');
  ok(again.out === r.out, 'the same step again');
  act(root, r.out, { plan: PLAN });
  const p = tool(root, ...command(r.out));
  ok(p.code === 0 && p.out === S('AREAS PLANNED: 2 areas, one after the other. No file of the code was changed.', 'A shop of bread.', '- The order screens become pages, and taking an order a function.', '- The members are a table.', '1. orders   50 lines   Taking orders.', '2. members   25 lines   The members.',
    'Left out by the plan (1): data/   Made-up data.', 'The plan: kavana/plan.md', 'The user has not seen this. Write it to them in a few plain words first, then go on without asking. Run:', 'node "' + slash(TOOL) + '" next --dir "' + slash(root) + '"', ''),
    'AREAS PLANNED ' + J([p.out, p.err]));
  ok(read(root, 'kavana/plan.md') === S('# The plan', '', 'A shop of bread.', '', '## How the code becomes Kavana', '', '- The order screens become pages, and taking an order a function.', '- The members are a table.', '', '## The mapping', '',
    '1. orders, 50 lines: Taking orders.', '2. members, 25 lines: The members.', '', '## Left out', '', '- data/: Made-up data.', ''), 'kavana/plan.md ' + J(read(root, 'kavana/plan.md')));
  const areas = json(root, 'kavana/areas.json');
  ok(areas.planned === true && areas.about === 'A shop of bread.' && J(areas.areas.map((a) => [a.name, a.code, a.lines, a.leave || null])) === J([['orders', ['orders/'], 50, null], ['members', ['members/members.py'], 25, null], ['data', ['data/'], 16000, 'Made-up data.']]),
    'kavana/areas.json ' + J(areas));
  ok(read(root, 'kavana/overview.md').includes('| data | 16000 | Made-up data. | left out by the plan: Made-up data. |') && read(root, 'kavana/overview.md').includes('| orders | 50 | Taking orders. | waits |'), 'kavana/overview.md');
  ok(snapshot(path.join(root, 'data')) + snapshot(path.join(root, 'orders')) === before, 'no file of the code changed');
} catch (e) { crashed(e); }

section('a plan that names only a part, and three that cannot be used');
try {
  const root = project();
  let r = tool(root, 'next');
  act(root, r.out, { plan: { about: 'A shop.', how: ['Pages and functions.'], areas: [{ name: 'orders', code: ['orders'] }] } });
  r = tool(root, ...command(r.out));
  const areas = json(root, 'kavana/areas.json').areas;
  ok(first(r.out).startsWith('AREAS PLANNED: ') && areas[0].name === 'orders' && J(areas[0].code) === J(['orders/']) && areas.reduce((n, a) => n + a.lines, 0) === 16075 && areas.length >= 3,
    'what the plan does not name keeps the cut of the tool ' + J(areas.map((a) => [a.name, a.code, a.lines])));

  const bad = project();
  r = tool(bad, 'next');
  const answers = ['I will not.', { areas: [{ name: 'Bad Name', code: ['orders/'] }] }, { about: 'A shop.', how: ['Pages and functions.'], areas: [{ name: 'x', code: ['nowhere/'] }] }];
  const problems = [];
  for (const a of answers) {
    act(bad, r.out, { plan: a });
    r = tool(bad, ...command(r.out));
    if (first(r.out).startsWith('STEP: PLAN ')) problems.push(read(bad, '.kavana/areas-plan/request.md').split('\nYOUR LAST ANSWER COULD NOT BE USED\n')[1] || '');
  }
  ok(problems.length === 2 && problems[0].includes('the answer holds no JSON object') && problems[1].includes('its "name" is 1 to 40'), 'an answer that cannot be used is asked for again, with why ' + J(problems));
  ok(first(r.out).startsWith('AREAS PLANNED: ') && json(bad, 'kavana/areas.json').planned === true && json(bad, 'kavana/areas.json').about === 'A shop.' && json(bad, 'kavana/areas.json').areas.reduce((n, a) => n + a.lines, 0) === 16075,
    'after the third, which has "about" and "how", the cut of the tool ' + J(r.out));

  const shut = project();
  r = tool(shut, 'next');
  const sent = [];
  for (let i = 0; i < 3; i++) {
    act(shut, r.out, { plan: { about: 'A shop of bread.', areas: PLAN.areas } });
    r = tool(shut, ...command(r.out));
    if (i < 2) sent.push(first(r.out).startsWith('STEP: PLAN ') && read(shut, '.kavana/areas-plan/request.md').includes('\nYOUR LAST ANSWER COULD NOT BE USED\n"how" says in 1 to 12 sentences how the code becomes Kavana, and it is missing'));
  }
  ok(J(sent) === J([true, true]) && first(r.out) === 'STOP: THE PLAN COULD NOT BE USED, THREE TIMES' && r.out.includes('\nRun this once now, without asking the user:\n') && r.out.includes(' next --retry ') && !there(shut, 'kavana/plan.md') && !there(shut, 'kavana/areas.json'),
    'an answer without "how" is sent back, and the third stops with --retry ' + J([sent, r.out]));
  ok(first(tool(shut, 'next', '--retry').out).startsWith('STEP: PLAN '), '--retry gives it three more tries');

  const silent = project();
  const outs = [];
  for (let i = 0; i < 4; i++) outs.push(tool(silent, 'next').out);
  ok(outs.slice(0, 3).every((x) => first(x).startsWith('STEP: PLAN ')) && first(outs[3]) === 'STOP: THE AGENT kavana-map-planner LEFT NO ANSWER, THREE TIMES', 'a planner that never answers stops ' + J(outs[3]));
  ok(first(tool(silent, 'next', '--retry').out).startsWith('STEP: PLAN '), '--retry gives it three more tries');
} catch (e) { crashed(e); }

// ================================================================================================ one area
section('one area from the outline to AREA DONE, verify --area, and no pages');
try {
  const root = planned();
  const found = { findings: [{ at: 'function:doOrders', kind: 'vague', level: 'question', message: 'Which values?' }] };
  const start = tool(root, 'next'), outline = start.out;
  ok(outline.includes(' --area orders --dir ') && outline.includes('request: ' + slash(root) + '/.kavana/areas/orders/reverse/outline-request.md'), 'the state of the area is in .kavana/areas/orders, and the command names it ' + J(outline));
  const request = read(root, '.kavana/areas/orders/reverse/outline-request.md');
  act(root, outline, found);
  const d = drive(root, command(outline), found);
  const out = d.last.out;
  ok(J([first(outline)].concat(d.steps).map((x) => x.split('   ')[0])) === J(['STEP: OUTLINE', 'STEP: MAP', 'STEP: REVIEW', 'STEP: CHECK', 'AREA DONE: orders']), 'the steps of one area ' + J(d.steps));
  ok(request.includes('\nplan:       ' + slash(root) + '/kavana/plan.md      (read it first and follow it; where the code shows that it is wrong, the code is right)\n') && request.includes('\nThis is the area orders, one of 2 of a larger code base. The others are described on their own: members. Describe only the files listed here') && request.includes('write to:   ' + slash(root) + '/kavana/orders/')
    && request.includes('orders/orders.py   30 lines') && !request.includes('members/members.py') && !request.includes('data/a.py'), 'the outline request is that of the area ' + J(request));
  ok(out.startsWith(S('AREA DONE: orders   (1 of 2 areas is mapped)', 'Sets values.', '50 lines of code in 2 files · 8 lines of Kavana · 1 question', 'Kavana files: kavana/orders/   Report: kavana/orders/report.md   All areas: kavana/overview.md',
    'To read this area in a browser, run: node "' + slash(TOOL) + '" ide --area orders --dir "' + slash(root) + '"', 'The user has not seen this. Write it to them in a few plain words first, then go on without asking.', 'To go on, run:', 'node "' + slash(TOOL) + '" next --dir "' + slash(root) + '"')), 'AREA DONE ' + J(out));
  ok(there(root, 'kavana/orders/kavana-map.json') && there(root, 'kavana/orders/report.md') && read(root, 'kavana/orders/report.md').includes('DONE: THE CODE IS MAPPED TO KAVANA.')
    && read(root, 'kavana/orders/report.md').includes('THE PAGES of this area are made when you ask for them: ') && !there(root, '.kavana/areas/orders/ide') && !there(root, '.kavana/ide'), 'the mapping and the report, and no page yet');
  ok(read(root, 'kavana/overview.md').includes('| [orders](orders/report.md) | 50 | Sets values. | mapped |'), 'the overview links the report ' + J(read(root, 'kavana/overview.md')));
  const v = tool(root, 'verify', '--area', 'orders');
  ok(v.code === 0 && v.out.endsWith('\nthe mapping is complete\n'), 'kavana verify --area orders ' + J([v.code, v.out, v.err]));
  const none = tool(root, 'verify');
  ok(none.code === 1 && none.err.includes('--area <name>') && none.err.includes('orders, members, data'), 'without --area a command names the areas ' + J(none.err));
  const bare = spawnSync(process.execPath, [TOOL, 'check', '--dir', root, '--area'], { encoding: 'utf8' });
  ok(tool(root, 'check', '--area', 'nowhere').err.includes('there is no area nowhere') && tool(root, 'check', '--area', 'members').err.includes('is not mapped yet') && bare.status === 1 && bare.stderr.includes('--area needs')
    && tool(root, 'check', '--area').err.includes('--area needs'), 'a wrong area is refused');
  const ide = tool(root, 'ide', '--area', 'orders');
  ok(ide.code === 0 && there(root, '.kavana/areas/orders/ide/after-review.html') && !ide.out.includes('is not finished'), 'kavana ide --area orders writes its pages ' + J([ide.out, ide.err]));
  const ig = read(root, '.gitignore');
  ok(ig.includes('\n!/.kavana/areas/\n/.kavana/areas/*/*\n!/.kavana/areas/*/review.json\n!/.kavana/areas/*/notes.json\n'), '.gitignore holds the lines of the areas');
  if (spawnSync('git', ['--version']).status === 0) {
    spawnSync('git', ['init', '-q'], { cwd: root });
    const ignored = (f) => spawnSync('git', ['check-ignore', '-q', f], { cwd: root }).status === 0;
    ok(!ignored('.kavana/areas/orders/review.json') && ignored('.kavana/areas/orders/reverse.json') && ignored('.kavana/areas-plan/request.md') && ignored('.kavana/areas/orders/ide/after-review.html') && !ignored('kavana/orders/report.md'),
      'git keeps the review of each area, and no working file of it');
  }
} catch (e) { crashed(e); }

section('after a session is cut off: --go-on asks for the same step, and what was answered is not asked again');
try {
  const root = planned();
  let r = tool(root, 'next');
  const outline = r.out;
  const again = [];
  for (let i = 0; i < 5; i++) again.push(tool(root, 'next', '--go-on').out);
  ok(again.every((x) => x === outline), 'five times the same outline step, and no STOP ' + J(again.map(first)));
  act(root, r.out, { files: true });
  r = tool(root, ...command(r.out));
  const lines = r.out.split('\n').filter((l) => l.startsWith('kavana-mapper '));
  ok(first(r.out).startsWith('STEP: MAP') && lines.length === 2, 'two slices to map ' + J(r.out));
  mapperAgent(root, lines[0], {});
  const rest = [];
  for (let i = 0; i < 4; i++) rest.push(tool(root, 'next', '--go-on').out);
  ok(rest.every((x) => x === rest[0]) && rest[0].split('\n').filter((l) => l.startsWith('kavana-mapper ')).length === 1 && rest[0].includes(lines[1]), 'only the slice that has no answer is asked again ' + J(rest[0]));
} catch (e) { crashed(e); }

section('while an area is half done, the overview, ide, look and only say so');
try {
  const root = planned();
  const start = tool(root, 'next');
  act(root, start.out, {});
  const map = tool(root, ...command(start.out));
  ok(first(map.out).startsWith('STEP: MAP') && read(root, 'kavana/overview.md').includes('| orders | 50 | Taking orders. | half done |'), 'the overview says half done ' + J(read(root, 'kavana/overview.md')));
  const ide = tool(root, 'ide', '--area', 'orders');
  ok(ide.code === 0 && ide.out.startsWith('This area is not finished: '), 'kavana ide says that the area is not finished ' + J([ide.out, ide.err]));
  const look = tool(root, 'look');
  ok(first(look.out).startsWith('WHAT THIS FOLDER IS: a mapping that waits (0 of 2 areas mapped; the area orders: ') && look.out.includes('\nThe work left: 2 areas, one after the other, about '), 'look names what is left ' + J(look.out));
  const only = tool(root, 'only', 'members');
  ok(only.out.startsWith('THE AREA orders IS HALF DONE, AND next FINISHES IT FIRST\nASKED FOR\n  members/   25 lines of code in 1 file\n') && only.out.includes(' To go on, run:\n'), 'only says that the half done area comes first ' + J(only.out));
  ok(tool(root, 'next', '--go-on').out === map.out, 'and next goes on with it');
} catch (e) { crashed(e); }

section('an area that cannot be mapped is set aside, the next one starts, and --retry takes it back');
try {
  const root = planned();
  let r = tool(root, 'next');
  for (let i = 0; i < 3 && first(r.out).startsWith('STEP: OUTLINE') && r.out.includes('--area orders'); i++) { act(root, r.out, { badOutline: true }); r = tool(root, ...command(r.out)); }
  ok(first(r.out).startsWith('STEP: OUTLINE') && r.out.includes(' --area members --dir '), 'the next area starts in the same call ' + J(r.out));
  const orders = json(root, 'kavana/areas.json').areas[0];
  ok(orders.name === 'orders' && orders.aside === 'THE OUTLINE COULD NOT BE USED, THREE TIMES' && read(root, 'kavana/overview.md').includes('set aside: THE OUTLINE COULD NOT BE USED, THREE TIMES'), 'the area is set aside with its reason ' + J(orders));
  const done = drive(root, command(r.out));
  const end = tool(root, 'next');
  ok(first(done.last.out) === 'AREA DONE: members   (1 of 2 areas is mapped)', 'the next area is mapped ' + J(done.steps));
  ok(first(end.out) === 'DONE: 1 OF 2 AREAS ARE MAPPED, AND 1 WAS SET ASIDE.' && end.out.includes('  orders   THE OUTLINE COULD NOT BE USED, THREE TIMES') && end.out.includes('next --area orders --retry') && end.out.includes('Left out by the plan (1): data/'),
    'the end names what was set aside ' + J(end.out));
  ok(read(root, '.kavana/missing.md').includes(' · the area orders could not be mapped: THE OUTLINE COULD NOT BE USED, THREE TIMES → set aside, and the other areas go on\n')
    && end.out.includes('\nWhat Kavana had no way for in this project is listed in .kavana/missing.md. Nothing sends it.\n'), 'and it is listed, and the end names the list ' + J(end.out));
  ok(tool(root, 'next', '--area', 'orders').out.startsWith('STOP: THE AREA orders WAS SET ASIDE: '), 'an area that was set aside says so');
  const back = tool(root, 'next', '--area', 'orders', '--retry');
  ok(first(back.out).startsWith('STEP: OUTLINE') && back.out.includes('--area orders') && json(root, 'kavana/areas.json').areas[0].aside === undefined, '--area orders --retry takes it back ' + J(back.out));
  const finished = drive(root, ['next']);
  ok(first(finished.last.out) === 'AREA DONE: orders   (2 of 2 areas are mapped)', 'and it is mapped ' + J(finished.steps));
  ok(first(tool(root, 'next').out) === 'DONE: ALL 2 AREAS ARE MAPPED TO KAVANA.', 'then all is done');
} catch (e) { crashed(e); }

section('a check that still disagrees is recorded without a STOP, and an agent that never answers stops');
try {
  const root = planned();
  const d = drive(root, ['next'], { disagree: true });
  ok(first(d.last.out) === 'AREA DONE: orders   (1 of 2 areas is mapped)' && d.last.out.includes('· the check disagrees with 1 description') && d.steps.filter((x) => x.startsWith('STEP: CHECK')).length === 3 && !d.steps.some((x) => x.startsWith('STOP')),
    'two rounds of the check, and then it goes on ' + J([d.steps, d.last.out]));
  ok(read(root, 'kavana/orders/report.md').includes('THE CHECK DISAGREES (1)'), 'the report names the line that stays open');
  const other = planned();
  const outs = [];
  for (let i = 0; i < 4; i++) outs.push(tool(other, 'next').out);
  ok(first(outs[3]) === 'STOP: THE AGENT kavana-outliner LEFT NO ANSWER, THREE TIMES' && outs[3].includes('next --retry --area orders') && json(other, 'kavana/areas.json').areas[0].aside === undefined,
    'a missing agent stops, and the area is not set aside ' + J(outs[3]));
} catch (e) { crashed(e); }

// ================================================================================================ a part first
section('only a part first, then all of it');
try {
  const root = folder(APP());
  let r = tool(root, 'only', 'orders');
  ok(r.code === 1 + 1 && r.err.includes('kavana init --existing'), 'kavana only asks for kavana init --existing first ' + J([r.code, r.err]));
  tool(root, 'init', '--existing');
  const none = tool(root, 'only', 'docs');
  ok(none.code === 1 && none.err.includes('holds no code'), 'a path with no code is refused ' + J(none.err));
  r = tool(root, 'only', 'orders/');
  ok(r.code === 0 && r.out === S('TO MAP FIRST', '  orders/   50 lines of code in 2 files', '"only" in kavana.json names them, and the rest waits. To map them, run:', 'node "' + slash(TOOL) + '" next --dir "' + slash(root) + '"', '')
    && J(json(root, 'kavana.json').only) === J(['orders/']), 'kavana only orders ' + J([r.out, r.err]));
  const step = tool(root, 'next');
  ok(first(step.out) === 'STEP: PLAN   (2 files, 50 lines of code)' && read(root, '.kavana/areas-plan/request.md').includes('The user asked for this part of the code first. Plan this part alone: the rest is planned later.'), 'the part is planned first ' + J(step.out + step.err));
  act(root, step.out);
  const p0 = tool(root, ...command(step.out));
  ok(first(p0.out) === 'AREAS PLANNED: 1 area. No file of the code was changed.' && json(root, 'kavana/areas.json').planned === false && J(json(root, 'kavana/areas.json').areas.map((a) => [a.name, a.code, a.lines])) === J([['orders', ['orders/'], 50]])
    && read(root, 'kavana/plan.md').includes('\n1. orders, 50 lines: Taking orders.\n'), 'the plan of the part alone, and the rest is planned later ' + J([p0.out, json(root, 'kavana/areas.json').areas]));
  const d = drive(root, ['next']);
  ok(first(d.seen[0].out).startsWith('STEP: OUTLINE') && d.seen[0].out.includes('--area orders') && first(d.last.out) === 'AREA DONE: orders   (1 of 1 area is mapped)', 'only the part that was asked for is mapped ' + J(d.steps));
  const end = tool(root, 'next');
  ok(first(end.out) === 'DONE: THE PART THAT WAS ASKED FOR IS MAPPED.' && end.out.includes('WAITS: 16025 lines of code that no area holds yet') && end.out.includes(' only --all --dir '), 'the end says what waits ' + J(end.out));
  ok(first(tool(root, 'look').out).startsWith('WHAT THIS FOLDER IS: code that is mapped to Kavana'), 'look: mapped, the part');
  const all = tool(root, 'only', '--all');
  ok(all.code === 0 && json(root, 'kavana.json').only === undefined, 'only --all takes "only" out ' + J(all.out));
  const plan = tool(root, 'next');
  ok(first(plan.out) === 'STEP: PLAN   (3 files, 16025 lines of code)' && read(root, '.kavana/areas-plan/request.md').includes('These areas are there already. Their code is not yours: orders'), 'then the rest is planned ' + J(plan.out));

  // a part inside a waiting area becomes an area of its own, placed first
  const part = planned();
  put(part, { 'orders/cards/cards.py': code(10, 'c') });
  tool(part, 'only', 'orders/cards');
  const p = tool(part, 'next');
  const areas = json(part, 'kavana/areas.json').areas;
  ok(first(p.out).startsWith('STEP: OUTLINE') && p.out.includes('--area cards') && areas[0].name === 'cards' && J(areas[0].code) === J(['orders/cards/']), 'a part inside a waiting area gets an area of its own ' + J([p.out, areas]));
} catch (e) { crashed(e); }

// ================================================================================================ after the mapping
section('after the mapping: a change updates only its area, a new folder is a new area, and a changed .kav is noticed');
try {
  const { root, end } = mapped();
  ok(first(end.out) === 'DONE: ALL 2 AREAS ARE MAPPED TO KAVANA.' && end.out.includes('75 lines of code · 16 lines of Kavana · 0 questions') && end.out.includes('All areas: kavana/overview.md'), 'the end of all ' + J(end.out));
  const same = tool(root, 'next');
  ok(first(same.out) === 'DONE: ALL 2 AREAS ARE MAPPED TO KAVANA.', 'a call with nothing changed ' + J(same.out));
  const ordersNow = () => snapshot(path.join(root, 'kavana', 'orders')) + snapshot(path.join(root, '.kavana', 'areas', 'orders'));
  const orders = ordersNow();
  put(root, { 'members/members.py': code(25, 'm') + 'm_new = 1\n' });
  const up = tool(root, 'next');
  ok(first(up.out).startsWith('STEP: MAP   (the Kavana files follow the code that changed)') && up.out.includes('--area members'), 'a change of code updates its area ' + J(up.out));
  const added = { update: { clauses: {}, left: [{ at: 'members/members.py:26-26', why: 'plumbing', says: 'A value.' }], gaps: [] } };
  act(root, up.out, added);
  const d = drive(root, command(up.out), added);
  ok(first(d.last.out).startsWith('AREA DONE: members: DONE: THE KAVANA FILES FOLLOW THE CODE AGAIN.') && d.last.out.endsWith('To go on, run:\nnode "' + slash(TOOL) + '" next --dir "' + slash(root) + '"\n'), 'the update of one area ' + J([d.steps, d.last.out]));
  ok(first(tool(root, 'next').out) === 'DONE: ALL 2 AREAS ARE MAPPED TO KAVANA.', 'and then all is done');
  ok(ordersNow() === orders, 'no file of the other area changed');
  const kavFile = 'kavana/orders/orders.kav';
  put(root, { [kavFile]: read(root, kavFile).replace('"set the values of this part"', '"set the values of this part and one more"') });
  const asks = tool(root, 'next');
  ok(first(asks.out) === 'DONE: ALL 2 AREAS ARE MAPPED TO KAVANA.' && asks.out.includes(S('', '', 'THE KAVANA FILES OF THESE AREAS CHANGED, AND THE CODE DOES NOT FOLLOW THEM YET (1)',
    '  orders   to have an agent change the code, run: node "' + slash(TOOL) + '" next --area orders --dir "' + slash(root) + '"',
    '           to keep it as a plan and only follow the code, run: node "' + slash(TOOL) + '" next --area orders --build none --dir "' + slash(root) + '"',
    'The second line builds nothing and needs no yes. Ask the user whether the change is theirs and whether the code should follow it, and run the first line only after a yes. What is planned: node "' + slash(TOOL) + '" plan --dir "' + slash(root) + '"', '')) && !there(root, '.kavana/areas/orders/review-request.md'),
    'a changed .kav of a mapped area is named, and no agent is started ' + J(asks.out));
  let r = tool(root, 'next', '--area', 'orders');
  ok(first(r.out).startsWith('STEP: REVIEW') && r.out.includes('/.kavana/areas/orders/review-request.md'), 'with --area, its review ' + J(r.out));
  act(root, r.out, {});
  r = tool(root, ...command(r.out));
  ok(first(r.out).startsWith('STEP: BUILD') && r.out.includes('kavana-builder-existing') && r.out.includes(' --area orders '), 'and its code follows, by one builder ' + J(r.out));
  // while the builder works, another area may be read, and a part may be asked for: the guard of the builder lets both pass
  const read2 = [tool(root, 'ide', '--area', 'members').code, tool(root, 'hebrew', 'ide', '--area', 'members').code, tool(root, 'only', 'members').code];
  put(root, { 'orders/orders.py': code(30, 'o').replace('o1 = 1\n', 'o1 = 1\no_more = 0\n'), '.kavana/areas/orders/reverse/build.txt': 'PLACE function:doOrders/line:1: orders/orders.py:1-3\ndone\n' });
  const built = drive(root, command(r.out));
  ok(J(read2) === J([0, 0, 0]) && first(built.last.out).startsWith('AREA DONE: orders: DONE: THE CHANGED LINES OF THE KAVANA FILES WERE BUILT') && built.last.out.includes('orders/orders.py:1-3'),
    'the code follows the Kavana files of one area ' + J([read2, built.steps, built.last.out]));
  ok(there(root, '.kavana/areas/members/ide/hebrew.html') && !built.steps.some((x) => x.startsWith('STOP')), 'the Hebrew page of another area, made while the builder works, does not stop it');
  tool(root, 'only', '--all');
  ok(first(tool(root, 'next').out) === 'DONE: ALL 2 AREAS ARE MAPPED TO KAVANA.', 'and then all is done again');
  const fresh = mapped().root;
  put(fresh, { 'coupons/coupons.py': code(40, 'k') });
  const look = tool(fresh, 'look');
  ok(first(look.out).startsWith('WHAT THIS FOLDER IS: a mapping that waits (40 lines of code still wait to be planned; 2 areas mapped)'), 'look: a new folder waits to be planned ' + J(look.out));
  const plan = tool(fresh, 'next');
  ok(first(plan.out) === 'STEP: PLAN   (1 file, 40 lines of code)', 'a new folder is planned first ' + J(plan.out));
  act(fresh, plan.out, { plan: SMALL_PLAN });
  const p = tool(fresh, ...command(plan.out));
  ok(first(p.out) === 'AREAS PLANNED: 1 area. No file of the code was changed.' && read(fresh, 'kavana/plan.md').includes('\n# Code that was planned later\n') && json(fresh, 'kavana/areas.json').about === 'A shop of bread.', 'and added to the plan ' + J([p.out, read(fresh, 'kavana/plan.md')]));
  const next = tool(fresh, ...command(p.out));
  ok(first(next.out).startsWith('STEP: OUTLINE') && next.out.includes('--area coupons') && json(fresh, 'kavana/areas.json').areas.some((a) => a.name === 'coupons' && J(a.code) === J(['coupons/'])), 'a new folder is a new area ' + J(next.out));
} catch (e) { crashed(e); }

section('while a builder works, the Kavana files of the other areas are not its to change');
try {
  const { root } = mapped();
  const kavFile = 'kavana/orders/orders.kav', other = 'kavana/members/members.kav';
  put(root, { [kavFile]: read(root, kavFile).replace('"set the values of this part"', '"set the values of this part and one more"') });
  let r = tool(root, 'next', '--area', 'orders');
  act(root, r.out, {});
  r = tool(root, ...command(r.out));
  const was = read(root, other);
  put(root, { [other]: was + '\n', 'orders/orders.py': code(30, 'o').replace('o1 = 1\n', 'o1 = 1\no_more = 0\n'), '.kavana/areas/orders/reverse/build.txt': 'PLACE function:doOrders/line:1: orders/orders.py:1-3\ndone\n' });
  const stop = tool(root, ...command(r.out));
  const STOPPED = (out) => first(out).startsWith('STOP: FILES THAT A BUILDER MAY NOT CHANGE') && out.includes('\n' + other + '\n');
  ok(first(r.out).startsWith('STEP: BUILD') && STOPPED(stop.out), 'the builder of orders also changed a Kavana file of members ' + J(stop.out));
  const retry = tool(root, ...command(stop.out));
  ok(STOPPED(retry.out), '--retry stops again ' + J(retry.out));
  put(root, { [other]: was });
  const built = drive(root, command(retry.out));
  ok(first(built.last.out).startsWith('AREA DONE: orders: DONE: THE CHANGED LINES OF THE KAVANA FILES WERE BUILT'), 'with the file as it was, it goes on ' + J([built.steps, built.last.out]));
} catch (e) { crashed(e); }

section('the planner changes nothing but its answer');
try {
  const STOP = 'STOP: FILES CHANGED WHILE THE AREAS WERE PLANNED. Nothing was written.';
  const names = (out, file) => first(out) === STOP && out.includes('\n' + file + '\n');
  const root = project();
  let r = tool(root, 'next');
  act(root, r.out, { plan: PLAN });
  put(root, { 'orders/orders.py': code(31, 'o') });
  const stop = tool(root, ...command(r.out));
  ok(names(stop.out, 'orders/orders.py') && !there(root, 'kavana/areas.json'), 'a planner that edits code is stopped, and the file named ' + J(stop.out));
  ok(first(tool(root, ...command(stop.out)).out).startsWith('AREAS PLANNED: '), '--retry takes the plan');

  const wiped = project();
  r = tool(wiped, 'next');
  act(wiped, r.out, { plan: PLAN });
  put(wiped, { '.kavana/areas-plan/state.json': '{}\n' });
  const t = tool(wiped, ...command(r.out));
  ok(names(t.out, '.kavana/areas-plan/state.json') && !there(wiped, 'kavana/areas.json'), 'a planner that empties the state is stopped ' + J(t.out));
  ok(first(tool(wiped, ...command(t.out)).out).startsWith('AREAS PLANNED: '), 'and --retry takes the plan');

  const later = folder(APP());
  tool(later, 'init', '--existing');
  tool(later, 'only', 'orders/');
  const plan = tool(later, 'next');
  act(later, plan.out);
  tool(later, ...command(plan.out));
  drive(later, ['next']);
  tool(later, 'next');
  tool(later, 'only', '--all');
  r = tool(later, 'next');
  act(later, r.out, { plan: { areas: [{ name: 'members', code: ['members/'] }] } });
  put(later, { 'kavana/orders/orders.kav': read(later, 'kavana/orders/orders.kav') + '\n' });
  const l = tool(later, ...command(r.out));
  ok(first(r.out).startsWith('STEP: PLAN ') && names(l.out, 'kavana/orders/orders.kav'), 'the Kavana files of a mapped area are not the planner\'s ' + J(l.out));
} catch (e) { crashed(e); }

section('an area that grew past one run is cut again');
try {
  const root = planned();
  put(root, { 'orders/big1.py': code(9000, 'x'), 'orders/big2.py': code(8000, 'y') });
  const r = tool(root, 'next');
  const names = json(root, 'kavana/areas.json').areas.filter((a) => a.leave === undefined).map((a) => [a.name, a.lines]);
  ok(first(r.out) === 'STEP: OUTLINE   (1 file, 9000 lines of code)' && r.out.includes('--area orders') && J(names) === J([['orders', 9000], ['orders-2', 8000], ['orders-3', 50], ['members', 25]]), 'the area is cut into parts ' + J([names, first(r.out)]));
} catch (e) { crashed(e); }

section('the models: a slice with a level names one, and goes one up each time it is sent back');
try {
  const root = planned();
  let r = tool(root, 'next');
  ok(read(root, '.kavana/areas/orders/reverse/outline-request.md').includes('A slice may carry "level": "simple"'), 'the outline request says what the levels mean');
  act(root, r.out, { files: true, levels: ['simple', 'hard'] });
  r = tool(root, ...command(r.out));
  const models = (out) => out.split('\n').filter((l) => l.startsWith('kavana-mapper ')).map((l) => (/model: (\w+)/.exec(l) || [])[1] || null);
  ok(J(models(r.out)) === J(['haiku', 'opus']) && r.out.includes('\nWhere a line names a model, start that agent with this model.\n'), 'haiku for a simple slice, opus for a hard one ' + J(r.out));
  act(root, r.out, { badMap: /orders\.json$/ });
  r = tool(root, ...command(r.out));
  ok(J(models(r.out)) === J(['haiku']), 'sent back once, the same model does it again ' + J(r.out));
  act(root, r.out, { badMap: /orders\.json$/ });
  r = tool(root, ...command(r.out));
  ok(J(models(r.out)) === J(['sonnet']), 'sent back twice, one model up ' + J(r.out));
  const plain = planned();
  let p = tool(plain, 'next');
  act(plain, p.out, { files: true });
  p = tool(plain, ...command(p.out));
  ok(J(models(p.out)) === J([null, null]) && !p.out.includes('Where a line names a model'), 'a slice with no level names no model ' + J(p.out));
  act(plain, p.out, { badMap: /orders\.json$/ });
  p = tool(plain, ...command(p.out));
  ok(J(models(p.out)) === J([null]) && !p.out.includes('Where a line names a model'), 'sent back once, the model of the page does it again ' + J(p.out));
  act(plain, p.out, { badMap: /orders\.json$/ });
  p = tool(plain, ...command(p.out));
  ok(J(models(p.out)) === J(['opus']) && p.out.includes('\nWhere a line names a model, start that agent with this model.\n'), 'and sent back twice, it goes to opus ' + J(p.out));
} catch (e) { crashed(e); }

// ================================================================================================ millions of lines
section('a made-up list of 1,000,000 files and 50 million lines: every file in one area, and none over 15,000 lines but a single file');
try {
  const src = ['core1.js', 'core2.js', 'areas.js'].map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
  const box = vm.createContext({ console });
  const K = vm.runInContext(src + '\n;({ cutByFolders: cutByFolders, entriesOfGroups: entriesOfGroups, areaOwners: areaOwners, toolCut: toolCut, slugOf: slugOf })', box);
  const files = [];
  let seed = 7;
  const rnd = (n) => { seed = (seed * 48271) % 2147483647; return seed % n; };
  // a deep tree, a flat folder of many files, and a few files over one run
  for (let i = 0; i < 899000; i++) files.push({ file: 'src/m' + rnd(40) + '/p' + rnd(30) + '/q' + rnd(8) + '/f' + i + '.py', lines: 1 + rnd(99) });
  for (let i = 0; i < 100000; i++) files.push({ file: 'flat/g' + i + '.js', lines: 1 + rnd(20) });
  for (let i = 0; i < 1000; i++) files.push({ file: (i % 2 ? 'src/m1/' : '') + 'huge' + i + '.sql', lines: 9000 + rnd(12000) });
  const sum = files.reduce((n, f) => n + f.lines, 0);
  const t0 = Date.now();
  const areas = K.toolCut(files, new Set());
  const secs = Math.round((Date.now() - t0) / 100) / 10;
  const owners = K.areaOwners(areas);
  const got = new Map(areas.map((a) => [a, { n: 0, lines: 0 }]));
  let missing = 0;
  for (const f of files) { const a = owners.of(f.file); if (!a) { missing++; continue; } const g = got.get(a); g.n++; g.lines += f.lines; }
  const over = [...got].filter(([, g]) => g.lines > 15000 && g.n > 1);
  const differ = [...got].filter(([a, g]) => a.lines !== g.lines);
  const names = new Set(areas.map((a) => a.name));
  ok(files.length === 1000000 && sum > 50e6, files.length + ' files and ' + Math.round(sum / 1e6) + ' million lines, ' + areas.length + ' areas, cut in ' + secs + ' seconds');
  ok(!missing && !over.length && !differ.length, 'every file in one area, the lines as cut, and none over 15,000 but a single file ' + J([missing, over.length, differ.length]));
  ok(names.size === areas.length && areas.every((a) => /^[a-z0-9-]{1,40}$/.test(a.name)) && areas.every((a) => a.code.length), 'each area has a name of its own ' + J(areas.slice(0, 3).map((a) => a.name)));
  ok(J(['Con', 'con.tar', 'LPT1', 'aux', '___', 'MyShop'].map(K.slugOf)) === J(['con-code', 'con-tar', 'lpt1-code', 'aux-code', 'area', 'my-shop']), 'no name of a Windows device ' + J(['Con', 'con.tar', 'LPT1', 'aux', '___', 'MyShop'].map(K.slugOf)));
} catch (e) { crashed(e); }

// ================================================================================================ another computer
section('a copy without the local state goes on where the mapping stands');
try {
  const root = planned();
  drive(root, ['next']);
  const copy = path.join(TMP, 'copy');
  fs.cpSync(root, copy, { recursive: true, filter: (from) => {
    const rel = slash(path.relative(root, from));
    return !rel.startsWith('.kavana/') || /^\.kavana\/areas(\/[^/]+(\/(review|notes)\.json)?)?$/.test(rel) || /^\.kavana\/(review|notes)\.json$/.test(rel);
  } });
  ok(there(copy, '.kavana/areas/orders/review.json') && !there(copy, '.kavana/areas/orders/reverse.json'), 'the copy holds what git would keep');
  const d = drive(copy, ['next']);
  ok(first(d.seen[0].out).startsWith('STEP: OUTLINE') && d.seen[0].out.includes('--area members') && first(d.last.out) === 'AREA DONE: members   (2 of 2 areas are mapped)', 'the next area is mapped, and the done one is not mapped again ' + J(d.steps));
  const end = tool(copy, 'next');
  ok(first(end.out) === 'DONE: ALL 2 AREAS ARE MAPPED TO KAVANA.', 'the done area was looked at once, and nothing changed ' + J(end.out));
} catch (e) { crashed(e); }

// ================================================================================================ kavana look
section('kavana look says what each of the six kinds of folder is, and writes nothing');
try {
  const look = (root) => { const was = snapshot(root), r = tool(root, 'look'); return { ...r, wrote: snapshot(root) !== was }; };
  const kinds = [];
  const empty = folder({});
  kinds.push([look(empty), 'WHAT THIS FOLDER IS: an empty folder']);
  kinds.push([look(folder({ 'README.md': '# x\n', 'logo.png': 'x' })), 'WHAT THIS FOLDER IS: files, but no code that Kavana reads']);
  const unmapped = folder({ ...APP(), 'tests/test_a.py': code(5, 't'), '.env': 'KEY=1\n', 'web/x.js': code(400, 'w') });
  const u = look(unmapped);
  kinds.push([u, 'WHAT THIS FOLDER IS: code that is not mapped to Kavana']);
  ok(u.out.includes('16475 lines of code in 6 files: py 16075, js 400') && u.out.includes('left out (tests, and what .gitignore names): tests/') && u.out.includes('1 file that may hold secrets, never opened')
    && u.out.includes('The work: ') && u.out.includes(' agents') && u.out.includes('Small parts to begin with:\n  web/   400 lines') && u.out.includes(' init --existing --dir ') && u.out.includes(' only <path> --dir ')
    && u.out.includes('Time: about 3 hours of running (a rough guess from one small trial)') && u.out.includes('Price: about $56 at API list prices (on a subscription it uses your limits instead)'), 'the size, what is not counted, the work, a small part and the commands ' + J(u.out));
  process.env.KAVANA_SURVEY_BYTES = '1000';
  const estimated = look(unmapped);
  delete process.env.KAVANA_SURVEY_BYTES;
  ok(/\nAbout \d+ lines of code in 6 files: /.test(estimated.out) && !estimated.wrote, 'past the bytes that the survey reads, the lines are told by the size ' + J(estimated.out));
  const waits = planned();
  const w = look(waits);
  kinds.push([w, 'WHAT THIS FOLDER IS: a mapping that waits (0 of 2 areas mapped)']);
  ok(w.out.includes('next --go-on --dir '), 'a mapping that waits goes on with --go-on ' + J(w.out));
  const done = mapped().root;
  kinds.push([look(done), 'WHAT THIS FOLDER IS: code that is mapped to Kavana']);
  const site = folder({ 'src/site.kav': S('@html @python @css', 'website Bakery {', '    page Home at "/" {', '        webpart("the breads of today")', '    }', '}', '') });
  kinds.push([look(site), 'WHAT THIS FOLDER IS: a site that Kavana builds']);
  for (const [r, head] of kinds) ok(r.code === 0 && first(r.out).startsWith(head) && !r.wrote, head.slice(21) + ', and nothing written ' + J([first(r.out), r.err, r.wrote]));
} catch (e) { crashed(e); }

// ================================================================================================ any language
const PLUGIN = slash(path.join(path.dirname(TOOL), '..'));
const pluginText = (name) => fs.readFileSync(path.join(PLUGIN, 'skills', 'kavana', 'reference', name), 'utf8');

section('every text file is code: the app with .py as .zz gives the same steps and the same numbers');
try {
  const run = (ext) => {
    const root = folder(Object.fromEntries(Object.entries(APP()).map(([name, text]) => [name.replace(/py$/, ext), text])));
    tool(root, 'init', '--existing');
    const looked = tool(root, 'look').out, step = tool(root, 'next');
    act(root, step.out, { plan: { ...PLAN, areas: PLAN.areas.map((a) => ({ ...a, code: a.code.map((c) => c.replace(/py$/, ext)) })) } });
    const planned = tool(root, ...command(step.out)), d = drive(root, command(planned.out));
    const clean = (t) => t.split(slash(root)).join('ROOT').split('.' + ext).join('.EXT').replace(new RegExp('\\b' + ext + ' (?=\\d)', 'g'), 'EXT ');
    return [looked, step.out, planned.out, ...d.seen.map((x) => x.out)].map(clean);
  };
  const py = run('py'), zz = run('zz');
  ok(zz[zz.length - 1].startsWith('AREA DONE: orders ') && zz[0].includes('16075 lines of code in 5 files: EXT 16075') && J(py) === J(zz), 'the same ' + J(zz.filter((x, i) => x !== py[i])));
} catch (e) { crashed(e); }

section('a small folder in no language that was named: what is read, what is not, and "read"');
try {
  const root = folder({
    'vote.pl': S("get '/polls' => sub {", '    my $c = shift;', '    $c->db->do("INSERT INTO votes (poll) VALUES (1)");', '};', ''),
    'bin/nightly': S('#!/bin/sh', 'find . -name "*.old"', ''), 'Dockerfile': S('FROM perl:5', 'COPY . /app', 'CMD ["perl", "vote.pl"]', ''),
    'poll.ep': S('<form action="/vote" method="post">', '  <input name="poll">', '</form>', ''), 'rules.zz': S('rule one', 'rule two', ''),
    'data.zz': 'a\0b\n', 'bundle.zz': 'x'.repeat(6000) + '\n', 'texts.po': S('msgid "x"', 'msgstr "y"', ''), 'conf.yml': S('title: polls', 'size: 10', ''),
    'prod.env': 'DB_PASSWORD=Zx81abcdef\n', 'keys/deploy': S('', '-----BEGIN OPENSSH PRIVATE KEY-----', 'b3BlbnNzaC1rZXktdjEAAAAA', '-----END OPENSSH PRIVATE KEY-----', ''), '.gitignore': '*.state\n',
    '.eslintrc.js': S('module.exports = {};', '')
  });
  const look = tool(root, 'look');
  ok(look.out.includes('\n14 lines of code in 5 files: ') && /: (?=.*\bpl 4\b)(?=.*\bep 3\b)(?=.*\bzz 2\b)(?=.*\bno ending 5\b)/.test(look.out), 'look counts the five that are text ' + J(look.out + look.err));
  ok(/\nNot counted: (?=.*\.po about \d+ lines? in 1 file)(?=.*\.yml about \d+ lines? in 1 file)(?=.*2 files that may hold secrets, never opened)(?=.*other files: \.zz 2\b)/.test(look.out), 'and names the rest by what it is ' + J(look.out));
  ok(/\nNot counted: .*names that begin with a dot about \d+ lines? in 1 file/.test(look.out) && !/\.js about/.test(look.out), 'a name that begins with a dot is not counted under its ending ' + J(look.out));
  tool(root, 'init', '--existing');
  const step = planFirst(root), inventory = read(root, '.kavana/reverse/inventory.md');
  ok(first(step.out) === 'STEP: OUTLINE   (5 files, 14 lines of code)', 'the outline ' + J(step.out + step.err));
  ok(inventory.includes('\nvote.pl   4 lines   address: 1 · table write: 3\n') && inventory.includes('\npoll.ep   3 lines   form: 1\n'), 'ways in and out are found in them ' + J(inventory));
  ok(inventory.includes('\nNOT READ, MAY HOLD SECRETS\nkeys/deploy\nprod.env\n') && ['  .po 1: texts.po', '  .yml 1: conf.yml', '  .zz 2: bundle.zz, data.zz'].every((x) => inventory.includes('\n' + x)), 'the rest is named ' + J(inventory));
  const o = { website: true, why: 'not-in-kavana' };
  act(root, step.out, o);
  put(root, { 'server.state': 'running\n' });   // a file that .gitignore names, written by a program while the run goes on
  const d = drive(root, command(step.out), o);
  ok(first(d.last.out).startsWith('DONE') && !d.seen.some((x) => x.out.includes('STOP: ')), 'the run goes to the end, and a file that .gitignore names stops nothing ' + J([d.steps, d.last.out, d.last.err]));
  const verify = tool(root, 'verify');
  ok(verify.code === 0 && first(verify.out).startsWith('mapping: 5 files with code · 14 lines') && verify.out.endsWith('\nthe mapping is complete for the files that were read\n'), 'verify passes ' + J(verify.out + verify.err));
  put(root, { 'kavana.json': J({ ...json(root, 'kavana.json'), read: ['.yml'] }) });
  const seen = tool(root, 'look');
  ok(seen.out.includes('\n"read" in kavana.json takes in 1 file, 2 lines of code: conf.yml\n') && !seen.out.includes('.yml about'), '"read" takes the kind in, and look says so ' + J(seen.out));
  const more = tool(root, 'next');
  ok(first(more.out).startsWith('STEP: ') && read(root, '.kavana/reverse/map/update-request.md').includes('NEW CODE    conf.yml:1-2'), 'and it is new code ' + J(more.out + more.err));
} catch (e) { crashed(e); }

section('a folder of data only: look names the kind, and with "read" it is code');
try {
  const root = folder({ 'a.yml': S('x: 1', 'y: 2', ''), 'deploy/b.yml': 'z: 3\n' });
  const look = tool(root, 'look');
  ok(first(look.out) === 'WHAT THIS FOLDER IS: files, but no code that Kavana reads' && /\nNot counted: \.yml about \d+ lines? in 2 files/.test(look.out), 'look names the kind ' + J(look.out + look.err));
  const none = tool(root, 'init', '--existing'), step = tool(root, 'next');
  ok(none.code === 0 && first(step.out) === 'STOP: THERE IS NO CODE TO MAP. Nothing was written.' && step.out.endsWith('\nTo have a kind or a file read, name it in "read" in kavana.json.\n'), 'and next says how to have it read ' + J([none.err, step.out]));
  put(root, { 'kavana.json': J({ ...json(root, 'kavana.json'), read: ['.yml'] }) });
  const read1 = tool(root, 'look'), next = tool(root, 'next');
  ok(read1.out.includes('\n3 lines of code in 2 files: yml 3\n') && first(next.out) === 'STEP: PLAN   (2 files, 3 lines of code)', 'with "read" it is code ' + J([read1.out, next.out, next.err]));
} catch (e) { crashed(e); }

section('the agents read the pages of the language in the project, not in the plugin');
try {
  const same = (root, at) => ['language.md', 'stdlib-web.md'].every((n) => read(root, at + n) === pluginText(n));
  const one = folder({ 'a.py': code(5, 'a') });
  tool(one, 'init', '--existing');
  const outline = planFirst(one), outlineRequest = read(one, '.kavana/reverse/outline-request.md');
  ok(same(one, '.kavana/reverse/') && outlineRequest.includes('\nlanguage:   ' + slash(one) + '/.kavana/reverse/language.md\n') && !outlineRequest.includes(PLUGIN), 'the outliner reads copies ' + J([outline.out, outline.err]));
  act(one, outline.out, { website: true });
  const map = tool(one, ...command(outline.out)), mapRequest = read(one, '.kavana/reverse/map/kavana-request.md');
  ok(first(map.out).startsWith('STEP: MAP') && mapRequest.includes('\nlanguage:     ' + slash(one) + '/.kavana/reverse/language.md\n') && !mapRequest.includes(PLUGIN) && same(one, '.kavana/reverse/'), 'and a mapper ' + J([map.out, mapRequest]));
  const root = planned(), step = tool(root, 'next'), request = read(root, '.kavana/areas/orders/reverse/outline-request.md');
  ok(same(root, '.kavana/areas/orders/reverse/') && request.includes(slash(root) + '/.kavana/areas/orders/reverse/stdlib-web.md') && !request.includes(PLUGIN) && first(step.out).startsWith('STEP: OUTLINE'), 'also in an area ' + J(step.out));
  // the tool without its plugin: nothing is written
  const alone = path.join(TMP, 'alone', 'tool', 'kavana.mjs');
  fs.mkdirSync(path.dirname(alone), { recursive: true });
  fs.copyFileSync(TOOL, alone);
  const bare = folder({ 'a.py': code(5, 'a') });
  tool(bare, 'init', '--existing');
  const was = snapshot(bare), r = spawnSync(process.execPath, [alone, 'next', '--dir', bare], { encoding: 'utf8', timeout: 300000 });
  ok(r.status === 1 && r.stderr.includes('cannot find the page language.md') && snapshot(bare) === was, 'a page that the plugin lacks stops before anything is written ' + J([r.status, r.stdout, r.stderr]));
} catch (e) { crashed(e); }

section('a plan that names files with no code is taken the first time');
try {
  const root = project({ 'orders/__init__.py': '', 'members/data.json': '{}\n' });
  const step = tool(root, 'next');
  act(root, step.out, { plan: { about: 'A shop of bread.', how: ['Pages and functions.'], first: ['orders'], leave: [{ code: 'data/', why: 'Made-up data.' }, { code: 'orders/', why: 'Named twice.' }],
    areas: [{ name: 'orders', code: ['orders/', 'orders/__init__.py'], why: 'Taking orders.' }, { name: 'members', code: ['members/members.py', 'members/data.json', 'orders/'], why: 'The members.' }] } });
  const r = tool(root, ...command(step.out));
  const areas = first(r.out).startsWith('AREAS PLANNED: ') ? json(root, 'kavana/areas.json').areas.map((a) => [a.name, a.code, a.lines]) : [];
  ok(J(areas) === J([['orders', ['orders/'], 50], ['members', ['members/members.py'], 25], ['data', ['data/'], 16000]]), 'taken, and an entry that is named twice stays with the first ' + J([r.out, areas]));
} catch (e) { crashed(e); }

section('an area of the tool that the plan took a folder out of is named by what is left in it');
try {
  const root = folder({ 'admin/views.py': code(3000, 'a'), 'requirements.in': code(5, 'r'), 'shop/shop.py': code(9000, 's'), 'web/web.py': code(7000, 'w') });
  tool(root, 'init', '--existing');
  const step = tool(root, 'next');
  act(root, step.out, { plan: { about: 'A shop.', how: ['Pages and functions.'], areas: [{ name: 'management', code: ['admin/'] }] } });
  const r = tool(root, ...command(step.out));
  const areas = first(r.out).startsWith('AREAS PLANNED: ') ? json(root, 'kavana/areas.json').areas.map((a) => [a.name, a.code]) : [];
  ok(J(areas.slice(0, 2)) === J([['management', ['admin/']], ['requirements', ['requirements.in']]]), 'the file that stays is not named after the folder that left ' + J([r.out, areas]));
} catch (e) { crashed(e); }

section('the request of the planner names the files that are not read');
try {
  const root = folder({ 'app.py': code(10, 'a'), 'app.conf': '[a]\nb=1\n', 'deploy.yml': 'a: 1\n', '.env': 'TOKEN=abc123456789\n' });
  tool(root, 'init', '--existing');
  tool(root, 'next');
  const request = read(root, '.kavana/areas-plan/request.md');
  ok(request.includes('\nNOT READ, MAY HOLD SECRETS\n.env\n') && request.includes('\nNOT READ (2)\n  .conf 1: app.conf\n  .yml 1: deploy.yml\n'), 'the secret file and the other kinds ' + J(request));
  const page = fs.readFileSync(path.join(dir, '..', '..', 'claude-plugin', 'agents', 'kavana-map-planner.md'), 'utf8');
  ok(page.includes('open none of them, nor another file of a kind listed there, and promise nothing about what they hold'), 'and the planner is told to open none of them');
} catch (e) { crashed(e); }

section('every first mapping starts with a plan, also of ten lines');
try {
  const root = folder({ 'app.py': code(10, 'a') });
  tool(root, 'init', '--existing');
  const outs = [];
  for (let i = 0; i < 3; i++) outs.push(tool(root, 'next').out);
  ok(outs.every((x) => first(x) === 'STEP: PLAN   (1 file, 10 lines of code)') && !there(root, '.kavana/reverse'), 'next three times prints the step of the plan, and no outline ' + J(outs.map(first)));
  const request = read(root, '.kavana/areas-plan/request.md');
  ok(request.includes('One mapping takes all of it: name no areas') && request.includes('{ "about": "", "how": [""], "areas": [], "first": [], "leave": [] }'), 'the request says that one mapping takes all of it ' + J(request));
  act(root, outs[2], { plan: SMALL_PLAN });
  const p = tool(root, ...command(outs[2]));
  ok(p.out === S('AREAS PLANNED: the whole code in one mapping. No file of the code was changed.', 'A small program.', '- Each file becomes a function.', 'The plan: kavana/plan.md',
    'The user has not seen this. Write it to them in a few plain words first, then go on without asking. Run:', 'node "' + slash(TOOL) + '" next --dir "' + slash(root) + '"', '')
    && there(root, 'kavana/plan.md') && !there(root, 'kavana/areas.json'), 'after the answer the plan is there, and no list of areas ' + J([p.out, p.err]));
  ok(read(root, 'kavana/plan.md') === S('# The plan', '', 'A small program.', '', '## How the code becomes Kavana', '', '- Each file becomes a function.', '', '## The mapping', '', 'One mapping of all the code.', ''), 'kavana/plan.md ' + J(read(root, 'kavana/plan.md')));
  ok(first(tool(root, 'look').out) === 'WHAT THIS FOLDER IS: a mapping that waits (planned, not mapped yet)', 'look says that it is planned');
  const outline = tool(root, 'next');
  ok(first(outline.out) === 'STEP: OUTLINE   (1 file, 10 lines of code)' && read(root, '.kavana/reverse/outline-request.md').includes('\nplan:       ' + slash(root) + '/kavana/plan.md      (read it first'), 'then the outline, which reads the plan ' + J(outline.out));
} catch (e) { crashed(e); }

section('a mapped project without a plan updates as before');
try {
  const root = folder({ 'app.py': code(10, 'a') });
  tool(root, 'init', '--existing');
  const o = { website: true, why: 'not-in-kavana' };
  const step = planFirst(root);
  act(root, step.out, o);
  const d = drive(root, command(step.out), o);
  ok(first(d.last.out).startsWith('DONE: THE CODE IS MAPPED TO KAVANA.'), 'mapped ' + J(d.steps));
  fs.rmSync(path.join(root, 'kavana', 'plan.md'));
  fs.rmSync(path.join(root, '.kavana', 'areas-plan'), { recursive: true });
  put(root, { 'app.py': code(10, 'a') + 'a_new = 1\n' });
  const up = tool(root, 'next');
  ok(first(up.out).startsWith('STEP: MAP   (the Kavana files follow the code that changed)') && !there(root, '.kavana/areas-plan') && !there(root, 'kavana/plan.md'), 'an update follows the code, and no plan is asked for ' + J(up.out));
} catch (e) { crashed(e); }

section('the marks of the first mappings are counted by area, and at the end by file');
try {
  const root = planned();
  const says = S('{', '        human: "set the values of this part",', '        unclear: "which of the two values is meant"', '    }');
  const d = drive(root, ['next'], { says });
  const inArea = (name) => fs.readdirSync(path.join(root, 'kavana', name)).filter((f) => f.endsWith('.kav')).map((f) => [f, read(root, 'kavana/' + name + '/' + f).split('// MARK not clear: which of the two values is meant').length - 1]).filter((x) => x[1]);
  const orders = inArea('orders'), n = orders.reduce((a, x) => a + x[1], 0);
  ok(first(d.last.out) === 'AREA DONE: orders   (1 of 2 areas is mapped)' && n > 0 && d.last.out.includes(' · ' + n + (n === 1 ? ' mark' : ' marks') + ' (// MARK)') && !d.steps.some((x) => x.startsWith('STOP')),
    'AREA DONE counts them, and nothing stops ' + J([n, d.steps, d.last.out]));
  drive(root, ['next'], { says });
  const end = tool(root, 'next').out, all = orders.concat(inArea('members'));
  ok(first(end) === 'DONE: ALL 2 AREAS ARE MAPPED TO KAVANA.' && end.includes('\nMARKS (' + (n + inArea('members').reduce((a, x) => a + x[1], 0)) + '): ')
    && orders.every((x) => end.includes('\n  kavana/orders/' + x[0] + ': ' + x[1] + '\n')) && inArea('members').every((x) => end.includes('\n  kavana/members/' + x[0] + ': ' + x[1] + '\n')), 'the end lists them by file ' + J([all, end]));
} catch (e) { crashed(e); }

console.log('\n' + passes + ' ok, ' + failures + ' failed');
console.log(failures ? failures + ' FAILURE(S)' : 'ALL PASSED');
process.exitCode = failures ? 1 : 0;
