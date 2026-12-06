// Creature kinds, part 22: Slivers, Wurms, Citizens and Treefolk, one clear rim-lit creature each.
import { svg, lin, rad, blur, rect, path, g, circ, ridge, peaks, specks, smooth, rimFilter, rng, between, r1, moon, pine, oak, blobPath, solid } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { cloud } from './pairs1.mjs';
import { fireGrad, flames } from './pairs2.mjs';
import { SIL, pool, fig, stroke, beam, rays, sparkles } from './spellkit.mjs';
import { shaft } from './pw5.mjs';

const defs = (stops, rim, extra = [], x2 = 0, y2 = 1) => [lin('sky', stops, x2, y2), fireGrad(), rimFilter('rim', rim, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), ...extra];
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
const P = (x, y) => `${r1(x)} ${r1(y)}`;
/** Wraps parts drawn in a local frame: moved to (x, y), scaled by s and mirrored when dir is -1. */
const at = (x, y, s, dir, kids) => `<g transform="translate(${r1(x)} ${r1(y)}) scale(${r1(s * dir * 100) / 100} ${r1(s * 100) / 100})">${kids}</g>`;

/* ------------------------------------------------------------------ slivers */

/**
 * A sliver in its own frame: feet on y = 0, facing right, about 80 tall. A lean hunched hive insect: digitigrade legs,
 * a long head with a swept-back chitin crest, two arms ending in sickle claws, and a whip tail ending in a blade.
 * o.arms: 'reach' (one forward, one raised), 'up' (both raised), 'low' (both forward and low). o.fly tucks the legs back.
 */
const sliver = (o = {}) => {
  const { arms = 'reach', fly = false, spikes = false, tail = 1 } = o;
  let d = '';
  if (fly) {
    d += taper([[-2, -33, 8], [-12, -26, 6], [-22, -27, 4], [-30, -22, 2.6]]) + taper([[-5, -32, 7], [-14, -20, 5.4], [-24, -18, 3.6], [-31, -12, 2.4]]);
  } else {
    d += taper([[0, -33, 8.4], [9, -20, 6.2], [4, -8, 4.2], [9, -1, 3]]) + 'M7 -2.6L16 0L6 0.6Z';
    d += taper([[-5, -33, 8.4], [-7, -19, 6.2], [-17, -9, 4.2], [-13, -1, 3]]) + 'M-15 -2.6L-5 0L-16 0.6Z';
  }
  d += taper([[-8, -35, 11.5], [1, -44, 13], [9, -50, 8.5]]);
  d += smooth([[8, -46], [16, -48.5], [25, -49.5], [32, -48, 0], [29, -52], [22, -56], [14, -60], [5, -68], [-7, -79, 0], [-1, -66], [5, -57], [6, -51]]);
  d += taper([[14, -48, 2.6], [22, -45, 2], [28, -45.5, 1]]);
  const claw = (x, y, a, L) => { const c = Math.cos(a), s = Math.sin(a), n = [-s, c]; return taper([[x, y, 2.8], [x + c * L * 0.5 + n[0] * L * 0.12, y + s * L * 0.5 + n[1] * L * 0.12, 2], [x + c * L + n[0] * L * 0.45, y + s * L + n[1] * L * 0.45, 0.4]]); };
  const A = { reach: [[[8, -46], [17, -38], [26, -41], -0.3, 13], [[4, -47], [12, -57], [22, -63], -0.2, 12]], up: [[[8, -46], [22, -50], [36, -58], -0.3, 13], [[4, -47], [16, -58], [30, -68], -0.6, 12]], low: [[[8, -45], [16, -36], [27, -34], 0.1, 13], [[3, -46], [10, -36], [21, -30], 0.3, 12]] }[arms];
  for (const [s0, e, h, ang, L] of A) d += taper([[s0[0], s0[1], 5.4], [e[0], e[1], 4.2], [h[0], h[1], 3.2]]) + claw(h[0], h[1], ang, L);
  const tl = [[-7, -35, 6.5], [-19, -31, 5.2], [-31, -36 + (1 - tail) * 8, 4.2], [-39, -49 + (1 - tail) * 18, 3.2], [-37, -63 + (1 - tail) * 26, 2.4], [-30, -71 + (1 - tail) * 30, 1.8]];
  d += taper(tl);
  const [ex, ey] = tl[5], [px, py] = tl[4], ux = (ex - px) / Math.hypot(ex - px, ey - py), uy = (ey - py) / Math.hypot(ex - px, ey - py);
  d += smooth([[ex - uy * 1.4, ey + ux * 1.4], [ex + ux * 6 - uy * 3.4, ey + uy * 6 + ux * 3.4], [ex + ux * 15, ey + uy * 15, 0], [ex + ux * 6 + uy * 2.6, ey + uy * 6 - ux * 2.6], [ex + uy * 1.4, ey - ux * 1.4]]);
  if (spikes) {
    for (const [x, y, a] of [[-6, -41, -2.3], [-1, -46, -2.1], [4, -50, -1.9], [-18, -35, -1.8], [-28, -40, -2.3], [-35, -50, -2.8], [16, -38, 1.2], [-8, -20, -2.8], [5, -20, 0.2]]) {
      const c = Math.cos(a), s = Math.sin(a);
      d += `M${P(x - s * 2, y + c * 2)}L${P(x + c * 7, y + s * 7)}L${P(x + s * 2, y - c * 2)}Z`;
    }
  }
  return d;
};
/** The sliver's eye position in its own frame. */
const SEYE = [21, -52.5];
/** A smaller sliver of the swarm in a background tone. */
const minion = (x, y, s, dir, fill, o = {}) => at(x, y, s, dir, solid(sliver(o), fill));
/** A translucent insect wing pair from the sliver's back, in its own frame (drawn outside the rim group, colored). */
const bugWings = (color, vein, lift = 0, k = 1.4, ang = [-60 + lift, -28 + lift]) => [[ang[0], 34 * k, 11 * k], [ang[1], 30 * k, 9 * k]].map(([a, L, w]) => { const r = (a * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r), x = -2, y = -48; const tip = [x + c * L * 1.4, y + s * L * 1.4]; const d = smooth([[x, y], [x + c * L * 0.5 - s * w, y + s * L * 0.5 + c * w], [tip[0], tip[1]], [x + c * L * 0.7 + s * w * 0.6, y + s * L * 0.7 - c * w * 0.6]]); return path(d, color, 'opacity=".55"') + stroke(`M${P(x, y)}L${P(tip[0], tip[1])}M${P(x + c * L * 0.4, y + s * L * 0.4)}l${r1(-s * w * 0.8 + c * 6)} ${r1(c * w * 0.8 + s * 6)}M${P(x + c * L * 0.8, y + s * L * 0.8)}l${r1(-s * w * 0.6 + c * 5)} ${r1(c * w * 0.6 + s * 5)}`, 0.7, vein, 'opacity=".85"'); }).join('');
/** Hard beetle wing-cases raised from the back plus a membrane wing under each, in its own frame. */
const shellWings = () => taper([[0, -50, 4], [-9, -64, 10], [-18, -78, 8], [-23, -88, 1]]) + taper([[4, -50, 4], [3, -66, 10], [1, -82, 8], [0, -92, 1]]);
/** Leafy vines wound round the sliver's limbs, in its own frame. */
const vineWrap = () => {
  const spiral = (pts) => { let d = ''; for (let i = 0; i < pts.length - 1; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1]; d += `M${P(x0 - 4, y0 + 2)}Q${P((x0 + x1) / 2 + 4, (y0 + y1) / 2 - 3)} ${P(x1 - 4, y1 + 2)}`; } return d; };
  return spiral([[-7, -35], [-19, -31], [-31, -36], [-39, -49], [-37, -63]]) + spiral([[0, -33], [9, -20], [4, -8]]) + spiral([[8, -46], [17, -38], [26, -41]]);
};
const leafAt = (x, y, a, L, fill) => `<path d="M0 0Q${r1(L * 0.5)} ${r1(-L * 0.4)} ${r1(L)} 0Q${r1(L * 0.5)} ${r1(L * 0.4)} 0 0Z" fill="${fill}" transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(a)})"/>`;

/** White Sliver: a plated sliver with beetle wing-cases flared open like a shield crest stands guard on a sunlit hill before a radiant cathedral, a swarm of smaller slivers cresting the hill behind it. */
export function nsliverw() {
  const R = rng(54101);
  const x = 104, gy = 118, s = 0.95;
  return svg(defs([[0, '#5a6a9a'], [0.45, '#d8b878'], [0.8, '#fff0c0'], [1, '#fffbe8']], '#fff4c8'), [
    rect('url(#sky)'), pool('sun', 112, 38, 90, '#fff6d0', 0.75), rays(112, 38, 14, 110, 26, '#fffbe0', 0.9, 0.35),
    path('M150 92V52l5 -6V30l4 -10 4 10v16l5 6v40ZM168 92V62l4 -5 4 5v30ZM140 92V66l3 -4 3 4v26Z', '#c8a878', 'opacity=".75"'),
    path('M30 92V64l4 -8 4 8v28ZM40 92V72h10v20Z', '#c8a878', 'opacity=".6"'),
    ridge(R, 98, 4, 6, '#b08a5a'),
    minion(36, 104, 0.4, 1, '#5a4434', { arms: 'up' }), minion(170, 100, 0.36, -1, '#5a4434', { arms: 'low' }), minion(58, 101, 0.3, 1, '#6a5240'), minion(150, 103, 0.33, -1, '#6a5240', { arms: 'up' }),
    path(`M-6 ${gy}Q60 ${gy - 12} 100 ${gy - 8}T206 ${gy - 4}V146H-6Z`, '#5a4028'),
    pool('halo', x - 10, gy - 70, 40, '#fff4c0', 0.7), at(x, gy - 4, s, 1, bugWings('#fff4c8', '#fffbe8', 10, 1.5)),
    g('filter="url(#rim)"', [at(x, gy - 4, s, 1, solid(sliver({ arms: 'up' }) + shellWings()))]),
    at(x, gy - 4, s, 1, stroke('M-6 -60L-20 -82M3 -60L1 -86', 0.8, '#fff0b0', 'opacity=".75"') + circ(SEYE[0], SEYE[1], 1.5, '#fff8d0')),
    sparkles(R, 8, 20, 20, 190, 100, '#fffbe8', 1.8), specks(R, 30, 0, 0, 200, 110, '#fff4d0', 0.3, 0.9, 0.7),
  ]);
}

/** Blue Sliver: a sliver on glassy dragonfly wings skims low over a stormy sea, claws forward, more winged slivers streaming out of the storm clouds behind it. */
export function nsliveru() {
  const R = rng(54102);
  const x = 96, y = 92, s = 0.92;
  const waves = Array.from({ length: 12 }, () => `M${P(between(R, -10, 190), between(R, 114, 138))}q6 -4 12 0q6 3 12 -1`).join('');
  return svg(defs([[0, '#040c24'], [0.45, '#1a4474'], [0.8, '#5a9ac8'], [1, '#bfe4f8']], '#c8f0ff'), [
    rect('url(#sky)'), pool('gap', 140, 40, 80, '#9ad4ff', 0.45),
    path(cloud(40, 18, 40) + cloud(170, 12, 36) + cloud(110, 4, 30), '#0a1a34', 'opacity=".85" filter="url(#soft)"'),
    at(150, 52, 0.36, -1, bugWings('#bfe8ff', '#e8f8ff') + solid(sliver({ fly: true, arms: 'low' }), '#16305a')),
    at(176, 34, 0.28, -1, bugWings('#bfe8ff', '#e8f8ff') + solid(sliver({ fly: true }), '#1a3864')),
    at(126, 26, 0.24, -1, bugWings('#bfe8ff', '#e8f8ff') + solid(sliver({ fly: true, arms: 'up' }), '#1a3864')),
    path('M-6 108Q60 102 120 106T206 104V146H-6Z', '#143e66'), pool('sea', 100, 116, 90, '#5aa8e0', 0.35),
    at(x, y, s, 1, bugWings('#9ad8ff', '#e8f8ff', -8)),
    g('filter="url(#rim)"', [at(x, y, s, 1, solid(sliver({ fly: true, arms: 'low', tail: 0.6 })))]),
    at(x, y, s, 1, circ(SEYE[0], SEYE[1], 1.5, '#c8f4ff')),
    path('M-6 122Q40 114 80 122Q120 130 160 120Q186 116 206 122V146H-6Z', '#0b2440'),
    stroke(waves, 0.9, '#cfefff', 'opacity=".6"'), stroke('M70 118q10 -8 20 -1M112 116q8 -7 16 0', 1.2, '#eef9ff', 'opacity=".8"'),
    specks(R, 40, 0, 0, 200, 120, '#d8f0ff', 0.3, 0.8, 0.5),
  ]);
}

/** Black Sliver: a spiked sliver with bony barbs along its back and tail crouches over an open grave in a moonlit swamp crypt, eyes glowing violet, more spiked slivers creeping out of the dark behind it. */
export function nsliverb() {
  const R = rng(54103);
  const x = 100, gy = 120, s = 0.95;
  return svg(defs([[0, '#08040f'], [0.5, '#2a1648'], [0.85, '#6a3a8a'], [1, '#a878c0']], '#e0b8ff'), [
    rect('url(#sky)'), pool('mg', 150, 30, 60, '#d8b8ff', 0.5), moon(150, 30, 11, '#f0e4ff', 3),
    path('M10 104V60l10 -12 10 12v44ZM16 70h8v10h-8ZM170 104V70l8 -10 8 10v34Z', '#1e1030'),
    stroke('M20 48v-8M16 44h8M178 60v-7M175 56h6', 1, '#1e1030'),
    path('M-6 104Q40 98 100 102T206 100V146H-6Z', '#1a0e2a'),
    minion(42, 108, 0.42, 1, '#2e1c44', { spikes: true, arms: 'low' }), minion(160, 106, 0.38, -1, '#2e1c44', { spikes: true }), minion(186, 110, 0.3, -1, '#3a2652', { spikes: true, arms: 'up' }),
    path('M-6 146V118Q50 112 100 116T206 116V146Z', '#120a1c'),
    path('M120 122h40l-4 6h-32Z', '#06030a'), path('M150 122V100q6 -6 12 0V122Z', '#2a1a3a'), stroke('M156 104v10M152 108h8', 1, '#140a20'),
    pool('eyes', x + 20, gy - 52, 14, '#c070ff', 0.7),
    g('filter="url(#rim)"', [at(x, gy, s, 1, solid(sliver({ spikes: true, arms: 'low' })))]),
    at(x, gy, s, 1, circ(SEYE[0], SEYE[1], 1.7, '#e8b0ff')),
    path(cloud(40, 126, 30) + cloud(150, 130, 34), '#5a3a7a', 'opacity=".45" filter="url(#smoke)"'),
    specks(R, 30, 0, 0, 200, 120, '#d8b8ff', 0.3, 0.9, 0.6),
  ]);
}

/** Red Sliver: a sliver wreathed in fire rears with both claws raised on a volcanic ridge, flames streaming off its crest and tail blade, a burning swarm pouring down the slope behind it. */
export function nsliverr() {
  const R = rng(54104);
  const x = 100, gy = 122, s = 0.95;
  const fl = (lx, ly, h, w) => path(flames(R, 4, lx - w, lx + w, ly, h * 0.6, h, w * 0.5, w * 0.8), 'url(#fire)');
  const T = (px, py) => [x + px * s, gy + py * s];
  return svg(defs([[0, '#1a0604'], [0.5, '#7a1e0a'], [0.82, '#e0601a'], [1, '#ffc060']], '#ffd090'), [
    rect('url(#sky)'), pool('sky2', 60, 70, 80, '#ff7a2a', 0.35),
    peaks(R, 96, 26, 56, 5, '#3a0e08'), pool('crater', 40, 50, 22, '#ff9a40', 0.8),
    path(cloud(150, 24, 32) + cloud(50, 18, 26), '#2a0a06', 'opacity=".7" filter="url(#smoke)"'),
    path('M-6 112Q50 98 110 106T206 100V146H-6Z', '#2a0a06'), stroke('M20 108q20 -6 40 -2M140 102q20 -4 40 -2', 1.2, '#ff7a1a', 'opacity=".7"'),
    minion(40, 104, 0.4, 1, '#4a1408'), minion(170, 100, 0.36, -1, '#4a1408', { arms: 'up' }), minion(150, 106, 0.3, -1, '#5a1a0a', { arms: 'low' }),
    fl(41, 82, 10, 3), fl(167, 80, 9, 3),
    ground(gy, '#1e0806'), path(`M-6 ${gy}Q60 ${gy - 4} 120 ${gy}T206 ${gy - 2}V${gy + 3}H-6Z`, '#5a1a0a'),
    pool('heat', x, gy - 40, 50, '#ff8a20', 0.6),
    g('filter="url(#rim)"', [at(x, gy, s, 1, solid(sliver({ arms: 'up' })))]),
    fl(...T(-4, -70), 18, 4), fl(...T(-27, -76), 14, 3.4), fl(...T(36, -58), 12, 2.6), fl(...T(30, -68), 12, 2.6), fl(...T(-34, -48), 10, 3),
    at(x, gy, s, 1, circ(SEYE[0], SEYE[1], 1.6, '#ffe8a0')),
    specks(R, 50, 0, 0, 200, 120, '#ffb050', 0.4, 1.2, 0.8),
  ]);
}

/** Green Sliver: a vine-wrapped sliver with a leafy crest stalks along a jungle root with one claw reaching forward, shafts of gold light falling through the canopy and more slivers peering from the ferns. */
export function nsliverg() {
  const R = rng(54105);
  const x = 96, gy = 118, s = 0.95;
  const leaves = [[-7, -79, 210], [-2, -70, 200], [-37, -63, 250], [-39, -49, 190], [-31, -36, 120], [9, -20, 20], [26, -41, -30], [12, -57, 230]].map(([lx, ly, a]) => leafAt(lx, ly, a, 7, '#5aa83a')).join('');
  return svg(defs([[0, '#0c2410'], [0.5, '#2e6a28'], [0.82, '#8ab848'], [1, '#e8f0a0']], '#f0ffc0'), [
    rect('url(#sky)'), pool('sun', 140, 24, 80, '#f8f0a0', 0.5),
    beam(150, -10, 120, 140, 6, 18, '#fff8c0', 0.18), beam(60, -10, 44, 140, 4, 12, '#fff8c0', 0.14),
    path('M8 140Q14 70 4 -4h14Q24 70 22 140ZM182 140Q178 60 190 -4h12Q194 60 196 140Z', '#1a3a16'),
    stroke('M30 -4q4 30 -2 56M160 -4q-6 24 2 44M120 -4q2 16 -2 26', 1, '#1a3a16'),
    minion(44, 108, 0.38, 1, '#1e4a1c', { arms: 'low' }), minion(162, 104, 0.34, -1, '#1e4a1c', { arms: 'up' }),
    path('M-6 112Q40 104 100 108T206 106V146H-6Z', '#18361a'),
    path('M-6 122Q60 112 120 118Q170 122 206 114V146H-6Z', '#0e2210'),
    g('filter="url(#rim)"', [at(x, gy, s, 1, solid(sliver({ arms: 'reach' }))), ...[[6, 140, -60, 32], [14, 142, -30, 28], [196, 140, -120, 32], [188, 142, -150, 26]].map(([lx, ly, a, L]) => leafAt(lx, ly, a, L, SIL))]),
    at(x, gy, s, 1, stroke(vineWrap(), 1.3, '#3a7a2a') + leaves + circ(SEYE[0], SEYE[1], 1.5, '#e8ff70')),
    specks(R, 30, 0, 0, 200, 120, '#f8ffc0', 0.3, 0.9, 0.7),
  ]);
}

/** Multicolor Sliver: a swarm of different slivers, one winged, one spiked, one burning, gathers on a crag around a lead sliver under a sky split between golden light and stormy blue. */
export function nsliverm() {
  const R = rng(54106);
  const x = 98, gy = 112, s = 0.88;
  return svg(defs([[0, '#0a1a3a'], [0.55, '#3a6aa8'], [1, '#d8e8f8']], '#fff0c8', [lin('gold', [[0, '#7a3a2a'], [0.5, '#e8904a'], [1, '#ffe8a0']])]), [
    rect('url(#sky)'), path('M-6 -6H90L60 146H-6Z', 'url(#gold)'), pool('sunL', 26, 50, 70, '#fff0a0', 0.6), rays(26, 50, 12, 70, 18, '#fff0b0', 0.7, 0.4),
    pool('moonR', 170, 30, 50, '#bfe4ff', 0.5), path(cloud(170, 16, 30), '#0a1a34', 'opacity=".7" filter="url(#soft)"'),
    path('M-6 146V112Q30 98 70 104L100 100L140 106Q180 100 206 108V146Z', '#2a1a24'),
    at(40, 104, 0.46, 1, bugWings('#ffe8a0', '#fffbe0') + solid(sliver({ arms: 'up' }), '#3a2418')),
    at(160, 106, 0.48, -1, solid(sliver({ spikes: true, arms: 'low' }), '#18284a')),
    ...[[-7, -79, 7], [0, -70, 8], [5, -62, 6], [-37, -63, 6], [-39, -50, 6], [-31, -38, 5], [-20, -33, 5]].map(([px, py, h]) => { const fx = 160 - px * 0.48, fy = 106 + py * 0.48 + 1; return path(flames(R, 3, fx - 1.6, fx + 1.6, fy, h * 0.6, h, 1.2, 2), 'url(#fire)'); }),
    path('M-6 146V120Q50 112 100 116T206 118V146Z', '#120c16'),
    at(x, gy, s, 1, bugWings('#ffe0a0', '#fffbe8', 0, 1.3, [-150, -122])),
    g('filter="url(#rim)"', [at(x, gy, s, 1, solid(sliver({ arms: 'reach', spikes: true })))]),
    at(x, gy, s, 1, circ(SEYE[0], SEYE[1], 1.5, '#ffffff')),
    specks(R, 30, 0, 0, 100, 110, '#fff0c0', 0.3, 0.9, 0.7), specks(R, 30, 100, 0, 200, 110, '#cfefff', 0.3, 0.9, 0.7),
  ]);
}

/* ------------------------------------------------------------------ wurms */

/** Points along a cubic curve. */
const bez = (p0, p1, p2, p3, t) => { const u = 1 - t; return [0, 1].map((k) => u * u * u * p0[k] + 3 * u * u * t * p1[k] + 3 * u * t * t * p2[k] + t * t * t * p3[k]); };
/** A ringed wurm body: overlapping discs along a curve, radius r0 at the start to r1 at the end, with ring grooves. Returns {body, rings}. */
const wurmBody = (C, r0, r1x, n = 30) => {
  let body = '', rings = '';
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), [x, y] = bez(...C, t), r = r0 + (r1x - r0) * t;
    const [xa, ya] = bez(...C, Math.min(1, t + 0.02)), [xb, yb] = bez(...C, Math.max(0, t - 0.02)), tx = xa - xb, ty = ya - yb, L = Math.hypot(tx, ty) || 1, nx = -ty / L, ny = tx / L;
    body += blobPath(x, y, r);
    if (i % 2 === 0 && i < n - 2) rings += `M${P(x + nx * r * 0.95, y + ny * r * 0.95)}Q${P(x + (tx / L) * r * 0.35, y + (ty / L) * r * 0.35)} ${P(x - nx * r * 0.95, y - ny * r * 0.95)}`;
  }
  return { body, rings };
};
/** A round toothed maw seen from the front: lip ring, glowing throat and rows of fangs pointing inward. */
const maw = (cx, cy, rx, ry, rot, gid) => {
  let teeth = '';
  for (const [k, n, len] of [[1, 20, 0.36], [0.66, 14, 0.3]]) for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + k, ox = Math.cos(a) * rx * k * 0.92, oy = Math.sin(a) * ry * k * 0.92, ix = Math.cos(a) * rx * k * (0.92 - len), iy = Math.sin(a) * ry * k * (0.92 - len), w = (Math.PI * rx * k) / n * 0.8;
    teeth += `M${P(ox - Math.sin(a) * w, oy + Math.cos(a) * w)}L${P(ix, iy)}L${P(ox + Math.sin(a) * w, oy - Math.cos(a) * w)}Z`;
  }
  return `<g transform="translate(${r1(cx)} ${r1(cy)}) rotate(${rot})"><ellipse rx="${rx}" ry="${ry}" fill="url(#${gid})"/>${path(teeth, '#efe6cc')}<ellipse rx="${rx}" ry="${ry}" fill="none" stroke="#3a1010" stroke-width="1.2"/></g>`;
};
/** The thick fleshy rim around the maw, drawn as part of the silhouette. */
const lip = (cx, cy, rx, ry, rot) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx + 5}" ry="${ry + 5}" fill="${SIL}" transform="rotate(${rot} ${cx} ${cy})"/>`;
const MAWG = (id) => rad(id, [[0, '#000000'], [0.35, '#2a0404'], [0.75, '#8a1a10'], [1, '#d8502a']]);
/** Flying clods of earth and rocks. */
const clods = (R, n, x0, y0, x1, y1, fill) => path(Array.from({ length: n }, () => { const x = between(R, x0, x1), y = between(R, y0, y1), s = between(R, 1.2, 4); return `M${P(x, y - s)}l${r1(s)} ${r1(s * 0.6)}l${r1(-s * 0.3)} ${r1(s)}l${r1(-s * 1.2)} ${r1(-s * 0.2)}Z`; }).join(''), fill);

/** Green Wurm: a colossal ringed wurm bursts straight up out of the forest floor, its huge round maw of fangs gaping at the viewer, pine trees dwarfed and tossed aside at its base and earth raining down. */
export function nwurmg() {
  const R = rng(54201);
  const w = wurmBody([[96, 150], [94, 100], [124, 82], [108, 48]], 22, 25, 30);
  return svg(defs([[0, '#14231a'], [0.5, '#3c5a34'], [0.85, '#b3a35c'], [1, '#f0e0a0']], '#f0ffb0', [MAWG('mw')]), [
    rect('url(#sky)'), pool('sun', 150, 30, 80, '#fff0b0', 0.5), beam(160, -10, 140, 140, 6, 16, '#fff8c0', 0.12),
    g('opacity=".6"', Array.from({ length: 26 }, (_, i) => pine(i * 8 + between(R, -2, 2), 116, between(R, 10, 16), '#2c4a2c'))),
    ground(116, '#2a3a1e'),
    `<g transform="rotate(-38 48 124)">${pine(48, 124, 30, '#0e2014')}</g>`, `<g transform="rotate(30 150 126)">${pine(150, 126, 34, '#0e2014')}</g>`,
    g('filter="url(#rim)"', [path(w.body, SIL), lip(108, 46, 26, 22, -8), path(smooth([[50, 132], [70, 112], [96, 108], [124, 110], [146, 132]]), SIL), ...[14, 26, 172, 186].map((px, i) => pine(px, 136, 28 + (i % 2) * 6, SIL))]),
    stroke(w.rings, 1, '#7a8a50', 'opacity=".55"'),
    maw(108, 46, 26, 22, -8, 'mw'), pool('throat', 108, 46, 16, '#ff6a30', 0.35),
    clods(R, 26, 30, 30, 170, 116, '#3a2a18'), clods(R, 10, 60, 100, 140, 120, '#5a4224'),
    specks(R, 24, 0, 0, 200, 120, '#f0ffd0', 0.3, 0.9, 0.6),
  ]);
}

/** Multicolor Wurm: a vast wurm arcs up out of a cracked earth seam where a burning lava field meets a green forest, its round fanged maw swinging down toward the viewer, tiny trees on one side and fire on the other. */
export function nwurmm() {
  const R = rng(54202);
  const w = wurmBody([[40, 140], [36, 30], [140, 6], [150, 70]], 18, 22, 32);
  return svg(defs([[0, '#2a1810'], [0.5, '#6a4a2a'], [1, '#e0b070']], '#fff0c0', [MAWG('mw2'), lin('lava', [[0, '#1e3a1a'], [0.48, '#2e5a24'], [0.52, '#7a1e0a'], [1, '#d8501a']], 1, 0)]), [
    rect('url(#sky)'), path('M-6 -6H80L60 146H-6Z', '#3a6a2a', 'opacity=".55"'), path('M120 -6H206V146H140Z', '#c8401a', 'opacity=".45"'),
    pool('fireglow', 170, 110, 60, '#ff7a20', 0.6), pool('leaf', 20, 60, 60, '#c8f070', 0.35),
    g('opacity=".7"', Array.from({ length: 10 }, (_, i) => pine(i * 8 - 4 + between(R, -2, 2), 116, between(R, 10, 15), '#1e3a18'))),
    path('M120 116L150 96L170 104L190 92L206 100V120H120Z', '#3a0e08'),
    path('M-6 116H206V146H-6Z', 'url(#lava)'),
    stroke('M120 124l14 6l10 -4l16 8M150 120l12 -3l20 6M170 132l20 -4', 1.4, '#ffb040', 'opacity=".9"'),
    path(flames(R, 8, 150, 200, 118, 6, 14, 2.5, 4), 'url(#fire)'),
    g('filter="url(#rim)"', [path(w.body, SIL), lip(150, 78, 22, 18, -20), path(smooth([[14, 136], [26, 120], [44, 116], [62, 122], [70, 138]]), SIL), pine(8, 138, 26, SIL), pine(84, 138, 22, SIL)]),
    stroke(w.rings, 1, '#a88a50', 'opacity=".5"'),
    maw(150, 78, 22, 18, -20, 'mw2'), pool('throat2', 150, 78, 14, '#ff6a30', 0.35),
    clods(R, 18, 10, 60, 80, 120, '#3a2a18'),
    specks(R, 20, 0, 0, 100, 110, '#e8ffb0', 0.3, 0.9, 0.6), specks(R, 30, 100, 0, 200, 110, '#ffb050', 0.4, 1.1, 0.8),
  ]);
}

/* ------------------------------------------------------------------ citizens */

/** A nose and chin on the side of the head the figure faces (d 1 right, -1 left). */
const face = (b, d = 1) => { const u = b.unit, [hx, hy] = b.head; return `M${P(hx + d * u * 0.28, hy - u * 0.3)}L${P(hx + d * u * 0.56, hy + u * 0.06)}L${P(hx + d * u * 0.34, hy + u * 0.14)}L${P(hx + d * u * 0.4, hy + u * 0.3)}L${P(hx + d * u * 0.22, hy + u * 0.5)}Z`; };
/** A long skirt from the waist to the ankles. */
const longSkirt = (b, flare = 1, sweep = 0) => { const u = b.unit, x = b.head[0], w = b.waistY - u * 0.1, gy = b.ground - u * 0.35; return smooth([[x - u * 0.72, w], [x - u * (1.0 + 0.3 * flare) + sweep * u * 0.5, b.hipY + u * 1.2], [x - u * (1.2 + 0.6 * flare) + sweep * u * 1.2, gy, 0], [x + u * (1.2 + 0.6 * flare) + sweep * u * 1.2, gy, 0], [x + u * (1.0 + 0.3 * flare) + sweep * u * 0.5, b.hipY + u * 1.2], [x + u * 0.72, w]]); };
/** A coat skirt from the waist to the knees. */
const coatTail = (b, len = 1.9, sweep = 0) => { const u = b.unit, x = b.head[0], w = b.waistY - u * 0.1, k = b.hipY + u * len; return smooth([[x - u * 0.72, w], [x - u * 1.15 + sweep * u * 0.6, b.hipY + u * 0.6], [x - u * 1.4 + sweep * u * 1.5, k, 0], [x + u * 1.4 + sweep * u * 1.5, k, 0], [x + u * 1.15 + sweep * u * 0.6, b.hipY + u * 0.6], [x + u * 0.72, w]]); };
/** An apron from the chest to the knees. */
const apron = (b) => { const u = b.unit, x = b.head[0]; return `M${P(x - u * 0.55, b.shoulderY + u * 0.5)}H${r1(x + u * 0.55)}L${P(x + u * 0.95, b.hipY + u * 1.7)}H${r1(x - u * 0.95)}Z`; };
/** A tall puffed baker's cap. */
const toque = (b) => { const u = b.unit, [hx, hy] = b.head; return `M${P(hx - u * 0.5, hy - u * 0.3)}h${r1(u)}v${r1(-u * 0.35)}H${r1(hx - u * 0.5)}Z` + smooth([[hx - u * 0.5, hy - u * 0.6], [hx - u * 0.85, hy - u * 1.1], [hx - u * 0.5, hy - u * 1.55], [hx, hy - u * 1.4], [hx + u * 0.5, hy - u * 1.6], [hx + u * 0.85, hy - u * 1.1], [hx + u * 0.5, hy - u * 0.6]]); };
/** A wide-brimmed straw hat with a low crown. */
const strawHat = (b, tilt = 0) => { const u = b.unit, [hx, hy] = b.head; return `M${P(hx - u * 1.3, hy - u * 0.32 + tilt)}Q${P(hx, hy - u * 0.62)} ${P(hx + u * 1.3, hy - u * 0.32 - tilt)}L${P(hx + u * 1.3, hy - u * 0.2 - tilt)}Q${P(hx, hy - u * 0.42)} ${P(hx - u * 1.3, hy - u * 0.2 + tilt)}Z` + smooth([[hx - u * 0.55, hy - u * 0.4], [hx - u * 0.5, hy - u * 0.9], [hx, hy - u * 1.05], [hx + u * 0.5, hy - u * 0.9], [hx + u * 0.55, hy - u * 0.4]]); };
/** A flared dress skirt from the waist to just above the ankles, with a clean curved hem. */
const dress = (b) => { const u = b.unit, x = b.head[0], w = b.waistY - u * 0.1, hem = b.ground - u * 0.75; return `M${P(x - u * 0.72, w)}Q${P(x - u * 1.1, b.hipY + u * 1.2)} ${P(x - u * 1.75, hem)}Q${P(x, hem + u * 0.35)} ${P(x + u * 1.75, hem)}Q${P(x + u * 1.1, b.hipY + u * 1.2)} ${P(x + u * 0.72, w)}Z`; };
/** A kerchief tied over the head: cloth over the crown and down the back of the head, a pointed flap at the nape and two knot ends. */
const kerchief = (b, d = 1) => { const u = b.unit, [hx, hy] = b.head; return smooth([[hx + d * u * 0.5, hy - u * 0.22], [hx + d * u * 0.25, hy - u * 0.62], [hx - d * u * 0.25, hy - u * 0.7], [hx - d * u * 0.62, hy - u * 0.35], [hx - d * u * 0.66, hy + u * 0.15], [hx - d * u * 0.42, hy + u * 0.5], [hx - d * u * 0.1, hy + u * 0.2], [hx + d * u * 0.18, hy - u * 0.12]])
  + `M${P(hx - d * u * 0.62, hy + u * 0.05)}L${P(hx - d * u * 0.95, hy + u * 0.95)}L${P(hx - d * u * 0.3, hy + u * 0.5)}Z`
  + taper([[hx - d * u * 0.6, hy + u * 0.3, u * 0.2], [hx - d * u * 1.0, hy + u * 0.35, u * 0.16], [hx - d * u * 1.25, hy + u * 0.6, u * 0.06]]) + taper([[hx - d * u * 0.6, hy + u * 0.32, u * 0.2], [hx - d * u * 0.9, hy + u * 0.65, u * 0.14], [hx - d * u * 1.05, hy + u * 0.95, u * 0.05]]); };
/** A peaked cap. */
const flatCap = (b, d = 1) => { const u = b.unit, [hx, hy] = b.head; return smooth([[hx - d * u * 0.55, hy - u * 0.2], [hx - d * u * 0.5, hy - u * 0.62], [hx + d * u * 0.2, hy - u * 0.72], [hx + d * u * 0.6, hy - u * 0.45], [hx + d * u * 1.0, hy - u * 0.3, 0], [hx + d * u * 0.4, hy - u * 0.22]]); };
/** A round loaf of bread. */
const loaf = (x, y, w, fill, extra = '') => path(`M${P(x - w, y)}Q${P(x - w, y - w * 0.8)} ${P(x, y - w * 0.8)}Q${P(x + w, y - w * 0.8)} ${P(x + w, y)}Z`, fill, extra);

/** White Citizen: a market seller in a knotted kerchief and flared dress holds out a basket of bread beside her striped awning stall in a sunlit white-stone town square, cathedral spires and banners behind. */
export function ncitizenw() {
  const R = rng(54301);
  const b = biped({ x: 70, ground: 124, h: 70, build: 0.95, stance: 0.7, armL: [0.4, 1.4, 0.3, 2.6], armR: [0.6, 1.3, 1.9, 1.2] });
  const u = b.unit, [rx, ry] = b.hands.R;
  const basket = `M${P(rx - 2, ry - 2)}h18l-3 9h-12Z` + `M${P(rx + 1, ry - 2)}Q${P(rx + 7, ry - 11)} ${P(rx + 13, ry - 2)}l-1.4 0Q${P(rx + 7, ry - 8.6)} ${P(rx + 2.4, ry - 2)}Z`;
  const stall = 'M118 124V86h3V124ZM186 124V86h3V124ZM112 98h82v6h-82ZM114 104h78v20h-78Z';
  const awning = 'M106 86L114 66H192L200 86Z';
  const stripes = [0, 1, 2, 3, 4].map((i) => `M${P(114 + i * 16 - (i * 16) * 0.1, 66)}h8l${r1(-1.4 + i * 0.4)} 20h-9Z`).join('');
  return svg(defs([[0, '#6a7aa8'], [0.45, '#e8c890'], [0.85, '#fff4d0'], [1, '#fffbe8']], '#fff4c8'), [
    rect('url(#sky)'), pool('sun', 60, 30, 80, '#fff6d0', 0.7), rays(60, 30, 12, 90, 22, '#fffbe0', 0.8, 0.3),
    path('M8 108V40l6 -10 6 10v68ZM30 108V56h16v52ZM132 64V36l5 -6 5 6V64ZM150 108V60h30v48ZM156 60l9 -12 9 12Z', '#d8c0a0', 'opacity=".75"'),
    path('M10 50h8v14l-4 -3 -4 3ZM136 40h4v12l-2 -2 -2 2Z', '#c86a4a', 'opacity=".8"'),
    path('M-6 112H206V146H-6Z', '#a88a68'), stroke('M-6 120H206M-6 130H206M20 112v8M50 120v10M80 112v8M110 120v10M140 112v8M170 120v10', 0.6, '#c8a888', 'opacity=".7"'),
    g('filter="url(#rim)"', [path(stall + awning, SIL), fig(b), solid(dress(b) + kerchief(b, 1) + face(b, 1) + apron(b) + basket)]),
    path(stripes, '#f0e0c0', 'opacity=".55"'),
    stroke(`M${P(b.head[0] + u * 0.5, b.head[1] - u * 0.22)}Q${P(b.head[0] + u * 0.1, b.head[1] + u * 0.05)} ${P(b.head[0] - u * 0.42, b.head[1] + u * 0.5)}`, 0.6, '#f8e0b0', 'opacity=".8"'),
    loaf(124, 98, 5, '#e0a050'), loaf(136, 98, 4.4, '#d89040'), circ(150, 95.5, 2.6, '#d84a2a'), circ(156, 96, 2.6, '#e05a30'), circ(153, 93, 2.6, '#c83a20'), loaf(170, 98, 5, '#e0a050'), circ(182, 96, 2.4, '#e8c040'),
    loaf(rx + 4, ry - 2.2, 3.2, '#e8a850'), loaf(rx + 10, ry - 2.2, 3, '#d89040'),
    sparkles(R, 5, 20, 10, 190, 60, '#fffbe8', 1.6), specks(R, 30, 0, 0, 200, 110, '#fff4d0', 0.3, 0.9, 0.7),
  ]);
}

/** Red Citizen: a baker in a tall cap and apron slides a loaf into a roaring brick oven on a long wooden peel held in both hands, shelves of bread and a glowing hearth around him. */
export function ncitizenr() {
  const R = rng(54302);
  const b = biped({ x: 62, ground: 124, h: 72, build: 1.1, stance: 1.0, armL: [-0.4, 1.3, -1.4, 1.8], armR: [0.8, 1.3, 2.1, 1.9] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const ang = (Math.atan2(ry - ly, rx - lx) * 180) / Math.PI, sh = shaft(b.hands.R, ang, 50, 30), [ex, ey] = sh.top;
  const blade = `<path d="M0 -5.5h18q3 0 3 3v5q0 3 -3 3h-18Z" transform="translate(${r1(ex)} ${r1(ey)}) rotate(${r1(ang)})"/>`;
  const oven = 'M136 124V82Q136 52 168 50Q200 52 200 82V124Z', mouth = 'M150 116V98Q150 86 166 86Q182 86 182 98V116Z';
  return svg(defs([[0, '#1a0806'], [0.55, '#5a1a0c'], [1, '#c0501a']], '#ffd8a0'), [
    rect('url(#sky)'), pool('back', 166, 98, 100, '#ff6a20', 0.55),
    path('M6 40h40v3h-40ZM6 70h40v3h-40Z', '#3a1a10'), loaf(14, 40, 5, '#7a3a1a'), loaf(28, 40, 5, '#6a3018'), loaf(40, 40, 4, '#7a3a1a'), loaf(16, 70, 5, '#6a3018'), loaf(32, 70, 6, '#7a3a1a'),
    path(oven, '#3a160c'), stroke('M140 70h56M138 84h60M140 98h10M182 98h16M140 110h10M182 110h16M160 56v14M176 56v14M150 70v14M168 70v16M186 70v14', 0.8, '#1e0a06'),
    path(mouth, '#ffb040'), pool('fm', 166, 104, 30, '#ffd070', 0.95), path(flames(R, 7, 154, 180, 116, 8, 18, 3, 6), 'url(#fire)'),
    path('M162 50V30h10V52Z', '#2a100a'), path(cloud(170, 22, 10), '#6a3a2a', 'opacity=".5" filter="url(#smoke)"'),
    ground(124, '#2a120a'),
    g('filter="url(#rim)"', [fig(b), path(apron(b) + toque(b) + face(b, 1), SIL), stroke(sh.d, 2), blade]),
    loaf(ex + Math.cos((ang * Math.PI) / 180) * 9, ey + Math.sin((ang * Math.PI) / 180) * 9 - 0.6, 5, '#e89040', `transform="rotate(${r1(ang)} ${r1(ex + Math.cos((ang * Math.PI) / 180) * 9)} ${r1(ey)})"`),
    path(Array.from({ length: 12 }, () => { const x = between(R, 152, 190), y = between(R, 60, 96); return `M${P(x, y)}l1 -2`; }).join(''), 'none', 'stroke="#ffd070" stroke-width=".8" stroke-linecap="round"'),
    specks(R, 30, 100, 20, 200, 120, '#ffb060', 0.3, 1.0),
  ]);
}

/** Green Citizen: a farmer in a wide straw hat works the soil with a hoe gripped in both hands between rows of young crops, wheat sheaves, a barn and the forest edge glowing gold behind. */
export function ncitizeng() {
  const R = rng(54303);
  const b = biped({ x: 92, ground: 122, h: 70, build: 1.05, stance: 1.0, armL: [-0.3, 1.2, -1.2, 1.3], armR: [0.7, 1.3, 1.7, 2.1] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const ang = (Math.atan2(ry - ly, rx - lx) * 180) / Math.PI, sh = shaft(b.hands.R, ang, 22, 22), [ex, ey] = sh.top;
  const hoe = `M${P(ex - 1, ey - 1)}l2 0l1 9h-7l1 -3h3Z`;
  const sheaf = (x, y) => path(`M${P(x - 1, y)}L${P(x - 4, y - 12)}L${P(x - 1, y - 18)}L${P(x + 1, y - 18)}L${P(x + 4, y - 12)}L${P(x + 1, y)}Z`, '#8a7a2a');
  const rowsD = [0, 1, 2, 3].map((i) => `M-6 ${126 + i * 5}Q100 ${122 + i * 5} 206 ${128 + i * 5}`).join('');
  const sprouts = Array.from({ length: 22 }, (_, i) => { const x = 8 + i * 9, y = 126 + (i % 3) * 5; return `M${P(x, y)}q-2 -3 -3 -4M${P(x, y)}q2 -3 3 -4`; }).join('');
  return svg(defs([[0, '#2a4a2a'], [0.5, '#6a9a48'], [0.82, '#e8d888'], [1, '#fff4c8']], '#fff0b0'), [
    rect('url(#sky)'), pool('sun', 150, 50, 80, '#fff0a0', 0.6),
    g('opacity=".85"', [oak(R, 10, 96, 40, '#2a4a22'), oak(R, 28, 98, 46, '#24421e'), oak(R, 186, 96, 42, '#2a4a22'), oak(R, 198, 98, 36, '#24421e')]),
    path('M140 98V76l14 -12 14 12v22ZM150 98v-12h8v12Z', '#6a3a24'), path('M138 76l16 -14 16 14', 'none', 'stroke="#4a2414" stroke-width="2"'),
    path('M-6 98Q60 92 120 96T206 94V146H-6Z', '#7a8a3a'),
    sheaf(40, 104), sheaf(52, 102), sheaf(120, 104),
    path('M-6 116Q100 112 206 118V146H-6Z', '#4a3418'), stroke(rowsD, 1.4, '#2a1c0c'), stroke(sprouts, 1, '#8ac848'),
    g('filter="url(#rim)"', [fig(b), path(strawHat(b, 0.4) + face(b, 1), SIL), stroke(sh.d, 1.8), path(hoe, SIL)]),
    specks(R, 30, 0, 0, 200, 110, '#fff8c0', 0.3, 0.9, 0.7),
  ]);
}

/** Multicolor Citizen: a lamplighter in a long coat and cap reaches a long flame-tipped pole up to light a street lamp at dusk, the sky deep blue above the rooftops while a row of lit lamps glows gold down the cobbled street. */
export function ncitizenm() {
  const R = rng(54304);
  const b = biped({ x: 86, ground: 124, h: 66, build: 0.95, stance: 0.8, armL: [-0.2, 1.2, -0.9, 1.4], armR: [0.6, -0.2, 1.3, -1.4] });
  const u = b.unit, [rx, ry] = b.hands.R;
  const lampX = 132, lampY = 46;
  const ang = (Math.atan2(lampY + 8 - ry, lampX - 2 - rx) * 180) / Math.PI, sh = shaft(b.hands.R, ang, Math.hypot(lampX - 2 - rx, lampY + 8 - ry), 34), [tx, ty] = sh.top;
  const post = (x, y, s) => `M${P(x - 1.2 * s, 124)}V${r1(y + 6 * s)}h${r1(2.4 * s)}V124Z` + `M${P(x - 4 * s, y + 6 * s)}h${r1(8 * s)}l${r1(-1 * s)} ${r1(-10 * s)}h${r1(-6 * s)}Z` + `M${P(x - 5 * s, y - 4 * s)}h${r1(10 * s)}l${r1(-5 * s)} ${r1(-3.5 * s)}Z` + `M${P(x - 3.5 * s, 124)}h${r1(7 * s)}v${r1(-3 * s)}h${r1(-7 * s)}Z`;
  const houses = 'M-6 100V60l14 -12 14 12v40ZM20 100V70h20v30ZM40 100V54l12 -10 12 10v46ZM150 100V58l12 -10 12 10v42ZM174 100V66h18v34ZM190 100V52l10 -8 10 8v48Z';
  const wins = [[2, 70], [10, 80], [26, 78], [48, 62], [56, 76], [158, 66], [166, 80], [180, 76], [196, 62]].map(([x, y]) => `M${P(x, y)}h4v5h-4Z`).join('');
  return svg(defs([[0, '#081838'], [0.5, '#1e3e7a'], [0.8, '#8a6a8a'], [1, '#f0b070']], '#ffe8b0', [rimFilter('rimB', '#bfe0ff', 0, -1)]), [
    rect('url(#sky)'), moon(40, 22, 6, '#eef6ff', 2), specks(R, 30, 0, 0, 200, 50, '#eef6ff', 0.3, 0.8, 0.8),
    path(houses, '#101a34'), path(wins, '#ffd070', 'opacity=".9"'),
    path('M-6 106H206V146H-6Z', '#2a2a3e'), stroke('M-6 112H206M-6 120H206M-6 132H206M10 106v6M40 112v8M70 106v6M100 112v8M130 106v6M160 112v8M190 106v6M20 120v12M60 120v12M100 120v12M140 120v12M180 120v12', 0.6, '#4a4a6a', 'opacity=".8"'),
    ...[[176, 66, 0.6], [196, 74, 0.45], [20, 62, 0.7]].map(([x, y, s]) => pool(`l${x}`, x, y - 3 * s, 16 * s + 6, '#ffc060', 0.8) + path(post(x, y, s), '#141424') + circ(x, y - 1 * s, 2.4 * s, '#fff0b0')),
    pool('lamp', lampX, lampY, 30, '#ffc860', 0.9), pool('wick', tx, ty, 10, '#ffb040', 0.9),
    pool('street', lampX, 124, 40, '#ffb860', 0.35),
    g('filter="url(#rim)"', [path(post(lampX, lampY, 1.3), SIL), fig(b), path(coatTail(b, 2.2, -0.2) + flatCap(b, 1) + face(b, 1), SIL), stroke(sh.d, 1.4)]),
    path(`M${P(lampX - 4, lampY + 7)}h8l-1 -11h-6Z`, '#ffe8a0', 'opacity=".85"'),
    path(flame(tx, ty + 1, 2.4, 6, 0.2), 'url(#fire)'),
    sparkles(R, 4, 110, 30, 160, 70, '#fff4c0', 1.4),
  ]);
}
const flame = (cx, base, w, h, lean) => `M${P(cx - w, base)}Q${P(cx - w, base - h * 0.5)} ${P(cx + lean * h, base - h)}Q${P(cx + w, base - h * 0.5)} ${P(cx + w, base)}Z`;

/* ------------------------------------------------------------------ treefolk */

/**
 * A treefolk in its own frame: root feet on y = 0, about 120 tall, facing the viewer.
 * o.stride leans the legs into a step; o.arms 'walk' (one forward-down, one up) or 'raise' (both up).
 */
const treefolk = (R, o = {}) => {
  const { stride = 1, arms = 'walk' } = o;
  let d = '';
  d += taper([[-6, -40, 16], [-11 - stride * 2, -20, 13], [-16 - stride * 4, -3, 11]]) + taper([[6, -40, 16], [12 + stride * 3, -22, 13], [18 + stride * 6, -4, 11]]);
  for (const [fx, sgn] of [[-16 - stride * 4, -1], [18 + stride * 6, 1]]) {
    d += taper([[fx, -3, 8], [fx + sgn * 10, 0, 4], [fx + sgn * 17, 1, 1.4]]) + taper([[fx, -3, 7], [fx - sgn * 7, 0, 3.4], [fx - sgn * 12, 1, 1]]) + taper([[fx, -2, 6], [fx + sgn * 3, 1, 2.4], [fx + sgn * 6, 2, 0.8]]);
  }
  d += taper([[0, -34, 28], [1, -62, 24], [-1, -88, 18], [0, -100, 13]]);
  const limb = (pts) => taper(pts);
  const A = arms === 'raise'
    ? [[[-9, -80, 10], [-28, -88, 7], [-40, -104, 5], [-46, -116, 3]], [[9, -80, 10], [28, -90, 7], [40, -104, 5], [44, -118, 3]]]
    : [[[-9, -78, 10], [-26, -70, 7.5], [-36, -54, 5.5], [-40, -42, 3.4]], [[9, -80, 10], [26, -88, 7.5], [38, -100, 5.5], [46, -106, 3.4]]];
  for (const a of A) {
    d += limb(a);
    const [hx, hy] = a[3], [px, py] = a[2], ux = (hx - px) / Math.hypot(hx - px, hy - py), uy = (hy - py) / Math.hypot(hx - px, hy - py);
    for (const k of [-0.7, 0, 0.7]) { const c = Math.cos(k), s = Math.sin(k), dx = ux * c - uy * s, dy = ux * s + uy * c; d += limb([[hx, hy, 2.6], [hx + dx * 6, hy + dy * 6, 1.8], [hx + dx * 10 + dy * 1.5, hy + dy * 10 - dx * 1.5, 0.6]]); }
    const [mx, my] = a[1]; d += limb([[mx, my, 3], [mx + uy * 6 + ux * 4, my - ux * 6 + uy * 4, 1.6], [mx + uy * 9 + ux * 8, my - ux * 9 + uy * 8, 0.6]]);
  }
  d += limb([[-3, -98, 7], [-14, -112, 4.5], [-22, -124, 2]]) + limb([[3, -98, 7], [14, -114, 4.5], [24, -122, 2]]) + limb([[0, -100, 5], [1, -118, 3], [-2, -130, 1.2]]);
  let leaves = '';
  for (const [cx, cy, r] of [[-26, -118, 12], [0, -126, 13], [26, -118, 12], [-14, -108, 9], [14, -108, 9], [-40, -108, 8], [40, -106, 8], [-12, -133, 9], [14, -133, 9]].concat(arms === 'raise' ? [[-48, -118, 6], [46, -120, 6]] : [[48, -108, 6]])) {
    leaves += blobPath(cx, cy, r * 0.55); for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI * 2 + between(R, 0, 0.5); leaves += blobPath(cx + Math.cos(a) * r * 0.62, cy + Math.sin(a) * r * 0.5, r * between(R, 0.28, 0.42)); }
  }
  return d + leaves;
};
/** Bark lines, a heavy brow, glowing eyes and a hollow mouth on the treefolk's trunk, in its own frame. */
const barkFace = (eyeC, line) => stroke('M-8 -40q2 -16 -1 -30M8 -42q-3 -14 0 -28M0 -36v-12M-10 -88q4 -6 8 -10M10 -88q-3 -6 -6 -12M-4 -94v-6', 0.8, line, 'opacity=".75"')
  + path('M-10 -78q5 -4 9 -1l-1 2q-4 -2 -8 1ZM10 -78q-5 -4 -9 -1l1 2q4 -2 8 1Z', line)
  + circ(-5.5, -74.5, 1.6, eyeC) + circ(5.5, -74.5, 1.6, eyeC) + `<circle cx="-5.5" cy="-74.5" r="3.4" fill="${eyeC}" opacity=".35" filter="url(#soft)"/><circle cx="5.5" cy="-74.5" r="3.4" fill="${eyeC}" opacity=".35" filter="url(#soft)"/>`
  + path('M-5 -62q5 3 10 0q-1 5 -5 6q-4 -1 -5 -6Z', '#020101') + stroke('M-1 -70l1 3l1 -3', 0.7, line);

/** Green Treefolk: an ancient treefolk strides through a sunlit forest on spreading root feet, one branch arm swinging low and one raised, a ragged leafy crown on its head and glowing eyes in its bark face. */
export function ntreefolkg() {
  const R = rng(54401);
  return svg(defs([[0, '#0a2018'], [0.5, '#2f5a3a'], [0.85, '#a2b86a'], [1, '#e8f0b0']], '#e8ffb0'), [
    rect('url(#sky)'), pool('sun', 150, 34, 80, '#f8ffd0', 0.6), beam(160, -10, 130, 140, 6, 18, '#fff8c0', 0.15), beam(50, -10, 30, 140, 4, 12, '#fff8c0', 0.12),
    g('filter="url(#soft)" opacity=".6"', Array.from({ length: 16 }, (_, i) => pine(i * 13 + between(R, -4, 4), 118, between(R, 22, 34), '#30603e'))),
    ground(118, '#24401e'),
    g('filter="url(#rim)"', [at(100, 128, 0.86, 1, solid(treefolk(R, { stride: 1 }))), pine(14, 140, 40, SIL), pine(188, 140, 44, SIL), path('M-6 128Q100 124 206 130V146H-6Z', SIL)]),
    at(100, 128, 0.86, 1, barkFace('#e6ff70', '#4a5a30')),
    path(Array.from({ length: 8 }, () => { const lx = between(R, 20, 180), ly = between(R, 20, 110); return `M${P(lx, ly)}q3 -2 6 0q-3 2 -6 0Z`; }).join(''), '#c8e870', 'opacity=".75"'),
    specks(R, 30, 0, 0, 200, 120, '#e8ffb0', 0.3, 1, 0.7),
  ]);
}

/** Multicolor Treefolk: a treefolk wades through a misty moonlit river with both branch arms raised wide, its crown lit gold by a setting sun on one side and blue moonlight on the other, reflections rippling below. */
export function ntreefolkm() {
  const R = rng(54402);
  return svg(defs([[0, '#0a1a3a'], [0.55, '#2a5a8a'], [1, '#c8e0f0']], '#e8ffd0', [lin('warm', [[0, '#3a5a2a'], [0.6, '#c8a048'], [1, '#ffe8a0']])]), [
    rect('url(#sky)'), path('M-6 -6H86L66 146H-6Z', 'url(#warm)'), pool('sunL', 20, 90, 60, '#fff0a0', 0.7), circ(20, 92, 10, '#fff6d0', 'opacity=".9"'),
    pool('moonR', 168, 26, 50, '#bfe4ff', 0.6), moon(168, 26, 8, '#eef8ff', 3),
    g('opacity=".75"', [...Array.from({ length: 7 }, (_, i) => pine(i * 10 - 4, 104, between(R, 18, 28), '#2a4a22')), ...Array.from({ length: 7 }, (_, i) => pine(140 + i * 10, 104, between(R, 18, 28), '#14284a'))]),
    path('M-6 102H206V146H-6Z', '#1e4a6a'), path('M-6 102H70L50 146H-6Z', '#6a7a4a', 'opacity=".5"'),
    g('filter="url(#rim)"', [at(100, 126, 0.78, 1, solid(treefolk(R, { stride: 0.2, arms: 'raise' })))]),
    at(100, 126, 0.78, 1, barkFace('#d8ffa0', '#4a5a50')),
    path('M-6 118Q50 112 100 118T206 116V146H-6Z', '#123450', 'opacity=".9"'),
    stroke('M60 120q10 -3 20 0M120 120q10 -3 20 0M76 128q12 -3 24 0M104 134q12 -3 22 0M20 126q10 -3 20 0M160 128q10 -3 20 0', 1, '#cfefff', 'opacity=".6"'),
    path(cloud(40, 116, 26) + cloud(160, 118, 26), '#d8f0ff', 'opacity=".25" filter="url(#smoke)"'),
    specks(R, 20, 0, 0, 100, 110, '#fff0b0', 0.3, 0.9, 0.7), specks(R, 20, 100, 0, 200, 110, '#cfefff', 0.3, 0.9, 0.7),
  ]);
}
