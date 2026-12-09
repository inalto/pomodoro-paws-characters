// PKC v1, as the app enforces it.
//
// This file is a faithful port of two files of the app (github.com/inalto/pomodoro-paws):
//   - src/characters/validate.ts  →  validateCharacter()
//   - src/characters/engine.ts    →  the format constants, the sanitizer and the small parsers
// Same checks, same limits, same messages, in the same order. The only difference is the tree
// it walks: the app uses the WebView's DOM, this uses tools/lib/xml.mjs.
//
// Do not add rules here. Rules that belong to this repository live in repo-rules.mjs.
// When the app's validator changes, change this file the same way: tools/tests/parity.test.mjs
// runs both on every character and every fixture and fails when they disagree.
import { closestWith, descendantWith, descendants, getAttribute, hasAttribute, parseXml, removeElement } from './xml.mjs';
import { NAME_RE, baseSlot, isDerivedName, isHexColor } from './palette.mjs';

// ---------------------------------------------------------------------------
// Format constants (engine.ts)
// ---------------------------------------------------------------------------

export const PKC_VERSION = 1;
export const PKC_VIEWBOX = '0 0 200 200';
export const PKC_MAX_BYTES = 60 * 1024;
/**
 * At most this many elements drawn, counting every copy a `<use>` makes (copies of copies too) and
 * every clip or mask a `clip-path` / `mask` reference draws. A few kilobytes of nested `<use>`
 * could otherwise ask for millions of shapes and freeze the page on every load.
 */
export const PKC_MAX_DRAWN_ELEMENTS = 2000;
export const PKC_STATES = ['idle', 'focus', 'break', 'done'];
export const PKC_ANIMS = ['breathe', 'sway', 'bob', 'wag', 'float', 'wiggle'];
export const SVG_NS = 'http://www.w3.org/2000/svg';

/** Elements a character may contain. Everything else is removed before the SVG touches the page. */
export const PKC_ALLOWED_ELEMENTS = new Set([
  'svg',
  'g',
  'path',
  'circle',
  'ellipse',
  'rect',
  'line',
  'polyline',
  'polygon',
  'defs',
  'linearGradient',
  'radialGradient',
  'stop',
  'clipPath',
  'mask',
  'use',
  'symbol',
  'title',
  'desc',
]);

/** Pupil travel (viewBox units) when an eye has no `data-pk-eye-range`. */
export const DEFAULT_EYE_RANGE = 4;

/**
 * The only CSS functions a character may use, in any attribute: colours, `var()` for the slot
 * variables, `calc()`, references inside the file and transforms. Everything else is refused,
 * which is what keeps out the functions that fetch (`image-set()`, `image()`, `cross-fade()`,
 * `element()`, `src()`, vendor-prefixed twins and whatever CSS adds next).
 */
export const PKC_ALLOWED_FUNCTIONS = new Set([
  'var', 'rgb', 'rgba', 'hsl', 'hsla', 'calc', 'url',
  'translate', 'translatex', 'translatey', 'scale', 'scalex', 'scaley', 'rotate',
  'skew', 'skewx', 'skewy', 'matrix',
]);

// ---------------------------------------------------------------------------
// Sanitizer (engine.ts)
// ---------------------------------------------------------------------------

/** True for attributes that could run code or fetch something: they never reach the page. */
export function isUnsafeAttribute(name, value) {
  const n = name.toLowerCase();
  if (n.startsWith('on')) return true;
  if (n === 'xml:base') return true;
  const local = n.includes(':') ? n.slice(n.indexOf(':') + 1) : n;
  if (local === 'href' || local === 'src') return !value.trim().startsWith('#');
  const v = value.toLowerCase();
  if (n === 'style') {
    // No escapes and no strings (a quoted URL needs no url()), and no custom properties of its
    // own: a value hidden in `--x` and used through `var(--x)` would dodge every check below.
    if (v.includes('\\') || v.includes('"') || v.includes("'")) return true;
    if (/(^|;)\s*--/.test(v)) return true;
  }
  const compact = v.replace(/\s+/g, '');
  if (compact.includes('javascript:') || compact.includes('vbscript:') || compact.includes('data:')) return true;
  if (compact.includes('@import') || compact.includes('expression(')) return true;
  for (const match of compact.matchAll(/([a-z0-9_-]*)\(/g)) {
    if (!PKC_ALLOWED_FUNCTIONS.has(match[1])) return true;
  }
  for (const match of compact.matchAll(/url\((['"]?)([^)]*)/g)) {
    if (!match[2].startsWith('#')) return true;
  }
  return false;
}

/** True when the element is part of the PKC allow-list. */
export function isAllowedElement(el) {
  return el.namespaceURI === SVG_NS && PKC_ALLOWED_ELEMENTS.has(el.localName);
}

/** Parses SVG text. Returns `null` for anything that is not a well-formed document with an `<svg>` root. */
export function parseSvg(svgText) {
  let parsed;
  try {
    parsed = parseXml(svgText);
  } catch {
    return null;
  }
  const root = parsed.root;
  if (!root || root.localName !== 'svg' || root.namespaceURI !== SVG_NS) return null;
  // The app looks for the <parsererror> a browser leaves behind; keep the same verdict for a
  // file that happens to contain an element with that name.
  if ([root, ...descendants(root)].some((el) => el.tagName === 'parsererror')) return null;
  return root;
}

/**
 * What the app's `sanitizeSvg` does to a parsed tree: drops every element outside the
 * allow-list (and nested `<svg>`), and every unsafe attribute. The tree is changed in place.
 * @returns {string[]} one line per thing removed; empty when the file passes through untouched
 */
export function sanitizeTree(root) {
  /** @type {string[]} */
  const removed = [];
  const all = [root, ...descendants(root)];
  const gone = new Set();
  for (const el of all) {
    // A descendant of a removed element left the document with it.
    if (el.parent && gone.has(el.parent)) {
      gone.add(el);
      continue;
    }
    if (el !== root && !isAllowedElement(el)) {
      removed.push(`element <${el.tagName}>`);
      gone.add(el);
      continue;
    }
    if (el !== root && el.localName === 'svg') {
      // Nested viewports are not part of the format.
      removed.push('nested element <svg>');
      gone.add(el);
      continue;
    }
    const kept = [];
    for (const attr of el.attributes) {
      if (isUnsafeAttribute(attr.name, attr.value)) removed.push(`attribute ${attr.name} on <${el.tagName}>`);
      else kept.push(attr);
    }
    el.attributes = kept;
  }
  for (const el of all) {
    if (gone.has(el) && el.parent && !gone.has(el.parent)) removeElement(el);
  }
  return removed;
}

// ---------------------------------------------------------------------------
// Pure helpers (engine.ts)
// ---------------------------------------------------------------------------

/** Parses `data-pk-eye-range`: one number (circle) or two (horizontal vertical). */
export function parseEyeRange(value) {
  if (value === null) return { rx: DEFAULT_EYE_RANGE, ry: DEFAULT_EYE_RANGE };
  const parts = value.trim().split(/[\s,]+/).map(Number);
  if (parts.length < 1 || parts.length > 2 || parts.some((n) => !Number.isFinite(n) || n < 0)) return null;
  return { rx: parts[0], ry: parts[1] ?? parts[0] };
}

/** Parses `data-pk-origin`: "x y" in viewBox units. */
export function parseOrigin(value) {
  if (value === null) return null;
  const parts = value.trim().split(/[\s,]+/).map(Number);
  if (parts.length !== 2 || parts.some((n) => !Number.isFinite(n))) return null;
  return { x: parts[0], y: parts[1] };
}

/**
 * The color an element declares for itself: the inline style wins over the presentation
 * attribute, as in CSS (Inkscape writes `style="fill:#…"`, most other tools `fill="#…"`).
 * @param {'fill' | 'stroke' | 'stop-color'} paint
 */
export function ownPaint(el, paint) {
  let value = getAttribute(el, paint)?.trim() ?? '';
  for (const declaration of (getAttribute(el, 'style') ?? '').split(';')) {
    const colon = declaration.indexOf(':');
    if (colon !== -1 && declaration.slice(0, colon).trim().toLowerCase() === paint) {
      value = declaration.slice(colon + 1).trim();
    }
  }
  return value || null;
}

// ---------------------------------------------------------------------------
// Validator (validate.ts)
// ---------------------------------------------------------------------------

const ID_RE = /^[a-z][a-z0-9-]*$/;
/** Elements that are never painted themselves: a colour hook on them would do nothing. */
const UNPAINTED = new Set(['linearGradient', 'radialGradient', 'defs', 'clipPath', 'mask', 'title', 'desc']);
const MAX_EYE_RANGE = 20;

function isDict(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isText(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function describe(el) {
  const marks = el.attributes
    .filter((a) => a.name.startsWith('data-pk-') || a.name === 'id')
    .map((a) => `${a.name}="${a.value}"`)
    .join(' ');
  return marks ? `<${el.tagName} ${marks}>` : `<${el.tagName}>`;
}

function isHiddenInFile(el) {
  if (getAttribute(el, 'display') === 'none') return true;
  return /(^|;)\s*display\s*:\s*none/i.test(getAttribute(el, 'style') ?? '');
}

/** Size of a text in UTF-8 bytes. */
export function byteLength(text) {
  return new TextEncoder().encode(text).length;
}

/** Elements whose content is drawn again for every `clip-path` / `mask` reference to them. */
const REDRAWN_BY_REFERENCE = new Set(['clipPath', 'mask']);
/** Deeper than this (elements inside elements, references included) is not a drawing. */
export const MAX_DEPTH = 256;

/** `attr.localName` of the DOM: the part of the name after the prefix. */
function localAttributeName(name) {
  const colon = name.indexOf(':');
  return colon === -1 ? name : name.slice(colon + 1);
}

/**
 * How many elements the browser draws for this SVG: every element once, plus a full copy of what
 * each `<use>` points at (copies of copies included) and of each clip or mask referenced through
 * `url(#…)`. `Infinity` when a reference leads back to itself, `NaN` when the nesting is deeper
 * than any drawing needs (more than 256 levels).
 * @returns {number}
 */
export function drawnElementCount(root) {
  const byId = new Map();
  for (const el of [root, ...descendants(root)]) {
    const id = getAttribute(el, 'id');
    if (id && !byId.has(id)) byId.set(id, el);
  }
  const targets = (el) => {
    const found = [];
    for (const attr of el.attributes) {
      if (localAttributeName(attr.name) === 'href') {
        const target = el.localName === 'use' && attr.value.trim().startsWith('#') ? byId.get(attr.value.trim().slice(1)) : undefined;
        if (target) found.push(target);
        continue;
      }
      for (const match of attr.value.matchAll(/url\(\s*['"]?#([^)'"\s]+)/g)) {
        const target = byId.get(match[1]);
        if (target && REDRAWN_BY_REFERENCE.has(target.localName)) found.push(target);
      }
    }
    return found;
  };
  const known = new Map();
  const open = new Set();
  const count = (el, depth) => {
    const cached = known.get(el);
    if (cached !== undefined) return cached;
    if (open.has(el)) return Infinity;
    if (depth > MAX_DEPTH) return NaN;
    open.add(el);
    let n = 1;
    for (const next of [...targets(el), ...el.children]) {
      n += count(next, depth + 1);
      // Past the limit (or broken) is all the caller needs to know.
      if (!(n <= PKC_MAX_DRAWN_ELEMENTS)) break;
    }
    open.delete(el);
    known.set(el, n);
    return n;
  };
  return count(root, 0);
}

/**
 * @returns {{ kind: string | null, slots: Set<string>, groups: Map<string, { options: Set<string>, fallback: string | null }> }}
 */
function checkManifest(manifest, errors) {
  const facts = { kind: null, slots: new Set(), groups: new Map() };
  if (!isDict(manifest)) {
    errors.push('manifest: must be a JSON object');
    return facts;
  }
  if (manifest.pkc !== PKC_VERSION) errors.push(`manifest.pkc: must be ${PKC_VERSION}`);
  if (typeof manifest.id !== 'string' || !ID_RE.test(manifest.id)) {
    errors.push('manifest.id: must be lower-case letters, digits and dashes, starting with a letter');
  }
  if (!isText(manifest.name)) errors.push('manifest.name: required');
  if (manifest.kind !== 'animal' && manifest.kind !== 'plant') errors.push('manifest.kind: must be "animal" or "plant"');
  else facts.kind = manifest.kind;
  if (!isText(manifest.author)) errors.push('manifest.author: required');
  if (!isText(manifest.license)) errors.push('manifest.license: required');

  if (!Array.isArray(manifest.colors)) {
    errors.push('manifest.colors: must be an array (it may be empty)');
  } else {
    manifest.colors.forEach((entry, i) => {
      const at = `manifest.colors[${i}]`;
      if (!isDict(entry)) {
        errors.push(`${at}: must be an object`);
        return;
      }
      const slot = entry.slot;
      if (typeof slot !== 'string' || !NAME_RE.test(slot)) {
        errors.push(`${at}.slot: must be lower-case words separated by dashes`);
      } else if (isDerivedName(slot)) {
        errors.push(`${at}.slot: "${slot}" ends with a reserved shade suffix (-dark, -light, -ink)`);
      } else if (facts.slots.has(slot)) {
        errors.push(`${at}.slot: "${slot}" is declared twice`);
      } else {
        facts.slots.add(slot);
      }
      if (!isText(entry.label)) errors.push(`${at}.label: required`);
      if (!isHexColor(entry.default)) errors.push(`${at}.default: must be a #rrggbb color`);
      if (entry.presets !== undefined) {
        if (!Array.isArray(entry.presets) || entry.presets.some((p) => !isHexColor(p))) {
          errors.push(`${at}.presets: must be an array of #rrggbb colors`);
        }
      }
    });
  }

  if (!Array.isArray(manifest.variants)) {
    errors.push('manifest.variants: must be an array (it may be empty)');
  } else {
    manifest.variants.forEach((entry, i) => {
      const at = `manifest.variants[${i}]`;
      if (!isDict(entry)) {
        errors.push(`${at}: must be an object`);
        return;
      }
      const options = new Set();
      if (!isText(entry.label)) errors.push(`${at}.label: required`);
      if (!Array.isArray(entry.options) || entry.options.length < 2) {
        errors.push(`${at}.options: at least two options are required`);
      } else {
        entry.options.forEach((option, j) => {
          const oat = `${at}.options[${j}]`;
          if (!isDict(option)) {
            errors.push(`${oat}: must be an object`);
            return;
          }
          if (typeof option.id !== 'string' || !NAME_RE.test(option.id)) {
            errors.push(`${oat}.id: must be lower-case words separated by dashes`);
          } else if (options.has(option.id)) {
            errors.push(`${oat}.id: "${option.id}" is listed twice`);
          } else {
            options.add(option.id);
          }
          if (!isText(option.label)) errors.push(`${oat}.label: required`);
        });
      }
      const fallback = typeof entry.default === 'string' ? entry.default : null;
      if (fallback === null || !options.has(fallback)) errors.push(`${at}.default: must be one of the option ids`);
      const group = entry.group;
      if (typeof group !== 'string' || !NAME_RE.test(group)) {
        errors.push(`${at}.group: must be lower-case words separated by dashes`);
      } else if (facts.groups.has(group)) {
        errors.push(`${at}.group: "${group}" is declared twice`);
      } else {
        facts.groups.set(group, { options, fallback });
      }
    });
  }
  return facts;
}

/**
 * Checks a character against PKC v1.
 * @param {string} svgText raw content of `character.svg`
 * @param {unknown} manifest parsed content of `manifest.json`
 * @returns {string[]} the list of problems; empty when the character is valid
 */
export function validateCharacter(svgText, manifest) {
  /** @type {string[]} */
  const errors = [];
  const facts = checkManifest(manifest, errors);

  if (typeof svgText !== 'string' || svgText.trim() === '') {
    errors.push('svg: file is empty');
    return errors;
  }
  const bytes = byteLength(svgText);
  if (bytes > PKC_MAX_BYTES) errors.push(`svg: file is ${bytes} bytes, the limit is ${PKC_MAX_BYTES}`);

  const root = parseSvg(svgText);
  if (!root) {
    errors.push('svg: not a well-formed SVG document with an <svg> root');
    return errors;
  }

  // Root
  if (getAttribute(root, 'data-pk') !== String(PKC_VERSION)) errors.push(`svg: root must carry data-pk="${PKC_VERSION}"`);
  const viewBox = (getAttribute(root, 'viewBox') ?? '').trim().split(/[\s,]+/).join(' ');
  if (viewBox !== PKC_VIEWBOX) errors.push(`svg: root viewBox must be "${PKC_VIEWBOX}"`);

  const all = [root, ...descendants(root)];

  // Forbidden content
  for (const el of all) {
    if (el !== root && !isAllowedElement(el)) {
      errors.push(`svg: element <${el.tagName}> is not allowed`);
      continue;
    }
    if (el !== root && el.localName === 'svg') errors.push('svg: nested <svg> elements are not allowed');
    for (const attr of el.attributes) {
      if (isUnsafeAttribute(attr.name, attr.value)) {
        errors.push(`svg: attribute ${attr.name} on ${describe(el)} is not allowed (event handler or external reference)`);
      }
    }
  }

  // Size once drawn: nested <use> and shared clips or masks multiply what a small file asks for.
  const drawnCount = drawnElementCount(root);
  if (Number.isNaN(drawnCount)) {
    errors.push(`svg: elements are nested more than ${MAX_DEPTH} levels deep`);
  } else if (drawnCount === Infinity) {
    errors.push('svg: a <use>, clip-path or mask reference leads back to itself');
  } else if (drawnCount > PKC_MAX_DRAWN_ELEMENTS) {
    errors.push(`svg: draws more than ${PKC_MAX_DRAWN_ELEMENTS} elements once every <use> copy and clip-path/mask reference is counted`);
  }

  // Colors
  const used = new Set();
  for (const el of all) {
    for (const paint of ['fill', 'stroke']) {
      const ref = getAttribute(el, `data-pk-${paint}`);
      if (ref === null) continue;
      if (UNPAINTED.has(el.localName)) {
        errors.push(`svg: ${describe(el)} is never painted, so data-pk-${paint} has no effect on it (put it on the shapes, or on the <stop>s of a gradient)`);
        continue;
      }
      const isStop = el.localName === 'stop';
      if (isStop && paint === 'stroke') {
        errors.push(`svg: ${describe(el)} is a gradient stop: its color slot goes in data-pk-fill (it drives stop-color), not data-pk-stroke`);
        continue;
      }
      if (!NAME_RE.test(ref)) {
        errors.push(`svg: data-pk-${paint}="${ref}" is not a valid slot name`);
        continue;
      }
      const slot = baseSlot(ref);
      used.add(slot);
      if (!facts.slots.has(slot)) errors.push(`svg: color slot "${slot}" is used but not declared in manifest.colors`);
      const property = isStop ? 'stop-color' : paint;
      const own = ownPaint(el, property);
      if (own === null || own === 'none' || own.includes('var(')) {
        errors.push(`svg: ${describe(el)} needs a plain ${property} color (attribute or inline style) as its standalone color`);
      }
    }
  }
  for (const slot of facts.slots) {
    if (!used.has(slot)) errors.push(`manifest: color slot "${slot}" is never used in the SVG`);
  }

  // Variants
  const drawn = new Map();
  for (const el of all) {
    const group = getAttribute(el, 'data-pk-variant-group');
    const variant = getAttribute(el, 'data-pk-variant');
    if (group === null && variant === null) continue;
    if (group === null || variant === null) {
      errors.push(`svg: ${describe(el)} needs both data-pk-variant-group and data-pk-variant`);
      continue;
    }
    if (!NAME_RE.test(group) || !NAME_RE.test(variant)) {
      errors.push(`svg: ${describe(el)} has an invalid variant group or variant name`);
      continue;
    }
    if (!drawn.has(group)) drawn.set(group, new Set());
    drawn.get(group)?.add(variant);
    const declared = facts.groups.get(group);
    if (!declared) {
      errors.push(`svg: variant group "${group}" is used but not declared in manifest.variants`);
    } else if (!declared.options.has(variant)) {
      errors.push(`svg: variant "${group}/${variant}" is not an option in manifest.variants`);
    }
  }
  for (const [group, declared] of facts.groups) {
    for (const option of declared.options) {
      if (!drawn.get(group)?.has(option)) {
        errors.push(`manifest: variant "${group}/${option}" has no element in the SVG (use an empty <g> for "nothing")`);
      }
    }
  }

  // States
  for (const el of all) {
    const value = getAttribute(el, 'data-pk-state');
    if (value === null) continue;
    const states = value.split(/\s+/).filter(Boolean);
    const unknown = states.filter((s) => !PKC_STATES.includes(s));
    if (states.length === 0 || unknown.length > 0) {
      errors.push(`svg: data-pk-state="${value}" must list one or more of: ${PKC_STATES.join(', ')}`);
      continue;
    }
  }

  // Standalone look: opened without the engine, the file shows the default variants in the idle state.
  for (const el of all) {
    const states = getAttribute(el, 'data-pk-state');
    const group = getAttribute(el, 'data-pk-variant-group');
    if (states === null && group === null) continue;
    const fallback = group === null ? undefined : facts.groups.get(group)?.fallback;
    const otherVariant = typeof fallback === 'string' && getAttribute(el, 'data-pk-variant') !== fallback;
    const otherState = states !== null && !states.split(/\s+/).includes('idle');
    const hidden = isHiddenInFile(el);
    if ((otherVariant || otherState) && !hidden) {
      errors.push(`svg: ${describe(el)} is not part of the default idle look, so it needs display="none"`);
    } else if (!otherVariant && !otherState && hidden) {
      errors.push(`svg: ${describe(el)} is part of the default idle look, so it must not be hidden`);
    }
  }

  // Eyes
  const eyes = all.filter((el) => hasAttribute(el, 'data-pk-eye'));
  let tracking = 0;
  for (const eye of eyes) {
    if (descendantWith(eye, 'data-pk-pupil') === null) {
      errors.push(`svg: ${describe(eye)} has no data-pk-pupil element inside`);
    } else {
      tracking += 1;
    }
    const range = parseEyeRange(getAttribute(eye, 'data-pk-eye-range'));
    if (!range || range.rx > MAX_EYE_RANGE || range.ry > MAX_EYE_RANGE || (range.rx === 0 && range.ry === 0)) {
      errors.push(`svg: data-pk-eye-range on ${describe(eye)} must be one or two numbers between 0 and ${MAX_EYE_RANGE}`);
    }
    if (eye.parent && closestWith(eye.parent, 'data-pk-eye')) errors.push('svg: data-pk-eye elements cannot be nested');
  }
  if (tracking === 0) {
    errors.push(
      facts.kind === 'plant'
        ? 'svg: a plant needs a face too: at least one data-pk-eye with a data-pk-pupil inside'
        : 'svg: at least one data-pk-eye with a data-pk-pupil inside is required',
    );
  }
  for (const pupil of all.filter((el) => hasAttribute(el, 'data-pk-pupil'))) {
    if (closestWith(pupil, 'data-pk-eye') === null) errors.push(`svg: ${describe(pupil)} must be inside a data-pk-eye element`);
    if (hasAttribute(pupil, 'data-pk-eye')) errors.push('svg: an element cannot be both data-pk-eye and data-pk-pupil');
  }

  // Motion hooks
  for (const el of all) {
    const anim = getAttribute(el, 'data-pk-anim');
    if (anim !== null && !PKC_ANIMS.includes(anim)) {
      errors.push(`svg: data-pk-anim="${anim}" must be one of: ${PKC_ANIMS.join(', ')}`);
    }
    const origin = getAttribute(el, 'data-pk-origin');
    if (origin !== null && !parseOrigin(origin)) errors.push(`svg: data-pk-origin="${origin}" must be two numbers "x y"`);
    const speed = getAttribute(el, 'data-pk-speed');
    if (speed !== null && !(Number(speed) >= 0.25 && Number(speed) <= 4)) {
      errors.push(`svg: data-pk-speed="${speed}" must be a number between 0.25 and 4`);
    }
    const phase = getAttribute(el, 'data-pk-phase');
    if (phase !== null && !(phase.trim() !== '' && Number(phase) >= 0 && Number(phase) <= 1)) {
      errors.push(`svg: data-pk-phase="${phase}" must be a number between 0 and 1`);
    }
    if (anim === null && (origin !== null || speed !== null || phase !== null)) {
      errors.push(`svg: ${describe(el)} has data-pk-origin/speed/phase without data-pk-anim`);
    }
    const moved = [anim !== null, hasAttribute(el, 'data-pk-blink'), hasAttribute(el, 'data-pk-pupil')].filter(Boolean).length;
    if (moved > 1) errors.push(`svg: ${describe(el)} can be only one of data-pk-anim, data-pk-blink, data-pk-pupil`);
    if (moved > 0 && hasAttribute(el, 'transform')) {
      errors.push(`svg: ${describe(el)} is moved by the engine, so it cannot have a transform attribute (draw it at its final coordinates; a transformed <g> around it works only without data-pk-origin)`);
    }
    if (moved > 0 && el === root) errors.push('svg: the root element cannot carry data-pk-anim, data-pk-blink or data-pk-pupil');
    // data-pk-origin is read in the element's own coordinate system: under a transformed ancestor
    // that is no longer the viewBox, and the pivot would land somewhere else than drawn.
    if (origin !== null && el !== root) {
      const transformed = el.parent ? closestWith(el.parent, 'transform') : null;
      if (transformed && transformed !== root) {
        errors.push(`svg: ${describe(el)} has data-pk-origin but sits inside ${describe(transformed)}, which has a transform: the origin would not be in viewBox units (remove the transform from the ancestors, or bake it into the shapes)`);
      }
    }
  }

  return errors;
}
