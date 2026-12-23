// Api entries and the REST API of a table in the tool (design 41, section 16): what a unit depends on, what a builder is told in its brief,
// what kavana verify asks of the code that was built, the text of entry.json, and the words of the guide of the technology.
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
  verifyBuild, verifyText, verifyFindings, checkPlaces, checkSheets, stackProfile, STACKS, hasServerSide, wordsState, effortOf, typeLabel,
  entryFileText: typeof entryFileText === 'undefined' ? undefined : entryFileText, entryFilesOf: typeof entryFilesOf === 'undefined' ? undefined : entryFilesOf, signInPages, signInTargets, signInLine,
  refsBetween: typeof refsBetween === 'undefined' ? undefined : refsBetween, handOvers: typeof handOvers === 'undefined' ? undefined : handOvers, shapesToCheck: typeof shapesToCheck === 'undefined' ? undefined : shapesToCheck, MESSAGES };`;
vm.runInThisContext(code, { filename: 'core-bundle.js' });
const K = globalThis.K;
const root = path.join(dir, '..');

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
  'If the human line and the intent line of a description contradict each other, build nothing of this unit: write no file. Your report is then one PROBLEM line that names the description, and nothing else.',
  'If an agent line contradicts the lines above it, build by the lines above it and report that agent line.'];
const BUILT_IN = 'built in  browser side: Vue · server side: Python · style: Tailwind CSS · database: SQLite';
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
    "built in  browser side: Vue · server side: Python · style: Tailwind CSS · database: SQLite",
    "builder   effort 3 of 5: Sonnet, high   (first guess)",
    "",
    "## How to read a description",
    "Every description below is three lines. Build by the three lines together.",
    "human   what the user wrote, in the user's own words. A detail that is written only in the human line binds you too.",
    "intent  the gist that the review read from the human line.",
    "agent   what agents decided earlier, one decision on each line. Keep each of them.",
    "If the human line and the intent line of a description contradict each other, build nothing of this unit: write no file. Your report is then one PROBLEM line that names the description, and nothing else.",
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
    "built in  browser side: Vue · server side: Python · style: Tailwind CSS · database: SQLite",
    "builder   effort 2 of 5: Haiku, high   (first guess)",
    "",
    "## How to read a description",
    "Every description below is three lines. Build by the three lines together.",
    "human   what the user wrote, in the user's own words. A detail that is written only in the human line binds you too.",
    "intent  the gist that the review read from the human line.",
    "agent   what agents decided earlier, one decision on each line. Keep each of them.",
    "If the human line and the intent line of a description contradict each other, build nothing of this unit: write no file. Your report is then one PROBLEM line that names the description, and nothing else.",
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
    "built in  browser side: Vue · server side: Python · style: Tailwind CSS · database: SQLite",
    "builder   effort 2 of 5: Haiku, high   (first guess)",
    "",
    "## How to read a description",
    "Every description below is three lines. Build by the three lines together.",
    "human   what the user wrote, in the user's own words. A detail that is written only in the human line binds you too.",
    "intent  the gist that the review read from the human line.",
    "agent   what agents decided earlier, one decision on each line. Keep each of them.",
    "If the human line and the intent line of a description contradict each other, build nothing of this unit: write no file. Your report is then one PROBLEM line that names the description, and nothing else.",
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
    "built in  browser side: Vue · server side: Python · style: Tailwind CSS · database: SQLite",
    "builder   effort 2 of 5: Haiku, high   (first guess)",
    "",
    "## How to read a description",
    "Every description below is three lines. Build by the three lines together.",
    "human   what the user wrote, in the user's own words. A detail that is written only in the human line binds you too.",
    "intent  the gist that the review read from the human line.",
    "agent   what agents decided earlier, one decision on each line. Keep each of them.",
    "If the human line and the intent line of a description contradict each other, build nothing of this unit: write no file. Your report is then one PROBLEM line that names the description, and nothing else.",
    "If an agent line contradicts the lines above it, build by the lines above it and report that agent line.",
    "",
    "## Lines                     (run in this order)",
    "refresh()",
    "    1. in words:",
    "       human   Note that the visitor asked again.",
    "       intent  (not reviewed yet)",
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
    "built in  browser side: Vue · server side: Python · style: Tailwind CSS · database: SQLite",
    "builder   effort 1 of 5: Haiku, low   (first guess)",
    "",
    "## Columns                   (the names in the database are these names)",
    "stars: number",
    "    rules: at least 1 · at most 5",
    "    schema: CHECK (\"stars\" >= 1)",
    "    schema: CHECK (\"stars\" <= 5)",
    "who: text",
    "    rules: a scan for injections",
    "Write every schema line exactly as it stands, in the text of its column, and no other CHECK. The other rules are held by the ready-made check of the server: write no code for them.",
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
    "built in  browser side: Vue · server side: Python · style: Tailwind CSS · database: SQLite",
    "builder   effort 1 of 5: Haiku, low   (first guess)",
    "",
    "## Columns                   (the names in the database are these names)",
    "line: text",
    "    rules: a scan for injections",
    "The rules are held by the ready-made check of the server: write no code for them.",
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
    "built in  browser side: Vue · server side: Python · style: Tailwind CSS · database: SQLite",
    "builder   effort 1 of 5: Haiku, low   (first guess)",
    "",
    "## Columns                   (the names in the database are these names)",
    "points: number",
    "player: text",
    "    rules: a scan for injections",
    "The rules are held by the ready-made check of the server: write no code for them.",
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
    "built in  browser side: Vue · server side: Python · style: Tailwind CSS · database: SQLite",
    "builder   effort 2 of 5: Haiku, high   (first guess)",
    "",
    "## Theme                     (exact values)",
    "primary      #2F5D50",
    "",
    "## Pages",
    "/             Home        -> page:Home",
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
    "built in  browser side: Vue · server side: Python · style: Tailwind CSS · database: SQLite",
    "builder   effort 3 of 5: Sonnet, high   (first guess)",
    "",
    "## How to read a description",
    "Every description below is three lines. Build by the three lines together.",
    "human   what the user wrote, in the user's own words. A detail that is written only in the human line binds you too.",
    "intent  the gist that the review read from the human line.",
    "agent   what agents decided earlier, one decision on each line. Keep each of them.",
    "If the human line and the intent line of a description contradict each other, build nothing of this unit: write no file. Your report is then one PROBLEM line that names the description, and nothing else.",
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
    "built in  browser side: Vue · server side: Python · style: Tailwind CSS · database: SQLite",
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
    "built in  browser side: Vue · server side: Python · style: Tailwind CSS · database: SQLite",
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
    "## The ready-made checks      (the guide of the technology says where they come from)",
    "lead = arrived(\"Lead\", lead)          the first statement, in the region of the signature",
    "written(\"Leads\", <the row>)          in line 1, before the row is written",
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
    "built in  browser side: Vue · server side: Python · style: Tailwind CSS · database: SQLite",
    "builder   effort 3 of 5: Sonnet, high   (first guess)",
    "",
    "## How to read a description",
    "Every description below is three lines. Build by the three lines together.",
    "human   what the user wrote, in the user's own words. A detail that is written only in the human line binds you too.",
    "intent  the gist that the review read from the human line.",
    "agent   what agents decided earlier, one decision on each line. Keep each of them.",
    "If the human line and the intent line of a description contradict each other, build nothing of this unit: write no file. Your report is then one PROBLEM line that names the description, and nothing else.",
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
    "built in  browser side: Vue · server side: Python · style: Tailwind CSS · database: SQLite",
    "builder   effort 1 of 5: Haiku, low   (first guess)",
    "",
    "## Composition               (top to bottom, in this order)",
    "1. WebpartsCommon.Form(collects: Lead, callbacks: [saveTheLead], thanks: \"Thank you.\")  ready-made webpart",
    "",
    "## Wiring",
    "WebpartsCommon.Form.callbacks -> [saveTheLead]      (run in parallel)",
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
    "built in  browser side: Vue · server side: Python · style: Tailwind CSS · database: SQLite",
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
    "## The ready-made checks      (the guide of the technology says where they come from)",
    "lead = arrived(\"Lead\", lead)          the first statement, in the region of the signature",
    "written(\"Leads\", <the row>)          in line 1, before the row is written",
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
const OLD_NOTE = { HAND: "not checked, because the tool reads the code of the server side only for the rules of the columns: database:Data, table:Leads, function:saveTheLead, function:resetAll", ARCADE: "not checked, because the tool reads the code of the server side only for the rules of the columns: function:refresh, database:Data, table:Logs, table:Ratings, database:Plain, table:Scores, api:getTopScore, api:getAvgRating, api:getBest" };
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
const ENTRY_HEAD = (id) => ['# BRIEF · ' + id, 'kind      api entry (runs on the server, and only reads)', 'source    site.kav', BUILT_IN, 'builder   effort 2 of 5: Haiku, high   (first guess)', ''];
const GIVES = H('## Gives', 'what comes back to the browser: exactly this, and nothing more of a table');
const TABLES = H('## Tables', 'the tables that the lines name. Read no other table');
const ENTRY_TAIL = ['', CLAUSE_KEYS, '[about]', '', '## Freedom', 'How the answer is worked out, as long as it is what the intent line says.', 'This entry only reads: one function that gives the answer back, through db.rows and nothing else.'];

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
const DATA = H('## Data from the server', 'ask for it exactly so, in the code of the clause that names it, and in no other way');
const REST_LINE = '    add and change check the rules of the columns before they send, and give a refusal back: show it next to its input';
try {
  const A = an(ARCADE);
  const board = [DATA,
    "[webpart:1]  readApi('getTopScore')", '    gives: One number: the highest {Scores.points}.',
    "[webpart:1]  tableApi('Ratings')", '    the REST API of the table Ratings: list, one, add, change, remove', '    stars: number   rules: at least 1 · at most 5', '    who: text   rules: a scan for injections', REST_LINE,
    "[webpart:1]  tableApi('Logs')", '    the REST API of the table Logs: list, one, add, change, remove, and count and queries: filter, orderby, top, skip, select', '    line: text   rules: a scan for injections', REST_LINE,
    "[when:refresh]  readApi('getAvgRating')", '    gives: (not reviewed yet)', ''];
  same('a webpart whose words name an entry, a table with @restApi, a table whose database has @restApiOData and a table with no REST API, and a clause that names an entry: the part stands after the behavior and ahead of the theme, one block for each name, and none for the table with no REST API',
    briefOf(A, 'webpart:Board'), putBefore(OLD_BRIEF['ARCADE webpart:Board'], '## Theme', board));
  same('a page whose description names an entry: the part stands after its descriptions', briefOf(A, 'page:Home'),
    putBefore(OLD_BRIEF['ARCADE page:Home'], CLAUSE_KEYS, [DATA, "[webpart:1]  readApi('getBest')", '    gives: The player with the highest {Scores.points}, and the stars of {Ratings}.', '']));
  same('old: a webpart that names nothing keeps its brief, byte for byte', briefOf(A, 'webpart:Greeting'), OLD_BRIEF['ARCADE webpart:Greeting']);
  // a small project: one webpart whose words are the only thing that names an entry or a table
  const solo = (words) => an(S('@vue @python @tailwind', 'website W {', '    page Home at "/" {', '        W1()', '    }', '}',
    'webpart W1() {', '    var x = new webpart({ human: "the numbers", intent: ' + J(words) + ' })', '    return x', '}',
    '@sqlite', '@restApi', 'database D {', '    table Ratings {', '        stars: number', '    }', '}', '@sqlite', 'database P {', '    table Scores {', '        points: number', '    }', '}',
    'api {', '    getTopScore({ intent: "The highest {Scores.points}." })', '}'));
  const without = (B) => !/## Data from the server/.test(briefOf(B, 'webpart:W1')) && !/readApi|tableApi/.test(briefOf(B, 'webpart:W1'));
  ok(without(solo('Shows the names in {Scores}.')), 'a table with no REST API that the words name gets no block, and no part: it is only a name');
  ok(!without(solo('Shows the rows of {Ratings}.')), 'the case beside it: a table with a REST API that the words name gets the part');
  same('a column of a table with a REST API names the table', partNamed(briefOf(solo('Shows {Ratings.stars}.'), 'webpart:W1'), '## Data from the server'),
    S(DATA, "[webpart:1]  tableApi('Ratings')", '    the REST API of the table Ratings: list, one, add, change, remove', '    stars: number', REST_LINE));
  same('a name that the words use twice has one block', partNamed(briefOf(solo('Shows {getTopScore}, and again {getTopScore}.'), 'webpart:W1'), '## Data from the server'),
    S(DATA, "[webpart:1]  readApi('getTopScore')", '    gives: The highest {Scores.points}.'));
  const twice = an(edit(ARCADE, 'intent: "The visitor taps refresh; {getAvgRating} is asked again."', 'intent: "The visitor taps refresh; {getAvgRating} and {getTopScore} are asked again."'));
  same('an entry that two clauses name has a block in each, under the key of its clause', partNamed(briefOf(twice, 'webpart:Board'), '## Data from the server').split('\n').filter(l => l.startsWith('[')).join('\n'),
    S("[webpart:1]  readApi('getTopScore')", "[webpart:1]  tableApi('Ratings')", "[webpart:1]  tableApi('Logs')", "[when:refresh]  readApi('getAvgRating')", "[when:refresh]  readApi('getTopScore')"));
  const agentOnly = an(edit(ARCADE, 'agent: "The score stands first."', 'agent: "Show {getBest} under it."'));
  same('an entry that only an agent line names has a block', partNamed(briefOf(agentOnly, 'webpart:Board'), '## Data from the server').split('\n').filter(l => l.startsWith('[')).join('\n'),
    S("[webpart:1]  readApi('getTopScore')", "[webpart:1]  tableApi('Ratings')", "[webpart:1]  tableApi('Logs')", "[webpart:1]  readApi('getBest')", "[when:refresh]  readApi('getAvgRating')"));
  const humanOnly = an(edit(ARCADE, 'human: "the top score and the ratings"', 'human: "the top score {getBest}"'));
  ok(!/readApi\('getBest'\)/.test(briefOf(humanOnly, 'webpart:Board')), 'a name in a human line is words: no block for it');
  const noRules = an(edit(ARCADE, '        @min(1) @max(5)\n', ''));
  ok(partNamed(briefOf(noRules, 'webpart:Board'), '## Data from the server').includes('\n    stars: number\n'), 'a column that has no rules is a line of its name and its type alone');
  const site = briefOf(A, 'site');
  ok(!/## Data from the server/.test(site), 'old: the site has no such part');
} catch (e) { crashed(e); }

section('16.2 a clause or a button that hands a data shape to a function');
const FIELDS_LEAD = 'the fields of Lead: name: text, email: email, note: text?';
const SEND_WITH = 'send it with sendForm: the ready-made check holds the rules of its columns';
try {
  const A = an(HAND);
  same('a when whose call gives a value of a data shape: the fields of the shape and the line about sendForm stand under its call line, four spaces further in; the clause with no shape has no such lines',
    briefOf(A, 'webpart:Contact'), putAfter(OLD_BRIEF['HAND webpart:Contact'], '    then saveTheLead(lead)', ['        ' + FIELDS_LEAD, '        ' + SEND_WITH]));
  same('a button that runs a function with a data shape: the same two lines under its line of the wiring; the button with no shape has none',
    briefOf(A, 'page:Home'), putAfter(OLD_BRIEF['HAND page:Home'], 'WebpartsCommon.Button.onClick -> saveTheLead', ['    ' + FIELDS_LEAD, '    ' + SEND_WITH]));
  same('an on clause with a call: the lines stand under its call line', briefOf(an(ON_HAND), 'webpart:Pad'),
    putAfter(OLD_BRIEF['ON_HAND webpart:Pad'], '    when sent arrives → keepTheLead(lead)', ['        the fields of Lead: name: text', '        ' + SEND_WITH]));
  same('old: the function that takes the shape keeps its brief', briefOf(A, 'function:saveTheLead'), OLD_BRIEF['HAND function:saveTheLead']);
  same('old: a form that collects the shape adds nothing to the brief of its page', briefOf(an(FORMED), 'page:Home'), OLD_BRIEF['FORMED page:Home']);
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
  const profileOf = (A) => K.stackProfile(A);
  const places = (A) => (typeof K.entryFilesOf === 'function' ? K.entryFilesOf(A, profileOf(A)) : '(entryFilesOf is not there)');
  same('the file stands in the server side only, for a project with a server side', J(places(an(ARCADE))), J(['api/kavana/entry.json']));
  same('a project with no server side is asked for no file of entry points', J(places(an(PLAIN))), J([]));
  same('a project with no guide is asked for no file', J(typeof K.entryFilesOf === 'function' ? K.entryFilesOf(an(ARCADE), null) : '(none)'), J([]));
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

// ================================================================================================ 16.4 kavana verify: the browser side
const verifyOf = (A, files, extra) => K.verifyBuild(A, K.scanCode(files), Object.assign({ built: null, profile: K.stackProfile(A), template: null, plan: null, texts: files }, extra || {}));
const valuesOf = (res, unit) => res.problems.filter(p => p.kind === 'value' && (!unit || p.unit === unit)).map(p => p.text).sort();
const BOARD = 'web/src/webparts/Board.vue';
// the code of the webpart Board, as a builder writes it: a script with a region for each clause, a template, and a style
const boardVue = (o) => S(
  '<!-- kavana:unit webpart:Board -->',
  '<script setup lang="ts">',
  ...(o.head || ["import { readApi, tableApi } from '@/kavana/api'"]),
  '',
  ...(o.w1 === null ? [] : ['// kavana:clause webpart:1', ...(o.w1 || ["const top = await readApi('getTopScore')", "const ratings = tableApi('Ratings')", "const logs = tableApi('Logs')"]), '// kavana:end', '']),
  '// kavana:clause when:refresh',
  ...(o.refresh || ['const again = await readApi("getAvgRating")']),
  '// kavana:end',
  ...(o.after || []),
  '</script>',
  '',
  '<template>',
  '  <!-- kavana:clause composition -->',
  ...(o.template || ['  <div>{{ top }}</div>']),
  '  <!-- kavana:end -->',
  '</template>',
  ...(o.style ? ['', '<style>', '/* kavana:clause webpart:1 */', ...o.style, '/* kavana:end */', '</style>'] : []),
  '');
const AR = an(ARCADE);
const board = (o, extra) => verifyOf(AR, { [BOARD]: boardVue(o || {}) }, extra);
const at1 = 'webpart:Board/webpart:1', atR = 'webpart:Board/when:refresh', atC = 'webpart:Board/composition';
const said = (at, what, file, line) => at + '   ' + what + '   (' + file + (line ? ', line ' + line : '') + ')';
const ASKED = (name) => "the code does not ask the api entry that its description names: readApi('" + name + "') is not in the code of this clause";
const NOT_NAMED = (name) => "the code asks an api entry that the description of this clause does not name: readApi('" + name + "')";
const TABLE_NOT_NAMED = (name) => "the code uses the REST API of a table that the description of this clause does not name: tableApi('" + name + "')";
const NOT_PLAIN = (fn) => 'the name in ' + fn + '( is not one plain text in quotes';
const ONLY_THROUGH = 'a unit reaches the server only through runFunction, sendForm, readApi and tableApi, so that the list of entry points counts every access';
const FETCH_ITSELF = 'the code calls fetch( itself: ' + ONLY_THROUGH;
const WAY_ITSELF = (nm) => 'the code uses ' + nm + ' itself: ' + ONLY_THROUGH;
// a case: the code that changes, the problems of kind value that the unit Board then has (each: [at, what, the text that its line holds or null for no line])
function boardCase(label, o, want) {
  const file = boardVue(o);
  const list = want.map(w => said(w[0], w[1], BOARD, w[2] ? lineOf(file, w[2], w[3]) : 0)).sort();
  const got = valuesOf(verifyOf(AR, { [BOARD]: file }), 'webpart:Board');
  same(label, J(got), J(list));
}

section('16.4 the browser side: an entry that the description names has to be asked');
try {
  boardCase('old: the code that asks what the descriptions name, in single quotes and in double quotes, gives no problem', {}, []);
  boardCase('a clause whose description names an entry and whose code does not ask it', { w1: ["const ratings = tableApi('Ratings')", "const logs = tableApi('Logs')"] }, [[at1, ASKED('getTopScore')]]);
  boardCase('the same, when the call stands in a comment', { w1: ["// const top = await readApi('getTopScore')", "const ratings = tableApi('Ratings')", "const logs = tableApi('Logs')"] }, [[at1, ASKED('getTopScore')]]);
  boardCase('the same, when the call stands in a quoted text', { w1: ['const note = "readApi(\'getTopScore\')"', "const ratings = tableApi('Ratings')"] }, [[at1, ASKED('getTopScore')]]);
  boardCase('the clause that names another entry is asked for its own', { refresh: ['const again = 1'] }, [[atR, ASKED('getAvgRating')]]);
  boardCase('an entry that is asked in the template region of the clause is asked', { w1: ["const ratings = tableApi('Ratings')"], template: ['  <!-- kavana:clause webpart:1 -->', '  <div>{{ readApi("getTopScore") }}</div>', '  <!-- kavana:end -->'] }, []);
  boardCase('the call with spaces inside and a second value is the call', { w1: ["const top = await readApi( 'getTopScore' , { again: true })"] }, []);
  boardCase('a clause with no region has no code to look in: the rule of a clause without code says it, and this one is silent', { w1: null }, []);
  const none = board({ w1: null });
  ok(none.problems.some(p => p.kind === 'missing' && p.at === at1), 'and the rule of a clause without code does say it: ' + J(none.problems.map(p => p.kind + ' ' + p.at)));
} catch (e) { crashed(e); }

section('16.4 the browser side: an entry that the description does not name must not be asked');
try {
  boardCase('a region with a name that its clause does not name', { w1: ["const top = await readApi('getTopScore')", "const best = await readApi('getBest')"] }, [[at1, NOT_NAMED('getBest'), "readApi('getBest')"]]);
  boardCase('an entry that another clause of the same unit names is not named by this one', { refresh: ['const again = await readApi("getAvgRating")', "const top = await readApi('getTopScore')"] }, [[atR, NOT_NAMED('getTopScore'), "readApi('getTopScore')", 2]]);
  boardCase('the same, in double quotes and in a template', { template: ['  <div>{{ readApi("getBest") }}</div>'] }, [[atC, NOT_NAMED('getBest'), 'readApi("getBest")']]);
  boardCase('a name that no entry has is a name that the description does not name', { w1: ["const top = await readApi('getTopScore')", "const other = await readApi('getNothing')"] }, [[at1, NOT_NAMED('getNothing'), "readApi('getNothing')"]]);
} catch (e) { crashed(e); }

section('16.4 the browser side: the REST API of a table');
try {
  boardCase('a table with no REST API', { w1: ["const top = await readApi('getTopScore')", "const scores = tableApi('Scores')"] }, [[at1, TABLE_NOT_NAMED('Scores'), "tableApi('Scores')"]]);
  boardCase('a table that has a REST API and that the description of this clause does not name', { refresh: ['const again = await readApi("getAvgRating")', "const ratings = tableApi('Ratings')"] }, [[atR, TABLE_NOT_NAMED('Ratings'), "tableApi('Ratings')", 2]]);
  boardCase('a name that is no table', { w1: ["const top = await readApi('getTopScore')", 'const x = tableApi("Nothing")'] }, [[at1, TABLE_NOT_NAMED('Nothing'), 'tableApi("Nothing")']]);
  boardCase('a table that the description names does not have to be used', { w1: ["const top = await readApi('getTopScore')"] }, []);
  boardCase('a table whose database has the word, asked with the name that the description gives it', { w1: ["const top = await readApi('getTopScore')", "const logs = tableApi('Logs')"] }, []);
} catch (e) { crashed(e); }

section('16.4 the browser side: the name has to be one plain text in quotes');
try {
  boardCase('the name of an entry in a variable', { w1: ["const top = await readApi('getTopScore')", 'const x = await readApi(name)'] }, [[at1, NOT_PLAIN('readApi'), 'readApi(name)']]);
  boardCase('a call with no value', { w1: ["const top = await readApi('getTopScore')", 'const x = await readApi()'] }, [[at1, NOT_PLAIN('readApi'), 'readApi()']]);
  boardCase('a text that is put together', { w1: ["const top = await readApi('getTopScore')", "const x = await readApi('get' + 'Best')"] }, [[at1, NOT_PLAIN('readApi'), "readApi('get'"]]);
  boardCase('a text in backquotes', { w1: ["const top = await readApi('getTopScore')", 'const x = await readApi(`getBest`)'] }, [[at1, NOT_PLAIN('readApi'), 'readApi(`getBest`)']]);
  boardCase('the call that is not plain is not the call that the description asks for', { w1: ['const top = await readApi(`getTopScore`)'] }, [[at1, ASKED('getTopScore')], [at1, NOT_PLAIN('readApi'), 'readApi(`getTopScore`)']]);
  boardCase('the name of a table in a variable', { w1: ["const top = await readApi('getTopScore')", 'const x = tableApi(table)'] }, [[at1, NOT_PLAIN('tableApi'), 'tableApi(table)']]);
  boardCase('a name in a text with an f before the quote is not a plain text of the guide, and a name that is followed by something else', { w1: ["const top = await readApi('getTopScore')", "const x = tableApi('Ratings' + id)"] }, [[at1, NOT_PLAIN('tableApi'), "tableApi('Ratings'"]]);
} catch (e) { crashed(e); }

section('16.4 the browser side: a call outside every region');
try {
  const file = boardVue({ after: ["const stray = await readApi('getBest')"] });
  const res = verifyOf(AR, { [BOARD]: file });
  same('old: it is code outside every clause, and the rule of code outside every clause says so, once', J(res.problems.filter(p => p.kind === 'loose').map(p => p.text)), J([BOARD + ':' + lineOf(file, "const stray") + "  const stray = await readApi('getBest')"]));
  same('and the rules of the calls say nothing more about it', J(valuesOf(res, 'webpart:Board')), J([]));
} catch (e) { crashed(e); }

section('16.4 the browser side: the five ways to reach a server');
try {
  boardCase('fetch( in a region', { w1: ["const top = await readApi('getTopScore')", "const r = await fetch('/api/entries/getTopScore')"] }, [[at1, FETCH_ITSELF, "await fetch('/api"]]);
  boardCase('window.fetch( and fetch ( with a space', { w1: ["const top = await readApi('getTopScore')", "const r = window.fetch('/x')", "const s = fetch ('/y')"] }, [[at1, FETCH_ITSELF, "window.fetch('/x')"], [at1, FETCH_ITSELF, "fetch ('/y')"]]);
  boardCase('fetch( in a template', { template: ['  <button @click="fetch(\'/api/x\')">go</button>'] }, [[atC, FETCH_ITSELF, 'fetch(\'/api/x\')']]);
  boardCase('fetch as the end of a longer name is not fetch', { w1: ["const top = await readApi('getTopScore')", 'const a = refetch(1)', 'const b = $fetch(2)', 'const c = prefetch (3)', 'const d = fetched(4)', 'const e = fetch'] }, []);
  boardCase('fetch( in a comment and in a quoted text is not a call', { w1: ["const top = await readApi('getTopScore')", '// fetch(1)', '/* fetch(2) */', "const t = 'fetch(3)'"] }, []);
  boardCase('fetch( in a style is not looked for', { w1: ["const top = await readApi('getTopScore')"], style: ['.a { content: "fetch("; }'] }, []);
  boardCase('XMLHttpRequest', { w1: ["const top = await readApi('getTopScore')", 'const q = new XMLHttpRequest()'] }, [[at1, WAY_ITSELF('XMLHttpRequest'), 'XMLHttpRequest']]);
  boardCase('sendBeacon', { w1: ["const top = await readApi('getTopScore')", "navigator.sendBeacon('/x')"] }, [[at1, WAY_ITSELF('sendBeacon'), 'sendBeacon']]);
  boardCase('WebSocket', { w1: ["const top = await readApi('getTopScore')", "const w = new WebSocket('ws://x')"] }, [[at1, WAY_ITSELF('WebSocket'), 'WebSocket']]);
  boardCase('EventSource', { w1: ["const top = await readApi('getTopScore')", "const e = new EventSource('/x')"] }, [[at1, WAY_ITSELF('EventSource'), 'EventSource']]);
  boardCase('a longer name that ends in one of the four is not the one', { w1: ["const top = await readApi('getTopScore')", 'const a = new MyWebSocket()', 'const b = WebSocketLike', 'const c = XMLHttpRequestUpload', 'const d = $EventSource', 'const e = sendBeaconNow()'] }, []);
  boardCase('two of the five on one line are two problems, in the order of the line', { w1: ["const top = await readApi('getTopScore')", "const z = fetch('/a') || new WebSocket('/b')"] }, [[at1, FETCH_ITSELF, "fetch('/a')"], [at1, WAY_ITSELF('WebSocket'), "fetch('/a')"]]);
  // the ready-made file of the template holds a fetch( and is no code of a unit
  const server = '// kavana:template\nexport function runFunction(name: string, values: object) {\n  return fetch("/api/functions/" + name, { method: "POST", body: JSON.stringify(values) })\n}\n';
  const res = verifyOf(AR, { [BOARD]: boardVue({}), 'web/src/kavana/server.ts': server });
  same('the ready-made file of the template, which holds fetch(, gives no problem', J(res.problems.filter(p => p.file === 'web/src/kavana/server.ts' || /server\.ts/.test(p.text))), J([]));
  // the form of the site has a rule of its own for fetch( and runFunction(: it is said once
  const FO = an(FORMED);
  const formCode = S('<!-- kavana:unit site -->', '<script setup lang="ts">', '// kavana:clause WebpartsCommon.Form', "import { sendForm, shapeOf } from '@/kavana/forms'", "const sent = sendForm(shapeOf('Lead'), {}, ['saveTheLead'])", "const r = fetch('/x')", '// kavana:end', '</script>', '');
  const formRes = verifyOf(FO, { 'web/src/library/Form.vue': formCode });
  same('old: a form that calls fetch( itself is told by the rule of the form, and by no other rule', J(valuesOf(formRes, 'site').filter(t => /fetch/.test(t))),
    J([said('site/WebpartsCommon.Form', 'the form calls fetch( itself', 'web/src/library/Form.vue', lineOf(formCode, 'const r = fetch'))]));
} catch (e) { crashed(e); }

section('16.4 the browser side: a data shape that a clause hands to a function');
const CONTACT = 'web/src/webparts/Contact.vue';
const contactVue = (o) => S('<!-- kavana:unit webpart:Contact -->', '<script setup lang="ts">', ...(o.head || ["import { sendForm, shapeOf } from '@/kavana/forms'", "import { runFunction } from '@/kavana/server'"]), '',
  '// kavana:clause when:saveTheLead', ...(o.save || ["const result = await sendForm(shapeOf('Lead'), values, ['saveTheLead'])"]), '// kavana:end', '',
  '// kavana:clause when:resetAll', ...(o.reset || ["await runFunction('resetAll', {})"]), '// kavana:end', '</script>', '');
const SHAPE_NOT_SENT = 'the data shape is not sent through sendForm: sendForm( is not in the code of this clause';
const RUN_ITSELF = 'the code calls runFunction( itself for a data shape: sendForm holds the check of its rules';
try {
  const HA = an(HAND);
  const hand = (label, o, want) => { const file = contactVue(o); same(label, J(valuesOf(verifyOf(HA, { [CONTACT]: file }), 'webpart:Contact')), J(want.map(w => said(w[0], w[1], CONTACT, w[2] ? lineOf(file, w[2]) : 0)).sort())); };
  hand('a clause that sends the shape through sendForm, and a clause that runs a function with no shape through runFunction: no problem', {}, []);
  hand('a clause that hands a shape to a function and has no sendForm( in its region', { save: ['const result = 1'] }, [['webpart:Contact/when:saveTheLead', SHAPE_NOT_SENT]]);
  hand('the call of sendForm in a comment does not count', { save: ["// sendForm(shapeOf('Lead'), values, ['saveTheLead'])"] }, [['webpart:Contact/when:saveTheLead', SHAPE_NOT_SENT]]);
  hand('a clause that sends the shape through sendForm and calls runFunction( too', { save: ["const result = await sendForm(shapeOf('Lead'), values, ['saveTheLead'])", "await runFunction('saveTheLead', values)"] }, [['webpart:Contact/when:saveTheLead', RUN_ITSELF, "runFunction('saveTheLead'"]]);
  hand('a clause that uses runFunction( for the shape and no sendForm( says both', { save: ["await runFunction('saveTheLead', values)"] }, [['webpart:Contact/when:saveTheLead', SHAPE_NOT_SENT], ['webpart:Contact/when:saveTheLead', RUN_ITSELF, "runFunction('saveTheLead'"]]);
  hand('a clause with no shape may call runFunction( and needs no sendForm(', { reset: ["await runFunction('resetAll', {})", "const again = 1"] }, []);
  const onFile = S('<!-- kavana:unit webpart:Pad -->', '<script setup lang="ts">', '// kavana:clause on:sent', 'const x = 1', '// kavana:end', '</script>', '');
  same('an on clause that hands a shape has the rule too', J(valuesOf(verifyOf(an(ON_HAND), { 'web/src/webparts/Pad.vue': onFile }), 'webpart:Pad')), J([said('webpart:Pad/on:sent', SHAPE_NOT_SENT, 'web/src/webparts/Pad.vue', 0)]));
} catch (e) { crashed(e); }

section('16.4 the browser side: a page that names an entry in its words');
try {
  const home = (call) => S('<!-- kavana:unit page:Home -->', '<script setup lang="ts">', "import { readApi } from '@/kavana/api'", '// kavana:clause webpart:1', call, '// kavana:end', '</script>', '');
  const run = (call) => valuesOf(verifyOf(AR, { 'web/src/pages/Home.vue': home(call) }), 'page:Home');
  same('old: the page whose code asks the entry gives no problem', J(run("const best = await readApi('getBest')")), J([]));
  same('the page whose code does not ask it', J(run('const best = 1')), J([said('page:Home/webpart:1', ASKED('getBest'), 'web/src/pages/Home.vue', 0)]));
} catch (e) { crashed(e); }

// ================================================================================================ 16.4 kavana verify: the server side, for every api entry
const ENTRY_FILE = (name) => 'api/entries/' + name + '.py';
const entryPy = (name, body) => S('# kavana:unit api:' + name, 'from kavana import db', '', '', '# kavana:clause about', ...body, '# kavana:end', '');
const TOP_BODY = ['def getTopScore():', '    found = db.rows(\'SELECT MAX("points") AS top FROM "Scores"\')', "    return found[0]['top'] or 0"];
const AVG_BODY = ['def getAvgRating():', '    return 3'];
const BEST_BODY = ['def getBest():', '    found = db.rows(\'SELECT "player" FROM "Scores" ORDER BY "points" DESC LIMIT 1\')', '    stars = db.rows(\'SELECT AVG("stars") AS s FROM "Ratings"\')', "    return {'player': found[0]['player'], 'stars': stars[0]['s']}"];
const entryFiles = (over) => Object.assign({ [ENTRY_FILE('getTopScore')]: entryPy('getTopScore', TOP_BODY), [ENTRY_FILE('getAvgRating')]: entryPy('getAvgRating', AVG_BODY), [ENTRY_FILE('getBest')]: entryPy('getBest', BEST_BODY) }, over || {});
const NO_CODE = (nm) => 'the api entry ' + nm + ' has no code: a file under api/ whose first line is # kavana:unit api:' + nm;
const NO_FN = (nm) => 'the api entry has no function of its name: def ' + nm + '(): is not in the code of its clause';
const WRITES = 'the api entry writes: db.run( is in its code, and an entry only reads';
const SQLITE_ITSELF = 'a query is not written as the guide says: the code uses sqlite3 itself';
const EXEC_ITSELF = (m) => 'a query is not written as the guide says: the code calls .' + m + '( itself';
const QUERY_NOT_PLAIN = 'a query is not written as the guide says: the text of this query is not one plain text in quotes';
const READS_TABLE = (t) => 'the api entry reads the table ' + t + ', and its description does not name it';
// a case: one entry has this code; the problems of kind value of that entry are these (each: [at, what, needle of its line or null])
function entryCase(label, name, body, want, A, more) {
  A = A || AR;
  const file = entryPy(name, body), path_ = ENTRY_FILE(name);
  const res = verifyOf(A, entryFiles(Object.assign({ [path_]: file }, more || {})));
  const list = want.map(w => said(w[0], w[1], path_, w[2] ? lineOf(file, w[2]) : 0)).sort();
  const others = valuesOf(res).filter(t => /^api:/.test(t) && t.indexOf('api:' + name) !== 0);
  same(label, J([valuesOf(res, 'api:' + name), others]), J([list, []]));
}
// the same project with no rule on any column, neither @min and @max nor the scan that every text column has: no table asks anything of its code,
// and an entry is read all the same
const NORULES = an(edit(edit(edit(edit(ARCADE, '        @min(1) @max(5)\n', ''), 'line: text', 'line: number'), 'who: text', 'who: number'), 'player: text', 'player: number'));
const entryBoth = (label, name, body, want, A, more) => { entryCase(label, name, body, want, A || AR, more); if (!A) entryCase(label + ' (a project with no rule on any column)', name, body, want, NORULES, more); };
section('16.4 the server side: the file and the function of an api entry');
try {
  const clean = verifyOf(AR, entryFiles());
  same('three entries with code in the fixed form: no problem of theirs', J(valuesOf(clean).filter(t => /^api:/.test(t))), J([]));
  const gone = entryFiles(); delete gone[ENTRY_FILE('getTopScore')];
  const noFile = verifyOf(AR, gone);
  same('an entry that has no file: the sentence of the unit with no code, with the entry at its head, and nothing else of that entry', J(valuesOf(noFile, 'api:getTopScore')), J(['api:getTopScore   ' + NO_CODE('getTopScore') + '   (no file)']));
  same('and in the other project of the entries no column has a rule', J(K.tableRules(NORULES).flatMap(t => t.columns.flatMap(c => c.rules))), J([]));
  same('an entry that has no file, in a project with no rule on any column: said all the same', J(valuesOf(verifyOf(NORULES, gone), 'api:getTopScore')), J(['api:getTopScore   ' + NO_CODE('getTopScore') + '   (no file)']));
  same('and three entries with code in the fixed form, in that project: no problem of theirs', J(valuesOf(verifyOf(NORULES, entryFiles())).filter(t => /^api:/.test(t))), J([]));
  same('old: no clause without code is said of an entry, which the guide does not cover', J(noFile.problems.filter(p => p.kind === 'missing' && /^api:/.test(p.at))), J([]));
  entryBoth('a file with a function of another name', 'getTopScore', ['def getTop():', '    return 1'], [['api:getTopScore/about', NO_FN('getTopScore')]]);
  entryBoth('a function that takes a value', 'getTopScore', ['def getTopScore(limit):', '    return 1'], [['api:getTopScore/about', NO_FN('getTopScore')]]);
  const outside = S('# kavana:unit api:getTopScore', 'from kavana import db', '', '# kavana:clause about', 'x = 1', '# kavana:end', 'def getTopScore():', '    return 1', '');
  same('a function of its name that stands outside the clause about', J(valuesOf(verifyOf(AR, entryFiles({ [ENTRY_FILE('getTopScore')]: outside })), 'api:getTopScore')), J([said('api:getTopScore/about', NO_FN('getTopScore'), ENTRY_FILE('getTopScore'), 0)]));
  entryBoth('a function of its name in the fixed form, with a comment after it', 'getTopScore', ['def getTopScore():  # the highest', '    return 1'], []);
} catch (e) { crashed(e); }

section('16.4 the server side: an api entry only reads');
try {
  entryBoth('db.run( in the code', 'getTopScore', [...TOP_BODY, "    db.run('DELETE FROM \"Scores\"')"], [['api:getTopScore/about', WRITES, 'db.run(']]);
  entryBoth('old: db.run( in a comment and in a text is not a call', 'getTopScore', [...TOP_BODY, '    # db.run( is never used', "    note = 'db.run('"], []);
  entryBoth('import sqlite3', 'getTopScore', ['import sqlite3', ...TOP_BODY], [['api:getTopScore/about', SQLITE_ITSELF, 'import sqlite3']]);
  entryBoth('.execute(', 'getTopScore', [...TOP_BODY, '    conn.execute("x")'], [['api:getTopScore/about', EXEC_ITSELF('execute'), 'conn.execute(']]);
  entryBoth('.executemany(', 'getTopScore', [...TOP_BODY, '    conn.executemany("x", [])'], [['api:getTopScore/about', EXEC_ITSELF('executemany'), 'conn.executemany(']]);
  entryBoth('.executescript(', 'getTopScore', [...TOP_BODY, '    conn.executescript("x")'], [['api:getTopScore/about', EXEC_ITSELF('executescript'), 'conn.executescript(']]);
  entryBoth('a query that is a name', 'getTopScore', ['def getTopScore():', '    q = "SELECT 1"', '    return db.rows(q)'], [['api:getTopScore/about', QUERY_NOT_PLAIN, 'db.rows(q)']]);
  entryBoth('a query that is put together', 'getTopScore', ['def getTopScore():', '    col = "points"', "    return db.rows('SELECT \"' + col + '\" FROM \"Scores\"')"], [['api:getTopScore/about', QUERY_NOT_PLAIN, "db.rows('SELECT"]]);
  entryBoth('a query with an f before its quote', 'getTopScore', ['def getTopScore():', "    return db.rows(f'SELECT {1}')"], [['api:getTopScore/about', QUERY_NOT_PLAIN, "db.rows(f'SELECT"]]);
  entryBoth('a plain query with its values in a list', 'getTopScore', ['def getTopScore():', "    return db.rows('SELECT \"points\" FROM \"Scores\" WHERE \"player\" = ?', ['Dana'])"], []);
  // A database has the queries of the whole server side checked, and leaves the file of an entry to the rule of the entry: its fault is said once.
  // NORULES asks nothing of the code of a table, so the whole result is compared here, every unit of it.
  const allSaid = (body) => J(valuesOf(verifyOf(NORULES, entryFiles({ [ENTRY_FILE('getTopScore')]: entryPy('getTopScore', body) }))));
  same('a fault of an entry in a project with a database is said once in the whole result, by the rule of the entry',
    allSaid(['import sqlite3', ...TOP_BODY]), J([said('api:getTopScore/about', SQLITE_ITSELF, ENTRY_FILE('getTopScore'), lineOf(entryPy('getTopScore', ['import sqlite3', ...TOP_BODY]), 'import sqlite3'))]));
  same('and a plain query of an entry in that project is clean', allSaid(TOP_BODY), J([]));
  const ready = '# kavana:template\nimport sqlite3\n\ndef run(conn):\n    conn.execute("x")\n';
  const withReady = verifyOf(AR, entryFiles({ 'api/kavana/db.py': ready }));
  same('the ready-made files of the template are no code of an entry, and are not read for it', J(valuesOf(withReady).filter(t => /^api:/.test(t))), J([]));
} catch (e) { crashed(e); }

section('16.4 the server side: the tables that an api entry reads');
try {
  entryBoth('a table of the project that stands in double quotes in a query, and that no line of the entry names', 'getTopScore', [...TOP_BODY, "    other = db.rows('SELECT \"stars\" FROM \"Ratings\"')"], [['api:getTopScore/about', READS_TABLE('Ratings'), 'FROM "Ratings"']]);
  entryBoth('the same table in two queries is said once', 'getTopScore', [...TOP_BODY, "    a = db.rows('SELECT \"stars\" FROM \"Ratings\"')", "    b = db.rows('SELECT COUNT(*) AS n FROM \"Ratings\"')"], [['api:getTopScore/about', READS_TABLE('Ratings'), 'FROM "Ratings"']]);
  entryBoth('two tables that no line names are two problems', 'getAvgRating', ['def getAvgRating():', "    a = db.rows('SELECT \"stars\" FROM \"Ratings\"')", "    b = db.rows('SELECT \"points\" FROM \"Scores\"')", '    return 3'],
    [['api:getAvgRating/about', READS_TABLE('Ratings'), 'FROM "Ratings"'], ['api:getAvgRating/about', READS_TABLE('Scores'), 'FROM "Scores"']]);
  entryBoth('a table that the lines of the entry name is read freely', 'getBest', BEST_BODY, []);
  entryBoth('a name in double quotes that is no table of the project', 'getTopScore', [...TOP_BODY, "    other = db.rows('SELECT \"x\" FROM \"Other\"')"], []);
  entryBoth('a table name in single quotes inside the text of a query', 'getTopScore', [...TOP_BODY, '    other = db.rows("SELECT \'Ratings\' AS name")'], []);
  entryBoth('a table name in a comment', 'getTopScore', [...TOP_BODY, '    # "Ratings" is not read here'], []);
} catch (e) { crashed(e); }

section('16.4 the note of what the tool does not check');
try {
  const res = verifyOf(AR, entryFiles());
  same('a project with entries: the note names the form of an api entry, and goes on naming the entries', res.notes[0],
    'not checked, because the tool reads the code of the server side only for the rules of the columns and for the form of an api entry: function:refresh, database:Data, table:Logs, table:Ratings, database:Plain, table:Scores, api:getTopScore, api:getAvgRating, api:getBest');
  same('old: a project with no api entry keeps its note', verifyOf(an(HAND), {}).notes[0], OLD_NOTE.HAND);
} catch (e) { crashed(e); }

section('16.3 kavana verify holds the file of entry points as it holds the file of rules');
const ENTRY_JSON = 'api/kavana/entry.json';
try {
  const rules = K.rulesFileText(AR), text = text3(AR);
  const files = (over) => Object.assign({ 'web/src/kavana/rules.json': rules, 'api/kavana/rules.json': rules, [ENTRY_JSON]: text }, entryFiles(), over || {});
  const tmpl = (A, f) => verifyOf(A, f, { template: {} }).problems.filter(p => p.kind === 'template').map(p => p.text);
  same('the file as the source gives it: no problem of the fixed part', J(tmpl(AR, files())), J([]));
  const gone = files(); delete gone[ENTRY_JSON];
  same('the file is missing', J(tmpl(AR, gone)), J(['the file of entry points is missing: ' + ENTRY_JSON]));
  same('the file does not match the source', J(tmpl(AR, files({ [ENTRY_JSON]: '{}\n' }))), J(['the file of entry points is not what the source gives now: ' + ENTRY_JSON]));
  same('the file with the line ends of Windows is the same file', J(tmpl(AR, files({ [ENTRY_JSON]: text.replace(/\n/g, '\r\n') }))), J([]));
  const more = an(edit(ARCADE, '    getAvgRating()\n', '    getAvgRating()\n    getWorst()\n'));
  same('a source that gained an entry: the file written from the source without it does not match', J(tmpl(more, files())), J(['the file of entry points is not what the source gives now: ' + ENTRY_JSON]));
  const res = verifyOf(AR, gone, { template: {} }).problems.filter(p => p.kind === 'template');
  same('it is a problem of the fixed part, of no unit, with the file and no line', J(res.map(p => [p.unit, p.at, p.file, p.line])), J([['', '', ENTRY_JSON, 0]]));
  same('old: a project with no server side is not asked for the file', J(tmpl(an(PLAIN), {})), J([]));
  const noRules = files(); delete noRules['api/kavana/rules.json'];
  same('old: the file of rules is asked for, in its own sentence', J(tmpl(AR, noRules)), J(['the file of rules is missing: api/kavana/rules.json']));
  // a file that is gone between two records is not "touched" when it is the file of entry points: the build writes it
  const first = verifyOf(AR, files(), { template: {} });
  const whole = Object.assign({}, K.snapshotOf(AR), { code: first.code });
  const second = verifyOf(AR, files({ [ENTRY_JSON]: '{}\n' }), { template: {}, built: whole });
  same('a file of entry points that differs from the record is said above, and is not code that was touched', J((second.touched || []).map(t => t.file)), J([]));
  const third = verifyOf(AR, files({ 'api/kavana/rules.json': '{}\n' }), { template: {}, built: whole });
  same('old: the same for the file of rules', J((third.touched || []).map(t => t.file)), J([]));
  const fourth = verifyOf(AR, files({ 'web/src/stray.ts': '// kavana:unit webpart:Board\n' }), { template: {}, built: whole });
  ok((fourth.touched || []).length > 0, 'the case beside it: a file of code that the record does not hold is touched: ' + J(fourth.touched));
} catch (e) { crashed(e); }

section('16.4 the checker of stage 5 gets the description and the code of an api entry');
try {
  const files = entryFiles(), scan = K.scanCode(files), prof = K.stackProfile(AR);
  const u = unitOf(AR, 'api:getTopScore');
  const places = K.checkPlaces(AR, u, { change: 'new' });
  same('old: the place of an entry is its clause about', J(places.map(c => c.key)), J(['about']));
  same('old: an entry with no intent line yet has no place to check', J(K.checkPlaces(AR, unitOf(AR, 'api:getAvgRating'), { change: 'new' }).map(c => c.key)), J([]));
  const sheet = K.checkSheets(AR, [{ unit: u, places }], scan, files, prof)[0];
  const unitPart = ['================================================================', '## api:getTopScore', '', 'PLACES TO CHECK', '[about]', '    human    getTopScore', '    intent   One number: the highest {Scores.points}.',
    '    code     ' + ENTRY_FILE('getTopScore') + ' lines 5-9', '', 'THE CODE   ' + ENTRY_FILE('getTopScore'),
    '   1| # kavana:unit api:getTopScore', '   2| from kavana import db', '   3| ', '   4| ', '   5| # kavana:clause about', '   6| def getTopScore():', '   7|     found = db.rows(\'SELECT MAX("points") AS top FROM "Scores"\')',
    "   8|     return found[0]['top'] or 0", '   9| # kavana:end'].join('\n');
  ok(sheet.text.includes(unitPart), 'old: the sheet holds the three lines of the entry and the code of its file, whole, with line numbers');
  same('old: and its address', J([sheet.units, sheet.addresses]), J([['api:getTopScore'], ['api:getTopScore/about']]));
} catch (e) { crashed(e); }

// ================================================================================================ 16.6 the guide of the technology
section('16.6 the guide: where an api entry goes, and its fixed form');
const guide = fs.readFileSync(path.join(root, '..', 'claude-plugin', 'skills', 'kavana', 'reference', 'stacks', 'vue-python.md'), 'utf8').replace(/\r\n?/g, '\n');
const guideLines = guide.split('\n');
const has = (s) => guide.includes(s);
const blocksOf = (lang) => { const out = []; for (let i = 0; i < guideLines.length; i++) { if (guideLines[i] !== '```' + lang) continue; let e = i + 1; while (e < guideLines.length && guideLines[e] !== '```') e++; out.push(guideLines.slice(i + 1, e).join('\n') + '\n'); i = e; } return out; };
try {
  const row = guideLines.filter(l => l.startsWith('| `api:<name>` | '));
  ok(row.length === 1 && row[0].includes('`api/entries/<name>.py`') && row[0].endsWith(' |'), 'the table of where each unit goes has one row for api:<name>, and it names api/entries/<name>.py: ' + J(row));
  const forms = blocksOf('python').filter(b => b.startsWith('# kavana:unit api:getTopScore\n'));
  ok(forms.length === 1, 'the guide has one block of python that starts with the line of the unit api:getTopScore: ' + forms.length);
  same('the fixed form of the file of an entry, letter for letter', forms[0] || '', S('# kavana:unit api:getTopScore', 'from kavana import db', '', '', '# kavana:clause about', 'def getTopScore():',
    '    found = db.rows(\'SELECT MAX("points") AS top FROM "Scores"\')', "    return found[0]['top'] or 0", '# kavana:end', ''));
  for (const s of [
    'The file has one function, with the name of the entry and no values. It gives the answer back.',
    'It reaches the database only through `db.rows(text, values)`. The text of a query is one plain text in quotes with no value in it, and every value is in the list.',
    'It never calls `db.run`, and it imports nothing that opens a database or a connection.',
    'A row is a dictionary whose keys are the names of the columns, exactly as in the source. A date is the text that the database holds.',
    'When nothing is found it gives back `None`, unless the intent line says otherwise.',
    '`kavana verify` holds: the file and its first line; the one function under the clause `about` with the name of the entry; no `db.run(`; no `sqlite3`;'])
    ok(has(s), 'the guide says under the form of an entry: ' + s.slice(0, 80));
} catch (e) { crashed(e); }

section('16.6 the guide: the ready-made files');
try {
  ok(has('No builder writes or changes these files.') && !has('No builder writes or changes these four files.'), 'the sentence about the ready-made files does not count them');
  const para = guideLines.filter(l => l.startsWith('**The ready-made files.**'))[0] || '';
  for (const f of ['`api/kavana/rules.py`', '`api/kavana/db.py`', '`api/kavana/server.py`', '`api/kavana/odata.py`', '`rules.json`', '`entry.json`'])
    ok(para.includes(f), 'the paragraph of the ready-made files names ' + f);
  ok(para.includes('the file of entry points, `entry.json`, in `app/api/kavana/` only'), 'and says that the file of entry points stands in the server side only');
  const tree = (guide.split('```\n')[1] || '').split('\n');
  ok(tree.some(l => /^ {2}src\/kavana\/api\.ts {2,}\S/.test(l) && l.includes('readApi') && l.includes('tableApi')), 'the tree of the browser side lists src/kavana/api.ts, with readApi and tableApi: ' + J(tree.filter(l => /api\.ts/.test(l))));
} catch (e) { crashed(e); }

section('16.6 the guide: how a unit asks an entry and uses the REST API of a table');
try {
  const ts = blocksOf('ts').join('\n');
  ok(ts.includes("import { readApi } from '@/kavana/api'") && ts.includes("const top = await readApi('getTopScore')"), 'the guide shows the import of readApi and the call readApi(\'getTopScore\')');
  ok(has("`Error('The api entry <name> did not answer.')`"), 'and says what readApi throws when the server does not answer with 200');
  ok(has('A unit that asks waits for the promise: it shows that it is loading, and says in a few words when it fails.'), 'and that the unit shows that it is loading, and says when it fails');
  ok(has('Call it in the region of the clause whose description names the entry, and in no other region.'), 'and where the call stands');
  ok(ts.includes("import { tableApi } from '@/kavana/api'"), 'the guide shows the import of tableApi');
  for (const f of ['`list(query?)`', '`count(filter?)`', '`one(id)`', '`add(row)`', '`change(id, row)`', '`remove(id)`']) ok(has(f), 'the guide gives the function ' + f + ' of tableApi');
  ok(has('`add` and `change` check the row with the rules of the columns in the browser, and give back `Saved`'), 'and what add and change give back');
  ok(has('A refusal is shown next to its input by the table of a form.'), 'and that a refusal is shown next to its input by the table of a form');
  ok(has("A webpart that hands a data shape to a function sends it with `sendForm(shapeOf('<Shape>'), values, ['<function>'])`, as a form does, and never with `runFunction`."), 'the guide says how a webpart hands a data shape to a function');
} catch (e) { crashed(e); }

section('16.6 the guide: the server, and the ways to reach it');
try {
  ok(has('`python app/api/kavana/server.py`'), 'the guide gives the command that starts the server');
  ok(has('`/api/functions/`') && has('`/api/entries/`') && has('`/odata/`'), 'and the three kinds of address');
  ok(has('`--check` only loads it.'), 'and what --check does');
  ok(!has('Write no `fetch` and no address of the server in a unit.'), 'the sentence that names fetch alone is gone');
  const line = guideLines.filter(l => l.includes('Write no `fetch`, `XMLHttpRequest`, `sendBeacon`, `WebSocket` or `EventSource`'));
  ok(line.length === 1 && /no address of the server/.test(line[0]) && /`runFunction`, `sendForm`, `readApi` and `tableApi`/.test(line[0]), 'and a sentence names the five ways, and the four calls that remain: ' + J(line.map(l => l.slice(-200))));
  ok(has('Tried only in trial builds. `app/api/` is made only'), 'the sentence that says how far the server side was tried');
  for (const f of ["| an api entry that a description names in braces | in the region of that clause: `readApi('<name>')`", '| a table with a REST API that a description names | in the region of that clause: `tableApi(\'<Table>\')` may stand', '| a data shape that a clause hands to a function | in the region of that clause: `sendForm(` is there, and `runFunction(` is not', '| the code of a unit | no `fetch(`, `XMLHttpRequest`, `sendBeacon`, `WebSocket` or `EventSource`'])
    ok(guideLines.some(l => l.startsWith(f)), 'the table of the values that the tool looks for has the row ' + f.slice(0, 60));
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
  same('old: @auth above a table with the word asks for sign-in, and above a table with none it is misplaced; a table with the word and no @auth, and a table whose database has the word, are told so; an entry that no word reaches and no description names is never used, and one with the word of its own or of its api is used',
    J(said1), J([
      'K032 @auth belongs on a page',
      "K402 The table 'Open' asks for sign-in",
      'K403 The table Naked has a REST API and no @auth',
      'K403 The table Via has a REST API and no @auth',
      "K500 The api entry 'getTwo' is declared but never used",
      "K500 The table 'Closed' is declared but never used"]));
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
  const HAND_LINES = /the fields of|send it with sendForm/;
  const L = an(LISTHAND);
  same('a function that takes one value, a list of a data shape: no call hands a shape to it', J(K.handOvers(L).map(h => h.fn)), J([]));
  ok(!/send it with sendForm/.test(briefOf(L, 'webpart:Contact')) && !/send it with sendForm/.test(briefOf(L, 'page:Home')), 'the briefs of the webpart and of the page that run it have no line about sendForm: a list is not handed over');
  same('the file of rules holds the shape that the list names, and no callback for it', J([Object.keys(JSON.parse(K.rulesFileText(L)).shapes), JSON.parse(K.rulesFileText(L)).callbacks]), J([['Lead'], {}]));
  const O = an(edit(HAND, 'function saveTheLead(lead: Lead) {', 'function saveTheLead(lead: Lead?) {'));
  same('a function that takes one value, a data shape that is optional: the calls hand it as they hand the shape that is not optional', J(K.handOvers(O).map(h => [h.fn, h.shape, h.param])), J(K.handOvers(an(HAND)).map(h => [h.fn, h.shape, h.param])));
  ok(briefOf(O, 'webpart:Contact').includes(S('    then saveTheLead(lead)', '        ' + FIELDS_LEAD, '        ' + SEND_WITH)) && briefOf(O, 'page:Home').includes(S('WebpartsCommon.Button.onClick -> saveTheLead', '    ' + FIELDS_LEAD, '    ' + SEND_WITH)),
    'and the brief writes the fields and the line about sendForm under the call and under the button');
  same('and the file of rules holds the shape, and the function as a callback', J([Object.keys(JSON.parse(K.rulesFileText(O)).shapes), JSON.parse(K.rulesFileText(O)).callbacks]), J([['Lead'], { saveTheLead: 'lead' }]));
  const P = an(LIBHAND);
  same('a function that takes one value, a ready-made data shape: a call of a webpart hands it', J(K.handOvers(P).map(h => [h.fn, h.shape, h.param])), J([['rememberPerson', 'WebpartsCommon.Person', 'person']]));
  ok(briefOf(P, 'webpart:Box').includes(S('    then rememberPerson(person)', '        the fields of WebpartsCommon.Person: name: text, role: text?, photo: image?, bio: text?', '        ' + SEND_WITH)),
    'and its brief writes the fields of the ready-made shape and the line about sendForm under the call');
  const field = (name, type, required) => S('      {', '        "field": ' + J(name) + ',', '        "type": ' + J(type) + ',', '        "required": ' + required + ',', '        "rules": []', '      }');
  same('and the file of rules holds the shape with its fields, and the function in callbacks', K.rulesFileText(P), S('{', '  "shapes": {', '    "WebpartsCommon.Person": [', [field('name', 'text', true), field('role', 'text', false), field('photo', 'image', false), field('bio', 'text', false)].join(',\n'), '    ]', '  },', '  "tables": {},', '  "callbacks": {', '    "rememberPerson": "person"', '  }', '}') + '\n');
  const E = EJ();
  same('functions that take a number and no shape: no call of a webpart or of a button hands a shape', J(K.handOvers(E).map(h => h.fn)), J([]));
  ok(!HAND_LINES.test(briefOf(E, 'webpart:Rater')) && !HAND_LINES.test(briefOf(E, 'page:Sign')), 'old: the briefs of the webpart and of the page that run them have no line about fields and sendForm');
  same('old: the file of rules of that project holds the shape that its form collects and the callback of the form, and no more', J([Object.keys(JSON.parse(K.rulesFileText(E)).shapes), JSON.parse(K.rulesFileText(E)).callbacks]), J([['Entry'], { signTheBook: 'entry' }]));
} catch (e) { crashed(e); }

section('16.2 the brief of an api entry: the part Tables holds the tables that its lines name');
try {
  const A = an(edit(ARCADE, '    getAvgRating()\n', '    getAvgRating({ human: "the mean", intent: "The mean of {Ratings.stars}, after {refresh}.", agent: "One number." })\n'));
  same('an entry whose line names a table and a function depends on both', J(unitOf(A, 'api:getAvgRating').deps), J(['table:Ratings', 'function:refresh']));
  const part = /\n## Tables[^\n]*\n([^]*?)\n\n/.exec(briefOf(A, 'api:getAvgRating'));
  same('and the part Tables of its brief holds the table with its columns, and no function', part ? part[1] : '(no part Tables)', S('Ratings', '    stars: number', '    who: text'));
} catch (e) { crashed(e); }

// ================================================================================================ more rules of kavana verify: the file of entry points, the browser side, the server side
section('16.3 the file of entry points: with no template, and in a project that has no server side');
try {
  const rules = K.rulesFileText(AR);
  const without = Object.assign({ 'web/src/kavana/rules.json': rules, 'api/kavana/rules.json': rules }, entryFiles());
  same('with no template given, the file of entry points is not asked for', J(verifyOf(AR, without).problems.filter(p => p.kind === 'template').map(p => p.text)), J([]));
  same('and with a template given, it is', J(verifyOf(AR, without, { template: {} }).problems.filter(p => p.kind === 'template').map(p => p.text)), J(['the file of entry points is missing: ' + ENTRY_JSON]));
  const PL = an(PLAIN.replace('@vue @tailwind', '@vue @python @tailwind'));
  const goneFrom = (names, profile) => (verifyOf(PL, {}, { template: {}, profile: profile || K.stackProfile(PL), built: Object.assign({}, K.snapshotOf(PL), { code: { files: Object.fromEntries(names.map(n => [n, { hash: 'x', unit: '' }])), clauses: {} } }) }).touched || []).map(t => t.file);
  same('old: a project that has no server side: the file of rules that the record holds and that is gone is not code that was touched', J(goneFrom(['api/kavana/rules.json'])), J([]));
  same('the file of entry points that the record holds and that is gone is not code that was touched either', J(goneFrom([ENTRY_JSON])), J([]));
  const elsewhere = Object.assign({}, K.stackProfile(PL), { entryFiles: ['site/entry.json'] });
  same('a profile that keeps the file of entry points outside the server side: the same', J(goneFrom(['site/entry.json'], elsewhere)), J([]));
  same('and its case beside it: that file is code that was touched when the profile does not name it', J(goneFrom(['site/entry.json'])), J(['site/entry.json']));
  same('the case beside it: another file of no unit that is gone is code that was touched', J(goneFrom(['web/src/stray.ts'])), J(['web/src/stray.ts']));
} catch (e) { crashed(e); }

section('16.4 the browser side: longer names, an escape in a name, a style, and the order of the faults of a clause');
try {
  const top = "const top = await readApi('getTopScore')";
  boardCase('readApi( and tableApi( at the end of a longer name are no calls', { w1: [top, "const a = myreadApi('getBest')", "const b = mytableApi('Nothing')", "const c = $readApi('getBest')", "const d = _tableApi('Nothing')"] }, []);
  boardCase('a name with an escape in it is not one plain text', { w1: [top, "const x = await readApi('get\\x42est')"] }, [[at1, NOT_PLAIN('readApi'), 'get\\x42est']]);
  boardCase('a call in the style of a clause is no call', { w1: [top], style: ['.a { width: fetch(1); }', ".b { height: readApi('getBest'); }"] }, []);
  const file = boardVue({ w1: [top, "const r = await fetch('/x')", 'const x = await readApi(name)', "const w = new WebSocket('/y')"] });
  const inOrder = verifyOf(AR, { [BOARD]: file }).problems.filter(p => p.kind === 'value' && p.unit === 'webpart:Board').map(p => p.text);
  same('the faults of one clause are said in the order of its lines, whatever the kind of each', J(inOrder), J([said(at1, FETCH_ITSELF, BOARD, lineOf(file, "await fetch('/x')")), said(at1, NOT_PLAIN('readApi'), BOARD, lineOf(file, 'readApi(name)')), said(at1, WAY_ITSELF('WebSocket'), BOARD, lineOf(file, 'new WebSocket'))]));
} catch (e) { crashed(e); }

// an entry that reads a table of a library and a table of the project
const LIBQ = S(
  'import TeamOne from "lib"',
  '@vue @python @tailwind',
  'website Shop {',
  '    page Home at "/" {',
  '        Hi()',
  '    }',
  '}',
  'webpart Hi() {',
  '    var h = new webpart({ human: "a hello", intent: "Shows {getOrders}." })',
  '    return h',
  '}',
  '@sqlite',
  'database D {',
  '    table Stock {',
  '        n: number',
  '    }',
  '}',
  'api {',
  '    getOrders({ human: "the orders", intent: "How many orders there are.", agent: "One number." })',
  '}');
section('16.4 the server side: the form of the function, the tables that a query reads, and the clause that a fault is said in');
try {
  entryBoth('a def in a comment is no function of its name', 'getTopScore', ['# def getTopScore():', 'x = 1'], [['api:getTopScore/about', NO_FN('getTopScore')]]);
  entryBoth('a word that ends in def is no def', 'getTopScore', ['undef getTopScore():', '    return 1'], [['api:getTopScore/about', NO_FN('getTopScore')]]);
  entryBoth('a name in double quotes that is declared and is no table (a database) is no table that a query reads', 'getTopScore', [...TOP_BODY, "    named = db.rows('SELECT \"points\" AS \"Data\" FROM \"Scores\"')"], []);
  entryBoth('a query with an f before its quote is said as a query that is not plain, and is not read for the tables that it names', 'getTopScore', [...TOP_BODY, "    other = db.rows(f'SELECT \"stars\" FROM \"Ratings\" WHERE {1}')"], [['api:getTopScore/about', QUERY_NOT_PLAIN, "db.rows(f'SELECT"]]);
  entryBoth('a table that a query of several lines reads is said at the line of its name', 'getTopScore', [...TOP_BODY, '    other = db.rows("""', '        SELECT "stars"', '        FROM "Ratings"', '    """)'], [['api:getTopScore/about', READS_TABLE('Ratings'), 'FROM "Ratings"']]);
  entryBoth('a fault that stands in a clause inside the clause about is said in the inner clause', 'getTopScore', ['def getTopScore():', '    # kavana:clause note', "    db.run('DELETE FROM \"Scores\"')", '    # kavana:end', '    return 1'], [['api:getTopScore/note', WRITES, 'db.run(']]);
  const LQ = K.analyzeFolder({ 'site.kav': LIBQ, 'lib/lib.kav': EJ_LIB });
  const orders = entryPy('getOrders', ['def getOrders():', "    a = db.rows('SELECT COUNT(*) AS n FROM \"TeamOne.Orders\"')", "    b = db.rows('SELECT COUNT(*) AS n FROM \"Stock\"')", "    return a[0]['n']"]);
  same('a table of a library in double quotes in a query is no table of the project: the table of the project is said, and the one of the library is not',
    J(valuesOf(verifyOf(LQ, { [ENTRY_FILE('getOrders')]: orders }), 'api:getOrders')), J([said('api:getOrders/about', READS_TABLE('Stock'), ENTRY_FILE('getOrders'), lineOf(orders, 'FROM "Stock"'))]));
} catch (e) { crashed(e); }

// ================================================================================================ the guide: the blocks about api entries, REST tables and the server
// Each block is a run of lines of vue-python.md, whole, letter for letter: the words that a builder copies, and the sentences around them.
const GUIDE_BLOCKS = [
  "  src/kavana/api.ts        readApi and tableApi: how a webpart asks an api entry, and uses the REST API of a table (only a project with a server side, see \"Data from the server\")",
  "A function is always passed by its name too. A webpart runs it in one way: `runFunction(name, values)`, from `@/kavana/server`, a file of the template. It takes the name of the function and its values by their names, and gives back a promise. A webpart that runs a function waits for that promise: it shows that it is working while the function runs, and says in a few words when it fails. A function that takes a data shape and no other value is not run with `runFunction`: see \"A form\". Write no `fetch`, `XMLHttpRequest`, `sendBeacon`, `WebSocket` or `EventSource`, and no address of the server, in a unit: a unit reaches the server only through `runFunction`, `sendForm`, `readApi` and `tableApi`, so that the list of entry points counts every access.",
  "A webpart that hands a data shape to a function sends it with `sendForm(shapeOf('<Shape>'), values, ['<function>'])`, as a form does, and never with `runFunction`. The brief says it under the call that hands the shape over: the fields of the shape, and that `sendForm` holds the check of the rules of its columns. The answer is one of the three above, and the webpart shows what is wrong with a field next to its input, as a form does.\n\nA webpart that gives a function a data shape together with other values checks the shape first with `checkForm(shapeOf('<Shape>'), value)`, from `@/kavana/forms`, shows what it refuses next to its input, as a form does, and only then calls `runFunction`; the brief says it under the call, and the server checks the shape again.\n\nA webpart that gives a function a list of a data shape, alone or together with other values, checks every item of it with `checkForm(shapeOf('<Shape>'), item)`, shows what an item refuses next to it, and only then calls `runFunction`; the brief says it under the call, and the server checks every item again.\n\n## Data from the server\n\nTried only in trial builds, like the server side that it asks.\n\nA webpart asks an api entry, and uses the REST API of a table, only through `@/kavana/api`, a file of the template. A brief that names an api entry or a table with a REST API says so under `## Data from the server`, with the key of the clause whose description names it and the call to write there.\n\n**An api entry.** A unit whose description names an api entry in braces, such as `{getTopScore}`, asks it with `readApi`:\n\n```ts\nimport { readApi } from '@/kavana/api'\n\nconst top = await readApi('getTopScore')   // what the entry gives back: the value of its answer\n```\n\n`readApi(name)` gives back a promise of the value that the entry answers. When the server does not answer with 200, the promise fails with `Error('The api entry <name> did not answer.')`. A unit that asks waits for the promise: it shows that it is loading, and says in a few words when it fails. Call it in the region of the clause whose description names the entry, and in no other region. The name is one plain text in quotes, in single or in double quotes: no variable, and no text joined from parts.\n\n**A table with a REST API.** A unit whose description names a table that has `@restApi` or `@restApiOData` may use its REST API with `tableApi`:\n\n```ts\nimport { tableApi } from '@/kavana/api'\n\nconst ratings = tableApi('Ratings')\nconst rows = await ratings.list()                       // the rows of one answer\nconst saved = await ratings.add({ stars: 5, who: 'Dana' })\n```\n\n`tableApi(table)` gives an object with six functions. Each gives back a promise:\n\n- `list(query?)` gives the rows of one answer. A table with `@restApi` takes no query. A table with `@restApiOData` takes a query that holds `filter`, `orderby`, `top`, `skip` and `select`.\n- `count(filter?)` gives the number of rows that fit the filter, if there is one. Only a table with `@restApiOData` answers it.\n- `one(id)` gives the row with that `id`, or `null` when there is none.\n- `add(row)` adds a row, and `change(id, row)` changes the row with that `id`.\n- `remove(id)` removes the row with that `id`, and gives back `true`, or `false` when there is none.\n\n`add` and `change` check the row with the rules of the columns in the browser, and give back `Saved`: `{ ok: true, row }` when the row was saved, and `{ ok: false, refused }` when it was not. A row that fails the check is not sent. `refused` is a list of refusals, each of the type of a refusal of a form, with the name of the column as its `field`. A refusal of the server comes back in the same type, so one webpart shows both in one way. A refusal is shown next to its input by the table of a form. Any other answer of the server fails the promise with `Error('The table <table> did not answer.')`. A row that comes back holds an `id`, and no name that starts with `@`.\n\nCall `tableApi` in the region of the clause whose description names the table, and in no other region. A table that a description names does not have to be used: its data may come through an api entry.",
  "| an api entry that a description names in braces | in the region of that clause: `readApi('<name>')`, in single or in double quotes. `readApi(` with the name of an entry that the description does not name is not allowed there |\n| a table with a REST API that a description names | in the region of that clause: `tableApi('<Table>')` may stand, and does not have to. `tableApi(` with the name of another table is not allowed there |\n| a data shape that a clause hands to a function | in the region of that clause: `sendForm(` is there, and `runFunction(` is not |\n| the code of a unit | no `fetch(`, `XMLHttpRequest`, `sendBeacon`, `WebSocket` or `EventSource`: a unit reaches the server only through `runFunction`, `sendForm`, `readApi` and `tableApi`. `fetch(` as the end of a longer name, such as `prefetch(`, does not count |",
  "Tried only in trial builds. `app/api/` is made only for a project that has a function, a service, a database or an api entry.",
  "**The files.** The code of the server runs from `app/api/`. The file of a unit starts with `# kavana:unit <id>`, and holds each clause of the unit in a region that starts with `# kavana:clause <key>` and ends with `# kavana:end`. The tool finds the code of a unit of the server side by that first line, wherever the file is under `app/api/`. It checks the rules of the columns, the queries and the form of an api entry there, and no other declared value of the server side yet.",
  "| `api:<name>` | one api entry, `api/entries/<name>.py`. One function with the name of the entry, in the clause `about` |",
  "**The ready-made files.** No builder writes or changes these files. Four come with the template: `api/kavana/rules.py`, `api/kavana/db.py`, `api/kavana/server.py` and `api/kavana/odata.py`. The tool writes two more from the source. One is the file of the rules of the project, `rules.json`, with the same bytes in `app/api/kavana/` and in `app/web/src/kavana/`. The other is the file of entry points, `entry.json`, in `app/api/kavana/` only. `kavana next` writes each of them again from the source when it is missing or is not what the source gives.",
  "- `entry.json` lists everything that the browser may reach: `functions`, with the values of each in order and the type of each value; `entries`, each with `rest` true or false; and `tables`, only those with a REST API, each with `rest` `crud` or `odata`. Everything is in the order of the source. The server answers only what the file lists.\n- `odata.py` answers the REST API of the tables from the file of rules and from `entry.json`. No unit of the project carries any of it.\n\n**The server.** The site is started with `python app/api/kavana/server.py`. The server loads every unit of the server side, serves the built browser side, and answers three kinds of address: `/api/functions/` for a function, `/api/entries/` for an api entry, and `/odata/` for the REST API of a table, each followed by the name. `python app/api/kavana/server.py --check` does not start it: `--check` only loads it. The server side is loaded, one line says so, and nothing is served. An api entry runs while the connection of the server can only read.",
  "**An api entry.** The brief of an entry gives its lines and the tables that the lines name, and the file of an entry stands in this fixed form:\n\n```python\n# kavana:unit api:getTopScore\nfrom kavana import db\n\n\n# kavana:clause about\ndef getTopScore():\n    found = db.rows('SELECT MAX(\"points\") AS top FROM \"Scores\"')\n    return found[0]['top'] or 0\n# kavana:end\n```\n\n- The file has one function, with the name of the entry and no values. It gives the answer back.\n- It reaches the database only through `db.rows(text, values)`. The text of a query is one plain text in quotes with no value in it, and every value is in the list.\n- It never calls `db.run`, and it imports nothing that opens a database or a connection.\n- What it gives back is what the intent line says: one number, one text, one row, or rows. A row is a dictionary whose keys are the names of the columns, exactly as in the source. A date is the text that the database holds.\n- When nothing is found it gives back `None`, unless the intent line says otherwise.\n- It reads the tables that its lines name, and no other table.\n- `kavana verify` holds: the file and its first line; the one function under the clause `about` with the name of the entry; no `db.run(`; no `sqlite3`; the queries as written above; and that a table of the project whose name stands in double quotes in a query is one that the lines of the entry name."
];
section('16.6 the guide: the blocks about api entries, REST tables and the server stand in it, letter for letter');
try {
  GUIDE_BLOCKS.forEach((block, i) => {
    const lost = block.split('\n').find(l => l && !guide.includes(l));
    ok(guide.includes(block), 'block ' + (i + 1) + ' of ' + GUIDE_BLOCKS.length + ' stands in the guide: ' + J(block.slice(0, 70)) + (lost === undefined ? '' : ', and this line is not there: ' + J(lost.slice(0, 120))));
  });
} catch (e) { crashed(e); }

// ================================================================================================ the part Data from the server for an entry that could not be read, and what verify counts
section('16.2 an entry that the review could not read: the part Data from the server says so');
try {
  const UNC = an(edit(ARCADE, '    getAvgRating()\n', '    getAvgRating({ human: "the mean", unclear: "the mean of what?" })\n'));
  ok(briefOf(UNC, 'webpart:Board').includes("[when:refresh]  readApi('getAvgRating')\n    gives: UNCLEAR: the mean of what?\n"), 'a webpart whose clause names it: the line of the entry says UNCLEAR, with what the agent asked');
  ok(briefOf(UNC, 'api:getAvgRating').includes('\n## Gives                     (what comes back to the browser: exactly this, and nothing more of a table)\ngetAvgRating()\n    human   the mean\n    intent  UNCLEAR: the mean of what?\n'), 'and the brief of the entry says the same under Gives');
} catch (e) { crashed(e); }

section('16.4 what verify counts as checked');
try {
  const checked = (A, files) => verifyOf(A, files).values.checked;
  same('old: a project with no entry and no REST word, with no code', String(checked(an(HAND), {})), '2');
  // every text column is scanned, so each of the three tables of the project has a rule, and the code of each is looked for
  const NO_TABLE = (t) => 'table:' + t + '   the table ' + t + ' has rules, and no code of it was found: a file under api/ whose first line is # kavana:unit table:' + t + '   (no file)';
  const THREE_TABLES = ['Logs', 'Ratings', 'Scores'].map(NO_TABLE);
  same('a project with three entries and no code: one value for each of its three tables, which have rules and no code, and one for each entry that has no code', String(checked(AR, {})), '6');
  same('and these six are what fails there', J(valuesOf(verifyOf(AR, {}))), J(['getAvgRating', 'getBest', 'getTopScore'].map(n => 'api:' + n + '   ' + NO_CODE(n) + '   (no file)').concat(THREE_TABLES)));
  same('the three entries in the fixed form: for each, its function, no query that is not plain, no write, no table that its lines do not name, and one for each plain query: fifteen of theirs beside the three of the tables, and no failure of theirs', String(checked(AR, entryFiles())), '18');
  same('and what fails there is the three tables alone', J(valuesOf(verifyOf(AR, entryFiles()))), J(THREE_TABLES));
  same('and the webpart Board, which asks the two entries that its lines name: two more', String(checked(AR, Object.assign({ [BOARD]: boardVue({}) }, entryFiles()))), '20');
  same('a webpart that hands a data shape and sends it through sendForm: one more', String(checked(an(HAND), { [CONTACT]: contactVue({}) })), '3');
} catch (e) { crashed(e); }

// ================================================================================================ parameterized SQL: a fixed rule of every database
// The tool reads the Python files of the server side for their queries in every project with a database, with nothing written in the source. TALLY has a
// database with no rule on any column, no form and no api entry, so the database alone asks for this.
const TALLY = S(
  '@vue @python @tailwind',
  'website Tally {',
  '    page Home at "/" { }',
  '}',
  '@sqlite',
  'database Data {',
  '    table Scores {',
  '        points: number',
  '    }',
  '}',
  'function dropUnder(least: number) {',
  '    "Remove every score under {least}."',
  '}');
// the same project with no database
const NODB = edit(TALLY, '@sqlite\ndatabase Data {\n    table Scores {\n        points: number\n    }\n}\n', '');
const DROP = 'api/functions/dropUnder.py';
const dropPy = (line) => S('# kavana:unit function:dropUnder', 'from kavana import db', '', '', '# kavana:clause signature', 'def dropUnder(least):', '    # kavana:end', '', '    # kavana:clause line:1', '    ' + line, '    # kavana:end', '');
const PASSED = "db.run('DELETE FROM \"Scores\" WHERE \"points\" < ?', [least])";
const JOINED = "db.run('DELETE FROM \"Scores\" WHERE \"points\" < ' + str(least))";
const BUILT = [
  ['joined with +', JOINED],
  ['with an f before its quote', "db.run(f'DELETE FROM \"Scores\" WHERE \"points\" < {least}')"],
  ['filled in with %', "db.run('DELETE FROM \"Scores\" WHERE \"points\" < %d' % least)"],
  ['filled in with .format(', "db.run('DELETE FROM \"Scores\" WHERE \"points\" < {}'.format(least))"],
  ['joined with + in db.rows(', "found = db.rows('SELECT \"points\" FROM \"Scores\" WHERE \"points\" < ' + str(least))"]];
section('16.4 the server side: in every project with a database, a value is handed to a query as a parameter');
try {
  const T = an(TALLY), N = an(NODB);
  const loud = (A) => A.order.flatMap(f => A.files[f].diags.filter(d => d.sev === 'error' || d.sev === 'warning').map(d => d.code));
  same('the two projects have no error and no warning, and no column of the database has a rule', J([loud(T), loud(N), K.tableRules(T).flatMap(t => t.columns.flatMap(c => c.rules))]), J([[], [], []]));
  // the values that fail, and how many the tool looked at
  const run = (A, files) => { const res = verifyOf(A, files); return J([valuesOf(res), res.values.checked]); };
  same('a query that hands its value over as a parameter passes, and the file was read: two values counted, one because it uses no sqlite3 and no .execute( of its own, one for its query', run(T, { [DROP]: dropPy(PASSED) }), J([[], 2]));
  BUILT.forEach(([how, line]) => {
    const file = dropPy(line);
    same('the text of a query built from a value, ' + how + ': the function is told, in the clause of that line', J(valuesOf(verifyOf(T, { [DROP]: file }))), J([said('function:dropUnder/line:1', QUERY_NOT_PLAIN, DROP, lineOf(file, line))]));
  });
  same('the case beside it: the same file in a project with no database is not read for its queries', run(N, { [DROP]: dropPy(JOINED) }), J([[], 0]));
  const helper = S('import sqlite3', '', '', 'def drop(connection, least):', "    connection.execute('DELETE FROM \"Scores\" WHERE \"points\" < ' + str(least))", '');
  same('a file that names no unit is read too, and what is wrong in it is told at the database', J(valuesOf(verifyOf(T, { 'api/helpers.py': helper }))),
    J([said('database:Data', EXEC_ITSELF('execute'), 'api/helpers.py', 5), said('database:Data', SQLITE_ITSELF, 'api/helpers.py', 1)].sort()));
  const readyDir = path.join(root, '..', 'claude-plugin', 'skills', 'kavana', 'reference', 'stacks', 'vue-python', 'template', 'api', 'kavana');
  const ready = Object.fromEntries(fs.readdirSync(readyDir).filter(f => f.endsWith('.py')).map(f => ['api/kavana/' + f, fs.readFileSync(path.join(readyDir, f), 'utf8')]));
  same('the ready-made Python files of the template, which use sqlite3 themselves, are not read', run(T, ready), J([[], 0]));
  ok(valuesOf(verifyOf(T, { 'api/db.py': ready['api/kavana/db.py'] })).length > 0, 'the case beside it: the db.py of the template put outside api/kavana/ is read, and told');
  // an entry is held to its form in every project, with a database or with none
  const NA = an(edit(NODB, 'function dropUnder', 'api {\n    getOne({ intent: "Gives the number one." })\n}\nfunction dropUnder'));
  const one = entryPy('getOne', ['def getOne():', "    db.run('DELETE FROM \"Scores\"')", '    return 1']);
  same('and an api entry of a project with no database is held to its form all the same', J(valuesOf(verifyOf(NA, { [ENTRY_FILE('getOne')]: one }))), J([said('api:getOne/about', WRITES, ENTRY_FILE('getOne'), lineOf(one, 'db.run('))]));
} catch (e) { crashed(e); }

// ================================================================================================ a call inside a block of actions
section('16.2 and 16.4: a call inside a block of actions that hands a data shape to a function');
try {
  const BLOCK = edit(HAND, '    } => saveTheLead(lead)\n', '    } => {\n        resetAll()\n        saveTheLead(lead)\n    }\n');
  const A = an(BLOCK);
  ok(briefOf(A, 'webpart:Contact').includes('    then { resetAll(); saveTheLead(lead) }\n        ' + FIELDS_LEAD + '\n        ' + SEND_WITH + '\n'), 'the brief writes the two lines under the line of the block, once, for the call of the block that hands the shape');
  const contactBlock = (code) => S('<!-- kavana:unit webpart:Contact -->', '<script setup lang="ts">', "import { sendForm, shapeOf } from '@/kavana/forms'", "import { runFunction } from '@/kavana/server'", '',
    '// kavana:clause when:resetAll+saveTheLead', ...code, '// kavana:end', '', '// kavana:clause when:resetAll', "await runFunction('resetAll', {})", '// kavana:end', '</script>', '');
  const run = (code) => { const file = contactBlock(code); return J(valuesOf(verifyOf(A, { [CONTACT]: file }), 'webpart:Contact')); };
  same('verify: a clause whose block hands the shape and whose code does not send it', run(['const result = 1']), J([said('webpart:Contact/when:resetAll+saveTheLead', SHAPE_NOT_SENT, CONTACT, 0)]));
  same('and its case beside it: the code that sends it through sendForm', run(["const result = await sendForm(shapeOf('Lead'), values, ['saveTheLead'])"]), J([]));
} catch (e) { crashed(e); }

// ================================================================================================ what Vue runs in a template, the other four ways, the function of an entry, the two files of the fixed part
section('16.4 the browser side: in a template only what Vue runs is code');
try {
  const clean = (label, lines) => boardCase(label, { template: lines }, []);
  const refused = (label, lines, needle, text) => boardCase(label, { template: lines }, [[atC, text || FETCH_ITSELF, needle]]);
  clean('a text between tags that names two of the ways', ['  <p>Learn how WebSocket and EventSource keep a page live.</p>']);
  clean('a plain attribute that holds the name of a way', ['  <div title="WebSocket">{{ top }}</div>']);
  clean('a quoted text inside {{ }}', ['  <div>{{ "fetch(" }}</div>']);
  clean('a quoted text in single quotes and one in backquotes inside {{ }}', ["  <div>{{ 'XMLHttpRequest' }} {{ `sendBeacon` }}</div>"]);
  clean('a call written in the text between tags', ["  <p>Call fetch('/x') to learn more.</p>"]);
  clean('the name of a way as the name of a tag', ['  <WebSocket />', '  <EventSource></EventSource>']);
  clean('{{ }} inside a plain attribute is no interpolation of Vue, and no code', ["  <div title=\"{{ fetch('/x') }}\">{{ top }}</div>"]);
  clean('an attribute whose name only looks like a binding', ["  <div data-fetch=\"fetch('/x')\" title=\"a@click\" class=\"v-fetch(1)\"></div>"]);
  clean('a quoted text inside the value of @click', ['  <button @click="log(\'fetch(\')">go</button>']);
  clean('a text in backquotes inside a binding', ['  <div :title="`WebSocket`"></div>']);
  clean('a comment of the template', ["  <!-- fetch('/x') -->", "  <!-- {{ fetch('/x') }} -->", "  <!-- <button @click=\"fetch('/x')\"></button> -->"]);
  clean('a comment of the template over several lines', ['  <!--', "    fetch('/x')", '  -->']);
  refused('the value of @click', ['  <button @click="fetch(\'/x\')">go</button>'], "fetch('/x')");
  refused('the value of an attribute that is bound with :', ['  <img :src="fetch(\'/x\')">'], "fetch('/x')");
  refused('the inside of {{ }}', ["  <div>{{ fetch('/x') }}</div>"], "fetch('/x')");
  refused('the value of an attribute that starts with v-', ['  <li v-for="n in fetch(\'/x\')">{{ n }}</li>'], "fetch('/x')");
  refused('the value of an attribute that starts with #', ['  <template #item="fetch(\'/x\')">{{ top }}</template>'], "fetch('/x')");
  refused('the value of v-on with an argument and a modifier', ['  <button v-on:click.once="fetch(\'/x\')">go</button>'], "fetch('/x')");
  refused('a value in single quotes', ["  <button @click='fetch(\"/x\")'>go</button>"], 'fetch("/x")');
  refused('a value with no quotes', ['  <button @click=fetch(1)>go</button>'], 'fetch(1)');
  refused('a > inside a plain attribute does not end the tag', ['  <div title="a > b" @click="fetch(\'/x\')">go</div>'], "fetch('/x')");
  refused('{{ }} after other tags in the text', ["  <p>One <b>two</b> {{ fetch('/x') }}</p>"], "fetch('/x')");
  refused('a way other than fetch in a binding', ["  <div :s=\"new WebSocket('ws://x')\"></div>"], 'WebSocket', WAY_ITSELF('WebSocket'));
  refused('a way other than fetch inside {{ }}', ["  <div>{{ new EventSource('/x') }}</div>"], 'EventSource', WAY_ITSELF('EventSource'));
  refused('an expression over two lines: the line of the call is the line of the problem', ['  <div>{{', "    fetch('/x')", '  }}</div>'], "fetch('/x')");
  refused('a tag over several lines', ['  <button', '    class="a"', "    @click=\"fetch('/x')\"", '  >go</button>'], "fetch('/x')");
  refused('an attribute that starts at the start of the next line, with no space in front of it', ['  <button', "@click=\"fetch('/x')\">go</button>"], "fetch('/x')");
  refused('a / between the attributes of a tag is no end of the tag', ["  <button / @click=\"fetch('/x')\">go</button>"], "fetch('/x')");
  refused('an attribute that follows a quoted value with no space between them', ["  <div title=\"a\"@click=\"fetch('/x')\">go</div>"], "fetch('/x')");
  refused('a value in single quotes that holds a text in double quotes ahead of the call', ["  <button @click='say(\"hi\"); fetch(\"/x\")'>go</button>"], 'fetch("/x")');
  refused('a value in double quotes that holds a text in single quotes ahead of the call', ['  <button @click="say(\'hi\'); fetch(\'/x\')">go</button>'], "fetch('/x')");
  clean('a value with no quotes ends at the >, and the text after it is no code', ['  <p :a=b>WebSocket stays a text</p>']);
  clean('an attribute with no value does not take the next attribute for its value', ['  <span v-else class=WebSocket>x</span>']);
  // the names that readApi( and tableApi( take are read in the same code
  refused('readApi( with a name in a variable, in the value of @click', ['  <button @click="readApi(name)">go</button>'], 'readApi(name)', NOT_PLAIN('readApi'));
  clean('readApi( in the text between tags is no call', ["  <p>readApi('getBest') gives the best.</p>"]);
  clean('tableApi( in the text between tags is no call', ["  <p>tableApi('Scores') uses a table.</p>"]);
  boardCase('an entry that a binding asks, and that the description names, is asked', { w1: ["const ratings = tableApi('Ratings')"], template: ['  <!-- kavana:clause webpart:1 -->', '  <div :t="readApi(\'getTopScore\')"></div>', '  <!-- kavana:end -->'] }, []);
  refused('an entry that the description does not name, asked in a binding', ['  <div :t="readApi(\'getBest\')"></div>'], "readApi('getBest')", NOT_NAMED('getBest'));
} catch (e) { crashed(e); }

section('16.4 the browser side: the other four ways are seen in the form too, and a file of Python is not read for them');
try {
  const FO = an(FORMED);
  const formFile = (line) => S('<!-- kavana:unit site -->', '<script setup lang="ts">', '// kavana:clause WebpartsCommon.Form', "import { sendForm, shapeOf } from '@/kavana/forms'", "const sent = sendForm(shapeOf('Lead'), {}, ['saveTheLead'])", line, '// kavana:end', '</script>', '');
  [['XMLHttpRequest', 'const q = new XMLHttpRequest()'], ['sendBeacon', "navigator.sendBeacon('/x')"], ['WebSocket', "const w = new WebSocket('ws://x')"], ['EventSource', "const e = new EventSource('/x')"]].forEach(([nm, line]) => {
    const file = formFile(line);
    same('the form that uses ' + nm + ' itself is told by the rule of the five ways', J(valuesOf(verifyOf(FO, { 'web/src/library/Form.vue': file }), 'site').filter(t => t.includes(nm))),
      J([said('site/WebpartsCommon.Form', WAY_ITSELF(nm), 'web/src/library/Form.vue', lineOf(file, line))]));
  });
  entryBoth('fetch( and the other ways in the code of an api entry: the rules of the browser side are not applied to a file of Python', 'getTopScore',
    [...TOP_BODY, "    r = fetch('/x')", '    w = WebSocket()', '    q = XMLHttpRequest()', '    e = EventSource()', "    s = sendBeacon('/x')", "    a = readApi('getBest')"], []);
} catch (e) { crashed(e); }

section('16.4 the server side: the function of an entry stands at the start of a line');
try {
  const NF = (nm) => [['api:' + nm + '/about', NO_FN(nm)]];
  entryBoth('a function inside a block does not stand at the start of a line', 'getTopScore', ['if True:', '    def getTopScore():', '        return 1'], NF('getTopScore'));
  entryBoth('a function that is indented by one space', 'getTopScore', [' def getTopScore():', '    return 1'], NF('getTopScore'));
  entryBoth('async def is not the form of an entry', 'getTopScore', ['async def getTopScore():', '    return 1'], NF('getTopScore'));
  entryBoth('a return annotation', 'getTopScore', ['def getTopScore() -> int:', '    return 1'], []);
  entryBoth('a return annotation that holds brackets and a space, and a space in front of the colon', 'getTopScore', ['def getTopScore ( ) -> dict[str, int] :', '    return {}'], []);
  entryBoth('a return annotation, and a comment after the colon', 'getTopScore', ['def getTopScore() -> int:  # the top', '    return 1'], []);
  entryBoth('a return annotation and a value that the function takes', 'getTopScore', ['def getTopScore(limit) -> int:', '    return 1'], NF('getTopScore'));
  entryBoth('an arrow and no colon', 'getTopScore', ['def getTopScore() -> int', '    return 1'], NF('getTopScore'));
  entryBoth('a function of its name that stands only inside a quoted text', 'getTopScore', ['NOTE = """', 'def getTopScore():', '    return 1', '"""'], NF('getTopScore'));
  entryBoth('a function of its name inside a quoted text, and the function itself', 'getTopScore', ['NOTE = """', 'def getTopScore():', '"""', 'def getTopScore():', '    return 1'], []);
  entryBoth('a function whose name only starts with the name of the entry', 'getTopScore', ['def getTopScoreNow():', '    return 1'], NF('getTopScore'));
} catch (e) { crashed(e); }

section('16.3 the file of entry points: not asked for with no server side, and the order of the problems of the two files');
try {
  const PL = an(PLAIN.replace('@vue @tailwind', '@vue @python @tailwind'));
  const fixed = (A, files) => verifyOf(A, files, { template: {} }).problems.filter(p => /^the file of /.test(p.text)).map(p => p.text);
  same('a project with no server side and a template: no file of rules and no file of entry points is asked for', J(fixed(PL, {})), J([]));
  const RULES_AT = ['web/src/kavana/rules.json', 'api/kavana/rules.json'];
  same('a project with a server side and none of the three files: the two files of rules in the order of the profile, then the file of entry points', J(fixed(AR, {})),
    J(['the file of rules is missing: ' + RULES_AT[0], 'the file of rules is missing: ' + RULES_AT[1], 'the file of entry points is missing: ' + ENTRY_JSON]));
  same('all three wrong: the same order', J(fixed(AR, { [RULES_AT[0]]: '{}\n', [RULES_AT[1]]: '{}\n', [ENTRY_JSON]: '{}\n' })),
    J(['the file of rules is not what the source gives now: ' + RULES_AT[0], 'the file of rules is not what the source gives now: ' + RULES_AT[1], 'the file of entry points is not what the source gives now: ' + ENTRY_JSON]));
  const rules = K.rulesFileText(AR), entry = K.entryFileText(AR);
  same('a file of rules wrong in one place and the file of entry points wrong: the file of rules first', J(fixed(AR, { [RULES_AT[0]]: rules, [RULES_AT[1]]: '{}\n', [ENTRY_JSON]: '{}\n' })),
    J(['the file of rules is not what the source gives now: ' + RULES_AT[1], 'the file of entry points is not what the source gives now: ' + ENTRY_JSON]));
  same('the files of rules right and the file of entry points missing: it alone', J(fixed(AR, { [RULES_AT[0]]: rules, [RULES_AT[1]]: rules })), J(['the file of entry points is missing: ' + ENTRY_JSON]));
  same('the file of entry points right and the files of rules missing: those alone, in order', J(fixed(AR, { [ENTRY_JSON]: entry })),
    J(['the file of rules is missing: ' + RULES_AT[0], 'the file of rules is missing: ' + RULES_AT[1]]));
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
const CHECK_LINE = (shape, value) => 'check it with checkForm(shapeOf(\'' + shape + '\'), ' + value + ') before you run the function, and show what it refuses next to its input: the server checks it again';
const NOT_CHECKED = 'the data shape is not checked before it is sent: checkForm( is not in the code of this clause';
const SEND_LINE = /send it with sendForm/;
const ANY_LINE = /the fields of|checkForm|sendForm/;
// the line under a call that gives a function a list of a data shape, and the project of it: a function that takes a list and nothing else, and a call
// of a webpart and a button that run it (the body keeps no row: a list is no row)
const CHECK_ITEMS = (shape, value) => 'check every item of ' + value + ' with checkForm(shapeOf(\'' + shape + '\'), item) before you run the function, and show what an item refuses next to it: the server checks every item again';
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
  ok(mc.includes(S('    then tagTheLead(tag, lead)', '        ' + FIELDS_LEAD, '        ' + CHECK_LINE('Lead', 'lead'), '[when:resetAll]')),
    'the brief of the webpart writes, under the call that gives a function a tag and a shape, the fields of the shape and the line of the check');
  ok(!SEND_LINE.test(mc), 'and no line about sendForm: the shape is not sent through it');
  ok(briefOf(MA, 'page:Home').includes(S('## Wiring', 'WebpartsCommon.Button.onClick -> tagTheLead', '    ' + FIELDS_LEAD, '    ' + CHECK_LINE('Lead', 'lead'))),
    'the wiring of a button that runs such a function has the same two lines, with the name of the value');
  same('no call hands the shape alone to a function that takes a tag as well', J(K.handOvers(MA).map(h => h.fn)), J([]));
  const swapped = an(edit(edit(MIXED, 'function tagTheLead(tag: text, lead: Lead) {', 'function tagTheLead(lead: Lead, tag: text) {'), '    } => tagTheLead(tag, lead)\n', '    } => tagTheLead(lead, tag)\n'));
  ok(briefOf(swapped, 'webpart:Contact').includes(S('    then tagTheLead(lead, tag)', '        ' + FIELDS_LEAD, '        ' + CHECK_LINE('Lead', 'lead'))), 'the shape first and the tag after it: the same lines');
  const named = an(edit(MIXED, '    } => tagTheLead(tag, lead)\n', '    } => tagTheLead(lead: filled, tag: tag)\n'));
  ok(briefOf(named, 'webpart:Contact').includes(S('        ' + FIELDS_LEAD, '        ' + CHECK_LINE('Lead', 'filled'))), 'a value that the call gives by name: the line names the value that stands for the shape');
  const two = an(edit(edit(MIXED, 'function tagTheLead(tag: text, lead: Lead) {', 'function tagTheLead(tag: text, lead: Lead, other: Lead) {'), '    } => tagTheLead(tag, lead)\n', '    } => tagTheLead(tag, lead, other)\n'));
  ok(briefOf(two, 'webpart:Contact').includes(S('    then tagTheLead(tag, lead, other)', '        ' + FIELDS_LEAD, '        ' + CHECK_LINE('Lead', 'lead'), '        ' + FIELDS_LEAD, '        ' + CHECK_LINE('Lead', 'other'))),
    'a function that takes two shapes: the two lines for each, in the order of its values');
  const listed = an(edit(edit(MIXED, 'function tagTheLead(tag: text, lead: Lead) {', 'function tagTheLead(tag: text, lead: Lead[]) {'), '    Leads.add(lead)\n', '    "Keep every lead."\n'));
  ok(!SEND_LINE.test(briefOf(listed, 'webpart:Contact')) && !SEND_LINE.test(briefOf(listed, 'page:Home')) && !briefOf(listed, 'webpart:Contact').includes(CHECK_LINE('Lead', 'lead')) && !briefOf(listed, 'page:Home').includes(CHECK_LINE('Lead', 'lead')),
    'a function that takes a tag and a list of a data shape: no line about sendForm, and not the line that checks one shape (the lines of a list are in the section of lists)');
  const plain = an(edit(edit(MIXED, 'function tagTheLead(tag: text, lead: Lead) {', 'function tagTheLead(tag: text, lead: text) {'), '    Leads.add(lead)\n', '    "Keep it."\n'));
  ok(!ANY_LINE.test(briefOf(plain, 'webpart:Contact')) && !ANY_LINE.test(briefOf(plain, 'page:Home')), 'a function that takes no shape: no line about fields, check or sendForm');
  const ready = an(edit(edit(LIBHAND, 'function rememberPerson(person: WebpartsCommon.Person) {', 'function rememberPerson(tag: text, person: WebpartsCommon.Person) {'), '    } => rememberPerson(person)\n', '    } => rememberPerson(tag, person)\n'));
  ok(briefOf(ready, 'webpart:Box').includes(S('    then rememberPerson(tag, person)', '        the fields of WebpartsCommon.Person: name: text, role: text?, photo: image?, bio: text?', '        ' + CHECK_LINE('WebpartsCommon.Person', 'person'))),
    'a ready-made data shape that comes after a tag: the fields of that shape, and the check');
  // a function that takes the shape and one more value, however small, is not given the shape alone
  const small = an(edit(HAND, 'function saveTheLead(lead: Lead) {', 'function saveTheLead(lead: Lead, note: text?) {'));
  const sc = briefOf(small, 'webpart:Contact');
  ok(sc.includes(S('    then saveTheLead(lead)', '        ' + FIELDS_LEAD, '        ' + CHECK_LINE('Lead', 'lead'))) && !SEND_LINE.test(sc), 'a function that takes the shape and one value more, an optional one: the check, and no sendForm');
  ok(briefOf(small, 'page:Home').includes(S('WebpartsCommon.Button.onClick -> saveTheLead', '    ' + FIELDS_LEAD, '    ' + CHECK_LINE('Lead', 'lead'))), 'and so is its button');
  same('and no call hands it the shape alone', J(K.handOvers(small).map(h => h.fn)), J([]));
  // the function that takes the shape alone keeps the lines of sendForm, beside the other
  const BA = an(BOTH);
  ok(briefOf(BA, 'page:Home').includes(S('WebpartsCommon.Button.onClick -> saveTheLead', '    ' + FIELDS_LEAD, '    ' + SEND_WITH)), 'in a project with both, the function that takes the shape alone has the lines of sendForm');
  ok(briefOf(BA, 'page:Home').includes(S('WebpartsCommon.Button.onClick -> tagTheLead', '    ' + FIELDS_LEAD, '    ' + CHECK_LINE('Lead', 'lead'))), 'and the other has the check');
  same('only the function that takes the shape alone is handed it', J(K.handOvers(BA).map(h => h.fn)), J(['saveTheLead']));
} catch (e) { crashed(e); }

section('16.2 a call that gives a function a list of a data shape: the brief says how to check every item');
try {
  const LA = an(LISTS);
  same('the project has no error and no warning', J(LA.order.flatMap(f => LA.files[f].diags.filter(d => d.sev === 'error' || d.sev === 'warning').map(d => d.code))), J([]));
  const lc = briefOf(LA, 'webpart:Contact');
  ok(lc.includes(S('    then saveTheLeads(leads)', '        ' + FIELDS_LEAD, '        ' + CHECK_ITEMS('Lead', 'leads'), '[when:resetAll]')),
    'the brief of the webpart writes, under the call that gives a function a list of a data shape, the fields of the shape and the line that checks every item');
  ok(!SEND_LINE.test(lc) && !lc.includes(CHECK_LINE('Lead', 'leads')), 'and no line about sendForm, and not the line that checks one shape: a list is not handed over');
  ok(briefOf(LA, 'page:Home').includes(S('## Wiring', 'WebpartsCommon.Button.onClick -> saveTheLeads', '    ' + FIELDS_LEAD, '    ' + CHECK_ITEMS('Lead', 'leads'))),
    'the wiring of a button that runs such a function has the same two lines, with the name of the value');
  same('no call hands a shape alone to a function that takes a list', J(K.handOvers(LA).map(h => h.fn)), J([]));
  const variant = (header, call) => an(edit(edit(LISTS, 'function saveTheLeads(leads: Lead[]) {', header), '    } => saveTheLeads(leads)\n', '    } => ' + call + '\n'));
  const tagFirst = variant('function saveTheLeads(tag: text, leads: Lead[]) {', 'saveTheLeads(tag, leads)');
  ok(briefOf(tagFirst, 'webpart:Contact').includes(S('    then saveTheLeads(tag, leads)', '        ' + FIELDS_LEAD, '        ' + CHECK_ITEMS('Lead', 'leads'), '[when:resetAll]')), 'a tag in front of the list: the same two lines');
  const tagAfter = variant('function saveTheLeads(leads: Lead[], tag: text) {', 'saveTheLeads(leads, tag)');
  ok(briefOf(tagAfter, 'webpart:Contact').includes(S('    then saveTheLeads(leads, tag)', '        ' + FIELDS_LEAD, '        ' + CHECK_ITEMS('Lead', 'leads'), '[when:resetAll]')), 'a tag behind the list: the same two lines');
  ok(briefOf(tagFirst, 'page:Home').includes(S('WebpartsCommon.Button.onClick -> saveTheLeads', '    ' + FIELDS_LEAD, '    ' + CHECK_ITEMS('Lead', 'leads'))), 'and the button that runs it, which writes no value, has them with the name of the value');
  const named = variant('function saveTheLeads(tag: text, leads: Lead[]) {', 'saveTheLeads(leads: filled, tag: tag)');
  ok(briefOf(named, 'webpart:Contact').includes(S('        ' + FIELDS_LEAD, '        ' + CHECK_ITEMS('Lead', 'filled'))), 'a value that the call gives by name: the line names the value that stands for the list');
  const optional = variant('function saveTheLeads(leads: Lead[]?) {', 'saveTheLeads(leads)');
  ok(briefOf(optional, 'webpart:Contact').includes(S('    then saveTheLeads(leads)', '        ' + FIELDS_LEAD, '        ' + CHECK_ITEMS('Lead', 'leads'))), 'a list that is optional: the same two lines');
  const two = variant('function saveTheLeads(leads: Lead[], more: Lead[]) {', 'saveTheLeads(leads, more)');
  ok(briefOf(two, 'webpart:Contact').includes(S('    then saveTheLeads(leads, more)', '        ' + FIELDS_LEAD, '        ' + CHECK_ITEMS('Lead', 'leads'), '        ' + FIELDS_LEAD, '        ' + CHECK_ITEMS('Lead', 'more'))),
    'a function that takes two lists: the two lines for each, in the order of its values');
  const both = variant('function saveTheLeads(lead: Lead, leads: Lead[]) {', 'saveTheLeads(lead, leads)');
  ok(briefOf(both, 'webpart:Contact').includes(S('    then saveTheLeads(lead, leads)', '        ' + FIELDS_LEAD, '        ' + CHECK_LINE('Lead', 'lead'), '        ' + FIELDS_LEAD, '        ' + CHECK_ITEMS('Lead', 'leads'))),
    'a shape and a list of it in one function: the check of the shape and the check of every item, in the order of its values');
  const texts = variant('function saveTheLeads(leads: text[]) {', 'saveTheLeads(leads)');
  ok(!ANY_LINE.test(briefOf(texts, 'webpart:Contact')) && !ANY_LINE.test(briefOf(texts, 'page:Home')), 'a list of text: no line about fields, check or sendForm');
  const people = an(edit(edit(LIBHAND, 'function rememberPerson(person: WebpartsCommon.Person) {', 'function rememberPerson(people: WebpartsCommon.Person[]) {'), 'person holds who.', 'people holds who.').replace('=> rememberPerson(person)', '=> rememberPerson(people)'));
  ok(briefOf(people, 'webpart:Box').includes(S('    then rememberPerson(people)', '        the fields of WebpartsCommon.Person: name: text, role: text?, photo: image?, bio: text?', '        ' + CHECK_ITEMS('WebpartsCommon.Person', 'people'))),
    'a list of a ready-made data shape: the fields of that shape, and the check of every item');
  // a function that takes a shape alone keeps the lines of sendForm, beside the function that takes a list
  const AND = an(LISTAND);
  ok(briefOf(AND, 'page:Home').includes(S('WebpartsCommon.Button.onClick -> saveTheLead', '    ' + FIELDS_LEAD, '    ' + SEND_WITH)) && briefOf(AND, 'page:Home').includes(S('WebpartsCommon.Button.onClick -> saveTheLeads', '    ' + FIELDS_LEAD, '    ' + CHECK_ITEMS('Lead', 'leads'))),
    'in a project with both, the function that takes the shape alone has the lines of sendForm and the function that takes a list has the check of every item');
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

// ================================================================================================ verify: the clause of a button, and a call that gives a shape with other values
const HOME = 'web/src/pages/Home.vue';
const LAYOUT = 'web/src/layout/AppLayout.vue';
const TAGGED = 'webpart:Contact/when:tagTheLead';
const homeVue = (o) => S('<!-- kavana:unit page:Home -->', '<script setup lang="ts">', ...(o.head || ["import { checkForm, sendForm, shapeOf } from '@/kavana/forms'", "import { runFunction } from '@/kavana/server'"]), '',
  '// kavana:clause composition', ...(o.script || ["const result = await sendForm(shapeOf('Lead'), values, ['saveTheLead'])"]), '// kavana:end', '</script>', '',
  '<template>', '  <!-- kavana:clause composition -->', ...(o.template || ['  <Contact />', '  <Button label="Send the usual" onClick="saveTheLead" />', '  <Button label="Reset" onClick="resetAll" />']), '  <!-- kavana:end -->', '</template>', '');
const contactMixed = (o) => S('<!-- kavana:unit webpart:Contact -->', '<script setup lang="ts">', ...(o.head || ["import { checkForm, shapeOf } from '@/kavana/forms'", "import { runFunction } from '@/kavana/server'"]), '',
  '// kavana:clause when:tagTheLead', ...(o.tag || ["const refused = checkForm(shapeOf('Lead'), lead)", "if (!refused.length) await runFunction('tagTheLead', { tag, lead })"]), '// kavana:end', '',
  '// kavana:clause when:resetAll', ...(o.reset || ["await runFunction('resetAll', {})"]), '// kavana:end', '</script>', '');
section('16.4 the browser side: a call that gives a function a data shape together with other values');
try {
  const MA = an(MIXED);
  const mix = (label, o, want, A) => { const file = contactMixed(o); same(label, J(valuesOf(verifyOf(A || MA, { [CONTACT]: file }), 'webpart:Contact')), J(want.map(w => said(w[0], w[1], CONTACT, w[2] ? lineOf(file, w[2]) : 0)).sort())); };
  mix('a clause that checks the shape with checkForm( and then runs the function with runFunction(: no problem', {}, []);
  mix('a clause with no checkForm( in its region', { tag: ["await runFunction('tagTheLead', { tag, lead })"] }, [[TAGGED, NOT_CHECKED]]);
  mix('checkForm( in a comment is no call', { tag: ["// checkForm(shapeOf('Lead'), lead)", "await runFunction('tagTheLead', { tag, lead })"] }, [[TAGGED, NOT_CHECKED]]);
  mix('checkForm( in a quoted text is no call', { tag: ['const word = "checkForm("', "await runFunction('tagTheLead', { tag, lead })"] }, [[TAGGED, NOT_CHECKED]]);
  mix('a name that only ends in checkForm is not it', { tag: ["const refused = recheckForm(shapeOf('Lead'), lead)", "await runFunction('tagTheLead', { tag, lead })"] }, [[TAGGED, NOT_CHECKED]]);
  mix('sendForm( does not stand for it: the function takes more than the shape', { tag: ["const result = await sendForm(shapeOf('Lead'), values, ['tagTheLead'])"] }, [[TAGGED, NOT_CHECKED]]);
  mix('runFunction( is allowed in such a clause', { tag: ["const refused = checkForm(shapeOf('Lead'), lead)", "await runFunction('tagTheLead', { tag, lead })", "await runFunction('resetAll', {})"] }, []);
  mix('the clause of a function that takes no shape needs neither', { reset: ["await runFunction('resetAll', {})", 'const again = 1'] }, []);
  const checked = (A, files) => verifyOf(A, files).values.checked;
  same('a clause that checks the shape and then runs the function: one more value counted', String(checked(MA, { [CONTACT]: contactMixed({}) }) - checked(MA, {})), '1');
  // a function that takes the shape and one more value, however small
  const small = an(edit(HAND, 'function saveTheLead(lead: Lead) {', 'function saveTheLead(lead: Lead, note: text?) {'));
  const file = contactVue({});
  same('a function that takes the shape and an optional value is no hand-over: a clause that sends it through sendForm( and has no checkForm( is told', J(valuesOf(verifyOf(small, { [CONTACT]: file }), 'webpart:Contact')),
    J([said('webpart:Contact/when:saveTheLead', NOT_CHECKED, CONTACT, 0)]));
} catch (e) { crashed(e); }

// ================================================================================================ verify: a call that gives a function a list of a data shape
const SAVED = 'webpart:Contact/when:saveTheLeads';
const contactLists = (o) => S('<!-- kavana:unit webpart:Contact -->', '<script setup lang="ts">', ...(o.head || ["import { checkForm, shapeOf } from '@/kavana/forms'", "import { runFunction } from '@/kavana/server'"]), '',
  '// kavana:clause when:saveTheLeads', ...(o.save || ["const refused = leads.map((item) => checkForm(shapeOf('Lead'), item))", "if (!refused.some((r) => r.length)) await runFunction('saveTheLeads', { leads })"]), '// kavana:end', '',
  '// kavana:clause when:resetAll', ...(o.reset || ["await runFunction('resetAll', {})"]), '// kavana:end', '</script>', '');
section('16.4 the browser side: a call that gives a function a list of a data shape');
try {
  const LA = an(LISTS);
  const lst = (label, o, want, A) => { const file = contactLists(o); same(label, J(valuesOf(verifyOf(A || LA, { [CONTACT]: file }), 'webpart:Contact')), J(want.map(w => said(w[0], w[1], CONTACT, w[2] ? lineOf(file, w[2]) : 0)).sort())); };
  lst('a clause that checks every item with checkForm( and then runs the function with runFunction(: no problem', {}, []);
  lst('a clause with no checkForm( in its region', { save: ["await runFunction('saveTheLeads', { leads })"] }, [[SAVED, NOT_CHECKED]]);
  lst('checkForm( in a comment is no call', { save: ["// checkForm(shapeOf('Lead'), item)", "await runFunction('saveTheLeads', { leads })"] }, [[SAVED, NOT_CHECKED]]);
  lst('checkForm( in a quoted text is no call', { save: ['const word = "checkForm("', "await runFunction('saveTheLeads', { leads })"] }, [[SAVED, NOT_CHECKED]]);
  lst('sendForm( does not stand for it: the function takes a list and no shape alone', { save: ["const result = await sendForm(shapeOf('Lead'), values, ['saveTheLeads'])"] }, [[SAVED, NOT_CHECKED]]);
  lst('runFunction( is allowed in such a clause', { save: ["const refused = leads.map((item) => checkForm(shapeOf('Lead'), item))", "await runFunction('saveTheLeads', { leads })", "await runFunction('resetAll', {})"] }, []);
  lst('the clause of a function that takes no shape needs neither', { reset: ["await runFunction('resetAll', {})", 'const again = 1'] }, []);
  const checked = (A, files) => verifyOf(A, files).values.checked;
  same('a clause that checks every item and then runs the function: one more value counted', String(checked(LA, { [CONTACT]: contactLists({}) }) - checked(LA, {})), '1');
  // a function that takes a tag and a list of a data shape: the same
  const MIXL = an(edit(edit(LISTS, 'function saveTheLeads(leads: Lead[]) {', 'function saveTheLeads(tag: text, leads: Lead[]) {'), '    } => saveTheLeads(leads)\n', '    } => saveTheLeads(tag, leads)\n'));
  lst('a function that takes a tag and a list: a clause with no checkForm( is told', { save: ["await runFunction('saveTheLeads', { tag, leads })"] }, [[SAVED, NOT_CHECKED]], MIXL);
  lst('and a clause that checks every item is not', {}, [], MIXL);
  // a function that takes a list of text needs no check
  const TXT = an(edit(LISTS, 'function saveTheLeads(leads: Lead[]) {', 'function saveTheLeads(leads: text[]) {'));
  lst('a function that takes a list of text: a clause with no checkForm( is not told', { save: ["await runFunction('saveTheLeads', { leads })"] }, [], TXT);
} catch (e) { crashed(e); }

section('16.4 the browser side: the clause of a button that runs a function that takes a list of a data shape');
try {
  const LA = an(LISTS), BA = an(LISTAND);
  const listHome = (A, label, o, want) => { const file = homeVue(o); same(label, J(valuesOf(verifyOf(A, { [HOME]: file }), 'page:Home')), J(want.map(w => said('page:Home/composition', w[0], HOME, 0)).sort())); };
  const BUTTONS = ['  <Contact />', '  <Button label="Send the usual" onClick="saveTheLeads" />', '  <Button label="Reset" onClick="resetAll" />'];
  listHome(LA, 'a page whose button runs a function that takes a list, and whose clause checks every item and runs the function', { template: BUTTONS, script: ["const refused = leads.map((item) => checkForm(shapeOf('Lead'), item))", "await runFunction('saveTheLeads', { leads })"] }, []);
  listHome(LA, 'the same page with no checkForm( in the clause', { template: BUTTONS, script: ["await runFunction('saveTheLeads', { leads })"] }, [[NOT_CHECKED]]);
  listHome(LA, 'and with neither checkForm( nor runFunction(', { template: BUTTONS, script: ['const nothing = 1'] }, [[NOT_CHECKED]]);
  listHome(LA, 'the call of checkForm in a binding of the template counts', { template: BUTTONS.concat(['  <form @submit.prevent="leads.map((item) => checkForm(shapeOf(\'Lead\'), item))"></form>']), script: ['const nothing = 1'] }, []);
  // both kinds of button in one clause: sendForm( for the shape that goes alone, checkForm( for the list, and runFunction( is no fault for the list
  const bothKinds = ['  <Contact />', '  <Button label="Send the usual" onClick="saveTheLead" />', '  <Button label="Send them all" onClick="saveTheLeads" />', '  <Button label="Reset" onClick="resetAll" />'];
  listHome(BA, 'a clause with a button of each kind that does both', { template: bothKinds, script: ["const result = await sendForm(shapeOf('Lead'), values, ['saveTheLead'])", "const refused = leads.map((item) => checkForm(shapeOf('Lead'), item))", "await runFunction('saveTheLeads', { leads })"] }, []);
  listHome(BA, 'the same clause with no sendForm(: the shape that goes alone is not sent', { template: bothKinds, script: ["const refused = leads.map((item) => checkForm(shapeOf('Lead'), item))", "await runFunction('saveTheLeads', { leads })"] }, [[SHAPE_NOT_SENT]]);
  listHome(BA, 'the same clause with no checkForm(: the list is not checked', { template: bothKinds, script: ["const result = await sendForm(shapeOf('Lead'), values, ['saveTheLead'])", "await runFunction('saveTheLeads', { leads })"] }, [[NOT_CHECKED]]);
  listHome(BA, 'and with neither', { template: bothKinds, script: ['const nothing = 1'] }, [[SHAPE_NOT_SENT], [NOT_CHECKED]]);
} catch (e) { crashed(e); }

section('16.4 the browser side: the clause of a button that hands a data shape');
try {
  const HA = an(HAND), MA = an(MIXED), BA = an(BOTH);
  const home = (label, o, want, A) => { const file = homeVue(o); same(label, J(valuesOf(verifyOf(A || HA, { [HOME]: file }), 'page:Home')), J(want.map(w => said('page:Home/composition', w[0], HOME, w[1] ? lineOf(file, w[1]) : 0)).sort())); };
  home('a page whose button hands a shape, and whose clause sends it through sendForm: no problem', {}, []);
  home('the same page with no sendForm( in the clause', { script: ['const result = 1'] }, [[SHAPE_NOT_SENT]]);
  home('the call of sendForm in a comment does not count', { script: ["// sendForm(shapeOf('Lead'), values, ['saveTheLead'])"] }, [[SHAPE_NOT_SENT]]);
  home('the same page that sends it through sendForm( and calls runFunction( too', { script: ["const result = await sendForm(shapeOf('Lead'), values, ['saveTheLead'])", "await runFunction('saveTheLead', values)"] }, [[RUN_ITSELF, "runFunction('saveTheLead'"]]);
  home('runFunction( and no sendForm( says both', { script: ["await runFunction('saveTheLead', values)"] }, [[SHAPE_NOT_SENT], [RUN_ITSELF, "runFunction('saveTheLead'"]]);
  home('the call of sendForm in a binding of the template counts', { script: ['const result = 1'], template: ['  <Contact />', "  <form @submit.prevent=\"sendForm(shapeOf('Lead'), values, ['saveTheLead'])\"></form>", '  <Button label="Send the usual" onClick="saveTheLead" />', '  <Button label="Reset" onClick="resetAll" />'] }, []);
  home('sendForm( in the text between tags does not count', { script: ['const result = 1'], template: ['  <Contact />', '  <p>sendForm( sends it.</p>', '  <Button label="Send the usual" onClick="saveTheLead" />', '  <Button label="Reset" onClick="resetAll" />'] }, [[SHAPE_NOT_SENT]]);
  // a page whose only button runs a function with no shape needs nothing
  const reset = an(edit(HAND, '        WebpartsCommon.Button(label: "Send the usual", onClick: saveTheLead)\n', ''));
  home('a page whose buttons run no function that takes a shape: runFunction( is allowed and sendForm( is not asked for', { script: ["await runFunction('resetAll', {})"], template: ['  <Contact />', '  <Button label="Reset" onClick="resetAll" />'] }, [], reset);
  // the buttons of a unit belong to the clause composition of that unit: another unit has none
  const comp = S(contactVue({}).replace(/\n$/, ''), '<template>', '  <!-- kavana:clause composition -->', '  <div />', '  <!-- kavana:end -->', '</template>', '');
  same('the clause composition of a webpart that has no button gets no rule from the button of the page', J(valuesOf(verifyOf(HA, { [CONTACT]: comp }), 'webpart:Contact').filter(t => /sendForm|runFunction/.test(t))), J([]));
  // a button that runs a function that takes the shape with other values: the check
  const mixHome = (o, want) => { const file = homeVue(Object.assign({ template: ['  <Contact />', '  <Button label="Tag the usual" onClick="tagTheLead" />'] }, o)); same('page, a button that runs a function that takes a tag and a shape: ' + (o.what || ''), J(valuesOf(verifyOf(MA, { [HOME]: file }), 'page:Home')), J(want.map(w => said('page:Home/composition', w[0], HOME, w[1] ? lineOf(file, w[1]) : 0)).sort())); };
  mixHome({ what: 'checkForm( in the clause', script: ["const refused = checkForm(shapeOf('Lead'), lead)", "await runFunction('tagTheLead', { tag: 'x', lead })"] }, []);
  mixHome({ what: 'no checkForm( in the clause', script: ["await runFunction('tagTheLead', { tag: 'x', lead })"] }, [[NOT_CHECKED]]);
  // both kinds in one clause: the check of each, and runFunction( allowed for the one that has been checked
  const both = (label, script, want) => { const file = homeVue({ script: script, template: ['  <Contact />', '  <Button label="Tag the usual" onClick="tagTheLead" />', '  <Button label="Send the usual" onClick="saveTheLead" />'] }); same(label, J(valuesOf(verifyOf(BA, { [HOME]: file }), 'page:Home')), J(want.map(w => said('page:Home/composition', w[0], HOME, 0)).sort())); };
  both('a clause with a button of each kind that does both', ["const refused = checkForm(shapeOf('Lead'), lead)", "await runFunction('tagTheLead', { tag: 'x', lead })", "const result = await sendForm(shapeOf('Lead'), values, ['saveTheLead'])"], []);
  both('the same clause with no sendForm(: the shape that goes alone is not sent, and runFunction( for the other is no fault', ["const refused = checkForm(shapeOf('Lead'), lead)", "await runFunction('tagTheLead', { tag: 'x', lead })"], [[SHAPE_NOT_SENT]]);
  both('the same clause with no checkForm(', ["const result = await sendForm(shapeOf('Lead'), values, ['saveTheLead'])", "await runFunction('tagTheLead', { tag: 'x', lead })"], [[NOT_CHECKED]]);
  both('the same clause with neither', ['const nothing = 1'], [[SHAPE_NOT_SENT], [NOT_CHECKED]]);
  // the layout of the site
  const LAYH = edit(edit(HAND, '        WebpartsCommon.Button(label: "Send the usual", onClick: saveTheLead)\n', ''), '    page Home at "/" {\n', '    layout {\n        WebpartsCommon.Button(label: "Send the usual", onClick: saveTheLead)\n        body\n    }\n    page Home at "/" {\n');
  const layoutFile = (script) => S('<!-- kavana:unit site -->', '<script setup lang="ts">', "import { sendForm, shapeOf } from '@/kavana/forms'", "import { runFunction } from '@/kavana/server'", '', '// kavana:clause layout', ...script, '// kavana:end', '</script>', '',
    '<template>', '  <!-- kavana:clause layout -->', '  <Button label="Send the usual" onClick="saveTheLead" />', '  <slot />', '  <!-- kavana:end -->', '</template>', '');
  const lay = (label, script, want) => { const file = layoutFile(script); same(label, J(valuesOf(verifyOf(an(LAYH), { [LAYOUT]: file }), 'site').filter(t => /sendForm|runFunction/.test(t))), J(want.map(w => said('site/layout', w[0], LAYOUT, w[1] ? lineOf(file, w[1]) : 0)).sort())); };
  lay('a button of the layout that hands a shape: the clause layout sends it through sendForm(', ["const result = await sendForm(shapeOf('Lead'), values, ['saveTheLead'])"], []);
  lay('the same with no sendForm( in the clause', ['const result = 1'], [[SHAPE_NOT_SENT]]);
  lay('and with runFunction( for the shape', ["await runFunction('saveTheLead', values)"], [[SHAPE_NOT_SENT], [RUN_ITSELF, "runFunction('saveTheLead'"]]);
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
  ok(briefOf(OM, 'webpart:Pad').includes(S('    when sent arrives → keepTheLead("x", lead)', '        the fields of Lead: name: text', '        ' + CHECK_LINE('Lead', 'lead'))), 'an on clause with a call: the fields and the check stand under its call line');
  ok(!SEND_LINE.test(briefOf(OM, 'webpart:Pad')), 'and no line about sendForm');
  const BM = an(BLOCKM);
  ok(briefOf(BM, 'webpart:Contact').includes('    then { resetAll(); tagTheLead(tag, lead) }\n        ' + FIELDS_LEAD + '\n        ' + CHECK_LINE('Lead', 'lead') + '\n'), 'a block of actions: the two lines once, for the call of the block that takes the shape with a tag');
  const BB = an(BLOCKB);
  ok(briefOf(BB, 'webpart:Contact').includes(S('    then { saveTheLead(lead); tagTheLead(tag, lead) }', '        ' + FIELDS_LEAD, '        ' + SEND_WITH, '        ' + FIELDS_LEAD, '        ' + CHECK_LINE('Lead', 'lead'))),
    'a block with a call of each kind: the lines of each, in the order of the calls');
  // verify: the clause of the call
  const onFile = (lines) => S('<!-- kavana:unit webpart:Pad -->', '<script setup lang="ts">', '// kavana:clause on:sent', ...lines, '// kavana:end', '</script>', '');
  const onSaid = (lines) => J(valuesOf(verifyOf(OM, { 'web/src/webparts/Pad.vue': onFile(lines) }), 'webpart:Pad'));
  same('an on clause that gives the shape with a tag and checks it with checkForm(: no problem', onSaid(["const refused = checkForm(shapeOf('Lead'), lead)", "await runFunction('keepTheLead', { tag: 'x', lead })"]), J([]));
  same('and with no checkForm( in the clause', onSaid(['const x = 1']), J([said('webpart:Pad/on:sent', NOT_CHECKED, 'web/src/webparts/Pad.vue', 0)]));
  const blockFile = (lines) => S('<!-- kavana:unit webpart:Contact -->', '<script setup lang="ts">', '// kavana:clause when:resetAll+tagTheLead', ...lines, '// kavana:end', '</script>', '');
  const blockSaid = (A, key, lines) => J(valuesOf(verifyOf(A, { [CONTACT]: blockFile(lines).replace('when:resetAll+tagTheLead', key) }), 'webpart:Contact').filter(t => /checkForm|sendForm|runFunction/.test(t)));
  same('a clause whose block gives the shape with a tag: checkForm( is asked for', blockSaid(BM, 'when:resetAll+tagTheLead', ['const x = 1']), J([said('webpart:Contact/when:resetAll+tagTheLead', NOT_CHECKED, CONTACT, 0)]));
  same('and its case beside it: the code that checks it', blockSaid(BM, 'when:resetAll+tagTheLead', ["const refused = checkForm(shapeOf('Lead'), lead)", "await runFunction('tagTheLead', { tag, lead })"]), J([]));
  same('a block with a call of each kind: both are asked for, and runFunction( is no fault', blockSaid(BB, 'when:saveTheLead+tagTheLead', ["await runFunction('tagTheLead', { tag, lead })"]),
    J([said('webpart:Contact/when:saveTheLead+tagTheLead', SHAPE_NOT_SENT, CONTACT, 0), said('webpart:Contact/when:saveTheLead+tagTheLead', NOT_CHECKED, CONTACT, 0)].sort()));
  same('and the block whose code does both: no problem', blockSaid(BB, 'when:saveTheLead+tagTheLead', ["const result = await sendForm(shapeOf('Lead'), values, ['saveTheLead'])", "const refused = checkForm(shapeOf('Lead'), lead)", "await runFunction('tagTheLead', { tag, lead })"]), J([]));
  // a call that gives a list of a data shape, in an on clause and in a block of actions
  const OL = an(ONL);
  ok(briefOf(OL, 'webpart:Pad').includes(S('    when sent arrives → keepTheLeads(leads)', '        the fields of Lead: name: text', '        ' + CHECK_ITEMS('Lead', 'leads'))), 'an on clause with a call that gives a list of a data shape: the fields and the check of every item stand under its call line');
  ok(!SEND_LINE.test(briefOf(OL, 'webpart:Pad')), 'and no line about sendForm');
  const BL = an(BLOCKL);
  ok(briefOf(BL, 'webpart:Contact').includes('    then { resetAll(); saveTheLeads(leads) }\n        ' + FIELDS_LEAD + '\n        ' + CHECK_ITEMS('Lead', 'leads') + '\n'), 'a block of actions: the two lines once, for the call of the block that gives the list');
  const onListSaid = (lines) => J(valuesOf(verifyOf(OL, { 'web/src/webparts/Pad.vue': onFile(lines) }), 'webpart:Pad'));
  same('an on clause that gives a list and checks every item with checkForm(: no problem', onListSaid(["const refused = leads.map((item) => checkForm(shapeOf('Lead'), item))", "await runFunction('keepTheLeads', { leads })"]), J([]));
  same('and with no checkForm( in the clause', onListSaid(['const x = 1']), J([said('webpart:Pad/on:sent', NOT_CHECKED, 'web/src/webparts/Pad.vue', 0)]));
  const blockListSaid = (key, lines) => J(valuesOf(verifyOf(BL, { [CONTACT]: blockFile(lines).replace('when:resetAll+tagTheLead', key) }), 'webpart:Contact').filter(t => /checkForm|sendForm|runFunction/.test(t)));
  same('a clause whose block gives a list: checkForm( is asked for', blockListSaid('when:resetAll+saveTheLeads', ['const x = 1']), J([said('webpart:Contact/when:resetAll+saveTheLeads', NOT_CHECKED, CONTACT, 0)]));
  same('and its case beside it: the code that checks every item and runs the function', blockListSaid('when:resetAll+saveTheLeads', ["const refused = leads.map((item) => checkForm(shapeOf('Lead'), item))", "await runFunction('saveTheLeads', { leads })"]), J([]));
} catch (e) { crashed(e); }

section('16.2 and 16.4 a button of the layout that runs a function that takes a data shape');
try {
  const sited = (src) => briefOf(an(src), 'site');
  ok(sited(LAYH).includes(S('1. WebpartsCommon.Button(label: "Send the usual", onClick: saveTheLead)', '    ' + FIELDS_LEAD, '    ' + SEND_WITH, BODY_LINE)), 'a button of the layout that runs a function that takes the shape alone: the lines of a hand-over stand under its line');
  ok(sited(LAYM).includes(S('1. WebpartsCommon.Button(label: "Tag the usual", onClick: tagTheLead)', '    ' + FIELDS_LEAD, '    ' + CHECK_LINE('Lead', 'lead'), BODY_LINE)), 'a button that runs a function that takes the shape with a tag: the fields and the check');
  ok(sited(LAYR).includes(S('1. WebpartsCommon.Button(label: "Reset", onClick: resetAll)', BODY_LINE)), 'a button that runs a function that takes no shape: no line under it');
  const layoutFile = (script) => S('<!-- kavana:unit site -->', '<script setup lang="ts">', '', '// kavana:clause layout', ...script, '// kavana:end', '</script>', '',
    '<template>', '  <!-- kavana:clause layout -->', '  <Button label="Tag the usual" onClick="tagTheLead" />', '  <slot />', '  <!-- kavana:end -->', '</template>', '');
  const lay = (script) => J(valuesOf(verifyOf(an(LAYM), { [LAYOUT]: layoutFile(script) }), 'site').filter(t => /checkForm|sendForm|runFunction/.test(t)));
  same('the layout whose button runs such a function: checkForm( is asked for in the clause layout', lay(['const x = 1']), J([said('site/layout', NOT_CHECKED, LAYOUT, 0)]));
  same('and its case beside it: the code that checks the shape and runs the function', lay(["const refused = checkForm(shapeOf('Lead'), lead)", "await runFunction('tagTheLead', { tag: 'x', lead })"]), J([]));
  // a button of the layout that runs a function that takes a list of a data shape
  const LAYL = edit(edit(LISTS, '        WebpartsCommon.Button(label: "Send the usual", onClick: saveTheLeads)\n', ''), '    page Home at "/" {\n', '    layout {\n        WebpartsCommon.Button(label: "Send the usual", onClick: saveTheLeads)\n        body\n    }\n    page Home at "/" {\n');
  ok(sited(LAYL).includes(S('1. WebpartsCommon.Button(label: "Send the usual", onClick: saveTheLeads)', '    ' + FIELDS_LEAD, '    ' + CHECK_ITEMS('Lead', 'leads'), BODY_LINE)), 'a button of the layout that runs a function that takes a list of a data shape: the fields and the check of every item stand under its line');
  const layoutFileL = (script) => S('<!-- kavana:unit site -->', '<script setup lang="ts">', '', '// kavana:clause layout', ...script, '// kavana:end', '</script>', '',
    '<template>', '  <!-- kavana:clause layout -->', '  <Button label="Send the usual" onClick="saveTheLeads" />', '  <slot />', '  <!-- kavana:end -->', '</template>', '');
  const layL = (script) => J(valuesOf(verifyOf(an(LAYL), { [LAYOUT]: layoutFileL(script) }), 'site').filter(t => /checkForm|sendForm|runFunction/.test(t)));
  same('the layout whose button runs such a function: checkForm( is asked for in the clause layout', layL(['const x = 1']), J([said('site/layout', NOT_CHECKED, LAYOUT, 0)]));
  same('and its case beside it: the code that checks every item and runs the function', layL(["const refused = leads.map((item) => checkForm(shapeOf('Lead'), item))", "await runFunction('saveTheLeads', { leads })"]), J([]));
} catch (e) { crashed(e); }

// ================================================================================================ the site as a unit of the browser side
const SITEMOOD = edit(ARCADE, '        primary: #2F5D50\n', S('        primary: #2F5D50', '        mood: {', '            human: "calm, and it shows the top score",', '            intent: "A calm look; the header shows {getTopScore} and the rows of {Ratings}.",', '            agent: "Keep it small."', '        }') + '\n');
const THEME = 'web/src/theme.css';
const moodOf = (mood) => edit(ARCADE, '        primary: #2F5D50\n', '        primary: #2F5D50\n        mood: ' + mood + '\n');
section('16.2 the site: the mood asks for no data, so the brief of the site has no part Data from the server');
try {
  const SA = an(SITEMOOD);
  const site = briefOf(SA, 'site');
  const heads = (b) => b.split('\n').filter(l => l.startsWith('## ')).map(l => l.slice(3).split(/\s{2,}/)[0]);
  same('the brief of a site whose mood names an entry and a table with a REST API: its parts, and none of them is Data from the server', J(heads(site)), J(['How to read a description', 'Theme', 'Pages', 'Clause keys', 'Freedom']));
  ok(!/readApi|tableApi|REST API/.test(site), 'and the brief says nothing of readApi, tableApi or a REST API');
  ok(site.includes(S('mood', '    human   calm, and it shows the top score', '    intent  A calm look; the header shows {getTopScore} and the rows of {Ratings}.', '    agent   Keep it small.', '', '## Pages')), 'the mood stands in the part Theme as it is written, and the part Pages follows it');
  ok(!/Data from the server/.test(briefOf(an(moodOf('{ human: "calm", intent: "A calm look; the rows of {Ratings}.", agent: "Small." }')), 'site')), 'a mood that names a table with a REST API only: no such part');
  ok(!/Data from the server/.test(briefOf(an(moodOf('{ human: "calm", intent: "A calm look with {getBest}.", agent: "Small." }')), 'site')), 'a mood that names an entry only: no such part');
  ok(/## Data from the server/.test(briefOf(SA, 'webpart:Board')) && /## Data from the server/.test(briefOf(SA, 'page:Home')), 'the webpart and the page whose words name an entry have the part, as they had');
} catch (e) { crashed(e); }

section('16.4 the site: the code of the clause theme is read by no rule of readApi or tableApi that the mood could ask for');
try {
  const SA = an(SITEMOOD);
  const themeCss = (...lines) => S('/* kavana:unit site */', '/* kavana:clause theme */', ':root { --color-primary: #2F5D50; }', ...lines, '/* kavana:end */', '');
  const case_ = (label, A, lines, want) => { const file = themeCss(...lines); same(label, J(valuesOf(verifyOf(A, { [THEME]: file }), 'site').filter(t => /readApi|tableApi/.test(t))), J(want.map(w => said('site/theme', w[0], THEME, w[1] ? lineOf(file, w[1]) : 0)).sort())); };
  case_('the clause theme of a site whose mood names an entry and a table: readApi( and tableApi( are not asked for', SA, ['/* the header */'], []);
  case_('readApi( for the entry that the mood names is a fault, as in any clause whose description names no entry', SA, ["const top = await readApi('getTopScore')"], [[NOT_NAMED('getTopScore'), "readApi('getTopScore')"]]);
  case_('tableApi( for the table that the mood names is a fault too', SA, ["const rows = tableApi('Ratings')"], [[TABLE_NOT_NAMED('Ratings'), "tableApi('Ratings')"]]);
  case_('a name that is no plain text is said as in any clause', SA, ['const x = readApi(name)'], [[NOT_PLAIN('readApi'), 'readApi(name)']]);
  case_('a site with no mood: the same', an(ARCADE), ["const top = await readApi('getTopScore')"], [[NOT_NAMED('getTopScore'), "readApi('getTopScore')"]]);
  const countOf = (A) => verifyOf(A, { [THEME]: themeCss('/* the header */') }).values.checked;
  same('the clause theme counts no value for what the mood names: the count is that of a site with no mood', String(countOf(SA)), String(countOf(an(ARCADE))));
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
  same('a layout whose webpart in words names an entry, a table with a REST API and a table with none: the parts of the brief of the site, the part Data from the server right after the part Layout', J(headsOfBrief(bl)), J(['Theme', 'Layout', 'Data from the server', 'Pages', 'Clause keys', 'Freedom']));
  same('the part holds one block for each name that the layout names, under the key of the clause layout, and none for the table with no REST API',
    partNamed(bl, '## Data from the server'),
    S(DATA, "[layout]  readApi('getTopScore')", '    gives: One number: the highest {Scores.points}.', "[layout]  tableApi('Ratings')", '    the REST API of the table Ratings: list, one, add, change, remove', '    stars: number   rules: at least 1 · at most 5', '    who: text   rules: a scan for injections', REST_LINE));
  same('the key of the blocks is a clause key of the site, as the part Clause keys lists it', partNamed(bl, '## Clause keys'), S(CLAUSE_KEYS, '[theme]  [layout]  [routes]'));
  same('the page of the same project has its own part, and the names of the layout are not in it', partNamed(briefOf(AL, 'page:Home'), '## Data from the server'), partNamed(briefOf(an(ARCADE), 'page:Home'), '## Data from the server'));
  const two = an(inLayoutOf('        webpart({ human: "a header", intent: "Shows {getTopScore}.", agent: "Small." })', '        webpart({ human: "a footer", intent: "Shows {getTopScore} and {getBest}.", agent: "Small." })'));
  same('two descriptions of the layout that name the same entry: one block for it, and the other entry after it, in the order of the source', keysOfPart(briefOf(two, 'site')), S("[layout]  readApi('getTopScore')", "[layout]  readApi('getBest')"));
  same('a when line of the layout whose description names an entry: the part, under the key of the clause layout', partNamed(briefOf(an(LAYWHEN), 'site'), '## Data from the server'), S(DATA, "[layout]  readApi('getAvgRating')", '    gives: (not reviewed yet)'));
  const nested = an(inLayoutOf('        WebpartsCommon.Section(title: "Top") {', '            webpart({ human: "a header", intent: "Shows {getTopScore}.", agent: "Small." })', '        }'));
  same('a webpart in words that stands inside another webpart of the layout', keysOfPart(briefOf(nested, 'site')), "[layout]  readApi('getTopScore')");
  ok(!/Data from the server/.test(briefOf(an(inLayoutOf('        webpart({ human: "a header", intent: "Shows the title.", agent: "Small." })')), 'site')), 'a layout whose webpart in words names nothing: no part');
  ok(!/Data from the server/.test(briefOf(an(inLayoutOf('        webpart({ human: "a header", intent: "Shows the names in {Scores}.", agent: "Small." })')), 'site')), 'a table with no REST API that the layout names is only a name: no part');
  ok(!/Data from the server/.test(briefOf(an(inLayoutOf('        WebpartsCommon.Button(label: "Again", onClick: refresh)')), 'site')), 'a layout with a button and no description: no part');
  ok(!/Data from the server/.test(briefOf(an(ARCADE), 'site')), 'a site with no layout: no part');
  // the description of a when line is read, and the words of its act are not: the layout is read as a webpart is
  const actWords = ['    when {', '        human: "the visitor asks again",', '        intent: "The visitor taps refresh.",', '        agent: "Small."', '    } => { human: "show it", intent: "Shows {getAvgRating}.", agent: "Small." }'];
  ok(!/Data from the server/.test(briefOf(an(inLayoutOf(...actWords.map(l => '    ' + l))), 'site')) && !/Data from the server/.test(briefOf(an(inBoard(BOXOPEN, ...actWords, '    return b')), 'webpart:Box')), 'a when line whose act is words that name an entry: no part, in the layout as in a webpart');
  // the mood of the same site stays what it is: it asks for no data, so the part holds what the layout names and nothing of the mood
  const both = an(edit(LAYWORDS, '        primary: #2F5D50\n', S('        primary: #2F5D50', '        mood: {', '            human: "calm",', '            intent: "A calm look; the header shows {getBest} and the rows of {Logs}.",', '            agent: "Small."', '        }') + '\n'));
  same('a site whose mood and whose layout both name data: the part holds the names of the layout, and nothing of the mood', keysOfPart(briefOf(both, 'site')), S("[layout]  readApi('getTopScore')", "[layout]  tableApi('Ratings')"));
  same('and the mood is told by K218: the entry that it names is an error, and the layout is no reason for another', J(k218Of(edit(LAYWORDS, '        primary: #2F5D50\n', S('        primary: #2F5D50', '        mood: {', '            human: "calm",', '            intent: "A calm look with {getBest}.",', '            agent: "Small."', '        }') + '\n')).map(e => e.at)), J(['{getBest}']));
  // the unit of the site depends on what its layout names: a change of the entry puts the site in the ripple
  const builtL = K.snapshotOf(AL);
  const pl = K.computePlan(an(edit(LAYWORDS, 'intent: "One number: the highest {Scores.points}."', 'intent: "One number: the highest {Scores.points}. Zero when there is none."')), builtL);
  ok(pl.ripple.some(r => r.id === 'site'), 'the unit of the site depends on the entry that its layout names: a change of the lines of the entry puts the site in the ripple: ' + J(idsOf(pl.ripple)));
} catch (e) { crashed(e); }

section('16.4 the site: the rules of readApi and tableApi hold in the regions of the clause layout, for what the descriptions of the layout name');
try {
  const layoutWith = (...script) => S('<!-- kavana:unit site -->', '<script setup lang="ts">', "import { readApi, tableApi } from '@/kavana/api'", '', '// kavana:clause layout', ...script, '// kavana:end', '</script>', '', '<template>', '  <!-- kavana:clause layout -->', '  <div><slot /></div>', '  <!-- kavana:end -->', '</template>', '');
  const lay = (label, A, script, want) => { const file = layoutWith(...script); same(label, J(valuesOf(verifyOf(A, { [LAYOUT]: file }), 'site').filter(t => /readApi|tableApi/.test(t))), J(want.map(w => said('site/layout', w[0], LAYOUT, w[1] ? lineOf(file, w[1]) : 0)).sort())); };
  const AL = an(LAYWORDS);
  lay('the layout that asks the entry that its webpart in words names, and uses the table that it names: no problem', AL, ["const top = await readApi('getTopScore')", "const ratings = tableApi('Ratings')"], []);
  lay('a table that the layout names does not have to be used', AL, ["const top = await readApi('getTopScore')"], []);
  lay('the name in double quotes is the same call', AL, ['const top = await readApi("getTopScore")'], []);
  lay('an entry that the layout names, and that its code does not ask', AL, ['const x = 1'], [[ASKED('getTopScore')]]);
  lay('the same, when the call stands in a comment', AL, ["// const top = await readApi('getTopScore')"], [[ASKED('getTopScore')]]);
  lay('an entry that the layout does not name (a page names it)', AL, ["const top = await readApi('getTopScore')", "const best = await readApi('getBest')"], [[NOT_NAMED('getBest'), "readApi('getBest')"]]);
  lay('a table with a REST API that the layout does not name', AL, ["const top = await readApi('getTopScore')", "const logs = tableApi('Logs')"], [[TABLE_NOT_NAMED('Logs'), "tableApi('Logs')"]]);
  lay('a table with no REST API, named by the layout: it is no table of the REST API', AL, ["const top = await readApi('getTopScore')", "const scores = tableApi('Scores')"], [[TABLE_NOT_NAMED('Scores'), "tableApi('Scores')"]]);
  lay('a name that is no plain text', AL, ["const top = await readApi('getTopScore')", 'const x = readApi(name)'], [[NOT_PLAIN('readApi'), 'readApi(name)']]);
  const AW = an(LAYWHEN);
  lay('a when line of the layout whose description names an entry: the call is asked for', AW, ['const x = 1'], [[ASKED('getAvgRating')]]);
  lay('and its case beside it', AW, ['const again = await readApi("getAvgRating")'], []);
  lay('an entry that the when line does not name', AW, ['const again = await readApi("getAvgRating")', "const top = await readApi('getTopScore')"], [[NOT_NAMED('getTopScore'), "readApi('getTopScore')"]]);
  const AT = an(inLayoutOf('        webpart({ human: "a header", intent: "Shows {getTopScore}.", agent: "Small." })', '        webpart({ human: "a footer", intent: "Shows {getTopScore} and {getBest}.", agent: "Small." })'));
  lay('two descriptions of the layout: the entries that either of them names are named', AT, ["const top = await readApi('getTopScore')", "const best = await readApi('getBest')"], []);
  lay('and the entry that only the second names is asked for too', AT, ["const top = await readApi('getTopScore')"], [[ASKED('getBest')]]);
  const AN = an(inLayoutOf('        WebpartsCommon.Section(title: "Top") {', '            webpart({ human: "a header", intent: "Shows {getTopScore}.", agent: "Small." })', '        }'));
  lay('a webpart in words inside another webpart of the layout: its entry is asked for', AN, ['const x = 1'], [[ASKED('getTopScore')]]);
  // a site whose layout names nothing keeps the rule that it had: no entry is named there
  lay('a site whose layout names nothing: an entry that is asked in its layout is not named', an(SITEMOOD), ["const top = await readApi('getTopScore')"], [[NOT_NAMED('getTopScore'), "readApi('getTopScore')"]]);
  // the mood of the same site asks for nothing, so what only the mood names is not named by the layout
  const both = an(edit(LAYWORDS, '        primary: #2F5D50\n', S('        primary: #2F5D50', '        mood: {', '            human: "calm",', '            intent: "A calm look; the header shows {getBest}.",', '            agent: "Small."', '        }') + '\n'));
  lay('what only the mood names is not named by the layout', both, ["const top = await readApi('getTopScore')", "const best = await readApi('getBest')"], [[NOT_NAMED('getBest'), "readApi('getBest')"]]);
  // the other clauses of the site keep their rule
  const themeFile = S('/* kavana:unit site */', '/* kavana:clause theme */', ':root { --color-primary: #2F5D50; }', "const top = await readApi('getTopScore')", '/* kavana:end */', '');
  same('the clause theme of such a site names no entry: an entry that is asked there is not named', J(valuesOf(verifyOf(AL, { [THEME]: themeFile }), 'site').filter(t => /readApi|tableApi/.test(t))), J([said('site/theme', NOT_NAMED('getTopScore'), THEME, lineOf(themeFile, "readApi('getTopScore')"))]));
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
    ok(w.out.includes(DATA) && w.out.includes("[webpart:1]  readApi('getTopScore')"), 'kavana brief webpart:Board carries the part Data from the server');
    ok(b.status === 0 && w.status === 0 && b.err.trim() === '' && w.err.trim() === '', 'and both end with exit 0 and nothing on the error stream');
  } finally { fs.rmSync(folder, { recursive: true, force: true }); fs.rmSync(homeOfTool, { recursive: true, force: true }); }
} catch (e) { crashed(e); }

// ------------------------------------------------------------------------------------------------ the end
// ================================================================================================ the names of a REST table, the file of entry points, and the stop of sign-in
section('stage 1: a REST table has no column named id, rowid, oid or _rowid_ in any mix of capitals, and no hint when it has a REST word');
try {
  const HEAD = ['@vue @python @tailwind', 'website Mini {', '    page Home at "/" {', '        Hi()', '    }', '}', 'webpart Hi() {', '    var h = new webpart({ human: "a hello", intent: "Says hello." })', '    return h', '}'];
  const KEYS = (w, cols) => S(...HEAD, '@sqlite', 'database D {', '    @' + w, '    table Ratings { ' + cols + ' }', '}');
  const k217 = (src) => an(src).files['site.kav'].diags.filter(d => d.code === 'K217').map(d => d.msg);
  const ID_SAID = (w) => (w === 'restApiOData' ? '@restApiOData' : '@restApi') + ' gives every row of the table a key named id, so the table Ratings cannot have a column of that name. Rename the column.';
  const SQLITE_SAID = (w) => (w === 'restApiOData' ? '@restApiOData' : '@restApi') + ' keeps the key of every row where SQLite keeps it, under the names rowid, oid and _rowid_, so the table Ratings cannot have a column of that name. Rename the column.';
  for (const w of ['restApi', 'restApiOData']) {
    for (const name of ['id', 'Id', 'ID', 'iD']) same('a column ' + name + ' of a table with @' + w + ' is given the sentence of id', J(k217(KEYS(w, name + ': number'))), J([ID_SAID(w)]));
    for (const name of ['rowid', 'RowId', 'OID', '_rowid_', '_ROWID_']) same('a column ' + name + ' of a table with @' + w + ' is given the sentence of the names of SQLite', J(k217(KEYS(w, name + ': number'))), J([SQLITE_SAID(w)]));
    same('a column ident, idx or rowid2 of a table with @' + w + ' is given nothing', J(k217(KEYS(w, 'ident: number, idx: number, rowid2: number'))), J([]));
  }
  const hints = (src) => an(src).files['site.kav'].diags.filter(d => d.code === 'K500').map(d => d.msg);
  same('a table with a REST word is not declared but never used; a table with no REST word is', J(hints(S(...HEAD, '@sqlite', 'database D {', '    @restApi', '    table Shelf { a: number }', '}', '@sqlite', 'database E {', '    table Closed { a: number }', '}'))), J(["The table 'Closed' is declared but never used."]));
} catch (e) { crashed(e); }

section('the sign-in entries and tables: the api entry and the table with a REST API that have @auth, after the pages, in the lines of the stop');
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
  const signIn = K.signInTargets(an(SIGN_IN));
  same('the api entry with @auth and the table with a REST API and @auth, in that order, with the role of the table', J(signIn.map(x => [x.kind, x.name, x.role])), J([['api', 'getTopScore', ''], ['table', 'Scores', 'Owner']]));
  same('the lines of those are written in the manner of a page', J(signIn.map(x => K.signInLine(x))), J(['api:getTopScore   only signed-in visitors', 'table:Scores   only signed-in visitors with the role Owner']));
  same('a page without @auth is not listed, and a page with it is: no page asks here', J(K.signInPages(an(SIGN_IN)).length), J(0));
  same('the template lists api.ts among the files that only a project with a server side gets', J(K.STACKS[0].serverOnly.filter(p => p === 'web/src/kavana/api.ts')), J(['web/src/kavana/api.ts']));
} catch (e) { crashed(e); }

section('the built tool: a scaffold writes the file of entry points, and the stop of sign-in names the api entries and the tables that have @auth');
const toolFolders = [];
try {
  const tool = process.env.KAVANA_TOOL || path.join(dir, '..', '..', 'claude-plugin', 'tool', 'kavana.mjs');
  const TEMPLATE = path.join(root, '..', 'claude-plugin', 'skills', 'kavana', 'reference', 'stacks', 'vue-python', 'template');
  const homeOfTool = fs.mkdtempSync(path.join(os.tmpdir(), 'kavana-home-'));
  toolFolders.push(homeOfTool);
  const runIn = (folder, ...args) => { const r = spawnSync(process.execPath, [tool, ...args, '--dir', folder, '--date', '2026-12-15'], { encoding: 'utf8', timeout: 60000, killSignal: 'SIGKILL', env: Object.assign({}, process.env, { KAVANA_HOME: homeOfTool }) }); return { out: String(r.stdout || ''), err: String(r.stderr || ''), status: r.status }; };
  const projectOf = (text) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'kavana-project-')); toolFolders.push(d); fs.mkdirSync(path.join(d, 'src'), { recursive: true }); fs.writeFileSync(path.join(d, 'src', 'site.kav'), text); return d; };
  const arcade = projectOf(ARCADE);
  const sc = runIn(arcade, 'scaffold', TEMPLATE);
  ok(sc.status === 0 && sc.out.trim() === '24 file(s) copied to app/', 'a scaffold of a project with a server side copies 24 files: the template, the two files of rules and the file of entry points: ' + sc.out.trim());
  const entryPath = path.join(arcade, 'app', 'api', 'kavana', 'entry.json');
  same('the file of entry points is the text that the source gives', fs.existsSync(entryPath) ? fs.readFileSync(entryPath, 'utf8') : '(missing)', K.entryFileText(an(ARCADE)));
  ok(!fs.existsSync(path.join(arcade, 'app', 'web', 'src', 'kavana', 'entry.json')), 'and the file of entry points stands in the server side only');
  ok(runIn(arcade, 'scaffold', TEMPLATE).out.trim() === '0 file(s) copied to app/ · 24 already there, left as they are', 'a second scaffold copies nothing');
  const shop = projectOf(SIGN_IN);
  const nx = runIn(shop, 'next');
  ok(/^STOP: SIGN-IN IS NOT BUILT YET\. Nothing was built\./m.test(nx.out), 'next stops at sign-in: ' + nx.out.split('\n')[0]);
  ok(nx.out.includes('\napi:getTopScore   only signed-in visitors   (site.kav, line ' + lineOf(SIGN_IN, 'getTopScore({') + ')\n'), 'the stop lists the api entry that has @auth, in the manner of a page');
  ok(nx.out.includes('\ntable:Scores   only signed-in visitors with the role Owner   (site.kav, line ' + lineOf(SIGN_IN, 'table Scores {') + ')\n'), 'and the table with a REST API that has @auth');
  ok(nx.out.includes('\nTell the user before anything is reviewed or built: a project with a page, an api entry or a table that asks for sign-in can be checked and reviewed, and it cannot be built yet. Do not take @auth off yourself: who may reach a page or the data of the project is the decision of the user.\n'), 'and the sentence that tells the user is the one for entries and tables');
} catch (e) { crashed(e); }
finally { toolFolders.forEach(d => fs.rmSync(d, { recursive: true, force: true })); }

console.log('\n' + passes + ' ok, ' + failures + ' failed');
console.log(failures ? failures + ' FAILURE(S)' : 'ALL PASSED');
process.exit(failures ? 1 : 0);
