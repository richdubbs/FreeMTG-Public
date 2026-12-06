// Three-color creatures, part 4: black-red-green and white-red-green.
import { svg, lin, blur, rect, path, g, circ, ridge, peaks, pine, oak, specks, smooth, rimFilter, rng, between, r1, shadow, eye, flame, moon, grip, sparkle, grass, solid } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { cloud, spreadWing, birdHead, tailFan } from './pairs1.mjs';
import { horns, membraneWing, fireGrad, flames } from './pairs2.mjs';

const SIL = '#0b0a0c';
const pool = (id, cx, cy, r, color, op = 0.8) => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${r}"><stop offset="0" stop-color="${color}" stop-opacity="${op}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient><circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${id})"/>`;
const fig = (b) => `<g fill="${SIL}">${b.far}${b.near}</g>`;
const noHead = (b) => `<g fill="${SIL}">${b.far}${b.near.replace(/<path d="[^"]*" transform="translate[^"]*"\/>$/, '')}</g>`;
const stroke = (d, w, color = SIL, extra = '') => path(d, 'none', `stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}`);
const skyJund = () => lin('sky', [[0, '#120806'], [0.55, '#5a2a10'], [1, '#e8782a']]);
const skyNaya = () => lin('sky', [[0, '#4a8ac8'], [0.5, '#f0d090'], [1, '#fff4d0']]);
const lava = (R, y) => path(`M-6 ${y}H206V146H-6Z`, '#1a0a04') + `<path d="${Array.from({ length: 8 }, () => { let x = between(R, 0, 190), yy = between(R, y + 3, 142), d = `M${r1(x)} ${r1(yy)}`; for (let k = 0; k < 3; k++) { x += between(R, 4, 10); yy += between(R, -3, 3); d += `L${r1(x)} ${r1(yy)}`; } return d; }).join('')}" fill="none" stroke="#ff8a2a" stroke-width="1.2" opacity=".85"/>`;
const jungle = (R, y, fill) => Array.from({ length: 9 }, (_, i) => { const x = i * 24 + between(R, -4, 4), h = between(R, 30, 50); return path(`M${r1(x)} ${y}Q${r1(x - 3)} ${r1(y - h / 2)} ${r1(x + 2)} ${r1(y - h)}`, 'none', `stroke="${fill}" stroke-width="2.4"`) + Array.from({ length: 5 }, (_, k) => { const a = Math.PI + (k / 4) * Math.PI; return path(`M${r1(x + 2)} ${r1(y - h)}q${r1(Math.cos(a) * 8)} ${r1(Math.sin(a) * 6 - 2)} ${r1(Math.cos(a) * 14)} ${r1(Math.sin(a) * 4 + 4)}`, 'none', `stroke="${fill}" stroke-width="2.2"`); }).join(''); }).join('');
const reptileHead = (x, y, s, open = 1) => `M${r1(x - 6 * s)} ${r1(y - 4 * s)}L${r1(x + 4 * s)} ${r1(y - 8 * s)}L${r1(x + 18 * s)} ${r1(y - 6 * s)}L${r1(x + 26 * s)} ${r1(y - 2 * s)}L${r1(x + 12 * s)} ${r1(y)}L${r1(x + 24 * s)} ${r1(y + 4 * s * open)}L${r1(x + 8 * s)} ${r1(y + 6 * s)}L${r1(x - 6 * s)} ${r1(y + 6 * s)}Z`;

/* ------------------------------------------------------------------ black-red-green */

/** BRG 2: a fire salamander curled on a lava rock, tail flickering with flame. */
export function brg2() {
  const R = rng(38002);
  const body = taper([[60, 104, 3], [76, 98, 8], [100, 96, 10], [122, 92, 8], [134, 84, 6]]);
  const head = smooth([[130, 80], [140, 76], [152, 80], [154, 86], [144, 90], [132, 88]]);
  const legs = [taper([[118, 94, 4], [124, 104, 2.6]]), taper([[108, 98, 4], [104, 108, 2.6]]), taper([[82, 100, 4], [86, 110, 2.6]]), taper([[74, 100, 4], [68, 110, 2.6]])].join('');
  const rock = smooth([[40, 146], [46, 116], [70, 108, 0], [140, 106, 0], [160, 116], [166, 146]]);
  return svg(
    [skyJund(), fireGrad(), rimFilter('rim', '#ffc890', 0.4, -0.9), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('l', 100, 110, 60, '#ff7a2a', 0.6),
      lava(R, 124), path(rock, '#2a140a'), path('M60 120l10 4M120 118l12 2', 'none', 'stroke="#ff8a2a" stroke-width="1"'),
      g('filter="url(#rim)"', [path(legs, SIL), path(body, SIL), path(head, SIL)]),
      path(flame(60, 104, 6, 14, -3) + flame(66, 102, 4, 10, -1), 'url(#fire)'),
      path(Array.from({ length: 6 }, (_, i) => `M${80 + i * 9} ${94 - (i % 2)}l2 -3 2 3`).join(''), 'none', 'stroke="#ffb050" stroke-width=".8"'),
      eye(146, 81, 0.9, '#ffe04a'),
      specks(R, 30, 0, 20, 200, 130, '#ffb050', 0.3, 1),
    ],
  );
}

/** BRG 3: a war-painted barbarian roaring with a bone club in a burning jungle. */
export function brg3() {
  const R = rng(38003);
  const b = biped({ x: 96, ground: 128, h: 76, build: 1.35, stance: 1.3, armL: [-0.5, 1.0, -0.8, 1.8], armR: [1.0, -0.8, 1.6, -2.0] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R;
  const hair = smooth([[hx - u * 0.6, hy - u * 0.2], [hx - u * 1.0, hy - u * 1.2], [hx - u * 0.2, hy - u * 0.8], [hx + u * 0.3, hy - u * 1.4], [hx + u * 0.6, hy - u * 0.6], [hx + u * 1.3, hy - u * 0.9], [hx + u * 0.6, hy]]);
  const club = taper([[rx, ry + 6, 3], [rx + 8, ry - 14, 5], [rx + 12, ry - 26, 7]]) + `M${r1(rx + 12)} ${r1(ry - 30)}a5 4 0 1 0 .01 0`;
  return svg(
    [skyJund(), fireGrad(), rimFilter('rim', '#ffc890', 0.4, -0.9), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('l', 100, 100, 90, '#ff6a1a', 0.5),
      jungle(R, 128, '#2a1408'), path(flames(R, 12, -4, 204, 128, 10, 28, 6, 10), 'url(#fire)', 'opacity=".75"'),
      path('M-6 128H206V146H-6Z', '#1a0a04'),
      shadow(96, 129, 34),
      g('filter="url(#rim)"', [fig(b), path(hair, SIL), path(club, SIL), grip(rx, ry, -60, u * 0.55, SIL, '#000')]),
      path(`M${r1(hx - u * 0.5)} ${r1(hy + u * 0.1)}l${r1(u * 0.3)} ${r1(u * 0.3)}M${r1(hx + u * 0.5)} ${r1(hy + u * 0.1)}l${r1(-u * 0.3)} ${r1(u * 0.3)}M${r1(hx - u * 0.9)} ${r1(b.shoulderY + u * 0.8)}l${r1(u * 0.6)} ${r1(u * 0.4)}l${r1(u * 0.6)} ${r1(-u * 0.4)}`, 'none', 'stroke="#e84a2a" stroke-width="1.2"'),
      path(`M${r1(hx - u * 0.3)} ${r1(hy + u * 0.5)}h${r1(u * 0.6)}l${r1(-u * 0.1)} ${r1(u * 0.3)}h${r1(-u * 0.4)}Z`, '#e85a4a'),
      specks(R, 30, 0, 20, 200, 130, '#ffb050', 0.3, 1),
    ],
  );
}

/** BRG 4: a bald-headed carrion vulture hunched on a twisted dead snag over a lava field, wings half-spread. */
export function brg4() {
  const R = rng(38004);
  const body = smooth([[86, 96], [84, 80], [92, 68], [106, 64], [116, 70], [118, 84], [110, 98], [96, 100]]);
  const neck = taper([[110, 70, 7], [120, 62, 4.4], [126, 66, 3.8], [130, 74, 3.4]]);
  const head = 'M126 70L134 68L140 72L144 78L140 80L142 84L138 82L132 82L126 78Z';
  let ruff = '';
  for (let i = 0; i < 9; i++) { const a = -0.6 + (i / 8) * 2.4, x = 110 + Math.cos(a - Math.PI / 2) * 8, y = 70 + Math.sin(a - Math.PI / 2) * 6; ruff += `M${r1(x)} ${r1(y)}l${r1(Math.cos(a) * 3)} ${r1(Math.sin(a) * 4 - 2)}l${r1(Math.cos(a) * 1)} ${r1(3)}Z`; }
  const snag = taper([[96, 146, 11], [98, 124, 8], [92, 110, 6], [100, 100, 4]]) + taper([[96, 118, 5], [124, 108, 3], [140, 96, 1]]) + taper([[124, 108, 2.4], [134, 116, 0.8]]) + taper([[94, 112, 4], [70, 102, 2.4], [56, 90, 0.8]]) + taper([[70, 102, 1.8], [64, 110, 0.6]]);
  const talons = [92, 102].map((x) => `M${x} 98l-2 5 3 2M${x} 98l2 5 -1 3M${x} 98l4 3 0 3`).join('');
  return svg(
    [skyJund(), rimFilter('rim', '#ffc890', 0.4, -0.9), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('sun', 150, 60, 50, '#ffb060', 0.9),
      peaks(R, 124, 20, 40, 5, '#3a1a0a', 'opacity=".8"'),
      lava(R, 124),
      path(snag, '#1e0e06'),
      g('filter="url(#rim)"', [solid(spreadWing(96, 76, 66, 34, -1, 8)), solid(spreadWing(104, 74, 50, 30, 1, 7)), path(body, SIL), path(ruff, SIL), path(neck, SIL), path(head, SIL), stroke(talons, 1.3)]),
      path('M140 78q4 2 2 6', 'none', 'stroke="#ffc890" stroke-width=".6"'),
      eye(134, 72, 0.7, '#ff4a2a'),
      specks(R, 30, 0, 20, 200, 130, '#ffb050', 0.3, 1),
    ],
  );
}

/** BRG 5: a horned tyrant lizard roaring in a smoking jungle clearing. */
export function brg5() {
  const R = rng(38005);
  const body = smooth([[50, 88], [64, 76], [96, 72], [118, 70], [132, 74], [138, 88], [126, 100], [96, 102], [70, 98]]);
  const tail = taper([[56, 86, 14], [30, 90, 8], [6, 100, 2]]);
  const neck = taper([[126, 78, 16], [144, 62, 13]]);
  const head = reptileHead(140, 56, 1.4, 1.6);
  const teeth = 'M160 54l1 3 1 -3M166 55l1 3 1 -3M162 63l1 -3 1 3M168 64l1 -3 1 3';
  const hornsD = 'M144 48l-4 -12 8 8zM152 47l2 -12 4 11z';
  const legs = taper([[100, 96, 14], [110, 110, 8], [102, 120, 5], [110, 126, 4]]) + taper([[80, 96, 12], [70, 110, 7], [64, 120, 4.5], [56, 126, 3.6]]) + taper([[130, 84, 4], [138, 92, 2.4]]);
  return svg(
    [skyJund(), fireGrad(), rimFilter('rim', '#ffc890', 0.4, -0.9), blur('soft', 1.4), blur('smoke', 5)],
    [
      rect('url(#sky)'), pool('l', 150, 60, 60, '#ffb060', 0.7),
      jungle(R, 126, '#2a1408'), path(smooth([[-10, 70], [30, 50], [70, 66], [60, 96], [-10, 100]]), '#4a2a1a', 'opacity=".55" filter="url(#smoke)"'),
      path('M-6 126H206V146H-6Z', '#1a0a04'),
      shadow(96, 127, 80),
      g('filter="url(#rim)"', [path(legs, SIL), path(tail, SIL), path(body, SIL), path(neck, SIL), path(head, SIL), path(hornsD, SIL)]),
      path(teeth, 'none', 'stroke="#f0e8d0" stroke-width=".6"'), path(Array.from({ length: 8 }, (_, i) => `M${70 + i * 8} ${74 - (i > 1 && i < 6 ? 2 : 0)}l2 -5 2 5`).join(''), SIL),
      eye(148, 52, 1, '#ffe04a'),
      specks(R, 30, 0, 20, 200, 130, '#ffb050', 0.3, 1),
    ],
  );
}

/** BRG 6: a lava-cracked horned behemoth charging across a scorched plain. */
export function brg6() {
  const R = rng(38006);
  const body = smooth([[40, 96], [48, 72], [76, 56], [110, 54], [134, 62], [146, 80], [142, 100], [116, 108], [80, 110], [50, 106]]);
  const head = smooth([[134, 66], [154, 70], [172, 84], [178, 96], [170, 104], [152, 100], [138, 90]]);
  const hornsD = 'M168 86C176 76 178 64 174 52C184 62 184 78 176 92ZM150 72C150 60 144 50 136 46C150 48 158 58 158 72Z';
  const legs = [taper([[130, 98, 17], [144, 112, 13], [152, 122, 11]]), taper([[118, 102, 16], [114, 114, 12], [120, 124, 10]]), taper([[56, 100, 18], [46, 112, 13], [36, 120, 11]]), taper([[72, 104, 16], [80, 116, 12], [74, 126, 10]])];
  let cracks = '';
  for (let i = 0; i < 10; i++) { let x = between(R, 50, 140), y = between(R, 62, 100); cracks += `M${r1(x)} ${r1(y)}`; for (let k = 0; k < 3; k++) { x += between(R, -5, 5); y += between(R, 2, 5); cracks += `L${r1(x)} ${r1(y)}`; } }
  return svg(
    [skyJund(), fireGrad(), rimFilter('rim', '#ffc890', 0.4, -0.9), blur('soft', 1.4), blur('glow', 2), blur('dust', 3)],
    [
      rect('url(#sky)'), pool('l', 150, 60, 60, '#ffb060', 0.7),
      peaks(R, 116, 20, 40, 5, '#3a1a0a', 'opacity=".8"'),
      lava(R, 126),
      ...[[24, 118, 14], [10, 112, 10]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.5}" fill="#6a3a1a" opacity=".6" filter="url(#dust)"/>`).join(''),
      g('filter="url(#rim)"', [...legs.map((d) => path(d, SIL)), path(body, SIL), path(head, SIL), path(hornsD, SIL)]),
      path(cracks, 'none', 'stroke="#ff8a2a" stroke-width="2" filter="url(#glow)" opacity=".8"'), path(cracks, 'none', 'stroke="#ffe0a0" stroke-width=".6"'),
      eye(160, 84, 1, '#ffe04a'),
      specks(R, 30, 0, 20, 200, 130, '#ffb050', 0.3, 1),
    ],
  );
}

/** BRG 7: a red dragon roaring from a jungle cliff, smoke rising from its jaws. */
export function brg7() {
  const R = rng(38007);
  const body = taper([[64, 104, 14], [82, 86, 18], [100, 70, 14], [112, 54, 10]]);
  const head = reptileHead(108, 48, 1.2, 1.8);
  const legs = taper([[74, 100, 9], [80, 114, 6], [88, 116, 4]]) + taper([[94, 76, 7], [104, 88, 5], [112, 88, 3]]);
  const tail = taper([[66, 106, 10], [44, 114, 6], [26, 108, 3], [18, 96, 1]]);
  const W = membraneWing(88, 76, 80, 50, -1);
  const cliff = 'M40 146V118L70 112L110 118L126 146Z';
  return svg(
    [skyJund(), fireGrad(), rimFilter('rim', '#ffc890', 0.4, -0.9), blur('soft', 1.4), blur('smoke', 4)],
    [
      rect('url(#sky)'), pool('l', 150, 70, 60, '#ffb060', 0.8),
      jungle(R, 146, '#2a1408'), path(cliff, '#1e0e06'),
      g('filter="url(#rim)"', [path(W.skin, SIL), path(tail, SIL), path(body, SIL), path(legs, SIL), path(head, SIL), path('M114 42l-6 -12 10 8zM120 41l-2 -12 6 10z', SIL)]),
      stroke(W.bones, 0.6, '#ffc890', 'opacity=".55"'),
      path('M136 48C150 40 160 30 168 16C172 30 162 42 150 52Z', '#6a4a3a', 'opacity=".6" filter="url(#smoke)"'), path(flame(136, 52, 6, 12, 6), 'url(#fire)'),
      eye(118, 44, 1, '#ffe04a'),
      specks(R, 30, 0, 20, 200, 130, '#ffb050', 0.3, 1),
    ],
  );
}

/** BRG 8 and up: a colossal volcano dragon spreading its wings over an erupting peak. */
export function brg8() {
  const R = rng(38008);
  const body = taper([[100, 120, 22], [100, 90, 26], [104, 64, 18], [112, 44, 12]]);
  const head = reptileHead(108, 36, 1.5, 1.8);
  const WL = membraneWing(96, 70, 110, 52, -1), WR = membraneWing(108, 70, 110, 52, 1);
  const volcano = 'M20 146L80 96H124L184 146Z';
  return svg(
    [skyJund(), fireGrad(), rimFilter('rim', '#ffc890', 0, -1), blur('soft', 1.6)],
    [
      rect('url(#sky)'), pool('l', 100, 100, 100, '#ff6a1a', 0.6),
      path(volcano, '#1e0e06'), path(flames(R, 8, 84, 120, 98, 16, 36, 6, 12), 'url(#fire)'), path('M90 100l-10 30M110 100l14 30', 'none', 'stroke="#ff8a2a" stroke-width="2"'),
      g('filter="url(#rim)"', [path(WL.skin + WR.skin, SIL), path(body, SIL), path(head, SIL), path('M116 30l-6 -14 10 10zM124 28l-2 -14 6 12z', SIL)]),
      stroke(WL.bones + WR.bones, 0.8, '#ffc890', 'opacity=".55"'),
      eye(122, 32, 1.2, '#ffe04a'),
      ...[[30, 140], [40, 140], [170, 140]].map(([x, y]) => `<g fill="${SIL}">${biped({ x, ground: y, h: 7 }).near}</g>`).join(''),
      specks(R, 40, 0, 20, 200, 140, '#ffb050', 0.3, 1.1),
    ],
  );
}

/* ------------------------------------------------------------------ white-red-green */

/** WRG 2: a golden sun-bird crane on a branch at sunrise. */
export function wrg2() {
  const R = rng(39002);
  const body = smooth([[92, 84], [100, 74], [114, 72], [122, 78], [118, 88], [104, 92]]);
  const neck = taper([[118, 76, 6], [124, 60, 3.4], [122, 48, 3]]);
  const head = birdHead(124, 46, 0.65);
  const crest = 'M122 42l-4 -10 2 6 -2 -9 4 8 2 -7 0 9Z';
  const legs = 'M102 90l-2 14M108 90l2 14';
  const tail = tailFan(94, 84, 30, 5, 4);
  return svg(
    [skyNaya(), fireGrad(), rimFilter('rim', '#fff0c0', 0.4, -0.9), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('sun', 60, 100, 40, '#fff8e0', 0.95), circ(60, 100, 16, '#fffbe8'),
      ridge(R, 120, 4, 4, '#a8a050', 'opacity=".7"'),
      path('M-6 104Q80 98 160 106L162 110Q80 102 -6 108Z', '#2a2410'), `<g fill="#4a6a2a">${[[40, 98], [130, 102], [70, 96]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="4" ry="2" transform="rotate(-20 ${x} ${y})"/>`).join('')}</g>`,
      g('filter="url(#rim)"', [solid(spreadWing(108, 78, 50, 28, -1, 6)), path(tail, SIL), path(body, SIL), path(neck, SIL), path(head, SIL), path(crest, SIL), stroke(legs, 1.4)]),
      path(crest, 'url(#fire)', 'opacity=".85"'),
      eye(126, 44, 0.6, '#ffe080'),
      specks(R, 14, 0, 0, 200, 100, '#fff0c0', 0.3, 0.8, 0.8),
    ],
  );
}

/** WRG 3: a lynx stalking low through tall sunlit grass. */
export function wrg3() {
  const R = rng(39003);
  const body = smooth([[56, 100], [66, 90], [92, 86], [116, 86], [128, 92], [130, 102], [118, 108], [92, 108], [70, 108], [58, 106]]);
  const head = smooth([[122, 88], [130, 82], [142, 84], [148, 90], [144, 98], [132, 100], [124, 96]]);
  const ears = 'M128 84l1 -9 4 7zM136 82l3 -9 2 9z';
  const legs = [taper([[122, 102, 8], [132, 112, 5], [138, 116, 4]]), taper([[112, 104, 8], [114, 114, 5], [120, 118, 4]]), taper([[64, 102, 11], [72, 112, 6], [64, 118, 4]]), taper([[76, 104, 10], [84, 114, 5.5], [78, 118, 4]])];
  const tail = taper([[58, 98, 3], [50, 96, 2]]);
  return svg(
    [skyNaya(), rimFilter('rim', '#fff0c0', 0.4, -0.9), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('sun', 150, 70, 50, '#fff8e0', 0.9),
      ridge(R, 110, 4, 4, '#a8a050', 'opacity=".6"'),
      path('M-6 118H206V146H-6Z', '#6a6a2a'),
      g('filter="url(#rim)"', [...legs.map((d) => path(d, SIL)), path(tail, SIL), path(body, SIL), path(head, SIL), path(ears, SIL)]),
      path('M146 92l6 -1M146 94l6 1', 'none', 'stroke="#fff0c0" stroke-width=".4"'),
      eye(138, 89, 0.9, '#ffe04a'),
      grass(R, 112, 146, 90, '#4a4a1a', 8, 18),
      specks(R, 14, 0, 0, 200, 100, '#fff0c0', 0.3, 0.8, 0.8),
    ],
  );
}

/** WRG 4: an antlered druid raising a sun-staff on a sacred hill. */
export function wrg4() {
  const R = rng(39004);
  const b = biped({ x: 96, ground: 124, h: 68, build: 1.0, robe: 0.8, armL: [-0.4, 1.1, -0.6, 2.1], armR: [0.6, -0.8, 0.6, -2.2] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R;
  const ant = (s) => { let d = ''; const t = (x, y, a, len, w, n) => { const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len; d += taper([[x, y, w], [x2, y2, w * 0.5]]); if (n > 0) { t(x2, y2, a - 0.5, len * 0.7, w * 0.6, n - 1); t(x2, y2, a + 0.45, len * 0.65, w * 0.6, n - 1); } }; t(hx + s * u * 0.4, hy - u * 0.5, -Math.PI / 2 + s * 0.6, u * 0.9, 2.2, 2); return d; };
  const top = ry - 24;
  return svg(
    [skyNaya(), fireGrad(), rimFilter('rim', '#fff0c0', 0.4, -0.9), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('sun', rx, top, 40, '#fff8d0', 0.8),
      path(smooth([[-10, 146], [10, 126], [60, 120], [140, 120], [190, 126], [210, 146]]), '#4a5a2a'),
      path('M30 124V100h6v24ZM160 124V96h6v28Z', '#3a3a1e'), path('M28 100h10M158 96h10', 'none', 'stroke="#3a3a1e" stroke-width="3"'),
      g('filter="url(#rim)"', [fig(b), solid(ant(-1) + ant(1)), stroke(`M${r1(rx)} ${r1(ry + 40)}V${r1(top)}`, 2), grip(rx, ry, -90, u * 0.5, SIL, '#000')]),
      `<circle cx="${r1(rx)}" cy="${r1(top - 4)}" r="5" fill="#fff0a0" stroke="${SIL}" stroke-width="1"/>`, path(Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return `M${r1(rx + Math.cos(a) * 7)} ${r1(top - 4 + Math.sin(a) * 7)}l${r1(Math.cos(a) * 4)} ${r1(Math.sin(a) * 4)}`; }).join(''), 'none', 'stroke="#ffe080" stroke-width="1.2"'),
      eye(hx - u * 0.2, hy, u * 0.1, '#ffe080'), eye(hx + u * 0.2, hy, u * 0.1, '#ffe080', -1),
      specks(R, 14, 0, 0, 200, 100, '#fff0c0', 0.3, 0.8, 0.8),
    ],
  );
}

/** WRG 5: a long-necked behemoth browsing the treetops of a sunny jungle. */
export function wrg5() {
  const R = rng(39005);
  const body = smooth([[40, 104], [50, 84], [80, 76], [110, 78], [128, 88], [130, 104], [112, 114], [70, 116], [46, 112]]);
  const neck = taper([[118, 84, 18], [140, 56, 12], [150, 30, 8]]);
  const head = smooth([[146, 26], [156, 22], [168, 26], [166, 32], [152, 34]]);
  const tail = taper([[44, 100, 12], [20, 110, 6], [2, 124, 1.5]]);
  const legs = [taper([[112, 108, 14], [114, 136, 12]]), taper([[96, 110, 13], [94, 136, 11]]), taper([[56, 106, 15], [54, 136, 12]]), taper([[70, 110, 13], [72, 136, 11]])];
  return svg(
    [skyNaya(), rimFilter('rim', '#fff0c0', 0.4, -0.9), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('sun', 60, 40, 60, '#fff8e0', 0.9),
      jungle(R, 136, '#3a5a2a'), g('', [oak(R, 176, 136, 80, '#2a4a1e')]),
      path('M-6 136H206V146H-6Z', '#4a5a2a'),
      shadow(84, 137, 90),
      g('filter="url(#rim)"', [...legs.map((d) => path(d, SIL)), path(tail, SIL), path(body, SIL), path(neck, SIL), path(head, SIL)]),
      eye(160, 26, 0.9, '#ffe04a'),
      path('M168 28l8 4M170 30l6 6', 'none', 'stroke="#3a5a2a" stroke-width="1.4"'),
      specks(R, 14, 0, 0, 200, 100, '#fff0c0', 0.3, 0.8, 0.8),
    ],
  );
}

/** WRG 6: a giant silverback ape beating its chest on a jungle ridge. */
export function wrg6() {
  const R = rng(39006);
  const b = biped({ x: 100, ground: 134, h: 96, build: 1.8, stance: 1.2, armL: [-0.8, 1.0, -1.6, 0.6], armR: [-0.8, 1.0, -1.6, 0.6] });
  const u = b.unit, [hx, hy] = b.head;
  const head = smooth([[hx - u * 0.7, hy + u * 0.6], [hx - u * 0.8, hy - u * 0.3], [hx - u * 0.3, hy - u * 1.0], [hx + u * 0.3, hy - u * 1.0], [hx + u * 0.8, hy - u * 0.3], [hx + u * 0.7, hy + u * 0.6], [hx, hy + u * 1.0]]);
  const hump = smooth([[hx - u * 1.6, b.shoulderY + u * 0.3], [hx - u * 1.2, b.shoulderY - u * 1.0], [hx + u * 1.2, b.shoulderY - u * 1.0], [hx + u * 1.6, b.shoulderY + u * 0.3]]);
  const mouth = `M${r1(hx - u * 0.35)} ${r1(hy + u * 0.35)}h${r1(u * 0.7)}l${r1(-u * 0.1)} ${r1(u * 0.35)}h${r1(-u * 0.5)}Z`;
  return svg(
    [skyNaya(), rimFilter('rim', '#fff0c0', 0, -1), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('sun', 100, 60, 80, '#fff8e0', 0.8),
      jungle(R, 138, '#3a5a2a'),
      path(smooth([[-10, 146], [10, 136], [80, 132], [140, 134], [210, 138], [210, 146]]), '#3a4a1e'),
      g('filter="url(#rim)"', [noHead(b), path(head + hump, SIL)]),
      path(mouth, '#e85a4a'), path(`M${r1(hx - u * 0.6)} ${r1(b.shoulderY + u * 1.2)}l4 -3M${r1(hx + u * 0.6)} ${r1(b.shoulderY + u * 1.2)}l-4 -3`, 'none', 'stroke="#fff0c0" stroke-width="1" opacity=".8"'),
      eye(hx - u * 0.25, hy - u * 0.1, u * 0.11, '#ffe04a'), eye(hx + u * 0.25, hy - u * 0.1, u * 0.11, '#ffe04a', -1),
      specks(R, 14, 0, 0, 200, 100, '#fff0c0', 0.3, 0.8, 0.8),
    ],
  );
}

/** WRG 7: a great sun-lion with a mane of fire roaring skyward from a tall rock outcrop over a drop. */
export function wrg7() {
  const R = rng(39007);
  const body = smooth([[40, 82], [48, 70], [70, 66], [96, 64], [114, 58], [126, 62], [134, 76], [128, 90], [100, 92], [64, 92], [44, 90]]);
  const legs = [taper([[124, 84, 13], [128, 98, 9], [126, 102, 8], [130, 112, 7]]), taper([[112, 86, 12], [108, 100, 8], [112, 112, 7]]), taper([[48, 84, 17], [60, 98, 9], [50, 106, 6], [52, 112, 6]]), taper([[62, 86, 15], [72, 98, 8], [66, 106, 6], [70, 112, 5.6]])];
  const paws = [[132, 114], [114, 114], [54, 114], [72, 114]].map(([x, y]) => `M${x - 6} ${y}q6 -5 12 0z`).join('');
  const hx = 140, hy = 46;
  const head = `M${hx - 10} ${hy + 8}L${hx - 10} ${hy - 4}L${hx - 2} ${hy - 12}L${hx + 6} ${hy - 16}L${hx + 14} ${hy - 26}L${hx + 20} ${hy - 22}L${hx + 16} ${hy - 12}L${hx + 26} ${hy - 4}L${hx + 22} ${hy + 2}L${hx + 12} ${hy + 6}L${hx + 2} ${hy + 14}Z`;
  const ear = `M${hx - 4} ${hy - 10}a3.4 3.4 0 1 1 6 -3Z`;
  const tail = taper([[42, 80, 3.4], [26, 88, 2.2], [20, 100, 1.6]]) + 'M20 101a3 3.5 0 1 0 .01 0';
  let mane = '';
  for (let i = 0; i < 18; i++) { const a = Math.PI * 0.35 + (i / 17) * Math.PI * 1.75, r = 22; const x = hx + 2 + Math.cos(a) * r, y = hy + 4 + Math.sin(a) * r; mane += `<path d="${flame(0, 0, 10, 22, 0)}" transform="translate(${r1(x)} ${r1(y)}) rotate(${r1((a * 180) / Math.PI + 90)})" fill="url(#fire)"/>`; }
  const rock = 'M10 146L18 120L30 112L150 110L166 116L170 146ZM150 110L170 116L176 146H206V146Z';
  return svg(
    [skyNaya(), fireGrad(), rimFilter('rim', '#fff0c0', 0.4, -0.9), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('sun', 160, 40, 70, '#fff0b0', 0.9),
      ridge(R, 132, 3, 4, '#a8a050', 'opacity=".7"'),
      path(rock, '#4a3a1a'), path('M150 110L172 146', 'none', 'stroke="#2a2010" stroke-width="1.4"'),
      mane,
      g('filter="url(#rim)"', [...legs.map((d) => path(d, SIL)), path(paws, SIL), path(tail, SIL), path(body, SIL), path(`M${hx - 20} ${hy + 4}a22 21 0 1 0 44 0a22 21 0 1 0 -44 0`, SIL), path(head + ear, SIL)]),
      path(`M${hx + 14} ${hy - 22}l3 4M${hx + 19} ${hy - 18}l-2 3M${hx + 22} ${hy - 4}l-2 3M${hx + 17} ${hy - 4}l2 3`, 'none', 'stroke="#ffffff" stroke-width=".7"'), path(`M${hx + 16} ${hy - 12}l6 -2`, 'none', 'stroke="#e85a4a" stroke-width="1.4"'),
      eye(hx + 4, hy - 8, 1, '#ffe04a'),
      specks(R, 20, 0, 0, 200, 110, '#ffd090', 0.3, 0.8, 0.8),
    ],
  );
}

/** WRG 8 and up: a colossal jungle titan with a sun halo, lifting a boulder over the treetops. */
export function wrg8() {
  const R = rng(39008);
  const b = biped({ x: 100, ground: 150, h: 106, build: 1.6, stance: 1.2, armL: [0.6, -1.0, 0.2, -2.6], armR: [0.6, -1.0, 0.2, -2.6] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const boulder = smooth([[lx - 4, ly - 2], [lx - 6, ly - 16], [(lx + rx) / 2, ly - 26], [rx + 6, ry - 16], [rx + 4, ry - 2]]);
  const vines = Array.from({ length: 6 }, (_, i) => `M${r1(hx - u * 1.2 + i * u * 0.5)} ${r1(b.shoulderY)}q2 ${r1(u * 1.5)} -1 ${r1(u * 3)}`).join('');
  return svg(
    [skyNaya(), rimFilter('rim', '#fff0c0', 0, -1), blur('soft', 1.6)],
    [
      rect('url(#sky)'), pool('sun', hx, hy, 40, '#fff8d0', 0.95), `<circle cx="${r1(hx)}" cy="${r1(hy)}" r="${r1(u * 1.6)}" fill="none" stroke="#fff0a0" stroke-width="2"/>`,
      g('filter="url(#rim)"', [fig(b), path(boulder, SIL)]),
      stroke(vines, 1.2, '#6a8a3a', 'opacity=".9"'),
      eye(hx - u * 0.22, hy, u * 0.1, '#ffe080'), eye(hx + u * 0.22, hy, u * 0.1, '#ffe080', -1),
      g('', Array.from({ length: 30 }, (_, i) => path(`M${i * 7 + between(R, -2, 2)} 146a${r1(between(R, 6, 10))} ${r1(between(R, 6, 10))} 0 1 1 8 0Z`, '#2a4a1e'))),
      ...[[20, 140], [176, 140]].map(([x, y]) => `<g fill="${SIL}">${biped({ x, ground: y, h: 7 }).near}</g>`).join(''),
      specks(R, 14, 0, 0, 200, 100, '#fff0c0', 0.3, 0.8, 0.8),
    ],
  );
}
