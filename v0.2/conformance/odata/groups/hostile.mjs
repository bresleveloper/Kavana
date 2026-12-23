// Group hostile: texts that are made to reach the SQL (a quote, a percent sign, two dashes, a semicolon, "x OR 1=1", a DROP) are put into every
// place that a request has: a value of a filter, a function of a filter, a whole filter, every option, every name of an option, the address, the key, the
// method, the names and the values of a body. Each answer is 400, 404, 405, or 200 with exactly the rows that hold that text, never 500; and
// the tables are compared whole after every request: nothing was dropped, nothing was added, nothing was changed.
import { makeRun, runCases, section, json, text, shown, quiet } from '../lib.mjs'
import { mainProject, ratingsRows, compare, textFunction } from '../project.mjs'
import { idsOfFilter } from '../oracle.mjs'
import { listOf } from './queries.mjs'

const cp = (n) => String.fromCodePoint(n)
export const HOSTILE = [
  "' OR '1'='1", "'; DROP TABLE Ratings; --", "x' OR 1=1 --", "' UNION SELECT * FROM Ratings --", '" OR ""="', '1; DROP TABLE Ratings', 'x OR 1=1', "it's", "it''s", '100%', '%', '_', 'a_b', 'back\\slash', '\\', '\\\\',
  'say "hi"', 'semi;colon', 'it--it', '--', '/*', '*/', '/* x */', '?', ':a', '$1', '@p', '{x}', '%s', "' || (SELECT 1) || '", "'); DELETE FROM Ratings; --", "x'); ATTACH DATABASE 'y' AS z; --", "\\' OR 1=1",
  "%' OR '%'='", "' AND 1=(SELECT COUNT(*) FROM Ratings) --", '1 OR 1=1', '0x41', 'NULL', 'null', 'true', cp(0xe9), cp(0x2603), cp(0x1f600), "' OR rowid=1 --", "'; PRAGMA writable_schema=1; --", '"stars"', '`stars`', '[stars]',
  "Robert'); DROP TABLE Students;--", 'a%b', 'good', 'Good', 'great', '', ' ', "'", "''", '"', ';', '=', '&', '+', '(', ')', ',',
]
const quoted = (value) => "'" + value.replaceAll("'", "''") + "'"
const ALL = ratingsRows.map((r) => r.id)
const encode = (value, variant) => (variant % 2 === 0 ? encodeURIComponent(value) : encodeURIComponent(value).replaceAll('%20', '+'))

export default async function hostile() {
  await section('7 hostile: texts made to reach the SQL, in every place of a request (15.1)', async () => {
    const run = makeRun(mainProject())
    const cases = []
    // the text of the request that must not be found in the SQL that the case sends (a long one, so that it is not a word of SQL)
    let payloads = []
    const add = (c) => cases.push({ hostile: true, payloads, ...c })
    HOSTILE.forEach((t, at) => {
      payloads = t.length >= 4 ? [t] : []
      const shownT = shown(t, 40)
      const get = (what, query, expectation, path = '/Ratings') => add({ title: what + ' ' + shownT, method: 'GET', path, query, expect: expectation })
      // a value of the filter: exactly the rows that hold that text
      const eqIds = ratingsRows.filter((r) => compare(r.note ?? null, 'eq', t)).map((r) => r.id)
      get('filter: note eq', '$filter=' + encode('note eq ' + quoted(t), at), listOf(eqIds))
      const labelIds = ratingsRows.filter((r) => compare(r.label ?? null, 'eq', t)).map((r) => r.id)
      get('filter: label eq', '$filter=' + encode('label eq ' + quoted(t), at + 1), listOf(labelIds))
      for (const name of ['contains', 'startswith', 'endswith']) {
        const ids = ratingsRows.filter((r) => textFunction(name, r.note ?? null, t)).map((r) => r.id)
        get('filter: ' + name + '(note,', '$filter=' + encode(name + '(note,' + quoted(t) + ')', at + 2), listOf(ids))
      }
      const labelFn = ratingsRows.filter((r) => textFunction('contains', r.label ?? null, t)).map((r) => r.id)
      get('filter: contains(label,', '$filter=' + encode('contains(label,' + quoted(t) + ')', at), listOf(labelFn))
      get('filter: not contains(note,', '$filter=' + encode('not contains(note,' + quoted(t) + ')', at), listOf(ALL.filter((id) => !ratingsRows.filter((r) => textFunction('contains', r.note ?? null, t)).some((r) => r.id === id))))
      get('filter: the literal on the left', '$filter=' + encode(quoted(t) + ' eq note', at), listOf(eqIds))
      // the whole filter is the text
      const parsed = idsOfFilter(t)
      get('filter: the text itself', '$filter=' + encode(t, at), parsed.error !== undefined ? { status: 400, place: true } : listOf(parsed.ids))
      // every other option
      for (const option of ['$orderby', '$select', '$top', '$skip', '$skiptoken', '$count']) {
        // the one text that is a value of an option: true, for $count
        const fits = option === '$count' && (t === 'true' || t === 'false')
        get('option ' + option + ' =', option + '=' + encode(t, at), fits ? (t === 'true' ? listOf(ALL, { count: 16 }) : listOf(ALL)) : { status: 400 })
      }
      if (t !== '') {
        // the text as a name, in every option that holds names, next to names that are right
      get('$orderby with the text as the only name:', '$orderby=' + encode(t + ' asc', at), { status: 400 })
      get('$orderby with a right name and then the text:', '$orderby=' + encode('stars desc,' + t, at), { status: 400 })
      get('$orderby with the text and then a right name:', '$orderby=' + encode(t + ',stars', at + 1), { status: 400 })
      get('$select with a right name and then the text:', '$select=' + encode('stars,' + t, at), { status: 400 })
      get('$select with the text and then a right name:', '$select=' + encode(t + ',note', at + 1), { status: 400 })
      get('$filter with the text as the name of a column:', '$filter=' + encode(t + ' eq 1', at), { status: 400 })
      get('$filter with the text as the name of a column after a right comparison:', '$filter=' + encode('stars eq 1 and ' + t + ' eq 2', at), { status: 400 })
      get('$filter with the text as the name of a column in a function:', '$filter=' + encode('contains(' + t + ",'a')", at), { status: 400 })
      get('a name that is no option:', encode(t, at) + '=1', { status: 400 })
        get('a name that is no option, with no value:', encode(t, at), { status: 400 })
      }
      // the address, the key, the method
      if (t !== '') add({ title: 'path /<text> ' + shownT, method: 'GET', path: '/' + t, query: '', expect: { status: 404 } })
      add({ title: 'path /<text>(1) ' + shownT, method: 'GET', path: '/' + t + '(1)', query: '', expect: { status: 404 } })
      add({ title: 'path /<text>() ' + shownT, method: 'GET', path: '/' + t + '()', query: '', expect: { status: 404 } })
      add({ title: 'key /Ratings(<text>) ' + shownT, method: 'GET', path: '/Ratings(' + t + ')', query: '', expect: { status: 404 } })
      add({ title: 'DELETE /Ratings(<text>) ' + shownT, method: 'DELETE', path: '/Ratings(' + t + ')', query: '', expect: { status: 404 } })
      add({ title: 'PATCH /Ratings(<text>) ' + shownT, method: 'PATCH', path: '/Ratings(' + t + ')', query: '', body: json({ stars: 3 }), expect: { status: 404 } })
      add({ title: 'the method <text> ' + shownT, method: t, path: '/Ratings', query: '', body: json({ stars: 3 }), expect: { status: 405, allow: ['GET', 'POST'] } })
      add({ title: 'the method <text> at a row ' + shownT, method: t, path: '/Ratings(2)', query: '', expect: { status: 405, allow: ['GET', 'PATCH', 'DELETE'] } })
      // a body: the text as a name, as the whole body, as a value
      // a name that starts with @ is not read (15.4), so it is no mistake: the writes group holds those; here only the names that are read
      if (!t.startsWith('@')) {
        add({ title: 'POST with the text as a name ' + shownT, method: 'POST', path: '/Ratings', query: '', body: json({ stars: 3, [t]: 1 }), expect: { status: 400 } })
        add({ title: 'PATCH with the text as a name ' + shownT, method: 'PATCH', path: '/Ratings(2)', query: '', body: json({ [t]: 1 }), expect: { status: 400 } })
      }
      add({ title: 'POST with the text as the whole body ' + shownT, method: 'POST', path: '/Ratings', query: '', body: text(t), expect: { status: 400 } })
      add({ title: 'PATCH with the text as the whole body ' + shownT, method: 'PATCH', path: '/Ratings(2)', query: '', body: text(t), expect: { status: 400 } })
    })
    // control characters (a NUL, and the others that are not letters of any text) in the places where a text of a request stands. The design does
    // not say whether a quoted text may hold one: either an answer with the rows that hold it (none) or a 400 is right. A 500 is not right, and
    // the tables are compared whole after each case, as in all the others.
    const CONTROL = [cp(0), 'a' + cp(0) + 'b', cp(0) + cp(0), cp(1), cp(8), cp(0x0b), cp(0x0c), cp(0x1b), cp(0x1f), cp(0x7f), cp(0x85), cp(0x2028), cp(0xfeff)]
    const noRows = (body) => (body && Array.isArray(body.value) && body.value.length > 0 ? 'rows were found for a text that no row holds: ' + shown(body.value.map((r) => r.id), 80) : null)
    CONTROL.forEach((t, at) => {
      payloads = []
      const shownT = shown(t, 40)
      const either = (what, query) => add({ title: what + ' ' + shownT, method: 'GET', path: '/Ratings', query, expect: { statusIn: [200, 400], check: noRows } })
      either('control: filter note eq', '$filter=' + encode('note eq ' + quoted(t), at))
      either('control: filter label eq', '$filter=' + encode('label eq ' + quoted(t), at + 1))
      either('control: filter literal on the left', '$filter=' + encode(quoted(t) + ' eq note', at))
      for (const name of ['contains', 'startswith', 'endswith']) either('control: filter ' + name + '(note,', '$filter=' + encode(name + '(note,' + quoted(t) + ')', at))
      either('control: filter note eq with the text after a good comparison', '$filter=' + encode('stars eq 4 and note eq ' + quoted(t), at))
      for (const query of ['$orderby=' + encode(t, at), '$select=' + encode(t, at), '$select=' + encode('stars,' + t, at), '$filter=' + encode(t + ' eq 1', at), '$top=' + encode(t, at), '$skip=' + encode(t, at), '$skiptoken=' + encode(t, at), '$count=' + encode(t, at), encode(t, at) + '=1', encode(t, at)]) {
        add({ title: 'control: ' + query.split('=')[0].slice(0, 12) + ' ' + shownT, method: 'GET', path: '/Ratings', query, expect: { status: 400 } })
      }
      add({ title: 'control: path /<text> ' + shownT, method: 'GET', path: '/' + t, query: '', expect: { status: 404 } })
      add({ title: 'control: path /Ratings<text> ' + shownT, method: 'GET', path: '/Ratings' + t, query: '', expect: { status: 404 } })
      add({ title: 'control: key /Ratings(<text>) ' + shownT, method: 'GET', path: '/Ratings(' + t + ')', query: '', expect: { status: 404 } })
      add({ title: 'control: key /Ratings(1<text>) ' + shownT, method: 'DELETE', path: '/Ratings(1' + t + ')', query: '', expect: { status: 404 } })
      add({ title: 'control: POST with the text as a name ' + shownT, method: 'POST', path: '/Ratings', query: '', body: json({ stars: 3, [t]: 1 }), expect: { status: 400 } })
      add({ title: 'control: PATCH with the text as a name ' + shownT, method: 'PATCH', path: '/Ratings(2)', query: '', body: json({ [t]: 1 }), expect: { status: 400 } })
      add({ title: 'control: POST with the text as the whole body ' + shownT, method: 'POST', path: '/Ratings', query: '', body: text(t), expect: { status: 400 } })
    })
    // the texts as values that are kept: they come back exactly as they went in, and the filter finds them again
    const kept = HOSTILE.filter((t) => t !== '' && t.length <= 30)
    kept.forEach((t, at) => {
      payloads = t.length >= 4 ? [t] : []
      let id = 0
      add({
        title: 'POST with the label ' + shown(t, 40),
        method: 'POST', path: '/Ratings', query: '', body: json({ stars: 3, label: t }),
        expect: (state) => {
          id = state.Ratings.reduce((top, r) => Math.max(top, r.id), 0) + 1
          return { status: 201, headers: { Location: '/odata/Ratings(' + id + ')' }, check: (body) => (body.label === t ? null : 'the label comes back as ' + shown(body.label)) }
        },
        effect: (state) => { state.Ratings.push({ id, stars: 3, weight: null, note: null, code: null, active: null, rated: null, mail: null, link: null, label: t }) },
      })
    })
    const { done } = runCases('hostile', run, cases, { track: true })
    quiet('hostile', done)
  })
}
