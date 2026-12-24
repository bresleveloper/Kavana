// The Hebrew page without a browser: it builds, the English page keeps its lines, and the editor answers in Hebrew.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const read = f => fs.readFileSync(path.join(dir, f), 'utf8');
let failures = 0;
function ok(cond, msg) { if (!cond) { failures++; console.log('  FAIL: ' + msg); } else console.log('  ok: ' + msg); }

console.log('1. both pages build');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kavana-he-'));
for (const lang of ['', 'he', 'he-empty']) {
  const r = spawnSync(process.execPath, ['build.mjs', path.join(tmp, (lang || 'en') + '.html')].concat(lang ? [lang] : []), { cwd: dir, encoding: 'utf8' });
  ok(r.status === 0, 'build ' + (lang || 'en') + (r.status ? ': ' + r.stderr.slice(0, 400) : ''));
}
const he = fs.readFileSync(path.join(tmp, 'he.html'), 'utf8'), empty = fs.readFileSync(path.join(tmp, 'he-empty.html'), 'utf8');
ok(he.includes('<html lang="he" dir="rtl">') && he.includes('<script type="application/json" id="kavanaProject">null</script>'), 'the Hebrew page is right to left and has the place for a project');
ok(he.includes('SAMPLES.banana = {') && !empty.includes('SAMPLES.banana = {'), 'the empty Hebrew page has no samples');

console.log('2. the English page: only the marked lines changed');
let old = null;
try { old = execFileSync('git', ['show', 'HEAD:./../../docs/ide.html'], { cwd: dir, encoding: 'utf8', maxBuffer: 1 << 26 }); } catch (e) { console.log('  skipped: no git copy of docs/ide.html'); }
if (old !== null) {
  const had = new Set(old.split('\n'));
  const css = read('style.css'), mark = css.indexOf('/* ---------- hebrew');
  const block = new Set(css.slice(mark).split('\n'));
  const added = fs.readFileSync(path.join(tmp, 'en.html'), 'utf8').split('\n').filter(l => !had.has(l) && !block.has(l) && !/hebrew/.test(l));
  ok(mark >= 0 && added.length === 0, 'no unmarked line' + (added.length ? ': ' + added.slice(0, 3).join(' | ').slice(0, 300) : ''));
}

// the core, the Hebrew layer and the samples of the Hebrew page, as one script without a DOM
const code = ['core1.js', 'core2.js', 'core3.js', 'hebrew.js', 'samples.js', 'ide-he-labels.js', 'samples-he.js', 'ide-he.js'].map(read).join('\n') +
  '\n;globalThis.K = { SAMPLES, HE, HE_LABELS, heText, heProject, heReserved, heNameFits, isHebrewFile, heEmbedded, heStartSample, H: heShadow({ analyzeFolder, complete, hoverAt, signatureAt, definitionAt, renameOccurrences, symbolsOf, actionsFor, lex, formatText, catalogGroups, renderPreview, applyReviewAnswer, applyEditsTo, PARTS: PARTS }) };';
vm.runInThisContext(code, { filename: 'hebrew-page.js' });
const { SAMPLES, HE_LABELS, H } = globalThis.K;
const hasHebrew = s => /[א-ת]/.test(s);
const errors = A => Object.keys(A.files).reduce((all, f) => all.concat(A.files[f].diags.filter(d => d.sev === 'error').map(d => f + ' ' + d.code + ' ' + d.msg)), []);
const open = id => { const s = SAMPLES[id]; globalThis.K.heProject(s); const files = Object.assign({}, s.files); return { files, A: H.analyzeFolder(files, {}) }; };

console.log('3. labels');
const J = ['Explorer', 'Catalog', 'Outline', 'Problems', 'Output', 'Notes', 'Changes', 'Preview', 'Map', 'Review', 'Brief', 'Plan', 'Guide', 'Build', 'Format', 'Copy prompt'];
const ui = read('ui1.js') + read('ui2.js') + read('shell.html');
const lost = J.filter(k => !HE_LABELS[k] || !ui.includes(k));
ok(lost.length === 0, 'the 16 main labels have Hebrew and are still on the screen' + (lost.length ? ': ' + lost.join(', ') : ''));

console.log('4. the two samples');
const bakery = open('bakery'), banana = open('banana');
// the bakery is a first draft: one of its lines is left unclear on purpose
ok(errors(bakery.A).length === 1 && / K310 /.test(errors(bakery.A)[0]), 'bakery: one unclear line' + (errors(bakery.A).length === 1 ? '' : ', and ' + errors(bakery.A).slice(0, 4).join(' | ')));
ok(errors(banana.A).length === 0, 'banana' + (errors(banana.A).length ? ': ' + errors(banana.A).slice(0, 4).join(' | ') : ''));

console.log('5. the editor on the banana sample');
globalThis.K.heProject(SAMPLES.banana);
const A = H.analyzeFolder(banana.files, {}), site = banana.files['site.kav'], wp = banana.files['banana.kav'];
ok(A.files['site.kav'].text === site, 'the view shows the Hebrew text');
ok(A.files['site.kav'].toks.every(t => t.e <= site.length) && A.files['site.kav'].toks.some(t => hasHebrew(site.slice(t.s, t.e))), 'tokens stand on the Hebrew text');
const lib = 'רכיבים_מוכנים.';
const at = site.indexOf(lib) + lib.length;
const items = H.complete(A, 'site.kav', at);
ok(items.length === Object.keys(H.PARTS).length && items.every(i => hasHebrew(i.label)), 'after ' + lib + ' come ' + items.length + ' Hebrew parts');
const hv = H.hoverAt(A, 'site.kav', site.indexOf('באנר') + 1);
ok(!!hv && site.slice(hv.s, hv.e).includes('באנר') && hasHebrew(hv.md), 'hover on a part: ' + (hv && site.slice(hv.s, hv.e)));
const use = site.indexOf('= בננה(') + 2;
const def = H.definitionAt(A, 'site.kav', use + 1);
ok(!!def && def.file === 'banana.kav' && wp.slice(def.s, def.e) === 'בננה', 'definition: ' + (def && def.file + ' ' + banana.files[def.file].slice(def.s, def.e)));
const r = H.renameOccurrences(banana.files, {}, 'banana.kav', wp.indexOf('רכיב בננה(') + 6);
const files = r ? [...new Set(r.occ.map(o => o.file))].sort() : [];
ok(!!r && files.join() === 'banana.kav,site.kav' && r.occ.every(o => banana.files[o.file].slice(o.s, o.e) === 'בננה'), 'rename of the webpart reaches ' + files.join(', ') + ' (' + (r && r.occ.length) + ' places)');
ok(globalThis.K.heReserved('רכיב') && !globalThis.K.heReserved('תפוח'), 'a Hebrew keyword is not a name');
const flat = list => list.reduce((all, x) => all.concat(x, flat(x.children || [])), []);
const syms = flat(H.symbolsOf(A, 'banana.kav'));
ok(syms.length > 0 && syms.every(x => x.e <= wp.length) && syms.some(x => hasHebrew(x.name)), 'the outline is in Hebrew: ' + syms.slice(0, 4).map(x => x.name).join(', '));
const messy = wp.replace(/\n {4}/g, '\n          ');
const neat = H.formatText(messy);
ok(neat.replace(/\s/g, '') === wp.replace(/\s/g, '') && neat !== messy, 'format changes only spaces');
const groups = H.catalogGroups(A, 'site.kav', '');
const found = H.catalogGroups(A, 'site.kav', 'כפתור');
ok(groups.length > 0 && found.length > 0 && found.every(g => g.items.every(i => hasHebrew(i.name + (i.sig || '')))), 'the catalog is searched in Hebrew');
const pv = H.renderPreview(A, null);
const spots = [...String(pv.html).matchAll(/data-f="([^"]*)" data-s="(\d+)" data-e="(\d+)"/g)];
ok(spots.length > 0 && spots.every(m => +m[3] <= banana.files[m[1]].length), 'the preview points into the Hebrew files');

console.log('6. an error in a Hebrew file, and its fix');
const broken = Object.assign({}, banana.files, { 'site.kav': site.replace('רכיבים_מוכנים.כותרת(', 'רכיבים_מוכנים.כותרתת(') });
const B = H.analyzeFolder(broken, {});
const d = B.files['site.kav'].diags.find(x => x.sev === 'error');
ok(!!d && broken['site.kav'].slice(d.s, d.e).includes('כותרתת') && hasHebrew(d.msg), 'the error stands on the Hebrew word: ' + (d && d.msg));
const fix = d && H.actionsFor(B, 'site.kav', d.s, d.e).find(a => a.diag === d);
ok(!d || !d.fix || (!!fix && fix.edits.every(e => e.s >= d.s - 40 && !/[A-Za-z]{3}/.test(e.text))), 'its fix writes Hebrew: ' + (fix ? fix.edits.map(e => e.text).join(' ') : 'no fix'));

const wish = Object.assign({}, banana.files, { 'site.kav': site.replace('משתנה בננה = בננה()', 'משתנה בננה = בננה()\n        רכיב("שעון קטן")') });
const W = H.analyzeFolder(wish, {});
const said = H.applyReviewAnswer(W, { verdict: 'ready', descriptions: [{ id: 'd1', intent: 'שעון קטן ועגול.', agent: ['בפינה'] }], findings: [], units: {} }, '2026-12-22');
const written = said.edits ? H.applyEditsTo(wish, said.edits)['site.kav'] : '';
ok(/כוונה: "שעון קטן ועגול\."/.test(written) && /סוכן: +"בפינה"/.test(written) && !/intent|agent|webpart/.test(written), 'an answer of the reviewer is written in Hebrew' + (said.error ? ': ' + said.error : ''));

console.log('7. a rename in an English file');
{
  const fits = globalThis.K.heNameFits, EN = 'website Shop {\n    page Home at "/" {\n        Counter()\n    }\n}\nwebpart Counter() {\n    webpart("counts clicks")\n}\n';
  ok(!fits('מונה', [EN]) && !fits('מונה', [site, EN]) && fits('Tally', [EN]) && fits('מונה', [site, wp]), 'a Hebrew name is refused in an English file, and taken in Hebrew files');
  // the real lines of the editor: they ask before anything is written
  const rename = read('ui1.js').split('function startRename() {')[1].split('\n  }\n')[0];
  ok(rename.indexOf('!heNameFits(nv,') > 0 && rename.indexOf('!heNameFits(nv,') < rename.indexOf('applyEdits('), 'the rename of the editor asks first');
  globalThis.K.heProject(null);
  const named = EN.split('Counter').join('מונה'), V = H.analyzeFolder({ 'site.kav': named }, {});
  ok(errors(V).some(e => / K001 /.test(e)) && !globalThis.K.isHebrewFile(named), 'a Hebrew name that is typed there is an error, and the file stays left to right');
  const E = H.analyzeFolder({ 'site.kav': EN }, {});
  ok(!errors(E).length && !H.renderPreview(E, null).html.includes('he_'), 'without it the site has no error');
}

console.log('8. the project of a user');
globalThis.document = { getElementById: id => id === 'kavanaProject' ? { textContent: JSON.stringify({ name: 'נסיון', files: banana.files, names: SAMPLES.banana.names, review: null }) } : null };
globalThis.K.heEmbedded();
// ui1.js leaves the project to the Hebrew page, and asks it whether the project describes existing code
const ui1 = read('ui1.js'), block = ui1.slice(ui1.indexOf('const PROJECT = '), ui1.indexOf('const LS_KEY = '));
const taken = existing => { SAMPLES.project.existing = existing; return vm.runInThisContext('(function () {\n' + block + '\nreturn [PROJECT, EXISTING_CODE, Object.keys(SAMPLES).length > 1]; })()'); };
const plain = JSON.stringify(taken(false)), described = JSON.stringify(taken(true));
ok(plain === '[null,false,true]' && described === '[null,true,true]', 'the page keeps the project and its samples, and knows existing code: ' + plain + ' ' + described);
delete globalThis.document;
ok(Object.keys(SAMPLES)[0] === 'project' && SAMPLES.project.active === 'site.kav' && globalThis.K.heStartSample('banana') === 'project', 'it is the first project and it opens');

fs.rmSync(tmp, { recursive: true, force: true });
console.log(failures ? failures + ' FAILED' : 'ALL PASSED');
process.exit(failures ? 1 : 0);
