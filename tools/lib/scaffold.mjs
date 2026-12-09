// Creates a new character folder from the starter in characters/_template.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { CHARACTER_LICENSE, TEMPLATE_FOLDER, checkId } from './repo-rules.mjs';

/**
 * @param {string} root the repository root
 * @param {string} id the new character's id (and folder name)
 * @param {{ name?: string, author?: string, kind?: string }} [options]
 * @returns {{ dir: string, manifest: any }}
 * @throws {Error} with a message for the user when the id is not usable
 */
export function scaffold(root, id, options = {}) {
  const problems = checkId(id);
  if (problems.length > 0) throw new Error(problems.join('\n'));
  const kind = options.kind ?? 'animal';
  if (kind !== 'animal' && kind !== 'plant') throw new Error('kind must be "animal" or "plant"');

  const dir = path.join(root, 'characters', id);
  if (existsSync(dir)) throw new Error(`characters/${id} already exists`);

  const template = path.join(root, 'characters', TEMPLATE_FOLDER);
  const manifest = JSON.parse(readFileSync(path.join(template, 'manifest.json'), 'utf8'));
  manifest.id = id;
  manifest.name = (options.name ?? '').trim() || id.charAt(0).toUpperCase() + id.slice(1).replace(/-/g, ' ');
  manifest.kind = kind;
  // The starter is credited to its own author: a new character never inherits that name.
  manifest.author = (options.author ?? '').trim();
  manifest.license = CHARACTER_LICENSE;

  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  const svg = readFileSync(path.join(template, 'character.svg'), 'utf8').replace(/\r\n?/g, '\n');
  writeFileSync(path.join(dir, 'character.svg'), svg, 'utf8');
  return { dir, manifest };
}
