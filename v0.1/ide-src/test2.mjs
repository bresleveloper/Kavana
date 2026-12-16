// Editor services: completion, hover, signature help, rename, quick fixes, format, outline, preview, explain, map.
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const code = ['core1.js', 'core2.js', 'core3.js', 'core4.js', 'samples.js'].map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n') +
  '\n;globalThis.K = { securityRequest: typeof securityRequest === "undefined" ? null : securityRequest, entryLead: typeof entryLead === "undefined" ? null : entryLead, entryCaution: typeof entryCaution === "undefined" ? null : entryCaution, catalogGroups: typeof catalogGroups === "undefined" ? null : catalogGroups, fileTree: typeof fileTree === "undefined" ? null : fileTree, newFileKey: typeof newFileKey === "undefined" ? null : newFileKey, VUE_TYPES, VUE_THEME, lex, parse, analyze, analyzeFolder, reviewGate, stampReview, decisionEdit, decisionSetEdit, computePlan, snapshotOf, workOrder, briefFor, fullPrompt, SAMPLES, samplesEdition: typeof samplesEdition === "undefined" ? null : samplesEdition, unitAt, addressAt, buildMap, entryPoints, complete, hoverAt, signatureAt, formatText, definitionAt, targetAt, occurrencesOf, renameOccurrences: typeof renameOccurrences === "undefined" ? null : renameOccurrences, mapNotes: typeof mapNotes === "undefined" ? null : mapNotes, symbolsOf, actionsFor, renderPreview, breadcrumbAt, explainAt, layoutMap, applyReviewAnswer, reviewedDescriptions, projectFingerprint, applyEditsTo: typeof applyEditsTo === "undefined" ? null : applyEditsTo, diffLines: typeof diffLines === "undefined" ? null : diffLines, changesBetween: typeof changesBetween === "undefined" ? null : changesBetween, guideContradiction: typeof guideContradiction === "undefined" ? null : guideContradiction, guideAnswer: typeof guideAnswer === "undefined" ? null : guideAnswer, lineStartNear: typeof lineStartNear === "undefined" ? null : lineStartNear, changesHtml: typeof changesHtml === "undefined" ? null : changesHtml, fixedLines: typeof fixedLines === "undefined" ? null : fixedLines, routeEdits: typeof routeEdits === "undefined" ? null : routeEdits, keepDecisionsApart: typeof keepDecisionsApart === "undefined" ? null : keepDecisionsApart, parseReviewAnswer: typeof parseReviewAnswer === "undefined" ? null : parseReviewAnswer, pendingDescriptions: typeof pendingDescriptions === "undefined" ? null : pendingDescriptions, descriptionCardsHtml: typeof descriptionCardsHtml === "undefined" ? null : descriptionCardsHtml };';
vm.runInThisContext(code, { filename: 'core-bundle.js' });
const K = globalThis.K;

let failures = 0;
function ok(cond, msg) { if (!cond) { failures++; console.log('  FAIL: ' + msg); } else console.log('  ok: ' + msg); }

const BAN = K.SAMPLES.banana.files, STU = K.SAMPLES.studio.files, DRA = K.SAMPLES.draft.files;
// run completion at the '|' marker inside `text` (which replaces file `name` of `base`)
function comp(base, name, text, trigger) {
  const off = text.indexOf('|');
  const files = Object.assign({}, base); files[name] = text.slice(0, off) + text.slice(off + 1);
  const A = K.analyze(files);
  try { return K.complete(A, name, off, trigger).map(x => x.label); } catch (e) { return ['CRASHED: ' + e.message]; }
}
// insert `ins` (with | cursor) after the first occurrence of `anchor` in a sample file
function inFile(base, name, anchor, ins) {
  const t = base[name]; const i = t.indexOf(anchor);
  if (i < 0) throw new Error('anchor not found: ' + anchor);
  return t.slice(0, i + anchor.length) + ins + t.slice(i + anchor.length);
}
function swap(base, name, from, to) {
  const t = base[name]; if (t.indexOf(from) < 0) throw new Error('text not found: ' + from);
  return t.replace(from, to);
}
function has(list, ...xs) { return xs.every(x => list.includes(x)); }
function lacks(list, ...xs) { return xs.every(x => !list.includes(x)); }
function check(name, list, good, bad) {
  ok(has(list, ...good) && lacks(list, ...(bad || [])), name + ' -> [' + list.slice(0, 12).join(', ') + (list.length > 12 ? ', …' : '') + ']' + (has(list, ...good) ? '' : '  MISSING ' + good.filter(x => !list.includes(x))) + (lacks(list, ...(bad || [])) ? '' : '  UNEXPECTED ' + (bad || []).filter(x => list.includes(x))));
}
const W1 = '"…" in your own words', W3 = '{ human, intent, agent } all three lines', WV = '{ human: "…" } describe it in words';
const RIGHT = `    on pressRight(duration) => {
        human:  "step right",
        intent: "The banana takes one dance step to the right.",
        agent:  "It stops at the edge of the stage."
    }
`;

console.log('=== completion: decorators');
check('above website', comp({}, 'a.kav', '@|\nwebsite S { page H at "/" { } }'), ['vue', 'python', 'tailwind', 'rtl', 'note'], ['auth', 'sqlite', 'provider', 'effort']);
check('taken roles are skipped', comp({}, 'a.kav', '@vue @|\nwebsite S { page H at "/" { } }'), ['python', 'tailwind'], ['react', 'vue', 'html']);
check('above database', comp({}, 'a.kav', '@|\ndatabase D { table T { a: text } }'), ['sqlite', 'postgres', 'mongo', 'note'], ['vue', 'effort']);
check('above service', comp({}, 'a.kav', '@|\nservice E "x" { }'), ['provider', 'effort', 'note'], ['vue', 'sqlite']);
check('above webpart', comp({}, 'a.kav', '@|\nwebpart P() { var x = new webpart("a b c d") return x }'), ['effort', 'note'], ['vue', 'auth']);
check('above function', comp({}, 'a.kav', '@|\nfunction f() { "do a thing" }'), ['effort', 'note'], ['vue']);
check('on a page', comp({}, 'a.kav', 'website S { @| page H at "/" { } }'), ['auth', 'hidden', 'title', 'effort'], ['vue']);
check('the roles after @auth(', comp({}, 'a.kav', 'role Owner "x"\nrole Editor\nwebsite S { @auth(|) page H at "/" { } }'), ['Owner', 'Editor'], ['H', 'true']);

console.log('\n=== completion: declarations and statements');
check('top level', comp({}, 'a.kav', '|'), ['website', 'webpart', 'webpart implements', 'interface', 'data', 'database', 'service', 'function', 'var', 'role', 'import', 'library']);
check('top level after a website (no second one)', comp(BAN, 'banana.kav', BAN['banana.kav'] + '\n|'), ['webpart', 'interface', 'function'], ['website']);
check('inside website', comp({}, 'a.kav', 'website S {\n  |\n}'), ['theme', 'layout', 'page']);
check('inside page', comp(BAN, 'site.kav', inFile(BAN, 'site.kav', 'Arrows(controls: banana)', '\n        |')), ['WebpartsCommon', 'WebpartsCommon.Hero', 'WebpartsCommon.Cards', 'WebpartsCommon.Form', 'webpart', 'when', 'var', 'Banana', 'Arrows'], ['body', 'on', 'return', 'Hero']);
{
  const items = K.complete(K.analyze({ 'a.kav': 'website S {\n  \n}' }), 'a.kav', 14, null);
  const lay = items.find(x => x.label === 'layout');
  ok(!!lay && lay.insert.includes('WebpartsCommon.Navbar(') && lay.insert.includes('WebpartsCommon.Footer('), 'the layout that is offered names the library of its webparts');
  const v = K.complete(K.analyze({ 'a.kav': '' }), 'a.kav', 0, null).find(x => x.label === 'var');
  ok(!!v && v.insert.includes('WebpartsCommon.Feature'), 'the content var that is offered names the library of its data shape');
  const hero = K.complete(K.analyze(BAN), 'site.kav', BAN['site.kav'].indexOf('WebpartsCommon.Hero('), null).find(x => x.label === 'WebpartsCommon.Hero');
  ok(!!hero && hero.insert.indexOf('WebpartsCommon.Hero(title: ') === 0 && hero.filter === 'Hero', 'a ready-made webpart at a statement start is inserted with its library, and found by its own name');
  const A2 = K.analyze({ 'a.kav': 'website S { page H at "/" {\n    WebpartsCommon.\n} }' });
  const sec = K.complete(A2, 'a.kav', 'website S { page H at "/" {\n    WebpartsCommon.'.length, '.').find(x => x.label === 'Section');
  ok(!!sec && sec.insert.indexOf('Section(') === 0 && sec.insert.includes('{\n\t$0\n}'), 'after the dot only the name of the webpart is inserted: ' + (sec && JSON.stringify(sec.insert)));
}
check('inside layout', comp(BAN, 'site.kav', inFile(BAN, 'site.kav', 'layout {', '\n        |')), ['WebpartsCommon.Navbar', 'body']);
check('space at statement start is quiet', comp(BAN, 'site.kav', inFile(BAN, 'site.kav', 'Arrows(controls: banana)', '\n        |'), ' '), [], ['WebpartsCommon.Hero', 'WebpartsCommon']);
check('after var x = in a page', comp(BAN, 'site.kav', inFile(BAN, 'site.kav', 'var banana = Banana()', '\n        var other = |')), ['Banana', 'WebpartsCommon.Hero', 'webpart'], ['when', 'var']);
check('typing a word in a page', comp(BAN, 'site.kav', inFile(BAN, 'site.kav', 'Arrows(controls: banana)', '\n        He|')), ['WebpartsCommon.Hero', 'WebpartsCommon.Heading']);
check('after the name of the library and a dot: its webparts', comp(BAN, 'site.kav', inFile(BAN, 'site.kav', 'Arrows(controls: banana)', '\n        WebpartsCommon.|')), ['Hero', 'Cards', 'Form', 'Section'], ['Banana', 'webpart', 'when', 'WebpartsCommon.Hero', 'Feature']);
check('the same after var x =', comp(BAN, 'site.kav', inFile(BAN, 'site.kav', 'var banana = Banana()', '\n        var other = WebpartsCommon.|')), ['Hero', 'Navbar'], ['Banana', 'webpart']);
check('the same while a name is being typed', comp(BAN, 'site.kav', inFile(BAN, 'site.kav', 'Arrows(controls: banana)', '\n        WebpartsCommon.He|')), ['Hero', 'Heading'], ['Banana']);
check('webpart body', comp(BAN, 'banana.kav', swap(BAN, 'banana.kav', RIGHT, '    |\n')), ['on pressRight', 'when', 'on', 'var … = new webpart', 'return banana'], ['on pressUp', 'WebpartsCommon.Hero']);
check('first line of a webpart: it can simply be the webpart it hands back', comp({}, 'a.kav', 'website S { page H at "/" { } }\nwebpart P() {\n    |\n}'), ['webpart', 'WebpartsCommon.Hero', 'WebpartsCommon.Section', 'var … = new webpart'], ['body', 'return']);
check('typing the first line of a webpart', comp({}, 'a.kav', 'website S { page H at "/" { } }\nwebpart P() {\n    web|\n}'), ['webpart', 'WebpartsCommon.Hero']);
check('second line of a webpart: names, signals and return', comp({}, 'a.kav', 'website S { page H at "/" { } }\nwebpart P() {\n    var logo = webpart("a small logo")\n    |\n}'), ['when', 'return logo', 'var … = a webpart'], ['WebpartsCommon.Hero', 'webpart']);
check('after on', comp(BAN, 'banana.kav', swap(BAN, 'banana.kav', RIGHT, '    on |\n')), ['pressUp', 'pressRight']);
check('chord', comp(BAN, 'banana.kav', swap(BAN, 'banana.kav', RIGHT, RIGHT + '    on pressLeft + |\n')), ['pressRight', 'pressUp']);
check('after new', comp({}, 'a.kav', 'webpart P() { var x = new | }'), ['webpart']);
check('after return', comp(BAN, 'banana.kav', swap(BAN, 'banana.kav', 'return banana', 'return |')), ['banana']);
check('description keys', comp({}, 'a.kav', 'webpart P() { var x = new webpart({ | }) return x }'), ['human', 'intent', 'agent']);
check('description keys skip the written ones', comp({}, 'a.kav', 'webpart P() { var x = new webpart({ human: "a b", | }) return x }'), ['intent', 'agent'], ['human']);
check('description keys in a handler', comp(BAN, 'banana.kav', swap(BAN, 'banana.kav', '        human:  "duck",\n', '        human:  "duck",\n        |\n')), ['intent', 'agent'], ['human', 'WebpartsCommon.Hero']);
check('inside the parentheses of webpart(', comp({}, 'a.kav', 'webpart P() { var x = new webpart(|) return x }'), [W1, W3]);
check('after when', comp(BAN, 'banana.kav', inFile(BAN, 'banana.kav', '} => controls.pressRight(duration)', '\n    when |')), [W1, W3]);
check('after => of a handler', comp(BAN, 'banana.kav', swap(BAN, 'banana.kav', RIGHT, '    on pressRight(duration) => |\n')), [W1, W3, 'goto', 'notify']);
check('after => of a when line', comp(BAN, 'banana.kav', inFile(BAN, 'banana.kav', '} => controls.pressRight(duration)', '\n    when "x y" => |')), ['controls', 'goto', W1]);
check('signals of an interface value', comp(BAN, 'banana.kav', inFile(BAN, 'banana.kav', '} => controls.pressRight(duration)', '\n    when { human: "x y" } => controls.|')), ['pressUp', 'pressDown', 'pressLeft', 'pressRight']);
check('the value a when line measures', comp(BAN, 'banana.kav', inFile(BAN, 'banana.kav', '} => controls.pressRight(duration)', '\n    when { human: "x y" } => controls.pressUp(|)')), ['duration']);
check('implements', comp(BAN, 'banana.kav', BAN['banana.kav'] + '\nwebpart X() implements |'), ['I_ArrowControl']);
check('interface body', comp({}, 'a.kav', 'interface I_I "x" {\n  |\n}'), ['signal']);

console.log('\n=== completion: values');
check('argument names', comp({}, 'a.kav', 'website S { page H at "/" { WebpartsCommon.Hero(|) } }'), ['title', 'subtitle', 'image', 'cta', 'target', 'align']);
check('argument names skip the used ones', comp({}, 'a.kav', 'website S { page H at "/" { WebpartsCommon.Hero(title: "x", |) } }'), ['subtitle', 'align'], ['title']);
check('enum values', comp({}, 'a.kav', 'website S { page H at "/" { WebpartsCommon.Hero(title: "x", align: |) } }'), ['left', 'center', 'right']);
check('bool values', comp({}, 'a.kav', 'website S { page H at "/" { } layout { WebpartsCommon.Navbar(brand: "x", links: [H], sticky: |) body } }'), ['true', 'false']);
check('an image can be described', comp({}, 'a.kav', 'website S { page H at "/" { WebpartsCommon.Hero(title: "x", image: |) } }'), [WV], [W1]);
check('interface value: the instances that fit', comp(BAN, 'site.kav', swap(BAN, 'site.kav', 'Arrows(controls: banana)', 'Arrows(controls: |)')), ['banana']);
check('list value: the vars of that type', comp(STU, 'site.kav', swap(STU, 'site.kav', 'WebpartsCommon.Features(title: "What we do", items: services, columns: 3)', 'WebpartsCommon.Features(items: |)')), ['services'], ['quotes', 'team']);
check('page list', comp(BAN, 'site.kav', swap(BAN, 'site.kav', 'links: [Home, About]', 'links: [|]')), ['Home', 'About']);
check('page value', comp(BAN, 'site.kav', swap(BAN, 'site.kav', 'target: Home', 'target: |')), ['Home', 'About']);
check('form: collects', comp(STU, 'site.kav', swap(STU, 'site.kav', 'collects: Lead,', 'collects: |,')), ['Lead'], ['Feature', 'WebpartsCommon.Feature', 'Leads']);
check('form: callbacks', comp(STU, 'site.kav', swap(STU, 'site.kav', 'callbacks: [emailTheOwner, saveTheLead]', 'callbacks: [|]')), ['emailTheOwner', 'saveTheLead'], ['Lead', 'Email']);
check('form: callbacks skip the listed ones', comp(STU, 'site.kav', swap(STU, 'site.kav', 'callbacks: [emailTheOwner, saveTheLead]', 'callbacks: [emailTheOwner, |]')), ['saveTheLead'], ['emailTheOwner']);
check('table value', comp(STU, 'site.kav', swap(STU, 'site.kav', 'WebpartsCommon.DataTable(rows: Leads,', 'WebpartsCommon.DataTable(rows: |,')), ['Leads'], ['Lead', 'services']);
check('columns of the table in the same call', comp(STU, 'site.kav', swap(STU, 'site.kav', 'columns: [received, name, email, message]', 'columns: [|]')), ['received', 'name', 'email', 'message']);
check('columns skip the listed ones', comp(STU, 'site.kav', swap(STU, 'site.kav', 'columns: [received, name, email, message]', 'columns: [received, |]')), ['name', 'email', 'message'], ['received']);
check('one column', comp(STU, 'site.kav', swap(STU, 'site.kav', 'newestFirst: received', 'newestFirst: |')), ['received', 'name']);
check('param types of a webpart', comp(BAN, 'banana.kav', BAN['banana.kav'] + '\nwebpart X(a: |'), ['text', 'number', 'I_ArrowControl', 'page', 'function', 'WebpartsCommon.Feature'], ['Feature']);
check('var type', comp({}, 'a.kav', 'var a: |'), ['text', 'WebpartsCommon.Feature', 'WebpartsCommon.Card'], ['page', 'secret', 'Feature']);
check('a type after the name of the library and a dot: its data shapes', comp({}, 'a.kav', 'var a: WebpartsCommon.|'), ['Feature', 'Card', 'Person'], ['text', 'Hero', 'WebpartsCommon.Feature']);
check('the same for a value of a webpart', comp({}, 'a.kav', 'website S { page H at "/" { } }\nwebpart W(items: WebpartsCommon.|'), ['Feature', 'Card'], ['text', 'page']);
check('object fields', comp({}, 'a.kav', 'var a: WebpartsCommon.Feature[] = [ { | } ]'), ['icon', 'title', 'text']);
check('object fields skip the used ones', comp({}, 'a.kav', 'var a: WebpartsCommon.Feature[] = [ { title: "x", | } ]'), ['icon', 'text'], ['title']);
check('object fields inside a call', comp({}, 'a.kav', 'website S { page H at "/" { WebpartsCommon.Features(items: [ { | } ]) } }'), ['icon', 'title', 'text']);
check('field of a nested list', comp({}, 'a.kav', 'var p: WebpartsCommon.Plan[] = [ { name: "a", price: "b", highlighted: | } ]'), ['true', 'false']);
check('theme keys', comp({}, 'a.kav', 'website S { theme { primary: #fff\n | } page H at "/" { } }'), ['accent', 'background', 'mood'], ['primary']);
check('theme font values', comp({}, 'a.kav', 'website S { theme { font: | } page H at "/" { } }'), ['"Inter"', '"Rubik"']);
check('theme mood is a description', comp({}, 'a.kav', 'website S { theme { mood: | } page H at "/" { } }'), [W1, W3]);
check('address of a page', comp({}, 'a.kav', 'website S { page H at | }'), ['"/address"']);
check('{name} inside a description', comp({}, 'a.kav', 'webpart P(size: number, label: text) { var x = new webpart({ human: "About {|} pixels wide" }) return x }'), ['size', 'label']);
check('{name} inside a service function', comp(STU, 'backend.kav', swap(STU, 'backend.kav', 'from {sender}.', 'from {|}.')), ['to', 'subject', 'body', 'sender']);
check('nothing inside plain text', comp({}, 'a.kav', 'webpart P() { var x = new webpart({ human: "About | pixels" }) return x }'), [], ['size', 'human']);
check('nothing inside a comment', comp({}, 'a.kav', '// hello |\nwebsite S { }'), [], ['website']);

console.log('\n=== completion: data, database, service, function');
check('field type', comp({}, 'a.kav', 'data Lead { name: | }'), ['text', 'email', 'WebpartsCommon.Feature'], ['page', 'secret']);
check('database body', comp({}, 'a.kav', '@sqlite\ndatabase D {\n  |\n}'), ['table']);
check('table body', comp({}, 'a.kav', '@sqlite\ndatabase D { table T "x" {\n  |\n} }'), ['column']);
check('column type', comp({}, 'a.kav', '@sqlite\ndatabase D { table T "x" { a: | } }'), ['text', 'date', 'email'], ['page', 'WebpartsCommon.Feature', 'secret']);
check('service body', comp({}, 'a.kav', 'service E "x" {\n  |\n}'), ['setting', 'function']);
check('setting type', comp({}, 'a.kav', 'service E "x" { setting key: | }'), ['secret', 'text'], ['WebpartsCommon.Feature']);
check('service function body', comp({}, 'a.kav', 'service E "x" { function go(a: text) { | } }'), ['human', 'intent', 'agent']);
check('function body', comp(STU, 'backend.kav', inFile(STU, 'backend.kav', 'Leads.add(lead, received: now)', '\n    |')), ['Email', 'Leads', 'emailTheOwner', W1], ['saveTheLead', 'WebpartsCommon.Hero', 'Lead']);
check('functions of a service', comp(STU, 'backend.kav', inFile(STU, 'backend.kav', 'Leads.add(lead, received: now)', '\n    Email.|')), ['send']);
check('operations of a table', comp(STU, 'backend.kav', inFile(STU, 'backend.kav', 'Leads.add(lead, received: now)', '\n    Leads.|')), ['add']);
check('arguments of a service function', comp(STU, 'backend.kav', inFile(STU, 'backend.kav', 'Leads.add(lead, received: now)', '\n    Email.send(|)')), ['to', 'subject', 'body']);
{
  const t = inFile(STU, 'backend.kav', 'Leads.add(lead, received: now)', '\n    Email.send(to: |)'); const off = t.indexOf('|');
  const files = Object.assign({}, STU); files['backend.kav'] = t.slice(0, off) + t.slice(off + 1);
  const items = K.complete(K.analyze(files), 'backend.kav', off, null).slice().sort((a, b) => (a.sort || a.label) < (b.sort || b.label) ? -1 : 1).map(x => x.label);
  ok(items.includes(WV) && items.indexOf('lead.email') >= 0 && items.indexOf('lead.email') < items.indexOf('lead.name'), 'a value in a function: a field of the same type comes first, and it can be described -> [' + items.join(', ') + ']');
}
check('table add: the whole shape, or column by column', comp(STU, 'backend.kav', swap(STU, 'backend.kav', 'Leads.add(lead, received: now)', 'Leads.add(|)')), ['lead', 'name', 'received']);
check('table add: a date column takes now', comp(STU, 'backend.kav', swap(STU, 'backend.kav', 'Leads.add(lead, received: now)', 'Leads.add(lead, received: |)')), ['now']);
check('param type of a function', comp(STU, 'backend.kav', STU['backend.kav'] + '\nfunction g(a: |'), ['Lead', 'text'], ['I_ArrowControl', 'page']);

console.log('\n=== hover');
function hov(base, name, needle, shift) {
  const A = K.analyze(base); const i = base[name].indexOf(needle); if (i < 0) throw new Error('needle not found: ' + needle);
  try { const h = K.hoverAt(A, name, i + (shift === undefined ? 1 : shift)); return h ? h.md : ''; } catch (e) { return 'CRASHED: ' + e.message; }
}
const first = (s) => s.split('\n').filter(x => x && x.indexOf('```') !== 0)[0] || '';
ok(hov(BAN, 'site.kav', 'Hero(title').includes('WebpartsCommon.Hero(title: text'), 'ready-made webpart: ' + first(hov(BAN, 'site.kav', 'Hero(title')));
ok(hov(BAN, 'site.kav', 'WebpartsCommon.Hero(title').includes('ready-made webparts') && hov(BAN, 'site.kav', 'WebpartsCommon.Hero(title').includes('WebpartsCommon.Hero(...)'), 'the name of the library: ' + first(hov(BAN, 'site.kav', 'WebpartsCommon.Hero(title')));
ok(hov(STU, 'site.kav', '@auth(Owner)', 7).includes('role Owner') && hov(STU, 'site.kav', '@auth(Owner)', 7).includes('The owner of the studio.') && hov(STU, 'site.kav', '@auth(Owner)', 7).includes('Admin'), 'a role named by @auth: ' + first(hov(STU, 'site.kav', '@auth(Owner)', 7)));
ok(hov(STU, 'site.kav', 'role Owner', 6).includes('Admin'), 'the declaration of a role says which pages name it');
ok(hov(STU, 'content.kav', 'WebpartsCommon.Feature[]', 16).includes('icon') && hov(STU, 'content.kav', 'WebpartsCommon.Feature[]', 16).includes('Ready-made data shape'), 'a ready-made data shape lists its fields');
ok(hov(BAN, 'site.kav', 'Banana()').includes('implements `I_ArrowControl`'), 'your webpart: ' + first(hov(BAN, 'site.kav', 'Banana()')));
ok(hov(BAN, 'site.kav', 'banana)').includes('I_ArrowControl'), 'a named webpart says which interface it fits');
ok(hov(BAN, 'site.kav', 'controls: banana').includes('controls: I_ArrowControl'), 'argument name shows the parameter');
ok(hov(BAN, 'banana.kav', 'pressUp(duration) =>').includes('handled by: `Banana`') && hov(BAN, 'banana.kav', 'pressUp(duration) =>').includes('sent by: `Arrows`'), 'signal: who handles it and who sends it');
ok(hov(BAN, 'banana.kav', 'implements').includes('promises'), 'keyword');
ok(hov(BAN, 'banana.kav', 'webpart Banana').includes('builds one piece'), 'keyword webpart');
ok(hov(BAN, 'site.kav', '@vue @python', 2).includes('frontend'), 'decorator: ' + first(hov(BAN, 'site.kav', '@vue @python', 2)));
ok(hov(BAN, 'site.kav', 'primary:').includes('brand color'), 'theme key');
ok(hov(BAN, 'banana.kav', 'The banana jumps', 3).includes('webpart:Banana/on:pressUp') && hov(BAN, 'banana.kav', 'The banana jumps', 3).includes('rebuilds only that clause'), 'intent line names its address');
ok(hov(BAN, 'banana.kav', 'jump! longer press', 3).includes('rebuilds only that clause') && !hov(BAN, 'banana.kav', 'jump! longer press', 3).includes('does not rebuild'), 'human line: changing it rebuilds that clause');
ok(hov(BAN, 'banana.kav', 'The banana jumps', 3).includes('gist of what was understood') && !hov(BAN, 'banana.kav', 'The banana jumps', 3).includes('the line the build follows'), 'intent line: the gist of what was understood');
ok(hov(BAN, 'banana.kav', 'human:  "duck"').includes('three lines'), 'the word human');
ok(hov(BAN, 'banana.kav', 'webpart({').includes('Builds a webpart from words') && hov(BAN, 'banana.kav', 'webpart({').includes('changes nothing'), 'webpart(...)');
ok(hov(BAN, 'banana.kav', 'new webpart({').includes('Optional'), 'the word new');
ok(hov(BAN, 'banana.kav', 'controls.pressUp', 2).includes('controls: I_ArrowControl'), 'interface value');
ok(hov(BAN, 'banana.kav', 'controls.pressUp(duration)', 'controls.pressUp('.length + 2).includes('measures'), 'the value of a when line');
ok(hov(BAN, 'banana.kav', 'return banana', 8).includes('named webpart'), 'returned name');
const CALL = 'Email.send(\n        to:';
ok(hov(STU, 'backend.kav', CALL, 1).includes('service Email') && hov(STU, 'backend.kav', CALL, 1).includes('Email.send(to: email'), 'service: ' + first(hov(STU, 'backend.kav', CALL, 1)));
ok(hov(STU, 'backend.kav', CALL, 7).includes('function of the service `Email`'), 'function of a service');
ok(hov(STU, 'backend.kav', 'Leads.add', 1).includes('table Leads') && hov(STU, 'backend.kav', 'Leads.add', 1).includes('received'), 'table lists its columns');
ok(hov(STU, 'backend.kav', 'Leads.add', 7).includes('Add one row'), 'table operation');
ok(hov(STU, 'backend.kav', 'received: now', 2).includes('When the form arrived'), 'column named in add');
ok(hov(STU, 'backend.kav', 'received: now', 11).includes('The moment this line runs'), 'built-in value now');
ok(hov(STU, 'backend.kav', 'from {sender}', 7).includes('setting'), 'a {name} in a description resolves: ' + first(hov(STU, 'backend.kav', 'from {sender}', 7)));
ok(hov(STU, 'backend.kav', 'setting apiKey', 9).includes('never appears in the source'), 'secret setting');
ok(hov(STU, 'site.kav', 'emailTheOwner, saveTheLead').includes('function emailTheOwner(lead: Lead)'), 'callback: ' + first(hov(STU, 'site.kav', 'emailTheOwner, saveTheLead')));
ok(hov(STU, 'site.kav', 'collects: Lead', 11).includes('name') && hov(STU, 'site.kav', 'collects: Lead', 11).includes('email'), 'data shape lists its fields');
ok(hov(STU, 'site.kav', '[received, name', 2).includes('When the form arrived'), 'column in a DataTable');
ok(hov(STU, 'site.kav', 'items: services', 8).includes('3 items'), 'content var');
ok(hov(STU, 'backend.kav', '@provider', 2).includes('provider'), 'decorator on a service');

console.log('\n=== signature help');
function sig(text, base, name) { const off = text.indexOf('|'); const files = Object.assign({}, base || {}); files[name || 'a.kav'] = text.slice(0, off) + text.slice(off + 1); const A = K.analyze(files); return K.signatureAt(A, name || 'a.kav', off); }
let s = sig('website S { page H at "/" { WebpartsCommon.Hero(title: "x", |) } }');
ok(s && s.label.startsWith('WebpartsCommon.Hero(title: text') && s.active === 1, 'Hero, second parameter active: ' + (s && s.active));
s = sig('website S { page H at "/" { WebpartsCommon.Hero(title: "ab|") } }');
ok(s && s.active === 0, 'inside a text argument: ' + (s && s.active));
s = sig('website S { page H at "/" { WebpartsCommon.Hero(title: "x", align|) } }');
ok(s && s.params[s.active].label.startsWith('align'), 'a typed name selects its parameter');
s = sig('website S { page H at "/" { WebpartsCommon.Features(items: [ { title: "x", | } ]) } }');
ok(s && s.label.startsWith('WebpartsCommon.Features(') && s.active === 0, 'a nested object keeps the outer signature');
s = sig('website S { page H at "/" { | } }');
ok(s === null, 'no signature outside a call');
s = sig(swap(STU, 'backend.kav', 'Leads.add(lead, received: now)', 'Email.send(to: "a@b.c", |)'), STU, 'backend.kav');
ok(s && s.label.startsWith('Email.send(to: email') && s.active === 1 && s.kind.includes('service'), 'function of a service: ' + (s && s.label));
s = sig(swap(STU, 'backend.kav', 'Leads.add(lead, received: now)', 'Leads.add(|)'), STU, 'backend.kav');
ok(s && s.label.startsWith('Leads.add(name: text') && s.params.length === 4, 'table add shows the columns: ' + (s && s.label));
s = sig(swap(STU, 'site.kav', 'collects: Lead,', 'collects: |,'), STU, 'site.kav');
ok(s && s.label.startsWith('WebpartsCommon.Form(collects: shape') && s.active === 0, 'Form: ' + (s && s.label.slice(0, 60)));
s = sig('role Owner "x"\nwebsite S { @auth(|) page H at "/" { } }');
ok(s && s.label.startsWith('@auth(') && s.label.includes('role'), '@auth: ' + (s && s.label));
s = sig('webpart P() { var x = new webpart({ human: "a b", | }) return x }');
ok(s === null, 'no signature inside a description');

console.log('\n=== definition and rename');
{
  let A = K.analyze(BAN);
  const d = K.definitionAt(A, 'site.kav', BAN['site.kav'].indexOf('Banana()') + 2);
  ok(d && d.file === 'banana.kav' && BAN['banana.kav'].slice(d.s, d.e) === 'Banana', 'go to definition crosses files');
  const occ = (files, A, file, needle, shift) => { const t = K.targetAt(A, file, files[file].indexOf(needle) + (shift || 1)); return t ? K.occurrencesOf(A, t) : []; };
  ok(occ(BAN, A, 'banana.kav', 'interface I_ArrowControl', 12).length === 3, 'I_ArrowControl: declaration + 2 uses = ' + occ(BAN, A, 'banana.kav', 'interface I_ArrowControl', 12).length);
  ok(occ(BAN, A, 'site.kav', 'var banana = Banana', 5).length === 2, 'var banana on the page: 2 places');
  ok(occ(BAN, A, 'banana.kav', 'var banana = new', 5).length === 2 && occ(BAN, A, 'banana.kav', 'return banana', 8).length === 2, 'var banana inside the webpart: the var and the return');
  ok(occ(BAN, A, 'banana.kav', 'webpart Arrows(controls', 16).length === 6, 'controls: the parameter, its 4 uses, and the argument name on the page = ' + occ(BAN, A, 'banana.kav', 'webpart Arrows(controls', 16).length);
  ok(occ(BAN, A, 'banana.kav', 'pressUp(duration: ms)', 1).length === 3, 'signal pressUp: declared, handled, sent = ' + occ(BAN, A, 'banana.kav', 'pressUp(duration: ms)', 1).length);
  A = K.analyze(STU);
  ok(occ(STU, A, 'backend.kav', 'table Leads', 7).length === 3, 'table Leads: declared, shown, written = ' + occ(STU, A, 'backend.kav', 'table Leads', 7).length);
  ok(occ(STU, A, 'backend.kav', 'function emailTheOwner', 10).length === 2, 'function emailTheOwner: declared and used as a callback');
  ok(occ(STU, A, 'backend.kav', 'data Lead', 6).length === 4, 'data Lead: declared, collected, two parameters = ' + occ(STU, A, 'backend.kav', 'data Lead', 6).length);
  ok(occ(STU, A, 'backend.kav', 'service Email', 9).length === 2, 'service Email: declared and called');
  ok(occ(STU, A, 'backend.kav', 'function send', 10).length === 2, 'Email.send: declared and called');
  ok(occ(STU, A, 'backend.kav', 'received: date', 1).length === 4, 'column received: declared, listed, sorted by, filled = ' + occ(STU, A, 'backend.kav', 'received: date', 1).length);
  ok(occ(STU, A, 'backend.kav', 'setting sender', 9).length === 2, 'setting sender: declared and named in a description = ' + occ(STU, A, 'backend.kav', 'setting sender', 9).length);
  ok(occ(STU, A, 'content.kav', 'var services', 5).length === 2, 'var services: declared and shown');
}

console.log('\n=== quick fixes');
{
  const apply = (text, e) => text.slice(0, e.s) + e.text + text.slice(e.e);
  const errs = (A) => A.order.reduce((n, f) => n + A.files[f].diags.filter(d => d.sev === 'error').length, 0);
  const files = Object.assign({}, BAN);
  const LEFT = RIGHT.replace('pressRight', 'pressLeft').replace('step right', 'step left').replace('to the right', 'to the left');
  if (files['banana.kav'].indexOf(LEFT) < 0) throw new Error('LEFT block not found');
  files['banana.kav'] = files['banana.kav'].replace(LEFT, '').replace(RIGHT, '');
  let A = K.analyze(files);
  const diag = A.files['banana.kav'].diags.find(d => d.code === 'K201');
  ok(!!diag, 'K201 present: ' + (diag && diag.msg));
  const acts = K.actionsFor(A, 'banana.kav', diag.s, diag.e);
  ok(acts.length === 1 && acts[0].title.includes('2 missing lines'), 'fix offered: ' + (acts[0] && acts[0].title));
  files['banana.kav'] = apply(files['banana.kav'], acts[0].edits[0]);
  A = K.analyze(files);
  ok(errs(A) === 0, 'after the fix there are no errors');
  ok(files['banana.kav'].indexOf('on pressLeft(duration) => ""') > 0 && files['banana.kav'].indexOf('on pressLeft(duration) => ""') < files['banana.kav'].indexOf('return banana') && K.formatText(files['banana.kav']) === files['banana.kav'], 'the new lines sit before the return and are already formatted');
  ok(acts[0].cursor && files['banana.kav'].slice(acts[0].cursor.offset - 1, acts[0].cursor.offset + 1) === '""' && A.files['banana.kav'].diags.filter(d => d.code === 'K301').length === 2, 'each new line has an empty description, and the caret lands inside the first one');

  // a webpart with one line that starts to implement an interface: the fix also names it and returns it
  const f1 = { 'a.kav': 'website S { page H at "/" { W() } }\ninterface I_I { go() stop() }\nwebpart W() implements I_I {\n    webpart("a small logo")\n}\n' };
  let A1 = K.analyze(f1);
  const d1 = A1.files['a.kav'].diags.find(d => d.code === 'K201');
  const a1 = K.actionsFor(A1, 'a.kav', d1.s, d1.e);
  ok(a1.length === 1 && a1[0].edits.length === 2, 'one-line webpart: ' + (a1[0] && a1[0].title));
  a1[0].edits.slice().sort((x, y) => y.s - x.s).forEach(e => { f1['a.kav'] = apply(f1['a.kav'], e); });
  console.log(f1['a.kav'].split('\n').slice(2).map(l => '    | ' + l).join('\n'));
  ok(errs(K.analyze(f1)) === 0 && f1['a.kav'].includes('    var w = webpart("a small logo")\n\n    on go() => ""\n    on stop() => ""\n\n    return w\n}'), 'it now has a name, two new lines and a return');
  console.log(files['banana.kav'].split('\n').slice(26, 40).map(l => '    | ' + l).join('\n'));

  const f2 = { 'a.kav': 'website S { page H at "/" {\n    Sparkle()\n} }\n' };
  A = K.analyze(f2);
  const d2 = A.files['a.kav'].diags.find(d => d.code === 'K100');
  const a2 = K.actionsFor(A, 'a.kav', d2.s, d2.e);
  ok(a2[0] && a2[0].title === "Create webpart 'Sparkle'", 'create webpart offered');
  f2['a.kav'] += a2[0].edits[0].text;
  ok(errs(K.analyze(f2)) === 0 && f2['a.kav'].includes('webpart Sparkle() {\n    webpart("")\n}') && a2[0].cursor && f2['a.kav'].slice(a2[0].cursor.offset - 1, a2[0].cursor.offset + 1) === '""', 'the new webpart has one line, waiting for your words');

  const f3 = { 'a.kav': 'website S { page H at "/" {\n    WebpartsCommon.Hero()\n} }\n' };
  A = K.analyze(f3);
  const d3 = A.files['a.kav'].diags.find(d => d.code === 'K102');
  const a3 = K.actionsFor(A, 'a.kav', d3.s, d3.e);
  f3['a.kav'] = apply(f3['a.kav'], a3[0].edits[0]);
  ok(f3['a.kav'].includes('WebpartsCommon.Hero(title: "")'), 'missing argument inserted: ' + f3['a.kav'].split('\n')[1].trim());

  // a one-line description waits for review: two ways to write the three lines
  A = K.analyze(DRA);
  const d4 = A.files['site.kav'].diags.find(d => d.code === 'K311');
  const a4 = K.actionsFor(A, 'site.kav', d4.s, d4.e);
  ok(a4.length >= 2 && a4[0].title.includes('three lines'), 'K311 offers: ' + a4.map(x => x.title).join(' | '));
  const f4a = Object.assign({}, DRA); f4a['site.kav'] = apply(DRA['site.kav'], a4[0].edits[0]);
  const A4a = K.analyze(f4a);
  ok(errs(A4a) === errs(A) && K.formatText(f4a['site.kav']) === f4a['site.kav'], 'expanding to three lines keeps the source formatted');
  const f4b = Object.assign({}, DRA); f4b['site.kav'] = apply(DRA['site.kav'], a4[1].edits[0]);
  const infos = (X) => X.files['site.kav'].diags.filter(d => d.code === 'K311').length;
  ok(infos(K.analyze(f4b)) === infos(A) - 1, '"my words are the intent" settles that description: ' + infos(A) + ' -> ' + infos(K.analyze(f4b)));
  console.log(f4b['site.kav'].split('\n').slice(21, 28).map(l => '    | ' + l).join('\n'));

  A = K.analyze(DRA);
  const off = DRA['site.kav'].indexOf("today's bread list");
  const a5 = K.actionsFor(A, 'site.kav', off, off).filter(x => x.kind === 'refactor');
  ok(a5.length === 1, 'a description in a page can become a webpart of its own');
  const f5 = Object.assign({}, DRA); let t5 = DRA['site.kav'];
  a5[0].edits.slice().sort((x, y) => y.s - x.s).forEach(e => { t5 = apply(t5, e); });
  f5['site.kav'] = t5;
  const A5 = K.analyze(f5);
  ok(errs(A5) === errs(A) && A5.units.some(u => u.id === 'webpart:NewPart') && t5.includes('        NewPart()\n') && t5.includes('webpart NewPart() {\n    webpart("today\'s bread list'), 'after the refactoring: a one-line webpart, used on the page');
}

console.log('\n=== quick fixes of 0.1');
{
  {
    // what the tool writes into a description is written the way the formatter writes it
    const put = (files, ed) => { const f = Object.assign({}, files); f[ed.file] = f[ed.file].slice(0, ed.s) + ed.text + f[ed.file].slice(ed.e); return f; };
    const F0 = K.SAMPLES.banana.files;
    const F1 = put(F0, K.decisionEdit(K.analyze(F0), 'webpart:Banana/on:pressUp', 'The jump takes 400 ms.').edit);
    ok(F1['banana.kav'] !== F0['banana.kav'] && K.formatText(F1['banana.kav']) === F1['banana.kav'], 'a decision that the tool writes into an agent line of its own leaves the source formatted');
    const F2 = put(F1, K.decisionSetEdit(K.analyze(F1), 'webpart:Banana/on:pressUp', ['From a small hop up to almost the top of the stage, in 400 ms.']).edit);
    ok(F2['banana.kav'] !== F1['banana.kav'] && K.formatText(F2['banana.kav']) === F2['banana.kav'], 'and so do the agent lines of a description when they are given anew');
    const M0 = put(F0, K.decisionSetEdit(K.analyze(F0), 'site/theme', ['Rounded shapes.', 'Chunky buttons.']).edit);
    ok(M0['site.kav'].includes('            agent:  "Rounded shapes.",\n            agent:  "Chunky buttons."\n        }') && K.formatText(M0['site.kav']) === M0['site.kav'], 'also for the mood of the theme');
  }
  const apply = (text, e) => text.slice(0, e.s) + e.text + text.slice(e.e);
  const errs = (A) => A.order.reduce((n, f) => n + A.files[f].diags.filter(d => d.sev === 'error').length, 0);
  const fixOf = (src, code) => { const A = K.analyze({ 'a.kav': src }); const d = A.files['a.kav'].diags.find(x => x.code === code); if (!d) return { acts: [], out: src }; const acts = K.actionsFor(A, 'a.kav', d.s, d.e).filter(x => x.kind === 'quickfix'); let out = src; if (acts[0]) acts[0].edits.slice().sort((x, y) => y.s - x.s).forEach(e => { out = apply(out, e); }); return { acts, out }; };
  let r = fixOf('website S { page H at "/" {\n    Hero(title: "x")\n} }\n', 'K107');
  ok(r.acts.length === 1 && r.acts[0].title === 'Write WebpartsCommon.Hero' && r.out.includes('    WebpartsCommon.Hero(title: "x")') && errs(K.analyze({ 'a.kav': r.out })) === 0, 'a ready-made webpart without its library: ' + (r.acts[0] && r.acts[0].title));
  r = fixOf('website S { page H at "/" { } }\nvar items: Feature[] = [ ]\n', 'K123');
  ok(r.acts.length === 1 && r.out.includes('var items: WebpartsCommon.Feature[] = [ ]'), 'a ready-made data shape without its library: ' + (r.acts[0] && r.acts[0].title));
  r = fixOf('website S { page H at "/" {\n    customWebPart("a small logo")\n} }\n', 'K001');
  ok(r.acts.length === 1 && r.acts[0].title === 'Change to webpart' && r.out.includes('    webpart("a small logo")'), 'the old word for a webpart built from words: ' + (r.acts[0] && r.acts[0].title));
  r = fixOf('role Owner "x"\nwebsite S { @auth("Owner") page H at "/" { } }\n', 'K033');
  ok(r.acts.length === 1 && r.out.includes('@auth(Owner) page H'), 'a role in quotes: ' + (r.acts[0] && r.acts[0].title));
  // decision 36: an interface that the fix creates is named with I_, and the use is written again with it
  const KNOB = (use) => 'website S { page H at "/" { } }\nwebpart Knob() implements ' + use + ' {\n    webpart("a knob")\n}\n';
  r = fixOf(KNOB('Dial'), 'K200');
  ok(r.acts.length === 1 && r.acts[0].title === "Create interface 'I_Dial'" && r.acts[0].edits.length === 2 && r.out.includes('webpart Knob() implements I_Dial {') && r.out.includes('\ninterface I_Dial "What this contract is for." {')
    && !K.analyze({ 'a.kav': r.out }).files['a.kav'].diags.some(d => d.code === 'K200' || d.code === 'K023' || d.code === 'K024'), 'a use of an interface that is not declared: the fix creates I_Dial and writes the use again with I_: ' + (r.acts[0] && r.acts[0].title));
  r = fixOf(KNOB('I_Dial'), 'K200');
  ok(r.acts.length === 1 && r.acts[0].title === "Create interface 'I_Dial'" && r.acts[0].edits.length === 1 && r.out.includes('webpart Knob() implements I_Dial {') && r.out.includes('\ninterface I_Dial "What this contract is for." {')
    && !K.analyze({ 'a.kav': r.out }).files['a.kav'].diags.some(d => d.code === 'K200' || d.code === 'K023' || d.code === 'K024'), 'a use that already starts with I_ is not changed, and only the interface is added: ' + (r.acts[0] && r.acts[0].title));
  // A use named I_ alone, or I_ and then what is no name: the interface that the fix would write is itself refused (K023), so no fix
  // creates it. The error is the same, and the diagnostic carries no fix, for the problems panel shows a Fix button for any that does.
  for (const bad of ['I_', 'I_9', 'I_9lives']) {
    const src = KNOB(bad), d = K.analyze({ 'a.kav': src }).files['a.kav'].diags.find(x => x.code === 'K200');
    r = fixOf(src, 'K200');
    ok(!!d && d.msg === "Unknown interface '" + bad + "'." && !d.fix && r.acts.length === 0 && r.out === src, 'an unknown interface named ' + bad + ': the error stays, and no fix creates the interface: ' + (r.acts[0] ? r.acts[0].title : (d ? 'no fix' : 'NO K200')));
  }
  const snip = K.complete(K.analyze({ 'a.kav': '' }), 'a.kav', 0).find(c => c.label === 'interface');
  ok(!!snip && snip.snippet === true && snip.insert.indexOf('interface I_${1:Name} "') === 0, 'the snippet of an interface starts the name with I_: ' + (snip && snip.insert.slice(0, 40)));
  // a description with two agent lines becomes a webpart of its own, and keeps both
  const src = 'website S {\n    page H at "/" {\n        webpart({\n            human:  "a b c",\n            intent: "A b c.",\n            agent:  "One decision.",\n            agent:  "Another decision."\n        })\n    }\n}\n';
  const A = K.analyze({ 'a.kav': src });
  const off = src.indexOf('a b c');
  const a = K.actionsFor(A, 'a.kav', off, off).filter(x => x.kind === 'refactor');
  let t = src; if (a[0]) a[0].edits.slice().sort((x, y) => y.s - x.s).forEach(e => { t = apply(t, e); });
  ok(a.length === 1 && t.includes('agent:  "One decision.",\n        agent:  "Another decision."\n    })\n}') && errs(K.analyze({ 'a.kav': t })) === 0 && K.formatText(t) === t, 'the refactoring keeps every agent line');
  if (a.length !== 1 || !t.includes('Another decision')) console.log(t.split('\n').map(l => '    | ' + l).join('\n'));
  // a very large webpart keeps its decisions in a file: the refactoring keeps the line that names the file
  const big = 'website S { page H at "/" {\n    webpart({\n        human:  "a b c",\n        intent: "A b c.",\n        agent:  decisions("Big.decisions.md")\n    })\n} }\n';
  const ab = K.actionsFor(K.analyze({ 'a.kav': big }), 'a.kav', big.indexOf('a b c'), big.indexOf('a b c')).filter(x => x.kind === 'refactor');
  let tb = big; if (ab[0]) ab[0].edits.slice().sort((x, y) => y.s - x.s).forEach(e => { tb = apply(tb, e); });
  ok(ab.length === 1 && tb.includes('webpart NewPart() {') && tb.slice(tb.indexOf('webpart NewPart()')).includes('decisions("Big.decisions.md")'), 'the refactoring keeps the line that names a decisions file');
  // ט31: a quick fix that writes the three lines, and the refactoring, keep the human line as it stands in the file
  {
    const BS = '\\';
    const raw = '"show ' + BS + 'd+ in C:' + BS + 'temp,\tand a tab"';
    const src1 = 'website S { page H at "/" {\n    webpart(' + raw + ')\n} }\n';
    const A1 = K.analyze({ 'a.kav': src1 });
    const d1 = A1.files['a.kav'].diags.find((x) => x.code === 'K311');
    const acts = d1 ? K.actionsFor(A1, 'a.kav', d1.s, d1.e).filter((x) => x.kind === 'quickfix') : [];
    const done = acts.map((a) => { let o = src1; a.edits.slice().sort((x, y) => y.s - x.s).forEach((e) => { o = apply(o, e); }); return o; });
    ok(acts.length === 2 && done[0].includes('    webpart({\n        human:  ' + raw + ',\n        intent: "",\n'), '"write the three lines yourself" keeps the human line as it stands in the file: a backslash and a tab are still there');
    const W = (t) => K.analyze({ 'a.kav': t }).words[0].node;
    ok(acts.length === 2 && done[1].includes('        human:  ' + raw + ',\n        intent: "') && W(done[1]).intent.value === W(src1).human.value.replace(/\t/g, ' ') && W(done[1]).human.value === W(src1).human.value, '"my words are the intent" keeps it too, and the intent line says the same words, with a space where the tab is');
    const src3 = 'website S {\n    page H at "/" {\n        webpart({\n            human:  ' + raw + ',\n            intent: "Digits.",\n            agent:  "One decision."\n        })\n    }\n}\n';
    const a3 = K.actionsFor(K.analyze({ 'a.kav': src3 }), 'a.kav', src3.indexOf('show'), src3.indexOf('show')).filter((x) => x.kind === 'refactor');
    let t3 = src3; if (a3[0]) a3[0].edits.slice().sort((x, y) => y.s - x.s).forEach((e) => { t3 = apply(t3, e); });
    ok(a3.length === 1 && t3.includes('webpart NewPart() {\n    webpart({\n        human:  ' + raw + ',\n        intent: "Digits.",\n        agent:  "One decision."\n    })\n}'), 'a description that becomes a webpart of its own keeps its human line as it stands in the file');
  }
}

console.log('\n=== format');
{
  const messy = 'website S {\ntheme {\nprimary: #fff\n}\n      page H at "/" {\nWebpartsCommon.Hero(\ntitle: "x",\nsubtitle: "y"\n)\n   WebpartsCommon.Section(title: "a") {\nWebpartsCommon.Spacer()\n}\n}\n}\nwebpart P() {\nvar x = new webpart({\nhuman: "a b c",\nintent: "A b c."\n})\non go() => {\nhuman: "x y"\n}\nreturn x\n}\n';
  const out = K.formatText(messy);
  console.log(out.split('\n').map(l => '    | ' + l).join('\n'));
  ok(out.includes('\n    theme {\n        primary: #fff\n    }\n') && out.includes('\n        WebpartsCommon.Hero(\n            title: "x",\n') && out.includes('\n            WebpartsCommon.Spacer()\n        }\n'), 'indentation follows the brackets');
  ok(out.includes('\n    var x = new webpart({\n        human: "a b c",\n        intent: "A b c."\n    })\n    on go() => {\n        human: "x y"\n    }\n    return x\n}'), 'a description inside ({ }) is indented one level');
  for (const id of Object.keys(K.SAMPLES)) for (const f of Object.keys(K.SAMPLES[id].files))
    ok(K.formatText(K.SAMPLES[id].files[f]) === K.SAMPLES[id].files[f], 'formatting ' + id + '/' + f + ' changes nothing');
}

console.log('\n=== outline, breadcrumbs, preview');
{
  const A = K.analyze(BAN);
  const sy = K.symbolsOf(A, 'banana.kav');
  ok(sy.length === 3 && sy[1].children.length === 6 && sy[2].children.length === 6, 'outline of banana.kav: ' + sy.map(x => x.name + '(' + x.children.length + ')').join(' '));
  const bc = K.breadcrumbAt(A, 'banana.kav', BAN['banana.kav'].indexOf('The banana jumps'));
  ok(bc.map(x => x.name).join(' > ') === 'Banana > on pressUp', 'breadcrumb: ' + bc.map(x => x.name).join(' > '));
  const pv = K.renderPreview(A, 'Home');
  ok(pv.html.includes('pv-user') && pv.html.includes('implements I_ArrowControl') && pv.html.includes('controls → banana') && pv.html.includes('pv-nav'), 'preview shows webparts, contract and wiring');
  ok(pv.html.includes('A cheerful cartoon banana') && pv.html.includes('<b>agent</b>') && pv.html.includes('<b>human</b>'), 'a webpart shows what it returns, with its three lines');
  ok(pv.html.includes('as on a keyboard.') && pv.html.includes('A held button looks pressed.'), 'a description with two agent lines shows both');
  ok(pv.html.includes('pv-hero') && pv.html.includes('title="WebpartsCommon.Hero, ready-made webpart"'), 'a ready-made webpart is drawn, and its box says what it is');
  const B = K.analyze(STU);
  const sb = K.symbolsOf(B, 'backend.kav');
  ok(sb.map(x => x.name).join(' ') === 'Lead StudioData Email emailTheOwner saveTheLead' && sb[1].children[0].children.length === 4 && sb[2].children.length === 3, 'outline of backend.kav: ' + sb.map(x => x.name + '(' + x.children.length + ')').join(' '));
  const pv2 = K.renderPreview(B, 'Projects');
  ok(pv2.html.includes('4 of 4 items') && pv2.pages.length === 5, 'Cards preview respects rows, columns and limit');
  const pv2b = K.renderPreview(B, 'Home');
  ok(pv2b.html.includes('webpart ClientLogos') && pv2b.html.includes('A narrow strip of client logos'), 'a one-line webpart shows the line it hands back');
  const pv3 = K.renderPreview(B, 'Contact');
  ok(pv3.html.includes('on send, at the same time') && pv3.html.includes('<b>emailTheOwner</b>') && pv3.html.includes('message <i>text?</i>'), 'the form shows the fields of Lead and its callbacks');
  const pv4 = K.renderPreview(B, 'Admin');
  ok(pv4.auth === true && pv4.role === 'Owner' && pv4.html.includes('rows of the table Leads') && pv4.html.includes('<b>received</b>'), 'the admin page shows the table, and only the role Owner may open it');
  ok(pv3.auth === false && pv3.role === null, 'a page with no @auth is open to everyone');
  const pv5 = K.renderPreview(K.analyze(DRA), 'Home');
  ok(pv5.html.includes('waiting for review') && pv5.html.includes('not clear'), 'a draft shows which descriptions are not ready');
}

console.log('\n=== explain (what the tool can say without an agent)');
{
  const ex = (files, name, needle, shift) => { const A = K.analyze(files); const i = files[name].indexOf(needle); if (i < 0) throw new Error('needle not found: ' + needle); return K.explainAt(A, name, i + (shift || 1)); };
  let e = ex(BAN, 'site.kav', 'Arrows(controls: banana)');
  ok(e.address === 'page:Home/composition' && e.text.includes('I_ArrowControl signals') && e.text.includes('without knowing what it is'), 'wiring line: ' + e.text);
  e = ex(BAN, 'site.kav', 'var banana = Banana()', 14);
  ok(e.text.includes('named banana'), 'named webpart: ' + e.text);
  e = ex(BAN, 'banana.kav', 'on pressUp(duration) =>');
  ok(e.address === 'webpart:Banana/on:pressUp' && e.text.includes('The banana jumps') && !!e.fingerprint, 'handler: ' + e.text.slice(0, 90));
  // an intent line ends with a full stop of its own: the explanation of its place does not add a second one
  {
    const DOT = { 'site.kav': '@vue @python @tailwind\nwebsite Demo {\n    page Home at "/" {\n        var sign = Sign()\n        Bell(target: sign)\n        webpart({ human: "three bananas", intent: "Three small bananas in a row." })\n    }\n}\n'
      + 'interface I_Shows "Shows one line." {\n    say(line: text)\n    clear()\n}\n'
      + 'webpart Sign() implements I_Shows {\n    var sign = new webpart({ human: "a board", intent: "A small chalk board." })\n    on say(line) => { human: "show it", intent: "The board shows the line." }\n    on clear() => notify("Cleared")\n    return sign\n}\n'
      + 'webpart Bell(target: I_Shows) {\n    var bell = new webpart({ human: "a bell", intent: "A brass bell." })\n    when { human: "rung", intent: "The bell is rung." } => target.say(line: "Welcome")\n    when { human: "held", intent: "The bell is held down." } => logIt()\n    return bell\n}\n'
      + 'function logIt() {\n    { human: "log it", intent: "Writes one line into the log." }\n}\n' };
    const A = K.analyze(DOT), text = DOT['site.kav'];
    const errors = A.files['site.kav'].diags.filter((d) => d.sev === 'error').map((d) => d.code + ' ' + d.msg);
    const twice = [];
    let at = 0;
    text.split('\n').forEach((line) => {
      const x = line.trim() ? K.explainAt(A, 'site.kav', at + line.length - line.trimStart().length + 1) : null;
      if (x && x.text && (/(^|[^.])\.\.([^.]|$)/.test(x.text) || /\.,/.test(x.text) || !/[.!?]$/.test(x.text.trim()))) twice.push(x.text);
      at += line.length + 1;
    });
    // the sentence about a measured value is said only where a value is measured
    const given = K.explainAt(A, 'site.kav', text.indexOf('when { human: "rung"') + 1).text;
    const measured = ex(BAN, 'banana.kav', '} => controls.pressUp(duration)', 6).text;
    ok(!/what the description measures/.test(given) && /The value in the parentheses is what the description measures\./.test(measured), 'the explanation of a when line speaks of a measured value only where the line passes one on: ' + given.slice(0, 140));
    ok(!errors.length && !twice.length, 'an explanation ends every sentence with one full stop, also where the intent line has its own' + (errors.length ? ' (the source of the check has errors: ' + errors.join(' | ') + ')' : '') + (twice.length ? ' (not so: ' + twice.join(' ;; ') + ')' : ''));
  }
  e = ex(BAN, 'banana.kav', 'return banana');
  ok(e.text.includes('Hands back'), 'return: ' + e.text);
  e = ex(BAN, 'banana.kav', 'pressDown(duration: ms)');
  ok(e.text.includes('Handled by: Banana') && e.text.includes('Sent by: Arrows'), 'signal: ' + e.text);
  e = ex(BAN, 'banana.kav', '} => controls.pressUp(duration)', 6);
  ok(e.text.includes('Sends the signal pressUp to controls'), 'when line: ' + e.text.slice(0, 120));
  e = ex(STU, 'site.kav', 'collects: Lead');
  ok(e.address === 'page:Contact/composition' && e.text.includes('name, email, message') && e.text.includes('emailTheOwner and saveTheLead') && e.text.includes('at the same time'), 'form: ' + e.text);
  e = ex(STU, 'site.kav', 'page Admin', 6);
  ok(e.text.includes('Only the role Owner may open it'), 'a page with a role: ' + e.text.slice(0, 110));
  e = ex(BAN, 'site.kav', 'Hero(title');
  ok(e.text.includes('Places the ready-made webpart WebpartsCommon.Hero here'), 'a ready-made webpart: ' + e.text.slice(0, 80));
  e = ex(STU, 'backend.kav', 'Leads.add(lead, received: now)');
  ok(e.address === 'function:saveTheLead/line:1' && e.text.includes('Adds one row to the table Leads') && e.text.includes('received is given here'), 'table add: ' + e.text);
  e = ex(STU, 'backend.kav', 'function saveTheLead');
  ok(e.text.includes('Called by: page:Contact'), 'function: ' + e.text);
  e = ex(STU, 'backend.kav', 'setting apiKey');
  ok(e.text.includes('never appears in the source'), 'secret: ' + e.text);
  e = ex(STU, 'backend.kav', 'table Leads');
  ok(e.text.includes('saveTheLead (writes)') && e.text.includes('page:Admin (reads)'), 'table: ' + e.text);
  e = ex(BAN, 'banana.kav', 'The banana jumps');
  ok(e.text.includes('The build follows the three lines together') && !e.text.includes('intent is what the build follows'), 'a description: the build follows its three lines together');
  e = ex(STU, 'webparts.kav', 'webpart({');
  ok(e.address === 'webpart:ClientLogos/webpart:1' && e.text.includes('No return is needed'), 'one-line webpart: ' + e.text.slice(-110));
  e = ex(DRA, 'site.kav', 'make it pop');
  ok(e.text.includes('could not find an intent'), 'unclear description: ' + e.text.slice(0, 120));
  e = ex(DRA, 'site.kav', "today's bread list");
  ok(e.text.includes('has not been written yet'), 'pending description: ' + e.text.slice(0, 120));
}

console.log('\n=== map');
{
  const B = K.analyze(STU);
  const L = K.layoutMap(K.buildMap(B));
  ok(L.nodes.every(n => typeof n.x === 'number' && typeof n.y === 'number') && L.edges.length === K.buildMap(B).edges.length && L.titles.map(t => t.text).join(',') === 'Pages,Webparts,Functions,Services and tables', 'studio map: ' + L.nodes.length + ' boxes, ' + L.edges.length + ' arrows, ' + L.width + '×' + L.height);
  const boxes = L.nodes.map(n => n.x + ',' + n.y);
  ok(new Set(boxes).size === boxes.length, 'no two boxes share a place');
  const L2 = K.layoutMap(K.buildMap(K.analyze(BAN)));
  ok(L2.titles.map(t => t.text).join(',') === 'Pages,Webparts' && L2.edges.some(e => e.kind === 'signals'), 'banana map has pages and webparts only: ' + L2.edges.map(e => e.from + ' -' + e.kind + '-> ' + e.to).join('; '));
  ok(K.layoutMap(K.buildMap(K.analyze({}))).nodes.length === 0, 'an empty project has an empty map');
  // an arrow never runs behind a box that it does not start from or end at, at any panel width
  const pointsOf = (d) => {
    const nums = d.match(/[MLC]|-?\d+(?:\.\d+)?/g); const pts = []; let i = 0, cur = null;
    while (i < nums.length) {
      const c = nums[i++];
      if (c === 'M' || c === 'L') { const p = [+nums[i], +nums[i + 1]]; i += 2; if (cur && c === 'L') for (let t = 0.1; t < 1; t += 0.1) pts.push([cur[0] + (p[0] - cur[0]) * t, cur[1] + (p[1] - cur[1]) * t]); pts.push(p); cur = p; }
      else { const a = [+nums[i], +nums[i + 1]], b = [+nums[i + 2], +nums[i + 3]], p = [+nums[i + 4], +nums[i + 5]]; i += 6; for (let t = 0.05; t <= 1.0001; t += 0.05) { const u = 1 - t; pts.push([u * u * u * cur[0] + 3 * u * u * t * a[0] + 3 * u * t * t * b[0] + t * t * t * p[0], u * u * u * cur[1] + 3 * u * u * t * a[1] + 3 * u * t * t * b[1] + t * t * t * p[1]]); } cur = p; }
    }
    return pts;
  };
  let behind = [];
  for (const id of ['banana', 'studio', 'draft', 'lamp']) for (const w of [260, 300, 416, 560, 900]) {
    const M = K.layoutMap(K.buildMap(K.analyzeFolder(K.SAMPLES[id].files)), w);
    for (const e of M.edges) for (const [x, y] of pointsOf(e.d)) for (const n of M.nodes) {
      if (n.id === e.from || n.id === e.to) continue;
      if (x > n.x + 1 && x < n.x + n.w - 1 && y > n.y + 1 && y < n.y + n.h - 1) behind.push(id + '@' + w + ': ' + e.from + ' -> ' + e.to + ' runs behind ' + n.id);
    }
    if (M.width > Math.max(w, 240) + 1) behind.push(id + '@' + w + ': the map is wider than the panel (' + M.width + ')');
  }
  behind = Array.from(new Set(behind));
  ok(behind.length === 0, 'no arrow runs behind a box, at five panel widths' + (behind.length ? ': ' + behind.slice(0, 4).join(' | ') : ''));
}

console.log('\n=== 0.1: a project with libraries inside it (the sample "lamp")');
{
  const LAMP = (K.SAMPLES.lamp || { files: {} }).files;
  const SITE = LAMP['site.kav'] || '', LIB = 'libraries/Lights/lights.kav', LIGHTS = LAMP[LIB] || '', DES = 'libraries/Design/design.kav';
  const A = K.analyzeFolder(LAMP);
  const sev = (s) => A.order.reduce((n, f) => n + A.files[f].diags.filter(d => d.sev === s).length, 0);
  const saidAll = () => A.order.map(f => A.files[f].diags.map(d => f + ' ' + d.code + ' ' + d.msg).join(' | ')).filter(Boolean).join(' | ');
  ok(!!K.SAMPLES.lamp && Object.keys(LAMP).join() === ['site.kav', LIB, DES].join(), 'the sample holds a site and two libraries in folders inside the project: ' + Object.keys(LAMP).join(', '));
  ok(A.order.length === 3 && sev('error') === 0 && sev('warning') === 0 && sev('info') === 0, 'it has no errors and no warnings, and nothing in it waits for review' + (saidAll() ? ' -> ' + saidAll().slice(0, 400) : ''));
  ok(A.units.map(u => u.id).sort().join() === ['interface:Lights.I_Switch', 'page:Help', 'page:Room', 'site', 'webpart:Design.Badge', 'webpart:Lights.Caption', 'webpart:Lights.Lamp', 'webpart:Remote'].join(),
    'its units are those of the site and what the site uses of the libraries, directly or through a library: ' + A.units.map(u => u.id).join(', '));
  ok(/\nimport Lights from "libraries\/Lights" version "1\.0\.0"\n/.test(SITE) && /\nimport Design from "libraries\/Design"\n/.test(SITE) && /\nimport Design from "\.\.\/Design"\n/.test(LIGHTS) && /\nlibrary Lights "[^"\n]+" version "1\.0\.0"\n/.test(LIGHTS),
    'it shows an import with a version and one without, and a library that imports another library');
  const g = K.reviewGate(A, K.stampReview(A, K.SAMPLES.lamp ? K.SAMPLES.lamp.review : null));
  ok(g.ok && g.status === 'passed', 'the review that comes with the sample passes: ' + g.status + ' (' + g.text + ')');
  for (const f of Object.keys(LAMP)) ok(K.formatText(LAMP[f]) === LAMP[f], 'formatting lamp/' + f + ' changes nothing');

  // ---- completion
  const items = (name, text, base) => { const off = text.indexOf('|'); if (off < 0) return [{ label: 'NO CURSOR IN THE TEST TEXT' }]; const files = Object.assign({}, base || LAMP); files[name] = text.slice(0, off) + text.slice(off + 1); const B = K.analyzeFolder(files); try { return K.complete(B, name, off, null); } catch (e) { return [{ label: 'CRASHED: ' + e.message }]; } };
  const labels = (name, text, base) => items(name, text, base).map(x => x.label);
  const put = (text, anchor, ins) => { const i = text.indexOf(anchor); if (i < 0) return 'ANCHOR NOT FOUND: ' + anchor; return text.slice(0, i + anchor.length) + ins + text.slice(i + anchor.length); };
  const inRoom = (ins) => put(SITE, 'Remote(controls: lamp)', ins);
  let list = items('site.kav', inRoom('\n        |'));
  check('in a page, a webpart of a library that the project imports is offered with the name of the library', list.map(x => x.label), ['Remote', 'Lights.Lamp', 'Lights.Caption', 'Lights.Spare', 'Design.Badge', 'Lights', 'Design', 'WebpartsCommon'], ['Lamp', 'Badge', 'Lights.Remote']);
  const lampItem = list.find(x => x.label === 'Lights.Lamp') || {};
  ok(lampItem.detail === 'webpart of the library Lights, implements Lights.I_Switch' && /^Lights\.Lamp\(/.test(lampItem.insert || ''), 'and its line says which library it comes from: ' + lampItem.detail + ' · ' + lampItem.insert);
  ok((list.find(x => x.label === 'Lights') || {}).insert === 'Lights.' && /library Lights/.test((list.find(x => x.label === 'Lights') || {}).doc || ''), 'the name of the library is offered too, and choosing it writes the dot');
  list = items('site.kav', inRoom('\n        Lights.|'));
  check('after the name of a library and a dot: its webparts, by their own names', list.map(x => x.label), ['Lamp', 'Caption', 'Spare'], ['Remote', 'Hero', 'Badge', 'I_Switch', 'Lights.Lamp', 'webpart']);
  ok(/^Caption\(label: /.test((list.find(x => x.label === 'Caption') || {}).insert || ''), 'choosing one writes its name and its values, without the library a second time: ' + (list.find(x => x.label === 'Caption') || {}).insert);
  // the columns of a table of a library, next to rows: in the project, and inside the library itself
  {
    const LIGHTS3 = LIGHTS + '\n@sqlite\ndatabase Shed {\n    table Bulbs "The bulbs on the shelf." {\n        watts:  number  "How strong it is."\n        bought: date    "When it came in."\n    }\n}\n\nwebpart Stock() {\n    WebpartsCommon.DataTable(rows: Bulbs, columns: [watts])\n}\n';
    const SITE3 = put(SITE, 'Remote(controls: lamp)', '\n        WebpartsCommon.DataTable(rows: Lights.Bulbs, columns: [watts])\n        Lights.Stock()');
    const BASE3 = Object.assign({}, LAMP, { [LIB]: LIGHTS3, 'site.kav': SITE3 });
    const B3 = K.analyzeFolder(BASE3);
    const bad3 = B3.order.reduce((a, f) => a.concat(B3.files[f].diags.filter(d => d.sev === 'error').map(d => f + ' ' + d.code + ' ' + d.msg)), []);
    ok(bad3.length === 0, 'a table of a library is shown in a project and inside the library' + (bad3.length ? ' -> ' + bad3.join(' | ') : ''));
    check('in a project, the columns of a table of a library are offered next to rows:', labels('site.kav', SITE3.replace('rows: Lights.Bulbs, columns: [watts]', 'rows: Lights.Bulbs, columns: [|]'), BASE3), ['watts', 'bought'], ['Bulbs', 'Lights']);
    check('and inside the library, where the table is written without the name of the library', labels(LIB, LIGHTS3.replace('rows: Bulbs, columns: [watts]', 'rows: Bulbs, columns: [|]'), BASE3), ['watts', 'bought'], ['Bulbs']);
    check('a column that the list already holds is not offered again', labels(LIB, LIGHTS3.replace('rows: Bulbs, columns: [watts]', 'rows: Bulbs, columns: [watts, |]'), BASE3), ['bought'], ['watts']);
  }
  // the sample has no server side and no data shape of its own, so these use a copy of it with one of each in the library
  const LIGHTS2 = LIGHTS + '\ndata Bulb {\n    watts: number\n}\n\nvar bulbs: Bulb[] = [\n    { watts: 40 }\n]\n\n@resend\nservice Post "Sends letters." {\n    setting key: secret\n\n    function send(to: email, body: text) {\n        "send one letter to {to}"\n    }\n}\n\nfunction ping() {\n    Post.send(to: "a@b.example", body: "ping")\n}\n';
  const MORE = Object.assign({}, LAMP, { [LIB]: LIGHTS2 });
  const SITE2 = put(SITE, 'WebpartsCommon.Button(label: "Back", target: Room)', '\n        WebpartsCommon.Button(label: "Ping", onClick: Lights.ping)') + '\nfunction tell() {\n    Lights.Post.send(to: "a@b.example", body: "hello")\n    Lights.ping()\n}\n';
  const MORE2 = Object.assign({}, MORE, { 'site.kav': SITE2 });
  {
    const B = K.analyzeFolder(MORE2);
    const errs = B.order.map(f => B.files[f].diags.filter(d => d.sev === 'error').map(d => f + ' ' + d.code + ' ' + d.msg).join(' | ')).filter(Boolean).join(' | ');
    ok(errs === '', 'the copy with a server side in the library has no errors' + (errs ? ' -> ' + errs.slice(0, 400) : ''));
  }
  check('in the type of a value, after the name of a library: its interfaces and its data shapes', labels('site.kav', SITE.replace('controls: Lights.I_Switch', 'controls: Lights.|'), MORE), ['I_Switch', 'Bulb'], ['Lamp', 'text', 'Feature', 'Lights.I_Switch']);
  check('in the type of a value, before any name: those of the libraries with the name in front', labels('site.kav', SITE.replace('controls: Lights.I_Switch', 'controls: |'), MORE), ['Lights.I_Switch', 'Lights.Bulb', 'Lights', 'text', 'WebpartsCommon'], ['I_Switch', 'Bulb']);
  check('where a function is expected, after the name of a library: its functions', labels('site.kav', SITE2.replace('onClick: Lights.ping', 'onClick: Lights.|'), MORE), ['ping'], ['Lamp', 'I_Switch', 'Lights.ping']);
  check('where a function is expected, before any name: the function of the library with the name in front', labels('site.kav', SITE2.replace('onClick: Lights.ping', 'onClick: |'), MORE), ['Lights.ping'], ['ping']);
  const epLib = K.entryPoints(K.analyzeFolder(MORE2)).find(e => /Lights\.ping/.test(e.title));
  ok(!!epLib && epLib.kind === 'function' && epLib.lib === 'Lights', 'and the list of entry points says that such a function comes from the library');
  check('a library that the project does not import by itself is not offered there', labels('site.kav', inRoom('\n        Shapes.|')), [], ['Lamp', 'Badge', 'Hero']);
  // inside a file of a library: its own things without the name, and nothing of the project that imports it
  const SPARE = '    webpart("a spare bulb in its box")';
  list = items(LIB, LIGHTS.replace(SPARE, '    |'));
  check('inside a library: its own webparts without its name, and those of the library that it imports', list.map(x => x.label), ['Lamp', 'Caption', 'Design.Badge', 'Design', 'WebpartsCommon'], ['Lights.Lamp', 'Lights.Caption', 'Remote', 'Lights', 'Spare']);
  ok((list.find(x => x.label === 'Lamp') || {}).detail === 'webpart of this library, implements I_Switch', 'and the line of its own webpart says so: ' + (list.find(x => x.label === 'Lamp') || {}).detail);
  check('inside a library, the type of a value: its own interfaces and shapes without its name', labels(LIB, LIGHTS2.replace('webpart Caption(label: text)', 'webpart Caption(label: text, more: |)'), MORE), ['I_Switch', 'Bulb', 'text'], ['Lights.I_Switch', 'Lights.Bulb']);
  check('inside a library, after the name of the library that it imports', labels(LIB, LIGHTS.replace(SPARE, '    Design.|')), ['Badge'], ['Lamp', 'Hero', 'Remote']);
  // the server side of a library
  const CALL = 'Post.send(to: "a@b.example", body: "ping")', CALL2 = 'Lights.Post.send(to: "a@b.example", body: "hello")';
  check('inside a library, in a function: its own service, table and function without its name', labels(LIB, LIGHTS2.replace(CALL, '|'), MORE2), ['Post'], ['Lights.Post', 'Lights.ping', 'ping']);
  check('inside a library, after the name of its own service: the functions of the service', labels(LIB, LIGHTS2.replace(CALL, 'Post.|'), MORE2), ['send'], ['ping', 'Lamp']);
  check('in a function of the project: the service and the function of the library with its name', labels('site.kav', SITE2.replace(CALL2, '|'), MORE2), ['Lights.Post', 'Lights.ping'], ['Post', 'ping']);
  check('in a function of the project, after the name of the library: its service and its function', labels('site.kav', SITE2.replace(CALL2, 'Lights.|'), MORE2), ['Post', 'ping'], ['Lights.Post', 'Lamp', 'send']);
  check('and after the name of the service of the library: the functions of the service', labels('site.kav', SITE2.replace(CALL2, 'Lights.Post.|'), MORE2), ['send'], ['ping', 'Lamp', 'Post']);
  const sigAt = (name, text, base) => { const off = text.indexOf('|'); const files = Object.assign({}, base); files[name] = text.slice(0, off) + text.slice(off + 1); try { return K.signatureAt(K.analyzeFolder(files), name, off) || {}; } catch (e) { return { label: 'CRASHED: ' + e.message }; } };
  let sg = sigAt('site.kav', SITE2.replace(CALL2, 'Lights.Post.send(|)'), MORE2);
  ok(sg.label === 'Lights.Post.send(to: email, body: text)' && sg.kind === 'function of the service Lights.Post', 'the values of a function of a service of a library: ' + sg.label + ' · ' + sg.kind);
  sg = sigAt('site.kav', SITE2.replace('Lights.ping()', 'Lights.ping(|)'), MORE2);
  ok(sg.label === undefined, 'a function of a library that takes no values shows no list of values: ' + sg.label);
  sg = sigAt(LIB, LIGHTS2.replace(CALL, 'Post.send(|)'), MORE2);
  ok(sg.label === 'Post.send(to: email, body: text)' && sg.kind === 'function of the service Post', 'and inside the library the same function is shown as the library writes it: ' + sg.label + ' · ' + sg.kind);
  sg = sigAt(LIB, LIGHTS.replace('Design.Badge(label: label)', 'Design.Badge(|)'), LAMP);
  ok(sg.label === 'Design.Badge(label: text)' && sg.kind === 'webpart of the library Design', 'the values of a webpart of another library, inside a library: ' + sg.label + ' · ' + sg.kind);
  sg = sigAt(LIB, LIGHTS.replace(SPARE, '    Caption(|)'), LAMP);
  ok(sg.label === 'Caption(label: text)' && sg.kind === 'webpart of this library', 'the values of a webpart of the same library: ' + sg.label + ' · ' + sg.kind);
  check('inside a text of a library, after {: its own names without the name of the library', labels(LIB, LIGHTS2.replace('"send one letter to {to}"', '"send one letter to {|"'), MORE2), ['to', 'key', 'bulbs'], ['Lights.bulbs']);
  check('after WebpartsCommon and a dot, as before', labels('site.kav', inRoom('\n        WebpartsCommon.|')), ['Hero', 'Button'], ['Lamp', 'Badge', 'Remote']);

  // ---- hover, definition, rename
  const at = (text, marker, add) => text.indexOf(marker) + (add || 0);
  const hov = (name, off) => { try { const h = K.hoverAt(A, name, off); return h ? h.md : ''; } catch (e) { return 'CRASHED: ' + e.message; } };
  let md = hov('site.kav', at(SITE, 'Lights.Lamp()', 2));
  ok(/library Lights/.test(md) && md.includes('Lamps, and what switches them.') && /version 1\.0\.0/.test(md) && md.includes('libraries/Lights'), 'hover on the name of a library, where it is used: what it is, its version and its folder: ' + md.replace(/\n+/g, ' / ').slice(0, 200));
  md = hov('site.kav', at(SITE, 'import Lights', 9));
  ok(/library Lights/.test(md) && /version 1\.0\.0/.test(md), 'and on the import line: ' + md.replace(/\n+/g, ' / ').slice(0, 120));
  md = hov(LIB, at(LIGHTS, '\nlibrary Lights "', 11));
  ok(/library Lights/.test(md) && md.includes('Lamps, and what switches them.'), 'and on the library line itself: ' + md.replace(/\n+/g, ' / ').slice(0, 120));
  md = hov('site.kav', at(SITE, 'Lights.Lamp()', 8));
  ok(/Webpart of the library Lights/.test(md) && !/Your webpart/.test(md) && md.includes('Declared in `' + LIB + '`.'), 'hover on a webpart of a library says which library it is from: ' + md.replace(/\n+/g, ' / ').slice(0, 160));
  md = hov('site.kav', at(SITE, 'Design.Badge', 2));
  ok(/library Design/.test(md) && !/version/.test(md), 'a library without a version says nothing about a version: ' + md.replace(/\n+/g, ' / ').slice(0, 120));
  const def = K.definitionAt(A, 'site.kav', at(SITE, 'Lights.Lamp()', 2));
  ok(!!def && def.file === LIB && def.s === at(LIGHTS, '\nlibrary Lights "', 9), 'go to definition on the name of a library opens its library line: ' + JSON.stringify(def));
  const tg = K.targetAt(A, 'site.kav', at(SITE, 'Lights.Lamp()', 2));
  const occ = tg ? K.occurrencesOf(A, tg) : [];
  const uses = (SITE.replace(/\/\/[^\n]*/g, '').replace(/"[^"\n]*"/g, '""').match(/\bLights\b/g) || []).length;   // the import line, and every place that names the library
  ok(occ.length === 1 + uses && occ.filter(o => o.file === LIB).length === 1 && occ.every(o => A.files[o.file].text.slice(o.s, o.e) === 'Lights'),
    'renaming a library reaches its library line, its import line and every place that names it: ' + occ.length + ' of ' + (1 + uses));
  ok(K.targetAt(A, 'site.kav', at(SITE, 'WebpartsCommon.Heading', 3)) === null, 'the ready-made library cannot be renamed');
  const said = (o) => A.files[o.file].text.slice(o.s, o.e);
  const tgS = K.targetAt(A, LIB, at(LIGHTS, 'interface I_Switch', 12));
  const occS = tgS ? K.occurrencesOf(A, tgS) : [];
  ok(occS.length === 3 && occS.every(o => said(o) === 'I_Switch'), 'renaming an interface of a library changes its own name in three places, and never the name of the library in front of it: ' + occS.map(o => o.file + ' "' + said(o) + '"').join(', '));
  const tgL = K.targetAt(A, 'site.kav', at(SITE, 'Lights.Lamp()', 8));
  const occL = tgL ? K.occurrencesOf(A, tgL) : [];
  ok(occL.length === 2 && occL.every(o => said(o) === 'Lamp') && occL.some(o => o.file === LIB), 'renaming a webpart of a library from the place that uses it reaches the library: ' + occL.map(o => o.file + ' "' + said(o) + '"').join(', '));
  md = hov('site.kav', at(SITE, 'controls: Lights.I_Switch', 12));
  ok(/library Lights/.test(md), 'hover on the name of the library in front of a type: ' + md.replace(/\n+/g, ' / ').slice(0, 80));
  md = hov('site.kav', at(SITE, 'controls: Lights.I_Switch', 19));
  ok(/interface Lights\.I_Switch/.test(md) && /of the library Lights/.test(md), 'and on the type itself: ' + md.replace(/\n+/g, ' / ').slice(0, 120));
  // ---- the other panels
  const lampUnit = K.unitAt(A, LIB, at(LIGHTS, 'webpart Lamp', 10));
  ok(!!lampUnit && lampUnit.id === 'webpart:Lights.Lamp' && K.unitAt(A, LIB, at(LIGHTS, 'webpart Spare', 10)) === null, 'the brief follows the cursor into a file of a library, and a webpart that the project does not use has no brief');
  const ex = K.explainAt(A, 'site.kav', at(SITE, 'Lights.Lamp()', 8));
  ok(!!ex && /the webpart Lamp of the library Lights/.test(ex.text) && !/your webpart/i.test(ex.text), '"explain this line" names the library: ' + (ex && ex.text));
  {
    const B = K.analyzeFolder(MORE2);
    const exAt = (name, marker, add) => { try { const x = K.explainAt(B, name, B.files[name].text.indexOf(marker) + (add || 0)); return x ? x.text : ''; } catch (e) { return 'CRASHED: ' + e.message; } };
    let tx = exAt('site.kav', CALL2, 14);
    ok(/^Calls send of the service Post of the library Lights\./.test(tx), '"explain this line" on a call to a service of a library: ' + tx.slice(0, 120));
    tx = exAt('site.kav', '    Lights.ping()', 12);
    ok(/^Calls the function ping of the library Lights, which runs on the server\./.test(tx), 'and on a call to a function of a library: ' + tx.slice(0, 120));
    tx = exAt(LIB, CALL, 6);
    ok(/^Calls send of the service Post\./.test(tx), 'and inside the library, on a call to its own service: ' + tx.slice(0, 120));
  }
  const pv = K.renderPreview(A, 'Room');
  ok(pv.html.includes('Lights.Lamp') && pv.html.includes('implements Lights.I_Switch') && pv.html.includes('controls → lamp'), 'the preview draws the webparts of the libraries with the name of the library');
}
console.log('\n=== 0.1: the catalog, the tree of files, a new file');
if (!K.catalogGroups || !K.fileTree || !K.newFileKey) ok(false, 'catalogGroups, fileTree and newFileKey exist');
else {
  const LAMP = K.SAMPLES.lamp.files, SITE = LAMP['site.kav'], LIB = 'libraries/Lights/lights.kav';
  const A = K.analyzeFolder(LAMP);
  // a snippet as the text that it leaves when nothing is typed into it
  const plain = (snip) => snip.replace(/\$\{\d+\|([^,|}]*)[^}]*\}/g, '$1').replace(/\$\{\d+:([^}]*)\}/g, '$1').replace(/\$\{\d+\}/g, '').replace(/\$\d+/g, '');
  const G = K.catalogGroups(A, 'site.kav', '');
  const titles = G.map(g => g.title);
  check('the groups of the catalog, in a file of the project', titles, ['Your webparts', 'Webparts of the library Lights', 'Webparts of the library Design', 'Built from words', 'Ready-made webparts: Layout', 'Ready-made webparts: Content', 'The lines of a description', 'Types', 'Ready-made data shapes', 'Theme keys'], ['Library webparts: Layout', 'Library data shapes', 'Webparts of this library']);
  const names = (t, groups) => ((groups || G).find(g => g.title === t) || { items: [] }).items.map(x => x.name);
  ok(names('Your webparts').join() === 'Remote' && names('Webparts of the library Lights').join() === 'Lights.Lamp,Lights.Caption,Lights.Spare' && names('Webparts of the library Design').join() === 'Design.Badge',
    'each webpart is under the library that declares it: ' + names('Your webparts').join() + ' · ' + names('Webparts of the library Lights').join() + ' · ' + names('Webparts of the library Design').join());
  ok(titles.indexOf('Your webparts') < titles.indexOf('Webparts of the library Lights') && titles.indexOf('Webparts of the library Design') < titles.indexOf('Built from words'), 'the webparts of the project come first, then those of the libraries, then the ready-made ones');
  // every webpart of the catalog, placed in a page as it is, is something that the tool knows
  let bad = [];
  const NAME_CODES = ['K100', 'K107', 'K108', 'K001'];
  for (const g of G.filter(g => /webparts|Built from words/i.test(g.title))) for (const it of g.items) {
    const text = SITE.replace('Remote(controls: lamp)', 'Remote(controls: lamp)\n        ' + plain(it.snip).replace(/\n/g, '\n        '));
    const B = K.analyzeFolder(Object.assign({}, LAMP, { 'site.kav': text }));
    const e = B.files['site.kav'].diags.filter(d => d.sev === 'error' && NAME_CODES.indexOf(d.code) >= 0);
    if (e.length) bad.push(it.name + ' -> ' + plain(it.snip).split('\n')[0] + ' : ' + e[0].code + ' ' + e[0].msg);
  }
  const count = G.filter(g => /webparts|Built from words/i.test(g.title)).reduce((n, g) => n + g.items.length, 0);
  ok(bad.length === 0 && count > 20, 'every webpart of the catalog, placed in a page as the catalog writes it, is a name that the tool knows (' + count + ' webparts)' + (bad.length ? ' -> ' + bad.slice(0, 3).join(' || ') : ''));
  bad = [];
  for (const it of (G.find(g => g.title === 'Ready-made data shapes') || { items: [] }).items) {
    const B = K.analyzeFolder(Object.assign({}, LAMP, { 'site.kav': SITE + '\nvar things: ' + plain(it.snip) + '[] = []\n' }));
    const e = B.files['site.kav'].diags.filter(d => d.sev === 'error' && ['K120', 'K123', 'K108', 'K001'].indexOf(d.code) >= 0);
    if (e.length) bad.push(it.name + ' -> ' + plain(it.snip) + ' : ' + e[0].code + ' ' + e[0].msg);
  }
  ok(bad.length === 0 && names('Ready-made data shapes').length >= 3, 'and every ready-made data shape of the catalog is a type that the tool knows' + (bad.length ? ' -> ' + bad.slice(0, 3).join(' || ') : ''));
  const hero = (G.find(g => g.title === 'Ready-made webparts: Content') || { items: [] }).items.find(x => x.name === 'WebpartsCommon.Hero') || {};
  ok(hero.pre === 'WebpartsCommon.' && hero.base === 'Hero' && /^WebpartsCommon\.Hero\(/.test(hero.snip || ''), 'a ready-made webpart is listed and written with its library: ' + hero.name + ' · ' + hero.snip);
  // inside a library
  const G2 = K.catalogGroups(A, LIB, '');
  check('the groups of the catalog, in a file of a library', G2.map(g => g.title), ['Webparts of this library', 'Webparts of the library Design', 'Ready-made webparts: Layout'], ['Your webparts', 'Webparts of the library Lights']);
  const own = (G2.find(g => g.title === 'Webparts of this library') || { items: [] }).items;
  ok(own.map(x => x.name).join() === 'Lamp,Caption,Spare' && own.every(x => x.snip.indexOf(x.name + '(') === 0), 'inside the library its own webparts are listed and written without its name: ' + own.map(x => x.snip).join(' · '));
  // the search box
  const G3 = K.catalogGroups(A, 'site.kav', 'bADge');
  ok(G3.length > 0 && names('Webparts of the library Design', G3).join() === 'Design.Badge' && G3.every(g => g.items.length > 0 && g.items.every(x => (x.name + ' ' + (x.doc || '') + ' ' + (x.sig || '')).toLowerCase().indexOf('badge') >= 0)),
    'the search keeps only what has the words, in its name or in what is said about it: ' + G3.map(g => g.title + ' (' + g.items.length + ')').join(', '));
  ok(K.catalogGroups(A, 'site.kav', 'zzzz-nothing').length === 0, 'and a search that finds nothing gives no groups');
  ok(K.catalogGroups(K.analyzeFolder(K.SAMPLES.banana.files), 'site.kav', '').map(g => g.title).filter(t => /library/.test(t)).length === 0, 'a project that imports no library has no group for a library');

  // the outline
  const flat = (list, out) => { list.forEach(x => { out.push(x.kind + ' ' + x.name + (x.detail ? ' (' + x.detail + ')' : '')); flat(x.children, out); }); return out; };
  const OUTL = Object.assign({}, LAMP, { [LIB]: LAMP[LIB].replace('webpart("a spare bulb in its box")', 'Caption(label: "Spare")') });
  const AOUT = K.analyzeFolder(OUTL);
  const inLib = flat(K.symbolsOf(AOUT, LIB), []), inSite = flat(K.symbolsOf(AOUT, 'site.kav'), []);
  ok(AOUT.order.every(f => AOUT.files[f].diags.filter(d => d.sev === 'error').length === 0), 'a webpart of a library may place another webpart of that library by its name alone');
  check('the outline of a file of a library shows each name as that file writes it', inLib, ['library Lights (library)', 'import Design (import)', 'webpart Lamp (implements I_Switch)', 'use Caption', 'use Design.Badge'], ['use Lights.Caption', 'webpart Lamp (implements Lights.I_Switch)']);
  check('and the outline of a file of the project shows the name of the library in front', inSite, ['import Lights (import)', 'use var lamp = Lights.Lamp', 'use Lights.Caption', 'use WebpartsCommon.Heading', 'webpart Remote (webpart)']);
  // the tree of files
  const T = K.fileTree(Object.keys(LAMP));
  ok(JSON.stringify(T.map(f => [f.folder, f.files.map(x => x.name).join()])) === JSON.stringify([['src', 'site.kav'], ['libraries/Lights', 'lights.kav'], ['libraries/Design', 'design.kav']]) && T[1].files[0].key === LIB,
    'the explorer shows the files of the project under src, and each folder of a library next to it: ' + JSON.stringify(T.map(f => [f.folder, f.files.map(x => x.name).join()])));
  // with the analysis the explorer also knows what each folder is
  const TA = K.fileTree(Object.keys(LAMP), A);
  ok(JSON.stringify(TA.map(f => [f.folder, f.lib, f.out])) === JSON.stringify([['src', '', false], ['libraries/Lights', 'Lights', false], ['libraries/Design', 'Design', false]]), 'and with the analysis it says which library each folder is: ' + JSON.stringify(TA.map(f => [f.folder, f.lib, f.out])));
  const SUB = Object.assign({}, LAMP, { 'extra/more.kav': 'webpart More() {\n    webpart("one more thing")\n}\n' });
  const TS = K.fileTree(Object.keys(SUB), K.analyzeFolder(SUB));
  ok(JSON.stringify(TS.map(f => [f.folder, f.lib, f.out, f.files.map(x => x.key).join()])) === JSON.stringify([['src', '', false, 'site.kav'], ['libraries/Lights', 'Lights', false, 'libraries/Lights/lights.kav'], ['libraries/Design', 'Design', false, 'libraries/Design/design.kav'], ['src/extra', '', false, 'extra/more.kav']]),
    'a folder without a library line holds files of the project, so it is shown inside src: ' + JSON.stringify(TS.map(f => [f.folder, f.lib])));
  // a folder of a library that no import line names: the project does not read it
  const ORPH = Object.assign({}, LAMP, { 'site.kav': SITE.replace(/import Design[^\n]*\n/, '').replace('Design.Badge(label: "Help")', ''), [LIB]: LAMP[LIB].replace(/import Design[^\n]*\n/, '').replace('Design.Badge(label: label)', 'webpart("a small label")') });
  const AO = K.analyzeFolder(ORPH), DES = 'libraries/Design/design.kav';
  ok(AO.order.join() === 'site.kav,' + LIB && AO.order.every(f => AO.files[f].diags.filter(d => d.sev === 'error').length === 0), 'without its import line the folder of a library is not read: ' + AO.order.join(', '));
  const TO = K.fileTree(Object.keys(ORPH), AO);
  ok(JSON.stringify(TO.map(f => [f.folder, f.lib, f.out])) === JSON.stringify([['src', '', false], ['libraries/Lights', 'Lights', false], ['libraries/Design', '', true]]), 'and the explorer says so: ' + JSON.stringify(TO.map(f => [f.folder, f.lib, f.out])));
  let quiet = [];
  for (let off = 0; off <= ORPH[DES].length; off += 7) {
    for (const [name, fn] of [['complete', () => K.complete(AO, DES, off)], ['hoverAt', () => K.hoverAt(AO, DES, off)], ['definitionAt', () => K.definitionAt(AO, DES, off)], ['signatureAt', () => K.signatureAt(AO, DES, off)], ['actionsFor', () => K.actionsFor(AO, DES, off, off)],
      ['symbolsOf', () => K.symbolsOf(AO, DES)], ['breadcrumbAt', () => K.breadcrumbAt(AO, DES, off)], ['explainAt', () => K.explainAt(AO, DES, off)], ['unitAt', () => K.unitAt(AO, DES, off)], ['catalogGroups', () => K.catalogGroups(AO, DES, '').length ? null : 'no groups']]) {
      try { const r = fn(); if (r !== null && r !== undefined && !(Array.isArray(r) && r.length === 0)) quiet.push(name + ' at ' + off + ' gave ' + JSON.stringify(r).slice(0, 60)); } catch (e) { quiet.push(name + ' at ' + off + ' THROWS ' + e.message); }
    }
  }
  ok(quiet.length === 0, 'in a file of such a folder every editor service is quiet, and the catalog still opens' + (quiet.length ? ' -> ' + quiet.slice(0, 3).join(' || ') : ''));
  ok(JSON.stringify(K.fileTree(['b.kav', 'a.kav']).map(f => [f.folder, f.files.map(x => x.key).join()])) === JSON.stringify([['src', 'b.kav,a.kav']]), 'a project without folders is one folder, in the order of its files');
  ok(K.fileTree([]).length === 1 && K.fileTree([])[0].folder === 'src' && K.fileTree([])[0].files.length === 0, 'and an empty project still shows src');
  // a new file
  const nf = (t) => K.newFileKey(t, LAMP);
  ok(nf('extras').key === 'extras.kav' && nf('  extras.kav ').key === 'extras.kav', 'a new file gets the ending .kav when it has none: ' + JSON.stringify(nf('extras')));
  ok(nf('libraries/Lights/more').key === 'libraries/Lights/more.kav' && nf('libraries\\Lights\\more.kav').key === 'libraries/Lights/more.kav', 'a new file may go into a folder, such as the folder of a library: ' + JSON.stringify(nf('libraries/Lights/more')));
  ok(nf('src/extras').key === 'extras.kav', 'src/ in front names the files of the project themselves: ' + JSON.stringify(nf('src/extras')));
  ok(!!nf('site.kav').error && /already/.test(nf('site.kav').error) && !!nf('libraries/Lights/lights').error, 'a name that exists is refused: ' + nf('site.kav').error);
  ok(['a b', '../x', '/x', 'x/', 'a//b', 'é', '.kav', 'x.txt', 'a/.kav', 'constructor/../x'].every(t => !!nf(t).error && !nf(t).key), 'and so is a name with a space, with dots that climb out of the project, or with letters that a path may not have: ' + ['a b', '../x', '/x', 'x/', 'a//b', 'é', '.kav', 'x.txt', 'a/.kav'].filter(t => !nf(t).error).join(' '));
  ok(nf('').empty === true && nf('   ').empty === true, 'an empty name is no name');
}
console.log('\n=== 0.1: the Changes panel: what an answer of an agent, or a rename, changed in the source');
{
  // Decision 33: the IDE shows what changed in the source, as one sees it before a commit: what was written, and
  // what is written now. The panel draws what these functions work out.
  const need = ['applyEditsTo', 'diffLines', 'changesBetween', 'guideContradiction', 'guideAnswer', 'lineStartNear', 'changesHtml'].filter((n) => typeof K[n] !== 'function');
  ok(!need.length, 'the functions that work out the differences are there' + (need.length ? '   (missing: ' + need.join(', ') + ')' : ''));
  if (!need.length) {
    const ten = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
    const txt = (a) => a.join('\n') + '\n';
    const ops = (d) => d.hunks.map((h) => h.lines.map((l) => l.op + l.text).join('|'));
    // ---- the lines that differ
    let d = K.diffLines(txt(ten), txt(ten));
    ok(d.added === 0 && d.removed === 0 && d.hunks.length === 0, 'two equal texts have no difference');
    d = K.diffLines(txt(ten), txt(ten.map((x) => x === 'five' ? 'FIVE' : x)));
    ok(d.added === 1 && d.removed === 1 && ops(d).join() === ' two| three| four|-five|+FIVE| six| seven| eight', 'one line that was replaced: the old line, the new line, and three lines around: ' + ops(d).join());
    ok(d.hunks[0].lines.map((l) => l.was + ':' + l.now).join(' ') === '2:2 3:3 4:4 5:0 0:5 6:6 7:7 8:8', 'every line carries its number before and its number now');
    d = K.diffLines(txt(ten), txt(ten.concat(['eleven'])));
    ok(d.added === 1 && d.removed === 0 && ops(d).join() === ' eight| nine| ten|+eleven' && d.hunks[0].lines[3].now === 11, 'a line that was added at the end');
    d = K.diffLines(txt(ten), txt(ten.slice(1)));
    ok(d.added === 0 && d.removed === 1 && ops(d).join() === '-one| two| three| four' && d.hunks[0].lines[0].was === 1 && d.hunks[0].lines[1].now === 1, 'a line that was removed at the start');
    d = K.diffLines(txt(ten), txt(['zero'].concat(ten)));
    ok(d.added === 1 && d.removed === 0 && d.hunks.length === 1 && ops(d).join() === '+zero| one| two| three' && d.hunks[0].lines.map((l) => l.was + ':' + l.now).join(' ') === '0:1 1:2 2:3 3:4' && d.hunks[0].lines[0].go === 1 && d.hunks[0].lines[1].go === 2, 'a line that was added at the start: it has no number before, and every line after it moves down by one: ' + ops(d).join());
    const many = []; for (let i = 1; i <= 30; i++) many.push('line ' + i);
    d = K.diffLines(txt(many), txt(many.map((x) => x === 'line 3' || x === 'line 27' ? x + '!' : x)));
    ok(d.hunks.length === 2 && d.added === 2 && d.removed === 2, 'two changes that are far apart are two pieces');
    d = K.diffLines(txt(many), txt(many.map((x) => x === 'line 10' || x === 'line 14' ? x + '!' : x)));
    ok(d.hunks.length === 1 && d.hunks[0].lines.length === 3 + 2 + 3 + 2 + 3, 'two changes that are near each other are one piece, with the lines between them');
    d = K.diffLines(txt(ten), txt(ten.map((x) => x === 'five' ? 'FIVE' : x)), 1);
    ok(ops(d).join() === ' four|-five|+FIVE| six', 'the number of lines around a change can be given');
    d = K.diffLines('a\r\nb\r\nc\r\n', 'a\nB\nc\n');
    ok(d.added === 1 && d.removed === 1 && ops(d).join() === ' a|-b|+B| c', 'the ends of the lines are not part of a line: a file with other line ends shows only what changed');
    d = K.diffLines('', 'a\nb\n');
    ok(d.added === 2 && d.removed === 0 && ops(d).join() === '+a|+b', 'a text that was empty: every line is new');
    d = K.diffLines('a\nb', 'a\nb\n');
    ok(d.added === 0 && d.removed === 0 && !d.hunks.length, 'a last line with and without its end is the same line');
    {
      // a long text with one change at each end: the differences are found, and fast
      const big = []; for (let i = 0; i < 6000; i++) big.push('row ' + i);
      const big2 = big.slice(); big2[5] = 'changed'; big2.splice(5990, 0, 'new row');
      const t0 = Date.now(); d = K.diffLines(txt(big), txt(big2));
      ok(d.added === 2 && d.removed === 1 && d.hunks.length === 2 && Date.now() - t0 < 3000, 'a text of six thousand lines with two changes far apart: ' + d.hunks.length + ' pieces');
      // two long texts with nothing in common: nobody reads such a list line by line, so the old lines are shown, and then the new ones
      const other = big.map((x) => 'other ' + x);
      const t1 = Date.now(); d = K.diffLines(txt(big), txt(other));
      ok(d.added === 6000 && d.removed === 6000 && d.hunks.length === 1 && d.hunks[0].lines[0].op === '-' && d.hunks[0].lines[5999].op === '-' && d.hunks[0].lines[6000].op === '+' && Date.now() - t1 < 3000, 'two long texts with nothing in common: every old line, and then every new line');
      // past two thousand changed lines the two texts are not matched line by line any more, also where they share a line
      const half = big.slice(0, 1500), a3 = half.concat(['SHARED'], half.map((x) => x + ' b')), b3 = half.map((x) => 'c ' + x).concat(['SHARED'], half.map((x) => 'd ' + x));
      d = K.diffLines(txt(a3), txt(b3));
      ok(d.added === 3001 && d.removed === 3001 && d.hunks.length === 1 && !d.hunks[0].lines.some((l) => l.op === ' '), 'past two thousand changed lines the texts are shown whole, the old one and then the new one: ' + d.removed + ' and ' + d.added);
      d = K.diffLines(txt(['x', 'SHARED', 'y']), txt(['p', 'SHARED', 'q']));
      ok(d.added === 2 && d.removed === 2 && d.hunks[0].lines.map((l) => l.op + l.text).join('|') === '-x|+p| SHARED|-y|+q', 'and below that a shared line stays in its place between the changes');
    }

    // ---- a list of edits, applied to texts
    const base = { 'a.kav': 'one two three', 'b.kav': 'x' };
    const after = K.applyEditsTo(base, [{ file: 'a.kav', s: 0, e: 3, text: 'number ONE' }, { file: 'a.kav', s: 8, e: 13, text: '3' }, { file: 'n.md', s: 0, e: 0, text: 'new\n' }]);
    ok(after['a.kav'] === 'number ONE two 3' && after['b.kav'] === 'x' && after['n.md'] === 'new\n' && base['a.kav'] === 'one two three' && !('n.md' in base), 'edits are applied to a copy of the texts, each at its place in the text as it was, and a text that was not there starts empty');

    // ---- the guide step: a ready answer that corrects one agent line of the banana
    const A0 = K.analyzeFolder(BAN); const review = K.stampReview(A0, K.SAMPLES.banana.review);
    const con = K.guideContradiction(BAN);
    ok(!!con && con.edits.length === 1 && con.edits[0].file === 'banana.kav', 'the guide step has one edit that makes an agent line of the banana contradict the lines above it');
    const f1 = K.applyEditsTo(BAN, con.edits); const A1 = K.analyzeFolder(f1);
    ok(f1['banana.kav'] !== BAN['banana.kav'] && !A1.order.some((f) => A1.files[f].diags.some((x) => x.sev === 'error')), 'the source still checks after that edit');
    const ans = K.guideAnswer(A1, review);
    ok(!!ans && ans.source === K.projectFingerprint(A1) && ans.verdict === 'ready' && ans.descriptions.length === 1 && /^e\d+$/.test(ans.descriptions[0].id) && ans.descriptions[0].agent.length === 1 && !ans.findings.length,
      'and a ready answer for the source as it is then: it gives the agent lines of that one description anew');
    const res = K.applyReviewAnswer(A1, ans, '2026-12-14', review, {});
    ok(!res.error && res.edits.length === 1 && res.fixed.length === 1 && res.fixed[0].kind === 'agent' && res.fixed[0].was.length === 1 && res.fixed[0].now.length === 1, 'the tool applies that answer as it applies an answer of a real reviewer: one agent line corrected');
    const f2 = K.applyEditsTo(f1, res.edits); const A2 = K.analyzeFolder(f2);
    let ch = K.changesBetween({ files: f1, side: {} }, { files: f2, side: {} }, A2);
    ok(ch.length === 1 && ch[0].file === 'banana.kav' && ch[0].kind === 'kavana' && ch[0].note === '' && ch[0].added === 1 && ch[0].removed === 1 && ch[0].hunks.length === 1, 'what the answer changed: one file, one line removed and one line added');
    const hl = ch.length ? ch[0].hunks[0].lines : [];
    const minus = hl.find((l) => l.op === '-') || {}, plus = hl.find((l) => l.op === '+') || {};
    ok(/agent: +"/.test(minus.text || '') && minus.text.includes(con.bad) && /agent: +"/.test(plus.text || '') && plus.text.includes(con.good) && hl.filter((l) => l.op === ' ').length === 6,
      'the line that was written, the line that is written now, and three lines around them: ' + (minus.text || '').trim() + '  ->  ' + (plus.text || '').trim());
    ok(f2['banana.kav'] === BAN['banana.kav'], 'after the answer the sample is again as it was, letter for letter');
    ok(K.guideContradiction(f1) === null && K.guideAnswer(A0, review) === null, 'the step is offered only on the sample as it was, and the answer only where the line contradicts');
    ok(K.changesBetween({ files: f2, side: {} }, { files: f2, side: {} }, A2).length === 0, 'two equal sources: nothing changed');

    // ---- a file of a library, and a decisions file, are on the list like any file, and each says what it is
    const LAMP = K.SAMPLES.lamp.files;
    const L0 = K.analyzeFolder(LAMP); const lreview = K.stampReview(L0, K.SAMPLES.lamp.review);
    const e = K.reviewedDescriptions(L0, lreview, true).find((x) => x.address === 'webpart:Lights.Lamp/webpart:1');
    const lres = K.applyReviewAnswer(L0, { source: K.projectFingerprint(L0), about: 'project', verdict: 'ready', summary: 's', descriptions: [{ id: e.id, decisions: ['It starts dark.', 'The glow is a soft ring of light.', 'The ring is as wide as the lamp.', 'The lamp is round.'] }], findings: [], units: {} }, '2026-12-14', lreview, {}, true);
    ok(!lres.error && lres.edits.length === 2 && lres.edits.filter((x) => x.side).length === 1, 'an answer that moves the decisions of a webpart of a library into a file: one edit of the Kavana file, and one of the decisions file');
    const sideEdits = lres.edits.filter((x) => x.side), kavEdits = lres.edits.filter((x) => !x.side);
    const l2 = K.applyEditsTo(LAMP, kavEdits), s2 = K.applyEditsTo({}, sideEdits);
    const LA2 = K.analyzeFolder(l2, s2);
    ok(!LA2.order.some((f) => LA2.files[f].diags.some((x) => x.sev === 'error')), 'the project checks with the decisions file next to the file of the library');
    ch = K.changesBetween({ files: LAMP, side: {} }, { files: l2, side: s2 }, LA2);
    const libFile = ch.find((c) => c.file === 'libraries/Lights/lights.kav'), decFile = ch.find((c) => c.kind === 'decisions');
    ok(ch.length === 2 && !!libFile && libFile.kind === 'kavana' && libFile.note === 'a file of the library Lights' && libFile.removed === 1 && libFile.added === 1, 'the file of the library is on the list, and it says of which library it is: ' + (libFile ? libFile.note : ''));
    ok(!!decFile && decFile.file === sideEdits[0].file && /^libraries\/Lights\/[\w.-]+\.decisions\.md$/.test(decFile.file) && decFile.created === true && decFile.added === 4 && decFile.removed === 0 && decFile.at === 'webpart:Lights.Lamp/webpart:1' && decFile.note === 'the decisions file of webpart:Lights.Lamp/webpart:1',
      'the decisions file is on the list like any file, as a new file, and it says of which description it is: ' + (decFile ? decFile.note : ''));
    ok(ch.map((c) => c.file).join() === [libFile.file, decFile.file].join() && libFile.name === 'lights.kav' && libFile.folder === 'libraries/Lights', 'the Kavana files come first, each with its folder and its name');
    // the decisions are given anew: the file is written whole, and the difference is by lines
    const L3 = K.reviewedDescriptions(LA2, K.stampReview(LA2, lres.review), true).find((x) => x.address === 'webpart:Lights.Lamp/webpart:1');
    const lres2 = K.applyReviewAnswer(LA2, { source: K.projectFingerprint(LA2), about: 'project', verdict: 'ready', summary: 's', descriptions: [{ id: L3.id, decisions: ['It starts dark.', 'The glow is a soft ring of light.', 'The ring is twice as wide as the lamp.', 'The lamp is round.'] }], findings: [], units: {} }, '2026-12-14', K.stampReview(LA2, lres.review), {}, true);
    const s3 = K.applyEditsTo(s2, lres2.edits.filter((x) => x.side));
    ch = K.changesBetween({ files: l2, side: s2 }, { files: K.applyEditsTo(l2, lres2.edits.filter((x) => !x.side)), side: s3 }, LA2);
    ok(!lres2.error && ch.length === 1 && ch[0].kind === 'decisions' && ch[0].created === false && ch[0].added === 1 && ch[0].removed === 1, 'a decisions file that is written anew shows only the decision that changed');

    // ---- a rename that touches more than one file
    const t = K.targetAt(L0, 'libraries/Lights/lights.kav', LAMP['libraries/Lights/lights.kav'].indexOf('webpart Lamp()') + 10);
    const occ = K.occurrencesOf(L0, t);
    const r2 = K.applyEditsTo(LAMP, occ.map((o) => ({ file: o.file, s: o.s, e: o.e, text: 'Light' })));
    ch = K.changesBetween({ files: LAMP, side: {} }, { files: r2, side: {} }, K.analyzeFolder(r2));
    ok(occ.length >= 2 && ch.length === 2 && ch.map((c) => c.file).sort().join() === 'libraries/Lights/lights.kav,site.kav' && ch.every((c) => c.added === c.removed && c.added >= 1), 'a rename of a webpart of a library shows the file of the library and the file of the project that uses it: ' + ch.map((c) => c.file + ' +' + c.added + ' -' + c.removed).join(', '));
    ok((ch.find((c) => c.file === 'site.kav') || { note: 'x' }).note === '' && ch.find((c) => c.file === 'site.kav').hunks[0].lines.some((l) => l.op === '+' && l.text.includes('Lights.Light()')), 'and the line of the project is shown as it is written now');

    // ---- where a click on a line goes
    d = K.diffLines(txt(ten), txt(ten.map((x) => x === 'five' ? 'FIVE' : x)));
    ok(d.hunks[0].lines.map((l) => l.go).join(' ') === '2 3 4 5 5 6 7 8', 'every line says to which line of the text as it is now a click goes; a line that was taken out goes to the line that stands in its place');
    d = K.diffLines(txt(ten), txt(ten.slice(0, 9)));
    ok(d.hunks[0].lines.map((l) => l.op + l.go).join('|') === ' 7| 8| 9|-9', 'a line that was taken out at the end goes to the last line: ' + d.hunks[0].lines.map((l) => l.op + l.go).join('|'));
    d = K.diffLines(txt(['only']), '');
    ok(d.hunks[0].lines[0].go === 1, 'and in a text that is empty now, to its first line');
    const T = 'a\nb\nc\nb\n';
    ok(K.lineStartNear(T, 1) === 0 && K.lineStartNear(T, 2) === 2 && K.lineStartNear(T, 4) === 6 && K.lineStartNear(T, 99) === 6 && K.lineStartNear(T, 0) === 0 && K.lineStartNear('', 3) === 0, 'the start of a line by its number; past the end it is the last line');
    ok(K.lineStartNear('x\n' + T, 2, 'b') === 4 && K.lineStartNear('x\ny\n' + T, 4, 'c') === 8, 'when lines were added above since, the nearest line with the same words is taken');
    ok(K.lineStartNear(T, 3, 'zzz') === 4 && K.lineStartNear(T, 2, 'b') === 2, 'and the line of that number when it has those words, or when no line has them');

    // ---- the panel, as HTML
    const count = (s, x) => s.split(x).length - 1;
    const chLib = K.changesBetween({ files: LAMP, side: {} }, { files: l2, side: s2 }, LA2);
    let html = K.changesHtml({ label: 'The answer of the reviewer', when: '2026-12-14 12:03', list: chLib }, '<i>F</i>');
    ok(count(html, 'class="cfile"') === 2 && html.includes('a file of the library Lights') && html.includes('the decisions file of webpart:Lights.Lamp/webpart:1') && html.includes('a new file') && count(html, '<i>F</i>') === 2, 'the panel lists every file that changed, and says of a file of a library and of a decisions file what it is');
    ok(html.includes('The answer of the reviewer') && html.includes('2026-12-14 12:03') && html.includes('2 files') && html.includes('5 lines added') && html.includes('1 line removed'), 'its head says what changed the source, when, and how much');
    ok(count(html, 'class="crow c-del"') === 1 && count(html, 'class="crow c-add"') === 5 && count(html, 'class="crow c-ctx"') === 6, 'a line that was taken out, the lines that were put in, and three lines around a change, each marked for its color');
    ok(/class="crow c-del" data-file="libraries\/Lights\/lights\.kav" data-go="\d+"/.test(html) && /class="crow c-add" data-file="libraries\/Lights\/lights\.kav" data-go="\d+"/.test(html), 'a line says in which file it is, and to which line a click goes');
    ok(count(html, 'data-at="webpart:Lights.Lamp/webpart:1"') === 5 && /class="cfile" data-file="libraries\/Lights\/[\w.-]+\.decisions\.md" data-at="webpart:Lights\.Lamp\/webpart:1"/.test(html), 'a line of a decisions file goes to the description that names the file');
    ok(/<span class="cs" aria-label="taken out">-<\/span>/.test(html) && /<span class="cs" aria-label="put in">\+<\/span>/.test(html), 'the sign of a line says the same as its color, for whoever does not see the colors');
    html = K.changesHtml({ label: 'x', when: '', list: K.changesBetween({ files: { 'a.kav': 'x <b> & "q"\n' }, side: {} }, { files: { 'a.kav': 'y <i>\n' }, side: {} }, null) });
    ok(html.includes('x &lt;b&gt; &amp; &quot;q&quot;') && html.includes('y &lt;i&gt;') && !html.includes('<b> &'), 'the text of a line is shown as it is written, and never read as HTML');
    ok(K.changesHtml(null).includes('Nothing to show yet') && !K.changesHtml(null).includes('cfile'), 'before anything changed the panel says what it will show');
    html = K.changesHtml({ label: 'The answer of the reviewer', when: '2026-12-14 12:03', list: [] });
    ok(html.includes('The answer of the reviewer') && html.includes('changed nothing in the source') && !html.includes('cfile'), 'an answer that changed nothing in the source: the panel says so');
    {
      // two pieces of one file stand apart
      d = K.changesBetween({ files: { 'a.kav': txt(many) }, side: {} }, { files: { 'a.kav': txt(many.map((x) => x === 'line 3' || x === 'line 27' ? x + '!' : x)) }, side: {} }, null);
      html = K.changesHtml({ label: 'x', when: '', list: d });
      ok(count(html, 'class="chunk"') === 2 && count(html, 'class="cfile"') === 1 && html.includes('2 lines added') && html.includes('2 lines removed'), 'two pieces of one file stand apart under the one file');
    }

    // ---- the fold line: the unchanged lines that no piece shows are counted, and the panel says how many
    {
      const base40 = []; for (let i = 1; i <= 40; i++) base40.push('line ' + i);
      const edited = (...at) => base40.map((x, i) => at.indexOf(i + 1) >= 0 ? x + '!' : x);
      // what the pieces show of the text as it was (the lines that stay and the lines that went) and of the text as it is now (the lines that stay and the lines that came), by line number
      const shownWas = (r) => r.hunks.reduce((a, h) => a.concat(h.lines.filter((l) => l.op !== '+').map((l) => l.was)), []);
      const shownNow = (r) => r.hunks.reduce((a, h) => a.concat(h.lines.filter((l) => l.op !== '-').map((l) => l.now)), []);
      // the stretches of the lines 1 to total that none of these numbers is in, each as its length
      const gaps = (nums, total) => { const have = new Set(nums); const out = []; let run = 0; for (let i = 1; i <= total; i++) { if (have.has(i)) { if (run) out.push(run); run = 0; } else run++; } if (run) out.push(run); return out; };
      const said = (r) => r.hunks.map((h) => h.skipped).concat([r.tail]).filter((k) => k > 0);
      const sum = (a) => a.reduce((x, y) => x + y, 0);
      d = K.diffLines(txt(base40), txt(edited(5, 30)));
      ok(d.hunks.length === 2 && d.hunks[0].skipped === 1 && d.hunks[1].skipped === 18 && d.tail === 7, 'a text of 40 lines with a change at line 5 and one at line 30: the first piece hides 1 line before it, the second 18, and 7 are hidden after the last: ' + d.hunks.map((h) => h.skipped).join(', ') + ' and ' + d.tail);
      ok(JSON.stringify(gaps(shownWas(d), 40)) === JSON.stringify(said(d)) && JSON.stringify(gaps(shownNow(d), 40)) === JSON.stringify(said(d)), 'those counts are exactly the stretches that no piece shows, in the text as it was and in the text as it is now: ' + JSON.stringify(gaps(shownWas(d), 40)) + ' and ' + JSON.stringify(gaps(shownNow(d), 40)));
      ok(shownWas(d).length + sum(said(d)) === 40 && shownNow(d).length + sum(said(d)) === 40, 'the lines that are shown and the lines that are hidden add up to the 40 lines, before and now');
      d = K.diffLines(txt(base40), txt(edited(1)));
      ok(d.hunks.length === 1 && d.hunks[0].skipped === 0 && d.tail === 36 && JSON.stringify(gaps(shownWas(d), 40)) === JSON.stringify([36]), 'a change in the first line: nothing is hidden before it, and 36 lines are hidden after it');
      d = K.diffLines(txt(base40), txt(edited(40)));
      ok(d.hunks.length === 1 && d.hunks[0].skipped === 36 && d.tail === 0, 'a change in the last line: 36 lines are hidden before it, and none after it');
      d = K.diffLines(txt(base40), txt(base40));
      ok(d.hunks.length === 0 && d.tail === 0, 'two equal texts have no pieces, so nothing is counted as hidden');
      d = K.diffLines('', 'a\nb\nc\n');
      ok(d.hunks.length === 1 && d.hunks[0].skipped === 0 && d.tail === 0, 'a text that was empty shows every line, so nothing is hidden');
      d = K.diffLines(txt(ten), txt(ten.map((x) => x === 'five' ? 'FIVE' : x)), 0);
      ok(d.hunks.length === 1 && d.hunks[0].skipped === 4 && d.tail === 5, 'with no lines around a change, every line that did not change is hidden: ' + d.hunks[0].skipped + ' before and ' + d.tail + ' after');
      d = K.diffLines(txt(base40), txt(edited(10, 14)));
      ok(d.hunks.length === 1 && d.hunks[0].skipped === 6 && d.tail === 23, 'two changes near each other are one piece: the lines between them are shown, and only the lines around them are counted');
      // the same, for many texts that are made at random: every count is a stretch that no piece shows
      {
        let seed = 20261214; const rnd = (n) => { seed = (seed + 0x6D2B79F5) | 0; let x = Math.imul(seed ^ (seed >>> 15), 1 | seed); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return Math.floor((((x ^ (x >>> 14)) >>> 0) / 4294967296) * n); };
        let bad = '', cases = 0, withFolds = 0;
        for (let t = 0; t < 400 && !bad; t++) {
          const a = []; const n = 1 + rnd(70); for (let i = 0; i < n; i++) a.push('l' + i);
          const b = a.slice();
          for (let j = rnd(7); j > 0; j--) { const op = rnd(3), at = rnd(b.length + 1); if (op === 0) b.splice(at, 0, 'new' + j); else if (op === 1 && b.length > 1) b.splice(at % b.length, 1); else b[at % b.length] = 'chg' + j; }
          const r = K.diffLines(txt(a), txt(b), 1 + rnd(4));   // with no line around a change, two stretches on each side of an insertion look like one in the old text
          cases++;
          if (!r.hunks.length) { if (r.tail !== 0 || a.join() !== b.join()) bad = 'case ' + t + ': no pieces, but the texts differ or tail is ' + r.tail; continue; }
          if (JSON.stringify(gaps(shownWas(r), a.length)) !== JSON.stringify(said(r)) || JSON.stringify(gaps(shownNow(r), b.length)) !== JSON.stringify(said(r))) bad = 'case ' + t + ': the counts ' + JSON.stringify(said(r)) + ' are not the hidden stretches ' + JSON.stringify(gaps(shownWas(r), a.length)) + ' / ' + JSON.stringify(gaps(shownNow(r), b.length));
          else if (r.hunks.some((h, i) => i > 0 && h.skipped < 1) || r.tail < 0 || r.hunks[0].skipped < 0) bad = 'case ' + t + ': a piece after the first stands against the piece before it';
          if (said(r).length) withFolds++;
        }
        ok(!bad && withFolds > 100, 'in ' + cases + ' texts made at random, the counts are always the hidden stretches, and a stretch between two pieces is never empty (' + withFolds + ' had something hidden)' + (bad ? ': ' + bad : ''));
      }
      // the panel
      const folds = (h) => (h.match(/<div class="crow c-fold">[^<]*<\/div>/g) || []).map((x) => x.replace(/<[^>]*>/g, ''));
      const places = (h, re) => { const out = []; const g = new RegExp(re, 'g'); let m; while ((m = g.exec(h))) out.push(m.index); return out; };
      const list40 = K.changesBetween({ files: { 'a.kav': txt(base40) }, side: {} }, { files: { 'a.kav': txt(edited(5, 30)) }, side: {} }, null);
      ok(list40.length === 1 && list40[0].tail === 7 && list40[0].hunks[0].skipped === 1 && list40[0].hunks[1].skipped === 18, 'the list of what changed keeps the counts of every file');
      html = K.changesHtml({ label: 'x', when: '', list: list40 });
      ok(JSON.stringify(folds(html)) === JSON.stringify(['1 unchanged line', '18 unchanged lines', '7 unchanged lines']), 'the panel puts one line in the place of each hidden stretch, and it says how many lines the stretch holds, in the singular for one: ' + JSON.stringify(folds(html)));
      const fo = places(html, 'class="crow c-fold"'), dl = places(html, 'class="crow c-del"');
      ok(fo.length === 3 && dl.length === 2 && fo[0] < dl[0] && dl[0] < fo[1] && fo[1] < dl[1] && dl[1] < fo[2], 'one stands before the first piece, one between the two pieces, and one after the last');
      ok(!/class="crow c-fold"[^>]*(data-|tabindex)/.test(html) && /class="crow c-ctx" data-file="a\.kav" data-go="\d+" tabindex="0"/.test(html), 'a fold line is not a link to a line: it has no file and no line to go to, and the lines of the pieces still have them');
      html = K.changesHtml({ label: 'x', when: '', list: K.changesBetween({ files: { 'a.kav': txt(base40) }, side: {} }, { files: { 'a.kav': txt(edited(1)) }, side: {} }, null) });
      ok(JSON.stringify(folds(html)) === JSON.stringify(['36 unchanged lines']) && places(html, 'c-fold')[0] > places(html, 'c-del')[0] && /<div class="chunk"><div class="crow c-del"/.test(html), 'a change in the first line has no fold line before it, and one after it');
      html = K.changesHtml({ label: 'x', when: '', list: K.changesBetween({ files: { 'a.kav': txt(ten.slice(0, 5)) }, side: {} }, { files: { 'a.kav': txt(['ONE'].concat(ten.slice(1, 5))) }, side: {} }, null) });
      ok(JSON.stringify(folds(html)) === JSON.stringify(['1 unchanged line']), 'one line hidden after the last piece is said in the singular too: ' + JSON.stringify(folds(html)));
      html = K.changesHtml({ label: 'x', when: '', list: K.changesBetween({ files: { 'a.kav': txt(ten) }, side: {} }, { files: { 'a.kav': txt(ten.map((x) => x === 'five' ? 'FIVE' : x)) }, side: {} }, null) });
      ok(JSON.stringify(folds(html)) === JSON.stringify(['1 unchanged line', '2 unchanged lines']), 'a change at line 5 of 10 hides one line before it and two after it: ' + JSON.stringify(folds(html)));
      html = K.changesHtml({ label: 'x', when: '', list: K.changesBetween({ files: {}, side: {} }, { files: { 'new.kav': txt(base40) }, side: {} }, null) });
      ok(folds(html).length === 0 && html.includes('a new file'), 'a new file shows all its lines, so nothing is folded');
      // what an earlier page saved has no counts: its panel is drawn as before, with no fold line and no error
      const saved = { label: 'An earlier answer', when: '2026-12-13 10:00', list: [{ file: 'a.kav', name: 'a.kav', folder: 'src', kind: 'kavana', note: '', at: '', created: false, deleted: false, added: 1, removed: 1, hunks: [{ lines: [{ op: '-', text: 'x', was: 1, now: 0, go: 1 }, { op: '+', text: 'y', was: 0, now: 1, go: 1 }] }] }] };
      let drawn = ''; try { drawn = K.changesHtml(saved); } catch (e) { drawn = 'THREW ' + e.message; }
      ok(drawn.includes('An earlier answer') && drawn.includes('class="crow c-del"') && !drawn.includes('c-fold') && !drawn.startsWith('THREW'), 'a record that an earlier page saved has no counts, and its panel is drawn without fold lines');
    }
  }
}

console.log('\n=== 0.1: the Output panel says what an answer of the reviewer corrected');
{
  // the command line says it in these words (kavana review apply); the IDE says the same
  const fixed = [
    { at: 'webpart:Banana/on:pressDown', kind: 'intent', was: ['The banana ducks down, then pops back up.'], now: ['The banana crouches low.'], long: false },
    { at: 'webpart:Arrows/webpart:1', kind: 'agent', was: ['Round buttons. A held button looks pressed.'], now: [], long: false },
    { at: 'webpart:Arrows/webpart:2', kind: 'agent', was: ['one', 'two'], now: ['three'], long: true },
    { at: 'webpart:Banana/on:pressUp', kind: 'agent', was: [], now: ['It hops.'], long: false },
    { at: 'site/theme', kind: 'agent', was: ['Rounded shapes.'], now: ['a', 'b', 'c'], long: false, file: 'site.theme.decisions.md' },
    { at: 'site/layout', kind: 'agent', was: [], now: ['a'], long: false, file: 'site.layout.decisions.md' }
  ];
  const lines = typeof K.fixedLines === 'function' ? K.fixedLines(fixed) : null;
  ok(!!lines && lines.length === fixed.length, 'one text for each thing that the answer corrected' + (lines ? '' : '   (fixedLines is missing)'));
  if (lines) {
    ok(lines[0] === 'webpart:Banana/on:pressDown: its intent line was written anew', 'an intent line that was written anew: ' + lines[0]);
    ok(lines[1] === 'webpart:Arrows/webpart:1: 1 decision(s) corrected or deleted' && lines[2] === 'webpart:Arrows/webpart:2: 2 decision(s) corrected or deleted', 'agent lines that held decisions before: how many were corrected or deleted: ' + lines[1] + ' | ' + lines[2]);
    ok(lines[3] === 'webpart:Banana/on:pressUp: its agent lines were given anew', 'agent lines that held none before: given anew: ' + lines[3]);
    ok(lines[4] === 'site/theme: 1 decision(s) corrected or deleted, and its decisions are now in the file site.theme.decisions.md' && lines[5] === 'site/layout: its agent lines were given anew, and its decisions are now in the file site.layout.decisions.md', 'an entry with a file says that its decisions are now in that file, whichever of the two it is: ' + lines[4] + ' | ' + lines[5]);
    ok(K.fixedLines([]).length === 0 && K.fixedLines(undefined).length === 0 && K.fixedLines(null).length === 0, 'nothing corrected: no text');
    // the wording is the wording of the command line: the pieces are taken from cli.js itself, so the two cannot drift
    const cli = fs.readFileSync(path.join(dir, 'cli.js'), 'utf8');
    const row = cli.split('\n').filter((l) => l.includes('res.fixed.forEach'))[0] || '';
    ok(['its intent line was written anew', 'decision(s) corrected or deleted', 'its agent lines were given anew', ', and its decisions are now in the file '].every((p) => row.includes(p) && lines.join('\n').includes(p)), 'every piece of the wording stands in cli.js, in the line that says what kavana review apply corrected');
    // what the tool really reports, for answers on the sample: the guide answer that corrects one agent line, and the decisions moved into a file
    const A0 = K.analyzeFolder(BAN); const rv = K.stampReview(A0, K.SAMPLES.banana.review);
    const con = K.guideContradiction(BAN); const f1 = K.applyEditsTo(BAN, con.edits); const A1 = K.analyzeFolder(f1);
    const r1 = K.applyReviewAnswer(A1, K.guideAnswer(A1, rv), '2026-12-14', rv, {});
    ok(!r1.error && K.fixedLines(r1.fixed).join('|') === 'webpart:Banana/on:pressDown: 1 decision(s) corrected or deleted', 'the answer of the guide corrects one agent line, and the panel says so: ' + K.fixedLines(r1.fixed).join('|'));
    const r2 = K.applyReviewAnswer(A0, { source: K.projectFingerprint(A0), about: 'project', verdict: 'ready', summary: 's', descriptions: [{ id: 'e1', decisions: ['Shapes are rounded.', 'Buttons are chunky.'] }], findings: [], units: {} }, '2026-12-14', rv, {}, true);
    ok(!r2.error && K.fixedLines(r2.fixed).join('|') === 'site/theme: 1 decision(s) corrected or deleted, and its decisions are now in the file site.theme.decisions.md', 'an answer that moves the decisions of a description into a file says where they are now: ' + K.fixedLines(r2.fixed).join('|'));
    const d4 = K.reviewedDescriptions(A0, rv, true).find((x) => x.address === 'webpart:Banana/on:pressDown');
    const edited = K.applyEditsTo(BAN, [{ file: 'banana.kav', s: BAN['banana.kav'].indexOf('"duck"'), e: BAN['banana.kav'].indexOf('"duck"') + 6, text: '"crouch low"' }]);
    const A3 = K.analyzeFolder(edited);
    const d4b = K.reviewedDescriptions(A3, rv, true).find((x) => x.address === 'webpart:Banana/on:pressDown');
    const r3 = K.applyReviewAnswer(A3, { source: K.projectFingerprint(A3), about: 'project', verdict: 'ready', summary: 's', descriptions: [{ id: d4b.id, intent: 'The banana crouches low, then pops back up.' }], findings: [], units: {} }, '2026-12-14', rv, {});
    ok(!!d4 && !r3.error && K.fixedLines(r3.fixed).join('|') === 'webpart:Banana/on:pressDown: its intent line was written anew', 'an intent line written anew for a description whose human line was edited: ' + K.fixedLines(r3.fixed).join('|'));
  }
}

console.log('\n=== 0.1: a decisions file stands next to the source, and is never a file of the project');
{
  // A reported fault: a pasted answer with "decisions": [...] for the description e1 of Banana Disco made
  // site.theme.decisions.md a file of the project, which was read as Kavana (ten K001 and a K324). The IDE gives the
  // edits of an answer to routeEdits: an edit with side goes into the decisions files, the others into the editor.
  const need = ['routeEdits', 'keepDecisionsApart'].filter((n) => typeof K[n] !== 'function');
  ok(!need.length, 'the functions that keep a decisions file apart from the files of the project are there' + (need.length ? '   (missing: ' + need.join(', ') + ')' : ''));
  const errorsOf = (A) => A.order.reduce((n, f) => n + A.files[f].diags.filter((x) => x.sev === 'error').length, 0);
  const codesOf = (A) => A.order.reduce((a, f) => a.concat(A.files[f].diags.filter((x) => x.sev === 'error').map((x) => x.code)), []);
  const A0 = K.analyzeFolder(BAN); const rv = K.stampReview(A0, K.SAMPLES.banana.review);
  const e1 = K.reviewedDescriptions(A0, rv, true)[0];
  ok(e1.id === 'e1' && e1.address === 'site/theme' && e1.file === 'site.kav', 'the description e1 of the sample Banana Disco is the mood of the theme, in site.kav');
  const ans = { source: K.projectFingerprint(A0), about: 'project', verdict: 'ready', summary: 'The mood has three decisions.', descriptions: [{ id: 'e1', decisions: ['Shapes are rounded.', 'Buttons are chunky.', 'Motion is short and springy.'] }], findings: [], units: {} };
  const parsed = K.parseReviewAnswer(JSON.stringify(ans));      // what the Paste button does with the text of the box
  const res = K.applyReviewAnswer(A0, parsed.value, '2026-12-14', rv, {});
  const sideEdit = res.edits.filter((x) => x.side), kavEdit = res.edits.filter((x) => !x.side);
  ok(!parsed.error && !res.error && res.edits.length === 2 && sideEdit.length === 1 && kavEdit.length === 1 && sideEdit[0].file === 'site.theme.decisions.md' && kavEdit[0].file === 'site.kav', 'the answer gives one edit of the decisions file, marked side, and one edit of site.kav: ' + res.edits.map((x) => (x.side ? 'side ' : '') + x.file).join(', '));
  if (!need.length) {
    const r = K.routeEdits({}, res.edits);
    ok(Object.keys(r.side).join() === 'site.theme.decisions.md' && r.side['site.theme.decisions.md'] === 'Shapes are rounded.\nButtons are chunky.\nMotion is short and springy.\n' && r.kavana.length === 1 && r.kavana[0] === kavEdit[0] && r.written === 1, 'an edit with side goes into the decisions files, as the whole file, and the other edits are left for the editor');
    const r0 = K.routeEdits({ 'x.decisions.md': 'x\n' }, kavEdit);
    ok(r0.written === 0 && r0.kavana.length === 1 && JSON.stringify(r0.side) === JSON.stringify({ 'x.decisions.md': 'x\n' }), 'edits of Kavana files alone leave the decisions files as they were');
    const rn = K.routeEdits(undefined, undefined);
    ok(rn.written === 0 && rn.kavana.length === 0 && JSON.stringify(rn.side) === '{}', 'no edits: nothing is written');
    const was = { 'site.theme.decisions.md': 'old\n' }; K.routeEdits(was, sideEdit);
    ok(JSON.stringify(was) === JSON.stringify({ 'site.theme.decisions.md': 'old\n' }), 'the decisions files that were handed over are not changed: the new texts are given back');
    const files2 = K.applyEditsTo(BAN, r.kavana);
    ok(Object.keys(files2).join() === Object.keys(BAN).join() && !Object.keys(files2).some((f) => /\.md$/i.test(f)), 'the files of the project are the same files as before: no decisions file is among them');
    const A2 = K.analyzeFolder(files2, r.side);
    ok(A2.order.join() === 'site.kav,banana.kav' && errorsOf(A2) === 0, 'the check reads the Kavana files only, and finds no error: ' + codesOf(A2).join(' '));
    const named = A2.words.find((x) => x.node && x.node.filePath === 'site.theme.decisions.md');
    ok(!!named && named.file === 'site.kav' && named.node.fileLines.length === 3 && named.node.fileLines[0].text === 'Shapes are rounded.', 'the description that names the file finds it, with its three decisions');
    const wrong = K.analyzeFolder(Object.assign({}, files2, r.side));
    ok(wrong.order.indexOf('site.theme.decisions.md') >= 0 && codesOf(wrong).filter((c) => c === 'K001').length >= 2 && codesOf(wrong).indexOf('K324') >= 0, 'what the fault looked like: with the file among the files of the project it is read as Kavana, and the description does not find it: ' + codesOf(wrong).length + ' errors, ' + codesOf(wrong).filter((c) => c === 'K001').length + ' of them K001, and ' + (codesOf(wrong).indexOf('K324') >= 0 ? 'a K324' : 'no K324'));
    // a second answer for the same description gives its decisions anew: the file is written whole, and no Kavana file is touched
    const rv2 = K.stampReview(A2, res.review); const e1b = K.reviewedDescriptions(A2, rv2, true)[0];
    const res2 = K.applyReviewAnswer(A2, { source: K.projectFingerprint(A2), about: 'project', verdict: 'ready', summary: 's', descriptions: [{ id: e1b.id, decisions: ['Shapes are rounded.', 'Buttons are very chunky.'] }], findings: [], units: {} }, '2026-12-14', rv2, {}, true);
    const r2 = K.routeEdits(r.side, res2.edits);
    ok(!res2.error && r2.kavana.length === 0 && r2.written === 1 &&r2.side['site.theme.decisions.md'] === 'Shapes are rounded.\nButtons are very chunky.\n' && errorsOf(K.analyzeFolder(files2, r2.side)) === 0, 'an answer that gives the decisions anew writes the file whole and touches no Kavana file: the IDE checks the source again all the same');
    // the explorer
    const tree = K.fileTree(Object.keys(files2), A2, r.side);
    const top = tree[0];
    ok(tree.length === 1 && top.folder === 'src' && top.files.map((x) => x.key).join() === 'site.kav,banana.kav' && top.decisions.length === 1 && top.decisions[0].key === 'site.theme.decisions.md' && top.decisions[0].name === 'site.theme.decisions.md' && top.decisions[0].at === 'site/theme',
      'the explorer lists the file as a decisions file, in the folder of the file that names it, and says which description names it: ' + JSON.stringify(top.decisions));
    ok(K.fileTree(Object.keys(files2), A2).every((f) => Array.isArray(f.decisions) && !f.decisions.length) && K.fileTree(['b.kav', 'a.kav']).every((f) => Array.isArray(f.decisions) && !f.decisions.length), 'without decisions files every folder says that it holds none');
    const orphan = K.fileTree(Object.keys(files2), A2, Object.assign({}, r.side, { 'Other.decisions.md': 'x\n' }));
    ok(orphan[0].decisions.map((x) => x.key + '=' + x.at).join() === 'Other.decisions.md=,site.theme.decisions.md=site/theme', 'a decisions file that no description names is listed too, without a place: ' + orphan[0].decisions.map((x) => x.key + '=' + x.at).join());
    // a library
    const LAMP = K.SAMPLES.lamp.files; const L0 = K.analyzeFolder(LAMP); const lrv = K.stampReview(L0, K.SAMPLES.lamp.review);
    const le = K.reviewedDescriptions(L0, lrv, true).find((x) => x.address === 'webpart:Lights.Lamp/webpart:1');
    const lres = K.applyReviewAnswer(L0, { source: K.projectFingerprint(L0), about: 'project', verdict: 'ready', summary: 's', descriptions: [{ id: le.id, decisions: ['It starts dark.', 'The glow is a soft ring of light.', 'The ring is as wide as the lamp.', 'The lamp is round.'] }], findings: [], units: {} }, '2026-12-14', lrv, {}, true);
    const lr = K.routeEdits({}, lres.edits); const l2 = K.applyEditsTo(LAMP, lr.kavana); const LA2 = K.analyzeFolder(l2, lr.side);
    const ltree = K.fileTree(Object.keys(l2), LA2, lr.side); const lib = ltree.find((f) => f.lib === 'Lights');
    ok(!lres.error && errorsOf(LA2) === 0 && !!lib && lib.decisions.length === 1 && lib.decisions[0].key.indexOf('libraries/Lights/') === 0 && lib.decisions[0].at === 'webpart:Lights.Lamp/webpart:1' && ltree.every((f) => f === lib || !f.decisions.length), 'a decisions file of a library stands in the folder of that library, and in no other: ' + JSON.stringify(lib && lib.decisions));
    // the Changes panel
    const ch = K.changesBetween({ files: BAN, side: {} }, { files: files2, side: r.side }, A2);
    const dec = ch.find((c) => c.kind === 'decisions');
    ok(ch.length === 2 && ch[0].kind === 'kavana' && ch[0].file === 'site.kav' && !!dec && dec.file === 'site.theme.decisions.md' && dec.created === true && dec.at === 'site/theme' && dec.note === 'the decisions file of site/theme' && dec.added === 3 && dec.removed === 0, 'the Changes panel lists the file as a decisions file: new, with its three decisions, and the description that names it');
    const html = K.changesHtml({ label: 'The answer of the reviewer', when: '', list: ch }, '<i>F</i>');
    ok(html.includes('class="cfile" data-file="site.theme.decisions.md" data-at="site/theme"') && html.includes('the decisions file of site/theme') && (html.match(/data-at="site\/theme"/g) || []).length === 4, 'and its file and its three lines go to the description that names it, not to a tab');
    // a page that an earlier build saved, with the file among its files: the file goes where it belongs
    const kept = K.keepDecisionsApart(Object.assign({}, files2, r.side), {});
    ok(Object.keys(kept.files).join() === 'site.kav,banana.kav' && JSON.stringify(kept.side) === JSON.stringify(r.side) && kept.moved.join() === 'site.theme.decisions.md' && errorsOf(K.analyzeFolder(kept.files, kept.side)) === 0, 'a saved project with the file among its files gets it back: the file moves to the decisions files, and the check is clean again');
    const kept2 = K.keepDecisionsApart({ 'a.kav': 'x', 'a.decisions.md': 'one\n', 'libraries/L/b.kav': 'y', 'libraries/L/b.decisions.MD': 'two\n' }, { 'c.decisions.md': 'three\n', 'a.decisions.md': 'newer\n' });
    ok(Object.keys(kept2.files).join() === 'a.kav,libraries/L/b.kav' && JSON.stringify(kept2.side) === JSON.stringify({ 'c.decisions.md': 'three\n', 'a.decisions.md': 'newer\n', 'libraries/L/b.decisions.MD': 'two\n' }) && kept2.moved.join() === 'a.decisions.md,libraries/L/b.decisions.MD', 'every .md among the files moves; where the decisions files already hold that name, they stay as they are: ' + JSON.stringify(kept2.side));
    const k0 = K.keepDecisionsApart(BAN, {});
    ok(k0.moved.length === 0 && JSON.stringify(k0.files) === JSON.stringify(BAN) && JSON.stringify(k0.side) === '{}' && k0.files !== BAN, 'a project of Kavana files only is left as it is');
  }
}

console.log('\n=== 0.1: a rename covers every use in a library, and the map speaks of what the project uses');
{
  // L13, L10
  const W = (h, i) => 'webpart({\n        human:  "' + h + '",\n        intent: "' + i + '",\n        agent:  ""\n    })';
  const DESIGN = 'library Design "Small things."\n\nwebpart Badge() {\n    ' + W('a badge', 'A badge.') + '\n}\n';
  const LIGHTS = 'library Lights "Lamps."\nimport Design from "../Design"\n\ndata Bulb {\n    watts: number\n}\n\nvar bulbs: Bulb[] = [\n    { watts: 40 }\n]\n\nrole Admin "Whoever runs it."\n\n' +
    'webpart Lamp() {\n    ' + W('a lamp', 'A lamp.') + '\n}\n\n' +
    // nothing of the project uses the next two
    'webpart Spare(items: Bulb[]) {\n    var lamp = Lamp()\n    var tag = Design.Badge()\n    var list = new ' + W('a list', 'A list of {bulbs} and of {items}.') + '\n    return list\n}\n\n' +
    '@sqlite\ndatabase Store {\n    table NotUsed "Rows that nobody uses." {\n        x: text "x"\n    }\n}\n\nfunction unusedFn() {\n    "does a thing on the server"\n}\n';
  const SITE = 'import Lights from "libraries/Lights"\n\n@vue @python @tailwind\nwebsite Web {\n    @auth(Lights.Admin)\n    page Home at "/" {\n        Lights.Lamp()\n        ' + W('the list', 'Show {Lights.bulbs} here.') + '\n    }\n}\n';
  const FILES = { 'site.kav': SITE, 'libraries/Lights/lights.kav': LIGHTS, 'libraries/Design/design.kav': DESIGN };
  const LIB = 'libraries/Lights/lights.kav', DES = 'libraries/Design/design.kav';
  const hard = (A) => A.order.reduce((a, f) => a.concat(A.files[f].diags.filter(d => d.sev === 'error' && d.code !== 'K310').map(d => f + ' ' + d.code + ' ' + d.msg)), []);
  const A0 = K.analyzeFolder(FILES);
  ok(hard(A0).length === 0 && !A0.units.some(u => u.id === 'webpart:Lights.Spare'), 'the project is in order, and it does not use the webpart Spare of the library: ' + hard(A0).join(' | '));
  const rename = (file, needle, shift, name) => {
    const r = K.renameOccurrences(FILES, {}, file, FILES[file].indexOf(needle) + shift);
    if (!r) return null;
    const files = K.applyEditsTo(FILES, r.occ.map(o => ({ file: o.file, s: o.s, e: o.e, text: name })));
    // after the rename the project is in order, and so is every library when all of it is read
    return { occ: r.occ, files: files, bad: hard(K.analyzeFolder(files)).concat(hard(K.analyzeFolder(files, {}, { reachAll: true }))), old: r.occ.map(o => FILES[o.file].slice(o.s, o.e)) };
  };

  let r = rename('site.kav', 'Lights.Lamp()', 8, 'Light');
  ok(!!r && r.bad.length === 0 && r.old.every(x => x === 'Lamp') && r.files[LIB].includes('var lamp = Light()') && r.files[LIB].includes('webpart Light() {') && r.files['site.kav'].includes('Lights.Light()'),
    'renaming a webpart of a library reaches the use inside a webpart of the library that the project does not use: ' + (r ? r.occ.length + ' places' + (r.bad.length ? ' -> ' + r.bad.join(' | ') : '') : 'no target'));
  r = rename(LIB, 'data Bulb', 6, 'Globe');
  ok(!!r && r.bad.length === 0 && r.files[LIB].includes('webpart Spare(items: Globe[])') && r.files[LIB].includes('var bulbs: Globe[]'), 'renaming a data shape of a library reaches the type of a value there: ' + (r ? r.occ.length + ' places' + (r.bad.length ? ' -> ' + r.bad.join(' | ') : '') : 'no target'));
  r = rename(LIB, 'var bulbs', 5, 'globes');
  ok(!!r && r.bad.length === 0 && r.files[LIB].includes('A list of {globes} and of {items}.') && r.files['site.kav'].includes('Show {Lights.globes} here.') && !r.files['site.kav'].includes('{globes.'),
    'renaming a value of a library changes its name inside a text, in the library and in the project, and leaves the name of the library in front of it: ' + (r ? r.occ.length + ' places' + (r.bad.length ? ' -> ' + r.bad.join(' | ') : '') : 'no target'));
  r = rename(LIB, 'role Admin', 6, 'Boss');
  ok(!!r && r.bad.length === 0 && r.files['site.kav'].includes('@auth(Lights.Boss)'), 'renaming a role of a library keeps the name of the library in front of it: ' + (r ? r.files['site.kav'].split('\n')[4].trim() + (r.bad.length ? ' -> ' + r.bad.join(' | ') : '') : 'no target'));
  r = rename('site.kav', 'import Lights', 8, 'Lumen');
  ok(!!r && r.bad.length === 0 && r.files['site.kav'].includes('import Lumen from') && r.files['site.kav'].includes('@auth(Lumen.Admin)') && r.files['site.kav'].includes('Lumen.Lamp()') && r.files['site.kav'].includes('Show {Lumen.bulbs} here.') && r.files[LIB].indexOf('library Lumen "Lamps."') === 0,
    'renaming the library itself reaches the role above a page and the name inside a text: ' + (r ? r.occ.length + ' places' + (r.bad.length ? ' -> ' + r.bad.join(' | ') : '') : 'no target'));
  const inside = K.renameOccurrences(FILES, {}, LIB, LIGHTS.indexOf('var lamp = Lamp()') + 12);
  ok(!!inside && FILES[LIB].slice(inside.at.s, inside.at.e) === 'Lamp' && inside.occ.length === 3 && !K.targetAt(A0, LIB, LIGHTS.indexOf('var lamp = Lamp()') + 12),
    'a rename can start from a use inside a webpart of the library that the project does not use, where the check of the project holds no reference: ' + (inside ? inside.occ.length + ' places' : 'no target'));
  r = rename(DES, 'webpart Badge', 9, 'Tag');
  ok(!!r && r.bad.length === 0 && r.files[LIB].includes('var tag = Design.Tag()'), 'renaming a thing of a library that another library imports reaches the use there, also in what the project does not use: ' + (r ? r.occ.length + ' places' + (r.bad.length ? ' -> ' + r.bad.join(' | ') : '') : 'no target'));

  const ex = K.explainAt(A0, LIB, LIGHTS.indexOf('webpart Spare') + 9);
  ok(!!ex && ex.address === null && ex.unused === true && /^The webpart Spare of the library Lights is declared here, and this project does not use it\./.test(ex.text), 'the explanation of a place inside a thing of a library that the project does not use says so: ' + (ex ? ex.text.slice(0, 90) : ''));
  const ex2 = K.explainAt(A0, 'site.kav', 0);
  ok(!!ex2 && ex2.address === null && !ex2.unused, 'and a place outside every declaration is still said to hold nothing');

  // ---- the map
  const notes = K.mapNotes(A0).map(n => n.at + ': ' + n.text);
  ok(notes.length === 0, 'the loose ends of the map say nothing about a table and a function of a library that the project does not use: ' + notes.join(' | '));
  const A1 = K.analyzeFolder({ 'lights.kav': LIGHTS.replace('import Design from "../Design"\n', '').replace('    var tag = Design.Badge()\n', '') });
  const own = K.mapNotes(A1).map(n => n.at);
  ok(own.indexOf('table:NotUsed') >= 0 && own.indexOf('function:unusedFn') >= 0, 'in the folder of the library itself they are its own loose ends, and the map says them: ' + own.join(', '));
}

console.log('\n=== 0.1: the entry points in the IDE, when the source has errors');
{
  // ט37: the list of entry points is right only for a source that passes stage 1
  const clean = K.analyze(STU);
  const req = K.securityRequest ? K.securityRequest(clean) : '';
  ok(/\nENTRY POINTS\n\[page\] \/ {2}\(page:Home\)/.test(req) && /\nSOURCE\n/.test(req) && !/THE SOURCE HAS/.test(req) && K.entryCaution(clean) === null, 'the request for a security review of a source that passes stage 1 carries the list and the source, and no caution');
  const broken = K.analyze(Object.assign({}, STU, { 'site.kav': swap(STU, 'site.kav', '@auth(Owner)', '@auth @auth(Owner)') }));
  const req2 = K.securityRequest ? K.securityRequest(broken) : '';
  ok(/\nTHE SOURCE HAS 1 ERROR\. The list of entry points is right only for a source that passes stage 1[^\n]*\n\nENTRY POINTS\n/.test(req2) && !/The list below is computed from the source and is complete/.test(req2),
    'with an error in the source, the request says before the list that the list may be wrong, and does not call it complete: ' + JSON.stringify(req2.slice(0, 200)));
  const lead = K.entryLead ? K.entryLead(broken) : null, lead0 = K.entryLead ? K.entryLead(clean) : null;
  ok(!!lead && lead.caution === K.entryCaution(broken) && /^THE SOURCE HAS 1 ERROR\./.test(lead.caution) && !/nothing is missing/.test(lead.text) && !!lead0 && lead0.caution === null && /nothing is missing/.test(lead0.text),
    'the map of the IDE says the same before its list, and says that nothing is missing only for a source that passes stage 1: ' + JSON.stringify(lead));
}

console.log('\n=== 0.1: the rules of a column in the editor, and in the lists that the build scripts write');
{
  const DECO = vm.runInThisContext('DECORATORS');
  const COLUMN = ['regex', 'min', 'max', 'secCol', 'scanForInjects'], SIX = COLUMN.concat(['sqlParamsOnly']);
  const itemsAt = (text) => {
    const off = text.indexOf('|'); const A = K.analyze({ 'a.kav': text.slice(0, off) + text.slice(off + 1) });
    try { return K.complete(A, 'a.kav', off, null); } catch (e) { return [{ label: 'CRASHED: ' + e.message }]; }
  };
  const names = (text) => itemsAt(text).map(x => x.label);
  const itemOf = (text, label) => itemsAt(text).find(x => x.label === label) || null;
  const TABLE = 'database D {\n    table T "x" {\n        @|\n        name: text "n"\n    }\n}';

  // after @, above a column of a table
  check('above a column of a table: the five rules of a column', names(TABLE), COLUMN.concat(['note']), ['sqlParamsOnly', 'sqlite', 'postgres', 'mongo', 'effort', 'vue', 'auth', 'hidden', 'title']);
  check('above a column, after a rule on the same line, that rule is not offered again', names(TABLE.replace('@|', '@min(2) @|')), ['max', 'regex', 'secCol', 'scanForInjects'], ['min']);
  check('above a column, after a rule on the line above', names(TABLE.replace('@|', '@secCol("a")\n        @|')), ['min', 'max', 'regex', 'scanForInjects'], ['secCol']);
  check('above a column, with a rule written below the cursor', names(TABLE.replace('@|', '@|\n        @max(60)')), ['min', 'regex', 'secCol', 'scanForInjects'], ['max']);
  check('above the second column of a table', names('database D {\n    table T "x" {\n        name: text "n"\n\n        @|\n        email: email "e"\n    }\n}'), COLUMN, ['sqlParamsOnly', 'sqlite']);
  // above a database: the engines and the two protections
  const DB = '@|\ndatabase D { table T "x" { name: text "n" } }';
  check('above a database: the engines and the two protections', names(DB), ['sqlite', 'postgres', 'mongo', 'sqlParamsOnly', 'scanForInjects', 'note'], ['regex', 'min', 'max', 'secCol', 'effort', 'vue']);
  check('above a database that has its engine: the protections', names('@sqlite @|\ndatabase D { table T "x" { name: text "n" } }'), ['sqlParamsOnly', 'scanForInjects'], ['sqlite', 'postgres', 'mongo', 'regex', 'min']);
  check('above a database that has one protection: the other one', names('@sqlParamsOnly\n@|\ndatabase D { table T "x" { name: text "n" } }'), ['scanForInjects', 'sqlite'], ['sqlParamsOnly']);
  check('above a database that has both protections: neither again', names('@sqlite\n@sqlParamsOnly\n@scanForInjects\n@|\ndatabase D { table T "x" { name: text "n" } }'), ['note'], ['sqlParamsOnly', 'scanForInjects', 'sqlite']);
  // nothing of a column, and no protection, anywhere else
  check('above a function: nothing of a column', names('@|\nfunction f() { "do a thing" }'), ['effort', 'note'], SIX);
  check('above a page: nothing of a column', names('website S { @| page H at "/" { } }'), ['auth', 'hidden', 'title', 'effort'], SIX);
  check('above a webpart: nothing of a column', names('@|\nwebpart P() { var x = new webpart("a b c d") return x }'), ['effort', 'note'], SIX);
  check('above a service: nothing of a column', names('@|\nservice E "x" { }'), ['provider', 'effort', 'note'], SIX);
  check('above the website: nothing of a column', names('@|\nwebsite S { page H at "/" { } }'), ['vue', 'python', 'note'], SIX);
  check('above a field of a data shape: nothing of a column', names('data Lead {\n    @|\n    name: text\n}'), ['note'], SIX);
  check('above a table, inside its database: nothing of a column', names('database D {\n    @|\n    table T "x" { name: text "n" }\n}'), ['note'], SIX);

  // what choosing one writes
  const mn = itemOf(TABLE, 'min'), mx = itemOf(TABLE, 'max'), rx = itemOf(TABLE, 'regex'), sw = itemOf(TABLE, 'secCol'), sf = itemOf(TABLE, 'scanForInjects');
  ok(!!mn && !!mx && /^min\(\$\{1:\d+\}\)$/.test(mn.insert) && /^max\(\$\{1:\d+\}\)$/.test(mx.insert) && mn.snippet === true && mx.snippet === true,
    '@min and @max are written with a plain number to type over, and not with a list from 1 to 5: ' + (mn && mn.insert) + ' · ' + (mx && mx.insert));
  ok(!!rx && !!sw && rx.insert === 'regex("${1}")' && sw.insert === 'secCol("${1}")' && rx.snippet === true && sw.snippet === true, '@regex and @secCol are written with a text to type: ' + (rx && rx.insert) + ' · ' + (sw && sw.insert));
  ok(!!sf && sf.insert === 'scanForInjects' && sf.snippet === false, '@scanForInjects is written bare: its sentence is built into the language, so there is no text of the user to type, and the review writes its block: ' + (sf && sf.insert));
  const sp = itemOf(DB, 'sqlParamsOnly'), sd = itemOf(DB, 'scanForInjects');
  ok(!!sp && sp.insert === 'sqlParamsOnly' && sp.snippet === false && !!sd && sd.insert === 'scanForInjects' && sd.snippet === false, 'above a database the two protections are written bare: ' + (sp && sp.insert) + ' · ' + (sd && sd.insert));
  ok(!!sp && sp.doc.includes(DECO.sqlParamsOnly.doc) && !!sd && sd.doc.includes(DECO.scanForInjects.doc) && !!mn && mn.doc.includes(DECO.min.doc), 'each item carries the sentence of its decorator');
  const ef = itemOf('@|\nfunction f() { "do a thing" }', 'effort');
  ok(!!ef && ef.insert === 'effort(${1|1,2,3,4,5|})', '@effort keeps its list from 1 to 5: ' + (ef && ef.insert));
  const inParens = (n) => itemOf('database D {\n    table T "x" {\n        @' + n + '(|)\n        name: text "n"\n    }\n}', 'value');
  ok(['min', 'max'].every(n => !!inParens(n) && /^value: \$\{1:-?\d+\}$/.test(inParens(n).insert)), 'inside the brackets of @min and @max the value is a plain number: ' + ['min', 'max'].map(n => inParens(n) && inParens(n).insert).join(' · '));

  // hover and the help of a value
  const SRC = ['@sqlite', '@sqlParamsOnly', '@scanForInjects', 'database D {', '    table T "x" {', '        @min(2) @max(60)', '        @regex("[a-z]+")', '        @secCol("really a normal name of a person")', '        @scanForInjects', '        name: text "n"', '    }', '}', ''].join('\n');
  const NEEDLE = { min: '@min(2)', max: '@max(60)', regex: '@regex("[a-z]+")', secCol: '@secCol("really', scanForInjects: '@scanForInjects\ndatabase', sqlParamsOnly: '@sqlParamsOnly' };
  SIX.forEach((n) => {
    const h = hov({ 'a.kav': SRC }, 'a.kav', NEEDLE[n], 3);
    ok(h.includes('**@' + n + '**') && h.includes(DECO[n].label) && h.includes(DECO[n].doc), 'hover on @' + n + ' says what it is and gives its sentence: ' + first(h));
  });
  ok(hov({ 'a.kav': SRC }, 'a.kav', '@scanForInjects\n        name', 3).includes(DECO.scanForInjects.doc), 'hover on @scanForInjects above a column gives the same sentence');
  const KIND = { min: 'number', max: 'number', regex: 'text', secCol: 'words' };
  Object.keys(KIND).forEach((n) => {
    const s2 = sig('database D { table T "x" { @' + n + '(|)\n name: text "n" } }');
    ok(!!s2 && s2.label === '@' + n + '(value: ' + KIND[n] + ')' && s2.doc === DECO[n].doc && s2.params.length === 1 && s2.params[0].doc.includes(DECO[n].doc), 'the help of the value of @' + n + ' says its type and gives its sentence: ' + (s2 && s2.label));
  });
  ok(['scanForInjects', 'sqlParamsOnly'].every(n => sig('database D { table T "x" { @' + n + '(|)\n name: text "n" } }') === null), 'the two protections take no value of the user, so the editor gives no help of a value inside their brackets (the lines of the block of a scan are offered by the completion: see the part decision 38)');

  // the catalog of the whole language
  const GA = K.catalogGroups(K.analyze(STU), 'backend.kav', '');
  const inGroup = (t) => (GA.find(g => g.title === t) || { items: [] }).items;
  const snipOf = (t, n) => (inGroup(t).find(x => x.name === n) || {}).snip;
  const where = (n) => GA.filter(g => g.items.some(x => x.name === n)).map(g => g.title).join(' | ');
  ok(inGroup('Rules of a column').map(x => x.name).join() === '@regex,@min,@max,@secCol,@scanForInjects', 'the catalog has a group of its own for the rules of a column: ' + inGroup('Rules of a column').map(x => x.name).join());
  ok(inGroup('Technology: the database').map(x => x.name).join() === '@sqlite,@postgres,@mongo,@scanForInjects,@sqlParamsOnly', 'the two protections stand with the decorators of a database: ' + inGroup('Technology: the database').map(x => x.name).join());
  ok(where('@min') === 'Rules of a column' && where('@secCol') === 'Rules of a column' && where('@sqlParamsOnly') === 'Technology: the database' && where('@scanForInjects') === 'Technology: the database | Rules of a column',
    'a rule stands in its group, and @scanForInjects in both: ' + where('@scanForInjects'));
  ok(snipOf('Rules of a column', '@min') === '@min(${1:1})' && snipOf('Rules of a column', '@max') === '@max(${1:1})' && snipOf('Rules of a column', '@regex') === '@regex("$1")' && snipOf('Rules of a column', '@secCol') === '@secCol("$1")' && snipOf('Rules of a column', '@scanForInjects') === '@scanForInjects' && snipOf('Technology: the database', '@sqlParamsOnly') === '@sqlParamsOnly',
    'the catalog writes each rule as the editor does: ' + ['@min', '@max', '@regex', '@secCol', '@scanForInjects'].map(n => snipOf('Rules of a column', n)).join(' · ') + ' · ' + snipOf('Technology: the database', '@sqlParamsOnly'));
  ok(snipOf('Decorators: who builds it', '@effort') === '@effort(${1|1,2,3,4,5|})', 'and @effort with its list from 1 to 5');
  const titles2 = GA.map(g => g.title);
  ok(titles2.indexOf('Rules of a column') > titles2.indexOf('Technology: the database') && titles2.indexOf('Rules of a column') < titles2.indexOf('Types'), 'the group of the rules stands after the technology of the database and before the types: ' + titles2.join(' | '));
  const plain = (s) => s.replace(/\$\{\d+\|([^,|}]*)[^}]*\}/g, '$1').replace(/\$\{\d+:([^}]*)\}/g, '$1').replace(/\$\{\d+\}/g, '').replace(/\$\d+/g, '');
  const unread = [];
  inGroup('Rules of a column').forEach((it) => {
    const A2 = K.analyze({ 'a.kav': '@sqlite\ndatabase D {\n    table T "x" {\n        ' + plain(it.snip) + '\n        name: text "n"\n    }\n}\n' });
    const bad = A2.files['a.kav'].diags.filter(d => ['K030', 'K032', 'K133'].includes(d.code));
    if (bad.length) unread.push(it.name + ' -> ' + bad[0].code + ' ' + bad[0].msg);
  });
  ok(unread.length === 0 && inGroup('Rules of a column').length === 5, 'each rule of the catalog, written above a column as the catalog writes it, is a decorator that stands where it may' + (unread.length ? ': ' + unread.join(' || ') : ''));

  // the lists that the build scripts write
  const { spawnSync } = await import('node:child_process');
  const os = await import('node:os');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kavana-lists-'));
  try {
    fs.writeFileSync(path.join(tmp, 'types.md'), '<!-- generated: decorators (by ide-src/build-docs.mjs, from the tool: do not edit by hand) -->\n<!-- end generated -->\n');
    const madeDocs = spawnSync(process.execPath, [path.join(dir, 'build-docs.mjs'), tmp], { encoding: 'utf8' });
    const madeStd = spawnSync(process.execPath, [path.join(dir, 'build-stdlib.mjs'), path.join(tmp, 'stdlib.md')], { encoding: 'utf8' });
    ok(madeDocs.status === 0 && madeStd.status === 0, 'build-docs.mjs and build-stdlib.mjs run: ' + String(madeDocs.stderr || madeStd.stderr).trim().split('\n')[0]);
    const docsText = fs.readFileSync(path.join(tmp, 'types.md'), 'utf8'), stdText = fs.existsSync(path.join(tmp, 'stdlib.md')) ? fs.readFileSync(path.join(tmp, 'stdlib.md'), 'utf8') : '';
    const rowOf = (text, n) => text.split('\n').find(l => l.startsWith('| `@' + n)) || '';
    const IN_DOCS = { regex: ['`@regex("...")`', 'a column'], min: ['`@min(n)`', 'a column'], max: ['`@max(n)`', 'a column'], secCol: ['`@secCol("...")`', 'a column'], scanForInjects: ['`@scanForInjects`', 'a database or a column'], sqlParamsOnly: ['`@sqlParamsOnly`', 'a database'],
      effort: ['`@effort(1..5)`', 'a page, a webpart, a function, a service'], lang: ['`@lang("...")`', 'a website'], note: ['`@note("...")`', 'anything'] };
    Object.keys(IN_DOCS).forEach((n) => { const r = rowOf(docsText, n); ok(r.startsWith('| ' + IN_DOCS[n][0] + ' | ' + IN_DOCS[n][1] + ' |'), 'the list of the docs prints @' + n + ' as ' + IN_DOCS[n][0] + ', above ' + IN_DOCS[n][1] + ': ' + r.slice(0, 80)); });
    const IN_STD = { regex: ['`@regex("...")`', 'column'], min: ['`@min(n)`', 'column'], max: ['`@max(n)`', 'column'], secCol: ['`@secCol("...")`', 'column'], scanForInjects: ['`@scanForInjects`', 'database or column'], sqlParamsOnly: ['`@sqlParamsOnly`', 'database'],
      effort: ['`@effort(1..5)`', 'page, webpart, function, service'], lang: ['`@lang("...")`', 'website'], note: ['`@note("...")`', 'anything'] };
    Object.keys(IN_STD).forEach((n) => { const r = rowOf(stdText, n); ok(r.startsWith('| ' + IN_STD[n][0] + ' | ' + IN_STD[n][1] + ' |'), 'the guide of what comes with the language prints @' + n + ' as ' + IN_STD[n][0] + ', above ' + IN_STD[n][1] + ': ' + r.slice(0, 80)); });
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }

  // the rename box of the built-in editor: Enter commits, and types nothing into the source
  const ui = fs.readFileSync(path.join(dir, 'ui1.js'), 'utf8');
  const rn = ui.slice(ui.indexOf('function startRename()'), ui.indexOf('// ---- input handling'));
  const en = rn.indexOf("e.key === 'Enter'"), pd = rn.indexOf('e.preventDefault()', en), ap = rn.indexOf('applyEdits(', en), tf = rn.indexOf('ta.focus(', en);
  ok(rn.length > 300 && en > 0 && pd > en && pd < ap && pd < tf, 'in the rename box of the built-in editor, Enter stops its own key before the focus goes back to the text (so no line break is typed into the source)');

  // the saved state of the IDE: its name carries the edition of the shipped samples, so that no browser keeps showing a saved copy of an older sample
  {
    const edition = (s) => typeof K.samplesEdition === 'function' ? K.samplesEdition(s) : 'samplesEdition is not defined in samples.js';
    const isEdition = (e) => /^[0-9a-f]{8}$/.test(e);
    const copy = () => JSON.parse(JSON.stringify(K.SAMPLES));
    const flip = (t, i) => t.slice(0, i) + (t[i] === 'x' ? 'y' : 'x') + t.slice(i + 1);
    const E = edition(K.SAMPLES);
    ok(isEdition(E) && edition(K.SAMPLES) === E && edition(copy()) === E, 'samplesEdition(SAMPLES) is 8 lowercase hex digits, and the same samples give the same digits every time: ' + E + ', ' + edition(K.SAMPLES) + ', ' + edition(copy()));
    const oneChar = copy(), oneMore = copy(), oneTitle = copy();
    const f0 = Object.keys(oneChar.banana.files)[0];
    oneChar.banana.files[f0] = flip(oneChar.banana.files[f0], Math.floor(oneChar.banana.files[f0].length / 2));
    oneMore.extra = { title: 'One more', blurb: 'One more sample.', active: 'a.kav', files: { 'a.kav': '' }, notes: {}, review: null };
    oneTitle.studio.title = flip(oneTitle.studio.title, 0);
    [['one character changed in one file of one sample', oneChar], ['one more sample', oneMore], ['one title changed', oneTitle]].forEach(([what, s]) => {
      const e = edition(s);
      ok(isEdition(e) && e !== E, 'a copy of SAMPLES with ' + what + ' gives other digits: ' + e + ' against ' + E);
    });
    // a plain, fixed hash: the 32-bit FNV-1a of the UTF-8 bytes of the JSON text, set against the textbook loop (BigInt, over the bytes that node makes)
    const fnv = (text) => { let h = 0x811c9dc5n; for (const b of Buffer.from(text, 'utf8')) h = ((h ^ BigInt(b)) * 0x01000193n) & 0xffffffffn; return h.toString(16).padStart(8, '0'); };
    const odd = { t: 'aé€\u{1f600}א' };
    ok(fnv('') === '811c9dc5' && fnv('a') === 'e40c292c' && fnv('foobar') === 'bf9cf968' && E === fnv(JSON.stringify(K.SAMPLES)) && edition(odd) === fnv(JSON.stringify(odd)),
      'the digits are the 32-bit FNV-1a hash of the UTF-8 bytes of JSON.stringify(samples), also with signs of two, three and four bytes (the loop of this check gives the published values for "", "a" and "foobar"): ' + edition(odd) + ' against ' + fnv(JSON.stringify(odd)));
    // the real lines of ui1.js, cut out as they stand (the line that defines LS_KEY, and the whole function loadSaved) and run in a small box
    // that has the samples, samplesEdition and a stand-in localStorage: a plain object with getItem and setItem
    const lsLine = ui.split('\n').find((l) => l.startsWith('const LS_KEY = '));
    const lsAt = ui.indexOf('function loadSaved() {'), lsEnd = lsAt < 0 ? -1 : ui.indexOf('\n}\n', lsAt);
    const lsFn = lsEnd < 0 ? '' : ui.slice(lsAt, lsEnd + 2);
    ok(!!lsLine && lsFn.startsWith('function loadSaved() {') && lsFn.endsWith('\n}') && !lsFn.includes('\nfunction ') && lsFn.includes('localStorage.getItem(LS_KEY)'), 'the line that defines LS_KEY and the whole function loadSaved can be cut out of ui1.js as they stand');
    const OLD = 'kavana-ide-0.1', state = JSON.stringify({ sample: 'banana', projects: {} });
    const inBox = (stored) => {
      const store = Object.assign({}, stored);
      const localStorage = { getItem: (k) => Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null, setItem: (k, v) => { store[k] = String(v); } };
      const box = { SAMPLES: K.SAMPLES, samplesEdition: K.samplesEdition, localStorage };
      vm.createContext(box);
      vm.runInContext(lsLine + '\n' + lsFn + '\n;globalThis.R = { key: LS_KEY, saved: loadSaved() };', box);
      return { key: box.R.key, saved: box.R.saved, store };
    };
    try {
      const oldOnly = inBox({ [OLD]: state });
      ok(oldOnly.saved === null, 'a valid saved state under the old name ' + OLD + ' alone is not read: loadSaved() gives null, and the page starts from the shipped samples' + (oldOnly.saved === null ? '' : ' (but it gave ' + JSON.stringify(oldOnly.saved) + ')'));
      const named = inBox({ [OLD + '-' + E]: state });
      ok(!!named.saved && JSON.stringify(named.saved) === state, 'the same state under the old name, a dash and the edition is read: loadSaved() gives it back' + (named.saved ? '' : ' (but it gave null)'));
      ok(named.key === OLD + '-' + E && isEdition(E), 'the name of the saved state is the old name, a dash and the edition of the samples, and nothing else: ' + named.key);
      ok(oldOnly.store[OLD] === state && !/localStorage\s*\.\s*(removeItem|clear)\b/.test(ui + fs.readFileSync(path.join(dir, 'ui2.js'), 'utf8')), 'the state under the old name is left where it is: nothing deletes it');
    } catch (e) { ok(false, 'the real lines of ui1.js run in the small box: ' + e.message); }
  }

  // the studio of the examples holds the rules of the design
  const SB = STU['backend.kav'], AS = K.analyze(STU);
  // decision 38: each of the three text columns has the block of its scan right above it, below its other rules, and the block has no human line
  const SCAN_NAME = '        @scanForInjects({\n            intent: "Only letters of any language with their combining marks, spaces, hyphens, apostrophes and dots are allowed, so no tag, no line break and no other sign can reach the page or the e-mail."\n        })\n';
  const SCAN_EMAIL = '        @scanForInjects({\n            intent: "Only letters and digits of any language and the signs @ . _ % + - are allowed, so no space, quote, angle bracket or line break can reach the page or the e-mail."\n        })\n';
  const SCAN_MESSAGE = '        @scanForInjects({\n            intent: "Refuse a message that holds an HTML tag or a javascript: address, because it is shown on the Admin page and sent in an e-mail; everything else passes, also quotes, dashes and words of SQL.",\n            agent:  "A tag is a < followed by a letter, a slash or an exclamation mark."\n        })\n';
  ok(SB.includes('@sqlite\n@sqlParamsOnly\n@scanForInjects\ndatabase StudioData {\n') && SB.includes('        @min(2) @max(60)\n        @secCol({\n            human:  "really a normal name of a person",\n            intent: "Only letters of any language, spaces, hyphens, apostrophes and dots, with at least two letters. No digits and no other signs.",\n            agent:  "A letter is whatever Unicode calls a letter. A combining mark counts with its letter."\n        })\n' + SCAN_NAME + '        name:     text   "The visitor\'s full name."\n')
    && SB.includes('        @max(2000)\n' + SCAN_MESSAGE + '        message:  text?  "What they asked for."\n') && SB.includes('\n' + SCAN_EMAIL + '        email:    email  "Where to write back."\n')
    && (SB.match(/@scanForInjects/g) || []).length === 4 && (SB.match(/@scanForInjects\(\{/g) || []).length === 3,
  'the sample of the studio holds the example of the rules: two protections, a minimum and a maximum, a rule in words that is reviewed, a maximum on the message, and a scan with its own block above each of its three text columns');
  ok(AS.files['backend.kav'].diags.filter(d => d.sev === 'error').length === 0 && !AS.files['backend.kav'].diags.some(d => d.code === 'K311' || d.code === 'K310'), 'the studio with its rules has no error, and no description of it waits for a review');
}

console.log('\n=== decision 38: @scanForInjects is a rule in words: what the editor offers inside its block, what it says while the scan waits, and what the answer of the review writes');
{
  // The scan has the human line of the language (the sentence below). Above a column it stands bare or with a block that holds the lines
  // intent, agent and unclear, and never human; above a database it stands bare, and every text column of its tables has a scan that waits
  // for the review. The tool gives no quick fix for a scan that waits (there is no human line that the user could write): the editor says
  // what the tool says, and offers no button that would do nothing.
  const DECO = vm.runInThisContext('DECORATORS'), WK = vm.runInThisContext('WORD_KEYS');
  const SENTENCE = 'Refuse a value that could attack what this column feeds: a query, a page, an e-mail, a model. For example SQL injection and prompt injection.';
  ok(vm.runInThisContext('SCAN_SENTENCE') === SENTENCE, 'the sentence that the editor shows as the human line of a scan is the sentence of the design');
  const need = ['pendingDescriptions', 'descriptionCardsHtml'].filter((n) => typeof K[n] !== 'function');
  ok(!need.length, 'the functions that the Review tab needs to draw the cards of its descriptions are there' + (need.length ? '   (missing: ' + need.join(', ') + ')' : ''));
  const cards = (A) => { try { return K.descriptionCardsHtml(A); } catch (e) { return 'THREW ' + e.message; } };
  const cardsOf = (html) => String(html).split('<div class="rv-card').slice(1);
  const itemsIn = (text) => { const off = text.indexOf('|'); const A = K.analyze({ 'a.kav': text.slice(0, off) + text.slice(off + 1) }); try { return K.complete(A, 'a.kav', off, null); } catch (e) { return [{ label: 'CRASHED: ' + e.message }]; } };
  const TBL = (a, b) => 'database D {\n    table T "x" {\n' + a + '|' + b + '        name: text "n"\n    }\n}\n';

  // ---- 1. inside the block of a scan: the lines that the source holds, and never a human line
  const BLOCK = ['intent', 'agent', 'unclear'];
  check('inside the block of a scan, on one line: intent, agent and unclear, and no human', comp({}, 'a.kav', TBL('        @scanForInjects({ ', ' })\n')), BLOCK, ['human']);
  check('inside the block of a scan, on a line of its own', comp({}, 'a.kav', TBL('        @scanForInjects({\n            ', '\n        })\n')), BLOCK, ['human']);
  check('inside a block of a scan that is not closed yet', comp({}, 'a.kav', 'database D {\n    table T "x" {\n        @scanForInjects({\n            |'), BLOCK, ['human']);
  check('after the intent line of a scan: the agent line, and no human line, no second intent, no unclear line next to an intent', comp({}, 'a.kav', TBL('        @scanForInjects({\n            intent: "x",\n            ', '\n        })\n')), ['agent'], ['human', 'intent', 'unclear']);
  check('after the agent line of a scan: the intent line or the unclear line, and no human line', comp({}, 'a.kav', TBL('        @scanForInjects({\n            agent: "x",\n            ', '\n        })\n')), ['intent', 'unclear'], ['human', 'agent']);
  check('after the unclear line of a scan: the agent line only', comp({}, 'a.kav', TBL('        @scanForInjects({\n            unclear: "x",\n            ', '\n        })\n')), ['agent'], ['human', 'intent', 'unclear']);
  check('inside the brackets of a scan, before a block, nothing is offered', comp({}, 'a.kav', TBL('        @scanForInjects(', ')\n')), [], ['human', 'intent', 'agent', 'unclear']);
  check('the block of the other rule in words, @secCol, is as it was: human, intent and agent', comp({}, 'a.kav', TBL('        @secCol({ ', ' })\n')), ['human', 'intent', 'agent'], ['unclear']);
  check('and after the human line of @secCol: intent and agent', comp({}, 'a.kav', TBL('        @secCol({\n            human: "x",\n            ', '\n        })\n')), ['intent', 'agent'], ['human', 'unclear']);
  {
    const sk = itemsIn(TBL('        @scanForInjects({ ', ' })\n'));
    const it = (n) => sk.find((x) => x.label === n) || {};
    ok(sk.length === 3 && BLOCK.every((n) => it(n).insert === n + ': "${1}"' && it(n).snippet === true && it(n).kind === 'themeKey' && typeof it(n).doc === 'string' && it(n).doc.length > 40),
      'each line of the block of a scan is written with a text to type over, and carries its explanation: ' + sk.map((x) => x.insert).join(' · '));
    ok(it('agent').doc === WK.agent && /can say whether it passes/.test(it('intent').doc || '') && /delete the block/.test(it('unclear').doc || '') && !/human line is not something that can be built/.test(it('unclear').doc || ''),
      'the explanations speak of a scan: what it allows or refuses in one sentence that can be checked, and a block that is deleted so that the review writes it anew');
  }

  // ---- 2. the hover of @scanForInjects, and its line in the list of the completion, come from the table of decorators
  const DOC = DECO.scanForInjects.doc;
  ok(/rule in words/.test(DOC) && /built into the language/.test(DOC) && /every text column/.test(DOC) && !/looks like|attempt|fixed list/i.test(DOC), 'the table of decorators says what @scanForInjects is now: ' + DOC);
  const SRC2 = '@sqlite\n@scanForInjects\ndatabase D {\n    table T "x" {\n        @scanForInjects\n        name: text "n"\n    }\n}\n';
  ok(hov({ 'a.kav': SRC2 }, 'a.kav', '@scanForInjects\ndatabase', 3).includes(DOC) && hov({ 'a.kav': SRC2 }, 'a.kav', '@scanForInjects\n        name', 3).includes(DOC), 'the hover of @scanForInjects above a database and above a column shows that sentence');
  const docOf = (text, label) => (itemsIn(text).find((x) => x.label === label) || {}).doc || '';
  ok(docOf('database D {\n    table T "x" {\n        @|\n        name: text "n"\n    }\n}', 'scanForInjects').includes(DOC) && docOf('@|\ndatabase D { table T "x" { name: text "n" } }', 'scanForInjects').includes(DOC), 'and so does its line in the list of the completion, above a column and above a database');
  {
    // the lines inside the block of a scan are explained as the lines of a scan, in the hover as in the completion: its human line is the
    // sentence of the language, so its intent line is not "understood from the human line", and nobody writes the human line
    const SK = vm.runInThisContext('SCAN_KEYS');
    const SH = 'database D {\n    table T "x" {\n        @scanForInjects({\n            intent: "Only letters are allowed.",\n            agent:  "A letter is whatever Unicode calls a letter."\n        })\n        name: text "n"\n    }\n}\n';
    const SU = 'database D {\n    table T "x" {\n        @scanForInjects({\n            unclear: "I cannot tell which places show it."\n        })\n        name: text "n"\n    }\n}\n';
    const hI = hov({ 'a.kav': SH }, 'a.kav', 'intent:', 2), hA = hov({ 'a.kav': SH }, 'a.kav', 'agent:', 2), hU = hov({ 'a.kav': SU }, 'a.kav', 'unclear:', 2);
    ok(hI.startsWith('**intent**, a line of the block of a scan') && hI.includes(SK.intent) && !/human line/.test(hI) && hA.includes(SK.agent) && hU.startsWith('**unclear**, a line of the block of a scan') && hU.includes(SK.unclear),
      'the hover of a line key inside the block of a scan explains it as a line of a scan: ' + first(hI) + ' | ' + first(hU));
    const vI = hov({ 'a.kav': SH }, 'a.kav', 'Only letters', 2), vA = hov({ 'a.kav': SH }, 'a.kav', 'A letter is', 2);
    ok(vI.startsWith('**intent**: ' + SK.intent) && vI.includes('Part of `table:T/scan:name`.') && !/human line/.test(vI) && vA.startsWith('**agent**: ' + SK.agent), 'and so is the hover of the text of a line: ' + vI.slice(0, 60));
    const SB2 = 'database D {\n    table T "x" {\n        @secCol({\n            human: "only letters",\n            intent: "Only letters are allowed."\n        })\n        name: text "n"\n    }\n}\n';
    const hS = hov({ 'a.kav': SB2 }, 'a.kav', 'intent:', 2), vS = hov({ 'a.kav': SB2 }, 'a.kav', 'Only letters', 2);
    ok(hS.startsWith('**intent**, one of the three lines of a description') && hS.includes(WK.intent) && vS.startsWith('**intent**: ' + WK.intent), 'inside the block of @secCol the hover of the lines is as it was: ' + first(hS));
  }

  // ---- 3. a scan that waits: the message of the tool, and no quick fix
  const OLD_SB = STU['backend.kav'].replace(/        @scanForInjects\(\{[\s\S]*?\n        \}\)\n/g, '');
  const OLD = Object.assign({}, STU, { 'backend.kav': OLD_SB });
  ok(OLD_SB !== STU['backend.kav'] && !/@scanForInjects\(/.test(OLD_SB) && (OLD_SB.match(/@scanForInjects/g) || []).length === 1, 'for the checks below: the studio without the three blocks of its scans, with the decorator of its database alone');
  const A0 = K.analyze(OLD);
  const waits = A0.files['backend.kav'].diags.filter((d) => d.code === 'K311');
  const MSG = (c) => 'Waiting for review: the scan of the column Leads.' + c + ' has no intent yet. The agent writes it in stage 2. You can also write it yourself.';
  ok(waits.length === 3 && A0.files['backend.kav'].diags.length === 3 && waits.every((d) => d.sev === 'info') && waits.map((d) => d.msg).join('\n') === ['name', 'email', 'message'].map(MSG).join('\n'),
    'a scan that only its database gives waits for the review, with the message of the tool and no error: ' + waits.map((d) => d.msg.slice(0, 70)).join(' | '));
  const actsAt = (A, file, d) => K.actionsFor(A, file, d.s, d.e);
  ok(waits.length === 3 && waits.every((d) => !d.fix && actsAt(A0, 'backend.kav', d).length === 0), 'the message has no quick fix, and the editor offers no action at its place: the tool gives none for a scan, so none is invented here');
  const BARE = 'database D {\n    table T "x" {\n        @scanForInjects\n        name: text "n"\n    }\n}\n';
  {
    const AB = K.analyze({ 'a.kav': BARE }); const dB = AB.files['a.kav'].diags.filter((d) => d.code === 'K311');
    ok(dB.length === 1 && dB[0].msg === 'Waiting for review: the scan of the column T.name has no intent yet. The agent writes it in stage 2. You can also write it yourself.' && !dB[0].fix && actsAt(AB, 'a.kav', dB[0]).length === 0,
      'a bare @scanForInjects above a column waits in the same way, with no quick fix: ' + (dB[0] ? dB[0].msg.slice(0, 60) : 'no K311'));
    const SEC = 'database D {\n    table T "x" {\n        @secCol("only letters")\n        name: text "n"\n    }\n}\n';
    const AS = K.analyze({ 'a.kav': SEC }); const dS = AS.files['a.kav'].diags.find((d) => d.code === 'K311');
    const aS = dS ? actsAt(AS, 'a.kav', dS).filter((x) => x.kind === 'quickfix') : [];
    ok(!!dS && !!dS.fix && aS.length === 2 && /three lines/.test(aS[0].title), 'a rule in words of the user that waits keeps its two quick fixes: ' + aS.map((x) => x.title).join(' | '));
  }

  // ---- 3b. the Descriptions part of the Review tab: a card for a scan has no button that would write a human line
  const html0 = cards(A0), c0 = cardsOf(html0);
  ok(html0.startsWith('<div class="rv-sec"><h3>Descriptions</h3>') && c0.length === 3 && c0.every((c) => c.includes('<span class="tag tag-wait">waits for review</span>') && c.includes('<p class="rv-human" dir="auto">' + SENTENCE + '</p>')),
    'the Review tab has a card for each scan that waits, with the sentence of the language as its human line: ' + c0.length + ' cards' + (c0.length ? '' : ' (' + html0.slice(0, 60) + ')'));
  ok(c0.length === 3 && c0.every((c) => !c.includes('data-words') && !c.includes('<button class="aux-btn"')), 'the card of a scan has no button: not "My words are exactly what I mean" and not "Write the three lines myself", which would have nothing to write');
  ok(c0.length === 3 && ['name', 'email', 'message'].every((n, i) => c0[i].includes('<p class="rv-do">This is the scan of the column Leads.' + n + '. Its sentence is built into the language, so only its intent line is missing. The agent writes it in stage 2, as a block above the column. You can also write it yourself.</p>') && c0[i].includes('<span class="rv-id">d' + (i + 1) + '</span>') && /<button class="rv-at" data-file="backend.kav" data-s="\d+">backend.kav, line \d+<\/button>/.test(c0[i])),
    'it says what is missing and who writes it, names the column and its id, and its place in the source can be opened');
  {
    const MIX = 'database D {\n    table T "x" {\n        @secCol("only letters")\n        @scanForInjects\n        name: text "n"\n    }\n}\n';
    const cm = cardsOf(cards(K.analyze({ 'a.kav': MIX })));
    ok(cm.length === 2 && /<button class="aux-btn" data-words="as-is" data-file="a.kav" data-s="\d+" title="Your words become the intent line, unchanged">My words are exactly what I mean<\/button><button class="aux-btn" data-words="write" data-file="a.kav" data-s="\d+">Write the three lines myself<\/button>/.test(cm[0]) && cm[0].includes('<p class="rv-human" dir="auto">only letters</p>') && !cm[0].includes(SENTENCE)
      && !cm[1].includes('data-words') && cm[1].includes(SENTENCE), 'next to a scan, a rule in words of the user keeps its card and its two buttons');
    const UNC = (inner) => 'database D {\n    table T "x" {\n' + inner + '        name: text "n"\n    }\n}\n';
    const cu = cardsOf(cards(K.analyze({ 'a.kav': UNC('        @scanForInjects({\n            unclear: "I cannot tell which places show it."\n        })\n') })));
    ok(cu.length === 1 && cu[0].includes('<span class="tag tag-blocker">not clear</span>') && cu[0].includes('<p class="rv-human" dir="auto">' + SENTENCE + '</p>') && cu[0].includes('<p dir="auto"><b>Agent:</b> I cannot tell which places show it.</p>')
      && cu[0].includes('<p class="rv-do">Write the intent line yourself, or delete this block so that the review writes it anew.</p>') && !/Rewrite the human line/.test(cu[0]), 'a scan that is not clear says why, and does not tell the user to rewrite a human line that is built into the language');
    const co = cardsOf(cards(K.analyze({ 'a.kav': UNC('        @secCol({\n            human: "only letters",\n            unclear: "Which letters?"\n        })\n') })));
    ok(co.length === 1 && co[0].includes('<span class="tag tag-blocker">not clear</span>') && co[0].includes('<p class="rv-human" dir="auto">only letters</p>') && co[0].includes('<p class="rv-do">Rewrite the human line so that it says what should appear and what it should do, then delete the unclear line.</p>'), 'a rule in words of the user that is not clear keeps its card');
    const ce = cardsOf(cards(K.analyze({ 'a.kav': UNC('        @secCol("")\n') })));
    ok(ce.length === 1 && ce[0].includes('<span class="tag tag-wait">empty</span>') && /has no words yet\. Say what you want, in your own words\.<\/p>/.test(ce[0]), 'a rule in words with no words keeps its card');
    ok(cards(K.analyze(STU)) === '', 'where nothing waits, nothing is not clear and nothing is empty, the Review tab has no Descriptions part');
  }

  // ---- 4. the answer of the reviewer for a scan is written above its column, and the Changes panel shows what was written
  const N1 = 'Only letters of any language, spaces, hyphens, apostrophes and dots are allowed, so no tag can reach the page.', G1 = 'A letter is whatever Unicode calls a letter.';
  const N2 = 'Only letters and digits and the signs @ . _ % + - are allowed.', U3 = 'I cannot tell which places show the message.';
  const pend = K.pendingDescriptions(A0);
  ok(pend.length === 3 && pend.map((d) => d.id + ' ' + d.address).join() === 'd1 table:Leads/scan:name,d2 table:Leads/scan:email,d3 table:Leads/scan:message' && pend.every((d) => d.scan && d.human === SENTENCE), 'the request of the review lists the three scans, each at the clause scan:<column> of its table and with the sentence as its human line');
  const ans = { source: K.projectFingerprint(A0), about: 'project', verdict: 'ready', summary: 'Three scans.', descriptions: [{ id: 'd1', intent: N1, agent: [G1] }, { id: 'd2', intent: N2 }, { id: 'd3', unclear: U3 }], findings: [], units: {} };
  const parsed = K.parseReviewAnswer(JSON.stringify(ans));       // what the Paste button does with the text of the box
  const res = parsed.error ? { error: parsed.error, edits: [] } : K.applyReviewAnswer(A0, parsed.value, '2026-12-15', null, {});
  ok(!parsed.error && !res.error && res.edits.length === 3 && res.edits.every((e) => e.file === 'backend.kav' && !e.side), 'a pasted answer with an intent line for two scans and an unclear line for the third gives one edit for each: ' + (parsed.error || res.error || res.edits.length + ' edits'));
  const F1 = K.applyEditsTo(OLD, res.edits), T1 = F1['backend.kav'];
  const B1 = '        @scanForInjects({\n            intent: "' + N1 + '",\n            agent:  "' + G1 + '"\n        })\n', B2 = '        @scanForInjects({\n            intent: "' + N2 + '"\n        })\n', B3 = '        @scanForInjects({\n            unclear: "' + U3 + '"\n        })\n';
  ok(T1.includes('        })\n' + B1 + '        name:     text') && T1.includes(B2 + '        email:    email') && T1.includes('        @max(2000)\n' + B3 + '        message:  text?'), 'each block stands right above its column, below the other rules of the column, with the indent of the column');
  ok((T1.match(/@scanForInjects\(\{[\s\S]*?\}\)/g) || []).length === 3 && !(T1.match(/@scanForInjects\(\{[\s\S]*?\}\)/g) || []).some((b) => /human/.test(b)) && (T1.match(/^@scanForInjects\n/gm) || []).length === 1, 'no block has a human line, and the decorator above the database is still there once');
  const A1 = K.analyze(F1), diags1 = A1.files['backend.kav'].diags;
  ok(!diags1.some((d) => d.code === 'K311') && diags1.filter((d) => d.code === 'K310').length === 1 && /^The agent could not find an intent here: I cannot tell which places show the message\. Write the intent line yourself, or delete this block so that the review writes it anew\.$/.test((diags1.find((d) => d.code === 'K310') || {}).msg || '') && diags1.length === 1,
    'after the answer no scan waits, and the one that is not clear stops with the message of the tool: ' + diags1.map((d) => d.code).join(' '));
  const ch = K.changesBetween({ files: OLD, side: {} }, { files: F1, side: {} }, A1);
  ok(ch.length === 1 && ch[0].file === 'backend.kav' && ch[0].kind === 'kavana' && ch[0].added === 10 && ch[0].removed === 0, 'the Changes panel records what the answer wrote: one file, ten lines added, none taken out: ' + ch.map((c) => c.file + ' +' + c.added + ' -' + c.removed).join(', '));
  const chHtml = K.changesHtml({ label: 'The answer of the reviewer', when: '2026-12-15 12:00', list: ch }, '<i>F</i>');
  ok((chHtml.match(/class="crow c-add"/g) || []).length === 10 && (chHtml.match(/<span class="ct">        @scanForInjects\(\{<\/span>/g) || []).length === 3 && chHtml.includes('<span class="ct">            intent: &quot;' + N2 + '&quot;</span>') && !/class="crow c-del"/.test(chHtml), 'and it shows the new lines in green, the three blocks with their lines, and nothing in red');
  {
    const rv = K.stampReview(A1, res.review);
    const sc = K.reviewedDescriptions(A1, rv, true).filter((d) => d.scan);
    ok(sc.length === 2 && sc.map((d) => d.address).join() === 'table:Leads/scan:name,table:Leads/scan:email' && sc[0].intent === N1 && sc[1].intent === N2 && sc.every((d) => d.human === SENTENCE), 'the review remembers the two scans that were answered, by the clause scan:<column>, with the sentence as their human line');
  }
  {
    // a column that has its own bare decorator: the decorator is replaced by the one with its block, and no second one is written
    const own = 'database D {\n    table T "x" {\n        @max(60)\n        @scanForInjects\n        name: text "n"\n    }\n}\n';
    const Ao = K.analyze({ 'a.kav': own }); const po = K.pendingDescriptions(Ao);
    const ro = po.length === 1 ? K.applyReviewAnswer(Ao, { source: K.projectFingerprint(Ao), about: 'project', verdict: 'ready', summary: 's', descriptions: [{ id: 'd1', intent: N2 }], findings: [], units: {} }, '2026-12-15', null, {}) : { error: 'no scan waits', edits: [] };
    const fo = K.applyEditsTo({ 'a.kav': own }, ro.edits);
    ok(!ro.error && fo['a.kav'] === 'database D {\n    table T "x" {\n        @max(60)\n' + B2 + '        name: text "n"\n    }\n}\n' && !K.analyze(fo).files['a.kav'].diags.some((d) => d.code === 'K311' || d.code === 'K310'), 'above a column that has its own bare decorator the answer replaces the decorator with its block: ' + (ro.error || fo['a.kav'].split('\n').slice(2, 7).join(' / ')));
  }

  // ---- 5. the studio opens with no error and with no scan that waits
  {
    const AS2 = K.analyze(STU), fb = AS2.files['backend.kav'];
    ok(fb.diags.length === 0 && K.pendingDescriptions(AS2).length === 0, 'the sample of the studio opens with no diagnostic at all, and no scan waits: ' + fb.diags.map((d) => d.code).join(' '));
    const rv = K.stampReview(AS2, K.SAMPLES.studio.review), g = K.reviewGate(AS2, rv);
    const sc = K.reviewedDescriptions(AS2, rv, true).filter((d) => d.scan);
    ok(sc.length === 3 && sc.map((d) => d.address).join() === 'table:Leads/scan:name,table:Leads/scan:email,table:Leads/scan:message' && g.errors === 0 && g.pending === 0 && g.unclear === 0 && g.ok, 'its three scans are descriptions with an intent line, and its review passes: ' + g.text);
  }

  // ---- 6. what the Explain panel says at a scan: not the text of a table, and not the three lines of a description of the user
  {
    const SBF = STU['backend.kav'], AF = K.analyze(STU);
    const at = (A, file, off) => { try { return K.explainAt(A, file, off); } catch (e) { return { address: null, title: 'THREW', text: e.message }; } };
    const exF = at(AF, 'backend.kav', SBF.indexOf('intent:', SBF.indexOf('@scanForInjects({')) + 2);
    ok(exF.address === 'table:Leads/scan:name' && exF.title === 'table Leads, scan' && exF.text.startsWith('The scan of the column Leads.name, a rule in words. Its human line is built into the language: "' + SENTENCE + '"')
      && exF.text.includes('Its intent line says: Only letters of any language with their combining marks') && !/A table named|human is what was said/.test(exF.text) && /Only its intent and agent lines stand in the source/.test(exF.text), 'at the block of a scan the panel speaks of the scan, with its intent line: ' + exF.text.slice(0, 100));
    const exW = at(A0, 'backend.kav', OLD_SB.indexOf('        name:     text') + 9);
    ok(exW.address === 'table:Leads/scan:name' && exW.text.startsWith('The scan of the column Leads.name, a rule in words.') && exW.text.includes('The review writes its intent line in stage 2, as a block above the column. You can also write it yourself.') && !/A table named/.test(exW.text), 'at a scan that waits it says who writes the intent line: ' + exW.text.slice(0, 100));
    const UN = 'database D {\n    table T "x" {\n        @scanForInjects({\n            unclear: "I cannot tell which places show it."\n        })\n        name: text "n"\n    }\n}\n';
    const exU = at(K.analyze({ 'a.kav': UN }), 'a.kav', UN.indexOf('unclear:') + 2);
    ok(exU.address === 'table:T/scan:name' && exU.text.includes('The agent could not find an intent: I cannot tell which places show it.') && exU.text.includes('delete the block so that the review writes it anew') && !/A table named/.test(exU.text), 'at a scan that is not clear it says why, and what to do: ' + exU.text.slice(0, 100));
    const exS = at(AF, 'backend.kav', SBF.indexOf('intent:', SBF.indexOf('@secCol({')) + 2);
    ok(exS.address === 'table:Leads/column:name' && /A description is three lines: human is what was said/.test(exS.text) && !/built into the language/.test(exS.text), 'at the rule in words of the user the panel still speaks of the three lines of a description: ' + exS.text.slice(0, 60));
    // a scan that is written in a way that K131 refuses (a text of the user) is no description: the panel does not promise that the review writes its intent line
    const BADSRC = 'database D {\n    table T "x" {\n        @scanForInjects("my own words")\n        name: text "n"\n    }\n}\n';
    const AB = K.analyze({ 'a.kav': BADSRC }), exB = at(AB, 'a.kav', BADSRC.indexOf('my own') + 2);
    ok(AB.files['a.kav'].diags.some((d) => d.code === 'K131') && exB.address === 'table:T/scan:name' && !/rule in words|The review writes its intent line|built into the language/.test(exB.text), 'a scan with a text of the user stops with K131, and the panel does not say that the review will write its intent line: ' + exB.text.slice(0, 60));
  }
}

console.log('\n=== robustness: every editor service at every offset of every sample');
{
  let n = 0;
  for (const id of Object.keys(K.SAMPLES)) {
    const files = K.SAMPLES[id].files; const A = K.analyzeFolder(files);
    for (const f of Object.keys(files)) for (let i = 0; i <= files[f].length; i++) {
      try { K.complete(A, f, i, null); K.hoverAt(A, f, i); K.signatureAt(A, f, i); K.actionsFor(A, f, i, i); K.breadcrumbAt(A, f, i); K.explainAt(A, f, i); n++; }
      catch (e) { failures++; console.log('  FAIL at ' + id + '/' + f + ':' + i + ' ' + e.stack.split('\n').slice(0, 3).join(' | ')); i = 1e9; }
    }
    for (const pg of A.pages.keys()) K.renderPreview(A, pg);
  }
  console.log('  ' + n + ' positions');
  // and with names that every object of the tool already has
  const ODD_NAMES = ['constructor', 'toString', 'valueOf', 'hasOwnProperty', '__proto__'];
  const oddOwn = (name) => ({ 'site.kav': '@vue\nwebsite S {\n    page Home at "/" {\n        ' + name + '()\n        var x = ' + name + '()\n    }\n}\nwebpart ' + name + '() {\n    webpart("a red box")\n}\n' });
  const oddLib = (name) => ({ 'site.kav': 'import ' + name + ' from "lib"\n@vue\nwebsite S {\n    page Home at "/" {\n        ' + name + '.Lamp()\n    }\n}\nwebpart R(c: ' + name + '.I_Switch) {\n    webpart("a remote")\n}\n',
    'lib/l.kav': 'library ' + name + ' "An odd name."\ninterface I_Switch {\n    go()\n}\nwebpart Lamp() implements I_Switch {\n    var lamp = new webpart("a lamp")\n    on go() => "the lamp lights up"\n    return lamp\n}\n' });
  let odd = 0;
  for (const name of ODD_NAMES.concat(['prototype'])) for (const files of [oddOwn(name), oddLib(name), { 'site.kav': '@vue\nwebsite S {\n    theme {\n        ' + name + ': 1\n    }\n    page Home at "/" {\n        ' + name + '.Lamp(' + name + ': ' + name + ')\n        WebpartsCommon.' + name + '()\n    }\n}\nwebpart R(c: ' + name + ') implements ' + name + ' {\n    webpart({ ' + name + ': "x" })\n    on ' + name + '() => "x"\n    when "x" => ' + name + '.' + name + '(' + name + ')\n}\n@' + name + '\nfunction f(a: ' + name + '[]) {\n    ' + name + '.' + name + '.' + name + '(' + name + ': 1)\n    ' + name + '(' + name + ')\n}\nvar v: ' + name + '.' + name + ' = { ' + name + ': 1 }\n' }]) {
    const A = K.analyzeFolder(files);
    for (const f of Object.keys(files)) for (let i = 0; i <= files[f].length; i++) {
      try { K.complete(A, f, i, null); K.complete(A, f, i, '.'); K.hoverAt(A, f, i); K.signatureAt(A, f, i); K.actionsFor(A, f, i, i); K.breadcrumbAt(A, f, i); K.explainAt(A, f, i); const t = K.targetAt(A, f, i); if (t) K.occurrencesOf(A, t); odd++; }
      catch (e) { failures++; console.log('  FAIL with the name ' + name + ' at ' + f + ':' + i + ' after ' + JSON.stringify(files[f].slice(Math.max(0, i - 24), i)) + ' ' + e.stack.split('\n').slice(0, 3).join(' | ')); i = 1e9; }
    }
    try { for (const pg of A.pages.keys()) K.renderPreview(A, pg); K.layoutMap(K.buildMap(A)); K.entryPoints(A); K.computePlan(A, null); A.units.forEach(u => K.briefFor(u, A)); K.symbolsOf(A, 'site.kav'); }
    catch (e) { failures++; console.log('  FAIL with the name ' + name + ' in the panels ' + e.stack.split('\n').slice(0, 3).join(' | ')); }
  }
  console.log('  ' + odd + ' positions with names such as constructor and toString');
  ok(ODD_NAMES.every(n => K.VUE_TYPES[n] === undefined && K.VUE_THEME[n] === undefined) && K.VUE_TYPES.text === 'string', 'the tables of the Vue guide hold only their own names, so a data shape named constructor is not taken for a type of the code');
  // and on truncated sources
  let m = 0;
  for (const id of Object.keys(K.SAMPLES)) for (const f of Object.keys(K.SAMPLES[id].files)) {
    const text = K.SAMPLES[id].files[f];
    for (let i = 0; i <= text.length; i += 3) {
      const files = Object.assign({}, K.SAMPLES[id].files); files[f] = text.slice(0, i);
      try {
        const A = K.analyzeFolder(files); K.complete(A, f, i, null); K.complete(A, f, i, ' '); K.signatureAt(A, f, i); K.hoverAt(A, f, Math.max(0, i - 1)); K.explainAt(A, f, Math.max(0, i - 1)); K.symbolsOf(A, f); K.renderPreview(A, null);
        K.computePlan(A, null); A.units.forEach(u => K.briefFor(u, A)); K.formatText(files[f]); K.layoutMap(K.buildMap(A)); K.actionsFor(A, f, 0, i); m++;
      } catch (e) { failures++; console.log('  FAIL on prefix ' + id + '/' + f + ':' + i + ' ' + e.stack.split('\n').slice(0, 3).join(' | ')); break; }
    }
  }
  console.log('  ' + m + ' truncated sources');
}

console.log('\n' + (failures ? failures + ' FAILURE(S)' : 'ALL PASSED'));
process.exit(failures ? 1 : 0);
