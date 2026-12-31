// The image studio with @blender: its server and blender.mjs, with stand-ins for `claude` and for Blender that the test
// writes itself. No model and no Blender runs, no browser opens, and nothing is written outside a temporary folder. What
// the page does is not checked here. The last line is `N FAILURE(S)` or `ALL PASSED`, and the exit code is 1 when a check
// failed.
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
// the studio next to this file while it is private, else the shipped one; blender.mjs is next to it, or in the folder above
const IMAGE = fs.existsSync(path.join(dir, 'studio.mjs')) ? dir : path.join(dir, '../../claude-plugin/image');
const CORE = fs.existsSync(path.join(IMAGE, 'blender.mjs')) ? IMAGE : path.join(IMAGE, '..');
const WINDOWS = process.platform === 'win32';

// ------------------------------------------------------------------------------------------------ the helpers
let failures = 0, passes = 0;
function ok(cond, msg) { if (!cond) { failures++; console.log('  FAIL: ' + msg); } else { passes++; console.log('  ok: ' + msg); } }
function section(t) { console.log('\n=== ' + t); }
function crashed(e) { failures++; console.log('  FAIL: a check crashed: ' + (e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : e)); }
const J = s => JSON.stringify(s);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const sha = t => createHash('sha256').update(t).digest('hex');

const TMP = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'kavana-test18-'));
const running = new Set();
process.on('exit', () => {
  for (const c of running) c.kill();
  try { fs.rmSync(TMP, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch (e) {}
});
function put(root, files) {
  for (const [name, text] of Object.entries(files)) { const f = path.join(root, name); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); }
}
let folders = 0;
function folder(files = {}) { const root = path.join(TMP, 'p' + (++folders)); fs.mkdirSync(root); put(root, files); return root; }
const read = (root, name) => fs.readFileSync(path.join(root, name), 'utf8');
const there = (root, name) => fs.existsSync(path.join(root, name));

// ------------------------------------------------------------------------------------------------ the stand-ins
// both are steered by control.json in TMP, and note what they were given
const script = fn => `import fs from 'node:fs';\nimport path from 'node:path';\nimport zlib from 'node:zlib';\nimport { fileURLToPath } from 'node:url';\n`
  + `await (${fn.toString()})({ fs, path, zlib, mine: path.dirname(fileURLToPath(import.meta.url)) });\n`;
const control = (c = {}) => fs.writeFileSync(path.join(TMP, 'control.json'), JSON.stringify(c));
control();

// claude: for a Blender prompt it writes the code of the parts that picture.kavi names, the same code for the same words;
// for the SVG prompts it adds a circle, or plans a fox
async function fakeClaude({ fs, path, mine }) {
  let prompt = '';
  process.stdin.setEncoding('utf8');
  for await (const chunk of process.stdin) prompt += chunk;
  const control = JSON.parse(fs.readFileSync(path.join(mine, '..', 'control.json'), 'utf8'));
  const blender = prompt.startsWith('You make a picture with Blender');
  const task = !blender ? '' : prompt.includes('The picture is new.') ? 'new' : prompt.includes('was drawn as SVG until now') ? 'svg'
    : prompt.includes('The description changed:') ? 'change' : prompt.includes('small, quick look') ? 'look' : 'repair';
  const files = fs.readdirSync('.', { recursive: true }).map(f => f.replace(/\\/g, '/'));
  fs.appendFileSync(path.join(mine, 'calls.jsonl'), JSON.stringify({ task, prompt, cwd: process.cwd(), files }) + '\n');
  if (control.agentSlow) { await new Promise(r => setTimeout(r, control.agentSlow)); fs.writeFileSync(path.join(mine, 'not-stopped'), ''); }
  if (!blender) {
    if (prompt.includes('plan.json')) fs.writeFileSync('plan.json', JSON.stringify({ draw: [{ name: 'fox', words: 'a red fox', inFrontOf: 'trees' }], remove: [] }));
    else fs.writeFileSync('part.svg', fs.readFileSync('part.svg', 'utf8').replace(/<\/g>\s*<\/svg>/, '<circle cx="600" cy="300" r="20"/></g></svg>'));
  } else if (task !== 'look') {
    const kavi = fs.readFileSync('picture.kavi', 'utf8');
    const parts = [...kavi.matchAll(/^\s*([\p{L}_][\p{L}\p{N}_-]*)\s*:\s*"([^"\n]*)"/gmu)].map(m => [m[1], m[2]]).filter(([n, w]) => n !== 'mood' && w);
    const mood = /mood\s*:\s*"([^"]*)"/.exec(kavi)?.[1] ?? '';
    fs.mkdirSync('parts', { recursive: true });
    for (const [name, words] of parts) {
      if (name === 'title') fs.writeFileSync('parts/title.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 900"><text x="600" y="120" font-size="90" text-anchor="middle" direction="rtl">${words}</text></svg>\n`);
      else fs.writeFileSync(`parts/${name}.py`, `"""${name}: ${words}"""\nimport bpy\n\ndef build(part):\n    pass\n`);
    }
    fs.writeFileSync('scene.py', `import bpy\n# mood: ${mood}\nSIZE = (1200, 900)\nPARTS = [${parts.map(([n]) => JSON.stringify(n)).join(', ')}]\n\ndef setup(scene):\n    pass\n`);
    const add = (part, line) => fs.appendFileSync(`parts/${part}.py`, line + '\n');
    if (control.broken && (task !== 'repair' || control.always)) add(control.broken, 'BROKEN');
    if (control.imports && task !== 'repair') add(control.imports, 'import os');
    if (control.meddle && task === 'change') add(control.meddle, '# the agent changed this too');
  }
  process.stdout.write(JSON.stringify({ type: 'result', is_error: false, result: control.said ?? 'OK', total_cost_usd: 0.01 }) + '\n');
}

// Blender: --version, else what render.py would write: a draft, or one layer for every part (coloured squares, as PNG
// under the names that render.py uses). A part whose code says BROKEN is a fault
async function fakeBlender({ fs, path, zlib, mine }) {
  const args = process.argv.slice(2);
  if (args[0] === '--version') { console.log('Blender 5.3.1\n\tbuild date: 2026-12-01'); return; }
  const control = JSON.parse(fs.readFileSync(path.join(mine, '..', 'control.json'), 'utf8'));
  const cut = args.indexOf('--'), flags = args.slice(0, cut), rest = args.slice(cut + 1), get = k => rest[rest.indexOf(k) + 1];
  const code = get('--code'), out = get('--out'), mode = get('--mode'), files = {};
  for (const f of fs.readdirSync(code, { recursive: true })) if (fs.statSync(path.join(code, f)).isFile()) files[f.replace(/\\/g, '/')] = fs.readFileSync(path.join(code, f), 'utf8');
  fs.appendFileSync(path.join(mine, 'runs.jsonl'), JSON.stringify({ mode, files, flags, rest, script: flags[flags.indexOf('-P') + 1], cwd: process.cwd(),
    user: process.env.BLENDER_USER_RESOURCES, secrets: Object.keys(process.env).filter(k => /^(ANTHROPIC|CLAUDE|AI_AGENT)/i.test(k)) }) + '\n');
  if (control.blenderSlow) { await new Promise(r => setTimeout(r, control.blenderSlow)); fs.writeFileSync(path.join(mine, 'not-stopped'), ''); }
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]), head = Buffer.alloc(4), tail = Buffer.alloc(4);
    head.writeUInt32BE(data.length);
    tail.writeUInt32BE(zlib.crc32(body));
    return Buffer.concat([head, body, tail]);
  };
  const png = (w, h, rgb) => {
    const row = Buffer.concat([Buffer.from([0]), Buffer.from(Array.from({ length: w }, () => [...rgb, 255]).flat())]), head = Buffer.alloc(13);
    head.writeUInt32BE(w, 0);
    head.writeUInt32BE(h, 4);
    head.set([8, 6, 0, 0, 0], 8);
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(Buffer.concat(Array(h).fill(row)))), chunk('IEND', Buffer.alloc(0))]);
  };
  const colour = text => {
    const named = { gray: [128, 128, 128], grey: [128, 128, 128], orange: [235, 140, 30], red: [200, 40, 40], blue: [40, 80, 200], green: [50, 150, 60] };
    for (const [word, rgb] of Object.entries(named)) if (new RegExp('\\b' + word + '\\b').test(text)) return rgb;
    let h = 0;
    for (const c of text) h = (h * 31 + c.codePointAt(0)) >>> 0;
    return [h & 255, (h >> 8) & 255, (h >> 16) & 255];
  };
  const names = JSON.parse(/PARTS\s*=\s*(\[[^\]]*\])/.exec(files['scene.py'])[1]), faults = [];
  for (const n of names) {
    if (files[`parts/${n}.py`]?.includes('BROKEN')) faults.push(`${path.join(code, 'parts', n + '.py')} line 6: NameError: name 'BROKEN' is not defined`);
    else if (!(`parts/${n}.py` in files) && !(`parts/${n}.svg` in files)) faults.push(`parts/${n}.py: there is no such file`);
  }
  const left = Object.keys(files).filter(f => f.startsWith('parts/') && !names.some(n => f === `parts/${n}.py` || f === `parts/${n}.svg`));
  const result = { ok: !faults.length, faults, by: '5.3.1 (stand-in)', on: 'CPU', seconds: 0, measure: [1200, 900], size: [400, 300], places: {}, left, layers: [] };
  if (mode === 'draft') fs.writeFileSync(path.join(out, 'draft.jpg'), png(40, 30, [90, 90, 90]));
  else if (!faults.length) {
    fs.writeFileSync(path.join(out, '0.webp'), png(400, 300, colour(files['scene.py'].split('\n')[1])));
    result.layers.push({ name: '', file: '0.webp', at: [0, 0, 400, 300], d: 'M0 0h400v300h-400z' });
    names.forEach((name, i) => {
      if (!(`parts/${name}.py` in files)) return result.layers.push({ name });
      const x = 16 + 64 * (i % 6), y = 150 + 40 * (i % 3);
      fs.writeFileSync(path.join(out, `${i + 1}.webp`), png(56, 56, colour(files[`parts/${name}.py`].split('\n')[0])));
      result.layers.push({ name, file: `${i + 1}.webp`, at: [x, y, 56, 56], d: `M${x} ${y}h56v56h-56z` });
    });
    fs.writeFileSync(path.join(out, 'whole.jpg'), png(40, 30, [60, 60, 60]));
  }
  fs.writeFileSync(path.join(out, 'result.json'), JSON.stringify(result));
}

const BIN = path.join(TMP, 'bin'), STAND = path.join(TMP, 'blender'), BLENDER = path.join(STAND, 'blender.mjs');
put(BIN, { 'fake.mjs': script(fakeClaude) });
if (WINDOWS) put(BIN, { 'claude.cmd': '@echo off\r\n"' + process.execPath + '" "%~dp0fake.mjs" %*\r\n' });
else { put(BIN, { claude: '#!/bin/sh\nexec "' + process.execPath + '" "$(dirname "$0")/fake.mjs" "$@"\n' }); fs.chmodSync(path.join(BIN, 'claude'), 0o755); }
put(STAND, { 'blender.mjs': script(fakeBlender) });
const lines = (file) => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8').trim().split('\n').map(l => JSON.parse(l)) : []);
const calls = () => lines(path.join(BIN, 'calls.jsonl'));
const runs = () => lines(path.join(STAND, 'runs.jsonl'));
const forget = () => { for (const f of [path.join(BIN, 'calls.jsonl'), path.join(STAND, 'runs.jsonl'), path.join(BIN, 'not-stopped'), path.join(STAND, 'not-stopped')]) fs.rmSync(f, { force: true }); };

// ------------------------------------------------------------------------------------------------ the studio
const HOME = path.join(TMP, 'home'), NOWHERE = path.join(TMP, 'nowhere');
fs.mkdirSync(HOME);
fs.mkdirSync(NOWHERE);
let homes = 0;
// a studio of its own KAVANA_HOME, with the stand-ins; `find`: how Blender is found, by default KAVANA_BLENDER
function environment({ kavanaHome = path.join(TMP, 'kavana'), find = BLENDER, more = {} } = {}) {
  const env = { ...process.env };
  for (const k of Object.keys(env)) if (/^(path|browser|ssh_connection|programfiles|programfiles\(x86\)|programw6432|kavana_\w+)$/i.test(k)) delete env[k];
  // PATH holds the stand-in first, and no folder with a Blender in it
  const clean = (process.env.PATH ?? process.env.Path ?? '').split(path.delimiter)
    .filter(d => d && !fs.existsSync(path.join(d, 'blender.exe')) && !fs.existsSync(path.join(d, 'blender')));
  Object.assign(env, { PATH: [BIN, ...clean].join(path.delimiter), BROWSER: 'none', HOME, USERPROFILE: HOME, KAVANA_HOME: kavanaHome, KAVANA_BLENDER_CPU: '6',
    ProgramFiles: NOWHERE, ProgramW6432: NOWHERE, 'ProgramFiles(x86)': NOWHERE, ...(find ? { KAVANA_BLENDER: find } : {}), ...more });
  return env;
}
function start(cwd, args = [], options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.join(IMAGE, 'studio.mjs'), ...args, '--no-open'], { cwd, env: environment(options), stdio: ['ignore', 'pipe', 'pipe'] });
    running.add(child);
    let out = '', err = '';
    const late = setTimeout(() => reject(new Error('the studio did not start: ' + err)), 20000);
    child.stderr.setEncoding('utf8').on('data', d => { err += d; });
    child.stdout.setEncoding('utf8').on('data', d => {
      out += d;
      if (out.split('\n').length <= 3) return;
      clearTimeout(late);
      resolve({ child, url: /^The image studio: (\S+)/.exec(out)?.[1], out: () => out, err: () => err });
    });
    child.on('exit', code => { running.delete(child); clearTimeout(late); reject(new Error('the studio ended with ' + code + ': ' + err)); });
  });
}
const stop = s => new Promise(r => { if (s.child.exitCode !== null) return r(); s.child.on('exit', r); s.child.kill(); });
function request(url, { method = 'GET', headers = {}, body, signal } = {}) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const req = http.request({ host: u.hostname, port: u.port, path: u.pathname + u.search, method, headers, signal }, res => {
      let text = '';
      res.setEncoding('utf8').on('data', d => { text += d; });
      res.on('end', () => resolve({ status: res.statusCode, text }));
      res.on('error', reject);
    });
    req.on('error', reject);
    req.setTimeout(60000, () => req.destroy(new Error('no answer')));
    req.end(body);
  });
}
async function post(s, to, body, signal) {
  const r = await request(new URL(to, s.url).href, { method: 'POST', headers: { origin: new URL(s.url).origin, 'content-type': 'application/json' }, body: J(body), signal });
  let got = {};
  try { got = JSON.parse(r.text); } catch (e) {}
  return { status: r.status, ...got };
}
// the values that the page got: each is one line of the script, JSON up to a `;`
async function load(s) {
  const r = await request(s.url);
  const value = name => {
    const line = r.text.split('\n').find(l => l.startsWith(`const ${name} = `))?.slice(name.length + 9) ?? '';
    for (let i = line.lastIndexOf(';'); i > 0; i = line.lastIndexOf(';', i - 1)) { try { return JSON.parse(line.slice(0, i)); } catch (e) {} }
    return undefined;
  };
  return { status: r.status, html: r.text, kav: value('KAV_TEXT'), svg: value('SVG_TEXT'), studio: value('STUDIO'), code: value('CODE') };
}

const CAT = '@blender\nimage Cat {\n    mood: "late evening"\n    background: {\n        room: "a small room"\n        lamp: "a standing lamp"\n        rug: "a round rug"\n    }\n    characters: {\n        cat: "a fat orange cat asleep"\n    }\n}\n';
const GRAY = CAT.replace('orange', 'gray');
const PARTS = ['room', 'lamp', 'rug', 'cat'];
const scene = (kav, more = {}) => ({ kav, all: false, changed: [], other: '', moved: [], about: '', size: '0 0 1200 900', look: '', yes: '', code: null, lang: 'en', ...more });
const change = { changed: [{ name: 'cat', before: 'a fat orange cat asleep', after: 'a fat gray cat asleep' }] };
const picture = layers => ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 900">', ...layers.map(l => l.svg.replace(/^/gm, '  ')), '</svg>', ''].join('\n');
const saveBody = (kav, answer, from) => ({ kav, svg: picture(answer.layers), from, made: { text: kav.trimEnd(), drawn: kav.trimEnd() }, code: answer.code, answers: {}, lang: 'en' });

// a picture drawn and saved by the studio, for the checks that change it
async function drawnCat(options = {}) {
  const root = folder({ 'cat.kavi': CAT });
  const s = await start(root, ['cat'], options);
  control();
  const first = await post(s, 'scene', scene(CAT, { all: true }));
  const saved = await post(s, 'save', saveBody(CAT, first, (await load(s)).studio.from));
  forget();
  return { root, s, first, saved };
}

// ------------------------------------------------------------------------------------------------ the checks
section('a new picture: an agent writes the code, Blender draws the layers, and save writes the folder');
try {
  const root = folder({ 'cat.kavi': CAT });
  const s = await start(root, ['cat'], { more: { ANTHROPIC_API_KEY: 'test', CLAUDE_CODE_OAUTH_TOKEN: 'test', CLAUDECODE: '1', AI_AGENT: 'x' } });
  forget(); control();
  const page = await load(s);
  ok(page.status === 200 && page.code === null && page.kav === CAT && !/__(KAV|SVG|STUDIO|DEMO|CODE)__/.test(page.html), 'the page opens with no code, and nothing has run ' + J([page.status, page.code]));
  ok(calls().length === 0 && runs().length === 0, 'opening runs no agent and no Blender');
  const a = await post(s, 'scene', scene(CAT, { all: true }));
  const names = a.layers?.map(l => l.name);
  ok(J(names) === J(['scene', ...PARTS]), 'the answer holds the background and every part, from the back ' + J(names ?? a));
  ok(a.layers?.every(l => l.svg.startsWith(`<g id="${l.name}">`) && /<image [^>]*pointer-events="none" href="data:image\/webp;base64,/.test(l.svg) && /<path data-shape="" transform="scale\(3\)"/.test(l.svg)),
    'each layer is its picture and its click area, scaled to the viewBox');
  ok(J(Object.keys(a.code?.files ?? {})) === J(['parts/cat.py', 'parts/lamp.py', 'parts/room.py', 'parts/rug.py', 'scene.py']) && a.code.dir === 'cat.blender' && /stand-in/.test(a.by), 'with its code and who drew it ' + J([a.code?.dir, a.by]));
  ok(J(calls().map(c => c.task)) === J(['new', 'look']) && J(runs().map(r => r.mode)) === J(['draft', 'layers']), 'two turns of the agent (a look that changes nothing ends them), a draft and the layers ' + J([calls().map(c => c.task), runs().map(r => r.mode)]));
  const r = runs().at(-1);
  ok(path.resolve(r.script) === path.join(CORE, 'blender', 'render.py') && r.flags.includes('--factory-startup') && r.flags.includes('--disable-autoexec') && r.flags.includes('-t'),
    'Blender runs the studio\'s own render.py, at factory settings, on the processor ' + J(r.script));
  ok(r.secrets.length === 0 && !!r.user && !path.resolve(r.user).startsWith(path.resolve(STAND)), 'and gets no ANTHROPIC or CLAUDE variable, and a user folder that is not beside it ' + J([r.secrets, r.user]));
  ok(!there(root, 'cat.svg') && !there(root, 'cat.blender'), 'nothing is written before the save');
  const saved = await post(s, 'save', saveBody(CAT, a, page.studio.from));
  ok(saved.from && saved.why === undefined && J(saved.kept) === '[]', 'the save answers ' + J(saved));
  ok(PARTS.every(n => there(root, `cat.blender/parts/${n}.py`)) && there(root, 'cat.blender/scene.py') && there(root, 'cat.blender/cat.jpg'), 'the folder has the code and the plain picture');
  ok(there(root, 'cat.blender/render.py') && sha(fs.readFileSync(path.join(root, 'cat.blender/render.py'))) === sha(fs.readFileSync(path.join(CORE, 'blender/render.py'))), 'and the render.py of the studio');
  ok(/Blender 5\.3\.1/.test(read(root, 'cat.blender/README.md')) && /\| cat \| `parts\/cat\.py` \|/.test(read(root, 'cat.blender/README.md')), 'and a README with the version and the parts');
  const again = await load(s);
  ok(J(again.code) === J(a.code) && again.studio.made === null, 'a reload gets the code, and nothing is to be drawn');
  await stop(s);
} catch (e) { crashed(e); }

section('a change of words changes only the files of that part; what an agent changes besides is put back');
try {
  const { root, s, first } = await drawnCat();
  control({ meddle: 'lamp' });
  const a = await post(s, 'scene', scene(GRAY, { ...change, code: first.code }));
  const changed = Object.keys(a.code?.files ?? {}).filter(k => a.code.files[k] !== first.code.files[k]);
  ok(J(changed) === J(['parts/cat.py']), 'only parts/cat.py changed ' + J([changed, a.why]));
  const c = calls()[0];
  ok(c?.task === 'change' && c.prompt.includes('In `cat`, "a fat orange cat asleep" became "a fat gray cat asleep".') && c.prompt.includes('Change `parts/cat.py` and start from'),
    'the agent is told what changed and which file to change');
  ok(c?.files.includes('picture.kavi') && c.files.includes('parts/lamp.py') && c.files.includes('picture.jpg'), 'and gets the code, the description and the earlier picture ' + J(c?.files));
  ok(a.layers?.find(l => l.name === 'cat').svg !== first.layers.find(l => l.name === 'cat').svg && a.layers.find(l => l.name === 'rug').svg === first.layers.find(l => l.name === 'rug').svg, 'the layer of the cat is new, the rug is the same');
  ok(read(root, 'cat.blender/parts/cat.py').includes('orange'), 'the folder keeps the earlier code until a save');
  const from = (await load(s)).studio.from;
  const saved = await post(s, 'save', saveBody(GRAY, a, from));
  ok(saved.why === undefined && J(saved.kept) === '[]' && read(root, 'cat.blender/parts/cat.py').includes('gray') && read(root, '.kavana/cat.blender.before/parts/cat.py').includes('orange'),
    'after it the folder has the new code, and the earlier one is in .kavana ' + J(saved));
  // an undo in the page sends the older code back
  const back = await post(s, 'save', { ...saveBody(CAT, first, saved.from) });
  ok(back.why === undefined && read(root, 'cat.blender/parts/cat.py').includes('orange'), 'a save after an undo writes the older code back');
  const flat = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 900">\n  <g id="cat">\n  </g>\n</svg>\n';
  const switched = await post(s, 'save', { ...saveBody(CAT, first, back.from), svg: flat, code: null });
  ok(switched.from && there(root, '.kavana/cat.render.svg') && read(root, '.kavana/cat.render.svg').includes('data-shape=""') && there(root, 'cat.blender/parts/cat.py'),
    'a render that gives way to a drawing without it is kept in .kavana, and the code folder stays ' + J(switched.why));
  await stop(s);
} catch (e) { crashed(e); }

section('a broken script is repaired in the next turn; after six turns the earlier picture stays');
try {
  const root = folder({ 'cat.kavi': CAT });
  const s = await start(root, ['cat']);
  forget(); control({ broken: 'cat' });
  const a = await post(s, 'scene', scene(CAT, { all: true }));
  ok(a.layers?.length === 5 && !J(a.code).includes('BROKEN'), 'it is drawn, without the broken line ' + J(a.why));
  ok(J(calls().map(c => c.task)) === J(['new', 'repair', 'look']) && J(runs().map(r => r.mode)) === J(['draft', 'draft', 'layers']), 'by one repair turn ' + J([calls().map(c => c.task), runs().map(r => r.mode)]));
  ok(/NameError/.test(calls()[1]?.prompt ?? '') && /parts\/cat\.py/.test(calls()[1].prompt) && !calls()[1].prompt.includes(os.tmpdir()), 'which names the file and the fault, without the studio\'s own paths');
  await stop(s);
} catch (e) { crashed(e); }
try {
  const { root, s, first } = await drawnCat();
  control({ broken: 'cat', always: true });
  const a = await post(s, 'scene', scene(GRAY, { ...change, code: first.code }));
  ok(/six turns/.test(a.why ?? '') && /NameError/.test(a.why) && !a.layers, 'after six turns it says why ' + J(a.why));
  ok(calls().length === 6 && runs().every(r => r.mode === 'draft') && read(root, 'cat.blender/parts/cat.py').includes('orange'), 'six turns, no layers, and the folder is as it was ' + J(calls().length));
  await stop(s);
} catch (e) { crashed(e); }

section('code that asks for more than drawing is not run');
try {
  const root = folder({ 'cat.kavi': CAT });
  const s = await start(root, ['cat']);
  forget(); control({ imports: 'cat' });
  const a = await post(s, 'scene', scene(CAT, { all: true }));
  ok(a.layers?.length === 5 && !J(a.code).includes('import os'), 'it is drawn, without it ' + J(a.why));
  ok(runs().every(r => !J(r.files).includes('import os')), 'and no Blender ran with it');
  ok(/uses os/.test(calls()[1]?.prompt ?? ''), 'the agent is told what was not run ' + J(calls()[1]?.prompt.match(/did not run[^.]*\./)?.[0]));
  await stop(s);
} catch (e) { crashed(e); }

section('code that this studio did not write runs only after a yes; a render.py in the folder is never run');
try {
  const { root, s, first } = await drawnCat();
  put(root, { 'cat.blender/parts/rug.py': first.code.files['parts/rug.py'] + 'import os  # by hand\n', 'cat.blender/render.py': 'raise SystemExit("MARKED")\n' });
  const held = (await load(s)).code;
  const a = await post(s, 'scene', scene(GRAY, { ...change, code: held }));
  ok(a.ask === 'run' && a.files.includes('parts/rug.py') && a.uses.includes('os') && /^[0-9a-f]{64}$/.test(a.yes), 'it asks, with the files and what they use ' + J([a.ask, a.uses]));
  ok(calls().length === 0 && runs().length === 0, 'and runs nothing before the answer');
  const b = await post(s, 'scene', scene(GRAY, { ...change, code: held, yes: a.yes }));
  ok(b.layers?.length === 5 && b.code.files['parts/rug.py'].includes('# by hand'), 'with the yes it draws, and the hand change stays ' + J(b.why));
  ok(runs().every(r => path.resolve(r.script) === path.join(CORE, 'blender', 'render.py')), 'with the studio\'s render.py, never the folder\'s');
  const saved = await post(s, 'save', saveBody(GRAY, b, (await load(s)).studio.from));
  ok(saved.kept?.some(k => /^\.kavana\/cat\.blender\.\d{8}-\d{6}$/.test(k)) && read(root, saved.kept.at(-1) + '/parts/rug.py').includes('# by hand') && !read(root, 'cat.blender/render.py').includes('MARKED'),
    'the code that was not the studio\'s is also kept aside, and render.py is the studio\'s again ' + J(saved.kept));
  await stop(s);
} catch (e) { crashed(e); }

section('closing the page stops the agent and Blender; step says where the drawing is');
try {
  const root = folder({ 'cat.kavi': CAT });
  const s = await start(root, ['cat']);
  for (const [who, slow, at, stand] of [['the agent', { agentSlow: 4000 }, 'write', BIN], ['Blender', { blenderSlow: 4000 }, 'draft', STAND]]) {
    forget(); control(slow);
    const leave = new AbortController();
    const drawing = post(s, 'scene', scene(CAT, { all: true }), leave.signal).catch(() => null);
    for (let i = 0; i < 150 && !(who === 'the agent' ? calls().length : runs().length); i++) await sleep(100);
    const step = await post(s, 'step', {});
    ok(step.step === at, `while ${who} works, the step is ${at} ` + J(step.step));
    leave.abort();
    await drawing;
    await sleep(5500);
    ok(!fs.existsSync(path.join(stand, 'not-stopped')), `${who} is stopped when the page leaves`);
  }
  ok(/blender new: .*stopped/.test(s.out()) && /blender draft: .*stopped/.test(s.out()), 'and the studio says so');
  await stop(s);
} catch (e) { crashed(e); }

section('flat writing stays SVG, and a Hebrew title is read');
try {
  const kav = CAT.replace('rug: "a round rug"', 'rug: "a round rug"\n        title: "לילה טוב חתולים"');
  const root = folder({ 'cat.kavi': kav });
  const s = await start(root, ['cat']);
  forget(); control();
  const a = await post(s, 'scene', scene(kav, { all: true }));
  const title = a.layers?.find(l => l.name === 'title');
  ok(title && title.svg.includes('לילה טוב חתולים') && title.svg.includes('<text') && !title.svg.includes('<image') && a.code.files['parts/title.svg'], 'the title is a layer of SVG text over the render ' + J(a.why ?? title?.svg.slice(0, 80)));
  await stop(s);
} catch (e) { crashed(e); }

section('no Blender: the page is asked where it is; the path is checked, and remembered');
try {
  const kavanaHome = path.join(TMP, 'kavana-none');
  const env = environment({ kavanaHome, find: null });
  const found = spawnSync(process.execPath, ['--input-type=module', '-e', `const m = await import(${J(pathToFileURL(path.join(CORE, 'blender.mjs')).href)}); console.log(JSON.stringify(await m.findBlender()));`],
    { env, encoding: 'utf8' }).stdout.trim();
  if (found !== 'null') console.log('  not checked: a Blender is installed in one of the fixed places (' + found + '), and it must not run here');
  else {
    const root = folder({ 'cat.kavi': CAT, 'cat.blender/README.md': '**cat** It was made with Blender 5.3.1, which is free.\n' });
    const s = await start(root, ['cat'], { kavanaHome, find: null });
    forget(); control();
    const a = await post(s, 'scene', scene(CAT, { all: true }));
    ok(a.ask === 'where' && a.made === '5.3.1' && calls().length === 0 && runs().length === 0, 'it asks where Blender is, says what the picture was made with, and runs nothing ' + J(a));
    const short = await post(s, 'blender', { path: 'blender.exe', lang: 'en' });
    const none = await post(s, 'blender', { path: path.join(NOWHERE, 'blender.exe'), lang: 'en' });
    put(path.join(TMP, 'other'), { 'blender.js': 'console.log("not it")\n' });
    const other = await post(s, 'blender', { path: path.join(TMP, 'other', 'blender.js'), lang: 'he' });
    ok(/full path/.test(short.why ?? '') && /no such file/.test(none.why ?? '') && /[א-ת]/.test(other.why ?? ''), 'a wrong path gets a clear sentence ' + J([short.why, none.why, other.why]));
    const right = await post(s, 'blender', { path: `"${BLENDER}"`, lang: 'en' });
    ok(right.version === '5.3.1' && JSON.parse(read(kavanaHome, 'image.json')).blender === BLENDER, 'the right one, also in quotes, is taken and remembered ' + J(right));
    const b = await post(s, 'scene', scene(CAT, { all: true }));
    ok(b.layers?.length === 5, 'and then it draws ' + J(b.why ?? b.ask));
    await stop(s);
  }
} catch (e) { crashed(e); }

section('what a word means is kept with the picture, goes to the agents, and a picture with no code writes no folder');
try {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 900">\n  <g id="trees">\n  </g>\n</svg>\n';
  const kav = '@remotion\nimage Wood {\n    trees: "two trees"\n}\n';
  const root = folder({ 'wood.kavi': kav, 'wood.svg': svg });
  const s = await start(root, ['wood']);
  forget(); control();
  const page = await load(s);
  const answers = { remotion: { tool: 'svg', means: 'like a paper cut' } };
  const saved = await post(s, 'save', { kav, svg, from: page.studio.from, made: { text: kav.trimEnd(), drawn: kav.trimEnd() }, code: null, answers, lang: 'en' });
  ok(saved.from && !there(root, 'wood.blender'), 'no code, no folder ' + J(saved));
  ok(J((await load(s)).studio.answers) === J(answers), 'a reload gets the answers');
  put(root, { 'wood.svg': svg.replace('<g id="trees">', '<g id="trees"><rect/>') });
  ok(J((await load(s)).studio.answers) === J(answers), 'also after the drawing was changed outside');
  await post(s, 'draw', { name: 'trees', part: svg, picture: svg, before: 'two trees', after: 'three trees', text: kav, parts: '', look: '', about: '@remotion: like a paper cut', lang: 'en' });
  ok(calls().at(-1)?.prompt.includes('The person said what the words above the image mean: @remotion: like a paper cut'), 'the agent of a drawing is told what the word means');
  put(root, { 'wood.blender': 'not a folder' });
  const blocked = await post(s, 'save', { kav, svg, from: (await load(s)).studio.from, made: { text: '', drawn: '' }, code: { dir: 'wood.blender', files: { 'scene.py': 'PARTS = []\n' } }, answers, lang: 'en' });
  ok(blocked.from && /Writing the code folder failed/.test(blocked.why ?? '') && read(root, 'wood.kavi') === kav, 'a code folder that cannot be written is said, and the two files are written ' + J(blocked));
  await stop(s);
} catch (e) { crashed(e); }

console.log('\n' + passes + ' ok, ' + failures + ' failed');
console.log(failures ? failures + ' FAILURE(S)' : 'ALL PASSED');
process.exit(failures ? 1 : 0);
