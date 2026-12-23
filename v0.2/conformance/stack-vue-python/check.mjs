// Proves that the Vue template and the technology guide of the plugin work with the tool of version 0.2,
// and that the commands `kavana next` prints for the build of the technology really run.
//
//   node v0.2/conformance/stack-vue-python/check.mjs
//
// The small project and its hand-written units are the ones of the first check: conformance/stack-vue-python/lamp.
// Part one is the first check, with `kavana verify` in place of the tag reader.
// Part two builds the same project the way a real build goes, one `kavana next` at a time. No model takes part:
// the units written by hand stand in for the builders, and a made-up answer stands in for the reviewer.
// Parts three and four do the same for a project that has a server side: conformance/stack-vue-python/leads has a form
// that collects a data shape, a function that writes it to a table that has rules, and a ready-made webpart Form, written
// by hand, that reads the file of rules and sends the form. So the ready-made files of the server side (rules.ts, forms.ts,
// server.ts, and the import of rules.json that the tool writes) go through the same type check and build as the others.
// The code of the server side of that project stands in leads/api, next to leads/units: the file of the table and the file of the
// function, in the fixed forms of the guide (they are its two examples, and the check compares them with the guide, so that they cannot drift
// apart). The check copies it into app/api, as it copies units into app/web/src,
// because a table that has rules and a function that takes a data shape must have code under api/, or kavana verify says so.
// It needs the network, for `npm ci`.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..', '..');            // the folder of Kavana 0.2
const lamp = path.join(here, 'lamp');
const leads = path.join(here, 'leads');              // the project with a server side
const tool = path.join(root, '..', 'claude-plugin', 'tool', 'kavana.mjs');
const template = path.join(root, '..', 'claude-plugin', 'skills', 'kavana', 'reference', 'stacks', 'vue-python', 'template');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kavana-stack-'));
let failures = 0;
const ok = (cond, msg) => { if (!cond) { failures++; console.log('  FAIL: ' + msg); } else console.log('  ok: ' + msg); };
const run = (cmd, args, cwd) => spawnSync(cmd, args, { cwd: cwd, encoding: 'utf8', shell: process.platform === 'win32' });
const shell = (line, cwd) => spawnSync(line, { cwd: cwd, encoding: 'utf8', shell: true });   // a command exactly as the tool printed it
const node = (args, cwd) => spawnSync(process.execPath, args, { cwd: cwd, encoding: 'utf8' });
const fresh = (name, from) => {
  const p = path.join(tmp, name);
  fs.cpSync(path.join(from || lamp, 'src'), path.join(p, 'src'), { recursive: true });
  fs.copyFileSync(path.join(from || lamp, 'kavana.json'), path.join(p, 'kavana.json'));
  return p;
};

console.log('=== the template and the guide, with kavana verify');
const project = fresh('lamp');
let r = node([tool, 'check', '--dir', project]);
ok(r.status === 0, 'the source passes stage 1');
r = node([tool, 'scaffold', template, '--dir', project]);
ok(r.status === 0 && /file\(s\) copied to app\//.test(r.stdout), 'the template is copied: ' + r.stdout.trim());
r = node([tool, 'scaffold', template, '--dir', project]);
ok(/^0 file\(s\) copied/.test(r.stdout), 'a second copy changes nothing');
const web = path.join(project, 'app', 'web');
ok(!fs.existsSync(path.join(project, 'app', 'api')) && !['rules.ts', 'forms.ts', 'rules.json'].some((f) => fs.existsSync(path.join(web, 'src', 'kavana', f))), 'the lamp has no server side, so it gets no folder api and none of the files of the server side or of the file of rules');
fs.cpSync(path.join(lamp, 'units'), path.join(web, 'src'), { recursive: true });

r = run('npm', ['ci', '--no-audit', '--no-fund'], web);
ok(r.status === 0, 'npm ci installs exactly what the lock file names');
r = run('npm', ['run', 'build'], web);
ok(r.status === 0 && fs.existsSync(path.join(web, 'dist', 'index.html')), 'the type check and the build pass');
r = node([tool, 'verify', '--dir', project]);
ok(r.status === 0 && /every clause has code, and every piece of code has a clause/.test(r.stdout), 'kavana verify: every clause has code, and every piece of code has a clause');
ok(/files of the template that are not as the template has them: none/.test(r.stdout), 'the installed packages and the built site do not count as changes of the template');

// one change in one file of the project, and the type check must refuse it; the file is put back after
const breakIn = (webFolder, file, from, to, what) => {
  const f = path.join(webFolder, 'src', file); const before = fs.readFileSync(f, 'utf8');
  if (before.indexOf(from) < 0) { ok(false, what + ': the text to break was not found'); return; }
  fs.writeFileSync(f, before.replace(from, to));
  const res = run('npm', ['run', 'check'], webFolder);
  ok(res.status !== 0, 'the type check refuses: ' + what);
  fs.writeFileSync(f, before);
};
const breakIt = (file, from, to, what) => breakIn(web, file, from, to, what);
breakIt('pages/Room.vue', '<Remote :controls="lamp" />', '<Remote :control="lamp" />', 'a value passed under a wrong name');
breakIt('webparts/Lamp.vue', 'defineExpose(on.api)', 'defineExpose({ turnOn() {} })', 'a webpart that exposes only part of its contract');
breakIt('webparts/Lamp.vue', "on.one('dim', (value) => {", "on.one('dimm', (value) => {", 'a handler for a signal that is not in the contract');
r = run('npm', ['run', 'check'], web);
ok(r.status === 0, 'restored, the type check passes again');

console.log('\n=== the same project, built one `kavana next` at a time');
{
  const p = fresh('lamp-next');
  const next = (flag) => node([tool, 'next'].concat(flag ? [flag] : [], ['--dir', p]));
  const state = (f) => path.join(p, '.kavana', f);
  r = next();
  ok(/^STEP: REVIEW/.test(r.stdout), 'the first step is the review');
  const request = fs.readFileSync(state('review-request.md'), 'utf8');
  const waiting = [...request.matchAll(/^ {2}(d\d+) {4}.*\n {8}human: "(.*)"$/gm)];
  fs.writeFileSync(state('review-answer.json'), JSON.stringify({
    source: /"source": "([0-9a-f]{8})"/.exec(request)[1], verdict: 'ready', summary: 'Made up for the check of the template.',
    descriptions: waiting.map((m) => ({ id: m[1], intent: m[2].charAt(0).toUpperCase() + m[2].slice(1) + '.', agent: '' })), findings: [], units: {}
  }));
  r = next();
  ok(waiting.length === 10 && /STEP: BUILD {3}\(stage 4: 6 units\)/.test(r.stdout), 'with the reviewer\'s answer applied (' + waiting.length + ' descriptions, the mood of the theme among them), six builders are asked for');
  ok(fs.existsSync(path.join(p, 'app', 'web', 'package.json')), 'the tool copied the template by itself');
  // the builders: the files written by hand, and a report for every agent the step lists
  fs.cpSync(path.join(lamp, 'units'), path.join(p, 'app', 'web', 'src'), { recursive: true });
  const reports = [...r.stdout.matchAll(/^report: (.+)$/gm)].map((m) => m[1]);
  reports.forEach((f) => fs.writeFileSync(f, 'FILES\n'));
  r = next();
  ok(reports.length === 6 && /^STEP: THE BUILD OF THE TECHNOLOGY/.test(r.stdout), 'the code passes the tool\'s part of stage 5, and the build of the technology is asked for');
  const commands = r.stdout.split('\n').filter((x) => /^npm --prefix "/.test(x));
  ok(commands.length === 2 && / ci$/.test(commands[0]) && / run build$/.test(commands[1]), 'it prints two commands: ' + commands.map((c) => c.replace(/"[^"]*"/, '"<web>"')).join('  and  '));
  commands.forEach((c) => { const res = shell(c, p); ok(res.status === 0, 'this command runs as printed, from the project folder: ' + c.replace(/"[^"]*"/, '"<web>"')); });
  ok(fs.existsSync(path.join(p, 'app', 'web', 'dist', 'index.html')), 'and the site is built');
  r = next('--ok');
  const sheet = (/^sheet: (.+)$/m.exec(r.stdout) || [])[1];
  ok(/^STEP: CHECK/.test(r.stdout) && !!sheet && /## webpart:Lamp/.test(fs.readFileSync(sheet, 'utf8')), 'then the checker is asked for, with a sheet');
  r = next('--ok');
  const map = JSON.parse(fs.readFileSync(path.join(p, 'app', 'kavana-map.json'), 'utf8'));
  const withCode = Object.keys(map.clauses).filter(function (ad) { return !!map.clauses[ad].code; }).length;
  ok(/^DONE: the build is recorded\./.test(r.stdout) && withCode > 20, 'and the build is recorded: the mapping holds the code of ' + withCode + ' clauses');
  const told = /\n {2}(\d+) were checked against the code, and each is in the code of its clause\.\n/.exec(r.stdout);
  ok(!!told && Number(told[1]) > 20, 'the last step says how many declared values were checked against the code: ' + (told ? told[1] : 'nothing'));
  r = node([tool, 'verify', '--dir', p]);
  ok(r.status === 0 && /nothing was touched that the work order does not name/.test(r.stdout), 'kavana verify agrees, with the installed packages and the built site in place');
  r = next();
  ok(/^DONE: nothing to build\./.test(r.stdout), 'after that there is nothing to build');
}

console.log('\n=== a project with a server side: the compiler reads the ready-made files of the server side too');
{
  const p = fresh('leads', leads);
  r = node([tool, 'check', '--dir', p]);
  ok(r.status === 0 && /6 units · 0 errors/.test(r.stdout), 'the source passes stage 1: ' + r.stdout.trim().split('\n').pop());
  r = node([tool, 'scaffold', template, '--dir', p]);
  ok(r.status === 0 && /^24 file\(s\) copied to app\//.test(r.stdout), 'the template is copied with the files of the server side, and the two files of rules and the file of entry points are written: ' + r.stdout.trim());
  const app = path.join(p, 'app'), at = (f) => path.join(app, f);
  const READY = ['web/src/kavana/rules.ts', 'web/src/kavana/forms.ts', 'web/src/kavana/server.ts', 'api/kavana/rules.py', 'api/kavana/db.py'];
  ok(READY.every((f) => fs.readFileSync(at(f)).equals(fs.readFileSync(path.join(template, f)))), 'the five ready-made files stand in the project as the template has them');
  const rulesText = fs.readFileSync(at('web/src/kavana/rules.json'), 'utf8');
  let rules = {}; try { rules = JSON.parse(rulesText); } catch (e) { rules = {}; }
  const nameRules = ((rules.shapes && rules.shapes.Lead && rules.shapes.Lead[0]) || { rules: [] }).rules.map((x) => x.rule).join();
  ok(rulesText === fs.readFileSync(at('api/kavana/rules.json'), 'utf8') && Object.keys(rules).join() === 'shapes,tables,callbacks' && rules.callbacks && rules.callbacks.saveTheLead === 'lead' && nameRules === 'min,max,regex,scan,words',
    'the file of rules is the same in both places, and holds the shape, the table and the callback of the source, with its rules (' + nameRules + ')');
  const web3 = path.join(app, 'web');
  fs.cpSync(path.join(leads, 'units'), path.join(web3, 'src'), { recursive: true });
  // The two files of the server side that the project keeps are the two examples of the guide. The guide is read here, and the examples are cut out of it
  // the way section 11 of conformance/rules/check.mjs cuts them (a block of python, found by its first line, with plain line ends), so that an example that
  // is changed in the guide and not here, or the other way, is found at once.
  const guideLines = fs.readFileSync(path.join(root, '..', 'claude-plugin', 'skills', 'kavana', 'reference', 'stacks', 'vue-python.md'), 'utf8').replace(/\r\n?/g, '\n').split('\n');
  const examples = [];
  for (let i = 0; i < guideLines.length; i++) {
    if (guideLines[i] !== '```python') continue;
    let end = i + 1;
    while (end < guideLines.length && guideLines[end] !== '```') end++;
    examples.push(guideLines.slice(i + 1, end).join('\n') + '\n');
    i = end;
  }
  const keptFiles = [['table:Leads', 'api/tables/Leads.py'], ['function:saveTheLead', 'api/functions/saveTheLead.py']];
  const drifted = keptFiles.filter(([unit, file]) => {
    const found = examples.filter((text) => text.startsWith('# kavana:unit ' + unit + '\n'));
    return found.length !== 1 || fs.readFileSync(path.join(leads, file), 'utf8').replace(/\r\n?/g, '\n') !== found[0];
  }).map((kept) => kept[1]);
  ok(drifted.length === 0, 'the two files of the server side that the project keeps (' + keptFiles.map((k) => k[1]).join(', ') + ') are the two examples of the guide, byte for byte' + (drifted.length ? '; these are not: ' + drifted.join(', ') : ''));
  // the code of the server side: the file of the table and the file of the function, next to the ready-made folder api/kavana
  fs.cpSync(path.join(leads, 'api'), path.join(app, 'api'), { recursive: true });
  ok(['api/tables/Leads.py', 'api/functions/saveTheLead.py'].every((f) => fs.existsSync(at(f))) && fs.existsSync(at('api/kavana/rules.py')), 'the code of the server side is copied into app/api, next to api/kavana: the file of the table and the file of the function');
  r = run('npm', ['ci', '--no-audit', '--no-fund'], web3);
  ok(r.status === 0, 'npm ci installs exactly what the lock file names');
  r = run('npm', ['run', 'build'], web3);
  ok(r.status === 0 && fs.existsSync(path.join(web3, 'dist', 'index.html')), 'the type check and the build pass, with rules.ts, forms.ts, server.ts and the import of rules.json in them');
  const assets = path.join(web3, 'dist', 'assets');
  const bundle = fs.existsSync(assets) ? fs.readdirSync(assets).filter((f) => /\.js$/.test(f)).map((f) => fs.readFileSync(path.join(assets, f), 'utf8')).join('\n') : '';
  ok(bundle.includes('Leads.name') && bundle.includes('/api/functions/'), 'and the build holds them: the rules of the file are in the bundle, and so is the one request to the server');
  r = node([tool, 'verify', '--dir', p]);
  ok(r.status === 0 && /every clause has code, and every piece of code has a clause/.test(r.stdout) && /files of the template that are not as the template has them: none/.test(r.stdout), 'kavana verify: the files of the server side and the file of rules are as they should be');
  ok(/not checked, because the tool reads the code of the server side only for the rules of the columns: database:DeskData, table:Leads, function:saveTheLead/.test(r.stdout), 'and it says what it reads of the code of the server side: only the rules of the columns');
  // the code of the server side is in place: the rules of the columns, what arrives and what is written are in their fixed forms, so nothing fails
  ok(r.status === 0 && /declared values that are not in the code of their clause: none/.test(r.stdout) && !/has rules, and no code of it was found/.test(r.stdout) && /\ndeclared values: \d+ checked/.test(r.stdout),
    'kavana verify ends clean with the code of the server side in place: the table, the function and the protection of the database have nothing to say');
  // the file of the table is taken away: the table has rules and no code, and verify says so, with the sentence of the table
  const tableFile = at('api/tables/Leads.py'), tableText = fs.readFileSync(tableFile, 'utf8');
  fs.rmSync(tableFile);
  r = node([tool, 'verify', '--dir', p]);
  ok(r.status === 1 && r.stdout.includes('table:Leads   the table Leads has rules, and no code of it was found: a file under api/ whose first line is # kavana:unit table:Leads   (no file)\n'),
    'with the file of the table taken away, kavana verify says that the table has rules and no code of it was found, and does not end clean: ' + (r.stdout.split('\n').find((l) => /has rules, and no code/.test(l)) || r.stdout.trim().split('\n').pop()).trim());
  fs.writeFileSync(tableFile, tableText);

  // the compiler reads each of these files: a change in any of them is refused
  breakIn(web3, 'library/Form.vue', 'sendForm(shape, values.value, props.callbacks)', 'sendForm(shape, values.value)', 'a form sent with no callbacks to name');
  breakIn(web3, 'library/Form.vue', 'shapeOf(props.collects)', 'shapeOf(5)', 'a shape asked for by a number');
  breakIn(web3, 'kavana/forms.ts', 'formsOver(data, askFunction)', 'formsOver(data, 5)', 'forms.ts, which hands formsOver something that is no request');
  breakIn(web3, 'kavana/rules.ts', 'export function checkValue(entry: Entry, value: unknown): Refusal[] {', 'export function checkValue(entry: Entry, value: unknown): Refusal {', 'rules.ts, a function that gives back the wrong kind of value');
  breakIn(web3, 'kavana/server.ts', 'Promise<Response> {', 'Promise<number> {', 'server.ts, a request that is said to give back a number');
  breakIn(web3, 'kavana/rules.json', '"callbacks": {', '"callbackz": {', 'a file of rules that holds no callbacks');
  const jsonFile = path.join(web3, 'src', 'kavana', 'rules.json'), jsonText = fs.readFileSync(jsonFile, 'utf8');
  fs.rmSync(jsonFile);
  r = run('npm', ['run', 'check'], web3);
  ok(r.status !== 0, 'the type check refuses: a file of rules that is not there');
  fs.writeFileSync(jsonFile, jsonText);
  r = run('npm', ['run', 'check'], web3);
  ok(r.status === 0, 'restored, the type check passes again');
  r = node([tool, 'verify', '--dir', p]);
  ok(r.status === 0 && /files of the template that are not as the template has them: none/.test(r.stdout), 'and kavana verify finds the files as they were');
}

console.log('\n=== the project with a server side, built one `kavana next` at a time');
{
  const p = fresh('leads-next', leads);
  const next = (flag) => node([tool, 'next'].concat(flag ? [flag] : [], ['--dir', p]));
  const state = (f) => path.join(p, '.kavana', f);
  r = next();
  ok(/^STEP: REVIEW/.test(r.stdout), 'the first step is the review');
  const request = fs.readFileSync(state('review-request.md'), 'utf8');
  const waiting = [...request.matchAll(/^ {2}(d\d+) {4}.*\n {8}human: "(.*)"$/gm)];
  fs.writeFileSync(state('review-answer.json'), JSON.stringify({
    source: /"source": "([0-9a-f]{8})"/.exec(request)[1], verdict: 'ready', summary: 'Made up for the check of the template.',
    descriptions: waiting.map((m) => ({ id: m[1], intent: m[2].charAt(0).toUpperCase() + m[2].slice(1) + '.', agent: '' })), findings: [], units: {}
  }));
  r = next();
  ok(waiting.length === 2 && /STEP: BUILD {3}\(stage 4: 6 units\)/.test(r.stdout), 'with the reviewer\'s answer applied (' + waiting.length + ' descriptions: the rule in words of a column, and the mood of the theme), six builders are asked for, the server side among them');
  const at = (f) => path.join(p, 'app', f);
  ok(['web/src/kavana/rules.ts', 'web/src/kavana/forms.ts', 'api/kavana/rules.py', 'api/kavana/db.py'].every((f) => fs.existsSync(at(f))) && fs.readFileSync(at('web/src/kavana/rules.json'), 'utf8') === fs.readFileSync(at('api/kavana/rules.json'), 'utf8'),
    'the tool copied the template by itself, with the files of the server side, and wrote the file of rules in its two places');
  fs.cpSync(path.join(leads, 'units'), path.join(p, 'app', 'web', 'src'), { recursive: true });
  fs.cpSync(path.join(leads, 'api'), path.join(p, 'app', 'api'), { recursive: true });
  const reports = [...r.stdout.matchAll(/^report: (.+)$/gm)].map((m) => m[1]);
  reports.forEach((f) => fs.writeFileSync(f, 'FILES\n'));
  r = next();
  ok(reports.length === 6 && /^STEP: THE BUILD OF THE TECHNOLOGY/.test(r.stdout), 'the code passes the tool\'s part of stage 5, and the build of the technology is asked for');
  const commands = r.stdout.split('\n').filter((x) => /^npm --prefix "/.test(x));
  ok(commands.length === 2 && / ci$/.test(commands[0]) && / run build$/.test(commands[1]), 'it prints two commands: ' + commands.map((c) => c.replace(/"[^"]*"/, '"<web>"')).join('  and  '));
  commands.forEach((c) => { const res = shell(c, p); ok(res.status === 0, 'this command runs as printed, from the project folder: ' + c.replace(/"[^"]*"/, '"<web>"')); });
  ok(fs.existsSync(path.join(p, 'app', 'web', 'dist', 'index.html')), 'and the site is built');
  r = next('--ok');
  const sheet = (/^sheet: (.+)$/m.exec(r.stdout) || [])[1];
  ok(/^STEP: CHECK/.test(r.stdout) && !!sheet && /## site/.test(fs.readFileSync(sheet, 'utf8')), 'then the checker is asked for, with a sheet');
  r = next('--ok');
  const map = JSON.parse(fs.readFileSync(path.join(p, 'app', 'kavana-map.json'), 'utf8'));
  const withCode = Object.keys(map.clauses).filter(function (ad) { return !!map.clauses[ad].code; }).length;
  ok(/^DONE: the build is recorded\./.test(r.stdout) && withCode > 10, 'and the build is recorded: the mapping holds the code of ' + withCode + ' clauses');
  ok(/Not checked, because the tool reads the code of the server side only for the rules of the columns: database:DeskData, table:Leads, function:saveTheLead/.test(r.stdout), 'the last step says what it read of the code of the server side: only the rules of the columns');
  ok(!/the file of rules was written again|a file of the template was put back/.test(r.stdout), 'and nothing was written again or put back: the files of the template and the file of rules were never changed');
  r = node([tool, 'verify', '--dir', p]);
  ok(r.status === 0 && /nothing was touched that the work order does not name/.test(r.stdout) && /files of the template that are not as the template has them: none/.test(r.stdout), 'kavana verify agrees, with the installed packages, the built site and the file of rules in place');
  r = next();
  ok(/^DONE: nothing to build\./.test(r.stdout), 'after that there is nothing to build');
}

fs.rmSync(tmp, { recursive: true, force: true });
console.log('\n' + (failures ? failures + ' FAILURE(S)' : 'ALL PASSED'));
process.exit(failures ? 1 : 0);
