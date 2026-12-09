// Temporary character folders for the tests.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after } from 'node:test';
import { SVG, manifest } from './fixtures.mjs';

const created = [];
after(() => {
  for (const dir of created) rmSync(dir, { recursive: true, force: true });
});

/** A new empty folder that is removed when the tests of the file are over. */
export function tempDir() {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'pkc-test-'));
  created.push(dir);
  return dir;
}

/**
 * Writes a character folder and returns its path.
 * @param {object} [options]
 * @param {string} [options.id] folder name; the manifest gets the same id unless `manifest` says otherwise
 * @param {string | Uint8Array | null} [options.svg] `null` = no file
 * @param {unknown} [options.manifest] an object (serialized), a string (written as is) or `null` = no file
 * @param {Record<string, string>} [options.extra] other files to drop in the folder
 * @param {string} [options.parent]
 */
export function characterDir({ id = 'blob', svg = SVG, manifest: m, extra = {}, parent = tempDir() } = {}) {
  const dir = path.join(parent, id);
  mkdirSync(dir, { recursive: true });
  if (svg !== null) writeFileSync(path.join(dir, 'character.svg'), svg);
  const value = m === undefined ? { ...manifest(), id } : m;
  if (value !== null) writeFileSync(path.join(dir, 'manifest.json'), typeof value === 'string' || value instanceof Uint8Array ? value : `${JSON.stringify(value, null, 2)}\n`);
  for (const [name, content] of Object.entries(extra)) {
    mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    writeFileSync(path.join(dir, name), content);
  }
  return dir;
}
