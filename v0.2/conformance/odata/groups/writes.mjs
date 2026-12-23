// Group writes: 15.4. The body, its names, the missing values, the dates, every rule refused with the whole body, a change whose row as it
// will be breaks a rule, the refusal of the database, the delete, the size of a body. The tables are compared whole after every case.
import { makeRun, runCases, runOperations, section, expect, json, text, bytes, repeat, shown, quiet, REFUSED, Tally, firstDifference, same } from '../lib.mjs'
import { mainProject, ratingsColumns, scoresColumns, oddColumns, ratingsRows, scoresRows, nextId, outRow, keptDate, rulesText } from '../project.mjs'

const columnsOfTable = { Ratings: ratingsColumns, Scores: scoresColumns, Odd: oddColumns }
const detail = (code, target, message) => ({ code, target, message })
const refusal = (...details) => ({ status: 422, json: { error: { code: 'refused', message: REFUSED, details } } })
const DATABASE = detail('database', '', 'The database did not take the row.')
const scanned = (target) => detail('scan', target, 'looks like an injection')
const BAD = { status: 400 }
const NOTHING = { status: 404 }
const TYPE_WORDS = { text: 'not a text', number: 'not a number', date: 'not a date', bool: 'not yes or no' }

// What a value is when the row keeps it: a missing value is null, a date is brought to the kept form, a yes-or-no is 1 or 0.
const keptValue = (c, v) => (v === null || v === '' ? null : c.kind === 'date' ? keptDate(v) : c.kind === 'bool' ? (v ? 1 : 0) : v)
const bodyOf = (body) => (typeof body === 'string' ? text(body) : body && body.kind ? body : json(body))
const label = (x) => shown(x, 70)

export function addOk(table, body, title, extra = {}) {
  const columns = columnsOfTable[table]
  const { forced = {}, ...more } = extra
  let row = null
  return {
    title, method: 'POST', path: '/' + table, body: bodyOf(body), ...more,
    expect: (state) => {
      row = { id: nextId(state, table) }
      for (const c of columns) row[c.name] = body && typeof body === 'object' && c.name in body ? keptValue(c, body[c.name]) : null
      Object.assign(row, forced)
      return { status: 201, headers: { Location: '/odata/' + table + '(' + row.id + ')' }, json: { '@odata.context': '$metadata#' + table + '/$entity', ...outRow(columns, row) } }
    },
    effect: (state) => { state[table].push(row) },
  }
}
export function changeOk(table, id, body, title, extra = {}) {
  const columns = columnsOfTable[table]
  const { forced = {}, ...more } = extra
  let row = null
  return {
    title, method: 'PATCH', path: '/' + table + '(' + id + ')', body: bodyOf(body), ...more,
    expect: (state) => {
      row = { ...state[table].find((r) => r.id === id) }
      for (const c of columns) if (body && typeof body === 'object' && c.name in body) row[c.name] = keptValue(c, body[c.name])
      Object.assign(row, forced)
      return { status: 200, json: { '@odata.context': '$metadata#' + table + '/$entity', ...outRow(columns, row) } }
    },
    effect: (state) => { const at = state[table].findIndex((r) => r.id === id); state[table][at] = row },
  }
}
export const deleteOk = (table, id, title) => ({
  title, method: 'DELETE', path: '/' + table + '(' + id + ')', expect: { status: 204 },
  effect: (state) => { state[table] = state[table].filter((r) => r.id !== id) },
})
const refused = (title, method, path, body, expectation, extra = {}) => ({ title, method, path, body: body === undefined ? undefined : bodyOf(body), expect: expectation, ...extra })
const postRefused = (title, body, expectation, extra = {}) => refused(title, 'POST', '/Ratings', body, expectation, extra)
const patchRefused = (title, id, body, expectation, extra = {}) => refused(title, 'PATCH', '/Ratings(' + id + ')', body, expectation, extra)

// ---------------------------------------------------------------- dates: the input and the kept text, written out by hand
export const DATES_OK = [
  ['2024-01-15', '2024-01-15T00:00:00.000+00:00'],
  ['2024-02-29', '2024-02-29T00:00:00.000+00:00'],
  ['2000-02-29', '2000-02-29T00:00:00.000+00:00'],
  ['9999-12-31', '9999-12-31T00:00:00.000+00:00'],
  ['2024-01-15T10:30', '2024-01-15T10:30:00.000+00:00'],
  ['2024-01-15T10:30:00', '2024-01-15T10:30:00.000+00:00'],
  ['2024-01-15T00:00', '2024-01-15T00:00:00.000+00:00'],
  ['2024-01-15T23:59:59', '2024-01-15T23:59:59.000+00:00'],
  ['2024-01-15T10:30:00.1', '2024-01-15T10:30:00.100+00:00'],
  ['2024-01-15T10:30:00.12', '2024-01-15T10:30:00.120+00:00'],
  ['2024-01-15T10:30:00.123', '2024-01-15T10:30:00.123+00:00'],
  ['2024-01-15T10:30:00.1234', '2024-01-15T10:30:00.123+00:00'],
  ['2024-01-15T10:30:00.12345', '2024-01-15T10:30:00.123+00:00'],
  ['2024-01-15T10:30:00.123456', '2024-01-15T10:30:00.123+00:00'],
  ['2024-01-15T10:30:00.999999', '2024-01-15T10:30:00.999+00:00'],
  ['2024-01-15T10:30:00.000001', '2024-01-15T10:30:00.000+00:00'],
  ['2024-01-15T10:30Z', '2024-01-15T10:30:00.000+00:00'],
  ['2024-01-15T10:30:00Z', '2024-01-15T10:30:00.000+00:00'],
  ['2024-01-15T10:30:00.5Z', '2024-01-15T10:30:00.500+00:00'],
  ['2024-01-15T10:30+02:00', '2024-01-15T08:30:00.000+00:00'],
  ['2024-01-15T10:30:00+02:00', '2024-01-15T08:30:00.000+00:00'],
  ['2024-01-15T10:30:00.25+02:00', '2024-01-15T08:30:00.250+00:00'],
  ['2024-01-15T10:30:00-05:30', '2024-01-15T16:00:00.000+00:00'],
  ['2024-01-15T10:30:00+00:00', '2024-01-15T10:30:00.000+00:00'],
  ['2024-01-15T10:30:00-00:00', '2024-01-15T10:30:00.000+00:00'],
  ['2024-01-15T10:30:00+14:00', '2024-01-14T20:30:00.000+00:00'],
  ['2024-01-01T01:00:00+02:00', '2023-12-31T23:00:00.000+00:00'],
  ['2024-12-31T23:30:00-01:00', '2025-01-01T00:30:00.000+00:00'],
  ['2024-03-01T00:30:00+01:00', '2024-02-29T23:30:00.000+00:00'],
  ['2023-03-01T00:30:00+01:00', '2023-02-28T23:30:00.000+00:00'],
  ['2024-02-28T23:30-01:00', '2024-02-29T00:30:00.000+00:00'],
  ['2024-01-15T23:59-23:59', '2024-01-16T23:58:00.000+00:00'],
  ['2024-01-15T00:00+23:59', '2024-01-14T00:01:00.000+00:00'],
  ['2024-01-15T00:00:00.000+00:00', '2024-01-15T00:00:00.000+00:00'],
  ['2024-01-15T23:59:59.999999+00:00', '2024-01-15T23:59:59.999+00:00'],
  ['2024-06-30T12:00:00.5-03:00', '2024-06-30T15:00:00.500+00:00'],
]
export const DATES_BAD = [
  '2024-02-30', '2023-02-29', '2100-02-29', '2024-13-01', '2024-00-10', '2024-01-00', '2024-01-32', '2024-04-31',
  '2024-01-15T24:00', '2024-01-15T10:60', '2024-01-15T10:30:60', '2024-01-15T25:00',
  '2024-1-5', '24-01-15', '2024/01/15', '2024-01-15 10:30', '2024-01-15t10:30', '2024-01-15T10:30z', '2024-01-15T10', '2024-01-15T10:3',
  '2024-01-15T10:30:0', '2024-01-15T10:30:00.', '2024-01-15T10:30:00.1234567', '2024-01-15T10:30:00.0000001', '2024-01-15T10:30:00.0123456', '2024-01-15T10:30:00.00000000', '2024-01-15T10:30:00.Z', '2024-01-15T10:30:00.1.2',
  '2024-01-15T10:30+2:00', '2024-01-15T10:30+0200', '2024-01-15T10:30+02', '2024-01-15T10:30+02:0', '2024-01-15T10:30+24:00', '2024-01-15T10:30+02:60',
  '2024-01-15+02:00', '2024-01-15Z', '2024-01-15T', 'T10:30', '10:30', 'not a date', 'today', 'null', 'true', '0', '2024',
  ' 2024-01-15', '2024-01-15 ', '2024-01-15\n', '\n2024-01-15', '2024-01-15T10:30\n', '2024-01-15T10:30:00Z\n', '2024-01-15\u0000',
  '２０２４-01-15', '2024-０１-15', '2024-01-15T１０:30', '٢٠٢٤-01-15',
  '2024-01-15T10:30:00,5', '20240115', '2024-W03-1', '2024-015', '+2024-01-15', '-2024-01-15',
  '2024-01-15T10:30:00+02:00Z', '2024-01-15T10:30:00Z+02:00', '2024-01-15T10:30:00ZZ', '2024-01-15T10:30:00 Z', '2024-01-15T10:30:00+02:00 ', '2024-01-15T10:30:00 +02:00',
  '2024-01-15T10:30:00+02:00:00', '2024-01-15T10:30:00.5+2', '0000-00-00', '2024-01-15T10:30:00−05:00',
]

// ---------------------------------------------------------------- bodies that are not one JSON object, and names that are not columns
const NOT_AN_OBJECT = [
  ['empty', ''], ['one space', ' '], ['newlines', '\n\n'], ['null', 'null'], ['true', 'true'], ['a number', '3'], ['a text', '"x"'], ['an empty array', '[]'], ['an array that holds an object', '[{"stars":3}]'],
  ['an unclosed object', '{'], ['an unclosed object with a name', '{"stars":3'], ['a trailing comma', '{"stars":3,}'], ['single quotes', "{'stars':3}"], ['names with no quotes', '{stars:3}'],
  ['two objects', '{"stars":3}{"stars":3}'], ['a text after the object', '{"stars":3}x'], ['a comment after the object', '{"stars":3}//x'], ['a comma after the object', '{"stars":3},'],
  ['NaN', '{"stars":NaN}'], ['Infinity', '{"stars":Infinity}'], ['-Infinity', '{"stars":-Infinity}'], ['a name with no value', '{"stars"}'], ['only a colon', '{:}'],
  ['a tab inside a text', '{"note":"a\tb"}'], ['a newline inside a text', '{"note":"a\nb"}'], ['a bad escape', '{"note":"\\x"}'], ['a short unicode escape', '{"note":"\\u12"}'],
  ['a number with a leading zero', '{"stars":03}'], ['a plus sign', '{"stars":+3}'], ['a hexadecimal number', '{"stars":0x3}'], ['a number that ends with a point', '{"stars":3.}'], ['a lone minus', '{"stars":-}'],
  ['a name that is not a text', '{1:2}'], ['a double comma', '{"stars":3,,"note":"ab"}'], ['a deep array', '[' .repeat(100000) + ']'.repeat(100000)],
  ['a deep object', '{"@a":' + '['.repeat(100000) + ']'.repeat(100000) + '}'], ['a deep object of objects', '{"@a":' + '{"a":'.repeat(50000) + '1' + '}'.repeat(50000) + '}'],
]
const NAMES_NOT_COLUMNS = [
  'foo', 'Stars', 'STARS', ' stars', 'stars ', 'rowid', '_rowid_', 'oid', 'ID', 'Id', 'iD', '__proto__', 'constructor', 'stars"', '"stars"', "stars'", '`stars`', 'stars; DROP TABLE Ratings',
  'stars) VALUES (1); --', 'stars=1', 'stars,note', 'Ratings.stars', 'stars.x', '', ' ', 'stars\u0000', 'stars​', 'סטארס', 's'.repeat(5000), '$stars', '$filter', '_stars', 'Stars1', 'sta rs',
  'stars\n', '\nstars', 'starś',
]

export default async function writes() {
  await section('4 writes: add, change, delete (15.4)', async () => {
    const run = makeRun(mainProject())
    const cases = []
    const add = (...cs) => cases.push(...cs)
    const goodAdd = { stars: 3 }

    // ---- the body: not one JSON object, at the list and at a row
    for (const [what, body] of NOT_AN_OBJECT) {
      const deepObject = what.startsWith('a deep object')
      add(postRefused('POST with ' + what, body, deepObject ? { statusIn: [400, 422] } : BAD))
      add(patchRefused('PATCH with ' + what, 3, body, deepObject ? { statusIn: [400, 422] } : BAD))
    }
    add(refused('POST with no body', 'POST', '/Ratings', undefined, BAD))
    add(refused('PATCH with no body', 'PATCH', '/Ratings(3)', undefined, BAD))
    // a body that is not UTF-8
    const prefix = Buffer.from('{"stars":3,"note":"')
    const suffix = Buffer.from('"}')
    const raws = [['a byte that is no UTF-8 at all', [0xff]], ['a cut sequence', [0xe2, 0x98]], ['an overlong form of a slash', [0xc0, 0xaf]], ['a surrogate written in UTF-8', [0xed, 0xa0, 0x80]], ['a byte above the last code point', [0xf4, 0x90, 0x80, 0x80]], ['a lone continuation byte', [0x80]], ['UTF-16 text', [0xff, 0xfe, 0x61, 0x00]]]
    for (const [what, list] of raws) {
      add(postRefused('POST with ' + what + ' inside a text', bytes(Buffer.concat([prefix, Buffer.from(list), suffix])), BAD))
      add(patchRefused('PATCH with ' + what + ' inside a text', 3, bytes(Buffer.concat([prefix, Buffer.from(list), suffix])), BAD))
    }
    add(postRefused('POST of a body in UTF-16', bytes(Buffer.from('﻿{"stars":3}', 'utf16le')), BAD))
    // a byte order mark in front of the object: the text of a JSON document starts with its first sign
    const mark = Buffer.from([0xef, 0xbb, 0xbf])
    for (const [what, body] of [['a UTF-8 byte order mark', Buffer.concat([mark, Buffer.from('{"stars":3}')])], ['two byte order marks', Buffer.concat([mark, mark, Buffer.from('{"stars":3}')])], ['a byte order mark inside a name', Buffer.concat([Buffer.from('{"'), mark, Buffer.from('stars":3}')])]]) {
      add(postRefused('POST with ' + what, bytes(body), BAD))
      add(patchRefused('PATCH with ' + what, 3, bytes(body), BAD))
    }
    // no name twice
    const doubles = [
      ['stars twice with the same value', '{"stars":3,"stars":3}'], ['stars twice', '{"stars":3,"stars":4}'], ['stars twice and between them another', '{"stars":3,"note":"ab","stars":4}'],
      ['stars twice, the second written with an escape', '{"stars":3,"\\u0073tars":4}'], ['an @ name twice', '{"stars":3,"@a":1,"@a":2}'], ['id twice', '{"id":3,"id":3}'],
      ['a name that is no column, twice', '{"foo":1,"foo":1}'], ['null twice', '{"note":null,"note":null}'],
    ]
    for (const [what, body] of doubles) {
      add(postRefused('POST with ' + what, body, BAD))
      add(patchRefused('PATCH with ' + what, 3, body, BAD))
    }

    // ---- the names: @, id, and the others
    for (const name of NAMES_NOT_COLUMNS) {
      add(postRefused('POST with the name ' + label(name) + ' (no column)', { stars: 3, [name]: 'x' }, BAD, { hostile: /['";)=]/.test(name) }))
      add(patchRefused('PATCH with the name ' + label(name) + ' (no column)', 3, { [name]: 'x' }, BAD))
    }
    for (const [what, body] of [['id: 1', { stars: 3, id: 1 }], ['id: 99', { stars: 3, id: 99 }], ['id: 17, the one that the new row would get', { stars: 3, id: 17 }], ['id: null', { stars: 3, id: null }], ['id: "x"', { stars: 3, id: 'x' }], ['id: ""', { stars: 3, id: '' }], ['only id', { id: 17 }], ['id: true', { stars: 3, id: true }], ['id: 0', { stars: 3, id: 0 }]]) add(postRefused('POST with ' + what + ' (an add takes no id)', body, BAD))
    for (const [what, id, body] of [
      ['id: 6 at /Ratings(5)', 5, { id: 6 }], ['id: "5" (a text) at /Ratings(5)', 5, { id: '5' }], ['id: 5.5', 5, { id: 5.5 }], ['id: [5]', 5, { id: [5] }], ['id: null', 5, { id: null }], ['id: true at /Ratings(1)', 1, { id: true }],
      ['id: 0 at /Ratings(5)', 5, { id: 0 }], ['id: 6 with a good column', 5, { id: 6, stars: 4 }], ['id: 5 and id of another kind', 5, { id: 5, ID: 5 }], ['id: 05 written as a text', 5, { id: '05' }],
    ]) add(patchRefused('PATCH with ' + what + ' (id has to equal the key)', id, body, BAD))
    // names that start with @ are not read, whatever their values are
    add(addOk('Ratings', { '@odata.type': '#Kavana.Ratings', stars: 3 }, 'POST with an @ name that holds a text'))
    add(addOk('Ratings', { '@': 1, stars: 3 }, 'POST with the name @ alone'))
    add(addOk('Ratings', { '@odata.etag': { x: [1, { y: null }] }, stars: 3 }, 'POST with an @ name that holds an object'))
    add(addOk('Ratings', { '@stars': 'bad', stars: 3 }, 'POST with an @ name that looks like a column and holds a wrong kind'))
    add(addOk('Ratings', { '@id': 99, stars: 3 }, 'POST with @id (it is not id)'))
    add(addOk('Ratings', { '@a': [1, 2], '@b': null, '@c': true, stars: 3 }, 'POST with three @ names'))
    add(changeOk('Ratings', 5, { '@odata.etag': 'W/"x"' }, 'PATCH with only an @ name changes nothing'))
    add(changeOk('Ratings', 5, { '@id': 99, id: 5, '@x': { y: 1 } }, 'PATCH with id equal to the key and @ names'))
    add(changeOk('Ratings', 5, {}, 'PATCH with an empty object changes nothing'))
    add(changeOk('Ratings', 5, { id: 5 }, 'PATCH with id equal to the key changes nothing'))
    add(changeOk('Ratings', 1, { id: 1, stars: 2 }, 'PATCH with id equal to the key and a column'))
    // white space around the object is no part of it
    add(addOk('Ratings', { stars: 3, note: 'ab' }, 'POST with white space around and inside the object', { body: text('  \n\t{ "stars" :\r\n 3 , "note" : "ab" }  \n ') }))

    // ---- missing values: null and an empty text, in an add
    add(postRefused('POST of {} lacks the required stars', {}, refusal(detail('required', 'stars', 'missing'))))
    add(postRefused('POST with stars null', { stars: null }, refusal(detail('required', 'stars', 'missing'))))
    add(postRefused('POST with stars ""', { stars: '' }, refusal(detail('required', 'stars', 'missing'))))
    add(postRefused('POST with only optional columns', { note: 'ab', weight: 3 }, refusal(detail('required', 'stars', 'missing'))))
    add(postRefused('POST with stars " " (a space is a text, not a missing value)', { stars: ' ' }, refusal(detail('type', 'stars', 'not a number'))))
    add(postRefused('POST with stars "null" (a text)', { stars: 'null' }, refusal(detail('type', 'stars', 'not a number'))))
    add(addOk('Ratings', { stars: 3, weight: null, note: null, code: null, active: null, rated: null, mail: null, link: null, label: null }, 'POST with null for every optional column keeps null'))
    add(addOk('Ratings', { stars: 3, weight: '', note: '', code: '', active: '', rated: '', mail: '', link: '', label: '' }, 'POST with "" for every optional column keeps null (not an empty text)'))
    add(addOk('Ratings', { stars: 2 }, 'POST with only stars: every other column is null'))
    add(addOk('Ratings', { stars: 3, note: ' ' + 'a' }, 'POST with a note that starts with a space keeps the space'))
    add(addOk('Scores', { player: 'dan' }, 'POST of a Scores row (a table with "crud") with only the player'))

    // ---- the kind of a value against the kind of a column: every kind of JSON value in every column
    const columnWords = [
      ['Ratings', 'stars', 'number'], ['Ratings', 'weight', 'number'], ['Ratings', 'note', 'text'], ['Ratings', 'code', 'text'], ['Ratings', 'active', 'bool'], ['Ratings', 'rated', 'date'],
      ['Ratings', 'mail', 'text'], ['Ratings', 'link', 'text'], ['Ratings', 'label', 'text'],
      ['Scores', 'player', 'text'], ['Scores', 'points', 'number'], ['Scores', 'prize', 'number'], ['Scores', 'delay', 'number'], ['Scores', 'avatar', 'text'], ['Scores', 'tint', 'text'],
    ]
    const wrongOf = {
      text: [['a number', 7], ['zero', 0], ['a fraction', 1.5], ['true', true], ['false', false], ['an empty object', {}], ['an object', { a: 1 }], ['an empty array', []], ['an array of texts', ['ab']]],
      number: [['a text', 'abc'], ['a text that looks like a number', '5'], ['a text with a point', '2.5'], ['a text in exponent form', '1e0'], ['a space', ' '], ['true', true], ['false', false], ['an empty object', {}], ['an empty array', []], ['an array with a number', [3]], ['a text "NaN"', 'NaN'], ['a text "-"', '-']],
      bool: [['1', 1], ['0', 0], ['2', 2], ['a fraction', 0.5], ['"true"', 'true'], ['"false"', 'false'], ['"yes"', 'yes'], ['"on"', 'on'], ['an empty object', {}], ['an empty array', []], ['an array with true', [true]], ['a space', ' ']],
      date: [['a number', 20240115], ['a big number', 1705314600], ['true', true], ['false', false], ['an empty object', {}], ['an empty array', []], ['an array with a date', ['2024-01-15']], ['a text that is no date', 'abc']],
    }
    for (const [table, name, kind] of columnWords) {
      for (const [what, value] of wrongOf[kind]) {
        const body = table === 'Ratings' && name !== 'stars' ? { stars: 3, [name]: value } : table === 'Scores' && name !== 'player' ? { player: 'dan', [name]: value } : { [name]: value }
        add(refused('POST ' + table + ' with ' + name + ' as ' + what, 'POST', '/' + table, body, refusal(detail('type', name, TYPE_WORDS[kind]))))
      }
    }
    // the same at a row: a change
    for (const [name, what, value, kind] of [
      ['stars', 'a text', 'x', 'number'], ['stars', 'true', true, 'number'], ['weight', 'an array', [1], 'number'], ['note', 'a number', 5, 'text'], ['note', 'true', true, 'text'], ['code', 'an object', {}, 'text'],
      ['active', '1', 1, 'bool'], ['active', 'a text', 'true', 'bool'], ['rated', 'a number', 20240115, 'date'], ['rated', 'a text that is no date', 'tomorrow', 'date'], ['mail', 'a number', 1, 'text'], ['label', 'false', false, 'text'],
    ]) add(patchRefused('PATCH with ' + name + ' as ' + what, 2, { [name]: value }, refusal(detail('type', name, TYPE_WORDS[kind]))))
    // NUL and a lone surrogate are no text for the rules
    add(postRefused('POST with a NUL inside the note', '{"stars":3,"note":"a\\u0000b"}', refusal(detail('type', 'note', 'not a text'))))
    add(postRefused('POST with a lone surrogate inside the note', '{"stars":3,"note":"ab\\ud800"}', refusal(detail('type', 'note', 'not a text'))))
    add(postRefused('POST with a lone low surrogate inside the label', '{"stars":3,"label":"\\udc00x"}', refusal(detail('type', 'label', 'not a text'))))
    // a number that python cannot read or cannot hold is not a 500
    add(postRefused('POST with a number of 1000 digits', '{"stars":' + '9'.repeat(1000) + '}', { statusIn: [400, 422] }))
    add(postRefused('POST with a number of 5000 digits', '{"stars":' + '9'.repeat(5000) + '}', { statusIn: [400, 422] }))
    add(postRefused('POST with the number 1e999', '{"stars":1e999}', { statusIn: [400, 422] }))
    add(postRefused('POST with the number -1e999', '{"stars":-1e999}', { statusIn: [400, 422] }))
    add(postRefused('POST with the number 1e-999 (it reads as 0)', '{"stars":1e-999}', refusal(detail('min', 'stars', 'at least 1'))))

    // ---- every rule, refused with the whole body
    const ruleCases = [
      ['stars 0.5 is under the minimum 1', { stars: 0.5 }, [detail('min', 'stars', 'at least 1')]],
      ['stars 0.999999', { stars: 0.999999 }, [detail('min', 'stars', 'at least 1')]],
      ['stars 0', { stars: 0 }, [detail('min', 'stars', 'at least 1')]],
      ['stars -3', { stars: -3 }, [detail('min', 'stars', 'at least 1')]],
      ['stars 5.5 is over the maximum 5', { stars: 5.5 }, [detail('max', 'stars', 'at most 5')]],
      ['stars 5.000001', { stars: 5.000001 }, [detail('max', 'stars', 'at most 5')]],
      ['stars 6', { stars: 6 }, [detail('max', 'stars', 'at most 5')]],
      ['stars 1000000', { stars: 1000000 }, [detail('max', 'stars', 'at most 5')]],
      ['weight 0.4 (a minimum with a point)', { stars: 3, weight: 0.4 }, [detail('min', 'weight', 'at least 0.5')]],
      ['weight 99.6 (a maximum with a point)', { stars: 3, weight: 99.6 }, [detail('max', 'weight', 'at most 99.5')]],
      ['weight 100', { stars: 3, weight: 100 }, [detail('max', 'weight', 'at most 99.5')]],
      ['note of 1 character (min of a text)', { stars: 3, note: 'x' }, [detail('min', 'note', 'at least 2 characters')]],
      ['note of 31 characters (max of a text)', { stars: 3, note: 'a'.repeat(31) }, [detail('max', 'note', 'at most 30 characters')]],
      ['note of 31 characters with an astral letter', { stars: 3, note: 'a'.repeat(15) + '\u{1f600}'.repeat(16) }, [detail('max', 'note', 'at most 30 characters')]],
      ['note that the scan refuses: a quote and a comment that ends the text', { stars: 3, note: "x'--" }, [scanned('note')]],
      ['note that the scan refuses: a script tag with code and its end', { stars: 3, note: '<script>b(1)</script>' }, [scanned('note')]],
      ['note of 31 characters that the scan would refuse: the scan is not asked of a text that is too long', { stars: 3, note: 'x'.repeat(28) + "'--" }, [detail('max', 'note', 'at most 30 characters')]],
      ['code in small letters (regex)', { stars: 3, code: 'ab123' }, [detail('regex', 'code', 'does not fit its pattern')]],
      ['code that is longer than the pattern (the whole value)', { stars: 3, code: 'AB1234' }, [detail('regex', 'code', 'does not fit its pattern')]],
      ['code that has a prefix', { stars: 3, code: 'XAB123' }, [detail('regex', 'code', 'does not fit its pattern')]],
      ['code that is too short', { stars: 3, code: 'AB12' }, [detail('regex', 'code', 'does not fit its pattern')]],
      ['code with a space at the end', { stars: 3, code: 'AB123 ' }, [detail('regex', 'code', 'does not fit its pattern')]],
      ['mail that is no address (email)', { stars: 3, mail: 'nope' }, [detail('email', 'mail', 'not an e-mail address')]],
      ['mail with a space', { stars: 3, mail: 'a b@x.org' }, [detail('email', 'mail', 'not an e-mail address')]],
      ['link that is no address (url)', { stars: 3, link: 'not a url' }, [detail('url', 'link', 'not a web address')]],
      ['link with another scheme', { stars: 3, link: 'ftp://x.org' }, [detail('url', 'link', 'not a web address')]],
      ['link that is a web address and that the scan refuses', { stars: 3, link: "http://a.org/';--" }, [scanned('link')]],
      ['code that its pattern and the scan refuse: two refusals of one column, in the order of the rules', { stars: 3, code: "x' or '1'='1" }, [detail('regex', 'code', 'does not fit its pattern'), scanned('code')]],
      ['label that the rule in words refuses (words)', { stars: 3, label: 'forbidden' }, [detail('words', 'label', 'refused by the rule in words')]],
      ['two refusals of two columns, written in the opposite order, come in the order of the table', { label: 'forbidden', link: 'zzz', mail: 'nope', note: "x'--", stars: 9 },
        [detail('max', 'stars', 'at most 5'), scanned('note'), detail('email', 'mail', 'not an e-mail address'), detail('url', 'link', 'not a web address'), detail('words', 'label', 'refused by the rule in words')]],
      ['a missing stars, a wrong weight and a short note, in the order of the table', { note: 'y', weight: 'x' },
        [detail('required', 'stars', 'missing'), detail('type', 'weight', 'not a number'), detail('min', 'note', 'at least 2 characters')]],
      ['three wrong kinds, in the order of the table', { rated: 'z', active: 'y', stars: 'x' }, [detail('type', 'stars', 'not a number'), detail('type', 'active', 'not yes or no'), detail('type', 'rated', 'not a date')]],
      ['a rule refusal and a taken code: the rules come first, the database is never asked', { stars: 9, code: 'AB123' }, [detail('max', 'stars', 'at most 5')]],
      ['a date that is no date next to a refusal of the rules', { stars: 0, rated: '2024-02-30' }, [detail('min', 'stars', 'at least 1'), detail('type', 'rated', 'not a date')]],
    ]
    for (const [what, body, details] of ruleCases) add(postRefused('POST with ' + what, body, refusal(...details)))
    // the same refusals at a change: the row as it will be
    for (const [what, id, body, details] of [
      ['stars 6', 1, { stars: 6 }, [detail('max', 'stars', 'at most 5')]],
      ['stars null (a required column cannot be emptied)', 1, { stars: null }, [detail('required', 'stars', 'missing')]],
      ['stars "" (the same)', 1, { stars: '' }, [detail('required', 'stars', 'missing')]],
      ['a note that the scan refuses and stars 9', 1, { stars: 9, note: "'#" }, [detail('max', 'stars', 'at most 5'), scanned('note')]],
      ['a code that its pattern and the scan refuse', 1, { code: "x' or '1'='1" }, [detail('regex', 'code', 'does not fit its pattern'), scanned('code')]],
      ['label forbidden', 2, { label: 'forbidden' }, [detail('words', 'label', 'refused by the rule in words')]],
      ['code in small letters', 2, { code: 'zz999' }, [detail('regex', 'code', 'does not fit its pattern')]],
      ['mail and link', 2, { link: 'x', mail: 'y' }, [detail('email', 'mail', 'not an e-mail address'), detail('url', 'link', 'not a web address')]],
      ['a taken code: the database refuses', 2, { code: 'AB123' }, [DATABASE]],
      // the note of the row 16 holds a script that the scan refuses: a change that names it is refused, and one that does not is not
      ['the stored note of the row 16 sent again', 16, { note: '<script>b(1)</script>' }, [scanned('note')]],
      ['a fault of the change at the row 16, and none for its stored note', 16, { stars: 7 }, [detail('max', 'stars', 'at most 5')]],
    ]) add(patchRefused('PATCH of the row ' + id + ' with ' + what, id, body, refusal(...details)))
    add(changeOk('Ratings', 16, { stars: 4 }, 'PATCH of stars at the row 16, whose stored note the scan refuses: the scan is of the body only'))
    add(changeOk('Ratings', 16, { weight: 1 }, 'PATCH of weight at the row 16'))
    add(changeOk('Ratings', 16, {}, 'PATCH with nothing at the row 16'))
    add(postRefused('POST with a taken code: the database refuses', { stars: 3, code: 'AB123' }, refusal(DATABASE)))
    add(postRefused('POST with a code taken by the row 2', { stars: 2, code: 'CD456' }, refusal(DATABASE)))
    add(refused('POST to Scores with no player', 'POST', '/Scores', {}, refusal(detail('required', 'player', 'missing'))))
    add(refused('POST to Scores with a long player', 'POST', '/Scores', { player: 'p'.repeat(21) }, refusal(detail('max', 'player', 'at most 20 characters'))))
    add(refused('POST to Scores with a player that the scan refuses', 'POST', '/Scores', { player: "x'--" }, refusal(scanned('player'))))
    add(refused('POST to Scores with a negative number of points', 'POST', '/Scores', { player: 'x', points: -1 }, refusal(detail('min', 'points', 'at least 0'))))
    add(refused('POST to Scores with two faults, in the order of the table', 'POST', '/Scores', { points: -0.5, player: '' }, refusal(detail('required', 'player', 'missing'), detail('min', 'points', 'at least 0'))))
    add(refused('PATCH of Scores(1) with a long player', 'PATCH', '/Scores(1)', { player: 'p'.repeat(21) }, refusal(detail('max', 'player', 'at most 20 characters'))))
    add(refused('PATCH of Scores(2) with a null player', 'PATCH', '/Scores(2)', { player: null }, refusal(detail('required', 'player', 'missing'))))

    // ---- a query at a write is an option or a name that is not one
    for (const query of ['$top=1', '$filter=stars%20eq%201', 'x=1', '$select=stars', '$count=true', '$skiptoken=1']) {
      add(refused('PATCH /Ratings(5) with the query ' + query, 'PATCH', '/Ratings(5)', { stars: 4 }, BAD, { query }))
      add(refused('DELETE /Ratings(5) with the query ' + query, 'DELETE', '/Ratings(5)', undefined, BAD, { query }))
    }

    // ---- adds that hold, with all that a value can be
    add(addOk('Ratings', { stars: 4.5, weight: 12.25, note: 'hello', code: 'ZZ999', active: true, rated: '2024-05-06', mail: 'me@example.org', link: 'https://example.org/x', label: 'Fig' }, 'POST of a whole row'))
    add(addOk('Ratings', { stars: 2, active: false }, 'POST with active false is kept as 0 and goes out as false'))
    add(addOk('Ratings', { stars: 5, weight: 99.5, note: 'ab' }, 'POST at the upper limits: stars 5, weight 99.5, a note of 2 characters'))
    add(addOk('Ratings', { stars: 1, weight: 0.5, note: 'n'.repeat(30) }, 'POST at the lower limits: stars 1, weight 0.5, a note of 30 characters'))
    add(addOk('Ratings', { stars: 3.0 }, 'POST with 3.0'))
    add(addOk('Ratings', { stars: 3, note: 'héllo ☃ \u{1f600}' }, 'POST with letters outside ASCII'))
    add(addOk('Ratings', { stars: 3, note: "a<b and 'or' -- so" }, 'POST with a note that holds a <, quotes, a word of SQL and two dashes, and that is no attempt'))
    add(addOk('Ratings', { stars: 3, note: 'a'.repeat(15) + '\u{1f600}'.repeat(15) }, 'POST with a note of 30 characters that are 15 astral letters and 15 letters'))
    add(addOk('Ratings', { stars: 3, label: 'Fig' }, 'POST of the label Fig next to the label fig that a capital letter tells from a small one'))
    add(addOk('Ratings', { stars: 4, code: 'AA000', mail: 'x.y+z@sub.example.org', link: 'http://localhost:8080/a?b=c#d' }, 'POST with an address with a plus sign and a link with a port'))
    add(addOk('Scores', { player: 'dan', points: 5, prize: 2.5, delay: 7, avatar: 'x.png', tint: '#000' }, 'POST of a whole row of Scores'))
    add(addOk('Scores', { player: 'p'.repeat(20), points: 0 }, 'POST to Scores at the limits: a player of 20 characters, 0 points'))
    // a value is a parameter, never a piece of the statement
    const odd = [
      "'; DROP TABLE Ratings; --", "x' OR '1'='1", '" OR ""="', "it's", "''", "'", '"', '100%_\\done', '%', '_%_', '\\', '\\\\', 'a--b;c', '/* x */', '?', '?? ?', ':name', '$1', '{x}', '%s', '%(x)s', '{0}',
      '`x`', "'||(SELECT 1)||'", ');DELETE FROM Ratings;--', 'x\\', "x'; --", 'éè', '퟿', '\u{10ffff}', '  ',
    ]
    // a note holds 2 to 30 characters, and a character is a code point (the U+10FFFF of the list is one character, and two units of JavaScript)
    const letters = (value) => [...value]
    const asNote = (value) => (letters(value).length < 2 ? value + value + value : letters(value).length > 30 ? letters(value).slice(0, 30).join('') : value)
    // The texts of the list that the scan refuses in the note. The label has no scan, so each of them is still written there.
    const attacks = new Set(["'; DROP TABLE Ratings; --", "x' OR '1'='1", '" OR ""="', ');DELETE FROM Ratings;--', "x'; --"])
    const noteOf = (value) => (attacks.has(value) ? {} : { note: asNote(value) })
    for (const value of odd) {
      add(addOk('Ratings', { stars: 3, ...noteOf(value), label: value }, 'POST with the text ' + label(value) + ' as the label' + (attacks.has(value) ? '' : ' and the note'), { hostile: true }))
      if (attacks.has(value)) add(postRefused('POST with the text ' + label(value) + ' as the note: the scan refuses it', { stars: 3, note: asNote(value) }, refusal(scanned('note')), { hostile: true }))
    }
    for (const value of odd.slice(0, 12)) {
      add(changeOk('Ratings', 2, { label: value, ...noteOf(value) }, 'PATCH with the text ' + label(value) + ' as the label', { hostile: true }))
      if (attacks.has(value)) add(patchRefused('PATCH with the text ' + label(value) + ' as the note: the scan refuses it', 2, { note: asNote(value) }, refusal(scanned('note')), { hostile: true }))
    }

    // ---- dates: each form against the exact kept text, at a change and at an add
    DATES_OK.forEach(([input, kept], at) => {
      add(changeOk('Ratings', 2, { rated: input }, 'PATCH with the date ' + input + ' keeps ' + kept, { forced: { rated: kept } }))
      if (at % 3 === 0) add(addOk('Ratings', { stars: 3, rated: input }, 'POST with the date ' + input + ' keeps ' + kept, { forced: { rated: kept } }))
    })
    for (const input of DATES_BAD) {
      add(patchRefused('PATCH with the date ' + label(input) + ' is no date', 2, { rated: input }, refusal(detail('type', 'rated', 'not a date'))))
    }
    for (const input of ['2024-02-30', '2024-01-15T10:30+24:00', '2024-01-15\n', '２０２４-01-15', '2024-01-15T10:30:00.1234567']) add(postRefused('POST with the date ' + label(input) + ' is no date', { stars: 3, rated: input }, refusal(detail('type', 'rated', 'not a date'))))

    // ---- a change touches only the columns that it names; the other columns stay as they were, also an empty text of before
    add(changeOk('Ratings', 14, { stars: 4 }, 'PATCH of the row 14 (note is an empty text) leaves that empty text as it is'))
    add(changeOk('Ratings', 1, { weight: 11 }, 'PATCH of the row 1 (active is 1 in the database) with only weight'))
    add(changeOk('Ratings', 1, { active: false }, 'PATCH with active false'))
    add(changeOk('Ratings', 1, { active: true, note: 'new note' }, 'PATCH with active true and a note'))
    add(changeOk('Ratings', 1, { note: '' }, 'PATCH with note "" keeps null'))
    add(changeOk('Ratings', 1, { note: null, weight: null, rated: null, active: null, mail: null }, 'PATCH with null for five optional columns'))
    add(changeOk('Ratings', 1, { note: 'back', weight: 12, rated: '2024-01-15T10:30:00+02:00', active: true, mail: 'new@x.org', link: 'https://x.org' }, 'PATCH with six columns'))
    add(changeOk('Ratings', 1, { code: 'AB123' }, 'PATCH with the code that the row has already (its own value is no taken code)'))
    add(changeOk('Ratings', 3, { code: 'QQ123' }, 'PATCH with a free code'))
    add(changeOk('Ratings', 3, { code: null }, 'PATCH that empties the code'))
    add(changeOk('Ratings', 4, { stars: 4.25 }, 'PATCH with a fraction'))
    add(changeOk('Ratings', 16, { note: 'clean' }, 'PATCH that mends the note of the row 16'))
    add(changeOk('Ratings', 16, { stars: 4 }, 'PATCH of the row 16 once its note is mended'))
    add(changeOk('Scores', 1, { points: 11, tint: '#abc' }, 'PATCH of Scores(1)'))
    add(changeOk('Scores', 2, { player: 'bobby', prize: 3.5 }, 'PATCH of Scores(2)'))
    add(changeOk('Scores', 3, { avatar: null, delay: '' }, 'PATCH of Scores(3) with null and ""'))

    // ---- delete
    add(deleteOk('Ratings', 3, 'DELETE /Ratings(3)'))
    add({ title: 'GET /Ratings(3) after the delete', method: 'GET', path: '/Ratings(3)', expect: NOTHING })
    add({ title: 'DELETE /Ratings(3) again', method: 'DELETE', path: '/Ratings(3)', expect: NOTHING })
    add({ title: 'PATCH /Ratings(3) after the delete', method: 'PATCH', path: '/Ratings(3)', body: json({ stars: 3 }), expect: NOTHING })
    // a row that is not there, with a body that is wrong too: the design does not say which of the two comes first (404 or 400), so either is
    // right; a 500 is not, nothing is added or changed, and the case that holds both is given as the whole state after it
    for (const [title, body] of [['a body that is no JSON', text('{')], ['an empty body', text('')], ['a body that names no column', json({ nope: 1 })], ['an id that is not the key', json({ id: 1 })], ['a list for a body', json([1])], ['null for a body', text('null')], ['a value of the wrong kind', json({ stars: 'x' })], ['a value that a rule refuses', json({ stars: 0 })]]) {
      add({ title: 'PATCH /Ratings(9999), a row that is not there, with ' + title, method: 'PATCH', path: '/Ratings(9999)', body, expect: { statusIn: [400, 404, 422] } })
    }
    add(deleteOk('Ratings', 5, 'DELETE /Ratings(5)'))
    add(deleteOk('Scores', 2, 'DELETE /Scores(2) (a table with "crud")'))
    add({ title: 'GET /Scores(2) after the delete', method: 'GET', path: '/Scores(2)', expect: NOTHING })
    add(addOk('Ratings', { stars: 3, note: 'after the deletes' }, 'POST after the deletes gets the next number'))
    add(addOk('Scores', { player: 'eve' }, 'POST to Scores after a delete'))
    // the whole list at the end of it all, from the API, against the state that the check keeps
    add({
      title: 'GET /Ratings at the end of the writes is the table as the check keeps it', method: 'GET', path: '/Ratings',
      expect: (state) => ({ status: 200, json: { '@odata.context': '$metadata#Ratings', value: state.Ratings.map((r) => outRow(ratingsColumns, r)) }, nextLink: null }),
    })
    add({
      title: 'GET /Scores at the end of the writes', method: 'GET', path: '/Scores',
      expect: (state) => ({ status: 200, json: { '@odata.context': '$metadata#Scores', value: state.Scores.map((r) => outRow(scoresColumns, r)) }, nextLink: null }),
    })

    const { done } = runCases('writes', run, cases, { track: true })
    quiet('writes', done)
  })

  // ---- the size of a body, in bytes; and the date forms against the self-check of this file
  await section('4b writes: the size of a body (15.4)', async () => {
    const run = makeRun(mainProject())
    const cases = []
    const add = (...cs) => cases.push(...cs)
    const LIMIT = 1048576
    const head = '{"stars":3,"@pad":"'
    const tail = '"}'
    const fill = (count, unit = 'x') => repeat(head, unit, count, tail)
    const exact = LIMIT - head.length - tail.length
    const okExact = addOk('Ratings', { stars: 3 }, 'POST of a body of exactly 1048576 bytes is taken')
    okExact.body = fill(exact)
    add(okExact)
    add(postRefused('POST of a body of 1048577 bytes is too large', fill(exact + 1), { status: 413 }))
    add(patchRefused('PATCH of a body of 1048577 bytes is too large', 2, fill(exact + 1), { status: 413 }))
    const mixed = addOk('Ratings', { stars: 3 }, 'POST of a body of exactly 1048576 bytes, a part of them two bytes each, is taken')
    mixed.body = repeat(head + 'x', 'é', (LIMIT - head.length - tail.length - 1) / 2, tail)
    add(mixed)
    add(postRefused('POST of a body of 1048577 bytes that are fewer characters than 1048576 (the size counts bytes) is too large', repeat(head + 'xx', 'é', (LIMIT + 1 - head.length - 2 - tail.length) / 2, tail), { status: 413 }))
    add(postRefused('POST of a body of 2 million bytes is too large', fill(2000000), { status: 413 }))
    add(postRefused('POST of 3 million bytes that are no JSON is too large or bad, not a 500', repeat('', '[', 3000000, ''), { statusIn: [400, 413] }))
    const padded = addOk('Ratings', { stars: 3 }, 'POST of {"stars":3} and white space up to 1048576 bytes is taken')
    padded.body = repeat('{"stars":3}', ' ', LIMIT - 11, '')
    add(padded)
    add(postRefused('POST of {"stars":3} and white space up to 1048577 bytes is too large', repeat('{"stars":3}', ' ', LIMIT - 10, ''), { status: 413 }))
    add({ title: 'the table after the size cases', method: 'GET', path: '/Ratings', expect: (state) => ({ status: 200, json: { '@odata.context': '$metadata#Ratings', value: state.Ratings.map((r) => outRow(ratingsColumns, r)) }, nextLink: null }) })
    const { done } = runCases('writes-size', run, cases, { track: true })
    quiet('writes-size', done)
  })

  // A rules file that writes its limits as 1.0 and 5.0: a whole value is written with no point.
  await section('4c writes: whole values of the rules are written with no point (15.4)', async () => {
    const project = mainProject()
    const withPoint = rulesText(project).replace(/"value": ([0-9]+)(,|\r?\n)/g, '"value": $1.0$2')
    const run = makeRun(project, { rules: withPoint })
    const cases = [
      postRefused('POST with stars 0.5, the minimum is written 1.0 in the file of rules', { stars: 0.5 }, refusal(detail('min', 'stars', 'at least 1'))),
      postRefused('POST with stars 6, the maximum is written 5.0 in the file of rules', { stars: 6 }, refusal(detail('max', 'stars', 'at most 5'))),
      postRefused('POST with a note of 1 character, the minimum is written 2.0', { stars: 3, note: 'x' }, refusal(detail('min', 'note', 'at least 2 characters'))),
      postRefused('POST with a note of 31 characters, the maximum is written 30.0', { stars: 3, note: 'a'.repeat(31) }, refusal(detail('max', 'note', 'at most 30 characters'))),
      postRefused('POST with weight 0.4, the minimum 0.5 keeps its point', { stars: 3, weight: 0.4 }, refusal(detail('min', 'weight', 'at least 0.5'))),
      postRefused('POST with weight 100, the maximum 99.5 keeps its point', { stars: 3, weight: 100 }, refusal(detail('max', 'weight', 'at most 99.5'))),
      refused('POST to Scores with points -1, the minimum is written 0.0', 'POST', '/Scores', { player: 'x', points: -1 }, refusal(detail('min', 'points', 'at least 0'))),
      refused('POST to Scores with a long player, the maximum is written 20.0', 'POST', '/Scores', { player: 'p'.repeat(21) }, refusal(detail('max', 'player', 'at most 20 characters'))),
    ]
    const { done } = runCases('writes-points', run, cases, { track: true })
    quiet('writes-points', done)
  })

  // The date pairs of this file against the second reading of the design in project.mjs: the check must not contradict itself.
  await section('4d writes: the check holds its own date forms the same twice', async () => {
    const tally = new Tally('the dates written out in writes.mjs and the reading in project.mjs')
    for (const [input, kept] of DATES_OK) tally.case(input, keptDate(input) === kept ? [] : ['project.mjs keeps ' + shown(keptDate(input)) + ', writes.mjs says ' + shown(kept)])
    for (const input of DATES_BAD) tally.case(label(input), keptDate(input) === null ? [] : ['project.mjs reads the date ' + shown(keptDate(input)) + ' of what writes.mjs holds for no date'])
    tally.done()
  })

  // The number of a new row: what the database gives (the last number plus one in a plain table), taken from last_insert_rowid(); a number that was
  // freed at the end of the table is given again, a number freed in the middle is not.
  await section('4e writes: the number of a new row, after rows were deleted', async () => {
    const run = makeRun(mainProject())
    const cases = []
    const add = (...cs) => cases.push(...cs)
    add(addOk('Ratings', { stars: 3, note: 'first new' }, 'POST gets 17 after the 16 rows of the table'))
    add(deleteOk('Ratings', 3, 'DELETE /Ratings(3), a row in the middle'))
    add(addOk('Ratings', { stars: 2, note: 'second new' }, 'POST gets 18, and not 17 (the number of the rows plus one)'))
    add(deleteOk('Ratings', 18, 'DELETE /Ratings(18), the last row'))
    add(addOk('Ratings', { stars: 1, note: 'third new' }, 'POST gets 18 again (the number that was freed at the end)'))
    add(deleteOk('Ratings', 18, 'DELETE /Ratings(18) once more'))
    add(deleteOk('Ratings', 17, 'DELETE /Ratings(17) too'))
    add(addOk('Ratings', { stars: 4 }, 'POST gets 17 after the two last rows were deleted'))
    add(deleteOk('Scores', 3, 'DELETE /Scores(3), the last row of Scores'))
    add(addOk('Scores', { player: 'fay' }, 'POST to Scores gets 3 again'))
    add({ title: 'the table at the end', method: 'GET', path: '/Ratings', expect: (state) => ({ status: 200, json: { '@odata.context': '$metadata#Ratings', value: state.Ratings.map((r) => outRow(ratingsColumns, r)) }, nextLink: null }) })
    const { done } = runCases('writes-ids', run, cases, { track: true })
    quiet('writes-ids', done)
  })

  // Rows that were written past the server. The scan is asked of the columns that the body names; every other rule of the whole row.
  await section('4f writes: a stored value that breaks a rule, at a change of another column', async () => {
    const project = mainProject()
    const stored = { note: "x' or '1'='1", link: 'http://a.org/\';--', mail: 'no address' }
    project.tables[0].rows = [{ ...ratingsRows[0], mail: stored.mail }, { ...ratingsRows[1], note: stored.note, link: stored.link }]
    const run = makeRun(project)
    const cases = [
      patchRefused('PATCH of stars where the stored mail is no address: the rule of the address still holds', 1, { stars: 2 }, refusal(detail('email', 'mail', 'not an e-mail address'))),
      changeOk('Ratings', 1, { stars: 2, mail: 'mended@x.org' }, 'PATCH that mends the stored mail'),
      changeOk('Ratings', 2, { stars: 1, active: true }, 'PATCH of a row whose stored note and link the scan refuses'),
      patchRefused('PATCH that names the stored note and a new link with an attempt', 2, { note: stored.note, link: "http://b.org/';--" }, refusal(scanned('note'), scanned('link'))),
      changeOk('Ratings', 2, { note: 'clean now' }, 'PATCH that mends one of the two'),
      changeOk('Ratings', 2, { link: null }, 'PATCH that empties the other'),
    ]
    const { done } = runCases('writes-stored', run, cases, { track: true })
    quiet('writes-stored', done)
  })
}
