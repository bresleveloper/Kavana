// The projects that the check runs odata.py against, and what is worked out here from the design, with no help from odata.py:
//   - the tables (declared in the form of the sample: db.table(...).column('"name" TYPE ...')), their rules, their rows;
//   - entry.json and the file of rules, written as the tool writes them;
//   - the answer that a row has when it goes out (a yes-or-no column is true or false);
//   - the date forms of 15.4, brought to the kept form (a second reading of the text of the design, in JavaScript);
//   - the meaning of a filter (15.6), as a tree that is evaluated for each row, and written out as a text of $filter.

// ---------------------------------------------------------------- the columns
// type is what the file of rules says; kind is what a filter and a body see: number, text, date or bool.
const KIND = { text: 'text', email: 'text', url: 'text', image: 'text', color: 'text', date: 'date', number: 'number', money: 'number', ms: 'number', bool: 'bool' }
export const kindOf = (type) => KIND[type]
// Every column of the types text, email and url has the rule scan, as the tool writes it. The one exception is Ratings.label.
const col = (name, type, sql, required = false, rules = []) => ({ name, type, kind: KIND[type], sql, required, rules })
const min = (value, counts) => ({ rule: 'min', value, counts })
const max = (value, counts) => ({ rule: 'max', value, counts })

export const ratingsColumns = [
  col('stars', 'number', '"stars" REAL NOT NULL CHECK ("stars" >= 1) CHECK ("stars" <= 5)', true, [min(1, 'value'), max(5, 'value')]),
  col('weight', 'number', '"weight" REAL CHECK ("weight" >= 0.5) CHECK ("weight" <= 99.5)', false, [min(0.5, 'value'), max(99.5, 'value')]),
  col('note', 'text', '"note" TEXT', false, [min(2, 'characters'), max(30, 'characters'), { rule: 'scan' }]),
  col('code', 'text', '"code" TEXT UNIQUE', false, [{ rule: 'regex', value: '[A-Z]{2}[0-9]{3}' }, { rule: 'scan' }]),
  col('active', 'bool', '"active" INTEGER', false, []),
  col('rated', 'date', '"rated" TEXT', false, []),
  col('mail', 'email', '"mail" TEXT', false, [{ rule: 'email' }, { rule: 'scan' }]),
  col('link', 'url', '"link" TEXT', false, [{ rule: 'url' }, { rule: 'scan' }]),
  // A column that is declared to compare without regard to the case: a filter still tells capital letters from small ones.
  // It is left without the scan, so that the hostile texts of the writes still reach the database, where they must be values.
  col('label', 'text', '"label" TEXT COLLATE NOCASE', false, [{ rule: 'words' }]),
]
export const scoresColumns = [
  col('player', 'text', '"player" TEXT NOT NULL', true, [max(20, 'characters'), { rule: 'scan' }]),
  col('points', 'number', '"points" REAL', false, [min(0, 'value')]),
  col('prize', 'money', '"prize" REAL', false, []),
  col('delay', 'ms', '"delay" REAL', false, []),
  col('avatar', 'image', '"avatar" TEXT', false, []),
  col('tint', 'color', '"tint" TEXT', false, []),
]
export const hiddenColumns = [col('secret', 'text', '"secret" TEXT NOT NULL', true, [{ rule: 'scan' }])]
// Columns whose names only hold one of the words that SQLite reads as the key of a row (rowid, oid, _rowid_): they are plain columns.
export const oddColumns = [
  col('rowidx', 'number', '"rowidx" REAL', false, []),
  col('my_oid', 'number', '"my_oid" REAL', false, []),
  col('oidx', 'number', '"oidx" REAL', false, []),
  col('_rowid', 'text', '"_rowid" TEXT', false, [{ rule: 'scan' }]),
  col('rowid_', 'text', '"rowid_" TEXT', false, [{ rule: 'scan' }]),
  col('x_rowid_', 'text', '"x_rowid_" TEXT', false, [{ rule: 'scan' }]),
]
export const bigColumns = [
  col('n', 'number', '"n" REAL NOT NULL', true, []),
  col('tag', 'text', '"tag" TEXT', false, [{ rule: 'scan' }]),
]

// ---------------------------------------------------------------- the rows (as the database holds them: a yes-or-no column is 0, 1 or null)
const RATING_FIELDS = ['stars', 'weight', 'note', 'code', 'active', 'rated', 'mail', 'link', 'label']
const rating = (id, ...values) => Object.fromEntries([['id', id], ...RATING_FIELDS.map((name, at) => [name, values[at]])])
const D = (text) => text
export const ratingsRows = [
  rating(1, 4, 10, "it's good", 'AB123', 1, D('2024-01-15T10:30:00.000+00:00'), 'a@x.org', 'http://a.org', 'Apple'),
  rating(2, 5, null, 'great', 'CD456', 0, D('2024-02-20T00:00:00.000+00:00'), null, null, 'apple'),
  rating(3, 2, 0.5, 'bad day', null, 1, D('2024-03-01T00:00:00.000+00:00'), null, null, null),
  rating(4, 4, 1.5, null, null, null, null, null, null, 'Banana'),
  rating(5, 3, 99.5, '100% done', null, 1, D('2024-01-15T00:00:00.000+00:00'), null, null, 'cherry'),
  rating(6, 1, 2, 'a_b', null, 0, D('2023-12-31T23:59:59.999+00:00'), null, null, 'Cherry'),
  rating(7, 5, 5, 'back\\slash', null, null, D('2024-06-30T12:00:00.000+00:00'), null, null, null),
  rating(8, 3, null, 'say "hi"', null, 1, D('2024-01-15T10:30:00.500+00:00'), null, null, null),
  rating(9, 2, 3, 'x OR 1=1', null, 0, null, null, null, null),
  rating(10, 4, 4, 'it--it', null, 1, D('2024-12-31T23:59:59.999+00:00'), null, null, null),
  rating(11, 1, null, 'semi;colon', null, 0, D('2024-01-16T00:00:00.000+00:00'), null, null, null),
  rating(12, 3, 7, 'Good', null, null, null, null, null, null),
  rating(13, 5, 8, 'GOOD', null, 1, D('2024-02-29T08:00:00.000+00:00'), null, null, null),
  rating(14, 2, 9, '', null, 0, null, null, null, null),
  rating(15, 1, 20, 'good', null, null, D('2024-03-01T00:00:00.000+00:00'), null, null, 'apple'),
  // a note that the scan refuses: a row that was written past the server, or before the server scanned (a rule can be older than a row)
  rating(16, 3, 6, '<script>b(1)</script>', null, null, null, null, null, null),
]
export const scoresRows = [
  { id: 1, player: 'ann', points: 10, prize: 1.5, delay: 100, avatar: 'a.png', tint: '#fff' },
  { id: 2, player: 'bob', points: null, prize: null, delay: null, avatar: null, tint: null },
  { id: 3, player: 'cy', points: 3, prize: 0, delay: 0, avatar: 'c.png', tint: null },
]
export const hiddenRows = [{ id: 1, secret: 's1' }, { id: 2, secret: 's2' }]
// In every number column of this table the values are the keys of the rows in another order, so that a row that is found by the value of a column
// and not by its key is another row.
export const oddRows = [
  { id: 1, rowidx: 2, my_oid: 3, oidx: 4, _rowid: 'r3', rowid_: 'r2', x_rowid_: 'r4' },
  { id: 2, rowidx: 3, my_oid: 4, oidx: 1, _rowid: 'r4', rowid_: 'r3', x_rowid_: 'r1' },
  { id: 3, rowidx: 4, my_oid: 1, oidx: 2, _rowid: 'r1', rowid_: 'r4', x_rowid_: 'r2' },
  { id: 4, rowidx: 1, my_oid: 2, oidx: 3, _rowid: 'r2', rowid_: 'r1', x_rowid_: 'r3' },
]
export const BIG_TAG = "a b'c&d"
export const bigRows = (count) => Array.from({ length: count }, (_, at) => ({ id: at + 1, n: at + 1, tag: (at + 1) % 2 === 0 ? BIG_TAG : 'other' }))

// ---------------------------------------------------------------- the projects
// A project: the tables (in the order of the file of rules), what entry.json publishes (in the order that entry.json lists), and the entries.
const table = (name, columns, rows, published) => ({ name, columns, rows, published })
export const mainProject = () => ({
  name: 'main',
  tables: [table('Ratings', ratingsColumns, ratingsRows, 'odata'), table('Scores', scoresColumns, scoresRows, 'crud'), table('Hidden', hiddenColumns, hiddenRows, null)],
  // entry.json lists Scores before Ratings: the service document and $metadata follow entry.json, not the file of rules, and not the alphabet
  tableOrder: ['Scores', 'Ratings'],
  entries: [['getTopScore', true, 'top'], ['getBestGame', false, 'secret'], ['getAverage', true, 'mixed']],
  words: { 'Ratings.label': 'not_forbidden' },
})
export const bigProject = () => ({
  name: 'big',
  tables: [
    table('Big', bigColumns, bigRows(2105), 'odata'), table('Bigcrud', bigColumns, bigRows(1010), 'crud'),
    table('Thousand', bigColumns, bigRows(1000), 'odata'), table('Over', bigColumns, bigRows(1001), 'odata'), table('Hidden', hiddenColumns, hiddenRows, null),
  ],
  tableOrder: ['Big', 'Bigcrud', 'Thousand', 'Over'],
  entries: [],
  words: {},
})
export const oddProject = () => ({
  name: 'odd',
  tables: [table('Odd', oddColumns, oddRows, 'odata')],
  tableOrder: ['Odd'],
  entries: [],
  words: {},
})
export const entriesProject = () => ({
  name: 'entries',
  tables: [table('Ratings', ratingsColumns, ratingsRows, 'odata'), table('Hidden', hiddenColumns, hiddenRows, null)],
  tableOrder: ['Ratings'],
  entries: [
    ['getNumber', true, 'number'], ['getText', true, 'text'], ['getNone', true, 'none'], ['getRows', true, 'rows'], ['getObject', true, 'object'],
    ['getBool', true, 'bool'], ['getFloat', true, 'float'], ['getEmpty', true, 'empty'], ['getCounts', true, 'counts'], ['getTop', true, 'top'],
    ['explode', true, 'raises'], ['leave', true, 'exits'], ['getSet', true, 'set'], ['getNan', true, 'nan'], ['getInfinity', true, 'infinity'],
    ['getBytes', true, 'bytes'], ['getTupleKey', true, 'tuplekey'], ['getSecret', false, 'secret'], ['getMissing', true, null],
  ],
  words: { 'Ratings.label': 'not_forbidden' },
})

// The file of rules and entry.json, as the tool writes them.
export function rulesText(project) {
  const tables = {}
  for (const t of project.tables) tables[t.name] = t.columns.map((c) => ({ column: c.name, type: c.type, required: c.required, rules: c.rules }))
  return JSON.stringify({ shapes: {}, tables, callbacks: {} }, null, 2)
}
export function entryText(project) {
  const tables = {}
  for (const name of project.tableOrder) tables[name] = { rest: project.tables.find((t) => t.name === name).published }
  const entries = {}
  for (const [name, rest] of project.entries) entries[name] = { rest }
  return JSON.stringify({ functions: {}, entries, tables }, null, 2)
}
// What the driver is told to set up: the tables declared by their SQL, the seed, the functions of the rules in words.
export function setupOp(project) {
  return {
    do: 'setup',
    tables: project.tables.map((t) => ({
      name: t.name,
      columns: t.columns.map((c) => c.sql),
      seed: { columns: t.columns.map((c) => c.name), rows: t.rows.map((r) => [r.id, ...t.columns.map((c) => r[c.name])]) },
    })),
    words: project.words,
  }
}
export const entriesOp = (project) => ({ do: 'entries', map: Object.fromEntries(project.entries.filter(([, , fn]) => fn !== null).map(([name, , fn]) => [name, fn])) })

// ---------------------------------------------------------------- the state that the database must be in
export const columnsOf = (project, name) => project.tables.find((t) => t.name === name).columns
export const freshState = (project) => Object.fromEntries(project.tables.map((t) => [t.name, t.rows.map((r) => ({ ...r }))]))
export const cloneState = (state) => Object.fromEntries(Object.entries(state).map(([name, rows]) => [name, rows.map((r) => ({ ...r }))]))
// A dump as the driver gives it (_id and the columns) in the shape of the state (id and the columns).
export const dumpAsState = (dump) => Object.fromEntries(Object.entries(dump).map(([name, rows]) => [name, rows.map(({ _id, ...rest }) => ({ id: _id, ...rest }))]))
export function nextId(state, name) {
  return state[name].reduce((top, r) => Math.max(top, r.id), 0) + 1
}
// What a row looks like when it goes out: id, and every column; a yes-or-no column as true or false.
export function outRow(columns, raw, only = null) {
  const out = { id: raw.id }
  for (const c of columns) {
    if (only && !only.includes(c.name)) continue
    const value = raw[c.name]
    out[c.name] = c.kind === 'bool' && value !== null ? value !== 0 : value
  }
  return out
}

// ---------------------------------------------------------------- the date forms of 15.4, in JavaScript
// Gives the kept form (db.now() form, in UTC), or null when the text is no date of the forms of the design.
const DATE = /^([0-9]{4})-([0-9]{2})-([0-9]{2})(?:T([0-9]{2}):([0-9]{2})(?::([0-9]{2})(?:\.([0-9]{1,6}))?)?(Z|[+-][0-9]{2}:[0-9]{2})?)?$/
const leap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0
const monthDays = (y, m) => [31, leap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1]
const pad = (n, width) => String(n).padStart(width, '0')
export function keptDate(text) {
  const m = DATE.exec(text)
  if (!m) return null
  let [year, month, day] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const hasTime = m[4] !== undefined
  const hour = hasTime ? Number(m[4]) : 0
  const minute = hasTime ? Number(m[5]) : 0
  const second = m[6] !== undefined ? Number(m[6]) : 0
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > monthDays(year, month) || hour > 23 || minute > 59 || second > 59) return null
  let offset = 0
  if (m[8] !== undefined && m[8] !== 'Z') {
    const oh = Number(m[8].slice(1, 3))
    const om = Number(m[8].slice(4, 6))
    if (oh > 23 || om > 59) return null
    offset = (m[8][0] === '-' ? -1 : 1) * (oh * 60 + om)
  }
  let minutes = hour * 60 + minute - offset
  if (minutes < 0) {
    minutes += 1440
    day -= 1
    if (day < 1) { month -= 1; if (month < 1) { month = 12; year -= 1 } day = year >= 1 ? monthDays(year, month) : 1 }
  } else if (minutes >= 1440) {
    minutes -= 1440
    day += 1
    if (day > monthDays(year, month)) { day = 1; month += 1; if (month > 12) { month = 1; year += 1 } }
  }
  if (year < 1 || year > 9999) return null
  const fraction = ((m[7] || '') + '000').slice(0, 3)
  return pad(year, 4) + '-' + pad(month, 2) + '-' + pad(day, 2) + 'T' + pad(Math.floor(minutes / 60), 2) + ':' + pad(minutes % 60, 2) + ':' + pad(second, 2) + '.' + fraction + '+00:00'
}

// ---------------------------------------------------------------- a filter as a tree: evaluated, and written out
// A node: {t:'cmp', col, op, lit} (lit is null for null), {t:'fn', name, col, text}, {t:'and'|'or', l, r}, {t:'not', x}.
// A literal: {v: <value to compare>, text: <how it is written in a filter>}.
const cmpValues = (a, b) => (a < b ? -1 : a > b ? 1 : 0)
// The null rules of 15.6: eq null is true for a null; ne with a literal that is not null is true for a null; every other piece is false for a null.
export function compare(value, op, lit) {
  if (lit === null) return op === 'eq' ? value === null : value !== null
  if (op === 'eq') return value !== null && value === lit
  if (op === 'ne') return value === null || value !== lit
  if (value === null) return false
  const c = cmpValues(value, lit)
  return op === 'gt' ? c > 0 : op === 'ge' ? c >= 0 : op === 'lt' ? c < 0 : c <= 0
}
export function textFunction(name, value, text) {
  if (value === null) return false
  return name === 'contains' ? value.includes(text) : name === 'startswith' ? value.startsWith(text) : value.endsWith(text)
}
export function evaluate(node, row) {
  switch (node.t) {
    case 'cmp': return compare(row[node.col] ?? null, node.op, node.lit === null ? null : node.lit.v)
    case 'fn': return textFunction(node.name, row[node.col] ?? null, node.text)
    case 'and': return evaluate(node.l, row) && evaluate(node.r, row)
    case 'or': return evaluate(node.l, row) || evaluate(node.r, row)
    case 'not': return !evaluate(node.x, row)
    default: throw new Error('a node of the kind ' + node.t)
  }
}
const MIRROR = { eq: 'eq', ne: 'ne', gt: 'lt', ge: 'le', lt: 'gt', le: 'ge' }
const quoteText = (text) => "'" + text.replaceAll("'", "''") + "'"
// The text of a node. Parentheses only where the binding needs them (fully: every group), the literal on the left for a comparison when
// `flip(node)` says so.
export function render(node, { full = false, flip = () => false } = {}) {
  const wrap = (text) => '(' + text + ')'
  const go = (n, parent) => {
    switch (n.t) {
      case 'cmp': {
        const lit = n.lit === null ? 'null' : n.lit.text
        return flip(n) ? lit + ' ' + MIRROR[n.op] + ' ' + n.col : n.col + ' ' + n.op + ' ' + lit
      }
      case 'fn': return n.name + '(' + n.col + ', ' + quoteText(n.text) + ')'
      case 'not': {
        const inner = go(n.x, 'not')
        return 'not ' + (n.x.t === 'cmp' || n.x.t === 'fn' ? inner : wrap(inner))
      }
      case 'and': {
        const text = go(n.l, 'and') + ' and ' + go(n.r, 'and')
        return full ? wrap(text) : text
      }
      case 'or': {
        const text = go(n.l, 'or') + ' or ' + go(n.r, 'or')
        return full || parent === 'and' ? wrap(text) : text
      }
      default: throw new Error('a node of the kind ' + n.t)
    }
  }
  return go(node, null)
}

// ---------------------------------------------------------------- ordering as 15.5 says
// Rows by columns (each 'asc' or 'desc'), then by id. A null is the smallest, so it comes first when the order rises.
export function orderRows(rows, keys) {
  const all = keys.some(([name]) => name === 'id') ? keys : [...keys, ['id', 'asc']]
  return [...rows].sort((a, b) => {
    for (const [name, direction] of all) {
      const x = a[name] ?? null
      const y = b[name] ?? null
      let c = 0
      if (x === null && y === null) c = 0
      else if (x === null) c = -1
      else if (y === null) c = 1
      else c = cmpValues(x, y)
      if (c !== 0) return direction === 'desc' ? -c : c
    }
    return 0
  })
}

// ---------------------------------------------------------------- a small random generator, so that the same trees come every time
export function mulberry(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6D2B79F5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
