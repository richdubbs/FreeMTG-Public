// Creature kinds, part 23: Ninjas, Rats, Illusions, Minotaurs, Drakes, Wolves and Plants, one clear rim-lit creature each.
import { svg, lin, blur, rect, path, g, circ, ridge, peaks, specks, smooth, rimFilter, rng, between, r1, pine, blobPath, moon, solid, eye } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { cloud } from './pairs1.mjs';
import { fireGrad, flames, blade, membraneWing } from './pairs2.mjs';
import { SIL, pool, fig, stroke, beam, rays, sparkles, bolt, zap } from './spellkit.mjs';

const defs = (stops, rim, extra = []) => [lin('sky', stops), fireGrad(), rimFilter('rim', rim, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), ...extra];
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
const P = (x, y) => `${r1(x)} ${r1(y)}`;
const dot = (x, y, r) => blobPath(x, y, r);
const motes = (R, n, x0, y0, x1, y1, c) => specks(R, n, x0, y0, x1, y1, c, 0.3, 1.1);
const mirror = (parts) => `<g transform="matrix(-1 0 0 1 200 0)">${parts.join('')}</g>`;
const D2R = Math.PI / 180;
/** A point mapper for shapes drawn in a local frame at (x, y), rotated deg, scaled s, mirrored when f is -1. */
const T = (x, y, deg, s, f = 1) => (px, py) => { const a = deg * D2R, X = px * s * f, Y = py * s; return [x + X * Math.cos(a) - Y * Math.sin(a), y + X * Math.sin(a) + Y * Math.cos(a)]; };
const tf = (x, y, deg, s, f = 1) => `transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(deg)}) scale(${r1(s * f * 100) / 100} ${r1(s * 100) / 100})"`;
const rotPts = (pts, cx, cy, deg) => { const a = deg * D2R; return pts.map(([x, y, t]) => [cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a), t]); };

/* ------------------------------------------------------------------ scenery */

/** A leafy tree with a branching trunk and ragged canopy. */
const tree = (R, x, y, h, fill) => { const t = h * 0.06; let d = `M${P(x - t, y)}L${P(x - t * 0.6, y - h * 0.5)}L${P(x - h * 0.2, y - h * 0.72)}L${P(x - h * 0.17, y - h * 0.75)}L${P(x, y - h * 0.58)}L${P(x + h * 0.16, y - h * 0.8)}L${P(x + h * 0.19, y - h * 0.77)}L${P(x + t * 0.6, y - h * 0.5)}L${P(x + t, y)}Z`; for (let i = 0; i < 11; i++) { const a = (i / 11) * Math.PI * 2; d += dot(x + Math.cos(a) * h * 0.25, y - h * 0.78 + Math.sin(a) * h * 0.15, h * between(R, 0.08, 0.13)); } d += dot(x, y - h * 0.82, h * 0.17); return solid(d, fill); };
/** A bare, crooked dead tree. */
const deadTree = (x, y, h, fill) => solid(taper([[x, y, h * 0.09], [x + h * 0.04, y - h * 0.5, h * 0.06], [x - h * 0.02, y - h, h * 0.02]]) + taper([[x + h * 0.03, y - h * 0.5, h * 0.04], [x + h * 0.25, y - h * 0.72, h * 0.03], [x + h * 0.32, y - h * 0.9, h * 0.01]]) + taper([[x + h * 0.01, y - h * 0.68, h * 0.035], [x - h * 0.22, y - h * 0.86, h * 0.012]]), fill);
/** A tiered pagoda tower standing on y. */
const pagoda = (x, y, w, tiers, fill) => { let d = '', yy = y; for (let i = 0; i < tiers; i++) { const ww = w * (1 - i * 0.16); d += `M${P(x - ww * 0.36, yy)}V${r1(yy - w * 0.32)}H${r1(x + ww * 0.36)}V${r1(yy)}Z`; yy -= w * 0.32; d += `M${P(x - ww * 0.72, yy + w * 0.06)}Q${P(x, yy - w * 0.1)} ${P(x + ww * 0.72, yy + w * 0.06)}L${P(x + ww * 0.4, yy - w * 0.14)}H${r1(x - ww * 0.4)}Z`; yy -= w * 0.14; } return path(d + `M${P(x - w * 0.04, yy)}v${r1(-w * 0.4)}h${r1(w * 0.08)}v${r1(w * 0.4)}Z`, fill); };
/** A curved tiled roof ridge from x0 to x1, its top at y, with upswept eaves. */
const roof = (x0, x1, y, depth) => `M${P(x0 - 8, y - 5)}Q${P(x0 + 6, y + 1)} ${P(x0 + 20, y)}H${r1(x1 - 20)}Q${P(x1 - 6, y + 1)} ${P(x1 + 8, y - 5)}L${P(x1 + 2, y + depth * 0.4)}L${P(x1 - 6, y + depth)}H${r1(x0 + 6)}L${P(x0 - 2, y + depth * 0.4)}Z`;
/** A four-pointed throwing star at (x, y), radius r, turned rot degrees. */
const star = (x, y, r, rot = 0) => { let d = ''; for (let i = 0; i < 8; i++) { const a = (rot + i * 45) * D2R, rr = i % 2 ? r * 0.32 : r; d += `${i ? 'L' : 'M'}${P(x + Math.cos(a) * rr, y + Math.sin(a) * rr)}`; } return d + 'Z'; };
/** A tiny ship with a sail, for scale. */
const ship = (x, y, s) => `M${P(x - 7 * s, y)}L${P(x + 7 * s, y)}L${P(x + 5 * s, y + 2.4 * s)}H${r1(x - 5 * s)}ZM${P(x - 0.4 * s, y)}V${r1(y - 9 * s)}h${r1(0.8 * s)}V${r1(y)}ZM${P(x + 0.6 * s, y - 8.5 * s)}Q${P(x + 6 * s, y - 5 * s)} ${P(x + 0.6 * s, y - 1.5 * s)}Z`;

/* ------------------------------------------------------------------ ninjas */

/** A short belted tunic skirt from the waist to mid-thigh, flicking toward sweep. */
const tunic = (b, len = 1.1, sweep = 0) => { const u = b.unit, x = b.head[0], w = b.waistY - u * 0.15, k = b.hipY + u * len; return smooth([[x - u * 0.95, w], [x - u * 1.15 + sweep * u * 0.4, b.hipY + u * 0.4], [x - u * 1.3 + sweep * u, k, 0], [x + sweep * u * 0.8, k - u * 0.2], [x + u * 1.3 + sweep * u, k, 0], [x + u * 1.15 + sweep * u * 0.4, b.hipY + u * 0.4], [x + u * 0.95, w]]); };
/** A close head wrap with a knot at the back and two long scarf tails blowing away from dir. */
const wrap = (b, dir = 1, lift = 0) => { const u = b.unit, [hx, hy] = b.head, kx = hx - dir * u * 0.42, ky = hy - u * 0.22;
  return smooth([[hx - u * 0.48, hy + u * 0.62], [hx - u * 0.56, hy - u * 0.2], [hx - u * 0.3, hy - u * 0.62], [hx + u * 0.3, hy - u * 0.62], [hx + u * 0.56, hy - u * 0.2], [hx + u * 0.48, hy + u * 0.62]])
    + taper([[kx, ky, u * 0.36], [kx - dir * u * 1.2, ky - u * 0.2 - lift * u * 0.6, u * 0.32], [kx - dir * u * 2.3, ky + u * 0.25 - lift * u * 1.2, u * 0.22], [kx - dir * u * 3.3, ky - u * 0.15 - lift * u * 1.6, u * 0.06]])
    + taper([[kx, ky + u * 0.1, u * 0.3], [kx - dir * u * 1.0, ky + u * 0.5 - lift * u * 0.3, u * 0.26], [kx - dir * u * 2.0, ky + u * 0.4 - lift * u * 0.9, u * 0.16], [kx - dir * u * 2.6, ky + u * 0.8 - lift * u * 1.1, u * 0.05]]); };
/** The glowing eye slit across the mask, on the side the ninja faces. */
const slit = (b, dir, c) => { const u = b.unit, [hx, hy] = b.head, d = `M${P(hx - dir * u * 0.12, hy - u * 0.12)}L${P(hx + dir * u * 0.44, hy - u * 0.16)}`; return stroke(d, u * 0.32, c, 'opacity=".5" filter="url(#soft)"') + stroke(d, u * 0.1, '#ffffff'); };
/** A straight short sword held at hand h, pointing along deg: handle, square guard and blade. Returns { sil, edge }. */
const sword = (h, deg, len, w = 2.2) => { const a = deg * D2R, c = Math.cos(a), s = Math.sin(a); const g0 = [h[0] + c * 2.4, h[1] + s * 2.4];
  const sil = taper([[h[0] - c * 4, h[1] - s * 4, w * 0.9], [g0[0], g0[1], w * 0.9]]) + `M${P(g0[0] - s * 2.6, g0[1] + c * 2.6)}L${P(g0[0] + s * 2.6, g0[1] - c * 2.6)}L${P(g0[0] + s * 2.6 + c * 1.2, g0[1] - c * 2.6 + s * 1.2)}L${P(g0[0] - s * 2.6 + c * 1.2, g0[1] + c * 2.6 + s * 1.2)}Z` + blade(g0[0] + c * 1, g0[1] + s * 1, deg, len, w);
  const edge = `M${P(g0[0] + c * 2 - s * w * 0.35, g0[1] + s * 2 + c * w * 0.35)}L${P(g0[0] + c * (len * 0.95) - s * w * 0.1, g0[1] + s * (len * 0.95) + c * w * 0.1)}`;
  return { sil, edge, tip: [g0[0] + c * (len + 1), g0[1] + s * (len + 1)] }; };
/** A sword's sheath slung across the back from hip to over the shoulder. */
const sheath = (b, side = -1) => { const u = b.unit, x = b.head[0]; return taper([[x - side * u * 0.9, b.hipY + u * 0.2, u * 0.32], [x + side * u * 1.5, b.shoulderY - u * 1.0, u * 0.36]]); };
/** A sash knot at the waist with two short tails. */
const sash = (b, dir = 1) => { const u = b.unit, x = b.head[0] - dir * u * 0.5, y = b.waistY; return taper([[x, y, u * 0.3], [x - dir * u * 0.5, y + u * 0.9, u * 0.22], [x - dir * u * 0.9, y + u * 1.5, u * 0.08]]) + taper([[x, y, u * 0.26], [x - dir * u * 1.0, y + u * 0.6, u * 0.16], [x - dir * u * 1.6, y + u * 0.8, u * 0.05]]); };
/** A whole ninja: biped body, short tunic, sash, back sheath and head wrap. */
const ninja = (x, gy, h, dir, arms, o = {}) => { const b = biped({ x, ground: gy, h, build: 0.95, stance: o.stance ?? 1.2, ...arms }); return { b, u: b.unit, sil: [fig(b), solid(tunic(b, 1.1, o.sweep ?? 0) + sash(b, dir) + (o.sheath === false ? '' : sheath(b, dir)) + wrap(b, dir, o.lift ?? 0))].join('') }; };

/** White Ninja: a black-clad masked ninja stands poised on the curved ridge of a temple roof at golden dawn, short sword drawn low at its side and one hand raised in a sign, scarf tails streaming, pagodas and drifting petals behind. */
export function nninjaw() {
  const R = rng(52301);
  const N = ninja(100, 112, 70, 1, { armR: [0.9, 0.9, 1.9, 1.8], armL: [0.2, 0.9, -0.6, -0.1] }, { stance: 1.5, lift: 0.4 });
  const { b, u } = N, [hx, hy] = b.head;
  const sw = sword(b.hands.R, 30, 30);
  return svg(defs([[0, '#3a3a78'], [0.4, '#c89a70'], [0.75, '#ffd890'], [1, '#fff2d0']], '#fff0c4'), [
    rect('url(#sky)'), pool('sun', 150, 86, 80, '#fff2c0', 0.8), circ(150, 86, 13, '#fffbe8', 'filter="url(#soft)"'), rays(150, 86, 16, 160, 24, '#fff4c8', 1, 0.22),
    path(cloud(40, 30, 26) + cloud(170, 26, 18), '#fff0d8', 'opacity=".45" filter="url(#soft)"'),
    ridge(R, 100, 3, 5, '#c09070', 'opacity=".55"'),
    pagoda(26, 104, 22, 4, '#8a6048'), pagoda(178, 102, 18, 3, '#8a6048'), pine(48, 104, 18, '#9a7050'), pine(158, 104, 14, '#9a7050'),
    path('M44 146V128H156V146Z', '#3a2418'), path('M52 146V128h5V146ZM78 146V128h5V146ZM117 146V128h5V146ZM143 146V128h5V146Z', '#1a0e08'), path('M88 146V132h24V146Z', '#ffcf80', 'opacity=".55"'),
    path(roof(28, 172, 112, 18), '#2a1a12'), stroke('M20 107Q34 113 48 112H152Q166 113 180 107', 0.8, '#ffe8b0', 'opacity=".7"'),
    path('M50 113V128M60 113V128M70 113V128M80 113V128M90 113V128M100 113V128M110 113V128M120 113V128M130 113V128M140 113V128M150 113V128', 'none', 'stroke="#140c08" stroke-width="1.2" opacity=".7"'),
    path('M18 108q-3 -6 2 -9q-1 5 3 7ZM182 108q3 -6 -2 -9q1 5 -3 7Z', '#2a1a12'),
    pool('hero', hx, 70, 56, '#fff0c0', 0.3),
    g('filter="url(#rim)"', [N.sil, solid(sw.sil)]),
    stroke(sw.edge, 0.6, '#fffbe8'), slit(b, 1, '#ffe8a0'),
    specks(R, 26, 0, 10, 200, 110, '#ffd0d8', 0.6, 1.4, 0.8), sparkles(R, 4, 120, 10, 196, 60, '#ffffff', 1.4),
  ]);
}

/** Blue Ninja: a masked ninja leaps high over a moonlit sea between rooftops, hurling glowing throwing stars ahead with one arm, scarf whipping behind, waves and a far ship below. */
export function nninjau() {
  const R = rng(52302);
  const N = ninja(96, 104, 62, 1, { armR: [1.4, -0.4, 3.0, -0.6], armL: [0.9, 0.6, 1.4, 1.6] }, { stance: 2.0, lift: 1, sweep: -0.4 });
  const { b, u } = N, [hx, hy] = b.head;
  const [tx, ty] = b.hands.R;
  const stars = [[tx + 18, ty - 4, 4.2, 10], [tx + 36, ty - 9, 3.6, 30], [tx + 52, ty - 15, 3.2, 5]];
  return svg(defs([[0, '#040c2a'], [0.5, '#123a78'], [0.85, '#3a7ab8'], [1, '#80c0e8']], '#bfeaff'), [
    rect('url(#sky)'), moon(56, 30, 16, '#eaf6ff', 4),
    path(cloud(150, 22, 26) + cloud(30, 62, 18), '#0a1c48', 'opacity=".75" filter="url(#soft)"'),
    ridge(R, 104, 2, 6, '#0c2a5a'), path(ship(160, 103, 0.9), '#081a3a'),
    ground(110, '#0a2450'), path('M-6 116Q40 112 100 117T206 113V146H-6Z', '#071a3c'),
    stroke('M10 112q10 -2 20 0M60 115q12 -2 24 0M120 113q10 -2 20 0M160 117q12 -2 24 0', 0.6, '#9ad8ff', 'opacity=".6"'),
    path(roof(-30, 40, 120, 26), '#040a1a'), path(roof(166, 236, 124, 22), '#040a1a'),
    `<g transform="rotate(-14 ${hx} 80)">${[pool('hero', hx, 76, 50, '#9ad8ff', 0.3), g('filter="url(#rim)"', [N.sil]), slit(b, 1, '#9ae0ff')].join('')}</g>`,
    stroke(stars.map(([x, y]) => `M${P(x - 14, y + 3)}L${P(x - 3, y + 0.6)}`).join(''), 0.8, '#bfeaff', 'opacity=".55"'),
    ...stars.map(([x, y, r, a], i) => pool(`st${i}`, x, y, r * 3, '#7ad0ff', 0.7) + path(star(x, y, r, a), '#eaf8ff') + circ(x, y, r * 0.22, '#3a7ab8')),
    motes(R, 30, 0, 10, 200, 108, '#bfeaff'), sparkles(R, 5, 100, 4, 196, 40, '#ffffff', 1.3),
  ]);
}

/** Black Ninja: a masked assassin-ninja stands poised on a crypt wall under a huge violet moon, short sword held in a reverse grip along its forearm and a throwing star ready in the other hand, dead trees and graves below. */
export function nninjab() {
  const R = rng(52303);
  const N = ninja(98, 116, 62, -1, { armR: [1.1, 0.4, 0.4, 1.0], armL: [1.3, 0.2, 2.2, -0.6] }, { stance: 1.9, lift: 0.3 });
  const { b, u } = N, [hx, hy] = b.head;
  const sw = sword(b.hands.R, 160, 22, 2);
  const [sx, sy] = b.hands.L;
  const graves = 'M24 128v-8a4 4 0 0 1 8 0v8ZM150 129v-9a4.5 4.5 0 0 1 9 0v9ZM172 128v-6h-3v-2h3v-3h2v3h3v2h-3v6Z';
  return svg(defs([[0, '#0a0418'], [0.5, '#2e1452'], [0.85, '#6c48a0'], [1, '#9a80c4']], '#dcc4ff'), [
    rect('url(#sky)'), moon(100, 46, 30, '#e8dcff', 5),
    path(cloud(30, 26, 26) + cloud(176, 36, 22), '#1a0c30', 'opacity=".75" filter="url(#soft)"'),
    deadTree(14, 124, 56, '#160a28'), deadTree(184, 124, 48, '#160a28'),
    ground(124, '#140a24'), path(graves, '#1c1030'),
    path('M40 146V117H160V146Z', '#1a0e2c'), path('M38 117H162v-3H38Z', '#24143a'), stroke('M40 116H160', 0.8, '#c8a8ff', 'opacity=".6"'),
    path('M50 124h14v6H50ZM72 124h14v6H72ZM94 124h14v6H94ZM116 124h14v6h-14ZM138 124h14v6h-14ZM61 132h14v6H61ZM83 132h14v6H83ZM105 132h14v6h-14ZM127 132h14v6h-14Z', '#120a20'),
    `<g transform="translate(0 6)">${[g('filter="url(#rim)"', [N.sil, solid(sw.sil)]), stroke(sw.edge, 0.6, '#e8d8ff'), slit(b, -1, '#c8a0ff')].join('')}</g>`,
    pool('stb', sx, sy + 6, 9, '#b080ff', 0.7), path(star(sx, sy + 4, 3.4, 20), '#efe4ff'),
    motes(R, 30, 0, 20, 200, 120, '#d8b8ff'), sparkles(R, 4, 10, 6, 190, 40, '#ffffff', 1.2),
  ]);
}

/** Multicolor Ninja: a masked ninja dashes along the top of a castle wall at night, sword swept back, scarf streaming, the sky split between stormy sea-blue moonlight on one side and violet shadow on the other. */
export function nninjam() {
  const R = rng(52304);
  const N = ninja(100, 112, 64, 1, { armR: [-0.9, 0.8, -2.2, 0.6], armL: [-0.4, 1.1, -1.4, 1.9] }, { stance: 1.8, lift: 0.8, sweep: -0.5, sheath: false });
  const { b, u } = N, [hx, hy] = b.head;
  const sw = sword(b.hands.R, 168, 28);
  return svg(defs([[0, '#080a24'], [0.55, '#2a2a6a'], [1, '#7a6aa8']], '#d8e4ff', [lin('blueL', [[0, '#3a9ae8', 0.6], [0.55, '#3a9ae8', 0]], 1, 0), lin('violR', [[0.45, '#9a4ae0', 0], [1, '#9a4ae0', 0.6]], 1, 0)]), [
    rect('url(#sky)'), rect('url(#blueL)'), rect('url(#violR)'),
    moon(160, 30, 13, '#efe4ff', 3), pool('bl', 26, 60, 60, '#8ad0ff', 0.35),
    zap(bolt(24, -2, 36, 70, 52304, 7, 6), 1, '#8ac8ff', '#f0f8ff'),
    path(cloud(40, 18, 30) + cloud(150, 60, 18), '#0c1238', 'opacity=".75" filter="url(#soft)"'),
    ridge(R, 102, 3, 6, '#141a4a'), pagoda(170, 106, 18, 3, '#1c1440'),
    path('M-6 112H206V146H-6Z', '#0a0a20'), path('M-6 112V106h8v6h6v-6h8v6h6v-6h8v6h6v-6h8v6h6v-6h8v6h6v-6h8v6h6v-6h8v6h6v-6h8v6h6v-6h8v6h6v-6h8v6h6v-6h8v6h6v-6h8v6h6v-6h8v6h6v-6h8v6h6v-6h8v6Z', '#0a0a20'),
    stroke('M-6 112H206', 0.8, '#c8d8ff', 'opacity=".55"'),
    path('M10 120h14v6H10ZM40 120h14v6H40ZM70 120h14v6H70ZM100 120h14v6h-14ZM130 120h14v6h-14ZM160 120h14v6h-14ZM25 130h14v6H25ZM55 130h14v6H55ZM85 130h14v6H85ZM115 130h14v6h-14ZM145 130h14v6h-14Z', '#06061a'),
    stroke('M26 70l-14 2M30 82l-16 3M28 94l-12 2', 0.7, '#bfe0ff', 'opacity=".5"'),
    `<g transform="rotate(10 100 112)">${[pool('hero', hx, 70, 50, '#b0b8ff', 0.3), g('filter="url(#rim)"', [N.sil, solid(sw.sil)]), stroke(sw.edge, 0.6, '#eef0ff'), slit(b, 1, '#b0c8ff')].join('')}</g>`,
    motes(R, 20, 0, 10, 100, 108, '#bfe0ff'), motes(R, 20, 100, 10, 200, 108, '#d8b8ff'),
  ]);
}

/* ------------------------------------------------------------------ rat */

/** A giant rat facing right, feet on y = 0: hunched back, pointed snout, round ears, short clawed legs and a long bare tail. */
const RAT = smooth([[-30, -3], [-33, -15], [-24, -27], [-6, -31], [8, -27], [16, -18], [16, -6], [-18, -1]])
  + smooth([[8, -20], [14, -26], [22, -26], [30, -21], [40, -15], [46, -12.5, 0], [42, -10], [32, -8], [18, -7], [10, -10]])
  + dot(18, -28, 5.4) + dot(25, -28.5, 4.6)
  + taper([[13, -10, 7], [17, -4, 4.4], [21, -0.8, 3.2]]) + taper([[7, -9, 7], [8, -4, 4.2], [5, -0.8, 3.2]])
  + taper([[-20, -14, 14], [-14, -6, 8], [-17, -1.4, 4.4], [-8, -0.8, 3]]) + taper([[-27, -10, 10], [-30, -4, 6], [-25, -0.8, 3]])
  + 'M19 -1.6l4.4 1.6h-4.4ZM6 -1.6l-3 1.6h4ZM-8 -1.6l4.4 1.6h-4.4Z'
  + taper([[-30, -6, 5], [-44, -1, 3.8], [-58, -4, 2.8], [-68, -14, 1.8], [-68, -26, 1.1], [-61, -32, 0.5]]);

/** Black Rat: a huge hunched sewer rat with round ears, a pointed whiskered snout and a long bare tail crouches on a heap of bones in a violet crypt, its red eyes glowing and moonlight falling through a grate. */
export function nratb() {
  const R = rng(52311);
  const RX = 108, RY = 118, RS = 1.55, M = T(RX, RY, 0, RS);
  const [ex, ey] = M(31, -18), [nx, ny] = M(46, -12.5);
  const whisk = [[-2, -3], [0, -1], [2, 1.5]].map(([a, bb]) => `M${P(nx - 6, ny - 1)}Q${P(nx + 2, ny + bb - 1)} ${P(nx + 12, ny + a * 2.4 + bb)}`).join('');
  const bones = dot(58, 120, 3) + dot(66, 121, 2.6) + `M50 121l18 -3l.6 2l-18 3ZM120 122l22 -2v2.2l-22 2ZM146 121a3 3 0 1 1 6 0ZM70 124q30 -10 66 0Z` + dot(140, 118, 4.5);
  const skull = 'M134 118a6 5.5 0 1 1 12 0v3h-12Z';
  return svg(defs([[0, '#0a0614'], [0.5, '#24123e'], [0.85, '#4a2a70'], [1, '#6a4a8a']], '#dcc0ff'), [
    rect('url(#sky)'),
    path('M-6 -6H206V40Q160 30 100 30T-6 40Z', '#120a20'),
    path('M74 -6h52v24H74Z', '#4a3a70'), beam(100, 6, 104, 124, 22, 46, '#c8b0ff', 0.18), path('M80 -6v24M88 -6v24M96 -6v24M104 -6v24M112 -6v24M120 -6v24M74 6h52', 'none', 'stroke="#120a20" stroke-width="2"'),
    path('M-6 40H30V130H-6ZM170 40H206V130H170Z', '#1a1030'), path('M30 40Q40 30 50 40V130H30ZM150 40Q160 30 170 40V130H150Z', '#160c28'),
    stroke('M0 60h26M0 80h26M0 100h26M174 60h26M174 80h26M174 100h26', 0.8, '#3a2a58'),
    ground(122, '#120a20'), path('M-6 128Q50 122 100 127T206 124V146H-6Z', '#0c0616'),
    path('M20 132q30 -3 60 0q-30 3 -60 0ZM120 134q30 -2.5 60 0q-30 2.5 -60 0Z', '#7a5ab8', 'opacity=".45"'),
    pool('hero', 100, 96, 60, '#a080e0', 0.3),
    g('filter="url(#rim)"', [path(bones, SIL), `<g ${tf(RX, RY, 0, RS)}>${solid(RAT)}</g>`]),
    path(skull, '#d8cce8', 'opacity=".8"'), circ(137.5, 118, 1.2, '#140a20'), circ(142.5, 118, 1.2, '#140a20'),
    stroke(whisk, 0.4, '#e8d8ff', 'opacity=".8"'),
    path(`M${P(nx - 3.6, ny + 1.6)}l1 3.4l1.2 -3.4Z`, '#f4ecd8'),
    pool('reye', ex, ey, 5, '#ff3a3a', 0.8), circ(ex, ey, 1.4, '#ff6a5a'), circ(ex + 0.3, ey - 0.3, 0.5, '#fff'),
    circ(...M(18, -28), 2.6, '#7a4a6a', 'opacity=".5"'),
    motes(R, 30, 0, 20, 200, 120, '#d8b8ff'),
  ]);
}

/* ------------------------------------------------------------------ illusion */

/** A dragon head in its own frame (neck joint at 0,0, snout to the right). */
const dragonHead = (open = 0, horn = 1) => {
  const upper = smooth([[0, 5], [-2, -1], [2, -6], [9, -7.5], [15, -6.2], [22, -4.4], [28, -3], [30, -1, 0], [28, 1], [19, 1.6], [9, 3]]);
  const jaw = smooth(rotPts([[3, 3], [10, 2.4], [20, 2.4], [27, 2.2, 0], [24, 4.4], [14, 5.8], [5, 7]], 4, 3, open * 26));
  const fangs = 'M24 1l1 3.2 1-3.4ZM19 1.4l1 2.8 1-2.8Z';
  const horns = taper([[3, -5, 3.6], [-4 * horn, -9 * horn - 1, 2.6], [-11 * horn, -11 * horn, 1.2], [-15 * horn, -9.5 * horn, 0.3]]) + taper([[7, -6.5, 2.6], [4, -11 * horn, 1.8], [1, -15 * horn, 0.4]]);
  const frills = 'M2 3L-7 6.5L1 7.5ZM1 -1L-7 -1.5L0 2.5ZM6 6L0 11L8 7Z';
  return upper + jaw + fangs + horns + frills;
};
const DH_EYE = [12, -3.2];
/** Three hooked claws from a foot, pointing along dir. */
const toes = (x, y, dir, s = 1) => [0, 1, 2].map((k) => taper([[x + dir * (k - 0.6) * 1.3 * s, y - 0.6 * s, 2.2 * s], [x + dir * (1.8 + k * 1.3) * s, y + 0.6 * s, 1.3 * s], [x + dir * (2.8 + k * 1.3) * s, y + 1.6 * s, 0.25 * s]])).join('');
const limb = (pts, dir, s = 1) => { const [x, y] = pts[pts.length - 1]; return taper(pts) + toes(x, y, dir, s); };
/** Triangular spines along the upper edge of a centerline of [x, y, width] points. */
const spines = (pts, h) => { let d = ''; for (let i = 0; i < pts.length - 1; i++) { const [ax, ay, aw] = pts[i], [bx, by] = pts[i + 1]; const tx = bx - ax, ty = by - ay, n = Math.hypot(tx, ty) || 1; let nx = ty / n, ny = -tx / n; if (ny > 0 || (ny === 0 && nx < 0)) { nx = -nx; ny = -ny; } const mx = (ax + bx) / 2, my = (ay + by) / 2, w = aw / 2 - 0.6, ux = tx / n, uy = ty / n, bw = Math.min(n * 0.4, 3.2); d += `M${r1(mx + nx * w - ux * bw)} ${r1(my + ny * w - uy * bw)}L${r1(mx + nx * (w + h) + ux * bw * 0.6)} ${r1(my + ny * (w + h) + uy * bw * 0.6)}L${r1(mx + nx * w + ux * bw)} ${r1(my + ny * w + uy * bw)}Z`; } return d; };
const dense = (pts, k = 3) => { const out = []; for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < k; j++) { const t = j / k; out.push(pts[i].map((v, q) => v + (pts[i + 1][q] - v) * t)); } out.push(pts[pts.length - 1]); return out; };
const spade = (x, y, deg, s) => { const Q = T(x, y, deg, s); const p = [[0, 0], [2, -3.5], [8, 0], [2, 3.5]].map(([a, bb]) => Q(a, bb)); return `M${p.map((q) => q.map(r1).join(' ')).join('L')}Z`; };

/** Blue Illusion: a shimmering see-through phantom serpent-dragon coils up out of a scrying pool in a moonlit marble hall, its body only glowing outlines and faint light, the columns showing through it and its tail dissolving into sparks. */
export function nillusionu() {
  const R = rng(52321);
  const spine = [[150, 122, 3], [168, 110, 7], [166, 92, 11], [144, 82, 14], [118, 88, 16], [98, 98, 15], [80, 92, 13], [70, 74, 11], [74, 58, 9], [84, 50, 8]];
  const H = [84, 50, 30, 1.05, -1];
  const body = taper(spine) + spines(dense(spine.slice(3), 3), 4) + `<path d="${dragonHead(0.55, 1)}" ${tf(...H)}/>`;
  const ghost = (fill, extra) => `<g fill="${fill}" ${extra}>${taper(spine).split(/(?=M)/).map((d) => `<path d="${d}"/>`).join('')}${spines(dense(spine.slice(3), 3), 4).split(/(?=M)/).filter(Boolean).map((d) => `<path d="${d}"/>`).join('')}<path d="${dragonHead(0.55, 1)}" ${tf(...H)}/></g>`;
  const lines = (w, c, extra) => `<g fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" ${extra}>${taper(spine).split(/(?=M)/).map((d) => `<path d="${d}"/>`).join('')}<path d="${dragonHead(0.55, 1)}" ${tf(...H)} stroke-width="${r1(w / 1.05)}"/></g>`;
  const centre = smooth(spine.map(([x, y]) => [x, y]), false);
  const fade = `<linearGradient id="fadeG" gradientUnits="userSpaceOnUse" x1="70" y1="50" x2="165" y2="125"><stop offset="0.45" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient><mask id="fade"><rect x="-10" y="-10" width="220" height="160" fill="url(#fadeG)"/></mask>`;
  const [ex, ey] = T(...H)(...DH_EYE);
  const col = (x) => `M${x} 120V30h12V120ZM${x - 3} 30h18v-5h-18ZM${x - 3} 120h18v4h-18Z`;
  return svg(defs([[0, '#040a24'], [0.5, '#0e2a5c'], [0.85, '#2a5a96'], [1, '#4a80b8']], '#bfeaff', [fade]), [
    rect('url(#sky)'),
    path('M70 -6Q100 -16 130 -6V40H70Z', '#1a3a70'), moon(100, 16, 9, '#eaf6ff', 2), beam(100, 10, 100, 120, 14, 40, '#bfe8ff', 0.15),
    path(col(14) + col(48) + col(140) + col(174), '#0a1a3c'), stroke('M14 30V120M48 30V120M140 30V120M174 30V120', 0.7, '#7ab8e8', 'opacity=".5"'),
    ground(124, '#081634'), path('M-6 130H206V146H-6Z', '#061028'),
    `<ellipse cx="150" cy="126" rx="34" ry="5" fill="#7ad8ff" opacity=".35" filter="url(#soft)"/>`, `<ellipse cx="150" cy="126" rx="26" ry="3.4" fill="none" stroke="#bff0ff" stroke-width=".7"/>`,
    pool('ghostglow', 110, 82, 70, '#6ad0ff', 0.32),
    `<g mask="url(#fade)">${[
      ghost('#8adcff', 'opacity=".2"'),
      lines(3, '#6ad0ff', 'opacity=".55" filter="url(#glow)"'),
      lines(0.8, '#e0faff', ''),
      stroke(centre, 0.6, '#bff0ff', 'stroke-dasharray="2 3" opacity=".7"'),
    ].join('')}</g>`,
    pool('geye', ex, ey, 6, '#bff8ff', 0.9), circ(ex, ey, 1.3, '#ffffff'),
    sparkles(R, 14, 136, 84, 190, 126, '#e0faff', 2), specks(R, 40, 120, 70, 196, 128, '#9ae8ff', 0.3, 1.2, 0.85),
    motes(R, 20, 0, 10, 200, 120, '#bfeaff'),
  ]);
}

/* ------------------------------------------------------------------ minotaurs */

/** A bull head in profile facing right, in head units with the neck joint at (0, 0): heavy brow, long broad muzzle, big nose, deep jaw. The lower jaw is separate so it can drop open. */
const BULL_TOP = [[-0.7, 0.45], [-0.75, -0.25], [-0.35, -0.8], [0.15, -0.95], [0.65, -0.85], [0.95, -0.55], [1.5, -0.2], [2.1, 0.1], [2.5, 0.3], [2.65, 0.6, 0], [2.55, 0.92], [2.2, 0.98], [1.4, 0.85], [0.5, 0.75]];
const BULL_JAW = [[0.2, 0.7], [1.4, 0.85], [2.2, 0.98], [2.15, 1.18, 0], [1.6, 1.3], [0.8, 1.35], [0.0, 1.1], [-0.5, 0.7]];
/** Horns from the top of the skull (one curving forward and up, the far one back and up), and a drooping ear below them, in the same head units. */
const BULL_HORNS = taper([[0.25, -0.8, 0.5], [0.9, -1.0, 0.4], [1.35, -1.5, 0.28], [1.4, -2.0, 0.14], [1.15, -2.35, 0.03]]) + taper([[-0.1, -0.8, 0.46], [-0.8, -0.95, 0.36], [-1.3, -1.4, 0.24], [-1.4, -1.9, 0.1], [-1.2, -2.25, 0.03]]);
const BULL_EAR = smooth([[-0.3, -0.5], [-0.9, -0.55], [-1.45, -0.3, 0], [-0.9, -0.1], [-0.35, -0.2]]);
/**
 * Draws the profile bull head at the biped's head point, facing f (1 right, -1 left), jaw dropped open by `open` (0..1).
 * Returns { sil, mouth (the gap between the jaws), eye, nostril, ring, horn tips }.
 */
const bullHead = (b, f = 1, open = 0, tilt = 12, k = 1.3) => { const u = b.unit, [hx, hy] = b.head, ox = hx + f * u * 0.1, oy = hy - u * 0.5, deg = tilt * f, Q = T(ox, oy, deg, u * k, f);
  const map = (pts) => pts.map(([x, y, t]) => [...Q(x, y), t]);
  const jaw = rotPts(BULL_JAW, 0.1, 0.7, open * 28);
  const shape = (d) => `<path d="${d}" transform="translate(${r1(ox)} ${r1(oy)}) rotate(${deg}) scale(${r1(u * k * f * 100) / 100} ${r1(u * k * 100) / 100})"/>`;
  const mouthPts = [[1.0, 0.8], [1.6, 0.88], [2.2, 0.98], ...rotPts([[2.15, 1.05], [1.6, 0.95], [1.0, 0.86]], 0.1, 0.7, open * 28)];
  return { sil: `<g fill="${SIL}">${shape(smooth(BULL_TOP))}${shape(smooth(jaw))}${shape(BULL_HORNS)}${shape(BULL_EAR)}</g>`, mouth: smooth(map(mouthPts)), eye: Q(0.75, -0.35), nostril: Q(2.42, 0.55), ring: Q(2.38, 0.92), tips: [Q(1.4, -2.0), Q(1.15, -2.35), Q(-1.4, -1.9), Q(-1.2, -2.25)], r: u * k };
};
/** The heavy neck and shoulder hump joining the bull head to the shoulders. */
const bullNeck = (b, build) => { const u = b.unit, x = b.head[0], sw = u * 1.15 * build; return smooth([[x - sw * 0.95, b.shoulderY + u * 0.45], [x - sw * 0.7, b.shoulderY - u * 0.35], [x - u * 0.55, b.head[1] - u * 0.1], [x + u * 0.55, b.head[1] - u * 0.1], [x + sw * 0.7, b.shoulderY - u * 0.35], [x + sw * 0.95, b.shoulderY + u * 0.45]]); };
/** A fur loincloth from the waist to above the knees. */
const loin = (b) => { const u = b.unit, x = b.head[0], w = b.waistY - u * 0.1; return `M${P(x - u * 1.1, w)}L${P(x + u * 1.1, w)}L${P(x + u * 1.25, b.hipY + u * 0.9)}L${P(x + u * 0.7, b.hipY + u * 0.7)}L${P(x + u * 0.35, b.hipY + u * 1.5)}L${P(x - u * 0.1, b.hipY + u * 0.9)}L${P(x - u * 0.55, b.hipY + u * 1.4)}L${P(x - u * 0.9, b.hipY + u * 0.8)}L${P(x - u * 1.3, b.hipY + u * 1.0)}Z`; };
/** A tufted bull tail hanging beside the leg on side s. */
const bullTail = (b, s = 1) => { const u = b.unit, x = b.head[0]; return taper([[x + s * u * 0.8, b.hipY, u * 0.22], [x + s * u * 1.7, b.hipY + u * 1.2, u * 0.16], [x + s * u * 1.9, b.hipY + u * 2.3, u * 0.12]]) + dot(x + s * u * 1.92, b.hipY + u * 2.55, u * 0.3); };
/** A double-bitted battle axe: haft from `down` below the hand to len above it, two crescent bits at the top, rotated deg around the hand. */
const axe = (h, deg, len, down = 8, s = 1) => { const L = len;
  const bit = (d) => `M${d * 1.2} ${-L + 4 * s}Q${d * 6 * s} ${-L + 3 * s} ${d * 13 * s} ${-L + 11 * s}Q${d * 18 * s} ${-L - 1 * s} ${d * 13 * s} ${-L - 13 * s}Q${d * 6 * s} ${-L - 5 * s} ${d * 1.2} ${-L - 6 * s}Z`;
  const heads = bit(1) + bit(-1) + `M-1.6 ${-L - 12 * s}L0 ${-L - 17 * s}L1.6 ${-L - 12 * s}Z`;
  const haft = `M-1.5 ${down}H1.5V${-L - 12 * s}H-1.5Z`;
  const edge = [1, -1].map((d) => `M${d * 13 * s} ${-L + 11 * s}Q${d * 18 * s} ${-L - 1 * s} ${d * 13 * s} ${-L - 13 * s}`).join('');
  const at = `transform="translate(${r1(h[0])} ${r1(h[1])}) rotate(${r1(deg)})"`;
  const tip = T(h[0], h[1], deg, 1)(0, -L);
  return { sil: `<g fill="${SIL}" ${at}><path d="${haft}"/><path d="${heads}"/></g>`, edge: (c, w = 0.7) => `<path d="${edge}" fill="none" stroke="${c}" stroke-width="${w}" ${at}/>`, head: tip };
};
/** A minotaur: a hulking biped with a profile bull head, neck hump, loincloth and tail. */
const minotaur = (x, gy, h, arms, o = {}) => {
  const build = o.build ?? 1.45;
  const b = biped({ x, ground: gy, h, build, stance: o.stance ?? 1.0, head: smooth([[0, -0.8], [0.6, -0.4], [0.6, 0.6], [0, 0.9], [-0.6, 0.6], [-0.6, -0.4]]), ...arms });
  const head = bullHead(b, o.face ?? 1, o.open ?? 0, o.tilt ?? 12);
  return { b, u: b.unit, head, sil: [fig(b), solid(bullNeck(b, build) + loin(b) + bullTail(b, o.tail ?? 1)), head.sil].join('') };
};
/** A small glowing eye on the side of the head, a glowing nostril and a gold nose ring. */
const bullFace = (M, eyeC, ring = '#ffd070') => { const h = M.head, r = h.r; return pool(`me${r1(h.eye[0])}`, ...h.eye, r * 0.25, eyeC, 0.8) + circ(...h.eye, r * 0.08, '#ffffff') + circ(...h.nostril, r * 0.09, eyeC, 'opacity=".9"') + `<circle cx="${r1(h.ring[0])}" cy="${r1(h.ring[1])}" r="${r1(r * 0.2)}" fill="none" stroke="${ring}" stroke-width="${r1(r * 0.07)}"/>`; };
/** Light tips on the horns. */
const hornTips = (M, c) => { const t = M.head.tips, r = M.head.r; return stroke(`M${P(...t[0])}L${P(...t[1])}M${P(...t[2])}L${P(...t[3])}`, r * 0.1, c, 'opacity=".8"'); };

/** Black Minotaur: a hulking bull-headed minotaur stands in a moonlit stone labyrinth, gripping a huge double-bitted axe diagonally across its body with both hands, eyes glowing violet, bones scattered on the flagstones. */
export function nminotaurb() {
  const R = rng(52331);
  const M = minotaur(100, 124, 84, { armL: [0.9, 1.2, 0.4, 0.4], armR: [0.7, 1.4, 0.0, 2.6] });
  const { b, u } = M;
  const [Lx, Ly] = b.hands.L, [Rx, Ry] = b.hands.R, vx = Lx - Rx, vy = Ly - Ry, vn = Math.hypot(vx, vy);
  const ax = axe(b.hands.R, Math.atan2(vx / vn, -vy / vn) / D2R, vn + 22, 12, 1.1);
  const wall = (x0, x1, top, bot, f) => path(`M${x0} ${bot}V${top}H${x1}V${bot}Z`, f);
  const bones = 'M40 128l10 -3l.6 1.5l-10 3ZM48 130a2.4 2.4 0 1 1 4.8 0ZM152 129l12 -1.6v2l-12 1.6Z';
  return svg(defs([[0, '#0a0418'], [0.5, '#2a1450'], [0.85, '#5a3a8a'], [1, '#8a70b8']], '#dcc4ff'), [
    rect('url(#sky)'), moon(160, 24, 11, '#efe4ff', 3), path(cloud(40, 20, 26), '#1a0c30', 'opacity=".75" filter="url(#soft)"'),
    path('M-6 40L40 60V120L-6 140Z', '#1a0e30'), path('M206 40L160 60V120L206 140Z', '#1a0e30'),
    path('M40 60L70 72V112L40 120Z', '#24143e'), path('M160 60L130 72V112L160 120Z', '#24143e'),
    wall(70, 130, 72, 112, '#2e1a4c'), path('M70 72h60v-2H70Z', '#4a3070'),
    stroke('M70 82H130M70 92H130M70 102H130M86 72V82M110 82V92M92 92V102M118 102V112M-6 70L40 82M-6 96L40 102M206 70L160 82M206 96L160 102', 0.6, '#140a24'),
    pool('end', 100, 92, 30, '#b090ff', 0.35),
    ground(118, '#140a24'), path('M-6 118L40 120L70 112H130L160 120L206 118V146H-6Z', '#140a24'),
    stroke('M70 112L20 146M130 112L180 146M100 112V146M40 120H160M30 132H170', 0.6, '#2a1a48'),
    pool('hero', 100, 70, 60, '#b090ff', 0.3),
    g('filter="url(#rim)"', [ax.sil, M.sil]),
    ax.edge('#e0ccff'), bullFace(M, '#d0a0ff'), hornTips(M, '#e8dcff'),
    path(bones, '#d8cce8', 'opacity=".7"'),
    motes(R, 30, 0, 20, 200, 126, '#d8b8ff'), sparkles(R, 4, 120, 6, 196, 40, '#ffffff', 1.2),
  ]);
}

/** Red Minotaur: a bull-headed minotaur with its jaws open in a bellow and hot breath snorting from its nose swings a huge double axe high to one side on a volcanic mountain pass, the other fist clenched, lava rivers and smoke behind. */
export function nminotaurr() {
  const R = rng(52332);
  const M = minotaur(88, 126, 76, { armR: [1.3, -1.0, 2.0, -2.4], armL: [0.8, 1.2, 1.2, 2.3] }, { stance: 1.4, face: -1, open: 1, tilt: -14 });
  const { b, u } = M;
  const ax = axe(b.hands.R, 30, 22, 8, 1.1);
  const [nx, ny] = M.head.nostril;
  return svg(defs([[0, '#160404'], [0.45, '#701a0a'], [0.8, '#d0561a'], [1, '#ffb050']], '#ffd8a0'), [
    rect('url(#sky)'), path(cloud(40, 14, 34) + cloud(160, 12, 30), '#1c0604', 'opacity=".85" filter="url(#smoke)"'),
    path('M120 106L156 50H170L204 106Z', '#3a120a'), pool('crater', 163, 48, 26, '#ff7020', 0.85), path(flames(R, 4, 156, 170, 52, 10, 20, 4, 6), 'url(#fire)'),
    stroke('M162 54Q158 70 166 84Q170 94 160 106', 3.4, '#ff6a10', 'opacity=".5" filter="url(#glow)"'), stroke('M162 54Q158 70 166 84Q170 94 160 106', 1.2, '#ffb040'),
    peaks(R, 114, 8, 24, 5, '#2a0a06'), pool('valley', 100, 120, 90, '#ff6a20', 0.35),
    ground(122, '#1c0604'), path('M-6 128Q50 122 100 127T206 124V146H-6Z', '#140402'),
    stroke('M-6 132Q30 128 60 134T130 136', 3, '#ff6a10', 'opacity=".5" filter="url(#glow)"'), stroke('M-6 132Q30 128 60 134T130 136', 1, '#ffc040'),
    pool('hero', 96, 64, 64, '#ff9a40', 0.3),
    g('filter="url(#rim)"', [ax.sil, M.sil]),
    path(M.head.mouth, '#4a0c06'), path(M.head.mouth, '#ff7a20', 'opacity=".35" filter="url(#soft)"'),
    ax.edge('#ffe0a0'), bullFace(M, '#ffe060'), hornTips(M, '#ffe8c0'),
    stroke(`M${P(nx - 2, ny + 1)}q-6 -1 -10 -5M${P(nx - 2, ny + 2)}q-7 2 -12 0`, 1.2, '#ffd8a0', 'opacity=".5" filter="url(#soft)"'),
    sparkles(R, 5, 10, 20, 190, 100, '#ffe0a0', 1.5), specks(R, 50, 0, 10, 200, 130, '#ffb050', 0.3, 1.1, 0.9),
  ]);
}

/** Multicolor Minotaur: a bull-headed gladiator minotaur stands in a sun-gold arena with its double axe resting on its shoulder and a round shield on its arm, golden sunlight on one side and roaring fire braziers on the other. */
export function nminotaurm() {
  const R = rng(52333);
  const M = minotaur(100, 124, 82, { armR: [1.0, 0.6, 0.5, -0.6], armL: [0.6, 1.3, 1.0, 2.2] }, { stance: 1.1, tail: -1, face: -1 });
  const { b, u } = M;
  const ax = axe(b.hands.R, 30, 34, 10, 1.05);
  const [lx, ly] = b.hands.L;
  const arch = (x) => `M${x} 104V70Q${x + 8} 58 ${x + 16} 70V104h4V64H${x - 4}V104Z`;
  return svg(defs([[0, '#2a1a3a'], [0.45, '#a8603a'], [0.8, '#f0b060'], [1, '#ffe8b0']], '#fff0c4', [lin('goldL', [[0, '#fff0a0', 0.55], [0.5, '#fff0a0', 0]], 1, 0), lin('redR', [[0.5, '#ff4a1a', 0], [1, '#ff4a1a', 0.55]], 1, 0)]), [
    rect('url(#sky)'), rect('url(#goldL)'), rect('url(#redR)'),
    pool('sun', 26, 40, 60, '#fff6c8', 0.8), circ(26, 40, 10, '#fffbe8', 'filter="url(#soft)"'), rays(26, 40, 14, 120, 20, '#fff4c8', 1, 0.2),
    path('M-6 104V60H206V104Z', '#6a3a2a', 'opacity=".9"'), path([8, 36, 64, 120, 148, 176].map(arch).join(''), '#3a1c14'),
    stroke('M-6 60H206M-6 64H206', 0.8, '#ffe0a0', 'opacity=".5"'),
    path('M-6 104H206V110H-6Z', '#2a140c'),
    ground(110, '#8a5a34'), path('M-6 118Q60 112 120 117T206 114V146H-6Z', '#6a4024'),
    path('M168 124l4 -16h10l4 16Z', '#1a0c06'), path('M166 108h22v-3h-22Z', '#1a0c06'), pool('braz', 177, 96, 24, '#ff7a20', 0.8), path(flames(R, 5, 170, 184, 106, 10, 22, 4, 7), 'url(#fire)'),
    path('M18 124l3 -12h8l3 12Z', '#1a0c06'), path('M16 112h18v-3h-18Z', '#1a0c06'), pool('braz2', 25, 102, 16, '#ffb040', 0.6), path(flames(R, 3, 20, 30, 110, 6, 14, 3, 5), 'url(#fire)'),
    pool('hero', 100, 68, 60, '#ffd890', 0.28),
    g('filter="url(#rim)"', [ax.sil, M.sil, `<ellipse cx="${r1(lx + 2)}" cy="${r1(ly - 4)}" rx="${r1(u * 1.15)}" ry="${r1(u * 1.25)}" fill="${SIL}"/>`]),
    `<ellipse cx="${r1(lx + 2)}" cy="${r1(ly - 4)}" rx="${r1(u * 0.85)}" ry="${r1(u * 0.92)}" fill="none" stroke="#ffd890" stroke-width=".6" opacity=".7"/>`, circ(lx + 2, ly - 4, u * 0.2, '#ffd890', 'opacity=".8"'),
    ax.edge('#fff0c0'), bullFace(M, '#ffb040'), hornTips(M, '#fff0d0'),
    motes(R, 25, 0, 10, 100, 110, '#fff0b0'), specks(R, 30, 110, 10, 200, 120, '#ffb050', 0.3, 1.1, 0.9),
  ]);
}

/* ------------------------------------------------------------------ drake */

/** Blue Drake: a lean two-legged wyvern-drake with wide membrane wings soars over a stormy sea, its horned head stretched forward on a slim neck and a long barbed tail trailing, lightning and a tiny ship below for scale. */
export function ndrakeu() {
  const R = rng(52341);
  const neckC = [[100, 66, 11], [90, 60, 8.5], [80, 56, 7], [70, 55, 6]];
  const H = [70, 55, 6, 0.72, -1];
  const torso = taper([[98, 66, 12], [110, 70, 13], [122, 74, 10]]);
  const tailC = [[120, 74, 9], [138, 80, 6], [156, 78, 4], [170, 70, 2.6], [180, 62, 1.2]];
  const legs = limb([[112, 74, 7], [120, 82, 5], [114, 88, 3.2]], -1, 0.8) + limb([[106, 72, 6], [112, 80, 4.4], [106, 86, 3]], -1, 0.7);
  const WN = membraneWing(108, 70, 62, 30, 1), WF = membraneWing(102, 66, 46, 32, -1);
  const [ex, ey] = T(...H)(...DH_EYE);
  return svg(defs([[0, '#040c24'], [0.45, '#123468'], [0.8, '#3a78b0'], [1, '#8ac4e8']], '#bfeaff'), [
    rect('url(#sky)'),
    path(cloud(40, 18, 34) + cloud(150, 12, 30) + cloud(190, 40, 20), '#0a1a40', 'opacity=".85" filter="url(#smoke)"'),
    zap(bolt(160, 20, 150, 104, 52341, 7, 7), 1.1, '#8ac8ff', '#f4faff'), pool('flash', 160, 26, 30, '#bfe8ff', 0.4),
    path('M14 118L22 92L30 86L36 96L40 118Z', '#0a1e40'),
    ground(112, '#0a2a56'), path('M-6 118Q40 112 100 118T206 114V146H-6Z', '#071c40'),
    path('M-6 124Q20 116 46 124T96 124T146 122T206 124V146H-6Z', '#06163a'),
    stroke('M10 116q12 -3 24 0M70 120q12 -3 24 0M130 118q12 -3 24 0M170 124q12 -3 24 0', 0.7, '#a8e0ff', 'opacity=".6"'),
    path(ship(124, 111, 0.8), '#061430'),
    pool('hero', 104, 66, 56, '#9ad8ff', 0.3),
    g('filter="url(#rim)"', [path(WF.skin, SIL), solid(taper(tailC) + spade(180, 62, -62, 1.2)), solid(legs), path(torso, SIL), solid(taper(neckC) + spines(dense(neckC), 2.4) + spines(dense([[98, 66, 12], [110, 70, 13], [122, 74, 10], [138, 80, 6]]), 2)), `<g fill="${SIL}"><path d="${dragonHead(0.3, 0.7)}" ${tf(...H)}/></g>`, path(WN.skin, SIL)]),
    stroke(WN.bones + WF.bones, 0.6, '#bfeaff', 'opacity=".5"'),
    eye(ex, ey, 0.9, '#c8f4ff', -1),
    specks(R, 40, 0, 10, 200, 110, '#bfeaff', 0.3, 0.9, 0.7), stroke('M20 20l-4 12M60 30l-4 12M110 10l-4 12M180 70l-4 12M40 60l-4 12', 0.4, '#9ad0ff', 'opacity=".4"'),
  ]);
}

/* ------------------------------------------------------------------ wolves */

/** A running wolf facing right (the wolfP shape): pointed ears, open muzzle, four jointed legs and a narrow tail. */
const WOLF = smooth([[-28, 0], [-24, -9], [-8, -12], [6, -12], [16, -6], [12, 4], [-10, 6], [-24, 5]]) + taper([[10, -8, 9], [20, -14, 7]]) + 'M16 -20L24 -22L32 -18L38 -15L32 -11L38 -9L28 -7L18 -11Z' + 'M18 -20l1 -8 5 6ZM22 -21l3 -7 3 6Z' + taper([[10, 0, 6], [18, 4, 4.4], [26, 4, 3.4], [32, 6, 2.6]]) + taper([[6, 2, 6], [12, 10, 4.4], [12, 18, 3.4], [16, 20, 2.6]]) + taper([[-20, 2, 7], [-26, 10, 5], [-22, 18, 3.6], [-26, 20, 2.6]]) + taper([[-16, 4, 7], [-26, 8, 5], [-36, 8, 3.6], [-42, 10, 2.6]]) + taper([[-24, -6, 6.4], [-34, -7, 5.2], [-44, -4, 3.6], [-51, 1, 1.4]]);
/** A wolf sitting upright facing right, rump on y = 0 (body, chest and legs; the head is separate). */
const SIT_BODY = smooth([[-16, 0], [-19, -10], [-15, -22], [-6, -27], [2, -22], [5, -10], [3, 0]]) +
  smooth([[-8, -22], [-4, -36], [4, -45], [12, -46], [17, -40], [16, -28], [12, -16], [8, -4], [0, -2]]) +
  taper([[11, -22, 5.4], [12, -10, 3.8], [13, -1, 3.4]]) + taper([[5, -20, 5.4], [5, -10, 3.8], [6, -1, 3.4]]) + 'M10 -2h7q1.5 0 1.5 2h-8.5ZM3 -2h7q1.5 0 1.5 2h-8.5Z' +
  taper([[-15, -3, 5], [-24, -1, 3.6], [-32, 0, 2.4], [-37, -2, 1.2]]);
/** The sitting wolf's head with pointed ears, its long muzzle open in a howl, neck joint near (10, -44). */
const SIT_HEAD = smooth([[4, -44], [6, -50], [12, -54], [18, -53], [23, -50.5], [33, -48.5], [37, -47.5, 0], [34, -46], [24, -45.5], [18, -44], [12, -40]]) + smooth([[16, -44], [26, -43], [33, -40.5, 0], [26, -40], [18, -39.5]]) +
  'M9.5 -51.5L10.5 -60L15.5 -53ZM14 -53.5L17 -61L19.5 -52.5Z';

/** Red Wolf: a lean wolf sits on a jagged volcanic crag and howls up at a blood-red moon, muzzle raised high, ember sparks rising from the glowing lava valley below. */
export function nwolfr() {
  const R = rng(52351);
  const WX = 94, WY = 102, WS = 1.4;
  const crag = 'M40 146L56 112L72 104L88 100L110 98L126 102L140 110L156 146Z';
  return svg(defs([[0, '#140404'], [0.45, '#601408'], [0.8, '#c0441a'], [1, '#ff9a40']], '#ffc890'), [
    rect('url(#sky)'), moon(150, 30, 15, '#ffb090', 4), pool('moonr', 150, 30, 40, '#ff6a3a', 0.4),
    path(cloud(40, 20, 30) + cloud(110, 10, 22), '#200604', 'opacity=".8" filter="url(#smoke)"'),
    peaks(R, 112, 14, 34, 5, '#3a0e08'), pool('valley', 100, 130, 100, '#ff6a20', 0.5),
    path(flames(R, 8, -4, 50, 128, 6, 16, 3, 6) + flames(R, 8, 150, 206, 128, 6, 16, 3, 6), 'url(#fire)', 'opacity=".9"'),
    ground(128, '#1a0604'),
    g('filter="url(#rim)"', [path(crag, SIL), `<g transform="translate(${WX} ${WY}) scale(${WS})">${solid(SIT_BODY)}<g transform="rotate(-32 10 -44)">${solid(SIT_HEAD)}</g></g>`]),
    eye(...T(WX, WY, 0, WS)(...rotPts([[19, -50]], 10, -44, -32)[0]), 1.1, '#ffe060', 1),
    sparkles(R, 5, 10, 20, 190, 90, '#ffe0a0', 1.4), specks(R, 55, 0, 20, 200, 130, '#ffb050', 0.3, 1.1, 0.9),
  ]);
}

/** Green Wolf: a great grey wolf runs flat out along a forest trail between huge trees, golden light shafts falling through the canopy, ferns and fallen leaves flying at its paws. */
export function nwolfg() {
  const R = rng(52352);
  const WX = 102, WY = 104, WS = 1.55;
  return svg(defs([[0, '#0a1e0c'], [0.5, '#2a5a1e'], [0.85, '#8aae3a'], [1, '#e8e080']], '#efffb0'), [
    rect('url(#sky)'), pool('glade', 120, 80, 90, '#f0f0a0', 0.55),
    beam(60, -6, 80, 128, 5, 18, '#f8ffc0', 0.22), beam(120, -6, 132, 128, 4, 14, '#f8ffc0', 0.2), beam(160, -6, 166, 128, 3, 10, '#f8ffc0', 0.16),
    tree(R, 150, 116, 90, '#2a4a1a'), tree(R, 64, 112, 70, '#2a4a1a'), pine(110, 108, 44, '#3a5a24'),
    path('M-6 146V-6H22L18 20L26 60L20 146Z', '#0a1808'), path('M206 146V-6H178L184 30L176 80L184 146Z', '#0a1808'),
    path(`M-6 -6H206V18Q170 30 140 16T80 22T20 14T-6 22Z`, '#0c2008', 'opacity=".9"'),
    ground(120, '#142a0c'), path('M-6 126Q60 118 120 124T206 122V146H-6Z', '#0c1c06'),
    path('M30 124Q90 116 160 124Q90 120 30 124Z', '#c8c070', 'opacity=".35"'),
    pool('hero', 102, 98, 50, '#f0ffb0', 0.3),
    g('filter="url(#rim)"', [`<g transform="translate(${WX} ${WY}) scale(${WS})">${solid(WOLF)}</g>`]),
    eye(...T(WX, WY, 0, WS)(27, -17), 1.1, '#f0ff8a', 1),
    specks(R, 14, 40, 104, 100, 126, '#d8c060', 0.8, 1.6, 0.8), motes(R, 30, 0, 10, 200, 116, '#efffb0'), sparkles(R, 4, 40, 10, 180, 60, '#ffffff', 1.3),
  ]);
}

/* ------------------------------------------------------------------ plants */

/** One toothed trap lobe along the x axis from (0,0) to (len, 0), bulging toward side s (-1 up, 1 down); returns the lobe and its teeth. */
const lobe = (len, depth, s) => { const n = 9, outer = [], inner = []; for (let i = 0; i <= n; i++) { const t = i / n, x = len * t; outer.push([x, s * (Math.sin(Math.PI * Math.pow(t, 0.8)) * depth + 1.5)]); inner.push([x, s * Math.sin(Math.PI * t) * depth * 0.12]); }
  let teeth = ''; for (let i = 1; i < n; i++) { const t = i / n, x = len * t, y = s * Math.sin(Math.PI * t) * depth * 0.12; const tl = 3 + Math.sin(Math.PI * t) * 5; teeth += `M${P(x - 1.2, y)}L${P(x + 0.6, y - s * tl)}L${P(x + 1.4, y)}Z`; }
  return smooth([...outer, [len + 2, s * 0.5, 0], ...inner.reverse()]) + teeth; };
/** A broad pointed leaf from base (x, y) toward angle deg, length len. */
const leaf = (x, y, deg, len, w) => { const Q = T(x, y, deg, 1); return smooth([[0, 0], [len * 0.3, -w], [len * 0.7, -w * 0.8], [len, 0, 0], [len * 0.7, w * 0.8], [len * 0.3, w]].map(([a, bb, t]) => [...Q(a, bb), t])); };

/** Green Plant: a giant carnivorous flytrap rears up from the jungle floor on a thick curling stalk, its toothed jaws gaping open, broad leaves and grasping vines around its roots, green-gold light falling through the canopy. */
export function nplantg() {
  const R = rng(52361);
  const stalk = [[100, 128, 13], [94, 112, 10], [102, 96, 8.5], [110, 82, 7.5], [106, 70, 7]];
  const HX = 106, HY = 66;
  const jawU = `<g transform="translate(${HX} ${HY}) rotate(-58)">${solid(lobe(44, 15, -1))}</g>`;
  const jawL = `<g transform="translate(${HX} ${HY}) rotate(-8)">${solid(lobe(42, 13, 1))}</g>`;
  const leaves = leaf(98, 124, 200, 34, 9) + leaf(102, 124, -20, 36, 9) + leaf(96, 110, 210, 24, 6) + leaf(104, 100, -30, 24, 6);
  const vines = taper([[92, 126, 4], [74, 122, 3], [60, 112, 2.4], [62, 100, 1.6], [70, 98, 0.8]]) + taper([[108, 126, 4], [128, 124, 3], [142, 114, 2.2], [140, 104, 1.4], [134, 102, 0.6]]);
  const maw = T(HX, HY, -33, 1)(24, -2);
  return svg(defs([[0, '#061a08'], [0.5, '#1e4a14'], [0.85, '#6a9a2a'], [1, '#d8d870']], '#e8ffa8'), [
    rect('url(#sky)'), pool('glade', 100, 70, 90, '#e0f080', 0.5),
    beam(50, -6, 70, 128, 5, 16, '#f0ffb0', 0.2), beam(150, -6, 140, 128, 4, 14, '#f0ffb0', 0.18),
    tree(R, 24, 118, 92, '#12300c'), tree(R, 178, 118, 96, '#12300c'), tree(R, 150, 110, 60, '#2a4a1a'), tree(R, 50, 108, 56, '#2a4a1a'),
    path('M-6 -6H206V14Q160 26 120 12T50 18T-6 10Z', '#0a2008'),
    stroke('M40 -6Q44 20 38 40M160 -6Q156 24 164 44', 1.2, '#0a2008'),
    ground(122, '#0e2408'), path('M-6 128Q60 122 120 127T206 124V146H-6Z', '#081a04'),
    pool('hero', 104, 80, 54, '#efffb0', 0.3),
    pool('maw', maw[0], maw[1], 18, '#d8ff60', 0.7),
    g('filter="url(#rim)"', [solid(taper(stalk) + leaves + vines), jawL, jawU]),
    circ(maw[0], maw[1], 2.4, '#f8ffc0', 'filter="url(#soft)"'),
    stroke('M118 90q2 6 1 12M126 82q2 7 0 14', 0.6, '#d8ff80', 'opacity=".6"'),
    motes(R, 36, 0, 10, 200, 120, '#efffb0'), sparkles(R, 4, 30, 10, 180, 60, '#ffffff', 1.3),
  ]);
}

/** Multicolor Plant: a walking flower creature strides out of a moonlit blue pond onto a green forest bank on root legs, vine arms swinging and leaf hands spread, its huge glowing bloom of a head lighting the water on one side and the leaves on the other. */
export function nplantm() {
  const R = rng(52362);
  const gx = 100, gy = 122;
  const body = taper([[gx, 86, 7], [gx - 2, 74, 9], [gx + 1, 60, 6], [gx, 50, 4.4]]);
  const legL = taper([[gx - 2, 84, 6.4], [gx - 12, 102, 5], [gx - 18, 120, 3.6]]) + taper([[gx - 18, 120, 3], [gx - 26, 123, 1.4]]) + taper([[gx - 18, 120, 3], [gx - 14, 124, 1.4]]) + taper([[gx - 18, 120, 3], [gx - 20, 125, 1.2]]);
  const legR = taper([[gx + 2, 84, 6.4], [gx + 14, 98, 5], [gx + 16, 114, 4], [gx + 24, 120, 3]]) + taper([[gx + 24, 120, 2.6], [gx + 32, 122, 1.2]]) + taper([[gx + 24, 120, 2.6], [gx + 26, 125, 1.2]]);
  const armL = taper([[gx - 2, 64, 4.4], [gx - 16, 70, 3.4], [gx - 26, 62, 2.4], [gx - 32, 54, 1.6]]) + leaf(gx - 32, 54, 230, 14, 4.4) + leaf(gx - 30, 56, 190, 12, 3.6);
  const armR = taper([[gx + 2, 64, 4.4], [gx + 14, 72, 3.4], [gx + 26, 70, 2.4], [gx + 34, 74, 1.6]]) + leaf(gx + 34, 74, 10, 14, 4.4) + leaf(gx + 32, 72, -30, 12, 3.6);
  const sideLeaves = leaf(gx - 1, 80, 200, 14, 4) + leaf(gx + 1, 76, -20, 14, 4);
  const BX = gx, BY = 40;
  const petal = (a) => { const Q = T(BX, BY, a, 1); return smooth([[0, 0], [8, -6.4], [17, -5.6], [21, 0], [17, 5.6], [8, 6.4]].map(([px, py]) => Q(px, py))); };
  const petals = Array.from({ length: 9 }, (_, i) => petal(i * 40 - 90)).join('');
  const sepals = [150, 30, 90].map((a) => leaf(BX, BY + 6, a, 10, 3)).join('');
  const veins = stroke(Array.from({ length: 9 }, (_, i) => { const a = (i * 40 - 90) * D2R; return `M${P(BX + Math.cos(a) * 6, BY + Math.sin(a) * 6)}L${P(BX + Math.cos(a) * 16, BY + Math.sin(a) * 16)}`; }).join(''), 0.6, '#fff0c0', 'opacity=".55"');
  return svg(defs([[0, '#061028'], [0.5, '#1a3a5a'], [0.85, '#4a7a6a'], [1, '#a8c88a']], '#e0ffd0', [lin('blueL', [[0, '#3a8ae8', 0.55], [0.5, '#3a8ae8', 0]], 1, 0), lin('greenR', [[0.5, '#6ac83a', 0], [1, '#6ac83a', 0.55]], 1, 0)]), [
    rect('url(#sky)'), rect('url(#blueL)'), rect('url(#greenR)'),
    moon(30, 24, 11, '#eaf6ff', 3), beam(170, -6, 162, 122, 4, 16, '#f0ffb0', 0.2),
    tree(R, 176, 120, 90, '#12300c'), tree(R, 140, 114, 62, '#1e4214'), pine(196, 116, 40, '#12300c'),
    ridge(R, 100, 3, 5, '#0e2440'),
    path('M-6 112H110Q120 116 112 122H-6Z', '#0e3a6a'), stroke('M6 116q10 -2 20 0M40 119q12 -2 24 0M70 115q10 -2 20 0', 0.6, '#9ad8ff', 'opacity=".7"'),
    path('M110 112Q140 108 206 110V146H-6V122H112Q120 116 110 112Z', '#0e2408'), ground(130, '#081a04'),
    `<ellipse cx="40" cy="117" rx="9" ry="1.8" fill="#0a2a10"/><ellipse cx="66" cy="120" rx="7" ry="1.4" fill="#0a2a10"/>`,
    pool('hero', BX, 60, 60, '#d8ffd0', 0.25),
    pool('bloom', BX, BY, 34, '#ffe0f0', 0.55),
    g('filter="url(#rim)"', [solid(body + legL + legR + armL + armR + sideLeaves + sepals + petals)]),
    veins, pool('core', BX, BY, 9, '#fff8c0', 0.95), circ(BX, BY, 3.6, '#fff6c0'), circ(BX, BY, 1.6, '#ffffff'),
    `<ellipse cx="${BX - 30}" cy="118" rx="16" ry="2" fill="#ffe8f0" opacity=".25" filter="url(#soft)"/>`,
    motes(R, 25, 0, 10, 100, 112, '#bfeaff'), motes(R, 25, 100, 10, 200, 118, '#e0ffa0'), sparkles(R, 4, 60, 10, 140, 40, '#ffffff', 1.2),
  ]);
}
