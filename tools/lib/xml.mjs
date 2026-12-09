// A very small element tree on top of saxes, the strict XML parser that jsdom uses.
// It exposes only what the PKC validator needs (names, namespaces, attributes in document
// order, parents and children), so the validator code can stay a line-by-line port of the
// app's src/characters/validate.ts, which runs on the browser's DOM.
import { SaxesParser } from 'saxes';

/**
 * @typedef {object} XmlAttribute
 * @property {string} name qualified name, as written (`xlink:href`)
 * @property {string} value
 *
 * @typedef {object} XmlElement
 * @property {string} tagName qualified name, as written (`svg`, `x:g`)
 * @property {string} localName
 * @property {string} namespaceURI
 * @property {XmlAttribute[]} attributes in document order, `xmlns` declarations included (as in the DOM)
 * @property {XmlElement[]} children element children only
 * @property {XmlElement | null} parent
 * @property {string} text character data directly inside the element
 *
 * @typedef {object} XmlDocument
 * @property {XmlElement} root
 * @property {boolean} hasDoctype
 * @property {string[]} processingInstructions targets of every `<?target …?>` (the XML declaration is not one)
 * @property {number} comments how many `<!-- … -->` comments the document holds
 * @property {number} cdataSections how many `<![CDATA[ … ]]>` sections the document holds
 */

/**
 * Parses a whole XML document. Throws on anything that is not well-formed, namespaces included.
 * @param {string} text
 * @returns {XmlDocument}
 */
export function parseXml(text) {
  const parser = new SaxesParser({ xmlns: true });
  /** @type {XmlElement | null} */
  let root = null;
  /** @type {XmlElement | null} */
  let current = null;
  let hasDoctype = false;
  /** @type {string[]} */
  const processingInstructions = [];
  let comments = 0;
  let cdataSections = 0;

  parser.on('error', (error) => {
    throw error;
  });
  parser.on('doctype', () => {
    hasDoctype = true;
  });
  parser.on('processinginstruction', (pi) => {
    processingInstructions.push(pi.target);
  });
  parser.on('comment', () => {
    comments += 1;
  });
  parser.on('opentag', (tag) => {
    /** @type {XmlElement} */
    const el = {
      tagName: tag.name,
      localName: tag.local,
      namespaceURI: tag.uri,
      attributes: Object.values(tag.attributes).map((a) => ({ name: a.name, value: a.value })),
      children: [],
      parent: current,
      text: '',
    };
    if (current) current.children.push(el);
    else root = el;
    current = el;
  });
  parser.on('closetag', () => {
    current = current ? current.parent : null;
  });
  const onText = (/** @type {string} */ chunk) => {
    if (current) current.text += chunk;
  };
  parser.on('text', onText);
  // saxes reports a whole CDATA section in one event.
  parser.on('cdata', (chunk) => {
    cdataSections += 1;
    onText(chunk);
  });

  parser.write(text).close();
  if (!root) throw new Error('document has no root element');
  return { root, hasDoctype, processingInstructions, comments, cdataSections };
}

/** `el.getAttribute(name)`: the value, or `null` when the attribute is absent. */
export function getAttribute(el, name) {
  for (const attr of el.attributes) if (attr.name === name) return attr.value;
  return null;
}

/** `el.hasAttribute(name)`. */
export function hasAttribute(el, name) {
  return el.attributes.some((attr) => attr.name === name);
}

/** `el.querySelectorAll('*')`: every descendant element, in document order. */
export function descendants(el) {
  /** @type {XmlElement[]} */
  const out = [];
  const walk = (node) => {
    for (const child of node.children) {
      out.push(child);
      walk(child);
    }
  };
  walk(el);
  return out;
}

/** `el.querySelector('[name]')`: the first descendant carrying the attribute, or `null`. */
export function descendantWith(el, name) {
  return descendants(el).find((node) => hasAttribute(node, name)) ?? null;
}

/** `el.closest('[name]')`: the element itself or its nearest ancestor carrying the attribute, or `null`. */
export function closestWith(el, name) {
  for (let node = el; node; node = node.parent) if (hasAttribute(node, name)) return node;
  return null;
}

/** Removes an element from its parent (`el.remove()`). */
export function removeElement(el) {
  if (!el.parent) return;
  const index = el.parent.children.indexOf(el);
  if (index !== -1) el.parent.children.splice(index, 1);
  el.parent = null;
}

/** Deep copy of an element and everything below it. */
export function cloneTree(el, parent = null) {
  const copy = {
    tagName: el.tagName,
    localName: el.localName,
    namespaceURI: el.namespaceURI,
    attributes: el.attributes.map((a) => ({ name: a.name, value: a.value })),
    children: [],
    parent,
    text: el.text,
  };
  copy.children = el.children.map((child) => cloneTree(child, copy));
  return copy;
}

/** Escapes a string for use as an XML attribute value or text. Control characters are dropped. */
export function escapeXml(value) {
  let out = '';
  for (const char of String(value)) {
    const code = char.codePointAt(0);
    if (char === '&') out += '&amp;';
    else if (char === '<') out += '&lt;';
    else if (char === '>') out += '&gt;';
    else if (char === '"') out += '&quot;';
    else if (char === "'") out += '&#39;';
    else if (code === 0x09 || code === 0x0a || code === 0x0d) out += `&#${code};`;
    else if (code <= 0x1f || code === 0x7f) continue;
    else out += char;
  }
  return out;
}

/**
 * Serializes an element tree: elements and attributes only (no text, comments or
 * processing instructions), one stable form for equal trees.
 * @param {XmlElement} el
 * @param {(el: XmlElement) => boolean} [keepText] elements whose text content is written out
 */
export function serialize(el, keepText = () => false) {
  const attrs = el.attributes.map((a) => ` ${a.name}="${escapeXml(a.value)}"`).join('');
  const inner = el.children.map((child) => serialize(child, keepText)).join('') + (keepText(el) ? escapeXml(el.text) : '');
  return inner ? `<${el.tagName}${attrs}>${inner}</${el.tagName}>` : `<${el.tagName}${attrs}/>`;
}
