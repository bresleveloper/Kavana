// The page of the image studio on the web: the studio's own page with the shipped example, no studio behind it, and one
// drawing that a real agent made (the trees, after "two" became "four"), which the page shows again for those words.
//   node build-image.mjs <output.html>        e.g. node build-image.mjs ../../docs/image-studio.html
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { page } from '../../claude-plugin/image/page.mjs';

const out = process.argv[2];
if (!out) { console.error('usage: node build-image.mjs <output.html>'); process.exit(1); }
// with \n line ends, so that a build writes the same bytes on every machine
const read = f => readFileSync(fileURLToPath(new URL(f, import.meta.url)), 'utf8').replace(/\r\n/g, '\n');
const example = name => read('../../claude-plugin/image/example/' + name);

writeFileSync(out, page({
  kav: example('forest-morning.kavi'), svg: example('forest-morning.svg'),
  kavName: 'forest-morning.kavi', svgName: 'forest-morning.svg',
  demo: [{ name: 'trees', has: 'four|4|ארבע', svg: read('./image-demo-trees.svg') }],
}));
console.log('built ' + out);
