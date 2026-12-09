// What the preview sheet must let a reviewer check without the app: the eyes at the limit of
// their range, a blink, the non-default shapes together, and the colours of props and of
// non-default shapes (lib/render.mjs, lib/preview.mjs). And the page of "npm run play".
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { describe, test } from 'node:test';
import { ENGINE_CSS } from '../lib/engine-css.mjs';
import { REPO_ROOT } from '../lib/generate.mjs';
import { paletteColors } from '../lib/palette.mjs';
import { EXTREME_COLORS, playData, prepareForPlay, renderPlayPage, scriptJson } from '../lib/play.mjs';
import { EYE_CELLS, alternatePalettes, combinations, renderSheet } from '../lib/preview.mjs';
import { BLINK_SCALE, eyesViewBox, renderCell, renderLook } from '../lib/render.mjs';
import { parseXml } from '../lib/xml.mjs';
import { SVG, add, manifest, swap } from './fixtures.mjs';

const inner = (look, svg = SVG, m = manifest()) => renderLook(svg, m, look).inner;

/** A character with three variant groups and a slot used only by a prop and by a non-default shape. */
const RICH_SVG = add(
  '<g data-pk-variant-group="tail" data-pk-variant="short"/>' +
    '<g data-pk-variant-group="tail" data-pk-variant="long" display="none"><rect x="1" y="1" width="2" height="2" fill="#aa0000" data-pk-fill="accent"/></g>' +
    '<g data-pk-variant-group="tail" data-pk-variant="curly" display="none"><rect x="5" y="1" width="2" height="2" fill="#222222"/></g>' +
    '<g data-pk-variant-group="ears" data-pk-variant="round"/>' +
    '<g data-pk-variant-group="ears" data-pk-variant="pointed" display="none"><rect x="9" y="1" width="2" height="2" fill="#222222"/></g>' +
    '<rect data-pk-state="focus" display="none" x="1" y="9" width="4" height="4" fill="#aa0000" data-pk-fill="accent"/>',
);
function richManifest() {
  const m = manifest();
  m.colors.push({ slot: 'accent', label: 'Oggetto', default: '#aa0000', presets: ['#aa0000', '#00aa00', '#0000aa'] });
  const group = (id, label, options) => ({ group: id, label, default: options[0], options: options.map((o) => ({ id: o, label: o })) });
  m.variants.push(group('tail', 'Coda', ['short', 'long', 'curly']), group('ears', 'Orecchie', ['round', 'pointed']));
  return m;
}

describe('the eyes in a still picture', () => {
  test('a gaze moves every pupil by its own range, as the engine does', () => {
    // The first eye has a range of 4, the second of 4 across and 5 up and down.
    assert.match(inner({ gaze: { x: 1, y: 0 } }), /<circle cx="80" cy="100" r="5" fill="#222222" transform="translate\(4 0\)"\/>/);
    const down = inner({ gaze: { x: 0, y: 1 } });
    assert.match(down, /cx="80"[^>]*transform="translate\(0 4\)"/);
    assert.match(down, /cx="120"[^>]*transform="translate\(0 5\)"/);
    const corner = inner({ gaze: { x: -Math.SQRT1_2, y: -Math.SQRT1_2 } });
    assert.match(corner, /cx="80"[^>]*transform="translate\(-2\.83 -2\.83\)"/);
    assert.match(corner, /cx="120"[^>]*transform="translate\(-2\.83 -3\.54\)"/);
  });

  test('an eye without data-pk-eye-range uses the default of 4', () => {
    const svg = swap(' data-pk-eye-range="4 5"', '');
    assert.match(inner({ gaze: { x: 0, y: -1 } }, svg), /cx="120"[^>]*transform="translate\(0 -4\)"/);
  });

  test('no gaze, or a gaze at rest, leaves the pupils alone', () => {
    assert.doesNotMatch(inner({}), /transform=/);
    assert.doesNotMatch(inner({ gaze: { x: 0, y: 0 } }), /transform=/);
    assert.doesNotMatch(inner({ gaze: { x: Number.NaN, y: 1 } }), /transform=/);
  });

  test('a blink squashes the blinking parts around their own middle, and nothing else', () => {
    const svg = swap('<g data-pk-eye="1" data-pk-eye-range="4">', '<g data-pk-eye="1" data-pk-eye-range="4" data-pk-blink="1" style="opacity:1">');
    assert.equal(BLINK_SCALE, 0.12);
    const blinking = inner({ blink: true }, svg);
    assert.equal(blinking.match(/transform:scaleY\(0\.12\)/g).length, 1);
    assert.match(blinking, /style="opacity:1;transform-box:fill-box;transform-origin:50% 50%;transform:scaleY\(0\.12\)"/);
    assert.doesNotMatch(inner({}, svg), /scaleY/);
  });

  test('the close-up is a square around the pupils that are visible when idle', () => {
    assert.equal(eyesViewBox(SVG), '52 52 96 96'); // pupils at (80,100) and (120,100): 40 apart, plus the margin
    assert.equal(eyesViewBox(swap('cx="120" cy="100"', 'cx="190" cy="100"')), '52 17 166 166');
    const hidden = add('<g data-pk-state="break" display="none"><g data-pk-eye="1"><circle cx="10" cy="10" r="2" fill="#222222" data-pk-pupil="1"/></g></g>');
    assert.equal(eyesViewBox(hidden), '52 52 96 96');
  });

  test('there is no close-up when the pupils cannot be located from plain attributes', () => {
    assert.equal(eyesViewBox(SVG.replaceAll('<circle cx="80" cy="100" r="5" fill="#222222" data-pk-pupil="1"/>', '<path d="M80 100h1" stroke="#222222" data-pk-pupil="1"/>')), null);
    assert.equal(eyesViewBox(swap('<g data-pk-state="idle focus done">', '<g data-pk-state="idle focus done" transform="translate(5 0)">')), null);
    assert.equal(eyesViewBox('not an svg'), null);
  });

  test('a close-up cell is clipped, a whole cell is not', () => {
    assert.match(renderCell(SVG, manifest(), { x: 0, y: 0, size: 50, viewBox: '52 52 96 96' }), /^<svg x="0" y="0" width="50" height="50" viewBox="52 52 96 96" overflow="hidden"/);
    assert.match(renderCell(SVG, manifest(), { x: 0, y: 0, size: 50 }), /viewBox="0 0 200 200" overflow="visible"/);
  });
});

describe('combinations', () => {
  test('put the non-default options of every group together, each at least once', () => {
    assert.deepEqual(combinations(richManifest()), [
      { variants: { hat: 'cap', tail: 'long', ears: 'pointed' }, caption: 'cap + long + pointed' },
      { variants: { hat: 'cap', tail: 'curly', ears: 'pointed' }, caption: 'cap + curly + pointed' },
    ]);
  });
  test('one group gives its non-default options, no group gives nothing', () => {
    assert.deepEqual(combinations(manifest()), [{ variants: { hat: 'cap' }, caption: 'cap' }]);
    assert.deepEqual(combinations({ ...manifest(), variants: [] }), []);
  });
});

describe('the preview sheet', () => {
  const headings = (sheet) => [...sheet.matchAll(/<text [^>]*font-weight="600"[^>]*>([^<]*)<\/text>/g)].map((m) => m[1]);

  test('has a row for everything the quality bar asks about', () => {
    const sheet = renderSheet(RICH_SVG, richManifest());
    assert.doesNotThrow(() => parseXml(sheet));
    assert.deepEqual(headings(sheet), [
      'Default',
      'States',
      'Cappello (hat)',
      'Coda (tail)',
      'Orecchie (ears)',
      'Combinations',
      'Other colors',
      'Other colors: states',
      'Other colors: shapes',
      'Eyes',
    ]);
    for (const cell of EYE_CELLS) assert.ok(sheet.includes(`>${cell.caption}</text>`), cell.caption);
    assert.ok(sheet.includes('>cap + long + pointed</text>'));
    assert.equal(new Set([...sheet.matchAll(/ id="([^"]+)"/g)].map((m) => m[1])).size, [...sheet.matchAll(/ id="([^"]+)"/g)].length);
  });

  test('shows the sizes the app uses, and says which', () => {
    const sheet = renderSheet(SVG, manifest());
    for (const caption of ['220 px, light background', '220 px, dark background', '88 px', '64 px', '48 px']) assert.ok(sheet.includes(`>${caption}</text>`), caption);
    assert.match(sheet, /<svg x="30" y="108" width="220" height="220" viewBox="0 0 200 200"/);
  });

  // Reported: a slot used only by props and by non-default shapes was never shown recoloured.
  test('shows a slot used only by a prop and by a non-default shape in another color', () => {
    const m = richManifest();
    const [first, last] = alternatePalettes(m);
    assert.deepEqual([first.accent, last.accent], ['#00aa00', '#0000aa']);
    const sheet = renderSheet(RICH_SVG, m);
    // The focus prop, in the "Other colors: states" row.
    assert.ok(sheet.includes('<rect x="1" y="9" width="4" height="4" fill="#0000aa"/>'));
    // The long tail, in the "Other colors: shapes" row.
    assert.ok(sheet.includes('<rect x="1" y="1" width="2" height="2" fill="#00aa00"/>'));
    // And both in their default colour, in "States" and in the tail's own row.
    assert.ok(sheet.includes('<rect x="1" y="9" width="4" height="4" fill="#aa0000"/>'));
  });

  test('shows the pupils at the limit of their range, in a close-up, and a blink', () => {
    const svg = swap('<g data-pk-eye="1" data-pk-eye-range="4">', '<g data-pk-eye="1" data-pk-eye-range="4" data-pk-blink="1">');
    const sheet = renderSheet(svg, manifest());
    assert.equal(sheet.match(/viewBox="52 52 96 96" overflow="hidden"/g).length, EYE_CELLS.length);
    for (const move of ['translate(-4 0)', 'translate(4 0)', 'translate(0 -4)', 'translate(0 5)', 'translate(2.83 3.54)']) assert.ok(sheet.includes(`transform="${move}"`), move);
    assert.equal(sheet.match(/scaleY\(0\.12\)/g).length, 1);
  });

  test('skips the rows a character has nothing for, and cuts a caption that would not fit', () => {
    const plain = renderSheet(SVG.replace(/<g data-pk-variant-group[^\n]*\n/g, ''), { ...manifest(), variants: [] });
    assert.deepEqual(headings(plain), ['Default', 'States', 'Other colors', 'Other colors: states', 'Eyes']);
    assert.deepEqual(headings(renderSheet(SVG, manifest())), ['Default', 'States', 'Cappello (hat)', 'Other colors', 'Other colors: states', 'Other colors: shapes', 'Eyes']);
    const long = richManifest();
    long.variants[1].options[1].id = 'a-very-long-option-name-indeed';
    const svg = RICH_SVG.replace('data-pk-variant="long"', 'data-pk-variant="a-very-long-option-name-indeed"');
    assert.match(renderSheet(svg, long), />cap \+ a-very-long-option-n[^<]*…<\/text>/);
  });

  test('speaks one English: "colors", like the messages of the validator', () => {
    const sheet = renderSheet(RICH_SVG, richManifest());
    const words = [...sheet.matchAll(/<text [^>]*>([^<]*)<\/text>/g)].map((m) => m[1]).join(' ');
    assert.doesNotMatch(words, /colour/i);
    assert.match(words, /Other colors/);
  });
});

describe('npm run play', () => {
  test('prepares the character as the engine does', () => {
    const svg = add('<g data-pk-anim="wag" data-pk-origin="10 20" data-pk-speed="2" data-pk-phase="0.5"><rect x="1" y="1" width="2" height="2" fill="#222222"/></g><title>x</title>');
    const prepared = prepareForPlay(svg);
    assert.match(prepared, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 200 200" data-pk="1" class="pk-root" aria-hidden="true" data-pk-motion="full" data-pk-current-state="idle">/);
    assert.match(prepared, /style="fill:var\(--pk-body, #88ccaa\);stroke:var\(--pk-body-dark, #559977\)"/);
    assert.match(prepared, /data-pk-eye-range="4 5" data-play-range="4 5"/);
    assert.match(prepared, /style="transform-box:view-box;transform-origin:10px 20px;--pk-speed:2;--pk-phase:0\.5"/);
    assert.doesNotMatch(prepared, /<title/);
    assert.equal(prepareForPlay('nope'), null);
  });

  test('works out every color choice: the default, the presets and two extremes', () => {
    const data = playData(manifest());
    assert.deepEqual(data.colors[0].choices.map((c) => c.hex), ['#88ccaa', '#ffaa88', ...EXTREME_COLORS]);
    const shades = paletteColors({ body: '#ffaa88' });
    assert.deepEqual(data.colors[0].choices[1].vars, {
      '--pk-body': '#ffaa88',
      '--pk-body-dark': shades['body-dark'],
      '--pk-body-light': shades['body-light'],
      '--pk-body-ink': shades['body-ink'],
    });
    assert.deepEqual(data.variants, [{ group: 'hat', label: 'Cappello', fallback: 'none', options: [{ id: 'none', label: 'Nessuno' }, { id: 'cap', label: 'Berretto' }] }]);
  });

  test('the page is one file with the engine\'s stylesheet and nothing from the network', () => {
    const page = renderPlayPage(SVG, manifest());
    assert.ok(page.startsWith('<!DOCTYPE html>'));
    assert.ok(page.includes(ENGINE_CSS));
    const withoutNamespace = page.replaceAll('http://www.w3.org/2000/svg', '');
    assert.doesNotMatch(withoutNamespace, /https?:|\/\/[a-z]|<link|<img|<iframe|\bsrc=|@import|\bfetch\(|XMLHttpRequest|\bimport\(/i);
    assert.equal(page.match(/<script/g).length, 2);
    assert.equal(renderPlayPage('nope', manifest()), null);
  });

  test('text from a manifest cannot leave its place in the page', () => {
    const hostile = { ...manifest(), name: '</script><script>alert(1)</script>', author: '<img src=x onerror=alert(1)>&' };
    hostile.colors[0].label = ' </ScRiPt>';
    const page = renderPlayPage(SVG, hostile);
    assert.equal(page.match(/<script/gi).length, 2);
    assert.equal(page.match(/<\/script>/gi).length, 2);
    assert.doesNotMatch(page, /<img/);
    assert.ok(page.includes('<h1>&lt;/script&gt;&lt;script&gt;alert(1)&lt;/script&gt;</h1>'));
    const json = /<script type="application\/json" id="play-data">([^<]*)<\/script>/.exec(page)[1];
    assert.equal(JSON.parse(json).name, hostile.name);
    assert.equal(JSON.parse(json).colors[0].label, hostile.colors[0].label);
    assert.equal(scriptJson('<>&'), '"\\u003c\\u003e\\u0026"');
  });

  test('the script of the page is valid JavaScript', () => {
    const page = renderPlayPage(SVG, manifest());
    const script = /<script>([\s\S]*)<\/script>/.exec(page)[1];
    assert.doesNotThrow(() => new Function(script));
  });

  test('the command explains itself and refuses what is not a character', () => {
    const run = (args) => {
      const result = spawnSync(process.execPath, [path.join(REPO_ROOT, 'tools', 'play.mjs'), ...args], { cwd: REPO_ROOT, encoding: 'utf8', env: { ...process.env, GITHUB_ACTIONS: '' } });
      return { status: result.status, out: result.stdout + result.stderr };
    };
    assert.match(run(['--help']).out, /Usage: npm run play -- <id/);
    assert.equal(run([]).status, 1);
    const missing = run(['no-such-character']);
    assert.equal(missing.status, 1);
    assert.match(missing.out, /is not valid yet: fix the problems above/);
  });
});
