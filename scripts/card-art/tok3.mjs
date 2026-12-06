// Tokens, part 3: black and red creature tokens. One clear creature per picture, a dark rim-lit silhouette in a lit scene.
import { svg, lin, blur, rect, path, g, circ, rng, between, r1, ridge, peaks, specks, smooth, rimFilter, solid, eye, moon } from './kit.mjs';
import { taper } from './anatomy.mjs';
import { pool, stroke, fig, helmOf } from './spellkit.mjs';
import { cloud } from './pairs1.mjs';
import { blade, fireGrad, flames, membraneWing } from './pairs2.mjs';
import { hero, shaft, cape, pauldrons } from './pw5.mjs';

const SIL = '#0b0a0c';
const defs = (sky, rim, extra = []) => [lin('sky', sky), fireGrad(), rimFilter('rim', rim, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), ...extra];
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
const B_SKY = [[0, '#0a0614'], [0.55, '#2e1440'], [1, '#6a3a6a']];
const R_SKY = [[0, '#1a0606'], [0.55, '#7a1e10'], [1, '#f08a3a']];
const grave = (x, y, s, fill = '#3a2a48') => path(`M${x - 4 * s} ${y}V${y - 8 * s}Q${x} ${y - 13 * s} ${x + 4 * s} ${y - 8 * s}V${y}Z`, fill);
const hornsOn = (b, k = 1) => { const u = b.unit, [hx, hy] = b.head; return [-1, 1].map((d) => taper([[hx + d * u * 0.35, hy - u * 0.3, u * 0.38], [hx + d * u * 0.9 * k, hy - u * 0.9 * k, u * 0.26], [hx + d * u * 0.7 * k, hy - u * 1.7 * k, u * 0.1]])).join(''); };
const earsOn = (b, k = 1) => { const u = b.unit, [hx, hy] = b.head; return [-1, 1].map((d) => `M${r1(hx + d * u * 0.35)} ${r1(hy - u * 0.2)}L${r1(hx + d * u * (0.5 + k))} ${r1(hy - u * 0.6)}L${r1(hx + d * u * 0.45)} ${r1(hy + u * 0.2)}Z`).join(''); };

/* ------------------------------------------------------------------ black */

/** Zombie token: a hunched, shambling zombie in ragged clothes, both arms reaching stiffly straight out in front, lurching out of a misty graveyard under a sickly moon. */
export function kzombie() {
  const R = rng(96001);
  const b = hero(90, 124, 80, { build: 1.0, stance: 1.1, armL: [-1.1, 0.1, -2.4, 0.0], armR: [1.1, 0.2, 2.4, 0.2] });
  const u = b.unit, x = b.head[0];
  const rags = `M${r1(x - u * 0.9)} ${r1(b.hipY)}l${r1(u * 0.2)} ${r1(u * 0.9)}l${r1(u * 0.3)} ${r1(-u * 0.5)}l${r1(u * 0.3)} ${r1(u * 0.7)}l${r1(u * 0.3)} ${r1(-u * 0.6)}l${r1(u * 0.3)} ${r1(u * 0.8)}l${r1(u * 0.3)} ${r1(-u * 0.9)}Z`;
  const hands = [b.hands.L, b.hands.R].map(([hx, hy]) => `M${r1(hx)} ${r1(hy - 2)}l6 -1l-1 2l5 1l-5 1l2 2l-7 -1Z`).join('');
  return svg(defs(B_SKY, '#c8ffa0'), [
    rect('url(#sky)'), moon(150, 30, 10, '#d8f0b0', 2.4),
    grave(30, 118, 1.6), grave(56, 116, 1.2), grave(150, 118, 1.4), grave(176, 116, 1.6),
    path(cloud(40, 120, 30) + cloud(160, 122, 30), '#7a9a6a', 'opacity=".4" filter="url(#smoke)"'),
    ground(124, '#140c1a'),
    g('filter="url(#rim)"', [`<g transform="rotate(9 90 124)">${fig(b)}${path(rags, SIL)}${path(hands, SIL)}</g>`]),
    specks(R, 20, 20, 20, 180, 120, '#c8ffa0', 0.3, 0.9, 0.6),
  ]);
}

/** Rat token: a big plague rat with a long naked tail and red eyes crouched on a sewer ledge beside dripping pipes. */
export function krat() {
  const R = rng(96002);
  const rat = smooth([[-22, 0], [-24, -10], [-14, -18], [4, -20], [16, -16], [26, -10], [36, -6], [40, -4], [36, -1], [24, 2], [6, 4], [-14, 4]]) + 'M10 -18a5 5 0 1 0 .01 0Z M20 -16a4 4 0 1 0 .01 0Z' + taper([[-20, -2, 3], [-36, 2, 2], [-50, 0, 1.2], [-60, -6, 0.4]]) + taper([[12, 2, 3], [16, 8, 2]]) + taper([[-10, 2, 3], [-14, 8, 2]]) + taper([[24, 0, 2], [28, 6, 1.4]]);
  return svg(defs([[0, '#0a0a10'], [0.55, '#2a2030'], [1, '#4a3a3a']], '#d8b8ff'), [
    rect('url(#sky)'), pool('drain', 100, 40, 60, '#8a6aa0', 0.4),
    path('M-6 -2V60Q100 40 206 60V-2Z', '#1a1420'), stroke('M30 -2V40M160 -2V36', 6, '#2a2430'),
    path('M-6 100H206V146H-6Z', '#1a1418'), path('M-6 100H206V104H-6Z', '#3a3030'), path('M-6 118H206V146H-6Z', '#1e2a1e', 'opacity=".8"'),
    g('filter="url(#rim)"', [`<g transform="translate(110 100) scale(1.4)">${solid(rat)}</g>`]),
    circ(161, 91, 1.6, '#ff3030'), pool('eye', 161, 91, 5, '#ff3030', 0.8),
    stroke('M30 40v10M160 36v12', 1, '#8ab0c0', 'opacity=".6"'),
    specks(R, 14, 20, 20, 180, 110, '#c8b0ff', 0.3, 0.8, 0.5),
  ]);
}

/** Bat token: a bat with ragged membrane wings spread wide flying across a huge violet moon over a castle silhouette. */
export function kbat() {
  const R = rng(96003);
  const w1 = membraneWing(100, 66, 70, 22, -1), w2 = membraneWing(100, 66, 70, 22, 1);
  return svg(defs(B_SKY, '#d8b0ff'), [
    rect('url(#sky)'), moon(100, 66, 34, '#e8d8ff', 1.4),
    path('M-6 146V110h20v-14l6 -8 6 8v14h20V96l8 -12 8 12v14H160V100l6 -8 6 8v10h40V146Z', '#14081e'),
    g('filter="url(#rim)"', [path(w1.skin + w2.skin, SIL), path(smooth([[92, 64], [94, 56], [100, 52], [106, 56], [108, 64], [104, 78], [96, 78]]) + 'M94 56L92 46L98 54Z M106 56L108 46L102 54Z', SIL)]),
    stroke(w1.bones + w2.bones, 0.6, '#b080e0', 'opacity=".6"'),
    circ(97, 60, 1, '#ff4060'), circ(103, 60, 1, '#ff4060'),
    specks(R, 20, 0, 0, 200, 100, '#e8d8ff', 0.3, 0.8, 0.6),
  ]);
}

/** Vampire token: a pale-eyed vampire in a high-collared cape, one clawed hand raised, standing before a gothic window lit blood red. */
export function kvampire() {
  const R = rng(96004);
  const b = hero(100, 124, 86, { build: 1.0, stance: 0.6, armL: [0.8, -0.4, 1.2, -1.4], armR: [0.5, 0.9, 0.8, 1.6] });
  const u = b.unit, [hx, hy] = b.head, sY = b.shoulderY;
  const collar = [-1, 1].map((d) => `M${r1(hx + d * u * 0.3)} ${r1(sY + u * 0.1)}L${r1(hx + d * u * 1.15)} ${r1(hy - u * 1.0)}L${r1(hx + d * u * 0.8)} ${r1(hy - u * 0.1)}L${r1(hx + d * u * 0.9)} ${r1(sY - u * 0.05)}Z`).join('');
  return svg(defs([[0, '#0a0208'], [0.55, '#3a0a1e'], [1, '#6a1a2a']], '#ff9aa8'), [
    rect('url(#sky)'),
    path('M60 -2V90a40 40 0 0 1 80 0V-2Z', '#2a0810'), path('M66 90V40a34 34 0 0 1 68 0V90Z', '#c01830', 'opacity=".8"'), stroke('M100 6V90M66 50H134', 2, '#2a0810'),
    ground(124, '#12040a'),
    g('filter="url(#rim)"', [path(cape(b, 1, 1.4, 0.2), SIL), fig(b), path(collar, SIL), path(`M${r1(hx - u * 0.42)} ${r1(hy - u * 0.2)}Q${r1(hx)} ${r1(hy - u * 0.8)} ${r1(hx + u * 0.42)} ${r1(hy - u * 0.2)}L${r1(hx)} ${r1(hy - u * 0.05)}Z`, SIL)]),
    circ(hx - u * 0.18, hy, 0.8, '#ffe0e8'), circ(hx + u * 0.18, hy, 0.8, '#ffe0e8'),
    specks(R, 16, 20, 20, 180, 110, '#ff9aa8', 0.3, 0.8, 0.6),
  ]);
}

/** Germ token: a tiny pale writhing grub curled on a black altar stone, thin feelers waving, violet mist around it. */
export function kgerm() {
  const R = rng(96005);
  const grub = taper([[-10, 0, 5], [-4, -6, 6], [4, -6, 5.6], [9, -1, 4.4], [8, 5, 3], [3, 7, 1.6]]) + taper([[8, -5, 1], [14, -12, 0.7], [18, -10, 0.3]]) + taper([[6, -6, 1], [8, -15, 0.7], [12, -17, 0.3]]) + taper([[-10, 0, 1.2], [-16, -4, 0.8], [-20, 0, 0.3]]);
  return svg(defs(B_SKY, '#e0c0ff'), [
    rect('url(#sky)'), pool('mist', 100, 96, 40, '#a070e0', 0.6),
    g('filter="url(#rim)"', [path('M60 118L66 100H134L140 118Z', SIL), ground(118, SIL)]),
    path(grub, '#ece2f2', 'transform="translate(100 96) scale(1.3)"'),
    stroke('M94 92q2 -2 4 0M100 91q2 -2 4 0M106 92q2 -2 4 0', 0.6, '#b8a0c8', 'transform="translate(-4 0)"'),
    circ(110, 89, 1, '#3a1a4a'),
    path(cloud(60, 110, 20) + cloud(140, 112, 22), '#8a6ab0', 'opacity=".5" filter="url(#smoke)"'),
    specks(R, 20, 40, 40, 160, 110, '#e0c0ff', 0.3, 0.9, 0.7),
  ]);
}

/** Horror token: a horror of black tentacles and many gaping maws boiling up out of a jagged violet crack in the ground. */
export function khorror() {
  const R = rng(96006);
  const arms = Array.from({ length: 12 }, (_, i) => { const a = -Math.PI * (0.02 + (i / 11) * 0.96), l = 44 + (i % 3) * 10; return taper([[100, 96, 8], [100 + Math.cos(a) * l * 0.4, 96 + Math.sin(a) * l * 0.4, 5], [100 + Math.cos(a + 0.3) * l * 0.8, 96 + Math.sin(a + 0.3) * l * 0.8, 2.6], [100 + Math.cos(a + 0.6) * l, 96 + Math.sin(a + 0.6) * l, 0.4]]); }).join('');
  const maw = (x, y, s) => path(`M${x - 5 * s} ${y}Q${x} ${y + 6 * s} ${x + 5 * s} ${y}Q${x} ${y - 3 * s} ${x - 5 * s} ${y}Z`, '#3a0a4a') + stroke(`M${x - 3 * s} ${y}l${s} ${2 * s}M${x} ${y + s}l0 ${2 * s}M${x + 3 * s} ${y}l${-s} ${2 * s}`, 0.6, '#f0e0ff');
  return svg(defs([[0, '#050208'], [0.55, '#1a0a2a'], [1, '#3a1a4a']], '#c080ff'), [
    rect('url(#sky)'),
    g('filter="url(#rim)"', [solid(smooth([[74, 108], [76, 82], [90, 66], [110, 66], [124, 82], [126, 108]]) + arms), ground(116, SIL)]),
    path('M40 116L64 110L74 118L88 108L100 120L114 108L128 118L140 110L162 116L150 122L128 120L112 126L100 122L86 126L70 120Z', '#c080ff', 'filter="url(#soft)"'), path('M60 116L74 112L88 114L100 118L114 112L130 116L146 114L130 119L100 121L70 119Z', '#f0e0ff'),
    maw(94, 84, 1.4), maw(110, 92, 1), maw(86, 98, 0.9), maw(114, 76, 0.8),
    specks(R, 24, 20, 20, 180, 120, '#c080ff', 0.3, 0.9, 0.7),
  ]);
}

/** Demon token: a hulking horned demon with bat wings and a barbed tail rising from a hellish pit, eyes burning. */
export function kdemon() {
  const R = rng(96007);
  const b = hero(100, 128, 92, { build: 1.4, stance: 1.0, armL: [1.1, -0.2, 2.0, -0.6], armR: [1.1, -0.2, 2.0, -0.6] });
  const u = b.unit, w1 = membraneWing(b.head[0] - u * 0.6, b.shoulderY + 4, 70, 34, -1), w2 = membraneWing(b.head[0] + u * 0.6, b.shoulderY + 4, 70, 34, 1);
  return svg(defs([[0, '#0a0208'], [0.55, '#3a0a1a'], [1, '#a03020']], '#ff9a70'), [
    rect('url(#sky)'), pool('pit', 100, 140, 80, '#ff5a20', 0.8),
    path(w1.skin + w2.skin, '#1a0608', 'stroke="#ff7a40" stroke-width=".7"'),
    g('filter="url(#rim)"', [fig(b), path(hornsOn(b, 1.2), SIL), solid(taper([[b.head[0], b.hipY, 3], [b.head[0] + 30, b.hipY + 14, 2], [b.head[0] + 44, b.hipY + 4, 1]])), path(`M${r1(b.head[0] + 44)} ${r1(b.hipY + 4)}l4 -6l1 8Z`, SIL)]),
    circ(b.head[0] - u * 0.2, b.head[1], 1.2, '#ffd040'), circ(b.head[0] + u * 0.2, b.head[1], 1.2, '#ffd040'),
    path(flames(R, 12, 0, 200, 146, 8, 22, 4, 8), 'url(#fire)', 'opacity=".85"'),
    specks(R, 30, 0, 20, 200, 130, '#ffb070', 0.3, 1, 0.8),
  ]);
}

/** Skeleton token: a skeleton warrior with a notched sword and a cracked round shield standing among bones in a crypt. */
export function kskeleton() {
  const R = rng(96008);
  const B = '#e8e0d0';
  const bones = stroke('M100 74V102M86 60L100 58L114 60M86 60L80 76L78 90M114 60L124 70L132 56M100 102L92 118L90 132M100 102L108 118L112 132', 3, B) + stroke('M90 66Q100 70 110 66M90 72Q100 76 110 72M92 78Q100 82 108 78M92 84Q100 88 108 84', 1.6, B) + path('M92 102Q100 96 108 102L104 106H96Z', B) + `<circle cx="100" cy="48" r="9" fill="${B}"/><path d="M95 52h10v5h-10Z" fill="${B}"/><circle cx="96.5" cy="48" r="2.2" fill="#1a1020"/><circle cx="103.5" cy="48" r="2.2" fill="#1a1020"/>`;
  return svg(defs(B_SKY, '#d8c8ff'), [
    rect('url(#sky)'), path('M30 -2V100H50V-2Z M150 -2V100H170V-2Z M30 30Q100 -10 170 30', '#1e1028'), pool('crypt', 100, 60, 60, '#8a6ab0', 0.5),
    ground(132, '#140a1a'), stroke('M30 132l10 -4M150 134l12 -2M60 136a3 3 0 1 0 .01 0', 1.6, '#c8c0b0'),
    bones,
    path(blade(132, 56, -80, 28, 3), '#c8c8d0'), stroke('M128 58h8', 1.8, '#8a7a6a'),
    circ(76, 86, 11, '#5a4a3a'), circ(76, 86, 11, 'none', 'stroke="#c8b090" stroke-width="1.4"'), stroke('M70 80l4 6l-2 6', 1, '#2a1a10'),
    specks(R, 20, 20, 20, 180, 120, '#d8c8ff', 0.3, 0.8, 0.6),
  ]);
}

/** Shade token: a hooded shade of living darkness with two cold eyes, its robe and hood fraying away into curling wisps of smoke. */
export function kshade() {
  const R = rng(96009);
  const hood = 'M100 26Q118 28 122 46Q126 60 120 72Q128 92 134 116Q124 104 118 112Q114 100 108 114Q102 104 96 116Q90 102 84 112Q80 102 70 112Q74 90 80 72Q74 60 78 46Q82 28 100 26Z';
  return svg(defs(B_SKY, '#c0a0ff'), [
    rect('url(#sky)'), pool('glow', 100, 60, 60, '#8a60d0', 0.6),
    ...Array.from({ length: 9 }, (_, i) => stroke(`M${70 + i * 8} ${110 + (i % 2) * 4}q${-4 + (i % 3) * 4} 10 ${-2 + i % 2 * 6} 20`, 2.4, '#1a0e2a', 'opacity=".7" filter="url(#smoke)"')),
    g('filter="url(#rim)"', [path(hood, SIL)]),
    path('M86 40Q100 30 114 40Q112 58 100 62Q88 58 86 40Z', '#000000'),
    circ(94, 48, 1.8, '#e0d0ff'), circ(106, 48, 1.8, '#e0d0ff'), pool('e1', 94, 48, 5, '#c0a0ff', 0.8), pool('e2', 106, 48, 5, '#c0a0ff', 0.8),
    ...Array.from({ length: 6 }, (_, i) => stroke(`M${78 + i * 9} 112q${(i % 2 ? 6 : -6)} 8 0 16q${(i % 2 ? -4 : 4)} 6 0 12`, 1.2, '#4a3a6a', 'opacity=".8"')),
    ground(132, '#0a0610'),
    specks(R, 30, 40, 20, 160, 124, '#c0a0ff', 0.3, 0.9, 0.7),
  ]);
}

/* ------------------------------------------------------------------ red */

/** Goblin token: a grinning goblin with big pointed ears creeping through a torchlit cave, a crude knife in one hand and a torch held high. */
export function kgoblin() {
  const R = rng(96010);
  const b = hero(96, 124, 66, { build: 0.95, stance: 1.0, armL: [0.8, -0.8, 1.0, -1.9], armR: [0.8, 0.4, 1.6, 0.6] });
  const [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  return svg(defs([[0, '#1a0a04'], [0.55, '#4a2410'], [1, '#8a4a20']], '#ffc080'), [
    rect('url(#sky)'), pool('torch', lx, ly - 8, 60, '#ffa040', 0.8),
    path('M-6 -2V40Q20 60 40 50Q60 30 100 36Q140 28 160 50Q180 60 206 40V-2Z', '#140804'),
    ground(124, '#1a0c06'),
    g('filter="url(#rim)"', [fig(b), path(earsOn(b, 1.3), SIL), stroke(`M${r1(lx)} ${r1(ly + 4)}V${r1(ly - 6)}`, 1.6), path(blade(rx, ry, 10, 10, 1.6), SIL)]),
    path(flames(R, 3, lx - 2, lx + 2, ly - 6, 6, 12, 2.4, 3.4), 'url(#fire)'),
    circ(b.head[0] + b.unit * 0.25, b.head[1], 0.9, '#ffe060'), stroke(`M${r1(b.head[0])} ${r1(b.head[1] + b.unit * 0.35)}q${r1(b.unit * 0.3)} ${r1(b.unit * 0.2)} ${r1(b.unit * 0.6)} 0`, 0.6, '#ffe060'),
    specks(R, 24, 20, 20, 180, 120, '#ffc080', 0.3, 0.9, 0.7),
  ]);
}

/** Devil token: a small grinning red devil with horns, a pitchfork and a pointed tail, capering in the sparks of a bonfire. */
export function kdevil() {
  const R = rng(96011);
  const b = hero(100, 122, 62, { build: 0.9, stance: 1.2, armL: [0.8, -0.6, 1.2, -1.6], armR: [0.9, 0.0, 1.6, -0.6] });
  const sp = shaft(b.hands.L, -80, 24, 30), [tx, ty] = sp.top;
  return svg(defs(R_SKY, '#ffc080'), [
    rect('url(#sky)'), pool('fire', 150, 110, 50, '#ffa040', 0.8),
    path(flames(R, 8, 130, 180, 122, 14, 34, 5, 9), 'url(#fire)'),
    ground(122, '#2a0a06'),
    g('filter="url(#rim)"', [fig(b), path(hornsOn(b, 0.8), SIL), stroke(sp.d, 1.6), stroke(`M${r1(tx - 4)} ${r1(ty + 2)}V${r1(ty - 6)}M${r1(tx)} ${r1(ty)}V${r1(ty - 8)}M${r1(tx + 4)} ${r1(ty + 2)}V${r1(ty - 6)}M${r1(tx - 4)} ${r1(ty + 2)}H${r1(tx + 4)}`, 1.2), solid(taper([[b.head[0] - 2, b.hipY, 2], [b.head[0] - 18, b.hipY + 12, 1.4], [b.head[0] - 26, b.hipY + 2, 0.6]])), path(`M${r1(b.head[0] - 26)} ${r1(b.hipY + 2)}l-3 -5l6 1Z`, SIL)]),
    circ(b.head[0] + b.unit * 0.2, b.head[1], 0.9, '#ffe060'),
    specks(R, 30, 0, 20, 200, 120, '#ffd080', 0.3, 1, 0.9),
  ]);
}

/** Dragon token: a great red dragon perched on a volcanic crag, neck stretched forward and jaws open, breathing a torrent of fire, both wings raised. */
export function kdragon() {
  const R = rng(96012);
  const body = smooth([[50, 104], [62, 90], [84, 84], [104, 84], [118, 90], [122, 102], [104, 110], [72, 110]]) + taper([[110, 88, 9], [128, 74, 7], [142, 66, 5.4]]) + smooth([[138, 62], [146, 56], [160, 58], [168, 64], [160, 66], [168, 70], [156, 72], [142, 72]]) + 'M146 58l-2 -8l6 5Z M152 57l2 -8l3 7Z' + taper([[52, 100, 8], [32, 106, 5], [16, 98, 2.4], [8, 102, 0.6]]) + taper([[72, 108, 5], [68, 120, 4], [74, 124, 2]]) + taper([[104, 108, 5], [108, 120, 4], [114, 124, 2]]);
  const w1 = membraneWing(86, 86, 64, 50, -1), w2 = membraneWing(98, 84, 52, 44, 1);
  return svg(defs(R_SKY, '#ffc080'), [
    rect('url(#sky)'), path(cloud(40, 20, 26) + cloud(120, 14, 22), '#3a0a08', 'opacity=".7" filter="url(#soft)"'),
    path('M164 64Q182 54 204 50L206 80Q186 76 166 70Z', 'url(#fire)'), pool('breath', 186, 64, 24, '#ffb040', 0.8),
    g('filter="url(#rim)"', [path(w2.skin, SIL), solid(body), path(w1.skin, SIL), path('M30 146L50 122L80 118L120 122L140 146Z', SIL)]),
    stroke(w1.bones + w2.bones, 0.7, '#ff8a4a', 'opacity=".6"'), eye(152, 62, 0.9, '#ffe040'),
    path('M160 66l4 0l-2 3Z M162 68l3 1l-2 2Z', '#f0e0d0'),
    specks(R, 30, 0, 20, 200, 130, '#ffd080', 0.3, 1, 0.9),
  ]);
}

/** Ogre token: a huge ogre with a big round pot belly and a heavy spiked club resting on his shoulder, standing in a rocky pass. */
export function kogre() {
  const R = rng(96013);
  const b = hero(92, 126, 92, { build: 1.6, stance: 1.0, armL: [1.0, 0.8, 1.4, 1.6], armR: [0.6, -0.2, 0.1, -0.6] });
  const [rx, ry] = b.hands.R, u = b.unit, x = b.head[0], [hx, hy] = b.head;
  const belly = `M${r1(x)} ${r1(b.waistY + u * 0.2)}m${r1(-u * 2.1)} 0a${r1(u * 2.1)} ${r1(u * 1.8)} 0 1 0 ${r1(u * 4.2)} 0a${r1(u * 2.1)} ${r1(u * 1.8)} 0 1 0 ${r1(-u * 4.2)} 0Z`;
  const head = smooth([[hx - u * 0.8, hy + u * 0.6], [hx - u * 0.9, hy - u * 0.3], [hx - u * 0.4, hy - u * 0.9], [hx + u * 0.4, hy - u * 0.9], [hx + u * 0.9, hy - u * 0.3], [hx + u * 0.8, hy + u * 0.6], [hx, hy + u * 1.0]]);
  const club = taper([[rx - 4, ry + 6, 3], [rx + 10, ry - 10, 5.4], [rx + 22, ry - 26, 9]]) + Array.from({ length: 6 }, (_, i) => { const t = i / 5, cx = rx + 12 + t * 10, cy = ry - 14 - t * 14; return `M${r1(cx - 3)} ${r1(cy)}l${i % 2 ? 8 : -8} -2l${i % 2 ? -5 : 5} 4Z`; }).join('');
  return svg(defs([[0, '#3a1a10'], [0.55, '#a0502a'], [1, '#e8b070']], '#ffd0a0'), [
    rect('url(#sky)'), peaks(R, 110, 20, 50, 5, '#6a3a24'),
    ground(126, '#3a2014'),
    g('filter="url(#rim)"', [fig(b), path(belly, SIL), path(head, SIL), solid(club)]),
    circ(hx - u * 0.3, hy - u * 0.1, 1, '#ffe060'), circ(hx + u * 0.3, hy - u * 0.1, 1, '#ffe060'), stroke(`M${r1(hx - u * 0.4)} ${r1(hy + u * 0.5)}h${r1(u * 0.8)}M${r1(hx - u * 0.3)} ${r1(hy + u * 0.5)}l0 -2M${r1(hx + u * 0.3)} ${r1(hy + u * 0.5)}l0 -2`, 0.8, '#f0e0c0'),
    specks(R, 16, 20, 20, 180, 120, '#ffd0a0', 0.3, 0.9, 0.6),
  ]);
}

/** Giant token: a mountain giant striding over the foothills, a rough jagged boulder raised overhead in both hands, tiny pines at his feet for scale. */
export function kgiant() {
  const R = rng(96014);
  const b = hero(100, 136, 96, { build: 1.35, stance: 1.2, armL: [0.8, -1.0, 0.6, -2.4], armR: [0.8, -1.0, 0.6, -2.4] });
  const [lx, ly] = b.hands.L, [rx, ry] = b.hands.R, cx = (lx + rx) / 2;
  const rock = `M${r1(cx - 24)} ${r1(ly + 2)}L${r1(cx - 20)} ${r1(ly - 14)}L${r1(cx - 8)} ${r1(ly - 22)}L${r1(cx + 6)} ${r1(ly - 26)}L${r1(cx + 18)} ${r1(ly - 16)}L${r1(cx + 24)} ${r1(ly - 2)}L${r1(cx + 12)} ${r1(ly + 6)}L${r1(cx - 10)} ${r1(ly + 6)}Z`;
  return svg(defs([[0, '#3a2a40'], [0.55, '#b0704a'], [1, '#f0c890']], '#ffd8a0'), [
    rect('url(#sky)'), peaks(R, 120, 20, 40, 6, '#7a4a3a'),
    g('filter="url(#rim)"', [fig(b)]),
    path(rock, '#4a3a34', `stroke="${SIL}" stroke-width="1"`), stroke(`M${r1(cx - 8)} ${r1(ly - 20)}l4 8l-2 6M${r1(cx + 8)} ${r1(ly - 20)}l-2 10`, 0.8, '#2a201c'),
    ...[[30, 136], [44, 138], [150, 136], [164, 138], [176, 136]].map(([x, y]) => path(`M${x} ${y - 10}l4 10h-8Z`, '#2a3a24')),
    ground(136, '#3a2a20'),
    specks(R, 16, 20, 20, 180, 120, '#ffd8a0', 0.3, 0.9, 0.6),
  ]);
}

/** Satyr token: a satyr with curled horns and backward-bent hooved goat legs, playing reed pipes as he dances by a bonfire among the trees. */
export function ksatyr() {
  const R = rng(96015);
  const b = hero(96, 122, 76, { build: 1.0, stance: 1.2, armL: [0.6, 0.3, -0.1, -0.2], armR: [0.6, 0.3, 0.2, -0.3] });
  const u = b.unit, [hx, hy] = b.head, x = hx, hip = b.hipY, gy = b.ground;
  const curl = [-1, 1].map((d) => taper([[hx + d * u * 0.35, hy - u * 0.4, u * 0.34], [hx + d * u * 0.9, hy - u * 0.9, u * 0.28], [hx + d * u * 1.2, hy - u * 0.3, u * 0.2], [hx + d * u * 0.9, hy + u * 0.1, u * 0.06]])).join('');
  const goat = (d) => taper([[x + d * u * 0.4, hip, u * 0.8], [x + d * u * 0.9, hip + u * 1.6, u * 0.7], [x + d * u * 0.5, hip + u * 2.6, u * 0.4], [x + d * u * 1.0, gy - u * 0.3, u * 0.3]]) + `M${r1(x + d * u * 0.8)} ${r1(gy - u * 0.4)}h${r1(u * 0.7)}l${r1(u * 0.1)} ${r1(u * 0.4)}h${r1(-u * 0.9)}Z`;
  return svg(defs(R_SKY, '#ffc080'), [
    rect('url(#sky)'), g('opacity=".55"', [path('M10 122L20 70L30 122Z M30 122L38 84L46 122Z M160 122L168 80L176 122Z M176 122L186 66L196 122Z', '#3a1408')]),
    pool('fire', 150, 110, 40, '#ffa040', 0.8), path(flames(R, 6, 140, 166, 122, 10, 24, 4, 7), 'url(#fire)'),
    ground(122, '#2a0e06'),
    `<clipPath id="top"><rect x="0" y="0" width="200" height="${r1(hip + 2)}"/></clipPath>`,
    g('filter="url(#rim)"', [`<g clip-path="url(#top)">${fig(b)}</g>`, solid(goat(-1) + goat(1)), path(`M${r1(x - u * 0.9)} ${r1(hip - u * 0.4)}h${r1(u * 1.8)}l${r1(u * 0.2)} ${r1(u * 1.0)}h${r1(-u * 2.2)}Z`, SIL), path(curl, SIL), path(`M${r1(hx + u * 0.2)} ${r1(hy + u * 0.4)}h${r1(u * 1.2)}v${r1(u * 0.7)}h${r1(-u * 1.2)}Z`, SIL)]),
    stroke(Array.from({ length: 4 }, (_, i) => `M${r1(hx + u * (0.3 + i * 0.28))} ${r1(hy + u * 0.5)}v${r1(u * 0.5)}`).join(''), 0.6, '#ffd080'),
    ...[[70, 60], [60, 50], [76, 44]].map(([px, py]) => path(`M${px} ${py}v-5l3 1v5`, 'none', 'stroke="#ffe0a0" stroke-width=".7"') + circ(px - 1, py, 1.2, '#ffe0a0')),
    specks(R, 30, 0, 20, 200, 120, '#ffd080', 0.3, 1, 0.9),
  ]);
}

/** Minotaur token: a bull-headed minotaur with great horns gripping a double axe in a burning labyrinth corridor. */
export function kminotaur() {
  const R = rng(96016);
  const b = hero(100, 126, 90, { build: 1.45, stance: 1.0, armL: [0.8, 0.4, 0.8, -0.6], armR: [0.8, 0.4, 0.6, -0.4] });
  const u = b.unit, [hx, hy] = b.head, sp = shaft(b.hands.L, -76, 30, 30), [tx, ty] = sp.top;
  const bull = smooth([[hx - u * 0.5, hy + u * 0.6], [hx - u * 0.6, hy - u * 0.4], [hx, hy - u * 0.8], [hx + u * 0.6, hy - u * 0.4], [hx + u * 0.5, hy + u * 0.6], [hx + u * 0.3, hy + u * 1.0], [hx - u * 0.3, hy + u * 1.0]]) + [-1, 1].map((d) => taper([[hx + d * u * 0.5, hy - u * 0.4, u * 0.36], [hx + d * u * 1.4, hy - u * 0.6, u * 0.24], [hx + d * u * 1.8, hy - u * 1.3, u * 0.06]])).join('');
  return svg(defs(R_SKY, '#ffc080'), [
    rect('url(#sky)'), path('M-6 -2H40V126H-6Z M160 -2H206V126H160Z', '#3a0e06'), stroke('M40 30H-6M40 70H-6M160 40H206M160 84H206', 1, '#5a1a0a'),
    path(flames(R, 6, 0, 36, 126, 10, 24, 4, 8) + flames(R, 6, 164, 200, 126, 10, 24, 4, 8), 'url(#fire)', 'opacity=".8"'),
    ground(126, '#2a0a04'),
    g('filter="url(#rim)"', [fig(b), path(bull, SIL), stroke(sp.d, 2.2), path(`M${r1(tx - 2)} ${r1(ty + 4)}C${r1(tx - 14)} ${r1(ty)} ${r1(tx - 14)} ${r1(ty + 16)} ${r1(tx - 2)} ${r1(ty + 12)}Z M${r1(tx + 2)} ${r1(ty + 4)}C${r1(tx + 14)} ${r1(ty)} ${r1(tx + 14)} ${r1(ty + 16)} ${r1(tx + 2)} ${r1(ty + 12)}Z`, SIL)]),
    circ(hx - u * 0.22, hy - u * 0.1, 1, '#ff4020'), circ(hx + u * 0.22, hy - u * 0.1, 1, '#ff4020'),
    specks(R, 30, 0, 20, 200, 120, '#ffd080', 0.3, 1, 0.9),
  ]);
}
