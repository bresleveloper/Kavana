/* =====================================================================
   12. panels, commands and start-up
   ===================================================================== */
const ICON = {
  error: '<svg class="ic ic-error" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><circle cx="8" cy="8" r="6"/><path d="M5.8 5.8l4.4 4.4M10.2 5.8l-4.4 4.4"/></svg>',
  warning: '<svg class="ic ic-warning" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"><path d="M8 2.2 14.3 13H1.7z"/><path d="M8 6.5v3.2M8 11.3v.2"/></svg>',
  info: '<svg class="ic ic-info" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><circle cx="8" cy="8" r="6"/><path d="M8 7.3v3.6M8 5.1v.2"/></svg>',
  hint: '<svg class="ic ic-hint" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><circle cx="8" cy="8" r="6"/><path d="M8 7.3v3.6M8 5.1v.2"/></svg>',
  close: '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7"/></svg>',
  chevron: '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 6l4 4 4-4"/></svg>'
};
const FILE_ICON = '<span class="fileico" aria-hidden="true">{"}</span>';
const DECISIONS_ICON = '<span class="fileico md" aria-hidden="true">md</span>';
const plural = function (n, one, many) { return n + ' ' + (n === 1 ? one : many); };

// ---------------------------------------------------------------- files and tabs
function openFile(f) {
  if (!(f in state.files)) return;
  if (state.open.indexOf(f) < 0) state.open.push(f);
  state.active = f;
  $('#emptyEditor').hidden = true;
  host.show(f);
  renderTabs(); renderExplorer(); renderOutline(); renderBreadcrumbs(); renderStatus();
  if (state.sideView === 'catalog') renderCatalog();   // what the catalog offers follows the file that is open
  saveSoon();
}
function closeTab(f) {
  const i = state.open.indexOf(f); if (i < 0) return;
  state.open.splice(i, 1);
  if (state.active === f) {
    const nx = state.open[Math.min(i, state.open.length - 1)];
    if (nx) openFile(nx); else { state.active = null; $('#emptyEditor').hidden = false; renderTabs(); renderExplorer(); renderOutline(); renderBreadcrumbs(); }
  } else renderTabs();
  saveSoon();
}
// Where each file stands, as the explorer shows it: src/site.kav, libraries/Lights/lights.kav
function filePlaces() {
  const out = {};
  fileTree(Object.keys(state.files), state.analysis).forEach(function (d) { d.files.forEach(function (x) { out[x.key] = { folder: d.folder, name: x.name, lib: d.lib, out: d.out }; }); });
  return out;
}
function renderTabs() {
  const A = state.analysis; const places = filePlaces();
  $('#tabs').innerHTML = state.open.map(function (f) {
    const c = A && A.files[f] ? countDiags(A, f) : { error: 0, warning: 0 };
    const cls = c.error ? ' err' : c.warning ? ' warn' : '';
    const p = places[f] || { folder: 'src', name: f, lib: '' };
    // two files of two folders may have one name, so a file outside src says where it is from
    const from = p.lib || (p.folder === 'src' ? '' : p.folder.slice(p.folder.lastIndexOf('/') + 1));
    return '<div class="tab' + (f === state.active ? ' active' : '') + cls + '" role="tab" data-file="' + esc(f) + '" title="' + esc(p.folder + '/' + p.name) + '">' + FILE_ICON + '<span class="tab-name">' + esc(p.name) + '</span>' + (from ? '<i class="tab-dir">' + esc(from) + '</i>' : '') +
      (c.error + c.warning ? '<span class="badge-n">' + (c.error + c.warning) + '</span>' : '') + '<button class="x" data-close="' + esc(f) + '" title="Close" aria-label="Close ' + esc(p.name) + '">' + ICON.close + '</button></div>';
  }).join('');
}
let newFileRow = false, deleteAsk = null;
function renderExplorer() {
  const A = state.analysis;
  const many = Object.keys(state.files).length > 1;
  let h = '<div class="sec">' + ICON.chevron + ' ' + esc(SAMPLES[state.sample].title) + '</div>';
  // src holds the Kavana files of the project. A library stands in a folder of its own, next to it.
  // The decisions files are not files of the project: they are listed after the files of their folder, as what they are.
  fileTree(Object.keys(state.files), A, state.side).forEach(function (d) {
    h += '<div class="row folder"' + (d.out ? ' title="No import line names this folder, so the project does not read it."' : d.lib ? ' title="The folder of the library ' + esc(d.lib) + '"' : '') + '>' + ICON.chevron + '<span class="grow">' + esc(d.folder) + '</span>' +
      (d.lib ? '<span class="ftag">library ' + esc(d.lib) + '</span>' : d.out ? '<span class="ftag">not imported</span>' : '') + '</div>';
    d.files.forEach(function (x) {
      const f = x.key;
      const c = A && A.files[f] ? countDiags(A, f) : { error: 0, warning: 0 };
      if (deleteAsk === f) { h += '<div class="row active" style="padding-left:34px"><span class="grow">Delete ' + esc(x.name) + '?</span><button class="aux-btn" data-del-yes="' + esc(f) + '">Delete</button><button class="aux-btn" data-del-no="1">Keep</button></div>'; return; }
      h += '<div class="row' + (f === state.active ? ' active' : '') + (c.error ? ' err' : c.warning ? ' warn' : '') + (d.out ? ' out' : '') + '" style="padding-left:34px" data-file="' + esc(f) + '" tabindex="0">' + FILE_ICON + '<span class="grow">' + esc(x.name) + '</span>' +
        (c.error + c.warning ? '<span class="count">' + (c.error + c.warning) + '</span>' : '') + (many ? '<button class="x" data-del="' + esc(f) + '" title="Delete file" aria-label="Delete ' + esc(x.name) + '">' + ICON.close + '</button>' : '') + '</div>';
    });
    d.decisions.forEach(function (x) {
      const tip = x.at ? 'The decisions file of ' + x.at + '. The agents write it, so it has no tab. A click goes to the description that names it.' : 'A decisions file that no description names: ' + x.key + '. The agents write it, so it has no tab.';
      h += '<div class="row side' + (d.out ? ' out' : '') + '" style="padding-left:34px" data-side="' + esc(x.key) + '" data-at="' + esc(x.at) + '" tabindex="0" title="' + esc(tip) + '">' + DECISIONS_ICON + '<span class="grow">' + esc(x.name) + '</span><span class="ftag">decisions</span></div>';
    });
  });
  if (newFileRow) h += '<input class="row-input" id="newFileInput" placeholder="name.kav, or folder/name.kav" aria-label="New file name" style="margin-left:34px;width:calc(100% - 42px)">';
  h += '<div class="side-note">' + esc(SAMPLES[state.sample].blurb) + '<br><br>All files of a project share one namespace: a webpart declared in one file can be used in every other. A library is a folder of its own with names of its own. A file that imports it writes the name of the library in front: <code>Lights.Lamp</code>.<br><br>Your edits are kept in this browser. The reset button above ' + (PROJECT ? 'puts the page back as it was made' : 'restores the sample') + '.</div>';
  $('#explorerBody').innerHTML = h;
  if (newFileRow) { const inp = $('#newFileInput'); inp.focus(); }
}
function renderOutline() {
  const A = state.analysis; const f = state.active;
  if (!A || !f || !A.files[f]) { $('#outlineBody').innerHTML = '<div class="side-note">No file is open.</div>'; return; }
  const LETTER = { role: 'R', api: 'A', entry: 'e', library: 'L', 'import': 'im', website: 'W', page: 'pg', webpart: 'P', 'interface': 'I', signal: 's', data: 'D', field: 'f', 'var': 'c', database: 'DB', table: 'T', service: 'S', 'function': 'ƒ', use: '▪', custom: '"', on: 'on', when: 'w', theme: 't', layout: 'l', body: 'b', 'return': '↩', zone: 'z' };
  let h = '';
  const walk = function (list, d) { list.forEach(function (s) { h += '<div class="row" style="--d:' + d + '" data-s="' + s.ss + '" data-e="' + s.se + '" tabindex="0"><span class="sym sym-' + s.kind + '">' + (LETTER[s.kind] || '·') + '</span><span>' + esc(s.name) + '</span><span class="dim grow">' + esc(s.detail || '') + '</span></div>'; walk(s.children, d + 1); }); };
  walk(symbolsOf(A, f), 0);
  $('#outlineBody').innerHTML = h || '<div class="side-note">Nothing declared in this file yet.</div>';
}
function renderBreadcrumbs() {
  const A = state.analysis; const f = state.active;
  if (!f) { $('#breadcrumbs').innerHTML = ''; return; }
  const p = filePlaces()[f] || { folder: 'src', name: f };
  let h = p.folder.split('/').concat([p.name]).map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('<span class="sep">›</span>');
  if (A && A.files[f] && state.cursor.file === f) breadcrumbAt(A, f, state.cursor.offset).forEach(function (s) { h += '<span class="sep">›</span><button data-s="' + s.ss + '" data-e="' + s.se + '">' + esc(s.name) + '</button>'; });
  h += '<span class="grow"></span><button class="bc-ask" id="bcExplain" title="Explain this line (Ctrl+I)">Explain this line</button>';
  $('#breadcrumbs').innerHTML = h;
}

// ---------------------------------------------------------------- catalog
// What the catalog holds is worked out by catalogGroups, from the file that is open: each item writes what the
// tool reads in that file. This function only draws it.
function renderCatalog() {
  const q = ($('#catalogSearch').value || '').trim();
  const h = catalogGroups(fresh(), state.active, q).map(function (g) {
    return '<div class="cat-group">' + esc(g.title) + '</div>' + g.items.map(function (it) {
      return '<button class="cat-item" data-snip="' + esc(it.snip) + '"><b class="' + it.cls + '">' + (it.pre ? '<u>' + esc(it.pre) + '</u>' + esc(it.base) : esc(it.name)) + '</b>' +
        (it.sig ? '<i>' + (it.cls === 'deco' || it.cls === 'key' ? ' ' : '') + esc(it.sig) + '</i>' : '') + '<span>' + esc(it.doc) + '</span></button>';
    }).join('');
  }).join('');
  $('#catalogBody').innerHTML = h || '<div class="side-note">Nothing matches "' + esc(q) + '".</div>';
}

// ---------------------------------------------------------------- problems, output, notes
function renderProblems() {
  const A = state.analysis; if (!A) return;
  const tot = countDiags(A);
  $('#problemCount').textContent = tot.error + tot.warning + tot.info + (tot.hint || 0);
  const places = filePlaces();
  let h = '';
  A.order.forEach(function (f) {
    const ds = A.files[f].diags; if (!ds.length) return;
    h += '<div class="pfile">' + ICON.chevron + FILE_ICON + '<span>' + esc((places[f] || { name: f }).name) + '</span><span class="count">' + esc((places[f] || { folder: 'src' }).folder) + '</span><span class="badge">' + ds.length + '</span></div>';
    ds.forEach(function (d, i) {
      const lc = lineColOf(A.files[f].text, d.s);
      const btn = d.code === 'K311' ? '<button class="aux-btn" data-open-review="1" title="Open the Review tab">Review</button>' : d.fix ? '<button class="aux-btn" data-fix="' + esc(f) + '|' + i + '" title="' + esc(d.fix.title || 'Fix') + '">Fix</button>' : '';
      h += '<div class="prow" data-file="' + esc(f) + '" data-s="' + d.s + '" data-e="' + d.e + '" tabindex="0">' + ICON[d.sev] + '<span class="msg">' + esc(d.msg) + '</span>' + btn + '<span class="meta">' + d.code + ' [Ln ' + lc.line + ', Col ' + lc.col + ']</span></div>';
    });
  });
  $('#panelProblems').innerHTML = h || '<div class="pempty">No problems have been detected in the project.</div>';
}
function log(msg, cls) {
  const d = new Date(); const t = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2) + ':' + ('0' + d.getSeconds()).slice(-2);
  state.log.push({ t: t, msg: msg, cls: cls || '' });
  if (state.log.length > 400) state.log.shift();
  const el = $('#panelOutput');
  el.innerHTML = state.log.map(function (l) { return '<span class="t">' + l.t + '</span>  <span class="' + l.cls + '">' + esc(l.msg) + '</span>'; }).join('\n');
  el.scrollTop = el.scrollHeight;
}
// where each note sits in the files, and whether its place changed since it was written
function computeNoteMarks(A) {
  const marks = {};
  Object.keys(state.notes).forEach(function (ad) {
    const loc = locate(A, ad); if (!loc || !A.files[loc.file]) return;
    const line = lineColOf(A.files[loc.file].text, loc.s).line;
    (marks[loc.file] = marks[loc.file] || {})[line] = noteState(A, ad, state.notes[ad]) === 'stale' ? 'stale' : 'fresh';
  });
  state.noteMarks = marks;
}
function explainHere() {
  const c = state.cursor; if (!c.file || !(c.file in state.files)) return toast('Open a file first.');
  state.explain = { file: c.file, offset: c.offset };
  // an explanation needs room to be read
  const root = document.documentElement; if ((parseFloat(getComputedStyle(root).getPropertyValue('--panel-h')) || 0) < 250) root.style.setProperty('--panel-h', '270px');
  showPanel('notes');
}
function explained(A) {
  const x = state.explain; if (!x || !A.files[x.file]) return null;
  const ex = explainAt(A, x.file, Math.min(x.offset, A.files[x.file].text.length));
  return ex && ex.address ? ex : null;
}
function renderNotes() {
  const A = state.analysis; if (!A) return;
  const all = Object.keys(state.notes);
  const nc = $('#noteCount'); nc.textContent = all.length; nc.hidden = !all.length;
  if (state.panelTab !== 'notes') return;
  const el = $('#panelNotes'); const keep = $('#noteInput') ? $('#noteInput').value : '';
  const STATE = { fresh: 'up to date', stale: 'written before this place changed', gone: 'its place no longer exists' };
  let h = '';
  const ex = explained(A);
  if (ex) {
    const unitAd = ex.address.split('/')[0];
    const shown = [ex.address].concat(unitAd !== ex.address ? [unitAd] : []).filter(function (ad) { return state.notes[ad]; });
    h += '<div class="nt-now"><div class="nt-head"><button class="nt-addr" data-jump="' + esc(ex.address) + '" title="Go to this place">' + esc(ex.address) + '</button><span class="nt-title">' + esc(ex.title) + '</span><span class="grow"></span>' +
      '<button class="aux-btn" id="noteAsk" title="Copy a question you can paste to any agent">Copy the question for the agent</button></div><div class="nt-cols">' +
      '<div class="nt-col"><h4>What the tool knows <i>no agent needed</i></h4><p>' + esc(ex.text) + '</p></div><div class="nt-col"><h4>What the agent said</h4>';
    if (shown.length) shown.forEach(function (ad) {
      const n = state.notes[ad]; const st = noteState(A, ad, n);
      h += '<div class="nt-note nt-' + st + '"><div class="nt-meta"><b>' + esc(n.date || 'no date') + '</b><span>' + STATE[st] + '</span>' + (ad !== ex.address ? '<span>about the whole ' + esc(ad.split(':')[0]) + '</span>' : '') + '<span class="grow"></span><button class="nt-del" data-note-del="' + esc(ad) + '" title="Delete this note" aria-label="Delete this note">' + ICON.close + '</button></div><p dir="auto">' + esc(n.text) + '</p>' +
        (st === 'stale' ? '<p class="nt-warn">This place was edited after the note was written, so the note may be wrong now. Ask again.</p>' : '') + '</div>';
    });
    else h += '<p class="dim">No note for this place yet. Copy the question, ask any agent, and paste what it says below.</p>';
    h += '<details class="nt-paste"' + (keep ? ' open' : '') + '><summary>Paste what the agent said</summary><textarea id="noteInput" rows="3" aria-label="The agent\'s answer" placeholder="The agent\'s explanation of this place">' + esc(keep) + '</textarea><button class="aux-btn primary" id="noteSave">Save as a note, dated today</button></details></div></div></div>';
  } else h += '<div class="pempty">Put the cursor on any line and press <span class="kbd">Ctrl+I</span>, or use "Explain this line" above the editor. You get what the tool knows about that place, and the note the agent left there.</div>';
  if (all.length) {
    h += '<div class="nt-listhead"><span>All notes in this project</span><span class="grow"></span><button class="aux-btn" id="notesCopy" title="The notes file, as the plugin keeps it in .kavana/notes.json">Copy notes.json</button></div>';
    all.forEach(function (ad) {
      const n = state.notes[ad]; const st = noteState(A, ad, n);
      h += '<div class="prow nt-row" data-note="' + esc(ad) + '" tabindex="0"><i class="nt nt-' + (st === 'fresh' ? 'fresh' : 'stale') + '"></i><span class="nt-ad">' + esc(ad) + '</span><span class="msg dim" dir="auto">' + esc(n.text.length > 110 ? n.text.slice(0, 110) + '…' : n.text) + '</span><span class="meta">' + esc(n.date || '') + (st === 'fresh' ? '' : ', ' + STATE[st]) + '</span></div>';
    });
  }
  el.innerHTML = h;
}
// What the last answer of an agent, or the last rename, changed in the source: what was written, and what is
// written now. It is drawn when that happens and when a project is opened, and it stays as it is in between.
function renderChanges() {
  const rec = state.changes; const n = rec && rec.list ? rec.list.length : 0;
  const b = $('#changeCount'); b.textContent = n; b.hidden = !n;
  $('#panelChanges').innerHTML = changesHtml(rec, FILE_ICON);
}
// A decisions file belongs to the agents and has no tab, so a click on it, in the explorer or on one of its lines in
// the Changes panel, goes to the description that names the file.
function goToDecisions(at) { return at ? jumpTo(at) : toast('No description names this decisions file any more.', true); }
// A click on a line of the Changes panel goes to that line in the editor.
function goToChange(row) {
  if (row.classList.contains('c-fold')) return;   // the line that counts the unchanged lines is text, not a link
  if (row.dataset.at !== undefined) return goToDecisions(row.dataset.at);
  const f = row.dataset.file;
  if (!(f in state.files)) return toast('That file is not in the project any more.', true);
  const ct = $('.ct', row);
  const s = lineStartNear(state.files[f], +row.dataset.go, ct && !row.classList.contains('c-del') ? ct.textContent : undefined);
  const at = s + /^[ \t]*/.exec(state.files[f].slice(s))[0].length;
  host.reveal(f, at, at);
}
function showPanel(name) {
  state.panelTab = name;
  $('#center').classList.remove('no-panel'); $('#center').classList.add('show-panel');
  $$('.ptab').forEach(function (b) { b.classList.toggle('active', b.dataset.panel === name); });
  $('#panelProblems').hidden = name !== 'problems'; $('#panelOutput').hidden = name !== 'output'; $('#panelNotes').hidden = name !== 'notes'; $('#panelChanges').hidden = name !== 'changes';
  if (name === 'notes') renderNotes();
  if (host) host.layout();
}
function togglePanel() { $('#center').classList.toggle('no-panel'); $('#center').classList.toggle('show-panel', !$('#center').classList.contains('no-panel')); if (host) host.layout(); }
function toggleSidebar() { $('#workbench').classList.toggle('no-sidebar'); if (host) host.layout(); }
function showSide(view) {
  const wb = $('#workbench');
  const same = state.sideView === view && !wb.classList.contains('no-sidebar');
  const narrow = window.matchMedia('(max-width: 860px)').matches;
  if (narrow) { wb.classList.toggle('show-sidebar', !(same && wb.classList.contains('show-sidebar'))); wb.classList.remove('no-sidebar'); }
  else if (same) { wb.classList.add('no-sidebar'); if (host) host.layout(); $$('.ab-btn[data-view]').forEach(function (b) { b.classList.remove('active'); }); return; }
  else wb.classList.remove('no-sidebar');
  state.sideView = view;
  $$('.ab-btn[data-view]').forEach(function (b) { b.classList.toggle('active', b.dataset.view === view); });
  $$('.view').forEach(function (v) { v.hidden = v.dataset.view !== view; });
  if (view === 'catalog') renderCatalog();
  if (view === 'outline') renderOutline();
  if (host) host.layout();
}
function jumpTo(address) {
  const loc = locate(fresh(), address); if (!loc) return toast('That place no longer exists in the source.', true);
  host.reveal(loc.file, loc.s, loc.s);
}

// ---------------------------------------------------------------- aux: preview, map, review, brief, plan, guide
const AUX = ['preview', 'map', 'review', 'brief', 'plan', 'guide'];
function showAux(name) {
  state.auxTab = name;
  $$('.atab').forEach(function (b) { b.classList.toggle('active', b.dataset.aux === name); });
  AUX.forEach(function (n) { $('#aux' + n.charAt(0).toUpperCase() + n.slice(1)).hidden = n !== name; });
  renderAux();
}
function renderAux() {
  const A = state.analysis; if (!A) return;
  const plan = planNow(A);
  const n = plan.items.length + plan.ripple.length;
  const pc = $('#planCount'); pc.hidden = !n; pc.textContent = n; pc.classList.toggle('hot', !!n);
  const g = reviewGate(A, state.review);
  const open = g.pending + g.columns + g.empty + g.unclear + g.blockers + g.questions;
  const rc = $('#reviewCount'); rc.hidden = !open; rc.textContent = open; rc.classList.toggle('bad', !g.ok); rc.classList.toggle('hot', g.ok && !!open);
  if (state.auxTab === 'preview') renderPreviewTab(A);
  else if (state.auxTab === 'map') renderMapTab(A);
  else if (state.auxTab === 'review') renderReviewTab(A, g);
  else if (state.auxTab === 'brief') renderBriefTab(A);
  else if (state.auxTab === 'plan') renderPlanTab(A, plan, g);
  else if (state.auxTab === 'guide') renderGuideTab();
}
function renderPreviewTab(A) {
  const pv = renderPreview(A, state.previewPage);
  const el = $('#auxPreview'); const top = el.scrollTop;
  if (pv.empty) { el.innerHTML = '<div class="aux-note">' + esc(pv.empty) + '</div>'; return; }
  state.previewPage = pv.page;
  el.innerHTML = '<div class="aux-bar">' + pv.pages.map(function (p) { return '<button class="chip' + (p.name === pv.page ? ' active' : '') + '" data-page="' + esc(p.name) + '">' + esc(p.name) + '<i>' + esc(p.route) + '</i></button>'; }).join('') + '</div>' +
    '<div class="pv-wrap"><div class="pv-url"><i></i><i></i><i></i><span>' + esc((A.website.node.name || 'site').toLowerCase() + '.example' + (pv.route || '/')) + (pv.auth ? '   (sign-in required' + (pv.role ? ', with the role ' + pv.role : '') + ')' : '') + '</span></div><div class="pv-page" style="' + esc(pv.style) + '">' + pv.html + '</div></div>' +
    '<div class="aux-note">A structural drawing of the page, made from the source alone: which webparts, in what order, connected how. Ready-made webparts are sketched. Anything built from words is shown as its words. The real page is built by the agent from the brief. Click a block to jump to its source.</div>';
  el.scrollTop = top;
  if (typeof hePreview === 'function') hePreview(el, A);   // hebrew
}

// ---- map: what talks to what, and everything that can come in from outside
const EDGE_WORD = { shows: 'shows', signals: 'sends signals to', calls: 'calls', writes: 'adds rows to', reads: 'shows the rows of' };
function renderMapTab(A) {
  const el = $('#auxMap'); const top = el.scrollTop;
  const L = layoutMap(buildMap(A), el.clientWidth ? el.clientWidth - 12 : 416);
  if (!L.nodes.length) { el.innerHTML = '<div class="aux-note">Nothing to draw yet. Declare a website or an app with a page.</div>'; return; }
  let svg = '<svg class="mp" xmlns="http://www.w3.org/2000/svg" width="' + L.width + '" height="' + L.height + '" viewBox="0 0 ' + L.width + ' ' + L.height + '" role="img" aria-label="Map of the project: ' + L.nodes.length + ' boxes, ' + L.edges.length + ' arrows">' +
    '<defs>' + Object.keys(EDGE_WORD).map(function (k) { return '<marker id="mpA-' + k + '" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path class="mp-head mp-' + k + '" d="M0 0L8 4L0 8z"/></marker>'; }).join('') + '</defs>';
  L.titles.forEach(function (t) { svg += '<text class="mp-coltitle" x="' + t.x + '" y="' + t.y + '">' + esc(t.text) + '</text>'; });
  L.edges.forEach(function (e) { svg += '<path class="mp-edge mp-' + e.kind + '" d="' + e.d + '" marker-end="url(#mpA-' + e.kind + ')"><title>' + esc(e.from + ' ' + (EDGE_WORD[e.kind] || e.kind) + ' ' + e.to + (e.label && e.kind === 'signals' ? ' (' + e.label + ')' : '')) + '</title></path>'; });
  L.edges.forEach(function (e) { if (e.label) svg += '<text class="mp-elabel mp-' + e.kind + '" x="' + e.lx + '" y="' + (e.ly - 3) + '" text-anchor="middle">' + esc(e.label) + '</text>'; });
  L.nodes.forEach(function (n) {
    const clip = function (s, max) { return s.length > max ? s.slice(0, max - 1) + '…' : s; };
    svg += '<g class="mp-node mp-k-' + n.kind + '" data-jump="' + esc(n.id) + '" tabindex="0" role="button" aria-label="' + esc(n.kind + ' ' + n.label) + '"><title>' + esc(n.id + (n.sub ? ' · ' + n.sub : '')) + '</title><rect x="' + n.x + '" y="' + n.y + '" width="' + n.w + '" height="' + n.h + '" rx="6"/>' +
      '<text class="mp-label" x="' + (n.x + 10) + '" y="' + (n.y + (n.sub ? 17 : 26)) + '">' + esc(clip(n.label, 15)) + '</text>' + (n.sub ? '<text class="mp-sub" x="' + (n.x + 10) + '" y="' + (n.y + 32) + '">' + esc(clip(n.sub, 19)) + '</text>' : '') + '</g>';
  });
  svg += '</svg>';
  const kinds = Object.keys(EDGE_WORD).filter(function (k) { return L.edges.some(function (e) { return e.kind === k; }); });
  let h = '<div class="mp-wrap">' + svg + '</div>';
  if (kinds.length) h += '<div class="mp-legend">' + kinds.map(function (k) { return '<span><i class="mp-key mp-' + k + '"></i>' + EDGE_WORD[k] + '</span>'; }).join('') + '</div>';
  const loose = mapNotes(A);
  if (loose.length) h += '<div class="mp-sec"><h3>Loose ends the structure shows</h3>' + loose.map(function (x) { return '<button class="mp-loose" data-jump="' + esc(x.at) + '">' + ICON.warning + '<span>' + esc(x.text) + '</span></button>'; }).join('') + '</div>';
  const ep = entryPoints(A), lead = entryLead(A);
  const TAG = { page: 'page', form: 'form', 'function': 'function', service: 'service', table: 'table', api: 'api', rest: 'REST', zone: 'zone' };  // hebrew
  h += '<div class="mp-sec"><div class="mp-sechead"><h3>Entry points</h3><span class="grow"></span><button class="aux-btn" id="epCopy" title="Copy this list with the source, as a request for a security review">Copy for a security review</button></div>' +
    (lead.caution ? '<p class="mp-caution">' + ICON.warning + '<span>' + esc(lead.caution) + '</span></p>' : '') + '<p class="mp-lead">' + esc(lead.text) + '</p>' +
    ep.map(function (x) { return '<button class="ep" data-jump="' + esc(x.where) + '"><span class="tag ep-' + x.kind + '">' + (TAG[x.kind] || x.kind) + '</span><span class="ep-main"><b>' + esc(x.title) + '</b><span>' + esc(x.detail) + '</span><span class="ep-acc">accepts: ' + esc(x.accepts) + '</span></span></button>'; }).join('') + '</div>';  // hebrew
  h += '<div class="aux-note">The map is drawn from the source alone, with no model. Click a box to jump to its declaration. Read it like a process: if an arrow is missing, or a box has no reason to exist, the structure is wrong before a single line of code is written.</div>';
  el.innerHTML = h; el.scrollTop = top;
}

// ---- review: stage 2
const STAGES = ['Check', 'Review', 'Brief', 'Build', 'Verify', 'Record'];
function stageStates(A, g) {
  const plan = planNow(A); const work = plan.items.length + plan.ripple.length;
  const s2 = g.errors ? ['locked', 'after stage 1'] : g.status === 'passed' ? ['ok', 'passed'] : g.status === 'blocked' ? ['bad', 'blocked'] : g.status === 'waiting' ? ['wait', 'waiting'] : g.status === 'changed' ? ['wait', 'source changed'] : ['idle', 'not run yet'];
  const later = !g.errors && g.ok;
  return [
    g.errors ? ['bad', plural(g.errors, 'error', 'errors')] : ['ok', 'no errors'], s2,
    later ? ['ok', plural(A.units.filter(isBuilt).length, 'brief', 'briefs')] : ['locked', 'after stage 2'],
    later ? (work ? ['idle', plural(work, 'unit', 'units') + ' to build'] : ['ok', 'nothing to build']) : ['locked', ''],
    later ? ['idle', 'the tool, then an agent'] : ['locked', ''],
    later ? (state.built && !work ? ['ok', 'recorded'] : ['idle', 'after the build']) : ['locked', '']
  ];
}
function renderReviewTab(A, g) {
  const el = $('#auxReview'); const top = el.scrollTop;
  const draft = $('#reviewAnswer') ? $('#reviewAnswer').value : '';
  const r = state.review;
  const st = stageStates(A, g);
  let h = '<ol class="rv-pipe">' + STAGES.map(function (name, i) { return '<li class="rv-st rv-' + st[i][0] + (i === 1 ? ' here' : '') + '"><span class="rv-n">' + (i + 1) + '</span><b>' + name + '</b><i>' + esc(st[i][1]) + '</i></li>'; }).join('') + '</ol>';
  const HEAD = { errors: 'Stage 1 has errors', blocked: 'The agent cannot plan this yet', waiting: 'Waiting for the agent', unreviewed: 'No agent has reviewed this yet', changed: 'The source changed since the review', passed: 'Review passed' };
  h += '<div class="rv-sum rv-' + (g.ok ? (g.status === 'passed' ? 'ok' : 'wait') : 'bad') + '"><b>' + HEAD[g.status] + '</b><span>' + esc(g.status === 'errors' ? 'Fix the ' + plural(g.errors, 'error', 'errors') + ' in the source first. The agent only reviews a source that checks.' : g.text.charAt(0).toUpperCase() + g.text.slice(1) + '.') + '</span>' +
    (r && r.summary ? '<blockquote dir="auto">' + esc(r.summary) + '<cite>' + esc((r.by || 'agent') + (r.date ? ', ' + r.date : '')) + '</cite></blockquote>' : '') + '</div>';
  h += '<div class="rv-bar"><button class="aux-btn primary" id="reviewAsk" title="Copies the request. Paste it to your agent.">Check again</button><span class="rv-agent">Agent: not connected. The request is copied for you to paste.</span></div>' +
    '<details class="rv-paste"' + (draft ? ' open' : '') + '><summary>Paste the agent\'s answer</summary><textarea id="reviewAnswer" rows="5" aria-label="The agent\'s answer" placeholder=\'{ "verdict": "ready", "descriptions": [ ... ], "findings": [ ... ] }\'>' + esc(draft) + '</textarea><button class="aux-btn primary" id="reviewApply">Apply the answer</button><span class="rv-hint">The intent and agent lines are written into the source, and the Changes panel shows what was written. The findings appear below.</span></details>';

  // descriptions: not clear, empty, waiting (the cards are drawn by core3.js, where a scan gets a card without buttons)
  h += descriptionCardsHtml(A);

  // findings
  const fs = (r && r.findings) || [];
  if (fs.length) {
    const FSTATE = { open: '', changed: 'this place was edited since the review', gone: 'this place no longer exists' };
    h += '<div class="rv-sec"><h3>What the agent found</h3>';
    fs.forEach(function (f) {
      const fst = findingState(A, f);
      h += '<div class="rv-card rv-c-' + (fst !== 'open' ? 'done' : f.level === 'blocker' ? 'bad' : 'ask') + '"><div class="rv-chead"><span class="tag tag-' + (f.level === 'blocker' ? 'blocker' : 'question') + '">' + (f.level === 'blocker' ? 'stops the build' : 'question') + '</span><span class="rv-kind">' + esc(f.kind || '') + '</span>' +
        (f.at ? '<button class="rv-at" data-jump="' + esc(f.at) + '">' + esc(f.at) + '</button>' : '') + (FSTATE[fst] ? '<span class="rv-fstate">' + FSTATE[fst] + '</span>' : '') + '</div>' +
        '<p dir="auto">' + esc(f.message) + '</p>' + (f.question ? '<p class="rv-q" dir="auto">' + esc(f.question) + '</p>' : '') +
        '<label class="rv-reply"><span>Your answer</span><textarea rows="2" data-reply="' + esc(f.id) + '" placeholder="Answer in your own words, or change the source and check again.">' + esc(state.replies[f.id] || '') + '</textarea></label></div>';
    });
    h += '<p class="rv-note">Your answers go to the agent with the next check. A finding that stops the build is lifted once its place in the source changes; the next review confirms it.</p></div>';
  } else if (r) h += '<div class="rv-sec"><h3>What the agent found</h3><p class="rv-note">Nothing. The agent had no findings in its last review.</p></div>';

  // effort
  const built = A.units.filter(function (u) { return ['site', 'page', 'webpart', 'function', 'service', 'database', 'table', 'zone'].indexOf(u.kind) >= 0; });
  if (built.length) {
    const BY = { you: 'set with @effort', agent: 'set in review', guess: 'first guess' };
    h += '<div class="rv-sec"><h3>Who builds what</h3><table class="rv-eff"><tbody>' + built.map(function (u) {
      const ef = effortOf(u, r); const e = EFFORT[ef.level];
      return '<tr data-jump="' + esc(u.id) + '" tabindex="0"><td class="rv-uid">' + esc(u.id) + '</td><td><span class="rv-dots" aria-label="effort ' + ef.level + ' of 5">' + '●'.repeat(ef.level) + '<i>' + '●'.repeat(5 - ef.level) + '</i></span></td><td>' + e.model + ', ' + e.effort + '</td><td class="dim">' + BY[ef.by] + '</td></tr>';
    }).join('') + '</tbody></table><p class="rv-note">Levels 1 to 3: one agent builds the unit. Levels 4 and 5: an Opus agent writes a short plan first, and a Sonnet agent builds from it. After the build the tool checks, with no model, what the source declares exactly, and then one Sonnet agent checks that the code does what the descriptions say. Data shapes, interfaces and content are reproduced exactly and need no judgment.</p></div>';
  }
  h += '<div class="aux-note">Stage 2 is where the agent reads the source before anything is built: the whole project the first time, and after that only what changed. It writes the intent line of every description, which is the gist of what it understood from your words. What agents decide is kept in the agent line: at most three short lines. The agent says what it cannot plan, asks you where your words and the intent line contradict each other, and sets how hard each unit is. ' + (PROJECT ? '' : 'In this page the reviews of the samples are sample data. ') + 'The Kavana plugin for Claude Code runs the same review with a real agent.</div>';
  el.innerHTML = h; el.scrollTop = top;
}
function applyReviewPaste() {
  const raw = $('#reviewAnswer') ? $('#reviewAnswer').value : '';
  if (!raw.trim()) return toast('Paste the agent\'s answer into the box first.', true);
  const parsed = parseReviewAnswer(raw);
  if (parsed.error) return toast(parsed.error, true);
  if (applyReviewValue(parsed.value, 'answer pasted', 'The answer of the reviewer') && $('#reviewAnswer')) $('#reviewAnswer').value = '';
}
// Writes an answer of the reviewer into the source: the one that was pasted, or the ready one of the guide.
// The Output panel says what was done, and the Changes panel shows what the answer changed in the source.
function applyReviewValue(value, how, label) {
  const A = fresh(); const g = reviewGate(A, state.review);
  if (g.errors) { toast('Fix the errors in the source first. A review belongs to a source that checks.', true); return false; }
  const res = applyReviewAnswer(A, value, today(), state.review, state.replies);
  if (res.error) { toast(res.error, true); return false; }
  const before = sourceNow();
  if (res.edits.length) writeEdits(res.edits);
  const A2 = fresh();
  state.review = stampReview(A2, res.review); state.replies = {};
  const rec = recordChanges(label, before);
  const inFiles = res.edits.filter(function (ed) { return ed.side; }).length, inSource = res.edits.length - inFiles;
  showPanel(rec.list.length ? 'changes' : 'output');
  log('> stage 2: review (' + how + ')', 'cmd');
  log('  ' + plural(inSource - res.patterns, 'description', 'descriptions') + (res.patterns ? ' and ' + plural(res.patterns, 'pattern', 'patterns') : '') + ' written into the source, ' + (inFiles ? plural(inFiles, 'decisions file', 'decisions files') + ' written, ' : '') + plural(res.review.findings.length, 'finding', 'findings') + ', verdict: ' + res.review.verdict, res.review.verdict === 'ready' ? 'ok' : '');
  // what the reviewer corrected, in the words of the command line
  fixedLines(res.fixed).forEach(function (line) { log('  ' + line, 'sim'); });
  log(rec.list.length ? '  the Changes panel shows what it changed in the source: ' + plural(rec.list.length, 'file', 'files') : '  it changed nothing in the source', 'sim');
  if (res.review.about) log('  this review was about ' + plural(res.review.about.places.length, 'place', 'places') + ' that changed; ' + plural(res.review.about.kept, 'earlier finding stands', 'earlier findings stand') + ' as before', 'sim');
  res.notes.forEach(function (n) { log('  note: ' + n, 'sim'); });
  afterAnalysis();
  toast('The review is in: ' + reviewGate(A2, state.review).text + '.');
  return true;
}
function applyWordsFix(file, s, which) {
  const A = fresh(); const d = A.files[file] && A.files[file].diags.find(function (x) { return x.code === 'K311' && s >= x.s && s <= x.e; });
  if (!d) return;
  const acts = actionsFor(A, file, d.s, d.e).filter(function (a) { return a.diag === d; });
  const a = acts[which === 'as-is' ? 1 : 0]; if (!a) return;
  host.applyEdits(a.edits, which === 'write' ? a.cursor : null);
  if (which !== 'write') host.reveal(file, a.edits[0].s, a.edits[0].s);
}

// ---- brief and plan
// What is planned, as the count at the tab, the status bar and the Plan tab show it. A site that Kavana builds: what the last build
// does not have. Existing code: what the Kavana files say and the code does not do yet, counted as `kavana plan` counts it. A unit is
// listed for what a human wrote in it: not because another unit changed (re-check, rebuild), and not for the lists that the other
// descriptions make (the routes of the site, the tables of a database, what comes from the catalog).
function planNow(A) {
  if (!EXISTING_CODE) return computePlan(A, state.built);
  const plan = computePlan(A, noMapping() || !state.built ? snapshotOf(A) : state.built);   // with no mapping nothing is counted
  plan.ripple = [];
  plan.items = plan.items.filter(function (it) {
    if (it.change !== 'changed') return it.change !== 'rebuild';
    const had = it.clauses.length;
    it.clauses = it.clauses.filter(function (c) { return !(it.id === 'site' ? c.key === 'routes' || libPart(c.key) : it.unit.kind === 'database' && c.key === 'tables'); });
    return it.clauses.length > 0 || !had;
  });
  // who may use an api entry or a table with a REST API is planned too, also where nothing else changed
  const built = noMapping() || !state.built ? null : state.built.units;
  if (built) A.units.forEach(function (u) {
    const then = built[u.id], who = then && then.who !== undefined ? accessOf(A, u) : undefined;
    if (who === undefined || who === then.who) return;
    let it = plan.items.find(function (x) { return x.id === u.id; });
    if (!it) plan.items.push(it = { id: u.id, change: 'changed', unit: u, clauses: [] });
    it.who = { was: then.who, now: who || 'not said' };
  });
  return plan;
}
// A page of existing code that holds no mapping: the page before the review, or code that is not mapped to the end.
function noMapping() { return EXISTING_CODE && state.sample === 'project' && !SAMPLES.project.built; }
function colorizeBrief(text) {
  let section = '';
  return text.split('\n').map(function (ln) {
    if (ln.indexOf('# ') === 0) return '<span class="h1">' + esc(ln) + '</span>';
    if (ln.indexOf('## ') === 0) { section = ln.slice(3).split(/\s{2,}/)[0]; const m = /^(## \S+(?: \S+)?)(\s{2,}.*)?$/.exec(ln); return '<span class="h2">' + esc(m ? m[1] : ln) + (m && m[2] ? '<i>' + esc(m[2]) + '</i>' : '') + '</span>'; }
    if (/^\[[^\]]+\]$/.test(ln)) return '<span class="cl">' + esc(ln) + '</span>';
    let m = /^(\s+)(intent|agent|human)(\s{2,})(.*)$/.exec(ln);
    if (m) return m[1] + '<span class="k">' + m[2] + '</span>' + m[3] + '<span class="w-' + m[2] + '" dir="auto">' + esc(m[4]) + '</span>';
    if (!section) { m = /^([\w ]+?)(\s{2,})(.*)$/.exec(ln); if (m) return '<span class="k">' + esc(m[1]) + '</span>' + m[2] + esc(m[3]); }
    return esc(ln).replace(/(&lt;-.*)$/, '<span class="note">$1</span>').replace(/(\s{3,}(?:ready-made webpart|webpart:[\w.]+|built from words, see \[webpart:\d+\]|\([A-Za-z.]+, checked by the tool\)|\(run in parallel\)))$/, '<span class="note">$1</span>');
  }).join('\n');
}
function renderBriefTab(A) {
  const el = $('#auxBrief');
  if (!A.units.length) { el.innerHTML = '<div class="aux-note">Nothing to compile yet.</div>'; return; }
  let u = null;
  if (state.followCursor && state.cursor.file) u = unitAt(A, state.cursor.file, state.cursor.offset);
  if (!u) u = A.units.find(function (x) { return x.id === state.briefUnit; }) || A.units[0];
  state.briefUnit = u.id;
  const top = el.scrollTop;
  el.innerHTML = '<div class="aux-bar"><select class="aux-select" id="briefSelect" aria-label="Unit">' + A.units.map(function (x) { return '<option value="' + esc(x.id) + '"' + (x.id === u.id ? ' selected' : '') + '>' + esc(x.id) + '</option>'; }).join('') + '</select>' +
    '<label class="chip' + (state.followCursor ? ' active' : '') + '" style="display:flex;align-items:center;gap:5px;cursor:pointer"><input type="checkbox" id="briefFollow"' + (state.followCursor ? ' checked' : '') + ' style="margin:0"> follow the cursor</label><span class="grow"></span>' +
    '<button class="aux-btn" id="briefCopy">Copy this brief</button>' + (EXISTING_CODE ? '' : '<button class="aux-btn primary" id="briefCopyAll">Copy full prompt</button>') + '</div>' +
    '<div class="brief">' + colorizeBrief(briefFor(u, A, state.review)) + '</div>' +
    '<div class="aux-note">Stage 3. This is what the source compiles to: one brief per unit, in plain technical English. The tool writes it without any model. Every description is in it with all three of its lines, and the agent that builds the unit reads nothing else. ' + plural(A.units.length, 'unit', 'units') + ' in this project.</div>';
  el.scrollTop = top;
}
function renderPlanTab(A, plan, g) {
  if (EXISTING_CODE) return renderPlanOfCode(A, plan, g);
  const el = $('#auxPlan');
  let h = '';
  const live = plan.items.length + plan.ripple.length;
  if (g.errors) h += '<div class="plan-err">The build is blocked: ' + plural(g.errors, 'error', 'errors') + ' in the source. A plan is shown below, but nothing is handed to the agent until the source checks.</div>';
  else if (!g.ok) h += '<div class="plan-err">The build is blocked at stage 2: ' + esc(g.text) + '. <button class="linkish" data-open-review="1">Open the review</button></div>';
  if (plan.first) h += '<div class="plan-sum"><span class="big">' + plural(plan.total, 'unit', 'units') + ', none built yet</span>Everything is new. After the first build, only what changes is listed here.</div>';
  else if (!live) h += '<div class="plan-ok"><b>Nothing to do.</b><br>The last build matches the source: ' + plural(plan.total, 'unit', 'units') + ', all untouched. Change one line and come back.</div>';
  else h += '<div class="plan-sum"><span class="big">' + live + ' of ' + (plan.total + plan.items.filter(function (i) { return i.change === 'removed'; }).length) + ' units need work</span><b>' + plan.untouched + ' untouched.</b> Compared with the last build, this is everything the agent is asked to do.</div>';
  if (plan.retarget) h += '<div class="plan-warn"><b>New technology.</b> Code of one technology is not turned into another, so the whole site is built anew from the same source, into a new folder. The old code stays as it is.</div>';
  const LABEL = { changed: 'changed', 'new': 'new', removed: 'removed', recheck: 're-check', rebuild: 'rebuild' };
  const OP = { '+': ['op-add', '+ add'], '-': ['op-del', '- remove'], '~': ['op-mod', '~ change'] };
  plan.items.concat(plan.ripple).forEach(function (it) {
    const u = it.unit;
    const ef = u ? effortOf(u, state.review) : null;
    h += '<div class="plan-item"><button class="plan-head"' + (u ? ' data-file="' + esc(u.file) + '" data-s="' + (typeof heOff === 'function' ? heOff(A, u.file, u.s) : u.s) + '" data-e="' + (typeof heOff === 'function' ? heOff(A, u.file, u.s) : u.s) + '"' : '') /* hebrew */ + '><span class="tag tag-' + it.change + '">' + LABEL[it.change] + '</span><span class="uid">' + esc(it.id) + '</span>' +
      (it.contractChanged ? '<span class="tag tag-contract">contract</span>' : '') + '<span class="path">' + (ef ? 'effort ' + ef.level + ': ' + EFFORT[ef.level].model + ', ' + EFFORT[ef.level].effort : '') + '</span></button>';
    (it.clauses || []).forEach(function (c) {
      h += '<div class="plan-clause"><span class="' + OP[c.op][0] + '">' + OP[c.op][1] + '</span> <span class="ck">[' + esc(c.key) + ']</span>\n' + (c.op === '~' && c.before !== undefined ? '<span class="was">' + esc(describeClause(u, { key: c.key, text: c.before })) + '</span>\n' : '') + '<span dir="auto">' + esc(describeClause(u, c)) + '</span></div>';
    });
    if (it.change === 'recheck') h += '<div class="plan-why">Depends on ' + esc(it.because.join(', ')) + ', whose contract changed. Only what the new contract requires is adjusted.</div>';
    else if (it.change === 'changed' && !it.contractChanged) h += '<div class="plan-why">Contract unchanged: no other unit is affected.</div>';
    else if (it.change === 'new' && !plan.first) h += '<div class="plan-why">Built from its brief.</div>';
    else if (it.change === 'rebuild') h += '<div class="plan-why">' + (it.rules ? 'A rule of a column that this unit holds changed.' : 'Same brief, new technology.') + '</div>';
    h += '</div>';
  });
  if (live) h += '<details class="wo"' + (live <= 3 ? ' open' : '') + '><summary>The work order the agent receives</summary><pre>' + esc(workOrder(plan, A, state.review)) + '</pre></details>';
  h += (EXISTING_CODE ? '' : '<div class="aux-bar" style="position:static;border:0"><button class="aux-btn primary" id="planBuild">Build</button>' + (live ? '<button class="aux-btn" id="planCopy">Copy work order</button>' : '') + '</div>') +
    '<div class="aux-note">The plan is computed by comparing fingerprints of the source with the last build. No model is involved. All three lines of a description count: edit a human line, and its clause is reviewed and built again. In this page, Build records the plan as done. The Kavana plugin for Claude Code hands the same work order to real agents, one builder per unit.</div>';
  const top = el.scrollTop; el.innerHTML = h; el.scrollTop = top;
}
// The Plan tab of existing code: what `kavana plan` lists. Nothing is built from this page, so it has no work order, no effort and no Build.
function renderPlanOfCode(A, plan, g) {
  const el = $('#auxPlan');
  let h = g.errors ? '<div class="plan-err">' + plural(g.errors, 'error', 'errors') + ' in the source.</div>' : '';
  if (noMapping()) h += '<div class="plan-sum">' + (PROJECT && PROJECT.view === 'before' ? 'What is planned stands in the page after the review.' : 'The code is not mapped to the end yet, so this tab does not say what is planned.') + '</div>';
  else if (!plan.items.length) h += '<div class="plan-ok"><b>Nothing is planned.</b><br>The code has all that the Kavana files say.</div>';
  else h += '<div class="plan-sum"><span class="big">' + plan.items.length + ' of ' + (plan.total + plan.items.filter(function (i) { return i.change === 'removed'; }).length) + ' parts are not in the code yet</span>The rest is in the code.</div>';
  const OP = { '+': ['op-add', '+ add'], '-': ['op-del', '- remove'], '~': ['op-mod', '~ change'] };
  plan.items.forEach(function (it) {
    const u = it.unit;
    h += '<div class="plan-item"><button class="plan-head"' + (u ? ' data-file="' + esc(u.file) + '" data-s="' + (typeof heOff === 'function' ? heOff(A, u.file, u.s) : u.s) + '" data-e="' + (typeof heOff === 'function' ? heOff(A, u.file, u.s) : u.s) + '"' : '') /* hebrew */ + '><span class="tag tag-' + it.change + '">' + it.change + '</span><span class="uid">' + esc(it.id) + '</span>' +
      (it.contractChanged ? '<span class="tag tag-contract">contract</span>' : '') + '</button>';
    it.clauses.forEach(function (c) {
      h += '<div class="plan-clause"><span class="' + OP[c.op][0] + '">' + OP[c.op][1] + '</span> <span class="ck">[' + esc(c.key) + ']</span>\n' + (c.op === '~' && c.before !== undefined ? '<span class="was">' + esc(describeClause(u, { key: c.key, text: c.before })) + '</span>\n' : '') + '<span dir="auto">' + esc(describeClause(u, c)) + '</span></div>';
    });
    if (it.who) h += '<div class="plan-clause"><span class="op-mod">~ change</span> <span class="ck">who may use it</span>\n<span class="was">' + esc(it.who.was) + '</span>\n<span>' + esc(it.who.now) + '</span></div>';
    h += '</div>';
  });
  h += '<div class="aux-note">This tab compares the Kavana files with the code as it was mapped. Nothing is built from this page.</div>';
  const top = el.scrollTop; el.innerHTML = h; el.scrollTop = top;
}

// ---- guide
const GUIDE = [
  { id: 'suggest', title: 'Completions follow the context', text: 'Inside a page you are offered webparts. Inside a call, its values. After a value name, only values of the right type.', btn: 'Show me inside page Home' },
  { id: 'wire', title: 'Wiring is checked by type', text: '<code>Arrows</code> wants something that implements <code>I_ArrowControl</code>. The only webpart on the page that does is <code>banana</code>, so it is the only suggestion.', btn: 'Clear the value and ask' },
  { id: 'oneline', title: 'One line, no return', text: 'A webpart with one line inside hands back that line. Say what you want in your own words. The description then waits for review, where the agent turns it into three lines.', btn: 'Add a one-line webpart' },
  { id: 'break', title: 'Break the contract', text: 'A webpart that implements an interface needs a line for every signal. Remove one and the build stops with K201. The quick fix adds the missing line, and you say what happens.', btn: 'Remove the pressRight line', btn2: 'Apply the fix and say what happens', id2: 'fix' },
  { id: 'spin', title: 'The one-line change', text: 'Add <code>on pressLeft + pressRight</code> to the banana. The plan lists one unit and one clause. Nothing else is touched. This step puts the sample back first.', btn: 'Add the line and open the plan' },
  { id: 'explain', title: 'Ask about a line', text: 'Put the cursor anywhere and press <span class="kbd">Ctrl+I</span>. You get what the tool knows about that place, and the note the agent left there, with its date.', btn: 'Explain the line that connects the arrows' },
  { id: 'map', title: 'See the whole system', text: 'The map draws what talks to what. Under it is the list of everything that can come in from outside.', btn: 'Open the map of the company site' },
  { id: 'review', title: 'Review a first draft', text: 'The bakery draft has not passed stage 2. The Review tab shows what the agent found, where, and what it asks you.', btn: 'Open the draft and its review' },
  { id: 'spoil', title: 'See what an agent changed', text: 'When the answer of an agent is written into the source, the Changes panel shows it as you see a change before a commit: what was written in red, and what is written now in green. The first button makes one agent line of the banana contradict the two lines above it. The second applies a ready answer of the reviewer, which corrects that line. No agent runs here.', btn: 'Spoil one agent line', btn2: 'Apply the ready answer', id2: 'changes' },
  { id: 'library', title: 'Use a library', text: 'A library is Kavana source in a folder of its own. The lamp room imports two of them. Write the name of a library and a dot, and you are offered what it holds.', btn: 'Open the lamp room and ask after Lights.' },
  { id: 'stack', title: 'Swap the technology', text: 'The technology lives in a decorator. Change <code>@vue</code> to <code>@react</code> and the plan becomes a rebuild of the same source.', btn: 'Swap @vue and @react' },
  { id: 'prompt', title: 'Hand it to an agent today', text: 'The compiled briefs are a complete prompt. Paste it into Claude Code and you get the site.', btn: 'Copy the full prompt' }
];
function renderGuideTab() {
  const el = $('#auxGuide'); if (el.dataset.done) return; el.dataset.done = '1';
  el.innerHTML = '<div class="guide"><h2>Twelve things to try</h2><p>Each button does the step for you on a sample, so you can watch what the tools say. The reset button in the Explorer puts a sample back.</p>' +
    GUIDE.map(function (g, i) { return '<div class="gstep"><span class="n">' + (i + 1) + '</span><div><h3>' + g.title + '</h3><p>' + g.text + '</p><button class="aux-btn primary" data-guide="' + g.id + '">' + g.btn + '</button>' + (g.btn2 ? ' <button class="aux-btn" data-guide="' + g.id2 + '">' + g.btn2 + '</button>' : '') + '</div></div>'; }).join('') + '</div>';
}
const SPIN_LINES = ['on pressLeft + pressRight => {', '    human:  "both at once = spin",', '    intent: "The banana does a full spin.",', '    agent:  "One turn, about half a second."', '}'];
function guideStep(id) {
  if (id === 'map') { if (state.sample !== 'studio') openSample('studio'); showAux('map'); return; }
  if (id === 'review') { if (state.sample !== 'draft') openSample('draft'); showAux('review'); return; }
  if (id === 'library') {
    if (state.sample !== 'lamp') openSample('lamp');
    const t = state.files['site.kav'] || ''; const line = 'Remote(controls: lamp)'; const i = t.indexOf(line);
    if (i < 0) return toast('This step needs the original sample. Use the reset button in the Explorer.', true);
    const p = i + line.length, add = '\n        Lights.';
    openFile('site.kav');
    host.applyEdits([{ file: 'site.kav', s: p, e: p, text: add }]); host.reveal('site.kav', p + add.length, p + add.length);
    setTimeout(function () { host.triggerSuggest(); }, 60);
    return;
  }
  if (state.sample !== 'banana') openSample('banana');
  const src = function (f) { return state.files[f] || ''; };
  const needOriginal = function () { toast('This step needs the original sample. Use the reset button in the Explorer.', true); };
  const RIGHT = /\n[ \t]*on pressRight\(duration\) => (?:\{[^}]*\}|"[^"\n]*")/;
  if (id === 'suggest') {
    const i = src('site.kav').indexOf('Arrows(controls: banana)'); if (i < 0) return needOriginal();
    const p = i + 'Arrows(controls: banana)'.length;
    host.applyEdits([{ file: 'site.kav', s: p, e: p, text: '\n        ' }]); host.reveal('site.kav', p + 9, p + 9);
    setTimeout(function () { host.triggerSuggest(); }, 60);
  } else if (id === 'wire') {
    const m = /Arrows\(controls:\s*([A-Za-z_]\w*)?\s*\)/.exec(src('site.kav')); if (!m) return needOriginal();
    const s = m.index + 'Arrows(controls:'.length, e = m.index + m[0].length - 1;
    host.applyEdits([{ file: 'site.kav', s: s, e: e, text: ' ' }]); host.reveal('site.kav', s + 1, s + 1);
    setTimeout(function () { host.triggerSuggest(); }, 60);
  } else if (id === 'oneline') {
    if (src('banana.kav').indexOf('webpart Spotlight') < 0) {
      const t = src('banana.kav'); const add = (t.endsWith('\n') ? '' : '\n') + '\n// One line inside: the webpart hands it back. No return needed.\nwebpart Spotlight() {\n    webpart("a spotlight that follows the banana around the stage")\n}\n';
      const edits = [{ file: 'banana.kav', s: t.length, e: t.length, text: add }];
      const i = src('site.kav').indexOf('Arrows(controls: banana)');
      if (i >= 0) { const p = i + 'Arrows(controls: banana)'.length; edits.push({ file: 'site.kav', s: p, e: p, text: '\n        Spotlight()' }); }
      host.applyEdits(edits);
    }
    const at = src('banana.kav').indexOf('webpart("a spotlight'); if (at >= 0) host.reveal('banana.kav', at, at + 'webpart'.length);
    showAux('review');
  } else if (id === 'break') {
    const m = RIGHT.exec(src('banana.kav')); if (!m) return toast('The pressRight line is already gone. Try the quick fix.', true);
    host.applyEdits([{ file: 'banana.kav', s: m.index, e: m.index + m[0].length, text: '' }]);
    const A = fresh(); const d = A.files['banana.kav'].diags.find(function (x) { return x.code === 'K201'; });
    if (d) host.reveal('banana.kav', d.s, d.e);
    showPanel('problems');
  } else if (id === 'fix') {
    const A = fresh(); const d = A.files['banana.kav'] && A.files['banana.kav'].diags.find(function (x) { return x.code === 'K201'; });
    if (!d) return toast('Nothing to fix: every signal has its line.');
    const a = actionsFor(A, 'banana.kav', d.s, d.e)[0]; if (!a) return;
    host.applyEdits(a.edits);
    const ph = 'on pressRight(duration) => ""'; const at = src('banana.kav').indexOf(ph);
    if (at >= 0) { const s2 = at + ph.length - 1; host.applyEdits([{ file: 'banana.kav', s: s2, e: s2, text: 'step right' }]); host.reveal('banana.kav', at, at + ph.length + 'step right'.length); }
  } else if (id === 'spoil') {
    const con = guideContradiction(state.files);
    if (!con) return toast(guideAnswer(fresh(), state.review) ? 'The line is spoiled already. Apply the ready answer.' : 'This step needs the original sample. Use the reset button in the Explorer.', true);
    host.applyEdits(con.edits);
    const at = src(con.edits[0].file).indexOf(con.bad); host.reveal(con.edits[0].file, at, at + con.bad.length);
    toast('The agent line now says that the banana jumps, where the lines above it say that it ducks.');
  } else if (id === 'changes') {
    const ans = guideAnswer(fresh(), state.review);
    if (!ans) return toast('First spoil the agent line, with the button on the left.', true);
    applyReviewValue(ans, 'a ready answer of the guide; no agent ran', 'The ready answer of the guide (no agent ran)');
  } else if (id === 'spin') {
    // the point is one line against a clean build, so this step starts from the original sample
    const before = planNow(fresh());
    if (before.items.length || before.ripple.length) { delete state.projects.banana; loadProject('banana', true); }
    if (src('banana.kav').indexOf('pressLeft + pressRight') < 0) {
      const m = /\n([ \t]*)return banana/.exec(src('banana.kav')); if (!m) return needOriginal();
      const block = SPIN_LINES.map(function (l) { return m[1] + l; }).join('\n') + '\n';
      const blankBefore = /\n[ \t]*\n$/.test(src('banana.kav').slice(0, m.index + 1));
      host.applyEdits([{ file: 'banana.kav', s: m.index + 1, e: m.index + 1, text: (blankBefore ? '' : '\n') + block + '\n' }]);
      const at = src('banana.kav').indexOf('on pressLeft + pressRight'); host.reveal('banana.kav', at, at + 'on pressLeft + pressRight'.length);
    }
    showAux('plan');
  } else if (id === 'explain') {
    const i = src('site.kav').indexOf('Arrows(controls'); if (i < 0) return needOriginal();
    host.reveal('site.kav', i, i + 6);
    setTimeout(explainHere, 30);
  } else if (id === 'stack') {
    const t = src('site.kav'); const m = /@(vue|react)\b/.exec(t.replace(/\/\/[^\n]*/g, function (c) { return ' '.repeat(c.length); })); if (!m) return toast('No @vue or @react decorator found.', true);
    host.applyEdits([{ file: 'site.kav', s: m.index + 1, e: m.index + m[0].length, text: m[1] === 'vue' ? 'react' : 'vue' }]); host.reveal('site.kav', m.index, m.index + 1 + (m[1] === 'vue' ? 5 : 3));
    showAux('plan');
  } else if (id === 'prompt') copyPrompt();
}

// ---------------------------------------------------------------- status bar
function renderStatus() {
  const A = state.analysis; if (!A) return;
  const tot = countDiags(A);
  $('#sbProblems').innerHTML = ICON.error.replace('ic-error', '') + tot.error + ' ' + ICON.warning.replace('ic-warning', '') + tot.warning + (tot.info ? ' ' + ICON.info.replace('ic-info', '') + tot.info : '');
  const plan = planNow(A); const n = plan.items.length + plan.ripple.length;
  const g = reviewGate(A, state.review);
  // existing code: the words of a plan are reviewed only before they are built, so words that wait for a review block nothing there
  const blocked = !g.ok && !(EXISTING_CODE && g.status === 'waiting' && !noMapping());
  const sb = $('#statusbar'); sb.classList.toggle('blocked', blocked); sb.classList.toggle('pending', !blocked && !!n);
  const work = EXISTING_CODE ? (noMapping() ? '' : n ? n + ' planned' : 'Nothing planned') : n ? plural(n, 'unit', 'units') + ' to build' : 'Build is up to date';
  $('#sbBuild').textContent = g.errors ? 'Stage 1: ' + plural(g.errors, 'error', 'errors') : blocked ? 'Stage 2: ' + g.text : work;
  $('#sbBuild').dataset.go = blocked && !g.errors ? 'review' : 'plan';
  const s = stackOf(A); const SHORT = { html: 'HTML', css: 'CSS', dotnet: 'C#', node: 'Node.js', 'static': 'no server' };
  const lab = function (x) { return !x ? '' : SHORT[x] || (DECORATORS[x] ? DECORATORS[x].label : x); };
  $('#sbStack').textContent = [lab(s.frontend), lab(s.backend), lab(s.style)].filter(Boolean).join(' · ') + (host ? '   |   ' + host.label : '');
  $('#sbPos').textContent = 'Ln ' + state.cursor.line + ', Col ' + state.cursor.col;
  $('#cmdCenterText').textContent = kebab(A.website && A.website.node.name ? A.website.node.name : SAMPLES[state.sample].title.replace(/\W+/g, ''));
}
let cursorTimer = null;
function onCursorMoved() {
  $('#sbPos').textContent = 'Ln ' + state.cursor.line + ', Col ' + state.cursor.col;
  clearTimeout(cursorTimer);
  cursorTimer = setTimeout(function () { renderBreadcrumbs(); if (state.auxTab === 'brief' && state.followCursor && state.analysis && !state.dirty) renderBriefTab(state.analysis); }, 90);
}

// ---------------------------------------------------------------- commands
function build() {
  if (EXISTING_CODE) return;   // the keys of the built-in editor come here too
  const A = fresh(); const g = reviewGate(A, state.review); const tot = countDiags(A);
  showPanel('output');
  log('> stage 1: check', 'cmd');
  if (g.errors) { log('  ' + plural(g.errors, 'error', 'errors') + '. The build stops here: fix the source first (see Problems).', 'err'); toast('Build blocked: ' + plural(g.errors, 'error', 'errors') + ' in the source.', true); showPanel('problems'); return; }
  log('  ' + plural(A.units.length, 'unit', 'units') + ', no errors' + (tot.warning ? ', ' + plural(tot.warning, 'warning', 'warnings') : ''), 'ok');
  log('> stage 2: review', 'cmd');
  if (!g.ok) { log('  ' + g.text + '. The build stops here: see the Review tab.', 'err'); toast('Build blocked at stage 2: ' + g.text + '.', true); showAux('review'); return; }
  if (g.status === 'passed') log('  ' + g.text, 'ok');
  else log('  ' + g.text + '. With the plugin, an agent reviews what changed before the build goes on. Here the build continues.', 'sim');
  const plan = planNow(A);
  log('> stage 3: brief', 'cmd');
  if (!plan.items.length && !plan.ripple.length) { log('  nothing to do: the last build matches the source', 'ok'); return; }
  if (plan.retarget) log('  the technology is now ' + stackLine(A));
  const who = function (u) { const ef = effortOf(u, state.review); return '   [effort ' + ef.level + ': ' + EFFORT[ef.level].model + ', ' + EFFORT[ef.level].effort + ']'; };
  plan.items.forEach(function (i) { log('  ' + (i.change === 'new' ? 'add     ' : i.change === 'removed' ? 'remove  ' : i.change === 'rebuild' ? 'rebuild ' : 'change  ') + i.id + (i.clauses && i.clauses.length ? '   ' + i.clauses.map(function (c) { return c.op + '[' + c.key + ']'; }).join(' ') : '') + (i.unit ? who(i.unit) : '')); });
  plan.ripple.forEach(function (r) { log('  recheck ' + r.id + '   (depends on ' + r.because.join(', ') + ')' + who(r.unit)); });
  log('  ' + plan.untouched + ' untouched');
  log('> stage 4: build', 'cmd');
  log('  simulated: no agent is attached to this page. Use "Copy prompt" to hand the briefs to Claude Code yourself.', 'sim');
  log('> stage 5: verify', 'cmd');
  log('  simulated: the tool checks, with no model, what the source declares exactly, and that every piece of code belongs to a clause. Then one agent checks that the code does what the descriptions say.', 'sim');
  log('> stage 6: record', 'cmd');
  state.built = snapshotOf(A);
  log('  build recorded', 'ok');
  log('  with the plugin: the mapping is written next to the code, in kavana-map.json, and what belongs to one computer stays in .kavana/', 'sim');
  renderAux(); renderStatus(); saveSoon();
}
function copyPrompt() {
  const A = fresh(); const g = reviewGate(A, state.review);
  if (g.errors) return toast('Fix the ' + plural(g.errors, 'error', 'errors') + ' first: a brief of a broken source would mislead the agent.', true);
  if (!g.ok) { showAux('review'); return toast('Stage 2 has not passed: ' + g.text + '. A build from this would not match what you meant.', true); }
  copyText(fullPrompt(A, state.review));
}
function loadProject(id, pristine) {
  if (typeof heProject === 'function') heProject(SAMPLES[id]);   // hebrew
  const saved = pristine ? null : state.projects[id];
  const own = !!PROJECT && id === 'project';   // the project of `kavana ide`: its decisions files, review, replies and notes are real, not sample data
  const made = own ? JSON.parse(JSON.stringify(SAMPLES[id])) : {};   // a copy, so that the reset button finds them as they were
  state.sample = id;
  state.files = Object.assign({}, saved ? saved.files : SAMPLES[id].files);
  state.side = Object.assign({}, saved && saved.side ? saved.side : SAMPLES[id].side || {}); /* hebrew */ state.changes = saved && saved.changes ? saved.changes : null;
  // A page of an earlier build may have saved a decisions file among the files, where it is read as Kavana. It goes back to the decisions files.
  const apart = keepDecisionsApart(state.files, state.side);
  if (apart.moved.length) { state.files = apart.files; state.side = apart.side; }
  state.open = saved && saved.open ? saved.open.filter(function (f) { return f in state.files; }) : Object.keys(state.files);
  state.active = saved && saved.active in state.files ? saved.active : (SAMPLES[id].active in state.files ? SAMPLES[id].active : Object.keys(state.files)[0]);
  state.built = saved ? saved.built : null;
  state.notes = saved && saved.notes ? saved.notes : {}; state.review = saved ? saved.review || null : null; state.replies = saved ? saved.replies || {} : made.replies || {};
  state.previewPage = null; state.briefUnit = null; state.explain = null; newFileRow = false; deleteAsk = null;
  host.setFiles();
  runAnalysis();
  if (!saved) {
    // a sample starts as already built and already reviewed, so the tabs show only what you change
    const A = state.analysis;
    const user = own || !!SAMPLES[id].project;   // hebrew: the project of `kavana hebrew ide`, whose review and notes are real too
    state.built = own ? made.built || snapshotOf(A) : user ? SAMPLES[id].built || null : snapshotOf(A);   // the page of `kavana ide`: as its mapping says, where it holds one; hebrew: a user's project is built as its mapping says
    state.review = own ? made.review || null : user ? SAMPLES[id].review : stampReview(A, SAMPLES[id].review);   // hebrew: a project's review has its own marks
    if (own) Object.assign(state.notes, made.notes);
    else Object.keys(SAMPLES[id].notes || {}).forEach(function (ad) { state.notes[ad] = Object.assign({}, SAMPLES[id].notes[ad], { fingerprint: fingerprintOf(A, ad) }); });
  }
  $('#sampleSelect').value = id;
  renderChanges();
  if (state.open.indexOf(state.active) < 0) state.open.unshift(state.active);
  state.active && openFile(state.active);
  afterAnalysis();
  log('Opened "' + SAMPLES[id].title + '": ' + plural(Object.keys(state.files).length, 'file', 'files') + ', ' + plural(state.analysis.units.length, 'unit', 'units') + '. ' + (saved ? 'Your edits were restored.' : own ? 'It is as it was when the page was made.' : 'The sample starts as already built, so the plan shows only what you change.'));
  if (apart.moved.length) log('  ' + plural(apart.moved.length, 'decisions file was', 'decisions files were') + ' among the files of the project, where it is read as Kavana. It moved to the decisions files: ' + apart.moved.join(', ') + '.', 'sim');
}
function openSample(id) {
  if (!SAMPLES[id]) return;
  state.projects[state.sample] = projectState();
  loadProject(id, false);
  saveSoon();
}
function resetSample() { delete state.projects[state.sample]; loadProject(state.sample, true); saveSoon(); toast(PROJECT ? 'The page is back as it was made.' : 'The sample is back to its original state.'); }
function dialog(label, html) {
  const ov = $('#overlay');
  ov.innerHTML = '<div class="dialog" role="dialog" aria-label="' + esc(label) + '"><button class="icon-btn close" id="dlgClose" aria-label="Close">' + ICON.close + '</button>' + html + '</div>';
  ov.hidden = false; $('#dlgClose').focus();
}
function showShortcuts() {
  const rows = [['Ctrl+Space', 'Suggestions for where the cursor is'], ['Ctrl+I', 'Explain this line: what the tool knows, and the agent\'s note'], ['Hover', 'What a name is: its values, its type, who uses it'], ['F12 or Ctrl+click', 'Go to the declaration (also across files)'],
    ['F2', 'Rename everywhere'], ['Ctrl+.', 'Quick fixes and refactorings'], ['Ctrl+Shift+Space', 'The values a call takes'], ['Shift+Alt+F', 'Format the document'], ['Ctrl+/', 'Toggle comment'], ['Ctrl+Shift+B', 'Build'], ['Ctrl+B', 'Toggle the sidebar'], ['Ctrl+J', 'Toggle the bottom panel'],
    ['F1', 'All commands (Monaco editor only)']].filter(function (r) { return !(EXISTING_CODE && r[1] === 'Build'); });
  dialog('Keyboard shortcuts', '<h2>Keyboard shortcuts</h2><table>' + rows.map(function (r) { return '<tr><td><span class="kbd">' + r[0] + '</span></td><td>' + r[1] + '</td></tr>'; }).join('') + '</table>' +
    '<p class="dlg-note">Editor in use: ' + (host ? host.label : '') + '. ' + (host && host.kind === 'lite' ? 'The Monaco editor needs a network connection. Open this file in a browser that is online to get it.' : 'Add ?lite to the address to try the built-in editor that works offline.') + '</p>');
}
function showAgentInfo() {
  dialog('The agent', '<h2>Agent: not connected</h2><p>This page works on its own. Everything the tool can know without a model is live: checking, completions, the map, the entry points, the briefs and the plan.</p>' +
    '<p>Three things need an agent: the review of stage 2, the answer to "explain this line", and the build itself. Until an agent is attached, each of them gives you a request to copy. Paste it to any agent, and paste the answer back here. When an answer is written into the source, the Changes panel shows what it changed: what was written before, and what is written now.</p>' +
    '<p>The Kavana plugin for Claude Code does the same three things with real agents, from the command line: it reviews the source, it hands each unit to a builder of the right size, and it checks what was built.</p><p class="dlg-note">The plugin does not connect to this page yet. Here, the agent is whoever you paste the request to.</p>');
}

// ---------------------------------------------------------------- start-up
// A page of `kavana ide` holds one project: what belongs to the samples is hidden, and the badge says which page it is.
function setUpProjectPage() {
  const tag = $('.brand-tag'); tag.textContent = PROJECT.view === 'before' ? 'before the review' : 'after the review';
  tag.classList.add('of-project');   // style.css keeps it on a narrow screen too: it tells the two pages apart
  $('.atab[data-aux="guide"]').hidden = true; $('#sampleSelect').hidden = true; $('#btnNewFile').hidden = true;
  if (EXISTING_CODE) { $('#btnBuild').hidden = true; $('#btnCopy').hidden = true; }
  const reset = $('#btnReset'); reset.title = 'Put the page back as it was made'; reset.setAttribute('aria-label', reset.title);
}
function makeSash(el, cssVar, axis, sign, min, max) {
  el.addEventListener('pointerdown', function (e) {
    e.preventDefault(); el.setPointerCapture(e.pointerId); el.classList.add('dragging');
    const root = document.documentElement; const start = axis === 'x' ? e.clientX : e.clientY; const base = parseFloat(getComputedStyle(root).getPropertyValue(cssVar)) || 0;
    const move = function (ev) { const d = ((axis === 'x' ? ev.clientX : ev.clientY) - start) * (axis === 'x' && document.documentElement.dir === 'rtl' ? -sign : sign); /* hebrew */ root.style.setProperty(cssVar, Math.max(min, Math.min(max(), base + d)) + 'px'); if (host) host.layout(); };
    const up = function () { if (state.auxTab === 'map') renderAux(); el.classList.remove('dragging'); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); };
    el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  });
}
function bindUi() {
  const sel = $('#sampleSelect');
  sel.innerHTML = Object.keys(SAMPLES).map(function (id) { return '<option value="' + id + '">' + esc(SAMPLES[id].title) + '</option>'; }).join('');
  sel.addEventListener('change', function () { openSample(sel.value); });
  $('#btnBuild').addEventListener('click', build);
  $('#btnCopy').addEventListener('click', copyPrompt);
  $('#btnFormat').addEventListener('click', function () { if (state.active) host.format(); });
  $('#btnAgent').addEventListener('click', showAgentInfo);
  $('#cmdCenter').addEventListener('click', function () { host.showCommands(); });
  $('#abHelp').addEventListener('click', showShortcuts);
  $('#btnReset').addEventListener('click', resetSample);
  $('#btnNewFile').addEventListener('click', function () { newFileRow = true; renderExplorer(); });
  $('#btnHidePanel').addEventListener('click', togglePanel);
  $('#sbProblems').addEventListener('click', function () { showPanel('problems'); });
  $('#sbBuild').addEventListener('click', function () { showAux($('#sbBuild').dataset.go || 'plan'); });
  $$('.ab-btn[data-view]').forEach(function (b) { b.addEventListener('click', function () { showSide(b.dataset.view); }); });
  $$('.ptab').forEach(function (b) { b.addEventListener('click', function () { showPanel(b.dataset.panel); }); });
  $$('.atab').forEach(function (b) { b.addEventListener('click', function () { showAux(b.dataset.aux); }); });
  $('#catalogSearch').addEventListener('input', renderCatalog);
  $('#overlay').addEventListener('click', function (e) { if (e.target.id === 'overlay' || e.target.closest('#dlgClose')) $('#overlay').hidden = true; });

  $('#tabs').addEventListener('click', function (e) {
    const x = e.target.closest('[data-close]'); if (x) { e.stopPropagation(); closeTab(x.dataset.close); return; }
    const t = e.target.closest('.tab'); if (t) openFile(t.dataset.file);
  });
  $('#tabs').addEventListener('auxclick', function (e) { const t = e.target.closest('.tab'); if (t && e.button === 1) closeTab(t.dataset.file); });
  const exp = $('#explorerBody');
  exp.addEventListener('click', function (e) {
    const del = e.target.closest('[data-del]'); if (del) { e.stopPropagation(); deleteAsk = del.dataset.del; renderExplorer(); return; }
    if (e.target.closest('[data-del-no]')) { deleteAsk = null; renderExplorer(); return; }
    const yes = e.target.closest('[data-del-yes]');
    if (yes) {
      const f = yes.dataset.delYes; deleteAsk = null;
      const files = {}; Object.keys(state.files).forEach(function (k) { if (k !== f) files[k] = state.files[k]; });
      state.files = files; state.open = state.open.filter(function (k) { return k !== f; });
      if (state.active === f) state.active = state.open[0] || Object.keys(files)[0];
      host.setFiles(); runAnalysis(); if (state.active) openFile(state.active); log('Deleted ' + f + '.'); return;
    }
    const sd = e.target.closest('.row[data-side]'); if (sd) return goToDecisions(sd.dataset.at);
    const r = e.target.closest('.row[data-file]'); if (r) openFile(r.dataset.file);
  });
  exp.addEventListener('keydown', function (e) {
    if (e.target.id === 'newFileInput') {
      if (e.key === 'Escape') { newFileRow = false; renderExplorer(); }
      if (e.key === 'Enter') {
        e.preventDefault();   // or the same key press also lands in the editor, as an empty line in the new file
        const nf = newFileKey(e.target.value, state.files);
        if (nf.empty) { newFileRow = false; renderExplorer(); return; }
        if (nf.error) return toast(nf.error, true);
        const n = nf.key;
        newFileRow = false; state.files[n] = '// ' + n.slice(n.lastIndexOf('/') + 1) + '\n\n';
        if (host.ensureModel) host.ensureModel(n);
        runAnalysis(); openFile(n); host.reveal(n, state.files[n].length, state.files[n].length); log('Created ' + n + '.');
      }
      return;
    }
    if (e.key === 'Enter') {
      const sd = e.target.closest('.row[data-side]'); if (sd) return goToDecisions(sd.dataset.at);
      const r = e.target.closest('.row[data-file]'); if (r) openFile(r.dataset.file);
    }
  });
  const jump = function (e) { const r = e.target.closest('[data-s]'); if (r && state.active) host.reveal(r.dataset.file || state.active, +r.dataset.s, +r.dataset.e); };
  $('#outlineBody').addEventListener('click', jump);
  $('#outlineBody').addEventListener('keydown', function (e) { if (e.key === 'Enter') jump(e); });
  $('#breadcrumbs').addEventListener('click', function (e) { if (e.target.closest('#bcExplain')) return explainHere(); jump(e); });
  $('#catalogBody').addEventListener('click', function (e) { const b = e.target.closest('[data-snip]'); if (b && state.active) host.insertSnippet(b.dataset.snip); });
  $('#panelProblems').addEventListener('click', function (e) {
    if (e.target.closest('[data-open-review]')) { e.stopPropagation(); return showAux('review'); }
    const fx = e.target.closest('[data-fix]');
    if (fx) {
      e.stopPropagation();
      const parts = fx.dataset.fix.split('|'); const A = fresh(); const d = A.files[parts[0]] && A.files[parts[0]].diags[+parts[1]]; if (!d) return;
      const a = actionsFor(A, parts[0], d.s, d.e).find(function (x) { return x.diag === d; });
      if (a) { host.applyEdits(a.edits, a.cursor); if (!a.cursor) host.reveal(parts[0], a.edits[0].s, a.edits[0].s); }
      return;
    }
    const r = e.target.closest('.prow'); if (r) host.reveal(r.dataset.file, +r.dataset.s, +r.dataset.e);
  });
  $('#panelProblems').addEventListener('keydown', function (e) { if (e.key === 'Enter') { const r = e.target.closest('.prow'); if (r) host.reveal(r.dataset.file, +r.dataset.s, +r.dataset.e); } });
  $('#panelChanges').addEventListener('click', function (e) { const r = e.target.closest('.crow:not(.c-fold), .cfile'); if (r) goToChange(r); });
  $('#panelChanges').addEventListener('keydown', function (e) { if (e.key === 'Enter') { const r = e.target.closest('.crow:not(.c-fold), .cfile'); if (r) goToChange(r); } });
  const openNote = function (ad) { const loc = locate(fresh(), ad); if (!loc) return toast('The place of this note no longer exists in the source.', true); host.reveal(loc.file, loc.s, loc.s); state.explain = { file: loc.file, offset: loc.s }; renderNotes(); };
  $('#panelNotes').addEventListener('click', function (e) {
    const A = fresh(); const ex = explained(A);
    const del = e.target.closest('[data-note-del]'); if (del) { delete state.notes[del.dataset.noteDel]; afterAnalysis(); return; }
    if (e.target.id === 'noteAsk' && ex) return copyText(explainRequest(A, ex.address));
    if (e.target.id === 'notesCopy') return copyText(JSON.stringify({ version: 1, notes: state.notes }, null, 2));
    if (e.target.id === 'noteSave' && ex) {
      const t = ($('#noteInput').value || '').trim(); if (!t) return toast('Paste what the agent said first.', true);
      state.notes[ex.address] = { by: 'agent', date: today(), text: t, fingerprint: fingerprintOf(A, ex.address) };
      $('#noteInput').value = ''; afterAnalysis(); toast('Note saved for ' + ex.address + '.'); return;
    }
    const j = e.target.closest('[data-jump]'); if (j) return jumpTo(j.dataset.jump);
    const r = e.target.closest('[data-note]'); if (r) openNote(r.dataset.note);
  });
  $('#panelNotes').addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.matches('[data-note]')) openNote(e.target.dataset.note); });
  $('#auxPreview').addEventListener('click', function (e) {
    const c = e.target.closest('[data-page]'); if (c) { state.previewPage = c.dataset.page; renderPreviewTab(fresh()); return; }
    const b = e.target.closest('.pv[data-s]'); if (b) { host.reveal(b.dataset.f, +b.dataset.s, +b.dataset.e); }
  });
  $('#auxMap').addEventListener('click', function (e) {
    if (e.target.id === 'epCopy') return copyText(securityRequest(fresh()));
    const j = e.target.closest('[data-jump]'); if (j) jumpTo(j.dataset.jump);
  });
  $('#auxMap').addEventListener('keydown', function (e) { if (e.key === 'Enter') { const j = e.target.closest('[data-jump]'); if (j) jumpTo(j.dataset.jump); } });
  $('#auxReview').addEventListener('click', function (e) {
    if (e.target.id === 'reviewAsk') { const A = fresh(); if (reviewGate(A, state.review).errors) return toast('Fix the errors in the source first. The agent only reviews a source that checks.', true); const sc = reviewScope(A, state.review, state.replies); const nothingNew = !!sc && !sc.changed.places.length && !sc.settle.length && !A.noPattern.length && !A.words.some(function (w) { return w.state === 'pending' || w.state === 'missing'; }); copyText(reviewRequest(A, state.review, state.replies, nothingNew)); return toast(sc && !nothingNew ? 'The request is on the clipboard. It asks only about what changed since the last review. Paste it to your agent, then paste the answer here.' : 'The review request is on the clipboard. Paste it to your agent, then paste the answer here.'); }
    if (e.target.id === 'reviewApply') return applyReviewPaste();
    const w = e.target.closest('[data-words]'); if (w) return applyWordsFix(w.dataset.file, +w.dataset.s, w.dataset.words);
    const j = e.target.closest('[data-jump]'); if (j) return jumpTo(j.dataset.jump);
    const at = e.target.closest('.rv-at[data-file]'); if (at) host.reveal(at.dataset.file, +at.dataset.s, +at.dataset.s);
  });
  $('#auxReview').addEventListener('input', function (e) { const k = e.target.dataset && e.target.dataset.reply; if (k) { state.replies[k] = e.target.value; saveSoon(); } });
  $('#auxReview').addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.matches('tr[data-jump]')) jumpTo(e.target.dataset.jump); });
  $('#auxBrief').addEventListener('change', function (e) {
    if (e.target.id === 'briefSelect') { state.briefUnit = e.target.value; state.followCursor = false; fresh(); renderBriefTab(state.analysis); }
    if (e.target.id === 'briefFollow') { state.followCursor = e.target.checked; renderBriefTab(fresh()); }
  });
  $('#auxBrief').addEventListener('click', function (e) {
    if (e.target.id === 'briefCopy') { const A = fresh(); const u = A.units.find(function (x) { return x.id === state.briefUnit; }); if (u) copyText(briefFor(u, A, state.review)); }
    if (e.target.id === 'briefCopyAll') copyPrompt();
  });
  $('#auxPlan').addEventListener('click', function (e) {
    if (e.target.id === 'planBuild') return build();
    if (e.target.id === 'planCopy') { const A = fresh(); return copyText(workOrder(planNow(A), A, state.review)); }
    if (e.target.closest('[data-open-review]')) return showAux('review');
    const hd = e.target.closest('.plan-head[data-file]'); if (hd) host.reveal(hd.dataset.file, +hd.dataset.s, +hd.dataset.e);
  });
  $('#auxGuide').addEventListener('click', function (e) { const b = e.target.closest('[data-guide]'); if (b) guideStep(b.dataset.guide); });

  makeSash($('#sashSidebar'), '--sidebar-w', 'x', 1, 150, function () { return 480; });
  makeSash($('#sashAux'), '--aux-w', 'x', -1, 280, function () { return Math.max(320, window.innerWidth - 420); });
  makeSash($('#sashPanel'), '--panel-h', 'y', -1, 60, function () { return Math.max(120, window.innerHeight - 220); });

  document.addEventListener('keydown', function (e) {
    const mod = e.ctrlKey || e.metaKey;
    if (e.key === 'Escape' && !$('#overlay').hidden) { $('#overlay').hidden = true; return; }
    if (mod && !e.shiftKey && (e.key === 's' || e.key === 'S')) { e.preventDefault(); saveSoon(); if (!host || host.kind === 'lite') toast('Saved in this browser.'); return; }
    if (!host || host.kind !== 'lite') return;
    if (mod && e.shiftKey && (e.key === 'B' || e.key === 'b')) { e.preventDefault(); build(); }
    else if (mod && !e.shiftKey && (e.key === 'b' || e.key === 'B')) { e.preventDefault(); toggleSidebar(); }
    else if (mod && (e.key === 'j' || e.key === 'J')) { e.preventDefault(); togglePanel(); }
    else if (e.shiftKey && e.altKey && (e.key === 'F' || e.key === 'f')) { e.preventDefault(); if (state.active) host.format(); }
    else if (e.key === 'F1') { e.preventDefault(); showShortcuts(); }
  });
  window.addEventListener('resize', function () { if (host) host.layout(); if (state.auxTab === 'map' && state.analysis) renderAux(); });
}
function start(h, note) {
  host = h;
  $('#loading').hidden = true;
  afterAnalysis = function () {
    computeNoteMarks(state.analysis);
    host.refresh(); renderTabs(); renderExplorer(); renderProblems(); renderNotes(); renderAux(); renderStatus(); renderBreadcrumbs();
    if (state.sideView === 'outline') renderOutline();
    if (state.sideView === 'catalog') renderCatalog();
    saveSoon();
  };
  const saved = loadSaved();
  if (saved) { state.projects = saved.projects; state.sample = saved.sample; }
  // a link may name the sample to open, as in ide.html?sample=banana-pre-review
  if (typeof heStartSample === 'function') state.sample = heStartSample(state.sample);   // hebrew
  const asked = new URLSearchParams(location.search).get('sample');
  if (asked && Object.prototype.hasOwnProperty.call(SAMPLES, asked)) state.sample = asked;
  loadProject(state.sample, !state.projects[state.sample]);
  showAux(PROJECT && PROJECT.view === 'after' ? 'review' : 'preview'); showPanel('problems');
  log('Editor: ' + host.label + '.' + (note ? ' ' + note : ''));
  if (note) toast(note);
  host.focus();
}
function init() {
  bindUi();
  if (PROJECT) setUpProjectPage();
  const q = location.search || '';
  const liteNote = 'Running the built-in editor. Completions, hovers, quick fixes, rename and "explain this line" all work offline. Open this file online to get the Monaco editor.';
  if (typeof heShadow === 'function') return start(createLiteHost($('#editor')), null);   // hebrew: Monaco does not lay out right to left
  if (/[?&](lite|plain)\b/.test(q)) return start(createLiteHost($('#editor')), null);
  loadMonaco(function (monaco) {
    try { start(createMonacoHost($('#editor'), monaco), null); }
    catch (e) { console.error(e); $('#editor').innerHTML = ''; start(createLiteHost($('#editor')), liteNote); }
  }, function () { start(createLiteHost($('#editor')), liteNote); });
}
init();
