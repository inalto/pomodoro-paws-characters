// The rules of this repository (lib/repo-rules.mjs): one good and one bad fixture per rule.
import assert from 'node:assert/strict';
import { mkdirSync, symlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, test } from 'node:test';
import { BUNDLED_IDS, LIMITS, TEMPLATE_AUTHOR, checkCharacterFolder, checkId, checkRepoManifest, checkRepoSvg, listCharacterFolders } from '../lib/repo-rules.mjs';
import { SVG, add, edited, manifest, swap } from './fixtures.mjs';
import { characterDir, tempDir } from './helpers.mjs';

const problems = (options) => checkCharacterFolder(characterDir(options)).errors.join('\n');
const char = (code) => String.fromCodePoint(code);

describe('a good character', () => {
  test('passes every rule', () => {
    const check = checkCharacterFolder(characterDir());
    assert.deepEqual(check.errors, []);
    assert.equal(check.manifest.id, 'blob');
    assert.equal(check.folder, 'blob');
  });

  test('passes with CRLF line endings, which are read as LF', () => {
    const check = checkCharacterFolder(characterDir({ svg: SVG.replace(/\n/g, '\r\n') }));
    assert.deepEqual(check.errors, []);
    assert.equal(check.svgText, SVG);
  });
});

describe('the folder', () => {
  test('must exist', () => {
    assert.match(checkCharacterFolder(path.join(tempDir(), 'nowhere')).errors.join('\n'), /does not exist/);
  });
  test('needs character.svg', () => {
    assert.match(problems({ svg: null }), /folder: character\.svg is missing/);
  });
  test('needs manifest.json', () => {
    assert.match(problems({ manifest: null }), /folder: manifest\.json is missing/);
  });
  test('holds nothing but the two files', () => {
    const text = problems({ extra: { 'README.md': 'hi', 'preview.png': 'x', '.DS_Store': 'x', 'src/notes.txt': 'x' } });
    assert.match(text, /unexpected "README\.md": a character is exactly two files/);
    assert.match(text, /unexpected "preview\.png"/);
    assert.match(text, /unexpected "\.DS_Store"/);
    assert.match(text, /unexpected "src"/);
  });
  test('holds files, not folders with the right name', () => {
    const dir = characterDir({ svg: null });
    mkdirSync(path.join(dir, 'character.svg'));
    assert.match(checkCharacterFolder(dir).errors.join('\n'), /character\.svg must be a regular file/);
  });
  test('holds files, not links', (t) => {
    const dir = characterDir({ svg: null });
    const target = path.join(tempDir(), 'elsewhere.svg');
    writeFileSync(target, SVG);
    try {
      symlinkSync(target, path.join(dir, 'character.svg'), 'file');
    } catch {
      t.skip('this system does not let the test create a symbolic link');
      return;
    }
    assert.match(checkCharacterFolder(dir).errors.join('\n'), /character\.svg must be a regular file \(not a link/);
  });
  test('is named like its manifest id', () => {
    assert.match(problems({ id: 'blob', manifest: { ...manifest(), id: 'other' } }), /manifest\.id: must be "blob", the name of the folder/);
  });
  test('has a valid name', () => {
    assert.match(problems({ id: 'My_Blob' }), /folder: the folder name is the character's id: "My_Blob" must be lower-case/);
  });
});

describe('ids', () => {
  test('accepts lower-case words joined by dashes', () => {
    for (const id of ['hedgehog', 'red-panda', 'owl2', 'a1-b2-c3']) assert.deepEqual(checkId(id), [], id);
  });
  test('rejects anything else', () => {
    for (const id of ['Hedgehog', 'red_panda', 'red panda', '2owls', '-owl', 'owl-', 'red--panda', 'gufo.', 'gatto/..', '', 'ragnoè', 7, null]) {
      assert.match(checkId(id).join('\n'), /must be lower-case letters and digits/, String(id));
    }
  });
  test('rejects ids that are too short or too long', () => {
    assert.match(checkId('a').join('\n'), /2 to 32 characters/);
    assert.match(checkId('a'.repeat(LIMITS.idLength + 1)).join('\n'), /2 to 32 characters/);
    assert.deepEqual(checkId('a'.repeat(LIMITS.idLength)), []);
  });
  test('rejects the ids of the characters that ship with the app', () => {
    assert.deepEqual(BUNDLED_IDS, ['cat', 'dog', 'bunny', 'fox', 'bear', 'penguin', 'cactus', 'sprout', 'sunflower', 'tomato']);
    for (const id of BUNDLED_IDS) assert.match(checkId(id).join('\n'), /taken by a character that ships with the app/, id);
    assert.match(problems({ id: 'cat' }), /"cat" is taken by a character that ships with the app/);
  });
  test('rejects reserved names', () => {
    for (const id of ['template', 'index', 'con', 'nul', 'aux', 'prn', 'com1', 'lpt9', 'constructor', 'prototype']) assert.match(checkId(id).join('\n'), /is reserved/, id);
  });
});

// The app's import ("Aggiungi personaggio") refuses these on top of the validator: a character
// that passes here must not be turned away there. The parity test checks both against the app.
describe('what the app\'s import refuses', () => {
  test('a slot, a group or an option called constructor or prototype', () => {
    const slot = edited((m) => void (m.colors[0].slot = 'constructor'));
    assert.match(checkRepoManifest(slot, 'blob').join('\n'), /manifest\.colors\[0\]\.slot: "constructor" is a reserved name \(the app refuses it\)/);
    const group = edited((m) => void (m.variants[0].group = 'prototype'));
    assert.match(checkRepoManifest(group, 'blob').join('\n'), /manifest\.variants\[0\]\.group: "prototype" is a reserved name/);
    const option = edited((m) => void (m.variants[0].options[1].id = 'constructor'));
    assert.match(checkRepoManifest(option, 'blob').join('\n'), /manifest\.variants\[0\]\.options\[1\]\.id: "constructor" is a reserved name/);
    assert.deepEqual(checkRepoManifest(manifest(), 'blob'), []);
  });
  test('the words <!DOCTYPE or <!ENTITY anywhere in the text, a comment included', () => {
    assert.match(checkRepoSvg(SVG.replace('>', '><!-- no <!DOCTYPE here -->')).join('\n'), /svg: the text "<!DOCTYPE" or "<!ENTITY" appears in the file, also inside a comment/);
    assert.match(checkRepoSvg(SVG.replace('>', '><!-- <! entity x -->')).join('\n'), /also inside a comment/);
    assert.deepEqual(checkRepoSvg(SVG.replace('>', '><!-- a doctype is not needed -->')), []);
  });
});

describe('licence and author', () => {
  test('the licence must be CC-BY-4.0, written exactly so', () => {
    for (const license of ['MIT', 'CC BY 4.0', 'cc-by-4.0', 'CC-BY-SA-4.0', 'CC0-1.0', 'All rights reserved']) {
      assert.match(problems({ manifest: edited((m) => void (m.license = license)) }), /manifest\.license: must be "CC-BY-4\.0"/, license);
    }
  });
  test('the author must be filled in', () => {
    assert.match(problems({ manifest: edited((m) => void (m.author = '')) }), /manifest\.author: required/);
    assert.match(problems({ manifest: edited((m) => void (m.author = '   ')) }), /manifest\.author: required/);
    assert.match(problems({ manifest: edited((m) => void delete m.author) }), /manifest\.author: required/);
  });
  test('the author must be a name, not a placeholder', () => {
    for (const author of ['Your Name', 'il tuo nome', 'TODO', 'author', '???', 'Anonymous']) {
      assert.match(problems({ manifest: edited((m) => void (m.author = author)) }), /manifest\.author: put the name you want to be credited with/, author);
    }
    assert.deepEqual(checkRepoManifest(edited((m) => void (m.author = 'mossy_owl')), 'blob'), []);
  });
});

describe('the manifest', () => {
  test('must be valid JSON', () => {
    assert.match(problems({ manifest: '{ "pkc": 1, ' }), /manifest\.json: not valid JSON/);
  });
  test('must be UTF-8 without a byte-order mark', () => {
    assert.match(problems({ manifest: char(0xfeff) + JSON.stringify(manifest()) }), /manifest\.json: starts with a byte-order mark/);
    assert.match(problems({ manifest: new Uint8Array([0x7b, 0xff, 0xfe, 0x7d]) }), /manifest\.json is not valid UTF-8/);
  });
  test('has a size limit', () => {
    const big = edited((m) => void (m.colors[0].presets = Array.from({ length: 900 }, () => '#88ccaa')));
    assert.match(problems({ manifest: big }), /manifest\.json: file is \d+ bytes, the limit is 8192/);
  });
  test('has no unknown fields', () => {
    assert.match(problems({ manifest: edited((m) => void (m.homepage = 'https://example.com')) }), /manifest: unknown field "homepage"/);
    assert.match(problems({ manifest: edited((m) => void (m.colors[0].colour = '#fff')) }), /manifest\.colors\[0\]: unknown field "colour"/);
    assert.match(problems({ manifest: edited((m) => void (m.variants[0].hint = 'x')) }), /manifest\.variants\[0\]: unknown field "hint"/);
    assert.match(problems({ manifest: edited((m) => void (m.variants[0].options[1].icon = 'x')) }), /manifest\.variants\[0\]\.options\[1\]: unknown field "icon"/);
  });
  test('needs at least one color slot', () => {
    const svg = swap(' data-pk-fill="body" data-pk-stroke="body-dark"', '');
    assert.match(problems({ svg, manifest: edited((m) => void (m.colors = [])) }), /manifest\.colors: at least one color slot is required here/);
  });
  test('keeps names and labels short, on one line, with nothing invisible', () => {
    assert.match(problems({ manifest: edited((m) => void (m.name = 'x'.repeat(LIMITS.textLength + 1))) }), /manifest\.name: must be at most 60 characters/);
    assert.match(problems({ manifest: edited((m) => void (m.name = 'Blob\nBlob')) }), /manifest\.name: must be one line of plain text/);
    assert.match(problems({ manifest: edited((m) => void (m.author = `Ada${char(0x202e)}elpmaxE`)) }), /manifest\.author: must be one line of plain text/);
    assert.match(problems({ manifest: edited((m) => void (m.author = `Ada${char(0x200b)}Example`)) }), /manifest\.author: must be one line of plain text/);
    assert.match(problems({ manifest: edited((m) => void (m.name = ' Blob')) }), /manifest\.name: must not start or end with a space/);
    assert.match(problems({ manifest: edited((m) => void (m.colors[0].label = `Corpo${char(7)}`)) }), /manifest\.colors\[0\]\.label: must be one line/);
    assert.match(problems({ manifest: edited((m) => void (m.variants[0].label = 'x'.repeat(61))) }), /manifest\.variants\[0\]\.label: must be at most 60/);
    assert.match(problems({ manifest: edited((m) => void (m.variants[0].options[0].label = 'a\tb')) }), /options\[0\]\.label: must be one line/);
  });
  test('accepts names in any script', () => {
    assert.deepEqual(checkRepoManifest(edited((m) => void (m.name = 'Riccio è qui')), 'blob'), []);
  });
});

describe('the drawing', () => {
  test('must be UTF-8 without a byte-order mark', () => {
    assert.match(problems({ svg: char(0xfeff) + SVG }), /svg: starts with a byte-order mark/);
    assert.match(problems({ svg: new Uint8Array([0x3c, 0x73, 0xff, 0xfe]) }), /character\.svg is not valid UTF-8/);
  });
  test('has the app\'s size limit', () => {
    const big = add(`<!--${'x'.repeat(LIMITS.svgBytes)}-->`);
    assert.match(problems({ svg: big }), /svg: file is \d+ bytes, the limit is 61440/);
  });
  test('is not even opened when it is huge', () => {
    assert.match(problems({ svg: 'x'.repeat(1024 * 1024 + 1) }), /character\.svg is 1048577 bytes, far beyond the limit of 61440/);
  });
  test('says where the XML parser stopped', () => {
    const text = problems({ svg: swap('<g data-pk-variant-group="hat" data-pk-variant="none"/>', '<g data-pk-variant-group="hat" data-pk-variant="none">') });
    assert.match(text, /svg: not a well-formed SVG document/);
    assert.match(text, /svg: the XML parser stopped: \d+:\d+: /);
  });
  test('has no DOCTYPE', () => {
    const plain = `<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">\n${SVG}`;
    assert.match(problems({ svg: plain }), /svg: a <!DOCTYPE> is not allowed/);
    const entity = `<!DOCTYPE svg [<!ENTITY x "<script>alert(1)</script>">]>\n${add('<g>&x;</g>')}`;
    assert.notEqual(problems({ svg: entity }), '');
  });
  test('has no processing instructions', () => {
    assert.match(problems({ svg: `<?xml-stylesheet href="https://example.com/x.css"?>\n${SVG}` }), /svg: processing instructions are not allowed \(<\?xml-stylesheet/);
    assert.match(problems({ svg: add('<?php echo 1 ?>') }), /processing instructions are not allowed \(<\?php/);
    assert.deepEqual(checkRepoSvg(`<?xml version="1.0" encoding="UTF-8"?>\n${SVG}`), []);
  });
  test('passes through the app\'s sanitizer unchanged', () => {
    const text = problems({ svg: add('<script>alert(1)</script><circle r="2" onclick="x()"/>') });
    assert.match(text, /svg: element <script> is not allowed/);
    assert.match(text, /the app's sanitizer would strip 2 thing\(s\) from this file \(element <script>; attribute onclick on <circle>\)/);
  });
  test('reacts to focus, break and done', () => {
    // With eyes that never change, each state needs something of its own.
    const steady = swap('<g data-pk-state="idle focus done">', '<g>');
    assert.deepEqual(checkRepoSvg(steady), []);
    for (const state of ['focus', 'break', 'done']) {
      const svg = steady.split('\n').filter((line) => !line.includes(`data-pk-state="${state}"`)).join('\n');
      assert.notEqual(svg, steady);
      assert.match(problems({ svg }), new RegExp(`svg: the "${state}" state looks exactly like idle`), state);
    }
  });
  test('counts a part that goes away as a reaction', () => {
    // No element is tagged "break" alone, but the open eyes (idle focus done) are gone on a break.
    const svg = SVG.split('\n').filter((line) => !line.includes('data-pk-state="break"')).join('\n');
    assert.match(svg, /data-pk-state="idle focus done"/);
    assert.deepEqual(checkRepoSvg(svg), []);
  });
  test('does not count a part that is there in idle too', () => {
    const svg = swap('<path data-pk-state="focus" display="none"', '<path data-pk-state="idle focus"');
    assert.match(checkRepoSvg(svg).join('\n'), /the "focus" state looks exactly like idle/);
  });
});

describe('the bundle', () => {
  test('has a size limit of its own', () => {
    // Under the limit of the SVG, but a line break takes two bytes in JSON.
    const svg = add(`<!--${'\n'.repeat(45000)}-->`);
    assert.ok(svg.length < LIMITS.svgBytes);
    const check = checkCharacterFolder(characterDir({ svg }));
    assert.equal(check.errors.length, 1, check.errors.join('\n'));
    assert.match(check.errors[0], /bundle: blob\.pkc\.json would be \d+ bytes, the limit is 81920/);
  });
});

describe('characters/', () => {
  test('lists folders in a stable order and reports anything else', () => {
    const root = tempDir();
    for (const id of ['zebra', 'ant', '_template', 'Bee']) mkdirSync(path.join(root, id));
    writeFileSync(path.join(root, 'notes.txt'), 'x');
    const { folders, problems: stray } = listCharacterFolders(root);
    assert.deepEqual(folders, ['Bee', '_template', 'ant', 'zebra']);
    assert.deepEqual(stray, ['characters/notes.txt: only character folders belong in characters/']);
  });

  test('the starter may keep its own id', () => {
    const dir = characterDir({ id: '_template', manifest: { ...manifest(), id: 'template', author: TEMPLATE_AUTHOR } });
    assert.deepEqual(checkCharacterFolder(dir).errors, []);
    const wrong = characterDir({ id: '_template', manifest: { ...manifest(), id: 'blob', author: TEMPLATE_AUTHOR } });
    assert.match(checkCharacterFolder(wrong).errors.join('\n'), /manifest\.id: must be "template", the id of the starter/);
  });
});
