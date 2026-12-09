// The scaffold behind "npm run new" (lib/scaffold.mjs), the starter it copies, and what
// "npm run check" says (lib/generate.mjs, freshness).
import assert from 'node:assert/strict';
import { cpSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, test } from 'node:test';
import { GALLERY_END, GALLERY_START, REPO_ROOT, expected, freshness, write } from '../lib/generate.mjs';
import { parseEyeRange } from '../lib/pkc.mjs';
import { AUTHOR_PROBLEM, TEMPLATE_AUTHOR, authorProblem, checkCharacterFolder } from '../lib/repo-rules.mjs';
import { scaffold } from '../lib/scaffold.mjs';
import { descendants, getAttribute, hasAttribute, parseXml } from '../lib/xml.mjs';
import { manifest } from './fixtures.mjs';
import { characterDir, tempDir } from './helpers.mjs';

const TEMPLATE = path.join(REPO_ROOT, 'characters', '_template');

/** A small repository: the real starter, one character, and two READMEs with a gallery. */
function tempRepo() {
  const root = tempDir();
  const characters = path.join(root, 'characters');
  cpSync(TEMPLATE, path.join(characters, '_template'), { recursive: true });
  characterDir({ id: 'blob', parent: characters });
  for (const file of ['README.md', 'README.it.md']) writeFileSync(path.join(root, file), `# Test\n\n${GALLERY_START}\nold\n${GALLERY_END}\n`);
  return root;
}

function writeAll(root) {
  const all = expected(root);
  write(root, all.bundles, 'bundles');
  write(root, all.previews, 'previews');
  write(root, all.readmes, null);
}

describe('npm run new', () => {
  test('creates a folder that passes every check as it is', () => {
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

  // Reported: the command copied from the docs, with --author "Your name", gave a character
  // that failed validation one line after being promised to pass.
  test('refuses the placeholder authors the validator refuses, in the same words', () => {
    const root = tempRepo();
    for (const author of ['Your name', 'Il tuo nome', 'TODO', 'anonymous', '???', TEMPLATE_AUTHOR]) {
      assert.equal(authorProblem(author), AUTHOR_PROBLEM, author);
      assert.throws(() => scaffold(root, 'nobody', { author }), (error) => error.message.includes(AUTHOR_PROBLEM) && error.message.includes('is a placeholder'), author);
    }
    assert.equal(checkCharacterFolder(path.join(root, 'characters', 'nobody')).errors[0].includes('does not exist'), true, 'nothing was created');
  });

  test('refuses to go on without an author', () => {
    const root = tempRepo();
    assert.throws(() => scaffold(root, 'nobody'), (error) => error.message.includes(AUTHOR_PROBLEM) && error.message.includes('--author'));
    assert.throws(() => scaffold(root, 'nobody', { author: '   ' }), /--author/);
  });

  // Reported: the scaffolded character.svg opened with "Do not edit this copy".
  test('the new drawing does not tell its owner to keep off', () => {
    const root = tempRepo();
    const { dir } = scaffold(root, 'frog', { author: 'Ada Example' });
    const svg = readFileSync(path.join(dir, 'character.svg'), 'utf8');
    const starter = readFileSync(path.join(TEMPLATE, 'character.svg'), 'utf8').replace(/\r\n?/g, '\n');
    assert.match(starter, /PKC v1 starter character\. Do not edit this copy/);
    assert.doesNotMatch(svg, /Do not edit/);
    assert.doesNotMatch(svg, /starter character/);
    assert.match(svg, /Your character "frog": draw here/);
    // Only the header differs: every shape and every other comment is the starter's.
    const body = (text) => text.slice(text.indexOf('-->'));
    assert.equal(body(svg), body(starter));
    assert.doesNotThrow(() => parseXml(svg));
  });

  test('writes the first label in the language asked for', () => {
    const root = tempRepo();
    assert.equal(scaffold(root, 'uno', { author: 'Ada' }).manifest.colors[0].label, 'Corpo');
    assert.equal(scaffold(root, 'due', { author: 'Ada', lang: 'it' }).manifest.colors[0].label, 'Corpo');
    const english = scaffold(root, 'tre', { author: 'Ada', lang: 'en' });
    assert.equal(english.manifest.colors[0].label, 'Body');
    assert.deepEqual(checkCharacterFolder(english.dir).errors, []);
    assert.throws(() => scaffold(root, 'four', { author: 'Ada', lang: 'fr' }), /lang must be "it" or "en"/);
  });

  test('refuses ids that are invalid, taken or already there', () => {
    const root = tempRepo();
    const author = 'Ada Example';
    assert.throws(() => scaffold(root, 'Tiny Owl', { author }), /must be lower-case/);
    assert.throws(() => scaffold(root, 'cat', { author }), /taken by a character that ships with the app/);
    assert.throws(() => scaffold(root, 'template', { author }), /reserved/);
    assert.throws(() => scaffold(root, 'constructor', { author }), /reserved/);
    assert.throws(() => scaffold(root, 'blob', { author }), /characters\/blob already exists/);
    assert.throws(() => scaffold(root, 'rock', { author, kind: 'mineral' }), /kind must be/);
  });
});

describe('the starter', () => {
  // Reported: after "cp -r characters/_template characters/ghost" and a new id, validate said
  // "ok ghost" with the starter's author still in the manifest.
  test('a copy made by hand is not valid until it has its own author', () => {
    const root = tempRepo();
    const copy = path.join(root, 'characters', 'ghost');
    cpSync(TEMPLATE, copy, { recursive: true });
    const file = path.join(copy, 'manifest.json');
    const m = JSON.parse(readFileSync(file, 'utf8'));
    writeFileSync(file, JSON.stringify({ ...m, id: 'ghost' }, null, 2));
    assert.deepEqual(checkCharacterFolder(copy).errors, [`manifest.author: ${AUTHOR_PROBLEM}`]);
    writeFileSync(file, JSON.stringify({ ...m, id: 'ghost', author: 'Ada Example' }, null, 2));
    assert.deepEqual(checkCharacterFolder(copy).errors, []);
  });

  test('keeps a placeholder as its author, and is valid with it', () => {
    const m = JSON.parse(readFileSync(path.join(TEMPLATE, 'manifest.json'), 'utf8'));
    assert.equal(m.author, TEMPLATE_AUTHOR);
    assert.equal(authorProblem(TEMPLATE_AUTHOR), AUTHOR_PROBLEM);
    assert.deepEqual(checkCharacterFolder(TEMPLATE).errors, []);
    const named = characterDir({ id: '_template', manifest: { ...m, author: 'Ada Example' }, svg: readFileSync(path.join(TEMPLATE, 'character.svg')) });
    assert.match(checkCharacterFolder(named).errors.join('\n'), /manifest\.author: the starter keeps the placeholder "Il tuo nome"/);
  });

  // Reported: three different rules for data-pk-eye-range, and the starter followed none.
  // The rule is: range = radius of the eye - half the width of its outline - radius of the pupil.
  for (const folder of ['_template', 'hedgehog', 'mushroom']) {
    test(`the eyes of ${folder} obey the range rule`, () => {
      const { root } = parseXml(readFileSync(path.join(REPO_ROOT, 'characters', folder, 'character.svg'), 'utf8'));
      const eyes = descendants(root).filter((el) => hasAttribute(el, 'data-pk-eye'));
      assert.ok(eyes.length > 0);
      for (const eye of eyes) {
        const range = parseEyeRange(getAttribute(eye, 'data-pk-eye-range'));
        const white = descendants(eye).find((el) => el.localName === 'ellipse');
        const pupil = descendants(eye).find((el) => hasAttribute(el, 'data-pk-pupil'));
        const dot = descendants(pupil).find((el) => el.localName === 'circle');
        const n = (el, name) => Number(getAttribute(el, name));
        const half = n(white, 'stroke-width') / 2;
        assert.equal(range.rx, n(white, 'rx') - half - n(dot, 'r'), 'across');
        assert.equal(range.ry, n(white, 'ry') - half - n(dot, 'r'), 'up and down');
      }
    });
  }
});

describe('npm run check', () => {
  test('is quiet when everything is generated', () => {
    const root = tempRepo();
    writeAll(root);
    const report = freshness(root);
    assert.deepEqual([report.ok, report.differences, report.advice], [true, [], '']);
    assert.equal(report.count, 2 + 2 + 2);
  });

  test('asks for a build when a generated file is out of date', () => {
    const root = tempRepo();
    const report = freshness(root);
    assert.equal(report.ok, false);
    assert.ok(report.differences.includes('bundles/blob.pkc.json: missing'));
    assert.equal(report.advice, 'Generated files are not up to date. Run "npm run build" and commit the result.');
  });

  // Reported: with one display="none" missing, check called the character's bundle and previews
  // "not generated from any character (remove it)" and advised a build that refuses to run.
  test('a character that is not valid is reported as such, and its files are not called left over', () => {
    const root = tempRepo();
    writeAll(root);
    const file = path.join(root, 'characters', 'blob', 'manifest.json');
    writeFileSync(file, JSON.stringify({ ...manifest(), id: 'blob', license: 'MIT' }, null, 2));
    const report = freshness(root);
    assert.equal(report.ok, false);
    assert.deepEqual(report.invalid.map((check) => check.folder), ['blob']);
    assert.match(report.invalid[0].errors.join('\n'), /manifest\.license: must be "CC-BY-4\.0"/);
    assert.deepEqual(report.differences, []);
    assert.equal(report.advice, 'blob is not valid: fix the problems above, then run "npm run build" and commit the result. Generated files were not compared.');
    assert.doesNotMatch(report.advice, /remove/);
  });

  test('says so when two characters are not valid, or when characters/ holds a stray file', () => {
    const root = tempRepo();
    const characters = path.join(root, 'characters');
    writeFileSync(path.join(characters, 'blob', 'manifest.json'), '{');
    characterDir({ id: 'acorn', parent: characters, manifest: '{' });
    assert.match(freshness(root).advice, /^acorn, blob are not valid: /);

    const stray = tempRepo();
    writeAll(stray);
    writeFileSync(path.join(stray, 'characters', 'notes.txt'), 'x');
    const report = freshness(stray);
    assert.deepEqual([report.ok, report.differences], [false, []]);
    assert.match(report.advice, /^characters\/ is not in order: /);
  });
});
