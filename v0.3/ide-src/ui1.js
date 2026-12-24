/* =====================================================================
   9. application state and shared helpers
   10. built-in editor (works with no network at all)
   11. Monaco editor (the VS Code editor, used when it can be loaded)
   ===================================================================== */

// ---------------------------------------------------------------- 9. STATE + HELPERS
// `kavana ide` puts one project into the element kavanaProject, as JSON. Such a page holds that project and no sample.
// PROJECT is null otherwise: with null in the element, and with no document, everything is as with the samples.
const PROJECT = typeof document === 'undefined' || typeof heShadow === 'function' /* hebrew: ide-he.js takes the project in */ ? null : JSON.parse((document.getElementById('kavanaProject') || { textContent: 'null' }).textContent);
if (PROJECT) {
  const names = Object.keys(PROJECT.files);
  const site = names.find(function (f) { return parse(PROJECT.files[f]).ast.decls.some(function (d) { return d && d.kind === 'website'; }); });
  Object.keys(SAMPLES).forEach(function (id) { delete SAMPLES[id]; });
  SAMPLES.project = Object.assign({ active: site || names[0] }, PROJECT);
}
const EXISTING_CODE = typeof heExisting === 'function' ? heExisting() : !!(PROJECT && PROJECT.existing);   // it describes code that is there already: nothing of it is built (hebrew)
const LS_KEY = 'kavana-ide-0.3-' + samplesEdition(SAMPLES);   // its own saved state, apart from the IDEs of the earlier drafts on the same address; the name also carries the edition of the shipped samples (samples.js), so that no browser keeps showing a saved copy of an older sample
const $ = function (sel, root) { return (root || document).querySelector(sel); };
const $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
const state = {
  sample: Object.keys(SAMPLES)[0], projects: {},      // per-sample: { files, side, open, active, built, notes, review, replies, changes }
  files: {}, open: [], active: null, built: null,
  side: {},                            // the decisions files, each by its path: they belong to the agents, and no tab opens them
  changes: null,                       // what the last answer of an agent, or the last rename, changed in the source: { label, when, list }
  notes: {},                           // address -> { by, date, text, fingerprint }: what the agent explained, and about which version of the source
  review: null,                        // the last stage 2 review: { verdict, by, date, summary, units, findings, marks }
  replies: {},                         // finding id -> what the human answered
  analysis: null, dirty: true,
  auxTab: 'preview', panelTab: 'problems', sideView: 'explorer',
  previewPage: null, briefUnit: null, followCursor: true, log: [], cursor: { file: null, offset: 0, line: 1, col: 1 },
  explain: null,                       // the place the Notes panel is showing: { file, offset }
  noteMarks: {}                        // file -> { line: 'fresh' | 'stale' }, drawn in the gutter
};
let host = null;            // the active editor host (lite or monaco)
let afterAnalysis = function () {};

function loadSaved() {
  try { const raw = localStorage.getItem(LS_KEY); if (raw) { const s = JSON.parse(raw); if (s && s.projects && s.sample && SAMPLES[s.sample]) return s; } } catch (e) { /* storage unavailable */ }
  return null;
}
function projectState() { return { files: state.files, side: state.side, open: state.open, active: state.active, built: state.built, notes: state.notes, review: state.review, replies: state.replies, changes: state.changes }; }
let saveTimer = null;
function saveSoon() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(function () {
    state.projects[state.sample] = projectState();
    try { localStorage.setItem(LS_KEY, JSON.stringify({ sample: state.sample, projects: state.projects })); } catch (e) { /* storage unavailable */ }
  }, 400);
}
function today() { const d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
let analysisTimer = null;
function scheduleAnalysis() { state.dirty = true; clearTimeout(analysisTimer); analysisTimer = setTimeout(runAnalysis, 140); }
function runAnalysis() {
  clearTimeout(analysisTimer);
  state.dirty = false;
  state.analysis = analyzeFolder(state.files, state.side, EXISTING_CODE ? { existing: true } : undefined);   // the files of the project and of every library that it imports, and the decisions files next to them
  afterAnalysis();
  return state.analysis;
}
function fresh() { return state.dirty || !state.analysis ? runAnalysis() : state.analysis; }
// ---- what an answer of an agent, or a rename, changed in the source: the Changes panel shows it
function sourceNow() { return { files: Object.assign({}, state.files), side: Object.assign({}, state.side) }; }
// A decisions file is not a file of the project. An edit of one (side) goes into state.side, and never into a text of
// state.files or a model of the editor: there it would be read as Kavana. Both editors take such edits apart with
// this before they touch a text, whoever gave them the edits. What is left is for the editor.
function takeSideEdits(edits) {
  const r = routeEdits(state.side, edits);
  if (r.written) { state.side = r.side; state.dirty = true; }
  return r.kavana;
}
// Edits that the tool worked out. Those of a decisions file go into that file, and the others through the editor.
function writeEdits(edits) {
  const kav = takeSideEdits(edits);
  if (kav.length) host.applyEdits(kav); else if (kav.length < edits.length) runAnalysis();
}
// Called after such a change, with the source as it was just before it. The record stays until the next one, and
// it is saved with the project, so it is still there after the page is loaded again.
function recordChanges(label, before) {
  const d = new Date(); const two = function (n) { return ('0' + n).slice(-2); };
  state.changes = { label: label, when: today() + ' ' + two(d.getHours()) + ':' + two(d.getMinutes()), list: changesBetween(before, sourceNow(), fresh()) };
  renderChanges(); saveSoon();
  return state.changes;
}
// A rename that touched more than one file is shown in the same panel. A rename inside one file is not: the panel stays as it is.
function recordRename(old, name, before) {
  const touched = Object.keys(state.files).filter(function (f) { return state.files[f] !== before.files[f]; });
  if (touched.length < 2) return;
  recordChanges('The rename of ' + old + ' to ' + name, before);
  showPanel('changes');
}
function lineColOf(text, offset) {
  let line = 1, last = -1;
  for (let i = 0; i < offset && i < text.length; i++) if (text.charCodeAt(i) === 10) { line++; last = i; }
  return { line: line, col: offset - last };
}
function countDiags(A, file) {
  const c = { error: 0, warning: 0, info: 0, hint: 0 };
  const files = file ? [file] : A.order;
  for (const f of files) for (const d of A.files[f].diags) c[d.sev] = (c[d.sev] || 0) + 1;
  return c;
}
function copyText(text) {
  const done = function () { toast('Copied to the clipboard.'); };
  const manual = function () {
    const ta = document.createElement('textarea'); ta.value = text; ta.style.cssText = 'position:fixed;left:-999px;top:0'; document.body.appendChild(ta); ta.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    ta.remove();
    if (ok) done(); else toast('Could not reach the clipboard here. Open this file in a regular browser tab and try again.', true);
  };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, manual); else manual();
}
let toastTimer = null;
function toast(msg, isErr) {
  const t = $('#toast'); t.textContent = msg; t.className = 'toast' + (isErr ? ' err' : ''); t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.hidden = true; }, isErr ? 6000 : 2600);
}

// ---- token classes shared by the built-in editor and by code shown in tooltips
const DECL_WORDS = { website: 1, page: 1, webpart: 1, 'interface': 1, data: 1, database: 1, table: 1, service: 1, setting: 1, 'function': 1, 'var': 1, theme: 1, layout: 1, role: 1, api: 1, library: 1, 'import': 1,
  app: 1, webapp: 1, 'mobile-app': 1, 'desktop-app': 1, 'freedom-zone': 1 };   // the last five are ids: app and webapp only where the parser marks them asWord
ownNamesOnly(DECL_WORDS);   // a name such as constructor is not a declaration word
const WORD_CLASS = { human: 'tk-human', intent: 'tk-intent', agent: 'tk-agent', unclear: 'tk-unclear' };
// The three lines of a description each get their own color, so a reader can tell at a glance
// what the human said (human), the gist of what was understood (intent) and what the agents decided (agent).
function classifyTokens(toks) {
  const out = new Array(toks.length);
  const braces = [];      // for each open brace: is it the body of a function?
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i], p = toks[i - 1], p2 = toks[i - 2], n = toks[i + 1];
    let c = '';
    if (t.t === 'kw') {
      if (tkP(n, ':') && !(t.v === 'true' || t.v === 'false')) c = 'tk-prop';
      else c = (t.v === 'true' || t.v === 'false') ? 'tk-const' : (t.v === CUSTOM_CLASS && tkP(n, '(')) ? 'tk-flow' : DECL_WORDS[t.v] ? 'tk-kw' : 'tk-flow';
    } else if (t.t === 'id') {
      if ((t.asWord || t.v.indexOf('-') >= 0) && DECL_WORDS[t.v]) c = 'tk-kw';   // app, webapp, mobile-app, desktop-app and freedom-zone where they are words
      else if (tkP(p, '@')) c = 'tk-deco';
      else if (tkP(n, ':')) c = WORD_KEYS[t.v] !== undefined ? 'tk-wkey' : 'tk-prop';
      else if ((t.v === 'from' || t.v === 'version') && n && n.t === 'str') c = 'tk-kw';   // the two words of an import line and of a library line
      else if (/^[A-Z]/.test(t.v)) c = 'tk-type';
      else if ((SCALARS[t.v] || t.v === 'secret') && (tkP(p, ':') || tkP(p, '>'))) c = 'tk-type';
      else if (tkP(n, '(')) c = 'tk-fn';
      else c = 'tk-id';
    } else if (t.t === 'str') {
      const key = tkP(p, ':') && p2 && (p2.t === 'id' || p2.t === 'kw') ? p2.v : null;
      const inFn = braces.length && braces[braces.length - 1];
      if (key && WORD_CLASS[key]) c = WORD_CLASS[key];
      else if (tkP(p, '=>') || tkK(p, 'when') || (tkP(p, '(') && p2 && (p2.v === CUSTOM_CLASS || siteWordTok(p2) || siteWordTok(toks[i - 3]))) || key === 'mood') c = 'tk-human';   // the words in brackets: webpart("..."), app("...") and website("...")
      else if (tkP(p, '{') && (zoneWordTok(p2) || zoneWordTok(toks[i - 3]))) c = 'tk-human';   // the text of a freedom-zone Name { "..." }
      else if (inFn && (tkP(p, '{') || tkP(p, ')') || tkP(p, '}') || (p && p.t === 'str'))) c = 'tk-human';
      else c = 'tk-str';
    } else if (t.t === 'num' || t.t === 'color') c = 'tk-num';
    else if (t.t === 'p') {
      c = t.v === '@' ? 'tk-deco' : t.v === '=>' ? 'tk-flow' : 'tk-p';
      if (t.v === '{') { let fn = false; if (tkP(p, ')')) { const o = matchOpen(toks, i - 1); fn = o > 1 && tkK(toks[o - 2], 'function'); } braces.push(fn); }
      else if (t.v === '}') braces.pop();
    }
    out[i] = c;
  }
  return out;
}
function highlightHtml(text, L, diags) {
  // L = lex(text). Returns HTML with one span per run of equal class (+ squiggle class).
  const n = text.length;
  const cls = new Array(n), sq = diags && diags.length ? new Array(n) : null;
  const tc = classifyTokens(L.toks);
  for (let i = 0; i < L.toks.length; i++) {
    const t = L.toks[i];
    for (let k = t.s; k < t.e; k++) cls[k] = tc[i];
    if (t.t === 'str') {
      const re = /\{[A-Za-z_\u05d0-\u05ea][\w.\u05d0-\u05ea]*\}/g; let m; const raw = text.slice(t.s, t.e);   // hebrew
      while ((m = re.exec(raw))) for (let k = t.s + m.index; k < t.s + m.index + m[0].length; k++) cls[k] = 'tk-ph';
    }
  }
  for (const c of L.comments) for (let k = c.s; k < c.e; k++) cls[k] = 'tk-com';
  if (sq) {
    const rank = { hint: 1, info: 2, warning: 3, error: 4 };
    for (const d of diags) for (let k = d.s; k < d.e && k < n; k++) if (!sq[k] || rank[d.sev] > rank[sq[k]]) sq[k] = d.sev;
  }
  let out = '', run = '', cur = null;
  const flush = function () { if (!run) return; out += cur ? '<span class="' + cur + '">' + esc(run) + '</span>' : esc(run); run = ''; };
  for (let i = 0; i < n; i++) {
    const c = (cls[i] || '') + (sq && sq[i] ? ' sq-' + sq[i] : '');
    if (c !== cur) { flush(); cur = c; }
    run += text[i];
  }
  flush();
  return out;
}
function highlightSnippet(code) { return highlightHtml(code, lex(code), null); }
// a very small Markdown renderer for tooltips
function mdLite(md) {
  const blocks = String(md).split(/```/);
  let html = '';
  for (let i = 0; i < blocks.length; i++) {
    if (i % 2 === 1) { const body = blocks[i].replace(/^[a-z]*\n/, '').replace(/\n$/, ''); html += '<pre class="md-code">' + (blocks[i].indexOf('kavana') === 0 ? highlightSnippet(body) : esc(body)) + '</pre>'; continue; }
    const lines = blocks[i].split('\n'); let inList = false, para = [];
    const inline = function (s) { return esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\*([^*]+)\*/g, '<i>$1</i>'); };
    const endPara = function () { if (para.length) { html += '<p>' + para.join(' ') + '</p>'; para = []; } };
    const endList = function () { if (inList) { html += '</ul>'; inList = false; } };
    for (const ln of lines) {
      if (/^\s*- /.test(ln)) { endPara(); if (!inList) { html += '<ul>'; inList = true; } html += '<li>' + inline(ln.replace(/^\s*- /, '')) + '</li>'; }
      else if (/^> /.test(ln)) { endPara(); endList(); html += '<blockquote dir="auto">' + inline(ln.slice(2)) + '</blockquote>'; }
      else if (!ln.trim()) { endPara(); endList(); }
      else { endList(); para.push(inline(ln)); }
    }
    endPara(); endList();
  }
  return html;
}
function expandSnippet(snip, indent) {
  const src = snip.replace(/\t/g, '    ').replace(/\n/g, '\n' + indent);
  let out = '', i = 0; const stops = {};
  while (i < src.length) {
    if (src[i] === '$') {
      const rest = src.slice(i);
      let m = /^\$\{(\d+)(?::([^}]*)|\|([^|]*)\|)?\}/.exec(rest);
      if (m) { const def = m[2] !== undefined ? m[2] : m[3] !== undefined ? m[3].split(',')[0] : ''; if (!stops[m[1]]) stops[m[1]] = [out.length, out.length + def.length]; out += def; i += m[0].length; continue; }
      m = /^\$(\d+)/.exec(rest);
      if (m) { if (!stops[m[1]]) stops[m[1]] = [out.length, out.length]; i += m[0].length; continue; }
    }
    out += src[i]; i++;
  }
  const keys = Object.keys(stops).map(Number).sort(function (a, b) { return a - b; });
  const first = keys.find(function (k) { return k > 0; });
  const sel = first !== undefined ? stops[first] : (stops[0] || [out.length, out.length]);
  return { text: out, sel: sel };
}
const KIND_ICON = { libpart: ['P', '#4ec9b0'], webpart: ['P', '#ee9d28'], keyword: ['k', '#c586c0'], argname: ['a', '#9cdcfe'], field: ['f', '#9cdcfe'], value: ['v', '#b5cea8'], 'enum': ['e', '#b5cea8'],
  instance: ['i', '#75beff'], param: ['p', '#75beff'], signal: ['s', '#b180d7'], type: ['T', '#4ec9b0'], data: ['D', '#4ec9b0'], 'interface': ['I', '#75beff'], decorator: ['@', '#d7ba7d'],
  snippet: ['"', '#e8c268'], themeKey: ['t', '#9cdcfe'], page: ['g', '#75beff'], 'function': ['ƒ', '#dcdcaa'], service: ['S', '#c586c0'], table: ['T', '#4fc1ff'], 'var': ['c', '#4fc1ff'], library: ['L', '#4ec9b0'], role: ['r', '#d7ba7d'], zone: ['z', '#7fd1ae'] };

// ---------------------------------------------------------------- 10. BUILT-IN EDITOR
function createLiteHost(root) {
  root.innerHTML = '<div class="le"><div class="le-scroll"><div class="le-gutter"></div><div class="le-content"><div class="le-curline"></div><pre class="le-hl" aria-hidden="true"></pre>' +
    '<textarea class="le-ta" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" wrap="off" aria-label="Source editor"></textarea></div></div>' +
    '<div class="le-pop le-suggest" hidden></div><div class="le-pop le-tip" hidden></div><div class="le-pop le-sig" hidden></div><div class="le-pop le-menu" hidden></div></div>';
  const le = $('.le', root), scroller = $('.le-scroll', root), gutter = $('.le-gutter', root), hl = $('.le-hl', root), ta = $('.le-ta', root), curline = $('.le-curline', root);
  const sug = $('.le-suggest', root), tip = $('.le-tip', root), sigBox = $('.le-sig', root), menu = $('.le-menu', root);
  const LH = 21, PAD_TOP = 8, PAD_LEFT = 6;
  let CW = 7.7;
  const probe = document.createElement('span'); probe.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;font:14px/21px ' + getComputedStyle(document.documentElement).getPropertyValue('--mono'); probe.textContent = 'MMMMMMMMMMMMMMMMMMMM';
  le.appendChild(probe); CW = probe.getBoundingClientRect().width / 20 || 7.7; probe.remove();
  const views = {};            // file -> { sel:[s,e], top, left }
  let file = null, suppress = false;
  let sugItems = [], sugIndex = 0, sugWordStart = 0;

  function text() { return ta.value; }
  function setValue(v) { suppress = true; ta.value = v; suppress = false; paint(); }
  function paint() {
    const t = ta.value;
    const fa = state.analysis && !state.dirty && state.analysis.files[file] && state.analysis.files[file].text === t ? state.analysis.files[file] : null;
    hl.innerHTML = highlightHtml(t, fa ? { toks: fa.toks, comments: fa.comments } : lex(t), fa ? fa.diags : null) + '\n';
    if (typeof heEditorDir === 'function') heEditorDir(le, t);   // hebrew
    const lines = t.split('\n').length;
    const cur = lineColOf(t, ta.selectionStart).line;
    const marks = state.noteMarks[file] || {};
    let g = '';
    for (let i = 1; i <= lines; i++) g += (marks[i] ? '<i class="nt nt-' + marks[i] + '" data-line="' + i + '" title="' + (marks[i] === 'stale' ? 'A note from the agent, written before this place changed. Click to read it.' : 'The agent left a note here. Click to read it.') + '"></i>' : '') + (i === cur ? '<b>' + i + '</b>' : i) + '\n';
    gutter.innerHTML = g;
    curline.style.top = (PAD_TOP + (cur - 1) * LH) + 'px';
  }
  function caretXY(off) {
    if (typeof heCaretXY === 'function' && le.dir === 'rtl') return heCaretXY(ta, hl, le, off);   // hebrew
    const lc = lineColOf(ta.value, off);
    const r = ta.getBoundingClientRect(), b = le.getBoundingClientRect();
    return { x: r.left - b.left + PAD_LEFT + (lc.col - 1) * CW, y: r.top - b.top + PAD_TOP + (lc.line - 1) * LH, line: lc.line, col: lc.col };
  }
  function ensureVisible(off) {
    if (typeof heEnsureVisible === 'function' && le.dir === 'rtl') return heEnsureVisible(ta, hl, scroller, off);   // hebrew
    const lc = lineColOf(ta.value, off);
    const y = PAD_TOP + (lc.line - 1) * LH, x = 54 + PAD_LEFT + (lc.col - 1) * CW;
    if (y < scroller.scrollTop + LH) scroller.scrollTop = Math.max(0, y - LH * 3);
    else if (y + LH * 2 > scroller.scrollTop + scroller.clientHeight) scroller.scrollTop = y - scroller.clientHeight + LH * 4;
    if (x < scroller.scrollLeft + 70) scroller.scrollLeft = Math.max(0, x - 120);
    else if (x + 30 > scroller.scrollLeft + scroller.clientWidth) scroller.scrollLeft = x - scroller.clientWidth + 120;
  }
  function offsetAtPoint(cx, cy) {
    if (typeof heOffsetAtPoint === 'function' && le.dir === 'rtl') return heOffsetAtPoint(ta, hl, cx, cy);   // hebrew
    const r = ta.getBoundingClientRect();
    const line = Math.floor((cy - r.top - PAD_TOP) / LH), col = Math.floor((cx - r.left - PAD_LEFT) / CW);
    if (line < 0 || col < 0) return -1;
    const lines = ta.value.split('\n');
    if (line >= lines.length || col >= lines[line].length) return -1;
    let off = 0; for (let i = 0; i < line; i++) off += lines[i].length + 1;
    return off + col;
  }
  function place(box, x, y, above) {
    box.hidden = false;
    const b = le.getBoundingClientRect(); const w = box.offsetWidth, h = box.offsetHeight;
    let left = Math.max(4, Math.min(x, b.width - w - 6));
    let top = above ? y - h - 2 : y + LH + 1;
    if (!above && top + h > b.height - 4 && y - h - 2 > 0) top = y - h - 2;
    if (above && top < 2) top = y + LH + 1;
    box.style.left = left + 'px'; box.style.top = Math.max(2, top) + 'px';
  }
  function insert(textIn, s, e, selS, selE) {
    ta.focus({ preventScroll: true }); ta.setSelectionRange(s, e);
    let ok = false;
    try { ok = textIn === '' ? (s === e ? true : document.execCommand('delete', false)) : document.execCommand('insertText', false, textIn); } catch (err) { ok = false; }
    if (!ok) { ta.setRangeText(textIn, s, e, 'end'); onInput(null); }
    if (selS !== undefined) ta.setSelectionRange(s + selS, s + (selE === undefined ? selS : selE));
    onCursor();
  }

  // ---- suggestions
  function closeSuggest() { sug.hidden = true; sugItems = []; }
  function openSuggest(trigger, manual) {
    const A = fresh(); const off = ta.selectionStart;
    if (ta.selectionEnd !== off) return closeSuggest();
    const before = ta.value.slice(0, off);
    const m = /[A-Za-z_\u05d0-\u05ea][\w\u05d0-\u05ea]*$/.exec(before); const word = m ? m[0] : '';   // hebrew
    sugWordStart = off - word.length;
    let items = complete(A, file, off, manual ? null : trigger);
    const lw = word.toLowerCase();
    const score = function (label) {
      const l = label.toLowerCase(); if (!lw) return 1; if (l.indexOf(lw) === 0) return 4;
      const i = l.indexOf(lw); if (i > 0 && /[^a-z0-9]/.test(l[i - 1])) return 3; if (i >= 0) return 2;
      let j = 0; for (let k = 0; k < l.length && j < lw.length; k++) if (l[k] === lw[j]) j++;
      return j === lw.length ? 1 : 0;
    };
    items = items.map(function (it) { return { it: it, sc: Math.max(score(it.label), it.filter ? score(it.filter) : 0) }; }).filter(function (x) { return x.sc > 0; })
      .sort(function (a, b) { return b.sc - a.sc || String(a.it.sort || a.it.label).localeCompare(String(b.it.sort || b.it.label)); }).map(function (x) { return x.it; });
    if (!items.length) { if (manual) toast('No suggestions here.'); return closeSuggest(); }
    sugItems = items; sugIndex = 0; renderSuggest();
    const xy = caretXY(sugWordStart); place(sug, xy.x + 54 - 26, xy.y, false);
  }
  function renderSuggest() {
    const it = sugItems[sugIndex];
    let h = '<div class="le-list">';
    sugItems.forEach(function (x, i) {
      const ic = KIND_ICON[x.kind] || ['·', '#ccc'];
      h += '<div class="le-opt' + (i === sugIndex ? ' sel' : '') + '" data-i="' + i + '"><span class="le-ic" style="color:' + ic[1] + '">' + esc(ic[0]) + '</span><span class="le-lab">' + esc(x.label) + '</span><span class="le-det">' + esc(x.detail || '') + '</span></div>';
    });
    h += '</div>';
    if (it && (it.doc || it.detail)) h += '<div class="le-doc">' + (it.detail ? '<div class="le-doc-h">' + esc(it.detail) + '</div>' : '') + mdLite(it.doc || '') + '</div>';
    sug.innerHTML = h;
    const sel = $('.le-opt.sel', sug); if (sel && sel.scrollIntoView) sel.scrollIntoView({ block: 'nearest' });
  }
  function accept(i) {
    const it = sugItems[i === undefined ? sugIndex : i]; if (!it) return;
    const off = ta.selectionStart; const t = ta.value;
    const ls = t.lastIndexOf('\n', sugWordStart - 1) + 1; const indent = /^[ \t]*/.exec(t.slice(ls, sugWordStart))[0];
    const prevCh = t[sugWordStart - 1];
    const lead = (prevCh === ':' || prevCh === ',') ? ' ' : '';
    const ex = it.snippet ? expandSnippet(it.insert, indent) : { text: it.insert, sel: [it.insert.length, it.insert.length] };
    // do not double a closing quote or brace the editor already typed
    let end = off;
    if (ex.text[0] === '"' && t[sugWordStart - 1] === '"') { ex.text = ex.text.slice(1); ex.sel = [Math.max(0, ex.sel[0] - 1), Math.max(0, ex.sel[1] - 1)]; }
    if (ex.text[ex.text.length - 1] === '"' && t[off] === '"') end = off + 1;
    closeSuggest();
    insert(lead + ex.text, sugWordStart, end, lead.length + ex.sel[0], lead.length + ex.sel[1]);
    if (it.retrigger === 'suggest') setTimeout(function () { openSuggest(null, false); }, 0);
    else setTimeout(showSignature, 0);
  }
  sug.addEventListener('mousedown', function (e) { const o = e.target.closest('.le-opt'); if (o) { e.preventDefault(); accept(+o.dataset.i); } });

  // ---- signature help, hover
  function showSignature() {
    const s = signatureAt(fresh(), file, ta.selectionStart);
    if (!s || !sug.hidden) { sigBox.hidden = true; return; }
    let label = esc(s.label);
    const p = s.params[s.active];
    if (p) { const idx = s.label.indexOf(p.label); if (idx >= 0) label = esc(s.label.slice(0, idx)) + '<b>' + esc(p.label) + '</b>' + esc(s.label.slice(idx + p.label.length)); }
    sigBox.innerHTML = '<div class="le-sig-l">' + label + '</div>' + (p && p.doc ? '<div class="le-sig-d">' + mdLite(p.doc) + '</div>' : '');
    const xy = caretXY(ta.selectionStart); place(sigBox, xy.x + 54 - 20, xy.y, true);
  }
  let hoverTimer = null, hoverOff = -1;
  function hideTip() { tip.hidden = true; hoverOff = -1; clearTimeout(hoverTimer); }
  ta.addEventListener('mousemove', function (e) {
    if (e.buttons) return hideTip();
    const off = offsetAtPoint(e.clientX, e.clientY);
    ta.style.cursor = (e.ctrlKey || e.metaKey) && off >= 0 && definitionAt(fresh(), file, off) ? 'pointer' : '';
    if (off === hoverOff) return;
    hoverOff = off; clearTimeout(hoverTimer); tip.hidden = true;
    if (off < 0) return;
    hoverTimer = setTimeout(function () {
      const A = fresh(); const h = hoverAt(A, file, off);
      const ds = A.files[file] ? A.files[file].diags.filter(function (d) { return off >= d.s && off < d.e; }) : [];
      if (!h && !ds.length) return;
      tip.innerHTML = ds.map(function (d) { return '<div class="le-diag ic-' + d.sev + '">' + esc(d.msg) + ' <span>' + d.code + '</span></div>'; }).join('') + (h ? mdLite(h.md) : '');
      const xy = caretXY(h ? h.s : off); place(tip, xy.x + 54, xy.y, true);
    }, 320);
  });
  ta.addEventListener('mouseleave', hideTip);
  ta.addEventListener('mousedown', function (e) {
    closeSuggest(); hideTip(); menu.hidden = true;
    if (e.ctrlKey || e.metaKey) {
      const off = offsetAtPoint(e.clientX, e.clientY); const d = off >= 0 ? definitionAt(fresh(), file, off) : null;
      if (d) { e.preventDefault(); api.reveal(d.file, d.s, d.e); }
    }
  });

  // ---- quick fixes, rename
  function showActions() {
    const A = fresh(); const s = ta.selectionStart, e = ta.selectionEnd;
    const t = ta.value; const ls = t.lastIndexOf('\n', s - 1) + 1; let le2 = t.indexOf('\n', e); if (le2 < 0) le2 = t.length;
    let acts = actionsFor(A, file, s, e);
    if (!acts.some(function (a) { return a.kind === 'quickfix'; })) acts = actionsFor(A, file, ls, le2).filter(function (a) { return a.kind === 'quickfix'; }).concat(acts.filter(function (a) { return a.kind !== 'quickfix'; }));
    if (!acts.length) return toast('No quick fixes on this line.');
    menu.innerHTML = acts.map(function (a, i) { return '<div class="le-opt' + (i === 0 ? ' sel' : '') + '" data-i="' + i + '"><span class="le-ic" style="color:#ffcc00">✦</span><span class="le-lab">' + esc(a.title) + '</span></div>'; }).join('');
    menu._acts = acts; menu._i = 0;
    const xy = caretXY(s); place(menu, xy.x + 54, xy.y, false);
  }
  menu.addEventListener('mousedown', function (e) { const o = e.target.closest('.le-opt'); if (o) { e.preventDefault(); const a = menu._acts[+o.dataset.i]; menu.hidden = true; applyEdits(a.edits, a.cursor); } });
  gutter.addEventListener('mousedown', function (e) {
    const m = e.target.closest('.nt'); if (!m) return;
    e.preventDefault();
    const lines = ta.value.split('\n'); let off = 0; const ln = +m.dataset.line;
    for (let i = 0; i < ln - 1; i++) off += lines[i].length + 1;
    off += /^\s*/.exec(lines[ln - 1] || '')[0].length;
    ta.focus({ preventScroll: true }); ta.setSelectionRange(off, off); onCursor();
    explainHere();
  });
  function startRename() {
    const off = ta.selectionStart; fresh();
    // every use in the files of the editor, also inside what the project does not use of a library
    const found = renameOccurrences(state.files, state.side, file, off); const tg = found ? found.target : null;
    if (!tg) return toast('Put the cursor on one of your own names to rename it.');
    const old = state.files[tg.file].slice(tg.s, tg.e);
    menu.innerHTML = '<div class="le-rename"><input type="text" value="' + esc(old) + '" aria-label="New name"><span>Enter to rename, Escape to cancel</span></div>';
    const xy = caretXY(off); place(menu, xy.x + 54 - 20, xy.y, false);
    const inp = $('input', menu); inp.focus(); inp.select();
    inp.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { menu.hidden = true; ta.focus({ preventScroll: true }); }
      if (e.key === 'Enter') {
        // Enter only commits. Its own key is stopped here: the focus goes back to the text below, and a key that is not
        // stopped would then type a line break into the source.
        e.preventDefault();
        const nv = inp.value.trim(); menu.hidden = true;
        if (!(typeof heReserved === 'function' ? /^[A-Za-z_\u05d0-\u05ea][\w\u05d0-\u05ea]*$/ : /^[A-Za-z_]\w*$/).test(nv)) {   /* hebrew */ toast('A name starts with a letter and has only letters, digits and _.', true); ta.focus({ preventScroll: true }); return; }
        if (typeof heReserved === 'function' ? heReserved(nv) : KEYWORDS.has(nv)) /* hebrew */ { toast("'" + nv + "' is a reserved word.", true); ta.focus({ preventScroll: true }); return; }
        const occ = found.occ; const before = sourceNow();
        if (typeof heNameFits === 'function' && !heNameFits(nv, occ.concat([tg]).map(function (o) { return state.files[o.file]; }))) { toast('This file is written in English: its names take English letters.', true); ta.focus({ preventScroll: true }); return; }   // hebrew
        applyEdits(occ.map(function (o) { return { file: o.file, s: o.s, e: o.e, text: nv }; }));
        if (nv !== old) recordRename(old, nv, before);
        toast('Renamed ' + occ.length + ' occurrence' + (occ.length === 1 ? '' : 's') + '.');
      }
    });
  }

  // ---- input handling
  function onInput(e) {
    if (suppress) return;
    state.files[file] = ta.value;
    paint(); scheduleAnalysis();
    const ch = e && e.inputType === 'insertText' && e.data && e.data.length === 1 ? e.data : null;
    const del = e && e.inputType && e.inputType.indexOf('delete') === 0;
    if (ch && /[A-Za-z_\u05d0-\u05ea@.(,:{"+=> ]/.test(ch)) openSuggest(/[A-Za-z_\u05d0-\u05ea]/.test(ch) ? null : ch, false);   // hebrew
    else if (del && !sug.hidden) openSuggest(null, false);
    else if (!ch || !/[\w\u05d0-\u05ea]/.test(ch)) closeSuggest();   // hebrew
    showSignature();
  }
  function onCursor() {
    const off = ta.selectionStart; const lc = lineColOf(ta.value, off);
    state.cursor = { file: file, offset: off, line: lc.line, col: lc.col };
    curline.style.top = (PAD_TOP + (lc.line - 1) * LH) + 'px';
    const b = $('b', gutter); const want = String(lc.line);
    if (!b || b.textContent !== want) paint();
    if (typeof onCursorMoved === 'function') onCursorMoved();
  }
  ta.addEventListener('input', onInput);
  document.addEventListener('selectionchange', function () { if (document.activeElement === ta) { onCursor(); if (!sug.hidden) { const off = ta.selectionStart; if (off < sugWordStart || /\s/.test(ta.value.slice(sugWordStart, off))) closeSuggest(); } showSignature(); } });
  scroller.addEventListener('scroll', function () { closeSuggest(); hideTip(); sigBox.hidden = true; menu.hidden = true; });
  ta.addEventListener('blur', function () { setTimeout(function () { if (document.activeElement !== ta && !menu.contains(document.activeElement)) { closeSuggest(); sigBox.hidden = true; } }, 120); });
  const PAIRS = { '(': ')', '[': ']', '{': '}', '"': '"' };
  ta.addEventListener('keydown', function (e) {
    const s = ta.selectionStart, en = ta.selectionEnd, t = ta.value;
    const mod = e.ctrlKey || e.metaKey;
    if (!menu.hidden && menu._acts && !$('input', menu)) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const n = menu._acts.length; menu._i = (menu._i + (e.key === 'ArrowDown' ? 1 : n - 1)) % n; $$('.le-opt', menu).forEach(function (o, i) { o.classList.toggle('sel', i === menu._i); }); return; }
      if (e.key === 'Enter') { e.preventDefault(); const a = menu._acts[menu._i]; menu.hidden = true; applyEdits(a.edits, a.cursor); return; }
      if (e.key === 'Escape') { e.preventDefault(); menu.hidden = true; return; }
      menu.hidden = true;
    }
    if (!sug.hidden) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const n = sugItems.length; sugIndex = (sugIndex + (e.key === 'ArrowDown' ? 1 : n - 1)) % n; renderSuggest(); return; }
      if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); accept(); return; }
      if (e.key === 'Escape') { e.preventDefault(); closeSuggest(); return; }
    } else if (e.key === 'Escape') { sigBox.hidden = true; hideTip(); }
    if (mod && e.key === ' ') { e.preventDefault(); if (e.shiftKey) showSignature(); else openSuggest(null, true); return; }
    if (e.key === 'F12') { e.preventDefault(); const d = definitionAt(fresh(), file, s); if (d) api.reveal(d.file, d.s, d.e); else toast('No definition found for this.'); return; }
    if (e.key === 'F2') { e.preventDefault(); startRename(); return; }
    if (mod && e.key === '.') { e.preventDefault(); showActions(); return; }
    if (mod && !e.shiftKey && (e.key === 'i' || e.key === 'I')) { e.preventDefault(); onCursor(); explainHere(); return; }
    if (mod && e.key === '/') {
      e.preventDefault();
      const ls = t.lastIndexOf('\n', s - 1) + 1; let le2 = t.indexOf('\n', en > s && t[en - 1] === '\n' ? en - 1 : en); if (le2 < 0) le2 = t.length;
      const lines = t.slice(ls, le2).split('\n'); const all = lines.every(function (l) { return !l.trim() || /^\s*\/\//.test(l); });
      const out = lines.map(function (l) { return !l.trim() ? l : all ? l.replace(/^(\s*)\/\/ ?/, '$1') : l.replace(/^(\s*)/, '$1// '); }).join('\n');
      insert(out, ls, le2, 0, out.length); return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      if (s !== en && t.slice(s, en).indexOf('\n') >= 0) {
        const ls = t.lastIndexOf('\n', s - 1) + 1; const block = t.slice(ls, en);
        const out = e.shiftKey ? block.replace(/^ {1,4}/gm, '') : block.replace(/^(?=.)/gm, '    ');
        insert(out, ls, en, 0, out.length);
      } else if (e.shiftKey) { const ls = t.lastIndexOf('\n', s - 1) + 1; const m = /^ {1,4}/.exec(t.slice(ls)); if (m) insert('', ls, ls + m[0].length, Math.max(0, s - ls - m[0].length)); }
      else insert('    '.slice(0, 4 - ((s - (t.lastIndexOf('\n', s - 1) + 1)) % 4)), s, en);
      return;
    }
    if (e.key === 'Enter' && !mod && !e.altKey) {
      e.preventDefault();
      const ls = t.lastIndexOf('\n', s - 1) + 1; const indent = /^[ \t]*/.exec(t.slice(ls, s))[0];
      const prev = t.slice(ls, s).replace(/\s+$/, '').slice(-1), nextCh = t[en];
      const opens = prev === '{' || prev === '(' || prev === '[';
      if (opens && (nextCh === '}' || nextCh === ')' || nextCh === ']')) insert('\n' + indent + '    \n' + indent, s, en, indent.length + 5);
      else insert('\n' + indent + (opens ? '    ' : ''), s, en);
      ensureVisible(ta.selectionStart);
      return;
    }
    if (PAIRS[e.key] && !mod && !e.altKey) {
      const inStr = (function () { const ls = t.lastIndexOf('\n', s - 1) + 1; return (t.slice(ls, s).split('"').length - 1) % 2 === 1; })();
      if (e.key === '"') { if (t[s] === '"' && s === en) { e.preventDefault(); ta.setSelectionRange(s + 1, s + 1); return; } if (inStr) return; }
      if (inStr && e.key !== '{') return;
      if (s !== en) { e.preventDefault(); const mid = t.slice(s, en); insert(e.key + mid + PAIRS[e.key], s, en, 1, 1 + mid.length); return; }
      if (!t[s] || /[\s)\]},"]/.test(t[s])) { e.preventDefault(); insert(e.key + PAIRS[e.key], s, en, 1); onInput({ inputType: 'insertText', data: e.key }); return; }
    }
    if ((e.key === ')' || e.key === ']' || e.key === '}') && t[s] === e.key && s === en) { e.preventDefault(); ta.setSelectionRange(s + 1, s + 1); return; }
    if (e.key === 'Backspace' && s === en && s > 0 && PAIRS[t[s - 1]] && t[s] === PAIRS[t[s - 1]]) { e.preventDefault(); insert('', s - 1, s + 1); return; }
  });

  function saveView() { if (file) views[file] = { sel: [ta.selectionStart, ta.selectionEnd], top: scroller.scrollTop, left: scroller.scrollLeft }; }
  function applyEdits(edits, cursor) {
    edits = takeSideEdits(edits);   // an edit of a decisions file goes into the decisions files: it never makes a file of the project
    const byFile = {};
    edits.forEach(function (ed) { (byFile[ed.file] = byFile[ed.file] || []).push(ed); });
    Object.keys(byFile).forEach(function (f) {
      const list = byFile[f].slice().sort(function (a, b) { return b.s - a.s; });
      // in the open file, go through the browser's own editing so that undo keeps working
      if (f === file) { list.forEach(function (ed) { insert(ed.text, ed.s, ed.e); }); return; }
      let t = state.files[f];
      list.forEach(function (ed) { t = t.slice(0, ed.s) + ed.text + t.slice(ed.e); });
      state.files[f] = t;
    });
    runAnalysis(); paint();
    if (cursor) api.reveal(cursor.file, cursor.offset, cursor.offset);
  }
  const api = {
    kind: 'lite',
    label: 'built-in editor',
    setFiles: function () { Object.keys(views).forEach(function (k) { delete views[k]; }); file = null; },
    show: function (f) {
      if (f === file) return;
      saveView(); file = f; closeSuggest(); hideTip(); sigBox.hidden = true; menu.hidden = true;
      setValue(state.files[f] || '');
      const v = views[f];
      if (v) { ta.setSelectionRange(v.sel[0], v.sel[1]); scroller.scrollTop = v.top; scroller.scrollLeft = v.left; } else { ta.setSelectionRange(0, 0); scroller.scrollTop = 0; scroller.scrollLeft = 0; }
      onCursor();
    },
    setText: function (f, t) { state.files[f] = t; if (f === file) setValue(t); },
    reveal: function (f, s, e) { if (typeof openFile === 'function') openFile(f); ta.focus({ preventScroll: true }); ta.setSelectionRange(s, e === undefined ? s : e); ensureVisible(s); onCursor(); },
    applyEdits: applyEdits,
    insertSnippet: function (snip) {
      const s = ta.selectionStart, t = ta.value; const ls = t.lastIndexOf('\n', s - 1) + 1; const indent = /^[ \t]*/.exec(t.slice(ls, s))[0];
      const ex = expandSnippet(snip, indent); insert(ex.text, s, ta.selectionEnd, ex.sel[0], ex.sel[1]);
    },
    triggerSuggest: function () { ta.focus({ preventScroll: true }); openSuggest(null, true); },
    showCommands: function () { showShortcuts(); },
    format: function () { const out = formatText(ta.value); if (out !== ta.value) { const pos = ta.selectionStart; insert(out, 0, ta.value.length, Math.min(pos, out.length)); } toast('Formatted.'); },
    focus: function () { ta.focus({ preventScroll: true }); },
    refresh: function () { if (file) paint(); },
    layout: function () {}
  };
  return api;
}

// ---------------------------------------------------------------- 11. MONACO
const MONACO_SOURCES = [
  { loader: 'https://cdnjs.cloudflare.com/ajax/libs/monaco-editor/0.52.2/min/vs/loader.min.js', base: 'https://cdnjs.cloudflare.com/ajax/libs/monaco-editor/0.52.2/min' },
  { loader: 'https://cdn.jsdelivr.net/npm/monaco-editor@0.52.2/min/vs/loader.js', base: 'https://cdn.jsdelivr.net/npm/monaco-editor@0.52.2/min' }
];
function loadMonaco(onReady, onFail) {
  let settled = false;
  const giveUp = function () { if (settled) return; settled = true; onFail(); };
  const attempt = function (i) {
    if (settled) return;
    if (navigator.onLine === false) return giveUp();
    if (i >= MONACO_SOURCES.length) return giveUp();
    const src = MONACO_SOURCES[i];
    const s = document.createElement('script'); s.src = src.loader; s.async = true;
    let dead = false;
    const next = function () { if (dead || settled) return; dead = true; clearTimeout(timer); s.remove(); try { window.require = undefined; window.define = undefined; } catch (e) { /* ignore */ } attempt(i + 1); };
    const timer = setTimeout(next, 6000);
    s.onerror = next;
    s.onload = function () {
      if (dead || settled) return;
      try {
        window.require.config({ paths: { vs: src.base + '/vs' } });
        window.MonacoEnvironment = { getWorkerUrl: function () {
          return 'data:text/javascript;charset=utf-8,' + encodeURIComponent("self.MonacoEnvironment={baseUrl:'" + src.base + "/'};importScripts('" + src.base + "/vs/base/worker/workerMain.js');");
        } };
        window.require(['vs/editor/editor.main'], function () { if (dead || settled) return; clearTimeout(timer); settled = true; onReady(window.monaco); }, next);
      } catch (e) { next(); }
    };
    document.head.appendChild(s);
  };
  attempt(0);
}
function createMonacoHost(root, monaco) {
  const models = {}, views = {};
  let editor = null, current = null, applying = false;
  const fileOf = function (model) { for (const f in models) if (models[f] === model) return f; return null; };
  const rangeOf = function (model, s, e) { const a = model.getPositionAt(s), b = model.getPositionAt(e); return new monaco.Range(a.lineNumber, a.column, b.lineNumber, b.column); };
  const toEdit = function (ed) { const m = models[ed.file]; return { resource: m.uri, versionId: undefined, textEdit: { range: rangeOf(m, ed.s, ed.e), text: ed.text } }; };

  monaco.languages.register({ id: 'kavana', extensions: ['.kav'], aliases: ['Kavana'] });
  monaco.languages.setLanguageConfiguration('kavana', {
    comments: { lineComment: '//', blockComment: ['/*', '*/'] },
    brackets: [['{', '}'], ['[', ']'], ['(', ')']],
    autoClosingPairs: [{ open: '{', close: '}' }, { open: '[', close: ']', notIn: ['string'] }, { open: '(', close: ')', notIn: ['string'] }, { open: '"', close: '"', notIn: ['string'] }],
    surroundingPairs: [{ open: '{', close: '}' }, { open: '[', close: ']' }, { open: '(', close: ')' }, { open: '"', close: '"' }],
    wordPattern: /[A-Za-z_][A-Za-z0-9_]*/
  });
  monaco.languages.setMonarchTokensProvider('kavana', {
    defaultToken: '',
    tokenizer: {
      root: [
        [/\/\/.*$/, 'comment'],
        [/\/\*/, 'comment', '@comment'],
        [/@[A-Za-z_]\w*/, 'annotation'],
        [/#[0-9A-Fa-f]{3,8}\b/, 'number.hex'],
        // the three lines of a description, each in its own color
        [/\b(human|intent|agent|unclear)(?=\s*:)/, { token: 'variable.wkey', next: '@wkey.$1' }],
        [/=>/, { token: 'keyword.flow', next: '@wopen.human' }],
        [/\bwhen\b(?!\s*:)/, { token: 'keyword.flow', next: '@wopen.human' }],
        [/\bwebpart(?=\s*\()/, { token: 'keyword.flow', next: '@wopen.human' }],
        // the words that stand in place of website, with their words in brackets
        [/\b(?:website|app|webapp|mobile-app|desktop-app)(?=\s*\()/, { token: 'keyword.flow', next: '@wopen.human' }],
        [/\b(?:from|version)(?=\s*")/, 'keyword'],
        [/\bmood(?=\s*:)/, { token: 'variable.name', next: '@wkey.human' }],
        [/\b(?:website|library|import|page|webpart|interface|data|database|table|service|setting|function|var|role|api|theme|layout)\b(?!\s*:)/, 'keyword'],
        [/\b(?:app|webapp|mobile-app|desktop-app|freedom-zone)\b(?!\s*:)/, 'keyword'],
        [/\b(?:on|implements|at|body|new|return)\b(?!\s*:)/, 'keyword.flow'],
        [/\b(?:true|false)\b/, 'constant'],
        [/\b(?:text|number|bool|color|image|url|email|date|money|ms|secret)\b(?!\s*[:(])/, 'type'],
        [/[A-Z]\w*/, 'type'],
        [/[a-z_]\w*(?=\s*\()/, 'function'],
        [/[a-z_]\w*(?=\s*:)/, 'variable.name'],
        [/[a-z_]\w*/, 'identifier'],
        [/-?\d+(?:\.\d+)?/, 'number'],
        [/"""/, 'string', '@mstring'],
        [/"(?:[^"\\]|\\.)*$/, 'string.invalid'],
        [/"/, 'string', '@string'],
        [/[{}()\[\]]/, '@brackets'],
        [/->|[,;:.=+?]/, 'delimiter']
      ],
      wkey: [
        [/[ \t]+/, ''],
        [/:/, { token: 'delimiter', switchTo: '@wopen.$S2' }],
        [/(?=.)/, { token: '', next: '@pop' }]
      ],
      wopen: [
        [/[ \t\r\n]+/, ''],
        [/[(]/, 'delimiter'],
        [/"""/, { token: 'string.$S2', switchTo: '@wmstr.$S2' }],
        [/"(?:[^"\\]|\\.)*$/, { token: 'string.invalid', next: '@pop' }],
        [/"/, { token: 'string.$S2', switchTo: '@wstr.$S2' }],
        [/(?=.)/, { token: '', next: '@pop' }]
      ],
      wstr: [
        [/\{[A-Za-z_][\w.]*\}/, 'variable.placeholder'],
        [/[^"\\{]+/, 'string.$S2'],
        [/\\./, 'string.$S2'],
        [/\{/, 'string.$S2'],
        [/"/, { token: 'string.$S2', next: '@pop' }]
      ],
      wmstr: [[/\{[A-Za-z_][\w.]*\}/, 'variable.placeholder'], [/"""/, { token: 'string.$S2', next: '@pop' }], [/[^"{]+/, 'string.$S2'], [/["{]/, 'string.$S2']],
      string: [[/\{[A-Za-z_][\w.]*\}/, 'variable.placeholder'], [/[^"\\{]+/, 'string'], [/\\./, 'string.escape'], [/\{/, 'string'], [/"/, { token: 'string', next: '@pop' }]],
      mstring: [[/"""/, { token: 'string', next: '@pop' }], [/[^"]+/, 'string'], [/"/, 'string']],
      comment: [[/[^*/]+/, 'comment'], [/\*\//, { token: 'comment', next: '@pop' }], [/[*/]/, 'comment']]
    }
  });
  monaco.editor.defineTheme('kavana-dark', { base: 'vs-dark', inherit: true, colors: {}, rules: [
    { token: 'keyword', foreground: '569CD6' }, { token: 'keyword.flow', foreground: 'C586C0' }, { token: 'type', foreground: '4EC9B0' },
    { token: 'function', foreground: 'DCDCAA' }, { token: 'variable.name', foreground: '9CDCFE' }, { token: 'identifier', foreground: '9CDCFE' },
    { token: 'string', foreground: 'CE9178' }, { token: 'string.invalid', foreground: 'F44747' },
    { token: 'string.human', foreground: 'D9B38C', fontStyle: 'italic' }, { token: 'string.intent', foreground: 'E8C268' }, { token: 'string.agent', foreground: '7FC8C2' }, { token: 'string.unclear', foreground: 'F48771' },
    { token: 'variable.wkey', foreground: '8A8A8A' },
    { token: 'variable.placeholder', foreground: '9CDCFE', fontStyle: 'bold' }, { token: 'number', foreground: 'B5CEA8' }, { token: 'number.hex', foreground: 'B5CEA8' },
    { token: 'annotation', foreground: 'D7BA7D' }, { token: 'comment', foreground: '6A9955' }, { token: 'constant', foreground: '569CD6' }, { token: 'delimiter', foreground: 'D4D4D4' }
  ] });

  const CK = monaco.languages.CompletionItemKind;
  const KIND = { libpart: CK.Class, webpart: CK.Module, keyword: CK.Keyword, argname: CK.Field, field: CK.Field, value: CK.Value, 'enum': CK.EnumMember, instance: CK.Variable, param: CK.Variable,
    signal: CK.Event, type: CK.TypeParameter, data: CK.Struct, 'interface': CK.Interface, decorator: CK.Constant, snippet: CK.Snippet, themeKey: CK.Color, page: CK.File, 'function': CK.Function, service: CK.Module, table: CK.Struct, 'var': CK.Constant, library: CK.Folder, role: CK.Constant, zone: CK.Module };
  monaco.languages.registerCompletionItemProvider('kavana', {
    triggerCharacters: ['@', '.', '(', ',', ':', '{', '"', '+', '=', '>', ' '],
    provideCompletionItems: function (model, position, context) {
      const A = fresh(); const f = fileOf(model); if (!f) return { suggestions: [] };
      const off = model.getOffsetAt(position);
      const items = complete(A, f, off, context.triggerCharacter || null);
      const w = model.getWordUntilPosition(position);
      const range = new monaco.Range(position.lineNumber, w.startColumn, position.lineNumber, w.endColumn);
      const before = w.startColumn > 1 ? model.getValueInRange(new monaco.Range(position.lineNumber, w.startColumn - 1, position.lineNumber, w.startColumn)) : '';
      const after = model.getValueInRange(new monaco.Range(position.lineNumber, w.endColumn, position.lineNumber, w.endColumn + 1));
      const lead = (before === ':' || before === ',') ? ' ' : '';
      return { suggestions: items.map(function (it) {
        let ins = it.insert, r = range;
        if (ins[0] === '"' && before === '"') ins = ins.slice(1);
        if (ins[ins.length - 1] === '"' && after === '"') r = new monaco.Range(position.lineNumber, w.startColumn, position.lineNumber, w.endColumn + 1);
        return { label: it.detail ? { label: it.label, description: it.detail } : it.label, kind: KIND[it.kind] || CK.Text, insertText: lead + ins, range: r,
          insertTextRules: it.snippet ? monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet : undefined,
          documentation: it.doc ? { value: it.doc } : undefined, sortText: String(it.sort || it.label), filterText: it.filter || it.label,
          command: it.retrigger === 'suggest' ? { id: 'editor.action.triggerSuggest', title: '' } : it.retrigger === 'hints' ? { id: 'editor.action.triggerParameterHints', title: '' } : undefined };
      }) };
    }
  });
  monaco.languages.registerHoverProvider('kavana', { provideHover: function (model, position) {
    const f = fileOf(model); if (!f) return null;
    const h = hoverAt(fresh(), f, model.getOffsetAt(position)); if (!h) return null;
    return { range: rangeOf(model, h.s, h.e), contents: [{ value: h.md }] };
  } });
  monaco.languages.registerSignatureHelpProvider('kavana', { signatureHelpTriggerCharacters: ['(', ','], signatureHelpRetriggerCharacters: [':', ' '],
    provideSignatureHelp: function (model, position) {
      const f = fileOf(model); if (!f) return null;
      const s = signatureAt(fresh(), f, model.getOffsetAt(position)); if (!s) return null;
      let at = s.label.indexOf('(') + 1;
      const params = s.params.map(function (p) { const st = s.label.indexOf(p.label, at); at = st + p.label.length; return { label: [st, st + p.label.length], documentation: { value: p.doc } }; });
      return { value: { signatures: [{ label: s.label, documentation: { value: '*' + s.kind + '*' + (s.doc ? '. ' + s.doc : '') }, parameters: params }], activeSignature: 0, activeParameter: s.active }, dispose: function () {} };
    } });
  monaco.languages.registerDefinitionProvider('kavana', { provideDefinition: function (model, position) {
    const f = fileOf(model); if (!f) return null;
    const d = definitionAt(fresh(), f, model.getOffsetAt(position)); if (!d || !models[d.file]) return null;
    return { uri: models[d.file].uri, range: rangeOf(models[d.file], d.s, d.e) };
  } });
  monaco.languages.registerReferenceProvider('kavana', { provideReferences: function (model, position) {
    const f = fileOf(model); if (!f) return [];
    const A = fresh(); const t = targetAt(A, f, model.getOffsetAt(position)); if (!t) return [];
    return occurrencesOf(A, t).filter(function (o) { return models[o.file]; }).map(function (o) { return { uri: models[o.file].uri, range: rangeOf(models[o.file], o.s, o.e) }; });
  } });
  monaco.languages.registerRenameProvider('kavana', {
    provideRenameEdits: function (model, position, newName) {
      const f = fileOf(model); fresh();
      const found = f ? renameOccurrences(state.files, state.side, f, model.getOffsetAt(position)) : null; const t = found ? found.target : null;
      if (!t) return { edits: [], rejectReason: 'Only your own names can be renamed.' };
      if (!/^[A-Za-z_]\w*$/.test(newName) || KEYWORDS.has(newName)) return { edits: [], rejectReason: "'" + newName + "' is not a valid name." };
      const occ = found.occ.filter(function (o) { return models[o.file]; });
      // Monaco writes these edits itself, a moment after it was given them. The Changes panel is told once they are in.
      const before = sourceNow(); const old = occ.length ? before.files[occ[0].file].slice(occ[0].s, occ[0].e) : '';
      const want = applyEditsTo(before.files, occ.map(function (o) { return { file: o.file, s: o.s, e: o.e, text: newName }; }));
      let tries = 0;
      const look = function () {
        if (Object.keys(want).every(function (f) { return state.files[f] === want[f]; })) { if (old && old !== newName) recordRename(old, newName, before); return; }
        if (++tries < 20) setTimeout(look, 50);
      };
      setTimeout(look, 0);
      return { edits: occ.map(function (o) { return toEdit({ file: o.file, s: o.s, e: o.e, text: newName }); }) };
    },
    resolveRenameLocation: function (model, position) {
      const f = fileOf(model); fresh(); const off = model.getOffsetAt(position);
      // the same reading as the rename itself: a name inside what the project does not use of a library can be renamed too
      const found = f ? renameOccurrences(state.files, state.side, f, off) : null;
      if (!found) return { rejectReason: 'Only your own names can be renamed.', range: new monaco.Range(position.lineNumber, position.column, position.lineNumber, position.column), text: '' };
      return { range: rangeOf(model, found.at.s, found.at.e), text: state.files[f].slice(found.at.s, found.at.e) };
    }
  });
  const SK = monaco.languages.SymbolKind;
  const SYM = { website: SK.Package, page: SK.File, webpart: SK.Class, 'interface': SK.Interface, signal: SK.Event, data: SK.Struct, field: SK.Field, 'var': SK.Constant, database: SK.Namespace, table: SK.Struct, service: SK.Module, 'function': SK.Function,
    use: SK.Object, custom: SK.String, on: SK.Event, when: SK.Event, theme: SK.Property, layout: SK.Property, body: SK.Property, 'return': SK.Key, role: SK.Constant, api: SK.Namespace, entry: SK.Function, library: SK.Package, 'import': SK.Namespace, zone: SK.Module };
  monaco.languages.registerDocumentSymbolProvider('kavana', { provideDocumentSymbols: function (model) {
    const f = fileOf(model); if (!f) return [];
    const conv = function (s) { return { name: s.name, detail: s.detail || '', kind: SYM[s.kind] || SK.Object, tags: [], range: rangeOf(model, s.s, s.e), selectionRange: rangeOf(model, s.ss, s.se), children: s.children.map(conv) }; };
    return symbolsOf(fresh(), f).map(conv);
  } });
  monaco.languages.registerCodeActionProvider('kavana', { provideCodeActions: function (model, range, context) {
    const f = fileOf(model); if (!f) return { actions: [], dispose: function () {} };
    const acts = actionsFor(fresh(), f, model.getOffsetAt(range.getStartPosition()), model.getOffsetAt(range.getEndPosition()));
    return { dispose: function () {}, actions: acts.map(function (a) {
      return { title: a.title, kind: a.kind === 'refactor' ? 'refactor.extract' : 'quickfix', isPreferred: !!a.preferred,
        diagnostics: a.diag ? context.markers.filter(function (m) { return m.code === a.diag.code && m.message === a.diag.msg; }) : [], edit: { edits: a.edits.map(toEdit) },
        command: a.cursor && cursorCommand ? { id: cursorCommand, title: 'Place the cursor', arguments: [a.cursor.file, a.cursor.offset] } : undefined };
    }) };
  } });
  // after a fix that writes an empty description, the caret goes inside the quotes
  let cursorCommand = null;
  try {
    if (monaco.editor.registerCommand) { monaco.editor.registerCommand('kavana.placeCursor', function (accessor, f, offset) { setTimeout(function () { if (models[f]) api.reveal(f, offset, offset); }, 0); }); cursorCommand = 'kavana.placeCursor'; }
  } catch (e) { cursorCommand = null; }
  monaco.languages.registerDocumentFormattingEditProvider('kavana', { provideDocumentFormattingEdits: function (model) { return [{ range: model.getFullModelRange(), text: formatText(model.getValue()) }]; } });
  monaco.languages.registerColorProvider('kavana', {
    provideDocumentColors: function (model) {
      const f = fileOf(model); const A = fresh(); if (!f || !A.files[f]) return [];
      return A.files[f].toks.filter(function (t) { return t.t === 'color' && !t.bad; }).map(function (t) {
        const c = hexToRgb(t.v); let a = 1; const x = t.v.slice(1);
        if (x.length === 8) a = parseInt(x.slice(6, 8), 16) / 255; else if (x.length === 4) a = parseInt(x[3] + x[3], 16) / 255;
        return { range: rangeOf(model, t.s, t.e), color: { red: c.r / 255, green: c.g / 255, blue: c.b / 255, alpha: a } };
      });
    },
    provideColorPresentations: function (model, info) {
      const h = function (v) { return ('0' + Math.round(v * 255).toString(16)).slice(-2).toUpperCase(); };
      const c = info.color; return [{ label: '#' + h(c.red) + h(c.green) + h(c.blue) + (c.alpha < 1 ? h(c.alpha) : '') }];
    }
  });
  monaco.editor.registerEditorOpener({ openCodeEditor: function (source, resource, sel) {
    let f = null; for (const k in models) if (models[k].uri.toString() === resource.toString()) f = k;
    if (!f) return false;
    openFile(f);
    if (sel) { if (sel.startLineNumber !== undefined) { editor.setSelection(sel); editor.revealRangeInCenterIfOutsideViewport(sel); } else { editor.setPosition(sel); editor.revealPositionInCenterIfOutsideViewport(sel); } }
    editor.focus();
    return true;
  } });

  editor = monaco.editor.create(root, {
    model: null, theme: 'kavana-dark', automaticLayout: true, fontSize: 14, lineHeight: 21,
    fontFamily: 'Consolas, "Cascadia Mono", "Cascadia Code", "SF Mono", Menlo, monospace',
    minimap: { enabled: true, renderCharacters: false }, tabSize: 4, insertSpaces: true, detectIndentation: false, scrollBeyondLastLine: true, smoothScrolling: true, glyphMargin: true,
    bracketPairColorization: { enabled: true }, guides: { bracketPairs: true, indentation: true }, renderLineHighlight: 'all', padding: { top: 8 },
    quickSuggestions: { other: true, comments: false, strings: true }, wordBasedSuggestions: 'off', suggest: { showWords: false, snippetsPreventQuickSuggestions: false, preview: false },
    parameterHints: { enabled: true }, fixedOverflowWidgets: true, colorDecorators: true, stickyScroll: { enabled: true },
    unicodeHighlight: { ambiguousCharacters: false, invisibleCharacters: false, nonBasicASCII: false }, 'semanticHighlighting.enabled': false
  });
  editor.onDidChangeCursorPosition(function (e) {
    const m = editor.getModel(); if (!m) return;
    state.cursor = { file: current, offset: m.getOffsetAt(e.position), line: e.position.lineNumber, col: e.position.column };
    onCursorMoved();
  });
  editor.onMouseDown(function (e) {
    // a click on a note mark in the margin opens the note
    if (e.target && e.target.type === monaco.editor.MouseTargetType.GUTTER_GLYPH_MARGIN && e.target.position && (state.noteMarks[current] || {})[e.target.position.lineNumber]) {
      const m = editor.getModel(); const ln = e.target.position.lineNumber;
      editor.setPosition({ lineNumber: ln, column: m.getLineFirstNonWhitespaceColumn(ln) || 1 });
      explainHere();
    }
  });
  const addAction = function (id, label, keys, run, menu) { editor.addAction({ id: id, label: label, keybindings: keys, run: run, contextMenuGroupId: menu ? 'navigation' : undefined, contextMenuOrder: menu ? 0.1 : undefined }); };
  addAction('kavana.explain', 'Kavana: Explain this line', [monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyI], function () { explainHere(); }, true);
  if (!EXISTING_CODE) {
    addAction('kavana.build', 'Kavana: Build (check, review, plan, record)', [monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.KeyB], function () { build(); });
    addAction('kavana.copyPrompt', 'Kavana: Copy the full prompt for your agent', [], function () { copyPrompt(); });
  }
  addAction('kavana.save', 'Kavana: Save', [monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS], function () { saveSoon(); toast('Saved in this browser.'); });
  addAction('kavana.reset', PROJECT ? 'Kavana: Put the page back as it was made' : 'Kavana: Reset this sample', [], function () { resetSample(); });
  addAction('kavana.toggleSidebar', 'View: Toggle sidebar', [monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyB], function () { toggleSidebar(); });
  addAction('kavana.togglePanel', 'View: Toggle panel', [monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyJ], function () { togglePanel(); });
  ['preview', 'map', 'review', 'brief', 'plan', 'guide'].forEach(function (t) { if (!(PROJECT && t === 'guide')) addAction('kavana.show.' + t, 'View: Show ' + t.charAt(0).toUpperCase() + t.slice(1), [], function () { showAux(t); }); });
  if (!PROJECT) Object.keys(SAMPLES).forEach(function (id) { addAction('kavana.sample.' + id, 'Kavana: Open sample "' + SAMPLES[id].title + '"', [], function () { openSample(id); }); });

  const SEV = { error: monaco.MarkerSeverity.Error, warning: monaco.MarkerSeverity.Warning, info: monaco.MarkerSeverity.Info, hint: monaco.MarkerSeverity.Hint };
  const decoIds = {};
  const W_CLASS = { human: 'kv-human', intent: 'kv-intent', agent: 'kv-agent', unclear: 'kv-unclear' };
  const api = {
    kind: 'monaco',
    label: 'Monaco editor',
    setFiles: function () {
      Object.keys(models).forEach(function (f) { models[f].dispose(); delete models[f]; delete views[f]; delete decoIds[f]; });
      current = null;
      Object.keys(state.files).forEach(function (f) { api.ensureModel(f); });
    },
    ensureModel: function (f) {
      if (models[f]) return models[f];
      const m = monaco.editor.createModel(state.files[f], 'kavana', monaco.Uri.parse('inmemory://kavana/' + state.sample + '/' + f + '?' + Date.now()));
      m.setEOL(monaco.editor.EndOfLineSequence.LF);
      m.onDidChangeContent(function () { state.files[f] = m.getValue(); if (!applying) scheduleAnalysis(); else state.dirty = true; });
      models[f] = m;
      return m;
    },
    show: function (f) {
      if (f === current) return;
      if (current && models[current]) views[current] = editor.saveViewState();
      current = f;
      editor.setModel(api.ensureModel(f));
      if (views[f]) editor.restoreViewState(views[f]);
      const p = editor.getPosition(); if (p) state.cursor = { file: f, offset: models[f].getOffsetAt(p), line: p.lineNumber, col: p.column };
    },
    setText: function (f, t) { state.files[f] = t; if (models[f] && models[f].getValue() !== t) models[f].setValue(t); },
    reveal: function (f, s, e) {
      openFile(f);
      const r = rangeOf(models[f], s, e === undefined ? s : e);
      editor.setSelection(r); editor.revealRangeInCenterIfOutsideViewport(r); editor.focus();
    },
    applyEdits: function (edits, cursor) {
      edits = takeSideEdits(edits);   // an edit of a decisions file goes into the decisions files: it never gets a model, so it never becomes a file of the project
      applying = true;
      const byFile = {};
      edits.forEach(function (ed) { api.ensureModel(ed.file); (byFile[ed.file] = byFile[ed.file] || []).push(ed); });
      Object.keys(byFile).forEach(function (f) {
        const m = models[f]; const ops = byFile[f].map(function (ed) { return { range: rangeOf(m, ed.s, ed.e), text: ed.text, forceMoveMarkers: true }; });
        if (f === current) { editor.pushUndoStop(); editor.executeEdits('kavana', ops); editor.pushUndoStop(); } else m.pushEditOperations([], ops, function () { return null; });
      });
      applying = false;
      runAnalysis();
      if (cursor) api.reveal(cursor.file, cursor.offset, cursor.offset);
    },
    insertSnippet: function (snip) { editor.focus(); const c = editor.getContribution('snippetController2'); if (c && c.insert) c.insert(snip); else editor.trigger('kavana', 'type', { text: expandSnippet(snip, '').text }); },
    triggerSuggest: function () { editor.focus(); editor.trigger('kavana', 'editor.action.triggerSuggest', {}); },
    showCommands: function () { editor.focus(); editor.trigger('kavana', 'editor.action.quickCommand', {}); },
    format: function () { editor.focus(); editor.getAction('editor.action.formatDocument').run(); },
    focus: function () { editor.focus(); },
    refresh: function () {
      const A = state.analysis; if (!A) return;
      Object.keys(models).forEach(function (f) {
        const fa = A.files[f]; const m = models[f];
        monaco.editor.setModelMarkers(m, 'kavana', !fa ? [] : fa.diags.map(function (d) {
          const r = rangeOf(m, Math.min(d.s, m.getValueLength()), Math.min(d.e, m.getValueLength()));
          return { startLineNumber: r.startLineNumber, startColumn: r.startColumn, endLineNumber: r.endLineNumber, endColumn: r.endColumn, message: d.msg, severity: SEV[d.sev] || SEV.hint, code: d.code, source: 'kavana',
            tags: d.code === 'K500' ? [monaco.MarkerTag.Unnecessary] : [] };
        }));
        // exact colors for the lines of every description, and a mark in the margin where the agent left a note
        const decos = [];
        if (fa) A.words.forEach(function (w) {
          if (w.file !== f) return;
          ['human', 'intent', 'agent', 'unclear'].forEach(function (k) {
            const n = w.node[k]; if (!n || !n.tok) return;
            decos.push({ range: rangeOf(m, Math.min(n.s, m.getValueLength()), Math.min(n.e, m.getValueLength())), options: { inlineClassName: W_CLASS[k] } });
          });
        });
        const marks = state.noteMarks[f] || {};
        Object.keys(marks).forEach(function (ln) {
          if (+ln > m.getLineCount()) return;
          decos.push({ range: new monaco.Range(+ln, 1, +ln, 1), options: { glyphMarginClassName: 'kv-note-glyph kv-note-' + marks[ln], glyphMarginHoverMessage: { value: marks[ln] === 'stale' ? 'A note from the agent, written before this place changed. Click to read it.' : 'The agent left a note here. Click to read it.' } } });
        });
        decoIds[f] = m.deltaDecorations(decoIds[f] || [], decos);
      });
    },
    layout: function () { editor.layout(); }
  };
  return api;
}
