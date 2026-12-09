// The stylesheet of the app's engine, and the numbers of its eye tracking and blinking.
//
// A port of src/characters/engine.ts in the app (ENGINE_CSS and the constants next to it), used
// by "npm run play" to move a character the way the app does. tools/tests/parity.test.mjs
// requires ENGINE_CSS to equal the app's, character for character. Do not edit it here first:
// change the app, then port.

export const BLINK_MS = 200;
/** The numbers the app keeps private: copied by hand, they are not covered by the parity test. */
export const EYE_REACH = 90;
export const EYE_EASE_MS = 110;
export const IDLE_MS = 4000;
export const BLINK_MIN_MS = 2500;
export const BLINK_MAX_MS = 6000;

const M = 'svg.pk-root[data-pk-motion="full"]';
const loop = (anim, name, seconds) =>
  `${M} [data-pk-anim="${anim}"]{--pk-dur:calc(${seconds}s*var(--pk-tempo)/var(--pk-speed,1));` +
  `animation:pk-${name} var(--pk-dur) ease-in-out calc(var(--pk-dur)*var(--pk-phase,0)*-1) infinite}`;

export const ENGINE_CSS = [
  'svg.pk-root{display:block;width:100%;height:100%;overflow:visible;transform-origin:50% 100%;--pk-tempo:1;' +
    'pointer-events:none;-webkit-user-select:none;user-select:none}',
  'svg.pk-root[data-pk-current-state="focus"]{--pk-tempo:.85}',
  'svg.pk-root[data-pk-current-state="break"]{--pk-tempo:1.6}',
  'svg.pk-root[data-pk-current-state="done"]{--pk-tempo:.6}',
  'svg.pk-root [data-pk-anim]{transform-box:fill-box;transform-origin:50% 100%}',
  'svg.pk-root [data-pk-blink]{transform-box:fill-box;transform-origin:50% 50%}',
  loop('breathe', 'breathe', 4),
  loop('sway', 'sway', 5),
  loop('bob', 'bob', 3.6),
  loop('wag', 'wag', 2.2),
  loop('float', 'float', 3),
  loop('wiggle', 'wiggle', 2.4),
  // Focus: a small "working" nod and quick typing taps instead of the lazy defaults.
  `${M}[data-pk-current-state="focus"] [data-pk-anim="bob"]{--pk-dur:calc(1.2s/var(--pk-speed,1));animation-name:pk-work}`,
  `${M}[data-pk-current-state="focus"] [data-pk-anim="wiggle"]{--pk-dur:calc(.46s/var(--pk-speed,1));animation-name:pk-type}`,
  // Done: one happy hop of the whole character.
  `${M}[data-pk-current-state="done"]{animation:pk-hop .9s cubic-bezier(.3,.7,.3,1) 1}`,
  `${M}.pk-blink [data-pk-blink]{animation:pk-blink ${BLINK_MS}ms ease-in-out 1}`,
  '@keyframes pk-breathe{0%,100%{transform:scale(1,1)}50%{transform:scale(1.012,1.028)}}',
  '@keyframes pk-sway{0%,100%{transform:rotate(-2.5deg)}50%{transform:rotate(2.5deg)}}',
  '@keyframes pk-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-2.5px)}}',
  '@keyframes pk-work{0%,100%{transform:translateY(0)}50%{transform:translateY(1.6px)}}',
  '@keyframes pk-wag{0%,100%{transform:rotate(-7deg)}50%{transform:rotate(7deg)}}',
  '@keyframes pk-float{0%,100%{transform:translateY(0);opacity:1}50%{transform:translateY(-5px);opacity:.65}}',
  '@keyframes pk-wiggle{0%,55%,100%{transform:rotate(0)}66%{transform:rotate(-6deg)}78%{transform:rotate(5deg)}90%{transform:rotate(-3deg)}}',
  '@keyframes pk-type{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}',
  '@keyframes pk-hop{0%,100%{transform:translateY(0) scale(1,1)}18%{transform:translateY(0) scale(1.05,.93)}' +
    '50%{transform:translateY(-5%) scale(.97,1.04)}82%{transform:translateY(0) scale(1.04,.95)}}',
  '@keyframes pk-blink{0%,100%{transform:scaleY(1)}40%,60%{transform:scaleY(.12)}}',
].join('\n');
