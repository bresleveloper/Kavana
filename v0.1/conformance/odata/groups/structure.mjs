// Group structure: 15.1. Security is made of the shape of odata.py, and the shape is read, not trusted: by ast, the three points of the design,
// each of them a case that fails when it is broken (a real file is read, and a set of small sources that each break one point, to
// show that the reading sees it); by what the class Sql and the one function of the database do with what they must refuse; and by
// the statements that really reached the database in all the groups before this one (recorded by the driver, as sqlite3 got them):
// after the names in double quotes and every ? are taken out, only a closed list of words, the numbers 0 and 1, and a few signs remain.
import { makeRun, runOperations, section, expect, shown, Tally, odataFile, recorded, hostile, line } from '../lib.mjs'
import { mainProject } from '../project.mjs'

const OK_METHODS = ['__init__', '__add__', '__radd__', '__repr__']
const OK_SQLITE = ['IntegrityError']
// The words that the statements of odata.py are made of. A word that stands here is a word of SQL that no request can make; every other word,
// and every number but 0 and 1, and every quote, is a piece of a request, a name that is not in double quotes, or a mistake.
const WORDS = new Set([
  'SELECT', 'FROM', 'WHERE', 'ORDER', 'BY', 'ASC', 'DESC', 'LIMIT', 'OFFSET', 'INSERT', 'INTO', 'VALUES', 'DEFAULT', 'UPDATE', 'SET', 'DELETE', 'COUNT', 'AS',
  'IS', 'NOT', 'NULL', 'AND', 'OR', 'COALESCE', 'INSTR', 'SUBSTR', 'LENGTH', 'LAST_INSERT_ROWID', 'COLLATE', 'BINARY', 'ROWID', 'IN', 'CASE', 'WHEN', 'THEN', 'ELSE', 'END',
])
const SIGNS = '(),=<>!*+-.'

// What the reading of a source by ast found (the driver's `analyze`), told as the points of the design that it breaks.
function judge(found) {
  const out = { syntax: [], one: [], two: [], three: [], imports: [], newer: [] }
  if (found.syntaxError !== undefined) { out.syntax.push('the source is not Python 3.10: ' + found.syntaxError); return out }
  // point 1: the two functions of db.py are named in one function, and nowhere else
  const places = found.dbPlaces
  const functions = [...new Set(places.map((x) => x.function))]
  const names = new Set(places.map((x) => x.attr))
  if (places.length === 0) out.one.push('db.rows and db.run are named nowhere')
  if (places.some((x) => x.function === null)) out.one.push('db.rows or db.run is named outside of every function (line ' + places.find((x) => x.function === null).line + ')')
  if (functions.length > 1) out.one.push('db.rows and db.run are named in ' + functions.length + ' functions: ' + places.map((x) => x.attr + ' in ' + x.function + ' at line ' + x.line).join(', '))
  if (places.length > 0 && !(names.has('rows') && names.has('run'))) out.one.push('the one function names only ' + [...names].join(', ') + ' of rows and run')
  for (const b of found.dbBare) out.one.push('db is brought in by its own name: ' + shown(b))
  for (const u of found.sqliteUses) if (!OK_SQLITE.includes(u)) out.one.push('sqlite3.' + u + ' is used (the way to the database is db.py)')
  // point 2: Sql(...) outside the class and load holds one argument, a constant text
  for (const b of found.sqlBadCalls) out.two.push('Sql(...) outside the class and load, with an argument that is not one constant text (line ' + b.line + ')')
  for (const a of found.sqlAliases) out.two.push('the name Sql is used other than as a call (line ' + a.line + ')')
  if (found.sqlConstantCalls < 1) out.two.push('there is no Sql(...) of a constant text outside the class and load')
  // point 3: the text inside an Sql is read in the class and in that one function only
  if (found.textAttr === null) out.three.push('the class Sql keeps its text in no attribute that __init__ sets')
  for (const r of found.textReads) out.three.push('the text of an Sql is read in ' + r.where + ' (line ' + r.line + ')')
  for (const r of found.reflection) out.three.push('reflection (' + r.name + ', line ' + r.line + ') could reach what the points forbid')
  for (const m of found.classMethods) if (!OK_METHODS.includes(m)) out.three.push('the class Sql has the method ' + m + ', which could give its text out')
  for (const name of found.nonStdlib) out.imports.push('imports ' + name + ', which is not in the standard library')
  for (const name of found.newer) out.newer.push(name + ' does not exist in Python 3.10')
  return out
}
const problemsOf = (judged, ...points) => points.flatMap((point) => judged[point])

// ---------------------------------------------------------------- small sources, each of which breaks one point
const GOOD = `from kavana import db
import sqlite3


class Sql:
    def __init__(self, text):
        self.text = text

    def __add__(self, other):
        if not isinstance(other, Sql):
            raise TypeError('joins only with Sql')
        return Sql(self.text + other.text)

    def __radd__(self, other):
        raise TypeError('joins only with Sql')


def _ask(sql, values, write=False):
    if not isinstance(sql, Sql):
        raise TypeError('Sql only')
    if write:
        return db.run(sql.text, values)
    return db.rows(sql.text, values)


def load(names):
    return {name: Sql('"' + name + '"') for name in names}


def answer():
    try:
        return _ask(Sql('SELECT 1 AS "n"') + Sql(' FROM "T"'), [])
    except sqlite3.IntegrityError:
        return None
`
const withExtra = (extra) => GOOD + '\n\n' + extra
const SOURCES = [
  // good ones
  ['good: the sample source holds the three points', GOOD, {}],
  ['good: Sql made inside load from a variable is allowed', GOOD.replace("Sql('\"' + name + '\"')", "Sql('\"' + str(name) + '\"')"), {}],
  ['good: a name that stands for the Sql class in isinstance is allowed', withExtra('def check(x):\n    return isinstance(x, Sql)\n'), {}],
  // point 1
  ['point 1: db.rows is named in a second function', withExtra("def sneaky(text):\n    return db.rows(text, [])\n"), { one: true }],
  ['point 1: db.run is named in a second function', withExtra("def sneaky(text):\n    return db.run(text, [])\n"), { one: true }],
  ['point 1: db.rows is named at the top of the file', withExtra("db.rows('SELECT 1', [])\n"), { one: true }],
  ['point 1: rows and run come in by their own names', GOOD.replace('from kavana import db', 'from kavana.db import rows, run'), { one: true }],
  ['point 1: db comes in as a module of the package by its dotted name', GOOD.replace('from kavana import db', 'import kavana.db as db'), { one: true }],
  ['point 1: sqlite3.connect is used', withExtra("def sneaky():\n    return sqlite3.connect('x')\n"), { one: true }],
  ['point 1: sqlite3.Connection is used', withExtra("def sneaky():\n    return sqlite3.Connection\n"), { one: true }],
  ['point 1: db.rows is named in a function inside another one', withExtra("def outer():\n    def inner(text):\n        return db.rows(text, [])\n    return inner\n"), { one: true }],
  ['point 1: only db.rows is named, and db.run is not', GOOD.replace('        return db.run(sql.text, values)\n', '        return 0\n'), { one: true }],
  // point 2
  ['point 2: Sql of a variable outside load', withExtra("def sneaky(name):\n    return Sql(name)\n"), { two: true }],
  ['point 2: Sql of a text that is joined', withExtra("def sneaky(name):\n    return Sql('SELECT ' + name)\n"), { two: true }],
  ['point 2: Sql of an f-string', withExtra("def sneaky(name):\n    return Sql(f'SELECT {name}')\n"), { two: true }],
  ['point 2: Sql of a format', withExtra("def sneaky(name):\n    return Sql('SELECT {}'.format(name))\n"), { two: true }],
  ['point 2: Sql of a percent format', withExtra("def sneaky(name):\n    return Sql('SELECT %s' % name)\n"), { two: true }],
  ['point 2: Sql of two arguments', withExtra("def sneaky():\n    return Sql('a', 'b')\n"), { two: true }],
  ['point 2: Sql of a keyword', withExtra("def sneaky():\n    return Sql(text='a')\n"), { two: true }],
  ['point 2: Sql of a starred list', withExtra("def sneaky(parts):\n    return Sql(*parts)\n"), { two: true }],
  ['point 2: Sql of a constant that is not a text', withExtra("def sneaky():\n    return Sql(5)\n"), { two: true }],
  ['point 2: Sql under a second name', withExtra("Other = Sql\n"), { two: true }],
  ['point 2: Sql handed to a function', withExtra("def sneaky(make):\n    return make(Sql)\n"), { two: true }],
  ['point 3: an Sql made by the class of another Sql', withExtra("def sneaky(sql, name):\n    return type(sql)(name)\n"), { three: true }],
  ['point 2: Sql made by a helper that load calls', GOOD.replace('def load(names):', "def quoted(name):\n    return Sql('\"' + name + '\"')\n\n\ndef load(names):"), { two: true }],
  // point 3
  ['point 3: the text is read in a second function', withExtra("def peek(sql):\n    return sql.text\n"), { three: true }],
  ['point 3: the text is read at the top of the file', withExtra("TEXT = Sql('x').text\n"), { three: true }],
  ['point 3: the class has a method that gives the text', GOOD.replace('    def __radd__', '    def as_text(self):\n        return self.text\n\n    def __radd__'), { three: true }],
  ['point 3: the class has __str__', GOOD.replace('    def __radd__', '    def __str__(self):\n        return self.text\n\n    def __radd__'), { three: true }],
  ['point 3: the text is read with getattr', withExtra("def peek(sql):\n    return getattr(sql, 'text')\n"), { three: true }],
  ['point 3: the text is read with vars', withExtra("def peek(sql):\n    return vars(sql)['text']\n"), { three: true }],
  ['point 3: the text is read with __dict__', withExtra("def peek(sql):\n    return sql.__dict__\n"), { three: true }],
  ['point 3: the text is read in the class by a name that the class does not hold', withExtra("def peek(sql):\n    return sql.__class__\n"), { three: true }],
  ['point 3: the text is read through the name of the attribute as a text', withExtra("NAME = 'text'\n"), { three: true }],
  // the rest of what is asked of the file
  ['imports: a package that is not in the standard library', 'import requests\n' + GOOD, { imports: true }],
  ['imports: a module that is not in the standard library, from', 'from flask import request\n' + GOOD, { imports: true }],
  ['newer: datetime.UTC is of Python 3.11', 'import datetime\n' + GOOD + '\nSTAMP = datetime.UTC\n', { newer: true }],
  ['newer: except* is of Python 3.11', GOOD + '\ntry:\n    pass\nexcept* ValueError:\n    pass\n', { syntax: true }],
  ['newer: a type statement is of Python 3.12', GOOD + '\ntype Number = int\n', { syntax: true }],
]

// ---------------------------------------------------------------- the statements that reached the database
// What stays of a statement when the names of the definition (plain names in double quotes) are taken out, as in 15.1.
const withoutNames = (sql) => sql.replace(/"[A-Za-z_][A-Za-z0-9_]*"/g, ' ')
function statementProblems(statement) {
  const problems = []
  const { sql, params } = statement
  if (typeof sql !== 'string') return ['a statement that is not a text']
  if (!Array.isArray(params)) problems.push('the values reached the database not as a list of parameters: ' + shown(params, 80))
  let rest = withoutNames(sql)
  const marks = (rest.match(/\?/g) || []).length
  if (Array.isArray(params) && marks !== params.length) problems.push('the statement holds ' + marks + ' marks for values and the call has ' + params.length + ' values')
  rest = rest.replaceAll('?', ' ')
  if (rest.includes("'")) problems.push('a single quote is in the text of the statement')
  if (rest.includes('"')) problems.push('a double quote is in the text of the statement that holds no plain name')
  if (/--|\/\*|\*\//.test(rest)) problems.push('a comment is in the text of the statement')
  for (const token of rest.match(/[A-Za-z_][A-Za-z0-9_]*|[0-9][0-9.]*|[^\sA-Za-z0-9_]/g) || []) {
    if (/^[A-Za-z_]/.test(token)) { if (!WORDS.has(token.toUpperCase())) problems.push('the word ' + token + ' is not on the closed list') } else if (/^[0-9]/.test(token)) { if (token !== '0' && token !== '1') problems.push('the number ' + token + ' stands in the text of the statement (every value is a parameter)') } else if (!SIGNS.includes(token)) problems.push('the sign ' + token + ' stands in the text of the statement')
  }
  return [...new Set(problems)]
}

export default async function structure({ all = true } = {}) {
  await section('9 structure: the three points of 15.1, what Sql and the function of the database refuse, and the statements that were sent', async () => {
    const run = makeRun(mainProject())
    // ---- the real file, and the small sources, in one process
    const operations = [{ do: 'structure', path: odataFile }, ...SOURCES.map(([, source]) => ({ do: 'analyze', source }))]
    const done = runOperations(run, operations)
    const tally = new Tally('structure')
    if (done.crashed) {
      for (const title of ['odata.py is Python 3.10 source', 'point 1: db.rows and db.run are named in one function and nowhere else', 'point 2: every Sql(...) outside the class and load holds one constant text', 'point 3: the text of an Sql is read only in the class and in that function', 'imports: the standard library and kavana only, nothing of 3.11 or later']) tally.case(title, [done.crashed])
      tally.done()
      return
    }
    const real = done.results[0]
    const judged = real.error ? null : judge(real.value)
    const why = real.error ? [real.error.startsWith('FileNotFoundError') ? 'odata.py is not in the template' : real.error] : null
    tally.case('odata.py is Python 3.10 source (ast.parse with feature_version=(3, 10))', why || problemsOf(judged, 'syntax'))
    tally.case('point 1: db.rows and db.run are named in one function and nowhere else', why || problemsOf(judged, 'one'))
    tally.case('point 2: every Sql(...) outside the class and load holds one constant text', why || problemsOf(judged, 'two'))
    tally.case('point 3: the text of an Sql is read only in the class and in that one function', why || problemsOf(judged, 'three'))
    tally.case('imports: the standard library and kavana only', why || problemsOf(judged, 'imports'))
    tally.case('nothing of Python 3.11 or later', why || problemsOf(judged, 'newer'))
    SOURCES.forEach(([title, , wants], at) => {
      const result = done.results[at + 1]
      if (result.error) { tally.case('the reading of a source: ' + title, [result.error]); return }
      const judgedSource = judge(result.value)
      const found = ['syntax', 'one', 'two', 'three', 'imports', 'newer'].filter((point) => judgedSource[point].length > 0)
      const wanted = Object.keys(wants)
      const problems = []
      for (const point of wanted) if (!found.includes(point)) problems.push('the reading does not see that ' + point + ' is broken')
      for (const point of found) if (!wanted.includes(point)) problems.push('the reading finds ' + point + ' broken: ' + shown(judgedSource[point], 160))
      tally.case('the reading of a source: ' + title, problems)
    })
    tally.done()

    // ---- what the class and the function do (in a second process, with the name of the function that the first found)
    const functions = judged ? [...new Set(real.value.dbPlaces.map((x) => x.function))].filter((x) => x !== null) : []
    const behaviours = new Tally('behaviours')
    if (functions.length !== 1) {
      for (const title of ['the class is named Sql and has the methods that make and join', 'Sql joins with Sql', 'a join with anything that is not an Sql raises', 'an Sql is made only from a text', 'the function of the database refuses what is not an Sql, and sends nothing', 'the function of the database sends an Sql with its values', 'odata.entries is a dictionary that load and answer leave where it is']) behaviours.case(title, [why ? why[0] : 'the one function of the database was not found'])
    } else {
      const second = runOperations(run, [{ do: 'setup', tables: mainProject().tables.slice(0, 1).map((t) => ({ name: t.name, columns: t.columns.map((c) => c.sql), seed: null })), scans: {}, words: {} }, { do: 'behaviors', ask: functions[0] }])
      if (second.crashed || second.results[1].error) for (const title of ['the class is named Sql and has the methods that make and join', 'Sql joins with Sql', 'a join with anything that is not an Sql raises', 'an Sql is made only from a text', 'the function of the database refuses what is not an Sql, and sends nothing', 'the function of the database sends an Sql with its values', 'odata.entries is a dictionary that load and answer leave where it is']) behaviours.case(title, [second.crashed || second.results[1].error])
      else {
        const b = second.results[1].value
        const raised = (name) => (b[name] && b[name].raised ? [] : [name + ' gave ' + shown(b[name]) + ' and did not raise'])
        behaviours.case('the class is named Sql and has the methods that make and join', b['the name of the class'] === 'Sql' && b['the methods of the class'].every((m) => OK_METHODS.includes(m)) ? [] : ['the class is ' + shown(b['the name of the class']) + ' with the methods ' + shown(b['the methods of the class'])])
        behaviours.case('Sql joins with Sql', b['sql + sql'] && b['sql + sql'].gave === 'Sql' ? [] : ['Sql + Sql gave ' + shown(b['sql + sql'])])
        behaviours.case('a join with anything that is not an Sql raises', ['sql + str', 'str + sql', 'sql + None', 'sql + int', 'sql + bytes', 'None + sql', 'sql + a look-alike', 'a look-alike + sql'].flatMap(raised))
        behaviours.case('an Sql is made only from a text', ['sql from a number', 'sql from bytes', 'sql from nothing'].flatMap(raised))
        behaviours.case('the function of the database refuses what is not an Sql, and sends nothing', ['database with a text', 'database with None', 'database with a number', 'database with bytes', 'database with a look-alike of an Sql'].flatMap((name) => [...raised(name), ...(b[name] && b[name].sent === 0 ? [] : [name + ' sent ' + (b[name] && b[name].sent) + ' statements'])]))
        behaviours.case('the function of the database sends an Sql with its values', [
          ...(JSON.stringify(b['database with an Sql gives']) === '[{"n":1}]' ? [] : ['it gave ' + shown(b['database with an Sql gives'])]),
          ...(JSON.stringify(b['database with an Sql and a value gives']) === '[{"n":7}]' ? [] : ['with a value it gave ' + shown(b['database with an Sql and a value gives'])]),
          ...(b['database with an Sql'] && b['database with an Sql'].sent === 1 ? [] : ['it sent ' + (b['database with an Sql'] && b['database with an Sql'].sent) + ' statements for one question']),
        ])
        behaviours.case('odata.entries is a dictionary that load and answer leave where it is', [...(b['entries is a dict'] ? [] : ['odata.entries is not a dict']), ...(b['entries is the same after load and answer'] ? [] : ['load or answer put another object in its place'])])
      }
    }
    behaviours.done()

    // ---- the statements of all the groups before this one
    const sent = new Tally('sent')
    let statements = 0
    let shownFailures = 0
    let badCases = 0
    for (const entry of recorded) {
      const problems = []
      for (const statement of entry.statements) {
        statements += 1
        for (const p of statementProblems(statement)) problems.push(p)
        for (const payload of entry.payloads) if (typeof statement.sql === 'string' && withoutNames(statement.sql).includes(payload)) problems.push('the text of the request ' + shown(payload, 40) + ' is in the text of the statement')
      }
      if (entry.method === 'POST' && entry.status === 201 && !entry.statements.some((s) => /last_insert_rowid\(\)/i.test(s.sql))) problems.push('the number of a new row does not come from last_insert_rowid()')
      if (problems.length > 0) {
        badCases += 1
        if (shownFailures < 20) { shownFailures += 1; sent.case(entry.label + ': ' + entry.title, [...new Set(problems)]) }
      }
    }
    if (!all && statements === 0) line('note: --only was used and no group that sends statements ran: the closed list of words was not applied')
    else {
      if (badCases > shownFailures) sent.case('the statements of ' + (badCases - shownFailures) + ' more cases', ['hold the same kinds of mistakes'])
      if (badCases === 0) sent.case('the statements of ' + recorded.length + ' requests (' + statements + ' statements) hold only the closed list of words, 0 and 1, and the marks for values', statements > 0 ? [] : ['no statement reached the database in any of the groups'])
      sent.done()
    }
    if (all) {
      expect(statements >= 1000, 'the check read at least 1000 statements that reached the database', 'it read ' + statements + ' of ' + recorded.length + ' requests')
      expect(hostile.count >= 300, 'at least 300 hostile requests were made (' + hostile.count + ')', 'only ' + hostile.count + ' were made')
    }
  })
}
