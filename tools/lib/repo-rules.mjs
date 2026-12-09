// The rules of this repository, on top of PKC v1 (lib/pkc.mjs).
//
// PKC v1 says what the app can load. These rules say what this repository publishes:
// one folder per character, a free licence with a named author, nothing that the app's
// sanitizer would strip, and a small quality bar. CONTRIBUTING.md lists them all; every
// rule stated there is enforced here.
import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { NAME_RE } from './palette.mjs';
import { PKC_MAX_BYTES, PKC_STATES, byteLength, parseSvg, sanitizeTree, validateCharacter } from './pkc.mjs';
import { descendants, getAttribute, parseXml } from './xml.mjs';
import { makeBundle } from './bundle-format.mjs';

/** The only licence a community character may carry. */
export const CHARACTER_LICENSE = 'CC-BY-4.0';

/** The characters that ship inside the app: their ids are taken. */
export const BUNDLED_IDS = ['cat', 'dog', 'bunny', 'fox', 'bear', 'penguin', 'cactus', 'sprout', 'sunflower', 'tomato'];

/**
 * Names the app's import refuses anywhere (id, colour slot, variant group, option): as object
 * keys they would reach Object.prototype. The app's list (src/characters/transfer.ts,
 * RESERVED_NAMES) also has "__proto__", which the name rule already excludes.
 */
export const APP_RESERVED_NAMES = ['constructor', 'prototype'];

/** Ids that would collide with something else: the starter, the index, Windows device names. */
export const OTHER_RESERVED_IDS = [
  ...APP_RESERVED_NAMES,
  'template', 'index', 'con', 'prn', 'aux', 'nul',
  'com0', 'com1', 'com2', 'com3', 'com4', 'com5', 'com6', 'com7', 'com8', 'com9',
  'lpt0', 'lpt1', 'lpt2', 'lpt3', 'lpt4', 'lpt5', 'lpt6', 'lpt7', 'lpt8', 'lpt9',
];

export const TEMPLATE_FOLDER = '_template';
export const TEMPLATE_ID = 'template';

export const LIMITS = {
  /** `character.svg`: the app's own limit. */
  svgBytes: PKC_MAX_BYTES,
  manifestBytes: 8 * 1024,
  /** `<id>.pkc.json`, the file a user downloads. */
  bundleBytes: 80 * 1024,
  idLength: 32,
  /** Name, author and every label. */
  textLength: 60,
};

/** Files larger than this are not even opened. */
const READ_CAP = 1024 * 1024;

/** Ids here are also file names: words of lower-case letters and digits, joined by single dashes. */
const REPO_ID_RE = NAME_RE;

const FILES = ['character.svg', 'manifest.json'];

const MANIFEST_KEYS = ['pkc', 'id', 'name', 'kind', 'author', 'license', 'colors', 'variants'];
const COLOR_KEYS = ['slot', 'label', 'default', 'presets'];
const VARIANT_KEYS = ['group', 'label', 'default', 'options'];
const OPTION_KEYS = ['id', 'label'];

/** Authors that are clearly a placeholder, not a person. */
const PLACEHOLDER_AUTHOR_RE = /^(your name|il tuo nome|todo|tbd|author|autore|anonymous|anonimo|n\/?a|\?+|x+)$/i;

/**
 * The author of the starter. It is a placeholder on purpose: a hand copy of characters/_template
 * that keeps it is refused like any other placeholder, so nobody is credited by accident.
 */
export const TEMPLATE_AUTHOR = 'Il tuo nome';

export const AUTHOR_PROBLEM = 'put the name you want to be credited with (CC BY 4.0 needs one; a nickname is fine)';

/**
 * Why a name cannot be the credit of a character, or `null` when it can. Used by the validator
 * and by "npm run new", so that the scaffold never writes an author the validator refuses.
 * @param {unknown} author
 * @returns {string | null}
 */
export function authorProblem(author) {
  if (typeof author !== 'string' || author.trim() === '' || PLACEHOLDER_AUTHOR_RE.test(author.trim())) return AUTHOR_PROBLEM;
  return null;
}

function isDict(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Problems with an id as a name in this repository (the app's own id rule is checked by PKC).
 * @returns {string[]}
 */
export function checkId(id) {
  const errors = [];
  if (typeof id !== 'string' || !REPO_ID_RE.test(id)) {
    errors.push(`id: "${id}" must be lower-case letters and digits, in words joined by single dashes, starting with a letter (a-z, 0-9, -)`);
    return errors;
  }
  if (id.length < 2 || id.length > LIMITS.idLength) errors.push(`id: "${id}" must be 2 to ${LIMITS.idLength} characters long`);
  if (BUNDLED_IDS.includes(id)) errors.push(`id: "${id}" is taken by a character that ships with the app (${BUNDLED_IDS.join(', ')})`);
  if (OTHER_RESERVED_IDS.includes(id)) errors.push(`id: "${id}" is reserved`);
  return errors;
}

/** Control characters, and the invisible characters that reorder or hide text (code point ranges). */
const INVISIBLE = [[0x00, 0x1f], [0x7f, 0x9f], [0x200b, 0x200f], [0x2028, 0x202e], [0x2066, 0x2069], [0xfeff, 0xfeff]];

function hasInvisible(value) {
  for (const char of value) {
    const code = char.codePointAt(0);
    if (INVISIBLE.some(([from, to]) => code >= from && code <= to)) return true;
  }
  return false;
}

function checkText(value, at, errors) {
  if (typeof value !== 'string' || value.trim() === '') return; // PKC already says "required"
  if (value !== value.trim()) errors.push(`${at}: must not start or end with a space`);
  if (hasInvisible(value)) {
    errors.push(`${at}: must be one line of plain text (no control or invisible characters)`);
  }
  if ([...value].length > LIMITS.textLength) errors.push(`${at}: must be at most ${LIMITS.textLength} characters`);
}

/** A slot, group or option name the app's import would refuse. */
function checkName(value, at, errors) {
  if (APP_RESERVED_NAMES.includes(value)) errors.push(`${at}: "${value}" is a reserved name (the app refuses it): use another`);
}

function checkKeys(object, allowed, at, errors) {
  for (const key of Object.keys(object)) {
    if (!allowed.includes(key)) errors.push(`${at}: unknown field "${key}" (allowed: ${allowed.join(', ')})`);
  }
}

/**
 * The repository's rules for a manifest (licence, author, ids, shape).
 * @param {unknown} manifest
 * @param {string} folder name of the character's folder
 * @returns {string[]}
 */
export function checkRepoManifest(manifest, folder) {
  const errors = [];
  if (!isDict(manifest)) return errors; // PKC already says so
  const template = folder === TEMPLATE_FOLDER;
  const expectedId = template ? TEMPLATE_ID : folder;

  if (manifest.id !== expectedId) {
    errors.push(`manifest.id: must be "${expectedId}", ${template ? 'the id of the starter' : 'the name of the folder'}`);
  }
  if (!template && typeof manifest.id === 'string') {
    for (const problem of checkId(manifest.id)) errors.push(`manifest.${problem}`);
  }
  if (manifest.license !== CHARACTER_LICENSE) {
    errors.push(`manifest.license: must be "${CHARACTER_LICENSE}" (every character in this repository is CC BY 4.0, see LICENSE-CHARACTERS.md)`);
  }
  if (template) {
    if (manifest.author !== TEMPLATE_AUTHOR) {
      errors.push(`manifest.author: the starter keeps the placeholder "${TEMPLATE_AUTHOR}" (a copy made by hand must not credit anybody by accident)`);
    }
  } else if (typeof manifest.author === 'string' && manifest.author.trim() !== '' && authorProblem(manifest.author) !== null) {
    // An empty author is PKC's "required".
    errors.push(`manifest.author: ${AUTHOR_PROBLEM}`);
  }

  checkKeys(manifest, MANIFEST_KEYS, 'manifest', errors);
  checkText(manifest.name, 'manifest.name', errors);
  checkText(manifest.author, 'manifest.author', errors);
  checkText(manifest.license, 'manifest.license', errors);

  if (Array.isArray(manifest.colors)) {
    if (manifest.colors.length === 0) {
      errors.push('manifest.colors: at least one color slot is required here (a character the user cannot recolor is not much fun)');
    }
    manifest.colors.forEach((entry, i) => {
      if (!isDict(entry)) return;
      checkName(entry.slot, `manifest.colors[${i}].slot`, errors);
      checkKeys(entry, COLOR_KEYS, `manifest.colors[${i}]`, errors);
      checkText(entry.label, `manifest.colors[${i}].label`, errors);
    });
  }
  if (Array.isArray(manifest.variants)) {
    manifest.variants.forEach((entry, i) => {
      if (!isDict(entry)) return;
      checkName(entry.group, `manifest.variants[${i}].group`, errors);
      checkKeys(entry, VARIANT_KEYS, `manifest.variants[${i}]`, errors);
      checkText(entry.label, `manifest.variants[${i}].label`, errors);
      if (!Array.isArray(entry.options)) return;
      entry.options.forEach((option, j) => {
        if (!isDict(option)) return;
        checkName(option.id, `manifest.variants[${i}].options[${j}].id`, errors);
        checkKeys(option, OPTION_KEYS, `manifest.variants[${i}].options[${j}]`, errors);
        checkText(option.label, `manifest.variants[${i}].options[${j}].label`, errors);
      });
    });
  }
  return errors;
}

/** The app's own test on the raw text of an added character (src/characters/transfer.ts, checkCharacter). */
export const APP_DOCTYPE_RE = /<!\s*(DOCTYPE|ENTITY)/i;

/**
 * The repository's rules for the drawing: nothing the app would strip, nothing a parser could
 * read in two ways, and a reaction to every timer state.
 * @param {string} svgText
 * @returns {string[]}
 */
export function checkRepoSvg(svgText) {
  const errors = [];
  if (typeof svgText !== 'string' || svgText.trim() === '') return errors; // PKC already says so
  if (svgText.charCodeAt(0) === 0xfeff) errors.push('svg: starts with a byte-order mark: save it as UTF-8 without BOM');

  let parsed;
  try {
    parsed = parseXml(svgText);
  } catch (error) {
    // PKC reports "not a well-formed SVG document"; say where.
    errors.push(`svg: the XML parser stopped: ${String(error?.message ?? error).split('\n')[0]}`);
    return errors;
  }
  if (parsed.hasDoctype) {
    errors.push('svg: a <!DOCTYPE> is not allowed (it can define entities, which parsers expand in different ways)');
  } else if (APP_DOCTYPE_RE.test(svgText)) {
    // The app's import looks for these words in the raw text, comments included.
    errors.push('svg: the text "<!DOCTYPE" or "<!ENTITY" appears in the file, also inside a comment: the app refuses the file, remove it');
  }
  if (parsed.processingInstructions.length > 0) {
    errors.push(`svg: processing instructions are not allowed (<?${parsed.processingInstructions[0]} …?>)`);
  }
  if (parsed.cdataSections > 0) {
    errors.push('svg: CDATA sections are not allowed (the app drops them: write the text out, escaping & and <)');
  }
  // Comments are fine: the app drops them too, but they carry nothing a reviewer must see run.

  const root = parseSvg(svgText);
  if (!root) return errors;

  // What is reviewed is what runs: the file must go through the app's sanitizer unchanged.
  const stripped = sanitizeTree(parseSvg(svgText));
  if (stripped.length > 0) {
    const shown = stripped.slice(0, 5).join('; ') + (stripped.length > 5 ? `; and ${stripped.length - 5} more` : '');
    errors.push(`svg: the app's sanitizer would strip ${stripped.length} thing(s) from this file (${shown}): a character here must pass through it unchanged`);
  }

  // Every timer state must look different from idle: something appears, or something goes away.
  const differs = new Set();
  for (const el of [root, ...descendants(root)]) {
    const value = getAttribute(el, 'data-pk-state');
    if (value === null) continue;
    const states = value.split(/\s+/).filter(Boolean);
    for (const state of PKC_STATES) {
      if (states.includes(state) !== states.includes('idle')) differs.add(state);
    }
  }
  for (const state of PKC_STATES) {
    if (state === 'idle' || differs.has(state)) continue;
    errors.push(`svg: the "${state}" state looks exactly like idle: give it a prop or an expression (an element with data-pk-state that is shown in "${state}" and not in "idle", or the other way round)`);
  }
  return errors;
}

/**
 * @typedef {object} CharacterCheck
 * @property {string} folder
 * @property {string} dir
 * @property {string[]} errors every problem, PKC and repository rules together; empty = valid
 * @property {string | null} svgText `character.svg`, line endings normalized to LF
 * @property {string | null} manifestText `manifest.json`, line endings normalized to LF
 * @property {any} manifest the parsed manifest, or `null`
 */

function readText(file, label, limit, errors) {
  let stat;
  try {
    stat = lstatSync(file);
  } catch {
    errors.push(`folder: ${label} is missing`);
    return null;
  }
  if (!stat.isFile()) {
    errors.push(`folder: ${label} must be a regular file (not a link or a folder)`);
    return null;
  }
  if (stat.size > READ_CAP) {
    errors.push(`folder: ${label} is ${stat.size} bytes, far beyond the limit of ${limit}`);
    return null;
  }
  const bytes = readFileSync(file);
  let text;
  try {
    text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch {
    errors.push(`folder: ${label} is not valid UTF-8`);
    return null;
  }
  // Git stores these files with LF (see .gitattributes): a Windows checkout must not change the result.
  return text.replace(/\r\n?/g, '\n');
}

/**
 * Checks one character folder against PKC v1 and the rules of this repository.
 * Reads the two files and nothing else; nothing inside the folder is ever executed.
 * @param {string} dir path of `characters/<id>` (or of any folder with the two files)
 * @returns {CharacterCheck}
 */
export function checkCharacterFolder(dir) {
  const folder = path.basename(path.resolve(dir));
  /** @type {CharacterCheck} */
  const result = { folder, dir, errors: [], svgText: null, manifestText: null, manifest: null };
  const { errors } = result;

  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    errors.push(`folder: "${dir}" does not exist or is not a folder`);
    return result;
  }

  if (folder !== TEMPLATE_FOLDER) {
    for (const problem of checkId(folder)) errors.push(`folder: the folder name is the character's ${problem}`);
  }
  for (const entry of entries.map((e) => e.name).sort()) {
    if (!FILES.includes(entry)) {
      errors.push(`folder: unexpected "${entry}": a character is exactly two files, ${FILES.join(' and ')}`);
    }
  }

  result.svgText = readText(path.join(dir, 'character.svg'), 'character.svg', LIMITS.svgBytes, errors);
  result.manifestText = readText(path.join(dir, 'manifest.json'), 'manifest.json', LIMITS.manifestBytes, errors);

  if (result.manifestText !== null) {
    const bytes = byteLength(result.manifestText);
    if (bytes > LIMITS.manifestBytes) errors.push(`manifest.json: file is ${bytes} bytes, the limit is ${LIMITS.manifestBytes}`);
    if (result.manifestText.charCodeAt(0) === 0xfeff) {
      errors.push('manifest.json: starts with a byte-order mark: save it as UTF-8 without BOM');
    } else {
      try {
        result.manifest = JSON.parse(result.manifestText);
      } catch (error) {
        errors.push(`manifest.json: not valid JSON (${String(error?.message ?? error).split('\n')[0]})`);
      }
    }
  }
  if (result.svgText === null || result.manifest === null) return result;

  errors.push(...validateCharacter(result.svgText, result.manifest));
  errors.push(...checkRepoManifest(result.manifest, folder));
  errors.push(...checkRepoSvg(result.svgText));

  if (errors.length === 0) {
    const bytes = byteLength(makeBundle(result.manifest, result.svgText));
    if (bytes > LIMITS.bundleBytes) {
      errors.push(`bundle: ${folder}.pkc.json would be ${bytes} bytes, the limit is ${LIMITS.bundleBytes} (simplify the drawing)`);
    }
  }
  return result;
}

/**
 * The folders under `characters/`, sorted; `problems` lists anything that should not be there.
 * @param {string} charactersDir
 * @returns {{ folders: string[], problems: string[] }}
 */
export function listCharacterFolders(charactersDir) {
  const folders = [];
  const problems = [];
  for (const entry of readdirSync(charactersDir, { withFileTypes: true })) {
    if (entry.isDirectory()) folders.push(entry.name);
    else problems.push(`characters/${entry.name}: only character folders belong in characters/`);
  }
  // Plain code-unit order: the same on every machine, whatever its locale.
  folders.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  return { folders, problems };
}
