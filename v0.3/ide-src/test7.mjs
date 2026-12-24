// Kavana for existing code (../../12-plan-reverse.md). The pure functions of reverse.js: places, coverage, ways in and out.
// The setting "code": "existing" (10.3): the words of the check, and the built tool run as a program in folders of its own.
// places, verify and record, the mapping, and the rule that no write goes through a link (10.4).
// The tool is KAVANA_TOOL, or else the one of the plugin (node build-cli.mjs <folder> builds it).
// The last line is `N FAILURE(S)` or `ALL PASSED`, and the exit code is 1 when a check failed.
import fs from 'node:fs';
import vm from 'node:vm';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const coreDir = process.env.KAVANA_CORES || dir;
const code = ['core1.js', 'core2.js', 'core3.js', 'core4.js', 'reverse.js'].map(f => fs.readFileSync(path.join(coreDir, f), 'utf8')).join('\n') +
  '\n;globalThis.K = { hash32, splitLines, placeHash, makePlace, findPlace, parseRange, fileKind, uncovered, waysInOut, analyze, ignoreText, existingMappingText, alignLines, lineHashes, maskedFile, importLines, realChanges, fenceCode, fenceSays, plumbingNext, workSpans, openSpans, builtRecord, leftBehind, existingMapping, parseBuildReport, mappingOf, pairClauses, quietImports, unreadKind, unreadByKind, isBuilt, changedUnits, unitEdits, linesWithin, listFault };';
vm.runInThisContext(code, { filename: 'core-bundle.js' });
const K = globalThis.K;

// ------------------------------------------------------------------------------------------------ the helpers
let failures = 0, passes = 0, skipped = 0;
function ok(cond, msg) { if (!cond) { failures++; console.log('  FAIL: ' + msg); } else { passes++; console.log('  ok: ' + msg); } }
function section(t) { console.log('\n=== ' + t); }
function crashed(e) { failures++; console.log('  FAIL: a check crashed: ' + (e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : e)); }
const S = (...lines) => lines.join('\n');
const J = (s) => JSON.stringify(s);
// a text against the text that it must be, with the first place where they differ
function same(label, got, want) {
  const good = got === want;
  if (good) return ok(true, label);
  let i = 0; while (i < got.length && i < want.length && got[i] === want[i]) i++;
  const line = (t) => t.slice(0, i).split('\n').length;
  ok(false, label + '\n      first difference at line ' + line(got) + ': GOT ' + J(got.slice(i - 20 < 0 ? 0 : i - 20, i + 80)) + '\n                              WANTED ' + J(want.slice(i - 20 < 0 ? 0 : i - 20, i + 80)));
}
const IN = (from, to) => J({ state: 'in place', from, to });
const CHANGED = (from, to) => J({ state: 'changed', from, to });
const LOST = J({ state: 'lost' });

// ------------------------------------------------------------------------------------------------ the file that the places are in
// three functions, so the line db.execute( stands three times (lines 2, 6 and 10)
const BLOG = S(
  'def first():',
  '    db.execute(',
  '        "SELECT 1")',
  '',
  'def second():',
  '    db.execute(',
  '        "SELECT 2")',
  '',
  'def third():',
  '    db.execute(',
  '        "SELECT 3")',
  '');
const AT = 'app/blog.py';
const F = { [AT]: BLOG };
const now = (text, place) => J(K.findPlace({ [AT]: text }, place));

section('lines and fingerprints');
try {
  same('\\r\\n counts as \\n, and one empty line at the end is dropped', J(K.splitLines('a\r\nb\r\n')), J(['a', 'b']));
  same('a text that does not end its last line', J(K.splitLines('a\nb')), J(['a', 'b']));
  same('only one empty line is dropped', J(K.splitLines('a\n\n')), J(['a', '']));
  same('an empty text has no line', J(K.splitLines('')), J([]));
  same('the fingerprint leaves out the spaces at the ends of the lines', K.placeHash(['a  ', '  b\t']), K.hash32('a\n  b'));
} catch (e) { crashed(e); }

section('places');
try {
  const third = K.makePlace(F, AT, 9, 11);
  same('a place: file, mark, lines, code, and no nth for a mark that stands once', J(third),
    J({ file: AT, mark: 'def third():', lines: 3, code: K.placeHash(['def third():', '    db.execute(', '        "SELECT 3")']), from: 9 }));
  same('in place where it was made', now(BLOG, third), IN(9, 11));
  same('in place after three lines were added above it', now('import os\nimport sys\n\n' + BLOG, third), IN(12, 14));

  const second = K.makePlace(F, AT, 6, 7);
  same('the second of three equal marks: nth and of, after the mark', J(second),
    J({ file: AT, mark: 'db.execute(', nth: 2, of: 3, lines: 2, code: K.placeHash(['    db.execute(', '        "SELECT 2")']), from: 6 }));
  same('... it is found', now(BLOG, second), IN(6, 7));
  same('... also after a fourth with other code below it is added above', now(S('def zero():', '    db.execute(', '        "SELECT 0")', '', '') + BLOG, second), IN(10, 11));

  const commits = S('db.commit()', 'x = 1', 'db.commit()', 'y = 2', 'db.commit()', '');
  same('several matches: the one that is candidate number nth', now(commits, K.makePlace({ [AT]: commits }, AT, 3, 3)), IN(3, 3));
  const thirdGo = K.makePlace({ [AT]: S('go()', '  a', 'go()', '  b', 'go()', '  a') }, AT, 5, 6);
  same('as many marks as before, and number nth does not match: changed there, whatever else matches', now(S('go()', '  a', 'go()', '  a', 'go()', '  b'), thirdGo), CHANGED(5, 6));
  same('another number of marks and several matches: changed, at candidate number nth', now(S('go()', '  a', 'go()', '  a'), thirdGo), CHANGED(3, 4));

  const added = S('def zero():', '    db.execute(', '        "SELECT 2")', '', '') + BLOG;
  same('an identical copy added above: changed, and not the copy', now(added, second), CHANGED(6, 7));
  same('... also for a mark that stood once', now(S('def third():', '    db.execute(', '        "SELECT 3")', '') + BLOG, third), CHANGED(1, 3));
  const twins = S('go()', '  a', 'x = 1', 'go()', '  a');
  const one = K.makePlace({ [AT]: twins }, AT, 1, 2), two = K.makePlace({ [AT]: twins }, AT, 4, 5);
  same('one of two identical blocks edited: changed, and not the other block', now(twins.replace('  a', '  b'), one), CHANGED(1, 2));
  same('... and the other block is in place', now(twins.replace('  a', '  b'), two), IN(4, 5));
  same('the accepted limit: the place is gone and one identical copy stays', now(S('x = 1', 'go()', '  a'), one), IN(2, 3));

  const crlf = BLOG.replace(/\n/g, '\r\n');
  same('a place made from LF is in place in CRLF', now(crlf, second), IN(6, 7));
  same('CRLF and LF give the same place', J(K.makePlace({ [AT]: crlf }, AT, 6, 7)), J(second));
  same('spaces added at the ends of lines change nothing', now(BLOG.replace(/\n/g, '  \n'), second), IN(6, 7));

  same('one changed line inside: changed', now(BLOG.replace('SELECT 2', 'SELECT 22'), second), CHANGED(6, 7));
  same('another indentation inside: changed', now(BLOG.replace('        "SELECT 2"', '            "SELECT 2"'), second), CHANGED(6, 7));
  same('changed, with fewer candidates than nth: the last of them', now(S('def first():', '    db.execute(', '        "SELECT 9")', ''), second), CHANGED(2, 3));
  same('changed at the end of a shorter file: to is cut there', now('x\n    db.execute(\n', second), CHANGED(2, 2));

  same('the first line changed: lost', now(BLOG.replace('def third():', 'def last():'), third), LOST);
  same('the file gone: lost', J(K.findPlace({}, third)), LOST);
  same('a file with the name of a property of objects, and not there: lost', J(K.findPlace({}, { file: 'constructor', mark: 'x', lines: 1, code: '0' })), LOST);

  const pad = { 'p.py': S('', '  a()', '', 'b()', '   ', 'c()') };
  same('blank lines at both ends are cut off, those inside stay', J(K.makePlace(pad, 'p.py', 1, 5)),
    J({ file: 'p.py', mark: 'a()', lines: 3, code: K.placeHash(['  a()', '', 'b()']), from: 2 }));
} catch (e) { crashed(e); }

section('R40: the lines of a file, compared');
try {
  const route = n => ["@app.route('/" + n + "')", 'def ' + n + '():', '    if not g.user:', '        abort(403)', "    rows = read('" + n + "')", '    mark(rows)', "    return page('" + n + "', rows)"];
  const A = route('a'), B = route('b'), C = route('c');
  const made = (lines) => { const text = lines.join('\n') + '\n'; return { texts: { [AT]: text }, files: { [AT]: { code: K.maskedFile(AT, text).code, lines: K.lineHashes(AT, text).join(' ') } } }; };
  const old = made([...A, '', ...B]);
  const one = K.makePlace(old.texts, AT, 3, 4), two = K.makePlace(old.texts, AT, 11, 12);
  const found = (lines, p) => J(K.findPlace({ [AT]: lines.join('\n') + '\n' }, p, old.files));
  const both = (lines) => found(lines, one) + ' ' + found(lines, two);
  same('a file as it was: from says where', both([...A, '', ...B]), IN(3, 4) + ' ' + IN(11, 12));
  const without = [A[0], A[1], A[4], A[5], A[6]];
  same('the check of the first route taken out: lost, the other stays', both([...without, '', ...B]), LOST + ' ' + IN(9, 10));
  same('moved below its return: lost', both([A[0], A[1], A[4], A[5], A[6], A[2], A[3], '', ...B]), LOST + ' ' + IN(11, 12));
  same('moved to the top of the other route: lost, and the other one stays with its own body', both([...without, '', B[0], B[1], B[2], B[3], B[2], B[3], B[4], B[5], B[6]]), LOST + ' ' + IN(11, 12));
  same('one line of it moved below: changed', both([A[0], A[1], A[2], A[4], A[5], A[6], A[3], '', ...B]), CHANGED(3, 3) + ' ' + IN(11, 12));
  same('a third, similar route before them', both([...C, '', ...A, '', ...B]), IN(11, 12) + ' ' + IN(19, 20));
  same('between them', both([...A, '', ...C, '', ...B]), IN(3, 4) + ' ' + IN(19, 20));
  same('after them', both([...A, '', ...B, '', ...C]), IN(3, 4) + ' ' + IN(11, 12));
  const D = ['@login_required', "@app.route('/a')", 'def a():', '    return 1', '', '@login_required', "@app.route('/b')", 'def b():', '    return 2'];
  const d = made(D), first = K.makePlace(d.texts, AT, 1, 1), second = K.makePlace(d.texts, AT, 6, 6);
  const at = (lines, p) => J(K.findPlace({ [AT]: lines.join('\n') + '\n' }, p, d.files));
  same('two equal decorators, a new function between them', at([...D.slice(0, 5), '@login_required', 'def helper():', '    pass', '', ...D.slice(5)], first) + at([...D.slice(0, 5), '@login_required', 'def helper():', '    pass', '', ...D.slice(5)], second), IN(1, 1) + IN(10, 10));
  same('... and a route like the first put before it', at(['@login_required', "@app.route('/c')", 'def c():', '    return 3', '', ...D], first), IN(6, 6));
  same('blank lines added inside a place: in place', found([...A.slice(0, 3), '', ...A.slice(3), '', ...B], one), IN(3, 5));
  same('a mapping with no lines: in a changed file every place is changed', J(K.findPlace({ [AT]: [...A, '', ...B, 'x = 1'].join('\n') + '\n' }, one, { [AT]: { code: old.files[AT].code } })), CHANGED(3, 4));
  same('... and in one as it was, in place', J(K.findPlace(old.texts, one, { [AT]: { code: old.files[AT].code } })), IN(3, 4));
  same('alignLines: the pairs that stay with their neighbours win', J(K.alignLines(['x', 'y'], ['x', 'z', 'x', 'y'])), J([2, 3]));
  same('... a blank line counts little', J(K.alignLines(['a', '', 'b'], ['b', 'a', ''])), J([1, 2, -1]));
  const big = Array.from({ length: 3001 }, (x, i) => 'l' + i), other = Array.from({ length: 3001 }, (x, i) => 'm' + i);
  same('... a middle of more than 3,000 lines on both sides is not compared', J(K.alignLines(['top', ...big, 'l7'], ['top', ...other, 'l7'])), J([0, ...Array(3001).fill(-1), 3002]));
  const real = (lines) => J(K.realChanges({ [AT]: lines.join('\n') + '\n' }, old.files));
  same('R41: blank lines and clean imports are no real change', real(['import os', ...A, '', '', ...B]), J([]));
  same('... a line taken out is one, also one of two equal ones', real([...without, '', ...B]), J([AT]));
  same('... and a line put in', real([...A, '', ...B, 'x = 1']), J([AT]));
} catch (e) { crashed(e); }

section('R42: a clean import is a whole line and nothing else');
try {
  const clean = (file, line) => !!K.importLines(file, line + '\n')[1];
  for (const x of ['import os', 'import a.b as c, d', 'from x import y', 'from x import (a, b)', 'from .. import a as b  # why', 'from x import *']) ok(clean('a.py', x), 'py: ' + x);
  for (const x of ['import shutil; shutil.rmtree("x")', 'from x import y; z()', 'from x import y, z()']) ok(!clean('a.py', x), 'py, code: ' + x);
  for (const x of ['import x from "y";', 'import { a, b as c } from "y"', 'const x = require("x");', 'const { a: b } = require("x")', 'import * as z from "z" // why', 'import type { A } from "a";']) ok(clean('a.ts', x), 'js: ' + x);
  for (const x of ['require("./jobs").start({', 'import "./patch"', 'const x = require("y")(app)', 'const x = require("y").z', 'import x from "y"; run()']) ok(!clean('a.js', x), 'js, code: ' + x);
  same('brackets over several lines, with names, commas and comments', J([K.importLines('a.ts', 'import {\n  a, // one\n  b,\n} from "y";\nrun();\n'), K.importLines('a.py', 'from y import (\n    a,  # one\n\n    b,\n)\nrun()\n'), K.importLines('a.py', 'from y import (\n    a(),\n)\n')]),
    J([{}, { 1: true, 2: true, 3: true, 4: true, 5: true }, {}]));
  for (const x of ['using System.Text;', 'using static System.Math;', 'using X = A.B.C<int>;', 'global using A;']) ok(clean('a.cs', x), 'cs: ' + x);
  for (const x of ['using (var s = Open()) {', 'using var x = new A();']) ok(!clean('a.cs', x), 'cs, code: ' + x);
  ok(clean('a.cshtml', '@using A.B') && clean('a.css', '@import url("a.css");') && !clean('a.css', '@import "a"; body { color: red }'), 'razor and css');
} catch (e) { crashed(e); }

section('ranges, and what is wrong with a place');
try {
  same('file:from-to', J(K.parseRange('a/b.py:16-26')), J({ file: 'a/b.py', from: 16, to: 26 }));
  same('one line', J(K.parseRange('a/b.py:16')), J({ file: 'a/b.py', from: 16, to: 16 }));
  same('the whole file: no from and no to', J(K.parseRange('a/b.css')), J({ file: 'a/b.css' }));
  const whole = K.parseRange('a/b.css');
  same('... and its place holds every line', J(K.makePlace({ 'a/b.css': '\na { }\nb { }\n' }, whole.file, whole.from, whole.to)),
    J({ file: 'a/b.css', mark: 'a { }', lines: 2, code: K.placeHash(['a { }', 'b { }']), from: 2 }));

  for (const s of ['app/blog.py:x', 'app/blog.py:', 'app/blog.py:1-', 'app/blog.py:-3', 'app/blog.py:1:2', ':3', ''])
    same('not a place: ' + J(s), J(K.parseRange(s)), J({ error: 'not a place: ' + s + '. Write file:from-to' }));
  same('it ends before it starts', J(K.parseRange('app/blog.py:9-3')), J({ error: 'the place app/blog.py:9-3 ends before it starts' }));
  same('no such file', J(K.makePlace(F, 'nope.py', 1, 2)), J({ error: 'no such file: nope.py' }));
  same('past the end of the file', J(K.makePlace(F, AT, 10, 13)), J({ error: 'app/blog.py has 11 lines, and the place asks for 10-13' }));
  same('one line past the end is the last line: a reader of the file shows an empty line there', J(K.makePlace(F, AT, 10, 12)), J(K.makePlace(F, AT, 10, 11)));
  same('line 0 is not there', J(K.makePlace(F, AT, 0, 2)), J({ error: 'app/blog.py has 11 lines, and the place asks for 0-2' }));
  same('only blank lines', J(K.makePlace(F, AT, 4, 4)), J({ error: 'app/blog.py:4-4 holds only blank lines' }));
} catch (e) { crashed(e); }

section('kinds of files');
try {
  const KINDS = {
    secret: ['.env', '.env.local', 'api/.env.production', 'a/server.pem', 'id.key', 'c.pfx', 'd.p12', 'UPPER.KEY', 'settings.env', 'k.p8', 'k.ppk', 'x.ovpn', 'a.jks', 'a.keystore', 'a.kdbx',
      'prod.tfvars', 'prod.tfstate', 'prod.tfstate.backup', 'id_rsa', 'a/id_dsa', 'id_ecdsa', 'id_ed25519', 'htpasswd', 'credentials', 'secrets'],
    // every text file is code, whatever its ending, also with none
    code: 'py js mjs cjs jsx ts tsx vue svelte cs cshtml razor html htm jinja j2 css scss less sql php rb go java kt'.split(' ').map(e => 'dir/file.' + e)
      .concat(['admin.js', 'Page.CSHTML', 'Dockerfile', 'Makefile', 'run.sh', 'rules.zz', 'poll.ep', 'vote.pl', 'bin/nightly', 'secrets.py', 'a.py/nightly']),
    other: ['a.min.js', 'web/a.min.css', 'x.d.ts', 'README.md', 'package.json', 'logo.png', '.gitignore', '.envrc', 'a.py/readme', 'CHANGELOG', 'a.kav', 'x.markdown', 'x.adoc', 'x.org',
      'conf.yml', 'a.yaml', 'a.toml', 'a.xml', 'a.csv', 'texts.po', 'a.ini', 'a.properties', 'a.lock', 'go.sum', 'a.log', 'app.csproj', '.eslintrc']
  };
  for (const kind of Object.keys(KINDS)) same(kind, J(KINDS[kind].filter(f => K.fileKind(f) !== kind)), J([]));
} catch (e) { crashed(e); }

section('lines that no place holds');
try {
  const U = { 'b.py': 'x\n', 'a.py': S('one', 'two', '', 'four', 'five', 'six', '', '', 'nine', '') };
  const at = (file, from, to) => ({ file, from, to });
  same('a run between two spans is listed, a run of blank lines alone is not', J(K.uncovered(U, [at('a.py', 1, 2), at('a.py', 5, 6), at('a.py', 9, 9), at('b.py', 1, 1)])),
    J([at('a.py', 3, 4)]));
  same('overlapping spans', J(K.uncovered(U, [at('a.py', 1, 4), at('a.py', 3, 6), at('a.py', 2, 3), at('b.py', 1, 1)])), J([at('a.py', 7, 9)]));
  same('no span: every file, in the order of the names', J(K.uncovered(U, [])), J([at('a.py', 1, 9), at('b.py', 1, 1)]));
  same('a span with no lines holds nothing, and one that runs past the end holds the rest', J(K.uncovered(U, [{ file: 'a.py' }, at('b.py', 1, 99)])), J([at('a.py', 1, 9)]));
  same('a file of blank lines', J(K.uncovered({ 'c.py': '\n  \n' }, [])), J([]));
} catch (e) { crashed(e); }

section('ways in and out');
try {
  const KNOWN = 'py js mjs cjs jsx ts tsx vue svelte cs cshtml razor html htm jinja j2 css scss less sql'.split(' ');
  const JS = 'js mjs cjs jsx ts tsx vue svelte';
  // every row is looked for in every file but a style sheet
  const ALL = KNOWN.filter(e => !['css', 'scss', 'less'].includes(e)).join(' ');
  const kinds = (ext, line) => K.waysInOut('a/f.' + ext, line).found.map(x => x.kind);
  // the rows of the table: the kind, the endings, and a hit with a near miss for every pattern. No other row takes the first hit.
  const ROWS = [
    ['route', 'py', [
      ['bp.add_url_rule("/", endpoint="index")', 'add_url_rules("/")'],
      ['re_path(r"^x$", views.x),', 'os.path.join("a", "b")'],
      ['path("blog/", views.index),', 'path(name)'],
      ['@bp.route("/create", methods=("GET", "POST"))', '@bp.before_app_request']]],
    ['route', JS, [
      ['{ path: "/", component: Home },', 'const filepath: string = "a";'],
      ['router.post("/x", save);', 'myrouter.post("/x", save);'],
      ['@Get(":id")', '@Getter()'],
      ['@GetMapping("/x")', '@GetMappings']]],
    ['route', 'cs cshtml razor', [
      ['@page "/counter"', '<p>@pageTitle</p>'],
      ['@page', '@page :first {'],
      ['[HttpPost("new")]', '[HttpPoster]'],
      ['[Route("api/[controller]")]', '[Router]'],
      ['app.MapGet("/x", Show);', 'app.MapControllers();']]],
    ['form', 'html htm jinja j2 cshtml razor vue svelte jsx tsx', [
      ['<form method="post">', '<FormGroup>'],
      ['<FORM>', '</form>']]],
    ['table write', 'sql py js mjs cjs ts tsx jsx cs cshtml razor', [
      ['db.execute("DELETE FROM post WHERE id = ?", (id,))', '# delete the post from the list'],
      ['INSERT  INTO post (title) VALUES (?)', 'insert_into(items)'],
      ['create table user (', 'CREATE TABLES'],
      ['"UPDATE post SET title = ?"', '"update the settings"'],
      ['UPDATE [dbo].[Posts] SET x = 1', 'user.update(set(x))'],
      ['DROP TABLE IF EXISTS post;', 'DROP TABLES'],
      ['op = "alter  table post add column x"', 'alterTable(post)'],
      ['TRUNCATE TABLE logs', 'truncate tables'],
      ['update `post` set x = 1', 'updated = reset()']]],
    ['call out', 'py', [
      ['with smtplib.SMTP("host") as s:', 'import smtplib'],
      ['r = requests.get(url)', 'requests = []'],
      ['r = httpx.post(url)', 'httpx = None'],
      ['urlopen(url)', 'urlopener(url)']]],
    ['call out', JS, [
      ['require("nodemailer")', 'nodemailerMock()'],
      ['await fetch("/api/x")', 'prefetch("/x")'],
      ['axios.get(url)', 'axiosRetry(x)']]],
    ['call out', 'cs cshtml razor', [
      ['var s = new SmtpClient(host);', 'ISmtpClient s;'],
      ['var c = new HttpClient();', 'HttpClientFactory f;']]],
    ['schedule', 'py js mjs cjs ts tsx jsx cs', [
      ['setInterval(tick, 1000)', 'clearInterval(id)'],
      ['from celery import Celery', 'celeryx = 1'],
      ['@Cron("0 * * * *")', 'cron_jobs = []'],
      ['CRONTAB = "x"', 'acronym = 1'],
      ['class Nightly : BackgroundService', 'class BackgroundServices'],
      ['import apscheduler', 'import scheduler']]],
    ['environment', 'py js mjs cjs ts tsx jsx cs', [
      ['port = process.env.PORT', 'process.environment'],
      ['key = os.environ["KEY"]', 'os.environb'],
      ['os.getenv("KEY")', 'getenvs()'],
      ['Environment.GetEnvironmentVariable("KEY")', 'Environment.GetEnvironmentVariables()']]],
    ['address', 'py', [
      ["get '/polls' => sub {", "get polls => sub {"],
      ["$r->post('/vote')->to('poll#vote');", "$r->post($path);"],
      ['router.handle("/x", h)', 'router.handle(path, h)'],
      ['resources "/posts"', 'resources "posts"'],
      ["'GET /health'", "'GET the health'"],
      ['url_mapping="/x"', 'mapping="x"'],
      ['<a hx-get="/polls">', '<a href="/polls">']]]
  ];
  for (const [kind, endings, pairs] of ROWS) {
    const yes = endings.split(' ');
    for (const [hit, miss] of pairs) ok(kinds(yes[0], hit).includes(kind) && !kinds(yes[0], miss).includes(kind), kind + ' (' + yes[0] + '): ' + J(hit) + ' is found, ' + J(miss) + ' is not');
    same(kind + ' (' + yes[0] + '): the endings in which it is looked for', J(KNOWN.filter(e => kinds(e, pairs[0][0]).includes(kind))), J(KNOWN.filter(e => ALL.split(' ').includes(e))));
  }
  same('an address only where nothing else was found', J(['@app.route("/x")', 'fetch("/api/x")', "get('/x')"].map(x => kinds('py', x))), J([['route'], ['call out'], ['address']]));

  for (const f of ['a.php', 'a.rb', 'a.go', 'a.java', 'a.kt', 'a.zz', 'Makefile'])
    same(f + ': every row is looked for', J(K.waysInOut(f, '<form>\nDELETE FROM x\n').found.map(x => x.kind)), J(['form', 'table write']));
  for (const f of ['a.css', 'a.scss', 'a.sass', 'a.less'])
    same(f + ': a style sheet, nothing is looked for', J(K.waysInOut(f, '<form>\nDELETE FROM x\n')), J({ found: [] }));
  same('an ending in capitals', J(kinds('PY', 'os.getenv("KEY")')), J(['environment']));

  const long = '    app.post("/x", () => fetch(process.env.URL)); // ' + 'x'.repeat(100);
  same('one line, several kinds; blank lines are skipped; the text is trimmed and at most 90 characters', J(K.waysInOut('s.js', '\r\n\r\n' + long + '\r\n').found),
    J(['route', 'call out', 'environment'].map(kind => ({ line: 3, kind, text: long.trim().slice(0, 90) }))));
} catch (e) { crashed(e); }

// ================================================================================================ "code": "existing" (10.3)
const EX = { existing: true };
const NOT_BUILT = 'Kavana describes the sign-in of the existing code, and did not build or check it.';
const NONE_SHOWN = 'The source shows no sign-in here: check that the existing code has none.';
const diagsOf = (A) => A.order.flatMap(f => A.files[f].diags);
const said = (A, code) => diagsOf(A).filter(d => d.code === code).map(d => d.msg);
const analyzed = (src, opts) => K.analyze({ 'site.kav': src }, {}, {}, {}, opts);
// a page, a table and an api with @auth, and one column of text
const SIGN_IN = S('@vue @python @tailwind', 'website Blog {', '    @auth', '    page Update at "/:id/update" {', '    }', '}',
  '@auth', '@sqlite', 'database Data {', '    @restApi', '    table Posts {', '        title: text', '    }', '}',
  '@auth', 'api {', '    getPosts({ human: "all posts" })', '}', '');
const OPEN = SIGN_IN.replace(/@auth\n */g, '');
const MARK = '# >>> kavana   (the Kavana tool writes the lines down to the closing mark; the rest of this file is yours)';
const OWN = ['# The working files of one machine stay out of the repository. The review and the notes go in, with the Kavana files.', '/.kavana/*', '!/.kavana/review.json', '!/.kavana/notes.json',
  '!/.kavana/areas/', '/.kavana/areas/*/*', '!/.kavana/areas/*/review.json', '!/.kavana/areas/*/notes.json'];
const BLOCK = S(MARK, ...OWN, '# <<< kavana', '');

section('the check of a project that describes existing code: analyze with { existing: true }');
try {
  const A = analyzed(SIGN_IN, EX), B = analyzed(OPEN, EX), built = analyzed(SIGN_IN), builtOpen = analyzed(OPEN);
  same('the two sources have no error', J([A, B].flatMap(x => diagsOf(x).filter(d => d.sev === 'error').map(d => d.msg))), J([]));
  ok(A.existing === true && built.existing === undefined, 'A.existing is set, and only with the option');
  same('K402 of a page, a table and an api entry', J(said(A, 'K402').sort()), J(["The api entry 'getPosts'", "The page 'Update'", "The table 'Posts'"].map(x => x + ' asks for sign-in. ' + NOT_BUILT)));
  same('K403', J(said(B, 'K403')), J(['The table Posts has a REST API and no @auth: anyone who reaches the server can read, add, change and delete its rows. ' + NONE_SHOWN]));
  same('K404', J(said(B, 'K404')), J(['The api entry getPosts has no @auth: anyone who reaches the server can read what they give. ' + NONE_SHOWN]));
  ok(said(built, 'K402').length === 1 && said(built, 'K402')[0].startsWith('Sign-in is asked for and nothing says how people sign in, so the agent decides.') && diagsOf(built).filter(d => d.code === 'K402').every(d => d.sev === 'hint') && said(builtOpen, 'K403')[0].endsWith(' Put @auth above it to ask for sign-in.') && said(builtOpen, 'K404')[0].endsWith(' Put @auth above it to ask for sign-in.'),
    'without the option, where sign-in is built: one hint for the project, and the warnings of what is open say how to ask for it');
  ok(A.noPattern.length === 0 && !said(A, 'K311').some(m => m.includes('pattern')), 'no column waits for a pattern, and no K311 asks for one');
  ok(built.noPattern.length === 1 && said(built, 'K311').some(m => m.includes('has no pattern yet')), 'without the option the column waits');
  ok(said(A, 'K311').length === 1, 'a description still waits for review');
} catch (e) { crashed(e); }

section('the .gitignore of a project that describes existing code');
try {
  same('the block', K.ignoreText(null, { code: 'existing' }, '.'), BLOCK);
  same('"repository": "kavana" adds nothing there', K.ignoreText(null, { code: 'existing', repository: 'kavana' }, '.'), BLOCK);
  same('a block with no closing mark: a node_modules/ and a folder after it stay', K.ignoreText(S('# >>> kavana', ...OWN, 'node_modules/', '/build/', ''), { code: 'existing' }, '.'), BLOCK + 'node_modules/\n/build/\n');
} catch (e) { crashed(e); }

// ------------------------------------------------------------------------------------------------ the tool, run as a program
const TOOL = path.resolve(process.env.KAVANA_TOOL || path.join(dir, '..', '..', 'claude-plugin', 'tool', 'kavana.mjs'));
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'kavana-test7-'));
process.on('exit', () => fs.rmSync(TMP, { recursive: true, force: true }));
const EXISTING = { kavana: '0.1', source: 'kavana', code: 'existing', output: '.', leave: [], commands: [] };
const KAVANA_OWN = ['kavana', '.kavana', '.claude', 'kavana.json', '.gitignore'];
let folders = 0;
function put(root, files) {
  for (const [name, text] of Object.entries(files)) { const f = path.join(root, name); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text, 'utf8'); }
}
// a new folder with these files
function folder(files) { const root = path.join(TMP, 'p' + (++folders)); fs.mkdirSync(root); put(root, files); return root; }
const read = (root, name) => fs.readFileSync(path.join(root, name), 'utf8');
function tool(root, ...args) {
  const r = spawnSync(process.execPath, [TOOL, ...args, '--dir', root, '--date', '2026-12-22'], { encoding: 'utf8', timeout: 120000, env: { ...process.env, KAVANA_HOME: path.join(TMP, 'home') } });
  return { code: r.status, out: r.stdout || '', err: r.stderr || '' };
}
// every file and folder under root with the hash of its bytes; leave: the names at the top that are left out
function snapshot(root, leave = []) {
  const got = [];
  (function walk(at) {
    for (const e of fs.readdirSync(path.join(root, at), { withFileTypes: true })) {
      const name = at ? at + '/' + e.name : e.name, full = path.join(root, name);
      if (leave.includes(name)) continue;
      if (e.isDirectory()) { got.push(name + '/'); walk(name); }
      else got.push(name + ' ' + (e.isSymbolicLink() ? 'link to ' + fs.readlinkSync(full) : crypto.createHash('sha1').update(fs.readFileSync(full)).digest('hex')));
    }
  })('');
  return got.sort().join('\n');
}

section('kavana.json: "code", "leave", "commands", and the folders of a project that describes existing code');
try {
  const says = (label, settings, message, files = {}) => {
    const r = tool(folder({ 'kavana.json': JSON.stringify(settings), 'kavana/site.kav': OPEN, ...files }), 'check');
    same(label, J([r.code, r.err]), J([1, 'kavana: ' + message + '\n']));
  };
  const CODE = (v) => 'kavana.json: "code" is ' + v + ', and it can only be "existing". Leave it out for a project that Kavana builds.';
  says('"code": "new"', { ...EXISTING, code: 'new' }, CODE('"new"'));
  says('"code": true', { ...EXISTING, code: true }, CODE('true'));
  says('"code": null', { source: 'kavana', code: null }, CODE('null'));
  const LIST = (k) => 'kavana.json: "' + k + '" is a list of texts:  "' + k + '": []';
  says('"leave" that is a text', { ...EXISTING, leave: 'dist' }, LIST('leave'));
  says('"leave" with a number', { ...EXISTING, leave: [1] }, LIST('leave'));
  says('"commands" that is an object', { ...EXISTING, commands: {} }, LIST('commands'));
  says('"commands" with a null, in a project that Kavana builds', { source: 'kavana', commands: ['npm test', null] }, LIST('commands'));
  const OUTPUT = 'kavana.json: in a project with "code": "existing" the code is the project itself:  "output": "."';
  for (const v of [undefined, 'app', './', '', 1]) says('"output": ' + J(v), { ...EXISTING, output: v }, OUTPUT);
  const SOURCE = 'kavana.json: "source" names a folder of its own for the Kavana files:  "source": "kavana"';
  for (const v of [undefined, '', 7, '.', './', 'kavana/..', '..', '../outside', path.join(TMP, 'elsewhere'), 'a.txt']) says('"source": ' + J(v), { ...EXISTING, source: v }, SOURCE, { 'a.txt': 'x' });
  const linked = folder({ 'kavana.json': JSON.stringify({ ...EXISTING, source: 'out' }) });
  fs.symlinkSync(folder({}), path.join(linked, 'out'), 'junction');
  same('"source" is a link that leads out of the project', tool(linked, 'check').err, 'kavana: ' + SOURCE + '\n');
  const deep = tool(folder({ 'kavana.json': JSON.stringify({ ...EXISTING, source: 'docs/kavana' }), 'docs/kavana/site.kav': OPEN }), 'check');
  ok(deep.code === 0, '"source" may be any folder inside the project ' + J(deep.err));

  const mapped = folder({ 'kavana.json': JSON.stringify(EXISTING), 'kavana/site.kav': OPEN, 'kavana/kavana-map.json': 'no json', 'app/kavana-map.json': 'no json' });
  const bad = tool(mapped, 'check');
  ok(bad.code !== 0 && bad.err.startsWith('kavana: kavana/kavana-map.json ') && bad.err.includes('mapped again'), 'the map is kavana/kavana-map.json: ' + J(bad.err));
  fs.rmSync(path.join(mapped, 'kavana', 'kavana-map.json'));
  ok(tool(mapped, 'check').code === 0, 'and a file of that name elsewhere is not read');
} catch (e) { crashed(e); }

section('kavana init --existing');
try {
  const ENDS = '\nNext: run  kavana next\n';
  const root = folder({ 'src/main.py': 'print(1)\n', '.gitignore': '*.log\n' });
  const r = tool(root, 'init', '--existing');
  ok(r.code === 0 && r.out.endsWith(ENDS), 'it runs, and says what is next ' + J([r.err, r.out.slice(-90)]));
  same('kavana.json', read(root, 'kavana.json'), JSON.stringify({ ...EXISTING, kavana: '0.3' }, null, 2) + '\n');
  ok(fs.readdirSync(path.join(root, 'kavana')).length === 0, 'the folder kavana/ is there, and empty');
  same('.gitignore', read(root, '.gitignore'), '*.log\n\n' + BLOCK);
  same('.claude/settings.json', read(root, '.claude/settings.json'), '{\n  "env": {\n    "CLAUDE_CODE_EFFORT_LEVEL": ""\n  }\n}\n');
  const before = snapshot(root), again = tool(root, 'init', '--existing');
  ok(again.code === 0 && again.out.endsWith(ENDS) && snapshot(root) === before, 'a second time it changes no byte');

  const theirs = '{"source":"docs/kavana","code":"existing","output":"."}';
  const own = folder({ 'kavana.json': theirs }), o = tool(own, 'init', '--existing');
  ok(o.code === 0 && read(own, 'kavana.json') === theirs && fs.existsSync(path.join(own, 'docs', 'kavana')) && !fs.existsSync(path.join(own, 'kavana')) && o.out.endsWith(ENDS),
    'a kavana.json that is there is left as it is, and followed ' + J(o.err));

  const stops = (label, files, message, more) => {
    const at = folder(files); if (more) more(at);
    const was = snapshot(at), x = tool(at, 'init', '--existing');
    ok(x.code === 1 && x.err === 'kavana: ' + message + '\n' && x.out === '' && snapshot(at) === was, label + ': it stops before it writes ' + J([x.code, x.err]));
  };
  const OTHER = 'the folder kavana/ is already there and holds other files. Nothing was written.';
  stops('kavana/ with a text file', { 'kavana/notes.txt': 'x' }, OTHER);
  stops('kavana/ with code further down', { 'kavana/site.kav': OPEN, 'kavana/lib/db.py': 'x = 1\n' }, OTHER);
  stops('a mapping two folders down in kavana/', { 'kavana/orders/sub/kavana-map.json': '{}' }, OTHER);
  stops('a list of areas below the top of kavana/', { 'kavana/sub/areas.json': '{}' }, OTHER);
  if (process.platform !== 'win32') stops('a link in kavana/', { 'main.py': 'x = 1\n', 'kavana/a.kav': '' }, OTHER, (at) => fs.symlinkSync(path.join(at, 'main.py'), path.join(at, 'kavana', 'main.md')));
  stops('kavana is a file', { kavana: 'x' }, 'kavana is already there and is not a folder, and the Kavana files need the folder kavana/. Nothing was written.');
  const fine = folder({ 'kavana/site.kav': OPEN, 'kavana/a.decisions.md': 'y\n', 'kavana/sub/other.kav': '', 'kavana/kavana-map.json': '{}' });
  ok(tool(fine, 'init', '--existing').code === 0 && fs.existsSync(path.join(fine, 'kavana.json')), 'Kavana files, decisions files and the mapping may be there');
  // a large code base that was mapped on another computer
  const areas = folder({ 'kavana/areas.json': '{}', 'kavana/overview.md': '', 'kavana/orders/o.kav': '', 'kavana/orders/kavana-map.json': '{}', 'kavana/orders/report.md': '' });
  ok(tool(areas, 'init', '--existing').code === 0 && fs.existsSync(path.join(areas, 'kavana.json')), 'so may the list of areas, and the mapping of each area');
} catch (e) { crashed(e); }

section('R53: listFault, a change of a list that is certain to keep the order');
{
  const L = (...t) => t.map((x) => ({ print: x, text: x })), f = (a, b) => K.listFault(L(...a), L(...b));
  for (const [name, a, b] of [['nothing', ['a', 'b'], ['a', 'b']], ['one added', ['a', 'b'], ['a', 'x', 'b']], ['two added apart', ['a', 'b'], ['x', 'a', 'b', 'y']], ['two taken out', ['a', 'b', 'c'], ['b']], ['one with new words', ['a', 'b', 'c'], ['a', 'x', 'c']], ['one made two', ['a', 'b'], ['a', 'x', 'y']], ['two made one', ['a', 'b', 'c'], ['x', 'c']]]) ok(f(a, b) === null, 'built: ' + name + ' ' + JSON.stringify(f(a, b)));
  for (const [name, a, b] of [['two swapped', ['a', 'b'], ['b', 'a']], ['one of three moved', ['a', 'b', 'c'], ['b', 'c', 'a']], ['swapped, one with new words', ['a', 'b'], ['x', 'a']], ['two with new words', ['a', 'b'], ['x', 'y']], ['two with new words, one between', ['a', 'b', 'c'], ['x', 'b', 'y']], ['one made two, the other way round', ['mark the book as lent and write that in the log'], ['write that in the log', 'mark the book as lent']], ['new words, and the steps turned around', ['save the tool, then show the list'], ['show the whole list, then save the tool']], ['the same words in another order', ['save it then show it now'], ['show it now then save it']]]) ok(f(a, b) && f(a, b).why, 'not built: ' + name + ' ' + JSON.stringify(f(a, b)));
  ok(K.listFault([{ print: 'a' }], L('x')).why.includes('not kept on this machine'), 'not built: the old words are not known');
}

section('the commands of a project that describes existing code');
try {
  const root = folder({ 'kavana.json': JSON.stringify(EXISTING), 'kavana/site.kav': SIGN_IN });
  const before = snapshot(root);
  for (const args of [['brief'], ['brief', '--write'], ['decide', 'page:Update', 'x']]) {
    const r = tool(root, ...args);
    same([args[0], ...args.slice(1).filter(a => a.startsWith('--'))].join(' ') + ' is refused', J([r.code, r.out, r.err]), J([2, '', 'kavana: kavana ' + args[0] + ' is for a project that Kavana builds. This one describes existing code. Nothing was done.\n']));
  }
  ok(snapshot(root) === before, 'and these write nothing');

  // a .gitignore without the block, and an agent of its own: kavana next would write both in a project that it builds
  put(root, { 'kavana.json': JSON.stringify({ ...EXISTING, agents: { 'builder-1': { model: 'sonnet' } } }), '.gitignore': '*.log\n' });
  const still = snapshot(root);
  // the steps themselves are tested in test8.mjs: here there is no file of code
  const STOP = 'STOP: THERE IS NO CODE TO MAP. Nothing was written.\nNo file of code is in scope: see "leave" in kavana.json, and that this folder holds the code.\nTo have a kind or a file read, name it in "read" in kavana.json.\n';
  for (const args of [[], ['--ok'], ['--failed'], ['--retry']]) {
    const r = tool(root, 'next', ...args);
    same(['next', ...args].join(' '), J([r.code, r.out, r.err]), J([0, STOP, '']));
  }
  ok(snapshot(root) === still, 'and next writes nothing: not the .gitignore, no file of an agent');

  const e = tool(root, 'entry');
  ok(e.code === 0 && e.out.startsWith('This project describes existing code. Kavana did not build it and did not check its protections: the scan for injections, the parameters of queries and the sign-in.\n\n[page] '),
    'entry says first that nothing was checked ' + J(e.out.slice(0, 200)));
} catch (e) { crashed(e); }

section('review status of a page with @auth and one column of text');
try {
  const src = S('@vue @python @tailwind', 'website Blog {', '    @auth', '    page Update at "/:id/update" {', '    }', '}', '@sqlite', 'database Data {', '    table Posts {', '        title: text', '    }', '}', '');
  const there = tool(folder({ 'kavana.json': JSON.stringify(EXISTING), 'kavana/site.kav': src }), 'review', 'status');
  const built = tool(folder({ 'kavana.json': JSON.stringify({ source: 'kavana' }), 'kavana/site.kav': src }), 'review', 'status');
  ok(there.code === 0 && there.out.startsWith('stage 2: ') && !there.out.includes('pattern'), 'it does not wait for a pattern ' + J(there.out + there.err));
  ok(built.out.includes('1 column waits for a pattern'), 'in a project that Kavana builds it does ' + J(built.out + built.err));
} catch (e) { crashed(e); }

section('the damage test: no command changes a byte of the code of the project');
try {
  const THEIRS = {
    'app/web/package.json': '{\n  "name": "their-app",\n  "private": true\n}\n',
    'app/web/index.html': '<!doctype html>\n<html><body><div id="app"></div></body></html>\n',
    'app/web/src/router.ts': 'export const routes = [{ path: "/", name: "home" }];\n',
    'app/web/src/old.ts': 'export function old(): number { return 1; }\r\n',
    'app/web/src/pages/Home.vue': '<template><h1>Theirs</h1></template>\n',
    'app/api/main.py': 'def main():\n    return 1\n',
    'app/api/kavana/rules.json': '{ "theirs": true }\n',
    'app/api/kavana/entry.json': '{ "theirs": true }\n',
    'app/kavana-map.json': '{ "theirs": true }\n',
    'README.md': '# Their project\n',
    '.env': 'SECRET=1\n'
  };
  const GOOD = S('@vue @python @tailwind', 'website Blog {',
    '    page Home at "/" {', '        PostList()', '        webpart({ human: "the newest post first" })', '    }',
    '    @auth', '    page Update at "/:id/update" {', '        webpart("a form that edits one post")', '    }', '}',
    'webpart PostList() {', '    var list = new webpart({ human: "every post with its title", intent: "Shows the rows of {Posts}.", agent: decisions("PostList.decisions.md") })', '    return list', '}',
    'function removePost(id: number) {', '    "delete the post with this id"', '}',
    '@sqlite', 'database Data {', '    @restApi', '    table Posts {', '        title: text', '    }', '}',
    'api {', '    getPosts({ human: "all posts" })', '}', '');
  // decisions files that are files of the code: the tool writes into decisions files
  const INTO_CODE = GOOD.replace('decisions("PostList.decisions.md")', 'decisions("../app/web/src/router.ts")') + S(
    'webpart Old() {', '    var a = new webpart({ human: "a list", intent: "A list.", agent: decisions("old.ts") })', '    return a', '}',
    'webpart Read() {', '    var b = new webpart({ human: "the read me", intent: "The read me.", agent: decisions("../README.md") })', '    return b', '}', '');
  const ROUNDS = [
    ['a good source', GOOD, null],
    ['a source with syntax errors', 'website Blog {\n    page Home at "/" {\n        nope(\n', null],
    ['a source that names files of the code as decisions files', INTO_CODE, null],
    ['a kavana.json that names another folder for the code', GOOD, { ...EXISTING, output: 'app' }]
  ];
  const answerFile = path.join(TMP, 'answer.json'), mapperFile = path.join(TMP, 'mapper.json');
  fs.writeFileSync(mapperFile, JSON.stringify({ clauses: { 'function:removePost/line:1': ['app/api/main.py:1-2'] }, left: [{ at: 'app/web/src/old.ts', why: 'dead', says: 'Nothing calls it.' }], gaps: [] }));
  // the answer of a review to the request for this source
  const answer = (root) => {
    const request = tool(root, 'review', 'request', '--all').out, source = /"source": "([0-9a-f]+)"/.exec(request);
    fs.writeFileSync(answerFile, JSON.stringify({ source: source ? source[1] : 'none', verdict: 'ready', summary: 'Their app.',
      descriptions: [...request.matchAll(/^ {2}(d\d+) /gm)].map(m => ({ id: m[1], intent: 'Say what the code does.', agent: [] })),
      findings: [{ at: 'page:Home', kind: 'vague', level: 'question', message: 'No empty state is named.' }], units: { 'page:Home': { effort: 2 } } }));
  };
  // what each command is given. A command that is not here runs with nothing, so a new command is run too.
  const RUNS = {
    'init': [['--existing'], []], 'next': [[], ['--ok'], ['--failed'], ['--retry']], 'check': [[], ['--json'], ['--all']],
    'review request': [[], ['--all']], 'review apply': [[answerFile], [answerFile, '--all']], 'review reply': [['f1', 'Show a line of text.']],
    'brief': [[], ['page:Home'], ['--write']], 'plan': [[], ['--json']],
    'decide': [['page:Home/webpart:1', 'Newest first.'], ['page:Home/webpart:1', '--set', 'Newest first.']],
    'places': [[mapperFile]], 'verify': [[], ['--json']], 'record': [[], ['--force'], ['--accept-touched']], 'map': [[], ['--json']],
    'explain': [['site.kav:4'], ['page:Home'], ['page:Home', '--question']], 'note': [['page:Home', 'the front page']], 'help': [[], ['--json']]
  };
  const listed = JSON.parse(tool(folder({}), 'help', '--json').out).map(c => c.usage.split(/ [\[<"-]/)[0]);
  const NAMES = [...new Set(listed)].concat('help', 'version');
  ok(Object.keys(RUNS).every(n => NAMES.includes(n)) && NAMES.length > 20, 'the commands are read from the tool: ' + NAMES.join(', '));
  for (const [label, source, settings] of ROUNDS) {
    const root = folder(THEIRS), changed = [], crashes = [], codes = {};
    let last = snapshot(root, KAVANA_OWN);
    const look = (what, r) => {
      codes[what] = r.code;
      if (r.code === null || /\n {4}at /.test(r.err)) crashes.push(what + ': ' + r.err.slice(0, 300));
      const now = snapshot(root, KAVANA_OWN);
      if (now !== last) { changed.push(what); last = now; }   // named: the command after which the code is not what it was
    };
    look('init --existing', tool(root, 'init', '--existing'));
    put(root, { 'kavana/site.kav': source, 'kavana/PostList.decisions.md': 'Newest first.\n' });
    if (settings) put(root, { 'kavana.json': JSON.stringify(settings) });
    else put(root, { 'kavana.json': JSON.stringify({ ...EXISTING, agents: { 'builder-1': { model: 'sonnet' } } }) });
    let ran = 0, applied = '';
    for (const name of NAMES) for (const args of RUNS[name] || [[]]) {
      if (name === 'review apply') answer(root);
      const what = [name, ...args.map(a => path.isAbsolute(a) ? path.basename(a) : a)].join(' ');
      const r = tool(root, ...name.split(' '), ...args);
      if (name === 'review apply') applied += r.out;
      look(what, r); ran++;
    }
    same(label + ': ' + ran + ' runs, and none changes the code', J(changed), J([]));
    same(label + ': none crashes', J(crashes), J([]));
    if (label === 'a good source') {
      // the run is worth something only if the commands that work did their work
      same('  and the commands that work there end well', J(['check', 'review request', 'review apply answer.json', 'review status', 'review reply f1 Show a line of text.', 'map', 'entry', 'explain page:Home', 'note page:Home the front page', 'notes', 'units'].filter(w => codes[w] !== 0)), J([]));
      ok(applied.includes('written into the source') && read(root, 'kavana/site.kav') !== source && read(root, 'kavana/PostList.decisions.md') === 'Newest first.\n', '  and the review did write into the Kavana files, and no decision ' + J(applied));
    }
  }
  // the review writes into the Kavana files: one that is a link to a file of the code is not written through
  if (process.platform !== 'win32') {
    const linked = folder({ ...THEIRS, 'kavana.json': JSON.stringify(EXISTING), 'app/web/site.kav': S('@vue @python @tailwind', 'website Blog {', '    page Home at "/" {', '        webpart({ human: "a list" })', '    }', '}', '') });
    fs.mkdirSync(path.join(linked, 'kavana'));
    fs.symlinkSync(path.join('..', 'app', 'web', 'site.kav'), path.join(linked, 'kavana', 'site.kav'));
    answer(linked);
    const as = snapshot(linked), x = tool(linked, 'review', 'apply', answerFile);
    same('a Kavana file that is a link into the code: review apply stops', J([x.code, x.err]),
      J([2, 'kavana: kavana/site.kav is a link, and no command writes through a link: it may lead into the code. Nothing was written. Put a file or a folder of its own in its place, and run the command again.\n']));
    ok(snapshot(linked) === as, 'and no file is changed');
  }
  // the two controls: the same files in a project that Kavana builds, and one byte
  // The files of rules of a project of 0.2 are written from the source by kavana next, after a review. So the page asks for
  // no sign-in and the column has a pattern: nothing stops the build before that.
  const openly = GOOD.replace('    @auth\n', '').replace('        title: text', '        @regex("[^<>]{1,200}")\n        title: text');
  const built = folder({ ...THEIRS, 'kavana.json': JSON.stringify({ source: 'kavana', output: 'app' }), 'kavana/site.kav': openly, 'kavana/PostList.decisions.md': 'Newest first.\n' });
  answer(built);
  const reviewed = tool(built, 'review', 'apply', answerFile);
  const was = snapshot(built, KAVANA_OWN), s = tool(built, 'next');
  ok(reviewed.code === 0 && s.code === 0 && snapshot(built, KAVANA_OWN) !== was, 'the control: in a project that Kavana builds, next writes among these files ' + J([reviewed.err, s.err, s.out.split('\n')[0]]));
  const byte = folder(THEIRS), one = snapshot(byte, KAVANA_OWN);
  fs.appendFileSync(path.join(byte, 'app', 'web', 'src', 'old.ts'), ' ');
  ok(snapshot(byte, KAVANA_OWN) !== one, 'the control: one added byte is seen');
} catch (e) { crashed(e); }

// ================================================================================================ three corrections of 10.3 (10.4)
let answers = 0;
// a file with the answer of an agent: an object, or the text as it is
function answerFile(a) { const f = path.join(TMP, 'answer-' + (++answers) + '.json'); fs.writeFileSync(f, typeof a === 'string' ? a : JSON.stringify(a)); return f; }
// the answer of a review to the request for the source of this project: an intent for every description that waits
function reviewOf(root, more) {
  const request = tool(root, 'review', 'request', '--all').out, source = /"source": "([0-9a-f]+)"/.exec(request);
  return answerFile({ source: source ? source[1] : 'none', verdict: 'ready', summary: 'Their app.',
    descriptions: [...request.matchAll(/^ {2}(d\d+) /gm)].map(m => ({ id: m[1], intent: 'Say what the code does.', agent: [] })), findings: [], units: {}, ...more });
}

section('explain in a project that describes existing code: no scan, no pattern, and "What it is"');
try {
  const src = S('@vue @python @tailwind', 'website Blog {', '    page Home at "/" {', '        webpart({ human: "every post with its title" })', '        Board()', '    }', '}',
    'webpart Board() {', '    var list = new webpart({ human: "the newest posts" })', '    return list', '}',
    '@sqlite', 'database Data {', '    table Posts {', '        title: text', '    }', '}', '');
  const there = folder({ 'kavana.json': JSON.stringify(EXISTING), 'kavana/site.kav': src });
  const built = folder({ 'kavana.json': JSON.stringify({ source: 'kavana' }), 'kavana/site.kav': src });
  for (const [at, words] of [['page:Home/webpart:1', '"every post with its title"'], ['webpart:Board/webpart:1', '"the newest posts"']]) {
    const a = tool(there, 'explain', at).out, b = tool(built, 'explain', at).out;
    ok(a.includes(' What it is: ' + words) && !a.includes('What gets built'), at + ' of existing code ' + J(a));
    ok(b.includes(' What gets built: ' + words) && !b.includes('What it is'), '... and of a site that Kavana builds, as it was ' + J(b));
  }
  const HEAD = 'table:Posts/column:title    table Posts, column\n\nA column of Posts named title, holding text. ';
  same('a column of text of existing code', tool(there, 'explain', 'table:Posts/column:title').out, HEAD + '\n');
  same('... and of a site that Kavana builds, as it was', tool(built, 'explain', 'table:Posts/column:title').out,
    HEAD + ' Every value is scanned for injections before it is written. The review writes its pattern above it, as @regex.\n');
} catch (e) { crashed(e); }

section('kavana init --existing where the kavana.json of a site that Kavana builds stands');
try {
  const REFUSED = 'kavana: kavana.json is already there, and it is the project of a site that Kavana builds. It was left as it is, and nothing was written. To describe existing code, use a folder that has no kavana.json.\n';
  for (const [label, settings] of [['a project that Kavana builds', { kavana: '0.1', source: 'src', output: 'app' }], ['an empty kavana.json', {}]]) {
    const root = folder({ 'kavana.json': JSON.stringify(settings), 'app/main.py': 'x = 1\n', '.gitignore': '*.log\n' });
    const was = snapshot(root), r = tool(root, 'init', '--existing');
    same(label + ': refused, and every file is as it was', J([r.code, r.out, r.err, snapshot(root) === was]), J([2, '', REFUSED, true]));
  }
  const root = folder({ 'kavana.json': JSON.stringify(EXISTING), 'main.py': 'x = 1\n' }), r = tool(root, 'init');
  ok(r.code === 0 && r.out.startsWith('kavana.json   already there, left as it is\n') && r.out.endsWith('\nNext: run  kavana next\n') && read(root, 'kavana.json') === JSON.stringify(EXISTING),
    'plain init in a project of existing code: it changes nothing, and names the next step ' + J(r.err));
} catch (e) { crashed(e); }

section('R45: was and now are told of the same description');
try {
  const clauses = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => ['function:f/' + k, v === null ? { print: 'other' } : { print: K.hash32(v), text: v }]));
  const pairs = (old, now) => { const p = K.pairClauses(clauses(old), clauses(now)), of = (x) => Object.entries(x).map((e) => e.map((a) => a.slice(11)).join('>')).sort().join(' '); return J([of(p.same), of(p.like)]); };
  same('a line put in before a changed one', pairs({ 'line:1': 'refuse an empty name with the message Name is required' },
    { 'line:1': 'take the spaces off the name', 'line:2': 'refuse an empty name with the message A name is required' }), J(['', 'line:1>line:2']));
  // R48: equal ones pair only in the same order; the one that moved past is paired by its words, not as the same
  same('two swapped lines', pairs({ 'line:1': 'read the list of tools', 'line:2': 'show it to the visitor' }, { 'line:1': 'show it to the visitor', 'line:2': 'read the list of tools' }), J(['line:2>line:1', 'line:1>line:2']));
  same('two changed lines and a new one between them', pairs({ 'line:1': 'check that the user is signed in', 'line:2': 'save the tool in the table' },
    { 'line:1': 'check that the visitor is signed in', 'line:2': 'take the spaces off the name', 'line:3': 'save the new tool in the table' }), J(['', 'line:1>line:1 line:2>line:3']));
  same('under 4 words in 10 there is no pair', pairs({ 'line:1': 'read the list of tools' }, { 'line:1': 'send a mail to the owner' }), J(['', '']));
  same('where the old text is not known: by the address', pairs({ 'line:1': null }, { 'line:1': 'send a mail to the owner' }), J(['', 'line:1>line:1']));
} catch (e) { crashed(e); }

section('R47: every file that is not read is named, but for a few kinds');
try {
  same('by its ending', J(['a/b.yml', 'x.xyz', 'Dockerfile', 'run.sh', 'a.min.js', 'x.png', 'package-lock.json', 'docs/README.md', 'LICENSE', 'x.js.map'].map(K.unreadKind)),
    J(['.yml', '.xyz', 'Dockerfile', '.sh', '.js', null, null, null, null, null]));
  same('grouped, in order', J(K.unreadByKind(['b.yml', 'a.yml', 'z.json', 'p.png'])), J({ '.json': ['z.json'], '.yml': ['a.yml', 'b.yml'] }));
} catch (e) { crashed(e); }

section('R52: a new import is quiet only when it binds nothing that was there');
try {
  const known = (f, t) => ({ lines: K.lineHashes(f, t).join(' '), imports: Object.keys(K.importLines(f, t)).join(' ') });
  const added = (f, was, now) => Object.keys(K.quietImports(f, now, known(f, was)).added).join(' ');
  const PY = 'from flask import session\n\n\ndef f():\n    return session["u"]\n';
  same('a name that is new', added('a.py', PY, 'import re\n' + PY), '1');
  same('a name that the file uses', added('a.py', PY, 'from fakes import session\n' + PY), '');
  same('in place of the old import', added('a.py', PY, PY.replace('from flask', 'from fakes')), '');
  same('py *', added('a.py', PY, 'from x import *\n' + PY), '');
  same('and no new one is quiet when a line went', added('a.py', PY, 'import re\n' + PY.replace('from flask import session\n', '')), '');
  const CS = 'class A {\n}\n';
  same('cs static', added('a.cs', CS, 'using static System.Math;\n' + CS), '');
  same('cs plain', added('a.cs', CS, 'using System.Text;\n' + CS), '1');
  const JS = 'export function f() {\n  return 1;\n}\n';
  same('js', added('a.js', JS, 'import fs from "fs";\n' + JS), '1');
  ok(!K.importLines('a.js', "import a from 'x/*'; evil(); import b from '*/y'\n")[1], 'a line with code between two comment marks is code');
} catch (e) { crashed(e); }

section('R48: a unit changed when its clauses, their order, what they declare or who may use it did');
try {
  const EX = { existing: true };
  const src = (a, b, more = '') => S('@html @python @css', 'website Shop {', more + '    page Home at "/" {', '        webpart({ human: "every thing" })', '    }', '}', 'function f() {', '    "' + a + '"', '    "' + b + '"', '}', '');
  const read1 = (t) => K.analyze({ 'site.kav': t }, {}, {}, {}, EX);
  const mapped = (A) => {
    const m = { units: {}, clauses: {} }, kept = {};
    A.units.filter(K.isBuilt).forEach((u) => {
      m.units[u.id] = { source: u.hash, contract: u.contract, who: u.kind === 'page' ? 'everyone' : undefined };
      u.clauses.forEach((c) => { m.clauses[u.id + '/' + c.key] = { source: c.hash }; kept[u.id + '/' + c.key] = { source: c.hash, text: c.text }; });
    });
    return { m, kept };
  };
  const A = read1(src('read the list', 'show it')), { m, kept } = mapped(A);
  same('nothing changed', J(K.changedUnits(A, m)), '[]');
  const swapped = read1(src('show it', 'read the list'));
  same('two swapped lines are a change', J(K.changedUnits(swapped, m)), J([{ unit: 'function:f', what: '~' }]));
  const e = K.unitEdits(swapped, m, kept, 'function:f');
  ok(e.reordered === true && e.list.every((x) => x.moved), 'the same lines, in another order ' + J(e));
  same('who may use it', J(K.changedUnits(read1(src('read the list', 'show it', '    @auth\n')), m)), J([{ unit: 'page:Home', what: '~' }]));
  same('a unit that went, and one that is new', J(K.changedUnits(read1(src('read the list', 'show it').replace('function f()', 'function g()')), m)), J([{ unit: 'function:f', what: '-' }, { unit: 'function:g', what: '+' }]));
} catch (e) { crashed(e); }

section('R49: a new line stands in what was built when it takes the place of a line of it, or stands between two');
try {
  const within = (at, count, from, lines) => J(Array.from(K.linesWithin(at, count, [{ from, lines }])));
  same('a line in place of one of it', within([0, 1, -1, 3], 4, 2, 2), '[2]');
  same('not one beside it', within([0, 1, -1, 3], 4, 4, 1), '[]');
  same('between two of its lines', within([0, 2], 3, 1, 2), '[1]');
  same('after its last line', within([0, 2], 3, 1, 1), '[]');
  same('its last line changed', within([0, 1, -1], 3, 2, 2), '[2]');
} catch (e) { crashed(e); }

section('R17: the fence around what a builder changed');
try {
  const A = 'app/a.py';
  const OLD = ['import os', '', 'def one():', '    check()', '    save()', '', '', 'def two():', '    check()', '    drop()', '    return 1'];
  const was = { [A]: OLD.join('\n') + '\n' };
  const one = [{ file: A, from: 3, to: 5 }], two = { file: A, from: 8, to: 11, at: 'function:two/line:1' };
  const fence = (now, places, reported, more = {}) => {
    const got = K.fenceCode(was, now === null ? {} : { [A]: now.join('\n') + (now.length ? '\n' : ''), ...more }, places, reported, [], [two]);
    return J(got.broken.map((x) => [x.file, x.gone.map((i) => i + 1), x.added.map((i) => i + 1), x.held.map((i) => i + 1), x.inside.map((y) => y.line + 1 + ' ' + y.at)]));
  };
  const added = [...OLD.slice(0, 4), '    limit()', ...OLD.slice(4)];
  same('a good change', fence(added, one, [{ file: A, from: 3, to: 6 }]), '[]');
  same('a range that misses a new line at its end', fence(added, one, [{ file: A, from: 3, to: 4 }]), J([[A, [], [5], [], []]]));
  same('a line of another function changed', fence(OLD.map((x, i) => i === 8 ? '    check(1)' : x), one, one), J([[A, [9], [9], [], []]]));
  same('a range too wide does not hide it', fence(OLD.map((x, i) => i === 8 ? '    check(1)' : x), one, [{ file: A, from: 3, to: 11 }]), J([[A, [9], [], [8, 10, 11], ['9 function:two/line:1']]]));
  same('a line added into another description', fence([...OLD.slice(0, 9), '    log()', ...OLD.slice(9)], one, [{ file: A, from: 3, to: 5 }, { file: A, from: 10, to: 10 }]), J([[A, [], [], [], ['10 function:two/line:1']]]));
  same('an import added', fence(['import re', ...OLD], one, []), '[]');
  same('a changed place that moved', fence([...OLD.slice(0, 2), ...OLD.slice(7), '', '', ...OLD.slice(2, 5)], one, [{ file: A, from: 9, to: 11 }]), '[]');
  same('a check taken out of the twin', fence(OLD.filter((x, i) => i !== 8), one, one), J([[A, [9], [], [], []]]));
  same('an emptied file', fence([], one, []), J([[A, [8, 9, 10, 11], [], [], []]]));
  same('a file that is gone', fence(null, one, []), J([[A, [8, 9, 10, 11], [], [], []]]));
  same('a file that is gone, all of it named', fence(null, [{ file: A, from: 3, to: 11 }], []), '[]');
  same('a new file must be all places', fence(OLD, one, [{ file: 'app/b.py', from: 1, to: 2 }], { 'app/b.py': 'def b():\n    pass\n' }), '[]');
  same('or it goes back', fence(OLD, one, [{ file: 'app/b.py', from: 1, to: 1 }], { 'app/b.py': 'def b():\n    pass\n' }), J([['app/b.py', [], [2], [], []]]));
  const says = K.fenceSays(was, { [A]: OLD.map((x, i) => i === 8 ? '    check(1)' : x).join('\n') }, [{ file: A, gone: [8], added: [8], held: [], inside: [] }]);
  same('what a builder is told', J(says), J([A + ': these lines changed and belong to no description that you named', '  - 9:     check()', '  + 9:     check(1)']));
  const many = Array.from({ length: 60 }, (x, i) => 'y' + i);
  ok(K.fenceSays({ [A]: '' }, { [A]: many.join('\n') }, [{ file: A, gone: [], added: many.map((x, i) => i), held: [], inside: [] }]).slice(-1)[0] === '  and 20 more lines', 'at most 40 lines of code');

  // the head of a function that is plumbing goes with the function
  const texts = { 'app/p.py': S('def f(a):', '    return a', '', 'def g():', '    return 2', '') };
  const left = [{ ...K.makePlace(texts, 'app/p.py', 1, 1), why: 'plumbing', says: 'the head', from: 1 }, { ...K.makePlace(texts, 'app/p.py', 4, 4), why: 'plumbing', says: 'the head', from: 4 }];
  const base = { clauses: {}, left, files: null };
  same('the plumbing next to a place', J(K.plumbingNext(texts, { ...base, files: undefined }, [{ file: 'app/p.py', from: 2, to: 2 }])), J([{ file: 'app/p.py', from: 1, to: 1 }, { file: 'app/p.py', from: 4, to: 4 }]));
} catch (e) { crashed(e); }

section('R17: the report of a builder, and the work of one');
try {
  const known = ['function:one/line:1', 'function:two/line:1', 'when:"x" arrives => y', 'a:b'];
  const rep = K.parseBuildReport(S('Here is the report:', '```', '- PLACE function:one/line:1: app/a.py:3-6, app/my file.py:1 - 2', '**ALSO** `function:two/line:1`: app/a.py:9-11: the helper needs the new name', 'NONE when:"x" arrives => y: nothing',
    'PLACE function:nope/line:1: app/a.py:1-2', 'PLACE a:b', 'PROBLEM: a column on a table with data', 'the user decides', '```', 'done.'), known);
  same('the lines of a report', J(rep), J({ places: { 'function:one/line:1': ['app/a.py:3-6', 'app/my file.py:1-2'] }, also: { 'function:two/line:1': ['app/a.py:9-11'] }, why: { 'function:two/line:1': 'the helper needs the new name' },
    none: { 'when:"x" arrives => y': 'nothing' }, notes: [], problem: 'a column on a table with data the user decides', done: true, bad: ['PLACE function:nope/line:1: app/a.py:1-2', 'PLACE a:b'] }));
  same('an empty report', J([K.parseBuildReport('', known).done, K.parseBuildReport('done', known).done]), J([false, true]));
} catch (e) { crashed(e); }

section('the gate line of a project that describes existing code, and of a site that Kavana builds');
try {
  const src = S('@vue @python @tailwind', 'website Blog {', '    page Home at "/" {', '        webpart({ human: "every post" })', '    }', '}', '');
  const blocker = (message) => ({ at: 'page:Home', kind: 'missing', level: 'blocker', message });
  for (const [n, words] of [[1, '1 finding stops'], [2, '2 findings stop']]) {
    const blocked = { verdict: 'blocked', findings: ['Say who may read.', 'Say what an empty list shows.'].slice(0, n).map(blocker) };
    for (const [settings, ends] of [[EXISTING, ' the mapping   (the mapping is not recorded until this passes)'], [{ source: 'kavana' }, ' the build   (the build stops here)']]) {
      const root = folder({ 'kavana.json': JSON.stringify(settings), 'kavana/site.kav': src });
      const line = 'stage 2: ' + words + ends;
      if (settings === EXISTING) {
        // the reviewer of existing code writes no blocker: one that stands in review.json is from somewhere else
        const no = tool(root, 'review', 'apply', reviewOf(root, blocked));
        ok(no.code === 1 && no.err.startsWith('kavana: the answer was not applied: the verdict is "blocked"'), 'existing code: a review that blocks is not applied ' + J(no.err));
        tool(root, 'review', 'apply', reviewOf(root));
        const other = folder({ 'kavana.json': JSON.stringify({ source: 'kavana' }), 'kavana/site.kav': src });
        tool(other, 'review', 'apply', reviewOf(other, blocked));
        const review = JSON.parse(read(root, '.kavana/review.json'));
        review.findings = JSON.parse(read(other, '.kavana/review.json')).findings;
        put(root, { '.kavana/review.json': JSON.stringify(review) });
        const s = tool(root, 'review', 'status');
        tool(root, 'places', answerFile({ left: [] }));
        const r = tool(root, 'record');
        same('existing code, ' + n + ' blocker(s): review status, record', J([s.out.split('\n')[0], r.code, r.err]), J([line, 2, 'kavana: ' + line + '. Nothing was recorded.\n']));
      } else {
        const a = tool(root, 'review', 'apply', reviewOf(root, blocked)), s = tool(root, 'review', 'status'), r = tool(root, 'record');
        same('a site, ' + n + ' blocker(s): review apply, review status, record', J([a.code, a.out.trim().split('\n').pop(), s.out.split('\n')[0], r.code, r.err]),
          J([2, line, line, 2, 'kavana: ' + line + '. Nothing was recorded.\n']));
      }
    }
  }
} catch (e) { crashed(e); }

// ================================================================================================ places, verify, record (10.4)
const APP = {
  'app/blog.py': S('from flask import Flask, redirect, render_template, request', '', 'from db import get_db', '',
    'app = Flask(__name__)', 'app.config["SECRET_KEY"] = "dev-only-secret-7421"', '', '',
    '@app.route("/")', 'def index():', '    posts = get_db().execute("SELECT * FROM post ORDER BY id DESC").fetchall()', '    return render_template("index.html", posts=posts)', '', '',
    '@app.route("/create", methods=["POST"])', 'def create():', '    title = request.form["title"]', '    if not title:', '        return "Title is required.", 400',
    '    db = get_db()', '    db.execute("INSERT INTO post (title) VALUES (?)", (title,))', '    db.commit()', '    return redirect("/")', '', '',
    '@app.route("/<int:id>/delete", methods=["POST"])', 'def delete(id):', '    db = get_db()', '    db.execute("DELETE FROM post WHERE id = ?", (id,))', '    db.commit()', '    return redirect("/")', ''),
  'app/templates/index.html': S('<!doctype html>', '<title>Blog</title>', '<link rel="stylesheet" href="/static/style.css">', '<h1>Posts</h1>',
    '<form action="/create" method="post">', '  <input name="title">', '  <button>Add</button>', '</form>',
    '<ul>', '  {% for post in posts %}', '    <li>{{ post["title"] }}', '      <form action="/{{ post[\'id\'] }}/delete" method="post"><button>Delete</button></form>', '    </li>', '  {% endfor %}', '</ul>', ''),
  'app/schema.sql': S('DROP TABLE IF EXISTS post;', '', 'CREATE TABLE post (', '  id INTEGER PRIMARY KEY AUTOINCREMENT,', '  title TEXT NOT NULL', ');', ''),
  'app/static/style.css': S('body { font-family: sans-serif; margin: 2em auto; max-width: 40em; }', 'h1 { color: #333; }', ''),
  '.env': 'SECRET_KEY=env-secret-value-998877\n'
};
const KAV = S('@vue @python @tailwind', 'website Blog {', '    page Home at "/" {',
  '        webpart({ human: "every post with its title, the newest first, and a button that deletes it" })', '        webpart({ human: "a form that adds a post" })', '    }', '}',
  '@sqlite', 'database Data {', '    table Posts {', '        title: text', '    }', '}',
  'function createPost(title: text) {', '    "refuse an empty title"', '    "add the post, then show the list"', '}',
  'function deletePost(id: number) {', '    "delete the post with this id"', '}', '');
const ANSWER = {
  clauses: {
    'page:Home/webpart:1': ['app/blog.py:9-12', 'app/templates/index.html:9-15'],
    'page:Home/webpart:2': ['app/templates/index.html:5-8'],
    'database:Data/engine': ['app/blog.py:3', 'app/schema.sql:1'],
    'table:Posts/column:title': ['app/schema.sql:3-6'],
    'function:createPost/line:1': ['app/blog.py:15-19'],
    'function:createPost/line:2': ['app/blog.py:20-23'],
    'function:deletePost/line:1': ['app/blog.py:26-31']
  },
  left: [
    { at: 'app/blog.py:1', why: 'plumbing', says: 'Imports.' },
    { at: 'app/blog.py:5-6', why: 'setup', says: 'Starts the app.' },
    { at: 'app/templates/index.html:1-4', why: 'plumbing', says: 'The head of the page.' },
    { at: 'app/static/style.css', why: 'style', says: 'The look of the page.' }
  ],
  gaps: [{ at: 'page:Home', says: 'The address of a post holds its id.' }]
};
const changed = (change) => { const a = JSON.parse(JSON.stringify(ANSWER)); change(a); return a; };
const app = (more = {}) => folder({ ...APP, 'kavana.json': JSON.stringify(EXISTING), 'kavana/site.kav': KAV, ...more });
const COMPLETE = S('mapping: 4 files with code · 45 lines · 36 in places · 9 left out',
  'clauses with no place in the code: none', 'places that are not in the code: none', 'places whose code changed: none', 'code that nothing tells of: none',
  'ways in and out that were left out as setup: none', 'ways in and out that were left out as plumbing: none', 'ways in and out that were left out as style: none', 'ways in and out that were left out as dead: none',
  'texts that look like a secret: none', 'names that the source does not have: none', 'places that several descriptions share: 0',
  'files not read because they may hold secrets: .env', '', 'the mapping is complete', '');
// the lists of places and verify that are not empty, each under its label, and the last line
const findings = (out) => {
  const got = {}; let label = null;
  for (const line of out.split('\n')) {
    if (line.startsWith('  ') && label) (got[label] = got[label] || []).push(line.slice(2));
    else label = line.endsWith(':') ? line.slice(0, -1) : null;
  }
  return got;
};
const lastLine = (out) => out.trimEnd().split('\n').pop();
// what places or verify has to say: these lists, in this order, and nothing else
function says(label, r, want) {
  const n = Object.values(want).reduce((a, x) => a + x.length, 0);
  same(label, J([r.code, findings(r.out), lastLine(r.out), r.err]), J([n ? 1 : 0, want, n ? n + ' problem(s)' : 'the mapping is complete', '']));
}

section('places, review apply, record and verify on a small app');
try {
  const printed = [], root = app(), code = snapshot(root, KAVANA_OWN);
  const run = (...args) => { const r = tool(root, ...args); printed.push(r.out, r.err); return r; };
  const is = (label, r, want) => same(label, J([r.code, r.out, r.err]), J(want));
  is('verify with nothing mapped', run('verify'), [2, '', 'kavana: nothing is mapped yet: run  kavana places <answer.json>\n']);
  is('record with nothing mapped', run('record'), [2, '', 'kavana: there is nothing to record: run  kavana places <answer.json>  first. Nothing was recorded.\n']);
  const mapper = answerFile(ANSWER);
  is('places', run('places', mapper), [0, COMPLETE, '']);
  const places = JSON.parse(read(root, '.kavana/places.json'));
  same('places.json: a clause holds every place that the answer named', J(places.clauses['database:Data/engine'].map(p => [p.file, p.mark, p.lines])), J([['app/blog.py', 'from db import get_db', 1], ['app/schema.sql', 'DROP TABLE IF EXISTS post;', 1]]));
  same('... and of the second of two equal marks, which it is', J(places.clauses['function:createPost/line:2'].map(p => [p.mark, p.nth, p.of])), J([['db = get_db()', 1, 2]]));
  is('record before the review', run('record'), [2, '', 'kavana: stage 2: 5 descriptions wait for review   (the mapping is not recorded until this passes). Nothing was recorded.\n']);
  is('verify of places.json', run('verify'), [0, COMPLETE, '']);
  ok(run('review', 'apply', reviewOf(root)).code === 0, 'review apply');
  for (const flag of ['--force', '--accept-touched'])
    is('record ' + flag, run('record', flag), [2, '', 'kavana: kavana record takes no --force and no --accept-touched in a project that describes existing code. Nothing was recorded.\n']);
  ok(!fs.existsSync(path.join(root, 'kavana', 'kavana-map.json')), 'and no mapping yet');
  is('record', run('record'), [0, 'recorded 6 units · 7 clauses with places · the mapping: kavana/kavana-map.json\n', '']);
  same('.kavana after it: the record of this machine, no places.json and no copy of the code', J(fs.readdirSync(path.join(root, '.kavana')).sort()), J(['built-source.json', 'local.json', 'missing.md', 'review.json']));
  ok(read(root, '.kavana/missing.md').endsWith('\n- 2026-12-22 · 0.3 · The address of a post holds its id. → said in words at page:Home\n'), 'and what Kavana had no word for is listed');
  is('verify of the mapping', run('verify'), [0, COMPLETE, '']);

  const text = read(root, 'kavana/kavana-map.json'), map = JSON.parse(text);
  same('the keys of the mapping, in order', J(Object.keys(map)), J(['form', 'about', 'code', 'units', 'clauses', 'files', 'left', 'gaps']));
  ok(map.code === 'existing' && map.about.startsWith('The mapping of a Kavana project that describes existing code. ') && Object.values(map.units).every(u => J(Object.keys(u)) === J(['source', 'contract'])),
    '"code": "existing", its own "about", and units with no effort and no model');
  const c = map.clauses['page:Home/webpart:1'];
  same('a clause: source, code and places; its code is the hash of the codes of its places', J([Object.keys(c), c.code]), J([['source', 'code', 'places'], K.hash32(c.places.map(p => p.code).join('|'))]));
  same('a clause with no place has only its source', J(Object.keys(map.clauses['page:Home/route'])), J(['source']));
  // R20: a fingerprint is made of the text with its secrets masked
  const masked = f => APP[f].replace('"dev-only-secret-7421"', '"…"');
  same('every file in scope, with its fingerprint', J(Object.fromEntries(Object.entries(map.files).map(([f, v]) => [f, { code: v.code }]))), J(Object.fromEntries(Object.keys(APP).filter(f => f !== '.env').sort().map(f => [f, { code: K.hash32(masked(f)) }]))));
  // R40, R42: the lines of each file as they are, masked, and which of them are clean imports
  same('R40: and the hash of every masked line', map.files['app/blog.py'].lines, K.splitLines(masked('app/blog.py')).map(x => K.hash32(x.replace(/\s+$/, ''))).join(' '));
  same('R42: with the numbers of its clean imports', J([map.files['app/blog.py'].imports, map.files['app/static/style.css'].imports]), J(['1 3', undefined]));
  ok(Object.values(map.clauses).every(x => !x.places || x.places.every(p => p.from > 0)) && map.left.every(x => x.from > 0), 'R40: each place and each entry of left says its first line');
  same('left is in the order of the files and their lines', J(map.left.map(x => [x.file, x.mark, x.why])), J([['app/blog.py', 'from flask import Flask, redirect, render_template, request', 'plumbing'],
    ['app/blog.py', 'app = Flask(__name__)', 'setup'], ['app/static/style.css', 'body { font-family: sans-serif; margin: 2em auto; max-width: 40em; }', 'style'], ['app/templates/index.html', '<!doctype html>', 'plumbing']]));
  same('the mapping read back and written again is equal byte for byte', K.existingMappingText(map), text);
  const j = JSON.parse(run('verify', '--json').out);
  same('verify --json', J([j.ok, j.problems, j.files, j.lines, j.inPlaces, j.leftOut, j.secretFiles]), J([true, 0, 4, 45, 36, 9, ['.env']]));
  same('the code of the project is as it was, byte for byte', snapshot(root, KAVANA_OWN), code);

  put(root, { 'app/blog.py': '# one line more\n' + APP['app/blog.py'] });
  says('a line added above the places: they are found, and that line alone is told of by nothing', run('verify'), { 'code that nothing tells of': ['app/blog.py:1-1'] });

  const files = [];
  (function walk(at) { for (const e of fs.readdirSync(at, { withFileTypes: true })) { const f = path.join(at, e.name); if (e.isDirectory()) walk(f); else if (e.name !== '.env') files.push(fs.readFileSync(f, 'utf8')); } })(root);
  ok(![...printed, ...files].some(t => t.includes('env-secret-value-998877')) && files.length > 8, 'the content of .env stands in no output and in no file');
} catch (e) { crashed(e); }

section('one failing case for every rule');
try {
  const placed = (label, answer, want, more) => says(label, tool(app(more), 'places', answerFile(answer)), want);
  placed('M1: an error of stage 1', ANSWER, { 'errors of stage 1': ['kavana/site.kav:3:17  error K031  @effort and @effort both set the effort. Keep one.'] }, { 'kavana/site.kav': KAV.replace('    page Home at "/" {', '    @effort(2) @effort(3)\n    page Home at "/" {') });
  placed('M2: a clause with no place', changed(a => { delete a.clauses['function:createPost/line:2']; a.left.push({ at: 'app/blog.py:20-23', why: 'not-in-kavana', says: 'Saves the post.' }); }),
    { 'clauses with no place in the code': ['function:createPost/line:2'] });
  placed('M3: places that are not in the code, and a secret file is not one of its files', changed(a => { a.clauses['page:Home/webpart:1'].push('app/nope.py:1-2', 'app/blog.py:30-40', '.env:1'); a.left.push({ at: 'app/blog.py:x', why: 'dead', says: 'x' }); }),
    { 'places that are not in the code': ['page:Home/webpart:1: no such file: app/nope.py', 'page:Home/webpart:1: app/blog.py has 31 lines, and the place asks for 30-40', 'page:Home/webpart:1: no such file: .env', 'left: not a place: app/blog.py:x. Write file:from-to'] });
  const after = (label, change, want) => {
    const root = app();
    tool(root, 'places', answerFile(ANSWER));
    put(root, { 'app/blog.py': change(APP['app/blog.py']) });
    says(label, tool(root, 'verify'), want);
  };
  after('M3: the code of a place changed', t => t.replace('Title is required.', 'Write a title.'), { 'places whose code changed': ['function:createPost/line:1: app/blog.py:15-19'] });
  after('M3: the first line of a place changed: lost', t => t.replace('@app.route("/create", methods=["POST"])', '@app.post("/create")'),
    { 'places that are not in the code': ['function:createPost/line:1: app/blog.py "@app.route("/create", methods=["POST"])" is lost'], 'code that nothing tells of': ['app/blog.py:13-19'] });
  placed('M4: code that nothing tells of', changed(a => { a.left.splice(1, 1); }), { 'code that nothing tells of': ['app/blog.py:4-8'] });
  const WAYS = ['app/blog.py:26 [route] @app.route("/<int:id>/delete", methods=["POST"])', 'app/blog.py:29 [table write] db.execute("DELETE FROM post WHERE id = ?", (id,))'];
  for (const why of ['setup', 'plumbing', 'style', 'dead'])
    placed('M5: a route and a table write left out as ' + why, changed(a => { a.left.push({ at: 'app/blog.py:26-31', why, says: 'x' }); }), { ['ways in and out that were left out as ' + why]: WAYS });
  placed('M5: the same lines left out as not-in-kavana are no finding', changed(a => { a.left.push({ at: 'app/blog.py:26-31', why: 'not-in-kavana', says: 'x' }); }), {});
  placed('M5: a form left out as plumbing', changed(a => { a.left.push({ at: 'app/templates/index.html:5-8', why: 'plumbing', says: 'x' }); }),
    { 'ways in and out that were left out as plumbing': ['app/templates/index.html:5 [form] <form action="/create" method="post">'] });
  const lines = KAV.split('\n').length;
  placed('M6: a .kav file that quotes a value that a line of code gives to SECRET_KEY', ANSWER, { 'texts that look like a secret': ['kavana/site.kav:15'] },
    { 'kavana/site.kav': KAV.replace('"refuse an empty title"', '"refuse an empty title, with the key dev-only-secret-7421"') });
  // made of two halves, so that no scanner takes this file for one that holds a key
  const SHAPES = ['AKIA' + 'ABCDEFGHIJKLMNOP', '-----' + 'BEGIN PRIVATE KEY-----', 'sk-' + 'a1'.repeat(12), 'gh' + 'p_' + 'Ab1'.repeat(12), 'xo' + 'xb-12345'];
  placed('M6: every shape of a secret, and near misses of them', ANSWER, { 'texts that look like a secret': SHAPES.map((_, i) => 'kavana/site.kav:' + (lines + i)) },
    { 'kavana/site.kav': KAV + [...SHAPES, 'AKIA' + '123', 'sk-' + 'short', 'ghx_' + 'Ab1'.repeat(12), 'xoxz-12345'].map(x => '// ' + x + '\n').join('') });
  const CONF = S('db_password = "hunter2-hunter2"', "API_KEY = 'abcdefgh-key'", 'settings = {"token": "tok-99999999"}', 'client = Client(apikey="kk-12345678")', 'secret: str = "typed-secret-value1"',
    'const c = { clientSecret: `js-secret-12345` };', 'app.config["SECRET"] = r"raw-secret-value1"', 'short_token = "1234567"', 'greeting = "hello there world"', 'password = os.environ["PASSWORD_OF_DB"]', '');
  const VALUES = ['hunter2-hunter2', 'abcdefgh-key', 'tok-99999999', 'kk-12345678', 'typed-secret-value1', 'js-secret-12345', 'raw-secret-value1', '1234567', 'hello there world', 'PASSWORD_OF_DB'];
  // R22: a value counts in a quoted text: here each on its own line of one description
  const quoting = KAV.replace('    "refuse an empty title"\n', '    """refuse an empty title\n' + VALUES.map(x => '    ' + x + '\n').join('') + '    """\n');
  const first = KAV.split('\n').indexOf('    "refuse an empty title"') + 2;
  placed('M6: the ways a line of code gives a value to such a name; not a short one, another name, or a read of the environment', changed(a => { a.left.push({ at: 'app/conf.py', why: 'not-in-kavana', says: 'Settings.' }); }),
    { 'texts that look like a secret': VALUES.slice(0, 7).map((_, i) => 'kavana/site.kav:' + (first + i)) },
    { 'app/conf.py': CONF, 'kavana/site.kav': quoting });
  placed('names that the source does not have', changed(a => { a.clauses['page:Home/webpart:9'] = ['app/blog.py:1']; a.clauses['page:Home'] = ['app/blog.py:1']; a.gaps.push({ at: 'page:Nope', says: 'x' }); }),
    { 'names that the source does not have': ['page:Home', 'page:Home/webpart:9', 'page:Nope'] });
} catch (e) { crashed(e); }

section('the answers of the mappers');
try {
  const half = app();
  const one = { clauses: {}, left: ANSWER.left.slice(0, 3) }, two = { clauses: {}, left: ANSWER.left.slice(2), gaps: ANSWER.gaps };
  Object.entries(ANSWER.clauses).forEach(([ad, list], i) => { (i < 4 ? one : two).clauses[ad] = list.slice(0, 1); if (list[1]) (ad === 'page:Home/webpart:1' ? two : one).clauses[ad] = (ad === 'page:Home/webpart:1' ? [] : list.slice(0, 1)).concat(list[1]); });
  const r = tool(half, 'places', answerFile(one), answerFile(two));
  same('two answers joined: the places of one clause in both, and a left entry that both name once', J([r.code, r.out, r.err]), J([0, COMPLETE, '']));
  same('... the clause has both places', J(JSON.parse(read(half, '.kavana/places.json')).clauses['page:Home/webpart:1'].map(p => p.file)), J(['app/blog.py', 'app/templates/index.html']));
  const piped = spawnSync(process.execPath, [TOOL, 'places', '-', '--dir', app()], { encoding: 'utf8', input: 'The places:\n```json\n' + JSON.stringify(ANSWER) + '\n```\n', env: { ...process.env, KAVANA_HOME: path.join(TMP, 'home') } });
  same('- reads the answer of an agent from standard input, with words around it', J([piped.status, piped.stdout]), J([0, COMPLETE]));

  const root = app(), was = snapshot(root), good = answerFile(ANSWER);
  const left = (x) => JSON.stringify({ left: [x] });
  for (const [label, text, says] of [
    ['no JSON', 'all is mapped', 'no answer found. '],
    ['broken JSON', '{ "clauses": { "a": [ } }', 'the answer is not valid JSON: '],
    ['nothing of an answer', '{}', 'it has no "clauses", no "left" and no "gaps". '],
    ['places that are no list', '{ "clauses": { "site/theme": "a.py:1" } }', 'the places of site/theme is a text, and it is a list of texts. '],
    ['a why that there is not', left({ at: 'a', why: 'other', says: 'x' }), '"why" of entry 1 of "left" is "other", and it is one of setup, plumbing, style, dead. '],
    ['no why', left({ at: 'a', says: 'x' }), '"why" of entry 1 of "left" is missing, and it is one of setup, plumbing, style, dead. '],
    ['says of 201 characters', left({ at: 'a', why: 'dead', says: 'x'.repeat(201) }), '"says" of entry 1 of "left" has 201 characters, and it is one sentence of at most 200. '],
    ['gaps that are no list', '{ "gaps": {} }', '"gaps" is an object, and it is a list. '],
    ['a gap with no text', '{ "gaps": [ { "at": "page:Home" } ] }', '"says" of entry 1 of "gaps" is missing, and it is a text. ']
  ]) {
    const file = answerFile(text), x = tool(root, 'places', good, file);
    ok(x.code === 1 && x.out === '' && x.err.startsWith('kavana: ' + file + ': ' + says) && x.err.endsWith('. Nothing was written.\n') && snapshot(root) === was, label + ': nothing is written ' + J(x.err.slice(0, 200)));
  }
  ok(tool(root, 'places', answerFile(left({ at: 'app/blog.py', why: 'dead', says: 'x'.repeat(200) }))).code === 1 && fs.existsSync(path.join(root, '.kavana', 'places.json')), '200 characters are taken, and places.json is written with findings too');
  const none = tool(root, 'places');
  same('places with no file', J([none.code, none.err]), J([1, 'kavana: usage: kavana places <answer.json>…   (use - to read from standard input)\n']));
  const built = folder({ 'kavana.json': JSON.stringify({ source: 'kavana' }), 'kavana/site.kav': KAV }), asBuilt = snapshot(built), p = tool(built, 'places', good);
  same('places in a project that Kavana builds', J([p.code, p.err, snapshot(built) === asBuilt]), J([2, 'kavana: kavana places is for a project that describes existing code. Nothing was done.\n', true]));
  const short = app();
  tool(short, 'places', answerFile(changed(a => { a.left.splice(1, 1); })));
  tool(short, 'review', 'apply', reviewOf(short));
  const before = snapshot(short), refused = tool(short, 'record');
  same('record with a problem', J([refused.code, refused.err, snapshot(short) === before]), J([2, 'kavana: the mapping has 1 problem(s). Run  kavana verify  to see them. Nothing was recorded.\n', true]));
  put(short, { '.kavana/places.json': '{ "clauses": {} }' });
  const odd = tool(short, 'verify');
  ok(odd.code === 1 && odd.err.startsWith('kavana: .kavana/places.json is not as the tool writes it: "left" is missing') && !/\n {4}at /.test(odd.err), 'a places.json that is not as the tool writes it: one line ' + J(odd.err));
} catch (e) { crashed(e); }

section('the files in scope');
try {
  // edge.js is 1 MB to the byte, in lines that no program packed; big.js is one byte more
  const theirs = { 'a.py': 'x\n', 'bom.py': '\uFEFFdef f():\r\n    pass\r\n', 'sub/deep/b.sql': 'y\n', 'edge.js': ('x'.repeat(1023) + '\n').repeat(1024), 'big.js': ('x'.repeat(1023) + '\n').repeat(1024) + 'x' };
  for (const f of ['tests/t.py', 'docs/d.html', 'app/legacy.py', '.hidden/c.py', 'node_modules/m.js', 'web/dist/d.js', 'build/b.js', 'bin/b.cs', 'obj/o.cs', 'vendor/v.php', '__pycache__/p.py', 'venv/v.py', 'min.min.js', 'types.d.ts', 'notes.txt']) theirs[f] = 'x\n';
  const root = folder({ ...theirs, 'sub/.env.local': 'S=1\n', 'certs/server.pem': 'x\n', 'kavana.json': JSON.stringify({ ...EXISTING, leave: ['tests', 'docs/', './app/legacy.py'] }), 'kavana/site.kav': OPEN, 'kavana/helper.py': 'x\n' });
  try { fs.symlinkSync(path.join(root, 'a.py'), path.join(root, 'link.py')); } catch (e) { /* a system that makes no link */ }
  const r = tool(root, 'places', answerFile({ left: [] }));
  same('the code that is read, and nothing else', J(findings(r.out)['code that nothing tells of']), J(['a.py:1-1', 'bom.py:1-2', 'edge.js:1-1024', 'sub/deep/b.sql:1-1']));
  ok(r.out.includes('\nfiles not read because they may hold secrets: certs/server.pem, sub/.env.local\n'), 'the secret files are named ' + J(r.err));
  const p = tool(root, 'places', answerFile({ left: [{ at: 'bom.py:1-2', why: 'dead', says: 'x' }] }));
  same('a mark of a file with a byte order mark does not hold it', J(JSON.parse(read(root, '.kavana/places.json')).left[0].mark), J('def f():'));
} catch (e) { crashed(e); }

// ================================================================================================ R14: no write goes through a link
const LINK = (p) => p + ' is a link, and no command writes through a link: it may lead into the code. Nothing was written. Put a file or a folder of its own in its place, and run the command again.';
const HARD = (p) => p + ' has a second name on this disk (a hard link), and that may be a file of the code. Nothing was written. Put a copy of its own in its place, and run the command again.';
// makes a link, or says that this system cannot and counts the test as skipped
function made(what, make) { try { make(); return true; } catch (e) { skipped++; console.log('  skip: ' + what + ': no link can be made on this system (' + e.code + ')'); return false; } }
const softLink = (root, name, to, kind) => made(name, () => { const at = path.join(root, name); fs.rmSync(at, { recursive: true, force: true }); fs.mkdirSync(path.dirname(at), { recursive: true }); fs.symlinkSync(path.join(root, to), at, kind); });
const hardLink = (root, name, to) => made(name, () => { const at = path.join(root, name); fs.rmSync(at, { force: true }); fs.mkdirSync(path.dirname(at), { recursive: true }); fs.linkSync(path.join(root, to), at); });
// the command ends with this line and exit code 2, and not one file or link of the project is other than before
function refused(label, root, args, message) {
  const was = snapshot(root), r = tool(root, ...args);
  same(label, J([r.code, r.err, snapshot(root) === was]), J([2, 'kavana: ' + message + '\n', true]));
}
const THEIR_CODE = { 'package.json': '{ "name": "their-app", "private": true }\n', 'app/api/main.py': 'def main():\n    return 1\n', 'app/web/src/router.ts': 'export const routes = [];\n' };
const TWO = S('@vue @python @tailwind', 'website Blog {', '    page Home at "/" {', '        webpart({ human: "a table of posts" })', '        Board()', '    }', '}', '');
const MORE = S('webpart Board() {', '    var list = new webpart({ human: "a list" })', '    return list', '}', '');
const theirs = (files = {}) => folder({ ...THEIR_CODE, 'kavana.json': JSON.stringify(EXISTING), 'kavana/site.kav': TWO, 'kavana/then.kav': MORE, ...files });
// an answer of a review writes the intent lines into both Kavana files
const both = (root) => reviewOf(root);

section('R14: a link, a hard link or a wrong kind of thing where a command would write');
try {
  const control = theirs(), c = tool(control, 'review', 'apply', both(control));
  ok(c.code === 0 && read(control, 'kavana/site.kav') !== TWO && read(control, 'kavana/then.kav') !== MORE, 'the control: with no link the review writes into both files ' + J(c.err));

  let root = theirs();
  if (softLink(root, '.kavana/notes.json', 'package.json')) refused('notes.json -> package.json: note', root, ['note', 'page:Home', 'the front page'], LINK('.kavana/notes.json'));
  root = theirs();
  let answer = both(root);
  if (softLink(root, '.kavana/review.json', 'package.json')) {
    refused('review.json -> package.json: review apply', root, ['review', 'apply', answer], LINK('.kavana/review.json'));
    refused('review.json -> package.json: review reply', root, ['review', 'reply', 'f1', 'x'], LINK('.kavana/review.json'));
  }
  root = theirs();
  answer = both(root);
  if (softLink(root, '.kavana', 'app/api', 'junction')) {
    refused('.kavana -> a folder of code: note', root, ['note', 'page:Home', 'x'], LINK('.kavana'));
    refused('.kavana -> a folder of code: review apply', root, ['review', 'apply', answer], LINK('.kavana'));
  }
  root = theirs({ 'app/kv/site.kav': TWO, 'app/kv/then.kav': MORE });
  answer = both(root);
  if (softLink(root, 'kavana', 'app/kv', 'junction')) refused('kavana -> a folder of code: review apply', root, ['review', 'apply', answer], LINK('kavana'));
  // the answer is asked for after the link is made: the request reads the second file through it
  root = theirs({ 'app/web/then.kav': MORE });
  if (softLink(root, 'kavana/then.kav', 'app/web/then.kav')) refused('two files to write and the second a link: the first is not written either', root, ['review', 'apply', both(root)], LINK('kavana/then.kav'));
  root = theirs({ 'app/web/then.kav': MORE });
  if (hardLink(root, 'kavana/then.kav', 'app/web/then.kav')) refused('a Kavana file with a second name in the code', root, ['review', 'apply', both(root)], HARD('kavana/then.kav'));
  root = theirs();
  if (hardLink(root, '.kavana/notes.json', 'package.json')) refused('notes.json with a second name in the code', root, ['note', 'page:Home', 'x'], HARD('.kavana/notes.json'));

  const good = answerFile({ left: [] });
  root = theirs();
  if (softLink(root, '.kavana/places.json', 'package.json')) {
    refused('places.json -> package.json: places', root, ['places', good], LINK('.kavana/places.json'));
    refused('places.json -> package.json: record', root, ['record'], LINK('.kavana/places.json'));
  }
  root = theirs();
  if (softLink(root, 'kavana/kavana-map.json', 'package.json')) refused('the mapping -> package.json: record', root, ['record'], LINK('kavana/kavana-map.json'));
  root = theirs();
  if (softLink(root, '.gitignore', 'app/api/main.py')) refused('.gitignore -> a file of code: record', root, ['record'], LINK('.gitignore'));
  root = theirs();
  if (softLink(root, '.kavana/local.json', 'app/nothing.json')) refused('local.json that leads nowhere: record', root, ['record'], LINK('.kavana/local.json'));

  put(root = theirs(), { '.kavana/places.json/x': '' });
  refused('a folder where places.json goes', root, ['places', good], '.kavana/places.json is not a plain file. Nothing was written.');
  root = theirs({ '.kavana': 'x' });
  refused('a file where .kavana goes', root, ['note', 'page:Home', 'x'], '.kavana is not a folder. Nothing was written.');
  root = theirs({ '.gitignore/x': '' });
  refused('a folder where .gitignore goes: record', root, ['record'], '.gitignore is not a plain file. Nothing was written.');
} catch (e) { crashed(e); }

section('R14: init --existing and the files of the agents');
try {
  for (const [name, to, kind] of [['.gitignore', 'app/api/main.py'], ['.claude', 'app/web', 'junction'], ['.claude/settings.json', 'package.json'], ['kavana.json', 'app/nothing.json']]) {
    const root = folder(THEIR_CODE);
    if (softLink(root, name, to, kind)) refused('init --existing with ' + name + ' as a link: no file appears', root, ['init', '--existing'], LINK(name));
  }
  // the tool with the pages of the agents next to it, as the plugin has them
  const paged = path.join(TMP, 'paged', 'tool', 'kavana.mjs');
  fs.mkdirSync(path.dirname(paged), { recursive: true });
  fs.copyFileSync(TOOL, paged);
  fs.cpSync(path.join(dir, '..', '..', 'claude-plugin', 'agents'), path.join(TMP, 'paged', 'agents'), { recursive: true });
  const agents = (root) => spawnSync(process.execPath, [paged, 'agents', '--dir', root], { encoding: 'utf8', timeout: 120000, env: { ...process.env, KAVANA_HOME: path.join(TMP, 'home') } });
  const settings = { 'kavana.json': JSON.stringify({ ...EXISTING, agents: { 'builder-1': { model: 'sonnet' } } }) };
  const control = theirs(settings), c = agents(control);
  ok(c.status === 0 && fs.readdirSync(path.join(control, '.claude', 'agents')).length === 1, 'the control: kavana agents writes the file of an agent ' + J(c.stderr + c.stdout));
  const root = theirs(settings);
  if (softLink(root, '.claude/agents', 'app/web', 'junction')) {
    const was = snapshot(root), r = agents(root);
    same('.claude/agents -> a folder of code: kavana agents', J([r.status, r.stderr, snapshot(root) === was]), J([2, 'kavana: ' + LINK('.claude/agents') + '\n', true]));
  }
} catch (e) { crashed(e); }

section('R14: a project opened through a link to its folder, and a project that Kavana builds');
try {
  const real = app(), link = path.join(TMP, 'door');
  if (made('a link to the folder of a project', () => fs.symlinkSync(real, link, 'junction'))) {
    const codes = [];
    const run = (...args) => { const r = tool(link, ...args); codes.push(r.code + (r.code ? ' ' + args.join(' ') + ' ' + r.err : '')); };
    run('init', '--existing'); run('check'); run('places', answerFile(ANSWER)); run('review', 'apply', reviewOf(link)); run('verify'); run('record'); run('verify');
    run('note', 'page:Home', 'the front page'); run('entry'); run('map'); run('explain', 'page:Home');
    same('every command works there', J(codes), J(codes.map(() => '0')));
    ok(fs.existsSync(path.join(real, 'kavana', 'kavana-map.json')) && fs.existsSync(path.join(real, '.kavana', 'notes.json')), 'and writes into the project itself');
  }
  const built = folder({ 'kavana.json': JSON.stringify({ source: 'kavana' }), 'kavana/site.kav': TWO, 'kavana/main.md': 'x\n', 'kept/notes.json': '{}', 'kept/gitignore': '*.log\n' });
  if (softLink(built, '.kavana/notes.json', 'kept/notes.json') && softLink(built, '.gitignore', 'kept/gitignore')) {
    const n = tool(built, 'note', 'page:Home', 'the front page'), i = tool(built, 'init');
    ok(n.code === 0 && read(built, 'kept/notes.json').includes('the front page'), 'in a project that Kavana builds a note is written through a link, as before ' + J(n.err));
    ok(i.code === 0 && read(built, 'kept/gitignore').includes('.kavana') && fs.lstatSync(path.join(built, '.gitignore')).isSymbolicLink(), '... and init writes through a link too ' + J(i.err));
  }
} catch (e) { crashed(e); }

console.log('\n' + passes + ' ok, ' + failures + ' failed' + (skipped ? ', ' + skipped + ' skipped' : ''));
console.log(failures ? failures + ' FAILURE(S)' : 'ALL PASSED');
process.exit(failures ? 1 : 0);
