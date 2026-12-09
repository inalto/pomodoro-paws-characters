// The commands, run as a contributor would run them, and what they print.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { describe, test } from 'node:test';
import { annotation, printable } from '../lib/cli.mjs';
import { REPO_ROOT } from '../lib/generate.mjs';
import { add, manifest } from './fixtures.mjs';
import { characterDir } from './helpers.mjs';

const char = (code) => String.fromCodePoint(code);

function run(script, args = [], env = {}) {
  const result = spawnSync(process.execPath, [path.join(REPO_ROOT, 'tools', script), ...args], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    env: { ...process.env, GITHUB_ACTIONS: '', ...env },
  });
  return { status: result.status, out: result.stdout + result.stderr };
}

describe('printable', () => {
  test('leaves ordinary text alone', () => {
    assert.equal(printable('svg: attribute onclick on <circle id="x"> is not allowed'), 'svg: attribute onclick on <circle id="x"> is not allowed');
    assert.equal(printable('Riccio è qui ✓'), 'Riccio è qui ✓');
  });
  test('shows control characters instead of sending them to the terminal', () => {
    assert.equal(printable(`a${char(0x1b)}[31mb`), 'a\\u001b[31mb');
    assert.equal(printable('a\nb\rc\td'), 'a\\u000ab\\u000dc\\u0009d');
    assert.equal(printable(`a${char(0x2028)}b${char(0x85)}c`), 'a\\u2028b\\u0085c');
  });
  test('cuts very long text', () => {
    assert.equal(printable('x'.repeat(5000)).length, 603);
  });
});

describe('annotation', () => {
  test('is one GitHub Actions command, whatever the message holds', () => {
    const line = annotation('characters/blob/character.svg', 'svg: data-pk-anim="x\n::error::forged" 100% wrong');
    assert.equal(line, '::error file=characters/blob/character.svg::svg: data-pk-anim="x\\u000a::error::forged" 100%25 wrong');
    assert.equal(line.split('\n').length, 1);
  });
  test('escapes the file property', () => {
    assert.equal(annotation('a:b,c', 'm'), '::error file=a%3Ab%2Cc::m');
  });
});

describe('npm run validate', () => {
  test('accepts every character of the repository', () => {
    const { status, out } = run('validate.mjs');
    assert.equal(status, 0, out);
    assert.match(out, /ok {4}_template/);
    assert.match(out, /\d+ characters valid\./);
  });

  test('checks one character by id', () => {
    const { status, out } = run('validate.mjs', ['hedgehog']);
    assert.equal(status, 0, out);
    assert.match(out, /ok {4}hedgehog\n\n1 character valid\./);
  });

  test('fails for an id that is not there', () => {
    const { status, out } = run('validate.mjs', ['no-such-character']);
    assert.equal(status, 1);
    assert.match(out, /FAIL {2}no-such-character/);
    assert.match(out, /does not exist or is not a folder/);
  });

  test('rejects a bad character in any folder, with one line per problem', () => {
    const dir = characterDir({
      id: 'bad-one',
      svg: add('<script>alert(1)</script><circle r="3" onclick="steal()" fill="url(https://example.com/x.svg#a)"/>'),
      manifest: { ...manifest(), id: 'bad-one', license: 'MIT', author: '' },
      extra: { 'notes.txt': 'x' },
    });
    const { status, out } = run('validate.mjs', [dir]);
    assert.equal(status, 1);
    assert.match(out, /FAIL {2}bad-one {2}\(7 problems\)/);
    for (const line of [
      '- folder: unexpected "notes.txt": a character is exactly two files, character.svg and manifest.json',
      '- manifest.author: required',
      '- svg: element <script> is not allowed',
      '- svg: attribute onclick on <circle> is not allowed (event handler or external reference)',
      '- svg: attribute fill on <circle> is not allowed (event handler or external reference)',
      '- manifest.license: must be "CC-BY-4.0"',
      "- svg: the app's sanitizer would strip 3 thing(s) from this file",
    ]) {
      assert.ok(out.includes(line), `missing: ${line}\n${out}`);
    }
    assert.match(out, /1 of 1 not valid\. The rules are in CONTRIBUTING\.md\./);
  });

  test('prints what a hostile file says without obeying it', () => {
    // A line break and a C1 control (NEL): both are legal in XML, and both would break a log line.
    const dir = characterDir({ id: 'sneaky', svg: add('<g data-pk-anim="x&#10;::error::forged&#133;"/>'), manifest: { ...manifest(), id: 'sneaky' } });
    const { status, out } = run('validate.mjs', [dir], { GITHUB_ACTIONS: 'true' });
    assert.equal(status, 1);
    assert.doesNotMatch(out, /\n::error::forged/);
    assert.ok(!out.includes(char(0x85)));
    assert.match(out, /::error file=[^\n]*sneaky\/character\.svg::svg: data-pk-anim="x\\u000a::error::forged\\u0085" must be one of/);
  });
});

describe('npm run check', () => {
  test('finds the committed bundles, previews and galleries up to date', () => {
    const { status, out } = run('check.mjs');
    assert.equal(status, 0, out);
    assert.match(out, /Generated files are up to date/);
  });
});

describe('npm run new', () => {
  test('explains itself and refuses a taken id without creating anything', () => {
    assert.match(run('new.mjs', ['--help']).out, /Usage: npm run new -- <id>/);
    const taken = run('new.mjs', ['cat']);
    assert.equal(taken.status, 1);
    assert.match(taken.out, /taken by a character that ships with the app/);
    const none = run('new.mjs');
    assert.equal(none.status, 1);
    assert.match(none.out, /Usage/);
  });

  // Reported: the command printed in the documents, with a placeholder as the author, created a
  // character that failed "npm run validate" with these very words.
  test('refuses a placeholder author in the words of the validator, without creating anything', () => {
    for (const author of ['Your name', 'Il tuo nome']) {
      const result = run('new.mjs', ['zz-test-placeholder', '--author', author]);
      assert.equal(result.status, 1, result.out);
      assert.match(result.out, /author: put the name you want to be credited with \(CC BY 4\.0 needs one; a nickname is fine\)/);
      assert.equal(existsSync(path.join(REPO_ROOT, 'characters', 'zz-test-placeholder')), false);
    }
    assert.match(run('new.mjs', ['zz-test-placeholder', '--author', 'Ada Verdi', '--lang', 'fr']).out, /lang must be "it" or "en"/);
    assert.equal(existsSync(path.join(REPO_ROOT, 'characters', 'zz-test-placeholder')), false);
  });
});
