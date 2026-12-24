/* =====================================================================
   Kavana for existing code: the plan that every first mapping starts with, and the areas of code that is large or of which
   a part is asked for first. Such code is cut into areas, each a small mapping of its own, and kavana next goes from one to the next; reverse-next.js does each as a whole
   mapping. kavana/<area>/ holds the Kavana files, the mapping and report.md of an area, .kavana/areas/<area>/ its state,
   kavana/areas.json the list, and kavana/overview.md the table to read. Size only changes how many areas there are, and
   a finished area stays. The tool can always cut by folders, and the plan of the agent kavana-map-planner improves that cut.
   Also here: kavana look and kavana only. It uses cli.js, reverse-next.js and planned.js.
   ===================================================================== */

// The cut makes areas of up to this many lines, but for a single larger file, which is an area of its own. Code of more
// than RUN_LINES (reverse-next.js) is mapped in areas, and an area that grew past it is cut again.
const AREA_LINES = 8000;
// The survey reads at most this many bytes of code and tells the lines of the rest by their bytes
// (KAVANA_SURVEY_BYTES lowers it for a test)
const SURVEY_BYTES = 200e6;
const AREAS_FILE = 'areas.json', OVERVIEW_FILE = 'overview.md', REPORT_FILE = 'report.md', PLAN_FILE = 'plan.md';
// Windows keeps these names for devices: no folder of an area can carry one
const DEVICE_NAME = /^(?:con|prn|aux|nul|com\d|lpt\d)$/;
// Measured on a trial. While they are empty, kavana look says neither a time nor a price.
const MINUTES_PER_1000_LINES = 10.6, USD_PER_1000_LINES = 3.38;
const AREA_SHEET_NOTE = 'This is one area of a larger code base. That code of another area is not on this sheet is no error.';
// these STOPs of a first mapping are not the fault of the area: they stop, and the area is not set aside
const REALLY_STOPS = /^STOP: (?:THE AGENT \S+ LEFT NO ANSWER|THE CODE CHANGED|KAVANA\.JSON OR FILES)/;

// ---------------------------------------------------------------- paths
function normalPath(x) { return slash(x).replace(/^(\.?\/)+|\/+$/g, ''); }
function leaveSet(settings) { return new Set((settings.leave || []).map(normalPath)); }
function parentOf(p) { return p.slice(0, Math.max(0, p.lastIndexOf('/'))); }
function baseOf(p) { return p.replace(/\/+$/, '').split('/').pop(); }
// whether a file or an entry of an area is p, or stands below it
function within(x, p) { return x === p || x.indexOf(p + '/') === 0; }
function plural(n, word) { return n + ' ' + word + (n === 1 ? '' : 's'); }
// a time in minutes, in words: "N minutes" under 90, then "N hours" under 48 hours, then "N days"
function durationWords(minutes) {
  if (minutes < 90) return plural(Math.round(minutes), 'minute');
  if (minutes < 48 * 60) return plural(Math.round(minutes / 60), 'hour');
  return plural(Math.round(minutes / 1440), 'day');
}
function sumLines(files) { return files.reduce(function (n, f) { return n + f.lines; }, 0); }
// a JSON file of the tool, or null when it is not there or is not JSON
function readQuiet(file) { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return null; } }

// ---------------------------------------------------------------- the walk and the survey
// What kavana.json leaves out, and what its "read" takes in: { leave: paths, read: the entries of "read", endings: those of
// them that are endings, as ".xml" }
function scopeOf(settings) {
  const read = (settings.read || []).map(normalPath).filter(Boolean);
  return { leave: leaveSet(settings), read: new Set(read), endings: read.filter(function (x) { return x[0] === '.' && x.indexOf('/') < 0; }).map(function (x) { return x.toLowerCase(); }) };
}
// how "read" names the file r: 'file' by its path, 'folder' by a folder above it, 'ending' by its ending, or null
function heldBy(scope, r) {
  if (!scope.read.size) return null;
  if (scope.read.has(r)) return 'file';
  for (let at = parentOf(r); at; at = parentOf(at)) if (scope.read.has(at)) return 'folder';
  const name = r.split('/').pop().toLowerCase();
  return scope.endings.some(function (e) { return name.slice(-e.length) === e; }) ? 'ending' : null;
}
// whether an entry of "read" leads into the folder r: it is that folder, or one above it, or what is in it
function reaches(scope, r) { return Array.from(scope.read).some(function (p) { return within(p, r) || within(r, p); }); }
// The walk of the files of the code, for codeInScope (cli.js) and the survey: the folder of the Kavana files, what "leave"
// names, dot folders, the folders that are never walked and what .gitignore names (read at every walk) are not walked, and of
// the rest those that enter takes. "read" takes in what a kind, .gitignore or a folder that is never walked leave out: a file
// or a folder by its path, a kind by its ending (which opens no folder). "leave" wins over it, and it takes in no file that
// may hold secrets. see(what, path, full, stat, how): 'code' (how: { named: "read" names the file, byRead: it is code by
// "read" only }), 'other' (another kind, or over BIG_FILE), 'link', 'secret', 'left' (a file that "leave" names), 'ignored' (a
// file, or a folder with "/", that .gitignore names), 'pruned' (a folder that is never walked). from: the folder that the walk
// starts in.
function walkScope(root, scope, source, enter, see, from) {
  // a .gitignore holds for what is below its folder
  const rulesIn = function (dir, rel) { const file = path.join(dir, '.gitignore'); return isFile(file) ? ignoreRules(file, rel, []) : []; };
  const ignored = function (rules, r, name, isDir) { const x = ruleFor(rules, r, name, isDir); return !!x && !x.keep; };
  // shut: the folder is walked only because "read" leads into it, and only the files that it names count there
  const walk = function (dir, rel, above, shut) {
    const rules = shut ? above : above.concat(rulesIn(dir, rel));
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const r = rel ? rel + '/' + e.name : e.name, full = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (r === source || scope.leave.has(r) || e.name === '.git' || e.name === '.kavana') continue;
        const dot = e.name[0] === '.', never = neverWalked(dir, e.name), out = !shut && ignored(rules, r, e.name, true);
        if (!shut && !dot && !never && !out) { if (!enter || enter(r)) walk(full, r, rules, false); continue; }
        // told as left out, unless "read" names it or a folder above it
        const held = heldBy(scope, r);
        if (!shut && !dot && held !== 'file' && held !== 'folder') { if (never) see('pruned', r); else see('ignored', r + '/'); }
        if (reaches(scope, r) && (!enter || enter(r))) walk(full, r, rules, true);
        continue;
      }
      let how = heldBy(scope, r);
      if (shut && how !== 'file' && how !== 'folder') continue;
      if (scope.leave.has(r)) { see('left', r, full); continue; }
      if (!e.isFile()) { see('link', r, full); continue; }   // a link is neither a folder nor a file here
      const kind = fileKind(r);
      if (kind === 'secret') { see('secret', r, full); continue; }
      // a folder takes in no note, picture, licence or lock file
      if (how === 'folder' && kind !== 'code' && unreadKind(r) === null) how = null;
      const out = !shut && ignored(rules, r, e.name, false);
      if (!how && out) { see('ignored', r, full); continue; }
      if (!how && kind !== 'code') { see('other', r, full); continue; }
      const st = fs.statSync(full);
      if (st.size > BIG_FILE && how !== 'file') { see('other', r, full, st); continue; }
      see('code', r, full, st, { named: how === 'file', byRead: !!how && (shut || out || kind !== 'code' || st.size > BIG_FILE) });
    }
  };
  let rules = [], shut = false;
  if (from) {
    // the way to the folder: the rules of the folders above it, and whether it is walked at all
    const parts = from.split('/');
    for (let i = 0; i < parts.length; i++) {
      const rel = parts.slice(0, i).join('/'), dir = path.join(root, rel), at = parts.slice(0, i + 1).join('/');
      if (parts[i] === '.git' || parts[i] === '.kavana') return;
      if (shut) continue;
      rules = rules.concat(rulesIn(dir, rel));
      shut = parts[i][0] === '.' || neverWalked(dir, parts[i]) || ignored(rules, at, parts[i], true);
    }
    if (shut && !reaches(scope, from)) return;
  }
  walk(from ? path.join(root, from) : root, from || '', rules, shut);
}
// Only the paths, bytes and lines of the code, never its texts: millions of lines must not fill the memory. Past the limit a
// file is not opened: it is counted by its size only when at least half of the opened files of its ending were code, and of
// an ending that was not met before up to LATE_SAMPLES are opened. o: { holds: the files that count, enter: the folders that
// are walked, from, exact: every file is read }. byRead marks a file that is code by "read" only.
const LATE_SAMPLES = 5;
function surveyCode(root, scope, source, o) {
  const env = process.env.KAVANA_SURVEY_BYTES, limit = o.exact ? Infinity : env && +env >= 0 ? +env : SURVEY_BYTES;
  const res = { files: [], secret: [], other: [], pruned: [], ignored: [], estimated: false };
  const endings = nameMap();
  let read = 0, codeBytes = 0, counted = 0;
  walkScope(root, scope, source, o.enter, function (what, r, full, st, how) {
    if (what === 'pruned') { res.pruned.push(r); return; }
    if (what === 'ignored') { res.ignored.push(r); return; }
    if (what === 'left') return;
    if (what === 'secret') { res.secret.push(r); return; }
    if (o.holds && !o.holds(r)) return;
    if (what !== 'code') { res.other.push(r); return; }
    const ext = extensionOf(r), of = endings[ext] || (endings[ext] = { early: false, opened: 0, code: 0 });
    const file = { file: r, bytes: st.size, lines: -1 };
    if (how.byRead) file.byRead = true;
    if (!how.named && read >= limit && (of.early || of.opened >= LATE_SAMPLES)) {
      if (of.code * 2 >= of.opened) res.files.push(file); else res.other.push(r);
      return;
    }
    if (read < limit) of.early = true;
    const got = codeOf(fs.readFileSync(full), how.named);
    read += st.size; of.opened++;
    if (got === 'secret') { res.secret.push(r); return; }
    if (got === 'other') { res.other.push(r); return; }
    of.code++;
    if (how.named && isPacked(got.text)) file.byRead = true;
    file.lines = linesOfCode(got.text);
    codeBytes += st.size; counted += file.lines;
    res.files.push(file);
  }, o.from);
  const perLine = counted ? codeBytes / counted : 40;
  res.files.forEach(function (f) { if (f.lines < 0) { f.lines = f.bytes ? Math.max(1, Math.round(f.bytes / perLine)) : 0; res.estimated = true; } });
  res.files = res.files.filter(function (f) { return f.lines > 0; });
  return res;
}
// the code at one path of the project, as the survey tells it: none when the path is left out or is never walked
function codeUnder(root, scope, source, p) {
  const full = path.join(root, p), parts = p.split('/');
  if (!fs.existsSync(full) || within(p, source)) return [];
  if (parts.some(function (x, i) { const at = parts.slice(0, i + 1).join('/'); return scope.leave.has(at) || fs.lstatSync(path.join(root, at)).isSymbolicLink(); })) return [];
  if (isFolder(full)) return surveyCode(root, scope, source, { from: p, exact: true }).files;
  return surveyCode(root, scope, source, { from: parentOf(p), exact: true, holds: function (f) { return f === p; }, enter: function () { return false; } }).files;
}

// ---------------------------------------------------------------- who holds a file
// An area holds the files that its entries name, "a/file.py" or "a/folder/", and where two entries hold one file the longer
// one takes it. So a new file joins the area of its folder.
function areaOwners(areas) {
  const files = new Map(), folders = new Map(), below = new Map();
  areas.forEach(function (a) {
    const inner = new Set();
    below.set(a, inner);
    a.code.forEach(function (e) {
      const at = e.slice(-1) === '/' ? folders : files;
      if (!at.has(e)) at.set(e, a);
      for (let d = parentOf(e.replace(/\/$/, '')); d; d = parentOf(d)) inner.add(d);
    });
  });
  const entryAbove = function (d) { for (; d; d = parentOf(d)) if (folders.has(d + '/')) return d + '/'; return null; };
  const folder = function (d) { const e = entryAbove(d); return e === null ? null : folders.get(e); };
  return {
    of: function (f) { return files.get(f) || folder(parentOf(f)); },
    entryOf: function (f) { return files.has(f) ? f : entryAbove(parentOf(f)); },
    // the area of the nearest folder entry at d or above it
    folder: folder,
    enters: function (a, d) { return folder(d) === a || below.get(a).has(d); }
  };
}

// ---------------------------------------------------------------- the cut by folders
// A folder of up to AREA_LINES lines is one piece, a larger one is cut into its files and folders, and small neighbours are
// merged up to AREA_LINES. files: [{ file, lines }]. Returns the groups { pieces, lines, joins, big }: a piece is
// { path, file, files, lines } (file: it is a file, else a folder), joins are the cut folders whose new files the group
// takes, and big is a single file over AREA_LINES.
function cutByFolders(files) {
  const top = { path: '', dirs: new Map(), files: [], lines: 0 };
  files.forEach(function (f) {
    const parts = f.file.split('/');
    let at = top;
    at.lines += f.lines;
    for (let i = 0; i < parts.length - 1; i++) {
      let next = at.dirs.get(parts[i]);
      if (!next) at.dirs.set(parts[i], next = { path: at.path ? at.path + '/' + parts[i] : parts[i], dirs: new Map(), files: [], lines: 0 });
      next.lines += f.lines;
      at = next;
    }
    at.files.push(f);
  });
  const filesBelow = function (node, into) {
    node.files.forEach(function (f) { into.push(f); });
    node.dirs.forEach(function (d) { filesBelow(d, into); });
    return into;
  };
  const group = function (piece) { return { pieces: [piece], lines: piece.lines, joins: [], big: piece.file && piece.lines > AREA_LINES }; };
  const cut = function (node) {
    if (node.path && node.lines <= AREA_LINES) return [group({ path: node.path, file: false, files: filesBelow(node, []), lines: node.lines })];
    const items = node.files.slice().sort(function (a, b) { return a.file < b.file ? -1 : 1; }).map(function (f) { return group({ path: f.file, file: true, files: [f], lines: f.lines }); });
    Array.from(node.dirs.keys()).sort().forEach(function (k) { cut(node.dirs.get(k)).forEach(function (g) { items.push(g); }); });
    const merged = [];
    items.forEach(function (g) {
      const last = merged[merged.length - 1];
      if (!last || last.lines + g.lines > AREA_LINES) { merged.push(g); return; }
      g.pieces.forEach(function (p) { last.pieces.push(p); });
      g.joins.forEach(function (d) { last.joins.push(d); });
      last.lines += g.lines;
    });
    // the folder itself joins the group of its own files, so that a new file joins them
    if (node.path) {
      const home = merged.find(function (g) { return !g.big && g.pieces.some(function (p) { return p.file && parentOf(p.path) === node.path; }); }) || merged.find(function (g) { return !g.big; });
      if (home) home.joins.push(node.path);
    }
    return merged;
  };
  return top.lines ? cut(top) : [];
}
// The entries of the groups. usable(folder): whether an entry of the whole folder takes no file of another area.
// others: the folder entries of the areas that are not among these.
function entriesOfGroups(groups, usable, others) {
  const lists = groups.map(function (g) {
    const L = [];
    g.joins.forEach(function (d) { if (usable(d)) L.push(d + '/'); });
    g.pieces.forEach(function (p) {
      if (p.file) L.push(p.path);
      else if (usable(p.path)) L.push(p.path + '/');
      else p.files.forEach(function (f) { L.push(f.file); });
    });
    return L;
  });
  // an entry under a folder entry of its own group, with no folder entry of another between them, says nothing more
  const folders = new Map();
  (others || []).forEach(function (e) { folders.set(e, -1); });
  lists.forEach(function (L, i) { L.forEach(function (e) { if (e.slice(-1) === '/') folders.set(e, i); }); });
  return lists.map(function (L, i) {
    return L.filter(function (e) {
      for (let d = parentOf(e.replace(/\/$/, '')); d; d = parentOf(d)) if (folders.has(d + '/')) return folders.get(d + '/') !== i;
      return true;
    });
  });
}
// a name of an area from the name of a folder or a file: 1 to 40 of a-z, 0-9 and -, and no name of a device
function slugOf(text) {
  const s = String(text).replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '') || 'area';
  return DEVICE_NAME.test(s) ? s + '-code' : s;
}
// that name, else with the name of the folder above, else with a number: as no area and no folder has it yet. numbered
// keeps the next number of each name, so that thousands of areas of one folder are named at once.
function freeName(base, parent, taken) {
  const name = slugOf(base);
  let n = name;
  if (taken.has(n) && parent) n = slugOf(baseOf(parent) + '-' + name);
  if (taken.has(n)) {
    const numbered = taken.numbered || (taken.numbered = new Map());
    let i = numbered.get(name) || 2;
    do { n = name.slice(0, 39 - String(i).length).replace(/-+$/, '') + '-' + i; i++; } while (taken.has(n));
    numbered.set(name, i);
  }
  taken.add(n);
  return n;
}
// The largest piece names a group: a folder by its name, a file by the name of its folder, and a single large file or a
// file at the top by its own name
function groupName(g, taken) {
  let best = g.pieces[0];
  g.pieces.forEach(function (p) { if (p.lines > best.lines) best = p; });
  const at = best.file && !g.big && parentOf(best.path) ? parentOf(best.path) : best.path;
  return freeName(at === best.path && best.file ? baseOf(at).replace(/\.[^.]*$/, '') : baseOf(at), parentOf(at), taken);
}
function whyOf(entries) { return entries.slice(0, 3).map(oneLine).join(', ') + (entries.length > 3 ? ' and ' + (entries.length - 3) + ' more' : ''); }
function groupWhy(g) { return whyOf(g.pieces.map(function (p) { return p.file ? p.path : p.path + '/'; })); }
// the areas that the tool cuts by folders alone, out of files that no area holds. usable: which folders an entry may name
function toolCut(files, taken, usable) {
  const groups = cutByFolders(files), lists = entriesOfGroups(groups, usable || function () { return true; });
  return groups.map(function (g, i) { return { name: groupName(g, taken), code: lists[i], lines: g.lines, why: groupWhy(g) }; });
}

// ---------------------------------------------------------------- the list of the areas
function areasProblem(v) {
  if (jsonKind(v) !== 'an object' || v.form !== FORM) return 'it is not a list of areas of this version';
  if (typeof v.about !== 'string' || typeof v.planned !== 'boolean' || !Array.isArray(v.areas)) return 'a part of it is missing';
  const isEntry = function (e) { return typeof e === 'string' && e !== '' && !/\\|^\/|^[A-Za-z]:/.test(e) && e.split('/').indexOf('..') < 0; };
  const names = new Set();
  for (const a of v.areas) {
    if (jsonKind(a) !== 'an object' || typeof a.name !== 'string' || !SLICE_NAME.test(a.name) || DEVICE_NAME.test(a.name) || names.has(a.name)) return 'the name of an area is not one name of 1 to 40 of a-z, 0-9 and -';
    names.add(a.name);
    if (!Array.isArray(a.code) || !a.code.every(isEntry) || typeof a.lines !== 'number' || typeof a.why !== 'string') return 'the area ' + a.name + ' has no list of its files and folders, no number of lines or no why';
    if (['leave', 'aside'].some(function (k) { return a[k] !== undefined && typeof a[k] !== 'string'; })) return '"leave" and "aside" of the area ' + a.name + ' are texts';
  }
  return null;
}
// the list of the areas of a project, or null when it has none
function readAreas(root, F) {
  const file = path.join(F.srcDir, AREAS_FILE);
  if (!fs.existsSync(file)) return null;
  let v, bad;
  try { v = JSON.parse(fs.readFileSync(file, 'utf8')); bad = areasProblem(v); } catch (e) { if (!(e instanceof SyntaxError)) throw e; bad = 'it is not valid JSON'; }
  if (bad) fail(slash(path.relative(path.resolve(root), file)) + ' is not the list of areas as the tool writes it: ' + bad + '. Put the file back as it is in the repository, or delete it: the code is then cut into areas anew. Nothing was done.');
  return v;
}
// what kavana next, look and only know of the project: ctx = { root, F, src, only, scope, list, survey }
function areaContext(root, F, settings, list, survey) {
  return {
    root: root, F: F, src: slash(path.relative(path.resolve(root), F.srcDir)), scope: scopeOf(settings), survey: survey || null,
    only: (settings.only || []).map(normalPath).filter(Boolean), list: list || { form: FORM, about: '', planned: false, areas: [] }
  };
}
function areaStateFile(ctx, a, name) { return path.join(ctx.root, '.kavana', 'areas', a.name, name); }
// left: the plan left it out; aside: it was set aside; work: its mapping is under way; done: its mapping is there; else waits
function areaStatus(ctx, a) {
  if (a.leave !== undefined) return 'left';
  if (a.aside !== undefined) return 'aside';
  const s = readQuiet(areaStateFile(ctx, a, 'reverse.json'));
  if (s && s.done === false) return 'work';
  return fs.existsSync(path.join(ctx.F.srcDir, a.name, MAP_FILE)) ? 'done' : 'waits';
}
// with "only": whether all that the area holds was asked for
function isAsked(a, only) { return a.code.every(function (e) { return only.some(function (p) { return within(e, p); }); }); }
// the names that an area or a folder has
function usedAreaNames(ctx) {
  const taken = new Set(ctx.list.areas.map(function (a) { return a.name; }));
  [ctx.F.srcDir, path.join(ctx.root, '.kavana', 'areas')].forEach(function (d) { if (isFolder(d)) fs.readdirSync(d).forEach(function (n) { taken.add(n.toLowerCase()); }); });
  return taken;
}

// ---------------------------------------------------------------- writing
// R14: no write through a link, as everywhere in a project of existing code
function writeChecked(root, file, text) {
  const no = mayWrite(root, [file]);
  if (no) fail(no, 2);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text, 'utf8');
}
// A file that the steps watch or the builder may not change (kavana.json, areas.json, overview.md), written by the tool while
// agents work: the marks of the steps that wait are made anew, where they stood right before, so that only a change of an
// agent stops them (R50)
function writeWatched(root, rel, text) {
  const mark = function () { return projectMarks({ root: root, stateName: '.kavana' }, rel)[rel]; };
  const was = mark();
  writeChecked(root, path.join(root, rel), text);
  const now = mark(), base = path.join(root, '.kavana'), areas = path.join(base, 'areas');
  // only the steps of an area and of the plan watch areas.json
  const states = (rel === 'kavana.json' ? [path.join(base, 'reverse.json')] : []).concat(path.join(base, 'areas-plan', 'state.json'),
    isFolder(areas) ? fs.readdirSync(areas).map(function (n) { return path.join(areas, n, 'reverse.json'); }) : []);
  states.forEach(function (f) {
    const s = readQuiet(f);
    if (!s || (s.seal !== undefined && s.seal !== sealOf(s))) return;
    // no step watches the overview; the guard of a builder watches every file
    const marked = [baseOf(rel) === OVERVIEW_FILE ? null : s.watch, s.update && s.update.marks].filter(function (m) { return m && m[rel] === was; });
    if (!marked.length) return;
    marked.forEach(function (m) { if (now === undefined) delete m[rel]; else m[rel] = now; });
    if (s.seal !== undefined) s.seal = sealOf(s);
    writeChecked(root, f, JSON.stringify(s, null, 2) + '\n');
  });
}
// kavana/areas.json when it changes, and the table to read
function saveAreas(ctx) {
  const file = path.join(ctx.F.srcDir, AREAS_FILE), text = JSON.stringify(ctx.list, null, 2) + '\n';
  if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) writeWatched(ctx.root, ctx.src + '/' + AREAS_FILE, text);
  writeOverview(ctx);
}
function writeOverview(ctx) {
  const cell = function (x) { return oneLine(maskShapes(String(x))).replace(/\|/g, '\\|'); };
  const rows = ctx.list.areas.map(function (a) {
    const status = areaStatus(ctx, a), review = status === 'done' ? readQuiet(areaStateFile(ctx, a, 'review.json')) : null;
    const name = status === 'done' && fs.existsSync(path.join(ctx.F.srcDir, a.name, REPORT_FILE)) ? '[' + a.name + '](' + a.name + '/' + REPORT_FILE + ')' : a.name;
    const what = review && typeof review.summary === 'string' && review.summary ? review.summary : a.why;
    const state = status === 'left' ? 'left out by the plan: ' + a.leave : status === 'aside' ? 'set aside: ' + a.aside : status === 'work' ? 'half done' : status === 'done' ? 'mapped' : 'waits';
    return '| ' + [name, a.lines, cell(what), cell(state)].join(' | ') + ' |';
  });
  const text = ['# The areas', ''].concat(ctx.list.about ? [oneLine(maskShapes(ctx.list.about)), ''] : [], ['| Area | Lines | What it is | State |', '|---|---|---|---|'], rows).join('\n') + '\n';
  const file = path.join(ctx.F.srcDir, OVERVIEW_FILE);
  if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) writeWatched(ctx.root, ctx.src + '/' + OVERVIEW_FILE, text);
}
function ensureIgnoreOf(root, settings) {
  const f = path.join(root, '.gitignore'), old = isFile(f) ? fs.readFileSync(f, 'utf8') : null, now = ignoreText(old, settings, '.');
  if (now !== old) writeChecked(root, f, now);
}

// ---------------------------------------------------------------- one area
// What loadProject is told of the area: what it holds (codeInScope), and what the requests say of it
function areaScope(root, F, areas, area) {
  const owners = areaOwners(areas), rel = function (p) { return slash(path.relative(path.resolve(root), p)); };
  return {
    name: area.name, source: rel(F.srcDir), listFile: rel(path.join(F.srcDir, AREAS_FILE)),
    others: areas.filter(function (a) { return a !== area && a.leave === undefined; }).map(function (a) { return a.name; }),
    holds: function (f) { return owners.of(f) === area; },
    enters: function (d) { return owners.enters(area, d); },
    inside: function (p) { return owners.of(p) === area || owners.folder(p) === area; }
  };
}
function loadArea(root, F, areas, area, how) { return loadProject(root, Object.assign({}, how, { area: areaScope(root, F, areas, area) })); }
// the line about the area in the outline, map and review requests
function areaNote(P) {
  const others = P.area.others;
  return 'This is the area ' + P.area.name + (others.length
    ? ', one of ' + (others.length + 1) + ' of a larger code base. The others are described on their own: ' + others.slice(0, 30).join(', ') + (others.length > 30 ? ' and ' + (others.length - 30) + ' more' : '') + '.'
    : ', a part of a larger code base. The rest of it is described on its own.')
    + ' Describe only the files listed here, and give places only in them. Say in words what this code uses of ' + (others.length ? 'another area' : 'the rest') + ', and declare nothing of it. An area without pages declares no website.';
}
// a review request, with that line after its first one
function areaNoted(P, request) {
  if (!P.area) return request;
  const at = request.indexOf('\n');
  return request.slice(0, at + 1) + areaNote(P) + request.slice(at);
}

// ---------------------------------------------------------------- the areas as they are now
// The area with its lines counted exactly, and cut again when it grew past one run in more than one file. false: it holds
// no code any more, and is dropped from the list.
function countArea(ctx, area) {
  const owners = areaOwners(ctx.list.areas);
  const files = surveyCode(ctx.root, ctx.scope, ctx.src, { exact: true, holds: function (f) { return owners.of(f) === area; }, enter: function (d) { return owners.enters(area, d); } }).files;
  if (!files.length) { dropArea(ctx, area); return false; }
  const lines = sumLines(files);
  if (lines > RUN_LINES && files.length > 1) splitArea(ctx, area, files, owners);
  else area.lines = lines;
  saveAreas(ctx);
  return true;
}
function dropArea(ctx, area) {
  ctx.list.areas.splice(ctx.list.areas.indexOf(area), 1);
  saveAreas(ctx);
}
// The first part keeps the name of the area, and the entries that no other part takes, so that new files still join it
function splitArea(ctx, area, files, owners) {
  const others = ctx.list.areas.filter(function (a) { return a !== area; });
  const folders = others.reduce(function (L, a) { return L.concat(a.code.filter(function (e) { return e.slice(-1) === '/'; })); }, []);
  const groups = cutByFolders(files), lists = entriesOfGroups(groups, function (d) { return owners.folder(d) === area; }, folders);
  const taken = usedAreaNames(ctx);
  const parts = groups.slice(1).map(function (g, i) { return { name: groupName(g, taken), code: lists[i + 1], lines: g.lines, why: groupWhy(g) }; });
  const claimed = new Set(parts.reduce(function (L, p) { return L.concat(p.code); }, []));
  area.code = Array.from(new Set(lists[0].concat(area.code.filter(function (e) { return !claimed.has(e); }))));
  area.lines = groups[0].lines;
  ctx.list.areas.splice.apply(ctx.list.areas, [ctx.list.areas.indexOf(area) + 1, 0].concat(parts));
}
// With "only": the asked code that no asked area holds becomes an area of its own, placed first
function askedAreas(ctx) {
  let changed = false;
  ctx.list.areas.forEach(function (a) { if (a.leave !== undefined && isAsked(a, ctx.only)) { delete a.leave; changed = true; } });
  ctx.only.slice().reverse().forEach(function (p) {
    const files = codeUnder(ctx.root, ctx.scope, ctx.src, p);
    const owners = areaOwners(ctx.list.areas);
    // taken: the files of no area, or of a waiting or left out area that was not asked for
    const takes = function (a) { return !a || (!isAsked(a, ctx.only) && ['waits', 'left'].indexOf(areaStatus(ctx, a)) >= 0); };
    const mine = files.filter(function (f) { return takes(owners.of(f.file)); });
    if (!mine.length) return;
    // an entry of the folder takes new files too, unless files under it stay with an area whose entry is above it
    const above = files.some(function (f) { return !takes(owners.of(f.file)) && !within(owners.entryOf(f.file), p); });
    const from = new Set(mine.map(function (f) { return owners.of(f.file); }).filter(Boolean));
    from.forEach(function (a) {
      a.lines = Math.max(0, a.lines - sumLines(mine.filter(function (f) { return owners.of(f.file) === a; })));
      a.code = a.code.filter(function (e) { return !within(e, p); });
    });
    ctx.list.areas = ctx.list.areas.filter(function (a) { return a.code.length; });
    const folder = isFolder(path.join(ctx.root, p));
    const name = freeName(folder ? baseOf(p) : baseOf(p).replace(/\.[^.]*$/, ''), parentOf(p), usedAreaNames(ctx));
    ctx.list.areas.unshift({ name: name, code: folder && !above ? [p + '/'] : mine.map(function (f) { return f.file; }), lines: sumLines(mine), why: 'asked for first: ' + p + (folder ? '/' : '') });
    changed = true;
  });
  if (changed) saveAreas(ctx);
}
// the first area that waits (with "only", of those that were asked for), counted; or null
function firstWaiting(ctx) {
  if (ctx.only.length) askedAreas(ctx);
  for (;;) {
    const area = ctx.list.areas.find(function (a) { return areaStatus(ctx, a) === 'waits' && (!ctx.only.length || isAsked(a, ctx.only)); });
    if (!area || countArea(ctx, area)) return area || null;
  }
}
// with "only": the asked code that no area holds
function askedUncovered(ctx) {
  const owners = areaOwners(ctx.list.areas), got = new Map();
  ctx.only.forEach(function (p) { codeUnder(ctx.root, ctx.scope, ctx.src, p).forEach(function (f) { if (!owners.of(f.file)) got.set(f.file, f); }); });
  return { files: Array.from(got.values()) };
}
// the code that no area holds
function uncoveredCode(ctx) {
  if (!ctx.list.areas.length && ctx.survey) return ctx.survey;
  const owners = areaOwners(ctx.list.areas);
  return surveyCode(ctx.root, ctx.scope, ctx.src, { holds: function (f) { return !owners.of(f); }, enter: function (d) { return !owners.folder(d); } });
}

// ---------------------------------------------------------------- the marks of the done areas
// The files of the code of an area and its Kavana files, each by its path, size and time, in one fingerprint: an area whose
// mark is the same is not loaded again
function areaMarks(ctx, areas) {
  const owners = areaOwners(ctx.list.areas), lines = new Map(areas.map(function (a) { return [a, []]; }));
  const one = areas.length === 1 ? areas[0] : null;
  walkScope(ctx.root, ctx.scope, ctx.src, one && function (d) { return owners.enters(one, d); }, function (what, r, full, st) {
    const a = what === 'code' ? owners.of(r) : null;
    if (a && lines.has(a)) lines.get(a).push(r + ' ' + st.size + ' ' + Math.round(st.mtimeMs));
  });
  const kavs = function (dir, rel, into) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) kavs(full, rel + e.name + '/', into);
      else if (/\.(kav|md)$/i.test(e.name) && e.name !== REPORT_FILE) { const st = fs.statSync(full); into.push('kav ' + rel + e.name + ' ' + st.size + ' ' + Math.round(st.mtimeMs)); }
    }
  };
  areas.forEach(function (a) { const dir = path.join(ctx.F.srcDir, a.name); if (isFolder(dir)) kavs(dir, '', lines.get(a)); });
  return new Map(areas.map(function (a) { return [a, hash32(lines.get(a).sort().join('\n'))]; }));
}
// the first done area whose files changed since its last run on this computer, or null
function firstChanged(ctx, tried) {
  const done = ctx.list.areas.filter(function (a) { return !tried.has(a.name) && areaStatus(ctx, a) === 'done'; });
  if (!done.length) return null;
  const now = areaMarks(ctx, done);
  return done.find(function (a) { const was = readQuiet(areaStateFile(ctx, a, 'mark.json')); return !was || was.mark !== now.get(a); }) || null;
}
// a run of an area ended: the lines that it holds now, and the mark of its files
function areaRan(ctx, area, run) {
  if (run.P.areaDone) area.lines = run.P.areaDone.lines;
  saveAreas(ctx);
  writeChecked(ctx.root, areaStateFile(ctx, area, 'mark.json'), JSON.stringify({ form: FORM, mark: areaMarks(ctx, [area]).get(area) }) + '\n');
}

// ---------------------------------------------------------------- kavana next in a project of areas
// One call of kavana next of an area, what it says taken. asked: by the user, for the area is in work or --area names it.
// Where the Kavana files of a mapped area changed, a builder would change the code, and without that word it waits.
function runArea(ctx, area, opts, asked) {
  const P = loadArea(ctx.root, ctx.F, ctx.list.areas, area, { empty: true });
  if (!asked && P.map && !stageOneLines(P).length && changedUnits(P.A, P.map).length) return { waits: true };
  const first = !P.map, said = [];   // first: a first mapping of the area, not an update
  reverseSink = said;
  try { nextReverse(P, opts); } finally { reverseSink = null; }
  return { P: P, first: first, text: said.join('\n') };
}
// One call: a step of one area, the step of the plan, or what ends the run. A finished area is told, and the next call goes on.
function nextAreas(root, found, opts) {
  needPages();
  const ctx = areaContext(root, found.F, found.settings, found.list, found.survey);
  ensureIgnoreOf(root, found.settings);
  // what answers a step goes to the area that printed it; the rest goes to every area that this call runs
  const plain = { date: opts.date, 'go-on': opts['go-on'] };
  let target = null;
  if (opts.area !== undefined) {
    target = ctx.list.areas.find(function (a) { return a.name === opts.area; });
    if (!target) fail('there is no area ' + oneLine(opts.area) + ': the areas are in ' + ctx.src + '/' + OVERVIEW_FILE + '. Nothing was done.');
    if (target.leave !== undefined || target.aside !== undefined) {
      if (!opts.retry) return out([target.aside !== undefined ? 'STOP: THE AREA ' + target.name + ' WAS SET ASIDE: ' + oneLine(target.aside) : 'STOP: THE PLAN LEFT THE AREA ' + target.name + ' OUT: ' + oneLine(target.leave),
        'Tell the user. To map it all the same, run:', toolCommand({ root: root }, 'next --area ' + target.name + ' --retry')].join('\n'));
      delete target.aside; delete target.leave;
      saveAreas(ctx);
    }
    if (areaStatus(ctx, target) === 'waits' && !countArea(ctx, target)) target = null;
  }
  const tried = new Set(), waiting = [];   // waiting: the areas whose code does not follow their Kavana files yet
  for (;;) {
    let area = target || ctx.list.areas.find(function (a) { return areaStatus(ctx, a) === 'work'; });
    const asked = !!area;
    target = null;
    // code that was asked for first and that no area holds is planned first
    if (!area && ctx.only.length) {
      const part = askedUncovered(ctx);
      if (sumLines(part.files)) return planStep(ctx, part, opts);
    }
    if (!area) area = firstWaiting(ctx);
    // all code that no area holds is planned before it is mapped
    if (!area && !ctx.only.length) {
      const rest = uncoveredCode(ctx);
      if (sumLines(rest.files)) return planStep(ctx, rest, opts);
    }
    if (!area) area = firstChanged(ctx, tried);
    if (!area) return endDone(ctx, waiting);
    tried.add(area.name);
    const run = runArea(ctx, area, asked ? opts : plain, asked);
    if (run.waits) { waiting.push(area); continue; }
    const line = run.text.split('\n')[0];
    if (/^STOP: THERE IS NO CODE TO MAP/.test(line)) { dropArea(ctx, area); continue; }
    if (/^STOP: /.test(line) && run.first && !REALLY_STOPS.test(line)) {
      area.aside = line.slice(6);
      saveAreas(ctx);
      noteMissing(root, [['the area ' + area.name + ' could not be mapped: ' + area.aside, 'set aside, and the other areas go on']], opts);
      continue;
    }
    if (/^DONE: THE CODE IS MAPPED TO KAVANA\./.test(line)) return areaDone(ctx, area, run);
    if (/^DONE: /.test(line)) {
      areaRan(ctx, area, run);
      if (/^DONE: NOTHING CHANGED/.test(line) && area.name !== opts.area) continue;
      return out(['AREA DONE: ' + area.name + ': ' + run.text, '', 'To go on, run:', toolCommand({ root: root }, 'next')].join('\n'));
    }
    writeOverview(ctx);   // after a step or a STOP the area is half done
    return out(run.text);
  }
}
// the first mapping of an area ended: its report, the overview, and the short report that goes on
function areaDone(ctx, area, run) {
  writeChecked(ctx.root, path.join(ctx.F.srcDir, area.name, REPORT_FILE), '# ' + area.name + '\n\n````text\n' + run.text + '\n````\n');
  areaRan(ctx, area, run);
  const P = run.P, d = P.areaDone, summary = P.review && P.review.summary, at = ctx.src + '/' + area.name + '/';
  const all = ctx.list.areas.filter(function (a) { return a.leave === undefined; }).length;
  const mapped = ctx.list.areas.filter(function (a) { return areaStatus(ctx, a) === 'done'; }).length;
  out(['AREA DONE: ' + area.name + '   (' + mapped + ' of ' + plural(all, 'area') + ' ' + (mapped === 1 ? 'is' : 'are') + ' mapped)'].concat(
    summary ? [oneLine(maskShapes(summary))] : [], [
      plural(d.lines, 'line') + ' of code in ' + plural(d.files, 'file') + ' · ' + plural(d.kav, 'line') + ' of Kavana · ' + plural(d.questions, 'question') + (d.open ? ' · the check disagrees with ' + plural(d.open, 'description') : '') + (d.unchecked ? ' · ' + plural(d.unchecked, 'part') + ' not checked by a second agent' : '') + (d.marks ? ' · ' + plural(d.marks, 'mark') + ' (// MARK)' : ''),
      'Kavana files: ' + at + '   Report: ' + at + REPORT_FILE + '   All areas: ' + ctx.src + '/' + OVERVIEW_FILE,
      'To read this area in a browser, run: ' + toolCommand(P, 'ide'),
      'The user has not seen this. Write it to them in a few plain words first, then go on without asking.',
      'To go on, run:', toolCommand({ root: ctx.root }, 'next')]).join('\n'));
}
function leftLines(areas) {
  return areas.map(function (a, i) { return (i ? '  ' : 'Left out by the plan (' + areas.length + '): ') + a.code.map(oneLine).join(', ') + '   ' + oneLine(a.leave); });
}
// the lines of code, those of Kavana, and the open questions of these areas
function totalsOf(ctx, areas) {
  let kav = 0, questions = 0;
  areas.forEach(function (a) {
    const dir = path.join(ctx.F.srcDir, a.name);
    if (isFolder(dir)) readKavFiles(dir).forEach(function (x) { kav += linesOfCode(x.text); });
    const review = readQuiet(areaStateFile(ctx, a, 'review.json')) || {}, replies = review.replies || {};
    questions += (review.findings || []).filter(function (f) { return !replies[f.id]; }).length;
  });
  return plural(sumLines(areas), 'line') + ' of code · ' + plural(kav, 'line') + ' of Kavana · ' + plural(questions, 'question');
}
// nothing waits any more, but for the word of the user on the areas of changed
function endDone(ctx, changed) {
  const at = function (s) { return ctx.list.areas.filter(function (a) { return areaStatus(ctx, a) === s; }); };
  const mapped = at('done'), aside = at('aside'), left = at('left'), waits = at('waits').concat(at('work'));
  const rest = ctx.only.length ? uncoveredCode(ctx).files : [];
  const part = ctx.only.length > 0 && (waits.length > 0 || rest.length > 0);
  const all = mapped.length + aside.length + waits.length;
  const run = function (rest) { return toolCommand({ root: ctx.root }, rest); };
  writeOverview(ctx);
  const L = [part ? 'DONE: THE PART THAT WAS ASKED FOR IS MAPPED.'
    : aside.length ? 'DONE: ' + mapped.length + ' OF ' + all + ' AREAS ARE MAPPED, AND ' + aside.length + (aside.length === 1 ? ' WAS' : ' WERE') + ' SET ASIDE.'
      : all === 1 ? 'DONE: THE AREA IS MAPPED TO KAVANA.' : all ? 'DONE: ALL ' + all + ' AREAS ARE MAPPED TO KAVANA.' : 'DONE: NO AREA IS LEFT TO MAP.',
    totalsOf(ctx, mapped)];
  // the marks of the first mappings, in every Kavana file of the areas
  const kavs = nameMap();
  mapped.concat(aside).forEach(function (a) {
    const dir = path.join(ctx.F.srcDir, a.name);
    if (isFolder(dir)) readKavFiles(dir).forEach(function (x) { kavs[ctx.src + '/' + a.name + '/' + x.rel] = x.text; });
  });
  markLines(marksIn(kavs, String)).forEach(function (x, i) { if (!i) L.push(''); L.push(x); });
  if (changed.length) {
    L.push('', 'THE KAVANA FILES OF THESE AREAS CHANGED, AND THE CODE DOES NOT FOLLOW THEM YET (' + changed.length + ')');
    changed.slice(0, 20).forEach(function (a) {
      L.push('  ' + a.name + '   to have an agent change the code, run: ' + run('next --area ' + a.name),
        '           to keep it as a plan and only follow the code, run: ' + run('next --area ' + a.name + ' --build none'));
    });
    if (changed.length > 20) L.push('  and ' + (changed.length - 20) + ' more');
    L.push('The second line builds nothing and needs no yes. Ask the user whether the change is theirs and whether the code should follow it, and run the first line only after a yes. What is planned: ' + run('plan'));
  }
  if (aside.length) {
    L.push('', 'SET ASIDE (' + aside.length + ')');
    aside.forEach(function (a) { L.push('  ' + a.name + '   ' + oneLine(a.aside), '    to try it again, run: ' + run('next --area ' + a.name + ' --retry')); });
  }
  if (part) {
    const waiting = [];
    if (waits.length) waiting.push(plural(waits.length, 'area') + ' (' + waits.slice(0, 20).map(function (a) { return a.name; }).join(', ') + (waits.length > 20 ? ' and more' : '') + ')');
    if (rest.length) waiting.push(plural(sumLines(rest), 'line') + ' of code that no area holds yet');
    L.push('', 'WAITS: ' + waiting.join(', and '), 'To map all the rest, run:', run('only --all'), 'and then:', run('next'));
  }
  if (left.length) L.push.apply(L, [''].concat(leftLines(left)));
  if (fs.existsSync(path.join(ctx.root, MISSING_FILE))) L.push('', missingSaid());
  L.push('', 'All areas: ' + ctx.src + '/' + OVERVIEW_FILE, 'Each mapped area has its report, ' + ctx.src + '/<area>/' + REPORT_FILE + ', and two pages to read it in: ' + run('ide --area <name>'),
    '', 'Tell the user all of this in plain words.');
  out(L.join('\n'));
}

// ---------------------------------------------------------------- the plan
// up to 299 folders, the largest first with those above them, as a tree
function folderTree(files) {
  const sum = new Map();
  files.forEach(function (f) { for (let d = parentOf(f.file); d; d = parentOf(d)) sum.set(d + '/', (sum.get(d + '/') || 0) + f.lines); });
  const shown = new Set();
  Array.from(sum.keys()).sort(function (a, b) { return sum.get(b) - sum.get(a) || (a < b ? -1 : 1); }).forEach(function (d) {
    const chain = [];
    for (let x = d.slice(0, -1); x && !shown.has(x + '/'); x = parentOf(x)) chain.push(x + '/');
    if (shown.size + chain.length <= 298) chain.forEach(function (x) { shown.add(x); });
  });
  const L = Array.from(shown).sort().map(function (d) { return '  '.repeat(d.split('/').length - 2) + oneLine(d) + '   ' + sum.get(d); });
  const top = sumLines(files.filter(function (f) { return f.file.indexOf('/') < 0; }));
  if (top) L.push('(files at the top)   ' + top);
  if (sum.size > shown.size) L.push('and ' + (sum.size - shown.size) + ' smaller folders');
  return L;
}
function planRequest(ctx, rest, tool, answer, back, small) {
  // the files that no agent reads are named, so that the planner opens none and promises nothing of them
  // a part that was asked for is a list of code alone: what is not read is then looked for in all that no area holds
  const seen = rest.other ? rest : uncoveredCode(ctx), secret = seen.secret.slice().sort(), unread = notReadLines(unreadByKind(seen.other));
  const notRead = (secret.length ? ['', 'NOT READ, MAY HOLD SECRETS'].concat(secret.slice(0, 20).map(oneLine), secret.length > 20 ? ['and ' + (secret.length - 20) + ' more'] : []) : [])
    .concat(unread.length ? [''].concat(unread) : []);
  const L = [
    'You are planning how existing code is translated to Kavana. Nothing is translated before your plan.',
    'project:    ' + slash(ctx.root),
    'answer:     ' + slash(answer),
    '',
    'THE SIZE',
    plural(sumLines(rest.files), 'line') + ' of code in ' + plural(rest.files.length, 'file') + (rest.estimated ? ' (a part of them told by their size)' : '')
  ].concat(ctx.list.areas.length ? ['These areas are there already. Their code is not yours: ' + ctx.list.areas.map(function (a) { return a.name; }).slice(0, 50).join(', ')] : [],
    ctx.only.length ? ['The user asked for this part of the code first. Plan this part alone: the rest is planned later.'] : [], [
    '', 'FOLDERS (lines of code)'], folderTree(rest.files), [
    '', 'THE AREAS THAT THE TOOL WOULD CUT BY THE FOLDERS ALONE'],
  tool.slice(0, 200).map(function (a, i) { return (i + 1) + '. ' + a.name + '   ' + a.lines + ' lines   ' + a.why; }),
  tool.length > 200 ? ['and ' + (tool.length - 200) + ' more'] : [], notRead, [
    '', 'ANSWER',
    small ? '{ "about": "", "how": [""], "areas": [], "first": [], "leave": [] }'
      : '{ "about": "", "how": [""], "areas": [ { "name": "orders", "code": ["shop/orders/", "web/orders.js"], "why": "" } ], "first": ["orders"], "leave": [ { "code": "web/lib/", "why": "" } ] }',
    '"about" says what the code is. "how" says in 1 to 12 sentences how it becomes Kavana: what becomes pages, functions, tables or jobs, what Kavana has no word for and goes into a freedom-zone or is said in words, and what is unclear and how you read it. Each sentence has at most 300 characters. Both must be there.',
    small ? 'One mapping takes all of it: name no areas, unless code has to be left out or parts have nothing to do with each other. An entry of "areas" is { "name": "orders", "code": ["shop/orders/"], "why": "" }, and an entry of "leave" { "code": "web/lib/", "why": "" }.'
      : '"areas", "first" and "leave" may be empty. What your answer does not name keeps the areas of the tool.',
    'A name is 1 to 40 of a-z, 0-9 and -, and no two are alike. An entry of "code" is a file, or a folder that ends in /, from the folder of the project. Where two entries hold one file, the longer one takes it.'
  ]);
  if (back && back.length) L.push.apply(L, ['', 'YOUR LAST ANSWER COULD NOT BE USED'].concat(back));
  return L.join('\n') + '\n';
}
// the answer of the planner: { about, how, areas, first, leave }, or { problems }, with about and how when those two stand
function readPlan(raw, rest) {
  const got = jsonInAnswer(raw);
  if (got.error) return { problems: [got.error] };
  const v = got.value, problems = [];
  if (jsonKind(v) !== 'an object') return { problems: [notSo('the answer', v, 'an object')] };
  const list = function (x, what) {
    if (x === undefined || x === null) return [];
    if (Array.isArray(x)) return x;
    problems.push(notSo(what, x, 'a list'));
    return [];
  };
  const text = function (x) { return typeof x === 'string' ? oneLine(maskShapes(x)).trim().slice(0, 300) : ''; };
  const about = text(v.about), how = list(v.how, '"how"').map(text).filter(Boolean).slice(0, 12);
  if (!about) problems.push('"about" says in a sentence what the code is, and it is missing');
  if (!how.length) problems.push('"how" says in 1 to 12 sentences how the code becomes Kavana, and it is missing');
  const files = new Set(rest.files.map(function (f) { return f.file; })), folders = new Set();
  rest.files.forEach(function (f) { for (let d = parentOf(f.file); d; d = parentOf(d)) folders.add(d + '/'); });
  const claimed = new Map(), none = [];
  let used = 0;
  // An entry that names no code that waits is passed over, whatever the reason (a file with no line or of a kind that is not
  // read, code that is mapped already), and an entry named twice stays with the first that named it. Only an answer with
  // entries of which none can be used is sent back.
  const entries = function (codes) {
    return codes.map(function (c) {
      const t = typeof c === 'string' ? slash(c).trim().replace(/^(\.\/)+/, '') : '', bare = t.replace(/\/+$/, '');
      const e = !t.endsWith('/') && files.has(t) ? t : folders.has(bare + '/') ? bare + '/' : null;
      if (e === null) { none.push(oneLine(String(c))); return null; }
      used++;
      if (claimed.has(e)) return null;
      claimed.set(e, true);
      return e;
    }).filter(function (e) { return e !== null; });
  };
  const names = new Set();
  const areas = list(v.areas, '"areas"').map(function (a, i) {
    if (jsonKind(a) !== 'an object' || typeof a.name !== 'string' || !SLICE_NAME.test(a.name) || DEVICE_NAME.test(a.name)) { problems.push('area ' + (i + 1) + ': its "name" is 1 to 40 of a-z, 0-9 and -, and no name that Windows keeps for a device'); return null; }
    if (names.has(a.name)) problems.push('two areas are named ' + a.name);
    names.add(a.name);
    return { name: a.name, code: entries(list(a.code, '"code" of ' + a.name)), why: text(a.why) };
  }).filter(Boolean);
  const leave = list(v.leave, '"leave"').map(function (x, i) {
    if (jsonKind(x) !== 'an object') { problems.push(notSo('entry ' + (i + 1) + ' of "leave"', x, 'an object')); return null; }
    return { code: entries(typeof x.code === 'string' ? [x.code] : list(x.code, '"code" of "leave"')), why: text(x.why) };
  }).filter(function (x) { return x && x.code.length; });
  if (none.length && !used) problems.push('none of the entries that it names holds code that waits: ' + none.slice(0, 10).join(', ') + (none.length > 10 ? ', …' : ''));
  const first = list(v.first, '"first"');
  if (problems.length) return { problems: problems.slice(0, 20), about: about, how: about && how.length ? how : null };
  return { about: about, how: how, areas: areas.filter(function (a) { return a.code.length; }), leave: leave, first: first };
}
// The areas of the plan, what it leaves out, and the areas of the tool for the code that it does not name: those in the order
// of "first", of the plan, then of the tool. tool: the areas of the request.
function applyPlan(ctx, rest, tool, plan) {
  const taken = usedAreaNames(ctx);
  const claims = plan.areas.concat(plan.leave).reduce(function (L, a) { return L.concat(a.code); }, []);
  const claimed = function (e) { return claims.some(function (p) { return e === p || (p.slice(-1) === '/' && e.indexOf(p) === 0); }); };
  const named = plan.areas.map(function (a) { return { said: a.name, area: { name: freeName(a.name, '', taken), code: a.code, lines: 0, why: a.why } }; });
  const left = plan.leave.map(function (x) { return { name: freeName(baseOf(x.code[0]), parentOf(x.code[0].replace(/\/$/, '')), taken), code: x.code, lines: 0, why: x.why || 'left out by the plan', leave: x.why || 'left out by the plan' }; });
  // what the plan took out of an area of the tool no longer names it: the rest is named by what it holds
  const restName = function (code) {
    return groupName({ big: false, pieces: code.map(function (e) {
      const folder = e.slice(-1) === '/';
      const lines = sumLines(rest.files.filter(function (f) { return (folder ? f.file.indexOf(e) === 0 : f.file === e) && !claimed(f.file); }));
      return { path: e.replace(/\/$/, ''), file: !folder, lines: lines };
    }) }, taken);
  };
  const own = tool.map(function (a) {
    const code = a.code.filter(function (e) { return !claimed(e); });
    return { name: code.length && code.length < a.code.length ? restName(code) : freeName(a.name, '', taken), code: code, lines: 0, why: a.why };
  });
  const made = named.map(function (x) { return x.area; }), all = ctx.list.areas.concat(made, left, own), owners = areaOwners(all);
  const fresh = new Set(made.concat(left, own));
  rest.files.forEach(function (f) { const a = owners.of(f.file); if (a && fresh.has(a)) a.lines += f.lines; });
  own.forEach(function (a) { a.why = whyOf(a.code); });
  const said = named.concat(tool.map(function (a, i) { return { said: a.name, area: own[i] }; }));
  const first = plan.first.map(function (n) { const x = said.find(function (y) { return y.said === n; }); return x && x.area; }).filter(function (a, i, L) { return a && L.indexOf(a) === i; });
  const ordered = first.concat(made.concat(own).filter(function (a) { return first.indexOf(a) < 0; }), left);
  ctx.list.areas = ctx.list.areas.concat(ordered.filter(function (a) { return a.lines > 0; }));
  if (!ctx.list.planned) ctx.list.about = plan.about;   // later plans are of code that is new, or of a part
}
// what the planner may not change: kavana.json, the folder of the Kavana files but the overview, and the code, by its size
// and time
function planMarks(ctx) {
  const at = { root: ctx.root, stateName: '.kavana' };
  const res = Object.assign(projectMarks(at, 'kavana.json'), projectMarks(at, ctx.src));
  delete res[ctx.src + '/' + OVERVIEW_FILE];
  walkScope(ctx.root, ctx.scope, ctx.src, null, function (what, r, full, s) { if (s) res[r] = 'size ' + s.size + ' ' + Math.round(s.mtimeMs); });
  return res;
}
// with "only", no area of the plan holds more than what was asked for: an entry above it becomes the files that wait
function askedOnly(ctx, rest, plan) {
  const asked = function (e) { return ctx.only.some(function (p) { return within(e, p); }); };
  const cut = function (x) {
    return Object.assign({}, x, { code: x.code.reduce(function (L, e) {
      return L.concat(asked(e) ? [e] : rest.files.map(function (f) { return f.file; }).filter(function (f) { return f === e || (e.slice(-1) === '/' && f.indexOf(e) === 0); }));
    }, []) });
  };
  return Object.assign({}, plan, { areas: plan.areas.map(cut), leave: plan.leave.map(cut) });
}
// kavana/plan.md, from the answer of the planner: what the code is, how it becomes Kavana, one mapping or the areas in their
// order, and what is left out. Code that is planned later is added under it.
function writePlan(ctx, plan, areas, add) {
  const left = areas ? areas.filter(function (a) { return a.leave !== undefined; }) : [], mapped = areas ? areas.filter(function (a) { return a.leave === undefined; }) : [];
  const body = [oneLine(plan.about), '', '## How the code becomes Kavana', ''].concat(plan.how.map(function (x) { return '- ' + x; }),
    ['', '## The mapping', ''], areas ? mapped.map(function (a, i) { return (i + 1) + '. ' + a.name + ', ' + plural(a.lines, 'line') + (a.why ? ': ' + oneLine(a.why) : ''); }) : ['One mapping of all the code.'],
    left.length ? ['', '## Left out', ''].concat(left.map(function (a) { return '- ' + a.code.map(oneLine).join(', ') + ': ' + oneLine(a.leave); })) : []);
  const file = path.join(ctx.F.srcDir, PLAN_FILE), had = add && fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  writeWatched(ctx.root, ctx.src + '/' + PLAN_FILE, (had ? had.replace(/\n*$/, '\n\n') + '# Code that was planned later\n\n' : '# The plan\n\n') + body.join('\n') + '\n');
}
// The plan of a mapping is there: the answer of the planner was taken, and plan.md holds it
function hasPlan(root, F) {
  const st = readQuiet(path.join(root, '.kavana', 'areas-plan', 'state.json'));
  return !!st && st.seal === sealOf(st) && st.done === true && isFile(path.join(F.srcDir, PLAN_FILE));
}
// The step of the planner, and what comes after its answer: every first mapping starts with it, at any size. Its state
// stands in .kavana/areas-plan/, under a seal as reverse.json; "done" says that a plan was taken. Code of up to RUN_LINES
// in a project with no area, of which the plan leaves nothing out and names at most one area, is one mapping. After three
// answers whose "about" and "how" can be used but whose areas cannot, the areas of the tool are taken.
function planStep(ctx, rest, opts) {
  const dir = path.join(ctx.root, '.kavana', 'areas-plan');
  const request = path.join(dir, 'request.md'), answer = path.join(dir, 'answer.json'), kept = path.join(dir, 'answer.last.json'), stateFile = path.join(dir, 'state.json');
  const read = readQuiet(stateFile), sealed = !!read && read.seal === sealOf(read), st = sealed ? read : {};
  const next = toolCommand({ root: ctx.root }, 'next'), again = toolCommand({ root: ctx.root }, 'next --retry');
  const save = function (s) { s.seal = sealOf(s); writeChecked(ctx.root, stateFile, JSON.stringify(s, null, 2) + '\n'); };
  const small = !ctx.only.length && !ctx.list.areas.length && sumLines(rest.files) <= RUN_LINES;
  const marks = planMarks(ctx);
  // R50: what the planner may not change
  if (!opts.retry) {
    const changed = (!sealed && fs.existsSync(stateFile) ? ['.kavana/areas-plan/state.json'] : []).concat(st.watch ? marksChanged(st.watch, marks, null, false).foreign : []);
    if (changed.length) return out(['STOP: FILES CHANGED WHILE THE AREAS WERE PLANNED. Nothing was written.'].concat(changed.slice(0, 30), [
      'The planner changes none of these. Tell the user. If the user did not make the change, put the files back first, for example with git. Then run:', again]).join('\n'));
  }
  delete st.watch;
  delete st.done;
  st.fails = +st.fails || 0; st.misses = +st.misses || 0;
  if (opts.retry) { if (st.fails >= TRIES || st.misses >= TRIES) st.retried = true; st.fails = 0; st.misses = 0; delete st.back; }
  if (opts['go-on']) st.waiting = false;   // a session was cut off: no agent missed
  const tool = toolCut(rest.files, usedAreaNames(ctx), ctx.only.length ? function (d) { return ctx.only.some(function (p) { return within(d, p); }); } : null);
  // the last lines of a STOP: once without asking, then the user
  const retry = function () { return st.retried ? ['', 'Tell the user. To give it three more tries, run:', again] : ['', 'Run this once now, without asking the user:', again]; };
  let plan = null, rough = null;
  if (fs.existsSync(answer)) {
    const got = readPlan(fs.readFileSync(answer, 'utf8'), rest);
    const no = mayWrite(ctx.root, [answer, kept]);
    if (no) fail(no, 2);
    fs.rmSync(kept, { force: true });
    fs.renameSync(answer, kept);
    st.waiting = false; st.misses = 0;
    if (got.problems) { st.fails++; st.back = got.problems; rough = got.how ? { about: got.about, how: got.how, areas: [], leave: [], first: [] } : null; }
    else { st.fails = 0; delete st.back; plan = got; }
  } else if (st.waiting) { st.misses++; st.waiting = false; }
  if (!plan && st.fails >= TRIES) plan = rough;
  if (plan) {
    if (small && !plan.leave.length && plan.areas.length <= 1) {
      writePlan(ctx, plan, null);
      save({ done: true });
      return out(['AREAS PLANNED: the whole code in one mapping. No file of the code was changed.', oneLine(plan.about)].concat(plan.how.map(function (x) { return '- ' + x; }),
        ['The plan: ' + ctx.src + '/' + PLAN_FILE, 'The user has not seen this. Write it to them in a few plain words first, then go on without asking. Run:', next]).join('\n'));
    }
    const before = ctx.list.areas.length;
    applyPlan(ctx, rest, tool, ctx.only.length ? askedOnly(ctx, rest, plan) : plan);
    if (!ctx.only.length) ctx.list.planned = true;
    saveAreas(ctx);
    writePlan(ctx, plan, ctx.list.areas.slice(before), before > 0);
    save({ done: true });
    return planned(ctx, next, plan);
  }
  if (st.fails >= TRIES || st.misses >= TRIES) {
    save(st);
    return out((st.fails >= TRIES ? ['STOP: THE PLAN COULD NOT BE USED, THREE TIMES'].concat(st.back || []) : ['STOP: THE AGENT kavana-map-planner LEFT NO ANSWER, THREE TIMES', 'request: ' + slash(request)]).concat(retry()).join('\n'));
  }
  writeChecked(ctx.root, request, planRequest(ctx, rest, tool, answer, st.back, small));
  st.waiting = true;
  st.watch = marks;
  save(st);
  out(['STEP: PLAN   (' + plural(rest.files.length, 'file') + ', ' + plural(sumLines(rest.files), 'line') + ' of code)'].concat(reverseNotes({ root: ctx.root }), [
    'Start the agent kavana-map-planner. Give it exactly this line and nothing else:', '', 'request: ' + slash(request), '',
    'It writes its answer and replies with the word done. Do not read it yourself. Then run:', next]).join('\n'));
}
function planned(ctx, next, plan) {
  const waiting = ctx.list.areas.filter(function (a) { return areaStatus(ctx, a) === 'waits'; });
  const left = ctx.list.areas.filter(function (a) { return a.leave !== undefined; });
  out(['AREAS PLANNED: ' + plural(waiting.length, 'area') + (waiting.length > 1 ? ', one after the other' : '') + '. No file of the code was changed.', oneLine(plan.about)].concat(
    plan.how.map(function (x) { return '- ' + x; }),
    waiting.slice(0, 20).map(function (a, i) { return (i + 1) + '. ' + a.name + '   ' + plural(a.lines, 'line') + '   ' + oneLine(a.why); }),
    waiting.length > 20 ? ['and ' + (waiting.length - 20) + ' more: ' + ctx.src + '/' + OVERVIEW_FILE] : [],
    leftLines(left), ['The plan: ' + ctx.src + '/' + PLAN_FILE, 'The user has not seen this. Write it to them in a few plain words first, then go on without asking. Run:', next]).join('\n'));
}

// ---------------------------------------------------------------- which way a command goes
// The settings and the list of areas of a project of existing code, or null. A kavana.json that cannot be read is left to
// loadProject.
function areaProject(root) {
  const sf = path.join(root, 'kavana.json');
  if (!fs.existsSync(sf)) return null;
  const got = settingsOf(sf, 'kavana.json');
  if (got.problem || got.value.code !== 'existing') return null;
  const F = projectFolders(root, got.value);
  return { settings: got.value, F: F, list: readAreas(root, F), survey: null };
}
// Where there is no list yet, kavana next goes by areas when no mapping of the whole code is there or under way, and a part is
// asked for first ("only") or there is more code than one mapping takes
function areasNeeded(root, found) {
  const mapFile = path.join(found.F.srcDir, MAP_FILE), map = readQuiet(mapFile), state = path.join(root, '.kavana', 'reverse.json'), S = readQuiet(state);
  if (map ? map.form === FORM : fs.existsSync(mapFile)) return false;
  if (fs.existsSync(state) && (!S || S.form !== FORM || S.done !== true)) return false;
  if ((found.settings.only || []).some(normalPath)) return true;
  found.survey = surveyCode(root, scopeOf(found.settings), slash(path.relative(path.resolve(root), found.F.srcDir)), {});
  return sumLines(found.survey.files) > RUN_LINES;
}
// A command on a project. In one mapped in areas kavana next goes from area to area, kavana plan without --area goes over
// all of them (planned.js), and every other command names one of them with --area.
function runCommand(root, cmd, args, opts) {
  const found = areaProject(root);
  // kavana next --build is for code that is mapped already, and in a project of areas for one area: said here, before a
  // plan of the areas or a first mapping of one could start
  if (cmd === 'next' && found && opts.build !== undefined) {
    const areas = found.list && found.list.areas;
    if (areas && opts.area === undefined) fail('in a project of areas --build goes with --area <name>. Nothing was done.');
    const at = !areas ? '' : areas.some(function (a) { return a.name === opts.area; }) ? opts.area : null;   // null: no such area, which nextAreas says
    if (at !== null && !fs.existsSync(path.join(found.F.srcDir, at, MAP_FILE))) fail('--build is for code that is mapped already. Nothing was done.');
  }
  if (cmd === 'next' && found && (found.list || areasNeeded(root, found))) return nextAreas(root, found, opts);
  // a first mapping of the whole code starts with a plan, at any size. found.survey is set only where there is no mapping
  // and no run under way
  if (cmd === 'next' && found && !found.list && found.survey && sumLines(found.survey.files) && opts.area === undefined && !hasPlan(root, found.F)) {
    needPages();
    ensureIgnoreOf(root, found.settings);
    return planStep(areaContext(root, found.F, found.settings, null, found.survey), found.survey, opts);
  }
  if (cmd === 'plan' && found && found.list && opts.area === undefined) return planOfAreas(root, found, opts);
  let P;
  if (found && found.list && cmd !== 'next') {
    const names = found.list.areas.map(function (a) { return a.name; }), src = slash(path.relative(path.resolve(root), found.F.srcDir));
    if (opts.area === undefined) fail('this project is mapped in areas, so kavana ' + cmd + ' names one of them: --area <name>. The areas (' + src + '/' + OVERVIEW_FILE + '): ' + names.slice(0, 30).join(', ') + (names.length > 30 ? ' and ' + (names.length - 30) + ' more' : '') + '. Nothing was done.');
    const area = found.list.areas.find(function (a) { return a.name === opts.area; });
    if (!area) fail('there is no area ' + oneLine(opts.area) + ': the areas are in ' + src + '/' + OVERVIEW_FILE + '. Nothing was done.');
    if (!isFolder(path.join(found.F.srcDir, area.name))) fail('the area ' + area.name + ' is not mapped yet. Nothing was done.');
    // plan also lists an area whose Kavana files are all gone: its units are taken out
    P = loadArea(root, found.F, found.list.areas, area, { empty: cmd === 'plan' });
  } else {
    if (opts.area !== undefined) fail('--area names one area of a large code base, and this project is not mapped in areas. Nothing was done.');
    // next and plan take existing code that has no Kavana file yet: plan says that it is not mapped
    P = loadProject(root, { empty: cmd === 'next' || cmd === 'plan' });
  }
  COMMANDS[cmd](P, heArgs(P, args), opts);   // hebrew: an address may be written with Hebrew names
}

// ---------------------------------------------------------------- kavana only
function chooseOnly(root, args, opts) {
  const sf = path.join(root, 'kavana.json');
  const notFor = 'kavana only is for a project that describes existing code. Run  kavana init --existing  first. Nothing was done.';
  if (!isFile(sf)) fail(notFor, 2);
  const x = readText(sf), settings = readSettings(sf, 'kavana.json');
  if (settings.code !== 'existing') fail(notFor, 2);
  const F = projectFolders(root, settings), next = toolCommand({ root: root }, 'next');
  const write = function () { writeWatched(root, 'kavana.json', (x.bom ? BOM : '') + JSON.stringify(settings, null, 2) + '\n'); };
  if (opts.all) {
    if (args.length) fail('give the folders and files, or --all, not both. Nothing was done.');
    if (settings.only === undefined) return out('"only" is not in kavana.json: all the code is mapped already. To go on, run:\n' + next);
    delete settings.only;
    write();
    return out('"only" is out of kavana.json: all the code is to be mapped. To go on, run:\n' + next);
  }
  if (!args.length) fail('usage: kavana only <path>…   |   kavana only --all');
  const list = readAreas(root, F), state = readQuiet(path.join(root, '.kavana', 'reverse.json'));
  if (!list && (fs.existsSync(path.join(F.srcDir, MAP_FILE)) || (state && state.done === false))) fail('the code of this project is one mapping already, so it cannot be mapped in parts. Nothing was done.');
  const paths = args.map(function (a) {
    const rel = slash(path.relative(path.resolve(root), path.resolve(root, a)));
    if (!rel || rel === '..' || rel.indexOf('../') === 0 || path.isAbsolute(rel)) fail(oneLine(a) + ' is not a folder or a file inside the project. Nothing was done.');
    return rel;
  });
  const ctx = areaContext(root, F, Object.assign({}, settings, { only: paths }), list);
  const found = paths.map(function (p) {
    const files = codeUnder(root, ctx.scope, ctx.src, p);
    if (!files.length) {
      // "leave" wins over "read", and no file that may hold secrets is read
      const left = Array.from(ctx.scope.leave).some(function (l) { return within(p, l); }), may = !left && fs.existsSync(path.join(root, p)) && fileKind(p) !== 'secret';
      fail(oneLine(p) + ' holds no code that Kavana reads' + (left ? ': "leave" in kavana.json names it' : '') + '. Nothing was done.' + (may ? '\n' + READ_NOTE : ''));
    }
    return files;
  });
  settings.only = paths.map(function (p) { return isFolder(path.join(root, p)) ? p + '/' : p; });
  write();
  if (list) askedAreas(ctx);
  const half = list && ctx.list.areas.find(function (a) { return areaStatus(ctx, a) === 'work'; });   // next finishes it first
  out((half ? ['THE AREA ' + half.name + ' IS HALF DONE, AND next FINISHES IT FIRST', 'ASKED FOR'] : ['TO MAP FIRST']).concat(paths.map(function (p, i) { return '  ' + oneLine(settings.only[i]) + '   ' + plural(sumLines(found[i]), 'line') + ' of code in ' + plural(found[i].length, 'file'); }), [
    '"only" in kavana.json names them, and the rest waits. To ' + (half ? 'go on' : 'map them') + ', run:', next]).join('\n'));
}

// ---------------------------------------------------------------- kavana look: what this folder is. It writes nothing.
// For mapped code: what is planned and not in the code yet, as [{ area, n }] (area: null without areas), and the areas whose
// Kavana files have errors, where that is not known. The Kavana files and the mapping say it, as for kavana plan
function plannedByArea(root, F, list) {
  const planned = [], unknown = [];
  const count = function (name, P) {
    if (!P.map) return;
    if (stageOneLines(P).length) return unknown.push(name);
    const n = changedUnits(P.A, P.map).length;
    if (n) planned.push({ area: name, n: n });
  };
  if (!list) count(null, loadProject(root, { empty: true }));
  else list.areas.forEach(function (a) {
    if (fs.existsSync(path.join(F.srcDir, a.name, MAP_FILE))) count(a.name, loadArea(root, F, list.areas, a, { empty: true }));
  });
  return { planned: planned, unknown: unknown };
}
function lookAtFolder(root) {
  if (!isFolder(root)) fail('no such folder: ' + root);
  if (!fs.readdirSync(root).some(function (n) { return n[0] !== '.'; })) return out('WHAT THIS FOLDER IS: an empty folder');
  const sf = path.join(root, 'kavana.json'), settings = fs.existsSync(sf) ? readSettings(sf, 'kavana.json') : null;
  if (settings && settings.code !== 'existing') return lookSite(root, settings);
  if (!settings && readKavFiles(isFolder(path.join(root, 'src')) ? path.join(root, 'src') : root).length) return lookSite(root, {});
  lookCode(root, settings);
}
function lookSite(root, settings) {
  const F = projectFolders(root, settings);
  let waits;
  if (fs.existsSync(path.join(root, '.kavana', 'build.json'))) waits = 'a build is under way';
  else if (!isFolder(F.srcDir) || !readKavFiles(F.srcDir).length) waits = 'it has no Kavana file yet';
  else {
    const P = loadProject(root, {});
    const n = libraryAlone(P.A) ? 0 : computePlan(P.A, P.built).items.length;
    waits = libraryAlone(P.A) ? 'a library: nothing is built of it alone' : n ? 'a build waits: ' + plural(n, 'unit') : 'no build waits';
  }
  out(['WHAT THIS FOLDER IS: a site that Kavana builds (' + waits + ')', 'To build it, or what changed in it, run:', toolCommand({ root: root }, 'next')].join('\n'));
}
// where a mapping under way stands, by its state
function stageOf(S) {
  if (!S || !S.outline || !S.outline.done) return 'at the outline';
  const parts = (S.slices || []).map(function (s) { return s.name; }), done = parts.filter(function (n) { return S.maps && S.maps[n] && S.maps[n].done; }).length;
  if (done < parts.length) return done + ' of ' + plural(parts.length, 'part') + ' mapped';
  return S.check && Object.keys(S.check.slices || {}).length ? 'at the check against the code' : 'at the review';
}
function languagesOf(files) {
  const sum = new Map();
  files.forEach(function (f) { const k = extensionOf(f.file) || 'no ending'; sum.set(k, (sum.get(k) || 0) + f.lines); });
  const all = Array.from(sum.keys()).sort(function (a, b) { return sum.get(b) - sum.get(a) || (a < b ? -1 : 1); });
  return all.slice(0, 6).map(function (k) { return k + ' ' + sum.get(k); }).join(', ') + (all.length > 6 ? ', and more' : '');
}
// 21234 as 21,000
function aboutNumber(n) {
  const unit = Math.pow(10, Math.max(0, String(n).length - 2));
  return String(Math.round(n / unit) * unit).replace(/\B(?=(\d{3})+$)/g, ',');
}
// What the survey left unread: data and settings, and the names that begin with a dot, each kind with its lines as their
// size tells them, the largest first; and the other files, by their paths
const DATA_LINE_BYTES = 40;   // about what a line of such a file holds, whatever the code of the project is like
function unreadData(root, files) {
  const data = new Map(), others = [];
  files.forEach(function (f) {
    const name = baseOf(f).toLowerCase(), kind = unreadKind(f);
    if (kind === null) return;
    if (name[0] !== '.' && DATA_EXTENSIONS.indexOf(extensionOf(name)) < 0) { others.push(f); return; }
    const st = fs.lstatSync(path.join(root, f));
    if (!st.isFile()) { others.push(f); return; }
    // a name that begins with a dot, such as .eslintrc.js, is not counted under its ending, which may be that of code
    const under = name[0] === '.' ? 'names that begin with a dot' : kind;
    const d = data.get(under) || { files: 0, bytes: 0 };
    data.set(under, { files: d.files + 1, bytes: d.bytes + st.size });
  });
  const kinds = Array.from(data.keys()).map(function (k) { return { kind: k, files: data.get(k).files, lines: Math.max(1, Math.round(data.get(k).bytes / DATA_LINE_BYTES)) }; })
    .sort(function (a, b) { return b.lines - a.lines || (a.kind < b.kind ? -1 : 1); });
  return { kinds: kinds, others: others };
}
// the lines of code in each folder, all that is below it too
function folderSums(files) {
  const sum = new Map();
  files.forEach(function (f) { for (let d = parentOf(f.file); d; d = parentOf(d)) sum.set(d + '/', (sum.get(d + '/') || 0) + f.lines); });
  return sum;
}
function agentsFor(groups, more) {
  // outline and review for each, and a mapper and a checker for every 1,200 lines or so; more: the planner
  const n = groups.reduce(function (s, g) { return s + 2 + 2 * Math.max(1, Math.ceil(g.lines / 1200)); }, more);
  return Math.max(5, Math.round(n / 5) * 5);
}
function lookCode(root, settings) {
  const F = settings ? projectFolders(root, settings) : null;
  const src = F ? slash(path.relative(path.resolve(root), F.srcDir)) : 'kavana';
  let leftNames;
  if (settings) leftNames = settings.leave || [];
  else { const tests = testsOf(root, 'kavana'); leftNames = tests.concat(ignoredOf(root, 'kavana', tests).found); }
  const code = surveyCode(root, scopeOf({ leave: leftNames, read: settings ? settings.read : [] }), src, {}), files = code.files, lines = sumLines(files);
  const list = F ? readAreas(root, F) : null, ctx = F ? areaContext(root, F, settings, list) : null;
  const only = ctx ? ctx.only : [];
  const state = F ? readQuiet(path.join(root, '.kavana', 'reverse.json')) : null;
  const plan = F ? readQuiet(path.join(root, '.kavana', 'areas-plan', 'state.json')) : null;
  const run = function (rest) { return toolCommand({ root: root }, rest); };
  let kind, where = '', waiting = null, toPlan = false;
  if (list) {
    const at = function (s) { return list.areas.filter(function (a) { return areaStatus(ctx, a) === s; }); };
    const done = at('done'), work = at('work'), waits = at('waits'), aside = at('aside');
    const owners = areaOwners(list.areas), rest = files.filter(function (f) { return !owners.of(f.file); });
    const all = list.areas.filter(function (a) { return a.leave === undefined; }).length;
    const mappedOf = done.length === all ? plural(done.length, 'area') + ' mapped' : done.length + ' of ' + plural(all, 'area') + ' mapped';
    // what kavana next does now, and what waits for "only" to be taken out; code that no area holds is planned first
    const now = work.concat(only.length ? waits.filter(function (a) { return isAsked(a, only); }) : waits);
    const later = sumLines(waits.filter(function (a) { return now.indexOf(a) < 0; })) + sumLines(rest);
    const uncut = only.length ? 0 : sumLines(rest);
    if (now.length || uncut) {
      kind = 'a mapping that waits';
      toPlan = uncut > 0;
      where = (uncut ? plural(uncut, 'line') + ' of code still ' + (uncut === 1 ? 'waits' : 'wait') + ' to be planned; ' + mappedOf : done.length + ' of ' + plural(all, 'area') + ' mapped')
        + (aside.length ? ', ' + aside.length + ' set aside' : '') + (work.length ? '; the area ' + work[0].name + ': ' + stageOf(readQuiet(areaStateFile(ctx, work[0], 'reverse.json'))) : '');
      waiting = only.length || !rest.length ? now : now.concat(toolCut(rest, usedAreaNames(ctx)));
    } else {
      kind = 'code that is mapped to Kavana';
      const asked = only.length && later, left = asked ? later : sumLines(rest);
      where = (left ? plural(left, 'line') + ' of code ' + (asked ? (left === 1 ? 'waits' : 'wait') : 'in no area yet') + '; ' : '')
        + plural(done.length, 'area') + (left ? ' mapped' : '') + (aside.length ? ', ' + aside.length + ' set aside' : '') + (asked ? ', the part that was asked for' : '');
    }
  } else if (state && state.done === false) {
    kind = 'a mapping that waits';
    where = state.update ? 'bringing the Kavana files up to date' : stageOf(state);
  } else if (F && fs.existsSync(path.join(F.srcDir, MAP_FILE))) kind = 'code that is mapped to Kavana';
  else if (plan && plan.waiting) { kind = 'a mapping that waits'; where = 'being planned'; }
  else if (F && files.length && hasPlan(root, F)) { kind = 'a mapping that waits'; where = 'planned, not mapped yet'; }
  else kind = files.length ? 'code that is not mapped to Kavana' : 'files, but no code that Kavana reads';
  // every first mapping starts with the planner, one agent more
  if (kind === 'code that is not mapped to Kavana' || where === 'being planned') toPlan = true;

  const L = ['WHAT THIS FOLDER IS: ' + kind + (where ? ' (' + where + ')' : '')];
  if (files.length) L.push((code.estimated ? 'About ' : '') + plural(lines, 'line') + ' of code in ' + plural(files.length, 'file') + ': ' + languagesOf(files));
  const unread = unreadData(root, code.other), some = function (list, n) { return list.slice(0, n).map(oneLine).join(', ') + (list.length > n ? ' and ' + (list.length - n) + ' more' : ''); };
  const not = unread.kinds.slice(0, 8).map(function (k) { return oneLine(k.kind) + ' about ' + aboutNumber(k.lines) + (k.lines === 1 ? ' line' : ' lines') + ' in ' + plural(k.files, 'file'); });
  if (unread.kinds.length > 8) not.push(plural(unread.kinds.length - 8, 'more kind') + ' of data');
  if (code.secret.length) not.push(plural(code.secret.length, 'file') + ' that may hold secrets, never opened');
  // before init, what init would leave out stands in one list with all else that .gitignore names
  const left = settings ? leftNames : leftNames.concat(code.ignored);
  if (left.length) not.push('left out' + (settings ? ' by "leave" in kavana.json' : ' (tests, and what .gitignore names)') + ': ' + some(left, 10));
  if (settings && code.ignored.length) not.push('what .gitignore names: ' + some(code.ignored, 5));
  if (code.pruned.length) not.push('the folders ' + Array.from(new Set(code.pruned.map(baseOf))).map(oneLine).join(', '));
  const kinds = unreadByKind(unread.others), names = Object.keys(kinds);
  if (names.length) not.push('other files: ' + names.slice(0, 8).map(function (k) { return oneLine(k) + ' ' + kinds[k].length; }).join(', ') + (names.length > 8 ? ' and more' : ''));
  if (not.length) L.push('Not counted: ' + not.join(' · '));
  if (settings && (settings.read || []).length) {
    const taken = files.filter(function (f) { return f.byRead; });
    L.push('"read" in kavana.json takes in ' + (taken.length ? plural(taken.length, 'file') + ', ' + plural(sumLines(taken), 'line') + ' of code: ' + some(taken.map(function (f) { return f.file; }), 5) : 'no file that would be left out without it'));
  }
  if (only.length) L.push('Asked for first ("only" in kavana.json): ' + only.map(oneLine).join(', '));

  if (kind === 'code that is not mapped to Kavana' || kind === 'a mapping that waits') {
    const sum = folderSums(files), largest = Array.from(sum.keys()).sort(function (a, b) { return sum.get(b) - sum.get(a) || (a < b ? -1 : 1); }).slice(0, 10);
    if (largest.length) L.push.apply(L, ['The largest folders:'].concat(largest.map(function (d) { return '  ' + oneLine(d) + '   ' + sum.get(d) + ' lines'; })));
    const groups = waiting || (only.length || lines > RUN_LINES ? cutByFolders(only.length ? files.filter(function (f) { return only.some(function (p) { return within(f.file, p); }); }) : files) : [{ lines: lines }]);
    const areas = waiting || only.length || lines > RUN_LINES || (list && list.areas.length);
    if (groups.length) {
      L.push('The work' + (waiting ? (only.length ? ' now' : ' left') : '') + ': ' + (areas ? plural(groups.length, 'area') + (groups.length > 1 ? ', one after the other' : '') : 'one mapping') + ', about ' + agentsFor(groups, toPlan ? 1 : 0) + ' agents');
      const size = groups.reduce(function (n, g) { return n + g.lines; }, 0);
      const minutes = size / 1000 * MINUTES_PER_1000_LINES, usd = size / 1000 * USD_PER_1000_LINES;
      if (MINUTES_PER_1000_LINES) L.push((minutes < 1 ? 'Time: under a minute' : 'Time: about ' + durationWords(minutes)) + ' of running (a rough guess from one small trial)');
      if (USD_PER_1000_LINES) L.push((usd < 1 ? 'Price: under $1' : 'Price: about $' + Math.round(usd)) + ' at API list prices (on a subscription it uses your limits instead)');
    }
  }
  if (kind === 'code that is not mapped to Kavana') {
    // folders of 300 to 3,000 lines, the closest to 1,000 first, none inside another
    const sum = folderSums(files), small = [];
    Array.from(sum.keys()).filter(function (d) { return sum.get(d) >= 300 && sum.get(d) <= 3000; })
      .sort(function (a, b) { return Math.abs(sum.get(a) - 1000) - Math.abs(sum.get(b) - 1000) || (a < b ? -1 : 1); })
      .forEach(function (d) { if (small.length < 3 && !small.some(function (x) { return d.indexOf(x) === 0 || x.indexOf(d) === 0; })) small.push(d); });
    if (small.length) L.push.apply(L, ['Small parts to begin with:'].concat(small.map(function (d) { return '  ' + oneLine(d) + '   ' + sum.get(d) + ' lines'; })));
    const init = settings ? [] : ['  ' + run('init --existing')];
    L.push.apply(L, ['To map all of it, run:'].concat(init, ['  ' + run('next'), 'To map a part first, run:'], init, ['  ' + run('only <path>'), '  ' + run('next')]));
  } else if (kind === 'a mapping that waits') L.push('To go on with it, run:', '  ' + run('next --go-on'));
  else if (kind === 'code that is mapped to Kavana') {
    // while something is planned, the way to bring the files up to date is another: a plain next would build it
    const waits = plannedByArea(root, F, list);
    if (waits.unknown.length) L.push((list ? 'The Kavana files of ' + waits.unknown.slice(0, 20).join(', ') + ' have errors, so what is planned there' : 'The Kavana files have errors, so what is planned') + ' is not counted: run plan to see them.');
    if (!waits.planned.length) { if (list || !waits.unknown.length) L.push('To bring it up to date after the code or the Kavana files changed, run:', '  ' + run('next')); }
    else if (!list) L.push('PLANNED, NOT IN THE CODE YET: ' + plural(waits.planned[0].n, 'part') + '. A plain next builds what is planned: an agent then changes the code.',
      'To bring the Kavana files up to date with the code and build nothing of the plan, run:', '  ' + run('next --build none'),
      'To build what is planned, only after the user said yes to it, run:', '  ' + run('next'));
    else L.push.apply(L, ['PLANNED, NOT IN THE CODE YET: ' + waits.planned.slice(0, 20).map(function (x) { return x.area + ' (' + plural(x.n, 'part') + ')'; }).join(', ') + (waits.planned.length > 20 ? ' and more' : '') + '. A next with --area builds what is planned there: an agent then changes the code.',
      'To bring the Kavana files up to date with the code and build nothing of the plan, run:', '  ' + run('next')]
      .concat(waits.planned.slice(0, 20).map(function (x) { return '  ' + run('next --area ' + x.area + ' --build none'); }),
        ['To build what is planned in an area, only after the user said yes to it, run:', '  ' + run('next --area <name>')]));
    L.push('To see what is planned and not in the code yet, run:', '  ' + run('plan'), 'To read it in a browser, run:', '  ' + run(list ? 'ide --area <name>' : 'ide'));
    if (only.length) L.push('To map the rest, run:', '  ' + run('only --all'), '  ' + run('next'));
  }
  out(L.join('\n'));
}
