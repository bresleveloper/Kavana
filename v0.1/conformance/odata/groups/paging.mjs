// Group paging: 15.5, the next link. A table of 2105 rows (and tables of 1000, 1001 and, with "crud", 1010 rows) is read by following the
// next link as it is written, with a filter that holds a space, a quote and an &, with the order, the select and the count; every row comes once,
// the count is on every page, and the link holds what the design says it holds, and in the order that the design says.
import { makeRun, runOperations, section, expect, shown, Tally, same, inspect, decodeQuery, recorded, quiet, firstDifference } from '../lib.mjs'
import { bigProject, bigColumns, bigRows, BIG_TAG, setupOp, outRow } from '../project.mjs'

const ROWS = bigRows(2105)
const idsOf = (rows) => rows.map((r) => r.id)
const SIZE = 1000
const out = (r, only = null) => outRow(bigColumns, r, only)
const enc = encodeURIComponent
const FILTER_TEXT = "tag eq '" + BIG_TAG.replaceAll("'", "''") + "'"
const EVEN = ROWS.filter((r) => r.id % 2 === 0)

// A case: the first request, and what the pages of it must be.
//   table, query: the first request;  rows: the rows (in order) that all the pages together must hold;  only: the columns of a row (or null for all);
//   count: the number that every page holds as @odata.count, or undefined for no count;  links: the decoded parts that the link of each page but the last
//   must hold, before the skiptoken (a list of [name, value]);  firstLink: the link of the first page, written out.
function pageProblems(pages, c) {
  const problems = []
  const bad = pages.find((p) => p.badLink !== undefined)
  if (bad) return ['a next link that does not start with /odata/: ' + bad.badLink]
  const sizes = []
  let at = c.skipped
  let given = 0
  const ids = []
  pages.forEach((page, number) => {
    const { problems: found, body } = inspect(page, false)
    for (const p of found) problems.push('page ' + (number + 1) + ': ' + p)
    if (!body || !Array.isArray(body.value)) { problems.push('page ' + (number + 1) + ' has no list'); return }
    if (page.status !== 200) { problems.push('page ' + (number + 1) + ' has the status ' + page.status); return }
    if (page.stderr) problems.push('page ' + (number + 1) + ' wrote on the error stream: ' + shown(page.stderr, 100))
    sizes.push(body.value.length)
    const wantRows = c.rows.slice(at, at + SIZE)
    const d = firstDifference(body.value, wantRows.map((r) => out(r, c.only)), 'page ' + (number + 1) + '.value')
    if (d) problems.push(d)
    for (const r of body.value) ids.push(r.id)
    at += SIZE
    if (c.count === undefined) { if ('@odata.count' in body) problems.push('page ' + (number + 1) + ' has a count that was not asked for') } else if (body['@odata.count'] !== c.count) problems.push('page ' + (number + 1) + ' has the count ' + shown(body['@odata.count']) + ', expected ' + c.count)
    if (body['@odata.context'] !== '$metadata#' + c.table) problems.push('page ' + (number + 1) + ' has the context ' + shown(body['@odata.context']))
    const last = number === pages.length - 1
    const link = body['@odata.nextLink']
    const moreLeft = c.rows.length - (c.skipped + (number + 1) * SIZE) > 0
    if (c.top !== undefined) {
      if (link !== undefined) problems.push('page ' + (number + 1) + ' has a next link, and the request has $top')
    } else if (moreLeft && link === undefined) problems.push('page ' + (number + 1) + ' has no next link, and more rows are left')
    else if (!moreLeft && link !== undefined) problems.push('page ' + (number + 1) + ' has a next link, and no row is left: ' + link)
    if (typeof link === 'string') {
      given = c.skipped + (number + 1) * SIZE
      const question = link.indexOf('?')
      if (!link.startsWith('/odata/' + c.table + '?')) problems.push('page ' + (number + 1) + ': the link does not start with /odata/' + c.table + '?: ' + link)
      else {
        let parts
        try { parts = decodeQuery(link.slice(question + 1)) } catch (error) { parts = null; problems.push('page ' + (number + 1) + ': the link does not decode: ' + link) }
        if (parts) {
          const want = [...c.links, ['$skiptoken', String(given)]]
          if (!same(parts, want)) problems.push('page ' + (number + 1) + ': the link holds ' + shown(parts, 300) + ', expected ' + shown(want, 300))
          if (/ /.test(link)) problems.push('page ' + (number + 1) + ': the link holds a space')
        }
        if (number === 0 && c.firstLink !== undefined && link !== c.firstLink) problems.push('the first link is ' + link + ', expected ' + c.firstLink)
      }
    }
    if (last && link !== undefined) problems.push('the last page has a next link')
  })
  const wantSizes = []
  for (let left = Math.max(0, c.rows.length - c.skipped); ; left -= SIZE) { wantSizes.push(Math.min(left, SIZE)); if (left <= SIZE) break }
  if (c.top !== undefined) { /* with $top the answer is one page */ if (pages.length !== 1) problems.push('there are ' + pages.length + ' pages, and the request has $top') } else if (!same(sizes, wantSizes)) problems.push('the pages hold ' + shown(sizes) + ' rows, expected ' + shown(wantSizes))
  const seen = new Set(ids)
  if (seen.size !== ids.length) problems.push('a row comes twice')
  if (!same(ids, idsOf(c.rows.slice(c.skipped, c.skipped + ids.length)))) problems.push('the ids do not come in the order of the rows')
  return problems
}

export default async function paging() {
  await section('6 paging: the next link of 15.5, followed as it is written', async () => {
    const run = makeRun(bigProject())
    const cases = []
    const add = (c) => cases.push({ skipped: 0, links: [], ...c })
    // the whole table, with nothing asked
    add({ title: 'Big with no query: 1000, 1000 and 105 rows', table: 'Big', query: '', rows: ROWS, firstLink: '/odata/Big?$skiptoken=1000' })
    add({ title: 'Big with the count: the count is on every page, and in the link', table: 'Big', query: '$count=true', rows: ROWS, count: 2105, links: [['$count', 'true']] })
    add({ title: 'Big with a filter that holds a space, a quote and an & (written with %20)', table: 'Big', query: '$filter=' + enc(FILTER_TEXT), rows: EVEN, links: [['$filter', FILTER_TEXT]] })
    add({ title: 'Big with the same filter written with + for the spaces', table: 'Big', query: '$filter=' + enc(FILTER_TEXT).replaceAll('%20', '+'), rows: EVEN, links: [['$filter', FILTER_TEXT]] })
    add({ title: 'Big with the filter, and the count', table: 'Big', query: '$filter=' + enc(FILTER_TEXT) + '&$count=true', rows: EVEN, count: EVEN.length, links: [['$filter', FILTER_TEXT], ['$count', 'true']] })
    add({ title: 'Big with the order n desc', table: 'Big', query: '$orderby=' + enc('n desc'), rows: [...ROWS].reverse(), links: [['$orderby', 'n desc']] })
    add({ title: 'Big with the select n', table: 'Big', query: '$select=n', rows: ROWS, only: ['n'], links: [['$select', 'n']] })
    add({ title: 'Big with the select tag and n', table: 'Big', query: '$select=tag,n', rows: ROWS, only: ['n', 'tag'], links: [['$select', 'tag,n']] })
    add({
      title: 'Big with the four options, written in the opposite order: the link holds them in the order of the design',
      table: 'Big', query: '$count=true&$select=n,tag&$orderby=' + enc('n desc') + '&$filter=' + enc('n gt 5'),
      rows: ROWS.filter((r) => r.n > 5).reverse(), only: ['n', 'tag'], count: 2100, links: [['$filter', 'n gt 5'], ['$orderby', 'n desc'], ['$select', 'n,tag'], ['$count', 'true']],
    })
    add({ title: 'Big ordered by a column that has two values: the order of the ties is by id, so that no row comes twice or is lost', table: 'Big', query: '$orderby=tag', rows: [...EVEN, ...ROWS.filter((r) => r.id % 2 === 1)], links: [['$orderby', 'tag']] })
    add({ title: 'Big ordered by tag desc', table: 'Big', query: '$orderby=' + enc('tag desc'), rows: [...ROWS.filter((r) => r.id % 2 === 1), ...EVEN], links: [['$orderby', 'tag desc']] })
    // where the page starts
    add({ title: 'Big with $skip=5: the next link starts after the rows that were skipped as well', table: 'Big', query: '$skip=5', rows: ROWS, skipped: 5, firstLink: '/odata/Big?$skiptoken=1005' })
    add({ title: 'Big with $skiptoken=1000', table: 'Big', query: '$skiptoken=1000', rows: ROWS, skipped: 1000, firstLink: '/odata/Big?$skiptoken=2000' })
    add({ title: 'Big with $skiptoken=2000: the last 105 rows, no link', table: 'Big', query: '$skiptoken=2000', rows: ROWS, skipped: 2000 })
    add({ title: 'Big with $skiptoken=2104: one row', table: 'Big', query: '$skiptoken=2104', rows: ROWS, skipped: 2104 })
    add({ title: 'Big with $skiptoken=2105: no row', table: 'Big', query: '$skiptoken=2105', rows: ROWS, skipped: 2105 })
    add({ title: 'Big with $skiptoken=999999999: no row', table: 'Big', query: '$skiptoken=999999999', rows: ROWS, skipped: 999999999 })
    add({ title: 'Big with $skip=2000: the last 105 rows, no link', table: 'Big', query: '$skip=2000', rows: ROWS, skipped: 2000 })
    add({ title: 'Big with $skip=2104', table: 'Big', query: '$skip=2104', rows: ROWS, skipped: 2104 })
    add({ title: 'Big with $skip=2105', table: 'Big', query: '$skip=2105', rows: ROWS, skipped: 2105 })
    add({ title: 'Big with $skiptoken=1000 and the filter', table: 'Big', query: '$skiptoken=1000&$filter=' + enc(FILTER_TEXT), rows: EVEN, skipped: 1000, links: [['$filter', FILTER_TEXT]] })
    // with $top there is one page and no link
    add({ title: 'Big with $top=1000: 1000 rows and no link', table: 'Big', query: '$top=1000', rows: ROWS.slice(0, 1000), top: 1000, skipped: 0 })
    add({ title: 'Big with $top=5', table: 'Big', query: '$top=5', rows: ROWS.slice(0, 5), top: 5, skipped: 0 })
    add({ title: 'Big with $top=1000&$skip=1000', table: 'Big', query: '$top=1000&$skip=1000', rows: ROWS.slice(1000, 2000), top: 1000, skipped: 0 })
    add({ title: 'Big with $top=1000&$skip=1500: 605 rows and no link', table: 'Big', query: '$top=1000&$skip=1500', rows: ROWS.slice(1500), top: 1000, skipped: 0 })
    add({ title: 'Big with $top=3 and the count', table: 'Big', query: '$top=3&$count=true', rows: ROWS.slice(0, 3), top: 3, count: 2105, skipped: 0 })
    add({ title: 'Big with $top=0', table: 'Big', query: '$top=0', rows: [], top: 0, skipped: 0 })
    add({ title: 'Big with a filter that nothing meets and the count', table: 'Big', query: '$filter=' + enc('n gt 99999') + '&$count=true', rows: [], count: 0 })
    // the edge of one page
    add({ title: 'Thousand (1000 rows): one page and no link', table: 'Thousand', query: '', rows: bigRows(1000) })
    add({ title: 'Over (1001 rows): 1000 and 1', table: 'Over', query: '', rows: bigRows(1001), firstLink: '/odata/Over?$skiptoken=1000' })
    add({ title: 'Over with $skiptoken=1: 1000 rows are left, one page and no link', table: 'Over', query: '$skiptoken=1', rows: bigRows(1001), skipped: 1 })
    add({ title: 'Over with $skip=1: the same', table: 'Over', query: '$skip=1', rows: bigRows(1001), skipped: 1 })
    add({ title: 'Over with $skip=2: 999 rows are left', table: 'Over', query: '$skip=2', rows: bigRows(1001), skipped: 2 })
    // a table with "crud" has the next link too, with $skiptoken alone
    add({ title: 'Bigcrud (1010 rows, crud): 1000 and 10', table: 'Bigcrud', query: '', rows: bigRows(1010), firstLink: '/odata/Bigcrud?$skiptoken=1000' })
    add({ title: 'Bigcrud with $skiptoken=1005: five rows', table: 'Bigcrud', query: '$skiptoken=1005', rows: bigRows(1010), skipped: 1005 })
    add({ title: 'Bigcrud with $skiptoken=5: 1005 rows are left, 1000 and 5', table: 'Bigcrud', query: '$skiptoken=5', rows: bigRows(1010), skipped: 5, firstLink: '/odata/Bigcrud?$skiptoken=1005' })

    const operations = [setupOp(run.project), ...cases.map((c) => ({ do: 'follow', path: '/' + c.table, query: c.query, limit: 12 }))]
    const done = runOperations(run, operations)
    const tally = new Tally('paging')
    if (done.crashed) {
      for (const c of cases) tally.case(c.title, [done.crashed])
    } else if (done.results[0].error) {
      for (const c of cases) tally.case(c.title, ['the setup of the project failed: ' + done.results[0].error])
    } else {
      cases.forEach((c, at) => {
        const result = done.results[at + 1]
        if (result.error) { tally.case(c.title, [result.error]); return }
        const pages = result.value
        for (const page of pages) if (page.sql) recorded.push({ label: 'paging', title: c.title, statements: page.sql, payloads: [] })
        tally.case(c.title, pageProblems(pages, c))
      })
    }
    tally.done()
    quiet('paging', done)
  })
}
