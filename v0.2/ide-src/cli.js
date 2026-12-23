/* =====================================================================
   Kavana command-line tool.
   Everything here is deterministic: no model, no connection of its own (it reads only files), no other program.
   It is appended to core1.js, core2.js, core3.js and core4.js by build-cli.mjs.
   ===================================================================== */
const VERSION = NAME;
const TOOL_FILE = fileURLToPath(import.meta.url);
function fail(msg, code) { console.error('kavana: ' + msg); process.exit(code || 1); }
function out(s) { process.stdout.write(s + '\n'); }
// A reader that closes early (kavana check --all | head -3) is no fault of the tool: nobody is left to read the rest,
// so the tool ends quietly, with the exit code that it had. Any other error of the two streams is thrown as before.
function readerGone(e) { if (e && e.code === 'EPIPE') process.exit(process.exitCode || 0); throw e; }
process.stdout.on('error', readerGone);
process.stderr.on('error', readerGone);
function slash(p) { return String(p).replace(/\\/g, '/'); }

// ---------------------------------------------------------------- the files on disk (ט32)
// The tool reads and writes UTF-8 only. It does not guess what other bytes mean: a file that is not UTF-8 is not
// read (bad says what was found in it), the check says so, and nothing is written into it. A file that starts with
// the byte order mark keeps it: bom remembers it, and the text is what comes after the mark.
const BOM = '\uFEFF';
function readText(file) {
  const b = fs.readFileSync(file);
  if (b.length >= 2 && ((b[0] === 0xff && b[1] === 0xfe) || (b[0] === 0xfe && b[1] === 0xff))) return { text: '', bad: 'it is saved as UTF-16' };
  let text;
  try { text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(b); } catch (e) { return { text: '', bad: 'it holds bytes that are not UTF-8' }; }
  if (text.indexOf('\u0000') >= 0) {
    // UTF-16 with no mark at its start: every other byte of plain Latin text is zero
    let even = 0, odd = 0; const n = Math.min(b.length, 400);
    for (let i = 0; i < n; i++) if (b[i] === 0) { if (i % 2) odd++; else even++; }
    return { text: '', bad: Math.max(even, odd) >= n / 4 ? 'it looks like UTF-16' : 'it holds bytes that are no text' };
  }
  const bom = text.charCodeAt(0) === 0xfeff;
  return { text: bom ? text.slice(1) : text, bom: bom };
}
// The settings of a project or of a library: an object, and the folders that it names are texts.
function readSettings(sf, whose) {
  const got = settingsOf(sf, whose);
  if (got.problem) fail(got.problem);
  return got.value;
}
// the settings in a file, or what is wrong with it, in one line
function settingsOf(sf, whose) {
  const x = readText(sf); let v;
  if (x.bad) return { problem: whose + ' is not saved as UTF-8 (' + x.bad + '). Save it as UTF-8.' };
  try { v = JSON.parse(x.text); } catch (e) { return { problem: whose + ' is not valid JSON: ' + e.message }; }
  if (v === null || typeof v !== 'object' || Array.isArray(v)) return { problem: whose + ' holds ' + (v === null ? 'null' : Array.isArray(v) ? 'a list' : typeof v === 'string' ? 'a text' : typeof v === 'number' ? 'a number' : 'true or false') + ', and the settings are an object:  { "source": "src", "output": "app" }' };
  // "code": "existing": the project describes code that is there already. leave names folders that are not mapped, commands are the checks of that code.
  if (v.code !== undefined && v.code !== 'existing') return { problem: whose + ': "code" is ' + oneLine(JSON.stringify(v.code)) + ', and it can only be "existing". Leave it out for a project that Kavana builds.' };
  for (const k of ['leave', 'commands']) {
    if (v[k] !== undefined && !(Array.isArray(v[k]) && v[k].every(function (x) { return typeof x === 'string'; }))) return { problem: whose + ': "' + k + '" is a list of texts:  "' + k + '": []' };
  }
  // In such a project projectFolders says what "source" and "output" may be, whatever stands there: the folders below are those of a project that Kavana builds.
  if (v.code !== 'existing') for (const k of ['source', 'output']) {
    if (v[k] !== undefined && (typeof v[k] !== 'string' || !v[k].trim())) return { problem: whose + ': "' + k + '" is ' + oneLine(JSON.stringify(v[k])) + ', and it names a folder:  "' + k + '": "' + (k === 'source' ? 'src' : 'app') + '"' };
  }
  return { value: v };
}
// what the system answered when it refused a file, in words
function systemSays(e) {
  const c = e && e.code;
  return c === 'EPERM' || c === 'EACCES' ? 'the system does not allow it (the file may be marked read-only, or stand in a folder that may only be read)'
    : c === 'EROFS' ? 'it stands on a disk that can only be read'
    : c === 'EBUSY' ? 'another program holds it'
    : c === 'ENOENT' ? 'it is not there, or its folder is not'
    : c === 'EISDIR' ? 'it is a folder, and a file was expected'
    : c === 'ENOTDIR' ? 'a part of its path is a file, and a folder was expected'
    : c === 'ENOSPC' ? 'the disk is full'
    : c ? 'the system answered ' + c : String((e && e.message) || e);
}

// ---------------------------------------------------------------- the project on disk
// A file holds a library line when its parse says so, wherever in its line the word stands (L15). The pattern only
// spares the parse for a file that does not hold the word at all.
function hasLibraryLine(text) {
  if (HB_HEB.test(text)) text = project({ 'a.kav': text }, {}, { defaults: false })['a.kav'].text;   // hebrew: the word of a library line may be in Hebrew
  return /\blibrary\b/.test(text) && parse(text).ast.decls.some(function (d) { return d && d.kind === 'library'; });
}
// The Kavana files of a folder, by their path inside it, in the order of their names. A folder below it is
// something of its own, and is not read, when it holds a library line (a library: an import line brings it in) or
// a kavana.json (another project).
function readKavFiles(top) {
  const found = [];
  const walk = function (dir, rel) {
    const here = [], below = [];
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.name[0] === '.' || e.name === 'node_modules') continue;
      if (e.isDirectory()) below.push(e.name);
      else if (/\.kav$/.test(e.name)) { const x = readText(path.join(dir, e.name)); here.push({ rel: rel ? rel + '/' + e.name : e.name, text: x.text, bom: !!x.bom, bad: x.bad || null }); }
    }
    if (rel && (fs.existsSync(path.join(dir, 'kavana.json')) || here.some(function (x) { return hasLibraryLine(x.text); }))) return;
    here.forEach(function (x) { found.push(x); });
    below.forEach(function (n) { walk(path.join(dir, n), rel ? rel + '/' + n : n); });
  };
  walk(top, '');
  return found.sort(function (a, b) { return a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0; });
}
// the folder of the Kavana files of a library: what its own kavana.json says, or its src/, or the folder itself
function sourceFolderOf(folder) {
  const sf = path.join(folder, 'kavana.json'); let settings = null;
  if (fs.existsSync(sf)) settings = readSettings(sf, 'the kavana.json of the library in ' + folder);
  if (settings && typeof settings.source === 'string' && settings.source) {
    const named = path.join(folder, settings.source);
    if (fs.existsSync(named) && !fs.statSync(named).isDirectory()) fail('the kavana.json of the library in ' + oneLine(folder) + ': "source" is ' + oneLine(JSON.stringify(settings.source)) + ', and that is a file. "source" names the folder of the Kavana files:  "source": "src".');
    return named;
  }
  const src = path.join(folder, 'src');
  return fs.existsSync(src) && fs.statSync(src).isDirectory() ? src : folder;
}
function isFolder(p) { return fs.existsSync(p) && fs.statSync(p).isDirectory(); }
// The same rule, for a look at the folder above a folder that an import line names. A kavana.json there that cannot
// be read is not the business of that line: the answer is then null, and the line means the folder that it names.
function sourceFolderIfAny(folder) {
  const sf = path.join(folder, 'kavana.json'); let settings = null;
  if (fs.existsSync(sf)) { const got = settingsOf(sf, ''); if (got.problem) return null; settings = got.value; }
  if (settings && typeof settings.source === 'string' && settings.source) return path.join(folder, settings.source);
  const src = path.join(folder, 'src');
  return isFolder(src) ? src : folder;
}
// the computer that a folder is on, when it is another one: on Windows a real path that starts with \\name\
function otherComputer(real) { const m = process.platform === 'win32' ? /^\\\\([^\\?.][^\\]*)\\/.exec(real) : null; return m ? m[1] : null; }
function realPath(p) { try { return fs.realpathSync.native(p); } catch (e) { return path.resolve(p); } }
function isInside(folder, p) { const r = path.relative(folder, p); return r === '' || (r.split(path.sep)[0] !== '..' && !path.isAbsolute(r)); }
// the folder of the repository that a folder is inside: the nearest one that holds .git. null when there is none.
function gitFolder(root) {
  let dir = root;
  for (let depth = 0; depth < 64; depth++) { if (fs.existsSync(path.join(dir, '.git'))) return dir; const up = path.dirname(dir); if (up === dir) return null; dir = up; }
  return null;
}
// ---------------------------------------------------------------- the folders that kavana.json names (ט35)
// "source" names the folder of the Kavana files: a folder, and not a file. "output" names the folder of the code: a
// folder of its own inside the project. The tool deletes files in the folder of the code, so it never takes for it
// the folder of the project, .kavana, .git, the folder of the Kavana files, or a folder inside or around one of
// them. A value that is not in order is one line from every command, before anything is written or deleted.
const NOTHING_DONE = ' Nothing was written, and nothing was deleted.';
const SOURCE_IS_FOLDER = '"source" names the folder of the Kavana files:  "source": "src".';
function isFile(p) { return fs.existsSync(p) && !fs.statSync(p).isDirectory(); }
// R14 (12-plan-reverse.md): in a project that describes existing code no write goes through a link, which may lead into the
// code. paths: what a command is about to write, make, rename or delete; one that ends in a separator has to be a folder.
// Every part of a path below the folder of the project is looked at without following it (lstat, so a link that leads
// nowhere counts): it is no link, what stands there is a plain file or a folder as is needed, and a file has one name only.
// The folder of the project itself may be reached through a link. Of a file outside the project (a library) the file
// itself is looked at. Returns one line for the first path that may not be written, or null.
function mayWrite(root, paths) {
  const tops = [path.resolve(root), realPath(root)];
  for (const p of paths) {
    const full = path.resolve(p), wantsFolder = /[\\/]$/.test(p);
    const top = tops.find(function (t) { return full !== t && isInside(t, full); });
    let at = top || path.dirname(full);
    const parts = path.relative(at, full).split(path.sep);
    for (let i = 0; i < parts.length; i++) {
      at = path.join(at, parts[i]);
      let st;
      try { st = fs.lstatSync(at); } catch (e) { if (e.code === 'ENOENT') break; throw e; }
      const folder = wantsFolder || i < parts.length - 1;
      const name = oneLine(slash(path.relative(top || tops[1], at)));
      if (st.isSymbolicLink()) return name + ' is a link, and no command writes through a link: it may lead into the code. Nothing was written. Put a file or a folder of its own in its place, and run the command again.';
      if (folder ? !st.isDirectory() : !st.isFile()) return name + ' is not a ' + (folder ? 'folder' : 'plain file') + '. Nothing was written.';
      if (!folder && st.nlink > 1) return name + ' has a second name on this disk (a hard link), and that may be a file of the code. Nothing was written. Put a copy of its own in its place, and run the command again.';
    }
  }
  return null;
}
// the real path of a folder that may not be there yet: the real path of the part that is there, and the rest as written
function realPathOfNew(p) {
  let at = path.resolve(p); const rest = [];
  for (;;) {
    if (fs.existsSync(at)) return path.join.apply(path, [realPath(at)].concat(rest));
    const up = path.dirname(at);
    if (up === at) return path.resolve(p);
    rest.unshift(path.basename(at)); at = up;
  }
}
// In a project that describes existing code the code is the project itself, and the Kavana files have a folder of
// their own inside it. The tool writes no file of that code, so the folder of the code may hold the Kavana files.
function existingFolders(root, settings) {
  if (settings.output !== '.') fail('kavana.json: in a project with "code": "existing" the code is the project itself:  "output": "."');
  const src = settings.source;
  const no = function () { fail('kavana.json: "source" names a folder of its own for the Kavana files:  "source": "kavana"'); };
  if (typeof src !== 'string' || !src.trim() || path.isAbsolute(src) || (process.platform === 'win32' && /^[A-Za-z]:/.test(src))) no();
  const srcDir = path.join(root, src), realRoot = realPath(root), realSrc = realPathOfNew(srcDir);
  if (isFile(srcDir) || path.relative(realRoot, realSrc) === '' || !isInside(realRoot, realSrc)) no();
  return { srcDir: srcDir, outName: '.', outDir: root, holdsNoSource: function () {} };
}
// { srcDir, outName, outDir, realOut }, or one line and the end. outName is the path of the folder of the code from
// the folder of the project, written one way: "./code/" and "code" are the folder code.
function projectFolders(root, settings) {
  if (settings.code === 'existing') return existingFolders(root, settings);
  const srcSet = typeof settings.source === 'string' && settings.source ? settings.source : null;
  const srcDir = srcSet !== null ? path.join(root, srcSet) : (isFolder(path.join(root, 'src')) ? path.join(root, 'src') : root);
  if (srcSet !== null && isFile(srcDir)) fail('kavana.json: "source" is ' + oneLine(JSON.stringify(srcSet)) + ', and that is a file. ' + SOURCE_IS_FOLDER + NOTHING_DONE);
  const outSet = typeof settings.output === 'string' && settings.output ? settings.output : null;
  const value = outSet !== null ? outSet : 'app';
  const no = function (what) {
    fail((outSet !== null ? 'kavana.json: "output" is ' + oneLine(JSON.stringify(outSet)) + ', and ' : 'kavana.json names no "output", so the folder of the code is "app", and ') + what +
      ' The code gets a folder of its own inside the project: not the folder of the project, not .kavana, not the folder of the Kavana files, and not a folder inside or around one of them. For example:  "output": "' + (value === 'app' ? 'code' : 'app') + '".' + NOTHING_DONE);
  };
  // a path with a drive or a root is not a path from the folder of the project
  if (path.isAbsolute(value) || (process.platform === 'win32' && /^[A-Za-z]:/.test(value))) no('that is a full path. The folder of the code is named by its path from the folder of the project.');
  const realRoot = realPath(root), realSrc = realPathOfNew(srcDir), realOut = realPathOfNew(path.resolve(root, value));
  const same = function (a, b) { return path.relative(a, b) === ''; };
  const within = function (folder, p) { return !same(folder, p) && isInside(folder, p); };
  if (same(realRoot, realOut)) no('that is the folder of the project itself.');
  if (!isInside(realRoot, realOut)) no('that is outside the folder of the project.');
  const kept = [['.kavana', 'where the tool keeps its working files'], ['.git', 'where git keeps the repository']];
  for (const k of kept) {
    const at = realPathOfNew(path.join(root, k[0]));
    if (same(at, realOut)) no('that is ' + k[0] + ', ' + k[1] + '.');
    if (within(at, realOut)) no('that is inside ' + k[0] + ', ' + k[1] + '.');
  }
  if (!same(realRoot, realSrc)) {
    // the Kavana files have a folder of their own
    const srcName = slash(path.relative(realRoot, realSrc));
    if (same(realSrc, realOut)) no('that is the folder of the Kavana files.');
    if (within(realSrc, realOut)) no('that is inside the folder of the Kavana files (' + srcName + ').');
    if (within(realOut, realSrc)) no('that folder holds the folder of the Kavana files (' + srcName + ').');
  }
  if (isFile(realOut)) no('that is a file.');
  const outName = slash(path.relative(path.resolve(root), path.resolve(root, value)));
  return {
    srcDir: srcDir, outName: outName, outDir: path.join(root, outName),
    // Where the Kavana files stand in the folder of the project itself, the folder of the code is inside the folder
    // of the Kavana files. That is in order as long as no Kavana file of the project stands in it. names: the Kavana
    // files of the project, by their path from the folder of the Kavana files.
    holdsNoSource: function (names) {
      const inside = names.filter(function (n) { return isInside(realOut, path.resolve(realSrc, n)); });
      if (inside.length) no('that folder holds Kavana files of the project (' + slash(path.relative(realRoot, path.resolve(realSrc, inside[0]))) + (inside.length > 1 ? ' and ' + (inside.length - 1) + ' more' : '') + ').');
    }
  };
}

// a folder that holds a library and no website: the tool checks it and reviews it, and builds nothing there
function libraryAlone(A) { return A.library && !A.website ? A.library.name : null; }
const LIBRARY_ALONE = 'There is nothing to build here: the code of a library is built inside the project that imports it.';
// ---- the working files of one machine, as the tool writes them (.kavana/local.json, built-source.json, build.json)
// A shape is 'text', 'number', 'bool', 'object', 'null' or 'any'; ['list', shape]; ['map', shape], an object whose
// entries are of that shape; ['fields', { name: shape }], an object whose fields are of those shapes where they are
// there; ['or', shape, shape]. Returns null, or what is wrong, in words.
const SHAPE_KIND = { text: 'a text', number: 'a number', bool: 'true or false', object: 'an object', 'null': 'null' };
function shapeProblem(v, shape, what) {
  if (shape === 'any') return null;
  if (typeof shape === 'string') return jsonKind(v) === SHAPE_KIND[shape] ? null : notSo(what, v, SHAPE_KIND[shape]);
  if (shape[0] === 'or') return shape.slice(1).some(function (s) { return !shapeProblem(v, s, what); }) ? null : what + ' is ' + jsonKind(v) + ', and the tool writes something else there';
  if (shape[0] === 'list') {
    if (!Array.isArray(v)) return notSo(what, v, 'a list');
    for (let i = 0; i < v.length; i++) { const bad = shapeProblem(v[i], shape[1], 'item ' + (i + 1) + ' of ' + what); if (bad) return bad; }
    return null;
  }
  if (jsonKind(v) !== 'an object') return notSo(what, v, 'an object');
  if (shape[0] === 'map') {
    for (const k of Object.keys(v)) { const bad = shapeProblem(v[k], shape[1], 'the entry of ' + k + ' in ' + what); if (bad) return bad; }
    return null;
  }
  for (const k of Object.keys(shape[1])) { if (v[k] === undefined) continue; const bad = shapeProblem(v[k], shape[1][k], '"' + k + '" of ' + what); if (bad) return bad; }
  return null;
}
const TEXT_LIST = ['list', 'text'];
// the local record of a machine
const LOCAL_SHAPE = ['fields', { date: 'text', commit: ['or', 'null', 'text'] }];
// what this machine remembers of the text of each clause as it was built
const TEXTS_SHAPE = ['map', ['fields', { source: 'text', text: 'text' }]];
// what kavana next keeps between two calls
const BUILD_SHAPE = ['fields', {
  units: ['map', ['fields', { hash: 'text', level: 'number', fails: 'number', asked: 'bool', built: 'bool', planned: 'bool', decisionsBack: 'bool', again: 'bool', problem: 'text', files: TEXT_LIST, back: TEXT_LIST, putBack: TEXT_LIST }]],
  checked: ['map', 'text'], forced: ['map', 'any'], allowed: ['map', 'text'],
  decisions: ['list', ['fields', { by: 'text', at: 'text', text: 'text', lines: TEXT_LIST, was: TEXT_LIST }]],
  refused: ['list', ['fields', { by: 'text', at: 'text', text: 'text', why: 'text' }]],
  dropped: ['list', ['fields', { by: 'text', at: 'text', was: 'text' }]],
  notes: TEXT_LIST, deleted: TEXT_LIST, restored: TEXT_LIST,
  reviewFails: 'number', reviewNote: 'text', reviewShow: 'bool', stack: 'text', arrived: 'text', renew: ['map', 'text'],
  start: ['fields', { files: ['map', 'text'], clauses: ['map', 'text'], where: ['map', TEXT_LIST] }],
  waits: ['or', 'null', ['fields', { what: 'text', code: 'text', units: TEXT_LIST, addresses: TEXT_LIST, commit: 'text' }]]
}];
function buildProblem(B) {
  const bad = shapeProblem(B, BUILD_SHAPE, 'build.json');
  if (bad) return bad;
  const W = B.waits;
  return W && W.what === 'check' && !(Array.isArray(W.units) && Array.isArray(W.addresses)) ? '"waits" of a check names no units or no addresses' : null;
}
// how.empty (kavana next): a project of existing code may have no Kavana file yet, nor the folder for them (git keeps no
// empty one), for the mapping writes them.
function loadProject(root, how) {
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) fail('no such folder: ' + root);
  let settings = {};
  const sf = path.join(root, 'kavana.json');
  if (fs.existsSync(sf)) settings = readSettings(sf, 'kavana.json');
  const F = projectFolders(root, settings);   // the folders that the settings name, checked before anything else (ט35)
  const srcDir = F.srcDir;
  const existing = settings.code === 'existing';   // the project describes code that is there already: no command writes into a file of it
  const bare = !fs.existsSync(srcDir);
  if (bare && !(existing && how && how.empty)) fail('the source folder does not exist: ' + srcDir);
  const files = {};
  // unread: the files that are not UTF-8, each with what was found in it. marks: the files that start with the byte order mark.
  const unread = {}, marks = {};
  // The name of a file stands in many lines of the tool. A name that holds a line break or another control sign cannot stand on one
  // line, and it may come from a library that somebody else wrote: the tool does not read such a file, and says so before it prints the name.
  const noted = function (name, x) {
    if (oneLine(name) !== name) fail('A Kavana file has a line break or another control sign in its name: ' + oneLine(name) + '. Rename it so that its name holds none.' + NOTHING_DONE);
    if (x.bad) unread[name] = x.bad; if (x.bom) marks[name] = true; return x.text;
  };
  (bare ? [] : readKavFiles(srcDir)).forEach(function (x) { files[x.rel] = noted(x.rel, x); });
  if (!Object.keys(files).length && !(existing && how && how.empty)) fail('no .kav files in ' + srcDir);
  F.holdsNoSource(Object.keys(files));
  // Every Kavana file and every decisions file has a name: its path from the Kavana files of the project. A file
  // of a library outside the project has a name that starts with ../
  const realRoot = realPath(root), realSrc = realPath(srcDir);
  const fileOf = function (name) { return path.resolve(realSrc, name); };
  // The libraries (decision 32). An import line names a folder: counted from the folder of the project, and in a
  // library from the folder of that library. The analyzer says which folders it needs (A.wantedLibs), and the tool
  // reads them. The id of a library is the real path of its folder: it stays in memory, and is never written into
  // a file that is kept.
  const libs = {}, folders = {};
  const readLibrary = function (w) {
    let id = realPath(path.resolve(w.base === null ? realRoot : w.base, w.path));
    const far = otherComputer(id);
    // A line may name the folder of the Kavana files of a library ("../A/src") where another line names the library
    // ("../A"). Both are one library, and its folder is the one above: from there its own import lines are counted (L12).
    const up = path.dirname(id);
    if (up !== id && isFolder(id) && !fs.existsSync(path.join(id, 'kavana.json')) && !isFolder(path.join(id, 'src'))) {
      const above = sourceFolderIfAny(up);
      if (above !== null && realPath(above) === id) id = up;
    }
    if (folders[id]) return folders[id];
    const from = sourceFolderOf(id);
    if (!isFolder(from)) return far ? { missing: true, far: far } : { missing: true };
    if (realPath(from) === realSrc) return { self: true };   // the folder of the project, or the folder of its Kavana files
    const got = {};
    readKavFiles(from).forEach(function (x) { const name = slash(path.relative(realSrc, path.join(realPath(from), x.rel))); got[name] = noted(name, x); });
    return (folders[id] = far ? { id: id, files: got, far: far } : { id: id, files: got });
  };
  // The decisions files that the source names stand next to it. Each reading says which folders and which
  // decisions files are still missing.
  const side = {};
  let last = null;   // the analysis of the source as it stands on the disk now
  let he = null;   // hebrew: the Hebrew of that reading
  const reread = function () {
    let A = null;
    // Every turn but the last one reads at least one folder or one decisions file that no turn before it read, and
    // a disk holds only so many. So there is no limit on the turns: a chain of libraries may be as long as it is (L16).
    for (;;) {
      he = heLoad(root, files, libs);   // hebrew
      A = analyze(he.files, side, he.libs, unread, existing ? { existing: true } : undefined);   // hebrew
      const wanted = A.wantedLibs.filter(function (w) { return !Object.prototype.hasOwnProperty.call(libs, w.key); });
      wanted.forEach(function (w) { libs[w.key] = readLibrary(w); });
      const more = A.wanted.filter(function (n) { return !(n in side) && !(n in unread) && fs.existsSync(fileOf(n)) && fs.statSync(fileOf(n)).isFile(); });
      more.forEach(function (n) { const x = readText(fileOf(n)); if (x.bad) unread[n] = x.bad; else { side[n] = x.text; if (x.bom) marks[n] = true; } });
      if (!wanted.length && !more.length) break;
    }
    last = A;
    heRead(he, A, unread);   // hebrew: the messages name things by their Hebrew words
    return A;
  };
  const stateDir = path.join(root, '.kavana');
  // R14: in a project of existing code every path that a command is about to touch is looked at before its first write
  const mustWrite = function (paths) { if (!existing) return; const no = mayWrite(root, paths); if (no) fail(no, 2); };
  // The three files that go into the repository are read back as the tool writes them. A file that is not JSON at all or has nothing in it,
  // and valid JSON of another shape (a merge, an edit by hand), are named in one line, with what is wrong in it and what to do, before anything is done.
  // is: what the file is, and what happens when it is put right or deleted.
  const REVIEW_IS = ['a review', 'the project is then reviewed again'], NOTES_IS = ['the notes file', 'the notes are then gone'], MAP_IS = ['a mapping', 'everything is then built again'];
  const wrongShape = function (file, is, bad) { fail(file + ' is not ' + is[0] + ' as the tool writes it: ' + bad + '. Put the file back as it is in the repository, or delete it: ' + is[1] + '. Nothing was done.'); };
  const NOT_JSON = 'it is not valid JSON';
  const readJson = function (name, fallback, is) {
    const f = path.join(stateDir, name);
    if (!fs.existsSync(f)) return fallback;
    try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { wrongShape('.kavana/' + name, is, NOT_JSON); }
  };
  // the two settings about the repository (decisions 20 and 21)
  const CHOICES = {
    repository: [['everything', 'the default: the Kavana files, the generated code and its mapping all go into the repository'], ['kavana', 'only the Kavana files go in']],
    compare: [['content', 'the default: the tool compares the text of every clause with what was built from it'], ['git', 'after a pull the main agent looks at what arrived, before anything is built']]
  };
  Object.keys(CHOICES).forEach(function (k) {
    if (settings[k] === undefined || CHOICES[k].some(function (c) { return c[0] === settings[k]; })) return;
    fail('kavana.json: "' + k + '" is ' + oneLine(JSON.stringify(settings[k])) + ', and the tool knows: ' + CHOICES[k].map(function (c) { return '"' + c[0] + '" (' + c[1] + ')'; }).join(', or ') + '.');
  });
  const outName = F.outName, outDir = F.outDir;
  const head = gitHead(root);
  if (settings.compare === 'git' && !head) fail('"compare": "git" in kavana.json needs a git repository, and this project is not inside one. Create the repository first, or take the setting out: without it the tool compares the content.');
  // What an earlier draft kept does not carry over: its fingerprints were made without the human lines.
  let review = readJson('review.json', undefined, REVIEW_IS);
  const earlier = { record: false, review: false };
  if (review !== undefined) { const bad = reviewProblem(review); if (bad) wrongShape('.kavana/review.json', REVIEW_IS, bad); }
  if (review && review.form !== FORM) { earlier.review = true; review = null; }
  if (review === undefined) review = null;
  // the names in these files come from outside: every table is looked up among its own names only
  if (review) ['units', 'seen', 'replies'].forEach(function (k) { if (review[k] !== undefined) review[k] = nameMap(review[k]); });
  const notesFile = readJson('notes.json', undefined, NOTES_IS);
  if (notesFile !== undefined) { const bad = notesProblem(notesFile); if (bad) wrongShape('.kavana/notes.json', NOTES_IS, bad); }
  // the mapping stands next to the code; in a project of existing code it stands with the Kavana files
  let map = null; const mapFile = path.join(existing ? srcDir : outDir, MAP_FILE);
  if (fs.existsSync(mapFile)) {
    const named = slash(path.relative(root, mapFile)), is = existing ? ['a mapping', 'the project is then mapped again'] : MAP_IS;
    try { map = JSON.parse(fs.readFileSync(mapFile, 'utf8')); }
    catch (e) { wrongShape(named, is, NOT_JSON); }
    const bad = mappingProblem(map) || (existing && map.form === FORM ? placesProblem(map, true) : null); if (bad) wrongShape(named, is, bad);
    if (map.form !== FORM || !map.units || !map.clauses) map = null;
    else ['units', 'clauses', 'files'].forEach(function (k) { map[k] = nameMap(map[k]); });
  }
  // The working files of one machine never go into the repository. One that is not as the tool writes it is a file
  // that is not there: the tool writes it anew when it next has to.
  const working = function (name, shape) {
    try { const v = JSON.parse(fs.readFileSync(path.join(stateDir, name), 'utf8')); return shapeProblem(v, shape, name) ? null : v; } catch (e) { return null; }
  };
  // The record of an earlier draft (lock.json) makes a project one of an earlier draft only where there is no
  // mapping of this form. Next to such a mapping it is a file that was left behind: kavana next takes it away.
  earlier.record = fs.existsSync(path.join(stateDir, 'lock.json')) && map === null;
  const P = {
    root: root, srcDir: srcDir, stateDir: stateDir, outDir: outDir, outName: outName, existing: existing, mapFile: mapFile, settings: settings, files: files, side: side, A: reread(),
    review: review, notes: nameMap(notesFile && notesFile.notes),
    map: map, texts: nameMap(working('built-source.json', TEXTS_SHAPE)), local: working('local.json', LOCAL_SHAPE), head: head,
    earlier: earlier.record || earlier.review ? earlier : null,
    get he() { return he; },   // hebrew
    writeState: function (name, value) {
      mustWrite([path.join(stateDir, name)]);
      fs.mkdirSync(stateDir, { recursive: true });
      fs.writeFileSync(path.join(stateDir, name), JSON.stringify(value, null, 2) + '\n', 'utf8');
      if (existing) watchOwnWrite(P, name);
    },
    // a command that writes several files asks about all of them at once, before the first: statePath and sourcePaths name them
    mustWrite: mustWrite,
    statePath: function (name) { return path.join(stateDir, name); },
    sourcePaths: function (edits) { return writtenPaths(planWrites(edits)); },
    // Writes edits into the Kavana files and the decisions files (ט32). The lines that it writes end as the lines
    // of each file end, and a file that starts with the byte order mark keeps it. Before the first write it checks
    // that every one of the files can be written: when one cannot, it stops with one line, and no file is changed.
    writeSource: function (edits) {
      const todo = readyWrites(edits);
      writeAll(todo);
      return takeIn(todo);
    },
    // The same in two halves, for a step of kavana next that writes everything at its end: the source is read at once
    // as the edits make it, and save() writes the files.
    previewSource: function (edits) {
      const todo = readyWrites(edits);
      return { A: takeIn(todo), save: function () { writeAll(todo); } };
    },
    // What stands in the way of writing these edits, in one line. null when every file can be written. Nothing is changed.
    cannotWrite: function (edits) { const todo = planWrites(edits); return (existing && mayWrite(root, writtenPaths(todo))) || refusal(todo); }
  };
  // The files that these writes touch, as the project names them, so that a link on the way is seen. A file of a library
  // outside the folder of the Kavana files is named by where it is.
  function writtenPaths(todo) {
    return todo.map(function (x) { return path.isAbsolute(x.name) || /^\.\.(\/|$)/.test(x.name) ? x.file : path.join(srcDir, x.name); });
  }
  // what every file will hold once the edits are in it. Nothing is written here.
  function planWrites(edits) {
    edits = heEdits(he, edits);   // hebrew
    const has = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };
    const byFile = {};
    edits.forEach(function (ed) { (byFile[ed.file] = byFile[ed.file] || []).push(ed); });
    return Object.keys(byFile).map(function (f) {
      const first = byFile[f][0];
      // an edit of a decisions file is an edit of a text next to the source
      let into = first.side ? side : files;
      // A file of a library: agents write into a library as they write into the source of the project.
      if (into === files && !has(files, f)) Object.keys(folders).forEach(function (id) { if (has(folders[id].files, f)) into = folders[id].files; });
      const old = typeof into[f] === 'string' ? into[f] : null;
      // the Kavana file that names a decisions file: a new one ends its lines as that file does
      const named = first.side && last ? last.words.find(function (w) { return w.node && w.node.filePath === f; }) : null;
      const kav = first.side ? (named ? named.file : first.by || '') : f;
      const nl = lineEndOf(old !== null ? old : (last && last.files[kav] ? last.files[kav].text : ''));
      let t = old || '';
      // The lines that the tool writes end as the lines of the file end. The part of an edit that was copied from
      // the file (the human line of a description) is left as it is.
      const ends = function (s) { return nl === '\r\n' ? s.replace(/\r?\n/g, '\r\n') : s; };
      const written = function (ed) { const x = String(ed.text), k = ed.keep; return k ? ends(x.slice(0, k[0])) + x.slice(k[0], k[1]) + ends(x.slice(k[1])) : ends(x); };
      byFile[f].slice().sort(function (x, y) { return y.s - x.s; }).forEach(function (ed) { t = t.slice(0, ed.s) + written(ed) + t.slice(ed.e); });
      return { name: f, into: into, text: t, file: fileOf(f), side: !!first.side, lib: last && last.files[kav] ? last.files[kav].scope || '' : '' };
    });
  }
  // the writes of these edits, looked at before the first of them: R14, and that every file can be written
  function readyWrites(edits) {
    const todo = planWrites(edits);
    mustWrite(writtenPaths(todo));
    const no = refusal(todo); if (no) fail(no);
    return todo;
  }
  // Should a write still fail, what was written is put back: an answer is never half applied.
  function writeAll(todo) {
    const done = [];
    todo.forEach(function (x) {
      try {
        done.push({ file: x.file, before: fs.existsSync(x.file) ? fs.readFileSync(x.file) : null });
        fs.writeFileSync(x.file, (marks[x.name] ? BOM : '') + x.text, 'utf8');
      } catch (e) {
        done.forEach(function (d) { try { if (d.before !== null) fs.writeFileSync(d.file, d.before); else fs.rmSync(d.file, { force: true }); } catch (e2) { /* nothing more can be done */ } });
        fail(cannotWrite(x, e));
      }
    });
  }
  function takeIn(todo) { todo.forEach(function (x) { x.into[x.name] = x.text; }); return reread(); }
  function cannotWrite(x, e) {
    return (x.side ? 'the decisions file ' : 'the file ') + x.name + ' cannot be written: ' + systemSays(e) + '. '
      + (x.lib ? 'It belongs to the library ' + x.lib + '. A review and a build write into a library as they write into the project: the intent line, the agent lines and the decisions of a description stand in the file that holds the description, so that every project that imports the library gets them. ' : '')
      + 'No file was changed. Allow writing into that file, and run the command again.';
  }
  // can every one of these files be written? A file that is not there yet is made and taken away again.
  function refusal(todo) {
    for (const x of todo) {
      if (Object.prototype.hasOwnProperty.call(unread, x.name)) return notUtf8Says((x.side ? 'The decisions file ' : 'The file ') + x.name, unread[x.name]);
      try {
        if (fs.existsSync(x.file)) fs.closeSync(fs.openSync(x.file, 'r+'));
        else { fs.closeSync(fs.openSync(x.file, 'wx')); fs.unlinkSync(x.file); }
      } catch (e) { return cannotWrite(x, e); }
    }
    return null;
  }
  P.built = builtOfMapping(P.map, P.texts);
  // The folders of the libraries that are inside the repository of the project and outside the folder of its Kavana
  // files (the git step names that folder already), each by its path from the folder of the project.
  P.libraryFolders = function () {
    const repo = gitFolder(realRoot); if (!repo) return [];
    return Object.keys(P.A.libs).map(function (n) { return P.A.libs[n].id; })
      .filter(function (id) { return isInside(realPath(repo), id) && !isInside(realSrc, id); })
      .map(function (id) { return slash(path.relative(realRoot, id)); });
  };
  // The .gitignore of the project keeps the working files of this machine out of the repository. The tool writes
  // only its own block there.
  const ignoreChange = function () {
    const f = path.join(root, '.gitignore');
    // where .gitignore is a folder, a project of existing code leaves it to mayWrite to say so
    const old = (existing ? isFile(f) : fs.existsSync(f)) ? fs.readFileSync(f, 'utf8') : null;
    const now = ignoreText(old, settings, outName);
    return now === old ? null : { file: f, text: now };
  };
  P.ignorePaths = function () { const c = ignoreChange(); return c ? [c.file] : []; };
  P.ensureIgnore = function () {
    const c = ignoreChange(); if (!c) return;
    mustWrite([c.file]);
    fs.writeFileSync(c.file, c.text, 'utf8');
  };
  // What this machine remembers of the text of each clause as it was built. The mapping holds only fingerprints,
  // and it may have arrived by a pull: wherever the source still is what the mapping was built from, its text is
  // kept, so that a later work order can show a clause as it was.
  P.refreshTexts = function () {
    if (!P.map) return;
    const now = nameMap(); P.A.units.forEach(function (u) { u.clauses.forEach(function (c) { now[u.id + '/' + c.key] = c; }); });
    const texts = nameMap();
    Object.keys(P.map.clauses).sort().forEach(function (ad) {
      const m = P.map.clauses[ad] || {}; const c = now[ad]; const old = P.texts[ad];
      if (c && c.hash === m.source) texts[ad] = { source: c.hash, text: c.text };
      else if (old && old.source === m.source) texts[ad] = { source: old.source, text: old.text };
    });
    if (JSON.stringify(texts) === JSON.stringify(P.texts)) return;
    P.texts = texts; P.writeState('built-source.json', texts); P.built = builtOfMapping(P.map, texts);
  };
  return P;
}
// The commit that the repository of a project is at, read from the files of git: the tool runs no program.
// null only when the folder is inside no repository. Inside one it is { commit, branch, why }. commit is null where
// the tool cannot read it, and in a repository that has no commit yet. why says what could not be read; it is left out
// where the commit was read, and where the repository simply has no commit yet.
const GIT_HEAD_UNREADABLE = 'the file HEAD of the repository cannot be read';
const GIT_REFTABLE = 'the repository keeps its branches in the reftable format, which the tool does not read';
function gitHead(root) {
  let dir = root;
  for (let depth = 0; depth < 64; depth++) {
    const dot = path.join(dir, '.git');
    if (fs.existsSync(dot)) {
      try {
        let gitDir = dot;
        if (fs.statSync(dot).isFile()) {   // a worktree or a submodule: the file says where the folder of git is
          const m = /^gitdir:\s*(.+?)\s*$/m.exec(fs.readFileSync(dot, 'utf8')); if (!m) return { commit: null, branch: null, why: GIT_HEAD_UNREADABLE };
          gitDir = path.resolve(dir, m[1]);
        }
        const text = fs.readFileSync(path.join(gitDir, 'HEAD'), 'utf8').trim();
        const ref = /^ref:\s*(.+)$/.exec(text);
        if (!ref) return /^[0-9a-f]{40,64}$/.test(text) ? { commit: text, branch: null } : { commit: null, branch: null, why: GIT_HEAD_UNREADABLE };
        const name = ref[1].trim(); const branch = name.replace(/^refs\/heads\//, '');
        let common = gitDir; const cf = path.join(gitDir, 'commondir');
        if (fs.existsSync(cf)) common = path.resolve(gitDir, fs.readFileSync(cf, 'utf8').trim());
        // A repository in the reftable format keeps its branches in a folder of tables that the tool does not read. Its
        // file HEAD names a branch that is not one: refs/heads/.invalid.
        if (name === 'refs/heads/.invalid' || [gitDir, common].some(function (b) { return fs.existsSync(path.join(b, 'reftable')); })) return { commit: null, branch: null, why: GIT_REFTABLE };
        for (const base of [gitDir, common]) {
          const rf = path.join(base, name);
          if (fs.existsSync(rf) && fs.statSync(rf).isFile()) { const id = fs.readFileSync(rf, 'utf8').trim(); if (/^[0-9a-f]{40,64}$/.test(id)) return { commit: id, branch: branch }; }
        }
        const packed = path.join(common, 'packed-refs');
        if (fs.existsSync(packed)) for (const line of fs.readFileSync(packed, 'utf8').split('\n')) { const m = /^([0-9a-f]{40,64}) (\S+)$/.exec(line.trim()); if (m && m[2] === name) return { commit: m[1], branch: branch }; }
        return { commit: null, branch: branch };
      } catch (e) { return { commit: null, branch: null, why: GIT_HEAD_UNREADABLE }; }
    }
    const up = path.dirname(dir); if (up === dir) return null; dir = up;
  }
  return null;
}
const EARLIER = 'this project was recorded by an earlier draft of Kavana, and the fingerprints that were kept do not carry over: the whole project is reviewed and built once.';
// a project that decides by git what to build, where the commit moved since the last build on this machine
function movedSince(P) {
  if (P.settings.compare !== 'git' || !P.local || !P.local.commit || !P.head || !P.head.commit || P.local.commit === P.head.commit) return null;
  return { was: P.local.commit, now: P.head.commit };
}
// a project that decides by git what to build, where the tool cannot tell which commit the repository is at: it cannot
// tell whether anything arrived, so what it builds goes by the content alone
function commitUnknown(P) {
  if (P.settings.compare !== 'git' || !P.head || P.head.commit) return null;
  return 'this project decides by git what to build, and the tool cannot tell which commit the repository is at (' + (P.head.why || 'the repository has no commit yet') + '). So it cannot tell whether anything arrived since the last build here: this build goes by the content alone.';
}
function lineCol(text, off) { const pre = text.slice(0, off); const line = pre.split('\n').length; return { line: line, col: off - pre.lastIndexOf('\n') }; }
function isoToday(opts) {
  if (opts.date) return opts.date;
  const d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
}
function diagLines(A, wanted) {
  const L = [];
  for (const f of A.order) for (const d of A.files[f].diags) {
    if (wanted && wanted.indexOf(d.sev) < 0) continue;
    const lc = heLineCol(A.files[f], d);   // hebrew
    // A message that quotes a name of the source (an address, a folder, a version) stands on one line. The message of an unclear
    // point holds the text of the human line: its lines hang under its first character.
    const lead = f + ':' + lc.line + ':' + lc.col + '  ' + (isUnclear(d) ? 'unclear' : d.sev) + ' ' + d.code + '  ';
    L.push(lead + (isUnclear(d) ? hang(d.msg, lead.length) : oneLine(d.msg)));
  }
  return L;
}
// What `kavana explain` says about a place, as one paragraph that holds names and texts of the source. The names (the
// address of a page, the provider of a service) stand on one line, as escapes. The texts (the three lines of a description,
// a sentence of a doc) hang: every line after the first stands at the indent 4, deeper than the lines of the tool.
function explainShown(A, text) {
  let t = String(text === undefined || text === null ? '' : text);
  const names = [];
  A.pages.forEach(function (p) { names.push(pageRoute(p.node)); });
  A.decls.forEach(function (d) { if (d.kind === 'service' && d.node.provider) names.push(d.node.provider); });
  names.filter(function (v, i) { return v && oneLine(v) !== v && names.indexOf(v) === i; }).sort(function (a, b) { return b.length - a.length; })
    .forEach(function (v) { t = t.split(v).join(oneLine(v)); });
  return hang(t, 4);
}
// A description that is not clear (K310) stops a build in stage 2, where the user answers. It is no error of stage
// 1, so the lists and the counts of the tool name it on its own, and the exit code of a check agrees with them.
function isUnclear(d) { return d.sev === 'error' && d.code === 'K310'; }
function count(A, sev) {
  let n = 0;
  for (const f of A.order) for (const d of A.files[f].diags) if (sev === 'unclear' ? isUnclear(d) : (d.sev === sev && !isUnclear(d))) n++;
  return n;
}
// existing: a project of existing code is not built, so what the gate holds back there is the record of the mapping
function gateLine(g, existing) { return 'stage 2: ' + g.text + (g.ok ? '' : '   (' + (existing ? 'the mapping is not recorded until this passes' : 'the build stops here') + ')'); }
// what an answer of the review wrote into the source: descriptions, and patterns of columns when it gave some
function writtenText(res) { return (res.edits.length - res.patterns) + ' description(s)' + (res.patterns ? ' and ' + res.patterns + ' pattern(s)' : ''); }

// ---------------------------------------------------------------- the built code on disk
function outputDirOf(P) { return P.outDir; }
// where the technology guides and their templates are: next to the tool, inside the plugin
function stacksDirOf(opts) {
  if (opts.stacks) return path.resolve(opts.stacks);
  if (process.env.KAVANA_STACKS) return path.resolve(process.env.KAVANA_STACKS);
  return path.join(path.dirname(TOOL_FILE), '..', 'skills', 'kavana', 'reference', 'stacks');
}
// What installing and bundling make is no code: not the folders of the packages, of the bundle and of git, and not the cache that
// Python writes next to its files (__pycache__).
const SKIP_DIRS = { node_modules: 1, dist: 1, '.git': 1, __pycache__: 1 };
ownNamesOnly(SKIP_DIRS);   // a folder named constructor is a folder like any other
const TEXT_FILE = /\.(vue|ts|js|mjs|cjs|css|html|py|json|md|txt|svg)$|(^|\/)\.[a-z]+$/i;
// every file under a folder, as text, by its path inside it. What installing and bundling make is left out.
function readFilesUnder(dir) {
  const files = nameMap();
  const walk = function (d, rel) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const r = rel ? rel + '/' + e.name : e.name;
      if (e.isDirectory()) { if (!SKIP_DIRS[e.name]) walk(path.join(d, e.name), r); }
      else if (e.name !== 'package-lock.json' && !/\.tsbuildinfo$/.test(e.name) && !(rel === '' && e.name === MAP_FILE)) { const b = fs.readFileSync(path.join(d, e.name)); files[r] = TEXT_FILE.test(r) ? b.toString('utf8') : b.toString('latin1'); }
    }
  };
  if (fs.existsSync(dir)) walk(dir, '');
  return files;
}
// the technology of a project: its profile, its guide, and the fingerprints of its template. A project with no server side
// is not given the files of the template that only a project with a server side has: hashes lacks them, and skip says so.
function technologyOf(A, opts) {
  const profile = stackProfile(A);
  if (!profile) return { profile: null, guide: null, dir: null, hashes: null, skip: null };
  const sdir = stacksDirOf(opts); const dir = path.join(sdir, profile.template), guide = path.join(sdir, profile.guide);
  let hashes = null;
  if (fs.existsSync(dir)) { hashes = nameMap(); const files = readFilesUnder(dir); Object.keys(files).forEach(function (f) { hashes[f] = hash32(String(files[f]).replace(/\r\n?/g, '\n')); }); }
  return { profile: profile, guide: fs.existsSync(guide) ? guide : null, dir: hashes ? dir : null, hashes: templateOf(A, profile, hashes), skip: templateSkip(A, profile) };
}
// stage 5, the part that needs no model. null when nothing was built yet.
function verifyProject(P, A, opts, plan) {
  const outDir = outputDirOf(P);
  if (!fs.existsSync(outDir)) return null;
  const texts = readFilesUnder(outDir);
  if (!Object.keys(texts).length) return null;   // only the mapping of a record that was made before there was any code
  const scan = scanCode(texts); const T = technologyOf(A, opts);
  return { res: verifyBuild(A, scan, { built: P.built, profile: T.profile, template: T.hashes, plan: plan, texts: texts, says: heSays(P) }), scan: scan, texts: texts, T: T, outDir: outDir };   // hebrew
}
// copy the fixed part of a project; a file that already exists is never overwritten. skip: says of a path inside the
// template (a folder ends in /) that this project is not given it, or null: a folder that is skipped is not made either.
function copyTemplate(from, to, skip) {
  let made = 0, kept = 0;
  const copy = function (a, b, rel) {
    fs.mkdirSync(b, { recursive: true });
    for (const e of fs.readdirSync(a, { withFileTypes: true })) {
      if (SKIP_DIRS[e.name]) continue;   // what npm, a build and Python leave behind is no file of the template
      const x = path.join(a, e.name), y = path.join(b, e.name), at = rel + e.name;
      if (e.isDirectory()) { if (!skip || !skip(at + '/')) copy(x, y, at + '/'); }
      else if (skip && skip(at)) continue;
      else if (fs.existsSync(y)) kept++;
      else { fs.copyFileSync(x, y); made++; }
    }
  };
  copy(from, to, '');
  return { made: made, kept: kept };
}
// The files of rules and the file of entry points of a project with a server side, written from the source in each place that the
// guide names (none for a project with no server side). A file that is not there is written; one that is there and is not what the
// source gives now is written over only when over is true. Returns the places written, each with whether a file stood there.
function writeRulesFiles(A, profile, outDir, over) {
  const wrote = [];
  [[rulesFilesOf(A, profile), rulesFileText], [entryFilesOf(A, profile), entryFileText]].forEach(function (kind) {
    if (!kind[0].length) return;
    const text = kind[1](A);
    kind[0].forEach(function (f) {
      const to = path.join(outDir, f), had = fs.existsSync(to);
      if (had && (!over || fs.readFileSync(to, 'utf8').replace(/\r\n?/g, '\n') === text)) return;
      fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, text, 'utf8');
      wrote.push({ file: f, had: had });
    });
  });
  return wrote;
}
// Takes files of the output folder away, and the folders that this leaves empty, never the output folder itself.
function takeAway(outDir, files) {
  const top = path.resolve(outDir);
  files.forEach(function (f) {
    fs.rmSync(path.resolve(top, f), { force: true });
    for (let d = path.dirname(path.resolve(top, f)); d !== top && d.indexOf(top + path.sep) === 0 && !fs.readdirSync(d).length; d = path.dirname(d)) fs.rmdirSync(d);
  });
}
// ---------------------------------------------------------------- a newer fixed part
// Code that the tool wrote from an earlier form of the template, and that this one does not have: the last build recorded it
// with no unit, and it says that it is part of the template, or stands in the folder of the template in the browser side. No
// other file is ever taken for one, whatever the template has: a picture or a file of data may be the user's.
// gone: those that nobody changed, and those that are taken away already. changed: somebody changed one of them.
function retiredFiles(P, T, scan) {
  const res = { gone: [], changed: false };
  if (!P.map || !P.map.files || !T.dir) return res;
  const has = readFilesUnder(T.dir), written = (T.profile.rulesFiles || []).concat(T.profile.entryFiles || []);
  const web = T.profile.web + '/', ready = T.profile.ready + '/';
  Object.keys(P.map.files).sort().forEach(function (f) {
    const was = P.map.files[f], now = scan[f];
    if (was.unit || has[f] !== undefined || written.indexOf(f) >= 0 || !isCodeFile(f)) return;
    // taken away already: there is nothing left to delete, and the record of the last build is not to count it
    if (!now) { if (f.indexOf(web) === 0 || f.indexOf(ready) === 0) res.gone.push(f); }
    else if (now.tags.template || f.indexOf(web + 'src/kavana/') === 0) { if (now.hash === was.code) res.gone.push(f); else res.changed = true; }
  });
  return res;
}
// A newer Kavana can bring a newer fixed part, and nothing in the source then asks for work. Is the project to be renewed? v: what
// verifyProject found. gave: the fixed part as a renewal that is under way gave it at its last step, by file. Returns the fixed
// part as this tool gives it, by file, when a file of it is not so, or is not recorded so, or a file has left the template. null
// when there is nothing to renew, and when somebody changed a file of the fixed part: that one is left alone, and all the others.
function renewalOf(P, A, v, gave) {
  const T = v.T;
  if (!P.map || !T.hashes) return null;
  const recorded = P.map.files || {};
  const mayWrite = function (f) {
    const now = v.scan[f], was = recorded[f];
    if (now && gave && gave[f] === now.hash) return true;   // this renewal wrote it
    return was ? !!now && now.hash === was.code : !now;     // as the last build recorded it, or new in the template
  };
  const differ = v.res.problems.filter(function (p) { return p.kind === 'template'; }).map(function (p) { return p.file; });
  const retired = retiredFiles(P, T, v.scan);
  if (retired.changed || !differ.every(mayWrite)) return null;
  const gives = nameMap(T.hashes);
  const written = function (files, text) { if (files.length) { const h = hash32(text(A).replace(/\r\n?/g, '\n')); files.forEach(function (f) { gives[f] = h; }); } };
  written(rulesFilesOf(A, T.profile), rulesFileText); written(entryFilesOf(A, T.profile), entryFileText);
  // a renewal whose working file is gone has written its files and has not recorded them
  const unrecorded = Object.keys(gives).some(function (f) { return !!v.scan[f] && v.scan[f].hash === gives[f] && (!recorded[f] || recorded[f].code !== gives[f]); });
  return differ.length || retired.gone.length || unrecorded ? gives : null;
}
// ---------------------------------------------------------------- the copy of the code (decision 29)
// The tool keeps the code as it was recorded, in the working files of this machine: .kavana/code/. With it the tool
// puts back, exactly and without a model, code that a builder changed although the work order does not name it.
// The copy is not taken from git: a commit is made for a whole version, and not for every build.
function copyDirOf(P) { return path.join(P.stateDir, 'code'); }
// the files that did not match the mapping when a build started (they were changed by hand), as they were then
function startDirOf(P) { return path.join(P.stateDir, 'code-at-start'); }
function copyInto(dir, outDir, f) { const to = path.join(dir, f); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(path.join(outDir, f), to); }
function sameBytes(a, b) { return fs.existsSync(a) && fs.existsSync(b) && fs.readFileSync(a).equals(fs.readFileSync(b)); }
// at every build that is recorded: the copy is the code as it is now. files: the paths inside the output folder.
function saveCodeCopy(P, files) {
  const dir = copyDirOf(P);
  const had = Object.keys(readFilesUnder(dir));
  files.forEach(function (f) { if (!sameBytes(path.join(P.outDir, f), path.join(dir, f))) copyInto(dir, P.outDir, f); });
  had.forEach(function (f) { if (files.indexOf(f) < 0) fs.rmSync(path.join(dir, f), { force: true }); });
  fs.rmSync(startDirOf(P), { recursive: true, force: true });
}
// Did this piece of touched code change since the build started? What was already so when the build started was
// changed by hand, and not by a builder: it is never put back. B: the state of the build. t: an entry of the
// touched list. v: what verifyProject found.
function changedSinceStart(B, t, v) {
  if (!B || !B.start) return false;
  if (t.at.indexOf('/') >= 0) return v.res.code.clauses[t.at] !== B.start.clauses[t.at];
  if (t.unit && B.forced && B.forced[t.unit]) return false;   // changed by hand, failed its check, and is built again in this build
  return !!t.file && (v.scan[t.file] ? v.scan[t.file].hash : undefined) !== B.start.files[t.file];
}
// The local record of one machine: when the last build was recorded here, and at which commit. It never goes into
// the repository.
function localRecord(P, opts) {
  const head = gitHead(P.root);
  return { about: 'The local record of this machine: the date of the last build that was recorded here, and the commit the repository was at. It never goes into the repository.', date: opts.date || new Date().toISOString(), commit: head ? head.commit : null };
}
// Stage 6: what was built. Two files stand in place of the one record of earlier drafts: the mapping, next to the
// code, and the local record of this machine. v: what verifyProject found, or null when there is no code.
// levels: the effort level of the units that were built this time, when the caller knows it.
function recordBuild(P, A, v, levels, opts) {
  // A unit that was not built this time keeps the record of who built it last. Its level may have been
  // set anew in a later review, but nobody built it at that level.
  const before = (P.map && P.map.units) || {}; const builders = {};
  A.units.filter(isBuilt).forEach(function (u) {
    const old = before[u.id];
    if (old && old.source === u.hash && old.effort) { builders[u.id] = { effort: old.effort, model: old.model }; return; }
    const lv = (levels && levels[u.id]) || effortOf(u, P.review).level;
    builders[u.id] = { effort: lv, model: EFFORT[Math.min(lv, 5)].model.toLowerCase() };
  });
  const map = mappingOf(A, v ? v.scan : null, builders);
  fs.mkdirSync(P.outDir, { recursive: true });
  fs.writeFileSync(P.mapFile, mappingText(map), 'utf8');
  const texts = {};
  Object.keys(map.clauses).sort().forEach(function (ad) { texts[ad] = { source: map.clauses[ad].source, text: '' }; });
  A.units.filter(isBuilt).forEach(function (u) { u.clauses.forEach(function (c) { texts[u.id + '/' + c.key].text = c.text; }); });
  P.writeState('built-source.json', texts);
  P.local = localRecord(P, opts); P.writeState('local.json', P.local);
  saveCodeCopy(P, v ? Object.keys(v.texts) : []);
  const replaced = fs.existsSync(path.join(P.stateDir, 'lock.json'));
  fs.rmSync(path.join(P.stateDir, 'lock.json'), { force: true });
  P.map = map; P.texts = texts; P.built = builtOfMapping(map, texts);
  heIdeAgain(P);   // hebrew
  return { map: map, replaced: replaced };
}
const REPLACED = 'the record of an earlier draft (.kavana/lock.json) is gone: the mapping and the local record of this machine stand in its place';
// ---------------------------------------------------------------- the effort level of the agents
// CLAUDE_CODE_EFFORT_LEVEL replaces the effort level on the page of every agent, whatever the page says. It can stand in
// the shell, and in the "env" of a settings file of Claude Code, where nobody sees it. An empty value turns it off.
const EFFORT_VAR = 'CLAUDE_CODE_EFFORT_LEVEL';
// its value in this session, or null when it is not set or is empty
function effortInSession() {
  const v = process.env[EFFORT_VAR];
  return typeof v === 'string' && v.trim() ? v : null;
}
const effortIsOff = function (value) { return typeof value === 'string' && !value.trim(); };
// What .claude/settings.json of a project says about the variable. there: the file is there. why: what is wrong with it,
// when it is not the settings that Claude Code reads; fault: the same, to follow "The file ... of this project".
// has, value: its "env" holds the variable, and with which value. text, bom: the file as it is.
function claudeSettings(root) {
  const file = path.join(root, '.claude', 'settings.json');
  if (!isFile(file)) return { file: file, there: false };
  const odd = function (why, fault) { return { file: file, there: true, why: why, fault: fault }; };
  const x = readText(file);
  if (x.bad) return odd('it is not valid JSON', 'is not valid JSON');
  let v;
  try { v = JSON.parse(x.text); } catch (e) { return odd('it is not valid JSON', 'is not valid JSON'); }
  const isObject = function (o) { return o !== null && typeof o === 'object' && !Array.isArray(o); };
  if (!isObject(v)) return odd('it does not hold an object', 'does not hold an object');
  if (v.env !== undefined && !isObject(v.env)) return odd('its "env" is not an object', 'has an "env" that is not an object');
  const has = v.env !== undefined && Object.prototype.hasOwnProperty.call(v.env, EFFORT_VAR);
  return { file: file, there: true, text: x.text, bom: !!x.bom, has: has, value: has ? v.env[EFFORT_VAR] : undefined };
}
// A command of the tool, as the steps print it for the main agent to run: the tool itself, the command, and the project.
function toolCommand(P, rest) { return 'node "' + slash(TOOL_FILE) + '" ' + rest + ' --dir "' + slash(P.root) + '"'; }
// The line that says that CLAUDE_CODE_EFFORT_LEVEL replaced the effort level of every agent, or null when it is not set. level: its value
// in this session (effortInSession). The steps that start agents print it, and so does kavana agents.
function effortNote(P, level) {
  if (!level) return null;
  const cs = claudeSettings(P.root), shown = oneLine(JSON.stringify(level)), cmd = function (rest) { return toolCommand(P, rest); };
  return 'FOR THE USER: CLAUDE_CODE_EFFORT_LEVEL is set to ' + shown + ' in this session. It replaces the effort level on the page of every agent, so every agent of this build runs at ' + shown + ': the build takes several times longer and costs several times more. Nothing stops. '
    + (cs.why ? 'The file .claude/settings.json of this project ' + cs.fault + ', so kavana init leaves it as it is. ' + (cs.fault === 'does not hold an object' ? 'Write {"env": {"' + EFFORT_VAR + '": ""}} into it yourself' : 'Put "' + EFFORT_VAR + '": "" into its env block yourself') + ', and open a new session.'   // init changes nothing in a file like this: it is not told to run
      : !cs.has ? 'To build at the levels that Kavana sets, run  ' + cmd('init') + '  and open a new session: a settings file is read when a session starts.'
      : effortIsOff(cs.value) ? '.claude/settings.json of this project already turns it off, and a settings file is read when a session starts: open a new session.'
      : 'It is written in .claude/settings.json of this project, so whoever wrote it there chose it.');
}
// Where the value that starts at i ends, in a text that is valid JSON.
function jsonValueEnd(t, i) {
  if (t[i] === '"') { i++; while (t[i] !== '"') i += t[i] === '\\' ? 2 : 1; return i + 1; }
  if (t[i] === '{' || t[i] === '[') {
    let depth = 0;
    for (; i < t.length; i++) {
      if (t[i] === '"') i = jsonValueEnd(t, i) - 1;
      else if (t[i] === '{' || t[i] === '[') depth++;
      else if (t[i] === '}' || t[i] === ']') { depth--; if (depth === 0) return i + 1; }
    }
    return i;
  }
  while (i < t.length && !/[\s,}\]]/.test(t[i])) i++;
  return i;
}
// The members of the object that opens at open, in a text that is valid JSON: each one's key, and where its value stands.
function jsonMembers(t, open) {
  const got = []; let i = open + 1;
  for (;;) {
    while (/\s/.test(t[i])) i++;
    if (t[i] === '}') return got;
    if (t[i] === ',') { i++; continue; }
    const k = i; i = jsonValueEnd(t, i);
    const key = JSON.parse(t.slice(k, i));
    while (t[i] !== ':') i++;
    i++;
    while (/\s/.test(t[i])) i++;
    const s = i; i = jsonValueEnd(t, i);
    got.push({ key: key, s: s, e: i });
  }
}
// The text with one member put first into the object that opens at open. Every other byte stays: the member takes the
// place that the first member had, and its line breaks are those of the file.
function putMemberFirst(t, open, member) {
  const ws = /^\s*/.exec(t.slice(open + 1))[0];
  const after = open + 1 + ws.length;
  if (t[after] !== '}') return t.slice(0, open + 1) + ws + member + ',' + t.slice(open + 1);
  // an object with no member: on one line it stays on one line, and over several lines the member gets a line of its own
  if (ws.indexOf('\n') < 0) return t.slice(0, open + 1) + ' ' + member + ' ' + t.slice(after);
  const nl = ws.indexOf('\r\n') >= 0 ? '\r\n' : '\n', indent = ws.slice(ws.lastIndexOf('\n') + 1);
  return t.slice(0, open + 1) + nl + indent + '  ' + member + nl + indent + t.slice(after);
}
// The text of a settings file that has no such key, with the variable added under "env", with an empty value, in one line
function withEffortOff(s) {
  const open = s.text.search(/\S/);
  const env = jsonMembers(s.text, open).filter(function (m) { return m.key === 'env'; }).pop();
  return env ? putMemberFirst(s.text, env.s, '"' + EFFORT_VAR + '": ""') : putMemberFirst(s.text, open, '"env": { "' + EFFORT_VAR + '": "" }');
}
// Does this folder hold nothing but what Kavana keeps in its own folder: Kavana files, decisions files (.md) and, at its
// top, the mapping? Anything else in it, at any depth, may be code.
function holdsOnlyKavana(dir, below) {
  return fs.readdirSync(dir, { withFileTypes: true }).every(function (e) {
    if (e.isDirectory()) return holdsOnlyKavana(path.join(dir, e.name), true);
    return e.isFile() && (/\.kav$/.test(e.name) || /\.md$/i.test(e.name) || (!below && e.name === MAP_FILE));
  });
}
// What init is about to write in a project of existing code: each only when it has to change. A folder ends in a separator.
function initPaths(root, settings, there) {
  const paths = [], sf = path.join(root, 'kavana.json'), src = path.join(root, settings.source), gi = path.join(root, '.gitignore');
  if (!there) paths.push(sf);
  if (!fs.existsSync(src)) paths.push(src + path.sep);
  const old = isFile(gi) ? fs.readFileSync(gi, 'utf8') : null;
  if (ignoreText(old, settings, '.') !== old) paths.push(gi);
  const cs = claudeSettings(root);
  if (!cs.there || (!cs.why && !cs.has)) paths.push(cs.file);
  return paths;
}
// R15: the tests of a project are no part of the product, and M5 would refuse an insert in a test as setup, so init
// --existing puts them into "leave": each folder of tests down to the third level whole, elsewhere each file of tests.
const TEST_FOLDERS = ['test', 'tests', '__tests__', 'spec', 'e2e'];
const TEST_FILE = /^test_|_test\.|\.test\.|\.spec\.|^conftest\.py$/;
function testsOf(root, source) {
  const found = [];
  const walk = function (dir, rel, level) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const r = rel ? rel + '/' + e.name : e.name;
      if (!e.isDirectory()) { if (TEST_FILE.test(e.name)) found.push(r); continue; }
      if (e.name[0] === '.' || NOT_DESCRIBED.indexOf(e.name) >= 0 || r === source) continue;
      if (level <= 3 && TEST_FOLDERS.indexOf(e.name) >= 0) found.push(r + '/');
      else walk(path.join(dir, e.name), r, level + 1);
    }
  };
  walk(root, '', 1);
  return found.sort();
}
// R20, R29: what .gitignore leaves out and is there goes into "leave" too: it is not in the repository, and it may hold
// secrets. It is read as git reads it, for what is simple: a name with no / in it is looked for in every folder, one with a
// / counts from the folder of its .gitignore, the .gitignore of a folder holds for what is below it, a * may stand in the
// last part, and a path that a ! line names stays. unknown: the lines that are not followed. What is never read anyway, and
// what holds no code and was not named with its path, is not listed.
function ignoreRules(file, folder, unknown) {
  const rules = [];
  fs.readFileSync(file, 'utf8').split('\n').forEach(function (line) {
    let t = line.replace(/^\uFEFF/, '').trim();
    if (!t || t[0] === '#') return;
    if (/\*\*|\?|\[|\*.*\/./.test(t)) { unknown.push((folder ? folder + '/.gitignore: ' : '') + t); return; }
    const keep = t[0] === '!';
    if (keep) t = t.slice(1);
    const onlyFolder = /\/$/.test(t);
    t = t.replace(/\/+$/, '');
    const anchored = t.indexOf('/') >= 0;
    t = t.replace(/^\/+/, '');
    if (!t) return;
    const pattern = new RegExp('^' + t.split('*').map(function (x) { return x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('[^/]*') + '$');
    rules.push({ folder: folder, keep: keep, onlyFolder: onlyFolder, anchored: anchored, plain: t.indexOf('*') < 0, pattern: pattern });
  });
  return rules;
}
// the last rule that names the file or folder r, or null
function ruleFor(rules, r, name, isDir) {
  for (let i = rules.length - 1; i >= 0; i--) {
    const x = rules[i];
    if ((x.onlyFolder && !isDir) || (x.folder && r.indexOf(x.folder + '/') !== 0)) continue;
    if (x.pattern.test(x.anchored ? r.slice(x.folder ? x.folder.length + 1 : 0) : name)) return x;
  }
  return null;
}
function holdsCode(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).some(function (e) {
    if (e.isDirectory()) return e.name[0] !== '.' && NOT_DESCRIBED.indexOf(e.name) < 0 && holdsCode(path.join(dir, e.name));
    return e.isFile() && fileKind(e.name) === 'code';
  });
}
// tests: what is left out already, and is not walked. Returns { found, unknown }.
function ignoredOf(root, source, tests) {
  const found = [], unknown = [];
  let order = 0;   // the order of the lines of .gitignore, so that what one line names stands together
  const walk = function (dir, rel, above) {
    const gi = path.join(dir, '.gitignore');
    let rules = above;
    if (isFile(gi)) rules = above.concat(ignoreRules(gi, rel, unknown).map(function (x) { x.order = order++; return x; }));
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const r = rel ? rel + '/' + e.name : e.name, isDir = e.isDirectory(), full = path.join(dir, e.name);
      if ((!isDir && !e.isFile()) || (isDir && (e.name[0] === '.' || NOT_DESCRIBED.indexOf(e.name) >= 0 || r === source))) continue;
      const entry = isDir ? r + '/' : r;
      if (tests.indexOf(entry) >= 0) continue;
      const rule = ruleFor(rules, r, e.name, isDir);
      if (rule && !rule.keep) {
        const named = rule.anchored && rule.plain;
        if (fileKind(r) !== 'secret' && (named || (isDir ? holdsCode(full) : fileKind(r) === 'code'))) found.push({ entry: entry, order: rule.order });
        continue;
      }
      if (isDir) walk(full, r, rules);
    }
  };
  walk(root, '', []);
  return { found: found.sort(function (a, b) { return a.order - b.order || (a.entry < b.entry ? -1 : 1); }).map(function (x) { return x.entry; }), unknown: unknown };
}
// A new project: its settings, the folder of the Kavana files, the .gitignore, and .claude/settings.json. Nothing that is there is overwritten.
// existing (kavana init --existing): the code is there already and Kavana describes it. Its own files go into kavana/, for src/ is usually code.
function initProject(root, existing) {
  fs.mkdirSync(root, { recursive: true });
  const sf = path.join(root, 'kavana.json'), there = fs.existsSync(sf); let settings;
  let F = null, tests = [], ignored = [], notFollowed = [];
  if (there) {
    settings = readSettings(sf, 'kavana.json');
    // --existing never takes a site that Kavana builds for code that is there already
    if (existing && settings.code !== 'existing') fail('kavana.json is already there, and it is the project of a site that Kavana builds. It was left as it is, and nothing was written. To describe existing code, use a folder that has no kavana.json.', 2);
    F = projectFolders(root, settings);
    F.holdsNoSource(isFolder(F.srcDir) ? readKavFiles(F.srcDir).map(function (x) { return x.rel; }) : []);
  }
  // --existing, before the first write: a folder kavana/ that holds other things is not taken for the folder of the Kavana files.
  const own = path.join(root, 'kavana');
  if (existing && (!F || path.relative(F.srcDir, own) === '') && fs.existsSync(own)) {
    if (!isFolder(own)) fail('kavana is already there and is not a folder, and the Kavana files need the folder kavana/. Nothing was written.');
    if (!holdsOnlyKavana(own)) fail('the folder kavana/ is already there and holds other files. Nothing was written.');
  }
  if (!there && existing) {
    tests = testsOf(root, 'kavana');
    const plain = ignoredOf(root, 'kavana', tests);
    ignored = plain.found; notFollowed = plain.unknown;
    settings = { kavana: NAME, source: 'kavana', code: 'existing', output: '.', leave: tests.concat(ignored) };
    settings.commands = [];   // the checks of the project, which run after a build (reverse-next.js)
    F = projectFolders(root, settings);   // the rules of a kavana.json that is there hold here too: kavana/ may be a link that leads elsewhere
  }
  // R14: in a project of existing code every path that init is about to write is looked at before the first write
  if (settings && settings.code === 'existing') { const no = mayWrite(root, initPaths(root, settings, there)); if (no) fail(no, 2); }
  if (there) out('kavana.json   already there, left as it is');
  else if (existing) {
    fs.writeFileSync(sf, JSON.stringify(settings, null, 2) + '\n', 'utf8');
    out('kavana.json   the settings of the project');
    out('              "code": "existing": the Kavana files describe the code that is here. Mapping it writes into no file of it');
    out('              "leave" names folders that are not described; "commands" are the checks of the project itself');
    const listed = function (head, names) { if (names.length) out('              ' + head + '\n' + names.map(function (x) { return '                ' + oneLine(x); }).join('\n')); };
    listed('The tests of the project are in "leave" (change the list as you like):', tests);
    listed('What .gitignore names plainly is in "leave" too:', ignored);
    if (notFollowed.length) out('              not understood in .gitignore, look yourself: ' + notFollowed.map(oneLine).join(', '));
  } else {
    settings = { kavana: NAME, source: 'src', output: 'app', repository: 'everything', compare: 'content' };
    fs.writeFileSync(sf, JSON.stringify(settings, null, 2) + '\n', 'utf8');
    out('kavana.json   the settings of the project');
    out('              "repository": "everything" puts the Kavana files, the generated code and its mapping into the repository; "kavana" puts only the Kavana files there');
    out('              "compare": "content" decides what to build by the text of every clause; "git" has the main agent look at what arrived after every pull, before anything is built');
  }
  if (!settings || typeof settings !== 'object') settings = {};
  const srcName = (typeof settings.source === 'string' && settings.source) || 'src', outName = F ? F.outName : 'app';
  if (fs.existsSync(path.join(root, srcName))) out(srcName + '/   already there');
  else { fs.mkdirSync(path.join(root, srcName), { recursive: true }); out(srcName + '/   the folder of the Kavana files'); }
  const gi = path.join(root, '.gitignore'); const old = fs.existsSync(gi) ? fs.readFileSync(gi, 'utf8') : null; const now = ignoreText(old, settings, outName);
  if (now === old) out('.gitignore   already in line with the settings');
  else { fs.writeFileSync(gi, now, 'utf8'); out('.gitignore   ' + (old === null ? 'made' : 'brought in line with the settings') + ': the working files of this machine stay out of the repository'); }
  // .claude/settings.json turns CLAUDE_CODE_EFFORT_LEVEL off for the sessions that are opened in this folder. It goes into the repository.
  const cs = claudeSettings(root); let session = false;
  if (!cs.there) {
    fs.mkdirSync(path.dirname(cs.file), { recursive: true });
    fs.writeFileSync(cs.file, '{\n  "env": {\n    "CLAUDE_CODE_EFFORT_LEVEL": ""\n  }\n}\n', 'utf8');
    out('.claude/settings.json   made: it turns CLAUDE_CODE_EFFORT_LEVEL off for the sessions that are opened in this folder, so every agent of a build runs at the effort level of its page'); session = true;
  } else if (cs.why) out('.claude/settings.json   left as it is: ' + cs.why + '. To have every agent run at the level of its page, write  "env": { "CLAUDE_CODE_EFFORT_LEVEL": "" }  into it');
  else if (!cs.has) {
    fs.writeFileSync(cs.file, (cs.bom ? BOM : '') + withEffortOff(cs), 'utf8');
    out('.claude/settings.json   one line added: CLAUDE_CODE_EFFORT_LEVEL with an empty value, under "env". The rest of the file is as it was'); session = true;
  }
  else if (effortIsOff(cs.value)) out('.claude/settings.json   already turns CLAUDE_CODE_EFFORT_LEVEL off');
  else out('.claude/settings.json   sets CLAUDE_CODE_EFFORT_LEVEL to ' + oneLine(JSON.stringify(typeof cs.value === 'string' ? cs.value : JSON.stringify(cs.value))) + ': left as it is. Whoever wrote it there chose it: every agent of a build here runs at that level, and not at the level of its page');
  if (session) out('A settings file is read when a session starts: open a new session in this folder.');
  out('');
  out(settings.code === 'existing' ? 'Next: run  kavana next' : 'Next: write the Kavana files into ' + srcName + '/, and run  kavana next');
}

// The answer of an agent: a file, or - for standard input. One line when the file is not there.
function readAnswer(src) {
  if (src === '-') return fs.readFileSync(0, 'utf8');
  if (!fs.existsSync(src) || !fs.statSync(src).isFile()) fail('the answer file was not found: ' + src + '. Give the file that holds the answer of the agent, or - to read the answer from standard input.');
  const x = readText(src);
  if (x.bad) fail('the answer file ' + src + ' is not saved as UTF-8 (' + x.bad + '). Save it as UTF-8.');
  return x.text;
}

// ---------------------------------------------------------------- a project of existing code: its files and its mapping (10.4)
// the folders whose files are not described, besides those whose name starts with a dot
const NOT_DESCRIBED = ['node_modules', 'dist', 'build', 'bin', 'obj', 'vendor', '__pycache__', 'venv'];
const BIG_FILE = 1024 * 1024;
// R21: how a file of the code is read, by every part of the tool: { text }, with bytewise when it is neither UTF-8 nor
// UTF-16 with its mark, or {} when it cannot be read as text. A mark of UTF-16 at its start: UTF-16, little or big end
// first. A NUL byte: no text. Else UTF-8, or else one byte a character, so that the patterns still work.
function codeText(b) {
  const big = b[0] === 0xfe && b[1] === 0xff;
  if (big || (b[0] === 0xff && b[1] === 0xfe)) {
    const body = Buffer.from(b.subarray(2, b.length - b.length % 2));
    const text = (big ? body.swap16() : body).toString('utf16le');
    return text.indexOf('\u0000') >= 0 ? {} : { text: text };
  }
  if (b.indexOf(0) >= 0) return {};
  try { return { text: new TextDecoder('utf-8', { fatal: true }).decode(b) }; }
  catch (e) { return { text: b.toString('latin1', b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf ? 3 : 0), bytewise: true }; }
}
// The files of the code that are in scope: { texts: { path: text }, secret, leftOut, notRead, unreadable, bytewise }, each
// by its path from the folder of the project. A file that may hold secrets is never opened: secret names those. unreadable
// names the files that are no text, and bytewise those that are read one byte a character. leftOut counts the other files of
// the folders that are walked and that are not read (another kind, a link, too big, named in "leave"), and notRead, R47,
// names by kind those of them that are not passed over in silence and not named in "leave".
function codeInScope(P) {
  const texts = nameMap(), secret = [], unreadable = [], bytewise = [], other = [];
  let leftOut = 0;
  const leave = (P.settings.leave || []).map(function (x) { return slash(x).replace(/^(\.?\/)+|\/+$/g, ''); });
  const source = slash(path.relative(path.resolve(P.root), P.srcDir));
  const walk = function (dir, rel) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const r = rel ? rel + '/' + e.name : e.name, full = path.join(dir, e.name);
      if (e.isDirectory()) { if (e.name[0] !== '.' && NOT_DESCRIBED.indexOf(e.name) < 0 && r !== source && leave.indexOf(r) < 0) walk(full, r); continue; }
      if (leave.indexOf(r) >= 0) { leftOut++; continue; }
      if (!e.isFile()) { leftOut++; other.push(r); continue; }   // a link is neither a folder nor a file here
      const kind = fileKind(r);
      if (kind === 'secret') secret.push(r);
      else if (kind !== 'code' || fs.statSync(full).size > BIG_FILE) { leftOut++; other.push(r); }
      else {
        const got = codeText(fs.readFileSync(full));
        if (got.text === undefined) unreadable.push(r);
        else { texts[r] = got.text; if (got.bytewise) bytewise.push(r); }
      }
    }
  };
  walk(P.root, '');
  return { texts: texts, secret: secret.sort(), leftOut: leftOut, notRead: unreadByKind(other), unreadable: unreadable.sort(), bytewise: bytewise.sort() };
}
// a Kavana file by its path from the folder of the project
function kavFromRoot(P, name) { return slash(path.relative(path.resolve(P.root), path.join(P.srcDir, name))); }
// the errors of stage 1, one line each, as check prints them
function stageOneLines(P) {
  const A = P.A, errors = [];
  A.order.forEach(function (f) {
    A.files[f].diags.forEach(function (d) {
      if (d.sev !== 'error' || isUnclear(d)) return;
      const lc = lineCol(A.files[f].text, d.s);
      errors.push(kavFromRoot(P, f) + ':' + lc.line + ':' + lc.col + '  error ' + d.code + '  ' + oneLine(d.msg));
    });
  });
  return errors;
}
// the rules on the places of places.json or of the mapping: M1, the errors of stage 1 as check prints them, and M2 to M6.
// A description whose human line is "to map" or empty was not written yet: the outline leaves "to map", and both count with the errors.
function reportMapping(P, record, scope) {
  const A = P.A, errors = stageOneLines(P), kav = nameMap();
  // an empty description too: nobody can review it, and nothing is recorded with one
  A.words.filter(function (w) { return wordsLine(w.node, 'human') === 'to map' || ((w.state === 'pending' || w.state === 'missing') && !wordsLine(w.node, 'human').trim()); })
    .sort(function (a, b) { return (A.order.indexOf(a.file) - A.order.indexOf(b.file)) || (a.node.s - b.node.s); })
    .forEach(function (w) {
      const lc = lineCol(A.files[w.file].text, w.node.s);
      errors.push(kavFromRoot(P, w.file) + ':' + lc.line + ':' + lc.col + '  nobody described this yet');
    });
  Object.keys(P.files).forEach(function (n) { kav[kavFromRoot(P, n)] = P.files[n]; });
  return checkMapping(A, scope.texts, record, { errors: errors, kav: kav, secretFiles: scope.secret, filesLeftOut: scope.leftOut, notRead: scope.notRead, unreadable: scope.unreadable, bytewise: scope.bytewise });
}
function printMapping(report, json) {
  if (json) out(jsonText(report, null, 2)); else mappingLines(report).forEach(out);
  if (!report.ok) process.exitCode = 1;
}
// .kavana/places.json, the places that are not recorded yet, or null when there is none
function readPlaces(P) {
  const f = P.statePath('places.json');
  if (!fs.existsSync(f)) return null;
  let v, bad;
  try { v = JSON.parse(fs.readFileSync(f, 'utf8')); bad = placesProblem(v, false); } catch (e) { if (!(e instanceof SyntaxError)) throw e; bad = 'it is not valid JSON'; }
  if (bad) fail('.kavana/places.json is not as the tool writes it: ' + bad + '. Run  kavana places <answer.json>  again. Nothing was done.');
  return v;
}
// the places that are not recorded yet, or else those of the mapping
function placesToCheck(P) {
  let record = readPlaces(P);
  if (!record && P.map) {
    const clauses = nameMap();
    Object.keys(P.map.clauses).forEach(function (ad) { clauses[ad] = P.map.clauses[ad].places || []; });
    record = { clauses: clauses, left: P.map.left, gaps: P.map.gaps, files: P.map.files };
  }
  if (!record) fail('nothing is mapped yet: run  kavana places <answer.json>', 2);
  return record;
}
// checks the places that are not recorded yet, or else the mapping
function verifyExisting(P, opts) {
  printMapping(reportMapping(P, placesToCheck(P), codeInScope(P)), opts.json);
}
// writes the mapping from .kavana/places.json, and nothing into the code
function recordExisting(P, opts) {
  if (opts.force || opts['accept-touched']) fail('kavana record takes no --force and no --accept-touched in a project that describes existing code. Nothing was recorded.', 2);
  const A = P.A;
  if (libraryAlone(A)) fail('this folder holds the library ' + libraryAlone(A) + '. ' + LIBRARY_ALONE + ' Nothing was recorded.', 2);
  // R14: every file that the command writes or deletes, before the first of them
  P.mustWrite(P.ignorePaths().concat(recordPaths(P)));
  const record = readPlaces(P);
  if (!record) fail('there is nothing to record: run  kavana places <answer.json>  first. Nothing was recorded.', 2);
  const g = reviewGate(A, P.review);
  if (!g.ok) fail((g.errors ? 'stage 1 has errors' : gateLine(g, true)) + '. Nothing was recorded.', 2);
  const scope = codeInScope(P), report = reportMapping(P, record, scope);
  if (!report.ok) fail('the mapping has ' + report.problems + ' problem(s). Run  kavana verify  to see them. Nothing was recorded.', 2);
  P.ensureIgnore();
  const map = existingMapping(A, scope.texts, record);
  writeRecord(P, map, opts);
  out('recorded ' + A.units.filter(isBuilt).length + ' units · ' + placedClauses(map) + ' clauses with places · the mapping: ' + mapName(P));
}
// The mapping of existing code, what this machine keeps of it, and no places that wait any more: kavana record, and the
// last step of kavana next. The caller looked at every path first (R14).
function writeRecord(P, map, opts) {
  fs.writeFileSync(P.mapFile, existingMappingText(map), 'utf8');
  // in the order of the source, which the mapping does not keep and a later run needs to see lines that changed places (R48)
  const texts = {};
  P.A.units.filter(isBuilt).forEach(function (u) {
    u.clauses.forEach(function (c) { const ad = u.id + '/' + c.key; if (map.clauses[ad]) texts[ad] = { source: map.clauses[ad].source, text: c.text }; });
  });
  Object.keys(map.clauses).sort().forEach(function (ad) { if (!texts[ad]) texts[ad] = { source: map.clauses[ad].source, text: '' }; });
  P.writeState('built-source.json', texts);
  P.writeState('local.json', localRecord(P, opts));
  fs.rmSync(P.statePath('places.json'), { force: true });
}
function recordPaths(P) { return ['built-source.json', 'local.json', 'places.json'].map(P.statePath).concat(P.mapFile); }
function placedClauses(map) { return Object.keys(map.clauses).filter(function (ad) { return !!map.clauses[ad].places; }).length; }
function mapName(P) { return slash(path.relative(path.resolve(P.root), P.mapFile)); }

// ---------------------------------------------------------------- commands
// A project that describes existing code is never built, and these commands build or prepare a build.
function refuseForExisting(P, cmd) {
  if (P.existing) fail('kavana ' + cmd + ' is for a project that Kavana builds. This one describes existing code. Nothing was done.', 2);
}
const ENTRY_FOR_EXISTING = 'This project describes existing code. Kavana did not build it and did not check its protections: the scan for injections, the parameters of queries and the sign-in.';
const COMMANDS = {
  check: function (P, args, opts) {
    const A = P.A;
    // decision 39: what is wrong in the setting of the agents stands above everything else that check prints, and its exit code is 1.
    // With the option for data the data stays what it was, and the faults go to the error output.
    const agentFaults = agentSettings(P.settings).faults;
    agentFaults.forEach(function (f) { if (opts.json) console.error(f); else out(f); });
    if (agentFaults.length) process.exitCode = 1;
    if (opts.json) { out(jsonText(A.order.reduce(function (all, f) { return all.concat(A.files[f].diags.map(function (d) { const lc = heLineCol(A.files[f], d); return { file: f, line: lc.line, col: lc.col, severity: d.sev, code: d.code, message: d.msg }; })); }, []), null, 2)); }   // hebrew
    else {
      diagLines(A, opts.all ? null : ['error', 'warning', 'info']).forEach(out);
      const unclear = count(A, 'unclear');
      out(A.units.length + ' units · ' + count(A, 'error') + ' errors · ' + count(A, 'warning') + ' warnings · ' + count(A, 'info') + ' waiting for review' + (unclear ? ' · ' + unclear + ' unclear' : ''));
      heSayNames(P, diagLines(A, opts.all ? null : ['error', 'warning', 'info']));   // hebrew
    }
    const g = reviewGate(A, P.review);
    if (g.errors) process.exitCode = 1;
  },
  review: function (P, args, opts) {
    const sub = args[0]; const A = P.A;
    const g = reviewGate(A, P.review);
    if (sub === 'request') {
      if (g.errors) { diagLines(A, ['error']).forEach(function (l) { console.error(l); }); fail('stage 1 has ' + g.errors + ' error(s). The agent only reviews a source that checks.'); }
      // After the first review, a request is about what changed since. --all asks for the whole project again.
      const replies = (P.review && P.review.replies) || {};
      out(heReviewRequest(P, P.existing ? reviewRequestExisting(A, P.review, replies, null, !!opts.all) : reviewRequest(A, P.review, replies, !!opts.all)));   // hebrew
    } else if (sub === 'apply') {
      if (g.errors) fail('stage 1 has ' + g.errors + ' error(s). Fix the source first.');
      const src = args[1]; if (!src) fail('usage: kavana review apply <answer.json>   (use - to read from standard input)');
      const raw = readAnswer(src);
      const parsed = parseReviewAnswer(raw); if (parsed.error) fail(parsed.error);
      const not = P.existing ? reviewProblemExisting(parsed.value) : null; if (not) fail('the answer was not applied: ' + not + '. Nothing was written.');
      const res = applyReviewAnswer(A, parsed.value, isoToday(opts), P.review, (P.review && P.review.replies) || {}, !!opts.all); if (res.error) fail(res.error);
      P.mustWrite(P.sourcePaths(res.edits).concat(P.statePath('review.json')));
      const A2 = res.edits.length ? P.writeSource(res.edits) : A;
      const review = stampReview(A2, res.review); review.replies = {};
      P.writeState('review.json', review);
      out(writtenText(res) + ' written into the source · ' + review.findings.length + ' finding(s) · verdict: ' + review.verdict);
      if (review.about) out('this review was about ' + review.about.places.length + ' place(s) that changed · ' + review.about.kept + ' earlier finding(s) stand as they were');
      // what the reviewer wrote anew in descriptions that had their intent
      res.fixed.forEach(function (f) { out('  ' + f.at + ': ' + (f.kind === 'intent' ? 'its intent line was written anew' : f.was.length ? f.was.length + ' decision(s) corrected or deleted' : 'its agent lines were given anew') + (f.file ? ', and its decisions are now in the file ' + oneLine(f.file) : '')); });
      res.notes.forEach(function (n) { out('note: ' + oneLine(n)); });
      const g2 = reviewGate(A2, review);
      out(gateLine(g2, P.existing));
      if (!g2.ok) process.exitCode = 2;
    } else if (sub === 'status') {
      out(gateLine(g, P.existing));
      if (P.earlier && P.earlier.review) out('  the review that is saved is not used: ' + EARLIER);
      if (P.review && P.review.about) out('  the last review was about ' + P.review.about.places.length + ' place(s) that changed; ' + P.review.about.kept + ' earlier finding(s) stand as they were');
      pendingDescriptions(A).forEach(function (d) { out('  waiting  ' + d.id + '  ' + d.file + ':' + d.line + '  ' + d.address + '  ' + oneLine(JSON.stringify(d.human))); });
      waitingColumns(A).forEach(function (c) { out('  waiting  ' + c.id + '  ' + c.file + ':' + c.line + '  ' + c.address + '  no pattern yet'); });
      A.words.filter(function (w) { return w.state === 'unclear'; }).forEach(function (w) { const lead = '  unclear  ' + w.file + ':' + lineCol(A.files[w.file].text, w.node.s).line + '  ' + oneLine(JSON.stringify(wordsLine(w.node, 'human'))) + '  -> '; out(lead + hang(wordsLine(w.node, 'unclear'), lead.length)); });
      A.words.filter(function (w) { return w.state === 'long'; }).forEach(function (w) { const ad = addressAt(A, w.file, w.node.s); out('  too long  ' + w.file + ':' + lineCol(A.files[w.file].text, w.node.s).line + '  ' + (ad ? ad.address : '') + '  ' + agentLimitNotes(w.node).join('; ')); });
      ((P.review && P.review.findings) || []).forEach(function (f) {
        const st = findingState(A, f);
        const lead = '  ' + (f.level === 'blocker' ? 'blocker ' : 'question') + ' ' + f.id + '  ' + (f.at || '(no place)') + (st === 'open' ? '' : '  [' + (st === 'changed' ? 'place edited since the review' : 'place no longer exists') + ']') + '  ';
        out(lead + hang(f.message + (f.question ? ' ' + f.question : ''), lead.length));
        const r = replyOf(P.review.replies, f.id); if (r) out('           answered: ' + hang(r, 21));
      });
      if (!g.ok) process.exitCode = 2;
    } else if (sub === 'reply') {
      P.mustWrite([P.statePath('review.json')]);
      if (!P.review) fail('there is no review to answer yet');
      const f = (P.review.findings || []).find(function (x) { return x.id === args[1]; }); if (!f) fail('no finding with the id ' + args[1] + '. Ids: ' + (P.review.findings || []).map(function (x) { return x.id; }).join(', '));
      if (!args[2]) fail('usage: kavana review reply <finding id> "<your answer>"');
      P.review.replies = P.review.replies || nameMap(); P.review.replies[f.id] = args.slice(2).join(' ');
      P.writeState('review.json', P.review);
      out('answer saved for ' + f.id + '. It goes to the agent with the next review request.');
    } else fail('usage: kavana review request [--all] | apply <answer.json> [--all] | status | reply <finding id> "<answer>"');
  },
  brief: function (P, args, opts) {
    refuseForExisting(P, 'brief');
    const A = P.A;
    // a role has no builder, so it gets a brief only when it is asked for by name
    const list = args[0] ? A.units.filter(function (u) { return u.id === args[0]; }) : A.units.filter(isBuilt);
    // no unit was named, and none is built: there is no brief to write, and nothing is written (with --write too)
    if (!list.length && !args[0]) return out(A.units.length
      ? 'There is no brief to write: the source declares only roles (' + A.units.map(function (u) { return u.id; }).join(', ') + '), and nothing is built for a role. kavana brief <role id>  prints what the tool knows about one.'
      : 'There is no brief to write: the source declares no unit yet.');
    if (!list.length) fail('no unit named ' + args[0] + '. Units: ' + A.units.map(function (u) { return u.id; }).join(', '));
    if (opts.write) {
      P.ensureIgnore();
      const dir = path.join(P.stateDir, 'briefs'); fs.mkdirSync(dir, { recursive: true });
      list.forEach(function (u) { fs.writeFileSync(path.join(dir, u.id.replace(/[:/]/g, '.') + '.md'), heEnd(P, heBrief(P, u, A), [u]) + '\n', 'utf8'); });   // hebrew
      out(list.length + ' brief(s) written to .kavana/briefs/');
    } else out(list.map(function (u) { return heEnd(P, heBrief(P, u, A), [u]); }).join('\n\n----------------------------------------------------------------\n\n'));   // hebrew
  },
  plan: function (P, args, opts) {
    refuseForExisting(P, 'plan');
    const A = P.A; const g = reviewGate(A, P.review);
    if (libraryAlone(A)) {
      const says = 'This folder holds the library ' + libraryAlone(A) + '. ' + LIBRARY_ALONE;
      // whoever asked for JSON gets JSON: the same sentence as a note, and a plan with nothing in it
      return out(opts.json ? jsonText({ library: libraryAlone(A), gate: { status: g.status, ok: g.ok, text: g.text }, notes: [says], items: [], recheck: [] }, null, 2) : says);
    }
    P.ensureIgnore(); P.refreshTexts();
    // By content: the text of every clause against what the mapping says it was built from.
    const plan = computePlan(A, P.built);
    const text = heItemText(P.he, workOrder(plan, A, P.review));   // hebrew
    const notes = []; const moved = movedSince(P);
    if (P.earlier) notes.push(EARLIER);
    if (signInPages(A).length) notes.push(SIGN_IN_NOT_BUILT + ' Asked for by: ' + signInPages(A).map(function (p) { return 'page:' + p.name; }).join(', ') + '. kavana next stops before the review and says so.');
    if (moved) notes.push('the repository moved since the last build on this machine (' + moved.was.slice(0, 10) + ' → ' + moved.now.slice(0, 10) + '), and this project decides by git what to build: kavana next asks the main agent to look at what arrived, before anything is built.');
    if (commitUnknown(P)) notes.push(commitUnknown(P));
    if (opts.json) out(jsonText({ gate: { status: g.status, ok: g.ok, text: g.text }, notes: notes, first: plan.first, retarget: plan.retarget, untouched: plan.untouched,
      items: plan.items.map(function (i) { return { id: i.id, change: i.change, contractChanged: !!i.contractChanged, effort: i.unit ? effortOf(i.unit, P.review).level : null, clauses: (i.clauses || []).map(function (c) { return { op: c.op, key: c.key }; }) }; }),
      recheck: plan.ripple.map(function (r) { return { id: r.id, because: r.because }; }) }, null, 2));
    else { if (!g.ok) out('NOT READY TO BUILD: ' + (g.errors ? 'stage 1 has errors' : gateLine(g)) + '\n'); notes.forEach(function (n) { out('NOTE: ' + n + '\n'); }); out(text); }
    fs.mkdirSync(P.stateDir, { recursive: true }); fs.writeFileSync(path.join(P.stateDir, 'plan.md'), text + '\n', 'utf8');
    if (!g.ok) process.exitCode = 2;
  },
  // Stage 5, the part of the tool: everything about the built code that can be told without a model.
  verify: function (P, args, opts) {
    if (opts.sheets) {
      if (!P.existing) fail('kavana verify --sheets is for a project that describes existing code. Nothing was done.', 2);
      return writeSheets(P, opts);
    }
    if (P.existing) return verifyExisting(P, opts);
    // decision 29: while a build is under way, the build puts back what changed since it started. Code of a clause
    // that the user opened for this build is named by its work order.
    const B = loadBuild(P);
    const v = verifyProject(P, P.A, opts, P.built && Object.keys(B.allowed).length ? planWithAllowed(computePlan(P.A, P.built), P.A, B.allowed) : undefined);
    if (!v) fail('nothing was built yet: there is no code in ' + P.outName + '/', 2);
    const since = (v.res.touched || []).filter(function (t) { return changedSinceStart(B, t, v); }).length;
    if (since) v.res.notes.push('a build is under way: ' + since + ' of these pieces of code changed since it started. The next step of the build (kavana next) puts such code back exactly as it was.');
    if (opts.json) out(jsonText({ ok: v.res.ok, clean: v.res.clean, problems: v.res.problems, touched: v.res.touched, values: v.res.values, notes: v.res.notes, units: v.res.units }, null, 2));
    else {
      const withCode = Object.keys(v.scan).filter(function (f) { return v.scan[f].tags; });
      out('stage 5: ' + withCode.length + ' files with code, of ' + Object.keys(v.res.units).length + ' units' + (v.T.profile ? ' · technology guide: ' + v.T.profile.id : ' · no technology guide for this project: only the tags were read'));
      out(verifyText(v.res, { profile: v.T.profile, template: v.T.hashes }));
    }
    if (!v.res.clean) process.exitCode = 1;
  },
  record: function (P, args, opts) {
    if (P.existing) return recordExisting(P, opts);
    const A = P.A; const g = reviewGate(A, P.review);
    if (libraryAlone(A)) fail('this folder holds the library ' + libraryAlone(A) + '. ' + LIBRARY_ALONE + ' Nothing was recorded.', 2);
    if (!g.ok && !opts.force) fail((g.errors ? 'stage 1 has errors' : gateLine(g)) + '. Nothing was recorded.', 2);
    // With built code in the project, stage 5 comes before stage 6: the record never says "built" about code that
    // does not match the source.
    const v = verifyProject(P, A, opts);
    // A record says what was built, so a unit whose code is not in the output folder is never recorded: --force
    // passes over a stage that does not pass, and not over this.
    const without = unitsWithoutCode(A, v ? v.scan : {}, v ? v.T.profile : technologyOf(A, opts).profile);
    if (without.length) {
      const one = without.length === 1;
      fail('the code of ' + (one ? '1 unit' : without.length + ' units') + ' is not in ' + P.outName + '/: ' + without.slice(0, 12).join(', ') + (without.length > 12 ? ' and ' + (without.length - 12) + ' more' : '')
        + '. A record says what was built, so there is nothing to record for ' + (one ? 'it' : 'them') + '. Build first:  kavana next. Nothing was recorded.', 2);
    }
    if (v && !opts.force) {
      if (!v.res.ok) fail('stage 5 does not pass: ' + v.res.problems.length + ' problem(s) in the generated code. Run  kavana verify  to see them. Nothing was recorded.', 2);
      if (v.res.touched && v.res.touched.length && !opts['accept-touched']) fail('stage 5: ' + v.res.touched.length + ' piece(s) of code were touched that the work order does not name. Run  kavana verify  to see them. After they were checked, record with --accept-touched. Nothing was recorded.', 2);
    }
    P.ensureIgnore();
    const rec = recordBuild(P, A, v, null, opts);
    out('recorded ' + A.units.filter(isBuilt).length + ' units · source ' + projectFingerprint(A) + (v ? ' · the code of ' + Object.keys(v.res.code.clauses).length + ' clauses' : '') + ' · the mapping: ' + P.outName + '/' + MAP_FILE);
    if (rec.replaced) out(REPLACED);
  },
  // a project of existing code only: the answers of the mappers become places, and the rules are checked
  places: function (P, args) {
    if (!P.existing) fail('kavana places is for a project that describes existing code. Nothing was done.', 2);
    if (!args.length) fail('usage: kavana places <answer.json>…   (use - to read from standard input)');
    const answers = args.map(function (src) {
      const got = parseMapAnswer(readAnswer(src));
      if (got.error) fail((src === '-' ? 'standard input' : src) + ': ' + got.error + '. Nothing was written.');
      return got.value;
    });
    const scope = codeInScope(P), record = placesOfAnswer(scope.texts, joinAnswers(answers));
    P.writeState('places.json', record);
    printMapping(reportMapping(P, record, scope));
  },
  map: function (P, args, opts) {
    const A = P.A; const m = buildMap(A); const loose = mapNotes(A);
    if (opts.json) return out(jsonText({ nodes: m.nodes, edges: m.edges, looseEnds: loose }, null, 2));
    const WORD = { shows: 'shows', signals: 'sends signals to', calls: 'calls', writes: 'adds rows to', reads: 'shows the rows of' };
    ['page', 'webpart', 'function', 'service', 'table'].forEach(function (k) { const ns = m.nodes.filter(function (n) { return n.kind === k; }); if (ns.length) out(oneLine(k + 's: ' + ns.map(function (n) { return n.label + (n.sub ? (n.sub.charAt(0) === '(' ? n.sub : ' (' + n.sub + ')') : ''); }).join(', '))); });
    out('');
    m.edges.forEach(function (e) { out(oneLine(e.from + '  ' + (WORD[e.kind] || e.kind) + '  ' + e.to + (e.label ? '   [' + e.label + ']' : ''))); });
    if (loose.length) { out('\nloose ends:'); loose.forEach(function (x) { out(oneLine('  ' + x.at + ': ' + x.text)); }); }
  },
  // With errors in the source the list may be wrong, so the command says that before the list and fails (ט37).
  entry: function (P) {
    if (P.existing) out(ENTRY_FOR_EXISTING + '\n');
    const caution = entryCaution(P.A);
    if (caution) out(caution + '\n');
    out(entryPointsText(P.A));
    if (caution) process.exitCode = 1;
  },
  explain: function (P, args, opts) {
    const A = P.A; const m = /^(.*?):(\d+)(?::(\d+))?$/.exec(args[0] || '');
    let ad = null, ex = null;
    if (m && Object.prototype.hasOwnProperty.call(A.files, m[1])) {   // a file called constructor is no file of the project
      const text = A.files[m[1]].text; const lines = text.split('\n'); const ln = Math.min(+m[2], lines.length);
      let off = 0; for (let i = 0; i < ln - 1; i++) off += lines[i].length + 1;
      off += m[3] ? Math.max(0, +m[3] - 1) : /^\s*/.exec(lines[ln - 1] || '')[0].length;
      ex = explainAt(A, m[1], off); ad = ex ? ex.address : null;
    } else if (args[0] && fingerprintOf(A, args[0]) !== null) {
      const loc = locate(A, args[0]); ex = explainAt(A, loc.file, loc.s); ad = args[0];
    } else fail('usage: kavana explain <file>:<line>   or   kavana explain <address>\nfiles: ' + A.order.join(', '));
    if (!ad && ex && ex.unused) return out(ex.text);
    if (!ad) fail('nothing is declared at that place');
    if (opts.question) return out(explainRequest(A, ad));
    out(ad + '    ' + oneLine(ex.title));
    out('');
    out(explainShown(A, ex.text));
    [ad, ad.split('/')[0]].filter(function (x, i, a) { return a.indexOf(x) === i && P.notes[x]; }).forEach(function (x) {
      const n = P.notes[x]; const st = noteState(A, x, n);
      out('\nnote (' + (n.date || 'no date') + ', ' + (st === 'fresh' ? 'up to date' : st === 'stale' ? 'written before this place changed: ask again' : 'its place no longer exists') + ')' + (x === ad ? '' : ' about the whole ' + x.split(':')[0]) + ':');
      out(hang(n.text, 4));   // a note is the text of an agent: its lines stand deeper than the lines of the tool
    });
  },
  note: function (P, args, opts) {
    const A = P.A; const ad = args[0]; const text = args.slice(1).join(' ').trim();
    if (!ad || !text) fail('usage: kavana note <address> "<the explanation>"');
    const fp = fingerprintOf(A, ad); if (fp === null) fail('no such place: ' + ad + '. Use  kavana explain <file>:<line>  to get the address of a line.');
    P.notes[ad] = { by: opts.by || 'agent', date: isoToday(opts), fingerprint: fp, text: text };
    P.writeState('notes.json', { version: 1, notes: P.notes });
    out('note saved for ' + ad + ', dated ' + P.notes[ad].date);
  },
  notes: function (P) {
    const A = P.A; const keys = Object.keys(P.notes);
    if (!keys.length) return out('no notes yet');
    keys.forEach(function (ad) { const n = P.notes[ad]; const st = noteState(A, ad, n); const lead = (st === 'fresh' ? 'fresh' : st === 'stale' ? 'STALE' : 'GONE ') + '  ' + (n.date || '          ') + '  ' + ad + '  '; out(lead + hang(n.text.length > 90 ? n.text.slice(0, 90) + '…' : n.text, lead.length)); });
  },
  decide: function (P, args, opts) {
    refuseForExisting(P, 'decide');
    args = heDecided(P, args, opts.set);   // hebrew: "Hebrew == English", the Hebrew goes into the source
    const A = P.A; const ad = args[0]; const text = args.slice(1).join(' ').trim();
    if (!ad || !text) fail('usage: kavana decide <address> "<what was decided>"\n       kavana decide <address> --set "<line>" ["<line>" ["<line>"]]     the agent lines of that description, given anew');
    // exit code 3: the decision was refused because there is no room for it, or because it is too long
    const d = opts.set ? decisionSetEdit(A, ad, args.slice(1)) : decisionEdit(A, ad, text);
    if (d.error && d.bare && !opts.set) {
      // Decision 29: the builder of another unit said that code of this clause has to change too, and the user said
      // yes. The clause has no description, so the yes is recorded for this build, and nothing is written into the source.
      const B = loadBuild(P);
      const waits = fs.existsSync(path.join(P.stateDir, 'build.json')) && Object.keys(B.units).some(function (id) { return !!B.units[id].problem; });
      if (!waits) fail(d.error);
      const a = allowedPlace(A, ad, text); if (a.error) fail(a.error, a.why ? 3 : 1);
      B.allowed[ad] = a.text;
      const st = B.units[a.u.id]; if (st) { st.built = false; st.asked = false; } delete B.checked[a.u.id];
      P.writeState('build.json', B);
      return out('recorded for this build: the code of ' + ad + ' may change. ' + a.u.id + ' joins the work order with that clause, and the end of the build names it. Nothing was written into the source: this clause has no description.');
    }
    if (d.error) fail(d.error, d.why ? 3 : 1);
    const before = JSON.stringify(P.review);
    const A2 = P.writeSource([d.edit]);
    const errs = count(A2, 'error') - count(A, 'error');
    // A builder's decision is part of the build, not an edit by the human. If the review matched the source
    // a moment ago, it still does: otherwise every decision would send the whole project to review again.
    const review = reviewAfterDecision(A, A2, P.review, d.unit, d.key);
    if (review && JSON.stringify(review) !== before) P.writeState('review.json', review);
    const warn = errs > 0 ? '   (warning: the source now has ' + errs + ' more error(s), run kavana check)' : '';
    if (opts.set) out(args.slice(1).filter(function (x) { return String(x).trim(); }).length + ' agent line(s) now stand at ' + ad + warn);
    else out('decision written into ' + (d.edit.side ? 'the decisions file ' + oneLine(d.edit.file) + ', for ' : 'an agent line of ') + ad + warn);
  },
  ide: function (P) { writeIdePages(P); },
  units: function (P) { P.A.units.forEach(function (u) { const ef = effortOf(u, P.review); out(u.id + '    ' + (isBuilt(u) ? 'effort ' + ef.level + ' (' + ef.by + ')' : 'nothing is built for a role') + '    ' + u.clauses.map(function (c) { return c.key; }).join(', ')); }); },
  // Stage 4, before the first builder: the fixed part of a project in the chosen technology.
  // The template comes from the technology guide. A file that already exists is never overwritten.
  scaffold: function (P, args) {
    refuseForExisting(P, 'scaffold');
    const from = args[0] ? path.resolve(args[0]) : null;
    if (!from || !fs.existsSync(from) || !fs.statSync(from).isDirectory()) fail('usage: kavana scaffold <template folder>   (the technology guide says where its template is)');
    // a project with no server side is not given the files of the server side; one that has it is given the files of rules and the file of entry points too
    const profile = stackProfile(P.A);
    const r = copyTemplate(from, P.outDir, templateSkip(P.A, profile));
    const rules = rulesFilesOf(P.A, profile).length + entryFilesOf(P.A, profile).length;
    const wrote = writeRulesFiles(P.A, profile, P.outDir, false).length;
    r.made += wrote; r.kept += rules - wrote;
    out(r.made + ' file(s) copied to ' + P.outName + '/' + (r.kept ? ' · ' + r.kept + ' already there, left as they are' : ''));
  },
  // decision 39: who does the work of each kind of agent. agents prints it; agents approve approves the command lines of the project on this computer.
  agents: function (P, args, opts) {
    const sub = args[0];
    if (args.length > 1 || (sub !== undefined && sub !== 'approve')) fail('usage: kavana agents   |   kavana agents approve');
    const info = { root: P.root, settings: P.settings, toolFile: TOOL_FILE, folder: realPath(P.root), commands: { agents: toolCommand(P, 'agents'), approve: toolCommand(P, 'agents approve') },
      effort: effortNote(P, effortInSession()), subagent: process.env.CLAUDE_CODE_SUBAGENT_MODEL, guard: P.mustWrite };
    const r = sub === 'approve' ? approveOutput(info) : agentsOutput(info);
    if (r.problem) fail(slash(r.file) + ' cannot be used (' + r.problem + '), and the tool does not write over it. Delete the file, or put it right, and run the command again. Nothing was approved.');
    r.lines.forEach(out);
    if (r.failed) process.exitCode = 1;
  },
  // the checks of a project of existing code: commands prints them; commands approve approves exactly the list that was shown
  commands: function (P, args) {
    if (args.length && (args[0] !== 'approve' || args.length !== 2)) fail('usage: kavana commands   |   kavana commands approve <code>');
    const list = P.settings.commands || [], folder = realPath(P.root);
    if (!P.existing) fail('"commands" of kavana.json are for a project of existing code. Nothing was done.');
    if (!list.length) return out('"commands" in kavana.json is empty: there is nothing to run or to approve.');
    const approve = toolCommand(P, 'commands approve ' + checksCode(list));
    if (!args.length) return out(list.map(shownCheck).concat(['', checksApproved(folder, list) ? 'These commands are approved on this computer.' : 'These commands are not approved on this computer. After the user said yes to exactly these: ' + approve]).join('\n'));
    if (args[1] !== checksCode(list)) fail('"commands" in kavana.json is not the list that this code was printed for. Run  kavana commands , show the user the list, and ask again. Nothing was approved.');
    const done = approveCommandLines(checksKey(folder), [JSON.stringify(list)]);
    if (done.problem) fail(slash(approvedFile()) + ' cannot be used (' + done.problem + '), and the tool does not write over it. Delete the file, or put it right, and run the command again. Nothing was approved.');
    out(['Approved on this computer, for the project folder ' + slash(folder) + ':', ''].concat(list.map(shownCheck)).join('\n'));
  },
  next: function (P, args, opts) {
    // a project of existing code has no build, it is mapped (reverse-next.js): before the settings of the agents, which can write files of agents into the project
    if (P.existing) return nextReverse(P, opts);
    if (opts.code || opts.source) fail('--code and --source are' + ' for a project of existing code, when its Kavana files and its code changed at one place. Nothing was done.');
    // decision 39, before the first step: the setting of the agents, the files of the agents of the project, the approval of the command lines
    const pre = beforeNext({ root: P.root, settings: P.settings, toolFile: TOOL_FILE, folder: realPath(P.root), commands: { next: toolCommand(P, 'next'), approve: toolCommand(P, 'agents approve') } });
    if (pre.stop) return out(pre.stop.join('\n'));
    nextStep(P, opts, pre);
  },
  hebrew: function (P, args) { heCommand(P, args); }   // hebrew
};

// ---------------------------------------------------------------- kavana next: a build, one step at a time
// The tool holds the procedure, so that the main agent does not have to. Each call does everything that needs no
// agent, no outside command and no person, and then prints the one step that does: which agents to start and the
// exact lines to give them, or the exact commands to run, or what to ask the user. It never calls a model itself.
// What it knows between calls is in .kavana/build.json, and the file is gone once the build is recorded.
function unitFileName(id) { return id.replace(/[:/]/g, '.') + '.md'; }
function loadBuild(P) {
  const f = path.join(P.stateDir, 'build.json');
  let B = null;
  if (fs.existsSync(f)) { try { B = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { B = null; } }
  // a working file that is not as the tool writes it is a file that is not there: the build starts again
  if (!B || typeof B !== 'object' || Array.isArray(B) || buildProblem(B)) B = {};
  // the names in it are those of units and of files: every table is looked up among its own names only
  ['units', 'checked', 'forced', 'allowed'].forEach(function (k) { B[k] = nameMap(B[k]); });
  if (B.start) ['files', 'clauses', 'where'].forEach(function (k) { B.start[k] = nameMap(B.start[k]); });
  if (B.renew) B.renew = nameMap(B.renew);
  ['decisions', 'refused', 'notes', 'dropped', 'deleted', 'restored'].forEach(function (k) { if (!Array.isArray(B[k])) B[k] = []; });
  return B;
}
// A builder's report:
//   FILES                              then one path on each line
//   DECISION <address>: <text>         one decision: it gets an agent line of its own
//   LINES <address>                    then one to three lines: the agent lines of that description, given anew
//   CONTRADICTION <address>: <text>    an agent line that contradicts the lines above it; the unit was built by those
//   NOTE <text>                        a remark about the brief, the guide or the tool: it stops nothing
//   PROBLEM <text>                     the unit cannot be built as the source describes it
function parseReport(text) {
  const rep = { files: [], decisions: [], lines: [], contradictions: [], notes: [], problem: '' };
  const none = function (s) { return !s || /^(none|nothing|n\/a|-+)\.?$/i.test(s); };
  let mode = '';
  // every pattern below has the s flag: a line that holds U+2028 or U+2029 is read whole (a . does not match them without it)
  String(text || '').replace(/\r\n?/g, '\n').split('\n').forEach(function (raw) {
    const t = raw.trim().replace(/^```\w*$/, '');
    if (!t) return;
    let m;
    if ((m = /^FILES\b:?\s*(.*)$/s.exec(t))) { mode = 'files'; if (!none(m[1])) rep.files.push(m[1].replace(/^`|`$/g, '')); }
    else if ((m = /^DECISION\b:?\s*(.*)$/s.exec(t))) {
      mode = 'decision';
      const d = /^(\S+?):\s+(.+)$/s.exec(m[1]);
      if (d) rep.decisions.push({ at: d[1].replace(/^`|`$/g, ''), text: d[2].trim() });
    }
    else if ((m = /^LINES\b:?\s*(.*)$/s.exec(t))) {
      const at = m[1].replace(/^`|`$/g, '').replace(/:$/, '').trim();
      mode = at ? 'lines' : ''; if (at) rep.lines.push({ at: at, lines: [] });
    }
    else if ((m = /^CONTRADICTION\b:?\s*(.*)$/s.exec(t))) {
      const d = /^(\S+?):\s+(.+)$/s.exec(m[1]);
      mode = d ? 'contradiction' : ''; if (d) rep.contradictions.push({ at: d[1].replace(/^`|`$/g, ''), text: d[2].trim() });
    }
    else if ((m = /^NOTE\b:?\s*(.*)$/s.exec(t))) { mode = none(m[1]) ? '' : 'note'; if (!none(m[1])) rep.notes.push(m[1]); }
    else if ((m = /^PROBLEM\b:?\s*(.*)$/s.exec(t))) { mode = 'problem'; if (!none(m[1])) rep.problem = m[1]; }
    else if (mode === 'files') rep.files.push(t.replace(/^[-*]\s*/, '').replace(/^`|`$/g, ''));
    else if (mode === 'lines' && rep.lines.length) rep.lines[rep.lines.length - 1].lines.push(t.replace(/^[-*]\s+/, '').replace(/^"(.*)"$/s, '$1'));
    else if (mode === 'contradiction' && rep.contradictions.length) rep.contradictions[rep.contradictions.length - 1].text += ' ' + t;
    else if (mode === 'note' && rep.notes.length) rep.notes[rep.notes.length - 1] += ' ' + t;
    else if (mode === 'problem' && rep.problem) rep.problem += ' ' + t;
    else if (mode === 'decision' && rep.decisions.length) rep.decisions[rep.decisions.length - 1].text += ' ' + t;
  });
  return rep;
}
const VERIFY_SAYS = { missing: 'this clause has no code', unknown: 'this code names a clause the source does not have', stray: 'this file has no unit in its first line', loose: 'this line is outside every clause', place: 'this code is in the wrong file', value: 'a value that the source states exactly is not in the code' };
function nextStep(P, opts, pre) {
  pre = pre || { lines: [], projects: {} };
  const dirs = { briefs: path.join(P.stateDir, 'briefs'), reports: path.join(P.stateDir, 'reports'), plans: path.join(P.stateDir, 'plans'), check: path.join(P.stateDir, 'check') };
  const requestFile = path.join(P.stateDir, 'review-request.md'), answerFile = path.join(P.stateDir, 'review-answer.json'), failedFile = path.join(P.stateDir, 'failed.txt');
  const cmd = function (rest) { return toolCommand(P, rest); };
  const again = cmd('next');
  const L = pre.lines.slice();   // what the tool wrote and removed of the files of the agents of the project, before this step
  // the agent of the project of a kind (decision 39) is named in the place of the agent of the plugin, and a line under the agents says so
  const agentOf = function (kind) { const a = pre.projects[kind]; return a ? a.name : 'kavana-' + kind; };
  const agentNotes = function (kinds) {
    const seen = [], notes = [];
    kinds.forEach(function (k) { const a = pre.projects[k]; if (a && seen.indexOf(a.name) < 0) { seen.push(a.name); notes.push(projectAgentNote(a.name, a.model, a.effort)); } });
    return notes.length ? notes.concat(['']) : [];
  };
  let A = P.A;
  const B = loadBuild(P);
  const save = function () { P.writeState('build.json', B); };
  const print = function () { out(heEnding(P, L).join('\n')); };   // hebrew: DONE and STOP name the Hebrew of their names
  const lineOf = function (file, s) { return lineCol(A.files[file].text, s).line; };
  // The steps that start agents tell the user when CLAUDE_CODE_EFFORT_LEVEL replaced the effort level of every agent. The
  // state of the build remembers it from the steps of the builders and of the checker, for the last step.
  const effortLevel = effortInSession();
  const forTheUser = function () {
    const note = effortNote(P, effortLevel);
    if (note) L.push(note);
    const model = subagentNote(process.env.CLAUDE_CODE_SUBAGENT_MODEL);   // decision 39: the same for the model of the agents
    if (model) L.push(model);
  };
  const rememberEffort = function () { if (effortLevel) B.effortReplaced = effortLevel; };
  if (opts.retry) { Object.keys(B.units).forEach(function (id) { if (B.units[id].problem || B.units[id].level > 5) delete B.units[id]; }); B.reviewFails = 0; }
  // the working files of this machine stay out of the repository, from the first one on
  P.ensureIgnore(); P.refreshTexts();
  if (P.earlier) L.push('(' + EARLIER + ')', '');
  if (commitUnknown(P)) L.push(commitUnknown(P), '');

  // ---- a project that decides by git what to build (decision 21): after a pull the main agent looks at what
  // arrived, and decides. The tool learns that something arrived from the commit alone.
  let okGiven = !!opts.ok;
  const moved = movedSince(P);
  if (P.settings.compare === 'git') {
    const now = P.head && P.head.commit;
    if (okGiven && B.waits && B.waits.what === 'arrived') { if (B.waits.commit === now) B.arrived = now; B.waits = null; okGiven = false; save(); }
    if (moved && B.arrived !== moved.now) {
      B.waits = { what: 'arrived', commit: moved.now }; save();
      const q = function (s) { return '"' + s + '"'; };
      L.push('STEP: LOOK AT WHAT ARRIVED   (this project decides by git what to build: "compare": "git" in kavana.json)');
      L.push('The last build on this machine was recorded on ' + String(P.local.date || '').slice(0, 10) + ', at commit ' + moved.was.slice(0, 10) + '.');
      L.push('The repository is now at commit ' + moved.now.slice(0, 10) + '.');
      L.push('See what arrived between the two, in the Kavana files and in the generated code. Run:', '');
      L.push('git -C ' + q(slash(P.root)) + ' status --short');
      L.push('git -C ' + q(slash(P.root)) + ' diff --stat ' + moved.was + ' ' + moved.now + ' -- ' + q(slash(path.relative(P.root, P.srcDir)) || '.') + ' ' + q(P.outName) + P.libraryFolders().map(function (d) { return ' ' + q(d); }).join(''));
      L.push('git -C ' + q(slash(P.root)) + ' log --oneline ' + moved.was + '..' + moved.now, '');
      L.push('Then decide:');
      // a build is saved with a commit of its own, made on this machine: it moves the repository, and brings nothing new
      L.push('- The only commits in that list are the ones that saved the last build here (a commit of the Kavana files and the generated code, made on this machine): nothing arrived. Go on, with the command below.');
      L.push('- A merge is not finished, or a file holds the marks of a conflict: finish the merge first. Where two versions of a description meet in a Kavana file, do not choose between them: show the user both, and ask the user.');
      L.push('- What arrived raises a question that the source does not answer: ask the user.');
      L.push('- Otherwise go on. The tool then builds exactly what the source asks for and the code does not have yet. Run:', cmd('next --ok'));
      return print();
    }
  }

  // ---- stage 1
  let g = reviewGate(A, P.review);
  if (g.errors) {
    L.push('STOP: THE SOURCE HAS ERRORS   (stage 1). Nothing was built.', '');
    diagLines(A, ['error']).filter(function (x) { return x.indexOf(' K310 ') < 0; }).forEach(function (x) { L.push(x); });
    // decision 7, in every project: where two versions meet, nobody chooses for the user
    if (A.conflict) L.push('', 'A file of the source holds the marks of a merge conflict. Do not choose between the two versions, and do not take the marks out yourself: show the user both versions, and ask whether to keep both, one of them, or neither. Write into the file what the user said, take the marks out, and run:', again);
    else L.push('', 'Fix them in the source, show the user what you changed, and run:', again);
    return print();
  }

  if (heNamesStep(P, L)) return print();   // hebrew: the English of the names, before a request is written or applied

  // ---- stage 2: an answer of the reviewer that waits to be applied
  // What was wrong with the reviewer's last answer stays until an answer is applied: the next request carries it.
  const kept = path.join(P.stateDir, 'review-answer.last.json');
  let reviewNote = typeof B.reviewNote === 'string' ? B.reviewNote : '';
  if (fs.existsSync(answerFile)) {
    const parsed = parseReviewAnswer(fs.readFileSync(answerFile, 'utf8'));
    const res = parsed.error ? parsed : applyReviewAnswer(A, parsed.value, isoToday(opts), P.review, (P.review && P.review.replies) || {});
    // A file that cannot be written stops the step before anything is changed. The answer stays where it is, and the
    // next run applies it: the review is not paid for twice.
    const blocked = !res.error && res.edits.length ? P.cannotWrite(res.edits) : null;
    if (blocked) { if (pre.lines.length) out(pre.lines.join('\n')); fail(blocked); }   // what the tool wrote of the agent files is still said
    fs.rmSync(kept, { force: true }); fs.renameSync(answerFile, kept);
    // an answer that only breaks the limits of the agent lines is shown to the reviewer again, to be given with those lines changed
    if (res.error) { B.reviewFails = (B.reviewFails || 0) + 1; reviewNote = res.error; B.reviewNote = res.error; B.reviewShow = !!res.refused; }
    else {
      B.reviewFails = 0; reviewNote = ''; delete B.reviewNote; delete B.reviewShow;
      if (res.edits.length) { A = P.writeSource(res.edits); P.A = A; }
      P.review = stampReview(A, res.review); P.review.replies = {};
      P.writeState('review.json', P.review);
      L.push('(the reviewer\'s answer was applied: ' + writtenText(res) + ' written into the source, ' + P.review.findings.length + ' finding(s)' + (P.review.about ? ', about ' + P.review.about.places.length + ' place(s) that changed' : '') + ')');
      res.notes.forEach(function (n) { L.push('(note: ' + n + ')'); });
      L.push('');
    }
    g = reviewGate(A, P.review);
  }
  const replies = (P.review && P.review.replies) || {};
  const openF = ((P.review && P.review.findings) || []).filter(function (f) { return findingState(A, f) === 'open'; });
  const answered = function (f) { return !!replyOf(replies, f.id); };
  const unclear = A.words.filter(function (w) { return w.state === 'unclear'; });
  const empty = A.words.filter(function (w) { return (w.state === 'pending' || w.state === 'missing') && !wordsLine(w.node, 'human').trim(); });
  const blockers = openF.filter(function (f) { return f.level === 'blocker' && !answered(f); });
  // The technology is known from the source alone, so whether it has a guide is known before anything is paid
  // for. A library alone has no website, and nothing is built there.
  const T = libraryAlone(A) ? null : technologyOf(A, opts);
  const noEngine = T && !T.profile ? databasesWithoutGuide(A) : [];
  const noGuide = T && (!T.profile || !T.guide || !T.dir) ? ['The project asks for: ' + stackLine(A) + '.']
    .concat(noEngine, noEngine.length ? ['Each engine needs a guide, and no engine stands in for another.'] : [])
    .concat([T.profile ? 'The tool cannot find the guide ' + T.profile.guide + ' or its template in ' + slash(stacksDirOf(opts)) + '. It has to run from inside the plugin.'
      : 'There is a guide for: ' + STACKS.map(function (p) { return '@' + p.frontend + ' @' + p.backend + ' @' + p.style + ', with @' + p.database; }).join('; ') + '.']) : null;
  // What stops every build of this project, whatever the review says: a technology that has no guide, and a page
  // that asks for sign-in, which is not built yet. Both are known from the source alone.
  const cannot = [];
  if (noGuide) cannot.push({ title: 'THERE IS NO TECHNOLOGY GUIDE FOR THIS PROJECT', also: 'nothing is built until the project asks for a combination that has a guide.', lines: noGuide,
    tell: 'Tell the user before anything is reviewed or built, and offer a combination that has a guide. Builders never make up a layout of their own.' });
  // the pages, then the api entries and the tables with a REST API that ask for sign-in; the text that tells the user is the one of pages when only pages ask
  const signIn = libraryAlone(A) ? [] : signInPages(A).concat(signInTargets(A));
  const onlyPages = signIn.every(function (p) { return p.kind === 'page'; });
  if (signIn.length) cannot.push({ title: 'SIGN-IN IS NOT BUILT YET', also: 'nothing is built while a page asks for sign-in.',
    lines: signIn.map(function (p) { return signInLine(p) + '   (' + p.file + ', line ' + lineOf(p.file, p.s) + ')'; }),
    tell: onlyPages
      ? 'Tell the user before anything is reviewed or built: a project with a page that asks for sign-in can be checked and reviewed, and it cannot be built yet. Do not take @auth off a page yourself: who may open a page is the decision of the user.'
      : 'Tell the user before anything is reviewed or built: a project with a page, an api entry or a table that asks for sign-in can be checked and reviewed, and it cannot be built yet. Do not take @auth off yourself: who may reach a page or the data of the project is the decision of the user.' });
  if (unclear.length || empty.length || blockers.length) {
    save();
    L.push('STOP: THE USER HAS TO ANSWER   (stage 2 does not pass: ' + g.text + '). Nothing was built.');
    L.push('Show the user each place below, in the source, with what is said about it. Take the answer in the user\'s own words. Do not answer for the user, and do not write intent lines yourself.', '');
    blockers.forEach(function (f) {
      const loc = f.at ? locate(A, f.at) : null;
      L.push(f.id + '   ' + (f.at || 'no place') + (loc ? '   (' + loc.file + ', line ' + lineOf(loc.file, loc.s) + ')' : ''));
      // The text of the finding starts after a label of the tool, and its further lines hang under its first character: no
      // line of it can pass for a line of the tool, whatever it says.
      L.push('    the review says:  ' + hang(f.message + (f.question ? ' ' + f.question : ''), 22));
      L.push('    save the answer with:  ' + cmd('review reply ' + f.id + ' "<the answer>"'), '');
    });
    unclear.forEach(function (w) {
      L.push('unclear   ' + w.file + ', line ' + lineOf(w.file, w.node.s) + '   ' + oneLine(JSON.stringify(wordsLine(w.node, 'human'))));
      L.push('    what is unclear:  ' + hang(wordsLine(w.node, 'unclear'), 22));
      L.push('    the user writes the human line anew in the source, and the unclear line is removed', '');
    });
    empty.forEach(function (w) { L.push('empty   ' + w.file + ', line ' + lineOf(w.file, w.node.s) + '   a description with no words: the user writes it in the source', ''); });
    // the user hears everything that stops this build at once, and does not answer first and hear the rest after
    cannot.forEach(function (b) { L.push('ALSO: ' + b.title + '. Tell the user this now too: ' + b.also); b.lines.forEach(function (l) { L.push(l); }); L.push(''); });
    L.push('When every answer is saved or written into the source, run:', again);
    return print();
  }
  // ---- what cannot be built: such a project stops here, before the review, which costs money, and before any
  // builder starts. A question that waits for the user came first, above, and said the same thing.
  if (cannot.length) {
    save();
    cannot.forEach(function (b, i) {
      L.push((i ? 'ALSO: ' + b.title + '.' : 'STOP: ' + b.title + '. Nothing was built.'));
      b.lines.forEach(function (l) { L.push(l); });
      L.push(b.tell, '');
    });
    L.push('What still works for this project, without a build:', cmd('check'), cmd('review request'), cmd('entry'), cmd('map'));
    L.push('kavana review request prints the request for a review of the source alone, and kavana review apply <file> takes the answer of the reviewer. A review costs money: run one only when the user asks for it.');
    return print();
  }
  if (g.pending > 0 || g.columns > 0 || g.long > 0 || !P.review || g.changed || openF.some(answered)) {
    if ((B.reviewFails || 0) >= 2) {
      save();
      L.push('STOP: THE REVIEWER\'S ANSWER COULD NOT BE USED, TWICE. Nothing was built.', reviewNote, '', 'Tell the user. To try the review again, run:', cmd('next --retry'));
      return print();
    }
    const narrow = !!reviewScope(A, P.review, replies);
    fs.mkdirSync(P.stateDir, { recursive: true });
    const refusal = reviewNote ? { error: reviewNote, answer: B.reviewShow && fs.existsSync(kept) ? fs.readFileSync(kept, 'utf8').slice(0, 40000) : '' } : null;
    fs.writeFileSync(requestFile, heReviewRequest(P, reviewRequest(A, P.review, replies, false, refusal)) + '\n', 'utf8');   // hebrew
    save();
    L.push('STEP: REVIEW   (stage 2: ' + (narrow ? 'only what changed since the last review' : libraryAlone(A) ? 'the whole library' : 'the whole project, before anything is built') + ')');
    forTheUser();
    if (reviewNote) L.push('The reviewer\'s last answer could not be used: ' + reviewNote);
    L.push('Start the agent ' + agentOf('reviewer') + '. Give it exactly these two lines and nothing else:', '', 'request: ' + slash(requestFile), 'answer: ' + slash(answerFile), '');
    agentNotes(['reviewer']).forEach(function (x) { L.push(x); });
    L.push('It writes its answer into that file and replies with the word done. If it replies with a JSON object instead, save that object, word for word, into the answer file. Do not read the request or the answer yourself. Then run:', again);
    return print();
  }

  if (!libraryAlone(A) && heTextsStep(P, L)) return print();   // hebrew: the English of the sentences, before anything is built

  // ---- stage 3: what there is to build
  // By content: the text of every clause against what the mapping says it was built from.
  let plan, work, removed;
  const replan = function () {
    plan = planWithAllowed(computePlan(A, P.built), A, B.allowed);
    work = plan.items.filter(function (i) { return i.change !== 'removed'; }).concat(plan.ripple);
    removed = plan.items.filter(function (i) { return i.change === 'removed'; });
    // a unit whose code was changed by somebody else and no longer does what its descriptions say is built again
    Object.keys(B.forced).forEach(function (id) {
      const u = A.units.find(function (x) { return x.id === id; });
      if (!u) { delete B.forced[id]; return; }
      if (!work.some(function (w) { return w.id === id; })) work.push({ id: id, change: 'rebuild', unit: u, clauses: [], forced: true });
    });
  };
  const sync = function () {
    work.forEach(function (w) {
      const st = B.units[w.id];
      if (!st || st.hash !== w.unit.hash) B.units[w.id] = { hash: w.unit.hash, level: effortOf(w.unit, P.review).level, fails: 0, asked: false, built: false, planned: false };
    });
    Object.keys(B.units).forEach(function (id) { if (!work.some(function (w) { return w.id === id; })) delete B.units[id]; });
  };
  replan();
  // As the source and the review are now: decisions of this build were written into the source after openF was made.
  const openQuestions = function () {
    const qs = ((P.review && P.review.findings) || []).filter(function (f) { return f.level !== 'blocker' && findingState(A, f) === 'open'; });
    if (!qs.length) return;
    L.push('', 'Open questions of the review   (they did not stop the build; the user may still answer them)');
    qs.forEach(function (f) {
      const loc = f.at ? locate(A, f.at) : null;
      const lead = '  ' + f.id + '   ' + (f.at || 'no place') + (loc ? '   (' + loc.file + ', line ' + lineOf(loc.file, loc.s) + ')' : '') + '   ';
      L.push(lead + hang(f.message + (f.question ? ' ' + f.question : ''), lead.length));
    });
    L.push('  An answer is saved with:   ' + cmd('review reply <id> "<the answer>"'), '  The next build takes it to the reviewer.');
  };
  if (libraryAlone(A)) {
    fs.rmSync(path.join(P.stateDir, 'build.json'), { force: true });
    L.push('DONE: the library ' + libraryAlone(A) + ' is checked and reviewed. ' + LIBRARY_ALONE);
    openQuestions();
    L.push('', 'This is the last step. Tell the user so, in plain words.');
    return print();
  }
  // A newer Kavana can bring a newer fixed part, and nothing in the source then asks for work. The files of the template and of
  // rules that are still as the last build recorded them were changed by nobody: the build writes them anew, runs the technology
  // and records them. So a project that was built before gets what the tool now does by itself. It is asked at every step: a file
  // that somebody changes while a renewal is under way is left alone too.
  let checked = null;
  const gave = B.renew || null;
  if (!work.length && !removed.length) {
    checked = verifyProject(P, A, opts);
    const gives = checked && renewalOf(P, A, checked, gave);
    if (!gives) delete B.renew;
    else {
      B.renew = gives;
      const note = 'the files of the fixed part of the project are written as this version of Kavana has them, and the technology is built again';
      if (B.notes.indexOf(note) < 0) B.notes.push(note);
    }
  }
  if (!work.length && !removed.length && !B.renew) {
    fs.rmSync(path.join(P.stateDir, 'build.json'), { force: true });
    // this machine is up to date with the commit the repository is at
    if (P.map && P.head && P.head.commit && (!P.local || P.local.commit !== P.head.commit)) { P.local = localRecord(P, opts); P.writeState('local.json', P.local); }
    // the record of an earlier draft, left next to a mapping of this form: it is not used, so it goes, once
    const lock = path.join(P.stateDir, 'lock.json');
    if (fs.existsSync(lock)) { fs.rmSync(lock, { force: true }); L.push('(' + REPLACED + ')', ''); }
    // Nothing to build says that the source asks for nothing that is not built. It does not say that the code is as it
    // was recorded: that is the check of kavana verify, and it is made here too.
    const v = checked || verifyProject(P, A, opts);
    const found = v === null ? (P.map && Object.keys(P.map.units).length ? ['there is no code in ' + P.outName + '/, and the mapping says that ' + Object.keys(P.map.units).length + ' unit(s) were built'] : []) : verifyFindings(v.res);
    if (!found.length) L.push('DONE: nothing to build. The code that was recorded matches the source.');
    else {
      L.push('DONE: nothing to build. The source asks for nothing that is not built, but the code is not as it was recorded.', '');
      L.push('What the check of the code found   (the same check as  kavana verify)');
      found.forEach(function (x) { L.push(x); });
      L.push('The tool builds nothing here and puts nothing back: generated code that was changed outside a build is not handled. Tell the user which units it is in.');
    }
    openQuestions();
    L.push('', 'This is the last step. Tell the user so, in plain words' + (found.length ? ', with what the check of the code found.' : '.'));
    return print();
  }

  // ---- the technology: its guide was found above, before the review
  const outDir = outputDirOf(P), web = path.join(outDir, T.profile.web);
  // A project that had a server side and has none any more is not given the files of the template that only a server side needs,
  // and neither the files of rules nor the file of entry points is written for it. The ones that an earlier build left are no code of any unit, and nothing else would
  // take them away: stage 5 calls those in web/ code that belongs to no unit, and no step clears that. They go now, before the build
  // notes how the code stands (so no step puts them back), and one line of the notes says which.
  if (!hasServerSide(A) && T.dir) {
    const stale = Object.keys(readFilesUnder(T.dir)).filter(function (f) { return serverSideOnly(T.profile, f); }).concat(T.profile.rulesFiles || [], T.profile.entryFiles || [])
      .filter(function (f, i, all) { return all.indexOf(f) === i && fs.existsSync(path.join(outDir, f)); }).sort();
    takeAway(outDir, stale);
    const gone = 'the project has no server side any more: the files that only a server side needs were taken away: ' + stale.join(', ');
    if (stale.length && B.notes.indexOf(gone) < 0) B.notes.push(gone);
  }
  // A newer template may not have a file that an earlier one had: left there, it is code that belongs to no unit, and no step
  // clears that. When nobody changed it, it goes now, before the build notes how the code stands (so no step puts it back),
  // and the record of the last build does not count it.
  if (T.dir) {
    const found = scanCode(readFilesUnder(outDir));
    const retired = retiredFiles(P, T, found).gone;
    const there = retired.filter(function (f) { return !!found[f]; });
    takeAway(outDir, there);
    if (P.built && P.built.code) retired.forEach(function (f) { delete P.built.code.files[f]; });
    there.forEach(function (f) { const note = 'a file that is no longer part of the template was taken away: ' + f; if (B.notes.indexOf(note) < 0) B.notes.push(note); });
  }
  // The code as it is when this build starts (decision 29). A file that matches the mapping is what the copy holds
  // from now on, so the copy is right after a pull too. A file that does not match was changed by hand since the
  // last build: it is kept aside as it is now, because a change made by hand is never put back.
  if (!B.start) {
    const texts0 = readFilesUnder(outDir); const scan0 = scanCode(texts0); const code0 = codeRecord(scan0);
    const hashes = nameMap(); Object.keys(scan0).forEach(function (f) { hashes[f] = scan0[f].hash; });
    const where = {}; const by0 = regionsByAddress(scan0);
    Object.keys(by0).forEach(function (ad) { where[ad] = by0[ad].map(function (x) { return x.file; }).filter(function (f, i, a) { return a.indexOf(f) === i; }); });
    fs.rmSync(startDirOf(P), { recursive: true, force: true });
    Object.keys(texts0).forEach(function (f) {
      const m = P.map && P.map.files ? P.map.files[f] : null;
      if (m && m.code === hashes[f]) { if (!sameBytes(path.join(outDir, f), path.join(copyDirOf(P), f))) copyInto(copyDirOf(P), outDir, f); }
      else copyInto(startDirOf(P), outDir, f);
    });
    B.start = { files: hashes, clauses: code0.clauses, where: where };
    save();
  }
  // The fixed part of the project, the files of rules and the file of entry points: what is missing or is not what the source gives now is written
  // here, at the start of every call that gets past the review and the plan, before any step is printed. So the commands
  // of the technology and the work of the builders always run on the rules of the source as it is.
  copyTemplate(T.dir, outDir, T.skip);
  const rulesPlaces = rulesFilesOf(A, T.profile), entryPlaces = entryFilesOf(A, T.profile);
  const writeRules = function () {
    const wrote = writeRulesFiles(A, T.profile, outDir, true);
    wrote.forEach(function (w) {
      if (!w.had && !(P.map && P.map.files && P.map.files[w.file])) return;   // a file that was never there is no "again"
      const note = (entryPlaces.indexOf(w.file) >= 0 ? 'the file of entry points' : 'the file of rules') + ' was written again as the source has it: ' + w.file;
      if (B.notes.indexOf(note) < 0) B.notes.push(note);
    });
    return wrote.length > 0;
  };
  writeRules();
  sync();

  // ---- an answer to the step that was printed last
  const failUnit = function (id, lines) {
    if (!B.units[id]) { if (!A.units.some(function (u) { return u.id === id; })) return; B.forced[id] = 1; replan(); sync(); }
    const st = B.units[id];
    st.fails = (st.fails || 0) + 1;
    if (st.fails >= 2) { st.level++; st.fails = 0; st.planned = false; }   // failed twice at this level: one level up
    st.built = false; st.asked = false; st.back = lines.slice(0, 60); st.decisionsBack = false;
    delete B.checked[id];
  };
  // Decision 29: code that a builder changed although the work order does not name it goes back, exactly and
  // without a model. What was already so when this build started was changed by hand: it stays, and is reported.
  // Returns { wrote, sent }: something was written back; the units that went back to their builders.
  const putBack = function (v0) {
    const res = { wrote: false, sent: [] };
    if (!v0 || !v0.res.touched || !B.start) return res;
    const changed = v0.res.touched.filter(function (t) { return changedSinceStart(B, t, v0); });
    if (!changed.length) return res;
    // A file as it was when this build started: its bytes, null when it was not there, undefined when the tool has
    // no copy of it that it is sure of. Without such a copy nothing is put back.
    const atStart = function (f) {
      if (B.start.files[f] === undefined) return null;
      for (const d of [startDirOf(P), copyDirOf(P)]) {
        const y = path.join(d, f); if (!fs.existsSync(y)) continue;
        const b = fs.readFileSync(y);
        if (hash32((TEXT_FILE.test(f) ? b.toString('utf8') : b.toString('latin1')).replace(/\r\n?/g, '\n')) === B.start.files[f]) return b;
      }
      return undefined;
    };
    const writeBack = function (f, bytes) {
      const to = path.join(outDir, f);
      if (bytes === null) fs.rmSync(to, { force: true });
      else { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, bytes); }
      res.wrote = true;
    };
    const told = function (text) { if (B.restored.indexOf(text) < 0) B.restored.push(text); };
    const byUnit = nameMap();
    changed.forEach(function (t) {
      const i = t.at.indexOf('/');
      if (i >= 0) { (byUnit[t.unit] = byUnit[t.unit] || []).push(t.at.slice(i + 1)); return; }
      // a whole file, of a unit that this build does not build
      const was = atStart(t.file); if (was === undefined) return;
      writeBack(t.file, was); told(t.file + (t.unit ? '   [' + t.unit + ']' : ''));
    });
    // clauses that the work order does not name, in a unit that is being built
    Object.keys(byUnit).forEach(function (id) {
      const keys = byUnit[id]; const files = nameMap();
      keys.forEach(function (k) { ((B.start.where || {})[id + '/' + k] || []).forEach(function (f) { files[f] = 1; }); });
      (v0.res.units[id] || []).forEach(function (f) { if (v0.scan[f].tags.regions.some(function (r) { return keys.indexOf(r.key) >= 0; })) files[f] = 1; });
      const names = Object.keys(files).sort(); const was = nameMap();
      names.forEach(function (f) { was[f] = atStart(f); });
      if (!names.length || names.some(function (f) { return was[f] === undefined; })) return;
      const whole = [], added = [];
      names.forEach(function (f) {
        const at = path.join(outDir, f); const now = fs.existsSync(at) ? fs.readFileSync(at, 'utf8') : null;
        const r = was[f] === null || now === null ? { ok: false } : restoreRegions(was[f].toString('utf8'), now, f, keys);
        if (r.ok) { if (r.text !== now) { fs.writeFileSync(at, r.text, 'utf8'); res.wrote = true; } }
        else { writeBack(f, was[f]); (was[f] === null ? added : whole).push(f); }
      });
      const ads = keys.map(function (k) { return id + '/' + k; });
      ads.forEach(told);
      if (whole.length || added.length) {
        const lines = [];
        if (whole.length) lines.push('The tool put ' + whole.join(', ') + ' back as it was before you started: code that the work order does not name was changed in a way that cannot be put back piece by piece (' + ads.join(', ') + ').');
        if (added.length) lines.push('The tool deleted ' + added.join(', ') + ', which was not there before you started: it holds code of clauses that the work order does not name (' + ads.join(', ') + ').');
        lines.push('Build the clauses of your work order again, and leave every other region exactly as it is. If they cannot be built without changing other code, write PROBLEM and say which code has to change: the user decides.');
        failUnit(id, lines);
        res.sent.push(id);
      } else if (B.units[id]) B.units[id].putBack = (B.units[id].putBack || []).concat(ads).filter(function (y, i, a) { return a.indexOf(y) === i; });
    });
    if (res.wrote || res.sent.length) save();
    return res;
  };
  let stop = null;
  if (okGiven || opts.failed) {
    const W = B.waits || null;
    const v0 = verifyProject(P, A, opts, plan); const key0 = codeKey(v0.res.code);
    if (!W) L.push('(no step was waiting for an answer: --ok and --failed are given only when a step asks for them)', '');
    else if (W.code !== key0) { B.waits = null; L.push('(the code changed after that step was printed, so the step is done again)', ''); }
    else if (opts.failed && !fs.existsSync(failedFile)) L.push('(--failed needs the file ' + slash(failedFile) + ', and it is not there: save what was printed, or the checker\'s answer, into it first. Nothing changed.)', '');
    else if (W.what === 'stack') {
      B.waits = null;
      if (!opts.failed) B.stack = key0;
      else {
        const log = fs.readFileSync(failedFile, 'utf8').replace(/\r\n?/g, '\n'); const lines = log.split('\n'); const owners = nameMap();
        Object.keys(v0.scan).forEach(function (f) {
          const t = v0.scan[f].tags; if (!t || !t.unit) return;
          const tail = f.indexOf(T.profile.web + '/') === 0 ? f.slice(T.profile.web.length + 1) : f;
          if (slash(log).indexOf(tail) >= 0) (owners[t.unit] = owners[t.unit] || []).push(tail);
        });
        const ids = Object.keys(owners).filter(function (id) { return A.units.some(function (u) { return u.id === id; }); });
        if (!ids.length) stop = ['STOP: THE BUILD OF THE TECHNOLOGY FAILED, AND ITS MESSAGE NAMES NO FILE OF A UNIT. Nothing was recorded.', 'Tell the user that the build failed in the fixed part of the project, and that this is a fault of the tool or of the technology guide, not of the source.'];
        else ids.forEach(function (id) {
          let part = lines;
          if (lines.length > 40) { part = []; lines.forEach(function (x, i) { if (owners[id].some(function (t) { return slash(x).indexOf(t) >= 0; })) for (let k = i; k < Math.min(lines.length, i + 4); k++) if (part.indexOf(lines[k]) < 0) part.push(lines[k]); }); }
          failUnit(id, ['The build of the technology (the type check and the bundler) failed, and its message names ' + owners[id].join(', ') + ':'].concat(part.filter(function (x) { return x.trim(); }).slice(0, 40)));
        });
      }
    } else if (W.what === 'check') {
      B.waits = null;
      if (!opts.failed) W.units.forEach(function (id) { B.checked[id] = unitCodeKey(v0.res.code, id); });
      else {
        const ans = readCheckAnswer(fs.readFileSync(failedFile, 'utf8'), W.addresses);
        if (!Object.keys(ans.byUnit).length) stop = ['STOP: THE CHECKER DID NOT PASS THE BUILD, AND ITS ANSWER NAMES NO PLACE OF ITS SHEET. Nothing was recorded.', 'To check again, run:', again];
        else W.units.forEach(function (id) {
          if (ans.byUnit[id]) failUnit(id, ['The checker read the code of this unit against its descriptions. These places do not do what the source says:'].concat(ans.byUnit[id]));
          else B.checked[id] = unitCodeKey(v0.res.code, id);
        });
      }
    }
    if (!B.waits) fs.rmSync(failedFile, { force: true });
    if (stop) { save(); stop.forEach(function (x) { L.push(x); }); return print(); }
  }

  // ---- stage 4: the builders
  const inWork = function (id) { return work.some(function (w) { return w.id === id; }); };
  const readReports = function () {
    const decisions = [], lines = [], drops = [];
    work.forEach(function (w) {
      const st = B.units[w.id]; if (!st.asked || st.built) return;
      const name = unitFileName(w.id);
      if (st.level >= 4 && !st.planned) {
        const pf = path.join(dirs.plans, name); if (!fs.existsSync(pf)) return;
        const text = fs.readFileSync(pf, 'utf8').trim();
        if (/^PROBLEM\b/.test(text)) st.problem = text.split('\n')[0].replace(/^PROBLEM\b:?\s*/, '') || 'the planner says this unit cannot be planned';
        else { st.planned = true; st.asked = false; }
        return;
      }
      const rf = path.join(dirs.reports, name); if (!fs.existsSync(rf)) return;
      const rep = heReport(parseReport(fs.readFileSync(rf, 'utf8')), P);   // hebrew
      st.built = true;
      if (rep.files.length || !st.decisionsBack) st.files = rep.files;   // a unit that went back only for its decisions keeps its files
      st.decisionsBack = false;
      if (rep.problem) st.problem = rep.problem;
      rep.decisions.forEach(function (d) { decisions.push({ unit: w.id, at: d.at, text: d.text }); });
      rep.lines.forEach(function (d) { lines.push({ unit: w.id, at: d.at, lines: d.lines }); });
      rep.contradictions.forEach(function (d) { drops.push({ unit: w.id, at: d.at, text: d.text }); });
      // A note of a builder stops nothing and is not a decision about the site. It is kept in a working file,
      // and it is not shown to the user.
      if (rep.notes.length) {
        const nf = path.join(P.stateDir, 'builder-notes.md');
        const had = fs.existsSync(nf) ? fs.readFileSync(nf, 'utf8') : '# Notes of the builders\n\nA builder may add a NOTE line to its report: a remark about its brief, the technology guide or the tool.\nA note stops nothing, it is not a decision about the site, and it is not shown to the user.\n\n';
        let add = '';
        rep.notes.forEach(function (n) { const entry = '- ' + isoToday(opts) + ' · ' + w.id + ' · ' + n + '\n'; if (had.indexOf(entry) < 0 && add.indexOf(entry) < 0) add += entry; });
        if (add) fs.writeFileSync(nf, had + (/\n$/.test(had) ? '' : '\n') + add, 'utf8');
      }
    });
    return { decisions: decisions, lines: lines, drops: drops };
  };
  // A builder has no shell and never edits the source. It reports each decision, and the tool writes it into the
  // agent line of the description it belongs to: one at a time, so two builders never write at the same moment.
  // A description holds at most three agent lines, and the tool never writes a fourth one or a long one. A decision
  // that has no room goes back to its builder, once, to replace a line or to join two.
  const applyDecisions = function (found) {
    const back = {};
    // the place a builder may speak of: a clause of its own unit that the work order leaves open
    const open = function (unit, ad) {
      const w = work.find(function (x) { return x.id === unit; });
      const key = ad.indexOf(unit + '/') === 0 ? ad.slice(unit.length + 1) : null;
      if (key === null) return { error: 'it is about a place of another unit' };
      if (w && w.change === 'changed' && !w.clauses.some(function (c) { return c.key === key && c.op !== '-'; })) return { error: 'the work order does not name that clause, so nothing about it was open' };
      return { key: key };
    };
    const linesAt = function (unit, key) {
      const u0 = A.units.find(function (x) { return x.id === unit; }); const c0 = u0 && u0.clauses.find(function (c) { return c.key === key; });
      return agentLines(clauseWords(A, u0, c0));
    };
    // an edit of the source that is part of the build: the review still counts the place as seen, and the code already follows it
    const wrote = function (unit, r) {
      const A2 = P.writeSource([r.edit]);
      P.review = reviewAfterDecision(A, A2, P.review, r.unit, r.key);
      A = A2; P.A = A2;
      const u2 = A.units.find(function (x) { return x.id === unit; });
      if (B.units[unit] && u2) B.units[unit].hash = u2.hash;
    };
    const short = function (r, n) { return r.why === 'full' ? 'that description already holds ' + AGENT_LINES + ' agent lines' : r.why === 'long' ? 'it has ' + n + ' characters, and a decision holds at most ' + AGENT_CHARS : r.error; };
    const goesBack = function (unit, r) { return !!r.why && !!B.units[unit] && !B.units[unit].again; };
    found.decisions.forEach(function (d) {
      const ad = String(d.at || ''); const o = open(d.unit, ad);
      if (!o.error && linesAt(d.unit, o.key).some(function (x) { return x.indexOf(d.text) >= 0; })) return;   // already written, by a run that was cut off
      const r = o.error ? o : decisionEdit(A, ad, d.text);
      if (r.error && goesBack(d.unit, r)) {
        (back[d.unit] = back[d.unit] || []).push.apply(back[d.unit], r.why === 'full'
          ? ['- ' + ad + ' already has ' + AGENT_LINES + ' agent lines, and a description holds at most ' + AGENT_LINES + '. Your decision was: "' + d.text + '". Replace a line or join two, and give all the agent lines of that description anew:', '  LINES ' + ad, '  <line>', '  <line>']
          : ['- ' + ad + ': your decision has ' + charCount(d.text) + ' characters, and a decision holds at most ' + AGENT_CHARS + ': "' + d.text + '". Say what was decided in one short sentence, without reasons:', '  DECISION ' + ad + ': <text>']);
        return;
      }
      if (r.error) { B.refused.push({ by: d.unit, at: ad, text: d.text, why: short(r, charCount(d.text)) }); return; }
      wrote(d.unit, r);
      B.decisions.push({ by: d.unit, at: ad, text: d.text });
    });
    found.lines.forEach(function (d) {
      const ad = String(d.at || ''); const o = open(d.unit, ad);
      const list = d.lines.map(function (x) { return String(x).trim(); }).filter(Boolean);
      const before = o.error ? [] : linesAt(d.unit, o.key);
      if (!o.error && before.join('\n') === list.join('\n')) return;   // already written
      const r = o.error ? o : decisionSetEdit(A, ad, list);
      const longest = list.reduce(function (n, x) { return Math.max(n, charCount(x)); }, 0);   // in characters, as a person counts them (ט40)
      if (r.error && goesBack(d.unit, r)) {
        (back[d.unit] = back[d.unit] || []).push('- ' + ad + ': ' + (r.why === 'full' ? list.length + ' agent lines were given, and a description holds at most ' + AGENT_LINES : 'one of the lines has ' + longest + ' characters, and a line holds at most ' + AGENT_CHARS) + '. Give them anew:', '  LINES ' + ad, '  <line>', '  <line>');
        return;
      }
      if (r.error) { B.refused.push({ by: d.unit, at: ad, text: list.join(' | '), why: r.why === 'full' ? list.length + ' agent lines were given, and a description holds at most ' + AGENT_LINES : short(r, longest) }); return; }
      wrote(d.unit, r);
      B.decisions.push({ by: d.unit, at: ad, lines: list, was: before.filter(function (x) { return list.indexOf(x) < 0; }) });
    });
    // An agent line that contradicts the lines above it always yields. The builder built by the lines above it.
    found.drops.forEach(function (d) {
      const ad = String(d.at || ''); const o = open(d.unit, ad);
      const r = o.error ? o : decisionDropEdit(A, ad, d.text);
      if (r.error) { B.refused.push({ by: d.unit, at: ad, text: 'reported as a contradiction: ' + d.text, why: r.error }); return; }
      wrote(d.unit, r);
      B.dropped.push({ by: d.unit, at: ad, was: r.was });
    });
    Object.keys(back).forEach(function (id) {
      const st = B.units[id];
      st.again = true; st.built = false; st.asked = false; st.decisionsBack = true;
      st.back = ['The code of this unit stays exactly as you built it: write no file. Only what is listed here has to be given again, in your report:'].concat(back[id]);
    });
    if (found.decisions.length || found.lines.length || found.drops.length) { if (P.review) P.writeState('review.json', P.review); replan(); sync(); }
  };
  const briefText = function (w, st, planFile) {
    let text = heBrief(P, w.unit, A);   // hebrew
    if (w.forced) text += '\n\n## Your part of the work order\n## BUILD AGAIN ' + w.id + '\nThe code of this unit was changed, and it no longer does what its descriptions say. Build the unit again from this brief.';
    else if (w.change !== 'new') text += '\n\n## Your part of the work order\n' + heItemText(P.he, workItemLines(w, P.review, plan).join('\n')) + (w.change === 'changed' ? '\nTouch only the regions of the clauses named here. Leave every other line of the file exactly as it is.' : '');   // hebrew
    if (w.allowed && w.allowed.length) text += '\n\n' + allowedLines(w).join('\n');
    if (planFile && fs.existsSync(planFile)) text += '\n\n## Plan                      (made for this unit by the planner; follow it)\n' + fs.readFileSync(planFile, 'utf8').trim();
    if (st.back && st.back.length) text += '\n\n## Sent back\n' + (st.decisionsBack ? '' : 'An earlier attempt at this unit did not pass. Fix exactly what is listed here, and change nothing else:\n') + st.back.join('\n');
    if (st.back && st.back.length && !st.decisionsBack && st.putBack && st.putBack.length) text += '\nThe tool put back, exactly as it was, code of this unit that the work order does not name: ' + st.putBack.join(', ') + '. Leave it as it is. If what is asked here cannot be built without changing it, write PROBLEM and say which code has to change: the user decides.';
    return heEnd(P, text, [w.unit]);   // hebrew
  };
  const buildStep = function () {
    const todo = work.filter(function (w) { return !B.units[w.id].built; });
    if (!todo.length) return false;
    const agents = []; const repeated = [];
    todo.forEach(function (w) {
      const st = B.units[w.id]; const name = unitFileName(w.id);
      const brief = path.join(dirs.briefs, name), report = path.join(dirs.reports, name), planF = path.join(dirs.plans, name);
      const planning = st.level >= 4 && !st.planned;
      if (st.asked) repeated.push(w.id);
      else {
        [dirs.briefs, dirs.reports, dirs.plans].forEach(function (d) { fs.mkdirSync(d, { recursive: true }); });
        fs.rmSync(report, { force: true }); if (planning) fs.rmSync(planF, { force: true });
        fs.writeFileSync(brief, briefText(w, st, planning ? null : planF) + '\n', 'utf8');
        st.asked = true;
      }
      const kind = planning ? 'planner-' + st.level : 'builder-' + Math.min(st.level, 3);
      agents.push({ kind: kind, agent: agentOf(kind), unit: w.id, planning: planning,
        lines: ['brief: ' + slash(brief), 'guide: ' + slash(T.guide), 'project: ' + slash(P.root), (planning ? 'plan: ' : 'report: ') + slash(planning ? planF : report)] });
    });
    rememberEffort(); save();
    const plans = agents.filter(function (a) { return a.planning; }).length;
    L.push('STEP: BUILD   (stage 4: ' + agents.length + (agents.length === 1 ? ' unit' : ' units') + (plans ? ', ' + plans + ' of them planned first' : '') + ')');
    forTheUser();
    if (repeated.length === agents.length) L.push('Nothing came back yet from: ' + repeated.join(', ') + '. If an agent did answer, save its answer, word for word, into the file of its last line, and run the command below. Otherwise start it again.');
    L.push('Start these agents, all at the same time: one message with one Agent call for each. Give each agent exactly its four lines and nothing else.', '');
    agents.forEach(function (a, i) { L.push((i + 1) + '. ' + a.agent + '        ' + a.unit); a.lines.forEach(function (x) { L.push(x); }); L.push(''); });
    agentNotes(agents.map(function (a) { return a.kind; })).forEach(function (x) { L.push(x); });
    L.push('Each agent answers with a short report. Do not act on the reports yourself: the tool reads them from the files. When all the agents have answered, run:', again);
    return true;
  };

  let v = null;
  for (let round = 0; round < 4; round++) {
    applyDecisions(readReports());
    const stuck = work.filter(function (w) { return B.units[w.id].problem; });
    const over = work.filter(function (w) { return !B.units[w.id].built && B.units[w.id].level > 5; });
    if (stuck.length || over.length) {
      save();
      L.push('STOP: ' + (stuck.length ? 'A UNIT COULD NOT BE BUILT AS THE SOURCE DESCRIBES IT' : 'A UNIT FAILED AT EVERY EFFORT LEVEL') + '. Nothing was recorded.', '');
      stuck.forEach(function (w) { L.push(w.id + ': ' + hang(B.units[w.id].problem, (w.id + ': ').length)); });   // the problem is the builder's text, and may quote the source: its lines hang under its first character
      over.forEach(function (w) { L.push(w.id + ': it did not pass at effort 5 either.' + ((B.units[w.id].back || []).length ? ' The last failure:' : '')); (B.units[w.id].back || []).slice(0, 12).forEach(function (x) { L.push('    ' + x); }); });
      L.push('', 'Tell the user what does not fit, in terms of the Kavana source and never of the code, and what the user could write instead. After the source was changed, run:', again, 'To try again without changing the source, run:', cmd('next --retry'));
      // decision 29: a builder never changes code that its work order does not name. It says so, and the user decides.
      if (stuck.length) L.push('If the builder says that code of another clause has to change too, ask the user. A yes is recorded on that clause, and the clause joins the work order:', cmd('decide <address> "<what changes there, in one short sentence>"'),
        'Where that clause has a description, the sentence becomes an agent line of it, in the source. Where it has none (a signature, a composition, the layout, the routes, the theme, a ready-made webpart, a contract), the yes is recorded for this build only. Either way the end of the build names it.', 'and after it:', cmd('next --retry'));
      return print();
    }
    if (buildStep()) return print();

    // ---- stage 5, the part of the tool
    v = verifyProject(P, A, opts, plan);
    let changed = false;
    // what a removed unit or a removed clause owned
    Object.keys(v.scan).forEach(function (f) {
      const t = v.scan[f].tags; if (!t || !t.unit) return;
      const gone = removed.some(function (it) { return it.id === t.unit; });
      const u = A.units.find(function (x) { return x.id === t.unit; });
      const was = P.built && P.built.units[t.unit] ? P.built.units[t.unit].clauses : nameMap();
      const emptied = !!u && t.regions.length > 0 && t.regions.every(function (r) { return was[r.key] && !u.clauses.some(function (c) { return c.key === r.key; }); });
      if (gone || emptied) { fs.rmSync(path.join(outDir, f), { force: true }); changed = true; if (B.deleted.indexOf(f) < 0) B.deleted.push(f); }
    });
    // the fixed part of the project stays as the template has it, and the files of rules and the file of entry points as the source gives them
    if (writeRules()) changed = true;
    v.res.problems.filter(function (p) { return p.kind === 'template' && rulesPlaces.indexOf(p.file) < 0 && entryPlaces.indexOf(p.file) < 0; }).forEach(function (p) {
      fs.mkdirSync(path.dirname(path.join(outDir, p.file)), { recursive: true });
      fs.copyFileSync(path.join(T.dir, p.file), path.join(outDir, p.file)); changed = true;
      // nobody changed it when it was, a moment ago, what the last build recorded or what a renewal wrote: the template is newer
      const was = P.map && P.map.files ? P.map.files[p.file] : null, had = v.scan[p.file];
      const newer = !!had && ((!!was && had.hash === was.code) || (!!gave && gave[p.file] === had.hash));
      const note = (newer ? 'a file of the template is written as this version of Kavana has it: ' : 'a file of the template was put back as the template has it: ') + p.file;
      if (B.notes.indexOf(note) < 0) B.notes.push(note);
    });
    if (changed) v = verifyProject(P, A, opts, plan);
    // what a builder changed without being asked goes back, and the build is checked again
    const put = putBack(v);
    if (put.wrote) v = verifyProject(P, A, opts, plan);
    const back = {}; const orphans = [];
    v.res.problems.forEach(function (p) {
      let owner = p.unit;
      if (!owner && p.file) {   // a file with no unit: the report of its builder may name it
        const w = work.find(function (x) { return (B.units[x.id].files || []).some(function (f) { const a = slash(f).replace(/^\.\//, ''), b = p.file; return a === b || a.slice(-b.length - 1) === '/' + b || b.slice(-a.length - 1) === '/' + a; }); });
        owner = w ? w.id : '';
      }
      if (owner && inWork(owner)) (back[owner] = back[owner] || []).push(p);
      else if (owner) { const note = 'in ' + owner + ', which this build did not build: ' + (VERIFY_SAYS[p.kind] || p.kind) + ': ' + p.text; if (B.notes.indexOf(note) < 0) B.notes.push(note); }
      else orphans.push(p);
    });
    if (orphans.length) {
      save();
      L.push('STOP: THE BUILD LEFT CODE THAT BELONGS TO NO UNIT. Nothing was recorded.', '');
      orphans.forEach(function (p) { L.push('  ' + p.text); });
      L.push('', 'Tell the user that the build did not finish cleanly. Do not show the code.');
      return print();
    }
    if (!Object.keys(back).length && !put.sent.length) break;
    Object.keys(back).forEach(function (id) { if (put.sent.indexOf(id) < 0) failUnit(id, ['The tool compared the code of this unit with the source and the technology guide:'].concat(back[id].map(function (p) { return '- ' + (VERIFY_SAYS[p.kind] || p.kind) + ': ' + p.text; }))); });
  }

  // ---- the build of the technology: it proves that the units fit each other
  const key = codeKey(v.res.code);
  if (B.stack !== key) {
    B.waits = { what: 'stack', code: key }; save();
    const npm = function (c) { return 'npm --prefix "' + slash(web) + '" ' + c; };
    // A package.json that is not the recorded one (a newer template) goes with its lock file, which the tool does not read, so no
    // check sees it: npm ci refuses a pair that differs. And what was installed for the old one is installed anew.
    const pkg = T.profile.web + '/package.json', lock = T.profile.web + '/package-lock.json';
    const was = P.map && P.map.files ? P.map.files[pkg] : null;
    const newPackage = !!was && !!v.scan[pkg] && v.scan[pkg].hash !== was.code;
    if (newPackage && fs.existsSync(path.join(T.dir, lock))) fs.copyFileSync(path.join(T.dir, lock), path.join(outDir, lock));
    const install = newPackage || !fs.existsSync(path.join(web, 'node_modules'));
    // a project with a server side has one more command, the check of its server side, after the commands of the browser side
    const serverFile = hasServerSide(A) ? slash(path.join(outDir, T.profile.api, 'kavana', 'server.py')) : null;
    const count = (install ? 2 : 1) + (serverFile ? 1 : 0);
    L.push('STEP: THE BUILD OF THE TECHNOLOGY   (it proves that the units fit each other)');
    L.push('Run ' + (count === 1 ? 'this command' : (count === 2 ? 'these two' : 'these three') + ' commands, one after the other') + ':', '');
    if (install) L.push(npm(T.profile.npm.install));
    L.push(npm(T.profile.npm.build), '');
    if (serverFile) L.push('python "' + serverFile + '" --check', 'Where the command python is not found, use python3.', '');
    // a pipe hides the exit code of a command, and a cut output loses the names of the files that failed
    L.push('Run each exactly as it is printed, with nothing added to it: no pipe, no `tail`, no redirection. If a command fails, all of what it printed is needed.', '');
    L.push('If ' + (count === 1 ? 'it passes' : count === 2 ? 'both pass' : 'all three pass') + ', run:', cmd('next --ok'), '');
    L.push('If ' + (count === 1 ? 'it' : 'one of them') + ' fails, save everything it printed into the file below (with the Write tool), and run the command after it. Do not try to fix the code yourself.', slash(failedFile), cmd('next --failed'));
    return print();
  }

  // ---- stage 5, the part of an agent: does the code do what the descriptions say
  const touchedBy = nameMap();
  (v.res.touched || []).forEach(function (t) { const i = t.at.indexOf('/'); const id = i < 0 ? t.at : t.at.slice(0, i); if (id) (touchedBy[id] = touchedBy[id] || []).push(i < 0 ? '*' : t.at.slice(i + 1)); });
  const wanted = [];
  A.units.forEach(function (u) {
    const w = work.find(function (x) { return x.id === u.id; });
    const places = checkPlaces(A, u, w && w.change !== 'recheck' ? w : null, null);
    const tb = touchedBy[u.id];   // code that was touched without being named is checked again, where it has a description
    if (tb) u.clauses.forEach(function (c) { if (hasDescription(A, u, c) && (tb.indexOf('*') >= 0 || tb.indexOf(c.key) >= 0) && places.indexOf(c) < 0) places.push(c); });
    if (places.length && B.checked[u.id] !== unitCodeKey(v.res.code, u.id)) wanted.push({ unit: u, places: places });
  });
  if (wanted.length) {
    const sheets = heSheets(P, A, wanted, v.scan, v.texts, T.profile);   // hebrew
    fs.rmSync(dirs.check, { recursive: true, force: true }); fs.mkdirSync(dirs.check, { recursive: true });
    const files = sheets.map(function (s, i) { const f = path.join(dirs.check, 'sheet-' + (i + 1) + '.md'); fs.writeFileSync(f, s.text + '\n', 'utf8'); return f; });
    B.waits = { what: 'check', code: key, units: wanted.map(function (w) { return w.unit.id; }), addresses: sheets.reduce(function (a, s) { return a.concat(s.addresses); }, []) }; rememberEffort(); save();
    const n = B.waits.addresses.length;
    L.push('STEP: CHECK   (stage 5: does the code do what the descriptions say; ' + n + (n === 1 ? ' place' : ' places') + ')');
    forTheUser();
    if (files.length === 1) L.push('Start the agent ' + agentOf('checker') + '. Give it exactly this line and nothing else:', '', 'sheet: ' + slash(files[0]), '');
    else { L.push('Start ' + files.length + ' ' + agentOf('checker') + ' agents at the same time: one message with one Agent call for each. Give each exactly its one line and nothing else:', ''); files.forEach(function (f, i) { L.push((i + 1) + '. ' + agentOf('checker'), 'sheet: ' + slash(f), ''); }); }
    agentNotes(['checker']).forEach(function (x) { L.push(x); });
    L.push('If ' + (files.length === 1 ? 'it answers' : 'all of them answer') + ' with the word passed, run:', cmd('next --ok'), '');
    L.push('Otherwise save ' + (files.length === 1 ? 'its answer' : 'every answer that is not the word passed') + ', word for word, into the file below (with the Write tool), and run the command after it. Do not try to fix the code yourself.', slash(failedFile), cmd('next --failed'));
    return print();
  }

  // ---- stage 6: record
  const g2 = reviewGate(A, P.review);
  if (!g2.ok) { save(); L.push('STOP: THE SOURCE NO LONGER PASSES ' + (g2.errors ? 'STAGE 1' : 'STAGE 2') + ' (' + (g2.errors ? g2.errors + ' error(s)' : g2.text) + '). Nothing was recorded.', 'Run:', again); return print(); }
  const levels = {}; work.forEach(function (w) { levels[w.id] = Math.min(B.units[w.id].level, 5); });
  if (recordBuild(P, A, v, levels, opts).replaced && B.notes.indexOf(REPLACED) < 0) B.notes.push(REPLACED);
  const WORD = { 'new': 'ADD', changed: 'CHANGE', rebuild: 'BUILD AGAIN', recheck: 'RE-CHECK' };
  const S = [];
  S.push('DONE: the build is recorded.   (source ' + projectFingerprint(A) + ', ' + A.units.length + ' units)', '');
  S.push('What was built');
  work.forEach(function (w) {
    const st = B.units[w.id]; const lv = Math.min(st.level, 5);
    S.push('  ' + (WORD[w.change] + '            ').slice(0, 13) + w.id + '    ' + (lv >= 4 ? 'kavana-planner-' + lv + ', then kavana-builder-3' : 'kavana-builder-' + lv)
      + (w.change === 'changed' ? '    ' + w.clauses.map(function (c) { return c.op + ' ' + c.key; }).join(', ') : ''));
  });
  removed.forEach(function (it) { S.push('  REMOVE       ' + it.id); });
  if (!work.length && !removed.length) S.push('  no unit: only the fixed part of the project changed, as the notes say');
  // when CLAUDE_CODE_EFFORT_LEVEL was set at a step of the builders or of the checker, or is set now: the agents ran at its level
  const ranAt = typeof B.effortReplaced === 'string' && B.effortReplaced.trim() ? B.effortReplaced : effortLevel;
  if (ranAt) S.push('', 'Effort of the agents', '  every agent of this build ran at ' + oneLine(JSON.stringify(ranAt)) + ' (CLAUDE_CODE_EFFORT_LEVEL), and not at the level of its page', 'Say this to the user in a few words.');
  if (B.decisions.length) {
    S.push('', 'Decisions of the builders, now written into the agent lines of the source');
    B.decisions.forEach(function (d) {
      // a decision is the text of a builder, and an agent line is a text of the source: the lines of a text after its first line
      // stand under its first character, deeper than the labels of the tool (now:, was:)
      if (!d.lines) { const lead = '  ' + d.at + ': '; S.push(lead + hang(d.text, lead.length)); return; }
      S.push('  ' + d.at + ': its agent lines were given anew');
      d.lines.forEach(function (x) { S.push('      now:  ' + hang(x, 12)); });
      (d.was || []).forEach(function (x) { S.push('      was:  ' + hang(x, 12)); });
    });
  }
  if (B.refused.length) { S.push('', 'Decisions that were not written into the source'); B.refused.forEach(function (d) { const lead = '  ' + d.at + ': '; S.push(lead + hang(d.text, lead.length) + '   (' + d.why + ')'); }); }
  // decision 29, for a clause that has no description: the yes of the user that opened it for this build
  if (Object.keys(B.allowed).length) { S.push('', 'Code that changed with a yes of the user, although its source did not change   (recorded for this build only)'); Object.keys(B.allowed).sort().forEach(function (ad) { const lead = '  ' + ad + ': '; S.push(lead + hang(B.allowed[ad], lead.length)); }); }
  // What the review wrote anew in descriptions that had their intent, and what builders reported: every decision
  // that was corrected or deleted, with its place in the source and its earlier wording.
  const fixed = (P.review && Array.isArray(P.review.fixed) ? P.review.fixed : []);
  const placeOf = function (at) { const loc = locate(A, at); return loc ? '   (' + loc.file + ', line ' + lineOf(loc.file, loc.s) + ')' : ''; };
  const agentFixes = fixed.filter(function (f) { return f.kind === 'agent'; }), intentFixes = fixed.filter(function (f) { return f.kind === 'intent'; });
  if (agentFixes.length || B.dropped.length) {
    S.push('', 'Decisions that were corrected or deleted   (an agent line always yields to the lines above it, and a description holds at most ' + AGENT_LINES + ' agent lines of at most ' + AGENT_CHARS + ' characters)');
    agentFixes.forEach(function (f) {
      const why = [f.long ? 'it was over the limit' : '', f.file ? 'its decisions are now in the file ' + oneLine(f.file) : ''].filter(Boolean).join(', ');
      S.push('  ' + f.at + placeOf(f.at) + '   by the review' + (why ? ': ' + why : ''));
      (f.was || []).forEach(function (x) { S.push('      was:  ' + hang(x, 12)); });
      if ((f.now || []).length) f.now.forEach(function (x) { S.push('      now:  ' + hang(x, 12)); }); else if ((f.was || []).length) S.push('      now:  (deleted)');
    });
    B.dropped.forEach(function (d) { S.push('  ' + d.at + placeOf(d.at) + '   by the builder of ' + d.by + ', which built by the lines above it', '      was:  ' + hang(d.was, 12), '      now:  (deleted)'); });
  }
  if (intentFixes.length) {
    S.push('', 'Intent lines that the review wrote anew, because their human lines were edited');
    intentFixes.forEach(function (f) { S.push('  ' + f.at + placeOf(f.at), '      was:  ' + hang(f.was[0], 12), '      now:  ' + hang(f.now[0], 12)); });
  }
  if (B.deleted.length) { S.push('', 'Files that the tool deleted, because their unit or their clauses are gone from the source'); B.deleted.forEach(function (f) { S.push('  ' + f); }); }
  // A clause that left the source of a unit that stays: the list of what was built shows it only as - and its key, on the
  // line of its unit. Its code was taken out of the file, and no file was deleted for it.
  const leftSource = [];
  work.forEach(function (w) { if (w.change === 'changed') w.clauses.forEach(function (c) { if (c.op === '-') leftSource.push(w.id + '/' + c.key); }); });
  if (leftSource.length) { S.push('', 'Clauses that left the source, and whose code was removed'); leftSource.forEach(function (a) { S.push('  ' + a); }); }
  // decision 29: what the tool put back, what it could not put back, and what a hand changed before this build
  const lostT = (v.res.touched || []).filter(function (t) { return changedSinceStart(B, t, v); }), handT = (v.res.touched || []).filter(function (t) { return !changedSinceStart(B, t, v); });
  if (B.restored.length) { S.push('', 'Code that a builder changed although the work order does not name it   (the tool put it back exactly as it was, and checked the build again)'); B.restored.forEach(function (y) { S.push('  ' + y); }); }
  if (lostT.length) { S.push('', 'Code that was changed during this build although the work order does not name it, and that the tool could not put back   (its copy from the start of the build is gone; where it has a description, the checker read it again)'); lostT.forEach(function (t) { S.push('  ' + t.text); }); }
  if (handT.length) { S.push('', 'Code that was changed by hand since the last build   (the tool did not put it back; where it has a description, the checker read it again)'); handT.forEach(function (t) { S.push('  ' + t.text); }); }
  // decision 28: how many of the values that the source states exactly were looked for in the code, and which were not
  if (v.res.values && !v.res.values.none) {
    const left = v.res.values.unchecked;
    S.push('', 'Declared values   (what the source states exactly: the addresses of the pages, the values given to webparts, the theme, the signals)');
    S.push('  ' + v.res.values.checked + ' were checked against the code, and each is in the code of its clause.');
    if (!left.length) S.push('  None was left unchecked.');
    else { S.push('  ' + left.length + ' could not be checked with certainty, and ' + (left.length === 1 ? 'was' : 'were') + ' left unchecked:'); left.forEach(function (y) { S.push('    ' + y.at + '   ' + y.what + '   (' + y.why + ')'); }); }
  }
  if (B.notes.length) { S.push('', 'Notes'); B.notes.forEach(function (n) { S.push('  ' + n); }); }
  // the note of the tool already begins with "not checked, because": it stands here once, with a capital letter
  v.res.notes.forEach(function (n) { if (/server side/.test(n)) S.push('', /^not checked, because/.test(n) ? n.charAt(0).toUpperCase() + n.slice(1) : 'Not checked: ' + n); });
  S.forEach(function (x) { L.push(x); });
  openQuestions();
  // a project with a server side is shown by its server, at the address that the server gives; one with no server side by the browser side
  if (hasServerSide(A)) L.push('', 'Nobody has looked at the site in a browser.', 'The command that shows the site:   python "' + slash(path.join(outDir, T.profile.api, 'kavana', 'server.py')) + '"', 'Then open http://127.0.0.1:8000/');
  else L.push('', 'Nobody has looked at the site in a browser.', 'The command that shows the site:   npm --prefix "' + slash(web) + '" ' + T.profile.npm.show);
  L.push('', 'This is the last step. Pass on to the user everything that this step lists, in plain words and in terms of the Kavana source: units and descriptions, and not the generated code. That is: what was built or changed; every decision that is now in the source; the decisions that were not written, each with its reason; every line that the review or a builder corrected or deleted, with its earlier wording; code that changed with a yes of the user; code that the tool put back, and code that was changed by hand; every file that the tool deleted, by its name; every clause that left the source, by its address; the declared values that could not be checked; the notes; the open questions; and the one command that shows the site. A list that this step does not print has nothing in it. Do not start a server unless the user asks.');
  fs.writeFileSync(path.join(P.stateDir, 'last-build.md'), L.join('\n') + '\n', 'utf8');
  // what the review corrected is now reported: the next build does not list it again
  if (fixed.length) { P.review.fixed = []; P.writeState('review.json', P.review); }
  fs.rmSync(path.join(P.stateDir, 'build.json'), { force: true });
  fs.rmSync(failedFile, { force: true });
  return print();
}

// ---------------------------------------------------------------- kavana ide (12-plan-reverse.md, 10.5): two pages of the IDE
// The page of the IDE stands next to the tool (build.mjs writes it). The project goes into its element kavanaProject, as
// JSON: after-review.html holds the source as it is, with its review and its notes; before-review.html holds it as the
// human wrote it, with every description cut back to its human line, and no review.
const IDE_ELEMENT = '<script type="application/json" id="kavanaProject">';   // in the page, with null in it
const IDE_BLURB = 'The Kavana files of this project. An edit here stays in this page: it does not reach the files of the project.';
// Every description that has a human line, cut back to that line as it stands in the file. An api entry whose block has no
// human line gets empty parentheses. Where a text alone would be read as a value and not as a description (a value that
// is described in words), the block stays, with the human line only.
function beforeReview(A) {
  const cuts = [];   // { f: the file, s, e: what is replaced, text: by what, raw: the human line in it, block: the other form }
  A.order.forEach(function (f) {
    const text = A.files[f].text, seen = new Set();
    const walk = function (n) {
      if (!n || typeof n !== 'object' || seen.has(n)) return;
      seen.add(n);
      if (n.kind === 'entry' && n.words && !n.words.short && !n.words.human) { cuts.push({ f: f, s: n.argsS, e: n.argsE, text: '()' }); return; }
      if (n.kind !== 'words') { Object.keys(n).forEach(function (k) { walk(n[k]); }); return; }
      if (n.short || !n.human) return;
      const raw = humanAsWritten(text, n), block = '{ human: ' + raw + ' }';
      if (!n.isBody) { const r = wordsEditRange(text, n); cuts.push({ f: f, s: r.s, e: r.e, text: r.lead + raw, raw: raw, block: r.lead + block }); return; }
      // the whole body of a function is one description: its braces stay
      const indent = /^[ \t]*/.exec(text.slice(text.lastIndexOf('\n', n.s - 1) + 1, n.s))[0];
      cuts.push({ f: f, s: n.s, e: n.e, text: text.slice(n.s, n.e).indexOf('\n') < 0 ? '{ ' + raw + ' }' : '{\n' + indent + '    ' + raw + '\n' + indent + '}', raw: raw, block: block });
    };
    walk(A.files[f].ast);
  });
  // The files with the cuts, each made from the end of its file to its start. at: where each human line stands now.
  const apply = function () {
    const files = {}, at = [];
    A.order.forEach(function (f) {
      const mine = cuts.filter(function (c) { return c.f === f; }).sort(function (a, b) { return a.s - b.s; });
      let t = A.files[f].text, moved = 0;
      mine.forEach(function (c) { if (c.raw) at.push({ cut: c, pos: c.s + moved + c.text.indexOf(c.raw) }); moved += c.text.length - (c.e - c.s); });
      mine.reverse().forEach(function (c) { t = t.slice(0, c.s) + c.text + t.slice(c.e); });
      files[f] = t;
    });
    return { files: files, at: at };
  };
  let made = apply();
  // every human line is still read as a description; where it is not, its block stays
  const read = new Set(analyze(made.files, {}, A.input.libs, A.input.unread, A.input.opts).words.map(function (w) { return w.file + '\n' + w.node.s; }));
  const lost = made.at.filter(function (x) { return !read.has(x.cut.f + '\n' + x.pos); });
  if (lost.length) { lost.forEach(function (x) { x.cut.text = x.cut.block; }); made = apply(); }
  return made.files;
}
// The two pages of the IDE of the project as it is now: { files, serve: the line that serves them, write: writes them }.
// Everything that can fail fails here, before anything is written.
function idePages(P) {
  const A = P.A, g = reviewGate(A, P.review);
  if (g.errors) fail('stage 1 has ' + g.errors + ' error(s). Fix the source first.');
  if (Object.keys(A.libs).length) fail('kavana ide does not show libraries yet.');
  const from = path.join(path.dirname(TOOL_FILE), 'ide.html');
  if (!fs.existsSync(from)) fail('the page of the IDE is not next to the tool: ' + slash(from) + '. Nothing was written.');
  const page = fs.readFileSync(from, 'utf8');
  const empty = IDE_ELEMENT + 'null</script>';
  if (page.indexOf(empty) < 0) fail('the page of the IDE next to the tool takes no project, it is of another version: ' + slash(from) + '. Nothing was written.');
  const lf = function (texts) { const got = {}; Object.keys(texts).forEach(function (n) { got[n] = texts[n].replace(/\r\n/g, '\n'); }); return got; };
  const after = { title: A.website && A.website.node.name ? A.website.node.name : path.basename(P.root), blurb: IDE_BLURB, view: 'after', existing: P.existing,
    files: lf(P.he.files), side: lf(P.side), review: P.review, replies: (P.review && P.review.replies) || {}, notes: P.notes };
  const before = Object.assign({}, after, { view: 'before', files: lf(beforeReview(A)), side: {}, review: null, replies: {}, notes: {} });
  const dir = path.join(P.stateDir, 'ide');
  const pages = [before, after].map(function (x) { return { file: path.join(dir, x.view + '-review.html'), data: x }; });
  return {
    files: pages.map(function (x) { return x.file; }),
    serve: 'node "' + slash(path.join(path.dirname(TOOL_FILE), 'serve-ide.mjs')) + '" "' + slash(dir) + '"',
    write: function () {
      fs.mkdirSync(dir, { recursive: true });
      pages.forEach(function (x) {
        // every < is written as \u003c, so that no text of the project closes the element; a function puts it in, so that $& stays as it is
        const json = JSON.stringify(x.data).replace(/</g, '\\u003c');
        fs.writeFileSync(x.file, page.replace(empty, function () { return IDE_ELEMENT + json + '</script>'; }), 'utf8');
      });
    }
  };
}
function writeIdePages(P) {
  const ide = idePages(P);
  // R14: in a project of existing code every path is looked at before the first write
  if (P.mustWrite) P.mustWrite((P.ignorePaths ? P.ignorePaths() : []).concat(ide.files));
  P.ensureIgnore();
  ide.write();
  ide.files.forEach(function (f) { out(slash(f)); });
  out(ide.serve);
}

// The commands, as data. The help prints them, and `kavana help --json` hands them to whoever lists them:
// the docs page about the tool is made from that answer, so it cannot name a command that the tool does not have.
const COMMAND_HELP = [
  ['init [--existing]', 'a new project: its settings (kavana.json), the folder of the Kavana files, the .gitignore, and .claude/settings.json (it turns CLAUDE_CODE_EFFORT_LEVEL off for the project). --existing: for code that is there already, which Kavana describes'],
  ['next [--ok | --failed | --retry]', 'the whole build, one step at a time: does what needs no agent, and prints the one step that does. --code or --source: existing code, the side that is right, when a STOP asks for it'],
  ['agents', 'who does the work of each kind of agent: an agent of the plugin, a Claude agent with its own model and effort, or a command line'],
  ['agents approve', 'approve the command lines of this project on this computer. Run it only after the user said yes to exactly those lines'],
  ['commands', 'the checks of a project of existing code, "commands" in kavana.json, and whether this computer approved them'],
  ['commands approve <code>', 'approve exactly the list that was shown, for this folder on this computer. Run it only after the user said yes to it'],
  null,
  ['check [--json] [--all]', 'stage 1: parse and check every .kav file'],
  ['review request [--all]', 'stage 2: print the review request for the agent. After the first review it is about what changed; --all asks for all of it'],
  ['review apply <answer.json | ->', 'stage 2: write the agent\'s lines into the source, save the review. --all: the answer is about the whole project'],
  ['review status', 'stage 2: what still stands between the source and a build'],
  ['review reply <id> "<answer>"', 'stage 2: save the human\'s answer to a finding'],
  ['brief [unit] [--write]', 'stage 3: the brief of one unit, or of all of them'],
  ['plan [--json]', 'stage 3: what the source asks for and the mapping says was not built yet, as a work order'],
  ['scaffold <template folder>', 'stage 4: copy the fixed part of a project into the output folder; never overwrites'],
  ['decide <address> "<text>"', 'stage 4: write a builder\'s decision into an agent line of its own, in a description'],
  ['decide <address> --set "<line>"…', 'the agent lines of that description, given anew: one to three lines'],
  ['places <answer.json>…', 'existing code: turn the ranges that the mappers answered into places in the code, keep them in .kavana/places.json, and check them'],
  ['verify [--json | --sheets]', 'stage 5: every clause has code, all code has a clause, and a change stayed inside the clauses of its work order. --sheets: existing code whose mapping passes, write the check sheets of every place'],
  ['record [--force | --accept-touched]', 'stage 6: write the mapping next to the code, and the local record of this machine. --accept-touched: see verify'],
  ['map [--json]', 'what talks to what, and the loose ends'],
  ['entry', 'everything that can come in from outside'],
  ['explain <file>:<line> [--question]', 'what the tool knows about a place; --question prints the question for the agent'],
  ['note <address> "<text>"', 'save an explanation, dated today, tied to the place as it is written now'],
  ['notes', 'all notes, and whether each is still up to date'],
  ['units', 'all units, their effort level and their clauses'],
  ['ide', 'two pages of the IDE in .kavana/ide/, the project before and after its review, and the line that serves them'],
  ['hebrew [apply [file] | ide]', 'a project written in Hebrew: what waits for its English; apply writes it; ide: the Hebrew IDE with the project']   // hebrew
];
const HELP = [
  'kavana ' + VERSION + ': the deterministic tool of the Kavana language. It never calls a model.',
  '',
  'usage: kavana <command> [--dir <project folder>]',
  ''
].concat(COMMAND_HELP.map(function (c) { return c ? '  ' + c[0] + ' '.repeat(Math.max(1, 36 - c[0].length)) + c[1] : ''; }), [
  '',
  'A project is a folder with .kav files, in src/ when that folder exists. The generated code goes to app/, with its mapping',
  '(app/' + MAP_FILE + '). The review and the notes are kept in .kavana/, next to the working files of this machine.',
  'kavana.json: "repository": "everything" | "kavana" (what goes into the repository), "compare": "content" | "git" (what decides what to build).',
  'When CLAUDE_CODE_EFFORT_LEVEL is set, it replaces the effort level of every agent: kavana next says so in every step that starts agents, and kavana init turns it off for the project (.claude/settings.json).'
]).join('\n');

// ---------------------------------------------------------------- the options of the commands
// An option is --name, and a text that only starts with two dashes ("--no, it changes every day") is a text. Four
// options take the next argument as their value. Each command knows the options that are listed for it here and
// the ones that every command knows. Any other option is refused before anything is done: it was most likely
// mistyped, and a command that ignored it would do what the user did not ask for. For review the key holds the
// subcommand, which is the first plain argument after it. The key of agents does the same for agents approve.
const OPTION = /^--[a-z][a-z0-9-]*(=.*)?$/i;
const OPTIONS_WITH_VALUE = ['--dir', '--date', '--by', '--stacks'];
const OPTIONS_OF_EVERY_COMMAND = ['dir', 'date', 'stacks', 'help', 'version'];
const OPTIONS_OF = {
  init: ['existing'], next: ['ok', 'failed', 'retry', 'code', 'source'], agents: [], 'agents approve': [], commands: [], 'commands approve': [], check: ['json', 'all'], 'review request': ['all'], 'review apply': ['all'], 'review status': [], 'review reply': [],
  brief: ['write'], plan: ['json'], scaffold: [], decide: ['set'], places: [], verify: ['json', 'sheets'], record: ['force', 'accept-touched'], map: ['json'], entry: [],
  explain: ['question'], note: ['by'], notes: [], units: [], help: ['json'], version: [],
  hebrew: []   // hebrew
};
OPTIONS_OF.ide = [];   // kavana ide takes no option
// help and version are not in COMMAND_HELP: the help is the list itself
const BARE_USAGE = [['help [--json]', 'the list of the commands, as text; --json gives it as data'], ['version', 'the version of the tool']];
// The first option that the command does not know, as it was typed, with the usage of the command: one message, or
// null. cmd: the first plain argument, args: the plain arguments after it, flags: every option, as it was typed.
// With no command, or a command that the tool does not have, there is nothing to say about options: main says that.
function unknownOption(cmd, args, flags) {
  const has = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };
  if (!cmd || !(cmd === 'init' || cmd === 'help' || cmd === 'version' || has(COMMANDS, cmd))) return null;
  const sub = (cmd === 'review' || cmd === 'agents' || cmd === 'commands') && args[0] && has(OPTIONS_OF, cmd + ' ' + args[0]) ? args[0] : null;
  const name = sub ? cmd + ' ' + sub : cmd;
  const known = OPTIONS_OF_EVERY_COMMAND.concat(has(OPTIONS_OF, name) ? OPTIONS_OF[name] : []);
  const bad = flags.find(function (f) { return known.indexOf(f.slice(2)) < 0; });
  if (bad === undefined) return null;
  // the line of every entry of this command: for review, of that subcommand, or all four when it is not known
  const lines = COMMAND_HELP.concat(BARE_USAGE).filter(function (c) { return c && (c[0] === name || c[0].indexOf(name + ' ') === 0); });
  return 'unknown option ' + bad + ' for  kavana ' + name + '. Nothing was done.\nusage:\n'
    + lines.map(function (c) { return '  kavana ' + c[0] + '   ' + c[1]; }).concat(['  every command also takes  --dir <project folder>']).join('\n');
}

function main(argv) {
  const opts = {}; const args = []; const flags = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (OPTIONS_WITH_VALUE.indexOf(a) >= 0) { flags.push(a); opts[a.slice(2)] = argv[++i]; }
    else if (OPTION.test(a)) { flags.push(a); opts[a.slice(2)] = true; }
    else args.push(a);
  }
  const cmd = args.shift();
  const unknown = unknownOption(cmd, args, flags);
  if (unknown) fail(unknown);
  if (cmd === 'help' && opts.json) return out(JSON.stringify(COMMAND_HELP.filter(Boolean).map(function (c) { return { usage: c[0], does: c[1] }; }), null, 2));
  if (!cmd || cmd === 'help' || opts.help) return out(HELP);
  if (cmd === 'version' || opts.version) return out(VERSION);
  if (cmd === 'init') return initProject(path.resolve(opts.dir || '.'), !!opts.existing);
  if (!Object.prototype.hasOwnProperty.call(COMMANDS, cmd)) fail('unknown command: ' + cmd + '\n\n' + HELP);
  const P = loadProject(path.resolve(opts.dir || '.'), { empty: cmd === 'next' });
  COMMANDS[cmd](P, heArgs(P, args), opts);   // hebrew: an address may be written with Hebrew names
}
try { main(process.argv.slice(2)); }
catch (e) {
  // a file or a folder that the system did not let the tool read or write: one line, and no trace
  if (e && typeof e.code === 'string' && /^E[A-Z]+$/.test(e.code) && typeof e.syscall === 'string') fail((e.path ? slash(e.path) + ': ' : '') + systemSays(e) + '. Nothing more was done.');
  throw e;
}
