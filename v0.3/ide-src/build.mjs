import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = path.dirname(fileURLToPath(import.meta.url));
const out = process.argv[2];
const mode = process.argv[3];   // hebrew: 'he' is the Hebrew page, 'he-empty' the same page without its samples
if (!out || (mode && mode !== 'he' && mode !== 'he-empty')) { console.error('usage: node build.mjs <output.html> [he|he-empty]'); process.exit(1); }
const read = (f) => fs.readFileSync(path.join(dir, f), 'utf8');
const join = (files) => files.map(read).join('\n');
// hebrew: the same sources, with the Hebrew layer. ui1 and ui2 stand in a wrapper that gives them the functions of the core
// that they name, turned by heShadow to read and write Hebrew. The core keeps its own.
function hebrewScript() {
  const core = ['core1.js', 'core2.js', 'core3.js'], ui = join(['ui1.js', 'ui2.js']);
  const word = (n) => new RegExp('(?<![\\w$])' + n.replace(/\$/g, '\\$') + '(?![\\w$])');
  const names = [...join(core).matchAll(/^function\s+([A-Za-z_$][\w$]*)\s*\(/gm)].map((m) => m[1]).filter((n) => word(n).test(ui));
  names.push('SAMPLES');
  let samples = read('samples-he.js');
  if (mode === 'he-empty') samples = samples.replace(/\/\* he samples: begin \*\/[\s\S]*?\/\* he samples: end \*\/\n/, '');
  return [join([...core, 'samples.js', 'hebrew.js', 'ide-he-labels.js']), samples, read('ide-he.js'),
    '(function (H) {\nconst { ' + names.join(', ') + ' } = H;\n' + ui + '\n})(heShadow({ ' + names.map((n) => n + ': ' + n).join(', ') + ' }));'].join('\n');
}
function hebrewShell(shell) {
  const to = [
    ['<html lang="en">', '<html lang="he" dir="rtl">'],
    ['<title>Kavana IDE</title>', '<title>סביבת הפיתוח של כוונה</title>'],
    ['<a class="tb-lang" href="he/ide.html" lang="he" dir="rtl">עברית</a>', '<a class="tb-lang" href="' + (mode === 'he-empty' ? 'https://bresleveloper.github.io/Kavana/ide.html' : '../ide.html') + '" lang="en" dir="ltr">English</a>'],
  ];
  for (const [a, b] of to) {
    if (!shell.includes(a)) { console.error('shell.html has no ' + a); process.exit(1); }
    shell = shell.replace(a, () => b);
  }
  return shell;
}
const js = mode ? hebrewScript() : join(['core1.js', 'core2.js', 'core3.js', 'samples.js', 'ui1.js', 'ui2.js']);
if (/<\/script/i.test(js)) { console.error('The script contains a closing script tag.'); process.exit(1); }
new Function(js.replace(/^init\(\);\s*$/m, ''));   // syntax check only
const shell = read('shell.html');
const html = (mode ? hebrewShell(shell) : shell).replace('/*__CSS__*/', () => read('style.css')).replace('/*__JS__*/', () => js);
fs.writeFileSync(out, html, 'utf8');
console.log('built ' + out + ' (' + Math.round(html.length / 1024) + ' KB, ' + html.split('\n').length + ' lines)');
