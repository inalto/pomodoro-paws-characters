// Static rendering of a character: the picture the app's engine would show for a given state,
// set of variants and colours, as plain SVG with nothing left to compute.
//
// It applies the same rules as the engine (src/characters/engine.ts in the app): colour slots
// and their derived shades, one visible option per variant group, elements tagged with
// data-pk-state shown only in their states. Loops need the engine ("npm run play" or the app);
// a still picture can show the two things a reviewer must check about the eyes: the pupils at
// the limit of their range (`gaze`) and the eyes in the middle of a blink (`blink`).
import { normalizeHex, paletteColors } from './palette.mjs';
import { DEFAULT_EYE_RANGE, ownPaint, parseEyeRange, parseSvg, sanitizeTree, PKC_STATES, PKC_VIEWBOX } from './pkc.mjs';
import { descendants, getAttribute, hasAttribute, removeElement, serialize } from './xml.mjs';

function setAttribute(el, name, value) {
  const attr = el.attributes.find((a) => a.name === name);
  if (attr) attr.value = value;
  else el.attributes.push({ name, value });
}

function removeAttribute(el, name) {
  el.attributes = el.attributes.filter((a) => a.name !== name);
}

/** Removes one property from an inline style. */
function removeStyleProperty(el, property) {
  const style = getAttribute(el, 'style');
  if (style === null) return;
  const kept = style.split(';').filter((declaration) => {
    const colon = declaration.indexOf(':');
    return declaration.trim() !== '' && !(colon !== -1 && declaration.slice(0, colon).trim().toLowerCase() === property);
  });
  if (kept.length === 0) removeAttribute(el, 'style');
  else setAttribute(el, 'style', kept.map((d) => d.trim()).join(';'));
}

/** As the engine does with an inline style: the new value wins over attribute and style alike. */
function setPaint(el, property, value) {
  removeStyleProperty(el, property);
  setAttribute(el, property, value);
}

function prefixIds(root, prefix) {
  removeAttribute(root, 'id');
  const renamed = new Map();
  const all = descendants(root);
  for (const el of all) {
    const id = getAttribute(el, 'id');
    if (id === null) continue;
    renamed.set(id, prefix + id);
    setAttribute(el, 'id', prefix + id);
  }
  if (renamed.size === 0) return;
  const rename = (id) => renamed.get(id) ?? id;
  for (const el of [root, ...all]) {
    for (const attr of el.attributes) {
      const local = attr.name.includes(':') ? attr.name.slice(attr.name.indexOf(':') + 1) : attr.name;
      if (local === 'href' && attr.value.startsWith('#')) {
        attr.value = `#${rename(attr.value.slice(1))}`;
      } else if (attr.value.includes('url(')) {
        attr.value = attr.value.replace(/url\(\s*(['"]?)#([^'")\s]+)\1\s*\)/g, (_m, _q, id) => `url(#${rename(id)})`);
      }
    }
  }
}

/** Ids that something in the tree points at (`href="#id"`, `url(#id)`). */
function referencedIds(root) {
  const ids = new Set();
  for (const el of [root, ...descendants(root)]) {
    for (const attr of el.attributes) {
      const local = attr.name.includes(':') ? attr.name.slice(attr.name.indexOf(':') + 1) : attr.name;
      if (local === 'href' && attr.value.startsWith('#')) ids.add(attr.value.slice(1));
      for (const match of attr.value.matchAll(/url\(\s*['"]?#([^'")\s]+)/g)) ids.add(match[1]);
    }
  }
  return ids;
}

/** Root attributes that belong to the document, not to the look. */
const ROOT_DROP = /^(xmlns(:.*)?|viewBox|width|height|x|y|id|version|data-pk.*)$/;

/**
 * @typedef {object} Look
 * @property {'idle' | 'focus' | 'break' | 'done'} [state]
 * @property {Record<string, string>} [variants] variant group → option; missing groups use the manifest default
 * @property {Record<string, string>} [colors] slot → #rrggbb; missing slots use the manifest default
 * @property {string} [idPrefix] makes the ids of this copy unique in the page it goes into
 * @property {{ x: number, y: number }} [gaze] where the eyes look, as a direction: each pupil sits at
 *   (x × horizontal range, y × vertical range), the engine's own rule. (1, 0) is fully right,
 *   (0, -1) fully up; for a corner pass a point of the unit circle, such as (0.707, 0.707).
 * @property {boolean} [blink] the eyes at the narrowest point of a blink
 */

/** How flat an eye gets in the middle of a blink (the engine's pk-blink keyframes). */
export const BLINK_SCALE = 0.12;

function round2(n) {
  return Math.round(n * 100) / 100;
}

function num(el, name) {
  const raw = getAttribute(el, name);
  const n = raw === null || raw.trim() === '' ? NaN : Number(raw);
  return Number.isFinite(n) ? n : null;
}

/** Rest position of a pupil from its attributes, as the engine does without layout. */
function attributeCentre(el) {
  const cx = num(el, 'cx');
  const cy = num(el, 'cy');
  if (cx !== null && cy !== null) return { x: cx, y: cy };
  const x = num(el, 'x');
  const y = num(el, 'y');
  if (x !== null && y !== null) return { x: x + (num(el, 'width') ?? 0) / 2, y: y + (num(el, 'height') ?? 0) / 2 };
  const child = descendants(el).find((node) => ['circle', 'ellipse', 'rect'].includes(node.localName));
  return child ? attributeCentre(child) : null;
}

function isHidden(el) {
  for (let node = el; node; node = node.parent) {
    if (getAttribute(node, 'display') === 'none') return true;
    if (/(^|;)\s*display\s*:\s*none/i.test(getAttribute(node, 'style') ?? '')) return true;
  }
  return false;
}

/**
 * A square of the viewBox around the eyes that are visible when idle, for close-ups.
 * `null` when the pupils cannot be located from plain attributes (a pupil drawn as a path, or
 * under a transformed group): the caller then shows the whole character.
 * @param {string} svgText
 * @returns {string | null} a viewBox value
 */
export function eyesViewBox(svgText) {
  const root = parseSvg(svgText);
  if (!root) return null;
  const centres = [];
  for (const eye of descendants(root).filter((el) => hasAttribute(el, 'data-pk-eye'))) {
    if (isHidden(eye)) continue;
    for (const pupil of descendants(eye).filter((el) => hasAttribute(el, 'data-pk-pupil'))) {
      for (let node = pupil.parent; node && node !== root; node = node.parent) {
        if (hasAttribute(node, 'transform')) return null;
      }
      const centre = attributeCentre(pupil);
      if (!centre) return null;
      centres.push(centre);
    }
  }
  if (centres.length === 0) return null;
  const xs = centres.map((c) => c.x);
  const ys = centres.map((c) => c.y);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const spread = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  const side = Math.min(200, Math.max(80, spread + 56));
  return `${round2(cx - side / 2)} ${round2(cy - side / 2)} ${round2(side)} ${round2(side)}`;
}

function appendStyle(el, declarations) {
  const style = (getAttribute(el, 'style') ?? '').trim().replace(/;$/, '');
  setAttribute(el, 'style', style ? `${style};${declarations}` : declarations);
}

/**
 * Renders one look of a character.
 * @param {string} svgText
 * @param {{ colors?: { slot: string, default: string }[], variants?: { group: string, default: string }[] }} manifest
 * @param {Look} [look]
 * @returns {{ rootAttributes: string, inner: string } | null} `null` when the text is not an SVG
 */
export function renderLook(svgText, manifest, look = {}) {
  const root = parseSvg(svgText);
  if (!root) return null;
  sanitizeTree(root);
  const state = PKC_STATES.includes(look.state) ? look.state : 'idle';

  for (const el of descendants(root)) {
    if (el.localName === 'title' || el.localName === 'desc') removeElement(el);
  }
  if (look.idPrefix) prefixIds(root, look.idPrefix);

  // Colours
  const resolved = {};
  for (const slot of manifest.colors ?? []) {
    resolved[slot.slot] = normalizeHex(look.colors?.[slot.slot]) ?? normalizeHex(slot.default) ?? '#000000';
  }
  const palette = paletteColors(resolved);
  for (const el of descendants(root)) {
    const hooks = el.localName === 'stop' ? [['fill', 'stop-color']] : [['fill', 'fill'], ['stroke', 'stroke']];
    // Read every colour first, as the engine does, then write.
    const paints = hooks.map(([hook, property]) => {
      const ref = getAttribute(el, `data-pk-${hook}`);
      return ref ? { property, value: palette[ref] ?? ownPaint(el, property) } : null;
    });
    for (const paint of paints) if (paint && paint.value) setPaint(el, paint.property, paint.value);
  }

  // Variants and states
  const toggles = [];
  const groups = new Map();
  for (const el of descendants(root)) {
    const states = getAttribute(el, 'data-pk-state');
    const group = getAttribute(el, 'data-pk-variant-group');
    if (states === null && group === null) continue;
    const variant = getAttribute(el, 'data-pk-variant');
    if (group && variant) {
      const options = groups.get(group) ?? [];
      if (!options.includes(variant)) options.push(variant);
      groups.set(group, options);
    }
    toggles.push({
      el,
      states: states === null ? null : states.split(/\s+/).filter(Boolean),
      group: group && variant ? group : null,
      variant: group && variant ? variant : null,
    });
    removeAttribute(el, 'display');
    removeStyleProperty(el, 'display');
  }
  const selected = new Map();
  for (const [group, options] of groups) {
    const wanted = look.variants?.[group];
    const fallback = manifest.variants?.find((v) => v.group === group)?.default;
    selected.set(
      group,
      wanted !== undefined && options.includes(wanted) ? wanted : fallback !== undefined && options.includes(fallback) ? fallback : options[0],
    );
  }
  const referenced = referencedIds(root);
  const holdsReferenced = (el) => [el, ...descendants(el)].some((node) => referenced.has(getAttribute(node, 'id') ?? ''));
  for (const toggle of toggles) {
    const stateOk = toggle.states === null || toggle.states.includes(state);
    const variantOk = toggle.group === null || selected.get(toggle.group) === toggle.variant;
    if (stateOk && variantOk) continue;
    // A hidden part is left out, unless something visible borrows a shape or a gradient from it.
    if (holdsReferenced(toggle.el)) setAttribute(toggle.el, 'display', 'none');
    else removeElement(toggle.el);
  }

  // Eyes: the pupils where the engine would put them, the blink at its narrowest.
  if (look.gaze && Number.isFinite(look.gaze.x) && Number.isFinite(look.gaze.y)) {
    for (const eye of descendants(root).filter((el) => hasAttribute(el, 'data-pk-eye'))) {
      const range = parseEyeRange(getAttribute(eye, 'data-pk-eye-range')) ?? { rx: DEFAULT_EYE_RANGE, ry: DEFAULT_EYE_RANGE };
      const dx = round2(look.gaze.x * range.rx);
      const dy = round2(look.gaze.y * range.ry);
      if (dx === 0 && dy === 0) continue;
      for (const pupil of descendants(eye).filter((el) => hasAttribute(el, 'data-pk-pupil'))) {
        const own = getAttribute(pupil, 'transform');
        setAttribute(pupil, 'transform', `translate(${dx} ${dy})${own ? ` ${own}` : ''}`);
      }
    }
  }
  if (look.blink) {
    for (const el of descendants(root).filter((node) => hasAttribute(node, 'data-pk-blink'))) {
      appendStyle(el, `transform-box:fill-box;transform-origin:50% 50%;transform:scaleY(${BLINK_SCALE})`);
    }
  }

  for (const el of descendants(root)) {
    el.attributes = el.attributes.filter((a) => !a.name.startsWith('data-pk'));
  }
  const rootAttributes = root.attributes
    .filter((a) => !ROOT_DROP.test(a.name))
    .map((a) => `${a.name}="${a.value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')}"`)
    .join(' ');
  return { rootAttributes, inner: root.children.map((child) => serialize(child)).join('') };
}

/**
 * One look as a nested `<svg>`, ready to be placed in a bigger picture.
 * @param {string} svgText
 * @param {object} manifest
 * @param {Look & { x: number, y: number, size: number, viewBox?: string | null }} place
 *   `viewBox` shows a part of the character (a close-up), clipped to the cell
 */
export function renderCell(svgText, manifest, place) {
  const look = renderLook(svgText, manifest, place);
  if (!look) return '';
  const { x, y, size } = place;
  const view = place.viewBox ? `viewBox="${place.viewBox}" overflow="hidden"` : `viewBox="${PKC_VIEWBOX}" overflow="visible"`;
  return `<svg x="${x}" y="${y}" width="${size}" height="${size}" ${view} ${look.rootAttributes}>${look.inner}</svg>`;
}
