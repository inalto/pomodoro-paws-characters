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
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { after, describe, test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { REPO_ROOT } from '../lib/generate.mjs';
import * as palette from '../lib/palette.mjs';
import * as pkc from '../lib/pkc.mjs';
import { checkCharacterFolder, listCharacterFolders } from '../lib/repo-rules.mjs';
import { escapeXml, serialize } from '../lib/xml.mjs';
import { CASES } from './fixtures.mjs';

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
  const src = path.join(app, 'src');
  const done = new Map();
  /** Transpiles one source file and everything it imports; returns the path of the output. */
  const transpile = (file) => {
    if (done.has(file)) return done.get(file);
    const target = path.join(out, `${path.relative(src, file).replace(/\.ts$/, '')}.mjs`);
    done.set(file, target);
    const js = ts.transpileModule(readFileSync(file, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    const linked = js.replace(/(\bfrom\s+|\bimport\s*\(\s*)(['"])([^'"]+)\2/g, (whole, keyword, quote, specifier) => {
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
  globalThis.DOMParser = new JSDOM('').window.DOMParser;
  return {
    app,
    validate: await import(pathToFileURL(validatePath).href),
    engine: await import(pathToFileURL(enginePath).href),
    palette: await import(pathToFileURL(palettePath).href),
    cleanup: () => rmSync(out, { recursive: true, force: true }),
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

  test('the app\'s sanitizer leaves every character here untouched', () => {
    for (const item of corpus().filter((c) => c.name.startsWith('characters/'))) {
      const untouched = loaded.engine.parseSvg(item.svg);
      const cleaned = loaded.engine.sanitizeSvg(item.svg);
      assert.equal(serializeDom(cleaned), serializeDom(untouched), item.name);
    }
  });

  test('the format constants are the same', () => {
    const { engine } = loaded;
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
});
