// Preview pictures, composed in plain Node from static renderings (lib/render.mjs):
//   previews/<id>.svg        the default look, for the gallery
//   previews/<id>.sheet.svg  a contact sheet: sizes, states, every variant option and their
//                            combinations, other colours, the eyes at the limit of their range
// The output depends only on the character's two files, so it can be checked for freshness.
import { hexToHsl, hslToHex, normalizeHex } from './palette.mjs';
import { PKC_STATES, PKC_VIEWBOX } from './pkc.mjs';
import { eyesViewBox, renderCell, renderLook } from './render.mjs';
import { escapeXml } from './xml.mjs';

const FONT = "system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";
const PAGE = '#fbf6ee';
const LIGHT = '#fffdf8';
const DARK = '#2b2623';
const INK = '#4a3a33';
const MUTED = '#8c7f76';
const RULE = '#eadfd2';

const WIDTH = 800;
const MARGIN = 20;
const GAP = 20;

/** The default look alone, on a transparent background. */
export function renderPortrait(svgText, manifest) {
  const look = renderLook(svgText, manifest, {});
  if (!look) return '';
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${PKC_VIEWBOX}" width="200" height="200" role="img" ` +
    `aria-label="${escapeXml(manifest.name)}" ${look.rootAttributes}>` +
    `<title>${escapeXml(manifest.name)}</title>${look.inner}</svg>\n`
  );
}

/**
 * Two sets of colours that differ from the defaults: the first and the last preset of every slot,
 * or, for a slot without presets, a shifted hue and a much darker (or lighter) tone. The dark one
 * is the stress test for outlines and face lines drawn with `-dark` and `-ink`.
 * @returns {Record<string, string>[]}
 */
export function alternatePalettes(manifest) {
  const first = {};
  const last = {};
  for (const slot of manifest.colors ?? []) {
    const base = normalizeHex(slot.default) ?? '#000000';
    const others = (slot.presets ?? []).map((p) => normalizeHex(p)).filter((p) => p && p !== base);
    const { h, s, l } = hexToHsl(base);
    const shifted = hslToHex({ h: h + 150, s, l });
    const contrasted = hslToHex({ h, s: s * 0.6, l: l < 0.45 ? 0.86 : 0.2 });
    first[slot.slot] = others[0] ?? shifted;
    last[slot.slot] = others.length > 1 ? others[others.length - 1] : contrasted;
  }
  return [first, last];
}

/**
 * Looks that put the non-default options of every group together: look k takes, from each
 * group, its k-th non-default option (starting again from the first when a group has fewer).
 * Every non-default option appears at least once, next to non-default options of the others.
 * @returns {{ variants: Record<string, string>, caption: string }[]}
 */
export function combinations(manifest) {
  const groups = (manifest.variants ?? [])
    .map((group) => ({ group: group.group, others: group.options.map((o) => o.id).filter((id) => id !== group.default) }))
    .filter((g) => g.others.length > 0);
  const count = Math.max(0, ...groups.map((g) => g.others.length));
  const out = [];
  for (let k = 0; k < count; k += 1) {
    const variants = {};
    for (const g of groups) variants[g.group] = g.others[k % g.others.length];
    out.push({ variants, caption: Object.values(variants).join(' + ') });
  }
  return out;
}

const D = Math.SQRT1_2;
/** Where the eyes look in the "Eyes" rows: the four sides, the blink, the four corners, at rest. */
export const EYE_CELLS = [
  { caption: 'left', gaze: { x: -1, y: 0 } },
  { caption: 'right', gaze: { x: 1, y: 0 } },
  { caption: 'up', gaze: { x: 0, y: -1 } },
  { caption: 'down', gaze: { x: 0, y: 1 } },
  { caption: 'mid-blink', blink: true },
  { caption: 'up-left', gaze: { x: -D, y: -D } },
  { caption: 'up-right', gaze: { x: D, y: -D } },
  { caption: 'down-left', gaze: { x: -D, y: D } },
  { caption: 'down-right', gaze: { x: D, y: D } },
  { caption: 'at rest' },
];

function text(x, y, value, { size = 13, weight = 400, fill = INK, anchor = 'start' } = {}) {
  return `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${escapeXml(value)}</text>`;
}

/** A caption that fits under a cell: cut with an ellipsis when it is too long. */
function fit(value, width) {
  const max = Math.max(6, Math.floor(width / 6.2));
  const chars = [...value];
  return chars.length > max ? `${chars.slice(0, max - 1).join('')}…` : value;
}

/**
 * The contact sheet of a character. Its words are English, like the validator's messages.
 * @param {string} svgText
 * @param {any} manifest
 */
export function renderSheet(svgText, manifest) {
  const parts = [];
  let serial = 0;
  let y = MARGIN;

  /** A card with one look inside and a caption below. Returns nothing; draws at (x, y). */
  const card = (x, top, size, look, caption, { dark = false, pad = Math.round(size * 0.08), viewBox = null } = {}) => {
    serial += 1;
    parts.push(`<rect x="${x}" y="${top}" width="${size}" height="${size}" rx="${Math.min(16, size / 6)}" fill="${dark ? DARK : LIGHT}" stroke="${RULE}"/>`);
    parts.push(renderCell(svgText, manifest, { ...look, idPrefix: `c${serial}-`, x: x + pad, y: top + pad, size: size - pad * 2, viewBox }));
    if (caption) parts.push(text(x + size / 2, top + size + 17, fit(caption, size + GAP - 4), { size: 12, fill: MUTED, anchor: 'middle' }));
  };
  const heading = (label, note = '') => {
    parts.push(text(MARGIN, y + 14, label, { size: 14, weight: 600 }));
    if (note) parts.push(text(WIDTH - MARGIN, y + 14, note, { size: 12, fill: MUTED, anchor: 'end' }));
    y += 26;
  };
  /** Cells in rows of `perRow`; moves `y` below the last row. */
  const grid = (cells, perRow, draw) => {
    const size = (WIDTH - 2 * MARGIN - (perRow - 1) * GAP) / perRow;
    cells.forEach((cell, i) => {
      const column = i % perRow;
      if (i > 0 && column === 0) y += size + 34;
      draw(cell, MARGIN + column * (size + GAP), size, i);
    });
    y += size + 40;
  };

  // Title
  parts.push(text(MARGIN, y + 22, manifest.name, { size: 24, weight: 700 }));
  parts.push(text(WIDTH - MARGIN, y + 14, `${manifest.id} · ${manifest.kind}`, { size: 13, fill: MUTED, anchor: 'end' }));
  parts.push(text(WIDTH - MARGIN, y + 32, `${manifest.author} · ${manifest.license}`, { size: 13, fill: MUTED, anchor: 'end' }));
  y += 52;

  // Default look at the sizes the app uses: 220 px in the Personalizza preview (the timer page
  // shows it at 200), 88 px next to the pickers, 64 px in the character list, 48 px in the shape thumbnails.
  heading('Default', 'the sizes the app uses');
  card(MARGIN, y, 240, {}, '220 px, light background', { pad: 10 });
  card(MARGIN + 240 + GAP, y, 240, {}, '220 px, dark background', { dark: true, pad: 10 });
  let x = MARGIN + 2 * (240 + GAP);
  for (const size of [88, 64, 48]) {
    card(x, y + 240 - size, size, {}, `${size} px`, { pad: 0 });
    x += size + 16;
  }
  y += 240 + 40;

  // States
  heading('States');
  grid(PKC_STATES, 4, (state, cx, size) => card(cx, y, size, { state }, state));

  // Variants: one row (or more) per group, the other groups at their default.
  for (const group of manifest.variants ?? []) {
    heading(`${group.label} (${group.group})`, 'the other groups at their default');
    grid(group.options, 6, (option, cx, size) => {
      card(cx, y, size, { variants: { [group.group]: option.id } }, option.id === group.default ? `${option.id} (default)` : option.id);
    });
  }

  // Combinations: the non-default options of every group together.
  const combos = combinations(manifest);
  if ((manifest.variants ?? []).length > 1) {
    heading('Combinations', 'non-default options of every group together');
    grid(combos, 4, (combo, cx, size) => card(cx, y, size, { variants: combo.variants }, combo.caption));
  }

  // Other colors
  if ((manifest.colors ?? []).length > 0) {
    const [first, last] = alternatePalettes(manifest);
    heading('Other colors', 'every slot changed at once');
    grid(
      [
        { look: { colors: first }, caption: 'first presets' },
        { look: { colors: first }, caption: 'first presets, dark', dark: true },
        { look: { colors: last }, caption: 'last presets' },
        { look: { colors: last }, caption: 'last presets, dark', dark: true },
      ],
      4,
      (cell, cx, size) => card(cx, y, size, cell.look, cell.caption, { dark: cell.dark }),
    );
    // Props and non-default shapes have colors too: show them recolored.
    heading('Other colors: states', 'last presets');
    grid(PKC_STATES, 4, (state, cx, size) => card(cx, y, size, { state, colors: last }, state));
    if (combos.length > 0) {
      heading('Other colors: shapes', 'first presets, non-default options');
      grid(combos, 4, (combo, cx, size) => card(cx, y, size, { variants: combo.variants, colors: first }, combo.caption));
    }
  }

  // Eyes: the pupils at the limit of their range, and the blink at its narrowest.
  const close = eyesViewBox(svgText);
  heading('Eyes', close ? 'close-up: pupils at the limit of data-pk-eye-range, and a blink' : 'pupils at the limit of data-pk-eye-range, and a blink');
  grid(EYE_CELLS, 5, (cell, cx, size) => card(cx, y, size, { gaze: cell.gaze, blink: cell.blink }, cell.caption, { pad: 6, viewBox: close }));

  const height = Math.round(y);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${height}" width="${WIDTH}" height="${height}" font-family="${FONT}" role="img" ` +
    `aria-label="${escapeXml(`${manifest.name}: preview sheet`)}">` +
    `<title>${escapeXml(`${manifest.name}: preview sheet`)}</title>` +
    `<rect width="${WIDTH}" height="${height}" rx="18" fill="${PAGE}"/>` +
    parts.join('') +
    '</svg>\n'
  );
}
