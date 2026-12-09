// Static rendering of a character: the picture the app's engine would show for a given state,
// set of variants and colours, as plain SVG with nothing left to compute.
//
// It applies the same rules as the engine (src/characters/engine.ts in the app): colour slots
// and their derived shades, one visible option per variant group, elements tagged with
// data-pk-state shown only in their states. Animations, blinking and eye tracking need the
// engine; a preview shows every part at rest, as drawn.
import { normalizeHex, paletteColors } from './palette.mjs';
import { ownPaint, parseSvg, sanitizeTree, PKC_STATES, PKC_VIEWBOX } from './pkc.mjs';
import { descendants, getAttribute, removeElement, serialize } from './xml.mjs';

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
 */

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
 * @param {Look & { x: number, y: number, size: number }} place
 */
export function renderCell(svgText, manifest, place) {
  const look = renderLook(svgText, manifest, place);
  if (!look) return '';
  const { x, y, size } = place;
  return `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="${PKC_VIEWBOX}" overflow="visible" ${look.rootAttributes}>${look.inner}</svg>`;
}
