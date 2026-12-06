// Three-color creatures, part 2: white-blue-green, white-black-red and white-black-green.
import { svg, lin, blur, rect, path, g, circ, ridge, peaks, pine, specks, smooth, rimFilter, rng, between, r1, shadow, eye, flame, moon, grip, sparkle, grass, solid } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { cloud, spreadWing, birdHead, tailFan, talon } from './pairs1.mjs';
import { blade, horns, membraneWing, fireGrad, flames } from './pairs2.mjs';

const SIL = '#0b0a0c';
const pool = (id, cx, cy, r, color, op = 0.8) => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${r}"><stop offset="0" stop-color="${color}" stop-opacity="${op}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient><circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${id})"/>`;
const fig = (b) => `<g fill="${SIL}">${b.far}${b.near}</g>`;
const noHead = (b) => `<g fill="${SIL}">${b.far}${b.near.replace(/<path d="[^"]*" transform="translate[^"]*"\/>$/, '')}</g>`;
const stroke = (d, w, color = SIL, extra = '') => path(d, 'none', `stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}`);
const skyBant = () => lin('sky', [[0, '#3a7ab8'], [0.55, '#b8e0d0'], [1, '#fff8e0']]);
const skyMardu = () => lin('sky', [[0, '#1a0a0a'], [0.5, '#6a2a1a'], [1, '#e89a4a']]);
const skyAbzan = () => lin('sky', [[0, '#2a3a3a'], [0.55, '#a8a070'], [1, '#f0e0b0']]);
const sea = (R, y, fill, line) => { let d = ''; for (let i = 0; i < 10; i++) d += `M${r1(between(R, -4, 180))} ${r1(y + 3 + i * 3.4)}h${r1(between(R, 10, 36))}`; return path(`M-6 ${y}H206V146H-6Z`, fill) + `<path d="${d}" stroke="${line}" stroke-width=".7" opacity=".5"/>`; };
const helmOf = (b, plume) => { const u = b.unit, [hx, hy] = b.head; return `M${r1(hx - u * 0.6)} ${r1(hy + u * 0.6)}V${r1(hy - u * 0.3)}Q${r1(hx)} ${r1(hy - u * 1.1)} ${r1(hx + u * 0.6)} ${r1(hy - u * 0.3)}V${r1(hy + u * 0.6)}Z` + (plume ? `M${r1(hx)} ${r1(hy - u * 0.8)}c-2 -6 -10 -8 -16 -2c5 -1 10 0 14 4Z` : ''); };
const lionBody = (x, y, s) => ({
  body: smooth([[x, y], [x + 10 * s, y - 8 * s], [x + 36 * s, y - 10 * s], [x + 58 * s, y - 12 * s], [x + 70 * s, y - 8 * s], [x + 74 * s, y + 4 * s], [x + 68 * s, y + 12 * s], [x + 40 * s, y + 12 * s], [x + 14 * s, y + 12 * s], [x + 2 * s, y + 8 * s]]),
  legs: [taper([[x + 66 * s, y + 6 * s, 10 * s], [x + 69 * s, y + 20 * s, 6.5 * s], [x + 68 * s, y + 26 * s, 5.5 * s]]), taper([[x + 56 * s, y + 6 * s, 10 * s], [x + 54 * s, y + 20 * s, 6.5 * s], [x + 57 * s, y + 26 * s, 5.5 * s]]), taper([[x + 6 * s, y + 2 * s, 14 * s], [x + 15 * s, y + 16 * s, 7 * s], [x + 7 * s, y + 22 * s, 5 * s], [x + 9 * s, y + 27 * s, 4.6 * s]]), taper([[x + 18 * s, y + 4 * s, 12 * s], [x + 26 * s, y + 16 * s, 6.5 * s], [x + 20 * s, y + 22 * s, 4.6 * s], [x + 24 * s, y + 27 * s, 4.4 * s]])].join(''),
  tail: taper([[x + 1 * s, y - 2 * s, 3 * s], [x - 12 * s, y + 6 * s, 2 * s], [x - 18 * s, y + 16 * s, 1.6 * s]]) + `M${r1(x - 18 * s)} ${r1(y + 17 * s)}a${r1(3 * s)} ${r1(3.5 * s)} 0 1 0 .01 0`,
  mane: (() => { let d = ''; for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2, r = (i % 2 ? 13 : 19) * s; d += `${i ? 'L' : 'M'}${r1(x + 76 * s + Math.cos(a) * r)} ${r1(y - 18 * s + Math.sin(a) * r * 0.95)}`; } return d + 'Z'; })(),
  head: (() => { const hx = x + 76 * s, hy = y - 18 * s; return `M${r1(hx - 2 * s)} ${r1(hy - 8 * s)}L${r1(hx + 8 * s)} ${r1(hy - 11 * s)}L${r1(hx + 15 * s)} ${r1(hy - 8 * s)}L${r1(hx + 20 * s)} ${r1(hy - 2 * s)}L${r1(hx + 19 * s)} ${r1(hy + 2 * s)}L${r1(hx + 11 * s)} ${r1(hy + 3 * s)}L${r1(hx + 20 * s)} ${r1(hy + 7 * s)}L${r1(hx + 16 * s)} ${r1(hy + 12 * s)}L${r1(hx + 5 * s)} ${r1(hy + 12 * s)}L${r1(hx - 3 * s)} ${r1(hy + 6 * s)}Z`; })(),
  eye: [x + 86 * s, y - 22 * s],
});

/* ------------------------------------------------------------------ white-blue-green */

/** WUG 2: a white owl spreading its wings on a branch above a calm bay at dawn. */
export function wug2() {
  const R = rng(32002);
  const body = smooth([[96, 96], [92, 80], [96, 66], [104, 62], [112, 66], [114, 80], [110, 96], [103, 100]]);
  const head = smooth([[94, 66], [96, 54], [103, 50], [110, 54], [112, 66], [103, 70]]);
  const tufts = 'M96 56l-3 -7 6 4zM110 56l3 -7 -6 4z';
  return svg(
    [skyBant(), rimFilter('rim', '#fffbe8', 0.4, -0.9), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('sun', 150, 90, 50, '#fff8e0', 0.9),
      sea(R, 110, '#3a7a9a', '#e8f8f0'),
      path('M-6 98Q60 94 140 100L144 104Q60 100 -6 104Z', '#2a2418'), path('M60 96l-10 -14M90 98l6 -10', 'none', 'stroke="#2a2418" stroke-width="2"'), `<g fill="#3a5a2a">${[[52, 80], [96, 86], [40, 92], [130, 96]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="4" ry="2" transform="rotate(-20 ${x} ${y})"/>`).join('')}</g>`,
      g('filter="url(#rim)"', [solid(spreadWing(98, 72, 56, 34, -1, 7)), solid(spreadWing(108, 72, 56, 34, 1, 7)), path(body, SIL), path(head, SIL), path(tufts, SIL), path('M100 98l-1 4M104 98v4M108 98l1 4', 'none', `stroke="${SIL}" stroke-width="1.6"`)]),
      `<circle cx="99" cy="60" r="2.8" fill="#ffe080"/><circle cx="107" cy="60" r="2.8" fill="#ffe080"/>`, circ(99, 60, 1.1, SIL), circ(107, 60, 1.1, SIL), path('M103 62l-1.4 3h2.8Z', '#c8a060'),
      specks(R, 14, 0, 0, 200, 100, '#ffffff', 0.3, 0.8, 0.8),
    ],
  );
}

/** WUG 3: a bearded river sage with a staff, a spiral of water rising from an open palm. */
export function wug3() {
  const R = rng(32003);
  const b = biped({ x: 90, ground: 132, h: 66, build: 0.95, robe: 0.8, armL: [0.5, 1.0, 0.5, 1.4], armR: [1.0, 0.2, 1.8, -0.2] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R, [lx, ly] = b.hands.L;
  const hoodD = smooth([[hx - u * 0.9, hy + u * 0.9], [hx - u * 1.0, hy - u * 0.2], [hx - u * 0.3, hy - u * 1.1], [hx + u * 0.6, hy - u * 0.8], [hx + u * 0.9, hy], [hx + u * 0.8, hy + u * 0.9]]);
  const beard = `M${r1(hx - u * 0.5)} ${r1(hy + u * 0.3)}Q${r1(hx - u * 0.7)} ${r1(hy + u * 1.2)} ${r1(hx - u * 0.45)} ${r1(hy + u * 1.8)}L${r1(hx - u * 0.25)} ${r1(hy + u * 2.8)}L${r1(hx)} ${r1(hy + u * 2.0)}L${r1(hx + u * 0.25)} ${r1(hy + u * 2.8)}L${r1(hx + u * 0.45)} ${r1(hy + u * 1.8)}Q${r1(hx + u * 0.7)} ${r1(hy + u * 1.2)} ${r1(hx + u * 0.5)} ${r1(hy + u * 0.3)}Z`;
  const fingers = [-1.5, -0.5, 0.5, 1.5].map((k) => `M${r1(rx + k * 1.3)} ${r1(ry - 1)}l${r1(k * 0.6)} ${r1(-3.4 + Math.abs(k) * 0.6)}`).join('') + `M${r1(rx - 3)} ${r1(ry)}l-3 -1`;
  let pts = [];
  for (let i = 0; i <= 40; i++) { const t = i / 40, a = t * Math.PI * 4.5, r = 1.5 + t * 11; pts.push([rx + Math.cos(a) * r, ry - 5 - t * 50 + Math.sin(a) * r * 0.25, 0.8 + t * 3.2]); }
  const spiral = `M${pts.map(([x, y]) => `${r1(x)} ${r1(y)}`).join('L')}`;
  const drops = pts.filter((_, i) => i % 6 === 3).map(([x, y]) => `<circle cx="${r1(x + 4)}" cy="${r1(y + 3)}" r=".9"/>`).join('');
  return svg(
    [skyBant(), rimFilter('rim', '#fffbe8', 0.5, -0.8), blur('soft', 1.4), blur('glow', 1.6)],
    [
      rect('url(#sky)'), pool('sun', 40, 50, 60, '#fff8e0', 0.9),
      g('', Array.from({ length: 12 }, (_, i) => pine(i * 18 + between(R, -4, 4), 116, between(R, 20, 34), '#4a7a5a'))),
      path('M-6 114H206V146H-6Z', '#4a8aa0'), path('M150 118l8 -3 10 1 4 3ZM20 124l6 -3 8 1 2 3Z', '#3a4a3a'), path('M10 120q10 -2 20 0M150 126q10 -2 20 0M60 138q14 -2 28 0M70 132l20 -6M110 132l-20 -6', 'none', 'stroke="#e8f8f0" stroke-width=".7" opacity=".7"'),
      `<clipPath id="wat"><rect x="-10" y="-10" width="220" height="132"/></clipPath>`,
      g('filter="url(#rim)"', [`<g clip-path="url(#wat)">${fig(b)}</g>`, path(hoodD + beard, SIL), stroke(`M${r1(lx)} ${r1(ly - 34)}V${r1(132)}`, 2.2), path(`M${r1(lx - 4)} ${r1(ly - 34)}q4 -6 8 0q-4 -2 -8 0Z`, SIL), stroke(fingers, 1), grip(lx, ly, -90, u * 0.5, SIL, '#000')]),
      `<ellipse cx="90" cy="128" rx="22" ry="2.6" fill="none" stroke="#e8f8f0" stroke-width=".8" opacity=".8"/>`,
      stroke(spiral, 4.4, '#5ac8ff', 'opacity=".45" filter="url(#glow)"'), path(taper(pts), '#bfeeff', 'opacity=".85"'), stroke(spiral, 0.6, '#ffffff'), path(beard, '#0b0a0c', 'stroke="#fffbe8" stroke-width=".9"'), `<g fill="#bfe8ff">${drops}</g>`,
      eye(hx + u * 0.15, hy, u * 0.1, '#bfe8ff'),
      specks(R, 14, 0, 0, 200, 100, '#ffffff', 0.3, 0.8, 0.8),
    ],
  );
}

/** WUG 4: a winged lion standing guard on a sunlit sea cliff. */
export function wug4() {
  const R = rng(32004);
  const L = lionBody(44, 96, 1);
  return svg(
    [skyBant(), rimFilter('rim', '#fffbe8', 0.4, -0.9), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('sun', 160, 50, 60, '#fff8e0', 0.9),
      sea(R, 112, '#3a7a9a', '#e8f8f0'),
      path(smooth([[20, 146], [30, 124, 0], [140, 122, 0], [160, 146]]), '#2a3420'),
      g('filter="url(#rim)"', [solid(spreadWing(96, 86, 66, 56, -1, 8)), path(L.legs, SIL), path(L.tail, SIL), path(L.body, SIL), path(L.mane, SIL), path(L.head, SIL), solid(spreadWing(104, 88, 50, 34, -1, 6))]),
      eye(L.eye[0], L.eye[1], 0.9, '#ffe080'),
      specks(R, 14, 0, 0, 200, 100, '#ffffff', 0.3, 0.8, 0.8),
    ],
  );
}

/** WUG 5: an armored knight on a ship's prow hurling a harpoon at a sea serpent. */
export function wug5() {
  const R = rng(32005);
  const b = biped({ x: 60, ground: 104, h: 62, build: 1.2, stance: 1.3, armL: [1.2, -0.2, 2.2, -0.4], armR: [1.0, -1.0, 0.4, -2.0] });
  const u = b.unit, [rx, ry] = b.hands.R;
  const prow = 'M-6 146V104H70L96 92L104 94L90 112L76 146Z';
  const harpoon = `M${r1(rx - 10)} ${r1(ry + 10)}L${r1(rx + 40)} ${r1(ry - 24)}`;
  const neck = taper([[170, 118, 16], [172, 92, 12], [160, 70, 9]]);
  const head = smooth([[150, 70], [156, 62], [166, 62], [174, 66], [172, 72], [160, 76]]);
  return svg(
    [skyBant(), rimFilter('rim', '#fffbe8', 0.5, -0.8), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('sun', 120, 40, 60, '#fff8e0', 0.9),
      sea(R, 112, '#3a7a9a', '#e8f8f0'),
      path(neck, '#1e3a40'), path(head, '#1e3a40'), path('M150 68l-6 2 6 2z', '#1e3a40'), circ(160, 66, 1, '#ffe080'), path('M176 118q8 -10 4 -20M182 120q10 -6 8 -16', 'none', 'stroke="#1e3a40" stroke-width="6" stroke-linecap="round"'),
      path(prow, '#2a2418'), path('M20 104V60M20 64h22l-4 10 4 10H20', '#2a2418', 'stroke="#2a2418" stroke-width="2"'),
      g('filter="url(#rim)"', [fig(b), path(helmOf(b, true), SIL), stroke(harpoon, 2), path(`M${r1(rx + 40)} ${r1(ry - 24)}l-6 0 3 -6Z`, SIL), grip(rx, ry, -40, u * 0.55, SIL, '#000')]),
      specks(R, 14, 0, 0, 200, 100, '#ffffff', 0.3, 0.8, 0.8),
    ],
  );
}

/** WUG 6: an angel hovering over the sea with an open, glowing book. */
export function wug6() {
  const R = rng(32006);
  const b = biped({ x: 100, ground: 98, h: 64, build: 1.0, robe: 0.7, armL: [0.3, 1.0, -0.4, 1.7], armR: [0.3, 1.0, -0.4, 1.7] });
  const u = b.unit, [hx, hy] = b.head, bx = hx, by = b.hands.L[1] - 2;
  return svg(
    [skyBant(), rimFilter('rim', '#fffbe8', 0, -1), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('sun', 100, 50, 80, '#fff8e0', 0.8),
      sea(R, 116, '#3a7a9a', '#e8f8f0'), path('M20 116l10 -8 10 8ZM160 116l12 -10 12 10Z', '#2a5a4a'),
      `<circle cx="${r1(hx)}" cy="${r1(hy)}" r="${r1(u * 1.0)}" fill="none" stroke="#fff0a0" stroke-width="1.6"/>`,
      g('filter="url(#rim)"', [solid(spreadWing(hx - u * 0.6, b.shoulderY + u * 0.4, 70, 42, -1, 8)), solid(spreadWing(hx + u * 0.6, b.shoulderY + u * 0.4, 70, 42, 1, 8)), fig(b)]),
      pool('bk', bx, by, 24, '#fff8d0', 0.8),
      path(`M${r1(bx)} ${r1(by + 5)}Q${r1(bx - 6)} ${r1(by + 1)} ${r1(bx - 13)} ${r1(by + 2)}L${r1(bx - 14)} ${r1(by - 4)}Q${r1(bx - 6)} ${r1(by - 6)} ${r1(bx)} ${r1(by - 2)}Q${r1(bx + 6)} ${r1(by - 6)} ${r1(bx + 14)} ${r1(by - 4)}L${r1(bx + 13)} ${r1(by + 2)}Q${r1(bx + 6)} ${r1(by + 1)} ${r1(bx)} ${r1(by + 5)}Z`, '#fffbe8', 'stroke="#c8b070" stroke-width=".5"'),
      ...[[-8, -12], [6, -16], [0, -24]].map(([dx, dy]) => path(sparkle(bx + dx, by + dy, 1.8), '#fff0a0')).join(''),
      path(`M${r1(bx)} ${r1(by - 2)}L${r1(bx)} ${r1(116)}`, 'none', 'stroke="#fff8d0" stroke-width="4" opacity=".3"'),
      specks(R, 14, 0, 0, 200, 100, '#ffffff', 0.3, 0.8, 0.8),
    ],
  );
}

/** WUG 7: a sea titan crowned with coral, a trident in one hand, rising waist-deep from the waves. */
export function wug7() {
  const R = rng(32007);
  const b = biped({ x: 96, ground: 170, h: 128, build: 1.5, armL: [0.8, 0.4, 1.6, 0.9], armR: [0.8, -0.6, 1.2, -1.6] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R, [lx, ly] = b.hands.L;
  const head = smooth([[hx - u * 0.7, hy + u * 0.5], [hx - u * 0.75, hy - u * 0.5], [hx, hy - u * 0.85], [hx + u * 0.75, hy - u * 0.5], [hx + u * 0.7, hy + u * 0.5], [hx + u * 0.4, hy + u * 1.0], [hx - u * 0.4, hy + u * 1.0]]);
  const brow = `M${r1(hx - u * 0.7)} ${r1(hy - u * 0.15)}h${r1(u * 1.4)}l${r1(-u * 0.1)} ${r1(u * 0.25)}h${r1(-u * 1.2)}Z`;
  const coral = (x, y, a0, s, seed) => { const Rr = rng(seed); let d = ''; const br = (x0, y0, a, len, w, n) => { const x1 = x0 + Math.cos(a) * len, y1 = y0 + Math.sin(a) * len; d += taper([[x0, y0, w], [x1, y1, w * 0.6]]); if (n > 0) { br(x1, y1, a - 0.5 + between(Rr, -0.2, 0.2), len * 0.7, w * 0.6, n - 1); br(x1, y1, a + 0.5 + between(Rr, -0.2, 0.2), len * 0.7, w * 0.6, n - 1); } }; br(x, y, a0, 9 * s, 3.2 * s, 2); return d; };
  const crown = coral(hx - u * 0.4, hy - u * 0.6, -1.9, 1, 1) + coral(hx, hy - u * 0.8, -1.57, 1.1, 5) + coral(hx + u * 0.4, hy - u * 0.6, -1.2, 1, 2) + coral(hx - u * 1.3, b.shoulderY - u * 0.1, -2.3, 1.2, 3) + coral(hx + u * 1.3, b.shoulderY - u * 0.1, -0.8, 1.2, 4);
  const top = ry - 36;
  const trident = `M${r1(rx)} ${r1(ry + 40)}V${r1(top)}M${r1(rx - 7)} ${r1(top - 10)}V${r1(top)}H${r1(rx + 7)}V${r1(top - 10)}M${r1(rx)} ${r1(top)}V${r1(top - 14)}`;
  const pour = `M${r1(lx - 2)} ${r1(ly + 3)}q-2 10 -1 ${r1(112 - ly - 3)}M${r1(lx + 2)} ${r1(ly + 3)}q2 12 1 ${r1(112 - ly - 3)}`;
  return svg(
    [skyBant(), rimFilter('rim', '#fffbe8', 0.4, -0.9), blur('soft', 1.6), blur('spray', 2.4)],
    [
      rect('url(#sky)'), pool('sun', 150, 40, 60, '#fff8e0', 0.9),
      g('filter="url(#rim)"', [`<clipPath id="tw"><rect x="-10" y="-10" width="220" height="122"/></clipPath><g clip-path="url(#tw)" fill="${SIL}">${b.far}${b.near.replace(/<path d="[^"]*" transform="translate[^"]*"\/>$/, '')}</g>`, path(head + brow, SIL), solid(crown), stroke(trident, 2.4), grip(rx, ry, -90, u * 0.6, SIL, '#000')]),
      path(crown, 'none', 'stroke="#ff9a8a" stroke-width=".7" opacity=".75"'), stroke(pour, 1.4, '#bfe8ff', 'opacity=".75"'),
      eye(hx - u * 0.28, hy + u * 0.15, u * 0.1, '#8ae8ff'), eye(hx + u * 0.28, hy + u * 0.15, u * 0.1, '#8ae8ff', -1),
      sea(R, 112, '#2a6a8a', '#e8f8f0'), `<ellipse cx="96" cy="113" rx="48" ry="5" fill="#ffffff" opacity=".75" filter="url(#spray)"/>`,
      path('M28 140l4 -8h18l-4 8ZM42 132v-8l4 6Z', '#1e3a40'),
      specks(R, 14, 0, 0, 200, 100, '#ffffff', 0.3, 0.8, 0.8),
    ],
  );
}

/** WUG 8 and up: a colossal stag titan with the sun caught in its antlers above a sea of forest. */
export function wug8() {
  const R = rng(32008);
  const body = smooth([[30, 98], [40, 82], [80, 78], [112, 78], [126, 86], [126, 102], [112, 108], [70, 108], [40, 106]]);
  const neck = taper([[116, 86, 22], [134, 60, 14]]);
  const head = smooth([[128, 56], [138, 48], [146, 52], [164, 62, 0], [160, 68], [144, 68], [130, 62]]);
  const legs = [taper([[118, 102, 10], [120, 122, 7], [119, 140, 5]]), taper([[106, 102, 10], [102, 122, 7], [104, 140, 5]]), taper([[40, 100, 14], [50, 118, 8], [40, 128, 5.5], [42, 140, 5]]), taper([[54, 102, 13], [62, 118, 7], [56, 128, 5.5], [60, 140, 5]])];
  const ant = (s, seed) => { const Rr = rng(seed); let d = ''; const tine = (x, y, a, len, w, depth) => { const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len; d += taper([[x, y, w], [x2, y2, w * 0.45]]); if (depth > 0) { tine(x2, y2, a - 0.45 + between(Rr, -0.1, 0.1), len * 0.72, w * 0.6, depth - 1); tine(x2, y2, a + 0.4 + between(Rr, -0.1, 0.1), len * 0.68, w * 0.6, depth - 1); } }; tine(136 + s * 3, 50, -Math.PI / 2 + s * 0.55, 16, 4, 3); return d; };
  return svg(
    [skyBant(), rimFilter('rim', '#fffbe8', 0.4, -0.9), blur('soft', 1.6)],
    [
      rect('url(#sky)'), pool('sun2', 136, 18, 40, '#fff8d0', 0.9), circ(136, 18, 12, '#fffbe8'),
      g('filter="url(#rim)"', [...legs.map((d) => path(d, SIL)), path(body, SIL), path(neck, SIL), path(head, SIL), solid(ant(-1, 32081) + ant(1, 32082)), path('M132 50l-7 -5 9 2z', SIL)]),
      eye(146, 58, 1, '#ffe080'),
      g('', Array.from({ length: 34 }, (_, i) => pine(i * 6 + between(R, -2, 2), 146, between(R, 10, 18), '#2a5a3a'))),
      path(cloud(30, 120, 20) + cloud(176, 124, 20), '#ffffff', 'opacity=".7"'),
      specks(R, 14, 0, 0, 200, 100, '#ffffff', 0.3, 0.8, 0.8),
    ],
  );
}

/* ------------------------------------------------------------------ white-black-red */

/** WBR 3: a raider running with a torch and an axe past a burning palisade. */
export function wbr3() {
  const R = rng(33003);
  const b = biped({ x: 0, ground: 30, h: 58, build: 1.05, armL: [0.9, -0.2, 1.4, -1.4], armR: [0.6, 0.8, 1.6, 1.0] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const legs = taper([[u * 0.3, b.hipY, u * 0.75], [u * 1.6, b.hipY + u * 1.4, u * 0.55], [u * 1.2, b.hipY + u * 3.0, u * 0.42]]) + taper([[-u * 0.3, b.hipY, u * 0.75], [-u * 1.2, b.hipY + u * 1.6, u * 0.55], [-u * 2.6, b.hipY + u * 2.4, u * 0.42]]);
  const hood = smooth([[-u * 0.8, b.head[1] + u * 0.8], [-u * 1.0, b.head[1] - u * 0.3], [-u * 1.8, b.head[1] - u * 1.0, 0], [u * 0.2, b.head[1] - u * 1.0], [u * 0.8, b.head[1]], [u * 0.6, b.head[1] + u * 0.8]]);
  let pal = '';
  for (let i = 0; i < 12; i++) { const x = 100 + i * 9; pal += `M${x} 124V${96 - (i % 3) * 4}l4 -6 4 6V124Z`; }
  return svg(
    [skyMardu(), fireGrad(), rimFilter('rim', '#ffc890', 0.5, -0.8), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('f', 150, 100, 70, '#ff7a2a', 0.7),
      path(pal, '#1a0a0a'), path(flames(R, 12, 100, 206, 100, 12, 30, 6, 12), 'url(#fire)', 'opacity=".9"'),
      path('M-6 124H206V146H-6Z', '#1a0a0a'),
      `<g transform="translate(70 ${124 - 30 - u * 0.1})">`,
      g('filter="url(#rim)"', [`<clipPath id="run"><rect x="-40" y="-40" width="80" height="${r1(b.hipY + 40 + u * 0.3)}"/></clipPath><g clip-path="url(#run)">${fig(b)}</g>`, path(legs + hood, SIL), stroke(`M${r1(rx)} ${r1(ry - 4)}L${r1(rx + 6)} ${r1(ry + 18)}`, 2), path(`M${r1(rx + 5)} ${r1(ry + 14)}c8 -2 10 6 6 10c-2 -3 -4 -4 -6 -4Z`, SIL), stroke(`M${r1(lx)} ${r1(ly + 4)}L${r1(lx - 2)} ${r1(ly - 8)}`, 2.2)]),
      path(flame(lx - 2, ly - 7, 6, 14, -2), 'url(#fire)'), '</g>',
      specks(R, 24, 0, 20, 200, 130, '#ffb050', 0.3, 1),
    ],
  );
}

/** WBR 4: a big-eared goblin war-drummer pounding a great drum on a hill above a war camp. */
export function wbr4() {
  const R = rng(33004);
  const b = biped({ x: 84, ground: 120, h: 46, build: 1.1, stance: 1.2, armL: [-0.1, -0.9, 0.3, -2.0], armR: [0.6, 0.5, 1.6, 0.7] });
  const u = b.unit, hx = b.head[0] + u * 0.2, hy = b.head[1] + u * 0.3, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const head = `<ellipse cx="${r1(hx)}" cy="${r1(hy)}" rx="${r1(u * 0.75)}" ry="${r1(u * 0.7)}"/>`;
  const ears = [-1, 1].map((s) => `M${r1(hx + s * u * 0.6)} ${r1(hy - u * 0.1)}L${r1(hx + s * u * 2.2)} ${r1(hy - u * 0.6)}L${r1(hx + s * u * 0.7)} ${r1(hy + u * 0.35)}Z`).join('');
  const nose = `M${r1(hx + u * 0.6)} ${r1(hy)}l${r1(u * 0.6)} ${r1(u * 0.3)}l${r1(-u * 0.6)} ${r1(u * 0.2)}Z`;
  const drum = 'M108 120V96Q124 90 140 96V120Q124 126 108 120Z';
  let tents = '';
  for (let i = 0; i < 7; i++) { const x = 6 + i * 28 + between(R, -3, 3); tents += `M${r1(x)} 142l11 -14 11 14ZM${r1(x + 11)} 128v-6l6 2 -6 2`; }
  return svg(
    [skyMardu(), fireGrad(), rimFilter('rim', '#ffc890', 0.5, -0.8), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('sun', 150, 60, 50, '#ffb060', 0.8),
      path(smooth([[-10, 146], [10, 122], [60, 116], [150, 118], [210, 128], [210, 146]]), '#1a0a0a'),
      path(tents, '#2a1010', 'stroke="#2a1010" stroke-width=".8"'), ...[30, 100, 170].map((x) => path(flame(x, 142, 5, 10, 0), 'url(#fire)')).join(''),
      g('filter="url(#rim)"', [noHead(b), `<g fill="${SIL}">${head}</g>`, path(ears + nose, SIL), path(drum, SIL), stroke(`M${r1(lx)} ${r1(ly)}l6 -10M${r1(rx)} ${r1(ry)}L${r1(112)} ${r1(96)}`, 1.6), path(`M${r1(lx + 6)} ${r1(ly - 10)}a2 2 0 1 0 .01 0M110 96a2 2 0 1 0 .01 0`, SIL)]),
      `<ellipse cx="124" cy="96" rx="16" ry="3.6" fill="#c8a070" stroke="${SIL}" stroke-width="1"/>`, path('M110 102l28 14M110 116l28 -14', 'none', 'stroke="#8a3a2a" stroke-width="1.2"'),
      path('M130 88q4 -6 8 -2M134 82q4 -4 8 0M126 84q2 -6 6 -6', 'none', 'stroke="#ffd090" stroke-width=".8"'),
      eye(hx + u * 0.25, hy - u * 0.1, u * 0.14, '#ffe04a'), eye(hx - u * 0.2, hy - u * 0.1, u * 0.14, '#ffe04a', -1),
      specks(R, 24, 0, 20, 200, 130, '#ffb050', 0.3, 1),
    ],
  );
}

/** WBR 5: a high-collared vampire knight driving a war banner into a burning battlefield. */
export function wbr5() {
  const R = rng(33005);
  const b = biped({ x: 92, ground: 128, h: 80, build: 1.2, stance: 1.2, armL: [-0.5, 1.2, -0.6, 2.2], armR: [0.7, 0.0, 1.4, -0.6] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R;
  const collar = [-1, 1].map((s) => `M${r1(hx + s * u * 0.5)} ${r1(hy + u * 0.6)}L${r1(hx + s * u * 1.3)} ${r1(hy - u * 0.6)}L${r1(hx + s * u * 1.1)} ${r1(b.shoulderY + u * 0.3)}Z`).join('');
  const peak = `M${r1(hx - u * 0.5)} ${r1(hy - u * 0.3)}Q${r1(hx)} ${r1(hy - u * 1.1)} ${r1(hx + u * 0.5)} ${r1(hy - u * 0.3)}L${r1(hx)} ${r1(hy + u * 0.1)}Z`;
  const pauldrons = [-1, 1].map((s) => smooth([[hx + s * u * 0.8, b.shoulderY - u * 0.1], [hx + s * u * 1.7, b.shoulderY - u * 0.3], [hx + s * u * 1.8, b.shoulderY + u * 0.5], [hx + s * u * 1.0, b.shoulderY + u * 0.5]])).join('');
  const cape = smooth([[hx - u * 1.0, b.shoulderY], [hx - u * 3.4, b.hipY + u * 1.0], [hx - u * 3.8, b.ground - u * 0.4, 0], [hx - u * 3.0, b.ground - u * 1.0], [hx - u * 2.6, b.ground - u * 0.2, 0], [hx - u * 1.8, b.ground - u * 1.2], [hx - u * 0.8, b.waistY]]);
  const sword = blade(hx - u * 0.9, b.hipY, 100, u * 2.2, 3);
  const bx0 = rx + 12, by0 = b.ground, bx1 = rx - 10, by1 = ry - 46;
  const pole = `M${r1(bx0)} ${r1(by0)}L${r1(bx1)} ${r1(by1)}`;
  return svg(
    [skyMardu(), fireGrad(), rimFilter('rim', '#ffa0a0', 0, -1), blur('soft', 1.4)],
    [
      rect('url(#sky)'), moon(160, 30, 14, '#c83a3a', 3),
      path(flames(R, 14, -4, 204, 128, 8, 24, 5, 10), 'url(#fire)', 'opacity=".8"'),
      path('M-6 128H206V146H-6Z', '#1a0a0a'),
      g('filter="url(#rim)"', [path(cape, SIL), fig(b), path(collar + peak + pauldrons, SIL), path(sword, SIL), stroke(pole, 2.4), grip(rx, ry, -100, u * 0.55, SIL, '#000')]),
      stroke(pole, 0.6, '#ffa0a0', 'opacity=".7"'),
      path(`M${r1(bx1 + 1)} ${r1(by1)}l30 -2l-6 10 6 9l-30 2Z`, '#8a1a1a', `stroke="${SIL}" stroke-width=".8"`), path(sparkle(bx1 + 13, by1 + 8, 3), '#1a0a0a'),
      path(`M${r1(bx0 - 6)} ${r1(by0)}l3 -4 3 4 3 -3 3 3`, 'none', 'stroke="#ffb050" stroke-width=".8"'),
      eye(hx - u * 0.22, hy + u * 0.1, u * 0.12, '#ff3a3a'), eye(hx + u * 0.22, hy + u * 0.1, u * 0.12, '#ff3a3a', -1),
      specks(R, 24, 0, 20, 200, 130, '#ffb050', 0.3, 1),
    ],
  );
}

/** WBR 6: a bat-winged demon warlord cracking a fire whip over a ruined fort. */
export function wbr6() {
  const R = rng(33006);
  const b = biped({ x: 96, ground: 132, h: 92, build: 1.45, stance: 1.2, armL: [-0.5, 1.2, -0.6, 2.2], armR: [1.0, -0.8, 1.8, -1.6] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R;
  const WL = membraneWing(hx - u * 0.8, b.shoulderY + u * 0.6, 56, 30, -1), WR = membraneWing(hx + u * 0.8, b.shoulderY + u * 0.6, 56, 30, 1);
  const whip = `M${r1(rx)} ${r1(ry)}C${r1(rx + 30)} ${r1(ry - 30)} ${r1(rx + 50)} ${r1(ry + 10)} ${r1(rx + 40)} ${r1(ry + 40)}S${r1(rx + 10)} ${r1(ry + 60)} ${r1(rx + 30)} ${r1(ry + 74)}`;
  return svg(
    [skyMardu(), fireGrad(), rimFilter('rim', '#ffa070', 0, -1), blur('soft', 1.4), blur('glow', 2)],
    [
      rect('url(#sky)'), pool('f', 100, 120, 90, '#ff6a1a', 0.6),
      path('M10 132V96H22V88H30V96H40V132ZM160 132V100H170V92H178V100H190V132Z', '#2a1010'), path('M40 132L46 110L54 132Z', '#2a1010'),
      path('M-6 132H206V146H-6Z', '#1a0a0a'),
      g('filter="url(#rim)"', [path(WL.skin, SIL), path(WR.skin, SIL), fig(b), path(horns(b, 1.1), SIL)]),
      stroke(WL.bones + WR.bones, 0.6, '#ffa070', 'opacity=".5"'),
      stroke(whip, 3, '#ff8a2a', 'filter="url(#glow)"'), stroke(whip, 1.2, '#fff0b0'),
      eye(hx - u * 0.22, hy, u * 0.12, '#ffe04a'), eye(hx + u * 0.22, hy, u * 0.12, '#ffe04a', -1),
      specks(R, 30, 0, 20, 200, 130, '#ffb050', 0.3, 1),
    ],
  );
}

/** WBR 7: a shaggy war mammoth hung with skull trophies marching through a burning camp. */
export function wbr7() {
  const R = rng(33007);
  const body = smooth([[30, 100], [34, 78], [52, 62], [80, 52], [108, 44], [128, 46], [140, 60], [144, 88], [138, 106], [104, 110], [64, 110], [36, 108]]);
  const head = smooth([[124, 48], [136, 34], [152, 34], [166, 46], [170, 66], [164, 84], [150, 88], [136, 80]]);
  const trunk = taper([[164, 76, 12], [174, 94, 8], [172, 110, 6], [180, 122, 3.6], [186, 118, 2]]);
  const tusks = 'M156 84C170 104 190 104 196 86C190 98 176 100 164 84ZM150 86C158 104 172 108 180 100C172 102 162 98 156 86Z';
  const legs = [taper([[128, 100, 17], [132, 132, 15]]), taper([[112, 102, 16], [112, 132, 14]]), taper([[50, 100, 18], [48, 132, 15]]), taper([[68, 102, 16], [70, 132, 14]])];
  let fur = '';
  for (let i = 0; i < 30; i++) { const t = i / 29, x = 34 + t * 108, y = 104 + Math.sin(t * Math.PI) * 4; fur += `M${r1(x)} ${r1(y - 4)}l${r1(between(R, -2, 2))} ${r1(between(R, 8, 13))}`; }
  for (const [x, y0] of [[48, 128], [70, 128], [112, 128], [132, 128]]) for (let k = -2; k <= 2; k++) fur += `M${x + k * 3} ${y0}l${k} 6`;
  let ropes = '', skulls = '';
  [[62, 18], [80, 24], [98, 16], [116, 22]].forEach(([x, len]) => { ropes += `M${x} 64v${len}`; skulls += `M${x - 4} ${64 + len + 4}a4 4.2 0 1 1 8 0v3h-8Z`; });
  return svg(
    [skyMardu(), fireGrad(), rimFilter('rim', '#ffc890', 0.4, -0.9), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('f', 60, 100, 70, '#ff7a2a', 0.6),
      path(Array.from({ length: 6 }, (_, i) => `M${i * 36} 134l12 -14 12 14Z`).join(''), '#2a1010'), path(flames(R, 10, -4, 204, 134, 10, 26, 6, 10), 'url(#fire)', 'opacity=".75"'),
      path('M-6 132H206V146H-6Z', '#1a0a0a'),
      g('filter="url(#rim)"', [...legs.map((d) => path(d, SIL)), path(body, SIL), path(head, SIL), path(trunk, SIL), stroke(fur, 1.6)]),
      path(tusks, '#e8dcc0'), stroke('M56 62Q90 56 124 62' + ropes, 0.8, '#8a6a4a'), path(skulls, '#d8c8a8'),
      ...[[62, 18], [80, 24], [98, 16], [116, 22]].map(([x, len]) => `<circle cx="${x - 1.6}" cy="${64 + len + 4}" r="1.1"/><circle cx="${x + 1.6}" cy="${64 + len + 4}" r="1.1"/>`).join(''),
      eye(150, 58, 1, '#ffe04a'),
      specks(R, 24, 0, 20, 200, 130, '#ffb050', 0.3, 1),
    ],
  );
}

/** WBR 8 and up: a colossal giant of bone and iron dragging chained war engines across a burning plain. */
export function wbr8() {
  const R = rng(33008);
  const b = biped({ x: 100, ground: 136, h: 104, build: 1.5, stance: 1.2, armL: [-0.6, 1.4, -0.8, 2.6], armR: [0.8, 0.8, 1.6, 1.6] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const ribs = Array.from({ length: 5 }, (_, i) => `M${r1(hx - u * 1.0)} ${r1(b.shoulderY + u * (0.5 + i * 0.4))}q${r1(u)} ${r1(u * 0.4)} ${r1(u * 2)} 0`).join('');
  const helm = `M${r1(hx - u * 0.6)} ${r1(hy + u * 0.6)}V${r1(hy - u * 0.3)}Q${r1(hx)} ${r1(hy - u * 1.1)} ${r1(hx + u * 0.6)} ${r1(hy - u * 0.3)}V${r1(hy + u * 0.6)}Z` + horns(b, 0.9);
  const chain = (x0, y0, x1, y1) => Array.from({ length: 14 }, (_, k) => { const t = k / 13, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * 10; return `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="1.8" ry="1.2" fill="none" stroke="${SIL}" stroke-width="1.1"/>`; }).join('');
  return svg(
    [skyMardu(), fireGrad(), rimFilter('rim', '#ffc890', 0, -1), blur('soft', 1.6)],
    [
      rect('url(#sky)'), pool('f', 100, 60, 90, '#ff8a3a', 0.5),
      path(flames(R, 16, -4, 204, 136, 8, 22, 5, 9), 'url(#fire)', 'opacity=".8"'),
      g('filter="url(#rim)"', [fig(b), path(helm, SIL)]),
      path(ribs, 'none', 'stroke="#e8c8a0" stroke-width="1.2" opacity=".75"'), path(`M${r1(hx - u * 0.4)} ${r1(hy)}h${r1(u * 0.8)}`, 'none', 'stroke="#ff6a3a" stroke-width="1.4"'),
      chain(lx, ly, 10, 132), chain(rx, ry, 190, 130),
      path('M0 136l4 -8h14l4 8ZM180 136l4 -10h14l4 10Z', '#1a0a0a'),
      path('M-6 136H206V146H-6Z', '#1a0a0a'),
      specks(R, 24, 0, 20, 200, 130, '#ffb050', 0.3, 1),
    ],
  );
}

/* ------------------------------------------------------------------ white-black-green */

/** WBG 3: a hooded ancestor spirit fading into mist, lantern in hand, among stacked-stone cairns. */
export function wbg3() {
  const R = rng(34003);
  const b = biped({ x: 96, ground: 112, h: 56, build: 0.95, robe: 1, armL: [-0.4, 1.1, -0.6, 2.1], armR: [0.7, 0.4, 1.4, 0.8] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R;
  const hoodD = smooth([[hx - u * 0.95, hy + u * 1.0], [hx - u * 1.05, hy - u * 0.1], [hx - u * 0.5, hy - u * 1.3, 0], [hx + u * 0.6, hy - u * 0.9], [hx + u * 1.0, hy], [hx + u * 0.9, hy + u * 1.0]]);
  const cairn = (x, y, n) => Array.from({ length: n }, (_, i) => { const w = 9 - i * 1.6, cy = y - 2.5 - i * 4.4; return `<ellipse cx="${r1(x + (i % 2 ? 0.8 : -0.6))}" cy="${r1(cy)}" rx="${r1(w)}" ry="2.6"/>`; }).join('');
  const lx = rx + 2, ly = ry + 8;
  const wisps = [-1, -0.3, 0.4, 1].map((k, i) => taper([[hx + k * u * 1.1, b.ground - u * 0.8, u * 0.6], [hx + k * u * 1.3 + u * 0.3, b.ground + u * 0.4, u * 0.3], [hx + k * u * 1.1 + u * (i % 2 ? 0.8 : -0.5), b.ground + u * 1.3, 0.3]])).join('');
  return svg(
    [skyAbzan(), rimFilter('rim', '#fff0d0', 0, -1), blur('soft', 1.4), blur('mist', 3)],
    [
      rect('url(#sky)'), moon(150, 30, 10, '#fffbe8', 2),
      ridge(R, 112, 4, 4, '#8a7a5a', 'opacity=".6"'),
      path('M-6 126H206V146H-6Z', '#5a4a30'), `<g fill="#3a2e1e">${cairn(28, 128, 5)}${cairn(160, 130, 4)}${cairn(182, 126, 6)}</g>`,
      pool('lan', lx, ly, 34, '#c8ffd8', 0.6),
      `<clipPath id="spc"><rect x="-10" y="-10" width="220" height="${r1(b.ground - u * 0.6 + 10)}"/></clipPath>`,
      g('filter="url(#rim)"', [`<g clip-path="url(#spc)">${fig(b)}</g>`, path(hoodD, SIL), stroke(`M${r1(rx)} ${r1(ry)}V${r1(ly - 4)}`, 0.8)]),
      path(wisps, '#1e2620', 'opacity=".7" filter="url(#mist)"'), path(wisps, 'none', 'stroke="#c8ffd8" stroke-width=".5" opacity=".6"'),
      `<path d="M${r1(lx - 3)} ${r1(ly - 4)}h6v9h-6Z" fill="#c8ffd8" stroke="${SIL}" stroke-width="1"/>`,
      eye(hx - u * 0.2, hy + u * 0.1, u * 0.1, '#c8ffd8'), eye(hx + u * 0.2, hy + u * 0.1, u * 0.1, '#c8ffd8', -1),
      specks(R, 20, 0, 0, 200, 110, '#e8fff0', 0.2, 0.7, 0.7),
    ],
  );
}

/** WBG 4: a spiked, armored war-tortoise trudging through a desert canyon. */
export function wbg4() {
  const R = rng(34004);
  const shell = smooth([[44, 108, 0], [50, 82], [74, 64], [110, 62], [138, 74], [150, 96], [152, 108, 0]]);
  let spikes = '';
  for (let i = 0; i < 9; i++) { const t = i / 8, x = 52 + t * 94, y = 104 - Math.sin(t * Math.PI) * 42; spikes += `M${r1(x - 4)} ${r1(y + 2)}L${r1(x)} ${r1(y - 9)}L${r1(x + 4)} ${r1(y + 2)}Z`; }
  const head = taper([[146, 100, 14], [160, 94, 12], [170, 94, 10]]) + smooth([[164, 86], [176, 86], [184, 94], [178, 102], [166, 102]]);
  const legs = [taper([[132, 104, 13], [142, 118, 10], [146, 120, 8]]), taper([[60, 104, 13], [52, 118, 10], [48, 120, 8]]), taper([[114, 106, 11], [116, 120, 8]]), taper([[80, 106, 11], [76, 120, 8]])];
  return svg(
    [skyAbzan(), rimFilter('rim', '#fff0d0', 0.5, -0.8), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('sun', 40, 40, 60, '#fff8e0', 0.9),
      path('M-6 146V40L30 50L40 90L60 120H-6ZM206 146V30L176 56L170 100L150 120H206Z', '#6a5a3a'),
      path('M-6 120H206V146H-6Z', '#8a7a50'),
      shadow(100, 121, 100),
      g('filter="url(#rim)"', [...legs.map((d) => path(d, SIL)), path(shell, SIL), solid(head), path(spikes, SIL)]),
      path('M64 100Q74 76 96 70M96 70Q122 72 136 92M84 104L92 82H116L124 104', 'none', 'stroke="#e8d8a0" stroke-width=".7" opacity=".6"'),
      eye(174, 92, 1, '#c8ffa0'),
      specks(R, 14, 0, 0, 200, 100, '#fff0d0', 0.3, 0.8, 0.8),
    ],
  );
}

/** WBG 5: a halberd knight standing guard before a fortress grown from a great tree. */
export function wbg5() {
  const R = rng(34005);
  const b = biped({ x: 80, ground: 130, h: 80, build: 1.25, stance: 1.0, armL: [-0.4, 1.2, -0.4, 2.2], armR: [0.6, 0.8, 1.0, 1.4] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R;
  const top = ry - 60;
  const halberd = `M${r1(rx)} ${r1(ry + 40)}V${r1(top)}`;
  const head = `M${r1(rx)} ${r1(top + 8)}q12 -2 14 8q-8 0 -14 4ZM${r1(rx)} ${r1(top + 10)}l-6 -2 6 6ZM${r1(rx)} ${r1(top)}l-2 -10 4 0Z`;
  const tree = 'M130 130C134 100 128 80 120 60C140 70 150 60 154 40C158 60 172 70 190 62C180 82 174 100 176 130Z';
  return svg(
    [skyAbzan(), rimFilter('rim', '#fff0d0', 0.5, -0.8), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('sun', 40, 40, 60, '#fff8e0', 0.9),
      path(tree, '#3a3a24'), `<g fill="#4a5a2a">${Array.from({ length: 12 }, (_, i) => { const a = Math.PI + (i / 11) * Math.PI; return `<ellipse cx="${r1(154 + Math.cos(a) * 34)}" cy="${r1(46 + Math.sin(a) * 24)}" rx="12" ry="8"/>`; }).join('')}</g>`,
      path('M146 130v-16a6 6 0 0 1 12 0v16ZM140 92h6v6h-6ZM162 86h6v6h-6Z', '#ffd890'), path('M126 130V110h8V130ZM168 130V108h8V130Z', '#3a3a24'),
      path('M-6 130H206V146H-6Z', '#6a5a3a'),
      shadow(80, 131, 34),
      g('filter="url(#rim)"', [fig(b), path(helmOf(b, false), SIL), stroke(halberd, 2.2), path(head, SIL), grip(rx, ry, -90, u * 0.55, SIL, '#000')]),
      path(`M${r1(hx - u * 0.4)} ${r1(hy)}h${r1(u * 0.8)}`, 'none', 'stroke="#c8ffa0" stroke-width="1.2"'),
      specks(R, 14, 0, 0, 200, 100, '#fff0d0', 0.3, 0.8, 0.8),
    ],
  );
}

/** WBG 6: a braided shaman raising a branching tree-staff, ancestor spirits rising around her. */
export function wbg6() {
  const R = rng(34006);
  const b = biped({ x: 100, ground: 130, h: 78, build: 1.0, robe: 1, armL: [1.3, -0.4, 1.0, -2.0], armR: [1.2, -0.6, 0.5, -2.2] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R, [lx, ly] = b.hands.L;
  const top = ry - 22;
  const staff = `M${r1(rx)} ${r1(ry + 50)}V${r1(top)}`;
  const Rr = rng(34061);
  let boughs = '', leaves = '';
  const br = (x0, y0, a, len, w, n) => { const x1 = x0 + Math.cos(a) * len, y1 = y0 + Math.sin(a) * len; boughs += taper([[x0, y0, w], [x1, y1, w * 0.55]]); if (n > 0) { br(x1, y1, a - 0.55 + between(Rr, -0.15, 0.15), len * 0.7, w * 0.6, n - 1); br(x1, y1, a + 0.5 + between(Rr, -0.15, 0.15), len * 0.7, w * 0.6, n - 1); } else leaves += `<ellipse cx="${r1(x1)}" cy="${r1(y1)}" rx="3.4" ry="1.8" transform="rotate(${r1((a * 180) / Math.PI)} ${r1(x1)} ${r1(y1)})"/>`; };
  br(rx, top, -Math.PI / 2, 9, 2.6, 3);
  const hair = smooth([[hx - u * 0.6, hy - u * 0.2], [hx - u * 0.4, hy - u * 0.85], [hx + u * 0.4, hy - u * 0.85], [hx + u * 0.6, hy - u * 0.2], [hx + u * 0.7, hy + u * 1.6], [hx + u * 0.45, hy + u * 1.7], [hx + u * 0.4, hy + u * 0.4], [hx - u * 0.4, hy + u * 0.4], [hx - u * 0.45, hy + u * 1.7], [hx - u * 0.7, hy + u * 1.6]]);
  const band = `M${r1(hx - u * 0.6)} ${r1(hy - u * 0.4)}h${r1(u * 1.2)}`;
  const spirit = (x, y, s) => `M${x} ${y - 10 * s}a${3.4 * s} ${3.8 * s} 0 1 0 .01 0ZM${x - 7 * s} ${y + 2 * s}Q${x - 6 * s} ${y - 6 * s} ${x} ${y - 6 * s}Q${x + 6 * s} ${y - 6 * s} ${x + 7 * s} ${y + 2 * s}Q${x + 2 * s} ${y + 18 * s} ${x} ${y + 26 * s}Q${x - 2 * s} ${y + 18 * s} ${x - 7 * s} ${y + 2 * s}Z`;
  return svg(
    [skyAbzan(), rimFilter('rim', '#fff0d0', 0, -1), blur('soft', 1.4), blur('glow', 1.6)],
    [
      rect('url(#sky)'), pool('l', 100, 50, 80, '#e8ffd0', 0.5),
      path('M-6 130H206V146H-6Z', '#5a4a30'),
      path(spirit(40, 70, 1.2) + spirit(162, 66, 1.3) + spirit(62, 40, 0.9) + spirit(140, 36, 0.9), '#d8ffe0', 'opacity=".5" filter="url(#glow)"'),
      g(`filter="url(#rim)" fill="${SIL}"`, [noHead(b), path(hair, SIL), stroke(staff, 2.6), solid(boughs), leaves, grip(rx, ry, -90, u * 0.55, SIL, '#000')]),
      stroke(band, 1.2, '#c8a060'), ...[-1, 1].map((s) => { const x0 = hx + s * u * 0.55, y0 = hy + u * 0.3; let d = `M${r1(x0)} ${r1(y0)}`; for (let k = 1; k <= 6; k++) d += `L${r1(x0 + s * u * 0.25 + (k % 2 ? s : -s) * 1)} ${r1(y0 + k * u * 0.4)}`; return stroke(d, 2.4, SIL) + stroke(d, 0.6, '#e8d0a0') + `<rect x="${r1(x0 + s * u * 0.25 - 1.4)}" y="${r1(y0 + u * 2.4)}" width="2.8" height="1.4" fill="#c8a060"/>`; }).join(''), `<g fill="#9ac870" opacity=".85">${leaves}</g>`, pool('top', rx, top - 14, 20, '#c8ffa0', 0.6),
      ...[[-6, 0], [0, -6], [6, 0]].map(([dx, dy]) => path(sparkle(lx + dx, ly - 6 + dy, 1.6), '#e8ffd0')).join(''),
      eye(hx - u * 0.2, hy, u * 0.1, '#c8ffa0'), eye(hx + u * 0.2, hy, u * 0.1, '#c8ffa0', -1),
      specks(R, 24, 0, 0, 200, 120, '#e8ffd0', 0.3, 0.8, 0.8),
    ],
  );
}

/** WBG 7: a scaled three-headed hydra rising from a desert oasis. */
export function wbg7() {
  const R = rng(34007);
  const heads = [[54, 46, 200], [104, 30, 300], [148, 44, 340]];
  const headD = smooth([[-2, 4], [-3, -3], [1, -6], [10, -7], [18, -4], [24, -1, 0], [16, 1], [24, 5, 0], [12, 7], [4, 7]]);
  const necks = heads.map(([x, y], i) => taper([[84 + i * 16, 100, 16], [(84 + i * 16 + x) / 2 + (i - 1) * 10, (100 + y) / 2 + (i === 1 ? 6 : -4), 11], [x, y, 7]]));
  const body = smooth([[50, 128], [58, 104], [80, 92], [120, 92], [142, 104], [150, 128]]);
  const fore = taper([[70, 110, 10], [60, 122, 6], [54, 128, 5]]) + taper([[130, 110, 10], [140, 122, 6], [146, 128, 5]]);
  const palm = (x, h) => stroke(`M${x} 128Q${x - 4} ${128 - h / 2} ${x + 2} ${128 - h}`, 2.4, '#3a3a24') + Array.from({ length: 5 }, (_, i) => { const a = Math.PI + (i / 4) * Math.PI; return path(`M${x + 2} ${128 - h}q${r1(Math.cos(a) * 8)} ${r1(Math.sin(a) * 6 - 2)} ${r1(Math.cos(a) * 14)} ${r1(Math.sin(a) * 4 + 4)}`, 'none', 'stroke="#3a4a24" stroke-width="2"'); }).join('');
  return svg(
    [skyAbzan(), rimFilter('rim', '#fff0d0', 0, -1), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('sun', 100, 60, 90, '#fff8e0', 0.6),
      palm(20, 44), palm(184, 40),
      path('M30 136Q100 126 170 136V146H30Z', '#4a8a8a'),
      g('filter="url(#rim)"', [...necks.map((d) => path(d, SIL)), ...heads.map(([x, y, a]) => `<path d="${headD}" fill="${SIL}" transform="translate(${x} ${y}) rotate(${a})${a > 90 && a < 270 ? ' scale(1 -1)' : ''}"/>`), path(body, SIL), path(fore, SIL)]),
      ...heads.map(([x, y, a]) => { const r = (a * Math.PI) / 180, f = a > 90 && a < 270 ? -1 : 1; return eye(x + 9 * Math.cos(r) + 3 * Math.sin(r) * f, y + 9 * Math.sin(r) - 3 * Math.cos(r) * f, 0.9, '#c8ffa0'); }).join(''),
      path(Array.from({ length: 6 }, (_, i) => `M${70 + i * 12} ${98 + (i % 2) * 2}l3 -5 3 5`).join(''), 'none', 'stroke="#e8d8a0" stroke-width=".6" opacity=".7"'),
      path('M-6 128H30L28 146H-6ZM170 128H206V146H172Z', '#8a7a50'),
      specks(R, 14, 0, 0, 200, 100, '#fff0d0', 0.3, 0.8, 0.8),
    ],
  );
}

/** WBG 8 and up: a colossal bark-skinned ancestor treefolk cradling a walled town in its branches. */
export function wbg8() {
  const R = rng(34008);
  const cx = 100;
  const trunk = smooth([[cx - 18, 146, 0], [cx - 16, 120], [cx - 22, 96], [cx - 20, 72], [cx - 14, 56], [cx + 14, 56], [cx + 20, 72], [cx + 22, 96], [cx + 16, 120], [cx + 18, 146, 0]]);
  const legsplit = `M${cx - 4} 146L${cx} 118L${cx + 4} 146Z`;
  const roots = [-1, 1].flatMap((s) => [0, 1, 2].map((k) => taper([[cx + s * (14 + k * 2), 140 + k * 2, 5], [cx + s * (30 + k * 12), 146, 1]]))).join('');
  const Rr = rng(34081);
  let boughs = '';
  const br = (x0, y0, a, len, w, n) => { const x1 = x0 + Math.cos(a) * len, y1 = y0 + Math.sin(a) * len; boughs += taper([[x0, y0, w], [x1, y1, w * 0.55]]); if (n > 0) { br(x1, y1, a - 0.45 + between(Rr, -0.15, 0.15), len * 0.72, w * 0.6, n - 1); br(x1, y1, a + 0.45 + between(Rr, -0.15, 0.15), len * 0.72, w * 0.6, n - 1); } };
  br(cx - 16, 66, -2.4, 26, 10, 3); br(cx + 16, 66, -0.74, 26, 10, 3); br(cx - 6, 56, -1.9, 22, 8, 2); br(cx + 6, 56, -1.25, 22, 8, 2);
  const town = `M${cx - 26} 30h52l-4 6h-44ZM${cx - 24} 30v-8h-4v-6h4v-2h6v2h4v6h-4v8ZM${cx - 8} 30v-14l4 -6 4 6v14ZM${cx + 8} 30v-10h12v10ZM${cx + 10} 20v-4h3v4ZM${cx + 15} 20v-4h3v4Z`;
  const leaves = Array.from({ length: 16 }, () => { const a = between(R, -Math.PI, 0), r = between(R, 34, 50); return `<ellipse cx="${r1(cx + Math.cos(a) * r * 1.2)}" cy="${r1(48 + Math.sin(a) * r * 0.7)}" rx="7" ry="4"/>`; }).join('');
  const face = [[cx - 7, 78], [cx + 7, 78]];
  const bark = Array.from({ length: 10 }, (_, i) => { const x = cx - 16 + (i % 5) * 8, y = 70 + Math.floor(i / 5) * 30; return `M${r1(x)} ${y}q${r1(between(R, -2, 2))} 10 ${r1(between(R, -2, 2))} 20`; }).join('');
  return svg(
    [skyAbzan(), rimFilter('rim', '#fff0d0', 0, -1), blur('soft', 1.6)],
    [
      rect('url(#sky)'), pool('sun', 100, 30, 90, '#fff8e0', 0.6),
      path('M-6 140H206V146H-6Z', '#6a5a3a'),
      g(`filter="url(#rim)" fill="${SIL}"`, [`<g fill="#2e3a1e">${leaves}</g>`, solid(boughs), path(trunk, SIL), path(roots, SIL), path(town, SIL)]),
      path(legsplit, '#6a5a3a'), path(bark, 'none', 'stroke="#c8b890" stroke-width=".7" opacity=".55"'),
      path(`M${cx - 18} 22h3v3h-3zM${cx - 2} 18h3v3h-3zM${cx + 12} 24h3v3h-3z`, '#ffd890'),
      path(`M${cx - 10} 90q10 4 20 0`, 'none', 'stroke="#c8ffa0" stroke-width=".8" opacity=".7"'),
      ...face.map(([x, y], i) => eye(x, y, 1.6, '#c8ffa0', i ? -1 : 1)).join(''),
      ...[[22, 140], [36, 140], [168, 140], [180, 140]].map(([x, y]) => `<g fill="${SIL}">${biped({ x, ground: y, h: 8 }).near}</g>`).join(''),
      specks(R, 14, 0, 0, 200, 100, '#fff0d0', 0.3, 0.8, 0.8),
    ],
  );
}
