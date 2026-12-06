// Tokens, part 4: green creature tokens. One clear creature per picture, a dark rim-lit silhouette in a lit forest or plain.
import { svg, lin, blur, rect, path, g, circ, rng, between, r1, ridge, specks, smooth, rimFilter, solid, eye, oak, pine, grass, fern } from './kit.mjs';
import { taper } from './anatomy.mjs';
import { pool, stroke, fig } from './spellkit.mjs';
import { cloud } from './pairs1.mjs';
import { fireGrad } from './pairs2.mjs';
import { hero, shaft, cape } from './pw5.mjs';
import { horseRider } from './horse.mjs';

const SIL = '#0b0a0c';
const defs = (sky, rim, extra = []) => [lin('sky', sky), fireGrad(), rimFilter('rim', rim, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), lin('shaft', [[0, '#fff8c0', 0.5], [1, '#fff8c0', 0]]), ...extra];
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
const G_SKY = [[0, '#0e2a18'], [0.55, '#3a7a3a'], [1, '#c8e08a']];
const P_SKY = [[0, '#f0b060'], [0.5, '#f8e0a0'], [1, '#d8e0a0']];
const forest = (R) => g('opacity=".55"', [pine(14, 110, 64, '#1a4018'), pine(36, 104, 46, '#1a4018'), pine(186, 110, 66, '#1a4018'), pine(164, 104, 48, '#1a4018')]) + path('M70 -2h14l28 148h-20Z', 'url(#shaft)');
const at = (x, y, s, d, flip = false) => `<g transform="translate(${x} ${y}) scale(${flip ? -s : s} ${s})">${solid(d)}</g>`;

/** The wolf shape facing right, feet on y = 20. */
const WOLF = smooth([[-28, 0], [-24, -9], [-8, -12], [6, -12], [16, -6], [12, 4], [-10, 6], [-24, 5]]) + taper([[10, -8, 9], [20, -14, 7]]) + 'M16 -20L24 -22L32 -18L38 -15L32 -11L38 -9L28 -7L18 -11Z' + 'M18 -20l1 -8 5 6ZM22 -21l3 -7 3 6Z' + taper([[10, 0, 6], [18, 4, 4.4], [26, 4, 3.4], [32, 6, 2.6]]) + taper([[6, 2, 6], [12, 10, 4.4], [12, 18, 3.4], [16, 20, 2.6]]) + taper([[-20, 2, 7], [-26, 10, 5], [-22, 18, 3.6], [-26, 20, 2.6]]) + taper([[-16, 4, 7], [-26, 8, 5], [-36, 8, 3.6], [-42, 10, 2.6]]) + smooth([[-24, -4], [-36, -12], [-50, -8], [-42, 0], [-28, 2]]);
/** A big bear facing right, feet on y = 22. */
const BEAR = smooth([[-24, 4], [-24, -11], [-10, -19], [6, -20], [16, -15], [19, -2], [12, 8], [-18, 8]]) +
  smooth([[12, -12], [15, -20], [21, -24], [28, -22], [32, -17], [37, -15], [40, -12, 0], [37, -9], [29, -7], [16, -4]]) + 'M18 -23a3.8 3.8 0 1 0 .01 0ZM25 -24a3.4 3.4 0 1 0 .01 0Z' +
  [[15, 2, 16], [5, 4, 5], [-7, 4, -7], [-17, 2, -18]].map(([x0, y0, x1], k) => taper([[x0, y0, 8.4], [(x0 + x1) / 2, 12, 6.2], [x1, 20, 5.6]]) + `M${x1 - 3} 18h7q2.4 0 2.4 4h-9.4Z`).join('');
/** A four-legged heavy beast body (elephant, rhino, ox) facing right, feet on y = 20: body, legs; heads are added per animal. */
const heavy = (len = 1, leg = 1) => smooth([[-26 * len, 2], [-28 * len, -10], [-18 * len, -20], [4, -22], [20 * len, -16], [24 * len, -4], [20 * len, 6], [-20 * len, 6]]) + [[-20 * len], [-10 * len], [8 * len], [18 * len]].map(([x]) => taper([[x, 2, 7 * leg], [x, 12, 6 * leg], [x, 20, 6 * leg]]) + `M${r1(x - 4 * leg)} 18h${r1(8 * leg)}v2h${r1(-8 * leg)}Z`).join('');

/** A jointed leg from the body (x, top) down to the ground at y, bending forward or back (bend > 0 bends the knee forward); hoof = cloven hoof, else a paw. */
const leg = (x, top, y, w, bend, step = 0, hoof = true) => { const fx = x + step; return taper([[x, top - 8, w * 1.5], [x + bend * 0.4, top + 2, w * 1.0], [x + bend, top + (y - top) * 0.5, w * 0.62], [fx, y - 2, w * 0.5]]) + (hoof ? `M${r1(fx - w * 0.32)} ${r1(y - 3)}h${r1(w * 0.64)}l${r1(w * 0.22)} 3h${r1(-w * 1.08)}Z` : `M${r1(fx - w * 0.4)} ${r1(y)}a${r1(w * 0.62)} 2.4 0 0 1 ${r1(w * 1.24)} 0Z`); };
/** A heavy four-legged body facing right, feet on y = 20, legs in a walking stride: elephants, rhinos, oxen, beasts. */
const quad = (len = 1, leg2 = 1, hoof = true) => smooth([[-26 * len, 2], [-28 * len, -10], [-18 * len, -20], [4, -22], [20 * len, -16], [24 * len, -4], [20 * len, 6], [-20 * len, 6]])
  + leg(-20 * len, -2, 20, 9 * leg2, -3, -5, hoof) + leg(-12 * len, 0, 20, 8 * leg2, 3, 4, hoof) + leg(10 * len, 0, 20, 8 * leg2, -2, -3, hoof) + leg(18 * len, -2, 20, 9 * leg2, 4, 6, hoof);

/** Saproling token: a small round fungus creature with a mushroom cap and stubby legs standing on a mossy log in the forest gloom, spores drifting. */
export function ksaproling() {
  const R = rng(97001);
  const sap = smooth([[-8, 0], [-10, -10], [-6, -18], [6, -18], [10, -10], [8, 0]]) + 'M-16 -16Q0 -34 16 -16Q0 -20 -16 -16Z' + taper([[-5, -2, 3], [-6, 6, 2.4]]) + taper([[5, -2, 3], [6, 6, 2.4]]) + taper([[-9, -10, 2], [-14, -4, 1.4]]) + taper([[9, -10, 2], [14, -6, 1.4]]);
  return svg(defs(G_SKY, '#d8ffa0'), [
    rect('url(#sky)'), forest(R), pool('spore', 100, 80, 40, '#c8ff80', 0.5),
    g('filter="url(#rim)"', [path('M30 124Q60 108 100 110Q140 108 170 124Z', SIL), at(100, 106, 2, sap), ground(124, SIL)]),
    circ(96, 82, 1.4, '#e8ff80'), circ(104, 82, 1.4, '#e8ff80'),
    ...[[90, 64], [100, 60], [110, 64]].map(([x, y]) => circ(x, y, 1.6, '#d8c070')),
    specks(R, 40, 40, 30, 160, 110, '#d8ff90', 0.3, 1, 0.9),
  ]);
}

/** Beast token: a great horned, shaggy beast pawing the ground at the edge of a wild forest, breath steaming from its nostrils. */
export function kbeast() {
  const R = rng(97002);
  const head = taper([[14, -12, 14], [28, -4, 10]]) + smooth([[28, -10], [38, -12], [48, -6], [54, 2], [52, 8], [42, 8], [30, 4]]) + taper([[36, -10, 3.4], [32, -20, 2.4], [38, -28, 1]]) + taper([[40, -10, 3.4], [44, -20, 2.4], [52, -24, 1]]);
  const mane = Array.from({ length: 8 }, (_, i) => `M${-16 + i * 5} -20l-2 -6l4 4Z`).join('');
  return svg(defs(G_SKY, '#d8ffa0'), [
    rect('url(#sky)'), forest(R),
    g('filter="url(#rim)"', [at(96, 90, 1.7, quad(1.1, 1.2) + head + mane + taper([[-28, -6, 3], [-38, 2, 2], [-40, 10, 1]])), ground(124, SIL), grass(R, 120, 130, 40, SIL, 4, 10)]),
    eye(166, 81, 1.2, '#ffd040'),
    path(cloud(192, 96, 6) + cloud(198, 90, 5), '#ffffff', 'opacity=".85" filter="url(#soft)"'),
    specks(R, 20, 20, 20, 180, 120, '#e8ffb0', 0.3, 1, 0.7),
  ]);
}

/** Wolf token: a big grey wolf loping through a moonlit pine forest, heavy chest, long legs and a lean tail, ears up and muzzle forward. */
export function kwolf() {
  const R = rng(97003);
  const wolf = smooth([[-28, -4], [-24, -14], [-6, -16], [8, -18], [18, -14], [20, -2], [10, 4], [-8, 2], [-24, 2]]) + smooth([[14, -16], [20, -24], [28, -24], [36, -20], [46, -18], [46, -14], [34, -12], [22, -8]]) + 'M20 -22l2 -9 5 7ZM25 -23l4 -8 3 8Z'
    + taper([[14, -6, 7], [22, 2, 4.4], [30, 6, 3], [36, 6, 2.6]]) + taper([[8, -4, 7], [8, 6, 4.4], [4, 14, 3], [8, 16, 2.6]]) + taper([[-20, -6, 9], [-16, 4, 5.4], [-24, 10, 3.4], [-22, 18, 2.6]]) + taper([[-24, -6, 9], [-32, 2, 5.4], [-42, 6, 3.4], [-48, 10, 2.6]])
    + taper([[-26, -10, 4], [-38, -10, 3], [-48, -6, 1]]);
  return svg(defs([[0, '#0a1424'], [0.55, '#2a4a5a'], [1, '#6a8a7a']], '#d8f0ff'), [
    rect('url(#sky)'), circ(150, 30, 12, '#eef6ff', 'filter="url(#soft)"'), pool('moon', 150, 30, 36, '#eef6ff', 0.5),
    g('opacity=".6"', [pine(20, 112, 60, '#14283a'), pine(44, 108, 44, '#14283a'), pine(176, 112, 60, '#14283a')]),
    g('filter="url(#rim)"', [at(98, 84, 1.8, wolf), ground(124, SIL)]),
    eye(162, 50, 1.2, '#ffe080'),
    specks(R, 24, 0, 0, 200, 60, '#ffffff', 0.2, 0.7, 0.6),
  ]);
}

/** Elf token: a slender elf with long pointed ears drawing a longbow on a mossy branch high in a sunlit forest. */
export function kelf() {
  const R = rng(97004);
  const b = hero(94, 118, 76, { build: 0.85, stance: 1.0, armL: [1.0, -0.2, 2.1, -0.3], armR: [-0.6, -0.1, -0.2, -0.2] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L;
  const ears = [-1, 1].map((d) => `M${r1(hx + d * u * 0.35)} ${r1(hy - u * 0.1)}L${r1(hx + d * u * 1.2)} ${r1(hy - u * 0.7)}L${r1(hx + d * u * 0.45)} ${r1(hy + u * 0.2)}Z`).join('');
  const bow = stroke(`M${r1(lx - 2)} ${r1(ly - 26)}Q${r1(lx - 12)} ${r1(ly)} ${r1(lx - 2)} ${r1(ly + 26)}`, 2) + stroke(`M${r1(lx - 2)} ${r1(ly - 26)}L${r1(b.hands.R[0])} ${r1(b.hands.R[1])}L${r1(lx - 2)} ${r1(ly + 26)}`, 0.5);
  return svg(defs(G_SKY, '#e8ffb0'), [
    rect('url(#sky)'), forest(R),
    g('filter="url(#rim)"', [path('M-6 118H160Q170 118 174 124L-6 126Z', SIL), fig(b), path(ears, SIL), path(cape(b, 1, 0.6, 0.3), SIL), bow, stroke(`M${r1(b.hands.R[0])} ${r1(b.hands.R[1])}L${r1(lx - 18)} ${r1(ly)}`, 0.9), path(`M${r1(lx - 18)} ${r1(ly - 2)}l-5 2l5 2Z`, SIL)]),
    path(`M${r1(lx - 23)} ${r1(ly)}h4`, 'none', 'stroke="#e8ff80" stroke-width="1"'),
    specks(R, 30, 20, 20, 180, 120, '#e8ffb0', 0.3, 1, 0.8),
  ]);
}

/** Insect token: a giant beetle with a gleaming horned carapace standing on six jointed legs on a broad leaf on the forest floor. */
export function kinsect() {
  const R = rng(97005);
  const legs = [-12, 0, 12].map((x, i) => taper([[x - 1, -4, 3.4], [x - 12 + i * 2, -10, 2.6], [x - 16 + i * 4, 2, 1.8], [x - 20 + i * 5, 12, 1]]) + taper([[x + 1, -4, 3.4], [x + 10 + i * 3, -10, 2.6], [x + 14 + i * 4, 2, 1.8], [x + 18 + i * 4, 12, 1]])).join('');
  const bug = smooth([[-24, -4], [-20, -18], [0, -24], [18, -20], [24, -8], [18, 2], [-18, 2]]) + smooth([[22, -12], [30, -16], [36, -12], [34, -4], [24, -4]]) + taper([[30, -12, 7], [38, -20, 5], [38, -30, 2.4], [34, -34, 0.8]]) + legs;
  return svg(defs(G_SKY, '#e8ffb0'), [
    rect('url(#sky)'), forest(R),
    path('M14 126Q100 92 190 118Q100 140 14 126Z', '#3a8a2a'), stroke('M24 124Q100 108 180 118', 1, '#6aba4a'),
    g('filter="url(#rim)"', [at(100, 104, 1.8, bug)]),
    stroke('M64 86Q100 70 136 86', 1.2, '#a8ff70', 'opacity=".7"'), stroke('M160 82l6 -10', 1.6, '#e8ffd0', 'opacity=".7"'), circ(158, 86, 1.6, '#ffd040'),
    specks(R, 20, 20, 20, 180, 120, '#e8ffb0', 0.3, 1, 0.7),
  ]);
}

/** Elephant token: a great elephant with long tusks and a raised trunk trumpeting on a golden savanna at sunset. */
export function kelephant() {
  const R = rng(97006);
  const head = smooth([[16, -20], [30, -22], [36, -12], [34, 0], [26, 2], [20, -6]]) + taper([[34, -8, 5], [40, -20, 3.6], [44, -34, 2.4], [40, -40, 1.2]]) + smooth([[14, -18], [8, -14], [10, -2], [18, -4]]);
  return svg(defs(P_SKY, '#fff0c0'), [
    rect('url(#sky)'), circ(150, 80, 14, '#fff0c0', 'filter="url(#soft)"'), pool('sun', 150, 80, 40, '#fff0c0', 0.7),
    ridge(R, 104, 2, 5, '#c8a060'),
    g('filter="url(#rim)"', [at(96, 86, 1.7, quad(1.15, 1.4) + head + taper([[-28, -8, 2], [-34, 0, 1.2]])), ground(124, SIL), grass(R, 120, 130, 40, SIL, 4, 10)]),
    path('M152 84q10 2 14 -6', 'none', 'stroke="#f4ecd8" stroke-width="2.6" stroke-linecap="round"'),
    specks(R, 16, 20, 20, 180, 110, '#fff0c0', 0.3, 0.9, 0.6),
  ]);
}

/** Plant token: a living plant creature, a coiled vine with broad leaves and a toothy flower head rising from the forest floor. */
export function kplant() {
  const R = rng(97007);
  const leaf = (x, y, a, l) => { const c = Math.cos(a), s = Math.sin(a); return `M${x} ${y}Q${r1(x + c * l * 0.5 - s * l * 0.3)} ${r1(y + s * l * 0.5 + c * l * 0.3)} ${r1(x + c * l)} ${r1(y + s * l)}Q${r1(x + c * l * 0.5 + s * l * 0.3)} ${r1(y + s * l * 0.5 - c * l * 0.3)} ${x} ${y}Z`; };
  return svg(defs(G_SKY, '#e8ffb0'), [
    rect('url(#sky)'), forest(R),
    g('filter="url(#rim)"', [
      solid(taper([[100, 124, 6], [94, 104, 5], [104, 84, 4], [96, 64, 3.4]])),
      path(leaf(96, 110, Math.PI + 0.4, 30) + leaf(100, 96, -0.3, 30) + leaf(98, 80, Math.PI + 0.2, 24), SIL),
      path(smooth([[86, 56], [92, 44], [104, 42], [112, 50], [108, 62], [96, 66]]), SIL),
      ground(124, SIL),
    ]),
    path('M92 54Q100 50 108 54Q100 58 92 54Z', '#ff5a6a'), stroke('M94 54l1 -2M98 53l1 -2M102 53l1 -2M106 54l1 -2', 0.8, '#ffffff'),
    specks(R, 24, 20, 20, 180, 120, '#e8ffb0', 0.3, 1, 0.7),
  ]);
}

/** Squirrel token: a squirrel with a big curled bushy tail sitting up on a branch, an acorn held in its paws, autumn leaves drifting. */
export function ksquirrel() {
  const R = rng(97008);
  const sq = smooth([[-6, 0], [-8, -10], [-4, -18], [2, -20], [6, -14], [6, 0]]) + smooth([[0, -18], [4, -24], [10, -22], [12, -18], [6, -14]]) + 'M4 -22l-1 -5l3 3Z' + smooth([[-6, -2], [-16, 0], [-22, -10], [-20, -24], [-12, -30], [-6, -24], [-12, -18], [-12, -8]]);
  return svg(defs([[0, '#5a2a10'], [0.55, '#c8702a'], [1, '#f8d080']], '#ffe0a0'), [
    rect('url(#sky)'),
    g('filter="url(#rim)"', [path('M-6 104Q60 98 110 102Q160 98 206 92V98Q160 104 110 108Q60 104 -6 110Z', SIL), at(110, 102, 2.2, sq)]),
    circ(122, 76, 2.4, '#8a5a2a'), path('M120 73h4v-2h-4Z', '#5a3a14'), eye(127, 54, 1, '#ffe080'),
    ...Array.from({ length: 10 }, () => { const x = between(R, 10, 190), y = between(R, 10, 130); return path(`M${r1(x)} ${r1(y)}q3 -3 6 0q-3 3 -6 0Z`, ['#e8602a', '#f0a030', '#c03a1a'][Math.floor(between(R, 0, 3))]); }),
    specks(R, 12, 20, 20, 180, 120, '#ffe0a0', 0.3, 0.9, 0.6),
  ]);
}

/** Snake token: a great serpent coiled on a jungle rock, head raised, tongue flickering, its scales catching the green light. */
export function ksnake() {
  const R = rng(97009);
  return svg(defs(G_SKY, '#e8ffb0'), [
    rect('url(#sky)'), forest(R),
    g('filter="url(#rim)"', [
      path('M50 128Q70 108 100 110Q130 108 150 128Z', SIL),
      path(`<ellipse/>`.replace('<ellipse/>', ''), SIL),
      solid(taper([[60, 112, 4], [80, 104, 9], [120, 106, 9], [136, 114, 7], [120, 120, 6], [80, 118, 6], [72, 110, 6], [96, 96, 7], [110, 74, 6], [104, 56, 5]])),
      path(smooth([[98, 58], [104, 48], [114, 50], [118, 56], [110, 60]]), SIL),
    ]),
    stroke('M118 56l6 1l2 -2M124 57l2 2', 0.6, '#ff4040'), circ(110, 53, 1.2, '#ffd040'),
    specks(R, 24, 20, 20, 180, 120, '#e8ffb0', 0.3, 1, 0.7),
  ]);
}

/** Bear token: a big brown bear walking along a river's edge in the forest, head low and alert, thick legs and broad paws. */
export function kbear() {
  const R = rng(97010);
  const bear = smooth([[-28, 2], [-30, -12], [-20, -20], [-4, -22], [8, -28], [16, -24], [22, -10], [16, 4], [-22, 4]]) + smooth([[16, -16], [22, -22], [32, -20], [38, -14], [44, -10], [42, -6], [32, -4], [20, -4]]) + 'M19 -21a3.4 3.4 0 1 0 6.8 0a3.4 3.4 0 1 0 -6.8 0Z'
    + leg(-22, -2, 20, 10, -3, -4, false) + leg(-12, 0, 20, 9, 3, 4, false) + leg(6, 0, 20, 9, -2, -3, false) + leg(14, -2, 20, 10, 4, 6, false);
  return svg(defs(G_SKY, '#e8ffb0'), [
    rect('url(#sky)'), forest(R),
    path('M-6 110Q60 104 120 112T206 106V146H-6Z', '#2a6a8a'), stroke('M10 120q14 -3 28 0M120 126q16 -3 32 0M60 134q14 -3 28 0', 1, '#ffffff', 'opacity=".6"'),
    g('filter="url(#rim)"', [path('M-6 112Q40 104 90 108L150 112Q100 116 -6 120Z', SIL), at(96, 72, 1.8, bear)]),
    eye(158, 64, 1, '#ffd040'),
    specks(R, 20, 20, 20, 180, 120, '#e8ffb0', 0.3, 1, 0.7),
  ]);
}

/** Wurm token: a colossal wurm bursting up out of the earth in a spray of soil and roots, its ringed body arching over the trees. */
export function kwurm() {
  const R = rng(97011);
  return svg(defs([[0, '#2a3a1a'], [0.55, '#6a8a3a'], [1, '#d8c880']], '#f0ffb0'), [
    rect('url(#sky)'),
    g('opacity=".7"', [pine(20, 120, 40, '#1e3a18'), pine(40, 122, 30, '#1e3a18'), pine(170, 120, 40, '#1e3a18'), pine(186, 122, 30, '#1e3a18')]),
    g('filter="url(#rim)"', [solid(taper([[60, 132, 22], [60, 90, 20], [80, 40, 18], [120, 28, 16], [146, 50, 14], [150, 80, 12]])), path(smooth([[140, 78], [148, 72], [160, 80], [158, 94], [146, 94]]), SIL), ground(130, SIL)]),
    path('M146 88Q154 84 160 90Q154 96 146 94Z', '#2a0a0a'), stroke('M148 88l1 3M152 87l1 3M156 88l0 3', 0.8, '#f0e8d0'),
    stroke('M48 100h24M52 80h26M66 52h24M98 32h22M128 38h20M138 60h18', 1, '#8aa060', 'opacity=".5"'),
    ...Array.from({ length: 16 }, () => circ(between(R, 30, 100), between(R, 110, 132), between(R, 1, 3), '#3a2a18')),
    specks(R, 20, 20, 20, 180, 120, '#f0ffb0', 0.3, 1, 0.7),
  ]);
}

/** Hydra token: a many-headed hydra rising from a swamp, five snake necks writhing, jaws open. */
export function khydra() {
  const R = rng(97012);
  const neck = (x0, x1, y1, w) => taper([[100 + x0, 110, w], [100 + (x0 + x1) / 2 + 6, 80, w * 0.8], [100 + x1, y1, w * 0.6]]) + smooth([[100 + x1 - 5, y1 + 1], [100 + x1 - 2, y1 - 6], [100 + x1 + 8, y1 - 5], [100 + x1 + 12, y1], [100 + x1 + 3, y1 + 4]]);
  return svg(defs([[0, '#0e2418'], [0.55, '#2a5a3a'], [1, '#6a8a5a']], '#c8ffb0'), [
    rect('url(#sky)'),
    g('filter="url(#rim)"', [solid(neck(-16, -50, 50, 9) + neck(-8, -24, 30, 9) + neck(0, 4, 22, 10) + neck(8, 30, 34, 9) + neck(16, 52, 56, 9)), path(smooth([[60, 124], [66, 104], [100, 98], [134, 104], [140, 124]]), SIL)]),
    path('M-6 118Q60 112 120 120T206 114V146H-6Z', '#1a3a2a', 'opacity=".9"'),
    ...[[-50, 50], [-24, 30], [4, 22], [30, 34], [52, 56]].map(([x, y]) => circ(100 + x + 4, y - 2, 1, '#ffe040')),
    specks(R, 24, 20, 20, 180, 120, '#c8ffb0', 0.3, 1, 0.7),
  ]);
}

/** Dinosaur token: a great horned dinosaur with a wide bony frill, head lowered to charge, legs in stride across a fern jungle. */
export function kdinosaur() {
  const R = rng(97013);
  const head = smooth([[18, -6], [30, -6], [44, 2], [50, 10], [40, 12], [24, 6]]) + smooth([[24, 2], [12, -10], [10, -24], [18, -32], [30, -30], [38, -18], [34, -4]]) + taper([[40, 2, 2.4], [50, -4, 1.4], [58, -6, 0.5]]) + taper([[32, -2, 2.2], [42, -10, 1.3], [50, -12, 0.5]]) + taper([[44, 8, 1.6], [48, 4, 0.5]]);
  return svg(defs([[0, '#1a3018'], [0.55, '#5a7a2a'], [1, '#e8c070']], '#f0ffb0'), [
    rect('url(#sky)'), circ(40, 40, 12, '#fff0c0', 'filter="url(#soft)"'),
    g('filter="url(#rim)"', [at(90, 86, 1.8, quad(1.05, 1.25, false) + head + taper([[-28, -6, 4], [-40, -2, 2.4], [-48, 0, 0.8]])), fern(10, 140, 46, -1.2, 0.02, SIL, 12), fern(190, 140, 46, -1.95, -0.02, SIL, 12), ground(124, SIL)]),
    eye(150, 88, 1, '#ffd040'),
    specks(R, 16, 20, 20, 180, 120, '#f0ffb0', 0.3, 0.9, 0.6),
  ]);
}

/** Ape token: a huge silverback ape knuckle-walking through a steamy jungle: a high hunched back, long thick arms planted on curled knuckles, short bowed hind legs and a heavy-browed head with a crested crown, broad leaves and hanging vines around it. */
export function kape() {
  const R = rng(97014);
  const ape = smooth([[-26, -12], [-24, -22], [-10, -32], [6, -40], [20, -36], [22, -26], [14, -18], [0, -16], [-16, -10]])
    + smooth([[18, -30], [24, -42], [30, -40], [38, -32], [41, -24], [39, -17], [31, -14], [22, -18]]) + 'M27 -31h15l-1 4h-14Z'
    + taper([[18, -32, 11], [26, -14, 8], [29, 2, 7]]) + 'M24 0q6 -3 12 0q2 3 1 7h-14q-1 -4 1 -7Z' + taper([[6, -32, 10], [9, -14, 7.6], [12, 2, 6.4]]) + 'M7 0q5 -3 10 0q2 3 1 7h-12q-1 -4 1 -7Z'
    + taper([[-16, -12, 10], [-26, -4, 7], [-24, 6, 5.4]]) + 'M-31 4q6 -2 11 0v3h-12Z' + taper([[-10, -12, 9], [-2, -4, 6.4], [-6, 6, 5]]) + 'M-12 4q6 -2 10 0v3h-11Z';
  const leaf = (x, y, a, L) => `<path d="M0 0Q${L * 0.5} ${-L * 0.3} ${L} 0Q${L * 0.5} ${L * 0.3} 0 0Z" fill="#1a4a1c" transform="translate(${x} ${y}) rotate(${a})"/>`;
  return svg(defs([[0, '#0e2a14'], [0.55, '#3a6a2a'], [1, '#b8c870']], '#e8ffb0'), [
    rect('url(#sky)'), path('M70 -2h14l28 148h-20Z', 'url(#shaft)'),
    g('opacity=".75"', [path('M18 122Q14 70 30 30M182 122Q188 70 172 30', 'none', 'stroke="#1a4a1c" stroke-width="4"'), ...[[30, 30, -150, 30], [30, 30, -100, 26], [30, 30, -30, 30], [30, 30, 20, 24], [172, 30, -150, 26], [172, 30, -80, 28], [172, 30, -30, 30], [172, 30, 160, 24]].map(([x, y, a, L]) => leaf(x, y, a, L))]),
    stroke('M60 -2q4 30 -2 56M140 -2q-4 24 2 44M150 -2q2 18 -2 30', 1, '#1a4a1c'),
    g('filter="url(#rim)"', [at(96, 110, 1.6, ape), ...[[4, 128, -60, 34], [10, 130, -30, 30], [196, 128, -120, 34], [190, 130, -150, 30], [40, 130, -80, 20], [164, 130, -100, 22]].map(([x, y, a, L]) => leaf(x, y, a, L).replace('#1a4a1c', SIL)), ground(122, SIL)]),
    circ(150, 64, 1.2, '#ffd040'),
    specks(R, 20, 20, 20, 180, 120, '#e8ffb0', 0.3, 1, 0.7),
  ]);
}

/** Treefolk token: an ancient treefolk striding on spreading root feet, branches growing up out of its head into a leafy crown, a bark face with glowing eyes. */
export function ktreefolk() {
  const R = rng(97015);
  const tf = taper([[-6, -36, 16], [0, -70, 15], [2, -96, 12]]) + taper([[-8, -40, 9], [-18, -18, 8], [-26, 0, 5]]) + taper([[4, -40, 9], [16, -18, 8], [22, 0, 5]]) + 'M-26 0L-40 4L-22 4L-30 8L-18 4Z M22 0L36 4L20 4L28 8L16 4Z'
    + taper([[-6, -66, 5], [-26, -72, 4], [-36, -60, 2.4], [-40, -50, 1]]) + taper([[6, -66, 5], [26, -70, 4], [34, -82, 2.4]])
    + taper([[-2, -94, 5], [-14, -110, 3.4], [-20, -122, 1.4]]) + taper([[4, -94, 5], [14, -112, 3.4], [22, -122, 1.4]]) + taper([[0, -96, 4], [2, -120, 2], [0, -128, 1]]);
  const leaves = [[-22, -118, 12], [0, -126, 13], [22, -118, 12], [-34, -104, 9], [34, -104, 9], [36, -84, 8], [-40, -50, 7]].map(([x, y, r]) => `M${x - r} ${y}a${r} ${r * 0.75} 0 1 0 ${2 * r} 0a${r} ${r * 0.75} 0 1 0 ${-2 * r} 0Z`).join('');
  return svg(defs(G_SKY, '#e8ffb0'), [
    rect('url(#sky)'), forest(R),
    g('filter="url(#rim)"', [`<g transform="translate(100 130) scale(0.82)">${solid(tf + leaves)}</g>`, ground(130, SIL)]),
    circ(97, 62, 1.4, '#e8ff70'), circ(103, 62, 1.4, '#e8ff70'), stroke('M96 70h8M94 76l2 10M106 74l-2 12M100 80v8', 0.7, '#5a6a3a'),
    specks(R, 24, 20, 20, 180, 120, '#e8ffb0', 0.3, 1, 0.7),
  ]);
}

/** Boar token: a bristling wild boar with curved white tusks charging across a muddy forest clearing. */
export function kboar() {
  const R = rng(97016);
  const body = smooth([[-24, 0], [-22, -10], [-10, -16], [4, -18], [14, -14], [20, -6], [18, 4], [4, 8], [-16, 7]]) + smooth([[12, -13], [22, -10], [30, -5], [36, -3], [37.4, 0], [37, 4], [30, 6], [22, 5], [14, 2]]) + 'M18 -12l-7 -6 9 1Z'
    + taper([[12, 4, 5], [18, 10, 3.6], [22, 15, 2.8]]) + taper([[6, 6, 5], [4, 12, 3.6], [1, 16, 2.8]]) + taper([[-16, 4, 6], [-23, 10, 4], [-29, 14, 3]]) + taper([[-10, 6, 6], [-10, 12, 4], [-6, 16, 3]]);
  const bristle = Array.from({ length: 12 }, (_, i) => { const t = i / 11, bx = 16 - t * 34, by = -14 - Math.sin(t * Math.PI) * 4; return `M${r1(bx)} ${r1(by)}l-1 -4`; }).join('');
  return svg(defs(G_SKY, '#e8ffb0'), [
    rect('url(#sky)'), forest(R),
    ground(124, '#2a2014'),
    `<g transform="translate(92 98) scale(2)"><g filter="url(#rim)">${solid(body)}${stroke(bristle, 1.1)}</g>${path('M30 5q5 1 6 -5q1 6 -5 8Z', '#f4ecd8')}${eye(26, -5, 0.9, '#ffd040')}</g>`,
    ...Array.from({ length: 10 }, () => circ(between(R, 20, 80), between(R, 118, 130), between(R, 1, 2.4), '#3a2a18')),
    specks(R, 20, 20, 20, 180, 120, '#e8ffb0', 0.3, 1, 0.7),
  ]);
}

/** Rhino token: an armored rhino with one great curved nose horn and small ears, standing in the dust of a sunlit plain. */
export function krhino() {
  const R = rng(97017);
  const head = smooth([[14, -16], [28, -14], [40, -6], [46, 2], [36, 4], [20, 0]]) + 'M38 -6Q42 -14 50 -20Q46 -10 46 -2Z' + 'M30 -12Q32 -16 35 -18Q34 -13 34 -9Z' + 'M18 -16l-1 -6l4 4Z';
  return svg(defs(P_SKY, '#fff0c0'), [
    rect('url(#sky)'), circ(40, 60, 12, '#fff0c0', 'filter="url(#soft)"'),
    ridge(R, 104, 2, 5, '#c8a060'),
    g('filter="url(#rim)"', [at(96, 86, 1.9, quad(1.05, 1.3) + head + taper([[-28, -10, 1.6], [-32, -2, 1]])), ground(124, SIL)]),
    eye(146, 74, 0.9, '#ffd040'), stroke('M120 70q-4 10 0 20M100 66q-4 12 0 24', 0.8, '#3a3a3a', 'opacity=".8"'),
    path(cloud(50, 124, 14) + cloud(70, 128, 10), '#e8d0a0', 'opacity=".6" filter="url(#smoke)"'),
    specks(R, 16, 20, 20, 180, 110, '#fff0c0', 0.3, 0.9, 0.6),
  ]);
}

/** Spider token: a giant spider with long jointed legs crouched at the centre of a glowing web strung between dark trees. */
export function kspider() {
  const R = rng(97018);
  const legs = [-1, 1].map((d) => [0.2, 0.55, 0.9, 1.25].map((a) => taper([[100 + d * 6, 70, 3], [100 + d * 30 * Math.cos(a * 0.6), 70 - 30 * Math.sin(1.2 - a), 2.4], [100 + d * 50 * Math.cos(a * 0.5), 70 + 26 * (a - 0.5), 1.4], [100 + d * 56 * Math.cos(a * 0.4), 80 + 30 * (a - 0.4), 0.6]])).join('')).join('');
  return svg(defs([[0, '#0a0a18'], [0.55, '#2a2a3a'], [1, '#4a5a4a']], '#d8e8ff'), [
    rect('url(#sky)'),
    stroke(Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return `M100 74L${r1(100 + Math.cos(a) * 110)} ${r1(74 + Math.sin(a) * 80)}`; }).join(''), 0.5, '#d8e8ff', 'opacity=".6"'),
    ...[18, 34, 50, 66, 82].map((r) => `<ellipse cx="100" cy="74" rx="${r}" ry="${r * 0.75}" fill="none" stroke="#d8e8ff" stroke-width=".5" opacity=".6"/>`),
    g('filter="url(#rim)"', [solid(legs + smooth([[90, 66], [94, 58], [106, 58], [110, 66], [104, 74], [96, 74]]) + smooth([[92, 72], [88, 86], [100, 96], [112, 86], [108, 72]])), path('M-10 146V-2h16V146Z', SIL), path('M196 146V-2h14V146Z', SIL)]),
    ...[[96, 62], [100, 61], [104, 62]].map(([x, y]) => circ(x, y, 0.9, '#ff4040')),
    specks(R, 20, 20, 20, 180, 120, '#d8e8ff', 0.3, 0.9, 0.6),
  ]);
}

/** Ox token: a heavy ox with wide curved horns on its head and a wooden yoke across its shoulders, standing in a ploughed field at dawn. */
export function kox() {
  const R = rng(97019);
  const head = smooth([[14, -18], [26, -16], [36, -12], [42, -4], [40, 4], [32, 4], [26, -2], [16, -4]]) + taper([[30, -14, 3], [24, -22, 2.2], [26, -30, 1.4], [32, -34, 0.5]]) + taper([[32, -14, 3], [40, -20, 2.2], [46, -26, 1.4], [44, -32, 0.5]]);
  return svg(defs(P_SKY, '#fff0c0'), [
    rect('url(#sky)'), circ(150, 70, 12, '#fff0c0', 'filter="url(#soft)"'),
    path('M-6 104H206V146H-6Z', '#6a4a24'), stroke('M-6 112L206 108M-6 122L206 116M-6 134L206 126', 1.4, '#4a3014'),
    g('filter="url(#rim)"', [at(96, 86, 1.9, quad(1.0, 1.2) + head + taper([[-26, -8, 1.6], [-30, 4, 1]]))]),
    path('M124 44h12l1 6h-14Z', '#8a5a2a'), stroke('M126 50q-4 14 4 22q8 -8 4 -22', 1.6, '#8a5a2a'),
    eye(156, 66, 0.9, '#ffd040'),
    specks(R, 16, 20, 20, 180, 110, '#fff0c0', 0.3, 0.9, 0.6),
  ]);
}

/** Centaur token: a centaur, a warrior's torso rising from a horse's body, drawing a bow at full gallop across the plains. */
export function kcentaur() {
  const R = rng(97020);
  const h = horseRider(96, 124, 0.95, { rider: false });
  const b = hero(114, 122, 70, { build: 1.1, stance: 0.2, armL: [1.0, -0.2, 2.1, -0.4], armR: [-0.6, -0.1, -0.2, -0.2] });
  const [lx, ly] = b.hands.L;
  return svg([...defs(P_SKY, '#fff0c0'), '<clipPath id="nohead"><path d="M-10 -10H104V90H210V150H-10Z"/></clipPath>'], [
    rect('url(#sky)'), circ(40, 60, 12, '#fff0c0', 'filter="url(#soft)"'), ridge(R, 104, 2, 5, '#c8a060'),
    ground(124, '#6a5030'),
    g('filter="url(#rim)"', [`<g clip-path="url(#nohead)">${h.svg}</g>`, `<g clip-path="url(#upper)">${fig(b)}</g>`, stroke(`M${r1(lx - 2)} ${r1(ly - 14)}Q${r1(lx - 9)} ${r1(ly)} ${r1(lx - 2)} ${r1(ly + 14)}`, 1.6), stroke(`M${r1(lx - 2)} ${r1(ly - 14)}L${r1(b.hands.R[0])} ${r1(b.hands.R[1])}L${r1(lx - 2)} ${r1(ly + 14)}`, 0.5)]),
    `<clipPath id="upper"><rect x="0" y="0" width="200" height="${r1(b.hipY + 4)}"/></clipPath>`,
    specks(R, 16, 20, 20, 180, 110, '#fff0c0', 0.3, 0.9, 0.6),
  ]);
}

/** Fungus token: a cluster of giant glowing mushrooms in a dark cave, spores rising from their gills. */
export function kfungus() {
  const R = rng(97021);
  const shroom = (x, y, h, w) => path(`M${x - w * 0.1} ${y}V${y - h}H${x + w * 0.1}V${y}Z`, SIL) + path(`M${x - w / 2} ${y - h}Q${x} ${y - h - w * 0.7} ${x + w / 2} ${y - h}Q${x} ${y - h + w * 0.12} ${x - w / 2} ${y - h}Z`, SIL);
  return svg(defs([[0, '#060a10'], [0.55, '#1a2a2a'], [1, '#2a3a2a']], '#b0ffb0'), [
    rect('url(#sky)'), pool('glow', 100, 70, 60, '#80ff90', 0.5),
    g('filter="url(#rim)"', [shroom(100, 120, 50, 56), shroom(70, 120, 30, 32), shroom(134, 120, 36, 36), shroom(52, 120, 16, 18), ground(120, SIL), path('M-6 -2V40Q30 30 40 50Q50 20 100 24Q150 20 160 50Q170 30 206 40V-2Z', SIL)]),
    ...[[100, 68, 28], [70, 88, 16], [134, 82, 18]].map(([x, y, w]) => path(`M${x - w} ${y}Q${x} ${y + 4} ${x + w} ${y}`, 'none', 'stroke="#a0ff90" stroke-width="1" opacity=".8"')),
    specks(R, 40, 30, 20, 170, 110, '#b0ffb0', 0.3, 1.1, 0.9),
  ]);
}
