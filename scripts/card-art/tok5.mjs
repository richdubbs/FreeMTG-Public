// Tokens, part 5: the remaining common tokens. One clear creature or object per picture, a dark rim-lit silhouette in a lit scene.
import { svg, lin, blur, rect, path, g, circ, rng, between, r1, ridge, peaks, specks, smooth, rimFilter, solid, eye, moon, pine, oak } from './kit.mjs';
import { taper } from './anatomy.mjs';
import { pool, stroke, fig, helmOf, glyph, zap, bolt, beam, rays } from './spellkit.mjs';
import { cloud, spreadWing } from './pairs1.mjs';
import { blade, fireGrad, flames } from './pairs2.mjs';
import { hero, shaft, cape, pauldrons } from './pw5.mjs';
import { horseRider } from './horse.mjs';

const SIL = '#0b0a0c';
const defs = (sky, rim, extra = []) => [lin('sky', sky), fireGrad(), rimFilter('rim', rim, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), ...extra];
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
const at = (x, y, s, d, flip = false) => `<g transform="translate(${x} ${y}) scale(${flip ? -s : s} ${s})">${solid(d)}</g>`;
const C_SKY = [[0, '#1a1a24'], [0.55, '#5a5a6a'], [1, '#b8b0a0']];
const E_SKY = [[0, '#06040e'], [0.55, '#2a1a3a'], [1, '#5a3a5a']];
const U_SKY = [[0, '#0e3a6a'], [0.5, '#4a8ac0'], [1, '#c8e8f8']];
const W_SKY = [[0, '#e8a050'], [0.5, '#ffe0a0'], [1, '#fff6e0']];
const R_SKY = [[0, '#1a0606'], [0.55, '#7a1e10'], [1, '#f08a3a']];
const G_SKY = [[0, '#0e2a18'], [0.55, '#3a7a3a'], [1, '#c8e08a']];
const cowl = (b) => { const u = b.unit, [hx, hy] = b.head; return smooth([[hx - u * 0.75, hy + u * 0.75], [hx - u * 0.95, hy - u * 0.1], [hx - u * 0.45, hy - u * 0.9], [hx, hy - u * 1.2, 0], [hx + u * 0.45, hy - u * 0.9], [hx + u * 0.95, hy - u * 0.1], [hx + u * 0.75, hy + u * 0.75]]); };
const tentacles = (x, y, n, len, seed) => { const R = rng(seed); return Array.from({ length: n }, (_, i) => { const a = Math.PI * (0.15 + (i / (n - 1)) * 0.7) + between(R, -0.1, 0.1); return taper([[x, y, 3], [x + Math.cos(a) * len * 0.4 + between(R, -4, 4), y + Math.sin(a) * len * 0.4, 2.2], [x + Math.cos(a) * len * 0.8 + between(R, -6, 6), y + Math.sin(a) * len * 0.8, 1.2], [x + Math.cos(a + 0.3) * len, y + Math.sin(a + 0.3) * len, 0.3]]); }).join(''); };

/** Eldrazi Spawn token: a small pale eldrazi spawn, a ridged head over a dangling mass of tendrils, drifting above cracked grey hedron stones. */
export function keldrazispawn() {
  const R = rng(98001);
  return svg(defs(E_SKY, '#e8d8ff'), [
    rect('url(#sky)'), pool('g', 100, 60, 40, '#c8a0ff', 0.6),
    g('filter="url(#rim)"', [path('M30 130L50 112L80 118L96 108L120 116L150 108L176 130Z', SIL), ground(128, SIL)]),
    path('M120 100l10 -14l10 14l-10 6Z M54 104l8 -10l8 10l-8 4Z', '#8a8090'),
    path(smooth([[86, 56], [90, 42], [100, 36], [110, 42], [114, 56], [100, 62]]) + tentacles(100, 60, 7, 40, 1), '#ece4f2'),
    stroke('M92 46l16 0M90 52h20', 0.8, '#b8a8c8'),
    specks(R, 20, 30, 20, 170, 110, '#e8d8ff', 0.3, 0.9, 0.6),
  ]);
}

/** Eldrazi Scion token: a pale eldrazi scion standing on two long legs with clear backward knees, its head a stack of bony ridged plates over a heavy jaw-like underside, among faceted glowing hedron stones. */
export function keldraziscion() {
  const R = rng(98002);
  const head = smooth([[80, 48], [82, 30], [92, 18], [108, 18], [118, 30], [120, 48], [114, 56], [100, 52], [86, 56]]) + 'M84 50L88 66L96 62L100 70L104 62L112 66L116 50Z';
  const leg = (d) => taper([[100 + d * 8, 58, 5.4], [100 + d * 22, 82, 3.8]]) + taper([[100 + d * 22, 82, 3.6], [100 + d * 13, 106, 2.8]]) + taper([[100 + d * 13, 106, 2.6], [100 + d * 20, 124, 1.8]]) + `M${100 + d * 22 - 3} 82a3 3 0 1 0 6 0a3 3 0 1 0 -6 0Z M${100 + d * 13 - 2.4} 106a2.4 2.4 0 1 0 4.8 0a2.4 2.4 0 1 0 -4.8 0Z M${100 + d * 20 - 6} 127l3 -4l3 1l3 -1l3 4Z`;
  const hedron = (x, y, w, h) => [path(`M${x} ${y - h}L${x + w} ${y}L${x} ${y + h * 0.4}L${x - w} ${y}Z`, '#3a2a4a'), stroke(`M${x} ${y - h}L${x} ${y + h * 0.4}M${x - w} ${y}L${x + w} ${y}`, 0.6, '#d8b8ff', 'opacity=".8"'), path(`M${x} ${y - h}L${x + w} ${y}L${x} ${y + h * 0.4}L${x - w} ${y}Z`, 'none', 'stroke="#c8a0ff" stroke-width=".8" filter="url(#soft)"')];
  return svg(defs(E_SKY, '#e8d8ff'), [
    rect('url(#sky)'), pool('g', 100, 56, 50, '#c8a0ff', 0.6),
    ground(128, SIL), ...hedron(30, 112, 10, 18), ...hedron(170, 108, 12, 22), ...hedron(52, 122, 6, 9),
    path(head + leg(-1) + leg(1) + tentacles(100, 60, 5, 20, 2), '#ece4f2'),
    stroke('M84 28L100 22L116 28M82 36L100 29L118 36M82 44L100 37L118 44', 1.4, '#a898b8'), stroke('M90 58l4 6M110 58l-4 6M100 56v8', 0.8, '#a898b8'),
    specks(R, 20, 30, 20, 170, 110, '#e8d8ff', 0.3, 0.9, 0.6),
  ]);
}

/** Eldrazi token: a colossal eldrazi titan towering over a ruined city, its bone-plated head crowned with spikes, its legs and a curtain of tendrils reaching down among broken towers. */
export function keldrazi() {
  const R = rng(98003);
  const towers = [[4, 90, 18], [28, 74, 14], [48, 96, 12], [146, 84, 14], [166, 68, 16], [186, 92, 16]];
  const broken = ([x, y, w]) => `M${x} 146V${y + 8}l${r1(w * 0.2)} -8l${r1(w * 0.2)} 5l${r1(w * 0.25)} -2l${r1(w * 0.15)} 9l${r1(w * 0.2)} -3V146Z`;
  return svg(defs([[0, '#04020a'], [0.55, '#1e1030'], [1, '#6a3a5a']], '#e8d8ff'), [
    rect('url(#sky)'),
    path(towers.slice(0, 3).map(broken).join(''), '#1a0e26'),
    `<g transform="translate(100 2) scale(0.82) translate(-100 0)">${g('filter="url(#rim)"', [solid(smooth([[70, 60], [74, 30], [90, 14], [110, 14], [126, 30], [130, 60], [116, 70], [84, 70]]) + 'M80 24L72 8L86 18Z M94 14L96 -2L102 14Z M108 14L114 0L114 16Z M122 24L132 10L126 28Z' + tentacles(100, 68, 13, 96, 3) + taper([[84, 66, 9], [60, 110, 6], [52, 170, 3]]) + taper([[116, 66, 9], [140, 110, 6], [148, 170, 3]]))])}${stroke('M80 34L100 26L120 34M78 44L100 36L122 44M80 54L100 46L120 54', 1.4, '#c8b0e0', 'opacity=".7"')}</g>`,
    path(towers.slice(3).map(broken).join(''), '#140a1c'), path(towers.slice(0, 3).map(([x, y, w]) => `M${x + 3} ${y + 20}l${w * 0.4} -0.01M${x + 4} ${y + 34}l${w * 0.3} 0`).join(''), 'none', 'stroke="#ffb060" stroke-width="2.4" opacity=".7"'),
    path(towers.slice(3).map(([x, y]) => [0, 1, 2].map((k) => `M${x + 3} ${y + 16 + k * 10}h2v3h-2Z`).join('')).join(''), '#ffb060', 'opacity=".8"'),
    path('M-6 146V130H206V146Z', '#0e0614'), path(cloud(40, 128, 10) + cloud(160, 126, 12), '#6a4a6a', 'opacity=".5" filter="url(#smoke)"'),
    specks(R, 30, 0, 0, 200, 120, '#e8d8ff', 0.3, 0.9, 0.6),
  ]);
}

/** Shapeshifter token: a shapeshifter caught mid-change, a man's body with a wolf's head, snout and pointed ears, a clawed furred arm, silver light rippling down the line where the change runs. */
export function kshapeshifter() {
  const R = rng(98004);
  const b = hero(92, 124, 84, { build: 1.1, stance: 0.9, armL: [0.8, 0.8, 1.2, 1.4], armR: [0.8, 0.6, 1.6, 0.6] });
  const u = b.unit, [hx, hy] = b.head;
  const wolf = smooth([[hx - u * 0.9, hy + u * 0.6], [hx - u, hy - u * 0.4], [hx - u * 0.2, hy - u * 0.9], [hx + u * 0.6, hy - u * 0.5], [hx + u * 1.9, hy - u * 0.1], [hx + u * 1.9, hy + u * 0.3], [hx + u * 0.6, hy + u * 0.7], [hx, hy + u * 1.1]])
    + `M${r1(hx - u * 0.7)} ${r1(hy - u * 0.5)}l${r1(-u * 0.1)} ${r1(-u * 1.1)}l${r1(u * 0.7)} ${r1(u * 0.7)}Z M${r1(hx)} ${r1(hy - u * 0.7)}l${r1(u * 0.3)} ${r1(-u * 1.0)}l${r1(u * 0.4)} ${r1(u * 1.0)}Z`;
  const [rx, ry] = b.hands.R;
  const claws = `M${r1(rx)} ${r1(ry)}l6 -2l-4 3l6 0l-6 2l4 2l-6 -1Z` + Array.from({ length: 5 }, (_, i) => `M${r1(hx + u * 0.4 + i * 2)} ${r1(b.shoulderY + i * u * 0.6)}l4 -1l-3 3Z`).join('');
  return svg(defs(C_SKY, '#e8f0ff'), [
    rect('url(#sky)'), circ(150, 34, 12, '#f0f4ff', 'filter="url(#soft)"'),
    ground(124, '#2a2a30'),
    g('filter="url(#rim)"', [fig(b), path(wolf + claws, SIL)]),
    circ(hx + u * 0.6, hy - u * 0.1, 1, '#ffe060'),
    stroke(`M${r1(hx)} ${r1(hy - u * 1.6)}Q${r1(hx - u * 0.6)} ${r1(b.shoulderY + u)} ${r1(hx + u * 0.2)} ${r1(b.waistY)}T${r1(hx)} ${r1(b.ground - u)}`, 1.4, '#d8e8ff', 'opacity=".9" filter="url(#soft)"'),
    specks(R, 20, 20, 20, 180, 110, '#e8f0ff', 0.3, 0.9, 0.6),
  ]);
}

/** Dog token: a loyal hound standing alert on a hill at dawn, deep chest, a long muzzle with a clear stop and a long hanging ear, tail out, a farmhouse with a roof and chimney behind. */
export function kdog() {
  const R = rng(98005);
  const dog = smooth([[-22, -2], [-20, -11], [-6, -12], [6, -14], [14, -10], [16, 2], [6, 7], [-8, 2], [-20, 2]]) + taper([[10, -10, 7], [16, -20, 5]])
    + 'M11 -24a6.5 5.5 0 1 0 13 0a6.5 5.5 0 1 0 -13 0Z' + 'M21 -26.5Q29 -26 33 -23.5Q36 -21 34.5 -18Q29 -14.5 21 -16.5Z' + 'M13 -27.5Q6.5 -24.5 8.5 -13Q13 -10.5 17 -16Q18.5 -22 16 -27.5Z'
    + [[-18, -3, -4], [-11, 3, 3], [7, -2, -3], [13, 3, 5]].map(([x, b, st]) => taper([[x, -4, 6.4], [x + b, 8, 3.4], [x + st, 17, 2.4]]) + `M${x + st - 2} 16q3 -1 6 1v1h-6Z`).join('') + taper([[-20, -6, 2.6], [-32, -10, 1.8], [-38, -12, 0.6]]);
  return svg(defs(W_SKY, '#fff0c0'), [
    rect('url(#sky)'), pool('sun', 150, 70, 40, '#fff4d0', 0.9),
    ridge(R, 100, 3, 5, '#c8a060'), path('M160 102V84h30v18Z M156 86l19 -14l19 14Z M184 76v-8h4v11Z', '#7a5a3a'), path('M170 88h5v5h-5Z', '#ffe0a0'),
    g('filter="url(#rim)"', [at(90, 98, 1.6, dog), ground(126, SIL)]),
    stroke('M110.8 54Q100.4 58.8 103.6 77.2Q110.8 81.2 117.2 72.4Q119.6 62.8 115.6 54', 0.8, '#fff0c0', 'opacity=".8"'),
    eye(126, 58, 0.9, '#ffd040'),
    specks(R, 14, 20, 20, 180, 110, '#fff0c0', 0.3, 0.9, 0.6),
  ]);
}

/** Monkey token: a monkey swinging from a jungle vine, one long arm gripping the vine, a round head with big ears and a short muzzle, a hunched furry body and a long tail curled in a spiral for balance. */
export function kmonkey() {
  const R = rng(98006);
  const m = smooth([[-8, -6], [-9, -18], [-2, -26], [6, -24], [8, -14], [4, -4], [-2, -2]])
    + 'M-4 -32a7 6.5 0 1 0 14 0a7 6.5 0 1 0 -14 0Z' + smooth([[6, -32], [12, -32], [15, -28], [12, -25], [6, -26]]) + 'M-6 -36a3.4 3.4 0 1 0 6.8 0a3.4 3.4 0 1 0 -6.8 0Z' + taper([[2, -27, 3], [4, -24, 3]])
    + taper([[4, -22, 3], [10, -34, 2.4], [13, -44, 2]]) + 'M10 -47a3.4 3.4 0 1 0 6.8 0a3.4 3.4 0 1 0 -6.8 0Z' + taper([[-6, -20, 2.8], [-14, -14, 2.2], [-16, -6, 1.8]])
    + taper([[-4, -6, 3.4], [-10, 2, 2.6], [-6, 10, 2]]) + taper([[3, -6, 3.4], [10, 0, 2.6], [8, 9, 2]])
    + taper([[-6, -6, 2.2], [-16, 0, 1.8], [-24, -4, 1.6], [-26, -14, 1.4], [-20, -20, 1.1], [-14, -16, 0.9], [-17, -11, 0.6]]);
  return svg(defs(G_SKY, '#e8ffb0'), [
    rect('url(#sky)'), g('opacity=".55"', [oak(R, 30, 130, 60, '#1a4018'), oak(R, 170, 130, 70, '#1a4018')]),
    g('filter="url(#rim)"', [stroke('M-6 10Q100 30 206 6', 3), at(100, 86, 1.6, m)]),
    circ(109, 33, 1, '#ffd040'),
    specks(R, 20, 20, 20, 180, 120, '#e8ffb0', 0.3, 1, 0.7),
  ]);
}

/** Pirate token: a pirate in a three-cornered hat with a curved cutlass raised on the deck of a ship, sails and rigging behind and the sea at sunset. */
export function kpirate() {
  const R = rng(98007);
  const b = hero(96, 122, 84, { build: 1.1, stance: 1.1, armL: [0.8, 0.6, 1.2, 1.2], armR: [0.8, -0.8, 1.0, -2.0] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R;
  const hat = `M${r1(hx - u * 1.5)} ${r1(hy - u * 0.9)}Q${r1(hx - u * 0.6)} ${r1(hy - u * 0.4)} ${r1(hx)} ${r1(hy - u * 0.3)}Q${r1(hx + u * 0.6)} ${r1(hy - u * 0.4)} ${r1(hx + u * 1.5)} ${r1(hy - u * 0.9)}Q${r1(hx + u * 0.8)} ${r1(hy - u * 0.6)} ${r1(hx + u * 0.6)} ${r1(hy - u * 1.3)}Q${r1(hx)} ${r1(hy - u * 1.9)} ${r1(hx - u * 0.6)} ${r1(hy - u * 1.3)}Q${r1(hx - u * 0.8)} ${r1(hy - u * 0.6)} ${r1(hx - u * 1.5)} ${r1(hy - u * 0.9)}Z`;
  const saber = `M${r1(rx - 1)} ${r1(ry - 2)}Q${r1(rx + 14)} ${r1(ry - 14)} ${r1(rx + 10)} ${r1(ry - 34)}Q${r1(rx + 20)} ${r1(ry - 14)} ${r1(rx + 2)} ${r1(ry + 1)}Z M${r1(rx - 4)} ${r1(ry - 1)}q4 -6 8 -2q-2 4 -8 2Z`;
  return svg(defs(R_SKY, '#ffc080'), [
    rect('url(#sky)'), circ(40, 94, 14, '#ffd080', 'filter="url(#soft)"'),
    path('M-6 100H206V146H-6Z', '#3a2030'),
    stroke('M150 122V10M150 30H186M150 70H190', 2, '#2a140a'), path('M152 32Q180 46 184 32V68Q170 74 152 68Z', '#e8d0a0', 'opacity=".9"'), stroke('M150 10L196 60M150 10L120 60', 0.6, '#2a140a'),
    path('M-6 122H206V146H-6Z', '#2a140a'), stroke('M-6 122H206', 1, '#6a3a1a'),
    g('filter="url(#rim)"', [path(cape(b, -1, 0.8, 0.4), SIL), fig(b), path(hat, SIL), path(saber, SIL)]),
    stroke(`M${r1(rx + 3)} ${r1(ry - 6)}Q${r1(rx + 14)} ${r1(ry - 16)} ${r1(rx + 11)} ${r1(ry - 30)}`, 0.7, '#fff0d0', 'opacity=".8"'),
    specks(R, 16, 20, 20, 180, 110, '#ffd0a0', 0.3, 0.9, 0.6),
  ]);
}

/** Mite token: a tiny armored mite, a carapace of three riveted metal plates over a fleshy body, skittering on six pointed jointed legs across an oil-stained foundry floor beneath big gears and a glowing crucible. */
export function kmite() {
  const R = rng(98008);
  const plates = [[-12, -6, -4], [-4, -14, 4], [4, -6, 12]].map(([x0, top, x1]) => `M${x0} -2Q${x0 - 1} ${top + 2} ${(x0 + x1) / 2} ${top - 2}Q${x1 + 1} ${top + 2} ${x1} -2Z`).join('');
  const mite = smooth([[-13, 0], [-12, -6], [0, -10], [12, -6], [16, -2], [10, 2], [-8, 2]]) + plates + [-8, 0, 8].map((x, i) => taper([[x - 1, -2, 1.8], [x - 8 + i * 2, -9, 1.4], [x - 12 + i * 4, 6, 0.4]]) + taper([[x + 1, -2, 1.8], [x + 6 + i * 2, -9, 1.4], [x + 8 + i * 3, 6, 0.4]])).join('') + 'M14 -6L22 -9L16 -2Z';
  const gear = (x, y, r) => path(Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return `${i ? 'L' : 'M'}${r1(x + Math.cos(a) * r)} ${r1(y + Math.sin(a) * r)}L${r1(x + Math.cos(a + 0.16) * r * 1.18)} ${r1(y + Math.sin(a + 0.16) * r * 1.18)}L${r1(x + Math.cos(a + 0.36) * r * 1.18)} ${r1(y + Math.sin(a + 0.36) * r * 1.18)}`; }).join('') + 'Z', '#2a2a30');
  const sx = (x) => r1(100 + x * 1.8), sy = (y) => r1(104 + y * 1.8);
  return svg(defs([[0, '#141418'], [0.55, '#3a3a40'], [1, '#6a5a4a']], '#e0e8f0'), [
    rect('url(#sky)'), pool('lamp', 160, 70, 50, '#ff9040', 0.6),
    gear(34, 46, 30), circ(34, 46, 8, '#3a3a40'), gear(86, 22, 18), circ(86, 22, 5, '#3a3a40'), path('M144 60h32l-5 36h-22Z', '#2a2a30'), path('M146 60h28l-2 7h-24Z', '#ffa040'), stroke('M150 96l-6 14M170 96l6 14', 2, '#2a2a30'),
    ground(110, '#24242a'), path('M50 120Q90 112 140 118Q100 126 50 120Z', '#08080c'), stroke('M66 119q20 -3 40 0', 0.6, '#6a5a8a', 'opacity=".7"'),
    g('filter="url(#rim)"', [at(100, 104, 1.8, mite)]),
    stroke(`M${sx(-4)} ${sy(-2)}V${sy(-8)}M${sx(4)} ${sy(-2)}V${sy(-8)}`, 0.6, '#8a9aa8'),
    ...[[-10, -5], [-6, -6], [-2, -11], [2, -11], [6, -5], [10, -5]].map(([x, y]) => circ(sx(x), sy(y), 0.9, '#c8d8e8')),
    circ(sx(17), sy(-4), 1.3, '#ff5040'),
    specks(R, 14, 20, 20, 180, 110, '#e0e8f0', 0.3, 0.9, 0.5),
  ]);
}

/** Horse token: a horse galloping free across a grassy plain at sunrise, mane and tail streaming. */
export function khorse() {
  const R = rng(98009);
  const h = horseRider(100, 124, 1.0, { rider: false });
  return svg(defs(W_SKY, '#fff0c0'), [
    rect('url(#sky)'), circ(150, 90, 14, '#fff4d0', 'filter="url(#soft)"'), ridge(R, 104, 2, 5, '#c8a060'),
    ground(124, '#6a5030'),
    g('filter="url(#rim)"', [h.svg]), h.detail,
    specks(R, 14, 20, 20, 180, 110, '#fff0c0', 0.3, 0.9, 0.6),
  ]);
}

/** Frog token: a squat frog sitting on a big lily pad in a misty pond, a wide flat head with two bulging eyes on top, both front legs braced, back legs folded tight under its body and its throat puffed out. */
export function kfrog() {
  const R = rng(98010);
  const frog = smooth([[-20, 4], [-22, -4], [-14, -12], [0, -16], [14, -16], [26, -12], [30, -6], [24, 0], [8, 4]])
    + 'M2 -18a5.4 5.4 0 1 0 10.8 0a5.4 5.4 0 1 0 -10.8 0Z' + 'M12 -18a4.6 4.6 0 1 0 9.2 0a4.6 4.6 0 1 0 -9.2 0Z'
    + 'M-22 0a12 8 0 1 0 24 0a12 8 0 1 0 -24 0Z' + 'M-16 6L4 5L8 8L-14 9Z'
    + taper([[16, -2, 3.4], [18, 8, 2.6]]) + 'M14 7.6h9l1 1.6h-10Z' + taper([[22, -2, 3], [25, 8, 2.4]]) + 'M22 7.6h8l1 1.6h-9Z';
  return svg(defs([[0, '#1a3a3a'], [0.55, '#4a7a6a'], [1, '#a8c8a0']], '#e0ffd0'), [
    rect('url(#sky)'), path(cloud(40, 90, 30) + cloud(160, 86, 26), '#e0ffe8', 'opacity=".45" filter="url(#smoke)"'),
    path('M-6 100H206V146H-6Z', '#1e4a4a'), stroke('M20 132q20 -3 40 0M150 134q20 -3 40 0', 0.8, '#a8d8c8', 'opacity=".6"'),
    path('M30 124Q100 108 170 124Q100 140 30 124Z', '#3a8a3a'), stroke('M100 124L114 116', 1.2, '#1e4a4a'),
    g('filter="url(#rim)"', [at(96, 114, 1.8, frog)]),
    `<ellipse cx="146" cy="109" rx="6" ry="4.4" fill="#c8e0a0" opacity=".85"/>`,
    circ(110, 81, 2.4, '#ffd040'), circ(111, 81, 1.1, '#1a1a0a'), circ(126, 81, 2, '#ffd040'), circ(127, 81, 1, '#1a1a0a'),
    stroke('M130 104q8 2 14 -2', 0.6, '#a8c8a0', 'opacity=".7"'),
    specks(R, 14, 20, 20, 180, 110, '#e0ffd0', 0.3, 0.9, 0.6),
  ]);
}

/** Turtle token: a great sea turtle gliding through sunlit blue water on broad paddle flippers, its shell patterned with plates. */
export function kturtle() {
  const R = rng(98011);
  const t = smooth([[-26, 0], [-20, -14], [0, -20], [20, -14], [26, 0], [0, 4]]) + smooth([[24, -6], [32, -10], [40, -6], [36, 0], [26, 0]])
    + smooth([[12, -12], [24, -22], [40, -28], [38, -22], [20, -6]]) + smooth([[10, 0], [22, 8], [32, 14], [24, 4]]) + smooth([[-14, -10], [-26, -18], [-34, -18], [-22, -6]]) + smooth([[-12, 0], [-24, 8], [-30, 8], [-20, 2]]) + 'M-26 -2l-8 2l8 2Z';
  return svg(defs([[0, '#2a8ac8'], [0.55, '#1a5a9a'], [1, '#0a2a5a']], '#e0f8ff'), [
    rect('url(#sky)'), beam(80, -2, 70, 140, 8, 30, '#e0f8ff', 0.25), beam(130, -2, 140, 140, 6, 26, '#e0f8ff', 0.2),
    g('filter="url(#rim)"', [at(96, 76, 2, t)]),
    stroke('M60 70L72 56L96 50L120 56L132 70M72 56L80 70M96 50V72M120 56L112 70M66 76H126', 0.9, '#6a9aaa', 'opacity=".8"'), eye(166, 64, 1, '#e8f8ff'),
    ...Array.from({ length: 8 }, () => circ(between(R, 150, 190), between(R, 20, 60), between(R, 0.8, 2), 'none', 'stroke="#e8f8ff" stroke-width=".5"')),
    specks(R, 20, 20, 20, 180, 130, '#e0f8ff', 0.3, 0.9, 0.6),
  ]);
}

/** Crab token: a big crab raising both claws on a wet beach rock, the tide washing in behind it. */
export function kcrab() {
  const R = rng(98012);
  const crab = smooth([[-20, 0], [-18, -10], [0, -14], [18, -10], [20, 0], [0, 4]]) + [-1, 1].map((d) => taper([[d * 16, -8, 3], [d * 26, -18, 2.6], [d * 28, -30, 2.4]]) + `M${d * 22} -34Q${d * 34} -42 ${d * 36} -30Q${d * 30} -34 ${d * 28} -28Z M${d * 22} -34L${d * 26} -26L${d * 30} -30Z` + [0, 6, 12].map((o) => `M${d * (8 + o)} 0L${d * (16 + o)} 10L${d * (14 + o)} 10L${d * (6 + o)} 2Z`).join('')).join('') + 'M-6 -14l-2 -6l3 2Z M6 -14l2 -6l-3 2Z';
  return svg(defs(U_SKY, '#e0f4ff'), [
    rect('url(#sky)'), pool('sun', 160, 30, 30, '#fff8d8', 0.8),
    path('M-6 96Q60 92 120 98T206 94V146H-6Z', '#3a8ad0'), path('M-6 112Q60 106 120 114T206 108V146H-6Z', '#e8d8b0'),
    g('filter="url(#rim)"', [path('M60 130Q100 112 140 130Z', SIL), at(100, 114, 1.9, crab)]),
    circ(87, 84, 1.2, '#ffd040'), circ(113, 84, 1.2, '#ffd040'),
    specks(R, 14, 20, 20, 180, 110, '#ffffff', 0.3, 0.9, 0.6),
  ]);
}

/** Unicorn token: a white unicorn rearing up in a moonlit glade, a long glowing spiral horn on its forehead. */
export function kunicorn() {
  const R = rng(98013);
  const h = horseRider(96, 124, 0.95, { rider: false });
  const horn = 'M131 64L152 42L134 67Z';
  return svg(defs([[0, '#141a3a'], [0.55, '#4a5a8a'], [1, '#a8b8d8']], '#ffffff'), [
    rect('url(#sky)'), moon(40, 30, 10, '#f4f8ff', 2.4),
    g('opacity=".6"', [oak(R, 20, 120, 50, '#1a2440'), oak(R, 180, 122, 54, '#1a2440')]),
    ground(124, '#1a2030'),
    `<g transform="translate(6 -6) rotate(-26 62 124)">${g('filter="url(#rim)"', [h.svg])}${pool('horn', 146, 50, 14, '#e0e8ff', 0.8)}${path(horn, '#f4f4ff')}${stroke('M136 61l3 1M140 56l3 1M144 52l2 1M148 47l2 1', 0.6, '#8a9ac8')}</g>`,
    specks(R, 30, 20, 20, 180, 110, '#ffffff', 0.3, 1, 0.8),
  ]);
}

/** Griffin token: a griffin landing on a crag, an eagle's head with a hooked beak, a lion's body with clawed paws and a tufted tail, both wings flared from the shoulders. */
export function kgriffin() {
  const R = rng(98014);
  const body = smooth([[-26, 0], [-24, -12], [-8, -16], [10, -18], [18, -10], [16, 2], [-20, 4]])
    + smooth([[10, -16], [12, -26], [20, -32], [28, -32], [34, -28], [40, -26], [42, -21], [39, -18], [37, -22], [31, -20], [24, -14]])
    + [[-20, -1, 0], [-12, 1, 0], [8, 1, 1], [14, -1, 1]].map(([x, d, front]) => taper([[x, -4, 6], [x + d * 2, 8, 3.6], [x + d * 3, 17, 2.6]]) + `M${x + d * 3 - 3} 16h6l${front ? 3 : 1} 2l-2 0l-1 -1l-1 1l-1 -1l-1 1h-3Z`).join('')
    + taper([[-24, -6, 2.4], [-36, -4, 1.6], [-42, 4, 1]]) + 'M-46 2q2 -4 6 -2q-1 6 -6 6Z';
  const wings = spreadWing(116, 84, 70, 54, -1, 7) + spreadWing(122, 82, 54, 60, 1, 6);
  return svg(defs([[0, '#2a3a6a'], [0.55, '#8a8ab0'], [1, '#f0d8b0']], '#fff0d0'), [
    rect('url(#sky)'), pool('sun', 160, 30, 34, '#fff4d0', 0.8),
    peaks(R, 120, 20, 40, 5, '#6a6a80'),
    g('filter="url(#rim)"', [solid(wings), at(100, 106, 1.5, body), path('M50 146L70 130L100 128L130 130L150 146Z', SIL)]),
    eye(141, 59, 0.9, '#ffd040'),
    specks(R, 14, 20, 20, 180, 110, '#fff0d0', 0.3, 0.9, 0.6),
  ]);
}

/** Wall token: a massive stone wall of fitted blocks barring a mountain pass, banners on its battlements, the sky clear beyond. */
export function kwall() {
  const R = rng(98015);
  return svg(defs(W_SKY, '#fff0c0'), [
    rect('url(#sky)'), peaks(R, 70, 20, 50, 4, '#b88a60'),
    g('filter="url(#rim)"', [path('M-6 146V58h12v-6h12v6h12v-6h12v6h12v-6h12v6h12v-6h12v6h12v-6h12v6h12v-6h12v6h12v-6h12v6h12v-6h12v6h12V146Z', SIL)]),
    stroke('M-6 74H206M-6 90H206M-6 106H206M-6 122H206M-6 138H206', 0.8, '#3a2a1a'),
    stroke(Array.from({ length: 22 }, (_, i) => `M${-6 + (i % 11) * 20 + (Math.floor(i / 11) % 2) * 10} ${58 + Math.floor(i / 11) * 16}v16`).join(''), 0.8, '#3a2a1a'),
    ...[30, 100, 170].map((x) => stroke(`M${x} 52V34`, 1) + path(`M${x} 34h12l-3 4 3 4h-12Z`, '#c83a2a')),
    specks(R, 14, 20, 10, 180, 50, '#fff0c0', 0.3, 0.9, 0.6),
  ]);
}

/** Phoenix token: a phoenix of living flame rising with its fiery wings spread wide, trailing sparks across a dark red sky. */
export function kphoenix() {
  const R = rng(98016);
  const wings = spreadWing(94, 70, 76, 52, -1, 8) + spreadWing(106, 70, 76, 52, 1, 8);
  const body = smooth([[94, 70], [96, 56], [100, 50], [104, 56], [106, 70], [100, 86]]) + 'M100 50a5 5 0 1 0 .01 0Z'.replace('M100 50', 'M95 48') + 'M104 46l6 2l-5 2Z' + Array.from({ length: 5 }, (_, i) => `M100 84Q${90 + i * 5} 110 ${84 + i * 8} 130Q${96 + i * 2} 108 100 86Z`).join('');
  return svg(defs(R_SKY, '#ffe0a0'), [
    rect('url(#sky)'), pool('core', 100, 70, 70, '#ffb040', 0.7),
    g('filter="url(#glow)" opacity=".8"', [solid(wings + body, '#ff7a1a')]), solid(wings + body, 'url(#fire)'),
    circ(98, 48, 1.2, '#fff8d0'),
    specks(R, 50, 0, 20, 200, 140, '#ffd080', 0.3, 1.2, 0.9),
  ]);
}

/** Avatar token: a towering avatar of radiant power, a faceless robed figure with arms spread and a blazing halo, standing over the clouds. */
export function kavatar() {
  const R = rng(98017);
  const b = hero(100, 126, 106, { build: 1.1, robe: 1, armL: [1.2, -0.5, 2.3, -1.0], armR: [1.2, -0.5, 2.3, -1.0] });
  const [hx, hy] = b.head;
  return svg(defs([[0, '#e8a050'], [0.5, '#ffe8b0'], [1, '#fffaf0']], '#ffffff'), [
    rect('url(#sky)'), rays(hx, hy, 14, 140, 30, '#fff4c8', 2, 0.35),
    `<circle cx="${hx}" cy="${hy}" r="16" fill="none" stroke="#ffd860" stroke-width="3"/>`, pool('halo', hx, hy, 24, '#fff4c0', 0.8),
    g('filter="url(#rim)"', [fig(b), path(cowl(b), SIL)]),
    path(cloud(30, 128, 30) + cloud(100, 134, 44) + cloud(170, 128, 30), '#ffffff', 'opacity=".95" filter="url(#soft)"'),
    specks(R, 20, 20, 20, 180, 120, '#fff6d0', 0.3, 1, 0.8),
  ]);
}

/** Samurai token: a samurai in lacquered armor and a helmet with a golden crescent crest, both hands gripping the hilt of a long gleaming katana held up and out in front, cherry petals falling. */
export function ksamurai() {
  const R = rng(98018);
  const b = hero(84, 124, 86, { build: 1.2, stance: 1.2, armL: [-0.6, 1.1, -1.6, 1.5], armR: [0.4, 1.1, 0.5, 1.5] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const kx = (lx + rx) / 2, ky = (ly + ry) / 2;
  const kab = `M${r1(hx - u * 0.6)} ${r1(hy + u * 0.3)}V${r1(hy - u * 0.4)}Q${r1(hx)} ${r1(hy - u * 1.0)} ${r1(hx + u * 0.6)} ${r1(hy - u * 0.4)}V${r1(hy + u * 0.3)}Z M${r1(hx - u * 1.3)} ${r1(hy + u * 0.4)}L${r1(hx)} ${r1(hy - u * 0.2)}L${r1(hx + u * 1.3)} ${r1(hy + u * 0.4)}L${r1(hx)} ${r1(hy + u * 0.1)}Z`;
  const crest = `M${r1(hx - u * 1.0)} ${r1(hy - u * 1.15)}Q${r1(hx)} ${r1(hy - u * 0.0)} ${r1(hx + u * 1.0)} ${r1(hy - u * 1.15)}Q${r1(hx)} ${r1(hy - u * 0.4)} ${r1(hx - u * 1.0)} ${r1(hy - u * 1.15)}Z`;
  const grip = `M${r1(kx - 6)} ${r1(ky + 6)}L${r1(kx - 3)} ${r1(ky + 8)}L${r1(kx + 5)} ${r1(ky - 4)}L${r1(kx + 2)} ${r1(ky - 6)}Z`;
  const katana = `M${r1(kx + 3)} ${r1(ky - 6)}Q${r1(kx + 28)} ${r1(ky - 34)} ${r1(kx + 54)} ${r1(ky - 58)}Q${r1(kx + 32)} ${r1(ky - 30)} ${r1(kx + 6)} ${r1(ky - 3)}Z`;
  return svg(defs([[0, '#3a1a2a'], [0.55, '#c86a6a'], [1, '#f8d8c8']], '#ffe8e0'), [
    rect('url(#sky)'), circ(156, 50, 16, '#ffe0d0', 'filter="url(#soft)"'),
    g('opacity=".7"', [oak(R, 26, 112, 56, '#3a1a24')]),
    ground(124, '#2a141a'),
    g('filter="url(#rim)"', [fig(b), path(pauldrons(b, 0.9), SIL), path(kab + grip, SIL)]),
    path(katana, '#e8f0ff', 'filter="url(#soft)" opacity=".6"'), path(katana, '#f4f8ff'), path(`M${r1(kx + 1)} ${r1(ky - 4)}l8 -3l-1 3l-8 3Z`, '#c89a3a'),
    path(crest, '#f0c040'),
    ...Array.from({ length: 16 }, () => { const x = between(R, 10, 190), y = between(R, 10, 120); return path(`M${r1(x)} ${r1(y)}q2 -2 4 0q-2 2 -4 0Z`, '#ffc0d0'); }),
    specks(R, 10, 20, 20, 180, 110, '#ffe8e0', 0.3, 0.9, 0.6),
  ]);
}

/** Ninja token: a masked ninja crouched on a moonlit rooftop ridge, a short blade drawn and throwing stars in hand. */
export function kninja() {
  const R = rng(98019);
  const b = hero(100, 112, 70, { build: 1.0, stance: 1.8, armL: [1.0, -0.2, 2.0, -0.6], armR: [0.8, 0.8, 1.6, 1.4] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R, [lx, ly] = b.hands.L;
  const star = (x, y) => path(`M${x} ${y - 3}l1 2l2 1l-2 1l-1 2l-1 -2l-2 -1l2 -1Z`, '#d8dce4');
  return svg(defs([[0, '#060a1a'], [0.55, '#1e2a4a'], [1, '#3a4a6a']], '#d8e4ff'), [
    rect('url(#sky)'), moon(56, 40, 20, '#e8eeff', 1.6),
    g('filter="url(#rim)"', [path('M-6 146L40 112H160L206 146Z', SIL), fig(b), path(`M${r1(hx - u * 0.55)} ${r1(hy + u * 0.4)}V${r1(hy - u * 0.4)}Q${r1(hx)} ${r1(hy - u * 0.9)} ${r1(hx + u * 0.55)} ${r1(hy - u * 0.4)}V${r1(hy + u * 0.4)}Z`, SIL), stroke(`M${r1(hx - u * 0.4)} ${r1(hy - u * 0.3)}L${r1(hx - u * 2)} ${r1(hy - u * 0.8)}`, 1.4), path(blade(rx, ry, 20, 14, 2), SIL)]),
    path(`M${r1(hx - u * 0.3)} ${r1(hy - u * 0.1)}h${r1(u * 0.6)}v${r1(u * 0.14)}h${r1(-u * 0.6)}Z`, '#e8eeff'),
    star(lx + 4, ly - 2), star(lx + 16, ly - 10), star(lx + 30, ly - 14),
    specks(R, 20, 0, 0, 200, 100, '#ffffff', 0.2, 0.7, 0.6),
  ]);
}

/** Rogue token: a hooded rogue slipping along a dark alley wall, a dagger held low and a stolen coin purse at the belt, lamplight behind. */
export function krogue() {
  const R = rng(98020);
  const b = hero(100, 122, 80, { build: 0.95, stance: 1.2, armL: [0.4, 1.0, 1.0, 1.4], armR: [0.6, 0.8, 1.4, 1.2] });
  const [rx, ry] = b.hands.R;
  return svg(defs([[0, '#0e0e1a'], [0.55, '#2a2a3a'], [1, '#5a4a3a']], '#ffd8a0'), [
    rect('url(#sky)'), pool('lamp', 160, 50, 50, '#ffc060', 0.7), circ(160, 50, 2.4, '#ffe0a0'),
    path('M-6 -2H60V122H-6Z', '#1a1a24'), stroke('M-6 20H60M-6 44H60M-6 68H60M-6 92H60M20 -2V20M40 20V44M20 44V68M40 68V92M20 92V122', 0.6, '#2a2a34'),
    ground(122, '#14141c'),
    g('filter="url(#rim)"', [path(cape(b, -1, 1.1, 0.3), SIL), fig(b), path(cowl(b), SIL), path(blade(rx, ry, 30, 14, 2), SIL), path(`M${r1(b.head[0] - 6)} ${r1(b.waistY + 2)}a3 3 0 1 0 .01 0Z`, SIL)]),
    circ(b.head[0] - 3, b.waistY + 3, 1, '#ffd040'),
    specks(R, 14, 20, 20, 180, 110, '#ffd8a0', 0.3, 0.9, 0.5),
  ]);
}

/** Assassin token: a cloaked assassin leaping down from a high wall with a curved blade, a red moon behind. */
export function kassassin() {
  const R = rng(98021);
  const b = hero(110, 100, 72, { build: 0.9, stance: 1.6, armL: [1.0, -0.8, 1.6, -2.0], armR: [1.0, 0.2, 2.0, 0.6] });
  const [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  return svg(defs([[0, '#140408'], [0.55, '#3a0a1a'], [1, '#6a1a2a']], '#ffb0b0'), [
    rect('url(#sky)'), moon(140, 40, 24, '#ff5a4a', 1.4),
    g('filter="url(#rim)"', [path('M-6 146V40H40V146Z M-6 40h6v-6h6v6h6v-6h6v6h6v-6h6v6h4Z', SIL), `<g transform="rotate(-18 110 100)">${path(cape(b, -1, 1.6, 0.8), SIL)}${fig(b)}${path(cowl(b), SIL)}${path(`M${r1(lx)} ${r1(ly)}Q${r1(lx + 10)} ${r1(ly - 10)} ${r1(lx + 18)} ${r1(ly - 4)}Q${r1(lx + 10)} ${r1(ly - 6)} ${r1(lx)} ${r1(ly + 2)}Z`, SIL)}${path(blade(rx, ry, 10, 12, 1.8), SIL)}</g>`, ground(136, SIL)]),
    specks(R, 16, 20, 20, 180, 120, '#ffb0b0', 0.3, 0.9, 0.6),
  ]);
}

/** Elemental token: a striding elemental of living stone and fire, a craggy boulder body and rock-lump head, glowing molten cracks all over it and flames rising from its shoulders. */
export function kelemental() {
  const R = rng(98022);
  const b = hero(100, 126, 96, { build: 1.5, stance: 1.0, armL: [1.0, 0.0, 1.8, -0.4], armR: [1.0, 0.4, 1.6, 1.0] });
  const u = b.unit, x = b.head[0], [hx, hy] = b.head, sy = b.shoulderY;
  const rocks = `M${r1(hx - u)} ${r1(hy + u * 0.6)}L${r1(hx - u * 1.1)} ${r1(hy - u * 0.4)}L${r1(hx - u * 0.4)} ${r1(hy - u * 1.1)}L${r1(hx + u * 0.5)} ${r1(hy - u * 0.9)}L${r1(hx + u * 1.1)} ${r1(hy - u * 0.2)}L${r1(hx + u * 0.8)} ${r1(hy + u * 0.7)}Z`
    + [[-1.8, 0.2], [1.8, 0.2], [-1.2, 2.2], [1.2, 2.4], [0, 1.4]].map(([dx, dy]) => { const cx = x + dx * u, cy = sy + dy * u, r = u * 0.75; return `M${r1(cx - r)} ${r1(cy)}L${r1(cx - r * 0.5)} ${r1(cy - r * 0.9)}L${r1(cx + r * 0.6)} ${r1(cy - r)}L${r1(cx + r)} ${r1(cy - r * 0.1)}L${r1(cx + r * 0.4)} ${r1(cy + r * 0.8)}L${r1(cx - r * 0.6)} ${r1(cy + r * 0.7)}Z`; }).join('');
  const cracks = `M${r1(x - u * 0.8)} ${r1(sy + u * 0.4)}L${r1(x - u * 0.2)} ${r1(b.waistY)}L${r1(x + u * 0.4)} ${r1(b.waistY + u * 0.6)}L${r1(x)} ${r1(b.hipY + u * 0.4)}M${r1(x + u * 0.8)} ${r1(sy + u * 0.6)}L${r1(x + u * 0.3)} ${r1(b.waistY - u * 0.3)}M${r1(x - u * 1.8)} ${r1(sy)}l${r1(u * 0.6)} ${r1(u * 0.8)}l${r1(-u * 0.3)} ${r1(u * 0.6)}M${r1(x + u * 1.6)} ${r1(sy + u * 0.2)}l${r1(-u * 0.4)} ${r1(u * 0.9)}M${r1(x - u * 0.5)} ${r1(b.hipY + u * 1.4)}l${r1(-u * 0.3)} ${r1(u * 1.2)}M${r1(x + u * 0.6)} ${r1(b.hipY + u * 1.6)}l${r1(u * 0.2)} ${r1(u * 1.2)}`;
  const fl = (cx, cy, s) => `M${r1(cx - 4 * s)} ${r1(cy)}Q${r1(cx - 6 * s)} ${r1(cy - 8 * s)} ${r1(cx - 1 * s)} ${r1(cy - 18 * s)}Q${r1(cx)} ${r1(cy - 10 * s)} ${r1(cx + 3 * s)} ${r1(cy - 14 * s)}Q${r1(cx + 6 * s)} ${r1(cy - 6 * s)} ${r1(cx + 4 * s)} ${r1(cy)}Z`;
  return svg(defs([[0, '#1a0a08'], [0.55, '#5a2414'], [1, '#d07030']], '#ffb070'), [
    rect('url(#sky)'), pool('heat', 100, 80, 70, '#ff7a30', 0.5),
    path(fl(x - u * 1.8, sy - u * 0.4, 1) + fl(x + u * 1.8, sy - u * 0.4, 0.9), 'url(#fire)'),
    g('filter="url(#rim)"', [fig(b), path(rocks, SIL)]),
    stroke(cracks, 2.4, '#ff7a20', 'filter="url(#soft)"'), stroke(cracks, 0.9, '#ffe080'),
    circ(hx - u * 0.3, hy, 1.2, '#ffd040'), circ(hx + u * 0.3, hy, 1.2, '#ffd040'),
    ground(126, '#1a0806'),
    specks(R, 30, 0, 20, 200, 130, '#ffb070', 0.3, 1, 0.8),
  ]);
}

/** Ooze token: a quivering green ooze with a glowing edge and dripping sides creeping across a dungeon floor, a large skull and a rusted helmet half-dissolved inside it. */
export function kooze() {
  const R = rng(98023);
  const body = 'M36 124Q30 96 56 86Q78 64 100 70Q132 62 152 84Q176 96 168 124Z';
  const drips = [[54, 90], [78, 72], [126, 70], [158, 92]].map(([x, y]) => `M${x - 3} ${y}q3 10 1 16q2 3 4 0q-1 -8 1 -16Z`).join('');
  return svg(defs([[0, '#0a1408'], [0.55, '#1e3a18'], [1, '#3a5a2a']], '#d0ffa0'), [
    rect('url(#sky)'), path('M-6 -2V100H206V-2Z', '#14200e'), stroke('M-6 30H206M-6 64H206M30 -2V30M90 30V64M150 -2V30M60 64V100M170 64V100', 0.8, '#24341c'),
    ground(100, '#121a0e'),
    path(body, '#d0ffa0', 'filter="url(#glow)" opacity=".7"'),
    path(body + drips, '#5ac030', 'opacity=".85"'),
    path('M48 120Q46 100 64 94Q84 80 100 84Q126 78 142 92Q158 100 154 120Z', '#9af060', 'opacity=".5"'),
    path('M72 98a10 9 0 1 1 20 0v6h-4v4h-12v-4h-4Z', '#ece4c8', 'opacity=".9"'), circ(78, 98, 2.4, '#3a6a20'), circ(86, 98, 2.4, '#3a6a20'), stroke('M80 106v2M84 106v2', 0.6, '#3a6a20'),
    stroke('M60 116L80 112M100 114l14 -4', 2, '#ece4c8', 'opacity=".9"'),
    path('M110 100a12 10 0 1 1 24 0v4h-24Z M106 104h32v3h-32Z', '#9a6a3a', 'opacity=".95"'), stroke('M122 92v12', 1, '#5a3a1a'),
    stroke(body, 1, '#e8ffb0', 'opacity=".8"'),
    path('M34 126Q100 118 170 126Q100 132 34 126Z', '#4aa030', 'opacity=".6"'),
    ...[[64, 84, 2], [140, 78, 1.6], [104, 74, 1.4]].map(([x, y, r]) => circ(x, y, r, 'none', 'stroke="#e8ffb0" stroke-width=".5"')),
    specks(R, 20, 40, 70, 160, 120, '#d0ffa0', 0.3, 0.9, 0.7),
  ]);
}

/** Thrull token: a hunched, grey-skinned thrull servant with an oversized bald head thrust forward and long arms dangling past its knees, shuffling through a dim temple undercroft. */
export function kthrull() {
  const R = rng(98024);
  const t = smooth([[84, 100], [78, 84], [84, 68], [100, 60], [114, 64], [118, 76], [108, 92], [98, 102]])
    + 'M112 72a10 9 0 1 0 20 0a10 9 0 1 0 -20 0Z' + 'M128 76l4 4l-5 1Z'
    + taper([[90, 98, 6], [84, 110, 4.4], [90, 122, 3.4]]) + 'M86 121h10l2 3h-12Z' + taper([[100, 98, 6], [106, 110, 4.4], [104, 122, 3.4]]) + 'M100 121h10l2 3h-12Z'
    + taper([[110, 68, 5], [120, 88, 3.6], [124, 112, 2.8]]) + 'M121 111l4 0l2 5l-2 -1l-1 3l-1 -3l-2 1Z' + taper([[94, 66, 5], [100, 88, 3.6], [100, 110, 2.8]]) + 'M97 109l4 0l1 5l-2 -1l-1 3l-1 -3l-2 1Z';
  return svg(defs(E_SKY, '#d8c8f0'), [
    rect('url(#sky)'), path('M30 -2V100H50V-2Z M150 -2V100H170V-2Z M30 30Q100 -10 170 30', '#1e1028'), pool('candle', 160, 70, 30, '#ffd080', 0.5),
    ground(124, '#140a1a'),
    g('filter="url(#rim)"', [solid(t)]),
    circ(127, 70, 1, '#ffd040'), stroke('M124 77q3 1 6 0', 0.5, '#8a7a9a'),
    specks(R, 16, 20, 20, 180, 110, '#d8c8f0', 0.3, 0.9, 0.6),
  ]);
}

/** Wizard token: a bearded wizard in a pointed hat raising a glowing staff, runes circling him in a dim tower study. */
export function kwizard() {
  const R = rng(98025);
  const b = hero(96, 122, 84, { build: 1.0, robe: 1, armL: [0.6, -0.8, 0.8, -2.0], armR: [0.7, 0.6, 1.2, 1.0] });
  const u = b.unit, [hx, hy] = b.head, sp = shaft(b.hands.L, -88, 20, 122 - b.hands.L[1]), [tx, ty] = sp.top;
  return svg(defs(U_SKY, '#d8f0ff'), [
    rect('url(#sky)'), path('M140 -2V100H206V-2Z', '#1e3050'), path('M150 20h20v26h-20Z', '#a8d8ff', 'opacity=".5"'),
    ground(122, '#14203a'),
    `<g filter="url(#glow)" opacity=".7">${glyph(96, 70, 40, '#8ad0ff', 10)}</g>`, glyph(96, 70, 40, '#d8f0ff', 10),
    g('filter="url(#rim)"', [fig(b), path(`M${r1(hx - u * 1.2)} ${r1(hy - u * 0.3)}H${r1(hx + u * 1.2)}L${r1(hx + u * 0.2)} ${r1(hy - u * 2.8)}Z`, SIL), path(`M${r1(hx - u * 0.4)} ${r1(hy + u * 0.3)}L${r1(hx)} ${r1(hy + u * 1.4)}L${r1(hx + u * 0.4)} ${r1(hy + u * 0.3)}Z`, SIL), stroke(sp.d, 1.8)]),
    circ(tx, ty, 3, '#e8f8ff'), pool('tip', tx, ty, 14, '#8ad0ff', 0.9),
    specks(R, 24, 20, 20, 180, 110, '#d8f0ff', 0.3, 0.9, 0.7),
  ]);
}

/** Scarecrow token: a ragged scarecrow on its pole in a harvest field at dusk, straw sticking out, crows circling. */
export function kscarecrow() {
  const R = rng(98026);
  return svg(defs([[0, '#2a1a30'], [0.55, '#a05a3a'], [1, '#f0c070']], '#ffd8a0'), [
    rect('url(#sky)'), circ(150, 90, 14, '#ffd080', 'filter="url(#soft)"'),
    path('M-6 104H206V146H-6Z', '#8a6a2a'), stroke('M-6 112H206M-6 122H206M-6 134H206', 0.8, '#6a4a1a'),
    g('filter="url(#rim)"', [stroke('M100 140V40M64 62H136', 3), path('M90 40Q100 26 110 40Q110 52 100 54Q90 52 90 40Z M82 36L100 22L118 36Z', SIL), path('M86 58L92 96L108 96L114 58Z', SIL), path('M64 62l-6 6l2 -8l-6 2Z M136 62l6 6l-2 -8l6 2Z', SIL)]),
    path('M95 44h3v3h-3Z M102 44h3v3h-3Z', '#ffa040'),
    ...[[40, 40], [60, 28], [160, 30]].map(([x, y]) => path(`M${x} ${y}q4 -3 8 0q4 -3 8 0q-4 1 -8 2q-4 -1 -8 -2Z`, SIL)),
    specks(R, 14, 20, 20, 180, 110, '#ffd8a0', 0.3, 0.9, 0.6),
  ]);
}

/** Shark token: a great shark cruising through deep blue water, its fin and jaws catching the light from above. */
export function kshark() {
  const R = rng(98027);
  const shark = smooth([[-40, 0], [-20, -10], [10, -12], [36, -6], [46, 0], [36, 6], [10, 10], [-20, 8]]) + 'M-40 0L-56 -14L-50 0L-56 12Z M2 -10L10 -26L16 -10Z M4 8L10 18L14 8Z M20 8L26 14L26 8Z';
  return svg(defs([[0, '#2a7ab8'], [0.55, '#14467a'], [1, '#06183a']], '#e0f4ff'), [
    rect('url(#sky)'), beam(100, -2, 90, 140, 10, 40, '#d8f4ff', 0.25),
    g('filter="url(#rim)"', [at(98, 70, 1.8, shark)]),
    path('M166 76Q174 80 180 76', 'none', 'stroke="#e8f8ff" stroke-width="1"'), eye(160, 68, 1, '#e8f8ff'), stroke('M150 66v6M146 66v6M142 66v6', 0.6, '#8ab0d0'),
    ...Array.from({ length: 8 }, () => circ(between(R, 20, 60), between(R, 20, 60), between(R, 0.8, 2), 'none', 'stroke="#e8f8ff" stroke-width=".5"')),
    specks(R, 20, 20, 20, 180, 130, '#e0f4ff', 0.3, 0.9, 0.6),
  ]);
}

/** Kraken token: a colossal kraken rising from a stormy sea, a great domed head with glaring eyes and many thick sucker-lined tentacles, two of them coiled tight round a ship's snapped mast. */
export function kkraken() {
  const R = rng(98028);
  const arm = (pts) => taper(pts);
  const arms = [
    [[60, 124, 13], [40, 96, 10], [24, 70, 7], [20, 48, 4.4], [30, 38, 2.6], [36, 46, 1]],
    [[76, 124, 12], [70, 98, 9], [56, 84, 6], [48, 64, 3.6], [56, 56, 1.4]],
    [[124, 124, 12], [134, 100, 9], [150, 96, 6.4], [162, 98, 4.6], [170, 90, 3.6], [160, 82, 3], [150, 80, 2.4]],
    [[136, 124, 12], [150, 110, 9], [166, 72, 6], [174, 62, 4.4], [164, 56, 3.4], [156, 60, 2.2], [160, 50, 1.6], [176, 44, 0.8]],
    [[96, 124, 10], [92, 108, 7]],
    [[48, 124, 12], [26, 108, 9], [8, 88, 6], [6, 70, 3.6], [14, 64, 1.4]],
    [[112, 124, 11], [108, 102, 8], [96, 96, 5], [88, 102, 2.4]],
  ].map(arm).join('');
  const head = smooth([[62, 124], [60, 80], [72, 44], [100, 30], [128, 44], [140, 80], [138, 124]]);
  const suck = [[26, 66], [22, 56], [42, 92], [50, 72], [146, 102], [156, 100], [162, 76], [168, 66]];
  return svg(defs([[0, '#0a1424'], [0.55, '#1e3a5a'], [1, '#4a6a8a']], '#c8e8ff'), [
    rect('url(#sky)'), path(cloud(40, 12, 30) + cloud(170, 8, 30), '#14203a', 'opacity=".9" filter="url(#soft)"'),
    zap(bolt(110, 2, 100, 26, 4), 1, '#8ac8ff', '#ffffff'),
    path('M-6 112Q60 106 120 114T206 108V146H-6Z', '#1a3a5a'),
    path('M166 124V44L169 36L170 44L173 38L174 48L176 42V124Z', '#4a2c14'), stroke('M167 46V124', 0.8, '#8a5a30'), path('M148 60L196 54L196 58L150 64Z', '#4a2c14'), path('M152 64L194 58L190 74L184 70L182 86L174 80L166 88L160 74L154 78Z', '#d8d0b8', 'opacity=".9"'),
    g('filter="url(#rim)"', [solid(head + arms)]),
    stroke('M152 96Q172 84 188 94M152 74Q172 62 188 72', 6, SIL, 'stroke-linecap="round"'), stroke('M154 93Q172 82 186 91M154 71Q172 60 186 69', 0.8, '#c8e8ff', 'opacity=".7"'),
    ...suck.map(([x, y]) => circ(x, y, 1.1, 'none', 'stroke="#8ab8d8" stroke-width=".5"')),
    eye(84, 76, 3.4, '#ffd040'), eye(116, 76, 3.4, '#ffd040'), stroke('M76 68l12 4M124 68l-12 4', 1.4, '#0a1424'),
    path('M-6 124Q60 118 120 126T206 120V146H-6Z', '#24507a', 'opacity=".9"'), path(cloud(60, 122, 8) + cloud(140, 124, 8), '#e8f8ff', 'opacity=".6" filter="url(#soft)"'),
    specks(R, 20, 0, 20, 200, 110, '#c8e8ff', 0.3, 0.9, 0.6),
  ]);
}

/** Whale token: a great whale breaching from the sea at dawn, its whole body clear of the water and bright spray flying off its broad tail flukes. */
export function kwhale() {
  const R = rng(98029);
  const whale = smooth([[-40, 6], [-30, -8], [0, -16], [30, -12], [44, -2], [40, 8], [10, 12], [-20, 12]]) + taper([[-38, 4, 6], [-52, -2, 4], [-60, -6, 2]]) + 'M-60 -6Q-70 -22 -80 -24Q-74 -14 -66 -6Q-76 2 -78 12Q-68 6 -58 -2Z M14 10L22 20L26 10Z';
  return svg(defs(U_SKY, '#e0f4ff'), [
    rect('url(#sky)'), pool('sun', 40, 50, 40, '#fff4d0', 0.8),
    path('M-6 104Q60 100 120 106T206 102V146H-6Z', '#2a70a8'),
    g('filter="url(#rim)"', [`<g transform="translate(112 72) rotate(-22) scale(1.25)">${solid(whale)}</g>`]),
    circ(156, 53, 1, '#e8f8ff'),
    path(cloud(22, 80, 6) + cloud(30, 92, 5) + cloud(14, 96, 4) + cloud(100, 108, 10) + cloud(120, 110, 8), '#ffffff', 'opacity=".9" filter="url(#soft)"'),
    ...Array.from({ length: 18 }, () => circ(between(R, 6, 44), between(R, 64, 104), between(R, 0.5, 1.4), '#ffffff')),
    path('M-6 114Q60 108 120 116T206 110V146H-6Z', '#3a8ac0', 'opacity=".8"'),
    specks(R, 20, 20, 20, 180, 110, '#ffffff', 0.3, 0.9, 0.6),
  ]);
}
