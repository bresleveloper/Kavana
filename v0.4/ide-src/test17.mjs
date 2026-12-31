// The image studio of the plugin (claude-plugin/image): its server, on this machine only, with a stand-in for `claude`
// that the test writes itself and puts first in PATH. No model runs, no browser opens, and nothing is written outside a
// temporary folder. The data is read through a copy of the folder whose template only holds the values; what the page
// does with them is not checked here. The last line is `N FAILURE(S)` or `ALL PASSED`, and the exit code is 1 when a
// check failed.
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const IMAGE = path.join(dir, '../../claude-plugin/image');
const DOCS = path.join(dir, '../../docs');
const WINDOWS = process.platform === 'win32';

// ------------------------------------------------------------------------------------------------ the helpers
let failures = 0, passes = 0;
function ok(cond, msg) { if (!cond) { failures++; console.log('  FAIL: ' + msg); } else { passes++; console.log('  ok: ' + msg); } }
function section(t) { console.log('\n=== ' + t); }
function crashed(e) { failures++; console.log('  FAIL: a check crashed: ' + (e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : e)); }
const J = (s) => JSON.stringify(s);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sha = (t) => createHash('sha256').update(t).digest('hex');

const TMP = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'kavana-test17-'));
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
// every file under root, as name -> text
function files(root) {
  const got = {};
  (function walk(at) {
    for (const e of fs.readdirSync(path.join(root, at), { withFileTypes: true })) {
      const name = at ? at + '/' + e.name : e.name;
      if (e.isDirectory()) { got[name + '/'] = ''; walk(name); } else got[name] = read(root, name);
    }
  })('');
  return got;
}

// ------------------------------------------------------------------------------------------------ the stand-in claude
// It notes what it was given (the names of its variables, never their values), then does one fixed thing: a draw gets
// one more circle, a plan asks for a fox. `case:slow` in the words: it waits, and then leaves a mark
const BIN = path.join(TMP, 'bin');
const FAKE = String.raw`
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const mine = dirname(fileURLToPath(import.meta.url));
let prompt = '';
process.stdin.setEncoding('utf8');
for await (const chunk of process.stdin) prompt += chunk;
const env = Object.keys(process.env).filter(k => /^(CLAUDE|AI_AGENT$|ANTHROPIC_|API_TIMEOUT_MS$)/.test(k)).sort();
appendFileSync(join(mine, 'calls.jsonl'), JSON.stringify({ args: process.argv.slice(2), env, prompt }) + '\n');
if (prompt.includes('case:slow')) { await new Promise(r => setTimeout(r, 5000)); writeFileSync(join(mine, 'slow-was-not-stopped'), ''); }
if (prompt.includes('plan.json')) writeFileSync('plan.json', JSON.stringify({ draw: [{ name: 'fox', words: 'a red fox', inFrontOf: 'trees' }], remove: [] }));
else writeFileSync('part.svg', readFileSync('part.svg', 'utf8').replace(/<\/g>\s*<\/svg>/, '<circle cx="600" cy="300" r="20"/></g></svg>'));
process.stdout.write(JSON.stringify({ type: 'result', is_error: false, result: 'OK', total_cost_usd: 0.01 }) + '\n');
`;
put(BIN, { 'fake.mjs': FAKE });
if (WINDOWS) put(BIN, { 'claude.cmd': '@echo off\r\n"' + process.execPath + '" "%~dp0fake.mjs" %*\r\n' });
else { put(BIN, { claude: '#!/bin/sh\nexec "' + process.execPath + '" "$(dirname "$0")/fake.mjs" "$@"\n' }); fs.chmodSync(path.join(BIN, 'claude'), 0o755); }
const calls = () => (there(BIN, 'calls.jsonl') ? read(BIN, 'calls.jsonl').trim().split('\n').map((l) => JSON.parse(l)) : []);

// ------------------------------------------------------------------------------------------------ the studio
// The environment of a studio: the stand-in first in PATH (or only the folder that is given), no browser, and a home of
// its own
const HOME = path.join(TMP, 'home');
fs.mkdirSync(HOME);
function environment(more = {}, onlyPath) {
  const env = { ...process.env };
  for (const k of Object.keys(env)) if (/^(path|browser|ssh_connection)$/i.test(k)) delete env[k];
  env.PATH = onlyPath ?? BIN + path.delimiter + process.env.PATH;
  return { ...env, BROWSER: 'none', HOME, USERPROFILE: HOME, ...more };
}

// a copy of the studio whose page is only the values, one to a line
const STUB = path.join(TMP, 'stub');
for (const f of ['studio.mjs', 'page.mjs', 'blender.mjs', 'blender/render.py', 'prompts/draw.md', 'prompts/plan.md', 'prompts/blender.md', 'example/forest-morning.kavi', 'example/forest-morning.svg']) {
  put(STUB, { [f]: fs.readFileSync(path.join(IMAGE, f)) });
}
put(STUB, { 'template.html': '<!doctype html>\n__KAV__\n__SVG__\n__KAV_NAME__\n__SVG_NAME__\n__STUDIO__\n__DEMO__\n__CODE__\n' });

function start(cwd, args = [], { image = STUB, env, onlyPath } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.join(image, 'studio.mjs'), ...args, '--no-open'], { cwd, env: environment(env, onlyPath), stdio: ['ignore', 'pipe', 'pipe'] });
    running.add(child);
    let out = '', err = '';
    const late = setTimeout(() => reject(new Error('the studio did not start: ' + err)), 20000);
    child.stderr.setEncoding('utf8').on('data', (d) => { err += d; });
    child.stdout.setEncoding('utf8').on('data', (d) => {
      out += d;
      const lines = out.split('\n');
      if (lines.length <= 3) return;
      clearTimeout(late);
      resolve({ child, lines: lines.slice(0, 3), url: /^The image studio: (\S+)$/.exec(lines[0])?.[1], out: () => out, err: () => err });
    });
    child.on('exit', (code) => { running.delete(child); clearTimeout(late); reject(new Error('the studio ended with ' + code + ': ' + err)); });
  });
}
const stop = (s) => new Promise((r) => { if (s.child.exitCode !== null) return r(); s.child.on('exit', r); s.child.kill(); });

// one request; a POST carries the Origin of the page unless the headers say otherwise
function request(url, { method = 'GET', headers = {}, body, signal } = {}) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const req = http.request({ host: u.hostname, port: u.port, path: u.pathname + u.search, method, headers, signal }, (res) => {
      let text = '';
      res.setEncoding('utf8').on('data', (d) => { text += d; });
      res.on('end', () => resolve({ status: res.statusCode, text }));
      res.on('error', reject);
    });
    req.on('error', reject);
    req.setTimeout(30000, () => req.destroy(new Error('no answer')));
    req.end(body);
  });
}
async function post(s, to, body, signal) {
  const r = await request(new URL(to, s.url).href, { method: 'POST', headers: { origin: new URL(s.url).origin, 'content-type': 'application/json' }, body: J(body), signal });
  let got = {};
  try { got = JSON.parse(r.text); } catch (e) {}
  return { status: r.status, ...got };
}
// the values that the page got
async function load(s) {
  const r = await request(s.url);
  const [, kav, svg, kavName, svgName, studio, demo, code] = r.text.split('\n').map((l, i) => (i ? l && JSON.parse(l) : l));
  return { status: r.status, kav, svg, kavName, svgName, studio, demo, code };
}

const KAV = 'image Cat {\n    mood: "late evening"\n    background: {\n        trees: "two old trees"\n    }\n}\n';
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 900">\n  <g id="trees">\n    <rect width="10" height="10"/>\n  </g>\n</svg>\n';
const EMPTY = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 900">\n</svg>\n';

// ------------------------------------------------------------------------------------------------ the checks
section('only the page of the studio is answered');
try {
  const root = folder({ 'cat.kavi': KAV, 'cat.svg': SVG });
  const s = await start(root);
  const u = new URL(s.url), here = '127.0.0.1:' + u.port;
  ok(u.hostname === '127.0.0.1' && /^\/[0-9a-f]{32}\/$/.test(u.pathname), 'it listens on 127.0.0.1 with a random key: ' + u.pathname.length);
  ok((await request(s.url)).status === 200, 'the page at its address');
  const no = async (what, url, o) => { const r = await request(url, o); ok(r.status === 404 && r.text === '', '404 for ' + what + ': ' + r.status); };
  await no('a wrong key', 'http://' + here + '/' + '0'.repeat(32) + '/');
  await no('a wrong Host', s.url, { headers: { host: 'localhost:' + u.port } });
  const save = new URL('save', s.url).href, body = J({ kav: 'x', svg: EMPTY, from: {}, made: {} });
  await no('a POST with no Origin', save, { method: 'POST', body });
  await no('a POST with a foreign Origin', save, { method: 'POST', body, headers: { origin: 'http://example.com' } });
  await no('a POST with the right Origin and a wrong Host', save, { method: 'POST', body, headers: { origin: u.origin, host: 'localhost:' + u.port } });
  await no('a GET of a POST address', save);
  await no('an unknown POST address', new URL('other', s.url).href, { method: 'POST', body, headers: { origin: u.origin } });
  ok(read(root, 'cat.kavi') === KAV && read(root, 'cat.svg') === SVG, 'and none of them wrote anything');
  ok((await post(s, 'alive', {})).status === 200, 'alive answers');
  await stop(s);
} catch (e) { crashed(e); }

section('save writes both files and the record, keeps CRLF and the byte order mark, and keeps what changed outside');
try {
  const CAT = folder({ 'cat.kavi': KAV.replace(/\n/g, '\r\n'), 'cat.svg': '\uFEFF' + SVG });
  const s = await start(CAT);
  const first = await load(s);
  ok(first.status === 200 && first.kavName === 'cat.kavi' && first.svgName === 'cat.svg' && first.kav === KAV && first.svg === SVG, 'the page gets the two files with \\n line ends: ' + J([first.kavName, first.svgName]));
  ok(first.studio.made === null && first.studio.from.kav === sha(KAV) && first.studio.from.svg === sha(SVG) && fs.realpathSync(first.studio.folder) === fs.realpathSync(CAT) && first.demo === null && first.code === null,
    'the drawing is taken as drawn from the text, with the hashes of both files ' + J(first.studio));
  ok(there(CAT, '.kavana/cat.svg.json') && JSON.parse(read(CAT, '.kavana/cat.svg.json')).drawn === KAV, 'and the record of it is written');
  const kav2 = KAV.replace('two', 'four'), svg2 = SVG.replace('width="10"', 'width="20"');
  const made = { text: kav2.trimEnd(), drawn: KAV.trimEnd(), words: { trees: 'two old trees' } };
  const one = await post(s, 'save', { kav: kav2, svg: svg2, from: first.studio.from, made, lang: 'en' });
  ok(one.from && one.from.kav === sha(kav2) && one.from.svg === sha(svg2) && J(one.kept) === '[]', 'save answers the new hashes, and nothing was kept aside ' + J(one));
  ok(read(CAT, 'cat.kavi') === kav2.replace(/\n/g, '\r\n'), 'the description is written with its CRLF line ends');
  ok(read(CAT, 'cat.svg') === '\uFEFF' + svg2, 'the drawing is written with its byte order mark and its \\n line ends');
  ok(read(CAT, '.kavana/cat.before.kavi') === KAV.replace(/\n/g, '\r\n') && read(CAT, '.kavana/cat.before.svg') === '\uFEFF' + SVG, 'both files as they were before are in .kavana');
  const record = JSON.parse(read(CAT, '.kavana/cat.svg.json'));
  ok(record.svg === sha(svg2) && record.text === made.text && record.drawn === made.drawn && J(record.words) === J(made.words), 'the record says what the drawing was made from ' + J(record));
  const outside = KAV.replace('late evening', 'noon');
  put(CAT, { 'cat.kavi': outside });
  const two = await post(s, 'save', { kav: kav2.replace('four', 'five'), svg: svg2, from: one.from, made, lang: 'en' });
  ok(two.from && two.kept?.length === 1 && /^\.kavana\/cat\.\d{8}-\d{6}\.kavi$/.test(two.kept[0]), 'a file that changed outside: the save goes through and says where that version went ' + J(two));
  ok(two.kept?.length === 1 && read(CAT, two.kept[0]) === outside && read(CAT, 'cat.kavi') === kav2.replace('four', 'five'), 'that version is there byte for byte, and the file has the text of the page');
  const bad = await post(s, 'save', { kav: 'x', svg: 'not a drawing', from: {}, lang: 'he' });
  ok(bad.status === 200 && /[א-ת]/.test(bad.why ?? '') && read(CAT, 'cat.svg') === '\uFEFF' + svg2, 'a save without a drawing writes nothing and says why, in Hebrew ' + J(bad.why));
  await stop(s);
} catch (e) { crashed(e); }

section('what the studio wrote itself never counts as changed outside');
try {
  const root = folder({ 'cat.kavi': KAV, 'cat.svg': SVG });
  const s = await start(root);
  const first = await load(s);
  const kav2 = KAV.replace('two', 'four'), kav3 = KAV.replace('two', 'five'), svg2 = SVG.replace('width="10"', 'width="20"');
  const made = { text: KAV.trimEnd(), drawn: KAV.trimEnd() };
  const drawing = path.join(root, 'cat.svg');
  const copies = () => (there(root, '.kavana') ? fs.readdirSync(path.join(root, '.kavana')).filter((n) => /\.\d{8}-\d{6}/.test(n)) : []);
  // every save below comes from a page that knows only the files as they were at first
  const saveOld = (kav, svg) => post(s, 'save', { kav, svg, from: first.studio.from, made, lang: 'en' });
  fs.chmodSync(drawing, 0o444);
  let locked = false;
  try { fs.accessSync(drawing, fs.constants.W_OK); } catch (e) { locked = true; }
  if (locked) {
    const half = await saveOld(kav2, svg2);
    ok(!!half.why && !half.from && read(root, 'cat.kavi') === kav2 && read(root, 'cat.svg') === SVG, 'with a read-only drawing the save says why: the text is written, the drawing is not ' + J(half));
  } else console.log('  (this user may write a read-only file, so a save that fails half way is not tried)');
  fs.chmodSync(drawing, 0o644);
  const again = await saveOld(kav3, svg2);
  ok(again.from && J(again.kept) === '[]' && !copies().length && read(root, 'cat.kavi') === kav3 && read(root, 'cat.svg') === svg2,
    'the next save takes what the failed one wrote as the studio’s own: nothing is said, and nothing is kept aside ' + J([again, copies()]));
  const tab = await saveOld(kav2, SVG);
  const kept = copies().sort().map((n) => read(root, '.kavana/' + n));
  ok(tab.from && J(tab.kept) === '[]' && J(kept) === J([kav3, svg2]), 'a second page that is behind saves over it: nothing is said, and both files are kept in .kavana ' + J([tab, copies()]));
  await stop(s);
  put(root, { 'cat.svg': svg2 });   // another drawing for the next run to find
  const s2 = await start(root);
  const next = await load(s2);
  const later = await post(s2, 'save', { kav: kav3, svg: SVG, from: next.studio.from, made, lang: 'en' });
  ok(later.from && read(root, 'cat.svg') === SVG && read(root, '.kavana/cat.before.svg') === svg2,
    'the next run writes over the .before copy, also of a drawing that was once read-only ' + J(later));
  await stop(s2);
} catch (e) { crashed(e); }

section('.before is the file as it was before the run wrote over it, not what the run wrote');
for (const [what, atStart, outside] of [['is cut off', SVG.slice(0, 80)], ['changes outside while the page is open', SVG, SVG.replace('width="10"', 'width="30"')]]) {
  try {
    const root = folder({ 'cat.kavi': KAV, 'cat.svg': atStart });
    const s = await start(root);
    const first = await load(s);
    if (outside) put(root, { 'cat.svg': outside });
    const made = { text: KAV.trimEnd(), drawn: KAV.trimEnd() };
    // one press of Save writes twice: the words first, then what the agents drew
    const one = await post(s, 'save', { kav: KAV, svg: SVG.replace('width="10"', 'width="20"'), from: first.studio.from, made, lang: 'en' });
    const two = await post(s, 'save', { kav: KAV, svg: SVG.replace('width="10"', 'width="40"'), from: one.from, made, lang: 'en' });
    ok(two.from && read(root, '.kavana/cat.before.svg') === (outside ?? atStart), 'a drawing that ' + what + ': after two saves .before holds the old one ' + J([one.kept, two.kept]));
    await stop(s);
  } catch (e) { crashed(e); }
}

section('a damaged drawing is kept before it is written over');
try {
  const root = folder({ 'cat.kavi': KAV, 'cat.svg': SVG });
  const s = await start(root);
  const first = await load(s);
  const made = { text: KAV.trimEnd(), drawn: KAV.trimEnd() };
  // one save first, so that the version from before this run is kept already
  await post(s, 'save', { kav: KAV, svg: SVG.replace('width="10"', 'width="20"'), from: first.studio.from, made, lang: 'en' });
  for (const [what, damaged] of [['cut off', SVG.slice(0, 80)], ['broken in the middle', SVG.replace('<rect', '<rect <')]]) {
    put(root, { 'cat.svg': damaged });
    const now = await load(s);   // a reload: the page knows the damaged file, so to it nothing changed outside
    const saved = await post(s, 'save', { kav: KAV, svg: SVG, from: now.studio.from, made, lang: 'en' });
    const kept = fs.readdirSync(path.join(root, '.kavana')).filter((n) => /\.\d{8}-\d{6}.*\.svg$/.test(n)).some((n) => read(root, '.kavana/' + n) === damaged);
    ok(saved.from && J(saved.kept) === '[]' && read(root, 'cat.svg') === SVG && kept, 'a drawing ' + what + ', then reloaded and saved over: the damaged file is in .kavana ' + J(saved));
  }
  await stop(s);
} catch (e) { crashed(e); }

section('a reload reads the files again, and says what the drawing was made from');
try {
  const root = folder({ 'cat.kavi': KAV, 'cat.svg': SVG });
  const s = await start(root);
  const first = await load(s);
  const kav2 = KAV.replace('two', 'four');
  const made = { text: kav2.trimEnd(), drawn: KAV.trimEnd(), words: { trees: 'two old trees' } };
  await post(s, 'save', { kav: kav2, svg: SVG, from: first.studio.from, made, lang: 'en' });
  let now = await load(s);
  ok(now.kav === kav2 && now.studio.from.kav === sha(kav2) && now.studio.made?.drawn === made.drawn && J(now.studio.made?.words) === J(made.words), 'a change that is not drawn yet still shows as not drawn ' + J(now.studio.made));
  await post(s, 'save', { kav: kav2, svg: SVG, from: now.studio.from, made: { text: kav2.trimEnd(), drawn: kav2.trimEnd(), words: { trees: 'four old trees' } }, lang: 'en' });
  ok((await load(s)).studio.made === null, 'when the drawing shows the text, made is null');
  put(root, { 'cat.kavi': KAV.replace('late evening', 'noon') });
  now = await load(s);
  ok(now.kav.includes('noon') && now.studio.made?.drawn === kav2.trimEnd(), 'a text that was changed by another program is read, and the drawing still shows the older one');
  put(root, { 'cat.svg': SVG.replace('width="10"', 'width="30"') });
  now = await load(s);
  ok(now.svg.includes('width="30"') && now.studio.made === null, 'a drawing that was changed by another program is taken as drawn from the text of now');
  await stop(s);
} catch (e) { crashed(e); }

section('the example and new pictures: nothing is written before a save');
try {
  const root = folder();
  const s = await start(root);
  const page = await load(s);
  const example = fs.readFileSync(path.join(IMAGE, 'example/forest-morning.kavi'), 'utf8').replace(/\r\n/g, '\n');
  ok(page.kavName === 'forest-morning.kavi' && page.kav === example && page.svg.includes('<g id="trees">') && page.studio.made === null && page.studio.from.kav === '' && page.studio.from.svg === '',
    'in an empty folder: the example, under its own name ' + J([page.kavName, page.studio.from]));
  ok(/the example/.test(s.lines[1]), 'and the printed line says so: ' + s.lines[1]);
  ok(Object.keys(files(root)).length === 0, 'nothing is written: ' + J(Object.keys(files(root))));
  const saved = await post(s, 'save', { kav: page.kav, svg: page.svg, from: page.studio.from, made: { text: page.kav, drawn: page.kav }, lang: 'en' });
  ok(saved.from && J(saved.kept) === '[]' && read(root, 'forest-morning.kavi') === page.kav && read(root, 'forest-morning.svg') === page.svg, 'a save writes both files');
  await stop(s);
} catch (e) { crashed(e); }
try {
  const root = folder({ 'Cat.kavi': KAV });
  const s = await start(root);
  const page = await load(s);
  ok(page.kavName === 'Cat.kavi' && page.svgName === 'Cat.svg' && page.svg === EMPTY && page.studio.from.svg === '' && page.studio.made?.text === '' && page.studio.made?.drawn === '',
    'a description with no drawing opens with an empty picture, and all of it is still to be drawn ' + J(page.studio));
  ok(J(Object.keys(files(root))) === J(['Cat.kavi']), 'and nothing is written');
  await stop(s);
} catch (e) { crashed(e); }
try {
  const root = folder({ 'other.kavi': KAV });
  const s = await start(root, ['my-dog', '--lang', 'he', '--bogus']);
  const page = await load(s);
  ok(s.url.endsWith('/?lang=he') && /--bogus/.test(s.err()), 'the link carries the language, and an unknown option is named and left out: ' + J(s.err().trim()));
  ok(page.kavName === 'my-dog.kavi' && page.kav.startsWith('image MyDog {\n') && page.svg === EMPTY && page.studio.made?.drawn === page.kav && /other\.kavi/.test(s.lines[1]),
    'a new name is a new picture, and the printed line names the other one: ' + J([page.kav, s.lines[1]]));
  ok(J(Object.keys(files(root))) === J(['other.kavi']), 'and nothing is written');
  await stop(s);
} catch (e) { crashed(e); }
try {
  const root = folder({ 'cat.kavi': KAV, 'cat.svg': '' });
  const s = await start(root, ['cat.svg']);
  const page = await load(s);
  ok(page.kavName === 'cat.kavi' && page.svg === EMPTY && page.studio.made?.drawn === '' && page.studio.from.svg === sha(''), 'an empty drawing file is no drawing yet, and the .svg name opens its description ' + J(page.studio));
  await stop(s);
} catch (e) { crashed(e); }
try {
  const s = await start(STUB);
  ok(s.lines[1].includes(path.join(HOME, 'kavana-images', 'forest-morning.kavi')) && !fs.existsSync(path.join(HOME, 'kavana-images')), 'started in its own folder, as by a double click, the pictures go to kavana-images in the home folder: ' + s.lines[1]);
  await stop(s);
} catch (e) { crashed(e); }

section('the agents');
try {
  const root = folder({ 'cat.kavi': KAV, 'cat.svg': SVG });
  // a session of Claude Code around the studio, and settings of the person
  const env = { CLAUDECODE: '1', CLAUDE_CODE_SESSION_ID: 'test', CLAUDE_CODE_EFFORT_LEVEL: 'max', AI_AGENT: 'test', ANTHROPIC_BASE_URL: 'http://127.0.0.1:9',
    CLAUDE_CONFIG_DIR: HOME, CLAUDE_CODE_USE_BEDROCK: '1', CLAUDE_CODE_OAUTH_TOKEN: 'test' };
  const s = await start(root, [], { env });
  const part = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 900">\n  <g id="trees">\n  </g>\n</svg>\n';
  const drawing = { name: 'trees', part, picture: SVG, before: 'two old trees', after: 'four old trees', also: '', text: KAV, parts: 'trees: x 0-1, y 0-1', look: '', lang: 'en' };
  const d = await post(s, 'draw', drawing);
  ok(typeof d.svg === 'string' && d.svg.includes('<circle'), 'a draw comes back with the drawing of the agent ' + J(d));
  const call = calls().at(-1);
  ok(call && !/\{\{\w+\}\}/.test(call.prompt) && call.prompt.includes('four old trees') && /in English/.test(call.prompt), 'its prompt is filled, and asks for English');
  ok(call && call.args[0] === '-p' && call.args.includes('--safe-mode') && call.args.includes('Read,Edit,Write'), 'with the flags of an agent ' + J(call?.args));
  const has = (k) => call.env.includes(k);
  ok(call && !has('CLAUDECODE') && !has('CLAUDE_CODE_SESSION_ID') && !has('AI_AGENT') && !has('CLAUDE_CODE_EFFORT_LEVEL'), 'the variables of the session around it are cut ' + J(call?.env));
  ok(call && has('ANTHROPIC_BASE_URL') && has('CLAUDE_CONFIG_DIR') && has('CLAUDE_CODE_USE_BEDROCK') && has('CLAUDE_CODE_OAUTH_TOKEN') && has('CLAUDE_CODE_FILE_READ_MAX_OUTPUT_TOKENS'), 'and the settings of the person stay');
  const p = await post(s, 'plan', { before: '', after: KAV, parts: '', changed: '', look: '', size: '0 0 1200 900', lang: 'he' });
  ok(p.draw?.[0]?.name === 'fox' && J(p.remove) === '[]', 'a plan comes back with what to draw ' + J(p));
  const planned = calls().at(-1);
  ok(planned && !/\{\{\w+\}\}/.test(planned.prompt) && planned.prompt.includes('(none yet)') && planned.prompt.includes('1200 by 900') && /in Hebrew/.test(planned.prompt), 'its prompt says that there are no parts, the size and Hebrew');
  const leave = new AbortController(), had = calls().length;
  const slow = post(s, 'draw', { ...drawing, after: 'case:slow' }, leave.signal).catch(() => null);
  for (let i = 0; i < 100 && calls().length === had; i++) await sleep(100);
  leave.abort();
  await slow;
  await sleep(6500);
  ok(calls().length > had && !there(BIN, 'slow-was-not-stopped') && /draw trees: .*stopped/.test(s.out()), 'an agent whose page left is stopped, with what it started');
  await stop(s);
} catch (e) { crashed(e); }
try {
  const root = folder({ 'cat.kavi': KAV, 'cat.svg': SVG });
  const s = await start(root, [], { onlyPath: folder() });
  const body = { name: 'trees', part: SVG, picture: SVG, after: 'x', lang: 'en' };
  const en = await post(s, 'draw', body), he = await post(s, 'draw', { ...body, lang: 'he' });
  ok(/claude was not found/.test(en.why ?? '') && /claude לא נמצאה/.test(he.why ?? ''), 'with no claude in PATH: a clear sentence in both languages ' + J([en.why, he.why]));
  ok((await load(s)).status === 200, 'and the studio goes on');
  await stop(s);
} catch (e) { crashed(e); }

section('--detach starts the studio and ends; the printed line stops it');
try {
  const root = folder({ 'cat.kavi': KAV, 'cat.svg': SVG });
  const run = await new Promise((resolve) => {
    const child = spawn(process.execPath, [path.join(IMAGE, 'studio.mjs'), '--detach', '--no-open'], { cwd: root, env: environment(), stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '', err = '';
    child.stdout.setEncoding('utf8').on('data', (d) => { out += d; });
    child.stderr.setEncoding('utf8').on('data', (d) => { err += d; });
    const late = setTimeout(() => { child.kill(); resolve({ code: 'still running after 20 s', out, err }); }, 20000);
    child.on('close', (code) => { clearTimeout(late); resolve({ code, out, err }); });
  });
  const lines = run.out.trimEnd().split('\n');
  ok(run.code === 0 && lines.length === 3 && /^The image studio: http:\/\/127\.0\.0\.1:\d+\/[0-9a-f]{32}\/$/.test(lines[0]), 'it ends at once with its three lines ' + J([run.code, lines, run.err]));
  const url = lines[0]?.split(' ').pop(), m = /(?:taskkill \/PID (\d+) \/T \/F|kill (\d+))$/.exec(lines[2] ?? '');
  ok(!!m && /after 60 minutes/.test(lines[2]), 'the third line says how it stops, by itself after 60 minutes: ' + lines[2]);
  let page = null;
  try { page = await request(url); } catch (e) {}
  ok(page?.status === 200 && page.text.includes('two old trees') && !/__(KAV|SVG|KAV_NAME|SVG_NAME|STUDIO|DEMO|CODE)__/.test(page.text), 'the link answers with the page of the plugin, filled ' + J(page?.status));
  if (m) {
    const pid = Number(m[1] ?? m[2]);
    if (m[1]) spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' });
    else { try { process.kill(pid); } catch (e) {} }
  }
  let gone = false;
  for (let i = 0; i < 50 && !gone; i++) { try { await request(url); await sleep(100); } catch (e) { gone = true; } }
  ok(gone, 'and after that line it does not answer');
} catch (e) { crashed(e); }

section('the pages on the web are their builds');
try {
  const out = folder();
  const build = (name, which) => spawnSync(process.execPath, [path.join(dir, 'build-image.mjs'), path.join(out, name), ...which], { encoding: 'utf8' });
  for (const [page, which] of [['image-studio.html', []], ['image-studio-blender.html', ['cat']]]) {
    const a = build('a.html', which), b = build('b.html', which);
    ok(a.status === 0 && b.status === 0 && read(out, 'a.html') === read(out, 'b.html'), 'build-image writes the same bytes of ' + page + ' each time ' + J([a.stderr, b.stderr]));
    const web = there(DOCS, page) ? read(DOCS, page) : null, how = ['node build-image.mjs ../../docs/' + page, ...which].join(' ');
    ok(web === read(out, 'a.html'), web === null ? 'docs/' + page + ' is not there: ' + how : 'docs/' + page + ' is that build (if not: ' + how + ')');
    ok(!/__(KAV|SVG|KAV_NAME|SVG_NAME|STUDIO|DEMO|CODE)__/.test(read(out, 'a.html')), 'and no value of it is missing');
  }
  ok(read(IMAGE, 'example/cat.blender/render.py') === read(IMAGE, 'blender/render.py'), 'the example of the cat has the render.py of the studio');
} catch (e) { crashed(e); }

section('the folder of the studio holds nothing private');
try {
  // written apart, so that this file holds none of them
  const NEVER = ['ari|el', 'scratch|pad', 'kavana-|image', 'bri|ef', 'user-|messages'].map((w) => w.replace('|', ''));
  const user = os.userInfo().username.toLowerCase();
  if (user.length > 3) NEVER.push(user);
  // the folder for pictures in the home folder is public, though a private name is the start of it
  const open = 'kavana-|images'.replace('|', '');
  // a path of one computer. The name of a variable, such as the one of the folder for app data, is not one
  const PATHS = ['c:[\\\\/]+us|ers', 'app|data[\\\\/]'].map((w) => new RegExp(w.replace('|', '')));
  // the pictures inside a drawing are read apart: their base64 can spell a short word by chance, and a picture can hold a path
  const PICTURE = /base64,[a-z0-9+/]{64,}={0,2}/gi;
  const found = [];
  const all = Object.entries(files(IMAGE));
  for (const [name, text] of all) {
    const written = (name + '\n' + text.replace(PICTURE, 'base64,')).toLowerCase().replaceAll(open, '');
    const inside = (text.match(PICTURE) ?? []).map((m) => Buffer.from(m.slice(7), 'base64').toString('latin1'));
    const low = [written, ...inside].join('\n').toLowerCase();
    for (const w of NEVER) if (low.includes(w)) found.push(name + ': ' + w);
    if (PATHS.some((p) => p.test(low))) found.push(name + ': a path of one computer');
    if (/[\w.+-]+@[\w-]+(\.[\w-]+)+/.test(written)) found.push(name + ': an address of mail');
    if (/(^|\/)(\.kavana\/|dal\.cs$)|\.png$/i.test(name)) found.push(name + ': should not be there');
  }
  ok(all.length >= 8 && !found.length, 'no private word, address or left-over file in ' + all.length + ' entries' + (found.length ? ' (found: ' + found.join('; ') + ')' : ''));
} catch (e) { crashed(e); }

console.log('\n' + passes + ' ok, ' + failures + ' failed');
console.log(failures ? failures + ' FAILURE(S)' : 'ALL PASSED');
process.exit(failures ? 1 : 0);
