#!/usr/bin/env node
// The image studio: a picture described in words in a .kavi file, next to its drawing, an .svg, in a page on this
// machine. Save writes the two files, and agents draw again the parts whose words changed.
//   node studio.mjs [picture.kavi] [picture.svg] [--lang he|en] [--no-open] [--detach] [--minutes N]
// It listens on 127.0.0.1, on a free port. The address holds a random key: the page is there, and eight POSTs under it,
// save, draw, plan, note, alive, and for @blender scene, step and blender. Everything else is 404. A draw or a plan is
// one agent, `claude -p`, in a folder of its own under the temp folder. A scene is drawn by blender.mjs: its agents
// write code, and Blender renders it. All of them are stopped when their page leaves, and when the studio stops. No packages.
import { spawn, spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { homedir, tmpdir, userInfo } from 'node:os';
import { basename, dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { page } from './page.mjs';
// @blender: a picture that Blender draws from code. blender.mjs brings its own render.py and prompt
import { codeFolder, draw as drawPicture, readCode, saveCode, step, useBlender } from './blender.mjs';

process.stdout.on('error', () => {});   // a window that was closed, or a parent that ended, is no reason to fail
process.stderr.on('error', () => {});
const here = p => fileURLToPath(new URL(p, import.meta.url));
const str = v => (typeof v === 'string' ? v : '');
const isFile = f => { try { return statSync(f).isFile(); } catch { return false; } };
const isFolder = f => { try { return statSync(f).isDirectory(); } catch { return false; } };
function fail(msg) { console.error('studio: ' + msg); process.exit(1); }

// ---- the arguments -------------------------------------------------------------------------------------------
// What is not understood is named and left out: it never stops the studio
const opts = { lang: '', open: true, detach: false, minutes: 0 };
const given = [];
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i], [, flag, inline] = /^(--[\w-]+)(?:=(.*))?$/.exec(a) ?? [];
  const value = () => inline ?? (process.argv[i + 1]?.startsWith('--') ? '' : process.argv[++i] ?? '');
  if (a === '--no-open') opts.open = false;
  else if (a === '--detach') opts.detach = true;
  else if (flag === '--lang') {
    const lang = value();
    if (/^(he|en)$/i.test(lang)) opts.lang = lang.toLowerCase();
    else console.error(`studio: --lang is he or en, so "${lang}" is left out`);
  } else if (flag === '--minutes') {
    const n = Number(value());
    if (n > 0) opts.minutes = n;
    else console.error('studio: --minutes takes a number above 0, so it is left out');
  } else if (a.startsWith('-')) console.error('studio: unknown option, left out: ' + a);
  else given.push(a);
}
const minutes = opts.minutes || (opts.detach ? 60 : 0);   // 0: until the window is closed

// ---- the picture: two files with one name --------------------------------------------------------------------
const fold = p => (process.platform === 'win32' ? p.toLowerCase() : p);
const real = p => { try { return realpathSync.native(p); } catch { return resolve(p); } };
// The current folder is the studio's own when it was opened by a double click: the pictures then go to the home folder
const inOwnFolder = (fold(real(process.cwd())) + sep).startsWith(fold(real(here('./'))).replace(/[\\/]*$/, '') + sep);
let folder = inOwnFolder ? join(homedir(), 'kavana-images') : process.cwd();
const EXAMPLE = 'forest-morning';

const kaviFiles = dir => { try { return readdirSync(dir).filter(n => /\.kavi$/i.test(n) && isFile(join(dir, n))); } catch { return []; } };
const changedAt = file => { try { return statSync(file).mtimeMs; } catch { return 0; } };

let kavFile, svgFile, sample = null;   // sample: the shipped example, shown until a save writes it here
let names = given;
if (names.length === 1 && isFolder(resolve(folder, names[0]))) { folder = resolve(folder, names[0]); names = []; }
if (names.length > 2) console.error('studio: it takes a picture and its drawing, so these are left out: ' + names.slice(2).join(' '));
if (names.length) {
  // `cat` means cat.kavi and cat.svg. A .kav that is there opens too, and a .kav that is not there is a new .kavi
  const stem = p => p.replace(/\.(kavi|kav|svg)$/i, '');
  const kavOf = p => resolve(folder, /\.kavi$/i.test(p) || (/\.kav$/i.test(p) && isFile(resolve(folder, p))) ? p : stem(p) + '.kavi');
  const svgOf = p => resolve(folder, /\.svg$/i.test(p) ? p : stem(p) + '.svg');
  let [a, b] = names;
  if (b !== undefined && /\.svg$/i.test(a) && !/\.svg$/i.test(b)) [a, b] = [b, a];
  kavFile = kavOf(a);
  svgFile = svgOf(b ?? a);
} else {
  const newest = kaviFiles(folder).sort((a, b) => changedAt(join(folder, b)) - changedAt(join(folder, a)))[0];
  kavFile = join(folder, newest ?? EXAMPLE + '.kavi');
  svgFile = kavFile.replace(/\.kavi$/i, '.svg');
  if (!newest) {
    const kav = readText(here('./example/' + EXAMPLE + '.kavi')), svg = readText(here('./example/' + EXAMPLE + '.svg'));
    if (kav && svg) sample = { kav: kav.text, svg: svg.text };
  }
}

// ---- the two files and what the drawing was made from --------------------------------------------------------
const hash = t => createHash('sha256').update(t).digest('hex');
// the text of a file without its byte order mark and with \n line ends, and how it was; null when it is not there
function readText(file) {
  let raw;
  try { raw = readFileSync(file, 'utf8'); }
  catch (e) { if (e.code === 'ENOENT' || e.code === 'ENOTDIR') return null; throw e; }
  return { text: raw.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n'), bom: raw.startsWith('\uFEFF'), crlf: raw.includes('\r\n') };
}

const EMPTY = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 900">\n</svg>\n';
// a drawing with nothing in it is no drawing yet
const isBlank = t => !/<(?![\/?!])(?!(?:title|desc|metadata)\b)/.test(t.replace(/<!--[\s\S]*?-->/g, '').replace(/<(?:[\w-]+:)?svg\b[^>]*>/, ''));
// a drawing that was cut off: something is drawn, and no </svg> closes it (comments may follow)
const isCutOff = t => !isBlank(t) && !/<\/(?:[\w-]+:)?svg\s*>$/.test(t.replace(/<!--[\s\S]*?-->/g, '').trimEnd());
// the empty picture, in the size of the file that holds nothing yet
function emptyLike(text) {
  const box = /<svg\b[^>]*?\sviewBox\s*=\s*"([^"<>]*)"/.exec(text)?.[1];
  return box ? EMPTY.replace('0 0 1200 900', () => box) : EMPTY;
}
// a new picture: the forms of an image, named after the file
function skeleton() {
  const word = basename(kavFile).replace(/\.(kavi|kav)$/i, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean)
    .map(w => w[0].toUpperCase() + w.slice(1)).join('');
  const name = /^\p{L}/u.test(word) ? word : 'Picture' + word;
  return `image ${name} {\n    mood: ""\n    background: {\n    }\n    characters: {\n    }\n}\n`;
}

// the files of the studio itself are in .kavana, next to the picture
const side = name => join(dirname(kavFile), '.kavana', name), record = () => side(basename(svgFile) + '.json');
function remember(r) { try { mkdirSync(dirname(record()), { recursive: true }); writeFileSync(record(), JSON.stringify(r) + '\n'); } catch {} }
// what the person said that a word above `image` means, kept with the record whatever the drawing is
function answersOf() {
  try { const a = JSON.parse(readFileSync(record(), 'utf8')).answers; return a && typeof a === 'object' ? a : undefined; }
  catch { return undefined; }
}

// What the drawing was made from. The record says it for the drawing that it was written for. A drawing seen for the
// first time is taken as drawn from the text of now, so that a change made later, anywhere, shows as not drawn yet
const clean = t => t.replace(/\n$/, '');
function madeFrom(text, svgHash) {
  try {
    const r = JSON.parse(readFileSync(record(), 'utf8'));
    if (r.svg === svgHash && typeof r.text === 'string' && typeof r.drawn === 'string') {
      if (clean(r.text) === clean(text) && clean(r.drawn) === clean(text)) return null;
      return { text: r.text, drawn: r.drawn, ...(r.words && typeof r.words === 'object' ? { words: r.words } : {}) };
    }
  } catch {}
  remember({ svg: svgHash, text, drawn: text, answers: answersOf() });
  return null;
}

// at every GET, so a reload shows the files as they are
function current() {
  const kav = readText(kavFile), svg = readText(svgFile);
  if (!kav && !svg && sample) return { ...sample, from: { kav: '', svg: '' }, made: null };
  const text = kav ? kav.text : skeleton();
  const from = { kav: kav ? hash(kav.text) : '', svg: svg ? hash(svg.text) : '' };
  if (svg && !isBlank(svg.text)) return { kav: text, svg: svg.text, from, made: kav ? madeFrom(text, from.svg) : null };
  // no drawing yet: everything that is written is still to be drawn
  const none = kav ? '' : text;
  return { kav: text, svg: emptyLike(svg?.text ?? ''), from, made: { text: none, drawn: none } };
}

const two = n => String(n).padStart(2, '0');
const stamp = (d = new Date()) => `${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}`;
const keptOnce = new Set();   // the files this run has written: what they held before is in .before, if they were there
// a copy of a file of the picture: .kavana/cat.before.svg, .kavana/cat.20261230-231500.kavi
function aside(file, tag) {
  const ext = extname(file), name = basename(file, ext);
  let to = side(`${name}.${tag}${ext}`);
  if (tag !== 'before') for (let k = 2; existsSync(to); k++) to = side(`${name}.${tag}-${k}${ext}`);
  mkdirSync(dirname(to), { recursive: true });
  copyFileSync(file, to);
  chmodSync(to, 0o644);   // the copy of a read-only file is read-only too, and the next run could not write over it
  return '.kavana/' + basename(to);
}

// what the studio itself last wrote in each file, and whether a page heard of it: a save that fails half way tells none
const wrote = new Map();

// Both files are written at once, with the line ends and the mark that they had. A file that changed outside the studio
// is kept aside and written all the same: nothing is lost, and the person is never stopped
function save(b, say) {
  if (typeof b.kav !== 'string' || typeof b.svg !== 'string' || !/<(?:[\w-]+:)?svg[\s>/]/.test(b.svg)) return { why: say.noPicture };
  const lf = t => t.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');   // as readText reads it back
  const kav = lf(b.kav), svg = lf(b.svg), from = b.from ?? {}, kept = [];
  const both = [[kavFile, kav, from.kav], [svgFile, svg, from.svg]];
  try {
    for (const [file, text, known] of both) {
      const was = readText(file);
      if (was?.text === text) continue;
      const now = was && hash(was.text), own = wrote.get(file);
      // .before is the file as it was before this run first wrote over it, whatever else is kept of it
      if (was && !keptOnce.has(file)) aside(file, 'before');
      keptOnce.add(file);
      if (was && now !== known) {   // not what this page knows
        if (now !== own?.hash) kept.push(aside(file, stamp()));   // changed outside the studio: kept, and said
        else if (own.heard) aside(file, stamp());   // another tab saved it: kept quietly. Never heard of: a failed save
      } else if (was && file === svgFile && (isCutOff(was.text) || (own && own.hash !== now))) {
        aside(file, stamp());   // cut off, or not as the studio left it: the page may not have read all of it
      }
      // a render takes minutes to make: one that gives way to a drawing without it is kept
      if (file === svgFile && was?.text.includes('data-shape=""') && !text.includes('data-shape=""')) aside(file, 'render');
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, (was?.bom ? '\uFEFF' : '') + (was?.crlf ? text.replace(/\n/g, '\r\n') : text));
      wrote.set(file, { hash: hash(text), heard: false });
    }
  } catch (e) { return { why: say.notWritten + e.message }; }
  for (const [file, text] of both) wrote.set(file, { hash: hash(text), heard: true });
  const made = b.made ?? {};
  remember({ svg: hash(svg), text: str(made.text), drawn: str(made.drawn),
    ...(made.words && typeof made.words === 'object' ? { words: made.words } : {}),
    answers: b.answers && typeof b.answers === 'object' ? b.answers : answersOf() });
  const answer = { from: { kav: hash(kav), svg: hash(svg) }, kept };
  // the code of a Blender picture goes to its folder. When that fails, the two files stay written, and it is said
  try { kept.push(...saveCode(b.code, { kavFile, svgFile }).kept); }
  catch (e) { answer.why = say.codeNotWritten + e.message; }
  return answer;
}

// ---- the two languages of the page: what the studio says when something fails --------------------------------
const SAY = {
  he: {
    language: 'in Hebrew',
    badJson: 'הבקשה לא הייתה JSON תקין',
    noName: 'חסר שם לחלק',
    noPicture: 'הדף לא שלח ציור תקין, ולכן לא נכתב כלום.',
    notWritten: 'הכתיבה נכשלה: ',
    codeNotWritten: 'כתיבת תיקיית הקוד נכשלה: ',
    cannotRead: 'הסטודיו לא מצליח לקרוא את הקובץ. סוגרים את התוכנה שמחזיקה בו, ומרעננים את הדף.',
    error: 'הסטודיו נתקל בשגיאה: ',
    unreadable: 'הסטודיו לא הצליח לקרוא את התשובה: ',
    late: 'הסוכן לא סיים תוך 15 דקות',
    notStarted: 'הסוכן לא הופעל: ',
    noClaude: 'הפקודה claude לא נמצאה: צריך להתקין את Claude Code, ולוודא שהיא ב-PATH',
    tooOld: 'ה-Claude Code שמותקן כאן ישן מדי: צריך לעדכן אותו, בפקודה claude update',
    noAnswer: 'הסוכן לא ענה',
    failed: 'הסוכן נכשל, קוד היציאה ',
    noPlan: 'הסוכן לא כתב תוכנית שאפשר לקרוא',
  },
  en: {
    language: 'in English',
    badJson: 'The request was not valid JSON.',
    noName: 'The part has no name.',
    noPicture: 'The page sent no proper drawing, so nothing was written.',
    notWritten: 'Writing failed: ',
    codeNotWritten: 'Writing the code folder failed: ',
    cannotRead: 'The studio cannot read the file. Close the program that holds it, and reload this page.',
    error: 'The studio ran into an error: ',
    unreadable: 'The studio could not read the answer: ',
    late: 'The agent did not finish within 15 minutes.',
    notStarted: 'The agent did not start: ',
    noClaude: 'The command claude was not found: install Claude Code, and make sure that claude is in PATH.',
    tooOld: 'The Claude Code here is too old: update it, with claude update',
    noAnswer: 'The agent did not answer.',
    failed: 'The agent failed, exit code ',
    noPlan: 'The agent wrote no plan that can be read.',
  },
};
const sayFor = lang => SAY[lang === 'he' || lang === 'en' ? lang : opts.lang || 'en'];

// ---- the prompts ---------------------------------------------------------------------------------------------
const prompts = { draw: readFileSync(here('./prompts/draw.md'), 'utf8'), plan: readFileSync(here('./prompts/plan.md'), 'utf8') };
// {{word}} in a prompt is filled from the values in one pass, so text that comes in is never read for placeholders
const fill = (text, values) => text.replace(/\{\{(\w+)\}\}/g, (all, k) => (Object.hasOwn(values, k) ? values[k] : all));
const NEW_PART = '(a new part: there is no drawing of it yet)';
// the viewBox, said as a size
function sizeOf(box) {
  const [x, y, w, h] = String(box ?? '').trim().split(/[\s,]+/).map(Number);
  return w > 0 && h > 0 ? `${w} by ${h} (viewBox ${[x, y, w, h].join(' ')})` : '1200 by 900';
}

// ---- the agents ----------------------------------------------------------------------------------------------
// The same flags for every agent: Read, Edit and Write only, and nobody to answer a permission prompt, so anything that
// would ask is refused. No flag here skips permissions.
const CLAUDE = 'claude -p --model sonnet --effort high --safe-mode --setting-sources project --tools "Read,Edit,Write"'
  + ' --permission-mode acceptEdits --permission-prompts none --no-session-persistence --output-format json';
const agents = new Map();   // the process of each agent or Blender that works -> the folder that goes with it, or null

// Inside a Claude Code session, what the session hands down is not for these agents, so it is cut. The person's own
// configuration stays: ANTHROPIC_*, the folder of Claude Code, Bedrock, Vertex and the like, and a token of their own.
const THEIRS = /^CLAUDE_(CONFIG_DIR|CODE_(USE_\w+|SKIP_\w+_AUTH|OAUTH_TOKEN|CLIENT_(CERT|KEY(_PASSPHRASE)?)|GIT_BASH_PATH))$/;
function agentEnv() {
  const env = { ...process.env };
  // only these four markers count as a session: a person's CLAUDE_CODE_* settings do not
  const inside = ['CLAUDECODE', 'CLAUDE_CODE_SESSION_ID', 'CLAUDE_CODE_CHILD_SESSION', 'CLAUDE_PID'].some(k => env[k]);
  if (inside) for (const k of Object.keys(env)) if (/^(CLAUDE|AI_AGENT$|API_TIMEOUT_MS$)/.test(k) && !THEIRS.test(k)) delete env[k];
  delete env.CLAUDE_CODE_EFFORT_LEVEL;   // it wins over --effort, so it goes every time
  env.CLAUDE_CODE_FILE_READ_MAX_OUTPUT_TOKENS = '100000';   // the trees are 52 KB and must be read in one go
  return env;
}

// the shell found no claude: elsewhere it ends with 127; cmd.exe says so in the language of Windows, so there it is asked
function noClaude(code, err) {
  if (code === 127 || /is not recognized|command not found|claude: not found/i.test(err)) return true;
  if (process.platform !== 'win32') return false;
  const where = join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'where.exe');
  return spawnSync(where, ['claude'], { cwd: tmpdir(), windowsHide: true, stdio: 'ignore' }).status === 1;
}

// One agent: `claude -p` in a folder, with the prompt on its standard input. It ends with what it said and why it
// failed, if it did. kill() stops it. The folder is the caller's: nothing is made, filled or deleted here. `own` is a
// folder that goes when the studio stops
function agentIn(label, dir, prompt, say, own = false) {
  const started = Date.now();
  const child = spawn(CLAUDE, { shell: true, cwd: dir, env: agentEnv(), windowsHide: true, detached: process.platform !== 'win32' });
  agents.set(child, own ? dir : null);
  let out = '', err = '', stopped = false, late = false, done = false, finish;
  const finished = new Promise(r => { finish = r; });
  const timer = setTimeout(() => { late = true; stopTree(child); }, 15 * 60_000);
  const end = (code, failure) => {
    if (done) return;
    done = true;
    clearTimeout(timer);
    agents.delete(child);
    let r = null;
    try { r = JSON.parse(out); } catch {}
    const said = String(r && typeof r.result === 'string' ? r.result : out).trim();
    let why = '';
    if (late) why = say.late;
    else if (failure) why = say.notStarted + failure.message;
    else if (code !== 0 && !out.trim() && !stopped && noClaude(code, err)) why = say.noClaude;
    else if (code !== 0 && /unknown option/i.test(err)) why = say.tooOld;
    else if (!out.trim()) why = err.trim().slice(0, 300) || say.noAnswer;
    else if (code !== 0 || (r && r.is_error === true)) why = said || err.trim().slice(0, 300) || say.failed + code;
    const cost = Number(r && r.total_cost_usd) || 0;
    const status = stopped ? 'stopped' : why ? 'failed' : '';
    console.log(`${label}: ${Math.round((Date.now() - started) / 1000)} s, $${cost.toFixed(4)}${status ? ', ' + status : ''}`);
    finish({ said, why, stopped });
  };
  child.stdout.setEncoding('utf8').on('data', d => { out += d; });
  child.stderr.setEncoding('utf8').on('data', d => { err += d; });
  child.stdin.on('error', () => {});
  child.stdin.end(prompt);
  child.on('error', failure => end(null, failure));
  child.on('close', code => end(code));
  return {
    finished,
    kill() { if (!done) { stopped = true; stopTree(child); } },
  };
}
// The agent of one drawing or plan, in a folder of its own with its files. It ends also with the .svg and .json files as
// it left them, and the folder goes
function run(label, files, prompt, say) {
  const dir = realpathSync.native(mkdtempSync(join(tmpdir(), 'kavana-studio-')));
  for (const [name, data] of Object.entries(files)) writeFileSync(join(dir, name), data);
  const agent = agentIn(label, dir, prompt, say, true);
  const finished = agent.finished.then(r => { const left = readBack(dir); rmFolder(dir); return { ...r, left }; });
  return { finished, kill: agent.kill };
}

// The agent and whatever it started: on Windows the tree under cmd.exe, elsewhere its own process group
function stopTree(child) {
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
  else { try { process.kill(-child.pid, 'SIGKILL'); } catch { child.kill('SIGKILL'); } }
}
function rmFolder(dir) {
  try { rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch {}
}
// The .svg and .json files of a folder as they are now: name -> text
function readBack(dir) {
  const got = {};
  let names = [];
  try { names = readdirSync(dir); } catch {}
  for (const name of names) {
    if (!/\.(svg|json)$/i.test(name)) continue;
    try { got[name] = readFileSync(join(dir, name), 'utf8'); } catch {}
  }
  return got;
}

// The drawing of one part, from what its agent left: its part.svg when that changed; else another .svg that the agent
// changed or made (picture.svg too, when it changed); else an <svg> or <g> in its answer. Nothing of that is `same`.
function drawn(r, part, picture) {
  if (r.why) return { why: r.why };
  const was = { 'part.svg': part, 'picture.svg': picture };
  let svg = null, said = r.said;
  for (const f of ['part.svg', ...Object.keys(r.left).filter(f => f !== 'part.svg')]) {
    const text = r.left[f];
    if (!/\.svg$/i.test(f) || text === undefined || !text.trim() || text === was[f]) continue;
    svg = text;
    break;
  }
  if (svg === null) {
    const code = /<svg[\s\S]*<\/svg>/.exec(said) || /<g[\s>][\s\S]*<\/g>/.exec(said);
    if (code) { svg = code[0]; said = said.replace(svg, '').replace(/```[\w-]*/g, '').trim(); }
  }
  return svg === null ? { same: true, said } : { svg, said };
}

// The plan: plan.json, else the first { to the last } of the answer. In draw, a plain name is a part with no words of its own.
function planned(r, say) {
  if (r.why) return { why: r.why };
  const isPlan = d => !!d && typeof d === 'object' && (Array.isArray(d.draw) || Array.isArray(d.remove));
  const block = t => {
    const a = t.indexOf('{'), z = t.lastIndexOf('}');
    if (a < 0 || z < a) return null;
    try { const data = JSON.parse(t.slice(a, z + 1)); return isPlan(data) ? { text: t.slice(a, z + 1), data } : null; } catch { return null; }
  };
  let found = block(r.left['plan.json'] ?? ''), said = r.said;
  if (!found) {
    found = block(r.said);
    if (!found) return { why: r.said && r.said !== 'OK' ? r.said : say.noPlan };
    said = r.said.replace(found.text, '').replace(/```[\w-]*/g, '').trim();
  }
  const { data } = found;
  const draw = (Array.isArray(data.draw) ? data.draw : []).flatMap(x =>
    typeof x === 'string' ? [{ name: x, words: '', inFrontOf: '' }]
      : x && typeof x.name === 'string' ? [{ name: x.name, words: str(x.words), inFrontOf: str(x.inFrontOf) }] : []);
  const remove = (Array.isArray(data.remove) ? data.remove : []).flatMap(x =>
    typeof x === 'string' ? [x] : x && typeof x.name === 'string' ? [x.name] : []);
  return { draw, remove, said };
}

// ---- the notes: the list that Kavana keeps of what it had no way for, next to the picture ---------------------
// The same three head lines and the same line form as the list of the tool (cli.js, MISSING_HEAD); a write failure stops nothing.
const MISSING_HEAD = ['What Kavana had no way for in this project, and what was done instead.', 'Nothing sends this file.',
  'You may send it to the makers of Kavana: issues of https://github.com/bresleveloper/Kavana'];
const MASKED = [/AKIA[0-9A-Z]{16,}/g, /\bsk-[A-Za-z0-9_-]{20,}/g, /\bgh[pousr]_[A-Za-z0-9]{30,}/g, /\bxox[abprs]-[A-Za-z0-9-]*/g];
const oneLine = s => MASKED.reduce((x, p) => x.replace(p, '…'), String(s)).replace(/(:\/\/[^\s\/:@"'`]*:)[^\s\/@"'`]+@/g, '$1…@').replace(/\s+/g, ' ').trim();
const today = (d = new Date()) => d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate());
function noteMissing(what, instead) {
  if (!what && !instead) return;
  const file = side('missing.md');
  const had = existsSync(file) ? readFileSync(file, 'utf8') : MISSING_HEAD.join('\n') + '\n';
  const head = '- ' + today() + ' · image-studio · ', did = instead.slice(0, 150);
  const line = (head + what.slice(0, Math.max(0, 300 - head.length - 3 - did.length)) + ' → ' + did).trimEnd();
  const part = line.replace(/^- \S+ · \S+ · /, '');
  if (had.split('\n').some(l => l.replace(/^- \S+ · \S+ · /, '') === part)) return;   // never twice
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, had.replace(/\n*$/, '\n') + line + '\n', 'utf8');
}
function note(b) {
  try { noteMissing(oneLine(str(b.what)), oneLine(str(b.instead))); }
  catch (e) { console.error('studio: the note was not written: ' + e.message); }
  return {};
}

// ---- the server ----------------------------------------------------------------------------------------------
const key = randomBytes(16).toString('hex');
const home = '/' + key + '/';
const POSTS = ['save', 'draw', 'plan', 'note', 'alive', 'scene', 'step', 'blender'];
let port = 0, idle = 0;   // idle: the one-minute ticks since the last request
const SECURITY = {
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'content-security-policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
};
const JSON_HEAD = { ...SECURITY, 'content-type': 'application/json; charset=utf-8' };

function readBody(req) {
  return new Promise((ok, no) => {
    const parts = [];
    let size = 0;
    req.on('data', c => { size += c.length; if (size > 64 * 1024 * 1024) no(new Error('the request is too big')); else parts.push(c); });
    req.on('end', () => ok(Buffer.concat(parts).toString('utf8')));
    req.on('error', no);
  });
}
function reply(res, status, body) {
  const text = JSON.stringify(body);
  res.writeHead(status, { ...JSON_HEAD, 'content-length': Buffer.byteLength(text) });
  res.end(text);
}
function sendHtml(res, status, html) {
  res.writeHead(status, { ...SECURITY, 'content-type': 'text/html; charset=utf-8', 'content-length': Buffer.byteLength(html) });
  res.end(html);
}
function sendPage(res, lang) {
  let now;
  try { now = current(); }
  catch (e) {   // a file that another program holds: say which, and a reload tries again
    const safe = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    return sendHtml(res, 500, `<!doctype html><meta charset="utf-8"><p dir="auto">${safe(sayFor(lang).cannotRead)}</p><p>${safe(e.message)}</p>\n`);
  }
  sendHtml(res, 200, page({ kav: now.kav, svg: now.svg, kavName: basename(kavFile), svgName: basename(svgFile),
    studio: { made: now.made, from: now.from, folder: dirname(kavFile), answers: answersOf() },
    code: readCode(codeFolder(svgFile)) }));
}
// The answer comes when the agent ends. Until then a blank line goes out every 10 seconds, so that the request is not
// dropped as silent. When the page leaves, its agent is stopped.
function answerLater(res, job, answer, say) {
  res.writeHead(200, JSON_HEAD);
  res.write('\n');
  const beat = setInterval(() => { if (!res.writableEnded) res.write('\n'); }, 10_000);
  res.on('close', () => { clearInterval(beat); if (!res.writableFinished) job.kill(); });
  job.finished.then(r => {
    clearInterval(beat);
    let body;
    try { body = answer(r); } catch (e) { body = { why: say.unreadable + e.message }; }
    if (!res.writableEnded) res.end(JSON.stringify(body));
  });
}
// what the person said that a word above `image` means
const aboutLine = b => (str(b.about).trim() ? `\n\nThe person said what the words above the image mean: ${str(b.about).trim()}` : '');
function draw(res, b, say) {
  const name = str(b.name);
  if (!name) return reply(res, 400, { why: say.noName });
  const part = str(b.part), picture = str(b.picture);
  const files = { 'part.svg': part, 'picture.svg': picture };
  if (str(b.look)) files['picture.jpg'] = Buffer.from(str(b.look), 'base64');
  const prompt = fill(prompts.draw, { name, before: str(b.before) || NEW_PART, after: str(b.after), also: str(b.also),
    text: str(b.text), parts: str(b.parts) || '(none yet)', language: say.language });
  answerLater(res, run('draw ' + name, files, prompt + aboutLine(b), say), r => drawn(r, part, picture), say);
}
function plan(res, b, say) {
  const files = {};
  if (str(b.look)) files['picture.jpg'] = Buffer.from(str(b.look), 'base64');
  const prompt = fill(prompts.plan, { before: str(b.before), after: str(b.after), parts: str(b.parts) || '(none yet)',
    changed: str(b.changed) || '(none)', size: sizeOf(b.size), language: say.language });
  answerLater(res, run('plan', files, prompt + aboutLine(b), say), r => planned(r, say), say);
}
// @blender: agents write the code and Blender renders it (blender.mjs). Its processes are the studio's, so they stop with it
function scene(res, b, say) {
  const tools = { kavFile, svgFile, processes: agents, agent: (label, dir, prompt) => agentIn(label, dir, prompt, say) };
  answerLater(res, drawPicture(b, tools), r => r, say);
}

// A foreign Host, a wrong key, a POST without the Origin of this page, and any other address are all the same 404.
async function route(req, res) {
  res.on('error', () => {});
  const address = '127.0.0.1:' + port;
  const [path, query] = req.url.split('?');
  const at = path.startsWith(home) ? path.slice(home.length) : null;
  const post = req.method === 'POST';
  const ours = at !== null && req.headers.host === address && (post
    ? POSTS.includes(at) && req.headers.origin === 'http://' + address
    : req.method === 'GET' && at === '');
  if (!ours) { res.writeHead(404, { 'content-length': 0 }); res.end(); return; }
  idle = 0;
  if (!post) return sendPage(res, new URLSearchParams(query).get('lang'));
  let b;
  try { b = JSON.parse(await readBody(req)); } catch { return reply(res, 400, { why: sayFor().badJson }); }
  if (!b || typeof b !== 'object') b = {};
  const say = sayFor(b.lang);
  if (at === 'alive') return reply(res, 200, {});
  if (at === 'note') return reply(res, 200, note(b));
  if (at === 'save') return reply(res, 200, save(b, say));
  if (at === 'step') return reply(res, 200, step());
  if (at === 'blender') return reply(res, 200, await useBlender(b.path, b.lang));
  if (at === 'draw') return draw(res, b, say);
  if (at === 'scene') return scene(res, b, say);
  return plan(res, b, say);
}

const server = http.createServer((req, res) => {
  route(req, res).catch(e => {
    console.error('studio: ' + (e && e.stack || e));
    if (!res.headersSent) reply(res, 500, { why: sayFor().error + (e && e.message || e) });
    else res.end();
  });
});
server.on('error', e => fail('it cannot listen on this machine: ' + e.message));

// ---- starting and stopping -----------------------------------------------------------------------------------
function openBrowser(url) {
  if (!url || !opts.open || /^none$/i.test(process.env.BROWSER ?? '') || process.env.SSH_CONNECTION) return;
  let command, args, more = {};
  if (process.platform === 'win32') {
    command = process.env.ComSpec || 'cmd.exe';
    args = ['/d', '/s', '/c', `start "" "${url}"`];
    more = { windowsVerbatimArguments: true };
  } else if (process.platform === 'darwin') { command = 'open'; args = [url]; }
  else if (process.env.DISPLAY || process.env.WAYLAND_DISPLAY) { command = 'xdg-open'; args = [url]; }
  else return;
  try { spawn(command, args, { ...more, windowsHide: true, stdio: 'ignore', detached: true }).on('error', () => {}).unref(); } catch {}
}

// three lines, and two more over ssh
function greeting(url) {
  const dir = dirname(kavFile);
  const others = kaviFiles(dir).filter(n => fold(join(dir, n)) !== fold(kavFile));
  const example = sample && !existsSync(kavFile) && !existsSync(svgFile);
  const stop = process.platform === 'win32' ? `taskkill /PID ${process.pid} /T /F` : `kill ${process.pid}`;
  const lines = [
    'The image studio: ' + url,
    'The picture: ' + kavFile + ' + ' + (dirname(svgFile) === dir ? basename(svgFile) : svgFile)
      + (example ? ' (the example, written there when you save)' : '')
      + (others.length ? '; also here: ' + others.slice(0, 8).join(', ') + (others.length > 8 ? ` and ${others.length - 8} more` : '') : ''),
    (minutes ? `It stops by itself after ${minutes} ${minutes === 1 ? 'minute' : 'minutes'} without use. To stop it now: `
      : 'It stops when this window is closed, and the agents that work for it with it. Or: ') + stop,
  ];
  const ssh = process.env.SSH_CONNECTION;   // client address, client port, server address, server port
  if (ssh) {
    let user = '';
    try { user = userInfo().username; } catch { user = process.env.USER || process.env.USERNAME || ''; }
    lines.push('You are on a remote machine. On your own computer run this line, leave it open, and then open the link there:',
      `ssh -N -L ${port}:127.0.0.1:${port} ${user || '<user>'}@${ssh.trim().split(/\s+/)[2] || '<server address>'}`);
  }
  return lines;
}

// every agent and Blender is stopped, and the folders that go with them
function stopAll() {
  for (const [child, dir] of agents) { stopTree(child); if (dir) rmFolder(dir); }
  agents.clear();
}
function quit() { stopAll(); process.exit(0); }

function serve() {
  for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK']) process.on(sig, quit);   // the window closed, Ctrl+C, kill
  process.on('exit', stopAll);
  process.on('uncaughtException', e => console.error('studio: ' + (e && e.stack || e)));   // a bug is logged, and the page keeps its server
  // --minutes: it ends after that long with no request and no agent at work
  if (minutes) setInterval(() => { if (agents.size) idle = 0; else if (++idle > minutes) quit(); }, 60_000);
  server.listen(0, '127.0.0.1', () => {
    port = server.address().port;
    const url = 'http://127.0.0.1:' + port + home + (opts.lang ? '?lang=' + opts.lang : '');
    process.stdout.write(greeting(url).join('\n') + '\n');
    openBrowser(url);
  });
}

// --detach: the studio runs in a process of its own. This one passes on its lines, opens the browser and ends. When the
// studio ends first, or has not written them in 10 seconds, it is stopped and this ends with a failure
function letGo() {
  const want = process.env.SSH_CONNECTION ? 5 : 3;
  const args = [fileURLToPath(import.meta.url), ...(opts.lang ? ['--lang', opts.lang] : []), ...given, '--no-open', '--minutes', String(minutes)];
  const child = spawn(process.execPath, args, { detached: true, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '', err = '', told = false;
  const late = setTimeout(() => child.kill('SIGKILL'), 10_000);
  child.on('error', e => fail('it cannot start the studio: ' + e.message));
  child.on('close', () => { if (!told) fail('the studio did not start. ' + err.trim()); });
  child.stderr.setEncoding('utf8').on('data', d => { err += d; });
  child.stdout.setEncoding('utf8').on('data', d => {
    out += d;
    if (told || out.split('\n').length <= want) return;
    told = true;
    clearTimeout(late);
    process.stdout.write(out);
    openBrowser(/^The image studio: (\S+)/.exec(out)?.[1]);
    child.stdout.destroy();
    child.stderr.destroy();
    child.unref();
  });
}

if (opts.detach) letGo(); else serve();
