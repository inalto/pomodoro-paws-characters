// Static rendering and previews (lib/render.mjs, lib/preview.mjs).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { shade } from '../lib/palette.mjs';
import { alternatePalettes, renderPortrait, renderSheet } from '../lib/preview.mjs';
import { renderCell, renderLook } from '../lib/render.mjs';
import { descendants, getAttribute, parseXml } from '../lib/xml.mjs';
import { SVG, add, manifest, swap } from './fixtures.mjs';

const inner = (look, svg = SVG, m = manifest()) => renderLook(svg, m, look).inner;

describe('renderLook', () => {
  test('shows the idle state and the default variants when asked for nothing', () => {
    const out = inner({});
    assert.match(out, /cx="80"/); // open eyes
    assert.doesNotMatch(out, /M70 100 H90/); // break
    assert.doesNotMatch(out, /M70 80 L90 84/); // focus
    assert.doesNotMatch(out, /M10 10 L20 20/); // done
    assert.doesNotMatch(out, /<rect/); // the cap
  });

  test('shows the parts of a state and hides the others', () => {
    const out = inner({ state: 'break' });
    assert.match(out, /M70 100 H90/);
    assert.doesNotMatch(out, /cx="80"/);
    assert.match(inner({ state: 'done' }), /M10 10 L20 20/);
    assert.match(inner({ state: 'focus' }), /M70 80 L90 84/);
  });

  test('treats an unknown state as idle', () => {
    assert.equal(inner({ state: 'party' }), inner({}));
  });

  test('shows the chosen variant, or the default for an unknown one', () => {
    assert.match(inner({ variants: { hat: 'cap' } }), /<rect/);
    assert.equal(inner({ variants: { hat: 'crown' } }), inner({}));
    assert.equal(inner({ variants: { scarf: 'red' } }), inner({}));
  });

  test('paints slots with the default colors and their derived shades', () => {
    const out = inner({});
    assert.match(out, /fill="#88ccaa"/);
    assert.match(out, new RegExp(`stroke="${shade('#88ccaa', 'dark')}"`));
    assert.doesNotMatch(out, /#559977/); // the file's own approximation of body-dark is replaced
  });

  test('paints slots with the chosen colors', () => {
    const out = inner({ colors: { body: '#224466' } });
    assert.match(out, /fill="#224466"/);
    assert.match(out, new RegExp(`stroke="${shade('#224466', 'dark')}"`));
    assert.doesNotMatch(out, /#88ccaa/);
  });

  test('ignores colors that are not hex, and slots the manifest does not have', () => {
    assert.equal(inner({ colors: { body: 'red', nose: '#000000' } }), inner({}));
  });

  test('replaces a color written in an inline style, which would otherwise win', () => {
    const svg = swap('fill="#88ccaa" stroke="#559977"', 'style="fill:#88ccaa;stroke:#559977;stroke-width:4"');
    const out = inner({ colors: { body: '#224466' } }, svg);
    assert.match(out, /style="stroke-width:4"/);
    assert.match(out, /fill="#224466"/);
    assert.doesNotMatch(out, /#88ccaa|#559977/);
  });

  test('paints gradient stops through stop-color', () => {
    const svg = add('<defs><linearGradient id="g"><stop offset="0" stop-color="#88ccaa" data-pk-fill="body-light"/></linearGradient></defs><circle r="3" fill="url(#g)"/>');
    assert.match(inner({}, svg), new RegExp(`<stop offset="0" stop-color="${shade('#88ccaa', 'light')}"/>`));
  });

  test('drops the hooks, titles and anything the sanitizer strips', () => {
    const svg = add('<title>Blob</title><desc>x</desc><script>alert(1)</script><circle r="2" onclick="x()"/>');
    const out = inner({}, svg);
    assert.doesNotMatch(out, /data-pk|<title|<desc|script|onclick/);
  });

  test('prefixes ids and the references to them', () => {
    const svg = add('<defs><clipPath id="c"><circle r="70"/></clipPath><circle id="dot" r="2"/></defs><g clip-path="url(#c)"><use href="#dot"/></g>');
    const out = inner({ idPrefix: 'p1-' }, svg);
    assert.match(out, /<clipPath id="p1-c">/);
    assert.match(out, /clip-path="url\(#p1-c\)"/);
    assert.match(out, /<use href="#p1-dot"\/>/);
    assert.doesNotMatch(out, /id="c"|#dot"/);
  });

  test('keeps a hidden part that something visible borrows from', () => {
    const svg = add('<g data-pk-state="done" display="none"><circle id="star" r="2"/><rect width="1" height="1"/></g><use href="#star"/>');
    const out = inner({}, svg);
    assert.match(out, /<g display="none"><circle id="star" r="2"\/>/);
    // …while hidden parts nobody points at are left out altogether.
    assert.doesNotMatch(inner({}), /display="none"/);
  });

  test('carries the presentation attributes of the root, not its identity', () => {
    const svg = swap('data-pk="1"', 'data-pk="1" id="me" width="64" height="64" fill="none" stroke-linecap="round"');
    assert.equal(renderLook(svg, manifest(), {}).rootAttributes, 'fill="none" stroke-linecap="round"');
  });

  test('returns null for something that is not an SVG', () => {
    assert.equal(renderLook('<html/>', manifest(), {}), null);
    assert.equal(renderCell('nope', manifest(), { x: 0, y: 0, size: 10 }), '');
  });

  test('renderCell places the look in a nested svg', () => {
    const cell = renderCell(SVG, manifest(), { x: 10, y: 20, size: 64 });
    assert.match(cell, /^<svg x="10" y="20" width="64" height="64" viewBox="0 0 200 200" overflow="visible" >/);
  });
});

describe('previews', () => {
  const allElements = (text) => {
    const { root } = parseXml(text);
    return [root, ...descendants(root)];
  };

  test('the portrait is a standalone, well-formed SVG of the default look', () => {
    const text = renderPortrait(SVG, { ...manifest(), name: 'Blob & <Co>' });
    const [root] = allElements(text);
    assert.equal(root.namespaceURI, 'http://www.w3.org/2000/svg');
    assert.equal(getAttribute(root, 'viewBox'), '0 0 200 200');
    assert.equal(getAttribute(root, 'aria-label'), 'Blob & <Co>');
    assert.ok(text.endsWith('</svg>\n'));
  });

  test('the sheet is well-formed, shows every state and option, and repeats no id', () => {
    const svg = add('<defs><clipPath id="c"><circle r="70"/></clipPath></defs><g clip-path="url(#c)"><circle r="3" fill="#000000"/></g>');
    const text = renderSheet(svg, manifest());
    const elements = allElements(text);
    const ids = elements.map((el) => getAttribute(el, 'id')).filter((id) => id !== null);
    assert.ok(ids.length > 10);
    assert.equal(new Set(ids).size, ids.length);
    const labels = elements.filter((el) => el.localName === 'text').map((el) => el.text);
    for (const label of ['Blob', 'Default', 'States', 'idle', 'focus', 'break', 'done', 'Cappello (hat)', 'none (default)', 'cap', 'Other colors', '64 px']) {
      assert.ok(labels.includes(label), `${label} is missing from: ${labels.join(' | ')}`);
    }
  });

  test('previews contain nothing active, whatever the manifest says', () => {
    const hostile = { ...manifest(), name: '"><script>alert(1)</script>', author: '<a href="https://example.com">x</a>' };
    for (const text of [renderSheet(SVG, hostile), renderPortrait(SVG, hostile)]) {
      const names = new Set(allElements(text).map((el) => el.localName));
      assert.ok(!names.has('script') && !names.has('a'), [...names].join(' '));
    }
  });

  test('are the same every time', () => {
    assert.equal(renderSheet(SVG, manifest()), renderSheet(SVG, manifest()));
    assert.equal(renderPortrait(SVG, manifest()), renderPortrait(SVG, manifest()));
  });

  test('alternate palettes come from the presets, or are invented when there are none', () => {
    const m = manifest();
    m.colors[0].presets = ['#88ccaa', '#ffaa88', '#112233'];
    assert.deepEqual(alternatePalettes(m), [{ body: '#ffaa88' }, { body: '#112233' }]);
    delete m.colors[0].presets;
    const [first, last] = alternatePalettes(m);
    assert.match(first.body, /^#[0-9a-f]{6}$/);
    assert.match(last.body, /^#[0-9a-f]{6}$/);
    assert.notEqual(first.body, '#88ccaa');
    assert.notEqual(last.body, first.body);
  });
});
