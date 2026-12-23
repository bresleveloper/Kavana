// A second reading of 15.6, in JavaScript, with no help from odata.py: it reads the text of a filter, and either gives the tree that
// project.mjs evaluates, or says where the text is not read. It stands for the cases that are written by hand: the lists of ids that are
// written out there are held against it, so that a slip of the one or of the other shows before odata.py is asked.
import { keptDate, ratingsColumns, ratingsRows, evaluate } from './project.mjs'

const KEYWORDS = new Set(['eq', 'ne', 'gt', 'ge', 'lt', 'le', 'and', 'or', 'not', 'true', 'false', 'null', 'contains', 'startswith', 'endswith'])
const OPS = new Set(['eq', 'ne', 'gt', 'ge', 'lt', 'le'])
const FUNCTIONS = new Set(['contains', 'startswith', 'endswith'])
const DATE_TOKEN = /^[0-9]{4}-[0-9]{2}-[0-9]{2}(?:T[0-9]{2}:[0-9]{2}(?::[0-9]{2}(?:\.[0-9]+)?)?(?:Z|[+-][0-9]{2}:[0-9]{2})?)?/
const NUMBER_TOKEN = /^-?[0-9]+(?:\.[0-9]+)?/
const WORD_TOKEN = /^[A-Za-z_][A-Za-z0-9_]*/

export class FilterError extends Error {
  constructor(at, message) { super(message); this.at = at }
}

function tokenize(chars) {
  const tokens = []
  const n = chars.length
  let i = 0
  const here = () => chars.slice(i).join('')
  while (i < n) {
    const c = chars[i]
    if (c === ' ' || c === '\t' || c === '\r' || c === '\n') { i += 1; continue }
    if (c === '(' || c === ')' || c === ',') { tokens.push({ t: c, at: i + 1 }); i += 1; continue }
    if (c === "'") {
      let j = i + 1
      let value = ''
      for (;;) {
        if (j >= n) throw new FilterError(i + 1, 'the text is not closed')
        if (chars[j] === "'") {
          if (chars[j + 1] === "'") { value += "'"; j += 2; continue }
          break
        }
        value += chars[j]
        j += 1
      }
      tokens.push({ t: 'text', v: value, at: i + 1 })
      i = j + 1
      continue
    }
    if (c >= '0' && c <= '9') {
      const rest = here()
      const date = DATE_TOKEN.exec(rest)
      if (date) { tokens.push({ t: 'date', raw: date[0], at: i + 1 }); i += Array.from(date[0]).length; continue }
    }
    if ((c >= '0' && c <= '9') || c === '-') {
      const number = NUMBER_TOKEN.exec(here())
      if (!number) throw new FilterError(i + 1, 'a sign with no number')
      tokens.push({ t: 'number', raw: number[0], at: i + 1 })
      i += number[0].length
      continue
    }
    if ((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || c === '_') {
      const word = WORD_TOKEN.exec(here())[0]
      tokens.push({ t: 'word', v: word, at: i + 1 })
      i += word.length
      continue
    }
    throw new FilterError(i + 1, 'a sign that is not read')
  }
  return tokens
}

const columnKinds = Object.fromEntries([...ratingsColumns.map((c) => [c.name, c.kind]), ['id', 'id']])

// Gives the tree, or throws a FilterError with the place (counted from 1 in characters, the end of the text being the length plus 1).
export function parseFilter(text) {
  const chars = Array.from(text)
  if (chars.length > 2000) throw new FilterError(2001, 'the filter is too long')
  const tokens = tokenize(chars)
  const end = chars.length + 1
  let at = 0
  let comparisons = 0
  let depth = 0
  const peek = () => tokens[at]
  const next = () => tokens[at++]
  const fail = (token, message) => { throw new FilterError(token ? token.at : end, message) }
  const isWord = (token, word) => token && token.t === 'word' && token.v === word

  function literalOf(token, kind) {
    // the literal that this token is, for a column of this kind
    if (token.t === 'word' && token.v === 'null') return { v: null, text: 'null', kind: 'null' }
    if (token.t === 'word' && (token.v === 'true' || token.v === 'false')) {
      if (kind !== 'bool') fail(token, 'a yes-or-no for a column that is not one')
      return { v: token.v === 'true' ? 1 : 0, text: token.v, kind: 'bool' }
    }
    if (token.t === 'text') {
      if (kind !== 'text') fail(token, 'a text for a column that is not one')
      return { v: token.v, text: "'" + token.v.replaceAll("'", "''") + "'", kind: 'text' }
    }
    if (token.t === 'date') {
      if (kind !== 'date') fail(token, 'a date for a column that is not one')
      const kept = keptDate(token.raw)
      if (kept === null) fail(token, 'a date that is no date')
      return { v: kept, text: token.raw, kind: 'date' }
    }
    if (token.t === 'number') {
      const [whole, fraction] = token.raw.replace('-', '').split('.')
      if (whole.length > 15 || (fraction !== undefined && fraction.length > 15)) fail(token, 'a number that is too long')
      if (kind === 'id') {
        if (token.raw.includes('-') || token.raw.includes('.') || whole.length > 18) fail(token, 'id takes a whole number with no sign')
        return { v: Number(token.raw), text: token.raw, kind: 'number' }
      }
      if (kind !== 'number') fail(token, 'a number for a column that is not one')
      return { v: Number(token.raw), text: token.raw, kind: 'number' }
    }
    return fail(token, 'not a literal')
  }
  const isLiteralToken = (token) => token && (token.t === 'text' || token.t === 'date' || token.t === 'number' || (token.t === 'word' && ['true', 'false', 'null'].includes(token.v)))

  function parseComparison() {
    const first = next()
    if (!first) fail(null, 'the filter ends')
    let column = null
    let literalToken = null
    let columnToken = null
    if (isLiteralToken(first)) literalToken = first
    else if (first.t === 'word' && !KEYWORDS.has(first.v)) {
      if (!(first.v in columnKinds)) fail(first, 'not a column')
      column = first.v
      columnToken = first
    } else fail(first, 'not read here')
    const opToken = next()
    if (!opToken || opToken.t !== 'word' || !OPS.has(opToken.v)) fail(opToken, 'an operator is expected')
    const second = next()
    if (!second) fail(null, 'the filter ends')
    if (isLiteralToken(second)) {
      if (literalToken) fail(literalToken, 'two literals')
      literalToken = second
    } else if (second.t === 'word' && !KEYWORDS.has(second.v)) {
      if (column) fail(second, 'two columns')
      if (!(second.v in columnKinds)) fail(second, 'not a column')
      column = second.v
      columnToken = second
    } else fail(second, 'not read here')
    if (!column) fail(first, 'two literals')
    const kind = columnKinds[column]
    const lit = literalOf(literalToken, kind)
    let op = opToken.v
    if ((lit.kind === 'bool' || lit.kind === 'null') && op !== 'eq' && op !== 'ne') fail(opToken, 'only eq and ne')
    if (columnToken === second) op = { eq: 'eq', ne: 'ne', gt: 'lt', ge: 'le', lt: 'gt', le: 'ge' }[op]
    comparisons += 1
    if (comparisons > 50) fail(first, 'more than 50 comparisons')
    return { t: 'cmp', col: column, op, lit: lit.kind === 'null' ? null : { v: lit.v, text: lit.text } }
  }

  function parsePrimary() {
    const token = peek()
    if (!token) fail(null, 'the filter ends')
    if (token.t === '(') {
      next()
      depth += 1
      if (depth > 10) fail(token, 'more than 10 levels')
      const inner = parseOr()
      const close = next()
      if (!close || close.t !== ')') fail(close, 'a closing parenthesis is expected')
      depth -= 1
      return inner
    }
    if (token.t === 'word' && FUNCTIONS.has(token.v) && tokens[at + 1] && tokens[at + 1].t === '(') {
      next(); next()
      const columnToken = next()
      if (!columnToken || columnToken.t !== 'word' || !(columnToken.v in columnKinds) || KEYWORDS.has(columnToken.v)) fail(columnToken, 'a column is expected')
      if (columnKinds[columnToken.v] !== 'text') fail(columnToken, 'a text column is expected')
      const comma = next()
      if (!comma || comma.t !== ',') fail(comma, 'a comma is expected')
      const textToken = next()
      if (!textToken || textToken.t !== 'text') fail(textToken, 'a text is expected')
      const close = next()
      if (!close || close.t !== ')') fail(close, 'a closing parenthesis is expected')
      comparisons += 1
      if (comparisons > 50) fail(token, 'more than 50 comparisons')
      return { t: 'fn', name: token.v, col: columnToken.v, text: textToken.v }
    }
    return parseComparison()
  }
  function parseNot() {
    if (isWord(peek(), 'not')) {
      next()
      if (isWord(peek(), 'not')) fail(peek(), 'a second not')
      return { t: 'not', x: parsePrimary() }
    }
    return parsePrimary()
  }
  function parseAnd() {
    let left = parseNot()
    while (isWord(peek(), 'and')) { next(); left = { t: 'and', l: left, r: parseNot() } }
    return left
  }
  function parseOr() {
    let left = parseAnd()
    while (isWord(peek(), 'or')) { next(); left = { t: 'or', l: left, r: parseAnd() } }
    return left
  }
  const tree = parseOr()
  if (peek()) fail(peek(), 'something is left')
  return tree
}

// The ids that a filter lets through, in the order of id, or null with the place when it is not read.
export function idsOfFilter(text) {
  let tree
  try { tree = parseFilter(text) } catch (error) {
    if (error instanceof FilterError) return { error: error.at, message: error.message }
    throw error
  }
  return { ids: ratingsRows.filter((row) => evaluate(tree, row)).map((row) => row.id) }
}
