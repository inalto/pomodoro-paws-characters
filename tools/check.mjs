#!/usr/bin/env node
// npm run check
//
// Fails when a character is not valid, or when a generated file (bundles/, previews/, the
// galleries in the READMEs) does not match what characters/ produces. Validation comes first:
// while a character is not valid its generated files are not compared (and not called left over).
import { printable, reportCheck } from './lib/cli.mjs';
import { freshness } from './lib/generate.mjs';

const report = freshness();
for (const problem of report.problems) console.log(`FAIL  ${printable(problem)}`);
for (const check of report.invalid) reportCheck(check, `characters/${check.folder}`);
for (const line of report.differences) console.log(`STALE ${printable(line)}`);

if (!report.ok) {
  console.log(`
${printable(report.advice)}`);
  process.exit(1);
}
console.log(`Generated files are up to date (${report.count} files).`);
