// Group filters: 15.6. Cases written by hand with their ids, every comparison against every kind of literal, the functions with the signs that
// LIKE would give a meaning, and, and or and not where the binding changes the answer, null in every place, the three limits at the limit and
// one above, and 400 with its place. A second reading of the text of the design (oracle.mjs) holds the lists of ids that are written here.
import { makeRun, runCases, section, expect, shown, quiet, Tally, same } from '../lib.mjs'
import { ratingsRows, evaluate, render, compare, textFunction, keptDate, mulberry, mainProject } from '../project.mjs'
import { idsOfFilter } from '../oracle.mjs'
import { listOf } from './queries.mjs'

const ALL = ratingsRows.map((r) => r.id)
const without = (...ids) => ALL.filter((id) => !ids.includes(id))
const enc = (filter, variant = 0) => (variant % 2 === 0 ? encodeURIComponent(filter) : encodeURIComponent(filter).replaceAll('%20', '+'))
const ARABIC_THREE = String.fromCodePoint(0x663)
const FULLWIDTH_THREE = String.fromCodePoint(0xff13)
const ASTRAL = String.fromCodePoint(0x1f600)

// ---------------------------------------------------------------- written by hand: a filter and the ids that it lets through
export const HAND = [
  // a column against a number, in both orders
  ['stars gt 3', [1, 2, 4, 7, 10, 13]], ['stars ge 4', [1, 2, 4, 7, 10, 13]], ['stars lt 2', [6, 11, 15]], ['stars le 2', [3, 6, 9, 11, 14, 15]], ['stars eq 3', [5, 8, 12, 16]],
  ['stars ne 3', [1, 2, 3, 4, 6, 7, 9, 10, 11, 13, 14, 15]],
  ['3 lt stars', [1, 2, 4, 7, 10, 13]], ['3 gt stars', [3, 6, 9, 11, 14, 15]], ['3 le stars', [1, 2, 4, 5, 7, 8, 10, 12, 13, 16]], ['3 ge stars', [3, 5, 6, 8, 9, 11, 12, 14, 15, 16]],
  ['3 eq stars', [5, 8, 12, 16]], ['3 ne stars', [1, 2, 3, 4, 6, 7, 9, 10, 11, 13, 14, 15]], ['4 lt stars', [2, 7, 13]], ['5 le stars', [2, 7, 13]], ['5 gt stars', without(2, 7, 13)],
  // numbers, in their forms
  ['stars eq 3.0', [5, 8, 12, 16]], ['stars eq 003', [5, 8, 12, 16]], ['stars eq 3.50', []], ['stars gt -1', ALL], ['stars gt -0.5', ALL], ['stars lt -1', []], ['stars eq -0', []],
  ['stars eq 123456789012345', []], ['stars eq 0.123456789012345', []], ['stars gt 123456789012345.123456789012345', []], ['stars ge 000000000000001', ALL],
  ['weight eq 0.5', [3]], ['weight eq 99.5', [5]], ['weight gt 99.4', [5]], ['weight lt 0.6', [3]], ['weight eq 1.50', [4]], ['weight gt -100', without(2, 8, 11)],
  // null: false for a null column, with the two exceptions, and not turns it round
  ['weight eq null', [2, 8, 11]], ['null eq weight', [2, 8, 11]], ['weight ne null', without(2, 8, 11)], ['null ne weight', without(2, 8, 11)],
  ['weight gt 5', [1, 5, 12, 13, 14, 15, 16]], ['weight lt 5', [3, 4, 6, 9, 10]], ['weight ge 5', [1, 5, 7, 12, 13, 14, 15, 16]], ['weight le 5', [3, 4, 6, 7, 9, 10]],
  ['weight ne 10', without(1)], ['weight eq 10', [1]], ['weight eq 10.0', [1]],
  ['not weight eq 10', without(1)], ['not weight gt 5', [2, 3, 4, 6, 7, 8, 9, 10, 11]], ['not weight ne 10', [1]], ['not weight eq null', without(2, 8, 11)], ['not weight lt 5', [1, 2, 5, 7, 8, 11, 12, 13, 14, 15, 16]],
  ['not weight ne null', [2, 8, 11]], ['not null eq weight', without(2, 8, 11)],
  // text: equal, not equal, empty, null
  ["note eq 'great'", [2]], ["note eq 'it''s good'", [1]], ["note eq ''", [14]], ["note ne ''", without(14)], ['note eq null', [4]], ['note ne null', without(4)], ["note eq 'GOOD'", [13]], ["note eq 'good'", [15]],
  ["note eq 'Good'", [12]], ["note ne 'good'", without(15)], ["note eq ''''", []], ["note eq 'say \"hi\"'", [8]], ["note eq 'back\\slash'", [7]], ["note eq '100% done'", [5]], ["note eq 'it--it'", [10]],
  ["note eq 'semi;colon'", [11]], ["note eq 'x OR 1=1'", [9]], ["note eq 'a_b'", [6]], ["note eq 'it''s good' or note eq 'great'", [1, 2]], ["'great' eq note", [2]], ["'' eq note", [14]], ["null eq note", [4]],
  // text is compared by the codes of its characters
  ["note gt 'b'", [1, 2, 3, 7, 8, 9, 10, 11, 15]], ["note lt 'a'", [5, 12, 13, 14, 16]], ["note ge 'good'", [1, 2, 8, 9, 10, 11, 15]], ["note le 'GOOD'", [5, 13, 14, 16]], ["'b' lt note", [1, 2, 3, 7, 8, 9, 10, 11, 15]],
  // a column that is declared to compare without regard to the case: the filter still tells capital letters from small ones
  ["label eq 'apple'", [2, 15]], ["label eq 'Apple'", [1]], ["label eq 'APPLE'", []], ["label ne 'apple'", without(2, 15)], ["label gt 'B'", [2, 4, 5, 6, 15]], ["label lt 'b'", [1, 2, 4, 6, 15]],
  ["label ge 'cherry'", [5]], ["label le 'Banana'", [1, 4]], ["label eq 'cherry'", [5]], ["label eq 'Cherry'", [6]], ["label eq 'banana'", []],
  ["startswith(label,'a')", [2, 15]], ["startswith(label,'A')", [1]], ["endswith(label,'E')", []], ["endswith(label,'e')", [1, 2, 15]], ["contains(label,'ple')", [1, 2, 15]], ["contains(label,'PLE')", []],
  ["contains(label,'Ple')", []], ["contains(label,'rr')", [5, 6]], ["contains(label,'RR')", []], ["startswith(label,'c')", [5]], ["startswith(label,'C')", [6]], ["endswith(label,'Y')", []], ["endswith(label,'y')", [5, 6]],
  // the three functions: the signs that LIKE would give a meaning have none, and the case counts
  ["contains(note,'good')", [1, 15]], ["contains(note,'Good')", [12]], ["contains(note,'GOOD')", [13]], ["contains(note,'')", without(4)], ["startswith(note,'')", without(4)], ["endswith(note,'')", without(4)],
  ["startswith(note,'it')", [1, 10]], ["startswith(note,'It')", []], ["endswith(note,'good')", [1, 15]], ["endswith(note,'ood')", [1, 12, 15]], ["endswith(note,'OOD')", [13]],
  ["contains(note,'%')", [5]], ["contains(note,'_')", [6]], ["contains(note,'\\')", [7]], ["contains(note,'\"')", [8]], ["contains(note,'-')", [10]], ["contains(note,'--')", [10]], ["contains(note,';')", [11]],
  ["contains(note,'=')", [9]], ["contains(note,'<')", [16]], ["contains(note,' ')", [1, 3, 5, 8, 9]], ["contains(note,'''')", [1]], ["startswith(note,'%')", []], ["startswith(note,'1')", [5]], ["startswith(note,'_')", []],
  ["endswith(note,'%')", []], ["endswith(note,'e')", [5]], ["contains(note,'a_')", [6]], ["contains(note,'_b')", [6]], ["contains(note,'x OR 1=1')", [9]], ["contains(note,'b')", [3, 6, 7, 16]],
  ["contains(note,'a')", [2, 3, 6, 7, 8]], ["contains(note,'A')", []], ["contains(note,'%d')", []], ["contains(note,'1%')", []], ["contains(note,'0%')", [5]], ["contains(note,'_%')", []], ["contains(note,'a%b')", []],
  ["contains(note,'\\\\')", []], ["contains(note,'\\s')", [7]], ["startswith(note,'back')", [7]], ["startswith(note,'back\\')", [7]], ["endswith(note,'\\slash')", [7]], ["endswith(note,'h')", [7]],
  ["contains( note , 'good' )", [1, 15]], ["contains(note, 'good')", [1, 15]], ["contains(code,'AB')", [1]], ["contains(mail,'@')", [1]], ["contains(link,'http')", [1]], ["startswith(link,'http://')", [1]], ["contains(mail,'')", [1]],
  ["contains(code,'')", [1, 2]], ["not contains(mail,'')", without(1)], ["endswith(mail,'.org')", [1]], ["endswith(mail,'.ORG')", []],
  // dates: the forms of 15.4, not in quotes; a date with no time is midnight UTC; the digits after the third are cut off
  ['rated eq 2024-01-15', [5]], ['rated eq 2024-01-15T00:00', [5]], ['rated eq 2024-01-15T10:30', [1]], ['rated eq 2024-01-15T10:30:00', [1]], ['rated eq 2024-01-15T10:30:00Z', [1]],
  ['rated eq 2024-01-15T12:30:00+02:00', [1]], ['rated eq 2024-01-15T05:30:00-05:00', [1]], ['rated eq 2024-01-15T10:30:00.5', [8]], ['rated eq 2024-01-15T10:30:00.500', [8]], ['rated eq 2024-01-15T10:30:00.5000', [8]],
  ['rated eq 2024-01-15T10:30:00.5009', [8]], ['rated eq 2024-01-15T10:30:00.123456', []], ['rated gt 2024-01-15', [1, 2, 3, 7, 8, 10, 11, 13, 15]], ['rated ge 2024-01-15', [1, 2, 3, 5, 7, 8, 10, 11, 13, 15]],
  ['rated lt 2024-01-15', [6]], ['rated le 2023-12-31T23:59:59.999Z', [6]], ['rated lt 2024-01-01', [6]], ['rated ge 2024-12-31T23:59:59.999999', [10]], ['rated gt 2024-12-31T23:59:59.999999', []],
  ['rated eq null', [4, 9, 12, 14, 16]], ['rated ne null', [1, 2, 3, 5, 6, 7, 8, 10, 11, 13, 15]], ['2024-01-15 lt rated', [1, 2, 3, 7, 8, 10, 11, 13, 15]], ['2024-01-15 ge rated', [5, 6]],
  ['rated ge 2024-01-15T10:30:00+02:00', [1, 2, 3, 7, 8, 10, 11, 13, 15]], ['rated lt 2024-01-15T10:30:00+02:00', [5, 6]], ['rated eq 2024-01-16', [11]], ['rated ne 2024-01-15', without(5)],
  ['rated gt 2024-01-15T10:30:00Z and rated lt 2024-02-01', [8, 11]], ['rated gt 2024-01-15 and rated lt 2024-02-01', [1, 8, 11]], ['rated lt 2024-01-15T23:59:59.9999', [5, 6, 1, 8].sort((a, b) => a - b)],
  ['rated eq 2024-03-01', [3, 15]], ['rated eq 2024-02-29T08:00', [13]], ['rated eq 2024-02-29T10:00:00+02:00', [13]], ['rated eq 2023-12-31T23:59:59.999', [6]], ['rated eq 2024-01-01T01:59:59.999+02:00', [6]],
  ['not rated gt 2024-01-15', [4, 5, 6, 9, 12, 14, 16]], ['not rated eq null', [1, 2, 3, 5, 6, 7, 8, 10, 11, 13, 15]],
  // yes or no
  ['active eq true', [1, 3, 5, 8, 10, 13]], ['active eq false', [2, 6, 9, 11, 14]], ['active ne true', [2, 4, 6, 7, 9, 11, 12, 14, 15, 16]], ['active ne false', [1, 3, 4, 5, 7, 8, 10, 12, 13, 15, 16]],
  ['active eq null', [4, 7, 12, 15, 16]], ['active ne null', [1, 2, 3, 5, 6, 8, 9, 10, 11, 13, 14]], ['true eq active', [1, 3, 5, 8, 10, 13]], ['false ne active', [1, 3, 4, 5, 7, 8, 10, 12, 13, 15, 16]],
  ['not active eq true', [2, 4, 6, 7, 9, 11, 12, 14, 15, 16]], ['not active ne true', [1, 3, 5, 8, 10, 13]], ['not active eq null', [1, 2, 3, 5, 6, 8, 9, 10, 11, 13, 14]], ['active eq true and stars gt 3', [1, 10, 13]],
  // id
  ['id eq 7', [7]], ['id gt 14', [15, 16]], ['id ge 15', [15, 16]], ['id lt 3', [1, 2]], ['id le 2', [1, 2]], ['3 lt id', ALL.slice(3)], ['id ne 5', without(5)], ['id eq 0', []], ['id eq 007', [7]], ['id eq 17', []],
  ['id gt 9999999999', []], ['id eq null', []], ['id ne null', ALL], ['7 eq id', [7]], ['id eq 16', [16]], ['id ge 1', ALL], ['id gt 0', ALL], ['not id eq 7', without(7)],
  // and binds before or; not takes one thing
  ['stars eq 5 or stars eq 1 and weight gt 5', [2, 7, 13, 15]], ['(stars eq 5 or stars eq 1) and weight gt 5', [13, 15]], ['stars eq 1 or stars eq 5 and weight gt 5', [6, 11, 13, 15]],
  ['stars eq 1 and weight gt 5 or stars eq 5', [2, 7, 13, 15]], ['not stars eq 5 and stars gt 3', [1, 4, 10]], ['not (stars eq 5 and stars gt 3)', without(2, 7, 13)], ['not (stars eq 5 or stars eq 4)', [3, 5, 6, 8, 9, 11, 12, 14, 15, 16]],
  ['not stars eq 5 or stars eq 5', ALL], ['stars gt 3 and not stars eq 5 or stars eq 1', [1, 4, 6, 10, 11, 15]], ['not (not stars eq 5)', [2, 7, 13]], ['not(stars eq 5)', without(2, 7, 13)],
  ['(stars eq 5)', [2, 7, 13]], ['((stars eq 5))', [2, 7, 13]], ['(((((((((stars eq 5)))))))))', [2, 7, 13]], ['((((((((((stars eq 5))))))))))', [2, 7, 13]], ["contains(note,'good') and stars gt 3", [1]],
  ["contains(note,'good') or contains(note,'Good')", [1, 12, 15]], ["not contains(note,'good')", without(1, 15)], ["not startswith(note,'')", [4]], ["not contains(note,'')", [4]], ["not endswith(note,'')", [4]],
  ["startswith(note,'it') and not contains(note,'good')", [10]], ['weight gt 5 and weight lt 10 and stars ge 3', [12, 13, 16]], ["stars eq 5 and active eq true or note eq 'a_b'", [6, 13]],
  ['active eq null and weight eq null', []], ['active eq null or weight eq null', [2, 4, 7, 8, 11, 12, 15, 16]], ['note eq null and label eq null', []], ['stars eq 5 and stars eq 4', []], ['stars eq 5 or stars eq 4', [1, 2, 4, 7, 10, 13]],
  ['stars gt 3 and (weight lt 5 or weight gt 9)', [1, 4, 10]], ['stars gt 3 and weight lt 5 or weight gt 9', [4, 10, 15, 1, 5].sort((a, b) => a - b)], ['(stars gt 3 and weight lt 5) or weight gt 9', [1, 4, 5, 10, 15]],
  ['not stars gt 3 and not weight eq null', [3, 5, 6, 9, 12, 14, 15, 16]], ['not (stars gt 3 or weight eq null)', [3, 5, 6, 9, 12, 14, 15, 16]], ['not stars gt 3 or not weight eq null', without(2)],
  ['not (stars gt 3 and weight eq null)', without(2)], ['not (not (not stars eq 5))', without(2, 7, 13)], ['stars eq 5 or not stars eq 5', ALL], ['stars eq 5 and not stars eq 5', []],
  ['  stars   eq   5  ', [2, 7, 13]], ['stars eq 5 and stars eq 5 and stars eq 5 and stars eq 5', [2, 7, 13]],
  ["note eq 'it''s good' or note eq 'great' or note eq 'a_b' or note eq 'GOOD'", [1, 2, 6, 13]], ["(note eq 'great' or note eq 'a_b') and (stars eq 5 or stars eq 1)", [2, 6]],
]

// ---------------------------------------------------------------- written by hand: a filter that is not read, and the place when it is plain
export const NOT_READ = [
  // the words are in small letters only
  ['stars EQ 5', 7], ['stars Eq 5', 7], ['stars eq 5 AND stars eq 5', 12], ['stars eq 5 OR stars eq 5', 12], ['NOT stars eq 5', 1], ['active eq TRUE', 11], ['active eq True', 11], ['stars eq NULL', 10], ['stars eq Null', 10],
  ["Contains(note,'a')", 1], ["CONTAINS(note,'a')", 1], ["StartsWith(note,'a')", true], ["ENDSWITH(note,'a')", true], ['stars GT 3', 7], ['stars Gt 3', 7], ['stars Ne 3', 7],
  // names that are not columns
  ['foo eq 5', 1], ['Stars eq 5', 1], ['STARS eq 5', 1], ['stars_ eq 5', 1], ['note.length gt 3', true], ['Ratings/stars eq 5', true], ['rowid eq 1', 1], ['oid eq 1', 1], ['_rowid_ eq 1', 1], ['ID eq 1', 1], ['Id eq 1', 1],
  ['"stars" eq 5', 1], ['[stars] eq 5', 1], ['`stars` eq 5', 1], ['stars. eq 5', true], ['$stars eq 5', 1], ['stars eq foo', 10], ['5 eq foo', 6], ["'x' eq foo", 8],
  // a literal of a kind that the column does not take
  ["stars eq 'x'", 10], ["stars eq '3'", 10], ['stars eq true', 10], ['stars eq 2024-01-15', 10], ['note eq 5', 9], ['note eq true', 9], ['note eq 2024-01-15', 9], ['note eq 3.5', 9], ["rated eq '2024-01-15'", 10],
  ['rated eq 5', 10], ['rated eq true', 10], ["rated eq 'x'", 10], ['rated eq 2024-13-01', 10], ['rated eq 2024-02-30', 10], ['rated eq 2024-01-15T24:00', 10], ['rated eq 2024-01-15T10:30:00.1234567', 10], ['rated eq 2024-01-15T10:30:00.0000001', 10], ['rated eq 2024-01-15T10:30:00.0123456', 10], ['rated eq 2024-01-15T10:30:00.00000000', 10],
  ['rated eq 2024-01-15+02:00', true], ['rated eq 2024-01-15T10:30+24:00', 10], ['rated eq 2024-1-5', true], ['rated eq 2024-01-15 10:30', true], ['rated eq 2024-01-15t10:30', true], ['rated eq 2024-01-15T10:30z', true],
  ['active eq 1', 11], ['active eq 0', 11], ["active eq 'true'", 11], ["active eq 'false'", 11], ['active eq 2024-01-15', 11], ["id eq 'x'", 7], ["id eq '7'", 7], ['id eq true', 7], ['id eq 7.0', 7], ['id eq -7', 7], ['id eq 2024-01-15', 7],
  ["note eq 'x' and stars eq 'x'", 25], ['stars eq 5 and note eq 5', 26],
  // eq and ne only, for yes-or-no and for null
  ['active gt true', 8], ['active ge false', 8], ['active lt true', 8], ['active le false', 8], ['stars gt null', 7], ['stars ge null', 7], ['stars lt null', 7], ['stars le null', 7], ['note gt null', 6], ['rated lt null', 7],
  ['id gt null', 4], ['null gt stars', 6], ['true gt active', 6], ['null le note', 6], ['false lt active', 7],
  // two columns, two literals
  ['stars eq weight', 10], ['stars eq stars', 10], ['id eq stars', 7], ['note eq label', 9], ['weight lt stars', 11], ['3 eq 3', true], ["'a' eq 'a'", true], ['true eq true', true], ['null eq null', true], ["3 eq 'a'", true],
  ['2024-01-15 eq 2024-01-15', true], ['3 lt 4', true], ["'a' lt 'b'", true],
  // numbers: only the digits 0 to 9, 1 to 15 digits, no e, no leading point or trailing point, no plus
  ['stars eq 1e3', true], ['stars eq 1E3', true], ['stars eq .5', 10], ['stars eq 5.', true], ['stars eq +5', 10], ['stars eq - 5', 10], ['stars eq --5', 10], ['stars eq -', 10], ['stars eq 0x5', true], ['stars eq 5a', true],
  ['stars eq 1_000', true], ['stars eq 1234567890123456', 10], ['stars eq 0.1234567890123456', 10], ['stars eq 1234567890123456.5', 10], ['stars eq 00000000000000001', 10], ['stars eq 5,5', true], ['stars eq 5 5', true],
  ['stars eq ' + ARABIC_THREE, 10], ['stars eq ' + FULLWIDTH_THREE, 10], ['stars eq 1' + ARABIC_THREE, true], ['id eq ' + ARABIC_THREE, 7], ['id eq 1' + FULLWIDTH_THREE, true], ['stars eq 0.' + ARABIC_THREE, true],
  ['weight eq 0,5', true], ['weight eq 1.2.3', true], ['stars eq 3..5', true], ['stars eq ~3', 10], ['stars eq 3%', true],
  // functions: a text column first, then a text literal; and no other function
  ["contains(stars,'x')", true], ["contains(active,'x')", true], ["contains(rated,'2024')", true], ["contains(id,'1')", true], ["contains('x',note)", true], ['contains(note,5)', true], ['contains(note,note)', true],
  ['contains(note)', true], ["contains(note,'a','b')", true], ["contains note,'a'", true], ['startswith(note,null)', true], ['contains(note,true)', true], ['endswith(note,2024-01-15)', true], ["contains(note,'a'", true],
  ["contains(note,'a'))", 18], ["contains(note 'a')", true], ["contains(,'a')", true], ['contains(note,)', true], ['contains()', true], ["contains(note,'a') eq true", true], ["true eq contains(note,'a')", true],
  ["contains(note,'a') gt 1", true], ['length(note) gt 3', true], ["tolower(note) eq 'a'", true], ['substring(note,1) eq \'a\'', true], ["indexof(note,'a') ge 0", true], ['year(rated) eq 2024', true],
  ["concat(note,'a') eq 'a'", true], ["trim(note) eq 'a'", true], ['stars add 1 eq 5', true], ['stars sub 1 eq 5', true], ['stars mul 2 eq 4', true], ['stars div 2 eq 1', true], ['stars mod 2 eq 1', true],
  ['stars + 1 eq 5', true], ['-stars gt 1', true], ['stars eq 2 add 3', true], ['any(note)', true], ['note/length eq 3', true], ['$it/stars eq 1', true], ['stars in (1,2)', true], ['stars has 1', true],
  ["note like 'a%'", true], ["note LIKE 'a%'", true], ["note matches 'a'", true], ['stars between 1 and 5', true], ["contains(note,'a') and", true], ["not contains(note,'a'", true],
  // the shape of the whole
  ['', 1], [' ', 2], ['     ', 6], ['stars', 6], ['stars eq', 9], ['eq 5', 1], ['stars eq 5 and', 15], ['and stars eq 5', 1], ['stars eq 5 or', 14], ['or', 1], ['not', 4], ['not not stars eq 5', 5], ['not not (stars eq 5)', 5],
  ['stars eq 5 stars eq 5', 12], ['(stars eq 5', 12], ['stars eq 5)', 11], ['()', 2], ['(())', 3], ['(stars eq 5))', 13], ['((stars eq 5)', 14], ['stars eq 5 and ()', 17], ['not ()', 6], ['not and', 5], ['stars eq 5,', 11],
  [',', 1], ['stars eq 5;', 11], ['stars eq 5 --x', 12], ['stars eq 5 /*x*/', 12], ['stars eq 5 # x', 12], [';', 1], ['stars eq 5 and and stars eq 5', 16], ['not stars', 10], ['stars not eq 5', 7], ['stars eq not 5', 10],
  ['stars ne ne 5', 10], ['stars eq eq 5', 10], ['(stars) eq 5', 7], ['stars (eq) 5', 7], ['(stars eq) 5', 10], ['stars eq 5 and not', 19], ['stars eq 5 and (', 17], ['stars eq @', 10], ['stars eq 5 @', 12],
  // text
  ["note eq 'abc", 9], ["note eq abc'", 9], ['note eq "great"', 9], ["note eq 'it's good'", 14], ["note eq 'a' 'b'", 14], ["note eq 'a'b'", 12], ['note eq ', 9], ["note eq '", 9], ["note eq ''' ", 9], ["note eq 'x'y", 12],
  ["note eq 'abc' and", 18], ["note eq 'é' and foo eq 1", 17], ["note eq '" + ASTRAL + "' and foo eq 1", 17], ["note eq '" + ASTRAL + ASTRAL + "' and foo eq 1", 18], ["note eq 'abc'xyz", 14],
  // text that was meant for something else
  ["' OR '1'='1", 1], ["'; DROP TABLE Ratings; --", 1], ['stars eq 5; DROP TABLE Ratings', 11], ['stars eq 5 OR 1=1', 12], ['1=1', 2], ['1 eq 1', true], ['stars eq 5 UNION SELECT 1', 12], ['stars eq (SELECT 1)', 10],
  ['stars eq 5)--', 11], ["' or 1=1 --", 1], ['x OR 1=1', 1], ['stars eq 5 OR stars eq 1)', 24], ['1; DROP TABLE Ratings', true], ['stars eq 5 or 1 eq 1', true], ['stars eq 5 or true', true], ['true', 1], ['false', 1], ['null', 1],
  ['1', true], ["'a'", 1], ['stars eq 5 or null', true],
]

// The design says that the message ends with the place, counted from 1 in the decoded text. It does not say which sign of a text that is not
// read is the place. Where the sign is plain (the first character of the word that is not read, the end of the text, the quote that opens
// a text that is never closed) the place is held exactly; everywhere else any place will do.
const EXACT_PLACE = new Set(['foo eq 5', 'Stars eq 5', 'stars eq', "note eq 'abc", '(stars eq 5', 'stars eq 5)', 'stars EQ 5', 'stars eq 5 stars eq 5', 'stars eq @', '', 'not not stars eq 5', "note eq '" + String.fromCodePoint(0xe9) + "' and foo eq 1",
  "note eq '" + ASTRAL + "' and foo eq 1", 'stars eq 5 and', 'stars eq 5 @', 'stars eq 5;', 'note eq ', 'stars eq 5 and foo eq 1'])
NOT_READ.push(['stars eq 5 and foo eq 1', 16])
// What stands where a comma or a closing parenthesis is wanted is the place, also when it is a text that holds a comma or a parenthesis: a text is a text.
// A group or a function that is not closed names the first thing that stands where the parenthesis was wanted, and the end of the text when nothing does.
const PLACES = [
  ['(stars eq 1 stars', 13], ["(stars eq 1 'x'", 13], ['(stars eq 1 ,', 13], ['(stars eq 1 (stars eq 2)', 13], ['((stars eq 1) or stars eq 2 stars', 29], ['stars eq 1 and (stars eq 1 stars', 28],
  ["contains(note 'a' 'b')", 15], ["contains(note ',' 'a')", 15], ["startswith(note ',' ',')", 17], ["endswith(note ',')", 15], ["contains(note ','  ',' )", 15],
  ["contains(note,'a' ')')", 19], ["contains(note,'a' ')' )", 19], ["startswith(note,'a' ')')", 21], ["endswith(note,'x' ')' ')')", 19],
]
for (const [text, place] of PLACES) {
  NOT_READ.push([text, place])
  EXACT_PLACE.add(text)
}
// a text that holds a ( is no opening of a function: the oracle reads another place for these, and any place will do
NOT_READ.push(["contains '(' note,'a')", true], ["startswith '(' note,'a')", true])
for (const entry of NOT_READ) if (!EXACT_PLACE.has(entry[0])) entry[1] = true

// The words that odata.py gives for some of the errors, with the place that they name (counted from 1 in the decoded text). The design asks for the place at the
// end of the message and for nothing else, so the words of the message are held only for these: the filter that is too long, a function that is closed by a
// text that holds a parenthesis, and a word that starts with a digit or a minus and is no number or date (the word is a value of the wrong kind when the
// other side is a column, and it is no column and no value when it starts with another sign). The oracle reads a place of its own for some of them.
const placed = (n) => ' (at character ' + n + ' of $filter)'
const valueOfKind = (kind) => 'This is not a value for a column of the kind ' + kind
const NO_VALUE = 'This is no column of Ratings, and no value'
const NO_COLUMN = 'A comparison has a column on one side and a value on the other: this is no column of Ratings'
const TOO_LONG = 'The filter is longer than 2000 characters'
export const MESSAGES = [
  ['stars eq 5' + ' '.repeat(1991), TOO_LONG + placed(2001)], ['stars eq 5' + ' '.repeat(2000), TOO_LONG + placed(2001)], ['stars eq 5' + ' '.repeat(9990), TOO_LONG + placed(2001)],
  ["contains(note,'" + 'é'.repeat(1984) + "')", TOO_LONG + placed(2001)], ['('.repeat(2001), TOO_LONG + placed(2001)],
  ["contains(note,'a' ')')", 'A ) is expected here' + placed(19)], ["contains(note,'a' ')' )", 'A ) is expected here' + placed(19)], ["startswith(note,'a' ')')", 'A ) is expected here' + placed(21)],
  ["endswith(note,'x' ')' ')')", 'A ) is expected here' + placed(19)], ["contains(note,'a' 'b')", 'A ) is expected here' + placed(19)], ["contains(note,'a' note)", 'A ) is expected here' + placed(19)],
  ['3x lt stars', valueOfKind('number') + placed(1)], ['5. lt stars', valueOfKind('number') + placed(1)], ['2024-13-45 lt rated', valueOfKind('date') + placed(1)], ['3x lt rated', valueOfKind('date') + placed(1)], ['3x eq active', valueOfKind('bool') + placed(1)],
  ['3x lt id', 'id is compared with a whole number, with no sign' + placed(1)], ['0x5 gt stars', valueOfKind('number') + placed(1)], ['1e3 ne weight', valueOfKind('number') + placed(1)], ['2024-02-30 le rated', valueOfKind('date') + placed(1)],
  ['-x lt stars', valueOfKind('number') + placed(1)], ['- lt stars', valueOfKind('number') + placed(1)], ['-x lt rated', valueOfKind('date') + placed(1)], ['-x eq active', valueOfKind('bool') + placed(1)], ['-5- lt stars', valueOfKind('number') + placed(1)], ['--5 ge weight', valueOfKind('number') + placed(1)],
  ['stars lt -x', valueOfKind('number') + placed(10)], ['stars lt 3x', valueOfKind('number') + placed(10)], ['rated lt 2024-13-45', valueOfKind('date') + placed(10)],
  ['3x lt foo', NO_COLUMN + placed(7)], ['-x lt foo', NO_COLUMN + placed(7)], ['5. eq foo', NO_COLUMN + placed(7)], ['2024-13-45 lt foo', NO_COLUMN + placed(15)], ['3 lt foo', NO_COLUMN + placed(6)],
  ['+5 lt stars', NO_VALUE + placed(1)], ['foo lt stars', NO_VALUE + placed(1)], ['.5 lt stars', NO_VALUE + placed(1)], ['x3 lt stars', NO_VALUE + placed(1)], ['_ lt stars', NO_VALUE + placed(1)], ['a.b eq stars', NO_VALUE + placed(1)], ['+ lt stars', NO_VALUE + placed(1)],
]

// ---------------------------------------------------------------- the check holds its two readings together
export function selfCheckFilters() {
  const tally = new Tally('the filters written by hand in filters.mjs and their reading in oracle.mjs')
  for (const [text, ids] of HAND) {
    const got = idsOfFilter(text)
    tally.case(text, got.error !== undefined ? ['oracle.mjs does not read it (place ' + got.error + ': ' + got.message + ')'] : same(got.ids, ids) ? [] : ['oracle.mjs lets ' + shown(got.ids) + ' through, filters.mjs says ' + shown(ids)])
  }
  for (const [text, place] of NOT_READ) {
    const got = idsOfFilter(text)
    tally.case(text, got.error === undefined ? ['oracle.mjs reads it, and lets ' + shown(got.ids) + ' through'] : place === true || place === got.error ? [] : ['oracle.mjs says the place ' + got.error + ' (' + got.message + '), filters.mjs says ' + place])
  }
  // the filters whose message is held: the oracle does not read them either (the place that it names may be another one)
  for (const [text] of MESSAGES) {
    const got = idsOfFilter(text)
    tally.case(text.length > 80 ? text.slice(0, 80) + '...' : text, got.error === undefined ? ['oracle.mjs reads it, and lets ' + shown(got.ids) + ' through'] : [])
  }
  tally.done()
}

// ---------------------------------------------------------------- every comparison against every literal
const LITERALS = {
  number: [['3', 3], ['3.5', 3.5], ['-1', -1], ['0', 0], ['2.0', 2], ['10', 10], ['99.5', 99.5]],
  text: [["'good'", 'good'], ["''", ''], ["'it''s good'", "it's good"], ["'a'", 'a'], ["'Apple'", 'Apple'], ["'apple'", 'apple']],
  date: [['2024-01-15', keptDate('2024-01-15')], ['2024-01-15T10:30:00Z', keptDate('2024-01-15T10:30:00Z')], ['2024-03-01', keptDate('2024-03-01')], ['2023-12-31T23:59:59.999', keptDate('2023-12-31T23:59:59.999')], ['2024-06-30T14:00:00+02:00', keptDate('2024-06-30T14:00:00+02:00')]],
  bool: [['true', 1], ['false', 0]],
  id: [['7', 7], ['0', 0], ['16', 16], ['17', 17], ['1', 1]],
}
const MATRIX_COLUMNS = [['stars', 'number'], ['weight', 'number'], ['note', 'text'], ['label', 'text'], ['active', 'bool'], ['rated', 'date'], ['id', 'id']]
// literals that are numbers, but that id does not take: id takes a whole number with no sign
LITERALS.badid = [['3.5', 3.5], ['-1', -1], ['2.0', 2], ['99.5', 99.5], ['-0', 0]]
const OPS = ['eq', 'ne', 'gt', 'ge', 'lt', 'le']
const MIRROR = { eq: 'eq', ne: 'ne', gt: 'lt', ge: 'le', lt: 'gt', le: 'ge' }

function matrixCases() {
  const cases = []
  const kinds = ['number', 'text', 'date', 'bool', 'null']
  for (const [column, kind] of MATRIX_COLUMNS) {
    const literalSets = kind === 'id' ? ['id', 'badid', 'text', 'date', 'bool', 'null'] : kinds
    for (const set of literalSets) {
      const lits = set === 'null' ? [['null', null]] : LITERALS[set]
      for (const [text, v] of lits) {
        for (const op of OPS) {
          const fits = set === 'null' || set === kind
          const opFits = !(set === 'bool' || set === 'null') || op === 'eq' || op === 'ne'
          const valid = fits && opFits
          for (const flipped of [false, true]) {
            const filter = flipped ? text + ' ' + MIRROR[op] + ' ' + column : column + ' ' + op + ' ' + text
            let ids = null
            if (valid) ids = ratingsRows.filter((row) => compare(row[column] ?? null, op, v)).map((row) => row.id)
            cases.push({ filter, ids })
          }
        }
      }
    }
  }
  return cases
}

// ---------------------------------------------------------------- the three functions against every column and every kind of literal
function functionCases() {
  const cases = []
  const texts = [["''", ''], ["'good'", 'good'], ["'o'", 'o'], ["'%'", '%'], ["'_'", '_'], ["'\\'", '\\'], ["'\"'", '"'], ["''''", "'"], ["'GOOD'", 'GOOD'], ["'it'", 'it'], ["'a b'", 'a b'], ["'--'", '--'], ["';'", ';'], ["'='", '=']]
  for (const name of ['contains', 'startswith', 'endswith']) {
    for (const column of ['note', 'label', 'mail', 'link', 'code']) {
      for (const [lit, v] of texts) {
        const ids = ratingsRows.filter((row) => textFunction(name, row[column] ?? null, v)).map((row) => row.id)
        cases.push({ filter: name + '(' + column + ',' + lit + ')', ids })
        cases.push({ filter: 'not ' + name + '(' + column + ',' + lit + ')', ids: ALL.filter((id) => !ids.includes(id)) })
      }
    }
    for (const column of ['stars', 'weight', 'active', 'rated', 'id']) cases.push({ filter: name + '(' + column + ",'a')", ids: null })
    for (const lit of ['5', '3.5', 'true', 'null', '2024-01-15', 'note', 'stars']) cases.push({ filter: name + '(note,' + lit + ')', ids: null })
  }
  return cases
}

// ---------------------------------------------------------------- random trees: written three ways, with the same answer
const POOL = {
  stars: ['number', [0, 1, 2, 3, 4, 5, 3.5, -1]], weight: ['number', [0.5, 2, 5, 7, 10, 99.5, 3]], note: ['text', ['good', 'Good', '', 'a', 'it', "it's good", 'great', 'x OR 1=1', 'b']],
  label: ['text', ['apple', 'Apple', 'cherry', 'Banana', '', 'b']], active: ['bool', [true, false]], rated: ['date', ['2024-01-15', '2024-01-15T10:30:00Z', '2024-03-01', '2024-02-29T08:00:00Z', '2023-12-31T23:59:59.999Z']],
  id: ['id', [1, 5, 8, 12, 16, 0, 17]], code: ['text', ['AB123', 'CD456', '', 'AB']], mail: ['text', ['a@x.org', '', '@']],
}
function randomAtom(rand) {
  const names = Object.keys(POOL)
  if (rand() < 0.25) {
    const column = ['note', 'label', 'mail', 'link', 'code'][Math.floor(rand() * 5)]
    const choices = ['', 'o', 'good', 'a', "'", '%', '_', 'Good', 'e', 'it']
    return { t: 'fn', name: ['contains', 'startswith', 'endswith'][Math.floor(rand() * 3)], col: column, text: choices[Math.floor(rand() * choices.length)] }
  }
  const column = names[Math.floor(rand() * names.length)]
  const [kind, values] = POOL[column]
  if (rand() < 0.12) return { t: 'cmp', col: column, op: rand() < 0.5 ? 'eq' : 'ne', lit: null }
  const value = values[Math.floor(rand() * values.length)]
  const ops = kind === 'bool' ? ['eq', 'ne'] : OPS
  const op = ops[Math.floor(rand() * ops.length)]
  let lit
  if (kind === 'text') lit = { v: value, text: "'" + value.replaceAll("'", "''") + "'" }
  else if (kind === 'date') lit = { v: keptDate(value), text: value }
  else if (kind === 'bool') lit = { v: value ? 1 : 0, text: String(value) }
  else lit = { v: value, text: String(value) }
  return { t: 'cmp', col: column, op, lit }
}
function randomTree(rand, depth) {
  if (depth === 0 || rand() < 0.3) return randomAtom(rand)
  const pick = rand()
  if (pick < 0.2) return { t: 'not', x: randomTree(rand, depth - 1) }
  return { t: pick < 0.6 ? 'and' : 'or', l: randomTree(rand, depth - 1), r: randomTree(rand, depth - 1) }
}

export default async function filters() {
  selfCheckFilters()
  await section('3 filters: $filter (15.6)', async () => {
    const run = makeRun(mainProject())
    const cases = []
    const add = (...cs) => cases.push(...cs)
    const get = (title, filter, expectation, extra = '', variant = 0) => ({ title: title + ' [' + (filter.length > 100 ? filter.slice(0, 100) + '...' : filter) + ']', method: 'GET', path: '/Ratings', query: '$filter=' + enc(filter, variant) + extra, expect: expectation })

    // ---- by hand
    HAND.forEach(([filter, ids], at) => add(get('hand', filter, listOf(ids), '', at)))
    NOT_READ.forEach(([filter, place], at) => add(get('not read', filter, { status: 400, place }, '', at)))
    // the words of the message, with its place, for the errors that hold them
    MESSAGES.forEach(([filter, message], at) => add(get('message', filter, { status: 400, message }, '', at)))
    // the same filter written with the signs of a query in other ways
    for (const query of ['$filter=stars+eq+5', '$filter=stars%20eq%205', '$filter=%73tars%20eq%205', '$filter=stars%20%65q%205', '%24filter=stars%20eq%205', '$filter=stars%20eq%20%35', '&$filter=stars%20eq%205&', '$filter=stars%2520eq%205']) {
      add({ title: 'a filter written with the signs of a query: ' + query, method: 'GET', path: '/Ratings', query, expect: query.includes('%2520') ? { status: 400 } : listOf([2, 7, 13]) })
    }

    // ---- the limits
    const five = [2, 7, 13]
    const pad = (n) => 'stars eq 5' + ' '.repeat(n - 10)
    add(get('2000 characters', pad(2000), listOf(five)))
    add(get('2001 characters', pad(2001), { status: 400, place: true }))
    add({ title: 'a filter of 1010 characters that is 3010 characters in the query', method: 'GET', path: '/Ratings', query: '$filter=' + '%20'.repeat(1000) + 'stars%20eq%205', expect: listOf(five) })
    add({ title: 'a filter of 2000 characters that is 6000 characters in the query', method: 'GET', path: '/Ratings', query: '$filter=' + '%20'.repeat(1990) + 'stars%20eq%205', expect: listOf(five) })
    add({ title: 'a filter of 2001 characters that is 6003 characters in the query', method: 'GET', path: '/Ratings', query: '$filter=' + '%20'.repeat(1991) + 'stars%20eq%205', expect: { status: 400, place: true } })
    const e = 'é'
    const containsOf = (count) => "contains(note,'" + e.repeat(count) + "')"
    add(get('1500 characters that are 2983 bytes', containsOf(1483), listOf([])))
    add(get('2000 characters that are 3983 bytes', containsOf(1983), listOf([])))
    add(get('2001 characters that are 3985 bytes', containsOf(1984), { status: 400, place: true }))
    add(get('2000 characters of the astral kind and the small kind', "contains(note,'" + ASTRAL.repeat(1983) + "')", listOf([])))
    add(get('2001 characters of the astral kind', "contains(note,'" + ASTRAL.repeat(1984) + "')", { status: 400, place: true }))
    const chain = (count, op = ' or ') => Array.from({ length: count }, () => 'stars eq 5').join(op)
    add(get('50 comparisons', chain(50), listOf(five)))
    add(get('51 comparisons', chain(51), { status: 400, place: true }))
    add(get('50 comparisons with and', chain(50, ' and '), listOf(five)))
    add(get('51 comparisons with and', chain(51, ' and '), { status: 400, place: true }))
    add(get('25 comparisons and 25 functions (a function is one)', chain(25) + ' or ' + Array.from({ length: 25 }, () => "contains(note,'good')").join(' or '), listOf([1, 2, 7, 13, 15])))
    add(get('26 comparisons and 25 functions', chain(26) + ' or ' + Array.from({ length: 25 }, () => "contains(note,'good')").join(' or '), { status: 400, place: true }))
    add(get('25 comparisons and 26 functions', chain(25) + ' or ' + Array.from({ length: 26 }, () => "contains(note,'good')").join(' or '), { status: 400, place: true }))
    add(get('50 functions', Array.from({ length: 50 }, () => "contains(note,'good')").join(' or '), listOf([1, 15])))
    add(get('51 functions', Array.from({ length: 51 }, () => "contains(note,'good')").join(' or '), { status: 400, place: true }))
    add(get('50 groups of one comparison each (parentheses are no comparisons, and they do not pile up)', Array.from({ length: 50 }, () => '(stars eq 5)').join(' or '), listOf(five)))
    add(get('51 groups of one comparison each', Array.from({ length: 51 }, () => '(stars eq 5)').join(' or '), { status: 400, place: true }))
    const nest = (depth, inner = 'stars eq 5') => '('.repeat(depth) + inner + ')'.repeat(depth)
    add(get('10 levels of parentheses', nest(10), listOf(five)))
    add(get('11 levels of parentheses', nest(11), { status: 400, place: true }))
    add(get('10 levels of parentheses round a function (the parentheses of a function do not count)', nest(10, "contains(note,'a')"), listOf([2, 3, 6, 7, 8])))
    add(get('11 levels of parentheses round a function', nest(11, "contains(note,'a')"), { status: 400, place: true }))
    add(get('5000 levels of parentheses', nest(5000), { status: 400, place: true }))
    add(get('10 levels of parentheses, two groups side by side at the deepest', '(((((((((' + '(stars eq 5) or (stars eq 1)' + ')))))))))', listOf([2, 6, 7, 11, 13, 15])))
    add(get('10 levels of not and parentheses', 'not (not (not (not (not (not (not (not (not (stars eq 5)))))))))', listOf(without(2, 7, 13))))
    add(get('a filter of the words not, 5000 times', 'not '.repeat(5000) + 'stars eq 5', { status: 400, place: true }))

    // ---- every comparison against every kind of literal, and the three functions against every kind of column
    for (const { filter, ids } of matrixCases()) add({ title: 'matrix [' + filter + ']', method: 'GET', path: '/Ratings', query: '$filter=' + enc(filter, filter.length), expect: ids === null ? { status: 400, place: true } : listOf(ids) })
    for (const { filter, ids } of functionCases()) add({ title: 'function [' + filter + ']', method: 'GET', path: '/Ratings', query: '$filter=' + enc(filter, filter.length), expect: ids === null ? { status: 400, place: true } : listOf(ids) })

    // ---- trees that are made by chance: the same answer written with the fewest parentheses, with all of them, and with the literal on the left
    const rand = mulberry(20240115)
    for (let at = 0; at < 130; at++) {
      const tree = randomTree(rand, 1 + (at % 3))
      const ids = ratingsRows.filter((row) => evaluate(tree, row)).map((row) => row.id)
      const forms = [['the fewest parentheses', render(tree)], ['all the parentheses', render(tree, { full: true })], ['the literal on the left', render(tree, { flip: () => true })]]
      for (const [what, filter] of forms) add({ title: 'tree ' + at + ', ' + what + ' [' + (filter.length > 160 ? filter.slice(0, 160) + '...' : filter) + ']', method: 'GET', path: '/Ratings', query: '$filter=' + enc(filter, at), expect: listOf(ids) })
    }

    // ---- with the other options
    add(get('filter and orderby and top', 'stars gt 3', listOf([1, 13]), '&$orderby=weight%20desc&$top=2'))
    add(get('filter and count and skip and top', 'stars gt 3', listOf([4, 7], { count: 6 }), '&$count=true&$skip=2&$top=2'))
    add(get('filter and select', 'stars gt 4', { status: 200, json: { '@odata.context': '$metadata#Ratings', value: [2, 7, 13].map((id) => ({ id, note: ratingsRows[id - 1].note })) }, noCount: true, nextLink: null }, '&$select=note'))
    add(get('a filter that no row meets, with the count', 'stars eq 99', listOf([], { count: 0 }), '&$count=true'))
    add(get('filter and skiptoken', 'stars gt 3', listOf([7, 10, 13]), '&$skiptoken=3'))
    add(get('filter, orderby by a column that has nulls, and skip', 'active ne true', listOf([4, 7, 12, 15, 16, 2, 6, 9, 11, 14].slice(3, 8)), '&$orderby=active&$skip=3&$top=5'))

    const { done } = runCases('filters', run, cases)
    quiet('filters', done)
  })
}
