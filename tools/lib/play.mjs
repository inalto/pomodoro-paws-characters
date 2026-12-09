// "npm run play": one self-contained HTML page that moves a character the way the app does.
//
// The page carries the character (through the sanitizer, like everywhere else), the app engine's
// own stylesheet (lib/engine-css.mjs, kept equal to the app's by the parity test) and a small
// script that does what the engine does at run time: it shows the parts of the chosen state and
// shapes, sets the colours, moves the pupils towards the pointer inside data-pk-eye-range and
// blinks. It loads nothing from the network. It is a rehearsal room, not the app: the last
// check is still the character inside Pomodoro Paws.
import { BLINK_MAX_MS, BLINK_MIN_MS, BLINK_MS, ENGINE_CSS, EYE_EASE_MS, EYE_REACH, IDLE_MS } from './engine-css.mjs';
import { normalizeHex, paletteColors } from './palette.mjs';
import { DEFAULT_EYE_RANGE, PKC_STATES, PKC_VIEWBOX, ownPaint, parseEyeRange, parseOrigin, parseSvg, sanitizeTree } from './pkc.mjs';
import { descendants, escapeXml, getAttribute, hasAttribute, removeElement, serialize } from './xml.mjs';

/** Two extra swatches for every slot: the stress test for outlines and face lines. */
export const EXTREME_COLORS = ['#2b2623', '#f7f1e8'];

function setAttribute(el, name, value) {
  const attr = el.attributes.find((a) => a.name === name);
  if (attr) attr.value = value;
  else el.attributes.push({ name, value });
}

/** Sets properties in an inline style; the new values replace declarations of the same property. */
function setStyle(el, properties) {
  const names = Object.keys(properties);
  const kept = (getAttribute(el, 'style') ?? '')
    .split(';')
    .map((d) => d.trim())
    .filter((d) => d !== '' && !names.includes(d.slice(0, Math.max(0, d.indexOf(':'))).trim().toLowerCase()));
  setAttribute(el, 'style', [...kept, ...names.map((name) => `${name}:${properties[name]}`)].join(';'));
}

function vars(colors) {
  const out = {};
  for (const [ref, hex] of Object.entries(paletteColors(colors))) out[`--pk-${ref}`] = hex;
  return out;
}

/** JSON that is safe inside a <script> element, whatever the strings hold. */
export function scriptJson(value) {
  return JSON.stringify(value).replace(/[<>&\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
}

/**
 * The character as the engine prepares it: colour hooks bound to custom properties, loops with
 * their origin, speed and phase, ready for the stylesheet. Mirrors `prepare()` in engine.ts.
 * @returns {string | null} the `<svg>` markup, or `null` when the text is not an SVG
 */
export function prepareForPlay(svgText) {
  const root = parseSvg(svgText);
  if (!root) return null;
  sanitizeTree(root);
  for (const el of descendants(root)) if (el.localName === 'title' || el.localName === 'desc') removeElement(el);
  root.attributes = root.attributes.filter((a) => a.name !== 'width' && a.name !== 'height' && a.name !== 'id' && a.name !== 'class');
  setAttribute(root, 'viewBox', getAttribute(root, 'viewBox') || PKC_VIEWBOX);
  setAttribute(root, 'class', 'pk-root');
  setAttribute(root, 'aria-hidden', 'true');
  setAttribute(root, 'data-pk-motion', 'full');
  setAttribute(root, 'data-pk-current-state', 'idle');

  for (const el of descendants(root)) {
    const hooks = el.localName === 'stop' ? [['fill', 'stop-color']] : [['fill', 'fill'], ['stroke', 'stroke']];
    const bound = {};
    for (const [hook, property] of hooks) {
      const ref = getAttribute(el, `data-pk-${hook}`);
      if (!ref) continue;
      const own = ownPaint(el, property);
      bound[property] = `var(--pk-${ref}${own && !own.includes('var(') ? `, ${own}` : ''})`;
    }
    if (Object.keys(bound).length > 0) setStyle(el, bound);

    if (hasAttribute(el, 'data-pk-anim')) {
      const origin = parseOrigin(getAttribute(el, 'data-pk-origin'));
      const speed = Number(getAttribute(el, 'data-pk-speed') ?? '1');
      const phase = Number(getAttribute(el, 'data-pk-phase') ?? '0');
      setStyle(el, {
        ...(origin ? { 'transform-box': 'view-box', 'transform-origin': `${origin.x}px ${origin.y}px` } : {}),
        '--pk-speed': String(Number.isFinite(speed) && speed > 0 ? speed : 1),
        '--pk-phase': String(Number.isFinite(phase) ? Math.min(1, Math.max(0, phase)) : 0),
      });
    }
    if (hasAttribute(el, 'data-pk-eye')) {
      const range = parseEyeRange(getAttribute(el, 'data-pk-eye-range')) ?? { rx: DEFAULT_EYE_RANGE, ry: DEFAULT_EYE_RANGE };
      setAttribute(el, 'data-play-range', `${range.rx} ${range.ry}`);
    }
  }
  return serialize(root);
}

/** What the page needs to know: names, shapes, and every colour choice already worked out. */
export function playData(manifest) {
  return {
    id: manifest.id,
    name: manifest.name,
    author: manifest.author,
    license: manifest.license,
    states: PKC_STATES,
    variants: (manifest.variants ?? []).map((g) => ({ group: g.group, label: g.label, fallback: g.default, options: g.options.map((o) => ({ id: o.id, label: o.label })) })),
    colors: (manifest.colors ?? []).map((slot) => {
      const base = normalizeHex(slot.default) ?? '#000000';
      const list = [...new Set([base, ...(slot.presets ?? []).map((p) => normalizeHex(p)).filter(Boolean), ...EXTREME_COLORS])];
      return { slot: slot.slot, label: slot.label, choices: list.map((hex) => ({ hex, vars: vars({ [slot.slot]: hex }) })) };
    }),
    timing: { BLINK_MS, BLINK_MIN_MS, BLINK_MAX_MS, EYE_REACH, EYE_EASE_MS, IDLE_MS },
  };
}

const PAGE_CSS = `
:root{color-scheme:light;font-family:system-ui,-apple-system,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;color:#4a3a33;background:#fbf6ee}
body{margin:0;padding:20px;display:flex;flex-wrap:wrap;gap:24px;align-items:flex-start}
h1{font-size:22px;margin:0 0 2px}
p{margin:0 0 10px;font-size:13px;color:#8c7f76;max-width:46ch}
#stage{flex:0 0 auto;width:420px;height:420px;display:flex;align-items:center;justify-content:center;border-radius:24px;background:#fffdf8;border:1px solid #eadfd2}
#stage.dark{background:#2b2623}
#host{width:220px;height:220px}
#panel{flex:1 1 280px;min-width:260px}
fieldset{border:0;padding:0;margin:0 0 14px}
legend{font-size:13px;font-weight:600;padding:0;margin-bottom:6px}
button{font:inherit;font-size:13px;padding:5px 10px;margin:0 6px 6px 0;border-radius:999px;border:1px solid #d9cbbb;background:#fffdf8;color:inherit;cursor:pointer}
button[aria-pressed="true"]{background:#4a3a33;border-color:#4a3a33;color:#fffdf8}
button.swatch{width:28px;height:28px;padding:0;border-radius:50%;border:2px solid #fffdf8;box-shadow:0 0 0 1px #d9cbbb}
button.swatch[aria-pressed="true"]{box-shadow:0 0 0 2px #4a3a33}
button:focus-visible{outline:2px solid #2f6fdb;outline-offset:2px}
`;

// The run-time half of the engine, small enough to read. It runs in the page, not in Node.
function pageScript() {
  /* global document, window, requestAnimationFrame */
  const data = JSON.parse(document.getElementById('play-data').textContent);
  const svg = document.querySelector('#host svg');
  const stage = document.getElementById('stage');
  const host = document.getElementById('host');
  const panel = document.getElementById('panel');
  const T = data.timing;
  let state = 'idle';
  const selected = {};
  for (const g of data.variants) selected[g.group] = g.fallback;

  // Visibility: data-pk-state and variants, as refreshVisibility() in the engine.
  const toggles = [...svg.querySelectorAll('[data-pk-state], [data-pk-variant-group]')].map((el) => {
    const states = el.getAttribute('data-pk-state');
    const group = el.getAttribute('data-pk-variant-group');
    const variant = el.getAttribute('data-pk-variant');
    el.removeAttribute('display');
    el.style.removeProperty('display');
    return { el, states: states === null ? null : states.split(/\s+/).filter(Boolean), group: group && variant ? group : null, variant };
  });
  const eyes = [...svg.querySelectorAll('[data-pk-eye]')]
    .map((el) => {
      const [rx, ry] = el.getAttribute('data-play-range').split(' ').map(Number);
      return { pupils: [...el.querySelectorAll('[data-pk-pupil]')], rx, ry, x: 0, y: 0, centre: null };
    })
    .filter((eye) => eye.pupils.length > 0);

  function refresh() {
    svg.setAttribute('data-pk-current-state', state);
    for (const t of toggles) {
      const ok = (t.states === null || t.states.includes(state)) && (t.group === null || selected[t.group] === t.variant);
      if (ok) t.el.style.removeProperty('display');
      else t.el.style.setProperty('display', 'none');
    }
    for (const eye of eyes) eye.centre = null;
  }

  // Eyes: pupilOffset() and frame() of the engine.
  let pointer = null;
  let raf = 0;
  let last = 0;
  let idle = 0;
  const round2 = (n) => Math.round(n * 100) / 100;
  function toViewBox(x, y) {
    const m = svg.getScreenCTM();
    const det = m ? m.a * m.d - m.b * m.c : 0;
    if (!det) return null;
    return { x: (m.d * (x - m.e) - m.c * (y - m.f)) / det, y: (m.a * (y - m.f) - m.b * (x - m.e)) / det };
  }
  function centreOf(eye) {
    if (eye.centre) return eye.centre;
    let centre = { x: 100, y: 100 };
    try {
      const pupil = eye.pupils[0];
      const box = pupil.getBBox();
      const own = pupil.getScreenCTM();
      const bx = box.x + box.width / 2;
      const by = box.y + box.height / 2;
      const at = toViewBox(own.a * bx + own.c * by + own.e, own.b * bx + own.d * by + own.f);
      if (at) centre = { x: at.x - eye.x, y: at.y - eye.y };
    } catch {
      // A hidden eye cannot be measured: the middle of the picture will do until it shows.
    }
    eye.centre = centre;
    return centre;
  }
  function place(eye, x, y) {
    eye.x = x;
    eye.y = y;
    for (const pupil of eye.pupils) {
      if (x === 0 && y === 0) pupil.style.removeProperty('transform');
      else pupil.style.setProperty('transform', `translate(${round2(x)}px, ${round2(y)}px)`);
    }
  }
  function frame(now) {
    raf = 0;
    const dt = last ? Math.min(100, Math.max(1, now - last)) : 16;
    last = now;
    const target = pointer ? toViewBox(pointer.x, pointer.y) : null;
    const k = 1 - Math.exp(-dt / T.EYE_EASE_MS);
    let moving = false;
    for (const eye of eyes) {
      let goal = { x: 0, y: 0 };
      if (target) {
        const c = centreOf(eye);
        const dx = target.x - c.x;
        const dy = target.y - c.y;
        const dist = Math.hypot(dx, dy);
        const reach = Math.min(1, dist / T.EYE_REACH);
        if (dist >= 0.01) goal = { x: (dx / dist) * eye.rx * reach, y: (dy / dist) * eye.ry * reach };
      }
      const dx = goal.x - eye.x;
      const dy = goal.y - eye.y;
      if (Math.abs(dx) < 0.03 && Math.abs(dy) < 0.03) place(eye, goal.x, goal.y);
      else {
        place(eye, eye.x + dx * k, eye.y + dy * k);
        moving = true;
      }
    }
    if (moving) schedule();
    else last = 0;
  }
  function schedule() {
    if (!raf) raf = requestAnimationFrame(frame);
  }
  function release() {
    pointer = null;
    schedule();
  }
  function onPointer(event) {
    pointer = { x: event.clientX, y: event.clientY };
    window.clearTimeout(idle);
    idle = window.setTimeout(release, T.IDLE_MS);
    schedule();
  }
  window.addEventListener('pointermove', onPointer, { passive: true });
  window.addEventListener('pointerdown', onPointer, { passive: true });
  document.documentElement.addEventListener('pointerleave', release);

  // Blink: now and then, and on request.
  let blinkEnd = 0;
  function blink() {
    svg.classList.remove('pk-blink');
    void svg.getBoundingClientRect();
    svg.classList.add('pk-blink');
    window.clearTimeout(blinkEnd);
    blinkEnd = window.setTimeout(() => svg.classList.remove('pk-blink'), T.BLINK_MS + 40);
  }
  (function loop() {
    window.setTimeout(() => {
      if (!document.hidden) blink();
      loop();
    }, T.BLINK_MIN_MS + Math.random() * (T.BLINK_MAX_MS - T.BLINK_MIN_MS));
  })();

  // Controls
  function group(title, choices, isOn, pick, swatch) {
    const set = document.createElement('fieldset');
    const legend = document.createElement('legend');
    legend.textContent = title;
    set.append(legend);
    const buttons = choices.map((choice) => {
      const button = document.createElement('button');
      button.type = 'button';
      if (swatch) {
        button.className = 'swatch';
        button.style.background = choice.hex;
        button.title = choice.hex;
        button.setAttribute('aria-label', `${title}: ${choice.hex}`);
      } else {
        button.textContent = choice.label;
      }
      button.addEventListener('click', () => {
        pick(choice);
        sync();
      });
      set.append(button);
      return button;
    });
    const sync = () => buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(isOn(choices[i]))));
    sync();
    panel.append(set);
  }
  group('State', data.states.map((id) => ({ id, label: id })), (c) => c.id === state, (c) => {
    state = c.id;
    refresh();
  });
  for (const g of data.variants) {
    group(`${g.label} (${g.group})`, g.options.map((o) => ({ id: o.id, label: `${o.label} (${o.id})` })), (c) => selected[g.group] === c.id, (c) => {
      selected[g.group] = c.id;
      refresh();
    });
  }
  for (const slot of data.colors) {
    let current = slot.choices[0];
    const apply = (choice) => {
      current = choice;
      for (const [name, value] of Object.entries(choice.vars)) svg.style.setProperty(name, value);
    };
    apply(current);
    group(`${slot.label} (${slot.slot})`, slot.choices, (c) => c === current, apply, true);
  }
  let size = 220;
  group('Size', [220, 200, 88, 64, 48].map((px) => ({ id: px, label: `${px} px` })), (c) => c.id === size, (c) => {
    size = c.id;
    host.style.width = host.style.height = `${size}px`;
    for (const eye of eyes) eye.centre = null;
  });
  let dark = false;
  group('Background', [{ id: false, label: 'light' }, { id: true, label: 'dark' }], (c) => c.id === dark, (c) => {
    dark = c.id;
    stage.classList.toggle('dark', dark);
  });
  let motion = 'full';
  group('Motion', [{ id: 'full', label: 'full' }, { id: 'reduced', label: 'reduced (no loops)' }], (c) => c.id === motion, (c) => {
    motion = c.id;
    svg.setAttribute('data-pk-motion', motion);
  });
  group('Eyes', [{ id: 'blink', label: 'blink now' }], () => false, blink);
  refresh();
}

/**
 * The whole page.
 * @param {string} svgText
 * @param {any} manifest
 * @returns {string | null} `null` when the text is not an SVG
 */
export function renderPlayPage(svgText, manifest) {
  const svg = prepareForPlay(svgText);
  if (svg === null) return null;
  const title = escapeXml(`${manifest.name}: play`);
  return (
    '<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
    `<title>${title}</title>\n` +
    `<style>${PAGE_CSS}</style>\n<style data-pk-engine="1">\n${ENGINE_CSS}\n</style>\n</head>\n<body>\n` +
    `<div id="stage"><div id="host">${svg}</div></div>\n` +
    '<div id="panel">\n' +
    `<h1>${escapeXml(manifest.name)}</h1>\n` +
    `<p>${escapeXml(`${manifest.id} · ${manifest.author} · ${manifest.license}`)}</p>\n` +
    "<p>Move the pointer around: the pupils follow it and must stay inside the eyes. This page uses the app engine's own " +
    'stylesheet and the same rules for states, shapes, colors, eyes and blinking, but it is not the app: before you ' +
    'open a pull request, add the character to Pomodoro Paws too if your version can.</p>\n' +
    '</div>\n' +
    `<script type="application/json" id="play-data">${scriptJson(playData(manifest))}</script>\n` +
    `<script>(${pageScript.toString()})();</script>\n` +
    '</body>\n</html>\n'
  );
}
