// The pages of the image studio on the web: the studio's own page with a shipped example, no studio behind it, and one
// drawing that a real agent made, which the page shows again for those words.
//   node build-image.mjs <output.html>        the SVG picture: the trees, after "two" became "four"
//   node build-image.mjs <output.html> cat    the Blender picture: the cat, after "orange" became "gray"
// e.g. node build-image.mjs ../../docs/image-studio.html
//      node build-image.mjs ../../docs/image-studio-blender.html cat
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { page } from '../../claude-plugin/image/page.mjs';

const [out, which] = process.argv.slice(2);
if (!out || (which && which !== 'cat')) { console.error('usage: node build-image.mjs <output.html> [cat]'); process.exit(1); }
const path = f => fileURLToPath(new URL(f, import.meta.url));
// with \n line ends, so that a build writes the same bytes on every machine
const read = f => readFileSync(path(f), 'utf8').replace(/\r\n/g, '\n');
const example = name => read('../../claude-plugin/image/example/' + name);

const trees = () => ({
  kav: example('forest-morning.kavi'), svg: example('forest-morning.svg'),
  kavName: 'forest-morning.kavi', svgName: 'forest-morning.svg',
  demo: [{ name: 'trees', has: 'four|4|ארבע', svg: read('./image-demo-trees.svg') }],
});
async function cat() {
  const { readCode } = await import('../../claude-plugin/image/blender.mjs');   // the code, as the studio reads it
  return {
    kav: example('cat.kavi'), svg: example('cat.svg'), kavName: 'cat.kavi', svgName: 'cat.svg',
    code: readCode(path('../../claude-plugin/image/example/cat.blender')),
    demo: [{ name: 'cat', has: 'gray|grey|אפור', svg: read('./image-demo-cat.svg'), py: read('./image-demo-cat.py'),
      say: { he: 'לכתוב gray במקום orange בשורה של cat', en: 'write gray instead of orange in the line of cat' } }],
  };
}

writeFileSync(out, page(which === 'cat' ? await cat() : trees()));
console.log('built ' + out);
