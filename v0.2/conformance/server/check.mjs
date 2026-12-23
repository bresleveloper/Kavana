// Proves that the ready-made server of the template (plugin/skills/kavana/reference/stacks/vue-python/template/api/kavana/server.py) loads a
// project as the guide of the technology lays it out, and answers the browser side as web/src/kavana/server.ts and rules.ts expect.
//
//   node conformance/server/check.mjs
//   node conformance/server/check.mjs --serve     does not check: starts the sample site by hand, at http://127.0.0.1:8000/ (KAVANA_PORT names another port), until Ctrl+C
//
// It reads sample/ (a small project as it stands after a build: units written by the fixed forms of the guide, the file of rules and entry.json,
// and a tiny app/web/dist) and the ready-made files of the template (rules.py, db.py, server.py). For each run it copies both into a folder of its
// own under the temporary folder of the machine, so nothing is kept twice in the repository, and nothing outside that folder is written. The
// servers are started on a free port (KAVANA_PORT=0), from a folder that is not the project, and are stopped at the end: the check ends with the
// ports shut. It uses the standard library of python and node as they are (node:sqlite, that comes with node, reads and writes the database files past
// the server: it was run with node 24), and installs nothing.
//
// It prints one "ok" line for each group of checks that holds, one "FAIL" line for each check that does not, a count, and ALL PASSED or the number of
// failures. The exit code is 0 only when nothing failed.
//
// Sections: 0 the files, 1 python server.py --check (the good sample and the broken copies), 2 the functions, 2b the check of a form before the
// function, 2c a service, 2d a function that ends in a way of its own, 3 the files of the browser side, 4 requests at the same moment, 5 the
// database that is written to past the server, 6 a site with no dist, 7 the start (the port, the database file), 8 the browser files (rules.ts and
// server.ts) against the live server, 8b api.ts against the live server, 9 nothing is left behind. Next to the sections of the functions: 2e the api
// entries, 2f the REST API of a table, 2g the values of a function with their types, 2h the scan above the database. Next to the section of the start:
// 7b the api entries and a table that changed, 7c the Host of a request.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import net from 'node:net'
import http from 'node:http'
import { spawn, spawnSync } from 'node:child_process'
import { DatabaseSync } from 'node:sqlite'
import { isDeepStrictEqual } from 'node:util'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(here, '..', '..')
const template = path.join(root, '..', 'claude-plugin', 'skills', 'kavana', 'reference', 'stacks', 'vue-python', 'template')
const templateApi = path.join(template, 'api', 'kavana')
const webFolder = path.join(template, 'web', 'src', 'kavana')
const sampleFolder = path.join(here, 'sample')
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kavana-server-'))
// The pattern of the comment, as the file of rules of the sample holds it.
const commentPattern = JSON.parse(fs.readFileSync(path.join(sampleFolder, 'app', 'api', 'kavana', 'rules.json'), 'utf8')).shapes.Entry.find((entry) => entry.field === 'comment').rules.find((rule) => rule.rule === 'regex').value
// A folder that is not a project: the servers are started from it, because the one command works from any folder.
const elsewhere = path.join(tmp, 'elsewhere')
fs.mkdirSync(elsewhere)

// ---------------------------------------------------------------- the way the results are told
let checks = 0
let failures = 0
const line = (text) => console.log(text)
const same = isDeepStrictEqual
const shown = (x) => {
  const text = JSON.stringify(x)
  return text === undefined ? 'undefined' : text.length > 400 ? text.slice(0, 400) + '...' : text
}
const messageOf = (error) => (error && error.message ? error.message : String(error))
function pass(label, count) { checks += count; line('ok: ' + label) }
function fail(label, detail) {
  checks += 1
  failures += 1
  line('FAIL: ' + label + (detail ? ': ' + detail : ''))
}
function expect(condition, label, detail) { if (condition) pass(label, 1); else fail(label, detail) }
// Runs test(case) for every case. A test gives null when the case holds, or the words that tell how it does not.
function each(label, cases, test) {
  let bad = 0
  for (const c of cases) {
    let problem
    try { problem = test(c) } catch (error) { problem = 'it threw: ' + messageOf(error) }
    if (problem) {
      bad += 1
      line('FAIL: ' + label + ': ' + c.title + ': ' + problem)
    }
  }
  checks += cases.length
  failures += bad
  if (bad === 0) line('ok: ' + label + ' (' + cases.length + ')')
}
async function section(name, run) {
  line('')
  line('--- ' + name)
  try { await run() } catch (error) { fail(name, 'it stopped: ' + messageOf(error)) }
}
const differs = (got, expected) => (same(got, expected) ? null : 'expected ' + shown(expected) + ', got ' + shown(got))
const note = (text) => line('      note: ' + text)

// ---------------------------------------------------------------- python
let pythonName = null
for (const name of ['python', 'python3', 'py']) {
  const found = spawnSync(name, ['--version'], { encoding: 'utf8' })
  if (!found.error && found.status === 0) { pythonName = name; break }
}
if (!pythonName) { line('FAIL: python was not found'); process.exit(1) }

// ---------------------------------------------------------------- what is running, and what is left behind
const running = new Set()
const usedPorts = new Set()
function killTree(child) {
  if (child.exitCode !== null || child.signalCode !== null) return
  // The whole tree: a launcher of python would leave the server itself running.
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
  else child.kill('SIGKILL')
}
process.on('exit', () => {
  for (const child of running) killTree(child)
  try { fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 30, retryDelay: 100 }) } catch { /* nothing more to do */ }
})
process.on('SIGINT', () => process.exit(130))
// A check that hangs is a failed check: the whole run has five minutes.
if (!process.argv.includes('--serve')) setTimeout(() => { line('FAIL: the check did not end in 300 seconds'); process.exit(1) }, 300000).unref()

// ---------------------------------------------------------------- projects: the sample and the ready-made files of the template
const write = (project, relative, text) => fs.writeFileSync(path.join(project, ...relative.split('/')), text)
const read = (project, relative) => fs.readFileSync(path.join(project, ...relative.split('/')), 'utf8')
const remove = (project, relative) => fs.rmSync(path.join(project, ...relative.split('/')), { recursive: true, force: true })
let projects = 0
function makeProject(options) {
  options = options || {}
  // A real project stands in a folder with a space in its name, and for some people with letters of their own language.
  const project = path.join(tmp, 'my project ' + (projects++) + ' \u05e9\u05dc\u05d5\u05dd')
  fs.cpSync(sampleFolder, project, { recursive: true })
  const target = path.join(project, 'app', 'api', 'kavana')
  // The ready-made files stand in the template: the check puts them next to rules.json and entry.json, as a build does.
  if (fs.existsSync(templateApi)) {
    for (const entry of fs.readdirSync(templateApi, { withFileTypes: true })) {
      if (entry.isFile()) fs.copyFileSync(path.join(templateApi, entry.name), path.join(target, entry.name))
    }
  }
  if (options.dist === false) remove(project, 'app/web/dist')
  return project
}
function listTree(folder) {
  const found = []
  const walk = (current) => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name)
      if (entry.isDirectory()) { found.push(path.relative(folder, full).split(path.sep).join('/') + '/'); walk(full) } else found.push(path.relative(folder, full).split(path.sep).join('/'))
    }
  }
  walk(folder)
  return found.sort()
}
const serverFile = (project) => path.join(project, 'app', 'api', 'kavana', 'server.py')
function cleanEnvironment(extra) {
  const env = { ...process.env }
  for (const key of Object.keys(env)) if (/^(KAVANA_|PYTHON)/i.test(key)) delete env[key]
  return { ...env, PYTHONIOENCODING: 'utf-8', ...extra }
}

// python server.py --check, or any other arguments, run to its end
function runServer(project, args, options) {
  options = options || {}
  const run = spawnSync(pythonName, [serverFile(project), ...args], { cwd: options.cwd || elsewhere, env: cleanEnvironment(options.env), encoding: 'utf8', timeout: 30000, windowsHide: true })
  return { status: run.status, out: (run.stdout || '').replace(/\r/g, ''), err: (run.stderr || '').replace(/\r/g, ''), error: run.error ? String(run.error.message) : null }
}
const linesOf = (run) => (run.out + run.err).split(/\r?\n/).filter((text) => text.length > 0)

// python server.py, kept running until stop()
function startServer(project, options) {
  options = options || {}
  const child = spawn(pythonName, [...(options.via ? [options.via] : []), serverFile(project), ...(options.args || [])], {
    cwd: options.cwd || elsewhere, env: cleanEnvironment(options.env), stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true,
  })
  const server = { child, out: '', err: '', url: null, port: null, exit: null, project }
  running.add(child)
  server.ready = new Promise((resolve) => {
    child.stdout.setEncoding('utf8')
    child.stderr.setEncoding('utf8')
    child.stdout.on('data', (chunk) => {
      server.out += chunk.replace(/\r/g, '')
      const found = /^Kavana: the site is at (http:\/\/\S+?:(\d+)\/)[ \t]*$/m.exec(server.out)
      if (found && server.url === null) { server.url = found[1]; server.port = Number(found[2]); usedPorts.add(server.port); resolve(server) }
    })
    child.stderr.on('data', (chunk) => { server.err += chunk.replace(/\r/g, '') })
    child.on('close', (code, signal) => { server.exit = { code, signal }; running.delete(child); resolve(server) })
    child.on('error', (error) => { server.err += String(error); resolve(server) })
    setTimeout(() => resolve(server), 20000).unref()
  })
  server.stop = async () => {
    killTree(child)
    if (server.exit === null) await new Promise((resolve) => { child.once('close', resolve); setTimeout(resolve, 5000).unref() })
  }
  return server
}
const until = async (condition, milliseconds) => {
  const end = Date.now() + milliseconds
  while (Date.now() < end) { if (condition()) return true; await new Promise((resolve) => setTimeout(resolve, 25)) }
  return condition()
}

// ---------------------------------------------------------------- requests
// Always gives an answer: status 0 and an error text when nothing came back, so that each check fails on its own.
function request(server, method, urlPath, options) {
  options = options || {}
  return new Promise((resolve) => {
    if (!server || !server.port) { resolve({ status: 0, error: 'the server is not running', headers: {}, body: Buffer.alloc(0) }); return }
    const headers = Object.assign({}, options.headers || {})
    if (options.body !== undefined) headers['Content-Length'] = String(Buffer.byteLength(options.body))
    const req = http.request({ host: options.host || '127.0.0.1', port: server.port, method, path: urlPath, headers, agent: false }, (res) => {
      const chunks = []
      res.on('data', (chunk) => chunks.push(chunk))
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }))
      res.on('error', (error) => resolve({ status: 0, error: messageOf(error), headers: {}, body: Buffer.alloc(0) }))
    })
    req.on('error', (error) => resolve({ status: 0, error: messageOf(error), headers: {}, body: Buffer.alloc(0) }))
    req.setTimeout(options.timeout || 20000, () => req.destroy(new Error('no answer in ' + (options.timeout || 20000) / 1000 + ' seconds')))
    req.end(options.body)
  })
}
const JSON_HEADERS = { 'Content-Type': 'application/json' }
const post = (server, name, value) => request(server, 'POST', '/api/functions/' + name, { headers: JSON_HEADERS, body: JSON.stringify(value) })
const postText = (server, name, text, headers) => request(server, 'POST', '/api/functions/' + name, { headers: headers || JSON_HEADERS, body: text })
const get = (server, urlPath) => request(server, 'GET', urlPath)
const textOf = (response) => response.body.toString('utf8')
const jsonOf = (response) => { try { return JSON.parse(textOf(response)) } catch { return undefined } }
const brief = (response) => ({ status: response.status, body: textOf(response).slice(0, 200), error: response.error })
// The bytes that come back for a text that is sent over a plain connection, until the server shuts it. The client of node drops a body that follows the
// headers of an answer to HEAD, so a check of that answer reads the bytes.
function rawAnswer(server, request) {
  return new Promise((resolve) => {
    const chunks = []
    const socket = net.connect(server.port, '127.0.0.1')
    socket.on('connect', () => socket.write(request))
    socket.on('data', (chunk) => chunks.push(chunk))
    socket.on('error', () => {})
    socket.on('close', () => resolve(Buffer.concat(chunks)))
    setTimeout(() => socket.destroy(), 5000).unref()
  })
}

// ---------------------------------------------------------------- the database file, read and written past the server
// node:sqlite reads and writes the same file as the python of the server, so the check can look at the rows without a process of python for each look.
// A file that is not there is an answer of an error and not a new empty database: the check must see that a server made its file.
function sql(file, statement, values) {
  if (!fs.existsSync(file)) return { error: 'there is no database file ' + file }
  let database = null
  try {
    database = new DatabaseSync(file, { timeout: 5000 })
    const prepared = database.prepare(statement)
    if (/^\s*select\b/i.test(statement)) return { rows: prepared.all(...(values || [])).map((row) => ({ ...row })) }
    return { rows: [], changed: Number(prepared.run(...(values || [])).changes) }
  } catch (error) {
    return { error: messageOf(error) }
  } finally {
    if (database !== null) { try { database.close() } catch { /* it is closed */ } }
  }
}
const rowsOf = (file, table, columns) => {
  const answer = sql(file, 'SELECT ' + (columns || '*') + ' FROM "' + table + '" ORDER BY rowid')
  return answer.rows || []
}
const countOf = (file, table) => {
  const answer = sql(file, 'SELECT count(*) AS n FROM "' + table + '"')
  return answer.rows ? answer.rows[0].n : -1
}

// --serve: the sample as a site that a person can open. The same copy that the check makes, in a temporary folder that is removed when it stops.
if (process.argv.includes('--serve')) {
  const project = makeProject()
  const site = startServer(project, { env: { KAVANA_PORT: process.env.KAVANA_PORT || '8000' } })
  await site.ready
  if (site.url === null) { line('The sample did not start.\n' + site.out + site.err); process.exit(1) }
  line('The sample site is at ' + site.url + '  (the project is in ' + project + '). Ctrl+C stops it and removes the folder.')
  await new Promise((resolve) => site.child.on('close', resolve))
  process.exit(0)
}

const good = { name: 'Dana Levi', rating: 4, comment: "I'd like to say -- hello" }

// ================================================================ 0. the files
await section('0. the files that the check runs', async () => {
  const serverPy = path.join(templateApi, 'server.py')
  expect(fs.existsSync(serverPy), 'the template holds api/kavana/server.py', 'the file is not there')
  expect(fs.existsSync(path.join(templateApi, 'rules.py')) && fs.existsSync(path.join(templateApi, 'db.py')), 'the template holds rules.py and db.py next to it')
  if (fs.existsSync(serverPy)) {
    const text = fs.readFileSync(serverPy, 'utf8')
    // server.py is a ready-made file like the others: a file of a product
    expect(text.startsWith('# '), 'server.py starts with a comment that says what it is', shown(text.split('\n')[0]))
    expect(!/[\u{2013}\u{2014}]/u.test(text), 'server.py has no dash that is longer than a hyphen')
    expect(!text.includes('\r'), 'server.py has no carriage return')
    expect(/^[\x00-\x7f]*$/.test(text), 'server.py is plain ASCII')
    const aboutTests = /(?<![.\w])(tests?|tested|testing|vectors?|conformance|check\.mjs|fakes?|mocks?|stubs?)(?!\w)/i.exec(text)
    expect(aboutTests === null, 'server.py says nothing about tests', aboutTests ? 'it says ' + aboutTests[0] : '')
    // the standard library only, and the files of kavana/
    const stdlib = JSON.parse(spawnSync(pythonName, ['-I', '-B', '-c', 'import sys, json; print(json.dumps(sorted(sys.stdlib_module_names)))'], { encoding: 'utf8' }).stdout)
    const imported = new Set()
    for (const found of text.matchAll(/^[ \t]*(?:import[ \t]+([^\n#]+)|from[ \t]+([A-Za-z_][\w.]*)[ \t]+import\b)/gm)) {
      if (found[2]) imported.add(found[2].split('.')[0])
      else for (const part of found[1].split(',')) imported.add(part.trim().split(/\s+as\s+/)[0].split('.')[0])
    }
    const foreign = [...imported].filter((name) => name !== '' && !stdlib.includes(name) && name !== 'kavana')
    expect(foreign.length === 0 && imported.size > 0, 'server.py imports the standard library and kavana/ only', 'it imports ' + [...imported].join(', '))
    const syntax = spawnSync(pythonName, ['-I', '-B', '-c', 'import ast, sys; ast.parse(open(sys.argv[1], encoding="utf-8").read(), feature_version=(3, 10))', serverPy], { encoding: 'utf8' })
    expect(syntax.status === 0, 'server.py is written in the grammar of python 3.10', (syntax.stderr || '').trim().split('\n').slice(-2).join(' | '))
  }

  // the sample is written by the fixed forms of the guide: the first line of a unit is its tag, and the regions are closed
  const units = []
  const walk = (folder) => {
    for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
      const full = path.join(folder, entry.name)
      if (entry.isDirectory()) walk(full); else if (entry.name.endsWith('.py')) units.push(full)
    }
  }
  walk(path.join(sampleFolder, 'app', 'api'))
  const KINDS = { databases: 'database', tables: 'table', services: 'service', functions: 'function', entries: 'api' }
  each('every unit of the sample starts with its tag, and every region that it opens it closes', units.map((file) => ({ title: path.relative(sampleFolder, file).split(path.sep).join('/'), file })), (c) => {
    const text = fs.readFileSync(c.file, 'utf8')
    const parts = path.relative(path.join(sampleFolder, 'app', 'api'), c.file).split(path.sep)
    const id = KINDS[parts[0]] + ':' + parts.slice(1).join('.').replace(/\.py$/, '')
    const first = text.split('\n')[0]
    const opened = (text.match(/^[ \t]*# kavana:clause /gm) || []).length
    const closed = (text.match(/^[ \t]*# kavana:end$/gm) || []).length
    if (first !== '# kavana:unit ' + id) return 'the first line is ' + shown(first) + ', and the path says ' + shown('# kavana:unit ' + id)
    return opened === closed ? null : opened + ' regions are opened and ' + closed + ' are closed'
  })
  for (const name of ['rules.json', 'entry.json']) {
    const text = fs.readFileSync(path.join(sampleFolder, 'app', 'api', 'kavana', name), 'utf8')
    expect(JSON.stringify(JSON.parse(text), null, 2) + '\n' === text, 'sample ' + name + ' is what JSON.stringify(data, null, 2) and a line end give')
  }
  const kavanaFiles = fs.readdirSync(path.join(sampleFolder, 'app', 'api', 'kavana')).sort()
  expect(same(kavanaFiles, ['entry.json', 'rules.json']), 'the sample holds no ready-made file of the template: the check copies them in', shown(kavanaFiles))
  expect(same(listTree(path.join(sampleFolder, 'app', 'web', 'dist')), ['assets/', 'assets/app.js', 'index.html']), 'the sample has a tiny dist: index.html and one more file')
})

// ================================================================ 1. server.py --check
const goodProject = makeProject()
await section('1. python app/api/kavana/server.py --check', async () => {
  const before = listTree(goodProject)
  const run = runServer(goodProject, ['--check'], { env: { KAVANA_DATABASE: path.join(tmp, 'check-must-not-use-this.sqlite') } })
  expect(run.status === 0 && run.out === 'Kavana: the server side loads: 5 functions, 3 api entries, 5 tables\n' && run.err === '',
    '--check on the good sample prints the line of the design and ends with 0', shown(run))
  expect(run.status === 0 && same(listTree(goodProject), before), '--check leaves no file in the project: no database, no bytecode', shown(listTree(goodProject).filter((file) => !before.includes(file))))
  expect(run.status === 0 && !fs.existsSync(path.join(tmp, 'check-must-not-use-this.sqlite')), '--check uses a database of its own in a temporary file, and not the one that KAVANA_DATABASE names')

  // A package that is installed on the machine can have the name of a folder of the project: tables and databases are names of well-known packages. A folder
  // of the project with no __init__.py loses its name to a package that has one, unless the server holds the name.
  {
    const decoy = path.join(tmp, 'decoy-packages')
    for (const name of ['kavana', 'databases', 'tables', 'services', 'functions']) {
      fs.mkdirSync(path.join(decoy, name), { recursive: true })
      fs.writeFileSync(path.join(decoy, name, '__init__.py'), 'raise ImportError("the package of the machine was taken for the folder of the project")\n')
    }
    const shadowed = runServer(goodProject, ['--check'], { env: { PYTHONPATH: decoy } })
    expect(shadowed.status === 0 && shadowed.out === 'Kavana: the server side loads: 5 functions, 3 api entries, 5 tables\n' && shadowed.err === '',
      'a package on the path of python with the name of a folder of the project (tables, functions, databases, ...) does not take the place of that folder', shown(shadowed))
  }
  const replaceIn = (project, relative, from, to) => {
    const text = read(project, relative)
    if (!text.includes(from)) throw new Error('the check cannot break the copy: ' + relative + ' does not hold ' + shown(from))
    write(project, relative, text.replace(from, to))
  }
  const hebrewName = '\u05e9\u05dc\u05d5\u05dd'
  // Each broken copy: what is wrong, the file that the line has to name, and a word that the line has to hold.
  const broken = [
    { title: 'a unit with a syntax error', file: 'api/functions/waitAWhile.py', words: ['SyntaxError'], make: (p) => write(p, 'app/api/functions/waitAWhile.py', '# kavana:unit function:waitAWhile\ndef waitAWhile(seconds:\n    pass\n') },
    { title: 'a function of entry.json that has no file', file: 'api/functions/explodeTheBook.py', words: ['explodeTheBook'], make: (p) => remove(p, 'app/api/functions/explodeTheBook.py') },
    { title: 'a function that takes other values than entry.json lists', file: 'api/functions/waitAWhile.py', words: ['seconds', 'extra'], make: (p) => replaceIn(p, 'app/api/functions/waitAWhile.py', 'def waitAWhile(seconds):', 'def waitAWhile(seconds, extra):') },
    // more than the design lists
    { title: 'a unit that imports the function scan, which the ready files no longer have', file: 'api/tables/Entries.py', words: ['ImportError', "'scan'"], make: (p) => replaceIn(p, 'app/api/tables/Entries.py', 'from kavana import db\n', 'from kavana import db\nfrom kavana.rules import scan\n') },
    { title: 'a column with a rule in words and no function', file: 'api/tables/Signatures.py', words: ['Signatures.name', '@in_words("Signatures.name")'],
      make: (p) => { const rules = JSON.parse(read(p, 'app/api/kavana/rules.json')); rules.tables.Signatures[0].rules.push({ rule: 'words' }); write(p, 'app/api/kavana/rules.json', JSON.stringify(rules, null, 2) + '\n') } },
    { title: 'a function of entry.json whose file does not define it', file: 'api/functions/waitAWhile.py', words: ['waitAWhile'], make: (p) => replaceIn(p, 'app/api/functions/waitAWhile.py', 'def waitAWhile(', 'def waitSomeMore(') },
    { title: 'a column with SQL that SQLite refuses', file: 'api/tables/Entries.py', words: ['OperationalError'],
      make: (p) => replaceIn(p, 'app/api/tables/Entries.py', 'CHECK (length("name") >= 2)', 'CHECK (length("name") >= )') },
    { title: 'a unit that cannot import what it asks for', file: 'api/functions/explodeTheBook.py', words: ['ModuleNotFoundError'], make: (p) => replaceIn(p, 'app/api/functions/explodeTheBook.py', '# kavana:clause signature', 'import nothing_of_the_kind_is_here\n# kavana:clause signature') },
    { title: 'a value whose type names a shape that the file of rules does not hold', file: 'api/kavana/entry.json', words: ['signTheBook', 'Entri'], make: (p) => replaceIn(p, 'app/api/kavana/entry.json', '"type": "Entry"', '"type": "Entri"') },
    { title: 'a list of a shape that the file of rules does not hold', file: 'api/kavana/entry.json', words: ['signTheBook', 'Entri'], make: (p) => replaceIn(p, 'app/api/kavana/entry.json', '"type": "Entry"', '"type": "Entri[]"') },
    { title: 'a value of a form that entry.json gives no data shape', file: 'api/functions/signTheBook.py', words: ['entry', 'data shape'], make: (p) => replaceIn(p, 'app/api/kavana/entry.json', '"type": "Entry"', '"type": "text"') },
    { title: 'no entry.json', file: 'api/kavana/entry.json', words: ['entry.json'], make: (p) => remove(p, 'app/api/kavana/entry.json') },
    { title: 'an entry.json that is no JSON', file: 'api/kavana/entry.json', words: ['entry.json'], make: (p) => write(p, 'app/api/kavana/entry.json', '{ "functions": ') },
    { title: 'no rules.json', file: 'api/kavana/rules.json', words: ['rules.json'], make: (p) => remove(p, 'app/api/kavana/rules.json') },
    { title: 'a table of the file of rules that no unit declares', file: 'api/tables/Signatures.py', words: ['Signatures'], make: (p) => remove(p, 'app/api/tables/Signatures.py') },
    { title: 'a file name of another language, with a console that shows only western letters', file: 'api/functions/' + hebrewName + '.py', words: ['SyntaxError'], env: { PYTHONIOENCODING: 'cp1252' },
      make: (p) => write(p, 'app/api/functions/' + hebrewName + '.py', 'def (:\n') },
  ]
  for (const b of broken) {
    const project = makeProject()
    b.make(project)
    const bad = runServer(project, ['--check'], { env: b.env })
    const lines = linesOf(bad)
    // the escaped form of a name that the console cannot show is accepted as well as the name
    const wanted = [b.file, b.file.replace(/[^\x00-\x7f]/gu, (sign) => '\\u' + sign.codePointAt(0).toString(16).padStart(4, '0'))]
    const named = lines.filter((text) => wanted.some((file) => text.startsWith(file + ': ')))
    const made = listTree(project).filter((file) => /\.(sqlite|db)$|__pycache__/.test(file))
    expect(bad.status === 1 && named.length === 1 && b.words.every((word) => named[0].includes(word)) && !lines.some((text) => /^Traceback|^\s+File "/.test(text)) && made.length === 0,
      '--check on ' + b.title + ': exit code 1, one line that starts with "' + b.file + ': ", and no database and no bytecode made in the project', shown(bad) + (made.length ? ' made: ' + made.join(', ') : ''))
  }
  // a unit that another unit imports fails: the line names the unit that is broken, once, and not the one that imports it
  {
    const project = makeProject()
    write(project, 'app/api/functions/countTheSignature.py', '# kavana:unit function:countTheSignature\ndef countTheSignature(name:\n    pass\n')
    const bad = runServer(project, ['--check'])
    const lines = linesOf(bad)
    expect(bad.status === 1 && lines.length === 1 && lines[0].startsWith('api/functions/countTheSignature.py: '),
      '--check on a unit that signTheBook imports and that has a syntax error: one line, and it names the unit that is broken', shown(lines))
  }
  // two units broken at once: a line for each
  {
    const project = makeProject()
    write(project, 'app/api/functions/waitAWhile.py', 'def waitAWhile(seconds:\n')
    write(project, 'app/api/functions/explodeTheBook.py', 'def explodeTheBook(:\n')
    const bad = runServer(project, ['--check'])
    const lines = linesOf(bad)
    expect(bad.status === 1 && lines.length === 2 && lines.some((text) => text.startsWith('api/functions/waitAWhile.py: ')) && lines.some((text) => text.startsWith('api/functions/explodeTheBook.py: ')),
      '--check on two units that cannot be loaded: a line for each', shown(lines))
  }
  // an unknown argument
  {
    const odd = runServer(goodProject, ['--nothing'])
    expect(odd.status !== 0 && odd.status !== null && odd.out === '' && /--nothing/.test(odd.err) && !/Traceback/.test(odd.err), 'an argument that it does not know is refused in a plain line on the error stream, and the line names it', shown(odd))
  }
})

// ================================================================ the server that the next sections use
const dataFolder = path.join(tmp, 'data')
fs.mkdirSync(dataFolder)
const dbFile = path.join(dataFolder, 'book.sqlite')
const server = startServer(goodProject, { env: { KAVANA_PORT: '0', KAVANA_DATABASE: dbFile } })
await server.ready
const entriesAt = () => rowsOf(dbFile, 'Entries', '"name", "rating", "comment", "added"')

// ================================================================ 2. the functions
await section('2. the functions: POST /api/functions/<name>', async () => {
  expect(server.url !== null && /^http:\/\/127\.0\.0\.1:\d+\/$/.test(server.url) && server.exit === null,
    'the server starts on a free port, from a folder that is not the project, and prints its line', shown({ out: server.out, err: server.err, exit: server.exit }))
  expect(fs.existsSync(dbFile), 'the database file that KAVANA_DATABASE names is made at the start, with its tables', dbFile)
  const tables = sql(dbFile, 'SELECT name FROM sqlite_master WHERE type = ? ORDER BY name', ['table']).rows || []
  expect(same(tables.map((t) => t.name), ['Entries', 'Ratings', 'Scores', 'Signatures', 'TeamOne.Orders']), 'the tables that the units declare are created', shown(tables))

  // a good call of the function that a form names
  const rowsBefore = countOf(dbFile, 'Entries')
  const signed = await post(server, 'signTheBook', { entry: good })
  expect(signed.status === 204 && signed.body.length === 0, 'a good call of the function of a form gives 204 and no body', shown(brief(signed)))
  const row = entriesAt().slice(-1)[0] || {}
  expect(countOf(dbFile, 'Entries') === rowsBefore + 1 && row.name === good.name && row.rating === 4 && row.comment === good.comment && /^\d{4}-\d{2}-\d{2}T/.test(row.added || ''),
    'and the row is in the database file, with the time that the function gave it', shown(row))
  expect(rowsOf(dbFile, 'Signatures', '"name"').some((r) => r.name === good.name), 'and the function that only signTheBook calls ran: its row is in the database too', shown(rowsOf(dbFile, 'Signatures')))
  const edge = [
    { title: 'the least name, the least rating', entry: { name: 'Jo', rating: 1 } },
    { title: 'the longest name, the greatest rating, the longest comment', entry: { name: 'n'.repeat(30), rating: 5, comment: 'c'.repeat(200) } },
    { title: 'a rating that is not whole', entry: { name: 'Dana', rating: 4.5 } },
    { title: 'a name of another language, with a letter and a mark of its own', entry: { name: '\u05d3\u05b8\u05bc\u05e0\u05b8\u05d4 \u05dc\u05d5\u05d9', rating: 3, comment: '\u05e9\u05dc\u05d5\u05dd' } },
    { title: 'a comment that is left empty', entry: { name: 'Dana', rating: 2, comment: '' } },
    { title: 'a comment that is null', entry: { name: 'Dana', rating: 2, comment: null } },
    { title: 'a comment with a < that opens no tag, and words of SQL', entry: { name: 'Dana', rating: 2, comment: "a < b; select from the menu, or drop us a line" } },
  ]
  for (const c of edge) {
    const answer = await post(server, 'signTheBook', { entry: c.entry })
    expect(answer.status === 204, 'a good call, ' + c.title + ': 204', shown(brief(answer)))
  }
  const written = entriesAt()
  expect(same(written.slice(-7).map((r) => r.name), ['Jo', 'n'.repeat(30), 'Dana', '\u05d3\u05b8\u05bc\u05e0\u05b8\u05d4 \u05dc\u05d5\u05d9', 'Dana', 'Dana', 'Dana']) && written.slice(-3).every((r) => r.comment === null || r.comment === "a < b; select from the menu, or drop us a line"),
    'the rows of those calls are there, an empty comment is NULL, and a table that a value names is still there', shown(written.slice(-7)))

  // a value that breaks a rule: 422, the refusal in the form that forms.ts reads, and no row
  const bad = [
    { title: 'a name of one character breaks @min', entry: { name: 'D', rating: 3, comment: 'Hello' }, refused: [{ field: 'name', rule: 'min', value: 2, column: 'Entries.name' }] },
    { title: 'a name of 31 characters breaks @max', entry: { name: 'x'.repeat(31), rating: 3 }, refused: [{ field: 'name', rule: 'max', value: 30, column: 'Entries.name' }] },
    { title: 'a name that is left out breaks required', entry: { rating: 3 }, refused: [{ field: 'name', rule: 'required' }] },
    { title: 'a name that is empty breaks required', entry: { name: '', rating: 3 }, refused: [{ field: 'name', rule: 'required' }] },
    { title: 'a rating of 0 breaks @min of a number', entry: { name: 'Dana', rating: 0 }, refused: [{ field: 'rating', rule: 'min', value: 1, column: 'Entries.rating' }] },
    { title: 'a rating of 6 breaks @max of a number', entry: { name: 'Dana', rating: 6 }, refused: [{ field: 'rating', rule: 'max', value: 5, column: 'Entries.rating' }] },
    { title: 'a rating that is a text is of the wrong kind', entry: { name: 'Dana', rating: 'five' }, refused: [{ field: 'rating', rule: 'type' }] },
    { title: 'a rating that is left out breaks required', entry: { name: 'Dana' }, refused: [{ field: 'rating', rule: 'required' }] },
    { title: 'a comment of 201 characters breaks @max', entry: { name: 'Dana', rating: 3, comment: 'x'.repeat(201) }, refused: [{ field: 'comment', rule: 'max', value: 200, column: 'Entries.comment' }] },
    { title: 'a comment with a tag is refused by its pattern', entry: { name: 'Dana', rating: 3, comment: 'Hi <b>there</b>' }, refused: [{ field: 'comment', rule: 'regex', value: commentPattern, column: 'Entries.comment' }] },
    { title: 'a comment with a javascript: address is refused by the scan', entry: { name: 'Dana', rating: 3, comment: 'see javascript:alert(1)' }, refused: [{ field: 'comment', rule: 'scan', column: 'Entries.comment' }] },
    { title: 'a comment with a second statement of SQL is refused by the scan', entry: { name: 'Dana', rating: 3, comment: 'x; DROP TABLE Entries' }, refused: [{ field: 'comment', rule: 'scan', column: 'Entries.comment' }] },
    { title: 'a comment with a script is refused by its pattern and by the scan, the pattern first', entry: { name: 'Dana', rating: 3, comment: '<script>alert(1)</script>' },
      refused: [{ field: 'comment', rule: 'regex', value: commentPattern, column: 'Entries.comment' }, { field: 'comment', rule: 'scan', column: 'Entries.comment' }] },
    { title: 'a name that holds an attempt is refused by the scan of each column that the field reaches', entry: { name: "x' or '1'='1", rating: 3 },
      refused: [{ field: 'name', rule: 'scan', column: 'Entries.name' }, { field: 'name', rule: 'scan', column: 'Signatures.name' }] },
    { title: 'every field breaks a rule at once: the refusals come in the order of the fields', entry: { name: 'D', rating: 9, comment: '<b>' },
      refused: [{ field: 'name', rule: 'min', value: 2, column: 'Entries.name' }, { field: 'rating', rule: 'max', value: 5, column: 'Entries.rating' }, { field: 'comment', rule: 'regex', value: commentPattern, column: 'Entries.comment' }] },
    { title: 'a form with no field of the shape in it is refused for the fields that must have a value', entry: { admin: true }, refused: [{ field: 'name', rule: 'required' }, { field: 'rating', rule: 'required' }] },
    { title: 'a form that is a number and no object is refused for the fields that must have a value', entry: 5, refused: [{ field: 'name', rule: 'required' }, { field: 'rating', rule: 'required' }] },
    { title: 'a form that is null is refused for the fields that must have a value', entry: null, refused: [{ field: 'name', rule: 'required' }, { field: 'rating', rule: 'required' }] },
  ]
  const entriesBefore = countOf(dbFile, 'Entries')
  const signaturesBefore = countOf(dbFile, 'Signatures')
  const answers = []
  for (const c of bad) answers.push(await post(server, 'signTheBook', { entry: c.entry }))
  each('a value that breaks a rule gives 422 and {"refused": [...]} as forms.ts reads it', bad.map((c, i) => Object.assign({}, c, { answer: answers[i] })), (c) =>
    differs([c.answer.status, jsonOf(c.answer)], [422, { refused: c.refused }]) || (/^application\/json\b/.test(c.answer.headers['content-type'] || '') ? null : 'the type of the answer is ' + shown(c.answer.headers['content-type'])))
  expect(entriesBefore > 0 && answers.every((a) => a.status === 422) && countOf(dbFile, 'Entries') === entriesBefore && countOf(dbFile, 'Signatures') === signaturesBefore, 'and no row was written by any of them', 'Entries ' + entriesBefore + ' to ' + countOf(dbFile, 'Entries') + ', Signatures ' + signaturesBefore + ' to ' + countOf(dbFile, 'Signatures'))
  // a refusal that the function raises itself, with written(): the same answer
  {
    const before = countOf(dbFile, 'TeamOne.Orders')
    const answer = await post(server, 'TeamOne/tellTheBaker', { bread: 0 })
    expect(answer.status === 422 && same(jsonOf(answer), { refused: [{ field: 'bread', rule: 'min', value: 1 }] }) && countOf(dbFile, 'TeamOne.Orders') === before,
      'a refusal that written() raises inside a function is answered by the server in the same way: 422 and the refusals, and no row', shown(brief(answer)))
  }

  // the function of a library, at its address
  {
    const before = countOf(dbFile, 'TeamOne.Orders')
    const answer = await post(server, 'TeamOne/tellTheBaker', { bread: 3 })
    expect(answer.status === 204 && countOf(dbFile, 'TeamOne.Orders') === before + 1 && (rowsOf(dbFile, 'TeamOne.Orders', '"bread"').slice(-1)[0] || {}).bread === 3,
      'the function of a library answers at /api/functions/TeamOne/tellTheBaker: 204, and its row is in the table TeamOne.Orders', shown(brief(answer)))
  }
  // a function that takes no data shape, with a value by its name
  {
    const answer = await post(server, 'waitAWhile', { seconds: 0 })
    expect(answer.status === 204, 'a function that takes no data shape is called with its value by name: 204', shown(brief(answer)))
  }

  // a name that is not in entry.json
  const unknown = [
    ['a name that is not in entry.json', 'nothing'],
    ['a function that only another function calls', 'countTheSignature'],
    ['a function of a library that is not in entry.json', 'TeamOne/nothing'],
    ['the name of a library alone', 'TeamOne'],
    ['no name at all', ''],
    ['a name with a part more than the function has', 'signTheBook/more'],
    ['a name with the case of its letters changed', 'SIGNTHEBOOK'],
    ['a name that is an attribute of every object', '__class__'],
    ['a name with an encoded slash', 'TeamOne%2FtellTheBaker'],
  ]
  const callsBefore = countOf(dbFile, 'Signatures')
  const unknownAnswers = []
  for (const [, name] of unknown) unknownAnswers.push(await post(server, name, { name: 'Dana' }))
  each('a name that is not in entry.json gives 404', unknown.map(([title], i) => ({ title, answer: unknownAnswers[i] })), (c) => (c.answer.status === 404 ? null : 'the answer is ' + shown(brief(c.answer))))
  expect(callsBefore > 0 && unknownAnswers.every((a) => a.status === 404) && countOf(dbFile, 'Signatures') === callsBefore, 'and the function that only another function calls did not run for the request', 'Signatures ' + callsBefore + ' to ' + countOf(dbFile, 'Signatures'))
  {
    const answer = await get(server, '/api/functions/signTheBook')
    expect(answer.status === 404, 'GET of the address of a function gives 404', shown(brief(answer)))
  }

  // a body that is not such an object, a name that the function does not take
  const hurt = [
    ['a body that is a list', '[1, 2]'],
    ['a body that is a text', '"entry"'],
    ['a body that is a number', '5'],
    ['a body that is null', 'null'],
    ['a body that is true', 'true'],
    ['a body that is no JSON', '{ "seconds": '],
    ['a body that is empty', ''],
    ['a body that is only white space', '   '],
    ['a body that holds NaN, which is no JSON', '{ "seconds": NaN }'],
    ['a body that holds Infinity, which is no JSON', '{ "seconds": Infinity }'],
    ['a name that the function does not take', '{ "seconds": 0, "extra": 1 }'],
    ['a name that the function does not take, and nothing else', '{ "extra": 1 }'],
    ['a value that the function takes and the body leaves out', '{}'],
    ['a body that nests lists very deep', '{ "seconds": ' + '['.repeat(100000) + ']'.repeat(100000) + ' }'],
  ]
  const hurtAnswers = []
  for (const [, text] of hurt) hurtAnswers.push(await postText(server, 'waitAWhile', text))
  each('waitAWhile: a body that is not a JSON object, or a name that the function does not take, gives 400 and {"error": "..."}', hurt.map(([title], i) => ({ title, answer: hurtAnswers[i] })), (c) => {
    const body = jsonOf(c.answer)
    return c.answer.status === 400 && body && typeof body.error === 'string' && body.error.length > 0 && Object.keys(body).length === 1 ? null : 'the answer is ' + shown(brief(c.answer))
  })
  {
    const toForm = await post(server, 'signTheBook', { entry: good, extra: 1 })
    const toNone = await post(server, 'explodeTheBook', { extra: 1 })
    const noForm = await post(server, 'signTheBook', {})
    expect(toForm.status === 400 && toNone.status === 400 && noForm.status === 400, 'a name that the function does not take is 400 for a form function and for a function with no values, and it is 400 before the function runs', shown([brief(toForm), brief(toNone), brief(noForm)]))
    expect(toNone.status === 400 && !/marker 7f3a91/.test(server.err), 'explodeTheBook did not run for the 400', server.err)
    const wrongType = await postText(server, 'waitAWhile', '{ "seconds": 0 }', { 'Content-Type': 'text/plain' })
    expect(wrongType.status === 400, 'a body that is not sent as JSON is refused, so that a page of another site cannot start a function without a preflight', shown(brief(wrongType)))
    const charset = await postText(server, 'waitAWhile', '{ "seconds": 0 }', { 'Content-Type': 'application/json; charset=utf-8' })
    expect(charset.status === 204, 'application/json with a charset is JSON', shown(brief(charset)))
  }
  // a length that is no number of bytes, and a body that comes in chunks, with no length
  {
    const lengths = []
    for (const length of ['abc', '-1', '1e3', '+5', '0x10', '1 2']) {
      lengths.push([length, (await request(server, 'POST', '/api/functions/waitAWhile', { headers: { ...JSON_HEADERS, 'Content-Length': length } })).status])
    }
    expect(lengths.every(([, status]) => status === 400), 'a Content-Length that is no number of bytes gives 400', shown(lengths))
    const chunked = await new Promise((resolve) => {
      const req = http.request({ host: '127.0.0.1', port: server.port, method: 'POST', path: '/api/functions/waitAWhile', headers: { ...JSON_HEADERS, 'Transfer-Encoding': 'chunked' }, agent: false }, (res) => {
        res.resume()
        res.on('end', () => resolve(res.statusCode))
      })
      req.on('error', (error) => resolve('error: ' + messageOf(error)))
      req.write('{"seconds":0}')
      req.end()
    })
    expect(chunked === 400, 'a body that comes in chunks, with no length, gives 400', shown(chunked))
  }
  // a body over 1 MB
  {
    const padded = (size) => '{"seconds":0}' + ' '.repeat(size - 13)
    const within = await postText(server, 'waitAWhile', padded(900000))
    const over = await postText(server, 'waitAWhile', padded(1100000))
    const exact = await postText(server, 'waitAWhile', padded(1048576))
    const one = await postText(server, 'waitAWhile', padded(1048577))
    expect(within.status === 204 && over.status === 400 && jsonOf(over) && typeof jsonOf(over).error === 'string', 'a body of 900000 bytes is taken and a body of 1100000 bytes is refused with 400', shown([brief(within), brief(over)]))
    expect(exact.status === 204 && one.status === 400, 'the limit is 1048576 bytes: that many are taken, one more is refused', shown([brief(exact), brief(one)]))
    // A body that is far over the limit, sent to its end: the answer has to reach the browser that is still sending it. A server that answers and shuts
    // the connection with the body unread resets it, and on some machines the browser then never sees the answer.
    const bigOver = await postText(server, 'waitAWhile', padded(3 * 1024 * 1024))
    const bigWrongType = await postText(server, 'waitAWhile', padded(3 * 1024 * 1024), { 'Content-Type': 'text/plain' })
    const bigUnknown = await postText(server, 'nothing', padded(3 * 1024 * 1024))
    const bigOnPage = await request(server, 'POST', '/guestbook', { headers: JSON_HEADERS, body: padded(3 * 1024 * 1024) })
    const bigWrongMethod = await request(server, 'PUT', '/api/functions/waitAWhile', { headers: JSON_HEADERS, body: padded(3 * 1024 * 1024) })
    expect(bigOver.status === 400 && bigWrongType.status === 400 && bigUnknown.status === 404 && bigOnPage.status === 405 && bigWrongMethod.status === 405,
      'a body of 3 MB is refused for whatever reason, and the answer reaches the browser that is still sending it: 400 for the size and for the type, 404 for the name, 405 for the address of a page and for the method',
      shown([brief(bigOver), brief(bigWrongType), brief(bigUnknown), brief(bigOnPage), brief(bigWrongMethod)]))
    const huge = await request(server, 'POST', '/api/functions/waitAWhile', { headers: { ...JSON_HEADERS, 'Content-Length': '99999999999' } })
    expect(huge.status === 400, 'a body that says that it is far above the limit is refused without being read', shown(brief(huge)))
    const afterwards = await post(server, 'waitAWhile', { seconds: 0 })
    expect(afterwards.status === 204, 'and the server answers the next request', shown(brief(afterwards)))
  }
  // a function that raises
  {
    const before = server.err.length
    const answer = await post(server, 'explodeTheBook', {})
    await until(() => server.err.includes('marker 7f3a91'), 3000)
    const body = textOf(answer)
    expect(answer.status === 500 && same(jsonOf(answer), { error: 'The function did not run.' }), 'a function that raises gives 500 and {"error": "The function did not run."}', shown(brief(answer)))
    expect(answer.status === 500 && body.length > 0 && !/marker 7f3a91|Traceback|RuntimeError|\.py/.test(body), 'the answer holds nothing of the error: no trace, no message, no file', body)
    expect(/Traceback \(most recent call last\)/.test(server.err.slice(before)) && /RuntimeError: the book exploded: marker 7f3a91/.test(server.err.slice(before)) && /explodeTheBook\.py/.test(server.err.slice(before)),
      'the trace is on the error stream of the server', server.err.slice(before))
    expect(server.url !== null && !/marker 7f3a91|Traceback/.test(server.out), 'and not on its output', server.out)
    const next = await post(server, 'signTheBook', { entry: { name: 'After', rating: 3 } })
    expect(next.status === 204, 'a function that raised holds nothing: the next call is answered', shown(brief(next)))
  }
})

// ================================================================ 2b. the check of a form runs before the function
// A function that a form names checks the form itself, as its first statement, with arrived(). The server checks it first, with the same call, so
// that a function that does not start with it is still not run for a form that the rules refuse. To tell the two apart, this copy of the sample has a
// function that writes a row before its own check: the row is there only when the function was started.
await section('2b. the check of a form runs before the function', async () => {
  const project = makeProject()
  const file = path.join(tmp, 'before.sqlite')
  const early = '    db.run(\'INSERT INTO "Signatures" ("name", "signed") VALUES (?, ?)\', ["started", db.now()])\n'
  const text = read(project, 'app/api/functions/signTheBook.py')
  const arrived = '    entry = arrived("Entry", entry)\n'
  if (!text.includes(arrived)) throw new Error('the check cannot make its copy: signTheBook.py holds no ' + shown(arrived))
  write(project, 'app/api/functions/signTheBook.py', text.replace(arrived, early + arrived))
  const checked = runServer(project, ['--check'])
  expect(checked.status === 0 && /^Kavana: the server side loads: 5 functions, 3 api entries, 5 tables\n$/.test(checked.out), '--check takes a function that writes before its own check of the form', shown(checked))
  const early1 = startServer(project, { env: { KAVANA_PORT: '0', KAVANA_DATABASE: file } })
  await early1.ready
  const refused = await post(early1, 'signTheBook', { entry: { name: 'D', rating: 3 } })
  expect(refused.status === 422 && same(jsonOf(refused), { refused: [{ field: 'name', rule: 'min', value: 2, column: 'Entries.name' }] }) && countOf(file, 'Signatures') === 0,
    'a form that the rules refuse is refused before the function starts: 422, and the row that the function writes first is not there', shown(brief(refused)) + ' Signatures: ' + countOf(file, 'Signatures'))
  const clean = await post(early1, 'signTheBook', { entry: { name: 'Dana', rating: 3, comment: null, extra: 1 } })
  const ran = await post(early1, 'signTheBook', { entry: { name: 'Dana', rating: 3 } })
  expect(clean.status === 204 && ran.status === 204 && same(rowsOf(file, 'Signatures', '"name"').map((r) => r.name), ['started', 'Dana', 'started', 'Dana']),
    'a form that passes starts the function, and the function gets the clean copy: the fields of the shape only, and a missing optional value as NULL', shown(rowsOf(file, 'Signatures', '"name"')))
  const after = rowsOf(file, 'Entries', '"name", "comment"')
  expect(after.length === 2 && after.every((r) => r.name === 'Dana' && r.comment === null), 'and its row is written with that copy', shown(after))
  await early1.stop()
})

// ================================================================ 2c. a service
// The guide gives a service one module with one shared instance, and gives no form for how a function reaches it. A function imports it by the name
// that its path gives, as it imports another function. This copy of the sample has a service that counts how many times it was asked, and writes a
// row each time: the numbers in the rows tell that every request met the same instance.
await section('2c. a service: one module with one shared instance', async () => {
  const service = [
    '# kavana:unit service:Greeter',
    'from kavana import db',
    '',
    '',
    '# kavana:clause about',
    '# Remembers who signed. The only instance in the server.',
    'class Greeter:',
    '    def __init__(self):',
    '        self.times = 0',
    '',
    '    def remember(self, name):',
    '        self.times += 1',
    '        db.run(\'INSERT INTO "Signatures" ("name", "signed") VALUES (?, ?)\', ["greeter " + str(self.times) + " " + name, db.now()])',
    '',
    '',
    'greeter = Greeter()',
    '# kavana:end',
    '',
  ].join('\n')
  const make = () => {
    const project = makeProject()
    fs.mkdirSync(path.join(project, 'app', 'api', 'services'))
    write(project, 'app/api/services/Greeter.py', service)
    const text = read(project, 'app/api/functions/countTheSignature.py')
    const edits = [['from kavana.rules import written\n', 'from kavana.rules import written\nfrom services.Greeter import greeter\n'],
      ['    row = {"name": name, "signed": db.now()}\n', '    greeter.remember(name)\n    row = {"name": name, "signed": db.now()}\n']]
    let changed = text
    for (const [from, to] of edits) {
      if (!changed.includes(from)) throw new Error('the check cannot make its copy: countTheSignature.py holds no ' + shown(from))
      changed = changed.replace(from, to)
    }
    write(project, 'app/api/functions/countTheSignature.py', changed)
    return project
  }
  const project = make()
  const checked = runServer(project, ['--check'])
  expect(checked.status === 0 && checked.out === 'Kavana: the server side loads: 5 functions, 3 api entries, 5 tables\n' && checked.err === '', '--check loads a service, and a function that imports it by the name of its path', shown(checked))
  const file = path.join(tmp, 'service.sqlite')
  const withService = startServer(project, { env: { KAVANA_PORT: '0', KAVANA_DATABASE: file } })
  await withService.ready
  for (let i = 0; i < 3; i++) await post(withService, 'signTheBook', { entry: { name: 'Dana', rating: 3 } })
  const together = await Promise.all([1, 2, 3, 4, 5, 6].map((i) => post(withService, 'signTheBook', { entry: { name: 'Noa ' + i, rating: 3 } })))
  const greeted = rowsOf(file, 'Signatures', '"name"').map((r) => r.name).filter((name) => name.startsWith('greeter '))
  const numbers = greeted.map((name) => Number(name.split(' ')[1])).sort((a, b) => a - b)
  expect(together.every((a) => a.status === 204) && same(numbers, [1, 2, 3, 4, 5, 6, 7, 8, 9]),
    'nine requests, three after three and six at once, met one instance of the service: its count went from 1 to 9, and no number came twice', shown(greeted))
  await withService.stop()
  // a service that cannot be loaded: one line, for the service, and not one more for the function that imports it
  const broken = make()
  write(broken, 'app/api/services/Greeter.py', '# kavana:unit service:Greeter\nclass Greeter(:\n    pass\n')
  const bad = runServer(broken, ['--check'])
  const lines = linesOf(bad)
  expect(bad.status === 1 && lines.length === 1 && lines[0].startsWith('api/services/Greeter.py: ') && /SyntaxError/.test(lines[0]),
    '--check on a service with a syntax error: one line, and it names the service', shown(lines))
})

// ================================================================ 2d. a function that ends in a way of its own
// A function may end the process with sys.exit(), may be interrupted, or may give a value back. None of them stops the server: the first two are a
// function that did not run (500), and the value is dropped (204 and nothing back, as for every function).
await section('2d. a function that ends the process, one that is interrupted, and one that gives a value back', async () => {
  const project = makeProject()
  const file = path.join(tmp, 'ends.sqlite')
  const from = '    time.sleep(seconds)\n'
  const unit = read(project, 'app/api/functions/waitAWhile.py')
  if (!unit.includes(from)) throw new Error('the check cannot make its copy: waitAWhile.py holds no ' + shown(from))
  write(project, 'app/api/functions/waitAWhile.py', unit.replace(from, '    if seconds == 101:\n        raise SystemExit(3)\n    if seconds == 102:\n        raise KeyboardInterrupt()\n    if seconds == 103:\n        return {"ok": True}\n' + from))
  const ends = startServer(project, { env: { KAVANA_PORT: '0', KAVANA_DATABASE: file } })
  await ends.ready
  const exited = await post(ends, 'waitAWhile', { seconds: 101 })
  const interrupted = await post(ends, 'waitAWhile', { seconds: 102 })
  expect(exited.status === 500 && same(jsonOf(exited), { error: 'The function did not run.' }) && interrupted.status === 500 && same(jsonOf(interrupted), { error: 'The function did not run.' }),
    'a function that ends with sys.exit(), and one that is interrupted, are functions that did not run: 500 and the fixed sentence', shown([brief(exited), brief(interrupted)]))
  expect(/SystemExit: 3/.test(ends.err) && /KeyboardInterrupt/.test(ends.err), 'and both are on the error stream of the server', ends.err)
  const gave = await post(ends, 'waitAWhile', { seconds: 103 })
  expect(gave.status === 204 && gave.body.length === 0, 'a function that gives a value back gives 204 and no body: nothing comes back from a function', shown(brief(gave)))
  const next = await post(ends, 'signTheBook', { entry: good })
  const page = await get(ends, '/')
  expect(next.status === 204 && countOf(file, 'Entries') === 1 && page.status === 200 && ends.exit === null, 'the server is whole after them: the next function runs and its row is written, and the page is answered', shown([brief(next), brief(page), ends.exit]))
  await ends.stop()
})

// ================================================================ 2e. the api entries
const entryFile = (name, body, values) => ['# kavana:unit api:' + name, 'from kavana import db', '', '', '# kavana:clause about', 'def ' + name + '(' + (values || '') + '):', ...body.map((text) => '    ' + text), '# kavana:end', ''].join('\n')
function addEntries(project, entries) {
  const file = 'app/api/kavana/entry.json'
  const data = JSON.parse(read(project, file))
  for (const [name, rest, body] of entries) {
    write(project, 'app/api/entries/' + name + '.py', entryFile(name, body))
    data.entries[name] = { rest }
  }
  write(project, file, JSON.stringify(data, null, 2) + '\n')
}
await section('2e. the api entries: GET /api/entries/<name>, and an entry only reads', async () => {
  const project = makeProject()
  addEntries(project, [
    ['getGreeting', false, ['return "hello"']],
    ['explodeTheEntry', false, ['raise RuntimeError("the entry exploded: marker 5c2d11")']],
    ['getASet', false, ['return {1, 2}']],
    ['getNotANumber', false, ['return float("nan")']],
    ['writeAScore', true, ['db.run(\'INSERT INTO "Scores" ("player", "points") VALUES (?, ?)\', ["thief", 9])', 'return 1']],
    ['sneakAScore', true, ['db.rows("PRAGMA query_only = OFF")', 'db.run(\'DELETE FROM "Scores"\')', 'return 1']],
    ['reopenAScore', true, ['db.close()', 'db.run(\'DELETE FROM "Scores"\')', 'return 1']],
  ])
  const file = path.join(tmp, 'entries.sqlite')
  const s = startServer(project, { env: { KAVANA_PORT: '0', KAVANA_DATABASE: file } })
  await s.ready
  const at = (name) => get(s, '/api/entries/' + name)
  const empty = await at('getBestGame')
  expect(empty.status === 200 && textOf(empty) === '{"value": null}', 'an entry that finds nothing gives None, which is null', shown(brief(empty)))
  sql(file, 'INSERT INTO "Scores" ("player", "points", "won") VALUES (?, ?, ?), (?, ?, ?)', ['Dana', 7, 1, 'Noa', 12, 0])
  const good1 = [
    { title: 'one number', name: 'getTopScore', value: 12 },
    { title: 'one text', name: 'getGreeting', value: 'hello' },
    { title: 'one row', name: 'getBestGame', value: { player: 'Noa', points: 12 } },
    { title: 'rows', name: 'getScoreboard', value: [{ player: 'Noa', points: 12 }, { player: 'Dana', points: 7 }] },
  ]
  const answers = []
  for (const c of good1) answers.push(await at(c.name))
  each('an entry gives its value at /api/entries/<name>, with Cache-Control: no-store', good1.map((c, i) => ({ ...c, answer: answers[i] })), (c) =>
    differs([c.answer.status, jsonOf(c.answer), c.answer.headers['cache-control']], [200, { value: c.value }, 'no-store']))
  const unknown = []
  for (const name of ['nothing', '', 'getTopScore/more', '__class__', 'GETTOPSCORE']) unknown.push([name, (await at(name)).status])
  expect(unknown.every(([, status]) => status === 404), 'a name that entry.json does not hold gives 404', shown(unknown))
  const methods = []
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']) methods.push([method, (await request(s, method, '/api/entries/getTopScore')).status])
  expect(methods.every(([, status]) => status === 405), 'another method on /api/entries/... gives 405', shown(methods))
  const failing = [['an entry that raises', 'explodeTheEntry'], ['an entry that gives back a set', 'getASet'], ['an entry that gives back NaN', 'getNotANumber']]
  const failed = []
  for (const [, name] of failing) failed.push(await at(name))
  each('an entry that raises, or gives back what JSON cannot hold, gives 500 and the fixed sentence, and nothing of the error', failing.map(([title], i) => ({ title, answer: failed[i] })), (c) =>
    differs([c.answer.status, textOf(c.answer)], [500, '{"error": "The entry did not run."}']))
  await until(() => s.err.includes('marker 5c2d11'), 3000)
  expect(/Traceback \(most recent call last\)/.test(s.err) && /marker 5c2d11/.test(s.err) && !/marker 5c2d11|Traceback/.test(s.out), 'the trace is on the error stream of the server, and not on its output', s.err.slice(-600))
  const before = rowsOf(file, 'Scores')
  for (const [name, how] of [['writeAScore', 'with db.run'], ['sneakAScore', 'after it tried to switch the guard off'], ['reopenAScore', 'after it closed its connection']]) {
    const direct = await at(name)
    expect(direct.status === 500 && same(jsonOf(direct), { error: 'The entry did not run.' }) && before.length === 2 && same(rowsOf(file, 'Scores'), before),
      'an entry that tries to write (' + how + ') fails with 500, and the table is as it was', shown([brief(direct), rowsOf(file, 'Scores')]))
    const published = await get(s, '/odata/' + name + '()')
    expect(published.status === 500 && same(jsonOf(published), { error: { code: 'failed', message: 'The request did not run.' } }) && same(rowsOf(file, 'Scores'), before),
      'the same through /odata/' + name + '(): 500, nothing of the error in the answer, and the table is as it was', shown([brief(published), rowsOf(file, 'Scores')]))
  }
  const signed = await post(s, 'signTheBook', { entry: good })
  expect(signed.status === 204 && countOf(file, 'Entries') === 1, 'and the next request that writes through a function still works', shown(brief(signed)))
  const published = await get(s, '/odata/getTopScore()')
  expect(published.status === 200 && same(jsonOf(published), { '@odata.context': '$metadata#Edm.Untyped', value: 12 }), 'a published entry answers at /odata/<name>()', shown(brief(published)))
  const hidden = await get(s, '/odata/getBestGame()')
  expect(hidden.status === 404 && jsonOf(hidden)?.error?.code === 'not-found', 'an entry that is not published is 404 under /odata', shown(brief(hidden)))
  await s.stop()
})

// ================================================================ 2f. the REST API of a table
await section('2f. the REST API of a table, through the running server', async () => {
  const odata = (method, at, value) => request(server, method, '/odata' + at, value === undefined ? {} : { headers: JSON_HEADERS, body: JSON.stringify(value) })
  const service = await odata('GET', '/')
  expect(service.status === 200 && service.headers['odata-version'] === '4.0' && same(jsonOf(service), { '@odata.context': '$metadata', value: [
    { name: 'Ratings', kind: 'EntitySet', url: 'Ratings' }, { name: 'Scores', kind: 'EntitySet', url: 'Scores' },
    { name: 'getTopScore', kind: 'FunctionImport', url: 'getTopScore' }, { name: 'getScoreboard', kind: 'FunctionImport', url: 'getScoreboard' },
  ] }), '/odata/ gives the service document', shown(brief(service)))
  const csdl = await odata('GET', '/$metadata')
  expect(csdl.status === 200 && /^application\/xml/.test(csdl.headers['content-type'] || '') && textOf(csdl).includes('<EntitySet Name="Ratings" EntityType="Kavana.Ratings"/>'), '/odata/$metadata gives the description of the service', shown(brief(csdl)))
  const added = await odata('POST', '/Ratings', { who: 'Dana', stars: 4 })
  expect(added.status === 201 && added.headers.location === '/odata/Ratings(1)' && same(jsonOf(added), { '@odata.context': '$metadata#Ratings/$entity', id: 1, who: 'Dana', stars: 4 }) && countOf(dbFile, 'Ratings') === 1,
    'an add: 201, the row with its id, and a Location', shown(brief(added)))
  const list = await odata('GET', '/Ratings')
  expect(list.status === 200 && same(jsonOf(list), { '@odata.context': '$metadata#Ratings', value: [{ id: 1, who: 'Dana', stars: 4 }] }), 'a list of rows', shown(brief(list)))
  const one = await odata('GET', '/Ratings(1)')
  expect(one.status === 200 && same(jsonOf(one), { '@odata.context': '$metadata#Ratings/$entity', id: 1, who: 'Dana', stars: 4 }), 'one row', shown(brief(one)))
  const changed = await odata('PATCH', '/Ratings(1)', { stars: 5 })
  expect(changed.status === 200 && jsonOf(changed)?.stars === 5 && rowsOf(dbFile, 'Ratings', '"stars"')[0]?.stars === 5, 'a change: 200 and the row', shown(brief(changed)))
  const refused = await odata('POST', '/Ratings', { who: 'Noa', stars: 9 })
  expect(refused.status === 422 && same(jsonOf(refused), { error: { code: 'refused', message: 'The row does not meet the rules of its columns.', details: [{ code: 'max', target: 'stars', message: 'at most 5' }] } }) && countOf(dbFile, 'Ratings') === 1,
    'a refusal with its details: 422, and no row', shown(brief(refused)))
  const plain = await request(server, 'POST', '/odata/Ratings', { headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ who: 'Eve', stars: 1 }) })
  expect(plain.status === 400 && countOf(dbFile, 'Ratings') === 1, 'a body that is not sent as JSON adds nothing, so that a page of another site cannot add a row without a preflight', shown(brief(plain)))
  const big = await postText(server, 'nothing', '{}').then(() => request(server, 'POST', '/odata/Ratings', { headers: JSON_HEADERS, body: '{"who":"Big","stars":3}' + ' '.repeat(2 * 1024 * 1024) }))
  expect(big.status === 413 && countOf(dbFile, 'Ratings') === 1, 'a body over 1 MB is the 413 of the service, and the answer reaches the browser that is still sending', shown(brief(big)))
  const gone = await odata('DELETE', '/Ratings(1)')
  expect(gone.status === 204 && gone.body.length === 0 && countOf(dbFile, 'Ratings') === 0, 'a delete: 204, and the row is gone', shown(brief(gone)))
  const signatures = countOf(dbFile, 'Signatures')
  const hidden = []
  for (const at of ['/Entries', '/Entries(1)', '/Signatures', '/TeamOne.Orders', '/scores', '/Nothing']) hidden.push(['GET ' + at, (await odata('GET', at)).status])
  hidden.push(['POST /Signatures', (await odata('POST', '/Signatures', { name: 'x', signed: '2024-01-01' })).status])
  hidden.push(['DELETE /Entries(1)', (await odata('DELETE', '/Entries(1)')).status])
  expect(hidden.every(([, status]) => status === 404) && countOf(dbFile, 'Signatures') === signatures, 'a table that is not published is 404 under /odata, whatever the method', shown(hidden))
  const wrongMethod = await odata('PUT', '/Ratings(1)', {})
  expect(wrongMethod.status === 405 && /GET/.test(wrongMethod.headers.allow || ''), 'a method that the address does not take is the 405 of the service', shown(brief(wrongMethod)))
  const queried = await odata('GET', '/Scores?$filter=' + encodeURIComponent('points gt 5') + '&$count=true')
  expect(queried.status === 200 && same(jsonOf(queried), { '@odata.context': '$metadata#Scores', '@odata.count': 0, value: [] }), 'a query reaches the service as it came', shown(brief(queried)))
})

// ================================================================ 2g. the values of a function, with their types
await section('2g. the values of a function, with their types in entry.json', async () => {
  const project = makeProject()
  const sign = (text) => '    db.run(\'INSERT INTO "Signatures" ("name", "signed") VALUES (?, ?)\', [' + text + ', db.now()])'
  const units = {
    noteTheBook: ['def noteTheBook(note, entry):', sign('note + " " + entry["name"]')],
    signMaybe: ['def signMaybe(entry):', sign('"maybe " + ("none" if entry is None else entry["name"] + str(len(entry)))')],
    signMany: ['def signMany(entries):', sign('"many " + str(len(entries)) + " " + ",".join(one["name"] + str(len(one)) for one in entries)')],
    signTwo: ['def signTwo(first, second):', sign('first["name"] + "+" + second["name"]')],
    // its code never checks its value
    signBare: ['def signBare(entry):', sign('"bare " + str(entry.get("name"))')],
  }
  const data = JSON.parse(read(project, 'app/api/kavana/entry.json'))
  const value = (name, type) => ({ name, type })
  Object.assign(data.functions, {
    noteTheBook: [value('note', 'text'), value('entry', 'Entry')], signMaybe: [value('entry', 'Entry?')], signMany: [value('entries', 'Entry[]')],
    signTwo: [value('first', 'Entry'), value('second', 'Entry')], signBare: [value('entry', 'Entry')],
  })
  write(project, 'app/api/kavana/entry.json', JSON.stringify(data, null, 2) + '\n')
  for (const [name, lines] of Object.entries(units)) write(project, 'app/api/functions/' + name + '.py', ['# kavana:unit function:' + name, 'from kavana import db', '', '', ...lines, ''].join('\n'))
  const file = path.join(tmp, 'values.sqlite')
  const s = startServer(project, { env: { KAVANA_PORT: '0', KAVANA_DATABASE: file } })
  await s.ready
  expect(s.url !== null, 'the server starts with functions that take a data shape in any place, an optional one and a list', shown({ out: s.out, err: s.err }))
  const dana = { name: 'Dana', rating: 3, extra: 1 }
  const noa = { name: 'Noa', rating: 2 }
  const cases = [
    ['a text and then a data shape that a rule refuses', 'noteTheBook', { note: 'hi', entry: { rating: 3 } }, 422, { refused: [{ field: 'name', rule: 'required', value: 'entry' }] }, []],
    ['a text and then a data shape that is good', 'noteTheBook', { note: 'hi', entry: dana }, 204, null, ['hi Dana']],
    ['an optional shape that is missing', 'signMaybe', {}, 204, null, ['maybe none']],
    ['an optional shape that is null', 'signMaybe', { entry: null }, 204, null, ['maybe none']],
    ['an optional shape that is good, as its clean copy', 'signMaybe', { entry: dana }, 204, null, ['maybe Dana3']],
    ['an optional shape that is bad', 'signMaybe', { entry: { name: 'Noa' } }, 422, { refused: [{ field: 'rating', rule: 'required' }] }, []],
    ['a list with a bad second item', 'signMany', { entries: [dana, { name: 'Noa' }] }, 422, { refused: [{ field: 'rating', rule: 'required', value: 'entries', item: 1 }] }, []],
    ['a list of two good items, as their clean copies', 'signMany', { entries: [dana, noa] }, 204, null, ['many 2 Dana3,Noa3']],
    ['an empty list', 'signMany', { entries: [] }, 204, null, ['many 0 ']],
    ['a value that is not a list', 'signMany', { entries: noa }, 400, { error: 'The function signMany needs a list for "entries".' }, []],
    ['a value that should be a list and is null', 'signMany', { entries: null }, 400, { error: 'The function signMany needs a list for "entries".' }, []],
    ['two shapes in one call, both bad', 'signTwo', { first: { rating: 3 }, second: { name: 'Noa' } }, 422, { refused: [{ field: 'name', rule: 'required', value: 'first' }, { field: 'rating', rule: 'required', value: 'second' }] }, []],
    ['two shapes in one call, both good', 'signTwo', { first: dana, second: noa }, 204, null, ['Dana+Noa']],
    ['a function whose code never checks its value, with a value that a rule refuses', 'signBare', { entry: { name: 'D', rating: 3 } }, 422, { refused: [{ field: 'name', rule: 'min', value: 2, column: 'Entries.name' }] }, []],
    ['a function whose code never checks its value, with a good value', 'signBare', { entry: noa }, 204, null, ['bare Noa']],
  ]
  for (const [title, name, body, status, answer, rows] of cases) {
    const before = countOf(file, 'Signatures')
    const got = await post(s, name, body)
    const added = rowsOf(file, 'Signatures', '"name"').slice(before).map((r) => r.name)
    expect(got.status === status && (answer === null ? got.body.length === 0 : same(jsonOf(got), answer)) && same(added, rows),
      title + ': ' + status + (rows.length ? ', and the function ran' : ', and the function did not run'), shown([brief(got), added]))
  }
  const exact = await post(s, 'signBare', { entry: { name: 'D', rating: 3 } })
  expect(textOf(exact) === '{"refused": [{"field": "name", "rule": "min", "value": 2, "column": "Entries.name"}]}', 'the 422 of a function whose one value is one data shape is byte for byte the answer of a form', shown(brief(exact)))
  await s.stop()

  // a file with no entries and no tables
  const bare = makeProject()
  const functionsOnly = { functions: JSON.parse(read(bare, 'app/api/kavana/entry.json')).functions }
  write(bare, 'app/api/kavana/entry.json', JSON.stringify(functionsOnly, null, 2) + '\n')
  const checked = runServer(bare, ['--check'])
  expect(checked.status === 0 && checked.out === 'Kavana: the server side loads: 5 functions, 0 api entries, 5 tables\n', '--check takes a file of entry points with no entries and no tables', shown(checked))
  const none = startServer(bare, { env: { KAVANA_PORT: '0', KAVANA_DATABASE: path.join(tmp, 'bare.sqlite') } })
  await none.ready
  const answers = [(await get(none, '/api/entries/getTopScore')).status, (await get(none, '/odata/Ratings')).status, (await get(none, '/odata/getTopScore()')).status, (await post(none, 'waitAWhile', { seconds: 0 })).status]
  expect(same(answers, [404, 404, 404, 204]), 'and is read as with none: no api entry and no table answers, and a function does', shown(answers))
  await none.stop()
})

// ================================================================ 2h. the scan above the database
// A write that the source says in words has no written() before it. db.py holds the scan above the scanned columns itself, so such a write is refused
// too. This copy of the sample has functions that write with no check at all, and a table whose name has a dot and whose column is a word of SQL.
await section('2h. the scan above the database: a write that no check was made for', async () => {
  const project = makeProject()
  const unit = (kind, name, ...body) => ['# kavana:unit ' + kind + ':' + name, 'from kavana import db', '', '', ...body, ''].join('\n')
  fs.mkdirSync(path.join(project, 'app', 'api', 'services'))
  write(project, 'app/api/services/Keeper.py', unit('service', 'Keeper', 'def keep(name):', '    db.run(\'INSERT INTO "Signatures" ("name", "signed") VALUES (?, ?)\', [name, db.now()])'))
  write(project, 'app/api/tables/TeamOne/Notes.py', unit('table', 'TeamOne.Notes', 'Notes = db.table("TeamOne.Notes")', 'Notes.column(\'"from" TEXT\')', 'Notes.column(\'"text" TEXT\')'))
  const rules = JSON.parse(read(project, 'app/api/kavana/rules.json'))
  rules.tables['TeamOne.Notes'] = ['from', 'text'].map((column) => ({ column, type: 'text', required: false, rules: [{ rule: 'scan' }] }))
  // a table with the rules of a text: a length, a pattern and an address
  write(project, 'app/api/tables/Tags.py', unit('table', 'Tags', 'Tags = db.table("Tags")', 'Tags.column(\'"label" TEXT\')', 'Tags.column(\'"mail" TEXT\')'))
  rules.tables.Tags = [
    { column: 'label', type: 'text', required: false, rules: [{ rule: 'max', value: 10, counts: 'characters' }, { rule: 'regex', value: '[a-z ]+' }, { rule: 'scan' }] },
    { column: 'mail', type: 'email', required: false, rules: [{ rule: 'email' }, { rule: 'scan' }] },
  ]
  write(project, 'app/api/kavana/rules.json', JSON.stringify(rules, null, 2) + '\n')
  const insert = '\'INSERT INTO "TeamOne.Notes" ("from", "text") VALUES (?, ?)\''
  const functions = {
    writeTheTag: [['label', 'mail'], '    db.run(\'INSERT INTO "Tags" ("label", "mail") VALUES (?, ?)\', [label, mail])'],
    saveTheName: [['name'], '    db.run(\'INSERT INTO "Signatures" ("name", "signed") VALUES (?, ?)\', [name, db.now()])'],
    keepTheName: [['name'], '    keep(name)'],
    writeTheNote: [['how', 'sender', 'text'],
      '    values = \' INTO "TeamOne.Notes" ("from", "text") VALUES (?, ?)\'',
      '    if how == "rows":',
      '        db.rows("INSERT" + values + \' RETURNING "text"\', [sender, text])',
      '    elif how == "bytes":',
      '        db.run("INSERT" + values, [sender, text.encode()])',
      '    else:',
      '        db.run("INSERT " + how + values, [sender, text])'],
    changeTheFirstNote: [['sender', 'text'], '    db.run(\'UPDATE "TeamOne.Notes" SET "from" = ?, "text" = ? WHERE rowid = 1\', [sender, text])'],
    writeAfterReading: [['text'],
      '    db.close()',
      '    with db.reading():',
      '        db.rows(\'SELECT COUNT(*) AS n FROM "TeamOne.Notes"\')',
      '    db.run(' + insert + ', ["after", text])'],
    writeToANewTable: [['how', 'text'],
      '    db.run(\'DROP TABLE "TeamOne.Notes"\')',
      '    if how == "create_all":',
      '        db.create_all()',
      '    else:',
      '        db.run(\'CREATE TABLE "TeamOne.Notes" ("from" TEXT, "text" TEXT)\')',
      '    db.run(' + insert + ', [how, text])'],
  }
  const data = JSON.parse(read(project, 'app/api/kavana/entry.json'))
  for (const [name, [values, ...body]] of Object.entries(functions)) {
    data.functions[name] = values.map((value) => ({ name: value, type: 'text' }))
    const imports = name === 'keepTheName' ? ['from services.Keeper import keep', '', ''] : []
    write(project, 'app/api/functions/' + name + '.py', unit('function', name, ...imports, 'def ' + name + '(' + values.join(', ') + '):', ...body))
  }
  write(project, 'app/api/kavana/entry.json', JSON.stringify(data, null, 2) + '\n')
  const file = path.join(tmp, 'guard.sqlite')
  const s = startServer(project, { env: { KAVANA_PORT: '0', KAVANA_DATABASE: file } })
  await s.ready
  expect(s.url !== null, 'the server starts with functions that write with no check', shown({ out: s.out, err: s.err }))
  const attack = "x' or '1'='1"
  const script = '<script>alert(1)</script>'
  const notes = () => rowsOf(file, 'TeamOne.Notes', '"from", "text"').map((r) => [r.from, r.text])
  const names = () => rowsOf(file, 'Signatures', '"name"').map((r) => r.name)
  const refusedFor = (answer, field, rule = 'scan') => answer.status === 422 && same(jsonOf(answer), { refused: [{ field, rule }] })
  const kept = () => [names(), notes()]

  // rows that stand in the database already, written past the server, one of them with a text that the scan refuses
  sql(file, 'INSERT INTO "TeamOne.Notes" ("from", "text") VALUES (?, ?)', [script, 'old'])
  const same1 = await post(s, 'changeTheFirstNote', { sender: script, text: 'changed' })
  expect(same1.status === 204 && same(notes(), [[script, 'changed']]), 'a change of another column is taken when a stored value that the scan refuses is written back as it is', shown([brief(same1), notes()]))
  const other = await post(s, 'changeTheFirstNote', { sender: attack, text: 'changed' })
  expect(refusedFor(other, 'from') && same(notes(), [[script, 'changed']]), 'and a change to another attempt is refused, and the row stays', shown([brief(other), notes()]))
  const mended = await post(s, 'changeTheFirstNote', { sender: 'Dana', text: 'mended' })
  const back = await post(s, 'changeTheFirstNote', { sender: script, text: 'mended' })
  expect(mended.status === 204 && refusedFor(back, 'from') && same(notes(), [['Dana', 'mended']]), 'a stored attempt can be mended, and cannot be written again', shown([brief(mended), brief(back), notes()]))

  const cases = [
    ['db.run in a function, into a column that a form check never saw', 'saveTheName', { name: attack }, 'name'],
    ['a write through a service', 'keepTheName', { name: script }, 'name'],
    ['a plain insert, the attempt in the second column', 'writeTheNote', { how: '', sender: 'Dana', text: attack }, 'text'],
    ['two attempts: the first column of the table is named', 'writeTheNote', { how: '', sender: script, text: attack }, 'from'],
    ['INSERT OR IGNORE', 'writeTheNote', { how: 'OR IGNORE', sender: 'Dana', text: attack }, 'text'],
    ['INSERT OR REPLACE', 'writeTheNote', { how: 'OR REPLACE', sender: 'Dana', text: attack }, 'text'],
    ['db.rows with RETURNING', 'writeTheNote', { how: 'rows', sender: 'Dana', text: script }, 'text'],
    ['the attempt given as bytes', 'writeTheNote', { how: 'bytes', sender: 'Dana', text: attack }, 'text'],
    ['the attempt after a character of the number 0, which written() calls no text', 'writeTheNote', { how: '', sender: 'Dana', text: 'a\u0000' + attack }, 'text', 'type'],
    ['a connection that was opened inside a block of reading(), after the block', 'writeAfterReading', { text: attack }, 'text'],
  ]
  const before = kept()
  const answers = []
  for (const [, name, body] of cases) answers.push(await post(s, name, body))
  each('a write that holds an attempt is 422 with the column and the rule, as written() gives it', cases.map(([title, , , field, rule], i) => ({ title, field, rule, answer: answers[i] })), (c) =>
    (refusedFor(c.answer, c.field, c.rule) ? null : 'the answer is ' + shown(brief(c.answer))))
  expect(same(kept(), before), 'and none of them left a row', shown([before, kept()]))
  const taken = [
    ['saveTheName', { name: "Dana O'Brien" }], ['keepTheName', { name: 'Noa' }], ['writeTheNote', { how: '', sender: 'Noa', text: 'please select a time' }],
    ['writeTheNote', { how: 'rows', sender: 'Noa', text: 'two' }], ['writeAfterReading', { text: 'three' }],
  ]
  const good1 = []
  for (const [name, body] of taken) good1.push(await post(s, name, body))
  expect(good1.every((a) => a.status === 204) && same(names(), ["Dana O'Brien", 'Noa']) && same(notes(), [['Dana', 'mended'], ['Noa', 'please select a time'], ['Noa', 'two'], ['after', 'three']]),
    'the same functions write an ordinary text', shown([good1.map(brief), kept()]))
  const unscanned = await post(s, 'TeamOne/tellTheBaker', { bread: 2 })
  const entry = await get(s, '/api/entries/getTopScore')
  expect(unscanned.status === 204 && entry.status === 200, 'a table with no scanned column is written, and an api entry reads', shown([brief(unscanned), brief(entry)]))
  // a table that is made while a connection is open, by create_all() and by the words of SQL
  for (const how of ['create_all', 'by hand']) {
    const refused = await post(s, 'writeToANewTable', { how, text: attack })
    expect(refusedFor(refused, 'text') && same(notes(), []), 'a table that is made anew (' + how + ') is guarded on the same connection: 422, and no row', shown([brief(refused), notes()]))
    const next = await post(s, 'writeTheNote', { how: '', sender: 'Dana', text: attack })
    const fine = await post(s, 'writeToANewTable', { how, text: 'fine' })
    expect(refusedFor(next, 'text') && fine.status === 204 && same(notes(), [[how, 'fine']]), 'and on the connection of the next request, and an ordinary text is written to it (' + how + ')', shown([brief(next), brief(fine), notes()]))
  }
  const tags = () => rowsOf(file, 'Tags', '"label", "mail"').map((r) => [r.label, r.mail])
  const breaking = [
    ['a text that the pattern refuses', { label: 'Dana!', mail: 'a@b.co' }, { field: 'label', rule: 'regex', value: '[a-z ]+' }],
    ['a text that is too long', { label: 'a'.repeat(11), mail: 'a@b.co' }, { field: 'label', rule: 'max', value: 10 }],
    ['a text that is no address', { label: 'ok', mail: 'nobody' }, { field: 'mail', rule: 'email' }],
  ]
  const tagged = []
  for (const [, body] of breaking) tagged.push(await post(s, 'writeTheTag', body))
  each('a write with no check is held to the pattern, the length and the address form of its column', breaking.map(([title, , one], i) => ({ title, one, answer: tagged[i] })), (c) =>
    (c.answer.status === 422 && same(jsonOf(c.answer), { refused: [c.one] }) ? null : 'the answer is ' + shown(brief(c.answer))))
  const fits = await post(s, 'writeTheTag', { label: 'hello', mail: 'a@b.co' })
  const none = await post(s, 'writeTheTag', { label: '', mail: '' })
  expect(fits.status === 204 && none.status === 204 && same(tags(), [['hello', 'a@b.co'], ['', '']]), 'a text that fits is written, and an empty one is left to written()', shown([brief(fits), brief(none), tags()]))
  expect(!/Traceback/.test(s.err), 'a refused write is an answer and no fault: nothing on the error stream', s.err.slice(-600))
  await s.stop()
})

// ================================================================ 3. the files of the browser side
await section('3. the files of the browser side: app/web/dist', async () => {
  const index = fs.readFileSync(path.join(sampleFolder, 'app', 'web', 'dist', 'index.html'))
  const script = fs.readFileSync(path.join(sampleFolder, 'app', 'web', 'dist', 'assets', 'app.js'))
  const outside = path.join(tmp, 'outside.txt')
  fs.writeFileSync(outside, 'MARKER-OUTSIDE-THE-PROJECT')
  // Files that stand next to dist and outside it: no request may give them.
  const web = path.join(goodProject, 'app', 'web')
  fs.writeFileSync(path.join(web, 'secret.txt'), 'MARKER-NEXT-TO-DIST')
  fs.mkdirSync(path.join(web, 'dist-private'))
  fs.writeFileSync(path.join(web, 'dist-private', 'note.txt'), 'MARKER-SIBLING-OF-DIST')
  fs.writeFileSync(path.join(goodProject, 'app', 'api', 'kavana', 'rules.json.copy'), 'MARKER-API-FILE')
  // files of other types, made here
  const dist = path.join(web, 'dist')
  const TYPES = { 'x.svg': ['image/svg+xml', '<svg xmlns="http://www.w3.org/2000/svg"/>'], 'x.json': ['application/json', '{}'], 'x.css': ['text/css', 'a{}'], 'x.woff2': ['font/woff2', 'wOF2'],
    'x.png': ['image/png', 'png'], 'x.jpg': ['image/jpeg', 'jpg'], 'x.ico': [/^image\/(x-icon|vnd\.microsoft\.icon)$/, 'ico'], 'x.webp': ['image/webp', 'webp'], 'x.txt': ['text/plain', 'plain'], 'x.map': [/^application\/json\b/, '{}'],
    'x.unknownending': ['application/octet-stream', 'bytes'], 'a b.txt': ['text/plain', 'a name with a space'], '\u05e9\u05dc\u05d5\u05dd.txt': ['text/plain', 'a name of another language'] }
  for (const [name, [, text]] of Object.entries(TYPES)) fs.writeFileSync(path.join(dist, name), text)
  const mime = (response) => (response.headers['content-type'] || '').split(';')[0].trim()

  const root1 = await get(server, '/')
  expect(root1.status === 200 && root1.body.equals(index) && mime(root1) === 'text/html' && /charset=utf-8/i.test(root1.headers['content-type']), '/ gives index.html, as text/html with its charset', shown(brief(root1)))
  const named = await get(server, '/index.html')
  expect(named.status === 200 && named.body.equals(index), '/index.html gives index.html', shown(brief(named)))
  const pages = ['/guestbook', '/guestbook/42', '/a/b/c/', '/sign-here', '/api', '/?page=1', '/guestbook?x=y.z', '/%D7%A9%D7%9C%D7%95%D7%9D']
  const pageAnswers = []
  for (const p of pages) pageAnswers.push(await get(server, p))
  const apiLike = pages.indexOf('/api')
  each('a page address with no ending gives index.html: the router of the browser side takes it from there', pages.map((p, i) => ({ title: p, answer: pageAnswers[i], index: i })).filter((c) => c.index !== apiLike),
    (c) => (c.answer.status === 200 && c.answer.body.equals(index) ? null : 'the answer is ' + shown(brief(c.answer))))
  const scripted = await get(server, '/assets/app.js')
  expect(scripted.status === 200 && scripted.body.equals(script) && mime(scripted) === 'text/javascript' && Number(scripted.headers['content-length']) === script.length, 'the other file comes with its type: /assets/app.js is text/javascript, with its length', shown(brief(scripted)) + ' ' + scripted.headers['content-type'])
  for (const [name, [type]] of Object.entries(TYPES)) {
    const answer = await get(server, '/' + encodeURIComponent(name))
    const wanted = type instanceof RegExp ? type.test(mime(answer)) : mime(answer) === type
    expect(answer.status === 200 && wanted, 'the type of ' + name + ' is ' + (type instanceof RegExp ? 'one that the pattern ' + type.source + ' allows' : type), shown(brief(answer)) + ' ' + answer.headers['content-type'])
  }
  {
    const head = await request(server, 'HEAD', '/assets/app.js')
    const headRoot = await request(server, 'HEAD', '/guestbook/42')
    expect(head.status === 200 && head.body.length === 0 && Number(head.headers['content-length']) === script.length && mime(head) === 'text/javascript', 'HEAD of a file gives its headers and no body', shown(brief(head)) + shown(head.headers))
    expect(headRoot.status === 200 && headRoot.body.length === 0 && Number(headRoot.headers['content-length']) === index.length, 'HEAD of a page address gives the headers of index.html and no body', shown(brief(headRoot)))
  }
  {
    const wanted = ['/missing.js', '/api/functions/signTheBook', '/api/nothing']
    const answers = []
    for (const p of wanted) answers.push((await rawAnswer(server, 'HEAD ' + p + ' HTTP/1.0\r\nHost: 127.0.0.1:' + server.port + '\r\n\r\n')).toString('latin1'))
    expect(answers.every((text) => /^HTTP\/1\.[01] 404 /.test(text) && text.indexOf('\r\n\r\n') === text.length - 4),
      'HEAD of a file that is not there, and of an address under /api, gives 404 and its headers, and no body after them', shown(answers))
  }
  expect((await get(server, '/missing.js')).status === 404 && (await get(server, '/assets/missing.css')).status === 404 && (await get(server, '/assets/')).status === 200, 'a path with an ending that is no file gives 404, and a folder with no ending is a page', '')
  const nothing = await get(server, '/api/nothing')
  expect(nothing.status === 404 && !textOf(nothing).includes('<html'), 'GET /api/nothing gives 404', shown(brief(nothing)))
  const apis = []
  for (const p of ['/api', '/api/', '/api/functions', '/api/functions/', '/api/nothing/at/all']) apis.push([p, (await get(server, p)).status])
  expect(apis.every(([, status]) => status === 404), 'GET of any other path under /api gives 404, and no page', shown(apis))
  const put = await request(server, 'PUT', '/', { headers: JSON_HEADERS, body: '{}' })
  expect(put.status === 405 && /GET/.test(put.headers.allow || ''), 'PUT gives 405, and says in Allow what is taken', shown(brief(put)) + ' ' + put.headers.allow)
  const methods = []
  for (const method of ['DELETE', 'PATCH', 'OPTIONS', 'TRACE']) methods.push([method, (await request(server, method, '/api/functions/signTheBook')).status, (await request(server, method, '/')).status])
  expect(methods.every(([, a, b]) => a === 405 && b === 405), 'every other method gives 405, on a function and on a page', shown(methods))

  // a path that tries to leave dist
  const trips = [
    '/../secret.txt', '/..%2fsecret.txt', '/..%2Fsecret.txt', '/%2e%2e/secret.txt', '/%2E%2E/secret.txt', '/%2e%2e%2fsecret.txt', '/%2e./secret.txt', '/.%2e/secret.txt',
    '/assets/../../secret.txt', '/assets/..%2f..%2fsecret.txt', '/assets/%2e%2e/%2e%2e/secret.txt', '/..\\secret.txt', '/..%5csecret.txt', '/%2e%2e%5csecret.txt', '/assets\\..\\..\\secret.txt',
    '/..%252fsecret.txt', '/%252e%252e/secret.txt', '/../dist-private/note.txt', '/..%2fdist-private%2fnote.txt', '/../../outside.txt', '/../../../../../../../../' + outside.replace(/\\/g, '/').replace(/^\w:/, ''),
    '/../api/kavana/rules.json', '/../api/kavana/rules.json.copy', '/../../api/kavana/server.py', '/../../api/kavana/rules.json',
    '//secret.txt', '///secret.txt', '/./secret.txt', '/assets/./../secret.txt',
    '/C:/Windows/win.ini', '/C%3A/Windows/win.ini', '/C:\\Windows\\win.ini', '/%5c%5c%3f%5cC:%5cWindows%5cwin.ini', '/' + outside.replace(/\\/g, '/'), '/' + encodeURIComponent(outside),
    '/assets/app.js::$DATA', '/assets/app.js:stream', '/assets/app.js.', '/assets/app.js%20', '/assets/app.js%00.txt', '/index.html%00.png', '/%00', '/assets/app.js%2e', '/assets/app.js/', '/assets/app.js/.',
    '/con', '/assets/nul.txt', '/assets/aux.js', '/CON.html', '/assets/COM1', '/assets/LPT1.js',
  ]
  const tripAnswers = []
  for (const p of trips) tripAnswers.push(await get(server, p))
  // The answer to any of them is 404 or index.html (a path with no ending is a page address), and never anything else: no file of the disk, whatever it holds.
  each('a path that tries to leave dist gives nothing of the disk: the answer is 404, or index.html', trips.map((p, i) => ({ title: p, answer: tripAnswers[i] })), (c) => {
    if (c.answer.status === 0) return 'no answer: ' + c.answer.error
    if (c.answer.status === 404) return null
    return c.answer.status === 200 && c.answer.body.equals(index) ? null : 'the answer is ' + shown(brief(c.answer))
  })
  // A path with a part that is two dots (written in any of the ways above), a backslash, a colon, a sign that is nothing, or a dot or a space at its end, names no file of dist: it is 404.
  const decoded = (p) => { try { return decodeURIComponent(p) } catch { return p } }
  const namesNoFile = (p) => {
    const d = decoded(p)
    return d.split(/[/\\]/).includes('..') || /[\\:\u0000]/.test(d) || /[. ]$/.test(d)
  }
  const mustBe404 = trips.filter(namesNoFile)
  expect(mustBe404.length >= 30 && mustBe404.every((p) => tripAnswers[trips.indexOf(p)].status === 404), 'and every path that goes up with two dots, or names a drive, a stream, a device or a sign that is nothing, is 404 (' + mustBe404.length + ' of them)',
    shown(mustBe404.filter((p) => tripAnswers[trips.indexOf(p)].status !== 404).map((p) => [p, tripAnswers[trips.indexOf(p)].status])))
  // a link out of dist: a junction or a symbolic link inside dist that leads outside it is not followed
  {
    const link = path.join(dist, 'link-out')
    let made = false
    try { fs.symlinkSync(web, link, process.platform === 'win32' ? 'junction' : 'dir'); made = true } catch { /* a machine that makes no link: the case is skipped */ }
    if (made) {
      const through = await get(server, '/link-out/secret.txt')
      expect(through.status === 404 && !textOf(through).includes('MARKER-'), 'a link inside dist that leads out of it is not followed', shown(brief(through)))
      fs.rmSync(link, { recursive: true, force: true })
    } else note('a link inside dist could not be made on this machine: that case was not run')
  }
  // the traversal answers also leave the server alive
  const alive = await get(server, '/')
  expect(alive.status === 200, 'and the server still answers', shown(brief(alive)))
})

// ================================================================ 4. requests at the same moment
await section('4. requests at the same moment, and one function at a time', async () => {
  const first = await post(server, 'signTheBook', { entry: { name: 'Seed', rating: 3 } })
  expect(first.status === 204, 'the server is ready for the requests', shown(brief(first)))
  // two at once
  {
    const entries = countOf(dbFile, 'Entries')
    const signatures = countOf(dbFile, 'Signatures')
    const both = await Promise.all([post(server, 'signTheBook', { entry: { name: 'Noa One', rating: 5 } }), post(server, 'signTheBook', { entry: { name: 'Noa Two', rating: 2 } })])
    const names = rowsOf(dbFile, 'Entries', '"name"').map((r) => r.name)
    expect(both.every((a) => a.status === 204) && countOf(dbFile, 'Entries') === entries + 2 && names.includes('Noa One') && names.includes('Noa Two') && countOf(dbFile, 'Signatures') === signatures + 2,
      'two requests at the same moment both give 204, and both rows are there (and both rows of the function that signTheBook calls)', shown(both.map(brief)))
  }
  // many at once, to the three kinds of function
  {
    const entries = countOf(dbFile, 'Entries')
    const orders = countOf(dbFile, 'TeamOne.Orders')
    const many = []
    for (let i = 0; i < 24; i++) many.push(post(server, 'signTheBook', { entry: { name: 'Many ' + i, rating: 1 + (i % 5) } }))
    for (let i = 0; i < 8; i++) many.push(post(server, 'TeamOne/tellTheBaker', { bread: 1 + i }))
    for (let i = 0; i < 8; i++) many.push(post(server, 'signTheBook', { entry: { name: 'x', rating: 3 } }))
    const answers = await Promise.all(many)
    const statuses = answers.map((a) => a.status)
    expect(statuses.slice(0, 24).every((s) => s === 204) && statuses.slice(24, 32).every((s) => s === 204) && statuses.slice(32).every((s) => s === 422),
      'forty requests at the same moment are all answered: 204 for the good ones and 422 for the ones that break a rule', shown(statuses))
    expect(countOf(dbFile, 'Entries') === entries + 24 && countOf(dbFile, 'TeamOne.Orders') === orders + 8, 'and exactly the rows of the good ones are there: no row lost, and none twice', 'Entries ' + entries + ' to ' + countOf(dbFile, 'Entries') + ', Orders ' + orders + ' to ' + countOf(dbFile, 'TeamOne.Orders'))
  }
  // one function at a time: two calls of a function that waits take as long as both waits
  {
    const started = Date.now()
    const both = await Promise.all([post(server, 'waitAWhile', { seconds: 0.5 }), post(server, 'waitAWhile', { seconds: 0.5 })])
    const took = Date.now() - started
    expect(both.every((a) => a.status === 204) && took >= 900, 'one function runs at a time: two calls that wait half a second each took ' + took + ' ms, and not half a second', shown(both.map(brief)))
  }
  // a connection that does nothing holds nothing
  {
    const idle = []
    for (let i = 0; i < 8; i++) {
      const socket = net.connect(server.port, '127.0.0.1')
      socket.on('error', () => {})
      idle.push(socket)
    }
    await new Promise((resolve) => setTimeout(resolve, 150))
    const answer = await get(server, '/')
    const call = await post(server, 'waitAWhile', { seconds: 0 })
    expect(answer.status === 200 && call.status === 204, 'eight connections that send nothing do not hold the site: a page and a function are answered', shown([brief(answer), brief(call)]))
    // a request that is half sent holds nothing either
    const half = net.connect(server.port, '127.0.0.1')
    half.on('error', () => {})
    half.write('POST /api/functions/waitAWhile HTTP/1.1\r\nHost: 127.0.0.1:' + server.port + '\r\nContent-Type: application/json\r\nContent-Length: 500\r\n\r\n{"seconds"')
    await new Promise((resolve) => setTimeout(resolve, 100))
    const another = await post(server, 'waitAWhile', { seconds: 0 })
    expect(another.status === 204, 'a request whose body is only half sent holds nothing either', shown(brief(another)))
    // a page is not held by a function that runs
    const slow = post(server, 'waitAWhile', { seconds: 1.2 })
    await new Promise((resolve) => setTimeout(resolve, 250))
    let slowDone = false
    slow.then(() => { slowDone = true })
    const page = await get(server, '/')
    const pageFirst = !slowDone
    await slow
    expect(page.status === 200 && pageFirst, 'a page is answered while a function still runs', 'the function was done first: ' + slowDone)
    for (const socket of idle) socket.destroy()
    half.destroy()
  }
})

// ================================================================ 5. a row that is written past the server
await section('5. a row that breaks a rule, written to the database file with SQL, past the server', async () => {
  const insert = (name, rating, comment) => sql(dbFile, 'INSERT INTO "Entries" ("name", "rating", "comment", "added") VALUES (?, ?, ?, ?)', [name, rating, comment, '2026-12-15T00:00:00.000+00:00'])
  const rules = [
    { title: 'a name of one character: @min of a text', answer: () => insert('D', 3, null) },
    { title: 'a name of 31 characters: @max of a text', answer: () => insert('x'.repeat(31), 3, null) },
    { title: 'a name that is NULL: a column that must have a value', answer: () => insert(null, 3, null) },
    { title: 'a rating of 0: @min of a number', answer: () => insert('Dana', 0, null) },
    { title: 'a rating of 6: @max of a number', answer: () => insert('Dana', 6, null) },
    { title: 'a rating that is NULL: a column that must have a value', answer: () => insert('Dana', null, null) },
    { title: 'a comment of 201 characters: @max of an optional text', answer: () => insert('Dana', 3, 'c'.repeat(201)) },
    { title: 'a loaf count of 0 in the table of a library: @min of a number', answer: () => sql(dbFile, 'INSERT INTO "TeamOne.Orders" ("bread", "placed") VALUES (?, ?)', [0, 'x']) },
  ]
  const before = [countOf(dbFile, 'Entries'), countOf(dbFile, 'TeamOne.Orders')]
  const answers = rules.map((r) => r.answer())
  each('the database refuses a row that breaks a rule that the guide says its schema holds', rules.map((r, i) => Object.assign({}, r, { given: answers[i] })), (c) =>
    typeof c.given.error === 'string' && /(CHECK|NOT NULL) constraint failed/.test(c.given.error) ? null : 'SQLite took it, or failed in another way: ' + shown(c.given))
  expect(before[0] > 0 && before[1] > 0 && countOf(dbFile, 'Entries') === before[0] && countOf(dbFile, 'TeamOne.Orders') === before[1], 'and no such row is there', 'Entries ' + before[0] + ' to ' + countOf(dbFile, 'Entries') + ', Orders ' + before[1] + ' to ' + countOf(dbFile, 'TeamOne.Orders'))
  // the control: the same statement with good values is taken, so that the refusals above are the constraints and nothing else
  const control = insert('Dana', 3, null)
  expect(control.changed === 1, 'the same statement with good values is taken', shown(control))
  // what only the server holds
  const tag = insert('Dana', 3, '<script>alert(1)</script>')
  const wrongKind = sql(dbFile, 'INSERT INTO "Entries" ("name", "rating", "comment", "added") VALUES (?, ?, ?, ?)', ['Dana', 3, 12345, 'x'])
  note('the database itself holds: the minimum and the maximum of a text and of a number, and that a column that must have a value has one')
  note('only the server holds: the scan (a comment with a tag was ' + (tag.changed === 1 ? 'taken by the database' : 'refused by the database: ' + shown(tag)) + '), a rule in words, a pattern, the types email and url, and the kind of a value (a number in a text column was ' + (wrongKind.changed === 1 ? 'taken' : 'refused') + ')')
  expect(tag.changed === 1, 'the scan is held by the server only: the database takes a comment with a tag, as the guide says', shown(tag))
})

// ================================================================ 6. no dist
await section('6. a site with no app/web/dist', async () => {
  const project = makeProject({ dist: false })
  const file = path.join(tmp, 'nodist.sqlite')
  const bare = startServer(project, { env: { KAVANA_PORT: '0', KAVANA_DATABASE: file } })
  await bare.ready
  const lines = linesOf({ out: bare.out, err: bare.err })
  const saying = lines.filter((text) => /dist/.test(text))
  expect(bare.url !== null && saying.length === 1 && lines.length === 2 && !/Traceback/.test(bare.err), 'the start says that there is no dist in one line, and prints its line', shown({ out: bare.out, err: bare.err, exit: bare.exit }))
  const answer = await post(bare, 'signTheBook', { entry: good })
  expect(answer.status === 204 && countOf(file, 'Entries') === 1, 'and it still answers a function, and the row is written', shown(brief(answer)))
  const refused = await post(bare, 'signTheBook', { entry: { name: 'D', rating: 3 } })
  expect(refused.status === 422, 'and it still refuses a value that breaks a rule', shown(brief(refused)))
  const root1 = await get(bare, '/')
  const page = await get(bare, '/guestbook')
  const file1 = await get(bare, '/assets/app.js')
  expect(root1.status === 404 && page.status === 404 && file1.status === 404, 'and a page and a file are 404', shown([brief(root1), brief(page), brief(file1)]))
  await bare.stop()
})

// ================================================================ 7. the start
await section('7. the start: the port, and the file of the database', async () => {
  // a port that is taken: the second server does not start, and says so in a line
  {
    const second = startServer(makeProject(), { env: { KAVANA_PORT: String(server.port), KAVANA_DATABASE: path.join(dataFolder, 'second.sqlite') } })
    await second.ready
    const lines = linesOf({ out: second.out, err: second.err })
    expect(second.url === null && second.exit && second.exit.code === 1 && lines.length === 1 && lines[0].includes(String(server.port)) && !/Traceback/.test(second.err),
      'a port that another server holds: the second server ends with 1 and one line that names the port, and it does not take the port', shown({ out: second.out, err: second.err, exit: second.exit }))
    const stillFirst = await post(server, 'waitAWhile', { seconds: 0 })
    expect(stillFirst.status === 204, 'and the first server still answers', shown(brief(stillFirst)))
    await second.stop()
  }
  // an address in the form of IPv6. Whether the machine has one is asked of node, and not read from the words of a failure of the server.
  {
    const hasIPv6 = await new Promise((resolve) => {
      const probe = net.createServer()
      probe.on('error', () => resolve(false))
      probe.listen(0, '::1', () => probe.close(() => resolve(true)))
    })
    if (!hasIPv6) {
      note('this machine has no IPv6 loopback: the address ::1 was not tried')
    } else {
      const six = startServer(makeProject(), { env: { KAVANA_HOST: '::1', KAVANA_PORT: '0', KAVANA_DATABASE: path.join(dataFolder, 'six.sqlite') } })
      await six.ready
      const answer = await request(six, 'GET', '/', { host: '::1' })
      expect(six.url !== null && /^http:\/\/\[::1\]:\d+\/$/.test(six.url) && answer.status === 200, 'KAVANA_HOST can be an IPv6 address: the line writes it in brackets, and the page is answered there', shown({ out: six.out, err: six.err, answer: brief(answer) }))
      await six.stop()
    }
  }
  // KAVANA_PORT is a number
  {
    const odd = startServer(makeProject(), { env: { KAVANA_PORT: 'eighty', KAVANA_DATABASE: path.join(dataFolder, 'odd.sqlite') } })
    await odd.ready
    expect(odd.url === null && odd.exit && odd.exit.code === 1 && /KAVANA_PORT/.test(odd.err) && !/Traceback/.test(odd.err), 'KAVANA_PORT that is no number: one line, and the end with 1', shown({ out: odd.out, err: odd.err, exit: odd.exit }))
    await odd.stop()
  }
  // KAVANA_HOST names the address
  {
    const named = startServer(makeProject(), { env: { KAVANA_HOST: '127.0.0.1', KAVANA_PORT: '0', KAVANA_DATABASE: path.join(dataFolder, 'host.sqlite') } })
    await named.ready
    expect(named.url !== null && /^http:\/\/127\.0\.0\.1:\d+\/$/.test(named.url), 'KAVANA_HOST and KAVANA_PORT name the address', shown({ out: named.out, err: named.err }))
    await named.stop()
  }
  // an address that this machine does not have (203.0.113.0/24 is set apart for examples: no machine holds it)
  {
    const away = startServer(makeProject(), { env: { KAVANA_HOST: '203.0.113.7', KAVANA_PORT: '0', KAVANA_DATABASE: path.join(dataFolder, 'away.sqlite') } })
    await away.ready
    const lines = linesOf({ out: away.out, err: away.err })
    expect(away.url === null && away.exit && away.exit.code === 1 && lines.length === 1 && lines[0].includes('203.0.113.7:') && !/Traceback/.test(away.err),
      'an address that this machine does not have: one line that names it, and the end with 1', shown({ out: away.out, err: away.err, exit: away.exit }))
    await away.stop()
  }
  // :memory: gives every thread a database of its own
  {
    const memory = startServer(makeProject(), { env: { KAVANA_PORT: '0', KAVANA_DATABASE: ':memory:' } })
    await memory.ready
    expect(memory.url === null && memory.exit && memory.exit.code === 1 && /KAVANA_DATABASE is :memory:/.test(memory.err) && /thread/.test(memory.err) && !/Traceback/.test(memory.err), 'a database that is :memory: gives every thread a database of its own, so the server does not start: one line that says so, and the end with 1', shown({ out: memory.out, err: memory.err, exit: memory.exit }))
    await memory.stop()
  }
  // a folder for the database that is not there
  {
    const lost = startServer(makeProject(), { env: { KAVANA_PORT: '0', KAVANA_DATABASE: path.join(tmp, 'no-such-folder', 'x.sqlite') } })
    await lost.ready
    expect(lost.url === null && lost.exit && lost.exit.code === 1 && /no-such-folder/.test(lost.err) && !/Traceback/.test(lost.err), 'a database file in a folder that is not there: one line that names it, and the end with 1', shown({ out: lost.out, err: lost.err, exit: lost.exit }))
    await lost.stop()
  }
  // a unit that cannot be loaded stops the start
  {
    const project = makeProject()
    write(project, 'app/api/functions/waitAWhile.py', 'def waitAWhile(seconds:\n')
    const stopped = startServer(project, { env: { KAVANA_PORT: '0', KAVANA_DATABASE: path.join(dataFolder, 'stopped.sqlite') } })
    await stopped.ready
    const lines = linesOf({ out: stopped.out, err: stopped.err })
    expect(stopped.url === null && stopped.exit && stopped.exit.code === 1 && lines.length === 1 && lines[0].startsWith('api/functions/waitAWhile.py: '), 'a unit that cannot be loaded stops the start: one line for it, and the end with 1', shown({ out: stopped.out, err: stopped.err, exit: stopped.exit }))
    await stopped.stop()
  }
  // with no KAVANA_DATABASE the file is data.sqlite in the project, whatever the folder that the command is run from
  {
    const project = makeProject()
    const run = startServer(project, { env: { KAVANA_PORT: '0' }, cwd: elsewhere })
    await run.ready
    const answer = await post(run, 'signTheBook', { entry: good })
    const inProject = path.join(project, 'data.sqlite')
    expect(answer.status === 204 && fs.existsSync(inProject) && !fs.existsSync(path.join(elsewhere, 'data.sqlite')) && countOf(inProject, 'Entries') === 1,
      'with no KAVANA_DATABASE the database file is data.sqlite in the project (the folder that holds app/), and not in the folder that the command was run from', shown({ answer: brief(answer), project: fs.existsSync(inProject), elsewhere: fs.existsSync(path.join(elsewhere, 'data.sqlite')) }))
    await run.stop()
    // and it is the same file when the server starts again: what was written is still there
    const again = startServer(project, { env: { KAVANA_PORT: '0' }, cwd: path.join(tmp, 'data') })
    await again.ready
    const more = await post(again, 'signTheBook', { entry: { name: 'Second run', rating: 2 } })
    expect(more.status === 204 && countOf(inProject, 'Entries') === 2, 'a second start from another folder finds the same file, and keeps what the first wrote', shown({ more: brief(more), count: countOf(inProject, 'Entries') }))
    await again.stop()
  }
  // the server holds no file of the project open after it stops, and leaves no bytecode
  expect(!listTree(tmp).some((file) => /(^|\/)__pycache__(\/|$)/.test(file)), 'no folder of bytecode was made anywhere: not in the projects, not in the template', shown(listTree(tmp).filter((file) => /__pycache__/.test(file))))
  expect(!fs.existsSync(path.join(templateApi, '__pycache__')), 'and none in the folder of the template', '')
})

// ================================================================ 7b. the start: the api entries, and a table that changed
await section('7b. the start: an api entry that cannot be served, and a table with other columns', async () => {
  const entryLine = 'Kavana: the api entry getTopScore has no function getTopScore() in app/api/entries/getTopScore.py'
  const tableLine = 'Kavana: the table Scores in data.sqlite has other columns than the source says. Changing a table that exists is not built yet. Move the file away or delete it, and start again.'
  const file = 'app/api/entries/getTopScore.py'
  const cases = [
    ['an api entry with no file', (p) => remove(p, file), entryLine],
    ['an api entry with no function of its name', (p) => write(p, file, entryFile('getSomethingElse', ['return 1'])), entryLine],
    ['an api entry whose function takes a value', (p) => write(p, file, entryFile('getTopScore', ['return 1'], 'limit')), entryLine],
    ['a table of the database file with other columns', (p) => {
      const database = new DatabaseSync(path.join(p, 'data.sqlite'))
      database.exec('CREATE TABLE "Scores" ("player" TEXT NOT NULL, "seconds" REAL)')
      database.close()
    }, tableLine],
  ]
  for (const [title, make, expected] of cases) {
    const project = makeProject()
    make(project)
    const checked = runServer(project, ['--check'])
    expect(checked.status === 1 && same(linesOf(checked), [expected]), '--check on ' + title + ': the exact line, and the end with 1', shown(checked))
    const started = startServer(project, { env: { KAVANA_PORT: '0' } })
    await started.ready
    await started.stop()
    expect(started.url === null && started.exit && started.exit.code === 1 && same(linesOf({ out: started.out, err: started.err }), [expected]), 'the start on ' + title + ': the same line, and the end with 1', shown({ out: started.out, err: started.err, exit: started.exit }))
  }
  {
    const project = makeProject()
    const rules = JSON.parse(read(project, 'app/api/kavana/rules.json'))
    delete rules.tables.Ratings
    write(project, 'app/api/kavana/rules.json', JSON.stringify(rules, null, 2) + '\n')
    const checked = runServer(project, ['--check'])
    expect(checked.status === 1 && same(linesOf(checked), ['Kavana: the published table Ratings is not in the file of rules']), 'a REST API that cannot be loaded stops the server with the sentence of odata.load()', shown(checked))
  }
})

// ================================================================ 7c. the Host of a request
await section('7c. the Host of a request', async () => {
  const file = path.join(dataFolder, 'hosts.sqlite')
  const site = startServer(makeProject(), { env: { KAVANA_PORT: '0', KAVANA_DATABASE: file } })
  await site.ready
  const ask = async (at, host) => (await rawAnswer(at, 'GET /api/entries/getTopScore HTTP/1.0\r\n' + host + '\r\n')).toString('latin1')
  const answered = []
  for (const host of ['127.0.0.1:', '[::1]:', 'localhost:']) answered.push([host + site.port, await ask(site, 'Host: ' + host + site.port + '\r\n')])
  expect(site.url !== null && answered.every(([, text]) => /^HTTP\/1\.[01] 200 /.test(text)), 'a Host that is 127.0.0.1, [::1] or localhost, with the port of the server, is answered', shown(answered))
  const others = [
    ['another name', 'Host: evil.example:' + site.port + '\r\n'], ['the right name with another port', 'Host: 127.0.0.1:' + (site.port - 1) + '\r\n'],
    ['the right name with no port', 'Host: localhost\r\n'], ['no Host', ''], ['two Hosts', 'Host: 127.0.0.1:' + site.port + '\r\nHost: evil.example\r\n'],
    ['a name that only starts like a good one', 'Host: localhost.evil.example:' + site.port + '\r\n'],
  ]
  const turned = []
  for (const [title, host] of others) turned.push({ title, text: await ask(site, host) })
  each('any other Host, and no Host, gives 400 and the fixed sentence', turned, (c) => (/^HTTP\/1\.[01] 400 /.test(c.text) && c.text.endsWith('\r\n\r\n{"error": "This server answers only at its own address."}') ? null : 'the answer is ' + shown(c.text)))
  const bodies = [['/api/functions/signTheBook', JSON.stringify({ entry: good })], ['/odata/Ratings', JSON.stringify({ who: 'Eve', stars: 3 })]]
  const posted = []
  for (const [at, body] of bodies) posted.push((await rawAnswer(site, 'POST ' + at + ' HTTP/1.0\r\nHost: evil.example\r\nContent-Type: application/json\r\nContent-Length: ' + Buffer.byteLength(body) + '\r\n\r\n' + body)).toString('latin1'))
  expect(posted.every((text) => /^HTTP\/1\.[01] 400 /.test(text)) && countOf(file, 'Entries') === 0 && countOf(file, 'Ratings') === 0, 'and no function runs and no row is added for such a request', shown(posted))
  await site.stop()
  // A server that listens on another address. Nothing is opened to the network for it: python is told that the socket stands at 0.0.0.0, and binds it to this computer.
  const via = path.join(tmp, 'another-address.py')
  fs.writeFileSync(via, [
    'import runpy, socket, sys',
    'bind, name = socket.socket.bind, socket.socket.getsockname',
    'socket.socket.bind = lambda self, address: bind(self, ("127.0.0.1",) + tuple(address[1:]))',
    'socket.socket.getsockname = lambda self: ("0.0.0.0",) + tuple(name(self)[1:])',
    'sys.argv = sys.argv[1:]',
    'runpy.run_path(sys.argv[0], run_name="__main__")',
    '',
  ].join('\n'))
  const open = startServer(makeProject(), { via, env: { KAVANA_HOST: '0.0.0.0', KAVANA_PORT: '0', KAVANA_DATABASE: path.join(dataFolder, 'open.sqlite') } })
  await open.ready
  const every = []
  for (const host of ['Host: evil.example\r\n', 'Host: 192.0.2.5:80\r\n', '']) every.push(await ask(open, host))
  expect(open.url !== null && every.every((text) => /^HTTP\/1\.[01] 200 /.test(text)), 'a server that listens on another address answers every Host', shown([open.err, every]))
  await open.stop()
})

// ================================================================ 8. the browser files against the live server
await section('8. the files of the browser side, rules.ts and server.ts, against the live server', async () => {
  if (!server.port) { fail('the files of the browser side against the live server', 'the server is not running'); return }
  const rulesTs = await import(pathToFileURL(path.join(webFolder, 'rules.ts')).href)
  const serverTs = await import(pathToFileURL(path.join(webFolder, 'server.ts')).href)
  const data = JSON.parse(fs.readFileSync(path.join(sampleFolder, 'app', 'api', 'kavana', 'rules.json'), 'utf8'))
  const forms = rulesTs.formsOver(data, serverTs.askFunction)
  const realFetch = globalThis.fetch
  const base = 'http://127.0.0.1:' + server.port
  // the pages of the browser ask their own server, by an address with no host: here the host is the one that the check started
  globalThis.fetch = (url, init) => realFetch(new URL(url, base), init)
  const attempt = async (run) => { try { return { value: await run() } } catch (error) { return { error } } }
  try {
    const shape = forms.shapeOf('Entry')
    const before = countOf(dbFile, 'Entries')
    const sent = await attempt(() => forms.sendForm(shape, { name: 'From the browser file', rating: 4, comment: 'Hello' }, ['signTheBook']))
    expect(same(sent.value, { sent: true }) && countOf(dbFile, 'Entries') === before + 1, 'sendForm over askFunction, with a good form: { sent: true }, and the row is there', shown(sent.value || messageOf(sent.error)))
    const tagged = await attempt(() => forms.sendForm(shape, { name: 'From the browser file', rating: 4, comment: 'see javascript:alert(1)' }, ['signTheBook']))
    expect(same(tagged.value, { sent: false, refused: [{ field: 'comment', rule: 'scan', column: 'Entries.comment' }] }) && countOf(dbFile, 'Entries') === before + 1,
      'a form that only the server refuses (the scan): sendForm gives { sent: false, refused } with the refusal of the server as it came, and no row', shown(tagged.value || messageOf(tagged.error)))
    const caught = await attempt(() => forms.sendForm(shape, { name: 'D', rating: 4 }, ['signTheBook']))
    expect(caught.value && caught.value.sent === false && caught.value.refused.length === 1 && caught.value.refused[0].rule === 'min' && countOf(dbFile, 'Entries') === before + 1,
      'a form that the browser itself refuses is not sent', shown(caught.value || messageOf(caught.error)))
    // runFunction: 204 is undefined, and a function that did not run is an error that names the status
    const ran = await attempt(() => serverTs.runFunction('waitAWhile', { seconds: 0 }))
    expect(!ran.error && ran.value === undefined, 'runFunction gives undefined for the 204 of a function', shown(ran.value) + ' ' + (ran.error ? messageOf(ran.error) : ''))
    const orders = countOf(dbFile, 'TeamOne.Orders')
    const lib = await attempt(() => serverTs.runFunction('TeamOne.tellTheBaker', { bread: 2 }))
    expect(!lib.error && lib.value === undefined && countOf(dbFile, 'TeamOne.Orders') === orders + 1, 'runFunction reaches a function of a library by TeamOne.tellTheBaker, and its row is written', lib.error ? messageOf(lib.error) : '')
    const exploded = await attempt(() => serverTs.runFunction('explodeTheBook', {}))
    expect(exploded.error instanceof Error && exploded.error.message === 'The function explodeTheBook did not run: the server answered 500.', 'runFunction on a function that raises: an error that names the status 500', shown(exploded.error && exploded.error.message))
    const hidden = await attempt(() => serverTs.runFunction('countTheSignature', { name: 'x' }))
    expect(hidden.error instanceof Error && /answered 404\./.test(hidden.error.message), 'runFunction on a function that only another function calls: an error that names the status 404', shown(hidden.error && hidden.error.message))
    // a form with two callbacks starts both together. The second one is a name that the server does not know: its 404 fails the form, with no refusal to show.
    const two = rulesTs.formsOver(Object.assign({}, data, { callbacks: { signTheBook: 'entry', again: 'entry' } }), serverTs.askFunction)
    const together = await attempt(() => two.sendForm(two.shapeOf('Entry'), { name: 'Both', rating: 3, comment: 'Fine' }, ['signTheBook', 'again']))
    expect(same(together.value, { sent: false, refused: [] }), 'a form with a callback that the server does not know fails with no refusal to show: the form says only that it was not received', shown(together.value || messageOf(together.error)))
  } finally {
    globalThis.fetch = realFetch
  }
})

// ================================================================ 8b. api.ts against the live server
await section('8b. api.ts against the live server: readApi and tableApi', async () => {
  if (!server.port) { fail('api.ts against the live server', 'the server is not running'); return }
  const copy = path.join(tmp, 'web-copy')
  fs.mkdirSync(copy)
  // api.ts reads rules.ts and the file of rules that stands next to it. Node wants the endings of the two imports, so the copy gets them.
  let text = fs.readFileSync(path.join(webFolder, 'api.ts'), 'utf8')
  for (const [from, to] of [["from './rules.json'", "from './rules.json' with { type: 'json' }"], ["import { checkValue } from './rules'", "import { checkValue } from './rules.ts'"]]) {
    if (!text.includes(from)) throw new Error('the check cannot load api.ts: it holds no ' + from)
    text = text.replace(from, to)
  }
  // The file of rules of the browser says that a rating may be 10, and the one of the server says 5: a rating of 7 is refused by the server only.
  const data = JSON.parse(fs.readFileSync(path.join(sampleFolder, 'app', 'api', 'kavana', 'rules.json'), 'utf8'))
  data.tables.Ratings[1].rules[1].value = 10
  fs.writeFileSync(path.join(copy, 'rules.json'), JSON.stringify(data, null, 2) + '\n')
  fs.copyFileSync(path.join(webFolder, 'rules.ts'), path.join(copy, 'rules.ts'))
  fs.writeFileSync(path.join(copy, 'api.ts'), text)
  fs.writeFileSync(path.join(copy, 'package.json'), '{ "type": "module" }\n')
  const api = await import(pathToFileURL(path.join(copy, 'api.ts')).href)
  const realFetch = globalThis.fetch
  const base = 'http://127.0.0.1:' + server.port
  let asked = 0
  globalThis.fetch = (url, init) => { asked += 1; return realFetch(new URL(url, base), init) }
  const attempt = async (run) => { try { return { value: await run() } } catch (error) { return { error } } }
  const said = (result) => shown(result.error ? messageOf(result.error) : result.value)
  try {
    sql(dbFile, 'DELETE FROM "Scores"')
    sql(dbFile, 'INSERT INTO "Scores" ("rowid", "player", "points", "won") VALUES (1, ?, ?, ?), (2, ?, ?, ?)', ['Dana', 7, 1, 'Noa', 12, 0])
    const top = await attempt(() => api.readApi('getTopScore'))
    expect(top.value === 12, 'readApi gives the value of an api entry', said(top))
    const missing = await attempt(() => api.readApi('nothing'))
    expect(missing.error instanceof Error && missing.error.message === 'The api entry nothing did not answer.', 'readApi throws when the server does not answer with 200', said(missing))
    const scores = api.tableApi('Scores')
    const listed = await attempt(() => scores.list({ filter: 'points gt 10', orderby: 'player asc', top: 5, skip: 0, select: 'player' }))
    expect(same(listed.value, [{ id: 2, player: 'Noa' }]), 'tableApi list gives the rows of one answer, with its query', said(listed))
    const counted = await attempt(() => scores.count('points gt 10'))
    const all = await attempt(() => scores.count())
    expect(counted.value === 1 && all.value === 2, 'tableApi count gives the number of rows, with a filter and without one', said(counted))
    const ratings = api.tableApi('Ratings')
    let before = asked
    const bad = await attempt(() => ratings.add({ who: 'Dana', stars: 0 }))
    expect(same(bad.value, { ok: false, refused: [{ field: 'stars', rule: 'min', value: 1 }] }) && asked === before, 'a row that the rules refuse is not sent, and comes back as a refusal', said(bad))
    before = asked
    const far = await attempt(() => ratings.add({ who: 'Dana', stars: 7 }))
    expect(same(far.value, { ok: false, refused: [{ field: 'stars', rule: 'max', value: 10 }] }) && asked === before + 1, 'a refusal of the server comes back in the same type, with the value of the rule of that name in the file of rules of the browser', said(far))
    const added = await attempt(() => ratings.add({ who: 'Dana', stars: 4 }))
    const id = added.value && added.value.ok ? added.value.row.id : -1
    expect(same(added.value, { ok: true, row: { id, who: 'Dana', stars: 4 } }) && id > 0, 'tableApi add gives the row with its id, and no name that starts with @', said(added))
    const one = await attempt(() => ratings.one(id))
    expect(same(one.value, { id, who: 'Dana', stars: 4 }), 'tableApi one gives the row', said(one))
    before = asked
    const badChange = await attempt(() => ratings.change(id, { stars: 0 }))
    expect(same(badChange.value, { ok: false, refused: [{ field: 'stars', rule: 'min', value: 1 }] }) && asked === before, 'a change that the rules refuse is not sent either', said(badChange))
    const changed = await attempt(() => ratings.change(id, { stars: 5 }))
    expect(same(changed.value, { ok: true, row: { id, who: 'Dana', stars: 5 } }), 'tableApi change checks the columns that it names, and gives the row as it is after', said(changed))
    const removed = await attempt(() => ratings.remove(id))
    const again = await attempt(() => ratings.remove(id))
    const after = await attempt(() => ratings.one(id))
    expect(removed.value === true && again.value === false && after.value === null, 'tableApi remove gives true for 204 and false for 404, and one gives null for a row that is gone', said(removed) + said(again) + said(after))
    const closed = await attempt(() => api.tableApi('Entries').list())
    expect(closed.error instanceof Error && closed.error.message === 'The table Entries did not answer.', 'any other answer of the server is an error that names the table', said(closed))
  } finally {
    globalThis.fetch = realFetch
  }
})

// ================================================================ 9. nothing is left behind
await section('9. nothing is left behind', async () => {
  await server.stop()
  const ports = [...usedPorts]
  const open = []
  for (const port of ports) {
    const connected = await new Promise((resolve) => {
      const socket = net.connect(port, '127.0.0.1')
      socket.on('connect', () => { socket.destroy(); resolve(true) })
      socket.on('error', () => resolve(false))
    })
    if (connected) open.push(port)
  }
  expect(ports.length >= 5 && open.length === 0 && running.size === 0, 'every server that the check started is stopped, and its port is shut (' + ports.length + ' ports were used)', 'ports still open: ' + open.join(', ') + ', processes running: ' + running.size)
  expect(!fs.existsSync(path.join(templateApi, '__pycache__')) && !fs.existsSync(path.join(sampleFolder, 'app', 'api', 'kavana', '__pycache__')), 'no bytecode in the template and no file made in the sample', '')
})

// ================================================================ the end
line('')
line(checks + ' checks, ' + failures + ' failed')
line(failures === 0 ? 'ALL PASSED' : failures + ' FAILED')
process.exit(failures === 0 ? 0 : 1)
