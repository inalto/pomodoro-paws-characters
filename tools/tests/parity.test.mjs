// Parity with the app.
//
// lib/pkc.mjs and lib/palette.mjs are ports of the app's own TypeScript sources. When the app's
// repository is checked out next to this one, this test loads the originals and runs both sides
// on every character here and on every fixture: the two validators must give the same list of
// problems, word for word, and the two sanitizers must leave the same tree.
//
// Where it looks for the app, in order: $PKC_APP_REPO, the parent folder (this repository lives
// inside the app's working copy during development), ../pomodoro-paws (two clones side by side).
// Without the app (in CI, for instance) the test is skipped, with a message that says so.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { after, describe, test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { makeBundle } from '../lib/bundle-format.mjs';
import { ENGINE_CSS } from '../lib/engine-css.mjs';
import { REPO_ROOT, expected } from '../lib/generate.mjs';
import * as palette from '../lib/palette.mjs';
import * as pkc from '../lib/pkc.mjs';
import { APP_DOCTYPE_RE, APP_RESERVED_NAMES, BUNDLED_IDS, LIMITS, checkCharacterFolder, checkId, checkRepoManifest, checkRepoSvg, listCharacterFolders } from '../lib/repo-rules.mjs';
import { escapeXml, parseXml, serialize } from '../lib/xml.mjs';
import { CASES, DROPPED_BY_APP, IMPORT_CASES, SVG, add, heavyBundleSvg, manifest as goodManifest, useBomb } from './fixtures.mjs';
import { characterDir } from './helpers.mjs';

const useBombBody = useBomb;
const VALIDATOR = path.join('src', 'characters', 'validate.ts');

function findApp() {
  const candidates = [process.env.PKC_APP_REPO, path.resolve(REPO_ROOT, '..'), path.resolve(REPO_ROOT, '..', 'pomodoro-paws')];
  for (const dir of candidates) {
    if (dir && existsSync(path.join(dir, VALIDATOR))) return dir;
  }
  return null;
}

/**
 * Loads the app's validator, engine helpers and palette. TypeScript and jsdom come from the
 * app's own node_modules; the sources are transpiled to a temporary folder, never changed.
 * @returns {Promise<{ skip: string } | { app: string, validate: any, engine: any, palette: any, cleanup: () => void }>}
 */
async function loadApp() {
  const app = findApp();
  if (!app) {
    return { skip: 'the app repository is not here (looked in $PKC_APP_REPO, .. and ../pomodoro-paws): parity with the app was NOT checked' };
  }
  const require = createRequire(path.join(app, 'package.json'));
  let ts;
  let JSDOM;
  try {
    ts = require('typescript');
    ({ JSDOM } = require('jsdom'));
  } catch {
    return { skip: `the app is at ${app} but its dependencies are not installed (run "npm ci" there): parity with the app was NOT checked` };
  }

  const out = mkdtempSync(path.join(os.tmpdir(), 'pkc-parity-'));
  // The transpiled files may import packages (the app's own "vue", for one): let them find the
  // app's node_modules, through a link that is removed with the folder.
  try {
    symlinkSync(path.join(app, 'node_modules'), path.join(out, 'node_modules'), 'junction');
  } catch {
    // Without the link only the files that import no package can be loaded.
  }
  const src = path.join(app, 'src');
  const done = new Map();
  /** Transpiles one source file and everything it imports; returns the path of the output. */
  const transpile = (file) => {
    if (done.has(file)) return done.get(file);
    const target = path.join(out, `${path.relative(src, file).replace(/\.ts$/, '')}.mjs`);
    done.set(file, target);
    const js = ts
      .transpileModule(readFileSync(file, 'utf8'), {
        compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
      })
      .outputText // The app lists its own characters with Vite's import.meta.glob, which Node does not have:
      // here that list is empty (the ids are compared separately, from the folders).
      .replace(/import\.meta\.glob\(/g, '((..._) => ({}))(');
    const linked = js.replace(/(\bfrom\s+|\bimport\s*\(\s*|\bimport\s+)(['"])([^'"]+)\2/g, (whole, keyword, quote, specifier) => {
      // Vite's "?raw": the text of the file, as the default export.
      if (specifier.startsWith('.') && specifier.endsWith('?raw')) {
        const raw = path.resolve(path.dirname(file), specifier.slice(0, -'?raw'.length));
        const copy = path.join(out, 'raw', `${path.relative(src, raw).split(path.sep).join('__')}.mjs`);
        mkdirSync(path.dirname(copy), { recursive: true });
        writeFileSync(copy, `export default ${JSON.stringify(readFileSync(raw, 'utf8'))};\n`, 'utf8');
        let relative = path.relative(path.dirname(target), copy).split(path.sep).join('/');
        if (!relative.startsWith('.')) relative = `./${relative}`;
        return `${keyword}${quote}${relative}${quote}`;
      }
      let base = null;
      if (specifier.startsWith('.')) base = path.resolve(path.dirname(file), specifier);
      else if (specifier.startsWith('@/')) base = path.join(src, specifier.slice(2));
      if (base === null) return whole;
      const source = [`${base}.ts`, path.join(base, 'index.ts'), base].find((candidate) => existsSync(candidate) && candidate.endsWith('.ts'));
      if (!source) throw new Error(`parity: cannot resolve "${specifier}" imported by ${file}`);
      let relative = path.relative(path.dirname(target), transpile(source)).split(path.sep).join('/');
      if (!relative.startsWith('.')) relative = `./${relative}`;
      return `${keyword}${quote}${relative}${quote}`;
    });
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, linked, 'utf8');
    return target;
  };

  const validatePath = transpile(path.join(app, VALIDATOR));
  const enginePath = transpile(path.join(src, 'characters', 'engine.ts'));
  const palettePath = transpile(path.join(src, 'characters', 'palette.ts'));
  // The app parses with the browser's DOMParser; in its own test-suite that is jsdom's.
  const { window } = new JSDOM('');
  globalThis.DOMParser = window.DOMParser;
  globalThis.XMLSerializer = window.XMLSerializer;
  // The import of a character ("Aggiungi personaggio"): newer than the validator, so optional here.
  let transfer = null;
  const transferSource = path.join(src, 'characters', 'transfer.ts');
  if (existsSync(transferSource)) transfer = await import(pathToFileURL(transpile(transferSource)).href);
  return {
    app,
    transfer,
    validate: await import(pathToFileURL(validatePath).href),
    engine: await import(pathToFileURL(enginePath).href),
    palette: await import(pathToFileURL(palettePath).href),
    cleanup: () => {
      // Take the link out first: removing the folder must never reach into the app's node_modules.
      try {
        unlinkSync(path.join(out, 'node_modules'));
      } catch {
        // There was no link.
      }
      rmSync(out, { recursive: true, force: true });
    },
  };
}

/** The same form as lib/xml.mjs `serialize`, for a DOM tree. */
function serializeDom(el) {
  const attrs = Array.from(el.attributes, (a) => ` ${a.name}="${escapeXml(a.value)}"`).join('');
  const inner = Array.from(el.children, serializeDom).join('');
  return inner ? `<${el.tagName}${attrs}>${inner}</${el.tagName}>` : `<${el.tagName}${attrs}/>`;
}

const loaded = await loadApp();
const skip = 'skip' in loaded ? loaded.skip : false;
if (skip) console.log(`\nPARITY SKIPPED: ${skip}\n`);
after(() => {
  if (!skip) loaded.cleanup();
});

/** Every character here, then every fixture. */
function corpus() {
  const charactersDir = path.join(REPO_ROOT, 'characters');
  const fromRepo = listCharacterFolders(charactersDir).folders.map((folder) => {
    const check = checkCharacterFolder(path.join(charactersDir, folder));
    return { name: `characters/${folder}`, svg: check.svgText, manifest: check.manifest };
  });
  return [...fromRepo, ...CASES.map((c) => ({ name: `fixture: ${c.name}`, svg: c.svg, manifest: c.manifest }))];
}

describe('parity with the app', { skip }, () => {
  test('the app\'s validator and this one give the same problems, word for word', () => {
    let compared = 0;
    for (const item of corpus()) {
      const theirs = loaded.validate.validateCharacter(item.svg, item.manifest);
      const ours = pkc.validateCharacter(item.svg, item.manifest);
      assert.deepEqual(ours, theirs, item.name);
      compared += 1;
    }
    assert.ok(compared > 150, `only ${compared} cases compared`);
  });

  test('every character here is valid for the app', () => {
    for (const item of corpus().filter((c) => c.name.startsWith('characters/'))) {
      assert.deepEqual(loaded.validate.validateCharacter(item.svg, item.manifest), [], item.name);
    }
  });

  test('the app\'s sanitizer and this one leave the same tree', () => {
    for (const item of corpus()) {
      if (typeof item.svg !== 'string') continue;
      const theirs = loaded.engine.sanitizeSvg(item.svg);
      const root = pkc.parseSvg(item.svg);
      assert.equal(root === null, theirs === null, item.name);
      if (!root) continue;
      pkc.sanitizeTree(root);
      assert.equal(serialize(root), serializeDom(theirs), item.name);
    }
  });

  test('the drawn-element count is the app\'s, number for number', () => {
    const bodies = [
      '<rect/><rect/>',
      '<g id="a"><rect/></g><use href="#a"/>',
      '<g id="a"><rect/></g><use xlink:href="#a"/><use href="#a"/>',
      '<g id="a"><rect/></g><g id="b"><use href="#a"/><use href="#a"/></g><use href="#b"/>',
      '<clipPath id="c"><rect/><rect/></clipPath><rect clip-path="url(#c)"/><rect style="mask:url( #c )"/>',
      '<linearGradient id="g"><stop/></linearGradient><rect fill="url(#g)"/>',
      '<g id="a"><use href="#a"/></g>',
      '<g id="a"><use href="#b"/></g><g id="b"><use href="#a"/></g>',
      '<clipPath id="c"><rect clip-path="url(#c)"/></clipPath>',
      '<use href="#missing"/><use href="https://example.com/x#a"/><use href=" #a"/><g id="a"/>',
      `${'<g>'.repeat(300)}${'</g>'.repeat(300)}`,
      `${'<g>'.repeat(256)}${'</g>'.repeat(256)}`,
      useBombBody(7, 10),
      useBombBody(3, 10),
    ];
    for (const body of bodies) {
      const text = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">${body}</svg>`;
      const theirs = loaded.validate.drawnElementCount(loaded.engine.parseSvg(text));
      const ours = pkc.drawnElementCount(pkc.parseSvg(text));
      assert.ok(Object.is(ours, theirs), `${body.slice(0, 60)}: ${ours} vs ${theirs}`);
    }
  });

  test('the app\'s sanitizer drops comments, processing instructions and CDATA, and this side sees them', () => {
    for (const item of DROPPED_BY_APP) {
      const cleaned = loaded.transfer?.sanitizeCharacterSvg(item.svg);
      assert.equal(typeof cleaned, 'string', item.name);
      assert.doesNotMatch(cleaned, item.marker, item.name);
      assert.match(item.svg, item.marker, item.name);
      const parsed = parseXml(item.svg);
      assert.ok(parsed.comments + parsed.processingInstructions.length + parsed.cdataSections === 1, item.name);
    }
  });

  test('the app\'s sanitizer leaves every character here untouched', () => {
    for (const item of corpus().filter((c) => c.name.startsWith('characters/'))) {
      const untouched = loaded.engine.parseSvg(item.svg);
      const cleaned = loaded.engine.sanitizeSvg(item.svg);
      assert.equal(serializeDom(cleaned), serializeDom(untouched), item.name);
    }
  });

  test('the format constants are the same', () => {
    const { engine } = loaded;
    assert.equal(pkc.PKC_MAX_DRAWN_ELEMENTS, engine.PKC_MAX_DRAWN_ELEMENTS);
    assert.equal(pkc.PKC_VERSION, engine.PKC_VERSION);
    assert.equal(pkc.PKC_VIEWBOX, engine.PKC_VIEWBOX);
    assert.equal(pkc.PKC_MAX_BYTES, engine.PKC_MAX_BYTES);
    assert.equal(pkc.SVG_NS, engine.SVG_NS);
    assert.equal(pkc.DEFAULT_EYE_RANGE, engine.DEFAULT_EYE_RANGE);
    assert.deepEqual(pkc.PKC_STATES, [...engine.PKC_STATES]);
    assert.deepEqual(pkc.PKC_ANIMS, [...engine.PKC_ANIMS]);
    assert.deepEqual([...pkc.PKC_ALLOWED_ELEMENTS].sort(), [...engine.PKC_ALLOWED_ELEMENTS].sort());
    assert.deepEqual([...pkc.PKC_ALLOWED_FUNCTIONS].sort(), [...engine.PKC_ALLOWED_FUNCTIONS].sort());
    assert.equal(palette.NAME_RE.source, loaded.palette.NAME_RE.source);
    assert.deepEqual(palette.DERIVED_SUFFIXES, [...loaded.palette.DERIVED_SUFFIXES]);
  });

  test('unsafe attributes are judged the same way', () => {
    const names = ['fill', 'style', 'href', 'xlink:href', 'src', 'onclick', 'ONLOAD', 'xml:base', 'transform', 'd', 'cursor', 'data-pk-fill'];
    const values = [
      '', '#a', ' #a', 'a.svg#b', 'https://example.com/', 'url(#a)', 'url( #a )', "url('#a')", 'url(a)', 'URL(https://x)', 'javascript:x', 'java script:x',
      'data:x', '@import x', 'expression(1)', 'fill:red', 'fill:"red"', "fill:'red'", '--x:1', 'a:b;--x:1', 'fill:\\72 ed', 'var(--pk-a, #fff)',
      'rgb(1,2,3)', 'hsla(1,2%,3%,.4)', 'calc(1 + 2)', 'translate(1 2) rotate(3)', 'image-set(x)', '-webkit-image-set(x)', 'blur(2px)', 'M0 0L1 1', 'none',
    ];
    for (const name of names) {
      for (const value of values) {
        assert.equal(pkc.isUnsafeAttribute(name, value), loaded.engine.isUnsafeAttribute(name, value), `${name}=${JSON.stringify(value)}`);
      }
    }
  });

  test('colours are derived the same way', () => {
    const colors = ['#000000', '#ffffff', '#f4b27e', '#4d4744', '#2b201b', '#fbe6c8', '#a17b5c', '#e8604c', '#7f9be0', '#808080', '#4c4c4c', '#4d4d4d', '#123456', '#fedcba', '#00ff00'];
    for (const color of colors) {
      for (const suffix of ['dark', 'light', 'ink']) {
        assert.equal(palette.shade(color, suffix), loaded.palette.shade(color, suffix), `${color} ${suffix}`);
      }
      assert.equal(palette.normalizeHex(color.toUpperCase()), loaded.palette.normalizeHex(color.toUpperCase()));
    }
    for (const value of ['#abc', ' #ABCDEF ', 'red', '#12345', 7, null]) {
      assert.equal(palette.normalizeHex(value), loaded.palette.normalizeHex(value), String(value));
      assert.equal(palette.isHexColor(value), loaded.palette.isHexColor(value), String(value));
    }
    for (const ref of ['fur', 'fur-dark', 'ear-inner-light', 'ink', 'a-ink']) {
      assert.equal(palette.baseSlot(ref), loaded.palette.baseSlot(ref), ref);
      assert.equal(palette.isDerivedName(ref), loaded.palette.isDerivedName(ref), ref);
    }
  });

  test('the small parsers agree', () => {
    for (const value of [null, '', '4', '4 5', '4,5', ' 3.5 ', '1 2 3', '-1', 'x', '0', '0 0', '20', '21']) {
      assert.deepEqual(pkc.parseEyeRange(value), loaded.engine.parseEyeRange(value), String(value));
      assert.deepEqual(pkc.parseOrigin(value), loaded.engine.parseOrigin(value), String(value));
    }
  });

  test('the stylesheet of "npm run play" is the engine\'s own', () => {
    assert.equal(ENGINE_CSS, loaded.engine.ENGINE_CSS);
  });

  test('the ids of the characters that ship with the app are the ones refused here', () => {
    const folders = readdirSync(path.join(loaded.app, 'src', 'characters'), { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && !entry.name.startsWith('_') && existsSync(path.join(loaded.app, 'src', 'characters', entry.name, 'manifest.json')))
      .map((entry) => entry.name);
    assert.deepEqual([...BUNDLED_IDS].sort(), folders.sort());
  });
});

// The app's import ("Personalizza → Aggiungi personaggio", src/characters/transfer.ts) has a few
// rules of its own on top of the validator. A character published here must get through it.
const noImport = skip || (loaded.transfer ? false : 'this version of the app has no src/characters/transfer.ts: its import was NOT checked');
if (!skip && noImport) console.log(`\nPARITY, IMPORT SKIPPED: ${noImport}\n`);

describe('parity with the app\'s import', { skip: noImport }, () => {
  const file = (name, text) => ({ name, text });

  test('the limits and reserved names are the app\'s', () => {
    const { transfer } = loaded;
    assert.equal(LIMITS.bundleBytes, transfer.PKC_BUNDLE_MAX_BYTES);
    assert.equal(transfer.PKC_BUNDLE_EXTENSION, '.pkc.json');
    assert.ok(LIMITS.idLength <= transfer.MAX_ID_LENGTH);
    assert.ok(LIMITS.textLength <= transfer.MAX_TEXT_LENGTH);
    // "__proto__" is not a valid name anywhere; the others must be refused by name.
    assert.deepEqual([...transfer.RESERVED_NAMES].filter((name) => palette.NAME_RE.test(name)).sort(), [...APP_RESERVED_NAMES].sort());
  });

  test('a bundle written here has the form the app writes', () => {
    const m = goodManifest();
    assert.equal(makeBundle(m, SVG), loaded.transfer.bundleText({ manifest: m, svg: SVG }));
  });

  test('the app accepts every bundle published here, and leaves the drawing as it is', () => {
    const { bundles } = expected(REPO_ROOT);
    let checked = 0;
    for (const [rel, text] of bundles) {
      if (rel === 'bundles/index.json') continue;
      const result = loaded.transfer.readCharacterFiles([file(path.basename(rel), text)]);
      assert.deepEqual(result.ok ? [] : result.errors, [], rel);
      const original = JSON.parse(text);
      assert.deepEqual(result.character.manifest, original.manifest, rel);
      // The app stores what its sanitizer returns: the same tree as the file, nothing stripped.
      assert.equal(serializeDom(loaded.engine.parseSvg(result.character.svg)), serializeDom(loaded.engine.parseSvg(original.svg)), rel);
      assert.equal(loaded.transfer.collisionOf(original.manifest.id, {}), 'new', rel);
      checked += 1;
    }
    assert.ok(checked > 0);
  });

  test('the app accepts the two loose files of every character here, the starter included', () => {
    const charactersDir = path.join(REPO_ROOT, 'characters');
    for (const folder of listCharacterFolders(charactersDir).folders) {
      const check = checkCharacterFolder(path.join(charactersDir, folder));
      const result = loaded.transfer.readCharacterFiles([file('character.svg', check.svgText), file('manifest.json', check.manifestText)]);
      assert.deepEqual(result.ok ? [] : result.errors, [], folder);
    }
  });

  test('what the app\'s import refuses on top of the validator is refused here too', () => {
    const cases = [
      { name: 'a slot called constructor', manifest: { ...goodManifest(), colors: goodManifest().colors.map((c, i) => (i === 0 ? { ...c, slot: 'constructor' } : c)) }, svg: SVG.replaceAll(`"${goodManifest().colors[0].slot}`, '"constructor') },
      { name: 'the word DOCTYPE in a comment', manifest: goodManifest(), svg: SVG.replace('>', '><!-- <!DOCTYPE svg> -->') },
      { name: 'the word ENTITY in a comment', manifest: goodManifest(), svg: SVG.replace('>', '><!-- <!ENTITY x "y"> -->') },
    ];
    for (const item of cases) {
      // Each case is fine for the validator alone: that is the point.
      assert.deepEqual(loaded.validate.validateCharacter(item.svg, item.manifest), [], item.name);
      const theirs = loaded.transfer.checkCharacter(item.svg, item.manifest);
      assert.equal(theirs.ok, false, item.name);
      const ours = [...checkRepoManifest(item.manifest, item.manifest.id), ...checkRepoSvg(item.svg)];
      assert.ok(ours.length > 0, `${item.name}: the app refuses it, this repository does not`);
    }
    assert.equal(APP_DOCTYPE_RE.source, '<!\\s*(DOCTYPE|ENTITY)');
  });

  /** Everything this repository says about a character, as one list. */
  const ours = (item) => {
    const id = typeof item.manifest?.id === 'string' ? item.manifest.id : 'blob';
    return {
      validator: pkc.validateCharacter(item.svg, item.manifest),
      manifest: checkRepoManifest(item.manifest, id),
      svg: checkRepoSvg(item.svg),
    };
  };

  test('every rule the app\'s import adds is a rule here, each one exercised by a fixture', () => {
    for (const item of IMPORT_CASES) {
      const theirs = loaded.transfer.checkCharacter(item.svg, item.manifest);
      assert.equal(theirs.ok, false, `${item.name}: the app accepts it`);
      const found = ours(item);
      assert.ok(found[item.repo].length > 0, `${item.name}: the app refuses it, this repository's ${item.repo} rules do not`);
    }
  });

  test('nothing the app refuses gets through here, on every fixture and every character', () => {
    for (const item of [...corpus(), ...IMPORT_CASES.map((c) => ({ name: c.name, svg: c.svg, manifest: c.manifest }))]) {
      if (typeof item.svg !== 'string' || item.manifest === null) continue;
      const theirs = loaded.transfer.checkCharacter(item.svg, item.manifest);
      if (theirs.ok) continue;
      const all = Object.values(ours(item)).flat();
      assert.ok(all.length > 0, `${item.name}: the app refuses it (${theirs.errors[0]}), this repository does not`);
    }
  });

  test('the plain direction marks are allowed by the app (and this repository is stricter)', () => {
    const rlm = String.fromCodePoint(0x200f);
    const item = { svg: SVG, manifest: { ...goodManifest(), author: `Ada${rlm}` } };
    assert.equal(loaded.transfer.checkCharacter(item.svg, item.manifest).ok, true);
    assert.ok(checkRepoManifest(item.manifest, 'blob').some((p) => /invisible/.test(p)));
  });

  test('a bundle over 80 KB is refused by the app and here, while the two loose files are not', () => {
    const svg = heavyBundleSvg();
    const m = goodManifest();
    assert.ok(Buffer.byteLength(svg) < pkc.PKC_MAX_BYTES);
    const bundle = makeBundle(m, svg);
    assert.ok(Buffer.byteLength(bundle) > LIMITS.bundleBytes);
    const theirs = loaded.transfer.readCharacterFiles([file('blob.pkc.json', bundle)]);
    assert.equal(theirs.ok, false);
    assert.equal(theirs.errors.length, 1);
    assert.match(theirs.errors[0], /80/);
    // The loose pair is under the limit for the app (this repository still refuses the bundle).
    assert.equal(loaded.transfer.readCharacterFiles([file('character.svg', svg), file('manifest.json', JSON.stringify(m))]).ok, true);
    const check = checkCharacterFolder(characterDir({ svg }));
    assert.match(check.errors.join('\n'), /bundle: blob\.pkc\.json would be \d+ bytes, the limit is 81920/);
  });

  test('the app strips what this repository refuses or tolerates, never the other way round', () => {
    // CDATA and processing instructions are refused here (they would be dropped); a comment is allowed.
    assert.ok(checkRepoSvg(add('<desc><![CDATA[x]]></desc>')).some((p) => /CDATA/.test(p)));
    assert.ok(checkRepoSvg(add('<?pi x?>')).some((p) => /processing instructions/.test(p)));
    assert.deepEqual(checkRepoSvg(add('<!-- fine -->')), []);
    const cleaned = loaded.transfer.sanitizeCharacterSvg(add('<!-- fine -->'));
    assert.doesNotMatch(cleaned, /fine/);
  });
});
