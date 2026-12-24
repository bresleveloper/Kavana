/* =====================================================================
   The Hebrew page: screen texts in Hebrew, Hebrew sources, right to left.  // hebrew
   Only `build.mjs <out> he` takes this file. It stands outside the wrapper of
   ui1 and ui2, and after hebrew.js.
   ===================================================================== */

// ---------------------------------------------------------------- screen texts (ide-he-labels.js)
const heHas = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };
const heWord = function (w) { return heHas(HE_MODELS, w.toLowerCase()) ? HE_MODELS[w.toLowerCase()] : w; };

// the Hebrew of one text that is not a line of several parts, or null when there is none
function heOneText(s) {
  if (heHas(HE_LABELS, s)) return HE_LABELS[s];
  let m = /^(\d+) (.+)$/.exec(s);
  if (m) { const c = HE_COUNTS.find(function (x) { return x[0].test(m[2]); }); if (c) return m[1] === '1' ? c[1] : m[1] + ' ' + c[2]; }
  // a title with its key: "Hide panel (Ctrl+J)"
  m = /^(.+?) \((F\d+|(?:Ctrl|Shift|Alt)\+[^)]*)\)$/.exec(s);
  if (m && heOneText(m[1]) !== null) return heOneText(m[1]) + ' (' + m[2] + ')';
  for (const p of HE_PATTERNS) {
    m = p[0].exec(s);
    if (!m) continue;
    if (p[1] === 'GROUP') { const g = heOneText(m[1]); return 'מוכן: ' + (g === null ? m[1] : g); }
    if (p[1] === 'MODEL') return heWord(m[1]) + ', ' + heWord(m[2]);
    if (p[1] === 'EFFORT') return 'מאמץ ' + m[1] + ': ' + heWord(m[2]) + ', ' + heWord(m[3]);
    if (p[1] === 'STAGE') { const r = heText(m[2]); return r === null ? null : 'שלב ' + m[1] + ': ' + r; }
    if (p[1] === 'LNCOL') {
      const lead = m[1].trim(), at = 'שורה ' + m[2] + ', עמודה ' + m[3];
      return lead ? lead + ' [' + at + ']' : at;
    }
    return s.replace(p[0], p[1]);
  }
  // a label that ends with a colon, and names or values after it
  for (const pre of HE_PREFIXES) {
    if (s.length > pre.length + 1 && s.indexOf(pre + ' ') === 0) {
      const rest = s.slice(pre.length + 1);
      if (/\. /.test(rest)) continue;   // never half a sentence
      const inner = heOneText(rest);
      return HE_LABELS[pre] + ' ' + (inner !== null ? inner : rest);
    }
  }
  return null;
}
// the Hebrew of one screen text, or null when there is none. Several counts or labels on one line are turned one by one.
function heText(s) {
  // "written by: a · read by: b": each part on its own, and a part with no Hebrew stays
  if (s.indexOf(' · ') >= 0 && !/\. /.test(s)) {
    const turned = s.split(' · ').map(function (p) { const h = heOneText(p); return h === null ? p : h; }).join(' · ');
    if (turned !== s) return turned;
  }
  const one = heOneText(s);
  if (one !== null) return one;
  const dot = /[^.]\.$/.test(s), body = dot ? s.slice(0, -1) : s;
  const lower = function (p) { return p.charAt(0).toLowerCase() + p.slice(1); };
  const any = function (p) { const a = heOneText(p); return a !== null ? a : heOneText(lower(p)); };
  const parts = body.split(', ');
  if (parts.length > 1) {
    const out = parts.map(any);
    if (out.every(function (x) { return x !== null; })) return out.join(', ') + (dot ? '.' : '');
  }
  if (dot) { const x = any(body); if (x !== null) return x + '.'; }
  return null;
}

// Code and content are never turned: the editor, texts for agents, the drawn site, source lines and the words of people.
const HE_SKIP = '.le-hl, pre, textarea, code, .md-code, .le-lab, .le-sig-l, .brief, .wo, #auxPreview, .ct, .rv-human';
// panels that write the names of the project: those are turned to Hebrew too
const HE_NAMED = '#outlineBody, #breadcrumbs, #auxMap, #auxReview, #panelProblems, #panelChanges, #explorerBody';
const heSkip = function (el) { return !el || !!el.closest(HE_SKIP); };
function heTextNode(node) {
  const v = node.nodeValue, t = v.trim();
  if (!t) return;
  const el = node.parentElement;
  let h = heText(t);
  if (el && el.closest(HE_NAMED)) { const n = heNames(h === null ? t : h); if (n !== t) h = n; }
  // an address of a page keeps its slash in front among Hebrew words
  if (t.indexOf('/') >= 0) { const n = (h === null ? t : h).replace(/(^|[\s(])(\/[A-Za-z0-9_\-\/{}:.]+)/g, '$1\u2066$2\u2069'); if (n !== t) h = n; }
  if (h !== null) { if (h !== t) node.nodeValue = v.replace(t, function () { return h; }); return; }
  // a sentence that stays English takes its direction from its own letters, so that its points stay in place
  if (el && t.length > 16 && / /.test(t) && /^[^A-Za-z\u05d0-\u05ea]*[A-Za-z]/.test(t)) el.classList.add('he-en');
}
function heAttributes(el) {
  if (el.parentElement && el.parentElement.closest(HE_SKIP)) return;
  for (const a of ['title', 'aria-label', 'placeholder']) {
    const v = el.getAttribute(a); if (!v) continue;
    const h = heText(v.trim());
    if (h !== null && h !== v) el.setAttribute(a, h);
  }
}
function heTurn(root) {
  if (root.nodeType === 3) { if (!heSkip(root.parentElement)) heTextNode(root); return; }
  if (root.nodeType !== 1) return;
  heAttributes(root);
  root.querySelectorAll('[title], [aria-label], [placeholder]').forEach(heAttributes);
  const walk = document.createTreeWalker(root, 4);   // the text nodes
  const nodes = []; for (let n = walk.nextNode(); n; n = walk.nextNode()) nodes.push(n);
  nodes.forEach(function (n) { if (!heSkip(n.parentElement)) heTextNode(n); });
}

// ---------------------------------------------------------------- Hebrew Kavana: ui1 and ui2 read and write Hebrew
// hebrew.js turns a Hebrew file into English (the projection) and maps offsets between the two. analyzeFolder gives a
// view: the analysis of the projection, with the texts and offsets of the Hebrew files. Its English is view.__en.
const HE_CTX = { names: {} };   // the English of the Hebrew names of the project that is open
let heBack = {};                 // the English names of that project -> their Hebrew words, for the panels
let heWords = {};                // the same, with the words of the language that the files use (שם, הזמנה), for the names in the preview
let heLast = null;               // the last projection of a project that has Hebrew files
function heProject(sample) { HE_CTX.names = Object.assign({}, sample && sample.names); heBack = {}; heWords = {}; heLast = null; }
const heIsView = function (x) { return !!x && typeof x === 'object' && heHas(x, '__en'); };
const heEn = function (x) { return heIsView(x) ? x.__en : x; };
const heIsHebrew = function (V, f) { return heIsView(V) && !!V.__P[f] && !!V.__P[f].hebrew; };
// an offset of a Hebrew file, from English to Hebrew and back. Side 's' takes the start of a word, 'e' its end.
const heOffP = function (P, f, off, side) { return P[f] && P[f].hebrew ? toHe(P[f].map, off, side || 's') : off; };
const heEnP = function (P, f, off, side) { return P[f] && P[f].hebrew ? toEn(P[f].map, off, side || 's') : off; };
const heOff = function (V, f, off, side) { return heIsView(V) ? heOffP(V.__P, f, off, side) : off; };
const heEnOff = function (V, f, off, side) { return heIsView(V) ? heEnP(V.__P, f, off, side) : off; };
const heTexts = function (P, files) { const out = {}; Object.keys(files).forEach(function (f) { out[f] = P[f] ? P[f].text : files[f]; }); return out; };
const heSpans = function (list, map) { return (list || []).map(function (t) { return Object.assign({}, t, { s: toHe(map, t.s, 's'), e: toHe(map, t.e, 'e') }); }); };
const heSpanOut = function (V, x, file) { const f = x.file || file; return Object.assign({}, x, { s: heOff(V, f, x.s, 's'), e: heOff(V, f, x.e, 'e') }); };
const heSpanIn = function (V, x) { return Object.assign({}, x, { s: heEnOff(V, x.file, x.s, 's'), e: heEnOff(V, x.file, x.e, 'e') }); };
function heView(A, P, files) {
  const V = Object.create(A);
  V.__en = A; V.__P = P; V.files = {};
  Object.keys(A.files).forEach(function (f) {
    const a = A.files[f], p = P[f];
    V.files[f] = !p || !p.hebrew ? a : Object.assign({}, a, {
      text: files[f],
      diags: a.diags.map(function (d) { return Object.assign({}, d, { s: d.hs !== undefined ? d.hs : toHe(p.map, d.s, 's'), e: d.he !== undefined ? d.he : toHe(p.map, d.e, 'e'), fix: d.hfix || d.fix }); }),
      toks: heSpans(a.toks, p.map), comments: heSpans(a.comments, p.map)
    });
  });
  return V;
}
// the names that the project gave: every translated word whose English is not a word of the language
// all: those whose English is a word of the language too
function heBackNames(P, files, all) {
  const back = {}, language = new Set();
  Object.keys(HE).forEach(function (t) { if (t !== 'extra') Object.keys(HE[t] || {}).forEach(function (k) { language.add(k); }); });
  Object.keys(P).forEach(function (f) {
    if (!P[f].hebrew) return;
    P[f].map.forEach(function (x) {
      const e = P[f].text.slice(x.es, x.ee), h = files[f].slice(x.hs, x.he);
      if (/^[A-Za-z_]\w*$/.test(e) && /^[\u05d0-\u05ea]/.test(h) && (all || !language.has(e))) back[e] = h;
    });
  });
  return back;
}
function heNames(t) {
  if (!heLast) return t;
  t = t.replace(/\bWebpartsCommon\b(?!\.kav)/g, HE.parts[LIB_NAME]);   // the name of the library, also inside a sentence
  if (/\.(kav|md|json|html)\b/.test(t) || /\. /.test(t) || t.length > 120) return t;   // file names and sentences stay
  return heDisplay(t, heLast).replace(/[A-Za-z_]\w*/g, function (w) {
    if (heHas(heBack, w)) return heBack[w];
    return w === LIB_NAME ? HE.parts[w] : /^[A-Z]/.test(w) && (heHas(HE.parts, w) || heHas(HE.shapes, w)) ? HE.parts[w] || HE.shapes[w] : w;
  });
}
// the Hebrew of a piece of code that the tool names: a label, a snippet, a name. `kind` says where it stands.
function heCode(text, kind, names) {
  const n = names || HE_CTX.names;
  if (!text) return text;
  if (kind === 'decorator') return text.charAt(0) === '@' ? heFragment(text, n) : heFragment('@' + text, n).slice(1);
  if (kind === 'part' && text.indexOf(LIB_NAME) < 0) {   // a ready-made webpart written without its library
    const lib = heFragment(LIB_NAME + '.', n), out = heFragment(LIB_NAME + '.' + text, n);
    return out.indexOf(lib) === 0 ? out.slice(lib.length) : out;
  }
  if (kind === 'key' && text.indexOf(':') < 0) return heFragment(text + ':', n).replace(/:$/, '');
  return heFragment(text, n);
}
const HE_KINDS = { decorator: 'decorator', libpart: 'part', argname: 'key', field: 'key', themeKey: 'key' };
// code inside a hover card: names in backticks and code blocks. The sentences stay English.
const heMd = function (md, names) {
  return String(md || '').replace(/```([\s\S]*?)```|`([^`\n]+)`/g, function (m, block, one) {
    return block !== undefined ? '```' + heFragment(block, names) + '```' : '`' + heCode(one, one.charAt(0) === '@' ? 'decorator' : '', names) + '`';
  });
};
function heSymbol(V, file, x) {
  const code = /^\(|^setting: |^implements |^[A-Za-z_|\[\]]+$/.test(x.detail || '');
  return Object.assign({}, x, { name: heCode(x.name, '', V.__P), detail: code ? heFragment(x.detail, V.__P) : x.detail,
    s: heOff(V, file, x.s, 's'), e: heOff(V, file, x.e, 'e'), ss: heOff(V, file, x.ss, 's'), se: heOff(V, file, x.se, 'e'),
    children: (x.children || []).map(function (c) { return heSymbol(V, file, c); }) });
}
// a formatted Hebrew file: each line keeps its words and takes the spaces of the same line of the formatted English
function heFormatLines(he, en) {
  const hl = he.split('\n'), el = en.split('\n');
  const full = function (list) { return list.map(function (l, i) { return l.trim() ? i : -1; }).filter(function (i) { return i >= 0; }); };
  const hi = full(hl), ei = full(el);
  if (hi.length !== ei.length) return he;
  const words = function (l) { return heScan(l).filter(function (t) { return t.t !== 'space'; }); };
  hi.forEach(function (i, k) {
    const cr = /\r$/.test(hl[i]) ? '\r' : '', h = hl[i].replace(/\r$/, ''), e = el[ei[k]].replace(/\r$/, '');
    const ht = words(h), et = words(e);
    if (ht.length !== et.length || !ht.length) return;
    let out = '', prev = 0;
    et.forEach(function (t, j) { out += e.slice(prev, t.s) + h.slice(ht[j].s, ht[j].e); prev = t.e; });
    hl[i] = out + e.slice(prev).replace(/\s+$/, '') + cr;
  });
  return hl.join('\n');
}
const HE_REVIEW_NOTE = 'This project is written in Hebrew. The source below is its English form: the names are translated, the texts are as the user wrote them. Write intent, agent lines, unclear, findings, questions and the summary in Hebrew. Names, addresses and keys of the JSON stay as they stand here. A text in Hebrew is not a finding. Hebrew text that a visitor sees is content: do not ask to translate it. Where your instructions say plain English, write Hebrew for this project.';

// the functions of the core that need more than the English of a view
const HE_SPECIAL = {
  // the name of a new file may be Hebrew: the rules of the core are asked with a Latin letter in the place of each
  newFileKey: function (fn) { return function (typed, files) {
    const raw = String(typed || '').trim().replace(/\\/g, '/');
    const r = fn(raw.replace(/[\u05d0-\u05ea]/g, 'a'), {});
    if (!r.key) return r;
    const cut = raw.indexOf('src/') === 0 ? 4 : 0, key = raw.slice(cut) + r.key.slice(raw.length - cut);
    return heHas(files || {}, key) ? { error: key + ' already exists.' } : { key: key };
  }; },
  analyzeFolder: function (fn) { return function (files, side, opts) {
    const P = project(files, HE_CTX.names, {});
    // the Hebrew word of a name, which a human line that waits for review names in braces (accessOfUnits)
    const A = fn(heTexts(P, files), side, Object.assign({ hebrewName: function (en) { return heName(en, P); } }, opts || {}));
    heDiags(A, P);
    heBack = heBackNames(P, files); heWords = heBackNames(P, files, true);
    heLast = Object.keys(P).some(function (f) { return P[f].hebrew; }) ? P : null;
    return heView(A, P, files);
  }; },
  complete: function (fn) { return function (A, file, offset, trigger) {
    if (!heIsHebrew(A, file)) return fn(heEn(A), file, offset, trigger);
    const at = heEnOff(A, file, offset, 'e');
    const inLib = new RegExp('\\b' + LIB_NAME + '\\.\\w*$').test(A.__en.files[file].text.slice(0, at));
    return fn(A.__en, file, at, trigger).map(function (it) {
      const kind = inLib ? 'part' : HE_KINDS[it.kind] || '';
      const label = heCode(it.label, kind, A.__P).replace(/ a (?=[\u05d0-\u05ea])/, ' ');
      // the words that a snippet leaves to type over are Hebrew too
      const insert = heCode(it.insert, kind, A.__P).replace(/\$\{(\d+):([A-Za-z_]\w*)\}/g, function (m, i, w) { return '${' + i + ':' + (HE.params[w] || HE.fields[w] || w) + '}'; });
      return Object.assign({}, it, { label: label, insert: insert, doc: it.doc && heMd(it.doc, A.__P), filter: label + ' ' + it.label + (it.filter ? ' ' + it.filter : '') });
    });
  }; },
  hoverAt: function (fn) { return function (A, file, offset) {
    if (!heIsHebrew(A, file)) return fn(heEn(A), file, offset);
    const h = fn(A.__en, file, heEnOff(A, file, offset, 's'));
    return h && Object.assign({}, h, { s: heOff(A, file, h.s, 's'), e: heOff(A, file, h.e, 'e'), md: heMd(h.md, A.__P) });
  }; },
  signatureAt: function (fn) { return function (A, file, offset) {
    if (!heIsHebrew(A, file)) return fn(heEn(A), file, offset);
    const s = fn(A.__en, file, heEnOff(A, file, offset, 'e'));
    return s && Object.assign({}, s, { label: heFragment(s.label, A.__P), params: s.params.map(function (p) { return Object.assign({}, p, { label: heFragment(p.label, A.__P), doc: heMd(p.doc, A.__P) }); }) });
  }; },
  targetAt: function (fn) { return function (A, file, offset) { const d = fn(heEn(A), file, heEnOff(A, file, offset, 's')); return d && heSpanOut(A, d, file); }; },
  definitionAt: function (fn) { return function (A, file, offset) { const d = fn(heEn(A), file, heEnOff(A, file, offset, 's')); return d && heSpanOut(A, d, file); }; },
  occurrencesOf: function (fn) { return function (A, target) { return fn(heEn(A), heSpanIn(A, target)).map(function (o) { return heSpanOut(A, o); }); }; },
  renameOccurrences: function (fn) { return function (files, side, file, offset) {
    const P = project(files, HE_CTX.names, {});
    const r = fn(heTexts(P, files), side, file, heEnP(P, file, offset, 's'));
    if (!r) return r;
    const out = function (x) { const f = x.file || file; return Object.assign({}, x, { s: heOffP(P, f, x.s, 's'), e: heOffP(P, f, x.e, 'e') }); };
    return { target: out(r.target), occ: r.occ.map(out), at: out(r.at) };
  }; },
  symbolsOf: function (fn) { return function (A, file) {
    const list = fn(heEn(A), file);
    return heIsHebrew(A, file) ? list.map(function (x) { return heSymbol(A, file, x); }) : list;
  }; },
  breadcrumbAt: function (fn) { return function (A, file, offset) {
    const list = fn(heEn(A), file, heEnOff(A, file, offset, 's'));
    return heIsHebrew(A, file) ? list.map(function (x) { return heSymbol(A, file, x); }) : list;
  }; },
  actionsFor: function (fn) { return function (A, file, s, e) {
    if (!heIsHebrew(A, file)) return fn(heEn(A), file, s, e);
    const diags = A.__en.files[file].diags;
    return fn(A.__en, file, heEnOff(A, file, s, 's'), heEnOff(A, file, e, 'e')).map(function (a) {
      const i = diags.indexOf(a.diag), hf = i >= 0 && diags[i].hfix;
      const edits = hf && hf.type === 'replace' ? [{ file: file, s: hf.s, e: hf.e, text: hf.text }] : a.edits.map(function (x) { return heEdit(x, A.__P, HE_CTX.names); });
      return Object.assign({}, a, { title: hf ? hf.title : heDisplay(a.title, A.__P),
        edits: edits, cursor: a.cursor && cursorAfter(edits), diag: i >= 0 ? A.files[file].diags[i] : a.diag });
    });
  }; },
  explainAt: function (fn) { return function (A, file, offset) { return fn(heEn(A), file, heEnOff(A, file, offset, 's')); }; },
  unitAt: function (fn) { return function (A, file, offset) { return fn(heEn(A), file, heEnOff(A, file, offset, 's')); }; },
  locate: function (fn) { return function (A, address) { const r = fn(heEn(A), address); return r && heSpanOut(A, r); }; },
  lex: function (fn) { return function (src) {
    if (!isHebrewFile(src)) return fn(src);
    const p = project({ 'x.kav': src }, HE_CTX.names, {})['x.kav'], L = fn(p.text);
    return Object.assign({}, L, { toks: heSpans(L.toks, p.map), errs: heSpans(L.errs, p.map), comments: heSpans(L.comments, p.map) });
  }; },
  formatText: function (fn) { return function (text) {
    if (!isHebrewFile(text)) return fn(text);
    return heFormatLines(text, fn(project({ 'x.kav': text }, HE_CTX.names, { defaults: false })['x.kav'].text));
  }; },
  applyReviewAnswer: function (fn) { return function (A, answer, date, previous, replies, whole) {
    const res = fn(heEn(A), answer, date, previous, replies, whole);
    if (res && res.edits && heIsView(A)) res.edits = res.edits.map(function (x) { return heEdit(x, A.__P, HE_CTX.names); });
    return res;
  }; },
  reviewRequest: function (fn) { return function (A, review, replies, whole, refusal) {
    const text = fn(heEn(A), review, replies, whole, refusal);
    if (!heIsView(A) || !Object.keys(A.__P).some(function (f) { return A.__P[f].hebrew; })) return text;
    return text.replace('in plain English', 'in the language of its human line').replace('\n\nSOURCE\n', function () { return '\n\n' + HE_REVIEW_NOTE + '\n\nSOURCE\n'; });
  }; },
  renderPreview: function (fn) { return function (A, pageName) {
    const pv = fn(heEn(A), pageName);
    if (heIsView(A) && pv && pv.html) pv.html = pv.html.replace(/data-f="([^"]*)" data-s="(\d+)" data-e="(\d+)"/g, function (m, f, s, e) {
      return 'data-f="' + f + '" data-s="' + heOff(A, f, +s, 's') + '" data-e="' + heOff(A, f, +e, 'e') + '"';
    });
    return pv;
  }; },
  descriptionCardsHtml: function (fn) { return function (A) {
    return fn(heEn(A)).replace(/data-file="([^"]*)" data-s="(\d+)"/g, function (m, f, s) { return 'data-file="' + f + '" data-s="' + heOff(A, f, +s, 's') + '"'; });
  }; },
  catalogGroups: function (fn) { return function (A, file, query) {
    if (!heIsHebrew(A, file)) return fn(heEn(A), file, query);
    const q = String(query || '').trim(), hebrew = /[\u05d0-\u05ea]/.test(q);
    return fn(A.__en, file, hebrew ? '' : query).map(function (g) {
      const items = g.items.map(function (it) {
        const kind = it.cls === 'deco' ? 'decorator' : it.cls === 'key' ? 'key' : '';
        const name = heCode(it.pre ? it.pre + it.base : it.name, kind, A.__P), dot = it.pre ? name.lastIndexOf('.') : -1;
        return Object.assign({}, it, { name: name, pre: it.pre ? name.slice(0, dot + 1) : it.pre, base: it.pre ? name.slice(dot + 1) : it.base,
          sig: it.sig && it.cls !== 'deco' && /^\(|^[A-Za-z_|\[\]]+$/.test(it.sig) ? heFragment(it.sig, A.__P) : it.sig, snip: heCode(it.snip, it.cls === 'deco' ? 'decorator' : '', A.__P) });
      }).filter(function (it) { return !hebrew || (it.name + ' ' + (it.sig || '')).indexOf(q) >= 0; });
      return { title: g.title, items: items };
    }).filter(function (g) { return g.items.length; });
  }; }
};
function heShadow(fns) {
  const out = {};
  Object.keys(fns).forEach(function (k) {
    const f = fns[k];
    out[k] = typeof f !== 'function' ? f : heHas(HE_SPECIAL, k) ? HE_SPECIAL[k](f) : function () { return f.apply(this, Array.prototype.map.call(arguments, heEn)); };
  });
  return out;
}

// ---------------------------------------------------------------- the editor of a Hebrew file: right to left, measured
function heEditorDir(le, text) { const d = isHebrewFile(text) ? 'rtl' : 'ltr'; if (le.dir !== d) le.dir = d; }
// may this name stand in these files? One with Hebrew letters stands only in files that are written in Hebrew
function heNameFits(name, files) { return !/[\u05d0-\u05ea]/.test(name) || files.every(isHebrewFile); }
function heReserved(name) { return KEYWORDS.has(name) || Object.keys(HE.keywords).some(function (k) { return HE.keywords[k] === name; }); }
// the box of each character of the overlay from offset a to b
function heRects(hl, a, b) {
  const walk = document.createTreeWalker(hl, 4), range = document.createRange(), out = [];
  let at = 0;
  for (let n = walk.nextNode(); n && at < b; n = walk.nextNode()) {
    const len = n.nodeValue.length;
    for (let i = Math.max(0, a - at); i < len && at + i < b; i++) { range.setStart(n, i); range.setEnd(n, i + 1); out.push({ off: at + i, ch: n.nodeValue.charAt(i), box: range.getBoundingClientRect() }); }
    at += len;
  }
  return out;
}
const heLineCol = function (text, off) { const lines = text.slice(0, off).split('\n'); return { line: lines.length, col: lines[lines.length - 1].length + 1 }; };
// where the caret stands: before a Hebrew letter at its right edge, before a Latin one at its left edge
function heCharX(hl, off) {
  let c = heRects(hl, off, off + 1)[0];
  const end = !c || c.ch === '\n';
  if (end) c = off > 0 ? heRects(hl, off - 1, off)[0] : null;
  if (!c || c.ch === '\n') return null;   // an empty line
  const ltr = /[A-Za-z0-9]/.test(c.ch);
  return end === ltr ? c.box.right : c.box.left;
}
function heCaretXY(ta, hl, le, off) {
  const lc = heLineCol(ta.value, off), r = ta.getBoundingClientRect(), b = le.getBoundingClientRect(), x = heCharX(hl, off);
  return { x: (x === null ? r.right - 6 : x) - b.left - 40, y: r.top - b.top + 8 + (lc.line - 1) * 21, line: lc.line, col: lc.col };
}
function heEnsureVisible(ta, hl, scroller, off) {
  const y = 8 + (heLineCol(ta.value, off).line - 1) * 21;
  if (y < scroller.scrollTop + 21) scroller.scrollTop = Math.max(0, y - 63);
  else if (y + 42 > scroller.scrollTop + scroller.clientHeight) scroller.scrollTop = y - scroller.clientHeight + 84;
  const x = heCharX(hl, off), box = scroller.getBoundingClientRect();
  if (x === null) scroller.scrollLeft = 0;
  else if (x < box.left + 40) scroller.scrollLeft -= box.left + 120 - x;
  else if (x > box.right - 70) scroller.scrollLeft += x - (box.right - 130);
}
function heOffsetAtPoint(ta, hl, cx, cy) {
  const line = Math.floor((cy - ta.getBoundingClientRect().top - 8) / 21), lines = ta.value.split('\n');
  if (line < 0 || line >= lines.length) return -1;
  let start = 0; for (let i = 0; i < line; i++) start += lines[i].length + 1;
  const c = heRects(hl, start, start + lines[line].length).find(function (x) { return cx >= x.box.left && cx <= x.box.right; });
  return c ? c.off : -1;
}

// ---------------------------------------------------------------- the preview: the site's own direction, and its names
function hePreview(el, A) {
  const rtl = !!A.website && (A.website.node.decorators || []).some(function (d) { return d.name === 'rtl'; });
  const page = el.querySelector('.pv-page'), url = el.querySelector('.pv-url');
  if (page) page.dir = rtl ? 'rtl' : 'ltr';
  if (url) url.dir = 'ltr';
  // a note of the drawing on a name that it does not know: the made-up English of a Hebrew word is turned back
  if (page && heLast) {
    const walk = document.createTreeWalker(page, 4);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const v = n.nodeValue.replace(/\bWebpartsCommon\b/g, HE.parts[LIB_NAME]).replace(/\b(I_)?[Hh]e_[A-Za-z0-9_]+/g, function (w) { return heName(w, heLast); });
      if (v !== n.nodeValue) n.nodeValue = v;
    }
  }
  // the pages above the drawing and in its links, the labels of a form, the heads of a table
  el.querySelectorAll('.aux-bar .chip, .pv-nav i, .pv-foot i, .pv-form label, .pv-table b').forEach(function (n) {
    const node = n.firstChild; if (!node || node.nodeType !== 3) return;
    const t = node.nodeValue.trim();
    if (heHas(heWords, t)) node.nodeValue = node.nodeValue.replace(t, function () { return heWords[t]; });
  });
  // where a button leads, or what it runs
  el.querySelectorAll('.pv-go').forEach(function (n) {
    const m = /^(to|runs) ([A-Za-z_]\w*)$/.exec(n.textContent);
    if (m) n.textContent = (m[1] === 'to' ? 'אל ' : 'מריץ את ') + (heHas(heWords, m[2]) ? heWords[m[2]] : m[2]);
  });
}

// ---------------------------------------------------------------- the project of a user, put into the page by `kavana hebrew ide`
function heEmbedded() {
  const el = document.getElementById('kavanaProject');
  let p = null;
  try { p = el ? JSON.parse(el.textContent) : null; } catch (e) { console.error(e); }
  if (!p || !p.files || !Object.keys(p.files).length) return;
  const keys = Object.keys(p.files), rest = Object.assign({}, SAMPLES);
  Object.keys(SAMPLES).forEach(function (k) { delete SAMPLES[k]; });
  SAMPLES.project = { project: true, title: p.name || 'הפרויקט שלכם', blurb: '', files: p.files, side: p.side || {}, names: p.names || {}, notes: {}, review: p.review || null, built: p.built || null, existing: !!p.existing,
    active: keys.find(function (k) { return /(^|\/)site\.kav$/.test(k); }) || keys[0] };
  Object.assign(SAMPLES, rest);
  const bar = document.getElementById('statusbar');
  if (bar) {
    const s = document.createElement('span');
    s.className = 'sb-item he-note'; s.textContent = 'שינויים כאן נשמרים בדפדפן בלבד. להעברה לפרויקט: העתקה.';
    bar.insertBefore(s, bar.querySelector('.sb-spacer'));
  }
}
// it describes code that is there already: nothing of it is built
function heExisting() { return !!SAMPLES.project && SAMPLES.project.existing; }
function heStartSample(id) { return SAMPLES.project ? 'project' : SAMPLES[id] ? id : Object.keys(SAMPLES)[0]; }

// ---------------------------------------------------------------- the page itself
const HE_DOCS = 'https://github.com/bresleveloper/Kavana/blob/master/docs/he/';
function heStartPage() {
  document.title = heText('Kavana IDE');
  // the steps of the guide look for the words of the English banana: in its place, the guide of the docs
  const guide = document.querySelector('.atab[data-aux="guide"]');
  if (guide) {
    const a = document.createElement('a');
    a.className = 'he-guide'; a.href = HE_DOCS + 'index.md'; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'מדריך';
    guide.hidden = true; guide.after(a);
  }
  new MutationObserver(function (list) {
    for (const m of list) {
      if (m.type === 'childList') m.addedNodes.forEach(heTurn);
      else if (m.type === 'characterData') heTurn(m.target);
      else heAttributes(m.target);
    }
  }).observe(document.body, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['title', 'aria-label', 'placeholder'] });
  heTurn(document.body);
}
if (typeof document !== 'undefined' && typeof MutationObserver !== 'undefined') { heEmbedded(); heStartPage(); }
