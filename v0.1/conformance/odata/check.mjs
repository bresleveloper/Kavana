// The check of odata.py, the OData side of the server of the vue-python stack (design sections 4, 5 and 15).
//
//   node conformance/odata/check.mjs                  every group
//   node conformance/odata/check.mjs --only a,b       only the groups that are named: routes, queries, filters, writes, entries, paging, hostile, loads, structure
//
// It writes nothing in the project: every run is made in a temporary folder of the system, which is removed when the check ends. Each group of cases is
// one process of Python (python -I -B -W error -X dev), which makes the project in the folder, calls odata.answer(method, path, query, body) for each
// case, and gives back the answers; the judgement of every answer is made here, in JavaScript, from what the design says and not from what odata.py does.
// With no odata.py in the template every case prints a FAIL line, and the end says how many failed; the exit code is 1 and no stack is printed.
import { line, counts, havePython, fail, messageOf } from './lib.mjs'
import routes from './groups/routes.mjs'
import queries from './groups/queries.mjs'
import filters from './groups/filters.mjs'
import writes from './groups/writes.mjs'
import entries from './groups/entries.mjs'
import paging from './groups/paging.mjs'
import hostile from './groups/hostile.mjs'
import loads from './groups/loads.mjs'
import structure from './groups/structure.mjs'

const GROUPS = { routes, queries, filters, writes, entries, paging, hostile, loads, structure }
const started = Date.now()

function finish() {
  const { checks, failures } = counts()
  line('')
  line('time: ' + ((Date.now() - started) / 1000).toFixed(1) + ' s')
  line(checks + ' checks, ' + failures + ' failed')
  line(failures === 0 ? 'ALL PASSED' : failures + ' FAILED')
  process.exit(failures === 0 ? 0 : 1)
}
// Whatever goes wrong inside the check is one FAIL line with the words of the error, and the end as above: never a stack.
process.on('uncaughtException', (error) => { fail('the check', 'it stopped: ' + messageOf(error)); finish() })
process.on('unhandledRejection', (error) => { fail('the check', 'it stopped: ' + messageOf(error)); finish() })

const asked = process.argv.slice(2)
let names = Object.keys(GROUPS)
const at = asked.indexOf('--only')
if (at >= 0) {
  names = (asked[at + 1] || '').split(',').filter(Boolean)
  const unknown = names.filter((name) => !(name in GROUPS))
  if (names.length === 0 || unknown.length > 0) {
    fail('the arguments', 'the groups are ' + Object.keys(GROUPS).join(', ') + (unknown.length > 0 ? '; not a group: ' + unknown.join(', ') : '; --only wants a list of them'))
    finish()
  }
}
if (!havePython()) {
  fail('python', 'neither python, python3 nor py was found: every case of the check needs it')
  finish()
}
for (const name of names) await GROUPS[name]({ all: at < 0 })
finish()
