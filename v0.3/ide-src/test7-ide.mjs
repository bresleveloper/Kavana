// `kavana ide`, the pages that it writes, and the server of the pages (../../12-plan-reverse.md, 10.5).
// The tool is KAVANA_TOOL, or else the one of the plugin. The page is built here from the sources, next to a copy of the tool.
// The server is the one of the plugin. Every server is a process that this test started, and this test stops it.
// The last line is `N FAILURE(S)` or `ALL PASSED`, and the exit code is 1 when a check failed.
import fs from 'node:fs';
import vm from 'node:vm';
import os from 'node:os';
import net from 'node:net';
import http from 'node:http';
import path from 'node:path';
import util from 'node:util';
import crypto from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const TOOL = path.resolve(process.env.KAVANA_TOOL || path.join(dir, '..', '..', 'claude-plugin', 'tool', 'kavana.mjs'));
const SERVER = path.join(dir, '..', '..', 'claude-plugin', 'tool', 'serve-ide.mjs');

// ------------------------------------------------------------------------------------------------ the helpers
let failures = 0, passes = 0;
function ok(cond, msg) { if (!cond) { failures++; console.log('  FAIL: ' + msg); } else { passes++; console.log('  ok: ' + msg); } }
function section(t) { console.log('\n=== ' + t); }
function crashed(e) { failures++; console.log('  FAIL: a check crashed: ' + (e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : e)); }
const J = (s) => JSON.stringify(s);
function same(label, got, want) {
  const good = util.isDeepStrictEqual(got, want);
  if (good) return ok(true, label);
  const a = typeof got === 'string' ? got : J(got), b = typeof want === 'string' ? want : J(want);
  let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++;
  ok(false, label + '\n      GOT    ' + J(a.slice(Math.max(0, i - 40), i + 120)) + '\n      WANTED ' + J(b.slice(Math.max(0, i - 40), i + 120)));
}

const TMP = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'kavana-test7-ide-')));
const servers = [];
process.on('exit', () => { servers.forEach((s) => s.kill('SIGKILL')); fs.rmSync(TMP, { recursive: true, force: true }); });

// the tool with the page next to it, as in the plugin
const KIT = path.join(TMP, 'tool');
fs.mkdirSync(KIT);
fs.copyFileSync(TOOL, path.join(KIT, 'kavana.mjs'));
fs.copyFileSync(SERVER, path.join(KIT, 'serve-ide.mjs'));
spawnSync(process.execPath, [path.join(dir, 'build.mjs'), path.join(KIT, 'ide.html')], { encoding: 'utf8', timeout: 120000 });

let folders = 0;
function put(root, files) {
  for (const [name, text] of Object.entries(files)) { const f = path.join(root, name); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text, 'utf8'); }
}
function folder(files) { const root = path.join(TMP, 'p' + (++folders)); fs.mkdirSync(root); put(root, files); return root; }
const read = (root, name) => fs.readFileSync(path.join(root, name), 'utf8');
const lf = (t) => t.replace(/\r\n/g, '\n');
function tool(root, args, kit = KIT) {
  const r = spawnSync(process.execPath, [path.join(kit, 'kavana.mjs'), ...args, '--dir', root, '--date', '2026-12-22'], { encoding: 'utf8', timeout: 120000, env: { ...process.env, KAVANA_HOME: path.join(TMP, 'home') } });
  return { code: r.status, out: r.stdout || '', err: r.stderr || '' };
}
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
const OPEN_TAG = '<script type="application/json" id="kavanaProject">';
const element = (json) => OPEN_TAG + json + '</script>';
function pageOf(root, view) {
  const html = read(root, '.kavana/ide/' + view + '-review.html');
  const from = html.indexOf(OPEN_TAG) + OPEN_TAG.length;
  const json = html.slice(from, html.indexOf('</script>', from));
  return { html, json, data: JSON.parse(json) };
}
const BLURB = 'The Kavana files of this project. An edit here stays in this page: it does not reach the files of the project.';
const EXISTING = { kavana: '0.1', source: 'kavana', code: 'existing', output: '.', leave: [], commands: [] };

// ------------------------------------------------------------------------------------------------ a project of existing code
// every kind of description, and texts that could close the element of the page or change on the way into it
const HARD = '</script> $& $1 $\' <!-- שלום -->';
const SITE = `// intent is a word in this comment only
@vue @python @tailwind
website Shop {
    theme {
        primary: #FF0000
        mood: {
            human:  "warm and calm",
            intent: "MOODINTENT",
            agent:  "MOODAGENT"
        }
    }
    page Home at "/" {
        WebpartsCommon.Hero(title: "Bread ${HARD}")
        WebpartsCommon.Image(src: { human: "a photo of fresh bread", intent: "IMGINTENT", agent: "x" })
        WebpartsCommon.Image(src: { human: "logo.png", intent: "LOGOINTENT", agent: "x" })
        var banana = Banana()
        webpart({
            human:  "a list of the loaves ${HARD}",
            intent: "WEBINTENT ${HARD}",
            agent:  "WEBAGENT"
        })
    }
    @auth
    page Admin at "/admin" {
        webpart("""
            the back office,
            with a list
            """)
    }
}

interface I_ArrowControl {
    pressUp()
}

webpart Banana() implements I_ArrowControl {
    on pressUp => { human: "jump", intent: "ONINTENT", agent: "ONAGENT" }
    when { human: "after a while", intent: "WHENINTENT", agent: "x" } => { human: "wave", intent: "WAVEINTENT", agent: "x" }
    return webpart({
        human: "the banana",
        intent: "BANANAINTENT",
        agent: decisions("Banana.decisions.md")
    })
}

function greet() {
    human:  "say hello",
    intent: "GREETINTENT",
    agent:  "GREETAGENT"
}
function bye() { { human: "say bye", intent: "BYEINTENT", agent: "x" } }
function oneline() { human: "one", intent: "ONELINEINTENT" }
function addLoaf() {
    Loaves.add(name: { human: "the name of the loaf", intent: "VALUEINTENT", agent: "y" }, price: { human: "a fair price", intent: "PRICEINTENT", agent: "y" })
}
`;
// this one ends its lines with \r\n
const DATA = `@sqlite
database Data {
    @restApi
    table Loaves {
        @secCol({
            human: "only letters",
            intent: "COLINTENT",
            agent: "x"
        })
        name: text "n"
        price: number
    }
}

api {
    getTop({ human: "the top loaf", intent: "TOPINTENT", agent: "x" })
    getCount({ intent: "COUNTINTENT", agent: "x" })
    getAll()
}
`.replace(/\n/g, '\r\n');
// the same two files as the human wrote them
const SITE_BEFORE = `// intent is a word in this comment only
@vue @python @tailwind
website Shop {
    theme {
        primary: #FF0000
        mood: "warm and calm"
    }
    page Home at "/" {
        WebpartsCommon.Hero(title: "Bread ${HARD}")
        WebpartsCommon.Image(src: "a photo of fresh bread")
        WebpartsCommon.Image(src: { human: "logo.png" })
        var banana = Banana()
        webpart("a list of the loaves ${HARD}")
    }
    @auth
    page Admin at "/admin" {
        webpart("""
            the back office,
            with a list
            """)
    }
}

interface I_ArrowControl {
    pressUp()
}

webpart Banana() implements I_ArrowControl {
    on pressUp => "jump"
    when "after a while" => "wave"
    return webpart("the banana")
}

function greet() {
    "say hello"
}
function bye() { "say bye" }
function oneline() { "one" }
function addLoaf() {
    Loaves.add(name: { human: "the name of the loaf" }, price: { human: "a fair price" })
}
`;
const DATA_BEFORE = `@sqlite
database Data {
    @restApi
    table Loaves {
        @secCol("only letters")
        name: text "n"
        price: number
    }
}

api {
    getTop("the top loaf")
    getCount()
    getAll()
}
`;

// a folder with these Kavana files, in which the tool says that stage 1 has no error
function stageOne(label, settings, files) {
  const root = folder({ 'kavana.json': J(settings) });
  put(path.join(root, 'kavana'), files);
  const r = tool(root, ['check']);
  ok(/ · 0 errors · /.test(r.out), label + ': stage 1 passes ' + J((r.out + r.err).trim().split('\n').pop()));
}

let pagesFolder = null, served = null;
section('the two pages of a project of existing code, with its review and its notes');
try {
  const root = folder({ 'kavana.json': J(EXISTING), 'app.py': 'print("the code")\n', 'kavana/site.kav': SITE, 'kavana/data.kav': DATA,
    'kavana/Banana.decisions.md': '- DECISION one ' + HARD + '\n- DECISION two\n' });
  const waiting = (tool(root, ['review', 'request']).out.split('\nWAITING')[1] || '').match(/^  d\d+(?= )/gm) || [];
  put(root, { 'answer.json': J({ verdict: 'ready', summary: 'A small shop. ' + HARD,
    descriptions: waiting.map((id) => ({ id: id.trim(), intent: 'All loaves from {Loaves}.', agent: [] })),
    findings: [{ at: 'page:Home/webpart:1', kind: 'vague', level: 'question', message: 'Which loaves? ' + HARD, question: 'All of them?' }] }) });
  const applied = tool(root, ['review', 'apply', path.join(root, 'answer.json')]);
  const noted = tool(root, ['note', 'page:Home', 'The home page. ' + HARD]);
  const finding = JSON.parse(read(root, '.kavana/review.json')).findings[0];
  const replied = tool(root, ['review', 'reply', finding.id, 'Yes, all. ' + HARD]);
  ok(applied.code === 0 && noted.code === 0 && replied.code === 0, 'a review, a note and a reply are there ' + J([applied.err, noted.err, replied.err]));
  const code = snapshot(root, ['.kavana', '.gitignore']);

  const r = tool(root, ['ide']);
  const at = root.replace(/\\/g, '/') + '/.kavana/ide';
  same('ide prints the two paths and the line of the server, and nothing else', [r.code, r.out, r.err],
    [0, at + '/before-review.html\n' + at + '/after-review.html\nnode "' + KIT.replace(/\\/g, '/') + '/serve-ide.mjs" "' + at + '"\n', '']);
  ok(snapshot(root, ['.kavana', '.gitignore']) === code, 'no file of the code, and no Kavana file, is changed');
  ok(/^\/\.kavana\/\*$/m.test(read(root, '.gitignore')), 'the pages stay out of the repository');

  const after = pageOf(root, 'after'), before = pageOf(root, 'before'), empty = fs.readFileSync(path.join(KIT, 'ide.html'), 'utf8');
  ok(empty.split(element('null')).length === 2 && empty.indexOf(element('null')) < empty.indexOf('<script>\n(function'), 'the page of the IDE holds the empty element once, before its script');
  ok(after.html.replace(element(after.json), () => element('null')) === empty && before.html.replace(element(before.json), () => element('null')) === empty, 'the rest of each page is that page, byte for byte');
  ok(!after.json.includes('<') && !before.json.includes('<') && after.json.includes('\\u003c/script>'), 'every < in the element is written as \\u003c');
  const review = JSON.parse(read(root, '.kavana/review.json'));
  const side = { 'Banana.decisions.md': lf(read(root, 'kavana/Banana.decisions.md')) };
  same('after: the object read back from the page is what went in', after.data, {
    title: 'Shop', blurb: BLURB, view: 'after', existing: true,
    files: { 'data.kav': lf(read(root, 'kavana/data.kav')), 'site.kav': lf(read(root, 'kavana/site.kav')) },
    side, review, replies: review.replies, notes: JSON.parse(read(root, '.kavana/notes.json')).notes, built: null });
  ok(after.data.files['site.kav'].includes('WEBINTENT ' + HARD) && after.data.review.findings[0].message === 'Which loaves? ' + HARD &&
    after.data.notes['page:Home'].text === 'The home page. ' + HARD && after.data.replies[finding.id] !== undefined, 'the hard texts arrive as they are: in a file, a finding, a note; and the reply is there');
  same('before: no review, no notes, no decisions file', { ...before.data, files: null }, { title: 'Shop', blurb: BLURB, view: 'before', existing: true, files: null, side: {}, review: null, replies: {}, notes: {}, built: null });
  same('before: the site, every description cut to its human line', before.data.files['site.kav'], SITE_BEFORE);
  same('before: the database and the api; an entry with no human line has empty parentheses', before.data.files['data.kav'], DATA_BEFORE);
  ok(!/intent:|agent:/.test(J(before.data)), 'the before page holds no intent: and no agent:');
  stageOne('before', EXISTING, before.data.files);
  pagesFolder = path.join(root, '.kavana', 'ide');
  served = /^node "(.*)" "(.*)"$/m.exec(r.out);
} catch (e) { crashed(e); }

section('a project that Kavana builds, with no review yet');
try {
  const site = '@vue @python @tailwind\nwebsite Small {\n    page Home at "/" {\n        webpart({ human: "a greeting", intent: "GREETINTENT", agent: "x" })\n    }\n}\n';
  const root = folder({ 'kavana.json': J({ kavana: '0.1', source: 'kavana' }), 'kavana/site.kav': site });
  const r = tool(root, ['ide']);
  const after = pageOf(root, 'after').data, before = pageOf(root, 'before').data;
  same('ide writes both pages', r.code, 0);
  same('after', after, { title: 'Small', blurb: BLURB, view: 'after', existing: false, files: { 'site.kav': site }, side: {}, review: null, replies: {}, notes: {}, built: null });
  same('before', before.files, { 'site.kav': site.replace('{ human: "a greeting", intent: "GREETINTENT", agent: "x" }', '"a greeting"') });
  stageOne('before', { kavana: '0.1', source: 'kavana' }, before.files);
} catch (e) { crashed(e); }

section('refused, and nothing is written');
try {
  const refused = (label, files, code, message, kit) => {
    const root = folder(files), was = snapshot(root);
    const r = tool(root, ['ide'], kit);
    same(label, [r.code, r.out, r.err], [code, '', 'kavana: ' + message + '\n']);
    ok(snapshot(root) === was, label + ': no file is written');
  };
  const SETTINGS = J({ kavana: '0.1', source: 'kavana' });
  const GOOD = '@vue @python @tailwind\nwebsite Small {\n    page Home at "/" {\n        webpart("a greeting")\n    }\n}\n';
  refused('an error of stage 1', { 'kavana.json': SETTINGS, 'kavana/site.kav': GOOD.replace('webpart("a greeting")', 'Nothing.Known()') }, 1, 'stage 1 has 1 error(s). Fix the source first.');
  refused('a project with libraries', { 'kavana.json': SETTINGS, 'kavana/site.kav': 'import Lights from "libraries/Lights" version "1.0.0"\n' + GOOD.replace('webpart("a greeting")', 'Lights.Lamp()'),
    'libraries/Lights/lights.kav': 'library Lights "Lamps." version "1.0.0"\n\nwebpart Lamp() {\n    return webpart("a lamp")\n}\n' }, 1, 'kavana ide does not show libraries yet.');
  const bare = path.join(TMP, 'bare'); fs.mkdirSync(bare); fs.copyFileSync(TOOL, path.join(bare, 'kavana.mjs'));
  refused('the page is not next to the tool', { 'kavana.json': SETTINGS, 'kavana/site.kav': GOOD }, 1,
    'the page of the IDE is not next to the tool: ' + bare.replace(/\\/g, '/') + '/ide.html. Nothing was written.', bare);
  // R14: no write goes through a link (the write guard of the tool)
  if (!/function mayWrite\(/.test(fs.readFileSync(TOOL, 'utf8'))) console.log('  (not checked: this tool has no write guard yet)');
  else if (process.platform !== 'win32') {
    const files = { 'kavana.json': J(EXISTING), 'app/main.py': 'print(1)\n', 'kavana/site.kav': GOOD };
    for (const [label, link, to] of [['.kavana/ide is a link to a folder of the code', '.kavana/ide', 'app'], ['a page is a link to a file of the code', '.kavana/ide/after-review.html', 'app/main.py']]) {
      const root = folder(files);
      fs.mkdirSync(path.dirname(path.join(root, link)), { recursive: true });
      fs.symlinkSync(path.join(root, to), path.join(root, link));
      const was = snapshot(root), r = tool(root, ['ide']);
      ok(r.code === 2 && /is a link/.test(r.err), label + ': refused ' + J([r.code, r.err]));
      ok(snapshot(root) === was, label + ': no file is written');
    }
  }
} catch (e) { crashed(e); }

section('the page takes the project from its element');
try {
  const ui1 = fs.readFileSync(path.join(dir, 'ui1.js'), 'utf8');
  const block = ui1.slice(ui1.indexOf('const PROJECT = '), ui1.indexOf('const LS_KEY = '));
  const run = (content) => {
    const box = vm.createContext(content === undefined ? {} : { document: { getElementById: () => ({ textContent: content }) } });
    vm.runInContext(fs.readFileSync(path.join(dir, 'core1.js'), 'utf8') + '\nconst SAMPLES = { banana: { title: "B" }, studio: { title: "S" } };\n' + block +
      '\nglobalThis.got = { samples: SAMPLES, existing: EXISTING_CODE };', box);
    return box.got;
  };
  const project = { title: 'P', existing: true, files: { 'a.kav': 'function f() { "x" }\n', 'b.kav': '@vue\nwebsite W {\n}\n' } };
  const got = run(J(project));
  same('an object: one sample, project, and the file with the website is active', [Object.keys(got.samples), got.samples.project.active, got.samples.project.title, got.existing], [['project'], 'b.kav', 'P', true]);
  same('with no website: the first file', run(J({ files: { 'a.kav': '', 'c.kav': '' } })).samples.project.active, 'a.kav');
  same('null: the samples', Object.keys(run('null').samples), ['banana', 'studio']);
  same('no document: the samples', Object.keys(run(undefined).samples), ['banana', 'studio']);
} catch (e) { crashed(e); }

// ------------------------------------------------------------------------------------------------ the server
function start(args, ssh, lines) {
  const env = { ...process.env }; delete env.SSH_CONNECTION; if (ssh) env.SSH_CONNECTION = ssh;
  const child = spawn(process.execPath, args, { env, stdio: ['ignore', 'pipe', 'pipe'] });
  servers.push(child);
  const s = { child, out: '', err: '', began: Date.now() };
  s.ended = new Promise((resolve) => child.on('exit', (code) => resolve({ code, at: Date.now() })));
  child.stderr.on('data', (d) => { s.err += d; });
  s.ready = new Promise((resolve, reject) => {
    const give = setTimeout(() => reject(new Error('the server did not start: ' + J(s.out + s.err))), 20000);
    child.stdout.on('data', (d) => {
      s.out += d;
      if (s.out.split('\n').length <= lines) return;
      const link = /http:\/\/127\.0\.0\.1:(\d+)\/([0-9a-f]+)\/after-review\.html/.exec(s.out);
      if (link) { s.port = +link[1]; s.key = link[2]; }
      clearTimeout(give); resolve();
    });
  });
  return s;
}
const stop = async (s) => { s.child.kill(); await s.ended; };
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
function ask(port, address, { method = 'GET', host } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path: address, method, agent: false, headers: host === undefined ? {} : { host } }, (res) => {
      const parts = [];
      res.on('data', (d) => parts.push(d));
      res.on('end', () => resolve({ code: res.statusCode, headers: res.headers, body: Buffer.concat(parts).toString('utf8') }));
    });
    req.on('error', reject);
    req.setTimeout(10000, () => req.destroy(new Error('no answer')));
    req.end();
  });
}
const reaches = (host, port) => new Promise((resolve) => {
  const c = net.connect({ host, port });
  const end = (v) => { c.destroy(); resolve(v); };
  c.on('connect', () => end(true)); c.on('error', () => end(false)); c.setTimeout(2000, () => end(false));
});
const user = os.userInfo().username;

section('the server: what it answers');
try {
  if (!pagesFolder || !served) throw new Error('there are no pages to serve');
  put(pagesFolder, { 'other.txt': 'not a page\n' });
  const s = start([served[1], served[2]], '', 3);   // the line that ide printed
  await s.ready; await wait(300);
  const link = 'http://127.0.0.1:' + s.port + '/' + s.key + '/';
  same('it prints the two links and how to stop it, and nothing else', [s.out, s.err], [
    'after the review:   ' + link + 'after-review.html\nbefore the review:  ' + link + 'before-review.html\nstops by itself after 60 minutes without a visit. To stop it now: ' +
    (process.platform === 'win32' ? 'taskkill /PID ' + s.child.pid + ' /F' : 'kill ' + s.child.pid) + '\n', '']);
  ok(/^[0-9a-f]{32}$/.test(s.key), 'the key is 16 random bytes as hex');
  const base = '/' + s.key + '/';
  for (const name of ['after-review.html', 'before-review.html']) {
    const file = fs.readFileSync(path.join(pagesFolder, name), 'utf8');
    const r = await ask(s.port, base + name);
    same(name + ': 200, the file, and the four headers', [r.code, r.body === file, r.headers['content-type'], r.headers['cache-control'], r.headers['x-content-type-options'], r.headers['referrer-policy']],
      [200, true, 'text/html; charset=utf-8', 'no-store', 'nosniff', 'no-referrer']);
    const head = await ask(s.port, base + name, { method: 'HEAD' });
    same(name + ': HEAD is 200 with no body', [head.code, head.body, head.headers['content-length']], [200, '', String(Buffer.byteLength(file))]);
  }
  same('as localhost, and with a query such as ?lite', [(await ask(s.port, base + 'after-review.html', { host: 'localhost:' + s.port })).code, (await ask(s.port, base + 'after-review.html?lite')).code], [200, 200]);
  const no = [
    ['a wrong key', '/' + '0'.repeat(32) + '/after-review.html'], ['/', '/'], ['the folder', base], ['no key', '/after-review.html'],
    ['..', base + '../' + s.key + '/after-review.html'], ['.. with a file next to the pages', base + '../../review.json'], ['%2e%2e', base + '%2e%2e/review.json'],
    ['another file of the folder', base + 'other.txt'],
    ['a wrong Host', base + 'after-review.html', { host: 'example.com:' + s.port }], ['a Host with another port', base + 'after-review.html', { host: '127.0.0.1:1' }],
    ['a Host with no port', base + 'after-review.html', { host: '127.0.0.1' }],
    ['POST', base + 'after-review.html', { method: 'POST' }], ['PUT', base + 'before-review.html', { method: 'PUT' }]
  ];
  for (const [label, address, how] of no) {
    const r = await ask(s.port, address, how);
    same(label + ': 404 with no body', [r.code, r.body], [404, '']);
  }
  fs.writeFileSync(path.join(pagesFolder, 'after-review.html'), '<!doctype html>written again');
  same('a page is read at each request', (await ask(s.port, base + 'after-review.html')).body, '<!doctype html>written again');
  const others = ['127.0.0.2', '::1', ...Object.values(os.networkInterfaces()).flat().filter((a) => a && !a.internal && a.family === 'IPv4').map((a) => a.address)];
  const reached = [];
  for (const a of others) if (await reaches(a, s.port)) reached.push(a);
  ok(await reaches('127.0.0.1', s.port) && reached.length === 0, 'it listens on 127.0.0.1 and on no other address of the machine (' + others.length + ' tried) ' + J(reached));
  await stop(s);
} catch (e) { crashed(e); }

section('the server: over ssh, its end, and what it refuses to start with');
try {
  if (!pagesFolder) throw new Error('there are no pages to serve');
  const server = path.join(KIT, 'serve-ide.mjs');
  const r = start([server, pagesFolder], '10.0.0.5 51000 203.0.113.7 22', 5);
  await r.ready; await wait(300);
  same('with SSH_CONNECTION: two lines more, with the address of the server', r.out.split('\n').slice(3), [
    'You are on a remote machine. On your own computer run this line, leave it open, and then open the links there:',
    'ssh -N -L ' + r.port + ':127.0.0.1:' + r.port + ' ' + user + '@203.0.113.7', '']);
  await stop(r);

  const alone = start([server, pagesFolder, '--minutes', '0.05'], '', 3);   // three seconds
  await alone.ready;
  const first = await Promise.race([alone.ended, wait(12000).then(() => null)]);
  ok(first && first.code === 0 && first.at - alone.began >= 2900 && alone.out.includes('after 0.05 minutes without a visit'), 'with no visit it ends by itself after --minutes ' + J(first && [first.code, first.at - alone.began]));
  ok(alone.port && !(await reaches('127.0.0.1', alone.port)), '... and nothing listens on its port');

  const visited = start([server, pagesFolder, '--minutes', '0.05'], '', 3);
  await visited.ready; await wait(1800);
  const asked = Date.now();
  await ask(visited.port, '/' + visited.key + '/before-review.html');
  const last = await Promise.race([visited.ended, wait(12000).then(() => null)]);
  ok(last && last.code === 0 && last.at - asked >= 2900, 'a visit starts the time again ' + J(last && [last.code, last.at - asked]));

  const refuses = (label, args) => {
    const got = spawnSync(process.execPath, [server, ...args], { encoding: 'utf8', timeout: 20000 });
    ok(got.status === 1 && got.stdout === '' && /^serve-ide: [^\n]+\n$/.test(got.stderr), label + ': one line on the error output, exit code 1 ' + J([got.status, got.stderr]));
  };
  refuses('a folder that is not there', [path.join(TMP, 'nowhere')]);
  const half = folder({ 'after-review.html': 'x' });
  refuses('one of the two pages is missing', [half]);
  refuses('no folder', []);
  refuses('--minutes that is no number', [pagesFolder, '--minutes', 'soon']);
} catch (e) { crashed(e); }

section('the server with --detach: the command ends, and the server stays in a process of its own');
try {
  if (!pagesFolder) throw new Error('there are no pages to serve');
  const server = path.join(KIT, 'serve-ide.mjs');
  // the command line of a process, or '' when there is none
  const commandLine = (pid) => {
    if (process.platform === 'win32') return spawnSync('powershell', ['-NoProfile', '-Command', '(Get-CimInstance Win32_Process -Filter "ProcessId=' + pid + '").CommandLine'], { encoding: 'utf8', timeout: 30000 }).stdout || '';
    try { return fs.readFileSync('/proc/' + pid + '/cmdline', 'utf8').split('\0').join(' '); } catch (e) { return spawnSync('ps', ['-p', String(pid), '-o', 'command='], { encoding: 'utf8' }).stdout || ''; }
  };
  const detach = (args, ssh, at = server) => {
    const env = { ...process.env }; delete env.SSH_CONNECTION; if (ssh) env.SSH_CONNECTION = ssh;
    const began = Date.now(), r = spawnSync(process.execPath, [at, ...args, '--detach'], { encoding: 'utf8', timeout: 30000, env });
    const link = /http:\/\/127\.0\.0\.1:(\d+)\/([0-9a-f]{32})\/after-review\.html/.exec(r.stdout || ''), pid = /(?:kill |taskkill \/PID )(\d+)/.exec(r.stdout || '');
    return { code: r.status, out: r.stdout || '', err: r.stderr || '', took: Date.now() - began, port: link && +link[1], key: link && link[2], pid: pid && +pid[1] };
  };
  // stops the server whose number was printed, and only a process that serves this folder
  const stopIt = (pid) => { const line = commandLine(pid); if (line.includes('serve-ide.mjs') && line.includes(pagesFolder)) process.kill(pid); return line; };
  const gone = async (port) => { for (let i = 0; i < 40 && (await reaches('127.0.0.1', port)); i++) await wait(250); return !(await reaches('127.0.0.1', port)); };

  const d = detach([pagesFolder]);
  let line = '';
  try {
    ok(d.code === 0 && d.err === '' && d.took < 10000 && d.out.split('\n').length === 4 && !!d.pid, 'it ends within 10 seconds with the three lines, exit code 0 ' + J(d));
    const base = '/' + d.key + '/';
    same('both pages answer 200 after it ended', [(await ask(d.port, base + 'after-review.html')).code, (await ask(d.port, base + 'before-review.html')).code], [200, 200]);
    line = commandLine(d.pid);
    ok(line.includes('serve-ide.mjs') && line.includes(pagesFolder) && !line.includes('--detach'), 'the printed number is that of the server ' + J(line));
  } finally { if (d.pid) stopIt(d.pid); }
  ok(d.port && (await gone(d.port)), 'and the printed line stops it');

  const ssh = detach([pagesFolder], '10.0.0.5 51000 203.0.113.7 22');
  try { ok(ssh.code === 0 && ssh.out.split('\n').length === 6 && ssh.out.includes('ssh -N -L ' + ssh.port + ':127.0.0.1:' + ssh.port + ' ' + user + '@203.0.113.7\n'), 'over ssh, with the two lines more ' + J(ssh)); }
  finally { if (ssh.pid) stopIt(ssh.pid); }

  const short = detach([pagesFolder, '--minutes', '0.05']);
  try {
    ok(short.code === 0 && (await reaches('127.0.0.1', short.port)), 'with --minutes 0.05 it listens at first ' + J(short));
    await wait(3000);
    ok(await gone(short.port), '... and ends by itself');
  } finally { if (short.pid) stopIt(short.pid); }

  // the processes that serve a folder, where the system lists them
  const serving = (at) => fs.existsSync('/proc') ? fs.readdirSync('/proc').filter((x) => /^\d+$/.test(x) && +x !== process.pid && commandLine(+x).includes(at)) : [];
  const nowhere = path.join(TMP, 'nowhere'), no = detach([nowhere]);
  ok(no.code === 1 && no.out === '' && /^serve-ide: [^\n]+\n$/.test(no.err) && serving(nowhere).length === 0, 'a folder that is not there: one line, exit code 1, nothing left running ' + J([no.code, no.err, serving(nowhere)]));
  // a server that ends before it says anything, and one that says nothing
  for (const [label, instead] of [['the child ends first', 'process.exit(3);'], ['the child says nothing for 10 seconds', 'setInterval(() => {}, 1000); return;']]) {
    const at = path.join(folder({}), 'serve-ide.mjs');
    fs.writeFileSync(at, fs.readFileSync(server, 'utf8').replace("  server.listen(0, '127.0.0.1'", '  ' + instead + "\n  server.listen(0, '127.0.0.1'"), 'utf8');
    const got = detach([pagesFolder], '', at);
    const left = serving(at);
    left.forEach((pid) => process.kill(+pid));
    ok(got.code === 1 && got.out === '' && got.err === 'serve-ide: the server did not start.\n' && left.length === 0, label + ': one line, exit code 1, no child is left ' + J([got.code, got.out, got.err, left]));
  }
} catch (e) { crashed(e); }

console.log('\n' + passes + ' ok, ' + failures + ' failed');
console.log(failures ? failures + ' FAILURE(S)' : 'ALL PASSED');
process.exit(failures ? 1 : 0);
