// What is reviewed is what runs: nothing the app's sanitizer would strip may pass validation.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { parseSvg, sanitizeTree, validateCharacter } from '../lib/pkc.mjs';
import { checkRepoSvg } from '../lib/repo-rules.mjs';
import { descendants, serialize } from '../lib/xml.mjs';
import { CASES, SVG, add, manifest } from './fixtures.mjs';

const NOT_ALLOWED = /is not allowed|nested <svg> elements are not allowed/;

describe('sanitizer equivalence', () => {
  for (const c of CASES) {
    const root = typeof c.svg === 'string' ? parseSvg(c.svg) : null;
    if (!root) continue;
    test(`${c.name}: the sanitizer and the validator agree`, () => {
      const before = serialize(root);
      const stripped = sanitizeTree(root);
      const problems = validateCharacter(c.svg, c.manifest);
      const forbidden = problems.filter((p) => NOT_ALLOWED.test(p));
      // The fixture says what to expect…
      assert.equal(stripped.length > 0, c.stripped === true, `sanitizer removed: ${stripped.join(', ') || 'nothing'}`);
      // …the validator reports forbidden content exactly when the sanitizer strips something…
      assert.equal(forbidden.length > 0, stripped.length > 0);
      // …and the repository's own check says so in one line.
      assert.equal(checkRepoSvg(c.svg).some((p) => p.includes("the app's sanitizer would strip")), stripped.length > 0);
      // A file that needs no cleaning comes out of the sanitizer exactly as it went in.
      if (stripped.length === 0) assert.equal(serialize(root), before);
    });
  }

  test('a sanitized file has nothing forbidden left', () => {
    for (const c of CASES.filter((c) => c.stripped)) {
      const root = parseSvg(c.svg);
      sanitizeTree(root);
      assert.deepEqual(sanitizeTree(root), [], c.name);
      const text = serialize(root);
      assert.doesNotMatch(text, /<script|<foreignObject|<style|<image|<text|<animate|<set|<a |onclick|onload|ONLOAD|javascript:|image-set|example\.com|xml:base/, c.name);
    }
  });

  test('removes a forbidden element with everything inside it, once', () => {
    const root = parseSvg(add('<foreignObject><g onclick="x()"><script/></g></foreignObject>'));
    assert.deepEqual(sanitizeTree(root), ['element <foreignObject>']);
    assert.equal(descendants(root).some((el) => el.localName === 'foreignObject' || el.localName === 'script'), false);
  });

  test('strips unsafe attributes and keeps the element', () => {
    const root = parseSvg(add('<circle id="keep" r="3" onclick="x()" fill="url(https://example.com/a)" stroke="#112233"/>'));
    assert.deepEqual(sanitizeTree(root), ['attribute onclick on <circle>', 'attribute fill on <circle>']);
    const circle = descendants(root).find((el) => el.attributes.some((a) => a.name === 'id' && a.value === 'keep'));
    assert.deepEqual(circle.attributes.map((a) => a.name), ['id', 'r', 'stroke']);
  });

  test('leaves the reference character untouched', () => {
    const root = parseSvg(SVG);
    const before = serialize(root);
    assert.deepEqual(sanitizeTree(root), []);
    assert.equal(serialize(root), before);
    assert.deepEqual(validateCharacter(SVG, manifest()), []);
  });
});
