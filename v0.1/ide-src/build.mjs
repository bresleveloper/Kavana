import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = path.dirname(fileURLToPath(import.meta.url));
const out = process.argv[2];
if (!out) { console.error('usage: node build.mjs <output.html>'); process.exit(1); }
const read = (f) => fs.readFileSync(path.join(dir, f), 'utf8');
const js = ['core1.js', 'core2.js', 'core3.js', 'samples.js', 'ui1.js', 'ui2.js'].map(read).join('\n');
if (/<\/script/i.test(js)) { console.error('The script contains a closing script tag.'); process.exit(1); }
new Function(js.replace(/^init\(\);\s*$/m, ''));   // syntax check only
const html = read('shell.html').replace('/*__CSS__*/', () => read('style.css')).replace('/*__JS__*/', () => js);
fs.writeFileSync(out, html, 'utf8');
console.log('built ' + out + ' (' + Math.round(html.length / 1024) + ' KB, ' + html.split('\n').length + ' lines)');
