// Bundles, the index, the galleries and the freshness check (lib/bundle-format.mjs, lib/generate.mjs),
// and the scaffold behind "npm run new" (lib/scaffold.mjs).
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, test } from 'node:test';
import { makeBundle, parseBundle } from '../lib/bundle-format.mjs';
import { GALLERY_END, GALLERY_START, REPO_ROOT, expected, stale, withGallery, write } from '../lib/generate.mjs';
import { validateCharacter } from '../lib/pkc.mjs';
import { checkCharacterFolder } from '../lib/repo-rules.mjs';
import { scaffold } from '../lib/scaffold.mjs';
import { SVG, manifest } from './fixtures.mjs';
import { characterDir, tempDir } from './helpers.mjs';

/** A small repository: the starter, two characters, and two READMEs with a gallery. */
function tempRepo() {
  const root = tempDir();
  const characters = path.join(root, 'characters');
  cpSync(path.join(REPO_ROOT, 'characters', '_template'), path.join(characters, '_template'), { recursive: true });
  characterDir({ id: 'blob', parent: characters });
  characterDir({ id: 'acorn', parent: characters, manifest: { ...manifest(), id: 'acorn', name: 'Ghianda & <Co>', kind: 'plant', author: 'M. Rossi [x](y)' } });
  for (const file of ['README.md', 'README.it.md']) writeFileSync(path.join(root, file), `# Test\n\n${GALLERY_START}\nold\n${GALLERY_END}\n\nAfter.\n`);
  return root;
}

function writeAll(root) {
  const all = expected(root);
  write(root, all.bundles, 'bundles');
  write(root, all.previews, 'previews');
  write(root, all.readmes, null);
  return all;
}

function staleAll(root) {
  const all = expected(root);
  return [...stale(root, all.bundles, 'bundles'), ...stale(root, all.previews, 'previews'), ...stale(root, all.readmes, null)];
}

describe('the bundle format', () => {
  test('is { pkc, manifest, svg } and reads back unchanged', () => {
    const text = makeBundle(manifest(), SVG);
    assert.deepEqual(Object.keys(JSON.parse(text)), ['pkc', 'manifest', 'svg']);
    assert.equal(JSON.parse(text).pkc, 1);
    assert.ok(text.endsWith('}\n'));
    const { manifest: m, svg } = parseBundle(text);
    assert.deepEqual(m, manifest());
    assert.equal(svg, SVG);
    assert.deepEqual(validateCharacter(svg, m), []);
  });

  test('refuses anything else', () => {
    assert.throws(() => parseBundle('[]'), /must be a JSON object/);
    assert.throws(() => parseBundle('{"pkc":2,"manifest":{},"svg":""}'), /"pkc" must be 1/);
    assert.throws(() => parseBundle('{"pkc":1,"manifest":[],"svg":""}'), /"manifest" must be an object/);
    assert.throws(() => parseBundle('{"pkc":1,"manifest":{},"svg":7}'), /"svg" must be a string/);
    assert.throws(() => parseBundle('{"pkc":1,"manifest":{},"svg":"","run":"x"}'), /unknown field "run"/);
    assert.throws(() => parseBundle('not json'));
  });
});

describe('generated files', () => {
  test('one bundle, one portrait and one sheet per published character, plus the index', () => {
    const root = tempRepo();
    const all = expected(root);
    assert.deepEqual(all.invalid, []);
    assert.deepEqual(all.problems, []);
    assert.deepEqual([...all.bundles.keys()], ['bundles/acorn.pkc.json', 'bundles/blob.pkc.json', 'bundles/index.json']);
    assert.deepEqual([...all.previews.keys()], ['previews/acorn.svg', 'previews/acorn.sheet.svg', 'previews/blob.svg', 'previews/blob.sheet.svg']);
    assert.deepEqual([...all.readmes.keys()], ['README.md', 'README.it.md']);
  });

  test('the starter is never published', () => {
    const all = expected(tempRepo());
    assert.equal([...all.bundles.keys(), ...all.previews.keys()].some((rel) => rel.includes('template')), false);
  });

  test('the index lists id, name, kind, author, licence and paths, with the size and hash of each bundle', () => {
    const root = tempRepo();
    const all = expected(root);
    const index = JSON.parse(all.bundles.get('bundles/index.json'));
    assert.equal(index.pkc, 1);
    assert.deepEqual(index.characters.map((c) => c.id), ['acorn', 'blob']);
    const blob = index.characters[1];
    const bundle = all.bundles.get('bundles/blob.pkc.json');
    assert.deepEqual(blob, {
      id: 'blob',
      name: 'Blob',
      kind: 'animal',
      author: 'Ada Example',
      license: 'CC-BY-4.0',
      bundle: 'bundles/blob.pkc.json',
      preview: 'previews/blob.svg',
      sheet: 'previews/blob.sheet.svg',
      bytes: Buffer.byteLength(bundle),
      sha256: createHash('sha256').update(bundle).digest('hex'),
    });
  });

  test('a bundle holds exactly what is in the folder', () => {
    const root = tempRepo();
    const all = expected(root);
    const { manifest: m, svg } = parseBundle(all.bundles.get('bundles/blob.pkc.json'));
    assert.equal(svg, readFileSync(path.join(root, 'characters', 'blob', 'character.svg'), 'utf8'));
    assert.deepEqual(m, JSON.parse(readFileSync(path.join(root, 'characters', 'blob', 'manifest.json'), 'utf8')));
  });

  test('the galleries are rewritten between their markers, in both languages', () => {
    const root = tempRepo();
    writeAll(root);
    const en = readFileSync(path.join(root, 'README.md'), 'utf8');
    const it = readFileSync(path.join(root, 'README.it.md'), 'utf8');
    assert.ok(en.startsWith('# Test\n\n') && en.endsWith('\n\nAfter.\n'));
    assert.doesNotMatch(en, /\nold\n/);
    assert.match(en, /<img src="previews\/blob\.svg" width="150" height="150" alt="Blob">/);
    assert.match(en, /<a href="bundles\/blob\.pkc\.json">download<\/a> · <a href="previews\/blob\.sheet\.svg">all looks<\/a>/);
    assert.match(it, /<a href="bundles\/blob\.pkc\.json">scarica<\/a> · <a href="previews\/blob\.sheet\.svg">tutti gli aspetti<\/a>/);
  });

  test('names and authors cannot inject markup into a README', () => {
    const root = tempRepo();
    writeAll(root);
    const en = readFileSync(path.join(root, 'README.md'), 'utf8');
    assert.match(en, /<b>Ghianda &#38; &#60;Co&#62;<\/b>/);
    assert.match(en, /M\. Rossi &#91;x&#93;\(y\)/);
    assert.doesNotMatch(en, /<Co>|\[x\]/);
  });

  test('an empty repository gets an invitation instead of a table', () => {
    const root = tempRepo();
    rmSync(path.join(root, 'characters', 'blob'), { recursive: true });
    rmSync(path.join(root, 'characters', 'acorn'), { recursive: true });
    writeAll(root);
    assert.match(readFileSync(path.join(root, 'README.md'), 'utf8'), /_No characters yet: yours could be the first\._/);
    assert.match(readFileSync(path.join(root, 'README.it.md'), 'utf8'), /_Ancora nessun personaggio/);
  });

  test('a README without markers is reported', () => {
    const root = tempRepo();
    writeFileSync(path.join(root, 'README.md'), '# No gallery here\n');
    assert.deepEqual(expected(root).problems, ['README.md: the gallery markers are missing']);
    assert.equal(withGallery('nothing', 'x'), null);
  });

  test('an invalid character is reported and gets no files', () => {
    const root = tempRepo();
    characterDir({ id: 'broken', parent: path.join(root, 'characters'), manifest: { ...manifest(), id: 'broken', license: 'MIT' } });
    const all = expected(root);
    assert.deepEqual(all.invalid.map((check) => check.folder), ['broken']);
    assert.equal([...all.bundles.keys()].some((rel) => rel.includes('broken')), false);
  });
});

describe('the freshness check', () => {
  test('is quiet right after generating', () => {
    const root = tempRepo();
    assert.ok(staleAll(root).length > 0);
    writeAll(root);
    assert.deepEqual(staleAll(root), []);
    // Writing again changes nothing.
    const all = expected(root);
    assert.deepEqual(write(root, all.bundles, 'bundles'), []);
  });

  test('is quiet on a Windows checkout with CRLF line endings', () => {
    const root = tempRepo();
    writeAll(root);
    for (const rel of ['bundles/blob.pkc.json', 'previews/blob.svg', 'README.md', 'characters/blob/character.svg']) {
      const file = path.join(root, rel);
      writeFileSync(file, readFileSync(file, 'utf8').replace(/\n/g, '\r\n'));
    }
    assert.deepEqual(staleAll(root), []);
  });

  test('notices a character that changed', () => {
    const root = tempRepo();
    writeAll(root);
    const file = path.join(root, 'characters', 'blob', 'character.svg');
    writeFileSync(file, readFileSync(file, 'utf8').replace('r="70"', 'r="68"'));
    assert.deepEqual(staleAll(root), [
      'bundles/blob.pkc.json: out of date',
      'bundles/index.json: out of date',
      'previews/blob.svg: out of date',
      'previews/blob.sheet.svg: out of date',
    ]);
  });

  test('notices a new character, a removed one and a file edited by hand', () => {
    const root = tempRepo();
    writeAll(root);
    characterDir({ id: 'newt', parent: path.join(root, 'characters'), manifest: { ...manifest(), id: 'newt' } });
    assert.ok(staleAll(root).includes('bundles/newt.pkc.json: missing'));
    assert.ok(staleAll(root).includes('README.md: out of date'));

    rmSync(path.join(root, 'characters', 'newt'), { recursive: true });
    rmSync(path.join(root, 'characters', 'acorn'), { recursive: true });
    const lines = staleAll(root);
    assert.ok(lines.includes('bundles/acorn.pkc.json: not generated from any character (remove it)'), lines.join('\n'));
    assert.ok(lines.includes('previews/acorn.sheet.svg: not generated from any character (remove it)'));
    assert.ok(lines.includes('bundles/index.json: out of date'));

    writeAll(root);
    assert.deepEqual(staleAll(root), []);
    writeFileSync(path.join(root, 'previews', 'blob.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
    mkdirSync(path.join(root, 'previews', 'extra'));
    assert.deepEqual(staleAll(root), ['previews/blob.svg: out of date', 'previews/extra: not generated from any character (remove it)']);
  });
});

describe('npm run new', () => {
  test('creates a folder that passes every check once it has an author', () => {
    const root = tempRepo();
    const { dir, manifest: m } = scaffold(root, 'tiny-owl', { author: 'Ada Example' });
    assert.equal(dir, path.join(root, 'characters', 'tiny-owl'));
    assert.deepEqual([m.id, m.name, m.kind, m.author, m.license], ['tiny-owl', 'Tiny owl', 'animal', 'Ada Example', 'CC-BY-4.0']);
    assert.deepEqual(checkCharacterFolder(dir).errors, []);
  });

  test('takes a name and a kind', () => {
    const { manifest: m } = scaffold(tempRepo(), 'fern', { name: 'Felce', kind: 'plant', author: 'Ada' });
    assert.deepEqual([m.name, m.kind], ['Felce', 'plant']);
  });

  test('never credits the author of the starter', () => {
    const root = tempRepo();
    const { dir, manifest: m } = scaffold(root, 'nobody');
    assert.equal(m.author, '');
    assert.match(checkCharacterFolder(dir).errors.join('\n'), /manifest\.author: required/);
  });

  test('refuses ids that are invalid, taken or already there', () => {
    const root = tempRepo();
    assert.throws(() => scaffold(root, 'Tiny Owl'), /must be lower-case/);
    assert.throws(() => scaffold(root, 'cat'), /taken by a character that ships with the app/);
    assert.throws(() => scaffold(root, 'template'), /reserved/);
    assert.throws(() => scaffold(root, 'blob'), /characters\/blob already exists/);
    assert.throws(() => scaffold(root, 'rock', { kind: 'mineral' }), /kind must be/);
  });
});
