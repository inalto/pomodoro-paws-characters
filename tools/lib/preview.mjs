// Preview pictures, composed in plain Node from static renderings (lib/render.mjs):
//   previews/<id>.svg        the default look, for the gallery
//   previews/<id>.sheet.svg  a contact sheet: sizes, states, every variant option, other colours
// The output depends only on the character's two files, so it can be checked for freshness.
import { hexToHsl, hslToHex, normalizeHex } from './palette.mjs';
import { PKC_STATES, PKC_VIEWBOX } from './pkc.mjs';
import { renderCell, renderLook } from './render.mjs';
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

function text(x, y, value, { size = 13, weight = 400, fill = INK, anchor = 'start' } = {}) {
  return `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${escapeXml(value)}</text>`;
}

/**
 * The contact sheet of a character.
 * @param {string} svgText
 * @param {any} manifest
 */
export function renderSheet(svgText, manifest) {
  const parts = [];
  let serial = 0;
  let y = MARGIN;

  /** A card with one look inside and a caption below. Returns nothing; draws at (x, y). */
  const card = (x, top, size, look, caption, { dark = false, pad = Math.round(size * 0.08) } = {}) => {
    serial += 1;
    parts.push(`<rect x="${x}" y="${top}" width="${size}" height="${size}" rx="${Math.min(16, size / 6)}" fill="${dark ? DARK : LIGHT}" stroke="${RULE}"/>`);
    parts.push(renderCell(svgText, manifest, { ...look, idPrefix: `c${serial}-`, x: x + pad, y: top + pad, size: size - pad * 2 }));
    if (caption) parts.push(text(x + size / 2, top + size + 17, caption, { size: 12, fill: MUTED, anchor: 'middle' }));
  };
  const heading = (label) => {
    parts.push(text(MARGIN, y + 14, label, { size: 14, weight: 600 }));
    y += 26;
  };

  // Title
  parts.push(text(MARGIN, y + 22, manifest.name, { size: 24, weight: 700 }));
  parts.push(text(WIDTH - MARGIN, y + 14, `${manifest.id} · ${manifest.kind}`, { size: 13, fill: MUTED, anchor: 'end' }));
  parts.push(text(WIDTH - MARGIN, y + 32, `${manifest.author} · ${manifest.license}`, { size: 13, fill: MUTED, anchor: 'end' }));
  y += 52;

  // Default look: large on light and dark, then the small sizes the app uses.
  heading('Default');
  card(MARGIN, y, 240, {}, 'light background');
  card(MARGIN + 240 + GAP, y, 240, {}, 'dark background', { dark: true });
  let x = MARGIN + 2 * (240 + GAP);
  for (const size of [96, 64, 48]) {
    card(x, y + 240 - size, size, {}, `${size} px`, { pad: 0 });
    x += size + 16;
  }
  y += 240 + 40;

  // States
  heading('States');
  const quarter = (WIDTH - 2 * MARGIN - 3 * GAP) / 4;
  PKC_STATES.forEach((state, i) => card(MARGIN + i * (quarter + GAP), y, quarter, { state }, state));
  y += quarter + 40;

  // Variants: one row (or more) per group, the other groups at their default.
  const small = (WIDTH - 2 * MARGIN - 5 * GAP) / 6;
  for (const group of manifest.variants ?? []) {
    heading(`${group.label} (${group.group})`);
    group.options.forEach((option, i) => {
      const column = i % 6;
      if (i > 0 && column === 0) y += small + 34;
      const caption = option.id === group.default ? `${option.id} (default)` : option.id;
      card(MARGIN + column * (small + GAP), y, small, { variants: { [group.group]: option.id } }, caption);
    });
    y += small + 40;
  }

  // Other colours
  if ((manifest.colors ?? []).length > 0) {
    heading('Other colors');
    const [first, last] = alternatePalettes(manifest);
    card(MARGIN, y, quarter, { colors: first }, 'first presets');
    card(MARGIN + (quarter + GAP), y, quarter, { colors: first }, 'first presets, dark', { dark: true });
    card(MARGIN + 2 * (quarter + GAP), y, quarter, { colors: last }, 'last presets');
    card(MARGIN + 3 * (quarter + GAP), y, quarter, { colors: last }, 'last presets, dark', { dark: true });
    y += quarter + 40;
  }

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
