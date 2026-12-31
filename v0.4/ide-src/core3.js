/* =====================================================================
   7. editor services: context, completion, hover, signature help,
      definition, rename, symbols, quick fixes, formatting, explain
   8. preview (structural wireframe) and the layout of the map
   ===================================================================== */

// ---------------------------------------------------------------- 7. CONTEXT SCANNER
const BODY_FRAMES = { page: 1, webpart: 1, layout: 1, children: 1 };
ownNamesOnly(BODY_FRAMES);
function tkP(t, v) { return !!t && t.t === 'p' && t.v === v; }
function tkK(t, v) { return !!t && t.t === 'kw' && t.v === v; }
function tkI(t, v) { return !!t && t.t === 'id' && t.v === v; }
// The words that stand where website stands (app, webapp, mobile-app, desktop-app) and the word of a zone (freedom-zone).
// app and webapp are plain names elsewhere, so they count only where the parser marks them asWord. The three with a
// hyphen cannot be a name, so their text is enough. website itself is a keyword.
const APP_WORDS = ['app', 'webapp', 'mobile-app', 'desktop-app'];
function appWordTok(t) { return !!t && t.t === 'id' && APP_WORDS.indexOf(t.v) >= 0 && (t.v.indexOf('-') >= 0 || !!t.asWord); }
function siteWordTok(t) { return tkK(t, 'website') || appWordTok(t); }
function zoneWordTok(t) { return !!t && t.t === 'id' && t.v === 'freedom-zone'; }
// The word that a site is written with, and that word with its article: "an app", "a website"
function siteForm(n) { return n && n.form ? n.form : 'website'; }
function aForm(f) { return (f === 'app' ? 'an ' : 'a ') + f; }
// The one sentence that PLACE_WORDS (core1.js) says about a word; '' for a word it does not know
function placeWord(w) { return PLACE_WORDS[w] || ''; }
function matchOpen(toks, closeIdx) {
  let depth = 0;
  for (let j = closeIdx; j >= 0; j--) {
    const t = toks[j];
    if (t.t !== 'p') continue;
    if (t.v === ')') depth++;
    else if (t.v === '(') { depth--; if (depth === 0) return j; }
  }
  return -1;
}
function classifyBrace(toks, i, stack) {
  const top = stack[stack.length - 1];
  const fr = { type: 'block', cls: 'brace', open: i, parent: top, pcur: top.cur, pidx: top.idx };
  const p1 = toks[i - 1], p2 = toks[i - 2], p3 = toks[i - 3], p4 = toks[i - 4], n1 = toks[i + 1], n2 = toks[i + 2];
  const keyed = !!n1 && n1.t === 'id' && WORD_KEYS[n1.v] !== undefined && tkP(n2, ':');
  const asObject = function (words) { fr.type = 'object'; fr.used = new Set(); fr.cur = null; fr.idx = 0; fr.words = !!words; return fr; };
  if (!p1) return fr;
  if (tkP(p1, '=>')) { if (keyed || !n1 || tkP(n1, '}')) return asObject(true); fr.type = 'actblock'; return fr; }
  if (tkK(p1, 'when')) return asObject(true);
  if (tkK(p1, 'theme')) { fr.type = 'theme'; fr.used = new Set(); fr.cur = null; fr.idx = 0; return fr; }
  if (tkK(p1, 'layout')) { fr.type = 'layout'; fr.name = 'layout'; return fr; }
  if (p1.t === 'p' && (p1.v === ':' || p1.v === '=' || p1.v === ',' || p1.v === '[' || p1.v === '(')) return asObject(keyed || (tkP(p1, '(') && tkK(p2, CUSTOM_CLASS)) || (tkP(p1, ':') && !!p2 && p2.v === 'mood'));
  if (tkK(p1, 'api')) { fr.type = 'api'; return fr; }
  if (appWordTok(p1)) { fr.type = 'website'; fr.name = 'App'; return fr; }     // app {   (no name: the name is App)
  if (zoneWordTok(p1)) { fr.type = 'zone'; fr.name = null; return fr; }       // freedom-zone {   (no name)
  if (p1.t === 'id' && p2) {
    const kinds = ['website', 'page', 'webpart', 'interface', 'data', 'database', 'table', 'service'];
    for (const k of kinds) if (tkK(p2, k)) { fr.type = k; fr.name = p1.v; return fr; }
    if (appWordTok(p2)) { fr.type = 'website'; fr.name = p1.v; return fr; }  // app Name {
    if (zoneWordTok(p2)) { fr.type = 'zone'; fr.name = p1.v; return fr; }    // freedom-zone Name {
    if (tkP(p2, ')')) { const o = matchOpen(toks, i - 2); if (o > 0 && siteWordTok(toks[o - 1])) { fr.type = 'website'; fr.name = p1.v; return fr; } }   // website("...") Name {
    let j = i - 1;
    while (j > 1 && toks[j].t === 'id' && tkP(toks[j - 1], ',')) j -= 2;
    if (toks[j] && toks[j].t === 'id' && tkK(toks[j - 1], 'implements')) {
      const k = j - 2; fr.type = 'webpart';
      if (tkP(toks[k], ')')) { const o = matchOpen(toks, k); fr.name = o > 0 && toks[o - 1] ? toks[o - 1].v : null; }
      else fr.name = toks[k] ? toks[k].v : null;
      return fr;
    }
  }
  if (p1.t === 'str' && p2) {
    if (tkK(p2, 'at') && p3 && p3.t === 'id' && tkK(p4, 'page')) { fr.type = 'page'; fr.name = p3.v; return fr; }
    if (p2.t === 'id') for (const k of ['interface', 'database', 'table', 'service']) if (tkK(p3, k)) { fr.type = k; fr.name = p2.v; return fr; }
  }
  if (tkP(p1, ')')) {
    const o = matchOpen(toks, i - 1);
    const callee = o > 0 ? toks[o - 1] : null;
    if (appWordTok(callee)) { fr.type = 'website'; fr.name = 'App'; return fr; }   // app("...") {   (no name)
    if (callee && callee.t === 'id') {
      if (siteWordTok(toks[o - 2])) { fr.type = 'website'; fr.name = callee.v; return fr; }   // app Name("...") {
      if (tkK(toks[o - 2], 'webpart')) { fr.type = 'webpart'; fr.name = callee.v; return fr; }
      if (tkK(toks[o - 2], 'function')) { fr.type = 'function'; fr.name = callee.v; fr.service = top.type === 'service' ? top.name : null; fr.wordsBody = keyed; if (keyed) { fr.used = new Set(); fr.cur = null; fr.idx = 0; } return fr; }
      fr.type = 'children'; fr.name = callee.v; return fr;
    }
  }
  if (top.type === 'function' && !top.wordsBody) return asObject(true);
  return fr;
}
function classifyParen(toks, i, stack) {
  const top = stack[stack.length - 1];
  const fr = { type: 'paren', cls: 'paren', open: i, parent: top, pcur: top.cur, pidx: top.idx, used: new Set(), cur: null, idx: 0 };
  const p1 = toks[i - 1], p2 = toks[i - 2], p3 = toks[i - 3];
  if (!p1) return fr;
  // webpart("...") and the words in brackets of app and website are a description; a freedom-zone takes a brace, not brackets
  if (tkK(p1, CUSTOM_CLASS) || siteWordTok(p1) || (p1.t === 'id' && siteWordTok(p2))) { fr.type = 'customargs'; return fr; }
  if (p1.t === 'id' || p1.t === 'kw') {
    if (tkK(p2, 'webpart') || tkK(p2, 'function')) { fr.type = 'params'; fr.of = p2.v; return fr; }
    if (top.type === 'interface') { fr.type = 'params'; fr.of = 'interface'; return fr; }
    if (tkP(p2, '@')) { fr.type = 'decoargs'; fr.callee = [p1.v]; return fr; }
    if (BODY_FRAMES[top.type] && top.inOn) { fr.type = 'onparams'; return fr; }
    if (p1.t === 'id') {
      if (tkP(p2, '.') && p3 && p3.t === 'id') { const p4 = toks[i - 4], p5 = toks[i - 5]; fr.type = 'args'; fr.callee = tkP(p4, '.') && p5 && p5.t === 'id' ? [p5.v, p3.v, p1.v] : [p3.v, p1.v]; return fr; }
      fr.type = 'args'; fr.callee = [p1.v]; return fr;
    }
  }
  return fr;
}
function scanFrames(toks, endIdx) {
  const stack = [{ type: 'root', cls: 'root', open: -1 }];
  for (let i = 0; i < endIdx; i++) {
    const t = toks[i];
    let top = stack[stack.length - 1];
    if (t.t === 'p') {
      if (t.v === '{') { stack.push(classifyBrace(toks, i, stack)); continue; }
      if (t.v === '(') { stack.push(classifyParen(toks, i, stack)); continue; }
      if (t.v === '[') { stack.push({ type: 'list', cls: 'bracket', open: i, parent: top, pcur: top.cur, pidx: top.idx }); continue; }
      if (t.v === '}' || t.v === ')' || t.v === ']') {
        const want = t.v === '}' ? 'brace' : t.v === ')' ? 'paren' : 'bracket';
        for (let k = stack.length - 1; k > 0; k--) if (stack[k].cls === want) { stack.length = k; break; }
        top = stack[stack.length - 1];
        if (top.type === 'theme') top.cur = null;
        continue;
      }
      if (t.v === ',') { if (top.used) { top.cur = null; top.idx++; } continue; }
      if (t.v === '=>') { top.inOn = false; top.inWhen = false; continue; }
      continue;
    }
    if (t.t === 'kw' && BODY_FRAMES[top.type]) { if (t.v === 'on') top.inOn = true; else if (t.v === 'when') top.inWhen = true; }
    if ((t.t === 'id' || t.t === 'kw') && top.used && i + 1 < endIdx && tkP(toks[i + 1], ':')) { top.cur = t.v; top.used.add(t.v); continue; }
    if ((top.type === 'theme' || top.words || top.wordsBody) && (t.t === 'str' || t.t === 'num' || t.t === 'color' || t.t === 'id')) top.cur = null;
  }
  return stack;
}
// ---- the names of a file
// Every file belongs to a scope: '' is the project, and each library has its own. The analysis names what a
// library declares with the library in front: Lights.Lamp. A file of that library writes the same thing without
// the name, and a file that imports the library writes it with the name.
function fileScope(A, file) { const fa = A && A.files ? A.files[file] : null; return fa && fa.scope ? fa.scope : ''; }
// the name of the analysis for what a file of the scope sc writes as n
function keyOf(sc, n) { return sc && n && n.indexOf('.') < 0 ? sc + '.' + n : n; }
// how a file of the scope sc writes what the analysis names key: null when such a file cannot name it
function shownIn(A, sc, key, d) {
  sc = sc || '';
  const ds = d ? fileScope(A, d.file) : '';
  if (ds === sc) return baseName(key);
  const im = ds && A.imports && A.imports[sc] && Object.prototype.hasOwnProperty.call(A.imports[sc], ds) ? A.imports[sc][ds] : null;
  return im && !im.broken ? key : null;
}
// every declaration that a file of the scope sc can name: fn(the declaration, its name as that file writes it, its name in the analysis)
function eachDecl(A, sc, fn) { A.decls.forEach(function (d, key) { const n = shownIn(A, sc, key, d); if (n !== null) fn(d, n, key); }); }
// whose a declaration is, for a file of the scope sc: '', 'this library' or 'the library Lights'
function libraryOf(A, sc, d) { const ds = d ? fileScope(A, d.file) : ''; return !ds ? '' : ds === (sc || '') ? 'this library' : 'the library ' + ds; }
// 'your webpart', 'webpart of this library', 'webpart of the library Lights'
function ownedWords(A, sc, d, what) { const of = libraryOf(A, sc, d); return of ? what + ' of ' + of : 'your ' + what; }
function capFirst(t) { return t ? t.charAt(0).toUpperCase() + t.slice(1) : t; }
function ownerFrame(stack) {
  for (let k = stack.length - 1; k > 0; k--) { const t = stack[k].type; if (t === 'page' || t === 'webpart' || t === 'layout' || t === 'function') return stack[k]; }
  return null;
}
function scopeFor(A, fr, file, offset) {
  // home: the library that the file is part of, or '' for the project. key: the name of the analysis for the declaration.
  const home = fileScope(A, file);
  const sc = { kind: null, name: null, key: null, home: home, node: null, bindings: new Map(), params: new Map(), hparams: new Map(), settings: new Map(), impls: [], file: null, service: null };
  if (!fr) return sc;
  sc.kind = fr.type; sc.name = fr.name; sc.key = keyOf(home, fr.name);
  let body = null;
  if (fr.type === 'page') { const pg = A.pages.get(fr.name); if (pg && pg.file === file) { sc.node = pg.node; body = pg.node.body; sc.file = pg.file; } }
  else if (fr.type === 'webpart') {
    const d = A.decls.get(sc.key);
    if (d && d.kind === 'webpart') {
      sc.node = d.node; body = d.node.body; sc.file = d.file;
      d.node.params.forEach(function (p) { if (p.name && p.type) sc.params.set(p.name, p.type); });
      sc.impls = implementsOf(A, sc.key);
    }
  } else if (fr.type === 'layout' && A.website && A.website.file === file) { const l = A.website.node.layout; if (l) { body = l.block; sc.node = l; sc.file = A.website.file; } }
  else if (fr.type === 'function') {
    let fn = null;
    if (fr.service) { const d = A.decls.get(keyOf(home, fr.service)); if (d && d.kind === 'service') { fn = d.node.functions.find(function (x) { return x.name === fr.name; }); sc.file = d.file; sc.service = keyOf(home, fr.service); d.node.settings.forEach(function (s) { if (s.name && s.type) sc.settings.set(s.name, s.type); }); } }
    else { const d = A.decls.get(sc.key); if (d && d.kind === 'function') { fn = d.node; sc.file = d.file; } }
    if (fn) { sc.node = fn; fn.params.forEach(function (p) { if (p.name && p.type) sc.params.set(p.name, p.type); }); }
  }
  walkStmts(body, function (st) {
    if (st.bind) sc.bindings.set(st.bind.name, st.kind === 'use' ? st.name : null);
    if (st.kind === 'on' && st.signals.length === 1 && file === sc.file && offset >= st.s && offset <= st.e + 1) {
      const sg = st.signals[0];
      for (const i of sc.impls) { const found = signalsOf(A, i).find(function (x) { return x.name === sg.name; }); if (found) { sg.params.forEach(function (p, ix) { if (found.params[ix]) sc.hparams.set(p.name, found.params[ix].type); }); break; } }
    }
  });
  return sc;
}
function columnParams(A, table) {
  return columnsOf(A, table).map(function (c) { return { name: c.name, type: c.type, required: c.required, doc: c.doc, def: undefined }; });
}
// a name that stands before a dot as a library: the ready-made one, or one that the project takes in
// sc is the scope of the file that writes it
function isLibraryName(A, n, sc) { sc = sc || ''; return n === LIB_NAME || !!(A.imports && A.imports[sc] && Object.prototype.hasOwnProperty.call(A.imports[sc], n)); }
const FORM_PART = LIB_NAME + '.Form';
function calleeParams(A, fr, scope) {
  if (!fr || !fr.callee) return null;
  // a bound (@min, @max) is a number
  if (fr.type === 'decoargs') { const d = DECORATORS[fr.callee[0]]; return d && d.arg ? { label: '@' + fr.callee[0], params: [P('value', d.arg === 'bound' ? 'number' : d.arg, d.doc)], doc: d.doc, kind: 'decorator', dynamic: false } : null; }
  const home = scope.home || '';
  if (fr.callee.length === 1) {
    const n = fr.callee[0], key = keyOf(home, n);
    const info = partInfo(A, key);
    if (info) return { label: n, params: info.params, doc: info.doc, kind: ownedWords(A, home, info, 'webpart'), dynamic: false, part: key };
    const d = A.decls.get(key);
    if (d && d.kind === 'function') return { label: n, params: astParams(d.node), doc: functionDoc(d.node), kind: 'function', dynamic: true };
    if (BUILTIN_ACTIONS[n]) return { label: n, params: BUILTIN_ACTIONS[n].params, doc: BUILTIN_ACTIONS[n].doc, kind: 'built-in', dynamic: true };
    return null;
  }
  let head = fr.callee[0], name = fr.callee[1], lib = null;
  const free = function (h) { return !scope.params.has(h) && !scope.bindings.has(h); };
  if (fr.callee.length === 3) {
    // Lights.Post.send(   a function of a service of a library, or a row for one of its tables
    if (!free(head) || head === LIB_NAME || !isLibraryName(A, head, home)) return null;
    lib = head; head = fr.callee[1]; name = fr.callee[2];
  } else if (free(head) && isLibraryName(A, head, home)) {
    // WebpartsCommon.Hero(   Lights.Lamp(   Lights.ping(   a thing that is named with its library
    const info = partInfo(A, head + '.' + name);
    if (info) return { label: info.name, params: info.params, doc: info.doc, kind: info.kind === 'lib' ? 'ready-made webpart' : 'webpart of the library ' + head, dynamic: false, part: info.name };
    const fd = A.decls.get(head + '.' + name);
    return fd && fd.kind === 'function' ? { label: head + '.' + name, params: astParams(fd.node), doc: functionDoc(fd.node), kind: 'function of the library ' + head, dynamic: true } : null;
  }
  const dkey = lib ? lib + '.' + head : keyOf(home, head), shown = (lib ? lib + '.' : '') + head;
  const d = A.decls.get(dkey);
  if ((lib || free(head)) && d) {
    if (d.kind === 'service') { const fn = serviceFunctions(A, dkey).find(function (x) { return x.name === name; }); return fn ? { label: shown + '.' + name, params: fn.params, doc: fn.doc, kind: 'function of the service ' + shown, dynamic: true } : null; }
    if (d.kind === 'table' && TABLE_OPS[name]) return { label: shown + '.' + name, params: columnParams(A, dkey), doc: TABLE_OPS[name], kind: 'table', dynamic: true, table: dkey };
  }
  if (lib) return null;
  let ifaces = [];
  if (scope.params.has(head)) { const t = scope.params.get(head); if (typeKind(A, t.name) === 'interface') ifaces = [t.name]; }
  else if (scope.bindings.has(head)) ifaces = implementsOf(A, scope.bindings.get(head));
  for (const i of ifaces) { const sg = signalsOf(A, i).find(function (x) { return x.name === name; }); if (sg) return { label: head + '.' + name, params: sg.params, doc: sg.doc, kind: 'signal of ' + i, dynamic: true, signal: true }; }
  return null;
}
function typeFromTokens(toks, from, to) {
  const t = toks[from]; if (!t || !(t.t === 'id' || t.t === 'kw')) return null;
  // WebpartsCommon.Feature   a type that is named with its library
  const lib = from + 2 < to && tkP(toks[from + 1], '.') && toks[from + 2].t === 'id';
  const ty = { name: lib ? t.v + '.' + toks[from + 2].v : t.v, list: false, optional: false };
  for (let i = from + 1; i < to; i++) { if (tkP(toks[i], '[')) ty.list = true; if (tkP(toks[i], '?')) ty.optional = true; }
  return ty;
}
function valueTypeOfFrame(A, fr, toks, scope) {
  // the type expected for the value that starts at fr.open ('[' or '{')
  const par = fr.parent; if (!par) return null;
  if (par.type === 'args' || par.type === 'decoargs') {
    const cp = calleeParams(A, par, scope); if (!cp) return null;
    const prm = fr.pcur ? cp.params.find(function (p) { return p.name === fr.pcur; }) : cp.params[fr.pidx || 0];
    return prm ? prm.type : null;
  }
  if (par.type === 'customargs') return { name: 'words', list: false, optional: false };
  if (par.type === 'object') {
    const pt = valueTypeOfFrame(A, par, toks, scope); if (!pt || pt.list || !fr.pcur) return null;
    const fd = fieldsOf(A, pt.name).find(function (f) { return f.name === fr.pcur; });
    return fd ? fd.type : null;
  }
  if (par.type === 'list') { const pt = valueTypeOfFrame(A, par, toks, scope); return pt && pt.list ? { name: pt.name, list: false, optional: false } : null; }
  if (par.type === 'theme') { const k = THEME_KEYS[fr.pcur]; return k ? { name: k.type, list: false, optional: false } : null; }
  if (par.type === 'root' || par.type === 'block') {
    const j = fr.open - 1;
    if (!tkP(toks[j], '=')) return null;
    let k = j - 1; while (k > 0 && !tkP(toks[k], ':') && !tkK(toks[k], 'var')) k--;
    if (tkP(toks[k], ':') && tkK(toks[k - 2], 'var')) return typeFromTokens(toks, k + 1, j);
    return null;
  }
  return null;
}
function slotType(A, fr, toks, scope) {
  if (fr.type === 'args' || fr.type === 'decoargs') {
    const cp = calleeParams(A, fr, scope); if (!cp) return null;
    const prm = fr.cur ? cp.params.find(function (p) { return p.name === fr.cur; }) : (fr.used.size ? null : cp.params[fr.idx]);
    return prm ? { type: prm.type, dynamic: cp.dynamic, param: prm, callee: cp } : null;
  }
  if (fr.type === 'object') {
    const ot = valueTypeOfFrame(A, fr, toks, scope); if (!ot || !fr.cur) return null;
    const fd = fieldsOf(A, ot.name).find(function (f) { return f.name === fr.cur; });
    return fd ? { type: fd.type, dynamic: false } : null;
  }
  if (fr.type === 'list') { const lt = valueTypeOfFrame(A, fr, toks, scope); return lt && lt.list ? { type: { name: lt.name, list: false, optional: false }, dynamic: false, inList: true } : null; }
  if (fr.type === 'theme') { const k = THEME_KEYS[fr.cur]; return k ? { type: { name: k.type, list: false, optional: false }, dynamic: false, themeKey: fr.cur } : null; }
  return null;
}
// the table named by  rows: X  in the call the cursor is in
// The table that  rows:  names in the call around the cursor, by its name in the analysis. home is the library that
// the file is part of: a file of a library writes its own table without the name of the library, and a file that
// imports a library writes the table with it,  rows: TeamOne.Orders
function siblingTable(A, toks, stack, endIdx, home) {
  for (let k = stack.length - 1; k > 0; k--) {
    if (stack[k].type !== 'args') continue;
    for (let i = stack[k].open + 1; i + 2 < Math.max(endIdx, stack[k].open + 3) && i + 2 < toks.length; i++) {
      if (tkI(toks[i], 'rows') && tkP(toks[i + 1], ':') && toks[i + 2].t === 'id') {
        const dotted = i + 4 < toks.length && tkP(toks[i + 3], '.') && toks[i + 4].t === 'id';
        const key = dotted ? toks[i + 2].v + '.' + toks[i + 4].v : keyOf(home || '', toks[i + 2].v);
        if (A.decls.has(key) && A.decls.get(key).kind === 'table') return key;
      }
      if (tkP(toks[i], ')') && i > endIdx) break;
    }
    return null;
  }
  return null;
}

// ---- snippets
// A description starts as one line in the human's own words. Review turns it into three lines.
const WORDS_SHORT = '"$1"';
const WORDS_SNIP = function (start) { return '{\n\thuman:  "${' + start + '}",\n\tintent: "${' + (start + 1) + '}",\n\tagent:  "${' + (start + 2) + '}"\n}'; };
const DESCRIBED_SNIP = '{ human: "$1" }';
const W1_LABEL = '"…" in your own words', W3_LABEL = '{ human, intent, agent } all three lines', WV_LABEL = '{ human: "…" } describe it in words';
function wordsItems(sortBase, after) {
  after = after || '';
  return [
    { label: W1_LABEL, kind: 'snippet', insert: WORDS_SHORT + after, snippet: true, detail: 'one line is enough: review writes the other two', doc: WORD_KEYS.human + '\n\nThe agent writes the intent and its own line during review. You can also write all three yourself.', sort: sortBase + '0', filter: '"' },
    { label: W3_LABEL, kind: 'snippet', insert: WORDS_SNIP(1) + after, snippet: true, detail: 'write the intent yourself', doc: WORD_KEYS.human + '\n\n' + WORD_KEYS.intent + '\n\n' + WORD_KEYS.agent, sort: sortBase + '1', filter: '{' }
  ];
}
function snippetValue(A, t, i, hint) {
  if (!t) return '${' + i + '}';
  if (t.list) return '${' + i + ':' + hint + '}';
  const k = typeKind(A, t.name);
  if (k === 'scalar') {
    if (STRINGY[t.name]) return t.name === 'date' ? '${' + i + ':now}' : '"${' + i + ':' + hint + '}"';
    if (NUMERIC[t.name]) return '${' + i + ':0}';
    if (t.name === 'bool') return '${' + i + '|true,false|}';
    if (t.name === 'color') return '${' + i + ':#FFD93D}';
  }
  if (k === 'enum') return '${' + i + '|' + ENUMS[t.name].join(',') + '|}';
  return '${' + i + ':' + hint + '}';
}
function partSnippet(A, info, bare) {
  let i = 1;
  // after  WebpartsCommon.  only the name of the webpart itself is written
  const nm = bare ? baseName(info.name) : info.name;
  const req = info.params.filter(function (p) { return p.required; });
  let s = nm + '(' + req.map(function (p) { return p.name + ': ' + snippetValue(A, p.type, i++, p.name); }).join(', ') + ')';
  if (!req.length && info.params.length) s = nm + '($1)';
  if (info.children) s += ' {\n\t$0\n}';
  return s;
}
function objectSnippet(A, typeName, startIdx) {
  let i = startIdx;
  const fs = fieldsOf(A, typeName).filter(function (f) { return f.required; });
  return '{ ' + fs.map(function (f) { return f.name + ': ' + snippetValue(A, f.type, i++, f.name); }).join(', ') + ' }';
}
function mdCode(s) { return '```kavana\n' + s + '\n```'; }
// sc: the scope of the file that reads it. A webpart of a library is shown as that file writes it.
function partDoc(A, info, sc) {
  const shown = info.kind === 'lib' ? info.name : (shownIn(A, sc, info.name, info) || info.name);
  let md = mdCode(signatureLabel(shown, info.params)) + '\n\n';
  if (info.kind === 'lib') md += info.doc + '\n\n';
  else {
    const impl = implementsOf(A, info.name).map(function (i) { return shownIn(A, sc, i, A.decls.get(i)) || i; });
    md += '*' + capFirst(ownedWords(A, sc, info, 'webpart')) + '*' + (impl.length ? ', implements `' + impl.join('`, `') + '`' : '') + '\n\n' + (info.doc ? '> ' + info.doc + '\n\n' : '');
  }
  if (info.params.length) md += info.params.map(function (p) { return '- `' + p.name + '`: `' + typeLabel(p.type) + '`' + (p.required ? ' **required**' : (p.def !== undefined ? ' = `' + p.def + '`' : '')) + (p.doc ? '. ' + p.doc : ''); }).join('\n');
  if (info.children) md += '\n\nTakes children: `' + shown + '(...) { ... }`';
  return md;
}

// ---- completion
function valueItems(A, type, scope, opts) {
  const out = [];
  if (!type) return out;
  opts = opts || {};
  const k = typeKind(A, type.name);
  const add = function (label, kind, insert, detail, doc, extra) {
    const it = { label: label, kind: kind, insert: insert === undefined || insert === null ? label : insert, detail: detail || '', doc: doc || '' };
    if (extra) Object.assign(it, extra);
    out.push(it);
  };
  const nameKinds = { page: 1, 'function': 1, table: 1, shape: 1, column: 1, 'interface': 1 };
  if (k === 'words') return wordsItems('');
  if ((opts.dynamic && k === 'scalar') || type.name === 'image')
    add(WV_LABEL, 'snippet', DESCRIBED_SNIP, 'the agent works the value out from your words', 'Instead of giving the value, say what it should be. Review turns your line into three lines.', { snippet: true, sort: '8', filter: '{' });
  if (opts.inWhen && opts.param) add(opts.param.name, 'param', opts.param.name, 'the value the description measures', 'In a when line, the name of the signal\'s own value passes what the description says it is.', { sort: '0' });
  const fits = function (t) { return !!t && !!t.list === !!type.list && (t.name === type.name || (!type.list && scalarCompat(t.name, type.name))); };
  if (!nameKinds[k]) {
    scope.hparams.forEach(function (t, n) { if (fits(t)) add(n, 'param', n, 'value of the signal: ' + typeLabel(t), '', { sort: '1' + n }); });
    scope.params.forEach(function (t, n) {
      if (fits(t)) add(n, 'param', n, 'value: ' + typeLabel(t), '', { sort: '1' + n });
      else if (!t.list && !type.list) fieldsOf(A, t.name).forEach(function (f) { if (fits(f.type)) add(n + '.' + f.name, 'field', n + '.' + f.name, typeLabel(f.type), f.doc, { sort: (f.type.name === type.name ? '2' : '6') + n + f.name }); });
    });
    scope.settings.forEach(function (t, n) { if (fits(t)) add(n, 'param', n, 'setting: ' + typeLabel(t), '', { sort: '1' + n }); });
    eachDecl(A, scope.home, function (d, n) {
      if (d.kind === 'var' && d.node.type && fits(d.node.type))
        add(n, 'var', n, typeLabel(d.node.type), d.node.value && d.node.value.kind === 'list' ? d.node.value.items.length + ' items, declared in ' + d.file : 'declared in ' + d.file, { sort: '1' + n });
    });
    Object.keys(BUILTIN_VALUES).forEach(function (n) { if (fits(BUILTIN_VALUES[n].type)) add(n, 'value', n, typeLabel(BUILTIN_VALUES[n].type), BUILTIN_VALUES[n].doc, { sort: '0' + n }); });
  }
  if (type.list && !opts.inList) {
    if (nameKinds[k]) add('[ … ]', 'snippet', '[$1]', 'a list of ' + (k === 'function' ? 'functions: they run at the same time' : k + 's'), '', { snippet: true, retrigger: 'suggest', filter: '[' });
    else if (k === 'data' || k === 'libdata') add('[ { … } ] new ' + type.name + ' list', 'snippet', '[\n\t' + objectSnippet(A, type.name, 1) + '\n]', 'write the list here', '', { snippet: true, filter: '[' });
    else add('[ … ] new list', 'snippet', '[$1]', 'write the list here', '', { snippet: true, filter: '[' });
    return out;
  }
  switch (k) {
    case 'scalar':
      if (type.name === 'bool') { add('true', 'value'); add('false', 'value'); }
      else if (STRINGY[type.name] && type.name !== 'date') add(type.name === 'image' ? '"…" the path or address of a picture' : '"…"', 'snippet', '"$1"', typeLabel(type), SCALARS[type.name], { snippet: true, filter: '"', sort: '5' });
      break;
    case 'enum': ENUMS[type.name].forEach(function (o, i) { add(o, 'enum', o, type.name, '', { sort: '0' + i }); }); break;
    case 'page': A.pages.forEach(function (p, n) { add(n, 'page', n, 'page at ' + pageRoute(p.node), '', { sort: '0' + n }); }); break;
    case 'table': eachDecl(A, scope.home, function (d, n) { if (d.kind === 'table') add(n, 'table', n, 'table, ' + d.node.columns.length + ' columns', d.node.doc || '', { sort: '0' + n }); }); break;
    case 'shape':
      eachDecl(A, scope.home, function (d, n, key) { if (d.kind === 'data') add(n, 'data', n, ownedWords(A, scope.home, d, 'data shape'), fieldsOf(A, key).map(function (f) { return '- `' + f.name + '`: `' + typeLabel(f.type) + '`'; }).join('\n'), { sort: '0' + n }); });
      break;
    case 'column': columnsOf(A, opts.tableName || '').forEach(function (c, i) { if (!(opts.taken && opts.taken.has(c.name))) add(c.name, 'field', c.name, typeLabel(c.type), c.doc, { sort: '0' + ('0' + i).slice(-2) }); }); break;
    case 'function':
      eachDecl(A, scope.home, function (d, n) {
        if (d.kind !== 'function' || (opts.taken && opts.taken.has(n))) return;
        const first = d.node.params.find(function (p) { return p.name; });
        const fitsShape = !opts.shape || (first && first.type && first.type.name === opts.shape);
        add(n, 'function', n, '(' + printAstParams(d.node.params) + ')' + (fitsShape ? '' : '  takes another shape'), functionDoc(d.node), { sort: (fitsShape ? '0' : '5') + n });
      });
      break;
    case 'interface':
      scope.bindings.forEach(function (partName, n) {
        if (implementsOf(A, partName).indexOf(type.name) >= 0) add(n, 'instance', n, partName + ', implements ' + type.name, 'A named webpart in this ' + scope.kind + '. It fits because `' + partName + '` implements `' + type.name + '`.', { sort: '0' + n });
      });
      scope.params.forEach(function (t, n) { if (t.name === type.name) add(n, 'param', n, 'value: ' + type.name, '', { sort: '1' + n }); });
      break;
    case 'data': case 'libdata': add('{ … } new ' + type.name, 'snippet', objectSnippet(A, type.name, 1), type.name, fieldsOf(A, type.name).map(function (f) { return '- `' + f.name + '`: `' + typeLabel(f.type) + '`' + (f.required ? ' **required**' : ''); }).join('\n'), { snippet: true, filter: '{' }); break;
  }
  return out;
}
function typeItems(A, where, sc) {
  // where: 'webpart' | 'function' | 'signal' | 'field' | 'column' | 'setting' | 'var'
  const out = [];
  Object.keys(SCALARS).forEach(function (n) { out.push({ label: n, kind: 'type', insert: n, detail: 'built-in type', doc: SCALARS[n], sort: '1' + n }); });
  if (where === 'setting') out.push({ label: 'secret', kind: 'type', insert: 'secret', detail: 'kept out of the source', doc: SPECIAL_TYPES.secret, sort: '0' });
  if (where === 'column' || where === 'setting') return out;
  if (where === 'webpart') { out.push({ label: 'page', kind: 'type', insert: 'page', detail: 'a page, by name', doc: SPECIAL_TYPES.page, sort: '2a' }); out.push({ label: 'function', kind: 'type', insert: 'function', detail: 'a function, by name', doc: SPECIAL_TYPES['function'], sort: '2b' }); }
  const list = where === 'var';
  eachDecl(A, sc, function (d, n, key) { if (d.kind === 'data') out.push({ label: n, kind: 'data', insert: n + (list ? '[]' : ''), detail: ownedWords(A, sc, d, 'data shape'), doc: fieldsOf(A, key).map(function (f) { return '- `' + f.name + '`: `' + typeLabel(f.type) + '`'; }).join('\n'), sort: '0' + n }); });
  if (where === 'webpart') eachDecl(A, sc, function (d, n, key) { if (d.kind === 'interface') out.push({ label: n, kind: 'interface', insert: n, detail: ownedWords(A, sc, d, 'interface'), doc: signalsOf(A, key).map(function (s) { return '- `' + s.name + '(' + s.params.map(catalogParamLabel).join(', ') + ')`'; }).join('\n'), sort: '0' + n }); });
  libraryShapeItems(list, false).forEach(function (x) { out.push(x); });
  importedItems(A, sc, '3}').forEach(function (x) { out.push(x); });
  out.push(libraryItem('3~'));
  return out;
}
// The ready-made data shapes. After  WebpartsCommon.  only the name of the shape itself is written.
function libraryShapeItems(list, bare) {
  return Object.keys(DATA_LIB).map(function (n) {
    const nm = bare ? n : LIB_NAME + '.' + n;
    return { label: nm, kind: 'data', insert: nm + (list ? '[]' : ''), detail: 'ready-made data shape', doc: DATA_LIB[n].map(function (f) { return '- `' + f.name + '`: `' + typeLabel(f.type) + '`'; }).join('\n'), sort: (bare ? '0' : '3') + n, filter: n };
  });
}
const CUSTOM_SNIP = CUSTOM_CLASS + '("$1")';
const LIBRARY_DOC = 'The ready-made webparts that come with Kavana: ' + Object.keys(PARTS).length + ' webparts and ' + Object.keys(DATA_LIB).length + ' data shapes. Write the name of the library before each of them: `' + LIB_NAME + '.Hero(...)`, `' + LIB_NAME + '.Feature[]`.';
// the name of the library itself: choosing it writes the dot and opens the list of what it holds
// The libraries that a file of the scope sc imports. Choosing one writes the dot too, and the list of what it holds opens.
function importedItems(A, sc, sort) {
  sc = sc || '';
  const mine = (A.imports && A.imports[sc]) || {};
  return Object.keys(mine).filter(function (n) { return !mine[n].broken; }).map(function (n) {
    return { label: n, kind: 'library', insert: n + '.', detail: 'a library that this ' + (sc ? 'library' : 'project') + ' imports', doc: symbolDoc(A, 'library', n, {}, sc) || '', sort: sort + n, retrigger: 'suggest' };
  });
}
function libraryItem(sort) { return { label: LIB_NAME, kind: 'library', insert: LIB_NAME + '.', detail: 'the ready-made webparts', doc: LIBRARY_DOC, sort: sort, retrigger: 'suggest' }; }
// The ready-made webparts. After  WebpartsCommon.  only the name of the webpart itself is written.
function libraryPartItems(A, bare) {
  return Object.keys(PARTS).map(function (n) {
    const info = partInfo(A, LIB_NAME + '.' + n);
    return { label: bare ? n : info.name, kind: 'libpart', insert: partSnippet(A, info, bare), snippet: true, detail: 'ready-made: ' + PARTS[n].group, doc: partDoc(A, info), sort: (bare ? '0' : '2') + n, filter: n, retrigger: 'hints' };
  });
}
function roleItems(A) {
  const out = [];
  A.decls.forEach(function (d, n) { if (d.kind === 'role') out.push({ label: n, kind: 'role', insert: n, detail: 'role', doc: d.node.doc || '', sort: '0' + n }); });
  return out;
}
// Inside @auth( : the two ways people are told to sign in, in words. They come after the role and its comma, or alone.
const AUTH_WORDS_DOC = 'How people sign in, in your own words. The agent that builds the site picks the sign-in technology from them. The words hold for the whole site, wherever @auth stands.';
function authWordsItems() {
  return ['google account', 'user and password'].map(function (w, i) {
    return { label: '"' + w + '"', kind: 'value', insert: '"' + w + '"', detail: 'how people sign in', doc: AUTH_WORDS_DOC, sort: '1' + i, filter: w };
  });
}
function webpartItems(A, scope) {
  const out = [];
  eachDecl(A, scope.home, function (d, n, key) {
    if (d.kind !== 'webpart' || (scope.kind === 'webpart' && scope.key === key)) return;
    const info = partInfo(A, key);
    const impl = implementsOf(A, key).map(function (i) { return shownIn(A, scope.home, i, A.decls.get(i)) || i; });
    out.push({ label: n, kind: 'webpart', insert: partSnippet(A, info, n !== key), snippet: true, detail: ownedWords(A, scope.home, d, 'webpart') + (impl.length ? ', implements ' + impl.join(', ') : ''), doc: partDoc(A, info, scope.home), sort: '1' + n, retrigger: info.params.length ? 'hints' : null });
  });
  libraryPartItems(A, false).forEach(function (x) { out.push(x); });
  importedItems(A, scope.home, '1}').forEach(function (x) { out.push(x); });
  out.push(libraryItem('1~'));
  out.push({ label: CUSTOM_CLASS, kind: 'keyword', insert: CUSTOM_SNIP, snippet: true, detail: 'a webpart built from your words', doc: CUSTOM_DOC, sort: '0a' });
  return out;
}
// A freedom-zone inside a page, a webpart or a layout: written as a brace with its text in quotes, the same as at the top level
function zoneItem(sort) { return { label: 'freedom-zone', kind: 'keyword', insert: 'freedom-zone ${1:Name} {\n\t"${2:What it does, in your own words.}"\n}', snippet: true, detail: 'a part built in its own language and tools', doc: placeWord('freedom-zone'), sort: sort }; }
function statementItems(A, scope, offset) {
  const out = [];
  const inPart = scope.kind === 'webpart';
  const names = Array.from(scope.bindings.keys());
  if (inPart) {
    // the first line of a webpart can simply be the webpart it hands back
    const stmts = scope.node && scope.node.body ? scope.node.body.stmts : [];
    const firstLine = !stmts.length || (stmts.length === 1 && offset >= stmts[0].s && offset <= stmts[0].e);
    if (firstLine) webpartItems(A, scope).forEach(function (x) { x.sort = '00' + (x.label === CUSTOM_CLASS ? '' : x.sort); out.push(x); });
    out.push({ label: 'var … = new ' + CUSTOM_CLASS, kind: 'keyword', insert: 'var ${1:name} = new ' + CUSTOM_CLASS + '("$2")', snippet: true, detail: 'build a webpart from words and name it', doc: KEYWORD_DOCS['var'] + '\n\n' + CUSTOM_DOC, sort: '0a', filter: 'var' });
    out.push({ label: 'var … = a webpart', kind: 'keyword', insert: 'var ${1:name} = ', snippet: true, detail: 'use an existing webpart and name it', doc: KEYWORD_DOCS['var'], sort: '0b', filter: 'var', retrigger: 'suggest' });
    if (scope.impls.length && scope.node) {
      const handled = new Set();
      walkStmts(scope.node.body, function (st) { if (st.kind === 'on' && st.signals.length === 1) handled.add(st.signals[0].name); });
      scope.impls.forEach(function (i) {
        signalsOf(A, i).forEach(function (sg) {
          if (handled.has(sg.name)) return;
          out.push({ label: 'on ' + sg.name, kind: 'signal', insert: 'on ' + sg.name + '(' + sg.params.map(function (p) { return p.name; }).join(', ') + ') => "$1"', snippet: true,
            detail: 'signal of ' + i + ' with no line yet', doc: 'Adds the missing line for `' + i + '.' + sg.name + '`.' + (sg.doc ? '\n\n' + sg.doc : ''), sort: '00' + sg.name });
        });
      });
      out.push({ label: 'on', kind: 'keyword', insert: 'on ', detail: 'handle a signal', doc: KEYWORD_DOCS.on, sort: '0c', retrigger: 'suggest' });
    }
    out.push({ label: 'when', kind: 'keyword', insert: 'when "$1" => ', snippet: true, detail: 'words trigger a signal or a function', doc: KEYWORD_DOCS.when, sort: '0d' });
    if (names.length) names.forEach(function (n) { out.push({ label: 'return ' + n, kind: 'keyword', insert: 'return ' + n, detail: 'hand back the webpart', doc: KEYWORD_DOCS['return'], sort: '0e' + n, filter: 'return' }); });
    else if (!firstLine) out.push({ label: 'return', kind: 'keyword', insert: 'return ', detail: 'hand back the webpart', doc: KEYWORD_DOCS['return'], sort: '0e', retrigger: 'suggest' });
    out.push(zoneItem('0f'));
    return out;
  }
  webpartItems(A, scope).forEach(function (x) { out.push(x); });
  out.push({ label: 'var', kind: 'keyword', insert: 'var ${1:name} = ', snippet: true, detail: 'place a webpart and give it a name', doc: KEYWORD_DOCS['var'], sort: '0b', retrigger: 'suggest' });
  out.push({ label: 'when', kind: 'keyword', insert: 'when "$1" => ', snippet: true, detail: 'words trigger a signal or a function', doc: KEYWORD_DOCS.when, sort: '0c' });
  if (scope.kind === 'layout') out.push({ label: 'body', kind: 'keyword', insert: 'body', detail: 'where the page goes', doc: KEYWORD_DOCS.body, sort: '0d' });
  out.push(zoneItem('0f'));
  return out;
}
function actItems(A, scope) {
  const out = [];
  wordsItems('0').forEach(function (x) { out.push(x); });
  scope.params.forEach(function (t, n) {
    if (typeKind(A, t.name) === 'interface') out.push({ label: n, kind: 'param', insert: n + '.', detail: 'value: ' + t.name, doc: 'Send a signal of `' + t.name + '` to whoever was passed in.', sort: '1' + n, retrigger: 'suggest' });
    else if (t.name === 'function') out.push({ label: n, kind: 'param', insert: n + '($1)', snippet: true, detail: 'value: function', sort: '1' + n });
  });
  scope.bindings.forEach(function (partName, n) { if (implementsOf(A, partName).length) out.push({ label: n, kind: 'instance', insert: n + '.', detail: partName + ', implements ' + implementsOf(A, partName).join(', '), sort: '2' + n, retrigger: 'suggest' }); });
  eachDecl(A, scope.home, function (d, n) {
    if (d.kind !== 'function') return;
    out.push({ label: n, kind: 'function', insert: n + '($1)', snippet: true, detail: 'function, runs on the server', doc: functionDoc(d.node), sort: '3' + n, retrigger: 'hints' });
  });
  out.push({ label: 'goto', kind: 'function', insert: 'goto(${1:' + (A.pages.size ? A.pages.keys().next().value : 'Home') + '})', snippet: true, detail: 'built-in: go to a page', doc: BUILTIN_ACTIONS.goto.doc, sort: '4a' });
  out.push({ label: 'open', kind: 'function', insert: 'open("${1:https://}")', snippet: true, detail: 'built-in: open an address', doc: BUILTIN_ACTIONS.open.doc, sort: '4b' });
  out.push({ label: 'notify', kind: 'function', insert: 'notify("${1:message}")', snippet: true, detail: 'built-in: show a message', doc: BUILTIN_ACTIONS.notify.doc, sort: '4c' });
  return out;
}
function functionLineItems(A, scope) {
  const out = [];
  eachDecl(A, scope.home, function (d, n, key) {
    if (d.kind === 'service') out.push({ label: n, kind: 'service', insert: n + '.', detail: 'service' + (d.node.provider ? ', ' + d.node.provider : ''), doc: (d.node.doc || '') + '\n\n' + serviceFunctions(A, key).map(function (f) { return '- `' + f.name + '(' + f.params.map(catalogParamLabel).join(', ') + ')`'; }).join('\n'), sort: '1' + n, retrigger: 'suggest' });
    else if (d.kind === 'table') out.push({ label: n, kind: 'table', insert: n + '.', detail: 'table, ' + d.node.columns.length + ' columns', doc: d.node.doc || '', sort: '2' + n, retrigger: 'suggest' });
    else if (d.kind === 'function' && !(scope.kind === 'function' && scope.key === key && !scope.service)) out.push({ label: n, kind: 'function', insert: n + '($1)', snippet: true, detail: 'function', doc: functionDoc(d.node), sort: '3' + n, retrigger: 'hints' });
  });
  // for a line that no service, table or function expresses
  wordsItems('0').forEach(function (x) { out.push(x); });
  return out;
}
const DECL_SNIPPETS = [
  { label: 'website', insert: 'website ${1:MySite} {\n\n\tpage Home at "/" {\n\t\t$0\n\t}\n}', detail: 'the project', once: true },
  { label: 'app', insert: 'app ${1:MySite} {\n\n\tpage Home at "/" {\n\t\t$0\n\t}\n}', detail: 'the project, as an app', once: true },
  { label: 'webapp', insert: 'webapp ${1:MySite} {\n\n\tpage Home at "/" {\n\t\t$0\n\t}\n}', detail: 'the project, as a web app', once: true },
  { label: 'mobile-app', insert: 'mobile-app ${1:MySite} {\n\n\tpage Home at "/" {\n\t\t$0\n\t}\n}', detail: 'the project, as a phone and tablet app', once: true },
  { label: 'desktop-app', insert: 'desktop-app ${1:MySite} {\n\n\tpage Home at "/" {\n\t\t$0\n\t}\n}', detail: 'the project, as a desktop program', once: true },
  { label: 'webpart', insert: 'webpart ${1:Name}() {\n\t' + CUSTOM_CLASS + '("$2")\n}', detail: 'a function that builds a piece of a page' },
  { label: 'webpart implements', insert: 'webpart ${1:Name}() implements ${2:Interface} {\n\tvar part = new ' + CUSTOM_CLASS + '("$3")\n\n\t$0\n\n\treturn part\n}', detail: 'a webpart that handles the signals of an interface', filter: 'webpart' },
  { label: 'interface', insert: 'interface I_${1:Name} "${2:What this contract is for.}" {\n\t${3:signal}(${4:value}: ${5:text})\n}', detail: 'a contract between webparts' },
  { label: 'data', insert: 'data ${1:Name} {\n\t${2:field}: ${3:text}\n}', detail: 'the shape of a piece of data' },
  { label: 'database', insert: '@sqlite\ndatabase ${1:Name} {\n\ttable ${2:Rows} "${3:What is kept here.}" {\n\t\t${4:column}: ${5:text}  "${6:What it is for.}"\n\t}\n}', detail: 'tables and their columns' },
  { label: 'api', insert: 'api {\n\t${1:getTopScore}()\n}', detail: 'what the server gives to the browser' },
  { label: 'service', insert: '@provider("${1:provider name}")\nservice ${2:Name} "${3:What it does.}" {\n\tsetting apiKey: secret\n\n\tfunction ${4:send}(${5:to}: ${6:text}) {\n\t\thuman: "$7"\n\t}\n}', detail: 'one shared connection to something outside' },
  { label: 'function', insert: 'function ${1:name}(${2:input}: ${3:text}) {\n\t$0\n}', detail: 'lines that run in order, on the server' },
  { label: 'var', insert: 'var ${1:name}: ${2:' + LIB_NAME + '.Feature}[] = [\n\t$0\n]', detail: 'a named piece of content' },
  { label: 'role', insert: 'role ${1:Owner} "${2:Who this is.}"', detail: 'a name for who may enter a page' },
  { label: 'import', insert: 'import ${1:Name} from "${2:folder}"', detail: 'take a library into the project' },
  { label: 'library', insert: 'library ${1:Name} "${2:What it holds.}"', detail: 'the first line of a library', once: true },
  { label: 'freedom-zone', insert: 'freedom-zone ${1:Name} {\n\t"${2:What it does, in your own words.}"\n}', detail: 'a part built in its own language and tools' }
];
// What a decorator writes after its name, by the kind of its value: a text (also the first line of a rule in words), a
// number from 1 to 5, a plain number for a bound (@min, @max), or nothing. stop is how the place to type into is written.
function decoratorValue(d, stop) {
  return d.arg === 'text' || d.arg === 'words' ? '("' + stop + '")' : d.arg === 'number' ? '(${1|1,2,3,4,5|})' : d.arg === 'bound' ? '(${1:1})' : '';
}
function decoratorItems(A, targets, taken) {
  const out = [];
  Object.keys(DECORATORS).forEach(function (n) {
    const d = DECORATORS[n];
    const fits = d.target === 'any' || targets.indexOf(d.target) >= 0 || (d.also || []).some(function (t) { return targets.indexOf(t) >= 0; }) || (d.target === 'unit' && targets.some(function (t) { return UNIT_TARGETS[t]; }));
    if (!fits || taken[n] || (d.role && taken['role:' + d.role])) return;
    out.push({ label: n, kind: 'decorator', insert: n + decoratorValue(d, '${1}'), snippet: !!d.arg, detail: (d.role && d.role !== 'effort' ? d.role + ': ' : '') + d.label, doc: '**@' + n + '**\n\n' + d.doc,
      sort: (['frontend', 'backend', 'style', 'engine', 'provider'].indexOf(d.role) + 1 || 9) + n });
  });
  return out;
}
function complete(A, file, offset, trigger) {
  const fa = A.files[file]; if (!fa) return [];
  const toks = fa.toks, text = fa.text;
  for (const c of fa.comments) if (offset > c.s && (c.block && !c.open ? offset < c.e : offset <= c.e)) return [];
  const str = toks.find(function (t) { return t.t === 'str' && offset > t.s && (t.open ? offset <= t.e : offset < t.e); });
  let endIdx = 0;
  while (endIdx < toks.length && toks[endIdx].e <= offset) endIdx++;
  if (str) {
    // inside text: only {names}
    const before = text.slice(str.vs, offset);
    if (!/\{([A-Za-z_]\w*)?$/.test(before)) return [];
    const sIdx = toks.indexOf(str);
    const sc = scopeFor(A, ownerFrame(scanFrames(toks, sIdx)), file, offset);
    const out = [];
    sc.hparams.forEach(function (t, n) { out.push({ label: n, kind: 'param', insert: n, detail: 'value of the signal: ' + typeLabel(t), sort: '0' + n }); });
    sc.params.forEach(function (t, n) { out.push({ label: n, kind: 'param', insert: n, detail: 'value: ' + typeLabel(t), sort: '1' + n }); });
    sc.settings.forEach(function (t, n) { out.push({ label: n, kind: 'param', insert: n, detail: 'setting: ' + typeLabel(t), sort: '1' + n }); });
    sc.bindings.forEach(function (p, n) { out.push({ label: n, kind: 'instance', insert: n, detail: p || 'a webpart built from words', sort: '2' + n }); });
    // a freedom-zone is named in braces like the others
    eachDecl(A, sc.home, function (d, n) { if (d.kind === 'var' || d.kind === 'table' || d.kind === 'zone') out.push({ label: n, kind: d.kind, insert: n, detail: d.kind === 'var' ? typeLabel(d.node.type) : d.kind === 'zone' ? 'freedom-zone' : 'table', sort: '3' + n }); });
    return out;
  }
  if (endIdx > 0) { const lt = toks[endIdx - 1]; if ((lt.t === 'id' || lt.t === 'kw') && lt.e === offset) endIdx--; }
  return completeAt(A, file, offset, trigger, endIdx);
}
// What fits at the token endIdx of a file. The cursor is at offset; the word that is being typed is not counted.
function completeAt(A, file, offset, trigger, endIdx) {
  const fa = A.files[file];
  const toks = fa.toks;
  const stack = scanFrames(toks, endIdx);
  const top = stack[stack.length - 1];
  const prev = toks[endIdx - 1] || null, prev2 = toks[endIdx - 2] || null, prev3 = toks[endIdx - 3] || null;
  const scope = scopeFor(A, ownerFrame(stack), file, offset);
  const quiet = trigger === ' ' || trigger === '\n';
  const wordKeys = function (fr) {
    return ['human', 'intent', 'agent'].filter(function (k) { return !fr.used.has(k); }).map(function (k, i) {
      return { label: k, kind: 'themeKey', insert: k + ': ' + (k === 'human' ? ' ' : '') + '"${1}"', snippet: true, detail: k === 'human' ? 'what you said' : k === 'intent' ? 'what it means' : 'what the agent added', doc: WORD_KEYS[k], sort: '' + i };
    });
  };

  // @decorators
  if (tkP(prev, '@')) {
    const taken = {};
    let j = endIdx - 2;
    while (j >= 0) {
      if (tkP(toks[j], ')')) { const o = matchOpen(toks, j); if (o < 0) break; j = o - 1; continue; }
      if ((toks[j].t === 'id' || toks[j].t === 'kw') && tkP(toks[j - 1], '@')) { taken[toks[j].v] = 1; const d = DECORATORS[toks[j].v]; if (d && d.role) taken['role:' + d.role] = 1; j -= 2; continue; }
      break;
    }
    let targets = ['website', 'webpart', 'database', 'service', 'function', 'zone'];
    for (let k = endIdx; k < toks.length; k++) {
      if (tkP(toks[k], '@') && toks[k + 1]) { taken[toks[k + 1].v] = 1; const d = DECORATORS[toks[k + 1].v]; if (d && d.role) taken['role:' + d.role] = 1; k++; continue; }
      if (tkP(toks[k], '(') || tkP(toks[k], ')') || toks[k].t === 'str' || toks[k].t === 'num') continue;
      if (toks[k].t === 'kw' && (DECL_KW.has(toks[k].v) || toks[k].v === 'page')) targets = [toks[k].v];
      else if (appWordTok(toks[k])) targets = ['website'];      // app, webapp, mobile-app, desktop-app
      else if (zoneWordTok(toks[k])) targets = ['zone'];        // freedom-zone
      break;
    }
    if (top.type === 'website' && targets.length > 1) targets = ['page', 'zone'];   // inside a website: a page or a zone
    else if (top.type === 'table') targets = ['column'];    // inside a table, a decorator stands above a column
    else if (top.type === 'api') targets = ['entry'];       // inside an api, above an entry
    else if (top.type === 'database') targets = ['table'];  // inside a database, above a table
    else if (top.type !== 'root' && top.type !== 'website') targets = [];
    return decoratorItems(A, targets, taken);
  }
  // after a dot
  if (tkP(prev, '.') && prev2 && prev2.t === 'id') {
    const head = prev2.v; const out = [];
    const free = !scope.params.has(head) && !scope.bindings.has(head);
    if (free && !tkP(prev3, '.') && isLibraryName(A, head, scope.home)) {
      if (head !== LIB_NAME) {
        // Lights.|   what this place takes before the name of the library, of that library only, by its own names
        const pre = head + '.';
        return completeAt(A, file, offset, null, endIdx - 2).filter(function (x) { return x.label.indexOf(pre) === 0; }).map(function (x) {
          const y = Object.assign({}, x);
          y.label = x.label.slice(pre.length); y.filter = y.label;
          if (typeof y.insert === 'string' && y.insert.indexOf(pre) === 0) y.insert = y.insert.slice(pre.length);
          return y;
        });
      }
      // WebpartsCommon.|   its webparts where a webpart is placed, its data shapes where a type or a shape is named
      if (BODY_FRAMES[top.type]) return tkP(prev3, '=>') || top.inOn || top.inWhen ? [] : libraryPartItems(A, true);
      if (top.type === 'params' || top.type === 'data' || top.type === 'args' || top.type === 'list' || (top.type === 'root' && tkP(prev3, ':'))) return libraryShapeItems(top.type === 'root', true);
      return [];
    }
    // Post.|   Lights.Post.|   a service or a table: of this file's own scope, or of a library that is named in front
    const p4 = toks[endIdx - 4] || null;
    const lib = tkP(prev3, '.') && p4 && p4.t === 'id' && p4.v !== LIB_NAME && isLibraryName(A, p4.v, scope.home) ? p4.v : null;
    const dkey = lib ? lib + '.' + head : keyOf(scope.home, head), shown = (lib ? lib + '.' : '') + head;
    const d = A.decls.get(dkey);
    if ((lib || free) && d && d.kind === 'service') {
      serviceFunctions(A, dkey).forEach(function (fn) {
        let n = 1;
        out.push({ label: fn.name, kind: 'function', insert: fn.name + '(' + fn.params.filter(function (p) { return p.required; }).map(function (p) { return p.name + ': ' + snippetValue(A, p.type, n++, p.name); }).join(', ') + ')', snippet: true,
          detail: 'function of ' + shown, doc: mdCode(shown + '.' + signatureLabel(fn.name, fn.params)) + (fn.doc ? '\n\n' + fn.doc : ''), retrigger: 'hints' });
      });
      return out;
    }
    if ((lib || free) && d && d.kind === 'table') {
      const shape = (function () { let s = null; scope.params.forEach(function (t, n) { if (!s && !t.list && fieldsOf(A, t.name).length) s = n; }); return s; })();
      out.push({ label: 'add', kind: 'function', insert: 'add(' + (shape ? '${1:' + shape + '}' : '$1') + ')', snippet: true, detail: 'add one row to ' + shown, doc: TABLE_OPS.add + '\n\n' + columnsOf(A, dkey).map(function (c) { return '- `' + c.name + '`: `' + typeLabel(c.type) + '`' + (c.doc ? '. ' + c.doc : ''); }).join('\n'), retrigger: 'hints' });
      return out;
    }
    if (lib) return [];
    let ifaces = [];
    if (scope.params.has(head)) {
      const t = scope.params.get(head);
      if (typeKind(A, t.name) === 'interface') ifaces = [t.name];
      else return fieldsOf(A, t.name).map(function (f) { return { label: f.name, kind: 'field', insert: f.name, detail: typeLabel(f.type), doc: f.doc }; });
    } else if (scope.bindings.has(head)) ifaces = implementsOf(A, scope.bindings.get(head));
    ifaces.forEach(function (i) {
      signalsOf(A, i).forEach(function (sg) {
        out.push({ label: sg.name, kind: 'signal', insert: sg.name + '(' + sg.params.map(function (p) { return p.name; }).join(', ') + ')',
          detail: 'signal of ' + i, doc: mdCode(i + '.' + sg.name + '(' + sg.params.map(catalogParamLabel).join(', ') + ')') + (sg.doc ? '\n\n' + sg.doc : '') });
      });
    });
    return out;
  }
  if (tkK(prev, 'new')) return [{ label: CUSTOM_CLASS, kind: 'keyword', insert: CUSTOM_SNIP, snippet: true, detail: 'a webpart built from your words', doc: CUSTOM_DOC }];
  if (tkK(prev, 'return') && scope.kind === 'webpart') {
    const out = Array.from(scope.bindings.keys()).map(function (n) { return { label: n, kind: 'instance', insert: n, detail: scope.bindings.get(n) || CUSTOM_CLASS, sort: '0' + n }; });
    return out.concat(webpartItems(A, scope));
  }
  const slot = slotType(A, top, toks, scope);
  switch (top.type) {
    case 'args': case 'decoargs': {
      // @auth( offers the roles and the two texts of words; after a role and its comma, only the texts
      if (top.type === 'decoargs' && DECORATORS[top.callee[0]] && DECORATORS[top.callee[0]].arg === 'role') return tkP(prev, '(') ? roleItems(A).concat(authWordsItems()) : tkP(prev, ',') ? authWordsItems() : [];
      const cp = calleeParams(A, top, scope);
      if (!cp) return [];
      const vopts = function (s) {
        const o = { dynamic: s.dynamic, inWhen: !!(cp.signal && stack.some(function (f) { return BODY_FRAMES[f.type]; }) && isInWhen(toks, top.open)), param: s.param };
        if (typeKind(A, s.type.name) === 'column') o.tableName = siblingTable(A, toks, stack, endIdx, scope.home);
        if (s.type.name === 'function' && cp.part === FORM_PART) o.shape = siblingShape(toks, top.open, endIdx);
        return o;
      };
      if (top.cur || tkP(prev, ':')) return slot ? valueItems(A, slot.type, scope, vopts(slot)) : [];
      if (!(tkP(prev, '(') || tkP(prev, ','))) return [];
      const out = [];
      if (cp.table) {
        scope.params.forEach(function (t, n) { if (!t.list && fieldsOf(A, t.name).length && !top.idx) out.push({ label: n, kind: 'param', insert: n, detail: 'all the fields of ' + t.name + ' at once', doc: 'Each field fills the column of the same name.', sort: '0' }); });
      }
      const inWhen = cp.signal && isInWhen(toks, top.open);
      cp.params.forEach(function (p, i) {
        if (top.used.has(p.name)) return;
        const k = typeKind(A, p.type.name);
        const simple = !p.type.list && (k === 'scalar' || k === 'enum');
        if (inWhen) { out.push({ label: p.name, kind: 'param', insert: p.name, detail: typeLabel(p.type) + '  the value the description measures', doc: 'In a when line, the name of the signal\'s own value passes what the description says it is.', sort: '0' + i }); return; }
        out.push({ label: p.name, kind: 'argname', insert: p.name + ': ' + (simple && !cp.dynamic ? snippetValue(A, p.type, 1, p.name) : ''), snippet: true,
          detail: typeLabel(p.type) + (p.required ? '  (required)' : p.def !== undefined ? '  = ' + p.def : ''), doc: p.doc || '', sort: (p.required ? '1' : '2') + ('0' + i).slice(-2), retrigger: (cp.dynamic || !simple) ? 'suggest' : null });
      });
      if (!top.used.size && slot && top.idx === 0 && top.type === 'args' && !cp.table) valueItems(A, slot.type, scope, vopts(slot)).forEach(function (v) { if (v.kind !== 'snippet') { v.sort = '3' + (v.sort || v.label); out.push(v); } });
      return out;
    }
    case 'customargs': return quiet || !tkP(prev, '(') ? [] : wordsItems('');
    case 'params': {
      if (!tkP(prev, ':')) return [];
      return typeItems(A, top.of === 'webpart' ? 'webpart' : top.of === 'interface' ? 'signal' : 'function', scope.home);
    }
    case 'onparams': return [];
    case 'object': {
      const ot = valueTypeOfFrame(A, top, toks, scope);
      const isWords = top.words || (ot && (ot.name === 'words' || ot.name === 'image') && !ot.list);
      if (isWords) { if (top.cur || tkP(prev, ':')) return []; return (tkP(prev, '{') || tkP(prev, ',') || (prev && prev.t === 'str')) ? wordKeys(top) : []; }
      if (top.cur) return slot ? valueItems(A, slot.type, scope, {}) : [];
      if (!(tkP(prev, '{') || tkP(prev, ','))) return [];
      if (!ot) return [];
      return fieldsOf(A, ot.name).filter(function (f) { return !top.used.has(f.name); }).map(function (f, i) {
        return { label: f.name, kind: 'field', insert: f.name + ': ' + snippetValue(A, f.type, 1, f.name), snippet: true, detail: typeLabel(f.type) + (f.required ? '  (required)' : ''), doc: f.doc || '', sort: (f.required ? '0' : '1') + i };
      });
    }
    case 'list': {
      if (!slot) return [];
      const o = { inList: true };
      // names already in this list are not offered again
      o.taken = new Set(); for (let i = top.open + 1; i < endIdx; i++) if (toks[i].t === 'id') o.taken.add(toks[i].v);
      if (typeKind(A, slot.type.name) === 'column') o.tableName = siblingTable(A, toks, stack, endIdx, scope.home);
      const pf = top.parent;
      if (slot.type.name === 'function' && pf && pf.type === 'args' && pf.callee && pf.callee.join('.') === FORM_PART) o.shape = siblingShape(toks, pf.open, endIdx);
      return valueItems(A, slot.type, scope, o);
    }
    case 'theme': {
      if (top.cur) {
        if (top.cur === 'font' || top.cur === 'headingFont') return FONT_HINTS.map(function (f, i) { return { label: '"' + f + '"', kind: 'value', insert: '"' + f + '"', detail: 'font family', sort: '' + i, filter: f }; });
        if (top.cur === 'mood') return valueItems(A, { name: 'words', list: false, optional: false }, scope, {});
        return [];
      }
      const samples = { primary: '#2F5D50', secondary: '#3B5BDB', accent: '#D9A441', background: '#FFFFFF', surface: '#F4F5F7', text: '#1F2328', muted: '#6B7280' };
      return Object.keys(THEME_KEYS).filter(function (k) { return !top.used.has(k); }).map(function (k, i) {
        const spec = THEME_KEYS[k];
        const val = spec.type === 'color' ? '${1:' + samples[k] + '}' : spec.type === 'number' ? '${1:12}' : spec.type === 'words' ? '"$1"' : '"${1:Inter}"';
        return { label: k, kind: 'themeKey', insert: k + ': ' + val, snippet: true, detail: spec.type === 'words' ? 'a description, in your own words' : spec.type, doc: spec.doc, sort: ('0' + i).slice(-2) };
      });
    }
    case 'data': return tkP(prev, ':') ? typeItems(A, 'field', scope.home) : [];
    case 'table': {
      if (tkP(prev, ':')) return typeItems(A, 'column', scope.home);
      if (quiet) return [];
      if (tkP(prev, '{') || (prev && prev.t === 'str') || (prev && prev.t === 'id' && tkP(prev2, ':')) || tkP(prev, '?')) return [{ label: 'column', kind: 'snippet', insert: '${1:name}: ${2|text,number,bool,date,email,url,money|}  "${3:What it is for.}"', snippet: true, detail: 'a column: name, type, what it is for', doc: 'Name a column after what it holds. The real name in the database is the agent\'s business.' }];
      return [];
    }
    case 'database': return quiet || !(tkP(prev, '{') || tkP(prev, '}')) ? [] : [{ label: 'table', kind: 'keyword', insert: 'table ${1:Rows} "${2:What is kept here.}" {\n\t${3:column}: ${4:text}  "${5:What it is for.}"\n}', snippet: true, detail: 'a table and its columns', doc: KEYWORD_DOCS.table }];
    case 'service': {
      if (tkP(prev, ':') && prev2 && prev2.t === 'id' && tkK(prev3, 'setting')) return typeItems(A, 'setting', scope.home);
      if (quiet || !(tkP(prev, '{') || tkP(prev, '}') || (prev && (prev.t === 'str' || prev.t === 'id')))) return [];
      return [{ label: 'setting', kind: 'keyword', insert: 'setting ${1:apiKey}: ${2:secret}', snippet: true, detail: 'a setting of the service', doc: KEYWORD_DOCS.setting, sort: '0' },
        { label: 'function', kind: 'keyword', insert: 'function ${1:name}(${2:value}: ${3:text}) {\n\thuman: "$4"\n}', snippet: true, detail: 'something the service can do', doc: KEYWORD_DOCS['function'], sort: '1' }];
    }
    case 'interface': {
      if (quiet) return [];
      if (tkP(prev, '{') || tkP(prev, ')') || (prev && prev.t === 'str')) return [{ label: 'signal', kind: 'snippet', insert: '${1:signalName}(${2:value}: ${3:text})', snippet: true, detail: 'declare a signal', doc: 'A signal is a named message that carries typed values.' }];
      return [];
    }
    case 'website': {
      if (tkK(prev, 'at')) return [{ label: '"/address"', kind: 'snippet', insert: '"/${1:address}"', snippet: true, detail: 'the address of the page', filter: '"' }];
      if (prev && (tkK(prev, 'page') || tkP(prev, ':'))) return [];
      if (quiet) return [];
      const w = A.website ? A.website.node : null;
      const out = [];
      if (!w || !w.theme) out.push({ label: 'theme', kind: 'keyword', snippet: true, detail: 'design values', doc: KEYWORD_DOCS.theme, sort: '0',
        insert: 'theme {\n\tprimary:    ${1:#2F5D50}\n\tbackground: ${2:#FFFFFF}\n\ttext:       ${3:#1F2328}\n\tfont:       "${4:Inter}"\n\tmood:       "$5"\n}' });
      if (!w || !w.layout) out.push({ label: 'layout', kind: 'keyword', snippet: true, detail: 'what surrounds every page', doc: KEYWORD_DOCS.layout, sort: '1',
        insert: 'layout {\n\t' + LIB_NAME + '.Navbar(brand: "${1:Site name}", links: [${2:Home}])\n\tbody\n\t' + LIB_NAME + '.Footer(text: "${3:Small print}")\n}' });
      out.push({ label: 'page', kind: 'keyword', snippet: true, detail: 'a page of the site', doc: KEYWORD_DOCS.page, sort: '2', insert: 'page ${1:Name} at "/${2:address}" {\n\t$0\n}' });
      out.push({ label: 'freedom-zone', kind: 'keyword', snippet: true, detail: 'a part built in its own language and tools', doc: placeWord('freedom-zone'), sort: '3',
        insert: 'freedom-zone ${1:Name} {\n\t"${2:What it does, in your own words.}"\n}' });
      return out;
    }
    case 'actblock': return quiet ? [] : actItems(A, scope);
    case 'function': {
      if (top.wordsBody) return (top.cur || tkP(prev, ':')) ? [] : wordKeys(top);
      if (quiet) return [];
      if (tkP(prev, '{') || tkP(prev, ')') || tkP(prev, '}') || (prev && prev.t === 'str')) {
        const out = functionLineItems(A, scope);
        if (tkP(prev, '{') && top.service) wordKeys({ used: new Set() }).forEach(function (x) { out.push(x); });
        return out;
      }
      return [];
    }
    case 'page': case 'webpart': case 'layout': case 'children': {
      if (top.inWhen) return tkK(prev, 'when') ? wordsItems('', ' => ') : [];
      if (top.inOn) {
        if (!(tkK(prev, 'on') || tkP(prev, '+'))) return [];
        const handled = new Set();
        if (scope.node) walkStmts(scope.node.body, function (st) { if (st.kind === 'on' && st.signals.length === 1 && st.act) handled.add(st.signals[0].name); });
        const out = [];
        scope.impls.forEach(function (i) {
          signalsOf(A, i).forEach(function (sg) {
            const chord = tkP(prev, '+');
            out.push({ label: sg.name, kind: 'signal', snippet: true,
              insert: chord ? sg.name + ' => "$1"' : sg.name + '(' + sg.params.map(function (p) { return p.name; }).join(', ') + ') => "$1"',
              detail: (handled.has(sg.name) ? 'has a line' : 'no line yet') + ', ' + i, doc: mdCode(i + '.' + sg.name + '(' + sg.params.map(catalogParamLabel).join(', ') + ')') + (sg.doc ? '\n\n' + sg.doc : ''), sort: (handled.has(sg.name) ? '1' : '0') + sg.name });
          });
        });
        return out;
      }
      if (tkP(prev, '=>')) return actItems(A, scope);
      if (tkP(prev, '=') && prev2 && prev2.t === 'id' && tkK(prev3, 'var')) return webpartItems(A, scope).concat([zoneItem('0b')]);
      const start = !prev || tkP(prev, '{') || tkP(prev, '}') || tkP(prev, ')') || tkP(prev, ';') || prev.t === 'str' || tkK(prev, 'body') || (prev.t === 'id' && tkK(prev2, 'return'));
      if (!start || quiet) return [];
      if (top.type === 'children' && scope.kind === 'webpart') return webpartItems(A, scope);
      return statementItems(A, scope, offset);
    }
    default: {
      if (tkK(prev, 'implements') || (tkP(prev, ',') && (function () { let j = endIdx - 2; while (j > 0 && toks[j].t === 'id' && tkP(toks[j - 1], ',')) j -= 2; return toks[j] && toks[j].t === 'id' && tkK(toks[j - 1], 'implements'); })())) {
        const out = [];
        eachDecl(A, scope.home, function (d, n, key) { if (d.kind === 'interface') out.push({ label: n, kind: 'interface', insert: n, detail: 'interface', doc: signalsOf(A, key).map(function (s) { return '- `' + s.name + '(' + s.params.map(catalogParamLabel).join(', ') + ')`'; }).join('\n') }); });
        return out;
      }
      if (tkP(prev, ':') && prev2 && prev2.t === 'id' && tkK(prev3, 'var')) return typeItems(A, 'var', scope.home);
      if (tkP(prev, '=') && top.type === 'root') {
        let k = endIdx - 2; while (k > 0 && !tkP(toks[k], ':') && !tkK(toks[k], 'var')) k--;
        const ty = tkP(toks[k], ':') && tkK(toks[k - 2], 'var') ? typeFromTokens(toks, k + 1, endIdx - 1) : null;
        return ty ? valueItems(A, ty, scope, {}) : [];
      }
      if (prev && prev.t === 'kw' && (DECL_KW.has(prev.v) || ['page', 'at', 'implements', 'var', 'table', 'setting'].indexOf(prev.v) >= 0)) return [];
      if (prev && prev.t === 'p' && ':,(.+@'.indexOf(prev.v) >= 0) return [];
      if (top.type !== 'root' || quiet) return [];
      return DECL_SNIPPETS.filter(function (s) { return !(s.once && A.website); }).map(function (s, i) {
        return { label: s.label, kind: 'keyword', insert: s.insert, snippet: true, detail: s.detail, doc: KEYWORD_DOCS[s.label.split(' ')[0]] || placeWord(s.label), sort: '' + i, filter: s.filter || s.label };
      });
    }
  }
}
function isInWhen(toks, openIdx) {
  // is the call that opens at openIdx the action of a when line?   when { ... } => target.signal(
  let j = openIdx - 1;
  while (j >= 0 && (toks[j].t === 'id' || tkP(toks[j], '.'))) j--;
  if (!tkP(toks[j], '=>')) return false;
  j--;
  if (toks[j] && toks[j].t === 'str') return tkK(toks[j - 1], 'when');
  if (tkP(toks[j], '}')) { let depth = 0; for (; j >= 0; j--) { if (tkP(toks[j], '}')) depth++; else if (tkP(toks[j], '{')) { depth--; if (!depth) break; } } return tkK(toks[j - 1], 'when'); }
  return false;
}
function siblingShape(toks, openIdx, endIdx) {
  for (let i = openIdx + 1; i + 2 < toks.length; i++) {
    if (tkI(toks[i], 'collects') && tkP(toks[i + 1], ':') && toks[i + 2].t === 'id') return toks[i + 2].v;
    if (i > endIdx + 40) break;
  }
  return null;
}

// ---- hover
function refAt(A, file, offset) {
  let best = null;
  for (const r of A.refs) { if (r.file !== file || offset < r.s || offset > r.e) continue; if (!best || (r.e - r.s) <= (best.e - best.s)) best = r; }
  return best;
}
function defAt(A, file, offset) {
  for (const d of A.defs) if (d.file === file && offset >= d.s && offset <= d.e) return d;
  return null;
}
function signalDoc(A, iface, sg) {
  let md = mdCode(iface + '.' + sg.name + '(' + sg.params.map(catalogParamLabel).join(', ') + ')') + '\n\nSignal of `' + iface + '`.' + (sg.doc ? ' ' + sg.doc : '');
  const info = A.sig.get(iface + '.' + sg.name);
  if (info) md += '\n\n- handled by: ' + (info.handledBy.length ? info.handledBy.map(function (x) { return '`' + x + '`'; }).join(', ') : '*nobody yet*') + '\n- sent by: ' + (info.sentBy.length ? info.sentBy.map(function (x) { return '`' + x + '`'; }).join(', ') : '*nobody yet*');
  return md;
}
function dataDoc(A, name, lib, sc) {
  return mdCode('data ' + name + ' { ' + fieldsOf(A, name).map(function (f) { return f.name + ': ' + typeLabel(f.type); }).join('  ') + ' }') + '\n\n' + (lib ? 'Ready-made data shape.' : capFirst(ownedWords(A, sc, A.decls.get(name), 'data shape')) + '.') + '\n\n' +
    fieldsOf(A, name).map(function (f) { return '- `' + f.name + '`: `' + typeLabel(f.type) + '`' + (f.required ? ' **required**' : '') + (f.doc ? '. ' + f.doc : ''); }).join('\n');
}
// What one library declares, by kind. sc is its scope: its name, or '' when the project itself is the library.
const HOLDS = [['webpart', 'webparts'], ['interface', 'interfaces'], ['data', 'data shapes'], ['function', 'functions'], ['service', 'services'], ['table', 'tables'], ['var', 'named content'], ['role', 'roles'], ['zone', 'freedom-zones']];
function libraryHolds(A, sc) {
  const by = new Map();
  A.decls.forEach(function (d, key) { if (fileScope(A, d.file) === sc) { if (!by.has(d.kind)) by.set(d.kind, []); by.get(d.kind).push(baseName(key)); } });
  return HOLDS.filter(function (h) { return by.has(h[0]); }).map(function (h) { return '- ' + h[1] + ': ' + by.get(h[0]).map(function (x) { return '`' + x + '`'; }).join(', '); }).join('\n');
}
// sc: the scope of the file that reads it
function symbolDoc(A, kind, name, data, sc) {
  const d = A.decls.get(name);
  sc = sc || '';
  const from = function () { const of = libraryOf(A, sc, d); return of ? capFirst(KIND_WORD[kind] || kind) + ' of ' + of + '.\n\n' : ''; };
  switch (kind) {
    case 'libpart': case 'webpart': { const info = partInfo(A, name); return info ? partDoc(A, info, sc) + (info.kind === 'user' ? '\n\nDeclared in `' + info.file + '`.' : '') : null; }
    case 'library': {
      if (name === LIB_NAME) return mdCode(LIB_NAME) + '\n\n' + LIBRARY_DOC;
      const imported = A.libs && Object.prototype.hasOwnProperty.call(A.libs, name) ? A.libs[name] : null;
      const L = imported || (A.library && A.library.name === name ? A.library : null);
      if (!L) return null;
      const im = A.imports && A.imports[sc] && Object.prototype.hasOwnProperty.call(A.imports[sc], name) ? A.imports[sc][name] : null;
      const holds = libraryHolds(A, imported ? name : '');
      return mdCode('library ' + name) + '\n\n' + (L.doc ? L.doc + '\n\n' : '') + 'A library: Kavana source in a folder of its own.' + (L.version ? ' It declares version ' + L.version + '.' : '') +
        (im && im.from ? ' This ' + (sc ? 'library' : 'project') + ' imports it from the folder `' + im.from + '`.' : '') +
        '\n\nWhoever imports it writes its name in front of what it takes, for example `' + name + '.Name(...)`.' + (holds ? ' It declares:\n\n' + holds : '');
    }
    case 'entry': {
      if (!d) return null;
      const users = A.units.filter(function (x) { return x.deps.indexOf('api:' + name) >= 0; }).map(function (x) { return '`' + x.id + '`'; });
      return mdCode('api entry ' + name + '()') + '\n\nGives data to the browser: one function on the server that reads the tables and gives one value back. A description of the browser side names it in braces, like {' + name + '}.' +
        (users.length ? ' Named by ' + users.join(', ') + '.' : ' Nothing names it yet.') + '\n\nDeclared in `' + d.file + '`.';
    }
    case 'role': {
      if (!d) return null;
      const pages = [];
      A.pages.forEach(function (p, n) { if (pageAccess(p.node).role === name) pages.push(n); });
      return mdCode('role ' + name) + '\n\n' + (d.node.doc ? d.node.doc + '\n\n' : '') + (pages.length ? 'Only this role may open: ' + pages.map(function (p) { return '`' + p + '`'; }).join(', ') + '.' : 'No page names this role yet. Write `@auth(' + name + ')` above a page.');
    }
    case 'class': return mdCode(CUSTOM_CLASS + '("...")') + '\n\n' + CUSTOM_DOC + '\n\nWriting `new` in front is allowed and changes nothing.';
    case 'website': { const form = siteForm(A.website && A.website.node.name === name ? A.website.node : null); return mdCode(form + ' ' + name) + '\n\n' + (form === 'website' ? '' : placeWord(form) + '\n\n') + 'The project. Built in: ' + stackLine(A) + '.'; }
    case 'zone': {
      if (!d) return null;
      const said = wordsLine(d.node.words, 'intent') || wordsLine(d.node.words, 'human');
      return mdCode('freedom-zone ' + name) + '\n\n' + placeWord('freedom-zone') + (said ? '\n\nWhat it is: ' + said : '') + '\n\nDeclared in `' + d.file + '`.';
    }
    case 'page': { const pg = A.pages.get(name); return pg ? mdCode('page ' + name + ' at "' + pageRoute(pg.node) + '"') + '\n\nA page of this website.' : null; }
    case 'interface': return mdCode('interface ' + name) + '\n\n' + (d && d.node.doc ? d.node.doc + '\n\n' : '') + from() + 'A contract. Whoever implements it handles every signal:\n\n' + signalsOf(A, name).map(function (s) { return '- `' + s.name + '(' + s.params.map(catalogParamLabel).join(', ') + ')`' + (s.doc ? ': ' + s.doc : ''); }).join('\n');
    case 'data': return dataDoc(A, name, false, sc);
    case 'var': return d ? mdCode('var ' + name + (d.node.type ? ': ' + typeLabel(d.node.type) : '')) + '\n\nA named piece of content' + (d.node.value && d.node.value.kind === 'list' ? ' with ' + d.node.value.items.length + ' items' : '') + '. Declared in `' + d.file + '`.' : null;
    case 'function': return d ? mdCode('function ' + name + '(' + printAstParams(d.node.params) + ')') + '\n\nRuns on the server. Its lines run in order.' + (functionDoc(d.node) ? '\n\n> ' + functionDoc(d.node) : '') : null;
    case 'service': return d ? mdCode('service ' + name) + '\n\n' + (d.node.doc ? d.node.doc + ' ' : '') + 'One shared connection' + (d.node.provider ? ' to ' + d.node.provider : '') + '. Use it with a dot.\n\n' + serviceFunctions(A, name).map(function (f) { return '- `' + name + '.' + f.name + '(' + f.params.map(catalogParamLabel).join(', ') + ')`' + (f.doc ? ': ' + f.doc : ''); }).join('\n') : null;
    case 'table': return d ? mdCode('table ' + name) + '\n\n' + (d.node.doc ? d.node.doc + '\n\n' : '') + columnsOf(A, name).map(function (c) { return '- `' + c.name + '`: `' + typeLabel(c.type) + '`' + (c.doc ? '. ' + c.doc : ''); }).join('\n') : null;
    case 'database': return d ? mdCode('database ' + name) + '\n\nHolds the tables: ' + d.node.tables.map(function (t) { return '`' + t.name + '`'; }).join(', ') + '.' + (d.node.engine ? ' Engine: ' + DECORATORS[d.node.engine].label + '.' : '') : null;
    case 'builtinAction': return mdCode(signatureLabel(name, BUILTIN_ACTIONS[name].params)) + '\n\nBuilt in. ' + BUILTIN_ACTIONS[name].doc;
    case 'builtin': return mdCode(name) + '\n\nBuilt in. ' + BUILTIN_VALUES[name].doc;
    case 'decorator': return '**@' + name + '**' + (data.role && data.role !== 'effort' ? ', sets the **' + data.role + '**' : '') + ': ' + data.label + '\n\n' + data.doc + (name === 'effort' ? '\n\n' + EFFORT.slice(1).map(function (e) { return '- **' + e.level + '**: ' + e.model + ', ' + e.effort + '. ' + e.how; }).join('\n') : '');
    case 'themeKey': return mdCode(name + ': ' + data.type) + '\n\n' + data.doc;
    case 'enum': return '`' + name + '`, an option of `' + data.enumName + '` (' + ENUMS[data.enumName].join(', ') + ').';
  }
  return null;
}
function refDoc(A, r) {
  const d = r.data || {};
  switch (r.kind) {
    case 'argname': return mdCode(catalogParamLabel(d.param)) + '\n\nA value of `' + d.callee + '`' + (d.param.required ? ', **required**' : '') + '.' + (d.param.doc ? ' ' + d.param.doc : '');
    case 'type': if (d.kind === 'libdata') return dataDoc(A, r.name, true); if (d.kind === 'enum') return mdCode(r.name) + '\n\nOne of: ' + ENUMS[r.name].map(function (x) { return '`' + x + '`'; }).join(', ') + '.'; return mdCode(r.name) + '\n\n' + (SCALARS[r.name] || SPECIAL_TYPES[r.name] || '');
    case 'signal': return signalDoc(A, d.iface, d.sig);
    case 'sfunction': return mdCode(d.service + '.' + signatureLabel(d.fn.name, d.fn.params)) + '\n\nA function of the service `' + d.service + '`.' + (d.fn.doc ? '\n\n> ' + d.fn.doc : '');
    case 'tableop': return mdCode(d.table + '.' + d.op + '(...)') + '\n\n' + TABLE_OPS[d.op];
    case 'column': return mdCode(d.table + '.' + d.column.name + ': ' + typeLabel(d.column.type)) + (d.column.doc ? '\n\n' + d.column.doc : '');
    case 'trigger': return mdCode(r.name + ': ' + typeLabel(d.param.type)) + '\n\nThe value the description of this when line measures. It is passed on to `' + d.callee + '`.';
    case 'instance': { const impl = implementsOf(A, d.partName); return mdCode('var ' + r.name + ' = ' + (d.partName || CUSTOM_CLASS) + '(...)') + '\n\nA named webpart' + (d.partName ? ', a `' + d.partName + '`' : '') + '.' + (impl.length ? ' It can be passed wherever `' + impl.join('` or `') + '` is expected.' : ''); }
    case 'param': case 'hparam': case 'setting': return mdCode(r.name + ': ' + typeLabel(d.type)) + '\n\n' + (r.kind === 'hparam' ? 'A value the signal carries. Its type comes from the interface.' : r.kind === 'setting' ? 'A setting of this service.' : (d.type && typeKind(A, d.type.name) === 'interface' ? 'A value of this webpart. Send it signals; never assume who is behind it.' : 'A value this declaration takes.'));
    case 'field': return mdCode(d.typeName + '.' + d.field.name + ': ' + typeLabel(d.field.type)) + (d.field.doc ? '\n\n' + d.field.doc : '');
    default: return symbolDoc(A, r.kind, r.name, d, fileScope(A, r.file));
  }
}
function defDoc(A, d) {
  switch (d.kind) {
    case 'instance': return refDoc(A, { kind: 'instance', name: d.name, data: { partName: d.partName } });
    case 'param': return mdCode(d.name + ': ' + typeLabel(d.type)) + '\n\nA value `' + d.of + '` takes.';
    case 'hparam': return mdCode(d.name + ': ' + typeLabel(d.type)) + '\n\nA value carried by `' + d.of + '`. Its type comes from the interface.';
    case 'setting': return mdCode('setting ' + d.name + ': ' + typeLabel(d.type)) + '\n\nA setting of the service `' + d.of + '`.' + (d.type && d.type.name === 'secret' ? ' ' + SPECIAL_TYPES.secret : '');
    case 'signal': { const sg = signalsOf(A, d.iface).find(function (x) { return x.name === d.name; }); return sg ? signalDoc(A, d.iface, sg) : null; }
    case 'sfunction': { const fn = serviceFunctions(A, d.service).find(function (x) { return x.name === d.name; }); return fn ? refDoc(A, { kind: 'sfunction', data: { service: d.service, fn: fn } }) : null; }
    case 'field': case 'column': return mdCode(d.typeName + '.' + d.name + ': ' + typeLabel(d.type)) + (d.doc ? '\n\n' + d.doc : '');
    default: return symbolDoc(A, d.kind, d.name, {}, fileScope(A, d.file));
  }
}
function hoverAt(A, file, offset) {
  const fa = A.files[file]; if (!fa) return null;
  const r = refAt(A, file, offset);
  if (r) { const md = refDoc(A, r); if (md) return { s: r.s, e: r.e, md: md }; }
  const d = defAt(A, file, offset);
  if (d) { const md = defDoc(A, d); if (md) return { s: d.s, e: d.e, md: md }; }
  const ix = fa.toks.findIndex(function (x) { return offset >= x.s && offset <= x.e; });
  if (ix < 0) return null;
  const t = fa.toks[ix];
  if (t.t === 'kw' && KEYWORD_DOCS[t.v]) return { s: t.s, e: t.e, md: '**' + t.v + '**\n\n' + KEYWORD_DOCS[t.v] };
  if ((appWordTok(t) || zoneWordTok(t)) && placeWord(t.v)) return { s: t.s, e: t.e, md: '**' + t.v + '**\n\n' + placeWord(t.v) };
  if (t.t === 'id' && WORD_KEYS[t.v] !== undefined && tkP(fa.toks[ix + 1], ':')) {
    return { s: t.s, e: t.e, md: '**' + t.v + '**, one of the three lines of a description\n\n' + WORD_KEYS[t.v] };
  }
  if (t.t === 'str') {
    const w = A.words.find(function (x) { return x.file === file && offset >= x.node.s && offset <= x.node.e; });
    if (!w) return null;
    const key = ['human', 'intent', 'agent', 'unclear'].find(function (k) { return w.node[k] && offset >= w.node[k].s && offset <= w.node[k].e; });
    const ad = addressAt(A, file, offset);
    return { s: t.s, e: t.e, md: '**' + (key || 'human') + '**: ' + WORD_KEYS[key || 'human'] + (ad ? '\n\nPart of `' + ad.address + '`.' + (key === 'unclear' ? '' : ' Changing this line rebuilds only that clause.') : '') };
  }
  return null;
}

// ---- signature help
function signatureAt(A, file, offset) {
  const fa = A.files[file]; if (!fa) return null;
  const toks = fa.toks;
  let endIdx = 0;
  while (endIdx < toks.length && toks[endIdx].e <= offset) endIdx++;
  if (endIdx > 0) { const lt = toks[endIdx - 1]; if ((lt.t === 'id' || lt.t === 'kw') && lt.e === offset) endIdx--; }
  const stack = scanFrames(toks, endIdx);
  let fr = null;
  for (let k = stack.length - 1; k > 0; k--) {
    const f = stack[k];
    if (f.type === 'args' || f.type === 'decoargs') { fr = f; break; }
    if (f.cls === 'brace' && f.type !== 'object') break;
  }
  if (!fr) return null;
  const scope = scopeFor(A, ownerFrame(stack), file, offset);
  const cp = calleeParams(A, fr, scope);
  if (!cp || !cp.params.length) return null;
  let active = -1;
  if (fr.cur) active = cp.params.findIndex(function (p) { return p.name === fr.cur; });
  else {
    const word = toks[endIdx] && (toks[endIdx].t === 'id' || toks[endIdx].t === 'kw') && toks[endIdx].e === offset ? toks[endIdx].v : null;
    if (word) active = cp.params.findIndex(function (p) { return p.name === word; });
    if (active < 0) active = fr.used.size ? cp.params.findIndex(function (p) { return !fr.used.has(p.name); }) : Math.min(fr.idx, cp.params.length - 1);
  }
  return { label: signatureLabel(cp.label, cp.params), kind: cp.kind, doc: cp.doc,
    params: cp.params.map(function (p) { return { label: catalogParamLabel(p), doc: (p.required ? '**required**. ' : '') + (p.doc || '') }; }), active: Math.max(active, 0) };
}

// ---- definition, references, rename
function targetAt(A, file, offset) {
  const r = refAt(A, file, offset);
  if (r && r.target) return r.target;
  const d = defAt(A, file, offset);
  if (d) return { file: d.file, s: d.s, e: d.e };
  return null;
}
function definitionAt(A, file, offset) { const r = refAt(A, file, offset); return r && r.target ? r.target : null; }
function occurrencesOf(A, target) {
  const out = [{ file: target.file, s: target.s, e: target.e }];
  for (const r of A.refs) if (r.target && r.target.file === target.file && r.target.s === target.s) out.push({ file: r.file, s: r.s, e: r.e });
  return out;
}
// What a rename changes. A rename covers every use in the files that the editor holds, also inside what the project
// does not use of a library: there the check reads nothing, so for a rename the source is read once more with
// everything of every library taken in (L13). null where the cursor is on nothing that can be renamed. at is the
// name under the cursor, as it stands there.
function renameOccurrences(files, side, file, offset) {
  const A = analyzeFolder(files, side, { reachAll: true });
  const t = targetAt(A, file, offset);
  if (!t) return null;
  const here = refAt(A, file, offset) || defAt(A, file, offset);
  return { target: t, occ: occurrencesOf(A, t), at: here ? { s: here.s, e: here.e } : { s: t.s, e: t.e } };
}

// ---- outline
// a name as its file writes it: with a library in front only where the file wrote one
function asWritten(x) { return !x ? '' : x.written === undefined ? x.name : x.lib && x.written.indexOf('.') < 0 ? x.lib + '.' + x.written : x.written; }
function symbolsOf(A, file) {
  const fa = A.files[file]; if (!fa) return [];
  const out = [];
  const wtxt = function (w) { return w ? (wordsLine(w, 'intent') || wordsLine(w, 'human')).slice(0, 44) : ''; };
  const stmtSym = function (st) {
    if (st.kind === 'use' && st.name) return { name: (st.bind ? 'var ' + st.bind.name + ' = ' : '') + asWritten(st), detail: '', kind: 'use', s: st.s, e: st.e, ss: st.nameTok.s, se: st.nameTok.e, children: stmtSyms(st.block) };
    if (st.kind === 'custom') return { name: (st.bind ? 'var ' + st.bind.name + ' = ' : '') + (st.zone ? 'freedom-zone' : CUSTOM_CLASS), detail: wtxt(st.words), kind: 'custom', s: st.s, e: st.e, ss: st.nameTok.s, se: st.nameTok.e, children: [] };
    if (st.kind === 'on' && st.signals.length) return { name: 'on ' + st.signals.map(function (x) { return x.name; }).join(' + '), detail: st.act && st.act.kind === 'words' ? wtxt(st.act) : '', kind: 'on', s: st.s, e: st.e, ss: st.signals[0].s, se: st.signals[st.signals.length - 1].e, children: [] };
    if (st.kind === 'when') return { name: 'when', detail: wtxt(st.cond), kind: 'when', s: st.s, e: st.e, ss: st.kwTok.s, se: st.kwTok.e, children: [] };
    if (st.kind === 'body') return { name: 'body', detail: '', kind: 'body', s: st.s, e: st.e, ss: st.s, se: st.e, children: [] };
    if (st.kind === 'return') return { name: 'return' + (st.value && st.value.kind === 'ref' ? ' ' + st.value.path[0].name : ''), detail: '', kind: 'return', s: st.s, e: st.e, ss: st.kwTok.s, se: st.kwTok.e, children: st.value && st.value.kind !== 'ref' ? [stmtSym(st.value)].filter(Boolean) : [] };
    return null;
  };
  function stmtSyms(block) { return block ? block.stmts.map(stmtSym).filter(Boolean) : []; }
  const fnSym = function (fn) {
    return { name: fn.name, detail: '(' + printAstParams(fn.params) + ')', kind: 'function', s: fn.s, e: fn.e, ss: fn.nameTok.s, se: fn.nameTok.e,
      children: fn.words ? [] : fn.steps.map(function (st, i) { return st.kind === 'words' ? { name: 'in words', detail: wtxt(st), kind: 'custom', s: st.s, e: st.e, ss: st.s, se: st.s + 1, children: [] } : { name: st.path.map(function (x) { return x.name; }).join('.'), detail: '', kind: 'use', s: st.s, e: st.e, ss: st.path[0].s, se: st.path[st.path.length - 1].e, children: [] }; }) };
  };
  for (const d of fa.ast.decls) {
    if (d && d.kind === 'api') {
      const es = d.entries.filter(function (x) { return x.name; });
      out.push({ name: 'api', detail: es.length === 1 ? '1 entry' : es.length + ' entries', kind: 'api', s: d.s, e: d.e, ss: d.kwTok.s, se: d.kwTok.e,
        children: es.map(function (x) { return { name: x.name, detail: '()', kind: 'entry', s: x.s, e: x.e, ss: x.nameTok.s, se: x.nameTok.e, children: [] }; }) });
      continue;
    }
    if (!d || !d.name) continue;
    const sym = { name: d.name, detail: d.kind, kind: d.kind, s: d.s, e: d.e, ss: d.nameTok.s, se: d.nameTok.e, children: [] };
    if (d.kind === 'website') {
      sym.detail = d.form || 'website';
      if (d.theme) sym.children.push({ name: 'theme', detail: d.theme.entries.length + ' values', kind: 'theme', s: d.theme.s, e: d.theme.e, ss: d.theme.kwTok.s, se: d.theme.kwTok.e, children: [] });
      if (d.layout) sym.children.push({ name: 'layout', detail: '', kind: 'layout', s: d.layout.s, e: d.layout.e, ss: d.layout.kwTok.s, se: d.layout.kwTok.e, children: stmtSyms(d.layout.block) });
      for (const pg of d.pages) if (pg.name) sym.children.push({ name: pg.name, detail: pageRoute(pg), kind: 'page', s: pg.s, e: pg.e, ss: pg.nameTok.s, se: pg.nameTok.e, children: stmtSyms(pg.body) });
      // a freedom-zone written inside the website is kept in website.zones, beside the pages
      for (const z of (d.zones || [])) if (z.name) sym.children.push({ name: z.name, detail: wtxt(z.words) || 'freedom-zone', kind: 'zone', s: z.s, e: z.e, ss: z.nameTok.s, se: z.nameTok.e, children: [] });
    } else if (d.kind === 'webpart') { sym.detail = d.impls.length ? 'implements ' + d.impls.map(asWritten).join(', ') : 'webpart'; sym.children = stmtSyms(d.body); }
    else if (d.kind === 'interface') sym.children = d.signals.filter(function (s) { return s.name; }).map(function (s) { return { name: s.name, detail: '(' + printAstParams(s.params) + ')', kind: 'signal', s: s.s, e: s.e, ss: s.nameTok.s, se: s.nameTok.e, children: [] }; });
    else if (d.kind === 'data') sym.children = d.fields.filter(function (x) { return x.name; }).map(function (x) { return { name: x.name, detail: typeLabel(x.type), kind: 'field', s: x.s, e: x.e, ss: x.nameTok.s, se: x.nameTok.e, children: [] }; });
    else if (d.kind === 'database') sym.children = d.tables.filter(function (t) { return t.name; }).map(function (t) { return { name: t.name, detail: 'table', kind: 'table', s: t.s, e: t.e, ss: t.nameTok.s, se: t.nameTok.e, children: t.columns.filter(function (x) { return x.name; }).map(function (x) { return { name: x.name, detail: typeLabel(x.type), kind: 'field', s: x.s, e: x.e, ss: x.nameTok.s, se: x.nameTok.e, children: [] }; }) }; });
    else if (d.kind === 'service') sym.children = d.settings.filter(function (s) { return s.name; }).map(function (s) { return { name: s.name, detail: 'setting: ' + typeLabel(s.type), kind: 'field', s: s.s, e: s.e, ss: s.nameTok.s, se: s.nameTok.e, children: [] }; }).concat(d.functions.filter(function (f) { return f.name; }).map(fnSym));
    else if (d.kind === 'function') { const f = fnSym(d); sym.detail = f.detail; sym.children = f.children; }
    else if (d.kind === 'zone') sym.detail = wtxt(d.words) || 'freedom-zone';
    else if (d.kind === 'var') sym.detail = d.type ? typeLabel(d.type) : 'content';
    out.push(sym);
  }
  return out;
}
function breadcrumbAt(A, file, offset) {
  const path = [];
  let level = symbolsOf(A, file);
  for (;;) {
    const hit = level.find(function (s) { return offset >= s.s && offset <= s.e; });
    if (!hit) break;
    path.push(hit); level = hit.children;
  }
  return path;
}

// ---- quick fixes and refactorings
function actionsFor(A, file, s, e) {
  const fa = A.files[file]; if (!fa) return [];
  const text = fa.text; const out = [];
  for (const d of fa.diags) {
    if (!d.fix || d.e < s || d.s > e) continue;
    const fx = d.fix;
    if (fx.type === 'replace') out.push({ title: fx.title, kind: 'quickfix', diag: d, preferred: true, edits: [{ file: file, s: fx.s, e: fx.e, text: fx.text }] });
    else if (fx.type === 'insert') out.push({ title: fx.title, kind: 'quickfix', diag: d, preferred: true, edits: [{ file: file, s: fx.at, e: fx.at, text: fx.text }] });
    else if (fx.type === 'edits') out.push({ title: fx.title, kind: 'quickfix', diag: d, preferred: true, edits: fx.edits.map(function (x) { return { file: file, s: x.s, e: x.e, text: x.text }; }) });
    else if (fx.type === 'words') {
      // a one-line description waits for review; the human may also write the three lines by hand
      const written = function (intent) { return (fx.lead || '') + withComments(wordsText(fx.human, intent, fx.agent || [], fx.indent, '    ', fx.raw), fx.comments, fx.indent).text; };
      out.push({ title: 'Write the three lines yourself', kind: 'quickfix', diag: d, edits: [{ file: file, s: fx.s, e: fx.e, text: written('') }] });
      out.push({ title: 'My words are exactly what I mean: use them as the intent', kind: 'quickfix', diag: d, edits: [{ file: file, s: fx.s, e: fx.e, text: written(fx.human) }] });
    } else if (fx.type === 'createPart') {
      out.push({ title: fx.title, kind: 'quickfix', diag: d, preferred: true, edits: [{ file: file, s: text.length, e: text.length,
        text: (text.endsWith('\n') ? '' : '\n') + '\nwebpart ' + fx.name + '() {\n    ' + CUSTOM_CLASS + '("")\n}\n' }] });
    } else if (fx.type === 'createInterface') {
      const made = [{ file: file, s: text.length, e: text.length, text: (text.endsWith('\n') ? '' : '\n') + '\ninterface ' + fx.name + ' "What this contract is for." {\n    signal()\n}\n' }];
      if (fx.use) made.unshift({ file: file, s: fx.use.s, e: fx.use.e, text: fx.use.text });
      out.push({ title: fx.title, kind: 'quickfix', diag: d, preferred: true, edits: made });
    }
  }
  // refactor: turn a description that sits in a page into a webpart of its own
  const u = unitAt(A, file, s);
  if (u && (u.kind === 'page' || u.kind === 'site')) {
    let hit = null;
    const body = u.kind === 'page' ? u.node.body : (u.node.layout ? u.node.layout.block : null);
    walkStmts(body, function (st) { if (st.kind === 'custom' && st.words && s >= st.s && s <= st.e) hit = st; });
    if (hit) {
      let name = 'NewPart', i = 2;
      while (A.decls.has(name)) name = 'NewPart' + (i++);
      const w = hit.words;
      // one line inside the new webpart: it hands that line back, no return needed
      // a description that names a decisions file moves as it is written, so that the line is not lost
      const desc = w.short || w.unclear || w.decisions ? text.slice(w.s, w.e) : wordsText(wordsLine(w, 'human'), wordsLine(w, 'intent'), agentLines(w), '    ', '    ', humanAsWritten(text, w));
      // a freedom-zone stays one: it moves with its braces, as they are written
      const line = hit.zone ? 'freedom-zone ' + text.slice(w.braces.s, w.braces.e) : CUSTOM_CLASS + '(' + desc + ')';
      out.push({ title: 'Make this a webpart of its own (then rename it with F2)', kind: 'refactor', edits: [
        { file: file, s: hit.s, e: hit.e, text: (hit.bind ? 'var ' + hit.bind.name + ' = ' : '') + name + '()' },
        { file: file, s: text.length, e: text.length, text: (text.endsWith('\n') ? '' : '\n') + '\nwebpart ' + name + '() {\n    ' + line + '\n}\n' }
      ] });
    }
  }
  out.forEach(function (a) { if (a.kind === 'quickfix') { const c = cursorAfter(a.edits); if (c) a.cursor = c; } });
  return out;
}
// where the caret lands after a fix: inside the first empty text the fix wrote
function cursorAfter(edits) {
  if (!edits.length) return null;
  const sorted = edits.filter(function (x) { return x.file === edits[0].file; }).sort(function (a, b) { return a.s - b.s; });
  let delta = 0;
  for (const ed of sorted) {
    const i = ed.text.indexOf('""');
    if (i >= 0) return { file: ed.file, offset: ed.s + delta + i + 1 };
    delta += ed.text.length - (ed.e - ed.s);
  }
  return null;
}

// ---- formatting: re-indent by bracket depth
function formatText(text) {
  const L = lex(text);
  const lines = text.replace(/\r/g, '').split('\n');
  const starts = []; let off = 0;
  for (const l of lines) { starts.push(off); off += l.length + 1; }
  const prot = L.toks.filter(function (t) { return t.t === 'str' && t.multi; }).map(function (t) { return [t.s, t.e]; })
    .concat(L.comments.filter(function (c) { return c.block; }).map(function (c) { return [c.s, c.e]; }));
  const lead = new Array(lines.length).fill(0), delta = new Array(lines.length).fill(0), seen = new Array(lines.length).fill(false);
  const open = lines.map(function () { return []; }), lastTok = new Array(lines.length).fill(null);   // the brackets still open on each line, and the last token of each
  let li = 0;
  for (const t of L.toks) {
    while (li + 1 < lines.length && starts[li + 1] <= t.s) li++;
    lastTok[li] = t;
    if (t.t === 'p' && (t.v === '}' || t.v === ')' || t.v === ']')) {
      if (!seen[li]) lead[li]++; delta[li]--;
      const top = open[li][open[li].length - 1];
      if ((top === '(' && t.v === ')') || (top === '{' && t.v === '}') || (top === '[' && t.v === ']')) open[li].pop();
    }
    else { seen[li] = true; if (t.t === 'p' && (t.v === '{' || t.v === '(' || t.v === '[')) { delta[li]++; open[li].push(t.v); } }
  }
  // "({" and "})" count as one level, not two. So does a line that ends with { inside a ( still open on it, as @auth(Owner, { does:
  // its }) gives the level back. A line that starts inside a string or a comment keeps the count it always had.
  const out = []; let depth = 0; let blank = 0;
  const pairOpen = lines.map(function (l, i) {
    if (/\(\{\s*$/.test(l)) return 1;
    const o = open[i], t = lastTok[i];
    const form = /\{\s*$/.test(l) && !!t && t.t === 'p' && t.v === '{' && o.length >= 2 && o[o.length - 2] === '(';
    return form && !prot.some(function (r) { return starts[i] > r[0] && starts[i] < r[1]; }) ? 1 : 0;
  }), pairClose = lines.map(function (l) { return (/^\s*\}\)/.test(l) ? 1 : 0); });
  for (let i = 0; i < lines.length; i++) {
    const inside = prot.some(function (r) { return starts[i] > r[0] && starts[i] < r[1]; });
    if (inside) { out.push(lines[i].replace(/\s+$/, '')); depth = Math.max(0, depth + delta[i] - pairOpen[i] + pairClose[i]); continue; }
    const body = lines[i].trim();
    if (!body) { blank++; if (blank <= 1) out.push(''); depth = Math.max(0, depth + delta[i]); continue; }
    blank = 0;
    out.push('    '.repeat(Math.max(0, depth - lead[i] + pairClose[i])) + body);
    depth = Math.max(0, depth + delta[i] - pairOpen[i] + pairClose[i]);
  }
  while (out.length > 1 && out[out.length - 1] === '' && out[out.length - 2] === '') out.pop();
  let res = out.join('\n');
  if (!res.endsWith('\n')) res += '\n';
  return res;
}

// ---- explain: what the tool itself can say about a place in the source, without any agent
function explainAt(A, file, offset) {
  const fa = A.files[file]; if (!fa) return null;
  const ad = addressAt(A, file, offset);
  if (!ad) {
    // A thing of a library that the project does not use is declared, and it is no part of the project (L18).
    const lib = fa.scope || '';
    const d = lib ? fa.ast.decls.find(function (x) { return x && x.name && x.nameTok && x.kind !== 'library' && x.kind !== 'import' && offset >= x.s && offset <= x.e; }) : null;
    if (d && !A.reached.has(lib + '.' + d.name)) {
      const word = KIND_WORD[d.kind] || d.kind;
      return { address: null, unused: true, title: 'Not used by this project', text: 'The ' + word + ' ' + d.name + ' of the library ' + lib + ' is declared here, and this project does not use it. So it is no part of the project: nothing about it is checked, reviewed or built here. In the folder of the library itself it is explained like every other thing of that library.' };
    }
    return { address: null, title: 'Nothing here', text: 'This spot is outside every declaration.' };
  }
  const u = ad.unit, c = ad.clause, n = u.node;
  const out = { address: ad.address, fingerprint: ad.fingerprint, title: u.label + (c ? ', ' + c.label.toLowerCase() : ''), text: '' };
  // the words of a description, as part of a sentence: without the full stop that an intent line ends with
  const say = function (w) { return w ? (wordsState(w) === 'ok' ? wordsLine(w, 'intent').replace(/\s+$/, '').replace(/\.$/, '') : wordsState(w) === 'unclear' ? 'nothing yet: the agent could not find an intent in "' + wordsLine(w, 'human') + '"' : '"' + wordsLine(w, 'human') + '" (the intent has not been written yet)') : 'nothing yet'; };
  const stmtAt = function (block) { let hit = null; walkStmts(block, function (st) { if (offset >= st.s && offset <= st.e && (!hit || (st.e - st.s) <= (hit.e - hit.s))) hit = st; }); return hit; };
  const useText = function (st) {
    const info = partInfo(A, st.name); if (!info) return 'This line uses ' + st.name + ', which does not exist yet.';
    const of = info.kind === 'user' ? libraryOf(A, fileScope(A, file), info) : '';
    let t = (info.kind === 'lib' ? 'Places the ready-made webpart ' + st.name + ' here. ' + info.doc : of ? 'Places the webpart ' + baseName(st.name) + ' of ' + of + ' here.' : 'Places your webpart ' + st.name + ' here.') + (st.bind ? ' It is named ' + st.bind.name + ' so that other lines can refer to it.' : '');
    st.args.forEach(function (a, i) {
      const prm = a.name ? info.params.find(function (x) { return x.name === a.name; }) : info.params[i]; if (!prm || !a.value) return;
      if (typeKind(A, prm.type.name) === 'interface' && a.value.kind === 'ref') t += ' It is handed ' + printValue(a.value) + ' as ' + prm.name + ': ' + st.name + ' will send ' + prm.type.name + ' signals to it, without knowing what it is.';
    });
    if (st.name === FORM_PART) {
      const f = A.forms.find(function (x) { return x.node === st; });
      if (f) t += ' It shows one input for each field of ' + (f.shape || 'its data shape') + (f.shape ? ' (' + fieldsOf(A, f.shape).map(function (x) { return x.name; }).join(', ') + ')' : '') + ' and nothing else can be sent. ' + (f.callbacks.length > 1 ? 'When it is sent, ' + f.callbacks.join(' and ') + ' each get the filled form and run at the same time.' : f.callbacks.length ? 'When it is sent, ' + f.callbacks[0] + ' gets the filled form.' : '');
    }
    if (st.name === LIB_NAME + '.DataTable') { const r = st.args.find(function (a) { return a.name === 'rows'; }); if (r && r.value) t += ' It shows the rows of the table ' + printValue(r.value) + '.'; }
    return t;
  };
  // one full stop at the end of a sentence, whatever it was made of
  const stop = function (t) { t = String(t).replace(/\s+$/, ''); return /[.!?]$/.test(t) ? t : t + '.'; };
  // a value of a when line that the description measures: the check marked it
  const measures = function (act) { return A.refs.some(function (r) { return r.kind === 'trigger' && r.file === file && r.s >= act.s && r.e <= act.e; }); };
  const callText = function (st) {
    const p = st.path.map(function (x) { return x.name; });
    const home = fileScope(A, file);
    // Lights.Post.send(...)  is  Post.send  of the library Lights
    const lib = p.length > 1 && p[0] !== LIB_NAME && isLibraryName(A, p[0], home) ? p.shift() : null;
    const dkey = lib ? lib + '.' + p[0] : keyOf(home, p[0]), of = lib ? ' of the library ' + lib : '';
    const d = A.decls.get(dkey);
    if (p.length === 2 && d && d.kind === 'service') return 'Calls ' + p[1] + ' of the service ' + p[0] + of + (d.node.provider ? ' (' + d.node.provider + ')' : '') + '. ' + ((serviceFunctions(A, dkey).find(function (x) { return x.name === p[1]; }) || {}).doc || '');
    if (p.length === 2 && d && d.kind === 'table') { const spread = st.args.find(function (a) { return !a.name; }); const named = st.args.filter(function (a) { return a.name; }).map(function (a) { return a.name; }); return 'Adds one row to the table ' + p[0] + of + '.' + (spread ? ' The fields of ' + printValue(spread.value) + ' fill the columns of the same names.' : '') + (named.length ? ' ' + named.join(', ') + (named.length > 1 ? ' are' : ' is') + ' given here.' : ''); }
    if (p.length === 2 && !lib) return 'Sends the signal ' + p[1] + ' to ' + p[0] + '.';
    if (p.length === 1 && d && d.kind === 'function') return 'Calls the function ' + p[0] + of + ', which runs on the server. ' + functionDoc(d.node);
    return 'Calls ' + (lib ? lib + '.' : '') + p.join('.') + '.';
  };
  const k = c ? c.key : '';
  if (u.kind === 'site') {
    if (k === 'theme') out.text = 'The design values of the site. Colors, fonts and radius are exact and come out the same in every build. mood is a description in words.';
    else if (k === 'layout') { const st = n.layout ? stmtAt(n.layout.block) : null; out.text = st && st.kind === 'use' ? useText(st) + ' It is part of the layout, so it appears on every page.' : 'What surrounds every page. The word body marks where the page itself appears.'; }
    else if (k === 'form') out.text = (siteForm(n) === 'website' ? 'The project is a website.' : placeWord(siteForm(n))) + (n.words ? ' Its words say: ' + stop(say(n.words)) : '');
    else out.text = 'Declares the project: ' + aForm(siteForm(n)) + ' named ' + u.name + '. It takes the place of main. Built in: ' + stackLine(A) + '. The lines that start with @ choose the technology; change one and the same site is built with something else.';
  } else if (u.kind === 'page') {
    const st = stmtAt(n.body);
    if (st && st.kind === 'use') out.text = useText(st);
    else if (st && st.kind === 'custom' && st.zone) out.text = 'A freedom-zone, placed right here. ' + placeWord('freedom-zone') + ' ' + (A.existing ? 'What it is: ' : 'What gets built: ') + stop(say(st.words));
    else if (st && st.kind === 'custom') out.text = 'A webpart built from words, placed right here. ' + (A.existing ? 'What it is: ' : 'What gets built: ') + stop(say(st.words));
    else if (st && st.kind === 'when') out.text = 'When this happens: ' + say(st.cond) + ', then: ' + stop(st.act && st.act.kind === 'call' ? callText(st.act) : say(st.act));
    else out.text = 'Declares the page ' + u.name + ' at the address ' + pageRoute(n) + (function () { const a = pageAccess(n); return !a.auth ? '' : a.role ? '. Only the role ' + a.role + ' may open it' : '. Only signed-in visitors may open it'; })() + '. What is written inside appears on the page from top to bottom, in this order.';
  } else if (u.kind === 'webpart') {
    const st = stmtAt(n.body);
    const impl = implementsOf(A, u.name);
    if (st && st.kind === 'on') { const sg = st.signals.map(function (x) { return x.name; }); out.text = 'When the signal' + (sg.length > 1 ? 's ' + sg.join(' and ') + ' arrive together' : ' ' + sg[0] + ' arrives') + ', this happens: ' + stop(st.act && st.act.kind === 'call' ? callText(st.act) : say(st.act)) + ' ' + (sg.length > 1 ? 'The lines for each signal alone are skipped in that case.' : 'Every signal of ' + impl.join(', ') + ' needs a line like this, or the build stops.'); }
    else if (st && st.kind === 'when') out.text = 'A trigger. When this happens: ' + say(st.cond) + ', the webpart does this: ' + stop(st.act && st.act.kind === 'call' ? callText(st.act) : say(st.act)) + (st.act && st.act.kind === 'call' && measures(st.act) ? ' The value in the parentheses is what the description measures.' : '');
    else if (st && st.kind === 'custom') out.text = 'Builds a webpart from words' + (st.bind ? ' and names it ' + st.bind.name : '') + '. ' + (A.existing ? 'What it is: ' : 'What gets built: ') + stop(say(st.words)) + (implicitReturn(n.body) ? ' It is the only line of ' + u.name + ', so it is what ' + u.name + '() hands back. No return is needed.' : '');
    else if (st && st.kind === 'use') out.text = useText(st) + (implicitReturn(n.body) && st === n.body.stmts[0] ? ' It is the only line of ' + u.name + ', so it is what ' + u.name + '() hands back. No return is needed.' : '');
    else if (st && st.kind === 'return') out.text = 'Hands back the webpart this function built. Whoever writes ' + u.name + '() gets exactly this. A webpart with more than one line always ends this way.';
    else out.text = 'Declares the webpart ' + u.name + ': a function that builds one piece of a page and hands it back.' + (n.params.length ? ' It takes ' + n.params.filter(function (p) { return p.name; }).map(function (p) { return p.name + ' (' + typeLabel(p.type) + ')'; }).join(', ') + '.' : '') + (impl.length ? ' It promises to handle every signal of ' + impl.join(', ') + '.' : '');
  } else if (u.kind === 'interface') {
    const sg = k.indexOf('signal:') === 0 ? signalsOf(A, u.name).find(function (x) { return 'signal:' + x.name === k; }) : null;
    if (sg) { const info = A.sig.get(u.name + '.' + sg.name) || { handledBy: [], sentBy: [] }; out.text = 'A signal named ' + sg.name + (sg.params.length ? ' that carries ' + sg.params.map(function (p) { return p.name + ' (' + typeLabel(p.type) + ')'; }).join(', ') : '') + '. ' + (sg.doc ? sg.doc + ' ' : '') + 'Handled by: ' + (info.handledBy.join(', ') || 'nobody yet') + '. Sent by: ' + (info.sentBy.join(', ') || 'nobody yet') + '.'; }
    else out.text = 'A contract named ' + u.name + '. It lists the signals a webpart can receive. It says what can be said, not what happens.';
  } else if (u.kind === 'data') out.text = k.indexOf('field:') === 0 ? 'A field of ' + u.name + ': ' + c.text + '.' : 'The shape of a piece of data named ' + u.name + ': ' + fieldsOf(A, u.name).map(function (f) { return f.name; }).join(', ') + '.';
  else if (u.kind === 'table') { const col = k.indexOf('column:') === 0 ? columnsOf(A, u.name).find(function (x) { return 'column:' + x.name === k; }) : null; const use = A.tableUse.filter(function (t) { return t.table === u.name; }); out.text = col ? 'A column of ' + u.name + ' named ' + col.name + ', holding ' + typeLabel(col.type) + '. ' + (col.doc || '') + (TEXTUAL[col.type.name] && !col.type.list && !A.existing ? ' Every value is scanned for injections before it is written.' : '') + (waitsForPattern(col) && !A.existing ? ' The review writes its pattern above it, as @regex.' : '') : 'A table named ' + u.name + '. ' + (n.doc || '') + ' ' + (use.length ? 'Used by: ' + use.map(function (t) { return t.by + ' (' + t.how + ')'; }).join(', ') + '.' : 'Nothing uses it yet.'); }
  else if (u.kind === 'database') out.text = 'The database ' + u.name + (n.engine ? ', kept in ' + DECORATORS[n.engine].label : '') + '. It holds the tables ' + n.tables.map(function (t) { return t.name; }).join(', ') + '.';
  else if (u.kind === 'service') {
    const fn = n.functions.find(function (f) { return f.name && offset >= f.s && offset <= f.e; });
    const stg = n.settings.find(function (s) { return offset >= s.s && offset <= s.e; });
    if (fn) out.text = u.name + '.' + fn.name + ' does this: ' + say(fn.words) + '.';
    else if (stg) out.text = 'A setting of ' + u.name + ' named ' + stg.name + '.' + (stg.type && stg.type.name === 'secret' ? ' It is a secret: its value never appears in the source and comes from the environment when the site runs.' : '');
    else out.text = 'A service named ' + u.name + '. ' + (n.doc || '') + ' It is one shared connection' + (n.provider ? ' to ' + n.provider : '') + ' for the whole site. Use it from a function with a dot: ' + u.name + '.' + (n.functions[0] && n.functions[0].name ? n.functions[0].name : 'something') + '(...).';
  } else if (u.kind === 'zone') {
    out.text = 'A freedom-zone named ' + u.name + '. ' + placeWord('freedom-zone') + (n.words ? ' ' + (A.existing ? 'What it is: ' : 'What gets built: ') + stop(say(n.words)) : '');
  } else if (u.kind === 'function') {
    const st = n.steps.find(function (x) { return offset >= x.s && offset <= x.e; });
    const callers = A.links.filter(function (l) { return l.to === u.id; }).map(function (l) { return l.from + (l.label ? ' (' + l.label + ')' : ''); });
    if (st) out.text = st.kind === 'call' ? stop(callText(st)) : 'A line described in words: ' + stop(say(st));
    else out.text = 'Declares the function ' + u.name + '. It runs on the server, and its lines run in order, one after the other.' + (callers.length ? ' Called by: ' + callers.join(', ') + '.' : ' Nothing calls it yet.');
  } else if (u.kind === 'api') {
    const users = A.units.filter(function (x) { return x.deps.indexOf(u.id) >= 0; }).map(function (x) { return x.id; });
    out.text = 'Declares the api entry ' + u.name + '. It runs on the server, in the manner of a function: it reads the tables and gives one value back to the browser.' + (users.length ? ' Named by: ' + users.join(', ') + '.' : ' Nothing names it yet.');
  } else if (u.kind === 'var') out.text = 'A named piece of content: ' + u.name + (n.type ? ', of type ' + typeLabel(n.type) : '') + (n.value && n.value.kind === 'list' ? ', ' + n.value.items.length + ' items' : '') + '. Webparts refer to it by name; editing a value here rebuilds only this piece.';
  const w = A.words.find(function (x) { return x.file === file && offset >= x.node.s && offset <= x.node.e; });
  if (w) out.text += ' A description is three lines: human is what was said, intent is the gist of what was understood, agent is what the agents decided. The build follows the three lines together.';
  return out;
}

// ---- the catalog: everything that can be written in the file that is open, in groups
// Each item says what it is called in this file, what is said about it, and what choosing it writes. What it
// writes is what the tool reads: a ready-made webpart with its library in front, a webpart of a library that
// this file imports with the name of that library, and a webpart of the file's own library without any name.
const PART_GROUPS = ['Layout', 'Navigation', 'Content', 'Forms and data', 'Media'];
const DECO_GROUPS = [['frontend', 'Technology: the browser side'], ['backend', 'Technology: the server side'], ['style', 'Technology: style'], ['engine', 'Technology: the database'], ['provider', 'Technology: outside providers'],
  ['column', 'Rules of a column'], ['website', 'Decorators: site qualities'], ['zone', 'Decorators: freedom-zones'], ['page', 'Decorators: pages'], ['effort', 'Decorators: who builds it'], ['any', 'Decorators: anywhere']];
// The groups of the catalog that a decorator stands in. Its role, when it has one of those that the groups are made of;
// a rule (decision 37) in the group of the rules of a column; any other decorator by the place where it stands.
function decoratorGroups(d) {
  if (d.role && ['frontend', 'backend', 'style', 'engine', 'provider', 'effort'].indexOf(d.role) >= 0) return [d.role];
  return [d.target];
}
function catalogGroups(A, file, query) {
  const q = String(query || '').trim().toLowerCase();
  const sc = fileScope(A, file);
  const out = [];
  const group = function (title, items) {
    const keep = (items || []).filter(function (it) { return !q || (it.name + ' ' + (it.sig || '') + ' ' + (it.doc || '')).toLowerCase().indexOf(q) >= 0; });
    if (keep.length) out.push({ title: title, items: keep });
  };
  // the webparts that this file can name: its own first, then those of each library that it imports
  const mine = [], ofLib = nameMap();
  eachDecl(A, sc, function (d, shown, key) {
    if (d.kind !== 'webpart') return;
    const info = partInfo(A, key), ds = fileScope(A, d.file), dot = shown.lastIndexOf('.');
    const item = { cls: 'mine', name: shown, pre: dot < 0 ? '' : shown.slice(0, dot + 1), base: baseName(shown), sig: '(' + info.params.map(catalogParamLabel).join(', ') + ')',
      doc: info.doc || capFirst(ownedWords(A, sc, d, 'webpart')) + '.', snip: partSnippet(A, info, shown !== key) };
    if (ds === sc) mine.push(item); else (ofLib[ds] = ofLib[ds] || []).push(item);
  });
  group(sc ? 'Webparts of this library' : 'Your webparts', mine);
  Object.keys(ofLib).forEach(function (n) { group('Webparts of the library ' + n, ofLib[n]); });
  group('Built from words', [{ cls: 'words', name: CUSTOM_CLASS, sig: '("...")', doc: CUSTOM_DOC, snip: CUSTOM_SNIP }]);
  const parts = nameMap();
  Object.keys(PARTS).forEach(function (n) {
    const info = partInfo(A, LIB_NAME + '.' + n);
    (parts[info.group] = parts[info.group] || []).push({ cls: 'part', name: info.name, pre: LIB_NAME + '.', base: n, sig: '(' + info.params.map(function (x) { return x.name + (x.required ? '' : '?'); }).join(', ') + ')' + (info.children ? ' { … }' : ''), doc: info.doc, snip: partSnippet(A, info, false) });
  });
  PART_GROUPS.forEach(function (g) { group('Ready-made webparts: ' + g, parts[g]); });
  group('The lines of a description', ['human', 'intent', 'agent', 'unclear'].map(function (k) { return { cls: 'key', name: k, doc: WORD_KEYS[k], snip: k + ': "$1"' }; }));
  const decos = nameMap();
  Object.keys(DECORATORS).forEach(function (n) {
    const d = DECORATORS[n];
    decoratorGroups(d).forEach(function (k) { (decos[k] = decos[k] || []).push({ cls: 'deco', name: '@' + n, sig: d.label, doc: d.doc, snip: '@' + n + decoratorValue(d, '$1') }); });
  });
  DECO_GROUPS.forEach(function (x) { group(x[1], decos[x[0]]); });
  group('Types', Object.keys(SCALARS).concat(Object.keys(SPECIAL_TYPES)).map(function (n) { return { cls: 'type', name: n, doc: SCALARS[n] || SPECIAL_TYPES[n], snip: n }; }));
  group('Ready-made data shapes', Object.keys(DATA_LIB).map(function (n) {
    return { cls: 'type', name: LIB_NAME + '.' + n, pre: LIB_NAME + '.', base: n, doc: DATA_LIB[n].map(function (f) { return f.name + ': ' + typeLabel(f.type); }).join(', '), snip: LIB_NAME + '.' + n };
  }));
  group('Theme keys', Object.keys(THEME_KEYS).map(function (n) { return { cls: 'key', name: n, sig: THEME_KEYS[n].type === 'words' ? 'a description' : THEME_KEYS[n].type, doc: THEME_KEYS[n].doc, snip: n + ': ' }; }));
  return out;
}
// ---- the files, as the explorer shows them
// The Kavana files of a project stand in src. A library stands in a folder of its own, named as the import line
// names it. With the analysis the tree also says which library a folder is, and marks a folder of a library
// that no import line names: the project does not read such a folder.
// The decisions files are not files of the project, so they are not in keys: they are given as side, each by its path,
// and every folder lists the ones that belong to it in decisions. A decisions file stands in the folder of the Kavana
// file that names it, and says which description does (at). One that no description names stands in the folder
// that its own path says, and has no place (at is empty).
function fileTree(keys, A, side) {
  const folders = [{ folder: 'src', lib: '', out: false, files: [], decisions: [] }];
  const byId = nameMap({ 's:': folders[0] });
  (keys || []).forEach(function (key) {
    const i = key.lastIndexOf('/'), dir = i < 0 ? '' : key.slice(0, i);
    const fa = A && A.files ? A.files[key] : null;
    const lib = dir && fa && fa.scope ? fa.scope : '';
    const out = !!(dir && A && A.files && !fa);
    const own = !dir || (!!A && !lib && !out);
    const id = (own ? 's:' : 'l:') + dir;
    if (!byId[id]) folders.push(byId[id] = { folder: own ? 'src/' + dir : dir, lib: lib, out: out, files: [], decisions: [] });
    byId[id].files.push({ key: key, name: key.slice(i + 1) });
  });
  const sides = Object.keys(side || {}).filter(function (k) { return typeof side[k] === 'string'; }).sort();
  if (sides.length) {
    const named = decisionsNamed(A); const where = nameMap();
    folders.forEach(function (d) { d.files.forEach(function (x) { where[x.key] = d; }); });
    sides.forEach(function (k) {
      const i = k.lastIndexOf('/'), dir = i < 0 ? '' : k.slice(0, i);
      const n = named[k];
      const home = (n && where[n.file]) || folders.find(function (d) { return d.folder === dir || d.folder === 'src/' + dir; }) || folders[0];
      home.decisions.push({ key: k, name: k.slice(i + 1), at: n ? n.at : '' });
    });
  }
  return folders;
}
// The decisions files that the descriptions of an analysis name: for each path, the address of the description and
// the Kavana file that it stands in. A file that no description names is not in it.
function decisionsNamed(A) {
  const named = nameMap();
  if (A && A.words) A.words.forEach(function (w) {
    if (!w.node || !w.node.filePath || named[w.node.filePath]) return;
    const ad = addressAt(A, w.file, w.node.s);
    named[w.node.filePath] = { at: ad ? ad.address : '', file: w.file };
  });
  return named;
}
// The name of a new file, from what was typed. A folder may stand in front: that is how a file joins a library.
function newFileKey(typed, files) {
  let n = String(typed || '').trim().replace(/\\/g, '/');
  if (!n) return { empty: true };
  if (n.indexOf('src/') === 0) n = n.slice(4);
  if (!/\.kav$/.test(n)) n += '.kav';
  if (!/^(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.kav$/.test(n)) return { error: 'Use letters, digits, - and _ for the name, and / in front of it for a folder.' };
  if (Object.prototype.hasOwnProperty.call(files || {}, n)) return { error: n + ' already exists.' };
  return { key: n };
}

// ---------------------------------------------------------------- 7b. WHAT CHANGED (the Changes panel of the IDE)
// The IDE shows what an answer of an agent, or a rename, changed in the source, as one sees it before a commit:
// what was written, and what is written now. These functions work it out without a browser, and the panel draws it.

// The texts after a list of edits. Every edit names its place in the text as it was, so the edits of one text are
// applied from its end. texts itself is not changed, and a text that was not there starts empty.
function applyEditsTo(texts, edits) {
  const out = Object.assign({}, texts); const byFile = {};
  (edits || []).forEach(function (ed, i) { (byFile[ed.file] = byFile[ed.file] || []).push({ ed: ed, i: i }); });
  Object.keys(byFile).forEach(function (f) {
    let t = typeof out[f] === 'string' ? out[f] : '';
    byFile[f].sort(function (a, b) { return (b.ed.s - a.ed.s) || (b.i - a.i); }).forEach(function (x) { t = t.slice(0, x.ed.s) + x.ed.text + t.slice(x.ed.e); });
    out[f] = t;
  });
  return out;
}
// The edits that the tool works out, told apart by where they go. An edit with side is an edit of a decisions file:
// it goes into the decisions files, which are never files of the project and are never read as Kavana. The other
// edits are for the editor. side is not changed: the decisions files as they are after the edits are given back,
// with the edits that are left and how many edits were written into the decisions files.
function routeEdits(side, edits) {
  const all = Array.isArray(edits) ? edits : [];
  const mine = all.filter(function (ed) { return !!ed && !!ed.side; });
  return { side: applyEditsTo(side || {}, mine), kavana: all.filter(function (ed) { return !!ed && !ed.side; }), written: mine.length };
}
// A project that an earlier page saved may hold a decisions file among its files, where it is read as Kavana. Every
// .md file among the files moves to the decisions files; where those already hold the name, they stay as they are.
// The texts that are given are not changed. moved lists the names that were found among the files.
function keepDecisionsApart(files, side) {
  const kept = {}, apart = Object.assign({}, side || {}), moved = [];
  Object.keys(files || {}).forEach(function (k) {
    if (!/\.md$/i.test(k)) { kept[k] = files[k]; return; }
    if (!Object.prototype.hasOwnProperty.call(apart, k)) apart[k] = files[k];
    moved.push(k);
  });
  return { files: kept, side: apart, moved: moved };
}
// The lines of a text. The end of a line is not part of it, and the last line is the same line with or without its end.
function linesOf(text) {
  const t = typeof text === 'string' ? text : '';
  if (!t) return [];
  const L = t.split(/\r?\n/);
  if (L[L.length - 1] === '') L.pop();
  return L;
}
// The shortest list of lines to take out of a and to put in, to get b: [op, line] with op ' ', '-' or '+'.
// null when the two differ in more than max lines: nobody reads such a list line by line.
function lineScript(a, b, max) {
  const N = a.length, M = b.length; const MAX = Math.min(N + M, max);
  const off = MAX + 1; const V = new Int32Array(2 * MAX + 3); const trace = [];
  let found = -1;
  for (let d = 0; d <= MAX && found < 0; d++) {
    trace.push(V.slice(off - d - 1, off + d + 2));           // the row as it was before this round, from -d-1 to d+1
    for (let k = -d; k <= d; k += 2) {
      let x = (k === -d || (k !== d && V[off + k - 1] < V[off + k + 1])) ? V[off + k + 1] : V[off + k - 1] + 1;
      let y = x - k;
      while (x < N && y < M && a[x] === b[y]) { x++; y++; }
      V[off + k] = x;
      if (x >= N && y >= M) { found = d; break; }
    }
  }
  if (found < 0) return null;
  const out = []; let x = N, y = M;
  for (let d = found; d > 0; d--) {
    const row = trace[d]; const at = function (k) { return row[d + 1 + k]; };
    const k = x - y;
    const pk = (k === -d || (k !== d && at(k - 1) < at(k + 1))) ? k + 1 : k - 1;
    const px = at(pk), py = px - pk;
    while (x > px && y > py) { out.push([' ', a[x - 1]]); x--; y--; }
    if (x === px) { out.push(['+', b[y - 1]]); y--; } else { out.push(['-', a[x - 1]]); x--; }
  }
  while (x > 0 && y > 0) { out.push([' ', a[x - 1]]); x--; y--; }
  return out.reverse();
}
// The lines that differ between two texts, in pieces: each piece holds the lines that were taken out ('-') and put
// in ('+'), with `context` lines around them that did not change (3 when it is not given). Every line carries its
// number before (was) and its number now (now); 0 where it has none. go is the line of the text as it is now that a
// click on the line goes to: for a line that was taken out, the line that stands in its place.
// The lines that no piece shows are counted, so that a panel can say how many it leaves out: each piece says how
// many unchanged lines lie hidden before it (skipped: since the piece before it, or since the start of the text),
// and the result says how many lie hidden after the last piece (tail). Two equal texts have no pieces, and nothing
// is counted. What the pieces show and what they hide add up to all the lines of the text, before and now.
function diffLines(before, after, context) {
  const a = linesOf(before), b = linesOf(after);
  const ctx = context === undefined || context === null ? 3 : Math.max(0, context);
  // what the two texts share at their start and at their end needs no comparing
  let head = 0; while (head < a.length && head < b.length && a[head] === b[head]) head++;
  let foot = 0; while (foot < a.length - head && foot < b.length - head && a[a.length - 1 - foot] === b[b.length - 1 - foot]) foot++;
  const am = a.slice(head, a.length - foot), bm = b.slice(head, b.length - foot);
  let mid = lineScript(am, bm, 2000);
  if (!mid) mid = am.map(function (x) { return ['-', x]; }).concat(bm.map(function (x) { return ['+', x]; }));
  // within one run of changed lines, the lines that went come before the lines that came
  const script = []; let run = [];
  const flush = function () { run.filter(function (o) { return o[0] === '-'; }).concat(run.filter(function (o) { return o[0] === '+'; })).forEach(function (o) { script.push(o); }); run = []; };
  mid.forEach(function (o) { if (o[0] === ' ') { flush(); script.push(o); } else run.push(o); });
  flush();
  const all = []; let was = 0, now = 0, added = 0, removed = 0;
  const put = function (op, text) {
    if (op !== '+') was++; if (op !== '-') now++;
    if (op === '+') added++; else if (op === '-') removed++;
    all.push({ op: op, text: text, was: op === '+' ? 0 : was, now: op === '-' ? 0 : now, go: op === '-' ? now + 1 : now });
  };
  for (let i = 0; i < head; i++) put(' ', a[i]);
  script.forEach(function (o) { put(o[0], o[1]); });
  for (let i = a.length - foot; i < a.length; i++) put(' ', a[i]);
  all.forEach(function (l) { l.go = Math.max(1, Math.min(l.go, now)); });
  const at = []; all.forEach(function (l, i) { if (l.op !== ' ') at.push(i); });
  const hunks = []; let shownTo = 0;
  for (let k = 0; k < at.length; k++) {
    const first = at[k]; let last = at[k];
    while (k + 1 < at.length && at[k + 1] - last - 1 <= 2 * ctx) { k++; last = at[k]; }
    const lo = Math.max(0, first - ctx), hi = Math.min(all.length, last + ctx + 1);
    hunks.push({ skipped: lo - shownTo, lines: all.slice(lo, hi) });
    shownTo = hi;
  }
  return { added: added, removed: removed, hunks: hunks, tail: hunks.length ? all.length - shownTo : 0 };
}
// Every file whose text differs between two states of a project. before and after: { files, side }, where files are
// the Kavana files and side the decisions files, each by its path. A is the analysis of the state after.
// A file of a library and a decisions file are on the list like any file, and each says what it is, in note.
// For a decisions file, at is the description that names it: a click in the panel goes there.
function changesBetween(before, after, A) {
  const bf = (before && before.files) || {}, af = (after && after.files) || {}, bs = (before && before.side) || {}, as = (after && after.side) || {};
  const has = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k) && typeof o[k] === 'string'; };
  const out = [];
  const one = function (file, kind, was, now, folder, note, at) {
    const created = was === null, deleted = now === null;
    const d = diffLines(was || '', now || '');
    if (!d.hunks.length && !created && !deleted) return;
    out.push({ file: file, name: file.slice(file.lastIndexOf('/') + 1), folder: folder, kind: kind, note: note, at: at || '', created: created, deleted: deleted, added: d.added, removed: d.removed, hunks: d.hunks, tail: d.tail });
  };
  // the Kavana files, in the order of the analysis, each with the folder that the explorer shows for it
  const keys = Object.keys(af).filter(function (k) { return has(af, k); });
  Object.keys(bf).forEach(function (k) { if (has(bf, k) && keys.indexOf(k) < 0) keys.push(k); });
  const order = A && A.order ? A.order : [];
  const rank = function (k) { const i = order.indexOf(k); return i < 0 ? order.length : i; };
  keys.sort(function (x, y) { return (rank(x) - rank(y)) || (x < y ? -1 : x > y ? 1 : 0); });
  const where = {};
  fileTree(keys, A).forEach(function (d) { d.files.forEach(function (x) { where[x.key] = d; }); });
  keys.forEach(function (k) {
    const d = where[k] || { folder: 'src', lib: '' };
    one(k, 'kavana', has(bf, k) ? bf[k] : null, has(af, k) ? af[k] : null, d.folder, d.lib ? 'a file of the library ' + d.lib : '');
  });
  // the decisions files: each stands next to the Kavana file that names it
  const named = decisionsNamed(A);
  const sides = Object.keys(as).filter(function (k) { return has(as, k); });
  Object.keys(bs).forEach(function (k) { if (has(bs, k) && sides.indexOf(k) < 0) sides.push(k); });
  sides.sort();
  sides.forEach(function (k) {
    const n = named[k]; const next = n && where[n.file];
    const dir = k.lastIndexOf('/') < 0 ? '' : k.slice(0, k.lastIndexOf('/'));
    one(k, 'decisions', has(bs, k) ? bs[k] : null, has(as, k) ? as[k] : null, next ? next.folder : (dir || 'src'), n && n.at ? 'the decisions file of ' + n.at : 'a decisions file', n ? n.at : '');
  });
  return out;
}
// The start of line n of a text (the first line is 1); past the end it is the last line. The panel keeps what an
// answer changed as it was then, and the text may have moved since: when want is given and line n does not hold
// those words, the nearest line that holds them is taken.
function lineStartNear(text, n, want) {
  const t = typeof text === 'string' ? text : '';
  const starts = [0];
  for (let i = 0; i < t.length; i++) if (t.charCodeAt(i) === 10 && i + 1 < t.length) starts.push(i + 1);
  let k = Math.min(Math.max(1, Math.round(+n) || 1), starts.length) - 1;
  if (typeof want === 'string') {
    const at = function (j) { const e = t.indexOf('\n', starts[j]); return t.slice(starts[j], e < 0 ? t.length : e).replace(/\r$/, ''); };
    if (at(k) !== want) {
      for (let dist = 1; dist < starts.length; dist++) {
        if (k + dist < starts.length && at(k + dist) === want) { k += dist; break; }
        if (k - dist >= 0 && at(k - dist) === want) { k -= dist; break; }
      }
    }
  }
  return starts[k];
}
// The Changes panel, as HTML. rec: { label, when, list }, where list is what changesBetween gave; null before
// anything changed. A line that was taken out is marked c-del (red), a line that was put in c-add (green), and a
// line around them c-ctx. Each line says in which file it is and to which line a click goes; a line of a decisions
// file says which description names the file, because that is where a click on it goes. Where unchanged lines are
// left out (before a piece, between two pieces, after the last piece), a quiet line c-fold says how many. It is not
// a link to a line.
function changesHtml(rec, fileIcon) {
  if (!rec) return '<div class="pempty">Nothing to show yet. When the answer of an agent is written into the source, this panel shows what was written before and what is written now. So does a rename that touches more than one file.</div>';
  const n = function (k, one, many) { return k + ' ' + (k === 1 ? one : many); };
  const list = rec.list || [];
  let added = 0, removed = 0;
  list.forEach(function (c) { added += c.added; removed += c.removed; });
  let h = '<div class="ch-head"><b>' + esc(rec.label) + '</b>' + (rec.when ? '<span>' + esc(rec.when) + '</span>' : '') +
    (list.length ? '<span>' + n(list.length, 'file', 'files') + ' · ' + n(added, 'line added', 'lines added') + ' · ' + n(removed, 'line removed', 'lines removed') + '</span>' : '') + '</div>';
  if (!list.length) return h + '<div class="pempty">It changed nothing in the source.</div>';
  list.forEach(function (c) {
    const at = c.kind === 'decisions' ? ' data-at="' + esc(c.at) + '"' : '';
    const first = c.hunks.length ? (c.hunks[0].lines.find(function (l) { return l.op !== ' '; }) || c.hunks[0].lines[0]) : null;
    const note = [c.note, c.created ? 'a new file' : '', c.deleted ? 'the file was removed' : ''].filter(Boolean).join(' · ');
    h += '<div class="cfile" data-file="' + esc(c.file) + '"' + at + ' data-go="' + (first ? first.go : 1) + '" tabindex="0">' + (fileIcon || '') + '<span class="cname">' + esc(c.name) + '</span><span class="count">' + esc(c.folder) + '</span>' +
      (note ? '<span class="cnote">' + esc(note) + '</span>' : '') + '<span class="cstat"><i class="c-plus">+' + c.added + '</i><i class="c-minus">-' + c.removed + '</i></span></div>';
    // where lines are left out, one quiet line says how many: it is text, and it is not a link to a line. A record that
    // an earlier page saved has no counts, and its panel has no such lines.
    const fold = function (k) { return k > 0 ? '<div class="crow c-fold">' + n(k, 'unchanged line', 'unchanged lines') + '</div>' : ''; };
    c.hunks.forEach(function (hk, i) {
      h += '<div class="chunk">' + fold(hk.skipped) + hk.lines.map(function (l) {
        const cls = l.op === '+' ? 'c-add' : l.op === '-' ? 'c-del' : 'c-ctx';
        const say = l.op === '+' ? ' aria-label="put in"' : l.op === '-' ? ' aria-label="taken out"' : '';
        return '<div class="crow ' + cls + '" data-file="' + esc(c.file) + '" data-go="' + l.go + '"' + at + ' tabindex="0"><span class="cn">' + (l.was || '') + '</span><span class="cn">' + (l.now || '') + '</span><span class="cs"' + say + '>' + (l.op === ' ' ? '' : l.op) + '</span><span class="ct">' + esc(l.text) + '</span></div>';
      }).join('') + (i === c.hunks.length - 1 ? fold(c.tail) : '') + '</div>';
    });
  });
  // the lines come first: the panel is low, and they are what one came to see
  return h + '<div class="ch-note">What was written before is red, and what is written now is green. A click on a line goes to it in the editor. What you type yourself is not shown here.</div>';
}
// What the answer of a reviewer corrected, one text for each thing, as the Output panel says it (res.fixed of
// applyReviewAnswer). The words are the words of the command line (kavana review apply), so the two tell it alike.
function fixedLines(fixed) {
  return (Array.isArray(fixed) ? fixed : []).map(function (f) {
    const what = f.kind === 'intent' ? 'its intent line was written anew' : f.was && f.was.length ? f.was.length + ' decision(s) corrected or deleted' : 'its agent lines were given anew';
    return f.at + ': ' + what + (f.file ? ', and its decisions are now in the file ' + f.file : '');
  });
}
// The Descriptions part of the Review tab, as HTML: the descriptions that are not clear, the ones that have no words, and the ones that
// wait for their intent line, one card each; and after them the columns that have no pattern yet. '' when there is none of all these.
function descriptionCardsHtml(A) {
  const pend = pendingDescriptions(A);
  const unclear = A.words.filter(function (w) { return w.state === 'unclear'; });
  const empty = A.words.filter(function (w) { return (w.state === 'pending' || w.state === 'missing') && !wordsLine(w.node, 'human').trim(); });
  const cols = waitingColumns(A);
  if (!pend.length && !unclear.length && !empty.length && !cols.length) return '';
  const lineOf = function (file, s) { return A.files[file].text.slice(0, s).split('\n').length; };
  let h = '<div class="rv-sec"><h3>Descriptions</h3>';
  unclear.forEach(function (w) {
    h += '<div class="rv-card rv-c-bad"><div class="rv-chead"><span class="tag tag-blocker">not clear</span><button class="rv-at" data-file="' + esc(w.file) + '" data-s="' + w.node.s + '">' + esc(w.file + ', line ' + lineOf(w.file, w.node.s)) + '</button></div>' +
      '<p class="rv-human" dir="auto">' + esc(wordsLine(w.node, 'human')) + '</p><p dir="auto"><b>Agent:</b> ' + esc(wordsLine(w.node, 'unclear')) + '</p><p class="rv-do">' +
      'Rewrite the human line so that it says what should appear and what it should do, then delete the unclear line.</p></div>';
  });
  empty.forEach(function (w) {
    h += '<div class="rv-card rv-c-wait"><div class="rv-chead"><span class="tag tag-wait">empty</span><button class="rv-at" data-file="' + esc(w.file) + '" data-s="' + (w.node.human ? w.node.human.s + 1 : w.node.s) + '">' + esc(w.file + ', line ' + lineOf(w.file, w.node.s)) + '</button></div><p class="rv-do">This ' + esc(w.what) + ' has no words yet. Say what you want, in your own words.</p></div>';
  });
  pend.forEach(function (d) {
    h += '<div class="rv-card rv-c-wait"><div class="rv-chead"><span class="tag tag-wait">waits for review</span><button class="rv-at" data-file="' + esc(d.file) + '" data-s="' + d.node.s + '">' + esc(d.file + ', line ' + d.line) + '</button><span class="rv-id">' + d.id + '</span></div>' +
      '<p class="rv-human" dir="auto">' + esc(d.human) + '</p>' +
      '<div class="rv-acts"><button class="aux-btn" data-words="as-is" data-file="' + esc(d.file) + '" data-s="' + d.node.s + '" title="Your words become the intent line, unchanged">My words are exactly what I mean</button><button class="aux-btn" data-words="write" data-file="' + esc(d.file) + '" data-s="' + d.node.s + '">Write the three lines myself</button></div></div>';
  });
  cols.forEach(function (c) {
    h += '<div class="rv-card rv-c-wait"><div class="rv-chead"><span class="tag tag-wait">waits for a pattern</span><button class="rv-at" data-file="' + esc(c.file) + '" data-s="' + c.col.nameTok.s + '">' + esc(c.file + ', line ' + c.line) + '</button><span class="rv-id">' + c.id + '</span></div>' +
      (c.says ? '<p class="rv-human" dir="auto">' + esc(c.says) + '</p>' : '') + '<p class="rv-do">The column ' + esc(c.col.name) + ' has no pattern yet. The agent writes one in stage 2, as @regex above the column. You can also write it yourself.</p></div>';
  });
  return h + '</div>';
}
// The step of the guide that shows the Changes panel without an agent. One agent line of the banana is made to
// contradict the lines above it, and a ready answer of the reviewer corrects it: the agent line always yields.
const GUIDE_FIX = { file: 'banana.kav', at: 'webpart:Banana/on:pressDown', good: 'It squashes to half its height for a moment.', bad: 'It jumps to twice its height.' };
// the edit that makes the line contradict; null when the sample is not as it was
function guideContradiction(files) {
  const t = files ? files[GUIDE_FIX.file] : null; if (typeof t !== 'string') return null;
  const m = new RegExp('agent:[ \\t]*"' + GUIDE_FIX.good.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"').exec(t);
  if (!m || t.indexOf(GUIDE_FIX.good, m.index + m[0].length) >= 0) return null;
  const s = m.index + m[0].length - 1 - GUIDE_FIX.good.length;
  return { edits: [{ file: GUIDE_FIX.file, s: s, e: s + GUIDE_FIX.good.length, text: GUIDE_FIX.bad }], at: GUIDE_FIX.at, good: GUIDE_FIX.good, bad: GUIDE_FIX.bad };
}
// the answer of a reviewer for the source as it is after that edit; null when the line does not contradict
function guideAnswer(A, review) {
  const d = reviewedDescriptions(A, review, true).find(function (x) { return x.address === GUIDE_FIX.at; });
  if (!d || d.agents.length !== 1 || d.agents[0] !== GUIDE_FIX.bad) return null;
  return { source: projectFingerprint(A), about: 'changes', verdict: 'ready',
    summary: 'One agent line of the banana said that it jumps, where the two lines above it say that it ducks. An agent line always yields to the lines above it, so it was corrected.',
    descriptions: [{ id: d.id, agent: [GUIDE_FIX.good] }], findings: [], units: {} };
}

// ---------------------------------------------------------------- 8. PREVIEW
function esc(s) { return String(s === undefined || s === null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function hexToRgb(h) {
  if (!h || h[0] !== '#') return null;
  let x = h.slice(1);
  if (x.length === 3 || x.length === 4) x = x.split('').map(function (c) { return c + c; }).join('');
  if (x.length < 6) return null;
  return { r: parseInt(x.slice(0, 2), 16), g: parseInt(x.slice(2, 4), 16), b: parseInt(x.slice(4, 6), 16) };
}
function luminance(h) { const c = hexToRgb(h); if (!c) return 1; return (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b) / 255; }
function mixHex(a, b, t) {
  const x = hexToRgb(a), y = hexToRgb(b); if (!x || !y) return a;
  const m = function (p, q) { return ('0' + Math.round(p + (q - p) * t).toString(16)).slice(-2); };
  return '#' + m(x.r, y.r) + m(x.g, y.g) + m(x.b, y.b);
}
function themeVars(A) {
  const t = { primary: '#3B5BDB', accent: null, background: '#FFFFFF', surface: null, text: null, muted: null, radius: 8, font: null, headingFont: null };
  if (A.website && A.website.node.theme) for (const en of A.website.node.theme.entries) {
    if (!en.value || !(en.key in t)) continue;
    if (en.value.kind === 'color' && !en.value.bad) t[en.key] = en.value.value;
    else if (en.value.kind === 'num') t[en.key] = en.value.value;
    else if (en.value.kind === 'str') t[en.key] = en.value.value;
  }
  const dark = luminance(t.background) < 0.45;
  if (!t.text) t.text = dark ? '#F4F4F8' : '#1F2328';
  if (!t.surface) t.surface = mixHex(t.background, dark ? '#FFFFFF' : '#000000', dark ? 0.08 : 0.04);
  if (!t.muted) t.muted = mixHex(t.text, t.background, 0.45);
  if (!t.accent) t.accent = t.primary;
  t.onPrimary = luminance(t.primary) > 0.6 ? '#16161D' : '#FFFFFF';
  t.onAccent = luminance(t.accent) > 0.6 ? '#16161D' : '#FFFFFF';
  t.line = mixHex(t.background, t.text, 0.16);
  return t;
}
function renderPreview(A, pageName) {
  const pages = [];
  A.pages.forEach(function (p, n) { pages.push({ name: n, route: pageRoute(p.node) }); });
  if (!A.website) return { pages: pages, page: null, html: '', empty: 'No website or app yet. Declare one:  website MySite { page Home at "/" { } }' };
  const pg = (pageName && A.pages.get(pageName)) || (pages.length ? A.pages.get(pages[0].name) : null);
  const t = themeVars(A);
  const at = function (f, n) { return ' data-f="' + esc(f) + '" data-s="' + n.s + '" data-e="' + n.e + '"'; };
  function ev(v, env) {
    if (!v) return undefined;
    switch (v.kind) {
      case 'str': return v.value;
      case 'num': case 'bool': case 'color': return v.value;
      case 'words': return { __words: v };
      case 'list': return v.items.map(function (x) { return ev(x, env); });
      case 'obj': { const o = {}; v.entries.forEach(function (e) { o[e.key] = ev(e.value, env); }); return o; }
      case 'ref': {
        const n = v.path[0].name;
        if (env && n in env) return env[n];
        if (A.pages.has(n)) return { __name: n };
        const d = A.decls.get(n);
        if (d && d.kind === 'var') return ev(d.node.value, null);
        return { __name: v.path.map(function (x) { return x.name; }).join('.') };
      }
    }
    return undefined;
  }
  function argsOf(st, info, env) {
    const a = {}; let pos = 0;
    for (const ar of st.args) {
      const prm = ar.name ? info.params.find(function (p) { return p.name === ar.name; }) : info.params[pos++];
      if (prm) a[prm.name] = ev(ar.value, env);
    }
    return a;
  }
  const txt = function (x) { return x && typeof x === 'object' ? (x.__name || (x.__words ? (wordsLine(x.__words, 'intent') || wordsLine(x.__words, 'human')) : '')) : (x === undefined || x === null ? '' : String(x)); };
  const arr = function (x) { return Array.isArray(x) ? x : []; };
  const img = function (x, cls) { const s = txt(x); const w = x && typeof x === 'object' && x.__words; return '<div class="pv-img ' + (cls || '') + '"><span>' + (s ? (w || !isPathLike(s) ? 'picture: ' + esc(s) : esc(s)) : 'picture') + '</span></div>'; };
  const h = function (x) { return x ? '<h3 class="pv-h">' + esc(txt(x)) + '</h3>' : ''; };
  const grid = function (cols, inner) { return '<div class="pv-grid" style="--c:' + Math.max(1, Math.min(6, Number(cols) || 3)) + '">' + inner + '</div>'; };
  const go = function (a) { return a.target ? '<em class="pv-go">to ' + esc(txt(a.target)) + '</em>' : a.onClick ? '<em class="pv-go">runs ' + esc(txt(a.onClick)) + '</em>' : ''; };
  const three = function (w) {
    if (!w) return '<p class="pv-w pv-w-pending">no description yet</p>';
    const st = wordsState(w);
    return (st === 'unclear' ? '<p class="pv-w pv-w-unclear" dir="auto"><b>not clear</b>' + esc(wordsLine(w, 'unclear')) + '</p>' : st === 'pending' ? '<p class="pv-w pv-w-pending" dir="auto"><b>waiting for review</b>' + esc(wordsLine(w, 'human')) + '</p>' : '<p class="pv-w" dir="auto">' + esc(wordsLine(w, 'intent')) + '</p>') +
      agentLines(w).map(function (a) { return '<p class="pv-w2" dir="auto"><b>agent</b>' + esc(a) + '</p>'; }).join('') + (wordsLine(w, 'human') && st === 'ok' ? '<p class="pv-w2" dir="auto"><b>human</b>' + esc(wordsLine(w, 'human')) + '</p>' : '');
  };
  const LIB = {
    Navbar: function (a) { return '<div class="pv-nav"><b>' + esc(txt(a.brand) || 'Brand') + '</b><span>' + arr(a.links).map(function (l) { return '<i>' + esc(txt(l)) + '</i>'; }).join('') + '</span></div>'; },
    Footer: function (a) { return '<div class="pv-foot"><span>' + esc(txt(a.text)) + '</span><span>' + arr(a.links).map(function (l) { return '<i>' + esc(txt(l)) + '</i>'; }).join('') + '</span></div>'; },
    Hero: function (a) { return '<div class="pv-hero pv-al-' + esc(txt(a.align) || 'center') + '"><div><h1>' + esc(txt(a.title)) + '</h1>' + (a.subtitle ? '<p>' + esc(txt(a.subtitle)) + '</p>' : '') + (a.cta ? '<span class="pv-btn">' + esc(txt(a.cta)) + '</span>' + go(a) : '') + '</div>' + (a.image ? img(a.image, 'pv-hero-img') : '') + '</div>'; },
    Heading: function (a) { const l = Math.max(1, Math.min(4, Number(a.level) || 2)); return '<div class="pv-heading pv-l' + l + '">' + esc(txt(a.text)) + '</div>'; },
    TextBlock: function (a) { return '<p class="pv-text">' + esc(txt(a.text)) + '</p>'; },
    Image: function (a) { return '<figure class="pv-fig">' + img(a.src) + (a.caption ? '<figcaption>' + esc(txt(a.caption)) + '</figcaption>' : '') + '</figure>'; },
    Button: function (a) { return '<div class="pv-pad"><span class="pv-btn pv-btn-' + esc(txt(a.style) || 'primary') + '">' + esc(txt(a.label)) + '</span>' + go(a) + '</div>'; },
    Spacer: function (a) { return '<div class="pv-spacer" style="height:' + Math.max(8, Math.min(80, (Number(a.size) || 48) / 2)) + 'px"></div>'; },
    Features: function (a) { return '<div class="pv-pad">' + h(a.title) + grid(a.columns, arr(a.items).map(function (x) { return '<div class="pv-card"><div class="pv-ico">' + esc(txt(x.icon) || '●') + '</div><b>' + esc(txt(x.title)) + '</b><small>' + esc(txt(x.text)) + '</small></div>'; }).join('')) + '</div>'; },
    Cards: function (a) {
      let items = arr(a.items); const cols = Number(a.columns) || 3;
      if (a.limit) items = items.slice(0, Number(a.limit)); if (a.rows) items = items.slice(0, Number(a.rows) * cols);
      return '<div class="pv-pad">' + grid(cols, items.map(function (x) { return '<div class="pv-card pv-card-img">' + img(x.image) + '<b>' + esc(txt(x.title)) + '</b><small>' + esc(txt(x.text)) + '</small></div>'; }).join('')) + '<div class="pv-note">' + items.length + ' of ' + arr(a.items).length + ' items' + (a.rows ? ', ' + a.rows + ' rows' : '') + ' × ' + cols + ' columns</div></div>';
    },
    Gallery: function (a) { let items = arr(a.images); const cols = Number(a.columns) || 3; if (a.rows) items = items.slice(0, Number(a.rows) * cols); return '<div class="pv-pad">' + grid(cols, items.map(function (x) { return img(x); }).join('')) + '</div>'; },
    Testimonials: function (a) { return '<div class="pv-pad">' + h(a.title) + grid(txt(a.layout) === 'grid' ? 3 : 2, arr(a.items).map(function (x) { return '<div class="pv-card pv-quote"><span>“' + esc(txt(x.quote)) + '”</span><small>' + esc(txt(x.author)) + (x.role ? ', ' + esc(txt(x.role)) : '') + '</small></div>'; }).join('')) + '<div class="pv-note">layout: ' + esc(txt(a.layout) || 'carousel') + '</div></div>'; },
    Stats: function (a) { return '<div class="pv-pad pv-stats">' + arr(a.items).map(function (x) { return '<div><b>' + esc(txt(x.value)) + '</b><small>' + esc(txt(x.label)) + '</small></div>'; }).join('') + '</div>'; },
    Team: function (a) { return '<div class="pv-pad">' + h(a.title) + grid(a.columns || 4, arr(a.members).map(function (x) { return '<div class="pv-person"><div class="pv-avatar">' + esc((txt(x.name) || '?').split(' ').map(function (w) { return w[0]; }).join('').slice(0, 2)) + '</div><b>' + esc(txt(x.name)) + '</b><small>' + esc(txt(x.role)) + '</small></div>'; }).join('')) + '</div>'; },
    Pricing: function (a) { return '<div class="pv-pad">' + h(a.title) + grid(Math.min(arr(a.plans).length || 3, 4), arr(a.plans).map(function (x) { return '<div class="pv-card' + (x.highlighted ? ' pv-hot' : '') + '"><b>' + esc(txt(x.name)) + '</b><div class="pv-price">' + esc(txt(x.price)) + '</div>' + arr(x.features).map(function (f) { return '<small>' + esc(txt(f)) + '</small>'; }).join('') + '</div>'; }).join('')) + '</div>'; },
    FAQ: function (a) { return '<div class="pv-pad">' + h(a.title) + arr(a.items).map(function (x) { return '<div class="pv-faq"><b>' + esc(txt(x.question)) + '</b><small>' + esc(txt(x.answer)) + '</small></div>'; }).join('') + '</div>'; },
    CallToAction: function (a) { return '<div class="pv-cta"><b>' + esc(txt(a.title)) + '</b>' + (a.text ? '<small>' + esc(txt(a.text)) + '</small>' : '') + '<span class="pv-btn pv-btn-inv">' + esc(txt(a.button)) + '</span>' + go(a) + '</div>'; },
    Form: function (a) {
      const shape = txt(a.collects); const fs = shape ? fieldsOf(A, shape) : [];
      return '<div class="pv-pad pv-form">' + h(a.title) + (fs.length ? fs.map(function (f) { return '<label>' + esc(f.name) + ' <i>' + esc(typeLabel(f.type)) + '</i><span class="pv-input' + (f.name === 'message' ? ' pv-area' : '') + '"></span></label>'; }).join('') : '<div class="pv-note">collects: ' + esc(shape || 'nothing yet') + '</div>') +
        '<span class="pv-btn">' + esc(txt(a.submitLabel) || 'Send') + '</span><div class="pv-calls">' + (arr(a.callbacks).length ? 'on send, at the same time: ' + arr(a.callbacks).map(function (c) { return '<b>' + esc(txt(c)) + '</b>'; }).join(' ') : 'no callbacks') + '</div></div>';
    },
    DataTable: function (a) {
      const tb = txt(a.rows); const all = columnsOf(A, tb); const cols = arr(a.columns).length ? arr(a.columns).map(txt) : all.map(function (c) { return c.name; });
      return '<div class="pv-pad">' + h(a.title) + '<div class="pv-table" style="--c:' + Math.max(1, cols.length) + '">' + cols.map(function (c) { return '<b>' + esc(c) + '</b>'; }).join('') + [0, 1, 2].map(function () { return cols.map(function () { return '<span></span>'; }).join(''); }).join('') + '</div><div class="pv-note">rows of the table ' + esc(tb || '?') + (a.newestFirst ? ', newest ' + esc(txt(a.newestFirst)) + ' first' : '') + '</div></div>';
    },
    Map: function (a) { return '<div class="pv-pad"><div class="pv-map"><span>map: ' + esc(txt(a.address)) + '</span></div></div>'; },
    Video: function (a) { return '<div class="pv-pad"><div class="pv-map pv-video"><span>video</span></div>' + (a.caption ? '<small>' + esc(txt(a.caption)) + '</small>' : '') + '</div>'; }
  };
  function wiringChips(st, info) {
    let out = '';
    st.args.forEach(function (ar, i) {
      const prm = ar.name ? info.params.find(function (p) { return p.name === ar.name; }) : info.params[i];
      if (prm && typeKind(A, prm.type.name) === 'interface' && ar.value && ar.value.kind === 'ref') out += '<span class="pv-wire">' + esc(prm.name) + ' → ' + esc(printValue(ar.value)) + ' <i>' + esc(prm.type.name) + '</i></span>';
    });
    return out;
  }
  function renderCustom(st, file) {
    return '<div class="pv pv-custom"' + at(file, st) + '><div class="pv-tag pv-tag-c">' + (st.bind ? esc(st.bind.name) + ' = ' : '') + (st.zone ? 'freedom-zone <em>built in its own language and tools</em>' : CUSTOM_CLASS + ' <em>built from words</em>') + '</div>' + three(st.words) + '</div>';
  }
  function renderUse(st, file, env, depth, pageHtml) {
    const info = partInfo(A, st.name);
    const bind = st.bind ? '<span class="pv-bind">' + esc(st.bind.name) + ' =</span>' : '';
    if (!info) return '<div class="pv pv-unknown"' + at(file, st) + '>' + bind + 'Unknown webpart ' + esc(st.name) + '</div>';
    const a = argsOf(st, info, env);
    if (info.kind === 'lib') {
      let inner;
      if (info.base === 'Section') inner = '<div class="pv-section"' + (a.background ? ' style="background:' + esc(txt(a.background)) + '"' : '') + '>' + h(a.title) + (a.subtitle ? '<small>' + esc(txt(a.subtitle)) + '</small>' : '') + renderBlock(st.block, file, env, depth + 1, pageHtml) + '</div>';
      else if (info.base === 'Columns') inner = '<div class="pv-cols" style="--c:' + Math.max(1, Math.min(4, Number(a.count) || 2)) + '">' + renderBlock(st.block, file, env, depth + 1, pageHtml) + '</div>';
      else inner = LIB[info.base] ? LIB[info.base](a) : '';
      return '<div class="pv pv-lib"' + at(file, st) + ' title="' + esc(st.name) + ', ready-made webpart">' + bind + inner + '</div>';
    }
    const node = info.node; const impl = implementsOf(A, st.name);
    let inner = '<div class="pv-note">nested too deeply to draw</div>';
    if (depth <= 5 && node.body) {
      // what the webpart function hands back is what appears
      const target = returnedOf(node.body);
      inner = !target ? '<div class="pv-note">hands back nothing yet</div>' : target.kind === 'custom' ? renderCustom(target, info.file) : renderUse(target, info.file, a, depth + 1, null);
    }
    const beh = [];
    walkStmts(node.body, function (x) {
      if (x.kind === 'on') beh.push('<li><code>on ' + esc(x.signals.map(function (s) { return s.name; }).join(' + ')) + '</code><span dir="auto">' + esc(x.act && x.act.kind === 'words' ? (wordsLine(x.act, 'intent') || wordsLine(x.act, 'human')) : printAct(x.act)) + '</span></li>');
      else if (x.kind === 'when') beh.push('<li><code>when</code><span dir="auto">' + esc(x.cond ? (wordsLine(x.cond, 'intent') || wordsLine(x.cond, 'human')) : '') + ' <b>⇒</b> ' + esc(x.act && x.act.kind === 'call' ? x.act.path.map(function (p) { return p.name; }).join('.') : '…') + '</span></li>');
    });
    return '<div class="pv pv-user"' + at(file, st) + '><div class="pv-tag">' + bind + 'webpart ' + esc(st.name) + (impl.length ? ' <em>implements ' + esc(impl.join(', ')) + '</em>' : '') + wiringChips(st, info) + '</div>' + inner + (beh.length ? '<ul class="pv-beh">' + beh.join('') + '</ul>' : '') + '</div>';
  }
  function renderBlock(block, file, env, depth, pageHtml) {
    if (!block) return '';
    let out = '';
    for (const st of block.stmts) {
      if (st.kind === 'body') out += '<div class="pv-body">' + (pageHtml === null ? '<div class="pv-bodyph">the current page appears here</div>' : pageHtml) + '</div>';
      else if (st.kind === 'custom') out += renderCustom(st, file);
      else if (st.kind === 'use' && st.name) out += renderUse(st, file, env, depth, pageHtml);
    }
    return out;
  }
  const w = A.website.node, wf = A.website.file;
  const pageHtml = pg ? (renderBlock(pg.node.body, pg.file, null, 0, null) || '<div class="pv-bodyph">This page is empty. Put the cursor inside it and press Ctrl+Space.</div>') : '<div class="pv-bodyph">No pages yet.</div>';
  const html = w.layout && w.layout.block ? renderBlock(w.layout.block, wf, null, 0, pageHtml) : pageHtml;
  const style = '--pv-primary:' + t.primary + ';--pv-accent:' + t.accent + ';--pv-bg:' + t.background + ';--pv-surface:' + t.surface + ';--pv-text:' + t.text + ';--pv-muted:' + t.muted + ';--pv-line:' + t.line + ';--pv-on-primary:' + t.onPrimary + ';--pv-on-accent:' + t.onAccent + ';--pv-radius:' + (Number(t.radius) || 0) + 'px';
  // auth: the page needs sign-in, its own or the website's (pageAccess). role: the one role that may open it, when one is named.
  const pa = pg ? pageAccess(pg.node) : { auth: false, role: '' };
  return { pages: pages, page: pg ? pg.node.name : null, route: pg ? pageRoute(pg.node) : null, auth: !!pa.auth, role: pa.role || null, style: style, html: html, empty: null };
}

// ---- the map: a flow from top to bottom. Pages, then webparts, then functions, then services and tables.
// Each layer wraps to the width it is given, so the picture fits a narrow side panel.
// An arrow never runs behind a box: when a box has other rows under it (or over it), the arrow first
// steps into the gap between two columns and travels there.
function layoutMap(map, width) {
  width = Math.max(240, width || 416);
  const W = 122, H = 40, GX = 12, GY = 12, PADX = 12, TITLE = 28, LAYER_GAP = 34;
  const layerOf = function (k) { return k === 'page' ? 0 : k === 'webpart' ? 1 : k === 'function' ? 2 : 3; };
  const TITLES = ['Pages', 'Webparts', 'Functions', 'Services and tables'];
  const per = Math.max(1, Math.floor((width - PADX * 2 + GX) / (W + GX)));
  const layers = [[], [], [], []];
  map.nodes.forEach(function (n) { layers[layerOf(n.kind)].push(n); });
  const pos = {}; const titles = []; const top = [0, 0, 0, 0], bottom = [0, 0, 0, 0], lastRow = [0, 0, 0, 0];
  let y = 6, widest = 0;
  layers.forEach(function (list, li) {
    if (!list.length) return;
    titles.push({ x: PADX, y: y + 12, text: TITLES[li] });
    y += TITLE;
    top[li] = y;
    list.forEach(function (n, i) {
      const row = Math.floor(i / per), col = i % per;
      pos[n.id] = { x: PADX + col * (W + GX), y: y + row * (H + GY), w: W, h: H, layer: li, row: row, col: col };
    });
    widest = Math.max(widest, Math.min(list.length, per));
    lastRow[li] = Math.ceil(list.length / per) - 1;
    y += (lastRow[li] + 1) * (H + GY) - GY;
    bottom[li] = y;
    y += LAYER_GAP;
  });
  const height = map.nodes.length ? y - LAYER_GAP + 12 : 40;
  const usedWidth = PADX * 2 + widest * (W + GX) - GX;
  const live = map.edges.filter(function (e) { return pos[e.from] && pos[e.to]; });
  const sideOf = function (a, b) { return (b.layer > a.layer || (b.layer === a.layer && b.row > a.row)) ? 'down' : (b.layer < a.layer || b.row < a.row) ? 'up' : 'same'; };
  // spread the arrows that leave or reach the same side of a box
  const slots = {};
  const slot = function (id, side) { const k = id + '|' + side; slots[k] = slots[k] || { n: 0, i: 0 }; return slots[k]; };
  live.forEach(function (e) {
    const a = pos[e.from], b = pos[e.to], s = sideOf(a, b);
    if (s === 'down') { slot(e.from, 'bottom').n++; slot(e.to, 'top').n++; }
    else if (s === 'up') { slot(e.from, 'top').n++; slot(e.to, 'bottom').n++; }
    else { slot(e.from, 'top').n++; slot(e.to, 'top').n++; }
  });
  const at = function (id, side) { const p = pos[id], s = slot(id, side); s.i++; return p.x + p.w * s.i / (s.n + 1); };
  // arrows that share a gap sit next to each other, not on top of each other
  const lanes = {};
  const lane = function (key) { lanes[key] = (lanes[key] || 0) + 1; const k = lanes[key] - 1; return (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 3; };
  const fullWidth = Math.max(usedWidth, 200);
  // the gap between two columns next to a box, on the side that faces x
  const channel = function (p, towardX) {
    const k = towardX >= p.x + p.w / 2 ? p.col + 1 : p.col;
    const cx = PADX - GX / 2 + k * (W + GX);
    return Math.max(3, Math.min(fullWidth - 3, cx + lane('c' + k)));
  };
  const between = function (la, lb) { for (let i = la + 1; i < lb; i++) if (layers[i].length) return true; return false; };
  const r = function (v) { return Math.round(v * 10) / 10; };
  const edges = live.map(function (e) {
    const a = pos[e.from], b = pos[e.to], s = sideOf(a, b);
    let d, lx, ly;
    if (s === 'same') {
      // side by side in one row: an arc over the top
      const x0 = at(e.from, 'top'), x1 = at(e.to, 'top'), y0 = a.y, lift = a.row > 0 ? GY - 3 : 16 + Math.min(10, Math.abs(x1 - x0) / 30);
      d = 'M' + r(x0) + ' ' + y0 + ' C' + r(x0) + ' ' + r(y0 - lift) + ' ' + r(x1) + ' ' + r(y0 - lift) + ' ' + r(x1) + ' ' + (y0 - 5);
      lx = (x0 + x1) / 2; ly = y0 - lift * 0.75;
    } else {
      const down = s === 'down', dir = down ? 1 : -1;
      const x0 = at(e.from, down ? 'bottom' : 'top'), x1 = at(e.to, down ? 'top' : 'bottom');
      const y0 = down ? a.y + a.h : a.y, y1 = down ? b.y - 5 : b.y + b.h + 5;
      // nothing in the way: the next row of the same layer, or the last row of one layer straight to the first row of the next
      const clear = a.layer === b.layer ? Math.abs(a.row - b.row) === 1
        : down ? (a.row === lastRow[a.layer] && b.row === 0 && !between(a.layer, b.layer)) : (a.row === 0 && b.row === lastRow[b.layer] && !between(b.layer, a.layer));
      if (clear) {
        const my = (y0 + y1) / 2;
        d = 'M' + r(x0) + ' ' + y0 + ' C' + r(x0) + ' ' + r(my) + ' ' + r(x1) + ' ' + r(my) + ' ' + r(x1) + ' ' + y1;
        lx = x0 + (x1 - x0) * 0.16; ly = y0 + (y1 - y0) * 0.3;
      } else {
        // step out of the box, travel in the gap between two columns, step into the target
        const cx = channel(a, x1);
        const ya = y0 + dir * (GY / 2 + lane('h' + Math.round(y0 + dir * GY / 2)));
        const edge = down ? b.y : b.y + b.h;
        const yb = edge - dir * (GY / 2 + lane('h' + Math.round(edge - dir * GY / 2)));
        d = 'M' + r(x0) + ' ' + y0 + ' L' + r(x0) + ' ' + r(ya) + ' L' + r(cx) + ' ' + r(ya) + ' L' + r(cx) + ' ' + r(yb) + ' L' + r(x1) + ' ' + r(yb) + ' L' + r(x1) + ' ' + y1;
        lx = cx; ly = ya + (yb - ya) * 0.3;
      }
    }
    return { d: d, kind: e.kind, label: e.label || '', lx: r(lx), ly: r(ly), from: e.from, to: e.to };
  });
  // two arrows with the same word in the same spot: say it once
  const said = {};
  edges.forEach(function (e) { if (!e.label) return; const k = e.label + '|' + Math.round(e.lx / 16) + '|' + Math.round(e.ly / 16); if (said[k]) e.label = ''; else said[k] = 1; });
  return { width: fullWidth, height: height, nodes: map.nodes.map(function (n) { return Object.assign({}, n, pos[n.id]); }), edges: edges, titles: titles, perRow: per };
}

// ---- loose ends that the structure alone already shows: things a reader should ask about
// What stands above the list of entry points in the map of the IDE (ט37). The list is computed from the source, so
// it is complete only for a source that passes stage 1: with errors in the source, the caution comes first.
function entryLead(A) {
  const caution = entryCaution(A);
  return { caution: caution, text: caution ? 'Below is what the check could read from the source as it stands now.'
    : 'Everything that can come into this system from outside is on this list. It is computed from the source, so nothing is missing: if it is not here, it cannot enter.' };
}
// the list of entry points with the source, as a request for a security review
function securityRequest(A) {
  const caution = entryCaution(A);
  const L = ['Review the security of this system before it is built.', 'It is written in Kavana: structure as code, descriptions in words. The list below is computed from the source' + (caution ? '.' : ' and is complete: nothing else can enter the system.'),
    'For each entry point say what could go wrong, how likely it is, and what the source should say to prevent it. Do not review generated code; there is none yet.', ''];
  if (caution) L.push(caution, '');
  L.push('ENTRY POINTS', entryPointsText(A), '', 'SOURCE');
  A.order.forEach(function (f) { L.push('', '===== ' + f + ' =====', A.files[f].text.replace(/\s+$/, '')); });
  return L.join('\n');
}
function mapNotes(A) {
  const out = [];
  const into = function (id) { return A.links.filter(function (l) { return l.to === id; }).length; };
  A.decls.forEach(function (d, n) {
    if (!A.reached.has(n)) return;   // of a library, the map speaks only of what the project uses (L10)
    if (d.kind === 'function' && !into('function:' + n)) out.push({ at: 'function:' + n, text: 'The function ' + n + ' is never called. Nothing on any page leads to it.' });
    if (d.kind === 'service' && !into('service:' + n)) out.push({ at: 'service:' + n, text: 'The service ' + n + ' is never used by a function.' });
    if (d.kind === 'table') {
      const w = A.tableUse.filter(function (t) { return t.table === n && t.how === 'writes'; }).length, r = A.tableUse.filter(function (t) { return t.table === n && t.how === 'reads'; }).length;
      if (w && !r) out.push({ at: 'table:' + n, text: 'Rows are added to ' + n + ', but no page shows them. Who looks at this data?' });
      else if (r && !w) out.push({ at: 'table:' + n, text: n + ' is shown on a page, but nothing ever adds a row to it.' });
      else if (!r && !w) out.push({ at: 'table:' + n, text: 'The table ' + n + ' is neither written nor shown.' });
    }
  });
  A.forms.forEach(function (f) { if (!f.callbacks.length) out.push({ at: f.owner, text: 'A form' + (f.shape ? ' that collects ' + f.shape : '') + ' has no callbacks: what people send goes nowhere.' }); });
  return out;
}
