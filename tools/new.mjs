#!/usr/bin/env node
// npm run new -- <id> --author "Ada Verdi" [--name "Name"] [--kind animal|plant] [--lang it|en]
//
// Copies characters/_template to characters/<id> and fills in the manifest. Without --author the
// name in "git config user.name" is used. The new folder passes "npm run validate" as it is.
import { execFileSync } from 'node:child_process';
import { printable } from './lib/cli.mjs';
import { REPO_ROOT } from './lib/generate.mjs';
import { scaffold } from './lib/scaffold.mjs';

const USAGE =
  'Usage: npm run new -- <id> --author "Ada Verdi" [--name "Name"] [--kind animal|plant] [--lang it|en]\n' +
  '  --author  the name you want to be credited with (default: git config user.name)\n' +
  '  --name    the name shown in the app (default: the id, capitalised)\n' +
  '  --kind    animal (default) or plant\n' +
  '  --lang    language of the starter label: it (default, "Corpo") or en ("Body")';

function fail(message) {
  console.error(message);
  process.exit(1);
}

const args = process.argv.slice(2);
/** @type {Record<string, string>} */
const options = {};
/** @type {string[]} */
const positional = [];
for (let i = 0; i < args.length; i += 1) {
  const arg = args[i];
  if (arg === '--help' || arg === '-h') {
    console.log(USAGE);
    process.exit(0);
  }
  const match = /^--(name|author|kind|lang)(?:=(.*))?$/s.exec(arg);
  if (match) {
    const value = match[2] ?? args[(i += 1)];
    if (value === undefined) fail(`--${match[1]} needs a value.\n${USAGE}`);
    options[match[1]] = value;
  } else if (arg.startsWith('-')) {
    fail(`Unknown option ${arg}.\n${USAGE}`);
  } else {
    positional.push(arg);
  }
}
if (positional.length !== 1) fail(USAGE);
const id = positional[0];

function gitUserName() {
  try {
    return execFileSync('git', ['config', 'user.name'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
}

let created;
try {
  created = scaffold(REPO_ROOT, id, { ...options, author: options.author ?? gitUserName() });
} catch (error) {
  fail(error instanceof Error ? error.message : String(error));
}

console.log(`Created characters/${id}/ (character.svg, manifest.json). It passes "npm run validate -- ${id}" as it is.`);
console.log(`You will be credited as "${printable(created.manifest.author)}" (change "author" in manifest.json if you prefer another name).`);
console.log(`Next: draw in character.svg, then run "npm run validate -- ${id}", "npm run build" and "npm run play -- ${id}".`);
