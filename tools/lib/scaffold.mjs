// Creates a new character folder from the starter in characters/_template.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { CHARACTER_LICENSE, TEMPLATE_FOLDER, authorProblem, checkId } from './repo-rules.mjs';

/** The languages "npm run new" can write the first label in. The starter itself is in Italian. */
export const SCAFFOLD_LABELS = { it: { body: 'Corpo' }, en: { body: 'Body' } };

/** The first comment of the starter says "do not edit this copy": a new character gets this one instead. */
const STARTER_HEADER_RE = /<!--(?:(?!-->)[\s\S])*?PKC v1 starter character(?:(?!-->)[\s\S])*?-->/;

function ownHeader(id) {
  return [
    '<!--',
    `    Your character "${id}": draw here. Replace the shapes and keep the data-pk-* attributes you`,
    '    need; "npm run validate" tells you what is missing, as often as you like. The rules are in',
    "    CONTRIBUTING.md, the format in the app's repository (docs/character-format.md). The comments",
    '    below explain the starter: delete them when you no longer need them.',
    '  -->',
  ].join('\n');
}

/**
 * @param {string} root the repository root
 * @param {string} id the new character's id (and folder name)
 * @param {{ name?: string, author?: string, kind?: string, lang?: string }} [options]
 * @returns {{ dir: string, manifest: any }}
 * @throws {Error} with a message for the user when the id, the author or an option is not usable
 */
export function scaffold(root, id, options = {}) {
  const problems = checkId(id);
  if (problems.length > 0) throw new Error(problems.join('\n'));
  const kind = options.kind ?? 'animal';
  if (kind !== 'animal' && kind !== 'plant') throw new Error('kind must be "animal" or "plant"');
  const lang = options.lang ?? 'it';
  if (!Object.hasOwn(SCAFFOLD_LABELS, lang)) throw new Error('lang must be "it" or "en"');
  // Never write an author the validator would refuse: the new folder passes every check as it is.
  const author = (options.author ?? '').trim();
  const problem = authorProblem(author);
  if (problem) throw new Error(`author: ${problem}. Pass it with --author "…"${author ? ` ("${author}" is a placeholder)` : ''}`);

  const dir = path.join(root, 'characters', id);
  if (existsSync(dir)) throw new Error(`characters/${id} already exists`);

  const template = path.join(root, 'characters', TEMPLATE_FOLDER);
  const manifest = JSON.parse(readFileSync(path.join(template, 'manifest.json'), 'utf8'));
  manifest.id = id;
  manifest.name = (options.name ?? '').trim() || id.charAt(0).toUpperCase() + id.slice(1).replace(/-/g, ' ');
  manifest.kind = kind;
  manifest.author = author;
  manifest.license = CHARACTER_LICENSE;
  for (const slot of manifest.colors ?? []) {
    if (Object.hasOwn(SCAFFOLD_LABELS[lang], slot.slot)) slot.label = SCAFFOLD_LABELS[lang][slot.slot];
  }

  const starter = readFileSync(path.join(template, 'character.svg'), 'utf8').replace(/\r\n?/g, '\n');
  if (!STARTER_HEADER_RE.test(starter)) throw new Error('characters/_template/character.svg has lost its header comment ("PKC v1 starter character"): restore it');
  const svg = starter.replace(STARTER_HEADER_RE, () => ownHeader(id));

  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  writeFileSync(path.join(dir, 'character.svg'), svg, 'utf8');
  return { dir, manifest };
}
