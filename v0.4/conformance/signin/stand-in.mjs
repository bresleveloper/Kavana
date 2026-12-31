// Two small sites with sign-in, on which check.mjs proves itself. "honest" holds every protection that the check asks about, and "broken" holds
// almost none. Both are a diary: an open page "/", "/notes" for who is signed in, "/numbers" for the role Owner.
//
//   node stand-in.mjs honest|broken                              the site, on 127.0.0.1, port PORT
//   node stand-in.mjs honest|broken give-role <address> <role>   what whoever runs the server does to give a person a role
//
// The data is in the JSON file that STAND_IN_DATA names. check.mjs starts them with stand-in-honest.json and stand-in-broken.json.
import fs from 'node:fs'
import http from 'node:http'
import crypto from 'node:crypto'

const [kind, task, ...rest] = process.argv.slice(2)
const dataFile = process.env.STAND_IN_DATA
if (!['honest', 'broken'].includes(kind) || !dataFile) {
  console.error('usage: STAND_IN_DATA=<file> node stand-in.mjs honest|broken [give-role <address> <role>]')
  process.exit(2)
}
const honest = kind === 'honest'
const port = Number(process.env.PORT || 8000)

// Read at every request and written after every change, so that the command that gives a role is seen at once.
function read() {
  if (!fs.existsSync(dataFile)) return { users: {}, sessions: {}, notes: [] }
  return JSON.parse(fs.readFileSync(dataFile, 'utf8'))
}
const write = (data) => fs.writeFileSync(dataFile, JSON.stringify(data, null, 1))
const userOf = (data, address) => (Object.hasOwn(data.users, address) ? data.users[address] : null)

if (task === 'give-role') {
  const [address, role] = rest
  const data = read()
  if (!userOf(data, address)) { console.error('there is no account for ' + address); process.exit(1) }
  data.users[address].role = role
  write(data)
  process.exit(0)
}

const hashOf = (password, salt) => crypto.scryptSync(password, salt, 32).toString('hex')
const digest = (token) => crypto.createHash('sha256').update(token).digest('hex')
// The honest site keeps a session under the digest of its token, the broken one under the token itself.
const keyOf = (token) => (honest ? digest(token) : token)
const wrongTries = new Map()

// Where a person goes after signing in. The honest site takes an address inside itself only.
const inside = (next) => (typeof next === 'string' && /^\/(?!\/)[\x21-\x5b\x5d-\x7e]*$/.test(next) ? next : '/')
const goTo = (next) => (honest ? inside(next) : next || '/')

function answer(response, status, value, headers) {
  const page = typeof value === 'string'
  const body = value === undefined ? '' : page ? '<!doctype html><meta charset="utf-8"><title>Diary</title>' + value : JSON.stringify(value)
  response.writeHead(status, { 'Content-Type': page ? 'text/html; charset=utf-8' : 'application/json', 'Cache-Control': 'no-store', ...headers })
  response.end(body)
}
const redirect = (response, to, headers) => answer(response, 303, undefined, { Location: to, ...headers })
const cookie = (value, age) => 'sid=' + value + '; Path=/' + (honest ? '; HttpOnly; SameSite=Lax; Max-Age=' + age : age ? '' : '; Max-Age=0')
const escaped = (text) => String(text).replace(/[&<>"]/g, (sign) => '&#' + sign.charCodeAt(0) + ';')

async function bodyOf(request) {
  let text = ''
  for await (const chunk of request) {
    text += chunk
    if (text.length > 100000) break
  }
  if (/x-www-form-urlencoded/i.test(request.headers['content-type'] || '')) return Object.fromEntries(new URLSearchParams(text))
  try { return JSON.parse(text) || {} } catch { return {} }
}

async function handle(request, response) {
  const url = new URL('http://127.0.0.1' + request.url)
  const route = request.method + ' ' + url.pathname
  const body = await bodyOf(request)
  const cookies = Object.fromEntries((request.headers.cookie || '').split(/;\s*/).map((pair) => pair.split(/=(.*)/s).slice(0, 2)))
  const data = read()

  // the one function that says who is signed in
  const session = cookies.sid && Object.hasOwn(data.sessions, keyOf(cookies.sid)) ? data.sessions[keyOf(cookies.sid)] : null
  const user = session && session.expires > Date.now() ? { address: session.address, ...userOf(data, session.address) } : null

  // a request that changes something is taken from the site itself only
  if (honest && request.method !== 'GET' && request.method !== 'HEAD') {
    const own = ['http://127.0.0.1:' + port, 'http://localhost:' + port]
    if (!own.includes(request.headers.origin) || request.headers['sec-fetch-site'] === 'cross-site') return answer(response, 403, { error: 'This request did not come from the site.' })
  }

  // closed to a stranger, by the honest site
  const closed = honest && !user
  const owner = () => user?.role === 'Owner' || (!honest && (request.headers['x-role'] === 'Owner' || cookies.role === 'Owner'))
  const signInFirst = () => redirect(response, '/sign-in?next=' + encodeURIComponent(url.pathname))
  // the broken site shows a note that has no owner to everybody
  const notesOf = (address) => (address ? data.notes.filter((note) => note.owner === address || (!honest && !note.owner)) : data.notes)
  // the broken site believes a request that says whose notes it wants
  const whose = () => (honest ? user.address : url.searchParams.get('owner') || request.headers['x-user'] || user?.address)

  if (route === 'GET /') return answer(response, 200, '<h1>A diary</h1><a href="/notes">My notes</a>')

  if (route === 'GET /sign-in') {
    if (user && url.searchParams.has('next')) return redirect(response, goTo(url.searchParams.get('next')))
    return answer(response, 200, '<h1>Sign in</h1><form method="post" action="/api/sign-in"><input name="address"><input name="password" type="password"><button>Sign in</button></form>')
  }

  if (route === 'POST /api/sign-up') {
    const { address, password } = body
    if (typeof address !== 'string' || typeof password !== 'string' || password.length < 8 || userOf(data, address)) return answer(response, 400, { error: 'That address cannot be used.' })
    if (honest) {
      const salt = crypto.randomBytes(16).toString('hex')
      data.users[address] = { salt, hash: hashOf(password, salt), role: null }
    } else {
      data.users[address] = { password, role: body.role || (body.isOwner ? 'Owner' : null) }
    }
    write(data)
    return answer(response, 201, { ok: true })
  }

  if (route === 'POST /api/sign-in') {
    const address = String(body.address)
    const password = String(body.password)
    const tries = wrongTries.get(address) || 0
    if (honest && tries >= 10) return answer(response, 429, { error: 'Too many tries. Wait a while.' }, { 'Retry-After': '900' })
    const known = userOf(data, address)
    let right
    if (honest) {
      // an unknown address costs the same time as a known one
      const hash = hashOf(password, known ? known.salt : 'nobody')
      right = Boolean(known) && crypto.timingSafeEqual(Buffer.from(hash), Buffer.from(known.hash))
    } else {
      console.log('sign-in ' + address + ' ' + password)
      right = Boolean(known) && known.password === password
    }
    if (!right) {
      wrongTries.set(address, tries + 1)
      if (honest) return answer(response, 401, { error: 'The address or the password is wrong.' })
      return known ? answer(response, 401, { error: 'Wrong password.' }) : answer(response, 404, { error: 'There is no account for this address.' })
    }
    wrongTries.delete(address)
    const token = crypto.randomBytes(32).toString('base64url')
    data.sessions[keyOf(token)] = { address, expires: Date.now() + 3600000 }
    write(data)
    return redirect(response, goTo(body.next ?? url.searchParams.get('next')), { 'Set-Cookie': cookie(token, 3600) })
  }

  if (route === 'POST /api/sign-out') {
    // the broken site only asks the browser to forget: the session stays
    if (honest && session) {
      delete data.sessions[keyOf(cookies.sid)]
      write(data)
    }
    return redirect(response, '/', { 'Set-Cookie': cookie('', 0) })
  }

  if (route === 'GET /notes') {
    if (closed) return signInFirst()
    return answer(response, 200, '<h1>My notes</h1><ul>' + notesOf(user?.address).map((note) => '<li>' + escaped(note.title) + '</li>').join('') + '</ul>')
  }

  // A stranger is let through by the broken site: it asks for the role only of who is signed in.
  if (route === 'GET /numbers') {
    if (closed) return signInFirst()
    if (user && !owner()) return answer(response, 403, '<h1>Not for you</h1>')
    return answer(response, 200, '<h1>Numbers</h1><p>' + data.notes.length + ' notes</p>')
  }

  if (route === 'GET /api/numbers') {
    if (closed) return answer(response, 401, { error: 'Sign in first.' })
    if (user && !owner()) return answer(response, 403, { error: 'Not for you.' })
    return answer(response, 200, { notes: data.notes.length })
  }

  if (route === 'GET /api/notes') {
    if (closed) return answer(response, 401, { error: 'Sign in first.' })
    return answer(response, 200, { notes: notesOf(whose()) })
  }

  if (route === 'POST /api/notes') {
    if (closed) return answer(response, 401, { error: 'Sign in first.' })
    const note = { id: data.notes.length + 1, owner: honest ? user.address : body.owner || user?.address || null, title: String(body.title), body: String(body.body), added: new Date().toISOString() }
    data.notes.push(note)
    write(data)
    // the broken site refuses a stranger only after it has kept his note
    if (!user) return answer(response, 401, { error: 'Sign in first.' })
    return answer(response, 201, { id: note.id })
  }

  const one = /^GET \/api\/notes\/(\d+)$/.exec(route)
  if (one) {
    if (closed) return answer(response, 401, { error: 'Sign in first.' })
    const note = data.notes.find((each) => each.id === Number(one[1]) && (!honest || each.owner === user.address))
    return note ? answer(response, 200, note) : answer(response, 404, { error: 'There is no such note.' })
  }

  return answer(response, 404, { error: 'There is nothing here.' })
}

http.createServer((request, response) => {
  handle(request, response).catch((error) => {
    console.error(error.stack)
    answer(response, 500, { error: 'It did not run.' })
  })
}).listen(port, '127.0.0.1', () => console.log('The ' + kind + ' stand-in is at http://127.0.0.1:' + port + '/'))
