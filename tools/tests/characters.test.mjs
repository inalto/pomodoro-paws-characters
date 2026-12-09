// The characters of this repository: each one valid, credited, and safe to ship.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, test } from 'node:test';
import { parseBundle } from '../lib/bundle-format.mjs';
import { REPO_ROOT, expected } from '../lib/generate.mjs';
import { parseSvg, sanitizeTree, validateCharacter } from '../lib/pkc.mjs';
import { BUNDLED_IDS, LIMITS, TEMPLATE_FOLDER, checkCharacterFolder, listCharacterFolders } from '../lib/repo-rules.mjs';

const charactersDir = path.join(REPO_ROOT, 'characters');
const { folders, problems } = listCharacterFolders(charactersDir);
const published = folders.filter((folder) => !folder.startsWith('_'));

describe('characters/', () => {
  test('holds only character folders, and the starter', () => {
    assert.deepEqual(problems, []);
    assert.deepEqual(folders.filter((folder) => folder.startsWith('_')), [TEMPLATE_FOLDER]);
  });

  test('has the two seed characters', () => {
    assert.ok(published.includes('hedgehog'));
    assert.ok(published.includes('mushroom'));
  });

  for (const folder of folders) {
    describe(folder, () => {
      const check = checkCharacterFolder(path.join(charactersDir, folder));

      test('is a valid PKC v1 character and follows the rules of the repository', () => {
        assert.deepEqual(check.errors, []);
      });

      test('is CC BY 4.0 with a named author', () => {
        assert.equal(check.manifest.license, 'CC-BY-4.0');
        assert.ok(check.manifest.author.trim().length > 0);
      });

      test('goes through the app\'s sanitizer unchanged', () => {
        assert.deepEqual(sanitizeTree(parseSvg(check.svgText)), []);
      });

      test('does not take the id of a character that ships with the app', () => {
        assert.ok(!BUNDLED_IDS.includes(check.manifest.id));
      });
    });
  }
});

describe('bundles/', () => {
  const index = JSON.parse(readFileSync(path.join(REPO_ROOT, 'bundles', 'index.json'), 'utf8'));

  test('the index lists every published character and nothing else', () => {
    assert.deepEqual(index.characters.map((c) => c.id), published);
  });

  for (const entry of index.characters) {
    test(`${entry.id}.pkc.json is a valid character on its own, within the size limit`, () => {
      const file = path.join(REPO_ROOT, entry.bundle);
      const text = readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
      assert.ok(Buffer.byteLength(text) <= LIMITS.bundleBytes);
      const { manifest, svg } = parseBundle(text);
      assert.deepEqual(validateCharacter(svg, manifest), []);
      assert.equal(manifest.id, entry.id);
      assert.deepEqual(
        [entry.name, entry.kind, entry.author, entry.license],
        [manifest.name, manifest.kind, manifest.author, manifest.license],
      );
    });
  }

  test('the starter is not published', () => {
    const all = expected();
    assert.equal([...all.bundles.keys(), ...all.previews.keys()].some((rel) => /template/.test(rel)), false);
  });
});
