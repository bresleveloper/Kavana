// The HTML of one picture page: the template next to this file, with the description, the drawing, and what the page
// needs to know of the studio that serves it. studio.mjs serves it; a build writes it to a file (the page on the web).
//   page({ kav, svg, kavName, svgName, studio = null, demo = null, code = null })
//   studio: null in a page that nobody serves, else { made, from: { kav, svg }, folder, answers }
//   demo:   null, or [{ name, has, svg, py?, say? }]: drawings that a real agent made, shown again where there are no agents
//   code:   null, or { dir, files }: the code of a picture that Blender draws
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const TEMPLATE = fileURLToPath(new URL('./template.html', import.meta.url));
const lf = s => String(s).replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
// JSON inside a <script>: a "<" is written as its escape, so no text ends the script or starts a comment in it
const js = v => JSON.stringify(v).replace(/</g, '\\u003c');

export function page({ kav, svg, kavName, svgName, studio = null, demo = null, code = null }) {
  const values = {
    KAV: js(lf(kav)), SVG: js(lf(svg)), KAV_NAME: js(kavName), SVG_NAME: js(svgName), STUDIO: js(studio), DEMO: js(demo), CODE: js(code),
  };
  // in one pass, so that a text that goes in is never read for placeholders
  return lf(readFileSync(TEMPLATE, 'utf8')).replace(/__(KAV|SVG|KAV_NAME|SVG_NAME|STUDIO|DEMO|CODE)__/g, (all, k) => values[k]);
}
