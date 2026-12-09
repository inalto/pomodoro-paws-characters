#!/usr/bin/env node
// npm run validate            every character (and the starter in characters/_template)
// npm run validate -- <id>    one character
// npm run validate -- <path>  any folder holding character.svg and manifest.json
//
// Reads the two files of each character and checks them against PKC v1 (the app's rules) and the
// rules of this repository. Nothing from a character folder is executed.
import { existsSync } from 'node:fs';
import path from 'node:path';
import { printable, reportCheck } from './lib/cli.mjs';
import { REPO_ROOT } from './lib/generate.mjs';
import { checkCharacterFolder, listCharacterFolders } from './lib/repo-rules.mjs';

const args = process.argv.slice(2);
if (args.includes('--help') || args.includes('-h')) {
  console.log('Usage: npm run validate [-- <id> | <path to a character folder> …]');
  process.exit(0);
}

const charactersDir = path.join(REPO_ROOT, 'characters');
let failed = 0;
/** @type {string[]} */
let dirs;

if (args.length === 0) {
  const { folders, problems } = listCharacterFolders(charactersDir);
  for (const problem of problems) {
    console.log(`FAIL  ${printable(problem)}`);
    failed += 1;
  }
  dirs = folders.map((folder) => path.join(charactersDir, folder));
} else {
  dirs = args.map((arg) => (/[\\/]/.test(arg) || !existsSync(path.join(charactersDir, arg)) && existsSync(arg) ? path.resolve(arg) : path.join(charactersDir, arg)));
}

for (const dir of dirs) {
  const check = checkCharacterFolder(dir);
  reportCheck(check, path.relative(REPO_ROOT, dir).split(path.sep).join('/'));
  if (check.errors.length > 0) failed += 1;
}

console.log('');
if (failed > 0) {
  console.log(`${failed} of ${dirs.length} not valid. The rules are in CONTRIBUTING.md.`);
  process.exit(1);
}
console.log(`${dirs.length} character${dirs.length === 1 ? '' : 's'} valid.`);
