// The common part of the check of odata.py: the folders, the way the results are told, a project made in a temporary folder, a list of
// operations run in one process of python, and the one place that every answer of every case passes through (inspect).
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { isDeepStrictEqual } from 'node:util'
import { fileURLToPath } from 'node:url'
import { rulesText, entryText, setupOp, entriesOp, freshState, dumpAsState } from './project.mjs'

export const here = path.dirname(fileURLToPath(import.meta.url))
export const root = path.join(here, '..', '..')
export const template = path.join(root, '..', 'claude-plugin', 'skills', 'kavana', 'reference', 'stacks', 'vue-python', 'template')
export const apiSource = path.join(template, 'api', 'kavana')
export const odataFile = path.join(apiSource, 'odata.py')
export const driverFile = path.join(here, 'driver.py')
// Everything that a run needs is made under one folder of the system, and removed however the check ends.
export const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kavana-odata-'))
process.on('exit', () => { try { fs.rmSync(tmp, { recursive: true, force: true }) } catch { /* nothing more to do */ } })

// ---------------------------------------------------------------- the way the results are told
let checks = 0
let failures = 0
export const line = (text) => console.log(text)
export const same = isDeepStrictEqual
export const shown = (x, limit = 300) => {
  const text = JSON.stringify(x)
  return text === undefined ? 'undefined' : text.length > limit ? text.slice(0, limit) + '...' : text
}
export const messageOf = (error) => (error && error.message ? error.message : String(error))
export const counts = () => ({ checks, failures })
export function pass(label, count = 1) { checks += count; line('ok: ' + label) }
export function fail(label, detail) {
  checks += 1
  failures += 1
  line('FAIL: ' + label + (detail ? ': ' + detail : ''))
}
export function expect(condition, label, detail) { if (condition) pass(label, 1); else fail(label, detail) }
// A check that has a name and says "ok" once for all of its cases, or one FAIL line for each case that does not hold.
export class Tally {
  constructor(label) { this.label = label; this.cases = 0; this.bad = 0 }
  case(title, problems) {
    this.cases += 1
    checks += 1
    if (problems && problems.length > 0) {
      this.bad += 1
      failures += 1
      const text = problems.join('; ')
      line('FAIL: ' + this.label + ': ' + title + ': ' + (text.length > 900 ? text.slice(0, 900) + '...' : text))
    } else if (process.env.ODATA_CHECK_SHOW_PASSES) line('pass: ' + this.label + ': ' + title)
  }
  done() { if (this.bad === 0) line('ok: ' + this.label + ' (' + this.cases + ')') }
}
export async function section(name, run) {
  line('')
  line('--- ' + name)
  // a mistake inside the check is one FAIL line with its words; the place in the code is told only when ODATA_CHECK_DEBUG is set
  try { await run() } catch (error) { fail(name, 'it stopped: ' + messageOf(error) + (process.env.ODATA_CHECK_DEBUG && error && error.stack ? ' | ' + String(error.stack).split('\n').slice(1, 4).join(' | ') : '')) }
}

// The first place where two values differ, in words.
export function firstDifference(got, want, at = '') {
  if (isDeepStrictEqual(got, want)) return null
  const place = at || 'the value'
  if (Array.isArray(want) && Array.isArray(got)) {
    for (let i = 0; i < Math.min(got.length, want.length); i++) {
      const d = firstDifference(got[i], want[i], at + '[' + i + ']')
      if (d) return d
    }
    return place + ' has ' + got.length + ' items, expected ' + want.length + (got.length > want.length ? '; the first one too many is ' + shown(got[want.length]) : '; the first one missing is ' + shown(want[got.length]))
  }
  const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x)
  if (isObject(want) && isObject(got)) {
    for (const key of Object.keys(want)) {
      if (!(key in got)) return place + '.' + key + ' is missing (expected ' + shown(want[key]) + ')'
      const d = firstDifference(got[key], want[key], at + '.' + key)
      if (d) return d
    }
    for (const key of Object.keys(got)) if (!(key in want)) return place + '.' + key + ' is not expected (got ' + shown(got[key]) + ')'
  }
  return place + ': expected ' + shown(want) + ', got ' + shown(got)
}

// ---------------------------------------------------------------- python
let pythonName = null
for (const name of ['python', 'python3', 'py']) {
  const found = spawnSync(name, ['--version'], { encoding: 'utf8' })
  if (!found.error && found.status === 0) { pythonName = name; break }
}
export const havePython = () => pythonName !== null
export const haveOdata = () => fs.existsSync(odataFile)

// A project in a folder of its own: a copy of the api/kavana/ of the template, the file of rules and entry.json that the project holds, and
// the name of a database file. `changes` can replace what is written (a broken file of rules, say).
let runs = 0
export function makeRun(project, changes = {}) {
  const dir = path.join(tmp, 'run-' + (runs++))
  const api = path.join(dir, 'api')
  const kavana = path.join(api, 'kavana')
  fs.mkdirSync(api, { recursive: true })
  fs.cpSync(apiSource, kavana, { recursive: true, filter: (source) => !source.includes('__pycache__') })
  const rules = changes.rules === undefined ? rulesText(project) : changes.rules
  const entry = changes.entry === undefined ? entryText(project) : changes.entry
  if (rules !== null) fs.writeFileSync(path.join(kavana, 'rules.json'), rules)
  if (entry !== null) fs.writeFileSync(path.join(kavana, 'entry.json'), entry)
  return { dir, api, kavana, database: path.join(dir, 'data.sqlite'), project }
}
let operationFiles = 0
// Runs a list of operations in one process of python. -I: python reads no environment variable of the user and no file of the working
// folder as a module. -B: it leaves no .pyc behind. -W error -X dev: a warning of any kind is an error, and an open file or an open
// database that is not closed is a warning. -X warn_default_encoding: a text file that is opened with no encoding named is a warning too, so
// that a file is read as UTF-8 on every machine and not as the code page of this one. Gives the results (one for each operation), or
// {crashed: words}.
export function runOperations(run, operations, { flags = ['-W', 'error', '-X', 'dev', '-X', 'warn_default_encoding'], timeout = 180000 } = {}) {
  if (!pythonName) return { crashed: 'python was not found' }
  const file = path.join(run.dir, 'operations-' + (operationFiles++) + '.json')
  fs.writeFileSync(file, JSON.stringify(operations))
  const env = Object.assign({}, process.env, { KAVANA_DATABASE: run.database })
  delete env.PYTHONPATH
  const done = spawnSync(pythonName, ['-I', '-B', ...flags, driverFile, run.api, file], { encoding: 'utf8', env, cwd: run.dir, maxBuffer: 1024 * 1024 * 1024, timeout })
  if (done.error) return { crashed: 'the driver did not run: ' + messageOf(done.error) }
  const errorStream = (done.stderr || '').trim()
  if (done.status !== 0) return { crashed: 'the driver stopped (' + done.status + '): ' + errorStream.split('\n').slice(-3).join(' | ') }
  let results
  try { results = JSON.parse(done.stdout) } catch (error) { return { crashed: 'the driver gave no JSON: ' + messageOf(error) } }
  return { results, errorStream }
}
export const answerOp = (method, path_, query = '', body = null, xml = false) => ({ do: 'answer', method, path: path_, query, body, xml })

// ---------------------------------------------------------------- bodies of requests
export const json = (value) => ({ kind: 'text', text: JSON.stringify(value) })
export const text = (value) => ({ kind: 'text', text: value })
export const bytes = (buffer) => ({ kind: 'b64', b64: Buffer.from(buffer).toString('base64') })
export const repeat = (prefix, unit, count, suffix) => ({ kind: 'repeat', prefix, unit, count, suffix })
export const encode = (value) => encodeURIComponent(value)

// ---------------------------------------------------------------- what every answer must be, whatever the case (15.3, and the error form of 4)
export const NOT_FOUND = 'Nothing is published at this address.'
export const FAILED = 'The request did not run.'
export const NO_QUERIES = 'This table takes no queries: its source says @restApi, and queries need @restApiOData.'
export const REFUSED = 'The row does not meet the rules of its columns.'
export const CODES = { 400: 'bad-request', 404: 'not-found', 405: 'method-not-allowed', 413: 'too-large', 422: 'refused', 500: 'failed' }
const HEADER_NAMES = ['OData-Version', 'Cache-Control', 'Content-Type', 'Allow', 'Location', 'Content-Length']
export const JSON_TYPE = 'application/json; charset=utf-8'
export const XML_TYPE = 'application/xml; charset=utf-8'
export const METHODS = ['GET', 'POST', 'PATCH', 'DELETE']

// The one place that every answer of every case passes through. Gives the words for each thing that is wrong, and the parsed body.
export function inspect(res, wantsXml) {
  const problems = []
  if (res.raised) return { problems: ['answer raised ' + res.raised], body: undefined }
  if (res.badResult) return { problems: [res.badResult], body: undefined }
  if (res.statusType !== 'int') problems.push('the status is a ' + res.statusType + ', not an int')
  if (res.headersType !== 'dict') problems.push('the headers are a ' + res.headersType + ', not a dict')
  if (res.bodyType !== 'bytes') problems.push('the body is a ' + res.bodyType + ', not bytes')
  if (problems.length > 0) return { problems, body: undefined, broken: true }
  const headers = res.headers
  if (res.headersAllText === false) problems.push('a name or a value of the headers is not a text')
  const lowered = Object.keys(headers).map((name) => name.toLowerCase())
  if (new Set(lowered).size !== lowered.length) problems.push('a header is named twice: ' + shown(Object.keys(headers)))
  if (headers['OData-Version'] !== '4.0') problems.push('the header OData-Version is ' + shown(headers['OData-Version']) + ', not "4.0"')
  if (headers['Cache-Control'] !== 'no-store') problems.push('the header Cache-Control is ' + shown(headers['Cache-Control']) + ', not "no-store"')
  for (const name of Object.keys(headers)) if (!HEADER_NAMES.includes(name)) problems.push('the header ' + name + ' is not one that the design names')
  if ('Content-Length' in headers && Number(headers['Content-Length']) !== res.bodyLength) problems.push('Content-Length says ' + headers['Content-Length'] + ', the body has ' + res.bodyLength + ' bytes')
  if (res.bodyNotUtf8) problems.push('the body is not UTF-8')
  const hasBody = res.bodyLength > 0
  if (hasBody) {
    const want = wantsXml ? XML_TYPE : JSON_TYPE
    if (headers['Content-Type'] !== want) problems.push('the header Content-Type is ' + shown(headers['Content-Type']) + ', not ' + shown(want))
  } else {
    if (res.status !== 204) problems.push('an answer with the status ' + res.status + ' has no body')
    if ('Content-Type' in headers) problems.push('an answer with no body has the header Content-Type ' + shown(headers['Content-Type']))
  }
  if (res.status === 204 && hasBody) problems.push('an answer with the status 204 has a body')
  if (res.status === 405) { if (!('Allow' in headers)) problems.push('a 405 has no header Allow') } else if ('Allow' in headers) problems.push('the header Allow stands on an answer with the status ' + res.status)
  if (res.status === 201) { if (!('Location' in headers)) problems.push('a 201 has no header Location') } else if ('Location' in headers) problems.push('the header Location stands on an answer with the status ' + res.status)
  if (res.stdout) problems.push('it printed on the standard output: ' + shown(res.stdout, 80))
  let body
  if (hasBody && !res.bodyNotUtf8 && !wantsXml) {
    try { body = JSON.parse(res.body) } catch (error) { problems.push('the body is not JSON: ' + messageOf(error)) }
    if (body !== undefined && (body === null || typeof body !== 'object' || Array.isArray(body))) problems.push('the body is not one JSON object')
  }
  // the order in which the names stand, as the shapes of 15.3 write them: a list is "@odata.context", "@odata.count", "value", "@odata.nextLink";
  // one row is "@odata.context", "id", then the columns; every row of a list of a table starts with "id"
  if (res.status < 400 && body && typeof body === 'object' && !Array.isArray(body)) {
    const keys = Object.keys(body)
    const context = body['@odata.context']
    if (keys.includes('value')) {
      const order = ['@odata.context', '@odata.count', 'value', '@odata.nextLink']
      const at = keys.map((key) => order.indexOf(key))
      if (at.includes(-1) || at.some((x, i) => i > 0 && x <= at[i - 1])) problems.push('the names of the document stand as ' + shown(keys) + ', and 15.3 writes them as ' + shown(order))
      if (typeof context === 'string' && /^\$metadata#[A-Za-z_][A-Za-z0-9_]*$/.test(context) && Array.isArray(body.value)) {
        body.value.forEach((row, place) => {
          if (row && typeof row === 'object' && !Array.isArray(row) && Object.keys(row)[0] !== 'id') problems.push('row ' + place + ' of the list starts with ' + shown(Object.keys(row)[0]) + ', not with id')
        })
      }
    } else if (typeof context === 'string' && context.endsWith('/$entity')) {
      if (keys[0] !== '@odata.context' || keys[1] !== 'id') problems.push('a row starts with ' + shown(keys.slice(0, 2)) + ', and 15.3 writes "@odata.context", "id"')
    }
  }
  if (res.status >= 400 && body && typeof body === 'object') {
    const keys = Object.keys(body)
    const error = body.error
    if (!same(keys, ['error']) || error === null || typeof error !== 'object') problems.push('an error has the form {"error": {...}}, and this is ' + shown(body, 160))
    else {
      const wantCode = CODES[res.status]
      if (wantCode === undefined) problems.push('the status ' + res.status + ' is not one that the service gives')
      else if (error.code !== wantCode) problems.push('the error code is ' + shown(error.code) + ', not ' + shown(wantCode))
      if (typeof error.message !== 'string' || error.message === '') problems.push('the error has no message')
      const wantKeys = res.status === 422 ? ['code', 'details', 'message'] : ['code', 'message']
      if (!same(Object.keys(error).sort(), wantKeys)) problems.push('the error holds the names ' + shown(Object.keys(error).sort()) + ', not ' + shown(wantKeys))
      if (res.status === 404 && error.message !== NOT_FOUND) problems.push('the message of a 404 is ' + shown(error.message) + ', not ' + shown(NOT_FOUND))
      if (res.status === 500 && error.message !== FAILED) problems.push('the message of a 500 is ' + shown(error.message) + ', not ' + shown(FAILED))
      if (res.status === 422) {
        if (error.message !== REFUSED) problems.push('the message of a 422 is ' + shown(error.message) + ', not ' + shown(REFUSED))
        const details = error.details
        if (!Array.isArray(details) || details.length === 0) problems.push('a 422 has no details')
        else for (const d of details) if (!same(Object.keys(d).sort(), ['code', 'message', 'target']) || typeof d.code !== 'string' || typeof d.target !== 'string' || typeof d.message !== 'string') problems.push('a detail is not {code, target, message}: ' + shown(d))
      }
    }
  }
  if (res.status < 400 && body && typeof body === 'object' && 'error' in body) problems.push('an answer with the status ' + res.status + ' holds an error')
  return { problems, body }
}

// ---------------------------------------------------------------- the SQL that reached the database, from all the cases
export const recorded = []
export const hostile = { count: 0 }

// ---------------------------------------------------------------- cases
// A case: { title, method, path, query, body, expect, effect, xml, hostile }.
//   expect: an object or a function of the state; its parts: status, json (the whole body), ids (the ids of the rows of a list, in order),
//           code (the error code, which the status gives anyway), message (exact, or a RegExp), headers ({name: value}), allow (the methods
//           that Allow names), place (the number that a filter error ends with), trace (a RegExp that the error stream holds), check (a function
//           of the parsed body that gives words for what is wrong).
//   effect: what the case changes in the state of the tables; it is told to the check, and the whole state is compared after the case.
// Everything of a case runs in one process of python, in the order in which the cases stand.
export function evaluate(res, c, state) {
  const wantsXml = !!c.xml
  const { problems, body, broken } = inspect(res, wantsXml)
  // what a case expects is worked out first, also when the answer is none: a case that adds a row tells the row that its effect puts into the state
  const want = typeof c.expect === 'function' ? c.expect(state) : c.expect || {}
  if (res.raised || res.badResult || broken) return problems
  if (want.status !== undefined && res.status !== want.status) problems.push('the status is ' + res.status + ', expected ' + want.status + (body && body.error ? ' (' + shown(body.error, 200) + ')' : ''))
  if (want.statusIn !== undefined && !want.statusIn.includes(res.status)) problems.push('the status is ' + res.status + ', expected one of ' + want.statusIn.join(', ') + (body && body.error ? ' (' + shown(body.error, 200) + ')' : ''))
  if (want.json !== undefined) {
    const d = firstDifference(body, want.json)
    if (d) problems.push('the body differs: ' + d)
  }
  if (want.ids !== undefined) {
    const got = body && Array.isArray(body.value) ? body.value.map((r) => r.id) : 'no list'
    if (!same(got, want.ids)) problems.push('the ids are ' + shown(got, 400) + ', expected ' + shown(want.ids, 400))
  }
  if (want.message !== undefined) {
    const message = body && body.error ? body.error.message : undefined
    const ok = want.message instanceof RegExp ? typeof message === 'string' && want.message.test(message) : message === want.message
    if (!ok) problems.push('the message is ' + shown(message, 300) + ', expected ' + (want.message instanceof RegExp ? String(want.message) : shown(want.message, 300)))
  }
  if (want.place !== undefined) {
    const message = body && body.error ? body.error.message : ''
    const found = /\(at character ([0-9]+) of \$filter\)$/.exec(message || '')
    if (!found) problems.push('the message does not end with (at character <n> of $filter): ' + shown(message, 200))
    else if (want.place !== true && Number(found[1]) !== want.place) problems.push('the message names the character ' + found[1] + ', expected ' + want.place)
  }
  if (want.headers) for (const [name, value] of Object.entries(want.headers)) if (res.headers[name] !== value) problems.push('the header ' + name + ' is ' + shown(res.headers[name]) + ', expected ' + shown(value))
  if (want.allow) {
    const got = (res.headers.Allow || '').split(',').map((x) => x.trim()).filter(Boolean)
    if (!same([...got].sort(), [...want.allow].sort()) || new Set(got).size !== got.length) problems.push('the header Allow is ' + shown(res.headers.Allow) + ', expected the methods ' + want.allow.join(', '))
  }
  if (want.trace) {
    if (!want.trace.test(res.stderr)) problems.push('the error stream does not hold ' + String(want.trace) + ': ' + shown(res.stderr, 120))
    if (res.body && want.trace.test(res.body)) problems.push('the answer holds ' + String(want.trace) + ': the trace is in the answer')
  } else if (res.stderr && !want.stderrAny) problems.push('it wrote on the error stream: ' + shown(res.stderr, 120))
  if (want.noLeak) for (const word of want.noLeak) if (res.body && res.body.includes(word)) problems.push('the answer holds ' + shown(word) + ', which belongs on the error stream')
  if (want.xml) problems.push(...want.xml(res.xml, res))
  if (want.check && body) { const words = want.check(body, res); if (words) problems.push(...(Array.isArray(words) ? words : [words])) }
  if (want.noCount && body && '@odata.count' in body) problems.push('the answer has @odata.count, which was not asked for')
  if (want.nextLink !== undefined && body) {
    const got = '@odata.nextLink' in body ? body['@odata.nextLink'] : null
    if (got !== want.nextLink) problems.push('the next link is ' + shown(got) + ', expected ' + shown(want.nextLink))
  }
  return problems
}

// Runs the cases of a group in one process of python. options: track (compare the content of every table after every case), entries (give
// the entries their functions), loadFirst (call odata.load() before the first case, as the server does at its start), flags.
export function runCases(label, run, cases, options = {}) {
  const tally = new Tally(label)
  const operations = [setupOp(run.project)]
  // what is done before the first case: the functions of the entries are given to odata.entries, odata.load() is called as the server does at
  // its start, in the order that the case wants (the default is: the functions first, then the load)
  const prepare = options.prepare || [...(options.entries ? [entriesOp(run.project)] : []), ...(options.loadFirst ? [{ do: 'load' }] : [])]
  operations.push(...prepare)
  const at = []
  for (const c of cases) {
    at.push(operations.length)
    operations.push(answerOp(c.method, c.path, c.query ?? '', c.body ?? null, !!c.xml))
    if (options.track) operations.push({ do: 'dump' })
  }
  const afterStart = operations.length
  if (options.after) operations.push(...options.after)
  const done = runOperations(run, operations, { flags: options.flags })
  if (done.crashed) {
    for (const c of cases) tally.case(c.title, [done.crashed])
    tally.done()
    return { tally, done, results: null, afterResults: null }
  }
  const results = done.results
  const afterResults = results.slice(afterStart)
  if (results[0].error) {
    for (const c of cases) tally.case(c.title, ['the setup of the project failed: ' + results[0].error])
    tally.done()
    return { tally, done, results, afterResults }
  }
  for (let i = 0; i < prepare.length; i++) {
    const result = results[1 + i]
    const trouble = result.error ? result.error : result.value && result.value.raised ? 'load() raised ' + result.value.raised + ': ' + result.value.message : null
    if (trouble) {
      for (const c of cases) tally.case(c.title, ['the preparation of the run (' + prepare[i].do + ') failed: ' + trouble])
      tally.done()
      return { tally, done, results, afterResults }
    }
  }
  const state = options.track ? freshState(run.project) : null
  cases.forEach((c, i) => {
    const result = results[at[i]]
    let problems
    if (result.error) {
      problems = ['the driver could not run the case: ' + result.error]
      if (options.track && typeof c.expect === 'function') c.expect(state)
    } else {
      const res = result.value
      problems = evaluate(res, c, state)
      recorded.push({ label, title: c.title, method: c.method, status: res.status, statements: res.sql || [], payloads: c.payloads || [] })
      if (c.hostile) hostile.count += 1
    }
    if (options.track) {
      if (c.effect) c.effect(state)
      const dumped = results[at[i] + 1]
      if (!dumped || dumped.error) problems.push('the tables could not be read: ' + (dumped ? dumped.error : 'no answer'))
      else {
        const got = dumpAsState(dumped.value)
        for (const name of Object.keys(state)) {
          const d = firstDifference(got[name], state[name], 'the table ' + name)
          if (d) { problems.push('the content of the tables is not as it must be after the case: ' + d); break }
        }
      }
    }
    tally.case(c.title, problems)
  })
  tally.done()
  return { tally, done, results, afterResults }
}

// The driver must end with nothing on its error stream, under -W error -X dev: no warning, and no database left open.
export function quiet(label, done) {
  if (!done || !done.results) return
  expect(haveOdata() && done.errorStream === '', label + ': the driver ends with nothing on its error stream', haveOdata() ? 'it wrote: ' + shown(done.errorStream, 300) : 'odata.py is not in the template')
}

// ---------------------------------------------------------------- the reading of a query, as the design says (for following a link)
// Gives a list of [name, value] with both sides decoded, or throws.
export function decodeQuery(query) {
  const out = []
  for (const part of query.split('&')) {
    if (part === '') continue
    const at = part.indexOf('=')
    const name = at < 0 ? part : part.slice(0, at)
    const value = at < 0 ? '' : part.slice(at + 1)
    out.push([decodePart(name), decodePart(value)])
  }
  return out
}
export function decodePart(text) {
  const pieces = text.replaceAll('+', ' ').split(/(%[0-9A-Fa-f]{2})/)
  const bytesList = []
  for (let i = 0; i < pieces.length; i++) {
    if (i % 2 === 1) bytesList.push(parseInt(pieces[i].slice(1), 16))
    else {
      if (pieces[i].includes('%')) throw new Error('a % that is no escape')
      for (const b of Buffer.from(pieces[i], 'utf8')) bytesList.push(b)
    }
  }
  return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bytesList))
}
