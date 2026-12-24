// New words of the language: app, webapp, mobile-app and desktop-app stand where website stands, and freedom-zone.
//   node test14.mjs [the tool]      the tool: this argument, else KAVANA_TOOL, else the one of the plugin
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const TOOL = path.resolve(process.argv[2] || process.env.KAVANA_TOOL || path.join(dir, '..', '..', 'claude-plugin', 'tool', 'kavana.mjs'));
const code = ['core1.js', 'core2.js', 'core3.js', 'core4.js', 'samples.js', 'hebrew.js', 'hebrew-cli.js'].map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n') +
  '\n;globalThis.K = { analyze, parse, project, formatText, wordsLine, pendingDescriptions, applyReviewAnswer, reviewRequest, entryPoints, buildMap, addressAt, actionsFor, signInBrief, openedSince, PLACE_WORDS, KEYWORDS, DECL_KW };';
vm.runInThisContext(code, { filename: 'core-bundle.js' });
const K = globalThis.K;

let failures = 0;
const ok = (cond, msg) => { if (cond) console.log('  ok: ' + msg); else { failures++; console.log('  FAIL: ' + msg); } };
const part = (t) => console.log('\n=== ' + t);
const check = (src, more) => K.analyze(Object.assign({ 'site.kav': src }, more || {}));
const diags = (A) => A.order.flatMap((f) => A.files[f].diags);
const bad = (A) => diags(A).filter((d) => d.sev === 'error' || d.sev === 'warning').map((d) => d.code + ' ' + d.msg);
const errors = (A) => diags(A).filter((d) => d.sev === 'error').map((d) => d.code + ' ' + d.msg);
const unit = (A, id) => A.units.find((u) => u.id === id);
const keys = (A, id) => { const u = unit(A, id); return u ? u.clauses.map((c) => c.key).join() : 'no unit ' + id; };
const said = (w) => (w ? K.wordsLine(w, 'human') : '');
const applyFix = (text, fix) => (fix.type === 'edits' ? fix.edits : [fix.type === 'insert' ? { s: fix.at, e: fix.at, text: fix.text } : fix])
  .slice().sort((a, b) => b.s - a.s).reduce((t, e) => t.slice(0, e.s) + e.text + t.slice(e.e), text);
const applyEdits = (src, edits) => edits.slice().sort((a, b) => b.s - a.s).reduce((t, e) => t.slice(0, e.s) + e.text + t.slice(e.e), src);
// every fix of the errors, one after the other, until no error has one
const fixAll = (src) => { let text = src; for (let i = 0; i < 6; i++) { const d = diags(check(text)).find((x) => x.sev === 'error' && x.fix); if (!d) break; text = applyFix(text, d.fix); } return text; };

const PAGE = '    page Home at "/" {\n        webpart("a big title")\n    }\n';
const site = (head) => head + ' {\n' + PAGE + '}\n';

part('the words that stand where website stands');
{
  const wrong = [];
  [
    ['website Shop', 'website', 'Shop', ''],
    ['website("open all night") Shop', 'website', 'Shop', 'open all night'],
    ['app Sums', 'app', 'Sums', ''],
    ['app("iPhone only") Sums', 'app', 'Sums', 'iPhone only'],
    ['app Sums("iPhone only")', 'app', 'Sums', 'iPhone only'],
    ['app', 'app', 'App', ''],
    ['app("iPhone only")', 'app', 'App', 'iPhone only'],
    ['webapp Sums', 'webapp', 'Sums', ''],
    ['mobile-app Sums', 'mobile-app', 'Sums', ''],
    ['desktop-app("Windows") Sums', 'desktop-app', 'Sums', 'Windows'],
    ['@vue @python\napp Sums', 'app', 'Sums', '']
  ].forEach(([head, form, name, words]) => {
    const A = check(site(head)), w = A.website && A.website.node;
    const good = w && !bad(A).length && w.kind === 'website' && w.form === form && w.name === name && said(w.words) === words && unit(A, 'site').label === form + ' ' + name &&
      keys(A, 'site') === (form === 'website' && !words ? 'stack,theme,layout,routes' : 'stack,form,theme,layout,routes') && keys(A, 'page:Home') === 'route,composition,webpart:1';
    if (!good) wrong.push(head.replace('\n', ' ') + ': ' + JSON.stringify(w ? [w.form, w.name, said(w.words), bad(A), keys(A, 'site')] : bad(A)));
  });
  ok(wrong.length === 0, 'each app word, with words before or after the name, and with no name at all (the name is App): ' + wrong.join(' | '));
  const A = check(site('app("iPhone only") Sums'));
  const at = site('app("iPhone only") Sums').indexOf('iPhone');
  ok(unit(A, 'site').clauses[1].text === 'app iPhone only' && K.addressAt(A, 'site.kav', at).address === 'site/form' && K.pendingDescriptions(A).some((d) => d.address === 'site/form' && d.human === 'iPhone only'),
    'the clause site/form holds the word and its words, and the words wait for the review');
  ok(['app', 'webapp', 'mobile-app', 'desktop-app', 'freedom-zone'].every((w) => typeof K.PLACE_WORDS[w] === 'string' && !K.KEYWORDS.has(w) && !K.DECL_KW.has(w)), 'PLACE_WORDS says each word in a sentence, and none of them is reserved');
}

part('old sources keep their meaning, and their fingerprints');
{
  const uses = [
    ['a webpart', 'website Shop {\n    page Home at "/" {\n        app()\n        webapp()\n    }\n}\nwebpart app() {\n    webpart("x")\n}\nwebpart webapp() {\n    webpart("y")\n}\n'],
    ['a page', 'website Shop {\n    page app at "/" {\n        webpart("x")\n    }\n}\n'],
    ['a value', 'website Shop {\n    page Home at "/" {\n        webpart({\n            human:  "shows the list",\n            intent: "Shows {app}.",\n            agent:  ""\n        })\n    }\n}\nvar app = ["a"]\n'],
    ['a table', '@python\nwebsite Shop {\n    page Home at "/" {\n        webpart("x")\n    }\n}\n@sqlite\ndatabase Store {\n    table app {\n        name: text\n    }\n}\n'],
    ['a webpart freedom_zone', 'website Shop {\n    page Home at "/" {\n        freedom_zone()\n    }\n}\nwebpart freedom_zone() {\n    webpart("x")\n}\n'],
    ['a webpart called App beside an app with no name', 'app {\n    page Home at "/" {\n        App()\n    }\n}\nwebpart App() {\n    webpart("x")\n}\n']
  ];
  const wrong = uses.filter(([, src]) => bad(check(src)).length).map(([what, src]) => what + ': ' + bad(check(src)).join('; '));
  ok(wrong.length === 0, 'app stays an ordinary name: ' + wrong.join(' | '));

  // the fingerprints of the version before this feature (the new words): a change here would say that everything that is built changed
  const OLD = '@vue @python\nwebsite Shop {\n    theme { mood: "warm and calm" }\n    layout { body }\n    page Home at "/" {\n        webpart("a big title that greets the visitor")\n    }\n    page About at "/about" {\n        Card(product: "bread")\n    }\n}\n\nwebpart Card(product: text) {\n    webpart("shows {product} in a card")\n}\n\nvar Products = ["bread", "cake"]\n\n@sqlite\ndatabase Store {\n    table Orders {\n        name: text\n    }\n}\n\nfunction saveOrder(name: text) {\n    "write the order into {Orders}"\n}\n';
  const WERE = {
    'site': '2d1f5dd0 stack:91efeda3 theme:a27bdde9 layout:dbaa7975 routes:6208dfaa',
    'page:Home': '57858a8c route:afd27b5a composition:0c1b5040 webpart:1:55bf5734',
    'page:About': '7c447eeb route:3b8c1975 composition:315f380b',
    'webpart:Card': 'b8901fd4 signature:764bfe84 composition:0c1b5040 webpart:1:c7e380b0',
    'var:Products': '6c945faa value:0d0c8d27',
    'database:Store': 'eb3c3f03 engine:470c1b85 tables:7872110c',
    'table:Orders': '61d44511 column:name:a215fd3b',
    'function:saveOrder': '04cde5d5 signature:5ae2d719 line:1:08f8746e'
  };
  const now = {};
  check(OLD).units.forEach((u) => { now[u.id] = u.hash + ' ' + u.clauses.map((c) => c.key + ':' + c.hash).join(' '); });
  ok(JSON.stringify(now) === JSON.stringify(WERE), 'a project of the old words has the units and fingerprints that it had' + (JSON.stringify(now) === JSON.stringify(WERE) ? '' : ': ' + JSON.stringify(now)));
}

part('one website or app, and the words written another way');
{
  const two = [site('website Shop') + site('app Sums'), site('app') + site('webapp Sums')];
  ok(two.every((s) => diags(check(s)).some((d) => d.code === 'K011')) && diags(check(site('app Sums'), { 'more.kav': site('mobile-app Other') })).some((d) => d.code === 'K011'), 'two of them are one too many (K011)');
  const wrong = [];
  [['mobile_app Sums', 'mobile-app'], ['mobileapp Sums', 'mobile-app'], ['desktop_app Sums', 'desktop-app'], ['Webapp Sums', 'webapp'], ['web-app Sums', 'webapp'], ['App Sums', 'app']].forEach(([head, form]) => {
    const src = site(head), A = check(src), d = diags(A).find((x) => x.sev === 'error');
    const after = d && d.fix ? applyFix(src, d.fix) : '';
    if (errors(A).length !== 1 || !after || bad(check(after)).length || check(after).website.node.form !== form) wrong.push(head + ': ' + errors(A).join('; '));
  });
  ['freedom_zone Adder {\n    "adds"\n}', 'freedomzone {\n    "adds"\n}', 'FreedomZone Adder {\n    "adds"\n}', 'freedom-zone("adds")', 'freedom-zone Adder "adds"', 'freedom-zone Adder {\n    adds all the numbers\n}', 'freedom-zone Adder {\n    add "every" number\n}'].forEach((z) => {
    const src = site('app Sums') + '\n' + z + '\n', A = check(src), after = fixAll(src);
    const last = check(after), u = last.units.find((x) => x.kind === 'zone');
    if (errors(A).length !== 1 || bad(last).length || !u || !u.node.words || !said(u.node.words).match(/add/)) wrong.push(z.replace(/\n */g, ' ') + ': ' + errors(A).join('; ') + ' => ' + bad(last).join('; '));
  });
  [
    'website Shop {\n    page Home at "/" {\n        freedom-zone("draws")\n    }\n}\n',
    'website Shop {\n    page Home at "/" {\n        freedom-zone Chart {\n            "draws"\n        }\n    }\n}\n',
    'website Shop {\n    page Home at "/" {\n        freedom_zone {\n            "draws"\n        }\n    }\n}\n',
    'website Shop {\n    page Home at "/" {\n        new freedom-zone {\n            "draws"\n        }\n    }\n}\n'
  ].forEach((src) => {
    const A = check(src), after = fixAll(src), last = check(after);
    if (errors(A).length !== 1 || bad(last).length || keys(last, 'page:Home') !== 'route,composition,webpart:1') wrong.push(src.split('\n')[2].trim() + ': ' + errors(A).join('; ') + ' => ' + bad(last).join('; '));
  });
  ok(wrong.length === 0, 'mobile_app, freedom_zone, a zone without braces or quotes: one error each, and its fix: ' + wrong.join(' | '));
  const stray = [site('website Shop') + 'function f() {\n    freedom-zone {\n        "x"\n    }\n}\n', site('website Shop') + 'var mobile-app = 1\n'];
  ok(stray.every((s) => errors(check(s)).length > 0), 'a zone in a function, and a name with a - , are errors');
}

part('freedom-zone at the top of a file and in the website');
{
  const LONG = '"""\n    Draw {nothing} here: { and } stay.\n    Second line.\n    """';
  const src = 'app Sums {\n' + PAGE + '    freedom-zone {\n        "the first"\n    }\n}\n\n@effort(5) @note("why")\nfreedom-zone Zone {\n    "the second"\n}\n\nfreedom-zone {\n    ' + LONG + '\n}\n';
  const A = check(src);
  const zones = A.units.filter((u) => u.kind === 'zone');
  ok(!errors(A).length && !diags(A).some((d) => d.code === 'K500' || d.code === 'K300') && zones.map((u) => u.id).join() === 'zone:Zone2,zone:Zone,zone:Zone3' &&
    zones.every((u) => u.clauses.map((c) => c.key).join() === 'about' && !u.deps.length), 'zones with no name are Zone2 and Zone3, past the name that one of them has; no "never used": ' + zones.map((u) => u.id).join() + ' ' + bad(A).join('; '));
  ok(A.website.node.zones.length === 1 && A.website.node.zones[0].kind === 'zone' && said(unit(A, 'zone:Zone3').node.words) === 'Draw {nothing} here: { and } stay.\nSecond line.' &&
    unit(A, 'zone:Zone').effortSet === 5 && unit(A, 'zone:Zone3').effortGuess === 3 && unit(A, 'zone:Zone3').clauses[0].text === 'Draw {nothing} here: { and } stay.\nSecond line.',
    'a zone in the website is in website.zones; a """ text is taken as it is, braces and all; a zone counts 3');
  const warns = check(site('website Shop') + '@python @wow\nfreedom-zone {\n    "x"\n}\n');
  ok(!errors(warns).length && diags(warns).some((d) => d.code === 'K032' && d.msg.endsWith('not on a freedom-zone.')) && diags(warns).some((d) => d.code === 'K030'), 'a decorator that does not belong on a zone is a warning, as is an unknown one');
  ok(diags(check(site('website Shop') + 'freedom-zone Adder {\n}\n')).some((d) => d.code === 'K102') && diags(check(site('website Shop') + 'freedom-zone Adder {\n    ""\n}\n')).some((d) => d.code === 'K301'), 'a zone with no words says so');
  const points = K.entryPoints(A).filter((p) => p.kind === 'zone');
  ok(points.map((p) => p.where).join() === 'zone:Zone2,zone:Zone,zone:Zone3' && /address, a port, a file or a program/.test(points[0].accepts) && K.buildMap(A).nodes.filter((n) => n.kind === 'zone').length === 3,
    'every zone is an entry point and a box of the map, though nothing names it: ' + points.map((p) => p.where).join());
  ok(K.formatText(src) === src, 'formatting leaves the new forms as they are');
}

part('a zone inside a page, a webpart and the layout, and a zone named in braces');
{
  const src = 'website Shop {\n    layout {\n        freedom-zone {\n            "a clock"\n        }\n        body\n    }\n    page Home at "/" {\n        var chart = freedom-zone {\n            "a chart"\n        }\n        webpart({\n            human:  "a sum",\n            intent: "Shows the sum that {Adder} works out.",\n            agent:  ""\n        })\n        Box()\n    }\n}\n\nwebpart Box() {\n    return freedom-zone {\n        "a box"\n    }\n}\n\nfreedom-zone Adder {\n    "adds"\n}\n';
  const A = check(src);
  const link = A.refs.find((r) => r.kind === 'zone' && r.name === 'Adder');
  ok(!errors(A).length && !diags(A).some((d) => d.code === 'K300') && link && link.target && src.slice(link.target.s, link.target.e) === 'Adder' && unit(A, 'page:Home').deps.indexOf('zone:Adder') >= 0,
    'a zone named in braces is a link, and the unit that names it depends on it: ' + bad(A).join('; '));
  const inPage = A.website.node.pages[0].body.stmts[0], inBox = A.decls.get('Box').node.body.stmts[0].value;
  ok(inPage.kind === 'custom' && inPage.zone === true && inBox.kind === 'custom' && inBox.zone === true && keys(A, 'page:Home') === 'route,composition,webpart:1,webpart:2' && keys(A, 'webpart:Box') === 'signature,composition,webpart:1' &&
    unit(A, 'page:Home').clauses[1].text.indexOf('var chart = freedom-zone#1') === 0, 'inside, it is a webpart from words with zone: true, and its clause is webpart:N');
  const points = K.entryPoints(A).filter((p) => p.kind === 'zone').map((p) => p.where).join();
  ok(points === 'zone:Adder,page:Home/webpart:1,webpart:Box/webpart:1,site/layout', 'the zones inside are entry points too: ' + points);
}

part('the review reads the words of a zone and of an app, and writes them');
{
  const src = 'app("iPhone only") {\n' + PAGE.replace('webpart("a big title")', 'freedom-zone {\n            "a chart"\n        }') + '}\n\nfreedom-zone Adder {\n    """\n    adds {all} numbers\n    """\n}\n\nfreedom-zone Log {\n\n    "keeps a log"\n\n}\n';
  const A = check(src), P = K.pendingDescriptions(A);
  const EXPECTED = 'in app(...) and in a freedom-zone they are expected';
  ok(P.map((d) => d.address).join() === 'site/form,page:Home/webpart:1,zone:Adder/about,zone:Log/about' && K.reviewRequest(A).includes(EXPECTED) && !K.reviewRequest(check(site('website Shop'))).includes(EXPECTED),
    'the words wait for the review, and the request says that words about how to build are expected: ' + P.map((d) => d.address).join());
  const res = K.applyReviewAnswer(A, { verdict: 'ready', descriptions: P.map((d) => ({ id: d.id, intent: 'Intent of ' + d.id + '.', agent: ['one decision'] })), findings: [], units: {} }, '2026-12-24');
  const out = applyEdits(src, res.edits), B = check(out);
  ok(!res.error && res.edits.length === 4 && !bad(B).length && !K.pendingDescriptions(B).length && B.words.every((w) => w.state === 'ok') && B.units.map((u) => u.id).join() === A.units.map((u) => u.id).join() &&
    out.includes('"""\n    adds {all} numbers\n    """') && out.includes('app({') && unit(B, 'zone:Log').clauses[0].text === 'Intent of d4.\n(human) keeps a log\n(agent) one decision',
    'the three lines are written into the braces, the human text stays as written: ' + (res.error || bad(B).join('; ')));
}

part('the Hebrew twins');
{
  // a Hebrew site is read from right to left and in Hebrew: its English twin says so
  const en = '@rtl @lang("he") app("iPhone only") {\n    page Home at "/" {\n        webpart("a field")\n        freedom-zone {\n            "a canvas"\n        }\n    }\n}\n\nfreedom-zone {\n    "adds"\n}\n';
  const he = 'אפליקציה("iPhone only") {\n    עמוד Home בכתובת "/" {\n        רכיב("a field")\n        אזור_חופשי {\n            "a canvas"\n        }\n    }\n}\n\nאזור_חופשי {\n    "adds"\n}\n';
  const P = K.project({ 'site.kav': he }, {});
  const A = check(en), B = K.analyze({ 'site.kav': P['site.kav'].text });
  const show = (X) => X.units.map((u) => u.id + ' ' + u.sourceHash).join(', ');
  ok(!bad(A).length && !bad(B).length && show(A) === show(B), 'the same units: ' + show(B) + (show(A) === show(B) ? '' : '   IN ENGLISH ' + show(A)) + (bad(A).concat(bad(B)).length ? ' ' + bad(A).concat(bad(B)).join('; ') : ''));
}

part('comments, a missing }, and words written outside the braces of a zone');
{
  // what stands between the braces of a zone beside its words stays when the words are written anew
  const src = site('website Shop').replace('webpart("a big title")', 'freedom-zone { /* one */ "a chart" }') + '\nfreedom-zone Adder {\n    // why it is small\n    "a WebAssembly adder" // and fast\n}\n';
  const A = check(src), P = K.pendingDescriptions(A);
  const res = K.applyReviewAnswer(A, { verdict: 'ready', descriptions: P.map((d) => ({ id: d.id, intent: 'Intent.', agent: ['one decision'] })), findings: [], units: {} }, '2026-12-24');
  const out = applyEdits(src, res.edits || []);
  ok(!res.error && !bad(check(out)).length && out.includes('{\n            /* one */\n            human:  "a chart",') &&
    out.includes('freedom-zone Adder {\n    // why it is small\n    human:  "a WebAssembly adder",\n    intent: "Intent.",\n    agent:  "one decision"\n    // and fast\n}'),
    'kavana review apply keeps the comments in the braces of a zone: ' + (res.error || JSON.stringify(out.slice(out.indexOf('freedom-zone')))));
  const at = src.indexOf('"a WebAssembly');
  const writes = K.actionsFor(A, 'site.kav', at, at).filter((a) => /three lines|exactly what I mean/.test(a.title)).map((a) => applyEdits(src, a.edits));
  ok(writes.length === 2 && writes.every((x) => x.includes('// why it is small\n    human:  "a WebAssembly adder",') && x.includes('// and fast\n}')), 'the two fixes of the editor keep them too: ' + writes.length);
  const move = K.actionsFor(A, 'site.kav', src.indexOf('"a chart"'), src.indexOf('"a chart"')).find((a) => a.kind === 'refactor');
  const moved = move ? check(applyEdits(src, move.edits)) : null, box = moved && moved.decls.get('NewPart');
  ok(!!box && !errors(moved).length && box.node.body.stmts[0].zone === true, 'a freedom-zone that is moved into a webpart of its own stays a freedom-zone');

  // a } that is missing before a declaration that starts with a new word
  const open = [
    site('website Shop') + 'webpart Box() {\n    webpart("a")\nfreedom-zone Adder {\n    "a WebAssembly adder"\n}\n',
    '@python\nfunction f() {\n    "adds"\n' + site('app Sums'),
    '@python\nfunction f() {\n    "adds"\n' + site('app("brief")'),
    'website Shop {\n    layout {\n        body\n    freedom-zone Adder {\n        "adds"\n    }\n' + PAGE + '}\n'
  ];
  const told = open.map((x) => errors(check(x)));
  ok(told.every((list) => list.length === 1 && /never closed/.test(list[0])) && !!check(open[1]).website, 'one error that says what is never closed: ' + told.map((l) => l.join('; ')).join(' | '));
  ok(!errors(check('website Shop {\npage Home at "/" {\nfreedom-zone {\n"a clock"\n}\nwebpart("x")\n}\n}\n')).length, 'a zone in a page of a source with no indentation is no declaration');
  // a } that is missing at the end of a zone, with a text or with none
  const second = 'freedom-zone {\n    "the second"\n}\n';
  const zones = [
    'freedom-zone A {\n    "the first"\n' + site('app Sums'),
    'freedom-zone A {\n' + site('mobile-app'),
    site('website Shop') + 'freedom-zone A {\n    "the first"\n' + second,
    site('website Shop') + 'freedom-zone A {\n' + second,
    'website Shop {\n' + PAGE + '    freedom-zone A {\n        "the first"\n    freedom-zone B {\n        "the second"\n    }\n}\n',
    'website Shop {\n    page Home at "/" {\n        freedom-zone {\n            "the first"\n        freedom-zone {\n            "the second"\n        }\n    }\n}\n',
    'website Shop {\n    freedom-zone A {\n' + PAGE + '}\n'
  ].map((x) => errors(check(x)));
  ok(zones.every((list) => list.length === 1 && list[0] === 'K001 Expected \'}\' to close the freedom-zone.'), 'a zone that is not closed, before an app, another zone or a page: that one error: ' + zones.map((l) => l.join('; ')).join(' | '));

  // words outside the braces, and freedom zone written in two words: the fixes give a source that is clean, and lose nothing
  const wrong = [
    'freedom-zone Adder "a WebAssembly adder" {\n}', 'freedom-zone "Adder" {\n    "a WebAssembly adder"\n}', 'freedom-zone("a WebAssembly adder") Adder {\n}',
    'freedom-zone("a WebAssembly adder") Adder', 'freedom zone Adder {\n    "a WebAssembly adder"\n}'
  ].map((z) => {
    const after = fixAll(site('website Shop') + z + '\n'), B = check(after), u = B.units.find((x) => x.kind === 'zone');
    return !bad(B).length && u && u.name === 'Adder' && said(u.node.words) === 'a WebAssembly adder' ? '' : z.replace(/\n */g, ' ') + ' => ' + JSON.stringify(after.slice(after.indexOf('freedom'))) + ' ' + bad(B).join('; ');
  }).filter(Boolean);
  ok(!wrong.length, 'words before the braces, a name in quotes and two words: each fix keeps the name and the words: ' + wrong.join(' | '));
  const both = diags(check(site('website Shop') + 'freedom-zone Adder "what it is" {\n    "a WebAssembly adder"\n}\n')).filter((d) => d.sev === 'error');
  ok(both.length === 1 && !both[0].fix, 'words outside and inside: one error, and no fix that throws one of them away');
  const inPage = fixAll(site('website Shop').replace('webpart("a big title")', 'freedom zone "a chart"'));
  ok(!bad(check(inPage)).length && inPage.includes('freedom-zone { "a chart" }') && !diags(check(site('website Shop').replace('webpart("a big title")', 'freedom zone "a chart"'))).some((d) => d.fix && d.fix.type === 'createPart'),
    'freedom zone in a page is read as the word, and no webpart is offered for it: ' + bad(check(inPage)).join('; '));
  const api = check('@python\napp {\n' + PAGE + '}\n@sqlite\ndatabase D {\n    table items {\n        name: text\n    }\n}\napi {\n    App("the items")\n}\n');
  ok(!errors(api).length, 'an api entry may be called App beside an app with no name: ' + errors(api).join('; '));
}

part('the built tool');
{
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'kavana-words-'));
  try {
    fs.mkdirSync(path.join(folder, 'src'));
    fs.writeFileSync(path.join(folder, 'src', 'site.kav'), site('webapp("works without internet") Sums') + '\nfreedom-zone Adder {\n    "a small WebAssembly module"\n}\n');
    const run = spawnSync(process.execPath, [TOOL, 'check', '--dir', folder, '--date', '2026-12-24'], { encoding: 'utf8', timeout: 60000 });
    ok(run.status === 0 && /0 errors/.test(run.stdout || ''), 'kavana check takes a project with an app and a freedom-zone' + (run.status === 0 ? '' : ': ' + (run.stdout || '') + (run.stderr || '')));
  } finally { fs.rmSync(folder, { recursive: true, force: true }); }
}

part('what the builders, the checker and the log get of an app and its freedom-zones');
{
  // made-up agents build a small app with two zones: one of its own, and one in a page
  const top = fs.mkdtempSync(path.join(os.tmpdir(), 'kavana-zones-')), folder = path.join(top, 'p');
  try {
    const put = (files) => { for (const [n, t] of Object.entries(files)) { const f = path.join(folder, n); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t, 'utf8'); } };
    const read = (n) => fs.readFileSync(path.join(folder, n), 'utf8');
    const run = (...args) => {
      const r = spawnSync(process.execPath, [TOOL, ...args, '--dir', folder, '--date', '2026-12-24'], { encoding: 'utf8', timeout: 60000,
        env: { ...process.env, KAVANA_HOME: path.join(top, 'home'), CLAUDE_CODE_EFFORT_LEVEL: '', CLAUDE_CODE_SUBAGENT_MODEL: '' } });
      return (r.stdout || '') + (r.stderr || '');
    };
    const step = (out) => (/^(STEP|STOP|DONE)\b[^\n]*/m.exec(out) || [''])[0];
    const words = (human, intent) => 'human: "' + human + '",\n    intent: "' + intent + '",\n    agent: ""';
    put({ 'kavana.json': '{ "kavana": "0.3", "source": "src", "output": "app" }\n', 'src/site.kav': '@python @vue\nmobile-app("iPhone only") PushUps {\n    page Home at "/" {\n' +
      '        webpart({ ' + words('the push-ups of today', 'Show the push-ups of today.') + ' })\n        freedom-zone {\n    ' + words('a snail that crawls over the page, drawn in zig', 'A snail that crawls, drawn in Zig.') +
      '\n        }\n    }\n}\n\nfreedom-zone Counter {\n    ' + words('counts the push-ups in Rust and adds each set to {Sets}', 'Count the push-ups in Rust and add each set to {Sets}.') +
      '\n}\n\n@sqlite\ndatabase Data {\n    table Sets "Every set." {\n        @min(1) @max(500)\n        count: number "How many."\n    }\n}\n' });
    const EFFORT = { site: 2, 'page:Home': 1, 'zone:Counter': 5, 'database:Data': 1, 'table:Sets': 1 };
    const review = () => {
      const request = read('.kavana/review-request.md'), about = /"about": "(\w+)"/.exec(request);
      const units = {};
      for (const [id, n] of Object.entries(EFFORT)) units[id] = { effort: n };
      put({ '.kavana/review-answer.json': JSON.stringify({ source: /"source": "([0-9a-f]+)"/.exec(request)[1], ...(about ? { about: about[1] } : {}), verdict: 'ready', summary: 'Push-ups.',
        descriptions: [...request.matchAll(/^ {2}([de]\d+) /gm)].map((m) => ({ id: m[1], intent: 'Only on an iPhone.' })), findings: [], units }) });
    };
    const FILE = { site: 'app/main.py', 'page:Home': 'app/pages/home.vue', 'zone:Counter': 'app/zones/counter/main.rs', 'database:Data': 'app/db/schema.sql', 'table:Sets': 'app/db/sets.sql' };
    const mark = (f, t) => (f.endsWith('.py') ? '# ' + t : f.endsWith('.vue') ? '<!-- ' + t + ' -->' : f.endsWith('.rs') ? '// ' + t : '-- ' + t);
    const briefs = {};
    let made = 0;
    // every agent of a step does its work: a plan, or a region for each clause key of its brief
    const work = (out) => {
      for (const m of out.matchAll(/^\d+\. \S+(?: {3}model: \S+)? {8}(\S+)\nbrief: (.+)\nframe: .+\nproject: .+\n(report|plan): (.+)$/gm)) {
        const [, id, brief, kind, answer] = m, text = fs.readFileSync(brief, 'utf8');
        briefs[id] = briefs[id] || text;
        if (kind === 'plan') { fs.writeFileSync(answer, 'Write it as the brief says.\n'); continue; }
        const f = FILE[id], keys = /^## Clause keys[^\n]*\n(.+)$/m.exec(text), lines = [mark(f, 'kavana:unit ' + id)];
        for (const k of keys[1].matchAll(/\[([^\]]+)\]/g)) if (k[1] !== 'stack') lines.push(mark(f, 'kavana:clause ' + k[1]), 'x = "' + k[1] + ' ' + (++made) + '"', mark(f, 'kavana:end'));
        put({ [f]: lines.join('\n') + '\n' });
        if (id === 'site') put({ 'app/FRAME.md': '# The frame\n\n## Commands\nbuild:   npm run build\nshow:    npm run dev\nopen:    http://localhost:5173\n' });
        fs.writeFileSync(answer, 'FILES\n' + f + '\n');
      }
    };
    // the steps of a build until what the caller waits for: by default until it is done
    const sheets = [];
    const build = (until) => {
      let out = run('next');
      for (let i = 0; i < 12 && !(until && until.test(step(out))); i++) {
        const s = step(out);
        if (s.startsWith('STEP: REVIEW ')) { review(); out = run('next'); }
        else if (s.startsWith('STEP: BUILD')) { work(out); out = run('next'); }
        else if (s.startsWith('STEP: THE BUILD OF THE TECHNOLOGY')) out = run('next', '--ok');
        else if (s.startsWith('STEP: CHECK ')) { for (const m of out.matchAll(/^sheet: (.+)$/gm)) sheets.push(fs.readFileSync(m[1], 'utf8')); out = run('next', '--ok'); }
        else break;
      }
      return out;
    };
    let out = build();
    const site = briefs.site || '', zone = briefs['zone:Counter'] || '', home = briefs['page:Home'] || '', sheet = sheets.join('\n');
    ok(site.includes('## Technology                (the lines above mobile-app, as written)\n@python @vue') && site.includes('mobile-app: An app for iPhone and Android, unless the words name one. The pages are its screens.\n' +
      'Use the technology that the lines above name.') && site.includes('[form]\n    human   iPhone only') && /## Freedom-zones[^\n]*\nzone:Counter +Count the push-ups[^\n]*\npage:Home\/webpart:2 +A snail/.test(site) &&
      site.includes('zone:Counter  (freedom-zone)  Count the push-ups') && site.includes('## Think secure'), 'the brief of the frame says what the app is, and lists the zones');
    ok(zone.includes('kind      freedom-zone') && zone.includes('## Build                     (what its words ask for)\n[about]\n    human   counts the push-ups') && zone.includes('count: number   rules: at least 1') &&
      zone.includes('## Think secure') && zone.includes('## Freedom\nBuild what the words ask for') && zone.includes('It opens no address, port, file or program that its words do not ask for.') && zone.includes('\n[about]\n\n'),
      'the brief of a zone: its words, the tables that they name, the protections and what it may do');
    ok(home.includes('a freedom-zone, see [webpart:2]') && home.includes('[webpart:2]  freedom-zone\n') && /## Freedom-zone +\(\[webpart:2\]\)\n- Build what/.test(home) && home.includes('## Think secure'),
      'the brief of a page with a zone in it says what that zone may do');
    ok(sheet.includes('[form]     what this project is') && sheet.includes('[about]    a freedom-zone') && sheet.includes('[webpart:2]    a freedom-zone') &&
      sheet.includes('6. Does it open an address, a port, a file or a program that its words do not ask for?'), 'the check asks what a zone opens');
    const missing = () => (fs.existsSync(path.join(folder, '.kavana/missing.md')) ? read('.kavana/missing.md') : '');
    const log = missing();
    ok(step(out).startsWith('DONE') && log.includes('freedom-zone Counter: counts the push-ups in Rust and adds each set to {Sets} → built in .rs files') &&
      log.includes('freedom-zone in page Home: a snail that crawls over the page, drawn in zig → built in .vue files'), 'each zone that is built is written into .kavana/missing.md: ' + step(out));
    ok(out.includes('\nNobody has looked at the app yet.\n') && out.includes('the one command that shows the app.'), 'the last step of an app says app, not site');
    ok(run('map').includes('freedom-zones: Counter\n'), 'kavana map lists the zones');
    put({ 'src/site.kav': read('src/site.kav').replace('"iPhone only"', '"iPhone and iPad"') });
    out = build(/^STEP: BUILD THE FRAME/);
    ok(step(out).startsWith('STEP: BUILD THE FRAME'), 'other words of the app are a new frame: ' + step(out));
    out = build();
    ok(step(out).startsWith('DONE') && missing() === log, 'and a zone is noted once: ' + step(out));
    // a zone that does not pass at its last try stops the build, as a protection does
    put({ 'src/site.kav': read('src/site.kav').replace('counts the push-ups in Rust and adds', 'counts the push-ups in Rust, adds').replace('Count the push-ups in Rust and add', 'Count the push-ups in Rust, add') });
    const map = read('app/kavana-map.json');
    const fail = () => { put({ '.kavana/failed.txt': 'zone:Counter/about: the words ask for a count, and the code holds none\n' }); return run('next', '--failed'); };
    build(/^STEP: CHECK /);
    fail(); build(/^STEP: CHECK /);
    out = fail();
    ok(step(out).startsWith('STEP: A UNIT FAILED AT EVERY EFFORT LEVEL'), 'two failures at the last effort level leave one more try: ' + step(out));
    run('next', '--retry'); build(/^STEP: CHECK /);
    out = fail();
    ok(step(out).startsWith('STOP: A UNIT FAILED AT EVERY EFFORT LEVEL') && read('app/kavana-map.json') === map, 'a zone that does not pass at its last try stops the build, and nothing is recorded: ' + step(out));
  } finally { fs.rmSync(top, { recursive: true, force: true }); }
}

part('who may use an app and its freedom-zones (@auth)');
{
  const src = (site, zone) => 'role Owner\n\n' + site + '@python\napp Sums {\n    page Home at "/" {\n        webpart("a big title that opens {Chat}")\n    }\n    @auth(Owner, "google account")\n    page Admin at "/admin" {\n' +
    '        webpart("buttons that open {Reader} and {Chat}")\n    }\n}\n\nfreedom-zone Reader {\n    "reads a file on port 9000"\n}\n\nfreedom-zone Chat {\n    "a chat over a WebSocket"\n}\n\n' + zone + 'freedom-zone Status {\n    "a status address"\n}\n';
  const open = check(src('', '')), app = check(src('@auth\n', '')), own = check(src('', '@auth(Owner)\n'));
  const access = (A, id) => { const u = unit(A, id), c = u && u.clauses.find((x) => x.key === 'access'); return c ? c.text : ''; };
  ok(!errors(open).length && keys(open, 'zone:Reader') === 'about,access' && /signed-in visitors with the role Owner/.test(access(open, 'zone:Reader')) && keys(open, 'zone:Chat') === 'about' && keys(open, 'zone:Status') === 'about',
    'a zone that only closed pages name is closed with them; one that an open page names, or no page, is open: ' + errors(open).join(' | '));
  ok(!errors(app).length && keys(app, 'page:Home').endsWith(',access') && keys(app, 'zone:Chat') === 'about,access' && app.auths.some((x) => x.where === 'above app'),
    '@auth above app closes every page, and the zones that only they name');
  ok(!errors(own).length && keys(own, 'zone:Status') === 'about,access' && /signed-in visitors with the role Owner/.test(access(own, 'zone:Status')) && !/@auth/.test(unit(own, 'zone:Status').clauses[0].text),
    '@auth stands above a freedom-zone, with the clause access: ' + errors(own).join(' | '));
  ok(errors(check(src('', '@auth\n@auth(Owner)\n'))).some((m) => m.startsWith('K031 Who may use a freedom-zone is written once')), 'two @auth lines above a zone are one too many');
  const old = bad(K.analyze({ 'site.kav': src('@auth\n', '@auth\n') }, {}, {}, undefined, { existing: true }));
  ok(old.some((m) => m.startsWith('K402 The app asks for sign-in.')) && old.some((m) => m.startsWith("K402 The freedom-zone 'Status' asks for sign-in.")), 'in code that exists, the sign-in of the app and of a zone is described, not checked');
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'kavana-who-'));
  try {
    fs.mkdirSync(path.join(folder, 'src'));
    fs.writeFileSync(path.join(folder, 'src', 'site.kav'), src('', '@auth(Owner)\n'));
    const run = (...args) => { const r = spawnSync(process.execPath, [TOOL, ...args, '--dir', folder, '--date', '2026-12-24'], { encoding: 'utf8', timeout: 60000 }); return (r.stdout || '') + (r.stderr || ''); };
    const zone = run('brief', 'zone:Status'), site = run('brief', 'site'), points = run('entry');
    ok(zone.includes('## Who may use it') && zone.includes('report NONE zone:Status/access:') && zone.includes('\n[about]  [access]\n'), 'the brief of a closed zone says who may use it, and asks for its region');
    ok(site.includes('  the freedom-zone Status: signed-in visitors with the role Owner') && site.includes('  the freedom-zone Chat  (an open page and a closed page use it)'), 'the brief of the frame lists the zones among the closed and the open');
    ok(/\[zone\] freedom-zone Status {2}\(zone:Status\)\n {4}a status address · only signed-in visitors with the role Owner\n/.test(points), 'the entry points say who may use a zone');
  } finally { fs.rmSync(folder, { recursive: true, force: true }); }

  // A zone with an @auth of its own, named by the pages P1, P2 with theirs: the stricter one holds, for each page.
  // home: what the webpart of the open page Home says
  const kitchen = (own, pages, home) => 'role Owner\nrole Chef\nrole Cook\n\n@python\napp Sums {\n    page Home at "/" {\n        webpart(' + (home || '"a big title"') + ')\n    }\n' +
    pages.map((a, i) => '    ' + a + ' page P' + (i + 1) + ' at "/p' + (i + 1) + '" {\n        webpart("opens {Kitchen}")\n    }\n').join('') + '}\n\n' + own + '\nfreedom-zone Kitchen {\n    "a chat over a WebSocket"\n}\n';
  const warned = (A) => diags(A).filter((d) => d.sev === 'warning' && d.code === 'K402').map((d) => d.msg);
  const O = 'signed-in visitors with the role Owner', CHEF = 'signed-in visitors with the role Chef', ME = ' (above the freedom-zone Kitchen: only me)';
  // own, pages, the clause access, and the role that the warning names with those that may use the zone ('' and nothing: no warning)
  const rows = [
    ['@auth', ['@auth(Owner)'], O, 'Owner', 'Owner'],
    ['@auth(Owner)', ['@auth'], O, ''],
    ['@auth(Chef)', ['@auth(Owner)'], CHEF + ' and the role Owner', 'Owner', 'Chef and the role Owner'],
    ['@auth("only me")', ['@auth(Owner)'], O + ME, 'Owner', 'Owner'],
    ['@auth', ['@auth(Owner)', '@auth(Cook)'], O + ' or signed-in visitors with the role Cook', 'Owner or Cook', 'Owner or Cook'],
    ['@auth(Chef)', ['@auth(Owner)', '@auth(Cook)'], CHEF + ' and the role Owner or ' + CHEF + ' and the role Cook', 'Owner or Cook', 'Chef and the role Owner, or the role Chef and the role Cook'],
    ['@auth(Owner)', ['@auth(Owner)', '@auth(Cook)'], O, ''],
    ['@auth("only me")', ['@auth("only me")'], 'signed-in visitors' + ME, ''],   // the same words once
    ['@auth', ['@auth("only me")'], 'signed-in visitors (above the page P1: only me)', ''],   // words alone are not warned about
    ['@auth("only me")', ['@auth(Owner, "google account")'], O + ME + ' and (above the page P1: google account)', 'Owner', 'Owner'],
    ['@auth(Chef)', ['@auth(Owner)'], CHEF, '', '', '"opens {Kitchen}"'],   // an open page beside an Owner page
    ['@auth(Chef)', [], CHEF, '']   // no page
  ];
  const off = rows.map(([own, pages, want, role, who, home]) => {
    const A = check(kitchen(own, pages, home)), msg = role ? ["The pages that name the freedom-zone 'Kitchen' ask for the role " + role + ', and its own @auth does not. The stricter one holds: only signed-in visitors with the role ' + who + ' may use it.'] : [];
    return !errors(A).length && access(A, 'zone:Kitchen') === want && warned(A).join() === msg.join() ? '' : own + ' / ' + pages.join(' ') + ': ' + JSON.stringify([access(A, 'zone:Kitchen'), warned(A), errors(A)]);
  }).filter(Boolean);
  ok(!off.length, 'a zone with an @auth of its own, on closed pages: the stricter one holds, and a role that its pages add is warned about: ' + off.join(' | '));
  const briefOf = (A) => K.signInBrief(A, unit(A, 'zone:Kitchen')).join('\n');
  ok(!briefOf(check(kitchen('@auth(Owner)', ['@auth(Owner)', '@auth(Cook)']))).includes('because only these pages') && briefOf(check(kitchen('@auth(Chef)', ['@auth(Owner)']))).includes('because only these pages use it: P1'),
    'the brief names the pages only where they added something');
  const before = check(kitchen('@auth(Chef)', ['@auth(Owner)'], '{ human: "a big title", intent: "A big title." }'));
  const after = check(kitchen('@auth(Chef)', ['@auth(Owner)'], '{ human: "a big title", intent: "A big title that opens {Kitchen}." }'));
  ok(K.openedSince(before, after).join() === 'the freedom-zone Kitchen was only for ' + CHEF + ' and the role Owner, and after this answer ' + CHEF + ' may use it. Tell the user. To keep it as it was, take the braces off its name on the pages that ask for less.' &&
    !K.openedSince(after, before).length, 'an answer that names such a zone on an open page is told: ' + K.openedSince(before, after).join());

  // an api entry and a function have an address of their own: their @auth holds as it did, and the same kind of warning says it
  const apart = check('role Owner\n\n@python\nwebsite Shop {\n    @auth(Owner) page Admin at "/admin" {\n        webpart("a list of {latest}")\n        WebpartsCommon.Button(label: "wipe", onClick: wipe)\n    }\n}\n\n@auth function wipe() {\n    "delete every note"\n}\n\n@auth api {\n    latest("the newest")\n}\n');
  const tail = ' ask for the role Owner, and its own @auth does not. It has an address of its own, so its own @auth holds: only signed-in visitors may use it, also without the role Owner.';
  ok(!errors(apart).length && access(apart, 'api:latest') === 'signed-in visitors' && access(apart, 'function:wipe') === 'signed-in visitors' &&
    warned(apart).sort().join(' | ') === ["The pages that use the api entry 'latest'" + tail, "The pages that use the function 'wipe'" + tail].join(' | '), 'an entry and a function keep their own @auth, and are warned about: ' + warned(apart).join(' | '));

  // the tool: a zone with two roles
  const two = fs.mkdtempSync(path.join(os.tmpdir(), 'kavana-two-'));
  try {
    fs.mkdirSync(path.join(two, 'src'));
    fs.writeFileSync(path.join(two, 'src', 'site.kav'), kitchen('@auth(Chef)', ['@auth(Owner)']));
    const run = (...args) => { const r = spawnSync(process.execPath, [TOOL, ...args, '--dir', two, '--date', '2026-12-24'], { encoding: 'utf8', timeout: 60000 }); return (r.stdout || '') + (r.stderr || ''); };
    const zone = run('brief', 'zone:Kitchen'), site = run('brief', 'site'), points = run('entry');
    ok(zone.includes(CHEF + ' and the role Owner   because only these pages use it: P1') && site.includes('  the freedom-zone Kitchen: ' + CHEF + ' and the role Owner') &&
      points.includes('a chat over a WebSocket · only signed-in visitors with the role Chef and the role Owner\n') && run('check').includes("warning K402  The pages that name the freedom-zone 'Kitchen'"),
      'the brief of the zone and of the frame, entry and check say both roles');
  } finally { fs.rmSync(two, { recursive: true, force: true }); }
}

console.log(failures ? '\n' + failures + ' FAILURE(S)' : '\nALL PASSED');
process.exit(failures ? 1 : 0);
