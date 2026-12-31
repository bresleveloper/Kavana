/* =====================================================================
   A plan that waits (kavana next --build): the Kavana files say more than the code does, and a run brings the two together
   for the units that are to be built only. The others stay planned. While the run goes, those are set aside (setAside,
   core2.js), so that nothing of them is compared, mapped or built, and the places that the mapping had for them stand in
   its "left". What their code does stays true: the builder and the check get it in the words that the mapping was made of.
   What the run keeps of them is S.update.held: { want, parts: [{ unit, what, who, contract }], said: { address: what a
   human wrote }, found: [the new units that somebody built meanwhile], loose: { address of theirs that no code does yet:
   true }, broke: { address: the line of the check that no builder can put right } }. Without --build there is none, and
   each function here gives back what it got, or an empty list.
   It uses reverse.js, reverse-next.js and cli.js. build-cli.mjs puts it after the first two.
   ===================================================================== */

// what "says" of an entry of "left" begins with, when the entry holds a place of a unit that waits. The address of the
// description whose place it is follows
const HELD_SAYS = 'held by the plan: ';

// the units that wait: those of the plan, but for those that somebody built meanwhile
function heldWaits(held) { return new Set(held.parts.map(function (x) { return x.unit; }).filter(function (id) { return held.found.indexOf(id) < 0; })); }
// whether an address is of what the code does not have: of a unit that waits, or a description that no code does yet
function heldAbout(held) {
  const waits = heldWaits(held);
  return function (at) { return !!at && (waits.has(unitOfAddress(at)) || !!held.loose[at]); };
}
// what a human wrote in the descriptions of a unit, also of one that is set aside: { address: text }
function heldTexts(u) {
  const res = nameMap();
  u.clauses.forEach(function (c) { const ad = u.id + '/' + c.key; if (!c.derived && !isMadeList(ad)) res[ad] = readableText(declaredText(c)); });
  return res;
}

// The plan of a run, made while nothing is held (letGo). want: none, or units with commas between them, which are built
// with what they need. The units of a clash are settled by the run, so they do not wait either. All other changed units
// wait. Returns what S.update.held keeps, and unknown: the names of want that are not planned.
function heldFor(P, scope, want) {
  const changed = changedUnits(P.A, P.map), what = nameMap();
  changed.forEach(function (x) { what[x.unit] = x.what; });
  const unit = function (id) { return P.A.units.find(function (x) { return x.id === id; }); };
  // the units between which a line moved go together
  const groups = orderFaults(P.A, P.map, P.texts, changed).map(function (f) { return [f.unit].concat(f.from || []); });
  const clash = new Set(clashUnits(P.A, scope.texts, P.map, changed, changesOf(P.A, scope.texts, P.map, P.texts).units));
  for (let grew = true; grew;) {
    grew = false;
    groups.forEach(function (g) {
      if (g.some(function (id) { return clash.has(id); })) g.forEach(function (id) { if (!clash.has(id)) { clash.add(id); grew = true; } });
    });
  }
  const named = want === 'none' ? [] : want.split(',').map(function (x) { return x.trim(); }).filter(Boolean);
  const build = new Set(named.filter(function (id) { return what[id]; }));
  // forEach also walks the units that join on the way
  build.forEach(function (id) {
    const add = function (x) { if (what[x]) build.add(x); }, u = unit(id);
    if (u) ownDeps(P, u).forEach(add);
    // a table needs its database, which may be new too
    if (u && u.kind === 'table') P.A.units.forEach(function (d) { if (d.kind === 'database' && d.node.tables.some(function (t) { return t.name === u.name; })) add(d.id); });
    groups.forEach(function (g) { if (g.indexOf(id) >= 0) g.forEach(add); });
    if (what[id] !== '-') return;
    // of a unit that is taken out: the planned units that name it, now or before
    const names = namesIn([id]);
    changed.forEach(function (x) {
      if (x.what === '-') return;
      const was = unitWas(P.map, P.texts, x.unit);
      if (unitNow(P.A, x.unit).some(function (y) { return names(declaredText(y.c)); })
        || Object.keys(was).some(function (ad) { return names(readableText(was[ad].text || '')); })) build.add(x.unit);
    });
  });
  // as kavana plan lists them: the new first, then the changed, each in the order of the Kavana files
  const rank = function (x) { return '+~-'.indexOf(x.what); }, at = function (x) { return P.A.units.indexOf(unit(x.unit)); };
  const said = nameMap();
  const parts = changed.filter(function (x) { return !build.has(x.unit) && !clash.has(x.unit); })
    .sort(function (a, b) { return rank(a) - rank(b) || at(a) - at(b); })
    .map(function (x) {
      const u = unit(x.unit), part = { unit: x.unit, what: x.what };
      if (!u) return part;
      const who = accessOf(P.A, u);
      if (who) part.who = who;
      // the contract of an api entry holds its words, and that of the site holds the routes, which other units make
      if (u.kind !== 'api' && u.kind !== 'site') part.contract = u.contract;
      Object.assign(said, heldTexts(u));
      return part;
    });
  return { want: want, parts: parts, said: said, found: [], loose: {}, unknown: named.filter(function (id) { return !what[id]; }) };
}

// The site lists its routes and a database its tables, which other units make. Here they are without the units that wait,
// as the code has them: a copy of each such unit, with its fingerprints made as finish makes them (core2.js).
function heldLists(units, waits) {
  return units.map(function (u) {
    const route = u.kind === 'site', key = route ? 'routes' : u.kind === 'database' ? 'tables' : '';
    const c = key && u.clauses.find(function (x) { return x.key === key; });
    if (!c) return u;
    const sep = route ? '\n' : ', ';
    const text = c.text.split(sep).filter(function (x) { return !waits.has((route ? 'page:' : 'table:') + x.split(' ')[0]); }).join(sep);
    if (text === c.text) return u;
    const clauses = u.clauses.map(function (x) { return x === c ? Object.assign({}, c, { text: text, hash: hash32(text) }) : x; });
    // the contract of the site ends with its routes
    const contractText = route ? u.contractText.slice(0, u.contractText.length - c.text.length) + text : u.contractText;
    const print = function (list) { return hash32(list.map(function (x) { return x.key + '=' + x.text; }).join('\n') + '|' + contractText); };
    return Object.assign({}, u, { clauses: clauses, contractText: contractText, contract: hash32(contractText), hash: print(clauses), sourceHash: print(clauses.filter(function (x) { return !x.derived; })) });
  });
}

// The mapping of the run, and what counts as built: without the units of the plan. P.whole keeps the mapping whole. It may
// be called again, as after an answer changed what waits (heldAnswer).
function hold(P, scope, held) {
  if (!held) return;
  if (!P.whole) P.whole = P.map;
  P.map = mapWithout(P.whole, held.parts.map(function (x) { return x.unit; }));
  setAside(Array.from(heldWaits(held)));
  // Routes, tables and ready-made webparts name what the plan adds or takes out too. The mapping of the run says so as
  // well, so that this is no change of the site or of a database. mapWith writes what the code has.
  P.A.units.forEach(function (u) {
    const then = (u.kind === 'site' || u.kind === 'database') && P.map.units[u.id];
    if (!then) return;
    let other = false;
    u.clauses.forEach(function (c) {
      const ad = u.id + '/' + c.key, m = P.map.clauses[ad];
      if (isMadeList(ad)) { if (m) P.map.clauses[ad] = Object.assign({}, m, { source: c.hash }); }
      else if (!c.derived && (!m || m.source !== c.hash)) other = true;
    });
    if (!other) P.map.units[u.id] = Object.assign({}, then, { source: u.hash, contract: u.contract });
  });
}
function letGo(P) {
  setAside(null);
  if (P.whole) { P.map = P.whole; delete P.whole; }
}

// the mapping without these units, their places as entries of "left"
function mapWithout(map, ids) {
  const out = new Set(ids), units = nameMap(), clauses = nameMap(), left = map.left.slice();
  Object.keys(map.units).forEach(function (id) { if (!out.has(id)) units[id] = map.units[id]; });
  Object.keys(map.clauses).forEach(function (ad) {
    if (!out.has(unitOfAddress(ad))) clauses[ad] = map.clauses[ad];
    else (map.clauses[ad].places || []).forEach(function (p) { left.push(heldPlace(p, ad)); });
  });
  return Object.assign({}, map, { units: units, clauses: clauses, left: left, gaps: map.gaps.filter(function (g) { return !out.has(unitOfAddress(g.at)); }) });
}
function heldPlace(p, ad) { return Object.assign({}, p, { why: 'not-in-kavana', says: HELD_SAYS + ad }); }
function heldEntry(x) { return x.why === 'not-in-kavana' && String(x.says).indexOf(HELD_SAYS) === 0; }
// the places of what waits, in the "left" of a mapping or a record of this run: { address: [entry] }
function heldPlaces(record) {
  const res = nameMap();
  record.left.filter(heldEntry).forEach(function (x) { const ad = x.says.slice(HELD_SAYS.length); (res[ad] || (res[ad] = [])).push(x); });
  return res;
}
// The places of what waits as descriptions of a record again, so that a builder may change their code as that of any
// description that stays true; heldShut makes entries of "left" of them again. open: their addresses.
function heldOpen(record) {
  const at = heldPlaces(record), clauses = nameMap(record.clauses);
  Object.keys(at).forEach(function (ad) { clauses[ad] = { places: at[ad] }; });
  return Object.assign({}, record, { clauses: clauses, left: record.left.filter(function (x) { return !heldEntry(x); }) });
}
function heldShut(record, open) {
  const clauses = nameMap(record.clauses), left = record.left.slice();
  open.forEach(function (ad) {
    const c = clauses[ad];
    delete clauses[ad];
    (Array.isArray(c) ? c : (c && c.places) || []).forEach(function (p) { left.push(heldPlace(p, ad)); });
  });
  return Object.assign({}, record, { clauses: clauses, left: left });
}

// the words of a description of what waits, as the mapping was made of it, or none where this machine does not keep them
function heldSaid(P, ad) {
  const m = (P.whole || P.map).clauses[ad], t = P.texts[ad];
  return m && t && t.source === m.source && t.text ? t.text : undefined;
}
// its lines on a check sheet, as sheetPlaceLines prints those of a description
function heldLines(key, text, who) {
  const L = ['[' + key + ']    what the code did when it was mapped, and has to go on doing'];
  const put = function (lead, t) { hang(t.trim(), lead.length).split('\n').forEach(function (l, i) { L.push(i ? l : lead + l); }); };
  if (text === undefined) L.push('    (what it said is not kept on this machine)');
  else {
    const parts = String(text).split('\n(agent) '), at = parts[0].indexOf('\n(human) ');
    if (at < 0) put('    says     ', parts[0]);
    else { put('    human    ', parts[0].slice(at + 9)); put('    intent   ', parts[0].slice(0, at)); }
    parts.slice(1).forEach(function (a) { put('    agent    ', a); });
  }
  if (who) L.push('    who may use it: ' + who);
  return L;
}
// The descriptions of what waits and has code, as the check is asked about them: [{ ad, u, c, places, at }], in the words
// of the mapping, never in those of the plan. record: that of the run, whose "left" has the places as they are now. Where it
// has none, as after a change by hand, those of the mapping are found again. places: with their fingerprints, at: spans.
function heldOld(P, texts, held, record) {
  if (!held) return [];
  const whole = P.whole || P.map, waits = heldWaits(held), ran = heldPlaces(record), told = nameMap(), res = [];
  inKeptOrder(Object.keys(whole.clauses), P.texts).forEach(function (ad) {
    const id = unitOfAddress(ad), then = whole.units[id] || {}, key = ad.slice(id.length + 1);
    if (!waits.has(id) || !isWritten(ad)) return;
    const places = ran[ad] || whole.clauses[ad].places || [], at = places.map(function (p) {
      const f = findPlace(texts, p, whole.files);
      return f.state === 'lost' ? null : { file: p.file, from: f.from, to: f.to };
    }).filter(Boolean);
    const said = heldSaid(P, ad);
    if (!at.length && said === undefined) return;
    const now = P.A.units.find(function (x) { return x.id === id; });
    // who may use an api entry or a table is kept in the mapping (that of a page stands in the words of its address): on
    // the first description of the unit
    const who = told[id] ? null : then.who;
    told[id] = true;
    res.push({ ad: ad, u: { id: id, kind: id.split(':')[0], name: id.slice(id.indexOf(':') + 1), file: now ? now.file : '', contract: then.contract },
      c: { key: key, hash: whole.clauses[ad].source, held: true, known: said !== undefined, lines: heldLines(key, said, who) }, places: places, at: at });
  });
  return res;
}
// what the state keeps of such a description that passed, as checkedKey does. keys: fileKeys, or mappedKeys
function heldKey(x, keys) {
  const files = x.places.map(function (p) { return p.file; }).filter(function (f, i, a) { return a.indexOf(f) === i; }).sort();
  return hash32(['held', x.c.hash, x.places.map(function (p) { return p.file + ' ' + p.code; }).sort().join('|'), files.map(function (f) { return keys[f] || ''; }).join('|')].join('|'));
}
// What the check denies of what waits is no words of the mapper's to change: it goes to the builder that touched its code,
// and otherwise it stays open, and DONE says it
function heldDenied(P, S, scope, record, parts) {
  const up = S.update, broke = up.held.broke || (up.held.broke = {});
  parts.forEach(function (x) {
    const c = S.check.slices[x.name];
    if (!c || !c.fail) return;
    c.fail = c.fail.filter(function (f) {
      const p = f.address && x.places.find(function (y) { return y.ad === f.address && y.c.held; });
      if (!p || (up.build && up.built && builderOwns(P, S, scope, record, f))) return true;
      broke[f.address] = f.line;
      S.checked[f.address] = p.key;
      return false;
    });
  });
}

// The mapping that is recorded: map, as the run made it, with the old entries of what waits put back. Their places are those
// that the run has: a builder may have changed their code, and the check read it then. Where the run has none, those of the
// mapping whose code is as it was are made anew where they stand now, and one that changed is left out, never written at its
// old lines. Of a built unit with descriptions that no code does yet, those are left out and its fingerprint matches no
// more, so that kavana plan goes on to show exactly those lines.
function mapWith(P, scope, map, held) {
  if (!held) return map;
  const whole = P.whole || P.map, units = nameMap(map.units), clauses = nameMap(map.clauses), ran = heldPlaces(map);
  let gaps = map.gaps.slice();
  // an entry as the mapping had it, its places found again where the code is now
  const back = function (ad) {
    const source = whole.clauses[ad].source, places = (ran[ad] || whole.clauses[ad].places || []).map(function (p) {
      const f = findPlace(scope.texts, p, ran[ad] ? map.files : whole.files), q = f.state === 'in place' ? makePlace(scope.texts, p.file, f.from, f.to) : null;
      return q && !q.error ? q : null;
    }).filter(Boolean);
    clauses[ad] = places.length ? { source: source, code: hash32(places.map(function (p) { return p.code; }).join('|')), places: places } : { source: source };
  };
  held.parts.forEach(function (x) {
    const then = whole.units[x.unit];
    if (x.what === '+' || !then) return;
    units[x.unit] = then;
    Object.keys(whole.clauses).forEach(function (ad) { if (unitOfAddress(ad) === x.unit) back(ad); });
    gaps = gaps.concat(whole.gaps.filter(function (g) { return unitOfAddress(g.at) === x.unit; }));
  });
  // The site lists its routes and ready-made webparts, and a database its tables. They are recorded as the code has them:
  // without what only a part that waits brings, and, while a removal waits, as the mapping had them
  const waits = heldWaits(held), lists = heldLists(P.A.units, waits);
  const used = new Set(libraryUsed(P.A).filter(function (x) { return x.usedBy.some(function (id) { return !waits.has(id); }); }).map(function (x) { return x.key; }));
  P.A.units.forEach(function (u, i) {
    if ((u.kind !== 'site' && u.kind !== 'database') || waits.has(u.id) || !units[u.id]) return;
    const ad = u.id + (u.kind === 'site' ? '/routes' : '/tables'), list = lists[i].clauses.find(function (c) { return u.id + '/' + c.key === ad; });
    const out = held.parts.some(function (x) { return x.what === '-' && x.unit.indexOf(u.kind === 'site' ? 'page:' : 'table:') === 0; });
    if (list && clauses[ad]) {
      if (out && whole.clauses[ad]) back(ad);
      else clauses[ad] = Object.assign({}, clauses[ad], { source: list.hash });
      // writeRecord keeps the words of a description next to the fingerprint that is recorded, so from here, the end of
      // the run, the list in P.A is the recorded one
      const source = clauses[ad].source, text = source === list.hash ? list.text : (P.texts[ad] || {}).source === source ? P.texts[ad].text : '';
      P.A.units[i] = Object.assign({}, lists[i], { clauses: lists[i].clauses.map(function (c) { return c === list ? Object.assign({}, c, { hash: source, text: text }) : c; }) });
    }
    let came = false;
    u.clauses.forEach(function (c) {
      const a = u.id + '/' + c.key;
      if (!c.derived || whole.clauses[a]) return;
      if (used.has(c.key)) came = true;
      else delete clauses[a];
    });
    if (out) Object.keys(whole.clauses).forEach(function (a) { if (unitOfAddress(a) === u.id && !clauses[a]) back(a); });
    // when nothing of its own changed, its entry stays
    const same = !came && !!whole.units[u.id] && u.clauses.every(function (c) { const a = u.id + '/' + c.key; return c.derived || (!!clauses[a] && !!whole.clauses[a] && clauses[a].source === whole.clauses[a].source); });
    units[u.id] = same ? whole.units[u.id] : Object.assign({}, units[u.id], { source: lists[i].hash, contract: lists[i].contract });
  });
  held.found.forEach(function (id) {
    const loose = Object.keys(held.loose).filter(function (ad) { return unitOfAddress(ad) === id; });
    if (!loose.length || !units[id]) return;
    loose.forEach(function (ad) { delete clauses[ad]; });
    units[id] = Object.assign({}, units[id], { source: hash32('in part ' + units[id].source) });
  });
  return Object.assign({}, map, { units: units, clauses: clauses, left: map.left.filter(function (x) { return !heldEntry(x); }),
    gaps: gaps.sort(function (a, b) { return a.at < b.at ? -1 : a.at > b.at ? 1 : 0; }) });
}

// What the mapper found of the new units: one with code at an address of its own is built, at least in part, and its
// descriptions that no code does yet are loose. answer: that of the update; base: the mapping that it is laid on.
function heldAnswer(P, held, answer, base) {
  if (!held) return;
  held.found = [];
  held.loose = {};
  const given = function (ad) { return (answer.clauses[ad] || []).length > 0; };
  held.parts.forEach(function (x) {
    const u = x.what === '+' && P.A.units.find(function (y) { return y.id === x.unit; });
    if (!u || !u.clauses.some(function (c) { const ad = u.id + '/' + c.key; return given(ad) || !!base.clauses[ad]; })) return;
    held.found.push(x.unit);
    u.clauses.forEach(function (c) {
      const ad = u.id + '/' + c.key;
      if (needsPlace(u, c) && !given(ad) && !((base.clauses[ad] || {}).places || []).length) held.loose[ad] = true;
    });
  });
}

// a description that no code does yet is no fault of the mapping
function heldReport(report, held) {
  if (!held) return report;
  const without = report.withoutPlace.filter(function (ad) { return !held.loose[ad]; });
  const problems = report.problems - (report.withoutPlace.length - without.length);
  return Object.assign({}, report, { withoutPlace: without, problems: problems, ok: !problems });
}

// The words of a unit of the plan against those that the plan said: gone, the addresses of what it said that the unit holds
// nowhere, and added, the addresses of what it holds and did not say. A line that only moved, as when a line goes in above
// it, is the same line.
function heldEdits(A, held, id) {
  const u = A.units.find(function (x) { return x.id === id; }), now = u ? heldTexts(u) : nameMap();
  const take = function (ad, text) { if (now[ad] !== text) return false; delete now[ad]; return true; };
  let gone = Object.keys(held.said).filter(function (ad) { return unitOfAddress(ad) === id; })
    .filter(function (ad) { return !take(ad, held.said[ad]); })
    .filter(function (ad) { return !Object.keys(now).some(function (x) { return take(x, held.said[ad]); }); });
  const added = Object.keys(now).filter(function (ad) { return gone.indexOf(ad) < 0; });
  // what says how the parts are put together follows the parts that came and went
  const order = function (ad) { return /\/(composition|layout)$/.test(ad); };
  if (added.concat(gone.filter(function (ad) { return now[ad] === undefined; })).some(function (ad) { return !order(ad); })) gone = gone.filter(function (ad) { return !order(ad); });
  return { gone: gone, added: added };
}

// Lines for the mapper, on what it did to the words of the plan, which stay as they are. An address in reasons is accepted.
function heldProblems(P, held, reasons) {
  if (!held) return [];
  const L = [], why = reasons || {}, or = ', or give the reason in `also`';
  held.parts.forEach(function (x) {
    const id = x.unit, u = P.A.units.find(function (y) { return y.id === id; }), found = held.found.indexOf(id) >= 0;
    if (why[id]) return;
    if (x.what === '-') {
      if (u) L.push(oneLine(id) + ': it is planned to be taken out, and it is back: take it out again' + or);
      return;
    }
    const e = heldEdits(P.A, held, id);
    e.gone.forEach(function (ad) { if (!why[ad]) L.push(oneLine(ad) + ': it is planned, and it changed: put back "' + flatText(held.said[ad]) + '"' + or); });
    // words that no code does, added to the plan: what a found unit gained has its places
    e.added.forEach(function (ad) { if (!why[ad] && (!found || held.loose[ad])) L.push(oneLine(ad) + ': it was added to a planned unit, and no code does it: take it out' + or); });
    if (!u) {
      if (!e.gone.length) L.push(oneLine(id) + ': it is planned, and it is gone: put it back' + or);
      return;
    }
    if (accessOf(P.A, u) !== (x.who || null)) L.push(oneLine(id) + ': it is planned, and who may use it changed' + (x.who ? ' from ' + x.who : '') + ': put it back' + or);
    // what a unit declares and no description of it says
    else if (x.contract !== undefined && x.contract !== u.contract && !e.gone.length && !e.added.length) L.push(oneLine(id) + ': it is planned, and what it declares changed: put it back' + or);
  });
  return L;
}

// the new units of the plan, for the request of the mapper: code that does what one says gets its places
function heldHeads(P, held) {
  if (!held) return [];
  return held.parts.filter(function (x) { return x.what === '+'; }).map(function (x) {
    const u = P.A.units.find(function (y) { return y.id === x.unit; });
    return u && 'PLANNED     ' + oneLine(x.unit) + '    (' + kavFromRoot(P, u.file) + ', line ' + lineCol(P.A.files[u.file].text, u.s).line + ')';
  }).filter(Boolean);
}

// What the review sees: the source without the units that wait, and without the words of those and of the descriptions that
// no code does yet. Those words are blanked in the text of the files as a @note is (withoutNotes).
function heldView(A, held) {
  if (!held) return A;
  const waits = heldWaits(held), blank = nameMap();
  // addressAt reads every unit, so it is asked only about the words of a unit that has loose descriptions
  const partly = new Set(Object.keys(held.loose).map(unitOfAddress));
  const words = A.words.filter(function (w) {
    if (!waits.has(w.unit)) {
      const at = partly.has(w.unit) ? addressAt(A, w.file, w.node.s) : null;
      if (!at || !held.loose[at.address]) return true;
    }
    (blank[w.file] || (blank[w.file] = [])).push({ name: 'note', s: w.node.s, e: w.node.e });
    return false;
  });
  const files = Object.assign({}, A.files);
  Object.keys(blank).forEach(function (f) {
    const ast = A.files[f].ast;
    files[f] = Object.assign({}, A.files[f], { ast: Object.assign({}, ast, { decls: ast.decls.concat({ decorators: blank[f] }) }) });
  });
  return Object.assign({}, A, { files: files, words: words,
    units: heldLists(A.units, waits).filter(function (u) { return !waits.has(u.id); }),
    noPattern: A.noPattern.filter(function (x) { return !waits.has('table:' + x.table); }),
    pages: new Map(Array.from(A.pages).filter(function (p) { return !waits.has('page:' + p[0]); })),
    apis: A.apis.map(function (a) {
      return Object.assign({}, a, { node: Object.assign({}, a.node, { entries: a.node.entries.filter(function (e) { return !waits.has('api:' + e.name); }) }) });
    }) });
}

// The review as one that has not seen the units that wait, so that they are neither gone nor changed to it. Its findings
// about them, and about the loose descriptions, wait with them: they are neither shown again nor settled.
function heldUnseen(review, held) {
  if (!held || !review) return review;
  const waits = heldWaits(held), about = heldAbout(held), res = Object.assign({}, review);
  if (review.seen) {
    res.seen = Object.assign({}, review.seen);
    waits.forEach(function (id) { delete res.seen[id]; });
  }
  if (review.findings) res.findings = review.findings.filter(function (f) { return !about(f.at); });
  return res;
}
// After the stamp: what the reviewer did not see stays as it was. before: the review before this one. The findings that
// waited come back, with what the user answered to them; a new finding may have taken their id.
function heldSeen(review, before, held) {
  if (!held || !review) return review;
  const waits = heldWaits(held), about = heldAbout(held), was = before || {};
  const res = Object.assign({}, review, { seen: Object.assign({}, review.seen), units: Object.assign({}, review.units) });
  // also a found unit with loose descriptions was not seen whole
  const unread = new Set(waits);
  Object.keys(held.loose).forEach(function (ad) { unread.add(unitOfAddress(ad)); });
  unread.forEach(function (id) {
    if (was.seen && was.seen[id]) res.seen[id] = was.seen[id];
    else delete res.seen[id];
  });
  waits.forEach(function (id) { if (was.units && was.units[id]) res.units[id] = was.units[id]; });
  const kept = (was.findings || []).filter(function (f) { return about(f.at); });
  if (kept.length) {
    const findings = (res.findings || []).slice(), replies = Object.assign({}, res.replies);
    const taken = new Set(findings.map(function (f) { return f.id; }));
    let top = findings.concat(kept).reduce(function (n, f) { const m = /^f(\d+)$/.exec(f.id || ''); return m ? Math.max(n, +m[1]) : n; }, 0);
    kept.forEach(function (f) {
      const id = taken.has(f.id) ? 'f' + (++top) : f.id;
      taken.add(id);
      findings.push(Object.assign({}, f, { id: id }));
      if (replyOf(was.replies, f.id)) replies[id] = was.replies[f.id];
    });
    res.findings = findings;
    res.replies = replies;
  }
  return res;
}

// The end of a run: what is planned still, what was built meanwhile, and the words of the plan that changed with a reason.
function heldDone(P, held) {
  if (!held) return [];
  const still = [], now = [], changed = [];
  held.parts.forEach(function (x) {
    const u = P.A.units.find(function (y) { return y.id === x.unit; }), name = oneLine(x.unit);
    if (x.what === '-') {
      if (u) changed.push('  ' + name + ': it was planned to be taken out, and it is back'); else still.push(name);
      return;
    }
    if (!u) { changed.push('  ' + name + ': it was planned, and the Kavana files do not have it any more'); return; }
    if (held.found.indexOf(x.unit) < 0) still.push(name);
    else if (Object.keys(held.loose).some(function (ad) { return unitOfAddress(ad) === x.unit; })) still.push(name + ' (in part)');
    else now.push(name);
    heldEdits(P.A, held, x.unit).gone.forEach(function (ad) { changed.push('  ' + oneLine(ad) + '    it said: ' + flatText(held.said[ad])); });
    const who = accessOf(P.A, u);
    if (who !== (x.who || null)) changed.push('  ' + name + '    who may use it: was ' + (x.who || 'not said') + ', now ' + (who || 'not said'));
  });
  const L = [];
  if (still.length) L.push('PLANNED, NOT IN THE CODE YET (' + still.length + '): ' + still.join(', ') + '. To see it, run: ' + toolCommand(P, 'plan'));
  if (now.length) L.push('PLANNED BEFORE, AND IN THE CODE NOW (' + now.length + '): ' + now.join(', '));
  return changed.length ? L.concat('THE PLAN CHANGED (' + changed.length + ')', changed) : L;
}
