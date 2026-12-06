// Two-color creatures, part 2: black-red and red-green.
import { svg, lin, rad, blur, rect, path, g, circ, ridge, peaks, pine, oak, specks, smooth, rimFilter, rng, between, r1, shadow, eye, flame, moon, grip } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';

const SIL = '#0b0a0c';
const pool = (id, cx, cy, r, color, op = 0.8) => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${r}"><stop offset="0" stop-color="${color}" stop-opacity="${op}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient><circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${id})"/>`;
const fig = (b) => `<g fill="${SIL}">${b.far}${b.near}</g>`;
export const fireGrad = () => lin('fire', [[0, '#fff6c4'], [0.35, '#ffc04a'], [0.75, '#f0601e'], [1, '#a8180c']]);
export const flames = (R, n, x0, x1, base, hMin, hMax, wMin, wMax) => { let d = ''; for (let i = 0; i < n; i++) d += flame(between(R, x0, x1), base, between(R, wMin, wMax), between(R, hMin, hMax), between(R, -2, 2)); return d; };
const skyBR = () => lin('sky', [[0, '#0a0204'], [0.55, '#3a0a10'], [1, '#8a2010']]);
const skyRG = () => lin('sky', [[0, '#1a1006'], [0.55, '#5a4a14'], [1, '#d8803a']]);
export const horns = (b, k = 1) => { const u = b.unit, [hx, hy] = b.head; return [-1, 1].map((d) => `M${r1(hx + d * u * 0.6)} ${r1(hy - u * 0.4)}C${r1(hx + d * u * 1.5 * k)} ${r1(hy - u * 0.9)} ${r1(hx + d * u * 1.5 * k)} ${r1(hy - u * 1.9 * k)} ${r1(hx + d * u * 1 * k)} ${r1(hy - u * 2.4 * k)}C${r1(hx + d * u * 1.1 * k)} ${r1(hy - u * 1.5)} ${r1(hx + d * u * 0.8)} ${r1(hy - u * 1.1)} ${r1(hx + d * u * 0.2)} ${r1(hy - u * 0.8)}Z`).join(''); };
export const batWing = (x, y, span, up, dir) => smooth([[x, y], [x + dir * span * 0.3, y - up], [x + dir * span * 0.7, y - up * 1.1], [x + dir * span, y - up * 0.6, 0], [x + dir * span * 0.82, y - up * 0.05], [x + dir * span * 0.72, y + up * 0.15, 0], [x + dir * span * 0.56, y + up * 0.05], [x + dir * span * 0.44, y + up * 0.3, 0], [x + dir * span * 0.3, y + up * 0.15], [x + dir * span * 0.16, y + up * 0.4, 0], [x, y + up * 0.3]]);

export const seatLegs = (b, spread = 1) => { const u = b.unit, x = b.head[0], y = b.hipY; return [-1, 1].map((s) => taper([[x + s * u * 0.4, y, u * 0.75], [x + s * u * (1.1 * spread), y + u * 1.0, u * 0.6], [x + s * u * (1.2 * spread), y + u * 2.6, u * 0.42]]) + smooth([[x + s * u * (1.2 * spread) - u * 0.4, y + u * 2.5], [x + s * u * (1.2 * spread) + u * 0.4, y + u * 2.5], [x + s * u * (1.2 * spread) + s * u * 0.7, y + u * 2.9, 0], [x + s * u * (1.2 * spread) - s * u * 0.5, y + u * 2.9, 0]])); };
export const upper = (id, b) => `<clipPath id="${id}"><rect x="-10" y="-10" width="220" height="${r1(b.hipY + b.unit * 0.35 + 10)}"/></clipPath>`;
export const blade = (x, y, deg, len, w, teeth) => { const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), nx = -s, ny = c; const P = (t, o) => `${r1(x + c * t + nx * o)} ${r1(y + s * t + ny * o)}`; let d = `M${P(0, -w / 2)}`; const n = teeth || 0; for (let i = 1; i <= 10; i++) { const t = (len * 0.92 * i) / 10; d += `L${P(t, -w / 2 - (n && i % 2 ? 2 : 0))}`; } d += `L${P(len, 0)}L${P(len * 0.92, w / 2)}L${P(0, w / 2)}Z`; return d; };
export const guard = (x, y, deg, half) => { const a = ((deg + 90) * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return `M${r1(x - c * half)} ${r1(y - s * half)}L${r1(x + c * half)} ${r1(y + s * half)}`; };
export const claws = (x, y, dir, s = 1) => [-1, 0, 1].map((k) => `M${r1(x)} ${r1(y)}q${r1(dir * 2 * s)} ${r1((k * 1.5 - 1) * s)} ${r1(dir * 3.5 * s)} ${r1((k * 2.5 + 1) * s)}`).join('');

/* ------------------------------------------------------------------ black-red */

/** BR 1: an imp with a pitchfork hovering over a burning brazier. */
export function br1() {
  const R = rng(15001);
  const b = biped({ x: 100, ground: 82, h: 46, build: 0.85, stance: 1.0, armL: [-0.8, 0.4, -1.4, 1.0], armR: [0.8, -0.4, 1.4, -1.6] });
  const u = b.unit;
  const tail = taper([[b.head[0] - 2, b.hipY, 2.4], [b.head[0] - 14, b.hipY + 6, 1.6], [b.head[0] - 20, b.hipY - 4, 0.8]]) + `M${r1(b.head[0] - 20)} ${r1(b.hipY - 8)}l-3 5 6 0z`;
  const [rx, ry] = b.hands.R;
  const fork = `M${r1(rx)} ${r1(ry + 18)}V${r1(ry - 12)}M${r1(rx - 4)} ${r1(ry - 12)}V${r1(ry - 19)}M${r1(rx)} ${r1(ry - 12)}V${r1(ry - 21)}M${r1(rx + 4)} ${r1(ry - 12)}V${r1(ry - 19)}M${r1(rx - 4)} ${r1(ry - 12)}H${r1(rx + 4)}`;
  const brazier = 'M70 100H130L124 112Q100 118 76 112ZM96 112h8v10h-8zM84 132L97 120h6L116 132h-5L100 123L89 132Z';
  return svg(
    [skyBR(), fireGrad(), rimFilter('rim', '#ffb080', 0, -1), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('fire', 100, 96, 70, '#ff8a2a', 0.75),
      path('M-6 132H206V146H-6Z', '#100404'),
      g('filter="url(#rim)"', [path(brazier, SIL), path(batWing(b.head[0], b.shoulderY, 24, 15, -1), SIL), path(batWing(b.head[0], b.shoulderY, 24, 15, 1), SIL), fig(b), path(horns(b, 0.8), SIL), path(tail, SIL), path(fork, 'none', `stroke="${SIL}" stroke-width="1.4" stroke-linecap="round"`)]),
      path(flames(R, 9, 76, 124, 101, 8, 15, 5, 9), 'url(#fire)'),
      eye(b.head[0] - u * 0.25, b.head[1], u * 0.13, '#ffe04a'), eye(b.head[0] + u * 0.25, b.head[1], u * 0.13, '#ffe04a', -1),
      specks(R, 30, 40, 20, 160, 110, '#ffb050', 0.3, 0.9),
    ],
  );
}

/** BR 2: a blood-knight with a long saw-toothed sword before a burning chapel. */
export function br2() {
  const R = rng(15002);
  const b = biped({ x: 84, ground: 126, h: 66, build: 1.15, stance: 1.3, armL: [-0.5, 1.1, -0.7, 2.0], armR: [1.2, 0.2, 2.2, -0.4] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R, [lx, ly] = b.hands.L;
  const helmD = `M${r1(hx - u * 0.6)} ${r1(hy + u * 0.6)}V${r1(hy - u * 0.3)}L${r1(hx - u * 0.35)} ${r1(hy - u * 0.75)}H${r1(hx + u * 0.35)}L${r1(hx + u * 0.6)} ${r1(hy - u * 0.3)}V${r1(hy + u * 0.6)}Z` + horns(b, 0.7);
  const ang = -58;
  return svg(
    [skyBR(), fireGrad(), rimFilter('rim', '#ffa070', 0.6, -0.8), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('fire', 160, 92, 70, '#ff7a2a', 0.7),
      path('M136 126V86l14-12 14 12v40ZM144 74L150 38L156 74Z', '#1a0606'), path('M150 38V28M146 32H154', 'none', 'stroke="#1a0606" stroke-width="2"'),
      path('M146 112V102a4 4 0 0 1 8 0V112Z', '#ffb040'),
      path(flames(R, 8, 134, 166, 88, 8, 22, 4, 8), 'url(#fire)'),
      path('M-6 126H206V146H-6Z', '#120404'),
      shadow(84, 127, 44),
      g('filter="url(#rim)"', [fig(b), path(helmD, SIL), path(blade(rx, ry, ang, 50, 5, true), SIL), path(guard(rx + 3 * Math.cos(ang * Math.PI / 180), ry + 3 * Math.sin(ang * Math.PI / 180), ang, 7), 'none', `stroke="${SIL}" stroke-width="2.4" stroke-linecap="round"`), grip(rx, ry, ang, u * 0.75, SIL, '#000'), grip(lx, ly, 100, u * 0.7, SIL, '#000')]),
      path(`M${r1(hx - u * 0.4)} ${r1(hy)}h${r1(u * 0.8)}`, 'none', 'stroke="#ff4a3a" stroke-width="1.3"'),
      specks(R, 24, 0, 20, 200, 120, '#ffb050', 0.3, 1),
    ],
  );
}

/** BR 3: a hellhound pack leader on a ridge of ash, fire pouring from its open jaws. */
export function br3() {
  const R = rng(15003);
  const body = smooth([[48, 92], [58, 82], [84, 80], [108, 78], [124, 74], [138, 82], [140, 100], [130, 110], [114, 102], [86, 98], [62, 100]]);
  const head = 'M132 80L140 74L150 76L156 82L170 88L171 92L152 93L146 96L164 104L162 109L144 106L134 100Z';
  const ears = 'M138 78L136 66L145 76ZM144 77L146 66L150 78Z';
  let mane = 'M110 80';
  for (let i = 0; i <= 8; i++) { const t = i / 8, x = 110 + t * 30, y = 78 - Math.sin(t * Math.PI) * 6; mane += `L${r1(x - 1.5)} ${r1(y - 8 - (i % 2) * 3)}L${r1(x + 2)} ${r1(y)}`; }
  mane += 'L142 92L132 100L116 92Z';
  const legs = [
    taper([[128, 100, 12], [132, 112, 7], [130, 118, 5.5], [135, 124, 4.5]]), taper([[118, 98, 11], [114, 112, 6.5], [116, 118, 5], [121, 124, 4.5]]),
    taper([[60, 94, 15], [72, 108, 7], [60, 116, 4.5], [64, 124, 4]]), taper([[72, 96, 13], [82, 108, 7], [76, 116, 4.5], [82, 124, 4]]),
  ];
  const paws = [[136, 124], [122, 124], [66, 124], [84, 124]].map(([x, y]) => `M${x - 4} ${y}q4 -5 8 0z`).join('');
  const tail = taper([[52, 88, 5], [38, 80, 3], [26, 84, 1.2]]);
  const breath = 'M150 96C164 90 182 86 202 80C194 92 198 98 206 104C194 104 186 110 202 120C182 116 168 110 152 100Z';
  return svg(
    [skyBR(), fireGrad(), lin('fireH', [[0, '#fff6c4'], [0.4, '#ffc04a'], [1, '#d0301a']], 1, 0), rimFilter('rim', '#ffa070', 0.4, -0.9), blur('soft', 1.4)],
    [
      rect('url(#sky)'), moon(50, 30, 12, '#ff6a4a', 2), pool('br', 176, 100, 40, '#ff8a2a', 0.6),
      peaks(R, 110, 10, 26, 5, '#1e0808', 'opacity=".9"'),
      path(smooth([[0, 146], [10, 126], [80, 122], [150, 122], [190, 128], [206, 146]]), '#0e0404'),
      path(breath, 'url(#fireH)'),
      g('filter="url(#rim)"', [...legs.map((d) => path(d, SIL)), path(paws, SIL), path(tail, SIL), path(body, SIL), path(mane, SIL), path(head, SIL), path(ears, SIL)]),
      path('M156 93l2 3 2-3M161 92l1.5 3 1.5-3M150 104l2 -3 2 3', 'none', 'stroke="#fff0c0" stroke-width=".6"'),
      eye(150, 81, 0.9, '#ffe04a'),
      specks(R, 30, 0, 20, 200, 130, '#ff8a4a', 0.3, 1),
    ],
  );
}

/** BR 4: a horned demon berserker swinging a chained flail through a battlefield of fire. */
export function br4() {
  const R = rng(15004);
  const b = biped({ x: 92, ground: 128, h: 80, build: 1.4, stance: 1.2, armL: [-0.4, 1.2, -0.6, 2.2], armR: [1.4, -0.6, 2.4, -1.4] });
  const u = b.unit, [rx, ry] = b.hands.R;
  let chain = '';
  for (let k = 0; k < 6; k++) chain += `<ellipse cx="${r1(rx + 4 + k * 4)}" cy="${r1(ry - 3 - k * 3)}" rx="1.6" ry="1" fill="none" stroke="${SIL}" stroke-width="1.2"/>`;
  const ball = `M${r1(rx + 32)} ${r1(ry - 26)}a6 6 0 1 0 .01 0`;
  const spikesB = [0, 1, 2, 3, 4, 5].map((k) => { const a = (k / 6) * Math.PI * 2, x = rx + 32 + Math.cos(a) * 6, y = ry - 20 + Math.sin(a) * 6; return `M${r1(x)} ${r1(y)}l${r1(Math.cos(a) * 3)} ${r1(Math.sin(a) * 3)}`; }).join('');
  return svg(
    [skyBR(), fireGrad(), rimFilter('rim', '#ffa070', 0, -1), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('fire', 100, 130, 100, '#ff6a1a', 0.6),
      path(flames(R, 12, -5, 205, 128, 10, 30, 6, 12), 'url(#fire)', 'opacity=".75"'),
      path('M-6 128H206V146H-6Z', '#100404'),
      g('filter="url(#rim)"', [fig(b), path(horns(b, 1), SIL), path(ball, SIL), path(spikesB, 'none', `stroke="${SIL}" stroke-width="1.6"`)]), chain,
      eye(b.head[0] - u * 0.3, b.head[1], u * 0.14, '#ffe04a'), eye(b.head[0] + u * 0.3, b.head[1], u * 0.14, '#ffe04a', -1),
      specks(R, 30, 0, 20, 200, 130, '#ffb050', 0.3, 1),
    ],
  );
}

/** BR 5: a vampire lord with bat wings rising over a burning village. */
export function br5() {
  const R = rng(15005);
  const b = biped({ x: 100, ground: 116, h: 70, build: 1.0, stance: 0.5, armL: [1.0, 0.4, 1.8, 0.6], armR: [1.0, 0.4, 1.8, 0.6] });
  const u = b.unit, [hx, hy] = b.head;
  const collar = `M${r1(hx - u * 0.9)} ${r1(b.shoulderY + u * 0.2)}L${r1(hx - u * 1.5)} ${r1(hy - u * 1.1)}L${r1(hx - u * 0.45)} ${r1(hy + u * 0.4)}ZM${r1(hx + u * 0.9)} ${r1(b.shoulderY + u * 0.2)}L${r1(hx + u * 1.5)} ${r1(hy - u * 1.1)}L${r1(hx + u * 0.45)} ${r1(hy + u * 0.4)}Z`;
  const hem = b.hipY + u * 2.2;
  let cape = `M${r1(hx - u * 1.2)} ${r1(b.shoulderY)}L${r1(hx - u * 3.2)} ${r1(hem)}`;
  for (let i = 1; i <= 8; i++) { const x = hx - u * 3.2 + (i * u * 6.4) / 8; cape += `L${r1(x - u * 0.4)} ${r1(hem - u * 0.7)}L${r1(x)} ${r1(hem + (i % 2 ? u * 0.3 : 0))}`; }
  cape += `L${r1(hx + u * 1.2)} ${r1(b.shoulderY)}Z`;
  const wy = b.shoulderY + u * 0.6, span = 76, up = 22;
  const jointL = [hx - u * 0.6 - span * 0.3, wy - up], jointR = [hx + u * 0.6 + span * 0.3, wy - up];
  let houses = '';
  for (let i = 0; i < 9; i++) { const x = 4 + i * 22 + between(R, -2, 2), w = 12, h = between(R, 8, 12); houses += `M${r1(x)} 140V${r1(140 - h)}L${r1(x + w / 2)} ${r1(134 - h)}L${r1(x + w)} ${r1(140 - h)}V140Z`; }
  return svg(
    [skyBR(), fireGrad(), rimFilter('rim', '#ffa0a0', 0, -1), blur('soft', 1.4)],
    [
      rect('url(#sky)'), moon(100, 30, 24, '#c83a3a', 2),
      g('filter="url(#rim)"', [path(batWing(hx - u * 0.6, wy, span, up, -1), SIL), path(batWing(hx + u * 0.6, wy, span, up, 1), SIL), path(cape, SIL), fig(b), path(collar, SIL), path(claws(jointL[0], jointL[1], -1, 1.4) + claws(jointR[0], jointR[1], 1, 1.4), 'none', `stroke="${SIL}" stroke-width="1.2" stroke-linecap="round"`)]),
      eye(hx - u * 0.22, hy, u * 0.11, '#ff3a3a'), eye(hx + u * 0.22, hy, u * 0.11, '#ff3a3a', -1),
      path(houses, '#120404'), path(flames(R, 10, 0, 200, 136, 8, 18, 5, 9), 'url(#fire)'),
      specks(R, 30, 0, 60, 200, 140, '#ffb050', 0.3, 1),
    ],
  );
}

/** BR 6: a lava demon dragging a cleaver through a molten forge. */
export function br6() {
  const R = rng(15006);
  const b = biped({ x: 92, ground: 132, h: 96, build: 1.6, stance: 1.0, armL: [-0.9, 1.0, -1.1, 2.2], armR: [0.9, 1.0, 1.4, 2.2] });
  const u = b.unit, [rx, ry] = b.hands.R, [lx, ly] = b.hands.L, [hx, hy] = b.head;
  const handle = `M${r1(rx - 1.6)} ${r1(ry - 2)}h3.2v12h-3.2z`;
  const bx = rx - 2, by = ry + 9;
  const cleaver = `M${r1(bx)} ${r1(by)}L${r1(bx + 30)} ${r1(by - 3)}L${r1(bx + 32)} ${r1(by + 6)}L${r1(bx + 30)} ${r1(by + 9)}L${r1(bx + 31)} ${r1(by + 13)}Q${r1(bx + 20)} ${r1(by + 22)} ${r1(bx + 2)} ${r1(by + 22)}ZM${r1(bx + 7)} ${r1(by + 6)}a2.5 2.5 0 1 0 .01 0Z`;
  const jaw = `M${r1(hx - u * 0.45)} ${r1(hy + u * 0.2)}L${r1(hx - u * 0.35)} ${r1(hy + u * 0.85)}H${r1(hx + u * 0.35)}L${r1(hx + u * 0.45)} ${r1(hy + u * 0.2)}Z`;
  let cracks = '';
  for (let i = 0; i < 8; i++) { let x = hx + between(R, -u * 1.2, u * 1.2), y = b.shoulderY + between(R, 0, u * 3); cracks += `M${r1(x)} ${r1(y)}`; for (let k = 0; k < 3; k++) { x += between(R, -3, 3); y += between(R, 2, 5); cracks += `L${r1(x)} ${r1(y)}`; } }
  return svg(
    [skyBR(), fireGrad(), rimFilter('rim', '#ffb070', 0, -1), blur('soft', 1.4), blur('glow', 2.5)],
    [
      rect('url(#sky)'), pool('pool', 100, 140, 90, '#ff8a2a', 0.8),
      path('M-6 132H206V146H-6Z', '#ff6a1a'), path('M-6 132C40 130 160 130 206 132', 'none', 'stroke="#fff0b0" stroke-width="1"'),
      g('filter="url(#rim)"', [fig(b), path(jaw, SIL), path(horns(b, 1.2), SIL), path(handle, SIL), path(cleaver, SIL, 'fill-rule="evenodd"'), grip(rx, ry, 90, u * 0.6, SIL, '#000'), grip(lx, ly, 100, u * 0.6, SIL, '#000')]),
      path(`M${r1(bx + 2)} ${r1(by + 22)}Q${r1(bx + 20)} ${r1(by + 22)} ${r1(bx + 31)} ${r1(by + 13)}`, 'none', 'stroke="#ffb040" stroke-width=".9"'),
      path(cracks, 'none', 'stroke="#ffb040" stroke-width="2" filter="url(#glow)" opacity=".8"'), path(cracks, 'none', 'stroke="#fff0b0" stroke-width=".7"'),
      eye(hx - u * 0.22, hy, u * 0.12, '#fff04a'), eye(hx + u * 0.22, hy, u * 0.12, '#fff04a', -1),
      specks(R, 30, 0, 20, 200, 130, '#ffb050', 0.3, 1),
    ],
  );
}

/** BR 7: a black dragon wreathed in red fire above a volcanic fortress. */
export function br7() {
  const R = rng(15007);
  const body = taper([[176, 92, 4], [160, 80, 10], [138, 72, 16], [116, 68, 16], [98, 62, 12], [86, 54, 9], [78, 46, 7]]);
  const tail = taper([[176, 92, 7], [192, 104, 4], [200, 120, 1]]);
  const head = smooth([[80, 44], [72, 38], [62, 38], [50, 42, 0], [60, 45], [52, 50, 0], [62, 50], [74, 52], [82, 50]]);
  const hornsD = 'M72 39l8-12-2 12zM76 41l12-8-6 10z';
  const wing = smooth([[120, 66], [122, 32], [138, 6, 0], [140, 26], [162, 12, 0], [156, 36], [180, 30, 0], [164, 52], [148, 70]]);
  const legs = [taper([[108, 72, 8], [104, 86, 5], [110, 92, 3]]), taper([[150, 80, 9], [146, 96, 6], [154, 100, 3]])];
  return svg(
    [skyBR(), fireGrad(), rimFilter('rim', '#ffa070', 0, -1), blur('soft', 1.6)],
    [
      rect('url(#sky)'), pool('vol', 60, 120, 70, '#ff6a1a', 0.8),
      path('M20 146L50 104H72L100 146Z', '#1a0606'), path(flames(R, 6, 50, 72, 108, 10, 30, 5, 9), 'url(#fire)'),
      path('M110 146V114h10v-8h6v8h8v-14l8-8 8 8v14h8v32Z', '#120404'),
      g('filter="url(#rim)"', [path(wing, SIL), path(tail, SIL), path(body, SIL), ...legs.map((d) => path(d, SIL)), path(head, SIL), path(hornsD, SIL)]),
      ...[[100, 60], [130, 68], [160, 78]].map(([x, y]) => path(flame(x, y, 8, 18, -2), 'url(#fire)', 'opacity=".8"')).join(''),
      eye(68, 43, 1.1, '#ffe04a', -1),
      specks(R, 30, 0, 20, 200, 140, '#ffb050', 0.3, 1),
    ],
  );
}

/** BR 8 and up: a colossal demon king seated on a spiked throne amid a sea of lava. */
export function br8() {
  const R = rng(15008);
  const b = biped({ x: 100, ground: 127, h: 78, build: 1.6, stance: 1.0, armL: [0.9, 1.3, 1.6, 2.1], armR: [0.9, 1.3, 1.6, 2.1] });
  const u = b.unit, [hx, hy] = b.head;
  const throne = 'M52 128V58L58 30L64 58V44L72 14L80 44V50H120V44L128 14L136 44V58L142 30L148 58V128Z';
  const arms = 'M56 98H76V128H70V104H56ZM144 98H124V128H130V104H144Z';
  const crown = `M${r1(hx - u * 0.55)} ${r1(hy - u * 0.5)}l${r1(u * 0.15)} ${r1(-u * 0.9)}l${r1(u * 0.25)} ${r1(u * 0.5)}l${r1(u * 0.15)} ${r1(-u * 0.9)}l${r1(u * 0.15)} ${r1(u * 0.9)}l${r1(u * 0.25)} ${r1(-u * 0.5)}l${r1(u * 0.15)} ${r1(u * 0.9)}Z`;
  const [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  let skulls = '';
  for (let i = 0; i < 8; i++) { const x = 56 + i * 12.5, y = 130; skulls += `M${x} ${y}a4.5 4.5 0 1 0 .01 0`; }
  return svg(
    [skyBR(), fireGrad(), rimFilter('rim', '#ffa070', 0, -1), blur('soft', 1.6), upper('up8', b)],
    [
      rect('url(#sky)'), pool('l', 100, 70, 100, '#ff5a1a', 0.5),
      path(throne, '#3a1010'), path(throne, 'none', 'stroke="#ff8a4a" stroke-width=".8" opacity=".8"'), path('M64 58H136M80 50V128M120 50V128', 'none', 'stroke="#5a1a12" stroke-width="1"'),
      g('filter="url(#rim)"', [path(batWing(hx - u * 0.9, b.shoulderY + u * 0.5, 58, 32, -1), SIL), path(batWing(hx + u * 0.9, b.shoulderY + u * 0.5, 58, 32, 1), SIL), `<g clip-path="url(#up8)">${fig(b)}</g>`, ...seatLegs(b, 1.5).map((d) => path(d, SIL)), path(arms, '#2a0a08'), path(horns(b, 1.1), SIL), path(crown, SIL), path(claws(lx, ly, -1, 1.3) + claws(rx, ry, 1, 1.3), 'none', `stroke="${SIL}" stroke-width="1.3" stroke-linecap="round"`)]),
      path(crown, 'none', 'stroke="#e8b040" stroke-width=".7"'),
      eye(hx - u * 0.22, hy, u * 0.12, '#ffe04a'), eye(hx + u * 0.22, hy, u * 0.12, '#ffe04a', -1),
      path(skulls, '#3a1e14'), path('M-6 134H206V146H-6Z', '#ff5a1a'), path(flames(R, 14, -4, 204, 136, 6, 14, 5, 8), 'url(#fire)'),
      specks(R, 30, 0, 20, 200, 140, '#ffb050', 0.3, 1),
    ],
  );
}

/* ------------------------------------------------------------------ red-green */

/** RG 1: a goblin riding a boar piglet through dry grass. */
export function rg1() {
  const R = rng(16001);
  const body = smooth([[88, 108], [94, 98], [110, 95], [126, 97], [136, 104], [134, 114], [118, 118], [100, 118], [90, 115]]);
  const head = smooth([[128, 98], [138, 99], [146, 104], [150, 109], [147, 115], [136, 115], [128, 110]]);
  const snout = '<ellipse cx="150" cy="110" rx="1.8" ry="3.4"/>';
  const tusk = 'M143 113l5 -6 -1 7z';
  const ear = 'M130 100L132 91L137 100Z';
  const legs = [taper([[96, 112, 6], [92, 118, 4], [88, 125, 3]]), taper([[104, 113, 6], [106, 119, 4], [110, 125, 3]]), taper([[122, 113, 6], [126, 119, 4], [130, 125, 3]]), taper([[128, 112, 6], [136, 116, 4], [140, 122, 3]])];
  const tail = 'M90 104c-5 -3 -8 2 -4 4c3 1 4 -3 1 -4';
  const g0 = biped({ x: 112, ground: 100, h: 40, build: 1.05 });
  const gob = biped({ x: 112, ground: 100 + (99 - g0.hipY), h: 40, build: 1.05, stance: 0.4, armL: [0.9, 0.6, 1.9, 0.9], armR: [1.0, -0.6, 1.4, -1.5] });
  const u = gob.unit;
  const leg = taper([[112, gob.hipY, u * 0.7], [118, gob.hipY + u * 1.0, u * 0.55], [114, gob.hipY + u * 2.2, u * 0.4]]) + smooth([[111, gob.hipY + u * 2.1], [117, gob.hipY + u * 2.1], [119, gob.hipY + u * 2.5, 0], [111, gob.hipY + u * 2.5, 0]]);
  const ears = [-1, 1].map((d) => `M${r1(gob.head[0] + d * u * 0.4)} ${r1(gob.head[1])}l${r1(d * 7)} ${r1(-4)}l${r1(-d * 5)} ${r1(5)}Z`).join('');
  const [rx, ry] = gob.hands.R;
  return svg(
    [skyRG(), rimFilter('rim', '#ffe0a0', 0.6, -0.8), blur('soft', 1.4), upper('upg', gob)],
    [
      rect('url(#sky)'), pool('sun', 50, 90, 60, '#ffe0a0', 0.8),
      ridge(R, 108, 3, 4, '#6a5a24', 'opacity=".8"'),
      path('M-6 125H206V146H-6Z', '#2a2410'),
      `<g transform="translate(-57 -62) scale(1.5)">`, shadow(114, 125, 40),
      g(`filter="url(#rim)" fill="${SIL}"`, [...legs.map((d) => path(d, SIL)), path(body, SIL), path(head, SIL), snout, path(tusk, SIL), path(ear, SIL), path(tail, 'none', `stroke="${SIL}" stroke-width="1.4"`), `<g clip-path="url(#upg)">${fig(gob)}</g>`, path(leg, SIL), path(ears, SIL), path(`M${r1(rx)} ${r1(ry + 4)}L${r1(rx + 3)} ${r1(ry - 12)}`, 'none', `stroke="${SIL}" stroke-width="1.6" stroke-linecap="round"`)]),
      path(flame(rx + 3, ry - 11, 4, 8, 1), '#ffb040'),
      ...[[60, 128], [70, 130], [160, 128], [176, 132]].map(([x, y]) => path(`M${x} ${y}l2 -12 1 12M${x + 4} ${y}l1 -9 1 9`, 'none', 'stroke="#2a2410" stroke-width="1.4"')).join(''),
      eye(140, 104, 0.6, '#ffe04a'), eye(gob.head[0] + 1, gob.head[1], 0.5, '#ffe04a'), '</g>',
      specks(R, 16, 0, 40, 200, 120, '#ffe0a0', 0.3, 0.8),
    ],
  );
}

/** RG 2: a raptor sprinting through a canyon at sunset. */
export function rg2() {
  const R = rng(16002);
  const body = smooth([[62, 86], [80, 78], [104, 76], [122, 78], [132, 84], [126, 94], [108, 98], [88, 98], [70, 94]]);
  const tail = taper([[68, 86, 12], [40, 80, 6], [8, 74, 1]]);
  const neck = taper([[124, 84, 11], [140, 72, 7]]);
  const jawU = 'M134 66C142 61 154 62 170 66L168 70L152 71L140 76Z';
  const jawL = 'M141 75L158 78L164 83L146 80Z';
  const teeth = 'M150 71l1 2 1-2M155 71l1 2 1-2M160 70l1 2 1-2';
  const arm = taper([[122, 90, 3.5], [130, 96, 2.2], [137, 94, 1]]);
  const nearLeg = taper([[106, 92, 11], [116, 104, 6], [106, 114, 3.5], [116, 122, 2.5]]);
  const farLeg = taper([[94, 92, 9], [80, 102, 5], [70, 108, 3], [58, 116, 2]]);
  const feet = 'M112 122h10l2 1h-12zM112 120c2 -5 6 -5 5 -1zM54 117l-6 1 7 1z';
  return svg(
    [skyRG(), rimFilter('rim', '#ffd08a', 0.6, -0.8), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('sun', 150, 100, 60, '#ffe0a0', 0.9),
      path('M-6 146V40L30 50L40 90L60 100L70 146ZM206 146V30L176 56L172 96L160 110L150 146Z', '#3a1e0e'),
      path('M-6 123H206V146H-6Z', '#5a3418'),
      shadow(96, 124, 50),
      g('filter="url(#rim)"', [path(farLeg, SIL), path(tail, SIL), path(body, SIL), path(neck, SIL), path(jawU, SIL), path(jawL, SIL), path(arm, SIL), path(nearLeg, SIL), path(feet, SIL)]),
      path(teeth, 'none', 'stroke="#ffe0a0" stroke-width=".4"'),
      eye(146, 66, 0.8, '#ffe04a'),
      path('M20 92h22M10 100h18M24 108h20', 'none', 'stroke="#ffd08a" stroke-width=".8" opacity=".6"'),
      specks(R, 16, 0, 40, 200, 120, '#ffe0a0', 0.3, 0.8),
    ],
  );
}

/** RG 3: a horned centaur warrior with a spear on a hilltop. */
export function rg3() {
  const R = rng(16003);
  const body = smooth([[58, 90], [68, 80], [96, 78], [122, 78], [136, 84], [138, 98], [128, 104], [100, 104], [74, 104], [60, 100]]);
  const tail = taper([[60, 86, 4], [50, 94, 7], [48, 108, 5], [52, 118, 1]]);
  const legs = [
    taper([[130, 98, 8], [138, 108, 5], [134, 116, 3.5], [138, 120, 3]]), taper([[122, 100, 8], [120, 112, 5], [122, 124, 3.5]]),
    taper([[68, 98, 11], [74, 110, 6], [66, 116, 3.5], [68, 124, 3.2]]), taper([[80, 100, 10], [86, 110, 6], [80, 116, 3.5], [84, 124, 3.2]]),
  ];
  const hooves = 'M134 119l6 0 1 3h-7zM119 123h6l1 2h-8zM65 123h6l1 2h-8zM81 123h6l1 2h-8z';
  const b0 = biped({ x: 128, ground: 80, h: 50 });
  const b = biped({ x: 128, ground: 80 + (84 - b0.hipY), h: 50, build: 1.1, stance: 0.1, armL: [-0.6, 1.0, -1.2, 1.4], armR: [0.8, -0.6, 0.6, -1.9] });
  const blend = smooth([[120, b.hipY - 4], [136, b.hipY - 4], [140, 94], [118, 94]]);
  const [rx, ry] = b.hands.R;
  return svg(
    [skyRG(), rimFilter('rim', '#ffd08a', 0.4, -0.9), blur('soft', 1.4), upper('upc', b)],
    [
      rect('url(#sky)'), pool('sun', 60, 50, 70, '#ffe0a0', 0.8),
      ridge(R, 104, 4, 4, '#6a5a24'),
      path(smooth([[30, 146], [50, 126], [100, 124], [150, 126], [170, 146]]), '#2a2410'),
      shadow(100, 126, 60),
      g('filter="url(#rim)"', [path(tail, SIL), ...legs.map((d) => path(d, SIL)), path(hooves, SIL), path(body, SIL), path(blend, SIL), `<g clip-path="url(#upc)">${fig(b)}</g>`, path(horns(b, 0.8), SIL), path(`M${r1(rx - 1)} ${r1(ry + 40)}L${r1(rx + 3)} ${r1(ry - 30)}`, 'none', `stroke="${SIL}" stroke-width="2" stroke-linecap="round"`), path(`M${r1(rx + 1)} ${r1(ry - 29)}l2 -9 2 9z`, SIL)]),
      specks(R, 16, 0, 40, 200, 120, '#ffe0a0', 0.3, 0.8),
    ],
  );
}

/** RG 4: a charging rhino tearing through a burning savanna. */
export function rg4() {
  const R = rng(16004);
  const body = smooth([[46, 92], [56, 76], [80, 68], [102, 58], [120, 62], [136, 72], [142, 84], [138, 100], [118, 106], [88, 108], [62, 106], [48, 100]]);
  const head = smooth([[128, 72], [144, 74], [160, 86], [172, 98], [168, 108], [152, 106], [138, 96], [130, 88]]);
  const horns2 = 'M163 101C167 92 169 84 168 72C174 84 175 96 172 105ZM152 94L155 82L160 95Z';
  const ear = 'M139 75c-3 -7 2 -10 6 -4z';
  const legs = [
    taper([[128, 96, 16], [140, 110, 13], [146, 119, 12]]), taper([[118, 98, 15], [115, 110, 12], [121, 119, 11]]),
    taper([[64, 98, 18], [56, 110, 14], [49, 119, 12]]), taper([[78, 100, 16], [84, 112, 13], [80, 120, 11]]),
  ];
  const feet = [[147, 122], [122, 122], [48, 122], [80, 123]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="7.5" ry="3.2"/>`).join('');
  const tail = taper([[48, 88, 2.4], [40, 92, 1.4]]);
  return svg(
    [skyRG(), fireGrad(), rimFilter('rim', '#ffd08a', 0.6, -0.8), blur('soft', 1.4), blur('smoke', 5), blur('dust', 3)],
    [
      rect('url(#sky)'), pool('sun', 150, 90, 70, '#ffe0a0', 0.7),
      path(smooth([[-10, 70], [20, 50], [50, 60], [70, 80], [40, 100], [-10, 100]]), '#3a2a1a', 'opacity=".6" filter="url(#smoke)"'),
      path(flames(R, 12, -5, 60, 125, 14, 34, 6, 12), 'url(#fire)', 'opacity=".9"'),
      oak(R, 186, 125, 50, '#2a2410'),
      path('M-6 125H206V146H-6Z', '#3a2a10'),
      ...[[30, 118, 14], [44, 122, 10], [16, 114, 10]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.5}" fill="#8a6a3a" opacity=".55" filter="url(#dust)"/>`).join(''),
      shadow(100, 126, 110),
      g(`filter="url(#rim)" fill="${SIL}"`, [...legs.map((d) => path(d, SIL)), feet, path(body, SIL), path(head, SIL), path(horns2, SIL), path(ear, SIL), path(tail, SIL)]),
      path('M110 64C104 80 106 94 112 106M74 72C70 84 72 96 76 106', 'none', 'stroke="#ffd08a" stroke-width=".6" opacity=".45"'),
      eye(150, 86, 0.8, '#ffe04a'),
      path('M20 80h24M10 90h20M24 100h18', 'none', 'stroke="#ffd08a" stroke-width=".8" opacity=".5"'),
      specks(R, 30, 0, 60, 120, 130, '#ffb050', 0.3, 1),
    ],
  );
}

/** RG 5: a giant hurling a flaming boulder from a forest ridge. */
export function rg5() {
  const R = rng(16005);
  const b = biped({ x: 104, ground: 132, h: 96, build: 1.5, stance: 1.2, armL: [-0.2, -1.2, 0.6, -2.4], armR: [1.0, 0.8, 1.6, 1.6] });
  const u = b.unit, [lx, ly] = b.hands.L;
  const rock = smooth([[lx - 10, ly - 2], [lx - 6, ly - 12], [lx + 6, ly - 13], [lx + 11, ly - 3], [lx + 4, ly + 4], [lx - 7, ly + 4]]);
  return svg(
    [skyRG(), fireGrad(), rimFilter('rim', '#ffd08a', 0.6, -0.8), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('sun', 40, 60, 60, '#ffe0a0', 0.8),
      g('', Array.from({ length: 14 }, (_, i) => pine(i * 15 + between(R, -4, 4), 132, between(R, 14, 24), '#2a3a14'))),
      path('M-6 132H206V146H-6Z', '#1e2a0e'),
      g('filter="url(#rim)"', [fig(b), path(rock, SIL)]),
      path(flame(lx, ly - 10, 14, 24, -3), 'url(#fire)'), path(flame(lx, ly - 10, 6, 12, -2), '#fffbe0'),
      eye(b.head[0] - u * 0.3, b.head[1], u * 0.12, '#ffe04a'), eye(b.head[0] + u * 0.3, b.head[1], u * 0.12, '#ffe04a', -1),
      specks(R, 30, 40, 0, 180, 80, '#ffb050', 0.3, 1),
    ],
  );
}

/** RG 6: a fire-crested hydra with three heads in a burning forest. */
export function rg6() {
  const R = rng(16006);
  const heads = [[60, 44, 210], [100, 30, 270], [140, 44, 330]];
  const headD = smooth([[-2, 4], [-3, -3], [1, -6], [10, -7], [18, -4], [24, -1, 0], [16, 1], [24, 5, 0], [12, 7], [4, 7]]);
  const necks = heads.map(([x, y], i) => taper([[86 + i * 14, 96, 14], [(86 + i * 14 + x) / 2 + (i - 1) * 8, (96 + y) / 2, 9], [x, y, 6]]));
  const body = smooth([[54, 132], [60, 108], [80, 92], [120, 92], [140, 108], [146, 132]]);
  return svg(
    [skyRG(), fireGrad(), rimFilter('rim', '#ffd08a', 0, -1), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('fire', 100, 120, 100, '#ff7a2a', 0.6),
      g('', Array.from({ length: 12 }, (_, i) => pine(i * 18 + between(R, -4, 4), 130, between(R, 22, 34), '#2a2410'))),
      path(flames(R, 14, -4, 204, 130, 10, 26, 6, 10), 'url(#fire)', 'opacity=".8"'),
      g('filter="url(#rim)"', [...necks.map((d) => path(d, SIL)), ...heads.map(([x, y, a]) => `<path d="${headD}" fill="${SIL}" transform="translate(${x} ${y}) rotate(${a})${a > 90 && a < 270 ? ' scale(1 -1)' : ''}"/>`), path(body, SIL)]),
      ...heads.map(([x, y]) => path(flame(x, y - 4, 6, 12, 0), 'url(#fire)')).join(''),
      ...heads.map(([x, y, a]) => { const r = (a * Math.PI) / 180, f = a > 90 && a < 270 ? -1 : 1; return eye(x + 9 * Math.cos(r) + 3 * Math.sin(r) * f, y + 9 * Math.sin(r) - 3 * Math.cos(r) * f, 0.9, '#ffe04a'); }).join(''),
      path('M-6 132H206V146H-6Z', '#1a1408'),
      specks(R, 30, 0, 20, 200, 130, '#ffb050', 0.3, 1),
    ],
  );
}

/** RG 7: a mammoth-tusked wurm erupting from a volcanic jungle. */
export function rg7() {
  const R = rng(16007);
  const spine = 'M20 150C24 96 54 50 100 40C138 32 164 50 166 76';
  const head = smooth([[150, 70], [170, 66], [184, 78], [180, 94], [164, 98], [150, 90]]);
  const tusks = 'M176 92C186 104 186 118 176 124C180 112 178 104 170 96ZM160 96C164 110 160 122 150 126C156 116 156 106 152 98Z';
  return svg(
    [skyRG(), fireGrad(), rimFilter('rim', '#ffd08a', 0, -1), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('vol', 40, 80, 70, '#ff6a1a', 0.7),
      path('M-6 146L20 96H40L70 146Z', '#2a1a0a'), path(flames(R, 5, 22, 38, 98, 10, 24, 5, 8), 'url(#fire)'),
      g('', [Array.from({ length: 10 }, (_, i) => path(`M${70 + i * 14} 146C${70 + i * 14} 120 ${66 + i * 14} 108 ${72 + i * 14} 96`, 'none', 'stroke="#1e2a0e" stroke-width="3"') + path(`M${72 + i * 14} 96l-10 4 10-2 8 6-6-8z`, '#1e2a0e')).join('')]),
      g('filter="url(#rim)"', [`<path d="${spine}" fill="none" stroke="${SIL}" stroke-width="28" stroke-linecap="round"/>`, path(head, SIL), path(tusks, '#e8dcc0')]),
      `<path d="${spine}" fill="none" stroke="#2a2010" stroke-width="26" stroke-dasharray="2.5 8"/>`,
      eye(172, 78, 1.2, '#ffe04a'),
      specks(R, 30, 0, 20, 200, 130, '#ffb050', 0.3, 1),
    ],
  );
}

/** RG 8 and up: a colossal fire-backed earth titan striding over a burning forest. */
export function rg8() {
  const R = rng(16008);
  const b = biped({ x: 100, ground: 132, h: 112, build: 1.6, stance: 1.2, armL: [0.8, 1.0, 1.4, 2.0], armR: [1.2, -0.2, 2.4, -0.6] });
  const u = b.unit, [hx] = b.head;
  const rock = (cx, cy, r, seed) => { const Rr = rng(seed); const n = 7; const pts = Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + between(Rr, -0.2, 0.2), rr = r * between(Rr, 0.75, 1.15); return `${r1(cx + Math.cos(a) * rr)} ${r1(cy + Math.sin(a) * rr)}`; }); return `M${pts.join('L')}Z`; };
  const rocks = [rock(hx - u * 1.6, b.shoulderY, u * 1.0, 1), rock(hx + u * 1.6, b.shoulderY, u * 1.0, 2), rock(hx - u * 2.1, b.shoulderY - u * 0.5, u * 0.6, 3), rock(hx + u * 2.1, b.shoulderY - u * 0.5, u * 0.6, 4),
    rock(...b.hands.L, u * 0.75, 5), rock(...b.hands.R, u * 0.75, 6), rock(...b.elbows.L, u * 0.55, 7), rock(...b.elbows.R, u * 0.55, 8), rock(hx, b.hipY - u * 0.4, u * 0.9, 9), rock(hx - u * 0.6, b.hipY + u * 1.6, u * 0.6, 10), rock(hx + u * 0.9, b.hipY + u * 1.6, u * 0.6, 11)].join('');
  let back = '';
  for (let i = 0; i < 9; i++) { const a = Math.PI + (i / 8) * Math.PI, x = hx + Math.cos(a) * u * 2.2, y = b.shoulderY + Math.sin(a) * u * 1.2; back += flame(x, y + 4, 8, 16 + (i % 2) * 8, Math.cos(a) * 4); }
  let cracks = '';
  for (let i = 0; i < 9; i++) { let x = hx + between(R, -u * 1.3, u * 1.3), y = b.shoulderY + between(R, 0, u * 4); cracks += `M${r1(x)} ${r1(y)}`; for (let k = 0; k < 3; k++) { x += between(R, -3, 3); y += between(R, 2, 5); cracks += `L${r1(x)} ${r1(y)}`; } }
  return svg(
    [skyRG(), fireGrad(), rimFilter('rim', '#ffd08a', 0, -1), blur('soft', 1.6), blur('glow', 2)],
    [
      rect('url(#sky)'), pool('l', 100, 50, 90, '#ffb050', 0.5),
      path(back, 'url(#fire)'),
      g('filter="url(#rim)"', [fig(b), path(rocks, SIL)]),
      path(cracks, 'none', 'stroke="#ff8a2a" stroke-width="1.8" filter="url(#glow)" opacity=".8"'), path(cracks, 'none', 'stroke="#ffe0a0" stroke-width=".6"'),
      eye(hx - u * 0.22, b.head[1], u * 0.11, '#ffe04a'), eye(hx + u * 0.22, b.head[1], u * 0.11, '#ffe04a', -1),
      g('', Array.from({ length: 30 }, (_, i) => pine(i * 7 + between(R, -2, 2), 146, between(R, 10, 18), '#141a08'))),
      path('M150 146V138l5-4 5 4v8Z', '#141a08'), path('M153 142h2v2h-2z', '#ffb040'),
      path(flames(R, 16, -4, 204, 144, 6, 14, 4, 8), 'url(#fire)'),
      specks(R, 30, 0, 20, 200, 140, '#ffb050', 0.3, 1),
    ],
  );
}

/** A bat-style wing: an arm to the wrist, four finger bones and scalloped skin between them. Returns the skin shape and the bone lines. */
export const membraneWing = (x, y, span, up, dir) => {
  const W = [x + dir * span * 0.38, y - up];
  const tips = [-48, -22, 4, 30].map((deg, k) => { const a = (deg * Math.PI) / 180, len = span * (0.66 - k * 0.06); return [W[0] + dir * Math.cos(a) * len, W[1] + Math.sin(a) * len + up * (k * 0.12)]; });
  const base = [x + dir * span * 0.1, y + up * 0.2];
  let d = `M${r1(x)} ${r1(y)}L${r1(W[0])} ${r1(W[1])}L${r1(tips[0][0])} ${r1(tips[0][1])}`;
  const pts = [...tips, base];
  for (let k = 1; k < pts.length; k++) { const [ax, ay] = pts[k - 1], [bx, by] = pts[k], mx = (ax + bx) / 2, my = (ay + by) / 2; d += `Q${r1(mx + (W[0] - mx) * 0.32)} ${r1(my + (W[1] - my) * 0.32)} ${r1(bx)} ${r1(by)}`; }
  d += 'Z';
  const bones = `M${r1(x)} ${r1(y)}L${r1(W[0])} ${r1(W[1])}` + tips.map(([tx, ty]) => `M${r1(W[0])} ${r1(W[1])}L${r1(tx)} ${r1(ty)}`).join('');
  const claw = `M${r1(W[0])} ${r1(W[1])}l${r1(dir * 1.5)} -4l${r1(dir * 1)} 4Z`;
  return { skin: d + claw, bones };
};
