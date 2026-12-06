// Creature kinds, part 25: Turtles, Sphinxes, Kor, Frogs, Scientists, Rebels and Bards, one clear rim-lit creature each.
import { svg, lin, blur, rect, path, g, circ, ridge, peaks, specks, smooth, rimFilter, rng, between, r1, moon, pine, oak, blobPath, solid, eye } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { cloud, featherWing, spreadWing } from './pairs1.mjs';
import { fireGrad, flames } from './pairs2.mjs';
import { SIL, pool, fig, stroke, beam, rays, sparkles, zap, bolt, troop } from './spellkit.mjs';

const defs = (stops, rim, extra = [], x2 = 0, y2 = 1) => [lin('sky', stops, x2, y2), fireGrad(), rimFilter('rim', rim, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), ...extra];
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
const P = (x, y) => `${r1(x)} ${r1(y)}`;
/** Wraps parts drawn in a local frame: moved to (x, y), scaled by s and mirrored when dir is -1. */
const at = (x, y, s, dir, kids) => `<g transform="translate(${r1(x)} ${r1(y)}) scale(${r1(s * dir * 100) / 100} ${r1(s * 100) / 100})">${kids}</g>`;
const dot = (x, y, r) => blobPath(x, y, r);
/** A light-colored musical note (round head, stem, flag). */
const note = (x, y, s, c) => path(`M${P(x - 2.2 * s, y)}a${r1(2.2 * s)} ${r1(1.6 * s)} 0 1 0 ${r1(4.4 * s)} 0a${r1(2.2 * s)} ${r1(1.6 * s)} 0 1 0 ${r1(-4.4 * s)} 0Z`, c) + stroke(`M${P(x + 2 * s, y)}V${r1(y - 9 * s)}q${r1(3 * s)} ${r1(2 * s)} ${r1(4 * s)} ${r1(5 * s)}`, 0.9 * s, c);
const glowNote = (x, y, s, c) => `<g filter="url(#glow)" opacity=".8">${note(x, y, s, c)}</g>${note(x, y, s, '#fffaf0')}`;

/* ------------------------------------------------------------------ people parts */

/** A head in profile facing right (unit head around 0, 0). */
const PROF = smooth([[-0.8, -0.2], [-0.5, -0.95], [0.1, -1.05], [0.6, -0.75], [0.8, -0.3], [1.2, 0.05, 0], [0.86, 0.22], [0.98, 0.4], [0.86, 0.55], [0.86, 0.72], [0.4, 0.98], [-0.4, 0.8]]);
const PROFL = smooth([[0.8, -0.2], [0.5, -0.95], [-0.1, -1.05], [-0.6, -0.75], [-0.8, -0.3], [-1.2, 0.05, 0], [-0.86, 0.22], [-0.98, 0.4], [-0.86, 0.55], [-0.86, 0.72], [-0.4, 0.98], [0.4, 0.8]]);
/** A long coat from the waist to the shins. */
const coat = (b, len = 2.4, sweep = 0) => { const u = b.unit, x = b.head[0], w = b.waistY - u * 0.15, k = b.hipY + u * len; return smooth([[x - u * 0.8, w], [x - u * 1.15 + sweep * u * 0.6, b.hipY + u * 0.6], [x - u * 1.4 + sweep * u * 1.5, k, 0], [x + u * 1.4 + sweep * u * 1.5, k, 0], [x + u * 1.15 + sweep * u * 0.6, b.hipY + u * 0.6], [x + u * 0.8, w]]); };
/** Goggles on a profile head facing dir: a strap line and a lit round lens. */
const goggles = (b, dir, c, up = 0) => { const u = b.unit, [hx, hy] = b.head, y = hy - u * (0.22 + up); return stroke(`M${P(hx - dir * u * 0.75, y - u * 0.05)}L${P(hx + dir * u * 0.55, y)}`, u * 0.16, SIL) + circ(hx + dir * u * 0.52, y, u * 0.28, SIL) + circ(hx + dir * u * 0.52, y, u * 0.2, c) + circ(hx + dir * u * 0.12, y, u * 0.2, c, 'opacity=".7"') + circ(hx + dir * u * 0.52, y, u * 0.45, c, 'opacity=".25" filter="url(#soft)"'); };
/** Wild tufts of hair sticking out of the back of the head. */
const wildHair = (b, dir) => { const u = b.unit, [hx, hy] = b.head; return [[-0.5, -0.85, 0.5], [-0.95, -0.45, 0.48], [-1.05, 0.05, 0.42], [-0.1, -1.0, 0.38], [-0.9, 0.45, 0.32]].map(([a, bb, r]) => dot(hx + dir * u * a, hy + u * bb, u * r)).join('') + [[-1.2, -0.7, -1.6, -1.0], [-1.35, -0.1, -1.8, -0.1], [-0.5, -1.2, -0.7, -1.6]].map(([a, bb, c, d]) => taper([[hx + dir * u * a, hy + u * bb, u * 0.22], [hx + dir * u * c, hy + u * d, u * 0.04]])).join(''); };
/** A feathered cap on a profile head facing dir. */
const featherCap = (b, dir) => { const u = b.unit, [hx, hy] = b.head; return smooth([[hx - dir * u * 0.95, hy - u * 0.35], [hx - dir * u * 0.7, hy - u * 1.05], [hx + dir * u * 0.2, hy - u * 1.2], [hx + dir * u * 0.95, hy - u * 0.55, 0], [hx + dir * u * 0.3, hy - u * 0.6], [hx - dir * u * 0.3, hy - u * 0.45]]) + taper([[hx - dir * u * 0.5, hy - u * 0.95, u * 0.34], [hx - dir * u * 1.3, hy - u * 1.6, u * 0.3], [hx - dir * u * 2.2, hy - u * 1.75, u * 0.04]]); };
/** A scarf over the lower face (facing dir) with two tails streaming back. */
const scarf = (b, dir, lift = 0) => { const u = b.unit, [hx, hy] = b.head; return smooth([[hx - dir * u * 0.7, hy + u * 0.05], [hx + dir * u * 1.05, hy + u * 0.1], [hx + dir * u * 0.95, hy + u * 0.75], [hx + dir * u * 0.3, hy + u * 1.15], [hx - dir * u * 0.65, hy + u * 1.0]]) + taper([[hx - dir * u * 0.6, hy + u * 0.6, u * 0.5], [hx - dir * u * 1.8, hy + u * (0.9 - lift), u * 0.42], [hx - dir * u * 3.0, hy + u * (0.8 - lift * 1.8), u * 0.25], [hx - dir * u * 3.8, hy + u * (1.1 - lift * 2.4), u * 0.06]]) + taper([[hx - dir * u * 0.6, hy + u * 0.8, u * 0.4], [hx - dir * u * 1.5, hy + u * (1.5 - lift * 0.6), u * 0.32], [hx - dir * u * 2.4, hy + u * (1.8 - lift * 1.3), u * 0.06]]); };
/** A head wrap / cowl hugging the head with a tail of cloth behind, for a profile facing dir. */
const wrap = (b, dir) => { const u = b.unit, [hx, hy] = b.head; return smooth([[hx - dir * u * 0.9, hy + u * 0.55], [hx - dir * u * 0.95, hy - u * 0.35], [hx - dir * u * 0.3, hy - u * 1.12], [hx + dir * u * 0.45, hy - u * 0.95], [hx + dir * u * 0.62, hy - u * 0.45], [hx + dir * u * 0.1, hy - u * 0.2], [hx - dir * u * 0.2, hy + u * 0.6]]); };

/* ------------------------------------------------------------------ turtles */

/** A sea turtle swimming right in its own frame, center near (0, 0): domed shell, beaked head, a long near flipper sweeping down and the far flipper raised. */
const seaTurtleD = (raised = true) => smooth([[-42, 0], [-37, -15], [-20, -24], [2, -27], [22, -23], [36, -12], [42, -3], [30, 4], [0, 6], [-28, 4]]) +
  taper([[32, -4, 11], [44, -7, 8.5], [52, -8, 7]]) + smooth([[49, -13], [57, -14.5], [64, -12], [67, -8.5], [63, -5], [56, -4], [50, -4]]) +
  taper([[22, 1, 10], [34, 12, 8.5], [28, 24, 6], [14, 34, 2.8], [4, 38, 0.6]]) +
  (raised ? taper([[16, -16, 8], [22, -30, 6.5], [14, -42, 4], [2, -50, 1]]) : '') +
  taper([[-32, 2, 7.5], [-43, 9, 5.5], [-52, 11, 1.6]]) + taper([[-28, -4, 5], [-40, -9, 3.5], [-47, -9, 1]]) + taper([[-40, 0, 3.2], [-47, 2, 1]]);
/** Shell plate lines and the eye of seaTurtleD, in its own frame. */
const seaTurtleLines = (c) => stroke('M-36 -6Q-20 -17 2 -20Q22 -18 36 -6M-24 -14L-30 -3M-10 -19L-12 -2M6 -20L8 -1M20 -16L24 -3M-20 -21L-24 -14M0 -26L-2 -19.5M20 -22L17 -17.5M-36 1Q0 8 38 0', 0.7, c, 'opacity=".75"') + stroke('M58 -6.5Q62 -6 65 -8', 0.5, c, 'opacity=".7"') + circ(59, -10.5, 1.3, c);

/** A land tortoise walking right, feet on y = 0: high domed shell with a rim skirt, four pillar legs with claws, a raised neck and beaked head. */
const tortoiseD = () => {
  const claw = (fx, w) => [-0.35, 0, 0.35].map((k) => `M${P(fx + w * 0.3 + k * w, -1.6)}l${r1(w * 0.22)} 1.6l${r1(-w * 0.34)} 0.3Z`).join('');
  return smooth([[-38, -14], [-35, -31], [-22, -45], [0, -50], [22, -45], [34, -32], [38, -16]]) + 'M-42 -15Q0 -8 42 -17L41 -11Q0 -3 -41 -9Z' +
    taper([[12, -14, 10], [14, -5, 9], [15, 0, 8.6]]) + claw(15, 8.6) + taper([[-12, -14, 10], [-13, -5, 9], [-14, 0, 8.6]]) + claw(-14, 8.6) +
    taper([[25, -14, 13], [28, -6, 11.5], [29, 0, 11]]) + claw(29, 11) + taper([[-25, -14, 13.5], [-27, -6, 12], [-28, 0, 11.5]]) + claw(-28, 11.5) +
    taper([[30, -20, 10.5], [40, -30, 8], [47, -37, 7]]) + smooth([[43, -40], [51, -44], [59, -43], [64, -39], [63, -35], [57, -33], [50, -33], [45, -34]]) + 'M62 -36l3 2.4l-4 0.4Z' +
    taper([[-38, -13, 4], [-45, -9, 1.4]]);
};
const tortoiseLines = (c) => stroke('M-36 -18Q0 -12 37 -20M-12 -46L-4 -38L8 -38L14 -46M-4 -38L-8 -26M8 -38L13 -27M-8 -26L13 -27M-8 -26L-24 -30L-22 -42M13 -27L27 -32L24 -42M-24 -30L-33 -20M27 -32L34 -22M-8 -26L-10 -15M13 -27L14 -16', 0.7, c, 'opacity=".75"') + circ(56, -39.5, 1.3, c) + stroke('M57 -35.4Q60 -35 63 -36.5', 0.5, c, 'opacity=".7"');

/** Blue Turtle: a sea turtle glides through sunlit blue water above a coral reef, one flipper raised mid-stroke, light shafts slanting down from the surface and small fish and bubbles around it. */
export function nturtleu() {
  const R = rng(55101);
  const fish = (x, y, s, d) => at(x, y, s, d, solid('M-6 0Q-2 -3 4 -2.4Q7 -1 8 0Q7 1 4 2.4Q-2 3 -6 0ZM-5 0L-10 -3.4L-9 0L-10 3.4Z', '#123a5a'));
  return svg(defs([[0, '#bfeaff'], [0.25, '#4aa8d8'], [0.7, '#14548a'], [1, '#062444']], '#d8f6ff'), [
    rect('url(#sky)'), path('M-6 8Q30 4 60 8T120 7T206 8V-6H-6Z', '#e8faff', 'opacity=".5"'),
    beam(40, -4, 20, 140, 6, 22, '#e8fbff', 0.16), beam(96, -4, 82, 140, 8, 26, '#e8fbff', 0.14), beam(150, -4, 142, 140, 6, 20, '#e8fbff', 0.13),
    pool('glow', 104, 54, 70, '#9ae0ff', 0.4),
    fish(40, 40, 0.9, 1), fish(30, 48, 0.7, 1), fish(48, 52, 0.8, 1), fish(168, 92, 0.8, -1), fish(178, 86, 0.6, -1),
    path('M-6 146V116Q14 108 22 116Q28 104 40 112Q52 102 62 114Q78 110 90 118Q120 112 140 118Q156 106 170 114Q186 106 206 112V146Z', '#0a2a40'),
    stroke('M14 116V100M14 106l-5 -5M14 104l5 -6M60 112V92M60 100l-6 -6M60 98l6 -8M60 92l-3 -5M170 112V94M170 102l5 -6M170 99l-5 -5M128 118V106M128 110l4 -5', 2, '#0a2a40'),
    stroke('M14 100l-5 -5M60 92l-3 -5M60 90l6 -8M170 94l5 -6', 1, '#3a8ab0', 'opacity=".6"'),
    g('filter="url(#rim)"', [at(100, 62, 1.05, 1, solid(seaTurtleD()))]),
    at(100, 62, 1.05, 1, seaTurtleLines('#bfefff')),
    ...Array.from({ length: 10 }, () => circ(between(R, 150, 180), between(R, 20, 60), between(R, 0.6, 1.6), 'none', 'stroke="#e8fbff" stroke-width=".5" opacity=".8"')),
    specks(R, 40, 0, 0, 200, 120, '#e0f8ff', 0.3, 0.9, 0.55),
  ]);
}

/** Green Turtle: a domed tortoise plods along a mossy forest path, neck stretched forward, its plated shell and clawed pillar legs lit by golden light through the trees. */
export function nturtleg() {
  const R = rng(55102);
  return svg(defs([[0, '#1a3a1a'], [0.5, '#4a7a2a'], [0.85, '#c8c060'], [1, '#f0e8a0']], '#f4eca0'), [
    rect('url(#sky)'), pool('sun', 120, 50, 80, '#fff4b0', 0.6), beam(130, -6, 110, 120, 6, 24, '#fff8c8', 0.2), beam(160, -6, 150, 120, 4, 16, '#fff8c8', 0.16),
    pine(20, 100, 70, '#1e3a1a'), pine(186, 98, 64, '#1e3a1a'), oak(R, 50, 100, 60, '#26421e'), oak(R, 160, 100, 56, '#26421e'), pine(76, 98, 40, '#2e4a22'),
    path('M-6 100Q50 94 100 98T206 96V146H-6Z', '#2a4a1a'),
    path('M-6 146V120Q50 112 100 116T206 114V146Z', '#1a2e10'), path('M40 120Q100 110 170 116L176 122Q100 116 36 126Z', '#5a6a2a', 'opacity=".5"'),
    stroke('M10 122q4 -8 2 -14M14 122q2 -6 6 -9M182 118q-2 -7 2 -12M186 118q2 -5 6 -7', 1.2, '#1a2e10'),
    pool('back', 96, 90, 46, '#f8f0a0', 0.4),
    g('filter="url(#rim)"', [at(96, 120, 1.05, 1, solid(tortoiseD()))]),
    at(96, 120, 1.05, 1, tortoiseLines('#f0f0a0')),
    sparkles(R, 8, 10, 20, 190, 100, '#fff8c0', 1.6), specks(R, 40, 0, 0, 200, 120, '#f8f0b0', 0.3, 0.9, 0.6),
  ]);
}

/** Multicolor Turtle: a colossal island turtle wades through a blue sea with a whole green forest growing on its shell, its great head lifted toward the sun, gulls circling and a tiny sailboat beside it for scale. */
export function nturtlem() {
  const R = rng(55103);
  const tx = 96, ty = 100, s = 1.45;
  const T = (px, py) => [tx + px * s, ty + py * s];
  const trees = [[-26, -21, 22, 'p'], [-14, -25, 28, 'o'], [0, -27, 30, 'p'], [12, -25.5, 26, 'o'], [24, -21, 20, 'p'], [-34, -15, 14, 'p'], [32, -14, 14, 'o']]
    .map(([px, py, h, k]) => { const [x, y] = T(px, py); return k === 'p' ? pine(x, y + 1, h, SIL) : oak(R, x, y + 2, h, SIL); }).join('');
  const gull = (x, y, k) => stroke(`M${P(x - 4 * k, y)}q${r1(2 * k)} ${r1(-2 * k)} ${r1(4 * k)} 0q${r1(2 * k)} ${r1(-2 * k)} ${r1(4 * k)} 0`, 0.8, '#1a3a4a');
  return svg(defs([[0, '#2a6aa8'], [0.45, '#8ac8e0'], [0.75, '#e8e8b0'], [1, '#f8f0c0']], '#f4f8c8', [lin('sea', [[0, '#3a8ac0'], [1, '#0a3a5a']])], 1, 0.6), [
    rect('url(#sky)'), pool('sun', 168, 34, 40, '#fff8d0', 0.85), circ(168, 34, 9, '#fffbe8'),
    path(cloud(40, 28, 30) + cloud(110, 18, 24), '#f0f8ff', 'opacity=".6"'),
    path('M-6 92Q20 86 40 90L60 88V96H-6Z', '#3a6a5a', 'opacity=".6"'),
    path('M-6 96H206V146H-6Z', 'url(#sea)'), pool('seaG', 170, 100, 50, '#c8f0a0', 0.35),
    pool('forest', tx, ty - 50, 60, '#b0e070', 0.45),
    g('filter="url(#rim)"', [at(tx, ty, s, 1, solid(seaTurtleD(false))), trees,
      path('M176 104l8 0l-2 3h-5Z', SIL), stroke('M180 104V94', 0.6), path('M180.4 95L184 102H180.4Z', SIL)]),
    at(tx, ty, s, 1, stroke('M-36 -6Q-20 -17 2 -20Q22 -18 36 -6M-10 -19L-12 -2M6 -20L8 -1M-24 -14L-30 -3M20 -16L24 -3', 0.6, '#d8f0a0', 'opacity=".7"') + circ(59, -10.5, 1.2, '#fff8c0')),
    path('M-6 104Q30 100 60 104T120 104T206 104V146H-6Z', '#0d3a5a', 'opacity=".85"'),
    stroke('M20 108q8 -3 16 0M70 112q10 -3 20 0M120 108q8 -3 16 0M150 116q10 -3 20 0M30 124q10 -3 20 0M100 128q12 -3 24 0', 0.9, '#bfe8ff', 'opacity=".7"'),
    stroke('M50 104q4 -3 8 0M140 104q4 -3 8 0', 1, '#eaffff'),
    gull(140, 40, 1.2), gull(126, 30, 0.9), gull(60, 44, 1), sparkles(R, 8, 120, 10, 200, 70, '#fffbe0', 1.6),
    specks(R, 30, 0, 0, 200, 96, '#ffffff', 0.3, 0.8, 0.5),
  ]);
}

/* ------------------------------------------------------------------ sphinxes */

/**
 * A sphinx crouched facing right in its own frame, belly on y = 0: lion body with folded haunch and hind paw, two forelegs stretched forward,
 * a raised feathered wing, a tufted tail, and a human head in profile under a striped headdress with a short beard.
 */
/** Scales every coordinate pair of an absolute path about the sphinx's neck so the head reads larger. */
const HK = 1.4, HX = 36, HY = -40;
const big = (d) => { let i = 0; return d.replace(/-?\d+(\.\d+)?/g, (n) => r1((i++ % 2 === 0 ? HX + (n - HX) * HK : HY + (n - HY) * HK))); };
const sphinxD = (wingUp = 30, wingSpan = 48, back = 0) => (back ? spreadWing(10, -30, back, back * 0.9, -1, 6) : '') + featherWing(4, -26, wingSpan, wingUp, -1) +
  smooth([[-46, 0], [-50, -10], [-44, -22], [-30, -26], [-6, -24], [12, -27], [22, -34], [30, -30], [32, -14], [28, 0]]) +
  smooth([[-51, 0], [-53, -13], [-44, -25], [-28, -24], [-20, -12], [-22, 0]]) + taper([[-26, -3, 6], [-12, -1.4, 5], [-2, -0.4, 4.4]]) +
  taper([[-48, -8, 3.4], [-58, -5, 2.6], [-64, -14, 2], [-59, -22, 1.4]]) + dot(-58, -23, 2.6) +
  taper([[18, -11, 8.4], [34, -8, 7], [50, -7, 6]]) + smooth([[47, -10.5], [56, -10.5], [60, -7], [58, -4], [48, -4]]) +
  taper([[22, -7, 10], [38, -3.4, 8], [54, -2, 7]]) + smooth([[51, -6], [61, -6], [65, -2], [63, 1], [51, 1]]) +
  smooth([[14, -10], [16, -32], [26, -42], [37, -40], [40, -22], [33, -6]]) +
  big('M27 -42L28 -60Q36 -70 45 -62L44 -56L41 -54L42 -46L47 -34L38 -37L34 -45Z') +
  big('M44 -61L46.4 -57L49.4 -54L46.4 -52.6L47.2 -50.6L45.8 -49.2L45.4 -46.4L41 -45L41 -55Z') + big('M43.6 -47L46.6 -47L46.8 -41L44.6 -40.4Z');
/** Headdress stripes, crown band, eye and feather lines of sphinxD, in its own frame. */
const sphinxLines = (c, eyeC) => stroke(big('M30 -58L29 -44M33 -63L32 -44M37 -65L36.4 -47M41 -64L39 -50M38 -40L44 -36M36 -44L45 -38'), 0.6, c, 'opacity=".8"') +
  stroke(big('M29 -61Q37 -67 45 -61.6'), 1, c) + circ(HX + 1 * HK, HY - 27.4 * HK, 1.2, c) + stroke('M-14 -27Q-28 -40 -44 -36M-10 -26Q-24 -46 -42 -48M-30 -14Q-26 -4 -22 -2M20 -24Q28 -16 30 -8', 0.55, c, 'opacity=".6"') + eye(HX + 9.4 * HK, HY - 16.4 * HK, 1.2, eyeC);

/**
 * A sphinx sitting upright in three-quarter view in its own frame, feet on y = 0: haunch and hind paw on the ground, two straight forelegs,
 * a deep chest, a front-facing human head in a striped headdress with a short beard, a tail curled round the front paws, and one feathered wing raised from the back.
 */
const sitSphinxD = () => spreadWing(-4, -50, 50, 58, -1, 7) +
  smooth([[-36, 0], [-40, -14], [-32, -30], [-16, -34], [-6, -24], [-6, 0]]) + taper([[-32, -2.4, 6], [-18, -1.4, 5], [-8, -0.6, 4.6]]) +
  smooth([[-26, -26], [-18, -44], [-4, -58], [8, -62], [20, -58], [24, -44], [22, -30], [10, -23], [-4, -21]]) +
  taper([[2, -30, 9.4], [3, -14, 7.6], [4, -3, 7]]) + smooth([[-1, -4], [8, -4], [10, -1], [9, 1], [-1, 1]]) +
  taper([[15, -30, 9], [16, -14, 7.4], [17, -3, 6.8]]) + smooth([[12, -4], [21, -4], [23, -1], [22, 1], [12, 1]]) +
  taper([[-36, -3, 3.6], [-22, 3, 3], [-4, 4, 2.4], [8, 3.4, 1.8], [14, 1, 1.2]]) + dot(15, 0.4, 2.2) +
  taper([[8, -66, 9], [9, -58, 12]]) +
  'M-2 -77Q8 -95 19 -77L23 -60L17 -58L14.6 -70H2.4L0 -58L-6 -60Z' +
  smooth([[2, -80], [8.6, -82], [14.6, -80], [15, -72], [12, -66, 0], [8.6, -64.6], [5, -66, 0], [2, -72]]) + 'M6.6 -65.4H10.6L10 -60H7.2Z';
/** Headdress stripes, crown band, glowing eyes and feather lines of sitSphinxD, in its own frame. */
const sitSphinxLines = (c, eyeC) => stroke('M-1 -74L-4.6 -61M1 -77L-1.6 -60M17 -77L20.6 -61M15 -79.6L17.6 -60M4 -83L3 -80M8.6 -86V-82M13 -83L14 -80', 0.6, c, 'opacity=".85"') +
  stroke('M0.4 -79.4Q8.6 -84 16.8 -79.4', 1, c) + circ(8.6, -86, 1.2, c) + stroke('M5.4 -71.6Q8.6 -70.4 11.8 -71.6M7.2 -67.4H10', 0.5, c, 'opacity=".75"') +
  stroke('M-20 -40Q-30 -28 -28 -10M2 -48Q10 -52 18 -48', 0.55, c, 'opacity=".55"') +
  eye(5.6, -74.4, 1.2, eyeC) + eye(11.6, -74.4, 1.2, eyeC, -1);

/** Blue Sphinx: a sphinx sits upright on a stone plinth before an ancient library doorway in a stormy night, one feathered wing raised high, facing out with glowing eyes under its striped headdress while a riddle-glyph glows beside it. */
export function nsphinxu() {
  const R = rng(55201);
  const x = 110, gy = 116, s = 0.98;
  return svg(defs([[0, '#040a22'], [0.5, '#163a6a'], [0.85, '#3a7aaa'], [1, '#8ac0e0']], '#bfe8ff'), [
    rect('url(#sky)'), moon(176, 24, 8, '#e8f4ff', 3), path(cloud(60, 16, 34) + cloud(130, 10, 24), '#0a1a34', 'opacity=".8" filter="url(#soft)"'),
    zap(bolt(28, 2, 18, 48, 55201, 6, 5), 1, '#8ac8ff', '#eef8ff'),
    path('M-6 112Q40 108 80 110T206 108V146H-6Z', '#0c2a4a'), stroke('M10 124q8 -4 16 0M50 132q10 -4 20 0M160 128q10 -4 20 0', 0.9, '#bfe8ff', 'opacity=".6"'),
    path('M150 112V50h8v62ZM170 112V46h8v66ZM190 112V50h8v62ZM146 50L174 34L206 48V54H146Z', '#183858'),
    pool('door', 174, 92, 18, '#7ac8ff', 0.5), path('M181 112V90q4 -6 8 0V112Z', '#bfe8ff', 'opacity=".5"'),
    path('M70 116H152V124H70Z', '#1a3a60'), path('M64 124H158V146H64Z', '#0e2240'), stroke('M70 116H152M64 124H158', 1, '#6aa0d0'),
    pool('rid', 160, 70, 16, '#9ad8ff', 0.6),
    g('filter="url(#rim)"', [at(x, gy, s, 1, solid(sitSphinxD()))]),
    at(x, gy, s, 1, sitSphinxLines('#bfe8ff', '#e8faff')),
    `<g filter="url(#glow)" opacity=".7"><circle cx="160" cy="70" r="6.4" fill="none" stroke="#bfeaff" stroke-width="1.4"/></g>`, stroke('M160 63.6V76.4M153.6 70H166.4M155.6 65.6L164.4 74.4', 0.7, '#eaf8ff'), circ(160, 70, 6.4, 'none', 'stroke="#eaf8ff" stroke-width=".8"'),
    specks(R, 40, 0, 0, 200, 110, '#cfeaff', 0.3, 0.9, 0.6),
  ]);
}

/** Multicolor Sphinx: a sphinx with both wings spread crouches on a temple stair between golden dawn and blue twilight, the sun rising on one side and stars on the other. */
export function nsphinxm() {
  const R = rng(55202);
  const x = 92, gy = 112, s = 1.05;
  return svg(defs([[0, '#1a3a7a'], [0.45, '#5a8ac0'], [0.62, '#e8c890'], [1, '#fff4d0']], '#fff4d8', [], 1, 0.15), [
    rect('url(#sky)'), pool('sun', 176, 62, 50, '#fff0b0', 0.85), circ(176, 62, 10, '#fffbe8'), rays(176, 62, 14, 80, 20, '#fff6d0', 0.8, 0.35),
    sparkles(R, 14, 0, 0, 80, 60, '#eaf4ff', 1.6), moon(22, 22, 5, '#e8f0ff', 2),
    path('M130 96V70l4 -4h20l4 4v26ZM136 70V60h16v10ZM166 96V78h16v18Z', '#c8a878', 'opacity=".7"'), path('M10 96V64h6v32ZM22 96V60h6v36Z', '#3a5a8a', 'opacity=".7"'),
    path('M-6 96H206V146H-6Z', '#6a6070'), path('M-6 96H206V100H-6ZM6 104H194V108H6ZM16 112H184V146H16Z', '#4a4458'),
    stroke('M-6 100H206M6 108H194M16 112H184', 0.8, '#e8d0a0', 'opacity=".6"'),
    path('M20 112l-4 -16h8ZM180 112l4 -16h-8Z', '#4a4458'),
    g('filter="url(#rim)"', [at(x, gy, s, 1, solid(sphinxD(26, 44, 54)))]),
    at(x, gy, s, 1, sphinxLines('#fff0c8', '#fff8e0')),
    specks(R, 30, 0, 0, 200, 96, '#fff8e8', 0.3, 0.9, 0.6),
  ]);
}

/* ------------------------------------------------------------------ kor */

/** White Kor: a tall slender nomad in pale wind-blown robes slides along a rope strung across a deep sunlit chasm, both hands gripping a hook on the line, a coil of rope over his shoulder and a grappling hook bitten into the far cliff. */
export function nkorw() {
  const R = rng(55301);
  const x = 100, gy = 133;
  const b = biped({ x, ground: gy, h: 72, build: 0.78, stance: 0.35, head: PROF, armL: [0.35, -1.2, -0.55, -2.45], armR: [0.35, -1.25, -0.55, -2.4] });
  const u = b.unit, [hx, hy] = b.head;
  const ropeY = (t) => 42 * (1 - t) * (1 - t) + 2 * (1 - t) * t * 66 + 36 * t * t;
  const rope = 'M30 42Q101 66 172 36';
  const hy0 = b.hands.L[1];
  const hook = stroke(`M${P(x - 2.6, hy0 - 0.4)}V${r1(ropeY(0.5) - 5)}q0 -3.2 3 -3.2q3 0 3 3`, 1.4, SIL);
  const robeTails = coat(b, 2.3, -1.1) + taper([[x - u * 0.6, b.shoulderY + u * 0.3, u * 0.6], [x - u * 1.8, b.waistY, u * 0.55], [x - u * 3.2, b.hipY, u * 0.4], [x - u * 4.2, b.hipY - u * 0.2, u * 0.06]]);
  const wrapTail = taper([[hx - u * 0.7, hy - u * 0.2, u * 0.4], [hx - u * 2, hy - u * 0.1, u * 0.34], [hx - u * 3.2, hy + u * 0.3, u * 0.05]]);
  const coil = `<ellipse cx="${r1(x - u * 0.1)}" cy="${r1(b.shoulderY + u * 1.3)}" rx="${r1(u * 0.85)}" ry="${r1(u * 1.25)}" transform="rotate(-30 ${r1(x)} ${r1(b.shoulderY + u * 1.3)})" fill="none" stroke="${SIL}" stroke-width="${r1(u * 0.32)}"/>`;
  const grapnel = (gx, gyy, a) => `<g transform="translate(${gx} ${gyy}) rotate(${a})">${stroke('M0 0V-7M0 0q-3.6 0 -4 -3.6M0 0q3.6 0 4 -3.6M0 -0.4l0 3.4', 1.3, SIL)}</g>`;
  const birds = (bx, by, k) => stroke(`M${P(bx - 3 * k, by)}q${r1(1.5 * k)} ${r1(-1.6 * k)} ${r1(3 * k)} 0q${r1(1.5 * k)} ${r1(-1.6 * k)} ${r1(3 * k)} 0`, 0.6, '#8a6a4a');
  return svg(defs([[0, '#7a8ac0'], [0.4, '#e8c890'], [0.75, '#fff0c8'], [1, '#fffbe8']], '#fff6d0', [lin('mist', [[0, '#f8e8c0', 0], [1, '#c8a878']])]), [
    rect('url(#sky)'), pool('sun', 118, 30, 70, '#fff8d8', 0.8), rays(118, 30, 12, 100, 22, '#fffbe8', 0.8, 0.3),
    path('M56 140V80l6 -10l4 -18l6 10l2 18l4 6V140ZM128 140V86l4 -12l6 -14l5 16l3 12V140ZM90 140V100l5 -6l5 6V140Z', '#d8b888', 'opacity=".7"'),
    path(cloud(80, 112, 34) + cloud(140, 118, 30) + cloud(40, 124, 26), '#fff4dc', 'opacity=".7" filter="url(#smoke)"'),
    birds(150, 60, 1.2), birds(140, 70, 0.9), birds(60, 58, 1),
    g('filter="url(#rim)"', [
      path('M-6 146V40L8 38L18 42L30 40L36 48L32 62L38 76L30 96L36 116L28 146Z', SIL), path('M206 146V32L190 30L176 36L170 44L174 60L166 80L172 104L166 124L172 146Z', SIL),
      grapnel(172, 38, 70), stroke(rope, 0.9, SIL),
      solid(robeTails + wrapTail + wrap(b, 1)), fig(b), hook, coil,
      grapnel(x + u * 0.85, b.waistY + u * 1.0, 160),
    ]),
    stroke(rope, 0.4, '#fff4d0', 'opacity=".8"'),
    path(cloud(30, 136, 28) + cloud(176, 136, 30), '#f8e8c8', 'opacity=".55" filter="url(#smoke)"'),
    sparkles(R, 8, 40, 10, 180, 100, '#fffbe8', 1.6), specks(R, 30, 0, 0, 200, 120, '#fff8e0', 0.3, 0.8, 0.6),
  ]);
}

/* ------------------------------------------------------------------ frogs */

/** A frog sitting facing right in its own frame, belly on y = 0: wide flat head with a bulging eye on top, folded haunch, long webbed hind foot and braced front legs. */
const frogSideD = () => smooth([[-18, -2], [-19, -9], [-13, -16], [-3, -18], [7, -19], [16, -18], [24, -14], [28, -9], [27, -6], [20, -4], [10, -2], [0, 0]]) +
  'M7.6 -20a5.2 5.2 0 1 0 10.4 0a5.2 5.2 0 1 0 -10.4 0Z' + 'M16.4 -18.6a3.6 3.6 0 1 0 7.2 0a3.6 3.6 0 1 0 -7.2 0Z' +
  smooth([[-20, -1], [-21.5, -9], [-15, -15.5], [-5, -13.5], [-1, -6], [-4, 0.4]]) + taper([[-6, -1, 4.2], [6, 0, 3], [11, 0.6, 2.4]]) +
  'M10 -0.8L19 -2L16.4 0L21.6 0.6L16 1.4L18.6 2.8L10 1.8Z' +
  taper([[18, -6, 4.6], [20, -2, 3.4], [21, 1, 2.8]]) + 'M19 0.4L15.4 2.2L19.4 2L21 3.2L22 1.8L25 2.2L22.4 0Z' +
  taper([[23.4, -6, 3.4], [25, -2, 2.6], [25.6, 1, 2.2]]) + 'M24.4 0.4L23 2.2L26 1.6L28.6 2.4L26.6 0Z';
const frogSideLines = (c, eyeC) => stroke('M28 -8.4Q20 -7.2 10 -8.6M-19 -6Q-17 -13 -9 -12.6Q-3 -10 -3 -3', 0.55, c, 'opacity=".8"') + eye(12.8, -21, 1.9, eyeC) + eye(20.2, -19.4, 1.3, eyeC);
/** A frog seen from the front in its own frame, belly on y = 0: broad flat head, two bulging eyes on top, folded hind legs at the sides with splayed webbed feet, braced front legs. */
const frogFrontD = () => smooth([[-16, 0], [-21, -6], [-22, -14], [-16, -20], [-6, -22.5], [6, -22.5], [16, -20], [22, -14], [21, -6], [16, 0]]) +
  [-1, 1].map((d) => `M${P(d * 12 - 6.4, -22)}a6.4 6.4 0 1 0 12.8 0a6.4 6.4 0 1 0 -12.8 0Z` +
    smooth([[d * 16, -2], [d * 25, -11], [d * 33, -10], [d * 35, -3], [d * 28, 1]].map(([a, b2]) => [a, b2])) +
    `M${P(d * 30, -0.6)}L${P(d * 41, -2.4)}L${P(d * 37, 0)}L${P(d * 43, 1.6)}L${P(d * 36, 1.6)}L${P(d * 38.6, 4.4)}L${P(d * 28, 2)}Z` +
    taper([[d * 9, -9, 5.4], [d * 11, -3, 4], [d * 12, 0.6, 3.2]]) + [[-4, 2.6], [0, 3.6], [4, 2.6]].map(([dx, dy]) => taper([[d * 12, 0.4, 1.6], [d * 12 + dx, dy, 1.1]]) + dot(d * 12 + dx, dy, 0.9)).join('')).join('');
const frogFrontLines = (c, eyeC) => stroke('M-17 -12.5Q0 -10 17 -12.5M-26 -9Q-30 -6 -32 -2M26 -9Q30 -6 32 -2', 0.6, c, 'opacity=".8"') + eye(-12, -23, 2.4, eyeC) + eye(12, -23, 2.4, eyeC, -1);

/** Blue Frog: a frog sits on a lily pad in a moonlit blue pond during soft rain, bulging eyes gleaming, rain rings spreading across the water around it and reeds rising behind. */
export function nfrogu() {
  const R = rng(55401);
  const x = 98, gy = 104, s = 1.75;
  const rain = Array.from({ length: 40 }, () => { const rx = between(R, -10, 210), ry = between(R, -10, 100); return `M${P(rx, ry)}l-1.6 7`; }).join('');
  const rings = Array.from({ length: 9 }, () => { const cx = between(R, 10, 190), cy = between(R, 110, 136), w = between(R, 4, 9); return `<ellipse cx="${r1(cx)}" cy="${r1(cy)}" rx="${r1(w)}" ry="${r1(w * 0.28)}" fill="none" stroke="#bfe4ff" stroke-width=".6" opacity=".7"/>`; }).join('');
  return svg(defs([[0, '#061030'], [0.5, '#16386a'], [0.85, '#3a6a9a'], [1, '#6a9ac0']], '#bfe4ff'), [
    rect('url(#sky)'), moon(150, 28, 10, '#e8f4ff', 3),
    path('M-6 90Q40 84 80 88T206 86V100H-6Z', '#0e2440'),
    stroke('M14 100V54M20 100V62M26 100V48M172 100V58M180 100V50M188 100V64', 1.6, '#0c2038'), path('M24 48q2 -8 4 0v8h-4ZM178 50q2 -8 4 0v8h-4Z', '#0c2038'),
    path('M-6 98H206V146H-6Z', '#0c2a4a'), pool('refl', 150, 116, 30, '#bfe4ff', 0.3), rings,
    `<ellipse cx="${x + 2}" cy="${gy + 1}" rx="44" ry="8" fill="#0e3a3a"/>`, path(`M${x + 2} ${gy + 1}L${x + 30} ${gy - 4}L${x + 34} ${gy + 2}Z`, '#0c2a4a'),
    stroke(`M${x - 40} ${gy + 2}Q${x} ${gy + 10} ${x + 44} ${gy + 2}`, 0.8, '#6ac0a0', 'opacity=".7"'),
    `<ellipse cx="40" cy="120" rx="18" ry="4" fill="#0e3a3a"/><ellipse cx="166" cy="126" rx="14" ry="3.4" fill="#0e3a3a"/>`,
    g('filter="url(#rim)"', [at(x, gy, s, 1, solid(frogSideD()))]),
    at(x, gy, s, 1, frogSideLines('#bfe4ff', '#e8f8a0')),
    stroke(rain, 0.5, '#bfe4ff', 'opacity=".55"'), specks(R, 20, 0, 0, 200, 90, '#dff0ff', 0.3, 0.8, 0.6),
  ]);
}

/** Green Frog: a broad frog faces out from a mossy log in a sunlit jungle, bulging eyes on top of its wide flat head and front legs braced, ferns and hanging vines around it and fireflies drifting. */
export function nfrogg() {
  const R = rng(55402);
  const x = 100, gy = 102, s = 1.6;
  const fernL = (fx, fy, L, a, k) => { let d = ''; const c = Math.cos(a), sn = Math.sin(a); for (let i = 1; i < 9; i++) { const t = i / 9, px = fx + c * L * t, py = fy + sn * L * t + t * t * 6; d += taper([[px, py, 1.6 * (1 - t) + 0.4], [px + k * 5 * (1 - t) - sn * 4, py - 4 * (1 - t) + c * 2, 0.2]]) + taper([[px, py, 1.6 * (1 - t) + 0.4], [px - k * 2 + sn * 5 * (1 - t), py + 4 * (1 - t), 0.2]]); } return d + taper([[fx, fy, 1.6], [fx + c * L, fy + sn * L + 6, 0.4]]); };
  return svg(defs([[0, '#0e2a10'], [0.5, '#2a6a22'], [0.82, '#a8c840'], [1, '#f0f0a0']], '#e8f8a0'), [
    rect('url(#sky)'), pool('sun', 100, 46, 80, '#f8f8b0', 0.55), beam(110, -6, 96, 110, 6, 22, '#fffbd0', 0.2), beam(60, -6, 50, 110, 4, 14, '#fffbd0', 0.14),
    path('M-6 -6H40Q30 20 36 50Q20 70 -6 74Z', '#122a10'), path('M206 -6H160Q172 24 164 56Q182 76 206 80Z', '#122a10'),
    stroke('M60 -4Q62 20 58 40M70 -4Q74 14 72 30M140 -4Q136 24 142 46M152 -4Q150 10 154 24', 1.2, '#1a3a14'),
    solid(fernL(30, 96, 34, -0.5, 1) + fernL(20, 104, 30, -1.1, 1) + fernL(170, 96, 34, -2.64, -1) + fernL(182, 104, 28, -2.1, -1), '#163014'),
    path('M-6 146V112Q20 104 60 106L150 104Q186 104 206 110V146Z', '#122a0e'),
    path('M30 112Q30 100 40 100H162Q172 100 172 112Q172 122 162 122H40Q30 122 30 112Z', '#2a3a14'), `<ellipse cx="166" cy="111" rx="5" ry="10" fill="#4a5a24"/>`, stroke('M40 104H156M44 116H150', 0.8, '#5a7a2a', 'opacity=".7"'),
    path('M36 102Q60 96 90 100Q130 96 164 102L164 104H36Z', '#4a7a1a'),
    pool('halo', x, gy - 20, 40, '#e8f8a0', 0.35),
    g('filter="url(#rim)"', [at(x, gy, s, 1, solid(frogFrontD()))]),
    at(x, gy, s, 1, frogFrontLines('#e8f8a0', '#f8e040')),
    ...Array.from({ length: 12 }, () => { const fx = between(R, 10, 190), fy = between(R, 20, 96); return circ(fx, fy, 2.4, '#f8f080', 'opacity=".35" filter="url(#soft)"') + circ(fx, fy, 0.7, '#fffbd0'); }),
    specks(R, 30, 0, 0, 200, 110, '#f0f8b0', 0.3, 0.8, 0.5),
  ]);
}

/** A frog sitting up facing right in its own frame, belly on y = 0: a wide flat head with two bulging eyes on top, straight braced front legs with splayed fingers, and a hind leg folded in a Z beside the body with a long webbed foot. */
const frogCroakD = () => smooth([[-20, 0], [-25, -8], [-22, -17], [-10, -24], [4, -29], [18, -31], [28, -28], [34, -24, 0], [33.4, -20], [26, -17], [16, -15], [8, -10], [0, -4], [-8, 0]]) +
  'M8.4 -32a5.6 5.6 0 1 0 11.2 0a5.6 5.6 0 1 0 -11.2 0Z' + 'M18.2 -31.4a4 4 0 1 0 8 0a4 4 0 1 0 -8 0Z' +
  taper([[-18, -8, 10], [-6, -9, 7.5], [1, -6, 5]]) + taper([[1, -6, 4.6], [-10, -2.6, 3.6], [-20, -1, 3]]) + taper([[-21, 0, 2.8], [-8, 0.8, 2], [5, 1.2, 1.4]]) +
  'M4 0.2L12 -0.6L9 1L13.6 2L8 2.2L10 3.6L3 2.4Z' +
  taper([[10, -15, 5.6], [14, -7, 3.8], [15, -1, 3]]) + [[11, 1.6], [15, 2], [19, 1.4]].map(([fx, fy]) => taper([[15, -0.6, 1.4], [fx, fy, 0.9]]) + dot(fx, fy, 0.9)).join('') +
  taper([[18, -16, 4.4], [21, -8, 3], [22, -1, 2.6]]) + [[19.4, 1.4], [23, 1.8], [26, 1]].map(([fx, fy]) => taper([[22, -0.6, 1.2], [fx, fy, 0.8]]) + dot(fx, fy, 0.8)).join('');
/** Mouth, nostril, thigh and leg lines and the eyes of frogCroakD, in its own frame. */
const frogCroakLines = (c, eyeC) => stroke('M33.6 -21.4Q24 -19.6 12 -20.6Q9 -20 8.6 -17.6', 0.8, c) + circ(30.6, -25.4, 0.6, c) +
  stroke('M-23 -10Q-12 -15.4 -2 -10.4Q2 -7.4 0.6 -3.6M-19 -3.6Q-10 -5.6 -1 -6.6M9 -14Q13 -8 14 -2', 0.65, c, 'opacity=".8"') + eye(14, -33, 2.1, eyeC) + eye(22.2, -32.2, 1.5, eyeC);

/** Multicolor Frog: a frog sits up on a mossy log in a moonlit violet swamp and croaks, front legs braced, eyes bulging on its wide flat head and its throat sac swelling with a green glow, glowing mushrooms and mist around it. */
export function nfrogm() {
  const R = rng(55403);
  const x = 88, gy = 100, s = 2.0;
  const shroom = (mx, my, h, c) => stroke(`M${P(mx, my)}V${r1(my - h)}`, 1.2, '#1a1028') + path(`M${P(mx - h * 0.5, my - h)}Q${P(mx, my - h * 1.6)} ${P(mx + h * 0.5, my - h)}Z`, c) + pool(`sh${Math.round(mx)}`, mx, my - h, h * 1.6, c, 0.5);
  return svg(defs([[0, '#0a0418'], [0.45, '#2a1450'], [0.8, '#3a5a4a'], [1, '#6a9a5a']], '#d8b8ff'), [
    rect('url(#sky)'), moon(40, 24, 9, '#efe4ff', 3),
    path('M-6 84Q14 66 16 40Q18 20 12 -6H-6Z', '#120a20'), path('M206 80Q184 60 186 34Q188 14 196 -6H206Z', '#120a20'),
    stroke('M26 -4Q30 26 24 50M172 -4Q168 20 174 46', 1.2, '#1a1030'),
    path('M-6 96Q50 90 100 94T206 92V146H-6Z', '#140c22'), pool('green', 130, 100, 60, '#6af07a', 0.25),
    path('M-6 146V112Q60 106 100 110T206 110V146Z', '#0c1a14'),
    stroke('M20 124q8 -3 16 0M150 128q10 -3 20 0M70 132q10 -3 20 0', 0.8, '#a8f0a0', 'opacity=".5"'),
    shroom(22, 104, 7, '#8af08a'), shroom(30, 106, 5, '#c0a0ff'), shroom(176, 102, 8, '#c0a0ff'), shroom(184, 104, 5, '#8af08a'),
    pool('sac', x + 29 * s, gy - 12 * s, 22, '#7aff8a', 0.6),
    g('filter="url(#rim)"', [solid(taper([[-6, gy + 20, 12], [30, gy + 10, 10], [70, gy + 5, 9], [110, gy + 4.6, 8.4], [150, gy + 6, 7], [180, gy + 14, 5.4], [206, gy + 22, 4]]) + taper([[44, gy + 8, 4], [40, gy - 4, 2.6], [34, gy - 10, 1]])), at(x, gy, s, 1, solid(frogCroakD()))]),
    stroke(`M20 ${gy + 8}Q80 ${gy - 2} 150 ${gy + 2}`, 1.2, '#7ac87a', 'opacity=".55"'),
    at(x, gy, s, 1, `<ellipse cx="29.4" cy="-12.6" rx="6.6" ry="5.2" fill="#8aff9a" opacity=".85"/><ellipse cx="28.6" cy="-13.4" rx="3.6" ry="2.6" fill="#dfffe0" opacity=".85"/>` + frogCroakLines('#d8b8ff', '#c8ff70')),
    path(cloud(30, 126, 30) + cloud(176, 124, 34), '#6a4a9a', 'opacity=".35" filter="url(#smoke)"'),
    ...Array.from({ length: 5 }, (_, i) => stroke(`M${P(x + 76 + i * 4, gy - 30 - i * 3)}q4 4 0 8`, 0.7, '#aaffb0', `opacity="${r1(0.85 - i * 0.12)}"`)),
    specks(R, 30, 0, 0, 200, 96, '#d8c8ff', 0.3, 0.8, 0.6),
  ]);
}

/* ------------------------------------------------------------------ scientists */

/** A round-bottomed flask with a neck, glowing liquid inside. */
const flask = (x, y, r, c, glowC) => path(`M${P(x - r * 0.28, y - r * 2.2)}V${r1(y - r * 0.85)}A${r1(r)} ${r1(r)} 0 1 0 ${r1(x + r * 0.28)} ${r1(y - r * 0.85)}V${r1(y - r * 2.2)}Z`, SIL) + circ(x, y, r * 0.78, c, 'opacity=".9"') + circ(x, y + r * 0.1, r * 2.2, glowC, 'opacity=".35" filter="url(#glow)"') + circ(x - r * 0.3, y - r * 0.3, r * 0.2, '#ffffff');

/** Blue Scientist: a goggled researcher in a long coat holds a glowing flask up to the light in a tower laboratory, a crackling glass globe, coils and racks of beakers on the bench before him and a stormy sea through the window. */
export function nscientistu() {
  const R = rng(55501);
  const x = 74, gy = 128;
  const b = biped({ x, ground: gy, h: 72, build: 1, stance: 0.5, head: PROF, armR: [0.9, 0.5, 1.9, -1.1], armL: [-0.5, 1.2, -1.9, 1.7] });
  const u = b.unit, [rx, ry] = b.hands.R;
  const bench = 'M108 96H196V100H108ZM112 100H118V128H112ZM186 100H192V128H186Z';
  const appar = 'M150 96V90h10v6ZM154 90V74h2v16ZM146 72a9 9 0 1 0 18 0a9 9 0 1 0 -18 0ZM172 96V80h3v16ZM178 96V84h3v12ZM184 96V78h3v18ZM170 80h18v2h-18ZM120 96q0 -7 6 -7q6 0 6 7ZM124 89V82h4v7ZM136 96V86h6v10Z';
  const shelves = 'M110 30H196V32H110ZM110 52H196V54H110Z';
  const jars = 'M114 30V22h5v8ZM122 30V18h4v12ZM130 30V24h6v6ZM140 30V20h3v10ZM170 30V22h6v8ZM180 30V16h4v14ZM114 52V44h4v8ZM124 52V40h6v12ZM160 52V44h4v8ZM186 52V42h5v10Z';
  return svg(defs([[0, '#06122a'], [0.5, '#123a64'], [1, '#2a5a8a']], '#bfe8ff'), [
    rect('url(#sky)'), path('M14 20H62V84H14Z', '#3a6a9a'), path('M14 20H62V84H14Z', '#7ab0d8', 'opacity=".4"'),
    path(cloud(30, 34, 20) + cloud(52, 30, 16), '#1a3a5a', 'opacity=".8"'), zap(bolt(46, 24, 34, 70, 55501, 5, 4), 0.8, '#9ad8ff', '#f0faff'), path('M14 70Q30 66 62 72V84H14Z', '#1a4a6a'),
    stroke('M14 20H62V84H14ZM38 20V84M14 52H62', 2.4, '#0a1a30'),
    path('M-6 128H206V146H-6Z', '#081628'),
    path(shelves + jars, '#0c2440'), path('M122 18h4v2h-4ZM180 16h4v2h-4ZM124 40h6v2h-6Z', '#6ac0f0', 'opacity=".7"'),
    pool('globe', 155, 72, 30, '#8ad8ff', 0.7),
    g('filter="url(#rim)"', [path(bench + appar, SIL), solid(coat(b, 2.6) + wildHair(b, 1)), fig(b)]),
    circ(155, 72, 7.4, '#bfeaff', 'opacity=".6"'), zap('M155 72L149 67L151 63M155 72L161 66L163 69M155 72L152 78L147 79M155 72L160 77', 0.5, '#bfeaff', '#ffffff'),
    stroke('M170 80q6 -4 12 0q-6 4 -12 0', 0.6, '#bfeaff'), zap('M175 80L177 72L181 74L182 66', 0.5, '#8ad8ff', '#ffffff'), circ(126, 93, 3, '#6ae0c0', 'opacity=".8"'), path('M137 92h4v3h-4Z', '#8ad8ff', 'opacity=".8"'),
    goggles(b, 1, '#bfeaff'), flask(rx + 1, ry - u * 0.5, u * 0.55, '#6ae0ff', '#8ad8ff'),
    specks(R, 30, 0, 0, 200, 128, '#bfe8ff', 0.3, 0.8, 0.5),
  ]);
}

/** Multicolor Scientist: a goggled inventor with wild hair throws a great lever on a towering machine, blue lightning crackling from its glass sphere above while a furnace roars red below, a smoking beaker raised in his other hand. */
export function nscientistm() {
  const R = rng(55502);
  const x = 132, gy = 126;
  const b = biped({ x, ground: gy, h: 70, build: 1, stance: 0.8, head: PROFL, armL: [0.9, 0.4, 1.9, -0.4], armR: [0.6, -1.0, 0.5, -2.4] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const machine = 'M22 126V60h46v66ZM28 60V50h34v10ZM40 50V34h10v16ZM16 126h60v-6h-60ZM68 76h10v6h-10Z';
  const lever = stroke(`M78 79L${P(lx - 1, ly)}`, 2.2, SIL) + circ(78, 79, 3, SIL);
  return svg(defs([[0, '#060a2a'], [0.45, '#2a2a6a'], [0.75, '#8a3a3a'], [1, '#e8702a']], '#ffd8b0', [rimFilter('rimU', '#bfe8ff', 0, -1)], 1, 0.4), [
    rect('url(#sky)'), pool('fire', 46, 112, 46, '#ff7a20', 0.7), pool('blue', 45, 26, 50, '#8ac8ff', 0.6),
    path('M-6 126H206V146H-6Z', '#1a0e10'), stroke('M150 40H200M150 60H200M160 30V126M190 30V126', 1.4, '#2a1a2a', 'opacity=".8"'),
    g('filter="url(#rimU)"', [path(machine, SIL), stroke('M30 70H60M30 78H60M30 86H60', 1.2, '#2a2a3a'), circ(45, 26, 10, SIL)]),
    circ(45, 26, 8.4, '#2a4a8a'), circ(45, 26, 6, '#9ad8ff', 'opacity=".8"'), circ(45, 26, 2.4, '#ffffff'),
    zap(bolt(45, 26, 6, 6, 55511, 5, 5), 0.9, '#8ac8ff', '#f0faff'), zap(bolt(45, 26, 96, 10, 55512, 6, 5), 0.9, '#8ac8ff', '#f0faff'), zap(bolt(45, 26, 20, 48, 55513, 4, 4), 0.7, '#8ac8ff', '#f0faff'),
    path('M30 126V100h30v26Z', '#2a0a06'), path(flames(R, 6, 32, 58, 124, 10, 20, 2.5, 4), 'url(#fire)'), pool('mouth', 45, 114, 16, '#ffb040', 0.8),
    g('filter="url(#rim)"', [lever, solid(coat(b, 2.4, -0.3) + wildHair(b, -1)), fig(b),
      path(`M${P(rx - 3, ry - 1)}L${P(rx - 4, ry - 9)}H${r1(rx + 4)}L${P(rx + 3, ry - 1)}Z`, SIL)]),
    path(`M${P(rx - 2.6, ry - 2)}L${P(rx - 3.2, ry - 6)}H${r1(rx + 3.2)}L${P(rx + 2.6, ry - 2)}Z`, '#ff8a3a', 'opacity=".9"'),
    path(cloud(rx, ry - 16, 7) + cloud(rx + 4, ry - 26, 5), '#e8d0c0', 'opacity=".5" filter="url(#soft)"'),
    goggles(b, -1, '#bfeaff'),
    specks(R, 30, 0, 0, 200, 126, '#ffd8b0', 0.3, 0.9, 0.6),
  ]);
}

/* ------------------------------------------------------------------ rebels */

/** White Rebel: a masked freedom fighter stands on a rubble barricade at dawn, a scarf over her face, one hand gripping a planted sunburst banner and the other fist raised, a crowd of rebels with spears and raised fists rallying below. */
export function nrebelw() {
  const R = rng(55601);
  const x = 100, gy = 96;
  const b = biped({ x, ground: gy, h: 64, build: 1, stance: 0.85, head: PROF, armL: [0.9, 0.5, 1.3, -0.7], armR: [0.6, -1.4, 0.4, -2.9] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const pole = `M${P(lx, gy + 2)}L${P(lx + 0.4, 8)}`;
  const flag = `M${P(lx + 0.4, 9)}Q${P(lx - 18, 4)} ${P(lx - 40, 12)}L${P(lx - 34, 24)}L${P(lx - 42, 36)}Q${P(lx - 20, 30)} ${P(lx + 0.4, 36)}Z`;
  const fist = dot(rx, ry - u * 0.1, u * 0.5);
  const crowdFig = (cx, cy, h, up) => { const c = biped({ x: cx, ground: cy, h, build: 1.1, stance: 0.5, armL: [0.3, 1.0, 0.5, 2.0], armR: up ? [0.5, -1.2, 0.3, -2.6] : [0.4, 0.4, 0.7, -0.4] }); const cu = c.unit; return fig(c) + (up ? '' : stroke(`M${P(c.hands.R[0], c.hands.R[1] + cu * 1.8)}V${r1(c.hands.R[1] - cu * 3)}`, Math.max(0.5, cu * 0.2))) + dot(c.hands.R[0], c.hands.R[1], cu * 0.4); };
  return svg(defs([[0, '#4a5a8a'], [0.4, '#d8a870'], [0.75, '#fff0c0'], [1, '#fffbe8']], '#fff4c8'), [
    rect('url(#sky)'), pool('sun', 118, 74, 70, '#fff8d0', 0.85), rays(118, 74, 12, 120, 26, '#fffbe0', 0.9, 0.3),
    path('M140 100V60h8V50l4 -6 4 6v10h10V100ZM172 100V70h12V100ZM20 100V56h10V44h6v12h8V100ZM50 100V74h12V100Z', '#a88a6a', 'opacity=".7"'), path('M30 44l3 -8 3 8Z', '#a88a6a', 'opacity=".7"'),
    path('M-6 102H206V146H-6Z', '#5a4030'),
    g('filter="url(#rim)"', [
      path(`M48 ${gy + 22}L56 ${gy + 4}L66 ${gy + 2}L72 ${gy - 2}L84 ${gy}L94 ${gy - 1}L108 ${gy}L120 ${gy - 3}L130 ${gy + 1}L142 ${gy + 2}L150 ${gy + 22}Z`, SIL),
      stroke(`M60 ${gy + 3}L52 ${gy - 8}M136 ${gy + 1}L146 ${gy - 6}`, 2, SIL),
      stroke(pole, 1.6, SIL), path(flag, SIL),
      solid(scarf(b, 1, 0.5)), fig(b), path(fist, SIL),
    ]),
    stroke(`M${P(b.head[0] - u * 0.6, b.head[1] + u * 0.08)}L${P(b.head[0] + u * 1.0, b.head[1] + u * 0.12)}`, 0.7, '#fff0c0'), stroke(`M${P(b.head[0] + u * 0.15, b.head[1] - u * 0.25)}h${r1(u * 0.4)}`, 0.8, '#fff0c0'),
    `<g filter="url(#glow)" opacity=".6">${circ(lx - 20, 22, 5, '#fff0b0')}</g>`, circ(lx - 20, 22, 3.6, '#fff4c8'), rays(lx - 20, 22, 5, 9, 10, '#fff4c8', 0.9, 0.9),
    g('filter="url(#rim)"', [crowdFig(26, 134, 26, true), crowdFig(44, 138, 28, false), crowdFig(64, 136, 24, true), crowdFig(136, 136, 24, false), crowdFig(156, 138, 28, true), crowdFig(176, 134, 25, false)]),
    sparkles(R, 8, 10, 10, 190, 90, '#fffbe8', 1.6), specks(R, 30, 0, 0, 200, 100, '#fff4d0', 0.3, 0.9, 0.6),
  ]);
}

/* ------------------------------------------------------------------ bards */

/** Red Bard: a bard in a feathered cap stands by a roaring campfire in the night mountains, playing a lute and singing, glowing music notes rising with the sparks. */
export function nbardr() {
  const R = rng(55701);
  const x = 84, gy = 120;
  const b = biped({ x, ground: gy, h: 68, build: 1, stance: 0.8, head: PROF, armL: [0.9, 1.0, 1.7, 0.4], armR: [0.6, 1.4, -0.5, 1.9] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const cx = rx - u * 0.2, cy = ry + u * 0.2;
  const ang = Math.atan2(ly - cy, lx - cx), deg = (ang * 180) / Math.PI;
  const lute = `<g transform="translate(${r1(cx)} ${r1(cy)}) rotate(${r1(deg)})"><path d="M-11 0Q-11 -9 0 -9Q10 -9 17 -2.2L${r1(Math.hypot(lx - cx, ly - cy) + 2)} -1.3L${r1(Math.hypot(lx - cx, ly - cy) + 2)} 1.3L17 2.2Q10 9 0 9Q-11 9 -11 0Z" fill="${SIL}"/><path d="M${r1(Math.hypot(lx - cx, ly - cy) + 1)} -1.2l5 -3.4l1 1.4l-4.4 3.2Z" fill="${SIL}"/></g>`;
  const luteLines = `<g transform="translate(${r1(cx)} ${r1(cy)}) rotate(${r1(deg)})"><circle cx="4" cy="0" r="2.8" fill="none" stroke="#ffd08a" stroke-width=".7"/><path d="M-8 -1H${r1(Math.hypot(lx - cx, ly - cy))}M-8 1H${r1(Math.hypot(lx - cx, ly - cy))}" stroke="#ffd08a" stroke-width=".3" opacity=".8"/><path d="M-9 -2.4v4.8" stroke="#ffd08a" stroke-width=".8"/></g>`;
  return svg(defs([[0, '#12060e'], [0.5, '#4a1418'], [0.85, '#a83a1a'], [1, '#e87a2a']], '#ffc890'), [
    rect('url(#sky)'), peaks(R, 96, 30, 60, 5, '#2a0c0c'), peaks(R, 104, 14, 30, 7, '#3a1210'),
    sparkles(R, 10, 0, 0, 200, 40, '#ffd8b0', 1.4),
    path('M-6 112Q60 104 100 108T206 106V146H-6Z', '#1e0a08'), pool('fireL', 150, 110, 56, '#ff8a2a', 0.75),
    g('filter="url(#rim)"', [path('M128 122L170 122L166 126H132Z', SIL), stroke('M134 122L164 112M134 112L164 122', 2.2, SIL),
      solid(featherCap(b, 1)), fig(b), lute]),
    luteLines,
    path(flames(R, 7, 134, 164, 118, 16, 32, 3, 5.4), 'url(#fire)'), circ(149, 112, 6, '#fff0b0', 'filter="url(#soft)"'),
    ...Array.from({ length: 16 }, () => circ(between(R, 136, 170), between(R, 30, 90), between(R, 0.4, 1.1), '#ffd070')),
    glowNote(118, 66, 1, '#ffb060'), glowNote(130, 46, 0.8, '#ffb060'), glowNote(108, 40, 0.9, '#ffb060'), glowNote(124, 22, 0.7, '#ffb060'),
    specks(R, 20, 0, 0, 200, 110, '#ffc890', 0.3, 0.8, 0.5),
  ]);
}

/** Multicolor Bard: a bard with a billowing cape stands on a hilltop rock blowing a long curved horn toward the sky, the forest glowing green on one side and a fiery sunset on the other, rings of sound rolling from the horn's bell. */
export function nbardm() {
  const R = rng(55702);
  const x = 94, gy = 110;
  const b = biped({ x, ground: gy, h: 64, build: 1, stance: 0.9, head: PROF, armL: [-0.6, 1.0, -1.6, 0.2], armR: [0.8, 0.6, 1.6, -0.2] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const mouth = [hx + u * 0.95, hy + u * 0.2];
  const bell = [rx + u * 4.6, ry - u * 4.6];
  const bdx = bell[0] - (rx + u * 3.2), bdy = bell[1] - (ry - u * 2.2), bn = Math.hypot(bdx, bdy), ux = bdx / bn, uy = bdy / bn, nx = -uy, ny = ux;
  const horn = taper([[mouth[0], mouth[1], 1.4], [lx + 2, ly - 0.4, 2.4], [rx + u * 1.6, ry - u * 0.4, 3.2], [rx + u * 3.2, ry - u * 2.2, 4.2], [bell[0], bell[1], 5.4]]) +
    `M${P(bell[0] + nx * 2.4, bell[1] + ny * 2.4)}Q${P(bell[0] + ux * 4 + nx * 3, bell[1] + uy * 4 + ny * 3)} ${P(bell[0] + ux * 6 + nx * 7, bell[1] + uy * 6 + ny * 7)}L${P(bell[0] + ux * 7 - nx * 7, bell[1] + uy * 7 - ny * 7)}Q${P(bell[0] + ux * 4 - nx * 3, bell[1] + uy * 4 - ny * 3)} ${P(bell[0] - nx * 2.4, bell[1] - ny * 2.4)}Z`;
  const hornLine = stroke(`M${P(lx + 2, ly - 1.4)}Q${P(rx + u * 1.6, ry - u * 0.4 - 1.6)} ${P(rx + u * 3.2 - 1.4, ry - u * 2.2 - 1)}L${P(bell[0] - 1.6, bell[1] - 1)}`, 0.6, '#ffe0a0', 'opacity=".75"');
  const capeD = smooth([[x - u * 0.8, b.shoulderY], [x - u * 2.2, b.waistY], [x - u * 4.4, b.hipY + u * 0.4, 0], [x - u * 3.6, b.hipY + u * 1.4], [x - u * 4.2, b.hipY + u * 2.4, 0], [x - u * 1.6, b.hipY + u * 1.6], [x - u * 0.6, b.hipY]]);
  const ring = (k) => `<path d="M${P(bell[0] + 8 + k * 6, bell[1] - 12 - k * 6)}Q${P(bell[0] + 16 + k * 8, bell[1] + 2 - k * 2)} ${P(bell[0] + 6 + k * 6, bell[1] + 10 + k * 4)}" fill="none" stroke="#fff0c0" stroke-width="${r1(1.4 - k * 0.3)}" opacity="${r1(0.9 - k * 0.2)}" stroke-linecap="round"/>`;
  return svg(defs([[0, '#1a3a2a'], [0.35, '#4a8a3a'], [0.62, '#e8a040'], [1, '#c8301a']], '#fff0c0', [], 1, 0.1), [
    rect('url(#sky)'), pool('sun', 180, 70, 50, '#ffd070', 0.85), circ(180, 70, 9, '#fff0b0'), rays(180, 70, 12, 70, 18, '#ffd8a0', 0.8, 0.35),
    path(cloud(150, 30, 26), '#a83a1a', 'opacity=".6"'),
    pine(10, 104, 60, '#14301a'), pine(28, 106, 50, '#183a1e'), oak(R, 46, 108, 44, '#1a3a1a'), pine(62, 108, 34, '#204222'),
    path('M120 104Q150 96 206 100V146H120Z', '#4a1a10'), path('M-6 108Q40 100 90 104Q120 108 206 102V146H-6Z', '#1e2a14'),
    g('filter="url(#rim)"', [path(`M30 ${gy + 32}L46 ${gy + 8}L62 ${gy + 2}L76 ${gy - 1}H112L126 ${gy + 3}L138 ${gy + 10}L152 ${gy + 32}Z`, SIL), solid(capeD + horn), fig(b)]),
    hornLine, ring(0), ring(1), ring(2),
    sparkles(R, 8, 120, 10, 200, 90, '#ffe8a0', 1.6), ...Array.from({ length: 10 }, () => circ(between(R, 10, 80), between(R, 30, 100), 0.8, '#d8ff90', 'opacity=".8"')),
    specks(R, 20, 0, 0, 200, 110, '#fff0c0', 0.3, 0.8, 0.5),
  ]);
}
