#!/usr/bin/env node
// npm run bundle
//
// Writes bundles/<id>.pkc.json for every character (the single file a user gives to the app)
// and bundles/index.json, the list of what is here.
import { printable, reportCheck } from './lib/cli.mjs';
import { REPO_ROOT, expected, write } from './lib/generate.mjs';

const { bundles, invalid, problems } = expected();
const stray = problems.filter((p) => p.startsWith('characters/'));
for (const problem of stray) console.log(`FAIL  ${printable(problem)}`);
for (const check of invalid) reportCheck(check, `characters/${check.folder}`);
if (invalid.length > 0 || stray.length > 0) {
  console.log('\nNo bundle is written until every character is valid (npm run validate).');
  process.exit(1);
}

const changed = write(REPO_ROOT, bundles, 'bundles');
for (const rel of changed) console.log(`wrote ${rel}`);
console.log(`${bundles.size - 1} bundle${bundles.size === 2 ? '' : 's'} and the index are up to date.`);
