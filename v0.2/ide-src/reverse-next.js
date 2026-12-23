/* =====================================================================
   Kavana for existing code: kavana next, steps 1 to 7 (the inventory, the outline of the outliner, the maps of the mappers,
   the check of the tool, the review, the check against the code, and the record with the two pages), and kavana verify
   --sheets. As in a build, each call does what needs no agent and prints the one step that does. What the tool knows between
   calls is in .kavana/reverse.json, and its working files are in .kavana/reverse/. A step is finished when its answer file is
   there, and an answer that was read is kept as <name>.last<ext>. No file of the code is written.
   After the run, a call brings the two sides together (the update run, 10.10). Code that changed: one mapper, then the
   review and the check of what changed. A changed source: the review, one builder that changes the code, the fence
   around what it changed (R17), the checks of the project, and then the mapper and the check for what is left.
   What the tool cannot see in the lines of the code is not built, or is asked of the user (R53, R54).
   It uses reverse.js and cli.js. build-cli.mjs puts it between the two.
   ===================================================================== */

// One run maps at most this many lines of code. A slice is asked to hold 1,500 and refused above 2,000, style sheets not counted.
const RUN_LINES = 15000, SLICE_LINES = 2000;
const SLICE_NAME = /^[a-z0-9-]{1,40}$/;
const STYLE_SHEET = /\.(css|scss|sass|less)$/i;
// After this many answers of an agent that cannot be used, the run stops. kavana next --retry gives as many again.
const TRIES = 3;
// the agents that a step starts, as the state names them: each step of an agent, and the slice where it has one
const AGENT_KEY = /^(outline|review|build|(map|check)\/[a-z0-9-]{1,40})$/;

// ---------------------------------------------------------------- the files of a run, and the code
function reverseDir(P) { return path.join(P.stateDir, 'reverse'); }
function outlinePath(P, ending) { return path.join(reverseDir(P), 'outline' + ending); }
function mapPath(P, slice, ending) { return path.join(reverseDir(P), 'map', slice + ending); }
function pluginPage(name) { return slash(path.join(path.dirname(TOOL_FILE), '..', 'skills', 'kavana', 'reference', name)); }
function linesOfCode(text) { return splitLines(text).filter(function (x) { return x.trim(); }).length; }
// R23: the files that hold code. A file with no line that is not blank stands in no inventory and needs no slice.
function filesWithCode(texts) { return Object.keys(texts).filter(function (f) { return linesOfCode(texts[f]) > 0; }).sort(); }
// R27: two fingerprints. The state of a run, which stays on this machine, keeps those of the text as it is, so that the
// guard sees an edit of a secret too. The mapping keeps those of the masked text, and a secret that changes is no change to it.
function codeFingerprints(texts) {
  const res = nameMap();
  Object.keys(texts).forEach(function (f) { res[f] = hash32(texts[f].replace(/\r\n/g, '\n')); });
  return res;
}
function mappedFingerprints(texts) {
  const res = nameMap();
  Object.keys(texts).forEach(function (f) { res[f] = hash32(maskText(f, texts[f])); });
  return res;
}
// the files of the code that are not as they were, each with what became of it
function codeChanges(was, now) {
  return Object.keys(Object.assign(nameMap(), was, now)).sort().filter(function (f) { return was[f] !== now[f]; })
    .map(function (f) { return { file: f, what: was[f] === undefined ? 'new' : now[f] === undefined ? 'gone' : 'changed' }; });
}
// the spans of the entries of "code" of a slice, { file, from, to }. A whole file is all its lines; an entry that names no file of the code has none
function sliceSpans(texts, entries) {
  const spans = [];
  entries.forEach(function (e) {
    const r = parseRange(e);
    if (!r.error && Object.prototype.hasOwnProperty.call(texts, r.file)) spans.push({ file: r.file, from: r.from === undefined ? 1 : r.from, to: r.to === undefined ? splitLines(texts[r.file]).length : r.to });
  });
  return spans;
}

// ---------------------------------------------------------------- R50: what nobody but the tool and the one that works may change
// Folders of caches, whose files programs write as they run. .git is not looked at but for its hooks, nor the folders that
// are never walked (NOT_DESCRIBED).
const CACHE_FOLDERS = ['.venv', '.tox', '.nox', '.pytest_cache', '.mypy_cache', '.ruff_cache', '.cache', '.next', '.nuxt', '.gradle', '.parcel-cache', '.turbo'];
// a file over this many bytes is told by its size and time, as one that may hold secrets, which is not opened
const HASHED_BYTES = 8e6;
// files that a running program writes: a change of one is told, and does not stop a run
const RUNTIME_FILE = /(?:^|\/)(?:\.coverage|\.DS_Store|Thumbs\.db)$|\.log$|(?:-journal|-wal|-shm)$|\.sw[op]$|~$|^\.idea\/workspace\.xml$/i;
// what the tool writes during a run, and the report of the builder: not watched
function notWatched(rel) {
  return rel === '.kavana/reverse.json' || rel === '.kavana/places.json' || rel === '.kavana/local.json' || rel === '.kavana/failed.txt'
    || rel.indexOf('.kavana/ide/') === 0 || rel.indexOf('.kavana/reverse/check/') === 0 || /^\.kavana\/reverse\/build(?:\.last)?\.(?:txt|md)$/.test(rel);
}
// { path from the folder of the project: its mark }. under: only what stands there, as '.kavana', or all
function projectMarks(P, under) {
  const root = path.resolve(P.root), res = nameMap();
  const add = function (full, rel) {
    if (notWatched(rel)) return;
    try {
      const st = fs.lstatSync(full);
      res[rel] = st.isSymbolicLink() ? 'link ' + fs.readlinkSync(full) : !st.isFile() ? 'other'
        : fileKind(rel) === 'secret' || st.size > HASHED_BYTES ? 'size ' + st.size + ' ' + Math.round(st.mtimeMs)
          : 'text ' + st.size + ' ' + hash32(fs.readFileSync(full, 'latin1'));
    } catch (e) { if (e.code !== 'ENOENT') res[rel] = 'unreadable ' + e.code; }
  };
  const walk = function (dir, rel) {
    let entries;
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { if (e.code !== 'ENOENT') res[rel] = 'unreadable ' + e.code; return; }
    entries.forEach(function (e) {
      const full = path.join(dir, e.name), r = rel ? rel + '/' + e.name : e.name;
      if (!e.isDirectory()) add(full, r);
      // of .git, what can name a command that runs: the hooks and the config
      else if (e.name === '.git') { if (!rel) { walk(path.join(full, 'hooks'), '.git/hooks'); add(path.join(full, 'config'), '.git/config'); } }
      else if (NOT_DESCRIBED.indexOf(e.name) < 0 && CACHE_FOLDERS.indexOf(e.name) < 0) walk(full, r);
    });
  };
  if (!under) walk(root, '');
  else {
    const at = path.join(root, under);
    if (isFolder(at)) walk(at, under); else if (fs.existsSync(at)) add(at, under);
  }
  return res;
}
// What differs between two marks of the files, but those of skip: { foreign: [lines], noted: [lines] }, noted the files that
// a running program writes. bySize: a file that may hold secrets, or a large one, counts as the same when its size is.
function marksChanged(was, now, skip, bySize) {
  const res = { foreign: [], noted: [] };
  const sized = function (m) { return m.slice(0, m.lastIndexOf(' ')); };
  Object.keys(Object.assign(nameMap(), was, now)).sort().forEach(function (f) {
    if (was[f] === now[f] || (skip && skip[f])) return;
    if (bySize && was[f] !== undefined && now[f] !== undefined && was[f].indexOf('size ') === 0 && now[f].indexOf('size ') === 0 && sized(was[f]) === sized(now[f])) {
      res.noted.push(oneLine(f) + ' (compared by size)');
      return;
    }
    const line = oneLine(f) + (was[f] === undefined ? '   (new)' : now[f] === undefined ? '   (gone)' : '');
    (RUNTIME_FILE.test(f) ? res.noted : res.foreign).push(line);
  });
  return res;
}
// what a step that agents work on may not change: kavana.json and what stands in .kavana/
function watchMarks(P) { return Object.assign(projectMarks(P, 'kavana.json'), projectMarks(P, '.kavana')); }
// R50: what a command of the tool itself writes into .kavana while a step waits is no change of an agent
function watchOwnWrite(P, name) {
  if (name === 'reverse.json' || notWatched('.kavana/' + name)) return;
  const file = P.statePath('reverse.json');
  let v;
  try { v = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return; }
  if (!v || !v.watch || v.seal !== sealOf(v)) return;
  const rel = '.kavana/' + name, marks = projectMarks(P, rel);
  if (marks[rel] === undefined) delete v.watch[rel]; else v.watch[rel] = marks[rel];
  v.seal = sealOf(v);
  fs.writeFileSync(file, JSON.stringify(v, null, 2) + '\n', 'utf8');
}

// ---------------------------------------------------------------- the state
// what is wrong with .kavana/reverse.json, in words, or null. The names of the slices become names of files.
function reverseProblem(v) {
  const object = function (x) { return jsonKind(x) === 'an object'; };
  const count = function (n) { return Number.isInteger(n) && n >= 0; };
  const texts = function (a) { return Array.isArray(a) && a.every(function (x) { return typeof x === 'string'; }); };
  const step = function (s) { return object(s) && typeof s.done === 'boolean' && count(s.fails) && (s.back === undefined || texts(s.back)); };
  if (!object(v) || v.form !== FORM) return 'it is not the state of a run of this version';
  if (!object(v.code)) return '"code" is not the fingerprints of the files';
  if (!step(v.outline)) return '"outline" is not a step';
  if (!Array.isArray(v.slices) || !v.slices.every(function (s) { return object(s) && typeof s.name === 'string' && SLICE_NAME.test(s.name) && texts(s.kav) && texts(s.code); })) return '"slices" is not a list of slices';
  if (!object(v.maps) || !Object.keys(v.maps).every(function (k) { return step(v.maps[k]); })) return '"maps" does not say how far each slice is';
  if (!object(v.checked) || !Array.isArray(v.open) || !count(v.reviewFails) || typeof v.done !== 'boolean') return 'a part of it is missing';
  if (v.check !== undefined && !(object(v.check) && count(v.check.rounds) && object(v.check.slices) && Object.keys(v.check.slices).every(function (k) { return object(v.check.slices[k]); }))) return '"check" does not say how far the check is';
  if (v.waiting !== undefined && !(texts(v.waiting) && v.waiting.every(function (k) { return AGENT_KEY.test(k); }))) return '"waiting" is not a list of agents';
  if (v.misses !== undefined && !(object(v.misses) && Object.keys(v.misses).every(function (k) { return AGENT_KEY.test(k) && count(v.misses[k]); }))) return '"misses" does not count the agents';
  if (v.shown !== undefined && !object(v.shown)) return '"shown" is not the fingerprints of the mapping';
  const up = v.update;
  if (up !== undefined && !(object(up) && Array.isArray(up.code) && up.code.every(function (x) { return object(x) && typeof x.file === 'string'; })
    && object(up.before) && object(up.moved) && texts(up.gone) && ['units', 'reasons', 'reviewed'].every(function (k) { return up[k] === undefined || object(up[k]); })
    && ['again', 'wrong'].every(function (k) { return up[k] === undefined || texts(up[k]); }))) return '"update" is not an update run';
  if (up !== undefined && up.build !== undefined && !(Array.isArray(up.build) && up.build.every(function (x) { return object(x) && typeof x.unit === 'string' && ['+', '~', '-'].indexOf(x.what) >= 0; })
    && ['review', 'build', 'commands', 'map', 'tool'].indexOf(up.phase) >= 0 && ['at-start', 'baseline'].indexOf(up.base) >= 0 && Array.isArray(up.pending) && texts(up.clash) && texts(up.back)
    && (up.built === null || object(up.built)) && texts(up.touched) && texts(up.commands) && (up.files === undefined || texts(up.files)) && (up.guard === undefined || texts(up.guard)) && (up.kept === undefined || texts(up.kept)) && (up.startFiles === undefined || texts(up.startFiles)) && (up.other === undefined || texts(up.other)) && (up.copies === undefined || (Array.isArray(up.copies) && up.copies.every(function (c) { return object(c) && /^\d+$/.test(c.n) && texts(c.files) && texts(c.said); }))) && ['keptIn', 'keptFirst', 'keptLast'].every(function (k) { return up[k] === undefined || /^\d+$/.test(up[k]); })
    && ['confirm', 'confirmed'].every(function (k) { return up[k] === undefined || (Array.isArray(up[k]) && up[k].every(function (x) { return object(x) && typeof x.at === 'string' && typeof x.why === 'string'; })); })
    && (up.marks === undefined || object(up.marks)))) return '"update" is not a build';
  if (v.watch !== undefined && !object(v.watch)) return '"watch" is not the marks of the files';
  return null;
}
// R50: the seal of the state: the fingerprint of what it holds, so that nobody but the tool writes it unseen
function sealOf(v) {
  const copy = Object.assign({}, v);
  delete copy.seal;
  return hash32(JSON.stringify(copy));
}
function writeReverseState(P, S) {
  S.seal = sealOf(S);
  P.writeState('reverse.json', S);
}
function readReverseState(P) {
  const f = P.statePath('reverse.json');
  if (!fs.existsSync(f)) return null;
  let v, bad;
  try { v = JSON.parse(fs.readFileSync(f, 'utf8')); bad = reverseProblem(v); } catch (e) { if (!(e instanceof SyntaxError)) throw e; bad = 'it is not valid JSON'; }
  if (bad) fail('.kavana/reverse.json is not as the tool writes it: ' + bad + '. Delete it (and the mapping in the folder of the Kavana files, if there is one) to map the code anew: the Kavana files stay, and are completed. Nothing was done.');
  if (v.seal !== sealOf(v)) fail('.kavana/reverse.json is not as the tool wrote it: something else changed it. Tell the user, and look at kavana.json first, its commands above all: what changed this file may have changed that one. Then delete .kavana/reverse.json and run  kavana next : the run starts again from the mapping. Nothing was done.');
  ['code', 'maps', 'checked', 'misses'].forEach(function (k) { v[k] = nameMap(v[k]); });
  if (v.check) v.check.slices = nameMap(v.check.slices);
  if (v.shown) v.shown = nameMap(v.shown);
  if (v.watch) v.watch = nameMap(v.watch);
  if (v.update) {
    v.update.before = nameMap(v.update.before); v.update.moved = nameMap(v.update.moved); if (v.update.seen) v.update.seen = nameMap(v.update.seen);
    v.update.units = nameMap(v.update.units); v.update.reasons = nameMap(v.update.reasons);
    if (v.update.built) ['units', 'clauses', 'files'].forEach(function (k) { v.update.built[k] = nameMap(v.update.built[k]); });
    if (v.update.report) ['also', 'none'].forEach(function (k) { v.update.report[k] = nameMap(v.update.report[k]); });
    ['marks', 'nothing', 'idle'].forEach(function (k) { if (v.update[k]) v.update[k] = nameMap(v.update[k]); });
  }
  v.waiting = v.waiting || [];
  return v;
}
function newReverseState(scope) {
  return { form: FORM, code: codeFingerprints(scope.texts), outline: { fails: 0, done: false }, slices: [], maps: nameMap(), checked: nameMap(), open: [], reviewFails: 0, done: false, waiting: [], misses: nameMap() };
}
// an answer of an agent cannot be used: it is asked for again, with these lines
function sendBack(step, lines) { step.done = false; step.fails++; step.back = lines; }

// ---------------------------------------------------------------- step 1: the inventory
function inventoryText(P, scope) {
  const L = ['FILES'], unknown = [];
  filesWithCode(scope.texts).forEach(function (file) {
    const ways = waysInOut(file, scope.texts[file]), at = nameMap(), n = linesOfCode(scope.texts[file]);
    if (!ways.known && unknown.indexOf(extensionOf(file)) < 0) unknown.push(extensionOf(file));
    ways.found.forEach(function (w) { (at[w.kind] = at[w.kind] || []).push(w.line); });
    const kinds = Object.keys(at).map(function (k) { return k + ': ' + at[k].join(', '); }).join(' · ');
    L.push(oneLine(file) + '   ' + n + ' lines' + (kinds ? '   ' + kinds : ''));
  });
  const part = function (head, items) { L.push('', head); (items.length ? items : ['none']).forEach(function (x) { L.push(oneLine(x)); }); };
  part('NOT READ, MAY HOLD SECRETS', scope.secret);
  part('LEFT OUT BY kavana.json', P.settings.leave || []);
  part('NOT CHECKED FOR WAYS IN AND OUT', unknown.sort());
  const unread = notReadLines(scope.notRead);
  if (unread.length) L.push('', unread.join('\n'));
  return L.join('\n');
}
// the ten folders with the most lines of code, each with all that is below it
function largestFolders(texts) {
  const sum = nameMap();
  Object.keys(texts).forEach(function (file) {
    const parts = file.split('/'), n = linesOfCode(texts[file]);
    for (let i = 1; i < parts.length; i++) { const d = parts.slice(0, i).join('/') + '/'; sum[d] = (sum[d] || 0) + n; }
  });
  return Object.keys(sum).sort(function (a, b) { return sum[b] - sum[a] || (a < b ? -1 : 1); }).slice(0, 10).map(function (d) { return '  ' + oneLine(d) + '   ' + sum[d] + ' lines'; });
}

// ---------------------------------------------------------------- step 2: the outline
function outlineRequest(P, S, scope, inventory) {
  const kavs = Object.keys(P.files).sort().map(function (n) { return kavFromRoot(P, n); });
  const L = [
    'You are writing the outline of a Kavana project that describes existing code.',
    'project:    ' + slash(P.root),
    'write to:   ' + slash(P.srcDir) + '/',
    'answer:     ' + slash(outlinePath(P, '.json')),
    'language:   ' + pluginPage('language.md'),
    'webparts:   ' + pluginPage('stdlib-web.md') + '      (only Form and DataTable may be used)',
    '',
    'The code is the source of truth. Change no file of it.',
    'Kavana files that are there already: ' + (kavs.map(oneLine).join(', ') || 'none'),
    '',
    inventory,
    '',
    'ANSWER',
    '{ "slices": [ { "name": "tools", "kav": ["' + kavFromRoot(P, '') + '/tools.kav"], "code": ["app/tools.py", "app/base.css:1-80"] } ] }',
    'Every Kavana file is in exactly one slice. Every line of every file under FILES is in at least one slice.',
    'A slice has at most 1,500 lines, style sheets not counted.'
  ];
  if (S.outline.back) L.push('', 'YOUR LAST OUTLINE HAD PROBLEMS', S.outline.back.join('\n'));
  return L.join('\n') + '\n';
}
// the JSON object in the text of an agent, which may have words around it: { value } or { error }
function jsonInAnswer(raw) {
  const t = String(raw), a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a < 0 || b <= a) return { error: 'the answer holds no JSON object' };
  try { return { value: JSON.parse(t.slice(a, b + 1)) }; } catch (e) { return { error: 'the answer is not valid JSON: ' + oneLine(e.message) }; }
}
function outlineShapeProblem(v) {
  if (jsonKind(v) !== 'an object') return notSo('the answer', v, 'an object');
  if (!Array.isArray(v.slices)) return notSo('"slices"', v.slices, 'a list');
  for (let i = 0; i < v.slices.length; i++) {
    const s = v.slices[i], what = 'slice ' + (i + 1);
    if (jsonKind(s) !== 'an object') return notSo(what, s, 'an object');
    if (typeof s.name !== 'string') return notSo('"name" of ' + what, s.name, 'a text');
    const bad = textsProblem('"kav" of ' + what, s.kav) || textsProblem('"code" of ' + what, s.code); if (bad) return bad;
  }
  return null;
}
// the slices of an outline, as the state keeps them, with what is wrong with them
function checkSliceList(P, scope, list) {
  const problems = [], slices = [], spans = [], names = nameMap(), inSlices = nameMap();
  const kavs = Object.keys(P.files).sort().map(function (n) { return kavFromRoot(P, n); });
  const written = function (f) { return slash(f).replace(/^(\.\/)+/, ''); };
  list.forEach(function (s) {
    const name = s.name, called = 'slice ' + oneLine(name), kav = [], code = [];
    if (!SLICE_NAME.test(name)) problems.push('the name of a slice is 1 to 40 of a-z, 0-9 and -, and ' + oneLine(JSON.stringify(name)) + ' is not');
    else if (names[name]) problems.push('two slices are named ' + name);
    names[name] = true;
    s.kav.forEach(function (k) {
      const f = written(k);
      if (kavs.indexOf(f) < 0) problems.push(called + ': there is no Kavana file ' + oneLine(f));
      else if (kav.indexOf(f) < 0) { kav.push(f); (inSlices[f] = inSlices[f] || []).push(oneLine(name)); }
    });
    s.code.forEach(function (c) {
      const r = parseRange(c);
      if (r.error) { problems.push(called + ': ' + oneLine(r.error)); return; }
      const f = written(r.file);
      if (!Object.prototype.hasOwnProperty.call(scope.texts, f)) { problems.push(called + ': ' + oneLine(f) + ' is not a file under FILES'); return; }
      const n = splitLines(scope.texts[f]).length;
      if (r.from !== undefined && (r.from < 1 || r.to > n)) { problems.push(called + ': ' + oneLine(f) + ' has ' + n + ' lines, and the slice asks for ' + r.from + '-' + r.to); return; }
      code.push(f + (r.from === undefined ? '' : ':' + r.from + '-' + r.to));
    });
    const own = sliceSpans(scope.texts, code), counted = nameMap();
    own.forEach(function (x) {
      spans.push(x);
      if (STYLE_SHEET.test(x.file)) return;
      const lines = splitLines(scope.texts[x.file]);
      for (let i = x.from; i <= x.to; i++) if (lines[i - 1].trim()) counted[x.file + ':' + i] = true;
    });
    const size = Object.keys(counted).length;
    if (size > SLICE_LINES) problems.push(called + ' has ' + size + ' lines, style sheets not counted, and a slice has at most 1,500');
    slices.push({ name: name, kav: kav, code: code });
  });
  kavs.forEach(function (k) {
    const at = inSlices[k] || [];
    if (!at.length) problems.push(oneLine(k) + ' is in no slice');
    else if (at.length > 1) problems.push(oneLine(k) + ' is in ' + at.length + ' slices: ' + at.join(', '));
  });
  uncovered(scope.texts, spans).forEach(function (r) { problems.push('in no slice: ' + oneLine(r.file) + ':' + r.from + '-' + r.to); });
  return { problems: problems, slices: slices };
}
// the answer of the outliner and the Kavana files that it wrote: { slices }, or { problems }
function readOutline(P, scope, raw) {
  const got = jsonInAnswer(raw), bad = got.error || outlineShapeProblem(got.value);
  const res = bad ? { problems: [bad], slices: [] } : checkSliceList(P, scope, got.value.slices);
  const problems = res.problems.concat(stageOneLines(P));
  if (!P.A.website) problems.push('there is no website: one of the Kavana files declares  website <Name> { … }');
  return problems.length ? { problems: problems } : { slices: res.slices };
}

// ---------------------------------------------------------------- step 3: the map
// The request for one slice. last: the name of its last answer, or null when none was read. update: the lists of an update
// run, which stand in place of the two lists of a first mapping (10.10). heads: { lost, again } of updateLines.
function mapRequest(P, scope, slice, back, last, update, heads) {
  const A = P.A, need = [], ways = nameMap();
  A.units.filter(isBuilt).forEach(function (u) {
    const kav = kavFromRoot(P, u.file);
    if (slice.kav.indexOf(kav) < 0) return;
    u.clauses.forEach(function (c) { if (needsPlace(u, c)) need.push(u.id + '/' + c.key + '    (' + oneLine(kav) + ', line ' + lineCol(A.files[u.file].text, c.s).line + ')'); });
  });
  let hidden = !!back && back.some(function (x) { return x.indexOf('…') >= 0; });
  const lists = update ? updateLines(update, heads && heads.lost, heads && heads.again, heads && heads.redo) : null;
  if (lists) hidden = hidden || lists.some(function (x) { return x.indexOf('…') >= 0; });
  else sliceSpans(scope.texts, slice.code).forEach(function (s) {
    const raw = splitLines(scope.texts[s.file]);
    waysInOut(s.file, scope.texts[s.file]).found.forEach(function (w) {
      if (w.line < s.from || w.line > s.to) return;
      ways[oneLine(s.file) + ':' + w.line + ' [' + w.kind + '] ' + oneLine(w.text)] = true;
      hidden = hidden || w.text !== raw[w.line - 1].trim().slice(0, 90);
    });
  });
  const L = [
    'You are mapping one part of existing code to Kavana.',
    'project:      ' + slash(P.root),
    'your files:   ' + (slice.kav.map(oneLine).join(', ') || 'none') + '        (you may edit these and no other file)',
    'your code:    ' + slice.code.map(oneLine).join(', '),
    'answer:       ' + slash(mapPath(P, slice.name, '.json')),
    'language:     ' + pluginPage('language.md'),
    ''
  ].concat(lists || [
    'PLACES THAT NEED CODE',
    need.join('\n') || 'none',
    '',
    'WAYS IN AND OUT IN YOUR CODE',
    Object.keys(ways).join('\n') || 'none'
  ], hidden ? ['', HIDDEN_NOTE] : [], [
    '',
    'ANSWER',
    '{ "clauses": { "<address>": ["file:from-to"] },',
    '  "left":     [ { "at": "file:from-to", "why": "' + LEFT_WHY.join('|') + '", "says": "…" } ],',
    '  "gaps":     [ { "at": "<address>", "says": "…" } ] }'
  ]);
  if (back) L.push('', 'SENT BACK', (last ? 'Your last answer is ' + last + '. ' : '') + 'Give the whole answer again, with these put right:', back.join('\n'));
  return L.join('\n') + '\n';
}

// ---------------------------------------------------------------- step 4: the check of the tool
// Which slices each line of the report goes back to, as { name: [lines] }: the slice of the Kavana file of an address
// or of a line, the slices whose code holds the lines, or those whose answer names it. A line with no owner goes to all.
function linesByOwner(P, S, scope, report, answers) {
  const names = S.slices.map(function (s) { return s.name; });
  const kavOwners = nameMap(), spans = nameMap(), says = nameMap();
  S.slices.forEach(function (s) {
    s.kav.forEach(function (k) { (kavOwners[k] = kavOwners[k] || []).push(s.name); });
    spans[s.name] = sliceSpans(scope.texts, s.code);
    // what the answer of the slice says: the addresses that it names, the ranges that name no code, and the lines that it leaves out
    const a = answers[s.name], p = placesOfAnswer(scope.texts, a), named = nameMap(), wrong = nameMap(), leftOut = [];
    Object.keys(a.clauses).concat(a.gaps.map(function (g) { return g.at; })).forEach(function (ad) { named[ad] = true; });
    Object.keys(p.clauses).forEach(function (ad) { p.clauses[ad].forEach(function (x) { if (x.error !== undefined) wrong[ad + ': ' + x.error] = true; }); });
    p.left.forEach(function (x) { if (x.error !== undefined) wrong['left: ' + x.error] = true; });
    a.left.forEach(function (x) { sliceSpans(scope.texts, [x.at]).forEach(function (span) { leftOut.push({ why: x.why, span: span }); }); });
    says[s.name] = { named: named, wrong: wrong, leftOut: leftOut };
  });
  const ofAddress = function (ad) { const at = locate(P.A, ad); return (at && kavOwners[kavFromRoot(P, at.file)]) || []; };
  const holds = function (name, file, line) { return spans[name].some(function (s) { return s.file === file && line >= s.from && line <= s.to; }); };
  const owners = {
    errors: function (x) { return names.filter(function (n) { return Object.keys(kavOwners).some(function (k) { return x.indexOf(k + ':') === 0 && kavOwners[k].indexOf(n) >= 0; }); }); },
    unreadable: function () { return []; },
    withoutPlace: ofAddress,
    notInCode: function (x) { const by = names.filter(function (n) { return says[n].wrong[x.at + ': ' + x.says]; }); return by.length ? by : ofAddress(x.at); },
    changed: function (x) { return ofAddress(x.at); },
    ways: function (x) { return names.filter(function (n) { return says[n].leftOut.some(function (l) { return l.why === x.why && l.span.file === x.file && x.line >= l.span.from && x.line <= l.span.to; }); }); },
    // in a Kavana file, or in what an answer says of the lines that it leaves out or of an address
    secrets: function (x) {
      if (x.says === 'left') return names.filter(function (n) { return says[n].leftOut.some(function (l) { return l.span.file === x.file && l.span.from <= x.to && l.span.to >= x.from; }); });
      if (x.says === 'gaps') return names.filter(function (n) { return says[n].named[x.at]; });
      return kavOwners[x.file] || [];
    },
    unknownNames: function (x) { return names.filter(function (n) { return says[n].named[x]; }); }
  };
  const got = nameMap();
  const give = function (to, label, line) {
    (to.length ? to : names).forEach(function (n) { const of = got[n] || (got[n] = nameMap()); (of[label] = of[label] || []).push('  ' + oneLine(line)); });
  };
  mappingLists(report).forEach(function (list) {
    list.items.forEach(function (x) {
      if (list.key !== 'uncovered') return give(owners[list.key](x), list.label, list.line(x));
      // a run of lines that nothing tells of: each slice is given the part of it that its code holds
      const text = splitLines(scope.texts[x.file]);
      let held = false;
      names.forEach(function (n) {
        let from = 0, code = false;
        for (let i = x.from; i <= x.to + 1; i++) {
          if (i <= x.to && holds(n, x.file, i)) { from = from || i; code = code || !!text[i - 1].trim(); continue; }
          if (code) { held = true; give([n], list.label, list.line({ file: x.file, from: from, to: i - 1 })); }
          from = 0; code = false;
        }
      });
      if (!held) give([], list.label, list.line(x));
    });
  });
  const res = nameMap();
  Object.keys(got).forEach(function (n) {
    res[n] = [];
    Object.keys(got[n]).forEach(function (label) { res[n] = res[n].concat(label + ':', got[n][label]); });
  });
  return res;
}

// ---------------------------------------------------------------- R30: an agent that leaves no answer
function agentOfKey(P, key) {
  const slice = key.slice(key.indexOf('/') + 1), kind = key.split('/')[0];
  if (kind === 'outline') return { name: 'kavana-outliner', answer: outlinePath(P, '.json'), request: outlinePath(P, '-request.md') };
  if (kind === 'review') return { name: 'kavana-reviewer', answer: reviewFiles(P).answer, request: reviewFiles(P).request };
  if (kind === 'build') return { name: 'kavana-builder-existing', answer: buildPath(P, 'build.txt'), request: buildPath(P, 'build.md') };
  if (kind === 'map') return { name: 'kavana-mapper', answer: mapPath(P, slice, '.json'), request: mapPath(P, slice, '-request.md') };
  return { name: 'kavana-map-checker', answer: checkPath(P, slice, '.txt'), request: checkPath(P, slice, '.md') };
}
// Each agent of the last step whose answer is not there has missed once more. An answer, good or bad, sets the count to 0.
function countMisses(P, S) {
  const keys = nameMap();
  Object.keys(S.misses).concat(S.waiting).forEach(function (k) { keys[k] = true; });
  Object.keys(keys).forEach(function (key) {
    if (fs.existsSync(agentOfKey(P, key).answer)) delete S.misses[key];
    else if (S.waiting.indexOf(key) >= 0) S.misses[key] = (S.misses[key] || 0) + 1;
  });
  S.waiting = [];
}
// The step is about to start these agents. At the third miss of one the run stops instead: the lines of the STOP, or null.
function silentAgents(P, S, keys) {
  const silent = keys.filter(function (k) { return S.misses[k] >= TRIES; });
  if (!silent.length) { S.waiting = keys; return null; }
  return silent.reduce(function (L, k) { const a = agentOfKey(P, k); return L.concat('STOP: THE AGENT ' + a.name + ' LEFT NO ANSWER, THREE TIMES', 'request: ' + slash(a.request)); }, [])
    .concat(['', 'Tell the user. To give it three more tries, run:', toolCommand(P, 'next --retry')]);
}

// ---------------------------------------------------------------- the steps, as they are printed
// what the steps that start agents tell the user about settings that replace what the pages of the agents say
function reverseNotes(P) { return [effortNote(P, effortInSession()), subagentNote(process.env.CLAUDE_CODE_SUBAGENT_MODEL)].filter(Boolean); }
function stoppedThreeTimes(P, lines, who) {
  return lines.concat(['', 'Tell the user. To give the ' + who + ' three more tries, run:', toolCommand(P, 'next --retry')]);
}
function outlineStep(P, S, scope, run) {
  if (S.outline.fails >= TRIES) return stoppedThreeTimes(P, ['STOP: THE OUTLINE COULD NOT BE USED, THREE TIMES'].concat(S.outline.back || []), 'outliner');
  const inventory = inventoryText(P, scope), request = outlinePath(P, '-request.md'), files = filesWithCode(scope.texts);
  const lines = files.reduce(function (n, f) { return n + linesOfCode(scope.texts[f]); }, 0);
  run.texts.push({ file: path.join(reverseDir(P), 'inventory.md'), text: inventory + '\n' }, { file: request, text: outlineRequest(P, S, scope, inventory) });
  run.agents.push(outlinePath(P, '.json'), P.srcDir + path.sep);
  Object.keys(P.files).forEach(function (n) { run.agents.push(path.join(P.srcDir, n)); });
  return silentAgents(P, S, ['outline']) || ['STEP: OUTLINE   (' + files.length + ' files, ' + lines + ' lines of code)'].concat(reverseNotes(P), [
    'Start the agent kavana-outliner. Give it exactly this line and nothing else:', '', 'request: ' + slash(request), '',
    'It writes the Kavana files and its answer, and replies with the word done. Do not read them yourself. Then run:', toolCommand(P, 'next')]);
}
function mapStep(P, S, scope, run) {
  const stopped = S.slices.filter(function (s) { return !S.maps[s.name].done && S.maps[s.name].fails >= TRIES; });
  if (stopped.length) {
    return stoppedThreeTimes(P, stopped.reduce(function (L, s) { return L.concat(L.length ? [''] : [], 'STOP: THE MAPPING OF ' + s.name + ' DID NOT PASS, THREE TIMES', S.maps[s.name].back || []); }, []), 'mapper');
  }
  const waiting = S.slices.filter(function (s) { return !S.maps[s.name].done; });
  let heads = null;
  if (S.update) {
    const lost = goneUnits(P, S, scope);
    heads = { lost: lost, again: (S.update.again || []).filter(function (id) { return !P.A.units.some(function (u) { return u.id === id; }); }),
      redo: (S.update.redo || []).filter(function (id) { return lost.indexOf(id) < 0; }) };
  }
  const agents = waiting.slice(0, 2).map(function (s) {
    const request = mapPath(P, s.name, '-request.md'), last = mapPath(P, s.name, '.last.json');
    const read = run.removes.indexOf(last) < 0 && (fs.existsSync(last) || run.renames.some(function (r) { return r[1] === last; }));
    run.texts.push({ file: request, text: mapRequest(P, scope, s, S.maps[s.name].back, read ? s.name + '.last.json' : null,
      S.update ? S.update.code.filter(function (x) { return !x.gone; }) : null, heads) });
    run.agents.push(mapPath(P, s.name, '.json'));
    s.kav.forEach(function (k) { run.agents.push(path.join(P.root, k)); });
    return 'kavana-mapper   request: ' + slash(request);
  });
  if (S.update) S.update.phase = 'map';
  const head = S.update ? 'STEP: MAP   (the Kavana files follow the code that changed)' : 'STEP: MAP   (' + (S.slices.length - waiting.length) + ' of ' + S.slices.length + ' parts are mapped)';
  return silentAgents(P, S, waiting.slice(0, 2).map(function (s) { return 'map/' + s.name; })) || [head].concat(reverseNotes(P), [
    'Start these agents at the same time, each with exactly its one line:', ''], agents, ['',
    'Each writes its Kavana files and its answer, and replies with the word done. Do not read them yourself. Then run:', toolCommand(P, 'next')]);
}
// ---------------------------------------------------------------- step 5: the review
function reviewFiles(P) { return { request: path.join(P.stateDir, 'review-request.md'), answer: path.join(P.stateDir, 'review-answer.json'), kept: path.join(P.stateDir, 'review-answer.last.json') }; }
// What only the user can put right: a blocker of an earlier review that nobody answered, an unclear line, agent lines that
// are too long. The reviewer of existing code writes none of these, so no further review would change them.
function userMustAnswer(P) {
  const A = P.A, replies = (P.review && P.review.replies) || {}, L = [];
  ((P.review && P.review.findings) || []).forEach(function (f) {
    if (f.level !== 'blocker' || findingState(A, f) !== 'open' || replyOf(replies, f.id)) return;
    L.push(f.id + '   ' + (f.at || 'no place') + '   ' + hang(f.message + (f.question ? ' ' + f.question : ''), 8), '    save the answer with:  ' + toolCommand(P, 'review reply ' + f.id + ' "<the answer>"'));
  });
  A.words.forEach(function (w) {
    if (w.state !== 'unclear' && w.state !== 'long') return;
    L.push((w.state === 'long' ? 'agent lines over the limit' : 'unclear') + '   ' + kavFromRoot(P, w.file) + ', line ' + lineCol(A.files[w.file].text, w.node.s).line + '   ' + oneLine(JSON.stringify(wordsLine(w.node, 'human'))));
    L.push(w.state === 'unclear' ? '    what is unclear:  ' + hang(wordsLine(w.node, 'unclear'), 22) : '    to be shortened to at most ' + AGENT_LINES + ' agent lines of at most ' + AGENT_CHARS + ' characters each');
  });
  return L;
}
// In an update run: the record of the review on this machine may be missing, or not know a description. The Kavana files
// were reviewed when the run began: a human line that the run changed since then counts as edited, and the reviewer may
// write its intent line anew. A description is found again by its intent line, which only the reviewer writes.
function runReview(P, S) {
  const start = S.update && S.update.reviewed;
  if (!start) return P.review;
  const seen = Object.assign({}, P.review && P.review.seen), now = reviewSeen(P.A);
  Object.keys(now).forEach(function (id) {
    const words = Object.assign({}, seen[id] && seen[id].words), was = (start[id] && start[id].words) || {};
    Object.keys(now[id].words).forEach(function (key) {
      const m = now[id].words[key], alike = Object.keys(was).map(function (k) { return was[k]; }).filter(function (x) { return x.intent === m.intent; });
      if (words[key] || !alike.length) return;
      words[key] = Object.assign({}, m, { human: alike.some(function (x) { return x.human === m.human; }) ? m.human : alike[0].human });
      seen[id] = Object.assign({}, seen[id], { words: words });
    });
  });
  return Object.assign({}, P.review, { seen: seen });
}
// The answer of the reviewer that waits, applied in memory: run.source and run.review are written at the end of the step.
// building: the review of what is about to be built, which is that of a build.
function takeReview(P, S, run, opts, building) {
  const f = reviewFiles(P);
  if (run.removes.indexOf(f.answer) >= 0 || !fs.existsSync(f.answer)) return;
  run.renames.push([f.answer, f.kept]);
  const parsed = parseReviewAnswer(fs.readFileSync(f.answer, 'utf8'));
  const not = parsed.error || (building ? null : reviewProblemExisting(parsed.value));
  // the code is there already: nothing gets a pattern or goes into a comment
  if (!not && building) ['columns', 'entries', 'duplicates'].forEach(function (k) { delete parsed.value[k]; });
  // with no record on this machine, the answer is about the whole project, as the request was
  const res = not ? { error: not } : applyReviewAnswer(P.A, parsed.value, isoToday(opts), building ? P.review : runReview(P, S), (P.review && P.review.replies) || {}, !P.review);
  if (res.error) { S.reviewFails++; S.reviewNote = res.error; return; }
  if (res.edits.length) { run.source = P.previewSource(res.edits); P.A = run.source.A; }
  P.review = run.review = stampReview(P.A, res.review);
  P.review.replies = {};
  // an answer that leaves a description without its intent line is not enough: what waits is asked for again
  const waiting = reviewGate(P.A, P.review).pending;
  if (waiting) { S.reviewFails++; S.reviewNote = 'it gave no intent line for ' + waiting + ' of the descriptions under WAITING'; }
  else { S.reviewFails = 0; delete S.reviewNote; }
}
// the request of the review before a build: that of a build, with one line about the code
function reviewRequestBuilding(A, review, replies, note) {
  const L = reviewRequest(A, review, replies, false, note ? { error: note } : null).split('\n');
  L.splice(1, 0, 'The code of this project exists. One builder will change it where the source changed. Give no patterns.');
  return L.join('\n');
}
// the lines of the step, or null when there is nothing to review
function reviewStep(P, S, run, opts, building) {
  takeReview(P, S, run, opts, building);
  const asked = userMustAnswer(P);
  if (asked.length) {
    return ['STOP: THE USER HAS TO ANSWER. Nothing was recorded.', 'Show the user each of these places, with what is said about it. Do not answer for the user, and do not write intent lines yourself.', '']
      .concat(asked, ['', 'When every answer is saved or written into the Kavana files, run:', toolCommand(P, 'next')]);
  }
  const g = reviewGate(P.A, P.review), replies = (P.review && P.review.replies) || {};
  const answered = ((P.review && P.review.findings) || []).some(function (x) { return x.level === 'blocker' && findingState(P.A, x) === 'open' && replyOf(replies, x.id); });
  if (P.review && !g.pending && !g.changed && !answered) return null;
  if (S.reviewFails >= TRIES) return stoppedThreeTimes(P, ['STOP: THE REVIEWER\'S ANSWER COULD NOT BE USED, THREE TIMES', S.reviewNote || ''], 'reviewer');
  const f = reviewFiles(P);
  run.texts.push({ file: f.request, text: heReviewRequest(P, building ? reviewRequestBuilding(P.A, P.review, replies, S.reviewNote) : reviewRequestExisting(P.A, runReview(P, S), replies, S.reviewNote, !P.review)) + '\n' });   // hebrew
  run.agents.push(f.answer);
  return silentAgents(P, S, ['review']) || [building ? 'STEP: REVIEW   (the descriptions that changed, before they are built)' : 'STEP: REVIEW   (the descriptions of the existing code)'].concat(reverseNotes(P), S.reviewNote ? ['The reviewer\'s last answer could not be used: ' + S.reviewNote] : [], [
    'Start the agent kavana-reviewer. Give it exactly these two lines and nothing else:', '', 'request: ' + slash(f.request), 'answer: ' + slash(f.answer), '',
    'It writes its answer into that file and replies with the word done. If it replies with a JSON object instead, save that object, word for word, into the answer file. Do not read the request or the answer yourself. Then run:', toolCommand(P, 'next')]);
}

// ---------------------------------------------------------------- step 6: the check against the code
function checkPath(P, name, ending) { return path.join(reverseDir(P), 'check', name + ending); }
// R35: the lines where a place of the mapping is. Step 4 found every one before a sheet is made: one that is lost then is
// an error of the tool
function placeRange(scope, p, ad, files) {
  const f = p.error === undefined ? findPlace(scope.texts, p, files) : { state: 'lost' };
  if (f.state === 'lost') fail('a place of ' + ad + ' is lost although the mapping passed its check: that is an error of the tool. Nothing was written.');
  return { file: p.file, from: f.from, to: f.to };
}
// Each slice with what its sheet can ask: the clauses of its Kavana files, the entries that its mapper leaves out, and
// the lines of its code with the places of those clauses. record: the places of all answers.
function sheetParts(P, S, scope, record, answers) {
  const range = function (p, ad) { return placeRange(scope, p, ad); };
  const sliceOf = nameMap();
  S.slices.forEach(function (s) { s.kav.forEach(function (k) { sliceOf[k] = s.name; }); });
  // R48: all descriptions of a unit that was built are asked, also those with no code of their own: with the unit's places
  const forced = nameMap(), unitPlaces = nameMap();
  ((S.update && S.update.build) || []).forEach(function (x) {
    unitNow(P.A, x.unit).forEach(function (y) { forced[y.ad] = x.unit; });
  });
  Object.keys(record.clauses).forEach(function (ad) { const id = unitOfAddress(ad); unitPlaces[id] = (unitPlaces[id] || []).concat(record.clauses[ad]); });
  const clauses = checkedClauses(P.A, record, Object.assign(nameMap(), S.update && S.update.reasons, forced)), keys = fileKeys(scope.texts, P.map && P.map.files);
  return S.slices.map(function (s) {
    const places = clauses.filter(function (x) { return (sliceOf[kavFromRoot(P, x.u.file)] || S.slices[0].name) === s.name; }).map(function (x) {
      const list = record.clauses[x.ad] || [];
      let at = list.map(function (p) { return range(p, x.ad); });
      if (!at.length && forced[x.ad]) at = joinRanges((unitPlaces[forced[x.ad]] || []).map(function (p) { return range(p, x.ad); }));
      return { ad: x.ad, u: x.u, c: x.c, at: at, key: checkedKey(P.A, x.u, x.c, list, keys, placesOfUnit(record, x.u)) };
    });
    const own = placesOfAnswer(scope.texts, answers[s.name]);
    const left = own.left.map(function (x) { return Object.assign(range(x, 'left'), { why: x.why, says: x.says, key: leftKey(x) }); });
    const code = places.reduce(function (all, p) { return all.concat(p.at); }, sliceSpans(scope.texts, s.code).concat(left));
    return { name: s.name, places: places, left: left, code: code, mapping: hash32(projectFingerprint(P.A) + '|' + JSON.stringify(own)) };
  });
}
// 10.10: an address shifts when a line goes in before it, so in an update a description has passed when the same one of
// its unit had
function carryChecked(S, parts) {
  const had = nameMap(), now = nameMap();
  Object.keys(S.checked).forEach(function (k) {
    if (k.indexOf('left ') === 0) now[k] = true; else had[unitOfAddress(k) + ' ' + S.checked[k]] = true;
  });
  parts.forEach(function (x) { x.places.forEach(function (p) { if (had[p.u.id + ' ' + p.key]) now[p.ad] = p.key; }); });
  S.checked = now;
}
// the answers of the check agent that wait: what passed is kept, and what failed waits until every sheet is answered
function takeChecks(P, S, run) {
  S.slices.forEach(function (s) {
    const file = checkPath(P, s.name, '.txt'), c = S.check.slices[s.name];
    if (run.removes.indexOf(file) >= 0 || !fs.existsSync(file)) return;
    if (!c || !c.asks) { run.removes.push(file); return; }
    run.renames.push([file, checkPath(P, s.name, '.last.txt')]);
    const asks = c.asks, got = parseCheckAnswer(fs.readFileSync(file, 'utf8'), asks);
    if (got.error) { c.tries++; c.why = got.error; return; }
    const failed = got.failures, named = nameMap(), look = [];
    failed.forEach(function (f) { if (f.address) named[f.address] = true; else look.push({ file: f.file, from: f.from, to: f.to }); });
    // an address that is named failed, also one that had passed before (R32)
    Object.keys(asks.keys).forEach(function (ad) { if (named[ad]) delete S.checked[ad]; else S.checked[ad] = asks.keys[ad]; });
    asks.left.forEach(function (x) {
      if (failed.some(function (f) { return f.kind === 'LEFT' && f.file === x.file && f.from <= x.to && f.to >= x.from; })) delete S.checked[x.key];
      else S.checked[x.key] = true;
    });
    // R32: the lines of MISSING and LEFT are looked at again, and the places that change after this sheet
    S.check.slices[s.name] = { asked: true, tries: 0, look: look, was: asks.places, fail: failed.map(function (f) { return { line: f.line, address: f.address, kind: f.kind, file: f.file }; }), mapping: asks.mapping };
  });
}
// R45: an update with a build names descriptions by their addresses, and a mapper may have put others before them since
// those names were given: they are renamed to those of now. seen: the declared texts that the names are of.
function rekeyState(P, S) {
  const up = S.update, now = addressesNow(up.seen || up.before, P.A);
  const at = function (ad) { return now[ad] || ad; };
  const keys = function (o) { const res = nameMap(); Object.keys(o).forEach(function (ad) { res[at(ad)] = o[ad]; }); return res; };
  up.pending.forEach(function (x) { if (x.at !== undefined) x.at = at(x.at); });
  up.report = { also: keys(up.report.also), none: keys(up.report.none) };
  up.extra = (up.extra || []).map(at);
  up.seen = declaredTexts(P.A);
}
// R32: what questions 2 and 3 are answered for after the first round: the lines that the state keeps (those of MISSING and
// LEFT, or the changed files after --ok), the places that changed since the last sheet, which are those of the descriptions
// asked again and those that the last sheet had and this mapping has not, and the entries of "left" that nobody passed yet.
// Each range once, in the order of the files and lines.
function lookAgain(scope, x, c, asked, unpassed) {
  let ranges = (c.look || []).slice();
  asked.forEach(function (p) { ranges = ranges.concat(p.at); });
  const key = function (r) { return r.file + ':' + r.from + '-' + r.to; };
  if (c.was) {
    const now = nameMap();
    x.places.forEach(function (p) { now[p.ad] = p.at; });
    Object.keys(Object.assign(nameMap(), c.was, now)).forEach(function (ad) {
      const a = c.was[ad] || [], b = now[ad] || [], ka = a.map(key), kb = b.map(key);
      a.forEach(function (r) { if (kb.indexOf(key(r)) < 0) ranges.push(r); });
      b.forEach(function (r) { if (ka.indexOf(key(r)) < 0) ranges.push(r); });
    });
  }
  return joinRanges(ranges.concat(unpassed).filter(function (r) { return Object.prototype.hasOwnProperty.call(scope.texts, r.file); }));
}
// ranges in the order of the files and lines, those that overlap as one. touching: also those that follow each other.
function joinRanges(ranges, touching) {
  const res = [];
  ranges.slice().sort(function (a, b) { return a.file < b.file ? -1 : a.file > b.file ? 1 : a.from - b.from || a.to - b.to; }).forEach(function (r) {
    const last = res[res.length - 1];
    if (last && last.file === r.file && r.from <= last.to + (touching ? 1 : 0)) last.to = Math.max(last.to, r.to);
    else res.push({ file: r.file, from: r.from, to: r.to });
  });
  return res;
}
// the line that starts at the left edge, at a line or above it, both from 1
function leftEdge(lines, from) {
  for (let i = from; i > 1; i--) if (lines[i - 1].trim() && !/^\s/.test(lines[i - 1])) return i;
  return 1;
}
// whether a line that the builder put in stands between a place of a description and the nearest line above that starts at
// the left edge, or in it
function newNear(P, scope, record, ad) {
  return (record.clauses[ad] || []).some(function (p) {
    const s = spanOfPlace(scope.texts, p), copy = path.join(buildPath(P, 'at-start'), s.file);
    const was = fs.existsSync(copy) ? codeText(fs.readFileSync(copy)).text || '' : '';
    const taken = new Set(alignLines(lineHashes(s.file, was), lineHashes(s.file, scope.texts[s.file]))), lines = splitLines(scope.texts[s.file]);
    for (let j = leftEdge(lines, s.from) - 1; j < s.to; j++) if (lines[j].trim() && !taken.has(j)) return true;
    return false;
  });
}
// R48, R51: whether a failure of the check goes back to the builder: what it built and what it named with ALSO, code that
// nothing tells of in a file that it changed, and every other description in such a file. One whose code the user changed
// before the build goes to the mapper, unless the builder put a line near it.
function builderOwns(P, S, scope, record, f) {
  const up = S.update, touched = nameMap();
  up.touched.forEach(function (x) { touched[x] = true; });
  if (!f.address) return f.kind === 'MISSING' && !!touched[f.file];
  if (up.build.some(function (x) { return x.unit === unitOfAddress(f.address); }) || up.report.also[f.address]) return true;
  if (up.pending.some(function (x) { return x.at === f.address; })) return newNear(P, scope, record, f.address);
  return (record.clauses[f.address] || []).some(function (p) { return !!touched[p.file]; });
}
// R48: of the units that the sheet asks about, those whose descriptions were put in another order. The text of a
// description alone does not show that.
function orderNotes(P, S, places) {
  const asked = nameMap();
  places.forEach(function (p) { asked[p.u.id] = true; });
  return ((S.update && S.update.build) || []).filter(function (x) { return x.what === '~' && asked[x.unit] && unitEdits(P.A, P.map, P.texts, x.unit).reordered; }).map(function (x) {
    return 'The descriptions of ' + x.unit + ' were put in another order: the code has to follow the order in which they stand here now. Where it does not, say so.';
  });
}
// The lines of the step, or null when every description and every entry of left passed, or when --ok keeps the failures
// open: the run then goes on to step 7.
function checkStep(P, S, scope, run, answers, record, opts) {
  const check = S.check || (S.check = { rounds: 0, slices: nameMap() });
  takeChecks(P, S, run);
  const parts = sheetParts(P, S, scope, record, answers);
  if (S.update) carryChecked(S, parts);
  // a failure holds for the mapping in which it was found: when that changed, it is asked again
  parts.forEach(function (x) { const c = check.slices[x.name]; if (c && c.fail && c.fail.length && c.mapping !== x.mapping) c.fail = []; });
  const broken = parts.filter(function (x) { const c = check.slices[x.name]; return c && c.tries >= 2; });
  if (broken.length) {
    return ['STOP: THE ANSWER OF THE CHECKER COULD NOT BE USED, TWICE'].concat(broken.map(function (x) { return x.name + ': ' + check.slices[x.name].why; }),
      ['', 'Tell the user. To give the checker two more tries, run:', toolCommand(P, 'next --retry')]);
  }
  const waiting = [], failing = [];
  parts.forEach(function (x) {
    const c = check.slices[x.name] || {};
    if (c.fail && c.fail.length) { failing.push(x); return; }
    const places = x.places.filter(function (p) { return S.checked[p.ad] !== p.key; }), passed = x.places.filter(function (p) { return S.checked[p.ad] === p.key; });
    const look = c.asked ? lookAgain(scope, x, c, places, x.left.filter(function (l) { return !S.checked[l.key]; })) : x.code.length ? 'all' : [];
    // question 3 is for the entries of "left" whose lines are looked at
    const left = look === 'all' ? x.left : x.left.filter(function (l) { return look.some(function (r) { return r.file === l.file && r.from <= l.to && r.to >= l.from; }); });
    let checked = passed, code = x.code;
    // 10.10: a sheet of an update shows the descriptions of the units that it asks about or whose files it looks at, with
    // their places and the lines that it looks at. The addresses that pages and api entries say are always on it (R37).
    if (S.update && look !== 'all') {
      const files = nameMap(), units = nameMap();
      places.forEach(function (p) { units[p.u.id] = true; p.at.forEach(function (r) { files[r.file] = true; }); });
      look.concat(left).forEach(function (r) { files[r.file] = true; });
      passed.forEach(function (p) { if (p.at.some(function (r) { return files[r.file]; })) units[p.u.id] = true; });
      checked = passed.filter(function (p) { return units[p.u.id] || p.u.kind === 'api' || (p.u.kind === 'page' && p.c.key === 'route'); });
      code = places.concat(checked).reduce(function (all, p) { return all.concat(p.at); }, look.concat(left));
    }
    // R32: with no description to check and no line to look at there is no sheet, and the slice is done
    if (places.length || look === 'all' || look.length) waiting.push({ part: x, places: places, checked: checked, left: left, look: look, code: code });
  });
  if (waiting.length) {
    const lines = waiting.slice(0, 2).map(function (w) {
      const name = w.part.name, sheet = checkPath(P, name, '.md'), answer = checkPath(P, name, '.txt');
      const c = check.slices[name] || (check.slices[name] = { tries: 0 });
      const files = nameMap(), keys = nameMap(), places = nameMap();
      w.code.forEach(function (r) { files[r.file] = splitLines(scope.texts[r.file]).length; });
      // every description on the sheet may be named by an answer (R32); where each description of the slice was is kept
      const all = w.places.concat(w.checked);
      all.forEach(function (p) { keys[p.ad] = p.key; });
      w.part.places.forEach(function (p) { places[p.ad] = p.at; });
      c.asks = { addresses: all.map(function (p) { return p.ad; }), files: files, keys: keys, places: places,
        left: w.left.map(function (l) { return { file: l.file, from: l.from, to: l.to, key: l.key }; }), mapping: w.part.mapping };
      run.texts.push({ file: sheet, text: checkSheetText(P.A, scope.texts, { name: name, answer: slash(answer), why: c.why, places: w.places, checked: w.checked, left: w.left, look: w.look, code: w.code, was: P.map && P.map.files, notes: orderNotes(P, S, w.places) }) });
      run.agents.push(answer);
      return 'kavana-map-checker   sheet: ' + slash(sheet);
    });
    return silentAgents(P, S, waiting.slice(0, 2).map(function (w) { return 'check/' + w.part.name; })) || ['STEP: CHECK   (' + (parts.length - waiting.length - failing.length) + ' of ' + parts.length + ' parts are checked)'].concat(reverseNotes(P), [
      'Start these agents at the same time, each with exactly its one line:', ''], lines, ['',
      'Each reads its sheet, writes its answer, and replies with the word done. Do not read them yourself. Then run:', toolCommand(P, 'next')]);
  }
  S.open = [];
  if (!failing.length) return null;
  const fail = failing.reduce(function (all, x) { return all.concat(check.slices[x.name].fail); }, []);
  if (check.rounds < 2) {
    check.rounds++;
    const up = S.update;
    // R43: what the check names may be put right
    if (up) {
      const named = fail.map(function (f) { return f.address; }).filter(Boolean), now = addressesNow(up.before, P.A);
      up.wrong = (up.wrong || []).concat(named, Object.keys(now).filter(function (ad) { return named.indexOf(now[ad]) >= 0; }));
    }
    if (up && up.build && up.built) {
      // what was built goes back to the builder, and the rest to the mapper (U6)
      rekeyState(P, S);
      const toBuilder = fail.filter(function (f) { return builderOwns(P, S, scope, record, f); }), rest = fail.filter(function (f) { return toBuilder.indexOf(f) < 0; });
      if (toBuilder.length) {
        // what the mapper said so far is kept
        const built = existingMapping(P.A, scope.texts, record);
        up.built = { units: built.units, clauses: built.clauses, files: built.files, left: built.left, gaps: built.gaps };
        if (rest.length) up.mapBack = rest.map(function (f) { return f.line; });
        failing.forEach(function (x) { check.slices[x.name].fail = []; });
        return builderRound(P, S, scope, run, ['The check read the code against the descriptions and found:'].concat(toBuilder.map(function (f) { return f.line; })),
          toBuilder.map(function (f) { return f.address; }).filter(Boolean));
      }
    }
    failing.forEach(function (x) { const c = check.slices[x.name]; S.maps[x.name] = { done: false, fails: 0, back: c.fail.map(function (f) { return f.line; }) }; c.fail = []; });
    return mapStep(P, S, scope, run);
  }
  S.open = fail.map(function (f) { return f.line; });
  if (opts.ok && !run.changed) return null;
  const where = nameMap();
  parts.forEach(function (x) { x.places.forEach(function (p) { where[p.ad] = p.at; }); });
  const L = ['STOP: THE CHECK STILL DISAGREES WITH ' + fail.length + ' DESCRIPTION' + (fail.length === 1 ? '' : 'S')];
  fail.forEach(function (f) { L.push(f.line); if (f.address && where[f.address] && where[f.address].length) L.push('    the code: ' + where[f.address].map(rangeText).join(', ')); });
  return L.concat(['Read the code at these lines and tell the user which is right.', 'To give two more rounds, run:', toolCommand(P, 'next --retry'),
    'To record the mapping as it is, with these lines kept as open, run:', toolCommand(P, 'next --ok')]);
}

// ---------------------------------------------------------------- step 7: the record, the pages and what is told
function finishStep(P, S, scope, run, record) {
  const map = existingMapping(P.A, scope.texts, record);
  // R46: after --code or --source the same places cannot be reported again
  if (S.update && S.update.side && changedUnits(P.A, map).length) fail('the same places would be reported as changed on both sides again after this run: that is an error of the tool. Nothing was written.');
  run.record = map;
  run.pages = Object.keys(P.A.libs).length ? null : idePages(P);
  S.done = true;
  // R31: the fingerprints of this mapping, by which a later change of a hidden value alone is seen
  S.shown = mappedFingerprints(scope.texts);
  const lines = doneLines(P, S, scope, map, run.pages);
  delete S.update;
  return lines;
}
// U7: what is not as it was: what was built from the Kavana files, what the Kavana files follow, and who may use what.
// R43: all that the guard lets through is told here. R48: for what was built, by units, against the mapping.
function whatChanged(P, S, scope, map) {
  const up = S.update, built = up.build, told = nameMap(), reasons = up.reasons || {}, none = (up.report && up.report.none) || {};
  const rangesOf = function (ads) {
    return ads.reduce(function (got, ad) { return got.concat(((map.clauses[ad] || {}).places || []).map(function (p) { return rangeText(spanOfPlace(scope.texts, p, map.files)); })); }, []).join(', ');
  };
  const who = function (id, w) { return '  ~ ' + oneLine(id) + '   who may use it: was ' + w.was + ', now ' + w.now; };
  const L = [];
  let count = 0;
  // gone: an entry of what was, whose address a description of now has too. byWords: an entry of differingSince, which
  // compares what a human wrote
  const entry = function (d, again, gone, byWords) {
    const why = reasons[d.at] !== undefined ? reasons[d.at] : d.old !== undefined && reasons[d.old] !== undefined ? reasons[d.old] : d.past !== undefined ? reasons[d.past] : undefined;
    count++;
    if (d.unit) L.push(d.who ? who(d.at, d.who) : '  ~ ' + oneLine(d.at) + '   what it declares changed');
    else {
      const at = d.what === '-' ? '' : rangesOf([d.at]), parts = /\/(composition|layout)$/.test(d.at);
      L.push('  ' + d.what + ' ' + oneLine(d.at) + (gone ? ' (as it was)' : '') + (at ? '    ' + at : '') + (parts ? '    its parts changed' : d.moved || d.past !== undefined ? '    moved' : '') + (again ? '    (then changed by the mapper)' : ''));
      // was and now show the words of the human: by the fingerprints of the mapping, the same words with a change stand
      // for one of the other lines
      const same = !byWords && d.was !== undefined && d.was === d.now && !d.moved;
      if (!parts && d.was !== undefined && !d.moved && !same) L.push('      was  ' + oneLine(maskShapes(d.was)));
      if (!parts && d.now !== undefined) L.push('      now  ' + oneLine(maskShapes(d.now)) + (same ? '    (the same words: its intent or agent line changed)' : ''));
      if (d.what !== '-' && none[d.at] !== undefined) L.push('      (nothing to build: ' + oneLine(none[d.at]) + ')');
    }
    if (why !== undefined) L.push('      why  ' + oneLine(maskShapes(why)));
    if (!d.unit && d.who) L.push(who(unitOfAddress(d.at), d.who));
  };
  (built || []).forEach(function (x) {
    const edits = unitEdits(P.A, P.map, P.texts, x.unit);
    const places = function (ad) { return ((P.map.clauses[ad] || {}).places || []).length > 0; };
    const list = edits.list.filter(function (e) { return e.what !== '-' || places(e.at); });
    const ads = unitNow(P.A, x.unit).map(function (y) { return y.ad; });
    // a part that is gone is named itself: its address or its signature has no entry of its own
    if (x.what === '-') { count++; L.push('  - ' + oneLine(x.unit) + '    taken out'); }
    if (edits.reordered) {
      count++;
      L.push('  ~ ' + oneLine(x.unit) + '    the same lines, in another order' + (rangesOf(ads) ? '    ' + rangesOf(ads) : ''));
      ads.forEach(function (ad) { if (none[ad] !== undefined) L.push('      (nothing to build for ' + oneLine(ad.slice(x.unit.length + 1)) + ': ' + oneLine(none[ad]) + ')'); });
    } else if (list.length) {
      const taken = list.filter(function (e) { return e.what !== '-'; }).map(function (e) { return e.at; });
      list.sort(function (a, b) { return byNumber(a.at, b.at); }).forEach(function (e) { told[e.at] = true; entry(e, false, e.what === '-' && taken.indexOf(e.at) >= 0); });
    }
    else if (x.what !== '-') {
      count++;
      L.push('  ' + x.what + ' ' + oneLine(x.unit) + '   what it declares changed');
    }
    const then = P.map.units[x.unit], u = P.A.units.find(function (z) { return z.id === x.unit; });
    if (then && then.who !== undefined && u && then.who !== accessOf(P.A, u)) L.push(who(x.unit, { was: then.who, now: accessOf(P.A, u) }));
    // the reasons for what needs no change, also of the descriptions that are word for word as before
    ads.forEach(function (ad) { if (!told[ad] && none[ad] !== undefined && !edits.reordered) L.push('      (nothing to build for ' + oneLine(ad) + ': ' + oneLine(none[ad]) + ')'); });
  });
  // what the mapper changed
  const differ = differingSince(up.before, P.A, up.units).sort(function (a, b) { return byNumber(a.at, b.at); });
  // a description that moved past another shows it, also where no entry says so by its words: its new words hide no move
  movesSince(P, S, scope, built ? up.built : P.map, function (ad) { return (map.clauses[ad] || {}).places || []; }).forEach(function (m) {
    const of = function (ad) { return differ.find(function (d) { return !d.unit && d.what !== '-' && d.at === ad; }); };
    const a = of(m.first), b = of(m.second);
    if ((a && a.moved) || (b && b.moved) || (!a && !b)) return;
    (a || b).past = a ? m.second : m.first;
  });
  differ.forEach(function (d) { entry(d, !!built && !d.unit && !!told[d.at], false, true); });
  // R44: what had none of its code left, and is described at other lines
  if (!built) lostUnits(scope.texts, P.map).forEach(function (id) {
    const at = rangesOf(Object.keys(map.clauses).filter(function (ad) { return unitOfAddress(ad) === id || declOf(ad) === id; }));
    if (at) { count++; L.push('  ~ ' + oneLine(id) + '   its code was gone, and it is described at ' + at); }
  });
  const res = ['WHAT CHANGED' + (count ? ' (' + count + ')' : '')].concat(count ? L : ['  no description: the words still say what the code does']);
  // R48: --code: the wording that was in the Kavana files and is there no more
  const gave = (up.gaveWay || []).map(function (x) {
    const here = new Set(unitNow(P.A, x.unit).map(function (y) { return flatText(readableText(y.c.text)); }));
    return { unit: x.unit, says: x.says.filter(function (y) { return !here.has(y.text); }) };
  }).filter(function (x) { return x.says.length; });
  if (gave.length) {
    res.push('', 'THE WORDING THAT GAVE WAY TO THE CODE');
    gave.forEach(function (x) {
      res.push('  ' + oneLine(x.unit));
      x.says.forEach(function (y) { res.push('      ' + y.key + ':  ' + y.text); });
    });
  }
  return res;
}
// what a builder changed besides, and whether the checks of the project passed
function builtLines(P, S) {
  const also = S.update.report.also, names = Object.keys(also).sort(byNumber), commands = S.update.commands, L = [];
  if (names.length) {
    L.push('ALSO CHANGED (' + names.length + ')');
    names.forEach(function (ad) { L.push('  ' + also[ad].ranges.join(', ') + '  ' + oneLine(ad) + ': ' + oneLine(also[ad].why)); });
    L.push('');
  }
  const said = S.update.confirmed || [];
  if (said.length) L.push('SAID BY THE USER (' + said.length + '): the tool could not see that the code does this');
  said.forEach(function (x) { L.push('  ' + oneLine(x.at) + ': ' + x.why); });
  if (said.length) L.push('');
  const dropped = S.update.dropped || [];
  if (dropped.length) {
    L.push('NEW CODE THAT WAS CHANGED OR TAKEN OUT (' + dropped.length + '): no description held these lines, which were new since the mapping');
    dropped.slice(0, 20).forEach(function (x) { L.push('  ' + oneLine(x.file) + ':' + x.line + '  ' + oneLine(x.text).trim()); });
    if (dropped.length > 20) L.push('  and ' + (dropped.length - 20) + ' more');
    L.push('If the user wants them, take them from git or write them again.', '');
  }
  L.push(S.update.tested ? 'The session reported that these commands passed: ' + commands.map(oneLine).join(' · ') + '. The tool did not run them.'
    : commands.length ? 'The project\'s own checks were not run.'
      : (P.settings.commands || []).length ? 'No checks of the project were run: `commands` in kavana.json named none when this run started.'
        : 'No checks of the project were run: `commands` in kavana.json is empty.', '');
  const sent = sentBackLines(P, S.update);
  if (sent.length) L.push.apply(L, sent.concat(''));
  if (S.update.changedInChecks) L.push('While the checks ran, these files changed, which no builder may change: ' + S.update.changedInChecks.map(oneLine).join(', ') + '. Tell the user.', '');
  return L;
}
// R51: what stayed as it was and has a new line between it and the nearest line above that starts at the left edge
function newAboveLines(P, S, scope, map) {
  const units = nameMap(), fresh = nameMap(), res = [];
  S.update.build.forEach(function (x) { units[x.unit] = true; });
  Object.keys(map.clauses).sort(byNumber).forEach(function (ad) {
    if (units[unitOfAddress(ad)] || S.update.report.also[ad]) return;
    (map.clauses[ad].places || []).forEach(function (p) {
      const s = spanOfPlace(scope.texts, p, map.files), lines = splitLines(scope.texts[s.file]);
      const added = fresh[s.file] || (fresh[s.file] = newLines(scope.texts, P.map.files || {}, s.file));
      for (let j = leftEdge(lines, s.from) - 1; j < s.to; j++) if (added.has(j)) { res.push(oneLine(ad) + '    ' + rangeText(s) + '    a new line at ' + (j + 1)); return; }
    });
  });
  return res;
}
// the share of the lines of code that no description tells of, style sheets not counted
function leftShare(texts, map) {
  const held = function (places) {
    const at = nameMap();
    places.forEach(function (p) { const f = findPlace(texts, p, map.files); for (let n = f.from; n <= f.to; n++) at[p.file + ':' + n] = true; });
    return at;
  };
  const described = held(Object.keys(map.clauses).reduce(function (all, ad) { return all.concat(map.clauses[ad].places || []); }, [])), left = held(map.left);
  let total = 0, out = 0;
  Object.keys(texts).forEach(function (file) {
    if (STYLE_SHEET.test(file)) return;
    splitLines(texts[file]).forEach(function (x, i) {
      if (!x.trim()) return;
      total++;
      if (left[file + ':' + (i + 1)] && !described[file + ':' + (i + 1)]) out++;
    });
  });
  return total ? Math.round(100 * out / total) : 0;
}
// R47: the files that are not read, named in DONE, with what that means
// a role is no unit that is built, so nothing of what it says is compared
function roleLines(A) {
  return A.units.some(function (u) { return u.kind === 'role'; }) ? ['What a role says is not compared with the code: nothing is built for a role yet.'] : [];
}
function unreadLines(scope) {
  const list = notReadLines(scope.notRead);
  return list.length ? [''].concat(list, 'Nothing in the Kavana files tells of these. If one of them holds what a visitor can notice, tell the user.') : [];
}
// R50: the files that changed while a builder worked and did not stop the run
function notedLines(S) {
  const noted = S.update.noted || [];
  return noted.length ? ['Files that a running program writes, that are compared by their size, or that were accepted with --retry, changed while the build was open: ' + noted.slice(0, 10).join(', ') + (noted.length > 10 ? ' and more' : ''), ''] : [];
}
// R51
function aboveLines(P, S, scope, map) {
  const list = newAboveLines(P, S, scope, map);
  return list.length ? ['NEW LINES ABOVE (' + list.length + '): these stayed as they were, and a new line stands above them in the same function'].concat(list.map(function (x) { return '  ' + x; }), '') : [];
}
function pagesLines(pages) {
  if (!pages) return ['THE PAGES: kavana ide does not show libraries yet.'];
  return ['THE PAGES. Run this, and give the user the links it prints, the one after the review first:', pages.serve + ' --detach',
    'They also open from the disk: ' + slash(pages.files[1]) + ' and ' + slash(pages.files[0]) + '. They hold the whole Kavana source: think before sharing them.'];
}
function doneLines(P, S, scope, map, pages) {
  const files = filesWithCode(scope.texts), lines = files.reduce(function (n, f) { return n + linesOfCode(scope.texts[f]); }, 0);
  const kav = Object.keys(P.files).reduce(function (n, f) { return n + linesOfCode(P.files[f]); }, 0);
  const built = S.update && S.update.build;
  // with failures that the user chose to keep, the first line does not say that the code follows
  const L = (built ? [S.open.length ? 'DONE: RECORDED, AND THE CHECK STILL DISAGREES. Do not say that the code follows the Kavana files: see THE CHECK DISAGREES.' : (S.update.confirmed || []).length ? 'DONE: RECORDED. FOR SOME LINES ONLY THE WORD OF THE USER SAYS THAT THE CODE DOES THEM: see SAID BY THE USER.' : 'DONE: THE CHANGED LINES OF THE KAVANA FILES WERE BUILT, AND CHECKED ONE BY ONE.', 'NOT CHECKED: the order between the lines. Read what changed in the code, with `git diff` or against ' + keptName(S.update.keptFirst) + '.', ''].concat(whatChanged(P, S, scope, map), '', builtLines(P, S), notedLines(S), aboveLines(P, S, scope, map))
    : S.update ? ['DONE: THE KAVANA FILES FOLLOW THE CODE AGAIN. No file of the code was changed.', ''].concat(whatChanged(P, S, scope, map), '')
    : ['DONE: THE CODE IS MAPPED TO KAVANA. No file of the code was changed.', '']).concat([
    lines + ' lines of code in ' + files.length + ' files · ' + kav + ' lines of Kavana · ' + placedClauses(map) + ' descriptions with a place · left out: ' + leftShare(scope.texts, map) + '% (style sheets not counted)',
    'the mapping: ' + mapName(P), built ? 'Kavana did not check the protections of this code.\nCopies of all files from before the build, .env and data too, are in .kavana/before-build/. The tool never deletes them: delete them when they are not needed.' : 'Kavana did not build this code and did not check these protections.', ''], pagesLines(pages));
  const part = function (head, items, most) {
    if (!items.length) return;
    L.push('', head + ' (' + items.length + ')');
    items.slice(0, most).forEach(function (x) { L.push('  ' + x); });
    if (most && items.length > most) L.push('  and ' + (items.length - most) + ' more in the mapping');
  };
  const replies = (P.review && P.review.replies) || {};
  part('QUESTIONS', ((P.review && P.review.findings) || []).filter(function (f) { return findingState(P.A, f) === 'open' && !replyOf(replies, f.id); })
    .map(function (f) { return f.id + '  ' + (f.at || '(no place)') + ': ' + hang(f.message + (f.question ? ' ' + f.question : ''), 6); }));
  part('WHAT KAVANA HAS NO WORD FOR', map.gaps.map(function (g) { return oneLine(g.at + ': ' + g.says); }));
  part('LEFT OUT', map.left.map(function (x) { const f = findPlace(scope.texts, x, map.files); return rangeText({ file: x.file, from: f.from, to: f.to }) + '  ' + x.why + '  ' + oneLine(x.says); }), 20);
  const hidden = hiddenLines(scope.texts);
  part('HIDDEN VALUES', hidden.map(function (x) { return oneLine(x.file) + ':' + x.line; }));
  if (hidden.length) L.push('No description was checked against them: they may be secrets, and were hidden from the checker.');
  unreadLines(scope).concat(roleLines(P.A)).forEach(function (x) { L.push(x); });
  part('THE CHECK DISAGREES', S.open);
  return L.concat(['', 'Tell the user all of this in plain words. To go on: change the code and run this again, or ask for a change in the Kavana files.']);
}

// ---------------------------------------------------------------- after the run
// R31: the files whose text changed since the run of this machine while their masked text is that of the mapping: a hidden
// value changed in them, and the mapping does not hold it
function hiddenChanges(P, scope, state) {
  if (!state || !state.shown) return [];
  const now = codeFingerprints(scope.texts), shown = mappedFingerprints(scope.texts), files = P.map.files || {};
  return Object.keys(now).sort().filter(function (f) { return files[f] && state.shown[f] === files[f].code && shown[f] === files[f].code && state.code[f] !== now[f]; });
}
// a call with a mapping and no run under way, when nothing changed since
function doneNothing(P, scope, state) {
  // R40: a mapping that was made before the lines of the files were kept gets them now
  if (Object.keys(P.map.files || {}).some(function (f) { return P.map.files[f].lines === undefined; })) {
    P.mustWrite(P.ignorePaths().concat(recordPaths(P)));
    P.ensureIgnore();
    const map = existingMapping(P.A, scope.texts, mergeRecord(scope.texts, carriedBase(P.A, scope.texts, P.map), emptyAnswer()));
    writeRecord(P, map, {});
    P.map = map;
  }
  // on another machine the words of the mapping are not kept yet: what changes next is compared with them (R53)
  P.mustWrite(P.ignorePaths().concat([P.statePath('built-source.json')]));
  P.ensureIgnore();
  P.refreshTexts();
  const pages = Object.keys(P.A.libs).length ? null : idePages(P);
  if (pages) { P.mustWrite(P.ignorePaths().concat(pages.files)); P.ensureIgnore(); pages.write(); }
  const hidden = hiddenChanges(P, scope, state).map(function (f) { return 'a hidden value changed in ' + oneLine(f) + '; the mapping does not hold it'; });
  out(['DONE: NOTHING CHANGED SINCE THE MAPPING'].concat(hidden, unreadLines(scope), roleLines(P.A), [''], pagesLines(pages)).join('\n'));
}

// ---------------------------------------------------------------- the update run (10.10)
// The Kavana file and line of an address, for a STOP. A clause that is gone has no line.
function kavAt(P, ad) {
  const at = locate(P.A, ad), u = at && P.A.units.find(function (x) { return x.id === unitOfAddress(ad); });
  if (!u) return '(not in the Kavana files)';
  return kavFromRoot(P, at.file) + (u.clauses.some(function (c) { return u.id + '/' + c.key === ad; }) ? ', line ' + lineCol(P.A.files[at.file].text, at.s).line : '');
}
// a range of unitCode, as a STOP says it
function codeWhere(x) { return x.what === 'lost' ? oneLine(x.file) + ' (lost)' : rangeText(x) + (x.what === 'new' ? ' (new)' : ''); }
// a text of several lines on one, for a list
function flatText(t) { return oneLine(maskShapes(String(t).trim().replace(/\s*\n\s*/g, ' · '))); }
// The entry of a unit in a STOP: where it is in the Kavana files, the places given for its code, each of its edits, and
// (R46) what names a unit that the Kavana files took out.
function unitLines(P, scope, got, id, where) {
  const says = function (t) { return t === undefined ? '(what it said is not kept on this machine)' : flatText(t); };
  const u = P.A.units.find(function (x) { return x.id === id; }), gone = got.units.find(function (x) { return x.unit === id; });
  const kav = u ? kavFromRoot(P, u.file) + ', line ' + lineCol(P.A.files[u.file].text, u.s).line : '(taken out)';
  const L = [oneLine(id) + '    ' + kav + (where.length ? '    ' + where.join(', ') : '')];
  if (u) {
    const edits = unitEdits(P.A, P.map, P.texts, id);
    if (edits.reordered) L.push('    the same lines, in another order');
    const taken = edits.list.filter(function (e) { return e.what !== '-'; }).map(function (e) { return e.at; });
    edits.list.forEach(function (e) {
      const key = oneLine(e.at.slice(id.length + 1)) + (/(^|\/)(composition|layout)$/.test(e.at.slice(id.length + 1)) ? ' (its parts)' : '') + (e.what === '-' && taken.indexOf(e.at) >= 0 ? ' (as it was)' : '');
      if (e.moved) L.push('    ' + key + '    moved: ' + says(e.now));
      else if (e.what === '+') L.push('    ' + key + '    new: ' + says(e.now));
      else if (e.what === '-') L.push('    ' + key + '    was:  ' + says(e.was) + '        now:  (taken out)');
      else L.push('    ' + key + '    was:  ' + says(e.was) + '        now:  ' + says(e.now));
    });
    const then = P.map.units[id], who = accessOf(P.A, u);
    if (then && then.who !== undefined && then.who !== who) L.push('    who may use it:    was:  ' + then.who + '        now:  ' + who);
  } else {
    Object.keys(unitWas(P.map, P.texts, id)).forEach(function (ad) { L.push('    ' + oneLine(ad.slice(id.length + 1)) + '    was:  ' + says(P.texts[ad] ? readableText(P.texts[ad].text) : undefined)); });
  }
  if (gone && gone.named.length) L.push('    and what names it: ' + gone.named.map(oneLine).join(', '));
  return L;
}
// R48: a unit changed in the Kavana files and in the code: the user says which side is right, for the whole of it. Each of
// its edits is printed, and the places of its code that changed.
function clashLines(P, scope, got, clash) {
  const faults = orderFaults(P.A, P.map, P.texts, changedUnits(P.A, P.map)).filter(function (f) { return clash.indexOf(f.unit) >= 0; });
  const moved = clash.map(function (id) { return { id: id, at: movedCode(scope.texts, P.map, id) }; }).filter(function (x) { return x.at.length; });
  return clash.reduce(function (L, id) {
    return L.concat(unitLines(P, scope, got, id, unitCode(scope.texts, P.map, id).map(codeWhere).filter(function (x, i, a) { return a.indexOf(x) === i; })), faults.filter(function (f) { return f.unit === id; }).map(function (f) { return '    ORDER: ' + f.why; }), moved.filter(function (x) { return x.id === id; }).map(function (x) { return '    ORDER: lines of the code stand at another place than before: ' + x.at.slice(0, 5).join(', '); }));
  }, ['STOP: THE SAME PLACE CHANGED IN THE KAVANA FILES AND IN THE CODE. Nothing was written.']).concat(['Show the user both sides and ask which is right. Do not choose.',
    'The code is right, the Kavana files follow it:      ' + toolCommand(P, 'next --code')], faults.length || moved.length
    ? ['When the Kavana files are right, the code has to be changed first, outside Kavana, where ORDER stands: no builder is given an order that the tool cannot follow. Then run this again.']
    : ['The Kavana files are right, the code is changed:    ' + toolCommand(P, 'next --source')]);
}
// R53: a change whose order no fingerprint can follow
function notProvenLines(P, scope, got, faults) {
  const units = faults.reduce(function (L, f) { return L.concat(f.unit, f.from || []); }, []).filter(function (id, i, a) { return a.indexOf(id) === i; });
  return units.reduce(function (L, id) {
    return L.concat(unitLines(P, scope, got, id, []), faults.filter(function (f) { return f.unit === id; }).map(function (f) { return '    WHY: ' + f.why; }));
  }, ['STOP: A CHANGE OF THE KAVANA FILES THAT IS NOT BUILT: AN ORDER THAT THE TOOL CANNOT FOLLOW. Nothing was written.']).concat([
    'Tell the user. The way that always works: change the code first, yourself or with an AI, so that it does what the Kavana files say now. Then the code is right, and the Kavana files follow it. Every edit of the parts above gives way to what the code does:', toolCommand(P, 'next --code')],
  faults.some(function (f) { return f.many; }) ? ['Or change one line of a function or a page at a time: put the others back as they were, and run this after each change.'] : [],
  faults.some(function (f) { return /not kept on this machine/.test(f.why); }) ? ['Or put the Kavana files back as they were, run this once so that this machine keeps their words, and make the change again.'] : [],
  ['After the Kavana files were put back or changed, run:', toolCommand(P, 'next')]);
}
// R54: what only the user can say after a build
function confirmLines(P, S) {
  const list = S.update.confirm, none = (S.update.report && S.update.report.none) || {};
  return ['STOP: THE TOOL CANNOT SEE THAT THE CODE FOLLOWS THESE DESCRIPTIONS (' + list.length + '). Nothing is recorded yet.'].concat(
    list.reduce(function (L, x) { return L.concat('  ' + oneLine(x.at) + ': ' + x.why, none[x.at] !== undefined ? ['      the builder says: ' + oneLine(none[x.at])] : []); }, []), [
      'Show the user each of these, with what the code does now, and ask whether the code does it. Do not decide it yourself, and do not take the word of the builder for it.',
      'Only when the user says that it does all of them, run:', toolCommand(P, 'next --ok'),
      'When it does not: put the files of the code back as the user wants them (as they were, they are in ' + keptName(S.update.keptFirst) + '), delete .kavana/reverse.json, change the code first, and then run /kavana:reverse.']);
}
// what the lines show of the build so far, against the code before the first builder. Fills update.confirm with what the
// user has not answered yet, and returns what stands in the wrong order.
function lookAtBuild(P, S, now, clauses) {
  const up = S.update, start = copiedTexts(P, 'at-start', up.startFiles);
  const got = buildShows(P.A, P.map, P.texts, up.build, start, now, function (ad) { const c = clauses[ad]; return (Array.isArray(c) ? c : (c && c.places) || []).filter(function (p) { return p.error === undefined; }); });
  const said = (up.confirmed || []).filter(function (x) { return got.silent.some(function (y) { return y.at === x.at && y.why === x.why; }); });
  up.confirmed = said;
  up.confirm = got.silent.filter(function (x) { return !said.some(function (y) { return y.at === x.at; }); });
  if (!up.confirm.length) delete up.confirm;
  return got.order;
}
function tooMuchChanged(P, size) {
  return ['STOP: TOO MUCH CHANGED FOR ONE UPDATE. Nothing was written.', size + ' lines under CHANGED, LOST and NEW CODE, and one update takes at most 1,500.',
    'Tell the user. To map the code anew, delete .kavana/reverse.json and ' + mapName(P) + ', and run this again; the Kavana files stay and are completed.'];
}
// The lists of the request: the places of the mapping that changed or are lost, under their addresses at the start of the
// run, and the code that no place holds. drop: the descriptions that are gone, whose code is new code now.
function updateItems(P, scope, before, drop, moved) {
  const order = { changed: 0, lost: 1, 'new': 2 };
  return placesSince(scope.texts, P.map, drop).items.filter(function (x) { return x.what === 'new' || !drop[x.at]; }).map(function (x) {
    if (x.what === 'new') return x;
    const at = moved[x.at] || x.at;
    return Object.assign({}, x, { at: at, says: readableText(before[at] || '') });
  }).sort(function (a, b) { return order[a.what] - order[b.what]; });
}
// R48: with --code every place of a unit of a clash goes to the mapper, also those that did not change: the unit is
// described anew from its code. Its places go under the unit alone, for which description they were is not known.
function redoItems(P, scope, redo, items) {
  const own = redo.reduce(function (got, id) { return got.concat(unitPlaces(scope, P.map, id)); }, []);
  // new code within the code of such a unit is read there
  return items.filter(function (x) {
    if (x.what !== 'new') return redo.indexOf(unitOfAddress(x.at)) < 0;
    return !own.some(function (y) { return y.file === x.file && y.from <= x.from && y.to >= x.to; });
  }).concat(own);
}
// the places of a unit of a record, as items of a list
function unitPlaces(scope, record, id) {
  const spans = [];
  Object.keys(record.clauses).forEach(function (ad) {
    if (unitOfAddress(ad) !== id) return;
    (record.clauses[ad].places || []).forEach(function (p) {
      const f = findPlace(scope.texts, p, record.files);
      if (f.state !== 'lost') spans.push({ file: p.file, from: f.from, to: f.to });
    });
  });
  return joinRanges(spans, true).map(function (s) { return { what: 'redo', unit: id, file: s.file, from: s.from, to: s.to }; });
}
// the files of the lists of an update that are there
function filesOfItems(scope, items) {
  return items.map(function (x) { return x.file; }).filter(function (f, i, a) { return a.indexOf(f) === i && Object.prototype.hasOwnProperty.call(scope.texts, f); }).sort();
}
// for questions 2 and 3 of the check, the lines of the lists that are there
function lookOfItems(items) { return items.filter(function (x) { return x.what !== 'lost'; }).map(function (x) { return { file: x.file, from: x.from, to: x.to }; }); }
// The state of an update run: one slice named update with all Kavana files. got: changesOf. "checked" starts with every
// description that is the same on both sides, and R41: its key holds its files as the mapping saw them.
function updateState(P, scope, got, items, drop, moved, before, side) {
  const S = newReverseState(scope);
  S.outline.done = true;
  S.slices = [{ name: 'update', kav: Object.keys(P.files).sort().map(function (n) { return kavFromRoot(P, n); }), code: filesOfItems(scope, items) }];
  S.maps.update = { fails: 0, done: !items.length };
  S.update = { phase: items.length ? 'map' : 'tool', source: got.source, code: items, also: [], before: before, moved: moved, gone: Object.keys(drop), rounds: 0,
    units: unitsSaid(P.A), reasons: nameMap(), wrong: [], side: side, again: side === 'code' ? got.units.map(function (u) { return u.unit; }) : [], reviewed: reviewSeen(P.A) };
  const record = mergeRecord(scope.texts, carriedBase(P.A, scope.texts, P.map), emptyAnswer());
  const listed = nameMap();
  got.source.forEach(function (s) { listed[s.at] = true; });
  items.forEach(function (x) { if (x.at !== undefined) listed[x.at] = true; });
  const keys = mappedKeys(scope.texts, P.map.files), mapped = nameMap();
  Object.keys(P.map.clauses).forEach(function (ad) { const id = unitOfAddress(ad); mapped[id] = (mapped[id] || []).concat(P.map.clauses[ad].places || []); });
  checkedClauses(P.A, record).forEach(function (x) { if (!listed[x.ad]) S.checked[x.ad] = checkedKey(P.A, x.u, x.c, record.clauses[x.ad] || [], keys, mapped[x.u.id]); });
  record.left.forEach(function (x) { S.checked[leftKey(x)] = true; });
  S.check = { rounds: 0, slices: nameMap() };
  S.check.slices.update = { asked: true, tries: 0, look: lookOfItems(items), fail: [] };
  return S;
}
// A call with a mapping and no run under way: the run is done, or was done on another machine. Returns { nothing: true },
// { stop: the lines to print }, or { S: the state of the update run }. Nothing is written here. side: what --code or --source
// say of a unit that changed on both sides, '' for neither. again: the run starts anew, with that side.
function startUpdate(P, scope, side, again) {
  const errors = stageOneLines(P);
  if (errors.length) return { stop: ['STOP: THE KAVANA FILES HAVE ERRORS. Nothing was written.'].concat(errors, ['Tell the user. Put them right, then run:', toolCommand(P, 'next')]) };
  const got = changesOf(P.A, scope.texts, P.map, P.texts);
  // R48: the units in which the Kavana files changed, and of those the ones whose code changed too
  const changed = changedUnits(P.A, P.map), clash = clashUnits(P.A, scope.texts, P.map, changed, got.units);
  // R53: where the order cannot be followed, only the code can lead, and the user has seen all of these before --code
  const faults = orderFaults(P.A, P.map, P.texts, changed);
  if (side !== 'source' && (side || clash.length)) faults.forEach(function (f) { [f.unit].concat(f.from || []).forEach(function (id) { if (clash.indexOf(id) < 0) clash.push(id); }); });
  if (side && !again && !clash.length && !(side === 'source' && faults.length)) fail('--' + side + ' says which side is right where one place changed in the Kavana files and in the code, and no place did. Nothing was done. Run  kavana next  without it.');
  // R41: nothing changed only when every file holds what it held, blank lines, clean imports and hidden values aside
  if (!got.source.length && !changed.length && !got.touched && !realChanges(scope.texts, P.map.files).length) return { nothing: true };
  if (clash.length && !side) return { stop: clashLines(P, scope, got, clash) };
  // road a: the Kavana files are right, so the code follows them. --code gives the units of a clash to the mapper.
  const build = changed.filter(function (x) { return !(side === 'code' && clash.indexOf(x.unit) >= 0); });
  if (side === 'source' && clash.some(function (id) { return movedCode(scope.texts, P.map, id).length; })) return { stop: clashLines(P, scope, got, clash) };
  if (side !== 'code' && faults.length) return { stop: notProvenLines(P, scope, got, faults) };
  const built = nameMap();
  build.forEach(function (x) { built[x.unit] = true; });
  // the descriptions that are gone give their code up to be described anew, but those that the builder takes out
  const drop = nameMap(), before = declaredTexts(P.A), moved = nameMap();
  got.source.forEach(function (s) { if (s.what === '-' && !built[unitOfAddress(s.at)]) drop[s.at] = true; });
  [got.carried.moved, got.carried.like].forEach(function (pairs) { Object.keys(pairs).forEach(function (was) { if (pairs[was] !== was) moved[was] = pairs[was]; }); });
  // the builder has the units that are built
  let items = updateItems(P, scope, before, drop, moved).filter(function (x) { return x.what === 'new' || !built[unitOfAddress(x.at)]; });
  const redo = side === 'code' ? clash.filter(function (id) { return P.A.units.some(function (u) { return u.id === id; }); }) : [];
  items = redoItems(P, scope, redo, items);
  if (updateSize(items) > UPDATE_LINES) return { stop: tooMuchChanged(P, updateSize(items)) };
  const S = updateState(P, scope, got, items, drop, moved, before, side);
  if (side === 'code') {
    Object.assign(S.update, { redo: redo, gaveWay: redo.map(function (id) {
      return { unit: id, says: unitNow(P.A, id).map(function (x) { return { key: oneLine(x.c.key), text: flatText(readableText(x.c.text)) }; }) };
    }) });
    // R46: what the Kavana files took out is described again where some of its code is still there
    // but not what goes on under another name
    const renamed = faults.reduce(function (L, f) { return L.concat(changed.some(function (x) { return x.unit === f.unit && x.what === '+'; }) ? f.from || [] : []); }, []);
    S.update.again = got.units.map(function (u) { return u.unit; }).filter(function (id) {
      if (renamed.indexOf(id) >= 0) return false;
      return Object.keys(P.map.clauses).some(function (ad) {
        return unitOfAddress(ad) === id && (P.map.clauses[ad].places || []).some(function (p) { return findPlace(scope.texts, p, P.map.files).state !== 'lost'; });
      });
    });
  }
  // every description of a unit that is built or described anew is asked in question 1
  build.filter(function (x) { return x.what !== '-'; }).map(function (x) { return x.unit; }).concat(redo).forEach(function (id) {
    unitNow(P.A, id).forEach(function (x) { delete S.checked[x.ad]; });
  });
  if (build.length) {
    Object.assign(S.update, { phase: 'review', build: build, side: side, clash: clash, pending: items, work: false, base: 'at-start', round: 0, back: [], fails: 0, runs: 0,
      built: null, report: null, touched: [], commands: (P.settings.commands || []).slice() });
    S.maps.update = { fails: 0, done: true };
  }
  return { S: S };
}
// --ok in an update run: the lists are made anew from the code as it is, and the mapper is asked again. Returns the lines of
// a STOP when too much changed now, else null. Nothing is written here.
function takeUpdateCode(P, S, scope, changes, run) {
  S.code = codeFingerprints(scope.texts);
  const drop = nameMap(), built = S.update.build && S.update.built;
  S.update.gone.forEach(function (ad) { drop[ad] = true; });
  let items = built ? builtItems(P, scope, S.update) : updateItems(P, scope, S.update.before, drop, S.update.moved);
  if (!built && S.update.redo) items = redoItems(P, scope, S.update.redo, items);
  S.update.code = items;
  if (updateSize(items) > UPDATE_LINES) return tooMuchChanged(P, updateSize(items));
  S.slices[0].code = filesOfItems(scope, items);
  const step = S.maps.update || (S.maps.update = { fails: 0, done: false }), answer = mapPath(P, 'update', '.json'), last = mapPath(P, 'update', '.last.json');
  const unread = !step.done && fs.existsSync(answer), answered = unread || fs.existsSync(last);
  if (unread) { run.old.update = true; run.renames.push([answer, last]); }
  step.done = !answered && !items.length;
  if (answered) step.back = ['the code of ' + changes.map(function (c) { return oneLine(c.file); }).join(', ') + ' changed since that answer: take every line number from the files as they are now'];
  S.update.phase = step.done ? 'tool' : 'map';
  (S.check || (S.check = { rounds: 0, slices: nameMap() })).slices.update = { asked: true, tries: 0, look: lookOfItems(items), fail: [] };
  S.open = [];
  if (fs.existsSync(checkPath(P, 'update', '.txt'))) run.removes.push(checkPath(P, 'update', '.txt'));
  return null;
}

// ---------------------------------------------------------------- kavana verify --sheets: the sheets of every place
// One sheet for each Kavana file, made as in step 6 and with all places, checked or not, for the check agent. No state
// changes, and nothing but the sheets is written. R35: only for a mapping that passes kavana verify.
function writeSheets(P, opts) {
  const record = placesToCheck(P), scope = codeInScope(P), report = reportMapping(P, record, scope);
  if (!report.ok) return printMapping(report, opts.json);
  const state = readReverseState(P), range = function (p, ad) { return placeRange(scope, p, ad, record.files); };
  const clauses = checkedClauses(P.A, record);
  const sheets = Object.keys(P.files).sort().map(function (name) {
    const places = clauses.filter(function (x) { return x.u.file === name; }).map(function (x) { return { ad: x.ad, u: x.u, c: x.c, at: (record.clauses[x.ad] || []).map(function (p) { return range(p, x.ad); }) }; });
    return { name: name, kav: kavFromRoot(P, name), places: places, left: [], rest: [] };
  }).filter(function (x) { return x.places.length; });
  const slices = state ? state.slices : [];
  const spansOf = function (kav) { const s = slices.find(function (x) { return x.kav.indexOf(kav) >= 0; }); return s ? sliceSpans(scope.texts, s.code) : []; };
  // each entry of "left" on one sheet: that of the slice that holds its lines, or one with a place in its file
  const overlaps = function (a, b) { return a.file === b.file && a.from <= b.to && a.to >= b.from; };
  const left = record.left.map(function (x) { return Object.assign(range(x, 'left'), { why: x.why, says: x.says }); });
  left.forEach(function (l) {
    const to = sheets.find(function (x) { return spansOf(x.kav).some(function (s) { return overlaps(s, l); }); })
      || sheets.find(function (x) { return x.places.some(function (p) { return p.at.some(function (r) { return r.file === l.file; }); }); }) || sheets[0];
    if (to) to.left.push(l);
  });
  // the lines of a slice that no description and no entry of left holds are shown on its first sheet, for question 2
  const held = nameMap();
  const hold = function (r) { for (let n = r.from; n <= r.to; n++) held[r.file + ':' + n] = true; };
  clauses.forEach(function (x) { (record.clauses[x.ad] || []).forEach(function (p) { hold(range(p, x.ad)); }); });
  left.forEach(hold);
  slices.forEach(function (s) {
    const sheet = sheets.find(function (x) { return s.kav.indexOf(x.kav) >= 0; });
    if (!sheet) return;
    sliceSpans(scope.texts, s.code).forEach(function (r) {
      const all = splitLines(scope.texts[r.file]);
      for (let n = r.from; n <= r.to; n++) {
        if (held[r.file + ':' + n]) continue;
        let to = n;
        while (to < r.to && !held[r.file + ':' + (to + 1)]) to++;
        if (all.slice(n - 1, to).join('').trim()) sheet.rest.push({ file: r.file, from: n, to: to });
        n = to;
      }
    });
  });
  // the name of a sheet is the name of its Kavana file, with the .kav: no name of a slice has a dot, so the files of a
  // run under way are not touched
  const taken = nameMap(), dir = path.join(reverseDir(P), 'check');
  sheets.forEach(function (x) {
    const base = x.name.replace(/[^\p{L}\p{N}_.-]+/gu, '-');
    let n = base;
    for (let i = 2; taken[n.toLowerCase()]; i++) n = base + '-' + i;
    taken[n.toLowerCase()] = true;
    x.title = n; x.file = checkPath(P, n, '.md'); x.answer = checkPath(P, n, '.txt');
  });
  // the sheets of an earlier call go, with what was answered
  const gone = (isFolder(dir) ? fs.readdirSync(dir).filter(function (n) { return /\.kav(-\d+)?\.(md|txt)$/i.test(n); }).map(function (n) { return path.join(dir, n); }) : []);
  P.mustWrite(P.ignorePaths().concat(gone, sheets.map(function (x) { return x.file; }), sheets.map(function (x) { return x.answer; })));
  P.ensureIgnore();
  gone.forEach(function (f) { fs.rmSync(f, { force: true }); });
  sheets.forEach(function (x) {
    const code = x.places.reduce(function (all, p) { return all.concat(p.at); }, x.left.concat(x.rest));
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(x.file, checkSheetText(P.A, scope.texts, { name: x.title, answer: slash(x.answer), places: x.places, left: x.left, look: 'all', code: code }), 'utf8');
  });
  sheets.forEach(function (x) { out('sheet: ' + slash(x.file)); });
  if (!sheets.length) out('nothing to check: no description of a Kavana file has a place or words');
}

// ---------------------------------------------------------------- road a: the code follows the Kavana files (U2 to U4)
// One builder changes the code where the Kavana files changed. The tool writes none of it (R17): it keeps the code as it
// was, fences in what the builder changed, and then runs the rest of the update.
const BUILDER_TRIES = 3, CHECK_RUNS = 2;
function buildPath(P, name) { return path.join(reverseDir(P), name); }
// What is copied before a builder besides the code, to put it back from: what stands in the folder of the Kavana files,
// kavana.json, and the code under "leave". Each by its path from the folder of the project.
function guardedFiles(P) {
  const root = path.resolve(P.root), res = nameMap();
  const walk = function (at, codeOnly) {
    let st;
    try { st = fs.lstatSync(at); } catch (e) { if (e.code === 'ENOENT') return; throw e; }
    if (st.isDirectory()) {
      if (at === root || (path.basename(at)[0] !== '.' && NOT_DESCRIBED.indexOf(path.basename(at)) < 0)) fs.readdirSync(at).forEach(function (n) { walk(path.join(at, n), codeOnly); });
      return;
    }
    const rel = slash(path.relative(root, at));
    if (st.isFile() && st.size <= BIG_FILE && (!codeOnly || fileKind(rel) === 'code')) res[rel] = true;
  };
  walk(P.srcDir, false);
  (P.settings.leave || []).forEach(function (x) {
    const r = slash(x).replace(/^(\.?\/)+|\/+$/g, '');
    if (r && r.split('/').indexOf('..') < 0) walk(path.join(root, r), true);
  });
  if (fs.existsSync(path.join(root, 'kavana.json'))) res['kavana.json'] = true;
  return Object.keys(res).sort();
}
// R55: what a builder could damage and nobody else could bring back: every file that is watched, the code too, as it is.
// Each copy goes into a new folder, .kavana/before-build/<n>/, that the tool never writes again and never deletes, and no
// file is put back by the tool: it cannot know whether the builder, the user or a running program changed it.
const KEPT_BYTES = 500e6;
function keptDir(P, n) { return path.join(P.stateDir, 'before-build', n); }
function keptName(n) { return '.kavana/before-build/' + n + '/'; }
function keptPath(P, n, f) { return path.join(keptDir(P, n), f.replace(/(^|\/)\.git\//g, '$1dot-git/')); }
function nextKept(P) {
  let names = [];
  try { names = fs.readdirSync(path.join(P.stateDir, 'before-build')); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  return String(names.reduce(function (n, x) { return /^\d+$/.test(x) ? Math.max(n, +x) : n; }, 0) + 1);
}
// Copies the files into the new folder n. A folder that is there already is never written into.
function writeKept(P, n, files) {
  fs.mkdirSync(path.dirname(keptDir(P, n)), { recursive: true });
  fs.mkdirSync(keptDir(P, n));
  files.forEach(function (f) { copyWhole(path.join(P.root, f), keptPath(P, n, f)); });
}
// What was sent back to a builder may hold work of the user, who wrote it while the build was open, and nothing tells whose a
// line is. So all files are copied before each SENT BACK, and what a copy holds and the code does not hold any more is told
// at every STOP and at DONE: lines that were written after the build began, and lines that were taken out and are back.
function sentBackLines(P, up) {
  if (!up || !(up.copies || []).length) return [];
  const read = function (n, f) { try { return codeText(fs.readFileSync(n ? keptPath(P, n, f) : path.join(P.root, f))).text || ''; } catch (e) { return null; } };
  const count = function (t) { const m = new Map(); splitLines(t || '').forEach(function (x) { const k = x.trim(); if (k) m.set(k, (m.get(k) || 0) + 1); }); return m; };
  const L = ['SENT BACK TO THE BUILDER, WHO MAY HAVE CHANGED OR TAKEN OUT WHAT IT DID NOT WRITE. All files as they were before that: ' + up.copies.map(function (c) { return keptName(c.n); }).join(', ')];
  const list = [];
  up.copies.forEach(function (c) {
    c.said.forEach(function (x) { if (list.indexOf(x) < 0) list.push(x); });
  });
  if (list.length) L.push('What the tool sent back as no part of the change:', ...list.slice(0, 30).map(function (x) { return '  ' + x; }), ...(list.length > 30 ? ['  and ' + (list.length - 30) + ' more'] : []));
  const lost = [], seen = nameMap();
  up.copies.forEach(function (c) {
    c.files.forEach(function (f) {
      const then = read(c.n, f), start = count(read(up.keptFirst, f)), now = count(read('', f)), held = count(then);
      const tell = function (sign, k) { const id = f + sign + k; if (!seen[id]) { seen[id] = true; lost.push('  ' + sign + ' ' + oneLine(f) + ': ' + oneLine(maskShapes(k)) + '   (' + keptName(c.n) + ')'); } };
      if (then === null) return;
      held.forEach(function (n, k) { if (n > (start.get(k) || 0) && (now.get(k) || 0) < n) tell('+', k); });
      start.forEach(function (n, k) { if ((held.get(k) || 0) < n && (now.get(k) || 0) > (held.get(k) || 0)) tell('-', k); });
    });
  });
  if (lost.length) L.push('Lines that were added (+) or taken out (-) while the build was open, and are not so any more:', ...lost.slice(0, 40), ...(lost.length > 40 ? ['  and ' + (lost.length - 40) + ' more: compare the folders'] : []));
  L.push('Show the user this list and ask whether any of it was theirs. If so, it is in the copy: put it back after the build, only when they want it.');
  return L;
}
// a STOP of a run whose builder was sent something back says so
function withSentBack(P, up, text) {
  const L = /^STOP: /.test(text) ? sentBackLines(P, up) : [];
  return L.length ? text + '\n\n' + L.join('\n') : text;
}
// Returns { files }, or { stop } when not all of them can be kept.
function filesToKeep(P) {
  const root = path.resolve(P.root), files = [], bad = [], sizes = [];
  const marks = projectMarks(P);
  Object.keys(marks).sort().forEach(function (f) {
    if (f.indexOf('.kavana/') === 0 || marks[f].indexOf('link ') === 0 || marks[f] === 'other') return;
    const full = path.join(root, f);
    try { fs.accessSync(full, fs.constants.R_OK); sizes.push({ file: f, size: fs.statSync(full).size }); files.push(f); } catch (e) { bad.push(oneLine(f) + '   (' + e.code + ')'); }
  });
  Object.keys(marks).forEach(function (f) { if (marks[f].indexOf('unreadable ') === 0 && !bad.some(function (x) { return x.indexOf(oneLine(f) + '   (') === 0; })) bad.push(oneLine(f) + '   (' + marks[f].slice(11) + ')'); });
  if (bad.length) return { stop: ['STOP: SOME FILES CANNOT BE COPIED, SO NO BUILDER WAS STARTED'].concat(bad.slice(0, 30), ['A copy of every file is kept before a builder works. Tell the user: let these files be read, or move them out of this folder, and run:', toolCommand(P, 'next')]) };
  const total = sizes.reduce(function (n, x) { return n + x.size; }, 0);
  if (total > KEPT_BYTES) {
    return { stop: ['STOP: TOO MUCH TO KEEP A COPY OF, SO NO BUILDER WAS STARTED', Math.round(total / 1e6) + ' MB of files, and at most ' + KEPT_BYTES / 1e6 + ' MB are copied before a builder works. The largest:']
      .concat(sizes.sort(function (a, b) { return b.size - a.size; }).slice(0, 10).map(function (x) { return '  ' + oneLine(x.file) + '   ' + Math.round(x.size / 1e6) + ' MB'; }),
        ['Tell the user: move what is large out of this folder for the time of the build, or change the code first and then run /kavana:reverse. Then run:', toolCommand(P, 'next')]) };
  }
  return { files: files };
}
// a file with the time and the rights that it had, so that its mark is the same
function copyWhole(from, to) {
  const st = fs.statSync(from);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
  fs.chmodSync(to, st.mode);
  fs.utimesSync(to, st.atimeMs / 1000, st.mtimeMs / 1000);
}
// the texts of the code as a copy of the run holds them
function copiedTexts(P, name, files) {
  const res = nameMap();
  files.forEach(function (f) {
    const at = path.join(buildPath(P, name), f);
    if (!fs.existsSync(at)) fail('the copy ' + slash(at) + ' is gone, and without it the work of the builder cannot be looked at. Put your code back as you want it, delete .kavana/reverse.json, and run  kavana next  again. Nothing was done.');
    res[f] = codeText(fs.readFileSync(at)).text || '';
  });
  return res;
}
// R48: the descriptions of the units that are built, as they are now: { address: { ad, u, c } }
function builtNow(P, S) {
  const res = nameMap();
  S.update.build.forEach(function (x) { if (x.what !== '-') unitNow(P.A, x.unit).forEach(function (y) { res[y.ad] = y; }); });
  return res;
}
// the descriptions of a unit that is built whose report has a line: those that need a place, or where none of them needs
// one, those that changed
// Code that no description and no entry of "left" held was new since the mapping: the lines of it that the builder
// changed or took out. Only --source and lost code let it, and DONE names them.
function openGone(was, base, align) {
  return openSpans(was, base).reduce(function (got, s) {
    const at = align[s.file];
    if (!at) return got;
    const lines = splitLines(was[s.file]), masked = maskedLines(s.file, was[s.file]);
    for (let i = s.from - 1; i < s.to; i++) if (at[i] < 0 && lines[i].trim()) got.push({ file: s.file, line: i + 1, text: maskShapes(masked[i]) });
    return got;
  }, []);
}
function neededOf(P, unit) {
  const now = unitNow(P.A, unit), need = now.filter(function (x) { return needsPlace(x.u, x.c); });
  if (need.length) return need.map(function (x) { return x.ad; });
  const changed = unitEdits(P.A, P.map, P.texts, unit).list.filter(function (e) { return e.what !== '-'; }).map(function (e) { return e.at; });
  return changed.length ? changed : now.map(function (x) { return x.ad; });
}
// the address that a description of now has in the record that the builder started from
function baseAddress(S, ad) {
  if (S.update.round) return ad;
  const was = Object.keys(S.update.moved).find(function (k) { return S.update.moved[k] === ad; });
  return was === undefined ? ad : was;
}
// where a place of the base of a builder stands: in was, the code as the builder found it, or with align after it
function placeSpan(base, was, align, p) {
  const f = findPlace(was, p, base.files);
  return f.state === 'lost' ? null : movedSpan(was, align, { file: p.file, from: f.from, to: f.to });
}
function placesAt(base, was, align, ad) {
  return ((base.clauses[ad] && base.clauses[ad].places) || []).map(function (p) { return placeSpan(base, was, align, p); }).filter(Boolean);
}
// The descriptions that share a file with the units that are built, or with the files of extra, and are not theirs:
// { address now: [spans] }. Also those that the builder changed before, or that a check named.
function staysOf(P, S, was, align, extra) {
  const up = S.update, base = up.built || P.map, all = clausesOf(P.A), units = nameMap(), files = nameMap(), listed = nameMap(), res = nameMap();
  up.build.forEach(function (x) { units[x.unit] = true; });
  Object.keys(base.clauses).forEach(function (ad) { if (units[unitOfAddress(ad)]) placesAt(base, was, align, ad).forEach(function (r) { files[r.file] = true; }); });
  (extra || []).forEach(function (f) { files[f] = true; });
  Object.keys((up.report && up.report.also) || {}).concat(up.extra || []).forEach(function (ad) { listed[ad] = true; });
  Object.keys(all).forEach(function (ad) {
    if (units[unitOfAddress(ad)] || all[ad].c.derived || isMadeList(ad)) return;
    const at = placesAt(base, was, align, baseAddress(S, ad));
    if (listed[ad] || at.some(function (r) { return files[r.file]; })) res[ad] = at;
  });
  return res;
}
// U3, R48: the work order. was: the code as the builder found it; align: how its lines stand now (fenceCode).
function builderOrder(P, S, scope, was, align) {
  const up = S.update, base = up.built || P.map;
  const says = function (text) { const s = Array.from(oneLine(maskShapes(readableText(text || '')))); return s.length > 200 ? s.slice(0, 200).join('') + '...' : s.join(''); };
  const ranges = function (spans) { return joinRanges(spans, true).map(rangeText).join(', '); };
  const pending = nameMap();
  up.pending.forEach(function (x) { if (x.at !== undefined) pending[x.at] = true; });
  const units = up.build.map(function (x) {
    const old = unitWas(P.map, P.texts, x.unit), own = nameMap(), wide = nameMap(), res = { what: x.what, unit: x.unit };
    Object.keys(base.clauses).forEach(function (ad) {
      if (unitOfAddress(ad) !== x.unit) return;
      own[ad] = true;
      if (up.clash.indexOf(x.unit) >= 0) wide[ad] = true;
    });
    const code = joinRanges(workSpans(was, base, own, wide).map(function (s) { return movedSpan(was, align, s); }).filter(Boolean), true).map(rangeText).join(', ');
    if (x.what !== '-') {
      const need = nameMap(), asBefore = nameMap(), texts = nameMap(), now = unitNow(P.A, x.unit);
      neededOf(P, x.unit).forEach(function (ad) { need[ad] = true; });
      now.forEach(function (y) { texts[y.ad] = { print: y.c.hash, text: y.c.text }; });
      const same = pairClauses(old, texts).words;
      Object.keys(same).forEach(function (w) { asBefore[same[w]] = w; });
      res.now = now.map(function (y) {
        const entry = { at: y.ad, lines: sheetPlaceLines(P.A, y.u, y.c).slice(1).map(maskShapes), need: !!need[y.ad] };
        if (asBefore[y.ad] !== undefined) entry.before = ranges(placesAt(base, was, align, up.built ? y.ad : asBefore[y.ad]));
        else if (up.built && placesAt(base, was, align, y.ad).length) entry.built = ranges(placesAt(base, was, align, y.ad));
        return entry;
      });
      res.reordered = x.what === '~' && unitEdits(P.A, P.map, P.texts, x.unit).reordered;
    }
    if (x.what !== '+') {
      res.was = Object.keys(old).reduce(function (L, ad) {
        const key = ad.slice(x.unit.length + 1).replace(/(:\d+)?(#\d+)?$/, '').replace(/^((?:[\w$]+\/)?when):.*$/, '$1');
        const text = old[ad].text === undefined ? '(what it said is not kept on this machine)' : maskShapes(readableText(old[ad].text)).trim();
        return L.concat(hang(oneLine(key) + '   ' + text, 4).split('\n'));
      }, []);
      const then = P.map.units[x.unit];
      if (then && then.who !== undefined) res.was.push('who may use it: ' + then.who);
    }
    if (x.what === '-') res.code = code ? code + '        take this code out, unless another description needs it' : 'none of its own: take out what only it needs';
    else res.code = code || (x.what === '+' && !up.round ? 'nothing of this unit is written yet' : 'none of it is there now');
    return res;
  });
  const all = clausesOf(P.A), stays = staysOf(P, S, was, align);
  const lines = Object.keys(stays).map(function (ad) {
    return { at: ad, where: ranges(stays[ad]) || 'no code of its own', says: says(all[ad].c.text) + (pending[ad] ? '    (its code changed after it was described: keep what the code does now)' : '') };
  });
  return buildOrderText({ root: slash(P.root), report: slash(buildPath(P, 'build.txt')), units: units, stays: lines, back: up.back });
}
// how many descriptions changed in the units that are built
function changedCount(P, build) {
  return build.reduce(function (n, x) {
    if (x.what === '-') {
      const placed = Object.keys(unitWas(P.map, null, x.unit)).filter(function (ad) { return (P.map.clauses[ad].places || []).length; }).length;
      return n + (placed || 1);
    }
    const edits = unitEdits(P.A, P.map, P.texts, x.unit).list.filter(function (e) { return e.what !== '-' || (P.map.clauses[e.at].places || []).length; }).length;
    return n + (edits || 1);
  }, 0);
}
// the step of the builder
function buildStep(P, S, scope, run) {
  const up = S.update, n = changedCount(P, up.build);
  run.agents.push(buildPath(P, 'build.txt'));
  Object.keys(scope.texts).forEach(function (f) { run.agents.push(path.join(P.root, f)); });
  const first = !up.told;
  up.told = true;
  return silentAgents(P, S, ['build']) || ['STEP: BUILD   (' + n + ' changed description' + (n === 1 ? '' : 's') + ', one builder)'].concat(
    first ? ['FOR THE USER: Commit your work first: the builder changes files of this project.'] : [],
    up.commands.length ? [(checksApproved(realPath(P.root), up.commands) ? 'After the build the session runs: ' : 'After the build, once the user approves them on this computer, the session runs: ') + up.commands.map(oneLine).join(' · ')] : [], reverseNotes(P), [
      'Start the agent kavana-builder-existing. Give it exactly this line and nothing else:', '', 'work: ' + slash(buildPath(P, 'build.md')), '',
      'It changes the code, writes its report and replies with the word done. Change no file of the project while it works, and do not read the report yourself. Then run:', toolCommand(P, 'next')]);
}
// a builder starts: what the files are is copied first, and R50: every file of the project is marked
function startBuild(P, S, scope, run) {
  const up = S.update;
  up.files = Object.keys(scope.texts).sort();
  if (up.base === 'at-start') up.startFiles = up.files;
  up.guard = guardedFiles(P);
  const keep = filesToKeep(P);
  if (keep.stop) return keep.stop;
  up.kept = keep.files;
  up.keptIn = nextKept(P);
  // the copy before a later builder of the same run holds what the user may have written too
  if (!up.keptFirst) up.keptFirst = up.keptIn;
  else up.copies = (up.copies || []).concat({ n: up.keptIn, files: up.files, said: [] });
  delete up.keptLast;
  delete up.other;
  run.kept = { n: up.keptIn, files: keep.files };
  run.copies = { dir: buildPath(P, up.base), files: up.files.concat(up.guard) };
  up.work = true;
  delete up.reorder;
  run.texts.push({ file: buildPath(P, 'build.md'), text: builderOrder(P, S, scope, scope.texts, nameMap()) });
  run.marks = true;
  return buildStep(P, S, scope, run);
}
// a new builder after a build that passed the fence: for what the check or the checks of the project found
function builderRound(P, S, scope, run, back, extra) {
  const up = S.update;
  Object.assign(up, { phase: 'build', work: false, base: 'baseline', back: back, extra: extra, fails: 0 });
  return startBuild(P, S, scope, run);
}
function builderStop(P, S) {
  const up = S.update, kept = keptName(up.keptIn);
  return [up.broke === 'order' ? 'STOP: THE BUILDER DID NOT BUILD THE ORDER OF THE KAVANA FILES' : up.broke === 'report' ? 'STOP: THE BUILDER\'S REPORT COULD NOT BE USED, THREE TIMES' : 'STOP: THE BUILDER CHANGED CODE THAT IS NOT PART OF THIS CHANGE'].concat(up.back, [
    'The files as they were are in ' + kept + '; nothing was put back.', '',
    'Tell the user. To give the builder three more tries, run:', toolCommand(P, 'next --retry'),
    'To give up, put back what you do not want, for example with git, and delete .kavana/reverse.json.']);
}
// R50: while a build step waits, every file of the project is compared first. Only the files of code that are read may
// differ, and those go through the fence. Returns the lines of a STOP, or null. The tool puts nothing back: the user may have
// made the change, or a program that runs. accept: after --retry, the files that the last STOP named stay as they are, but
// not what the build is made from: kavana.json, the Kavana files and what the tool keeps.
function builderForeign(P, S, scope, accept) {
  const up = S.update;
  if (!up.marks) return null;
  const code = nameMap(), src = slash(path.relative(path.resolve(P.root), P.srcDir)) + '/';
  const fixed = function (f) { return f === 'kavana.json' || f.indexOf(src) === 0 || (f.indexOf('.kavana/') === 0 && f.indexOf('.kavana/before-build/') !== 0); };
  up.files.forEach(function (f) { code[f] = true; });
  Object.keys(scope.texts).forEach(function (f) { code[f] = true; });
  // code that was new when something was sent back, and is gone now
  (up.copies || []).forEach(function (c) { c.files.forEach(function (f) { code[f] = true; }); });
  const here = projectMarks(P);
  const note = function (list) { if (list.length) up.noted = (up.noted || []).concat(list).filter(function (x, i, a) { return a.indexOf(x) === i; }); };
  if (accept) {
    (up.other || []).filter(function (f) { return !fixed(f) && !code[f] && up.marks[f] !== here[f]; }).forEach(function (f) {
      note([oneLine(f)]);
      if (here[f] === undefined) delete up.marks[f]; else up.marks[f] = here[f];
    });
  }
  const got = marksChanged(up.marks, here, code, accept);
  note(got.noted);
  if (!got.foreign.length) {
    // what the user kept with --retry is in no copy yet, and a builder goes on
    if (accept && (up.other || []).length) {
      const keep = filesToKeep(P);
      if (keep.stop) return keep.stop;
      const n = nextKept(P);
      P.mustWrite([P.statePath('reverse.json')].concat(keep.files.map(function (f) { return keptPath(P, n, f); })));
      writeKept(P, n, keep.files);
      Object.assign(up.marks, projectMarks(P, '.kavana/before-build/' + n));
      Object.assign(up, { keptLast: n, kept: keep.files });
      delete up.other;
      writeReverseState(P, S);
    }
    return null;
  }
  const differs = Object.keys(Object.assign(nameMap(), up.marks, here)).filter(function (f) {
    return up.marks[f] !== here[f] && !code[f] && got.foreign.some(function (x) { return x === oneLine(f) || x === oneLine(f) + '   (new)' || x === oneLine(f) + '   (gone)'; });
  }).sort();
  up.other = differs;
  P.mustWrite([P.statePath('reverse.json')]);
  writeReverseState(P, S);
  const earlier = differs.filter(function (f) { return up.kept.indexOf(f) >= 0; }), must = differs.filter(fixed), free = differs.length > must.length;
  const some = function (list) { return list.slice(0, 30).concat(list.length > 30 ? ['and ' + (list.length - 30) + ' more'] : []); };
  return ['STOP: FILES THAT A BUILDER MAY NOT CHANGE CHANGED SINCE THE BUILD STEP BEGAN. The tool put nothing back.'].concat(some(got.foreign), [
    'The builder, the user or a program that runs may have changed them. Tell the user these names, and ask who changed them.'],
  earlier.length ? ['As they were before the build:'].concat(some(earlier.map(function (f) { return '  ' + oneLine(slash(path.relative(path.resolve(P.root), keptPath(P, up.keptLast || up.keptIn, f)))); }))) : [],
  free ? ['Those that are right stay as they are now. Put back only what the user wants back.'] : [],
  must.length ? ['The build is made from these, so they have to be as they were before it goes on: ' + some(must.map(oneLine)).join(', ')] : [],
  ['Then run:', toolCommand(P, 'next --retry'), 'To give up, put back what you do not want, and delete .kavana/reverse.json.']);
}
// U4: the report of the builder, and the fence around what it changed. Returns the lines of a step or a STOP, or null when
// the code passed: the run then goes on.
function takeReport(P, S, scope, run) {
  const up = S.update, file = buildPath(P, 'build.txt'), all = clausesOf(P.A), base = up.built || P.map;
  run.renames.push([file, buildPath(P, 'build.last.txt')]);
  const rep = parseBuildReport(fs.readFileSync(file, 'utf8'), Object.keys(Object.assign(nameMap(), all, P.map.clauses, base.clauses)));
  const was = copiedTexts(P, up.base, up.files), now = scope.texts;
  const changedFiles = codeChanges(codeFingerprints(was), codeFingerprints(now)).map(function (c) { return c.file; });
  if (rep.problem) {
    run.drop = true;
    return ['STOP: THE BUILDER CANNOT BUILD THIS CHANGE', oneLine(maskShapes(rep.problem))].concat(changedFiles.length ? [
      'Files of the code that it had changed, and nothing was put back: ' + changedFiles.map(oneLine).join(', '),
      'The files as they were are in ' + keptName(up.keptIn) + '.'] : ['Files of the code that it had changed: none.'], [
      'Tell the user all of this, and ask what they decide. When the Kavana files or the code say it, run:', toolCommand(P, 'next')]);
  }
  // R48: what the report says, at the addresses of now: of the units that are built (mine), and of what stays true
  const units = nameMap(), gone = nameMap();
  up.build.forEach(function (x) { units[x.unit] = x.what; if (x.what === '-') gone[x.unit] = true; });
  const mine = builtNow(P, S), stays = staysOf(P, S, was, nameMap(), changedFiles);
  const problems = [], named = nameMap(), also = nameMap(), none = nameMap();
  let wrong = false;
  const unknown = function (ad) { wrong = true; problems.push(oneLine(ad) + ': no description of your work order has this address'); };
  if (!rep.done) problems.push('the report does not end with the word done');
  rep.bad.forEach(function (x) { wrong = true; problems.push('this line is none of the forms, or names an address that does not exist: ' + x); });
  const places = function (ad, ranges) {
    const res = [];
    ranges.forEach(function (range) {
      const r = parseRange(range), f = r.error ? '' : slash(r.file).replace(/^(\.\/)+/, '');
      if (r.error || !Object.prototype.hasOwnProperty.call(now, f)) { problems.push(ad + ': ' + (r.error || oneLine(f) + ' is not a file of the code')); return; }
      const p = makePlace(now, f, r.from === undefined ? 1 : r.from, r.to === undefined ? splitLines(now[f]).length : r.to);
      if (p.error) problems.push(ad + ': ' + p.error); else res.push(p);
    });
    return res;
  };
  const read = function (from, isAlso) {
    Object.keys(from).forEach(function (ad) {
      if (mine[ad]) { named[ad] = (named[ad] || []).concat(places(ad, from[ad])); return; }
      if (gone[unitOfAddress(ad)]) { problems.push(oneLine(ad) + ': it was taken out, and has no PLACE line: report with ALSO the code that stays for another description'); return; }
      if (!stays[ad]) { unknown(ad); return; }
      const x = also[ad] || (also[ad] = { places: [], why: '(no reason was given)' });
      x.places = x.places.concat(places(ad, from[ad]));
      if (isAlso) x.why = rep.why[ad];
    });
  };
  read(rep.places, false);
  read(rep.also, true);
  Object.keys(rep.none).forEach(function (ad) {
    if (mine[ad]) none[ad] = rep.none[ad];
    else if (!gone[unitOfAddress(ad)] && !stays[ad]) unknown(ad);
  });
  up.build.forEach(function (x) {
    if (x.what === '-') return;
    neededOf(P, x.unit).forEach(function (ad) { if (!named[ad] && none[ad] === undefined && !(ad in rep.places) && !(ad in rep.also)) problems.push(oneLine(ad) + ': no PLACE line and no NONE line'); });
  });
  if (wrong) problems.push('the addresses of your work order are these, NOW: ' + (Object.keys(mine).map(oneLine).join(', ') || 'none') + '; STAYS TRUE: ' + (Object.keys(stays).map(oneLine).join(', ') || 'none'));

  // the addresses of the record that the builder started from: those whose code the work may change
  const old = nameMap(), work = nameMap(), wide = nameMap(), keep = nameMap();
  Object.keys(base.clauses).forEach(function (ad) {
    const id = unitOfAddress(ad);
    if (units[id] === undefined) return;
    old[ad] = id;
    work[ad] = true;
    if (up.clash.indexOf(id) >= 0) wide[ad] = true;
  });
  Object.keys(also).forEach(function (ad) { const b = baseAddress(S, ad); work[b] = true; keep[ad] = b; });
  up.pending.forEach(function (x) { if (x.at !== undefined && units[unitOfAddress(x.at)] === undefined && keep[x.at] === undefined) keep[x.at] = baseAddress(S, x.at); });
  // a description of a unit that is built with no PLACE line keeps the places of the one that is word for word it, else
  // those of its address
  const moved = carryPlaces(P.A, base, up.built ? null : P.texts).words, from = nameMap();
  Object.keys(moved).forEach(function (a) { from[moved[a]] = a; });
  Object.keys(mine).forEach(function (ad) {
    if (named[ad]) return;
    if (from[ad] !== undefined) keep[ad] = from[ad];
    else if (base.clauses[ad] && moved[ad] === undefined) keep[ad] = ad;
  });
  const spanOf = function (p) { const f = findPlace(was, p, base.files); return f.state === 'lost' ? null : { file: p.file, from: f.from, to: f.to }; };
  const spans = workSpans(was, base, work, wide);
  // the plumbing around the code of the units of this work
  const near = spans.concat(Object.keys(base.clauses).filter(function (ad) { return units[unitOfAddress(ad)] !== undefined || also[ad]; })
    .reduce(function (got, ad) { return got.concat((base.clauses[ad].places || []).map(spanOf).filter(Boolean)); }, []));
  const others = Object.keys(base.clauses).filter(function (ad) { return !work[ad]; }).reduce(function (got, ad) {
    return got.concat((base.clauses[ad].places || []).map(spanOf).filter(Boolean).map(function (s) { return Object.assign(s, { at: ad }); }));
  }, []);
  const reported = Object.keys(named).map(function (ad) { return named[ad]; }).concat(Object.keys(also).map(function (ad) { return also[ad].places; }))
    .reduce(function (got, ps) { return got.concat(ps.map(function (p) { return spanOfPlace(now, p); })); }, []);

  let back = problems, res = null, record = null;
  up.broke = 'report';
  if (!back.length) {
    up.broke = 'fence';
    res = fenceCode(was, now, spans.concat(plumbingNext(was, base, near)), reported, openSpans(was, base), others);
    back = fenceSays(was, now, res.broken);
    if (!back.length) {
      // the places of the record: those of the report, and every other one where it is now
      const places = nameMap();
      Object.keys(named).forEach(function (ad) { if (named[ad].length) places[ad] = named[ad]; });
      Object.keys(also).forEach(function (ad) {
        const b = base.clauses[keep[ad]], kept = ((b && b.places) || []).map(spanOf).filter(Boolean).map(function (s) { return movedSpan(was, res.align, s); }).filter(Boolean);
        places[ad] = joinRanges(kept.concat(also[ad].places.map(function (p) { return spanOfPlace(now, p); })), true)
          .map(function (s) { return makePlace(now, s.file, s.from, s.to); }).filter(function (p) { return !p.error; });
      });
      record = builtRecord(P.A, was, now, base, res.align, keep, places);
      const behind = leftBehind(was, now, res.align, base, old, record);
      Object.keys(behind).forEach(function (id) {
        back.push(oneLine(id) + ': lines that it had are in no description now. Put them into your PLACE lines, or take them out:  '
          + behind[id].slice(0, 10).map(function (x) { return oneLine(x.file) + ':' + x.line; }).join(', ') + (behind[id].length > 10 ? ' and more' : ''));
      });
    }
  }
  if (!back.length) {
    // no description is left with no code: no mapper could give it a place either
    Object.keys(mine).forEach(function (ad) {
      if (needsPlace(mine[ad].u, mine[ad].c) && !(record.clauses[ad] || []).length) {
        back.push(oneLine(ad) + ': it has no lines of code. NONE is for a description that keeps the lines it had: give PLACE with the lines that do what it says, or report a PROBLEM when no line can.');
      }
    });
    if (back.length) up.broke = 'report';
  }
  if (!back.length) {
    // an import that nothing uses is no part of the change, and in some languages it runs code
    changedFiles.forEach(function (f) {
      if (now[f] === undefined) return;
      idleImports(f, was[f], now[f]).filter(function (s) { return !reported.some(function (r) { return r.file === f && r.from <= s.from && r.to >= s.to; }); }).forEach(function (s) {
        back.push(oneLine(f) + ':' + s.from + ': this import is new, and nothing in the file uses it. Take it out, or, when the change needs it, put its lines into a PLACE.');
      });
    });
    if (back.length) up.broke = 'fence';
  }
  if (!back.length) back = nothingDone(P, S, was, now, base, res.align, named);
  if (!back.length) {
    const order = lookAtBuild(P, S, now, record.clauses);
    back = order.map(function (x) { return oneLine(x.at) + ': ' + x.why + '. Put its code where NOW has it, or report a PROBLEM.'; });
    if (back.length) up.broke = 'order';
    else {
      // once to the builder; then the user is asked
      up.nothing = up.nothing || nameMap();
      (up.confirm || []).forEach(function (x) {
        if (up.nothing[x.at] || up.nothing[unitOfAddress(x.at)] || none[x.at] !== undefined) return;
        up.nothing[x.at] = true;
        if (x.why.indexOf('it was taken out') === 0) { back.push(oneLine(x.at) + ' of BEFORE: ' + x.why + '. Take out what only it needed, or leave it when another description needs it: the user is then asked.'); return; }
        back.push(oneLine(x.at) + ': ' + x.why + '. Build it, or, when the code does this already, ' + (P.map.clauses[x.at] && unitOfAddress(x.at) && mine[x.at] && (record.clauses[x.at] || []).length && x.why.indexOf('it is new') !== 0 ? 'answer NONE with the reason.' : 'give PLACE with the lines that do it: the user is then asked.'));
      });
      if (back.length) up.broke = 'report';
    }
    if (back.length) delete up.confirm;
  }
  if (back.length) {
    const keep = filesToKeep(P);
    if (keep.stop) { run.renames.pop(); return keep.stop; }
    const n = nextKept(P);
    run.kept = { n: n, files: keep.files };
    run.marks = true;
    up.keptLast = n;
    up.kept = keep.files;
    up.copies = (up.copies || []).concat({ n: n, files: Object.keys(Object.assign(nameMap(), was, now)).sort(), said: up.broke === 'fence' ? back.slice() : [] });
    up.fails++;
    up.back = back;
    if (up.fails >= BUILDER_TRIES) return builderStop(P, S);
    run.texts.push({ file: buildPath(P, 'build.md'), text: builderOrder(P, S, scope, was, res ? res.align : fenceCode(was, now, [], [], [], []).align) });
    return buildStep(P, S, scope, run);
  }

  // the code passed: the record of now is what the rest of the run goes on from
  const built = existingMapping(P.A, now, record);
  up.built = { units: built.units, clauses: built.clauses, files: built.files, left: built.left, gaps: built.gaps };
  const dropped = openGone(was, base, res.align).filter(function (x) { return !(up.dropped || []).some(function (y) { return y.file === x.file && y.text === x.text; }); });
  if (dropped.length) up.dropped = (up.dropped || []).concat(dropped);
  const reasons = nameMap(up.report && up.report.none);
  Object.keys(mine).forEach(function (ad) { delete reasons[ad]; });
  const why = nameMap(up.report && up.report.also);
  Object.keys(also).forEach(function (ad) { why[ad] = { ranges: also[ad].places.map(function (p) { return rangeText(spanOfPlace(now, p)); }), why: also[ad].why }; });
  up.report = { also: why, none: Object.assign(reasons, none) };
  // for questions 2 and 3 of the check: what the report names, and the new lines
  const inserted = [];
  Object.keys(res.align).forEach(function (f) {
    if (!Object.prototype.hasOwnProperty.call(now, f)) return;
    const taken = new Set(res.align[f]), lines = splitLines(now[f]);
    lines.forEach(function (x, j) { if (x.trim() && !taken.has(j)) inserted.push({ file: f, from: j + 1, to: j + 1 }); });
  });
  changedFiles.forEach(function (f) { if (!Object.prototype.hasOwnProperty.call(was, f) && Object.prototype.hasOwnProperty.call(now, f) && linesOfCode(now[f])) inserted.push({ file: f, from: 1, to: splitLines(now[f]).length }); });
  up.look = joinRanges((up.look || []).concat(reported, inserted));
  up.touched = up.touched.concat(changedFiles).filter(function (f, i, a) { return a.indexOf(f) === i; }).sort();
  Object.assign(up, { fails: 0, back: [], work: false, round: up.round + 1, tested: false, extra: [] });
  delete up.marks;
  S.code = codeFingerprints(now);
  if (up.commands.length) up.phase = 'commands';
  else afterBuild(P, S, scope, run);
  return up.confirm ? confirmLines(P, S) : null;
}
// R48: a unit that changed in the source, whose code the builder did not change at all: sent back once, and the second time
// it goes on, with all its descriptions asked in the check. Returns the lines of SENT BACK.
function nothingDone(P, S, was, now, base, align, named) {
  const up = S.update, res = [];
  if (up.round) return res;
  up.nothing = up.nothing || nameMap();
  up.build.forEach(function (x) {
    if (x.what === '-') return;
    // a new line inside a place that the report names for it
    const fresh = unitNow(P.A, x.unit).some(function (y) {
      return (named[y.ad] || []).some(function (p) {
        const s = spanOfPlace(now, p), taken = new Set(align[s.file] || []), lines = splitLines(now[s.file]);
        for (let j = s.from - 1; j < s.to; j++) if (lines[j].trim() && (align[s.file] ? !taken.has(j) : !Object.prototype.hasOwnProperty.call(was, s.file))) return true;
        return false;
      });
    });
    // or a line that it had that is gone
    const went = Object.keys(base.clauses).some(function (ad) {
      return unitOfAddress(ad) === x.unit && (base.clauses[ad].places || []).some(function (p) {
        const f = findPlace(was, p, base.files), at = align[p.file];
        if (f.state === 'lost' || !at) return false;
        const lines = splitLines(was[p.file]);
        for (let i = f.from - 1; i < f.to; i++) if (lines[i].trim() && at[i] < 0) return true;
        return false;
      });
    });
    if (fresh || went || up.nothing[x.unit]) return;
    up.nothing[x.unit] = true;
    res.push(oneLine(x.unit) + ': the source changed here, and nothing is done about it in the code. Make the code do what NOW says, or, when the code does it already, answer NONE with the reason for a line that has code, and for a new line PLACE with the lines that do it. The user is then asked.');
  });
  return res;
}
// What the mapper is asked after a build: the code that the user changed before the build, where it stands now, and the
// code that no description holds now.
function builtItems(P, scope, up) {
  const built = up.built, items = [];
  up.pending.forEach(function (x) {
    if (x.what === 'new') return;
    if (x.what === 'redo') { if (!items.some(function (y) { return y.unit === x.unit; })) items.push.apply(items, unitPlaces(scope, built, x.unit)); return; }
    const places = (built.clauses[x.at] && built.clauses[x.at].places) || [];
    if (!clausesOf(P.A)[x.at]) return;
    if (!places.length) { items.push({ what: 'lost', at: x.at, file: x.file, lines: x.lines || x.to - x.from + 1, says: x.says }); return; }
    places.forEach(function (p) { const f = findPlace(scope.texts, p, built.files); items.push({ what: 'changed', at: x.at, file: p.file, from: f.from, to: f.to, says: x.says }); });
  });
  placesSince(scope.texts, built).items.forEach(function (x) {
    items.push(x.what === 'new' ? x : Object.assign({}, x, { says: readableText(up.before[x.at] || '') }));
  });
  const order = { redo: 0, changed: 1, lost: 2, 'new': 3 }, seen = nameMap();
  return items.filter(function (x) { const k = x.what + ' ' + (x.at || x.unit || '') + ' ' + x.file + ':' + x.from + '-' + x.to; if (seen[k]) return false; return (seen[k] = true); })
    .sort(function (a, b) { return order[a.what] - order[b.what]; });
}
// the rest of the update after a build: the mapper for what it is asked, and the check of what changed
function afterBuild(P, S, scope, run) {
  const up = S.update, items = builtItems(P, scope, up);
  up.code = items;
  S.slices[0].code = filesOfItems(scope, items);
  S.maps.update = { fails: 0, done: !items.length && !up.mapBack };
  if (up.mapBack) S.maps.update.back = up.mapBack;
  delete up.mapBack;
  up.phase = S.maps.update.done ? 'tool' : 'map';
  const check = S.check || (S.check = { rounds: 0, slices: nameMap() });
  check.slices.update = { asked: true, tries: 0, fail: [], look: joinRanges((up.look || []).concat(lookOfItems(items)).filter(function (r) { return Object.prototype.hasOwnProperty.call(scope.texts, r.file); })) };
  S.open = [];
  [mapPath(P, 'update', '.json'), mapPath(P, 'update', '.last.json'), checkPath(P, 'update', '.txt')].forEach(function (f) { if (fs.existsSync(f)) run.removes.push(f); });
}
// the checks of the project itself, after a build. R50: those that kavana.json held when the run started, and no others.
function commandsLines(P, S) {
  const commands = S.update.commands, failed = P.statePath('failed.txt');
  return ['STEP: THE PROJECT\'S OWN CHECKS', 'Run ' + (commands.length === 1 ? 'this command' : 'these commands, one after the other,') + ' in ' + slash(P.root) + ':', '']
    .concat(commands, ['', 'Run each exactly as it is printed, with nothing added to it: no pipe, no `tail`, no redirection. If a command fails, all of what it printed is needed.', '',
      'If ' + (commands.length === 1 ? 'it passes' : 'all pass') + ', run:', toolCommand(P, 'next --ok'), '',
      'If ' + (commands.length === 1 ? 'it' : 'one of them') + ' fails, save everything it printed into the file below (with the Write tool), and run the command after it. Do not try to fix the code yourself.',
      slash(failed), toolCommand(P, 'next --failed')]);
}
function checksApprovalStop(P, list) {
  return ['STOP: THIS PROJECT NAMES COMMANDS TO RUN, AND THIS COMPUTER HAS NOT APPROVED THEM. Nothing was run.', ''].concat(list.map(shownCheck), ['',
    'They are "commands" in kavana.json, and that file may have come from someone else. Each would run on this computer with the rights of the user, and so would the scripts of the project that it starts.',
    'Show the user these lines, word for word, and ask. Never approve them yourself. After a clear yes, run:', toolCommand(P, 'commands approve ' + checksCode(list)), 'and then:', toolCommand(P, 'next'),
    'If the user says no: take them out of "commands" in kavana.json, and run the last line. The build then goes on without them.']);
}
function checksStop(P, S) {
  return ['STOP: THE PROJECT\'S OWN CHECKS STILL FAIL'].concat(S.update.failed || [], [
    'The files as they were before the build are in ' + keptName(S.update.keptFirst) + '; nothing was put back.', '',
    'Tell the user. To give the builder two more tries, run:', toolCommand(P, 'next --retry')]);
}
// what of the Kavana files, of kavana.json and of the code in "leave" is how it was when the checks were asked for
function guardMarks(P) {
  const res = nameMap();
  guardedFiles(P).forEach(function (f) { res[f] = hash32(fs.readFileSync(path.join(P.root, f), 'latin1')); });
  return res;
}
function commandsStep(P, S, scope, run, opts) {
  const up = S.update, failed = P.statePath('failed.txt');
  if (up.runs > CHECK_RUNS) {
    if (!opts.retry) return checksStop(P, S);
    up.runs = 0;
    return builderRound(P, S, scope, run, ['The project\'s own checks failed. What they printed:'].concat(up.failed || []), []);
  }
  // R49: --ok and --failed are taken only when the step of the checks was the last thing printed (nextReverse)
  if (opts.ok) {
    // the tests and the other files that no builder may change: what changed while the checks ran, DONE names
    const now = guardMarks(P), was = nameMap(up.guardMarks);
    const moved = Object.keys(Object.assign(nameMap(), was, now)).filter(function (f) { return up.guardMarks && was[f] !== now[f]; }).sort();
    if (moved.length) up.changedInChecks = moved;
    up.tested = true;
    if (fs.existsSync(failed)) run.removes.push(failed);
    afterBuild(P, S, scope, run);
    return null;
  }
  // the session runs these on this computer: only a list that the user approved here, and kavana.json may have a new one by now
  const folder = realPath(P.root);
  if (!checksApproved(folder, up.commands)) {
    up.commands = (P.settings.commands || []).slice();
    if (!up.commands.length) { afterBuild(P, S, scope, run); return null; }
    if (!checksApproved(folder, up.commands)) return checksApprovalStop(P, up.commands);
  }
  up.asked = true;
  up.guardMarks = guardMarks(P);
  if (!opts.failed) return commandsLines(P, S);
  if (!fs.existsSync(failed)) return ['(--failed needs the file ' + slash(failed) + ', and it is not there: save what was printed into it first. Nothing changed.)', ''].concat(commandsLines(P, S));
  up.failed = fs.readFileSync(failed, 'utf8').replace(/\r\n?/g, '\n').split('\n').filter(function (x) { return x.trim(); }).slice(-60).map(function (x) { return maskShapes(x).slice(0, 300); });
  run.removes.push(failed);
  up.runs++;
  if (up.runs > CHECK_RUNS) return checksStop(P, S);
  return builderRound(P, S, scope, run, ['The project\'s own checks failed. What they printed:'].concat(up.failed), []);
}
// R49: the code changed after a build passed the fence, and --retry looks at it again: a new line, and one that is gone, has
// to stand in a place of what was built, or of what the builder named with ALSO. Returns the lines of a STOP, or null: the
// record then holds the code as it is, and the checks of the project are asked again.
function lateChanges(P, S, scope, run) {
  const up = S.update, built = up.built, now = scope.texts, units = nameMap(), broken = [], fresh = [], changed = [];
  up.build.forEach(function (x) { units[x.unit] = true; });
  const mine = Object.keys(built.clauses).filter(function (ad) { return units[unitOfAddress(ad)] || up.report.also[ad]; })
    .reduce(function (got, ad) { return got.concat(built.clauses[ad].places || []); }, []);
  Object.keys(Object.assign(nameMap(), built.files, now)).sort().forEach(function (f) {
    const known = built.files[f], was = known && known.lines ? known.lines.split(' ') : [];
    const here = Object.prototype.hasOwnProperty.call(now, f), c = here ? alignmentOf(f, { lines: was.join(' ') }, now[f]) : null;
    const at = c ? c.at : was.map(function () { return -1; }), lines = here ? maskedLines(f, now[f]) : [];
    const places = mine.filter(function (p) { return p.file === f; });
    const inOld = function (i) { return places.some(function (p) { return i + 1 >= p.from && i + 1 < p.from + p.lines; }); };
    const within = linesWithin(at, lines.length, places);
    const quiet = here && known ? quietImports(f, now[f], known).added : {};
    const taken = new Set(at), gone = [], added = [];
    let any = false;
    was.forEach(function (h, i) { if (h !== BLANK_LINE && at[i] < 0) { any = true; if (!inOld(i)) gone.push(i + 1); } });
    lines.forEach(function (x, j) {
      if (!x.trim() || taken.has(j) || quiet[j + 1]) return;
      any = true;
      if (within.has(j)) fresh.push({ file: f, from: j + 1, to: j + 1 }); else added.push(j + 1);
    });
    if (any) changed.push(f);
    if (gone.length || added.length) broken.push({ file: f, gone: gone, added: added });
  });
  if (broken.length) {
    const L = ['STOP: THE CODE CHANGED AFTER THE BUILD, OUTSIDE THE PLACES OF THIS CHANGE'];
    broken.forEach(function (x) {
      if (x.added.length) {
        L.push(oneLine(x.file) + ': these new lines are in no place of what was built');
        x.added.slice(0, 20).forEach(function (n) { L.push('  + ' + n + ': ' + maskShapes(maskedLines(x.file, now[x.file])[n - 1])); });
        if (x.added.length > 20) L.push('  and ' + (x.added.length - 20) + ' more');
      }
      if (x.gone.length) L.push(oneLine(x.file) + ': lines that it had after the build are gone, at what were lines ' + x.gone.slice(0, 20).join(', ') + (x.gone.length > 20 ? ' and more' : ''));
    });
    return L.concat(['Tell the user. Take that change out, for example with git; the copies in ' + keptName(up.keptIn) + ' hold the files as they were before the last builder.',
      'Files that the checks of the project write can be named in "leave" in kavana.json. Then run:', toolCommand(P, 'next --retry'),
      'Or delete .kavana/reverse.json and run  kavana next : the change then counts as the user\'s.']);
  }
  // the places grow with what was put into them: a changed last line of a place stays in it
  const record = mergeRecord(now, carriedBase(P.A, now, built), emptyAnswer());
  Object.keys(built.clauses).forEach(function (ad) {
    const list = (built.clauses[ad].places || []).map(function (p) {
      if (!Object.prototype.hasOwnProperty.call(now, p.file)) return null;
      const at = alignmentOf(p.file, built.files[p.file], now[p.file]).at, held = linesWithin(at, splitLines(now[p.file]).length, [p]);
      for (let i = p.from - 1; i < p.from - 1 + p.lines; i++) if (at[i] >= 0) held.add(at[i]);
      if (!held.size) return null;
      const q = makePlace(now, p.file, Math.min.apply(null, Array.from(held)) + 1, Math.max.apply(null, Array.from(held)) + 1);
      return q.error ? null : q;
    }).filter(Boolean);
    if (list.length) record.clauses[ad] = list; else delete record.clauses[ad];
  });
  const map = existingMapping(P.A, now, record);
  up.built = { units: map.units, clauses: map.clauses, files: map.files, left: map.left, gaps: map.gaps };
  up.look = joinRanges((up.look || []).concat(fresh));
  up.touched = up.touched.concat(changed).filter(function (f, i, a) { return a.indexOf(f) === i; }).sort();
  S.code = codeFingerprints(now);
  up.tested = false;
  const order = lookAtBuild(P, S, now, map.clauses);
  if (order.length) up.confirm = (up.confirm || []).concat(order);
  if (up.commands.length) up.phase = 'commands';
  else afterBuild(P, S, scope, run);
  return null;
}
// R49: whether the run has passed a build and runs what comes after it: the checks of the project, the mapper or the check
function pastBuild(road) { return !!road && road.round > 0 && ['commands', 'map', 'tool'].indexOf(road.phase) >= 0; }
// U2 to U4. Returns the lines of the step, or null when the build passed: the run then goes on with the mapper and the check.
function buildRoad(P, S, scope, run, opts) {
  const up = S.update;
  if (up.phase === 'review') {
    const asked = reviewStep(P, S, run, opts, true);
    if (asked) return asked;
    up.phase = 'build';
  }
  if (up.phase === 'build') {
    if (up.fails >= BUILDER_TRIES) return builderStop(P, S);
    if (!up.work) return startBuild(P, S, scope, run);
    if (up.reorder) {
      delete up.reorder;
      const was = copiedTexts(P, up.base, up.files);
      run.texts.push({ file: buildPath(P, 'build.md'), text: builderOrder(P, S, scope, was, fenceCode(was, scope.texts, [], [], [], []).align) });
    }
    const report = buildPath(P, 'build.txt');
    if (run.removes.indexOf(report) >= 0 || !fs.existsSync(report)) return buildStep(P, S, scope, run);
    const lines = takeReport(P, S, scope, run);
    if (lines) return lines;
  }
  if (up.phase === 'commands') return commandsStep(P, S, scope, run, opts);
  return null;
}

// R44: the units, and functions of services, of the Kavana files whose code is all gone since the mapping
function goneUnits(P, S, scope) {
  const base = S.update && (S.update.build ? S.update.built : P.map);
  if (!base) return [];
  const here = nameMap();
  Object.keys(clausesOf(P.A)).forEach(function (ad) { here[unitOfAddress(ad)] = true; here[declOf(ad)] = true; });
  return lostUnits(scope.texts, base).filter(function (id) { return here[id]; });
}
// the ranges that a description of an update had before an answer, in the code as it is now
function rangesBefore(S, scope, base, ad) {
  const m = base.clauses[baseAddress(S, ad)];
  return ((m && m.places) || []).map(function (p) {
    const f = findPlace(scope.texts, p, base.files), q = f.state === 'lost' ? null : makePlace(scope.texts, p.file, f.from, f.to);
    return q && !q.error ? q.file + ':' + q.from + '-' + (q.from + q.lines - 1) : null;
  }).filter(Boolean);
}

// R43, R48: the descriptions that stand in another order than when this run began. base: the mapping of then, which the
// places of then are read in; places: (address of now) => the places that the description has now.
function movesSince(P, S, scope, base, places) {
  return movedPast({ before: S.update.before, after: declaredTexts(P.A), texts: scope.texts, files: base.files,
    had: function (ad) { return (base.clauses[baseAddress(S, ad)] || {}).places || []; }, has: places });
}

// ---------------------------------------------------------------- one call of kavana next
// Takes the run as far as it goes without an agent: S changes in memory, run gets what has to be written, and the lines
// to print are returned. run.old: the slices whose answer, not read yet, was made from code that changed since.
function reverseStep(P, S, scope, run, opts) {
  if (!S.outline.done) {
    const answer = outlinePath(P, '.json');
    // an answer of an earlier run is removed by this call, and is not read
    if (S.outline.fails < TRIES && run.removes.indexOf(answer) < 0 && fs.existsSync(answer)) {
      const got = readOutline(P, scope, fs.readFileSync(answer, 'utf8'));
      run.renames.push([answer, outlinePath(P, '.last.json')]);
      if (got.problems) sendBack(S.outline, got.problems);
      else {
        S.outline = { fails: S.outline.fails, done: true };
        S.slices = got.slices;
        S.maps = nameMap();
        got.slices.forEach(function (s) { S.maps[s.name] = { done: false, fails: 0 }; });
      }
    }
    if (!S.outline.done) return outlineStep(P, S, scope, run);
  }
  if (S.update && S.update.build && S.update.phase !== 'map' && S.update.phase !== 'tool') {
    const lines = buildRoad(P, S, scope, run, opts);
    if (lines) return lines;
  }
  const base = S.update && (S.update.build ? S.update.built : P.map);
  const answers = nameMap();
  // an update where only imports changed, or where code was only taken out of "left", needs no mapper
  if (S.update && S.update.phase === 'tool') answers.update = emptyAnswer();
  S.slices.forEach(function (s) {
    const step = S.maps[s.name] || (S.maps[s.name] = { done: false, fails: 0 }), answer = mapPath(P, s.name, '.json');
    if (step.done || step.fails >= TRIES || run.old[s.name] || run.removes.indexOf(answer) >= 0 || !fs.existsSync(answer)) return;
    const got = parseMapAnswer(fs.readFileSync(answer, 'utf8'));
    run.renames.push([answer, mapPath(P, s.name, '.last.json')]);
    if (got.error) sendBack(step, [got.error]);
    else { answers[s.name] = got.value; step.done = true; delete step.back; }
  });
  if (S.slices.some(function (s) { return !S.maps[s.name].done; })) return mapStep(P, S, scope, run);
  // step 4: the answers of all slices, checked together as kavana places checks them
  S.slices.forEach(function (s) {
    if (answers[s.name]) return;
    const last = mapPath(P, s.name, '.last.json');
    const got = fs.existsSync(last) ? parseMapAnswer(fs.readFileSync(last, 'utf8')) : { error: 'your last answer is not there any more' };
    if (got.error) sendBack(S.maps[s.name], [got.error]); else answers[s.name] = got.value;
  });
  if (Object.keys(answers).length < S.slices.length) return mapStep(P, S, scope, run);
  // 10.10: an update lays the answer on the places of the mapping, and no description may change without a cause
  const lost = goneUnits(P, S, scope), said = S.update ? placesOfAnswer(scope.texts, answers.update) : null;
  const record = run.places = S.update ? mergeRecord(scope.texts, carriedBase(P.A, scope.texts, base), said, lost)
    : placesOfAnswer(scope.texts, joinAnswers(S.slices.map(function (s) { return answers[s.name]; })));
  const report = reportMapping(P, record, scope);
  let causeless = [], still = [];
  // with errors in the Kavana files, what is there cannot be compared with what was
  if (S.update && !report.errors.length) {
    const reasons = S.update.reasons || (S.update.reasons = nameMap());
    (answers.update.also || []).forEach(function (x) { reasons[x.at] = x.says; });
    const redo = nameMap();
    (S.update.redo || []).concat(S.update.again || []).forEach(function (id) { redo[id] = true; });
    causeless = changedWithoutCause(P.A, { before: S.update.before, then: S.update.units, items: S.update.code, failed: S.update.wrong,
      was: function (ad) { return rangesBefore(S, scope, base, ad); }, is: said.clauses, also: reasons, lost: lost, units: redo,
      moves: movesSince(P, S, scope, base, function (ad) { return record.clauses[ad] || []; }) });
    // R44: what is gone goes
    still = lost.filter(function (id) {
      return !Object.keys(record.clauses).some(function (ad) { return (unitOfAddress(ad) === id || declOf(ad) === id) && record.clauses[ad].some(function (p) { return p.error === undefined; }); });
    });
  }
  if (!report.ok || causeless.length || still.length) {
    const back = report.ok ? nameMap() : linesByOwner(P, S, scope, report, answers);
    if (still.length) back.update = (back.update || []).concat(still.map(function (id) { return oneLine(id) + ': its code is gone, and it is still described'; }));
    if (causeless.length) back.update = (back.update || []).concat('descriptions that changed although their code did not:', causeless.map(function (x) { return '  ' + x; }));
    Object.keys(back).forEach(function (n) { sendBack(S.maps[n], back[n]); });
    return mapStep(P, S, scope, run);
  }
  return reviewStep(P, S, run, opts) || checkStep(P, S, scope, run, answers, record, opts) || finishStep(P, S, scope, run, record);
}
// the files that the answers of a slice name, in a clause or in left
function filesOfAnswers(P, name) {
  const files = nameMap();
  [mapPath(P, name, '.last.json'), mapPath(P, name, '.json')].forEach(function (f) {
    const got = fs.existsSync(f) ? parseMapAnswer(fs.readFileSync(f, 'utf8')) : { error: 'none' };
    if (got.error) return;
    const ranges = Object.keys(got.value.clauses).reduce(function (all, ad) { return all.concat(got.value.clauses[ad]); }, []).concat(got.value.left.map(function (x) { return x.at; }));
    ranges.forEach(function (x) { const r = parseRange(x); if (!r.error) files[r.file] = true; });
  });
  return files;
}
// R26: the slice that a new file joins: the one with most files in its folder, else in the nearest folder above, else the first
function sliceForFile(slices, file) {
  const folderOf = function (f) { return f.slice(0, Math.max(0, f.lastIndexOf('/'))); };
  for (let folder = folderOf(file); ; folder = folderOf(folder)) {
    let best = null, most = 0;
    slices.forEach(function (s) {
      const files = nameMap();
      s.code.forEach(function (e) { const f = parseRange(e).file; if (folderOf(f) === folder) files[f] = true; });
      if (Object.keys(files).length > most) { most = Object.keys(files).length; best = s; }
    });
    if (best || !folder) return best || slices[0];
  }
}
// --ok: the code as it is now. A slice is mapped again when a file of its code, or one that its last answer names (R25),
// changed or is gone: its line numbers are old. A new file joins one slice (R26).
function takeCode(P, S, scope, changes, run) {
  S.code = codeFingerprints(scope.texts);
  const fresh = nameMap();
  changes.forEach(function (c) {
    if (c.what !== 'new' || !S.slices.length || !linesOfCode(scope.texts[c.file]) || S.slices.some(function (s) { return s.code.some(function (e) { return parseRange(e).file === c.file; }); })) return;
    const s = sliceForFile(S.slices, c.file);
    s.code.push(c.file);
    (fresh[s.name] || (fresh[s.name] = [])).push(c.file);
  });
  S.slices.forEach(function (s) {
    const answered = filesOfAnswers(P, s.name);
    const files = changes.filter(function (c) { return c.what !== 'new' && (answered[c.file] || s.code.some(function (e) { return parseRange(e).file === c.file; })); }).map(function (c) { return c.file; });
    const added = fresh[s.name] || [];
    const step = S.maps[s.name], answer = mapPath(P, s.name, '.json'), last = mapPath(P, s.name, '.last.json');
    if ((!files.length && !added.length) || !step) return;
    const unread = !step.done && fs.existsSync(answer);
    if (!step.done && !unread && !fs.existsSync(last)) return;   // nobody has mapped it yet
    if (unread) { run.old[s.name] = true; run.renames.push([answer, last]); }
    step.done = false;
    step.back = (files.length ? ['the code of ' + files.map(oneLine).join(', ') + ' changed since that answer: take every line number from the files as they are now'] : [])
      .concat(added.map(function (f) { return oneLine(f) + ' is new and is now part of your code'; }));
    // what the check said of this slice, or was asked about it, was about the code as it was: after a sheet that was
    // answered, questions 2 and 3 are asked for the changed files (R32)
    if (S.check) {
      const c = S.check.slices[s.name], changed = files.concat(added).filter(function (f) { return Object.prototype.hasOwnProperty.call(scope.texts, f) && linesOfCode(scope.texts[f]); });
      if (c && c.asked) {
        const look = (c.look || []).filter(function (r) { return files.indexOf(r.file) < 0; }).concat(changed.map(function (f) { return { file: f, from: 1, to: splitLines(scope.texts[f]).length }; }));
        S.check.slices[s.name] = { asked: true, tries: 0, look: look, fail: [] };
      } else delete S.check.slices[s.name];
      S.open = [];
    }
    if (fs.existsSync(checkPath(P, s.name, '.txt'))) run.removes.push(checkPath(P, s.name, '.txt'));
  });
  // a file that is gone is no code of a slice any more
  S.slices.forEach(function (s) { s.code = s.code.filter(function (e) { return Object.prototype.hasOwnProperty.call(scope.texts, parseRange(e).file); }); });
}
// the answers that an earlier run left: a new run does not read them
function oldAnswers(P) {
  const inFolder = function (name, ending) {
    const dir = path.join(reverseDir(P), name);
    return isFolder(dir) ? fs.readdirSync(dir).filter(function (n) { return n.endsWith(ending); }).map(function (n) { return path.join(dir, n); }) : [];
  };
  return [outlinePath(P, '.json'), reviewFiles(P).answer, buildPath(P, 'build.txt')].filter(function (f) { return fs.existsSync(f); }).concat(inFolder('map', '.json'), inFolder('check', '.txt'));
}
function sayReverse(text) { out(text); }
function nextReverse(P, opts) {
  if (opts.code && opts.source) fail('give one of --code and --source: the side that is right. Nothing was done.');
  const state = readReverseState(P), scope = codeInScope(P), files = filesWithCode(scope.texts);
  const going = state && !state.done ? state : null;
  if ((opts.code || opts.source) && (going || !P.map)) fail((opts.code ? '--code' : '--source') + ' says which side is right where one place changed in the Kavana files and in the code, and no run waits for that. Nothing was done. Run  kavana next  without it.');
  if (going && going.update && !P.map) fail('the mapping is gone: delete .kavana/reverse.json to map the code anew. Nothing was done.');
  const road = going && going.update && going.update.build ? going.update : null;
  const out = function (text) { sayReverse(withSentBack(P, road, text)); };
  // R49: --ok and --failed answer the step that the tool printed last, so that step is forgotten at once
  const asked = !!road && !!road.asked;
  if (asked) {
    delete road.asked;
    P.mustWrite([P.statePath('reverse.json')]);
    writeReverseState(P, going);
  }
  // R50: what a step that agents worked on may not change
  if (going && going.watch && !opts.retry) {
    const now = watchMarks(P);
    // R14: a link that came there is refused as everywhere, before anything else is said
    P.mustWrite(Object.keys(now).filter(function (f) { return now[f].indexOf('link ') === 0 && now[f] !== going.watch[f]; }).map(function (f) { return path.join(P.root, f); }));
    const got = marksChanged(going.watch, now, going.watchSkip, false);
    if (got.foreign.length) {
      return out(['STOP: KAVANA.JSON OR FILES IN .KAVANA CHANGED WHILE AN AGENT WORKED. Nothing was written.'].concat(got.foreign.slice(0, 30),
        ['No agent of this run changes these. Tell the user. If the user did not make the change, put the files back first, for example with git. Then run:',
          toolCommand(P, 'next --retry' + (opts.ok ? ' --ok' : '') + (opts.failed ? ' --failed' : ''))]).join('\n'));
    }
  }
  // R50: after a builder, every file of the project is compared before anything else
  if (road && road.phase === 'build' && road.work) {
    const stop = builderForeign(P, going, scope, opts.retry);
    if (stop) return out(stop.join('\n'));
  }
  // R49: after a build, the code is what was built, and the Kavana files are what it was built from
  const late = pastBuild(road) ? codeChanges(going.code, codeFingerprints(scope.texts)) : [];
  if (late.length && (!opts.retry || opts.ok || opts.failed)) {
    return out(['STOP: THE CODE CHANGED AFTER THE BUILD. Nothing was written.'].concat(late.map(function (c) { return oneLine(c.file) + '   (' + c.what + ')'; }),
      ['Tell the user. To have the change looked at as the work of the builder was, and the checks of the project asked again, run:', toolCommand(P, 'next --retry')]).join('\n'));
  }
  if (pastBuild(road) && road.said && road.said !== saidMark(P)) {
    return out(['STOP: THE KAVANA FILES CHANGED AFTER THE BUILD. Nothing was written.', 'What the build was made from is not what they say now.',
      'Tell the user. Put the Kavana files back as they were (the copies in ' + keptName(road.keptIn) + ' help), and run:', toolCommand(P, 'next --retry'),
      'Or delete .kavana/reverse.json and run  kavana next : the change is then part of the next run.'].join('\n'));
  }
  // R54: the user says that the code does what the tool cannot see
  if (road && road.confirm && opts.ok) {
    road.confirmed = (road.confirmed || []).concat(road.confirm);
    delete road.confirm;
    opts = Object.assign({}, opts, { ok: false });
  }
  // at every call until the run is done, the code is as it was when the run began, except while a builder works and after a
  // build, which R49 sees to
  const changes = going && !(road && (road.phase === 'build' || pastBuild(road))) ? codeChanges(going.code, codeFingerprints(scope.texts)) : [];
  if (road && (opts.ok || opts.failed)) {
    const restart = opts.ok && road.phase === 'review' && changes.length > 0;
    const checks = road.phase === 'commands' && asked;
    const open = opts.ok && !!going.check && going.check.rounds >= 2 && going.open.length > 0;
    if (!restart && !checks && !open) fail((opts.ok ? '--ok' : '--failed') + ' answers a step, and the tool did not print one that asks for it last. Nothing was done. Run  kavana next  and do what it prints.');
  }
  if (changes.length && !opts.ok) {
    return out(['STOP: THE CODE CHANGED WHILE IT WAS BEING MAPPED. Nothing was written.']
      .concat(changes.map(function (c) { return oneLine(c.file) + '   (' + c.what + ')'; }), ['Mapping never changes the code. Tell the user. If the user made this change, run:', toolCommand(P, 'next --ok'), 'If not, put the file back first, for example with git.']).join('\n'));
  }
  // R21: no agent can map a file that is no text, and no mapping is recorded while one is in scope
  if (scope.unreadable.length) {
    return out(['STOP: SOME FILES OF THE CODE CANNOT BE READ AS TEXT. Nothing was written.']
      .concat(scope.unreadable.map(oneLine), ['Tell the user: name them in "leave" in kavana.json, and run:', toolCommand(P, 'next')]).join('\n'));
  }
  if (!files.length) return out('STOP: THERE IS NO CODE TO MAP. Nothing was written.\nNo file of code is in scope: see "leave" in kavana.json, and that this folder holds the code.');
  let S = going;
  // before anything was built, the update starts anew with what is there: the code after --ok, and the Kavana files when
  // the user changed them since it started, so that nothing is built from a list that they are not
  let again = false;
  if (road && road.phase === 'review' && (changes.length || differingSince(road.before, P.A, road.units).length)) {
    const got = startUpdate(P, scope, road.side, true);
    if (got.stop || got.nothing) {
      P.mustWrite([P.statePath('reverse.json')]);
      fs.rmSync(P.statePath('reverse.json'), { force: true });
      return got.nothing ? doneNothing(P, scope, null) : out(got.stop.join('\n'));
    }
    const fresh = (got.S.update.clash || []).filter(function (id) { return road.clash.indexOf(id) < 0; });
    if (fresh.length) {
      P.mustWrite([P.statePath('reverse.json')]);
      fs.rmSync(P.statePath('reverse.json'), { force: true });
      return out(clashLines(P, scope, changesOf(P.A, scope.texts, P.map, P.texts), got.S.update.clash).join('\n'));
    }
    S = got.S; again = true;
  }
  // a mapping, and no run under way: it was done here, or on another machine
  if (!S && P.map) {
    const got = startUpdate(P, scope, opts.code ? 'code' : opts.source ? 'source' : '');
    if (got.nothing) return doneNothing(P, scope, state);
    if (got.stop) return out(got.stop.join('\n'));
    S = got.S;
  }
  if (!S) {
    const lines = files.reduce(function (n, f) { return n + linesOfCode(scope.texts[f]); }, 0);
    if (lines > RUN_LINES) {
      return out(['STOP: THIS IS TOO MUCH CODE FOR ONE RUN. Nothing was written.', lines + ' lines of code in ' + files.length + ' files, and one run maps at most 15,000. The largest folders:']
        .concat(largestFolders(scope.texts), ['Tell the user: put what should wait into "leave" in kavana.json, and run:', toolCommand(P, 'next')]).join('\n'));
    }
    S = newReverseState(scope);
  }
  // source and review: what step 5 writes; record and pages: what step 7 writes
  const run = { removes: going && !again ? [] : oldAnswers(P), renames: [], texts: [], agents: [], places: null, old: nameMap(), source: null, review: null, record: null, pages: null, changed: changes.length > 0, copies: null, kept: null, marks: false, drop: false };
  if (going && !again) countMisses(P, S);
  if (changes.length && !S.update) takeCode(P, S, scope, changes, run);
  if (changes.length && S.update && !again) {
    const stop = takeUpdateCode(P, S, scope, changes, run);
    if (stop) return out(stop.join('\n'));
  }
  if (opts.retry) {
    S.misses = nameMap();
    if (S.update && S.update.build && S.update.phase === 'build' && S.update.fails >= BUILDER_TRIES) {
      Object.assign(S.update, { fails: 0, back: [], reorder: true });
      [buildPath(P, 'build.txt'), buildPath(P, 'build.last.txt')].forEach(function (f) { if (fs.existsSync(f)) run.removes.push(f); });
    }
    // R44: a mapping that stopped is tried anew: its last answer and what was sent back with it go
    Object.keys(S.maps).forEach(function (n) {
      if (S.maps[n].done || S.maps[n].fails < TRIES) return;
      delete S.maps[n].back;
      [mapPath(P, n, '.json'), mapPath(P, n, '.last.json')].forEach(function (f) { if (fs.existsSync(f)) run.removes.push(f); });
    });
    [S.outline].concat(Object.keys(S.maps).map(function (n) { return S.maps[n]; })).forEach(function (step) { step.fails = 0; });
    S.reviewFails = 0;
    if (S.check) {
      S.check.rounds = 0; S.open = [];
      Object.keys(S.check.slices).forEach(function (n) { S.check.slices[n].tries = 0; });
    }
  }
  // R49: --retry looks at a change after the build as at the work of the builder
  const lines = (late.length && lateChanges(P, S, scope, run)) || (S.update && S.update.confirm ? confirmLines(P, S) : reverseStep(P, S, scope, run, opts));
  // at the end of a run the files of its agents go
  const review = reviewFiles(P);
  const spent = run.record ? [reverseDir(P), review.request, review.answer, review.kept, P.statePath('failed.txt')] : [];
  // R14: every path that the step writes, renames or deletes, and every one that its agents are told to write, before the first write
  P.mustWrite([P.statePath('reverse.json')].concat(P.ignorePaths(), run.removes, run.record ? recordPaths(P) : run.places ? [P.statePath('places.json')] : [],
    run.review ? [P.statePath('review.json')] : [], run.pages ? run.pages.files : [],
    run.renames.reduce(function (all, r) { return all.concat(r); }, []), run.texts.map(function (t) { return t.file; }), run.agents,
    run.copies ? run.copies.files.map(function (f) { return path.join(run.copies.dir, f); }) : [], run.kept ? run.kept.files.map(function (f) { return keptPath(P, run.kept.n, f); }) : [], spent.map(function (f) { return isFolder(f) ? f + path.sep : f; })));
  P.ensureIgnore();
  run.removes.forEach(function (f) { fs.rmSync(f, { force: true }); });
  // an answer is renamed before the state says that it was read: a run that stops in between asks for it again
  run.renames.forEach(function (r) { fs.rmSync(r[1], { force: true }); fs.renameSync(r[0], r[1]); });
  if (run.source) run.source.save();
  if (run.review) P.writeState('review.json', run.review);
  if (run.record) { writeRecord(P, run.record, opts); if (run.pages) run.pages.write(); }
  else if (run.places) P.writeState('places.json', run.places);
  if (run.copies) {
    fs.rmSync(run.copies.dir, { recursive: true, force: true });
    run.copies.files.forEach(function (f) {
      const to = path.join(run.copies.dir, f);
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.writeFileSync(to, fs.readFileSync(path.join(P.root, f)));
    });
  }
  if (run.kept) {
    writeKept(P, run.kept.n, run.kept.files);
  }
  spent.forEach(function (f) { fs.rmSync(f, { recursive: true, force: true }); });
  run.texts.forEach(function (t) { fs.mkdirSync(path.dirname(t.file), { recursive: true }); fs.writeFileSync(t.file, t.text, 'utf8'); });
  if (run.drop) fs.rmSync(P.statePath('reverse.json'), { force: true });
  else {
    // R50: the marks are taken when all is written: of every file before a builder, else of kavana.json and .kavana/ from
    // a step that someone else works on
    delete S.watch;
    delete S.watchSkip;
    const stepped = lines.some(function (x) { return /^STEP: /.test(x); }), building = !!S.update && !!S.update.build && S.update.phase === 'build' && !!S.update.work;
    if (run.marks && building) S.update.marks = projectMarks(P);
    else if (stepped && !building) {
      S.watch = watchMarks(P);
      S.watchSkip = nameMap();
      run.agents.forEach(function (f) { S.watchSkip[slash(path.relative(path.resolve(P.root), f))] = true; });
    }
    // R49: from a step of the checks or of the check, the Kavana files stay as they are
    if (pastBuild(S.update && S.update.build ? S.update : null) && (S.update.confirm || lines.some(function (x) { return /^STEP: (?:THE PROJECT'S OWN CHECKS|CHECK)\b|^STOP: THIS PROJECT NAMES COMMANDS/.test(x); }))) S.update.said = saidMark(P);
    else if (S.update) delete S.update.said;
    writeReverseState(P, S);
  }
  out(lines.join('\n'));
}
// what the Kavana files say, and who may use what, in one fingerprint
function saidMark(P) { return hash32(JSON.stringify([declaredTexts(P.A), unitsSaid(P.A)])); }
