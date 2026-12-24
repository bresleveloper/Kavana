// The fingerprint of each of the 20 sources of the review experiment, as the tool computes it.
//   node conformance/review/fingerprints.mjs            compares with fingerprints.json and says what moved
//   node conformance/review/fingerprints.mjs --write    writes fingerprints.json again
// A saved review is tied to the fingerprint of the source it was written for. The tool's tests (ide-src/test3.mjs)
// compare with fingerprints.json, so that a change of the tool that moves a fingerprint by accident is seen.
// Write the file again only when a change of the language is meant to move them.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const tool = process.env.KAVANA_TOOL || path.join(here, '..', '..', 'plugin', 'tool', 'kavana.mjs');
const file = path.join(here, 'fingerprints.json');
const cases = {};
for (const id of fs.readdirSync(path.join(here, 'cases')).sort()) {
  const r = spawnSync(process.execPath, [tool, 'review', 'request', '--dir', path.join(here, 'cases', id)], { encoding: 'utf8' });
  const m = /"source": "([0-9a-f]{8})"/.exec(r.stdout || '');
  if (!m) { console.error(id + ': the tool printed no fingerprint\n' + (r.stderr || '')); process.exit(1); }
  cases[id] = m[1];
}
if (process.argv.includes('--write')) {
  fs.writeFileSync(file, JSON.stringify({ kavana: '0.1', cases: cases }, null, 2) + '\n', 'utf8');
  console.log(Object.keys(cases).length + ' fingerprints written');
} else {
  const saved = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')).cases : {};
  const moved = Object.keys(cases).filter((id) => saved[id] !== cases[id]);
  console.log(moved.length ? 'moved: ' + moved.join(', ') : 'all ' + Object.keys(cases).length + ' are as saved');
  process.exit(moved.length ? 1 : 0);
}
