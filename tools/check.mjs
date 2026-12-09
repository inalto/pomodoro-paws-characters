#!/usr/bin/env node
// npm run check
//
// Fails when a generated file (bundles/, previews/, the galleries in the READMEs) does not match
// what characters/ produces. Run "npm run build" and commit the result to fix it.
import { printable, reportCheck } from './lib/cli.mjs';
import { REPO_ROOT, expected, stale } from './lib/generate.mjs';

const { bundles, previews, readmes, invalid, problems } = expected();
for (const problem of problems) console.log(`FAIL  ${printable(problem)}`);
for (const check of invalid) reportCheck(check, `characters/${check.folder}`);

const differences = [...stale(REPO_ROOT, bundles, 'bundles'), ...stale(REPO_ROOT, previews, 'previews'), ...stale(REPO_ROOT, readmes, null)];
for (const line of differences) console.log(`STALE ${printable(line)}`);

if (invalid.length > 0 || problems.length > 0 || differences.length > 0) {
  console.log('\nGenerated files are not up to date. Run "npm run build" and commit the result.');
  process.exit(1);
}
console.log(`Generated files are up to date (${bundles.size + previews.size + readmes.size} files).`);
