// Port of the app's src/characters/palette.ts (PKC v1 colour slots and derived shades).
// Keep it identical: tools/tests/parity.test.mjs compares it with the original when the app's
// repository is checked out next to this one.

/** Shades the engine derives from every color slot: `<slot>-dark`, `<slot>-light` and `<slot>-ink`. */
export const DERIVED_SUFFIXES = ['dark', 'light', 'ink'];

/** Slot and variant names: lower-case words separated by single dashes. */
export const NAME_RE = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

const HEX6_RE = /^#[0-9a-f]{6}$/i;
const HEX3_RE = /^#[0-9a-f]{3}$/i;

/** Strict `#rrggbb` check (the only form a manifest may use). */
export function isHexColor(value) {
  return typeof value === 'string' && HEX6_RE.test(value);
}

/** Lower-case `#rrggbb` from `#rgb` / `#rrggbb` (any case, surrounding spaces); `null` if not a hex color. */
export function normalizeHex(value) {
  if (typeof value !== 'string') return null;
  const v = value.trim().toLowerCase();
  if (HEX6_RE.test(v)) return v;
  if (HEX3_RE.test(v)) return `#${v[1]}${v[1]}${v[2]}${v[2]}${v[3]}${v[3]}`;
  return null;
}

const clamp01 = (n) => Math.min(1, Math.max(0, n));

/** @returns {{ h: number, s: number, l: number }} h 0..360, s and l 0..1 */
export function hexToHsl(hex) {
  const v = normalizeHex(hex) ?? '#000000';
  const r = parseInt(v.slice(1, 3), 16) / 255;
  const g = parseInt(v.slice(3, 5), 16) / 255;
  const b = parseInt(v.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  let h;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  h *= 60;
  if (h < 0) h += 360;
  return { h, s: clamp01(s), l };
}

export function hslToHex({ h, s, l }) {
  const sat = clamp01(s);
  const lig = clamp01(l);
  const c = (1 - Math.abs(2 * lig - 1)) * sat;
  const hp = (((h % 360) + 360) % 360) / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  const [r, g, b] =
    hp < 1 ? [c, x, 0] : hp < 2 ? [x, c, 0] : hp < 3 ? [0, c, x] : hp < 4 ? [0, x, c] : hp < 5 ? [x, 0, c] : [c, 0, x];
  const m = lig - c / 2;
  const to = (n) =>
    Math.round(clamp01(n + m) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${to(r)}${to(g)}${to(b)}`;
}

/** WCAG relative luminance of a hex color, 0..1. */
export function luminance(hex) {
  const v = normalizeHex(hex) ?? '#000000';
  const channel = (i) => {
    const c = parseInt(v.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

/** WCAG contrast ratio between two hex colors, 1..21. */
export function contrast(a, b) {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Below this lightness a darker shade would be invisible, so `-dark` goes lighter instead. */
const DARK_FLIP_BELOW = 0.3;

/**
 * The derived shade of a base color (`dark`, `light` or `ink`), exactly as the app computes it.
 * @param {string} hex
 * @param {'dark' | 'light' | 'ink'} suffix
 */
export function shade(hex, suffix) {
  const { h, s, l } = hexToHsl(hex);
  if (suffix === 'light') return hslToHex({ h, s: s * 0.9, l: l + (1 - l) * 0.5 });
  if (suffix === 'ink') {
    const darkInk = hslToHex({ h, s: Math.min(s, 0.3), l: 0.18 });
    const lightInk = hslToHex({ h, s: Math.min(s, 0.3), l: 0.94 });
    return contrast(hex, darkInk) >= contrast(hex, lightInk) ? darkInk : lightInk;
  }
  if (l < DARK_FLIP_BELOW) return hslToHex({ h, s: s * 0.8, l: l + 0.22 });
  return hslToHex({ h, s: s * 0.82, l: l - 0.2 });
}

/** `fur-dark` → `fur`; `fur` → `fur`. */
export function baseSlot(ref) {
  for (const suffix of DERIVED_SUFFIXES) {
    if (ref.endsWith(`-${suffix}`)) return ref.slice(0, -suffix.length - 1);
  }
  return ref;
}

/** True when the name ends with a reserved shade suffix (not allowed for a manifest slot). */
export function isDerivedName(name) {
  return baseSlot(name) !== name;
}

/** Every slot reference a set of slot colors resolves: `fur`, `fur-dark`, `fur-light`, `fur-ink` → hex. */
export function paletteColors(colors) {
  /** @type {Record<string, string>} */
  const out = {};
  for (const [slot, value] of Object.entries(colors)) {
    const hex = normalizeHex(value);
    if (!hex) continue;
    out[slot] = hex;
    for (const suffix of DERIVED_SUFFIXES) out[`${slot}-${suffix}`] = shade(hex, suffix);
  }
  return out;
}
