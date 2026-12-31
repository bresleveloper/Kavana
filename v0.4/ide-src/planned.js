/* =====================================================================
   kavana plan on existing code. What is planned is what the Kavana files say and the code does not do yet: the units in
   which they differ from the mapping (changedUnits). New things are written straight into the Kavana files, so no list of
   their own holds them. The command only reads: it starts no agent and writes nothing, not even what a run keeps. It uses
   cli.js, areas.js, reverse.js and reverse-next.js.
   ===================================================================== */

const PLANNED_CHANGE = { '+': 'new', '~': 'changed', '-': 'removed' };
// the text names this many of the files that changed, and counts the rest; --json has them all
const PLANNED_FILES = 20;
const PLANNED_UNMAPPED = 'the code is not mapped yet, so nothing says what is in it. Run  kavana next  first. Nothing was done.';

function asksSignIn(A, u) { return /^signed-in/.test(accessOf(A, u) || '') || !!authDecoOf(u.node); }

// Whether the code has a unit that is closed already, so that the app has a way to sign in. The mapping says who may use an
// api entry or a table. A page or a function says it in its address or signature, and in the words of its @auth: those are
// as they were.
function closedAlready(P) {
  // under --build the mapping of the run is without what waits: the whole one says what the code closes
  const map = P.whole || P.map;
  if (Object.keys(map.units).some(function (id) { return /^signed-in/.test(map.units[id].who || ''); })) return true;
  return P.A.units.some(function (u) {
    const keys = u.kind === 'page' ? ['route', 'access'] : u.kind === 'function' ? ['signature', 'access'] : null;
    return !!keys && !!map.units[u.id] && asksSignIn(P.A, u) && keys.every(function (key) {
      const c = u.clauses.find(function (x) { return x.key === key; }), m = map.clauses[u.id + '/' + key];
      return !c || (!!m && m.source === c.hash);
    });
  });
}

// What a unit itself names. The deps of the site also hold what its pages name, and the pages are units of their own: a
// planned site needs only what stands outside them. A unit that asks for sign-in needs the site too, where the words above
// website on how people sign in are new and nothing is closed yet: else it would be closed with no way to sign in.
function ownDeps(P, u) {
  const A = P.A;
  if (u.kind !== 'site') {
    const signIn = !P.map.clauses['site/sign-in'] && A.units.some(function (s) { return s.id === 'site' && s.clauses.some(function (c) { return c.key === 'sign-in'; }); });
    return signIn && asksSignIn(A, u) && !closedAlready(P) ? u.deps.concat('site') : u.deps;
  }
  const inPage = function (r) { return u.node.pages.some(function (p) { return r.s >= p.s && r.e <= p.e; }); };
  const names = new Set(refsBetween(A, u.file, u.s, u.e).filter(function (r) { return !inPage(r); }).map(function (r) { return r.name; }));
  return u.deps.filter(function (id) { return names.has(id.slice(id.indexOf(':') + 1)); });
}

// What there is to say of a mapped project, or of one mapped area: { units, got, scope, built, changedCode, running }.
// units: the planned ones, the new first, then the changed and those taken out, each in the order of the Kavana files:
// [{ id, what: '+' | '~' | '-', unit: as it is declared now, or null when it was taken out, needs: the planned units that
// it uses }]. got: changesOf. built: the units that are in the code.
function plannedParts(P) {
  const scope = codeInScope(P), got = changesOf(P.A, scope.texts, P.map, P.texts);
  const changed = changedUnits(P.A, P.map), what = nameMap();
  changed.forEach(function (x) { what[x.unit] = x.what; });
  // planned, and in the Kavana files: new or changed
  const there = function (id) { return what[id] === '+' || what[id] === '~'; };
  const rank = function (x) { return '+~-'.indexOf(x.what); };
  const place = function (x) { return P.A.units.findIndex(function (u) { return u.id === x.unit; }); };
  const units = changed.sort(function (a, b) { return rank(a) - rank(b) || place(a) - place(b); }).map(function (x) {
    const u = there(x.unit) ? P.A.units.find(function (y) { return y.id === x.unit; }) : null;
    return { id: x.unit, what: x.what, unit: u, needs: u ? ownDeps(P, u).filter(there) : [] };
  });
  const state = readQuiet(P.statePath('reverse.json'));
  return {
    units: units, got: got, scope: scope,
    built: P.A.units.filter(function (u) { return isBuilt(u) && !there(u.id); }).map(function (u) { return u.id; }),
    changedCode: realChanges(scope.texts, P.map.files),
    running: !!state && state.done === false
  };
}

// The descriptions of a planned unit that differ: what they said when the mapping was made, and what they say now.
// null: there is none, or this machine did not keep what it said.
function plannedClauses(P, x) {
  const key = function (ad) { return ad.slice(x.id.length + 1); };
  const says = function (t) { return t === undefined ? null : maskShapes(t); };
  if (x.what === '-') {
    const was = unitWas(P.map, P.texts, x.id);
    return Object.keys(was).map(function (ad) { return { op: '-', key: key(ad), was: was[ad].text === undefined ? null : says(readableText(was[ad].text)), now: null }; });
  }
  return unitEdits(P.A, P.map, P.texts, x.id).list.map(function (e) { return { op: e.what, key: key(e.at), was: says(e.was), now: says(e.now) }; });
}

// as --json gives it
function plannedData(P, parts) {
  return {
    existing: true,
    items: parts.units.map(function (x) {
      const u = x.unit;
      return { id: x.id, change: PLANNED_CHANGE[x.what], file: u ? kavFromRoot(P, u.file) : null, line: u ? lineCol(P.A.files[u.file].text, u.s).line : null, needs: x.needs, clauses: plannedClauses(P, x) };
    }),
    built: parts.built, changedCode: parts.changedCode, running: parts.running
  };
}

// as the lines that are printed
function plannedText(P, parts) {
  const units = parts.units, files = parts.changedCode, run = function (rest) { return toolCommand(P, rest); };
  const L = [units.length ? 'PLANNED, NOT IN THE CODE YET (' + units.length + ')' : 'NOTHING IS PLANNED: THE CODE HAS ALL THAT THE KAVANA FILES SAY.'];
  units.forEach(function (x) {
    const entry = unitLines(P, parts.scope, parts.got, x.id, [], true);
    L.push(x.what + ' ' + entry[0]);
    L.push.apply(L, entry.slice(1));
    if (x.needs.length) L.push('    needs: ' + x.needs.map(oneLine).join(', ') + ' (planned too)');
  });
  if (parts.built.length) {
    // a line for each kind, in the order of the Kavana files, the site last
    const kinds = nameMap();
    parts.built.forEach(function (id) {
      const i = id.indexOf(':'), kind = i < 0 ? id : id.slice(0, i);
      kinds[kind] = (kinds[kind] || []).concat(i < 0 ? [] : [oneLine(id.slice(i + 1))]);
    });
    L.push('', 'IN THE CODE (' + parts.built.length + ')');
    Object.keys(kinds).sort(function (a, b) { return (a === 'site') - (b === 'site'); }).forEach(function (k) {
      L.push('  ' + (kinds[k].length ? k + ' (' + kinds[k].length + '): ' + kinds[k].join(', ') : k));
    });
  }
  if (files.length) {
    L.push('', 'THE CODE CHANGED SINCE THE MAPPING (' + files.length + '): ' + files.slice(0, PLANNED_FILES).map(oneLine).join(', ') + (files.length > PLANNED_FILES ? ' and ' + (files.length - PLANNED_FILES) + ' more' : ''));
    if (units.length) L.push('Some of the plan may be in it already. To have the Kavana files follow the code, and build nothing, run:', run('next --build none'));
    else L.push('To have the Kavana files follow it, run:', run('next'));
  }
  if (units.length) {
    L.push('', 'To build all of the plan, run:', run('next'),
      'To build one part of it, with what it needs, run:', run('next --build ' + units[0].id),
      'An agent then changes the code: run one of these only after the user said yes to it.');
  }
  if (parts.running) L.push('', 'A run is under way here. What it finds is not in this list yet.');
  return L;
}

// kavana plan on a project of existing code, or on one area of it (--area)
function planExisting(P, opts) {
  const errors = stageOneLines(P);
  if (errors.length) { errors.forEach(out); process.exitCode = 1; return; }
  if (!P.map) fail(PLANNED_UNMAPPED, 2);
  const parts = plannedParts(P);
  out(opts.json ? jsonText(plannedData(P, parts), null, 2) : plannedText(P, parts).join('\n'));
}

// kavana plan without --area in a project that is mapped in areas: all of them, and one that is not mapped is only named.
// The code of an area is read only where something is planned in it, or where --json asks for all of it.
function planOfAreas(root, found, opts) {
  const ctx = areaContext(root, found.F, found.settings, found.list, found.survey);
  const data = [], blocks = [], errors = [], quiet = [], waiting = [];
  ctx.list.areas.forEach(function (a) {
    const P = fs.existsSync(path.join(ctx.F.srcDir, a.name, MAP_FILE)) ? loadArea(root, ctx.F, ctx.list.areas, a, { empty: true }) : null;
    if (!P || !P.map) { if (areaStatus(ctx, a) !== 'left') waiting.push(a.name); return; }
    const bad = stageOneLines(P);
    if (bad.length) { errors.push.apply(errors, bad); blocks.push(['AREA ' + a.name].concat(bad).join('\n')); return; }
    if (!opts.json && !changedUnits(P.A, P.map).length) { quiet.push(a.name); return; }
    const parts = plannedParts(P);
    if (opts.json) data.push(Object.assign({ name: a.name }, plannedData(P, parts)));
    else blocks.push(['AREA ' + a.name].concat(plannedText(P, parts)).join('\n'));
  });
  if (errors.length) process.exitCode = 1;
  // errors are lines, also with --json
  if (opts.json) return out(errors.length ? errors.join('\n') : jsonText({ existing: true, areas: data, notMapped: waiting }, null, 2));
  const rest = [];
  if (quiet.length) rest.push('NOTHING IS PLANNED IN (' + quiet.length + '): ' + quiet.join(', '));
  if (waiting.length) rest.push('NOT MAPPED YET (' + waiting.length + '): ' + waiting.join(', '));
  if (rest.length) blocks.push(rest.join('\n'));
  if (!blocks.length) fail(PLANNED_UNMAPPED, 2);
  out(blocks.join('\n\n'));
}
