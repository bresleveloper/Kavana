// Group queries: 15.5 (the reading of the query, the options, $top, $skip, $skiptoken, $count, $orderby, $select) and the table with "crud".
import { makeRun, runCases, section, expect, shown, quiet, NO_QUERIES, Tally, same } from '../lib.mjs'
import { mainProject, ratingsColumns, ratingsRows, scoresColumns, scoresRows, outRow, orderRows } from '../project.mjs'

const BY = Object.fromEntries(ratingsRows.map((r) => [r.id, r]))
const ALL = ratingsRows.map((r) => r.id)
const SCORES_BY = Object.fromEntries(scoresRows.map((r) => [r.id, r]))
// What a list answers: the rows (only some columns when `only` is given), a count when it is asked for, no next link.
export const listOf = (ids, { count, only } = {}) => ({
  status: 200,
  json: { '@odata.context': '$metadata#Ratings', ...(count !== undefined ? { '@odata.count': count } : {}), value: ids.map((id) => outRow(ratingsColumns, BY[id], only || null)) },
  nextLink: null,
  ...(count === undefined ? { noCount: true } : {}),
})
const BAD = { status: 400 }
const q = (title, query, expectation, path = '/Ratings', extra = {}) => ({ title: title + (query ? '  [?' + (query.length > 90 ? query.slice(0, 90) + '...' : query) + ']' : ''), method: 'GET', path, query, expect: expectation, ...extra })
export const orderedIds = (keys) => orderRows(ratingsRows, keys).map((r) => r.id)

export default async function queries() {
  selfCheckOrders()
  await section('2 queries: reading, options, order, select, count (15.5)', async () => {
    const run = makeRun(mainProject())
    const cases = []
    const add = (...cs) => cases.push(...cs)

    // ---- the reading of the text after the ?
    add(q('no query', '', listOf(ALL)))
    for (const query of ['&', '&&&', '&$top=3', '$top=3&', '&&$top=3&&']) add(q('empty parts are skipped', query, query.includes('$top') ? listOf([1, 2, 3]) : listOf(ALL)))
    add(q('the name is decoded too: %24top', '%24top=3', listOf([1, 2, 3])))
    add(q('letters of a name written as %XX', '%24t%6Fp=3', listOf([1, 2, 3])))
    add(q('the value is decoded: %33', '$top=%33', listOf([1, 2, 3])))
    add(q('a value that holds an = (the part is cut at the first one)', "$filter=note%20eq%20'a=b'", listOf([])))
    add(q('a value that holds an = written as %3D', '$filter=note%20eq%20%27a%3Db%27', listOf([])))
    add(q('a value that holds an & written as %26 stays in its part', '$filter=note%20eq%20%27a%26b%27', listOf([])))
    add(q('a value that holds letters written as UTF-8', '$filter=contains(note,%27%C3%A9%27)', listOf([])))
    add(q('a value that holds a letter outside the first plane, written as UTF-8', '$filter=contains(note,%27%F0%9F%98%80%27)', listOf([])))
    add(q('+ is a space in a value', '$filter=stars+eq+5', listOf([2, 7, 13])))
    add(q('%20 is a space in a value', '$filter=stars%20eq%205', listOf([2, 7, 13])))
    add(q('%74rue is true', '$count=%74rue', listOf(ALL, { count: 16 })))
    for (const query of ['%', '%z', '%zz', '%1', '$top=%', '$top=3%', '$top=%G1', '%ff=1', '$filter=%ff', '$filter=%c3', '$filter=%c0%af', '$filter=%ed%a0%80', '$filter=%e2%82', '$filter=%f4%90%80%80', 'x%=1', '$top=3&%', '%zz&$top=3', '$top=3&$skip=%2', '$filter=stars%20eq%20%', '%80=1', '$orderby=%e0%80%80']) {
      add(q('a part that does not decode is 400', query, BAD))
    }
    // where a bad escape that was kept (or a replaced byte) would give a 200 with no rows, in a text between quotes
    for (const bad of ['%', '%z', '%zz', '%1', '%G1', '%-1', '%+1', '%%41', '%ff', '%c3', '%c3%28', '%c0%af', '%ed%a0%80', '%e2%82', '%f4%90%80%80', '%80', '%f0%9f%98', '%fe', '%ff%fe', '%c1%81', '%e0%80%af']) {
      add(q('a text between quotes that does not decode is 400', "$filter=note%20eq%20'" + bad + "'", BAD))
      add(q('the text of a function that does not decode is 400', "$filter=contains(note,'" + bad + "')", BAD))
    }
    for (const query of ['$top', '$count', '$filter', '$skip', '$orderby', '$select', '$skiptoken', 'x', '$top&$skip=1', '$top=1&x']) add(q('a part with no = is a name with an empty value, and that is not valid', query, BAD))

    // ---- the options are written exactly so, once each
    for (const query of ['$Filter=stars%20eq%205', '$FILTER=stars%20eq%205', 'filter=stars%20eq%205', '%24%20filter=1', '$filter%20=stars%20eq%205', '$TOP=3', '$Top=3', '$count%20=true', '$Select=id', '$OrderBy=id', '$SkipToken=1', '$skip%20=1',
      '$expand=x', '$search=x', '$format=json', '$inlinecount=allpages', '$apply=x', '$levels=1', '$batch=1', '$id=1', '$compute=x', '$deltatoken=1', '$schemaversion=1', 'x=1', '$top=1&x=1', 'x=1&$top=1', 'top=1', 'select=id', 'orderby=id',
      '$top=1&$top=1', '$top=1&$top=2', '$filter=stars%20eq%205&$filter=stars%20eq%205', '$orderby=id&$orderby=id', '$select=id&$select=id', '$count=true&$count=true', '$count=true&$count=false', '$skip=1&$skip=1', '$skiptoken=1&$skiptoken=1', '$top=1&%24top=1', '%24top=1&%24top=1']) {
      add(q('an option that is not one, or that stands twice, is 400', query, BAD))
    }
    for (const query of ['$top=', '$skip=', '$count=', '$filter=', '$orderby=', '$select=', '$skiptoken=']) add(q('an option with an empty value is 400', query, BAD))

    // ---- $top
    const tops = { 0: [], 1: [1], 5: [1, 2, 3, 4, 5], '0003': [1, 2, 3], '0000': [], '0016': ALL, 999: ALL, 1000: ALL, '0999': ALL, '1000': ALL, 15: ALL.slice(0, 15), 16: ALL, 17: ALL }
    for (const [top, ids] of Object.entries(tops)) add(q('$top=' + top, '$top=' + top, listOf(ids)))
    for (const value of ['1001', '10000', '00001', '-1', '+1', '1.0', '1e1', 'abc', '%201', '1%20', '0x1', '%D9%A1', '%EF%BC%91', '%C2%B2', '1,2', 'null', 'true', '9999999999999999999999', "'1'", '1001', '0000000', '-0', '%2B1', '1%00']) {
      add(q('$top=' + value + ' is not 1 to 4 digits up to 1000', '$top=' + value, BAD))
    }
    // ---- $skip
    const skips = { 0: ALL, 1: ALL.slice(1), 3: ALL.slice(3), 15: [16], 16: [], 17: [], 100: [], 999999999: [], '000000003': ALL.slice(3), '000000000': ALL, '0003': ALL.slice(3) }
    for (const [skip, ids] of Object.entries(skips)) add(q('$skip=' + skip, '$skip=' + skip, listOf(ids)))
    for (const value of ['1234567890', '0000000001', '-1', '+1', '1.5', 'abc', '%201', '1%20', '%D9%A1', '%EF%BC%91', '1e1', '0x1', '99999999999999999999']) add(q('$skip=' + value + ' is not 1 to 9 digits', '$skip=' + value, BAD))
    add(q('$top=2&$skip=3', '$top=2&$skip=3', listOf([4, 5])))
    add(q('$skip=3&$top=2 (the order of the parts is free)', '$skip=3&$top=2', listOf([4, 5])))
    add(q('$top=0&$skip=3', '$top=0&$skip=3', listOf([])))
    add(q('$skip=15&$top=5', '$skip=15&$top=5', listOf([16])))
    add(q('$skip=16&$top=5', '$skip=16&$top=5', listOf([])))
    // ---- $skiptoken
    for (const [token, ids] of Object.entries({ 0: ALL, 3: ALL.slice(3), 16: [], 17: [], 999999999: [], '000000003': ALL.slice(3) })) add(q('$skiptoken=' + token, '$skiptoken=' + token, listOf(ids)))
    for (const value of ['1234567890', '-1', '+1', '1.5', 'abc', '%201', '%D9%A1', '%EF%BC%91', '1e1', '0x1']) add(q('$skiptoken=' + value + ' is not 1 to 9 digits', '$skiptoken=' + value, BAD))
    for (const query of ['$skiptoken=3&$skip=1', '$skip=1&$skiptoken=3', '$skiptoken=3&$top=1', '$top=1&$skiptoken=3', '$skiptoken=3&$skip=1&$top=1', '$skiptoken=0&$skip=0', '$skiptoken=0&$top=1000']) {
      add(q('$skiptoken together with $skip or $top is 400', query, BAD))
    }
    add(q('$skiptoken with $count=true: the count is of all the rows', '$skiptoken=3&$count=true', listOf(ALL.slice(3), { count: 16 })))
    add(q('$skiptoken with $orderby', '$skiptoken=14&$orderby=id%20desc', listOf([2, 1])))
    // ---- $count
    add(q('$count=true', '$count=true', listOf(ALL, { count: 16 })))
    add(q('$count=false', '$count=false', listOf(ALL)))
    for (const value of ['True', 'TRUE', '1', '0', 'yes', 't', 'tru', 'truee', '%20true', 'true%20', 'False', 'no', 'null', "'true'"]) add(q('$count=' + value + ' is neither true nor false', '$count=' + value, BAD))
    add(q('the count is of all the rows, with $top', '$count=true&$top=2', listOf([1, 2], { count: 16 })))
    add(q('the count is of all the rows, with $skip', '$count=true&$skip=10', listOf(ALL.slice(10), { count: 16 })))
    add(q('the count is of all the rows, with $top and $skip', '$top=3&$skip=14&$count=true', listOf([15, 16], { count: 16 })))
    add(q('the count is of the rows that fit the filter', '$filter=stars%20eq%205&$count=true', listOf([2, 7, 13], { count: 3 })))
    add(q('the count is of the rows that fit the filter, with $top', '$filter=stars%20eq%205&$count=true&$top=1', listOf([2], { count: 3 })))
    add(q('the count is of the rows that fit the filter, with $skip past them', '$filter=stars%20eq%205&$count=true&$skip=5', listOf([], { count: 3 })))
    add(q('a count of 0 is there', '$filter=stars%20eq%205%20and%20stars%20eq%204&$count=true', listOf([], { count: 0 })))
    add(q('a count of 0 is there with $top=0', '$filter=stars%20eq%205&$count=true&$top=0', listOf([], { count: 3 })))
    add(q('no count when it is not asked for, whatever the filter is', '$filter=stars%20eq%205', listOf([2, 7, 13])))

    // ---- $orderby
    const byStars = [6, 11, 15, 3, 9, 14, 5, 8, 12, 16, 1, 4, 10, 2, 7, 13]
    const byWeight = [2, 8, 11, 3, 4, 6, 9, 10, 7, 16, 12, 13, 14, 1, 15, 5]
    const byNote = [4, 14, 5, 16, 13, 12, 6, 7, 3, 15, 2, 1, 10, 8, 11, 9]
    const byRated = [4, 9, 12, 14, 16, 6, 5, 1, 8, 11, 2, 13, 3, 15, 7, 10]
    const byActive = [4, 7, 12, 15, 16, 2, 6, 9, 11, 14, 1, 3, 5, 8, 10, 13]
    const orders = [
      ['stars', byStars], ['stars+asc', byStars], ['stars%20asc', byStars], ['stars%20desc', [2, 7, 13, 1, 4, 10, 5, 8, 12, 16, 3, 9, 14, 6, 11, 15]],
      ['id', ALL], ['id%20asc', ALL], ['id%20desc', [...ALL].reverse()],
      ['weight', byWeight], ['weight%20desc', [5, 15, 1, 14, 13, 12, 16, 7, 10, 9, 6, 4, 3, 2, 8, 11]],
      ['note', byNote], ['rated', byRated], ['active', byActive], ['active%20desc', [1, 3, 5, 8, 10, 13, 2, 6, 9, 11, 14, 4, 7, 12, 15, 16]],
      ['stars%20desc,weight', orderedIds([['stars', 'desc'], ['weight', 'asc']])], ['stars,weight%20desc', orderedIds([['stars', 'asc'], ['weight', 'desc']])],
      ['stars%20desc,id%20desc', orderedIds([['stars', 'desc'], ['id', 'desc']])], ['id%20desc,stars', [...ALL].reverse()],
      ['active,stars%20desc,note', orderedIds([['active', 'asc'], ['stars', 'desc'], ['note', 'asc']])],
      ['stars+desc,note+asc', orderedIds([['stars', 'desc'], ['note', 'asc']])], ['%73tars', byStars],
    ]
    for (const [query, ids] of orders) add(q('$orderby=' + query, '$orderby=' + query, listOf(ids)))
    add(q('$orderby with $top: the first of the order', '$orderby=stars%20desc&$top=3', listOf([2, 7, 13])))
    add(q('$orderby with $skip: the last of the order', '$orderby=stars%20desc&$skip=14', listOf([11, 15])))
    add(q('$orderby with $top and $skip', '$orderby=weight&$skip=2&$top=3', listOf([11, 3, 4])))
    add(q('$orderby with $skiptoken', '$orderby=weight&$skiptoken=13', listOf([1, 15, 5])))
    add(q('$orderby and $select: the order is kept when the column is not selected', '$orderby=weight&$select=stars&$top=4', { status: 200, json: { '@odata.context': '$metadata#Ratings', value: [2, 8, 11, 3].map((id) => outRow(ratingsColumns, BY[id], ['stars'])) }, noCount: true, nextLink: null }))
    for (const query of ['stars,stars', 'stars%20asc,stars%20desc', 'id,id', 'id%20desc,id', 'foo', 'Stars', 'STARS', 'stars%20ascending', 'stars%20desc%20desc', ',stars', 'stars,', 'stars,,note', 'rowid', 'oid', '_rowid_', 'stars%3Bnote', 'stars%20desc,', '%20', 'stars%20and%20note', 'stars%20note', 'stars%20null', '(stars)', 'stars%20asc%20desc', 'note,%20note', 'stars%2Cstars', "'stars'", '"stars"', 'stars.note', 'stars/note', '*', 'stars%20desc,note%20foo', 'id%20foo', 'stars%20desc%20,note']) {
      add(q('$orderby that is not names with asc or desc is 400', '$orderby=' + query, BAD))
    }

    // ---- $select
    const only = (names) => (ids) => ({ status: 200, json: { '@odata.context': '$metadata#Ratings', value: ids.map((id) => outRow(ratingsColumns, BY[id], names)) }, noCount: true, nextLink: null })
    for (const [query, names] of [
      ['stars', ['stars']], ['stars,note', ['stars', 'note']], ['note,stars', ['stars', 'note']], ['id', []], ['id,stars', ['stars']], ['stars,id', ['stars']], ['active', ['active']], ['rated,mail,link,label,code', ['code', 'rated', 'mail', 'link', 'label']],
      ['weight', ['weight']], ['stars,weight,note,code,active,rated,mail,link,label', ratingsColumns.map((c) => c.name)], ['%73tars', ['stars']],
    ]) add(q('$select=' + query, '$select=' + query, only(names)(ALL)))
    add(q('$select with $top', '$select=stars,active&$top=2', only(['stars', 'active'])([1, 2])))
    add(q('$select with $filter', '$select=note&$filter=stars%20eq%205', only(['note'])([2, 7, 13])))
    add(q('$select with $count', '$select=note&$count=true&$top=1', { status: 200, json: { '@odata.context': '$metadata#Ratings', '@odata.count': 16, value: [outRow(ratingsColumns, BY[1], ['note'])] }, nextLink: null }))
    for (const query of ['stars,stars', 'id,id', 'id,stars,id', 'foo', 'Stars', 'stars,', ',stars', 'stars,,note', 'rowid', 'oid', '_rowid_', '*', 'stars%20asc', 'stars%20note', 'stars%3Bnote', '%20', 'ID', "'stars'", '"stars"', 'stars.note', 'Ratings.stars', 'stars%20%20', '$select', 'stars(note)']) {
      add(q('$select that is not names is 400', '$select=' + query, BAD))
    }

    // ---- a table with "crud" takes $skiptoken alone
    const scoresList = (ids) => ({ status: 200, json: { '@odata.context': '$metadata#Scores', value: ids.map((id) => outRow(scoresColumns, SCORES_BY[id])) }, noCount: true, nextLink: null })
    add(q('GET /Scores with no query', '', scoresList([1, 2, 3]), '/Scores'))
    add(q('GET /Scores with $skiptoken=1', '$skiptoken=1', scoresList([2, 3]), '/Scores'))
    add(q('GET /Scores with $skiptoken=0', '$skiptoken=0', scoresList([1, 2, 3]), '/Scores'))
    add(q('GET /Scores with $skiptoken=3', '$skiptoken=3', scoresList([]), '/Scores'))
    add(q('GET /Scores with an empty part and $skiptoken=2', '&$skiptoken=2&', scoresList([3]), '/Scores'))
    for (const query of ['$filter=player%20eq%20%27ann%27', '$orderby=id%20desc', '$top=1', '$skip=1', '$select=player', '$count=true', '$count=false', '$top=0', '$skip=0', '$filter=true%20eq%20true', '%24top=1', '$orderby=player,id']) {
      add(q('GET /Scores with an option of @restApiOData is refused with the sentence of section 4', query, { status: 400, message: NO_QUERIES }, '/Scores'))
    }
    for (const query of ['$skiptoken=1&$top=1', '$top=1&$skiptoken=1', '$skiptoken=1&$filter=x', '$skiptoken=1&$count=true']) add(q('GET /Scores with $skiptoken and an option of @restApiOData is 400', query, BAD, '/Scores'))
    add(q('GET /Scores with an option of @restApiOData and a name that is no option', '$top=1&x=1', BAD, '/Scores'))
    for (const query of ['x=1', '$skiptoken=1&$skiptoken=1', '$skiptoken=abc', '$skiptoken=1234567890', '$skiptoken=1&%zz']) add(q('GET /Scores with a query that is no query: 400', query, BAD, '/Scores'))

    // ---- only the list takes options: every other address answers an option with 400, and takes an empty query
    const others = [['/Ratings(1)', 'one row'], ['/Scores(1)', 'one row of a table with crud'], ['/', 'the service document'], ['', 'the service document'], ['/$metadata', '$metadata'], ['/getTopScore()', 'an entry']]
    for (const [path, what] of others) {
      for (const query of ['$top=1', '$filter=stars%20eq%205', '$select=id', '$orderby=id', '$count=true', '$skip=1', '$skiptoken=1', 'x=1', '$top=1&x=1', '%zz']) {
        add(q(what + ' takes no option: 400', query, BAD, path))
      }
      for (const query of ['', '&', '&&&']) add(q(what + ' takes an empty query', query, { status: 200 }, path, { xml: path === '/$metadata' }))
    }
    const { done } = runCases('queries', run, cases, { entries: true })
    quiet('queries', done)
  })
}

// The orders that this file writes out by hand against the order that project.mjs works out: a check that disagrees with itself is no check.
export function selfCheckOrders() {
  const tally = new Tally('the orders written by hand in queries.mjs and the order worked out in project.mjs')
  const hand = [
    ['stars', [6, 11, 15, 3, 9, 14, 5, 8, 12, 16, 1, 4, 10, 2, 7, 13], [['stars', 'asc']]],
    ['stars desc', [2, 7, 13, 1, 4, 10, 5, 8, 12, 16, 3, 9, 14, 6, 11, 15], [['stars', 'desc']]],
    ['weight', [2, 8, 11, 3, 4, 6, 9, 10, 7, 16, 12, 13, 14, 1, 15, 5], [['weight', 'asc']]],
    ['weight desc', [5, 15, 1, 14, 13, 12, 16, 7, 10, 9, 6, 4, 3, 2, 8, 11], [['weight', 'desc']]],
    ['note', [4, 14, 5, 16, 13, 12, 6, 7, 3, 15, 2, 1, 10, 8, 11, 9], [['note', 'asc']]],
    ['rated', [4, 9, 12, 14, 16, 6, 5, 1, 8, 11, 2, 13, 3, 15, 7, 10], [['rated', 'asc']]],
    ['active', [4, 7, 12, 15, 16, 2, 6, 9, 11, 14, 1, 3, 5, 8, 10, 13], [['active', 'asc']]],
    ['active desc', [1, 3, 5, 8, 10, 13, 2, 6, 9, 11, 14, 4, 7, 12, 15, 16], [['active', 'desc']]],
    ['id desc', [...ALL].reverse(), [['id', 'desc']]],
  ]
  for (const [name, ids, keys] of hand) tally.case(name, same(orderedIds(keys), ids) ? [] : ['worked out: ' + shown(orderedIds(keys)) + ', written: ' + shown(ids)])
  tally.done()
}
