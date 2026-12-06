// Tokens, part 1: object and machine tokens. One clear object per picture, a dark rim-lit shape with glowing detail in a lit scene.
import { svg, lin, blur, rect, path, g, circ, rng, between, r1, ridge, specks, smooth, rimFilter, blobPath, solid } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { pool, stroke, rays, sparkles, beam, fig } from './spellkit.mjs';
import { cloud } from './pairs1.mjs';
import { fireGrad, flames } from './pairs2.mjs';

const SIL = '#0b0a0c';
const defs = (sky, rim, extra = []) => [lin('sky', sky), fireGrad(), rimFilter('rim', rim, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), ...extra];
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
const table = (y, fill = '#2a1a10') => path(`M-6 ${y}H206V146H-6Z`, fill) + path(`M-6 ${y}H206V${y + 2}H-6Z`, '#000', 'opacity=".4"');
const gear = (cx, cy, r, n) => { let d = ''; for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2, rr = i % 2 ? r : r * 0.8; d += `${i ? 'L' : 'M'}${r1(cx + Math.cos(a) * rr)} ${r1(cy + Math.sin(a) * rr)}`; } return d + 'Z'; };
const coin = (x, y, r) => `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(r)}" ry="${r1(r * 0.45)}" fill="#ffd040" stroke="#a87010" stroke-width=".5"/>`;

/** Treasure token: an open chest with its lid tipped back on its hinges, heaped with gold coins and gems, gold light spilling out over the cave floor. */
export function ktreasure() {
  const R = rng(94001);
  return svg(defs([[0, '#1a1008'], [0.6, '#4a2e14'], [1, '#8a5a24']], '#ffe090'), [
    rect('url(#sky)'), pool('glow', 100, 76, 70, '#ffd060', 0.8),
    ...Array.from({ length: 26 }, () => coin(between(R, 40, 160), between(R, 110, 124), between(R, 3, 5))),
    g('filter="url(#rim)"', [
      path('M70 78L58 44Q100 26 142 44L130 78Z', SIL),
      path('M62 118V82H138V118Z', SIL),
    ]),
    stroke('M70 78L58 44Q100 26 142 44L130 78', 1.4, '#a07030'), stroke('M64 62Q100 46 136 62', 1.2, '#a07030'),
    stroke('M62 96H138M84 82V118M116 82V118', 1.4, '#a07030'), circ(72, 80, 2, '#c89040'), circ(128, 80, 2, '#c89040'),
    path('M64 84Q100 70 136 84Q100 92 64 84Z', '#ffd040'),
    ...Array.from({ length: 14 }, () => coin(between(R, 70, 130), between(R, 76, 86), between(R, 2.5, 4))),
    circ(86, 78, 2.4, '#ff4a6a'), circ(112, 76, 2.2, '#4ad0ff'), circ(100, 74, 2.6, '#60ff90'),
    path('M96 100h8v8h-8Z', '#ffd040'),
    sparkles(R, 10, 60, 40, 140, 90, '#fff8d0', 2.4),
  ]);
}

/** Clue token: a brass magnifying glass lying across a sealed letter and a torn map on a desk, the lens catching the lamplight. */
export function kclue() {
  const R = rng(94002);
  return svg(defs([[0, '#141824'], [0.6, '#3a3a48'], [1, '#6a5a40']], '#ffe0a0'), [
    rect('url(#sky)'), pool('lamp', 160, 30, 60, '#ffd080', 0.7),
    table(100, '#2a1c12'),
    path('M40 118L60 98L120 102L104 124Z', '#e8dcc0'), stroke('M56 106L100 110M58 112L96 116', 0.6, '#8a7a60'),
    path('M96 122L104 106L150 108L144 126Z', '#d8c8a0'), circ(122, 116, 3, '#a01818'),
    circ(118, 76, 16, '#bfe0ff', 'opacity=".35"'),
    g('filter="url(#rim)"', [circ(118, 76, 18, 'none', `stroke="${SIL}" stroke-width="4"`), path('M106 90L82 116L87 120L110 94Z', SIL)]),
    stroke('M106 68Q112 62 122 63', 1.4, '#ffffff', 'opacity=".75"'), stroke('M84 116L88 112', 2, '#c8963a'),
    specks(R, 16, 20, 20, 190, 90, '#ffe0a0', 0.3, 0.8, 0.6),
  ]);
}

/** Food token: a round crusty loaf, a cheese wheel with a wedge cut out and a basket of red apples on a farmhouse table in warm morning light. */
export function kfood() {
  const R = rng(94003);
  return svg(defs([[0, '#f0c070'], [0.6, '#ffe0a8'], [1, '#fff4d8']], '#fff0c0'), [
    rect('url(#sky)'), path('M140 20h40v40h-40Z', '#fff8e0'), stroke('M160 20v40M140 40h40', 2, '#c8a070'),
    table(104, '#7a4a24'),
    path('M36 104Q38 74 66 72Q94 74 96 104Z', '#b8702a'), path('M40 100Q44 80 66 78Q88 80 92 100Z', '#d8903a'),
    stroke('M50 84q6 -5 12 0M62 80q6 -5 12 0M74 84q6 -5 12 0', 1.4, '#7a4214'),
    path('M100 104V90Q122 82 144 90V104Q122 110 100 104Z', '#f0c040'), path('M100 90Q122 82 144 90Q122 98 100 90Z', '#ffe070'),
    path('M122 90L144 90V104L122 96Z', '#fff0a0'), ...[[108, 98], [116, 100], [130, 99]].map(([x, y]) => circ(x, y, 1.4, '#d8a020')),
    path('M140 104L144 86H184L188 104Z', '#8a5a2a'), stroke('M142 86Q164 64 186 86', 2.4, '#8a5a2a'), stroke('M146 92H184M145 98H186', 0.8, '#5a3a14'),
    ...[[152, 82], [162, 80], [172, 82], [157, 75], [168, 74]].map(([x, y]) => circ(x, y, 5, '#d02020') + circ(x - 1.5, y - 1.5, 1.4, '#ff8080') + stroke(`M${x} ${y - 5}v-2`, 0.8, '#5a3a14')),
    specks(R, 16, 20, 20, 190, 100, '#fff6d8', 0.3, 0.9, 0.6),
  ]);
}

/** Blood token: a small faceted crystal vial of glowing crimson blood lying on a velvet cloth, red light pulsing through the glass by candlelight. */
export function kblood() {
  const R = rng(94004);
  return svg(defs([[0, '#0e0408'], [0.6, '#3a0a18'], [1, '#6a1428']], '#ff8090'), [
    rect('url(#sky)'), pool('red', 100, 86, 50, '#ff2040', 0.7),
    table(112, '#1a0408'),
    path('M30 112Q60 96 100 100Q140 96 170 112L176 130Q100 120 24 130Z', '#5a0a1e'), stroke('M50 108Q70 104 90 110M110 106Q130 102 150 110', 0.8, '#8a1a34'),
    path('M100 64L110 76L110 100L100 110L90 100L90 76Z', '#e8f0ff', 'opacity=".3"'),
    path('M100 76L108 84V100L100 108L92 100V84Z', '#d0102a'), path('M100 76L108 84L100 92L92 84Z', '#ff4060'),
    stroke('M100 64L110 76L110 100L100 110L90 100L90 76ZM90 76L110 76M100 64V110', 0.6, '#ffd0d8', 'opacity=".7"'),
    path('M96 56h8v8h-8Z', '#3a2a2a'), path('M97 52h6v4h-6Z', '#c8a040'),
    g('filter="url(#rim)"', [path('M40 112V90h4V112Z M38 90h8v-3h-8Z M156 112V94h4V112Z M154 94h8v-3h-8Z', SIL)]),
    path(flames(R, 1, 41, 43, 87, 6, 7, 2.4, 2.6) + flames(R, 1, 157, 159, 91, 6, 7, 2.4, 2.6), 'url(#fire)'),
    pool('c1', 42, 82, 10, '#ffc060', 0.8), pool('c2', 158, 86, 10, '#ffc060', 0.8),
    specks(R, 16, 20, 20, 180, 110, '#ff8090', 0.3, 0.9, 0.6),
  ]);
}

/** Map token: an unrolled explorer's map pinned by a brass compass and a dagger, a route inked to a red X among drawn islands. */
export function kmap() {
  const R = rng(94005);
  return svg(defs([[0, '#2a2016'], [0.6, '#5a4026'], [1, '#8a6a40']], '#ffe0a0'), [
    rect('url(#sky)'), pool('lamp', 40, 20, 60, '#ffd080', 0.6),
    table(40, '#4a2e18'),
    path('M30 50L170 46L176 120L26 124Z', '#e8d8b0'), path('M26 124Q20 118 26 112L30 50Q24 44 30 40Z M170 46Q178 40 176 34L176 120Q182 126 176 128Z', '#c8b890'),
    path('M50 70q10 -8 20 0q6 10 -4 14q-12 4 -16 -14Z M110 90q14 -6 24 4q2 10 -10 10q-12 0 -14 -14Z M130 60q8 -4 12 2q0 6 -8 6q-6 -2 -4 -8Z', '#b8a880'),
    stroke('M60 78Q90 96 120 96', 1, '#5a3a20', 'stroke-dasharray="2 2"'), stroke('M120 92l6 6M126 92l-6 6', 1.6, '#c01818'),
    circ(152, 104, 10, '#c8963a'), circ(152, 104, 8, '#f4ead0'), path('M152 96L154 104L152 112L150 104Z', '#c01818'), path('M152 104L154 104L152 112L150 104Z', '#3a2a1a'), circ(152, 104, 1, '#3a2a1a'),
    path('M38 66L74 52L76 55L40 69Z', '#d8dce4'), path('M74 50L80 48L84 58L78 60Z', '#3a2a1a'), path('M73 49l2 -3l6 12l-2 2Z', '#c8963a'), circ(83, 59, 1.6, '#c8963a'),
    specks(R, 12, 20, 20, 180, 120, '#ffe0a0', 0.3, 0.8, 0.5),
  ]);
}

/** Powerstone token: a faceted crystal of raw power set in a stone socket, humming with pale blue-white energy in a dark mine. */
export function kpowerstone() {
  const R = rng(94006);
  return svg(defs([[0, '#0a0e18'], [0.6, '#1e2a3a'], [1, '#3a4a5a']], '#d0f0ff'), [
    rect('url(#sky)'), pool('core', 100, 70, 60, '#a8e8ff', 0.8),
    rays(100, 70, 20, 90, 20, '#d0f4ff', 1, 0.3),
    path('M100 34L118 56L112 92L100 104L88 92L82 56Z', '#c8f0ff'), path('M100 34L112 92L100 104Z', '#8ad0f0'), path('M100 34L82 56L88 92Z', '#e8faff'),
    g('filter="url(#rim)"', [path('M70 120L80 96Q100 90 120 96L130 120Z', SIL), ground(118, SIL), path('M-6 146V60L20 40L30 70L20 120Z M206 146V50L180 36L172 70L182 120Z', SIL)]),
    specks(R, 30, 40, 20, 160, 110, '#d0f4ff', 0.3, 1, 0.8),
  ]);
}

/** Gold token: a stack of gold ingots stamped with a sun, coins spilled at their foot, gleaming in a vault's lamplight. */
export function kgold() {
  const R = rng(94007);
  const bar = (x, y) => path(`M${x - 16} ${y}L${x - 12} ${y - 8}H${x + 12}L${x + 16} ${y}Z`, '#e8b830') + path(`M${x - 12} ${y - 8}H${x + 12}L${x + 10} ${y - 6}H${x - 10}Z`, '#fff0a0') + circ(x, y - 4, 1.6, '#b88010');
  return svg(defs([[0, '#1a1208'], [0.6, '#3a2810'], [1, '#6a4a20']], '#ffe090'), [
    rect('url(#sky)'), pool('g', 100, 90, 60, '#ffd060', 0.7),
    table(110, '#2a1c10'),
    bar(78, 110), bar(110, 110), bar(142, 110), bar(94, 102), bar(126, 102), bar(110, 94),
    ...Array.from({ length: 10 }, () => coin(between(R, 50, 160), between(R, 112, 122), between(R, 3, 4.5))),
    sparkles(R, 8, 70, 70, 150, 100, '#fff8d0', 2.4),
  ]);
}

/** Shard token: a jagged shard of enchanted glass floating above an open palm-shaped stand, a spell swirling inside it. */
export function kshard() {
  const R = rng(94008);
  return svg(defs([[0, '#140a24'], [0.6, '#3a2a5a'], [1, '#7a6aa0']], '#e8d8ff'), [
    rect('url(#sky)'), pool('s', 100, 60, 50, '#c0a8ff', 0.7),
    path('M96 28L112 46L106 86L94 92L86 54Z', '#e0d8ff', 'opacity=".85"'), path('M96 28L106 86L94 92Z', '#b8a8f0'),
    stroke('M92 50q8 6 4 14q-6 8 4 14', 1, '#ffffff', 'opacity=".8"'),
    g('filter="url(#rim)"', [path('M80 112L88 100Q100 96 112 100L120 112Z M94 100V108H106V100Z', SIL), ground(112, SIL)]),
    specks(R, 24, 50, 10, 150, 100, '#e8e0ff', 0.3, 1, 0.8),
  ]);
}

/** Incubator token: a glass incubation tank on a brass base, a curled creature with a tail and folded limbs floating in the glowing green fluid. */
export function kincubator() {
  const R = rng(94009);
  return svg(defs([[0, '#0a1410'], [0.6, '#1a3a2a'], [1, '#3a5a40']], '#c0ffd0'), [
    rect('url(#sky)'),
    path('M74 112V40Q74 30 84 30H116Q126 30 126 40V112Z', '#80ffa0', 'opacity=".35"'), pool('fl', 100, 72, 34, '#80ffa0', 0.6),
    path(smooth([[96, 60], [104, 56], [112, 62], [112, 74], [104, 82], [94, 80], [90, 72]]) + taper([[92, 76, 3], [86, 86, 2.4], [92, 94, 1.6], [100, 92, 0.6]]) + taper([[106, 78, 2], [110, 86, 1.6], [106, 90, 1]]) + taper([[110, 66, 1.8], [116, 70, 1.4], [114, 76, 0.8]]), '#0e2a18'),
    circ(106, 64, 1.4, '#e0ffe0'),
    ...Array.from({ length: 8 }, () => circ(between(R, 80, 120), between(R, 40, 108), between(R, 0.8, 1.8), '#e0ffe8', 'opacity=".6"')),
    stroke('M78 38V108', 1, '#ffffff', 'opacity=".35"'),
    g('filter="url(#rim)"', [path('M68 124V112H132V124Z M70 30V24H130V30Z M96 24V14h8v10Z', SIL), ground(124, SIL), stroke('M132 116Q160 116 164 96V60', 2.4)]),
    specks(R, 12, 20, 20, 180, 120, '#c0ffd0', 0.3, 0.8, 0.5),
  ]);
}

/** Junk token: a heap of scrap in the evening light: a brass gear, a cart wheel, a cracked clay pot and a bent sword sticking out of the pile. */
export function kjunk() {
  const R = rng(94010);
  return svg(defs([[0, '#2a2420'], [0.6, '#6a5a48'], [1, '#b0987a']], '#ffe0b0'), [
    rect('url(#sky)'), pool('sun', 150, 40, 40, '#fff0c0', 0.6),
    path('M20 124Q60 96 100 92Q140 96 180 124Z', '#4a3a2e'),
    circ(136, 98, 16, 'none', 'stroke="#7a5a3a" stroke-width="3"'), stroke('M136 82V114M120 98H152M125 87L147 109M147 87L125 109', 1.6, '#7a5a3a'), circ(136, 98, 3, '#5a3a24'),
    path(gear(70, 96, 14, 9), '#c8963a', 'stroke="#5a3a14" stroke-width=".8"'), circ(70, 96, 4, '#5a3a14'),
    path('M96 112Q92 98 100 94Q112 92 114 102L112 112Z', '#b8643a'), stroke('M104 96l2 6l-3 4', 0.8, '#5a2a14'), path('M98 94h14v-3h-14Z', '#8a4a2a'),
    path('M84 92L110 58L113 60L88 95Z', '#d8dce4'), path('M106 62l8 -4l2 3l-8 4Z', '#3a2a1a'),
    g('filter="url(#rim)"', [ground(120, SIL), path('M30 124Q60 112 90 116Q120 112 170 124Z', SIL)]),
    circ(112, 60, 1.6, '#fff8c0'), pool('glint', 112, 60, 8, '#fff0a0', 0.8),
    specks(R, 14, 20, 20, 180, 110, '#ffe0b0', 0.3, 0.8, 0.5),
  ]);
}

/** Thopter token: a small brass ornithopter shaped like a mechanical bird, framed gauze wings beating and a fan tail, flying over workshop rooftops at dusk. */
export function kthopter() {
  const R = rng(94011);
  const wing = (dir) => path(`M100 70L${100 + dir * 16} 50L${100 + dir * 52} 40L${100 + dir * 58} 48L${100 + dir * 24} 66Z`, '#f4ead0', 'opacity=".55"') + stroke(`M100 70L${100 + dir * 16} 50L${100 + dir * 52} 40L${100 + dir * 58} 48L${100 + dir * 24} 66ZM${100 + dir * 16} 50L${100 + dir * 24} 66M${100 + dir * 32} 46L${100 + dir * 34} 62M${100 + dir * 46} 42L${100 + dir * 44} 56`, 1, '#8a6a3a');
  return svg(defs([[0, '#2a3050'], [0.6, '#a07a6a'], [1, '#f0c890']], '#ffe0a0'), [
    rect('url(#sky)'),
    path('M-6 146V112h20v-10h14v10h20V98h12v14h30v-8h16v8h40V104h14v8h46V146Z', '#3a2a2a'),
    wing(-1), wing(1),
    path(smooth([[80, 72], [92, 64], [108, 64], [122, 70], [128, 72], [120, 78], [100, 80], [86, 78]]), '#b8862a', 'stroke="#5a3a14" stroke-width="1"'),
    path('M128 70l8 2l-8 3Z', '#8a5a20'), path('M80 74L64 66L66 74L62 82L80 78Z', '#b8862a', 'stroke="#5a3a14" stroke-width=".8"'),
    circ(104, 72, 4, '#ffd070'), pool('core', 104, 72, 10, '#ffd070', 0.8), circ(122, 70, 1.4, '#3a2a1a'),
    stroke('M92 66v12M114 66v12', 0.8, '#5a3a14'),
    specks(R, 12, 20, 20, 180, 110, '#ffe0a0', 0.3, 0.8, 0.5),
  ]);
}

/** Servo token: a little clockwork servant on two legs with a round glass eye, carrying a bolt like a spear across a workbench. */
export function kservo() {
  const R = rng(94012);
  return svg(defs([[0, '#2a2218'], [0.6, '#5a4a38'], [1, '#a88a60']], '#ffd8a0'), [
    rect('url(#sky)'), pool('lamp', 60, 30, 60, '#ffd080', 0.7),
    table(110, '#3a2416'),
    path(gear(160, 76, 18, 10), '#4a3a2a'), path(gear(36, 90, 12, 8), '#4a3a2a'),
    g('filter="url(#rim)"', [
      path(smooth([[88, 92], [86, 74], [100, 66], [114, 74], [112, 92], [100, 96]]), SIL),
      stroke('M94 94L90 110M106 94L110 110M88 80L76 90M112 80L124 72', 2.6),
      stroke('M117 56L134 92', 1.6), path('M114 50l-1 7l6 -2Z', SIL),
    ]),
    circ(100, 78, 5, '#80d0ff'), circ(100, 78, 2.2, '#e8f8ff'),
    specks(R, 12, 20, 20, 180, 100, '#ffd8a0', 0.3, 0.8, 0.5),
  ]);
}

/** Construct token: a hulking riveted metal construct with a furnace-lit chest and heavy fists, standing in a foundry. */
export function kconstruct() {
  const R = rng(94013);
  return svg(defs([[0, '#1a1414'], [0.6, '#4a3028'], [1, '#a05a30']], '#ffc890'), [
    rect('url(#sky)'), pool('forge', 100, 120, 70, '#ff8040', 0.6),
    g('filter="url(#rim)"', [
      path('M70 92V52Q70 40 84 38H116Q130 40 130 52V92Z', SIL), path('M88 38V26H112V38Z', SIL),
      solid(taper([[70, 52, 12], [56, 72, 10], [52, 92, 9]])), path('M42 92h20v14h-20Z', SIL),
      solid(taper([[130, 52, 12], [144, 72, 10], [148, 92, 9]])), path('M138 92h20v14h-20Z', SIL),
      solid(taper([[86, 90, 12], [84, 112, 11], [84, 124, 10]])), solid(taper([[114, 90, 12], [116, 112, 11], [116, 124, 10]])),
      ground(124, SIL),
    ]),
    path('M90 56h20v16h-20Z', '#ff8a2a'), pool('chest', 100, 64, 16, '#ffb050', 0.8), path('M94 30h12v3h-12Z', '#ffd070'),
    specks(R, 30, 0, 40, 200, 130, '#ffc080', 0.3, 1, 0.8),
  ]);
}

/** Golem token: a towering golem of rough, angular stone blocks with glowing rune-cut eyes, rising out of a quarry of cut stone. */
export function kgolem() {
  const R = rng(94014);
  const block = (x, y, w, h, t = 0) => path(`M${x - w / 2} ${y + h / 2}L${x - w / 2 + 2} ${y - h / 2 + t}L${x + w / 2 - 1} ${y - h / 2}L${x + w / 2} ${y + h / 2 - 2}Z`, SIL);
  return svg(defs([[0, '#2a2e3a'], [0.6, '#6a7080'], [1, '#c8c0a8']], '#e8f0ff'), [
    rect('url(#sky)'), ridge(R, 100, 4, 6, '#5a6070'),
    path('M-6 146V110h40v-12h30v12H140v-14h30v14h42V146Z', '#7a7468'), stroke('M34 110V98M64 98V110M140 96V110M170 96V110', 1, '#5a564e'),
    g('filter="url(#rim)"', [
      block(100, 40, 22, 20, 2), block(100, 66, 44, 32, -2), block(70, 58, 20, 18), block(130, 58, 20, 18, 2), block(64, 82, 16, 22), block(136, 82, 16, 22), block(64, 100, 20, 14), block(136, 100, 20, 14),
      block(86, 96, 22, 22), block(114, 96, 22, 22, 2), block(86, 118, 22, 22), block(114, 118, 22, 22),
      ground(128, SIL),
    ]),
    stroke('M92 58l6 8M108 60l-4 10M80 52l4 6', 0.8, '#3a3e48'),
    circ(95, 40, 2, '#a8e0ff'), circ(105, 40, 2, '#a8e0ff'), stroke('M92 66l8 6l8 -6M100 72v8', 1.2, '#a8e0ff'),
    specks(R, 16, 20, 20, 180, 110, '#e8f0ff', 0.3, 0.8, 0.5),
  ]);
}

/** Myr token: a slender metal myr with a domed head, plated chest and jointed limbs, two round glowing eyes, standing on a copper plain. */
export function kmyr() {
  const R = rng(94015);
  return svg(defs([[0, '#3a3a40'], [0.6, '#8a8070'], [1, '#c8a070']], '#ffe8c0'), [
    rect('url(#sky)'), pool('sun', 150, 50, 40, '#fff0d0', 0.6),
    ground(120, '#8a5a2a'), stroke('M-6 126H206M20 120L10 146M80 120L76 146M140 120L146 146', 0.6, '#a87040'),
    g('filter="url(#rim)"', [
      path('M84 52Q84 30 100 30Q116 30 116 52Z', SIL), path('M88 52h24v6h-24Z', SIL),
      path('M90 60h20l4 14l-4 14h-20l-4 -14Z', SIL),
      stroke('M96 88L92 104L90 120M104 88L108 104L110 120M90 64L80 78L84 94M110 64L120 78L116 94', 3),
      ...[[92, 104], [108, 104], [80, 78], [120, 78]].map(([x, y]) => circ(x, y, 2.6, SIL)),
    ]),
    stroke('M92 66h16M90 74h20M92 82h16', 0.6, '#c89060'),
    circ(94, 44, 3, '#80e0ff'), circ(106, 44, 3, '#80e0ff'), pool('e1', 94, 44, 6, '#80e0ff', 0.8), pool('e2', 106, 44, 6, '#80e0ff', 0.8),
    specks(R, 12, 20, 20, 180, 110, '#ffe8c0', 0.3, 0.8, 0.5),
  ]);
}

/** Gnome token: a small clockwork gnome with a round head under a pointed brass cap, short legs, a big wind-up key turning in its back and an open-end wrench in its hand. */
export function kgnome() {
  const R = rng(94016);
  return svg(defs([[0, '#20281a'], [0.6, '#4a5a30'], [1, '#a8a060']], '#ffe8a0'), [
    rect('url(#sky)'), pool('lamp', 100, 50, 60, '#ffe0a0', 0.6),
    table(118, '#3a2a18'),
    stroke('M84 98H70', 2.4, '#c8963a'), path('M70 88a5 4 0 1 0 .01 0Z M70 108a5 4 0 1 0 .01 0Z', '#c8963a'), stroke('M70 92V104', 2.6, '#c8963a'),
    g('filter="url(#rim)"', [
      path(smooth([[86, 108], [84, 96], [92, 88], [108, 88], [116, 96], [114, 108]]), SIL),
      stroke('M94 106L92 118M106 106L108 118', 4), path('M88 116h8v3h-8Z M104 116h8v3h-8Z', SIL),
      circ(100, 78, 11, SIL), path('M88 74L100 42L112 74Z', SIL),
      stroke('M113 96L124 88', 3),
    ]),
    stroke('M124 88L134 80', 2.6, '#b8b8c0'), path('M131 82L136 72L140 74L137 78L141 80L138 84Z', '#b8b8c0'),
    circ(95, 80, 1.8, '#ffe070'), circ(105, 80, 1.8, '#ffe070'), stroke('M96 86q4 2 8 0', 0.8, '#ffe070'),
    stroke('M88 72L112 72', 1.4, '#c8963a'),
    specks(R, 12, 20, 20, 180, 110, '#ffe8a0', 0.3, 0.8, 0.5),
  ]);
}
