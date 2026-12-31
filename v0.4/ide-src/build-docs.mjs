// Fills the lists of the docs from the tool itself, so that they cannot grow old: the words of the language, the lines
// of a description, the ready-made webparts with their values, the types, the decorators, the keys of the theme, the
// effort levels, the commands and the messages.
//
// A list stands on its page between two marks, and everything between them is written anew:
//     <!-- generated: NAME (by ide-src/build-docs.mjs, from the tool: do not edit by hand) -->
//     <!-- end generated -->
// The Hebrew pages, in the folder he/, get the same lists, in the words of the tool.
//
// usage: node build-docs.mjs <the docs folder>      (after build-cli.mjs: the commands are asked from the built tool)
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const dir = path.dirname(fileURLToPath(import.meta.url));
const docs = process.argv[2];
if (!docs) { console.error('usage: node build-docs.mjs <the docs folder>'); process.exit(1); }

vm.runInThisContext(fs.readFileSync(path.join(dir, 'core1.js'), 'utf8') + '\n;globalThis.C = { PARTS, PARTS_SHARED, LIB_NAME, DATA_LIB, ENUMS, DECORATORS, THEME_KEYS, SCALARS, SPECIAL_TYPES, BUILTIN_ACTIONS, BUILTIN_VALUES, TABLE_OPS, EFFORT, KEYWORD_DOCS, PLACE_WORDS, WORD_KEYS, MESSAGES };');
const C = globalThis.C;
const N = C.LIB_NAME;
const tool = path.join(dir, '..', '..', 'claude-plugin', 'tool', 'kavana.mjs');
const asked = spawnSync(process.execPath, [tool, 'help', '--json'], { encoding: 'utf8' });
let commands = null;
try { commands = JSON.parse(asked.stdout); } catch (e) { commands = null; }
if (asked.status !== 0 || !Array.isArray(commands)) { console.error('build-docs: the built tool did not list its commands (' + tool + '). Build it first: node build-cli.mjs ../../claude-plugin/tool'); process.exit(1); }

const ty = (t) => t.name + (t.list ? '[]' : '') + (t.optional ? '?' : '');
// inside a cell of a table a bar would end the cell
const cell = (s) => String(s).replace(/\|/g, '\\|');
const table = (head, rows) => ['| ' + head.join(' | ') + ' |', '|' + head.map(() => '---').join('|') + '|'].concat(rows.map((r) => '| ' + r.map(cell).join(' | ') + ' |'));

const LISTS = {
  'keywords': () => table(['Word', 'What it is'], Object.entries({ ...C.KEYWORD_DOCS, ...C.PLACE_WORDS }).map(([k, v]) => ['`' + k + '`', v])),
  'description-lines': () => table(['Line', 'What it is'], Object.keys(C.WORD_KEYS).map((k) => ['`' + k + '`', C.WORD_KEYS[k]])),
  'webparts-shared': () => C.PARTS_SHARED.map((s) => '- ' + s),
  'webparts': () => {
    const L = [], groups = {};
    Object.keys(C.PARTS).forEach((n) => { (groups[C.PARTS[n].group] = groups[C.PARTS[n].group] || []).push(n); });
    Object.keys(groups).forEach((g) => {
      L.push('### ' + g, '');
      groups[g].forEach((n) => {
        const p = C.PARTS[n];
        L.push('#### `' + N + '.' + n + '`', '');
        L.push(p.doc + (p.children ? ' It wraps other webparts: they are written inside its `{ }`.' : ''), '');
        (p.words || []).forEach((w) => L.push('- ' + w));
        if ((p.words || []).length) L.push('');
        if (p.params.length) {
          table(['Value', 'Type', '', 'What it is'], p.params.map((x) => ['`' + x.name + '`', '`' + ty(x.type) + '`', x.required ? '**required**' : x.def !== undefined ? 'default `' + x.def + '`' : 'optional', x.doc])).forEach((l) => L.push(l));
          L.push('');
        } else L.push('It takes no values.', '');
      });
    });
    while (L.length && L[L.length - 1] === '') L.pop();
    return L;
  },
  'data-shapes': () => table(['Shape', 'Fields'], Object.keys(C.DATA_LIB).map((n) => ['`' + N + '.' + n + '`', C.DATA_LIB[n].map((f) => '`' + f.name + ': ' + ty(f.type) + '`').join(', ')])),
  'options': () => table(['Options', 'Values'], Object.keys(C.ENUMS).map((n) => ['`' + n + '`', C.ENUMS[n].map((v) => '`' + v + '`').join(', ')])),
  'types': () => table(['Type', 'Meaning'], Object.keys(C.SCALARS).map((n) => ['`' + n + '`', C.SCALARS[n]]).concat(Object.keys(C.SPECIAL_TYPES).map((n) => ['`' + n + '`', C.SPECIAL_TYPES[n]]))),
  'built-in': () => table(['Name', 'Meaning'],
    Object.keys(C.BUILTIN_ACTIONS).map((n) => ['`' + n + '(' + C.BUILTIN_ACTIONS[n].params.map((p) => p.name + ': ' + ty(p.type)).join(', ') + ')`', C.BUILTIN_ACTIONS[n].doc])
      .concat(Object.keys(C.BUILTIN_VALUES).map((n) => ['`' + n + '`', C.BUILTIN_VALUES[n].doc]))
      .concat(Object.keys(C.TABLE_OPS).map((n) => ['`Table.' + n + '(...)`', C.TABLE_OPS[n]]))),
  'decorators': () => {
    // a text and a rule in words are written in quotes, a bound is a number, and the effort a number from 1 to 5
    const shown = (n, d) => d.arg === 'role' ? '`@' + n + '`, `@' + n + '(Role)`' : '`@' + n + (d.arg === 'text' || d.arg === 'words' ? '("...")' : d.arg === 'number' ? '(1..5)' : d.arg === 'bound' ? '(n)' : '') + '`';
    // where it may stand: its own place, and the places that it also fits (@restApi: a table, and a database)
    const article = (t) => (/^[aeiou]/.test(t) ? 'an ' : 'a ') + t;
    const above = (d) => d.target === 'unit' ? (d.also || []).map(article).concat('a page, a webpart, a function, a service').join(', ') : d.target === 'any' ? 'anything' : (d.also || []).concat([d.target]).map(article).join(' or ');
    return table(['Decorator', 'Goes above', 'Fills the role', 'Meaning'], Object.keys(C.DECORATORS).map((n) => [shown(n, C.DECORATORS[n]), above(C.DECORATORS[n]), C.DECORATORS[n].role || '', C.DECORATORS[n].doc]));
  },
  'theme-keys': () => table(['Key', 'Type', 'Meaning'], Object.keys(C.THEME_KEYS).map((n) => ['`' + n + '`', C.THEME_KEYS[n].type === 'words' ? 'a description' : '`' + C.THEME_KEYS[n].type + '`', C.THEME_KEYS[n].doc])),
  'effort-levels': () => table(['Level', 'Who builds', 'How'], C.EFFORT.slice(1).map((e) => {
    const builder = C.EFFORT[Math.min(e.level, 3)];
    const who = e.level <= 3 ? '`kavana-builder-' + e.level + '` (' + e.model + ', ' + e.effort + ')'
      : '`kavana-planner-' + e.level + '` (' + e.model + ', ' + e.effort + '), then `kavana-builder-3` (' + builder.model + ', ' + builder.effort + ')';
    return [String(e.level), who, e.how];
  })),
  'commands': () => table(['Command', 'What it does'], commands.map((c) => ['`kavana ' + c.usage + '`', c.does.charAt(0).toUpperCase() + c.does.slice(1)])),
  'messages': () => table(['Code', 'Kind', 'What it is about'], Object.keys(C.MESSAGES).sort().map((k) => ['`' + k + '`', C.MESSAGES[k].kinds, C.MESSAGES[k].about]))
};

const OPEN = /<!-- generated: ([a-z-]+) \(([^)]*)\) -->\n[\s\S]*?\n?<!-- end generated -->/g;
const NOTE = 'by ide-src/build-docs.mjs, from the tool: do not edit by hand';
const pages = [];
const walk = (d, rel) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
  if (e.isDirectory()) walk(path.join(d, e.name), rel + e.name + '/');
  else if (e.name.endsWith('.md')) pages.push(rel + e.name);
});
walk(docs, '');
let changed = 0, lists = 0; const unknown = [];
pages.sort().forEach((f) => {
  const file = path.join(docs, f);
  const before = fs.readFileSync(file, 'utf8');
  const after = before.replace(OPEN, (all, name) => {
    if (!LISTS[name]) { unknown.push(f + ': ' + name); return all; }
    lists++;
    return '<!-- generated: ' + name + ' (' + NOTE + ') -->\n' + LISTS[name]().join('\n') + '\n<!-- end generated -->';
  });
  if (after !== before) { fs.writeFileSync(file, after, 'utf8'); changed++; }
});
if (unknown.length) { console.error('build-docs: no list of this name: ' + unknown.join(', ') + '. The lists: ' + Object.keys(LISTS).join(', ')); process.exit(1); }
console.log('docs: ' + lists + ' lists on ' + pages.length + ' pages, ' + changed + ' page' + (changed === 1 ? '' : 's') + ' changed');
