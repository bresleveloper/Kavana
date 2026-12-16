// Group entries: 15.3, the end of it. GET /<entry>() calls the function that odata.entries holds, once, and answers what it gives; a function that
// raises, or gives what JSON cannot hold, or is missing, is 500 `failed` with the trace on the error stream and nothing of it in the answer; an
// entry with "rest": false is 404 and its function is never called. odata.entries is a dictionary that the server fills: it is read when
// the request comes, so that it holds whether odata.load() ran before it was filled or after.
import { makeRun, runCases, section, expect, shown, quiet, haveOdata, METHODS } from '../lib.mjs'
import { entriesProject, entriesOp } from '../project.mjs'

const CONTEXT = '$metadata#Edm.Untyped'
const value = (v) => ({ status: 200, json: { '@odata.context': CONTEXT, value: v } })
const failed = (trace = /Traceback/, extra = {}) => ({ status: 500, trace, noLeak: ['Traceback', 'boom-secret-17', 'RuntimeError', 'odata.py', 'File "'], ...extra })

function cases() {
  const list = []
  const get = (title, path, expectation, extra = {}) => list.push({ title, method: 'GET', path, query: '', expect: expectation, ...extra })
  get('getNumber', '/getNumber()', value(42))
  get('getText gives its letters back, also the ones outside the first plane', '/getText()', value('héllo ☃ 😀'))
  get('getNone gives null (the name value is there)', '/getNone()', value(null))
  get('getRows', '/getRows()', value([{ a: 1, b: 'x' }, { a: 2, b: null }]))
  get('getObject', '/getObject()', value({ k: { deep: [1, 2, { z: false }] } }))
  get('getBool', '/getBool()', value(true))
  get('getFloat', '/getFloat()', value(2.5))
  get('getEmpty', '/getEmpty()', value([]))
  get('getTop reads the database in its own way', '/getTop()', value(5))
  get('getCounts the first time', '/getCounts()', value(1))
  get('getCounts the second time (the function is called once for each request)', '/getCounts()', value(2))
  get('getCounts the third time', '/getCounts()', value(3))
  // a function that raises
  get('explode: the function raises', '/explode()', failed(/boom-secret-17/))
  get('explode again: the answer is the same', '/explode()', failed(/boom-secret-17/))
  get('leave: the function leaves with SystemExit', '/leave()', failed(/Traceback|SystemExit/))
  // what JSON cannot hold
  get('getSet gives a set', '/getSet()', failed())
  get('getNan gives NaN', '/getNan()', failed())
  get('getInfinity gives infinity', '/getInfinity()', failed())
  get('getBytes gives bytes', '/getBytes()', failed())
  get('getTupleKey gives a dictionary that has a tuple as a key', '/getTupleKey()', failed())
  // missing from odata.entries
  get('getMissing: published, and there is no function for it', '/getMissing()', failed(null, { stderrAny: true }))
  // not published
  get('getSecret: "rest": false, and there is a function', '/getSecret()', { status: 404 })
  get('getNothing: not in entry.json at all', '/getNothing()', { status: 404 })
  // the other methods: an entry takes GET
  for (const method of METHODS.filter((m) => m !== 'GET')) get(method + ' at an entry', '/getNumber()', { status: 405, allow: ['GET'] }, { method })
  get('HEAD at an entry', '/getNumber()', { status: 405, allow: ['GET'] }, { method: 'HEAD' })
  // an entry that failed does not stop the next one
  get('getNumber after the failures', '/getNumber()', value(42))
  get('getCounts after the failures (4)', '/getCounts()', value(4))
  get('the service document after the failures lists the published entries and the table, tables first', '', {
    status: 200,
    json: {
      '@odata.context': '$metadata',
      value: [
        { name: 'Ratings', kind: 'EntitySet', url: 'Ratings' },
        ...['getNumber', 'getText', 'getNone', 'getRows', 'getObject', 'getBool', 'getFloat', 'getEmpty', 'getCounts', 'getTop', 'explode', 'leave', 'getSet', 'getNan', 'getInfinity', 'getBytes', 'getTupleKey', 'getMissing'].map((name) => ({ name, kind: 'FunctionImport', url: name })),
      ],
    },
  })
  return list
}

export default async function entries() {
  await section('5 entries: a function that is called, raises, gives what JSON cannot hold, or is missing (15.3)', async () => {
    // the server fills odata.entries before the first request; odata.load() is called at its start, before or after (it must not matter)
    for (const [label, order] of [['the functions are given, then odata.load() runs', 'entries-first'], ['odata.load() runs, then the functions are given', 'load-first'], ['nothing but the first request loads', 'no-load']]) {
      const run = makeRun(entriesProject())
      const prepare = order === 'entries-first' ? [entriesOp(run.project), { do: 'load' }] : order === 'load-first' ? [{ do: 'load' }, entriesOp(run.project)] : [entriesOp(run.project)]
      const { done, afterResults } = runCases('entries (' + label + ')', run, cases(), { prepare, after: [{ do: 'calls' }] })
      quiet('entries (' + label + ')', done)
      if (afterResults && afterResults[0] && afterResults[0].value) {
        const calls = afterResults[0].value
        expect(calls['getNumber#calls'] === 2, 'entries (' + label + '): getNumber ran once for each GET', 'it ran ' + calls['getNumber#calls'] + ' times, expected 2')
        expect(calls['getCounts#calls'] === 4, 'entries (' + label + '): getCounts ran once for each GET', 'it ran ' + calls['getCounts#calls'] + ' times, expected 4')
        expect(calls['explode#calls'] === 2, 'entries (' + label + '): explode ran once for each GET', 'it ran ' + calls['explode#calls'] + ' times, expected 2')
        expect(haveOdata() && calls['getSecret#calls'] === undefined, 'entries (' + label + '): the function of an entry with "rest": false never ran', 'it ran ' + calls['getSecret#calls'] + ' times')
        expect(haveOdata() && calls['getMissing#calls'] === undefined && calls['getNothing#calls'] === undefined, 'entries (' + label + '): no function ran for an entry that is not published or has none', shown(calls))
      } else expect(false, 'entries (' + label + '): the counters of the functions', afterResults ? shown(afterResults[0]) : 'the run failed')
    }
  })
}
