// Group loads: 15.2. odata.load() raises RuntimeError with a plain sentence when: a published table is not in the file of rules; the name of a published
// table or of one of its columns is not a plain name; a published table has a column id, or a column that SQLite reads as the key of a row (rowid, oid and
// _rowid_, in any mix of capitals); a column has a type that the list does not hold; or one of the two files is missing, is not JSON in UTF-8 or has a
// shape that is not read (the sentence of these names the file). It raises nothing else. A table is published only when its rest is exactly "crud" or
// "odata", and an entry only when its rest is exactly true.
// Each case is a copy of odata.py that stands beside a file of rules and an entry.json of its own, as the real one stands beside its own. The second part
// is a real run: a table whose columns only hold a word of the key of a row is read, changed and removed, and its rows are compared whole after every case.
import { makeRun, runOperations, runCases, section, shown, quiet, json, Tally, same, odataFile, haveOdata } from '../lib.mjs'
import { mainProject, oddProject, oddColumns, oddRows, outRow, rulesText, entryText, setupOp } from '../project.mjs'
import { addOk, changeOk, deleteOk } from './writes.mjs'

const clone = (x) => JSON.parse(JSON.stringify(x))
const ALL_TYPES = ['text', 'email', 'url', 'image', 'color', 'date', 'number', 'money', 'ms', 'bool']
const SERVICES = ['Scores', 'Ratings', 'getTopScore', 'getAverage']
// The three words that SQLite reads as the key of a row, each in three mixes of capitals
const KEY_NAMES = [['rowid', 'ROWID', 'RowId'], ['oid', 'OID', 'oId'], ['_rowid_', '_ROWID_', '_rOwId_']].flat()
// Names that only hold one of those words, or look like them
const NEAR_NAMES = ['rowidx', 'my_oid', 'oidx', '_rowid', 'rowid_', '_rowid__', 'x_rowid_', 'RowIdX', 'MY_OID', 'o', 'row', 'rowi', 'owid', 'roid', 'row_id', 'oid1', 'oid_', '_oid', 'rowid1', '_rowid_1', 'id_', '_id', 'idx', 'ID1']
// What a rest can be that is not exactly "crud" or "odata" (for a table), and not exactly true (for an entry)
const NOT_A_REST = [1, 'yes', 'true', 'True', 'CRUD', 'Crud', 'ODATA', 'OData', ' crud', 'odata ', 'crud\n', 'odata\u0000', '', null, false, 0, 2, -1, 1.5, ['crud'], [true], { rest: 'crud' }, 'rest']
// What a sentence says is wrong with a file, in words
const WHY_MISSING = /not there|missing|not found|no such|does not exist/i
const WHY_UNREAD = /read|folder|directory|not a file/i
const WHY_JSON = /JSON|UTF-8/
const WHY_OBJECT = /object/
const WHY_LIST = /list/
const WHY_NAME = /name/
// A name that is no plain name is given in the sentence as it stands in the file, between single quotes (a name with a quote, a backslash or a sign
// of control is written another way, and is not asked for). A letter that is no ASCII comes out as it is only when the file is read as UTF-8.
const ECHOED = ['Ratíngs', 'Ratıngs', 'ריט', 'naïve', 'עמודה', 'á']
const echo = (name) => (ECHOED.includes(name) || (/^[ -~]*$/.test(name) && !/['\\]/.test(name)) ? ["'" + name + "'"] : [])
// What an entry of entry.json can be that is no object with the rest true
const NOT_AN_OBJECT = ['odata', 'crud', true, 1, ['odata'], null, {}, { Rest: 'odata' }, { REST: 'crud' }, { rest_: 'odata' }, { 'rest ': 'odata' }, { rest: { rest: 'odata' } }]

function variants() {
  const rules = JSON.parse(rulesText(mainProject()))
  const entry = JSON.parse(entryText(mainProject()))
  const list = []
  const add = (title, change, want) => {
    const r = clone(rules)
    const e = clone(entry)
    change(r, e)
    list.push({ title, rules: JSON.stringify(r, null, 2), entry: JSON.stringify(e, null, 2), want })
  }
  // the whole text of one of the two files is replaced: a text, null (no file), {folder: true} (a folder where the file should be) or {b64} (bytes);
  // the sentence names that file and says what is wrong with it, in the words that `why` holds
  const file = (title, which, spec, why) => {
    list.push({ title, rules: which === 'rules.json' ? spec : JSON.stringify(rules, null, 2), entry: which === 'entry.json' ? spec : JSON.stringify(entry, null, 2), want: { raised: true, file: which, why } })
  }
  const column = (r, table, name) => r.tables[table].find((c) => c.column === name)
  add('the project as it is', () => {}, { raised: false, services: ['Scores', 'Ratings', 'getTopScore', 'getAverage'] })
  // 1. a published table that the file of rules does not hold
  add('a published table that the file of rules does not hold', (r, e) => { e.tables.Ghost = { rest: 'odata' } }, { raised: true })
  add('a published table with "crud" that the file of rules does not hold', (r, e) => { e.tables.Ghost = { rest: 'crud' } }, { raised: true })
  add('the file of rules holds no table at all, and one is published', (r) => { r.tables = {} }, { raised: true })
  add('the name of the table is the same with another capital letter', (r, e) => { e.tables.ratings = { rest: 'odata' } }, { raised: true })
  // 2. a name that is not plain
  const badNames = ['Bad Name', 'Rat"ings', '1Ratings', 'Ratings;', 'Ratings-x', 'Rat.ings', 'Ratings\n', 'Ratíngs', '', 'a b', "it's", 'Ratings--', 'R(1)', 'Ratings\u0000', 'Ratıngs', 'ריט', 'a/b', '$x', 'x$', 'a\tb']
  for (const name of badNames) {
    add('a published table named ' + shown(name), (r, e) => {
      r.tables[name] = clone(r.tables.Ratings)
      e.tables[name] = { rest: 'odata' }
    }, { raised: true, names: echo(name) })
  }
  const badColumns = ['my col', 'a"b', 'a-b', '1a', '', 'col\n', 'naïve', "it's", 'a;b', 'a b', 'a.b', 'col\u0000', 'a)b', 'x--', 'עמודה', 'a\tb', 'á']
  for (const name of badColumns) {
    add('a column of a published table named ' + shown(name), (r) => { column(r, 'Ratings', 'weight').column = name }, { raised: true, names: echo(name) })
  }
  // 3. a published table that has a column id
  for (const name of ['id', 'ID', 'Id', 'iD']) add('a published table that has the column ' + name, (r) => { column(r, 'Ratings', 'weight').column = name }, { raised: true })
  add('a published table with "crud" that has the column id', (r) => { column(r, 'Scores', 'delay').column = 'id' }, { raised: true })
  // 3b. a published table that has a column that SQLite reads as the key of a row: the sentence names the table and the column, and says why
  for (const name of KEY_NAMES) {
    add('a published table that has the column ' + name + ' (a name of the key of a row)', (r) => { column(r, 'Ratings', 'weight').column = name }, { raised: true, names: ['Ratings', name], why: /key/ })
  }
  for (const name of ['rowid', 'OID', '_RowId_']) {
    add('a published table with "crud" that has the column ' + name + ' (a name of the key of a row)', (r) => { column(r, 'Scores', 'delay').column = name }, { raised: true, names: ['Scores', name], why: /key/ })
  }
  add('a published table that has the column rowid as its first column, and the others as they are', (r) => { r.tables.Ratings.unshift({ column: 'rowid', type: 'number', required: false, rules: [] }) }, { raised: true, names: ['Ratings', 'rowid'], why: /key/ })
  add('a published table that has the column _rowid_ as its last column, and the others as they are', (r) => { r.tables.Ratings.push({ column: '_rowid_', type: 'text', required: false, rules: [] }) }, { raised: true, names: ['Ratings', '_rowid_'], why: /key/ })
  // 3c. a name that only holds one of those words is a name like any other
  for (const name of ['rowidx', 'my_oid']) {
    add('a published table that has the column ' + name + ' (it only holds a word of the key of a row)', (r) => { column(r, 'Ratings', 'weight').column = name }, { raised: false, services: SERVICES })
  }
  add('a published table that has all the columns that only hold a word of the key of a row', (r) => {
    r.tables.Ratings = [...r.tables.Ratings, ...NEAR_NAMES.map((name) => ({ column: name, type: 'text', required: false, rules: [] }))]
  }, { raised: false, services: SERVICES })
  add('a published table with "crud" that has the columns rowidx and my_oid', (r) => { column(r, 'Scores', 'delay').column = 'rowidx'; column(r, 'Scores', 'prize').column = 'my_oid' }, { raised: false, services: SERVICES })
  // 4. a type that the list does not hold
  for (const type of ['integer', 'Text', 'datetime', 'file', '', 'text ', 'Number', 'int', 'string', 'TEXT', 'boolean', 'float', 'enum', 'list', 'json']) {
    add('a column of a published table of the type ' + shown(type), (r) => { column(r, 'Ratings', 'weight').type = type }, { raised: true })
  }
  add('a column with no type', (r) => { delete column(r, 'Ratings', 'weight').type }, { raised: true })
  add('a column whose type is null', (r) => { column(r, 'Ratings', 'weight').type = null }, { raised: true })
  add('a column whose type is a number', (r) => { column(r, 'Ratings', 'weight').type = 5 }, { raised: true })
  add('a column whose type is a list', (r) => { column(r, 'Ratings', 'weight').type = ['text'] }, { raised: true })
  add('a column of the type "bool" and one of "date" and every other type that the list holds', (r) => {
    const columns = ALL_TYPES.map((type) => ({ column: 'c_' + type, type, required: false, rules: [] }))
    r.tables.Ratings = [...r.tables.Ratings, ...columns]
  }, { raised: false, services: ['Scores', 'Ratings', 'getTopScore', 'getAverage'] })
  // what is no refusal: a table that is not published may hold anything, and a name that is plain is plain
  add('a table that is not published has the column id, a name that is not plain and a type that is not on the list', (r) => {
    r.tables['Bad Name'] = [{ column: 'id', type: 'weird', required: false, rules: [] }, { column: 'my col', type: 'file', required: false, rules: [] }]
    r.tables.Hidden[0].type = 'integer'
  }, { raised: false, services: ['Scores', 'Ratings', 'getTopScore', 'getAverage'] })
  add('a table that is not published has the columns rowid, OID and _RowId_', (r) => {
    r.tables.Hidden.push(...['rowid', 'OID', '_RowId_'].map((name) => ({ column: name, type: 'text', required: false, rules: [] })))
  }, { raised: false, services: SERVICES })
  add('names that are plain but look like SQL', (r, e) => {
    r.tables.select = [{ column: 'order', type: 'text', required: true, rules: [] }, { column: 'from', type: 'number', required: false, rules: [] }, { column: '_x1', type: 'bool', required: false, rules: [] }]
    e.tables.select = { rest: 'odata' }
  }, { raised: false, services: ['Scores', 'Ratings', 'select', 'getTopScore', 'getAverage'] })
  add('names of letters, digits and an underscore, not starting with a digit', (r, e) => {
    r.tables._T9 = [{ column: 'a_1', type: 'text', required: false, rules: [] }, { column: '_', type: 'text', required: false, rules: [] }, { column: 'Z', type: 'date', required: false, rules: [] }]
    e.tables._T9 = { rest: 'crud' }
  }, { raised: false, services: ['Scores', 'Ratings', '_T9', 'getTopScore', 'getAverage'] })
  add('nothing is published', (r, e) => { e.tables = {}; e.entries = {} }, { raised: false, services: [] })
  add('only entries are published', (r, e) => { e.tables = {} }, { raised: false, services: ['getTopScore', 'getAverage'] })
  add('only a table is published, with no entry', (r, e) => { e.entries = {}; delete e.tables.Scores }, { raised: false, services: ['Ratings'] })

  // 5. a table is published only when its rest is exactly "crud" or "odata", and an entry only when its rest is exactly true
  for (const value of NOT_A_REST) {
    add('a table whose rest is ' + shown(value) + ' publishes nothing', (r, e) => { r.tables.Extra = clone(r.tables.Ratings); e.tables.Extra = { rest: value } }, { raised: false, services: SERVICES })
    add('an entry whose rest is ' + shown(value) + ' publishes nothing', (r, e) => { e.entries.getExtra = { rest: value } }, { raised: false, services: SERVICES })
  }
  for (const value of ['crud', 'odata']) add('an entry whose rest is ' + shown(value) + ' publishes nothing', (r, e) => { e.entries.getExtra = { rest: value } }, { raised: false, services: SERVICES })
  add('a table whose rest is true publishes nothing', (r, e) => { r.tables.Extra = clone(r.tables.Ratings); e.tables.Extra = { rest: true } }, { raised: false, services: SERVICES })
  for (const how of NOT_AN_OBJECT) {
    add('a table that is ' + shown(how) + ' in entry.json publishes nothing', (r, e) => { r.tables.Extra = clone(r.tables.Ratings); e.tables.Extra = how }, { raised: false, services: SERVICES })
    add('an entry that is ' + shown(how) + ' in entry.json publishes nothing', (r, e) => { e.entries.getExtra = how }, { raised: false, services: SERVICES })
  }
  add('an entry whose rest is true is published, and so is one more table of "odata"', (r, e) => {
    r.tables.Extra = clone(r.tables.Ratings)
    e.tables.Extra = { rest: 'odata' }
    e.entries.getExtra = { rest: true }
  }, { raised: false, services: ['Scores', 'Ratings', 'Extra', 'getTopScore', 'getAverage', 'getExtra'] })
  // a table that publishes nothing is not looked at: it may be missing from the file of rules, or have a name that is not plain
  for (const value of [1, 'yes', 'CRUD', true, 'true', null, false]) {
    add('a table that the file of rules does not hold, with the rest ' + shown(value) + ', publishes nothing and is no mistake', (r, e) => { e.tables.Ghost = { rest: value } }, { raised: false, services: SERVICES })
    add('a table with a name that is not plain, with the rest ' + shown(value) + ', publishes nothing and is no mistake', (r, e) => { r.tables['Bad Name'] = clone(r.tables.Ratings); e.tables['Bad Name'] = { rest: value } }, { raised: false, services: SERVICES })
  }

  // 6. a file that is missing, a file that is not JSON in UTF-8, a file whose shape is not read: one RuntimeError, and the sentence names the file
  const both = { 'rules.json': JSON.stringify(rules, null, 2), 'entry.json': JSON.stringify(entry, null, 2) }
  for (const which of ['rules.json', 'entry.json']) {
    const good = both[which]
    file('the file ' + which + ' is missing', which, null, WHY_MISSING)
    file('a folder stands where ' + which + ' should', which, { folder: true }, WHY_UNREAD)
    for (const [what, text] of [
      ['empty', ''], ['only white space', ' \n\t '], ['a word', 'not json'], ['an open brace', '{'], ['an open bracket', '['], ['a name with no value', '{"tables"'], ['cut in the middle', good.slice(0, Math.floor(good.length / 2))],
      ['single quotes', "{'tables': {}}"], ['a comma at the end', '{"tables": {},}'], ['names with no quotes', '{tables: {}}'], ['two objects', good + good], ['a word after the object', good + ' x'], ['a comment', '// x\n' + good],
      ['a byte order mark', String.fromCharCode(0xfeff) + good], ['a tab inside a text', '{"tables": {"a\tb": []}}'], ['a hexadecimal number', '{"tables": 0x1}'],
      ['nested a hundred thousand deep', '['.repeat(100000)], ['nested a hundred thousand deep and closed', '['.repeat(100000) + ']'.repeat(100000)],
    ]) file('the file ' + which + ' is not JSON: ' + what, which, text, WHY_JSON)
    file('the file ' + which + ' is not UTF-8: a byte that no text holds, after the object', which, { b64: Buffer.concat([Buffer.from(good), Buffer.from([0xff])]).toString('base64') }, WHY_JSON)
    file('the file ' + which + ' is not UTF-8: a byte that no text holds, alone', which, { b64: Buffer.from([0xff]).toString('base64') }, WHY_JSON)
    file('the file ' + which + ' is not UTF-8: it is UTF-16 text', which, { b64: Buffer.from('\ufeff' + good, 'utf16le').toString('base64') }, WHY_JSON)
    file('the file ' + which + ' is not UTF-8: a cut sequence', which, { b64: Buffer.concat([Buffer.from(good.slice(0, -1)), Buffer.from([0xe2, 0x98]), Buffer.from('}')]).toString('base64') }, WHY_JSON)
    for (const [what, text] of [['a list', '[]'], ['a list that holds the object', '[' + good + ']'], ['null', 'null'], ['a number', '3'], ['a text', '"x"'], ['true', 'true'], ['false', 'false'], ['NaN', 'NaN']]) {
      file('the file ' + which + ' holds ' + what + ', and no object', which, text, WHY_OBJECT)
    }
  }
  file('the file rules.json holds a number of five thousand digits', 'rules.json', '1'.repeat(5000), /JSON|UTF-8|object/)
  file('both files are missing: the sentence names the first, rules.json', 'rules.json', null, WHY_MISSING)
  list[list.length - 1].entry = null
  file('both files are lists: the sentence names the first, rules.json', 'rules.json', '[]', WHY_OBJECT)
  list[list.length - 1].entry = '[]'
  // the shape of the file of rules, for a table that is published
  for (const [what, value] of [['a list', []], ['a list that holds the names', ['Ratings', 'Scores']], ['null', null], ['a text', 'Ratings'], ['a number', 3], ['true', true], ['false', false]]) {
    add('the file of rules holds ' + what + ' for its tables', (r) => { r.tables = value }, { raised: true, file: 'rules.json', names: ['tables'], why: WHY_OBJECT })
  }
  for (const [what, value] of [['null', null], ['an object with no name in it', {}], ['an object with a name in it', { weight: 1 }], ['a text', 'stars'], ['a number', 5], ['true', true], ['false', false]]) {
    add('the columns of the published table Ratings are ' + what, (r) => { r.tables.Ratings = value }, { raised: true, file: 'rules.json', names: ['Ratings'], why: WHY_LIST })
    add('the columns of the published table Scores (crud) are ' + what, (r) => { r.tables.Scores = value }, { raised: true, file: 'rules.json', names: ['Scores'], why: WHY_LIST })
  }
  for (const [what, value] of [
    ['null', null], ['a text', 'stars'], ['a number', 5], ['a list', []], ['true', true], ['an object with no column', { type: 'number', required: false, rules: [] }], ['an object whose column is a number', { column: 5, type: 'text', required: false, rules: [] }],
    ['an object whose column is null', { column: null, type: 'text', required: false, rules: [] }], ['an object whose column is a list', { column: ['a'], type: 'text', required: false, rules: [] }], ['an empty object', {}],
  ]) {
    add('a column of the published table Ratings is ' + what, (r) => { r.tables.Ratings[2] = value }, { raised: true, file: 'rules.json', names: ['Ratings'], why: WHY_NAME })
  }
  // the shape of entry.json
  for (const [what, value] of [['a list', []], ['null', null], ['a text', 'x'], ['a number', 3], ['true', true], ['false', false]]) {
    add('entry.json holds ' + what + ' for its tables', (r, e) => { e.tables = value }, { raised: true, file: 'entry.json', names: ['tables'], why: WHY_OBJECT })
    add('entry.json holds ' + what + ' for its entries', (r, e) => { e.entries = value }, { raised: true, file: 'entry.json', names: ['entries'], why: WHY_OBJECT })
  }
  // what is no mistake: a table that is not published is not looked at, a part that is missing is empty, a part that is not read may hold anything
  for (const [what, value] of [['null', null], ['an object', {}], ['a text', 'x'], ['a number', 3], ['a list of what are no objects', [null, 3, 'x', []]], ['a list that holds a column that is no object', [{ column: 'a', type: 'text' }, null]]]) {
    add('a table that is not published has ' + what + ' for its columns', (r) => { r.tables.Hidden = value }, { raised: false, services: SERVICES })
  }
  add('keys that this file does not read are no mistake, in both files', (r, e) => { r.extra = [1]; r.callbacks = 7; r.shapes = null; e.extra = null; e.functions = 'x' }, { raised: false, services: SERVICES })
  add('entry.json has no entries', (r, e) => { delete e.entries }, { raised: false, services: ['Scores', 'Ratings'] })
  add('entry.json has no tables', (r, e) => { delete e.tables }, { raised: false, services: ['getTopScore', 'getAverage'] })
  add('the file of rules has no tables, and nothing is published', (r, e) => { delete r.tables; e.tables = {} }, { raised: false, services: ['getTopScore', 'getAverage'] })
  add('both files are empty objects', (r, e) => { for (const key of Object.keys(r)) delete r[key]; for (const key of Object.keys(e)) delete e[key] }, { raised: false, services: [] })
  return list
}

// What a sentence has to hold besides being one plain sentence: the file that it names (and not the other one, and no path), the words that it names, and
// a word that says why.
function sentenceProblems(message, want) {
  const problems = []
  if (want.file !== undefined) {
    const other = want.file === 'rules.json' ? 'entry.json' : 'rules.json'
    if (!message.includes(want.file)) problems.push('the sentence does not name the file ' + want.file + ': ' + shown(message, 200))
    if (message.includes(other)) problems.push('the sentence names ' + other + ', and the failure is in ' + want.file + ': ' + shown(message, 200))
    if (/[\\/]|Errno|variants|kavana-odata|Error\b|Exception/.test(message)) problems.push('the sentence holds a path or the words of the system: ' + shown(message, 200))
  }
  for (const word of want.names || []) if (!message.includes(word)) problems.push('the sentence does not name ' + shown(word) + ': ' + shown(message, 200))
  if (want.why && !want.why.test(message)) problems.push('the sentence does not say why (' + String(want.why) + '): ' + shown(message, 200))
  return problems
}

async function refusals() {
  await section('8 loads: what load() refuses, and what it does not (15.2)', async () => {
    const run = makeRun(mainProject())
    const list = variants()
    const operations = [setupOp(run.project)]
    list.forEach((v, at) => operations.push({ do: 'variant', number: at, source: odataFile, rules: v.rules, entry: v.entry, answers: v.want.raised ? [] : [['GET', '/', '']] }))
    const done = haveOdata() ? runOperations(run, operations) : { crashed: 'odata.py is not in the template' }
    const tally = new Tally('load')
    if (done.crashed) for (const v of list) tally.case(v.title, [done.crashed])
    else if (done.results[0].error) for (const v of list) tally.case(v.title, ['the setup of the project failed: ' + done.results[0].error])
    else {
      list.forEach((v, at) => {
        const result = done.results[at + 1]
        const problems = []
        if (result.error) problems.push(result.error)
        else {
          const got = result.value
          if (v.want.raised) {
            if (got.raised !== 'RuntimeError') problems.push('load() raised ' + shown(got.raised) + ', expected RuntimeError')
            else {
              const message = got.message
              if (typeof message !== 'string' || message.trim() === '') problems.push('the sentence of the error is empty')
              else if (/[\r\n]/.test(message.trim()) || message.length > 400) problems.push('the sentence of the error is not one plain sentence: ' + shown(message, 200))
              else if (/Traceback|File "/.test(message)) problems.push('the sentence of the error holds a trace: ' + shown(message, 200))
              else problems.push(...sentenceProblems(message, v.want))
              if (got.chained) problems.push('the error keeps the error that it was made from, as its cause or its context, and a trace would print that one with the path of the file')
            }
          } else {
            if (got.raised !== null) problems.push('load() raised ' + got.raised + ': ' + got.message)
            const answer = got.answers && got.answers[0]
            if (!answer || answer.raised) problems.push('the service document could not be asked: ' + shown(answer))
            else {
              let body = null
              try { body = JSON.parse(answer.body) } catch (error) { problems.push('the service document is no JSON') }
              if (body) {
                const names = (body.value || []).map((x) => x.name)
                if (!same(names, v.want.services)) problems.push('the service document lists ' + shown(names) + ', expected ' + shown(v.want.services))
              }
            }
          }
        }
        tally.case(v.title, problems)
      })
    }
    tally.done()
  })
}

// ---------------------------------------------------------------- columns whose names only hold a word of the key of a row
const BY = Object.fromEntries(oddRows.map((r) => [r.id, r]))
const NOTHING = { status: 404 }
const BAD = { status: 400 }
const rowOf = (id) => ({ status: 200, json: { '@odata.context': '$metadata#Odd/$entity', ...outRow(oddColumns, BY[id]) } })
const listOf = (ids, only) => ({ status: 200, json: { '@odata.context': '$metadata#Odd', value: ids.map((id) => outRow(oddColumns, BY[id], only || null)) }, noCount: true, nextLink: null })
const rowNow = (id) => (state) => ({ status: 200, json: { '@odata.context': '$metadata#Odd/$entity', ...outRow(oddColumns, state.Odd.find((r) => r.id === id)) } })
const everyRow = (state) => ({ status: 200, json: { '@odata.context': '$metadata#Odd', value: state.Odd.map((r) => outRow(oddColumns, r)) }, noCount: true, nextLink: null })
const get = (title, path, expectation, query = '') => ({ title: title + (query ? '  [?' + query + ']' : ''), method: 'GET', path, query, expect: expectation })

async function oddNames() {
  await section('8 loads, the columns rowidx, my_oid and the like: they are taken, and their rows are read, changed and removed rightly (15.2)', async () => {
    const run = makeRun(oddProject())
    const cases = []
    const add = (...cs) => cases.push(...cs)
    // ---- read: the key of a row is the key, whatever the columns hold (every number column holds the keys of the rows in another order)
    add(get('the list', '/Odd', listOf([1, 2, 3, 4])))
    for (const id of [1, 2, 3, 4]) add(get('GET /Odd(' + id + ') is the row with the key ' + id, '/Odd(' + id + ')', rowOf(id)))
    for (const id of [0, 5, 9, 10]) add(get('GET /Odd(' + id + ') is no row', '/Odd(' + id + ')', NOTHING))
    for (const [query, ids] of [
      ['$orderby=rowidx', [4, 1, 2, 3]], ['$orderby=rowidx desc', [3, 2, 1, 4]], ['$orderby=my_oid desc', [2, 1, 4, 3]], ['$orderby=oidx', [2, 3, 4, 1]], ['$orderby=_rowid', [3, 4, 1, 2]], ['$orderby=rowid_ desc,id', [3, 2, 1, 4]],
      ['$orderby=x_rowid_', [2, 3, 4, 1]], ['$orderby=rowidx desc,my_oid', [3, 2, 1, 4]], ['$orderby=id desc', [4, 3, 2, 1]],
      ['$filter=rowidx eq 1', [4]], ['$filter=my_oid eq 1', [3]], ['$filter=oidx gt 2', [1, 4]], ['$filter=_rowid eq \'r1\'', [3]], ['$filter=startswith(rowid_,\'r\')', [1, 2, 3, 4]], ['$filter=contains(x_rowid_,\'4\')', [1]],
      ['$filter=id eq 2 and rowidx eq 3', [2]], ['$filter=id eq 2 and rowidx eq 2', []], ['$filter=id eq 1 or rowidx eq 1', [1, 4]], ['$filter=rowidx lt 3 and my_oid gt 2', [1]], ['$filter=not rowidx eq 1', [1, 2, 3]],
    ]) add(get('GET /Odd with the query', '/Odd', listOf(ids), query.replace(/ /g, '%20')))
    add(get('$select=rowidx,my_oid', '/Odd', listOf([1, 2, 3, 4], ['rowidx', 'my_oid']), '$select=rowidx,my_oid'))
    add(get('$select=_rowid', '/Odd', listOf([1, 2, 3, 4], ['_rowid']), '$select=_rowid'))
    add(get('$select=x_rowid_,oidx,rowid_', '/Odd', listOf([1, 2, 3, 4], ['oidx', 'rowid_', 'x_rowid_']), '$select=x_rowid_,oidx,rowid_'))
    add(get('$count and $skip and $top', '/Odd', { status: 200, json: { '@odata.context': '$metadata#Odd', '@odata.count': 4, value: [2, 3].map((id) => outRow(oddColumns, BY[id])) }, nextLink: null }, '$count=true&$skip=1&$top=2&$orderby=id'))
    // ---- the words of the key are no columns of this table
    for (const word of ['rowid', 'oid', '_rowid_', 'ROWID', 'Oid']) {
      add(get('$filter with ' + word + ' is no column', '/Odd', BAD, '$filter=' + word + '%20eq%201'))
      add(get('$orderby=' + word + ' is no column', '/Odd', BAD, '$orderby=' + word))
      add(get('$select=' + word + ' is no column', '/Odd', BAD, '$select=' + word))
      add({ title: 'POST with the name ' + word + ' is refused: it is no column', method: 'POST', path: '/Odd', body: json({ [word]: 1 }), expect: BAD })
      add({ title: 'PATCH with the name ' + word + ' is refused: it is no column', method: 'PATCH', path: '/Odd(2)', body: json({ [word]: 1 }), expect: BAD })
    }
    // ---- change: a column is changed, and the key never is; a value of a column is not a key
    add(changeOk('Odd', 2, { rowidx: 9 }, 'PATCH /Odd(2) with rowidx 9 changes the column of the row with the key 2'))
    add(get('GET /Odd(2) after it', '/Odd(2)', rowNow(2)))
    add(get('GET /Odd(9): the value of rowidx is no key', '/Odd(9)', NOTHING))
    add({ title: 'PATCH /Odd(9): the value of rowidx is no key', method: 'PATCH', path: '/Odd(9)', body: json({ oidx: 1 }), expect: NOTHING })
    add(changeOk('Odd', 3, { my_oid: null, _rowid: '' }, 'PATCH /Odd(3) with null and an empty text: missing values'))
    add(changeOk('Odd', 1, { oidx: 7, rowid_: 'zz', x_rowid_: 'yy' }, 'PATCH /Odd(1) with three columns'))
    add(changeOk('Odd', 4, { rowidx: 4, my_oid: 4, _rowid: 'r4' }, 'PATCH /Odd(4) with values that are the key of the row itself'))
    add(changeOk('Odd', 4, { id: 4, oidx: 3 }, 'PATCH /Odd(4) with id equal to the key'))
    add(get('GET /Odd after the changes', '/Odd', everyRow))
    add(get('GET /Odd ordered by rowidx after the changes', '/Odd', (state) => ({ status: 200, json: { '@odata.context': '$metadata#Odd', value: [...state.Odd].sort((a, b) => a.rowidx - b.rowidx || a.id - b.id).map((r) => outRow(oddColumns, r)) }, noCount: true, nextLink: null }), '$orderby=rowidx'))
    // ---- add: the number of the new row is the key
    add(addOk('Odd', { rowidx: 5, my_oid: 6, oidx: 8, _rowid: 'p', rowid_: 'q', x_rowid_: 'r' }, 'POST adds the row with the key 5'))
    add(addOk('Odd', {}, 'POST of {} adds a row of missing values, with the key 6'))
    add(addOk('Odd', { rowidx: 1, my_oid: 1 }, 'POST adds a row whose values are the keys of other rows, with the key 7'))
    add(get('GET /Odd(5)', '/Odd(5)', rowNow(5)))
    add(get('GET /Odd(6)', '/Odd(6)', rowNow(6)))
    add(get('GET /Odd(7)', '/Odd(7)', rowNow(7)))
    add(get('GET /Odd(8) is no row', '/Odd(8)', NOTHING))
    // ---- remove: the row with that key, and no other
    add(deleteOk('Odd', 1, 'DELETE /Odd(1) removes the row with the key 1'))
    add(get('GET /Odd(1) after it is no row', '/Odd(1)', NOTHING))
    add({ title: 'DELETE /Odd(1) again is 404', method: 'DELETE', path: '/Odd(1)', expect: NOTHING })
    add({ title: 'DELETE /Odd(9): the value of rowidx is no key, and no row is removed', method: 'DELETE', path: '/Odd(9)', expect: NOTHING })
    add({ title: 'DELETE /Odd(8) is 404, and no row is removed', method: 'DELETE', path: '/Odd(8)', expect: NOTHING })
    add(deleteOk('Odd', 2, 'DELETE /Odd(2) removes the row with the key 2 (its rowidx is 9)'))
    add(deleteOk('Odd', 7, 'DELETE /Odd(7) removes the row with the key 7'))
    add(get('GET /Odd after the removals', '/Odd', everyRow))
    add(get('GET /Odd(3) is still there', '/Odd(3)', rowNow(3)))
    add(deleteOk('Odd', 3, 'DELETE /Odd(3)'))
    add(deleteOk('Odd', 4, 'DELETE /Odd(4)'))
    add(deleteOk('Odd', 5, 'DELETE /Odd(5)'))
    add(deleteOk('Odd', 6, 'DELETE /Odd(6)'))
    add(get('GET /Odd with no row left', '/Odd', everyRow))
    add(addOk('Odd', { rowidx: 2 }, 'POST into the empty table'))
    add(get('GET /Odd with the one new row', '/Odd', everyRow))
    const { done } = runCases('odd names', run, cases, { track: true })
    quiet('odd names', done)
  })
}

export default async function loads() {
  await refusals()
  await oddNames()
}
