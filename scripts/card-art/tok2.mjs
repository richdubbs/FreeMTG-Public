// Tokens, part 2: white and blue creature tokens. One clear creature per picture, a dark rim-lit silhouette in a lit scene.
import { svg, lin, blur, rect, path, g, circ, rng, between, r1, ridge, specks, smooth, rimFilter, solid, eye, oak, pine } from './kit.mjs';
import { taper } from './anatomy.mjs';
import { pool, stroke, rays, sparkles, fig, helmOf, beam } from './spellkit.mjs';
import { cloud, spreadWing } from './pairs1.mjs';
import { blade, fireGrad, membraneWing } from './pairs2.mjs';
import { hero, shaft, cape, pauldrons, soldier } from './pw5.mjs';
import { horseRider } from './horse.mjs';

const SIL = '#0b0a0c';
const defs = (sky, rim, extra = []) => [lin('sky', sky), fireGrad(), rimFilter('rim', rim, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), ...extra];
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
const W_SKY = [[0, '#e8a050'], [0.5, '#ffe0a0'], [1, '#fff6e0']];
const U_SKY = [[0, '#0e3a6a'], [0.5, '#4a8ac0'], [1, '#c8e8f8']];
const kite = (x, y, s) => `M${r1(x - 7 * s)} ${r1(y - 10 * s)}Q${r1(x)} ${r1(y - 13 * s)} ${r1(x + 7 * s)} ${r1(y - 10 * s)}L${r1(x + 6 * s)} ${r1(y + 3 * s)}Q${r1(x + 3 * s)} ${r1(y + 10 * s)} ${r1(x)} ${r1(y + 15 * s)}Q${r1(x - 3 * s)} ${r1(y + 10 * s)} ${r1(x - 6 * s)} ${r1(y + 3 * s)}Z`;
const cowl = (b) => { const u = b.unit, [hx, hy] = b.head; return smooth([[hx - u * 0.75, hy + u * 0.75], [hx - u * 0.95, hy - u * 0.1], [hx - u * 0.45, hy - u * 0.9], [hx, hy - u * 1.2, 0], [hx + u * 0.45, hy - u * 0.9], [hx + u * 0.95, hy - u * 0.1], [hx + u * 0.75, hy + u * 0.75]]); };

/* ------------------------------------------------------------------ white */

/** Soldier token: a helmeted soldier with a kite shield and a spear standing guard on a castle wall at dawn. */
export function ksoldier() {
  const R = rng(95001);
  const b = hero(100, 120, 84, { build: 1.15, stance: 0.8, armL: [0.6, 0.8, 0.8, 1.4], armR: [0.5, 0.6, 0.8, 1.0] });
  const [lx, ly] = b.hands.L, sp = shaft(b.hands.R, -90, 46, 120 - b.hands.R[1]), [tx, ty] = sp.top;
  return svg(defs(W_SKY, '#fff0c0'), [
    rect('url(#sky)'), pool('sun', 150, 70, 50, '#fff4d0', 0.9), circ(150, 70, 10, '#fffbea'),
    path('M-6 146V120H206V146Z M-6 120V112h10v8h10v-8h10v8h10v-8h10v8h10v-8h10v8h10v-8h10v8h10v-8h10v8h10v-8h10v8h10v-8h10v8h10v-8h10v8h12V120Z', '#3a2a20'),
    g('filter="url(#rim)"', [fig(b), path(helmOf(b), SIL), path(pauldrons(b, 0.5), SIL), stroke(sp.d, 2), path(`M${r1(tx - 2.4)} ${r1(ty + 3)}L${r1(tx)} ${r1(ty - 8)}L${r1(tx + 2.4)} ${r1(ty + 3)}Z`, SIL)]),
    path(kite(lx - 2, ly - 2, 1.4), '#d8c8a0', 'stroke="#6a5a3a" stroke-width="1"'), path(`M${r1(lx - 2)} ${r1(ly - 14)}V${r1(ly + 16)}M${r1(lx - 10)} ${r1(ly - 4)}H${r1(lx + 6)}`, 'none', 'stroke="#b8302a" stroke-width="2"'),
    specks(R, 16, 20, 20, 180, 110, '#fff6d0', 0.3, 0.9, 0.7),
  ]);
}

/** Spirit token: a pale glowing spirit with a trailing wispy body drifting over a quiet field of graves at twilight. */
export function kspirit() {
  const R = rng(95002);
  return svg(defs([[0, '#1a2a4a'], [0.5, '#6a7ab0'], [1, '#f0d8b0']], '#ffffff'), [
    rect('url(#sky)'), pool('glow', 100, 60, 60, '#f0f4ff', 0.8),
    path('M100 30Q118 30 120 50Q124 70 112 84Q122 96 138 104Q114 108 102 96Q92 110 74 112Q88 98 84 84Q74 66 80 48Q84 30 100 30Z', '#e8f0ff', 'opacity=".55" filter="url(#glow)"'),
    path('M100 34Q114 34 116 50Q118 68 108 82Q118 94 132 100Q112 104 102 92Q92 104 80 106Q90 94 88 82Q78 64 84 50Q88 34 100 34Z', '#f4f8ff', 'opacity=".9"'),
    path('M84 60Q72 66 64 80M116 60Q128 64 136 76', 'none', 'stroke="#f4f8ff" stroke-width="3" stroke-linecap="round" opacity=".8"'),
    circ(94, 52, 2, '#3a4a7a'), circ(106, 52, 2, '#3a4a7a'),
    g('filter="url(#rim)"', [...[[30, 128], [56, 126], [146, 126], [170, 128]].map(([x, y]) => path(`M${x - 5} ${y}V${y - 10}Q${x} ${y - 16} ${x + 5} ${y - 10}V${y}Z`, SIL)), ground(126, SIL)]),
    specks(R, 24, 20, 10, 180, 120, '#ffffff', 0.3, 1, 0.8),
  ]);
}

/** Human token: a plain villager in a simple tunic holding a pitchfork at the gate of a farmstead, golden afternoon light. */
export function khuman() {
  const R = rng(95003);
  const b = hero(96, 122, 82, { build: 1.0, stance: 0.6, armL: [0.6, 0.9, 1.0, 1.6], armR: [0.6, 0.6, 1.0, 0.8] });
  const sp = shaft(b.hands.R, -88, 34, 122 - b.hands.R[1]), [tx, ty] = sp.top;
  return svg(defs(W_SKY, '#fff0c0'), [
    rect('url(#sky)'), pool('sun', 40, 60, 50, '#fff4d0', 0.9),
    ridge(R, 96, 3, 5, '#c8a860'), path('M140 104V78L156 66L172 78V104Z M160 104V90h8v14Z', '#7a5a3a'),
    path(Array.from({ length: 12 }, (_, i) => `M${10 + i * 6} 122V108h2V122Z`).join('') + 'M8 112h70v2H8Z', '#5a3a24'),
    ground(122, '#5a4020'),
    g('filter="url(#rim)"', [fig(b), stroke(sp.d, 1.8), stroke(`M${r1(tx - 4)} ${r1(ty)}V${r1(ty - 8)}M${r1(tx)} ${r1(ty)}V${r1(ty - 9)}M${r1(tx + 4)} ${r1(ty)}V${r1(ty - 8)}M${r1(tx - 4)} ${r1(ty)}H${r1(tx + 4)}`, 1.2)]),
    specks(R, 16, 20, 20, 180, 110, '#fff6d0', 0.3, 0.9, 0.7),
  ]);
}

/** Cat token: a sleek cat sitting upright on a sunny stone windowsill, tail curled round its paws, ears pricked. */
export function kcat() {
  const R = rng(95004);
  const cat = smooth([[-14, 0], [-17, -12], [-12, -28], [-4, -34], [4, -30], [8, -16], [6, 0]]) + smooth([[-8, -32], [-10, -42], [-6, -50], [2, -50], [6, -44], [4, -34]]) + 'M-8 -48L-9 -58L-3 -50Z M1 -50L4 -59L6 -48Z' + taper([[-12, -2, 4], [-24, 0, 3], [-28, -6, 2.4], [-24, -12, 1.2]]);
  return svg(defs(W_SKY, '#fff0c0'), [
    rect('url(#sky)'), pool('sun', 100, 40, 60, '#fff4d0', 0.9),
    path('M40 -2V100H160V-2Z', '#fff0c8', 'opacity=".6"'), path('M98 -2V100h4V-2Z M40 48H160v4H40Z', '#8a6a4a'),
    path('M30 100H170V112H30Z', '#a8906a'), ground(112, '#5a4430'),
    g('filter="url(#rim)"', [`<g transform="translate(104 100) scale(1.2)">${solid(cat)}</g>`]),
    eye(96, 46, 1.2, '#c8ff60'), eye(104.6, 46.4, 1.2, '#c8ff60'),
    specks(R, 16, 20, 20, 180, 110, '#fff6d0', 0.3, 0.9, 0.7),
  ]);
}

/** Knight token: a knight in full plate on a galloping horse, lance lowered and pennon flying, a castle on the hill behind. */
export function kknight() {
  const R = rng(95005);
  const h = horseRider(96, 124, 0.95, { rider: true, lean: 0.5, arm: [5, -2, 10, -4] });
  const [hx, hy] = h.hand;
  return svg(defs(W_SKY, '#fff0c0'), [
    rect('url(#sky)'), pool('sun', 160, 50, 40, '#fff4d0', 0.9),
    path('M120 96V70h8v-6h4v6h8V56l6 -8 6 8v14h8V96Z', '#c8a070'), ridge(R, 100, 3, 5, '#b89a60'),
    ground(124, '#6a5030'),
    g('filter="url(#rim)"', [h.svg, stroke(`M${r1(hx - 20)} ${r1(hy + 6)}L${r1(hx + 50)} ${r1(hy - 6)}`, 2), path(`M${r1(hx + 44)} ${r1(hy - 5)}l12 -2l-8 6Z`, SIL)]),
    h.detail, path(`M${r1(hx + 20)} ${r1(hy - 2)}l10 -1l-3 3 3 3l-10 1Z`, '#c83a2a'),
    specks(R, 16, 20, 20, 180, 110, '#fff6d0', 0.3, 0.9, 0.7),
  ]);
}

/** Angel token: a winged angel with a gold halo descending in a pillar of light, a sword held point-down before her. */
export function kangel() {
  const R = rng(95006);
  const b = hero(100, 116, 70, { build: 0.95, robe: 1, armL: [0.6, 0.9, 0.5, 1.7], armR: [0.6, 0.9, 0.5, 1.7] });
  const [hx, hy] = b.head, wings = spreadWing(hx - 2, b.shoulderY + 4, 62, 40, -1, 7) + spreadWing(hx + 2, b.shoulderY + 4, 62, 40, 1, 7);
  return svg(defs([[0, '#e8b060'], [0.5, '#fff0c0'], [1, '#fffaf0']], '#ffffff'), [
    rect('url(#sky)'), beam(100, -2, 100, 140, 30, 60, '#fffbe8', 0.5), rays(100, 50, 10, 120, 24, '#fff2c0', 2, 0.35),
    path(cloud(30, 126, 30) + cloud(170, 128, 30) + cloud(100, 134, 40), '#ffffff', 'opacity=".9" filter="url(#soft)"'),
    g('filter="url(#rim)"', [solid(wings), fig(b), path(cowl(b), SIL), path(blade(b.hands.L[0], b.hands.L[1], 90, 26, 2.4), SIL)]),
    `<ellipse cx="${hx}" cy="${r1(hy - b.unit * 1.4)}" rx="${r1(b.unit * 1.1)}" ry="${r1(b.unit * 0.3)}" fill="none" stroke="#ffd860" stroke-width="1.6"/>`,
    specks(R, 24, 20, 10, 180, 120, '#fff6d0', 0.3, 1, 0.8),
  ]);
}

/** Bird token: a white-winged bird in flight over a sunlit coast, wings spread wide and its fanned tail joined to its body. */
export function kbird() {
  const R = rng(95007);
  const body = smooth([[66, 72], [80, 64], [104, 62], [120, 64], [130, 60], [138, 62], [134, 68], [120, 74], [100, 78], [80, 78]]) + 'M138 62l7 1l-7 2Z' + 'M68 70L46 62L50 70L44 78L50 78L68 76Z';
  const wingUp = spreadWing(96, 66, 62, 40, -1, 7), wingFar = spreadWing(104, 66, 52, 36, 1, 6);
  return svg(defs([[0, '#5aa0e0'], [0.5, '#c8e4f8'], [1, '#fff6e0']], '#fff8e0'), [
    rect('url(#sky)'), pool('sun', 160, 30, 30, '#fff8d8', 0.9),
    path(cloud(40, 30, 20), '#ffffff', 'opacity=".85" filter="url(#soft)"'),
    path('M-6 112Q60 106 120 114T206 108V146H-6Z', '#3a8ed0'), path('M140 112L160 90L190 96L206 112Z', '#e8e0c8'),
    g('filter="url(#rim)"', [solid(wingFar), solid(body), solid(wingUp)]),
    eye(130, 63, 0.9, '#ffd040'),
    specks(R, 14, 20, 20, 180, 110, '#ffffff', 0.3, 0.9, 0.7),
  ]);
}

/** Cleric token: a robed cleric raising a glowing holy symbol, healing light spilling from it over a chapel floor. */
export function kcleric() {
  const R = rng(95008);
  const b = hero(100, 122, 82, { build: 0.95, robe: 1, armL: [0.6, -0.8, 0.8, -2.0], armR: [0.7, 0.8, 1.0, 1.5] });
  const [lx, ly] = b.hands.L;
  return svg(defs([[0, '#3a2a40'], [0.5, '#a07a70'], [1, '#f0d8a8']], '#fff0c0'), [
    rect('url(#sky)'), path('M30 -2V100H50V-2Z M150 -2V100H170V-2Z', '#4a3a40'), path('M80 10a20 20 0 0 1 40 0V60H80Z', '#ffe8b0', 'opacity=".5"'),
    ground(122, '#3a2a28'),
    beam(lx, ly - 6, lx, 122, 4, 40, '#fff4c0', 0.25),
    g('filter="url(#rim)"', [fig(b), path(cowl(b), SIL)]),
    pool('holy', lx, ly - 6, 26, '#fff4c0', 0.9), path(`M${r1(lx - 1.4)} ${r1(ly - 14)}h2.8v6h5v2.8h-5v8h-2.8v-8h-5v-2.8h5Z`, '#ffd860'),
    specks(R, 24, 20, 20, 180, 120, '#fff6d0', 0.3, 1, 0.8),
  ]);
}

/** Warrior token: a bare-armed warrior with a round shield raising a sword with a battle cry on a windswept hill. */
export function kwarrior() {
  const R = rng(95009);
  const b = hero(100, 122, 86, { build: 1.25, stance: 1.2, armL: [0.8, 0.6, 1.0, 1.2], armR: [0.8, -0.8, 1.0, -2.1] });
  const [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  return svg(defs([[0, '#6a4a3a'], [0.5, '#d89a60'], [1, '#f8e0b0']], '#fff0c0'), [
    rect('url(#sky)'), pool('sun', 140, 100, 50, '#fff0c0', 0.8),
    path(cloud(40, 30, 26), '#a07a5a', 'opacity=".7" filter="url(#soft)"'),
    path('M-6 146V118Q100 104 206 120V146Z', '#4a3020'),
    g('filter="url(#rim)"', [path(cape(b, -1, 1, 0.5), SIL), fig(b), path(helmOf(b), SIL), path(blade(rx, ry, -76, 30, 3), SIL), `<circle cx="${r1(lx - 4)}" cy="${r1(ly - 2)}" r="12" fill="${SIL}"/>`]),
    circ(lx - 4, ly - 2, 3, '#c8a060'),
    specks(R, 16, 20, 20, 180, 110, '#fff0c0', 0.3, 0.9, 0.7),
  ]);
}

/** Citizen token: an ordinary townsperson in a hooded cloak walking with a market basket down a lantern-lit cobbled street at dusk. */
export function kcitizen() {
  const R = rng(95010);
  const b = hero(96, 124, 64, { build: 0.85, stance: 0.9, armL: [0.4, 1.0, 0.8, 1.7], armR: [0.4, 1.0, 0.2, 1.9] });
  const [lx, ly] = b.hands.L;
  return svg(defs([[0, '#2a2a50'], [0.5, '#a07a8a'], [1, '#f8c890']], '#ffe8b0'), [
    rect('url(#sky)'),
    path('M-6 124V60h30V40l10 -10 10 10v20h20V124Z M140 124V50l14 -12 14 12V70h40V124Z', '#3a3048'),
    ...[[10, 80], [30, 70], [154, 64], [180, 90], [160, 100]].map(([x, y]) => path(`M${x} ${y}h5v7h-5Z`, '#ffd070')),
    ground(124, '#2a2430'), stroke('M-6 130H206M20 124L10 146M60 124L56 146M100 124V146M140 124L144 146M180 124L190 146', 0.6, '#4a4050'),
    g('filter="url(#rim)"', [fig(b), path(cowl(b), SIL), path(`M${r1(lx - 6)} ${r1(ly)}h12l-2 7h-8Z`, SIL), stroke(`M${r1(lx - 4)} ${r1(ly)}Q${r1(lx)} ${r1(ly - 7)} ${r1(lx + 4)} ${r1(ly)}`, 1)]),
    circ(lx - 2, ly - 1, 1.6, '#d02020'), circ(lx + 2, ly - 1.4, 1.4, '#e8c040'),
    circ(150, 96, 2, '#ffd070'), pool('lamp', 150, 96, 14, '#ffd070', 0.7), stroke('M150 98V124', 1, SIL),
    specks(R, 16, 20, 20, 180, 110, '#ffe8b0', 0.3, 0.9, 0.7),
  ]);
}

/** Pegasus token: a winged white horse galloping across the clouds, great feathered wings raised in the sunlight. */
export function kpegasus() {
  const R = rng(95011);
  const h = horseRider(100, 108, 0.85, { rider: false });
  const wings = spreadWing(92, 78, 70, 50, -1, 7) + spreadWing(100, 78, 52, 40, 1, 6);
  return svg(defs([[0, '#5a9ae0'], [0.5, '#d8ecf8'], [1, '#fff8e8']], '#ffffff'), [
    rect('url(#sky)'), pool('sun', 150, 30, 40, '#fff8d8', 0.9),
    path(cloud(30, 120, 34) + cloud(100, 126, 44) + cloud(170, 120, 34), '#ffffff', 'opacity=".95" filter="url(#soft)"'),
    g('filter="url(#rim)"', [solid(wings), h.svg]),
    h.detail,
    specks(R, 16, 20, 20, 180, 110, '#ffffff', 0.3, 0.9, 0.7),
  ]);
}

/** Monk token: a shaven-headed monk in a simple robe in a deep fighting stance on a temple step, one palm thrust forward, a tiered pagoda in the morning mist behind. */
export function kmonk() {
  const R = rng(95012);
  const b = hero(92, 118, 78, { build: 1.0, stance: 1.6, armL: [1.0, -0.3, 2.2, -0.4], armR: [0.6, 0.6, 0.2, 0.6] });
  const [lx, ly] = b.hands.L, u = b.unit, [hx, hy] = b.head;
  const pag = (x, y) => [0, 1, 2, 3].map((i) => { const w = 26 - i * 5, yy = y - i * 12; return path(`M${x - w} ${yy}Q${x} ${yy - 4} ${x + w} ${yy}L${x + w - 6} ${yy - 5}H${x - w + 6}Z`, '#8a3a2a') + path(`M${x - w + 8} ${yy + 7}V${yy}H${x + w - 8}V${yy + 7}Z`, '#c89a6a'); }).join('') + path(`M${x - 1} ${y - 46}v-10h2v10Z`, '#8a3a2a');
  return svg(defs([[0, '#e8a060'], [0.5, '#ffe0b0'], [1, '#fff4e0']], '#fff0c0'), [
    rect('url(#sky)'), pool('sun', 150, 50, 40, '#fff4d0', 0.9),
    pag(152, 100),
    path(cloud(40, 120, 30) + cloud(160, 124, 30), '#ffffff', 'opacity=".7" filter="url(#smoke)"'),
    g('filter="url(#rim)"', [path('M30 146L40 118H160L170 146Z', SIL), fig(b), circ(hx, hy - u * 0.05, u * 0.62, SIL)]),
    pool('palm', lx - 4, ly, 12, '#fff4c0', 0.8),
    specks(R, 16, 20, 20, 180, 110, '#fff6d0', 0.3, 0.9, 0.7),
  ]);
}

/* ------------------------------------------------------------------ blue */

/** Faerie token: a tiny faerie with dragonfly wings hovering over a mushroom by a moonlit stream, trailing sparkles. */
export function kfaerie() {
  const R = rng(95013);
  const b = hero(100, 88, 34, { build: 0.85, stance: 0.4, armL: [1.0, -0.6, 1.8, -1.2], armR: [0.8, 0.6, 1.4, 0.8] });
  const wing = (dir, up, len, w) => `M${100 + dir * 2} ${r1(b.shoulderY + 2)}Q${r1(100 + dir * len * 0.6)} ${r1(b.shoulderY - up - w)} ${r1(100 + dir * len)} ${r1(b.shoulderY - up)}Q${r1(100 + dir * len * 0.6)} ${r1(b.shoulderY - up + w)} ${100 + dir * 2} ${r1(b.shoulderY + 4)}Z`;
  return svg(defs([[0, '#0a1a3a'], [0.5, '#2a4a7a'], [1, '#4a6a8a']], '#c8f0ff'), [
    rect('url(#sky)'), circ(160, 30, 10, '#e8f4ff', 'filter="url(#soft)"'),
    path(wing(-1, 14, 30, 6) + wing(1, 14, 30, 6) + wing(-1, -2, 24, 4) + wing(1, -2, 24, 4), '#c8f4ff', 'opacity=".55" stroke="#ffffff" stroke-width=".5"'),
    pool('glow', 100, 70, 26, '#a8e8ff', 0.6),
    path('M-6 120Q60 114 120 120T206 116V146H-6Z', '#1a3a5a'), stroke('M10 128q14 -3 28 0M120 132q16 -3 32 0', 0.8, '#a8d8ff', 'opacity=".6"'),
    g('filter="url(#rim)"', [fig(b), path('M70 120V104h4V120Z M60 104Q72 92 84 104Z', SIL), path('M130 122V100h4V122Z M120 100Q132 86 144 100Z', SIL)]),
    path(`M${r1(b.hands.L[0])} ${r1(b.hands.L[1])}Q70 60 40 80`, 'none', 'stroke="#e8f8ff" stroke-width=".6" stroke-dasharray="1 2"'),
    sparkles(R, 12, 30, 40, 100, 100, '#e8f8ff', 1.4),
  ]);
}

/** Drake token: a small blue sea drake with membrane wings swooping low over the waves, mouth open in a cry. */
export function kdrake() {
  const R = rng(95014);
  const body = smooth([[60, 74], [76, 66], [96, 64], [112, 66], [122, 62], [132, 58], [142, 58], [148, 62], [140, 66], [128, 70], [112, 76], [92, 80], [74, 80]]) + 'M142 60l8 -2l-4 4Z M136 58l-2 -6 5 4Z' + taper([[62, 76, 6], [44, 78, 4], [30, 72, 2.4], [20, 74, 0.8]]) + taper([[90, 78, 3], [86, 88, 2], [92, 92, 1]]) + taper([[106, 76, 3], [104, 88, 2], [110, 92, 1]]);
  const w1 = membraneWing(98, 66, 64, 40, -1), w2 = membraneWing(104, 66, 46, 30, 1);
  return svg(defs(U_SKY, '#d8f4ff'), [
    rect('url(#sky)'), path(cloud(40, 26, 22) + cloud(160, 20, 20), '#ffffff', 'opacity=".7" filter="url(#soft)"'),
    path('M-6 110Q60 104 120 112T206 106V146H-6Z', '#2a70a8'), stroke('M10 118q14 -4 28 0M120 126q18 -4 36 0', 1, '#ffffff', 'opacity=".7"'),
    g('filter="url(#rim)"', [path(w2.skin, SIL), solid(body), path(w1.skin, SIL)]),
    stroke(w1.bones, 0.6, '#8ad0ff', 'opacity=".7"'), eye(136, 60, 0.9, '#a8f0ff'),
    specks(R, 14, 20, 20, 180, 110, '#ffffff', 0.3, 0.9, 0.7),
  ]);
}

/** Illusion token: a shimmering see-through blue phantom of a knight, its outline glowing and its body full of drifting stars. */
export function killusion() {
  const R = rng(95015);
  const b = hero(100, 122, 86, { build: 1.15, stance: 0.8, armL: [0.6, 0.8, 0.8, 1.4], armR: [0.8, -0.8, 1.0, -2.1] });
  const shape = b.far + b.near;
  return svg(defs([[0, '#140a3a'], [0.5, '#3a3a8a'], [1, '#8a7ac0']], '#c8e0ff'), [
    rect('url(#sky)'), pool('glow', 100, 70, 60, '#8ab8ff', 0.6),
    `<g fill="#8ab8ff" opacity=".35" filter="url(#glow)">${b.far}${b.near}${helmOf(b) ? `<path d="${helmOf(b)}"/>` : ''}</g>`,
    `<g fill="#bcd8ff" opacity=".45">${b.far}${b.near}<path d="${helmOf(b)}"/></g>`,
    path(blade(b.hands.R[0], b.hands.R[1], -76, 30, 3), '#e8f4ff', 'opacity=".7"'),
    specks(R, 40, 70, 30, 130, 120, '#ffffff', 0.3, 0.9, 0.9),
    ground(122, '#1a1440'),
  ]);
}

/** Merfolk token: a merfolk sitting on a craggy wave-washed rock, a human torso tapering into a scaled fish tail that curls down into the sea with a broad fin, a trident raised. */
export function kmerfolk() {
  const R = rng(95016);
  return svg(defs([[0, '#0e3a6a'], [0.5, '#4a8ac0'], [1, '#c8e8f8']], '#d8f4ff'), [
    rect('url(#sky)'), pool('sun', 150, 30, 30, '#fff8d8', 0.8),
    path('M-6 100Q60 96 120 102T206 98V146H-6Z', '#2a70a8'),
    g('filter="url(#rim)"', [
      path('M50 146L60 116L72 108L82 112L94 102L110 106L120 100L134 110L144 146Z', SIL),
      solid(smooth([[92, 58], [92, 72], [96, 84], [104, 84], [108, 72], [108, 58], [100, 54]]) + 'M100 50a6 6.6 0 1 0 .01 0Z'.replace('M100 50', 'M94 46') + taper([[100, 82, 8], [104, 94, 7], [116, 104, 5.6], [132, 112, 3.6], [144, 122, 1.6]]) + 'M144 122l6 -10l-1 12l9 2Z' + taper([[106, 60, 3], [114, 52, 2.4], [118, 42, 2]]) + taper([[94, 60, 3], [88, 70, 2.4], [86, 80, 2]]) + 'M94 42Q86 50 86 66L90 64Q90 50 96 44Z'),
      stroke('M118 82V20', 1.4), stroke('M113 20V28M118 18V28M123 20V28M113 28H123', 1.2),
    ]),
    stroke('M112 98q4 2 8 0M120 104q4 2 8 0M128 108q4 2 7 0', 0.7, '#8ad0f0', 'opacity=".8"'),
    path('M-6 124Q60 118 120 126T206 120V146H-6Z', '#3a8ac0', 'opacity=".8"'), path('M44 126q10 -6 20 0M140 128q10 -6 20 0', 'none', 'stroke="#ffffff" stroke-width="1.4" opacity=".8"'),
    specks(R, 14, 20, 20, 180, 110, '#ffffff', 0.3, 0.9, 0.7),
  ]);
}

/** Fish token: a big silver fish turning through sunlit shallow water among waving kelp, bubbles rising. */
export function kfish() {
  const R = rng(95017);
  const fish = smooth([[60, 70], [74, 58], [100, 54], [124, 58], [138, 66], [140, 72], [126, 82], [100, 86], [74, 82]]) + 'M60 70L40 54L46 70L40 86Z M96 56L104 42L112 56Z M96 84L102 94L108 84Z';
  return svg(defs([[0, '#2a8ab8'], [0.5, '#1a5a8a'], [1, '#0a2a4a']], '#d8f4ff'), [
    rect('url(#sky)'), beam(80, -2, 60, 140, 8, 30, '#d8f4ff', 0.25), beam(130, -2, 140, 140, 6, 26, '#d8f4ff', 0.2),
    ...[20, 40, 170, 186].map((x, i) => stroke(`M${x} 146Q${x + 8} 110 ${x - 4} 80Q${x + 6} 60 ${x} 40`, 3, '#1a4a3a')),
    g('filter="url(#rim)"', [solid(fish)]),
    eye(126, 66, 1.4, '#e8f8ff'), stroke('M120 62Q116 70 120 78', 0.8, '#8ad0ff'),
    ...Array.from({ length: 8 }, () => circ(between(R, 130, 160), between(R, 20, 60), between(R, 0.8, 2), 'none', 'stroke="#e8f8ff" stroke-width=".5"')),
    specks(R, 20, 20, 20, 180, 130, '#d8f4ff', 0.3, 0.9, 0.6),
  ]);
}

/** Octopus token: a great octopus clinging to a rock on the sea floor, eight long wavy tentacles curling out and gripping the stone, light falling from above. */
export function koctopus() {
  const R = rng(95018);
  const arm = (a, len, curl) => { const pts = []; let x = 100, y = 88, ang = a; for (let i = 0; i < 6; i++) { const t = i / 5; pts.push([x, y, 6.4 * (1 - t) + 0.4]); x += Math.cos(ang) * len / 5; y += Math.sin(ang) * len / 5; ang += curl * (0.25 + t * 0.4); } return taper(pts); };
  const arms = [[Math.PI - 0.05, 74, -0.55], [Math.PI - 0.35, 62, 0.6], [Math.PI - 0.7, 50, -0.6], [Math.PI + 0.25, 56, 0.5], [0.05, 74, 0.55], [0.35, 62, -0.6], [0.7, 50, 0.6], [-0.25, 56, -0.5]].map(([a, l, c]) => arm(a, l, c)).join('');
  return svg(defs([[0, '#3a8ab8'], [0.5, '#1a4a7a'], [1, '#0a1a3a']], '#c8f0ff'), [
    rect('url(#sky)'), path('M80 -2h40l30 148H50Z', '#d8f4ff', 'opacity=".18"'),
    ground(126, '#0a1828'),
    g('filter="url(#rim)"', [path('M40 128Q70 104 100 106Q130 104 160 128Z', SIL), solid(arms + smooth([[80, 90], [78, 64], [88, 46], [100, 42], [112, 46], [122, 64], [120, 90], [100, 96]]))]),
    eye(92, 72, 1.6, '#ffd060'), eye(108, 72, 1.6, '#ffd060'),
    ...Array.from({ length: 6 }, () => circ(between(R, 90, 120), between(R, 10, 36), between(R, 0.8, 2), 'none', 'stroke="#e8f8ff" stroke-width=".5"')),
    specks(R, 20, 20, 20, 180, 130, '#c8f0ff', 0.3, 0.9, 0.6),
  ]);
}
