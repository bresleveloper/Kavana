// The studio's side of @blender: it finds Blender, has agents write the code of a picture, runs Blender on it with one
// fixed command, and cuts the render into the layers of the page. Opening a picture runs nothing. The server calls:
//   readCode(codeFolder(svgFile))     { dir, files } or null: the page's __CODE__
//   draw(body, tools)                 { finished, kill(), step }: POST scene. finished is the answer to the page
//   step()                            { step }: POST step, of the newest drawing
//   await useBlender(path, lang)      { version } or { why }: POST blender
//   saveCode(code, { kavFile, svgFile })  { kept }: POST save; it throws when a file cannot be written
// tools: { kavFile, svgFile, agent, processes, log?, limits?, renderArgs? }. agent(label, folder, prompt) is one agent in
// that folder: { finished: Promise<{ said, why }>, kill() }. processes is the studio's map of process -> folder.
// renderArgs: { draft, layers }, more arguments of render.py for that run, such as ['--longest', '1600']; the last wins.
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import { basename, delimiter, dirname, extname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = p => fileURLToPath(new URL(p, import.meta.url));
const RENDER = here('./blender/render.py');   // the studio's own copy: the one in a picture's folder is never run
const PROMPT = here('./prompts/blender.md');
const LIMITS = { draft: 3 * 60_000, layers: 30 * 60_000 };
// The longer side of the layers, in pixels: as a picture's own measure, 1200 by 900. Left to itself render.py draws
// them at 1600, which takes far longer and makes a heavy file. A draft keeps render.py's 800, well inside its limit
const LONGEST = 1200;
const TURNS = 6;
const UNC = /^[\\/]{2}/;
const lf = s => String(s).replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
const sha = s => createHash('sha256').update(s).digest('hex');
const isFile = f => { try { return statSync(f).isFile(); } catch { return false; } };
const isLink = f => { try { return lstatSync(f).isSymbolicLink(); } catch { return false; } };
const namesIn = dir => { try { return readdirSync(dir).sort(); } catch { return []; } };
const bytesOf = f => { try { return readFileSync(f); } catch { return null; } };
const rm = p => { try { rmSync(p, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch {} };
const two = n => String(n).padStart(2, '0');
const stamp = (d = new Date()) => `${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}`;

const SAY = {
  he: {
    language: 'in Hebrew',
    fullPath: 'צריך את הנתיב המלא של Blender במחשב הזה, למשל C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe',
    noFile: 'אין קובץ כזה.',
    notBlender: 'הקובץ הזה לא עונה כמו Blender.',
    notStarted: 'Blender לא הופעל: ',
    late: m => `Blender לא סיים תוך ${m} דקות ונעצר.`,
    failed: 'Blender נכשל: ',
    stuck: 'גם אחרי שש פניות לסוכן הקוד לא רץ: ',
    stopped: 'הציור נעצר.',
    error: 'הסטודיו נתקל בשגיאה: ',
  },
  en: {
    language: 'in English',
    fullPath: 'Give the full path of Blender on this computer, such as C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe',
    noFile: 'There is no such file.',
    notBlender: 'That file does not answer like Blender.',
    notStarted: 'Blender did not start: ',
    late: m => `Blender did not finish within ${m} minutes and was stopped.`,
    failed: 'Blender failed: ',
    stuck: 'After six turns of the agent the code still does not run: ',
    stopped: 'The drawing was stopped.',
    error: 'The studio ran into an error: ',
  },
};
const sayFor = lang => SAY[lang === 'he' ? 'he' : 'en'];

// ---- ~/.kavana/image.json (KAVANA_HOME as in the tool): { blender, ours } ------------------------------------
const settingsFile = () => join(process.env.KAVANA_HOME ? resolve(process.env.KAVANA_HOME) : join(os.homedir(), '.kavana'), 'image.json');
function settings() {
  try { const s = JSON.parse(readFileSync(settingsFile(), 'utf8')); return s && typeof s === 'object' ? s : {}; } catch { return {}; }
}
function setting(change) {   // a write that fails stops nothing
  try {
    mkdirSync(dirname(settingsFile()), { recursive: true });
    writeFileSync(settingsFile(), JSON.stringify({ ...settings(), ...change }, null, 1) + '\n');
  } catch (e) { console.error('studio: image.json was not written: ' + e.message); }
}
// ours: the hashes of the code that this studio wrote; other code runs only after the person says yes
const ours = () => [].concat(settings().ours ?? []);
const isOurs = hash => ours().includes(hash);
const addOurs = hash => setting({ ours: [...ours().filter(h => h !== hash), hash].slice(-2000) });

// ---- finding Blender -----------------------------------------------------------------------------------------
// The environment of every Blender: no key, token or login of the person goes in
const PASS = /^(PATH|PATHEXT|SYSTEMROOT|SYSTEMDRIVE|WINDIR|COMSPEC|TEMP|TMP|TMPDIR|HOME|USERPROFILE|APPDATA|LOCALAPPDATA|PROGRAMDATA|PROGRAMFILES.*|NUMBER_OF_PROCESSORS|LANG|LC_.*|DISPLAY|WAYLAND_DISPLAY|XDG_RUNTIME_DIR|LD_LIBRARY_PATH)$/i;
const passed = () => Object.fromEntries(Object.entries(process.env).filter(([k]) => PASS.test(k)));
// a .js or .mjs is the tests' stand-in, run by Node: Windows does not start a .cmd without a shell
const commandFor = (path, args) => (/\.[cm]?js$/i.test(path) ? [process.execPath, [path, ...args]] : [path, args]);

// the output of a short command, never through a shell; null when it cannot run or fails
function outputOf(command, args) {
  return new Promise(done => {
    let child, out = '';
    try { child = spawn(command, args, { env: passed(), windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'], timeout: 30_000 }); }
    catch { return done(null); }
    child.stdout.setEncoding('utf8').on('data', d => { out += d; });
    child.on('error', () => done(null));
    child.on('close', code => done(code === 0 ? out : null));
  });
}

const versions = new Map();   // a file and its time -> its version, so --version runs once
async function versionOf(path) {
  let key;
  try { const s = statSync(path); if (!s.isFile()) return null; key = path + '\n' + s.mtimeMs; } catch { return null; }
  if (versions.has(key)) return versions.get(key);
  const version = /^Blender (\d+(?:\.\d+)+)/m.exec(await outputOf(...commandFor(path, ['--version'])) ?? '')?.[1] ?? null;
  if (version) versions.set(key, version);
  return version;
}

// fixed places, never a search: the variable, the remembered path, PATH, and where Blender is usually installed
function candidates() {
  const env = process.env, windows = process.platform === 'win32', exe = windows ? 'blender.exe' : 'blender';
  const list = [env.KAVANA_BLENDER, settings().blender];
  for (const entry of (env.PATH ?? '').split(delimiter)) {
    const dir = entry.replace(/^"(.*)"$/, '$1');
    if (isAbsolute(dir) && !UNC.test(dir)) list.push(join(dir, exe));
  }
  const each = (dir, pick, file) => namesIn(dir).filter(n => pick.test(n))
    .sort((a, b) => b.localeCompare(a, 'en', { numeric: true })).map(n => join(dir, n, file));   // the newest first
  if (windows) {
    for (const base of [env.ProgramFiles, env.ProgramW6432, env['ProgramFiles(x86)']].filter(Boolean)) {
      list.push(...each(join(base, 'Blender Foundation'), /./, exe), join(base, 'Steam', 'steamapps', 'common', 'Blender', exe));
    }
  } else if (process.platform === 'darwin') list.push(...each('/Applications', /^Blender.*\.app$/i, 'Contents/MacOS/Blender'));
  else list.push(...each('/opt', /^blender/i, exe), '/snap/bin/blender');
  return [...new Set(list.filter(Boolean).map(p => resolve(p)))];
}

export async function findBlender() {
  for (const path of candidates()) {
    const version = await versionOf(path);
    if (version) return { path, version };
  }
  return null;
}

// the path that the person typed in the page: only a full local path to a file named blender, never \\server
export async function useBlender(given, lang) {
  const say = sayFor(lang), path = String(given ?? '').trim().replace(/^"(.*)"$/, '$1');
  const full = process.platform === 'win32' ? /^[a-z]:[\\/]/i.test(path) : path.startsWith('/') && !UNC.test(path);
  if (!full || !/^blender(\.exe|\.m?js)?$/i.test(basename(path))) return { why: say.fullPath };
  const version = await versionOf(path);
  if (!version) return { why: isFile(path) ? say.notBlender : say.noFile };
  setting({ blender: path });
  return { version };
}

// ---- the code of a picture: cat.blender next to cat.svg ------------------------------------------------------
export const codeFolder = svgFile => join(dirname(svgFile), basename(svgFile, extname(svgFile)) + '.blender');
// only scene.py and parts/<name>.py|svg are code; a name has no slash, colon or ".."
const isCode = k => k === 'scene.py' || (/^parts\/[^\\/:*?"<>|\x00-\x1f]+\.(py|svg)$/.test(k) && !k.includes('..')
  && !/^parts\/(con|prn|aux|nul|com\d|lpt\d)\./i.test(k));
const codeOf = files => Object.fromEntries(Object.entries(files ?? {})
  .filter(([k, v]) => isCode(k) && typeof v === 'string').map(([k, v]) => [k, lf(v)]).sort(([a], [b]) => (a < b ? -1 : 1)));
export const codeHash = files => sha(JSON.stringify(Object.keys(files).sort().map(k => [k, lf(files[k])])));

export function readCode(folder) {
  const files = {};
  const parts = isLink(join(folder, 'parts')) ? [] : namesIn(join(folder, 'parts'));
  for (const k of ['scene.py', ...parts.map(n => 'parts/' + n)]) {
    // a link is not followed: it could point at any file of the person
    try { if (isCode(k) && lstatSync(join(folder, k)).isFile()) files[k] = readFileSync(join(folder, k), 'utf8'); } catch {}
  }
  const code = codeOf(files);
  return Object.keys(code).length ? { dir: basename(folder), files: code } : null;
}

// the version that a picture was made with, from the README of its folder; '' when it is not there
function madeWith(folder) {
  try { return /Blender (\d+(?:\.\d+)+)/.exec(readFileSync(join(folder, 'README.md'), 'utf8'))?.[1] ?? ''; } catch { return ''; }
}

// ---- what the code asks for beyond drawing -------------------------------------------------------------------
// A seat belt, not a wall: Python inside Blender cannot be sealed, and the docs say so
const USUAL = /^(bpy|bpy_extras|bmesh|mathutils|math|random|colorsys|itertools|functools|collections|dataclasses|typing|numpy|__future__)(\.|$)/;
const FLAGGED = [
  [/(?<![\w.])(open|exec|eval|compile|__import__)\s*\(/g, m => m[1] + '()'],
  [/\.\s*(save|save_render|load|write_text|write_bytes|read_text|read_bytes|savez|savez_compressed|savetxt|tofile|fromfile|loadtxt|genfromtxt|memmap|as_module)\s*\(/g, m => '.' + m[1] + '()'],
  [/(?<![\w.])(?:bpy\s*\.\s*)?ops\s*\.\s*(wm|export_\w+|import_\w+|script|preferences|text|render|image|file)\b/g, m => 'bpy.ops.' + m[1]],
  [/(?<![\w.])(?:bpy\s*\.\s*)?app\s*\.\s*(handlers|timers)\b/g, m => 'bpy.app.' + m[1]],
  [/(?<![\w.])bpy\s*\.\s*utils\b|\bfrom\s+bpy\s+import\b[^\n;]*\butils\b/g, () => 'bpy.utils'],
  [/\.\s*libraries\s*\.\s*write\b/g, () => 'libraries.write()'],
  [/\b(__builtins__|__subclasses__|__globals__)\b/g, m => m[1]],
];

// Python without its comments and the text of its strings; the code inside the {…} of an f-string stays
function bare(text) {
  const src = text.normalize('NFKC');   // Python reads a full-width ｏpen as open
  const start = /([rRbBuUfF]{0,2})("""|'''|"|')/y;
  let out = '', i = 0;
  while (i < src.length) {
    if (src[i] === '#') { const end = src.indexOf('\n', i); i = end < 0 ? src.length : end; continue; }
    start.lastIndex = i;
    const m = start.exec(src);
    if (!m || (m[1] && /[\p{L}\p{N}_]/u.test(src[i - 1] ?? ''))) { out += src[i++]; continue; }
    const [all, prefix, quote] = m;
    let code = '';
    for (i += all.length; i < src.length && !src.startsWith(quote, i) && !(quote.length === 1 && src[i] === '\n'); i++) {
      if (src[i] === '\\') i++;
      else if (/f/i.test(prefix) && src[i] === '{') {
        if (src[i + 1] === '{') { i++; continue; }
        const from = i + 1;
        for (let depth = 1; depth && ++i < src.length;) depth += src[i] === '{' ? 1 : src[i] === '}' ? -1 : 0;
        code += ' ' + src.slice(from, i) + ' ';
      }
    }
    if (src.startsWith(quote, i)) i += quote.length;
    out += '""' + code;
  }
  return out;
}

// [{ file, use }]: every import that is not for drawing, and every call that reads, writes or runs something
export function unusual(files) {
  const found = [];
  for (const [file, text] of Object.entries(files)) {
    if (!file.endsWith('.py')) continue;
    const code = bare(text).replace(/\\\n/g, ' '), modules = [], uses = new Set();
    for (const m of code.matchAll(/(?:^|[;:])[ \t]*import[ \t]+([^\n;]+)/gm)) modules.push(...m[1].split(',').map(s => s.trim().split(/\s+/)[0]));
    for (const m of code.matchAll(/(?:^|[;:])[ \t]*from[ \t]*([.\p{L}\p{N}_]+)[ \t]+import\b/gmu)) modules.push(m[1]);
    for (const name of modules) if (name && !USUAL.test(name)) uses.add(name.startsWith('.') ? 'relative import' : name.split('.')[0]);
    for (const [pattern, label] of FLAGGED) for (const m of code.matchAll(pattern)) uses.add(label(m));
    for (const use of uses) found.push({ file, use });
  }
  return found;
}

// ---- running Blender -----------------------------------------------------------------------------------------
const atLeast = (version, major, minor) => {
  const [a, b = 0] = version.split('.').map(Number);
  return a > major || (a === major && b >= minor);
};

// the card is busy when under 1,500 MB of it is free, or a Blender already draws on it
export function busyCard(free, table) {
  const mb = String(free ?? '').split('\n').filter(l => l.trim()).map(Number).filter(Number.isFinite);
  return (mb.length > 0 && Math.max(...mb) < 1500) || /blender(?:\.exe)?\s+(?:N\/A|\d+\s*MiB)/i.test(String(table ?? ''));
}
// 0: Blender uses the card if there is one; else the threads of the processor it may use
async function threads() {
  const set = Number(process.env.KAVANA_BLENDER_CPU?.trim() || NaN);
  if (Number.isInteger(set) && set >= 0) return set;
  const free = await outputOf('nvidia-smi', ['--query-gpu=memory.free', '--format=csv,noheader,nounits']);
  if (free === null || !busyCard(free, await outputOf('nvidia-smi', []))) return 0;
  return Math.max(1, Math.floor((os.availableParallelism?.() ?? os.cpus().length) / 2));
}

// only the process that was started here, and what it started: never Blender by name
function stopTree(child) {
  if (!child.pid || child.exitCode !== null || child.signalCode !== null) return;
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
  else { try { process.kill(-child.pid, 'SIGKILL'); } catch { child.kill('SIGKILL'); } }
}

// one Blender: { finished: Promise<{ code, late, error, output }>, kill() }
function runBlender(blender, args, { cwd, user, cpu, limit, processes, folder }) {
  const flags = ['-b', ...(cpu ? ['-t', String(cpu)] : []), '--factory-startup', '--disable-autoexec',
    ...(atLeast(blender.version, 4, 2) ? ['--offline-mode'] : []),
    // Python reads these two variables at its start only with this: it then writes no .pyc into Blender's folder
    '--python-use-system-env', '--python-exit-code', '1', '-P', RENDER, '--', ...args];
  const env = { ...passed(), BLENDER_USER_RESOURCES: user, PYTHONDONTWRITEBYTECODE: '1', PYTHONNOUSERSITE: '1' };
  const child = spawn(...commandFor(blender.path, flags), { cwd, env, windowsHide: true, detached: process.platform !== 'win32', stdio: ['ignore', 'pipe', 'pipe'] });
  processes?.set(child, folder);
  try { os.setPriority(child.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch {}
  let output = '', late = false, done = false;
  const finished = new Promise(finish => {
    const timer = setTimeout(() => { late = true; stopTree(child); }, limit);
    const end = (code, error) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      processes?.delete(child);
      finish({ code, late, error, output });
    };
    for (const stream of [child.stdout, child.stderr]) stream.setEncoding('utf8').on('data', d => { output = (output + d).slice(-6000); });
    child.on('error', error => end(null, error));
    child.on('close', code => end(code));
  });
  return { finished, kill: () => { if (!done) stopTree(child); } };
}

// ---- the words of a turn -------------------------------------------------------------------------------------
function readPrompt() {
  const [main, ...rest] = lf(readFileSync(PROMPT, 'utf8')).split(/^<!-- task: (\w+) -->\n/m);
  const tasks = {};
  for (let i = 0; i < rest.length; i += 2) tasks[rest[i]] = rest[i + 1].trim();
  return { main: main.trim() + '\n', tasks };
}
// {{word}} is filled from the values in one pass, so text that comes in is never read for placeholders
const fill = (text, values) => text.replace(/\{\{(\w+)\}\}/g, (all, k) => (Object.hasOwn(values, k) ? String(values[k]) : all));
const code = names => names.map(n => `\`${n}\``).join(', ');

const list = x => [].concat(x ?? []).filter(Boolean);
const changesOf = changed => list(changed).map(c => (typeof c === 'string' ? { name: c } : c)).filter(c => c.name)
  .map(c => ({ name: String(c.name), before: String(c.before ?? ''), after: c.after == null ? undefined : String(c.after) }));
const otherText = other => (!other ? '' : typeof other === 'string' ? other.trim()
  : other === true ? 'words outside the parts' : list(other).map(o => (typeof o === 'string' ? o : JSON.stringify(o))).join(' | '));
const aboutText = about => (!about ? '' : typeof about === 'string' ? about.trim()
  : Object.entries(about).map(([k, v]) => `@${k.replace(/^@/, '')}: ${typeof v === 'string' ? v : v?.means ?? v?.words ?? JSON.stringify(v)}`).join('; '));
function changesText(changes, other) {
  const q = JSON.stringify;
  const said = changes.map(c => (c.after === undefined ? `\`${c.name}\` was taken out.`
    : !c.before ? `\`${c.name}\` is new: ${q(c.after)}.`
    : `In \`${c.name}\`, ${q(c.before)} became ${q(c.after)}.`));
  if (other) said.push(`Outside the parts (+ a line that is new, - a line that is gone): ${other}.`);
  return said.join(' ') || 'nothing that names a part.';
}
// render.py tells them as name: [x, y, width, height] in the picture's measure, or null
function placesText(places) {
  const said = Object.entries(places ?? {}).map(([name, p]) => (Array.isArray(p)
    ? `\`${name}\` x ${p[0]} to ${p[0] + p[2]}, y ${p[1]} to ${p[1] + p[3]}`
    : `\`${name}\` not in the picture at all`));
  return said.join('; ') || 'not told';
}
const viewBoxOf = size => {
  const v = String(size ?? '').trim().split(/[\s,]+/).map(Number);
  return v.length === 4 && v[2] > 0 && v[3] > 0 ? v : [0, 0, 1200, 900];
};

// ---- from the render to the layers of the picture ------------------------------------------------------------
const attr = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// a part drawn as SVG (flat writing), in the measure of scene.py: the group of its name, laid where the render lies
function svgPart(name, text, measure, at) {
  const drawing = text.replace(/<\?xml[\s\S]*?\?>|<!DOCTYPE[^>]*>/gi, '').trim();
  const m = /^(?:\s|<!--[\s\S]*?-->)*<svg\b((?:"[^"]*"|'[^']*'|[^>"'])*)>([\s\S]*)<\/svg>\s*$/.exec(drawing);
  const [head, inner] = m ? [m[1], m[2]] : ['', drawing];
  const pairs = [...head.matchAll(/([^\s=]+)\s*=\s*("[^"]*"|'[^']*')/g)];
  const own = pairs.filter(([, k]) => !/^(xmlns(:.*)?|version|baseProfile|id|width|height|viewBox|x|y|preserveAspectRatio)$/.test(k))
    .map(([pair]) => ' ' + pair).join('');
  const viewBox = pairs.find(([, k]) => k === 'viewBox')?.[2].slice(1, -1).trim().split(/[\s,]+/).map(Number) ?? [0, 0, ...measure];
  const inner2 = viewBox.join() === at.join() ? inner
    : `\n<svg x="${at[0]}" y="${at[1]}" width="${at[2]}" height="${at[3]}" viewBox="${viewBox.join(' ')}">${inner}</svg>\n`;
  return `<g id="${attr(name)}"${own}>${inner2}</g>`;
}

// [{ name, svg }] from the back: each layer its picture and the path that is its click area, as section 1 of the design.
// result.size is the render in pixels; box is the viewBox of the picture, and the render is fitted into it
function layerSvgs(result, out, files, box) {
  const [w, h] = result.size, k = Math.min(box[2] / w, box[3] / h), n = v => +v.toFixed(4);
  const x0 = box[0] + (box[2] - w * k) / 2, y0 = box[1] + (box[3] - h * k) / 2;
  const move = `${n(x0) || n(y0) ? `translate(${n(x0)} ${n(y0)}) ` : ''}scale(${n(k)})`;
  // `blend`: a picture of light or shadow, which multiplies what lies under it or adds to it, wherever the layer is moved
  const image = ({ file, at: [x, y, width, height], blend }) => {
    const type = /\.jpe?g$/i.test(file) ? 'jpeg' : 'webp', data = readFileSync(join(out, basename(file))).toString('base64');
    const how = ['color-dodge', 'plus-lighter', 'multiply'].includes(blend) ? ` style="mix-blend-mode:${blend}"` : '';
    return `<image x="${n(x0 + x * k)}" y="${n(y0 + y * k)}" width="${n(width * k)}" height="${n(height * k)}" preserveAspectRatio="none"${how} pointer-events="none" href="data:image/${type};base64,${data}"/>`;
  };
  let bottom = 'scene';   // the layer with no part in it
  if (result.layers.some(l => l.name === bottom)) bottom = 'the-scene';
  return result.layers.map(layer => {
    const name = layer.name || bottom, drawing = files[`parts/${layer.name}.svg`];
    if (layer.d === undefined && drawing !== undefined) {
      return { name, svg: svgPart(name, drawing, result.measure ?? box.slice(2), [n(x0), n(y0), n(w * k), n(h * k)]) };
    }
    // its pictures from the back (its light, its shadow, itself), or one; none: nothing of it shows (or render.py laid it all below)
    const stack = (layer.images ?? (layer.file ? [layer] : [])).map(image);
    const click = layer.d && `<path data-shape="" transform="${move}" d="${attr(layer.d)}" fill="none" pointer-events="visibleFill"/>`;
    return { name, svg: `<g id="${attr(name)}">${[...stack, click].filter(Boolean).map(s => '\n    ' + s).join('')}\n</g>` };
  });
}

// every file outside `may` is put back as it was
function restore(after, before, may) {
  const files = {};
  for (const k of [...new Set([...Object.keys(before), ...Object.keys(after)])].sort()) {
    const v = (may.has(k) ? after : before)[k];
    if (v !== undefined) files[k] = v;
  }
  return files;
}
// the files that PARTS left out go: they are not drawn (an agent cannot delete a file)
function without(files, left) {
  const gone = new Set(list(left).map(String));   // as render.py names them: parts/<name>.py or .svg
  return Object.fromEntries(Object.entries(files).filter(([k]) => k === 'scene.py' || !gone.has(k)));
}
function writeAll(dir, files) {
  for (const [k, v] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, k)), { recursive: true });
    writeFileSync(join(dir, k), v);
  }
}

// ---- one drawing ---------------------------------------------------------------------------------------------
const pictures = new Map();   // the hash of code that was drawn here -> { jpg, version }, for the save
const jobs = new Set();       // the folders of the drawings under way
let newest = null;
process.on('exit', () => { for (const dir of jobs) rm(dir); });

export const step = () => ({ step: newest?.step ?? 'write' });

export function draw(body, tools) {
  const job = { step: 'write', stopped: false, running: null }, say = sayFor(body?.lang);
  newest = job;
  const finished = drawing(body ?? {}, tools, job, say)
    .catch(e => { console.error('studio: ' + (e?.stack || e)); return { why: say.error + (e?.message || e) }; })
    .then(answer => (job.stopped ? { why: say.stopped } : answer));
  return {
    finished,
    kill() { job.stopped = true; job.running?.kill(); },
    get step() { return job.step; },
  };
}

async function drawing(b, tools, job, say) {
  const folder = codeFolder(tools.svgFile), stem = basename(folder, '.blender');
  const blender = await findBlender();
  if (!blender) return { ask: 'where', made: madeWith(folder) };

  // the code that the page holds, when it sends it (after an undo it may not be on disk yet), else the folder's
  const held = codeOf(b.code?.files);
  const saved = Object.keys(held).length ? held : readCode(folder)?.files ?? {};
  const all = !!b.all || !Object.keys(saved).length;   // everything anew: the old code is then not run
  const before = all ? {} : saved;
  let accepted = new Set();
  if (!all) {
    const hash = codeHash(before), uses = [...new Set(unusual(before).map(u => u.use))];
    if (!isOurs(hash) && b.yes !== hash) return { ask: 'run', files: Object.keys(before), uses, yes: hash };
    accepted = new Set(uses);
  }

  const changes = all ? [] : changesOf(b.changed), other = all ? '' : otherText(b.other), about = aboutText(b.about);
  const look = b.look ? Buffer.from(String(b.look).replace(/^data:[^,]*,/, ''), 'base64') : all ? null : bytesOf(join(folder, stem + '.jpg'));
  // all without b.all: the page holds a render, and there is no code of it, say after only .kavi and .svg were copied
  const task = !all ? 'change' : !look ? 'new' : b.all ? 'svg' : 'lost';
  const nothing = !all && !changes.length && !other;   // the same words: draw the code that is there
  // may: the files that the agent may change, null for all. With only words of parts changed, their files, and
  // scene.py when a part comes or goes. (about, the answers kept from before, does not widen it)
  let may = null;
  if (!all && !other && !changes.some(c => c.name === 'mood')) {
    may = new Set();
    for (const c of changes) {
      may.add(`parts/${c.name}.py`).add(`parts/${c.name}.svg`);
      if (!c.before || c.after === undefined || !(`parts/${c.name}.py` in before || `parts/${c.name}.svg` in before)) may.add('scene.py');
    }
  }
  const box = viewBoxOf(b.size), moved = list(Array.isArray(b.moved) || typeof b.moved === 'string' ? b.moved : Object.keys(b.moved ?? {}))
    .map(m => (typeof m === 'string' ? m : m.name)).filter(Boolean);
  const cpu = await threads();
  if (job.stopped) return null;   // the page left while Blender was looked for: no agent starts
  const base = realpathSync.native(mkdtempSync(join(os.tmpdir(), 'kavana-blender-')));
  jobs.add(base);
  try {
    const work = join(base, 'work'), source = join(base, 'code'), out = join(base, 'out'), user = join(base, 'user');
    const prompt = readPrompt(), log = tools.log ?? (() => {}), limits = { ...LIMITS, ...tools.limits };
    let turns = 0, drafts = {}, places = null, faults = [];

    // what the agent may change, in words: the files that are there, or the new .py of a part that has none
    const mayText = files => {
      const shown = may ? [...may].filter(k => k in files || (k.endsWith('.py') && !(k.slice(0, -3) + '.svg' in files))) : [];
      return shown.length ? code(shown) : 'the files that need it';
    };

    // one agent turn in a folder that holds only what is put in it, so nothing an agent left behind stays
    async function turn(what, files) {
      rm(work);
      mkdirSync(join(work, 'parts'), { recursive: true });
      writeAll(work, files);
      const extra = { 'picture.kavi': lf(b.kav ?? ''), ...(look && { 'picture.jpg': look }), ...(what === 'look' && drafts) };
      writeAll(work, extra);
      const near = Object.keys(extra).filter(n => /^close-/.test(n));
      // the look at a change only checks the change: it must not draw the rest anew
      let text = fill(prompt.tasks[what === 'look' && task === 'change' ? 'check' : what], {
        changes: changesText(changes, other),
        may: mayText(files),
        moved: moved.length ? code(moved) : 'nothing was moved',
        near: near.length ? `, and ${code(near)} ${near.length > 1 ? 'show parts' : 'shows a part'} from near` : '',
        places: placesText(places),
        faults: faults.join(' '),
      });
      if (about) text += `\n\nThe person said what the words above the image mean: ${about}`;
      const there = ['picture.kavi', look && 'picture.jpg', ...Object.keys(files), ...Object.keys(extra).filter(n => /^(draft|close-)/.test(n))];
      const filled = fill(prompt.main, {
        version: blender.version, task: text, size: `${box[2]} by ${box[3]}`, language: say.language,
        files: `There now: ${code(there.filter(Boolean))}.`,
      });
      log({ event: 'turn', n: turns, task: what, prompt: filled, dir: work });
      const run = tools.agent('blender ' + what, work, filled);
      job.running = run;
      if (job.stopped) run.kill();
      const r = await run.finished;
      job.running = null;
      log({ event: 'said', n: turns, task: what, said: r.said, why: r.why, dir: work });
      return { ...r, files: readCode(work)?.files ?? {} };
    }

    // one run of Blender over a clean copy of the code: { result, faults, fatal }
    async function render(mode, files, close) {
      rm(source);
      rm(out);
      writeAll(source, files);
      for (const dir of [source, out, user]) mkdirSync(dir, { recursive: true });
      const args = ['--code', source, '--out', out, '--mode', mode, ...(mode === 'layers' ? ['--longest', String(LONGEST)] : []), ...(cpu ? ['--cpu', String(cpu)] : []),
        ...(close.length ? ['--close', ...close] : []), ...(tools.renderArgs?.[mode] ?? [])];
      const started = Date.now();
      const run = runBlender(blender, args, { cwd: out, user, cpu, limit: limits[mode], processes: tools.processes, folder: base });
      job.running = run;
      if (job.stopped) run.kill();
      const end = await run.finished;
      job.running = null;
      let result = null;
      try { result = JSON.parse(readFileSync(join(out, 'result.json'), 'utf8')); } catch {}
      let found = list(result?.faults).map(f => (typeof f === 'string' ? f : JSON.stringify(f)));
      let fatal = '';
      if (end.error) fatal = say.notStarted + end.error.message;
      else if (end.late) {
        const minutes = Math.round(limits[mode] / 60_000);
        if (mode === 'layers') fatal = say.late(minutes);
        found = [`The draft took more than ${minutes} minutes and was stopped: make the scene lighter.`];
      } else if (!found.length && (!result || result.ok === false)) {
        found = [`Blender ended without a result (exit code ${end.code}): ${end.output.replace(/^.*HIPEW initialization failed.*$/gm, '').trim().slice(-1500)}`];
      }
      // the agent knows the files by their names in its folder
      const own = new RegExp(source.split(/[\\/]+/).map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[\\\\/]+') + '[\\\\/]+', 'gi');
      found = found.map(f => f.replace(own, '').replace(/\bparts\\+/g, 'parts/'));
      console.log(`blender ${mode}: ${Math.round((Date.now() - started) / 1000)} s${job.stopped ? ', stopped' : end.late ? ', too long' : found.length ? ', with faults' : ''}`);
      log({ event: 'render', n: turns, mode, faults: found, result, dir: out });
      return { result, faults: found, fatal };
    }

    // write, then draft after draft until it is good: a fault is repaired, a good draft is looked at
    let files = { ...before }, good = null, todo = nothing ? null : task, looks = nothing ? 0 : all ? 2 : 1;
    const said = [];
    for (;;) {
      if (todo) {
        job.step = todo === 'look' ? 'look' : 'write';
        turns++;
        const r = await turn(todo, files);
        if (job.stopped) return null;
        if (r.why) return { why: r.why };
        const now = may ? restore(r.files, before, may) : r.files;
        const text = String(r.said ?? '').trim();
        if (text && !/^ok\W*$/i.test(text) && !said.includes(text)) said.push(text);
        if (todo === 'look' && codeHash(now) === codeHash(files)) break;   // a look that changes nothing ends the turns
        files = now;
      }
      faults = unusual(files).filter(u => !accepted.has(u.use)).map(u => `${u.file} uses ${u.use}, which the studio does not run.`);
      if (!faults.length && !('scene.py' in files)) faults = ['There is no scene.py.'];
      if (!faults.length) {
        job.step = 'draft';
        const close = changes.map(c => c.name).filter(n => `parts/${n}.py` in files).slice(0, 3);
        const draft = await render('draft', files, close);
        if (job.stopped) return null;
        if (draft.fatal) return { why: draft.fatal };
        faults = draft.faults;
        if (!faults.length) {
          good = files;
          places = draft.result.places;
          drafts = {};
          for (const n of namesIn(out)) if (/^(draft|close-.*)\.jpg$/i.test(n)) drafts[n] = readFileSync(join(out, n));
        }
      }
      if (faults.length) {
        if (turns >= TURNS) break;
        todo = 'repair';
        // a fault in a file outside `may` (the code was broken before) is repaired there
        if (may) for (const f of faults) for (const [name] of f.matchAll(/parts[\\/][^\\/:*?"<>|\n]+?\.(?:py|svg)|scene\.py/g)) may.add(name.replace(/\\/g, '/'));
        if (may && !may.size) may = null;
        continue;
      }
      if (!looks || turns >= TURNS) break;
      looks--;
      todo = 'look';
    }
    if (!good) return { why: say.stuck + faults.join(' ') };

    job.step = 'layers';
    const full = await render('layers', good, []);
    if (job.stopped) return null;
    if (full.fatal) return { why: full.fatal };
    if (full.faults.length || !full.result?.layers || !full.result.size) return { why: say.failed + (full.faults.join(' ') || 'no layers') };
    const final = without(good, full.result.left), layers = layerSvgs(full.result, out, final, box), hash = codeHash(final);
    addOurs(hash);
    pictures.set(hash, { jpg: bytesOf(join(out, 'whole.jpg')), version: blender.version });
    if (pictures.size > 20) pictures.delete(pictures.keys().next().value);
    return { layers, code: { dir: basename(folder), files: final }, by: `Blender ${full.result.by || blender.version}`, said: said.join(' ') };
  } finally {
    rm(base);
    jobs.delete(base);
  }
}

// ---- saving --------------------------------------------------------------------------------------------------
// written only when it differs, with the line ends it had; a link is replaced, not written through
function put(file, data) {
  if (isLink(file)) unlinkSync(file);
  const was = bytesOf(file);
  if (typeof data === 'string' && was?.includes('\r\n')) data = lf(data).replace(/\n/g, '\r\n');
  const bytes = Buffer.from(data);
  if (!was?.equals(bytes)) writeFileSync(file, bytes);
}

function readme({ folder, kavFile, svgFile, files, version }) {
  const path = f => relative(folder, f).replace(/\\/g, '/');
  const order = [...(/^PARTS\s*=\s*\[([^\]]*)\]/m.exec(files['scene.py'] ?? '')?.[1] ?? '').matchAll(/(["'])(.*?)\1/g)].map(m => m[2]);
  const rows = order.map(n => [n, [`parts/${n}.py`, `parts/${n}.svg`].find(k => k in files)]).filter(([, k]) => k);
  return [
    `**${basename(folder, '.blender')}: a picture made with Blender.** This folder draws \`${path(svgFile)}\`, by code. It was made with Blender${version ? ' ' + version : ''}, which is free: https://www.blender.org/download/`,
    '',
    '| In the picture | Its code |',
    '|---|---|',
    '| the camera, the sky, the light | `scene.py` |',
    ...rows.map(([n, k]) => `| ${n} | \`${k}\` |`),
    '',
    `- Change it in words: open \`${path(kavFile)}\` in the Kavana image studio, https://github.com/bresleveloper/Kavana`,
    '- Look around in it: `blender --factory-startup -P render.py -- --show`',
    '- Draw it without the studio: `blender -b --factory-startup -P render.py`',
    '',
    'These files are programs. If they come from someone you do not know, read them before you run them.',
    '',
  ].join('\n');
}

// The page's code goes to cat.blender, with render.py, the README and cat.jpg. The code that was there is kept in
// .kavana first, also under the time when this studio did not write it, so nothing is lost
export function saveCode(sent, { kavFile, svgFile }) {
  const files = codeOf(sent?.files), kept = [];
  if (!Object.keys(files).length) return { kept };
  const folder = codeFolder(svgFile), old = readCode(folder)?.files ?? {}, hash = codeHash(files);
  if (codeHash(old) !== hash && existsSync(folder)) {
    const side = join(dirname(kavFile), '.kavana'), name = basename(folder), before = join(side, name + '.before');
    mkdirSync(side, { recursive: true });
    rm(before);
    cpSync(folder, before, { recursive: true });
    if (Object.keys(old).length && !isOurs(codeHash(old))) {
      const aside = `${name}.${stamp()}`;
      cpSync(folder, join(side, aside), { recursive: true });
      kept.push('.kavana/' + aside);
    }
  }
  if (isLink(join(folder, 'parts'))) unlinkSync(join(folder, 'parts'));
  mkdirSync(join(folder, 'parts'), { recursive: true });
  for (const [k, v] of Object.entries(files)) put(join(folder, k), v);
  for (const k of Object.keys(old)) if (!(k in files)) rm(join(folder, k));
  const script = bytesOf(RENDER);
  if (script) put(join(folder, 'render.py'), script);
  const drawn = pictures.get(hash);
  put(join(folder, 'README.md'), readme({ folder, kavFile, svgFile, files, version: drawn?.version ?? madeWith(folder) }));
  if (drawn?.jpg) put(join(folder, basename(folder, '.blender') + '.jpg'), drawn.jpg);
  return { kept };
}
