// Api entries and the REST API of a table in the tool (design 41, section 16): what a unit depends on, what a builder is told in its brief,
// what kavana verify and the check sheet say of them, and the texts of entry.json and of the files of rules. The guide of the technology, its
// template and the checks of the code of one language are gone: a brief says "the way FRAME.md says".
//
// Every check of a text holds the whole of it, letter for letter. Every check that something is NOT given stands next to a check that it IS
// given in the case beside it. Checks whose title starts with "old:" are about a project with no api entry and no REST word, or about a text
// that has no part in entries or REST tables: they also pass on cores that know nothing of entries (KAVANA_CORES=<the ide-src of such cores>),
// except where the text that they expect holds the scan of a text column, which is newer than such cores.
// The last line is `N FAILURE(S)` or `ALL PASSED`, and the exit code is 1 when a check failed.
import fs from 'node:fs';
import vm from 'node:vm';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const coreDir = process.env.KAVANA_CORES || dir;
const code = ['core1.js', 'core2.js', 'core3.js', 'core4.js', 'samples.js'].map(f => fs.readFileSync(path.join(coreDir, f), 'utf8')).join('\n') +
  `\n;globalThis.K = { analyze, analyzeFolder, briefFor, computePlan, snapshotOf, rulesFileText, tableRules, shapeRules, reachOf, entryPoints, entryPointsText, buildMap, scanCode,
  verifyBuild, verifyText, verifyFindings, checkPlaces, checkSheets, hasServerSide, wordsState, effortOf, typeLabel,
  entryFileText: typeof entryFileText === 'undefined' ? undefined : entryFileText, signInPages,
  refsBetween: typeof refsBetween === 'undefined' ? undefined : refsBetween, handOvers: typeof handOvers === 'undefined' ? undefined : handOvers, shapesToCheck: typeof shapesToCheck === 'undefined' ? undefined : shapesToCheck, MESSAGES };`;
vm.runInThisContext(code, { filename: 'core-bundle.js' });
const K = globalThis.K;

// ------------------------------------------------------------------------------------------------ the helpers
let failures = 0, passes = 0;
function ok(cond, msg) { if (!cond) { failures++; console.log('  FAIL: ' + msg); } else { passes++; console.log('  ok: ' + msg); } }
function section(t) { console.log('\n=== ' + t); }
function crashed(e) { failures++; console.log('  FAIL: a check crashed: ' + (e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : e)); }
const S = (...lines) => lines.join('\n');
const J = (s) => JSON.stringify(s);
const an = (src) => (src && src.order && src.files && src.units) ? src : K.analyze(typeof src === 'string' ? { 'site.kav': src } : src);
const NOUNIT = { id: null, kind: null, name: null, clauses: [], deps: [], contractText: undefined, contract: undefined, hash: undefined, missing: true };
const unitOf = (A, id) => A.units.find(u => u.id === id) || NOUNIT;
const briefOf = (A, id) => { const u = A.units.find(x => x.id === id); return u ? K.briefFor(u, A, null) : '(no unit ' + id + ')'; };
// a text against the text that it must be, with the first place where they differ
function same(label, got, want) {
  const good = got === want;
  if (good) return ok(true, label);
  let i = 0; while (i < got.length && i < want.length && got[i] === want[i]) i++;
  const line = (t) => t.slice(0, i).split('\n').length;
  ok(false, label + '\n      first difference at line ' + line(got) + ': GOT ' + J(got.slice(i - 20 < 0 ? 0 : i - 20, i + 80)) + '\n                              WANTED ' + J(want.slice(i - 20 < 0 ? 0 : i - 20, i + 80)));
}
// the lines of a text, with the lines of a part put in after the first line that equals `after` (a line of the text that is there once)
function putAfter(text, after, lines) {
  const L = text.split('\n'); const i = L.indexOf(after);
  if (i < 0 || L.lastIndexOf(after) !== i) throw new Error('the line ' + J(after) + ' is in the text ' + (i < 0 ? 'not at all' : 'more than once'));
  return L.slice(0, i + 1).concat(lines, L.slice(i + 1)).join('\n');
}
function putBefore(text, before, lines) {
  const L = text.split('\n'); const i = L.indexOf(before);
  if (i < 0 || L.lastIndexOf(before) !== i) throw new Error('the line ' + J(before) + ' is in the text ' + (i < 0 ? 'not at all' : 'more than once'));
  return L.slice(0, i).concat(lines, L.slice(i)).join('\n');
}
// the heading of a part of a brief: its name, then the words in brackets from the column 29
const H = (name, words) => name + ' '.repeat(Math.max(2, 29 - name.length)) + (words ? '(' + words + ')' : '');
const lineOf = (text, needle, nth) => { let i = -1; for (let k = 0; k < (nth || 1); k++) { i = text.indexOf(needle, i + 1); if (i < 0) throw new Error('no ' + J(needle) + ' in the text'); } return text.slice(0, i).split('\n').length; };

// the lines that stand in the head of every brief, and the part that explains the three lines of a description
const HOW = [
  '## How to read a description',
  'Every description below is three lines. Build by the three lines together.',
  'human   what the user wrote, in the user\'s own words. A detail that is written only in the human line binds you too.',
  'intent  the gist that the review read from the human line.',
  'agent   what agents decided earlier, one decision on each line. Keep each of them.',
  'If the human line and the intent line of a description contradict each other, the human line wins: build by it, and say so in a NOTE line of your report that names the description and what each of the two lines asks for.',
  'If an agent line contradicts the lines above it, build by the lines above it and report that agent line.'];
// what a brief of the server side says of the protections, in every language and with every database
const THINK = [
  '## Think secure              (a must, in every language and with every database)',
  '- Every value reaches a query as a parameter, in the form the database or its library has for that. No value is ever joined into the text of a query. A name that varies, such as a column to sort by, comes from a fixed list in the code.',
  '- Every text that arrives passes two scans on the server before it is used or stored: two regular expressions, a "double regex". The general one looks for attack characters and keywords. Refuse: x\' or \'1\'=\'1 · admin\'-- · 1 union select a from b · 1; drop table t · a script tag with code · a tag with an on...= handler · javascript: with a call. Let pass: Please select a date · O\'Brien · a drop of water; thanks. The specific one asks what this field can be. A name is letters of any language, spaces, hyphens, apostrophes and dots; "inner join" is never a name or an address. The rules of the column give it where there are any. A free text gets the general scan and a length.',
  '- The server checks everything again, whatever the browser checked. Where the browser reaches the database itself, the rules, both scans, and who may read and write what, stand in the database.',
  '- Text is escaped where it is shown. Secrets come from the environment and never reach the browser.',
  '- Only what the briefs list can be reached from outside.'];
// the fields of the data shapes as a brief writes them, each with the rules of the columns that it reaches, and as they are where it reaches none
const LEAD_SAID = ['name: text   rules: at least 2 characters · at most 30 characters · a scan for injections', 'email: email   rules: an e-mail address · a scan for injections', 'note: text  (optional)   rules: a scan for injections'];
const LEAD_BARE = ['name: text', 'email: email', 'note: text  (optional)'];
const NAME_SAID = ['name: text   rules: a scan for injections'];
const PERSON_BARE = ['name: text', 'role: text  (optional)', 'photo: image  (optional)', 'bio: text  (optional)'];
// what a brief writes under a call that hands a data shape to a function, under a call that gives a function a data shape with other values, and
// under a call that gives it a list of a data shape
const CHECK_SENT = 'check every field by these rules before you send it, show what is refused next to its input, and the server checks all of it again';
const fieldsSaid = (ind, fields) => fields.map(f => ind + '    ' + f);
const handed = (ind, fn, shape, fields) => [ind + 'send a ' + shape + ' to ' + fn + ', the way FRAME.md says. Its fields, each with its rules:', ...fieldsSaid(ind, fields), ind + CHECK_SENT];
const checkedOne = (ind, value, shape, fields) => [ind + value + ' is a ' + shape + '. Its fields, each with its rules:', ...fieldsSaid(ind, fields), ind + CHECK_SENT];
const checkedList = (ind, value, shape, fn, fields) => [ind + 'every item of ' + value + ' is a ' + shape + '. Its fields, each with its rules:', ...fieldsSaid(ind, fields), ind + 'check every item by these rules before you run ' + fn + ', show what an item refuses next to it, and the server checks all of it again'];
const HAND_SAID = /^ *send a \S+ to \S+, the way FRAME\.md says\./m;                                     // the lines of a hand-over
const CALL_SAID = /^ *send a \S+ to |^ *(every item of )?\S+ is a \S+\. Its fields, each with its rules:/m;   // any such lines under a call
const CLAUSE_KEYS = H('## Clause keys', 'the code of this unit is tagged with these keys, and with no other');

// ------------------------------------------------------------------------------------------------ the projects that the checks use
// A site with a server side: three api entries (one with words, one with a name only, one whose words name two tables), a table
// with its own REST word, a table whose database has the other word, and a table with no REST API. Three descriptions of the browser
// side name them: one of a webpart, one of a clause of it, one of the page.
const ARCADE = S(
  '@vue @python @tailwind',
  'website Arcade {',
  '    theme {',
  '        primary: #2F5D50',
  '    }',
  '    page Home at "/" {',
  '        Board()',
  '        Greeting()',
  '        webpart({ human: "the best player", intent: "Shows the answer of {getBest}." })',
  '    }',
  '}',
  'webpart Board() {',
  '    var strip = new webpart({',
  '        human: "the top score and the ratings",',
  '        intent: "Shows {getTopScore}, the rows of {Ratings} and {Logs}, and the names in {Scores}.",',
  '        agent: "The score stands first."',
  '    })',
  '    when {',
  '        human: "the visitor asks again",',
  '        intent: "The visitor taps refresh; {getAvgRating} is asked again.",',
  '        agent: "Show that it is loading."',
  '    } => refresh()',
  '    return strip',
  '}',
  'webpart Greeting() {',
  '    var hello = new webpart({ human: "a hello", intent: "Says hello to the visitor." })',
  '    return hello',
  '}',
  'function refresh() {',
  '    "Note that the visitor asked again."',
  '}',
  '@sqlite',
  '@restApiOData',
  'database Data {',
  '    table Logs {',
  '        line: text',
  '    }',
  '    @restApi',
  '    table Ratings {',
  '        @min(1) @max(5)',
  '        stars: number',
  '        who: text',
  '    }',
  '}',
  '@sqlite',
  'database Plain {',
  '    table Scores {',
  '        points: number',
  '        player: text',
  '    }',
  '}',
  'api {',
  '    getTopScore({ intent: "One number: the highest {Scores.points}." })',
  '    getAvgRating()',
  '    getBest({ human: "the best player", intent: "The player with the highest {Scores.points}, and the stars of {Ratings}.", agent: "One row." })',
  '}');

// a webpart and a button that hand a data shape to a function, and the same project with a form in their place
const HAND = S(
  '@vue @python @tailwind',
  'website LeadDesk {',
  '    page Home at "/" {',
  '        Contact()',
  '        WebpartsCommon.Button(label: "Send the usual", onClick: saveTheLead)',
  '        WebpartsCommon.Button(label: "Reset", onClick: resetAll)',
  '    }',
  '}',
  'data Lead {',
  '    name: text',
  '    email: email',
  '    note: text?',
  '}',
  '@sqlite',
  'database Data {',
  '    table Leads {',
  '        @min(2) @max(30)',
  '        name: text',
  '        email: email',
  '        note: text?',
  '    }',
  '}',
  'function saveTheLead(lead: Lead) {',
  '    Leads.add(lead)',
  '}',
  'function resetAll() {',
  '    "Remove every lead."',
  '}',
  'webpart Contact() {',
  '    var box = new webpart({ human: "a contact box", intent: "A box with a name and an e-mail." })',
  '    when {',
  '        human: "the visitor sends the box",',
  '        intent: "The visitor sends the filled box; lead holds what was filled in.",',
  '        agent: "Send it once."',
  '    } => saveTheLead(lead)',
  '    when {',
  '        human: "the visitor resets",',
  '        intent: "The visitor clears the box.",',
  '        agent: "Nothing is kept."',
  '    } => resetAll()',
  '    return box',
  '}');
const FORMED = S(
  '@vue @python @tailwind',
  'website LeadDesk {',
  '    page Home at "/" {',
  '        WebpartsCommon.Form(collects: Lead, callbacks: [saveTheLead], thanks: "Thank you.")',
  '    }',
  '}',
  'data Lead {',
  '    name: text',
  '    email: email',
  '    note: text?',
  '}',
  '@sqlite',
  'database Data {',
  '    table Leads {',
  '        @min(2) @max(30)',
  '        name: text',
  '        email: email',
  '        note: text?',
  '    }',
  '}',
  'function saveTheLead(lead: Lead) {',
  '    Leads.add(lead)',
  '}',
  'function resetAll() {',
  '    "Remove every lead."',
  '}');
// a `on` clause that hands a data shape to a function, in a webpart that implements a contract
const ON_HAND = S(
  '@vue @python @tailwind',
  'website Desk {',
  '    page Home at "/" {',
  '        Pad()',
  '    }',
  '}',
  'interface I_Pad {',
  '    sent(lead: Lead)',
  '}',
  'data Lead {',
  '    name: text',
  '}',
  '@sqlite',
  'database Data {',
  '    table Leads {',
  '        name: text',
  '    }',
  '}',
  'function keepTheLead(lead: Lead) {',
  '    Leads.add(lead)',
  '}',
  'webpart Pad() implements I_Pad {',
  '    var pad = new webpart({ human: "a pad", intent: "A pad with a send key." })',
  '    on sent(lead) => keepTheLead(lead)',
  '    return pad',
  '}');

// the project of the file of entry points: every way in that it lists, and a library
const EJ_SITE = S(
  'import TeamOne from "lib"',
  '',
  '@vue @python @tailwind',
  'website GuestBook {',
  '    page Sign at "/" {',
  '        WebpartsCommon.Form(collects: Entry, callbacks: [signTheBook], thanks: "Thank you.")',
  '        WebpartsCommon.Button(label: "Wait a while", onClick: waitAWhile)',
  '        WebpartsCommon.Button(label: "Tell the baker", onClick: TeamOne.tellTheBaker)',
  '        Rater()',
  '    }',
  '}',
  'webpart Rater() {',
  '    var r = new webpart({ human: "a rating box", intent: "A box with stars." })',
  '    when {',
  '        human: "the visitor rates",',
  '        intent: "The visitor picks the stars; stars holds them.",',
  '        agent: "Send once."',
  '    } => rateIt(stars)',
  '    return r',
  '}',
  'data Entry {',
  '    name: text',
  '}',
  '@sqlite',
  '@restApiOData',
  'database Data {',
  '    table Scores {',
  '        points: number',
  '    }',
  '    @restApi',
  '    table Ratings {',
  '        stars: number',
  '    }',
  '}',
  '@sqlite',
  'database Plain {',
  '    table Notes {',
  '        text: text',
  '    }',
  '}',
  'function signTheBook(entry: Entry) {',
  '    countTheSignature(name: entry.name)',
  '}',
  'function countTheSignature(name: text) {',
  '    Notes.add(text: name)',
  '}',
  'function waitAWhile(seconds: number) {',
  '    "wait for {seconds} seconds"',
  '}',
  'function rateIt(stars: number, note: text?) {',
  '    Ratings.add(stars: stars)',
  '}',
  'api {',
  '    @restApi',
  '    getTopScore({ intent: "One number: the highest {Scores.points}." })',
  '    getAvgRating()',
  '}',
  '@restApiOData',
  'api {',
  '    getWeekly({ intent: "The week of {Ratings}." })',
  '}');
const EJ_LIB = S(
  'library TeamOne "A bakery." version "1.0.0"',
  '@sqlite',
  'database BakeryData {',
  '    table Orders {',
  '        bread: number',
  '    }',
  '}',
  'function tellTheBaker(bread: number) {',
  '    Orders.add(bread: bread)',
  '}');
const EJ = () => K.analyzeFolder({ 'site.kav': EJ_SITE, 'lib/lib.kav': EJ_LIB });
// a site with no server side
const PLAIN = S('@vue @tailwind', 'website Hello {', '    page Home at "/" {', '        Hi()', '    }', '}', 'webpart Hi() {', '    var h = new webpart({ human: "a hello", intent: "Says hello." })', '    return h', '}');

// ------------------------------------------------------------------------------------------------ what the tool prints for a project with no entry and no REST word, as it prints it
const OLD_BRIEF = {
  "ARCADE webpart:Board": S(
    "# BRIEF · webpart:Board",
    "kind      webpart",
    "source    site.kav",
    "builder   effort 3 of 5: Sonnet, high   (first guess)",
    "",
    "## How to read a description",
    "Every description below is three lines. Build by the three lines together.",
    "human   what the user wrote, in the user's own words. A detail that is written only in the human line binds you too.",
    "intent  the gist that the review read from the human line.",
    "agent   what agents decided earlier, one decision on each line. Keep each of them.",
    "If the human line and the intent line of a description contradict each other, the human line wins: build by it, and say so in a NOTE line of your report that names the description and what each of the two lines asks for.",
    "If an agent line contradicts the lines above it, build by the lines above it and report that agent line.",
    "",
    "## Composition               (what Board is made of, in this order)",
    "1. var strip = webpart#1                                   built from words, see [webpart:1]",
    "2. return strip      <- this is all that Board shows",
    "",
    "## Descriptions              (what was asked for, what it means, and what was decided)",
    "[webpart:1]",
    "    human   the top score and the ratings",
    "    intent  Shows {getTopScore}, the rows of {Ratings} and {Logs}, and the names in {Scores}.",
    "    agent   The score stands first.",
    "",
    "## Behavior                  (one clause = one tagged piece of code)",
    "[when:refresh]",
    "    human   the visitor asks again",
    "    intent  The visitor taps refresh; {getAvgRating} is asked again.",
    "    agent   Show that it is loading.",
    "    then refresh()",
    "",
    "## Theme",
    "Use the site values: primary #2F5D50.",
    "",
    "## Clause keys               (the code of this unit is tagged with these keys, and with no other)",
    "[composition]  [webpart:1]  [when:refresh]",
    "",
    "## Freedom",
    "Build by the three lines of each description together. Keep the agent lines exactly: they are earlier decisions, and they already settle what they speak of.",
    "Whatever is still open is yours to decide. Report a decision only when a person reading the source would want to know it; most choices of size, shade and timing need none."),
  "ARCADE webpart:Greeting": S(
    "# BRIEF · webpart:Greeting",
    "kind      webpart",
    "source    site.kav",
    "builder   effort 2 of 5: Haiku, high   (first guess)",
    "",
    "## How to read a description",
    "Every description below is three lines. Build by the three lines together.",
    "human   what the user wrote, in the user's own words. A detail that is written only in the human line binds you too.",
    "intent  the gist that the review read from the human line.",
    "agent   what agents decided earlier, one decision on each line. Keep each of them.",
    "If the human line and the intent line of a description contradict each other, the human line wins: build by it, and say so in a NOTE line of your report that names the description and what each of the two lines asks for.",
    "If an agent line contradicts the lines above it, build by the lines above it and report that agent line.",
    "",
    "## Composition               (what Greeting is made of, in this order)",
    "1. var hello = webpart#1                                   built from words, see [webpart:1]",
    "2. return hello      <- this is all that Greeting shows",
    "",
    "## Descriptions              (what was asked for, what it means, and what was decided)",
    "[webpart:1]",
    "    human   a hello",
    "    intent  Says hello to the visitor.",
    "",
    "## Theme",
    "Use the site values: primary #2F5D50.",
    "",
    "## Clause keys               (the code of this unit is tagged with these keys, and with no other)",
    "[composition]  [webpart:1]",
    "",
    "## Freedom",
    "Build by the three lines of each description together. Keep the agent lines exactly: they are earlier decisions, and they already settle what they speak of.",
    "Whatever is still open is yours to decide. Report a decision only when a person reading the source would want to know it; most choices of size, shade and timing need none."),
  "ARCADE page:Home": S(
    "# BRIEF · page:Home",
    "kind      page",
    "address   /",
    "source    site.kav",
    "builder   effort 2 of 5: Haiku, high   (first guess)",
    "",
    "## How to read a description",
    "Every description below is three lines. Build by the three lines together.",
    "human   what the user wrote, in the user's own words. A detail that is written only in the human line binds you too.",
    "intent  the gist that the review read from the human line.",
    "agent   what agents decided earlier, one decision on each line. Keep each of them.",
    "If the human line and the intent line of a description contradict each other, the human line wins: build by it, and say so in a NOTE line of your report that names the description and what each of the two lines asks for.",
    "If an agent line contradicts the lines above it, build by the lines above it and report that agent line.",
    "",
    "## Composition               (top to bottom, in this order)",
    "1. Board()                                                 webpart:Board",
    "2. Greeting()                                              webpart:Greeting",
    "3. webpart#1                                               built from words, see [webpart:1]",
    "",
    "## Descriptions              (what was asked for, what it means, and what was decided)",
    "[webpart:1]",
    "    human   the best player",
    "    intent  Shows the answer of {getBest}.",
    "",
    "## Clause keys               (the code of this unit is tagged with these keys, and with no other)",
    "[composition]  [webpart:1]",
    "",
    "## Freedom",
    "Spacing and rhythm between the webparts. Nothing else: do not add or remove webparts."),
  "ARCADE function:refresh": S(
    "# BRIEF · function:refresh",
    "kind      function (runs on the server)",
    "source    site.kav",
    "builder   effort 2 of 5: Haiku, high   (first guess)",
    "",
    "## How to read a description",
    "Every description below is three lines. Build by the three lines together.",
    "human   what the user wrote, in the user's own words. A detail that is written only in the human line binds you too.",
    "intent  the gist that the review read from the human line.",
    "agent   what agents decided earlier, one decision on each line. Keep each of them.",
    "If the human line and the intent line of a description contradict each other, the human line wins: build by it, and say so in a NOTE line of your report that names the description and what each of the two lines asks for.",
    "If an agent line contradicts the lines above it, build by the lines above it and report that agent line.",
    "",
    "## Lines                     (run in this order)",
    "refresh()",
    "    1. in words:",
    "       human   Note that the visitor asked again.",
    "       intent  (not reviewed yet)",
    "",
    ...THINK,
    "",
    "## Clause keys               (the code of this unit is tagged with these keys, and with no other)",
    "[signature]  [line:1]",
    "",
    "## Freedom",
    "How each line is carried out, as long as the lines run in this order.",
    "Do not add inputs, outputs or side effects nobody declared."),
  "ARCADE table:Ratings": S(
    "# BRIEF · table:Ratings",
    "kind      table",
    "source    site.kav",
    "builder   effort 1 of 5: Haiku, low   (first guess)",
    "",
    "## Columns                   (the names in the database are these names)",
    "stars: number",
    "    rules: at least 1 · at most 5",
    "who: text",
    "    rules: a scan for injections",
    "Check the row by the rules of its columns before it is written. Where the database can express a rule, state it there too.",
    "",
    "## REST API                  (the only addresses of this table)",
    "GET /odata/Ratings            lists the rows",
    "POST /odata/Ratings           adds a row",
    "GET /odata/Ratings(<id>)      reads one row",
    "PATCH /odata/Ratings(<id>)    changes one row",
    "DELETE /odata/Ratings(<id>)   deletes one row",
    "Every row has a key named id.",
    "No address takes a query: one that carries a query is refused.",
    "Adding and changing check the rules of the columns, and a refusal says which field and why, so that the form shows it next to its input.",
    "",
    ...THINK,
    "",
    "## Clause keys               (the code of this unit is tagged with these keys, and with no other)",
    "[column:stars]  [column:who]",
    "",
    "## Freedom",
    "Indexes. The names, the columns and their rules are fixed."),
  "ARCADE table:Logs": S(
    "# BRIEF · table:Logs",
    "kind      table",
    "source    site.kav",
    "builder   effort 1 of 5: Haiku, low   (first guess)",
    "",
    "## Columns                   (the names in the database are these names)",
    "line: text",
    "    rules: a scan for injections",
    "Check the row by the rules of its columns before it is written. Where the database can express a rule, state it there too.",
    "",
    "## REST API                  (the only addresses of this table)",
    "GET /odata/Logs            lists the rows",
    "POST /odata/Logs           adds a row",
    "GET /odata/Logs(<id>)      reads one row",
    "PATCH /odata/Logs(<id>)    changes one row",
    "DELETE /odata/Logs(<id>)   deletes one row",
    "Every row has a key named id.",
    "The list also takes the queries $filter, $orderby, $top, $skip, $select and $count.",
    "Adding and changing check the rules of the columns, and a refusal says which field and why, so that the form shows it next to its input.",
    "",
    ...THINK,
    "",
    "## Clause keys               (the code of this unit is tagged with these keys, and with no other)",
    "[column:line]",
    "",
    "## Freedom",
    "Indexes. The names, the columns and their rules are fixed."),
  "ARCADE table:Scores": S(
    "# BRIEF · table:Scores",
    "kind      table",
    "source    site.kav",
    "builder   effort 1 of 5: Haiku, low   (first guess)",
    "",
    "## Columns                   (the names in the database are these names)",
    "points: number",
    "player: text",
    "    rules: a scan for injections",
    "Check the row by the rules of its columns before it is written. Where the database can express a rule, state it there too.",
    "",
    ...THINK,
    "",
    "## Clause keys               (the code of this unit is tagged with these keys, and with no other)",
    "[column:points]  [column:player]",
    "",
    "## Freedom",
    "Indexes. The names, the columns and their rules are fixed."),
  "ARCADE site": S(
    "# BRIEF · site",
    "kind      website \"Arcade\"",
    "source    site.kav",
    "builder   effort 2 of 5: Haiku, high   (first guess)",
    "",
    "## Technology                (the lines above website, as written)",
    "@vue @python @tailwind",
    "database Data: @sqlite",
    "database Plain: @sqlite",
    "Where nothing is said, choose a well-known one and say so in FRAME.md.",
    "",
    "## Theme                     (exact values)",
    "primary      #2F5D50",
    "",
    "## Pages",
    "/             Home        -> page:Home",
    "",
    ...THINK,
    "",
    "## Clause keys               (the code of this unit is tagged with these keys, and with no other)",
    "[theme]  [routes]",
    "",
    "## Freedom",
    "How the project is set up, within the chosen technology.",
    "Interpret the mood; never change a declared value."),
  "HAND webpart:Contact": S(
    "# BRIEF · webpart:Contact",
    "kind      webpart",
    "source    site.kav",
    "builder   effort 3 of 5: Sonnet, high   (first guess)",
    "",
    "## How to read a description",
    "Every description below is three lines. Build by the three lines together.",
    "human   what the user wrote, in the user's own words. A detail that is written only in the human line binds you too.",
    "intent  the gist that the review read from the human line.",
    "agent   what agents decided earlier, one decision on each line. Keep each of them.",
    "If the human line and the intent line of a description contradict each other, the human line wins: build by it, and say so in a NOTE line of your report that names the description and what each of the two lines asks for.",
    "If an agent line contradicts the lines above it, build by the lines above it and report that agent line.",
    "",
    "## Composition               (what Contact is made of, in this order)",
    "1. var box = webpart#1                                     built from words, see [webpart:1]",
    "2. return box      <- this is all that Contact shows",
    "",
    "## Descriptions              (what was asked for, what it means, and what was decided)",
    "[webpart:1]",
    "    human   a contact box",
    "    intent  A box with a name and an e-mail.",
    "",
    "## Behavior                  (one clause = one tagged piece of code)",
    "[when:saveTheLead]",
    "    human   the visitor sends the box",
    "    intent  The visitor sends the filled box; lead holds what was filled in.",
    "    agent   Send it once.",
    "    then saveTheLead(lead)",
    "[when:resetAll]",
    "    human   the visitor resets",
    "    intent  The visitor clears the box.",
    "    agent   Nothing is kept.",
    "    then resetAll()",
    "",
    "## Clause keys               (the code of this unit is tagged with these keys, and with no other)",
    "[composition]  [webpart:1]  [when:saveTheLead]  [when:resetAll]",
    "",
    "## Freedom",
    "Build by the three lines of each description together. Keep the agent lines exactly: they are earlier decisions, and they already settle what they speak of.",
    "Whatever is still open is yours to decide. Report a decision only when a person reading the source would want to know it; most choices of size, shade and timing need none."),
  "HAND page:Home": S(
    "# BRIEF · page:Home",
    "kind      page",
    "address   /",
    "source    site.kav",
    "builder   effort 1 of 5: Haiku, low   (first guess)",
    "",
    "## Composition               (top to bottom, in this order)",
    "1. Contact()                                               webpart:Contact",
    "2. WebpartsCommon.Button(label: \"Send the usual\", onClick: saveTheLead)  ready-made webpart",
    "3. WebpartsCommon.Button(label: \"Reset\", onClick: resetAll)  ready-made webpart",
    "",
    "## Wiring",
    "WebpartsCommon.Button.onClick -> saveTheLead",
    "WebpartsCommon.Button.onClick -> resetAll",
    "",
    "## Clause keys               (the code of this unit is tagged with these keys, and with no other)",
    "[composition]",
    "",
    "## Freedom",
    "Spacing and rhythm between the webparts. Nothing else: do not add or remove webparts."),
  "HAND function:saveTheLead": S(
    "# BRIEF · function:saveTheLead",
    "kind      function (runs on the server)",
    "source    site.kav",
    "builder   effort 1 of 5: Haiku, low   (first guess)",
    "",
    "## Lines                     (run in this order)",
    "saveTheLead(lead: Lead)",
    "    1. Leads.add(lead)",
    "",
    "## Values                    (what a value of a data shape holds)",
    "lead: Lead",
    "    name: text",
    "    email: email",
    "    note: text?",
    "",
    "## Tables                    (the tables that the lines name. The names in the database are these names)",
    "Leads",
    "    name: text",
    "    email: email",
    "    note: text?",
    "",
    "## Checks                    (the server checks everything again, whatever the browser checked)",
    "First, in the region of the signature, check lead, a Lead, by these rules and refuse what breaks one:",
    ...fieldsSaid('', LEAD_SAID),
    "In line 1, before the row is written, check it by the rules of the columns of Leads:",
    ...fieldsSaid('', LEAD_SAID),
    "",
    ...THINK,
    "",
    "## Clause keys               (the code of this unit is tagged with these keys, and with no other)",
    "[signature]  [line:1]",
    "",
    "## Freedom",
    "How each line is carried out, as long as the lines run in this order.",
    "Do not add inputs, outputs or side effects nobody declared."),
  "ON_HAND webpart:Pad": S(
    "# BRIEF · webpart:Pad",
    "kind      webpart",
    "source    site.kav",
    "builder   effort 3 of 5: Sonnet, high   (first guess)",
    "",
    "## How to read a description",
    "Every description below is three lines. Build by the three lines together.",
    "human   what the user wrote, in the user's own words. A detail that is written only in the human line binds you too.",
    "intent  the gist that the review read from the human line.",
    "agent   what agents decided earlier, one decision on each line. Keep each of them.",
    "If the human line and the intent line of a description contradict each other, the human line wins: build by it, and say so in a NOTE line of your report that names the description and what each of the two lines asks for.",
    "If an agent line contradicts the lines above it, build by the lines above it and report that agent line.",
    "",
    "## Contract                  (do not change)",
    "implements I_Pad",
    "  sent(lead: Lead)",
    "",
    "## Composition               (what Pad is made of, in this order)",
    "1. var pad = webpart#1                                     built from words, see [webpart:1]",
    "2. return pad      <- this is all that Pad shows",
    "",
    "## Descriptions              (what was asked for, what it means, and what was decided)",
    "[webpart:1]",
    "    human   a pad",
    "    intent  A pad with a send key.",
    "",
    "## Behavior                  (one clause = one tagged piece of code)",
    "[on:sent]",
    "    when sent arrives → keepTheLead(lead)",
    "",
    "## Clause keys               (the code of this unit is tagged with these keys, and with no other)",
    "[signature]  [composition]  [webpart:1]  [on:sent]",
    "",
    "## Freedom",
    "Build by the three lines of each description together. Keep the agent lines exactly: they are earlier decisions, and they already settle what they speak of.",
    "Whatever is still open is yours to decide. Report a decision only when a person reading the source would want to know it; most choices of size, shade and timing need none."),
  "FORMED page:Home": S(
    "# BRIEF · page:Home",
    "kind      page",
    "address   /",
    "source    site.kav",
    "builder   effort 1 of 5: Haiku, low   (first guess)",
    "",
    "## Composition               (top to bottom, in this order)",
    "1. WebpartsCommon.Form(collects: Lead, callbacks: [saveTheLead], thanks: \"Thank you.\")  ready-made webpart",
    "",
    "## Wiring",
    "WebpartsCommon.Form.callbacks -> [saveTheLead]      (run in parallel)",
    "",
    "## Forms                     (what a form collects, and its rules)",
    "A form collects Lead and gives it to saveTheLead. Its fields, each with its rules:",
    ...fieldsSaid('', LEAD_SAID),
    CHECK_SENT,
    "",
    "## Clause keys               (the code of this unit is tagged with these keys, and with no other)",
    "[composition]",
    "",
    "## Freedom",
    "Spacing and rhythm between the webparts. Nothing else: do not add or remove webparts."),
  "FORMED function:saveTheLead": S(
    "# BRIEF · function:saveTheLead",
    "kind      function (runs on the server)",
    "source    site.kav",
    "builder   effort 1 of 5: Haiku, low   (first guess)",
    "",
    "## Lines                     (run in this order)",
    "saveTheLead(lead: Lead)",
    "    1. Leads.add(lead)",
    "",
    "## Values                    (what a value of a data shape holds)",
    "lead: Lead",
    "    name: text",
    "    email: email",
    "    note: text?",
    "",
    "## Tables                    (the tables that the lines name. The names in the database are these names)",
    "Leads",
    "    name: text",
    "    email: email",
    "    note: text?",
    "",
    "## Checks                    (the server checks everything again, whatever the browser checked)",
    "First, in the region of the signature, check lead, a Lead, by these rules and refuse what breaks one:",
    ...fieldsSaid('', LEAD_SAID),
    "In line 1, before the row is written, check it by the rules of the columns of Leads:",
    ...fieldsSaid('', LEAD_SAID),
    "",
    ...THINK,
    "",
    "## Clause keys               (the code of this unit is tagged with these keys, and with no other)",
    "[signature]  [line:1]",
    "",
    "## Freedom",
    "How each line is carried out, as long as the lines run in this order.",
    "Do not add inputs, outputs or side effects nobody declared.")
};
const OLD_RULES_FORMED = S(
    "{",
    "  \"shapes\": {",
    "    \"Lead\": [",
    "      {",
    "        \"field\": \"name\",",
    "        \"type\": \"text\",",
    "        \"required\": true,",
    "        \"rules\": [",
    "          {",
    "            \"rule\": \"min\",",
    "            \"value\": 2,",
    "            \"counts\": \"characters\",",
    "            \"column\": \"Leads.name\"",
    "          },",
    "          {",
    "            \"rule\": \"max\",",
    "            \"value\": 30,",
    "            \"counts\": \"characters\",",
    "            \"column\": \"Leads.name\"",
    "          },",
    "          {",
    "            \"rule\": \"scan\",",
    "            \"column\": \"Leads.name\"",
    "          }",
    "        ]",
    "      },",
    "      {",
    "        \"field\": \"email\",",
    "        \"type\": \"email\",",
    "        \"required\": true,",
    "        \"rules\": [",
    "          {",
    "            \"rule\": \"email\",",
    "            \"column\": \"Leads.email\"",
    "          },",
    "          {",
    "            \"rule\": \"scan\",",
    "            \"column\": \"Leads.email\"",
    "          }",
    "        ]",
    "      },",
    "      {",
    "        \"field\": \"note\",",
    "        \"type\": \"text\",",
    "        \"required\": false,",
    "        \"rules\": [",
    "          {",
    "            \"rule\": \"scan\",",
    "            \"column\": \"Leads.note\"",
    "          }",
    "        ]",
    "      }",
    "    ]",
    "  },",
    "  \"tables\": {",
    "    \"Leads\": [",
    "      {",
    "        \"column\": \"name\",",
    "        \"type\": \"text\",",
    "        \"required\": true,",
    "        \"rules\": [",
    "          {",
    "            \"rule\": \"min\",",
    "            \"value\": 2,",
    "            \"counts\": \"characters\"",
    "          },",
    "          {",
    "            \"rule\": \"max\",",
    "            \"value\": 30,",
    "            \"counts\": \"characters\"",
    "          },",
    "          {",
    "            \"rule\": \"scan\"",
    "          }",
    "        ]",
    "      },",
    "      {",
    "        \"column\": \"email\",",
    "        \"type\": \"email\",",
    "        \"required\": true,",
    "        \"rules\": [",
    "          {",
    "            \"rule\": \"email\"",
    "          },",
    "          {",
    "            \"rule\": \"scan\"",
    "          }",
    "        ]",
    "      },",
    "      {",
    "        \"column\": \"note\",",
    "        \"type\": \"text\",",
    "        \"required\": false,",
    "        \"rules\": [",
    "          {",
    "            \"rule\": \"scan\"",
    "          }",
    "        ]",
    "      }",
    "    ]",
    "  },",
    "  \"callbacks\": {",
    "    \"saveTheLead\": \"lead\"",
    "  }",
    "}") + '\n';
const OLD_RULES = { ARCADE: S(
    "{",
    "  \"shapes\": {},",
    "  \"tables\": {",
    "    \"Logs\": [",
    "      {",
    "        \"column\": \"line\",",
    "        \"type\": \"text\",",
    "        \"required\": true,",
    "        \"rules\": [",
    "          {",
    "            \"rule\": \"scan\"",
    "          }",
    "        ]",
    "      }",
    "    ],",
    "    \"Ratings\": [",
    "      {",
    "        \"column\": \"stars\",",
    "        \"type\": \"number\",",
    "        \"required\": true,",
    "        \"rules\": [",
    "          {",
    "            \"rule\": \"min\",",
    "            \"value\": 1,",
    "            \"counts\": \"value\"",
    "          },",
    "          {",
    "            \"rule\": \"max\",",
    "            \"value\": 5,",
    "            \"counts\": \"value\"",
    "          }",
    "        ]",
    "      },",
    "      {",
    "        \"column\": \"who\",",
    "        \"type\": \"text\",",
    "        \"required\": true,",
    "        \"rules\": [",
    "          {",
    "            \"rule\": \"scan\"",
    "          }",
    "        ]",
    "      }",
    "    ],",
    "    \"Scores\": [",
    "      {",
    "        \"column\": \"points\",",
    "        \"type\": \"number\",",
    "        \"required\": true,",
    "        \"rules\": []",
    "      },",
    "      {",
    "        \"column\": \"player\",",
    "        \"type\": \"text\",",
    "        \"required\": true,",
    "        \"rules\": [",
    "          {",
    "            \"rule\": \"scan\"",
    "          }",
    "        ]",
    "      }",
    "    ]",
    "  },",
    "  \"callbacks\": {}",
    "}") + '\n' };

const edit = (src, from, to) => { if (src.split(from).length !== 2) throw new Error('the text ' + J(from) + ' is in the source ' + (src.split(from).length - 1) + ' times'); return src.replace(from, to); };
const idsOf = (list) => list.map(x => x.id);

// ================================================================================================ 16.1 what a unit uses
section('16.1 the contract of the unit of an api entry');
try {
  const A = an(ARCADE);
  same('an entry with a human line, an intent line and an agent line: its name with (), and the text of the three lines',
    unitOf(A, 'api:getBest').contractText, 'getBest()\nThe player with the highest {Scores.points}, and the stars of {Ratings}.\n(human) the best player\n(agent) One row.');
  same('an entry with an intent line and no human line: its human line is its name',
    unitOf(A, 'api:getTopScore').contractText, 'getTopScore()\nOne number: the highest {Scores.points}.\n(human) getTopScore');
  same('an entry with a name only: its name with (), and its human line, which is its name',
    unitOf(A, 'api:getAvgRating').contractText, 'getAvgRating()\ngetAvgRating');
  const B = an(edit(ARCADE, 'intent: "One number: the highest {Scores.points}."', 'intent: "One number: the highest {Scores.points}. Zero when there is none."'));
  ok(unitOf(A, 'api:getTopScore').contract !== unitOf(B, 'api:getTopScore').contract, 'a changed intent line gives the entry another contract');
  const C = an(edit(ARCADE, 'getAvgRating()', 'getAvgRating("The average of the stars")'));
  ok(unitOf(A, 'api:getAvgRating').contract !== unitOf(C, 'api:getAvgRating').contract, 'a human line gives the entry another contract');
  same('and the text of that contract is its name with (), and the human line', unitOf(C, 'api:getAvgRating').contractText, 'getAvgRating()\nThe average of the stars');
} catch (e) { crashed(e); }

section('16.1 a unit that names an entry is built again when a line of the entry changes');
try {
  const A0 = an(ARCADE), built = K.snapshotOf(A0);
  const plan = (src) => K.computePlan(an(src), built);
  const asksFor = (p, id) => p.ripple.filter(r => r.id === id).length === 1;
  let p = plan(edit(ARCADE, 'intent: "One number: the highest {Scores.points}."', 'intent: "One number: the highest {Scores.points}. Zero when there is none."'));
  ok(p.items.some(i => i.id === 'api:getTopScore' && i.change === 'changed'), 'the entry whose intent line changed is a changed unit');
  ok(asksFor(p, 'webpart:Board'), 'the webpart whose intent line names the entry is checked again (ripple): ' + J(idsOf(p.ripple)));
  ok(!asksFor(p, 'webpart:Greeting') && !asksFor(p, 'page:Home'), 'a webpart that names nothing, and a page that names another entry, are not checked again: ' + J(idsOf(p.ripple)));
  p = plan(edit(ARCADE, 'agent: "One row."', 'agent: "Two rows."'));
  ok(asksFor(p, 'page:Home'), 'a changed agent line of an entry puts the page that names it in the ripple: ' + J(idsOf(p.ripple)));
  p = plan(edit(ARCADE, 'getAvgRating()', 'getAvgRating("The average of the stars")'));
  ok(asksFor(p, 'webpart:Board'), 'a human line written for an entry that had a name only puts the webpart that names it in the ripple: ' + J(idsOf(p.ripple)));
  p = plan(ARCADE);
  ok(p.items.length === 0 && p.ripple.length === 0, 'old: nothing changed, nothing to do');
} catch (e) { crashed(e); }

section('16.1 deps: an entry that an intent or an agent line names in braces');
try {
  const A = an(ARCADE);
  const deps = (id) => unitOf(A, id).deps.join(',');
  same('old: the webpart that names an entry, tables, and a function', deps('webpart:Board'), 'api:getTopScore,table:Ratings,table:Logs,table:Scores,api:getAvgRating,function:refresh');
  same('old: the page whose description names an entry', deps('page:Home'), 'webpart:Board,webpart:Greeting,api:getBest');
  same('old: an entry whose lines name two tables', deps('api:getBest'), 'table:Scores,table:Ratings');
  same('old: an entry with a name only has no dependency', deps('api:getAvgRating'), '');
  const H = an(S('@vue @python @tailwind', 'website W {', '    page Home at "/" {', '        W1()', '    }', '}', 'webpart W1() {',
    '    var x = new webpart({ human: "shows {getTopScore}", intent: "Shows a number." })', '    return x', '}', '@sqlite', 'database D {', '    table Scores {', '        points: number', '    }', '}',
    'api {', '    getTopScore({ intent: "The highest {Scores.points}." })', '}'));
  same('old: a name in braces in a human line is words: the unit does not depend on it', unitOf(H, 'webpart:W1').deps.join(','), '');
} catch (e) { crashed(e); }

section('16.1 the contract of a table with a REST word');
try {
  const A = an(ARCADE);
  same('a table with its own @restApi: ;rest:crud at the end', unitOf(A, 'table:Ratings').contractText, 'stars:number;who:text;rest:crud');
  same('a table whose database has @restApiOData and that has no word of its own: ;rest:odata', unitOf(A, 'table:Logs').contractText, 'line:text;rest:odata');
  same('old: a table with no REST word has its columns alone as its contract, byte for byte', unitOf(A, 'table:Scores').contractText, 'points:number;player:text');
  same('old: a table of a project with no api and no REST word', unitOf(an(HAND), 'table:Leads').contractText, 'name:text;email:email;note:text?');
  const both = an(edit(ARCADE, '    @restApi\n    table Ratings {', '    @restApi\n    @restApiOData\n    table Ratings {'));
  same('a table with both words gets the one with queries: ;rest:odata', unitOf(both, 'table:Ratings').contractText, 'stars:number;who:text;rest:odata');
  const own = an(edit(edit(ARCADE, '@restApiOData\ndatabase Data {', '@restApi\ndatabase Data {'), '    @restApi\n    table Ratings {', '    @restApiOData\n    table Ratings {'));
  same('the word of the table itself is read ahead of the word of its database', unitOf(own, 'table:Ratings').contractText, 'stars:number;who:text;rest:odata');
  same('and a table with no word of its own takes the word of its database', unitOf(own, 'table:Logs').contractText, 'line:text;rest:crud');
  const no = an(edit(ARCADE, '@restApiOData\ndatabase Data {', 'database Data {'));
  same('the word of the database taken off: the table under it that has none has its columns alone', unitOf(no, 'table:Logs').contractText, 'line:text');
  same('and the table with its own word keeps it', unitOf(no, 'table:Ratings').contractText, 'stars:number;who:text;rest:crud');
  const built = K.snapshotOf(A);
  let p = K.computePlan(no, built);
  ok(p.items.some(i => i.id === 'table:Logs' && i.contractChanged === true), 'a table whose database lost its word has a changed contract: ' + J(p.items.map(i => i.id + ':' + i.contractChanged)));
  ok(p.ripple.some(r => r.id === 'webpart:Board'), 'and the webpart that names it is checked again: ' + J(idsOf(p.ripple)));
  const plus = an(edit(ARCADE, '    table Scores {', '    @restApi\n    table Scores {'));
  p = K.computePlan(plus, built);
  ok(['webpart:Board', 'api:getTopScore', 'api:getBest'].every(id => p.ripple.some(r => r.id === id)), 'a table that gets a REST word: every unit that names it is checked again: ' + J(idsOf(p.ripple)));
  ok(!p.ripple.some(r => r.id === 'webpart:Greeting'), 'and a unit that names nothing is not: ' + J(idsOf(p.ripple)));
} catch (e) { crashed(e); }

// ================================================================================================ 16.2 the briefs
const partsOf = (text) => text.split('\n\n');
const partNamed = (text, start) => partsOf(text).filter(p => p.startsWith(start))[0] || '(no part that starts with ' + start + ')';
const ENTRY_HEAD = (id) => ['# BRIEF · ' + id, 'kind      api entry (runs on the server, and only reads)', 'source    site.kav', 'builder   effort 2 of 5: Haiku, high   (first guess)', ''];
const GIVES = H('## Gives', 'what comes back to the browser: exactly this, and nothing more of a table');
const TABLES = H('## Tables', 'the tables that the lines name. Read no other table');
const ENTRY_TAIL = ['', ...THINK, '', CLAUSE_KEYS, '[about]', '', '## Freedom', 'How the answer is worked out, as long as it is what the intent line says.', 'This entry only reads: one function that gives the answer back, through the one way to run a query that FRAME.md names, and nothing else.'];

section('16.2 the brief of an api entry');
try {
  const A = an(ARCADE);
  same('an entry with an intent line that names one table: the whole brief, letter for letter', briefOf(A, 'api:getTopScore'),
    S(...ENTRY_HEAD('api:getTopScore'), ...HOW, '', GIVES, 'getTopScore()', '    human   getTopScore', '    intent  One number: the highest {Scores.points}.', '',
      TABLES, 'Scores', '    points: number', '    player: text', ...ENTRY_TAIL));
  same('an entry with a name only: no intent line yet, and no table named, so no part for tables', briefOf(A, 'api:getAvgRating'),
    S(...ENTRY_HEAD('api:getAvgRating'), ...HOW, '', GIVES, 'getAvgRating()', '    human   getAvgRating', '    intent  (not reviewed yet)', ...ENTRY_TAIL));
  same('an entry with three lines whose words name two tables: each table with its columns, in the order of the words', briefOf(A, 'api:getBest'),
    S(...ENTRY_HEAD('api:getBest'), ...HOW, '', GIVES, 'getBest()', '    human   the best player', '    intent  The player with the highest {Scores.points}, and the stars of {Ratings}.', '    agent   One row.', '',
      TABLES, 'Scores', '    points: number', '    player: text', 'Ratings', '    stars: number', '    who: text', ...ENTRY_TAIL));
  const agent = an(edit(ARCADE, 'getTopScore({ intent: "One number: the highest {Scores.points}." })', 'getTopScore({ intent: "One number: the highest {Scores.points}.", agent: "Leave out what {Ratings} marked as rubbish." })'));
  same('a table that only an agent line names is in the part for tables too', partNamed(briefOf(agent, 'api:getTopScore'), '## Tables'),
    S(TABLES, 'Scores', '    points: number', '    player: text', 'Ratings', '    stars: number', '    who: text'));
  same('and the agent line is one of the three lines', partNamed(briefOf(agent, 'api:getTopScore'), '## Gives'),
    S(GIVES, 'getTopScore()', '    human   getTopScore', '    intent  One number: the highest {Scores.points}.', '    agent   Leave out what {Ratings} marked as rubbish.'));
  const once = an(edit(ARCADE, 'getBest({ human: "the best player", intent: "The player with the highest {Scores.points}, and the stars of {Ratings}."', 'getBest({ human: "the best player", intent: "The highest {Scores.points} of {Scores}, and {Scores.player}."'));
  same('a table that the words name twice is listed once', partNamed(briefOf(once, 'api:getBest'), '## Tables'), S(TABLES, 'Scores', '    points: number', '    player: text'));
} catch (e) { crashed(e); }

section('16.2 the briefs of units that are not an api entry are as they are');
try {
  const A = an(ARCADE);
  for (const id of ['webpart:Greeting', 'function:refresh', 'table:Ratings', 'table:Logs', 'table:Scores', 'site'])
    same('old: ' + id + ' of a project with entries and REST tables keeps its brief, byte for byte', briefOf(A, id), OLD_BRIEF['ARCADE ' + id]);
  for (const id of ['page:Home', 'function:saveTheLead']) same('old: ' + id + ' of a project with a form and no api keeps its brief, byte for byte', briefOf(an(FORMED), id), OLD_BRIEF['FORMED ' + id]);
} catch (e) { crashed(e); }

section('16.2 the part "Data from the server" of a unit of the browser side');
const DATA = H('## Data from the server', 'ask for it in the code of the clause that names it, the way FRAME.md says, and in no other way');
const REST_LINE = '    before a row is added or changed, check it by these rules, show what is refused next to its input, and the server checks all of it again';
// the first line of a block: an api entry, a table with @restApi, a table with @restApiOData
const ASKS = (key, name) => '[' + key + ']  the api entry ' + name;
const CRUD = (key, name) => '[' + key + ']  the table ' + name + ', through its REST API: list, one, add, change, remove';
const QUERIED = (key, name) => CRUD(key, name) + ', and the queries $filter, $orderby, $top, $skip, $select, $count';
try {
  const A = an(ARCADE);
  const board = [DATA,
    ASKS('webpart:1', 'getTopScore'), '    gives: One number: the highest {Scores.points}.',
    CRUD('webpart:1', 'Ratings'), '    stars: number   rules: at least 1 · at most 5', '    who: text   rules: a scan for injections', REST_LINE,
    QUERIED('webpart:1', 'Logs'), '    line: text   rules: a scan for injections', REST_LINE,
    ASKS('when:refresh', 'getAvgRating'), '    gives: (not reviewed yet)', ''];
  same('a webpart whose words name an entry, a table with @restApi, a table whose database has @restApiOData and a table with no REST API, and a clause that names an entry: the part stands after the behavior and ahead of the theme, one block for each name, and none for the table with no REST API',
    briefOf(A, 'webpart:Board'), putBefore(OLD_BRIEF['ARCADE webpart:Board'], '## Theme', board));
  same('a page whose description names an entry: the part stands after its descriptions', briefOf(A, 'page:Home'),
    putBefore(OLD_BRIEF['ARCADE page:Home'], CLAUSE_KEYS, [DATA, ASKS('webpart:1', 'getBest'), '    gives: The player with the highest {Scores.points}, and the stars of {Ratings}.', '']));
  same('old: a webpart that names nothing keeps its brief, byte for byte', briefOf(A, 'webpart:Greeting'), OLD_BRIEF['ARCADE webpart:Greeting']);
  // a small project: one webpart whose words are the only thing that names an entry or a table
  const solo = (words) => an(S('@vue @python @tailwind', 'website W {', '    page Home at "/" {', '        W1()', '    }', '}',
    'webpart W1() {', '    var x = new webpart({ human: "the numbers", intent: ' + J(words) + ' })', '    return x', '}',
    '@sqlite', '@restApi', 'database D {', '    table Ratings {', '        stars: number', '    }', '}', '@sqlite', 'database P {', '    table Scores {', '        points: number', '    }', '}',
    'api {', '    getTopScore({ intent: "The highest {Scores.points}." })', '}'));
  const without = (B) => !/## Data from the server/.test(briefOf(B, 'webpart:W1')) && !/the api entry |REST API/.test(briefOf(B, 'webpart:W1'));
  ok(without(solo('Shows the names in {Scores}.')), 'a table with no REST API that the words name gets no block, and no part: it is only a name');
  ok(!without(solo('Shows the rows of {Ratings}.')), 'the case beside it: a table with a REST API that the words name gets the part');
  same('a column of a table with a REST API names the table', partNamed(briefOf(solo('Shows {Ratings.stars}.'), 'webpart:W1'), '## Data from the server'),
    S(DATA, CRUD('webpart:1', 'Ratings'), '    stars: number', REST_LINE));
  same('a name that the words use twice has one block', partNamed(briefOf(solo('Shows {getTopScore}, and again {getTopScore}.'), 'webpart:W1'), '## Data from the server'),
    S(DATA, ASKS('webpart:1', 'getTopScore'), '    gives: The highest {Scores.points}.'));
  const twice = an(edit(ARCADE, 'intent: "The visitor taps refresh; {getAvgRating} is asked again."', 'intent: "The visitor taps refresh; {getAvgRating} and {getTopScore} are asked again."'));
  same('an entry that two clauses name has a block in each, under the key of its clause', partNamed(briefOf(twice, 'webpart:Board'), '## Data from the server').split('\n').filter(l => l.startsWith('[')).join('\n'),
    S(ASKS('webpart:1', 'getTopScore'), CRUD('webpart:1', 'Ratings'), QUERIED('webpart:1', 'Logs'), ASKS('when:refresh', 'getAvgRating'), ASKS('when:refresh', 'getTopScore')));
  const agentOnly = an(edit(ARCADE, 'agent: "The score stands first."', 'agent: "Show {getBest} under it."'));
  same('an entry that only an agent line names has a block', partNamed(briefOf(agentOnly, 'webpart:Board'), '## Data from the server').split('\n').filter(l => l.startsWith('[')).join('\n'),
    S(ASKS('webpart:1', 'getTopScore'), CRUD('webpart:1', 'Ratings'), QUERIED('webpart:1', 'Logs'), ASKS('webpart:1', 'getBest'), ASKS('when:refresh', 'getAvgRating')));
  const humanOnly = an(edit(ARCADE, 'human: "the top score and the ratings"', 'human: "the top score {getBest}"'));
  ok(!/the api entry getBest/.test(briefOf(humanOnly, 'webpart:Board')), 'a name in a human line is words: no block for it');
  const noRules = an(edit(ARCADE, '        @min(1) @max(5)\n', ''));
  ok(partNamed(briefOf(noRules, 'webpart:Board'), '## Data from the server').includes('\n    stars: number\n'), 'a column that has no rules is a line of its name and its type alone');
  const site = briefOf(A, 'site');
  ok(!/## Data from the server/.test(site), 'old: the site has no such part');
} catch (e) { crashed(e); }

section('16.2 a clause or a button that hands a data shape to a function');
try {
  const A = an(HAND);
  same('a when whose call gives a value of a data shape: the lines of a hand-over, with the fields of the shape and their rules, stand under its call line, four spaces further in; the clause with no shape has no such lines',
    briefOf(A, 'webpart:Contact'), putAfter(OLD_BRIEF['HAND webpart:Contact'], '    then saveTheLead(lead)', handed('        ', 'saveTheLead', 'Lead', LEAD_SAID)));
  same('a button that runs a function with a data shape: the same two lines under its line of the wiring; the button with no shape has none',
    briefOf(A, 'page:Home'), putAfter(OLD_BRIEF['HAND page:Home'], 'WebpartsCommon.Button.onClick -> saveTheLead', handed('    ', 'saveTheLead', 'Lead', LEAD_SAID)));
  same('an on clause with a call: the lines stand under its call line', briefOf(an(ON_HAND), 'webpart:Pad'),
    putAfter(OLD_BRIEF['ON_HAND webpart:Pad'], '    when sent arrives → keepTheLead(lead)', handed('        ', 'keepTheLead', 'Lead', NAME_SAID)));
  same('old: the function that takes the shape keeps its brief', briefOf(A, 'function:saveTheLead'), OLD_BRIEF['HAND function:saveTheLead']);
  same('old: a form that collects the shape: the brief of its page has the part Forms, and nothing under a call', briefOf(an(FORMED), 'page:Home'), OLD_BRIEF['FORMED page:Home']);
} catch (e) { crashed(e); }

section('16.2 the file of rules holds a shape that a webpart or a button hands to a function');
try {
  same('old: a form that collects the shape: the shape is in shapes, and the function is in callbacks', K.rulesFileText(an(FORMED)), OLD_RULES_FORMED);
  same('a webpart and a button hand the shape to the function: the same bytes as the form that collects it', K.rulesFileText(an(HAND)), OLD_RULES_FORMED);
  const on = JSON.parse(K.rulesFileText(an(ON_HAND)));
  same('an on clause hands the shape: shapes holds it, callbacks holds the function by the name of its value', J([Object.keys(on.shapes), on.callbacks]), J([['Lead'], { keepTheLead: 'lead' }]));
  same('old: a project with entries, REST tables and no such call keeps the bytes of its file of rules', K.rulesFileText(an(ARCADE)), OLD_RULES.ARCADE);
  const plain = JSON.parse(K.rulesFileText(an(S(HAND.replace('    } => saveTheLead(lead)', '    } => resetAll()').replace('onClick: saveTheLead', 'onClick: resetAll')))));
  same('the case beside it: no call gives a shape to the function, so shapes and callbacks are empty', J([plain.shapes, plain.callbacks]), J([{}, {}]));
} catch (e) { crashed(e); }

section('16.3 the text of entry.json');
const EJ_TEXT = S('{',
  '  "functions": {',
  '    "signTheBook": [', '      {', '        "name": "entry",', '        "type": "Entry"', '      }', '    ],',
  '    "waitAWhile": [', '      {', '        "name": "seconds",', '        "type": "number"', '      }', '    ],',
  '    "rateIt": [', '      {', '        "name": "stars",', '        "type": "number"', '      },', '      {', '        "name": "note",', '        "type": "text?"', '      }', '    ],',
  '    "TeamOne.tellTheBaker": [', '      {', '        "name": "bread",', '        "type": "number"', '      }', '    ]',
  '  },',
  '  "entries": {',
  '    "getTopScore": {', '      "rest": true', '    },',
  '    "getAvgRating": {', '      "rest": false', '    },',
  '    "getWeekly": {', '      "rest": true', '    }',
  '  },',
  '  "tables": {',
  '    "Scores": {', '      "rest": "odata"', '    },',
  '    "Ratings": {', '      "rest": "crud"', '    }',
  '  }',
  '}') + '\n';
const text3 = (A) => (typeof K.entryFileText === 'function' ? K.entryFileText(A) : '(entryFileText is not there)');
try {
  same('a function that a webpart runs, a button runs, a callback of a form, and a function of a library are there, in the order of the source; a function that only another function calls is not; an entry with its own word, one under an api with the word, and one with none; a table with its own word, one under a database with the word, one with none, which is not there',
    text3(EJ()), EJ_TEXT);
  same('a project with a function and no entry and no REST table: entries and tables are empty, and a function that a button and a webpart both run is there once',
    text3(an(HAND)), S('{', '  "functions": {', '    "saveTheLead": [', '      {', '        "name": "lead",', '        "type": "Lead"', '      }', '    ],', '    "resetAll": []', '  },', '  "entries": {},', '  "tables": {}', '}') + '\n');
  same('the entries of the site with REST tables and no function but one that a webpart runs: the entries have no REST word, the tables are two', text3(an(ARCADE)),
    S('{', '  "functions": {', '    "refresh": []', '  },', '  "entries": {', '    "getTopScore": {', '      "rest": false', '    },', '    "getAvgRating": {', '      "rest": false', '    },', '    "getBest": {', '      "rest": false', '    }', '  },',
      '  "tables": {', '    "Logs": {', '      "rest": "odata"', '    },', '    "Ratings": {', '      "rest": "crud"', '    }', '  }', '}') + '\n');
  same('a project with no server side: three empty groups, and the same text every time', text3(an(PLAIN)), '{\n  "functions": {},\n  "entries": {},\n  "tables": {}\n}\n');
  ok(text3(EJ()).endsWith('}\n') && !text3(EJ()).endsWith('\n\n') && !text3(EJ()).includes('\r'), 'the text ends with one line break, and holds no carriage return');
  const parsed = (() => { try { return JSON.parse(text3(EJ())); } catch (e) { return null; } })();
  ok(parsed !== null && JSON.stringify(parsed, null, 2) + '\n' === text3(EJ()), 'the text is JSON.stringify(value, null, 2) and a line break');
} catch (e) { crashed(e); }

section('point 7: the words of the browser side name a table with a REST API');
try {
  const A = an(ARCADE);
  const text = A.files['site.kav'].text, from = text.indexOf('var strip = new webpart({'), to = text.indexOf('return strip');
  const inside = A.files['site.kav'].diags.filter(d => d.e > from && d.s < to);
  ok(inside.length === 0, 'old: no message of stage 1 stands in the description that names a table with @restApi: ' + J(inside.map(d => d.code + ' ' + d.msg)));
  ok(A.order.every(f => A.files[f].diags.every(d => d.sev !== 'error')), 'old: and the project has no error at all');
  ok(unitOf(A, 'webpart:Board').deps.indexOf('table:Ratings') >= 0, 'old: the unit of that description depends on the table');
} catch (e) { crashed(e); }

section('the map: an api entry is a box with no second line');
try {
  const A = an(ARCADE);
  ok(A.links.every(l => !/^api:/.test(l.from || '') && !/^api:/.test(l.to || '')), 'old: no link of the map holds an api entry: ' + J(A.links.filter(l => /^api:/.test(l.from || '') || /^api:/.test(l.to || ''))));
  const nodes = K.buildMap(A).nodes.filter(n => /^api:/.test(n.id));
  same('old: the entries are boxes of kind api, with the second line empty, one for each entry', J(nodes), J([
    { id: 'api:getTopScore', kind: 'api', label: 'getTopScore', sub: '' }, { id: 'api:getAvgRating', kind: 'api', label: 'getAvgRating', sub: '' }, { id: 'api:getBest', kind: 'api', label: 'getBest', sub: '' }]));
  const core2 = fs.readFileSync(path.join(coreDir, 'core2.js'), 'utf8');
  ok(!core2.includes("else if (kind === 'api' && d) sub = 'api entry';"), 'the line of buildMap that could never run is not in core2.js');
} catch (e) { crashed(e); }

// ================================================================================================ 16.4 kavana verify and an api entry
// The rules that read the code of an entry and of a unit of the browser side went with the guide of the technology: the checking
// agent reads the code. What the tool says of them is a clause with no code, as of every other unit.
const verifyOf = (A, files, extra) => K.verifyBuild(A, K.scanCode(files), Object.assign({ built: null, plan: null }, extra || {}));
// what verify says of one unit: the kind and the address of each problem
const saidOf = (res, unit) => res.problems.filter(p => p.unit === unit).map(p => p.kind + ' ' + p.at);
const AR = an(ARCADE);
const BOARD = 'web/src/webparts/Board.vue';
const ENTRY_FILE = (name) => 'api/entries/' + name + '.py';
const entryPy = (name, body) => S('# kavana:unit api:' + name, 'from kavana import db', '', '', '# kavana:clause about', ...body, '# kavana:end', '');
const TOP_BODY = ['def getTopScore():', '    found = db.rows(\'SELECT MAX("points") AS top FROM "Scores"\')', "    return found[0]['top'] or 0"];
const AVG_BODY = ['def getAvgRating():', '    return 3'];
const BEST_BODY = ['def getBest():', '    found = db.rows(\'SELECT "player" FROM "Scores" ORDER BY "points" DESC LIMIT 1\')', '    stars = db.rows(\'SELECT AVG("stars") AS s FROM "Ratings"\')', "    return {'player': found[0]['player'], 'stars': stars[0]['s']}"];
const entryFiles = (over) => Object.assign({ [ENTRY_FILE('getTopScore')]: entryPy('getTopScore', TOP_BODY), [ENTRY_FILE('getAvgRating')]: entryPy('getAvgRating', AVG_BODY), [ENTRY_FILE('getBest')]: entryPy('getBest', BEST_BODY) }, over || {});
section('16.4 kavana verify: an api entry with no code, and a clause of a webpart with no code');
try {
  const IDS = ['api:getTopScore', 'api:getAvgRating', 'api:getBest'];
  same('three entries with code: nothing is said of them', J(IDS.map(id => saidOf(verifyOf(AR, entryFiles()), id))), J([[], [], []]));
  const gone = entryFiles(); delete gone[ENTRY_FILE('getTopScore')];
  same('an entry that has no file: its clause about is a clause without code, and nothing else is said of an entry', J(IDS.map(id => saidOf(verifyOf(AR, gone), id))), J([['missing api:getTopScore/about'], [], []]));
  const board = S('<!-- kavana:unit webpart:Board -->', '<script setup lang="ts">', '// kavana:clause when:refresh', 'const again = 1', '// kavana:end', '</script>', '', '<template>', '  <!-- kavana:clause composition -->', '  <div />', '  <!-- kavana:end -->', '</template>', '');
  same('a webpart with no region for its description: that clause is a clause without code, and the others are not', J(saidOf(verifyOf(AR, { [BOARD]: board }), 'webpart:Board')), J(['missing webpart:Board/webpart:1']));
} catch (e) { crashed(e); }


section('16.3 a file that the tool writes is no code that was touched');
const ENTRY_JSON = 'api/kavana/entry.json';
try {
  const rules = K.rulesFileText(AR), text = text3(AR);
  const TOOL_FILES = { 'web/src/kavana/rules.json': 1, 'api/kavana/rules.json': 1, [ENTRY_JSON]: 1 };
  const files = (over) => Object.assign({ 'web/src/kavana/rules.json': rules, 'api/kavana/rules.json': rules, [ENTRY_JSON]: text }, entryFiles(), over || {});
  const first = verifyOf(AR, files(), { tool: TOOL_FILES });
  const whole = Object.assign({}, K.snapshotOf(AR), { code: first.code });
  const touched = (over) => J((verifyOf(AR, files(over), { tool: TOOL_FILES, built: whole }).touched || []).map(t => t.file));
  same('a file of entry points that differs from the record is not code that was touched: the tool writes it', touched({ [ENTRY_JSON]: '{}\n' }), J([]));
  same('old: the same for the file of rules', touched({ 'api/kavana/rules.json': '{}\n' }), J([]));
  ok(JSON.parse(touched({ 'web/src/stray.ts': '// kavana:unit webpart:Board\n' })).length > 0, 'the case beside it: a file of code that the record does not hold is touched');
} catch (e) { crashed(e); }

section('16.4 the checker of stage 5 gets the description and the code of an api entry');
try {
  const files = entryFiles(), scan = K.scanCode(files);
  const u = unitOf(AR, 'api:getTopScore');
  const places = K.checkPlaces(AR, u, { change: 'new' });
  same('old: the place of an entry is its clause about', J(places.map(c => c.key)), J(['about']));
  same('an entry with no intent line yet is a place all the same: every clause with code is checked', J(K.checkPlaces(AR, unitOf(AR, 'api:getAvgRating'), { change: 'new' }).map(c => c.key)), J(['about']));
  const sheet = K.checkSheets(AR, [{ unit: u, places }], scan, files)[0];
  const unitPart = ['================================================================', '## api:getTopScore', '', 'PLACES TO CHECK', '[about]', '    human    getTopScore', '    intent   One number: the highest {Scores.points}.',
    '    code     ' + ENTRY_FILE('getTopScore') + ' lines 5-9', '', 'THE CODE   ' + ENTRY_FILE('getTopScore'),
    '   1| # kavana:unit api:getTopScore', '   2| from kavana import db', '   3| ', '   4| ', '   5| # kavana:clause about', '   6| def getTopScore():', '   7|     found = db.rows(\'SELECT MAX("points") AS top FROM "Scores"\')',
    "   8|     return found[0]['top'] or 0", '   9| # kavana:end'].join('\n');
  ok(sheet.text.includes(unitPart), 'old: the sheet holds the three lines of the entry and the code of its file, whole, with line numbers');
  same('and its addresses: the clause about of the entry, and site/stack, for the protections of the server side', J([sheet.units, sheet.addresses]), J([['api:getTopScore'], ['api:getTopScore/about', 'site/stack']]));
} catch (e) { crashed(e); }

// ================================================================================================ the references of a unit, a table of a library, the words of stage 1, which calls hand a shape, the part Tables of an entry
section('16.1 the references that a unit holds');
try {
  const all = [an(ARCADE), an(HAND), an(FORMED), an(ON_HAND), EJ(), an(PLAIN)];
  const inside = (A, file, s, e) => A.refs.filter(r => r.file === file && r.s >= s && r.e <= e);
  const order = (A, list) => list.map(r => A.refs.indexOf(r)).join(',');
  let units = 0; const differ = [];
  all.forEach((A, i) => A.units.forEach(u => { units++; if (order(A, K.refsBetween(A, u.file, u.s, u.e)) !== order(A, inside(A, u.file, u.s, u.e))) differ.push(i + ' ' + u.id); }));
  ok(units > 50 && differ.length === 0, 'the references of a unit are the ones that stand inside its place, in the order of A.refs: ' + units + ' units, the ones that differ: ' + J(differ));
  const unordered = [];
  all.forEach((A, i) => A.units.forEach(u => { const l = inside(A, u.file, u.s, u.e); if (l.some((r, k) => k > 0 && l[k - 1].s > r.s)) unordered.push(i + ' ' + u.id); }));
  ok(unordered.length >= 4, 'some units hold references that are out of the order of their places (the rule above a column is read after its type), so that the two orders are told apart here: ' + J(unordered));
  let places = 0; const wrong = [];
  all.forEach((A, i) => A.refs.forEach(r => [[r.s, r.e], [r.s - 1, r.e + 1], [r.s + 1, r.e], [r.s, r.e - 1], [r.e, r.e + 5], [Math.max(0, r.s - 5), r.s]].forEach(pl => {
    places++;
    if (order(A, K.refsBetween(A, r.file, pl[0], pl[1])) !== order(A, inside(A, r.file, pl[0], pl[1]))) wrong.push(i + ' ' + r.name + ' ' + pl[0] + '-' + pl[1]);
  })));
  ok(places > 500 && wrong.length === 0, 'a place that starts or ends where a reference starts or ends, or one character off, holds the references that stand inside it: ' + places + ' places, wrong: ' + J(wrong.slice(0, 4)));
} catch (e) { crashed(e); }

section('16.1 a table of a library has no REST API');
try {
  const wordsInLibrary = { 'a word above the database of the library': EJ_LIB.replace('database BakeryData {', '@restApi\ndatabase BakeryData {'), 'a word above the table of the library': EJ_LIB.replace('    table Orders {', '    @restApiOData\n    table Orders {') };
  Object.keys(wordsInLibrary).forEach(label => {
    const A = K.analyzeFolder({ 'site.kav': EJ_SITE, 'lib/lib.kav': wordsInLibrary[label] });
    ok(A.files['lib/lib.kav'].diags.some(d => d.code === 'K219'), 'old: ' + label + ': stage 1 refuses it');
    same('old: ' + label + ': the contract of its table is the one of a table with no word', unitOf(A, 'table:TeamOne.Orders').contractText, 'bread:number');
    same(label + ': the file of entry points lists the two tables of the site, and not the table of the library', J(Object.keys(JSON.parse(text3(A)).tables)), J(['Scores', 'Ratings']));
  });
} catch (e) { crashed(e); }

// a site whose tables, entries and databases carry the REST word in each of the ways, and @auth in two of them
const REST1 = S(
  '@vue @python @tailwind',
  'website Mini {',
  '    page Home at "/" {',
  '        Hi()',
  '    }',
  '}',
  'webpart Hi() {',
  '    var h = new webpart({ human: "a hello", intent: "Says hello." })',
  '    return h',
  '}',
  '@sqlite',
  'database D {',
  '    @restApi',
  '    @auth',
  '    table Open {',
  '        a: number',
  '    }',
  '    @auth',
  '    table Closed {',
  '        a: number',
  '    }',
  '    @restApi',
  '    table Naked {',
  '        a: number',
  '    }',
  '}',
  '@sqlite',
  '@restApiOData',
  'database E {',
  '    table Via {',
  '        a: number',
  '    }',
  '}',
  'api {',
  '    @restApi',
  '    getOne({ human: "one", intent: "Gives one.", agent: "Plain." })',
  '    getTwo({ human: "two", intent: "Gives two.", agent: "Plain." })',
  '}',
  '@restApiOData',
  'api {',
  '    getThree({ human: "three", intent: "Gives three.", agent: "Plain." })',
  '}');
section('stage 1: what a REST word allows, what it asks, and what it uses');
try {
  const A = an(REST1);
  const said1 = A.files['site.kav'].diags.filter(d => /^K(032|402|403|500)$/.test(d.code)).map(d => d.code + ' ' + d.msg.split(/[,.:]/)[0]).sort();
  same('@auth above a table with the word asks for sign-in, and above a table with none it is misplaced; a table with the word and no @auth, and a table whose database has the word, are told so; an entry that no word reaches and no description names is never used, and one with the word of its own or of its api is used',
    J(said1), J([
      'K032 @auth belongs on a page',
      'K402 Sign-in is asked for and nothing says how people sign in',
      'K403 The table Naked has a REST API and no @auth',
      'K403 The table Via has a REST API and no @auth',
      "K500 The api entry 'getTwo' is declared but never used",
      "K500 The table 'Closed' is declared but never used"]));
  const hint = A.files['site.kav'].diags.find(d => d.code === 'K402') || {};
  same('the table with the word and @auth is the one that not everyone may use, and the one hint about how people sign in stands at its @auth',
    J([A.units.filter(u => u.clauses.some(c => c.key === 'access')).map(u => u.id), hint.sev, REST1.slice(hint.s, hint.e)]), J([['table:Open'], 'hint', '@auth']));
} catch (e) { crashed(e); }

// a function that takes one value, a list of a data shape, and a function that takes one value, a ready-made data shape
const LISTHAND = edit(edit(HAND, 'function saveTheLead(lead: Lead) {', 'function saveTheLead(lead: Lead[]) {'), '    Leads.add(lead)\n', '    "Keep every lead."\n');
const LIBHAND = S(
  '@vue @python @tailwind',
  'website Pals {',
  '    page Home at "/" {',
  '        Box()',
  '    }',
  '}',
  'function rememberPerson(person: WebpartsCommon.Person) {',
  '    "Keep the person."',
  '}',
  'webpart Box() {',
  '    var b = new webpart({ human: "a box", intent: "A box with a person." })',
  '    when {',
  '        human: "the visitor picks a person",',
  '        intent: "The visitor picks a person; person holds who.",',
  '        agent: "Send once."',
  '    } => rememberPerson(person)',
  '    return b',
  '}');
section('16.2 which calls hand a data shape to a function');
try {
  const L = an(LISTHAND);
  same('a function that takes one value, a list of a data shape: no call hands a shape to it', J(K.handOvers(L).map(h => h.fn)), J([]));
  ok(!HAND_SAID.test(briefOf(L, 'webpart:Contact')) && !HAND_SAID.test(briefOf(L, 'page:Home')), 'the briefs of the webpart and of the page that run it have no lines of a hand-over: a list is not handed over');
  same('the file of rules holds the shape that the list names, and no callback for it', J([Object.keys(JSON.parse(K.rulesFileText(L)).shapes), JSON.parse(K.rulesFileText(L)).callbacks]), J([['Lead'], {}]));
  const O = an(edit(HAND, 'function saveTheLead(lead: Lead) {', 'function saveTheLead(lead: Lead?) {'));
  same('a function that takes one value, a data shape that is optional: the calls hand it as they hand the shape that is not optional', J(K.handOvers(O).map(h => [h.fn, h.shape, h.param])), J(K.handOvers(an(HAND)).map(h => [h.fn, h.shape, h.param])));
  ok(briefOf(O, 'webpart:Contact').includes(S('    then saveTheLead(lead)', ...handed('        ', 'saveTheLead', 'Lead', LEAD_SAID))) && briefOf(O, 'page:Home').includes(S('WebpartsCommon.Button.onClick -> saveTheLead', ...handed('    ', 'saveTheLead', 'Lead', LEAD_SAID))),
    'and the brief writes the lines of a hand-over under the call and under the button');
  same('and the file of rules holds the shape, and the function as a callback', J([Object.keys(JSON.parse(K.rulesFileText(O)).shapes), JSON.parse(K.rulesFileText(O)).callbacks]), J([['Lead'], { saveTheLead: 'lead' }]));
  const P = an(LIBHAND);
  same('a function that takes one value, a ready-made data shape: a call of a webpart hands it', J(K.handOvers(P).map(h => [h.fn, h.shape, h.param])), J([['rememberPerson', 'WebpartsCommon.Person', 'person']]));
  ok(briefOf(P, 'webpart:Box').includes(S('    then rememberPerson(person)', ...handed('        ', 'rememberPerson', 'WebpartsCommon.Person', PERSON_BARE))),
    'and its brief writes the lines of a hand-over, with the fields of the ready-made shape, under the call');
  const field = (name, type, required) => S('      {', '        "field": ' + J(name) + ',', '        "type": ' + J(type) + ',', '        "required": ' + required + ',', '        "rules": []', '      }');
  same('and the file of rules holds the shape with its fields, and the function in callbacks', K.rulesFileText(P), S('{', '  "shapes": {', '    "WebpartsCommon.Person": [', [field('name', 'text', true), field('role', 'text', false), field('photo', 'image', false), field('bio', 'text', false)].join(',\n'), '    ]', '  },', '  "tables": {},', '  "callbacks": {', '    "rememberPerson": "person"', '  }', '}') + '\n');
  const E = EJ();
  same('functions that take a number and no shape: no call of a webpart or of a button hands a shape', J(K.handOvers(E).map(h => h.fn)), J([]));
  ok(!CALL_SAID.test(briefOf(E, 'webpart:Rater')) && !CALL_SAID.test(briefOf(E, 'page:Sign')), 'old: the briefs of the webpart and of the page that run them have no lines of a data shape under a call');
  same('old: the file of rules of that project holds the shape that its form collects and the callback of the form, and no more', J([Object.keys(JSON.parse(K.rulesFileText(E)).shapes), JSON.parse(K.rulesFileText(E)).callbacks]), J([['Entry'], { signTheBook: 'entry' }]));
} catch (e) { crashed(e); }

section('16.2 the brief of an api entry: the part Tables holds the tables that its lines name');
try {
  const A = an(edit(ARCADE, '    getAvgRating()\n', '    getAvgRating({ human: "the mean", intent: "The mean of {Ratings.stars}, after {refresh}.", agent: "One number." })\n'));
  same('an entry whose line names a table and a function depends on both', J(unitOf(A, 'api:getAvgRating').deps), J(['table:Ratings', 'function:refresh']));
  const part = /\n## Tables[^\n]*\n([^]*?)\n\n/.exec(briefOf(A, 'api:getAvgRating'));
  same('and the part Tables of its brief holds the table with its columns, and no function', part ? part[1] : '(no part Tables)', S('Ratings', '    stars: number', '    who: text'));
} catch (e) { crashed(e); }

// ================================================================================================ the part Data from the server for an entry that could not be read, and what verify counts
section('16.2 an entry that the review could not read: the part Data from the server says so');
try {
  const UNC = an(edit(ARCADE, '    getAvgRating()\n', '    getAvgRating({ human: "the mean", unclear: "the mean of what?" })\n'));
  ok(briefOf(UNC, 'webpart:Board').includes("[when:refresh]  the api entry getAvgRating\n    gives: UNCLEAR: the mean of what?\n"), 'a webpart whose clause names it: the line of the entry says UNCLEAR, with what the agent asked');
  ok(briefOf(UNC, 'api:getAvgRating').includes('\n## Gives                     (what comes back to the browser: exactly this, and nothing more of a table)\ngetAvgRating()\n    human   the mean\n    intent  UNCLEAR: the mean of what?\n'), 'and the brief of the entry says the same under Gives');
} catch (e) { crashed(e); }

// ================================================================================================ a call inside a block of actions
section('16.2: a call inside a block of actions that hands a data shape to a function');
try {
  const BLOCK = edit(HAND, '    } => saveTheLead(lead)\n', '    } => {\n        resetAll()\n        saveTheLead(lead)\n    }\n');
  const A = an(BLOCK);
  ok(briefOf(A, 'webpart:Contact').includes(S('    then { resetAll(); saveTheLead(lead) }', ...handed('        ', 'saveTheLead', 'Lead', LEAD_SAID)) + '\n'), 'the brief writes the lines of the hand-over under the line of the block, once, for the call of the block that hands the shape');
} catch (e) { crashed(e); }

// ================================================================================================ a function that takes a data shape together with other values
// run by a webpart and by a button: the shape comes after a tag. No function takes the shape alone here.
const MIXED = S(
  '@vue @python @tailwind',
  'website LeadDesk {',
  '    page Home at "/" {',
  '        Contact()',
  '        WebpartsCommon.Button(label: "Tag the usual", onClick: tagTheLead)',
  '    }',
  '}',
  'data Lead {',
  '    name: text',
  '    email: email',
  '    note: text?',
  '}',
  '@sqlite',
  'database Data {',
  '    table Leads {',
  '        @min(2) @max(30)',
  '        name: text',
  '        email: email',
  '        note: text?',
  '    }',
  '}',
  'function tagTheLead(tag: text, lead: Lead) {',
  '    Leads.add(lead)',
  '}',
  'function resetAll() {',
  '    "Remove every lead."',
  '}',
  'webpart Contact() {',
  '    var box = new webpart({ human: "a contact box", intent: "A box with a name and an e-mail." })',
  '    when {',
  '        human: "the visitor tags the box",',
  '        intent: "The visitor sends the filled box with a tag; tag holds the tag and lead holds what was filled in.",',
  '        agent: "Check it first."',
  '    } => tagTheLead(tag, lead)',
  '    when {',
  '        human: "the visitor resets",',
  '        intent: "The visitor clears the box.",',
  '        agent: "Nothing is kept."',
  '    } => resetAll()',
  '    return box',
  '}');
// the same project with a second button that runs a function that takes the shape alone
const BOTH = edit(edit(MIXED, '        WebpartsCommon.Button(label: "Tag the usual", onClick: tagTheLead)\n', '        WebpartsCommon.Button(label: "Tag the usual", onClick: tagTheLead)\n        WebpartsCommon.Button(label: "Send the usual", onClick: saveTheLead)\n'),
  'function resetAll() {', 'function saveTheLead(lead: Lead) {\n    Leads.add(lead)\n}\nfunction resetAll() {');
// the project of a call that gives a function a list of a data shape: a function that takes a list and nothing else, and a call
// of a webpart and a button that run it (the body keeps no row: a list is no row)
const LISTS = edit(edit(edit(edit(HAND, 'function saveTheLead(lead: Lead) {\n    Leads.add(lead)\n}', 'function saveTheLeads(leads: Lead[]) {\n    "Keep every lead."\n}'),
  'onClick: saveTheLead)', 'onClick: saveTheLeads)'), 'lead holds what was filled in.', 'leads holds what was filled in.'), '    } => saveTheLead(lead)\n', '    } => saveTheLeads(leads)\n');
// the project with both: a button that runs the function that takes a shape alone, and one that runs the function that takes a list
const LISTAND = edit(edit(HAND, '        WebpartsCommon.Button(label: "Send the usual", onClick: saveTheLead)\n', '        WebpartsCommon.Button(label: "Send the usual", onClick: saveTheLead)\n        WebpartsCommon.Button(label: "Send them all", onClick: saveTheLeads)\n'),
  'function resetAll() {', 'function saveTheLeads(leads: Lead[]) {\n    "Keep every lead."\n}\nfunction resetAll() {');
section('16.2 a call that gives a function a data shape together with other values: the brief says how to check it');
try {
  const MA = an(MIXED);
  same('the project has no error and no warning', J(MA.order.flatMap(f => MA.files[f].diags.filter(d => d.sev === 'error' || d.sev === 'warning').map(d => d.code))), J([]));
  const mc = briefOf(MA, 'webpart:Contact');
  ok(mc.includes(S('    then tagTheLead(tag, lead)', ...checkedOne('        ', 'lead', 'Lead', LEAD_SAID), '[when:resetAll]')),
    'the brief of the webpart writes, under the call that gives a function a tag and a shape, the fields of the shape and the line of the check');
  ok(!HAND_SAID.test(mc), 'and no line of a hand-over: the shape is not handed over on its own');
  ok(briefOf(MA, 'page:Home').includes(S('## Wiring', 'WebpartsCommon.Button.onClick -> tagTheLead', ...checkedOne('    ', 'lead', 'Lead', LEAD_SAID))),
    'the wiring of a button that runs such a function has the same two lines, with the name of the value');
  same('no call hands the shape alone to a function that takes a tag as well', J(K.handOvers(MA).map(h => h.fn)), J([]));
  const swapped = an(edit(edit(MIXED, 'function tagTheLead(tag: text, lead: Lead) {', 'function tagTheLead(lead: Lead, tag: text) {'), '    } => tagTheLead(tag, lead)\n', '    } => tagTheLead(lead, tag)\n'));
  ok(briefOf(swapped, 'webpart:Contact').includes(S('    then tagTheLead(lead, tag)', ...checkedOne('        ', 'lead', 'Lead', LEAD_SAID))), 'the shape first and the tag after it: the same lines');
  const named = an(edit(MIXED, '    } => tagTheLead(tag, lead)\n', '    } => tagTheLead(lead: filled, tag: tag)\n'));
  ok(briefOf(named, 'webpart:Contact').includes(S(...checkedOne('        ', 'filled', 'Lead', LEAD_SAID))), 'a value that the call gives by name: the line names the value that stands for the shape');
  const two = an(edit(edit(MIXED, 'function tagTheLead(tag: text, lead: Lead) {', 'function tagTheLead(tag: text, lead: Lead, other: Lead) {'), '    } => tagTheLead(tag, lead)\n', '    } => tagTheLead(tag, lead, other)\n'));
  ok(briefOf(two, 'webpart:Contact').includes(S('    then tagTheLead(tag, lead, other)', ...checkedOne('        ', 'lead', 'Lead', LEAD_SAID), ...checkedOne('        ', 'other', 'Lead', LEAD_SAID))),
    'a function that takes two shapes: the two lines for each, in the order of its values');
  const listed = an(edit(edit(MIXED, 'function tagTheLead(tag: text, lead: Lead) {', 'function tagTheLead(tag: text, lead: Lead[]) {'), '    Leads.add(lead)\n', '    "Keep every lead."\n'));
  ok(!HAND_SAID.test(briefOf(listed, 'webpart:Contact')) && !HAND_SAID.test(briefOf(listed, 'page:Home')) && !/^ *lead is a Lead\./m.test(briefOf(listed, 'webpart:Contact')) && !/^ *lead is a Lead\./m.test(briefOf(listed, 'page:Home')),
    'a function that takes a tag and a list of a data shape: no line of a hand-over, and not the line that checks one shape (the lines of a list are in the section of lists)');
  const plain = an(edit(edit(MIXED, 'function tagTheLead(tag: text, lead: Lead) {', 'function tagTheLead(tag: text, lead: text) {'), '    Leads.add(lead)\n', '    "Keep it."\n'));
  ok(!CALL_SAID.test(briefOf(plain, 'webpart:Contact')) && !CALL_SAID.test(briefOf(plain, 'page:Home')), 'a function that takes no shape: no line of a shape under its call or its button');
  const ready = an(edit(edit(LIBHAND, 'function rememberPerson(person: WebpartsCommon.Person) {', 'function rememberPerson(tag: text, person: WebpartsCommon.Person) {'), '    } => rememberPerson(person)\n', '    } => rememberPerson(tag, person)\n'));
  ok(briefOf(ready, 'webpart:Box').includes(S('    then rememberPerson(tag, person)', ...checkedOne('        ', 'person', 'WebpartsCommon.Person', PERSON_BARE))),
    'a ready-made data shape that comes after a tag: the fields of that shape, and the check');
  // a function that takes the shape and one more value, however small, is not given the shape alone
  const small = an(edit(HAND, 'function saveTheLead(lead: Lead) {', 'function saveTheLead(lead: Lead, note: text?) {'));
  const sc = briefOf(small, 'webpart:Contact');
  ok(sc.includes(S('    then saveTheLead(lead)', ...checkedOne('        ', 'lead', 'Lead', LEAD_SAID))) && !HAND_SAID.test(sc), 'a function that takes the shape and one value more, an optional one: the check, and no hand-over');
  ok(briefOf(small, 'page:Home').includes(S('WebpartsCommon.Button.onClick -> saveTheLead', ...checkedOne('    ', 'lead', 'Lead', LEAD_SAID))), 'and so is its button');
  same('and no call hands it the shape alone', J(K.handOvers(small).map(h => h.fn)), J([]));
  // the function that takes the shape alone keeps the lines of sendForm, beside the other
  const BA = an(BOTH);
  ok(briefOf(BA, 'page:Home').includes(S('WebpartsCommon.Button.onClick -> saveTheLead', ...handed('    ', 'saveTheLead', 'Lead', LEAD_SAID))), 'in a project with both, the function that takes the shape alone has the lines of a hand-over');
  ok(briefOf(BA, 'page:Home').includes(S('WebpartsCommon.Button.onClick -> tagTheLead', ...checkedOne('    ', 'lead', 'Lead', LEAD_SAID))), 'and the other has the check');
  same('only the function that takes the shape alone is handed it', J(K.handOvers(BA).map(h => h.fn)), J(['saveTheLead']));
} catch (e) { crashed(e); }

section('16.2 a call that gives a function a list of a data shape: the brief says how to check every item');
try {
  const LA = an(LISTS);
  same('the project has no error and no warning', J(LA.order.flatMap(f => LA.files[f].diags.filter(d => d.sev === 'error' || d.sev === 'warning').map(d => d.code))), J([]));
  const lc = briefOf(LA, 'webpart:Contact');
  ok(lc.includes(S('    then saveTheLeads(leads)', ...checkedList('        ', 'leads', 'Lead', 'saveTheLeads', LEAD_BARE), '[when:resetAll]')),
    'the brief of the webpart writes, under the call that gives a function a list of a data shape, the fields of the shape and the line that checks every item');
  ok(!HAND_SAID.test(lc) && !/^ *leads is a Lead\./m.test(lc), 'and no line of a hand-over, and not the line that checks one shape: a list is not handed over');
  ok(briefOf(LA, 'page:Home').includes(S('## Wiring', 'WebpartsCommon.Button.onClick -> saveTheLeads', ...checkedList('    ', 'leads', 'Lead', 'saveTheLeads', LEAD_BARE))),
    'the wiring of a button that runs such a function has the same two lines, with the name of the value');
  same('no call hands a shape alone to a function that takes a list', J(K.handOvers(LA).map(h => h.fn)), J([]));
  const variant = (header, call) => an(edit(edit(LISTS, 'function saveTheLeads(leads: Lead[]) {', header), '    } => saveTheLeads(leads)\n', '    } => ' + call + '\n'));
  const tagFirst = variant('function saveTheLeads(tag: text, leads: Lead[]) {', 'saveTheLeads(tag, leads)');
  ok(briefOf(tagFirst, 'webpart:Contact').includes(S('    then saveTheLeads(tag, leads)', ...checkedList('        ', 'leads', 'Lead', 'saveTheLeads', LEAD_BARE), '[when:resetAll]')), 'a tag in front of the list: the same lines');
  const tagAfter = variant('function saveTheLeads(leads: Lead[], tag: text) {', 'saveTheLeads(leads, tag)');
  ok(briefOf(tagAfter, 'webpart:Contact').includes(S('    then saveTheLeads(leads, tag)', ...checkedList('        ', 'leads', 'Lead', 'saveTheLeads', LEAD_BARE), '[when:resetAll]')), 'a tag behind the list: the same lines');
  ok(briefOf(tagFirst, 'page:Home').includes(S('WebpartsCommon.Button.onClick -> saveTheLeads', ...checkedList('    ', 'leads', 'Lead', 'saveTheLeads', LEAD_BARE))), 'and the button that runs it, which writes no value, has them with the name of the value');
  const named = variant('function saveTheLeads(tag: text, leads: Lead[]) {', 'saveTheLeads(leads: filled, tag: tag)');
  ok(briefOf(named, 'webpart:Contact').includes(S(...checkedList('        ', 'filled', 'Lead', 'saveTheLeads', LEAD_BARE))), 'a value that the call gives by name: the line names the value that stands for the list');
  const optional = variant('function saveTheLeads(leads: Lead[]?) {', 'saveTheLeads(leads)');
  ok(briefOf(optional, 'webpart:Contact').includes(S('    then saveTheLeads(leads)', ...checkedList('        ', 'leads', 'Lead', 'saveTheLeads', LEAD_BARE))), 'a list that is optional: the same lines');
  const two = variant('function saveTheLeads(leads: Lead[], more: Lead[]) {', 'saveTheLeads(leads, more)');
  ok(briefOf(two, 'webpart:Contact').includes(S('    then saveTheLeads(leads, more)', ...checkedList('        ', 'leads', 'Lead', 'saveTheLeads', LEAD_BARE), ...checkedList('        ', 'more', 'Lead', 'saveTheLeads', LEAD_BARE))),
    'a function that takes two lists: the lines for each, in the order of its values');
  const both = variant('function saveTheLeads(lead: Lead, leads: Lead[]) {', 'saveTheLeads(lead, leads)');
  ok(briefOf(both, 'webpart:Contact').includes(S('    then saveTheLeads(lead, leads)', ...checkedOne('        ', 'lead', 'Lead', LEAD_BARE), ...checkedList('        ', 'leads', 'Lead', 'saveTheLeads', LEAD_BARE))),
    'a shape and a list of it in one function: the check of the shape and the check of every item, in the order of its values');
  const texts = variant('function saveTheLeads(leads: text[]) {', 'saveTheLeads(leads)');
  ok(!CALL_SAID.test(briefOf(texts, 'webpart:Contact')) && !CALL_SAID.test(briefOf(texts, 'page:Home')), 'a list of text: no line of a shape under its call or its button');
  const people = an(edit(edit(LIBHAND, 'function rememberPerson(person: WebpartsCommon.Person) {', 'function rememberPerson(people: WebpartsCommon.Person[]) {'), 'person holds who.', 'people holds who.').replace('=> rememberPerson(person)', '=> rememberPerson(people)'));
  ok(briefOf(people, 'webpart:Box').includes(S('    then rememberPerson(people)', ...checkedList('        ', 'people', 'WebpartsCommon.Person', 'rememberPerson', PERSON_BARE))),
    'a list of a ready-made data shape: the fields of that shape, and the check of every item');
  // a function that takes a shape alone keeps the lines of sendForm, beside the function that takes a list
  const AND = an(LISTAND);
  ok(briefOf(AND, 'page:Home').includes(S('WebpartsCommon.Button.onClick -> saveTheLead', ...handed('    ', 'saveTheLead', 'Lead', LEAD_SAID))) && briefOf(AND, 'page:Home').includes(S('WebpartsCommon.Button.onClick -> saveTheLeads', ...checkedList('    ', 'leads', 'Lead', 'saveTheLeads', LEAD_SAID))),
    'in a project with both, the function that takes the shape alone has the lines of a hand-over and the function that takes a list has the check of every item');
  same('only the function that takes the shape alone is handed it, by the button and by the call of the webpart', J(K.handOvers(AND).map(h => h.fn)), J(['saveTheLead', 'saveTheLead']));
  same('the values that the browser checks itself: the list of a data shape, by the name of the value, for each call that runs the function', J(LA.clicks.map(c => [c.fn, K.shapesToCheck(LA, c).map(s => s.param + (s.list ? '[]' : ''))])), J([['saveTheLeads', ['leads[]']], ['resetAll', []], ['saveTheLeads', ['leads[]']], ['resetAll', []]]));
  const HA0 = an(HAND);
  same('and a call that hands a shape alone has none to check', J(HA0.clicks.map(c => K.shapesToCheck(HA0, c).length)), J(HA0.clicks.map(() => 0)));
} catch (e) { crashed(e); }

section('16.2 the file of rules holds every data shape that a function run by the browser takes');
try {
  const MA = an(MIXED), BA = an(BOTH);
  const shapesOf = (A) => Object.keys(JSON.parse(K.rulesFileText(A)).shapes);
  const callbacksOf = (A) => JSON.parse(K.rulesFileText(A)).callbacks;
  const formed = JSON.parse(OLD_RULES_FORMED); formed.callbacks = {};
  same('tagTheLead(tag, lead: Lead) puts Lead into shapes with its rules, as a form does, and the function is no callback', K.rulesFileText(MA), JSON.stringify(formed, null, 2) + '\n');
  same('a project with both functions: the shape once, and a callback for the function that takes the shape alone', J([shapesOf(BA), callbacksOf(BA)]), J([['Lead'], { saveTheLead: 'lead' }]));
  const withOrder = (src) => edit(src, '    note: text?\n}\n@sqlite\n', '    note: text?\n}\ndata Order {\n    item: text\n}\n@sqlite\n');
  const F2 = an(edit(withOrder(FORMED), 'function saveTheLead(lead: Lead) {', 'function saveTheLead(lead: Lead, other: Order) {'));
  same('a callback of a form that takes a second shape: both shapes, in the order of the source, and the callback names its first value', J([shapesOf(F2), callbacksOf(F2)]), J([['Lead', 'Order'], { saveTheLead: 'lead' }]));
  same('a shape that has no column to reach has no rule', J(JSON.parse(K.rulesFileText(F2)).shapes.Order || null), J([{ field: 'item', type: 'text', required: true, rules: [] }]));
  const lonely = an(edit(withOrder(MIXED), 'function resetAll() {', 'function lonely(order: Order) {\n    "Nothing."\n}\nfunction resetAll() {'));
  same('a function that nothing in the browser runs: its shape is not there', J(shapesOf(lonely)), J(['Lead']));
  const small = an(edit(HAND, 'function saveTheLead(lead: Lead) {', 'function saveTheLead(lead: Lead, note: text?) {'));
  same('a function that takes the shape and an optional value: the shape is there and the function is no callback', J([shapesOf(small), callbacksOf(small)]), J([['Lead'], {}]));
  const ready = an(edit(edit(LIBHAND, 'function rememberPerson(person: WebpartsCommon.Person) {', 'function rememberPerson(tag: text, person: WebpartsCommon.Person) {'), '    } => rememberPerson(person)\n', '    } => rememberPerson(tag, person)\n'));
  same('a ready-made shape that a function takes after a tag: its fields, as for a function that takes it alone, and no callback',
    J([JSON.parse(K.rulesFileText(ready)).shapes, callbacksOf(ready)]), J([JSON.parse(K.rulesFileText(an(LIBHAND))).shapes, {}]));
  const listed = an(edit(edit(MIXED, 'function tagTheLead(tag: text, lead: Lead) {', 'function tagTheLead(tag: text, lead: Lead[]) {'), '    Leads.add(lead)\n', '    "Keep every lead."\n'));
  same('a function that takes a tag and a list of a data shape: the shape is there, and the function is no callback', J([shapesOf(listed), callbacksOf(listed)]), J([['Lead'], {}]));
  // the shape that the type of a value names, whatever marks the type carries: Lead, Lead?, Lead[], Lead[]?
  const LEAD_FIELDS = [{ field: 'name', type: 'text', required: true, rules: [] }, { field: 'email', type: 'email', required: true, rules: [] }, { field: 'note', type: 'text', required: false, rules: [] }];
  const LA = an(LISTS);
  same('saveTheLeads(leads: Lead[]) puts Lead into shapes, with its fields, and the function is no callback', J([JSON.parse(K.rulesFileText(LA)).shapes, callbacksOf(LA)]), J([{ Lead: LEAD_FIELDS }, {}]));
  const marked = (type) => an(edit(LISTS, 'function saveTheLeads(leads: Lead[]) {', 'function saveTheLeads(leads: ' + type + ') {'));
  same('and so does a list that is optional, Lead[]?', J([JSON.parse(K.rulesFileText(marked('Lead[]?'))).shapes, callbacksOf(marked('Lead[]?'))]), J([{ Lead: LEAD_FIELDS }, {}]));
  same('and a value that is one shape, Lead, and one that is optional, Lead?: the shape, and the function is a callback of the first value', J([shapesOf(marked('Lead')), callbacksOf(marked('Lead')), shapesOf(marked('Lead?')), callbacksOf(marked('Lead?'))]), J([['Lead'], { saveTheLeads: 'leads' }, ['Lead'], { saveTheLeads: 'leads' }]));
  same('a list of text is no shape', J([shapesOf(marked('text[]')), callbacksOf(marked('text[]'))]), J([[], {}]));
  const lonelyList = an(edit(withOrder(MIXED), 'function resetAll() {', 'function lonely(orders: Order[]) {\n    "Nothing."\n}\nfunction resetAll() {'));
  same('a function that nothing in the browser runs, with a list of a shape: its shape is not there', J(shapesOf(lonelyList)), J(['Lead']));
  const twoLists = an(edit(withOrder(LISTS), 'function saveTheLeads(leads: Lead[]) {', 'function saveTheLeads(leads: Lead[], orders: Order[]) {'));
  same('a function that takes two lists of two shapes: both shapes, in the order of the source', J(shapesOf(twoLists)), J(['Lead', 'Order']));
  const people = an(edit(edit(LIBHAND, 'function rememberPerson(person: WebpartsCommon.Person) {', 'function rememberPerson(people: WebpartsCommon.Person[]) {'), 'person holds who.', 'people holds who.').replace('=> rememberPerson(person)', '=> rememberPerson(people)'));
  same('a list of a ready-made shape: its fields, as for a function that takes the shape alone, and no callback', J([JSON.parse(K.rulesFileText(people)).shapes, callbacksOf(people)]), J([JSON.parse(K.rulesFileText(an(LIBHAND))).shapes, {}]));
} catch (e) { crashed(e); }

// ================================================================================================ a call of an on clause, a block of actions and a button of the layout
const ONM = edit(edit(ON_HAND, 'function keepTheLead(lead: Lead) {', 'function keepTheLead(tag: text, lead: Lead) {'), '    on sent(lead) => keepTheLead(lead)\n', '    on sent(lead) => keepTheLead("x", lead)\n');
const BLOCKM = edit(MIXED, '    } => tagTheLead(tag, lead)\n', '    } => {\n        resetAll()\n        tagTheLead(tag, lead)\n    }\n');
const BLOCKB = edit(BOTH, '    } => tagTheLead(tag, lead)\n', '    } => {\n        saveTheLead(lead)\n        tagTheLead(tag, lead)\n    }\n');
const ONL = edit(edit(edit(ON_HAND, '    sent(lead: Lead)', '    sent(leads: Lead[])'), 'function keepTheLead(lead: Lead) {\n    Leads.add(lead)\n}', 'function keepTheLeads(leads: Lead[]) {\n    "Keep every lead."\n}'), '    on sent(lead) => keepTheLead(lead)\n', '    on sent(leads) => keepTheLeads(leads)\n');
const BLOCKL = edit(LISTS, '    } => saveTheLeads(leads)\n', '    } => {\n        resetAll()\n        saveTheLeads(leads)\n    }\n');
const LAYM = edit(edit(MIXED, '        WebpartsCommon.Button(label: "Tag the usual", onClick: tagTheLead)\n', ''), '    page Home at "/" {\n', '    layout {\n        WebpartsCommon.Button(label: "Tag the usual", onClick: tagTheLead)\n        body\n    }\n    page Home at "/" {\n');
const LAYH = edit(edit(HAND, '        WebpartsCommon.Button(label: "Send the usual", onClick: saveTheLead)\n', ''), '    page Home at "/" {\n', '    layout {\n        WebpartsCommon.Button(label: "Send the usual", onClick: saveTheLead)\n        body\n    }\n    page Home at "/" {\n');
const LAYR = edit(HAND, '    page Home at "/" {\n', '    layout {\n        WebpartsCommon.Button(label: "Reset", onClick: resetAll)\n        body\n    }\n    page Home at "/" {\n');
const BODY_LINE = '2. body      <- the current page appears here';
section('16.2 a call of an on clause and a call inside a block of actions that give a function a data shape with other values');
try {
  const OM = an(ONM);
  ok(briefOf(OM, 'webpart:Pad').includes(S('    when sent arrives → keepTheLead("x", lead)', ...checkedOne('        ', 'lead', 'Lead', NAME_SAID))), 'an on clause with a call: the fields and the check stand under its call line');
  ok(!HAND_SAID.test(briefOf(OM, 'webpart:Pad')), 'and no line of a hand-over');
  const BM = an(BLOCKM);
  ok(briefOf(BM, 'webpart:Contact').includes(S('    then { resetAll(); tagTheLead(tag, lead) }', ...checkedOne('        ', 'lead', 'Lead', LEAD_SAID)) + '\n'), 'a block of actions: the lines once, for the call of the block that takes the shape with a tag');
  const BB = an(BLOCKB);
  ok(briefOf(BB, 'webpart:Contact').includes(S('    then { saveTheLead(lead); tagTheLead(tag, lead) }', ...handed('        ', 'saveTheLead', 'Lead', LEAD_SAID), ...checkedOne('        ', 'lead', 'Lead', LEAD_SAID))),
    'a block with a call of each kind: the lines of each, in the order of the calls');
  // a call that gives a list of a data shape, in an on clause and in a block of actions
  const OL = an(ONL);
  ok(briefOf(OL, 'webpart:Pad').includes(S('    when sent arrives → keepTheLeads(leads)', ...checkedList('        ', 'leads', 'Lead', 'keepTheLeads', ['name: text']))), 'an on clause with a call that gives a list of a data shape: the fields and the check of every item stand under its call line');
  ok(!HAND_SAID.test(briefOf(OL, 'webpart:Pad')), 'and no line of a hand-over');
  const BL = an(BLOCKL);
  ok(briefOf(BL, 'webpart:Contact').includes(S('    then { resetAll(); saveTheLeads(leads) }', ...checkedList('        ', 'leads', 'Lead', 'saveTheLeads', LEAD_BARE)) + '\n'), 'a block of actions: the lines once, for the call of the block that gives the list');
} catch (e) { crashed(e); }

section('16.2 a button of the layout that runs a function that takes a data shape');
try {
  const sited = (src) => briefOf(an(src), 'site');
  ok(sited(LAYH).includes(S('1. WebpartsCommon.Button(label: "Send the usual", onClick: saveTheLead)', ...handed('    ', 'saveTheLead', 'Lead', LEAD_SAID), BODY_LINE)), 'a button of the layout that runs a function that takes the shape alone: the lines of a hand-over stand under its line');
  ok(sited(LAYM).includes(S('1. WebpartsCommon.Button(label: "Tag the usual", onClick: tagTheLead)', ...checkedOne('    ', 'lead', 'Lead', LEAD_SAID), BODY_LINE)), 'a button that runs a function that takes the shape with a tag: the fields and the check');
  ok(sited(LAYR).includes(S('1. WebpartsCommon.Button(label: "Reset", onClick: resetAll)', BODY_LINE)), 'a button that runs a function that takes no shape: no line under it');
  // a button of the layout that runs a function that takes a list of a data shape
  const LAYL = edit(edit(LISTS, '        WebpartsCommon.Button(label: "Send the usual", onClick: saveTheLeads)\n', ''), '    page Home at "/" {\n', '    layout {\n        WebpartsCommon.Button(label: "Send the usual", onClick: saveTheLeads)\n        body\n    }\n    page Home at "/" {\n');
  ok(sited(LAYL).includes(S('1. WebpartsCommon.Button(label: "Send the usual", onClick: saveTheLeads)', ...checkedList('    ', 'leads', 'Lead', 'saveTheLeads', LEAD_BARE), BODY_LINE)), 'a button of the layout that runs a function that takes a list of a data shape: the fields and the check of every item stand under its line');
} catch (e) { crashed(e); }

// ================================================================================================ the site as a unit of the browser side
const SITEMOOD = edit(ARCADE, '        primary: #2F5D50\n', S('        primary: #2F5D50', '        mood: {', '            human: "calm, and it shows the top score",', '            intent: "A calm look; the header shows {getTopScore} and the rows of {Ratings}.",', '            agent: "Keep it small."', '        }') + '\n');
const moodOf = (mood) => edit(ARCADE, '        primary: #2F5D50\n', '        primary: #2F5D50\n        mood: ' + mood + '\n');
section('16.2 the site: the mood asks for no data, so the brief of the site has no part Data from the server');
try {
  const SA = an(SITEMOOD);
  const site = briefOf(SA, 'site');
  const heads = (b) => b.split('\n').filter(l => l.startsWith('## ')).map(l => l.slice(3).split(/\s{2,}/)[0]);
  same('the brief of a site whose mood names an entry and a table with a REST API: its parts, and none of them is Data from the server', J(heads(site)), J(['How to read a description', 'Technology', 'Theme', 'Pages', 'Think secure', 'Clause keys', 'Freedom']));
  ok(!/the api entry |REST API/.test(site), 'and the brief says nothing of an api entry to ask for, or of a REST API');
  ok(site.includes(S('mood', '    human   calm, and it shows the top score', '    intent  A calm look; the header shows {getTopScore} and the rows of {Ratings}.', '    agent   Keep it small.', '', '## Pages')), 'the mood stands in the part Theme as it is written, and the part Pages follows it');
  ok(!/Data from the server/.test(briefOf(an(moodOf('{ human: "calm", intent: "A calm look; the rows of {Ratings}.", agent: "Small." }')), 'site')), 'a mood that names a table with a REST API only: no such part');
  ok(!/Data from the server/.test(briefOf(an(moodOf('{ human: "calm", intent: "A calm look with {getBest}.", agent: "Small." }')), 'site')), 'a mood that names an entry only: no such part');
  ok(/## Data from the server/.test(briefOf(SA, 'webpart:Board')) && /## Data from the server/.test(briefOf(SA, 'page:Home')), 'the webpart and the page whose words name an entry have the part, as they had');
} catch (e) { crashed(e); }

// ================================================================================================ stage 1: where an api entry may be named in braces
const F_SAYS = (name) => "'" + name + "' is an api entry: it gives data to the browser. A function runs on the server and reads the table itself.";
const ASK_SAYS = (name) => "'" + name + "' is an api entry: it gives data to the browser. Only the words of a webpart, of a when or of an on can ask for it.";
const k218Of = (src) => { const A = an(src); return A.order.flatMap(f => A.files[f].diags.filter(d => d.code === 'K218').sort((a, b) => a.s - b.s).map(d => ({ sev: d.sev, msg: d.msg, at: A.files[f].text.slice(d.s, d.e) }))); };
const asks = (name) => ({ sev: 'error', msg: ASK_SAYS(name), at: '{' + name + '}' });
const fsays = (name) => ({ sev: 'error', msg: F_SAYS(name), at: '{' + name + '}' });
const ONE_ENTRY = S('api { getTopScore({ human: "the top", intent: "One number.", agent: "Plain." }) }', '@sqlite', 'database D { table Scores { points: number } }');
const BOXOPEN = '    var b = new webpart({ human: "a box", intent: "A box." })';
const inBoard = (...body) => S('@vue @python @tailwind', 'website S { page H at "/" { Box() } }', 'function saveIt(name: text) {', '    "Keep it."', '}', 'webpart Box() {', ...body, '}', ONE_ENTRY);
section('stage 1 (K218): an api entry that a description names in braces, where that description cannot ask for it');
try {
  same('the mood of the theme names an entry in its intent line: the error, over the name in braces, and the table that it names is no error', J(k218Of(SITEMOOD)), J([asks('getTopScore')]));
  same('an entry in an agent line of the mood', J(k218Of(moodOf('{ human: "calm", intent: "A calm look.", agent: "Show {getBest} in the header." }'))), J([asks('getBest')]));
  same('two entries in the lines of one mood: one error for each, in the order of the text', J(k218Of(moodOf('{ human: "calm", intent: "A calm look with {getBest} and {getTopScore}.", agent: "Small." }'))), J([asks('getBest'), asks('getTopScore')]));
  same('the same entry in the intent line and in an agent line: one error for each', J(k218Of(moodOf('{ human: "calm", intent: "A calm look with {getBest}.", agent: "Show {getBest}." }'))), J([asks('getBest'), asks('getBest')]));
  same('no error for a name in the human line of the mood', J(k218Of(moodOf('{ human: "calm, with {getBest}", intent: "A calm look.", agent: "Small." }'))), J([]));
  same('and none for a mood written as one short text', J(k218Of(moodOf('"calm and small, with {getBest}"'))), J([]));
  same('and none for a table, with a REST API or not, or for a name that is no entry', J(k218Of(moodOf('{ human: "calm", intent: "A look; the rows of {Ratings}, {Scores} and {getBestt}.", agent: "Small." }'))), J([]));
  // the server side keeps its own text
  const fn = S('@vue @python @tailwind', 'website S { page H at "/" { } }', 'function readIt(x: text) { human: "h", intent: "Reads {getTopScore} first." }', ONE_ENTRY);
  same('a function that names an entry: the text of F, as it was', J(k218Of(fn)), J([fsays('getTopScore')]));
  same('another entry that names an entry: the text of F too', J(k218Of(S('@vue @python @tailwind', 'website S { page H at "/" { } }', 'api {', '    getTopScore({ intent: "One number." })', '    getBest({ intent: "Takes {getTopScore} and adds one." })', '}', '@sqlite', 'database D { table Scores { points: number } }'))), J([fsays('getTopScore')]));
  same('and a function that names an entry and a mood that names the same entry, in one project: each gets its own text', J(k218Of(S(SITEMOOD, 'function readIt(x: text) { human: "h", intent: "Reads {getTopScore} first." }'))), J([asks('getTopScore'), fsays('getTopScore')]));
  // the words of a webpart, of a when and of an on may ask for an entry
  same('the words of a webpart of its own, the words of a webpart that stands in a page, and the words of a when line: no error', J(k218Of(ARCADE)), J([]));
  const whenAct = inBoard(BOXOPEN, '    when {', '        human: "the visitor taps",', '        intent: "The visitor taps."', '    } => { human: "show the top", intent: "Shows {getTopScore}.", agent: "Small." }', '    return b');
  same('the words that are the act of a when', J(k218Of(whenAct)), J([]));
  const onAct = S('@vue @python @tailwind', 'website S { page H at "/" { Dancer() } }', 'interface I_Go "Go." { go(duration: ms) }', 'webpart Dancer() implements I_Go {', BOXOPEN, '    on go(duration) => { human: "show it", intent: "Shows {getTopScore}.", agent: "Small." }', '    return b', '}', ONE_ENTRY);
  same('the words that are the act of an on', J(k218Of(onAct)), J([]));
  const inLayout = S('@vue @python @tailwind', 'website S {', '    layout {', '        webpart({ human: "a header", intent: "Shows {getTopScore}.", agent: "Small." })', '        body', '    }', '    page H at "/" { }', '}', ONE_ENTRY);
  same('the words of a webpart of the layout', J(k218Of(inLayout)), J([]));
  const aWhen = inBoard(BOXOPEN, '    when {', '        human: "the visitor taps",', '        intent: "The visitor taps; {getTopScore} is asked again.",', '        agent: "Small."', '    } => saveIt("x")', '    return b');
  same('the words of a when line, in its intent line and in its agent line', J([k218Of(aWhen), k218Of(edit(aWhen, 'agent: "Small."', 'agent: "Show {getTopScore}."'))]), J([[], []]));
  // the other descriptions of the browser side cannot: an image that is described in words, a value that is described in words in a call, a description in a call that names nothing known
  same('an image described in words, in the call of a ready-made webpart', J(k218Of(inBoard('    WebpartsCommon.Image(src: { human: "a picture of the top", intent: "The picture for {getTopScore}.", agent: "Small." })'))), J([asks('getTopScore')]));
  same('a value described in words, in the call of a function inside a when', J(k218Of(inBoard(BOXOPEN, '    when {', '        human: "the visitor taps",', '        intent: "The visitor taps."', '    } => saveIt(name: { human: "the top", intent: "The name from {getTopScore}.", agent: "Short." })', '    return b'))), J([asks('getTopScore')]));
  same('a description in the call of a library that is not there', J(k218Of(inBoard(BOXOPEN, '    Nope.Thing(name: { human: "x", intent: "Shows {getTopScore}.", agent: "Small." })', '    return b'))), J([asks('getTopScore')]));
  // the error says nothing more: the entry is no use of the mood, and no other message comes from the name
  const moodCodes = (src) => { const A = an(src); return A.order.flatMap(f => A.files[f].diags.filter(d => d.sev === 'error' || d.sev === 'warning').map(d => d.code)); };
  same('the mood that names an entry: one error, K218, and no other error or warning than the project has without the mood', J(moodCodes(SITEMOOD).sort()), J(moodCodes(ARCADE).concat(['K218']).sort()));
} catch (e) { crashed(e); }

section('stage 1 (K218): the catalog says what the number is about, for both texts');
try {
  const m = K.MESSAGES.K218;
  same('the about of K218', m.about, 'An api entry is named in braces inside a description that cannot ask for it: a description of the server side, or one that is not the words of a webpart, of a when or of an on. It gives data to the browser.');
  ok(m.kinds === 'error' && /^[A-Z]/.test(m.about) && /\.$/.test(m.about) && m.about.length <= 260, 'and it is an error, starts with a capital letter, ends with a full stop and has at most 260 characters (' + m.about.length + ')');
} catch (e) { crashed(e); }

section('16.1 the site: what its unit holds in deps when the mood names an entry and a table');
try {
  const SA = an(SITEMOOD), A0 = an(ARCADE);
  same('a mood that names an entry and a table with a REST API: the unit holds the table, as it holds any name that its words name, and no entry from the mood (the entry that a page names stays)', J(unitOf(SA, 'site').deps), J(['table:Ratings', 'webpart:Board', 'webpart:Greeting', 'api:getBest']));
  same('a site with no mood holds the rest', J(unitOf(A0, 'site').deps), J(['webpart:Board', 'webpart:Greeting', 'api:getBest']));
  same('a mood that names an entry only: the unit holds no entry from it', J(unitOf(an(moodOf('{ human: "calm", intent: "A calm look with {getTopScore}.", agent: "Small." }')), 'site').deps), J(['webpart:Board', 'webpart:Greeting', 'api:getBest']));
  same('a mood that names a table with a REST API only: the unit holds the table', J(unitOf(an(moodOf('{ human: "calm", intent: "A calm look; the rows of {Ratings}.", agent: "Small." }')), 'site').deps), J(['table:Ratings', 'webpart:Board', 'webpart:Greeting', 'api:getBest']));
  const built = K.snapshotOf(SA);
  const plan = (src) => K.computePlan(an(src), built);
  const p = plan(edit(SITEMOOD, 'intent: "One number: the highest {Scores.points}."', 'intent: "One number: the highest {Scores.points}. Zero when there is none."'));
  ok(p.ripple.some(r => r.id === 'webpart:Board') && !p.ripple.some(r => r.id === 'site'), 'a change of the lines of the entry that the mood names: the webpart that names it is checked again and the site is not: ' + J(idsOf(p.ripple)));
  const q = plan(edit(SITEMOOD, '        who: text\n', '        who: text?\n'));
  ok(q.ripple.some(r => r.id === 'site'), 'a change of the table that the mood names: the site is checked again: ' + J(idsOf(q.ripple)));
} catch (e) { crashed(e); }

// ================================================================================================ the site: the descriptions that stand in its layout
const inLayoutOf = (...stmts) => edit(ARCADE, '    page Home at "/" {\n', S('    layout {', ...stmts, '        body', '    }', '    page Home at "/" {') + '\n');
const HEADER_WORDS = '        webpart({ human: "a header", intent: "Shows {getTopScore}, the rows of {Ratings} and the names in {Scores}.", agent: "Small." })';
const LAYWORDS = inLayoutOf(HEADER_WORDS);
const LAYWHEN = inLayoutOf('        when {', '            human: "the visitor asks again",', '            intent: "The visitor taps refresh; {getAvgRating} is asked again.",', '            agent: "Show that it is loading."', '        } => refresh()');
const headsOfBrief = (b) => b.split('\n').filter(l => l.startsWith('## ')).map(l => l.slice(3).split(/\s{2,}/)[0]);
const keysOfPart = (brief) => partNamed(brief, '## Data from the server').split('\n').filter(l => l.startsWith('[')).join('\n');
section('16.2 the site: the descriptions that stand in its layout may name data, and the brief of the site says it under the key of the clause layout');
try {
  const AL = an(LAYWORDS), bl = briefOf(AL, 'site');
  same('a layout whose webpart in words names an entry, a table with a REST API and a table with none: the parts of the brief of the site, the part Data from the server right after the part Layout', J(headsOfBrief(bl)), J(['Technology', 'Theme', 'Layout', 'Data from the server', 'Pages', 'Think secure', 'Clause keys', 'Freedom']));
  same('the part holds one block for each name that the layout names, under the key of the clause layout, and none for the table with no REST API',
    partNamed(bl, '## Data from the server'),
    S(DATA, ASKS('layout', 'getTopScore'), '    gives: One number: the highest {Scores.points}.', CRUD('layout', 'Ratings'), '    stars: number   rules: at least 1 · at most 5', '    who: text   rules: a scan for injections', REST_LINE));
  same('the key of the blocks is a clause key of the site, as the part Clause keys lists it', partNamed(bl, '## Clause keys'), S(CLAUSE_KEYS, '[theme]  [layout]  [routes]'));
  same('the page of the same project has its own part, and the names of the layout are not in it', partNamed(briefOf(AL, 'page:Home'), '## Data from the server'), partNamed(briefOf(an(ARCADE), 'page:Home'), '## Data from the server'));
  const two = an(inLayoutOf('        webpart({ human: "a header", intent: "Shows {getTopScore}.", agent: "Small." })', '        webpart({ human: "a footer", intent: "Shows {getTopScore} and {getBest}.", agent: "Small." })'));
  same('two descriptions of the layout that name the same entry: one block for it, and the other entry after it, in the order of the source', keysOfPart(briefOf(two, 'site')), S(ASKS('layout', 'getTopScore'), ASKS('layout', 'getBest')));
  same('a when line of the layout whose description names an entry: the part, under the key of the clause layout', partNamed(briefOf(an(LAYWHEN), 'site'), '## Data from the server'), S(DATA, ASKS('layout', 'getAvgRating'), '    gives: (not reviewed yet)'));
  const nested = an(inLayoutOf('        WebpartsCommon.Section(title: "Top") {', '            webpart({ human: "a header", intent: "Shows {getTopScore}.", agent: "Small." })', '        }'));
  same('a webpart in words that stands inside another webpart of the layout', keysOfPart(briefOf(nested, 'site')), ASKS('layout', 'getTopScore'));
  ok(!/Data from the server/.test(briefOf(an(inLayoutOf('        webpart({ human: "a header", intent: "Shows the title.", agent: "Small." })')), 'site')), 'a layout whose webpart in words names nothing: no part');
  ok(!/Data from the server/.test(briefOf(an(inLayoutOf('        webpart({ human: "a header", intent: "Shows the names in {Scores}.", agent: "Small." })')), 'site')), 'a table with no REST API that the layout names is only a name: no part');
  ok(!/Data from the server/.test(briefOf(an(inLayoutOf('        WebpartsCommon.Button(label: "Again", onClick: refresh)')), 'site')), 'a layout with a button and no description: no part');
  ok(!/Data from the server/.test(briefOf(an(ARCADE), 'site')), 'a site with no layout: no part');
  // the description of a when line is read, and the words of its act are not: the layout is read as a webpart is
  const actWords = ['    when {', '        human: "the visitor asks again",', '        intent: "The visitor taps refresh.",', '        agent: "Small."', '    } => { human: "show it", intent: "Shows {getAvgRating}.", agent: "Small." }'];
  ok(!/Data from the server/.test(briefOf(an(inLayoutOf(...actWords.map(l => '    ' + l))), 'site')) && !/Data from the server/.test(briefOf(an(inBoard(BOXOPEN, ...actWords, '    return b')), 'webpart:Box')), 'a when line whose act is words that name an entry: no part, in the layout as in a webpart');
  // the mood of the same site stays what it is: it asks for no data, so the part holds what the layout names and nothing of the mood
  const both = an(edit(LAYWORDS, '        primary: #2F5D50\n', S('        primary: #2F5D50', '        mood: {', '            human: "calm",', '            intent: "A calm look; the header shows {getBest} and the rows of {Logs}.",', '            agent: "Small."', '        }') + '\n'));
  same('a site whose mood and whose layout both name data: the part holds the names of the layout, and nothing of the mood', keysOfPart(briefOf(both, 'site')), S(ASKS('layout', 'getTopScore'), CRUD('layout', 'Ratings')));
  same('and the mood is told by K218: the entry that it names is an error, and the layout is no reason for another', J(k218Of(edit(LAYWORDS, '        primary: #2F5D50\n', S('        primary: #2F5D50', '        mood: {', '            human: "calm",', '            intent: "A calm look with {getBest}.",', '            agent: "Small."', '        }') + '\n')).map(e => e.at)), J(['{getBest}']));
  // the unit of the site depends on what its layout names: a change of the entry puts the site in the ripple
  const builtL = K.snapshotOf(AL);
  const pl = K.computePlan(an(edit(LAYWORDS, 'intent: "One number: the highest {Scores.points}."', 'intent: "One number: the highest {Scores.points}. Zero when there is none."')), builtL);
  ok(pl.ripple.some(r => r.id === 'site'), 'the unit of the site depends on the entry that its layout names: a change of the lines of the entry puts the site in the ripple: ' + J(idsOf(pl.ripple)));
} catch (e) { crashed(e); }

// ================================================================================================ the built tool
section('the built tool: the brief of an api entry');
try {
  const tool = process.env.KAVANA_TOOL || path.join(dir, '..', '..', 'claude-plugin', 'tool', 'kavana.mjs');
  ok(fs.existsSync(tool), 'the built tool is there (node build-cli.mjs ../../claude-plugin/tool builds it)');
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'kavana-entry-'));
  const homeOfTool = fs.mkdtempSync(path.join(os.tmpdir(), 'kavana-entry-home-'));   // the tool never writes into the home folder of whoever runs this
  try {
    fs.mkdirSync(path.join(folder, 'src'), { recursive: true });
    fs.writeFileSync(path.join(folder, 'src', 'site.kav'), ARCADE);
    const run = (...args) => { const r = spawnSync(process.execPath, [tool, ...args, '--dir', folder, '--date', '2026-12-15'], { encoding: 'utf8', timeout: 60000, killSignal: 'SIGKILL', env: Object.assign({}, process.env, { KAVANA_HOME: homeOfTool }) }); return { out: String(r.stdout || ''), err: String(r.stderr || ''), status: r.status }; };
    const b = run('brief', 'api:getTopScore');
    same('kavana brief api:getTopScore prints the brief of the entry', b.out.replace(/\s+$/, ''), briefOf(an(ARCADE), 'api:getTopScore'));
    const w = run('brief', 'webpart:Board');
    ok(w.out.includes(DATA) && w.out.includes(ASKS('webpart:1', 'getTopScore')), 'kavana brief webpart:Board carries the part Data from the server');
    ok(b.status === 0 && w.status === 0 && b.err.trim() === '' && w.err.trim() === '', 'and both end with exit 0 and nothing on the error stream');
  } finally { fs.rmSync(folder, { recursive: true, force: true }); fs.rmSync(homeOfTool, { recursive: true, force: true }); }
} catch (e) { crashed(e); }

// ------------------------------------------------------------------------------------------------ the end
// ================================================================================================ the names of a REST table, the file of entry points, and sign-in
section('stage 1: a REST table has no column named id in any mix of capitals, and no hint when it has a REST word');
try {
  const HEAD = ['@vue @python @tailwind', 'website Mini {', '    page Home at "/" {', '        Hi()', '    }', '}', 'webpart Hi() {', '    var h = new webpart({ human: "a hello", intent: "Says hello." })', '    return h', '}'];
  const KEYS = (w, cols) => S(...HEAD, '@sqlite', 'database D {', '    @' + w, '    table Ratings { ' + cols + ' }', '}');
  const k217 = (src) => an(src).files['site.kav'].diags.filter(d => d.code === 'K217').map(d => d.msg);
  const ID_SAID = (w) => (w === 'restApiOData' ? '@restApiOData' : '@restApi') + ' gives every row of the table a key named id, so the table Ratings cannot have a column of that name. Rename the column.';
  for (const w of ['restApi', 'restApiOData']) {
    for (const name of ['id', 'Id', 'ID', 'iD']) same('a column ' + name + ' of a table with @' + w + ' is given the sentence of id', J(k217(KEYS(w, name + ': number'))), J([ID_SAID(w)]));
    for (const name of ['rowid', 'RowId', 'OID', '_rowid_', '_ROWID_']) same('a column ' + name + ' of a table with @' + w + ' is given nothing', J(k217(KEYS(w, name + ': number'))), J([]));
    same('a column ident, idx or rowid2 of a table with @' + w + ' is given nothing', J(k217(KEYS(w, 'ident: number, idx: number, rowid2: number'))), J([]));
  }
  const hints = (src) => an(src).files['site.kav'].diags.filter(d => d.code === 'K500').map(d => d.msg);
  same('a table with a REST word is not declared but never used; a table with no REST word is', J(hints(S(...HEAD, '@sqlite', 'database D {', '    @restApi', '    table Shelf { a: number }', '}', '@sqlite', 'database E {', '    table Closed { a: number }', '}'))), J(["The table 'Closed' is declared but never used."]));
} catch (e) { crashed(e); }

section('the sign-in entries and tables: the api entry and the table with a REST API that have @auth say who may use them, each in a clause of its own');
const SIGN_IN = S(
    'role Owner "the one who runs the shop."',
    '@vue @python @tailwind',
    'website Shop {',
    '    page Home at "/" {',
    '        Shelf()',
    '    }',
    '}',
    'webpart Shelf() {',
    '    var shelf = new webpart({ human: "the best score", intent: "Shows {getTopScore}." })',
    '    return shelf',
    '}',
    '@sqlite',
    'database Data {',
    '    @restApi',
    '    @auth(Owner)',
    '    table Scores {',
    '        points: number',
    '    }',
    '}',
    '@auth',
    'api {',
    '    getTopScore({ human: "the best score", intent: "One number." })',
    '}');
try {
  const access = an(SIGN_IN).units.reduce((all, u) => all.concat(u.clauses.filter(c => c.key === 'access').map(c => u.id + ': ' + c.text)), []);
  same('the table with a REST API and @auth and the api entry with @auth, each with who may use it, the role of the table too, and no other unit', J(access), J(['table:Scores: signed-in visitors with the role Owner', 'api:getTopScore: signed-in visitors']));
  same('a page without @auth is not listed, and a page with it is: no page asks here', J(K.signInPages(an(SIGN_IN)).length), J(0));
} catch (e) { crashed(e); }

section('the built tool: an api entry and a table that have @auth stop nothing, and the list of entry points says who may use them');
const toolFolders = [];
try {
  const tool = process.env.KAVANA_TOOL || path.join(dir, '..', '..', 'claude-plugin', 'tool', 'kavana.mjs');
  const homeOfTool = fs.mkdtempSync(path.join(os.tmpdir(), 'kavana-home-'));
  toolFolders.push(homeOfTool);
  const runIn = (folder, ...args) => { const r = spawnSync(process.execPath, [tool, ...args, '--dir', folder, '--date', '2026-12-15'], { encoding: 'utf8', timeout: 60000, killSignal: 'SIGKILL', env: Object.assign({}, process.env, { KAVANA_HOME: homeOfTool }) }); return { out: String(r.stdout || ''), err: String(r.stderr || ''), status: r.status }; };
  const projectOf = (text) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'kavana-project-')); toolFolders.push(d); fs.mkdirSync(path.join(d, 'src'), { recursive: true }); fs.writeFileSync(path.join(d, 'src', 'site.kav'), text); return d; };
  const shop = projectOf(SIGN_IN);
  const en = runIn(shop, 'entry');
  ok(en.out.includes('\n[api] getTopScore  (api:getTopScore)\n') && en.out.includes('\n    only signed-in visitors · GET /api/entries/getTopScore\n'), 'kavana entry says that only signed-in visitors may use the api entry that has @auth');
  ok(en.out.includes('\n    REST API at /odata/Scores: list, one row, add, change, delete\n    only signed-in visitors with the role Owner\n'), 'and that only the role may use the REST API of the table that has @auth');
  const nx = runIn(shop, 'next');
  ok(/^STEP: REVIEW /m.test(nx.out) && !/SIGN-IN IS NOT BUILT/.test(nx.out), 'next goes on to the review: ' + nx.out.split('\n')[0]);
} catch (e) { crashed(e); }
finally { toolFolders.forEach(d => fs.rmSync(d, { recursive: true, force: true })); }

console.log('\n' + passes + ' ok, ' + failures + ' failed');
console.log(failures ? failures + ' FAILURE(S)' : 'ALL PASSED');
process.exit(failures ? 1 : 0);
