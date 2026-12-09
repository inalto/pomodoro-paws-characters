// PKC v1: the port of the app's validator (lib/pkc.mjs), one fixture per rule.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { PKC_ALLOWED_ELEMENTS, isUnsafeAttribute, parseEyeRange, parseOrigin, parseSvg, validateCharacter } from '../lib/pkc.mjs';
import { getAttribute } from '../lib/xml.mjs';
import { CASES, SVG, manifest } from './fixtures.mjs';

describe('validateCharacter', () => {
  for (const c of CASES) {
    test(c.expect === null ? `accepts ${c.name}` : `rejects ${c.name}`, () => {
      const problems = validateCharacter(c.svg, c.manifest);
      if (c.expect === null) assert.deepEqual(problems, []);
      else assert.match(problems.join('\n'), c.expect);
    });
  }

  test('reports every problem, not only the first', () => {
    const svg = SVG.replace(' data-pk="1"', '').replace('</svg>', '<script/><g data-pk-anim="spin"/></svg>');
    const problems = validateCharacter(svg, { ...manifest(), kind: 'robot' });
    assert.equal(problems.length, 4);
  });

  test('stops at the first problem that makes the rest meaningless', () => {
    assert.deepEqual(validateCharacter('', manifest()), ['svg: file is empty']);
    assert.deepEqual(validateCharacter('<svg', manifest()), ['svg: not a well-formed SVG document with an <svg> root']);
  });

  test('describes elements by their PKC attributes and id', () => {
    const svg = SVG.replace('</svg>', '<g id="tail" data-pk-anim="wag" data-pk-blink="1"/></svg>');
    assert.match(validateCharacter(svg, manifest()).join('\n'), /<g id="tail" data-pk-anim="wag" data-pk-blink="1"> can be only one of/);
  });
});

describe('the small parsers', () => {
  test('parseSvg keeps names, namespaces and attribute order', () => {
    const root = parseSvg(SVG);
    assert.equal(root.localName, 'svg');
    assert.deepEqual(root.attributes.map((a) => a.name), ['xmlns', 'viewBox', 'data-pk']);
    assert.equal(getAttribute(root, 'viewBox'), '0 0 200 200');
    assert.equal(getAttribute(root, 'nope'), null);
  });

  test('parseSvg normalizes white space in attribute values, as every XML parser does', () => {
    const root = parseSvg(SVG.replace('data-pk="1"', 'data-pk="1" class="a\n\tb"'));
    assert.equal(getAttribute(root, 'class'), 'a  b');
  });

  test('parseEyeRange', () => {
    assert.deepEqual(parseEyeRange(null), { rx: 4, ry: 4 });
    assert.deepEqual(parseEyeRange('3'), { rx: 3, ry: 3 });
    assert.deepEqual(parseEyeRange(' 3, 4.5 '), { rx: 3, ry: 4.5 });
    assert.equal(parseEyeRange('1 2 3'), null);
    assert.equal(parseEyeRange('-1'), null);
    assert.equal(parseEyeRange('wide'), null);
  });

  test('parseOrigin', () => {
    assert.deepEqual(parseOrigin('130 172'), { x: 130, y: 172 });
    assert.deepEqual(parseOrigin('130,172'), { x: 130, y: 172 });
    assert.equal(parseOrigin('130'), null);
    assert.equal(parseOrigin(null), null);
  });

  test('the allow-list is the one documented in the format', () => {
    assert.deepEqual(
      [...PKC_ALLOWED_ELEMENTS].sort(),
      ['circle', 'clipPath', 'defs', 'desc', 'ellipse', 'g', 'line', 'linearGradient', 'mask', 'path', 'polygon', 'polyline', 'radialGradient', 'rect', 'stop', 'svg', 'symbol', 'title', 'use'],
    );
  });
});

describe('isUnsafeAttribute', () => {
  const safe = [
    ['fill', '#ff0000'],
    ['fill', 'url(#gradient)'],
    ['clip-path', 'url(#clip)'],
    ['href', '#dot'],
    ['xlink:href', ' #dot'],
    ['transform', 'translate(4 4) rotate(-32 70 86) scale(1.5) matrix(1 0 0 1 0 0) skewX(3)'],
    ['style', 'fill:rgb(1,2,3);stroke:hsla(10,20%,30%,.5);opacity:calc(1 - .5)'],
    ['style', 'fill:var(--pk-body, #88ccaa)'],
    ['d', 'M0 0 L10 10'],
    ['data-pk-fill', 'body'],
    ['xmlns:xlink', 'http://www.w3.org/1999/xlink'],
  ];
  const unsafe = [
    ['onclick', ''],
    ['ONMOUSEOVER', 'x()'],
    ['xml:base', '#a'],
    ['href', 'a.svg'],
    ['href', ''],
    ['xlink:href', 'https://example.com/'],
    ['src', 'x.png'],
    ['fill', 'url(a.svg#g)'],
    ['fill', 'URL( "https://example.com/a.svg#g" )'],
    ['style', 'fill:url(#a);background:url(//example.com/a)'],
    ['style', 'fill:"red"'],
    ['style', '--x:1'],
    ['style', 'fill:red; --x:1'],
    ['filter', 'blur(2px)'],
    ['fill', 'image(a.png)'],
    ['fill', 'element(#a)'],
    ['whatever', 'vbscript:x'],
    ['whatever', 'DATA:text/html,x'],
    ['whatever', 'java\tscript:x'],
    ['whatever', '@import'],
  ];
  for (const [name, value] of safe) test(`allows ${name}="${value}"`, () => assert.equal(isUnsafeAttribute(name, value), false));
  for (const [name, value] of unsafe) test(`refuses ${name}=${JSON.stringify(value)}`, () => assert.equal(isUnsafeAttribute(name, value), true));
});
