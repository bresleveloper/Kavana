// Language core: samples, the one-line change, error cases, the forms of 0.1, robustness.
import fs from 'node:fs';
import vm from 'node:vm';
import os from 'node:os';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const code = ['core1.js', 'core2.js', 'samples.js'].map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n') +
  '\n;globalThis.K = { hang: typeof hang === "undefined" ? undefined : hang, allowedPlace: typeof allowedPlace === "undefined" ? undefined : allowedPlace, charCount: typeof charCount === "undefined" ? undefined : charCount, entryCaution: typeof entryCaution === "undefined" ? undefined : entryCaution, signInPages: typeof signInPages === "undefined" ? undefined : signInPages, lineEndOf: typeof lineEndOf === "undefined" ? undefined : lineEndOf, stackOf, stackLine, lex, parse, analyze, DECORATORS, MESSAGES, patternProblem: typeof patternProblem === "undefined" ? undefined : patternProblem, ruleFailures: typeof ruleFailures === "undefined" ? undefined : ruleFailures, looksLikeInjection: typeof looksLikeInjection === "undefined" ? undefined : looksLikeInjection, SCAN_SENTENCE: typeof SCAN_SENTENCE === "undefined" ? undefined : SCAN_SENTENCE, parsePattern: typeof parsePattern === "undefined" ? undefined : parsePattern, repeatProblem: typeof repeatProblem === "undefined" ? undefined : repeatProblem, takes: typeof takes === "undefined" ? undefined : takes, ruleInWords: typeof ruleInWords === "undefined" ? undefined : ruleInWords, tableRules: typeof tableRules === "undefined" ? undefined : tableRules, databaseProtection: typeof databaseProtection === "undefined" ? undefined : databaseProtection, agentLines, conflictMark, analyzeFolder: typeof analyzeFolder === "undefined" ? undefined : analyzeFolder, decisionEdit, decisionSetEdit, decisionDropEdit, PARTS, PARTS_SHARED, DATA_LIB, computePlan, snapshotOf, builtOfMapping: typeof builtOfMapping === "undefined" ? undefined : builtOfMapping, ignoreText: typeof ignoreText === "undefined" ? undefined : ignoreText, workOrder, briefFor, fullPrompt, SAMPLES, unitAt, addressAt, buildMap, entryPoints, entryPointsText, effortOf, wordsState, reviewGate, stampReview, findingState, noteState, pendingDescriptions, reviewedDescriptions, reviewAfterDecision, reviewRequest, parseReviewAnswer, applyReviewAnswer, explainRequest, projectFingerprint, signInPages: typeof signInPages === "undefined" ? undefined : signInPages, isBuilt: typeof isBuilt === "undefined" ? undefined : isBuilt, shapeRules: typeof shapeRules === "undefined" ? undefined : shapeRules, rulesFileText: typeof rulesFileText === "undefined" ? undefined : rulesFileText, hasServerSide: typeof hasServerSide === "undefined" ? undefined : hasServerSide, engineConstraints: typeof engineConstraints === "undefined" ? undefined : engineConstraints, WAYS: typeof WAYS === "undefined" ? undefined : WAYS, FACTOR_DEPTH: typeof FACTOR_DEPTH === "undefined" ? undefined : FACTOR_DEPTH };';
vm.runInThisContext(code, { filename: 'core-bundle.js' });
const K = globalThis.K;

let failures = 0;
function ok(cond, msg) { if (!cond) { failures++; console.log('  FAIL: ' + msg); } else console.log('  ok: ' + msg); }
function lineCol(text, off) { const pre = text.slice(0, off); const ln = pre.split('\n').length; return ln + ':' + (off - pre.lastIndexOf('\n')); }
function showDiags(A, sevs) {
  let n = 0;
  for (const f of A.order) for (const d of A.files[f].diags) {
    if (sevs && !sevs.includes(d.sev)) continue;
    n++;
    console.log('    ' + f + ' ' + lineCol(A.files[f].text, d.s) + ' [' + d.sev + ' ' + d.code + '] ' + d.msg + (d.fix ? '  (fix: ' + d.fix.type + ')' : ''));
  }
  return n;
}
const count = (A, sev) => A.order.reduce((s, f) => s + A.files[f].diags.filter(d => d.sev === sev).length, 0);

for (const id of ['banana', 'studio', 'blank']) {
  console.log('\n=== sample: ' + id);
  const A = K.analyze(K.SAMPLES[id].files);
  showDiags(A);
  // the studio has a page with sign-in, which is not built yet: that is its one warning
  const signIn = id === 'studio' ? 1 : 0;
  ok(count(A, 'error') + count(A, 'info') === 0 && count(A, 'warning') === signIn, id + ' is clean: no errors and no descriptions waiting for review, and ' + (signIn ? 'the one warning of its page with sign-in' : 'no warnings'));
  console.log('  units: ' + A.units.map(u => u.id).join(', '));
  ok(A.words.every(w => w.state === 'ok'), 'every description has an intent (' + A.words.length + ' descriptions)');
}

console.log('\n=== samples: the banana game, before and after its review');
{
  const before = K.analyze(K.SAMPLES['banana-pre-review'].files), after = K.analyze(K.SAMPLES['banana-post-review'].files);
  ok(count(before, 'error') === 0 && before.words.every(w => w.state === 'pending') && before.words.length === 23, 'before the review: no errors, and all 23 descriptions wait for it');
  ok(!Object.values(K.SAMPLES['banana-pre-review'].files).some(t => /\b(intent|agent):\s*"/.test(t)), 'before the review: no line that a review or an agent writes');
  ok(K.SAMPLES['banana-pre-review'].files['game.kav'] === fs.readFileSync(path.join(dir, '../../docs/examples/banana-2/src/game.kav'), 'utf8'), 'before the review: game.kav is the published example, byte for byte');
  ok(count(after, 'error') + count(after, 'info') === 0 && after.words.every(w => w.state === 'ok'), 'after the review: no errors, and every description has its intent');
}

console.log('\n=== sample: draft (stage 2 has not passed)');
{
  const A = K.analyze(K.SAMPLES.draft.files);
  showDiags(A);
  ok(count(A, 'error') === 1 && A.files['site.kav'].diags.some(d => d.code === 'K310'), 'one error: the description the agent marked unclear');
  ok(count(A, 'info') === 3, 'three descriptions wait for review: ' + count(A, 'info'));
  ok(A.words.filter(w => w.state === 'pending').length === 3 && A.words.filter(w => w.state === 'unclear').length === 1, 'states: 3 pending, 1 unclear');
  const rev = K.SAMPLES.draft.review;
  ok(rev.findings.every(f => K.addressAt && A.units.some(u => f.at === u.id || f.at.indexOf(u.id + '/') === 0 && u.clauses.some(c => f.at === u.id + '/' + c.key))), 'every sample finding points at a real place: ' + rev.findings.map(f => f.at).join(', '));
}
for (const id of ['banana', 'banana-post-review', 'studio']) {
  const A = K.analyze(K.SAMPLES[id].files);
  const s = K.SAMPLES[id];
  const real = (at) => A.units.some(u => at === u.id || (at.indexOf(u.id + '/') === 0 && u.clauses.some(c => at === u.id + '/' + c.key)));
  ok(Object.keys(s.notes).every(real), id + ': every sample note points at a real place');
  ok((s.review.findings || []).every(f => real(f.at)), id + ': every sample finding points at a real place');
  // how a person signs in or gets a role is not settled yet, and a reviewer is told not to ask about it
  ok(!(s.review.findings || []).some(f => /^role:/.test(f.at) || /sign.?in|gets (this|the|a) role/i.test(f.message + ' ' + (f.question || ''))) && !/becomes the owner/.test(s.review.summary || ''), id + ': no sample finding asks how a person signs in or gets a role');
  ok(Object.keys(s.review.units).every(u => A.units.some(x => x.id === u)), id + ': every reviewed unit exists');
}

console.log('\n=== one-line change');
{
  const SPIN = '    on pressLeft + pressRight => {\n        human:  "both at once = spin",\n        intent: "The banana does a full spin.",\n        agent:  "One turn, about half a second."\n    }\n';
  const files = Object.assign({}, K.SAMPLES.banana.files);
  const A0 = K.analyze(files);
  const built = K.snapshotOf(A0);
  ok(K.computePlan(A0, built).items.length === 0, 'no changes right after a build');
  files['banana.kav'] = files['banana.kav'].replace('\n    return banana\n', SPIN + '\n    return banana\n');
  const A1 = K.analyze(files);
  showDiags(A1, ['error', 'warning', 'info']);
  const plan = K.computePlan(A1, built);
  ok(plan.items.length === 1 && plan.items[0].id === 'webpart:Banana', 'exactly one unit changed: ' + plan.items.map(i => i.id).join(','));
  ok(plan.items[0].clauses.length === 1 && plan.items[0].clauses[0].op === '+', 'exactly one clause added: ' + JSON.stringify(plan.items[0].clauses.map(c => c.op + c.key)));
  ok(plan.ripple.length === 0, 'no ripple');
  console.log(K.workOrder(plan, A1, K.SAMPLES.banana.review).split('\n').map(l => '    | ' + l).join('\n'));

  // the human line is where the human says what they want: an edit of it alone rebuilds that clause (0.1, decision 2)
  const f2 = Object.assign({}, K.SAMPLES.banana.files);
  f2['banana.kav'] = f2['banana.kav'].replace('human:  "duck"', 'human:  "duck down please"');
  const p2 = K.computePlan(K.analyze(f2), built);
  ok(p2.items.length === 1 && p2.items[0].id === 'webpart:Banana' && p2.items[0].clauses.length === 1 && p2.items[0].clauses[0].key === 'on:pressDown' && p2.items[0].clauses[0].op === '~' && p2.ripple.length === 0,
    'editing only a human line rebuilds exactly that clause: ' + JSON.stringify(p2.items.map(i => i.id + ' ' + i.clauses.map(c => c.op + c.key).join(' '))));
  const wo2 = K.workOrder(p2, K.analyze(f2), K.SAMPLES.banana.review);
  ok(/was: [^\n]*\n\s+\(human\) duck\n/.test(wo2) && /now: [^\n]*\n\s+\(human\) duck down please\n/.test(wo2), 'and the work order shows the human line as it was and as it is now');
  // the same holds for the words of a when line, which keeps its name
  const f2w = Object.assign({}, K.SAMPLES.banana.files);
  f2w['banana.kav'] = f2w['banana.kav'].replace('human:  "up arrow let go"', 'human:  "the up arrow is let go"');
  const p2w = K.computePlan(K.analyze(f2w), built);
  ok(p2w.items.length === 1 && p2w.items[0].id === 'webpart:Arrows' && p2w.items[0].clauses.map(c => c.op + c.key).join(' ') === '~when:controls.pressUp', 'editing the words of a when line is one changed clause, not one removed and one added: ' + JSON.stringify(p2w.items.map(i => i.id + ' ' + i.clauses.map(c => c.op + c.key).join(' '))));
  // the agent line is a decision: changing it rebuilds that clause
  const f2b = Object.assign({}, K.SAMPLES.banana.files);
  f2b['banana.kav'] = f2b['banana.kav'].replace('It squashes to half its height for a moment.', 'It squashes to a third of its height.');
  const p2b = K.computePlan(K.analyze(f2b), built);
  ok(p2b.items.length === 1 && p2b.items[0].clauses.length === 1 && p2b.items[0].clauses[0].key === 'on:pressDown', 'editing an agent line rebuilds exactly that clause');
  // comments
  const f2c = Object.assign({}, K.SAMPLES.banana.files);
  f2c['banana.kav'] = f2c['banana.kav'].replace('// The arrows do not know', '// EDITED: the arrows do not know');
  ok(K.computePlan(K.analyze(f2c), built).items.length === 0, 'a comment change is not a change');

  // interface change ripples
  const f3 = Object.assign({}, K.SAMPLES.banana.files);
  f3['banana.kav'] = f3['banana.kav'].replace('    pressRight(duration: ms)\n', '    pressRight(duration: ms)\n    shake()\n');
  const A3 = K.analyze(f3);
  const errs = A3.files['banana.kav'].diags.filter(d => d.code === 'K201');
  ok(errs.length === 1, 'adding a signal makes the implementer fail with K201: ' + (errs[0] ? errs[0].msg : ''));
  const p3 = K.computePlan(A3, built);
  ok(p3.ripple.some(r => r.id === 'webpart:Banana') && p3.ripple.some(r => r.id === 'webpart:Arrows'), 'interface change ripples to Banana and Arrows: ' + p3.ripple.map(r => r.id).join(', '));
  // the work order names the units that are checked again, where it says that the contract changed
  const wo3a = K.workOrder(p3, A3, K.SAMPLES.banana.review);
  ok(wo3a.includes('\nContract CHANGED: these units depend on it and are checked again: ' + p3.ripple.map(r => r.id).join(', ') + '.\n') && !/units that depend on it are listed below/.test(wo3a), 'the work order names the units that depend on the changed contract and are checked again');
  const itemOnly = K.workOrder(Object.assign({}, p3, { ripple: [] }), A3, K.SAMPLES.banana.review);
  ok(itemOnly.includes('\nContract CHANGED: no other unit has to be checked again because of it.\n'), 'and says so where no unit depends on it');

  const f4 = Object.assign({}, K.SAMPLES.banana.files);
  f4['site.kav'] = f4['site.kav'].replace('#FFD93D', '#00FF00');
  const p4 = K.computePlan(K.analyze(f4), built);
  ok(p4.items.length === 1 && p4.items[0].id === 'site' && p4.items[0].clauses.length === 1 && p4.items[0].clauses[0].key === 'theme' && !p4.retarget, 'theme color: one unit, one clause');
  const f5 = Object.assign({}, K.SAMPLES.banana.files);
  f5['site.kav'] = f5['site.kav'].replace('@vue @python', '@react @python');
  const p5 = K.computePlan(K.analyze(f5), built);
  ok(p5.retarget && p5.untouched === 0, 'changing the technology rebuilds everything on that side');
}

console.log('\n=== 0.1: the mapping stands in place of the record, and holds no text');
{
  const files = Object.assign({}, K.SAMPLES.banana.files);
  const A0 = K.analyze(files); const snap = K.snapshotOf(A0);
  // the mapping of a build of this source, and what one machine remembers of the text of each clause
  const map = { form: 1, units: {}, clauses: {}, files: {} }; const texts = {};
  Object.keys(snap.units).forEach(id => {
    map.units[id] = { source: snap.units[id].hash, contract: snap.units[id].contract };
    Object.keys(snap.units[id].clauses).forEach(k => { const c = snap.units[id].clauses[k]; map.clauses[id + '/' + k] = { source: c.hash }; texts[id + '/' + k] = { source: c.hash, text: c.text }; });
  });
  const from = (m, t) => K.builtOfMapping ? K.builtOfMapping(m, t) : { units: {} };
  ok(!!K.builtOfMapping && K.builtOfMapping(null, texts) === null && K.computePlan(A0, from(null, texts)).first, 'with no mapping nothing was built: every unit is new');
  ok(K.computePlan(A0, from(map, null)).items.length === 0, 'the fingerprints of the mapping alone say that nothing changed');
  const f2 = Object.assign({}, files); f2['banana.kav'] = f2['banana.kav'].replace('human:  "duck"', 'human:  "duck down please"');
  const A2 = K.analyze(f2);
  const withText = K.workOrder(K.computePlan(A2, from(map, texts)), A2, K.SAMPLES.banana.review);
  ok(/~ clause \[on:pressDown\]\n {4}was: [^\n]*\n\s+\(human\) duck\n/.test(withText) && /now: [^\n]*\n\s+\(human\) duck down please\n/.test(withText), 'where this machine remembers the text that was built, the work order shows the clause as it was');
  const p2 = K.computePlan(A2, from(map, null));
  const noText = K.workOrder(p2, A2, K.SAMPLES.banana.review);
  ok(p2.items.length === 1 && p2.items[0].clauses.map(c => c.op + c.key).join(' ') === '~on:pressDown' && !/was:/.test(noText) && /~ clause \[on:pressDown\]\n {4}now: /.test(noText), 'where it does not, the same clause is named, without what it was');
  const stale = JSON.parse(JSON.stringify(texts)); stale['webpart:Banana/on:pressDown'].source = '00000000';
  ok(!/was:/.test(K.workOrder(K.computePlan(A2, from(map, stale)), A2, K.SAMPLES.banana.review)), 'a remembered text that is not the one the mapping was built from is not shown');
  const f3 = Object.assign({}, files); f3['banana.kav'] = f3['banana.kav'].replace(/\n    on pressDown\(duration\) => \{[^}]*\}\n/, '\n');
  const A3 = K.analyze(f3); let wo3 = '';
  try { wo3 = K.workOrder(K.computePlan(A3, from(map, null)), A3, K.SAMPLES.banana.review); } catch (e) { wo3 = 'THREW ' + e.message; }
  ok(wo3.includes('\n- clause [on:pressDown]\nContract'), 'a clause that is gone is named too, though its text is not known: ' + wo3.split('\n').filter(l => /THREW|- clause/.test(l)).join(' '));
  map.clauses['webpart:Banana/on:pressUp'].code = 'aaaaaaaa'; map.files['web/src/webparts/Banana.vue'] = { unit: 'webpart:Banana', code: 'bbbbbbbb' }; map.files['web/index.html'] = { code: 'cccccccc' };
  const b = from(map, null);
  ok(!!b.code && b.code.clauses['webpart:Banana/on:pressUp'] === 'aaaaaaaa' && b.code.files['web/src/webparts/Banana.vue'].unit === 'webpart:Banana' && b.code.files['web/src/webparts/Banana.vue'].hash === 'bbbbbbbb' && b.code.files['web/index.html'].hash === 'cccccccc' && !b.code.files['web/index.html'].unit,
    'the fingerprints of the code come from the mapping as well: of every clause, and of every file');
  ok(from({ form: 1, units: map.units, clauses: {}, files: {} }, null).code === null, 'a mapping that was made before there was any code holds none');
}

console.log('\n=== 0.1: a name from outside is looked up among the names of its own table');
{
  // an id in the answer of a reviewer, and a key in a file of the tool, are names from outside: constructor and
  // __proto__ are names like any other, and a table never finds in its prototype what its own names do not hold
  const A = K.analyze(K.SAMPLES.draft.files);
  const said = [];
  ['constructor', '__proto__', 'toString', 'hasOwnProperty'].forEach(id => {
    const r = K.applyReviewAnswer(A, { verdict: 'ready', descriptions: [{ id: id, intent: 'A thing.' }], findings: [], units: {} }, '2026-12-08');
    if (!(!r.error && r.edits.length === 0 && r.notes.includes('Skipped a description with an unknown id: ' + JSON.stringify(id) + '.'))) said.push(id + ': ' + (r.error || r.notes.join(' | ')));
  });
  ok(said.length === 0, 'an id of the reviewer that every object has is an unknown id, and nothing is written: ' + said.join(' || '));
  const odd = JSON.parse('{"verdict": "ready", "descriptions": [], "findings": [], "units": {"__proto__": {"effort": 5}, "constructor": {"effort": 4}, "site": {"effort": 2}}}');
  const rv = K.applyReviewAnswer(A, odd, '2026-12-08').review;
  ok(Object.keys(rv.units).join() === 'site' && Object.getPrototypeOf(rv.units) === Object.prototype, 'a unit of the answer that the source does not have is dropped, whatever its name');
  const B = K.analyze(K.SAMPLES.banana.files); const snap = K.snapshotOf(B);
  const map = { form: 1, units: {}, clauses: {}, files: {} };
  Object.keys(snap.units).forEach(id => {
    map.units[id] = { source: snap.units[id].hash, contract: snap.units[id].contract };
    Object.keys(snap.units[id].clauses).forEach(k => { map.clauses[id + '/' + k] = { source: snap.units[id].clauses[k].hash }; });
  });
  const wrote = JSON.stringify(map).replace('"units":{', '"units":{"__proto__":{"source":"x","contract":"c"},"constructor":{"source":"x","contract":"c"},').replace('"clauses":{', '"clauses":{"__proto__/about":{"source":"x"},').replace('"files":{}', '"files":{"constructor":{"code":"abcd1234"},"__proto__":{"unit":"webpart:Banana","code":"bbbbbbbb"}}');
  const built = K.builtOfMapping(JSON.parse(wrote), null);
  ok(Object.keys(built.units).includes('__proto__') && Object.keys(built.units).includes('constructor') && Object.keys(built.code.files).sort().join() === '__proto__,constructor', 'a mapping that holds a unit or a file called __proto__ or constructor keeps them as names of its own: ' + Object.keys(built.units).length + ' units');
  const plan = K.computePlan(B, built);
  ok(plan.items.map(i => i.id + ' ' + i.change).sort().join() === '__proto__ removed,constructor removed' && plan.untouched === Object.keys(snap.units).length, 'a unit of the mapping that the source does not have is a removed unit, whatever its name: ' + plan.items.map(i => i.id + ' ' + i.change).join(', '));
  ok(K.computePlan(B, K.builtOfMapping(map, null)).items.length === 0, 'and the same mapping without them is a plan of nothing');
}

console.log('\n=== 0.1: what stays out of the repository');
{
  const ig = (old, settings, out) => K.ignoreText ? K.ignoreText(old, settings, out) : '';
  const all = ig(null, {}, 'app');
  ok(/^# >>> kavana/.test(all) && all.includes('\n/.kavana/*\n!/.kavana/review.json\n!/.kavana/notes.json\n') && /\nnode_modules\/\ndist\/\n/.test(all) && /\n# <<< kavana\n$/.test(all) && !all.includes('\n/app/\n'),
    'by default the working files of one machine stay out, and the review and the notes go in with the Kavana files');
  ok(all !== '' && ig(all, {}, 'app') === all && ig(all, { repository: 'everything' }, 'app') === all, 'writing it again changes nothing');
  const mine = '# my own lines\n*.log\n';
  const both = ig(mine, {}, 'app');
  ok(both.indexOf(mine) === 0 && both.slice(mine.length) === '\n' + all, 'in a file that is already there the lines of the user stay, and the block of the tool comes after them');
  const only = ig(both + 'thumbs.db\n', { repository: 'kavana' }, 'out');
  ok(only.indexOf(mine) === 0 && /\n\/out\/\n# <<< kavana\nthumbs\.db\n$/.test(only) && (only.match(/# >>> kavana/g) || []).length === 1, 'with "repository": "kavana" the code that was built stays out too, and only the block of the tool is written anew');
  ok(only !== '' && ig(only, {}, 'out') === both + 'thumbs.db\n', 'and back');
  const crlf = ig('a\r\nb\r\n', {}, 'app');
  ok(crlf.indexOf('b\r\n\r\n# >>> kavana') > 0 && !/[^\r]\n/.test(crlf), 'the line ends of the file are kept');
  // ט39: the closing mark is missing
  const open = all.split('\n')[0], body = all.split('\n').slice(1, -2).join('\n') + '\n';   // the lines between the two marks
  const torn = mine + '\n' + open + '\n' + body + 'thumbs.db\n*.tmp\n';
  const mended = ig(torn, {}, 'app');
  ok(mended === mine + '\n' + all + 'thumbs.db\n*.tmp\n', 'when the closing mark is missing, the tool writes its own lines anew with the mark after them, and every other line stays below the block: ' + JSON.stringify(mended.slice(mine.length, mine.length + 40)) + ' … ' + JSON.stringify(mended.slice(-40)));
  ok(ig(mended, {}, 'app') === mended && (mended.match(/# >>> kavana/g) || []).length === 1 && (mended.match(/# <<< kavana/g) || []).length === 1, 'and a second run changes nothing');
  const tornK = mine + '\n' + ig(null, { repository: 'kavana' }, 'out').split('\n').slice(0, -2).join('\n') + '\nthumbs.db\n';
  ok(ig(tornK, {}, 'out') === mine + '\n' + all + 'thumbs.db\n', 'the line that keeps the code out, and the comment above it, are lines of the tool too: ' + JSON.stringify(ig(tornK, {}, 'out').slice(-60)));
  const between = mine + '\n' + open + '\n' + body.split('\n').slice(0, 2).join('\n') + '\nmy-secret.txt\n' + body.split('\n').slice(2).join('\n') + 'thumbs.db\n';
  const got = ig(between, {}, 'app');
  ok(got.indexOf(mine + '\n' + all + 'my-secret.txt\n') === 0 && /thumbs\.db\n$/.test(got) && between.split('\n').filter(Boolean).every(l => got.includes(l)), 'a line of the user that stands among the lines of the tool ends the block: it stays, and so does everything after it');
  const twice = mine + '\n' + open + '\n' + body + 'thumbs.db\n\n' + all;   // what an older version of the tool left after its first run
  const once = ig(twice, {}, 'app');
  ok(once.indexOf(mine + '\n' + all + 'thumbs.db\n') === 0 && (once.match(/# >>> kavana/g) || []).length === 1 && (once.match(/# <<< kavana/g) || []).length === 1 && ig(once, {}, 'app') === once, 'a file that an older version left with two blocks gets one block, and the line of the user between them stays: ' + JSON.stringify(once.slice(mine.length + 1 + all.length)));
  const tornCrlf = (mine + '\n' + open + '\n' + body + 'thumbs.db\n').replace(/\n/g, '\r\n');
  ok(ig(tornCrlf, {}, 'app') === (mine + '\n' + all + 'thumbs.db\n').replace(/\n/g, '\r\n'), 'and the line ends of the file are kept there too');
  ok(ig(open + '\n', {}, 'app') === all && ig(mine + open, {}, 'app') === mine + all, 'an opening mark with nothing after it, with or without a line end, becomes the whole block');
}

console.log('\n=== studio: the form, the service, the table');
{
  const S = K.SAMPLES.studio.files;
  const A = K.analyze(S);
  const map = K.buildMap(A);
  const has = (from, to, kind) => map.edges.some(e => e.from === from && e.to === to && e.kind === kind);
  ok(has('page:Contact', 'function:emailTheOwner', 'calls') && has('page:Contact', 'function:saveTheLead', 'calls'), 'map: the form calls both callbacks');
  ok(has('function:emailTheOwner', 'service:Email', 'calls') && has('function:saveTheLead', 'table:Leads', 'writes') && has('page:Admin', 'table:Leads', 'reads'), 'map: functions reach the service and the table; Admin reads the table');
  const B = K.analyze(K.SAMPLES.banana.files);
  ok(K.buildMap(B).edges.some(e => e.from === 'webpart:Arrows' && e.to === 'webpart:Banana' && e.kind === 'signals' && e.label === 'I_ArrowControl'), 'map: Arrows signals Banana through I_ArrowControl');
  const ep = K.entryPoints(A);
  console.log(K.entryPointsText(A).split('\n').map(l => '    | ' + l).join('\n'));
  ok(ep.filter(e => e.kind === 'page').length === 5 && ep.filter(e => e.kind === 'form').length === 1 && ep.some(e => e.kind === 'service') && ep.some(e => e.kind === 'table'), 'entry points: 5 pages, 1 form, the service, the table');
  ok(ep.find(e => e.kind === 'form').accepts === 'name: text, email: email, message: text?', 'the form accepts exactly the fields of Lead');
  // decision 24: a thing that has a name in the language gets no second name in this list
  const WORDS = ['page', 'form', 'function', 'service', 'table'];
  ok(ep.every(e => WORDS.indexOf(e.kind) >= 0) && !/\[(call|outbound|stored)\]/.test(K.entryPointsText(A)) && /\[service\] Service Email {2}\(service:Email\)\n {4}talks to Resend: send\n/.test(K.entryPointsText(A)) && /\[table\] Table Leads {2}\(table:Leads\)\n {4}written by: function:saveTheLead · read by: page:Admin\n/.test(K.entryPointsText(A)),
    'entry points: each line is named by a word of the language, and the sentence under it says what it does: ' + Array.from(new Set(ep.map(e => e.kind))).join(', '));
  // decision 17: the list says who enters each page
  const adminE = ep.find(e => e.where === 'page:Admin'), homeE = ep.find(e => e.where === 'page:Home');
  ok(!!adminE && adminE.detail === 'Admin: only signed-in visitors with the role Owner' && adminE.role === 'Owner' && homeE.detail === 'Home: open to everyone' && !homeE.role, 'entry points: a page says who may enter it: ' + (adminE && adminE.detail));
  const noRole = K.analyze({ 'site.kav': S['site.kav'].replace('@auth(Owner)', '@auth') });
  const adminN = K.entryPoints(noRole).find(e => e.where === 'page:Admin');
  ok(!!adminN && adminN.detail === 'Admin: only signed-in visitors' && !adminN.role, 'and with @auth alone it is everyone who is signed in: ' + (adminN && adminN.detail));
  // the same is said wherever the tool says that a page needs sign-in: the brief of the page, the brief of the site, the map
  const adminBrief = K.briefFor(A.units.find(u => u.id === 'page:Admin'), A, K.SAMPLES.studio.review);
  ok(/\naddress +\/admin {3}\(sign-in required, with the role Owner\)\n/.test(adminBrief), 'the brief of a page says which role may open it');
  ok(/\n\/admin +Admin +-> page:Admin {3}\(sign-in required, with the role Owner\)\n/.test(K.briefFor(A.units.find(u => u.id === 'site'), A, K.SAMPLES.studio.review)), 'and so does the list of pages in the brief of the site');
  ok(map.nodes.find(n => n.id === 'page:Admin').sub === '/admin · sign-in · role Owner' && K.buildMap(noRole).nodes.find(n => n.id === 'page:Admin').sub === '/admin · sign-in', 'map: the box of a page says the role');
  console.log(K.briefFor(A.units.find(u => u.id === 'function:emailTheOwner'), A, K.SAMPLES.studio.review).split('\n').map(l => '    | ' + l).join('\n'));
  console.log(K.briefFor(A.units.find(u => u.id === 'service:Email'), A, K.SAMPLES.studio.review).split('\n').map(l => '    | ' + l).join('\n'));
  console.log(K.briefFor(B.units.find(u => u.id === 'webpart:Banana'), B, K.SAMPLES.banana.review).split('\n').map(l => '    | ' + l).join('\n'));
  // A webpart that is handed something through an interface is told what it may send: every signal of the interface,
  // with what the signal carries. Without that list a builder has to guess the values of a signal.
  {
    const arrowsBrief = K.briefFor(B.units.find(u => u.id === 'webpart:Arrows'), B, K.SAMPLES.banana.review);
    ok(/\n## Takes[^\n]*\ncontrols: I_ArrowControl[^\n]*\n {2}pressUp\(duration: ms\) {4}Up was pressed and released\. duration is how long it was held\.\n {2}pressDown\(duration: ms\)\n {2}pressLeft\(duration: ms\)\n {2}pressRight\(duration: ms\)\n/.test(arrowsBrief),
      'the brief of a webpart that takes an interface lists the signals of that interface, with what each carries');
    const L = K.analyzeFolder(K.SAMPLES.lamp.files);
    const remoteBrief = K.briefFor(L.units.find(u => u.id === 'webpart:Remote'), L, K.SAMPLES.lamp.review);
    ok(/\n## Takes[^\n]*\ncontrols: Lights\.I_Switch[^\n]*\n {2}turnOn\(\)\n {2}turnOff\(\)\n {2}dim\(level: number\) {4}level is from 0 to 100\.\n/.test(remoteBrief),
      'and so for an interface of a library: Lights.I_Switch');
    const takesText = K.briefFor(L.units.find(u => u.id === 'webpart:Lights.Caption'), L, K.SAMPLES.lamp.review);
    ok(/\n## Takes[^\n]*\nlabel: text\n\n/.test(takesText), 'a value that is no interface gets no such list');
    // A real builder of the lowest effort read "<- this is the webpart" beside "webpart:Design.Badge", under the heading
    // "Builds", as the name of the unit it was to build. So the heading says whose parts these are, and the mark names the unit.
    ok(/\n## Composition +\(what Lights\.Caption is made of, in this order\)\n1\. Design\.Badge\(label: label\) +webpart:Design\.Badge +<- this is all that Lights\.Caption shows\n/.test(takesText),
      'the brief of a webpart says whose parts its list holds, and its mark names the unit: a webpart that is one webpart of another library');
    // In the same build a builder of the lowest effort read "label: text" under "Takes" as no name at all, and called the value
    // "text". The tool sent the unit back. So the heading says what the two halves of a line are.
    const badgeBrief = K.briefFor(L.units.find(u => u.id === 'webpart:Design.Badge'), L, K.SAMPLES.lamp.review);
    ok(/\n## Takes +\(name: kind of value\. The code takes each value under exactly this name\)\nlabel: text\n\n/.test(badgeBrief),
      'the heading of the values that a webpart takes says that the first word of a line is the name, and that the code keeps it');
    const bananaParts = K.briefFor(B.units.find(u => u.id === 'webpart:Banana'), B, K.SAMPLES.banana.review);
    ok(/\n## Composition +\(what Banana is made of, in this order\)\n1\. [^\n]+\n2\. return banana +<- this is all that Banana shows\n/.test(bananaParts) && !/this is the webpart|\n## Builds/.test(bananaParts + takesText),
      'and so for a webpart that returns a part it built from words');
  }
  ok(K.effortOf(B.units.find(u => u.id === 'webpart:Banana'), K.SAMPLES.banana.review).level === 3, 'effort comes from the review');
  ok(K.effortOf(B.units.find(u => u.id === 'webpart:Banana'), null).by === 'guess', 'without a review the effort is a first guess');
}

console.log('\n=== error cases');
{
  const SITE = 'website S { page H at "/" { WebpartsCommon.Hero(title: "x") } }\n';
  const cases = [
    ['unknown webpart', 'website S { page Home at "/" { Heroo(title: "x") } }', 'K100'],
    ['missing required', 'website S { page Home at "/" { WebpartsCommon.Hero() } }', 'K102'],
    ['unknown value name', 'website S { page Home at "/" { WebpartsCommon.Hero(title: "x", sub: "y") } }', 'K101'],
    ['type mismatch', 'website S { page Home at "/" { WebpartsCommon.Hero(title: 5) } }', 'K103'],
    ['enum', 'website S { page Home at "/" { WebpartsCommon.Hero(title: "x", align: middle) } }', 'K103'],
    ['role conflict', '@vue @react website S { page Home at "/" { } }', 'K031'],
    ['dup route', 'website S { page A at "/" { } page B at "/" { } }', 'K050'],
    ['body outside layout', 'website S { page A at "/" { body } }', 'K052'],
    ['more than one line and no return', SITE + 'webpart W() { var x = webpart({ human: "a", intent: "b" }) when { human: "c d", intent: "Clicked." } => notify("hi") }', 'K060'],
    ['empty webpart', SITE + 'webpart W() { }', 'K060'],
    ['more than one line, and what is built has no name', SITE + 'interface I_I { go() } webpart W() implements I_I { webpart({ human: "a", intent: "b" }) on go() => { human: "x", intent: "It goes." } }', 'K061'],
    ['two webparts built, nothing holds them', SITE + 'webpart W() { WebpartsCommon.Hero(title: "a") WebpartsCommon.Hero(title: "b") }', 'K061'],
    ['new before a library webpart', 'website S { page H at "/" { new WebpartsCommon.Hero(title: "x") } }', 'K001'],
    ['customWebPart spelled with a capital', 'website S { page H at "/" { CustomWebPart("a strip of logos") } }', 'K001'],
    ['return in a page', 'website S { page H at "/" { return WebpartsCommon.Hero(title: "x") } }', 'K063'],
    ['return unknown name', SITE + 'webpart W() { return nothing }', 'K110'],
    ['pending description', 'website S { page H at "/" { webpart("a strip of logos") } }', 'K311'],
    ['unclear description', 'website S { page H at "/" { webpart({ human: "make it pop", unclear: "no idea what this is" }) } }', 'K310'],
    ['description without the human line', 'website S { page H at "/" { webpart({ intent: "A strip of logos." }) } }', 'K320'],
    ['intent and unclear together', 'website S { page H at "/" { webpart({ human: "x y", intent: "A.", unclear: "B." }) } }', 'K321'],
    ['hebrew description', 'website S { page H at "/" { webpart({ human: "רצועת לוגואים", intent: "A strip of logos." }) } }', 'K330'],
    ['unknown line in a description', 'website S { page H at "/" { webpart({ human: "x", meaning: "y" }) } }', 'K001'],
    ['old custom()', 'website S { page H at "/" { custom("a strip") } }', 'K001'],
    ['old part keyword', SITE + 'part W { }', 'K001'],
    ['wiring wrong type', 'interface I_I { go() } webpart A() implements I_I { var a = webpart({ human: "a", intent: "A thing." }) on go() => { human: "x", intent: "It goes." } return a } webpart B() { return webpart({ human: "b", intent: "B thing." }) } webpart C(t: I_I) { var c = webpart({ human: "c", intent: "C thing." }) when { human: "x", intent: "Clicked." } => t.go() return c } website S { page H at "/" { var b = B() C(t: b) A() } }', 'K103'],
    ['unhandled signal', 'interface I_I { go() stop() } webpart A() implements I_I { var a = webpart({ human: "a", intent: "A thing." }) on go() => { human: "x", intent: "It goes." } return a } website S { page H at "/" { A() } }', 'K201'],
    ['unknown signal', 'interface I_I { go() } webpart C(t: I_I) { var c = webpart({ human: "c", intent: "C." }) when { human: "x", intent: "Clicked." } => t.gone() return c } website S { page H at "/" { } }', 'K211'],
    ['when passes an unknown name', 'interface I_I { go(speed: number) } webpart C(t: I_I) { var c = webpart({ human: "c", intent: "C." }) when { human: "x", intent: "Clicked. speed is how fast." } => t.go(fast) return c } website S { page H at "/" { } }', 'K110'],
    ['placeholder', SITE + 'webpart C(size: number) { return webpart({ human: "x", intent: "About {sise} pixels tall." }) }', 'K300'],
    ['children', 'website S { page H at "/" { WebpartsCommon.Hero(title: "x") { WebpartsCommon.Spacer() } } }', 'K106'],
    ['function without a server', SITE + 'function go() { "do a thing" }', 'K400'],
    ['service used from the browser', '@python website S { page H at "/" { } }\nservice Mail { function send(to: email) { human: "send", intent: "Send." } }\nwebpart W() { var w = webpart({ human: "w", intent: "W." }) when { human: "x", intent: "Clicked." } => Mail.send(to: "a@b.c") return w }', 'K213'],
    ['unknown service function', '@python website S { page H at "/" { } }\nservice Mail { function send(to: email) { human: "send", intent: "Send." } }\nfunction f() { Mail.sendd(to: "a@b.c") }', 'K211'],
    ['secret with a value', '@python website S { page H at "/" { } }\nservice Mail { setting key: secret = "abc123" function send() { human: "s", intent: "Send." } }', 'K340'],
    ['table add misses a column', '@python website S { page H at "/" { } }\ndata L { name: text }\n@sqlite database D { table Rows { name: text when: date } }\nfunction f(l: L) { Rows.add(l) }', 'K102'],
    ['table add unknown column', '@python website S { page H at "/" { } }\n@sqlite database D { table Rows { name: text } }\nfunction f() { Rows.add(name: "x", age: 3) }', 'K101'],
    ['database without an engine', '@python website S { page H at "/" { } }\ndatabase D { table Rows { name: text } }', 'K401'],
    ['callback takes another shape', '@python website S { page H at "/" { WebpartsCommon.Form(collects: A, callbacks: [f]) } }\ndata A { x: text }\ndata B { y: text }\nfunction f(b: B) { "do" }', 'K103'],
    ['DataTable unknown column', '@python website S { page H at "/" { WebpartsCommon.DataTable(rows: Rows, columns: [name, age]) } }\n@sqlite database D { table Rows { name: text } }', 'K103'],
    ['effort out of range', SITE + '@effort(9) webpart W() { return webpart({ human: "w", intent: "W." }) }', 'K103'],
    ['object field', 'var a: WebpartsCommon.Feature[] = [ { titel: "x", text: "y" } ] website S { page H at "/" { WebpartsCommon.Features(items: a) } }', 'K121'],
    ['unterminated string', 'website S { page H at "/" { WebpartsCommon.Hero(title: "x) } }', 'K001'],
    ['unclosed block', 'website S { page H at "/" { WebpartsCommon.Hero(title: "x")  \nwebpart P() { return webpart("a b c") }', 'K001'],
    ['hebrew outside quotes', 'website S { page H at "/" { שלום } }', 'K001']
  ];
  for (const [name, src, code] of cases) {
    let A;
    try { A = K.analyze({ 'a.kav': src }); } catch (e) { ok(false, name + ' threw: ' + e.stack.split('\n').slice(0, 3).join(' | ')); continue; }
    const hit = A.files['a.kav'].diags.find(d => d.code === code);
    ok(!!hit, name + ' -> ' + code + (hit ? ': ' + hit.msg : ' NOT FOUND; got ' + A.files['a.kav'].diags.map(d => d.code + ' ' + d.msg).join(' | ')));
  }
}

// one fix of the tool, applied to a text
function applyFix(text, fix) {
  const edits = fix.type === 'edits' ? fix.edits : fix.type === 'insert' ? [{ s: fix.at, e: fix.at, text: fix.text }] : [{ s: fix.s, e: fix.e, text: fix.text }];
  let t = text; edits.slice().sort((a, b) => b.s - a.s).forEach(e => { t = t.slice(0, e.s) + e.text + t.slice(e.e); });
  return t;
}

console.log('\n=== 0.1: webpart("..."), WebpartsCommon., role and @auth(Role), the agent lines');
{
  const one = (src) => K.analyze({ 'a.kav': src });
  const diags = (A, sev) => A.files['a.kav'].diags.filter(d => !sev || d.sev === sev);
  const said = (A) => diags(A).map(d => d.code + ' ' + d.msg).join(' | ');
  const clean = (name, src) => { const A = one(src); const e = diags(A, 'error'); ok(e.length === 0, name + (e.length ? ' -> ' + said(A) : '')); return A; };
  const hit = (name, src, code) => { const A = one(src); const d = diags(A).find(x => x.code === code); ok(!!d, name + ' -> ' + code + (d ? ': ' + d.msg : ' NOT FOUND; got ' + said(A))); return d; };
  const fixed = (name, src, code, want) => {
    const d = hit(name, src, code);
    if (!d || !d.fix) { ok(false, name + ': the tool offers a fix'); return; }
    const t = applyFix(src, d.fix);
    ok(t.includes(want) && diags(one(t), 'error').length === 0, name + ': the fix "' + d.fix.title + '" gives  ' + want + (t.includes(want) ? '' : '   GOT ' + t) + (diags(one(t), 'error').length ? '   STILL ' + said(one(t)) : ''));
  };
  const D3 = '{ human: "a small logo", intent: "A small logo." }';
  const PAGE = (inside) => 'website S { page H at "/" { ' + inside + ' } }\n';

  // webpart("...") takes the place of customWebPart("...")
  let A = one(PAGE('webpart("a strip of logos")'));
  ok(diags(A, 'error').length === 0 && diags(A).some(d => d.code === 'K311'), 'webpart("...") builds a webpart from words, and its description waits for review' + (diags(A, 'error').length ? ' -> ' + said(A) : ''));
  clean('new webpart({...}) means the same', PAGE('new webpart(' + D3 + ')'));
  clean('a webpart from words gets a name:  var w = webpart({...})', PAGE('W()') + 'webpart W() { var w = webpart(' + D3 + ') when { human: "c d", intent: "Clicked." } => notify("hi") return w }');
  clean('return webpart({...})', PAGE('W()') + 'webpart W() { return webpart(' + D3 + ') }');
  A = clean('the word webpart still declares a webpart on the next line', PAGE('W() X()') + 'webpart W { webpart(' + D3 + ') }\nwebpart X() { webpart(' + D3 + ') }');
  ok(A.decls.has('W') && A.decls.has('X'), 'both declarations are read: ' + Array.from(A.decls.keys()).join(', '));
  fixed('customWebPart is the name of draft 2', PAGE('customWebPart(' + D3 + ')'), 'K001', 'webpart({ human: "a small logo"');
  fixed('new customWebPart too', PAGE('W()') + 'webpart W() { var w = new customWebPart(' + D3 + ') return w }', 'K001', 'var w = new webpart({');

  // a ready-made webpart is written with the name of its library
  clean('WebpartsCommon.Hero(...)', PAGE('WebpartsCommon.Hero(title: "x")'));
  clean('ready-made webparts inside one another', PAGE('WebpartsCommon.Section(title: "t") { WebpartsCommon.Spacer() }'));
  clean('a name for a ready-made webpart', PAGE('var top = WebpartsCommon.Hero(title: "x")'));
  fixed('a ready-made webpart without its library', PAGE('Hero(title: "x")'), 'K107', 'WebpartsCommon.Hero(title: "x")');
  const d108 = hit('a webpart that WebpartsCommon does not have', PAGE('WebpartsCommon.Heroo(title: "x")'), 'K108');
  ok(d108 && /Hero\b/.test(d108.msg), 'and the tool names the nearest one');
  clean('a ready-made data shape: WebpartsCommon.Feature[]', 'var a: WebpartsCommon.Feature[] = [ { title: "x", text: "y" } ]\n' + PAGE('WebpartsCommon.Features(items: a)'));
  fixed('a ready-made data shape without its library', 'var a: Feature[] = [ { title: "x", text: "y" } ]\n' + PAGE('WebpartsCommon.Features(items: a)'), 'K123', 'var a: WebpartsCommon.Feature[] =');
  hit('a wrong field of a ready-made data shape', 'var a: WebpartsCommon.Feature[] = [ { titel: "x", text: "y" } ]\n' + PAGE('WebpartsCommon.Features(items: a)'), 'K121');
  hit('a data shape that WebpartsCommon does not have', 'var a: WebpartsCommon.Featur[] = [ ]\n' + PAGE('WebpartsCommon.Features(items: a)'), 'K108');
  A = clean("a project's own webpart may carry a ready-made name", PAGE('Hero()') + 'webpart Hero() { webpart(' + D3 + ') }');
  ok(A.units.some(u => u.id === 'webpart:Hero') && !A.units.find(u => u.id === 'site').clauses.some(c => /Hero/.test(c.key)), 'and then the bare name is the one of the project');
  clean("a project's own data shape may carry a ready-made name", 'data Card { name: text }\nvar a: Card[] = [ { name: "x" } ]\n' + PAGE('W(items: a)') + 'webpart W(items: Card[]) { webpart(' + D3 + ') }');
  hit('nothing of a project is named WebpartsCommon', PAGE('WebpartsCommon()') + 'webpart WebpartsCommon() { webpart(' + D3 + ') }', 'K021');
  const FORM = (shape) => '@python website S { page H at "/" { WebpartsCommon.Form(collects: ' + shape + ', callbacks: [f]) } }\nfunction f(p: WebpartsCommon.Person) { "do it" }\n';
  clean('a form collects a ready-made data shape', FORM('WebpartsCommon.Person'));
  fixed('a ready-made data shape as a value, without its library', FORM('Person'), 'K123', 'collects: WebpartsCommon.Person,');
  hit('a form whose callback takes another ready-made shape', FORM('WebpartsCommon.Card'), 'K103');
  hit('a library that nobody took in', PAGE('TeamOne.Cards()'), 'K108');

  // who may enter a page: a role with a name
  const SITE = (dec, before) => (before || '') + 'website S { page H at "/" { WebpartsCommon.Hero(title: "x") } ' + dec + ' page Admin at "/admin" { WebpartsCommon.Heading(text: "Leads") } }\n';
  A = clean('role Owner "..." and @auth(Owner)', SITE('@auth(Owner)', 'role Owner "The owner of the studio."\n'));
  const ru = A.units.find(u => u.id === 'role:Owner');
  ok(ru && ru.clauses.length === 1 && ru.clauses[0].key === 'about', 'a role is a unit with one clause: ' + (ru ? ru.clauses.map(c => c.key).join(',') : 'no unit'));
  ok(A.units.find(u => u.id === 'page:Admin').deps.includes('role:Owner'), 'the page depends on its role');
  clean('a role without a sentence', SITE('@auth(Owner)', 'role Owner\n'));
  clean('@auth alone still means: signed in', SITE('@auth'));
  hit('@auth with a role that is not declared', SITE('@auth(Owners)', 'role Owner\n'), 'K033');
  hit('@auth with text in quotes', SITE('@auth("Owner")', 'role Owner\n'), 'K033');
  const d104 = hit('@auth with two roles', SITE('@auth(Owner, Editor)', 'role Owner\nrole Editor\n'), 'K104');
  ok(d104 && /one role/.test(d104.msg), 'and the tool says that a page takes one role: ' + (d104 ? d104.msg : ''));
  hit('two roles with one name', SITE('@auth(Owner)', 'role Owner\nrole Owner\n'), 'K020');
  hit('a role that no page uses', SITE('@auth', 'role Owner\n'), 'K500');

  // the agent line: one to three lines, each at most 120 characters
  const LOGO = (agents) => PAGE('webpart({ human: "a small logo", intent: "A small logo."' + agents.map(a => ', agent: "' + a + '"').join('') + ' })');
  A = clean('three agent lines', LOGO(['Grey.', 'One line.', 'An endless loop.']));
  const w0 = (X) => X.words[0] || { agents: [], state: 'none' };
  ok(diags(A).length === 0 && (w0(A).agents || []).join(' / ') === 'Grey. / One line. / An endless loop.' && w0(A).state === 'ok', 'each one is kept as its own decision: ' + JSON.stringify(w0(A).agents));
  A = one(LOGO(['Grey.', 'One line.', 'An endless loop.', 'It stops under the mouse.']));
  ok(diags(A, 'error').length === 0 && diags(A).some(d => d.code === 'K322') && w0(A).state === 'long', 'a fourth agent line sends the description back to review, it is not an error: ' + said(A));
  const X120 = 'x'.repeat(119) + '.';
  A = one(LOGO([X120]));
  ok(diags(A).length === 0, 'an agent line of 120 characters is fine');
  A = one(LOGO([X120 + '.']));
  ok(diags(A, 'error').length === 0 && diags(A).some(d => d.code === 'K323') && w0(A).state === 'long', 'an agent line of 121 characters goes back to review: ' + said(A));
}

console.log('\n=== 0.1: the name of a clause is made of the words of the language');
{
  const BAN = K.SAMPLES.banana.files;
  const keys = (X, id) => { const u = X.units.find(x => x.id === id); return u ? u.clauses.map(c => c.key) : []; };
  const A = K.analyze(BAN);
  ok(keys(A, 'webpart:Banana').includes('webpart:1') && !A.units.some(u => u.clauses.some(c => /^custom:/.test(c.key))), 'webpart("...") is the clause webpart:1 -> ' + keys(A, 'webpart:Banana').join(', '));
  ok(keys(A, 'site').includes('WebpartsCommon.Hero') && keys(A, 'site').includes('WebpartsCommon.Navbar') && !keys(A, 'site').some(k => /^library:/.test(k)), 'a ready-made webpart is a clause of the site, named as it is written -> ' + keys(A, 'site').join(', '));
  ok(['when:controls.pressUp', 'when:controls.pressDown', 'when:controls.pressLeft', 'when:controls.pressRight'].every(k => keys(A, 'webpart:Arrows').includes(k)), 'a when line is named by what it calls -> ' + keys(A, 'webpart:Arrows').join(', '));

  // the name of a when line does not come from its words: an edit of the words is an edit of the same clause
  const t = BAN['banana.kav']; const at = t.indexOf('when {'); const h = t.indexOf('human:', at); const q1 = t.indexOf('"', h), q2 = t.indexOf('"', q1 + 1);
  const edited = Object.assign({}, BAN, { 'banana.kav': t.slice(0, q1 + 1) + 'the up arrow, on the screen or on the keyboard, is held down' + t.slice(q2) });
  const B = K.analyze(edited);
  ok(q1 > 0 && keys(B, 'webpart:Arrows').join(' ') === keys(A, 'webpart:Arrows').join(' ') && count(B, 'error') === 0, 'editing the words of a when line keeps its name');

  const SRC = (lines) => ({ 'a.kav': 'website S { page H at "/" { var t = T() W(c: t) } }\ninterface I_C "A contract." { go() stop() }\n' +
    'webpart T() implements I_C {\n    var x = webpart({ human: "a b c", intent: "A b c." })\n    on go() => { human: "x y", intent: "X y." }\n    on stop() => { human: "x z", intent: "X z." }\n    return x\n}\n' +
    'webpart W(c: I_C) {\n    var x = webpart({ human: "a b c", intent: "A b c." })\n' + lines.map(l => '    ' + l + '\n').join('') + '    return x\n}\n' });
  const W1 = 'when { human: "the first thing", intent: "The first thing." } => c.go()';
  const W2 = 'when { human: "the second thing", intent: "The second thing." } => c.go()';
  const W3 = 'when { human: "the third thing", intent: "The third thing." } => {\n        c.stop()\n        notify("done")\n    }';
  const W4 = 'when { human: "the fourth thing", intent: "The fourth thing." } => { human: "it turns red", intent: "It turns red." }';
  const W5 = 'when { human: "the fifth thing", intent: "The fifth thing." } => c.stop()';
  const C1 = K.analyze(SRC([W1, W2, W3, W4]));
  if (count(C1, 'error')) showDiags(C1, ['error']);
  const whens = (X) => keys(X, 'webpart:W').filter(k => /^when:/.test(k)).join(' ');
  ok(count(C1, 'error') === 0 && whens(C1) === 'when:c.go when:c.go#2 when:c.stop+notify when:words', 'two lines that call the same thing, several calls, and only words -> ' + whens(C1));
  const C2 = K.analyze(SRC([W5, W1, W3, W4]));
  ok(whens(C2) === 'when:c.stop when:c.go when:c.stop+notify when:words', 'a new when line with another name moves no other clause -> ' + whens(C2));
  const fp = (X, key) => { const u = X.units.find(x => x.id === 'webpart:W'); const c = u && u.clauses.find(x => x.key === key); return c ? c.hash : null; };
  ok(!!fp(C1, 'when:c.go') && fp(C1, 'when:c.go') === fp(C2, 'when:c.go') && fp(C1, 'when:words') === fp(C2, 'when:words'), 'and their fingerprints stay as they were');

  // the brief and the composition use the same names
  const site = K.briefFor(A.units.find(u => u.id === 'site'), A);
  ok(site.includes('[WebpartsCommon.Hero]') && !/\[library:/.test(site), 'the brief of the site tags a ready-made webpart by its name');
  const stuSite = K.briefFor(K.analyze(K.SAMPLES.studio.files).units.find(u => u.id === 'site'), K.analyze(K.SAMPLES.studio.files));
  ok(stuSite.includes('Each WebpartsCommon.Feature has: icon: text?, title: text, text: text.'), 'the brief of a ready-made webpart says what its data shape holds');
  const home = K.briefFor(K.analyze(K.SAMPLES.studio.files).units.find(u => u.id === 'page:Home'), K.analyze(K.SAMPLES.studio.files));
  const logos = K.briefFor(K.analyze(K.SAMPLES.studio.files).units.find(u => u.id === 'webpart:ClientLogos'), K.analyze(K.SAMPLES.studio.files));
  ok(/built from words, see \[webpart:1\]/.test(logos) && !/custom:\d/.test(logos + home), 'the brief of a unit points at [webpart:1]');
  const ban = A.units.find(u => u.id === 'webpart:Banana');
  ok(ban.clauses.find(c => c.key === 'composition').text.includes('webpart#1') , 'the composition holds a place for the description, not its words');
}

console.log('\n=== 0.1: the dictionary of the ready-made webparts');
{
  const names = Object.keys(K.PARTS);
  const thin = names.filter(n => !Array.isArray(K.PARTS[n].words) || !K.PARTS[n].words.length || K.PARTS[n].words.some(s => typeof s !== 'string' || s.length < 30 || !/[.]$/.test(s)));
  ok(names.length === 23 && !thin.length, 'each of the 23 ready-made webparts has a description in full sentences' + (thin.length ? ' (not: ' + thin.join(', ') + ')' : ''));
  ok(Array.isArray(K.PARTS_SHARED) && K.PARTS_SHARED.length >= 6 && K.PARTS_SHARED.some(s => /fills the width it is given/.test(s) && /Navbar and Footer are the exception/.test(s)), 'the dictionary also holds what all of them share: the rules of one look');
  // nothing in the dictionary belongs to one technology
  const all = [];
  names.forEach(n => { all.push([n, K.PARTS[n].doc]); (K.PARTS[n].words || []).forEach(s => all.push([n, s])); K.PARTS[n].params.forEach(p => all.push([n + '.' + p.name, p.doc])); });
  (K.PARTS_SHARED || []).forEach(s => all.push(['shared', s]));
  Object.keys(K.DATA_LIB).forEach(n => K.DATA_LIB[n].forEach(f => all.push([n + '.' + f.name, f.doc])));
  const TECH = /\b(vue|react|svelte|angular|html|css|tailwind|bootstrap|javascript|typescript|python|node|npm|div|span|flexbox|flex|props?|slots?|dom|components?|class(es|name)?|tags?|attributes?|hooks?|refs?|api|json|sql|http|url encoded)\b/i;
  const tech = all.filter(x => TECH.test(x[1]));
  ok(!tech.length, 'no text of the dictionary names a technology' + (tech.length ? ': ' + tech.map(x => x[0] + ' "' + TECH.exec(x[1])[0] + '"').join(', ') : ''));
  // a value that a description speaks of is a value the webpart takes
  const loose = [];
  names.forEach(n => { const own = K.PARTS[n].params.map(p => p.name); (K.PARTS[n].words || []).forEach(s => { (s.match(/\b[a-z]+[A-Z][A-Za-z]*\b/g) || []).forEach(w => { if (own.indexOf(w) < 0) loose.push(n + ': ' + w); }); }); });
  ok(!loose.length, 'a value with a name in two words that a description speaks of is a value of that webpart' + (loose.length ? ': ' + loose.join(', ') : ''));
  // found by real builders: two of them built a button that was given both a page and a function, each in its own way
  const both = names.filter(n => { const ps = K.PARTS[n].params.map(p => p.name); return ps.indexOf('target') >= 0 && ps.indexOf('onClick') >= 0; });
  const silent = both.filter(n => !K.PARTS[n].words.some(s => /Given both, the function runs first, and the page opens when the function has ended without a failure\./.test(s)));
  ok(both.join() === 'Button,CallToAction' && !silent.length, 'a ready-made webpart that takes a page to open and a function to run says what happens when it is given both: ' + both.join(', ') + (silent.length ? ' (silent: ' + silent.join(', ') + ')' : ''));

  const A = K.analyze(K.SAMPLES.banana.files);
  const site = A.units.find(u => u.id === 'site');
  const b = K.briefFor(site, A, null);
  ok(/## Ready-made webparts[^\n]*\n/.test(b) && !/## Library webparts/.test(b), 'the brief of the site calls them ready-made webparts');
  ok(/\nWhat all of them share\n- It takes its colors, its font and the roundness of its corners from the theme of the site\./.test(b) && K.PARTS_SHARED.every(s => b.includes('- ' + s)), 'it gives the rules that all of them share, once');
  const hero = /\[WebpartsCommon\.Hero\]\n((?: {4}[^\n]*\n)+)/.exec(b);
  ok(hero && K.PARTS.Hero.words.every(s => hero[1].includes('    ' + s + '\n')) && /\n {4}title: text {2,}required {2,}The headline\.\n/.test('\n' + hero[1]) && / {4}used by: page:Home\n/.test(hero[1]), 'and for each webpart the project uses: its full description, its values, and who uses it');
  ok(!/\[WebpartsCommon\.Pricing\]/.test(b), 'a ready-made webpart that the project does not use is not in the brief');
  const c = site.clauses.find(x => x.key === 'WebpartsCommon.Hero');
  ok(K.PARTS.Hero.words.every(s => c.text.includes(s)), 'the description is part of the clause, so a change of the dictionary is a change of that clause');
  const home = K.briefFor(A.units.find(u => u.id === 'page:Home'), A, null);
  ok(/WebpartsCommon\.Hero\([^\n]*\) +ready-made webpart\n/.test(home) && !/library webpart/.test(home), 'a page that places one names it a ready-made webpart');
}

console.log('\n=== 0.1: a brief carries the three lines of a description');
{
  const A = K.analyze(K.SAMPLES.banana.files);
  const unit = (id) => A.units.find(u => u.id === id);
  const b = K.briefFor(unit('webpart:Banana'), A, K.SAMPLES.banana.review);
  ok(/\[on:pressUp\]\n {4}when pressUp arrives:\n {4}human {3}jump! longer press, higher jump\n {4}intent {2}The banana jumps\. The longer the press, the higher the jump\.\n {4}agent {3}From a small hop up to almost the top of the stage\.\n/.test(b),
    'a description is given as its three lines, in the order of the source: human, intent, agent');
  // Where the human line and the intent line contradict each other, a builder builds nothing of the unit, and its
  // report is a problem and nothing else: the build stops for the user anyway, and the unit is built after the answer.
  ok(/\nIf the human line and the intent line of a description contradict each other, build nothing of this unit: write no file\. Your report is then one PROBLEM line that names the description, and nothing else\.\n/.test(b) && !/do not build that clause/.test(b),
    'the brief says what a builder does with a description whose first two lines contradict each other');
  ok(/## How to read a description\n/.test(b) && /\nhuman {3}what the user wrote[^\n]*\nintent {2}the gist[^\n]*\nagent {3}what agents decided[^\n]*\n/.test(b), 'the brief says what each of the three lines is');
  ok(/Build by the three lines together\./.test(b) && /A detail that is written only in the human line binds you too\./.test(b), 'and that the builder builds by the three together, also by a detail that only the human line has');
  ok(/If an agent line contradicts the lines above it, build by the lines above it and report that agent line\./.test(b), 'an agent line that contradicts the lines above it yields to them');
  const ar = K.briefFor(unit('webpart:Arrows'), A, K.SAMPLES.banana.review);
  ok(/\[webpart:1\]\n {4}human {3}4 arrow buttons[^\n]*\n {4}intent {2}Four arrow buttons[^\n]*\n {4}agent {3}Up sits above down[^\n]*\n {4}agent {3}Round buttons\. A held button looks pressed\.\n/.test(ar), 'every agent line of a description is in the brief, one decision on each line');
  ok(/## Theme\nUse the site values: [^\n]*\nmood\n {4}human {3}fun and bouncy, old arcade at night\n {4}intent {2}Playful and bouncy[^\n]*\n {4}agent {3}Rounded shapes/.test(ar), 'the mood of the site reaches a webpart as its three lines too');
  const site = K.briefFor(unit('site'), A, K.SAMPLES.banana.review);
  ok(/\nmood\n {4}human {3}fun and bouncy, old arcade at night\n {4}intent {2}Playful and bouncy/.test(site) && /## How to read a description\n/.test(site), 'and so does the brief of the site');
  ok(!/## How to read a description/.test(K.briefFor(unit('interface:I_ArrowControl'), A, null)) && !/## How to read a description/.test(K.briefFor(unit('page:About'), A, null)), 'a unit that holds no description gets no such section');
  ok(/Build by the three lines of each description together\./.test(b) && !/Follow the intent lines/.test(b), 'the freedom of a webpart says the same');
  const full = K.fullPrompt(A, K.SAMPLES.banana.review);
  ok(/Every description is given as its three lines/.test(full) && !/What the human originally wrote is not shown to you/.test(full), 'the full prompt says that the three lines are given');
  // a description that still waits for review, and one that is unclear
  const D = K.analyze(K.SAMPLES.draft.files);
  const home = K.briefFor(D.units.find(u => u.id === 'page:Home'), D, null);
  ok(/ {4}human {3}[^\n]+\n {4}intent {2}\(not reviewed yet\)\n/.test(home), 'a description that waits for review shows its human line, and says that no intent was written yet: ' + (/\[webpart:1\]\n[^\n]*\n[^\n]*/.exec(home) || [''])[0].replace(/\n/g, ' | '));
}

console.log('\n=== 0.1: the decisions file of a very large webpart');
{
  const codesOf = (A, f) => A.files[f].diags.map(d => d.sev + ' ' + d.code).join(', ');
  const msgOf = (A, f, code) => (A.files[f].diags.find(d => d.code === code) || { msg: '' }).msg;
  const SEAT = 'website S {\n    page H at "/" {\n        webpart({\n            human:  "a seating plan of the hall",\n            intent: "A plan of the hall that shows every table.",\n            agent:  decisions("Seating.decisions.md")\n        })\n    }\n}\n';
  const FILE = '# Decisions of the seating plan\n\nRound tables of eight.\n- The stage is at the top of the plan.\n\nThe number of a table is shown in its middle.\n';

  const A0 = K.analyze({ 'site.kav': SEAT });
  ok(codesOf(A0, 'site.kav') === 'error K324' && /Seating\.decisions\.md/.test(msgOf(A0, 'site.kav', 'K324')) && /next to site\.kav/.test(msgOf(A0, 'site.kav', 'K324')), 'a decisions file that is not there is an error that names it: ' + msgOf(A0, 'site.kav', 'K324'));
  ok(JSON.stringify(A0.wanted) === '["Seating.decisions.md"]', 'the analysis says which files it needs next to the source: ' + JSON.stringify(A0.wanted));

  const A1 = K.analyze({ 'site.kav': SEAT }, { 'Seating.decisions.md': FILE });
  ok(codesOf(A1, 'site.kav') === '', 'with the file next to the source there is nothing to report: ' + codesOf(A1, 'site.kav'));
  const u1 = A1.units.find(u => u.id === 'page:H');
  const c1 = u1.clauses.find(c => c.key === 'webpart:1');
  ok(c1.text === 'A plan of the hall that shows every table.\n(human) a seating plan of the hall\n(agent) Round tables of eight.\n(agent) The stage is at the top of the plan.\n(agent) The number of a table is shown in its middle.',
    'every line of the file is one decision of the description; a heading and an empty line are not: ' + JSON.stringify(c1.text));
  ok(A1.words[0].state === 'ok' && A1.words[0].agents.length === 3, 'a file may hold more decisions than three agent lines would, and the description is in order');
  ok(/Round tables of eight\./.test(K.briefFor(u1, A1, null)) && /The number of a table is shown in its middle\./.test(K.briefFor(u1, A1, null)), 'the brief carries the decisions of the file');
  // A builder has to know that these lines come from a file: there a new decision is reported with DECISION, and
  // the tool refuses LINES.
  ok(/\n( +)agent +\(the 3 decisions below are kept in the file Seating\.decisions\.md, next to the source\. Report a new decision here with DECISION\. LINES is not used for this description\.\)\n\1agent +Round tables of eight\.\n/.test(K.briefFor(u1, A1, null)),
    'the brief says that these decisions are kept in a file, names it, and says how a new one is reported:\n' + K.briefFor(u1, A1, null).split('\n').filter(l => /^\s+(human|intent|agent)\b/.test(l)).map(l => '      | ' + l).join('\n'));
  ok(!/kept in the file/.test(K.briefFor(K.analyze(K.SAMPLES.banana.files).units.find(u => u.id === 'webpart:Banana'), K.analyze(K.SAMPLES.banana.files), null)), 'a description with agent lines of its own gets no such line');

  // a change in the file is a change of that clause
  const built = K.snapshotOf(A1);
  const A2 = K.analyze({ 'site.kav': SEAT }, { 'Seating.decisions.md': FILE.replace('of eight', 'of ten') });
  const p2 = K.computePlan(A2, built);
  ok(p2.items.length === 1 && p2.items[0].id === 'page:H' && p2.items[0].clauses.map(c => c.op + c.key).join(' ') === '~webpart:1', 'a change in the file is a change of that one clause: ' + JSON.stringify(p2.items.map(i => i.id + ' ' + i.clauses.map(c => c.op + c.key).join(' '))));
  const A2b = K.analyze({ 'site.kav': SEAT }, { 'Seating.decisions.md': FILE.replace('# Decisions of the seating plan', '# The seating plan: what was decided') });
  ok(K.computePlan(A2b, built).items.length === 0, 'a change of a heading in the file is not a change');

  // a line of the file that is too long: the review shortens it, as it does for an agent line
  const LONG = 'The tables are round and seat eight, except the two by the door, which are square and seat four, because the door needs room to open fully.';
  const A3 = K.analyze({ 'site.kav': SEAT }, { 'Seating.decisions.md': FILE + LONG + '\n' });
  ok(codesOf(A3, 'site.kav') === 'info K323' && /line 7 of Seating\.decisions\.md has 139 characters/i.test(msgOf(A3, 'site.kav', 'K323')) && A3.words[0].state === 'long', 'a line of the file that is longer than 120 characters waits for the review: ' + msgOf(A3, 'site.kav', 'K323'));

  // the file stands next to the Kavana file that names it
  const A4 = K.analyze({ 'site.kav': 'website S {\n    page H at "/" {\n        Hall()\n    }\n}\n', 'parts/hall.kav': 'webpart Hall() {\n    webpart({\n        human:  "a seating plan",\n        intent: "A plan of the hall.",\n        agent:  decisions("Seating.decisions.md")\n    })\n}\n' },
    { 'parts/Seating.decisions.md': 'Round tables of eight.\n' });
  ok(codesOf(A4, 'parts/hall.kav') === '' && JSON.stringify(A4.wanted) === '["parts/Seating.decisions.md"]', 'the file is looked for in the folder of the Kavana file that names it: ' + JSON.stringify(A4.wanted) + ' ' + codesOf(A4, 'parts/hall.kav'));
  for (const bad of ['../Seating.decisions.md', '/etc/Seating.decisions.md', 'C:/x/Seating.decisions.md', 'sub\\\\Seating.decisions.md', 'https://example.com/d.md']) {
    const A5 = K.analyze({ 'site.kav': SEAT.replace('Seating.decisions.md', bad) }, {});
    ok(codesOf(A5, 'site.kav') === 'error K324' && /stands next to/.test(msgOf(A5, 'site.kav', 'K324')) && A5.wanted.length === 0, 'a decisions file is named by its name alone, not ' + bad + ': ' + msgOf(A5, 'site.kav', 'K324'));
  }

  // a description keeps its decisions in agent lines or in a file, not in both
  const A6 = K.analyze({ 'site.kav': SEAT.replace('            agent:  decisions(', '            agent:  "Round tables.",\n            agent:  decisions(') }, { 'Seating.decisions.md': FILE });
  ok(codesOf(A6, 'site.kav') === 'error K325', 'a decisions file together with an agent line is an error: ' + codesOf(A6, 'site.kav') + ' ' + msgOf(A6, 'site.kav', 'K325'));

  // a decision of a builder goes into the file, and there is always room there
  const e7 = K.decisionEdit(A1, 'page:H/webpart:1', 'The door is on the left.');
  ok(!e7.error && e7.unit === 'page:H' && e7.key === 'webpart:1' && e7.edit.side === true && e7.edit.file === 'Seating.decisions.md' && e7.edit.s === FILE.length && e7.edit.e === FILE.length && e7.edit.text === 'The door is on the left.\n', 'a new decision is added as a line at the end of the file: ' + JSON.stringify(e7));
  const e8 = K.decisionEdit(K.analyze({ 'site.kav': SEAT }, { 'Seating.decisions.md': 'Round tables of eight.' }), 'page:H/webpart:1', 'The door is on the left.');
  ok(e8.edit && e8.edit.text === '\nThe door is on the left.\n', 'also when the file does not end with a line break: ' + JSON.stringify(e8.edit && e8.edit.text));
  const e9 = K.decisionEdit(A1, 'page:H/webpart:1', LONG);
  ok(/120 characters/.test(e9.error || ''), 'a decision that is too long is refused there too: ' + e9.error);
}

console.log('\n=== 0.1: a decision gets an agent line of its own, and the tool never writes a fourth line or a long one');
{
  const put = (files, ed) => { const f = Object.assign({}, files); f[ed.file] = f[ed.file].slice(0, ed.s) + ed.text + f[ed.file].slice(ed.e); return f; };
  const clean = (files) => { const A = K.analyze(files); return A.order.every(f => !A.files[f].diags.some(d => d.sev === 'error' || d.sev === 'warning')); };
  const F0 = K.SAMPLES.banana.files;
  const UP = 'webpart:Banana/on:pressUp';
  let r = K.decisionEdit(K.analyze(F0), UP, 'The jump takes 400 ms.');
  const F1 = put(F0, r.edit);
  ok(!r.error && F1['banana.kav'].includes('        agent:  "From a small hop up to almost the top of the stage.",\n        agent:  "The jump takes 400 ms."\n    }'), 'a decision gets an agent line of its own, after the lines that are there');
  ok(clean(F1), 'and the source is still in order');
  r = K.decisionEdit(K.analyze(F1), UP, 'It lands with a small bounce.');
  const F2 = put(F1, r.edit);
  ok(!r.error && K.analyze(F2).words.find(w => w.node.human.value.indexOf('jump!') === 0).agents.length === 3, 'a third decision is written');
  r = K.decisionEdit(K.analyze(F2), UP, 'The shadow shrinks while it is in the air.');
  ok(r.why === 'full' && /already has 3 agent lines/.test(r.error) && /--set/.test(r.error) && !r.edit, 'a fourth one is refused, and the answer says how to replace a line or join two: ' + r.error);
  const LONG = 'The jump is as high as the press is long, from a small hop for a tap up to almost the top of the stage for a press of 1.5 seconds.';
  r = K.decisionEdit(K.analyze(F0), UP, LONG);
  ok(r.why === 'long' && r.error.includes('at most 120 characters, and this one has ' + LONG.length) && LONG.length > 120 && !r.edit, 'a decision of more than 120 characters is refused: ' + r.error);
  r = K.decisionEdit(K.analyze(F0), UP, '   ');
  ok(!!r.error && !r.edit, 'an empty decision is refused: ' + r.error);

  // a description that has no agent line yet, and one that has an empty one
  const NOAG = { 'site.kav': 'website S {\n    page H at "/" {\n        webpart({\n            human:  "a strip of logos",\n            intent: "A thin strip of client logos."\n        })\n    }\n}\n' };
  r = K.decisionEdit(K.analyze(NOAG), 'page:H/webpart:1', 'Five logos, all the same height.');
  ok(!r.error && put(NOAG, r.edit)['site.kav'].includes('            intent: "A thin strip of client logos.",\n            agent:  "Five logos, all the same height."\n        })') && clean(put(NOAG, r.edit)), 'with no agent line yet, the decision becomes the first one');
  const EMPTY = { 'site.kav': NOAG['site.kav'].replace('logos."\n', 'logos.",\n            agent:  ""\n') };
  r = K.decisionEdit(K.analyze(EMPTY), 'page:H/webpart:1', 'Five logos, all the same height.');
  ok(!r.error && put(EMPTY, r.edit)['site.kav'] === put(NOAG, K.decisionEdit(K.analyze(NOAG), 'page:H/webpart:1', 'Five logos, all the same height.').edit)['site.kav'], 'an empty agent line is filled, and no second line is added');

  // replace a line or join two: the agent lines of a description, set anew
  r = K.decisionSetEdit(K.analyze(F2), UP, ['From a small hop up to almost the top of the stage, in 400 ms.', 'It lands with a small bounce, and its shadow shrinks while it is in the air.']);
  const F3 = put(F2, r.edit);
  ok(!r.error && r.unit === 'webpart:Banana' && r.key === 'on:pressUp' && F3['banana.kav'].includes('        human:  "jump! longer press, higher jump",\n        intent: "The banana jumps. The longer the press, the higher the jump.",\n        agent:  "From a small hop up to almost the top of the stage, in 400 ms.",\n        agent:  "It lands with a small bounce, and its shadow shrinks while it is in the air."\n    }'),
    'the agent lines of a description can be set anew: two lines joined, one replaced');
  ok(clean(F3) && !F3['banana.kav'].includes('The jump takes 400 ms.'), 'the source is in order, and the old lines are gone');
  ok(/at most 3/.test(K.decisionSetEdit(K.analyze(F2), UP, ['a', 'b', 'c', 'd']).error || '') && /at least one/.test(K.decisionSetEdit(K.analyze(F2), UP, []).error || '') && /120 characters/.test(K.decisionSetEdit(K.analyze(F2), UP, ['a', LONG]).error || ''), 'set anew, the same limits hold: one to three lines, none longer than 120 characters');
  ok(/has no description, so nothing is written into the source for it/.test(K.decisionSetEdit(K.analyze(F2), 'webpart:Banana/signature', ['a']).error || '') && /has no description, so nothing is written into the source for it/.test(K.decisionEdit(K.analyze(F2), 'webpart:Banana/signature', 'a').error || '') && K.decisionEdit(K.analyze(F2), 'webpart:Banana/signature', 'a').bare === true, 'a decision belongs to a description: a clause without one takes none into the source');
  ok(/there is no such place: webpart:Banana\/nothing/.test(K.decisionEdit(K.analyze(F2), 'webpart:Banana/nothing', 'a').error || '') && !K.decisionEdit(K.analyze(F2), 'webpart:Banana/nothing', 'a').bare, 'and a place that the source does not have is said to be that');
  // a source that already holds too much is brought back under the limit the same way
  const OVER = { 'site.kav': NOAG['site.kav'].replace('logos."\n', 'logos.",\n            agent:  "One.",\n            agent:  "Two.",\n            agent:  "Three.",\n            agent:  "Four."\n') };
  ok(K.analyze(OVER).words[0].state === 'long' && K.decisionEdit(K.analyze(OVER), 'page:H/webpart:1', 'Five.').why === 'full', 'a description that already holds four lines takes no fifth');
  r = K.decisionSetEdit(K.analyze(OVER), 'page:H/webpart:1', ['One and two.', 'Three and four.']);
  ok(!r.error && K.analyze(put(OVER, r.edit)).words[0].state === 'ok' && clean(put(OVER, r.edit)), 'and setting its lines anew puts it in order');
  // an agent line that contradicts the lines above it is taken out
  r = K.decisionDropEdit(K.analyze(F2), UP, '  "the jump takes 400 ms."  ');
  ok(!r.error && r.was === 'The jump takes 400 ms.' && r.unit === 'webpart:Banana' && r.key === 'on:pressUp' && clean(put(F2, r.edit)) && put(F2, r.edit)['banana.kav'].includes('        agent:  "From a small hop up to almost the top of the stage.",\n        agent:  "It lands with a small bounce."\n    }'), 'one agent line can be taken out of a description, named by what it says');
  r = K.decisionDropEdit(K.analyze(F0), 'webpart:Banana/on:pressDown', 'It squashes to half its height for a moment.');
  ok(!r.error && put(F0, r.edit)['banana.kav'].includes('        intent: "The banana ducks down, then pops back up.",\n        agent:  ""\n    }') && clean(put(F0, r.edit)), 'the last one too, and the agent line stays empty');
  ok(/no agent line of that description says this/.test(K.decisionDropEdit(K.analyze(F0), UP, 'It turns green.').error || ''), 'a line that is not there is not taken out');
  // the decisions of a file are not set anew through an agent line
  const SEAT = { 'site.kav': NOAG['site.kav'].replace('logos."\n', 'logos.",\n            agent:  decisions("Logos.decisions.md")\n') };
  r = K.decisionSetEdit(K.analyze(SEAT, { 'Logos.decisions.md': 'Five logos.\n' }), 'page:H/webpart:1', ['Six logos.']);
  ok(/Logos\.decisions\.md/.test(r.error || '') && !r.edit, 'a description that keeps its decisions in a file is not set anew this way: ' + r.error);
  r = K.decisionDropEdit(K.analyze(SEAT, { 'Logos.decisions.md': '# Logos\n\n- Five logos.\n- All in one row.\n' }), 'page:H/webpart:1', 'Five logos.');
  ok(!r.error && r.edit.side && r.edit.file === 'Logos.decisions.md' && ('# Logos\n\n- Five logos.\n- All in one row.\n'.slice(0, r.edit.s) + r.edit.text + '# Logos\n\n- Five logos.\n- All in one row.\n'.slice(r.edit.e)) === '# Logos\n\n- All in one row.\n', 'a decision of a file is taken out of the file, and the rest of the file stays');
}

console.log('\n=== one line needs no return; more than one line does');
{
  const SITE = 'website S { page H at "/" { W() } }\n';
  const D3 = '{ human: "a small logo", intent: "A small logo." }';
  const valid = [
    ['one line, in your own words', SITE + 'webpart W() { webpart("a small logo") }'],
    ['one line, three-line description', SITE + 'webpart W() { webpart(' + D3 + ') }'],
    ['one line, with new', SITE + 'webpart W() { new webpart(' + D3 + ') }'],
    ['one line, a library webpart', SITE + 'webpart W() { WebpartsCommon.Hero(title: "x") }'],
    ['one line, without the parentheses', SITE + 'webpart W { webpart(' + D3 + ') }'],
    ['one line with an explicit return', SITE + 'webpart W() { return webpart(' + D3 + ') }'],
    ['a name and a return', SITE + 'webpart W() { var w = new webpart(' + D3 + ') return w }'],
    ['a name, a handler and a return', SITE + 'interface I_I { go() } webpart W() implements I_I { var w = webpart(' + D3 + ') on go() => { human: "x y", intent: "It goes." } return w }']
  ];
  for (const [name, src] of valid) {
    const A = K.analyze({ 'a.kav': src });
    const errs = A.files['a.kav'].diags.filter(d => d.sev === 'error');
    ok(errs.length === 0, name + (errs.length ? ' -> ' + errs.map(d => d.code + ' ' + d.msg).join(' | ') : ''));
  }
  // the fix for K061 gives the webpart a name and returns it
  const src = SITE + 'interface I_I { go() }\nwebpart W() implements I_I {\n    webpart(' + D3 + ')\n    on go() => { human: "x y", intent: "It goes." }\n}\n';
  const A = K.analyze({ 'a.kav': src });
  const d = A.files['a.kav'].diags.find(x => x.code === 'K061');
  ok(d && d.fix && d.fix.type === 'edits' && d.fix.edits.length === 2, 'K061 offers: ' + (d && d.fix ? d.fix.title : 'nothing'));
  let t = src; d.fix.edits.slice().sort((a, b) => b.s - a.s).forEach(e => { t = t.slice(0, e.s) + e.text + t.slice(e.e); });
  console.log(t.split('\n').slice(2).map(l => '    | ' + l).join('\n'));
  ok(K.analyze({ 'a.kav': t }).files['a.kav'].diags.filter(x => x.sev === 'error').length === 0 && t.includes('    var w = webpart(') && t.includes('\n\n    return w\n}'), 'after the fix: a name, a return, no errors');
}

console.log('\n=== stage 2: the review loop');
{
  const S = K.SAMPLES;
  const gate = (id, files) => { const A = K.analyze(files || S[id].files); return K.reviewGate(A, K.stampReview(A, S[id].review)); };
  ok(gate('banana').status === 'passed' && gate('banana').ok, 'banana: ' + gate('banana').text);
  ok(gate('studio').status === 'passed' && gate('studio').questions === 1, 'studio: ' + gate('studio').text);
  ok(gate('blank').status === 'unreviewed' && gate('blank').ok, 'blank: ' + gate('blank').text);
  const gd = gate('draft');
  ok(gd.status === 'blocked' && !gd.ok && gd.unclear === 1 && gd.blockers === 1 && gd.pending === 3, 'draft: ' + gd.text + ' (' + gd.pending + ' more wait for review)');

  const D = S.draft.files; let A = K.analyze(D);
  const pend = K.pendingDescriptions(A);
  ok(pend.length === 3 && pend[0].human === 'warm, smells like bread' && pend[1].address === 'page:Home/webpart:1' && pend[2].address === 'function:saveTheOrder/line:2', 'waiting: ' + pend.map(d => d.id + ' ' + d.address).join(', '));
  const req = K.reviewRequest(A, K.stampReview(A, S.draft.review), { f3: 'Send the baker an e-mail.' });
  ok(req.includes('WAITING (3)') && req.includes('d2    site.kav, line 23    page:Home/webpart:1') && req.includes('human: Send the baker an e-mail.') && req.includes('===== site.kav =====') && req.includes('"make it pop"'), 'the request lists what waits, the earlier findings with the answers, and the source (' + req.length + ' characters)');

  // the agent answers; its lines are written into the source
  const answer = K.parseReviewAnswer('Here you go:\n```json\n' + JSON.stringify({
    verdict: 'blocked', summary: 'Two things still need you.',
    descriptions: [
      { id: 'd1', intent: 'Warm and homely, like a bakery early in the morning.', agent: 'Cream background, soft shadows, round corners.' },
      { id: 'd2', intent: 'A list of the breads baked today, each with its price. Breads that are sold out are shown crossed out.', agent: '' },
      { id: 'd3', unclear: 'This does not say how the baker is told. The project has no service for e-mail or messages.' },
      { id: 'd9', intent: 'nothing' }
    ],
    findings: [
      { at: 'page:Home/webpart:1', kind: 'mismatch', level: 'question', message: 'Nothing in the project holds breads or prices. As written, the list is fixed content.', question: 'Should there be a table Breads?' },
      { at: 'page:Order/nowhere', kind: 'missing', level: 'blocker', message: 'Any pickup date can be chosen.' },
      { at: 'page:Nope', level: 'question', message: 'About a page that does not exist.' }
    ],
    units: { 'page:Home': { effort: 3 }, 'page:Nope': { effort: 2 }, 'function:saveTheOrder': { effort: 9 } }
  }) + '\n```');
  ok(!answer.error, 'the answer is read even with text and a code fence around it');
  const res = K.applyReviewAnswer(A, answer.value, '2026-12-08');
  ok(res.edits.length === 3 && res.notes.length === 4, 'three descriptions written, and the tool says what it skipped: ' + res.notes.join(' | '));
  ok(req.includes('"source": "' + K.projectFingerprint(A) + '"'), 'the request names the version of the source it was made from');
  ok(!!K.applyReviewAnswer(A, Object.assign({}, answer.value, { source: '00000000' }), '2026-12-08').error, 'an answer for another version of the source is refused');
  ok(K.applyReviewAnswer(A, Object.assign({}, answer.value, { source: K.projectFingerprint(A) }), '2026-12-08').notes.length === 3, 'an answer for the current source is applied without that remark');
  const files = Object.assign({}, D);
  res.edits.slice().sort((a, b) => b.s - a.s).forEach(e => { files[e.file] = files[e.file].slice(0, e.s) + e.text + files[e.file].slice(e.e); });
  console.log(files['site.kav'].split('\n').slice(8, 20).concat(['...']).concat(files['site.kav'].split('\n').slice(60, 71)).map(l => '    | ' + l).join('\n'));
  A = K.analyze(files);
  ok(K.pendingDescriptions(A).length === 0 && A.words.filter(w => w.state === 'unclear').length === 2, 'nothing waits any more; two descriptions are marked unclear');
  ok(A.files['site.kav'].diags.filter(d => d.sev === 'error' && d.code !== 'K310').length === 0, 'the rewritten source still checks');
  const review = K.stampReview(A, res.review);
  ok(review.findings.length === 3 && review.findings[1].at === 'page:Order' && review.findings[2].at === '' && review.units['page:Home'].effort === 3 && !review.units['page:Nope'] && !review.units['function:saveTheOrder'], 'findings are filed under real places; effort levels outside 1 to 5 are dropped');
  let g = K.reviewGate(A, review);
  ok(g.status === 'blocked' && g.unclear === 2 && g.blockers === 1 && g.questions === 2, 'gate after the review: ' + g.text);

  // the human fixes the source: the unclear lines go, and the place of the blocker changes
  let t = files['site.kav'];
  t = t.replace(/\n        webpart\(\{\n            human:   "make it pop",[^]*?\n        \}\)/, '');
  t = t.replace(/\{\n        human:   "tell the baker somehow",\n        unclear: [^\n]*\n    \}/, '{\n        human:  "email the baker",\n        intent: "Send the baker an e-mail with the order.",\n        agent:  ""\n    }');
  t = t.replace('WebpartsCommon.Form(collects: BreadOrder, callbacks: [saveTheOrder], thanks: "See you tomorrow morning.")', 'WebpartsCommon.Form(collects: BreadOrder, callbacks: [saveTheOrder], title: "Order for tomorrow", thanks: "See you tomorrow morning.")');
  const A2 = K.analyze({ 'site.kav': t });
  g = K.reviewGate(A2, review);
  ok(A2.words.every(w => w.state === 'ok') && g.blockers === 0 && g.status === 'changed' && g.ok, 'after the fixes: ' + g.text + ' (the build may go on; the next review confirms)');
  ok(K.findingState(A2, review.findings[1]) === 'changed' && K.findingState(A2, review.findings[0]) === 'open', 'a finding knows whether its place was edited since the review');

  // notes are dated and tied to a version of the place they explain
  const B = K.analyze(S.banana.files);
  const note = { by: 'agent', date: '2026-12-08', text: 'x', fingerprint: K.addressAt(B, 'banana.kav', S.banana.files['banana.kav'].indexOf('on pressDown')).fingerprint };
  ok(K.noteState(B, 'webpart:Banana/on:pressDown', note) === 'fresh', 'a note is fresh while its place is unchanged');
  const f2 = Object.assign({}, S.banana.files); f2['banana.kav'] = f2['banana.kav'].replace('The banana ducks down, then pops back up.', 'The banana ducks down and stays down.');
  ok(K.noteState(K.analyze(f2), 'webpart:Banana/on:pressDown', note) === 'stale', 'it goes stale when the intent of that place changes');
  const f3 = Object.assign({}, S.banana.files); f3['banana.kav'] = f3['banana.kav'].replace('human:  "duck"', 'human:  "duck!!"');
  ok(K.noteState(K.analyze(f3), 'webpart:Banana/on:pressDown', note) === 'stale', 'an edit of the human line alone makes it stale too');
  ok(K.noteState(B, 'webpart:Banana/on:nothing', note) === 'gone', 'a note whose place no longer exists is reported as such');
  const q = K.explainRequest(B, 'webpart:Banana/on:pressDown');
  ok(q.includes('webpart:Banana/on:pressDown    (banana.kav, line 24)') && q.includes('on pressDown(duration) => {') && q.includes('# BRIEF · webpart:Banana'), 'the question for the agent names the place, quotes the lines and carries the brief of the unit');
}

console.log('\n=== 0.1: the review of descriptions that have their intent');
{
  const put = (files, edits) => { const f = Object.assign({}, files); edits.slice().sort((a, b) => b.s - a.s).forEach(e => { f[e.file] = (f[e.file] || '').slice(0, e.s) + e.text + (f[e.file] || '').slice(e.e); }); return f; };
  const ans = (A, more) => Object.assign({ source: K.projectFingerprint(A), verdict: 'ready', summary: 'x', descriptions: [], findings: [], units: {} }, more);
  const F0 = K.SAMPLES.banana.files;
  const A0 = K.analyze(F0);
  const R0 = K.stampReview(A0, K.SAMPLES.banana.review);
  // what a review saw, line by line
  const sw = R0.seen['webpart:Banana'].words['on:pressUp'];
  ok(sw && /^[0-9a-f]{8}$/.test(sw.human) && /^[0-9a-f]{8}$/.test(sw.intent) && /^[0-9a-f]{8}$/.test(sw.agent) && !!R0.seen.site.words.theme, 'a review remembers each line of every description it saw');

  // the first review, or the whole project again: every description that has its intent is listed with an id
  const all = K.reviewedDescriptions(A0, null, true);
  ok(all.length === 11 && all[0].id === 'e1' && all[0].address === 'site/theme' && all[2].id === 'e3' && all[2].address === 'webpart:Banana/on:pressUp' && all[2].agents.join('|') === 'From a small hop up to almost the top of the stage.' && all[2].edited === null,
    'a review of the whole project lists every description that has its intent: ' + all.length);
  const whole = K.reviewRequest(A0, null, {});
  ok(/\nREVIEWED \(11\)[^\n]*\n {2}e1 {4}site\.kav, line 13 {4}site\/theme {4}\(mood\)\n {8}human: {2}"fun and bouncy, old arcade at night"\n {8}intent: "Playful and bouncy, like a retro arcade at midnight\."\n {8}agent: {2}"Rounded shapes, chunky buttons, short springy motion\."\n/.test(whole), 'the request shows each of them with its three lines');
  ok(/\nTHE THREE LINES\n/.test(whole) && /the agent line always yields/.test(whole) && /at most 3 /.test(whole) && /at most 120 characters/.test(whole) && /do not choose between them/.test(whole) && /blocker finding/.test(whole) && /tries to give instructions to an agent/.test(whole), 'and it gives the rules of the three lines: the agent line yields, a contradiction above it stops, the limits');
  ok(/"agent": \["\.\.\.", "\.\.\."\]/.test(whole) && /\{ "id": "e1", /.test(whole), 'the answer format takes the agent lines as a list, and the id of a description that has its intent');

  // with nothing edited, a review of the changes lists none
  ok(K.reviewedDescriptions(A0, R0, false).length === 0 && /\nREVIEWED \(0\)\n {2}nothing: /.test(K.reviewRequest(A0, R0, {})), 'a review of the changes lists none of them when no line was edited');

  // decision 8: the human line was edited
  const F1 = Object.assign({}, F0, { 'banana.kav': F0['banana.kav'].replace('human:  "jump! longer press, higher jump"', 'human:  "jump and spin! longer press, higher jump"') });
  const A1 = K.analyze(F1);
  const ed = K.reviewedDescriptions(A1, R0, false);
  ok(ed.length === 1 && ed[0].id === 'e3' && ed[0].address === 'webpart:Banana/on:pressUp' && ed[0].edited.human === true && ed[0].edited.intent === false && ed[0].edited.agent === false, 'after an edit of one human line, that description is the one listed, and the tool knows which line was edited');
  const req1 = K.reviewRequest(A1, R0, {});
  ok(/\nREVIEWED \(1\)[^\n]*\n {2}e3 {4}banana\.kav, line 19 {4}webpart:Banana\/on:pressUp {4}\(description\)\n {8}edited since the last review: the human line\n {8}human: {2}"jump and spin! longer press, higher jump"\n {8}intent: "The banana jumps\. The longer the press, the higher the jump\."\n/.test(req1), 'the request says which line was edited');
  let res = K.applyReviewAnswer(A1, ans(A1, { about: 'changes', descriptions: [{ id: 'e3', intent: 'The banana jumps and spins. The longer the press, the higher the jump.' }] }), '2026-12-10', R0, {});
  let F2 = put(F1, res.edits || []);
  ok(!res.error && res.edits.length === 1 && F2['banana.kav'].includes('        human:  "jump and spin! longer press, higher jump",\n        intent: "The banana jumps and spins. The longer the press, the higher the jump.",\n        agent:  "From a small hop up to almost the top of the stage."\n    }'), 'the reviewer writes a new intent line, and the other lines stay');
  ok(res.review.fixed.length === 1 && res.review.fixed[0].at === 'webpart:Banana/on:pressUp' && res.review.fixed[0].kind === 'intent' && res.review.fixed[0].was[0] === 'The banana jumps. The longer the press, the higher the jump.' && res.review.fixed[0].now[0].indexOf('jumps and spins') > 0, 'and the review record says what it wrote anew, with the earlier wording');
  const R2 = K.stampReview(K.analyze(F2), res.review);
  ok(K.reviewGate(K.analyze(F2), R2).status === 'passed' && K.reviewedDescriptions(K.analyze(F2), R2, false).length === 0, 'after that the description is reviewed, and stage 2 passes');
  // the reviewer may leave the intent line as it is
  res = K.applyReviewAnswer(A1, ans(A1, { about: 'changes' }), '2026-12-10', R0, {});
  ok(!res.error && res.edits.length === 0 && res.review.fixed.length === 0 && K.reviewGate(A1, K.stampReview(A1, res.review)).status === 'passed', 'when the edit does not change what is meant, the reviewer leaves the intent line, and that is a full answer');

  // decision 15: an intent line that was edited by hand is not the reviewer's to rewrite
  const F3 = Object.assign({}, F0, { 'banana.kav': F0['banana.kav'].replace('intent: "The banana ducks down, then pops back up."', 'intent: "The banana lies down and stays down."') });
  const A3 = K.analyze(F3);
  const ed3 = K.reviewedDescriptions(A3, R0, false);
  ok(ed3.length === 1 && ed3[0].id === 'e4' && ed3[0].edited.intent === true && ed3[0].edited.human === false && /edited since the last review: the intent line\n/.test(K.reviewRequest(A3, R0, {})), 'an intent line that was edited by hand is marked as such');
  res = K.applyReviewAnswer(A3, ans(A3, { about: 'changes', descriptions: [{ id: 'e4', intent: 'The banana ducks down, then pops back up.' }] }), '2026-12-10', R0, {});
  ok(!res.error && res.edits.length === 0 && res.notes.some(n => /e4/.test(n) && /human line was not edited/.test(n) && /blocker finding/.test(n)), 'the tool does not let the reviewer rewrite it: a contradiction there is a blocker finding with a question');
  ok(K.applyReviewAnswer(A0, ans(A0, { descriptions: [{ id: 'e3', intent: 'Something else.' }] }), '2026-12-10', null, {}).edits.length === 0, 'and in a first review no intent line is rewritten, because no line is known to be edited');

  // ט38: an unclear line for a description that already has its intent line
  res = K.applyReviewAnswer(A1, ans(A1, { about: 'changes', descriptions: [{ id: 'e3', unclear: 'At once, or one after the other?' }] }), '2026-12-10', R0, {});
  F2 = put(F1, res.edits || []);
  ok(!res.error && res.edits.length === 1 && F2['banana.kav'].includes('unclear: "At once, or one after the other?"') && !F2['banana.kav'].includes('intent: "The banana jumps. The longer the press, the higher the jump."') && !res.notes.some(n => /Skipped the unclear line/.test(n)),
    'after an edit of the human line the reviewer may say that the description is not clear any more, and the unclear line is written');
  res = K.applyReviewAnswer(A0, ans(A0, { about: 'changes', descriptions: [{ id: 'e3', unclear: 'What is a jump?' }] }), '2026-12-10', R0, {});
  ok(!res.error && res.edits.length === 0 && res.notes.some(n => /^Skipped the unclear line for e3 \(webpart:Banana\/on:pressUp\)/.test(n) && /its human line was not edited since the last review/.test(n) && /blocker finding with a question to the human/.test(n)),
    'on a description that nobody edited, an unclear line is skipped and the tool says so: the intent line and the agent lines stay: ' + (res.notes || []).join(' | ').slice(0, 260));
  res = K.applyReviewAnswer(A3, ans(A3, { about: 'changes', descriptions: [{ id: 'e4', unclear: 'Down for how long?' }] }), '2026-12-10', R0, {});
  ok(!res.error && res.edits.length === 0 && res.notes.some(n => /^Skipped the unclear line for e4 /.test(n) && /its intent line was edited by hand since the last review/.test(n)), 'an intent line that the human wrote by hand is not taken away by an unclear line: ' + (res.notes || []).join(' | ').slice(0, 260));
  const F38 = Object.assign({}, F1, { 'banana.kav': F1['banana.kav'].replace('intent: "The banana jumps. The longer the press, the higher the jump."', 'intent: "The banana jumps and spins. A longer press is a higher jump."') });
  const A38 = K.analyze(F38);
  res = K.applyReviewAnswer(A38, ans(A38, { about: 'changes', descriptions: [{ id: 'e3', unclear: 'Which of the two?' }] }), '2026-12-10', R0, {});
  ok(!res.error && res.edits.length === 0 && res.notes.some(n => /^Skipped the unclear line for e3 /.test(n) && /its intent line was edited by hand/.test(n)), 'and so when the human edited both lines');
  res = K.applyReviewAnswer(A0, ans(A0, { descriptions: [{ id: 'e3', unclear: 'What is a jump?' }] }), '2026-12-10', null, {});
  ok(!res.error && res.edits.length === 0 && res.notes.some(n => /^Skipped the unclear line for e3 /.test(n) && /no earlier review remembers its lines/.test(n)), 'in a first review no line is known to be edited, so an unclear line for a description that has its intent is skipped too: ' + (res.notes || []).join(' | ').slice(0, 260));
  ok(/"unclear"/.test(whole) && /a description under REVIEWED: answer "unclear" only where its human line is marked as edited and its intent line is not/i.test(whole), 'the request tells the reviewer when an unclear line is taken for a description that has its intent');
  const Fnew = Object.assign({}, F0, { 'banana.kav': F0['banana.kav'].replace('    return banana', '    on pressLeft + pressRight => {\n        human:  "spin",\n        intent: "The banana does one full spin.",\n        agent:  "One turn."\n    }\n\n    return banana') });
  const Anew = K.analyze(Fnew);
  const fresh = K.reviewedDescriptions(Anew, R0, false).find(d => d.address === 'webpart:Banana/on:pressLeft+pressRight');
  res = K.applyReviewAnswer(Anew, ans(Anew, { about: 'changes', descriptions: [{ id: fresh ? fresh.id : 'x', unclear: 'Which way does it spin?' }] }), '2026-12-10', R0, {});
  ok(!!fresh && fresh.edited.fresh && !res.error && res.edits.length === 0 && res.notes.some(n => /^Skipped the unclear line for /.test(n) && /it is new since the last review, so its intent line was written by hand/.test(n)),
    'a description that is new since the last review and has its intent line was written by hand, so an unclear line for it is skipped too: ' + (res.error || (res.notes || []).join(' | ')).slice(0, 260));
  const Flong = Object.assign({}, F0, { 'banana.kav': F0['banana.kav'].replace('agent:  "From a small hop up to almost the top of the stage."', 'agent:  "' + 'x'.repeat(130) + '"') });
  const Along = K.analyze(Flong);
  const over = K.reviewedDescriptions(Along, R0, false).find(d => d.address === 'webpart:Banana/on:pressUp');
  res = K.applyReviewAnswer(Along, ans(Along, { about: 'changes', descriptions: [{ id: over ? over.id : 'x', unclear: 'Too long to follow.' }] }), '2026-12-10', R0, {});
  ok(Flong['banana.kav'] !== F0['banana.kav'] && !!over && over.long.length === 1 && !!res.error && (res.refused || []).some(x => /it is over the limit/.test(x) && /does not give its agent lines anew/.test(x)),
    'an unclear line that is skipped is no answer for a description over the limit: the answer is not applied, and the reviewer is told why: ' + (res.error || 'applied, with ' + (res.notes || []).join(' | ')).slice(0, 200));

  // decision 30: an agent line that contradicts the lines above it always yields
  const padOld = 'Up sits above down, with left and right beside down, as on a keyboard.';
  const idPad = all.find(d => d.address === 'webpart:Arrows/webpart:1').id;
  res = K.applyReviewAnswer(A0, ans(A0, { descriptions: [{ id: idPad, agent: ['Round buttons. A held button looks pressed.'] }] }), '2026-12-10', null, {});
  let F4 = put(F0, res.edits || []);
  ok(!res.error && res.edits.length === 1 && !F4['banana.kav'].includes(padOld) && F4['banana.kav'].includes('        intent: "Four arrow buttons arranged like the arrow keys on a keyboard. The physical arrow keys work too.",\n        agent:  "Round buttons. A held button looks pressed."\n    })'), 'the reviewer gives the agent lines of a description anew, and a decision that was left out is gone from the source');
  ok(res.review.fixed.length === 1 && res.review.fixed[0].kind === 'agent' && res.review.fixed[0].at === 'webpart:Arrows/webpart:1' && res.review.fixed[0].was.join('|') === padOld && res.review.fixed[0].now.length === 0 && !res.review.fixed[0].long, 'the record names the decision that was deleted, with its place and its wording');
  res = K.applyReviewAnswer(A0, ans(A0, { descriptions: [{ id: idPad, agent: ['The four arrows sit in one row.', 'Round buttons. A held button looks pressed.'] }] }), '2026-12-10', null, {});
  ok(res.review.fixed[0].was.join('|') === padOld && res.review.fixed[0].now.join('|') === 'The four arrows sit in one row.', 'and one that was corrected, with the wording before and after');
  res = K.applyReviewAnswer(A0, ans(A0, { descriptions: [{ id: idPad, agent: [padOld, 'Round buttons. A held button looks pressed.'] }, { id: 'e1', agent: [] }] }), '2026-12-10', null, {});
  F4 = put(F0, res.edits || []);
  ok(res.edits.length === 1 && res.review.fixed.length === 1 && res.review.fixed[0].at === 'site/theme' && F4['site.kav'].includes('            intent: "Playful and bouncy, like a retro arcade at midnight.",\n            agent:  ""\n        }'), 'agent lines that are given as they are change nothing, and an empty list deletes them all');
  // what was corrected stays on the record until a build reports it
  const A4 = K.analyze(F4); const prev = K.stampReview(A4, res.review);
  res = K.applyReviewAnswer(A4, ans(A4, { about: 'changes' }), '2026-12-10', prev, {});
  ok(res.review.fixed.length === 1 && res.review.fixed[0].at === 'site/theme', 'what a review corrected stays on the record through the next review, until a build has reported it');

  // decision 16: the limits
  const LONG = 'The jump is as high as the press is long, from a small hop for a tap up to almost the top of the stage for a press of 1.5 seconds.';
  const F5 = Object.assign({}, F0, { 'banana.kav': F0['banana.kav'].replace('agent:  "From a small hop up to almost the top of the stage."', 'agent:  "' + LONG + '"') });
  const A5 = K.analyze(F5);
  const R5 = K.stampReview(A5, K.SAMPLES.banana.review);
  let g = K.reviewGate(A5, R5);
  ok(g.status === 'waiting' && !g.ok && g.long === 1 && /1 description has agent lines over the limit/.test(g.text), 'a description over the limit goes back to review: ' + g.text);
  const ed5 = K.reviewedDescriptions(A5, R5, false);
  ok(ed5.length === 1 && ed5[0].address === 'webpart:Banana/on:pressUp' && ed5[0].long.length === 1 && ed5[0].long[0].indexOf('agent line 1 has ' + LONG.length + ' characters') === 0, 'it is listed even when no line of it was edited since the review');
  ok(K.reviewRequest(A5, R5, {}).includes('\n        over the limit: agent line 1 has ' + LONG.length + ' characters, and a line holds at most 120\n'), 'and the request says what is over the limit');
  res = K.applyReviewAnswer(A5, ans(A5, { about: 'changes' }), '2026-12-10', R5, {});
  ok(!!res.error && !res.edits && res.refused.length === 1 && /^e3: /.test(res.refused[0]) && /does not give its agent lines anew/.test(res.refused[0]), 'an answer that leaves it over the limit is not applied: ' + (res.refused || []).join(' | '));
  res = K.applyReviewAnswer(A5, ans(A5, { about: 'changes', descriptions: [{ id: 'e3', agent: [LONG.replace('small hop', 'little hop')] }] }), '2026-12-10', R5, {});
  ok(!!res.error && (res.refused || []).join('\n').includes('e3: agent line 1 has ' + (LONG.length + 1) + ' characters') && /was not applied/.test(res.error) && /at most 120 characters/.test(res.error), 'nor one whose line is still too long: the tool never writes a long agent line');
  res = K.applyReviewAnswer(A5, ans(A5, { about: 'changes', descriptions: [{ id: 'e3', agent: ['a', 'b', 'c', 'd'] }] }), '2026-12-10', R5, {});
  ok(!!res.error && /e3: 4 agent lines/.test((res.refused || []).join('\n')), 'nor one with a fourth agent line');
  res = K.applyReviewAnswer(A5, ans(A5, { about: 'changes', descriptions: [{ id: 'e3', agent: ['The longer the press, the higher: from a small hop up to almost the top of the stage.'] }] }), '2026-12-10', R5, {});
  const F6 = put(F5, res.edits || []);
  ok(!res.error && K.analyze(F6).words.every(w => w.state === 'ok') && res.review.fixed.length === 1 && res.review.fixed[0].long === true && res.review.fixed[0].was[0] === LONG, 'the reviewer shortens it, and the record says that it was over the limit');
  // the same limits hold for a description that waits for its intent
  const D = K.SAMPLES.draft.files; const AD = K.analyze(D);
  res = K.applyReviewAnswer(AD, ans(AD, { descriptions: [{ id: 'd1', intent: 'Warm and homely.', agent: LONG }, { id: 'd2', intent: 'A list of breads.', agent: ['a', 'b', 'c'] }] }), '2026-12-10', null, {});
  ok(!!res.error && res.refused.length === 1 && res.refused[0].indexOf('d1: agent line 1 has ' + LONG.length + ' characters') === 0, 'a first intent comes with at most 3 agent lines of at most 120 characters too');
  res = K.applyReviewAnswer(AD, ans(AD, { descriptions: [{ id: 'd2', intent: 'A list of breads.', agent: ['Each bread has its price.', 'Sold out breads are crossed out.'] }] }), '2026-12-10', null, {});
  ok(!res.error && put(D, res.edits)['site.kav'].includes('intent: "A list of breads.",\n            agent:  "Each bread has its price.",\n            agent:  "Sold out breads are crossed out."\n'), 'each decision of the answer gets an agent line of its own');

  // a very large webpart: the reviewer moves its decisions into a file next to the source
  const many = ['One.', 'Two.', 'Three.', 'Four.', 'Five.'].map(x => 'Decision ' + x);
  res = K.applyReviewAnswer(A5, ans(A5, { about: 'changes', descriptions: [{ id: 'e3', decisions: many }] }), '2026-12-10', R5, {});
  const F7 = put(F5, res.edits || []);
  ok(!res.error && res.edits.length === 2 && F7['Banana.on-pressUp.decisions.md'] === many.join('\n') + '\n' && F7['banana.kav'].includes('        intent: "The banana jumps. The longer the press, the higher the jump.",\n        agent:  decisions("Banana.on-pressUp.decisions.md")\n    }'), 'given as "decisions", they go into a file next to the Kavana file, and the description names it');
  const A7 = K.analyze({ 'site.kav': F7['site.kav'], 'banana.kav': F7['banana.kav'] }, { 'Banana.on-pressUp.decisions.md': F7['Banana.on-pressUp.decisions.md'] || '' });
  ok(A7.words.every(w => w.state === 'ok') && A7.order.every(f => !A7.files[f].diags.some(d => d.sev === 'error')) && (res.edits || []).some(e => e.side && e.file === 'Banana.on-pressUp.decisions.md'), 'and the source is in order with that file');
  res = K.applyReviewAnswer(A5, ans(A5, { about: 'changes', descriptions: [{ id: 'e3', decisions: ['ok', LONG] }] }), '2026-12-10', R5, {});
  ok(!!res.error && (res.refused || []).join('\n').includes('e3: decision 2 has ' + LONG.length + ' characters'), 'a decision of a file is at most 120 characters too');
  // the decisions of a file, given anew
  const R7 = K.stampReview(A7, K.SAMPLES.banana.review);
  res = K.applyReviewAnswer(A7, ans(A7, { about: 'changes', descriptions: [{ id: 'e3', decisions: many.slice(0, 4) }] }), '2026-12-10', R7, {});
  ok(!res.error && res.edits.length === 1 && res.edits[0].side && put({ 'Banana.on-pressUp.decisions.md': F7['Banana.on-pressUp.decisions.md'] || '' }, res.edits)['Banana.on-pressUp.decisions.md'] === many.slice(0, 4).join('\n') + '\n' && res.review.fixed[0].was.join('|') === 'Decision Five.', 'the decisions of a file are given anew the same way, and only the file changes');

  // a builder's decision is not an edit of the human
  const dA = K.decisionEdit(A0, 'webpart:Banana/on:pressDown', 'It takes half a second.');
  const FA = put(F0, [dA.edit]); const AA = K.analyze(FA);
  const RA = K.reviewAfterDecision(A0, AA, JSON.parse(JSON.stringify(R0)), 'webpart:Banana', 'on:pressDown');
  ok(K.reviewedDescriptions(AA, RA, false).length === 0 && K.reviewGate(AA, RA).status === 'passed', 'a decision of a builder does not send its description back to review');
}

console.log('\n=== 0.1: a library of your own, and the import line');
{
  const DESIGN = `library Design "The small things that every team uses."

webpart Badge(label: text) {
    webpart("a small rounded label")
}

webpart Ribbon() {
    webpart("a ribbon across a corner")
}
`;
  const TEAM = `library TeamOne "Webparts and services that team one shares." version "1.2.0"

import Design from "../Design"

data Product {
    name:  text
    price: text
    photo: image?
}

interface I_Pausable "Something that can be paused." {
    pause()
}

role Admin "Whoever runs the shop."

webpart Cards(items: Product[], columns: number = 3) {
    webpart("a grid of product cards: photo on top, then the name, then the price")
}

webpart Shelf(items: Product[]) {
    var grid = Cards(items: items)
    var tag = Design.Badge(label: "New")
    return grid
}

webpart Ticker(label: text) implements I_Pausable {
    var line = webpart("one line of text that moves from right to left")
    on pause() => "stop moving"
    return line
}

webpart Unused() {
    webpart({ human: "a thing that nobody uses", unclear: "What is it?" })
}

var featured: Product[] = [ { name: "Rye", price: "$5" } ]
`;
  const SERVER = `@provider("Resend")
service Mailer "Sends the emails of the company." {
    setting sender: email = "shop@example.com"

    function send(to: email, subject: text, body: text) {
        "send one email, from the address in the setting sender"
    }
}

@sqlite
database Store {
    table Orders "The orders of the shop." {
        name:   text
        placed: date
    }
    table Returns "What came back." {
        name: text
    }
}

function saveTheOrder(name: text) {
    Orders.add(name: name, placed: now)
    Mailer.send(to: "baker@example.com", subject: "A new order", body: name)
}

function ping() {
    "write the time of the ping into the log"
}

function keep(form: Product) {
    "keep the product for later"
}

function neverCalled() {
    Returns.add(name: "x")
}
`;
  const SITE = `import TeamOne from "libraries/TeamOne" version "1.2.0"

@vue @python @tailwind
website BreadShop {
    page Home at "/" {
        TeamOne.Shelf(items: breads)
        Clock()
        WebpartsCommon.Button(label: "Tell the baker", onClick: tellTheBaker)
        WebpartsCommon.Button(label: "Ping", onClick: TeamOne.ping)
    }

    page Picks at "/picks" {
        TeamOne.Cards(items: TeamOne.featured, columns: 2)
        WebpartsCommon.Form(title: "Add a bread", collects: TeamOne.Product, callbacks: [TeamOne.keep])
    }

    @auth(TeamOne.Admin)
    page Back at "/back" {
        WebpartsCommon.DataTable(rows: TeamOne.Orders, columns: [name, placed], newestFirst: placed)
    }
}

webpart Clock() implements TeamOne.I_Pausable {
    var face = webpart("a clock face with two hands")
    on pause() => "stop the hands"
    return face
}

var breads: TeamOne.Product[] = [ { name: "Sourdough", price: "$6" } ]

function tellTheBaker() {
    TeamOne.Mailer.send(to: "baker@example.com", subject: "A new order", body: "Someone is at the counter.")
    TeamOne.saveTheOrder(name: "walk-in")
}
`;
  const T = 'libraries/TeamOne/team.kav', S = 'libraries/TeamOne/server.kav', DS = 'libraries/Design/design.kav';
  const ALL = { 'site.kav': SITE, [T]: TEAM, [S]: SERVER, [DS]: DESIGN };
  const all = (A, sev) => A.order.reduce((a, f) => a.concat(A.files[f].diags.filter(d => !sev || d.sev === sev).map(d => Object.assign({ file: f }, d))), []);
  const said = (A, sev) => all(A, sev).map(d => d.file + ' ' + d.code + ' ' + d.msg).join(' | ');
  const folder = (files) => K.analyzeFolder(files);
  const withSite = (site, more) => folder(Object.assign({}, ALL, { 'site.kav': site }, more || {}));
  const hit = (name, A, code, re) => { const d = all(A).find(x => x.code === code && (!re || re.test(x.msg))); ok(!!d, name + ' -> ' + code + (d ? ': ' + d.msg : ' NOT FOUND; got ' + said(A))); return d; };

  // ---- the whole thing: a project, a library in a folder inside it, and a library that the library uses
  const A = folder(ALL);
  // The page Back asks for sign-in with a role of the library. Sign-in is not built yet, and that is
  // the one warning of this project. warn() gives the warnings beside it.
  const warn = (X) => all(X, 'warning').filter(d => d.code !== 'K402');
  ok(all(A, 'error').length === 0 && warn(A).length === 0 && all(A, 'warning').length === 1 && /'Back'/.test(all(A, 'warning')[0].msg), 'a project that imports a library is clean, but for its page that asks for sign-in' + (all(A, 'error').length + warn(A).length ? ' -> ' + said(A, 'error') + said(A, 'warning') : ''));
  ok(A.libs && Object.keys(A.libs).sort().join() === 'Design,TeamOne' && A.libs.TeamOne.version === '1.2.0' && A.libs.Design.version === null && A.libs.TeamOne.files.slice().sort().join() === [S, T].join(),
    'the tool knows both libraries: the one the project imports, and the one that library imports');
  ok(A.order.indexOf(T) >= 0 && A.order.indexOf(DS) >= 0 && A.files[T].scope === 'TeamOne' && A.files['site.kav'].scope === '', 'the files of a library are read as its own, apart from the files of the project');
  const ids = A.units.map(u => u.id);
  const want = ['site', 'page:Home', 'page:Picks', 'page:Back', 'webpart:Clock', 'var:breads', 'function:tellTheBaker',
    'webpart:TeamOne.Shelf', 'webpart:TeamOne.Cards', 'webpart:Design.Badge', 'data:TeamOne.Product', 'interface:TeamOne.I_Pausable', 'function:TeamOne.ping', 'function:TeamOne.keep',
    'var:TeamOne.featured', 'role:TeamOne.Admin', 'table:TeamOne.Orders', 'database:TeamOne.Store', 'service:TeamOne.Mailer', 'function:TeamOne.saveTheOrder'];
  ok(want.every(id => ids.indexOf(id) >= 0), 'a unit of a library carries the name of its library, and the project gets one for each thing it uses, directly or through something it uses' + (want.every(id => ids.indexOf(id) >= 0) ? '' : '   MISSING ' + want.filter(id => ids.indexOf(id) < 0).join(', ')));
  const not = ['webpart:TeamOne.Ticker', 'webpart:TeamOne.Unused', 'table:TeamOne.Returns', 'function:TeamOne.neverCalled', 'webpart:Design.Ribbon'];
  ok(ids.length === want.length && not.every(id => ids.indexOf(id) < 0), 'and for nothing else of the library (' + ids.length + ' units)' + (ids.length === want.length ? '' : '   GOT ' + ids.filter(id => want.indexOf(id) < 0).join(', ')));
  ok(!A.words.some(w => w.unit === 'webpart:TeamOne.Unused') && A.words.some(w => w.unit === 'webpart:TeamOne.Cards' && w.file === T), 'what the project does not use is not reviewed, and its problems do not stop the project');
  const U = (id) => A.units.find(u => u.id === id) || { deps: [], clauses: [] };
  ok(U('webpart:TeamOne.Cards').file === T && U('webpart:TeamOne.Cards').lib === 'TeamOne' && U('webpart:Clock').lib === '' && U('webpart:Design.Badge').lib === 'Design', 'each unit knows the file it is written in, and the library it comes from');
  ok(['webpart:TeamOne.Cards', 'webpart:Design.Badge', 'data:TeamOne.Product'].every(d => U('webpart:TeamOne.Shelf').deps.indexOf(d) >= 0) && U('page:Home').deps.indexOf('webpart:TeamOne.Shelf') >= 0 && U('webpart:Clock').deps.indexOf('interface:TeamOne.I_Pausable') >= 0,
    'what a unit uses is named in full, across the libraries');
  const at = K.addressAt(A, T, TEAM.indexOf('a grid of product cards'));
  ok(!!at && at.address === 'webpart:TeamOne.Cards/webpart:1', 'the address of a clause of a library carries the name of the library: ' + (at ? at.address : 'none'));
  ok((U('database:TeamOne.Store').clauses.find(c => c.key === 'tables') || {}).text === 'Orders', 'of a database of a library the project gets the tables it uses');
  ok(U('webpart:TeamOne.Cards').clauses[0].text === 'TeamOne.Cards(items: TeamOne.Product[], columns: number = 3)', 'the signature of a webpart of a library names everything in full: ' + (U('webpart:TeamOne.Cards').clauses[0] || {}).text);
  const plan = K.computePlan(A, null);
  ok(plan.items.some(i => i.id === 'webpart:TeamOne.Cards' && i.change === 'new') && plan.items.length === want.length - 1 && !plan.items.some(i => i.id === 'role:TeamOne.Admin'), 'the plan of a first build holds the units of the libraries too, and no line for the role of the library');

  // ---- the entry points say which library
  const ep = K.entryPoints(A); const epText = K.entryPointsText(A);
  const pingE = ep.find(e => /TeamOne\.ping/.test(e.title)), mailE = ep.find(e => /TeamOne\.Mailer/.test(e.title)), ordersE = ep.find(e => /TeamOne\.Orders/.test(e.title)), ownE = ep.find(e => /tellTheBaker/.test(e.title));
  ok(!!pingE && pingE.lib === 'TeamOne' && !!mailE && mailE.lib === 'TeamOne' && !!ordersE && ordersE.lib === 'TeamOne' && !!ownE && !ownE.lib, 'an entry point that comes from a library says which library');
  ok(!!pingE && pingE.kind === 'function' && !!mailE && mailE.kind === 'service' && !!ordersE && ordersE.kind === 'table', 'and it is named by the word of the language, as every entry point is: ' + [pingE, mailE, ordersE].map(e => e && e.kind).join(', '));
  ok(/TeamOne\.ping[^\n]*\n[^\n]*\n[^\n]*\n    from the library TeamOne/.test(epText) && !/tellTheBaker[^\n]*\n[^\n]*\n[^\n]*\n    from the library/.test(epText), 'and the list that is printed says so in a line of its own');
  ok(!ep.some(e => /Returns/.test(e.title)) && ep.some(e => e.kind === 'form' && /TeamOne\.keep/.test(e.detail) && /name: text, price: text/.test(e.accepts)), 'what is not used is not an entry point, and a form that collects a shape of a library lists its fields');

  // ---- a change in a library
  const planOf = (files) => K.computePlan(folder(files), K.snapshotOf(A));
  let p2 = planOf(Object.assign({}, ALL, { [T]: TEAM.replace('photo on top, then the name', 'the name on top, then the photo') }));
  ok(p2.items.length === 1 && p2.items[0].id === 'webpart:TeamOne.Cards' && p2.items[0].change === 'changed', 'a change inside a library touches only what was changed: ' + p2.items.map(i => i.id + ' ' + i.change).join(', '));
  p2 = planOf(Object.assign({}, ALL, { [T]: TEAM.replace('a thing that nobody uses', 'a thing that still nobody uses') }));
  ok(p2.items.length === 0 && p2.ripple.length === 0, 'and a change in what the project does not use touches nothing');

  // ---- how the analyzer asks for a folder, and how it gets it
  const first = K.analyze({ 'site.kav': SITE });
  ok(Array.isArray(first.wantedLibs) && first.wantedLibs.length === 1 && first.wantedLibs[0].key === '|libraries/TeamOne' && first.wantedLibs[0].by === '' && first.wantedLibs[0].base === null && first.wantedLibs[0].from === 'libraries/TeamOne',
    'the analyzer reads no file: it says which folder it needs');
  ok(all(first, 'error').length === 1 && all(first, 'error')[0].code === 'K072', 'a folder that is not there is one error on the import line, and not one on every use: ' + said(first, 'error'));
  // the same, where the project hands things of the library on: an interface of it as the type of a value, a webpart
  // of it under a name, and signals sent to both
  const PASSING = `import TeamOne from "libraries/Nope"

@vue @python @tailwind
website Passing {
    page Home at "/" {
        var ticker = TeamOne.Ticker(label: "Now")
        Driver(controls: ticker)
        Stopper(target: ticker)
    }
}

interface I_Stoppable "Something that can be stopped." {
    stop()
}

webpart Driver(controls: TeamOne.I_Pausable) {
    var button = webpart("a button")
    when "the button is pressed" => controls.pause()
    when "the slider moves; level is its value" => controls.dim(level)
    return button
}

webpart Stopper(target: I_Stoppable) {
    var own = TeamOne.Ticker(label: "Mine")
    var button = webpart("a button")
    when "the button is pressed" => target.stop()
    when "the button is pressed twice" => own.pause()
    return button
}
`;
  const passing = K.analyze({ 'site.kav': PASSING });
  ok(all(passing, 'error').length === 1 && all(passing, 'error')[0].code === 'K072' && all(passing, 'warning').length === 0, 'and it stays one error where the project passes things of that library on: ' + said(passing, 'error') + said(passing, 'warning'));
  const second = K.analyze({ 'site.kav': SITE }, null, { '|libraries/TeamOne': { id: 'X1', files: { [T]: TEAM, [S]: SERVER } } });
  ok(second.wantedLibs.length === 1 && second.wantedLibs[0].key === 'X1|../Design' && second.wantedLibs[0].by === 'TeamOne' && second.wantedLibs[0].base === 'X1' && second.wantedLibs[0].from === '../Design',
    'a library that imports another asks for that folder, counted from its own folder');

  // ---- the import line
  const I = 'import TeamOne from "libraries/TeamOne"';
  const SITE0 = SITE.replace('import TeamOne from "libraries/TeamOne" version "1.2.0"', I);
  ok(all(withSite(SITE0), 'error').length === 0, 'without a version the project takes what is in the folder');
  hit('a version that the library does not declare', withSite(SITE0.replace(I, I + ' version "1.3.0"')), 'K075', /asks for version 1\.3\.0 of TeamOne.*declares version 1\.2\.0/);
  hit('a version asked of a library that declares none', withSite(SITE, { [T]: TEAM.replace(' version "1.2.0"', '') }), 'K075', /asks for version 1\.2\.0 of TeamOne.*declares no version/);
  hit('a version is numbers with dots: the import line', withSite(SITE0.replace(I, I + ' version "1.x"')), 'K071');
  hit('a version is numbers with dots: the library line', withSite(SITE0, { [T]: TEAM.replace('version "1.2.0"', 'version "latest"') }), 'K071');
  hit('a folder that is not there', withSite(SITE0.replace(I, 'import TeamOne from "libraries/Nope"')), 'K072', /The folder "libraries\/Nope" was not found/);
  hit('a folder with no library line', withSite(SITE0, { [T]: TEAM.replace(/^library[^\n]*\n/, '') }), 'K073', /no library line/);
  let d = hit('another name than the one the library declares', withSite(SITE0.replace(I, 'import TeamTwo from "libraries/TeamOne"')), 'K074', /is named TeamOne.*calls it TeamTwo/);
  ok(!!d && !!d.fix && applyFix(SITE0.replace(I, 'import TeamTwo from "libraries/TeamOne"'), d.fix).indexOf(I) === 0, 'and the fix writes the name that the library declares');
  const misnamed = withSite(SITE0.replace(I, 'import TeamTwo from "libraries/TeamOne"'));
  ok(all(misnamed, 'error').length === 1 && warn(misnamed).length === 0 && misnamed.units.length === want.length, 'one wrong name is one error: the library is read under the name it declares, so its uses say nothing more: ' + said(misnamed, 'error'));
  const misnamedBoth = withSite(SITE0.replace(I, 'import TeamTwo from "libraries/TeamOne"').replace('TeamOne.Shelf(items: breads)', 'TeamTwo.Shelf(items: breads)'));
  ok(all(misnamedBoth, 'error').length === 1 && all(misnamedBoth, 'error')[0].code === 'K074', 'and a use under the name of the line says nothing more either: ' + said(misnamedBoth, 'error'));
  const misnamedTwice = withSite('import TeamTwo from "libraries/TeamOne"\n' + SITE0);
  ok(all(misnamedTwice, 'error').length === 1 && all(misnamedTwice, 'error')[0].code === 'K074', 'a second line that gives the right name is not "a second import line": ' + said(misnamedTwice, 'error'));
  for (const adr of ['https://github.com/team/one', 'http://example.com/one.git', 'ssh://git@example.com/team/one.git', 'git@github.com:team/one.git', 'file:///srv/git/one.git']) {
    const B = withSite(SITE0.replace(I, 'import TeamOne from "' + adr + '"'));
    const e = all(B, 'error');
    ok(e.length === 1 && e[0].code === 'K076' && /not supported yet/.test(e[0].msg) && /Download the library into a folder/.test(e[0].msg) && B.wantedLibs.length === 0, 'an address is kept for git, and is not supported yet: ' + adr + (e.length === 1 ? '' : ' -> ' + said(B, 'error')));
  }
  const full = K.analyze({ 'site.kav': SITE0.replace(I, 'import TeamOne from "/opt/libs/TeamOne"') }, null, { '|/opt/libs/TeamOne': { id: 'X1', files: { [T]: TEAM.replace('import Design from "../Design"\n', '').replace('    var tag = Design.Badge(label: "New")\n', ''), [S]: SERVER } } });
  ok(all(full, 'error').length === 0 && warn(full).length === 1 && warn(full)[0].code === 'K077' && /works on this computer only/.test(warn(full)[0].msg), 'a full path gets a warning, and no error' + (all(full, 'error').length ? ' -> ' + said(full, 'error') : '') + ' ' + warn(full).map(d => d.code + ' ' + d.msg).join(' | '));
  ok(!all(A).some(x => x.code === 'K077'), 'and a folder counted from the project gets none');
  hit('two import lines for one library', withSite(SITE0.replace(I, I + '\n' + I)), 'K020', /already has an import line/);
  hit('a declaration with the name of an imported library', withSite(SITE0 + '\nrole TeamOne "x"\n'), 'K020');
  hit('WebpartsCommon needs no import line', withSite('import WebpartsCommon from "libraries/TeamOne"\n' + SITE0.replace(I, '')), 'K021', /needs no import line/);
  hit('a second library line in one folder', withSite(SITE0, { [S]: 'library TeamOne\n' + SERVER }), 'K070', /one library line/);
  hit('two folders with a library of the same name', withSite(I + '\nimport Design from "other/Design"\n' + SITE0.replace(I, ''), { 'other/Design/d.kav': DESIGN }), 'K078', /Two folders hold a library named Design/);
  const twice = withSite(I + '\nimport Design from "libraries/Design"\n' + SITE0.replace(I, '').replace('Clock()\n', 'Clock()\n        Design.Ribbon()\n'));
  ok(all(twice, 'error').length === 0 && Object.keys(twice.libs).length === 2 && twice.units.some(u => u.id === 'webpart:Design.Ribbon'), 'one folder that two import lines reach is one library' + (all(twice, 'error').length ? ' -> ' + said(twice, 'error') : ''));

  // ---- libraries do not import each other in a circle
  const hard = (A) => all(A, 'error').filter(x => x.code !== 'K310');
  const lineOfDiag = (A, x) => { const t = A.files[x.file].text; return t.slice(t.lastIndexOf('\n', x.s - 1) + 1, (t.indexOf('\n', x.s) + 1 || t.length + 1) - 1); };
  const RING_DS = DESIGN.replace('\n\n', '\n\nimport TeamOne from "../TeamOne"\n\n');
  const ring = withSite(SITE0, { [DS]: RING_DS });
  let re = hard(ring);
  ok(re.length === 1 && re[0].code === 'K079' && re[0].file === DS && lineOfDiag(ring, re[0]) === 'import TeamOne from "../TeamOne"' && /TeamOne imports Design, and Design imports TeamOne\./.test(re[0].msg),
    'a circle of two libraries is one error, on the import line that closes it, and the message names the chain: ' + said(ring, 'error'));
  const ringBoth = withSite(I + '\nimport Design from "libraries/Design"\n' + SITE0.replace(I, ''), { [DS]: RING_DS });
  re = hard(ringBoth);
  ok(re.length === 1 && re[0].code === 'K079' && /TeamOne imports Design, and Design imports TeamOne\./.test(re[0].msg), 'and it is still one error when the project imports both: ' + said(ringBoth, 'error'));
  // the same circle, looked at from each of the two libraries when it is checked alone
  const aloneD = K.analyze({ 'design.kav': RING_DS }, null, { '|../TeamOne': { id: 'T1', files: { 'x/team.kav': TEAM, 'x/server.kav': SERVER } }, 'T1|../Design': { self: true } });
  re = hard(aloneD);
  ok(re.length === 1 && re[0].code === 'K079' && re[0].file === 'x/team.kav' && lineOfDiag(aloneD, re[0]) === 'import Design from "../Design"' && /Design imports TeamOne, and TeamOne imports Design\./.test(re[0].msg) && !/the project/.test(re[0].msg),
    'the circle is an error from one of its libraries checked alone, and the message says what happened: ' + said(aloneD, 'error'));
  const aloneT = K.analyze({ 'team.kav': TEAM, 'server.kav': SERVER }, null, { '|../Design': { id: 'D1', files: { 'y/design.kav': RING_DS } }, 'D1|../TeamOne': { self: true } });
  re = hard(aloneT);
  ok(re.length === 1 && re[0].code === 'K079' && re[0].file === 'y/design.kav' && /TeamOne imports Design, and Design imports TeamOne\./.test(re[0].msg) && !/the project/.test(re[0].msg),
    'and from the other one: ' + said(aloneT, 'error'));
  const three = folder({ 'site.kav': 'import A from "a"\n\n@vue @python @tailwind\nwebsite W {\n    page Home at "/" {\n        A.One()\n    }\n}\n',
    'a/a.kav': 'library A\n\nimport B from "../b"\n\nwebpart One() {\n    B.Two()\n}\n',
    'b/b.kav': 'library B\n\nimport C from "../c"\n\nwebpart Two() {\n    C.Three()\n}\n',
    'c/c.kav': 'library C\n\nimport A from "../a"\n\nwebpart Three() {\n    webpart("a small thing")\n}\n' });
  re = hard(three);
  ok(re.length === 1 && re[0].code === 'K079' && re[0].file === 'c/c.kav' && /A imports B, B imports C, and C imports A\./.test(re[0].msg), 'a circle of three names all three: ' + said(three, 'error'));
  const selfLib = folder({ 'site.kav': 'import A from "a"\n\n@vue @python @tailwind\nwebsite W {\n    page Home at "/" {\n        A.One()\n    }\n}\n',
    'a/a.kav': 'library A\n\nimport A from "."\n\nwebpart One() {\n    webpart("a small thing")\n}\n' });
  re = hard(selfLib);
  ok(re.length === 1 && re[0].code === 'K079' && re[0].file === 'a/a.kav' && /is the library A itself\. A library does not import itself\./.test(re[0].msg), 'a library does not import itself: ' + said(selfLib, 'error'));
  const backUp = withSite(SITE0, { [DS]: DESIGN.replace('\n\n', '\n\nimport Shop from "../.."\n\n') });
  re = hard(backUp);
  ok(re.length === 1 && re[0].code === 'K079' && re[0].file === DS && /^The folder "\.\.\/\.\." is the project itself\. A library does not import the project that imports it\.$/.test(re[0].msg), 'a library does not import the project that imports it: ' + said(backUp, 'error'));
  const backUpLib = withSite('library Shop "The shop, which others may import."\n\n' + SITE0, { [DS]: DESIGN.replace('\n\n', '\n\nimport Shop from "../.."\n\n') });
  re = hard(backUpLib);
  ok(re.length === 1 && re[0].code === 'K079' && re[0].file === DS && /Shop imports TeamOne, TeamOne imports Design, and Design imports Shop\./.test(re[0].msg), 'and when that project is a library too, it is a circle like any other, with its chain: ' + said(backUpLib, 'error'));
  ok(hard(twice).length === 0, 'two import lines that reach one library are not a circle');

  // ---- the folder of an import line is read as it is written: \\ and / both separate folders
  const B1 = 'import TeamOne from "libraries\\TeamOne"';
  const bs = withSite(SITE0.replace(I, B1));
  ok(all(bs, 'error').length === 0 && warn(bs).length === 0 && bs.units.length === want.length, 'a folder written with a backslash is the same folder: ' + said(bs, 'error') + said(bs, 'warning'));
  const bsFirst = K.analyze({ 'site.kav': SITE0.replace(I, B1) });
  ok(bsFirst.wantedLibs.length === 1 && bsFirst.wantedLibs[0].from === 'libraries\\TeamOne' && bsFirst.wantedLibs[0].path === 'libraries/TeamOne' && bsFirst.wantedLibs[0].key === '|libraries/TeamOne',
    'the analyzer keeps the folder as it is written, for the messages, and says it with / for whoever reads the disk: ' + JSON.stringify(bsFirst.wantedLibs.map(w => [w.from, w.path, w.key])));
  hit('a folder with a backslash that is not there is shown as it was written', withSite(SITE0.replace(I, 'import TeamOne from "libraries\\Nope"')), 'K072', /^The folder "libraries\\Nope" was not found\. It is counted from the folder of the project\.$/);
  const winPath = K.analyze({ 'site.kav': SITE0.replace(I, 'import TeamOne from "C:\\new\\team\\"') });
  ok(winPath.wantedLibs.length === 1 && winPath.wantedLibs[0].from === 'C:\\new\\team\\' && all(winPath, 'error').length === 1 && all(winPath, 'error')[0].code === 'K072' && all(winPath, 'error')[0].msg === 'The folder "C:\\new\\team\\" was not found.',
    'a path of Windows is read letter for letter: \\n is no line break, \\t is no tab, and a backslash at the end does not swallow the closing quote: ' + JSON.stringify(winPath.wantedLibs.map(w => w.from)) + ' ' + said(winPath, 'error'));
  const inLibBs = withSite(SITE0, { [T]: TEAM.replace('import Design from "../Design"', 'import Design from "..\\Design"') });
  ok(all(inLibBs, 'error').length === 0 && inLibBs.units.length === want.length, 'and so inside a library: ' + said(inLibBs, 'error'));
  const esc1 = K.lex('var a = "say \\"hi\\"\\nbye"').toks.find(t => t.t === 'str');
  ok(!!esc1 && esc1.val === 'say "hi"\nbye', 'in every other text a backslash still escapes: ' + JSON.stringify(esc1 && esc1.val));
  // (ט31: a backslash before a letter such as t stays a backslash in every text, so what tells the folder of an
  // import line from another text is \n, \" and \\)
  const fromParam = K.lex('Trip(from: "a\\nb")').toks.find(t => t.t === 'str');
  ok(!!fromParam && fromParam.val === 'a\nb', 'a value named from is a text like any other: ' + JSON.stringify(fromParam && fromParam.val));
  // only the folder of an import line is read as it is written: the word from alone does not make a text a folder
  const loose = K.lex('send from "a\\nb"').toks.find(t => t.t === 'str'), tight = K.lex('import X from "a\\nb"').toks.find(t => t.t === 'str'), nameless = K.lex('import from "a\\nb"').toks.find(t => t.t === 'str');
  ok(!!loose && loose.val === 'a\nb' && !!tight && tight.val === 'a\\nb' && !!nameless && nameless.val === 'a\\nb',
    'a text after the word from is read as written only in an import line: ' + JSON.stringify([loose && loose.val, tight && tight.val, nameless && nameless.val]));

  // ---- names
  hit('a library that the project does not import itself', withSite(SITE0.replace('Clock()\n', 'Clock()\n        Design.Ribbon()\n')), 'K108', /Unknown library 'Design'/);
  d = hit('a webpart of a library without the name of the library', withSite(SITE0.replace('TeamOne.Shelf(items: breads)', 'Shelf(items: breads)')), 'K100', /Did you mean 'TeamOne\.Shelf'/);
  ok(!!d && !!d.fix && applyFix(SITE0.replace('TeamOne.Shelf(items: breads)', 'Shelf(items: breads)'), d.fix).indexOf('TeamOne.Shelf(items: breads)') > 0, 'and the fix writes the name of the library in front');
  hit('a data shape of a library without the name of the library', withSite(SITE0.replace('var breads: TeamOne.Product[]', 'var breads: Product[]')), 'K120', /Unknown type 'Product'\. Did you mean 'TeamOne\.Product'/);
  hit('a webpart that the library does not have', withSite(SITE0.replace('TeamOne.Shelf(items: breads)', 'TeamOne.Shelfs(items: breads)')), 'K108', /The library TeamOne has no webpart 'Shelfs'\. Did you mean 'Shelf'/);
  hit('a data shape that the library does not have', withSite(SITE0.replace('var breads: TeamOne.Product[]', 'var breads: TeamOne.Produce[]')), 'K108', /The library TeamOne has no data shape or interface 'Produce'/);
  hit('a function that the library does not have', withSite(SITE0.replace('TeamOne.saveTheOrder(name: "walk-in")', 'TeamOne.saveOrder(name: "walk-in")')), 'K210', /The library TeamOne has no function 'saveOrder'\. Did you mean 'saveTheOrder'/);
  hit('a function that the service of a library does not have', withSite(SITE0.replace('TeamOne.Mailer.send(', 'TeamOne.Mailer.sent(')), 'K211', /TeamOne\.Mailer has no function 'sent'/);
  hit('a service that the library does not have', withSite(SITE0.replace('TeamOne.Mailer.send(', 'TeamOne.Mailman.send(')), 'K210', /The library TeamOne has no service or table 'Mailman'/);
  hit('a value that the library does not have', withSite(SITE0.replace('TeamOne.featured', 'TeamOne.feature')), 'K110', /The library TeamOne has nothing named 'feature'\. Did you mean 'featured'/);
  hit('a value of a call is checked as in the project', withSite(SITE0.replace('TeamOne.saveTheOrder(name: "walk-in")', 'TeamOne.saveTheOrder(who: "walk-in")')), 'K101');
  hit('the server boundary holds for a library', withSite(SITE0.replace('on pause() => "stop the hands"', 'on pause() => TeamOne.Mailer.send(to: "a@example.com", subject: "s", body: "b")')), 'K213');
  const inLib = K.analyze({ 'team.kav': 'library TeamOne\nwebpart A() { webpart("a small thing") }\nwebpart B() { TeamOne.A() }\n' });
  d = all(inLib).find(x => x.code === 'K108');
  ok(!!d && /Inside the library TeamOne its own things are written without the name/.test(d.msg) && !!d.fix && /webpart B\(\) \{ A\(\) \}/.test(applyFix(inLib.files['team.kav'].text, d.fix)), 'inside a library its own things are written without its name, and the fix takes the name off' + (d ? '' : ' -> ' + said(inLib)));

  // ---- what the faults that were put in on purpose showed was not covered
  hit('a library with the name of the ready-made library', K.analyze({ 'x.kav': 'library WebpartsCommon "mine"\nwebpart A() { webpart("a small thing") }\n' }), 'K021', /is the name of the library of ready-made webparts/);
  hit('an import line that names no folder', withSite(SITE0.replace(I, 'import TeamOne from ""')), 'K072', /Say which folder holds the library/);
  hit('a folder with no Kavana files in it', K.analyze({ 'site.kav': SITE0 }, null, { '|libraries/TeamOne': { id: 'X1', files: {} } }), 'K072', /holds no Kavana files/);
  hit('a library that the project does not import, in a type', withSite(SITE0.replace('var breads: TeamOne.Product[]', 'var breads: Design.Product[]')), 'K108', /Unknown library 'Design'/);
  hit('a full path that is not there: nobody says from where it is counted', withSite(SITE0.replace(I, 'import TeamOne from "C:/libs/TeamOne"')), 'K072', /^The folder "C:\/libs\/TeamOne" was not found\.$/);
  hit('a folder counted from the project that is not there: the tool says from where it is counted', withSite(SITE0.replace(I, 'import TeamOne from "libraries/Nope"')), 'K072', /^The folder "libraries\/Nope" was not found\. It is counted from the folder of the project\.$/);
  hit('in one map of files the folder "." is the project itself', withSite(SITE0.replace(I, 'import TeamOne from "."')), 'K079', /The folder "\." is the project itself/);
  const own2 = K.analyze({ 'team.kav': 'library TeamOne\n\nvar picks: text[] = ["a"]\n\nfunction ping() {\n    "write the time into the log"\n}\n\nfunction both() {\n    TeamOne.ping()\n}\n\nwebpart List(items: text[]) {\n    webpart("a list of short texts")\n}\n\nwebpart C() {\n    List(items: TeamOne.picks)\n}\n' });
  const own2d = all(own2, 'error').filter(x => x.code === 'K108' && /Inside the library TeamOne its own things are written without the name/.test(x.msg));
  ok(own2d.length === 2 && all(own2, 'error').length === 2 && own2d.every(x => !!x.fix), 'and so are its own functions and its own values, in a call and in a value: ' + said(own2, 'error'));
  const hidden = withSite(SITE0 + '\nwebpart Hider() {\n    var TeamOne = Clock()\n    var button = webpart("a button")\n    when "the button is pressed" => TeamOne.pause()\n    return button\n}\n');
  ok(all(hidden, 'error').length === 1 && all(hidden, 'error')[0].code === 'K020' && /'TeamOne' is already the name of a library that is imported here/.test(all(hidden, 'error')[0].msg), 'inside a webpart, a name that is the name of an imported library is an error, and it is the only one (in an earlier draft such a name hid the library): ' + said(hidden, 'error'));
  const lost = withSite(I + '\nimport Design from "libraries/Nope"\n' + SITE0.replace(I, '').replace('Clock()\n', 'Clock()\n        Ribbon()\n'));
  d = all(lost, 'error').find(x => x.code === 'K100');
  ok(all(lost, 'error').length === 2 && !!d && /Unknown webpart 'Ribbon'\./.test(d.msg) && !/Design/.test(d.msg), 'the names of a library whose import line failed are not offered: ' + said(lost, 'error'));
  ok(!all(A).some(x => x.code === 'K500' && A.files[x.file].scope), 'nothing in a library that a project imports is "never used"' + all(A).filter(x => x.code === 'K500').map(x => ' -> ' + x.file + ' ' + x.msg).join(''));
  // what a project does not use of a library is not on its map, and brings it no ready-made webpart
  const LIBMAP = folder({ 'site.kav': 'import Kit from "kit"\n\n@vue @python @tailwind\nwebsite Small {\n    page Home at "/" {\n        Kit.Hello()\n    }\n}\n',
    'kit/kit.kav': 'library Kit "A few things."\n\n@sqlite\ndatabase Shed {\n    table Things "What is kept." {\n        name: text\n    }\n}\n\nwebpart Hello() {\n    webpart("says hello to the visitor")\n}\n\nwebpart Wide() {\n    WebpartsCommon.Gallery(images: [])\n}\n\n@provider("Resend")\nservice Post "Sends letters." {\n    function send(to: email) {\n        "send one letter"\n    }\n}\n\nfunction idle() {\n    "do nothing"\n}\n' });
  const mapIds = K.buildMap(LIBMAP).nodes.map(n => n.id);
  ok(all(LIBMAP, 'error').length === 0 && mapIds.indexOf('service:Kit.Post') < 0 && mapIds.indexOf('function:Kit.idle') < 0 && mapIds.indexOf('page:Home') >= 0, 'the map of a project holds nothing that it does not use of a library: ' + mapIds.join(', ') + said(LIBMAP, 'error'));
  ok(!(LIBMAP.units.find(u => u.id === 'site') || { clauses: [{ key: 'WebpartsCommon.Gallery' }] }).clauses.some(c => c.key === 'WebpartsCommon.Gallery'), 'and a ready-made webpart that only an unused webpart of the library places is no clause of the site');
  ok(!K.entryPoints(LIBMAP).some(e => /Kit\./.test(e.title)) && !/database/.test(K.briefFor(LIBMAP.units.find(u => u.id === 'page:Home'), LIBMAP, null).split('\n').find(l => /^built in/.test(l)) || 'database'),
    'nor is an unused service of the library an entry point, nor an unused database of it the database of the project: ' + K.entryPoints(LIBMAP).map(e => e.title).join(', '));

  // ---- a library does not know the pages of the project that imports it, and a project gets no page of a library
  const DOOR = 'webpart Door() {\n    WebpartsCommon.Button(label: "Stock", target: Stock)\n}\n\n';
  const pageInLib = folder({ 'site.kav': 'import Shop from "shop"\n\n@vue @python @tailwind\nwebsite Corner {\n    page Home at "/" { Shop.Door() }\n    page Stock at "/stock" { Shop.Door() }\n}\n',
    'shop/shop.kav': 'library Shop "The parts of the shop."\n\n@vue @python @tailwind\nwebsite ShopSite {\n    page Home at "/" { Door() }\n    page Stock at "/stock" { Door() }\n}\n\n' + DOOR });
  d = all(pageInLib, 'error')[0];
  ok(all(pageInLib, 'error').length === 1 && d.code === 'K110' && d.file === 'shop/shop.kav' && /'Stock' is a page of the site of the library Shop/.test(d.msg) && /gets what the library declares, and not its site and its pages/.test(d.msg),
    'a webpart of a library that names a page of its own site cannot be used by a project that imports it, and the tool says why: ' + said(pageInLib, 'error'));
  const noSite = folder({ 'site.kav': 'import Shop from "shop"\n\n@vue @python @tailwind\nwebsite Corner {\n    page Home at "/" { Shop.Door() }\n    page Stock at "/stock" { Shop.Door() }\n}\n', 'shop/shop.kav': 'library Shop "The parts of the shop."\n\n' + DOOR });
  d = all(noSite, 'error')[0];
  ok(all(noSite, 'error').length === 1 && d.code === 'K110' && d.file === 'shop/shop.kav' && /Unknown name 'Stock'\./.test(d.msg), 'and a library never sees the pages of the project that imports it: ' + said(noSite, 'error'));
  const doorAlone = K.analyze({ 'shop.kav': 'library Shop "The parts of the shop."\n\n@vue @python @tailwind\nwebsite ShopSite {\n    page Home at "/" { Door() }\n    page Stock at "/stock" { Door() }\n}\n\n' + DOOR });
  ok(all(doorAlone, 'error').length === 0, 'in its own folder that webpart is fine' + (all(doorAlone, 'error').length ? ' -> ' + said(doorAlone, 'error') : ''));

  // ---- a library alone, in its own folder
  const alone = K.analyze({ 'design.kav': DESIGN });
  ok(all(alone, 'error').length === 0 && all(alone, 'warning').length === 0 && all(alone, 'hint').length === 0 && alone.library && alone.library.name === 'Design' && alone.units.map(u => u.id).join() === 'webpart:Badge,webpart:Ribbon',
    'a library is checked alone in its folder: no site is asked of it, and nothing in it is "never used"' + (all(alone).filter(x => x.sev !== 'info').length ? ' -> ' + said(alone) : ''));

  // a library has no site of its own, so it cannot be the one that chooses the server: the project that imports it does
  const SERVER_SIDE = 'library Office "What the office shares."\n\ndata Lead {\n    name: text\n}\n\n@sqlite\ndatabase OfficeData {\n    table Leads "Everyone who wrote to the office." {\n        name: text "The full name."\n    }\n}\n\n@provider("Resend")\nservice Mailer "Sends the emails of the office." {\n    function send(to: email) {\n        human: "send one email", intent: "Send one email to the address given."\n    }\n}\n\nfunction keep(lead: Lead) {\n    Leads.add(lead)\n    Mailer.send(to: "office@example.com")\n}\n';
  const officeAlone = K.analyze({ 'office.kav': SERVER_SIDE });
  ok(all(officeAlone, 'error').length === 0 && all(officeAlone, 'warning').length === 0,
    'a library alone that holds a service, a function and a database is not asked for a server: it has no site to choose one' + (all(officeAlone).filter(x => x.sev !== 'info').length ? ' -> ' + said(officeAlone) : ''));
  const officeStatic = folder({ 'site.kav': 'import Office from "office"\n\n@vue @static\nwebsite Corner {\n    page Home at "/" { WebpartsCommon.Form(collects: Office.Lead, callbacks: [Office.keep]) }\n}\n', 'office/office.kav': SERVER_SIDE });
  ok(all(officeStatic, 'warning').filter(x => x.code === 'K400').length >= 1 && all(officeStatic, 'warning').filter(x => x.code === 'K400').every(x => x.file === 'office/office.kav'),
    'and in a project with no server that uses them, the tool still says that they need one: ' + all(officeStatic, 'warning').filter(x => x.code === 'K400').map(x => x.msg).slice(0, 1).join(''));

  // ---- a project with a site that is also a library
  const SHOP ='library Shop "The parts of the shop."\n\n@vue @python @tailwind\nwebsite ShopSite {\n    page Home at "/" { Hello() }\n    page Stock at "/stock" { Hello() }\n}\n\nwebpart Hello() {\n    webpart("says hello to the visitor")\n}\n';
  const takes = folder({ 'site.kav': 'import Shop from "shop"\n\n@vue @python @tailwind\nwebsite Corner {\n    page Home at "/" { Shop.Hello() }\n}\n', 'shop/shop.kav': SHOP });
  ok(all(takes, 'error').length === 0 && Array.from(takes.pages.keys()).join() === 'Home' && takes.website.node.name === 'Corner' && takes.units.map(u => u.id).join() === 'site,page:Home,webpart:Shop.Hello',
    'whoever imports a project that is also a library gets what it declares, and not its site and its pages' + (all(takes, 'error').length ? ' -> ' + said(takes, 'error') : '   units: ' + takes.units.map(u => u.id).join()));
  const shopAlone = K.analyze({ 'shop.kav': SHOP });
  ok(all(shopAlone, 'error').length === 0 && shopAlone.pages.size === 2 && shopAlone.library.name === 'Shop', 'and in its own folder it is a project like any other');

  // ---- robustness: every prefix of the library and of the site analyzes without throwing
  let n = 0, threw = null;
  for (const f of ['site.kav', T, S]) {
    for (let i = 0; i <= ALL[f].length && !threw; i += 7) {
      try { const B = folder(Object.assign({}, ALL, { [f]: ALL[f].slice(0, i) })); K.entryPoints(B); K.buildMap(B); B.units.forEach(u => K.briefFor(u, B, null)); K.computePlan(B, null); n++; }
      catch (e) { threw = f + ' prefix ' + i + ': ' + e.stack.split('\n').slice(0, 3).join(' | '); }
    }
  }
  ok(!threw, 'every prefix of the files of a project with libraries analyzes without throwing (' + n + ' prefixes)' + (threw ? ' -> ' + threw : ''));
}

console.log('\n=== 0.1: a note is for the people who read the source');
{
  // a note above everything that takes a decorator
  const noted = (n) => {
    const N = (k, pad) => n ? (pad || '') + '@note("' + n + ' ' + k + '")\n' : '';
    return N('library') + 'library Shop "A shop that others may import."\n\n' + N('import') + 'import Kit from "kit"\n\n' +
      N('website') + '@vue @python @tailwind\nwebsite Shop {\n' + N('page', '    ') + '    page Home at "/" {\n        Box()\n        Kit.Hello()\n        WebpartsCommon.Button(label: "Ping", onClick: ping)\n    }\n}\n\n' +
      N('webpart') + 'webpart Box() implements I_Pausable {\n    var face = webpart("a box with a face")\n    on pause() => "stop the face"\n    return face\n}\n\n' +
      N('interface') + 'interface I_Pausable "Something that can be paused." {\n    pause()\n}\n\n' +
      N('data') + 'data Product {\n    name: text\n}\n\n' +
      N('role') + 'role Admin "Whoever runs the shop."\n\n' +
      N('var') + 'var picks: Product[] = [ { name: "Rye" } ]\n\n' +
      N('service') + '@provider("Resend")\nservice Mailer "Sends the emails." {\n    function send(to: email) {\n        "send one email"\n    }\n}\n\n' +
      N('database') + '@sqlite\ndatabase Store {\n    table Orders "The orders." {\n        name: text\n    }\n}\n\n' +
      N('function') + 'function ping() {\n    Orders.add(name: "x")\n    Mailer.send(to: "a@example.com")\n}\n';
  };
  const KIT = (n) => 'library Kit "A few things."\n\n' + (n ? '@note("' + n + ' kit")\n' : '') + 'webpart Hello() {\n    webpart("says hello to the visitor")\n}\n';
  const make = (n) => K.analyzeFolder({ 'site.kav': noted(n), 'kit/kit.kav': KIT(n) });
  const A0 = make(''), A1 = make('ZEBRA'), A2 = make('OKAPI in other words');
  const loud = (A) => A.order.reduce((a, f) => a.concat(A.files[f].diags.filter(d => d.sev === 'error' || d.sev === 'warning').map(d => f + ' ' + d.code + ' ' + d.msg)), []).join(' | ');
  const count = (A) => A.order.reduce((n, f) => n + (A.files[f].text.match(/@note\(/g) || []).length, 0);
  ok(!loud(A0) && !loud(A1) && count(A0) === 0 && count(A1) === 13, 'a note may stand above every declaration that takes a decorator, in a project and in a library: ' + count(A1) + ' notes' + (loud(A1) ? ' -> ' + loud(A1) : ''));
  const print = (A) => A.units.map(u => u.id + ' ' + u.hash + ' ' + u.sourceHash + ' ' + u.contract + ' ' + u.clauses.map(c => c.key + '=' + c.hash).join(',')).join('\n');
  const moved = (A, B) => { const a = print(A).split('\n'), b = print(B).split('\n'); return a.filter((l, i) => l !== b[i]).map(l => l.split(' ')[0]).join(', '); };
  ok(A0.units.length > 10 && print(A0) === print(A1) && print(A1) === print(A2), 'a note is part of no clause: adding one or editing one moves no fingerprint' + (print(A0) === print(A1) ? '' : '   MOVED: ' + moved(A0, A1)));
  ok(K.projectFingerprint(A0) === K.projectFingerprint(A1), 'so a review that passed stays valid');
  const plan = K.computePlan(A1, K.snapshotOf(A0));
  ok(plan.items.length === 0 && plan.ripple.length === 0, 'and nothing is built again: ' + plan.items.map(i => i.id + ' ' + i.change).join(', '));
  const carries = A1.units.filter(u => /ZEBRA/.test(K.briefFor(u, A1, null))).map(u => u.id);
  ok(carries.length === 0, 'no brief carries a note' + (carries.length ? '   IN THE BRIEF OF: ' + carries.join(', ') : ''));
  const req = K.reviewRequest(A1, null, {}, false, null);
  const blank = (t) => t.replace(/@note\("[^"]*"\)/g, m => ' '.repeat(m.length)).replace(/\s+$/, '');
  ok(!/ZEBRA/.test(req) && req.includes('\n===== site.kav =====\n' + blank(noted('ZEBRA')) + '\n') && req.includes('(the library Kit)\n' + blank(KIT('ZEBRA'))),
    'the request of the review shows the source with every note blanked out, so each line keeps its number' + (/ZEBRA/.test(req) ? '   THE REQUEST HOLDS: ' + (req.match(/ZEBRA \w+/g) || []).join(', ') : ''));
  const spec = (A1.refs.find(r => r.kind === 'decorator' && r.name === 'note') || {}).data || {};
  ok(/for the people who read the source/.test(spec.doc) && /to no agent/.test(spec.doc) && /changes nothing in a build/.test(spec.doc) && !/builder|hint/.test(spec.doc + ' ' + spec.label), 'and the catalog says what a note is: ' + spec.label + ': ' + spec.doc);
}

console.log('\n=== 0.1: nothing is built for a role, and a page with sign-in is not built yet');
{
  const S = K.SAMPLES.studio.files, REV = K.SAMPLES.studio.review;
  const A = K.analyze(S);
  const warns = (X) => X.order.reduce((a, f) => a.concat(X.files[f].diags.filter(d => d.sev === 'warning').map(d => Object.assign({ file: f }, d))), []);
  const w = warns(A);
  ok(w.length === 1 && w[0].code === 'K402' && /'Admin'/.test(w[0].msg) && /sign-in is not built yet/.test(w[0].msg) && /checked and reviewed/.test(w[0].msg) && /cannot be built/.test(w[0].msg),
    'a page with @auth is a warning that says what Kavana does and does not do: ' + w.map(d => d.code + ' ' + d.msg).join(' | '));
  ok(w.length === 1 && S[w[0].file].slice(w[0].s, w[0].e) === '@auth(Owner)', 'the warning stands on the decorator: ' + (w[0] ? JSON.stringify(S[w[0].file].slice(w[0].s, w[0].e)) : ''));
  const alone = K.analyze(Object.assign({}, S, { 'site.kav': S['site.kav'].replace('@auth(Owner)', '@auth') }));
  ok(warns(alone).filter(d => d.code === 'K402').length === 1, 'and so with @auth alone');
  ok(K.signInPages && K.signInPages(A).map(p => p.name).join(',') === 'Admin' && K.signInPages(A)[0].role === 'Owner' && K.signInPages(K.analyze(K.SAMPLES.banana.files)).length === 0, 'the tool can say which pages ask for sign-in');
  ok(warns(K.analyze(K.SAMPLES.banana.files)).length === 0, 'a project without such a page gets no such warning');

  // a role: a unit for the check, the review, the list of entry points and the map. Nothing is built for it.
  const role = A.units.find(u => u.id === 'role:Owner');
  ok(!!role && K.isBuilt && !K.isBuilt(role) && A.units.filter(u => !K.isBuilt(u)).length === 1, 'a role is a unit, and the one kind of unit for which nothing is built');
  const first = K.computePlan(A, null);
  ok(!first.items.some(i => /^role:/.test(i.id)) && first.total === A.units.length - 1, 'a first plan has no line for a role: ' + first.items.length + ' of ' + A.units.length + ' units');
  ok(!/role:Owner/.test(K.workOrder(first, A, REV).split('\n').filter(l => /^## /.test(l)).join('\n')), 'and so the work order');
  const built = K.snapshotOf(A);
  ok(!Object.keys(built.units).some(id => /^role:/.test(id)), 'what is recorded as built holds no role');
  const said = K.analyze(Object.assign({}, S, { 'site.kav': S['site.kav'].replace('role Owner "The owner of the studio."', 'role Owner "Whoever holds the keys."') }));
  let p = K.computePlan(said, built);
  ok(said.units.find(u => u.id === 'role:Owner').hash !== role.hash && p.items.length === 0 && p.ripple.length === 0, 'a new sentence for a role changes the source, and gives nothing to build');
  const gone = K.analyze(Object.assign({}, S, { 'site.kav': S['site.kav'].replace('role Owner "The owner of the studio."\n', '').replace('@auth(Owner)', '@auth') }));
  p = K.computePlan(gone, built);
  ok(!p.items.some(i => /^role:/.test(i.id)) && p.items.some(i => i.id === 'page:Admin' && i.change === 'changed'), 'a role that is taken away is no line of a plan: the page that named it is the change');
  // a record of an earlier build that does hold a role is read without a word about it
  const older = K.snapshotOf(A); older.units['role:Owner'] = { hash: role.hash, contract: role.contract, label: role.label, clauses: {} };
  ok(K.computePlan(A, older).items.length === 0, 'and a record that still holds a role asks for nothing');
  const b = K.briefFor(role, A, REV);
  ok(/^# BRIEF · role:Owner\nkind +role\n/.test(b) && /\nsays +The owner of the studio\.\n/.test(b) && /Nothing is built for a role/.test(b) && /page:Admin/.test(b) && !/undefined/.test(b) && !/\nbuilder /.test(b),
    'the brief of a role, when asked for, gives its kind, its sentence and the pages that name it, and no builder:\n' + b.split('\n').map(l => '      | ' + l).join('\n'));
  ok(!/# BRIEF · role:/.test(K.fullPrompt(A, REV)) && /# BRIEF · page:Admin/.test(K.fullPrompt(A, REV)), 'the full prompt holds no brief of a role');
  ok(K.entryPointsText(A).includes('with the role Owner') && K.buildMap(A).nodes.some(n => /role Owner/.test(n.detail || n.label || '') || /Owner/.test(JSON.stringify(n))), 'and the role stays in the list of entry points and in the map');
}

console.log('\n=== 0.1: the marks of a merge conflict are one error, and nobody chooses for the user');
{
  // Decision 7 holds in every project: where two versions of a description meet, the user is shown both. The check
  // says so itself, because the main agent is told to fix what the check reports.
  const B = K.SAMPLES.banana.files;
  const errs = (A) => A.order.reduce((a, f) => a.concat(A.files[f].diags.filter(d => d.sev === 'error').map(d => Object.assign({ file: f }, d))), []);
  const OURS = '        agent:  "From a small hop up to almost the top of the stage."\n';
  const both = B['banana.kav'].replace(OURS, '<<<<<<< HEAD\n' + OURS + '=======\n        agent:  "The jump takes 400 ms."\n>>>>>>> their-branch\n');
  let e = errs(K.analyze(Object.assign({}, B, { 'banana.kav': both })));
  ok(e.length === 1 && e[0].code === 'K002' && e[0].file === 'banana.kav' && /marks of a merge conflict/.test(e[0].msg) && /Which version stays is for the user to say, and for nobody else/.test(e[0].msg) && /shows the user both versions and asks/.test(e[0].msg) && both.slice(e[0].s, e[0].e) === '<<<<<<< HEAD',
    'two versions of an agent line that meet in a file are one error, on the first mark: ' + e.map(d => d.code + ' ' + d.msg).join(' | '));
  const crlf = both.replace(/\n/g, '\r\n');
  e = errs(K.analyze(Object.assign({}, B, { 'banana.kav': crlf })));
  ok(e.length === 1 && e[0].code === 'K002' && crlf.slice(e[0].s, e[0].e) === '<<<<<<< HEAD', 'and so in a file whose lines end with CRLF: ' + e.map(d => d.code).join(','));
  // what follows from the two versions is not reported: nothing is known about the file until the user has chosen
  const twice = B['banana.kav'] + '\n<<<<<<< HEAD\nwebpart Extra() { webpart("one") }\n=======\nwebpart Extra() { webpart("two") }\n>>>>>>> their-branch\n';
  e = errs(K.analyze(Object.assign({}, B, { 'banana.kav': twice })));
  ok(e.length === 1 && e[0].code === 'K002', 'a thing that both versions declare is not reported as declared twice: ' + e.map(d => d.code).join(','));
  // half of the marks is not a conflict: an error of the file like any other
  e = errs(K.analyze(Object.assign({}, B, { 'banana.kav': B['banana.kav'] + '\n<<<<<<< HEAD\n' })));
  ok(e.length >= 1 && e.every(d => d.code === 'K001'), 'an opening mark alone is unexpected text, as before: ' + e.map(d => d.code).join(','));
  // text that only looks like a mark is left alone
  const inText = B['banana.kav'].replace('"jump! longer press, higher jump"', '"jump! <<<<<<< longer press ======= higher jump"');
  ok(errs(K.analyze(Object.assign({}, B, { 'banana.kav': inText }))).length === 0, 'the same signs inside a text are words like any other');
  // a decisions file
  const SEAT = 'website S {\n    page H at "/" {\n        webpart({\n            human:  "a seating plan of the hall",\n            intent: "A plan of the hall that shows every table.",\n            agent:  decisions("Seating.decisions.md")\n        })\n    }\n}\n';
  const A = K.analyze({ 'site.kav': SEAT }, { 'Seating.decisions.md': 'Round tables of eight.\n<<<<<<< HEAD\nThe stage is at the top.\n=======\nThe stage is at the bottom.\n>>>>>>> theirs\n' });
  e = errs(A);
  const got = K.agentLines(A.words[0].node);
  ok(e.length === 1 && e[0].code === 'K002' && e[0].file === 'site.kav' && /Seating\.decisions\.md/.test(e[0].msg) && /Which version stays is for the user to say, and for nobody else/.test(e[0].msg)
    && JSON.stringify(got) === JSON.stringify(['Round tables of eight.', 'The stage is at the top.', 'The stage is at the bottom.']),
    'a decisions file that holds such marks is the same error, on the line that names the file, and the marks are not read as decisions: ' + e.map(d => d.code + ' ' + d.msg).join(' | ') + ' ' + JSON.stringify(got));
  // a line of equal signs in a file without the other marks is left as it is
  const A7 = K.analyze({ 'site.kav': SEAT }, { 'Seating.decisions.md': 'Round tables of eight.\n=======\n' });
  ok(errs(A7).length === 0 && K.agentLines(A7.words[0].node).length === 2, 'a line of equal signs alone is not a mark');
}

console.log('\n=== 0.1: text between quotes, and the human line of a description that the tool writes anew');
{
  // ט31. In a text between quotes \" is a quote, \\ is a backslash and \n is a new line. A backslash before any
  // other character stays a backslash. And where the tool writes a description anew, the human line keeps its text
  // exactly as it stands in the file, quotes and all: it is never written anew from its value.
  const BS = '\\', TAB = '\t';
  const val = (src) => { const t = K.lex(src).toks.find((x) => x.t === 'str'); return t ? t.val : null; };
  ok(val('"show ' + BS + 'd+ in C:' + BS + 'temp' + BS + 'report"') === 'show ' + BS + 'd+ in C:' + BS + 'temp' + BS + 'report', 'a backslash before another character stays a backslash: \\d+ and C:\\temp\\report are read as they are written');
  ok(val('"say ' + BS + '"hi' + BS + '" and ' + BS + BS + ' here"') === 'say "hi" and ' + BS + ' here', '\\" is a quote, and \\\\ is a backslash');
  ok(val('"one' + BS + 'ntwo"') === 'one\ntwo', '\\n is a new line');
  ok(val('"a' + BS + BS + 'n"') === 'a' + BS + 'n', 'and \\\\n is a backslash and the letter n');
  ok(val('"ends with one' + BS + BS + '"') === 'ends with one' + BS, 'a text may end with a backslash, written \\\\');
  ok(val('import One from "..' + BS + 'libs' + BS + 'new"') === '..' + BS + 'libs' + BS + 'new', 'the folder of an import line is still read as it is written');

  const HUMANS = [
    ['a backslash before a letter', '"show digits like ' + BS + 'd+ and the folder C:' + BS + 'temp' + BS + 'report"'],
    ['an escaped quote and an escaped backslash', '"say ' + BS + '"hi' + BS + '" and a real backslash ' + BS + BS + ' here"'],
    ['a tab', '"left' + TAB + 'right"'],
    ['a text of several lines', '"""\n        line one\n          line two, indented\n    """'],
    ['letters that are not Latin', '"כפתור אדום גדול — עם מקף ארוך"']
  ];
  const file = (raws) => '@vue @python @tailwind\nwebsite W {\n    page Home at "/" {\n' + raws.map((r, i) => '        P' + i + '()').join('\n') + '\n    }\n}\n' + raws.map((r, i) => '\nwebpart P' + i + '() {\n    webpart(' + r + ')\n}\n').join('');
  const apply = (files, edits) => {
    const f = Object.assign({}, files);
    edits.slice().sort((a, b) => b.s - a.s).forEach((ed) => { f[ed.file] = f[ed.file].slice(0, ed.s) + ed.text + f[ed.file].slice(ed.e); });
    return f;
  };
  const humans = (A) => A.words.slice().sort((a, b) => a.node.s - b.node.s).map((w) => w.node.human ? w.node.human.value : null);
  const F = { 'site.kav': file(HUMANS.map((h) => h[1])) };
  const A = K.analyze(F);
  const before = humans(A);
  ok(count(A, 'error') === 0 && before[0] === 'show digits like ' + BS + 'd+ and the folder C:' + BS + 'temp' + BS + 'report' && before[2] === 'left' + TAB + 'right' && before[3] === 'line one\n  line two, indented', 'the five human lines are read: ' + JSON.stringify(before[0]).slice(0, 60));
  const pend = K.pendingDescriptions(A);
  const answer = (A0, descs, more) => Object.assign({ source: K.projectFingerprint(A0), verdict: 'ready', summary: 's', descriptions: descs, findings: [], units: {} }, more || {});
  const res1 = K.applyReviewAnswer(A, answer(A, pend.map((d, i) => ({ id: d.id, intent: 'Intent ' + i + '.', agent: ['Decision ' + i + '.'] }))), '2026-12-14');
  let res = res1;
  const F2 = apply(F, res.edits); const A2 = K.analyze(F2);
  HUMANS.forEach((h, i) => {
    ok(F2['site.kav'].includes('    webpart({\n        human:  ' + h[1] + ',\n        intent: "Intent ' + i + '.",\n        agent:  "Decision ' + i + '."\n    })'), 'a short description becomes three lines, and its human line stands as it was written: ' + h[0]);
  });
  ok(count(A2, 'error') === 0 && JSON.stringify(humans(A2)) === JSON.stringify(before) && A2.words.every((w) => w.state === 'ok'), 'and every human line still says what it said');

  // the reviewer answers "unclear"
  res = K.applyReviewAnswer(A, answer(A, [{ id: pend[0].id, unclear: 'Which digits?' }, { id: pend[3].id, unclear: 'Which lines?' }]), '2026-12-14');
  const F3 = apply(F, res.edits);
  ok(F3['site.kav'].includes('human:   ' + HUMANS[0][1] + ',\n        unclear: "Which digits?"\n') && F3['site.kav'].includes('human:   ' + HUMANS[3][1] + ',\n        unclear: "Which lines?"\n') && JSON.stringify(humans(K.analyze(F3))) === JSON.stringify(before), 'an unclear line is written under the human line as it stands in the file');

  // a decision of a builder that replaces the agent lines, and one that is taken out
  let r = K.decisionSetEdit(A2, 'webpart:P0/webpart:1', ['One line.', 'Another line.']);
  let F4 = apply(F2, [r.edit]);
  ok(!r.error && F4['site.kav'].includes('human:  ' + HUMANS[0][1] + ',\n        intent: "Intent 0.",\n        agent:  "One line.",\n        agent:  "Another line."\n    })'), 'agent lines that are given anew: the human line stands as it was written');
  r = K.decisionSetEdit(A2, 'webpart:P3/webpart:1', ['One line.']);
  F4 = apply(F2, [r.edit]);
  ok(!r.error && F4['site.kav'].includes('human:  ' + HUMANS[3][1] + ',\n        intent: "Intent 3.",\n        agent:  "One line."\n    })') && JSON.stringify(humans(K.analyze(F4))) === JSON.stringify(before), 'also a human line of several lines');
  r = K.decisionDropEdit(A2, 'webpart:P2/webpart:1', 'Decision 2.');
  F4 = apply(F2, [r.edit]);
  ok(!r.error && F4['site.kav'].includes('human:  ' + HUMANS[2][1] + ',\n        intent: "Intent 2.",\n        agent:  ""\n    })') && F4['site.kav'].includes('left' + TAB + 'right'), 'an agent line that is taken out: the tab of the human line is still a tab');

  // a later review that gives the agent lines of a reviewed description anew
  const R0 = K.stampReview(A2, res1.review);
  const revd = K.reviewedDescriptions(A2, R0, true);
  const e1 = revd.find((d) => d.address === 'webpart:P0/webpart:1');
  res = K.applyReviewAnswer(A2, answer(A2, [{ id: e1 ? e1.id : 'none', agent: ['Said anew.'] }], { about: 'project' }), '2026-12-14', R0, {}, true);
  F4 = apply(F2, res.edits || []);
  ok(!res.error && F4['site.kav'].includes('human:  ' + HUMANS[0][1] + ',\n        intent: "Intent 0.",\n        agent:  "Said anew."\n    })'), 'a review that gives the agent lines of a reviewed description anew: the human line stands as it was written' + (res.error ? ' -> ' + res.error : ''));

  // three lines that a person wrote in an order of their own: the human line is found wherever it stands
  const ODD = '@vue @python @tailwind\nwebsite W {\n    page Home at "/" {\n        Q()\n    }\n}\n\nwebpart Q() {\n    webpart({ intent: "An odd one.", human:"odd ' + BS + 'd spacing" , agent: "x" })\n}\n';
  const AO = K.analyze({ 'site.kav': ODD });
  r = K.decisionSetEdit(AO, 'webpart:Q/webpart:1', ['y']);
  const FO = r.edit ? apply({ 'site.kav': ODD }, [r.edit]) : { 'site.kav': '' };
  ok(!r.error && FO['site.kav'].includes('    webpart({\n        human:  "odd ' + BS + 'd spacing",\n        intent: "An odd one.",\n        agent:  "y"\n    })'), 'three lines that a person wrote in another order are written in the usual order, around the human line as it stands' + (r.error ? ' -> ' + r.error : ''));
  // the part of the edit that is copied from the file is marked, so that whoever writes the file leaves it alone
  ok(!!r.edit && Array.isArray(r.edit.keep) && r.edit.text.slice(r.edit.keep[0], r.edit.keep[1]) === '"odd ' + BS + 'd spacing"', 'the edit says which part of it is the human line as it stands in the file');
}

console.log('\n=== 0.1: a file that is not UTF-8 is one error, and how the lines of a file end');
{
  const errs = (A) => { const out = []; A.order.forEach((f) => A.files[f].diags.forEach((d) => { if (d.sev === 'error') out.push(Object.assign({ file: f }, d)); })); return out; };
  const SITE = '@vue @python @tailwind\nwebsite W {\n    page Home at "/" {\n        Mine()\n    }\n}\n';
  const MINE = 'webpart Mine() {\n    webpart({\n        human:  "mine",\n        intent: "Mine.",\n        agent:  decisions("Mine.decisions.md")\n    })\n}\n';
  let e = errs(K.analyze({ 'site.kav': SITE, 'mine.kav': MINE }, { 'Mine.decisions.md': 'It is square.\n' }));
  ok(e.length === 0, 'the small project is in order');
  // a file of the project
  e = errs(K.analyze({ 'site.kav': SITE, 'mine.kav': '' }, {}, {}, { 'mine.kav': 'it is saved as UTF-16' }));
  ok(e.length === 1 && e[0].code === 'K003' && e[0].file === 'mine.kav' && e[0].s === 0 && /^The file mine\.kav is not saved as UTF-8 \(it is saved as UTF-16\)/.test(e[0].msg) && /Save it as UTF-8/.test(e[0].msg) && /writes nothing into a file that it cannot read/.test(e[0].msg), 'a file of the project that could not be read is one error, at its start, and nothing that it declares is reported as missing: ' + e.map((d) => d.code).join(','));
  // a decisions file
  let A = K.analyze({ 'site.kav': SITE, 'mine.kav': MINE }, {}, {}, { 'Mine.decisions.md': 'it holds bytes that are not UTF-8' });
  e = errs(A);
  ok(e.length === 1 && e[0].code === 'K003' && e[0].file === 'mine.kav' && /^The decisions file Mine\.decisions\.md is not saved as UTF-8/.test(e[0].msg), 'a decisions file that could not be read is the same error, at the description that names it, and not "was not found": ' + e.map((d) => d.code).join(','));
  const r = K.decisionEdit(A, 'webpart:Mine/webpart:1', 'It is red.');
  ok(!!r.error && !r.edit && /not saved as UTF-8/.test(r.error), 'and no decision is added to it: ' + r.error);
  // a file of a library
  const USE = 'import One from "lib"\n\n@vue @python @tailwind\nwebsite W {\n    page Home at "/" {\n        One.Cards()\n    }\n}\n';
  const libs = { '|lib': { id: 'lib', files: { 'lib/one.kav': '', 'lib/two.kav': 'webpart Other() {\n    webpart("other")\n}\n' } } };
  A = K.analyze({ 'site.kav': USE }, {}, libs, { 'lib/one.kav': 'it looks like UTF-16' });
  e = errs(A);
  ok(e.length === 1 && e[0].code === 'K003' && e[0].file === 'site.kav' && USE.slice(e[0].s, e[0].e) === '"lib"' && /^The file lib\/one\.kav, of the library in the folder "lib", is not saved as UTF-8 \(it looks like UTF-16\)/.test(e[0].msg), 'a file of a library that could not be read is the same error, on the import line, and not "holds no library line": ' + e.map((d) => d.code + ' ' + d.msg.slice(0, 60)).join(' | '));
  ok(!A.libs.One && !A.files['lib/two.kav'], 'and no file of that library is taken in');
  // the lines of a file
  ok(K.lineEndOf('a\r\nb\r\nc\n') === '\r\n' && K.lineEndOf('a\nb\nc\r\n') === '\n' && K.lineEndOf('a\r\nb\n') === '\n' && K.lineEndOf('one line') === '\n' && K.lineEndOf('') === '\n', 'the lines of a file end with CRLF when most of them do, and with LF otherwise');
}

console.log('\n=== 0.1: the technology of a project covers every database that it uses');
{
  // ט33: its own databases and those of its libraries, each with its engine; no engine stands in for another
  const DB = (engine, name) => '@' + engine + '\ndatabase ' + name + ' {\n    table ' + name + 'Rows "rows" {\n        x: text "x"\n    }\n}\n';
  const SHOW = (t) => '        WebpartsCommon.DataTable(rows: ' + t + ')\n';
  const site = (use, own) => 'import One from "lib"\n\n@vue @python @tailwind\nwebsite W {\n    page Home at "/" {\n' + use + '    }\n}\n\n' + own;
  const libs = (text) => ({ '|lib': { id: 'lib', files: { 'lib/one.kav': 'library One\n\nwebpart Badge() {\n    webpart({\n        human:  "a badge",\n        intent: "A badge.",\n        agent:  ""\n    })\n}\n\n' + text } } });
  let A = K.analyze({ 'site.kav': site(SHOW('MineRows') + SHOW('One.TheirsRows'), DB('sqlite', 'Mine')) }, {}, libs(DB('postgres', 'Theirs')));
  let s = K.stackOf(A);
  ok(count(A, 'error') === 0 && s.engines.join() === 'sqlite,postgres' && s.databases.map((d) => d.name + '|' + d.bare + '|' + d.lib + '|' + d.engine).join(' ') === 'Mine|Mine||sqlite One.Theirs|Theirs|One|postgres',
    'a project in SQLite that shows a table of a library in PostgreSQL has two engines: ' + JSON.stringify(s.databases));
  ok(K.stackLine(A) === 'browser side: Vue · server side: Python · style: Tailwind CSS · databases: SQLite (Mine), PostgreSQL (One.Theirs)', 'and the line that says what it is built in names both: ' + K.stackLine(A));
  A = K.analyze({ 'site.kav': site(SHOW('MineRows') + SHOW('One.TheirsRows'), DB('postgres', 'Mine')) }, {}, libs(DB('sqlite', 'Theirs')));
  ok(K.stackOf(A).engines.join() === 'postgres,sqlite', 'with the two swapped it is still two engines, and the one of the library does not replace the one of the project: ' + K.stackOf(A).engines.join());
  A = K.analyze({ 'site.kav': site(SHOW('MineRows') + '        One.Badge()\n', DB('sqlite', 'Mine')) }, {}, libs(DB('postgres', 'Theirs')));
  ok(count(A, 'error') === 0 && K.stackOf(A).engines.join() === 'sqlite' && K.stackLine(A).endsWith(' · database: SQLite'), 'a database of a library that the project does not use is not part of its technology: ' + K.stackLine(A));
  A = K.analyze({ 'site.kav': site(SHOW('MineRows') + SHOW('One.TheirsRows'), DB('sqlite', 'Mine')) }, {}, libs(DB('sqlite', 'Theirs')));
  ok(K.stackOf(A).engines.join() === 'sqlite' && K.stackOf(A).databases.length === 2 && K.stackLine(A).endsWith(' · database: SQLite'), 'one engine in two databases is said once');
}

console.log('\n=== 0.1: two names that become one name in the code, and a name that is the name of a library');
{
  // ט34. In the code a thing of a library is named with the two names joined (One.Cards is OneCards), and a file
  // system does not tell Cards from cards. Two names that become one name or one file there are an error of the
  // check that names both. And a name that a project gives is never the name of a library that it can name.
  const all = (A, sev) => A.order.reduce((a, f) => a.concat(A.files[f].diags.filter(d => !sev || d.sev === sev).map(d => Object.assign({ file: f }, d))), []);
  const hard = (A) => all(A, 'error').filter(x => x.code !== 'K310');
  const said = (A, sev) => all(A, sev).map(d => d.file + ' ' + d.code + ' ' + d.msg).join(' | ');
  const lineOf = (A, x) => { const t = A.files[x.file].text; return t.slice(t.lastIndexOf('\n', x.s - 1) + 1, (t.indexOf('\n', x.s) + 1 || t.length + 1) - 1).trim(); };
  const at = (A, x) => A.files[x.file].text.slice(x.s, x.e);
  const W = (h, i) => 'webpart({\n        human:  "' + h + '",\n        intent: "' + i + '",\n        agent:  ""\n    })';
  const part = (name, h) => '\nwebpart ' + name + '() {\n    ' + W(h, 'It is ' + h + '.') + '\n}\n';
  const site = (imp, use, more) => (imp ? imp + '\n\n' : '') + '@vue @python @tailwind\nwebsite Web {\n    page Home at "/" {\n' + use + '\n    }\n}\n' + (more || '');
  const ONE = (more) => 'library One "Shared."\n' + part('Badge', 'a badge') + part('Cards', 'cards') + '\ndata Product {\n    name: text\n}\n' + (more || '');
  const one = (A, code, re) => { const e = hard(A); return e.length === 1 && e[0].code === code && (!re || re.test(e[0].msg)) ? e[0] : null; };

  // ---- names that differ only by letter case
  let A = K.analyzeFolder({ 'site.kav': site('', '        Cards()\n        cards()', part('Cards', 'big cards') + part('cards', 'small cards')) });
  let e = one(A, 'K022', /^'cards' and 'Cards' differ only in upper and lower case letters\b/);
  ok(!!e && lineOf(A, e) === 'webpart cards() {' && at(A, e) === 'cards' && /a file of its name, in the same folder/.test(e.msg), 'two webparts whose names differ only by letter case are one error, on the second, and it names both: ' + said(A, 'error'));
  A = K.analyzeFolder({ 'site.kav': site('', '        Cards()', part('Cards', 'cards') + '\ninterface I_Product "A product." {\n    sold()\n}\n\ninterface I_product "A product." {\n    sold()\n}\n') });
  e = one(A, 'K022', /^'I_product' and 'I_Product' differ only in upper and lower case letters/);
  ok(!!e && lineOf(A, e) === 'interface I_product "A product." {', 'two interfaces whose names differ only by letter case: the same error, for their files share a folder (a data shape and an interface cannot meet in one name any more, for the name of an interface starts with I_): ' + said(A, 'error'));
  // A data shape and an interface are one kind for this rule: both are a file in the folder of the contracts. The name of an
  // interface starts with I_, so the two meet only when the data shape is written i_Product, with a small i (which is no mark).
  A = K.analyzeFolder({ 'site.kav': site('', '        Cards()', part('Cards', 'cards') + '\ndata i_Product {\n    name: text\n}\n\ninterface I_Product "A product." {\n    sold()\n}\n') });
  e = one(A, 'K022', /^'I_Product' and 'i_Product' differ only in upper and lower case letters/);
  ok(!!e && lineOf(A, e) === 'interface I_Product "A product." {' && at(A, e) === 'I_Product', 'a data shape i_Product and an interface I_Product: the same error, on the interface, for the two are one kind here and share a folder: ' + said(A, 'error'));
  A = K.analyzeFolder({ 'site.kav': site('', '        product()\n        home()', part('product', 'a product') + part('home', 'a home') + '\ndata Product {\n    name: text\n}\n\nvar things: Product[] = []\n') });
  ok(hard(A).length === 0, 'two things of two kinds are two files in two folders, and no error: a webpart product next to a data shape Product, and a page Home next to a webpart home: ' + said(A, 'error'));
  A = K.analyzeFolder({ 'site.kav': site('', '        List(items: projects)', '\ndata Project {\n    name: text\n}\n\nvar projects: Project[] = []\n\nwebpart List(items: Project[]) {\n    ' + W('a list', 'A list of {items}.') + '\n}\n').replace('page Home at "/"', 'page Projects at "/"') });
  ok(hard(A).length === 0, 'a page Projects that shows a var projects stays as it always was: ' + said(A, 'error'));
  A = K.analyzeFolder({ 'site.kav': site('import One from "one"', '        One.Badge()'), 'one/one.kav': ONE(part('cards', 'small cards')) });
  e = one(A, 'K022', /'cards' and 'Cards' differ only in upper and lower case letters/);
  ok(!!e && e.file === 'one/one.kav', 'inside a library it counts for the project too, also when the project uses neither, as a name that is declared twice does: ' + said(A, 'error'));
  A = K.analyzeFolder({ 'one.kav': ONE(part('cards', 'small cards')) });
  ok(!!one(A, 'K022', /'cards' and 'Cards'/), 'and in the library when it is checked alone: ' + said(A, 'error'));
  A = K.analyzeFolder({ 'site.kav': site('import One from "a"\nimport one from "b"', '        One.Badge()\n        one.Badge()'), 'a/a.kav': 'library One\n' + part('Badge', 'a badge'), 'b/b.kav': 'library one\n' + part('Badge', 'a small badge') });
  e = one(A, 'K022', /^The libraries 'one' and 'One' differ only in upper and lower case letters\b/);
  ok(!!e && e.file === 'site.kav' && lineOf(A, e) === 'import one from "b"' && /one folder/.test(e.msg), 'two libraries whose names differ only by letter case: one error, on the second import line, and the uses of that library say nothing more: ' + said(A, 'error'));

  // ---- a name of the project and the joined name of a thing of a library
  A = K.analyzeFolder({ 'site.kav': site('import One from "one"', '        One.Cards()\n        OneCards()', part('OneCards', 'my cards')), 'one/one.kav': ONE() });
  e = one(A, 'K022', /^'OneCards' and 'One\.Cards' become one name in the code: OneCards\./);
  ok(!!e && e.file === 'site.kav' && lineOf(A, e) === 'webpart OneCards() {' && at(A, e) === 'OneCards', 'a webpart OneCards of the project next to One.Cards of a library: one error, on the name of the project, and it names both: ' + said(A, 'error'));
  A = K.analyzeFolder({ 'site.kav': site('import One from "one"', '        One.Badge()\n        OneCards()', part('OneCards', 'my cards')), 'one/one.kav': ONE() });
  ok(hard(A).length === 0, 'while the project does not use One.Cards there is nothing in the code to collide with: ' + said(A, 'error'));
  A = K.analyzeFolder({ 'site.kav': site('import One from "one"', '        One.Cards()\n        onecards()', part('onecards', 'my cards')), 'one/one.kav': ONE() });
  ok(hard(A).length === 0, 'a webpart onecards is another name than OneCards in the code, and its file is in another folder: no error: ' + said(A, 'error'));
  A = K.analyzeFolder({ 'site.kav': site('import One from "one"', '        One.Badge()', '\nvar things: One.Product[] = []\n\ndata OneProduct {\n    name: text\n}\n\nvar mine: OneProduct[] = []\n'), 'one/one.kav': ONE() });
  ok(!!one(A, 'K022', /^'OneProduct' and 'One\.Product' become one name in the code: OneProduct\./), 'a data shape of the project and one of a library: the same error: ' + said(A, 'error'));
  A = K.analyzeFolder({ 'site.kav': site('import One from "one"', '        One.Cards()').replace('page Home at "/"', 'page OneCards at "/"'), 'one/one.kav': ONE() });
  e = one(A, 'K022', /^'OneCards' and 'One\.Cards' become one name in the code/);
  ok(!!e && lineOf(A, e) === 'page OneCards at "/" {', 'a page of the project and a webpart of a library: the same error, on the page: ' + said(A, 'error'));
  const AB = { 'a/a.kav': 'library A\n' + part('BC', 'one thing'), 'ab/ab.kav': 'library AB\n' + part('C', 'another thing') };
  A = K.analyzeFolder(Object.assign({ 'site.kav': site('import A from "a"\nimport AB from "ab"', '        A.BC()\n        AB.C()') }, AB));
  e = one(A, 'K022', /become one name in the code: ABC\./);
  ok(!!e && /'A\.BC'/.test(e.msg) && /'AB\.C'/.test(e.msg), 'things of two libraries whose joined names are one name: one error that names both: ' + said(A, 'error'));
  A = K.analyzeFolder(Object.assign({ 'site.kav': site('import A from "a"\nimport AB from "ab"', '        A.BC()') }, AB));
  ok(hard(A).length === 0, 'and none while the project uses only one of the two: ' + said(A, 'error'));

  // ---- a name that is the name of a library
  const LIB = 'library One "Shared."\n\ninterface I_Switch "Can be switched." {\n    go()\n}\n\ninterface I_Dial "Can be turned." {\n    turned(by: number)\n}\n\ndata Bulb {\n    watts: number\n}\n\nvar bulbs: Bulb[] = [\n    { watts: 40 }\n]\n\nfunction go() {\n    "does a thing on the server"\n}\n\nwebpart Lamp() implements I_Switch {\n    var lamp = new ' + W('a lamp', 'A lamp.') + '\n    on go() => {\n        human:  "lights",\n        intent: "Lights up.",\n        agent:  ""\n    }\n    return lamp\n}\n' + part('Badge', 'a badge');
  const remote = (p) => '\nwebpart Remote(' + p + ': One.I_Switch) {\n    var remote = new ' + W('a remote', 'A remote that shows {One.bulbs}.') + '\n    when {\n        human:  "pressed",\n        intent: "Pressed.",\n        agent:  ""\n    } => One.go()\n    return remote\n}\n';
  const top = (p) => site('import One from "one"', '        var lamp = One.Lamp()\n        Remote(' + p + ': lamp)', remote(p));
  A = K.analyzeFolder({ 'site.kav': top('c'), 'one/one.kav': LIB });
  ok(hard(A).length === 0 && A.units.some(u => u.id === 'var:One.bulbs') && A.units.some(u => u.id === 'function:One.go'), 'for comparison: with a value named c the lines mean the things of the library: ' + said(A, 'error'));
  A = K.analyzeFolder({ 'site.kav': top('One'), 'one/one.kav': LIB });
  e = one(A, 'K020', /^'One' is already the name of a library that is imported here \(in site\.kav\)\. Pick another name\.$/);
  ok(!!e && lineOf(A, e) === 'webpart Remote(One: One.I_Switch) {' && at(A, e) === 'One' && e.s === A.files['site.kav'].text.indexOf('Remote(One: One.I_Switch)') + 7, 'a value of a webpart with the name of an imported library is one error, on that name: ' + said(A, 'error'));
  A = K.analyzeFolder({ 'site.kav': site('import One from "one"', '        One.Badge()').replace('page Home at "/"', 'page One at "/"'), 'one/one.kav': LIB });
  e = one(A, 'K020', /'One' is already the name of a library that is imported here/);
  ok(!!e && lineOf(A, e) === 'page One at "/" {', 'a page with the name of an imported library: ' + said(A, 'error'));
  A = K.analyzeFolder({ 'site.kav': site('import One from "one"', '        One.Badge()', '\nfunction save(One: text) {\n    "write it into the log"\n}\n'), 'one/one.kav': LIB });
  e = one(A, 'K020', /'One' is already the name of a library that is imported here/);
  ok(!!e && lineOf(A, e) === 'function save(One: text) {', 'a value of a function with that name: ' + said(A, 'error'));
  A = K.analyzeFolder({ 'site.kav': site('import One from "one"', '        var One = One.Lamp()'), 'one/one.kav': LIB });
  e = one(A, 'K020', /'One' is already the name of a library that is imported here/);
  ok(!!e && lineOf(A, e) === 'var One = One.Lamp()' && e.s === A.files['site.kav'].text.indexOf('var One = ') + 4, 'a name inside a block with that name: ' + said(A, 'error'));
  A = K.analyzeFolder({ 'site.kav': site('import One from "one"', '        Knob()', '\nwebpart Knob() implements One.I_Dial {\n    var knob = new ' + W('a knob', 'A knob.') + '\n    on turned(One) => {\n        human:  "turns",\n        intent: "It turns.",\n        agent:  ""\n    }\n    return knob\n}\n'), 'one/one.kav': LIB });
  e = one(A, 'K020', /'One' is already the name of a library that is imported here/);
  ok(!!e && lineOf(A, e) === 'on turned(One) => {', 'a name that a line gives to a value of a signal: ' + said(A, 'error'));
  A = K.analyzeFolder({ 'site.kav': site('import One from "one"', '        One.Badge()', '\nservice Mail {\n    setting One: secret\n    function send() {\n        "send a letter"\n    }\n}\n'), 'one/one.kav': LIB });
  e = one(A, 'K020', /'One' is already the name of a library that is imported here/);
  ok(!!e && lineOf(A, e) === 'setting One: secret', 'a setting of a service with that name: ' + said(A, 'error'));
  // the same rule for the library of ready-made webparts
  A = K.analyzeFolder({ 'site.kav': top('WebpartsCommon').replace('{One.bulbs}', 'x').replace('=> One.go()', '=> WebpartsCommon.go()'), 'one/one.kav': LIB });
  e = one(A, 'K021', /^'WebpartsCommon' is already the name of the library of ready-made webparts\. Pick another name\.$/);
  ok(!!e && lineOf(A, e) === 'webpart Remote(WebpartsCommon: One.I_Switch) {', 'a value named WebpartsCommon: the same rule, with the message of that library: ' + said(A, 'error'));
  A = K.analyzeFolder({ 'site.kav': site('import One from "one"', '        var WebpartsCommon = One.Lamp()'), 'one/one.kav': LIB });
  ok(!!one(A, 'K021', /'WebpartsCommon' is already the name of the library of ready-made webparts/), 'a name inside a block that is WebpartsCommon: ' + said(A, 'error'));
  A = K.analyzeFolder({ 'site.kav': site('', '        WebpartsCommon.Heading(text: "x")').replace('page Home at "/"', 'page WebpartsCommon at "/"') });
  ok(!!one(A, 'K021', /'WebpartsCommon' is already the name of the library of ready-made webparts/), 'a page that is named WebpartsCommon: ' + said(A, 'error'));
  // inside a library, the libraries that it imports
  A = K.analyzeFolder({ 'a.kav': 'library A\nimport B from "b"\n\nwebpart X(B: text) {\n    ' + W('a thing', 'A thing.') + '\n}\n\nwebpart Y() {\n    B.Leaf()\n}\n', 'b/b.kav': 'library B\n' + part('Leaf', 'a leaf') });
  e = one(A, 'K020', /'B' is already the name of a library that is imported here \(in a\.kav\)/);
  ok(!!e && lineOf(A, e) === 'webpart X(B: text) {', 'in a library the rule holds for the libraries that it imports: ' + said(A, 'error'));

  // ---- a library line that does not parse counts for the importer (L8)
  const BADGE = part('Badge', 'a badge');
  A = K.analyzeFolder({ 'site.kav': site('import One from "one"', '        One.Badge()'), 'one/one.kav': 'library "One"\n' + BADGE });
  e = one(A, 'K073', /^The library line of the folder "one" cannot be read \(one\/one\.kav, line 1\): Expected the name of the library\./);
  ok(!!e && e.file === 'site.kav' && lineOf(A, e) === 'import One from "one"' && !/holds no library line/.test(e.msg), 'a library line that does not parse: the importer hears what is wrong with it, and where: ' + said(A, 'error'));
  A = K.analyzeFolder({ 'site.kav': site('import One from "one"', '        One.Badge()'), 'one/one.kav': '// the shared things\n\nlibrary\n' + BADGE });
  e = one(A, 'K073', /^The library line of the folder "one" cannot be read \(one\/one\.kav, line 3\): /);
  ok(!!e && /reserved word|Expected the name of the library/.test(e.msg), 'the same for a library line with no name at all, with its own line number: ' + said(A, 'error'));
  A = K.analyzeFolder({ 'site.kav': site('import One from "one"', '        One.Badge()'), 'one/one.kav': BADGE });
  ok(!!one(A, 'K073', /holds no library line, so it is not a library/), 'a folder with no library line at all says so as before: ' + said(A, 'error'));

  // ---- decorators above an import line and above a library line (L14)
  A = K.analyzeFolder({ 'site.kav': site('@beta @auth(Admin)\nimport One from "one"', '        One.Badge()'), 'one/one.kav': 'library One\n' + BADGE });
  let w = all(A, 'warning').filter(d => d.code !== 'K402');
  ok(hard(A).length === 0 && w.length === 2 && w.every(d => d.code === 'K032' && d.file === 'site.kav' && /^@(beta|auth) says nothing above an import line\./.test(d.msg) && /Only @note, a note for readers/.test(d.msg)) && at(A, w[0]) === '@beta' && at(A, w[1]) === '@auth(Admin)',
    'a decorator above an import line is a warning, one for each: ' + said(A, 'error') + said(A, 'warning'));
  A = K.analyzeFolder({ 'site.kav': site('import One from "one"', '        One.Badge()'), 'one/one.kav': '@beta @sqlite @auth(Admin)\nlibrary One\n' + BADGE });
  w = all(A, 'warning').filter(d => d.code !== 'K402');
  ok(hard(A).length === 0 && w.length === 3 && w.every(d => d.code === 'K032' && d.file === 'one/one.kav' && /^@(beta|sqlite|auth) says nothing above a library line\./.test(d.msg)),
    'a decorator above a library line is a warning too, and the project that imports the library sees it: ' + said(A, 'error') + said(A, 'warning'));
  A = K.analyzeFolder({ 'one.kav': '@beta\nlibrary One\n' + BADGE });
  w = all(A, 'warning').filter(d => d.code === 'K032');
  ok(w.length === 1 && /^@beta says nothing above a library line\./.test(w[0].msg), 'and so does the library when it is checked alone: ' + said(A, 'warning'));
  A = K.analyzeFolder({ 'site.kav': site('@note("until March")\nimport One from "one"', '        One.Badge()'), 'one/one.kav': '@note("the shared things")\nlibrary One\n' + BADGE });
  ok(hard(A).length === 0 && all(A, 'warning').length === 0, 'a note for readers may stand above both lines, as above every declaration: ' + said(A, 'error') + said(A, 'warning'));
  A = K.analyzeFolder({ 'site.kav': site('@note(7)\nimport One from "one"', '        One.Badge()'), 'one/one.kav': 'library One\n' + BADGE });
  ok(hard(A).length === 1 && hard(A)[0].code === 'K103', 'and a note there is checked like every note: it takes one text: ' + said(A, 'error'));

  // ---- a library that imports itself (L19)
  A = K.analyzeFolder({ 'one.kav': 'library One\nimport One from "."\n' + BADGE });
  e = one(A, 'K079', /^The folder "\." is the library One itself\. A library does not import itself\.$/);
  ok(!!e && !/the project/.test(e.msg), 'a library that imports itself, checked alone: the message speaks of the library, and not of a project: ' + said(A, 'error'));
  A = K.analyzeFolder({ 'site.kav': site('import One from "one"', '        One.Badge()'), 'one/one.kav': 'library One\nimport One from "."\n' + BADGE });
  e = one(A, 'K079', /^The folder "\." is the library One itself\. A library does not import itself\.$/);
  ok(!!e && e.file === 'one/one.kav', 'and seen from a project that imports it, it is the same error: ' + said(A, 'error'));
}

console.log('\n=== decision 36: the name of an interface starts with I_, and no other name does');
{
  // An interface is named I_ and then an ordinary name, as in I_ArrowControl, so that wherever the name stands it is
  // clear that it is an interface. K023 is the error of an interface that is not named so. K024 is the error of any
  // other declaration that is: the names that start with I_ are kept for interfaces.
  const all = (A) => A.order.reduce((a, f) => a.concat(A.files[f].diags.filter(d => d.sev === 'error' && d.code !== 'K310').map(d => Object.assign({ file: f }, d))), []);
  const said = (A) => all(A).map(d => d.file + ' ' + d.code + ' ' + d.msg).join(' | ');
  const at = (A, x) => A.files[x.file].text.slice(x.s, x.e);
  const lineOf = (A, x) => { const t = A.files[x.file].text; return t.slice(t.lastIndexOf('\n', x.s - 1) + 1, (t.indexOf('\n', x.s) + 1 || t.length + 1) - 1).trim(); };
  const only = (A, code, re) => { const e = all(A); return e.length === 1 && e[0].code === code && (!re || re.test(e[0].msg)) ? e[0] : null; };
  const THING = 'webpart({\n        human:  "a thing",\n        intent: "A thing.",\n        agent:  ""\n    })';
  const part = (name) => '\nwebpart ' + name + '() {\n    ' + THING + '\n}\n';
  const IFACE = (name) => '\ninterface ' + name + ' "Directional control." {\n    pressUp(duration: ms)\n}\n';
  const site = (more, use, head) => (head || '') + '@vue @python @tailwind\nwebsite Web {\n    page Home at "/" {\n' + (use || '') + '    }\n}\n' + (more || '');
  const BAN = (n) => Object.assign({}, K.SAMPLES.banana.files, { 'banana.kav': K.SAMPLES.banana.files['banana.kav'].replace(/\b(?:I_)?ArrowControl\b/g, n) });
  const KNOB = (iface) => '\nwebpart Knob() implements ' + iface + ' {\n    var knob = ' + THING + '\n    on pressUp(duration) => { human: "up", intent: "It goes up." }\n    return knob\n}\n';

  // ---- an interface whose name does not start with I_ (K023)
  let A = K.analyze({ 'a.kav': site(IFACE('ArrowControl')) });
  let e = only(A, 'K023', /^The name of an interface starts with I_: write I_ArrowControl instead of ArrowControl\.$/);
  ok(!!e && at(A, e) === 'ArrowControl' && lineOf(A, e) === 'interface ArrowControl "Directional control." {', 'an interface named ArrowControl: one error, on the name, and it says what to write: ' + said(A));
  A = K.analyze(BAN('ArrowControl'));
  e = only(A, 'K023', /^The name of an interface starts with I_: write I_ArrowControl instead of ArrowControl\.$/);
  ok(!!e && lineOf(A, e).indexOf('interface ArrowControl') === 0, 'the same in the banana site, where two webparts use the interface: one error, on the declaration, and none on the uses: ' + said(A));
  A = K.analyze({ 'a.kav': site(IFACE('Pausable')) });
  ok(!!only(A, 'K023', /^The name of an interface starts with I_: write I_Pausable instead of Pausable\.$/), 'the message names the real name: ' + said(A));
  A = K.analyze({ 'a.kav': site(IFACE('i_Switch')) });
  ok(!!only(A, 'K023', /^The name of an interface starts with I_: write I_Switch instead of i_Switch\.$/), 'a small i is not the mark: the mark is the capital I and the underscore, and the advice keeps the name that follows the small i_: ' + said(A));
  A = K.analyze({ 'a.kav': site(IFACE('i_arrow')) });
  ok(!!only(A, 'K023', /^The name of an interface starts with I_: write I_arrow instead of i_arrow\.$/), 'the same when the name after the small i_ starts with a small letter: ' + said(A));
  A = K.analyze({ 'a.kav': site(IFACE('i_')) });
  ok(!!only(A, 'K023', /^The name of an interface starts with I_: write I_i_ instead of i_\.$/), 'a small i_ with no name after it: the advice stays as it was, there is no name to keep: ' + said(A));
  A = K.analyze({ 'a.kav': site(IFACE('i_9lives')) });
  ok(!!only(A, 'K023', /^The name of an interface starts with I_: write I_i_9lives instead of i_9lives\.$/), 'and so it does when what follows the small i_ cannot start a name: ' + said(A));
  A = K.analyze({ 'a.kav': site(IFACE('IArrow')) });
  ok(!!only(A, 'K023', /write I_IArrow instead of IArrow\./), 'an I with no underscore is not the mark either: ' + said(A));
  A = K.analyze({ 'a.kav': site(IFACE('I_')) });
  e = only(A, 'K023', /^After I_ comes the name of the interface, as in I_ArrowControl\.$/);
  ok(!!e && at(A, e) === 'I_', 'I_ alone: one error, on the name, and it says that a name comes after I_: ' + said(A));
  A = K.analyze({ 'a.kav': site(IFACE('I_9lives')) });
  e = only(A, 'K023', /^After I_ comes the name of the interface, as in I_ArrowControl\.$/);
  ok(!!e && at(A, e) === 'I_9lives', 'I_ and then something that cannot start a name: the same error: ' + said(A));

  // ---- what follows I_ is an ordinary name, by the rules that the name of a webpart follows
  A = K.analyze({ 'a.kav': site(part('arrow') + part('cards')) });
  ok(all(A).length === 0, 'a name may start with a small letter: the webparts arrow and cards are fine: ' + said(A));
  A = K.analyze({ 'a.kav': site(IFACE('I_arrow')) });
  ok(all(A).length === 0, 'so I_arrow is an ordinary name after I_, and no error: ' + said(A));
  A = K.analyze({ 'a.kav': site(IFACE('I_Arrow_2')) });
  ok(all(A).length === 0, 'and so are digits and an underscore after the first letter: I_Arrow_2: ' + said(A));

  // ---- a correct interface
  A = K.analyze({ 'a.kav': site(IFACE('I_ArrowControl')) });
  ok(all(A).length === 0 && A.units.some(u => u.id === 'interface:I_ArrowControl'), 'I_ArrowControl passes with no error, and its unit is interface:I_ArrowControl: ' + said(A));
  A = K.analyze(BAN('I_ArrowControl'));
  const ban = A.units.find(u => u.id === 'interface:I_ArrowControl');
  ok(all(A).length === 0 && !!ban && ban.clauses.map(c => c.key).join() === 'about,signal:pressUp,signal:pressDown,signal:pressLeft,signal:pressRight', 'the banana site with I_ArrowControl: no error, and the clauses of the interface are as they were: ' + said(A));
  const wire = A.units.find(u => u.id === 'webpart:Banana');
  ok(!!wire && wire.clauses[0].text === 'Banana() implements I_ArrowControl' && A.units.find(u => u.id === 'webpart:Arrows').clauses[0].text === 'Arrows(controls: I_ArrowControl)', 'the name stays as the source writes it in the signature of the webparts: ' + (wire && wire.clauses[0].text));
  ok(K.lex('I_ArrowControl').toks.length === 1 && K.lex('I_ArrowControl').toks[0].t === 'id' && K.lex('I_ArrowControl').toks[0].v === 'I_ArrowControl', 'a name with an underscore is one name for the lexer');
  const old = BAN('I_ArrowControl'); old['banana.kav'] = old['banana.kav'].replace('implements I_ArrowControl', 'implements ArrowControl');
  A = K.analyze(old);
  e = all(A).find(d => d.code === 'K200');
  ok(!!e && /^Unknown interface 'ArrowControl'\. Did you mean 'I_ArrowControl'\?$/.test(e.msg), 'a use of the old name says which name to write: ' + said(A));
  ok(K.analyze(BAN('I_ArrowControl')).units.find(u => u.id === 'webpart:Banana').deps.indexOf('interface:I_ArrowControl') >= 0, 'the webpart depends on the unit interface:I_ArrowControl');

  // ---- an interface no longer meets a data shape in one name (two interfaces that differ by letter case are K022, as above)
  A = K.analyze({ 'a.kav': site('\ndata Product {\n    name: text\n}\n' + IFACE('I_Product')) });
  ok(all(A).length === 0, 'a data shape Product and an interface I_Product are two names, and two files: no error: ' + said(A));

  // ---- any other declaration whose name starts with I_ (K024)
  const SERVICE = (head, inside) => '\n' + head + 'service Mail {\n' + (inside || '') + '    function send() {\n        "send a letter"\n    }\n}\n';
  const kinds = [
    ['website', 'I_Web', 'website I_Web {\n    page Home at "/" {\n    }\n}\n'],
    ['library', 'I_One', null],
    ['page', 'I_Home', '@vue @python @tailwind\nwebsite Web {\n    page I_Home at "/" {\n    }\n}\n'],
    ['webpart', 'I_Card', site(part('I_Card'))],
    ['data shape', 'I_Lead', site('\ndata I_Lead {\n    name: text\n}\n')],
    ['database', 'I_Store', site('\n@sqlite\ndatabase I_Store {\n    table Leads {\n        name: text\n    }\n}\n')],
    ['table', 'I_Leads', site('\n@sqlite\ndatabase Store {\n    table I_Leads {\n        name: text\n    }\n}\n')],
    ['service', 'I_Mail', site(SERVICE('').replace('service Mail', 'service I_Mail'))],
    ['function', 'I_go', site('\nfunction I_go() {\n    "do a thing"\n}\n')],
    ['role', 'I_Owner', site('\nrole I_Owner "The owner."\n')],
    ['named value', 'I_shots', site('\nvar I_shots: image[] = ["a.jpg"]\n')],
    ['signal', 'I_stop', site('\ninterface I_Go "A contract." {\n    I_stop()\n}\n')],
    ['parameter', 'I_by', site('\ninterface I_Go "A contract." {\n    stop(I_by: number)\n}\n')],
    ['field', 'I_name', site('\ndata Lead {\n    I_name: text\n}\n')],
    ['field', 'I_k', site('\nvar x = { I_k: "a" }\n')],
    ['column', 'I_name', site('\n@sqlite\ndatabase Store {\n    table Leads {\n        I_name: text\n    }\n}\n')],
    ['parameter', 'I_x', site('\nwebpart Card(I_x: text) {\n    ' + THING + '\n}\n')],
    ['parameter', 'I_x', site('\nfunction go(I_x: text) {\n    "do a thing"\n}\n')],
    ['setting', 'I_key', site(SERVICE('', '    setting I_key: secret\n'))],
    ['function', 'I_send', site(SERVICE('').replace('function send', 'function I_send'))],
    ['parameter', 'I_to', site(SERVICE('').replace('function send()', 'function send(I_to: email)'))],
    ['var', 'I_b', site(part('Badge'), '        var I_b = Badge()\n')],
    ['parameter', 'I_by', site('\ninterface Dial "A contract." {\n    turned(by: number)\n}\n'.replace('interface Dial', 'interface I_Dial') + '\nwebpart Knob() implements I_Dial {\n    var knob = ' + THING + '\n    on turned(I_by) => { human: "turns", intent: "It turns." }\n    return knob\n}\n')]
  ];
  const seenKinds = new Set();
  for (const [word, name, src] of kinds) {
    if (src === null) continue;
    A = K.analyze({ 'a.kav': src });
    e = only(A, 'K024', new RegExp('^A name that starts with I_ is kept for interfaces: give the ' + word + ' ' + name + ' another name\\.$'));
    const given = !!e && at(A, e) === name;
    ok(given, 'a ' + word + ' named ' + name + ': one error, on the name: ' + said(A));
    if (given) seenKinds.add(word);   // a kind is covered only when its source gave K024 with the word of that kind
  }
  const noError = ['website', 'page', 'webpart', 'data shape', 'database', 'table', 'service', 'function', 'role', 'named value', 'signal', 'field', 'column', 'parameter', 'setting', 'var'].filter(w => !seenKinds.has(w));
  ok(noError.length === 0, 'the names of all the kinds of declaration are covered: ' + [...seenKinds].join(', ') + (noError.length ? '   (no K024 with the word of: ' + noError.join(', ') + ')' : ''));
  A = K.analyze({ 'a.kav': site(part('I_Card'), '        I_Card()\n') });
  ok(!!only(A, 'K024', /give the webpart I_Card another name/), 'a use of such a name says nothing more: the declaration is the one error: ' + said(A));
  A = K.analyze({ 'a.kav': site(part('Card_I_x') + part('Pick_I_') + part('I') + part('i_x') + '\ndata Lead {\n    I: text\n    i_name: text\n}\n') });
  ok(all(A).length === 0, 'the mark is at the start of a name, and with a capital I: Card_I_x, Pick_I_, I and i_x are fine, and so are the fields I and i_name: ' + said(A));
  A = K.analyze({ 'a.kav': site(part('I_Card') + part('I_Card')) });
  ok(all(A).filter(d => d.code === 'K020').length === 1 && all(A).filter(d => d.code === 'K024').length === 1, 'a name that is declared twice is said once as a name that is declared twice, and the second declaration adds nothing: ' + said(A));

  // ---- the key of an object that has no declared type: a named value written with no type, and the values that a call carries
  // to a function that a webpart takes. The key is a field of an object, and the message says so, as it does for a data shape.
  const CALLBACK = (arg) => '\nfunction save(x: text) {\n    "keep it"\n}\n\nwebpart Card(onPick: function) {\n    var c = ' + THING + '\n    when { human: "tapped", intent: "Tapped." } => onPick(x: ' + arg + ')\n    return c\n}\n';
  A = K.analyze({ 'a.kav': site(CALLBACK('{ k: "a" }'), '        Card(onPick: save)\n') });
  ok(all(A).length === 0, 'for comparison: a webpart that calls the function it takes with an object that has an ordinary key is clean: ' + said(A));
  A = K.analyze({ 'a.kav': site(CALLBACK('{ I_k: "a" }'), '        Card(onPick: save)\n') });
  e = only(A, 'K024', /^A name that starts with I_ is kept for interfaces: give the field I_k another name\.$/);
  ok(!!e && at(A, e) === 'I_k', 'a key of an object that a call carries to the function that a webpart takes: the same error, on the key: ' + said(A));
  A = K.analyze({ 'a.kav': site('\nvar xs = [ { name: "a", I_k: 1 }, { a: { I_j: 2 } } ]\n') });
  ok(all(A).length === 2 && all(A).every(d => d.code === 'K024') && ['I_k', 'I_j'].every(n => all(A).some(d => at(A, d) === n)), 'also in a list of objects and in an object inside an object, each key once: ' + said(A));
  A = K.analyze({ 'a.kav': site('\nvar x = { I: 1, i_k: 2, Card_I_x: 3, k_I_: 4 }\n') });
  ok(all(A).length === 0, 'the mark is at the start of the key and with a capital I: I, i_k, Card_I_x and k_I_ are fine: ' + said(A));
  A = K.analyze({ 'a.kav': site('\ndata Lead {\n    name: text\n}\n\nvar x: Lead = { name: "n", I_k: "a" }\n') });
  ok(!!only(A, 'K121', /^Lead has no field 'I_k'\./), 'in an object of a data shape a key that is no field is K121 as it was, and no K024 comes beside it: ' + said(A));

  // ---- in a library, whether the project uses the thing or not, and the last part of a name is what counts
  const ONE = (more) => 'library One "Shared."\n' + part('Badge') + (more || '');
  const importing = (use, files) => Object.assign({ 'site.kav': site('', use, 'import One from "one"\n\n') }, files);
  A = K.analyzeFolder(importing('        One.Badge()\n', { 'one/one.kav': ONE(IFACE('Switch')) }));
  e = only(A, 'K023', /^The name of an interface starts with I_: write I_Switch instead of Switch\.$/);
  ok(!!e && e.file === 'one/one.kav' && at(A, e) === 'Switch', 'an interface of a library without I_: the error is in the library, also when the project never uses the interface: ' + said(A));
  A = K.analyzeFolder({ 'one.kav': ONE(IFACE('Switch')) });
  ok(!!only(A, 'K023', /write I_Switch instead of Switch/), 'and the same when the library is checked alone: ' + said(A));
  A = K.analyzeFolder(importing('        One.Badge()\n', { 'one/one.kav': ONE(IFACE('I_Switch')) }));
  ok(all(A).length === 0, 'an interface of a library with I_: no error: ' + said(A));
  A = K.analyzeFolder({ 'one.kav': ONE(IFACE('I_Switch')) });
  ok(all(A).length === 0, 'and none when the library is checked alone: ' + said(A));
  A = K.analyzeFolder({ 'site.kav': site(KNOB('One.I_Switch'), '        Knob()\n', 'import One from "one"\n\n'), 'one/one.kav': ONE(IFACE('I_Switch')) });
  ok(all(A).length === 0 && A.units.some(u => u.id === 'interface:One.I_Switch') && A.units.find(u => u.id === 'webpart:Knob').clauses[0].text === 'Knob() implements One.I_Switch', 'a project implements One.I_Switch: the name of the interface with its library is clean, and its unit is interface:One.I_Switch: ' + said(A));
  A = K.analyzeFolder({ 'site.kav': site(KNOB('One.Switch'), '        Knob()\n', 'import One from "one"\n\n'), 'one/one.kav': ONE(IFACE('I_Switch')) });
  e = only(A, 'K108', /^The library One has no interface 'Switch'\. Did you mean 'I_Switch'\?$/);
  ok(!!e, 'the old name with its library says which name to write: ' + said(A));
  A = K.analyzeFolder(importing('        One.Badge()\n', { 'one/one.kav': ONE(part('I_Card')) }));
  e = only(A, 'K024', /give the webpart I_Card another name/);
  ok(!!e && e.file === 'one/one.kav', 'a webpart of a library with a name that starts with I_: the error is in the library, also when it is not used: ' + said(A));
  A = K.analyzeFolder({ 'one.kav': 'library I_One "Shared."\n' + part('Badge') });
  e = only(A, 'K024', /^A name that starts with I_ is kept for interfaces: give the library I_One another name\.$/);
  ok(!!e && lineOf(A, e) === 'library I_One "Shared."', 'a library named I_One: the error is on the library line: ' + said(A));
  A = K.analyzeFolder({ 'site.kav': site('', '        I_One.Badge()\n', 'import I_One from "one"\n\n'), 'one/one.kav': 'library I_One "Shared."\n' + part('Badge') });
  e = only(A, 'K024', /give the library I_One another name/);
  ok(!!e && e.file === 'one/one.kav', 'and when a project imports it: the same error, once: ' + said(A));
  A = K.analyzeFolder(importing('        One.Badge()\n', { 'one/one.kav': ONE('\ndata Lead {\n    I_name: text\n}\n' + IFACE('I_Switch')) }));
  ok(all(A).length === 0, 'a field with such a name in a thing of a library that nothing uses is not checked in the project, as no member of it is: ' + said(A));
  A = K.analyzeFolder({ 'one.kav': ONE('\ndata Lead {\n    I_name: text\n}\n') });
  ok(!!only(A, 'K024', /give the field I_name another name/), 'it is checked when the library is checked alone: ' + said(A));
  A = K.analyzeFolder(importing('        One.Badge()\n', { 'one/one.kav': ONE('\nvar things = { I_k: 1 }\n' + IFACE('I_Switch')) }));
  ok(all(A).length === 0, 'the key of an object with no type, in a named value of a library that nothing uses, is not checked in the project either: ' + said(A));
  A = K.analyzeFolder({ 'one.kav': ONE('\nvar things = { I_k: 1 }\n') });
  e = only(A, 'K024', /^A name that starts with I_ is kept for interfaces: give the field I_k another name\.$/);
  ok(!!e && e.file === 'one.kav' && at(A, e) === 'I_k', 'and it is checked when the library is checked alone: ' + said(A));

  // ---- the catalog
  const M = K.MESSAGES;
  ok(!!M.K023 && M.K023.kinds === 'error' && !!M.K024 && M.K024.kinds === 'error' && Object.keys(M).filter(c => c > 'K022' && c < 'K030').join() === 'K023,K024', 'K023 and K024 are in the catalog, next to K022, as errors, and nothing else is between K022 and K030: ' + Object.keys(M).filter(c => c > 'K022' && c < 'K030').join());
  const about = (c) => (M[c] && M[c].about) || '';
  ok(['K023', 'K024'].every(c => /I_/.test(about(c)) && /interface/.test(about(c)) && /^[A-Z`"']/.test(about(c)) && /[.)]$/.test(about(c)) && about(c).length <= 260), 'and each has a sentence that says what it is about, in the shape that the catalog asks for');

  // ---- the generated code keeps the name: the profile of the technology puts the contract in a file of that name
  const box = {}; vm.createContext(box);
  vm.runInContext(['core1.js', 'core2.js', 'core4.js'].map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n') + '\n;globalThis.P = { STACKS, codeName };', box);
  const place = box.P.STACKS[0].place;
  ok(place('interface', 'I_ArrowControl', 'about') === 'contracts/I_ArrowControl.ts' && place('interface', 'Lights.I_Switch', 'about') === 'contracts/Lights/I_Switch.ts' && place('webpart', 'Banana', 'signature') === 'webparts/Banana.vue',
    'the profile of the technology: the contract of I_ArrowControl is contracts/I_ArrowControl.ts, and that of Lights.I_Switch is contracts/Lights/I_Switch.ts: ' + place('interface', 'I_ArrowControl', 'about') + ' ' + place('interface', 'Lights.I_Switch', 'about'));
  const cn = box.P.codeName('Lights.I_Switch');
  ok(cn.lib === 'Lights' && cn.base === 'I_Switch' && cn.path === 'Lights/I_Switch' && box.P.codeName('I_ArrowControl').base === 'I_ArrowControl', 'the name in the code is the last part of the name as written, so the list of its signals is I_ArrowControlSignals and I_SwitchSignals: ' + JSON.stringify(cn));
}

console.log('\n=== 0.1: a name of a library inside a text, and messages that name the right thing');
{
  // L11, L18, L20
  const all = (A, sev) => A.order.reduce((a, f) => a.concat(A.files[f].diags.filter(d => !sev || d.sev === sev).map(d => Object.assign({ file: f }, d))), []);
  const hard = (A) => all(A, 'error').filter(x => x.code !== 'K310');
  const said = (A, sev) => all(A, sev).map(d => d.file + ' ' + d.code + ' ' + d.msg).join(' | ');
  const at = (A, x) => A.files[x.file].text.slice(x.s, x.e);
  const lineNo = (A, x) => A.files[x.file].text.slice(0, x.s).split('\n').length;
  const W = (h, i) => 'webpart({\n        human:  "' + h + '",\n        intent: "' + i + '",\n        agent:  ""\n    })';
  const part = (name, h) => '\nwebpart ' + name + '() {\n    ' + W(h, 'It is ' + h + '.') + '\n}\n';
  const site = (imp, use, more) => (imp ? imp + '\n\n' : '') + '@vue @python @tailwind\nwebsite Web {\n    page Home at "/" {\n' + use + '\n    }\n}\n' + (more || '');
  const LIB = 'library One "Shared."\n\ndata Bulb {\n    watts: number\n}\n\nvar bulbs: Bulb[] = [\n    { watts: 40 }\n]\n\nrole Admin "Whoever runs it."\n\nfunction fn() {\n    "does a thing on the server"\n}\n' + part('Badge', 'a badge');
  const refsAt = (A, f, word, nth) => { const t = A.files[f].text; let i = -1; for (let k = 0; k <= (nth || 0); k++) i = t.indexOf(word, i + 1); return A.refs.filter(r => r.file === f && r.s === i && r.e === i + word.length); };

  // ---- {One.bulbs} in a text: the name of the library and the name of the thing are two places
  let A = K.analyzeFolder({ 'site.kav': site('import One from "one"', '        ' + W('the list', 'Show {One.bulbs} here.')), 'one/one.kav': LIB });
  const text = A.files['site.kav'].text, lib = A.files['one/one.kav'].text;
  const iOne = text.indexOf('{One.bulbs}') + 1, iBulbs = iOne + 4;
  const rOne = A.refs.filter(r => r.file === 'site.kav' && r.s === iOne), rBulbs = A.refs.filter(r => r.file === 'site.kav' && r.s === iBulbs);
  ok(hard(A).length === 0 && all(A, 'warning').length === 0 && rOne.length === 1 && rOne[0].kind === 'library' && rOne[0].e === iOne + 3 && !!rOne[0].target && rOne[0].target.file === 'one/one.kav' && rOne[0].target.s === lib.indexOf('One'),
    'in {One.bulbs} the word One points at the library line: ' + JSON.stringify(rOne.map(r => [r.kind, r.name, r.target])));
  ok(rBulbs.length === 1 && rBulbs[0].kind === 'var' && rBulbs[0].name === 'One.bulbs' && rBulbs[0].e === iBulbs + 5 && !!rBulbs[0].target && rBulbs[0].target.file === 'one/one.kav' && rBulbs[0].target.s === lib.indexOf('bulbs'),
    'and the word bulbs points at the value in the library: ' + JSON.stringify(rBulbs.map(r => [r.kind, r.name, r.target])));
  ok(A.units.some(u => u.id === 'var:One.bulbs'), 'and the value is still a unit of the project, because a text of the project names it');
  A = K.analyzeFolder({ 'site.kav': site('import One from "one"', '        ' + W('the list', 'Show {One.nothing} here.')), 'one/one.kav': LIB });
  let w = all(A, 'warning');
  ok(w.length === 1 && w[0].code === 'K300' && /^\{One\.nothing\} does not match: the library One has no value, function or table named 'nothing'\./.test(w[0].msg) && at(A, w[0]) === '{One.nothing}' && !/\{One\} does not match/.test(w[0].msg),
    'a name that the library does not have is said with the whole name: ' + said(A, 'warning'));
  A = K.analyzeFolder({ 'site.kav': site('import One from "one"', '        ' + W('the list', 'Show {One.bulb} here.')), 'one/one.kav': LIB });
  w = all(A, 'warning');
  ok(w.length === 1 && /Did you mean 'bulbs'\?/.test(w[0].msg) && !!w[0].fix && A.files['site.kav'].text.slice(w[0].fix.s, w[0].fix.e) === 'bulb' && w[0].fix.text === 'bulbs', 'and a near name is offered, with a fix that changes only that word: ' + said(A, 'warning'));

  // ---- @auth(One.Admin): two places too, and a name that is no role
  A = K.analyzeFolder({ 'site.kav': site('import One from "one"', '        One.Badge()').replace('    page Home', '    @auth(One.Admin)\n    page Home'), 'one/one.kav': LIB });
  const t2 = A.files['site.kav'].text; const iLib = t2.indexOf('@auth(One.Admin)') + 6;
  const a1 = A.refs.filter(r => r.file === 'site.kav' && r.s === iLib), a2 = A.refs.filter(r => r.file === 'site.kav' && r.s === iLib + 4);
  ok(hard(A).length === 0 && a1.length === 1 && a1[0].kind === 'library' && a1[0].e === iLib + 3 && a2.length === 1 && a2[0].kind === 'role' && a2[0].e === iLib + 9 && a2[0].target.file === 'one/one.kav',
    'in @auth(One.Admin) the library and the role are two places: ' + JSON.stringify(a1.concat(a2).map(r => [r.kind, r.name, r.s, r.e])) + ' ' + said(A, 'error'));
  A = K.analyzeFolder({ 'site.kav': site('import One from "one"', '        One.Badge()').replace('    page Home', '    @auth(One.fn)\n    page Home'), 'one/one.kav': LIB });
  let e = hard(A);
  ok(e.length === 1 && e[0].code === 'K033' && /^The library One has no role 'fn': there fn is a function\./.test(e[0].msg) && !/Declare it with/.test(e[0].msg) && / It has the role Admin\./.test(e[0].msg), 'a thing of a library that is no role: the message says what it is, and does not say to declare it: ' + said(A, 'error'));
  A = K.analyzeFolder({ 'site.kav': site('import One from "one"', '        One.Badge()').replace('    page Home', '    @auth(One.Admn)\n    page Home'), 'one/one.kav': LIB });
  e = hard(A);
  ok(e.length === 1 && e[0].code === 'K033' && /^The library One has no role 'Admn'\. Did you mean 'Admin'\?$/.test(e[0].msg) && !!e[0].fix && A.files['site.kav'].text.slice(e[0].fix.s, e[0].fix.e) === 'Admn' && e[0].fix.text === 'Admin', 'a role that the library does not have: a near name is offered: ' + said(A, 'error'));

  // ---- two folders that hold a library of one name: the message shows them so that they differ
  A = K.analyzeFolder({ 'site.kav': site('import A from "A"\nimport B from "B"', '        A.X()\n        B.Y()'),
    'A/a.kav': 'library A\nimport C from "c"\n\nwebpart X() {\n    C.Leaf()\n}\n', 'A/c/c.kav': 'library C\n' + part('Leaf', 'a leaf'),
    'B/b.kav': 'library B\nimport C from "c"\n\nwebpart Y() {\n    C.Leaf()\n}\n', 'B/c/c.kav': 'library C\n' + part('Leaf', 'another leaf') });
  e = hard(A);
  ok(e.length === 1 && e[0].code === 'K078' && /^Two folders hold a library named C: "c", counted from the folder of the library A, and "c", counted from the folder of the library B\./.test(e[0].msg), 'two folders that are written the same way are told apart by where each is counted from: ' + said(A, 'error'));
  A = K.analyzeFolder({ 'site.kav': site('import C from "one"\nimport B from "B"', '        C.Leaf()\n        B.Y()'), 'one/c.kav': 'library C\n' + part('Leaf', 'a leaf'), 'B/b.kav': 'library B\nimport C from "c"\n\nwebpart Y() {\n    C.Leaf()\n}\n', 'B/c/c.kav': 'library C\n' + part('Leaf', 'another leaf') });
  e = hard(A);
  ok(e.length === 1 && e[0].code === 'K078' && /^Two folders hold a library named C: "one", counted from the folder of the project, and "c", counted from the folder of the library B\./.test(e[0].msg), 'and so when one of the two is imported by the project: ' + said(A, 'error'));

  // ---- a line that stops early is reported where it stops
  const rest = '\n\n@vue @python @tailwind\nwebsite Web {\n    page Home at "/" {\n        One.Badge()\n    }\n}\n';
  A = K.analyzeFolder({ 'site.kav': 'import One from "one" version' + rest, 'one/one.kav': LIB });
  e = hard(A);
  ok(e.length === 1 && e[0].code === 'K001' && lineNo(A, e[0]) === 1 && at(A, e[0]) === 'version' && /version is followed by the version in quotes/.test(e[0].msg), 'an import line that stops after the word version is reported on that word, in its own line: line ' + (e[0] ? lineNo(A, e[0]) : '?') + ' ' + said(A, 'error'));
  A = K.analyzeFolder({ 'site.kav': 'import One from' + rest, 'one/one.kav': LIB });
  e = hard(A).filter(x => x.code === 'K001');
  ok(e.length === 1 && lineNo(A, e[0]) === 1 && at(A, e[0]) === 'from' && /from is followed by the folder of the library/.test(e[0].msg), 'an import line that stops after the word from: the same: line ' + (e[0] ? lineNo(A, e[0]) : '?') + ' ' + said(A, 'error'));
  A = K.analyzeFolder({ 'site.kav': site('import One from "one"', '        One.Badge()'), 'one/one.kav': 'library One "Shared." version\n' + part('Badge', 'a badge') });
  e = hard(A);
  ok(e.length === 1 && e[0].code === 'K001' && e[0].file === 'one/one.kav' && lineNo(A, e[0]) === 1 && at(A, e[0]) === 'version', 'a library line that stops after the word version: the same: line ' + (e[0] ? lineNo(A, e[0]) : '?') + ' ' + said(A, 'error'));
  A = K.analyzeFolder({ 'site.kav': 'import One from "one" version 12' + rest, 'one/one.kav': LIB });
  e = hard(A).filter(x => x.code === 'K001');
  ok(e.length >= 1 && lineNo(A, e[0]) === 1 && at(A, e[0]) === '12', 'when the wrong thing stands in the same line, the message is on it, as before: ' + said(A, 'error'));

  // ---- an import line with no name
  A = K.analyzeFolder({ 'site.kav': 'import from "one"' + rest.replace('        One.Badge()\n', ''), 'one/one.kav': LIB });
  e = hard(A);
  ok(e.length === 1 && e[0].code === 'K001' && /^An import line says the name of the library first:  import Name from "one"$/.test(e[0].msg) && !/from from/.test(e[0].msg) && lineNo(A, e[0]) === 1, 'an import line with no name is one error that says what is missing, and not "import from from": ' + said(A, 'error'));

  // ---- a folder on another computer
  const SITE = site('import One from "FOLDER"', '        One.Badge()');
  // whoever read the disk says that a folder is on another computer: far is the name of that computer
  const far = (folder, key, rec) => K.analyze({ 'site.kav': SITE.replace('FOLDER', folder) }, null, { ['|' + key]: rec || { id: 'X1', files: { 'x/one.kav': LIB }, far: 'server' } });
  A = far('\\\\server\\share\\One', '//server/share/One');
  w = all(A, 'warning').filter(d => d.code === 'K077');
  ok(hard(A).length === 0 && w.length === 1 && /^This folder is on another computer, server\./.test(w[0].msg) && /reads the files from there/.test(w[0].msg) && /works on every computer/.test(w[0].msg), 'a folder on another computer, written with backslashes: the warning says that it is on another computer: ' + said(A, 'error') + said(A, 'warning'));
  A = far('//server/share/One', '//server/share/One');
  w = all(A, 'warning').filter(d => d.code === 'K077');
  ok(w.length === 1 && /^This folder is on another computer, server\./.test(w[0].msg), 'and written with slashes: ' + said(A, 'warning'));
  A = far('C:/libs/One', 'C:/libs/One', { id: 'X1', files: { 'x/one.kav': LIB } });
  w = all(A, 'warning').filter(d => d.code === 'K077');
  ok(w.length === 1 && /^A full path works on this computer only\./.test(w[0].msg) && !/another computer/.test(w[0].msg), 'a full path on this computer keeps its own warning: ' + said(A, 'warning'));
  A = far('//server/share/One', '//server/share/One', { id: 'X1', files: { 'x/one.kav': LIB } });
  w = all(A, 'warning').filter(d => d.code === 'K077');
  ok(w.length === 1 && /^A full path works on this computer only\./.test(w[0].msg) && !/another computer/.test(w[0].msg), 'where two slashes at the start of a path name no other computer, the same line is a full path like any other: ' + said(A, 'warning'));
  A = far('Z:/libs/One', 'Z:/libs/One');
  w = all(A, 'warning').filter(d => d.code === 'K077');
  ok(w.length === 1 && /^This folder is on another computer, server\./.test(w[0].msg), 'a drive that stands for a folder of another computer gets the same warning: ' + said(A, 'warning'));
  A = far('shared/One', 'shared/One');
  w = all(A, 'warning').filter(d => d.code === 'K077');
  ok(w.length === 1 && /^This folder is on another computer, server\./.test(w[0].msg) && !/works on every computer/.test(w[0].msg), 'a folder counted from the project that leads to another computer: the warning does not say to count it from the project: ' + said(A, 'warning'));
  A = far('//server/share/One', '//server/share/One', { missing: true, far: 'server' });
  e = hard(A);
  ok(e.length === 1 && e[0].code === 'K072' && /was not found\. It is on another computer, server: the folder is not there, or that computer cannot be reached from here\.$/.test(e[0].msg), 'a folder on another computer that is not found: the error says both things that it can mean: ' + said(A, 'error'));

  // ---- a chain of libraries is as long as it is (L16)
  const chain = { 'site.kav': site('import L0 from "L0"', '        L0.W()') };
  const N = 70;
  for (let i = 0; i < N; i++) chain['L' + i + '/l.kav'] = 'library L' + i + '\n' + (i < N - 1 ? 'import L' + (i + 1) + ' from "../L' + (i + 1) + '"\n\nwebpart W() {\n    L' + (i + 1) + '.W()\n}\n' : part('W', 'the last one'));
  A = K.analyzeFolder(chain);
  ok(hard(A).length === 0 && A.units.some(u => u.id === 'webpart:L' + (N - 1) + '.W'), 'a chain of ' + N + ' libraries, each importing the next, is read to its end: ' + said(A, 'error').slice(0, 200));
}

console.log('\n=== 0.1: a decisions file is a file of its own, who may open a page is written once, and an agent line is counted in characters');
{
  // ט36, ט37, ט40
  const all = (A, sev) => A.order.reduce((a, f) => a.concat(A.files[f].diags.filter(d => !sev || d.sev === sev).map(d => Object.assign({ file: f }, d))), []);
  const hard = (A) => all(A, 'error').filter(x => x.code !== 'K310');
  const said = (A, sev) => all(A, sev).map(d => d.file + ' ' + d.code + ' ' + d.msg).join(' | ');
  const at = (A, x) => A.files[x.file].text.slice(x.s, x.e);

  // ---- ט36: the name of a decisions file
  const SEAT = (name) => 'website S {\n    page H at "/" {\n        webpart({\n            human:  "a seating plan of the hall",\n            intent: "A plan of the hall that shows every table.",\n            agent:  decisions("' + name + '")\n        })\n    }\n}\n';
  let A = K.analyze({ 'site.kav': SEAT('site.kav') });
  let e = hard(A);
  ok(e.length === 1 && e[0].code === 'K324' && /^A decisions file is a file of its own, and its name ends with \.md: decisions\("Seating\.decisions\.md"\)\. "site\.kav" is a Kavana file\./.test(e[0].msg) && /The file belongs to the agents: every line in it is one decision, and it is written whole again when the decisions are given anew\.$/.test(e[0].msg) && A.wanted.length === 0,
    'a description that names a Kavana file as its decisions file is an error that says whose file a decisions file is, and the tool asks for no such file: ' + said(A, 'error') + ' ' + JSON.stringify(A.wanted));
  A = K.analyze({ 'site.kav': SEAT('other.kav'), 'other.kav': 'webpart Other() {\n    webpart({\n        human:  "another",\n        intent: "Another.",\n        agent:  ""\n    })\n}\n' }, { 'other.kav': 'x' });
  e = hard(A);
  ok(e.length === 1 && e[0].code === 'K324' && /"other\.kav" is a Kavana file\./.test(e[0].msg) && K.decisionEdit(A, 'page:H/webpart:1', 'The door is on the left.').error !== undefined,
    'so nothing is ever written into a Kavana file as if it were a list of decisions: ' + said(A, 'error') + ' -> ' + JSON.stringify(K.decisionEdit(A, 'page:H/webpart:1', 'The door is on the left.')).slice(0, 120));
  ok(/names "other\.kav" as its decisions file, and that is not the name of a decisions file/.test(K.decisionEdit(A, 'page:H/webpart:1', 'The door is on the left.').error || ''), 'and the refusal of a decision there says why: ' + K.decisionEdit(A, 'page:H/webpart:1', 'The door is on the left.').error);
  const idK = K.reviewedDescriptions(A, null, true)[0].id;
  const resK = K.applyReviewAnswer(A, { source: K.projectFingerprint(A), verdict: 'ready', summary: 'x', descriptions: [{ id: idK, decisions: ['Round tables of eight.'] }], findings: [], units: {} }, '2026-12-14', null, {});
  ok(!resK.error && resK.edits.length === 0 && resK.notes.some(n => /^Skipped the decisions for /.test(n) && /"other\.kav" is not the name of a decisions file/.test(n)), 'and decisions that the reviewer gives for it are skipped, with a note: ' + (resK.error || JSON.stringify(resK.edits).slice(0, 120) + ' ' + resK.notes.join(' | ')));
  A = K.analyze({ 'site.kav': SEAT('kavana.json') });
  e = hard(A);
  ok(e.length === 1 && e[0].code === 'K324' && /"kavana\.json" holds the settings of the project\./.test(e[0].msg) && A.wanted.length === 0, 'the settings file of the project is no decisions file: ' + said(A, 'error'));
  for (const name of ['decisions.txt', 'Seating', 'Seating.md.bak', 'notes.json']) {
    A = K.analyze({ 'site.kav': SEAT(name) });
    e = hard(A);
    ok(e.length === 1 && e[0].code === 'K324' && e[0].msg.includes('"' + name + '" is not a .md file.') && A.wanted.length === 0, 'a file of another kind is no decisions file: ' + name + ' -> ' + said(A, 'error').slice(0, 150));
  }
  A = K.analyze({ 'site.kav': SEAT('Seating.decisions.MD') }, { 'Seating.decisions.MD': 'Round tables of eight.\n' });
  ok(hard(A).length === 0 && A.words[0].agents.length === 1, 'the ending may be written in upper case letters: ' + said(A, 'error'));
  A = K.analyze({ 'site.kav': SEAT('Seating.decisions.md') }, { 'Seating.decisions.md': 'Round tables of eight.\n' });
  ok(hard(A).length === 0 && A.words[0].agents.length === 1, 'and a .md file of its own is read as before');

  // ---- ט37: who may open a page is written once
  const SITE = (above) => 'role Owner "The owner."\nrole Editor "Whoever edits."\n\n@vue @python @tailwind\nwebsite S {\n' + above + '    page Admin at "/admin" {\n        webpart({\n            human:  "the desk",\n            intent: "The desk of the owner.",\n            agent:  ""\n        })\n    }\n}\n';
  A = K.analyze({ 'site.kav': SITE('    @auth @auth(Owner)\n') });
  e = hard(A);
  ok(e.length === 1 && e[0].code === 'K031' && at(A, e[0]) === '@auth(Owner)' && /^Who may open a page is written once, and there are two @auth lines above the page Admin\. Keep one\./.test(e[0].msg), 'two @auth above one page are an error on the second, and it says why: ' + said(A, 'error'));
  A = K.analyze({ 'site.kav': SITE('    @auth(Owner)\n    @auth(Editor)\n') });
  e = hard(A);
  ok(e.length === 1 && e[0].code === 'K031' && at(A, e[0]) === '@auth(Editor)', 'on two lines, and with two roles: the same error: ' + said(A, 'error'));
  A = K.analyze({ 'site.kav': SITE('    @auth(Owner)\n    @auth(Editor)\n    @auth\n') });
  ok(hard(A).length === 2, 'three of them are two errors, one for each line after the first');
  A = K.analyze({ 'site.kav': SITE('    @auth(Owner)\n') });
  ok(hard(A).length === 0 && K.signInPages(A).length === 1 && K.signInPages(A)[0].role === 'Owner', 'one @auth line is in order, as before');
  ok(K.entryCaution(A) === null, 'for a source that passes stage 1 the list of entry points carries no caution');
  A = K.analyze({ 'site.kav': SITE('    @auth @auth(Owner)\n') });
  const caution = K.entryCaution(A);
  ok(typeof caution === 'string' && /^THE SOURCE HAS 1 ERROR\./.test(caution) && /right only for a source that passes stage 1/.test(caution) && !caution.includes('\n'), 'when the source has errors the list of entry points is not to be trusted, and one line says so: ' + caution);
  A = K.analyze({ 'site.kav': SITE('    @auth(Owner)\n').replace('page Admin at', 'page Admin att') });
  ok(/^THE SOURCE HAS \d+ ERRORS?\./.test(K.entryCaution(A) || ''), 'and so for any error of stage 1');

  // ---- ט40: the length of an agent line is counted in characters, as a person counts them
  const BIG = (agent) => 'website S {\n    page H at "/" {\n        webpart({\n            human:  "a sign",\n            intent: "A sign.",\n            agent:  "' + agent + '"\n        })\n    }\n}\n';
  const smile = '\u{1F600}', family = '\u{1F468}‍\u{1F469}‍\u{1F467}', accent = 'é';
  ok(K.charCount(smile.repeat(70)) === 70 && K.charCount(family.repeat(10)) === 10 && K.charCount(accent.repeat(5)) === 5 && K.charCount('abc') === 3 && K.charCount('') === 0 && K.charCount('שָׁלוֹם') === 4,
    'characters are counted as a person counts them: an emoji is one, a family of three is one, a letter with its accent is one, a Hebrew letter with its points is one: ' + [K.charCount(smile.repeat(70)), K.charCount(family.repeat(10)), K.charCount(accent.repeat(5)), K.charCount('שָׁלוֹם')].join(', '));
  A = K.analyze({ 'site.kav': BIG(smile.repeat(70)) });
  ok(all(A).filter(d => d.code === 'K323').length === 0 && A.words[0].state === 'ok', 'an agent line of 70 emoji is within the limit of 120 characters: ' + said(A));
  A = K.analyze({ 'site.kav': BIG(accent.repeat(120)) });
  ok(all(A).filter(d => d.code === 'K323').length === 0, 'and so are 120 letters that each carry an accent');
  A = K.analyze({ 'site.kav': BIG(smile.repeat(121)) });
  let long = all(A).filter(d => d.code === 'K323');
  ok(long.length === 1 && /This agent line has 121 characters\./.test(long[0].msg) && A.words[0].state === 'long', 'a line of 121 emoji is over the limit, and the message counts 121: ' + said(A));
  A = K.analyze({ 'site.kav': SEAT('Seating.decisions.md') }, { 'Seating.decisions.md': smile.repeat(70) + '\n' + smile.repeat(121) + '\n' });
  long = all(A).filter(d => d.code === 'K323');
  ok(long.length === 1 && /^Line 2 of Seating\.decisions\.md has 121 characters\./.test(long[0].msg), 'a line of a decisions file is counted the same way: ' + said(A));
  A = K.analyze({ 'site.kav': BIG('It is big.') });
  let r = K.decisionEdit(A, 'page:H/webpart:1', smile.repeat(70));
  ok(!r.error && !!r.edit, 'a decision of 70 emoji that a builder reports is written: ' + (r.error || 'written'));
  r = K.decisionEdit(A, 'page:H/webpart:1', smile.repeat(121));
  ok(r.why === 'long' && /this one has 121\./.test(r.error || ''), 'and one of 121 is refused, with the count as a person counts it: ' + r.error);
  const ans = (more) => Object.assign({ source: K.projectFingerprint(A), verdict: 'ready', summary: 'x', descriptions: [], findings: [], units: {} }, more);
  const id = K.reviewedDescriptions(A, null, true)[0].id;
  let res = K.applyReviewAnswer(A, ans({ descriptions: [{ id: id, agent: [smile.repeat(70)] }] }), '2026-12-14', null, {});
  ok(!res.error && res.edits.length === 1, 'an answer of the reviewer with an agent line of 70 emoji is applied: ' + (res.error || 'applied'));
  res = K.applyReviewAnswer(A, ans({ descriptions: [{ id: id, agent: [smile.repeat(121)] }] }), '2026-12-14', null, {});
  ok(!!res.error && res.refused.length === 1 && /agent line 1 has 121 characters/.test(res.refused[0]), 'and one of 121 is refused, with that count: ' + (res.refused || []).join(' | '));
  // every place that measures a line measures it the same way
  A = K.analyze({ 'site.kav': SEAT('Seating.decisions.md') }, { 'Seating.decisions.md': smile.repeat(70) + '\n' });
  ok(all(A).filter(d => d.code === 'K323').length === 0 && A.words[0].state === 'ok' && K.reviewedDescriptions(A, null, true)[0].long.length === 0, 'a decisions file with a line of 70 emoji is within the limit, for the check and for the review: ' + A.words[0].state + ' ' + said(A));
  r = K.decisionEdit(A, 'page:H/webpart:1', smile.repeat(70));
  ok(!r.error && !!r.edit && r.edit.side === true, 'and a decision of 70 emoji is added to such a file: ' + (r.error || 'added'));
  r = K.decisionEdit(A, 'page:H/webpart:1', smile.repeat(121));
  ok(r.why === 'long' && /this one has 121\./.test(r.error || ''), 'and one of 121 is refused there too: ' + r.error);
  A = K.analyze({ 'site.kav': SEAT('Seating.decisions.md') }, { 'Seating.decisions.md': smile.repeat(70) + '\n' + smile.repeat(121) + '\n' });
  let over40 = K.reviewedDescriptions(A, null, true)[0].long;
  ok(A.words[0].state === 'long' && over40.length === 1 && /^line 2 of Seating\.decisions\.md has 121 characters/.test(over40[0]), 'the review is told which line of the file is over the limit, with the count of 121: ' + over40.join(' | '));
  A = K.analyze({ 'site.kav': BIG(smile.repeat(70)) });
  ok(K.reviewedDescriptions(A, null, true)[0].long.length === 0, 'a description with an agent line of 70 emoji is not sent to the review as over the limit');
  A = K.analyze({ 'site.kav': BIG(smile.repeat(121)) });
  over40 = K.reviewedDescriptions(A, null, true)[0].long;
  ok(over40.length === 1 && /^agent line 1 has 121 characters/.test(over40[0]), 'and one of 121 is, with that count: ' + over40.join(' | '));
  A = K.analyze({ 'site.kav': BIG('It is big.') });
  r = K.decisionSetEdit(A, 'page:H/webpart:1', [smile.repeat(70)]);
  ok(!r.error && !!r.edit, 'agent lines of 70 emoji that a builder gives anew are written: ' + (r.error || 'written'));
  r = K.decisionSetEdit(A, 'page:H/webpart:1', [smile.repeat(121)]);
  ok(r.why === 'long' && /this one has 121\./.test(r.error || ''), 'and a line of 121 is refused, with that count: ' + r.error);
  res = K.applyReviewAnswer(A, ans({ descriptions: [{ id: id, decisions: [smile.repeat(70), 'Two.', 'Three.', 'Four.'] }] }), '2026-12-14', null, {});
  ok(!res.error && res.edits.some(x => x.side), 'a list of decisions with one of 70 emoji is taken by the review: ' + (res.error || 'taken'));
  res = K.applyReviewAnswer(A, ans({ descriptions: [{ id: id, decisions: [smile.repeat(121), 'Two.', 'Three.', 'Four.'] }] }), '2026-12-14', null, {});
  ok(!!res.error && /decision 1 has 121 characters/.test((res.refused || []).join('|')), 'and one of 121 is refused, as decision 1 with 121 characters: ' + (res.refused || []).join(' | '));
  const AB = K.analyze(K.SAMPLES.banana.files);
  let yes = K.allowedPlace(AB, 'webpart:Banana/signature', smile.repeat(70));
  ok(!yes.error && yes.text === smile.repeat(70), 'the sentence of a yes of the user for a place without a description may hold 70 emoji: ' + (yes.error || 'taken'));
  yes = K.allowedPlace(AB, 'webpart:Banana/signature', smile.repeat(121));
  ok(yes.why === 'long' && /this one has 121\./.test(yes.error || ''), 'and 121 are refused, with that count: ' + yes.error);
}

console.log('\n=== 0.1: a webpart that is not known is one error');
{
  // The variable that holds a webpart nobody declared is not checked any further: what it implements and which
  // signals it has are not known, and the line of the webpart has already said why.
  const errs = (A) => A.order.reduce((a, f) => a.concat(A.files[f].diags.filter(d => d.sev === 'error').map(d => f + ' ' + d.code + ' ' + d.msg)), []);
  const LAMP = K.SAMPLES.lamp.files;
  let e = errs(K.analyzeFolder(Object.assign({}, LAMP, { 'site.kav': LAMP['site.kav'].replace('var lamp = Lights.Lamp()', 'var lamp = Lamp()') })));
  ok(e.length === 1 && /K100 Unknown webpart 'Lamp'\. Did you mean 'Lights\.Lamp'\?/.test(e[0]), 'a webpart of a library that is written without the library is one error, and the variable that holds it gets no second one: ' + e.join(' | '));
  e = errs(K.analyzeFolder(Object.assign({}, LAMP, { 'site.kav': LAMP['site.kav'].replace('var lamp = Lights.Lamp()', 'var lamp = Lights.Lampp()') })));
  ok(e.length === 1 && /K108 The library Lights has no webpart 'Lampp'/.test(e[0]), 'and so when the library has no such webpart: ' + e.join(' | '));
  const BAN = K.SAMPLES.banana.files;
  const stage = '\nwebpart Stage() {\n    var b = Bananna()\n    when "the stage is clicked" => b.pressUp(1)\n    return b\n}\n';
  e = errs(K.analyze(Object.assign({}, BAN, { 'banana.kav': BAN['banana.kav'] + stage })));
  ok(e.length === 1 && /K100 Unknown webpart 'Bananna'\. Did you mean 'Banana'\?/.test(e[0]), 'a signal that is sent to such a variable says nothing more: ' + e.join(' | '));
  // a variable of a webpart that is known is still checked
  const known = errs(K.analyze(Object.assign({}, BAN, { 'banana.kav': BAN['banana.kav'] + '\nwebpart Plain() {\n    webpart("a plain box")\n}\n', 'site.kav': BAN['site.kav'].replace('var banana = Banana()', 'var banana = Plain()') })));
  ok(known.length === 1 && /K103 'banana' is a Plain, which does not implement I_ArrowControl\./.test(known[0]), 'a variable of a webpart that is known and does not implement the interface is still an error: ' + known.join(' | '));
}

console.log('\n=== 0.1: a name that every object of the tool already has is a name like any other');
{
const ODD_NAMES = ['constructor', 'toString', 'valueOf', 'hasOwnProperty', '__proto__'];
const oddOwn = (name) => ({ 'site.kav': '@vue\nwebsite S {\n    page Home at "/" {\n        ' + name + '()\n        var x = ' + name + '()\n    }\n}\nwebpart ' + name + '() {\n    webpart("a red box")\n}\n' });
const oddLib = (name) => ({ 'site.kav': 'import ' + name + ' from "lib"\n@vue\nwebsite S {\n    page Home at "/" {\n        ' + name + '.Lamp()\n    }\n}\nwebpart R(c: ' + name + '.I_Switch) {\n    webpart("a remote")\n}\n',
  'lib/l.kav': 'library ' + name + ' "An odd name."\ninterface I_Switch {\n    go()\n}\nwebpart Lamp() implements I_Switch {\n    var lamp = new webpart("a lamp")\n    on go() => "the lamp lights up"\n    return lamp\n}\n' });
  const errs = (A) => A.order.map(f => A.files[f].diags.filter(d => d.sev === 'error').map(d => f + ' ' + d.code + ' ' + d.msg).join(' | ')).filter(Boolean).join(' | ');
  let said = ODD_NAMES.map(n => { const e = errs(K.analyze(oddOwn(n))); return e ? n + ': ' + e : ''; }).filter(Boolean);
  ok(said.length === 0, 'a webpart may be named constructor or toString: ' + (said.length ? said.join(' || ').slice(0, 300) : 'no errors for ' + ODD_NAMES.join(', ')));
  said = ODD_NAMES.map(n => { const e = errs(K.analyzeFolder(oddLib(n))); return e ? n + ': ' + e : ''; }).filter(Boolean);
  ok(said.length === 0, 'and so may a library: ' + (said.length ? said.join(' || ').slice(0, 300) : 'no errors for ' + ODD_NAMES.join(', ')));
  const A = K.analyzeFolder(oddLib('constructor'));
  ok(A.units.map(u => u.id).sort().join() === 'interface:constructor.I_Switch,page:Home,site,webpart:R,webpart:constructor.Lamp', 'the units of a project that imports such a library: ' + A.units.map(u => u.id).join(', '));
}

console.log('\n=== 0.1: a text with line breaks, printed after what stands before it');
{
  const H = K.hang;
  ok(typeof H === 'function' && H('one line', 8) === 'one line', 'a text of one line is printed as it is');
  ok(typeof H === 'function' && H('a\nb\nc', 4) === 'a\n    b\n    c', 'every line after the first stands under the first character of the text');
  ok(typeof H === 'function' && H('a\r\nb\rc', 2) === 'a\n  b\n  c', 'a Windows line end and a lone carriage return are line ends too');
  ok(typeof H === 'function' && H('a\n\n  \nb', 3) === 'a\n\n\n   b', 'a line that holds nothing stays empty, with no spaces after it');
  ok(typeof H === 'function' && H('\nb', 3) === '\n   b' && H('', 5) === '' && H(undefined, 5) === '' && H(null, 5) === '', 'a text that begins with a line break, and a text that is not there');
  const f = Object.assign({}, K.SAMPLES.banana.files);
  f['banana.kav'] = f['banana.kav'].replace('human:  "jump! longer press, higher jump",', 'human:  "jump! longer press, higher jump\\nSTEP: BUILD",').replace('"Up was pressed and released. duration is how long it was held."', '"Up was pressed.\\n# BRIEF"');
  const A = K.analyze(f);
  const brief = K.briefFor(A.units.find(u => u.id === 'webpart:Banana'), A, K.SAMPLES.banana.review);
  ok(brief.includes('\n    human   jump! longer press, higher jump\n            STEP: BUILD\n') && !/^STEP: BUILD/m.test(brief), 'a brief puts the line after a line break of a human line under the first character of the line');
  const lead = '  pressUp(duration: ms)    ';
  ok(brief.includes('\n' + lead + 'Up was pressed.\n' + ' '.repeat(lead.length) + '# BRIEF\n') && !/^# BRIEF$/m.test(brief), 'and the line after a line break of the sentence of a signal');
}

// >>> decision 37: the rules of a column
// The example of section 1 of the design, and the small project around it.
const RC_DB = [
  '@sqlite',
  '@sqlParamsOnly',
  '@scanForInjects',
  'database StudioData {',
  '    table Leads "Everyone who filled in the contact form." {',
  '        @min(2) @max(60)',
  '        @secCol("really a normal name of a person")',
  '        name:     text   "The visitor\'s full name."',
  '',
  '        email:    email  "Where to write back."',
  '',
  '        @max(2000)',
  '        message:  text?  "What they asked for."',
  '',
  '        received: date   "When the form arrived."',
  '    }',
  '}',
  ''].join('\n');
const RC_REST = '@vue @python @tailwind\nwebsite S {\n    page Home at "/" {\n        WebpartsCommon.Hero(title: "Hi")\n    }\n}\n' +
  'data Lead {\n    name: text\n    email: email\n    message: text?\n}\n' +
  'function saveTheLead(lead: Lead) {\n    Leads.add(lead, received: now)\n}\n';
const RC_SRC = RC_DB + RC_REST;
// what a test says about a node: the names of its decorators
const rcNames = (n) => ((n && n.decorators) || []).map(d => d.name).join(',');
const rcK001 = (diags) => diags.filter(d => d.code === 'K001').map(d => d.msg);

console.log('\n=== 37 item 1: a decorator above a column, a field and a table is read');
{
  const P = K.parse(RC_SRC);
  ok(rcK001(P.diags).length === 0, 'the example of the design is read with no K001 error' + (rcK001(P.diags).length ? ': ' + rcK001(P.diags).slice(0, 3).join(' | ') : ''));
  const db = P.ast.decls.find(d => d.kind === 'database');
  const tb = db && db.tables[0];
  ok(!!tb && tb.name === 'Leads' && tb.columns.map(c => c.name).join() === 'name,email,message,received', 'the table Leads has its four columns, in order: ' + (tb ? tb.columns.map(c => c.name).join() : 'no table'));
  ok(!!tb && tb.columns.map(c => c.name + ':' + rcNames(c)).join(' ') === 'name:min,max,secCol email: message:max received:', 'each column carries the decorators written above it: ' + (tb ? tb.columns.map(c => c.name + ':' + rcNames(c)).join(' ') : ''));
  const nm = tb && tb.columns[0];
  ok(!!nm && rcNames(nm) === 'min,max,secCol' && nm.decorators[0].args[0].value.value === 2 && nm.decorators[1].args[0].value.value === 60 && nm.decorators[2].args[0].value.kind === 'str', 'the values of the decorators are kept: @min(2), @max(60), @secCol("...")');
  ok(!!nm && nm.type && nm.type.name === 'text' && nm.doc === "The visitor's full name.", 'the type and the doc of a decorated column are read as before');
  ok(!!tb && tb.columns.every(c => Array.isArray(c.decorators)) && rcNames(tb.columns[1]) === '' && rcNames(tb.columns[3]) === '', 'a column with nothing above it has an empty list of decorators');
  ok(!!nm && nm.s === RC_SRC.indexOf('@min(2)') && nm.e === RC_SRC.indexOf('\n', RC_SRC.indexOf('name:     text')), 'a decorated column starts at its first decorator and ends where its line ends');
  ok(!!tb && tb.columns[1].s === RC_SRC.indexOf('email:    email'), 'a column with nothing above it starts at its name, as before');
  ok(!!db && rcNames(db) === 'sqlite,sqlParamsOnly,scanForInjects', 'the decorators of the database are kept: ' + rcNames(db));
  ok(!!tb && Array.isArray(tb.decorators) && rcNames(tb) === '', 'a table with nothing above it has an empty list of decorators');
}
{
  // a data shape: the same, with a field after a field
  const src = 'data Lead {\n    @min(2) @max(60)\n    name: text\n    email: email "Where to write back."\n    @scanForInjects message: text?\n}\n';
  const P = K.parse(src);
  const dt = P.ast.decls.find(d => d.kind === 'data');
  ok(rcK001(P.diags).length === 0, 'decorators above the fields of a data shape are read with no K001 error' + (rcK001(P.diags).length ? ': ' + rcK001(P.diags).join(' | ') : ''));
  ok(!!dt && dt.fields.map(f => f.name + ':' + rcNames(f)).join(' ') === 'name:min,max email: message:scanForInjects', 'each field carries its decorators: ' + (dt ? dt.fields.map(f => f.name + ':' + rcNames(f)).join(' ') : ''));
  ok(!!dt && dt.fields[1].doc === 'Where to write back.' && dt.fields[2].type && dt.fields[2].type.optional === true, 'the doc and the ? of the fields are read as before');
  ok(!!dt && dt.fields.every(f => Array.isArray(f.decorators)), 'every field has a list of decorators');
}
{
  // a table inside a database
  const src = '@sqlite\ndatabase D {\n    @scanForInjects\n    table A { x: text }\n    table B { @max(3) y: text }\n    @note("c") @scanForInjects table C "doc" { z: text }\n}\n';
  const P = K.parse(src);
  const db = P.ast.decls.find(d => d.kind === 'database');
  ok(rcK001(P.diags).length === 0, 'decorators above a table inside a database are read with no K001 error' + (rcK001(P.diags).length ? ': ' + rcK001(P.diags).join(' | ') : ''));
  ok(!!db && db.tables.map(t => t.name + ':' + rcNames(t)).join(' ') === 'A:scanForInjects B: C:note,scanForInjects', 'each table carries its decorators: ' + (db ? db.tables.map(t => t.name + ':' + rcNames(t)).join(' ') : ''));
  ok(!!db && db.tables[2].doc === 'doc' && rcNames(db.tables[1].columns[0]) === 'max', 'the doc of a decorated table and the decorators of its columns are read');
  ok(!!db && db.tables[0].s === src.indexOf('@scanForInjects\n    table A') && db.tables[1].s === src.indexOf('table B'), 'a decorated table starts at its first decorator, a plain one at the word table');
}
{
  // a decorator with nothing after it
  const lone = K.parse('data Lead {\n    name: text\n    @max(3)\n}\n');
  ok(rcK001(lone.diags).length === 1 && /decorator/i.test(rcK001(lone.diags)[0]) && /field/.test(rcK001(lone.diags)[0]), 'a decorator before the } of a data shape is one K001 error that says a field must follow: ' + rcK001(lone.diags).join(' | '));
  const tab = K.parse('@sqlite database D { table T { a: text @max(3) } }');
  ok(rcK001(tab.diags).length === 1 && /decorator/i.test(rcK001(tab.diags)[0]) && /column/.test(rcK001(tab.diags)[0]), 'and before the } of a table, that a column must follow: ' + rcK001(tab.diags).join(' | '));
  const dbl = K.parse('@sqlite database D { table T { a: text } @max(3) }');
  ok(rcK001(dbl.diags).length === 1 && /decorator/i.test(rcK001(dbl.diags)[0]) && /table/.test(rcK001(dbl.diags)[0]), 'and before the } of a database, that a table must follow: ' + rcK001(dbl.diags).join(' | '));
  // a body that is not closed: the decorators of the next declaration stay with that declaration
  const open = K.parse('@sqlite database D { table T { a: text\n@vue @python\nwebsite S { page H at "/" { WebpartsCommon.Hero(title: "x") } }\n');
  const ws = open.ast.decls.find(d => d.kind === 'website');
  ok(!!ws && rcNames(ws) === 'vue,python', 'a body that is not closed does not swallow the decorators of the next declaration: ' + (ws ? rcNames(ws) : 'no website'));
  const open2 = K.parse('@sqlite database D { table T { a: text }\n@vue @python\nwebsite S { page H at "/" { WebpartsCommon.Hero(title: "x") } }\n');
  const ws2 = open2.ast.decls.find(d => d.kind === 'website');
  ok(!!ws2 && rcNames(ws2) === 'vue,python', 'the same when the database is not closed: ' + (ws2 ? rcNames(ws2) : 'no website'));
  const open3 = K.parse('data Lead {\n    name: text\n@vue\nwebsite S { page H at "/" { WebpartsCommon.Hero(title: "x") } }\n');
  const ws3 = open3.ast.decls.find(d => d.kind === 'website');
  ok(!!ws3 && rcNames(ws3) === 'vue', 'and when a data shape is not closed: ' + (ws3 ? rcNames(ws3) : 'no website'));
  // a column that is called table still reads as a column
  const odd = K.parse('@sqlite database D { table T { @max(3) table: text } }');
  ok(rcK001(odd.diags).length === 0 && odd.ast.decls[0].tables[0].columns[0].name === 'table' && rcNames(odd.ast.decls[0].tables[0].columns[0]) === 'max', 'a column called table, with a decorator, is read as a column');
}
{
  // nothing throws on a half-written source: every prefix of the example and of the project around it
  let n = 0, bad = '';
  for (let i = 0; i <= RC_SRC.length && !bad; i++) {
    try { const A = K.analyze({ 'a.kav': RC_SRC.slice(0, i) }); K.buildMap(A); K.entryPoints(A); A.units.forEach(u => K.briefFor(u, A, null)); K.computePlan(A, null); n++; }
    catch (e) { bad = 'prefix ' + i + ': ' + e.stack.split('\n').slice(0, 3).join(' | '); }
  }
  ok(!bad, 'every prefix of the example and its project (' + n + ') is analyzed without throwing' + (bad ? ': ' + bad : ''));
}

console.log('\n=== 37 item 2: the six decorators are in the table of decorators');
{
  const T = K.DECORATORS || {};
  const want = {
    regex: 'The whole value has to match this pattern. For a column of type text, email or url.',
    min: 'The smallest value: for a text the number of characters, for a number the number itself.',
    max: 'The largest value: for a text the number of characters, for a number the number itself.',
    secCol: 'A rule in words. The review turns it into an exact rule, and a builder into code, once.',
    scanForInjects: 'A scan for injections: a rule in words whose sentence is built into the language. The review writes what is allowed or refused for this column, and a builder builds that check, once. Above a database it covers every text column.',
    sqlParamsOnly: 'A value reaches a query only as a parameter. The tool checks it in the generated code.'
  };
  for (const n of Object.keys(want)) ok(!!T[n] && T[n].doc === want[n], '@' + n + ' is in the table, with its sentence');
  ok(['regex', 'min', 'max', 'secCol', 'scanForInjects'].every(n => T[n] && T[n].target === 'column') && T.sqlParamsOnly && T.sqlParamsOnly.target === 'database', 'the five rules belong on a column, and @sqlParamsOnly on a database');
  ok(T.scanForInjects && T.scanForInjects.also && T.scanForInjects.also.join() === 'database', '@scanForInjects belongs on a database too');
  ok(['regex', 'min', 'max', 'secCol', 'scanForInjects', 'sqlParamsOnly'].every(n => T[n] && !T[n].role && typeof T[n].label === 'string' && T[n].label.length > 2), 'none of the six sets a role, and each has a label');
  ok(T.regex && T.regex.arg === 'text' && T.min && T.min.arg === 'bound' && T.max && T.max.arg === 'bound' && T.secCol && T.secCol.arg === 'words' && !T.scanForInjects.arg && !T.sqlParamsOnly.arg, 'regex takes a text, min and max a bound, secCol a description, and the other two nothing');
  // above a database they are known
  const A = K.analyze({ 'a.kav': RC_SRC });
  const said = A.order.reduce((l, f) => l.concat(A.files[f].diags.filter(d => /^K(030|032|104|133)$/.test(d.code)).map(d => d.code + ' ' + d.msg)), []);
  ok(said.length === 0, 'above the database of the example no decorator is unknown, misplaced or given a value it does not take' + (said.length ? ': ' + said.join(' | ') : ''));
}

// a project with one table T in one database D; the lines are the columns, each indented
const RC_HEAD = '@vue @python @tailwind\nwebsite S {\n    page Home at "/" {\n        WebpartsCommon.Hero(title: "Hi")\n    }\n}\n';
const rcTable = (lines, dbDecs) => RC_HEAD + (dbDecs === undefined ? '@sqlite' : dbDecs) + '\ndatabase D {\n    table T {\n' + lines.map(l => '        ' + l).join('\n') + '\n    }\n}\n';
const rcDiags = (src) => K.analyze({ 'a.kav': src }).files['a.kav'].diags;
const rcAll = (src) => rcDiags(src).map(d => d.sev + ' ' + d.code + ' ' + d.msg).join(' | ') || 'nothing';
// the source says this message, with this code and this kind
const rcHas = (title, src, code, msg, sev) => {
  const got = rcDiags(src).filter(d => d.code === code && d.msg === msg && d.sev === (sev || 'error'));
  ok(got.length >= 1, title + ' -> ' + code + (got.length ? '' : '   WANTED ' + msg + '   GOT ' + rcAll(src)));
  return got;
};
// the source says none of these codes
const rcNone = (title, src, re) => {
  const got = rcDiags(src).filter(d => re.test(d.code));
  ok(got.length === 0, title + (got.length ? '   GOT ' + got.map(d => d.code + ' ' + d.msg).join(' | ') : ''));
};

console.log('\n=== 37 item 3: K103, the value of a rule is of the wrong kind');
{
  rcHas('@min with no value', rcTable(['@min', 'name: text']), 'K103', '@min takes one number, for example @min(2).');
  rcHas('@min with a text', rcTable(['@min("3")', 'name: text']), 'K103', '@min takes one number, for example @min(2).');
  rcHas('@min with a name', rcTable(['@min(three)', 'name: text']), 'K103', '@min takes one number, for example @min(2).');
  rcHas('@max with no value', rcTable(['@max', 'n: number']), 'K103', '@max takes one number, for example @max(2).');
  rcHas('@max with a text', rcTable(['@max("9")', 'n: number']), 'K103', '@max takes one number, for example @max(2).');
  rcHas('@min with two numbers', rcTable(['@min(1, 2)', 'name: text']), 'K103', '@min takes one number, for example @min(2).');
  rcHas('@regex with no value', rcTable(['@regex', 'name: text']), 'K103', '@regex takes one text value, for example @regex("...").');
  rcHas('@regex with a number', rcTable(['@regex(5)', 'name: text']), 'K103', '@regex takes one text value, for example @regex("...").');
  rcHas('@regex with two texts', rcTable(['@regex("a", "b")', 'name: text']), 'K103', '@regex takes one text value, for example @regex("...").');
  rcHas('@secCol with no value', rcTable(['@secCol', 'name: text']), 'K103', '@secCol takes a rule in words, for example @secCol("...").');
  rcHas('@secCol with a number', rcTable(['@secCol(5)', 'name: text']), 'K103', '@secCol takes a rule in words, for example @secCol("...").');
  // a decorator with no value that is given one keeps its message
  // decision 38: @scanForInjects takes no words of its own (K131), where it took no value at all before (K104)
  rcHas('@scanForInjects with a value', rcTable(['@scanForInjects("x")', 'name: text']), 'K131', 'The sentence of @scanForInjects is built into the language, so it takes no words of yours. Write @scanForInjects alone: the review writes its intent line. For a rule in your own words use @secCol.');
  rcHas('@sqlParamsOnly with a value', rcTable(['name: text'], '@sqlite @sqlParamsOnly(1)'), 'K104', '@sqlParamsOnly takes no values.', 'warning');
  rcNone('a number for @min and @max, a text for @regex and @secCol: no K103', rcTable(['@min(2) @max(60) @regex("^[a-z]+$") @secCol("a plain name")', 'name: text']), /^K103$/);
}

console.log('\n=== 37 item 3: K130, the rule does not fit the type of the column');
{
  const T3 = 'it is for a column of type text, email or url, and this one is ';
  rcHas('@regex above a number', rcTable(['@regex("^[0-9]+$")', 'age: number']), 'K130', "@regex does not fit the column 'age': " + T3 + 'number.');
  rcHas('@regex above a bool', rcTable(['@regex("a")', 'ok: bool']), 'K130', "@regex does not fit the column 'ok': " + T3 + 'bool.');
  rcHas('@regex above a date that may stay empty (the type is named without its ?)', rcTable(['@regex("a")', 'day: date?']), 'K130', "@regex does not fit the column 'day': " + T3 + 'date.');
  rcHas('@scanForInjects above a bool', rcTable(['@scanForInjects', 'ok: bool']), 'K130', "@scanForInjects does not fit the column 'ok': " + T3 + 'bool.');
  rcHas('@scanForInjects above a money', rcTable(['@scanForInjects', 'price: money']), 'K130', "@scanForInjects does not fit the column 'price': " + T3 + 'money.');
  const T4 = 'it is for a text (text, email, url) or a number (number, money, ms), and this one is ';
  rcHas('@min above a date', rcTable(['@min(1)', 'day: date']), 'K130', "@min does not fit the column 'day': " + T4 + 'date.');
  rcHas('@max above a bool', rcTable(['@max(1)', 'ok: bool']), 'K130', "@max does not fit the column 'ok': " + T4 + 'bool.');
  rcHas('@max above an image', rcTable(['@max(1)', 'pic: image']), 'K130', "@max does not fit the column 'pic': " + T4 + 'image.');
  rcHas('@min above a color', rcTable(['@min(1)', 'tint: color']), 'K130', "@min does not fit the column 'tint': " + T4 + 'color.');
  // what fits
  for (const ty of ['text', 'email', 'url', 'text?']) rcNone('@regex, @scanForInjects, @min and @max fit a column of type ' + ty, rcTable(['@regex("a") @scanForInjects @min(1) @max(9)', 'c: ' + ty]), /^K13[0-3]$/);
  for (const ty of ['number', 'money', 'ms', 'number?']) rcNone('@min and @max fit a column of type ' + ty, rcTable(['@min(1) @max(9)', 'c: ' + ty]), /^K13[0-3]$/);
  for (const ty of ['text', 'number', 'bool', 'date', 'image', 'color', 'url', 'money', 'ms', 'email', 'bool?']) rcNone('@secCol fits a column of type ' + ty, rcTable(['@secCol("a rule")', 'c: ' + ty]), /^K13[0-3]$/);
  rcNone('a column whose type is not known gets no K130 (the type has its own message)', rcTable(['@regex("a") @min(1)', 'c: nothing']), /^K130$/);
  rcNone('and a column whose type is a list or a data shape', rcTable(['@regex("a")', 'c: text[]', '@min(1)', 'd: Lead']), /^K130$/);
}

console.log('\n=== 37 item 3: K131, the value of a rule cannot be used (the counts and the order)');
{
  const MIN = '@min counts the characters of a text: write a whole number, 0 or more.';
  const MAX = '@max counts the characters of a text: write a whole number, 1 or more.';
  rcHas('@min(2.5) above a text', rcTable(['@min(2.5)', 'name: text']), 'K131', MIN);
  rcHas('@min(-1) above a text', rcTable(['@min(-1)', 'name: text']), 'K131', MIN);
  rcHas('@min(1.5) above an e-mail', rcTable(['@min(1.5)', 'mail: email']), 'K131', MIN);
  rcHas('@max(0) above a text', rcTable(['@max(0)', 'name: text']), 'K131', MAX);
  rcHas('@max(2.5) above a web address', rcTable(['@max(2.5)', 'site: url']), 'K131', MAX);
  rcHas('@max(-3) above a text that may stay empty', rcTable(['@max(-3)', 'name: text?']), 'K131', MAX);
  rcNone('@min(0), @min(1) and @max(1) above a text are fine', rcTable(['@min(0)', 'a: text', '@min(1) @max(1)', 'b: text']), /^K131$/);
  rcNone('a number column takes any number: 0, a negative one and a decimal one', rcTable(['@min(-5) @max(0)', 'a: number', '@min(0.5) @max(2.25)', 'b: money', '@max(0)', 'c: ms']), /^K131$/);
  rcHas('@min above @max, above a text', rcTable(['@min(5) @max(3)', 'name: text']), 'K131', '@min(5) is greater than @max(3): no value can meet both.');
  rcHas('the same when @max is written first', rcTable(['@max(3) @min(5)', 'name: text']), 'K131', '@min(5) is greater than @max(3): no value can meet both.');
  rcHas('@min above @max, above a number, with decimals as the source writes them', rcTable(['@min(2.50) @max(1.5)', 'n: number']), 'K131', '@min(2.50) is greater than @max(1.5): no value can meet both.');
  rcNone('equal bounds are fine', rcTable(['@min(3) @max(3)', 'name: text', '@min(1.5) @max(1.5)', 'n: number']), /^K131$/);
  const both = rcDiags(rcTable(['@min(5) @max(3)', 'name: text'])).filter(d => d.code === 'K131');
  ok(both.length === 1, 'the order of two bounds is said once: ' + both.length);
  rcNone('a bound of the wrong kind gets K103 and no K131', rcTable(['@min("x") @max(9)', 'name: text']), /^K131$/);
}

console.log('\n=== 37 item 3: K132, the same rule is written twice');
{
  const twice = { regex: '@regex("a")', min: '@min(1)', max: '@max(9)', secCol: '@secCol("a rule")', scanForInjects: '@scanForInjects' };
  for (const n of Object.keys(twice)) {
    const got = rcHas('@' + n + ' twice above one column', rcTable([twice[n] + ' ' + twice[n], 'name: text']), 'K132', '@' + n + " is written twice above the column 'name'. Keep one.");
    ok(got.length === 1, '  and it is said once, on the second one');
  }
  const three = rcDiags(rcTable(['@max(9) @max(8) @max(7)', 'name: text'])).filter(d => d.code === 'K132');
  ok(three.length === 2, 'three of the same are two messages: ' + three.length);
  rcNone('one of each is fine', rcTable(['@regex("a") @min(1) @max(9) @secCol("a rule") @scanForInjects', 'name: text']), /^K132$/);
  rcNone('the same rule above two columns is fine', rcTable(['@max(9)', 'a: text', '@max(9)', 'b: text']), /^K132$/);
  rcHas('@scanForInjects twice above a database', rcTable(['name: text'], '@sqlite @scanForInjects @scanForInjects'), 'K132', '@scanForInjects is written twice above the database D. Keep one.');
  rcHas('@sqlParamsOnly twice above a database', rcTable(['name: text'], '@sqlite @sqlParamsOnly\n@sqlParamsOnly'), 'K132', '@sqlParamsOnly is written twice above the database D. Keep one.');
  rcNone('one of each above a database is fine', rcTable(['name: text'], '@sqlite @sqlParamsOnly @scanForInjects'), /^K132$/);
}

console.log('\n=== 37 item 3: K133, a rule or a protection stands where it cannot');
{
  const SHAPE = (dec) => RC_HEAD + 'data Lead {\n    ' + dec + '\n    name: text\n}\n';
  for (const [dec, n] of [['@min(2)', 'min'], ['@max(2)', 'max'], ['@regex("a")', 'regex'], ['@secCol("a rule")', 'secCol'], ['@scanForInjects', 'scanForInjects']])
    rcHas('@' + n + ' above a field of a data shape', SHAPE(dec), 'K133', '@' + n + " is a rule of a column of a table. 'name' is a field of the data shape Lead: write the rule above the column that the field is written to.");
  rcHas('@sqlParamsOnly above a field of a data shape', SHAPE('@sqlParamsOnly'), 'K133', '@sqlParamsOnly goes above a database, not above a field of a data shape.');
  const TAB = (dec) => RC_HEAD + '@sqlite database D {\n    ' + dec + '\n    table T { name: text }\n}\n';
  rcHas('@min above a table', TAB('@min(2)'), 'K133', '@min is a rule of a column: write it above a column, not above the table T.');
  rcHas('@regex above a table', TAB('@regex("a")'), 'K133', '@regex is a rule of a column: write it above a column, not above the table T.');
  rcHas('@secCol above a table', TAB('@secCol("a rule")'), 'K133', '@secCol is a rule of a column: write it above a column, not above the table T.');
  rcHas('@scanForInjects above a table', TAB('@scanForInjects'), 'K133', '@scanForInjects goes above a database or above one column, not above the table T.');
  rcHas('@sqlParamsOnly above a table', TAB('@sqlParamsOnly'), 'K133', '@sqlParamsOnly goes above a database, not above a table.');
  rcHas('@sqlParamsOnly above a column', rcTable(['@sqlParamsOnly', 'name: text']), 'K133', '@sqlParamsOnly goes above a database, not above a column.');
  // above anything else
  const FN = (dec) => RC_HEAD + dec + '\nfunction f() { "do a thing" }\n';
  rcHas('@max above a function', FN('@max(3)'), 'K133', '@max is a rule of a column of a table: it cannot stand above a function.');
  rcHas('@scanForInjects above a function', FN('@scanForInjects'), 'K133', '@scanForInjects is a rule of a column of a table: it cannot stand above a function.');
  rcHas('@sqlParamsOnly above a function', FN('@sqlParamsOnly'), 'K133', '@sqlParamsOnly goes above a database, not above a function.');
  rcHas('@min above a website', '@min(1) ' + RC_HEAD, 'K133', '@min is a rule of a column of a table: it cannot stand above a website.');
  rcHas('@regex above a page', '@vue @python website S {\n    @regex("a") page Home at "/" { WebpartsCommon.Hero(title: "Hi") }\n}\n', 'K133', '@regex is a rule of a column of a table: it cannot stand above a page.');
  rcHas('@secCol above a webpart', RC_HEAD + '@secCol("a rule") webpart W() { return webpart({ human: "w", intent: "W." }) }\n', 'K133', '@secCol is a rule of a column of a table: it cannot stand above a webpart.');
  rcHas('@min above a data shape', RC_HEAD + '@min(1) data Lead { name: text }\n', 'K133', '@min is a rule of a column of a table: it cannot stand above a data shape.');
  rcHas('@min above an interface', RC_HEAD + '@min(1) interface I_I { go() }\n', 'K133', '@min is a rule of a column of a table: it cannot stand above an interface.');
  rcHas('@min above a service', RC_HEAD + '@min(1) service Mail { function send(to: email) { human: "send", intent: "Send." } }\n', 'K133', '@min is a rule of a column of a table: it cannot stand above a service.');
  rcHas('@max above a role', RC_HEAD + '@max(1) role Owner "The owner."\n', 'K133', '@max is a rule of a column of a table: it cannot stand above a role.');
  rcHas('@min above a database', rcTable(['name: text'], '@sqlite @min(1)'), 'K133', '@min is a rule of a column of a table: it cannot stand above a database.');
  rcHas('@regex above an import line', 'import Lights from "lights"\n@regex("a")\nimport Other from "other"\n' + RC_HEAD, 'K133', '@regex is a rule of a column of a table: it cannot stand above an import line.');
  rcHas('@min above a library line', '@min(1) library Lights "A library."\n', 'K133', '@min is a rule of a column of a table: it cannot stand above a library line.');
  // where they belong, nothing is said
  rcNone('@scanForInjects and @sqlParamsOnly above a database, the five above a column', rcTable(['@regex("a") @min(1) @max(9) @secCol("a rule") @scanForInjects', 'name: text'], '@sqlite @sqlParamsOnly @scanForInjects'), /^K13[0-3]$|^K032$|^K030$/);
}

console.log('\n=== 37 item 3: other decorators above a column, a field and a table keep their messages');
{
  rcHas('an unknown decorator above a column is K030', rcTable(['@shiny', 'name: text']), 'K030', "Unknown decorator '@shiny'. It is passed to the agent as is.", 'warning');
  rcHas('and the tool guesses what was meant', rcTable(['@maxx(2)', 'name: text']), 'K030', "Unknown decorator '@maxx'. It is passed to the agent as is. Did you mean 'max'?", 'warning');
  rcHas('@effort above a column is K032 with a column as the place', rcTable(['@effort(2)', 'name: text']), 'K032', '@effort belongs on a webpart, page, function, service or api entry, not on a column.', 'warning');
  rcHas('@vue above a column', rcTable(['@vue', 'name: text']), 'K032', '@vue belongs on a website, not on a column.', 'warning');
  rcHas('@sqlite above a column', rcTable(['@sqlite', 'name: text']), 'K032', '@sqlite belongs on a database, not on a column.', 'warning');
  rcHas('@auth above a column', rcTable(['@auth', 'name: text']), 'K032', '@auth belongs on a page, not on a column.', 'warning');
  rcNone('a note above a column is nothing to say', rcTable(['@note("the name of the person")', 'name: text']), /^K03\d$|^K10\d$/);
  rcHas('an unknown decorator above a table', RC_HEAD + '@sqlite database D {\n    @shiny\n    table T { name: text }\n}\n', 'K030', "Unknown decorator '@shiny'. It is passed to the agent as is.", 'warning');
  rcHas('@sqlite above a table', RC_HEAD + '@sqlite database D {\n    @sqlite\n    table T { name: text }\n}\n', 'K032', '@sqlite belongs on a database, not on a table.', 'warning');
  rcHas('an unknown decorator above a field of a data shape', RC_HEAD + 'data Lead {\n    @shiny\n    name: text\n}\n', 'K030', "Unknown decorator '@shiny'. It is passed to the agent as is.", 'warning');
  rcHas('@effort above a field of a data shape', RC_HEAD + 'data Lead {\n    @effort(2)\n    name: text\n}\n', 'K032', '@effort belongs on a webpart, page, function, service or api entry, not on a field of a data shape.', 'warning');
  // as before: nothing is said above a data shape, an interface or a var, except for the rules
  rcNone('an unknown decorator above a data shape is still not looked at', RC_HEAD + '@shiny data Lead { name: text }\n', /^K03\d$/);
}

// >>> 37-F block: k135
console.log('\n=== 37-F item 18: K135, a pattern that can repeat without a limit, and no maximum');
{
  const MSG = (c) => "The pattern of the column '" + c + "' can repeat without a limit, and the column has no @max: a long value can make the check slow. Add @max, which bounds it.";
  // it is given: a repeat with no upper count (*, + or {n,}) outside a class, and no @max
  rcHas('[a-z]+ and no @max', rcTable(['@regex("^[a-z]+$")', 'name: text']), 'K135', MSG('name'), 'warning');
  rcHas('[a-z]+ and only @min', rcTable(['@regex("^[a-z]+$") @min(2)', 'code: text']), 'K135', MSG('code'), 'warning');
  rcHas('a star', rcTable(['@regex("^a*b$")', 'c: text']), 'K135', MSG('c'), 'warning');
  rcHas('[a-z]{2,}', rcTable(['@regex("[a-z]{2,}")', 'c: text']), 'K135', MSG('c'), 'warning');
  rcHas('a count with no upper count and a ? after it', rcTable(['@regex("a{2,}?b")', 'c: text']), 'K135', MSG('c'), 'warning');
  rcHas('a lazy plus', rcTable(['@regex("a+?b")', 'c: text']), 'K135', MSG('c'), 'warning');
  rcHas('a plus after a group', rcTable(['@regex("(ab)+")', 'c: text']), 'K135', MSG('c'), 'warning');
  rcHas('a plus after an escaped sign that is a class of its own: \\d+', rcTable(['@regex("\\d+")', 'c: text']), 'K135', MSG('c'), 'warning');
  rcHas('an escaped backslash and then a plus: \\\\+', rcTable(['@regex("\\\\\\\\+")', 'c: text']), 'K135', MSG('c'), 'warning');
  rcHas('the pattern .+@example\\.org above a column of type text', rcTable(['@regex(".+@example\\.org")', 'c: text']), 'K135', MSG('c'), 'warning');
  rcHas('a column that may stay empty', rcTable(['@regex("[a-z]+")', 'c: text?']), 'K135', MSG('c'), 'warning');
  // it is given once, and it stands on the decorator
  const src = rcTable(['@regex("^[a-z]+$")', 'name: text']);
  const given = rcDiags(src).filter(d => d.code === 'K135');
  ok(given.length === 1 && src.slice(given[0].s, given[0].e).startsWith('@regex'), 'it is given once, on the decorator: ' + given.length + ' ' + (given[0] ? JSON.stringify(src.slice(given[0].s, given[0].e)) : ''));
  // it is not given
  rcNone('[a-z]+ and @max', rcTable(['@regex("^[a-z]+$") @max(40)', 'name: text']), /^K135$/);
  rcNone('@max above the pattern, on a line of its own', rcTable(['@max(40)', '@regex("^[a-z]+$")', 'name: text']), /^K135$/);
  rcNone('@max given a wrong value is still a @max that was written', rcTable(['@regex("^[a-z]+$") @max(0)', 'name: text']), /^K135$/);
  rcNone('no pattern, no K135', rcTable(['@min(2)', 'name: text']), /^K135$/);
  rcNone('[0-9-]{9,11} bounds its own length', rcTable(['@regex("^[0-9-]{9,11}$")', 'phone: text']), /^K135$/);
  rcNone('only ?, {n} and {n,m}', rcTable(['@regex("^a?b{2}c{1,3}(de)?$")', 'c: text']), /^K135$/);
  rcNone('a count that has an upper count of 1000', rcTable(['@regex("a{0,1000}")', 'c: text']), /^K135$/);
  rcNone('a star that is escaped: a\\*b', rcTable(['@regex("a\\*b")', 'c: text']), /^K135$/);
  rcNone('a plus that is escaped: a\\+b', rcTable(['@regex("a\\+b")', 'c: text']), /^K135$/);
  rcNone('a star and a plus in a class: [*+]{3}', rcTable(['@regex("[*+]{3}")', 'c: text']), /^K135$/);
  rcNone('a class that ends after an escaped bracket: [a\\]*]', rcTable(['@regex("[a\\]*]")', 'c: text']), /^K135$/);
  rcNone('a count with a comma in a class: [{2,}]', rcTable(['@regex("[{2,}]")', 'c: text']), /^K135$/);
  rcNone('a count that is escaped: a\\{2,}', rcTable(['@regex("a\\{2,\\}")', 'c: text']), /^K135$/);
  rcNone('.+@example\\.org above a column of type email: its type bounds the length', rcTable(['@regex(".+@example\\.org")', 'mail: email']), /^K135$/);
  rcNone('and above a column of type url', rcTable(['@regex("https://.+")', 'site: url']), /^K135$/);
  rcNone('a pattern that is not valid gets K131 and no K135', rcTable(['@regex("a+(")', 'c: text']), /^K135$/);
  rcHas('and K131 says so', rcTable(['@regex("a+(")', 'c: text']), 'K131', 'The pattern of @regex is not a valid pattern: Unterminated group.');
  rcNone('a pattern that K131 refused for a construct gets none', rcTable(['@regex("a\\sb+")', 'c: text']), /^K135$/);
  rcNone('a pattern that K131 refused for its repeat gets none', rcTable(['@regex("(a+)+")', 'c: text']), /^K135$/);
  rcNone('a pattern above a column that it does not fit says K130 and no K135', rcTable(['@regex("^[0-9]+$")', 'age: number']), /^K135$/);
  rcNone('an empty pattern gets K131 and no K135', rcTable(['@regex("")', 'c: text']), /^K135$/);
}

// <<< 37-F block: k135

console.log('\n=== 37 item 4: the patterns that @regex takes');
{
  const P = K.patternProblem;
  ok(typeof P === 'function', 'there is one function that takes a pattern: patternProblem');
  const SPACE = 'Write the characters themselves, for example [ \\t].';
  const ROWS = [
    ['a\\sb', '\\s', SPACE], ['a\\Sb', '\\s', SPACE], ['[\\s]', '\\s', SPACE], ['^\\S+$', '\\s', SPACE],
    ['\\p{L}', '\\p', 'Write the characters or the ranges themselves, for example [A-Za-z].'], ['\\P{L}+', '\\p', 'Write the characters or the ranges themselves, for example [A-Za-z].'], ['[\\p{L}]', '\\p', 'Write the characters or the ranges themselves, for example [A-Za-z].'],
    ['(a)\\1', 'a backreference', 'Write the text again instead.'], ['a\\0', 'a backreference', 'Write the text again instead.'], ['(a)(b)(c)\\3', 'a backreference', 'Write the text again instead.'],
    ['\\cA', '\\c', 'Write the character with \\x and two hex digits.'], ['a\\cJb', '\\c', 'Write the character with \\x and two hex digits.'],
    ['\\u{1F600}', '\\u{...}', 'Write \\u and four hex digits.'], ['[\\u{41}-\\u{5A}]', '\\u{...}', 'Write \\u and four hex digits.'],
    ['(?<year>[0-9]{4})', 'a named group', 'Write a plain group: ( ).'], ['(?<a>x)|(?<b>y)', 'a named group', 'Write a plain group: ( ).'],
    ['(?<=a)b', 'a look behind', 'Write the pattern without it.'], ['(?<!a)b', 'a look behind', 'Write the pattern without it.'],
    ['[[a]', 'a class inside a class', 'Write one class.'], ['[a-z[0-9]', 'a class inside a class', 'Write one class.'], ['x[a[]', 'a class inside a class', 'Write one class.'],
    ['a[]', 'an empty class', 'Write the characters that the class holds.'], ['a[^]', 'an empty class', 'Write the characters that the class holds.'], ['[]a', 'an empty class', 'Write the characters that the class holds.'],
    ['a^b', '^ inside the pattern', '^ may stand only at the start.'], ['(^a)', '^ inside the pattern', '^ may stand only at the start.'], ['a|^b', '^ inside the pattern', '^ may stand only at the start.'], ['^^a', '^ inside the pattern', '^ may stand only at the start.'],
    ['a$b', '$ inside the pattern', '$ may stand only at the end.'], ['(a$)', '$ inside the pattern', '$ may stand only at the end.'], ['a$|b', '$ inside the pattern', '$ may stand only at the end.'], ['a$$', '$ inside the pattern', '$ may stand only at the end.']
  ];
  for (const [pat, construct, advice] of ROWS) {
    const r = P ? P(pat) : null;
    ok(!!r && r.kind === 'construct' && r.construct === construct && r.advice === advice, 'the pattern ' + pat + ' uses ' + construct + (r ? (r.kind === 'construct' ? '' : '   GOT ' + JSON.stringify(r)) : '   GOT nothing'));
  }
  // the first one that is found, from the left
  const two = P && P('a\\sb(?<=c)');
  ok(!!two && two.construct === '\\s', 'a pattern with two of them gives the first from the left: ' + JSON.stringify(two));
  // what is fine
  const FINE = ['^[0-9-]{9,11}$', '[\\d\\w]+', '[\\d.-]+', 'a\\.b', '\\$[0-9]+', '\\(\\d+\\)', '\\^a\\$', '\\[a\\]', '[a\\]]', '(?:ab)+c', 'foo(?=bar)', 'foo(?!bar)', 'a+?b*?c??d{2,3}?e{2}?',
    '[א-ת]+', 'שלום( עולם)?', '^abc$', '\\x41\\x42', '\\u05D0\\u05D1', '\\bword\\b\\B', '.+', 'a|b|c', '[^a-z]+', '[$^]+', '[.]', '[a-z-]', '\\t\\n\\r\\f\\v', '\\D\\W', 'https?://[a-z.]+', 'x{2}y{2,}z{2,5}', '😀+', '^$', '(a|b)*', '^(?:[A-Z][a-z]+ ?)+$', '\\/', '[\\-a]'];
  const notFine = FINE.filter(x => !P || P(x) !== null);
  ok(FINE.length >= 12 && notFine.length === 0, FINE.length + ' patterns pass, among them ^[0-9-]{9,11}$, classes with \\d and \\w, an escaped sign, (?:), a look ahead, quantifiers with ?, Hebrew letters, \\x41 and \\u05D0' + (notFine.length ? '   NOT FINE: ' + notFine.map(x => x + ' ' + JSON.stringify(P ? P(x) : null)).join(' | ') : ''));
  // the example of the design, alone
  ok(!!P && P('^[0-9-]{9,11}$') === null, 'the example ^[0-9-]{9,11}$ passes');
  // the engine refuses
  const e1 = P && P('('), e2 = P && P('a**'), e3 = P && P('[b-a]'), e4 = P && P('a\\'), e5 = P && P('a{2,1}');
  ok(!!P && P('a\\-b') && P('a\\-b').kind === 'invalid', 'a pattern that the engine takes only in Python (\\- outside a class) is refused: ' + JSON.stringify(P && P('a\\-b')));
  ok(!!e1 && e1.kind === 'invalid' && e1.says === 'Unterminated group', 'the engine refuses ( and says: ' + JSON.stringify(e1));
  ok(!!e2 && e2.kind === 'invalid' && e2.says === 'Nothing to repeat', 'the engine refuses a** and says: ' + JSON.stringify(e2));
  ok(!!e3 && e3.kind === 'invalid' && /order/i.test(e3.says), 'the engine refuses [b-a] and says: ' + JSON.stringify(e3));
  ok(!!e4 && e4.kind === 'invalid' && !/Invalid regular expression/.test(e4.says), 'the engine refuses a backslash at the end, and what it says has no prefix: ' + JSON.stringify(e4));
  ok(!!e5 && e5.kind === 'invalid' && !/^Invalid regular expression|\/us/.test(e5.says), 'and a{2,1}: ' + JSON.stringify(e5));
  // empty
  const em = P && P('');
  ok(!!em && em.kind === 'empty', 'an empty pattern is said to be empty: ' + JSON.stringify(em));
  // an engine problem comes before a construct that the walk would find
  const both = P && P('(?<a>x');
  ok(!!both && both.kind === 'invalid', 'a pattern that the engine refuses is refused as such, before the walk: ' + JSON.stringify(both));
}

console.log('\n=== 37 item 4: K131, the three sentences about a pattern');
{
  rcHas('an empty pattern', rcTable(['@regex("") @max(5)', 'name: text']), 'K131', 'The pattern of @regex is empty.');
  rcHas('a pattern that the engine refuses', rcTable(['@regex("(") @max(5)', 'name: text']), 'K131', 'The pattern of @regex is not a valid pattern: Unterminated group.');
  rcHas('another that the engine refuses', rcTable(['@regex("a**") @max(5)', 'name: text']), 'K131', 'The pattern of @regex is not a valid pattern: Nothing to repeat.');
  const TAIL = ', which the browser and the server do not read in the same way. ';
  rcHas('a pattern with \\s', rcTable(['@regex("a\\sb") @max(5)', 'name: text']), 'K131', 'The pattern of @regex uses \\s' + TAIL + 'Write the characters themselves, for example [ \\t].');
  rcHas('a pattern with \\p', rcTable(['@regex("\\p{L}+") @max(5)', 'name: text']), 'K131', 'The pattern of @regex uses \\p' + TAIL + 'Write the characters or the ranges themselves, for example [A-Za-z].');
  rcHas('a pattern with a backreference', rcTable(['@regex("(a)\\1") @max(5)', 'name: text']), 'K131', 'The pattern of @regex uses a backreference' + TAIL + 'Write the text again instead.');
  rcHas('a pattern with a named group', rcTable(['@regex("(?<y>[0-9]+)") @max(5)', 'name: text']), 'K131', 'The pattern of @regex uses a named group' + TAIL + 'Write a plain group: ( ).');
  rcHas('a pattern with a look behind', rcTable(['@regex("(?<=a)b") @max(5)', 'name: text']), 'K131', 'The pattern of @regex uses a look behind' + TAIL + 'Write the pattern without it.');
  rcHas('a pattern with a class inside a class', rcTable(['@regex("[[a]") @max(5)', 'name: text']), 'K131', 'The pattern of @regex uses a class inside a class' + TAIL + 'Write one class.');
  rcHas('a pattern with an empty class', rcTable(['@regex("a[]") @max(5)', 'name: text']), 'K131', 'The pattern of @regex uses an empty class' + TAIL + 'Write the characters that the class holds.');
  rcHas('a pattern with a ^ inside', rcTable(['@regex("a^b") @max(5)', 'name: text']), 'K131', 'The pattern of @regex uses ^ inside the pattern' + TAIL + '^ may stand only at the start.');
  rcHas('a pattern with a $ inside', rcTable(['@regex("a$b") @max(5)', 'name: text']), 'K131', 'The pattern of @regex uses $ inside the pattern' + TAIL + '$ may stand only at the end.');
  rcHas('a pattern with \\c', rcTable(['@regex("\\cA") @max(5)', 'name: text']), 'K131', 'The pattern of @regex uses \\c' + TAIL + 'Write the character with \\x and two hex digits.');
  rcHas('a pattern with \\u{', rcTable(['@regex("\\u{41}") @max(5)', 'name: text']), 'K131', 'The pattern of @regex uses \\u{...}' + TAIL + 'Write \\u and four hex digits.');
  rcNone('the example of the design and a Hebrew pattern are fine', rcTable(['@regex("^[0-9-]{9,11}$") @max(11)', 'phone: text', '@regex("[א-ת ]+") @max(30)', 'name: text']), /^K131$/);
  rcNone('a pattern above a column that it does not fit says K130 only', rcTable(['@regex("(")', 'age: number']), /^K131$/);
  rcNone('a pattern of the wrong kind says K103 only', rcTable(['@regex(5)', 'name: text']), /^K131$/);
}

// >>> 37-F block: rows
console.log('\n=== 37-F items 1 to 3: three more rows of the table of constructs');
{
  const P = K.patternProblem;
  const HALF = ['a \\u escape from D800 to DFFF', 'Write the sign itself in the pattern.'];
  const COUNT = ['a count above 1000', 'Write a count of at most 1000.'];
  const FLAGS = ['a group with flags', 'Write a plain group, (?: ), and both forms of a letter where the case does not matter: [Kk].'];
  const ROWS = [
    ['\\uD800'].concat(HALF), ['\\uDBFF'].concat(HALF), ['\\uDC00'].concat(HALF), ['\\uDFFF'].concat(HALF), ['\\ud83d'].concat(HALF), ['\\uDa00'].concat(HALF),
    ['\\uD83D\\uDE00'].concat(HALF), ['[\\uD800-\\uDBFF]'].concat(HALF), ['x\\uDE00y'].concat(HALF), ['(a|\\uDBFF)'].concat(HALF),
    ['a{1001}'].concat(COUNT), ['a{0,1001}'].concat(COUNT), ['a{1,99999999999}'].concat(COUNT), ['a{1001,}'].concat(COUNT), ['a{1001,2000}'].concat(COUNT),
    ['(ab){5000}'].concat(COUNT), ['[0-9]{2,1001}x'].concat(COUNT), ['a{0001001}'].concat(COUNT), ['x{1001}?'].concat(COUNT),
    ['(?i:k)'].concat(FLAGS), ['(?-s:.)'].concat(FLAGS), ['(?i-s:a)'].concat(FLAGS), ['x(?s:.)y'].concat(FLAGS), ['(?m:a)+'].concat(FLAGS),
    // the first one that is found, from the left
    ['a{1001}(?i:k)'].concat(COUNT), ['(?i:k)a{1001}'].concat(FLAGS), ['\\uD800a{1001}'].concat(HALF), ['a{1001}\\uD800'].concat(COUNT)
  ];
  for (const [pat, construct, advice] of ROWS) {
    const r = P ? P(pat) : null;
    ok(!!r && r.kind === 'construct' && r.construct === construct && r.advice === advice, 'the pattern ' + pat + ' uses ' + construct + (r ? (r.kind === 'construct' ? '' : '   GOT ' + JSON.stringify(r)) : '   GOT nothing'));
  }
  // what is fine: the edge of each row, and what only looks like it
  const FINE = ['a{1000}', 'a{2,1000}', 'a{1000,}', 'a{0,1000}', 'a{1}', 'a{0}', '[0-9]{1,3}', '\\uD7FF', '\\uE000', '\\uFFFF\\u0041', '\\u05D0\\u05D1', '\\\\uD800', '[{1001}]', '[a{1001,}]', 'a\\{1001\\}', '(?:a{1000})', '(?=a)b', '(?!a)b', '[(?i:]', 'a(?:b|c)d', '\\(?i:', 'x{2}y{1000}z'];
  const notFine = FINE.filter(x => !P || P(x) !== null);
  ok(FINE.length >= 20 && notFine.length === 0, FINE.length + ' patterns pass: a count of 1000, the signs next to D800 to DFFF, an escaped backslash before uD800, braces in a class or escaped, (?: ) (?= ) (?! )' + (notFine.length ? '   NOT FINE: ' + notFine.map(x => x + ' ' + JSON.stringify(P ? P(x) : null)).join(' | ') : ''));
  // the sentence of each, in a whole source
  const TAIL = ', which the browser and the server do not read in the same way. ';
  rcHas('a pattern with half of a pair', rcTable(['@regex("\\uD83D") @max(5)', 'name: text']), 'K131', 'The pattern of @regex uses a \\u escape from D800 to DFFF' + TAIL + 'Write the sign itself in the pattern.');
  rcHas('a pattern with a pair written as two escapes', rcTable(['@regex("\\uD83D\\uDE00") @max(5)', 'name: text']), 'K131', 'The pattern of @regex uses a \\u escape from D800 to DFFF' + TAIL + 'Write the sign itself in the pattern.');
  rcHas('a pattern with a count above 1000', rcTable(['@regex("a{1001}") @max(5)', 'name: text']), 'K131', 'The pattern of @regex uses a count above 1000' + TAIL + 'Write a count of at most 1000.');
  rcHas('a pattern with a count of eleven digits', rcTable(['@regex("a{1,99999999999}") @max(5)', 'name: text']), 'K131', 'The pattern of @regex uses a count above 1000' + TAIL + 'Write a count of at most 1000.');
  rcHas('a pattern with a group with flags', rcTable(['@regex("(?i:k)") @max(5)', 'name: text']), 'K131', 'The pattern of @regex uses a group with flags' + TAIL + 'Write a plain group, (?: ), and both forms of a letter where the case does not matter: [Kk].');
  rcHas('a pattern that turns a flag off', rcTable(['@regex("(?-s:.)") @max(5)', 'name: text']), 'K131', 'The pattern of @regex uses a group with flags' + TAIL + 'Write a plain group, (?: ), and both forms of a letter where the case does not matter: [Kk].');
  rcNone('a count of 1000 and the signs next to the halves of a pair are fine', rcTable(['@regex("a{1000}\\uD7FF\\uE000") @max(2000)', 'name: text']), /^K131$/);
}

// <<< 37-F block: rows

// >>> 37-F3 block: deep
console.log('\n=== 37-F3 item 1: groups more than 20 deep (section 4, step 4)');
{
  const P = K.patternProblem;
  const DEEP = 'The pattern of @regex has groups more than 20 deep. Write it with fewer groups inside each other.';
  const kavText = (p) => p.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  const sourceOf = (p) => rcTable(['@regex("' + kavText(p) + '") @max(5)', 'name: text']);
  // what a call gives, or the error that it threw: a pattern must never stop the tool with a raw error
  const tryIt = (run) => { try { return { value: run() }; } catch (e) { return { thrown: (e && e.constructor ? e.constructor.name : 'Error') + ': ' + String(e && e.message).slice(0, 70) }; } };
  const got = (x) => x.thrown ? 'THREW ' + x.thrown : JSON.stringify(x.value);
  // this many groups inside each other, each opened with one of the openers in turn, round a core
  const nested = (openers, depth, core) => { let s = ''; for (let k = 0; k < depth; k++) s += openers[k % openers.length]; return s + (core === undefined ? 'a' : core) + ')'.repeat(depth); };
  const SHAPES = [['plain groups', ['(']], ['(?: ) groups', ['(?:']], ['look aheads', ['(?=']], ['negative look aheads', ['(?!']], ['a mix of every kind', ['(', '(?:', '(?=', '(?!']]];
  for (const [what, openers] of SHAPES) {
    for (const [depth, refused] of [[1, false], [19, false], [20, false], [21, true], [22, true]]) {
      const r = tryIt(() => P(nested(openers, depth)));
      ok(refused ? !!r.value && r.value.kind === 'deep' : r.value === null, what + ', ' + depth + ' deep, ' + (refused ? 'is refused as too deep' : 'passes') + ((refused ? !!r.value && r.value.kind === 'deep' : r.value === null) ? '' : '   GOT ' + got(r)));
    }
  }
  // the sentence of section 2, letter for letter, from the whole check of a source
  for (const depth of [21, 40]) {
    const r = tryIt(() => rcDiags(sourceOf(nested(['('], depth))).filter(d => d.code === 'K131').map(d => d.sev + ' ' + d.msg));
    ok(!!r.value && r.value.length === 1 && r.value[0] === 'error ' + DEEP, 'a source with a pattern ' + depth + ' deep gives K131 once, with the sentence of section 2' + (r.value && r.value.length === 1 && r.value[0] === 'error ' + DEEP ? '' : '   GOT ' + got(r)));
  }
  rcNone('a source with a pattern 20 deep gets no K131', sourceOf(nested(['('], 20)), /^K131$/);
  // what stands in a class or after a backslash is not a group, and groups that stand side by side are not deeper
  const NOT_DEEP = [
    ['brackets in a class', '('.repeat(20) + '[(((((]' + ')'.repeat(20)], ['brackets in a class that has a closing bracket written with a backslash', '('.repeat(20) + '[\\](]' + ')'.repeat(20)],
    ['a class that starts with ^', '('.repeat(20) + '[^(]' + ')'.repeat(20)], ['escaped brackets', '('.repeat(20) + '\\(\\(\\(a\\)' + ')'.repeat(20)],
    ['an escaped backslash before a bracket that does open a group', '\\\\' + '('.repeat(20) + 'a' + ')'.repeat(20)], ['333 groups side by side', '(a)'.repeat(333)],
    ['groups side by side inside 19 groups', '('.repeat(19) + '(a)(b)(c)' + ')'.repeat(19)]
  ];
  for (const [what, p] of NOT_DEEP) { const r = tryIt(() => P(p)); ok(r.value === null, 'is not too deep: ' + what + (r.value === null ? '' : '   GOT ' + got(r))); }
  const STILL_DEEP = [
    ['an escaped bracket, a bracket that is not a class and 21 groups', '\\[' + nested(['('], 21)], ['a class, and then 21 groups', '[(]' + nested(['('], 21)], ['an escaped backslash, and then 21 groups', '\\\\' + nested(['('], 21)],
    ['21 groups in the second of two alternatives', 'x|' + nested(['('], 21)]
  ];
  for (const [what, p] of STILL_DEEP) { const r = tryIt(() => P(p)); ok(!!r.value && r.value.kind === 'deep', 'is too deep: ' + what + (r.value && r.value.kind === 'deep' ? '' : '   GOT ' + got(r))); }
  // the order of section 4: the rows of the table first, then the depth, and the rule of the repeating group last
  const deep21 = nested(['('], 21);
  const ORDER = [
    [deep21 + '\\s', 'construct', '\\s'], ['\\s' + deep21, 'construct', '\\s'], [deep21 + 'a{1001}', 'construct', 'a count above 1000'], [deep21 + '(?<n>b)', 'construct', 'a named group'],
    [deep21 + '[[a]', 'construct', 'a class inside a class'], [nested(['('], 21, 'a$b'), 'construct', '$ inside the pattern'],
    ['(' + deep21, 'invalid', undefined], [nested(['(?:'], 21, '(a+)+'), 'deep', undefined], [nested(['(?:'], 20, '(a+)+'), 'deep', undefined], [nested(['(?:'], 19, '(a+)+'), 'repeat', undefined]
  ];
  for (const [p, kind, construct] of ORDER) {
    const r = tryIt(() => P(p));
    const fine = !!r.value && r.value.kind === kind && (construct === undefined || r.value.construct === construct);
    ok(fine, 'the order of section 4: ' + p.slice(0, 40) + (p.length > 40 ? '...' : '') + ' (' + p.length + ' characters) is said to be ' + (construct || kind) + (fine ? '' : '   GOT ' + got(r)));
  }
  // hundreds of groups inside each other, as many as 1000 characters hold: no raw error, the sentence, and no other message about the
  // pattern (the same shapes at thousands of groups are refused for their length: see 37-F4 item 1)
  const HUGE = [
    ['499 plain groups inside each other', '('.repeat(499) + 'a' + ')'.repeat(499)],
    ['99 times (?:(?:a)+)+ inside each other', '(?:(?:'.repeat(99) + 'a' + ')+)+'.repeat(99)],
    ['249 look aheads inside each other', '(?='.repeat(249) + 'a' + ')'.repeat(249)]
  ];
  for (const [what, p] of HUGE) {
    const r = tryIt(() => P(p));
    ok(!!r.value && r.value.kind === 'deep', what + ': patternProblem says too deep, and throws nothing' + (r.value && r.value.kind === 'deep' ? '' : '   GOT ' + got(r)));
    const w = tryIt(() => rcDiags(sourceOf(p)).filter(d => /^K13/.test(d.code)).map(d => d.code + ' ' + d.sev + ' ' + d.msg));
    ok(!!w.value && w.value.length === 1 && w.value[0] === 'K131 error ' + DEEP, what + ': the whole check of a source gives K131 with the sentence, and nothing else about the pattern, and throws nothing' + (w.value && w.value.length === 1 && w.value[0] === 'K131 error ' + DEEP ? '' : '   GOT ' + got(w)));
    const f = tryIt(() => K.ruleFailures({ type: 'text', required: true, rules: [{ rule: 'regex', value: p }] }, 'b'));
    ok(!!f.value && f.value.length === 0, what + ': a pattern that is refused is not run on a value' + (f.value && f.value.length === 0 ? '' : '   GOT ' + got(f)));
  }
}

// <<< 37-F3 block: deep

// >>> 37-F4 block: long
console.log('\n=== 37-F4 item 1: a pattern of more than 1000 characters is refused (K131), and the check never stops with a raw error');
{
  const P = K.patternProblem;
  const LONG = 'The pattern of @regex is more than 1000 characters long. Write a shorter pattern.';
  const tryIt = (run) => { try { return { value: run() }; } catch (e) { return { thrown: (e && e.constructor ? e.constructor.name : 'Error') + ': ' + String(e && e.message).slice(0, 70) }; } };
  const got = (x) => x.thrown ? 'THREW ' + x.thrown : JSON.stringify(x.value);
  const kav = (p) => p.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  const sourceOf = (p) => rcTable(['@regex("' + kav(p) + '") @max(5)', 'name: text']);
  const chars = (p) => Array.from(p).length;
  const letter = (k) => String.fromCodePoint(0x4E00 + k);          // a different sign for each k
  const SIGN = String.fromCodePoint(0x1F600);        // one character, written with two code units
  // a pattern of n characters: the head, as many a as it takes, and the tail
  const fillTo = (n, head, tail) => head + 'a'.repeat(n - head.length - (tail || '').length) + (tail || '');
  // 1000 characters pass this step, 1001 do not, and the characters are counted as code points
  const EDGES = [
    ['1000 characters', 'a'.repeat(1000), null],
    ['1001 characters', 'a'.repeat(1001), 'long'],
    ['1001 signs of two code units each (2002 code units)', SIGN.repeat(1001), 'long'],
    ['1000 signs of two code units each (2000 code units)', SIGN.repeat(1000), null],
    ['600 signs of two code units each (1200 code units)', SIGN.repeat(600), null],
    ['500 such signs and 500 others (1000 characters in 1500 code units)', SIGN.repeat(500) + 'a'.repeat(500), null],
    ['500 such signs and 501 others (1001 characters in 1501 code units)', SIGN.repeat(500) + 'a'.repeat(501), 'long'],
    ['1000 such signs and one other (1001 characters in 2001 code units)', SIGN.repeat(1000) + 'a', 'long'],
    ['3 million characters', 'a'.repeat(3000000), 'long']
  ];
  for (const [what, p, want] of EDGES) {
    const r = tryIt(() => P(p));
    const fine = want === null ? r.value === null : !!r.value && JSON.stringify(r.value) === '{"kind":"long"}';
    ok(fine, what + (want === null ? ' pass this step, and the whole check' : ' are long') + (fine ? '' : '   GOT ' + got(r)));
  }
  // the length is looked at right after the answer for an empty pattern, before the engine and before every other check
  const ORDER = [
    ['an empty pattern', '', 'empty'],
    ['1001 characters that the engine refuses', '('.repeat(1001), 'long'],
    ['1001 characters with \\s', fillTo(1001, '\\s'), 'long'],
    ['1001 characters with a count above 1000', fillTo(1001, 'a{1001}'), 'long'],
    ['1001 characters, 21 groups deep', fillTo(1001, '('.repeat(21), ')'.repeat(21)), 'long'],
    ['1001 characters with a group that repeats and can be read in more than one way', fillTo(1001, '(a+)+'), 'long'],
    ['1000 characters that the engine refuses', '('.repeat(1000), 'invalid'],
    ['1000 characters with \\s', fillTo(1000, '\\s'), 'construct'],
    ['1000 characters with a count above 1000', fillTo(1000, 'a{1001}'), 'construct'],
    ['1000 characters, 21 groups deep', fillTo(1000, '('.repeat(21), ')'.repeat(21)), 'deep'],
    ['1000 characters with a group that repeats and can be read in more than one way', fillTo(1000, '(a+)+'), 'repeat']
  ];
  for (const [what, p, kind] of ORDER) {
    const named = /^(\d+) characters/.exec(what);
    const r = tryIt(() => P(p));
    if (named) ok(chars(p) === Number(named[1]), 'the pattern has the length that its case names: ' + what + ' (' + chars(p) + ')');
    ok(!!r.value && r.value.kind === kind, 'the order: ' + what + ' is said to be ' + kind + (!!r.value && r.value.kind === kind ? '' : '   GOT ' + got(r)));
  }
  // a pattern that is refused is not run on a value; one of 1000 characters is
  const ruleOf = (p, v) => tryIt(() => K.ruleFailures({ type: 'text', required: true, rules: [{ rule: 'regex', value: p }] }, v));
  const f1000 = ruleOf('a'.repeat(1000), 'b'), f1001 = ruleOf('a'.repeat(1001), 'b');
  ok(!!f1000.value && f1000.value.join() === 'regex', 'a pattern of 1000 characters is run on a value: ' + got(f1000));
  ok(!!f1001.value && f1001.value.length === 0, 'a pattern of 1001 characters is not run on a value, K131 has said so: ' + got(f1001));
  // a text of millions of characters is answered at once, and by the length alone
  const t0 = Date.now();
  const huge = tryIt(() => P('('.repeat(5000000)));
  ok(!!huge.value && huge.value.kind === 'long' && Date.now() - t0 < 1000, 'five million brackets are said to be long at once: ' + (Date.now() - t0) + ' ms' + (!!huge.value && huge.value.kind === 'long' ? '' : '   GOT ' + got(huge)));
  // thousands of groups inside each other, or side by side (the cases of the check of the depth, at the size that they had before the
  // length was limited): refused for their length, with no raw error, and not run on a value
  const THOUSANDS = [
    ['2,000 plain groups inside each other', '('.repeat(2000) + 'a' + ')'.repeat(2000)],
    ['1,000 times (?:(?:a)+)+ inside each other', '(?:(?:'.repeat(1000) + 'a' + ')+)+'.repeat(1000)],
    ['3,000 look aheads inside each other', '(?='.repeat(3000) + 'a' + ')'.repeat(3000)],
    ['3,000 groups side by side', '(a)'.repeat(3000)]
  ];
  for (const [what, p] of THOUSANDS) {
    const r = tryIt(() => P(p));
    const w = tryIt(() => rcDiags(sourceOf(p)).filter(d => /^K13/.test(d.code)).map(d => d.code + ' ' + d.sev + ' ' + d.msg));
    const f = ruleOf(p, 'b');
    const fine = !!r.value && r.value.kind === 'long' && !!w.value && w.value.length === 1 && w.value[0] === 'K131 error ' + LONG && !!f.value && f.value.length === 0;
    ok(fine, what + ': refused for its length, with the sentence and nothing else about the pattern, not run on a value, and nothing is thrown' + (fine ? '' : '   GOT ' + got(r) + ' | ' + got(w) + ' | ' + got(f)));
  }
  // the sentence, letter for letter, from the whole check of a source: once, and nothing else about the pattern
  for (const [what, p] of [['1001 characters', 'a'.repeat(1001)], ['5,000 characters', 'a'.repeat(5000)], ['100,000 characters', 'a'.repeat(100000)], ['1001 signs of two code units each', SIGN.repeat(1001)]]) {
    const w = tryIt(() => rcDiags(sourceOf(p)).filter(d => /^K13/.test(d.code)).map(d => d.code + ' ' + d.sev + ' ' + d.msg));
    const fine = !!w.value && w.value.length === 1 && w.value[0] === 'K131 error ' + LONG;
    ok(fine, 'a source with a pattern of ' + what + ' gives K131 once, with the sentence, and nothing else about the pattern' + (fine ? '' : '   GOT ' + got(w)));
  }
  rcNone('a source with a pattern of 1000 characters gets no K131', sourceOf('a'.repeat(1000)), /^K131$/);
  rcHas('a long pattern that can repeat without a limit, with no @max, gets K131', rcTable(['@regex("a*' + 'a'.repeat(1000) + '")', 'name: text']), 'K131', LONG);
  rcNone('and no K135: a pattern that K131 refused is not looked at again', rcTable(['@regex("a*' + 'a'.repeat(1000) + '")', 'name: text']), /^K135$/);
  // the message stands where the other K131 of a pattern stand: it starts where the decorator starts, and ends where it ends
  const placeOf = (p) => { const d = rcDiags(sourceOf(p)).filter(x => x.code === 'K131'); return d.length === 1 ? d[0] : null; };
  const older = placeOf('a('.repeat(500)), newer = placeOf('a('.repeat(500) + 'a');
  ok(!!older && !!newer && older.msg !== newer.msg && newer.msg === LONG && newer.s === older.s && newer.e === older.e + 1 && newer.s === sourceOf('a('.repeat(500) + 'a').indexOf('@regex('), 'K131 for a long pattern stands at the decorator, as the K131 of a pattern that the engine refuses does');
  // the real tool, in a child process: kavana check on a small project whose pattern is long
  const builtTool = process.env.KAVANA_TOOL || path.join(dir, '..', '..', 'claude-plugin', 'tool', 'kavana.mjs');
  ok(fs.existsSync(builtTool), 'the built tool is there (node build-cli.mjs ../../claude-plugin/tool builds it)');
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'kavana-long-'));
  try {
    const CHILDREN = [
      ['a group that repeats and holds two words of 900 characters that start alike', '(' + 'a'.repeat(900) + 'b|' + 'a'.repeat(900) + 'c)+'],
      ['the same in a pattern of 100,000 characters', '(' + 'a'.repeat(49997) + 'b|' + 'a'.repeat(49997) + 'c)+']
    ];
    CHILDREN.forEach(([what, p], k) => {
      const project = path.join(folder, 'p' + k);
      fs.mkdirSync(path.join(project, 'src'), { recursive: true });
      fs.writeFileSync(path.join(project, 'src', 'site.kav'), sourceOf(p));
      const from = Date.now();
      const run = spawnSync(process.execPath, [builtTool, 'check', '--dir', project, '--date', '2026-12-08'], { encoding: 'utf8', timeout: 30000, killSignal: 'SIGKILL' });
      const took = Date.now() - from;
      const out = String(run.stdout || ''), err = String(run.stderr || '');
      const trace = (out + err).match(/^.*(?:RangeError|Maximum call stack|TypeError|ReferenceError).*$/m);
      const said = out.split('\n').filter(l => / error K131 /.test(l));
      ok(chars(p) === (k === 0 ? 1806 : 100000), 'the pattern of the project has the length that it names: ' + chars(p));
      ok(!run.error && run.status === 1 && said.length === 1 && said[0].endsWith('  ' + LONG) && /\n\d+ units · 1 errors · /.test(out), 'kavana check on a project with ' + what + ' ends with the one K131 and the exit code 1' + (!run.error && run.status === 1 && said.length === 1 ? '' : '   GOT ' + (run.error ? run.error.code : 'exit ' + run.status) + ' ' + JSON.stringify(said.concat(out.split('\n').slice(0, 2)).join(' | ').slice(0, 200))));
      ok(trace === null && err.trim() === '', 'and no trace: nothing on the error stream' + (trace ? '   GOT ' + trace[0].slice(0, 80) : ''));
      ok(took < 5000, 'and it ends within 5 seconds: ' + took + ' ms');
    });
  } finally { fs.rmSync(folder, { recursive: true, force: true }); }
  // the shapes that made the check slow before the length was limited: a choice of 4,000 characters, and 2,000 classes one after the other.
  // They are refused for their length, at once
  for (const [what, p] of [['a choice of 2,000 different single signs (4002 characters)', '(' + Array.from({ length: 2000 }, (_, k) => letter(k)).join('|') + ')+'],
    ['2,000 classes one after the other (6003 characters)', '(' + Array.from({ length: 2000 }, (_, k) => '[' + letter(k) + ']').join('') + ')+']]) {
    const from = Date.now();
    const w = tryIt(() => rcDiags(sourceOf(p)).filter(d => /^K13/.test(d.code)).map(d => d.code + ' ' + d.sev + ' ' + d.msg));
    const ms = Date.now() - from;
    const fine = !!w.value && w.value.length === 1 && w.value[0] === 'K131 error ' + LONG && ms < 5000;
    ok(fine, what + ' is refused for its length, within 5 seconds: ' + ms + ' ms' + (fine ? '' : '   GOT ' + got(w)));
  }
  // the slowest shapes that still pass the length: the whole check of a source answers within 5 seconds (it takes a fraction of one)
  // as many words of this kind as fit in 1000 characters
  const filled = (word, wrap) => { const words = []; let best = null; for (let n = 1; n < 2000; n++) { words.push(word(n - 1)); const q = wrap(words); if (chars(q) > 1000) break; best = q; } return best; };
  const group = (w) => '(' + w.join('|') + ')+';
  const stars = (n, one) => '(' + Array.from({ length: n }, (_, k) => one(k) + '*').join('') + 'z)+';
  const SLOW = [
    ['a choice of different single signs that fills 1000 characters', filled(letter, group)],
    ['a choice of words of two signs that fills 1000 characters', filled(k => letter(k) + letter(k + 3000), group)],
    ['a choice of words that start alike that fills 1000 characters', filled(k => 'ab' + letter(k), group)],
    ['a choice of classes that fills 1000 characters', filled(k => '[' + letter(k) + ']', group)],
    ['200 classes one after the other in a group that repeats, each of them repeated with *', stars(200, k => '[' + letter(k) + ']')],
    ['as many such classes as fit in 1000 characters', stars(245, k => '[' + letter(k) + ']')],
    ['as many single signs repeated with * as fit in 1000 characters', stars(497, letter)]
  ];
  for (const [what, p] of SLOW) {
    const from = Date.now();
    const r = tryIt(() => rcDiags(sourceOf(p)));
    const ms = Date.now() - from;
    ok(chars(p) <= 1000 && chars(p) >= 600, what + ' has ' + chars(p) + ' characters, so it passes the length');
    ok(!!r.value && ms < 5000, what + ' is answered within 5 seconds: ' + ms + ' ms' + (r.thrown ? '   THREW ' + r.thrown : ''));
  }
}

// <<< 37-F4 block: long

// >>> 37-F4 block: factor
console.log('\n=== 37-F4 item 2: the reading of a choice goes at most FACTOR_DEPTH steps deep, however long the words are');
{
  const P = K.patternProblem, R = K.repeatProblem;
  const SENTENCE = 'The pattern of @regex holds a group that repeats, and one text can fit it in more than one way, as with (a+)+. A value of a few dozen characters could then keep the check busy for minutes. Start every round of the group with a character that the rest of it cannot hold, as in (-[a-z]+)*, or write the repeat once.';
  const tryIt = (run) => { try { return { value: run() }; } catch (e) { return { thrown: (e && e.constructor ? e.constructor.name : 'Error') + ': ' + String(e && e.message).slice(0, 70) }; } };
  const got = (x) => x.thrown ? 'THREW ' + x.thrown : JSON.stringify(x.value);
  const sourceOf = (p) => rcTable(['@regex("' + p + '") @max(5)', 'name: text']);
  const a = (k) => 'a'.repeat(k);
  ok(K.FACTOR_DEPTH === 100, 'the tool holds the number of steps that the reading of a choice goes deep: FACTOR_DEPTH is 100' + (K.FACTOR_DEPTH === 100 ? '' : '   GOT ' + K.FACTOR_DEPTH));
  const passes = (what, p) => { const r = tryIt(() => P(p)); ok(r.value === null, what + ' passes' + (r.value === null ? '' : '   GOT ' + got(r))); };
  const refusedSame = (what, p) => {
    const r = tryIt(() => P(p)), d = tryIt(() => R(p));
    ok(!!r.value && r.value.kind === 'repeat' && r.value.why === 'same' && r.value.at === 0, what + ' is refused for the reason same' + (!!r.value && r.value.kind === 'repeat' && r.value.why === 'same' ? '' : '   GOT ' + got(r)));
    ok(!!d.value && d.value.why === 'same' && d.value.at === 0, 'and repeatProblem says the same, at 0' + (!!d.value && d.value.why === 'same' ? '' : '   GOT ' + got(d)));
  };
  // two words that share a start of k signs, in a group that repeats: the place where the answer turns is between 100 and 101
  const two = (k) => '(' + a(k) + 'b|' + a(k) + 'c)+';
  for (const k of [2, 3, 50, 98, 99, 100]) passes('two words that share a start of ' + k + ' signs', two(k));
  for (const k of [101, 102, 103, 150, 400, 497]) refusedSame('two words that share a start of ' + k + ' signs', two(k));
  ok(two(497).length === 1000, 'the longest pair that fits in a pattern is 497 signs of a shared start: ' + two(497).length + ' characters');
  passes('(ab|ac)+', '(ab|ac)+');
  passes('(ab|ac)*', '(ab|ac)*');
  // three words, and a start that is shared after another sign
  passes('three words that share a start of 100 signs', '(' + a(100) + 'b|' + a(100) + 'c|' + a(100) + 'd)+');
  refusedSame('three words that share a start of 101 signs', '(' + a(101) + 'b|' + a(101) + 'c|' + a(101) + 'd)+');
  passes('two words that share x and 99 signs, 100 in all', '(x' + a(99) + 'b|x' + a(99) + 'c)+');
  refusedSame('two words that share x and 100 signs, 101 in all', '(x' + a(100) + 'b|x' + a(100) + 'c)+');
  // the steps are counted along one road. A choice inside the steps of another adds its steps to theirs: a start of k signs, then b,
  // then a start of m signs takes k + 1 + m steps
  const nested = (k, m) => '(' + a(k) + 'b' + a(m) + 'c|' + a(k) + 'b' + a(m) + 'd|' + a(k) + 'e)+';
  passes('a start of 50 signs, a b, and a start of 49 signs (100 steps on one road)', nested(50, 49));
  refusedSame('a start of 50 signs, a b, and a start of 50 signs (101 steps on one road)', nested(50, 50));
  passes('a start of 99 signs, a b, and a start of none (100 steps on one road)', nested(99, 0));
  refusedSame('a start of 100 signs, a b, and a start of none (101 steps on one road)', nested(100, 0));
  // and two choices one after the other do not add up: each has its own road, so each may go 100 steps deep
  const after = (k) => '((' + a(k) + 'b|' + a(k) + 'c)(' + a(k) + 'd|' + a(k) + 'e))+';
  passes('two choices one after the other, each with a shared start of 100 signs', after(100));
  refusedSame('two choices one after the other, each with a shared start of 101 signs', after(101));
  // through a whole source, with the sentence of the design letter for letter
  for (const k of [101, 400]) rcHas('a source with two words that share a start of ' + k + ' signs says it', sourceOf(two(k)), 'K131', SENTENCE);
  for (const k of [99, 100]) rcNone('a source with two words that share a start of ' + k + ' signs gets no K131', sourceOf(two(k)), /^K131$/);
}

// <<< 37-F4 block: factor

// >>> 37-F block: repeat
console.log('\n=== 37-F item 4: a group that repeats and can be read in more than one way (section 4 of the design)');
{
  const P = K.patternProblem;
  const R = K.repeatProblem;
  ok(typeof R === 'function' && typeof K.parsePattern === 'function' && typeof K.takes === 'function', 'the tool holds the rule of the design: repeatProblem, parsePattern and takes');
  const SENTENCE = 'The pattern of @regex holds a group that repeats, and one text can fit it in more than one way, as with (a+)+. A value of a few dozen characters could then keep the check busy for minutes. Start every round of the group with a character that the rest of it cannot hold, as in (-[a-z]+)*, or write the repeat once.';
  // a Kavana text that holds the pattern: every backslash is written twice, and a quote is written with a backslash
  const kav = (p) => p.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  const sourceOf = (p, max) => rcTable(['@regex("' + kav(p) + '")' + (max === undefined ? ' @max(5)' : max), 'name: text']);
  // >>> the lists of section 4 of the design, put here by a script that reads the design (they are not typed: they hold backslashes)
  const REPEAT_PASSES = [
    "(-[a-z]+)*",
    "(\\.[A-Za-z0-9-]+)+",
    "([0-9]{3}-)+",
    "(foo|bar)+",
    "(,[0-9]+){0,5}",
    "(a+)?",
    "(?=a+)b",
    "([a-z]+,)*",
    "[0-9]{1,3}(\\.[0-9]{1,3}){3}",
    "([0-9]{1,3}\\.){3}[0-9]{1,3}",
    "(,[0-9]+(\\.[0-9]+)?)*",
    "(,[a-z]+(-[a-z]+)*)*",
    "(a|b)*c",
    "([0-9a-f]{2}[0-9]{2})+",
    "(f(oo|ar))+",
    "(ab)+",
    "((ab)*c)*",
    "([A-F0-9]{2}:){5}[A-F0-9]{2}",
    "(\\+972|0)[0-9]{8,9}",
    "[a-z]+( [a-z]+)*",
    "([a-z]+ )*[a-z]+",
    "(\\d{2}\\D)+",
    "(\\w+-)*x",
    "(a[^a]*)+",
    "(?:ab|cd)+",
    "(a(?=b)b)+",
    "(\\bab)+",
    "([abc]|d)+",
    "(a{2}b)*",
    "((a|b)c)+",
    "(a(b|c)*d)+"
  ];
  const REPEAT_PASSES_EXACT = [
    "(ab|ac)*",
    "(foo|far)+",
    "(\\d{3}-?)+",
    "(\\d{3}-?){3}",
    "(\\d{3}[- ]?){2}\\d{4}",
    "([0-9a-f]{2}[:-]?)+",
    "(Mon|Tue|Wed|Thu|Fri|Sat|Sun)(,(Mon|Tue|Wed|Thu|Fri|Sat|Sun))*",
    "((Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) ?)+",
    "(a|ab)+c",
    "((a|b){2}c?)+",
    "[A-Z]{2}[0-9]{2}([ ]?[A-Z0-9]{4}){2,7}([ ]?[A-Z0-9]{1,4})?",
    "(Sat|Sa|S)(,(Sat|Sun))*",
    "((ab|ac){20}d)+",
    "(x[0-9]{2,3}y?)+"
  ];
  const REPEAT_PASSES_COUNTED = [
    "(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)(\\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)){3}",
    "((25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\\.){3}(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)",
    "(a{1,2}){2}",
    "(a?){3}",
    "(a|aa){10}",
    "\\+?[0-9]{1,3}([- ]?[0-9]{2,4}){2,4}",
    "(a|aa){5}(b|bb){5}"
  ];
  const REPEAT_REFUSED = [
    "(a+)+",
    "(a*)*",
    "([a-z]+)*",
    "(\\d+)+",
    "(a|aa)+",
    "(a?){20}",
    "(.*a){10}",
    "(x+x+)+y",
    "(-[a-z-]+)*",
    "((a+))+",
    "(-a*a*)*",
    "(a|a)+",
    "(\\w+ ?)*",
    "(a|)+",
    "(a?|b?)+",
    "(-(a?)?)*",
    "([a-z]|[x-z0-9])+",
    "(\\w|\\d)+",
    "(\\D|a)+",
    "(.|a)+",
    "([^a]|b)+",
    "(a*b*)*",
    "(\\x61|a)+",
    "(?=(a+)+)b",
    "(a+|b)*",
    "((ab)+)+",
    "(?:a+)+",
    "(a+?)+",
    "(a+){2,3}",
    "(\\b)+",
    "(a{0})+"
  ];
  const REPEAT_REFUSED_MORE = [
    "(x(|)y)+z",
    "(x(|a|)y)*z",
    "((a+)+)?",
    "((a|aa)+)?",
    "(\\w|\\D)+"
  ];
  const REPEAT_REFUSED_SECOND = [
    "(a|aa){30}",
    "(a|aa){10}(a|aa){10}",
    "(x(?=(a+)+b)|xx){2}",
    "([a-z]+-?)+",
    "(\\d+,?)+",
    "(.*,)*.*",
    "(a{2}|a{3})+",
    "([- ]?[0-9]{2,5}){2,4}",
    "(\\d{3}\\d?-?)+\\d",
    "((a|aa){3}b)*",
    "(a{1,2}a)+",
    "(ab|a[b])+",
    "(Sat|Sat)+",
    "((a?){3}b?)+"
  ];
  // <<< the lists of section 4 of the design
  // >>> the reason and the place that the first form gave to each refused pattern of the three lists, put here by a script that asked the tool as it stood before the second form
  const REPEAT_WHY = {
    "(a+)+": ["again",0],
    "(a*)*": ["empty",0],
    "([a-z]+)*": ["again",0],
    "(\\d+)+": ["again",0],
    "(a|aa)+": ["same",0],
    "(a?){20}": ["empty",0],
    "(.*a){10}": ["same",0],
    "(x+x+)+y": ["same",0],
    "(-[a-z-]+)*": ["same",0],
    "((a+))+": ["again",0],
    "(-a*a*)*": ["same",0],
    "(a|a)+": ["same",0],
    "(\\w+ ?)*": ["again",0],
    "(a|)+": ["empty",0],
    "(a?|b?)+": ["empty",0],
    "(-(a?)?)*": ["empty",0],
    "([a-z]|[x-z0-9])+": ["same",0],
    "(\\w|\\d)+": ["same",0],
    "(\\D|a)+": ["same",0],
    "(.|a)+": ["same",0],
    "([^a]|b)+": ["same",0],
    "(a*b*)*": ["empty",0],
    "(\\x61|a)+": ["same",0],
    "(?=(a+)+)b": ["again",3],
    "(a+|b)*": ["again",0],
    "((ab)+)+": ["again",0],
    "(?:a+)+": ["again",0],
    "(a+?)+": ["again",0],
    "(a+){2,3}": ["again",0],
    "(\\b)+": ["empty",0],
    "(a{0})+": ["empty",0],
    "(x(|)y)+z": ["empty",0],
    "(x(|a|)y)*z": ["empty",0],
    "((a+)+)?": ["again",1],
    "((a|aa)+)?": ["same",1],
    "(\\w|\\D)+": ["same",0],
    "(a|aa){30}": ["same",0],
    "(a|aa){10}(a|aa){10}": ["same",0],
    "(x(?=(a+)+b)|xx){2}": ["same",0],
    "([a-z]+-?)+": ["again",0],
    "(\\d+,?)+": ["again",0],
    "(.*,)*.*": ["same",0],
    "(a{2}|a{3})+": ["again",0],
    "([- ]?[0-9]{2,5}){2,4}": ["again",0],
    "(\\d{3}\\d?-?)+\\d": ["again",0],
    "((a|aa){3}b)*": ["same",0],
    "(a{1,2}a)+": ["same",0],
    "(ab|a[b])+": ["same",0],
    "(Sat|Sat)+": ["same",0],
    "((a?){3}b?)+": ["empty",0]
  };
  // <<< the reasons of the first form
  ok(K.WAYS === 2000, 'the tool holds the number of walks that counting lets through: WAYS is 2000' + (K.WAYS === 2000 ? '' : '   GOT ' + K.WAYS));
  const PASSING = REPEAT_PASSES.concat(REPEAT_PASSES_EXACT, REPEAT_PASSES_COUNTED);
  const REFUSING = REPEAT_REFUSED.concat(REPEAT_REFUSED_MORE, REPEAT_REFUSED_SECOND);
  const COUNTS = [REPEAT_PASSES, REPEAT_PASSES_EXACT, REPEAT_PASSES_COUNTED, REPEAT_REFUSED, REPEAT_REFUSED_MORE, REPEAT_REFUSED_SECOND].map(l => l.length);
  ok(COUNTS.join(',') === '31,14,7,31,5,14', 'the design lists 31, 14 and 7 patterns that pass (read plainly, read exactly, counted) and 31, 5 and 14 that are refused: ' + COUNTS.join(', '));
  ok(new Set(PASSING.concat(REFUSING)).size === PASSING.length + REFUSING.length, 'no pattern stands in two of the six lists');
  const notPatterns = PASSING.concat(REFUSING).filter(p => { try { new RegExp(p, 'us'); return false; } catch (e) { return true; } });
  ok(notPatterns.length === 0, 'every pattern of the six lists is a pattern that the engine takes' + (notPatterns.length ? ': ' + notPatterns.join(' ') : ''));
  // through patternProblem
  for (const p of PASSING) { const r = P ? P(p) : 'no function'; ok(r === null, 'passes: ' + p + (r === null ? '' : '   GOT ' + JSON.stringify(r))); }
  // what the rule spent: 1 when it only read the groups, and more, but not more than WAYS, when it let a group through by counting
  const spentOf = (p) => { const note = {}; const r = R ? R(p, note) : 'no function'; return r === null ? note.spent : 'refused ' + JSON.stringify(r); };
  for (const p of REPEAT_PASSES.concat(REPEAT_PASSES_EXACT)) { const s = spentOf(p); ok(s === 1, 'passes by reading and spends 1: ' + p + (s === 1 ? '' : '   GOT ' + s)); }
  for (const p of REPEAT_PASSES_COUNTED) { const s = spentOf(p); ok(Number.isInteger(s) && s > 1 && s <= K.WAYS, 'passes by counting and spends more than 1, and not more than WAYS: ' + p + ' (' + s + ')' + (Number.isInteger(s) && s > 1 && s <= K.WAYS ? '' : '   GOT ' + s)); }
  // three patterns changed sides: the first form refused them, the second form lets them through
  for (const p of ['(ab|ac)*', '(foo|far)+', '(a{1,2}){2}']) {
    ok(P && P(p) === null && PASSING.includes(p) && !REFUSING.includes(p), 'changed sides, and passes now: ' + p);
    rcNone('a source with @regex("' + p + '") gets no K131', sourceOf(p), /^K131$/);
  }
  for (const p of REFUSING) { const r = P ? P(p) : null; ok(!!r && r.kind === 'repeat' && ['empty', 'again', 'same'].includes(r.why) && Number.isInteger(r.at) && r.at >= 0, 'is refused as a repeat: ' + p + (r && r.kind === 'repeat' ? ' (' + r.why + ' at ' + r.at + ')' : '   GOT ' + JSON.stringify(r))); }
  // The reason and the place of a pattern that is still refused stay as the first form gave them (the table of REPEAT_WHY). The
  // second form answers differently for two patterns of the third list, and they are written here apart from the table: it lets
  // the group at the start of each through and refuses a later group. The place changes for (a|aa){10}(a|aa){10} (the second
  // group, at 10), and the reason and the place for (x(?=(a+)+b)|xx){2} (the (a+)+ inside the look ahead: again at 5).
  const NOW ={ '(x(?=(a+)+b)|xx){2}': ['again', 5], '(a|aa){10}(a|aa){10}': ['same', 10] };
  for (const p of REFUSING) {
    const r = R ? R(p) : null;
    const want = NOW[p] || REPEAT_WHY[p];
    const fine = !!r && r.why === want[0] && r.at === want[1];
    ok(fine, (NOW[p] ? 'the second form refuses ' + p + ' for the reason ' + want[0] + ' at ' + want[1] + ', and the first form said ' + REPEAT_WHY[p][0] + ' at ' + REPEAT_WHY[p][1] : 'the reason and the place for ' + p + ' stay: ' + want[0] + ' at ' + want[1]) + (fine ? '' : '   GOT ' + (r ? r.why + ' at ' + r.at : 'nothing')));
  }
  // and through a whole source, with the sentence of section 2 letter for letter
  for (const p of REFUSING) rcHas('the source with @regex("' + p + '") says it', sourceOf(p), 'K131', SENTENCE);
  const bad = PASSING.filter(p => rcDiags(sourceOf(p)).some(d => d.code === 'K131'));
  ok(bad.length === 0, 'no source with a pattern of the three lists that pass gets K131' + (bad.length ? ': ' + bad.join(' ') : ''));
  const once = rcDiags(sourceOf('(a+)+')).filter(d => d.code === 'K131');
  ok(once.length === 1, 'the sentence is given once for a pattern: ' + once.length);
  rcNone('a pattern that K131 refused for its repeat gets no K135', sourceOf('(a+)+', ''), /^K135$/);
  // the reason, and the place of the group
  const WHY = [['(a*)*', 'empty'], ['(a?){20}', 'empty'], ['(a|)+', 'empty'], ['(a+)+', 'again'], ['(a|aa)+', 'same'], ['(-a*a*)*', 'same'], ['(.*a){10}', 'same']];
  for (const [p, why] of WHY) { const r = R ? R(p) : null; ok(!!r && r.why === why, 'the reason for ' + p + ' is ' + why + (r ? (r.why === why ? '' : '   GOT ' + r.why) : '   GOT nothing')); }
  const at = (p) => { const r = R ? R(p) : null; return r ? r.at : 'no answer'; };
  ok(at('(a+)+') === 0 && at('x(a+)+') === 1 && at('(?=(a+)+)b') === 3 && at('[0-9]+(a+)+') === 6 && at('(ab)+(a+)+') === 5, 'the place of the group is counted in characters from the start of the pattern: ' + [at('(a+)+'), at('x(a+)+'), at('(?=(a+)+)b'), at('[0-9]+(a+)+'), at('(ab)+(a+)+')].join(' '));
  ok(at('(\\u05d0|[א-ת])+') === 0 && at('א(a+)+') === 1, 'and a Hebrew letter is one character: ' + [at('(\\u05d0|[א-ת])+'), at('א(a+)+')].join(' '));
  ok(R && R('^[0-9-]{9,11}$') === null && R('(a|b)*') === null && R('abc') === null && R('') === null, 'a pattern with no group that repeats gives nothing');
  // the order of section 4: the rule comes last, after every other check
  const ORDER = [['(a+)+\\s', 'construct', '\\s'], ['(a+)+(?<n>b)', 'construct', 'a named group'], ['(a+)+a{1001}', 'construct', 'a count above 1000'], ['(a+)+(?i:b)', 'construct', 'a group with flags'], ['(a+)+[[a]', 'construct', 'a class inside a class'], ['(a+)+(', 'invalid', undefined], ['(a+)+', 'repeat', undefined]];
  for (const [p, kind, construct] of ORDER) { const r = P ? P(p) : null; ok(!!r && r.kind === kind && (construct === undefined || r.construct === construct), 'a pattern that holds ' + (kind === 'repeat' ? 'only the repeat' : 'the repeat and ' + (construct || 'a pattern that the engine refuses')) + ' is said to be ' + (construct || kind) + ': ' + p + (r ? '' : '   GOT nothing')); }
  // the rule looks inside a look ahead and at every depth
  ok(R && R('(?=(a+)+)b') !== null && R('x((a+)+)y') !== null && R('((a|b)c)+') === null && R('(a|b)+(c+)+') !== null, 'a group inside a look ahead and a group inside a group are looked at too');
  // a look ahead is not a group that repeats
  ok(R && R('(?=a+)b') === null && R('(?=(a+)+)b') !== null, 'a look ahead is not a group that repeats, but what is inside it is looked at');

  // the made patterns: the way of the planner's trial (try2.mjs) in a small form, with a fixed seed. A pattern that the rule lets
  // through by reading (it spent 1) fits every short text in one way at most, and a pattern that it lets through by counting
  // (it spent more) fits every short text in at most as many ways as it spent, and it spent at most WAYS. The ways are counted
  // by a small matcher that counts ways (waysFrom) and not by the engine.
  const takes = K.takes;
  // >>> waysFrom, put here by a script from the file of the rule (it is for tests only)
  // For the tests only: in how many ways the tree fits the text s (an array of characters) from the place i.
  // It gives a map from the place where a fit ends to the number of ways. A look ahead and \b count as "takes
  // nothing", so use it only on patterns without them.
  function waysFrom(n, s, i) {
      const one = (end, count) => new Map([[end, count]]);
      if (n.t === 'sign') return i < s.length && takes(n.c, s[i].codePointAt(0)) ? one(i + 1, 1) : new Map();
      if (n.t === 'zero' || n.t === 'look') return one(i, 1);
      if (n.t === 'group') return waysFrom(n.body, s, i);
      const step = (from, item) => {
          const out = new Map();
          for (const [pos, count] of from)
              for (const [end, c2] of waysFrom(item, s, pos)) out.set(end, (out.get(end) || 0) + count * c2);
          return out;
      };
      if (n.t === 'seq') { let cur = one(i, 1); for (const it of n.items) cur = step(cur, it); return cur; }
      if (n.t === 'alt') {
          const out = new Map();
          for (const it of n.items) for (const [end, c] of waysFrom(it, s, i)) out.set(end, (out.get(end) || 0) + c);
          return out;
      }
      const out = new Map();
      let cur = one(i, 1);
      const most = Math.min(n.max, s.length - i + 2);   // a round that takes nothing is a way too, up to a limit
      for (let k = 0; k <= most; k++) {
          if (k >= n.min) for (const [end, c] of cur) out.set(end, (out.get(end) || 0) + c);
          if (k < most) cur = step(cur, n.item);
          if (!cur.size) break;
      }
      return out;
  }
  // <<< waysFrom
  {
    let seed = 20261214;
    const rnd = (n) => {                                       // mulberry32
      seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return (((t ^ (t >>> 14)) >>> 0) % n);
    };
    const pick = (list) => list[rnd(list.length)];
    const ATOMS = ['a', 'a', 'b', 'b', '-', '-', '[ab]', '[^-]', '[b-]', '.', '\\w'];
    const MARKS = ['', '', '', '', '', '*', '+', '?', '{2}', '{1,2}', '{2,}', '*?', '{3}', '{0,2}'];
    const OUTER = ['*', '+', '{2,}', '{2}', '{0,3}', '+?', '{3}', '{1,4}'];
    const one = () => pick(ATOMS) + pick(MARKS);
    const flat = (n) => { let s = ''; for (let k = 0; k < n; k++) s += one(); return s; };
    const word = () => { let s = ''; for (let k = 1 + rnd(3); k > 0; k--) s += pick(['a', 'b', '-']); return s; };   // a short word: a choice between words is read exactly
    const inner = () => {
      const kind = rnd(6);
      const body = kind === 0 ? flat(2) : kind === 1 ? pick(ATOMS) + '|' + pick(ATOMS) : kind === 2 ? flat(1) + '|' + flat(2)
        : kind === 3 ? word() + '|' + word() : kind === 4 ? word() + '|' + word() + '|' + word() : flat(1);
      return '(' + body + ')' + pick(MARKS);
    };
    const seqOf = (n) => { let s = ''; for (let k = 0; k < n; k++) s += rnd(4) === 0 ? inner() : one(); return s; };
    const made = () => {
      const kind = rnd(7);
      const body = kind === 0 ? seqOf(1 + rnd(2)) + '|' + seqOf(1 + rnd(2))
        : kind === 1 ? seqOf(1) + '|' + seqOf(1) + '|' + seqOf(1)
        : kind === 2 ? word() + '|' + word() + '|' + word()
        : kind === 3 ? word() + pick(MARKS) + '|' + word() + one()
        : seqOf(1 + rnd(4));
      return '(' + body + ')' + pick(OUTER);
    };
    const texts = [];
    (function all(prefix) { texts.push(prefix); if (prefix.length < 6) for (const c of ['a', 'b', '-']) all(prefix + c); })('');
    const lists = texts.map(t => Array.from(t));
    const t0 = Date.now();
    const seen = new Set();
    let byReading = 0, byCounting = 0, refused = 0, mostSpent = 1, mostWays = 1; const wrong = [], apart = [];
    if (R && K.parsePattern && K.takes && P) for (let k = 0; k < 1500; k++) {
      const p = made();
      if (seen.has(p)) continue;
      seen.add(p);
      try {
        const verdict = P(p);
        if (verdict && verdict.kind === 'invalid') continue;
        const note = {};
        const direct = R(p, note);
        if ((verdict === null) !== (direct === null)) apart.push(p + ': patternProblem says ' + JSON.stringify(verdict) + ' and repeatProblem says ' + JSON.stringify(direct));
        if (verdict === null) {
          const spent = note.spent;
          if (spent === 1) byReading++; else byCounting++;
          if (!(Number.isInteger(spent) && spent >= 1 && spent <= K.WAYS)) { wrong.push(p + ' spent ' + spent + ', which is not a number from 1 to WAYS'); continue; }
          mostSpent = Math.max(mostSpent, spent);
          const tree = K.parsePattern(p);
          let most = 0, worst = '';
          for (const s of lists) {
            let total = 0;
            for (const c of waysFrom(tree, s, 0).values()) total = Math.max(total, c);   // the most ways to one end
            if (total > most) { most = total; worst = s.join(''); }
            if (most > spent) break;
          }
          mostWays = Math.max(mostWays, most);
          if (most > spent) wrong.push(p + (spent === 1 ? ' passes by reading, and' : ' spent ' + spent + ', and') + ' the text "' + worst + '" fits it in ' + most + ' ways');
        } else if (verdict.kind === 'repeat') refused++;
      } catch (e) { wrong.push(p + ' stopped the test with ' + String(e && e.message).slice(0, 60)); }
    }
    const ms = Date.now() - t0;
    ok(wrong.length === 0, 'a made pattern that passes by reading fits every text of up to 6 characters in one way at most, and one that passes by counting fits it in at most as many ways as it spent, and at most WAYS (' + byReading + ' pass by reading, ' + byCounting + ' by counting, the most spent ' + mostSpent + ', the most ways ' + mostWays + ')' + (wrong.length ? ': ' + wrong.slice(0, 5).join(' | ') : ''));
    ok(apart.length === 0, 'patternProblem and repeatProblem agree about every made pattern' + (apart.length ? ': ' + apart.slice(0, 3).join(' | ') : ''));
    ok(seen.size >= 1000 && byReading >= 200 && byCounting >= 100 && refused >= 500, 'the trial is not empty: ' + seen.size + ' made patterns, ' + byReading + ' pass by reading, ' + byCounting + ' by counting, ' + refused + ' are refused for their repeat');
    ok(ms < 8000, 'the trial adds only a few seconds: ' + ms + ' ms');
  }

  // large patterns: the rule must stay quick on them, with a choice of many characters, many classes, and counts inside counts
  {
    const letters = (n) => Array.from({ length: n }, (_, k) => String.fromCodePoint(0x4E00 + k));
    const LARGE = [
      ['a choice of 160 different characters in a group that repeats', '(' + letters(160).join('|') + ')+'],
      ['a choice of 499 different characters in a group that repeats (1000 characters, the most that a pattern may hold)', '(' + letters(499).join('|') + ')+'],
      ['a choice of 249 classes in a group that repeats', '(' + letters(249).map(c => '[' + c + ']').join('|') + ')+'],
      ['a count of 1,000 in a group that repeats: ([0-9]{1000}-?)+', '([0-9]{1000}-?)+'],
      ['counts inside counts: (([0-9]{30}-?){30}x?)+', '(([0-9]{30}-?){30}x?)+'],
      ['200 words that start with the same two letters', '(' + letters(200).map(c => 'ab' + c).join('|') + ')+']
    ];
    for (const [what, p] of LARGE) {
      const t0 = Date.now();
      const r = P ? P(p) : 'no function';
      const ms = Date.now() - t0;
      ok(r === null && ms < 1000, what + ' passes in under a second: ' + ms + ' ms' + (r === null ? '' : '   GOT ' + JSON.stringify(r)));
    }
  }
}

// <<< 37-F block: repeat

// >>> 37-F block: nohang
console.log('\n=== 37-F item 4: K134 runs a pattern on the values of the source, and a pattern that K131 refused is not run');
{
  // (a+)+b can keep the engine busy for longer than anyone waits, on a text of 40 characters that fits the group and misses the b.
  // The source is analyzed in a process of its own with a time limit, so a hang is a failed check and not a stuck run.
  const PATTERN = '@regex("(a+)+b") @max(60)';
  const sources = [
    ['a value of 40 characters that fit the group', 'a'.repeat(40)],
    ['a value of 39 characters that fit and one that does not', 'a'.repeat(39) + '!'],
    ['a value that is too long for @max', 'a'.repeat(70)],
    ['a value that fits the whole pattern', 'a'.repeat(30) + 'b']
  ].map(([title, value]) => [title, rcTable([PATTERN, 'code: text']) + 'function f() {\n    T.add(code: "' + value + '")\n}\n']);
  const CHILD = [
    "import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path';",
    "const [folder, json] = process.argv.slice(1);",
    "const code = ['core1.js', 'core2.js'].map(f => fs.readFileSync(path.join(folder, f), 'utf8')).join('\\n') + '\\n;globalThis.TheTool = { analyze };';",
    "vm.runInThisContext(code);",
    "const answers = JSON.parse(json).map(src => globalThis.TheTool.analyze({ 'a.kav': src }).files['a.kav'].diags.map(d => d.code + ' ' + d.msg));",
    "console.log(JSON.stringify(answers));"
  ].join('\n');
  const t0 = Date.now();
  const run = spawnSync(process.execPath, ['--input-type=module', '-e', CHILD, dir, JSON.stringify(sources.map(x => x[1]))], { encoding: 'utf8', timeout: 20000, killSignal: 'SIGKILL' });
  const took = Date.now() - t0;
  const finished = !run.error && run.status === 0;
  ok(finished, 'check answers for all four sources, and answers at once (it took ' + took + ' ms)' + (finished ? '' : '   IT DID NOT FINISH: ' + (run.error ? run.error.code : 'status ' + run.status) + ' ' + String(run.stderr || '').split('\n')[0]));
  let answers = [];
  try { answers = JSON.parse(run.stdout); } catch (e) { /* the checks below say what is missing */ }
  const REPEAT_START = 'K131 The pattern of @regex holds a group that repeats, and one text can fit it in more than one way';
  sources.forEach(([title, src], i) => {
    const said = answers[i] || [];
    ok(said.some(m => m.startsWith(REPEAT_START)), 'K131 is given for the pattern: ' + title + (said.length ? '' : '   NO ANSWER'));
    ok(!said.some(m => m.startsWith('K134') && /the pattern/.test(m)), 'and K134 does not say that the value misses the pattern: ' + title);
  });
  ok((answers[2] || []).some(m => m.startsWith('K134') && /at most 60 characters\.$/.test(m)), 'a value that is too long still gets K134 for @max: ' + JSON.stringify((answers[2] || []).filter(m => m.startsWith('K134'))));
  ok(took < 8000, 'it took less than eight seconds in all: ' + took + ' ms');
  // in this process too, the rule that K131 refused is not run on a value
  const F = K.ruleFailures;
  const quick = (entry, value) => { const t = Date.now(); const r = F ? F(entry, value) : null; return { r: r, ms: Date.now() - t }; };
  if (F && K.patternProblem && K.patternProblem('(a+)+b') && K.patternProblem('(a+)+b').kind === 'repeat') {
    const a = quick({ type: 'text', required: true, rules: [{ rule: 'regex', value: '(a+)+b' }] }, 'a'.repeat(40));
    ok(a.r && a.r.join() === '' && a.ms < 1000, 'ruleFailures does not run a pattern that patternProblem refuses: [' + (a.r || []).join() + '] in ' + a.ms + ' ms');
  } else ok(false, 'ruleFailures does not run a pattern that patternProblem refuses (the rule of the repeat is not there yet)');
}

// <<< 37-F block: nohang

console.log('\n=== 37 item 5: the check of one value, ruleFailures(entry, value)');
{
  const F = K.ruleFailures;
  ok(typeof F === 'function', 'there is one pure function: ruleFailures');
  const R = { email: { rule: 'email' }, url: { rule: 'url' }, scan: { rule: 'scan' }, words: { rule: 'words' },
    min: (n, c) => ({ rule: 'min', value: n, counts: c || 'characters' }), max: (n, c) => ({ rule: 'max', value: n, counts: c || 'characters' }), regex: (p) => ({ rule: 'regex', value: p }) };
  const E = (type, required, rules) => ({ type: type, required: required, rules: rules || [] });
  const WORD = (n) => 'x'.repeat(n);
  // the sign U+0000, the two halves of a pair on their own, and a whole pair (made from numbers: no escape is typed)
  const NUL = String.fromCharCode(0), HI = String.fromCharCode(0xD83D), LO = String.fromCharCode(0xDE00), PAIR = String.fromCodePoint(0x1F600);
  const cases = [
    // 1. no value
    ['a missing text that is required (undefined)', E('text', true), undefined, ['required']],
    ['a missing text that is required (null)', E('text', true), null, ['required']],
    ['a missing text that is required (the empty text)', E('text', true), '', ['required']],
    ['a missing value that is required: nothing else is checked', E('text', true, [R.min(2), R.regex('[0-9]+'), R.scan]), '', ['required']],
    ['a missing text that may stay empty', E('text', false), '', []],
    ['a missing text that may stay empty, with rules (null)', E('text', false, [R.min(5), R.email]), null, []],
    ['a missing text that may stay empty, with rules (undefined)', E('text', false, [R.min(5), R.regex('a')]), undefined, []],
    ['a missing e-mail that may stay empty', E('email', false, [R.email]), '', []],
    ['a missing number that is required', E('number', true), null, ['required']],
    ['the number 0 is a value', E('number', true, [R.min(0, 'value')]), 0, []],
    ['false is a value', E('bool', true), false, []],
    ['a text of spaces is a value, not a missing one', E('text', true), '   ', []],
    // 2. the kind
    ['a number given to a text', E('text', true), 5, ['type']],
    ['a number given to a text with rules: only the type fails', E('text', true, [R.min(2), R.max(9), R.regex('a'), R.scan]), 5, ['type']],
    ['true given to a text', E('text', true), true, ['type']],
    ['a list given to a text', E('text', true), ['a'], ['type']],
    ['an object given to a text', E('text', true), { a: 1 }, ['type']],
    ['a text that holds a number is not a number', E('number', true), '5', ['type']],
    ['NaN is not a number', E('number', true), NaN, ['type']],
    ['an infinity is not a number', E('number', true), Infinity, ['type']],
    ['a negative infinity is not a number', E('money', true), -Infinity, ['type']],
    ['a number', E('number', true), 5, []],
    ['a decimal money', E('money', true), 19.99, []],
    ['ms is a number too', E('ms', true), 250, []],
    ['a text given to a bool', E('bool', true), 'true', ['type']],
    ['true given to a bool', E('bool', true), true, []],
    ['a number given to a date', E('date', true), 5, ['type']],
    ['a text given to a date', E('date', true), '2026-12-14', []],
    ['a number given to an image', E('image', true), 5, ['type']],
    ['a text given to a color', E('color', true), '#FFD93D', []],
    ['a number given to an e-mail', E('email', true, [R.email]), 5, ['type']],
    ['a list type is not checked', E('text[]', true), 5, []],
    ['a data shape is not checked', E('Lead', true), { a: 1 }, []],
    ['a data shape that is required and missing', E('Lead', true), null, ['required']],
    // 3. min and max: characters, counted in code points
    ['an emoji outside the basic plane counts one: min(2) fails', E('text', true, [R.min(2)]), '\u{1F600}', ['min']],
    ['an emoji counts one: max(1) passes', E('text', true, [R.max(1)]), '\u{1F600}', []],
    ['two emoji against max(1)', E('text', true, [R.max(1)]), '\u{1F600}\u{1F600}', ['max']],
    ['e with a separate accent counts two: max(1) fails', E('text', true, [R.max(1)]), 'é', ['max']],
    ['e with a separate accent counts two: min(2) passes', E('text', true, [R.min(2)]), 'é', []],
    ['Hebrew, four letters, max(4)', E('text', true, [R.max(4)]), 'שלום', []],
    ['Hebrew, four letters, max(3)', E('text', true, [R.max(3)]), 'שלום', ['max']],
    ['Hebrew, four letters, min(5)', E('text', true, [R.min(5)]), 'שלום', ['min']],
    ['a value equal to the minimum', E('text', true, [R.min(2)]), 'ab', []],
    ['a value equal to the maximum', E('text', true, [R.max(2)]), 'ab', []],
    ['one more than the maximum', E('text', true, [R.max(2)]), 'abc', ['max']],
    ['one less than the minimum', E('text', true, [R.min(2)]), 'a', ['min']],
    ['a line end counts as a character', E('text', true, [R.max(2)]), 'a\nb', ['max']],
    ['min and max on an e-mail', E('email', true, [R.email, R.min(8), R.max(20)]), 'a@b.co', ['min']],
    // 3. min and max: numbers
    ['a number below the minimum', E('number', true, [R.min(2, 'value')]), 1, ['min']],
    ['a number at the minimum', E('number', true, [R.min(2, 'value')]), 2, []],
    ['a number above the minimum', E('number', true, [R.min(2, 'value')]), 3, []],
    ['a number below the maximum', E('number', true, [R.max(60, 'value')]), 59, []],
    ['a number at the maximum', E('number', true, [R.max(60, 'value')]), 60, []],
    ['a number above the maximum', E('number', true, [R.max(60, 'value')]), 61, ['max']],
    ['a decimal minimum, below', E('money', true, [R.min(0.5, 'value')]), 0.4, ['min']],
    ['a decimal minimum, at', E('money', true, [R.min(0.5, 'value')]), 0.5, []],
    ['a decimal maximum, at', E('money', true, [R.max(2.25, 'value')]), 2.25, []],
    ['a decimal maximum, above', E('money', true, [R.max(2.25, 'value')]), 2.26, ['max']],
    ['a negative minimum, at', E('number', true, [R.min(-5, 'value')]), -5, []],
    ['a negative minimum, below', E('number', true, [R.min(-5, 'value')]), -6, ['min']],
    ['both bounds of a number, inside', E('ms', true, [R.min(10, 'value'), R.max(20, 'value')]), 15, []],
    // 3. regex
    ['a pattern that matches only the start of the value fails', E('text', true, [R.regex('[0-9]+')]), '123abc', ['regex']],
    ['a pattern that matches only the end of the value fails', E('text', true, [R.regex('[0-9]+')]), 'abc123', ['regex']],
    ['a pattern that matches the whole value', E('text', true, [R.regex('[0-9]+')]), '123', []],
    ['the dot matches a line end', E('text', true, [R.regex('a.b')]), 'a\nb', []],
    ['\\d does not match Arabic-Indic digits', E('text', true, [R.regex('\\d+')]), '١٢٣', ['regex']],
    ['\\d matches the digits of the basic plane', E('text', true, [R.regex('\\d+')]), '123', []],
    ['\\w is ASCII only', E('text', true, [R.regex('\\w+')]), 'é', ['regex']],
    ['an alternation is tried for the whole value', E('text', true, [R.regex('a|ab')]), 'ab', []],
    ['the example of the design, a value that fits', E('text', true, [R.regex('^[0-9-]{9,11}$')]), '123-456-789', []],
    ['the example of the design, a value that is too short', E('text', true, [R.regex('^[0-9-]{9,11}$')]), '12', ['regex']],
    ['a Hebrew pattern, a Hebrew value', E('text', true, [R.regex('[א-ת]+')]), 'שלום', []],
    ['a Hebrew pattern, a Latin value', E('text', true, [R.regex('[א-ת]+')]), 'abc', ['regex']],
    ['a value longer than max, with a pattern that would fail too: only max is reported', E('text', true, [R.max(3), R.regex('[0-9]+')]), 'abcdef', ['max']],
    ['a value within max that fails the pattern', E('text', true, [R.max(3), R.regex('[0-9]+')]), 'abc', ['regex']],
    ['a value that fails min and the pattern: both are reported, in order', E('text', true, [R.min(5), R.regex('[0-9]+')]), 'ab', ['min', 'regex']],
    ['a pattern that cannot be compiled is not tried, and nothing is thrown', E('text', true, [R.regex('(')]), 'abc', []],
    // 3. the type rules
    ['an e-mail address', E('email', true, [R.email]), 'a@b.co', []],
    ['an e-mail address with a dot, a plus and a percent sign', E('email', true, [R.email]), 'first.last+tag%x@sub.example.com', []],
    ['an e-mail address with a hyphen and an underscore', E('email', true, [R.email]), 'a_b-c@x-y.org', []],
    ['an e-mail address with capital letters', E('email', true, [R.email]), 'A@B.C', []],
    ['an e-mail address with no dot after the @', E('email', true, [R.email]), 'a@b', ['email']],
    ['an e-mail address with nothing before the @', E('email', true, [R.email]), '@b.com', ['email']],
    ['an e-mail address with a dot right after the @', E('email', true, [R.email]), 'a@.com', ['email']],
    ['an e-mail address with a space', E('email', true, [R.email]), 'a b@c.com', ['email']],
    ['an e-mail address with two dots in a row', E('email', true, [R.email]), 'a@b..com', ['email']],
    ['an e-mail address with a space at the end', E('email', true, [R.email]), 'a@b.com ', ['email']],
    ['an e-mail address with a line end at the end', E('email', true, [R.email]), 'a@b.com\n', ['email']],
    ['an e-mail address with Hebrew letters', E('email', true, [R.email]), 'שלום@b.com', ['email']],
    ['an e-mail address of 254 characters', E('email', true, [R.email]), WORD(242) + '@example.com', []],
    ['an e-mail address of 255 characters', E('email', true, [R.email]), WORD(243) + '@example.com', ['email']],
    ['a web address', E('url', true, [R.url]), 'https://example.com/path?x=1&y=2#frag', []],
    ['a web address with http and a port', E('url', true, [R.url]), 'http://localhost:8080/', []],
    ['a web address with a letter outside ASCII', E('url', true, [R.url]), 'https://a.b/ü', []],
    ['a web address with ftp', E('url', true, [R.url]), 'ftp://a.b', ['url']],
    ['a web address with no scheme', E('url', true, [R.url]), 'example.com', ['url']],
    ['a web address with nothing after the scheme', E('url', true, [R.url]), 'https://', ['url']],
    ['a web address with a space', E('url', true, [R.url]), 'https://a b', ['url']],
    ['a web address with a quote', E('url', true, [R.url]), 'https://a.b/"x', ['url']],
    ['a web address with an angle bracket', E('url', true, [R.url]), 'https://a.b/<x>', ['url']],
    ['a web address with one slash', E('url', true, [R.url]), 'http:/a.b', ['url']],
    ['a web address with a line end at the end', E('url', true, [R.url]), 'https://a.b/\n', ['url']],
    ['a web address of 2048 characters', E('url', true, [R.url]), 'https://a.b/' + WORD(2036), []],
    ['a web address of 2049 characters', E('url', true, [R.url]), 'https://a.b/' + WORD(2037), ['url']],
    // 3. the scan, and the rule in words
    // decision 38: the scan is a rule in words, and only the code of the server holds it: this check passes over it, as it passes over words
    ['the scan is not checked here: an injection passes', E('text', true, [R.scan]), "x' OR '1'='1", []],
    ['the scan lets an ordinary text pass', E('text', true, [R.scan]), 'Please select a time.', []],
    ['a rule in words is skipped', E('text', true, [R.words]), 'anything at all', []],
    ['a rule in words does not stop the others', E('text', true, [R.min(5), R.words]), 'ab', ['min']],
    ['the failures come in the order of the rules: type, min, max, regex (the scan is not one of them)', E('text', true, [R.min(20), R.regex('[0-9]+'), R.scan]), "x'--", ['min', 'regex']],
    ['the order does not depend on the order of the list', E('text', true, [R.scan, R.regex('[0-9]+'), R.min(20)]), "x'--", ['min', 'regex']],
    ['an entry with no rules', E('text', true), 'anything', []],
    ['an entry with no list of rules', { type: 'text', required: true }, 'anything', []],
    // 37-F item 6: a text that holds U+0000 fails type, and nothing else is checked
    ['a text with U+0000 in the middle fails type only', E('text', true, [R.min(2), R.max(9), R.regex('a.b'), R.scan]), 'a' + NUL + 'b', ['type']],
    ['a text with U+0000, in an entry that may stay empty', E('text', false, [R.max(9)]), 'a' + NUL + 'b', ['type']],
    ['a text with U+0000, in an entry with no rule', E('text', true), 'a' + NUL + 'b', ['type']],
    ['a text with U+0000 at the end', E('text', true, [R.max(1)]), 'a' + NUL, ['type']],
    ['a text that is only U+0000', E('text', true), NUL, ['type']],
    ['a text that is only U+0000, in an entry that may stay empty', E('text', false), NUL, ['type']],
    ['a text that is only U+0000 is not a missing value, and its minimum is not looked at', E('text', true, [R.min(5)]), NUL, ['type']],
    ['an e-mail address with U+0000', E('email', true, [R.email]), 'a@b.co' + NUL, ['type']],
    ['a date with U+0000', E('date', true), '2026-12-14' + NUL, ['type']],
    // 37-F item 7: half of a pair, with no partner, fails type; a whole pair passes and counts as one character
    ['a lone first half of a pair fails type', E('text', true, [R.min(1)]), HI, ['type']],
    ['a lone second half of a pair fails type', E('text', true, [R.min(1)]), LO, ['type']],
    ['a lone half in the middle of a text, with rules', E('text', true, [R.max(9), R.regex('.*'), R.scan]), 'a' + HI + 'b', ['type']],
    ['the two halves in the wrong order are two lone halves', E('text', true), LO + HI, ['type']],
    ['a lone half, in an entry that may stay empty', E('text', false), HI, ['type']],
    ['a lone half, in an entry with no rule', E('text', true), 'a' + LO, ['type']],
    ['a whole pair passes and counts as one character: max(1)', E('text', true, [R.max(1)]), PAIR, []],
    ['a whole pair counts as one character: min(2) fails', E('text', true, [R.min(2)]), PAIR, ['min']],
    ['two whole pairs next to each other', E('text', true, [R.max(2)]), PAIR + PAIR, []],
    ['a whole pair between two letters', E('text', true, [R.min(3), R.max(3)]), 'a' + PAIR + 'b', []],
    // 37-F item 8: a whole number that is too large fails type
    ['the largest whole number that is safe passes', E('number', true), 9007199254740991, []],
    ['the next whole number fails type', E('number', true), 9007199254740992, ['type']],
    ['and the one after it, as JavaScript reads it', E('number', true), 9007199254740993, ['type']],
    ['the same three below zero: the safe one passes', E('number', true), -9007199254740991, []],
    ['below zero, the next one fails type', E('number', true), -9007199254740992, ['type']],
    ['below zero, the one after it', E('number', true), -9007199254740993, ['type']],
    ['1e300 fails type', E('number', true), 1e300, ['type']],
    ['-1e300 fails type, in a money entry', E('money', true), -1e300, ['type']],
    ['0.5 passes', E('number', true), 0.5, []],
    ['1.5e10 passes', E('number', true), 1.5e10, []],
    ['a number that is too large, with rules: only type fails', E('number', true, [R.min(0, 'value'), R.max(5, 'value')]), 9007199254740992, ['type']],
    ['a number that is too large, in an entry that may stay empty', E('ms', false), 1e300, ['type']],
    // 37-F item 11: a rule regex with no pattern refuses the value; an entry with no key required is not required
    ['a rule regex with no pattern refuses the value', E('text', true, [{ rule: 'regex' }]), 'abc', ['regex']],
    ['a rule regex whose pattern is null refuses the value', E('text', true, [{ rule: 'regex', value: null }]), 'abc', ['regex']],
    ['a rule regex whose pattern is a number refuses the value', E('text', true, [{ rule: 'regex', value: 5 }]), 'abc', ['regex']],
    ['a rule regex with no pattern, after a minimum that fails: both are reported', E('text', true, [R.min(5), { rule: 'regex' }]), 'abc', ['min', 'regex']],
    ['a rule regex with no pattern, and no value to check', E('text', false, [{ rule: 'regex' }]), '', []],
    ['an entry with no key required: the empty text is not missing', { type: 'text', rules: [R.min(2)] }, '', []],
    ['an entry with no key required: undefined', { type: 'text', rules: [] }, undefined, []],
    ['an entry with no key required: null in a number', { type: 'number', rules: [] }, null, []],
    ['an entry with no key required still checks the value that it is given', { type: 'text', rules: [R.min(2)] }, 'a', ['min']],
    // 37-F item 19: a value that is too long, or that is no address, never reaches the pattern
    ['an e-mail entry with a pattern, given no address: email only, the pattern is not tried', E('email', true, [R.email, R.regex('[a-z]+@x[.]com')]), 'nope', ['email']],
    ['an e-mail address that is too long for the type, with a pattern that fails too: email only', E('email', true, [R.email, R.regex('[a-z]+@x[.]com')]), WORD(243) + '@example.com', ['email']],
    ['an e-mail address that fails the pattern: regex', E('email', true, [R.email, R.regex('[a-z]+@x[.]com')]), 'a@example.com', ['regex']],
    ['an e-mail address that meets the pattern', E('email', true, [R.email, R.regex('[a-z]+@x[.]com')]), 'a@x.com', []],
    ['an e-mail entry with a minimum and a pattern, given no address: email and min, not regex', E('email', true, [R.email, R.min(20), R.regex('[a-z]+@x[.]com')]), 'nope', ['email', 'min']],
    ['a url entry with a pattern, given no address: url only', E('url', true, [R.url, R.regex('https://x[.]com/.*')]), 'nope', ['url']],
    ['a web address that is too long for the type, with a pattern that fails too: url only', E('url', true, [R.url, R.regex('https://x[.]com/.*')]), 'https://a.b/' + WORD(2037), ['url']],
    ['a web address that fails the pattern: regex', E('url', true, [R.url, R.regex('https://x[.]com/.*')]), 'https://y.com/', ['regex']],
    ['a web address that meets the pattern', E('url', true, [R.url, R.regex('https://x[.]com/.*')]), 'https://x.com/a', []],
    ['a text of 100000 characters, with max(60) and the pattern (a|b)*c: max only', E('text', true, [R.max(60), R.regex('(a|b)*c')]), 'a'.repeat(100000), ['max']],
    ['a text of 61 characters, with max(60) and the pattern (a|b)*c: max only', E('text', true, [R.max(60), R.regex('(a|b)*c')]), 'a'.repeat(61), ['max']],
    ['a text of 60 characters is tried against the pattern', E('text', true, [R.max(60), R.regex('(a|b)*c')]), 'a'.repeat(60), ['regex']],
    ['a text that is too long for max, with a pattern that it would meet: max only', E('text', true, [R.max(3), R.regex('[a-z]+')]), 'abcdef', ['max']],
    // 37-F, second pass: when max, email or url failed for a value, the text is not scanned either
    ['a value longer than max that looks like an attempt: max only, the text is not scanned', E('text', true, [R.max(5), R.scan]), "x' or 1=1 --", ['max']],
    ['a value one over max that looks like an attempt: max only', E('text', true, [R.max(11), R.scan]), "x' or 1=1 --", ['max']],
    ['a value of exactly max that looks like an attempt: nothing fails, the scan is not checked here', E('text', true, [R.max(12), R.scan]), "x' or 1=1 --", []],
    ['a value within max that looks like an attempt: nothing fails', E('text', true, [R.max(60), R.scan]), "x' or 1=1 --", []],
    ['an e-mail entry with the scan, given no address that looks like an attempt: email only', E('email', true, [R.email, R.scan]), "x' or 1=1 --", ['email']],
    ['a url entry with the scan, given no address that looks like an attempt: url only', E('url', true, [R.url, R.scan]), "x' or 1=1 --", ['url']],
    ['an e-mail address too long for max that looks like an attempt: email and max, no scan', E('email', true, [R.email, R.max(5), R.scan]), "x' or 1=1 --", ['email', 'max']],
    ['a web address that is fine and looks like an attempt: nothing fails', E('url', true, [R.url, R.scan]), "https://example.com/?a=';--", []],
    ['a value too short for min that looks like an attempt: min only', E('text', true, [R.min(30), R.scan]), "x' or 1=1 --", ['min']],
    ['a value within max that fails the pattern and looks like an attempt: regex only', E('text', true, [R.max(60), R.regex('[a-z]+'), R.scan]), "x' or 1=1 --", ['regex']]
  ];
  ok(cases.length >= 40, 'at least forty cases: ' + cases.length);
  for (const [title, entry, value, want] of cases) {
    let got, err = '';
    try { got = F ? F(entry, value) : undefined; } catch (e) { err = ' THREW ' + e.message; }
    ok(Array.isArray(got) && got.join() === want.join(), title + ' -> [' + want.join(', ') + ']' + (Array.isArray(got) && got.join() === want.join() ? '' : '   GOT ' + JSON.stringify(got) + err));
  }
  // the entry and the value are not touched
  const ent = E('text', true, [R.min(2), R.max(9)]); const copy = JSON.stringify(ent);
  if (F) F(ent, 'abc');
  ok(JSON.stringify(ent) === copy, 'the entry is left as it was');
  // 37-F item 19: a text of 100000 characters meets max first, and the pattern is never tried: it answers at once
  const t100 = Date.now();
  const got100 = F ? F(E('text', true, [R.max(60), R.regex('(a|b)*c')]), 'a'.repeat(100000)) : null;
  const ms100 = Date.now() - t100;
  ok(Array.isArray(got100) && got100.join() === 'max' && ms100 < 200, 'a text of 100000 characters given to max(60) and (a|b)*c answers at once with max only: [' + (got100 || []).join() + '] in ' + ms100 + ' ms');
  // 37-F, second pass: the same text with the scan, which would find an attempt at its start: max only, and the text is not scanned
  const tScan = Date.now();
  const gotScan = F ? F(E('text', true, [R.max(60), R.scan]), "' or 1=1".padEnd(100000, ' ')) : null;
  const msScan = Date.now() - tScan;
  ok(Array.isArray(gotScan) && gotScan.join() === 'max' && msScan < 200, 'a text of 100000 characters given to max(60) and the scan answers at once with max only: [' + (gotScan || []).join() + '] in ' + msScan + ' ms');
}

console.log('\n=== decision 38: the tool holds no list of patterns of injection attempts');
{
  // 37 item 5 held here the function looksLikeInjection, its five patterns, and the 180 texts that they were measured on. The scan is a rule in
  // words now: the intent line of each column says what is refused, and a builder builds that check. No list of patterns stays in the tool.
  ok(K.looksLikeInjection === undefined, 'there is no function looksLikeInjection any more');
  const F = K.ruleFailures;
  const entry = { type: 'text', required: true, rules: [{ rule: 'scan' }] };
  for (const t of ["x' OR '1'='1", 'a uNiOn SeLeCt 1', "admin'--", '<script>alert(1)</script>', "x'; DROP TABLE users", "Hello! ' or 1=1", 'Please select a time.']) {
    const got = F(entry, t);
    ok(Array.isArray(got) && got.length === 0, 'a text is not judged by the scan in the check of one value: ' + JSON.stringify(t) + ' -> ' + JSON.stringify(got));
  }
  ok(F({ type: 'text', required: true, rules: [{ rule: 'min', value: 20, counts: 'characters' }, { rule: 'scan' }] }, "x'--").join() === 'min', 'and the rules that are checked are as they were: only the minimum fails here');
}

console.log('\n=== 37 item 6: the rule in words, ruleInWords(rule)');
{
  const W = K.ruleInWords;
  ok(typeof W === 'function', 'there is one function: ruleInWords');
  const rows = [
    [{ rule: 'min', value: 2, counts: 'characters' }, 'at least 2 characters'], [{ rule: 'min', value: 1, counts: 'characters' }, 'at least 1 character'], [{ rule: 'min', value: 0, counts: 'characters' }, 'at least 0 characters'],
    [{ rule: 'max', value: 60, counts: 'characters' }, 'at most 60 characters'], [{ rule: 'max', value: 1, counts: 'characters' }, 'at most 1 character'],
    [{ rule: 'min', value: 2, counts: 'value' }, 'at least 2'], [{ rule: 'max', value: 60, counts: 'value' }, 'at most 60'], [{ rule: 'min', value: 0.5, counts: 'value' }, 'at least 0.5'], [{ rule: 'max', value: -5, counts: 'value' }, 'at most -5'],
    [{ rule: 'min', value: 1, counts: 'value' }, 'at least 1'],
    [{ rule: 'regex', value: '^[0-9-]{9,11}$' }, 'the pattern ^[0-9-]{9,11}$'], [{ rule: 'regex', value: 'שלום' }, 'the pattern שלום'],
    [{ rule: 'email' }, 'an e-mail address'], [{ rule: 'url' }, 'a web address'],
    [{ rule: 'scan' }, 'a scan in words'], [{ rule: 'words' }, 'a rule in words']
  ];
  for (const [rule, want] of rows) { const got = W ? W(rule) : undefined; ok(got === want, JSON.stringify(rule) + ' -> ' + want + (got === want ? '' : '   GOT ' + JSON.stringify(got))); }
}

console.log('\n=== 37 item 6: K134, a value in an add line that does not meet the rule of its column');
{
  // the function is put after the table; every column that is required gets a value
  const ADD = (cols, line, dbDecs) => rcTable(cols, dbDecs) + 'function f() {\n    ' + line + '\n}\n';
  const MSG = (c, v, rule) => 'T.add gives the column \'' + c + '\' the value ' + v + ', which does not meet its rule: ' + rule + '.';
  rcHas('a text shorter than min', ADD(['@min(2) @max(5)', 'name: text'], 'T.add(name: "x")'), 'K134', MSG('name', '"x"', 'at least 2 characters'));
  rcHas('a text longer than max', ADD(['@max(3)', 'name: text'], 'T.add(name: "abcd")'), 'K134', MSG('name', '"abcd"', 'at most 3 characters'));
  rcHas('a text longer than max of one character', ADD(['@max(1)', 'name: text'], 'T.add(name: "ab")'), 'K134', MSG('name', '"ab"', 'at most 1 character'));
  rcHas('a number below min', ADD(['@min(18)', 'age: number'], 'T.add(age: 5)'), 'K134', MSG('age', '5', 'at least 18'));
  rcHas('a number above max', ADD(['@max(60)', 'age: number'], 'T.add(age: 61)'), 'K134', MSG('age', '61', 'at most 60'));
  rcHas('a money above a decimal max, written as the source writes it', ADD(['@max(2.4)', 'price: money'], 'T.add(price: 2.50)'), 'K134', MSG('price', '2.50', 'at most 2.4'));
  rcHas('a negative number below min', ADD(['@min(-5)', 'level: number'], 'T.add(level: -6)'), 'K134', MSG('level', '-6', 'at least -5'));
  rcHas('a value that does not match the pattern', ADD(['@regex("^[0-9]+$") @max(9)', 'code: text'], 'T.add(code: "abc")'), 'K134', MSG('code', '"abc"', 'the pattern ^[0-9]+$'));
  rcHas('an e-mail column given something that is no address', ADD(['mail: email'], 'T.add(mail: "not an address")'), 'K134', MSG('mail', '"not an address"', 'an e-mail address'));
  rcHas('a url column given something that is no web address', ADD(['site: url'], 'T.add(site: "example.com")'), 'K134', MSG('site', '"example.com"', 'a web address'));
  // decision 38: the scan is a rule in words, and a value of an add line is never judged by one: no K134 for a text that the old list refused
  rcNone('a text with an injection attempt, in a column with @scanForInjects: no K134', ADD(['@scanForInjects', 'note: text'], 'T.add(note: "x\' OR \'1\'=\'1")'), /^K134$/);
  rcNone('the same in a database that has @scanForInjects: no K134', ADD(['note: text'], 'T.add(note: "a\'--")', '@sqlite @scanForInjects'), /^K134$/);
  // 37-F, second pass: a value that is too long for max, or is no address, is not scanned: K134 names the address or the maximum and not the scan
  rcHas('and in an e-mail column of such a database: the address is checked first', ADD(['mail: email'], 'T.add(mail: "a\'--")', '@sqlite @scanForInjects'), 'K134', MSG('mail', '"a\'--"', 'an e-mail address'));
  ok(!rcDiags(ADD(['mail: email'], 'T.add(mail: "a\'--")', '@sqlite @scanForInjects')).some(d => d.code === 'K134' && /injection attempt/.test(d.msg)), 'and a text that is no address is not scanned: there is no second K134 for the scan');
  rcHas('a text longer than max that looks like an attempt gets K134 for max', ADD(['@max(5) @scanForInjects', 'note: text'], 'T.add(note: "x\' OR \'1\'=\'1")'), 'K134', MSG('note', '"x\' OR \'1\'=\'1"', 'at most 5 characters'));
  ok(!rcDiags(ADD(['@max(5) @scanForInjects', 'note: text'], 'T.add(note: "x\' OR \'1\'=\'1")')).some(d => d.code === 'K134' && /injection attempt/.test(d.msg)), 'and it is not scanned: there is no second K134 for the scan');
  rcNone('a web address that is fine and looks like an attempt gets no K134 for the scan', ADD(['site: url'], 'T.add(site: "https://example.com/?a=\';--")', '@sqlite @scanForInjects'), /^K134$/);
  // one message for each rule that fails
  const two = rcDiags(ADD(['@min(5) @regex("^[0-9]+$") @max(9)', 'code: text'], 'T.add(code: "ab")')).filter(d => d.code === 'K134');
  ok(two.length === 2 && /at least 5 characters\.$/.test(two[0].msg) && /the pattern \^\[0-9\]\+\$\.$/.test(two[1].msg), 'a value that fails two rules gets two messages, in the order of the rules: ' + two.map(d => d.msg).join(' | '));
  // and nothing is said when it is fine
  rcNone('a value that meets every rule', ADD(['@min(2) @max(5) @regex("^[a-z]+$")', 'name: text', '@min(1) @max(9)', 'n: number', 'mail: email', 'site: url'], 'T.add(name: "abc", n: 5, mail: "a@b.co", site: "https://a.b")'), /^K134$/);
  rcNone('a value equal to the bounds', ADD(['@min(2) @max(5)', 'name: text', '@min(1) @max(9)', 'n: number'], 'T.add(name: "ab", n: 9)'), /^K134$/);
  rcNone('an optional column given the empty text', ADD(['@min(5) @max(9)', 'name: text?'], 'T.add(name: "")'), /^K13\d$|^K10\d$/);
  rcNone('an optional e-mail given the empty text', ADD(['mail: email?'], 'T.add(mail: "")'), /^K13\d$|^K10\d$/);
  // what is not a text or a number in the line is not checked
  rcNone('a name', ADD(['@min(5) @max(9)', 'name: text'], 'T.add(name: now)'), /^K134$/);
  const FN = rcTable(['@min(5) @max(9)', 'name: text']) + 'function f(x: text) {\n    T.add(name: x)\n}\n';
  rcNone('a parameter', FN, /^K134$/);
  const SHAPE = rcTable(['@min(5) @max(9)', 'name: text']) + 'data L { name: text }\nfunction f(l: L) {\n    T.add(l)\n}\n';
  rcNone('a whole data shape', SHAPE, /^K134$/);
  const FIELD = rcTable(['@min(5) @max(9)', 'name: text']) + 'data L { name: text }\nfunction f(l: L) {\n    T.add(name: l.name)\n}\n';
  rcNone('a field of a data shape', FIELD, /^K134$/);
  rcNone('a description', ADD(['@min(5) @max(9)', 'name: text'], 'T.add(name: { human: "the name of the visitor", intent: "The name." })'), /^K134$/);
  rcNone('a rule in words is not checked by the tool', ADD(['@secCol("a normal name")', 'name: text'], 'T.add(name: "x")'), /^K134$/);
  rcNone('a value of the wrong kind has its own message and no K134', ADD(['@min(2) @max(5)', 'name: text'], 'T.add(name: 5)'), /^K134$/);
  rcHas('a value of the wrong kind has its own message', ADD(['@min(2) @max(5)', 'name: text'], 'T.add(name: 5)'), 'K103', 'Expected text, got a number.');
  // the message stands on the value
  const src = ADD(['@max(3)', 'name: text'], 'T.add(name: "abcd")');
  const d = rcDiags(src).find(x => x.code === 'K134');
  ok(!!d && src.slice(d.s, d.e) === '"abcd"', 'the message stands on the value: ' + (d ? JSON.stringify(src.slice(d.s, d.e)) : 'no message'));
}

console.log('\n=== 37 item 7: the rules of every table, tableRules(A) and databaseProtection(A, name)');
{
  ok(typeof K.tableRules === 'function' && typeof K.databaseProtection === 'function', 'there are two functions: tableRules and databaseProtection');
  const A = K.analyze({ 'a.kav': RC_SRC });
  const got = K.tableRules ? K.tableRules(A) : null;
  const want = [{ unit: 'table:Leads', name: 'Leads', database: 'StudioData', columns: [
    { name: 'name', type: 'text', required: true, rules: [{ rule: 'min', value: 2, counts: 'characters' }, { rule: 'max', value: 60, counts: 'characters' }, { rule: 'scan' }, { rule: 'words' }] },
    { name: 'email', type: 'email', required: true, rules: [{ rule: 'email' }, { rule: 'scan' }] },
    { name: 'message', type: 'text', required: false, rules: [{ rule: 'max', value: 2000, counts: 'characters' }, { rule: 'scan' }] },
    { name: 'received', type: 'date', required: true, rules: [] }] }];
  ok(JSON.stringify(got) === JSON.stringify(want), 'the example of the design gives the rules that the file of rules holds' + (JSON.stringify(got) === JSON.stringify(want) ? '' : '\n    GOT  ' + JSON.stringify(got) + '\n    WANT ' + JSON.stringify(want)));
  const db = K.databaseProtection;
  ok(!!db && JSON.stringify(db(A, 'StudioData')) === JSON.stringify({ sqlParamsOnly: true, scanForInjects: true }), 'the database of the example has both protections: ' + JSON.stringify(db && db(A, 'StudioData')));
  const A2 = K.analyze({ 'a.kav': rcTable(['name: text'], '@sqlite @sqlParamsOnly') });
  ok(!!db && JSON.stringify(db(A2, 'D')) === JSON.stringify({ sqlParamsOnly: true, scanForInjects: false }), 'a database with only @sqlParamsOnly: ' + JSON.stringify(db && db(A2, 'D')));
  const A3 = K.analyze({ 'a.kav': rcTable(['name: text'], '@sqlite @scanForInjects') });
  ok(!!db && JSON.stringify(db(A3, 'D')) === JSON.stringify({ sqlParamsOnly: false, scanForInjects: true }), 'a database with only @scanForInjects: ' + JSON.stringify(db && db(A3, 'D')));
  const A4 = K.analyze({ 'a.kav': rcTable(['name: text']) });
  ok(!!db && JSON.stringify(db(A4, 'D')) === JSON.stringify({ sqlParamsOnly: false, scanForInjects: false }), 'a database with neither: ' + JSON.stringify(db && db(A4, 'D')));
  ok(!!db && JSON.stringify(db(A4, 'Nothing')) === JSON.stringify({ sqlParamsOnly: false, scanForInjects: false }) && JSON.stringify(db(A4, 'T')) === JSON.stringify({ sqlParamsOnly: false, scanForInjects: false }), 'a name that is no database has neither');
}
{
  // a number column with bounds, and the order of the rules
  const A = K.analyze({ 'a.kav': rcTable(['@min(1.5) @max(9)', 'price: money', '@min(0)', 'n: number?', '@max(100)', 't: ms', '@max(60) @min(2)', 'site: url', '@regex("^[0-9-]{9,11}$") @max(11) @secCol("a phone number")', 'phone: text', 'plain: text', 'ok: bool', 'when: date?']) });
  const T = K.tableRules ? K.tableRules(A) : [];
  const cols = T[0] ? T[0].columns : [];
  const of = (n) => JSON.stringify((cols.find(c => c.name === n) || {}).rules);
  ok(T.length === 1 && T[0].unit === 'table:T' && T[0].name === 'T' && T[0].database === 'D', 'one table, with its unit, its name and its database: ' + JSON.stringify(T.map(t => [t.unit, t.name, t.database])));
  ok(cols.map(c => c.name).join() === 'price,n,t,site,phone,plain,ok,when', 'every column, in the order of the source: ' + cols.map(c => c.name).join());
  ok(of('price') === JSON.stringify([{ rule: 'min', value: 1.5, counts: 'value' }, { rule: 'max', value: 9, counts: 'value' }]), 'a money with bounds counts the value: ' + of('price'));
  ok(of('n') === JSON.stringify([{ rule: 'min', value: 0, counts: 'value' }]), 'a number that may stay empty: ' + of('n'));
  ok(of('t') === JSON.stringify([{ rule: 'max', value: 100, counts: 'value' }]), 'an ms with a bound: ' + of('t'));
  ok(of('site') === JSON.stringify([{ rule: 'url' }, { rule: 'min', value: 2, counts: 'characters' }, { rule: 'max', value: 60, counts: 'characters' }]), 'the type rule comes first, then min and max whichever way they are written: ' + of('site'));
  ok(of('phone') === JSON.stringify([{ rule: 'max', value: 11, counts: 'characters' }, { rule: 'regex', value: '^[0-9-]{9,11}$' }, { rule: 'words' }]), 'max, regex and words, in the order of section 6: ' + of('phone'));
  ok(of('plain') === '[]' && of('ok') === '[]' && of('when') === '[]', 'a column with no rule has an empty list: ' + of('plain') + of('ok') + of('when'));
  const typ = cols.map(c => c.name + ':' + c.type + ':' + c.required).join(' ');
  ok(typ === 'price:money:true n:number:false t:ms:true site:url:true phone:text:true plain:text:true ok:bool:true when:date:false', 'the type is written without the ?, and required follows the ?: ' + typ);
}
{
  // scan: a column with the decorator, or a text column of a database that has it
  const dec = K.analyze({ 'a.kav': rcTable(['@scanForInjects', 'a: text', 'b: text', '@scanForInjects', 'm: email', '@scanForInjects', 'u: url', 'n: number']) });
  const r1 = K.tableRules ? K.tableRules(dec)[0].columns.map(c => c.name + ':' + c.rules.map(x => x.rule).join('+')).join(' ') : '';
  ok(r1 === 'a:scan b: m:email+scan u:url+scan n:', 'the decorator above one column scans that column only: ' + r1);
  const all = K.analyze({ 'a.kav': rcTable(['a: text', 'm: email', 'u: url', 'n: number', 'd: date', 'i: image', 'c: color', 'b: bool'], '@sqlite @scanForInjects') });
  const r2 = K.tableRules ? K.tableRules(all)[0].columns.map(c => c.name + ':' + c.rules.map(x => x.rule).join('+')).join(' ') : '';
  ok(r2 === 'a:scan m:email+scan u:url+scan n: d: i: c: b:', 'the decorator above the database scans every text, e-mail and web address column, and no other: ' + r2);
  const prot = K.analyze({ 'a.kav': rcTable(['a: text'], '@sqlite @sqlParamsOnly') });
  ok(K.tableRules && K.tableRules(prot)[0].columns[0].rules.length === 0, '@sqlParamsOnly adds no rule to a column');
}
{
  // what is written wrongly is left out, and the order of the tables
  const A = K.analyze({ 'a.kav': rcTable(['@regex("a") @min("x") @max(2)', 'age: number', '@min(1) @secCol(5)', 'name: text']) });
  const cols = K.tableRules(A)[0].columns;
  ok(JSON.stringify(cols[0].rules) === JSON.stringify([{ rule: 'max', value: 2, counts: 'value' }]), 'a rule that does not fit its column, and a bound of the wrong kind, are left out: ' + JSON.stringify(cols[0].rules));
  ok(JSON.stringify(cols[1].rules) === JSON.stringify([{ rule: 'min', value: 1, counts: 'characters' }]), 'a rule in words that is not a description is left out: ' + JSON.stringify(cols[1].rules));
  const two = K.analyze({ 'one.kav': RC_HEAD + '@sqlite database First {\n    table B { x: text }\n    table A { @max(3) y: text }\n}\n', 'two.kav': '@sqlite database Second {\n    table C { @min(2) z: text }\n}\n' });
  const T = K.tableRules(two);
  ok(T.map(t => t.name + '/' + t.database + '/' + t.unit).join(' ') === 'B/First/table:B A/First/table:A C/Second/table:C', 'the tables come in the order of the source, files in their order: ' + T.map(t => t.name + '/' + t.database).join(' '));
  ok(K.tableRules(K.analyze({ 'a.kav': RC_HEAD })).length === 0, 'a project with no table has no list');
}
{
  // a table of a library carries the name of its library
  const A = K.analyzeFolder({ 'site.kav': 'import Lights from "lib"\n' + RC_HEAD + 'function f() {\n    Lights.Reading.add(v: "abc", n: 1)\n}\n',
    'lib/l.kav': 'library Lights "A library."\n@sqlite @scanForInjects\ndatabase Store {\n    table Reading {\n        @max(5)\n        v: text\n        n: number\n    }\n}\n' });
  const T = K.tableRules(A);
  ok(T.length === 1 && T[0].unit === 'table:Lights.Reading' && T[0].name === 'Lights.Reading' && T[0].database === 'Lights.Store', 'a table of a library carries the name of its library: ' + JSON.stringify(T.map(t => [t.unit, t.name, t.database])));
  ok(T.length === 1 && JSON.stringify(T[0].columns[0].rules) === JSON.stringify([{ rule: 'max', value: 5, counts: 'characters' }, { rule: 'scan' }]), 'and its rules are read as everywhere: ' + (T[0] ? JSON.stringify(T[0].columns[0].rules) : ''));
  ok(K.databaseProtection(A, 'Lights.Store').scanForInjects === true, 'and so is its database');
}

console.log('\n=== 37 item 8: the clauses of a table and of a database');
{
  const U = (src) => K.analyze({ 'a.kav': src });
  const clausesOf = (A, id) => { const u = A.units.find(x => x.id === id); return u ? u.clauses : []; };
  const clause = (A, id, key) => clausesOf(A, id).find(c => c.key === key);
  // every clause of the project by its place, and every unit by its id
  const clauseHashes = (A) => { const m = {}; A.units.forEach(u => u.clauses.forEach(c => { m[u.id + '/' + c.key] = c.hash; })); return m; };
  const unitField = (A, f) => { const m = {}; A.units.forEach(u => { m[u.id] = u[f]; }); return m; };
  const differ = (a, b) => Object.keys(Object.assign({}, a, b)).filter(k => a[k] !== b[k]).sort();
  const A1 = U(RC_SRC);
  const txt = (key) => { const c = clause(A1, 'table:Leads', key); return c ? c.text : undefined; };
  ok(txt('column:name') === '@min(2) @max(60) @secCol("really a normal name of a person") name: text "The visitor\'s full name."', 'the text of a decorated column starts with its decorators: ' + JSON.stringify(txt('column:name')));
  ok(txt('column:message') === '@max(2000) message: text? "What they asked for."', 'a column with one decorator: ' + JSON.stringify(txt('column:message')));
  ok(txt('column:email') === 'email: email "Where to write back."', 'a column with no decorator keeps its text, byte for byte: ' + JSON.stringify(txt('column:email')));
  ok(txt('column:received') === 'received: date "When the form arrived."', 'and so does the last one: ' + JSON.stringify(txt('column:received')));
  const lab = clause(A1, 'table:Leads', 'column:name');
  ok(!!lab && lab.label === 'Column' && lab.hash && lab.s === RC_SRC.indexOf('@min(2)'), 'the clause is still a Column, and it starts where the first decorator starts');
  // @note and @effort say nothing about what is built: a column that has only a note keeps its text
  const noted = U(rcTable(['@note("seen by the team")', 'name: text "Doc."']));
  ok((clause(noted, 'table:T', 'column:name') || {}).text === 'name: text "Doc."', 'a note above a column is not part of its clause: ' + JSON.stringify((clause(noted, 'table:T', 'column:name') || {}).text));
  const plain = U(rcTable(['name: text "Doc."']));
  ok(clause(noted, 'table:T', 'column:name').hash === clause(plain, 'table:T', 'column:name').hash, 'and its hash is the hash of the column with nothing above it');
  // the pattern is written in the clause
  const rx = U(rcTable(['@regex("^[0-9-]{9,11}$") @max(11)', 'phone: text']));
  ok((clause(rx, 'table:T', 'column:phone') || {}).text === '@regex("^[0-9-]{9,11}$") @max(11) phone: text', 'a pattern is part of the clause: ' + JSON.stringify((clause(rx, 'table:T', 'column:phone') || {}).text));

  // a changed @max changes that column and no other clause of the project
  const base = rcTable(['@max(60)', 'name: text', '@min(1)', 'age: number', 'note: text']);
  const B1 = U(base), B2 = U(base.replace('@max(60)', '@max(61)'));
  ok(differ(clauseHashes(B1), clauseHashes(B2)).join() === 'table:T/column:name', 'a changed @max changes the clause of its column and no other clause of the project: ' + differ(clauseHashes(B1), clauseHashes(B2)).join());
  ok(differ(unitField(B1, 'hash'), unitField(B2, 'hash')).join() === 'table:T' && differ(unitField(B1, 'sourceHash'), unitField(B2, 'sourceHash')).join() === 'table:T', 'the table is the one unit that changes: ' + differ(unitField(B1, 'hash'), unitField(B2, 'hash')).join());
  ok(differ(unitField(B1, 'contract'), unitField(B2, 'contract')).length === 0, 'no contract changes: ' + differ(unitField(B1, 'contract'), unitField(B2, 'contract')).join());
  const tc = (A) => A.units.find(u => u.id === 'table:T').contractText;
  ok(tc(B1) === 'name:text;age:number;note:text' && tc(B2) === tc(B1), 'the contract of the table is still its columns and their types: ' + tc(B1));
  // the same for the other rules
  const change = (title, from, to) => { const X = U(base.replace(from, to)); const d = differ(clauseHashes(B1), clauseHashes(X)); ok(d.length === 1 && /^table:T\/column:/.test(d[0]), title + ': ' + d.join()); };
  change('a changed @min', '@min(1)', '@min(2)');
  change('a rule taken away', '@min(1)\n', '');
  change('a rule added', 'note: text', '@regex("^a$")\n        note: text');
  change('a changed type is still a change of its own column', 'age: number', 'age: money');
  const sc = rcTable(['@secCol("a normal name")', 'name: text']);
  ok(differ(clauseHashes(U(sc)), clauseHashes(U(sc.replace('a normal name', 'a normal first name')))).join() === 'table:T/column:name', 'a changed rule in words changes its column only');
  // decision 38: the scan is a description with a clause of its own, so another rule in the place of a rule in words changes its column and gives the clause of the scan
  ok(differ(clauseHashes(U(sc)), clauseHashes(U(sc.replace('@secCol("a normal name")', '@scanForInjects')))).join() === 'table:T/column:name,table:T/scan:name', 'another rule in its place changes its column, and the scan is a clause of its own: ' + differ(clauseHashes(U(sc)), clauseHashes(U(sc.replace('@secCol("a normal name")', '@scanForInjects')))).join());
  // a column of another table, the website and the other units do not move
  const two = rcTable(['@max(60)', 'name: text']).replace('    table T {', '    table Other {\n        x: text\n    }\n    table T {');
  const T1 = U(two), T2 = U(two.replace('@max(60)', '@max(70)'));
  ok(differ(clauseHashes(T1), clauseHashes(T2)).join() === 'table:T/column:name', 'a table next to it does not change: ' + differ(clauseHashes(T1), clauseHashes(T2)).join());

  // the database
  const keys = (A, id) => clausesOf(A, id).map(c => c.key).join();
  const dbOf = (dec) => rcTable(['@max(60)', 'name: text', 'mail: email'], dec);
  const N = U(dbOf('@sqlite'));
  ok(keys(N, 'database:D') === 'engine,tables', 'a database with neither protection has no clause for it: ' + keys(N, 'database:D'));
  const P1 = U(dbOf('@sqlite @sqlParamsOnly')), P2 = U(dbOf('@sqlite @scanForInjects')), P3 = U(dbOf('@sqlite @sqlParamsOnly @scanForInjects')), P4 = U(dbOf('@sqlParamsOnly @sqlite @scanForInjects'));
  ok(keys(P1, 'database:D') === 'engine,tables,protection' && keys(P2, 'database:D') === 'engine,tables,protection' && keys(P3, 'database:D') === 'engine,tables,protection', 'a database that has one of them has one more clause: ' + keys(P1, 'database:D') + ' | ' + keys(P2, 'database:D') + ' | ' + keys(P3, 'database:D'));
  const pt = (A) => (clause(A, 'database:D', 'protection') || {}).text;
  ok(pt(P1) === '@sqlParamsOnly' && pt(P2) === '@scanForInjects' && pt(P3) === '@sqlParamsOnly @scanForInjects', 'the text of the clause is those decorators: ' + [pt(P1), pt(P2), pt(P3)].join(' | '));
  ok(pt(P4) === '@sqlParamsOnly @scanForInjects', 'and not the engine, which has its own clause: ' + pt(P4));
  const pc = clause(P3, 'database:D', 'protection');
  ok(!!pc && pc.label === 'Protection' && pc.hash && !pc.derived, 'the clause is called Protection, and the source says it');
  const src3 = dbOf('@sqlite @sqlParamsOnly @scanForInjects');
  ok(!!pc && pc.s === src3.indexOf('@sqlParamsOnly') && pc.e === src3.indexOf('@scanForInjects') + '@scanForInjects'.length, 'its place in the source is the place of those decorators: ' + (pc ? JSON.stringify(src3.slice(pc.s, pc.e)) : 'no clause'));
  // adding a protection changes the database and nothing else
  // decision 38: a scan above the database gives every text column of its tables a scan of its own: those clauses are new, and so is its table's hash
  for (const [title, X, scans] of [['@sqlParamsOnly', P1, false], ['@scanForInjects', P2, true], ['both', P3, true]]) {
    const d = differ(clauseHashes(N), clauseHashes(X));
    ok(d.join() === (scans ? 'database:D/protection,table:T/scan:mail,table:T/scan:name' : 'database:D/protection') && d.every(k => !(k in clauseHashes(N))), 'adding ' + title + ' above the database changes no clause that was there: ' + d.join());
    ok(differ(unitField(N, 'hash'), unitField(X, 'hash')).join() === (scans ? 'database:D,table:T' : 'database:D'), 'adding ' + title + ' changes the database' + (scans ? ' and its table, which has new clauses' : ', and no other unit') + ': ' + differ(unitField(N, 'hash'), unitField(X, 'hash')).join());
    ok(differ(unitField(N, 'contract'), unitField(X, 'contract')).length === 0, 'adding ' + title + ' changes no contract');
  }
  ok(clause(P1, 'database:D', 'protection').hash !== clause(P2, 'database:D', 'protection').hash, 'the two protections are not the same clause');
  // the contract of a database is its engine, as before
  ok(P3.units.find(u => u.id === 'database:D').contractText === 'sqlite', 'the contract of the database is its engine: ' + P3.units.find(u => u.id === 'database:D').contractText);
  // a note or an effort above the database is not a protection
  const nn = U(dbOf('@sqlite @note("x")'));
  ok(keys(nn, 'database:D') === 'engine,tables', 'a note above a database is no protection: ' + keys(nn, 'database:D'));
  // the place of a decorator in the source belongs to the clause it is part of
  const at = (A, src, what) => { const ad = K.addressAt(A, 'a.kav', src.indexOf(what) + 1); return ad ? ad.address : null; };
  const srcA = rcTable(['@max(60)', 'name: text', 'plain: text']);
  ok(at(U(srcA), srcA, '@max(60)') === 'table:T/column:name', 'the address of a decorator above a column is the clause of that column: ' + at(U(srcA), srcA, '@max(60)'));
  ok(at(P3, src3, '@scanForInjects') === 'database:D/protection', 'the address of a protection is its clause: ' + at(P3, src3, '@scanForInjects'));
  // the same table of a library carries the name of its library
  const lib = K.analyzeFolder({ 'site.kav': 'import Lights from "lib"\n' + RC_HEAD + 'function f() {\n    Lights.Reading.add(v: "abc", n: 1)\n}\n',
    'lib/l.kav': 'library Lights "A library."\n@sqlite @scanForInjects\ndatabase Store {\n    table Reading {\n        @max(5)\n        v: text\n        n: number\n    }\n}\n' });
  ok((clause(lib, 'table:Lights.Reading', 'column:v') || {}).text === '@max(5) v: text' && keys(lib, 'database:Lights.Store') === 'engine,tables,protection', 'a table and a database of a library have the same clauses: ' + (clause(lib, 'table:Lights.Reading', 'column:v') || {}).text + ' | ' + keys(lib, 'database:Lights.Store'));
}

console.log('\n=== 37 item 9: @secCol is a description');
{
  const WHAT = 'the rule in words of the column T.name';
  const SC = (arg) => rcTable(['@secCol(' + arg + ')', 'name: text "The name."', 'age: number']);
  const U = (src) => K.analyze({ 'a.kav': src });
  const errors = (A) => A.files['a.kav'].diags.filter(d => d.sev === 'error');
  const diag = (A, code) => A.files['a.kav'].diags.filter(d => d.code === code);
  // a short rule in words waits for the review
  const A1 = U(SC('"a normal name of a person"'));
  ok(errors(A1).length === 0, 'a rule in words in the short form is no error: ' + errors(A1).map(d => d.code + ' ' + d.msg).join(' | '));
  ok(A1.words.length === 1 && A1.words[0].state === 'pending' && A1.words[0].unit === 'table:T' && A1.words[0].what === WHAT, 'it is a description that waits, in the unit of its table, under its name: ' + JSON.stringify(A1.words.map(w => [w.state, w.unit, w.what])));
  const k311 = diag(A1, 'K311');
  ok(k311.length === 1 && k311[0].sev === 'info' && k311[0].msg === 'Waiting for review: the rule in words of the column T.name has no intent yet. The agent writes it in stage 2. You can also write it yourself.', 'it says it waits, with the info line of every description: ' + k311.map(d => d.sev + ' ' + d.msg).join(' | '));
  ok(k311.length === 1 && k311[0].fix && k311[0].fix.type === 'words' && k311[0].fix.human === 'a normal name of a person', 'and offers what it offers for every description: ' + (k311[0] && k311[0].fix ? k311[0].fix.type : 'no fix'));
  const P1 = K.pendingDescriptions(A1);
  ok(P1.length === 1 && P1[0].id === 'd1' && P1[0].address === 'table:T/column:name' && P1[0].what === WHAT && P1[0].human === 'a normal name of a person', 'the list of what waits names it: ' + JSON.stringify(P1.map(d => [d.id, d.address, d.what, d.human])));
  const src1 = SC('"a normal name of a person"');
  ok(P1.length === 1 && P1[0].line === src1.slice(0, src1.indexOf('@secCol')).split('\n').length, 'with the line of the source: ' + (P1[0] ? P1[0].line : ''));
  const req1 = K.reviewRequest(A1, null, {});
  ok(/WAITING \(1\)/.test(req1) && req1.includes('d1    a.kav, line ' + P1[0].line + '    table:T/column:name    (the rule in words of the column T.name)\n        human: "a normal name of a person"'), 'the review request names it, with its human line');
  const ad = K.addressAt(A1, 'a.kav', src1.indexOf('a normal name'));
  ok(!!ad && ad.address === 'table:T/column:name' && ad.unit.id === 'table:T', 'its address is the table, the column: ' + (ad ? ad.address : 'none'));
  const cl = A1.units.find(u => u.id === 'table:T').clauses.find(c => c.key === 'column:name');
  ok(!!cl && !!cl.words && cl.words.human && cl.words.human.value === 'a normal name of a person', 'the clause of the column holds the description');
  ok(A1.units.find(u => u.id === 'table:T').clauses.filter(c => c.words).length === 1, 'and no other clause does');
  // a rule in words that has its intent is reviewed
  const FULL = SC('{ human: "a normal name of a person", intent: "The name is the real name of one person, not a company and not a joke.", agent: "" }');
  const A2 = U(FULL);
  ok(errors(A2).length === 0 && diag(A2, 'K311').length === 0, 'a rule in words with its intent line is no error and does not wait: ' + A2.files['a.kav'].diags.map(d => d.code).join());
  ok(A2.words.length === 1 && A2.words[0].state === 'ok' && K.pendingDescriptions(A2).length === 0, 'its state is ok');
  const R2 = K.reviewedDescriptions(A2, null, true);
  ok(R2.length === 1 && R2[0].address === 'table:T/column:name' && R2[0].what === WHAT && R2[0].intent.startsWith('The name is the real name'), 'a review of the whole project lists it as reviewed: ' + JSON.stringify(R2.map(d => [d.id, d.address])));
  ok(/\nREVIEWED \(1\)[^\n]*\n {2}e1 {4}a\.kav, line \d+ {4}table:T\/column:name {4}\(the rule in words of the column T\.name\)\n/.test(K.reviewRequest(A2, null, {})), 'and the request shows it with its three lines');
  const st = K.stampReview(A2, { verdict: 'ready', summary: 'x', findings: [], units: {} });
  const mk = st.seen['table:T'].words['column:name'];
  ok(!!mk && /^[0-9a-f]{8}$/.test(mk.human) && /^[0-9a-f]{8}$/.test(mk.intent) && /^[0-9a-f]{8}$/.test(mk.agent), 'a review remembers each of its three lines: ' + JSON.stringify(mk));
  // an unclear line stops it, as everywhere
  const A3 = U(SC('{ human: "a normal name", unclear: "What is a normal name?" }'));
  const k310 = diag(A3, 'K310');
  ok(k310.length === 1 && k310[0].sev === 'error' && k310[0].msg === 'The agent could not find an intent here: What is a normal name? Rewrite the human line, then remove this line.' && A3.words.length === 1 && A3.words[0].state === 'unclear', 'unclear: in it is unclear, and stops: ' + A3.files['a.kav'].diags.map(d => d.code).join());
  const A3b = U(SC('{ human: "a normal name", intent: "A name.", unclear: "What?" }'));
  ok(diag(A3b, 'K321').length === 1, 'an intent and an unclear line together are the error of every description (K321)');
  // the human line is the first thing
  const A4 = U(SC('{ intent: "A name.", agent: "" }'));
  ok(diag(A4, 'K320').length === 1, 'a rule in words with no human line is the error of every description (K320)');
  const A5 = U(SC('""'));
  const k301 = diag(A5, 'K301').filter(d => d.sev === 'warning');
  ok(k301.length === 1 && k301[0].msg === 'Empty rule in words of the column T.name. Say what you want in your own words.', 'an empty one is the warning of every description: ' + k301.map(d => d.msg).join(' | '));
  ok(A5.words.length === 1 && K.pendingDescriptions(A5).length === 0, 'and it does not wait for a review that has nothing to read');
  // what is not a description is not one
  for (const [title, arg] of [['a number', '5'], ['a name', 'abc'], ['a list', '["a"]'], ['no value', '']]) {
    const A = U(arg === '' ? rcTable(['@secCol', 'name: text']) : SC(arg));
    ok(A.words.length === 0 && diag(A, 'K103').some(d => d.msg === '@secCol takes a rule in words, for example @secCol("...").'), title + ' is no rule in words: K103, and nothing waits: ' + A.files['a.kav'].diags.map(d => d.code).join());
  }
  // twice: the second is the mistake, and only the first is a description
  const A6 = U(rcTable(['@secCol("one")', '@secCol("two")', 'name: text']));
  ok(A6.words.length === 1 && A6.words[0].node.human.value === 'one' && diag(A6, 'K132').length === 1, 'written twice, only the first is a description: ' + A6.words.map(w => w.node.human.value).join());
  // two columns: in the order of the source, each at its own address
  const A7 = U(rcTable(['@secCol("a normal name")', 'name: text', '@secCol("a number that makes sense")', 'age: number']));
  const P7 = K.pendingDescriptions(A7);
  ok(P7.map(d => d.id + ' ' + d.address + ' ' + d.what).join(' | ') === 'd1 table:T/column:name ' + WHAT + ' | d2 table:T/column:age the rule in words of the column T.age', 'two columns wait in the order of the source: ' + P7.map(d => d.id + ' ' + d.address).join(' | '));
  // a rule in words above a column of any type
  for (const t of ['number', 'bool', 'date', 'email', 'text?', 'money']) { const A = U(rcTable(['@secCol("a rule")', 'x: ' + t])); ok(errors(A).length === 0 && A.words.length === 1, 'a rule in words fits a column of type ' + t + ': ' + errors(A).map(d => d.code + ' ' + d.msg).join(' | ')); }
  // a table of a library carries the name of its library
  const lib = K.analyzeFolder({ 'site.kav': 'import Lights from "lib"\n' + RC_HEAD + 'function f() {\n    Lights.Reading.add(v: "abc")\n}\n',
    'lib/l.kav': 'library Lights "A library."\n@sqlite\ndatabase Store {\n    table Reading {\n        @secCol("a short word")\n        v: text\n    }\n}\n' });
  const lw = lib.words.filter(w => /Reading/.test(w.what));
  ok(lw.length === 1 && lw[0].what === 'the rule in words of the column Lights.Reading.v' && lw[0].unit === 'table:Lights.Reading', 'a table of a library carries its library: ' + lw.map(w => w.what + ' ' + w.unit).join());

  // the answer of the review is written back into the source, inside the parentheses of the decorator
  const put = (files, edits) => { const f = Object.assign({}, files); edits.slice().sort((a, b) => b.s - a.s).forEach(e => { f[e.file] = f[e.file].slice(0, e.s) + e.text + f[e.file].slice(e.e); }); return f; };
  const answer = (A, more) => Object.assign({ source: K.projectFingerprint(A), verdict: 'ready', summary: 'x', descriptions: [], findings: [], units: {} }, more);
  const intent = 'A real name of one person: two to sixty letters, no company and no joke.';
  const res = K.applyReviewAnswer(A1, answer(A1, { descriptions: [{ id: 'd1', intent: intent, agent: '' }] }), '2026-12-14');
  ok(res.edits && res.edits.length === 1 && res.edits[0].file === 'a.kav', 'one edit is made: ' + (res.edits ? res.edits.length : res.error));
  const w1 = put({ 'a.kav': src1 }, res.edits || [])['a.kav'];
  console.log(w1.split('\n').slice(RC_HEAD.split('\n').length - 1, RC_HEAD.split('\n').length + 12).map(l => '    | ' + l).join('\n'));
  const B1 = U(w1);
  ok(errors(B1).length === 0, 'the source reads back with no error: ' + errors(B1).map(d => d.code + ' ' + d.msg).join(' | '));
  ok(w1.includes('@secCol({\n') && /\n {12}human: {2}"a normal name of a person",\n {12}intent: "A real name of one person: two to sixty letters, no company and no joke\.",\n {12}agent: {2}""\n {8}\}\)\n/.test(w1), 'the three lines stand inside the parentheses of the decorator: ' + JSON.stringify(w1.slice(w1.indexOf('@secCol'), w1.indexOf('@secCol') + 220)));
  ok(B1.words.length === 1 && B1.words[0].state === 'ok' && B1.words[0].node.intent.value === intent && K.pendingDescriptions(B1).length === 0, 'it holds the intent line, and nothing waits any more');
  ok(K.reviewedDescriptions(B1, null, true).length === 1 && K.reviewedDescriptions(B1, null, true)[0].address === 'table:T/column:name', 'and the next review of the whole project lists it');
  ok(w1.split('\n').filter(l => /^\s*name: text/.test(l)).length === 1 && w1.includes('        name: text "The name."\n'), 'the column itself is left as it was');
  // an agent line is written too
  const res2 = K.applyReviewAnswer(A1, answer(A1, { descriptions: [{ id: 'd1', intent: intent, agent: ['Check it on the server, and show the answer next to the field.'] }] }), '2026-12-14');
  const w2 = put({ 'a.kav': src1 }, res2.edits || [])['a.kav'];
  const B2 = U(w2);
  ok(errors(B2).length === 0 && B2.words.length === 1 && B2.words[0].state === 'ok' && B2.words[0].node.agents.map(a => a.value).join() === 'Check it on the server, and show the answer next to the field.', 'an agent line is written as well: ' + errors(B2).map(d => d.code + ' ' + d.msg).join(' | '));
  // an unclear answer is written back too, and stops
  const res3 = K.applyReviewAnswer(A1, answer(A1, { descriptions: [{ id: 'd1', unclear: 'What is a normal name?' }] }), '2026-12-14');
  const w3 = put({ 'a.kav': src1 }, res3.edits || [])['a.kav'];
  const B3 = U(w3);
  ok(B3.words.length === 1 && B3.words[0].state === 'unclear' && errors(B3).map(d => d.code).join() === 'K310', 'an unclear answer is written back, and only K310 is said: ' + errors(B3).map(d => d.code + ' ' + d.msg).join(' | '));
  // a rule in words that sits on the same line as the column
  const one = rcTable(['@secCol("a normal name") name: text', 'age: number']);
  const A8 = U(one);
  const res4 = K.applyReviewAnswer(A8, answer(A8, { descriptions: [{ id: 'd1', intent: intent, agent: '' }] }), '2026-12-14');
  const B4 = U(put({ 'a.kav': one }, res4.edits || [])['a.kav']);
  ok(errors(B4).length === 0 && B4.words.length === 1 && B4.words[0].state === 'ok', 'the same on the line of the column: ' + errors(B4).map(d => d.code + ' ' + d.msg).join(' | '));
  // after the review the clause is another one, and the table is rebuilt: the intent is part of what is built
  const h1 = A1.units.find(u => u.id === 'table:T').clauses.find(c => c.key === 'column:name').hash;
  const h2 = B1.units.find(u => u.id === 'table:T').clauses.find(c => c.key === 'column:name').hash;
  ok(h1 !== h2, 'a rule in words that has its intent is a changed clause, as every description is');
  // the rule in words stays a rule: the file of rules holds it
  ok(JSON.stringify(K.tableRules(B1)[0].columns[0].rules) === JSON.stringify([{ rule: 'words' }]), 'the rule list of the column ends with the rule in words');
}

console.log('\n=== 37 item 10: the first guess of effort for a table');
{
  const U = (src) => K.analyze({ 'a.kav': src });
  const unit = (A, id) => A.units.find(u => u.id === id);
  const guess = (A, id) => { const u = unit(A, id); return u ? JSON.stringify(K.effortOf(u, null)) + ' / ' + u.effortGuess : 'no unit'; };
  const G3 = JSON.stringify({ level: 3, by: 'guess' }) + ' / 3', G1 = JSON.stringify({ level: 1, by: 'guess' }) + ' / 1';
  ok(guess(U(rcTable(['@secCol("a normal name")', 'name: text'])), 'table:T') === G3, 'a table with a rule in words in the short form: ' + guess(U(rcTable(['@secCol("a normal name")', 'name: text'])), 'table:T'));
  ok(guess(U(rcTable(['@secCol({ human: "a normal name", intent: "A name of a person." })', 'name: text'])), 'table:T') === G3, 'a table with a rule in words that has its intent');
  ok(guess(U(rcTable(['name: text', '@secCol("one")', 'a: text', '@secCol("two")', 'b: text'])), 'table:T') === G3, 'two rules in words are still 3');
  // decision 38: the scan is a rule in words now, and is no more one of the exact rules
  ok(guess(U(rcTable(['@min(2) @max(60) @regex("^[a-z]+$")', 'name: text', 'mail: email'])), 'table:T') === G1, 'a table with only exact rules keeps 1: ' + guess(U(rcTable(['@min(2) @max(60) @regex("^[a-z]+$")', 'name: text'])), 'table:T'));
  ok(guess(U(rcTable(['name: text "Doc."'])), 'table:T') === G1, 'a table with no rule keeps 1');
  ok(guess(U(rcTable(['@secCol("a normal name")', 'name: text'])), 'database:D') === G1, 'the database of such a table keeps 1: ' + guess(U(rcTable(['@secCol("a normal name")', 'name: text'])), 'database:D'));
  ok(guess(U(rcTable(['name: text'], '@sqlite @sqlParamsOnly @scanForInjects')), 'database:D') === G1, 'a database with protections keeps 1');
  const set = U(rcTable(['@secCol("a normal name")', 'name: text']).replace('    table T {', '    @effort(2)\n    table T {'));
  ok(JSON.stringify(K.effortOf(unit(set, 'table:T'), null)) === JSON.stringify({ level: 2, by: 'you' }), 'an @effort above the table still decides: ' + JSON.stringify(K.effortOf(unit(set, 'table:T'), null)));
  ok(JSON.stringify(K.effortOf(unit(U(rcTable(['@secCol("a normal name")', 'name: text'])), 'table:T'), { units: { 'table:T': { effort: 4 } } })) === JSON.stringify({ level: 4, by: 'agent' }), 'the agent of the review decides after that');
  const lib = K.analyzeFolder({ 'site.kav': 'import Lights from "lib"\n' + RC_HEAD + 'function f() {\n    Lights.Reading.add(v: "abc")\n}\n',
    'lib/l.kav': 'library Lights "A library."\n@sqlite\ndatabase Store {\n    table Reading {\n        @secCol("a short word")\n        v: text\n    }\n}\n' });
  ok(guess(lib, 'table:Lights.Reading') === G3, 'a table of a library too: ' + guess(lib, 'table:Lights.Reading'));
  // the other units keep their guesses
  const all = U(RC_SRC);
  ok(all.units.map(u => u.id + '=' + u.effortGuess).join(' ') === all.units.map(u => u.id + '=' + (u.id === 'table:Leads' ? 3 : u.effortGuess)).join(' ') && unit(all, 'table:Leads').effortGuess === 3, 'in the example of the design only the table is 3: ' + all.units.map(u => u.id + '=' + u.effortGuess).join(' '));
}

console.log('\n=== 37 item 11: the catalog');
{
  const M = K.MESSAGES;
  const want = {
    K130: ['error', 'A rule above a column does not fit the type of the column.'],
    K131: ['error', 'A rule has a value that cannot be used: a pattern that is not a pattern, that browser and server read differently, or is too long, too deep or can be slow; a count that is not a whole number; a minimum above the maximum; a value @scanForInjects does not take.'],
    K132: ['error', 'The same rule is written twice above one column or one database.'],
    K133: ['error', 'A rule of a column, or a protection of a database, is written above something else.'],
    K134: ['error', 'A value that the source writes in an add line does not meet a rule of its column.'],
    K135: ['warning', 'A column has a pattern that can repeat without a limit, and no largest length.'],
    K136: ['error', 'A field of a form is written to two columns whose rules no value can meet together.'],
    K137: ['error', 'A value of a form is written to a column with rules by a road on which the form cannot hold them.']
  };
  for (const code of Object.keys(want)) {
    const e = M[code];
    ok(!!e && e.kinds === want[code][0] && e.about === want[code][1], code + ' is in the catalog as ' + want[code][0] + ' with the sentence of the design' + (e ? (e.kinds === want[code][0] && e.about === want[code][1] ? '' : '   GOT ' + e.kinds + ': ' + e.about) : '   (missing)'));
    // 260 characters is the most that a catalog sentence may have
    ok(!!e && /^[A-Z`"']/.test(e.about) && /[.)]$/.test(e.about) && e.about.length <= 260, code + ' keeps the shape that the catalog test asks for');
  }
  const between = Object.keys(M).filter(c => c > 'K123' && c < 'K200');
  ok(between.join() === 'K130,K131,K132,K133,K134,K135,K136,K137', 'between K123 and K200 the catalog holds these eight and nothing else: ' + between.join());
  ok(M.K103.kinds === 'error' && M.K103.about === 'A value is of another type than the place takes.', 'K103 stays as it was');
  // every message that the six kinds of mistake give has its code in the catalog
  const bad = rcTable(['@regex("a(") @min(5) @max(2) @min(1)', 'a: number', '@regex("^a+$")', 'b: text', '@regex("\\\\d") @max(5)', 'c: text', 'd: text'], '@sqlite @sqlParamsOnly @sqlParamsOnly')
    .replace('function', 'function') + '@min(1) data Z {\n    @max(1)\n    x: text\n}\nfunction g() {\n    T.add(a: 1, b: "x", c: "y", d: "z")\n}\n';
  const codes = new Set(rcDiags(bad).map(d => d.code));
  ok(['K130', 'K131', 'K132', 'K133', 'K134', 'K135'].every(c => codes.has(c)), 'one source says all six: ' + [...codes].sort().join());
  ok([...codes].every(c => c in M), 'and every code that it says is in the catalog: ' + [...codes].filter(c => !(c in M)).join());
}
// ---------------------------------------------------------------- decision 37, brief 37-2
// Which field of which form reaches which column, the file of rules, the constraints of the engine, and what the briefs
// and the list of entry points say of them. Then the six small items that the checks of the work before found (A8, A9).
const SR_NORM = (s) => s.replace(/\r\n/g, '\n');
const SR_PAGE = (forms) => '@vue @python @tailwind\nwebsite S {\n    page Home at "/" {\n' + forms.map(f => '        ' + f + '\n').join('') + '    }\n}\n';
const SR_FORM = (cbs, shape) => 'WebpartsCommon.Form(collects: ' + (shape || 'Lead') + ', callbacks: [' + cbs + '])';
const SR_LEAD = 'data Lead {\n    name: text\n}\n';
// one table People, with one rule on its column name
const SR_PEOPLE = '@sqlite\ndatabase D {\n    table People {\n        @min(3)\n        name: text\n    }\n}\n';
const SR_EMAIL = '@provider("Resend")\nservice Email "Sends e-mail." {\n    setting apiKey: secret\n    function send(to: email, subject: text, body: text) {\n        human: "send one email",\n        intent: "Send one e-mail.",\n        agent: "One request to the provider."\n    }\n}\n';
// The studio as the example was before it carried rules of its own: the one text of its backend that the checks of this section start from.
// It stands here, and no check cuts the example of today with a regular expression, so that a change of the example cannot move a check that needs a
// table with no rule of its own, or the rules of the design. The other files of the studio are those of the sample.
const OLD_STUDIO_BACKEND = `// What the contact form collects.
data Lead {
    name:    text
    email:   email
    message: text?
}

// Where the leads are kept. Each column says what it is for.
@sqlite
database StudioData {
    table Leads "Everyone who filled in the contact form." {
        name:     text   "The visitor's full name."
        email:    email  "Where to write back."
        message:  text?  "What they asked for."
        received: date   "When the form arrived."
    }
}

// One shared connection to the e-mail provider. Use it with a dot: Email.send(...)
@provider("Resend")
service Email "Sends e-mail on behalf of the studio." {
    setting apiKey: secret
    setting sender: email = "hello@studionoa.example"

    function send(to: email, subject: text, body: text) {
        human:  "send one email",
        intent: "Send one e-mail to {to} with this subject and body, from {sender}.",
        agent:  "One request to the provider. If the provider refuses, the caller gets a clear error."
    }
}

// The two callbacks of the contact form. Inside a function, lines run in order.
function emailTheOwner(lead: Lead) {
    Email.send(
        to: "noa@studionoa.example",
        subject: "New lead from the site",
        body: {
            human:  "short summary of the lead",
            intent: "A short summary of the lead: name, e-mail and the message.",
            agent:  "Plain text, three lines."
        }
    )
}

function saveTheLead(lead: Lead) {
    Leads.add(lead, received: now)
}
`;
// the studio of the examples, with the rules of section 1 of the design above its table: the old text of its backend with its database replaced by RC_DB.
// It reads no rule from the example of today, so that a change of a rule in the example cannot move a check that uses it.
const SR_STUDIO = () => {
  const f = Object.assign({}, K.SAMPLES.studio.files); Object.keys(f).forEach(k => { f[k] = SR_NORM(f[k]); });
  f['backend.kav'] = OLD_STUDIO_BACKEND.replace(/@sqlite\ndatabase StudioData \{[\s\S]*?\n\}\n/, () => RC_DB);
  // the database of the design has to stand in the text: a helper that puts in nothing would run every check that uses it on another studio
  if (!f['backend.kav'].includes(RC_DB)) throw new Error('SR_STUDIO: the database of the design is not in the text that it builds');
  return f;
};
// what shapeRules says, in one line for each shape: Shape: field <- Table.column rule value, ... | field <- nothing
const srLine = (s) => s.name + ': ' + s.fields.map(f => f.name + ' <- ' + (f.rules.map(r => r.column + ' ' + r.rule + (r.value !== undefined ? ' ' + r.value : '')).join(', ') || 'nothing')).join(' | ');
const srText = (A) => typeof K.shapeRules !== 'function' ? 'no function shapeRules' : K.shapeRules(A).map(srLine).join('\n');
const srIs = (title, A, want) => { const got = srText(A); ok(got === want, title + (got === want ? '' : '\n    GOT  ' + got.split('\n').join('\n         ') + '\n    WANT ' + want.split('\n').join('\n         '))); };
const srAt = (rules, col) => rules.map(r => Object.assign({}, r, { column: col }));
const SR_RULES = {
  name: [{ rule: 'min', value: 2, counts: 'characters' }, { rule: 'max', value: 60, counts: 'characters' }, { rule: 'scan' }, { rule: 'words' }],
  email: [{ rule: 'email' }, { rule: 'scan' }],
  message: [{ rule: 'max', value: 2000, counts: 'characters' }, { rule: 'scan' }]
};

console.log('\n=== 37-2 item 1: shapeRules(A), which field of which form reaches which column');
{
  const U = (src) => K.analyze({ 'a.kav': src });
  ok(typeof K.shapeRules === 'function', 'there is a function shapeRules');
  // the form of the example: one shape handed to two callbacks, and one of them adds it to the table
  const SA = K.analyze(SR_STUDIO());
  const want = [{ unit: 'data:Lead', name: 'Lead', fields: [
    { name: 'name', type: 'text', required: true, rules: srAt(SR_RULES.name, 'Leads.name') },
    { name: 'email', type: 'email', required: true, rules: srAt(SR_RULES.email, 'Leads.email') },
    { name: 'message', type: 'text', required: false, rules: srAt(SR_RULES.message, 'Leads.message') }] }];
  const got = typeof K.shapeRules === 'function' ? K.shapeRules(SA) : null;
  ok(JSON.stringify(got) === JSON.stringify(want), 'the form of the example: the shape Lead, its three fields in order, each with the rules of the column it is written to, and the column on every rule' + (JSON.stringify(got) === JSON.stringify(want) ? '' : '\n    GOT  ' + JSON.stringify(got) + '\n    WANT ' + JSON.stringify(want)));
  // a field that is optional in the shape is not required, whatever its column says; the rules of the received column are not there (it is no field)
  ok(!!got && got[0].fields.length === 3 && got[0].fields.every(f => f.rules.every(r => !/received/.test(r.column))), 'the column received is written with now, so no field reaches it');

  // a named value that is a field of the shape
  const NAMED = SR_PAGE([SR_FORM('save')]) + SR_LEAD + '@sqlite\ndatabase D {\n    table People {\n        @min(3)\n        owner: text\n    }\n}\nfunction save(lead: Lead) {\n    People.add(owner: lead.name)\n}\n';
  srIs('a named value that is a field: People.add(owner: lead.name) reaches People.owner', U(NAMED), 'Lead: name <- People.owner min 3');
  // a function hands the shape on to another function, which adds it
  const HAND = SR_PAGE([SR_FORM('save')]) + SR_LEAD + SR_PEOPLE + 'function save(lead: Lead) {\n    keep(lead)\n}\nfunction keep(l: Lead) {\n    People.add(l)\n}\n';
  srIs('a function that hands the shape on to another that adds it', U(HAND), 'Lead: name <- People.name min 3');
  // a function hands one field on as a named value of another function, which adds that value
  const FIELD = SR_PAGE([SR_FORM('save')]) + SR_LEAD + SR_PEOPLE + 'function save(lead: Lead) {\n    keep(who: lead.name)\n}\nfunction keep(who: text) {\n    People.add(name: who)\n}\n';
  srIs('a function that hands one field on as a named value of another function, which adds that value', U(FIELD), 'Lead: name <- People.name min 3');
  srIs('the same with the value given by its place and not by its name', U(FIELD.replace('keep(who: lead.name)', 'keep(lead.name)')), 'Lead: name <- People.name min 3');
  // the field goes on through two functions
  const CHAIN = SR_PAGE([SR_FORM('save')]) + SR_LEAD + SR_PEOPLE + 'function save(lead: Lead) {\n    pass(who: lead.name)\n}\nfunction pass(who: text) {\n    keep(w: who)\n}\nfunction keep(w: text) {\n    People.add(name: w)\n}\n';
  srIs('a field handed on by a function that got it as a value', U(CHAIN), 'Lead: name <- People.name min 3');
  // two functions that call each other: it ends, and the columns are found once
  const CIRCLE = SR_PAGE([SR_FORM('a')]) + SR_LEAD + SR_PEOPLE + 'function a(lead: Lead) {\n    People.add(lead)\n    b(lead)\n}\nfunction b(lead: Lead) {\n    People.add(lead)\n    a(lead)\n}\n';
  srIs('two functions that call each other: it ends, and the column is found once', U(CIRCLE), 'Lead: name <- People.name min 3');
  const CIRCLE2 = SR_PAGE([SR_FORM('a')]) + SR_LEAD + SR_PEOPLE + 'function a(lead: Lead) {\n    c(x: lead.name)\n}\nfunction c(x: text) {\n    People.add(name: x)\n    d(x: x)\n}\nfunction d(x: text) {\n    c(x: x)\n}\n';
  srIs('two functions that hand a field to each other: it ends, and the column is found once', U(CIRCLE2), 'Lead: name <- People.name min 3');
  // a function that calls itself
  srIs('a function that calls itself', U(SR_PAGE([SR_FORM('a')]) + SR_LEAD + SR_PEOPLE + 'function a(lead: Lead) {\n    People.add(lead)\n    a(lead)\n}\n'), 'Lead: name <- People.name min 3');
  // a line in words and a call to a service reach nothing
  const NOTHING = SR_PAGE([SR_FORM('save')]) + SR_LEAD + SR_PEOPLE + SR_EMAIL + 'function save(lead: Lead) {\n    "Keep the lead somewhere safe."\n    Email.send(to: "noa@studionoa.example", subject: "New lead", body: lead.name)\n}\n';
  srIs('a line in words and a call to a service reach nothing', U(NOTHING), 'Lead: name <- nothing');
  srIs('a function whose whole body is a description reaches nothing', U(SR_PAGE([SR_FORM('save')]) + SR_LEAD + SR_PEOPLE + 'function save(lead: Lead) {\n    human: "keep the lead",\n    intent: "Keep it.",\n    agent: "In the table."\n}\n'), 'Lead: name <- nothing');
  // a value that is not a field of the shape reaches nothing
  srIs('a text written in the line, and a value that is not the shape, reach nothing', U(SR_PAGE([SR_FORM('save')]) + SR_LEAD + SR_PEOPLE + 'function save(lead: Lead, other: text) {\n    People.add(name: "Noa")\n    People.add(name: other)\n}\n'), 'Lead: name <- nothing');
  // two forms that collect the same shape through different callbacks: one list, the rules of both
  const TWO = SR_PAGE([SR_FORM('saveA'), SR_FORM('saveB')]) + SR_LEAD + '@sqlite\ndatabase D {\n    table A {\n        @min(3)\n        name: text\n    }\n    table B {\n        @max(60)\n        name: text\n    }\n}\nfunction saveA(lead: Lead) {\n    A.add(lead)\n}\nfunction saveB(lead: Lead) {\n    B.add(lead)\n}\n';
  srIs('two forms that collect the same shape through different callbacks: one list, the rules of both, in the order of the forms', U(TWO), 'Lead: name <- A.name min 3, B.name max 60');
  srIs('and the forms the other way round', U(TWO.replace(SR_FORM('saveA') + '\n        ' + SR_FORM('saveB'), SR_FORM('saveB') + '\n        ' + SR_FORM('saveA'))), 'Lead: name <- B.name max 60, A.name min 3');
  ok(typeof K.shapeRules === 'function' && K.shapeRules(U(TWO)).length === 1, 'one list for the shape: ' + (typeof K.shapeRules === 'function' ? K.shapeRules(U(TWO)).length : 'no function') + ' entry');
  // the callbacks of one form, in the order of the form
  const CBS = SR_PAGE([SR_FORM('saveB, saveA')]) + TWO.slice(TWO.indexOf(SR_LEAD));
  srIs('the callbacks of one form in the order that the form names them', U(CBS), 'Lead: name <- B.name max 60, A.name min 3');
  // a shape that no form collects is not in the list
  const NOFORM = SR_PAGE([SR_FORM('save')]) + SR_LEAD + 'data Other {\n    name: text\n}\n' + SR_PEOPLE + 'function save(lead: Lead) {\n    People.add(lead)\n}\nfunction other(o: Other) {\n    People.add(o)\n}\n';
  srIs('a shape that no form collects is not in the list', U(NOFORM), 'Lead: name <- People.name min 3');
  srIs('a project with no form has no shape in the list', U(RC_SRC), '');
  // a field that reaches two columns has the rules of both, in the order they are reached, and a column that is reached twice counts once
  const TWOCOL = (lines) => SR_PAGE([SR_FORM('save')]) + SR_LEAD + '@sqlite\ndatabase D {\n    table A {\n        @min(3)\n        name: text\n    }\n    table B {\n        @max(60)\n        name: text\n    }\n}\nfunction save(lead: Lead) {\n' + lines.map(l => '    ' + l + '\n').join('') + '}\n';
  srIs('a field that reaches two columns: the rules of both, in the order of the lines', U(TWOCOL(['A.add(lead)', 'B.add(lead)'])), 'Lead: name <- A.name min 3, B.name max 60');
  srIs('and the lines the other way round', U(TWOCOL(['B.add(lead)', 'A.add(lead)'])), 'Lead: name <- B.name max 60, A.name min 3');
  srIs('a column that is reached twice counts once, in the place where it was reached first', U(TWOCOL(['A.add(lead)', 'B.add(lead)', 'A.add(lead)'])), 'Lead: name <- A.name min 3, B.name max 60');
  srIs('a column reached by the shape and by a field counts once', U(TWOCOL(['A.add(lead)', 'A.add(name: lead.name)', 'B.add(name: lead.name)'])), 'Lead: name <- A.name min 3, B.name max 60');
  // a field with no column of its name reaches nothing, and nothing throws
  srIs('a field with no column of the same name reaches nothing', U(SR_PAGE([SR_FORM('save')]) + 'data Lead {\n    name: text\n    extra: text\n}\n' + SR_PEOPLE + 'function save(lead: Lead) {\n    People.add(lead)\n}\n'), 'Lead: name <- People.name min 3 | extra <- nothing');
  // a callback whose first value is not the shape is not a callback of that shape
  srIs('a function that does not take the shape first is not followed (the check says so with K103)', U(SR_PAGE([SR_FORM('odd')]) + SR_LEAD + SR_PEOPLE + 'function odd(note: text, lead: Lead) {\n    People.add(lead)\n}\n'), 'Lead: name <- nothing');
  // the shapes stand in the order of the source, whatever the order of the forms
  const ORDER = SR_PAGE([SR_FORM('saveL', 'Lead'), SR_FORM('saveZ', 'Zed')]) + 'data Zed {\n    z: text\n}\n' + SR_LEAD + 'function saveL(lead: Lead) {\n    "Keep it."\n}\nfunction saveZ(zed: Zed) {\n    "Keep it."\n}\n';
  srIs('the shapes stand in the order of the source, and not in the order of the forms', U(ORDER), 'Zed: z <- nothing\nLead: name <- nothing');
  // a ready-made data shape that a form collects
  const READY = SR_PAGE([SR_FORM('f', 'WebpartsCommon.Person')]) + 'function f(p: WebpartsCommon.Person) {\n    "Keep it."\n}\n';
  srIs('a ready-made data shape that a form collects is in the list, with its fields', U(READY), 'WebpartsCommon.Person: name <- nothing | role <- nothing | photo <- nothing | bio <- nothing');
  // the entry of a field: its name, its type as the source writes it (no ?), whether it is required
  const T = typeof K.shapeRules === 'function' ? K.shapeRules(U(SR_PAGE([SR_FORM('save')]) + 'data Lead {\n    name: text\n    tags: text[]\n    note: text?\n    mail: email\n}\nfunction save(lead: Lead) {\n    "Keep it."\n}\n')) : [];
  ok(T.length === 1 && T[0].unit === 'data:Lead' && JSON.stringify(T[0].fields.map(f => [f.name, f.type, f.required])) === JSON.stringify([['name', 'text', true], ['tags', 'text[]', true], ['note', 'text', false], ['mail', 'email', true]]),
    'a field has its name, its type as the source writes it with no ?, and whether it is required: ' + JSON.stringify(T.length ? T[0].fields.map(f => [f.name, f.type, f.required]) : null));
  // a shape and a table of a library carry the name of the library
  const LIB = K.analyzeFolder({
    'site.kav': 'import Lights from "lib"\n' + SR_PAGE([SR_FORM('Lights.keep', 'Lights.Reading')]),
    'lib/l.kav': 'library Lights "A library."\ndata Reading {\n    v: text\n}\n@sqlite\ndatabase Store {\n    table Readings {\n        @max(5)\n        v: text\n    }\n}\nfunction keep(r: Reading) {\n    Readings.add(r)\n}\n' });
  srIs('a shape and a table of a library carry the name of the library', LIB, 'Lights.Reading: v <- Lights.Readings.v max 5');
  ok(typeof K.shapeRules === 'function' && K.shapeRules(LIB).length === 1 && K.shapeRules(LIB)[0].unit === 'data:Lights.Reading', 'the unit of the shape of a library is data:Lights.Reading: ' + (typeof K.shapeRules === 'function' && K.shapeRules(LIB)[0] ? K.shapeRules(LIB)[0].unit : 'none'));
  // names from outside: a shape, a function and a table with a name that every object has
  const ODD = SR_PAGE([SR_FORM('constructor', '__proto__')]) + 'data __proto__ {\n    name: text\n}\n@sqlite\ndatabase D {\n    table toString {\n        @min(3)\n        name: text\n    }\n}\nfunction constructor(p: __proto__) {\n    toString.add(p)\n}\n';
  let odd = ''; try { odd = srText(U(ODD)); } catch (e) { odd = 'threw: ' + e.message; }
  ok(odd === '__proto__: name <- toString.name min 3', 'names that every object has (a shape __proto__, a table toString, a function constructor) are names like any other: ' + odd.split('\n')[0]);
}

console.log('\n=== 37-2 item 2: K136, a field that no value can pass');
{
  // four tables A, B, C, D, each with one column v and one rule above it; the function writes the shape to every one of them
  const K136SRC = (decs, ty) => SR_PAGE([SR_FORM('save')]) + 'data Lead {\n    v: ' + (ty || 'text') + '\n}\n@sqlite\ndatabase Store {\n' + decs.map((c, i) => '    table ' + 'ABCD'[i] + ' {\n' + (c ? '        ' + c + '\n' : '') + '        v: ' + (ty || 'text') + '\n    }\n').join('') + '}\nfunction save(lead: Lead) {\n' + decs.map((c, i) => '    ' + 'ABCD'[i] + '.add(lead)\n').join('') + '}\n';
  const MSG = (a, b) => "No value of the field 'v' can pass this form: it is written to " + a + ' and to ' + b + '.';
  rcHas('a text field whose columns ask for at least 80 and at most 60 characters', K136SRC(['@min(80)', '@max(60)']), 'K136', MSG('A.v (at least 80 characters)', 'B.v (at most 60 characters)'));
  rcHas('a number field whose columns ask for at least 80 and at most 60', K136SRC(['@min(80)', '@max(60)'], 'number'), 'K136', MSG('A.v (at least 80)', 'B.v (at most 60)'));
  rcHas('the column with the minimum is named first, whatever the order of the lines', K136SRC(['@max(60)', '@min(80)']), 'K136', MSG('B.v (at least 80 characters)', 'A.v (at most 60 characters)'));
  rcHas('of several columns it is the largest minimum and the smallest maximum', K136SRC(['@min(10)', '@min(80)', '@max(100)', '@max(60)']), 'K136', MSG('B.v (at least 80 characters)', 'D.v (at most 60 characters)'));
  rcHas('a minimum of one character is said in the singular', K136SRC(['@min(1)', '@max(0)'], 'number'), 'K136', MSG('A.v (at least 1)', 'B.v (at most 0)'));
  rcNone('ranges that meet: at least 10 and at most 60', K136SRC(['@min(10)', '@max(60)']), /^K136$/);
  rcNone('ranges that touch: at least 60 and at most 60', K136SRC(['@min(60)', '@max(60)']), /^K136$/);
  rcNone('only minimums', K136SRC(['@min(10)', '@min(80)']), /^K136$/);
  rcNone('a column with no rule next to one with a maximum', K136SRC(['', '@max(60)']), /^K136$/);
  // one column that asks for at least 80 and at most 60 is K131, and the form has nothing more to say about it
  const SAME = K136SRC(['@min(80) @max(60)']);
  rcHas('one column with a minimum above its maximum is K131', SAME, 'K131', '@min(80) is greater than @max(60): no value can meet both.');
  rcNone('and no K136 for it', SAME, /^K136$/);
  // at the form, and once for each form
  const SRC = K136SRC(['@min(80)', '@max(60)']);
  const d = rcDiags(SRC).find(x => x.code === 'K136');
  ok(!!d && SRC.slice(d.s, d.e) === 'Form', 'the message stands on the form: ' + (d ? JSON.stringify(SRC.slice(d.s, d.e)) : 'no message'));
  const TWOFORMS = SRC.replace(SR_FORM('save') + '\n', SR_FORM('save') + '\n        ' + SR_FORM('save') + '\n');
  ok(rcDiags(TWOFORMS).filter(x => x.code === 'K136').length === 2, 'two forms that collect the shape: the message stands on each of them');
  // no form, no message: the rules of a field are for the forms
  rcNone('a function that writes a shape that no form collects', SRC.replace(SR_FORM('save') + '\n', ''), /^K136$/);
  // a minimum on one field and a maximum on another field are not about the same value
  const OTHER = SR_PAGE([SR_FORM('save')]) + 'data Lead {\n    v: text\n    w: text\n}\n@sqlite\ndatabase D {\n    table A {\n        @min(80)\n        v: text\n        w: text\n    }\n    table B {\n        v: text\n        @max(60)\n        w: text\n    }\n}\nfunction save(lead: Lead) {\n    A.add(lead)\n    B.add(lead)\n}\n';
  rcNone('a minimum on one field and a maximum on another field', OTHER, /^K136$/);
  // the message is an error that stops a build, and it is in the catalog
  ok(rcDiags(SRC).some(x => x.code === 'K136' && x.sev === 'error'), 'K136 is an error');
  ok(!!K.MESSAGES.K136, 'K136 is in the catalog');
}

console.log('\n=== 37-2 item 3: the file of rules, rulesFileText(A) and hasServerSide');
{
  ok(typeof K.rulesFileText === 'function' && typeof K.hasServerSide === 'function', 'there are two functions: rulesFileText and hasServerSide');
  const A = K.analyze(SR_STUDIO());
  const LEADS = [
    { column: 'name', type: 'text', required: true, rules: SR_RULES.name },
    { column: 'email', type: 'email', required: true, rules: SR_RULES.email },
    { column: 'message', type: 'text', required: false, rules: SR_RULES.message },
    { column: 'received', type: 'date', required: true, rules: [] }];
  const expected = {
    shapes: { Lead: [
      { field: 'name', type: 'text', required: true, rules: srAt(SR_RULES.name, 'Leads.name') },
      { field: 'email', type: 'email', required: true, rules: srAt(SR_RULES.email, 'Leads.email') },
      { field: 'message', type: 'text', required: false, rules: srAt(SR_RULES.message, 'Leads.message') }] },
    tables: { Leads: LEADS },
    callbacks: { emailTheOwner: 'lead', saveTheLead: 'lead' }
  };
  const text = typeof K.rulesFileText === 'function' ? K.rulesFileText(A) : null;
  ok(text === JSON.stringify(expected, null, 2) + '\n', 'the bytes of the file of the studio with the rules of the design are JSON.stringify(data, null, 2) and a line break' + (text === JSON.stringify(expected, null, 2) + '\n' ? '' : '\n    GOT  ' + JSON.stringify(text)));
  // the text is the one of the design, in its spelling
  ok(typeof text === 'string' && /^\{\n  "shapes": \{\n    "Lead": \[\n      \{\n        "field": "name",\n        "type": "text",\n        "required": true,\n        "rules": \[\n          \{\n            "rule": "min",\n            "value": 2,\n            "counts": "characters",\n            "column": "Leads.name"\n          \},/.test(text), 'every key stands on its own line, with two spaces for each step');
  ok(typeof text === 'string' && /\n  "callbacks": \{\n    "emailTheOwner": "lead",\n    "saveTheLead": "lead"\n  \}\n\}\n$/.test(text), 'the callbacks are the last part, with the name of the first value of each');
  // the same text on every run, and from the source read anew
  ok(typeof K.rulesFileText === 'function' && K.rulesFileText(A) === text && K.rulesFileText(K.analyze(SR_STUDIO())) === text, 'the same text on every run');
  // the file reads back as data
  let back = null; try { back = JSON.parse(text); } catch (e) { back = null; }
  ok(!!back && JSON.stringify(back) === JSON.stringify(expected), 'the text is JSON, and it reads back as the data');
  // the studio example as it stands gives that same file. This is the one check of this section that reads the example of today: it says so when the example
  // changes a rule, and the checks above, which have a text of their own, stay as they are
  const asItStands = typeof K.rulesFileText === 'function' ? K.rulesFileText(K.analyze(K.SAMPLES.studio.files)) : null;
  ok(asItStands === JSON.stringify(expected, null, 2) + '\n', 'the file of rules of the studio example as it stands is what the design gives, byte for byte' + (asItStands === JSON.stringify(expected, null, 2) + '\n' ? '' : '\n    GOT  ' + JSON.stringify(asItStands)));
  // the callbacks are the functions that a form names, in the order of the source; the first value of each
  const CB = SR_PAGE([SR_FORM('late, early')]) + SR_LEAD + 'function early(first: Lead) {\n    "Keep it."\n}\nfunction other(x: text) {\n    "Never a callback."\n}\nfunction late(second: Lead, more: text) {\n    "Keep it."\n}\n';
  const cb = typeof K.rulesFileText === 'function' ? JSON.parse(K.rulesFileText(K.analyze({ 'a.kav': CB }))).callbacks : null;
  ok(!!cb && JSON.stringify(cb) === JSON.stringify({ early: 'first', late: 'second' }), 'every function that a form names is a callback, in the order of the source and not of the form, with the name of its first value: ' + JSON.stringify(cb));
  // a project with no form
  const NOFORM = K.analyze({ 'a.kav': RC_SRC });
  const nf = typeof K.rulesFileText === 'function' ? K.rulesFileText(NOFORM) : '';
  ok(/^\{\n  "shapes": \{\},\n  "tables": \{\n    "Leads": \[/.test(nf) && /\n  \},\n  "callbacks": \{\}\n\}\n$/.test(nf), 'a project with no form has "shapes": {} and "callbacks": {}');
  ok(nf === JSON.stringify({ shapes: {}, tables: { Leads: LEADS }, callbacks: {} }, null, 2) + '\n', 'and all its tables, with all their columns');
  const EMPTY = typeof K.rulesFileText === 'function' ? K.rulesFileText(K.analyze({ 'a.kav': RC_HEAD })) : '';
  ok(EMPTY === '{\n  "shapes": {},\n  "tables": {},\n  "callbacks": {}\n}\n', 'a project with no form and no table has three empty parts: ' + JSON.stringify(EMPTY));
  // a field that reaches no column has "rules": []
  const NOCOL = typeof K.rulesFileText === 'function' ? JSON.parse(K.rulesFileText(K.analyze({ 'a.kav': SR_PAGE([SR_FORM('save')]) + SR_LEAD + 'function save(lead: Lead) {\n    "Keep it."\n}\n' }))) : null;
  ok(!!NOCOL && JSON.stringify(NOCOL.shapes) === JSON.stringify({ Lead: [{ field: 'name', type: 'text', required: true, rules: [] }] }), 'a field that reaches no column has "rules": []');
  // a table and a shape of a library carry the name of the library
  const LIB = K.analyzeFolder({
    'site.kav': 'import Lights from "lib"\n' + SR_PAGE([SR_FORM('Lights.keep', 'Lights.Reading')]),
    'lib/l.kav': 'library Lights "A library."\ndata Reading {\n    v: text\n}\n@sqlite\ndatabase Store {\n    table Readings {\n        @max(5)\n        v: text\n    }\n}\nfunction keep(r: Reading) {\n    Readings.add(r)\n}\n' });
  const lt = typeof K.rulesFileText === 'function' ? JSON.parse(K.rulesFileText(LIB)) : null;
  ok(!!lt && JSON.stringify(lt) === JSON.stringify({ shapes: { 'Lights.Reading': [{ field: 'v', type: 'text', required: true, rules: [{ rule: 'max', value: 5, counts: 'characters', column: 'Lights.Readings.v' }] }] },
    tables: { 'Lights.Readings': [{ column: 'v', type: 'text', required: true, rules: [{ rule: 'max', value: 5, counts: 'characters' }] }] }, callbacks: { 'Lights.keep': 'r' } }), 'in a project with a library the names carry the name of the library: ' + JSON.stringify(lt));

  // hasServerSide: a unit of kind function, service, database or table
  const has = typeof K.hasServerSide === 'function' ? K.hasServerSide : () => 'no function';
  ok(has(A) === true && has(A.units) === true, 'the studio has a server side: ' + has(A));
  ok(has(K.analyze(K.SAMPLES.banana.files)) === false && has(K.analyze(K.SAMPLES.blank.files)) === false, 'the banana and the blank site have none');
  ok(has(K.analyze({ 'a.kav': RC_HEAD })) === false && has(K.analyze({ 'a.kav': RC_HEAD }).units) === false, 'a site with one page has none');
  ok(has(K.analyze({ 'a.kav': RC_HEAD + 'function f() {\n    "Do it."\n}\n' })) === true, 'a function is a server side');
  ok(has(K.analyze({ 'a.kav': RC_HEAD + SR_EMAIL })) === true, 'a service is a server side');
  ok(has(K.analyze({ 'a.kav': RC_HEAD + '@sqlite\ndatabase D {\n    table T {\n        a: text\n    }\n}\n' })) === true, 'a database and its table are a server side');
  ok(has(K.analyze({ 'a.kav': RC_HEAD + 'data Lead {\n    name: text\n}\nvar title: text = "Hi"\n' })) === false, 'a data shape and a var are not');
  ok(has({ units: [{ kind: 'table' }] }) === true && has([{ kind: 'page' }, { kind: 'service' }]) === true && has([{ kind: 'page' }, { kind: 'webpart' }]) === false && has([]) === false && has(null) === false && has(undefined) === false, 'it takes a project, or its list of units, and nothing breaks on nothing');
}

console.log('\n=== 37-2 item 4: engineConstraints(engine, column), the constraints that SQLite holds');
{
  const E = typeof K.engineConstraints === 'function' ? K.engineConstraints : () => 'no function';
  ok(typeof K.engineConstraints === 'function', 'there is a function engineConstraints');
  const col = (name, type, rules) => ({ name: name, type: type, required: true, rules: rules });
  const eq = (title, got, want) => ok(JSON.stringify(got) === JSON.stringify(want), title + ' -> ' + JSON.stringify(want) + (JSON.stringify(got) === JSON.stringify(want) ? '' : '   GOT ' + JSON.stringify(got)));
  eq('min on a text', E('sqlite', col('name', 'text', [{ rule: 'min', value: 2, counts: 'characters' }])), ['CHECK (length("name") >= 2)']);
  eq('max on a text', E('sqlite', col('name', 'text', [{ rule: 'max', value: 60, counts: 'characters' }])), ['CHECK (length("name") <= 60)']);
  eq('min on a number', E('sqlite', col('age', 'number', [{ rule: 'min', value: 18, counts: 'value' }])), ['CHECK ("age" >= 18)']);
  eq('max on a number', E('sqlite', col('age', 'number', [{ rule: 'max', value: 60, counts: 'value' }])), ['CHECK ("age" <= 60)']);
  eq('a decimal bound', E('sqlite', col('price', 'money', [{ rule: 'max', value: 2.5, counts: 'value' }])), ['CHECK ("price" <= 2.5)']);
  eq('a negative bound', E('sqlite', col('level', 'number', [{ rule: 'min', value: -5, counts: 'value' }])), ['CHECK ("level" >= -5)']);
  eq('a column with both, the minimum first', E('sqlite', col('name', 'text', [{ rule: 'min', value: 2, counts: 'characters' }, { rule: 'max', value: 60, counts: 'characters' }])), ['CHECK (length("name") >= 2)', 'CHECK (length("name") <= 60)']);
  eq('a column with a pattern only', E('sqlite', col('code', 'text', [{ rule: 'regex', value: '^[0-9]+$' }])), []);
  eq('a column with the rules that SQLite does not hold: email, url, scan, a rule in words', E('sqlite', col('mail', 'email', [{ rule: 'email' }, { rule: 'url' }, { rule: 'scan' }, { rule: 'words' }])), []);
  eq('a column with no rule', E('sqlite', col('received', 'date', [])), []);
  eq('the rules that SQLite holds among the others, in the order of the rules', E('sqlite', col('name', 'email', [{ rule: 'email' }, { rule: 'min', value: 5, counts: 'characters' }, { rule: 'max', value: 80, counts: 'characters' }, { rule: 'regex', value: '@' }, { rule: 'scan' }])), ['CHECK (length("name") >= 5)', 'CHECK (length("name") <= 80)']);
  // every other engine holds none
  const BOTH = col('name', 'text', [{ rule: 'min', value: 2, counts: 'characters' }, { rule: 'max', value: 60, counts: 'characters' }]);
  ['postgres', 'postgresql', 'mysql', 'mongodb', '', undefined, null].forEach(en => eq('the engine ' + JSON.stringify(en) + ' gets an empty list', E(en, BOTH), []));
  eq('no column gives an empty list', E('sqlite', null), []);
  eq('a column that is not a column of tableRules gives an empty list', E('sqlite', {}), []);
  // for the columns of the example of the design
  const T = K.tableRules(K.analyze({ 'a.kav': RC_SRC }))[0];
  eq('the columns of the example of the design', T.columns.map(c => E('sqlite', c)),
    [['CHECK (length("name") >= 2)', 'CHECK (length("name") <= 60)'], [], ['CHECK (length("message") <= 2000)'], []]);
  eq('the same columns for another engine', T.columns.map(c => E('postgres', c)), [[], [], [], []]);
}

console.log('\n=== 37-2 item 6: the list of entry points says what a form writes to, and the rules of it');
{
  const A = K.analyze(SR_STUDIO());
  const form = K.entryPoints(A).find(e => e.kind === 'form');
  const LINES = [
    'name is written to Leads.name: at least 2 characters · at most 60 characters · a scan in words · a rule in words',
    'email is written to Leads.email: an e-mail address · a scan in words',
    'message is written to Leads.message: at most 2000 characters · a scan in words'];
  ok(!!form && JSON.stringify(form.rules) === JSON.stringify(LINES), 'the form of the studio has one line of rules for each field and column that has a rule' + (form ? '' : ' (no form)') + (form && JSON.stringify(form.rules) !== JSON.stringify(LINES) ? '\n    GOT ' + JSON.stringify(form.rules) : ''));
  const text = K.entryPointsText(A);
  ok(text.includes('    accepts: name: text, email: email, message: text?\n' + LINES.map(l => '    rules: ' + l + '\n').join('') + '[service] Service Email'), 'the lines stand right after the line accepts of the form, one for each');
  ok(!K.entryPoints(A).filter(e => e.kind !== 'form').some(e => 'rules' in e && e.rules.length), 'only a form has them');
  // the studio as it is now: its form has one line for each of its three fields, as the rules of its columns say. These lines change when the example does.
  const asIs = K.analyze(K.SAMPLES.studio.files);
  const af = K.entryPoints(asIs).find(e => e.kind === 'form');
  const AS_IS_LINES = [
    'name is written to Leads.name: at least 2 characters · at most 60 characters · a scan in words · a rule in words',
    'email is written to Leads.email: an e-mail address · a scan in words',
    'message is written to Leads.message: at most 2000 characters · a scan in words'];
  ok(!!af && JSON.stringify(af.rules) === JSON.stringify(AS_IS_LINES), 'the studio as it is has one line of rules for each of its three fields, as the rules of its columns say: ' + (af ? JSON.stringify(af.rules) : 'no form'));
  // a form whose fields reach no rule has no such line. For that the checks start from the studio as the example was before it carried rules of its own:
  // OLD_STUDIO_BACKEND, the one text of it, which stands above the helper SR_STUDIO. The other files of the studio are those of the sample.
  const BK = Object.keys(K.SAMPLES.studio.files).find(k => /backend\.kav$/.test(k));
  const oldFiles = (backend) => Object.assign({}, K.SAMPLES.studio.files, { [BK]: backend });
  // that studio holds one rule: its column email is of the type email
  const wf = K.entryPoints(K.analyze(oldFiles(OLD_STUDIO_BACKEND))).find(e => e.kind === 'form');
  ok(!!wf && JSON.stringify(wf.rules) === JSON.stringify(['email is written to Leads.email: an e-mail address']), 'the studio as it was before it carried rules has the one rule of the type of its email column: ' + (wf ? JSON.stringify(wf.rules) : 'no form'));
  // and with a column of text there is none
  const BARE_BACKEND = OLD_STUDIO_BACKEND.replace('email:    email  "Where to write back."', 'email:    text   "Where to write back."');
  ok(BARE_BACKEND !== OLD_STUDIO_BACKEND, '(the column email of the studio is a column of text in this copy)');
  const plain = K.analyze(oldFiles(BARE_BACKEND));
  const pf = K.entryPoints(plain).find(e => e.kind === 'form');
  ok(!!pf && Array.isArray(pf.rules) && pf.rules.length === 0 && !/rules:/.test(K.entryPointsText(plain)), 'a form whose fields reach no rule gets no line of rules');
  ok(!/rules:/.test(K.entryPointsText(K.analyze(K.SAMPLES.banana.files))), 'and a project with no form has none');
  // a field that reaches two columns: one line for each of them; a column with no rule: no line
  const TWO = SR_PAGE([SR_FORM('save')]) + 'data Lead {\n    name: text\n    note: text?\n}\n@sqlite\ndatabase D {\n    table A {\n        @min(3)\n        name: text\n        note: text?\n    }\n    table B {\n        @max(9)\n        name: text\n        @max(5)\n        note: text?\n    }\n}\nfunction save(lead: Lead) {\n    A.add(lead)\n    B.add(lead)\n}\n';
  const tf = K.entryPoints(K.analyze({ 'a.kav': TWO })).find(e => e.kind === 'form');
  const want = ['name is written to A.name: at least 3 characters', 'name is written to B.name: at most 9 characters', 'note is written to B.note: at most 5 characters'];
  ok(!!tf && JSON.stringify(tf.rules) === JSON.stringify(want), 'a field with two columns has a line for each, and a column with no rule has none: ' + JSON.stringify(tf && tf.rules));
  // a form of a library
  const LIB = K.analyzeFolder({
    'site.kav': 'import Lights from "lib"\n' + SR_PAGE([SR_FORM('Lights.keep', 'Lights.Reading')]),
    'lib/l.kav': 'library Lights "A library."\ndata Reading {\n    v: text\n}\n@sqlite\ndatabase Store {\n    table Readings {\n        @max(5)\n        v: text\n    }\n}\nfunction keep(r: Reading) {\n    Readings.add(r)\n}\n' });
  const lf = K.entryPoints(LIB).find(e => e.kind === 'form');
  ok(!!lf && JSON.stringify(lf.rules) === JSON.stringify(['v is written to Lights.Readings.v: at most 5 characters']), 'a column of a library carries the name of the library: ' + JSON.stringify(lf && lf.rules));
}

console.log('\n=== 37-2 item 7 (A8): K134 for the empty text in an add line');
{
  const ADD = (cols, line, dbDecs) => rcTable(cols, dbDecs) + 'function f() {\n    ' + line + '\n}\n';
  const MSG = (c) => "T.add gives the column '" + c + "' an empty text, and this column must have a value.";
  rcHas('a required text column given the empty text', ADD(['name: text'], 'T.add(name: "")'), 'K134', MSG('name'));
  rcHas('a required e-mail column given the empty text', ADD(['mail: email'], 'T.add(mail: "")'), 'K134', MSG('mail'));
  rcHas('a required column with rules given the empty text: that, and not a rule', ADD(['@min(5) @max(9)', 'name: text'], 'T.add(name: "")'), 'K134', MSG('name'));
  const rules = rcDiags(ADD(['@min(5) @max(9)', 'name: text'], 'T.add(name: "")')).filter(d => d.code === 'K134');
  ok(rules.length === 1, 'one message and no message about at least 5 characters: ' + rules.map(d => d.msg).join(' | '));
  const src = ADD(['name: text'], 'T.add(name: "")');
  const d = rcDiags(src).find(x => x.code === 'K134');
  ok(!!d && src.slice(d.s, d.e) === '""', 'the message stands on the value: ' + (d ? JSON.stringify(src.slice(d.s, d.e)) : 'no message'));
  rcNone('a column that may stay empty is given the empty text', ADD(['name: text?'], 'T.add(name: "")'), /^K134$/);
  rcNone('a required column given a text', ADD(['name: text'], 'T.add(name: "a")'), /^K134$/);
  rcNone('a required column given a text of one space', ADD(['name: text'], 'T.add(name: " ")'), /^K134$/);
  rcNone('a required column given a name', ADD(['name: text'], 'T.add(name: now)'), /^K134$/);
  const LIB = K.analyzeFolder({ 'site.kav': 'import Lights from "lib"\n' + RC_HEAD + 'function f() {\n    Lights.Readings.add(v: "")\n}\n',
    'lib/l.kav': 'library Lights "A library."\n@sqlite\ndatabase Store {\n    table Readings {\n        v: text\n    }\n}\n' });
  const said = LIB.files['site.kav'].diags.filter(x => x.code === 'K134').map(x => x.msg);
  ok(said.length === 1 && said[0] === "Lights.Readings.add gives the column 'v' an empty text, and this column must have a value.", 'a table of a library carries the name of the library: ' + said.join(' | '));
}

console.log('\n=== 37-2 item 7 (A9): a folder at the top of the project with a name that every object has');
{
  const NAMES = ['constructor', 'toString', 'valueOf', '__proto__'];
  const mk = (ns) => { const files = { 'site.kav': RC_HEAD }; ns.forEach((n, i) => { files[n + '/shape' + i + '.kav'] = 'data Shape' + i + ' {\n    x: text\n}\n'; }); return files; };
  const shapes = (files) => { let A; try { A = K.analyzeFolder(files); } catch (e) { return 'threw: ' + e.message; } return A.units.filter(u => u.kind === 'data').map(u => u.name).sort().join(','); };
  const units = (files) => { try { return K.analyzeFolder(files).units.length; } catch (e) { return -1; } };
  const ORDINARY = ['alpha', 'beta', 'gamma', 'delta'];
  ok(shapes(mk(ORDINARY)) === 'Shape0,Shape1,Shape2,Shape3', 'folders with ordinary names keep all their units: ' + shapes(mk(ORDINARY)));
  NAMES.forEach(n => ok(shapes(mk([n])) === 'Shape0', 'a top folder named ' + n + ' keeps its file: ' + shapes(mk([n]))));
  ok(shapes(mk(NAMES)) === 'Shape0,Shape1,Shape2,Shape3' && units(mk(NAMES)) === units(mk(ORDINARY)), 'a project with a top folder of each of the four names keeps all its units: ' + units(mk(NAMES)) + ' of ' + units(mk(ORDINARY)));
  // below the top folder, and a library in such a folder
  const deep = { 'site.kav': RC_HEAD, 'constructor/inner/deeper.kav': 'data Deep {\n    x: text\n}\n', '__proto__/a/b.kav': 'data Other {\n    x: text\n}\n' };
  ok(shapes(deep) === 'Deep,Other', 'a file below such a folder is kept too: ' + shapes(deep));
  NAMES.forEach(n => {
    const A = K.analyzeFolder({ 'site.kav': 'import Foo from "' + n + '"\n' + RC_HEAD + 'data Mine {\n    b: Foo.Bar\n}\n', [n + '/f.kav']: 'library Foo "A library."\ndata Bar {\n    x: text\n}\n' });
    ok(A.units.some(u => u.id === 'data:Foo.Bar') && A.units.some(u => u.id === 'data:Mine') && !A.files['site.kav'].diags.some(d => d.sev === 'error'), 'a library in a folder named ' + n + ' is read as a library: ' + A.units.map(u => u.id).join(' ') + ' | ' + A.files['site.kav'].diags.filter(d => d.sev === 'error').map(d => d.code + ' ' + d.msg).join(' | '));
  });
}

console.log('\n=== 37-2: nothing throws on a half-written source with a form, calls between functions and rules');
{
  const ALL = RC_DB + SR_PAGE([SR_FORM('saveTheLead, other', 'Lead')]) + 'data Lead {\n    name: text\n    email: email\n    message: text?\n}\nfunction saveTheLead(lead: Lead) {\n    Leads.add(lead, received: now)\n    keep(who: lead.name)\n}\nfunction keep(who: text) {\n    Leads.add(name: who, email: "a@b.co", received: now)\n    other(lead: lead)\n}\nfunction other(lead: Lead) {\n    saveTheLead(lead)\n}\n';
  let n = 0, bad = '';
  for (let i = 0; i <= ALL.length && !bad; i++) {
    try {
      const A = K.analyze({ 'a.kav': ALL.slice(0, i) });
      K.shapeRules(A); K.rulesFileText(A); K.hasServerSide(A); K.entryPoints(A); K.entryPointsText(A); K.tableRules(A);
      A.units.forEach(u => K.briefFor(u, A, null));
      n++;
    } catch (e) { bad = 'prefix ' + i + ': ' + e.stack.split('\n').slice(0, 3).join(' | '); }
  }
  ok(!bad, 'every prefix of such a source (' + n + ') is analyzed, and its reach, its file of rules and its briefs are made, without throwing' + (bad ? ': ' + bad : ''));
}

// ---------------------------------------------------------------- decision 37, fix 3: the walk of section 6, a set for every parameter
// Four faults that a check found in shapeRules: the shape in two parameters of one call, a function handed on as a value, a walk that
// calls itself (and visits a function once for every set of values), and a shape inside the shape. Each source is small, and each
// says what shapeRules gives, exactly, and what the check says.
console.log('\n=== 37-3 item 1: the shape in two parameters of one call');
{
  const U = (src) => K.analyze({ 'a.kav': src });
  const safe = (f) => { try { return f(); } catch (e) { return 'threw: ' + String(e && e.message).slice(0, 100); } };
  const reach = (src) => safe(() => srText(U(src)));
  const is = (title, src, want) => { const got = reach(src); ok(got === want, title + ' -> ' + want.split('\n').join(' / ') + (got === want ? '' : '\n    GOT  ' + got.split('\n').join('\n         '))); };
  // People.name asks for at least 80 characters, Notes.body for at most 60, Log.who for at most 20
  const TABLES = '@sqlite\ndatabase D {\n    table People {\n        @min(80)\n        name: text\n    }\n    table Notes {\n        @max(60)\n        body: text\n    }\n    table Log {\n        @max(20)\n        who: text\n    }\n}\n';
  const SRC = (call, params, lines) => SR_PAGE([SR_FORM('save')]) + SR_LEAD + TABLES + 'function save(lead: Lead) {\n    ' + call + '\n}\nfunction both(' + params + ') {\n' + lines.map(l => '    ' + l + '\n').join('') + '}\n';
  const K136 = "No value of the field 'name' can pass this form: it is written to People.name (at least 80 characters) and to Notes.body (at most 60 characters).";
  const TWO = SRC('both(a: lead, b: lead)', 'a: Lead, b: Lead', ['People.add(a)', 'Notes.add(body: b.name)']);
  // the source of the check, as it stands in its folder: the second parameter used to take the place of the first
  is('the shape in two parameters of one call: both of them write', TWO, 'Lead: name <- People.name min 80, Notes.body max 60');
  rcHas('and K136 is given at the form, as it is when the shape goes in one parameter', TWO, 'K136', K136);
  const ONE = SRC('both(a: lead)', 'a: Lead', ['People.add(a)', 'Notes.add(body: a.name)']);
  rcHas('(the same source with the shape in one parameter gives the same K136)', ONE, 'K136', K136);
  const SWAPPED = SRC('both(a: lead, b: lead)', 'a: Lead, b: Lead', ['Notes.add(body: b.name)', 'People.add(a)']);
  is('the two lines the other way round: the columns come in the order of the lines', SWAPPED, 'Lead: name <- Notes.body max 60, People.name min 80');
  rcHas('and K136 names the column with the minimum first, whatever the order', SWAPPED, 'K136', K136);
  is('the shape given by place, both times', SRC('both(lead, lead)', 'a: Lead, b: Lead', ['People.add(a)', 'Notes.add(body: b.name)']), 'Lead: name <- People.name min 80, Notes.body max 60');
  is('only the first of the two writes: what it writes is not lost', SRC('both(a: lead, b: lead)', 'a: Lead, b: Lead', ['People.add(a)']), 'Lead: name <- People.name min 80');
  is('only the second of the two writes', SRC('both(a: lead, b: lead)', 'a: Lead, b: Lead', ['Notes.add(body: b.name)']), 'Lead: name <- Notes.body max 60');
  is('the shape in three parameters, one line for each', SRC('both(a: lead, b: lead, c: lead)', 'a: Lead, b: Lead, c: Lead', ['People.add(a)', 'Notes.add(body: b.name)', 'Log.add(who: c.name)']), 'Lead: name <- People.name min 80, Notes.body max 60, Log.who max 20');
  // the shape and one of its fields in one call
  const MIX = SRC('both(a: lead, x: lead.name)', 'a: Lead, x: text', ['People.add(a)', 'Notes.add(body: x)']);
  is('the shape and one of its fields in one call', MIX, 'Lead: name <- People.name min 80, Notes.body max 60');
  rcHas('and K136 is given for it', MIX, 'K136', K136);
  is('the field first and the shape second', SRC('both(x: lead.name, a: lead)', 'x: text, a: Lead', ['Notes.add(body: x)', 'People.add(a)']), 'Lead: name <- Notes.body max 60, People.name min 80');
  // the same field in two parameters
  const SAMEF = SRC('both(a: lead.name, b: lead.name)', 'a: text, b: text', ['People.add(name: a)', 'Notes.add(body: b)']);
  is('the same field in two parameters', SAMEF, 'Lead: name <- People.name min 80, Notes.body max 60');
  rcHas('and K136 is given for it', SAMEF, 'K136', K136);
  is('a field and the same field again, by place', SRC('both(lead.name, lead.name)', 'a: text, b: text', ['Notes.add(body: b)', 'People.add(name: a)']), 'Lead: name <- Notes.body max 60, People.name min 80');
  // the order of reaching (item 6): the columns are reached in the order of the lines, and a line of the second parameter may come first
  is('with the shape in two parameters the columns come in the order of the lines (the second parameter first)', SRC('both(a: lead, b: lead)', 'a: Lead, b: Lead', ['Log.add(who: b.name)', 'People.add(a)', 'Notes.add(body: a.name)']), 'Lead: name <- Log.who max 20, People.name min 80, Notes.body max 60');
  is('the first parameter first', SRC('both(a: lead, b: lead)', 'a: Lead, b: Lead', ['People.add(a)', 'Log.add(who: b.name)', 'Notes.add(body: a.name)']), 'Lead: name <- People.name min 80, Log.who max 20, Notes.body max 60');
  is('the same lines in the other order', SRC('both(a: lead, b: lead)', 'a: Lead, b: Lead', ['Notes.add(body: a.name)', 'Log.add(who: b.name)', 'People.add(a)']), 'Lead: name <- Notes.body max 60, Log.who max 20, People.name min 80');
  is('one line, two parameters: the line decides, and not the order of the parameters', SRC('both(b: lead, a: lead)', 'a: Lead, b: Lead', ['Log.add(who: b.name)', 'Notes.add(body: a.name)']), 'Lead: name <- Log.who max 20, Notes.body max 60');
  // a call in between: the callee is followed at the line where the call stands
  const MID = SR_PAGE([SR_FORM('save')]) + SR_LEAD + TABLES + 'function save(lead: Lead) {\n    both(a: lead, b: lead)\n}\nfunction both(a: Lead, b: Lead) {\n    Log.add(who: b.name)\n    deeper(x: a, y: b)\n    Notes.add(body: a.name)\n}\nfunction deeper(x: Lead, y: Lead) {\n    People.add(y)\n    Notes.add(body: x.name)\n}\n';
  is('a call between two lines is followed where it stands, with the shape in two parameters', MID, 'Lead: name <- Log.who max 20, People.name min 80, Notes.body max 60');
  // two forms with two shapes through one function that takes the same field twice
  const PAIR2 = SR_PAGE([SR_FORM('saveL'), SR_FORM('saveZ', 'Zed')]) + SR_LEAD + 'data Zed {\n    name: text\n}\n' + TABLES +
    'function saveL(lead: Lead) {\n    both(x: lead.name, y: lead.name)\n}\nfunction saveZ(zed: Zed) {\n    both(x: zed.name, y: zed.name)\n}\nfunction both(x: text, y: text) {\n    People.add(name: x)\n    Notes.add(body: y)\n}\n';
  is('one function with the same field twice, used by the callbacks of two forms of two shapes: each shape has its own rules', PAIR2, 'Lead: name <- People.name min 80, Notes.body max 60\nZed: name <- People.name min 80, Notes.body max 60');
}

console.log('\n=== 37-3 item 2: a function handed on as a value, and called through the parameter that holds it');
{
  const U = (src) => K.analyze({ 'a.kav': src });
  const safe = (f) => { try { return f(); } catch (e) { return 'threw: ' + String(e && e.message).slice(0, 100); } };
  const text = (A) => safe(() => srText(A));
  const is = (title, src, want) => { const got = safe(() => srText(U(src))); ok(got === want, title + ' -> ' + want.split('\n').join(' / ') + (got === want ? '' : '\n    GOT  ' + got.split('\n').join('\n         '))); };
  const isFolder = (title, files, want) => { const got = safe(() => srText(K.analyzeFolder(files))); ok(got === want, title + ' -> ' + want.split('\n').join(' / ') + (got === want ? '' : '\n    GOT  ' + got.split('\n').join('\n         '))); };
  const errors = (A) => A.order.reduce((l, f) => l.concat(A.files[f].diags.filter(d => d.sev === 'error').map(d => d.code + ' ' + d.msg)), []);
  const said = (A, code) => A.order.reduce((l, f) => l.concat(A.files[f].diags.filter(d => d.code === code).map(d => ({ file: f, at: A.files[f].text.slice(d.s, d.e), msg: d.msg }))), []);
  const PEOPLE = '@sqlite\ndatabase D {\n    table People {\n        @min(3) @max(40)\n        name: text\n    }\n}\n';
  const AB = '@sqlite\ndatabase D {\n    table A {\n        @min(3)\n        name: text\n    }\n    table B {\n        @max(60)\n        name: text\n    }\n}\n';
  const PN = 'Lead: name <- People.name min 3, People.name max 40';
  const SRC = (cbs, funs, tables) => SR_PAGE([SR_FORM(cbs)]) + SR_LEAD + (tables || PEOPLE) + funs;
  const KEEP = 'function keep(l: Lead) {\n    People.add(l)\n}\n';
  const RUN = 'function run(l: Lead, how: function) {\n    how(l)\n}\n';

  // the source of the check: the function keep is given to run, and run calls it through the parameter how
  const FNPARAM = SRC('save', 'function save(lead: Lead) {\n    run(l: lead, how: keep)\n}\n' + RUN + KEEP);
  is('a function handed to a parameter of type function, and called through it', FNPARAM, PN);
  ok(errors(U(FNPARAM)).length === 0, 'the source passes stage 1 with no error: ' + errors(U(FNPARAM)).join(' | '));
  // the call through the parameter is kept in A.flows, and no other reader of A.flows takes it for a call of a function or of a table
  const FA = U(FNPARAM);
  const via = FA.flows.filter(f => f.via);
  ok(via.length === 1 && via[0].from === 'run' && via[0].via === 'how' && via[0].call.path.map(p => p.name).join('.') === 'how' && !('fn' in via[0]) && !('table' in via[0]), 'the call how(l) is kept in A.flows with the name of the parameter: ' + JSON.stringify(via.map(f => [f.from, f.via])));
  ok(FA.flows.every(f => ['fn', 'table', 'via'].filter(k => k in f).length === 1 && typeof f.from === 'string'), 'every call in A.flows is a call of a function, of a table, or through a parameter, and has the function that makes it');
  const brief = (id) => K.briefFor(FA.units.find(u => u.id === id), FA, null);
  ok(!/written\(/.test(brief('function:run')) && /written\("People", <the row>\)/.test(brief('function:keep')), 'the brief of a function lists the ready-made check only before a row that the function writes, and not for a call through a parameter');
  // handed on twice, through two functions
  is('handed on through two functions', SRC('save', 'function save(lead: Lead) {\n    outer(l: lead, how: keep)\n}\nfunction outer(l: Lead, how: function) {\n    inner(l: l, how: how)\n}\nfunction inner(l: Lead, how: function) {\n    how(l)\n}\n' + KEEP), PN);
  is('handed on through two functions, the function given by place', SRC('save', 'function save(lead: Lead) {\n    outer(lead, keep)\n}\nfunction outer(l: Lead, how: function) {\n    inner(l, how)\n}\nfunction inner(l: Lead, how: function) {\n    how(l)\n}\n' + KEEP), PN);
  is('the function is given first and the shape after it', SRC('save', 'function save(lead: Lead) {\n    run(keep, lead)\n}\nfunction run(how: function, l: Lead) {\n    how(l)\n}\n' + KEEP), PN);
  // the function called through the parameter takes the value by name
  is('the value given to the function by its name', SRC('save', 'function save(lead: Lead) {\n    run(l: lead, how: keep)\n}\nfunction run(l: Lead, how: function) {\n    how(who: l.name)\n}\nfunction keep(who: text) {\n    People.add(name: who)\n}\n'), PN);
  // two calls hand two different functions to one parameter: both are followed, in the order of the calls
  const KEEPS = 'function keepA(l: Lead) {\n    A.add(l)\n}\nfunction keepB(l: Lead) {\n    B.add(l)\n}\n';
  const TWO = SRC('save', 'function save(lead: Lead) {\n    run(l: lead, how: keepA)\n    run(l: lead, how: keepB)\n}\n' + RUN + KEEPS, AB);
  is('two calls hand two different functions to one parameter: both are followed', TWO, 'Lead: name <- A.name min 3, B.name max 60');
  is('and the other way round, the order of the calls decides', SRC('save', 'function save(lead: Lead) {\n    run(l: lead, how: keepB)\n    run(l: lead, how: keepA)\n}\n' + RUN + KEEPS, AB), 'Lead: name <- B.name max 60, A.name min 3');
  is('two callbacks, each hands its own function to the same parameter', SRC('first, second', 'function first(lead: Lead) {\n    run(l: lead, how: keepA)\n}\nfunction second(lead: Lead) {\n    run(l: lead, how: keepB)\n}\n' + RUN + KEEPS, AB), 'Lead: name <- A.name min 3, B.name max 60');
  is('two functions through two parameters of one call', SRC('save', 'function save(lead: Lead) {\n    run2(l: lead, one: keepA, two: keepB)\n}\nfunction run2(l: Lead, one: function, two: function) {\n    one(l)\n    two(l)\n}\n' + KEEPS, AB), 'Lead: name <- A.name min 3, B.name max 60');
  // a default value that names a function
  const DEFAULT = SRC('save', 'function save(lead: Lead) {\n    run(l: lead)\n}\nfunction run(l: Lead, how: function = keep) {\n    how(l)\n}\n' + KEEP);
  is('a parameter of type function with a default value that names a function holds that function from the start', DEFAULT, PN);
  ok(errors(U(DEFAULT)).length === 0, 'the source passes stage 1 with no error: ' + errors(U(DEFAULT)).join(' | '));
  is('the default and a function that a call gives: both are followed', SRC('save', 'function save(lead: Lead) {\n    run(l: lead, how: keepB)\n}\nfunction run(l: Lead, how: function = keepA) {\n    how(l)\n}\n' + KEEPS, AB), 'Lead: name <- A.name min 3, B.name max 60');
  is('a default that is not a function holds nothing', SRC('save', 'function save(lead: Lead) {\n    run(l: lead)\n}\nfunction run(l: Lead, how: function = nothing) {\n    how(l)\n}\n' + KEEP), 'Lead: name <- nothing');
  // a function of a library as the value
  const LIBL = 'library Lights "A library."\ndata Reading {\n    v: text\n}\n@sqlite\ndatabase Store {\n    table Readings {\n        @max(5)\n        v: text\n    }\n}\nfunction keep(r: Reading) {\n    Readings.add(r)\n}\n';
  const FROMLIB = { 'site.kav': 'import Lights from "lib"\n' + SR_PAGE([SR_FORM('save', 'Lights.Reading')]) + 'function save(r: Lights.Reading) {\n    run(l: r, how: Lights.keep)\n}\nfunction run(l: Lights.Reading, how: function) {\n    how(l)\n}\n', 'lib/l.kav': LIBL };
  isFolder('a function of a library as the value', FROMLIB, 'Lights.Reading: v <- Lights.Readings.v max 5');
  ok(errors(K.analyzeFolder(FROMLIB)).length === 0, 'the source passes stage 1 with no error: ' + errors(K.analyzeFolder(FROMLIB)).join(' | '));
  isFolder('inside the library, a function names another function of the library as a value', { 'site.kav': 'import Lights from "lib"\n' + SR_PAGE([SR_FORM('Lights.outer', 'Lights.Reading')]),
    'lib/l.kav': LIBL + 'function runLib(r: Reading, how: function) {\n    how(r)\n}\nfunction outer(r: Reading) {\n    runLib(r: r, how: keep)\n}\n' }, 'Lights.Reading: v <- Lights.Readings.v max 5');
  isFolder('a function of the project given to a function of a library, which calls it through its parameter', { 'site.kav': 'import Lights from "lib"\n' + SR_PAGE([SR_FORM('save', 'Lights.Reading')]) + '@sqlite\ndatabase M {\n    table Mine {\n        @min(2)\n        v: text\n    }\n}\nfunction save(r: Lights.Reading) {\n    Lights.runLib(r: r, how: mine)\n}\nfunction mine(r: Lights.Reading) {\n    Mine.add(v: r.v)\n}\n',
    'lib/l.kav': LIBL + 'function runLib(r: Reading, how: function) {\n    how(r)\n}\n' }, 'Lights.Reading: v <- Mine.v min 2');
  // a function that hands itself on
  is('a function that hands itself on, and calls itself through the parameter', SRC('save', 'function save(lead: Lead) {\n    go(l: lead, how: go)\n}\nfunction go(l: Lead, how: function) {\n    People.add(l)\n    how(l)\n}\n'), PN);
  is('a function that hands on the shape and its own function again, through the parameter', SRC('save', 'function save(lead: Lead) {\n    go(l: lead, how: go)\n}\nfunction go(l: Lead, how: function) {\n    People.add(l)\n    how(l: l, how: how)\n}\n'), PN);
  is('two functions that hand each other on as values', SRC('save', 'function save(lead: Lead) {\n    ping(l: lead, how: pong)\n}\nfunction ping(l: Lead, how: function) {\n    A.add(l)\n    how(l: l, how: ping)\n}\nfunction pong(l: Lead, how: function) {\n    B.add(l)\n    how(l: l, how: pong)\n}\n', AB), 'Lead: name <- A.name min 3, B.name max 60');
  // the tests above write to the table by a direct call, so the call through the parameter adds nothing to them. Here the only road to the column is that call:
  // save gives the shape to boot, boot is given go as a value and calls it through the parameter (which hands go to itself), and nothing calls go by its name
  is('a function handed on to itself that gets the shape only through the call of the parameter that holds it: the only road to the column', SRC('save', 'function save(lead: Lead) {\n    boot(l: lead, how: go)\n}\nfunction boot(l: Lead, how: function) {\n    how(l: l, how: how)\n}\nfunction go(l: Lead, how: function) {\n    People.add(l)\n    how(l: l, how: how)\n}\n'), PN);
  // a name that is not a function, a function that has the name of a parameter, a parameter that has the name of a function
  is('a parameter that has the name of a function: the name is the parameter', SRC('save', 'function save(lead: Lead) {\n    run(l: lead, keep: keepA)\n}\nfunction run(l: Lead, keep: function) {\n    keep(l)\n}\n' + KEEPS + 'function keep(l: Lead) {\n    B.add(l)\n}\n', AB), 'Lead: name <- A.name min 3');
  is('a function that is not called holds nothing', SRC('save', 'function save(lead: Lead) {\n    run(l: lead, how: keep)\n}\nfunction run(l: Lead, how: function) {\n    "Do it in words."\n}\n' + KEEP), 'Lead: name <- nothing');
  is('a function given to a parameter that is not called through', SRC('save', 'function save(lead: Lead) {\n    pass(how: keep)\n}\nfunction pass(how: function) {\n    "Hold it."\n}\n' + KEEP), 'Lead: name <- nothing');
  is('a function that nothing hands the shape to is not followed', SRC('save', 'function save(lead: Lead) {\n    run(l: "x", how: keep)\n}\nfunction run(l: text, how: function) {\n    how(l)\n}\nfunction keep(l: text) {\n    People.add(name: l)\n}\n'), 'Lead: name <- nothing');

  // the second sentence of K137: a call through a parameter for which the tool found no function, with the shape or a field among its values
  const K2 = (v, p) => "'" + v + "' is handed to '" + p + "', a function that is given as a value, and the tool found no function that '" + p + "' holds here, so it cannot see which column the value reaches. Call the function by its name.";
  const K137 = (A) => said(A, 'K137');
  const one = (title, src, wantAt, wantMsg) => {
    const A = U(src), got = K137(A);
    ok(got.length === 1 && got[0].at === wantAt && got[0].msg === wantMsg, title + ' -> K137 on ' + wantAt + (got.length === 1 && got[0].at === wantAt && got[0].msg === wantMsg ? '' : '\n    GOT  ' + JSON.stringify(got)));
  };
  const NOFN = SRC('run', RUN);
  one('a callback that has a parameter of type function, which nothing gives a function to', NOFN, 'l', K2('l', 'how'));
  ok(errors(U(NOFN)).filter(e => !/^K137/.test(e)).length === 0, 'the source passes the other checks of stage 1: ' + errors(U(NOFN)).join(' | '));
  is('and the call reaches no column', NOFN, 'Lead: name <- nothing');
  one('a field of the shape handed to it', SRC('run', 'function run(l: Lead, how: function) {\n    how(l.name)\n}\n'), 'l.name', K2('l.name', 'how'));
  one('an optional parameter of type function that the call leaves out', SRC('save', 'function save(lead: Lead) {\n    run(l: lead)\n}\nfunction run(l: Lead, how: function?) {\n    how(l)\n}\n'), 'l', K2('l', 'how'));
  const TWOV = said(U(SRC('run', 'function run(l: Lead, how: function) {\n    how(l, l.name)\n}\n')), 'K137');
  ok(TWOV.length === 2 && TWOV[0].at === 'l' && TWOV[1].at === 'l.name' && TWOV[0].msg === K2('l', 'how') && TWOV[1].msg === K2('l.name', 'how'), 'two values that hold the shape or a field: one message at each of them, in the order of the line: ' + JSON.stringify(TWOV.map(x => x.at)));
  const TWICE = said(U(SRC('run', 'function run(l: Lead, how: function) {\n    how(l)\n    how(l)\n}\n')), 'K137');
  ok(TWICE.length === 2, 'two calls through the parameter: a message for the value of each: ' + TWICE.length);
  // when the tool finds a function, or the values hold nothing, there is nothing to say
  const none = (title, src) => { const got = K137(U(src)); ok(got.length === 0, title + (got.length ? '   GOT ' + JSON.stringify(got) : '')); };
  none('a call gives the parameter a function', SRC('save', 'function save(lead: Lead) {\n    run(l: lead, how: keep)\n}\n' + RUN + KEEP));
  none('the parameter has a default that names a function', SRC('run', 'function run(l: Lead, how: function = keep) {\n    how(l)\n}\n' + KEEP));
  none('the function is a callback, and another function gives it a function', SRC('run, save', 'function save(lead: Lead) {\n    run(l: lead, how: keep)\n}\n' + RUN + KEEP));
  none('the values that it is handed hold nothing: a text, a name that is nothing', SRC('run', 'function run(l: Lead, other: text, how: function) {\n    how("x")\n    how(other)\n    how(3)\n}\n'));
  none('a function that no form reaches', SRC('save', 'function save(lead: Lead) {\n    "Keep it."\n}\n' + RUN));
  const INN = 'data Inner {\n    v: text\n}\ndata Outer {\n    name: text\n    inner: Inner\n}\n';
  const OSRC = (line) => SR_PAGE([SR_FORM('run', 'Outer')]) + INN + 'function run(o: Outer, how: function) {\n    ' + line + '\n}\n';
  one('a field of a shape inside the shape handed to it', OSRC('how(o.inner.v)'), 'o.inner.v', K2('o.inner.v', 'how'));
  one('the collected shape itself handed to it', OSRC('how(o)'), 'o', K2('o', 'how'));
  none('the shape inside the shape alone is not in the list of the brief: a collected shape, or a field of it or of an inner shape', OSRC('how(o.inner)'));
}

console.log('\n=== 37-3 item 3: no overflow and no explosion (the walk does not call itself, and the number of roads does not matter)');
{
  // Each case goes through analyze, which is what kavana check and the IDE call: nothing is thrown, it answers in under ten seconds, and the reach is right.
  // The bound is there to show that the time does not explode (a walk that went down every road would take minutes), and not to measure it: on a busy
  // machine a case that takes a fifth of a second can take a few seconds, and it must not fail for that.
  const SLOW = 10000;
  const run = (title, src, check) => {
    let A = null, thrown = '', B = null;
    const t0 = Date.now();
    try { A = K.analyze({ 'a.kav': src }); } catch (e) { thrown = String(e && e.message).slice(0, 100); }
    const ms = Date.now() - t0;
    ok(!thrown, title + ': nothing is thrown' + (thrown ? ' (threw: ' + thrown + ')' : ''));
    ok(ms < SLOW, title + ': the answer comes in under ten seconds (' + ms + ' ms)');
    if (!A) { ok(false, title + ': no analysis, so no reach'); return { ms }; }
    let got = '', again = 0;
    const t1 = Date.now();
    try { B = K.shapeRules(A); got = B.map(srLine).join('\n'); } catch (e) { got = 'threw: ' + String(e && e.message).slice(0, 100); }
    again = Date.now() - t1;
    ok(again < SLOW, title + ': shapeRules alone answers in under ten seconds (' + again + ' ms)');
    check(A, B, got);
    return { ms };
  };
  const N = (n) => Array.from({ length: n }, (_, i) => i);
  const HEADT = (cbs, shape, shapeText) => SR_PAGE([SR_FORM(cbs, shape)]) + shapeText;
  // a chain of 5,000 functions, each hands the shape to the next, and the last one writes it
  const CHAIN = (n) => HEADT('f0', 'Lead', SR_LEAD) + '@sqlite\ndatabase D {\n    table T {\n        @max(9)\n        name: text\n    }\n}\n' + N(n).map(i => 'function f' + i + '(l: Lead) {\n    ' + (i + 1 < n ? 'f' + (i + 1) + '(l)' : 'T.add(l)') + '\n}\n').join('');
  const times = [];
  times.push(run('a chain of 5,000 functions that hand the shape on', CHAIN(5000), (A, B, got) => ok(got === 'Lead: name <- T.name max 9', 'the shape reaches the column that the last function writes it to: ' + got)).ms);
  // a chain of 5,000 functions that hand one field on
  const FCHAIN = (n) => HEADT('f0', 'Lead', SR_LEAD) + '@sqlite\ndatabase D {\n    table T {\n        @max(9)\n        name: text\n    }\n}\nfunction f0(l: Lead) {\n    f1(x: l.name)\n}\n' + N(n).slice(1).map(i => 'function f' + i + '(x: text) {\n    ' + (i + 1 < n ? 'f' + (i + 1) + '(x: x)' : 'T.add(name: x)') + '\n}\n').join('');
  times.push(run('a chain of 5,000 functions that hand one field on', FCHAIN(5000), (A, B, got) => ok(got === 'Lead: name <- T.name max 9', 'the field reaches the column that the last function writes it to: ' + got)).ms);
  // a chain that is given the function that it calls at its end, as a value: each function hands it on
  const VCHAIN = (n) => HEADT('save', 'Lead', SR_LEAD) + '@sqlite\ndatabase D {\n    table T {\n        @max(9)\n        name: text\n    }\n}\nfunction save(lead: Lead) {\n    g0(l: lead, how: keep)\n}\nfunction keep(l: Lead) {\n    T.add(l)\n}\n' + N(n).map(i => 'function g' + i + '(l: Lead, how: function) {\n    ' + (i + 1 < n ? 'g' + (i + 1) + '(l: l, how: how)' : 'how(l)') + '\n}\n').join('');
  times.push(run('a chain of 2,000 functions that hand a function on, and the last one calls it', VCHAIN(2000), (A, B, got) => ok(got === 'Lead: name <- T.name max 9', 'the shape reaches the column that the function at the end writes it to: ' + got)).ms);

  // one function that calls itself with eight values, in two changing orders: the values go round, and two of them are swapped
  const names = N(8).map(i => 'p' + i);
  const BIG = HEADT('save', 'Big', 'data Big {\n' + names.map(n => '    ' + n + ': text\n').join('') + '}\n') + '@sqlite\ndatabase D {\n    table T {\n' + names.map(n => '        @max(9)\n        ' + n + ': text\n').join('') + '    }\n}\n';
  const params = names.map(n => n + ': text').join(', ');
  const rot = names.map((n, i) => n + ': ' + names[(i + 1) % 8]).join(', ');
  const swp = names.map((n, i) => n + ': ' + (i === 0 ? names[1] : i === 1 ? names[0] : n)).join(', ');
  const SELF = BIG + 'function save(b: Big) {\n    f(' + names.map(n => n + ': b.' + n).join(', ') + ')\n}\nfunction f(' + params + ') {\n    f(' + rot + ')\n    f(' + swp + ')\n    T.add(' + names.map(n => n + ': ' + n).join(', ') + ')\n}\n';
  const allColumns = names.map(n => 'T.' + n + ' max 9').join(', ');
  times.push(run('one function that calls itself with eight values in two changing orders', SELF, (A, B, got) => {
    ok(got === 'Big: ' + names.map(n => n + ' <- ' + allColumns).join(' | '), 'every field reaches every column of the table, each once, in the order of the line that writes them: ' + got.slice(0, 150));
  }).ms);
  // the same in the check's form: seven values (proj-two of the check is the small case of it)
  // two functions that call each other with the values swapped
  const PAIRS = HEADT('save', 'Pair', 'data Pair {\n    a: text\n    b: text\n}\n') + '@sqlite\ndatabase D {\n    table T {\n        @max(9)\n        a: text\n        @max(9)\n        b: text\n    }\n}\nfunction save(p: Pair) {\n    ping(x: p.a, y: p.b)\n}\nfunction ping(x: text, y: text) {\n    T.add(a: x, b: y)\n    pong(x: y, y: x)\n}\nfunction pong(x: text, y: text) {\n    T.add(a: x, b: y)\n    ping(x: y, y: x)\n}\n';
  times.push(run('two functions that call each other with the values swapped', PAIRS, (A, B, got) => ok(got === 'Pair: a <- T.a max 9, T.b max 9 | b <- T.b max 9, T.a max 9', 'each of the two fields reaches both columns, the one that it is written to first: ' + got)).ms);
  // two functions with eight values. One of them calls the other with the values going round and with two of them swapped, and the other
  // hands them back as they are: the two orders can follow each other in any way, and every field reaches every column
  const same = names.map(n => n + ': ' + n).join(', ');
  const ROUND = BIG + 'function save(b: Big) {\n    a(' + names.map(n => n + ': b.' + n).join(', ') + ')\n}\nfunction a(' + params + ') {\n    T.add(' + same + ')\n    b(' + rot + ')\n    b(' + swp + ')\n}\nfunction b(' + params + ') {\n    a(' + same + ')\n}\n';
  const columnsOfField = (B, i) => B && B[0] ? B[0].fields[i].rules.map(r => r.column) : [];
  const everyColumn = names.map(n => 'T.' + n).sort().join(',');
  times.push(run('two functions that call each other, one with the values going round and swapped', ROUND, (A, B, got) => {
    ok(!!B && B[0].fields.length === 8 && N(8).every(i => columnsOfField(B, i).length === 8 && columnsOfField(B, i).slice().sort().join(',') === everyColumn), 'every field reaches the eight columns, each once: ' + (B && B[0] ? N(8).map(i => columnsOfField(B, i).length).join(',') : got));
  }).ms);
  // the same two functions where the values go round on one way and are swapped on the way back: the calls follow each other in one way only,
  // so the second value never leaves its column, and the other seven go round (a walk that joins what it should not would give every field every column)
  const ORBIT = BIG + 'function save(b: Big) {\n    a(' + names.map(n => n + ': b.' + n).join(', ') + ')\n}\nfunction a(' + params + ') {\n    T.add(' + same + ')\n    b(' + rot + ')\n}\nfunction b(' + params + ') {\n    a(' + swp + ')\n}\n';
  times.push(run('two functions that call each other, the values going round on the way there and swapped on the way back', ORBIT, (A, B, got) => {
    const seven = names.filter(n => n !== 'p1').map(n => 'T.' + n).sort().join(',');
    ok(!!B && B[0].fields.length === 8 && columnsOfField(B, 1).join(',') === 'T.p1' && [0, 2, 3, 4, 5, 6, 7].every(i => columnsOfField(B, i).length === 7 && columnsOfField(B, i).slice().sort().join(',') === seven), 'p1 reaches T.p1 only, and each of the other seven fields reaches the same seven columns, each once: ' + (B && B[0] ? N(8).map(i => columnsOfField(B, i).length).join(',') : got));
  }).ms);
  console.log('    (the times of the cases, in ms: ' + times.join(', ') + ')');
  // the answer is the same when the same source is analyzed again
  const twice = () => { try { return srText(K.analyze({ 'a.kav': SELF })); } catch (e) { return 'threw: ' + String(e && e.message).slice(0, 80); } };
  const first = twice();
  ok(!/^threw/.test(first) && first === twice(), 'the same source gives the same reach every time' + (/^threw/.test(first) ? ' (' + first + ')' : ''));
}

console.log('\n=== 37-3 item 4: a shape inside the shape, and K137 (its first sentence)');
{
  const U = (src) => K.analyze({ 'a.kav': src });
  const safe = (f) => { try { return f(); } catch (e) { return 'threw: ' + String(e && e.message).slice(0, 100); } };
  const reach = (A) => safe(() => srText(A));
  const said = (A) => A.order.reduce((l, f) => l.concat(A.files[f].diags.filter(d => d.code === 'K137').map(d => ({ file: f, at: A.files[f].text.slice(d.s, d.e), msg: d.msg, sev: d.sev }))), []);
  const others = (A) => A.order.reduce((l, f) => l.concat(A.files[f].diags.filter(d => d.sev === 'error' && d.code !== 'K137').map(d => d.code + ' ' + d.msg)), []);
  const MSG = (v, S, tc) => "'" + v + "' comes from a data shape inside " + S + ', the shape that the form collects, and this line writes it to ' + tc + ', which has rules. A form checks the fields of the shape that it collects, and no deeper. Make the value a field of ' + S + ' itself.';
  const DATA = 'data Inner {\n    v: text\n    w: text\n}\ndata Outer {\n    name: text\n    inner: Inner\n}\n';
  const TABLES = '@sqlite\ndatabase D {\n' +
    '    table Log {\n        @max(20)\n        who: text\n    }\n' +
    '    table Free {\n        who: text\n    }\n' +
    '    table Ruled {\n        v: text\n        @max(5)\n        w: text\n    }\n' +
    '    table Rules2 {\n        @max(3)\n        v: text\n        @max(5)\n        w: text\n    }\n' +
    '    table Plain {\n        v: text\n        w: text\n    }\n' +
    '    table Two {\n        @max(9)\n        a: text\n        @max(9)\n        b: text\n    }\n}\n';
  const fn = (name, params, ...lines) => 'function ' + name + '(' + params + ') {\n' + lines.map(l => '    ' + l + '\n').join('') + '}\n';
  const SRC = (cbs, funs, data, tables) => SR_PAGE([SR_FORM(cbs, 'Outer')]) + (data || DATA) + (tables || TABLES) + funs;
  // what the tool says: exactly these K137, each at this text of the source, and no other error
  const only = (title, src, want, reachWant) => {
    const A = safe(() => U(src));
    if (typeof A === 'string') { ok(false, title + ': ' + A); return; }
    const got = said(A), w = want.map(x => x[0] + ' => ' + x[1]), g = got.map(x => x.at + ' => ' + x.msg);
    ok(g.join('\n') === w.join('\n') && got.every(x => x.sev === 'error') && others(A).length === 0, title + (g.join('\n') === w.join('\n') && others(A).length === 0 ? '' : '\n    GOT  ' + g.join('\n         ') + (others(A).length ? '\n    other errors: ' + others(A).join(' | ') : '') + '\n    WANT ' + w.join('\n         ')));
    if (reachWant !== undefined) { const r = reach(A); ok(r === reachWant, title + ' -> the reach is ' + reachWant.split('\n').join(' / ') + (r === reachWant ? '' : '\n    GOT  ' + r.split('\n').join('\n         '))); }
  };
  const OUTER_NOTHING = 'Outer: name <- nothing | inner <- nothing';

  // a field of the inner shape, by name, to a column with rules: K137 at the value, and the form gets no rule
  only('a field of the inner shape, as a named value, to a column with rules', SRC('save', fn('save', 'o: Outer', 'Log.add(who: o.inner.v)')), [['o.inner.v', MSG('o.inner.v', 'Outer', 'Log.who')]], OUTER_NOTHING);
  only('and to a column with no rule: nothing is said', SRC('save', fn('save', 'o: Outer', 'Free.add(who: o.inner.v)')), [], OUTER_NOTHING);
  only('the field of the shape itself, to the same column: its rule reaches the form, and nothing is said', SRC('save', fn('save', 'o: Outer', 'Log.add(who: o.name)')), [], 'Outer: name <- Log.who max 20 | inner <- nothing');
  only('the field of the shape itself and a field of the inner shape in one line: only the second is said', SRC('save', fn('save', 'o: Outer', 'Two.add(a: o.name, b: o.inner.v)')), [['o.inner.v', MSG('o.inner.v', 'Outer', 'Two.b')]], 'Outer: name <- Two.a max 9 | inner <- nothing');
  only('two values of two lines: a message at each of them, in the order of the lines', SRC('save', fn('save', 'o: Outer', 'Log.add(who: o.inner.w)', 'Free.add(who: o.inner.v)', 'Log.add(who: o.inner.v)')), [['o.inner.w', MSG('o.inner.w', 'Outer', 'Log.who')], ['o.inner.v', MSG('o.inner.v', 'Outer', 'Log.who')]], OUTER_NOTHING);
  only('an inner shape that may be missing is a shape inside the shape as well', SRC('save', fn('save', 'o: Outer', 'Log.add(who: o.inner.v)'), DATA.replace('inner: Inner', 'inner: Inner?')), [['o.inner.v', MSG('o.inner.v', 'Outer', 'Log.who')]]);
  // the inner shape as the unnamed value of the line
  only('the inner shape as the unnamed value, to a table where one column of its fields has rules', SRC('save', fn('save', 'o: Outer', 'Ruled.add(o.inner)')), [['o.inner', MSG('o.inner', 'Outer', 'Ruled.w')]], OUTER_NOTHING);
  only('and to a table with no rule: nothing is said', SRC('save', fn('save', 'o: Outer', 'Plain.add(o.inner)')), [], OUTER_NOTHING);
  only('when two columns have rules the first one that a field is written to is named, and the message is given once', SRC('save', fn('save', 'o: Outer', 'Rules2.add(o.inner)')), [['o.inner', MSG('o.inner', 'Outer', 'Rules2.v')]]);
  // through a function: the parameter holds the inner shape, or a field of it
  only('through a function: the parameter holds the inner shape', SRC('save', fn('save', 'o: Outer', 'put(i: o.inner)') + fn('put', 'i: Inner', 'Ruled.add(i)')), [['i', MSG('i', 'Outer', 'Ruled.w')]], OUTER_NOTHING);
  only('through a function: the parameter holds a field of the inner shape', SRC('save', fn('save', 'o: Outer', 'put(x: o.inner.v)') + fn('put', 'x: text', 'Log.add(who: x)')), [['x', MSG('x', 'Outer', 'Log.who')]], OUTER_NOTHING);
  only('through a function: the field of the inner shape, taken from the inner shape that the parameter holds', SRC('save', fn('save', 'o: Outer', 'put(i: o.inner)') + fn('put', 'i: Inner', 'Log.add(who: i.w)')), [['i.w', MSG('i.w', 'Outer', 'Log.who')]], OUTER_NOTHING);
  only('through the function by place', SRC('save', fn('save', 'o: Outer', 'put(o.inner)') + fn('put', 'i: Inner', 'Ruled.add(i)')), [['i', MSG('i', 'Outer', 'Ruled.w')]], OUTER_NOTHING);
  only('through two functions, the inner shape and then a field of it', SRC('save', fn('save', 'o: Outer', 'mid(i: o.inner)') + fn('mid', 'i: Inner', 'leaf(x: i.v)') + fn('leaf', 'x: text', 'Log.add(who: x)')), [['x', MSG('x', 'Outer', 'Log.who')]], OUTER_NOTHING);
  only('a function that is given the inner shape and the shape in two parameters: each is followed for what it is', SRC('save', fn('save', 'o: Outer', 'both(a: o, b: o.inner)') + fn('both', 'a: Outer, b: Inner', 'Log.add(who: a.name)', 'Ruled.add(b)')), [['b', MSG('b', 'Outer', 'Ruled.w')]], 'Outer: name <- Log.who max 20 | inner <- nothing');
  // one value that is reached by two forms: once
  const TWOOUT = SR_PAGE([SR_FORM('save', 'Outer'), SR_FORM('save2', 'Outer2')]) + DATA + 'data Outer2 {\n    other: text\n    inner: Inner\n}\n' + TABLES + fn('save', 'o: Outer', 'put(i: o.inner)') + fn('save2', 'o: Outer2', 'put(i: o.inner)') + fn('put', 'i: Inner', 'Ruled.add(i)');
  only('a value that two forms reach by their inner shapes: one message for the value, and the first form is named', TWOOUT, [['i', MSG('i', 'Outer', 'Ruled.w')]], 'Outer: name <- nothing | inner <- nothing\nOuter2: other <- nothing | inner <- nothing');
  // two shapes deep
  const DEEP = 'data Deep {\n    w: text\n}\ndata Inner {\n    v: text\n    deep: Deep\n}\ndata Outer {\n    name: text\n    inner: Inner\n}\n';
  const DEEPTABLES = TABLES.replace(/\}\n$/, '    table Rules1 {\n        @max(5)\n        w: text\n    }\n}\n');
  only('two shapes deep: a field of the shape in the shape in the shape', SRC('save', fn('save', 'o: Outer', 'Log.add(who: o.inner.deep.w)'), DEEP, DEEPTABLES), [['o.inner.deep.w', MSG('o.inner.deep.w', 'Outer', 'Log.who')]], OUTER_NOTHING);
  only('two shapes deep: the innermost shape as the unnamed value', SRC('save', fn('save', 'o: Outer', 'Rules1.add(o.inner.deep)'), DEEP, DEEPTABLES), [['o.inner.deep', MSG('o.inner.deep', 'Outer', 'Rules1.w')]], OUTER_NOTHING);
  only('two shapes deep: the shape in the shape, and then the shape in that one, through two functions', SRC('save', fn('save', 'o: Outer', 'mid(i: o.inner)') + fn('mid', 'i: Inner', 'leaf(d: i.deep)') + fn('leaf', 'd: Deep', 'Rules1.add(d)'), DEEP, DEEPTABLES), [['d', MSG('d', 'Outer', 'Rules1.w')]], OUTER_NOTHING);
  only('two shapes deep, to a column with no rule: nothing is said', SRC('save', fn('save', 'o: Outer', 'Free.add(who: o.inner.deep.w)'), DEEP, DEEPTABLES), [], OUTER_NOTHING);
  // the inner shape that another form collects directly
  const BOTH = SR_PAGE([SR_FORM('save', 'Outer'), SR_FORM('saveInner', 'Inner')]) + DATA + TABLES + fn('save', 'o: Outer', 'Log.add(who: o.inner.v)') + fn('saveInner', 'i: Inner', 'Log.add(who: i.v)');
  only('the inner shape is also collected by a form of its own: that form gets its rule, and the road through the outer shape gets the message', BOTH, [['o.inner.v', MSG('o.inner.v', 'Outer', 'Log.who')]], 'Inner: v <- Log.who max 20 | w <- nothing\nOuter: name <- nothing | inner <- nothing');
  const COMMON = SR_PAGE([SR_FORM('save', 'Outer'), SR_FORM('saveInner', 'Inner')]) + DATA + TABLES + fn('save', 'o: Outer', 'common(x: o.inner.v)') + fn('saveInner', 'i: Inner', 'common(x: i.v)') + fn('common', 'x: text', 'Log.add(who: x)');
  only('one function that both forms hand a value to: the form of the inner shape gets the rule, and the one line gets one message for the road of the outer shape', COMMON, [['x', MSG('x', 'Outer', 'Log.who')]], 'Inner: v <- Log.who max 20 | w <- nothing\nOuter: name <- nothing | inner <- nothing');
  const COMMON2 = SR_PAGE([SR_FORM('saveInner', 'Inner'), SR_FORM('save', 'Outer')]) + DATA + TABLES + fn('save', 'o: Outer', 'common(x: o.inner.v)') + fn('saveInner', 'i: Inner', 'common(x: i.v)') + fn('common', 'x: text', 'Log.add(who: x)');
  only('the same, the form of the inner shape first', COMMON2, [['x', MSG('x', 'Outer', 'Log.who')]], 'Inner: v <- Log.who max 20 | w <- nothing\nOuter: name <- nothing | inner <- nothing');
  // the message stands in the file of the function that writes the value
  const FILES = { 'a.kav': SR_PAGE([SR_FORM('save', 'Outer')]) + DATA + TABLES + fn('save', 'o: Outer', 'put(x: o.inner.v)'), 'b.kav': fn('put', 'x: text', 'Log.add(who: x)') };
  const AF = safe(() => K.analyze(FILES)), gf = typeof AF === 'string' ? [] : said(AF);
  ok(gf.length === 1 && gf[0].file === 'b.kav' && gf[0].at === 'x' && gf[0].msg === MSG('x', 'Outer', 'Log.who'), 'the message stands in the file of the line that writes the value: ' + (typeof AF === 'string' ? AF : JSON.stringify(gf)));
  // it is an error of stage 1: the project does not build, and the catalog knows it
  const E1 = U(SRC('save', fn('save', 'o: Outer', 'Log.add(who: o.inner.v)')));
  ok(said(E1).length === 1 && said(E1)[0].sev === 'error' && K.MESSAGES.K137 && K.MESSAGES.K137.kinds === 'error', 'K137 is an error, and it is in the catalog');
  const ctl = said(U(SRC('save', fn('save', 'o: Outer', 'Log.add(who: o.name)', 'Free.add(who: o.inner.v)'))));
  ok(ctl.length === 0, 'a source with no road through the inner shape to a column with rules has no K137: ' + JSON.stringify(ctl));
  // a form that collects a shape with no shape inside: no message, whatever it writes
  const FLAT = said(U(SR_PAGE([SR_FORM('save')]) + SR_LEAD + SR_PEOPLE + 'function save(lead: Lead) {\n    People.add(lead)\n}\n'));
  ok(FLAT.length === 0, 'the form of the examples gives no K137: ' + JSON.stringify(FLAT));
  // the examples of the tool give none
  const SAMPLE_K137 = Object.keys(K.SAMPLES).filter(k => { const A = safe(() => K.analyzeFolder(K.SAMPLES[k].files)); return typeof A !== 'string' && said(A).length > 0; });
  ok(SAMPLE_K137.length === 0, 'none of the examples of the tool gives K137: ' + SAMPLE_K137.join(','));
}

console.log('\n=== 37-3 item 5: the 71 sources of the check, one table');
{
  // Each source has one table with rules and one form (or more), and a road from a field to a column. The table says what the tool must give:
  // the shapes in the order they come, for every field the columns it reaches in order, and for each column exactly its rules. The sources are
  // the check's own. 64 were right before this fix and give what they gave; 33 (a function as a value), 35 and 67 (the shape in two
  // parameters) were wrong and give what the check wanted; 31, 32, 52 and 65 have a stage-1 error of their own (K103) and give what the code gave.
  const safe = (f) => { try { return f(); } catch (e) { return 'threw: ' + String(e && e.message).slice(0, 100); } };
  const HEAD = '@vue @python @tailwind\nwebsite S {\n    page Home at "/" {\n';
  const TAIL = '    }\n}\n';
  const page = (forms) => HEAD + forms.map((f) => '        ' + f + '\n').join('') + TAIL;
  const F = (cbs, shape) => 'WebpartsCommon.Form(collects: ' + (shape || 'Lead') + ', callbacks: [' + cbs + '])';
  const LEAD = 'data Lead {\n    name: text\n    mail: email\n    note: text?\n}\n';
  const DB = [
    '@sqlite', 'database D {',
    '    table People {', '        @min(3) @max(40)', '        name: text', '        @max(100)', '        mail: email', '        @regex("^[a-z]{1,30}$")', '        note: text?', '    }',
    '    table Log {', '        @max(20)', '        who: text', '    }',
    '    table Notes {', '        @min(5)', '        body: text', '    }',
    '}', ''].join('\n');
  const fn = (name, params, ...lines) => 'function ' + name + '(' + params + ') {\n' + lines.map((l) => '    ' + l + '\n').join('') + '}\n';
  const EMAIL = '@provider("Resend")\nservice Email "Sends e-mail." {\n    setting apiKey: secret\n    function send(to: email, subject: text, body: text) {\n        human: "send one email",\n        intent: "Send one e-mail.",\n        agent: "One request to the provider."\n    }\n}\n';
  const PLAIN = 'name:People.name;mail:People.mail;note:People.note';
  const NOTHING = 'name:;mail:;note:';
  const PAIR = 'data Pair {\n    a: text\n    b: text\n}\n';
  const LETTERS = '@sqlite\ndatabase L {\n    table Letters {\n        @min(2)\n        a: text\n        @max(7)\n        b: text\n    }\n}\n';
  const LIBSRC = [
    'library Lights "A library."', 'data Reading {', '    v: text', '}',
    '@sqlite', 'database Store {', '    table Readings {', '        @max(5)', '        v: text', '    }', '}',
    'function keep(r: Reading) {', '    Readings.add(r)', '}',
    'function keepV(x: text) {', '    Readings.add(v: x)', '}', ''].join('\n');
  const STAFF = '@sqlite\ndatabase T {\n    table Staff {\n        @min(2)\n        name: text\n        @max(30)\n        role: text\n        photo: image?\n        @max(50)\n        bio: text?\n    }\n}\n';
  

  const S = [];
  const add = (title, src, want, opts) => S.push(Object.assign({ title, src, want }, opts || {}));
  const std = (cbs, funs, extra) => page([F(cbs)]) + LEAD + DB + (extra || '') + funs;

  add('01 straight, the whole shape', std('save', fn('save', 'lead: Lead', 'People.add(lead)')), { Lead: PLAIN });
  add('02 straight, named values from fields', std('save', fn('save', 'lead: Lead', 'People.add(name: lead.name, mail: lead.mail, note: lead.note)')), { Lead: PLAIN });
  add('03 through one function, the shape', std('save', fn('save', 'lead: Lead', 'keep(lead)') + fn('keep', 'l: Lead', 'People.add(l)')), { Lead: PLAIN });
  add('04 through three functions, the shape', std('save', fn('save', 'lead: Lead', 'k1(lead)') + fn('k1', 'a: Lead', 'k2(a)') + fn('k2', 'b: Lead', 'k3(b)') + fn('k3', 'c: Lead', 'People.add(c)')), { Lead: PLAIN });
  add('05 through one function, three fields as named values', std('save', fn('save', 'lead: Lead', 'keep(n: lead.name, m: lead.mail, t: lead.note)') + fn('keep', 'n: text, m: email, t: text?', 'People.add(name: n, mail: m, note: t)')), { Lead: PLAIN });
  add('06 through three functions, one field', std('save', fn('save', 'lead: Lead', 'p1(x: lead.name)') + fn('p1', 'x: text', 'p2(y: x)') + fn('p2', 'y: text', 'p3(z: y)') + fn('p3', 'z: text', 'People.add(name: z, mail: "a@b.co")')), { Lead: 'name:People.name;mail:;note:' });
  add('07 a renamed parameter of the callback', std('save', fn('save', 'person: Lead', 'People.add(person)')), { Lead: PLAIN });
  add('08 a renamed parameter of the callee', std('save', fn('save', 'lead: Lead', 'keep(who: lead)') + fn('keep', 'who: Lead', 'People.add(who)')), { Lead: PLAIN });
  add('09 two fields swapped in the add line', page([F('save', 'Pair')]) + PAIR + LETTERS + fn('save', 'p: Pair', 'Letters.add(a: p.b, b: p.a)'), { Pair: 'a:Letters.b;b:Letters.a' });
  add('10 two fields swapped through a function, by name', page([F('save', 'Pair')]) + PAIR + LETTERS + fn('save', 'p: Pair', 'swap(first: p.b, second: p.a)') + fn('swap', 'first: text, second: text', 'Letters.add(a: first, b: second)'), { Pair: 'a:Letters.b;b:Letters.a' });
  add('11 two fields swapped through a function, by place', page([F('save', 'Pair')]) + PAIR + LETTERS + fn('save', 'p: Pair', 'swap(p.b, p.a)') + fn('swap', 'first: text, second: text', 'Letters.add(a: first, b: second)'), { Pair: 'a:Letters.b;b:Letters.a' });
  add('12 swapped, the names given in the other order', page([F('save', 'Pair')]) + PAIR + LETTERS + fn('save', 'p: Pair', 'swap(second: p.a, first: p.b)') + fn('swap', 'first: text, second: text', 'Letters.add(a: first, b: second)'), { Pair: 'a:Letters.b;b:Letters.a' });
  add('13 one field written to two tables', std('save', fn('save', 'lead: Lead', 'People.add(lead)', 'Log.add(who: lead.name)')), { Lead: 'name:People.name,Log.who;mail:People.mail;note:People.note' });
  add('14 a column reached in one callback and not in the other', std('save, other', fn('save', 'lead: Lead', 'People.add(lead)') + fn('other', 'lead: Lead', 'Log.add(who: "x")')), { Lead: PLAIN });
  add('15 the other callback reaches a column that the first does not', std('first, second', fn('first', 'lead: Lead', 'Log.add(who: lead.name)') + fn('second', 'lead: Lead', 'People.add(lead)')), { Lead: 'name:Log.who,People.name;mail:People.mail;note:People.note' });
  add('16 a function that calls itself, the shape', std('save', fn('save', 'lead: Lead', 'People.add(lead)', 'save(lead)')), { Lead: PLAIN });
  add('17 a function that calls itself, a field', std('save', fn('save', 'lead: Lead', 'go(x: lead.name)') + fn('go', 'x: text', 'People.add(name: x, mail: "a@b.co")', 'go(x: x)')), { Lead: 'name:People.name;mail:;note:' });
  add('18 two functions that call each other, the shape', std('a', fn('a', 'lead: Lead', 'b(lead)') + fn('b', 'lead: Lead', 'People.add(lead)', 'a(lead)')), { Lead: PLAIN });
  add('19 two functions that call each other, a field', std('save', fn('save', 'lead: Lead', 'c(x: lead.name)') + fn('c', 'x: text', 'People.add(name: x, mail: "a@b.co")', 'd(x: x)') + fn('d', 'x: text', 'c(x: x)')), { Lead: 'name:People.name;mail:;note:' });
  add('20 a constant and not a field', std('save', fn('save', 'lead: Lead', 'People.add(name: "Noa", mail: "a@b.co")')), { Lead: NOTHING });
  add('21 a list built from two fields', std('save', fn('save', 'lead: Lead', 'keep(parts: [lead.name, lead.mail])') + fn('keep', 'parts: text[]', 'Notes.add(body: "constant")')), { Lead: NOTHING });
  add('22 a described value that mentions a field', std('save', fn('save', 'lead: Lead', 'People.add(name: { human: "the name, tidied", intent: "The name {lead.name} with no extra spaces.", agent: "Trim it." }, mail: lead.mail)')), { Lead: 'name:;mail:People.mail;note:' });
  add('23 a line in words', std('save', fn('save', 'lead: Lead', '"Keep the lead in the people table."')), { Lead: NOTHING });
  add('24 a call to a service', std('save', fn('save', 'lead: Lead', 'Email.send(to: lead.mail, subject: "Hi", body: lead.name)'), EMAIL), { Lead: NOTHING });
  add('25 a function of a library, the shape of the library', null, { 'Lights.Reading': 'v:Lights.Readings.v' }, { files: { 'site.kav': 'import Lights from "lib"\n' + page([F('save', 'Lights.Reading')]) + fn('save', 'r: Lights.Reading', 'Lights.keep(r)'), 'lib/l.kav': LIBSRC } });
  add('26 a function of a library, a field handed to it', null, { Lead2: 'v:Lights.Readings.v' }, { files: { 'site.kav': 'import Lights from "lib"\n' + page([F('save', 'Lead2')]) + 'data Lead2 {\n    v: text\n}\n' + fn('save', 'l: Lead2', 'Lights.keepV(x: l.v)'), 'lib/l.kav': LIBSRC } });
  add('27 a ready-made data shape', page([F('save', 'WebpartsCommon.Person')]) + STAFF + fn('save', 'p: WebpartsCommon.Person', 'Staff.add(p)'), { 'WebpartsCommon.Person': 'name:Staff.name;role:Staff.role;photo:Staff.photo;bio:Staff.bio' });
  add('28 a form in a webpart', page(['Box()']) + 'webpart Box() {\n    ' + F('save') + '\n}\n' + LEAD + DB + fn('save', 'lead: Lead', 'People.add(lead)'), { Lead: PLAIN });
  add('29 a form in a page, and a page under another path', page([F('save')]) + LEAD + DB + fn('save', 'lead: Lead', 'People.add(lead)'), { Lead: PLAIN });
  add('30 two forms, one shape, different callbacks', page([F('a'), F('b')]) + LEAD + DB + fn('a', 'lead: Lead', 'People.add(lead)') + fn('b', 'lead: Lead', 'Log.add(who: lead.name)'), { Lead: 'name:People.name,Log.who;mail:People.mail;note:People.note' });
  add('31 callbacks that the webpart gets as a value', page(['Box(cbs: [save])']) + 'webpart Box(cbs: function[]) {\n    WebpartsCommon.Form(collects: Lead, callbacks: cbs)\n}\n' + LEAD + DB + fn('save', 'lead: Lead', 'People.add(lead)'), { Lead: NOTHING }, { note: 'the callbacks are a value: K103 says a name is not a list, and no callback is known' });
  add('32 callbacks in a var', page(['WebpartsCommon.Form(collects: Lead, callbacks: handlers)']) + 'var handlers: function[] = [save]\n' + LEAD + DB + fn('save', 'lead: Lead', 'People.add(lead)'), { Lead: NOTHING }, { note: 'the callbacks are a var: K103 says a name is not a list, and no callback is known' });
  add('33 a function handed as a value and called through its parameter', std('save', fn('save', 'lead: Lead', 'run(l: lead, how: keep)') + fn('run', 'l: Lead, how: function', 'how(l)') + fn('keep', 'l: Lead', 'People.add(l)')), { Lead: PLAIN });
  add('34 a field of a nested shape', page([F('save', 'Outer')]) + 'data Inner {\n    v: text\n}\ndata Outer {\n    name: text\n    inner: Inner\n}\n' + DB + fn('save', 'o: Outer', 'Log.add(who: o.inner.v)', 'People.add(name: o.name, mail: "a@b.co")'), { Outer: 'name:People.name;inner:' }, { k137: ['o.inner.v'] });
  add('35 the shape in two parameters of one function', std('save', fn('save', 'lead: Lead', 'both(a: lead, b: lead)') + fn('both', 'a: Lead, b: Lead', 'People.add(a)', 'Notes.add(body: b.name)')), { Lead: 'name:People.name,Notes.body;mail:People.mail;note:People.note' });
  add('36 the order of reaching is depth first', std('first, second', fn('first', 'lead: Lead', 'inner(lead)', 'People.add(lead)') + fn('inner', 'l: Lead', 'Log.add(who: l.name)') + fn('second', 'lead: Lead', 'Notes.add(body: lead.name)')), { Lead: 'name:Log.who,People.name,Notes.body;mail:People.mail;note:People.note' });
  add('37 the shape given by place to a function that takes it second', std('save', fn('save', 'lead: Lead', 'keep("tag", lead)') + fn('keep', 'tag: text, l: Lead', 'People.add(l)')), { Lead: PLAIN });
  add('38 the shape given by name, out of order', std('save', fn('save', 'lead: Lead', 'keep(l: lead, tag: "x")') + fn('keep', 'tag: text, l: Lead', 'People.add(l)')), { Lead: PLAIN });
  add('39 a value by place and then one by name', std('save', fn('save', 'lead: Lead', 'keep(lead, tag: "x")') + fn('keep', 'l: Lead, tag: text', 'People.add(l)')), { Lead: PLAIN });
  add('40 a parameter that has the name of the shape parameter of the caller', std('save', fn('save', 'lead: Lead', 'keep(lead: lead.name)') + fn('keep', 'lead: text', 'People.add(name: lead, mail: "a@b.co")')), { Lead: 'name:People.name;mail:;note:' });
  add('41 the whole shape and a constant for one column', std('save', fn('save', 'lead: Lead', 'People.add(lead, name: "Noa")')), { Lead: PLAIN }, { note: 'the constant takes the place of the name: is Lead.name still written?' });
  add('42 a callback that takes a list of the shape', std('save', fn('save', 'leads: Lead[]', 'Log.add(who: "x")')), { Lead: NOTHING });
  add('43 a callback whose first value is another shape', std('save', fn('save', 'o: Other', 'People.add(name: o.name, mail: "a@b.co")'), 'data Other {\n    name: text\n}\n'), { Lead: NOTHING });
  add('44 one function used by the callbacks of two forms with two shapes', page([F('a'), F('b', 'Other')]) + LEAD + 'data Other {\n    name: text\n}\n' + DB + fn('a', 'lead: Lead', 'keep(x: lead.name)') + fn('b', 'o: Other', 'keep(x: o.name)') + fn('keep', 'x: text', 'Log.add(who: x)'), { Lead: 'name:Log.who;mail:;note:', Other: 'name:Log.who' });
  add('45 two databases', page([F('save')]) + LEAD + DB + '@sqlite\ndatabase E {\n    table Archive {\n        @max(9)\n        name: text\n    }\n}\n' + fn('save', 'lead: Lead', 'People.add(lead)', 'Archive.add(name: lead.name)'), { Lead: 'name:People.name,Archive.name;mail:People.mail;note:People.note' });
  add('46 one field to two columns of one table', std('save', fn('save', 'lead: Lead', 'People.add(name: lead.name, note: lead.name, mail: lead.mail)')), { Lead: 'name:People.name,People.note;mail:People.mail;note:' });
  add('47 a form in a webpart of a library', null, { 'Lights.Reading': 'v:Lights.Readings.v' }, { files: { 'site.kav': 'import Lights from "lib"\n' + page(['Lights.Box()']), 'lib/l.kav': LIBSRC + 'webpart Box() {\n    WebpartsCommon.Form(collects: Reading, callbacks: [keep])\n}\n' } });
  add('48 a callback that is a function of a service', std('Email.send', '', EMAIL), { Lead: NOTHING });
  add('49 a callback named twice', std('save, save', fn('save', 'lead: Lead', 'People.add(lead)')), { Lead: PLAIN });
  add('50 two callbacks, the second calls the first', std('a, b', fn('a', 'lead: Lead', 'People.add(lead)') + fn('b', 'lead: Lead', 'a(lead)', 'Log.add(who: lead.name)')), { Lead: 'name:People.name,Log.who;mail:People.mail;note:People.note' });
  add('51 the same table written twice in two different ways', std('save', fn('save', 'lead: Lead', 'People.add(lead)', 'People.add(name: lead.name, mail: lead.mail)')), { Lead: PLAIN });
  add('52 the shape handed to a function that takes another shape', std('save', fn('save', 'lead: Lead', 'keep(lead)') + fn('keep', 'o: Other', 'Log.add(who: o.name)'), 'data Other {\n    name: text\n}\n'), { Lead: 'name:Log.who;mail:;note:' }, { note: 'K103 says that keep takes Other and not Lead; the reach goes by the names of the fields, as it did' });
  add('53 a field handed on twice to the same function, in two parameters', std('save', fn('save', 'lead: Lead', 'two(a: lead.name, b: lead.name)') + fn('two', 'a: text, b: text', 'Log.add(who: a)', 'Notes.add(body: b)')), { Lead: 'name:Log.who,Notes.body;mail:;note:' });
  add('54 the shape under a name that a table or a function also has', std('save', fn('save', 'People: Lead', 'Log.add(who: "x")', 'keep(People)') + fn('keep', 'Log: Lead', 'Notes.add(body: Log.name)')), { Lead: 'name:Notes.body;mail:;note:' });
  add('55 the same function called twice with two different fields', std('save', fn('save', 'lead: Lead', 'keep(x: lead.name)', 'keep(x: lead.mail)') + fn('keep', 'x: text', 'Log.add(who: x)')), { Lead: 'name:Log.who;mail:Log.who;note:' });
  add('56 a form in the layout of the website', '@vue @python @tailwind\nwebsite S {\n    layout {\n        ' + F('save') + '\n        body\n    }\n    page Home at "/" {\n        WebpartsCommon.Hero(title: "Hi")\n    }\n}\n' + LEAD + DB + fn('save', 'lead: Lead', 'People.add(lead)'), { Lead: PLAIN });
  add('57 a form named with var in a page', '@vue @python @tailwind\nwebsite S {\n    page Home at "/" {\n        var f = ' + F('save') + '\n    }\n}\n' + LEAD + DB + fn('save', 'lead: Lead', 'People.add(lead)'), { Lead: PLAIN });
  add('58 a webpart with a value that wraps the form', page(['Box(title: "Hi")']) + 'webpart Box(title: text) {\n    WebpartsCommon.Form(title: title, collects: Lead, callbacks: [save])\n}\n' + LEAD + DB + fn('save', 'lead: Lead', 'People.add(lead)'), { Lead: PLAIN });
  add('59 the shape to one parameter and a field of it to another', std('save', fn('save', 'lead: Lead', 'mix(a: lead, x: lead.mail)') + fn('mix', 'a: Lead, x: text', 'People.add(a)', 'Log.add(who: x)')), { Lead: 'name:People.name;mail:People.mail,Log.who;note:People.note' });
  add('60 the shape handed on, then one field of it handed on again', std('save', fn('save', 'lead: Lead', 'mid(m: lead)') + fn('mid', 'm: Lead', 'leaf(x: m.name)') + fn('leaf', 'x: text', 'Log.add(who: x)')), { Lead: 'name:Log.who;mail:;note:' });
  add('61 a function that is not a callback and writes the shape', std('save', fn('save', 'lead: Lead', 'Log.add(who: lead.name)') + fn('stray', 'lead: Lead', 'People.add(lead)')), { Lead: 'name:Log.who;mail:;note:' });
  add('62 a callback shared by two forms of the same shape', page([F('save'), F('save')]) + LEAD + DB + fn('save', 'lead: Lead', 'People.add(lead)'), { Lead: PLAIN });
  add('63 a form in the layout and another in a page', '@vue @python @tailwind\nwebsite S {\n    layout {\n        ' + F('a') + '\n        body\n    }\n    page Home at "/" {\n        ' + F('b') + '\n    }\n}\n' + LEAD + DB + fn('a', 'lead: Lead', 'Log.add(who: lead.name)') + fn('b', 'lead: Lead', 'People.add(lead)'), { Lead: 'name:Log.who,People.name;mail:People.mail;note:People.note' });
  add('64 a shape of a library, collected by a form of the project, written to a table of the project', null, { 'Lights.Reading': 'v:Mine.v' }, { files: { 'site.kav': 'import Lights from "lib"\n' + page([F('save', 'Lights.Reading')]) + '@sqlite\ndatabase M {\n    table Mine {\n        @min(2)\n        v: text\n    }\n}\n' + fn('save', 'r: Lights.Reading', 'Mine.add(r)'), 'lib/l.kav': LIBSRC } });
  add('65 a field handed to a function of a library that takes a shape of the library', null, { Lead2: 'v:Lights.Readings.v' }, { note: 'K103 says that keep takes Lights.Reading and not Lead2; the reach goes by the names of the fields, as it did', files: { 'site.kav': 'import Lights from "lib"\n' + page([F('save', 'Lead2')]) + 'data Lead2 {\n    v: text\n}\n' + fn('save', 'l: Lead2', 'Lights.keep(l)'), 'lib/l.kav': LIBSRC } });
  add('66 the callee has the shape and its own field with the same name', std('save', fn('save', 'lead: Lead', 'keep(name: lead.name, who: lead)') + fn('keep', 'name: text, who: Lead', 'Log.add(who: name)', 'People.add(who)')), { Lead: 'name:Log.who,People.name;mail:People.mail;note:People.note' });
  add('67 the whole shape given twice to two parameters, and the second one is the one that writes', std('save', fn('save', 'lead: Lead', 'both(a: lead, b: lead)') + fn('both', 'a: Lead, b: Lead', 'Notes.add(body: a.name)', 'People.add(b)')), { Lead: 'name:Notes.body,People.name;mail:People.mail;note:People.note' });
  add('68 a function that gets the shape twice through two calls, one parameter each', std('save', fn('save', 'lead: Lead', 'both(a: lead)', 'both(b: lead)') + fn('both', 'a: Lead?, b: Lead?', 'Log.add(who: "x")')), { Lead: NOTHING });
  add('69 a function of the project writes straight to a table of a library', null, { Lead2: 'v:Lights.Readings.v' }, { files: { 'site.kav': 'import Lights from "lib"\n' + page([F('save', 'Lead2')]) + 'data Lead2 {\n    v: text\n}\n' + fn('save', 'l: Lead2', 'Lights.Readings.add(v: l.v)'), 'lib/l.kav': LIBSRC } });
  add('70 a library function that hands a field to another library function', null, { Lights2: 'v:Lights.Readings.v' }, { files: { 'site.kav': 'import Lights from "lib"\n' + page([F('save', 'Lights2')]) + 'data Lights2 {\n    v: text\n}\n' + fn('save', 'l: Lights2', 'Lights.relay(y: l.v)'), 'lib/l.kav': LIBSRC + 'function relay(y: text) {\n    keepV(x: y)\n}\n' } });
  add('71 a callback of a library that hands the shape of the library to a second library function', null, { 'Lights.Reading': 'v:Lights.Readings.v' }, { files: { 'site.kav': 'import Lights from "lib"\n' + page([F('Lights.outer', 'Lights.Reading')]), 'lib/l.kav': LIBSRC + 'function outer(r: Reading) {\n    keep(r)\n}\n' } });

  const compactOf = (A) => K.shapeRules(A).map((s) => s.name + ' { ' + s.fields.map((f) => f.name + ':' + [...new Set(f.rules.map((r) => r.column))].join(',')).join('; ') + ' }');
  const colRules = (A, col) => {
    const [t, c] = [col.slice(0, col.lastIndexOf('.')), col.slice(col.lastIndexOf('.') + 1)];
    const tt = K.tableRules(A).find((x) => x.name === t); const cc = tt && tt.columns.find((x) => x.name === c);
    return cc ? cc.rules.map((r) => Object.assign({}, r, { column: col })) : null;
  };
  const k137Of = (A) => A.order.reduce((l, f) => l.concat(A.files[f].diags.filter((d) => d.code === 'K137').map((d) => A.files[f].text.slice(d.s, d.e))), []);
  let n = 0;
  for (const sc of S) {
    n++;
    const A = safe(() => sc.files ? K.analyzeFolder(sc.files) : K.analyze({ 'a.kav': sc.src }));
    if (typeof A === 'string') { ok(false, sc.title + ': analyze ' + A); continue; }
    const got = safe(() => K.shapeRules(A));
    if (typeof got === 'string') { ok(false, sc.title + ': shapeRules ' + got); continue; }
    const problems = [];
    const wantShapes = Object.keys(sc.want);
    if (JSON.stringify(got.map((s) => s.name)) !== JSON.stringify(wantShapes)) problems.push('shapes: got ' + got.map((s) => s.name).join(',') + ' want ' + wantShapes.join(','));
    for (const s of got) {
      const w = sc.want[s.name]; if (w === undefined) continue;
      const wf = []; w.split(';').forEach((p) => { const i = p.indexOf(':'); wf.push([p.slice(0, i), p.slice(i + 1) ? p.slice(i + 1).split(',') : []]); });
      if (JSON.stringify(s.fields.map((f) => f.name)) !== JSON.stringify(wf.map((x) => x[0]))) { problems.push(s.name + ': fields got ' + s.fields.map((f) => f.name).join(',') + ' want ' + wf.map((x) => x[0]).join(',')); continue; }
      s.fields.forEach((f, i) => {
        let want = []; let missing = false;
        wf[i][1].forEach((c) => { const r = colRules(A, c); if (!r) missing = true; else want = want.concat(r); });
        const gotCols = [...new Set(f.rules.map((r) => r.column))];
        if (missing) problems.push('a wanted column does not exist for ' + s.name + '.' + f.name);
        else if (JSON.stringify(f.rules) !== JSON.stringify(want)) problems.push(s.name + '.' + f.name + ': got [' + gotCols.join(',') + '] want [' + wf[i][1].join(',') + ']' + (JSON.stringify(gotCols) === JSON.stringify(wf[i][1]) ? ' (same columns, other rules)' : ''));
      });
    }
    const k137 = k137Of(A), wantK137 = sc.k137 || [];
    if (JSON.stringify(k137) !== JSON.stringify(wantK137)) problems.push('K137 at [' + k137.join(',') + '] want [' + wantK137.join(',') + ']');
    ok(problems.length === 0, sc.title + (problems.length ? '   ' + problems.join(' | ') + '   (got ' + compactOf(A).join(' || ') + ')' : ''));
  }
  ok(n === 71, 'the table holds the 71 sources of the check: ' + n);
}

console.log('\n=== 37-3: nothing throws on a half-written source with function values, shapes inside shapes and calls that circle');
{
  const DATA = 'data Inner {\n    v: text\n    w: text\n}\ndata Outer {\n    name: text\n    inner: Inner\n}\n';
  const DB = '@sqlite\ndatabase D {\n    table Log {\n        @max(20)\n        who: text\n    }\n    table Ruled {\n        v: text\n        @max(5)\n        w: text\n    }\n}\n';
  const ALL = SR_PAGE([SR_FORM('save, other', 'Outer')]) + DATA + DB +
    'function save(o: Outer) {\n    run(l: o, how: keep, i: o.inner)\n    go(x: o.inner.v, y: o)\n}\n' +
    'function other(o: Outer, how: function) {\n    how(o, o.inner)\n    run(l: o, how: how, i: o.inner)\n}\n' +
    'function run(l: Outer, how: function = keep, i: Inner) {\n    how(l)\n    Ruled.add(i)\n    run(l: l, how: how, i: i)\n}\n' +
    'function keep(l: Outer) {\n    Log.add(who: l.inner.v)\n    save(l)\n}\n' +
    'function go(x: text, y: Outer) {\n    Log.add(who: x)\n    go(x: x, y: y)\n}\n';
  let n = 0, bad = '';
  for (let i = 0; i <= ALL.length && !bad; i++) {
    try {
      const A = K.analyze({ 'a.kav': ALL.slice(0, i) });
      K.shapeRules(A); K.rulesFileText(A); K.hasServerSide(A); K.entryPoints(A); K.entryPointsText(A); K.tableRules(A);
      A.units.forEach(u => K.briefFor(u, A, null));
      n++;
    } catch (e) { bad = 'prefix ' + i + ': ' + e.stack.split('\n').slice(0, 3).join(' | '); }
  }
  ok(!bad, 'every prefix of such a source (' + n + ') is analyzed, and its reach, its file of rules and its briefs are made, without throwing' + (bad ? ': ' + bad : ''));
  // the whole source: it is a source that the tool reads to the end, and it names the one value that cannot hold its rules
  const A = K.analyze({ 'a.kav': ALL });
  const k = A.files['a.kav'].diags.filter(d => d.code === 'K137').map(d => ALL.slice(d.s, d.e));
  ok(k.includes('l.inner.v') && k.includes('i'), 'the whole of it: K137 at the field of the inner shape and at the inner shape that the table takes: ' + k.join(' | '));
}

console.log('\n=== 37-3: the same in libraries (a shape of a library with a shape inside it, a function of a library with a default that names a function)');
{
  const safe = (f) => { try { return f(); } catch (e) { return 'threw: ' + String(e && e.message).slice(0, 100); } };
  const said = (A) => A.order.reduce((l, f) => l.concat(A.files[f].diags.filter(d => d.code === 'K137').map(d => ({ file: f, at: A.files[f].text.slice(d.s, d.e), msg: d.msg }))), []);
  const MSG = (v, S, tc) => "'" + v + "' comes from a data shape inside " + S + ', the shape that the form collects, and this line writes it to ' + tc + ', which has rules. A form checks the fields of the shape that it collects, and no deeper. Make the value a field of ' + S + ' itself.';
  const READINGS = '@sqlite\ndatabase Store {\n    table Readings {\n        @max(5)\n        v: text\n    }\n}\n';
  // the form collects a shape of a library, and a field of the shape inside it goes to a table of the library
  const INLIB = 'library Lights "A library."\ndata Inner {\n    v: text\n}\ndata Reading {\n    name: text\n    inner: Inner\n}\n' + READINGS;
  const SITE = (body) => 'import Lights from "lib"\n' + SR_PAGE([SR_FORM('save', 'Lights.Reading')]) + body;
  const A1 = safe(() => K.analyzeFolder({ 'site.kav': SITE('function save(r: Lights.Reading) {\n    Lights.Readings.add(v: r.inner.v)\n}\n'), 'lib/l.kav': INLIB }));
  const g1 = typeof A1 === 'string' ? [] : said(A1);
  ok(g1.length === 1 && g1[0].file === 'site.kav' && g1[0].at === 'r.inner.v' && g1[0].msg === MSG('r.inner.v', 'Lights.Reading', 'Lights.Readings.v'), 'a shape of a library with a shape inside it: the shape is named with its library, and the table too: ' + (typeof A1 === 'string' ? A1 : JSON.stringify(g1)));
  ok(typeof A1 !== 'string' && srText(A1) === 'Lights.Reading: name <- nothing | inner <- nothing', 'and the form gets no rule from it: ' + (typeof A1 === 'string' ? A1 : srText(A1)));
  // a function of the library writes the value: the message stands in the file of that function, and names the shape of the project
  const OUTER = 'data Inner {\n    v: text\n}\ndata Outer {\n    name: text\n    inner: Inner\n}\n';
  const PUT = 'library Lights "A library."\n' + READINGS + 'function put(x: text) {\n    Readings.add(v: x)\n}\n';
  const A2 = safe(() => K.analyzeFolder({ 'site.kav': 'import Lights from "lib"\n' + SR_PAGE([SR_FORM('save', 'Outer')]) + OUTER + 'function save(o: Outer) {\n    Lights.put(x: o.inner.v)\n}\n', 'lib/l.kav': PUT }));
  const g2 = typeof A2 === 'string' ? [] : said(A2);
  ok(g2.length === 1 && g2[0].file === 'lib/l.kav' && g2[0].at === 'x' && g2[0].msg === MSG('x', 'Outer', 'Lights.Readings.v'), 'a function of a library writes the value: the message stands in the file of the library, at the value: ' + (typeof A2 === 'string' ? A2 : JSON.stringify(g2)));
  // a function of a library whose parameter of type function has a default that names a function of the same library
  const DEF = 'library Lights "A library."\ndata Reading {\n    v: text\n}\n' + READINGS + 'function keep(r: Reading) {\n    Readings.add(r)\n}\nfunction runLib(r: Reading, how: function = keep) {\n    how(r)\n}\n';
  const A3 = safe(() => K.analyzeFolder({ 'site.kav': SITE('function save(r: Lights.Reading) {\n    Lights.runLib(r: r)\n}\n'), 'lib/l.kav': DEF }));
  ok(typeof A3 !== 'string' && srText(A3) === 'Lights.Reading: v <- Lights.Readings.v max 5', 'a default that names a function of the library: it is found in the scope of the library: ' + (typeof A3 === 'string' ? A3 : srText(A3)));
  // a callback that has a default function of its own
  const CB = SR_PAGE([SR_FORM('run')]) + SR_LEAD + SR_PEOPLE + 'function run(l: Lead, how: function = keep) {\n    how(l)\n}\nfunction keep(l: Lead) {\n    People.add(l)\n}\n';
  srIs('a callback whose own parameter of type function has a default: the callback is followed through it', K.analyze({ 'a.kav': CB }), 'Lead: name <- People.name min 3');
  rcNone('and no K137 is said for it', CB, /^K137$/);
}
// <<< decision 37: the rules of a column

// >>> decision 38: @scanForInjects is a rule in words whose sentence is built into the language
const SCAN_TEXT = 'Refuse a value that could attack what this column feeds: a query, a page, an e-mail, a model. For example SQL injection and prompt injection.';
const SCAN_WAITS = (c) => 'Waiting for review: the scan of the column ' + c + ' has no intent yet. The agent writes it in stage 2. You can also write it yourself.';
const SCAN_OWN = 'The sentence of @scanForInjects is built into the language, so it takes no words of yours. Write @scanForInjects alone: the review writes its intent line. For a rule in your own words use @secCol.';
const SCAN_ABOVE_DB = 'Above a database @scanForInjects takes no value. The intent line of each column stands above that column.';
// the descriptions that wait, as the review lists them: the place and what it is
const scanWaiting = (A) => K.pendingDescriptions(A).map(d => d.address + ' (' + d.what + ')');
const scanReady = (A) => K.reviewedDescriptions(A, null, true).filter(d => /\/scan:/.test(d.address));

console.log('\n=== decision 38: the sentence, and the decorator');
{
  ok(K.SCAN_SENTENCE === SCAN_TEXT, 'the sentence of every scan is built into the language, letter for letter: ' + K.SCAN_SENTENCE);
  const s = K.DECORATORS.scanForInjects;
  ok(!!s && s.target === 'column' && s.also.join() === 'database' && s.role === null && s.rule === true && s.label === 'scan for injections' && s.arg === undefined,
    'the decorator still belongs above a column and above a database, is a rule, and has no kind of value of its own: ' + JSON.stringify(s));
  ok(!!s && s.doc === 'A scan for injections: a rule in words whose sentence is built into the language. The review writes what is allowed or refused for this column, and a builder builds that check, once. Above a database it covers every text column.',
    'its sentence in the catalog says that it is a rule in words');
}

console.log('\n=== decision 38: stage 1, a bare scan above a column is a description that waits');
{
  const src = rcTable(['@scanForInjects', 'name: text']);
  const A = K.analyze({ 'a.kav': src });
  const got = rcDiags(src).filter(d => d.code === 'K311');
  ok(got.length === 1 && got[0].sev === 'info' && got[0].msg === SCAN_WAITS('T.name'), 'a bare @scanForInjects above a text column gives K311, with the text of every waiting description: ' + got.map(d => d.msg).join(' | '));
  const at = src.indexOf('@scanForInjects');
  ok(got.length === 1 && got[0].s === at && got[0].e === at + '@scanForInjects'.length && got[0].fix === null, 'the message stands on the decorator, and it has no quick fix that would write a human line');
  ok(count(A, 'error') === 0, 'a bare scan is no error');
  const pend = K.pendingDescriptions(A);
  ok(pend.length === 1 && pend[0].id === 'd1' && pend[0].address === 'table:T/scan:name' && pend[0].what === 'the scan of the column T.name' && pend[0].human === K.SCAN_SENTENCE && pend[0].agents.length === 0 && pend[0].line === src.slice(0, at).split('\n').length,
    'one description waits: its id, its address, what it is, and the sentence as its human line: ' + JSON.stringify(pend.map(d => [d.id, d.address, d.what, d.human, d.line])));
  for (const ty of ['text', 'email', 'url', 'text?', 'email?', 'url?']) {
    const s2 = rcTable(['@scanForInjects', 'c: ' + ty]);
    const g = rcDiags(s2).filter(d => d.code === 'K311');
    ok(g.length === 1 && g[0].msg === SCAN_WAITS('T.c'), 'a column of type ' + ty + ' that is scanned waits for its intent line: ' + g.map(d => d.msg).join(' | '));
  }
  ok(K.pendingDescriptions(K.analyze({ 'a.kav': rcTable(['@secCol("a rule")', 'name: text']) })).every(d => !/scan/.test(d.what)), 'and a column with no scan has no scan that waits');
}

console.log('\n=== decision 38: stage 1, a block with an intent line is ready');
{
  const OWN = (block, files) => { const src = rcTable(['@scanForInjects(' + block + ')', 'name: text']); return { src: src, A: K.analyze({ 'a.kav': src }, files || {}) }; };
  const quiet = (title, o) => ok(!o.A.files['a.kav'].diags.some(d => /^K3(10|11|2\d|01)$/.test(d.code) || d.sev === 'error') && K.pendingDescriptions(o.A).length === 0, title + ': ' + o.A.files['a.kav'].diags.filter(d => d.sev !== 'warning').map(d => d.code + ' ' + d.msg).join(' | '));
  const a = OWN('{ intent: "Only letters, spaces and hyphens." }');
  quiet('a block with an intent line is ready: no K311, nothing waits', a);
  let r = scanReady(a.A);
  ok(r.length === 1 && r[0].address === 'table:T/scan:name' && r[0].what === 'the scan of the column T.name' && r[0].human === K.SCAN_SENTENCE && r[0].intent === 'Only letters, spaces and hyphens.' && r[0].agents.length === 0,
    'the description is in the list of the reviewed ones, with the sentence as its human line: ' + JSON.stringify(r.map(d => [d.address, d.human, d.intent, d.agents])));
  const b = OWN('{\n            intent: "Refuse a tag.",\n            agent:  "A tag starts with <.",\n            agent:  "A slash is allowed."\n        }');
  quiet('a block with agent lines is ready', b);
  r = scanReady(b.A);
  ok(r.length === 1 && r[0].intent === 'Refuse a tag.' && r[0].agents.join('|') === 'A tag starts with <.|A slash is allowed.', 'and its agent lines are the decisions of the description: ' + JSON.stringify(r.map(d => d.agents)));
  const c = OWN('{ intent: "Refuse a tag.", agent: decisions("x.md") }', { 'x.md': 'A tag starts with <.\nA slash is allowed.\n' });
  quiet('a block with agent: decisions("x.md") is ready', c);
  r = scanReady(c.A);
  ok(r.length === 1 && r[0].fileName === 'x.md' && r[0].agents.join('|') === 'A tag starts with <.|A slash is allowed.', 'and its decisions are those of the file: ' + JSON.stringify(r.map(d => [d.fileName, d.agents])));
  const noFile = OWN('{ intent: "Refuse a tag.", agent: decisions("x.md") }');
  ok(noFile.A.files['a.kav'].diags.some(d => d.code === 'K324'), 'a decisions file that is not there is K324, as for every description');
  // an agent line that is not one of the lines, and a block with agent lines and no intent line, wait
  const w = OWN('{ agent: "A tag starts with <." }');
  ok(rcDiags(w.src).filter(d => d.code === 'K311').length === 1 && scanWaiting(w.A).join() === 'table:T/scan:name (the scan of the column T.name)' && K.pendingDescriptions(w.A)[0].agents.join() === 'A tag starts with <.', 'a block with agent lines and no intent line waits, and keeps its agent lines');
  const e = OWN('{ intent: "" }');
  ok(rcDiags(e.src).filter(d => d.code === 'K311').length === 1, 'a block with an empty intent line waits');
}

console.log('\n=== decision 38: stage 1, unclear, and unclear with an intent line');
{
  const src = rcTable(['@scanForInjects({ unclear: "Which places does the name reach?" })', 'name: text']);
  const k = rcDiags(src).filter(d => d.code === 'K310');
  ok(k.length === 1 && k[0].sev === 'error' && k[0].msg.indexOf('The agent could not find an intent here: Which places does the name reach?') === 0, 'a block with an unclear line is K310, an error: ' + k.map(d => d.msg).join(' | '));
  ok(k.length === 1 && !/human line/.test(k[0].msg), 'and what it tells to do is not to rewrite a human line, which this description does not have: ' + k.map(d => d.msg).join(' | '));
  ok(!rcDiags(src).some(d => d.code === 'K311'), 'an unclear scan does not wait: it is a question');
  const both = rcTable(['@scanForInjects({ intent: "Only letters.", unclear: "Which?" })', 'name: text']);
  const g = rcDiags(both).filter(d => d.code === 'K321');
  ok(g.length === 1 && g[0].sev === 'error' && !/human line/.test(g[0].msg), 'an intent line and an unclear line together are K321: ' + g.map(d => d.msg).join(' | '));
  rcNone('no K320 and no K301 for a block with no human line', rcTable(['@scanForInjects({ intent: "Only letters." })', 'name: text']), /^K3(20|01)$/);
  rcNone('no K320 and no K301 for a block with only an unclear line', src, /^K3(20|01)$/);
}

console.log('\n=== decision 38: stage 1, the checks of every description are kept: K322, K323, K330, a placeholder');
{
  const many = rcTable(['@scanForInjects({ intent: "Only letters.", agent: "One.", agent: "Two.", agent: "Three.", agent: "Four." })', 'name: text']);
  ok(rcDiags(many).some(d => d.code === 'K322' && d.sev === 'info'), 'four agent lines are K322');
  const long = rcTable(['@scanForInjects({ intent: "Only letters.", agent: "' + 'x'.repeat(130) + '" })', 'name: text']);
  ok(rcDiags(long).some(d => d.code === 'K323' && d.sev === 'info'), 'an agent line of more than 120 characters is K323');
  const heb = rcTable(['@scanForInjects({ intent: "רק אותיות." })', 'name: text']);
  ok(rcDiags(heb).some(d => d.code === 'K330' && d.sev === 'warning'), 'an intent line that is not in English is K330');
  const ph = rcTable(['@scanForInjects({ intent: "Only the letters of {nothingLikeThis}." })', 'name: text']);
  ok(rcDiags(ph).some(d => d.code === 'K300'), 'a placeholder in the intent line is looked up, as in every description: ' + rcAll(ph));
}

console.log('\n=== decision 38: stage 1, a plain text, a block with a human line, and any other value are errors');
{
  const plain = rcTable(['@scanForInjects("Refuse injections.")', 'name: text']);
  const got = rcHas('a plain text above a column', plain, 'K131', SCAN_OWN);
  const v = plain.indexOf('"Refuse injections."');
  ok(got.length === 1 && got[0].s === v && got[0].e === v + '"Refuse injections."'.length, 'the error stands on the value');
  rcHas('a block with a human line above a column', rcTable(['@scanForInjects({ human: "Refuse injections.", intent: "Only letters." })', 'name: text']), 'K131', SCAN_OWN);
  rcHas('a block with only a human line', rcTable(['@scanForInjects({ human: "Refuse injections." })', 'name: text']), 'K131', SCAN_OWN);
  rcNone('and no K104, "takes no values", for it: the decorator takes a block of its own kind', plain, /^K104$/);
  const s5 = rcTable(['@scanForInjects(5)', 'name: text']), s6 = rcTable(['@scanForInjects(name)', 'name: text']), s7 = rcTable(['@scanForInjects({ intent: "a" }, 5)', 'name: text']), s8 = rcTable(['@scanForInjects(["a"])', 'name: text']);
  for (const [t, s] of [['a number', s5], ['a name', s6], ['a block and a number', s7], ['a list', s8]]) {
    ok(rcDiags(s).filter(d => d.code === 'K103' && d.sev === 'error').length === 1 && !rcDiags(s).some(d => d.code === 'K104'), t + ' above a column is K103, an error, once: ' + rcAll(s));
  }
  // a column with a value that cannot be used does not wait as a scan with no words
  ok(scanWaiting(K.analyze({ 'a.kav': plain })).length === 0, 'a scan with a value that cannot be used does not wait for review');
  // above a database
  const dbv = (v) => rcTable(['name: text'], '@sqlite @scanForInjects(' + v + ')');
  const p1 = rcHas('a plain text above a database', dbv('"x"'), 'K131', SCAN_ABOVE_DB);
  ok(p1.length === 1 && p1[0].s === dbv('"x"').indexOf('"x"') && p1[0].e === dbv('"x"').indexOf('"x"') + 3, 'the error stands on the value');
  rcHas('a block above a database', dbv('{ intent: "x" }'), 'K131', SCAN_ABOVE_DB);
  rcHas('a block with a human line above a database', dbv('{ human: "x", intent: "y" }'), 'K131', SCAN_ABOVE_DB);
  rcHas('a number above a database', dbv('5'), 'K131', SCAN_ABOVE_DB);
  ok(rcDiags(dbv('"a", "b"')).filter(d => d.code === 'K131' && d.msg === SCAN_ABOVE_DB).length === 2, 'two values above a database: one error on each');
  rcNone('and no K104 for it', dbv('"x"'), /^K104$/);
  rcNone('a bare @scanForInjects above a database is fine', dbv('').replace('@scanForInjects()', '@scanForInjects'), /^K1(03|31|04)$/);
  rcNone('and so are empty brackets', dbv(''), /^K1(03|31|04)$/);
  // the other decorator that takes no value keeps its message
  rcHas('@sqlParamsOnly with a value', rcTable(['name: text'], '@sqlite @sqlParamsOnly(1)'), 'K104', '@sqlParamsOnly takes no values.', 'warning');
  // the catalog says what K131 is about, in one sentence of at most 260 characters: the value that @scanForInjects does not take (decision 38) is the last of its cases
  const ABOUT_131 = 'A rule has a value that cannot be used: a pattern that is not a pattern, that browser and server read differently, or is too long, too deep or can be slow; a count that is not a whole number; a minimum above the maximum; a value @scanForInjects does not take.';
  const about131 = (K.MESSAGES.K131 || {}).about || '';
  ok(about131 === ABOUT_131, 'the about of K131 in the catalog is the one sentence that names its cases, the value that @scanForInjects does not take among them' + (about131 === ABOUT_131 ? '' : '   GOT ' + about131));
}

console.log('\n=== decision 38: stage 1, a scan above a database makes every text column wait, one by one');
{
  const src = RC_HEAD + '@sqlite @scanForInjects\ndatabase D {\n    table A {\n        n: text\n        m: email?\n        u: url\n        k: number\n        d: date\n    }\n    table B {\n        @scanForInjects({ intent: "Letters only." })\n        x: text\n        y: text\n    }\n}\n';
  const A = K.analyze({ 'a.kav': src });
  const k311 = A.files['a.kav'].diags.filter(d => d.code === 'K311');
  ok(k311.map(d => d.msg).join('|') === [SCAN_WAITS('A.n'), SCAN_WAITS('A.m'), SCAN_WAITS('A.u'), SCAN_WAITS('B.y')].join('|'), 'every column of text, email or url waits, each with a message of its own, and no other column: ' + k311.map(d => d.msg).join(' | '));
  const nameAt = (line) => src.indexOf(line);
  ok(k311.length === 4 && [['        n: text', 'n'], ['        m: email?', 'm'], ['        u: url', 'u'], ['        y: text', 'y']].every(([line, nm], i) => k311[i].s === nameAt(line) + 8 && k311[i].e === nameAt(line) + 8 + nm.length),
    'each message stands on the name of its column: ' + k311.map(d => src.slice(d.s, d.e)).join(','));
  ok(scanWaiting(A).join('|') === 'table:A/scan:n (the scan of the column A.n)|table:A/scan:m (the scan of the column A.m)|table:A/scan:u (the scan of the column A.u)|table:B/scan:y (the scan of the column B.y)', 'they wait in the order of the source, and each has its address: ' + scanWaiting(A).join(' | '));
  ok(K.pendingDescriptions(A).map(d => d.id).join() === 'd1,d2,d3,d4' && K.pendingDescriptions(A).every(d => d.human === K.SCAN_SENTENCE), 'with ids that count them, and the sentence as the human line of each');
  const r = scanReady(A);
  ok(r.length === 1 && r[0].address === 'table:B/scan:x' && r[0].intent === 'Letters only.', 'a column with a block of its own is ready, and does not wait: ' + JSON.stringify(r.map(d => d.address)));
  ok(count(A, 'error') === 0, 'no error');
  // a database of its own decorators: a column with a bare scan of its own waits once, and for itself
  const both = RC_HEAD + '@sqlite @scanForInjects\ndatabase D {\n    table A {\n        @scanForInjects\n        n: text\n    }\n}\n';
  const gb = rcDiags(both).filter(d => d.code === 'K311');
  ok(gb.length === 1 && gb[0].s === both.indexOf('@scanForInjects\n        n'), 'a column that has its own bare scan under a database that has one waits once, and the message stands on its own decorator: ' + gb.map(d => d.msg).join(' | '));
  // without the decorator above the database nothing waits
  ok(K.pendingDescriptions(K.analyze({ 'a.kav': src.replace('@sqlite @scanForInjects', '@sqlite') })).length === 0, 'a database without the decorator makes no column wait');
  // a column of a type that does not fit has K130 and no scan
  const bad = rcTable(['@scanForInjects({ intent: "x" })', 'ok: bool']);
  rcHas('K130 comes for a column of another type, with a block as well', bad, 'K130', "@scanForInjects does not fit the column 'ok': it is for a column of type text, email or url, and this one is bool.");
  ok(scanReady(K.analyze({ 'a.kav': bad })).length === 0, 'and that column has no scan');
  const twice = rcTable(['@scanForInjects({ intent: "Letters only." })', '@scanForInjects', 'name: text']);
  const t2 = rcHas('K132 comes for two on one column', twice, 'K132', "@scanForInjects is written twice above the column 'name'. Keep one.");
  ok(t2.length === 1 && t2[0].s === twice.lastIndexOf('@scanForInjects'), 'on the second one');
  ok(scanReady(K.analyze({ 'a.kav': twice })).length === 1 && K.pendingDescriptions(K.analyze({ 'a.kav': twice })).length === 0, 'and the first one is the scan of the column');
}

console.log('\n=== decision 38: the clauses of a table with a scan');
{
  const U = (src) => K.analyze({ 'a.kav': src });
  const clausesOf = (A, id) => (A.units.find(u => u.id === id) || { clauses: [] }).clauses;
  const clause = (A, id, key) => clausesOf(A, id).find(c => c.key === key);
  const keys = (A, id) => clausesOf(A, id).map(c => c.key).join();
  const src = rcTable(['@min(2) @max(60)', '@scanForInjects', 'name: text "The name."', '@scanForInjects({ intent: "Letters only.", agent: "A letter is a letter." })', 'mail: email', 'note: text?', '@scanForInjects', 'age: number']);
  const A = U(src);
  ok(keys(A, 'table:T') === 'column:name,scan:name,column:mail,scan:mail,column:note,column:age', 'a scanned column gives one more clause, right after its own, and a column that is not scanned none: ' + keys(A, 'table:T'));
  const sn = clause(A, 'table:T', 'scan:name'), sm = clause(A, 'table:T', 'scan:mail');
  ok(!!sn && sn.label === 'Scan' && sn.text === '@scanForInjects' && !!sm && sm.label === 'Scan', 'the clause is a Scan, and its text is the decorator: ' + (sn && sn.text));
  ok(!!sm && sm.text === '@scanForInjects({words: "Letters only.\\n(agent) A letter is a letter."})', 'the text of a decorator with a block is the decorator, with the description in it as for every description, and not the sentence of the language: ' + (sm && sm.text));
  ok((clause(A, 'table:T', 'column:name') || {}).text === '@min(2) @max(60) name: text "The name."', 'the text of the clause of the column holds no scan decorator, and holds the others: ' + (clause(A, 'table:T', 'column:name') || {}).text);
  ok((clause(A, 'table:T', 'column:mail') || {}).text === 'mail: email', 'a column whose only decorator is the scan has the text of a column with none: ' + (clause(A, 'table:T', 'column:mail') || {}).text);
  ok((clause(A, 'table:T', 'column:age') || {}).text === '@scanForInjects age: number', 'a column that cannot be scanned keeps the decorator that it has, as before (K130 says what is wrong)');
  ok(!!sn && !!sn.words && sn.words.human.value === K.SCAN_SENTENCE && K.wordsState(sn.words) === 'pending' && !!sm && !!sm.words && K.wordsState(sm.words) === 'ok', 'the clause carries its description: the sentence as its human line, an intent line or none');
  // where the clause stands in the source, and so what an address in it is
  const at = (a, what, i) => { const ad = K.addressAt(a, 'a.kav', src.indexOf(what) + (i || 0)); return ad ? ad.address : null; };
  ok(at(A, '@scanForInjects\n', 1) === 'table:T/scan:name' && at(A, '@scanForInjects({ intent', 5) === 'table:T/scan:mail', 'a place inside the decorator has the address of the scan: ' + at(A, '@scanForInjects\n', 1) + ' | ' + at(A, '@scanForInjects({ intent', 5));
  ok(at(A, '@min(2)', 1) === 'table:T/column:name' && at(A, 'name: text', 1) === 'table:T/column:name' && at(A, 'mail: email', 1) === 'table:T/column:mail', 'and a place of the column outside it the address of the column: ' + at(A, '@min(2)', 1) + ' | ' + at(A, 'name: text', 1));
  const nameClause = clause(A, 'table:T', 'column:name');
  ok(!!sn && nameClause.s === src.indexOf('@min(2)') && sn.s === src.indexOf('@scanForInjects\n') && sn.e === sn.s + '@scanForInjects'.length, 'the column starts where its first decorator starts, and the scan is the place of its decorator');
  ok(JSON.stringify(K.tableRules(A)[0].columns.map(c => c.rules.map(r => r.rule))) === JSON.stringify([['min', 'max', 'scan'], ['email', 'scan'], [], []]), 'the file of rules does not know the clauses: ' + JSON.stringify(K.tableRules(A)[0].columns.map(c => c.rules.map(r => r.rule))));
  // a scan that only the database gives has no text of its own in the source: its place is the name of the column
  const dbSrc = RC_HEAD + '@sqlite @scanForInjects\ndatabase D {\n    table T "About T." {\n        @max(60)\n        name: text\n        mail: email\n        age: number\n    }\n}\n';
  const B = U(dbSrc);
  ok(keys(B, 'table:T') === 'about,column:name,scan:name,column:mail,scan:mail,column:age', 'every text column of a table of a scanned database has a clause: ' + keys(B, 'table:T'));
  const bn = clause(B, 'table:T', 'scan:name');
  ok(!!bn && bn.text === '@scanForInjects' && bn.label === 'Scan' && (clause(B, 'table:T', 'column:name') || {}).text === '@max(60) name: text', 'its text is @scanForInjects, and the text of the column is as it was: ' + (bn && bn.text));
  const nm = dbSrc.indexOf('name: text');
  ok(!!bn && bn.s === nm && bn.e === nm + 4 && K.addressAt(B, 'a.kav', nm + 1).address === 'table:T/scan:name', 'the place of the clause is the name of the column, and the address of the scan stands there: ' + (bn && [bn.s, bn.e]));
  ok(K.addressAt(B, 'a.kav', dbSrc.indexOf('@max(60)') + 1).address === 'table:T/column:name' && K.addressAt(B, 'a.kav', dbSrc.indexOf(': text') + 3).address === 'table:T/column:name', 'the rest of the column is the column');
  // what the scan of a column is made of does not depend on what stands above the database or below
  ok(keys(U(RC_HEAD + '@sqlite @scanForInjects\ndatabase D {\n    table T {\n        @scanForInjects({ intent: "x" })\n        name: text\n    }\n}\n'), 'table:T') === 'column:name,scan:name', 'a column with its own scan under a database that has one has one clause of the scan, not two');
  // a library: a table of a library has the same clauses
  const lib = K.analyzeFolder({ 'site.kav': 'import Lights from "lib"\n' + RC_HEAD + 'function f() {\n    Lights.Reading.add(v: "abc", n: 1)\n}\n',
    'lib/l.kav': 'library Lights "A library."\n@sqlite @scanForInjects\ndatabase Store {\n    table Reading {\n        @max(5)\n        v: text\n        n: number\n    }\n}\n' });
  ok(keys(lib, 'table:Lights.Reading') === 'column:v,scan:v,column:n' && scanWaiting(lib).join() === 'table:Lights.Reading/scan:v (the scan of the column Lights.Reading.v)', 'a table of a library has the clause too, and its scan waits as it does anywhere: ' + keys(lib, 'table:Lights.Reading') + ' | ' + scanWaiting(lib).join());
}

console.log('\n=== decision 38: a source with no @scanForInjects gives the units and clauses that it gave before');
{
  // the hashes of every unit and clause, as the tool computed them before decision 38 (a database with nothing above it but its engine, and one with @sqlParamsOnly)
  const BACKEND = (db) => '// What the contact form collects.\ndata Lead {\n    name:    text\n    email:   email\n    message: text?\n}\n\n// Where the leads are kept.\n' + db + '\ndatabase StudioData {\n    table Leads "Everyone who filled in the contact form." {\n        @min(2) @max(60)\n        @secCol({\n            human:  "really a normal name of a person",\n            intent: "Only letters.",\n            agent:  "A letter is whatever Unicode calls a letter."\n        })\n        name:     text   "The visitor\'s full name."\n\n        email:    email  "Where to write back."\n\n        @max(2000)\n        message:  text?  "What they asked for."\n\n        received: date   "When the form arrived."\n    }\n\n    table Notes "What the staff write down." {\n        @regex("^[a-z]+$") @max(40)\n        note: text "The note."\n        who:  text "Who wrote it."\n    }\n}\n\nfunction saveTheLead(lead: Lead) {\n    Leads.add(lead, received: now)\n}\n';
  const H = (A) => A.units.map(u => u.id + '=' + u.hash + (u.clauses.length ? ' [' + u.clauses.map(c => c.key + '=' + c.hash).join(' ') + ']' : '')).join(' ');
  const NONE = 'data:Lead=62c2ab30 [field:name=a215fd3b field:email=ee40bba7 field:message=a968af56] database:StudioData=9c0573b0 [engine=470c1b85 tables=ed0f8205] table:Leads=a034def4 [about=9d543300 column:name=e64f992b column:email=4a66a71d column:message=e5aa466a column:received=6fe3c308] table:Notes=b782978b [about=baf06cfb column:note=ce0c6da3 column:who=6a82928e] function:saveTheLead=60d76b42 [signature=926d13dc line:1=585627cb]';
  const PARAMS = 'data:Lead=62c2ab30 [field:name=a215fd3b field:email=ee40bba7 field:message=a968af56] database:StudioData=561752c4 [engine=470c1b85 tables=ed0f8205 protection=95ff8ce1] table:Leads=a034def4 [about=9d543300 column:name=e64f992b column:email=4a66a71d column:message=e5aa466a column:received=6fe3c308] table:Notes=b782978b [about=baf06cfb column:note=ce0c6da3 column:who=6a82928e] function:saveTheLead=60d76b42 [signature=926d13dc line:1=585627cb]';
  ok(H(K.analyze({ 'backend.kav': BACKEND('@sqlite') })) === NONE, 'a source with no scan has the units, the clauses and the hashes that it had: ' + H(K.analyze({ 'backend.kav': BACKEND('@sqlite') })));
  ok(H(K.analyze({ 'backend.kav': BACKEND('@sqlite\n@sqlParamsOnly') })) === PARAMS, 'and so does one with @sqlParamsOnly above its database');
  const SAMPLES = { banana: 'site=15100800 page:Home=b2ecd953 page:About=3dd7e17a interface:I_ArrowControl=d684ce40 webpart:Banana=04333c78 webpart:Arrows=40852565',
    draft: 'site=6237bea5 page:Home=2f7494b6 page:Order=9ac7370b data:BreadOrder=bd041433 database:BakeryData=eb3c3f03 table:Orders=079db924 function:saveTheOrder=e71eb5f5',
    lamp: 'site=d1222506 page:Room=a4549cad page:Help=b01b056e webpart:Remote=82528082 interface:I_Switch=28ab7d05 webpart:Lamp=bbcf95a3 webpart:Caption=9e85fdc7 webpart:Spare=d1462efe webpart:Badge=4752f726',
    blank: 'site=91beeda7 page:Home=563ba8b9',
    'banana-pre-review': 'site=9e8b95e4 page:Home=b2ecd953 page:Play=982fb0fb page:About=3dd7e17a data:Score=5dbd87c0 database:BananaData=f3c71161 table:Scores=02ea2295 table:Ratings=07f03c49 function:saveTheScore=4c197dfc api:getTopScore=89e0cc19 api:getAvgRating=ff78a059 api:getWeeklyScore=0d94b8c9 interface:I_GameEnd=f9af85af interface:I_Board=f9db1828 webpart:ScoreBoard=cb6236db webpart:BananaWalk=13ed0cdb webpart:GameOver=5eb9df12 interface:I_ArrowControl=d684ce40 webpart:Banana=77cd9da4 webpart:Arrows=9f0f9e79',
    'banana-post-review': 'site=b0639686 page:Home=b2ecd953 page:Play=982fb0fb page:About=3dd7e17a data:Score=5dbd87c0 database:BananaData=f3c71161 table:Scores=15081d3f table:Ratings=07f03c49 function:saveTheScore=4c197dfc api:getTopScore=7d4cfbd9 api:getAvgRating=35f0b345 api:getWeeklyScore=276e41cf interface:I_GameEnd=f9af85af interface:I_Board=f9db1828 webpart:ScoreBoard=ef92cb31 webpart:BananaWalk=58b7e937 webpart:GameOver=e4e857e0 api:getBestGame=73a5a032 interface:I_ArrowControl=d684ce40 webpart:Banana=04333c78 webpart:Arrows=40852565' };
  for (const id of Object.keys(SAMPLES)) { const got = K.analyze(K.SAMPLES[id].files).units.map(u => u.id + '=' + u.hash).join(' '); ok(got === SAMPLES[id], 'the sample ' + id + ' has the units that it had: ' + got); }
}

console.log('\n=== decision 38: the plan, and the first guess of effort');
{
  const U = (src) => K.analyze({ 'a.kav': src });
  const clauseHashes = (A) => { const m = {}; A.units.forEach(u => u.clauses.forEach(c => { m[u.id + '/' + c.key] = c.hash; })); return m; };
  const differ = (a, b) => Object.keys(Object.assign({}, a, b)).filter(k => a[k] !== b[k]).sort();
  // a changed intent line of one scan: one item of the plan, the table, and only the clause of that scan differs
  const base = rcTable(['@scanForInjects({ intent: "Only letters." })', 'name: text', '@scanForInjects({ intent: "Only an address." })', 'mail: email', 'age: number']);
  const A0 = U(base), built = K.snapshotOf(A0);
  const A1 = U(base.replace('Only letters.', 'Only letters and spaces.'));
  ok(differ(clauseHashes(A0), clauseHashes(A1)).join() === 'table:T/scan:name', 'a changed intent line changes its scan, and no other clause of the project: ' + differ(clauseHashes(A0), clauseHashes(A1)).join());
  const plan = K.computePlan(A1, built);
  ok(plan.items.length === 1 && plan.items[0].id === 'table:T' && plan.items[0].change === 'changed' && plan.items[0].clauses.map(c => c.op + c.key).join() === '~scan:name' && plan.ripple.length === 0,
    'the plan has one item, the table, with one changed clause, the scan: ' + JSON.stringify(plan.items.map(i => i.id + ' ' + i.clauses.map(c => c.op + c.key).join('+'))));
  ok(K.computePlan(U(base), built).items.length === 0, 'and the same source has no plan');
  const plan2 = K.computePlan(U(base.replace('{ intent: "Only an address." }', '{ intent: "Only an address.", agent: "A dot is allowed." }')), built);
  ok(plan2.items.length === 1 && plan2.items[0].clauses.map(c => c.op + c.key).join() === '~scan:mail', 'an agent line is a decision, and changes the scan that holds it: ' + JSON.stringify(plan2.items.map(i => i.id + ' ' + i.clauses.map(c => c.op + c.key).join('+'))));
  // a bare @scanForInjects added above a database
  const cols = ['name: text', 'mail: email', 'age: number', 'note: text?'];
  const none = U(rcTable(cols)), withDb = U(rcTable(cols, '@sqlite @scanForInjects'));
  const p3 = K.computePlan(withDb, K.snapshotOf(none));
  const brief = p3.items.slice().sort((a, b) => (a.id < b.id ? -1 : 1)).map(i => i.id + ' ' + i.clauses.map(c => c.op + c.key).sort().join(' '));
  ok(brief.join(' | ') === 'database:D +protection | table:T +scan:mail +scan:name +scan:note', 'a scan added above the database changes its clause protection, and gives every text column of its tables a scan: ' + brief.join(' | '));
  ok(scanWaiting(withDb).join() === 'table:T/scan:name (the scan of the column T.name),table:T/scan:mail (the scan of the column T.mail),table:T/scan:note (the scan of the column T.note)', 'and each of them waits: ' + scanWaiting(withDb).join());
  // the marks of a review are kept under the key of the clause
  const ready = U(base);
  const stamped = K.stampReview(ready, { verdict: 'ready', by: 'agent', date: '2026-12-15', units: {}, findings: [] });
  ok(!!stamped.seen['table:T'] && Object.keys(stamped.seen['table:T'].words).sort().join() === 'scan:mail,scan:name' && Object.keys(stamped.seen['table:T'].clauses).indexOf('scan:name') >= 0,
    'a review remembers the lines of a scan that has its intent under the key scan:<column>: ' + JSON.stringify(stamped.seen['table:T'] && Object.keys(stamped.seen['table:T'].words)));
  // effort
  const unit = (A, id) => A.units.find(u => u.id === id);
  const guess = (A, id) => { const u = unit(A, id); return u ? u.effortGuess : 'no unit'; };
  ok(guess(U(rcTable(['@scanForInjects', 'name: text'])), 'table:T') === 3, 'a table with a bare scan has the first guess of effort 3: ' + guess(U(rcTable(['@scanForInjects', 'name: text'])), 'table:T'));
  ok(guess(U(base), 'table:T') === 3, 'a table with a scan that has its intent line has 3');
  ok(guess(U(rcTable(cols, '@sqlite @scanForInjects')), 'table:T') === 3, 'a table whose database has the scan has 3');
  ok(guess(U(rcTable(cols, '@sqlite @scanForInjects')), 'database:D') === 1 && guess(U(rcTable(cols, '@sqlite @sqlParamsOnly @scanForInjects')), 'database:D') === 1, 'the database keeps 1');
  ok(guess(U(rcTable(['@min(2) @max(60) @regex("^[a-z]+$")', 'name: text', 'mail: email'])), 'table:T') === 1 && guess(U(rcTable(['@scanForInjects', 'ok: bool'])), 'table:T') === 1, 'a table with only exact rules keeps 1, and so does one whose scan fits no column');
  ok(K.effortOf(unit(U(base), 'table:T'), null).level === 3 && K.effortOf(unit(U(base), 'table:T'), null).by === 'guess', 'the guess is the level when no review says another');
}

console.log('\n=== decision 38: the review lists a scan that waits');
{
  const U = (src, side) => K.analyze({ 'a.kav': src }, side);
  const S1 = rcTable(['@scanForInjects', 'name: text', 'mail: email', '@max(9)', 'note: text?', 'age: number'], '@sqlite @scanForInjects');
  const A = U(S1);
  const req = K.reviewRequest(A, null, {});
  const lineOf = (what) => S1.slice(0, S1.indexOf(what)).split('\n').length;
  const lead = (id, what, ad, name) => '\n  ' + id + '    a.kav, line ' + lineOf(what) + '    table:T/scan:' + ad + '    (the scan of the column T.' + name + ')\n        human: ' + JSON.stringify(SCAN_TEXT) + '\n';
  ok(req.includes('\nWAITING (3)\n'), 'the request says that three descriptions wait: ' + (/\nWAITING \(\d+\)/.exec(req) || [''])[0]);
  ok(req.includes(lead('d1', '@scanForInjects\n        name', 'name', 'name')), 'a scan that waits is listed with its id, its file and line, its address, what it is, and the sentence as its human line: ' + req.slice(req.indexOf('WAITING'), req.indexOf('WAITING') + 400));
  ok(req.includes(lead('d2', 'mail: email', 'mail', 'mail')) && req.includes(lead('d3', 'note: text?', 'note', 'note')), 'a column that only the database covers is listed too, on the line of its name, in the order of the source');
  ok(req.includes('    table:T    about, column:name, scan:name, column:mail, scan:mail, column:note, scan:note, column:age') || req.includes('    column:name, scan:name, column:mail, scan:mail, column:note, scan:note, column:age'), 'and the addresses of the request name the clauses of the scans: ' + (/\n  table:T[^\n]*/.exec(req) || [''])[0]);
  ok(req.indexOf('\nWAITING (3)') > 0 && req.indexOf('\nREVIEWED (0)') > req.indexOf('\nWAITING (3)'), 'and none of them is listed as reviewed');
  const done = S1.replace('@scanForInjects\n        name', '@scanForInjects({ intent: "Only letters.", agent: "A dot is allowed." })\n        name');
  const Ad = U(done), reqd = K.reviewRequest(Ad, null, {});
  ok(reqd.includes('\nWAITING (2)\n') && reqd.includes('\nREVIEWED (1)'), 'a scan that has its intent is listed as reviewed, and not as waiting: ' + (/\nWAITING \(\d+\)/.exec(reqd) || [''])[0] + ' ' + (/\nREVIEWED \(\d+\)/.exec(reqd) || [''])[0]);
  ok(reqd.includes('  e1    a.kav, line ' + lineOf('@scanForInjects\n        name') + '    table:T/scan:name    (the scan of the column T.name)\n        human:  ' + JSON.stringify(SCAN_TEXT) + '\n        intent: "Only letters."\n        agent:  "A dot is allowed."\n'), 'with its three lines, the sentence first');
}

console.log('\n=== decision 38: an answer for a scan is written into the source');
{
  const U = (src, side) => K.analyze({ 'a.kav': src }, side);
  const put = (src, edits) => edits.filter(e => e.file === 'a.kav').slice().sort((a, b) => b.s - a.s).reduce((t, e) => t.slice(0, e.s) + e.text + t.slice(e.e), src);
  const give = (A, items, extra) => Object.assign({ source: K.projectFingerprint(A), verdict: 'ready', summary: 'Fine.', descriptions: items, findings: [], units: {} }, extra || {});
  const run = (src, items, prev, side) => { const A = U(src, side); const res = K.applyReviewAnswer(A, give(A, items), '2026-12-15', prev || null, {}); return { A: A, res: res, text: put(src, res.edits || []) }; };
  const S1 = rcTable(['@scanForInjects', 'name: text', 'mail: email', '@max(9)', 'note: text?', 'age: number'], '@sqlite @scanForInjects');
  const blk = (ind, lines) => ind + '@scanForInjects({\n' + lines.map(l => ind + '    ' + l).join('\n') + '\n' + ind + '})\n';
  const I8 = '        ';
  // a column that has the decorator itself: the decorator is replaced by the block
  const r1 = run(S1, [{ id: 'd1', intent: 'Only letters.' }]);
  ok(r1.text === S1.replace(I8 + '@scanForInjects\n' + I8 + 'name', blk(I8, ['intent: "Only letters."']) + I8 + 'name') && !r1.res.error && r1.res.edits.length === 1,
    'a bare decorator above the column is replaced by the block with its intent line: ' + JSON.stringify(r1.text.slice(S1.indexOf('        @scanForInjects'), S1.indexOf('        @scanForInjects') + 120)));
  const r2 = run(S1, [{ id: 'd1', intent: 'Only letters.', agent: ['A dot is allowed.'] }]);
  ok(r2.text === S1.replace(I8 + '@scanForInjects\n' + I8 + 'name', blk(I8, ['intent: "Only letters.",', 'agent:  "A dot is allowed."']) + I8 + 'name'), 'with an agent line it has the line after the intent line, as every description has: ' + JSON.stringify(r2.text.slice(S1.indexOf('        @scanForInjects'), S1.indexOf('        @scanForInjects') + 140)));
  const r3 = run(S1, [{ id: 'd1', intent: 'Only letters.', agent: ['A dot is allowed.', 'A dash is allowed.'] }]);
  ok(r3.text === S1.replace(I8 + '@scanForInjects\n' + I8 + 'name', blk(I8, ['intent: "Only letters.",', 'agent:  "A dot is allowed.",', 'agent:  "A dash is allowed."']) + I8 + 'name'), 'and several agent lines are one line each');
  // a column that only its database covers: a new decorator above the column, below its other decorators, with the indent of the column
  const r4 = run(S1, [{ id: 'd2', intent: 'Only an address.' }]);
  ok(r4.text === S1.replace(I8 + 'mail: email\n', blk(I8, ['intent: "Only an address."']) + I8 + 'mail: email\n') && r4.res.edits.length === 1,
    'a column that only the database covers gets a decorator of its own, right above its line, with its indent: ' + JSON.stringify(r4.text.slice(S1.indexOf('        mail') - 40, S1.indexOf('        mail') + 100)));
  const r5 = run(S1, [{ id: 'd3', intent: 'No tag.', agent: ['A tag is a < and a letter.'] }]);
  ok(r5.text === S1.replace(I8 + 'note: text?\n', blk(I8, ['intent: "No tag.",', 'agent:  "A tag is a < and a letter."']) + I8 + 'note: text?\n') && r5.text.indexOf('@max(9)\n' + I8 + '@scanForInjects({') > 0,
    'it stands below the other decorators of its column: ' + JSON.stringify(r5.text.slice(S1.indexOf('@max(9)') - 8, S1.indexOf('@max(9)') + 130)));
  // all three at once, as a review answers
  const all = run(S1, [{ id: 'd1', intent: 'Only letters.' }, { id: 'd2', intent: 'Only an address.' }, { id: 'd3', intent: 'No tag.', agent: ['A tag is a < and a letter.'] }]);
  const want = S1.replace(I8 + '@scanForInjects\n' + I8 + 'name', blk(I8, ['intent: "Only letters."']) + I8 + 'name').replace(I8 + 'mail: email\n', blk(I8, ['intent: "Only an address."']) + I8 + 'mail: email\n').replace(I8 + 'note: text?\n', blk(I8, ['intent: "No tag.",', 'agent:  "A tag is a < and a letter."']) + I8 + 'note: text?\n');
  ok(all.text === want && all.res.edits.length === 3, 'three answers at once give three decorators, and the rest of the file is the same byte for byte');
  const A2 = U(all.text);
  ok(count(A2, 'error') === 0 && K.pendingDescriptions(A2).length === 0 && scanReady(A2).length === 3 && scanReady(A2).map(d => d.address).join() === 'table:T/scan:name,table:T/scan:mail,table:T/scan:note',
    'what was written is a source with no error, and no scan waits any more: ' + rcAll(all.text));
  ok(scanReady(A2).map(d => d.intent).join('|') === 'Only letters.|Only an address.|No tag.' && scanReady(A2)[2].agents.join() === 'A tag is a < and a letter.' && scanReady(A2).every(d => d.human === K.SCAN_SENTENCE), 'the intent lines and agent lines are those of the answer, and the human line is the sentence');
  ok(A2.units.find(u => u.id === 'table:T').clauses.map(c => c.key).join() === 'column:name,scan:name,column:mail,scan:mail,column:note,scan:note,column:age', 'every scanned column has its own decorator now, and the clause of its scan: ' + A2.units.find(u => u.id === 'table:T').clauses.map(c => c.key).join());
  // a column with its decorator on the line of the name: the new lines stand above that line
  const same = rcTable(['@max(9) note: text?'], '@sqlite @scanForInjects');
  const rs = run(same, [{ id: 'd1', intent: 'No tag.' }]);
  ok(rs.text === same.replace(I8 + '@max(9) note: text?\n', blk(I8, ['intent: "No tag."']) + I8 + '@max(9) note: text?\n') && count(U(rs.text), 'error') === 0, 'a decorator on the line of the column does not move: the new lines stand above that line: ' + JSON.stringify(rs.text.slice(same.indexOf('        @max') - 10)));
  // the decorator that stands among others in one line is replaced where it stands, and the others stay
  const mixed = rcTable(['@min(2) @scanForInjects @max(9)', 'name: text'], '@sqlite');
  const rm = run(mixed, [{ id: 'd1', intent: 'Only letters.' }]);
  ok(rm.text === mixed.replace('@scanForInjects @max(9)', '@scanForInjects({\n' + I8 + '    intent: "Only letters."\n' + I8 + '}) @max(9)') && count(U(rm.text), 'error') === 0, 'among other decorators of one line only the scan is replaced, and its lines hang under the line: ' + JSON.stringify(rm.text.slice(mixed.indexOf('@min'), mixed.indexOf('@min') + 110)));
  // an answer that waits for no intent: unclear
  const u1 = run(S1, [{ id: 'd1', unclear: 'What is a name here?' }]);
  ok(u1.text === S1.replace(I8 + '@scanForInjects\n' + I8 + 'name', blk(I8, ['unclear: "What is a name here?"']) + I8 + 'name'), 'an answer unclear is written as a block with the unclear line: ' + JSON.stringify(u1.text.slice(S1.indexOf('        @scanForInjects'), S1.indexOf('        @scanForInjects') + 100)));
  const u2 = run(S1, [{ id: 'd2', unclear: 'What is allowed in an address?' }]);
  ok(u2.text === S1.replace(I8 + 'mail: email\n', blk(I8, ['unclear: "What is allowed in an address?"']) + I8 + 'mail: email\n'), 'and so for a column that only the database covers');
  const Au = U(u2.text);
  ok(rcDiags(u2.text).some(d => d.code === 'K310') && !scanWaiting(Au).some(x => /scan:mail/.test(x)) && !rcDiags(u2.text).some(d => d.code === 'K131' || d.code === 'K132'), 'the scan that is unclear says so (K310), no longer waits, and no error of the scan comes from what was written: ' + rcAll(u2.text));
  // the same answer twice changes nothing the second time
  const twice = run(all.text, [{ id: 'd1', intent: 'Only letters.' }, { id: 'd2', intent: 'Only an address.' }, { id: 'd3', intent: 'No tag.', agent: ['A tag is a < and a letter.'] }]);
  ok((twice.res.edits || []).length === 0 && twice.text === all.text, 'the same answer a second time changes nothing: ' + JSON.stringify(twice.res.notes));
  const old = U(S1), same2 = K.applyReviewAnswer(U(all.text), give(old, [{ id: 'd1', intent: 'Only letters.' }]), '2026-12-15', null, {});
  ok(!!same2.error && !(same2.edits || []).length, 'an answer that was made for the source before it was written is refused: ' + (same2.error || '').slice(0, 60));
  const noSrc = K.applyReviewAnswer(A2, { verdict: 'ready', descriptions: [{ id: 'd1', intent: 'Only letters.' }, { id: 'd2', intent: 'Only an address.' }], findings: [], units: {} }, '2026-12-15', null, {});
  ok((noSrc.edits || []).length === 0 && count(U(put(all.text, noSrc.edits || [])), 'error') === 0 && !/K132/.test(rcAll(put(all.text, noSrc.edits || []))), 'and an answer that does not say its source changes nothing either, where no description waits any more');
  // two decorators of one column are never made: the second answer for a column that has its own decorator replaces it
  const twoSteps = run(r4.text, [{ id: 'd1', intent: 'Only letters.' }, { id: 'd2', intent: 'No tag.' }]);
  ok(count(U(twoSteps.text), 'error') === 0 && (twoSteps.text.match(/@scanForInjects\(/g) || []).length === 3 && K.pendingDescriptions(U(twoSteps.text)).length === 0, 'a column never gets a second decorator: ' + rcAll(twoSteps.text));
  // a block that holds agent lines and no intent line waits, and keeps them
  const AG = rcTable(['@scanForInjects({ agent: "A dot is allowed." })', 'name: text'], '@sqlite');
  const rg = run(AG, [{ id: 'd1', intent: 'Only letters.' }]);
  ok(rg.text === AG.replace(I8 + '@scanForInjects({ agent: "A dot is allowed." })\n', blk(I8, ['intent: "Only letters.",', 'agent:  "A dot is allowed."'])), 'a block that has agent lines and no intent line gets its intent line, and keeps the agent lines: ' + JSON.stringify(rg.text.slice(AG.indexOf('        @scan'))));
  const rg2 = run(AG, [{ id: 'd1', intent: 'Only letters.', agent: ['A dash is allowed.'] }]);
  ok(rg2.text === AG.replace(I8 + '@scanForInjects({ agent: "A dot is allowed." })\n', blk(I8, ['intent: "Only letters.",', 'agent:  "A dash is allowed."'])) && rg2.res.fixed.length === 1 && rg2.res.fixed[0].at === 'table:T/scan:name', 'and gives them anew when the answer says so, and the tool records what went');
  // the decisions of a block that keeps them in a file stay in the file
  const DF = rcTable(['@scanForInjects({ agent: decisions("x.md") })', 'name: text'], '@sqlite');
  const rf = run(DF, [{ id: 'd1', intent: 'Refuse a tag.' }], null, { 'x.md': 'A tag starts with <.\n' });
  ok(rf.text === DF.replace(I8 + '@scanForInjects({ agent: decisions("x.md") })\n', blk(I8, ['intent: "Refuse a tag.",', 'agent:  decisions("x.md")'])) && rf.res.edits.length === 1, 'a scan whose agent line is a file keeps the file: ' + JSON.stringify(rf.text.slice(DF.indexOf('        @scan'))));
}

console.log('\n=== decision 38: a scan that has its intent line is reviewed as every description is');
{
  const U = (src, side) => K.analyze({ 'a.kav': src }, side);
  const put = (src, edits) => edits.filter(e => e.file === 'a.kav').slice().sort((a, b) => b.s - a.s).reduce((t, e) => t.slice(0, e.s) + e.text + t.slice(e.e), src);
  const I8 = '        ';
  const READY = rcTable(['@scanForInjects({ intent: "Only letters.", agent: "A dot is allowed." })', 'name: text', '@scanForInjects({ intent: "Only an address." })', 'mail: email'], '@sqlite @scanForInjects');
  const A = U(READY);
  const R0 = K.stampReview(A, { verdict: 'ready', by: 'agent', date: '2026-12-15', units: {}, findings: [] });
  const give = (A1, items) => ({ source: K.projectFingerprint(A1), about: 'changes', verdict: 'ready', summary: '', descriptions: items, findings: [], units: {} });
  ok(K.reviewedDescriptions(A, R0, false).length === 0, 'a review of the changes lists no scan when none was edited');
  const ed = U(READY.replace('Only an address.', 'Only an address, nothing else.'));
  const list = K.reviewedDescriptions(ed, R0, false);
  ok(list.length === 1 && list[0].address === 'table:T/scan:mail' && list[0].edited.intent === true && list[0].edited.human === false, 'an intent line that was edited by hand is listed, and the tool knows which line: ' + JSON.stringify(list.map(d => d.address + ' ' + JSON.stringify(d.edited))));
  // the human line of a scan never changes, so the review never takes its intent line away, and never writes it anew
  let res = K.applyReviewAnswer(A, give(A, [{ id: 'e1', unclear: 'What is a name?' }]), '2026-12-15', R0, {});
  ok((res.edits || []).length === 0 && res.notes.some(n => n.indexOf('Skipped the unclear line for e1 (table:T/scan:name)') === 0 && n.indexOf('its human line was not edited since the last review') > 0), 'an answer unclear for it is skipped, and the tool says why: ' + res.notes.join(' | '));
  res = K.applyReviewAnswer(A, give(A, [{ id: 'e1', intent: 'Something else.' }]), '2026-12-15', R0, {});
  ok((res.edits || []).length === 0 && res.notes.some(n => n.indexOf('Skipped the new intent line for e1 (table:T/scan:name)') === 0), 'a new intent line for it is skipped too: ' + res.notes.join(' | '));
  res = K.applyReviewAnswer(A, { source: K.projectFingerprint(A), verdict: 'ready', descriptions: [{ id: 'e1', unclear: 'What is a name?' }], findings: [], units: {} }, '2026-12-15', null, {});
  ok((res.edits || []).length === 0, 'and in a first review, where no line is known to be edited, no more');
  // the agent lines are the decisions: they may change, and the block is written again without a human line
  res = K.applyReviewAnswer(A, give(A, [{ id: 'e1', agent: ['A dot or a dash is allowed.'] }]), '2026-12-15', R0, {});
  const t = put(READY, res.edits || []);
  ok(res.edits.length === 1 && t === READY.replace('@scanForInjects({ intent: "Only letters.", agent: "A dot is allowed." })', '@scanForInjects({\n' + I8 + '    intent: "Only letters.",\n' + I8 + '    agent:  "A dot or a dash is allowed."\n' + I8 + '})') && count(U(t), 'error') === 0, 'the agent lines of a scan are given anew in the block, and no human line is written: ' + JSON.stringify(t.slice(READY.indexOf('        @scan'), READY.indexOf('        @scan') + 150)));
  ok(res.fixed.length === 1 && res.fixed[0].at === 'table:T/scan:name' && res.fixed[0].kind === 'agent' && res.fixed[0].was.join() === 'A dot is allowed.' && res.fixed[0].now.join() === 'A dot or a dash is allowed.', 'and what went and what came is recorded: ' + JSON.stringify(res.fixed));
  res = K.applyReviewAnswer(A, give(A, [{ id: 'e2', agent: ['A dot is fine.'] }]), '2026-12-15', R0, {});
  const t2 = put(READY, res.edits || []);
  ok(t2 === READY.replace('@scanForInjects({ intent: "Only an address." })', '@scanForInjects({\n' + I8 + '    intent: "Only an address.",\n' + I8 + '    agent:  "A dot is fine."\n' + I8 + '})') && count(U(t2), 'error') === 0, 'a scan with an intent line and no agent line takes one: ' + JSON.stringify(t2.slice(READY.indexOf('@scanForInjects({ intent: "Only an address')).slice(0, 110)));
  // a decision that a builder records is an agent line of the scan, and is written as one
  const dec = K.decisionEdit(A, 'table:T/scan:mail', 'A dot is fine.');
  ok(!dec.error && count(U(put(READY, [dec.edit])), 'error') === 0 && put(READY, [dec.edit]).includes('@scanForInjects({ intent: "Only an address.",\n' + I8 + 'agent:  "A dot is fine." })'), 'a decision of a builder is one more agent line in the block of the scan: ' + (dec.error || JSON.stringify(put(READY, [dec.edit]).slice(READY.indexOf('@scanForInjects({ intent: "Only an address')).slice(0, 120))));
  const set = K.decisionSetEdit(A, 'table:T/scan:name', ['One line only.']);
  const ts = set.edit ? put(READY, [set.edit]) : '';
  ok(!set.error && ts === READY.replace('@scanForInjects({ intent: "Only letters.", agent: "A dot is allowed." })', '@scanForInjects({\n' + I8 + '    intent: "Only letters.",\n' + I8 + '    agent:  "One line only."\n' + I8 + '})') && count(U(ts), 'error') === 0, 'the agent lines of a scan given anew (kavana decide --set) are written without a human line: ' + (set.error || JSON.stringify(ts.slice(READY.indexOf('        @scan')).slice(0, 130))));
  const drop = K.decisionDropEdit(A, 'table:T/scan:name', 'A dot is allowed.');
  const td = drop.edit ? put(READY, [drop.edit]) : '';
  ok(!drop.error && count(U(td), 'error') === 0 && !/A dot is allowed/.test(td) && /Only letters\./.test(td), 'a line that a builder takes out leaves the block of the scan without it, and without a human line: ' + (drop.error || JSON.stringify(td.slice(READY.indexOf('        @scan')).slice(0, 130))));
  // the marks of a review are kept under the key of the clause, and a hand edit of the intent line is a change
  const seen = R0.seen['table:T'].words;
  ok(Object.keys(seen).sort().join() === 'scan:mail,scan:name' && seen['scan:name'].intent !== seen['scan:mail'].intent, 'a review remembers the lines of each scan under scan:<column>: ' + Object.keys(seen).join());
}

console.log('\n=== decision 38: the brief of a table with a scan, and of its database');
{
  const U = (src, side) => K.analyze({ 'a.kav': src }, side);
  const brief = (src, id) => { const A = U(src); return K.briefFor(A.units.find(u => u.id === id), A, null); };
  const CODE = (c) => '        code: one function under the line @scan("T.' + c + '"), in the region scan:' + c + '. Build the check that the intent line says, and add no check of your own.\n';
  const HUMAN = '        human   ' + SCAN_TEXT + '\n';
  const src = rcTable(['@min(2) @max(60)', '@secCol({ human: "a normal name", intent: "A name.", agent: "Letters." })', '@scanForInjects({ intent: "Only letters.", agent: "A dot is allowed.", agent: "A dash is allowed." })', 'name: text "The visitor\'s full name."',
    'mail: email', '@scanForInjects({ unclear: "Which signs?" })', 'note: text?', 'age: number'], '@sqlite @scanForInjects');
  const b = brief(src, 'table:T');
  ok(b.includes('    rules: at least 2 characters · at most 60 characters · a scan in words · a rule in words\n'), 'the rule is called a scan in words in the line of rules, and stands before the rule in words: ' + (/\n {4}rules: [^\n]*/.exec(b) || [''])[0]);
  ok(b.includes('    scan:\n' + HUMAN + '        intent  Only letters.\n        agent   A dot is allowed.\n        agent   A dash is allowed.\n' + CODE('name')), 'the block scan: holds the three lines, the sentence first, and the line that says where its code stands: ' + b.slice(b.indexOf('    scan:'), b.indexOf('    scan:') + 500));
  ok(b.indexOf('    in words:\n') > 0 && b.indexOf('    in words:\n') < b.indexOf('    scan:\n') && b.indexOf('    scan:\n') < b.indexOf('mail: email'), 'the block scan: comes after the block in words: of the same column, and before the next column');
  ok(b.includes('mail: email\n    rules: an e-mail address · a scan in words\n    scan:\n' + HUMAN + '        intent  (not reviewed yet)\n' + CODE('mail')), 'a scan that waits says that it is not reviewed yet, as every description does, and a column covered only by its database has the block too: ' + b.slice(b.indexOf('mail: email'), b.indexOf('mail: email') + 420));
  ok(b.includes('    scan:\n' + HUMAN + '        intent  UNCLEAR: Which signs?\n' + CODE('note')), 'a scan that is unclear says so');
  ok(b.includes('age: number\nWrite every schema line') || b.includes('age: number\n\n'), 'a column that cannot be scanned has no block: ' + (/age: number[^\n]*\n[^\n]*/.exec(b) || [''])[0]);
  ok(b.includes('## Clause keys               (the code of this unit is tagged with these keys, and with no other)\n[column:name]  [scan:name]  [column:mail]  [scan:mail]  [column:note]  [scan:note]  [column:age]\n'), 'the clause keys name the scans right after their columns: ' + (/## Clause keys[^\n]*\n[^\n]*/.exec(b) || [''])[0]);
  ok(b.includes('Write every schema line exactly as it stands, in the text of its column, and no other CHECK. Write the one function of every code: line. The other rules are held by the ready-made check of the server: write no code for them.\n'), 'the sentence that ends the list of columns of a table with code: lines says that every code: line has one function: ' + (/Write every schema line[^\n]*/.exec(b) || [''])[0]);
  ok(!/looks like an injection|ready-made check of the server does it/.test(b), 'no word of the old scan is left in the brief');
  // a table that has schema lines and no code: line (no rule in words and no scan) keeps the sentence as it was
  const plain = brief(rcTable(['@min(2) @max(60)', 'name: text', 'age: number'], '@sqlite'), 'table:T');
  ok(/\n {4}schema: /.test(plain) && !/\n {4}code: |\n {8}code: /.test(plain) && plain.includes('Write every schema line exactly as it stands, in the text of its column, and no other CHECK. The other rules are held by the ready-made check of the server: write no code for them.\n') && !plain.includes('Write the one function of every code: line.'), 'a table with schema lines and no code: line keeps the sentence as it was: ' + (/Write every schema line[^\n]*/.exec(plain) || [''])[0]);
  // a table that has a rule in words and no scan, and one that has only a scan: each has a code: line, so each has the new sentence
  const onlyWords = brief(rcTable(['@min(2)', '@secCol({ human: "a normal name", intent: "A name.", agent: "Letters." })', 'name: text'], '@sqlite'), 'table:T');
  ok(/\n {8}code: one function under the line @in_words\("T\.name"\)/.test(onlyWords) && onlyWords.includes('no other CHECK. Write the one function of every code: line. The other rules are held'), 'a table with a rule in words and no scan has the new sentence: ' + (/Write every schema line[^\n]*/.exec(onlyWords) || [''])[0]);
  const onlyScan = brief(rcTable(['@min(2)', '@scanForInjects({ intent: "Only letters." })', 'name: text'], '@sqlite'), 'table:T');
  ok(/\n {8}code: one function under the line @scan\("T\.name"\)/.test(onlyScan) && onlyScan.includes('no other CHECK. Write the one function of every code: line. The other rules are held'), 'a table with a scan and no rule in words has the new sentence: ' + (/Write every schema line[^\n]*/.exec(onlyScan) || [''])[0]);
  // a table with code: lines and no schema line (no database engine that holds a rule) has no such sentence at all
  const noSchema = brief(rcTable(['@scanForInjects({ intent: "Only letters." })', 'name: text'], '@postgres'), 'table:T');
  ok(/\n {8}code: one function under the line @scan\("T\.name"\)/.test(noSchema) && !/Write every schema line/.test(noSchema), 'a table with a code: line and no schema line has no sentence of the schema: ' + (/Write every schema line[^\n]*/.exec(noSchema) || [''])[0]);
  const own = brief(rcTable(['@scanForInjects({ intent: "Only letters." })', 'v: text'], '@sqlite'), 'table:T');
  ok(own.includes('    rules: a scan in words\n    scan:\n' + HUMAN + '        intent  Only letters.\n' + CODE('v')), 'a column with its own scan and a database that has none: the same block');
  // the database
  const d = brief(src, 'database:D');
  ok(d.includes('## Protection\n@scanForInjects     Every text column of this database has a scan of its own, built with its table. Write no code for it here.\n'), 'the line of the brief of the database about the scan: ' + (/## Protection\n[^\n]*/.exec(d) || [''])[0]);
  const d2 = brief(rcTable(['name: text'], '@sqlite @sqlParamsOnly @scanForInjects'), 'database:D');
  ok(d2.includes('## Protection\n@sqlParamsOnly      A value reaches a query only as a parameter. The tool checks it in the code of the server side.\n@scanForInjects     Every text column of this database has a scan of its own, built with its table. Write no code for it here.\n'), 'next to the line of @sqlParamsOnly, which is as it was');
  // the whole prompt of a build, and the work order of a plan, name the clause too
  const A = U(src);
  ok(/\[scan:name\]/.test(K.fullPrompt(A, null)) && /scan:note/.test(K.fullPrompt(A, null)), 'the brief of the whole project holds the clauses of the scans');
}

console.log('\n=== decision 38: the file of rules is the same for the same source');
{
  // The tool as it was before decision 38 wrote these bytes for these sources (every scan is written as a bare @scanForInjects, above each
  // column, above the database, or nowhere). The file does not know the descriptions, so the same source gives the same bytes when the
  // scans carry their intent lines, their agent lines, or the words of the review.
  const sha = (t) => createHash('sha256').update(t, 'utf8').digest('hex');
  const WITH_SCANS = { sha: 'c1ab2e67a45018a99d2ba7704532c6bd53e855bda928d3953fc98c8145eb6628', bytes: 3187 };
  const WITHOUT = { sha: '649adb277ef60e449e827e34a5a7bdf2718bac1fd56374fdcfeda32aefa228b7', bytes: 2623 };
  const HEAD = '@vue @python @tailwind\nwebsite S {\n    page Home at "/" {\n        WebpartsCommon.Form(collects: Lead, callbacks: [save])\n    }\n}\n';
  const LEAD = 'data Lead {\n    name: text\n    mail: email\n    site: url?\n    note: text?\n}\n';
  const FN = 'function save(lead: Lead) {\n    People.add(lead, age: 1)\n}\n';
  // how: 'own' a scan above each of the four columns, 'db' above the database, 'none' no scan. what(c): what stands above the column c
  const DB = (how, what) => (how === 'db' ? '@sqlite @sqlParamsOnly @scanForInjects' : '@sqlite') + '\ndatabase D {\n    table People {\n' +
    '        @min(2) @max(60) @regex("^[a-z ]+$")\n' + (how === 'own' ? '        ' + what('name') + '\n' : '') + '        name: text\n' +
    (how === 'own' ? '        ' + what('mail') + '\n' : '') + '        mail: email\n' +
    '        @max(200)\n' + (how === 'own' ? '        ' + what('site') + '\n' : '') + '        site: url?\n' +
    '        @secCol("a short note about the visitor")\n' + (how === 'own' ? '        ' + what('note') + '\n' : '') + '        note: text?\n' +
    '        age: number\n    }\n}\n';
  const bare = () => '@scanForInjects';
  const rules = (src) => K.rulesFileText(K.analyze({ 'a.kav': src }));
  const same = (title, src, want) => { const t = rules(src); ok(sha(t) === want.sha && Buffer.byteLength(t) === want.bytes, title + ': ' + Buffer.byteLength(t) + ' bytes, ' + sha(t).slice(0, 12) + (sha(t) === want.sha ? '' : '   WANTED ' + want.bytes + ' bytes, ' + want.sha.slice(0, 12))); };
  ok(typeof K.rulesFileText === 'function', 'there is a function that writes the file of rules');
  same('a bare scan above each column gives the bytes that the tool gave', HEAD + LEAD + DB('own', bare) + FN, WITH_SCANS);
  same('a bare scan above the database gives the same bytes', HEAD + LEAD + DB('db') + FN, WITH_SCANS);
  same('a source with no scan gives the bytes that the tool gave', HEAD + LEAD + DB('none') + FN, WITHOUT);
  same('a scan with its intent line above each column gives the same bytes as the bare scan', HEAD + LEAD + DB('own', c => '@scanForInjects({ intent: "Only what a ' + c + ' holds." })') + FN, WITH_SCANS);
  same('with agent lines too', HEAD + LEAD + DB('own', c => '@scanForInjects({ intent: "Only what a ' + c + ' holds.", agent: "A dot is allowed.", agent: "A dash is allowed." })') + FN, WITH_SCANS);
  same('a scan that is unclear is still a scan', HEAD + LEAD + DB('own', c => '@scanForInjects({ unclear: "What does a ' + c + ' hold?" })') + FN, WITH_SCANS);
  same('a scan in several lines', HEAD + LEAD + DB('own', c => '@scanForInjects({\n            intent: "Only what a ' + c + ' holds.",\n            agent:  "A dot is allowed."\n        })') + FN, WITH_SCANS);
  same('the database and a block above each column: both give one rule scan', HEAD + LEAD + DB('own', c => '@scanForInjects({ intent: "Only what a ' + c + ' holds." })').replace('@sqlite', '@sqlite @scanForInjects') + FN, WITH_SCANS);
  // the studio of the examples, as the specification gives it: the rule of its columns is in the file, once each
  const studio = K.rulesFileText(K.analyze(K.SAMPLES.studio.files));
  const leads = JSON.parse(studio).tables.Leads.map(c => c.column + ':' + c.rules.map(r => r.rule).join('+')).join(' ');
  ok(leads === 'name:min+max+scan+words email:email+scan message:max+scan received:', 'the studio, with its intent lines above its columns, has the rules of its columns as before: ' + leads);
  ok(!/intent|words"?\s*:\s*"/.test(studio.replace(/"rule": "words"/g, '')), 'and the file holds no line of any description');
}

console.log('\n=== decision 38: K134 does not know the scan');
{
  const ADD = (cols, line, dbDecs) => rcTable(cols, dbDecs) + 'function f() {\n    ' + line + '\n}\n';
  const attempts = ["x' OR '1'='1", 'a uNiOn SeLeCt 1', "admin'--", '<script>alert(1)</script>', "x'; DROP TABLE users", '" or 1=1', "x' or 1=1 --"];
  const ways = [['a bare scan above the column', ['@scanForInjects', 'note: text'], '@sqlite'], ['a scan with its intent line above the column', ['@scanForInjects({ intent: "No quote." })', 'note: text'], '@sqlite'],
    ['a scan above the database', ['note: text'], '@sqlite @scanForInjects'], ['a scan above the column and above the database', ['@scanForInjects', 'note: text'], '@sqlite @scanForInjects']];
  for (const [title, cols, db] of ways) for (const v of attempts) rcNone('a value that the old list refused in ' + title + ': ' + JSON.stringify(v) + ' -> no K134', ADD(cols, 'T.add(note: ' + JSON.stringify(v) + ')', db), /^K134$/);
  rcNone('a web address with the signs of an attempt, in a column of type url with the scan -> no K134', ADD(['@scanForInjects', 'site: url'], 'T.add(site: "https://example.com/?a=\';--")'), /^K134$/);
  // the other rules of the column are still looked at, and the scan next to them says nothing
  rcHas('a text longer than max is still K134, with the scan above the column', ADD(['@max(3)', '@scanForInjects', 'note: text'], 'T.add(note: "abcd")'), 'K134', "T.add gives the column 'note' the value \"abcd\", which does not meet its rule: at most 3 characters.");
  const two = rcDiags(ADD(['@max(3)', '@scanForInjects', 'note: text'], 'T.add(note: "x\' or 1=1")')).filter(d => d.code === 'K134');
  ok(two.length === 1 && /at most 3 characters\.$/.test(two[0].msg), 'and it is the one message of that rule, none for the scan: ' + two.map(d => d.msg).join(' | '));
}

console.log('\n=== decision 38: the list of entry points calls the scan a scan in words');
{
  const SRC = SR_PAGE([SR_FORM('save')]) + 'data Lead {\n    name: text\n    mail: email\n    note: text?\n}\n@sqlite\ndatabase D {\n    table People {\n        @min(3)\n        @scanForInjects\n        name: text\n        @scanForInjects({ intent: "Refuse a tag." })\n        mail: email\n        note: text?\n        age: number\n    }\n}\nfunction save(lead: Lead) {\n    People.add(lead, age: 1)\n}\n';
  const form = K.entryPoints(K.analyze({ 'a.kav': SRC })).find(e => e.kind === 'form');
  const want = ['name is written to People.name: at least 3 characters · a scan in words', 'mail is written to People.mail: an e-mail address · a scan in words'];
  ok(!!form && JSON.stringify(form.rules) === JSON.stringify(want), 'a field that reaches a scanned column has a line that says a scan in words, where the old words stood: ' + JSON.stringify(form && form.rules));
  const DB = SRC.replace('@sqlite\n', '@sqlite @scanForInjects\n');
  const dbForm = K.entryPoints(K.analyze({ 'a.kav': DB })).find(e => e.kind === 'form');
  ok(!!dbForm && JSON.stringify(dbForm.rules) === JSON.stringify(want.concat(['note is written to People.note: a scan in words'])), 'and so does a column that only the database scans: ' + JSON.stringify(dbForm && dbForm.rules));
  const text = K.entryPointsText(K.analyze({ 'a.kav': DB }));
  ok(text.includes('\n    rules: note is written to People.note: a scan in words\n') && !/injection attempt/.test(text), 'the lines of the list say it, and no word of the old scan stands in it');
  ok(K.ruleInWords({ rule: 'scan' }) === 'a scan in words' && K.ruleInWords({ rule: 'words' }) === 'a rule in words', 'the scan and the rule in words have their own labels');
}
// <<< decision 38: @scanForInjects is a rule in words whose sentence is built into the language

console.log('\n=== robustness: every prefix of every sample analyzes without throwing');
{
  let n = 0;
  for (const id of Object.keys(K.SAMPLES)) for (const f of Object.keys(K.SAMPLES[id].files)) {
    const text = K.SAMPLES[id].files[f];
    for (let i = 0; i <= text.length; i += 3) {
      const files = Object.assign({}, K.SAMPLES[id].files); files[f] = text.slice(0, i);
      try { const A = K.analyze(files); K.buildMap(A); K.entryPoints(A); A.units.forEach(u => K.briefFor(u, A, null)); K.computePlan(A, null); n++; }
      catch (e) { failures++; console.log('  FAIL: threw at ' + id + '/' + f + ' prefix ' + i + ': ' + e.stack.split('\n').slice(0, 3).join(' | ')); break; }
    }
  }
  console.log('  analyzed ' + n + ' prefixes');
}

console.log('\n' + (failures ? failures + ' FAILURE(S)' : 'ALL PASSED'));
process.exit(failures ? 1 : 0);
