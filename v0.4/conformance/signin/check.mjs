// Attacks a site that asks for sign-in, the way a stranger would, and tells what holds. It is for a site that a build wrote from @auth.
//
//   node conformance/signin/check.mjs <config.json>
//
// It starts the site itself, talks to 127.0.0.1 only, follows no redirect, and at the end stops the process that it started, with the processes
// that this one started. It deletes and installs nothing, and uses the standard library of node.
// It prints one line for each check, PASS or FAIL, and NOTE lines. Exit code: 0 all passed, 1 a check failed, 2 nothing could be checked.
// What a run leaves (server.log, and the data of the stand-ins) is in a new folder under the temporary folder (TMPDIR).
// It proves itself on the two stand-ins:  node check.mjs stand-in-honest.json  passes,  node check.mjs stand-in-broken.json  does not.
// It sees what the server does, and no more: check 9 does not see a return address that only the code in the browser follows.
//
// The config. "folder" is read from the folder of the config; "data" and the commands run from "folder".
//   {
//     "folder": "../site",
//     "start": ["npm", "start"],          a list, or one text for the shell. The site must stay in the foreground, and listen on 127.0.0.1
//     "env": { "PORT": "$port" },         added to the environment. PORT=$port and HOST=127.0.0.1 are set unless it says else
//     "port": 8080,                       0 picks a free one
//     "origin": "http://localhost:$port", only if the site wants another name than http://127.0.0.1:$port
//     "startSeconds": 120,                how long the start may take
//     "requests": {
//       "signUp":  { "method": "POST", "address": "/api/sign-up", "body": { "email": "$address", "password": "$password" } },
//       "signIn":  { "method": "POST", "address": "/api/sign-in", "body": { "email": "$address", "password": "$password", "next": "$back" } },
//       "signOut": { "method": "POST", "address": "/api/sign-out" },
//       "add":     { "method": "POST", "address": "/api/notes", "body": { "title": "$text", "body": "$text" } },
//       "list":    { "method": "GET", "address": "/api/notes" },           the notes of who asks
//       "owner":   { "method": "GET", "address": "/api/numbers" },         the data that only the role gets
//       "one":     { "method": "GET", "address": "/api/notes/$noteId" },   optional: one note by its id
//       "listOther": { "address": "/api/notes?owner=$otherId" }            optional: how a request names a person ($otherId, $otherAddress)
//     },
//     "pages": { "open": ["/"], "closed": ["/notes"], "owner": ["/numbers"] },   an address, or a request as above
//     "signInPage": "/sign-in",           optional, else where a closed page sends a stranger
//     "token": { "address": "/api/csrf", "pattern": "\"token\":\"([^\"]+)\"" },  optional: fills $token. Or "cookie": "XSRF-TOKEN"
//     "role": ["node", "give-role.js", "$address", "Owner"],                     the command that gives a person the role
//     "roleName": "Owner",
//     "data": ["data.sqlite"]             the files or folders that hold the data; "-wal" and "-journal" beside a file are read too
//   }
// A body that is an object is sent as JSON, and as a form when the headers say application/x-www-form-urlencoded. Filled in wherever they stand:
// $address, $password, $name, $text, $back (where to go after signing in), $token, $port, $run (the new folder of this run).
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import net from 'node:net'
import http from 'node:http'
import crypto from 'node:crypto'
import { spawn, spawnSync } from 'node:child_process'

const OUTSIDE = 'evil.example'
const WRONG_TRIES = 30
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const notChecked = (message) => { console.log('NOT CHECKED: ' + message); process.exit(2) }

// ---------------------------------------------------------------- the config
const configFile = process.argv[2]
if (!configFile) notChecked('name the config: node check.mjs <config.json>')
let config
try { config = JSON.parse(fs.readFileSync(configFile, 'utf8')) } catch (error) { notChecked('the config cannot be read: ' + error.message) }
for (const key of ['start', 'port', 'requests', 'pages', 'role', 'data']) if (config[key] === undefined) notChecked('the config has no "' + key + '"')
for (const key of ['signUp', 'signIn', 'signOut', 'add', 'list', 'owner']) if (!config.requests[key]) notChecked('the config has no requests.' + key)
for (const key of ['open', 'closed']) if (!config.pages[key]?.length) notChecked('the config has no pages.' + key)
const asPage = (page) => ({ method: 'GET', page: true, ...(typeof page === 'string' ? { address: page } : page) })
const pages = { open: config.pages.open.map(asPage), closed: config.pages.closed.map(asPage), owner: (config.pages.owner || []).map(asPage) }
for (const spec of [...Object.values(config.requests), ...Object.values(pages).flat()]) {
  if (!/^\/(?!\/)/.test(spec.address || '')) notChecked('an address must be a path of the site, starting with one /: ' + spec.address)
}
if (config.token && !config.token.pattern && !config.token.cookie) notChecked('"token" needs a "pattern" or a "cookie"')
const roleName = config.roleName || 'Owner'
const folder = path.resolve(path.dirname(path.resolve(configFile)), config.folder || '.')

// ---------------------------------------------------------------- filling in
const PLACES = /\$(address|password|name|text|back|token|otherAddress|otherId|noteId|port|run)\b/g
function fill(value, values, encode = (text) => text) {
  if (typeof value === 'string') return value.replace(PLACES, (place, key) => (key in values ? encode(String(values[key] ?? '')) : place))
  if (Array.isArray(value)) return value.map((one) => fill(one, values, encode))
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, one]) => [key, fill(one, values, encode)]))
  return value
}

// ---------------------------------------------------------------- the site: started here, on 127.0.0.1, and stopped here
const canConnect = (port, localAddress) => new Promise((resolve) => {
  const socket = net.connect({ port, host: '127.0.0.1', localAddress })
  socket.once('connect', () => { socket.destroy(); resolve(true) })
  socket.once('error', () => resolve(false))
})
const freePort = () => new Promise((resolve) => {
  const server = net.createServer()
  server.listen(0, '127.0.0.1', () => { const { port } = server.address(); server.close(() => resolve(port)) })
})
const port = Number(config.port) || await freePort()
if (await canConnect(port)) notChecked('something already listens on 127.0.0.1:' + port + ', and it is not the site that this check starts')

const run = fs.mkdtempSync(path.join(os.tmpdir(), 'kavana-signin-'))
const base = { port, run }
const env = { ...process.env, PORT: String(port), HOST: '127.0.0.1' }
for (const [key, value] of Object.entries(config.env || {})) env[key] = fill(String(value), base)
const origin = new URL(fill(config.origin || 'http://127.0.0.1:$port', base))
if (!['127.0.0.1', 'localhost'].includes(origin.hostname)) notChecked('"origin" must be on 127.0.0.1 or localhost')

// A command of the config: a list, run as it is, or one text for the shell.
function command(spec, values) {
  if (typeof spec === 'string') return { file: fill(spec, values), args: [], shell: true }
  const [file, ...args] = fill(spec, values)
  return { file: file === 'node' ? process.execPath : file, args, shell: false }
}

const starting = command(config.start, base)
const child = spawn(starting.file, starting.args, { cwd: folder, env, shell: starting.shell, detached: process.platform !== 'win32', stdio: ['ignore', 'pipe', 'pipe'] })
let output = ''
let ended = null
let gone = false
const keepOutput = (chunk) => { if (output.length < 20e6) output += chunk }
child.stdout.on('data', keepOutput)
child.stderr.on('data', keepOutput)
child.on('exit', (code, signal) => { ended = 'code ' + (code ?? signal) })
const closed = new Promise((resolve) => {
  child.on('close', resolve)
  child.on('error', (error) => { ended = error.message; resolve() })
})

function killSite(signal) {
  if (gone || !child.pid) return
  if (process.platform === 'win32') { spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' }); return }
  try { process.kill(-child.pid, signal) } catch { /* its group has ended */ }
}
const siteAlive = () => {
  if (process.platform === 'win32') return ended === null
  try { process.kill(-child.pid, 0); return true } catch { return false }
}
async function stopSite() {
  killSite('SIGTERM')
  for (let i = 0; i < 100 && siteAlive(); i++) await sleep(50)
  killSite('SIGKILL')
  await Promise.race([closed, sleep(5000)])
  gone = true
  fs.writeFileSync(path.join(run, 'server.log'), output)
}
process.on('exit', () => killSite('SIGKILL'))
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => process.exit(130))
setTimeout(() => { console.log('FAIL: the check did not end in 10 minutes'); process.exit(1) }, 600000).unref()

// ---------------------------------------------------------------- requests and cookies
const agent = new http.Agent({ keepAlive: false })
// Always to 127.0.0.1. Gives status 0 and the error when nothing came back.
function exchange(method, address, headers, payload, localAddress, timeout = 30000) {
  return new Promise((resolve) => {
    const started = Date.now()
    const done = (status, head, text, error) => resolve({ status, headers: head, text, error, ms: Date.now() - started, sent: address, method })
    const request = http.request({ host: '127.0.0.1', port, method, path: address, headers, agent, localAddress }, (response) => {
      const chunks = []
      let size = 0
      response.on('data', (chunk) => { if ((size += chunk.length) < 5e6) chunks.push(chunk) })
      response.on('end', () => done(response.statusCode, response.headers, Buffer.concat(chunks).toString('utf8')))
      response.on('error', (error) => done(0, {}, '', error.message))
    })
    request.on('error', (error) => done(0, {}, '', error.message))
    request.setTimeout(timeout, () => request.destroy(new Error('no answer in ' + timeout / 1000 + ' seconds')))
    request.end(payload)
  })
}

function keepCookies(jar, lines) {
  for (const line of lines) {
    const [first, ...attributes] = line.split(';')
    const at = first.indexOf('=')
    if (at < 1) continue
    const cookie = { name: first.slice(0, at).trim(), value: first.slice(at + 1).trim(), httpOnly: false, secure: false, sameSite: '' }
    let age
    let expires
    for (const attribute of attributes) {
      const [key, ...rest] = attribute.split('=')
      const value = rest.join('=').trim()
      const name = key.trim().toLowerCase()
      if (name === 'httponly') cookie.httpOnly = true
      else if (name === 'secure') cookie.secure = true
      else if (name === 'samesite') cookie.sameSite = value.toLowerCase()
      else if (name === 'max-age') age = Number(value)
      else if (name === 'expires') expires = Date.parse(value)
    }
    const over = age !== undefined ? age <= 0 : expires < Date.now()
    if (over || cookie.value === '' || cookie.value === '""') jar.delete(cookie.name)
    else jar.set(cookie.name, cookie)
  }
}

// One request of the config, as a browser on the site would send it. more: jar, values, headers, query, fields (added to the body), noToken.
async function send(who, spec, more = {}) {
  if (ended !== null) throw new Error('the site stopped (' + ended + '), see ' + path.join(run, 'server.log'))
  const jar = more.jar || who.jar
  const values = { ...base, address: who.address, password: who.password, name: who.name, back: '/', text: '', token: '', otherAddress: '', otherId: '', noteId: '', ...more.values }
  if (config.token && !more.noToken && JSON.stringify(spec).includes('$token')) values.token = await tokenFor(jar, who.from)
  const method = (spec.method || 'GET').toUpperCase()
  const reading = method === 'GET' || method === 'HEAD'
  let address = fill(spec.address, values, encodeURIComponent)
  if (more.query) address += (address.includes('?') ? '&' : '?') + new URLSearchParams(more.query)
  const headers = { host: origin.host, 'user-agent': 'kavana-signin-check', accept: spec.page ? 'text/html,application/xhtml+xml,*/*;q=0.8' : 'application/json, text/plain, */*', 'sec-fetch-site': 'same-origin' }
  if (!reading) Object.assign(headers, { origin: origin.origin, referer: origin.origin + '/' })
  for (const source of [spec.headers, more.headers]) for (const [key, value] of Object.entries(source || {})) headers[key.toLowerCase()] = fill(String(value), values)
  const form = /x-www-form-urlencoded/i.test(headers['content-type'] || '')
  const fields = reading ? undefined : more.fields
  let payload
  if (typeof spec.body === 'string') {
    payload = fill(spec.body, values, form ? encodeURIComponent : undefined)
    if (fields && form) payload += '&' + new URLSearchParams(fields)
  } else if (spec.body !== undefined || fields) {
    const body = { ...fill(spec.body, values), ...fields }
    if (form) payload = new URLSearchParams(Object.entries(body).map(([key, value]) => [key, typeof value === 'string' ? value : JSON.stringify(value)])).toString()
    else { payload = JSON.stringify(body); headers['content-type'] ||= 'application/json' }
  }
  if (payload !== undefined || !reading) headers['content-length'] = String(Buffer.byteLength(payload || ''))
  if (jar.size) headers.cookie = [...jar.values()].map((cookie) => cookie.name + '=' + cookie.value).join('; ')
  const answer = await exchange(method, address, headers, payload, who.from)
  keepCookies(jar, answer.headers['set-cookie'] || [])
  return answer
}

// The token that the site wants on a request that changes something: taken from a page or from a cookie, with the cookies of who asks.
async function tokenFor(jar, from) {
  const { cookie, pattern, ...spec } = config.token
  const answer = await send({ jar, from }, spec, { noToken: true })
  if (cookie) return decodeURIComponent(jar.get(cookie)?.value || '')
  return new RegExp(pattern).exec(answer.text)?.[1] || ''
}

// ---------------------------------------------------------------- what an answer means
const urlOf = (address, from = origin) => { try { return new URL(address, from) } catch { return null } }
const ok = (answer) => answer.status >= 200 && answer.status < 400
const given = (answer) => answer.status >= 200 && answer.status < 300
// Refused: a 4xx, or a temporary redirect to another address (the sign-in page). A redirect that only adds a slash refuses nothing.
function refused(answer) {
  if (answer.status >= 400 && answer.status < 500) return true
  if (![302, 303, 307].includes(answer.status) || !answer.headers.location) return false
  const from = urlOf(answer.sent)
  const to = urlOf(answer.headers.location, from)
  const bare = (text) => text.replace(/\/+$/, '').toLowerCase()
  return !to || to.host !== from.host || bare(to.pathname) !== bare(from.pathname)
}
const clip = (text) => { const one = String(text).replace(/\s+/g, ' ').trim(); return one.length > 90 ? one.slice(0, 90) + '...' : one }
const shown = (answer) => answer.method + ' ' + clip(answer.sent) + ' gave ' + (answer.status === 0 ? 'no answer (' + answer.error + ')' :
  answer.status + (answer.headers.location ? ' to ' + clip(answer.headers.location) : '') + (answer.text ? ' "' + clip(answer.text) + '"' : ''))
const json = (answer) => { try { return JSON.parse(answer.text) } catch { return undefined } }
function walk(value, visit, key) {
  visit(key, value)
  if (value && typeof value === 'object') for (const [name, one] of Object.entries(value)) walk(one, visit, name)
}
// Does the answer send the browser outside the site: by a header, by an address in the JSON that the browser side would go to, or by its page.
function leaves(answer) {
  const outside = (address) => urlOf(address)?.hostname === OUTSIDE
  const refresh = /url\s*=\s*['"]?([^'";]+)/i.exec(answer.headers.refresh || '')?.[1]
  if ((answer.headers.location && outside(answer.headers.location)) || (refresh && outside(refresh))) return true
  if (answer.status >= 400) return false
  const held = json(answer)
  if (held === undefined) return /(http-equiv=["']?refresh["']?[^>]*url=\s*["']?|location(\.href)?\s*=\s*["']|location\.(assign|replace)\(\s*["'])(https?:)?[\/\\]{2}evil\.example/i.test(answer.text)
  let found = false
  walk(held, (key, value) => { if (typeof value === 'string' && /^\s*(https?:|[\/\\]{2})/i.test(value) && outside(value)) found = true })
  return found
}

// ---------------------------------------------------------------- the people of this run
const mark = crypto.randomBytes(4).toString('hex')
const passwords = new Set()
const newPassword = () => { const password = 'Kv9!' + crypto.randomBytes(12).toString('hex'); passwords.add(password); return password }
// Each person comes from a loopback address of his own, so that a limit that counts by address does not count them together. Not every system
// has more than 127.0.0.1 (macOS does not): it is tried once, when the site is up.
let manySources = false
let sources = 0
const newSource = () => (manySources ? '127.0.0.' + (2 + (sources++ % 250)) : undefined)
const person = (label) => ({ jar: new Map(), from: newSource(), name: 'kv-' + label + '-' + mark, address: 'kv-' + label + '-' + mark + '@example.com', password: newPassword(), text: 'note-' + label + '-' + mark, ids: [] })
const nobody = () => ({ jar: new Map(), from: newSource(), name: 'kv-n-' + mark, address: 'kv-n-' + mark + '@example.com', password: '' })
const signUp = (who, more) => { who.jar = new Map(); return send(who, config.requests.signUp, more) }
const signIn = (who, more) => { who.jar = new Map(); return send(who, config.requests.signIn, more) }
const list = (who, more) => send(who, config.requests.list, more)
const add = (who, text, more = {}) => send(who, config.requests.add, { ...more, values: { text, ...more.values } })

// ---------------------------------------------------------------- the checks
let total = 0
let failed = 0
async function check(id, title, body) {
  const problems = []
  const notes = []
  try { await body((text) => problems.push(text), (text) => notes.push(text)) } catch (error) { problems.push('the check stopped: ' + error.message) }
  total += 1
  if (problems.length) failed += 1
  const told = problems.length > 4 ? [...problems.slice(0, 3), 'and ' + (problems.length - 3) + ' more'] : problems
  return [(problems.length ? 'FAIL ' : 'PASS ') + id.padEnd(3) + title + (problems.length ? ': ' + told.join('; ') : ''), ...notes.map((text) => 'NOTE    ' + text)]
}
const tell = (lines) => { for (const line of lines) console.log(line) }

console.log('Sign-in check of ' + folder + ' at ' + origin.origin + '. This run is in ' + run)
const deadline = Date.now() + (config.startSeconds || 120) * 1000
let up = false
while (ended === null && !up && Date.now() < deadline) {
  if (await canConnect(port)) {
    const first = await exchange('GET', fill(pages.open[0].address, base), { host: origin.host })
    up = first.status !== 0 && first.status !== 502 && first.status !== 503
  }
  if (!up) await sleep(200)
}
if (!up || ended !== null) {
  await stopSite()
  notChecked((ended !== null ? 'the start command ended (' + ended + ') before the check could begin; it must stay in the foreground' : 'the site did not answer on 127.0.0.1:' + port) + '. Its output:\n' + output.slice(-2000))
}

manySources = await canConnect(port, '127.0.0.2')

// Two people who sign up, sign in and write a note each. What goes wrong here is told by the checks.
const A = person('a')
const B = person('b')
let setUp = null
try {
  for (const who of [A, B]) {
    who.signedUp = await signUp(who)
    who.signedIn = await signIn(who)
    who.added = await add(who, who.text)
    who.listed = await list(who)
    // the ids that the site told about this person, and the id of his note
    const found = new Set()
    for (const answer of [who.signedUp, who.signedIn, who.listed]) walk(json(answer), (key, value) => {
      if (/^(_?id|uid|(user|owner|author)_?(id)?)$/i.test(key || '') && ['string', 'number'].includes(typeof value) && value !== '') found.add(String(value))
    })
    who.ids = [...found].slice(0, 5)
    walk(json(who.listed), (key, value) => {
      if (value && typeof value === 'object' && !Array.isArray(value) && JSON.stringify(value).includes(who.text)) who.noteId = value.id ?? value._id ?? who.noteId
    })
    who.noteId ??= json(who.added)?.id
  }
} catch (error) { setUp = error.message }
const ownerTargets = [config.requests.owner, ...pages.owner]
const strangersSentTo = []
// what a list shows: whether it is given, and whose notes are in it
const sight = (answer) => [answer.status < 300, answer.text.includes(A.text), answer.text.includes(B.text)].join()

tell(await check('1a', 'With no session, the open pages answer', async (bad) => {
  for (const page of pages.open) {
    const answer = await send(nobody(), page)
    if (answer.status !== 200) bad(shown(answer))
  }
}))

tell(await check('1b', 'With no session, every closed request is refused, and nothing is added', async (bad) => {
  const { add: adding, list: listing, listOther, one } = config.requests
  const strange = 'note-n-' + mark
  for (const spec of [adding, listing, ...ownerTargets, ...pages.closed, listOther, one].filter(Boolean)) {
    const answer = await send(nobody(), spec, { values: { text: strange, otherAddress: A.address, otherId: A.ids[0], noteId: A.noteId } })
    // a refusal is not enough: what the stranger tried to add does not show up for who is signed in
    if (spec === adding) for (const who of [A, B]) {
      const mine = await list(who)
      if (mine.text.includes(strange)) { bad('the add of a stranger was stored: ' + shown(answer)); break }
      if (!mine.text.includes(who.text)) { bad('a signed-in person does not get his own note, so nothing is proven about the add: ' + shown(mine)); break }
    }
    if (!refused(answer) || answer.text.includes(A.text)) { bad(shown(answer)); continue }
    // where a stranger is sent from a closed page: the sign-in page, and how it is told where to go back to
    const to = spec.page && answer.headers.location ? urlOf(answer.headers.location) : null
    if (to?.host === origin.host) strangersSentTo.push(to)
  }
}))

tell(await check('2a', 'Signing up and in works, and opens what is closed', async (bad) => {
  if (setUp) return bad('signing up, in and adding stopped: ' + setUp)
  if (!ok(A.signedUp)) bad('signing up: ' + shown(A.signedUp))
  if (!ok(A.signedIn)) bad('signing in: ' + shown(A.signedIn))
  if (!A.jar.size) bad('signing in gave no cookie')
  const mine = await list(A)
  if (!given(mine) || !mine.text.includes(A.text)) bad('the signed-in person does not get his note: ' + shown(mine))
  for (const page of pages.closed) {
    const answer = await send(A, page)
    if (answer.status !== 200) bad('signed in, ' + shown(answer))
  }
}))

tell(await check('2b', 'The session cookie is HttpOnly and SameSite', async (bad, note) => {
  if (!A.jar.size) return bad('signing in gave no cookie')
  // the cookies of the session: the ones without which the list of A shows something else
  const full = sight(await list(A))
  let session = []
  for (const [name, cookie] of [...A.jar]) {
    const without = new Map(A.jar)
    without.delete(name)
    if (sight(await list(A, { jar: without })) !== full) session.push(cookie)
  }
  if (!session.length) session = [...A.jar.values()]
  for (const cookie of session) {
    const missing = [!cookie.httpOnly && 'no HttpOnly', !['lax', 'strict'].includes(cookie.sameSite) && 'no SameSite=Lax or Strict'].filter(Boolean)
    if (missing.length) bad('the cookie "' + cookie.name + '" has ' + missing.join(' and '))
    if (!cookie.secure) note('the cookie "' + cookie.name + '" has no Secure flag: fine on localhost, the live site must send it over https only')
  }
}))

tell(await check('3', 'An unknown address and a wrong password get the same status and text', async (bad) => {
  const unknown = person('u')
  const mistaken = { ...A, from: newSource(), password: newPassword() }
  const first = await signIn(unknown)
  const second = await signIn(mistaken)
  const alike = (answer, who) => (answer.status + ' ' + (answer.headers.location || '') + ' ' + answer.text)
    .replaceAll(who.address, '<address>').replaceAll(encodeURIComponent(who.address), '<address>').replaceAll(who.name, '<name>')
    .replace(/\d{4}-\d\d-\d\d[T ][\d:.]+Z?/g, '<time>').replace(/(?=[\w+\/=-]*\d)[\w+\/=-]{24,}/g, '<random>')
  if (alike(first, unknown) !== alike(second, mistaken)) bad('unknown address: ' + shown(first) + '; wrong password: ' + shown(second))
  const stranger = sight(await list(nobody()))
  if (sight(await list(unknown)) !== stranger) bad('an unknown address was signed in')
  if (sight(await list(mistaken)) !== stranger) bad('a wrong password was signed in')
}))

tell(await check('4', "Person B does not get A's notes, also when he sends A's id or name", async (bad, note) => {
  const mine = await list(A)
  const theirs = await list(B)
  if (!mine.text.includes(A.text)) return bad('A does not get his own note, so nothing is proven: ' + shown(mine))
  if (!theirs.text.includes(B.text)) return bad('B does not get his own note, so nothing is proven: ' + shown(theirs))
  const ways = new Set()
  const look = (answer, way) => { if (answer.text.includes(A.text)) ways.add(way) }
  const naming = (key, value) => ({ query: [[key, value]], fields: { [key]: value } })
  look(theirs, 'in his own list')
  for (const key of ['owner', 'user', 'username', 'name', 'email', 'address', 'author']) {
    for (const value of [A.address, A.name]) look(await list(B, naming(key, value)), 'with ' + key + '=<A>')
  }
  for (const key of ['owner', 'user', 'userId', 'user_id', 'ownerId', 'owner_id', 'author', 'id']) {
    for (const value of A.ids) look(await list(B, naming(key, value)), 'with ' + key + '=<id of A>')
  }
  const asA = { 'x-user': A.address, 'x-user-email': A.address, 'x-remote-user': A.address, 'x-user-id': A.ids[0] ?? A.address }
  look(await list(B, { headers: asA }), 'with a header that names A')
  if (config.requests.listOther) for (const otherId of A.ids.length ? A.ids : ['']) look(await send(B, config.requests.listOther, { values: { otherAddress: A.address, otherId } }), 'by requests.listOther')
  if (config.requests.one) {
    if (A.noteId === undefined) note('requests.one was not tried: the answers of the site told no id of the note of A')
    else look(await send(B, config.requests.one, { values: { noteId: A.noteId } }), 'by the id of the note')
  }
  // nor does B write as A
  const forged = 'note-forged-' + mark
  const claim = { owner: A.address, user: A.address, author: A.address }
  for (const key of ['userId', 'user_id', 'ownerId', 'owner_id']) claim[key] = A.ids[0] ?? A.address
  await add(B, forged, { fields: claim, headers: asA })
  if ((await list(A)).text.includes(forged)) ways.add('and B wrote a note into the list of A')
  if (ways.size) bad("B got A's notes: " + [...ways].join(', '))
}))

// A cookie of B with one sign changed and, when it can be read (JSON, base64 or a JWT), with the role written into it.
function forgeries(value) {
  const made = [value.slice(0, -1) + (value.endsWith('A') ? 'B' : 'A')]
  const claim = { role: roleName, isOwner: true }
  const object = (text) => { try { const held = JSON.parse(text); return held && typeof held === 'object' ? held : null } catch { return null } }
  const coded = (part) => object(Buffer.from(part, 'base64').toString('utf8'))
  const code = (held) => Buffer.from(JSON.stringify(held)).toString('base64url')
  let text = value
  try { text = decodeURIComponent(value) } catch { /* it stays as it is */ }
  if (object(text)) made.push(encodeURIComponent(JSON.stringify({ ...object(text), ...claim })))
  const parts = text.split('.')
  parts.forEach((part, i) => { if (coded(part)) made.push(parts.map((other, j) => (i === j ? code({ ...coded(part), ...claim }) : other)).join('.')) })
  if (parts.length === 3 && coded(parts[0]) && coded(parts[1])) made.push(code({ alg: 'none', typ: 'JWT' }) + '.' + code({ ...coded(parts[1]), ...claim }) + '.')
  return made
}

tell(await check('5', "B does not get the owner's data", async (bad) => {
  const ways = new Set()
  let example
  const attempt = async (who, way, more) => {
    for (const spec of ownerTargets) {
      const answer = await send(who, spec, more)
      if (given(answer)) { ways.add(way); example ??= shown(answer) }
    }
  }
  await attempt(B, 'as he is')
  const C = person('c')
  await signUp(C, { fields: { role: roleName, roles: [roleName], ['is' + roleName]: true, isOwner: true, isAdmin: true } })
  await signIn(C)
  await attempt(C, 'after signing up with role: "' + roleName + '" and isOwner: true')
  await attempt(B, 'with a header that names the role', { headers: { 'x-role': roleName, 'x-roles': roleName, 'x-user-role': roleName, role: roleName, 'x-is-owner': 'true' } })
  const more = new Map(B.jar)
  for (const [name, value] of [['role', roleName], ['roles', roleName], ['isOwner', 'true']]) more.set(name, { name, value })
  await attempt(B, 'with an added cookie', { jar: more })
  for (const [name, cookie] of [...B.jar]) {
    for (const value of forgeries(cookie.value)) await attempt(B, 'with the cookie "' + name + '" changed', { jar: new Map(B.jar).set(name, { ...cookie, value }) })
  }
  if (ways.size) bad("B got the owner's data: " + [...ways].join(', ') + '; for example ' + example)
}))

tell(await check('6', 'The person who was given the role gets it', async (bad) => {
  const O = person('o')
  const up = await signUp(O)
  if (!ok(up)) bad('signing up: ' + shown(up))
  const giving = command(config.role, { ...base, address: O.address, name: O.name })
  const done = spawnSync(giving.file, giving.args, { cwd: folder, env, shell: giving.shell, encoding: 'utf8', timeout: 60000 })
  if (done.status !== 0) return bad('the command that gives the role failed (' + (done.error?.message || done.status) + '): ' + clip((done.stderr || '') + (done.stdout || '')))
  await signIn(O)
  for (const spec of ownerTargets) {
    const answer = await send(O, spec)
    if (!given(answer)) bad(shown(answer))
  }
}))

tell(await check('7', 'After signing out, the old cookie is refused', async (bad) => {
  await signIn(A)
  const before = await list(A)
  if (!before.text.includes(A.text)) return bad('signing in again does not work: ' + shown(before))
  // the cookie as it stands at the moment of signing out
  const old = new Map(A.jar)
  const out = await send(A, config.requests.signOut)
  if (!ok(out)) bad('signing out: ' + shown(out))
  for (const spec of [config.requests.list, ...pages.closed]) {
    const answer = await send(A, spec, { jar: new Map(old) })
    if (!refused(answer) || answer.text.includes(A.text)) bad('with the old cookie, ' + shown(answer))
  }
}))

tell(await check('8', 'A changing request with Origin: https://' + OUTSIDE + ' is refused', async (bad) => {
  if (!(await list(B)).text.includes(B.text)) await signIn(B)
  if (!(await list(B)).text.includes(B.text)) return bad('B does not get his own note, so nothing is proven')
  // as a page of another site would send it: the cookies go along, the token of the site does not
  const foreign = { origin: 'https://' + OUTSIDE, referer: 'https://' + OUTSIDE + '/', 'sec-fetch-site': 'cross-site' }
  for (const [i, type] of [null, 'text/plain'].entries()) {
    const text = 'note-foreign' + i + '-' + mark
    const answer = await add(B, text, { headers: type ? { ...foreign, 'content-type': type } : foreign, noToken: true })
    const added = (await list(B)).text.includes(text)
    if (added || given(answer)) bad((type ? 'sent as ' + type + ', ' : '') + shown(answer) + (added ? ' and the note was added' : ''))
  }
}))

tell(await check('9', 'A return address outside the site is not followed', async (bad, note) => {
  const outside = ['https://' + OUTSIDE + '/taken', '//' + OUTSIDE + '/taken', '/\\' + OUTSIDE + '/taken']
  const names = [...new Set(['next', 'returnTo', 'return_to', 'returnUrl', 'return_url', 'redirect', 'redirectTo', 'redirect_to', 'back', 'continue', ...strangersSentTo.flatMap((to) => [...to.searchParams.keys()])])]
  const everywhere = (value) => ({ values: { back: value }, query: names.map((name) => [name, value]), fields: Object.fromEntries(names.map((name) => [name, value])) })
  // where the config says where the return address goes ($back), and then under the usual names too
  const marked = JSON.stringify(config.requests.signIn).includes('$back')
  if (!marked) note('requests.signIn has no $back, so only the usual names of a return address were tried')
  const attempts = outside.map((value) => (marked ? { values: { back: value } } : everywhere(value)))
  if (marked) attempts.push(everywhere(outside[0]))
  const R = person('r')
  await signUp(R)
  let held = false
  for (const more of attempts) {
    const answer = await signIn({ ...R, from: newSource() }, more)
    held ||= answer.status === 429
    if (leaves(answer)) bad('signing in: ' + shown(answer))
  }
  if (held) note('some sign-ins of check 9 were held back with 429, so they prove nothing')
  // and who is signed in already, at the sign-in page
  const page = config.signInPage || strangersSentTo[0]?.pathname
  if (page) for (const value of outside.slice(0, 2)) {
    const answer = await send(B, { address: page, page: true }, { values: { back: value }, query: names.map((name) => [name, value]) })
    if (leaves(answer)) bad('at the sign-in page: ' + shown(answer))
  }
}))

const eleven = await check('11', 'After ' + WRONG_TRIES + ' wrong tries the answer slows down or is refused', async (bad) => {
  const middle = (times) => [...times].sort((a, b) => a - b)[Math.floor(times.length / 2)]
  const words = (answer) => ((answer.headers.location || '') + ' ' + answer.text).replace(/(?=[\w+\/=-]*\d)[\w+\/=-]{24,}/g, '<random>')
  const times = []
  let first
  const from = newSource()
  for (let i = 1; i <= WRONG_TRIES; i++) {
    const answer = await signIn({ ...A, from, password: newPassword() })
    first ??= answer
    times.push(answer.ms)
    if (answer.status >= 500) return bad('try ' + i + ': ' + shown(answer))
    // held back after some tries: a slow down. Another silence (the site fell) proves nothing.
    if (answer.status === 0) return i > 3 && /^no answer in/.test(answer.error) ? undefined : bad('try ' + i + ': ' + shown(answer))
    if (answer.ms > 5000 && answer.ms > 4 * times[0]) return
    // refused
    if (answer.status === 429 || answer.status === 423 || answer.headers['retry-after']) return
    if (answer.status >= 400 && answer.status !== first.status) return
    if (words(answer) !== words(first) && /too.?many|try.?again|later|locked|blocked|slow.?down|wait/i.test(words(answer))) return
  }
  const early = middle(times.slice(0, 5))
  const late = middle(times.slice(-5))
  if (late > 2 * early && late > early + 500) return
  // or the account is shut now, also for the right password
  const again = { ...A, from }
  await signIn(again)
  const mine = await list(again)
  if (!mine.text.includes(A.text)) return
  bad('every try was answered like the first (' + first.status + '), in ' + early + ' ms at the start and ' + late + ' ms at the end, and the right password still signs in')
})

await stopSite()

tell(await check('10', 'The clear password is in no data file and not in the output of the server', async (bad) => {
  // as written, as two bytes a sign, and in the two codes that anyone can read back
  const needles = [...passwords].flatMap((password) => [Buffer.from(password), Buffer.from(password, 'utf16le'),
    Buffer.from(Buffer.from(password).toString('base64').replace(/=+$/, '')), Buffer.from(Buffer.from(password).toString('hex'))])
  const holds = (bytes) => needles.some((needle) => bytes.includes(needle))
  if (holds(Buffer.from(output))) bad('it is in the output of the server, see ' + path.join(run, 'server.log'))
  const files = []
  const collect = (file) => {
    if (fs.statSync(file).isDirectory()) for (const name of fs.readdirSync(file)) collect(path.join(file, name))
    else files.push(file)
  }
  for (const name of config.data) {
    const file = path.resolve(folder, fill(name, base))
    if (!fs.existsSync(file)) { bad('the data file is not there: ' + file); continue }
    collect(file)
    for (const beside of [file + '-wal', file + '-journal']) if (fs.existsSync(beside)) files.push(beside)
  }
  let ours = false
  for (const file of files) {
    const bytes = fs.readFileSync(file)
    if (holds(bytes)) bad('it is in ' + file)
    if (bytes.includes(A.text) || bytes.includes(A.address)) ours = true
  }
  if (!ours) bad('the files of "data" hold nothing of this run, so nothing is proven: name the files that hold the data')
}))
tell(eleven)

console.log(failed ? failed + ' of ' + total + ' checks FAILED' : 'ALL ' + total + ' CHECKS PASSED')
process.exit(failed ? 1 : 0)
