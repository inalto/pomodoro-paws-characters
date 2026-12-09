// The one-file form of a character: `<id>.pkc.json`.
//
//   { "pkc": 1, "manifest": { …manifest.json… }, "svg": "<svg …>…</svg>" }
//
// UTF-8, at most 80 KB. It is what a user downloads and gives to the app
// (Personalizza → Aggiungi personaggio); the app also accepts the two loose files.
import { PKC_VERSION } from './pkc.mjs';

/**
 * Builds the text of a bundle. The manifest is embedded as parsed, the drawing as written
 * (with LF line endings): what was reviewed is what is shipped.
 * @param {object} manifest
 * @param {string} svgText
 * @returns {string}
 */
export function makeBundle(manifest, svgText) {
  return `${JSON.stringify({ pkc: PKC_VERSION, manifest, svg: svgText }, null, 2)}\n`;
}

/**
 * Reads a bundle back.
 * @param {string} text
 * @returns {{ manifest: unknown, svg: string }}
 * @throws when the text is not a PKC v1 bundle
 */
export function parseBundle(text) {
  const data = JSON.parse(text);
  if (typeof data !== 'object' || data === null || Array.isArray(data)) throw new Error('bundle: must be a JSON object');
  if (data.pkc !== PKC_VERSION) throw new Error(`bundle: "pkc" must be ${PKC_VERSION}`);
  if (typeof data.manifest !== 'object' || data.manifest === null || Array.isArray(data.manifest)) {
    throw new Error('bundle: "manifest" must be an object');
  }
  if (typeof data.svg !== 'string') throw new Error('bundle: "svg" must be a string');
  const extra = Object.keys(data).filter((key) => !['pkc', 'manifest', 'svg'].includes(key));
  if (extra.length > 0) throw new Error(`bundle: unknown field "${extra[0]}"`);
  return { manifest: data.manifest, svg: data.svg };
}
