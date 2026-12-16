// Group routes: section 4 (the table of addresses) and 15.3 (addresses, methods, headers): the service document, $metadata, a list, one row, an
// entry, every address that is not there, every method that an address does not take, and the way that a key is read.
// The headers of every answer are looked at in one place (inspect, in lib.mjs) that all the cases of all the groups pass through.
import { makeRun, runCases, section, expect, json, shown, firstDifference, quiet, haveOdata } from '../lib.mjs'
import { mainProject, ratingsColumns, scoresColumns, ratingsRows, scoresRows, outRow } from '../project.mjs'

// ---------------------------------------------------------------- the documents, written out by hand from 15.3
const SERVICE_DOCUMENT = {
  '@odata.context': '$metadata',
  value: [
    { name: 'Scores', kind: 'EntitySet', url: 'Scores' },
    { name: 'Ratings', kind: 'EntitySet', url: 'Ratings' },
    { name: 'getTopScore', kind: 'FunctionImport', url: 'getTopScore' },
    { name: 'getAverage', kind: 'FunctionImport', url: 'getAverage' },
  ],
}
const NS = { 'http://docs.oasis-open.org/odata/ns/edmx': 'edmx:', 'http://docs.oasis-open.org/odata/ns/edm': '' }
function shortTag(tag) {
  const m = /^\{([^}]*)\}(.*)$/.exec(tag)
  if (!m) return '?' + tag
  return (NS[m[1]] ?? '?' + m[1] + ':') + m[2]
}
// The tree that the driver read with an XML parser, as a plain structure: the names of the two namespaces of CSDL taken for edmx: and nothing,
// the text between elements dropped, and a Nullable that says "true" dropped (it is what a property is with no Nullable).
function normalize(node) {
  const attrib = {}
  for (const [name, value] of Object.entries(node.attrib)) if (!(name === 'Nullable' && value === 'true')) attrib[name] = value
  const out = { tag: shortTag(node.tag), attrib, children: node.children.map(normalize) }
  if (node.text) out.text = node.text
  if (node.tail) out.tail = node.tail
  return out
}
const el = (tag, attrib = {}, children = []) => ({ tag, attrib, children })
const property = (name, type, required = false) => el('Property', required ? { Name: name, Type: type, Nullable: 'false' } : { Name: name, Type: type })
const entityType = (name, properties) => el('EntityType', { Name: name }, [
  el('Key', {}, [el('PropertyRef', { Name: 'id' })]),
  el('Property', { Name: 'id', Type: 'Edm.Int64', Nullable: 'false' }),
  ...properties,
])
const EXPECTED_METADATA = el('edmx:Edmx', { Version: '4.0' }, [
  el('edmx:DataServices', {}, [
    el('Schema', { Namespace: 'Kavana' }, [
      entityType('Scores', [
        property('player', 'Edm.String', true), property('points', 'Edm.Double'), property('prize', 'Edm.Double'), property('delay', 'Edm.Double'),
        property('avatar', 'Edm.String'), property('tint', 'Edm.String'),
      ]),
      entityType('Ratings', [
        property('stars', 'Edm.Double', true), property('weight', 'Edm.Double'), property('note', 'Edm.String'), property('code', 'Edm.String'),
        property('active', 'Edm.Boolean'), property('rated', 'Edm.DateTimeOffset'), property('mail', 'Edm.String'), property('link', 'Edm.String'),
        property('label', 'Edm.String'),
      ]),
      el('Function', { Name: 'getTopScore' }, [el('ReturnType', { Type: 'Edm.Untyped' })]),
      el('Function', { Name: 'getAverage' }, [el('ReturnType', { Type: 'Edm.Untyped' })]),
      el('EntityContainer', { Name: 'Service' }, [
        el('EntitySet', { Name: 'Scores', EntityType: 'Kavana.Scores' }),
        el('EntitySet', { Name: 'Ratings', EntityType: 'Kavana.Ratings' }),
        el('FunctionImport', { Name: 'getTopScore', Function: 'Kavana.getTopScore' }),
        el('FunctionImport', { Name: 'getAverage', Function: 'Kavana.getAverage' }),
      ]),
    ]),
  ]),
])
// The tree is held piece by piece: the parts of it that can be told apart one by one, and then all of it.
function metadataProblems(tree) {
  if (!tree) return ['the answer is not read by an XML parser']
  const got = normalize(tree)
  const problems = []
  const d = firstDifference(got, EXPECTED_METADATA, 'the document')
  if (d) problems.push(d)
  // the pieces that the design names, by themselves, so that the words say which one is wrong
  const schema = got.children[0] && got.children[0].children[0]
  if (schema) {
    const types = schema.children.filter((c) => c.tag === 'EntityType').map((c) => c.attrib.Name)
    if (!same2(types, ['Scores', 'Ratings'])) problems.push('the entity types are ' + shown(types) + ', for the published tables in the order of entry.json: ["Scores","Ratings"]')
    const functions = schema.children.filter((c) => c.tag === 'Function').map((c) => c.attrib.Name)
    if (!same2(functions, ['getTopScore', 'getAverage'])) problems.push('the functions are ' + shown(functions) + ', for the published entries: ["getTopScore","getAverage"]')
  }
  return problems
}
const same2 = (a, b) => JSON.stringify(a) === JSON.stringify(b)

export default async function routes() {
  await section('1 routes: addresses, methods and headers (section 4, 15.3)', async () => {
    const run = makeRun(mainProject())
    const cases = []
    const add = (c) => cases.push(c)
    const body = json({ stars: 3 })

    // ---- the documents
    for (const path of ['', '/']) add({ title: 'GET ' + shown(path) + ' is the service document', method: 'GET', path, expect: { status: 200, json: SERVICE_DOCUMENT } })
    add({ title: 'GET /$metadata is CSDL, read with an XML parser', method: 'GET', path: '/$metadata', xml: true, expect: { status: 200, xml: (tree) => metadataProblems(tree) } })

    // ---- the lists, whole, as they are
    add({ title: 'GET /Ratings: the whole list, no count and no next link', method: 'GET', path: '/Ratings', expect: { status: 200, json: { '@odata.context': '$metadata#Ratings', value: ratingsRows.map((r) => outRow(ratingsColumns, r)) }, noCount: true, nextLink: null } })
    add({ title: 'GET /Scores (a table with "crud"): the whole list', method: 'GET', path: '/Scores', expect: { status: 200, json: { '@odata.context': '$metadata#Scores', value: scoresRows.map((r) => outRow(scoresColumns, r)) }, noCount: true, nextLink: null } })

    // ---- every row, as it is: a yes-or-no column is true or false, everything else as it is kept
    for (const r of ratingsRows) add({ title: 'GET /Ratings(' + r.id + ')', method: 'GET', path: '/Ratings(' + r.id + ')', expect: { status: 200, json: { '@odata.context': '$metadata#Ratings/$entity', ...outRow(ratingsColumns, r) } } })
    for (const r of scoresRows) add({ title: 'GET /Scores(' + r.id + ')', method: 'GET', path: '/Scores(' + r.id + ')', expect: { status: 200, json: { '@odata.context': '$metadata#Scores/$entity', ...outRow(scoresColumns, r) } } })
    // a key is 1 to 18 digits: leading zeros are digits
    add({ title: 'GET /Ratings(007) is the row 7', method: 'GET', path: '/Ratings(007)', expect: { status: 200, json: { '@odata.context': '$metadata#Ratings/$entity', ...outRow(ratingsColumns, ratingsRows[6]) } } })
    add({ title: 'GET /Ratings(000000000000000001) (18 digits) is the row 1', method: 'GET', path: '/Ratings(000000000000000001)', expect: { status: 200, json: { '@odata.context': '$metadata#Ratings/$entity', ...outRow(ratingsColumns, ratingsRows[0]) } } })

    // ---- the entries: only what entry.json publishes; the function runs once for each request
    add({ title: 'GET /getTopScore() calls the function and gives its value', method: 'GET', path: '/getTopScore()', expect: { status: 200, json: { '@odata.context': '$metadata#Edm.Untyped', value: 5 } } })
    add({ title: 'GET /getAverage() gives a list', method: 'GET', path: '/getAverage()', expect: { status: 200, json: { '@odata.context': '$metadata#Edm.Untyped', value: [1, 2.5, 'x', null, true, { k: 'é' }] } } })
    add({ title: 'GET /getTopScore() again', method: 'GET', path: '/getTopScore()', expect: { status: 200, json: { '@odata.context': '$metadata#Edm.Untyped', value: 5 } } })

    // ---- 404: any other path, a table that is not published, an entry that is not published, whatever the method, the key and the query are
    const nothing = { status: 404 }
    const paths404 = [
      '/Hidden', '/Hidden(1)', '/Hidden()', '/Hidden(abc)', '/Hidden(1)(2)', '/Nope', '/Nope()', '/Nope(1)', '/getBestGame()', '/getBestGame', '/getBestGame(1)',
      '/ratings', '/RATINGS', '/ratings(1)', '/RATINGS(1)', '/rATINGS(2)', '/Ratings1', '/scores(2)', '/SCORES(2)', '/Scores(2', '/GETTOPSCORE()', '/Gettopscore()', '/getTopScore()x', '/Ratings/', '/Ratings//', '//', '///', '/Ratings(1)/', '/Ratings(1)/note', '/Ratings/1', '/Ratings/note', '/Ratings/$count', '/$count',
      '/$metadata/', '/$Metadata', '/$METADATA', '/$metadata(1)', '/$metadata/x', '/$batch', '/$entity', 'Ratings', 'Ratings(1)', '$metadata', ' /Ratings', '/ Ratings', '/Ratings ',
      '/getTopScore', '/getTopScore(1)', '/getTopScore( )', '/getTopScore()/x', '/getTopScore()/', '/GetTopScore()', '/gettopscore()', '/getTopScore(null)', '/getTopScore()()',
      '/Ratings%28 1%29', '/Ratings%281%29', '/Rat%69ngs', '/Ratings%2F1', '/%52atings', '/Ratings%00', '/Ratings\u0000', '/Ratings(1)\u0000', '/Ratings(1)%0A', '/Ratings(1)\n', '/Ratings\n',
      '/.', '/..', '/../Ratings', '/./Ratings', '/Ratings/..', '/Ratings(1);x', '/Ratings;x', '/Ratings#x', '/Ratings(1)#x', '/Rаtings', '/Ratıngs', '/Ratings​',
      '/' + 'x'.repeat(10000), '/Ratings(' + '1'.repeat(10000) + ')', '/(1)', '/()', '/Ratings(', '/Ratings)', '/Ratings(1', '/Ratings(1))', '/Ratings((1))', '/Ratings(1)(1)', '/Ratings()()',
      // no closing parenthesis: a row or an entry is named by the whole of its address, and what stands before the end is no part of a key or a name
      '/Ratings(12', '/Ratings(123', '/Ratings(007', '/Ratings(7x', '/Ratings(1 ', '/Ratings(16', '/Scores(12', '/Scores(22', '/Scores(3', '/getTopScore(', '/getTopScore(x', '/getTopScore(1', '/getTopScore(xy', '/getTopScore(null', '/getTopScore(()',
      '/getAverage(', '/getAverage(x', '/getAverage(12', '/getBestGame(', '/getBestGame(x', '/Ratings(1)x', '/Ratings(1)(', '/Ratings(12)(',
      // an address that does not start with a slash is no address, whatever stands after its first sign
      'xRatings', 'xRatings(1)', '-Ratings(1)', 'xgetTopScore()', 'xScores', 'xScores(2)', ' Ratings', ' Ratings(1)', ' getTopScore()', '(Ratings', ')Ratings(1)', '.Ratings', '0Ratings', '\\Ratings', '\u0000Ratings', '%Ratings', '?Ratings',
      '#Ratings', 'xxRatings', 'x/Ratings', 'xRatings/', 'x$metadata', 'x', 'xRatings(12', 'xgetTopScore(x', 'xgetAverage()', '*Ratings', '"Ratings', "'Ratings", 'ÀRatings', '\nRatings(1)', '\tRatings',
    ]
    for (const path of paths404) {
      add({ title: 'GET ' + shown(path, 60) + ' is not an address', method: 'GET', path, expect: nothing })
    }
    // the same addresses with the methods that change a table: no row is changed, removed or added
    for (const path of ['/Ratings(12', '/Ratings(123', '/Ratings(16', '/Scores(12', '/Scores(22', 'xRatings(1)', '-Ratings(2)', 'xScores(2)', ' Ratings(3)', '\\Ratings(1)', 'xRatings(12']) {
      add({ title: 'DELETE ' + shown(path, 60) + ' is not an address', method: 'DELETE', path, expect: nothing })
      add({ title: 'PATCH ' + shown(path, 60) + ' is not an address', method: 'PATCH', path, body: json({ note: 'zz' }), expect: nothing })
    }
    for (const path of ['xRatings', 'xScores', ' Ratings', '-Ratings', '\\Ratings']) add({ title: 'POST ' + shown(path, 60) + ' is not an address', method: 'POST', path, body: json({ stars: 3 }), expect: nothing })
    for (const path of ['xgetTopScore()', '/getTopScore(x', '/getTopScore(']) add({ title: 'POST ' + shown(path, 60) + ' is not an address', method: 'POST', path, body: json({ stars: 3 }), expect: nothing })
    // the key: 1 to 18 digits, and a row that is there; anything else between the parentheses is 404, and for GET, PATCH and DELETE alike
    const keys404 = [
      '', ' ', '0', '17', '99', '999999999999999999', '1000000000000000000', '9223372036854775807', '9223372036854775808', '99999999999999999999', '-1', '+1', '-0', '1.0', '1.', '.1', '1e0',
      '0x1', "'1'", '"1"', "'x'", ' 1', '1 ', '1,2', 'id=1', 'id', 'abc', '1 OR 1=1', '1;DROP TABLE Ratings', '1--', '1/*', '(1)', '%31', '1%20', '٣', '３', '²', '١', 'null', 'true', '1\n', '\n1',
      '1\u0000', 'NaN', 'Infinity', '1_0', '1​', '1́', '-'.repeat(3), '9'.repeat(19), '9'.repeat(5000),
    ]
    for (const key of keys404) {
      const path = '/Ratings(' + key + ')'
      add({ title: 'GET /Ratings(' + shown(key, 40) + ')', method: 'GET', path, expect: nothing })
      add({ title: 'PATCH /Ratings(' + shown(key, 40) + ') with a good body', method: 'PATCH', path, body: json({ note: 'zz' }), expect: nothing })
      add({ title: 'DELETE /Ratings(' + shown(key, 40) + ')', method: 'DELETE', path, expect: nothing })
    }
    for (const key of ['abc', '0', '17', '-1', '99999999999999999999']) {
      add({ title: 'GET /Scores(' + key + ')', method: 'GET', path: '/Scores(' + key + ')', expect: nothing })
      add({ title: 'DELETE /Scores(' + key + ')', method: 'DELETE', path: '/Scores(' + key + ')', expect: nothing })
    }
    // a path that is not there is 404 whatever the method and the query are, and a table that takes no queries does not say so for a table that is not there
    const everyMethod = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']
    for (const path of ['/Hidden', '/Hidden(1)', '/Nope', '/Nope(1)', '/getBestGame()', '/Hidden(abc)', '/ratings(1)', '/RATINGS(3)', '/scores(2)', '/ratings']) {
      for (const method of everyMethod) add({ title: method + ' ' + path + ' is 404', method, path, body: method === 'GET' ? undefined : json({ secret: 'x' }), expect: nothing })
      for (const query of ['$filter=stars%20eq%201', '$top=abc', '$bogus=1', '%zz', '$count=true&$count=true', '$skiptoken=1&$top=1', '=', '&&&']) {
        add({ title: 'GET ' + path + '?' + query + ' is 404', method: 'GET', path, query, expect: nothing })
      }
    }

    // ---- 405: a method that the address does not take, with the header Allow
    const targets = [
      ['', ['GET']], ['/', ['GET']], ['/$metadata', ['GET']], ['/getTopScore()', ['GET']], ['/getAverage()', ['GET']],
      ['/Ratings', ['GET', 'POST']], ['/Scores', ['GET', 'POST']],
      ['/Ratings(1)', ['GET', 'PATCH', 'DELETE']], ['/Scores(2)', ['GET', 'PATCH', 'DELETE']],
    ]
    // a method is compared exactly: get, Get and the like are other methods, and an address that is there answers them 405
    const methods = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS', 'TRACE', 'CONNECT', 'PROPFIND', 'GET ', ' GET', 'X', '', 'get', 'Get', 'gEt', 'post', 'Post', 'patch', 'Patch', 'delete', 'Delete', 'put', 'options']
    for (const [path, allowed] of targets) {
      for (const method of methods) {
        if (allowed.includes(method)) continue
        add({ title: shown(method) + ' ' + shown(path) + ' is 405, Allow: ' + allowed.join(', '), method, path, body: ['POST', 'PUT', 'PATCH'].includes(method) ? body : undefined, expect: { status: 405, allow: allowed } })
      }
    }

    // ---- the one function of an entry is not called for a request that is not a GET of an address that is there (the counter says how often)
    const { done, afterResults } = runCases('routes', run, cases, { track: true, entries: true, after: [{ do: 'calls' }] })
    quiet('routes', done)
    if (afterResults && afterResults[0] && afterResults[0].value) {
      const calls = afterResults[0].value
      expect(calls['getTopScore#calls'] === 2, 'the function of getTopScore ran once for each GET of /getTopScore(), twice in all', 'it ran ' + calls['getTopScore#calls'] + ' times')
      expect(calls['getAverage#calls'] === 1, 'the function of getAverage ran once', 'it ran ' + calls['getAverage#calls'] + ' times')
      expect(haveOdata() && calls['getBestGame#calls'] === undefined, 'the function of getBestGame, which entry.json does not publish, never ran', 'it ran ' + calls['getBestGame#calls'] + ' times')
    } else if (afterResults) {
      expect(false, 'the counters of the functions of the entries', shown(afterResults))
    }
  })
}
