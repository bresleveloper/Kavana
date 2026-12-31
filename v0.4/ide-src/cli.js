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
  // "code": "existing": the project describes code that is there already. leave names folders that are not mapped, read what is read though its kind, .gitignore or a folder that is never walked leave it out, commands are the checks of that code, and only what is mapped first.
  if (v.code !== undefined && v.code !== 'existing') return { problem: whose + ': "code" is ' + oneLine(JSON.stringify(v.code)) + ', and it can only be "existing". Leave it out for a project that Kavana builds.' };
  for (const k of ['leave', 'read', 'commands', 'only']) {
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
  units: ['map', ['fields', { hash: 'text', level: 'number', fails: 'number', asked: 'bool', built: 'bool', planned: 'bool', last: 'bool', decisionsBack: 'bool', again: 'bool', problem: 'text', files: TEXT_LIST, back: TEXT_LIST, putBack: TEXT_LIST, held: TEXT_LIST }]],
  problems: ['map', 'number'], open: ['list', ['fields', { unit: 'text', lines: TEXT_LIST }]],
  checked: ['map', 'text'], forced: ['map', 'any'], allowed: ['map', 'text'],
  decisions: ['list', ['fields', { by: 'text', at: 'text', text: 'text', lines: TEXT_LIST, was: TEXT_LIST }]],
  refused: ['list', ['fields', { by: 'text', at: 'text', text: 'text', why: 'text' }]],
  dropped: ['list', ['fields', { by: 'text', at: 'text', was: 'text' }]],
  notes: TEXT_LIST, deleted: TEXT_LIST, restored: TEXT_LIST,
  reviewFails: 'number', reviewNote: 'text', reviewShow: 'bool', reviewRetried: 'bool', noPlace: 'bool', stack: 'text', stackAgain: 'bool', arrived: 'text',
  // the frame, the files that no description claims, and what the commands of the technology did
  frameNew: 'bool', frameRound: 'bool', frameDone: 'bool', siteOpen: 'bool', frameSnap: ['map', 'text'], out: 'text',
  claims: ['map', 'text'], none: ['map', 'text'], passed: ['map', 'text'], made: TEXT_LIST, notRun: TEXT_LIST, byCommands: ['map', 'text'], numbers: ['map', 'number'],
  // what was taken out of the files of others, with who wrote it; the files of other units while the site is made again,
  // and whether a builder of one of them was asked in this build
  unplaced: ['list', ['fields', { f: 'text', unit: 'text' }]], others: ['map', 'text'], unitsAsked: 'bool',
  // the packages with a known critical problem, whether it was not checked again since, whether the site was sent to raise
  // it, and whether the session was asked to look: since the frame was made, and at all in this build
  critical: TEXT_LIST, criticalUnchecked: 'bool', criticalTried: 'bool', looked: 'bool', audited: 'bool',
  start: ['fields', { files: ['map', 'text'], clauses: ['map', 'text'], where: ['map', TEXT_LIST], all: ['map', 'number'] }],
  waits: ['or', 'null', ['fields', { what: 'text', code: 'text', units: TEXT_LIST, addresses: TEXT_LIST, commit: 'text', before: ['map', 'text'], audit: 'bool', unclaimed: ['list', ['fields', { f: 'text', hash: 'text' }]], idle: 'bool' }]]
}];
function buildProblem(B) {
  const bad = shapeProblem(B, BUILD_SHAPE, 'build.json');
  if (bad) return bad;
  const W = B.waits;
  return W && W.what === 'check' && !(Array.isArray(W.units) && Array.isArray(W.addresses)) ? '"waits" of a check names no units or no addresses' : null;
}
// how.empty (kavana next): a project of existing code may have no Kavana file yet, nor the folder for them (git keeps no
// empty one), for the mapping writes them. how.area: one area of a large code base (areaScope in areas.js): its Kavana files
// are in a folder of their own below "source", its state is in .kavana/areas/<name>/, and its code is what it holds.
function loadProject(root, how) {
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) fail('no such folder: ' + root);
  let settings = {};
  const sf = path.join(root, 'kavana.json');
  if (fs.existsSync(sf)) settings = readSettings(sf, 'kavana.json');
  const F = projectFolders(root, settings);   // the folders that the settings name, checked before anything else (ט35)
  const area = (how && how.area) || null;
  const srcDir = area ? path.join(F.srcDir, area.name) : F.srcDir;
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
      A = analyze(he.files, side, he.libs, unread, heOptions(he, existing));   // hebrew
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
  const stateName = area ? '.kavana/areas/' + area.name : '.kavana', stateDir = path.join(root, stateName);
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
    try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { wrongShape(stateName + '/' + name, is, NOT_JSON); }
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
  if (review !== undefined) { const bad = reviewProblem(review); if (bad) wrongShape(stateName + '/review.json', REVIEW_IS, bad); }
  if (review && review.form !== FORM) { earlier.review = true; review = null; }
  if (review === undefined) review = null;
  // the names in these files come from outside: every table is looked up among its own names only
  if (review) ['units', 'seen', 'replies'].forEach(function (k) { if (review[k] !== undefined) review[k] = nameMap(review[k]); });
  const notesFile = readJson('notes.json', undefined, NOTES_IS);
  if (notesFile !== undefined) { const bad = notesProblem(notesFile); if (bad) wrongShape(stateName + '/notes.json', NOTES_IS, bad); }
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
    root: root, srcDir: srcDir, stateDir: stateDir, stateName: stateName, area: area, outDir: outDir, outName: outName, existing: existing, mapFile: mapFile, settings: settings, files: files, side: side, A: reread(),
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
  P.built = builtOf(P, P.map, P.texts);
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
    P.texts = texts; P.writeState('built-source.json', texts); P.built = builtOf(P, P.map, texts);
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
// What Kavana had no way for in this project, and what was done instead: one file, also where the code is mapped in areas.
// One line each, masked, at most 300 characters, never twice. Nothing sends it, git does not take it, and writing it never
// stops a step.
const MISSING_FILE = '.kavana/missing.md';
const MISSING_HEAD = ['What Kavana had no way for in this project, and what was done instead.', 'Nothing sends this file.',
  'You may send it to the makers of Kavana: issues of https://github.com/bresleveloper/Kavana'];
function missingPart(line) { return line.replace(/^- \S+ · \S+ · /, ''); }
// entries: [[what was missing, what was done instead]]. The number of lines added, or null when the file cannot be written.
function noteMissing(root, entries, opts) {
  if (!entries.length) return 0;
  const file = path.join(root, MISSING_FILE);
  if (mayWrite(root, [file])) return null;
  try {
    const had = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : MISSING_HEAD.join('\n') + '\n';
    const said = new Set(had.split('\n').map(missingPart)), add = [];
    const clean = function (x) { return oneLine(maskShapes(String(x))).trim(); };
    entries.forEach(function (e) {
      // what was done stays whole, and what was missing takes the room that is left
      const head = '- ' + isoToday(opts) + ' · ' + NAME + ' · ', did = clean(e[1]).slice(0, 150);
      const line = head + clean(e[0]).slice(0, 300 - head.length - 3 - did.length) + ' → ' + did, part = missingPart(line);
      if (!said.has(part)) { said.add(part); add.push(line); }
    });
    if (add.length) {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, had.replace(/\n*$/, '\n') + add.join('\n') + '\n', 'utf8');
    }
    return add.length;
  } catch (e) {
    if (e && typeof e.code === 'string') return null;   // the list is a help, and no step waits for it
    throw e;
  }
}
// the line of a DONE that names the list, once
function missingSaid() { return 'What Kavana had no way for in this project is listed in ' + MISSING_FILE + '. Nothing sends it.'; }
// decorators that Kavana does not know, as entries of the list
function unknownDecorators(A) {
  const L = [];
  A.order.forEach(function (f) {
    A.files[f].diags.forEach(function (d) { const m = d.code === 'K030' && /'@([^']+)'/.exec(d.msg); if (m) L.push(['the decorator @' + m[1], 'passed to the agent as it is']); });
  });
  return L;
}
// Every freedom-zone that was built, as entries of the list: its words, and the kinds of the files that hold its code.
function builtZones(A, scan) {
  const by = regionsByAddress(scan);
  return zonesOf(A).map(function (z) {
    const files = z.where.indexOf('/') < 0 ? Object.keys(scan).filter(function (f) { return scan[f].unit === z.where && !scan[f].binary; })
      : (by[z.where] || []).map(function (r) { return r.file; });
    const kinds = files.sort().map(function (f) { return path.basename(f).replace(/^.*(?=\.)/, ''); }).filter(function (k, i, a) { return a.indexOf(k) === i; });
    return kinds.length ? [z.title + ': ' + (wordsLine(z.words, 'human') || wordsLine(z.words, 'intent')), 'built in ' + kinds.join(', ') + ' files'] : null;
  }).filter(Boolean);
}
// kavana missing: without words, the list and where it stands; with what was missing and what was done instead, a line of it
function missingCommand(root, args, opts) {
  const file = path.join(root, MISSING_FILE);
  if (args.length && (args.length !== 2 || !args[0].trim() || !args[1].trim())) fail('usage: kavana missing ["<what Kavana has no way for>" "<what you did instead>"]. Nothing was done.');
  if (!isFolder(root)) fail('no such folder: ' + root);
  const no = mayWrite(root, [file]);
  if (no) fail(no, 2);
  if (!args.length) return out(fs.existsSync(file) ? slash(file) + '\n\n' + fs.readFileSync(file, 'utf8').replace(/\n+$/, '') : 'Nothing is listed yet: ' + slash(file));
  const added = noteMissing(root, [args], opts);
  if (added === null) fail(MISSING_FILE + ' could not be written. Nothing was done.', 2);
  out(added ? 'Listed in ' + MISSING_FILE + '. Nothing sends it.' : 'That is listed already in ' + MISSING_FILE + '.');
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
// What installing and bundling make is no code: not the folders of the packages, of the bundle and of git, and not the cache that
// Python writes next to its files (__pycache__).
const SKIP_DIRS = { node_modules: 1, dist: 1, '.git': 1, __pycache__: 1 };
ownNamesOnly(SKIP_DIRS);   // a folder named constructor is a folder like any other
// a lock file of npm, the cache of the type check and the mapping are read by nobody
function isCodeName(rel, name) { return name !== 'package-lock.json' && !/\.tsbuildinfo$/.test(name) && !(rel === '' && name === MAP_FILE); }
// a file, or a link to one: what is neither is not read, and a link to a folder is not followed
function isReadable(e, at) { return e.isFile() || (e.isSymbolicLink() && isFile(at)); }
// as UTF-8 for the names of TEXT_FILE, and byte for byte (latin1) for every other file
function readCodeFile(at, r) { const b = fs.readFileSync(at); return TEXT_FILE.test(r) ? b.toString('utf8') : b.toString('latin1'); }
// every file under a folder, as text, by its path inside it. What installing and bundling make is left out.
function readFilesUnder(dir) {
  const files = nameMap();
  const walk = function (d, rel) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const r = rel ? rel + '/' + e.name : e.name, at = path.join(d, e.name);
      if (e.isDirectory()) { if (!SKIP_DIRS[e.name]) walk(at, r); }
      else if (isCodeName(rel, e.name) && isReadable(e, at)) files[r] = readCodeFile(at, r);
    }
  };
  if (fs.existsSync(dir)) walk(dir, '');
  return files;
}
// The code of a project, as the tool reads it: the files of the folder of the code, by their path inside it. Left out are
// what installing and bundling make, what the .gitignore files leave out, and what the commands of the technology made. A
// file that a unit owns, by the mapping or by a report, is read also where one of these leaves it out. more: claims,
// { "<path>": unit } of the reports of this build; made, what the commands made in this build (a folder ends in /).
function readCode(P, more) {
  const outDir = outputDirOf(P), files = nameMap();
  if (!fs.existsSync(outDir)) return files;
  more = more || {};
  const owned = nameMap(), around = nameMap();
  const own = function (f) { owned[f] = 1; for (let i = f.indexOf('/'); i >= 0; i = f.indexOf('/', i + 1)) around[f.slice(0, i)] = 1; };
  const recorded = (P.map && P.map.files) || {};
  Object.keys(recorded).forEach(function (f) { if (recorded[f].unit) own(f); });
  Object.keys(more.claims || {}).forEach(own);
  const made = nameMap(); ((P.map && P.map.made) || []).concat(more.made || []).forEach(function (f) { made[f] = 1; });
  const root = path.resolve(P.root), top = slash(path.relative(root, path.resolve(outDir))), parts = top.split('/');
  const rules = [];
  const load = function (folder) { const gi = path.join(root, folder, '.gitignore'); if (isFile(gi)) ignoreRules(gi, folder, []).forEach(function (x) { rules.push(x); }); };
  // the .gitignore files of the folders above the folder of the code: a line that leaves out that folder, or a folder
  // around it, says nothing about the files in it
  parts.forEach(function (n, i) { load(parts.slice(0, i).join('/')); });
  for (let i = rules.length - 1; i >= 0; i--) {
    const x = rules[i];
    if (!x.keep && parts.some(function (n, k) { return ruleFor([x], parts.slice(0, k + 1).join('/'), n, true) === x; })) rules.splice(i, 1);
  }
  const walk = function (d, rel, left) {
    load(rel ? top + '/' + rel : top);
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const r = rel ? rel + '/' + e.name : e.name, at = path.join(d, e.name), isDir = e.isDirectory();
      if (isDir ? !!SKIP_DIRS[e.name] : !(isCodeName(rel, e.name) && isReadable(e, at))) continue;
      const rule = ruleFor(rules, top + '/' + r, e.name, isDir);
      const out = left || made[isDir ? r + '/' : r] === 1 || (!!rule && !rule.keep);
      if (isDir) { if (!out || around[r]) walk(at, r, out); }
      else if (!out || owned[r]) files[r] = readCodeFile(at, r);
    }
  };
  walk(outDir, '', false);
  return files;
}
// the unit of each file, as the mapping says it
function recordedOwners(P) {
  const m = nameMap(), files = (P.map && P.map.files) || {};
  Object.keys(files).forEach(function (f) { if (files[f].unit) m[f] = files[f].unit; });
  return m;
}
// The code as it is, with the owner of each file. B: the state of the build.
function scanProject(P, A, B) {
  const texts = readCode(P, { claims: B.claims, made: B.made });
  const scan = giveOwners(A, scanCode(texts), recordedOwners(P), B.claims);
  return { texts: texts, scan: scan };
}
// The files that the tool writes in the folder of the code, and only where a project that was built with 0.2 has them
// already: the rules of the columns and of the shapes, and the entry points. The server of that code reads them, so they
// are written from the source as long as they are there. A new project gets none.
const RULE_FILES = [['web/src/kavana/rules.json', rulesFileText], ['api/kavana/rules.json', rulesFileText], ['api/kavana/entry.json', entryFileText]];
// path -> the function that writes its text. claims: a file that a builder reports as its own is none of these.
function toolFiles(P, claims) {
  const have = nameMap(), recorded = (P.map && P.map.files) || {};
  RULE_FILES.forEach(function (x) {
    const f = x[0];
    if (isFile(path.join(outputDirOf(P), f)) && !(recorded[f] && recorded[f].unit) && !(claims && claims[f])) have[f] = x[1];
  });
  return have;
}
// writes those of them that are not what the source gives now. Returns their paths.
function writeToolFiles(A, P, claims) {
  const have = toolFiles(P, claims);
  return Object.keys(have).filter(function (f) {
    const to = path.join(outputDirOf(P), f), text = have[f](A);
    if (fs.readFileSync(to, 'utf8').replace(/\r\n?/g, '\n') === text) return false;
    fs.writeFileSync(to, text, 'utf8'); return true;
  });
}
// What the mapping says was built. Where the project has the files of rules of 0.2, the tool writes them from the source, and a
// changed rule reaches the code without a build of what holds it.
function builtOf(P, map, texts) {
  const built = builtOfMapping(map, texts);
  if (built && RULE_FILES.some(function (x) { return x[1] === rulesFileText && isFile(path.join(outputDirOf(P), x[0])); })) Object.keys(built.units).forEach(function (id) { delete built.units[id].rules; });
  return built;
}
// The clauses that need no code in this technology, with the reason: those of the mapping whose source is still the same, and
// those of the reports of this build.
function noneOf(A, P, B) {
  const none = nameMap(), now = nameMap();
  A.units.forEach(function (u) { u.clauses.forEach(function (c) { now[u.id + '/' + c.key] = c.hash; }); });
  const was = (P.map && P.map.clauses) || {};
  Object.keys(was).forEach(function (ad) { if (typeof was[ad].none === 'string' && now[ad] === was[ad].source) none[ad] = was[ad].none; });
  Object.keys((B && B.none) || {}).forEach(function (ad) { if (now[ad] !== undefined) none[ad] = B.none[ad]; });
  return none;
}
// stage 5, the part that needs no model. null when nothing was built yet, unless always: then the code may be none.
// B: the state of the build, when the caller has it.
function verifyProject(P, A, plan, B, always) {
  const outDir = outputDirOf(P);
  if (!always && !fs.existsSync(outDir)) return null;
  B = B || loadBuild(P);
  const got = scanProject(P, A, B);
  if (!always && !Object.keys(got.texts).length) return null;   // only the mapping of a record that was made before there was any code
  const excluded = function (f) { return got.scan[f] === undefined && fs.existsSync(path.join(outDir, f)); };
  const res = verifyBuild(A, got.scan, { built: P.built, map: P.map, plan: plan, none: noneOf(A, P, B), frame: !!B.frameRound, frameExists: fs.existsSync(path.join(outDir, FRAME_FILE)), tool: toolFiles(P, B.claims), excluded: excluded });
  return { res: res, scan: got.scan, texts: got.texts, outDir: outDir };
}
// ---------------------------------------------------------------- the page of the frame, FRAME.md
// The commands of the technology as FRAME.md gives them under ## Commands, one on each line, the lines under
// ## Packages, and the names of the settings under ## Settings. Returns { install, build, check, show, open, audit: the
// command, packages: [line], settings: [name], hasSettings: ## Settings has text, refused: [line] }. A command that
// holds a character with which a shell joins, redirects or runs more than one program is refused.
const FRAME_COMMANDS = ['install', 'build', 'check', 'show', 'open', 'audit'];
// A name such as SUPABASE_URL, only where it starts a line, after the marks of a list, of a table, of code or of bold.
// Nothing is taken from within a sentence, and nothing after = or : , where a value stands.
const SETTING_NAME = /^\s*(?:\|\s*)?(?:(?:[-*+]|\d+[.)])\s+)?[`*]*([A-Z][A-Z0-9]*(?:_+[A-Z0-9]+)+)(?!\w|\.\w)/;
// A line under ## Packages that names no package: a smaller heading, the dashes of a table, or "none". A line with a
// number that can be a version may name one after all, as in "Nothing to install. Alpine.js 3.13.0 comes from a CDN."
const NO_PACKAGE = /^\s*#|^[\s|]*(?:[-*+]\s+)?[`*_]*(?:(?:none|nothing|n\/a|no (?:[\w-]+ )?(?:packages?|libraries|dependencies))(?![\w-])|(?::?-+:?|—)\s*(?:\||$))/i;
const A_VERSION = /\d\.\d|(?:^|[\s@(:=,\/"'`*_])v?[1-9]\d*(?![\w-])/i;
// The lines of a block between ``` marks: none of them is a heading, such as a comment in the lines of a .env file.
// A mark that is never closed opens no block, so that the headings after it still count.
function fencedLines(lines) {
  const inside = [];
  for (let i = 0; i < lines.length; i++) {
    const open = /^\s*(`{3,}(?=[^`]*$)|~{3,})/.exec(lines[i]);
    if (!open) continue;
    const close = new RegExp('^\\s*' + open[1][0] + '{' + open[1].length + ',}\\s*$');
    let end = i + 1;
    while (end < lines.length && !close.test(lines[end])) end++;
    if (end === lines.length) continue;
    for (let j = i + 1; j < end; j++) inside[j] = true;
    i = end;
  }
  return inside;
}
function frameCommands(text) {
  const res = { packages: [], settings: [], hasSettings: false, refused: [] };
  let section = '';
  const lines = String(text).replace(/\r\n?/g, '\n').split('\n'), inside = fencedLines(lines);
  lines.forEach(function (raw, i) {
    const h = !inside[i] && /^\s*#{1,2}(?!#)\s*(.*?)\s*$/.exec(raw);
    if (h) { section = h[1].toLowerCase(); return; }
    if (/^\s*(```|~~~)/.test(raw)) return;
    if (/^packages\b/.test(section)) { if (raw.trim()) res.packages.push(raw.replace(/\s+$/, '')); return; }
    // the names alone: the rest of the page is the text of an agent
    if (/^settings\b/.test(section)) {
      if (!raw.trim() || /^\s*(?:[-*+]\s+)?[`*_]*(?:none|nothing|n\/a|-+|—)\.?[`*_]*\.?\s*$/i.test(raw)) return;
      res.hasSettings = true;
      const s = SETTING_NAME.exec(raw);
      if (s && res.settings.indexOf(s[1]) < 0) res.settings.push(s[1]);
      return;
    }
    if (!/^commands\b/.test(section)) return;
    const m = /^\s*(?:[-*]\s+)?[`*]*(install|build|check|show|open|audit)[`*]*\s*:\**\s*(.*)$/i.exec(raw);
    if (!m) return;
    let value = m[2].trim();
    const quoted = /^`([^`]*)`/.exec(value);
    if (quoted) value = quoted[1].trim();
    if (!value || /^(none|nothing|n\/a|-+|—)\.?$/i.test(value)) return;
    const kind = m[1].toLowerCase();
    if (/[&|;<>`]|\$\(/.test(value)) res.refused.push(kind + ': ' + value);
    else if (res[kind] === undefined) res[kind] = value;
  });
  return res;
}
// The commands of the page of the frame in a folder of code, or null when there is no page
function frameOf(outDir) {
  const f = path.join(outDir, FRAME_FILE);
  return isFile(f) ? frameCommands(fs.readFileSync(f, 'utf8')) : null;
}
// What stops the build after the frame was made, in the lines that its builder gets; null when the page is in order
function frameProblem(outDir) {
  const c = frameOf(outDir);
  if (!c) return ['There is no ' + FRAME_FILE + '. Write it, as your brief says, into ' + slash(path.join(outDir, FRAME_FILE)) + '.'];
  if (!c.refused.length) return null;
  return [FRAME_FILE + ' holds a command that the tool does not run, because it holds one of & | ; < > a backtick or $( . Each line under ## Commands is one program with its options, run from the project folder:'].concat(c.refused.map(function (x) { return '    ' + x; }));
}
// The signs before the text of a line of FRAME.md: of a list, of a table, of a heading and of code
const LINE_SIGNS = /^(?:[\s|#>`*_]|[-+](?=\s)|\d+[.)](?=\s))+/;
// The paths of the folder of the code that a text gives, from its start on: each from the folder of the project, with
// nothing but , and & + blanks and backticks between them. Any other word or sign ends them.
function givenPaths(text, outName) {
  const got = [];
  for (let rest = text; ;) {
    rest = rest.replace(/^(?:[\s`,&+]|and(?=[\s`]))+/, '');
    const word = (/^[^\s`,;|]+/.exec(rest) || [''])[0], p = word.replace(/[.:]+$/, '');
    if (p.indexOf(outName + '/') !== 0) return got;
    if (p.length > outName.length + 1) got.push(p.slice(outName.length + 1));   // the folder of the code itself gives nothing
    if (p !== word) return got;   // a colon or a full stop ends them
    rest = rest.slice(word.length);
  }
}
// What FRAME.md says of the files. given: { unit: [path] }, what the lines of ## Files give: right after the id (after ->
// : or |) on the line that begins with it, and for site also at the start of an indented line below that. kept: the lines of
// site there, and those of ## Shared code and of ## Sign-in: what they name stays with the frame
function frameFiles(page, outName, ids) {
  const res = { given: nameMap(), kept: [] };
  const lines = String(page).replace(/\r\n?/g, '\n').split('\n'), inside = fencedLines(lines);
  let part = '', unit = '';
  lines.forEach(function (raw, i) {
    const h = !inside[i] && /^\s*#{1,2}(?!#)\s*(.*?)\s*$/.exec(raw);
    if (h) { part = h[1].toLowerCase(); unit = ''; return; }
    if (/^(shared|sign[- ]?in)\b/.test(part)) res.kept.push(raw);
    if (!/^files\b/.test(part)) return;
    const text = raw.replace(LINE_SIGNS, '');
    const id = ids.find(function (x) { return text.indexOf(x) === 0 && !/^(\w|[-.:\/]\w)/.test(text.slice(x.length)); });
    if (id) unit = id; else if (!/^\s+\S/.test(raw)) unit = '';
    if (!unit) return;
    if (unit === 'site') res.kept.push(raw);
    const sign = id ? /^[\s`*_]*(?:->|:|\|)[\s`*_]*/.exec(text.slice(id.length)) : null;
    res.given[unit] = (res.given[unit] || []).concat(givenPaths(id ? (sign ? text.slice(id.length + sign[0].length) : '') : unit === 'site' ? text : '', outName));
  });
  return res;
}
// whether a path is named after a unit: a folder of it, or the file, holds the name in whole words, case and signs aside
// (pages/home/, HomePage.tsx, 0001_notes_kept.sql)
function bearsName(p, id) {
  const name = id.slice(id.indexOf(':') + 1).toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  return !!name && p.replace(/\.[^.\/]*$/, '').split('/').some(function (part) {
    const words = part.replace(/(\p{Ll}|\p{N})(?=\p{Lu})/gu, '$1 ').toLowerCase().split(/[^\p{L}\p{N}]+/u);
    return words.some(function (w, i) { return words.slice(i).some(function (x, n) { return words.slice(i, i + n + 1).join('') === name; }); });
  });
}
// The unit that the page gives the file f of the folder of the code to, or '' where it gives it to none, or to two. The file
// itself counts first, then its longest folder. A folder gives no file where a file with the mark of the site lies in it,
// and the path that gives a file is named after the unit.
function frameOwner(given, f, sites) {
  // what the line of site gives, the file or a folder above it, stays with the frame
  if ((given.site || []).some(function (p) { const own = p.replace(/[{*].*$/, '').replace(/\/$/, ''); return !!own && (f + '/').indexOf(own + '/') === 0; })) return '';
  const who = function (p) { return Object.keys(given).filter(function (id) { return given[id].indexOf(p) >= 0; }); };
  const parts = f.split('/');
  let at = f, found = who(f);
  for (let i = parts.length - 1; i > 0 && !found.length; i--) {
    const dir = parts.slice(0, i).join('/') + '/';
    if (!sites.some(function (x) { return x.indexOf(dir) === 0; })) { at = dir; found = who(dir); }
  }
  return found.length === 1 && bearsName(at, found[0]) ? found[0] : '';
}
// Whether a line of the frame names the file f of the folder of the code: anywhere in it by the end of its path. Where the
// line begins with a path, also by that path without its ending (.ts), or by a folder that holds the file; of
// shared/{a,b}.ts and shared/* the folder counts. A word that starts with / is an address of the site
function namesFile(line, outName, f) {
  const full = outName + '/' + f;
  const clean = function (word) { return word.replace(/^[(\[{]+|[)\]}.!?]+$/g, '').replace(/^(?:\.{0,2}\/|[@~]\/)+/, ''); };
  const ends = function (w, p) { return !!w && (w === p || p.slice(-w.length - 1) === '/' + w); };
  if (line.split(/\]\(|[\s`'"*,;:|<>=]+/).some(function (word) { return ends(clean(word), full); })) return true;
  const first = (/^[^\s`'",;:|]+/.exec(line.replace(LINE_SIGNS, '')) || [''])[0].replace(/[{*].*$/, '');
  const w = clean(first), dir = w.replace(/\/?$/, '/');
  if (!w || !/^[^\/].*\//.test(first)) return false;
  return ends(w, full.replace(/\.[^.\/]+$/, '')) || (dir !== outName + '/' && ('/' + full).indexOf('/' + dir) >= 0);
}
// The units whose files a message of the technology names: by the end of their paths, from two folders or names on, and
// else by a file name that no other file has. { unit: [path] }
function namedFiles(log, scan, isUnit) {
  const out = nameMap();
  const add = function (f) { (out[scan[f].unit] = out[scan[f].unit] || []).push(f); };
  const names = Object.keys(scan).filter(function (f) { return !!scan[f].unit && isUnit(scan[f].unit); });
  names.forEach(function (f) {
    const parts = f.split('/');
    for (let i = 0; i < parts.length - 1; i++) if (log.indexOf(parts.slice(i).join('/')) >= 0) return add(f);
  });
  if (Object.keys(out).length) return out;
  const count = nameMap();
  Object.keys(scan).forEach(function (f) { const b = f.slice(f.lastIndexOf('/') + 1); count[b] = (count[b] || 0) + 1; });
  names.forEach(function (f) {
    const b = f.slice(f.lastIndexOf('/') + 1);
    if (count[b] === 1 && new RegExp('(^|[^\\w.-])' + b.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^\\w-])').test(log)) add(f);
  });
  return out;
}
// The path of a file that a report names under FILES, inside the folder of the code, or '' when there is no such file. The
// report names it from the project folder, in full, from the folder of the code, or by the end of its path.
function reportedFile(entry, root, outDir) {
  let p = slash(String(entry)).trim().replace(/\s+\([^()]*\)$/, '').replace(/^`+|`+$/g, '').replace(/^\.\//, '');
  if (!p) return '';
  const top = slash(path.resolve(outDir)) + '/', full = slash(path.resolve(root, p));
  if (full.indexOf(top) === 0 && isFile(full)) return full.slice(top.length);
  if (!path.isAbsolute(p) && isFile(path.join(outDir, p)) && slash(path.resolve(outDir, p)).indexOf(top) === 0) return slash(path.relative(outDir, path.resolve(outDir, p)));
  const found = Object.keys(readFilesUnder(outDir)).filter(function (f) { return f === p || f.slice(-p.length - 1) === '/' + p; });
  return found.length === 1 ? found[0] : '';
}
// ---------------------------------------------------------------- files that no description claims
// The checker names each such file by the path that its sheet printed, on a line that starts with site/stack. Returns
// { byFile: { "<path>": [line] }, rest: the other lines }
function unclaimedAnswers(lines, files, outName) {
  const byFile = nameMap(), rest = [];
  const names = function (line, p) {
    for (let i = line.indexOf(p); i >= 0; i = line.indexOf(p, i + 1)) {
      const before = i ? line[i - 1] : ' ', after = line[i + p.length] || ' ';
      if (!/[\w.\/-]/.test(before) && !/[\w\/-]/.test(after) && !(after === '.' && /\w/.test(line[i + p.length + 1] || ''))) return true;
    }
    return false;
  };
  lines.forEach(function (line) {
    const hit = /^site\/stack\b/.test(line) ? files.filter(function (f) { return names(line, outName + '/' + f) || names(line, f); }) : [];
    if (!hit.length) rest.push(line);
    hit.forEach(function (f) { (byFile[f] = byFile[f] || []).push(line); });
  });
  return { byFile: byFile, rest: rest };
}
// The files that no description claims, that were there before a build, and that the checker did not pass: kept until
// they change, so that no build sends them to the checker again. { "<path>": { hash, said } }
const UNCLAIMED_SHAPE = ['map', ['fields', { hash: 'text', said: 'text' }]];
function readUnclaimed(P) {
  try { const v = JSON.parse(fs.readFileSync(path.join(P.stateDir, 'unclaimed.json'), 'utf8')); return nameMap(shapeProblem(v, UNCLAIMED_SHAPE, 'unclaimed.json') ? {} : v); } catch (e) { return nameMap(); }
}
// the mapping keeps a file that the checker passed, with its fingerprint, when nothing else is recorded
function recordChecked(P, passed) {
  if (!P.map || !Object.keys(passed).length) return;
  Object.keys(passed).forEach(function (f) { const e = P.map.files[f] || (P.map.files[f] = {}); e.code = passed[f]; e.checked = passed[f]; });
  fs.writeFileSync(P.mapFile, mappingText(P.map), 'utf8');
  P.built = builtOf(P, P.map, P.texts);
}
// ---------------------------------------------------------------- the copy of the code (decision 29)
// The tool keeps the code as it was recorded, in the working files of this machine: .kavana/code/. With it the tool
// puts back, exactly and without a model, code that a builder changed although the work order does not name it.
// The copy is not taken from git: a commit is made for a whole version, and not for every build.
function copyDirOf(P) { return path.join(P.stateDir, 'code'); }
// the files that did not match the mapping when a build started (they were changed by hand), as they were then
function startDirOf(P) { return path.join(P.stateDir, 'code-at-start'); }
// the paths of all files under a folder, without those of what installing and bundling make
function listFiles(dir) {
  const names = nameMap();
  const walk = function (d, rel) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const r = rel ? rel + '/' + e.name : e.name;
      if (e.isDirectory()) { if (!SKIP_DIRS[e.name]) walk(path.join(d, e.name), r); }
      else names[r] = 1;
    }
  };
  if (fs.existsSync(dir)) walk(dir, '');
  return names;
}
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
function recordBuild(P, A, v, levels, opts, B) {
  B = B || loadBuild(P);
  // A unit that was not built this time keeps the record of who built it last. Its level may have been
  // set anew in a later review, but nobody built it at that level.
  const before = (P.map && P.map.units) || {}; const builders = {};
  A.units.filter(isBuilt).forEach(function (u) {
    const old = before[u.id];
    if (old && old.source === u.hash && old.effort) { builders[u.id] = { effort: old.effort, model: old.model }; return; }
    const lv = (levels && levels[u.id]) || effortOf(u, P.review).level;
    builders[u.id] = { effort: lv, model: EFFORT[Math.min(lv, 5)].model.toLowerCase() };
  });
  // the files that no description claims keep the fingerprint with which the checker passed them
  const checked = nameMap(), recorded = (P.map && P.map.files) || {};
  if (v) Object.keys(v.scan).forEach(function (f) {
    const s = v.scan[f];
    if (!s.unit && ((recorded[f] && recorded[f].checked === s.hash) || (B.passed && B.passed[f] === s.hash))) checked[f] = s.hash;
  });
  const made = ((P.map && P.map.made) || []).concat(B.made || []).filter(function (f, i, a) { return a.indexOf(f) === i; });
  const map = mappingOf(A, v ? v.scan : null, builders, { none: v ? noneOf(A, P, B) : {}, checked: checked, made: made, tech: techOf(A), rules: true });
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
  P.map = map; P.texts = texts; P.built = builtOf(P, map, texts);
  heIdeAgain(P);   // hebrew
  noteMissing(P.root, unknownDecorators(A).concat(v ? builtZones(A, v.scan) : []), opts);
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
// A command of the tool, as the steps print it for the main agent to run: the tool itself, the command, and the project. In
// an area of a large code base, a command on the project names that area.
function toolCommand(P, rest) {
  const area = P.area && !/^(?:init|look|only|help|version)\b/.test(rest) ? ' --area ' + P.area.name : '';
  return 'node "' + slash(TOOL_FILE) + '" ' + rest + area + ' --dir "' + slash(P.root) + '"';
}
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
// Does this folder hold nothing but what Kavana keeps in its own folder: Kavana files, decisions files (.md), at its top
// the mapping and the list of areas, and one folder down the mapping of an area? Anything else in it, at any depth, may be code.
function holdsOnlyKavana(dir, depth) {
  const at = depth || 0;
  return fs.readdirSync(dir, { withFileTypes: true }).every(function (e) {
    if (e.isDirectory()) return holdsOnlyKavana(path.join(dir, e.name), at + 1);
    return e.isFile() && (/\.kav$/.test(e.name) || /\.md$/i.test(e.name) || (at <= 1 && e.name === MAP_FILE) || (!at && e.name === AREAS_FILE));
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
      if (e.name[0] === '.' || neverWalked(dir, e.name) || r === source) continue;
      if (level <= 3 && TEST_FOLDERS.indexOf(e.name) >= 0) found.push(r + '/');
      else walk(path.join(dir, e.name), r, level + 1);
    }
  };
  walk(root, '', 1);
  return found.sort();
}
// R20, R29: what .gitignore leaves out and is there goes into "leave" too: it is not in the repository, and it may hold
// secrets. It is read as git reads it: a name with no / in it is looked for in every folder, one with a / counts from the
// folder of its .gitignore, the .gitignore of a folder holds for what is below it, * and ? and [..] stay within one name,
// ** stands for folders, \x is x, and a path that a ! line names stays. unknown: the lines that are not followed (a [ with
// no ], a [:class:], a \ at the end). What is never read anyway, and what holds no code and was not named with its path,
// is not listed.
function ignoreRules(file, folder, unknown) {
  const rules = [];
  fs.readFileSync(file, 'utf8').split('\n').forEach(function (line) {
    let t = line.replace(/^\uFEFF/, '').replace(/\r$/, '');
    // the spaces at the end of a line are no part of it, but for one that a \ stands before
    let end = t.length; while (t[end - 1] === ' ') end--;
    if (end < t.length && /(^|[^\\])(\\\\)*\\$/.test(t.slice(0, end))) end++;
    t = t.slice(0, end);
    if (!t || t[0] === '#') return;
    const said = t, keep = t[0] === '!';
    if (keep) t = t.slice(1);
    const onlyFolder = /\/$/.test(t);
    if (onlyFolder) t = t.slice(0, -1);
    const anchored = t.indexOf('/') >= 0;
    if (t[0] === '/') t = t.slice(1);
    if (!t) return;
    const got = ignorePattern(t);
    if (!got) { unknown.push((folder ? folder + '/.gitignore: ' : '') + said); return; }
    rules.push({ folder: folder, keep: keep, onlyFolder: onlyFolder, anchored: anchored, plain: got.plain, pattern: got.pattern });
  });
  return rules;
}
// The pattern of one line of .gitignore as git matches it: { pattern, plain: it has no wildcard }, or null when it is not followed
function ignorePattern(t) {
  let re = '', plain = true;
  const asIs = function (c) { return c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); };
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (c === '\\') { if (++i === t.length) return null; re += asIs(t[i]); continue; }
    if (c !== '*' && c !== '?' && c !== '[') { re += asIs(c); continue; }
    plain = false;
    if (c === '?') re += '[^/]';
    else if (c === '[') { const set = ignoreSet(t, i); if (!set) return null; re += set.re; i = set.end; }
    else {
      let j = i + 1; while (t[j] === '*') j++;
      // Two stars or more stand for folders only where they fill the place between two / (or an end of the line):
      // "**/" is any depth, none too, and "**" at the end is everything below. Any other run of stars is one *.
      const folders = j - i > 1 && (i === 0 || t[i - 1] === '/') && (j === t.length || t[j] === '/' || t.slice(j, j + 2) === '\\/');
      if (folders && t[j] === '/') { re += '(?:[^]*/)?'; j++; }
      else re += folders ? '[^]*' : '[^/]*';
      i = j - 1;
    }
  }
  return { pattern: new RegExp('^' + re + '$'), plain: plain };
}
// The set [..] that opens at t[open]: { re, end: where its ] stands }, or null when it is not followed. As in git: ! or ^
// first turns it round, a ] first stands for itself, a - between two characters is a range, and no set holds a /.
function ignoreSet(t, open) {
  const unit = function (c) { return '\\u' + ('000' + c.charCodeAt(0).toString(16)).slice(-4); };
  let i = open + 1, re = '', low = null;
  const not = t[i] === '!' || t[i] === '^';
  if (not) i++;
  for (const first = i; i < t.length; i++) {
    let c = t[i];
    if (c === ']' && i > first) return { re: not ? '[^/' + re + ']' : '(?!/)[' + re + ']', end: i };
    if (c === '[' && t[i + 1] === ':') { const to = t.indexOf(']', i + 2); if (to > i + 2 && t[to - 1] === ':') return null; }   // [:class:]
    const range = c === '-' && low !== null && t[i + 1] !== undefined && t[i + 1] !== ']';
    if (range) c = t[++i];
    if (c === '\\') c = t[++i];
    if (c === undefined) return null;
    if (!range) { re += unit(c); low = c; }
    else { if (low <= c) re += unit(low) + '-' + unit(c); low = null; }
  }
  return null;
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
    if (e.isDirectory()) return e.name[0] !== '.' && !neverWalked(dir, e.name) && holdsCode(path.join(dir, e.name));
    return e.isFile() && readAsCode(path.join(dir, e.name), e.name);
  });
}
// whether the file is read as code: by its name, its size and what it holds
function readAsCode(full, name) {
  return fileKind(name) === 'code' && fs.statSync(full).size <= BIG_FILE && codeOf(fs.readFileSync(full)).text !== undefined;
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
      if ((!isDir && !e.isFile()) || (isDir && (e.name[0] === '.' || neverWalked(dir, e.name) || r === source))) continue;
      const entry = isDir ? r + '/' : r;
      if (tests.indexOf(entry) >= 0) continue;
      const rule = ruleFor(rules, r, e.name, isDir);
      if (rule && !rule.keep) {
        const named = rule.anchored && rule.plain;
        if (fileKind(r) !== 'secret' && (named || (isDir ? holdsCode(full) : readAsCode(full, e.name)))) found.push({ entry: entry, order: rule.order });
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
    const listed = function (head, names) {
      if (names.length) out('              ' + head + '\n' + names.slice(0, 20).map(function (x) { return '                ' + oneLine(x); }).concat(names.length > 20 ? ['                and ' + (names.length - 20) + ' more, in kavana.json'] : []).join('\n'));
    };
    listed('The tests of the project are in "leave" (change the list as you like):', tests);
    listed('What .gitignore names plainly is in "leave" too:', ignored);
    if (notFollowed.length) out('              not understood in .gitignore, look yourself: ' + notFollowed.slice(0, 20).map(oneLine).join(', ') + (notFollowed.length > 20 ? ' and ' + (notFollowed.length - 20) + ' more' : ''));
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
const NOT_DESCRIBED = ['node_modules', 'dist', 'build', 'obj', 'vendor', '__pycache__', 'venv'];
// whether the folder name in dir is never walked: one of those, or a bin that stands beside an obj, as .NET builds write
// them. Elsewhere a bin holds programs of the project (Perl, Ruby, PHP, Dart, Node, Rust).
function neverWalked(dir, name) { return NOT_DESCRIBED.indexOf(name) >= 0 || (name === 'bin' && isFolder(path.join(dir, 'obj'))); }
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
// What a program packed: under PACKED_LINES lines, and one of them over PACKED_CHARS characters
const PACKED_LINES = 20, PACKED_CHARS = 5000;
function isPacked(text) {
  const lines = splitLines(text);
  return lines.length < PACKED_LINES && lines.some(function (l) { return l.length > PACKED_CHARS; });
}
// What a file that fileKind calls code holds: { text, bytewise } as codeText gives it, or 'secret' when the first line that
// is not blank opens a private key, or 'other' when it is no text, or packed. named: "read" in kavana.json names the file
// itself, and then it may be packed.
function codeOf(b, named) {
  const got = codeText(b);
  if (got.text === undefined) return 'other';
  if (/^\s*-----BEGIN [A-Z0-9 ]*PRIVATE KEY/.test(got.text)) return 'secret';
  return !named && isPacked(got.text) ? 'other' : got;
}
// The files of the code that are in scope: { texts: { path: text }, secret, leftOut, notRead, bytewise }, each by its path
// from the folder of the project. A file that may hold secrets is never opened by an agent: secret names those, by their
// name or by a private key in them. bytewise names those that are read one byte a character. leftOut counts the other files
// of the folders that are walked and that are not read (another kind, a link, too big, no text, packed, named in "leave"),
// and notRead, R47, names by kind those of them that are not passed over in silence and not named in "leave". In an area of
// a large code base only what it holds counts.
function codeInScope(P) {
  const texts = nameMap(), secret = [], bytewise = [], other = [];
  let leftOut = 0;
  const area = P.area;
  const source = area ? area.source : slash(path.relative(path.resolve(P.root), P.srcDir));
  walkScope(P.root, scopeOf(P.settings), source, area && area.enters, function (what, r, full, st, read) {
    if (what === 'pruned' || what === 'ignored') return;
    if (what === 'secret') { secret.push(r); return; }
    if (area && !area.holds(r)) return;
    if (what !== 'code') { leftOut++; if (what !== 'left') other.push(r); return; }
    const got = codeOf(fs.readFileSync(full), read.named);
    if (got === 'secret') secret.push(r);
    else if (got === 'other') { leftOut++; other.push(r); }
    else { texts[r] = got.text; if (got.bytewise) bytewise.push(r); }
  });
  return { texts: texts, secret: secret.sort(), leftOut: leftOut, notRead: unreadByKind(other), bytewise: bytewise.sort() };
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
    // not those of a unit that waits in a plan and that isBuilt hides: nothing of it is mapped now
    .filter(function (w) { const u = unitAt(A, w.file, w.node.s); return !u || isBuilt(u); })
    .sort(function (a, b) { return (A.order.indexOf(a.file) - A.order.indexOf(b.file)) || (a.node.s - b.node.s); })
    .forEach(function (w) {
      const lc = lineCol(A.files[w.file].text, w.node.s);
      errors.push(kavFromRoot(P, w.file) + ':' + lc.line + ':' + lc.col + '  nobody described this yet');
    });
  Object.keys(P.files).forEach(function (n) { kav[kavFromRoot(P, n)] = P.files[n]; });
  return checkMapping(A, scope.texts, record, { errors: errors, kav: kav, secretFiles: scope.secret, filesLeftOut: scope.leftOut, notRead: scope.notRead, bytewise: scope.bytewise });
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
  if (bad) fail(P.stateName + '/places.json is not as the tool writes it: ' + bad + '. Run  kavana places <answer.json>  again. Nothing was done.');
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
  // a unit that waits in a plan (held.js) is hidden above, and the mapping has it as it was: its texts stay, in their order
  Object.keys(P.texts).forEach(function (ad) { if (!texts[ad] && map.clauses[ad] && map.clauses[ad].source === P.texts[ad].source) texts[ad] = P.texts[ad]; });
  Object.keys(map.clauses).sort().forEach(function (ad) { if (!texts[ad]) texts[ad] = { source: map.clauses[ad].source, text: '' }; });
  P.writeState('built-source.json', texts);
  P.writeState('local.json', localRecord(P, opts));
  fs.rmSync(P.statePath('places.json'), { force: true });
  noteMissing(P.root, map.gaps.map(function (g) { return [g.says, 'said in words at ' + g.at]; }).concat(unknownDecorators(P.A)), opts);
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
      out(heReviewRequest(P, P.existing ? areaNoted(P, reviewRequestExisting(A, P.review, replies, null, !!opts.all)) : reviewRequest(A, P.review, replies, !!opts.all)));   // hebrew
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
      res.notes.concat(openedSince(A, A2)).forEach(function (n) { out('note: ' + oneLine(n)); });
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
    // existing code is not built from the source: there the plan is what the source says and the code does not do yet (planned.js)
    if (P.existing) return planExisting(P, opts);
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
    const v = verifyProject(P, P.A, P.built && Object.keys(B.allowed).length ? planWithAllowed(computePlan(P.A, P.built), P.A, B.allowed) : undefined, B);
    if (!v) fail('nothing was built yet: there is no code in ' + P.outName + '/', 2);
    const since = (v.res.touched || []).filter(function (t) { return changedSinceStart(B, t, v); }).length;
    if (since) v.res.notes.push('a build is under way: ' + since + ' of these pieces of code changed since it started. The next step of the build (kavana next) puts such code back exactly as it was.');
    if (opts.json) out(jsonText({ ok: v.res.ok, clean: v.res.clean, problems: v.res.problems, touched: v.res.touched, unclaimed: v.res.unclaimed, notes: v.res.notes, units: v.res.units }, null, 2));
    else {
      out('stage 5: ' + Object.keys(v.scan).filter(function (f) { return !!v.scan[f].unit; }).length + ' files with code, of ' + Object.keys(v.res.units).length + ' units');
      out(verifyText(v.res));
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
    const B = loadBuild(P);
    const v = verifyProject(P, A, undefined, B);
    // A record says what was built, so a unit whose code is not in the output folder is never recorded: --force
    // passes over a stage that does not pass, and not over this.
    const without = unitsWithoutCode(A, v ? v.scan : {}, noneOf(A, P, B));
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
    const rec = recordBuild(P, A, v, null, opts, B);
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
    ['page', 'webpart', 'function', 'service', 'table', 'zone'].forEach(function (k) { const ns = m.nodes.filter(function (n) { return n.kind === k; }); if (ns.length) out(oneLine((k === 'zone' ? 'freedom-zone' : k) + 's: ' + ns.map(function (n) { return n.label + (n.sub && k !== 'zone' ? (n.sub.charAt(0) === '(' ? n.sub : ' (' + n.sub + ')') : ''); }).join(', '))); });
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
      // Decision 29: the builder of another unit said that code of this clause has to change too, and the user or the main
      // agent decided that it does. The clause has no description, so the decision is recorded for this build, and nothing is
      // written into the source.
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
    if (opts['not-run'] !== undefined) {
      if (P.existing || opts.ok || opts.failed) fail('--not-run stands alone, and answers only the step THE BUILD OF THE TECHNOLOGY of a build. Nothing was done.');
      if (typeof opts['not-run'] !== 'string' || !opts['not-run'].trim()) fail('--not-run needs what could not run on this computer, and why. Nothing was done.');
    }
    if (opts.critical !== undefined) {
      if (P.existing || opts.ok || opts.failed || opts['not-run'] !== undefined) fail('--critical stands alone, and answers only the step THE BUILD OF THE TECHNOLOGY of a build. Nothing was done.');
      const said = String(opts.critical).trim();
      if (!said || TEXT_BREAKS.test(said) || charCount(said) > 1000) fail('--critical needs the package and its version, the problem and the first version without it, in one line of at most 1000 characters. Nothing was done.');
    }
    // a project of existing code has no build, it is mapped (reverse-next.js): before the settings of the agents, which can write files of agents into the project
    if (P.existing) return nextReverse(P, opts);
    if (opts.code || opts.source) fail('--code and --source are' + ' for a project of existing code, when its Kavana files and its code changed at one place. Nothing was done.');
    if (opts.build !== undefined) fail('--build is for a project of existing code. Nothing was done.');
    // decision 39, before the first step: the setting of the agents, the files of the agents of the project, the approval of the command lines
    const pre = beforeNext({ root: P.root, settings: P.settings, toolFile: TOOL_FILE, folder: realPath(P.root), commands: { next: toolCommand(P, 'next'), approve: toolCommand(P, 'agents approve') } });
    if (pre.stop) return out(pre.stop.join('\n'));
    nextStep(P, opts, pre);
  },
  hebrew: function (P, args) { heCommand(P, args); },   // hebrew
  // a large code base, and what a folder is (areas.js): main gives these two only the folder of the project, P.root
  missing: function (P, args, opts) { missingCommand(P.root, args, opts); },
  look: function (P) { lookAtFolder(P.root); },
  only: function (P, args, opts) { chooseOnly(P.root, args, opts); }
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
  // a build into another folder of code is not this one: "output" was changed
  if (B.out !== undefined && B.out !== P.outName) B = {};
  // the names in it are those of units and of files: every table is looked up among its own names only
  ['units', 'checked', 'forced', 'allowed', 'problems', 'claims', 'none', 'passed', 'byCommands', 'numbers', 'others'].forEach(function (k) { B[k] = nameMap(B[k]); });
  if (B.start) ['files', 'clauses', 'where', 'all'].forEach(function (k) { B.start[k] = nameMap(B.start[k]); });
  if (B.frameSnap) B.frameSnap = nameMap(B.frameSnap);
  ['decisions', 'refused', 'notes', 'dropped', 'deleted', 'restored', 'open', 'made', 'notRun', 'unplaced', 'critical'].forEach(function (k) { if (!Array.isArray(B[k])) B[k] = []; });
  return B;
}
// A builder's report:
//   FILES                              then one path on each line
//   DECISION <address>: <text>         one decision: it gets an agent line of its own
//   LINES <address>                    then one to three lines: the agent lines of that description, given anew
//   CONTRADICTION <address>: <text>    an agent line that contradicts the lines above it; the unit was built by those
//   NONE <address>: <why>              a clause that needs no code in this technology
//   NOTE <text>                        a remark about the brief, FRAME.md or the tool: it stops nothing
//   PROBLEM <text>                     the unit cannot be built as the source describes it
function parseReport(text) {
  const rep = { files: [], decisions: [], lines: [], contradictions: [], none: [], notes: [], problem: '' };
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
    else if ((m = /^NONE\b:?\s*(.*)$/s.exec(t))) {
      const d = /^(\S+?):\s+(.+)$/s.exec(m[1]);
      mode = d ? 'none' : ''; if (d) rep.none.push({ at: d[1].replace(/^`|`$/g, ''), why: d[2].trim() });
    }
    else if ((m = /^NOTE\b:?\s*(.*)$/s.exec(t))) { mode = none(m[1]) ? '' : 'note'; if (!none(m[1])) rep.notes.push(m[1]); }
    else if ((m = /^PROBLEM\b:?\s*(.*)$/s.exec(t))) { mode = 'problem'; if (!none(m[1])) rep.problem = m[1]; }
    else if (mode === 'files') rep.files.push(t.replace(/^[-*]\s*/, '').replace(/^`|`$/g, ''));
    else if (mode === 'lines' && rep.lines.length) rep.lines[rep.lines.length - 1].lines.push(t.replace(/^[-*]\s+/, '').replace(/^"(.*)"$/s, '$1'));
    else if (mode === 'contradiction' && rep.contradictions.length) rep.contradictions[rep.contradictions.length - 1].text += ' ' + t;
    else if (mode === 'note' && rep.notes.length) rep.notes[rep.notes.length - 1] += ' ' + t;
    else if (mode === 'none' && rep.none.length) rep.none[rep.none.length - 1].why += ' ' + t;
    else if (mode === 'problem' && rep.problem) rep.problem += ' ' + t;
    else if (mode === 'decision' && rep.decisions.length) rep.decisions[rep.decisions.length - 1].text += ' ' + t;
  });
  return rep;
}
const VERIFY_SAYS = { missing: 'this clause has no code', unknown: 'this code names a unit or a clause the source does not have', mark: 'a mark is not closed, or closes nothing' };
// Whether a place of the check holds a protection of data: a column rule, what an api entry gives out, a part of a function
// that a ready-made check guards, a check of who may use something, a freedom-zone, or the code of the frame. At the last try of a unit,
// such a place that does not pass stops the build.
function guardsData(A, address) {
  const i = address.indexOf('/'), key = address.slice(i + 1);
  const u = A.units.find(function (x) { return x.id === address.slice(0, i); });
  if (!u || u.kind === 'api' || key === 'access') return true;
  if (u.clauses.some(function (c) { return c.key === key && zoneClause(u, c); })) return true;   // a freedom-zone: what it opens is guarded
  if (u.kind === 'site') return key === 'stack' || isSignInKey(key);
  if (u.kind === 'table') return key.indexOf('column:') === 0;
  if (u.kind !== 'function') return false;
  if (key === 'signature') return u.node.params.some(function (p) { const k = p.name && p.type && !p.type.list ? typeKind(A, p.type.name) : ''; return k === 'data' || k === 'libdata'; });
  const m = /^line:(\d+)$/.exec(key), st = m ? u.node.steps[+m[1] - 1] : null;
  return !!st && (A.flows || []).some(function (fl) { return fl.call === st && !!fl.table; });
}
// a line of the checker that no last try may leave open: a protection that does not hold, or a place that holds one
function guardsLine(A, addresses, line) {
  if (/\bPROTECTION\b/.test(line)) return true;
  const t = line.replace(/^[`*]+/, '');
  const ad = addresses.slice().sort(function (a, b) { return b.length - a.length; }).find(function (a) { return t.indexOf(a) === 0; });
  return !!ad && guardsData(A, ad);
}
function nextStep(P, opts, pre) {
  pre = pre || { lines: [], projects: {} };
  const dirs = { briefs: path.join(P.stateDir, 'briefs'), reports: path.join(P.stateDir, 'reports'), plans: path.join(P.stateDir, 'plans'), check: path.join(P.stateDir, 'check'), all: path.join(P.stateDir, 'all-briefs'), frame: path.join(P.stateDir, 'code-frame'), putBack: path.join(P.stateDir, 'put-back'), others: path.join(P.stateDir, 'code-others') };
  const notRun = opts['not-run'] === undefined ? undefined : oneLine(String(opts['not-run']).trim());
  const critical = opts.critical === undefined ? undefined : oneLine(String(opts.critical).trim());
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
  const save = function () { B.out = P.outName; P.writeState('build.json', B); };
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
  // --retry: a unit that was reported, or that failed also at its one more try, starts anew. One that failed at every effort
  // level gets that try, by the builder of level 3 on Opus. A review that stopped is tried once more on Opus.
  if (opts.retry) {
    Object.keys(B.units).forEach(function (id) {
      const st = B.units[id];
      if (st.problem || st.level > 6) delete B.units[id];
      else if (st.level === 6 && !st.last && !st.built) Object.assign(st, { last: true, asked: false, fails: 0 });
    });
    if ((B.reviewFails || 0) >= 2) B.reviewRetried = true;
    B.reviewFails = 0;
  }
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
      B.reviewFails = 0; reviewNote = ''; delete B.reviewNote; delete B.reviewShow; delete B.reviewRetried;
      const was = A;
      if (res.edits.length) { A = P.writeSource(res.edits); P.A = A; }
      P.review = stampReview(A, res.review); P.review.replies = {};
      P.writeState('review.json', P.review);
      L.push('(the reviewer\'s answer was applied: ' + writtenText(res) + ' written into the source, ' + P.review.findings.length + ' finding(s)' + (P.review.about ? ', about ' + P.review.about.places.length + ' place(s) that changed' : '') + ')');
      res.notes.concat(openedSince(was, A)).forEach(function (n) { L.push('(note: ' + n + ')'); });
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
    L.push(NOT_SAFETY, 'When every answer is saved or written into the source, run:', again);
    return print();
  }
  if (g.pending > 0 || g.columns > 0 || g.long > 0 || !P.review || g.changed || openF.some(answered)) {
    if ((B.reviewFails || 0) >= 2) {
      save();
      L.push('STOP: THE REVIEWER\'S ANSWER COULD NOT BE USED, TWICE. Nothing was built.', reviewNote, '', B.reviewRetried ? 'Tell the user. To try the review again, run:' : 'Run this once now, without asking the user: the reviewer of that try runs on Opus.', cmd('next --retry'));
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
    L.push('Start the agent ' + agentOf('reviewer') + (B.reviewRetried ? ', with model: opus' : '') + '. Give it exactly these two lines and nothing else:', '', 'request: ' + slash(requestFile), 'answer: ' + slash(answerFile), '');
    agentNotes(['reviewer']).forEach(function (x) { L.push(x); });
    L.push('It writes its answer into that file and replies with the word done. If it replies with a JSON object instead, save that object, word for word, into the answer file. Do not read the request or the answer yourself. Then run:', again);
    return print();
  }

  if (!libraryAlone(A) && heTextsStep(P, L)) return print();   // hebrew: the English of the sentences, before anything is built

  // ---- stage 3: what there is to build
  // By content: the text of every clause against what the mapping says it was built from.
  const outDir = outputDirOf(P);
  const frameThere = function () { return isFile(path.join(outDir, FRAME_FILE)); };
  const wasBuilt = function () { return !!(P.built && P.built.units.site); };
  let plan, work, removed;
  // Is the frame made in this build? The builder of the unit site writes FRAME.md where it is not there, and the files of the
  // frame when the technology, the theme or sign-in changed, when the site is built again, or when a step after the builders
  // sends it back.
  const frameRound = function () {
    const w = work.find(function (x) { return x.id === 'site'; });
    return !!w && (!!B.siteOpen || !!B.frameNew || w.change === 'new' || (w.change === 'rebuild' && !w.rules)
      || (w.change === 'changed' && w.clauses.some(function (c) { return c.key === 'stack' || c.key === 'form' || c.key === 'theme' || isSignInKey(c.key); })));
  };
  const replan = function () {
    plan = planWithAllowed(computePlan(A, P.built), A, B.allowed);
    const planned = function (id) { return plan.items.concat(plan.ripple).some(function (w) { return w.id === id; }); };
    // a unit that does not pass and that the work order did not name is built again: its code was changed by somebody
    // else and no longer does what its descriptions say, or a step after the builders did not pass
    Object.keys(B.forced).forEach(function (id) {
      const u = A.units.find(function (x) { return x.id === id; });
      if (!u) { delete B.forced[id]; return; }
      if (!planned(id)) plan.items.push({ id: id, change: 'rebuild', unit: u, clauses: [], forced: B.forced[id] });
    });
    // the frame is made first where there is no FRAME.md, also when the source of the site did not change
    const site = A.units.find(function (x) { return x.id === 'site'; });
    if (site && (plan.items.length || plan.ripple.length) && (B.frameNew || !frameThere())) {
      B.frameNew = true;
      if (!planned('site')) plan.items.push({ id: 'site', change: 'changed', unit: site, clauses: [], frame: true });
    }
    work = plan.items.filter(function (i) { return i.change !== 'removed'; }).concat(plan.ripple);
    removed = plan.items.filter(function (i) { return i.change === 'removed'; });
  };
  const inWork = function (id) { return work.some(function (w) { return w.id === id; }); };
  // no mark of any kind, as scanCode reads a file
  const bare = function (t) { return !t || !(t.unit || t.template || t.regions.length || t.problems.length); };
  // whether the report of a unit lists the file f of the folder of the code under FILES
  const listed = function (id, f) { return ((B.units[id] && B.units[id].files) || []).some(function (entry) { return reportedFile(entry, P.root, outDir) === f; }); };
  // The unit that FRAME.md as the frame wrote it gives a file of the frame to, or ''. Only a unit of the work order, and only
  // a file that was made in this build and left without a mark, below the folder of the code, no .gitignore, and named
  // neither by the line of site, ## Shared code nor ## Sign-in. The file changes hands only when both sides say so: it is
  // given, and it holds the mark of that unit, or no mark at all and the report of that unit lists it.
  const givenUnit = function (f) {
    if (!B.frameSnap || B.claims[f] !== 'site' || (B.start && B.start.all && B.start.all[f]) || f.indexOf('/') < 0 || /(^|\/)\.gitignore$/.test(f)) return '';
    const marks = function (x) { const c = path.join(dirs.frame, x); return isFile(c) ? scanCode({ [x]: fs.readFileSync(c, 'utf8') })[x].tags : null; };
    const frame = path.join(dirs.frame, FRAME_FILE);
    if (!bare(marks(f)) || !isFile(frame)) return '';
    const page = frameFiles(fs.readFileSync(frame, 'utf8'), P.outName, A.units.filter(isBuilt).map(function (u) { return u.id; }));
    if (page.kept.some(function (line) { return namesFile(line, P.outName, f); })) return '';
    const sites = Object.keys(B.frameSnap).filter(function (x) { const m = marks(x); return !!m && (m.unit === 'site' || m.template); });
    const unit = frameOwner(page.given, f, sites);
    return unit !== 'site' && inWork(unit) ? unit : '';
  };
  // Who wrote into a file that goes back: the unit of its mark, else the only unit whose report lists it, else the unit that
  // FRAME.md gives it to. Only units of the work order, never the site; else ''
  const writerOf = function (f, tags) {
    const may = function (id) { return id !== 'site' && inWork(id); };
    const mark = (tags && tags.unit) || '';
    if (mark && may(mark)) return mark;
    const lists = Object.keys(B.units).filter(function (id) { return may(id) && listed(id, f); });
    return lists.length === 1 ? lists[0] : givenUnit(f);
  };
  // what the tool takes out of a file is kept until the next build
  const keep = function (f) { if (isFile(path.join(outDir, f))) copyInto(dirs.putBack, outDir, f); };
  // A site that is made again may write its empty placeholders over files of other units, built in this build or not:
  // they are kept aside before it is asked, and each one that differs goes back once the site is built. Until a builder of
  // another unit was asked, a file that was not there when the build started is the frame's own work, and it may change it
  const keepOthers = function () {
    const got = scanProject(P, A, B).scan;
    fs.rmSync(dirs.others, { recursive: true, force: true });
    Object.keys(got).forEach(function (f) {
      const id = got[f].unit;
      if (id && id !== 'site' && (B.unitsAsked || (B.start && B.start.all && B.start.all[f]))) { copyInto(dirs.others, outDir, f); B.others[f] = id; }
    });
  };
  const restoreOthers = function () {
    if (!(B.units.site && B.units.site.built) || !Object.keys(B.others).length) return;
    Object.keys(B.others).forEach(function (f) {
      const id = B.others[f], from = path.join(dirs.others, f), to = path.join(outDir, f);
      // a unit that has left the source meanwhile gets nothing back
      if (!A.units.some(function (u) { return u.id === id; }) || !isFile(from) || sameBytes(from, to)) return;
      keep(f);
      fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(from, to);
      const text = f + '   [' + id + ']';
      if (B.restored.indexOf(text) < 0) B.restored.push(text);
    });
    B.others = nameMap(); fs.rmSync(dirs.others, { recursive: true, force: true });
  };
  // a file that went back and whose writer does not build it again: the last step names it
  const unplaced = function (f, unit) {
    if (!unit && B.unplaced.some(function (x) { return x.f === f; })) return;
    B.unplaced = B.unplaced.filter(function (x) { return x.f !== f || (!!x.unit && x.unit !== unit); });
    B.unplaced.push({ f: f, unit: unit });
  };
  // Before the file f is put back, or deleted (gone): a copy of it is kept, and who wrote it is noted in held, { unit: [{ f, of: the
  // unit it belongs to, gone }] }, or in B.unplaced when nobody is known. A file that was only deleted holds nothing that was written
  const takeOut = function (held, f, tags, of, gone) {
    if (!isFile(path.join(outDir, f))) return;
    keep(f);
    const by = writerOf(f, tags);
    if (by) (held[by] = held[by] || []).push({ f: f, of: of, gone: gone });
    else unplaced(f, '');
  };
  // held: gets what went back, by the unit that wrote it. Returns whether a file was written, or changed hands
  const restoreFrame = function (v0, held) {
    if (!B.frameDone || !B.frameSnap) return false;
    let wrote = false;
    const told = function (f) { const text = f + '   [site]'; if (B.restored.indexOf(text) < 0) B.restored.push(text); wrote = true; };
    Object.keys(v0.scan).forEach(function (f) {
      if (v0.scan[f].unit !== 'site' || B.frameSnap[f] !== undefined || (B.start && B.start.all && B.start.all[f]) || !isFile(path.join(outDir, f))) return;
      takeOut(held, f, v0.scan[f].tags, 'site', true);
      fs.rmSync(path.join(outDir, f), { force: true }); told(f);
    });
    Object.keys(B.frameSnap).forEach(function (f) {
      const from = path.join(dirs.frame, f), to = path.join(outDir, f);
      if (!fs.existsSync(from) || sameBytes(from, to)) return;
      const tags = (v0.scan[f] && v0.scan[f].tags) || null, unit = givenUnit(f);
      // The site and a template never give up their file; the report of the unit speaks for a file with no mark of any kind,
      // unless the mapping has it as another's: the mapping is heard before a report
      const rec = recordedOwners(P)[f];
      if (unit && !(tags && tags.template) && ((tags && tags.unit === unit) || (bare(tags) && (!rec || rec === unit) && listed(unit, f)))) { delete B.frameSnap[f]; B.claims[f] = unit; wrote = true; return; }
      takeOut(held, f, tags, 'site', false);
      fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(from, to); told(f);
    });
    return wrote;
  };
  // What a builder hears of the files that it wrote into and that are not its own
  const heldLines = function (list) {
    const L = [], owners = function (some) { return some.map(function (h) { return h.of; }).filter(function (o, i, a) { return a.indexOf(o) === i; }); };
    const say = function (some) { return some.map(function (h) { return P.outName + '/' + h.f; }).join(', '); };
    const putAway = list.filter(function (h) { return !h.gone; }), taken = list.filter(function (h) { return h.gone; });
    owners(putAway).forEach(function (of) {
      const some = putAway.filter(function (h) { return h.of === of; }), many = some.length > 1;
      const why = of === 'site' ? 'the frame holds ' + (many ? 'them' : 'it') : of ? (many ? 'they belong to ' : 'it belongs to ') + of : 'no unit owns ' + (many ? 'them' : 'it') + ', and ' + (many ? 'they were' : 'it was') + ' there before this build';
      L.push('The tool put back ' + say(some) + ': ' + why + '.');
    });
    if (L.length) L[L.length - 1] += ' Write your code in files of your own. If the site loads your unit from ' + (putAway.length > 1 ? 'one of them' : 'that very file') + ', report a PROBLEM that says so.';
    owners(taken).forEach(function (of) {
      const some = taken.filter(function (h) { return h.of === of; });
      L.push('The tool took away ' + say(some) + ': ' + (some.length > 1 ? 'they count as files of ' : 'it counts as a file of ') + (of === 'site' ? 'the site' : of || 'another unit') + '.');
    });
    L.push('A new file is yours when it has your mark or your report lists it. A file that the frame made is yours only where FRAME.md gives it to you, and then too with your mark or a line under FILES. What you wrote is kept in ' + slash(dirs.putBack) + ', under the same paths.');
    return L;
  };
  // what was noted of the frame goes: it is to be made anew, and its packages are looked at again
  const frameAgain = function () { delete B.frameDone; delete B.frameSnap; delete B.looked; fs.rmSync(dirs.frame, { recursive: true, force: true }); };
  // The same, where the source or a decision sends the builder of the site back. The files of the frame go back first, as
  // the frame wrote them: else what another builder changed there would become part of the new frame. A step that did not
  // pass does not come this way: it may have put files of the site back, and the copies hold them as they were before that.
  // Returns what went back, by the unit that wrote it
  const frameBack = function () {
    const held = nameMap();
    if (B.frameDone && B.frameSnap) restoreFrame(scanProject(P, A, B), held);
    frameAgain();
    return held;
  };
  // The level a unit starts at. The frame of a new site is planned first, unless @effort says a level. For a site that was
  // built with no FRAME.md, the builder of level 3 writes it from the code. Sign-in in the work of the site is planned first
  // too, unless @effort says a level: a wrong check there opens what should be closed.
  const startLevel = function (w) {
    const level = effortOf(w.unit, P.review).level;
    if (w.id !== 'site') return level;
    const at = !B.frameNew ? level : wasBuilt() ? 3 : w.unit.effortSet ? level : Math.max(4, level);
    const signIn = (w.change === 'changed' ? w.clauses : w.unit.clauses).some(function (c) { return isSignInKey(c.key); });
    return signIn && !w.unit.effortSet ? Math.max(4, at) : at;
  };
  const sync = function () {
    let held = nameMap();
    work.forEach(function (w) {
      const st = B.units[w.id];
      if (!st || st.hash !== w.unit.hash) {
        B.units[w.id] = { hash: w.unit.hash, level: startLevel(w), fails: 0, asked: false, built: false, planned: false };
        if (w.id === 'site') held = frameBack();
      } else if (w.id === 'site' && B.frameDone && !st.built) held = frameBack();   // a decision sent the site back to its builder
    });
    // What a unit that is built wrote into a file of the frame went back with it: the unit is built again, after the site.
    // Not through failUnit, for this is no failure; and each file sends it back only once
    Object.keys(held).forEach(function (id) {
      const st = B.units[id];
      if (!st || !st.built) return;
      const had = st.held || [], fresh = held[id].filter(function (h) { return had.indexOf(h.f) < 0; });
      if (!fresh.length || st.level >= 6) { held[id].forEach(function (h) { unplaced(h.f, id); }); return; }
      st.back = heldLines(held[id]).concat('The site is made anew: read ' + FRAME_FILE + ' again, it may give you other files now.');
      st.built = false; st.asked = false; st.decisionsBack = false; st.held = had.concat(fresh.map(function (h) { return h.f; }));
    });
    Object.keys(B.units).forEach(function (id) { if (!work.some(function (w) { return w.id === id; })) delete B.units[id]; });
    B.open = B.open.filter(function (x) { return !!B.units[x.unit] && B.units[x.unit].level === 6; });
    B.frameRound = frameRound();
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
  // An @auth that may not do what its writer takes it to do, such as one that closes nothing, or that of a freedom-zone
  // that is closed more than its own line says, is a warning of stage 1, and a build says errors only: the last step lists them
  const openSignIn = function () {
    const lines = [];
    A.order.forEach(function (f) {
      A.files[f].diags.forEach(function (d) {
        if (d.sev !== 'warning' || !(d.code === 'K402' || (d.code === 'K032' && /@auth|@מורשה/.test(d.msg)))) return;
        const lc = heLineCol(A.files[f], d);   // hebrew
        lines.push('  ' + f + ':' + lc.line + ':' + lc.col + '  ' + oneLine(d.msg));
      });
    });
    if (lines.length) L.push.apply(L, ['', 'Check who may use these, an @auth may not do what it seems   (tell the user this first)'].concat(lines));
    return lines.length > 0;   // the last sentence of the step names the list too
  };
  if (libraryAlone(A)) {
    fs.rmSync(path.join(P.stateDir, 'build.json'), { force: true });
    L.push('DONE: the library ' + libraryAlone(A) + ' is checked and reviewed. ' + LIBRARY_ALONE);
    openQuestions();
    L.push('', 'This is the last step. Tell the user so, in plain words.');
    return print();
  }
  // the files that no description claims and that the checker has not passed: the new and changed ones, and where there is
  // a FRAME.md, every one that it never passed. One that it did not pass, and that was there before, is not sent again
  const candidates = function (v0) {
    const known = readUnclaimed(P);
    return v0.res.unclaimed.filter(function (x) { return !x.binary && !x.checked && B.passed[x.file] !== x.hash && !(known[x.file] && known[x.file].hash === x.hash); });
  };
  // the lines of DONE about the files that no description claims and that the checker did not pass
  const unpassed = function (v0) {
    const known = readUnclaimed(P);
    const bad = v0 ? Object.keys(known).sort().filter(function (f) { return !!v0.scan[f] && !v0.scan[f].unit && v0.scan[f].hash === known[f].hash; }) : [];
    if (!bad.length) return [];
    const lines = ['Files that no description claims, and that the checker did not pass   (they were there before the build, so no builder touched them)'];
    bad.forEach(function (f) { lines.push('  ' + P.outName + '/' + f); String(known[f].said).split('\n').forEach(function (x) { lines.push('      ' + hang(x, 6)); }); });
    return lines;
  };
  // The answer of the checker to the step that waited. Returns { stop: lines }; null when the answer names no place, and the
  // checker is asked once more; or { passed: the files that no description claims that it passed, byUnit: its lines by unit }.
  // A line about such a file is the site's when the file is new in this build, and else it is kept and no builder gets it.
  const checkerSaid = function (W) {
    const cands = W.unclaimed || [];
    if (!opts.failed) { delete B.noPlace; return { passed: cands, byUnit: nameMap() }; }
    const ans = readCheckAnswer(fs.readFileSync(failedFile, 'utf8'), W.addresses);
    // an answer that names no place of its sheet blames no unit: the checker is asked again, on Opus. The second time in a
    // row the build stops
    if (!Object.keys(ans.byUnit).length) {
      if (B.noPlace) return { stop: ['STOP: THE CHECKER DID NOT PASS THE BUILD, AND ITS ANSWER NAMES NO PLACE OF ITS SHEET. Nothing was recorded.', 'It was asked twice in a row. To check again, run:', again] };
      B.noPlace = true;
      return null;
    }
    delete B.noPlace;
    const files = unclaimedAnswers(ans.byUnit.site || [], cands.map(function (c) { return c.f; }), P.outName);
    const known = readUnclaimed(P), passed = [], fresh = [];
    let old = false;
    cands.forEach(function (c) {
      const lines = files.byFile[c.f];
      if (!lines) passed.push(c);
      else if (B.start && B.start.files[c.f] === undefined) fresh.push.apply(fresh, lines);
      else { known[c.f] = { hash: c.hash, said: lines.join('\n') }; old = true; }
    });
    if (old) P.writeState('unclaimed.json', known);
    const byUnit = ans.byUnit, site = files.rest.concat(fresh);
    if (site.length) byUnit.site = site; else delete byUnit.site;
    return { passed: passed, byUnit: byUnit };
  };
  // The step of the checker. wanted: the units and their places; cands: the files that no description claims; idle:
  // nothing is built. false when there is nothing to check.
  const checkStep = function (wanted, cands, v0, idle) {
    const siteKey = unitCodeKey(v0.res.code, 'site');
    const frame = !idle && frameRound() && B.checked.site !== siteKey;
    const sheets = heSheets(P, A, wanted, v0.scan, v0.texts, { none: noneOf(A, P, B), unclaimed: cands, out: P.outName, root: slash(outDir), frame: frame, secret: function (f) { return fileKind(f) === 'secret'; } });   // hebrew
    if (!sheets.length) return false;
    fs.rmSync(dirs.check, { recursive: true, force: true }); fs.mkdirSync(dirs.check, { recursive: true });
    const files = sheets.map(function (s, i) { const f = path.join(dirs.check, 'sheet-' + (i + 1) + '.md'); fs.writeFileSync(f, s.text + '\n', 'utf8'); return f; });
    const units = wanted.map(function (w) { return w.unit.id; });
    if (frame && units.indexOf('site') < 0) units.push('site');
    B.waits = { what: 'check', code: codeKey(v0.res.code), units: units, addresses: sheets.reduce(function (a, s) { return a.concat(s.addresses); }, []), unclaimed: cands.map(function (x) { return { f: x.file, hash: x.hash }; }), idle: idle };
    rememberEffort(); save();
    const n = B.waits.addresses.length;
    L.push('STEP: CHECK   (stage 5: ' + (idle ? 'the files that no description claims; nothing is built' : 'does the code do what the descriptions say') + '; ' + n + (n === 1 ? ' place' : ' places') + ')');
    forTheUser();
    if (B.noPlace) L.push('The checker\'s last answer named no place of its sheet, so it could not be used. It is asked again, on Opus.');
    if (files.length === 1) L.push('Start the agent ' + agentOf('checker') + (B.noPlace ? ', with model: opus' : '') + '. Give it exactly this line and nothing else:', '', 'sheet: ' + slash(files[0]), '');
    else { L.push('Start ' + files.length + ' ' + agentOf('checker') + ' agents at the same time' + (B.noPlace ? ', each with model: opus' : '') + ': one message with one Agent call for each. Give each exactly its one line and nothing else:', ''); files.forEach(function (f, i) { L.push((i + 1) + '. ' + agentOf('checker'), 'sheet: ' + slash(f), ''); }); }
    agentNotes(['checker']).forEach(function (x) { L.push(x); });
    L.push('If ' + (files.length === 1 ? 'it answers' : 'all of them answer') + ' with the word passed, run:', cmd('next --ok'), '');
    L.push('Otherwise save ' + (files.length === 1 ? 'its answer' : 'every answer that is not the word passed') + ', word for word, into the file below (with the Write tool), and run the command after it. Do not try to fix the code yourself.', slash(failedFile), cmd('next --failed'));
    return true;
  };
  // ---- nothing to build
  if (!work.length && !removed.length) {
    let v = verifyProject(P, A, undefined, B);
    const said = [];   // what the checker says now of the code, which no step changes
    // files that no description claims, where FRAME.md says what the site runs: the checker reads those that it has not
    // passed, and nothing is built
    if (v && P.map && frameThere()) {
      const W = B.waits && B.waits.what === 'check' && B.waits.idle ? B.waits : null;
      if (W && (okGiven || opts.failed)) {
        if (W.code !== codeKey(v.res.code)) L.push('(the code changed after that step was printed, so the step is done again)', '');
        else if (opts.failed && !fs.existsSync(failedFile)) L.push('(--failed needs the file ' + slash(failedFile) + ', and it is not there: save what was printed, or the checker\'s answer, into it first. Nothing changed.)', '');
        else {
          B.waits = null;
          const got = checkerSaid(W);
          if (got && got.stop) { save(); got.stop.forEach(function (x) { L.push(x); }); return print(); }
          if (got) {
            const passed = nameMap(); got.passed.forEach(function (c) { passed[c.f] = c.hash; });
            recordChecked(P, passed);
            Object.keys(got.byUnit).forEach(function (id) { said.push.apply(said, got.byUnit[id]); });
          }
          fs.rmSync(failedFile, { force: true });
          v = verifyProject(P, A, undefined, B);
        }
      }
      const cands = said.length ? [] : candidates(v);
      if (cands.length && checkStep([], cands, v, true)) return print();
    }
    fs.rmSync(path.join(P.stateDir, 'build.json'), { force: true });
    fs.rmSync(dirs.frame, { recursive: true, force: true });
    // this machine is up to date with the commit the repository is at
    if (P.map && P.head && P.head.commit && (!P.local || P.local.commit !== P.head.commit)) { P.local = localRecord(P, opts); P.writeState('local.json', P.local); }
    // the record of an earlier draft, left next to a mapping of this form: it is not used, so it goes, once
    const lock = path.join(P.stateDir, 'lock.json');
    if (fs.existsSync(lock)) { fs.rmSync(lock, { force: true }); L.push('(' + REPLACED + ')', ''); }
    // Nothing to build says that the source asks for nothing that is not built. It does not say that the code is as it
    // was recorded: that is the check of kavana verify, and it is made here too.
    const found = v === null ? (P.map && Object.keys(P.map.units).length ? ['there is no code in ' + P.outName + '/, and the mapping says that ' + Object.keys(P.map.units).length + ' unit(s) were built'] : []) : verifyFindings(v.res);
    if (!found.length) L.push('DONE: nothing to build. The code that was recorded matches the source.');
    else {
      L.push('DONE: nothing to build. The source asks for nothing that is not built, but the code is not as it was recorded.', '');
      L.push('What the check of the code found   (the same check as  kavana verify)');
      found.forEach(function (x) { L.push(x); });
      L.push('The tool builds nothing here and puts nothing back: generated code that was changed outside a build is not handled. Tell the user what is listed above, and where.');
    }
    unpassed(v).forEach(function (x, i) { if (!i) L.push(''); L.push(x); });
    if (said.length) { L.push('', 'What the checker says of the code   (nothing is built, so no step changes it)'); said.forEach(function (x) { L.push('  ' + hang(x, 2)); }); }
    const toCheck = openSignIn();
    openQuestions();
    L.push('', 'This is the last step. Tell the user so, in plain words' + (found.length || said.length || unpassed(v).length ? ', with what the check of the code found' : '') + (toCheck ? ', and first of all what stands under "Check who may use these"' : '') + '.');
    return print();
  }

  // ---- a new technology is built into a folder of its own: code is not turned from one technology into another
  const builtWith = P.map && Object.keys(readFilesUnder(outDir)).length ? recordedTech(P.map) : null;
  const shifted = builtWith ? technologyMoved(builtWith, techOf(A)) : null;
  if (shifted) {
    const base = P.outName.replace(/-\d+$/, '');
    let n = 2; while (fs.existsSync(path.join(P.root, base + '-' + n))) n++;
    L.push('STEP: A NEW FOLDER FOR THE NEW TECHNOLOGY');
    L.push('The code in ' + P.outName + '/ was built with ' + shifted.was + ', and the source now says ' + shifted.now + '. Code of one technology is not turned into another: the site is built anew into a folder of its own, and the old code stays as it is.');
    L.push('In kavana.json, set "output" to a name that does not exist yet, for example:', '', '    "output": "' + base + '-' + n + '"', '');
    // the tool keeps out of the repository the folder that "output" names, so the old one is named by hand
    if (P.settings.repository === 'kavana') L.push('The old code stays out of the repository, as before ("repository": "kavana"): add the line /' + P.outName + '/ to .gitignore, outside the lines that the tool writes.', '');
    L.push('Do not delete, move or change the old folder, and do not ask the user: say at the end which folder holds which code. Then run:', again);
    return print();
  }
  // The code as it is when this build starts (decision 29). A file that matches the mapping is what the copy holds
  // from now on, so the copy is right after a pull too. A file that does not match was changed by hand since the
  // last build: it is kept aside as it is now, because a change made by hand is never put back.
  if (!B.start) {
    const got = scanProject(P, A, B); const code0 = codeRecord(got.scan);
    const hashes = nameMap(); Object.keys(got.scan).forEach(function (f) { hashes[f] = got.scan[f].hash; });
    const where = {}; const by0 = regionsByAddress(got.scan);
    Object.keys(by0).forEach(function (ad) { where[ad] = by0[ad].map(function (x) { return x.file; }).filter(function (f, i, a) { return a.indexOf(f) === i; }); });
    fs.rmSync(startDirOf(P), { recursive: true, force: true });
    // what the last build took out of the files of others goes now
    fs.rmSync(dirs.putBack, { recursive: true, force: true }); fs.rmSync(dirs.others, { recursive: true, force: true });
    Object.keys(got.texts).forEach(function (f) {
      const m = P.map && P.map.files ? P.map.files[f] : null;
      if (m && m.code === hashes[f]) { if (!sameBytes(path.join(outDir, f), path.join(copyDirOf(P), f))) copyInto(copyDirOf(P), outDir, f); }
      else copyInto(startDirOf(P), outDir, f);
    });
    B.start = { files: hashes, clauses: code0.clauses, where: where, all: listFiles(outDir) };
    save();
  }
  // where a project that was built with 0.2 has the files of rules, they are written from the source at every step, so the
  // commands of the technology and the work of the builders always run on the rules of the source as it is
  const writeRules = function () {
    const wrote = writeToolFiles(A, P, B.claims);
    wrote.forEach(function (f) {
      const note = (/entry\.json$/.test(f) ? 'the file of entry points' : 'the file of rules') + ' was written again as the source has it: ' + f;
      if (B.notes.indexOf(note) < 0) B.notes.push(note);
    });
    return wrote.length > 0;
  };
  writeRules();
  sync();

  // ---- an answer to the step that was printed last
  // why: a step after the builders did not pass, so the builder of the site may change its frame
  const failUnit = function (id, lines, why) {
    if (!A.units.some(function (u) { return u.id === id; })) return;
    if (why && id === 'site') B.siteOpen = true;
    if (id === 'site') frameAgain();   // before sync: it would copy the old frame over what was put back
    if (!B.units[id]) { B.forced[id] = why || 1; replan(); sync(); }
    const st = B.units[id];
    if (!st) return;
    st.fails = (st.fails || 0) + 1;
    if (st.level >= 6) st.level = 7;   // the one more try after every effort level failed too
    else if (st.fails >= 2) { st.level++; st.fails = 0; st.planned = false; }   // failed twice at this level: one level up
    st.built = false; st.asked = false; st.back = lines.slice(0, 60); st.decisionsBack = false;
    delete B.checked[id];
    B.open = B.open.filter(function (x) { return x.unit !== id; });
    B.unplaced = B.unplaced.filter(function (x) { return x.unit !== id; });   // it is built again
    if (id === 'site') B.frameRound = frameRound();
  };
  // Decision 29: code that a builder changed although the work order does not name it goes back, exactly and
  // without a model. What was already so when this build started was changed by hand: it stays, and is reported.
  // held: gets the whole files that went back, by the unit that wrote them.
  // Returns { wrote, sent }: something was written back; the units that went back to their builders.
  const putBack = function (v0, held) {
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
      takeOut(held, t.file, v0.scan[t.file] && v0.scan[t.file].tags, t.unit, was === null);
      writeBack(t.file, was); told(t.file + (t.unit ? '   [' + t.unit + ']' : ''));
    });
    // clauses that the work order does not name, in a unit that is being built
    Object.keys(byUnit).forEach(function (id) {
      const keys = byUnit[id]; const files = nameMap();
      keys.forEach(function (k) { ((B.start.where || {})[id + '/' + k] || []).forEach(function (f) { files[f] = 1; }); });
      (v0.res.units[id] || []).forEach(function (f) { if (v0.scan[f].tags && v0.scan[f].tags.regions.some(function (r) { return keys.indexOf(r.key) >= 0; })) files[f] = 1; });
      const names = Object.keys(files).sort(); const was = nameMap();
      names.forEach(function (f) { was[f] = atStart(f); });
      if (!names.length || names.some(function (f) { return was[f] === undefined; })) return;
      const whole = [], added = [];
      names.forEach(function (f) {
        const at = path.join(outDir, f); const bytes = fs.existsSync(at) ? fs.readFileSync(at) : null;
        // the lines are put back as the file is written: as UTF-8 where both are, and else byte for byte
        const codec = was[f] && bytes && utf8Of(was[f].toString('latin1')) !== null && utf8Of(bytes.toString('latin1')) !== null ? 'utf8' : 'latin1';
        const now = bytes === null ? null : bytes.toString(codec);
        const r = was[f] === null || now === null ? { ok: false } : restoreRegions(was[f].toString(codec), now, f, keys);
        if (r.ok) { if (r.text !== now) { fs.writeFileSync(at, r.text, codec); res.wrote = true; } }
        else { writeBack(f, was[f]); (was[f] === null ? added : whole).push(f); }
      });
      const ads = keys.map(function (k) { return id + '/' + k; });
      ads.forEach(told);
      if (whole.length || added.length) {
        const lines = [];
        if (whole.length) lines.push('The tool put ' + whole.join(', ') + ' back as it was before you started: code that the work order does not name was changed in a way that cannot be put back piece by piece (' + ads.join(', ') + ').');
        if (added.length) lines.push('The tool deleted ' + added.join(', ') + ', which was not there before you started: it holds code of clauses that the work order does not name (' + ads.join(', ') + ').');
        lines.push('Build the clauses of your work order again, and leave every other region exactly as it is. If they cannot be built without changing other code, write PROBLEM and say which code has to change.');
        failUnit(id, lines);
        res.sent.push(id);
      } else if (B.units[id]) B.units[id].putBack = (B.units[id].putBack || []).concat(ads).filter(function (y, i, a) { return a.indexOf(y) === i; });
    });
    if (res.wrote || res.sent.length) save();
    return res;
  };
  // Once the frame is made, only the builder of the site writes its files: what another builder changed there goes back,
  // and a file of the site that another one added is taken away.
  const takeFrame = function () {
    B.frameDone = true; B.frameSnap = nameMap();
    fs.rmSync(dirs.frame, { recursive: true, force: true });
    const got = scanProject(P, A, B);
    Object.keys(got.scan).forEach(function (f) { if (got.scan[f].unit === 'site') { copyInto(dirs.frame, outDir, f); B.frameSnap[f] = got.scan[f].hash; } });
  };
  // After the commands of the technology: a file that was not there when the step was printed was made by them, and is no
  // code of the site (a folder that is new as a whole stands as one entry). A file that they changed is as they left it.
  const afterCommands = function (before) {
    const got = scanProject(P, A, B);
    const made = [], changed = [];
    Object.keys(got.scan).forEach(function (f) { if (before[f] === undefined) made.push(f); else if (before[f] !== got.scan[f].hash) changed.push(f); });
    const older = Object.keys(before).concat(Object.keys((B.start && B.start.all) || {}));
    made.forEach(function (f) {
      const parts = f.split('/');
      let at = f;
      for (let i = 1; i < parts.length; i++) { const d = parts.slice(0, i).join('/') + '/'; if (!older.some(function (x) { return x.indexOf(d) === 0; })) { at = d; break; } }
      if (B.made.indexOf(at) < 0) B.made.push(at);
    });
    if (changed.length) {
      const scan = got.scan, code = codeRecord(scan);
      changed.forEach(function (f) {
        B.byCommands[f] = scan[f].hash;
        if (B.start) { B.start.files[f] = scan[f].hash; copyInto(startDirOf(P), outDir, f); }
        if (B.frameSnap && B.frameSnap[f] !== undefined) { B.frameSnap[f] = scan[f].hash; copyInto(dirs.frame, outDir, f); }
      });
      if (B.start) { const by = regionsByAddress(scan); Object.keys(by).forEach(function (ad) { if (by[ad].some(function (r) { return changed.indexOf(r.file) >= 0; })) B.start.clauses[ad] = code.clauses[ad]; }); }
    }
    return changed;
  };
  let stop = null;
  if (okGiven || opts.failed || notRun !== undefined || critical !== undefined) {
    const W = B.waits || null;
    const changed = W && W.what === 'stack' ? afterCommands(W.before || {}) : [];
    const v0 = verifyProject(P, A, plan, B, true); const key0 = codeKey(v0.res.code);
    if (!W) L.push('(no step was waiting for an answer: --ok, --failed, --not-run and --critical are given only when a step asks for them)', '');
    else if (notRun !== undefined && W.what !== 'stack') L.push('(--not-run answers only the step THE BUILD OF THE TECHNOLOGY. Nothing changed.)', '');
    else if (critical !== undefined && W.what !== 'stack') L.push('(--critical answers only the step THE BUILD OF THE TECHNOLOGY. Nothing changed.)', '');
    // the commands themselves may write code, once: then the step is done again
    else if (W.code !== key0 && (W.what !== 'stack' || !B.stackAgain)) {
      B.waits = null; if (W.what === 'stack') B.stackAgain = true;
      // a critical problem that was said stays, though the step is done again
      if (critical !== undefined) { B.critical = [critical]; B.criticalUnchecked = true; }
      L.push(changed.length ? '(the commands changed code: ' + changed.slice(0, 12).join(', ') + '. The step is done again, once.)' : '(the code changed after that step was printed, so the step is done again)', '');
    }
    else if (opts.failed && !fs.existsSync(failedFile)) L.push('(--failed needs the file ' + slash(failedFile) + ', and it is not there: save what was printed, or the checker\'s answer, into it first. Nothing changed.)', '');
    else if (W.what === 'stack') {
      B.waits = null; delete B.stackAgain;
      // one look at the packages in a build, where FRAME.md names no command for it. A failed command is no answer about
      // them, and --not-run may mean that they could not be looked at: then the next step asks again
      if (!opts.failed) {
        if (notRun === undefined) B.looked = true;
        if (W.audit || critical !== undefined) B.audited = notRun === undefined;
      }
      // The first time, the site raises what has a critical problem. After that, or at its last levels, the build goes on, and
      // the last step says it. What was found is kept until a later look finds nothing
      if (critical !== undefined && !B.criticalTried && !(B.units.site && B.units.site.level >= 5)) {
        B.criticalTried = true; B.critical = [critical]; B.criticalUnchecked = true;
        failUnit('site', ['The packages were checked against a list of known security problems, and it says: ' + critical.replace(/\.+$/, '') + '. Raise each to a version without the problem, in the package file and under ## Packages. Where a package comes along with another, raise that other one. Where a lock file holds the old version, name the install command that renews it. Change code only where the new version needs it. What cannot be raised stays, with a NOTE. If ## Commands has no audit: and the package tool has such a command, add it.'], 'failed');
      } else if (!opts.failed) {
        B.stack = key0; B.notRun = notRun !== undefined ? [notRun] : [];
        // an answer of a step that did not ask about the packages says nothing of them, and --not-run may mean that they
        // could not be checked: neither takes what was found away
        if (critical !== undefined) { B.critical = [critical]; B.criticalUnchecked = false; }
        else if (W.audit) { if (notRun === undefined) B.critical = []; else B.criticalUnchecked = true; }
      } else {
        const log = slash(fs.readFileSync(failedFile, 'utf8').replace(/\r\n?/g, '\n')); const lines = log.split('\n');
        const owners = namedFiles(log, v0.scan, function (id) { return A.units.some(function (u) { return u.id === id; }); });
        const ids = Object.keys(owners);
        if (!ids.length) failUnit('site', ['The build of the technology failed, and its message names no file of a unit, so it is a matter of the frame: the shared code, the settings and the commands of ' + FRAME_FILE + '.'].concat(lines.filter(function (x) { return x.trim(); }).slice(0, 40)), 'failed');
        else ids.forEach(function (id) {
          let part = lines;
          if (lines.length > 40) { part = []; lines.forEach(function (x, i) { if (owners[id].some(function (t) { return x.indexOf(t.slice(t.lastIndexOf('/') + 1)) >= 0; })) for (let k = i; k < Math.min(lines.length, i + 4); k++) if (part.indexOf(lines[k]) < 0) part.push(lines[k]); }); }
          failUnit(id, ['The build of the technology failed, and its message names ' + owners[id].join(', ') + ':'].concat(part.filter(function (x) { return x.trim(); }).slice(0, 40)), id === 'site' ? 'failed' : undefined);
        });
      }
    } else if (W.what === 'check') {
      B.waits = null;
      const got = checkerSaid(W);
      if (got && got.stop) stop = got.stop;
      else if (got) {
        got.passed.forEach(function (c) { B.passed[c.f] = c.hash; });
        const units = W.units.slice();
        if (got.byUnit.site && units.indexOf('site') < 0) units.push('site');
        units.forEach(function (id) {
          const lines = got.byUnit[id];
          const st = B.units[id];
          // in the one more try after every effort level, a unit that only the checker does not pass is recorded with the
          // places open, unless a protection does not hold, or a place holds a protection of data
          const last = !!st && st.level === 6 && !!st.last && !!lines && !lines.some(function (x) { return guardsLine(A, W.addresses, x); });
          if (last) B.open = B.open.filter(function (x) { return x.unit !== id; }).concat({ unit: id, lines: lines });
          if (lines && !last) failUnit(id, ['The checker read the code of this unit against its descriptions and the protections. These places do not pass:'].concat(lines), W.units.indexOf(id) < 0 ? 'failed' : undefined);
          else B.checked[id] = unitCodeKey(v0.res.code, id);
        });
      }
    }
    if (!B.waits) fs.rmSync(failedFile, { force: true });
    if (stop) { save(); stop.forEach(function (x) { L.push(x); }); return print(); }
  }

  // ---- stage 4: the builders
  // how often a unit was reported as one that cannot be built: each report counts once
  const reported = function (id, st, problem) {
    if (!st.problem) B.problems[id] = (B.problems[id] || 0) + 1;
    st.problem = problem;
  };
  // A file that a report lists under FILES is the file of its unit where no other one owns it: a new one, of any unit, and
  // one that was there before the build only of the site while it makes the frame. The first report that lists it keeps it.
  const claim = function (id, list) {
    if (!list.length) return;
    const recorded = recordedOwners(P);
    list.forEach(function (entry) {
      const f = reportedFile(entry, P.root, outDir);
      if (!f || f === FRAME_FILE || f === MAP_FILE || recorded[f] || B.claims[f] || fileKind(f) === 'secret') return;
      const before = !!(B.start && B.start.all && B.start.all[f]);
      if (before && !(id === 'site' && B.frameRound && B.start.files[f] !== undefined)) return;
      B.claims[f] = id;
    });
  };
  const readReports = function () {
    const decisions = [], lines = [], drops = [];
    work.forEach(function (w) {
      const st = B.units[w.id]; if (!st.asked || st.built) return;
      const name = unitFileName(w.id);
      if (st.level >= 4 && st.level < 6 && !st.planned) {
        const pf = path.join(dirs.plans, name); if (!fs.existsSync(pf)) return;
        const text = fs.readFileSync(pf, 'utf8').trim();
        if (/^PROBLEM\b/.test(text)) reported(w.id, st, text.split('\n')[0].replace(/^PROBLEM\b:?\s*/, '') || 'the planner says this unit cannot be planned');
        else { st.planned = true; st.asked = false; }
        return;
      }
      const rf = path.join(dirs.reports, name); if (!fs.existsSync(rf)) return;
      const rep = heReport(parseReport(fs.readFileSync(rf, 'utf8')), P);   // hebrew
      st.built = true;
      if (rep.files.length || !st.decisionsBack) st.files = rep.files;   // a unit that went back only for its decisions keeps its files
      if (!st.decisionsBack) Object.keys(B.none).forEach(function (ad) { if (ad.indexOf(w.id + '/') === 0) delete B.none[ad]; });
      st.decisionsBack = false;
      if (rep.problem) reported(w.id, st, rep.problem);
      // a clause that needs no code, of the unit itself; the frame itself never does
      rep.none.forEach(function (d) {
        const key = d.at.indexOf(w.id + '/') === 0 ? d.at.slice(w.id.length + 1) : '';
        if (d.at !== 'site/stack' && w.unit.clauses.some(function (c) { return c.key === key; })) B.none[d.at] = d.why;
      });
      claim(w.id, rep.files);
      rep.decisions.forEach(function (d) { decisions.push({ unit: w.id, at: d.at, text: d.text }); });
      rep.lines.forEach(function (d) { lines.push({ unit: w.id, at: d.at, lines: d.lines }); });
      rep.contradictions.forEach(function (d) { drops.push({ unit: w.id, at: d.at, text: d.text }); });
      // A note of a builder stops nothing and is not a decision about the site. It is kept in a working file,
      // and it is not shown to the user.
      if (rep.notes.length) {
        const nf = path.join(P.stateDir, 'builder-notes.md');
        const had = fs.existsSync(nf) ? fs.readFileSync(nf, 'utf8') : '# Notes of the builders\n\nA builder may add a NOTE line to its report: a remark about its brief, FRAME.md or the tool.\nA note stops nothing, it is not a decision about the site, and it is not shown to the user.\n\n';
        let add = '';
        rep.notes.forEach(function (n) { const entry = '- ' + isoToday(opts) + ' · ' + w.id + ' · ' + n + '\n'; if (had.indexOf(entry) < 0 && add.indexOf(entry) < 0) add += entry; });
        if (add) fs.writeFileSync(nf, had + (/\n$/.test(had) ? '' : '\n') + add, 'utf8');
        noteMissing(P.root, rep.notes.map(function (n) { return [n, 'noted by the builder of ' + w.id]; }), opts);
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
  // What the builder of the frame gets besides its brief: the briefs of all other units, in one folder, and the words about
  // the frame. old: the site was built with no FRAME.md, which is now written from the code.
  const frameOptions = function (w) {
    fs.rmSync(dirs.all, { recursive: true, force: true }); fs.mkdirSync(dirs.all, { recursive: true });
    A.units.forEach(function (u) { if (isBuilt(u) && u.id !== 'site') fs.writeFileSync(path.join(dirs.all, unitFileName(u.id)), heEnd(P, heBrief(P, u, A), [u]) + '\n', 'utf8'); });   // hebrew
    const old = !!B.frameNew && wasBuilt();
    const stack = !old || w.change === 'rebuild' || w.clauses.some(function (c) { return c.key === 'stack' || c.key === 'form'; });
    return { old: old, opts: { frame: { briefs: slash(dirs.all), out: slash(P.outName) }, stack: stack } };
  };
  // ---- a database that is in use holds what an earlier build made, and a change has to reach it too
  // the kinds of units that reach what a database holds, checks or runs, in the order of the numbers of their new files
  const DATA_KINDS = ['site', 'database', 'table', 'service', 'function', 'api'];
  const hasDatabase = function () { return A.units.some(function (u) { return u.kind === 'database'; }); };
  // 14 digits for the name of a new file that a database runs once, one for each unit: not before the time now and after
  // every such number in a file name of the code, rising in the order of DATA_KINDS. Kept for the whole build, so a
  // builder that is sent back keeps its number
  const numberOf = function (id) {
    if (B.numbers[id] === undefined) {
      const names = Object.keys(listFiles(outDir)).concat(Object.keys((B.start && B.start.all) || {})).join('\n');
      const taken = (names.match(/(?<!\d)\d{14}(?!\d)/g) || []).map(Number).concat(Object.keys(B.numbers).map(function (k) { return B.numbers[k]; }));
      let n = taken.reduce(function (a, x) { return Math.max(a, x + 1); }, Number(new Date().toISOString().replace(/\D/g, '').slice(0, 14)));
      A.units.filter(function (u) { return isBuilt(u) && DATA_KINDS.indexOf(u.kind) >= 0 && B.numbers[u.id] === undefined; })
        .sort(function (a, b) { return DATA_KINDS.indexOf(a.kind) - DATA_KINDS.indexOf(b.kind); })
        .forEach(function (u) { B.numbers[u.id] = n++; });
    }
    return B.numbers[id];
  };
  const inUseLines = function (id, scan) {
    const files = Object.keys(scan).filter(function (f) { return scan[f].unit === id; }).sort().map(function (f) { return P.outName + '/' + f; });
    return ['## A database that is already in use',
      'The database may hold rows, made by the code of an earlier build. What you change has to reach it too.',
      '- Files of this unit now: ' + (files.join(', ') || 'none'),
      '- A file that a database runs once (a migration) and that an earlier build wrote keeps every statement exactly as it is, whatever your work order says: also in a region of a clause that you change or build again. The change goes into one new file of your unit only, with your marks, named the way ' + FRAME_FILE + ' names them. You may write this file besides those that ' + FRAME_FILE + ' gives you. Where the name starts with a number or a time, take ' + numberOf(id) + '. Of a clause that left the source, take only the marks out of the earlier file.',
      '- Where the code makes the tables when it starts, it also changes a table that is there already.',
      '- Rows stay, also rows that break a new rule: the rule holds for what is written from now on. A table or a column that left the source is not dropped. It becomes optional, visitors lose every right on it, and a NOTE says that it is still there.'];
  };
  // inUse: the code as it is, for a brief of a build that changes a database in use, or null
  const briefText = function (w, st, planFile, frame, inUse) {
    let text = heBrief(P, w.unit, A, frame ? frame.opts : undefined);   // hebrew
    const data = !!inUse && DATA_KINDS.indexOf(w.unit.kind) >= 0;
    const items = function () { return heItemText(P.he, workItemLines(w, P.review, plan).join('\n')) + (w.change === 'changed' ? '\nTouch only the regions of the clauses named here. Leave every other line of the file exactly as it is.' + (data ? ' A region in a migration that an earlier build wrote stays as it is too, also where its clause is named here: see A database that is already in use.' : '') : ''); };   // hebrew
    if (w.forced === 'failed') text += '\n\n## Your part of the work order\n## BUILD AGAIN ' + w.id + '\nThe unit does not pass. Fix what is listed under Sent back, and change nothing else.';
    else if (w.forced) text += '\n\n## Your part of the work order\n## BUILD AGAIN ' + w.id + '\nThe code of this unit was changed, and it no longer does what its descriptions say. Build the unit again from this brief.';
    else if (w.id === 'site' && B.frameNew && wasBuilt()) text += '\n\n## Your part of the work order\nThe code stands. Write ' + FRAME_FILE + ' from it, and name under FILES every file that belongs to the site and to no other unit. Change no code except what the work order names.' + (w.clauses.length || w.change !== 'changed' ? '\n' + items() : '');
    else if (w.change !== 'new') text += '\n\n## Your part of the work order\n' + items();
    if (w.allowed && w.allowed.length) text += '\n\n' + allowedLines(w).join('\n');
    if (data) text += '\n\n' + inUseLines(w.id, inUse).join('\n');
    // the site that is made while the code of other units stands: where each of them is
    if (frame) {
      const used = A.units.map(function (u) { const files = Object.keys(B.others).filter(function (f) { return B.others[f] === u.id; }).sort(); return files.length ? u.id + ' -> ' + files.map(function (f) { return P.outName + '/' + f; }).join(', ') : ''; }).filter(Boolean);
      if (used.length) text += '\n\n## Files in use\nThe code of these units stands. Each keeps its files: FRAME.md gives it the paths below, and you write nothing into them.\n' + used.join('\n');
    }
    if (planFile && fs.existsSync(planFile)) text += '\n\n## Plan                      (made for this unit by the planner; follow it)\n' + fs.readFileSync(planFile, 'utf8').trim();
    if (st.back && st.back.length) text += '\n\n## Sent back\n' + (st.decisionsBack ? '' : 'An earlier attempt at this unit did not pass. Fix exactly what is listed here, and change nothing else:\n') + st.back.join('\n');
    if (st.back && st.back.length && !st.decisionsBack && st.putBack && st.putBack.length) text += '\nThe tool put back, exactly as it was, code of this unit that the work order does not name: ' + st.putBack.join(', ') + '. Leave it as it is. If what is asked here cannot be built without changing it, write PROBLEM and say which code has to change.';
    return heEnd(P, text, [w.unit]);   // hebrew
  };
  const buildStep = function () {
    let todo = work.filter(function (w) { return !B.units[w.id].built; });
    if (!todo.length) return false;
    // the frame is made first, alone: every other builder builds into it
    const site = frameRound() && !B.frameDone ? todo.find(function (w) { return w.id === 'site'; }) : null;
    if (site) todo = [site];
    // before the site is asked, what the other units hold is kept aside; where no frame is made now, nothing is guarded
    if (!site) { B.others = nameMap(); B.unitsAsked = true; }
    else if (!B.units.site.asked && !Object.keys(B.others).length) keepOthers();
    const agents = []; const repeated = [];
    const frameFile = path.join(outDir, FRAME_FILE);
    const inUse = wasBuilt() && hasDatabase() ? scanProject(P, A, B).scan : null;
    todo.forEach(function (w) {
      const st = B.units[w.id]; const name = unitFileName(w.id);
      const brief = path.join(dirs.briefs, name), report = path.join(dirs.reports, name), planF = path.join(dirs.plans, name);
      const planning = st.level >= 4 && st.level < 6 && !st.planned;
      if (st.asked) repeated.push(w.id);
      else {
        [dirs.briefs, dirs.reports, dirs.plans].forEach(function (d) { fs.mkdirSync(d, { recursive: true }); });
        fs.rmSync(report, { force: true }); if (planning) fs.rmSync(planF, { force: true });
        fs.writeFileSync(brief, briefText(w, st, planning ? null : planF, w === site ? frameOptions(w) : null, inUse) + '\n', 'utf8');
        st.asked = true;
      }
      const kind = planning ? 'planner-' + st.level : 'builder-' + Math.min(st.level, 3);
      agents.push({ kind: kind, agent: agentOf(kind), unit: w.id, planning: planning, model: st.level >= 6 ? 'opus' : '',
        lines: ['brief: ' + slash(brief), 'frame: ' + slash(frameFile), 'project: ' + slash(P.root), (planning ? 'plan: ' : 'report: ') + slash(planning ? planF : report)] });
    });
    rememberEffort(); save();
    const plans = agents.filter(function (a) { return a.planning; }).length;
    if (site) L.push('STEP: BUILD THE FRAME   (stage 4: the unit site alone' + (plans ? ', planned first' : '') + '; every other unit is built into what it makes)');
    else L.push('STEP: BUILD   (stage 4: ' + agents.length + (agents.length === 1 ? ' unit' : ' units') + (plans ? ', ' + plans + ' of them planned first' : '') + ')');
    forTheUser();
    if (repeated.length === agents.length) L.push('Nothing came back yet from: ' + repeated.join(', ') + '. If an agent did answer, save its answer, word for word, into the file of its last line, and run the command below. Otherwise start it again.');
    L.push('Start these agents, all at the same time: one message with one Agent call for each. Give each agent exactly its four lines and nothing else.', '');
    agents.forEach(function (a, i) { L.push((i + 1) + '. ' + a.agent + (a.model ? '   model: ' + a.model : '') + '        ' + a.unit); a.lines.forEach(function (x) { L.push(x); }); L.push(''); });
    if (agents.some(function (a) { return a.model; })) L.push('Where a line names a model, start that agent with this model.', '');
    agentNotes(agents.map(function (a) { return a.kind; })).forEach(function (x) { L.push(x); });
    L.push('Each agent answers with a short report. Do not act on the reports yourself: the tool reads them from the files. When all the agents have answered, run:', again);
    return true;
  };

  let v = null;
  for (let round = 0; round < 4; round++) {
    const reports = readReports();
    restoreOthers();
    applyDecisions(reports);
    // the frame is there when its builder wrote FRAME.md with commands that can be run
    if (B.units.site && B.units.site.built && !B.units.site.problem && frameRound() && !B.frameDone) {
      const bad = frameProblem(outDir);
      if (bad) failUnit('site', bad, 'failed');
      else takeFrame();
    }
    const stuck = work.filter(function (w) { return B.units[w.id].problem; });
    const over = work.filter(function (w) { const st = B.units[w.id]; return !st.built && !st.problem && st.level > 5 && !(st.level === 6 && st.last); });
    if (stuck.length || over.length) {
      save();
      // a unit that failed also at its one more try stops the build, and so does a unit that was reported three times
      const spent = over.filter(function (w) { return B.units[w.id].level > 6; }), thrice = stuck.filter(function (w) { return B.problems[w.id] >= 3; });
      const title = spent.length ? 'STOP: A UNIT FAILED AT EVERY EFFORT LEVEL'
        : (stuck.length ? 'STEP: A UNIT COULD NOT BE BUILT AS THE SOURCE DESCRIBES IT' : 'STEP: A UNIT FAILED AT EVERY EFFORT LEVEL');
      L.push(title + '. Nothing was recorded.', '');
      stuck.forEach(function (w) { L.push(w.id + ': ' + hang(B.units[w.id].problem, (w.id + ': ').length)); });   // the problem is the builder's text, and may quote the source: its lines hang under its first character
      over.forEach(function (w) {
        const st = B.units[w.id];
        L.push(w.id + (st.level > 6 ? ': it did not pass at effort 5, nor at one more try on Opus.' : ': it did not pass at effort 5 either.') + ((st.back || []).length ? ' The last failure:' : ''));
        (st.back || []).slice(0, 12).forEach(function (x) { L.push('    ' + x); });
      });
      if (spent.length || thrice.length) {
        L.push('', (thrice.length ? 'It was reported three times: do not decide again. ' : '') + 'Tell the user what does not fit, in terms of the Kavana source and never of the code, and what the user could write instead. After the source was changed, run:', again, 'To try again without changing the source, run:', cmd('next --retry'));
      } else if (stuck.length) {
        // decision 29: a builder never changes code that its work order does not name, and says so. The main agent decides.
        L.push('', 'Decide what the unit shall do, the way the user most likely means it, and go on. Ask the user first only where it needs a package or a changed setting, or changes who may see or change something.',
          'Write each decision, in one short sentence, with:', cmd('decide <address> "<what changes there, in one short sentence>"'),
          'Where a builder says that code of another clause has to change, the address is that clause, and the clause joins the work order. A clause with a description gets the sentence as an agent line, in the source. For one without (a signature, a composition, the layout, the routes, the theme, a ready-made webpart, a contract) it is recorded for this build only. The end of the build names each.',
          'Then run:', cmd('next --retry'), 'Tell the user at the end what you decided.');
      } else L.push('', 'One more try, by kavana-builder-3 on Opus, with this list. Run:', cmd('next --retry'));
      return print();
    }
    if (buildStep()) return print();

    // ---- stage 5, the part of the tool
    v = verifyProject(P, A, plan, B, true);
    let changed = false;
    // what a removed unit or a removed clause owned
    Object.keys(v.scan).forEach(function (f) {
      const id = v.scan[f].unit, t = v.scan[f].tags; if (!id) return;
      const gone = removed.some(function (it) { return it.id === id; });
      const u = A.units.find(function (x) { return x.id === id; });
      const was = P.built && P.built.units[id] ? P.built.units[id].clauses : nameMap();
      const emptied = !!u && !!t && t.regions.length > 0 && t.regions.every(function (r) { return was[r.key] && !u.clauses.some(function (c) { return c.key === r.key; }); });
      if (gone || emptied) { fs.rmSync(path.join(outDir, f), { force: true }); changed = true; if (B.deleted.indexOf(f) < 0) B.deleted.push(f); }
    });
    // the files of rules of a project of 0.2 stay as the source gives them
    if (writeRules()) changed = true;
    if (changed) v = verifyProject(P, A, plan, B, true);
    const held = nameMap();   // { unit: [{ f, of, gone }] }: the files that a unit wrote into and that are not its own, which went back
    if (restoreFrame(v, held)) v = verifyProject(P, A, plan, B, true);
    // what a builder changed without being asked goes back, and the build is checked again
    const put = putBack(v, held);
    if (put.wrote) v = verifyProject(P, A, plan, B, true);
    // the main session runs the commands of FRAME.md: one that the tool refuses sends the site back to its builder
    const broken = B.stack !== codeKey(v.res.code) && frameThere() && frameProblem(outDir);
    if (broken) failUnit('site', broken, 'failed');
    const back = {};
    if (!broken) v.res.problems.forEach(function (p) {
      let owner = p.unit;
      if (!owner && p.file) {   // a file with no unit: the report of its builder may name it
        const w = work.find(function (x) { return (B.units[x.id].files || []).some(function (f) { const a = slash(f).replace(/^\.\//, ''), b = p.file; return a === b || a.slice(-b.length - 1) === '/' + b || b.slice(-a.length - 1) === '/' + a; }); });
        owner = w ? w.id : '';
      }
      if (!owner) (back.site = back.site || []).push(p);   // what no unit has is the site's
      else if (inWork(owner)) (back[owner] = back[owner] || []).push(p);
      else { const note = 'in ' + owner + ', which this build did not build: ' + (VERIFY_SAYS[p.kind] || p.kind) + ': ' + p.text; if (B.notes.indexOf(note) < 0) B.notes.push(note); }
    });
    // Code is never taken out of a file without a word: its writer is told, once for each file. A unit with nothing else to
    // hear is built again for it alone, but never at its last try, which is not spent on this
    Object.keys(held).forEach(function (id) {
      const st = B.units[id]; if (!st) return;
      const had = st.held || [], fresh = held[id].filter(function (h) { return had.indexOf(h.f) < 0; });
      if (put.sent.indexOf(id) >= 0) st.back = heldLines(held[id]).concat(st.back).slice(0, 60);
      else if (!back[id] && fresh.length && st.level < 6) back[id] = [];
      else if (!back[id]) { held[id].forEach(function (h) { unplaced(h.f, id); }); return; }
      st.held = had.concat(fresh.map(function (h) { return h.f; }));
    });
    if (!broken && !Object.keys(back).length && !put.sent.length) break;
    Object.keys(back).forEach(function (id) {
      if (put.sent.indexOf(id) >= 0) return;
      // without this, a builder whose files went back hears only that code is missing, and may write it there again
      const why = held[id] ? heldLines(held[id]) : [];
      const found = back[id].length ? ['The tool compared the code with the source:'].concat(back[id].map(function (p) { return '- ' + (VERIFY_SAYS[p.kind] || p.kind) + ': ' + p.text; })) : [];
      failUnit(id, why.concat(found), id === 'site' && back[id].some(function (p) { return !p.unit; }) ? 'failed' : undefined);
    });
  }

  // ---- the build of the technology: it proves that the units fit each other. Its commands are those of FRAME.md
  const key = codeKey(v.res.code);
  const commands = frameOf(outDir);
  if (B.stack !== key && commands && (commands.install || commands.build || commands.check)) {
    const before = {}; Object.keys(v.scan).forEach(function (f) { before[f] = v.scan[f].hash; });
    // the packages are looked over for known problems: by the command of FRAME.md, or once in a build by the session itself
    const audit = !!commands.audit || (commands.packages.length > 0 && !B.looked);
    B.waits = { what: 'stack', code: key, before: before, audit: audit }; save();
    const run = ['install', 'build', 'check'].filter(function (k) { return !!commands[k]; }).map(function (k) { return commands[k]; });
    const one = run.length === 1;
    L.push('STEP: THE BUILD OF THE TECHNOLOGY   (it proves that the units fit each other)');
    L.push('These commands were written by the builder of this project, not by Kavana: they stand in ' + P.outName + '/' + FRAME_FILE + ' under ## Commands. Each may only install, build or check this project. If one does anything else, do not run it: write that into the file below, and use --failed.', '');
    L.push('Run from the project folder, ' + slash(P.root) + (one ? ', this command:' : ', these ' + run.length + ' commands, one after the other:'), '');
    run.forEach(function (x) { L.push('    ' + x); });
    L.push('');
    if (commands.packages.length) {
      L.push('The packages of this project, as its builder wrote them. Before installing, when one is not a well-known package, ask the user:');
      commands.packages.slice(0, 60).forEach(function (x) { L.push('    ' + x.trim()); });
      if (commands.packages.length > 60) L.push('    and ' + (commands.packages.length - 60) + ' more lines, in ' + FRAME_FILE);
      L.push('');
    }
    // a pipe hides the exit code of a command, and a cut output loses the names of the files that failed
    L.push('Run each exactly as it is printed, with nothing added to it: no pipe, no `tail`, no redirection. If a command fails, all of what it printed is needed. Where a program goes by another name on this computer, use that name.', '');
    if (audit) {
      L.push('Then check the packages for known security problems. This never stops the build:');
      if (commands.audit) L.push('', '    ' + commands.audit, '');
      else L.push('FRAME.md names no command for it. Where the package tool of this technology has one, use that; else look the packages up, by name and version alone, in a public list such as osv.dev.');
      L.push('It counts when a problem is called critical, or, where no level is given, when a version without it exists. Then run this in place of --ok:', cmd('next --critical "<package and version: the problem; the first version without it>"'),
        'Other problems, or an exit code, are no failure here. If it cannot be checked, use the --not-run line.', '');
    }
    L.push('If ' + (one ? 'it passes' : 'all of them pass') + ', run:', cmd('next --ok'), '');
    L.push('If ' + (one ? 'it' : 'one of them') + ' fails, save everything it printed into the file below (with the Write tool), and run the command after it. Do not try to fix the code yourself.', slash(failedFile), cmd('next --failed'), '');
    L.push('If a program that a command needs is not on this computer, do not install it. Run this, with what could not run and why:', cmd('next --not-run "<what could not run, and why>"'));
    return print();
  }

  // ---- stage 5, the part of an agent: does the code do what the descriptions say, does it keep the protections, and does a
  // file that no description claims do something that it should not
  const touchedBy = nameMap();
  (v.res.touched || []).forEach(function (t) { const i = t.at.indexOf('/'); const id = i < 0 ? t.at : t.at.slice(0, i); if (id) (touchedBy[id] = touchedBy[id] || []).push(i < 0 ? '*' : t.at.slice(i + 1)); });
  const none = noneOf(A, P, B);
  const wanted = [];
  A.units.forEach(function (u) {
    const w = work.find(function (x) { return x.id === u.id; });
    const places = checkPlaces(A, u, w && w.change !== 'recheck' ? w : null, null, none);
    const tb = touchedBy[u.id];   // code that was touched without being named is checked again, where it has a description
    if (tb) u.clauses.forEach(function (c) { if (hasDescription(A, u, c) && (tb.indexOf('*') >= 0 || tb.indexOf(c.key) >= 0) && places.indexOf(c) < 0) places.push(c); });
    if (places.length && B.checked[u.id] !== unitCodeKey(v.res.code, u.id)) wanted.push({ unit: u, places: places });
  });
  const cands = candidates(v);
  if (wanted.length || cands.length || (frameRound() && B.checked.site !== unitCodeKey(v.res.code, 'site'))) {
    if (checkStep(wanted, cands, v, false)) return print();
  }

  // ---- stage 6: record
  const g2 = reviewGate(A, P.review);
  if (!g2.ok) { save(); L.push('STOP: THE SOURCE NO LONGER PASSES ' + (g2.errors ? 'STAGE 1' : 'STAGE 2') + ' (' + (g2.errors ? g2.errors + ' error(s)' : g2.text) + '). Nothing was recorded.', 'Run:', again); return print(); }
  const levels = {}; work.forEach(function (w) { levels[w.id] = Math.min(B.units[w.id].level, 5); });
  // What a database that is in use has to hear of this build, asked before the record says that the site is built. The
  // site counts only when its technology or its sign-in changed: a theme or a page does not change what a database holds,
  // and who signs in is often kept in it.
  const used = wasBuilt() && (hasDatabase() || removed.some(function (it) { return /^(database|table):/.test(it.id); }));
  const goneData = used ? removed.filter(function (it) { return DATA_KINDS.indexOf(it.id.split(':')[0]) >= 0; }) : [];
  const changedData = goneData.length > 0 || (used && work.some(function (w) { return w.change !== 'recheck' && (w.id === 'site' ? w.clauses.some(function (c) { return c.key === 'stack' || isSignInKey(c.key); }) : DATA_KINDS.indexOf(w.unit.kind) >= 0); }));
  if (recordBuild(P, A, v, levels, opts, B).replaced && B.notes.indexOf(REPLACED) < 0) B.notes.push(REPLACED);
  const WORD = { 'new': 'ADD', changed: 'CHANGE', rebuild: 'BUILD AGAIN', recheck: 'RE-CHECK' };
  const S = [];
  S.push('DONE: the build is recorded' + (B.open.length ? ', and the check still disagrees: see "Where the check still disagrees"' : '') + '.   (source ' + projectFingerprint(A) + ', ' + A.units.length + ' units)', '');
  // what no builder touches and the checker did not pass, and what did not run: the user hears it first
  unpassed(v).forEach(function (x) { S.push(x); });
  if (unpassed(v).length) S.push('');
  if (B.critical.length) { S.push('Packages with a known critical security problem   (' + (B.criticalUnchecked ? 'found in this build, and not checked again since: it is not known whether they were raised' : 'the build could not raise them, and went on') + ')'); B.critical.forEach(function (x) { S.push('  ' + hang(x, 2)); }); S.push(''); }
  // packages that no answer says were checked: with no command to install, build or check, the step that asks never comes
  const unseen = !B.audited && commands ? commands.packages.filter(function (x) { return !NO_PACKAGE.test(x) || A_VERSION.test(x); }) : [];
  const missed = B.audited === false ? 'may not have been checked' : 'were not checked';   // false: asked, and --not-run
  if (unseen.length) {
    const why = B.audited === false ? 'the step that asks about them was answered with --not-run'
      : commands.install || commands.build || commands.check ? 'no step of this build asked for it'
        : 'FRAME.md names no command to install, build or check this project, so the step that checks them never came';
    S.push('Packages that ' + missed + ' for known security problems   (' + why + ')');
    unseen.slice(0, 20).forEach(function (x) { S.push('  ' + hang(x.trim(), 2)); });
    if (unseen.length > 20) S.push('  and ' + (unseen.length - 20) + ' more lines, in ' + P.outName + '/' + FRAME_FILE + ' under Packages');
    S.push('');
  }
  if (B.notRun.length) { S.push('Not run on this computer   (the build went on without it)'); B.notRun.forEach(function (x) { S.push('  ' + hang(x, 2)); }); S.push(''); }
  if (B.unplaced.length) {
    S.push('Code that is not in the site   (a builder wrote it into a file that is not its own. The tool put that file back, and keeps what was written in .kavana/put-back/ until the next build)');
    B.unplaced.forEach(function (x) {
      const told = !!x.unit && !!B.units[x.unit] && (B.units[x.unit].held || []).indexOf(x.f) >= 0;
      S.push('  ' + P.outName + '/' + x.f + '   ' + (!x.unit ? 'nobody said that it is theirs' : 'by the builder of ' + x.unit + (told ? ', which was told and wrote it there again' : ', at its last try, so it was not sent back')));
    });
    S.push('');
  }
  S.push('What was built');
  work.forEach(function (w) {
    const st = B.units[w.id]; const lv = Math.min(st.level, 5);
    S.push('  ' + ((w.frame ? 'FRAME' : WORD[w.change]) + '            ').slice(0, 13) + w.id + '    ' + (st.level >= 6 ? 'kavana-builder-3 on Opus, after every effort level' : lv >= 4 ? 'kavana-planner-' + lv + ', then kavana-builder-3' : 'kavana-builder-' + lv)
      + (w.frame ? '    ' + FRAME_FILE + ' written from the code' : w.change === 'changed' ? '    ' + w.clauses.map(function (c) { return c.op + ' ' + c.key; }).join(', ') : ''));
  });
  removed.forEach(function (it) {
    S.push('  REMOVE       ' + it.id);
    if (goneData.indexOf(it) >= 0) S.push('      Its files are gone. What they made in a database that is in use is still there, and can still be reached, until somebody takes it out there.');
  });
  if (B.open.length) {
    S.push('', 'Where the check still disagrees   (recorded with these open: also at the last try, the checker found that the code does not do what these descriptions say)');
    B.open.forEach(function (x) { S.push('  ' + x.unit); x.lines.forEach(function (l) { S.push('      ' + hang(l, 6)); }); });
  }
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
  // decision 29, for a clause that has no description: the decision that opened it for this build
  if (Object.keys(B.allowed).length) { S.push('', 'Code that changed by a decision for this build, although its source did not change   (recorded for this build only)'); Object.keys(B.allowed).sort().forEach(function (ad) { const lead = '  ' + ad + ': '; S.push(lead + hang(B.allowed[ad], lead.length)); }); }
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
  if (fs.existsSync(path.join(P.root, MISSING_FILE))) S.push('', missingSaid());
  // decision 29: what the tool put back, what it could not put back, and what a hand changed before this build
  const byCommands = function (t) { return !!t.file && t.file.split(', ').every(function (f) { return !!v.scan[f] && B.byCommands[f] === v.scan[f].hash; }); };
  const lostT = (v.res.touched || []).filter(function (t) { return changedSinceStart(B, t, v); }), handT = (v.res.touched || []).filter(function (t) { return !changedSinceStart(B, t, v) && !byCommands(t); });
  if (B.restored.length) { S.push('', 'Code that a builder changed although the work order does not name it   (the tool put it back exactly as it was, and checked the build again)'); B.restored.forEach(function (y) { S.push('  ' + y); }); }
  if (lostT.length) { S.push('', 'Code that was changed during this build although the work order does not name it, and that the tool could not put back   (its copy from the start of the build is gone; where it has a description, the checker read it again)'); lostT.forEach(function (t) { S.push('  ' + t.text); }); }
  if (handT.length) { S.push('', 'Code that was changed by hand since the last build   (the tool did not put it back; where it has a description, the checker read it again)'); handT.forEach(function (t) { S.push('  ' + t.text); }); }
  const made = Object.keys(B.byCommands).sort().filter(function (f) { return !!v.scan[f] && B.byCommands[f] === v.scan[f].hash; });
  if (made.length) { S.push('', 'Files that the commands of the technology changed'); made.forEach(function (f) { S.push('  ' + f); }); }
  if (B.notes.length) { S.push('', 'Notes'); B.notes.forEach(function (n) { S.push('  ' + n); }); }
  S.forEach(function (x) { L.push(x); });
  const toCheck = openSignIn();
  openQuestions();
  // how the site or the app is shown, as FRAME.md says it: a project that says app, webapp, mobile-app or desktop-app is an app
  const form = A.website ? A.website.node.form : 'website', noun = form === 'website' ? 'site' : 'app';
  const shown = frameOf(outDir) || {};
  L.push('', 'Nobody has looked at the ' + noun + (form === 'website' || form === 'webapp' ? ' in a browser.' : ' yet.'));
  // with sign-in: who may open each page. FRAME.md is the text of an agent, so only names of settings are taken from it.
  const signIn = !A.existing && A.auths.length > 0, pages = signIn ? pageGroups(A) : [];
  const roles = signIn && A.auths.some(function (x) { return !!x.deco.role; });
  if (pages.length) { L.push('Who may open each page, as the source says:'); pages.forEach(function (g) { L.push('  ' + hang(g, 2)); }); }
  const settings = (shown.settings || []).filter(function (n) { return /^[A-Z][A-Z0-9_]{1,63}$/.test(n); });
  if (shown.hasSettings) L.push('The tool did not check that the ' + noun + ' works with the real services behind its settings' + (settings.length ? ': ' + settings.join(', ') : '') + '. What each one is, and what has to be done before the ' + noun + ' is used, is in ' + P.outName + '/' + FRAME_FILE + ' under Settings.');
  if (changedData) L.push('This build changed what the database holds, checks or runs. A database that is already in use does not have this change yet. ' + P.outName + '/' + FRAME_FILE + ' may say how it gets there; where it does not, ask your agent before the ' + noun + ' is used with that database.');
  if (roles) L.push('To give a person a role: see ' + P.outName + '/' + FRAME_FILE + ', Sign-in.');
  if (shown.show) L.push('The command that shows the ' + noun + ':   ' + shown.show + '   (run from the project folder)');
  if (shown.open) L.push((shown.show ? 'Then open ' : 'To see the ' + noun + ', open ') + shown.open);
  if (!shown.show && !shown.open) L.push(P.outName + '/' + FRAME_FILE + ' says how the ' + noun + ' is shown.');
  L.push('', 'This is the last step. Pass on to the user everything that this step lists, in plain words and in terms of the Kavana source: units and descriptions, and not the generated code. That is: ' + (toCheck ? 'first what stands under "Check who may use these"; ' : '') + 'the files that no description claims and that the checker did not pass;' + (B.critical.length ? ' the packages with a known critical security problem;' : '') + (unseen.length ? ' the packages that ' + missed + ' for security problems;' : '') + ' what did not run on this computer;' + (B.unplaced.length ? ' the code that is not in the site, with who wrote it;' : '') + ' what the tool did not check; what was built or changed;' + (changedData ? ' what it says of a database that is in use;' : '') + ' every decision that is now in the source; the decisions that were not written, each with its reason; every line that the review or a builder corrected or deleted, with its earlier wording; code that changed by a decision for this build; code that the tool put back, code that was changed by hand and files that the commands changed; every file that the tool deleted, by its name; every clause that left the source, by its address;' + (pages.length ? ' who may open each page;' : '') + (roles ? ' how a person gets a role;' : '') + (B.open.length ? ' the places where the check still disagrees;' : '') + ' the notes; the open questions; and the one command that shows the ' + noun + '. A list that this step does not print has nothing in it. Do not start a server unless the user asks.');
  fs.writeFileSync(path.join(P.stateDir, 'last-build.md'), L.join('\n') + '\n', 'utf8');
  // what the review corrected is now reported: the next build does not list it again
  if (fixed.length) { P.review.fixed = []; P.writeState('review.json', P.review); }
  fs.rmSync(path.join(P.stateDir, 'build.json'), { force: true });
  fs.rmSync(dirs.frame, { recursive: true, force: true });
  fs.rmSync(dirs.others, { recursive: true, force: true });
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
// What the pages hold of what was built: the units of the mapping, and for a site that Kavana builds also its technology, so
// that another one is told of as a new build of the whole site. null where nothing was built.
function pageBuilt(P, built) {
  return built ? (P.existing ? { units: built.units } : { units: built.units, tech: built.tech }) : null;
}
// The two pages of the IDE of the project as it is now: { files, serve: the line that serves them, write: writes them }.
// Everything that can fail fails here, before anything is written. map: the mapping that is about to be written, else P.map.
function idePages(P, map) {
  const A = P.A, g = reviewGate(A, P.review);
  if (g.errors) fail('stage 1 has ' + g.errors + ' error(s). Fix the source first.');
  if (Object.keys(A.libs).length) fail('kavana ide does not show libraries yet.');
  const from = path.join(path.dirname(TOOL_FILE), 'ide.html');
  if (!fs.existsSync(from)) fail('the page of the IDE is not next to the tool: ' + slash(from) + '. Nothing was written.');
  const page = fs.readFileSync(from, 'utf8');
  const empty = IDE_ELEMENT + 'null</script>';
  if (page.indexOf(empty) < 0) fail('the page of the IDE next to the tool takes no project, it is of another version: ' + slash(from) + '. Nothing was written.');
  const lf = function (texts) { const got = {}; Object.keys(texts).forEach(function (n) { got[n] = texts[n].replace(/\r\n/g, '\n'); }); return got; };
  // what the mapping says was built: by it the page says what is planned. The page before the review takes none
  const built = builtOf(P, map || P.map, P.texts);
  const after = { title: A.website && A.website.node.name ? A.website.node.name : P.area ? P.area.name : path.basename(P.root), blurb: IDE_BLURB, view: 'after', existing: P.existing,
    files: lf(P.he.files), side: lf(P.side), review: P.review, replies: (P.review && P.review.replies) || {}, notes: P.notes, built: pageBuilt(P, built) };
  const before = Object.assign({}, after, { view: 'before', files: lf(beforeReview(A)), side: {}, review: null, replies: {}, notes: {}, built: null });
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
  // an area whose mapping, or update, is not finished: its pages show it as it stands
  if (P.area && (!P.map || (readQuiet(P.statePath('reverse.json')) || {}).done === false))
    out('This area is not finished: the pages show its Kavana files as they are now, and not all of it is checked against the code yet.');
  ide.files.forEach(function (f) { out(slash(f)); });
  out(ide.serve);
}

// The commands, as data. The help prints them, and `kavana help --json` hands them to whoever lists them:
// the docs page about the tool is made from that answer, so it cannot name a command that the tool does not have.
const COMMAND_HELP = [
  ['init [--existing]', 'a new project: its settings (kavana.json), the folder of the Kavana files, the .gitignore, and .claude/settings.json (it turns CLAUDE_CODE_EFFORT_LEVEL off for the project). --existing: for code that is there already, which Kavana describes'],
  ['look', 'what this folder is, and for existing code how large it is and how it can be mapped. It writes nothing'],
  ['only <path>… | --all', 'existing code: map these folders and files first; --all: all of it'],
  ['next [--ok | --failed | --not-run "<what, and why>" | --retry | --go-on]', 'the whole build, one step at a time: does what needs no agent, and prints the one step that does. --critical "<package and version: the problem; the first version without it>": the answer to the build of the technology when a package of the project has a known critical security problem. --code or --source: existing code, the side that is right, when a STOP asks for it. --go-on: existing code, a session was cut off while agents worked, so the agents that never answered are not counted. --build none: existing code, follow the code and build nothing of what is planned. --build UNIT,UNIT: existing code, build only these planned parts and what they need. In a code base split into areas, --build goes with --area, and a plain next does not build what is planned'],
  ['agents', 'who does the work of each kind of agent: an agent of the plugin, a Claude agent with its own model and effort, or a command line'],
  ['agents approve', 'approve the command lines of this project on this computer. Run it only after the user said yes to exactly those lines'],
  ['commands', 'the checks of a project of existing code, "commands" in kavana.json, and whether this computer approved them'],
  ['commands approve <code>', 'approve exactly the list that was shown, for this folder on this computer. Run it only after the user said yes to it'],
  ['missing ["<what>" "<instead>"]', 'what Kavana had no way for in this project, and what was done instead: a line each in .kavana/missing.md, masked and never twice. Without words it prints the file. Nothing sends it'],
  null,
  ['check [--json] [--all]', 'stage 1: parse and check every .kav file'],
  ['review request [--all]', 'stage 2: print the review request for the agent. After the first review it is about what changed; --all asks for all of it'],
  ['review apply <answer.json | ->', 'stage 2: write the agent\'s lines into the source, save the review. --all: the answer is about the whole project'],
  ['review status', 'stage 2: what still stands between the source and a build'],
  ['review reply <id> "<answer>"', 'stage 2: save the human\'s answer to a finding'],
  ['brief [unit] [--write]', 'stage 3: the brief of one unit, or of all of them'],
  ['plan [--json]', 'stage 3: what the source asks for and the mapping says was not built yet, as a work order. Existing code: what is planned in the Kavana files and not in the code yet, and what is in it'],
  ['decide <address> "<text>"', 'stage 4: write a builder\'s decision into an agent line of its own, in a description'],
  ['decide <address> --set "<line>"…', 'the agent lines of that description, given anew: one to three lines'],
  ['places <answer.json>…', 'existing code: turn the ranges that the mappers answered into places in the code, keep them in .kavana/places.json, and check them'],
  ['verify [--json | --sheets]', 'stage 5: every clause has code, every mark names a clause, no file is left unclaimed, and a change stayed inside the clauses of its work order. --sheets: existing code whose mapping passes, write the check sheets of every place'],
  ['record [--force | --accept-touched]', 'stage 6: write the mapping next to the code, and the local record of this machine. --accept-touched: see verify'],
  ['map [--json]', 'what talks to what, and the loose ends'],
  ['entry', 'everything that can come in from outside'],
  ['explain <file>:<line> [--question]', 'what the tool knows about a place; --question prints the question for the agent'],
  ['note <address> "<text>"', 'save an explanation, dated today, tied to the place as it is written now'],
  ['notes', 'all notes, and whether each is still up to date'],
  ['units', 'all units, their effort level and their clauses'],
  ['ide', 'two pages of the IDE in .kavana/ide/ (of an area: .kavana/areas/<name>/ide/), the project before and after its review, and the line that serves them'],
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
  'A large code base is mapped in areas (kavana/areas.json). There every command but next, look, only, missing, init, help and version takes --area <name>.',
  'When CLAUDE_CODE_EFFORT_LEVEL is set, it replaces the effort level of every agent: kavana next says so in every step that starts agents, and kavana init turns it off for the project (.claude/settings.json).'
]).join('\n');

// ---------------------------------------------------------------- the options of the commands
// An option is --name, and a text that only starts with two dashes ("--no, it changes every day") is a text. Seven
// options take the next argument as their value. Each command knows the options that are listed for it here and
// the ones that every command knows. Any other option is refused before anything is done: it was most likely
// mistyped, and a command that ignored it would do what the user did not ask for. For review the key holds the
// subcommand, which is the first plain argument after it. The key of agents does the same for agents approve.
const OPTION = /^--[a-z][a-z0-9-]*(=.*)?$/i;
const OPTIONS_WITH_VALUE = ['--dir', '--date', '--by', '--not-run', '--critical', '--area', '--build'];
const OPTIONS_OF_EVERY_COMMAND = ['dir', 'date', 'help', 'version'];
const OPTIONS_OF = {
  init: ['existing'], look: [], only: ['all'], next: ['ok', 'failed', 'not-run', 'critical', 'retry', 'code', 'source', 'go-on', 'build'], agents: [], 'agents approve': [], commands: [], 'commands approve': [], check: ['json', 'all'], 'review request': ['all'], 'review apply': ['all'], 'review status': [], 'review reply': [],
  brief: ['write'], plan: ['json'], decide: ['set'], places: [], verify: ['json', 'sheets'], record: ['force', 'accept-touched'], map: ['json'], entry: [],
  explain: ['question'], note: ['by'], notes: [], units: [], help: ['json'], version: [],
  missing: [],
  hebrew: []   // hebrew
};
OPTIONS_OF.ide = [];   // kavana ide takes no option
// every other command on a project also takes --area <name>, for one area of a large code base
Object.keys(OPTIONS_OF).forEach(function (k) { if (['init', 'look', 'only', 'missing', 'help', 'version'].indexOf(k) < 0) OPTIONS_OF[k] = OPTIONS_OF[k].concat('area'); });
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
  if (flags.indexOf('--area') >= 0 && (!opts.area || OPTION.test(opts.area))) fail('--area needs the name of an area. Nothing was done.');
  // without a value it would be read as not given, and the step would be printed again as if nothing was said
  if (flags.indexOf('--critical') >= 0 && (!opts.critical || OPTION.test(opts.critical))) fail('--critical needs the package and its version, the problem and the first version without it. Nothing was done.');
  if (flags.indexOf('--build') >= 0 && (!opts.build || OPTION.test(opts.build))) fail('--build needs none, or the parts to build as kavana plan names them, with commas between them. Nothing was done.');
  if (cmd === 'help' && opts.json) return out(JSON.stringify(COMMAND_HELP.filter(Boolean).map(function (c) { return { usage: c[0], does: c[1] }; }), null, 2));
  if (!cmd || cmd === 'help' || opts.help) return out(HELP);
  if (cmd === 'version' || opts.version) return out(VERSION);
  if (cmd === 'init') return initProject(path.resolve(opts.dir || '.'), !!opts.existing);
  if (!Object.prototype.hasOwnProperty.call(COMMANDS, cmd)) fail('unknown command: ' + cmd + '\n\n' + HELP);
  if (cmd === 'look' || cmd === 'only' || cmd === 'missing') return COMMANDS[cmd]({ root: path.resolve(opts.dir || '.') }, args, opts);
  runCommand(path.resolve(opts.dir || '.'), cmd, args, opts);
}
try { main(process.argv.slice(2)); }
catch (e) {
  // a file or a folder that the system did not let the tool read or write: one line, and no trace
  if (e && typeof e.code === 'string' && /^E[A-Z]+$/.test(e.code) && typeof e.syscall === 'string') fail((e.path ? slash(e.path) + ': ' : '') + systemSays(e) + '. Nothing more was done.');
  throw e;
}
