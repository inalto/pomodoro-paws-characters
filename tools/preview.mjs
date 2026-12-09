#!/usr/bin/env node
// npm run preview
//
// Writes, for every character, previews/<id>.svg (the default look) and previews/<id>.sheet.svg
// (sizes, the four states, every variant option, other colours), then refreshes the galleries
// in README.md and README.it.md. Pure Node: the pictures are composed from the character's own
// SVG with the app's colour, variant and state rules, without a browser.
import { printable, reportCheck } from './lib/cli.mjs';
import { REPO_ROOT, expected, write } from './lib/generate.mjs';

const { previews, readmes, invalid, problems } = expected();
for (const problem of problems) console.log(`FAIL  ${printable(problem)}`);
for (const check of invalid) reportCheck(check, `characters/${check.folder}`);
if (invalid.length > 0 || problems.length > 0) {
  console.log('\nNo preview is written until every character is valid (npm run validate).');
  process.exit(1);
}

const changed = [...write(REPO_ROOT, previews, 'previews'), ...write(REPO_ROOT, readmes, null)];
for (const rel of changed) console.log(`wrote ${rel}`);
console.log(`${previews.size / 2} character${previews.size === 2 ? '' : 's'}: previews and galleries are up to date.`);
