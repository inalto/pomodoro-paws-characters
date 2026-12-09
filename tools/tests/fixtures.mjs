// Fixtures shared by the tests: one small valid character, and one broken copy of it for every
// rule of PKC v1. The parity test feeds the same cases to the app's own validator.
import assert from 'node:assert/strict';
import { PKC_MAX_BYTES, PKC_MAX_DRAWN_ELEMENTS } from '../lib/pkc.mjs';

/** A small character that is valid for PKC v1 and for this repository. */
export const SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" data-pk="1">
  <circle cx="100" cy="110" r="70" fill="#88ccaa" stroke="#559977" data-pk-fill="body" data-pk-stroke="body-dark"/>
  <g data-pk-variant-group="hat" data-pk-variant="none"/>
  <g data-pk-variant-group="hat" data-pk-variant="cap" display="none"><rect x="70" y="30" width="60" height="20" fill="#333333"/></g>
  <g data-pk-state="idle focus done">
    <g data-pk-eye="1" data-pk-eye-range="4"><circle cx="80" cy="100" r="5" fill="#222222" data-pk-pupil="1"/></g>
    <g data-pk-eye="1" data-pk-eye-range="4 5"><circle cx="120" cy="100" r="5" fill="#222222" data-pk-pupil="1"/></g>
  </g>
  <path data-pk-state="break" display="none" d="M70 100 H90 M110 100 H130" stroke="#222222"/>
  <path data-pk-state="focus" display="none" d="M70 80 L90 84" stroke="#222222"/>
  <path data-pk-state="done" display="none" d="M10 10 L20 20" stroke="#ffcc00"/>
</svg>`;

/** The manifest that goes with {@link SVG}. A fresh copy every time. */
export function manifest() {
  return {
    pkc: 1,
    id: 'blob',
    name: 'Blob',
    kind: 'animal',
    author: 'Ada Example',
    license: 'CC-BY-4.0',
    colors: [{ slot: 'body', label: 'Corpo', default: '#88ccaa', presets: ['#88ccaa', '#ffaa88'] }],
    variants: [
      {
        group: 'hat',
        label: 'Cappello',
        default: 'none',
        options: [
          { id: 'none', label: 'Nessuno' },
          { id: 'cap', label: 'Berretto' },
        ],
      },
    ],
  };
}

/** The SVG with one piece of text replaced; fails loudly when the piece is not there. */
export function swap(from, to, svg = SVG) {
  const out = svg.replace(from, to);
  assert.notEqual(out, svg, `fixture: nothing to replace for ${from}`);
  return out;
}

/** The SVG with something added just before the closing tag. */
export function add(snippet, svg = SVG) {
  return swap('</svg>', `${snippet}</svg>`, svg);
}

/** The manifest after an edit. */
export function edited(edit) {
  const m = manifest();
  return edit(m) ?? m;
}

const noEyes = SVG.replace(/<g data-pk-eye[\s\S]*?<\/g>/g, '');
const gradient = (stops, onGradient = '') =>
  add(`<defs><linearGradient id="g"${onGradient}>${stops}</linearGradient></defs><circle r="3" fill="url(#g)"/>`);

/**
 * @typedef {object} Case
 * @property {string} name
 * @property {string} svg
 * @property {unknown} manifest
 * @property {RegExp | null} expect a message the validator must give; `null` = the character is valid
 * @property {boolean} [stripped] the app's sanitizer would remove something from this file
 */

/** `levels` groups, each made of `fan` copies of the one before: fan^levels shapes from a few hundred bytes. */
export function useBomb(levels, fan) {
  let defs = '<defs><g id="b0"><path d="M0 0h1" stroke="#000000"/></g>';
  for (let i = 1; i <= levels; i++) defs += `<g id="b${i}">${`<use href="#b${i - 1}"/>`.repeat(fan)}</g>`;
  return `${defs}</defs><use href="#b${levels}"/>`;
}

const bigClip = `<clipPath id="c">${'<rect width="1" height="1"/>'.repeat(60)}</clipPath>${'<rect width="1" height="1" clip-path="url(#c)"/>'.repeat(60)}`;

/** @type {Case[]} */
export const CASES = [
  // --- valid -----------------------------------------------------------------------------
  { name: 'the reference fixture', svg: SVG, manifest: manifest(), expect: null },
  {
    name: 'slot variables, transforms and local references in styles',
    svg: add(
      '<defs><clipPath id="k"><circle r="9"/></clipPath></defs>' +
        '<g style="clip-path:url(#k)"><circle r="3" style="fill:var(--pk-body, #88ccaa);transform:translate(2px, 1px) rotate(4deg)"/></g>',
    ),
    manifest: manifest(),
    expect: null,
  },
  {
    name: 'same-document references',
    svg: add('<defs><clipPath id="c"><circle cx="100" cy="110" r="70"/></clipPath><circle id="dot" r="2"/></defs><g clip-path="url(#c)"><use href="#dot"/></g>'),
    manifest: manifest(),
    expect: null,
  },
  {
    name: 'a prefixed same-document reference',
    svg: add('<defs><circle id="dot" r="2"/></defs><use xmlns:xlink="http://www.w3.org/1999/xlink" xlink:href="#dot"/>'),
    manifest: manifest(),
    expect: null,
  },
  { name: 'a derived shade counts as a use of its slot', svg: swap(' fill="#88ccaa"', '').replace(' data-pk-fill="body"', ''), manifest: manifest(), expect: null },
  {
    name: 'the standalone color in an inline style, as Inkscape writes it',
    svg: swap('fill="#88ccaa" stroke="#559977"', 'style="fill:#88ccaa;stroke:#559977;stroke-width:4"'),
    manifest: manifest(),
    expect: null,
  },
  {
    name: 'a slot on gradient stops',
    svg: gradient('<stop offset="0" stop-color="#88ccaa" data-pk-fill="body"/><stop offset="1" style="stop-color:#559977" data-pk-fill="body-dark"/>'),
    manifest: manifest(),
    expect: null,
  },
  {
    name: 'a slot used only on a stop',
    svg: gradient('<stop offset="0" stop-color="#88ccaa" data-pk-fill="body"/>').replace(' data-pk-fill="body" data-pk-stroke="body-dark"/>', '/>'),
    manifest: manifest(),
    expect: null,
  },
  { name: 'style="display:none" as hidden', svg: swap('data-pk-variant="cap" display="none"', 'data-pk-variant="cap" style="display:none"'), manifest: manifest(), expect: null },
  { name: 'an eye without a range', svg: swap(' data-pk-eye-range="4"', ''), manifest: manifest(), expect: null },
  ...['breathe', 'sway', 'bob', 'wag', 'float', 'wiggle'].map((anim) => ({
    name: `the ${anim} animation with origin, speed and phase`,
    svg: add(`<g data-pk-anim="${anim}" data-pk-origin="100 180" data-pk-speed="1.5" data-pk-phase="0.5"/>`),
    manifest: manifest(),
    expect: null,
  })),
  { name: 'a transformed group around an animation without origin', svg: add('<g transform="translate(20 0)"><g data-pk-anim="wag"/></g>'), manifest: manifest(), expect: null },
  { name: 'an origin with no transform above it', svg: add('<g><g data-pk-anim="wag" data-pk-origin="100 180"/></g>'), manifest: manifest(), expect: null },
  { name: 'a viewBox written with commas', svg: swap('viewBox="0 0 200 200"', 'viewBox="0,0,200,200"'), manifest: manifest(), expect: null },
  { name: 'comments, a title and character data', svg: add('<!-- a comment --><title>Blob &amp; friends</title><desc><![CDATA[<not markup>]]></desc>'), manifest: manifest(), expect: null },
  { name: 'an XML declaration', svg: `<?xml version="1.0" encoding="UTF-8"?>\n${SVG}`, manifest: manifest(), expect: null },
  { name: 'a reasonable use of <use>', svg: add(useBomb(2, 10)), manifest: manifest(), expect: null },
  { name: 'a clip shared by a few shapes', svg: add('<defs><clipPath id="c"><rect width="9" height="9"/></clipPath></defs><circle r="2" clip-path="url(#c)"/><circle r="3" style="clip-path:url( #c )"/>'), manifest: manifest(), expect: null },
  { name: 'a manifest without presets', svg: SVG, manifest: edited((m) => void delete m.colors[0].presets), expect: null },

  // --- document --------------------------------------------------------------------------
  { name: 'text that is not XML', svg: '<svg xmlns="http://www.w3.org/2000/svg"><g', manifest: manifest(), expect: /well-formed/ },
  { name: 'a tag that is never closed', svg: swap('</svg>', ''), manifest: manifest(), expect: /well-formed/ },
  { name: 'tags closed in the wrong order', svg: add('<g><path d="M0 0"></g></path>'), manifest: manifest(), expect: /well-formed/ },
  { name: 'an attribute without quotes', svg: add('<circle r=3/>'), manifest: manifest(), expect: /well-formed/ },
  { name: 'an attribute written twice', svg: add('<circle r="3" r="4"/>'), manifest: manifest(), expect: /well-formed/ },
  { name: 'a namespace prefix that is not declared', svg: add('<use xlink:href="#a"/>'), manifest: manifest(), expect: /well-formed/ },
  { name: 'an entity that XML does not know', svg: add('<title>a&nbsp;b</title>'), manifest: manifest(), expect: /well-formed/ },
  { name: 'two root elements', svg: `${SVG}<svg xmlns="http://www.w3.org/2000/svg"/>`, manifest: manifest(), expect: /well-formed/ },
  { name: 'a non-SVG root', svg: '<html xmlns="http://www.w3.org/1999/xhtml"><body/></html>', manifest: manifest(), expect: /<svg> root/ },
  { name: 'an <svg> root outside the SVG namespace', svg: swap(' xmlns="http://www.w3.org/2000/svg"', ''), manifest: manifest(), expect: /<svg> root/ },
  { name: 'an empty file', svg: '  ', manifest: manifest(), expect: /svg: file is empty/ },
  { name: 'a root without data-pk="1"', svg: swap(' data-pk="1"', ''), manifest: manifest(), expect: /root must carry data-pk="1"/ },
  { name: 'another format version', svg: swap(' data-pk="1"', ' data-pk="2"'), manifest: manifest(), expect: /root must carry data-pk="1"/ },
  { name: 'another viewBox', svg: swap('0 0 200 200', '0 0 100 100'), manifest: manifest(), expect: /root viewBox must be "0 0 200 200"/ },
  { name: 'a file over the size limit', svg: add(`<!--${'x'.repeat(PKC_MAX_BYTES)}-->`), manifest: manifest(), expect: /limit is 61440/ },

  // --- forbidden content (the app's sanitizer strips every one of these) --------------------
  { name: 'script', svg: add('<script>alert(1)</script>'), manifest: manifest(), expect: /<script> is not allowed/, stripped: true },
  {
    name: 'foreignObject',
    svg: add('<foreignObject><div xmlns="http://www.w3.org/1999/xhtml">x</div></foreignObject>'),
    manifest: manifest(),
    expect: /<foreignObject> is not allowed/,
    stripped: true,
  },
  { name: 'style element', svg: add('<style>@import url(https://example.com/x.css);</style>'), manifest: manifest(), expect: /<style> is not allowed/, stripped: true },
  { name: 'image', svg: add('<image href="data:image/png;base64,AAAA" width="10" height="10"/>'), manifest: manifest(), expect: /<image> is not allowed/, stripped: true },
  { name: 'text', svg: add('<text x="10" y="10">ciao</text>'), manifest: manifest(), expect: /<text> is not allowed/, stripped: true },
  { name: 'a link', svg: add('<a href="#x"><circle r="3"/></a>'), manifest: manifest(), expect: /<a> is not allowed/, stripped: true },
  { name: 'a filter', svg: add('<filter id="f"><feGaussianBlur stdDeviation="2"/></filter>'), manifest: manifest(), expect: /<filter> is not allowed/, stripped: true },
  { name: 'SMIL animation', svg: add('<circle r="3"><animate attributeName="r" to="9" dur="1s"/></circle>'), manifest: manifest(), expect: /<animate> is not allowed/, stripped: true },
  { name: 'SMIL set', svg: add('<circle r="3"><set attributeName="href" to="javascript:alert(1)"/></circle>'), manifest: manifest(), expect: /<set> is not allowed/, stripped: true },
  { name: 'an allowed name in another namespace', svg: add('<g xmlns="http://www.w3.org/1999/xhtml"/>'), manifest: manifest(), expect: /<g> is not allowed/, stripped: true },
  {
    name: 'an editor-private element',
    svg: add('<sodipodi:namedview xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd"/>'),
    manifest: manifest(),
    expect: /<sodipodi:namedview> is not allowed/,
    stripped: true,
  },
  {
    name: 'a script hidden behind a prefix',
    svg: add('<s:script xmlns:s="http://www.w3.org/2000/svg">alert(1)</s:script>'),
    manifest: manifest(),
    expect: /<s:script> is not allowed/,
    stripped: true,
  },
  { name: 'nested svg', svg: add('<svg viewBox="0 0 10 10"/>'), manifest: manifest(), expect: /nested <svg>/, stripped: true },
  { name: 'event handler', svg: add('<circle r="3" onclick="alert(1)"/>'), manifest: manifest(), expect: /attribute onclick/, stripped: true },
  { name: 'event handler in upper case', svg: add('<circle r="3" ONLOAD="alert(1)"/>'), manifest: manifest(), expect: /attribute ONLOAD/, stripped: true },
  { name: 'event handler on the root', svg: swap('data-pk="1"', 'data-pk="1" onload="alert(1)"'), manifest: manifest(), expect: /attribute onload/, stripped: true },
  { name: 'external href', svg: add('<use href="https://example.com/a.svg#x"/>'), manifest: manifest(), expect: /attribute href/, stripped: true },
  {
    name: 'external xlink:href',
    svg: add('<use xmlns:xlink="http://www.w3.org/1999/xlink" xlink:href="other.svg#x"/>'),
    manifest: manifest(),
    expect: /attribute xlink:href/,
    stripped: true,
  },
  { name: 'a src attribute', svg: add('<circle r="3" src="https://example.com/x.png"/>'), manifest: manifest(), expect: /attribute src/, stripped: true },
  { name: 'xml:base', svg: add('<g xml:base="https://example.com/"/>'), manifest: manifest(), expect: /attribute xml:base/, stripped: true },
  { name: 'external url()', svg: add('<circle r="3" fill="url(https://example.com/p.svg#g)"/>'), manifest: manifest(), expect: /attribute fill/, stripped: true },
  { name: 'a quoted external url()', svg: add(`<circle r="3" fill="url('https://example.com/p.svg#g')"/>`), manifest: manifest(), expect: /attribute fill/, stripped: true },
  { name: 'javascript: value', svg: add('<circle r="3" style="background: url(javascript:alert(1))"/>'), manifest: manifest(), expect: /attribute style/, stripped: true },
  { name: 'javascript: with spaces inside', svg: add('<circle r="3" fill="java script:alert(1)"/>'), manifest: manifest(), expect: /attribute fill/, stripped: true },
  { name: 'a data: value', svg: add('<circle r="3" fill="data:image/svg+xml,x"/>'), manifest: manifest(), expect: /attribute fill/, stripped: true },
  { name: '@import in a style', svg: add('<circle r="3" style="@import url(#a)"/>'), manifest: manifest(), expect: /attribute style/, stripped: true },
  { name: 'expression() in a style', svg: add('<circle r="3" style="width:expression(alert(1))"/>'), manifest: manifest(), expect: /attribute style/, stripped: true },
  {
    name: 'image-set() in a style',
    svg: add(`<circle r="3" style="background-image:image-set('https://example.com/a.png' 1x)"/>`),
    manifest: manifest(),
    expect: /attribute style/,
    stripped: true,
  },
  {
    name: 'image-set() as a cursor',
    svg: add('<circle r="3" style="cursor:image-set(url(https://example.com/c.png) 1x), auto"/>'),
    manifest: manifest(),
    expect: /attribute style/,
    stripped: true,
  },
  {
    name: 'a prefixed image-set() mask',
    svg: add('<circle r="3" style="-webkit-mask-image:-webkit-image-set(url(#a) 1x)"/>'),
    manifest: manifest(),
    expect: /attribute style/,
    stripped: true,
  },
  {
    name: 'a custom property carrying a URL',
    svg: add('<circle r="3" style="--u:url(https://example.com/x.png);fill:var(--u)"/>'),
    manifest: manifest(),
    expect: /attribute style/,
    stripped: true,
  },
  { name: 'a quoted string in a style', svg: add(`<circle r="3" style="font-family:'x'"/>`), manifest: manifest(), expect: /attribute style/, stripped: true },
  { name: 'an escape in a style', svg: add('<circle r="3" style="fill:\\75rl(#a)"/>'), manifest: manifest(), expect: /attribute style/, stripped: true },
  {
    name: 'image-set() in a presentation attribute',
    svg: add(`<circle r="3" cursor="image-set('https://example.com/c.png' 1x), auto"/>`),
    manifest: manifest(),
    expect: /attribute cursor/,
    stripped: true,
  },
  {
    name: 'image-set() on the root',
    svg: swap('data-pk="1"', `data-pk="1" style="background-image:image-set('https://example.com/a.png' 1x)"`),
    manifest: manifest(),
    expect: /attribute style/,
    stripped: true,
  },
  { name: 'an unknown CSS function', svg: add('<circle r="3" fill="color-mix(in srgb, red, blue)"/>'), manifest: manifest(), expect: /attribute fill/, stripped: true },

  // --- what the browser draws ---------------------------------------------------------------
  { name: 'nested <use> that would draw millions of shapes', svg: add(useBomb(7, 10)), manifest: manifest(), expect: new RegExp(`draws more than ${PKC_MAX_DRAWN_ELEMENTS} elements`) },
  { name: 'one big clip referenced by many shapes', svg: add(bigClip), manifest: manifest(), expect: new RegExp(`draws more than ${PKC_MAX_DRAWN_ELEMENTS} elements`) },
  {
    name: 'a mask redrawn by a style reference',
    svg: add(`<mask id="m">${'<rect width="1" height="1"/>'.repeat(60)}</mask>${'<rect width="1" height="1" style="mask:url(#m)"/>'.repeat(60)}`),
    manifest: manifest(),
    expect: new RegExp(`draws more than ${PKC_MAX_DRAWN_ELEMENTS} elements`),
  },
  {
    name: 'a prefixed reference used many times',
    svg: add(`<defs><g id="d">${'<rect width="1" height="1"/>'.repeat(50)}</g></defs>${'<use xmlns:xlink="http://www.w3.org/1999/xlink" xlink:href="#d"/>'.repeat(50)}`),
    manifest: manifest(),
    expect: new RegExp(`draws more than ${PKC_MAX_DRAWN_ELEMENTS} elements`),
  },
  { name: 'a <use> that leads back to itself', svg: add('<g id="a"><use href="#a"/></g>'), manifest: manifest(), expect: /a <use>, clip-path or mask reference leads back to itself/ },
  { name: 'two groups that use each other', svg: add('<g id="a"><use href="#b"/></g><g id="b"><use href="#a"/></g>'), manifest: manifest(), expect: /leads back to itself/ },
  { name: 'a clip that uses itself', svg: add('<clipPath id="c"><rect width="1" height="1" clip-path="url(#c)"/></clipPath>'), manifest: manifest(), expect: /leads back to itself/ },
  { name: 'elements nested 300 levels deep', svg: add(`${'<g>'.repeat(300)}${'</g>'.repeat(300)}`), manifest: manifest(), expect: /nested more than 256 levels deep/ },

  // --- colors ----------------------------------------------------------------------------
  { name: 'a slot missing from the manifest', svg: add('<circle r="3" fill="#ff0000" data-pk-fill="nose"/>'), manifest: manifest(), expect: /slot "nose" is used but not declared/ },
  {
    name: 'a manifest slot the SVG never uses',
    svg: SVG,
    manifest: edited((m) => void m.colors.push({ slot: 'tail', label: 'Coda', default: '#112233' })),
    expect: /slot "tail" is never used/,
  },
  { name: 'an invalid slot reference', svg: add('<circle r="3" fill="#ff0000" data-pk-fill="Body Color"/>'), manifest: manifest(), expect: /data-pk-fill="Body Color" is not a valid slot name/ },
  ...['red', '#abc', '#12345g', 'rgb(0,0,0)', 7].map((bad) => ({
    name: `a default color written as ${JSON.stringify(bad)}`,
    svg: SVG,
    manifest: edited((m) => void (m.colors[0].default = bad)),
    expect: /default: must be a #rrggbb/,
  })),
  { name: 'presets that are not #rrggbb', svg: SVG, manifest: edited((m) => void (m.colors[0].presets = ['#fff'])), expect: /presets: must be an array of #rrggbb/ },
  { name: 'a slot named like a derived shade', svg: SVG, manifest: edited((m) => void (m.colors[0].slot = 'body-dark')), expect: /reserved shade suffix/ },
  { name: 'a slot with an invalid name', svg: SVG, manifest: edited((m) => void (m.colors[0].slot = 'Body')), expect: /slot: must be lower-case words/ },
  { name: 'duplicate slots', svg: SVG, manifest: edited((m) => void m.colors.push(m.colors[0])), expect: /"body" is declared twice/ },
  { name: 'a slot without a label', svg: SVG, manifest: edited((m) => void (m.colors[0].label = ' ')), expect: /colors\[0\]\.label: required/ },
  { name: 'a color entry that is not an object', svg: SVG, manifest: edited((m) => void m.colors.push('body')), expect: /colors\[1\]: must be an object/ },
  { name: 'a slot without a standalone color', svg: swap(' fill="#88ccaa"', ''), manifest: manifest(), expect: /needs a plain fill/ },
  { name: 'a standalone color that is a var()', svg: swap('fill="#88ccaa"', 'fill="var(--pk-body, #88ccaa)"'), manifest: manifest(), expect: /needs a plain fill/ },
  { name: 'a standalone color that is none', svg: swap('stroke="#559977"', 'stroke="none"'), manifest: manifest(), expect: /needs a plain stroke/ },
  { name: 'a stop without stop-color', svg: gradient('<stop offset="0" data-pk-fill="body"/>'), manifest: manifest(), expect: /needs a plain stop-color/ },
  { name: 'a stop with fill instead of stop-color', svg: gradient('<stop offset="0" fill="#88ccaa" data-pk-fill="body"/>'), manifest: manifest(), expect: /needs a plain stop-color/ },
  { name: 'data-pk-stroke on a stop', svg: gradient('<stop offset="0" stop-color="#88ccaa" data-pk-stroke="body"/>'), manifest: manifest(), expect: /gradient stop.*data-pk-fill/ },
  {
    name: 'a color hook on a gradient',
    svg: gradient('<stop offset="0" stop-color="#88ccaa"/>', ' fill="#88ccaa" data-pk-fill="body"'),
    manifest: manifest(),
    expect: /<linearGradient[^>]*> is never painted/,
  },
  ...['radialGradient', 'defs', 'clipPath', 'mask', 'title', 'desc'].map((tag) => ({
    name: `a color hook on <${tag}>`,
    svg: add(`<${tag} fill="#88ccaa" data-pk-fill="body"/>`),
    manifest: manifest(),
    expect: /is never painted/,
  })),

  // --- variants --------------------------------------------------------------------------
  { name: 'a group drawn but not declared', svg: SVG, manifest: edited((m) => void (m.variants = [])), expect: /group "hat" is used but not declared/ },
  {
    name: 'an option drawn but not declared',
    svg: add('<g data-pk-variant-group="hat" data-pk-variant="crown" display="none"/>'),
    manifest: manifest(),
    expect: /"hat\/crown" is not an option/,
  },
  {
    name: 'an option declared but not drawn',
    svg: SVG,
    manifest: edited((m) => void m.variants[0].options.push({ id: 'crown', label: 'Corona' })),
    expect: /"hat\/crown" has no element/,
  },
  { name: 'a default that is not an option', svg: SVG, manifest: edited((m) => void (m.variants[0].default = 'crown')), expect: /default: must be one of the option ids/ },
  { name: 'a group with one option', svg: SVG, manifest: edited((m) => void m.variants[0].options.pop()), expect: /at least two options/ },
  { name: 'an option listed twice', svg: SVG, manifest: edited((m) => void m.variants[0].options.push({ id: 'cap', label: 'Ancora' })), expect: /"cap" is listed twice/ },
  { name: 'an option without a label', svg: SVG, manifest: edited((m) => void delete m.variants[0].options[1].label), expect: /options\[1\]\.label: required/ },
  { name: 'an option with an invalid id', svg: SVG, manifest: edited((m) => void (m.variants[0].options[1].id = 'Big Cap')), expect: /options\[1\]\.id: must be lower-case words/ },
  { name: 'a group declared twice', svg: SVG, manifest: edited((m) => void m.variants.push(m.variants[0])), expect: /"hat" is declared twice/ },
  { name: 'a group without a label', svg: SVG, manifest: edited((m) => void (m.variants[0].label = '')), expect: /variants\[0\]\.label: required/ },
  { name: 'a group with an invalid name', svg: SVG, manifest: edited((m) => void (m.variants[0].group = 'hat-')), expect: /group: must be lower-case words/ },
  { name: 'a variant entry that is not an object', svg: SVG, manifest: edited((m) => void m.variants.push(3)), expect: /variants\[1\]: must be an object/ },
  { name: 'a variant without its group', svg: add('<g data-pk-variant="cap" display="none"/>'), manifest: manifest(), expect: /needs both data-pk-variant-group and data-pk-variant/ },
  { name: 'a variant with an invalid name', svg: add('<g data-pk-variant-group="hat" data-pk-variant="Big Cap" display="none"/>'), manifest: manifest(), expect: /invalid variant group or variant name/ },
  { name: 'a non-default variant that is visible in the file', svg: swap('data-pk-variant="cap" display="none"', 'data-pk-variant="cap"'), manifest: manifest(), expect: /not part of the default idle look/ },
  { name: 'a default variant that is hidden in the file', svg: swap('data-pk-variant="none"', 'data-pk-variant="none" display="none"'), manifest: manifest(), expect: /must not be hidden/ },

  // --- states ----------------------------------------------------------------------------
  { name: 'an unknown state', svg: swap('data-pk-state="done"', 'data-pk-state="done party"'), manifest: manifest(), expect: /must list one or more of: idle, focus, break, done/ },
  { name: 'an empty state list', svg: add('<g data-pk-state=" "/>'), manifest: manifest(), expect: /must list one or more of/ },
  { name: 'a non-idle element that is visible in the file', svg: swap('data-pk-state="done" display="none"', 'data-pk-state="done"'), manifest: manifest(), expect: /not part of the default idle look/ },
  { name: 'an idle element that is hidden in the file', svg: swap('data-pk-state="done"', 'data-pk-state="idle done"'), manifest: manifest(), expect: /must not be hidden/ },

  // --- eyes ------------------------------------------------------------------------------
  { name: 'no eyes', svg: noEyes, manifest: manifest(), expect: /at least one data-pk-eye with a data-pk-pupil inside is required/ },
  { name: 'a plant without eyes', svg: noEyes, manifest: edited((m) => void (m.kind = 'plant')), expect: /a plant needs a face too/ },
  { name: 'an eye without a pupil', svg: swap(' data-pk-pupil="1"', ''), manifest: manifest(), expect: /has no data-pk-pupil element inside/ },
  { name: 'a pupil outside an eye', svg: add('<circle r="2" fill="#000000" data-pk-pupil="1"/>'), manifest: manifest(), expect: /must be inside a data-pk-eye element/ },
  { name: 'nested eyes', svg: add('<g data-pk-eye="1"><g data-pk-eye="1"><circle r="2" data-pk-pupil="1"/></g></g>'), manifest: manifest(), expect: /data-pk-eye elements cannot be nested/ },
  { name: 'an element that is both eye and pupil', svg: add('<g data-pk-eye="1"><circle r="2" data-pk-eye="1" data-pk-pupil="1"/></g>'), manifest: manifest(), expect: /cannot be both data-pk-eye and data-pk-pupil/ },
  ...['abc', '-2', '4 5 6', '40', '0', ''].map((bad) => ({
    name: `an eye range of "${bad}"`,
    svg: swap('data-pk-eye-range="4"', `data-pk-eye-range="${bad}"`),
    manifest: manifest(),
    expect: /data-pk-eye-range on .* must be one or two numbers between 0 and 20/,
  })),

  // --- motion ----------------------------------------------------------------------------
  { name: 'an unknown animation', svg: add('<g data-pk-anim="spin"/>'), manifest: manifest(), expect: /data-pk-anim="spin" must be one of/ },
  { name: 'an origin with one number', svg: add('<g data-pk-anim="wag" data-pk-origin="100"/>'), manifest: manifest(), expect: /data-pk-origin="100" must be two numbers/ },
  { name: 'a speed out of range', svg: add('<g data-pk-anim="wag" data-pk-speed="9"/>'), manifest: manifest(), expect: /data-pk-speed="9" must be a number between 0.25 and 4/ },
  { name: 'a speed that is not a number', svg: add('<g data-pk-anim="wag" data-pk-speed="fast"/>'), manifest: manifest(), expect: /data-pk-speed="fast"/ },
  { name: 'a phase out of range', svg: add('<g data-pk-anim="wag" data-pk-phase="2"/>'), manifest: manifest(), expect: /data-pk-phase="2" must be a number between 0 and 1/ },
  { name: 'an empty phase', svg: add('<g data-pk-anim="wag" data-pk-phase=""/>'), manifest: manifest(), expect: /data-pk-phase="" must be a number/ },
  { name: 'an origin without an animation', svg: add('<g data-pk-origin="1 2"/>'), manifest: manifest(), expect: /without data-pk-anim/ },
  { name: 'a transform on an animated element', svg: add('<g data-pk-anim="bob" transform="translate(4 4)"/>'), manifest: manifest(), expect: /cannot have a transform attribute/ },
  { name: 'a transform on a pupil', svg: swap('data-pk-pupil="1"', 'data-pk-pupil="1" transform="scale(2)"'), manifest: manifest(), expect: /cannot have a transform attribute/ },
  {
    name: 'an origin under a transformed group',
    svg: add('<g transform="translate(20 0)"><g data-pk-anim="wag" data-pk-origin="100 180"/></g>'),
    manifest: manifest(),
    expect: /data-pk-origin but sits inside <g>, which has a transform/,
  },
  {
    name: 'an origin under a transformed group, two levels up',
    svg: add('<g transform="scale(2)"><g><path data-pk-anim="sway" data-pk-origin="10 10" d="M0 0"/></g></g>'),
    manifest: manifest(),
    expect: /has a transform/,
  },
  { name: 'two motion roles on one element', svg: add('<g data-pk-anim="bob" data-pk-blink="1"/>'), manifest: manifest(), expect: /can be only one of data-pk-anim, data-pk-blink, data-pk-pupil/ },
  { name: 'an animation on the root', svg: swap('data-pk="1"', 'data-pk="1" data-pk-anim="breathe"'), manifest: manifest(), expect: /the root element cannot carry/ },

  // --- manifest --------------------------------------------------------------------------
  { name: 'a manifest that is null', svg: SVG, manifest: null, expect: /manifest: must be a JSON object/ },
  { name: 'a manifest that is a string', svg: SVG, manifest: 'blob', expect: /manifest: must be a JSON object/ },
  { name: 'a manifest that is a list', svg: SVG, manifest: [manifest()], expect: /manifest: must be a JSON object/ },
  { name: 'another pkc version', svg: SVG, manifest: edited((m) => void (m.pkc = 2)), expect: /manifest\.pkc: must be 1/ },
  { name: 'pkc written as text', svg: SVG, manifest: edited((m) => void (m.pkc = '1')), expect: /manifest\.pkc: must be 1/ },
  { name: 'an id with spaces and capitals', svg: SVG, manifest: edited((m) => void (m.id = 'My Blob')), expect: /manifest\.id: must be lower-case/ },
  { name: 'an id starting with a digit', svg: SVG, manifest: edited((m) => void (m.id = '2blob')), expect: /manifest\.id: must be lower-case/ },
  { name: 'an empty name', svg: SVG, manifest: edited((m) => void (m.name = '')), expect: /manifest\.name: required/ },
  { name: 'an unknown kind', svg: SVG, manifest: edited((m) => void (m.kind = 'robot')), expect: /manifest\.kind: must be "animal" or "plant"/ },
  { name: 'no author', svg: SVG, manifest: edited((m) => void delete m.author), expect: /manifest\.author: required/ },
  { name: 'a blank license', svg: SVG, manifest: edited((m) => void (m.license = ' ')), expect: /manifest\.license: required/ },
  { name: 'no color list', svg: SVG, manifest: edited((m) => void delete m.colors), expect: /manifest\.colors: must be an array/ },
  { name: 'variants that are not a list', svg: SVG, manifest: edited((m) => void (m.variants = {})), expect: /manifest\.variants: must be an array/ },
];

/**
 * What the app's import refuses on top of the validator, or in the text around it. Each case is
 * given as the app sees it (a manifest object and the text of the SVG); `repo` says which of this
 * repository's rules must say no as well: `validator` (lib/pkc.mjs), `manifest` or `svg` (repo-rules).
 * @typedef {{ name: string, svg: string, manifest: any, repo: 'validator' | 'manifest' | 'svg' }} ImportCase
 */
const char = (code) => String.fromCodePoint(code);
const withManifest = (edit) => edited(edit);

/** @type {ImportCase[]} */
export const IMPORT_CASES = [
  { name: 'nested <use> that would freeze the page', svg: add(useBomb(7, 10)), manifest: manifest(), repo: 'validator' },
  { name: 'a <use> that leads back to itself', svg: add('<g id="a"><use href="#a"/></g>'), manifest: manifest(), repo: 'validator' },
  { name: 'a DOCTYPE with an entity', svg: `<?xml version="1.0"?><!DOCTYPE svg [<!ENTITY a "aaaa">]>${SVG}`, manifest: manifest(), repo: 'svg' },
  { name: 'a bare DOCTYPE', svg: `<!DOCTYPE svg>${SVG}`, manifest: manifest(), repo: 'svg' },
  { name: 'the word ENTITY in a comment', svg: add('<!-- <!ENTITY x "y"> -->'), manifest: manifest(), repo: 'svg' },
  { name: 'a slot called constructor', svg: SVG.replaceAll('"body', '"constructor'), manifest: withManifest((m) => void (m.colors[0].slot = 'constructor')), repo: 'manifest' },
  { name: 'a variant group called prototype', svg: SVG.replaceAll('"hat"', '"prototype"'), manifest: withManifest((m) => void (m.variants[0].group = 'prototype')), repo: 'manifest' },
  { name: 'a right-to-left override in the author', svg: SVG, manifest: withManifest((m) => void (m.author = `${char(0x202e)}ossoR adA`)), repo: 'manifest' },
  { name: 'a bidirectional isolate in a color label', svg: SVG, manifest: withManifest((m) => void (m.colors[0].label = `${char(0x2067)}Corpo`)), repo: 'manifest' },
  { name: 'a bidirectional embedding in an option label', svg: SVG, manifest: withManifest((m) => void (m.variants[0].options[1].label = `${char(0x202a)}Berretto`)), repo: 'manifest' },
  { name: 'a line break in the name', svg: SVG, manifest: withManifest((m) => void (m.name = 'Bl\nob')), repo: 'manifest' },
  { name: 'a control character in the licence', svg: SVG, manifest: withManifest((m) => void (m.license = `CC-BY-4.0${char(0)}`)), repo: 'manifest' },
  { name: 'a control character in a variant label', svg: SVG, manifest: withManifest((m) => void (m.variants[0].label = `Cap${char(0x1f)}pello`)), repo: 'manifest' },
  { name: 'a name of 201 characters', svg: SVG, manifest: withManifest((m) => void (m.name = 'x'.repeat(201))), repo: 'manifest' },
];

/** Things the app's sanitizer drops from the text of an added character: one marker each. */
export const DROPPED_BY_APP = [
  { name: 'a comment', svg: add('<!-- hello -->'), marker: /<!--/ },
  { name: 'a processing instruction', svg: add('<?xml-stylesheet href="x.css"?>'), marker: /<\?xml-stylesheet/ },
  { name: 'a CDATA section', svg: add('<desc><![CDATA[a < b]]></desc>'), marker: /CDATA/ },
];

/**
 * A character that is fine as two loose files (each well under the limit) but whose `.pkc.json`
 * bundle, with the drawing written as a JSON string, is over the 80 KB the app reads.
 */
export function heavyBundleSvg() {
  return add(`<desc>${'"'.repeat(46_000)}</desc>`);
}
