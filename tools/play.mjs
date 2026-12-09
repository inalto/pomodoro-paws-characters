#!/usr/bin/env node
// npm run play -- <id>      (or the path of any folder holding character.svg and manifest.json)
//
// Writes play/<id>.html: one page, no network, that shows the character moving the way the app
// moves it (breathing and the other loops, blinking, eyes following the pointer) with buttons
// for the four states, every shape and every preset. Open it in a browser. The play/ folder is
// ignored by Git: never commit it.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { printable, reportCheck } from './lib/cli.mjs';
import { REPO_ROOT } from './lib/generate.mjs';
import { renderPlayPage } from './lib/play.mjs';
import { checkCharacterFolder } from './lib/repo-rules.mjs';

const USAGE = 'Usage: npm run play -- <id | path to a character folder>';
const args = process.argv.slice(2);
if (args.includes('--help') || args.includes('-h')) {
  console.log(USAGE);
  process.exit(0);
}
if (args.length !== 1 || args[0].startsWith('-')) {
  console.error(USAGE);
  process.exit(1);
}

const charactersDir = path.join(REPO_ROOT, 'characters');
const arg = args[0];
const dir = /[\\/]/.test(arg) || (!existsSync(path.join(charactersDir, arg)) && existsSync(arg)) ? path.resolve(arg) : path.join(charactersDir, arg);
const check = checkCharacterFolder(dir);
if (check.errors.length > 0) {
  reportCheck(check, path.relative(REPO_ROOT, dir).split(path.sep).join('/'));
  console.log(`\n${printable(check.folder)} is not valid yet: fix the problems above, then run this command again.`);
  process.exit(1);
}

const page = renderPlayPage(check.svgText, check.manifest);
const out = path.join(REPO_ROOT, 'play', `${check.manifest.id}.html`);
mkdirSync(path.dirname(out), { recursive: true });
writeFileSync(out, page, 'utf8');
console.log(`wrote play/${check.manifest.id}.html`);
console.log(`Open it in a browser: ${pathToFileURL(out).href}`);
console.log('It moves like the app (loops, blink, eyes on the pointer). The folder play/ is ignored by Git.');
