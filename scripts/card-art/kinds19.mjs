// Creature kinds, part 19: Walls, a Golem and Dogs, one clear rim-lit creature each.
import { svg, lin, blur, rect, path, g, circ, ridge, peaks, specks, smooth, rimFilter, rng, between, r1, moon, pine, oak, fern, grass, solid } from './kit.mjs';
import { taper } from './anatomy.mjs';
import { cloud } from './pairs1.mjs';
import { fireGrad, flames } from './pairs2.mjs';
import { SIL, pool, stroke, beam, rays, sparkles, bolt, zap, glyph, wave } from './spellkit.mjs';

const defs = (stops, rim, extra = []) => [lin('sky', stops), fireGrad(), rimFilter('rim', rim, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), ...extra];
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
const P = (x, y) => `${r1(x)} ${r1(y)}`;
/** Draws local shapes at (x, y), scaled by s, mirrored when flip. */
const place = (x, y, s, flip, inner) => `<g transform="translate(${r1(x)} ${r1(y)}) scale(${r1(flip ? -s : s)} ${r1(s)})">${inner}</g>`;
/** A glowing line: a soft wide glow under a thin bright core. */
const glowLine = (d, w, glowC, core, op = 0.55) => stroke(d, w * 3, glowC, `opacity="${op}" filter="url(#glow)"`) + stroke(d, w, core);
/** A glowing almond eye at (x, y), slanted by tilt (angry when the inner end is lower). */
const almond = (x, y, w, h, tilt, color) => `<path d="M${P(x - w, y - tilt)}Q${P(x, y - h * 1.4)} ${P(x + w, y + tilt)}Q${P(x, y + h)} ${P(x - w, y - tilt)}Z" fill="${color}"/>`;
const glowEye = (x, y, w, h, tilt, glowC, core) => circ(x, y, w * 2.2, glowC, 'opacity=".45" filter="url(#glow)"') + almond(x, y, w, h, tilt, core);

/** A tiny foot soldier facing the viewer: helmet with a brim, shoulders, kite shield on one arm and an upright spear planted on the ground, feet on y. */
const tinySoldier = (x, y, h) => {
  const u = h / 10;
  return `M${P(x - 1.3 * u, y)}v${r1(-4 * u)}h${r1(1.1 * u)}v${r1(4 * u)}ZM${P(x + 0.2 * u, y)}v${r1(-4 * u)}h${r1(1.1 * u)}v${r1(4 * u)}Z`
    + `M${P(x - 1.9 * u, y - 7 * u)}h${r1(3.8 * u)}l${r1(-0.6 * u)} ${r1(3.6 * u)}h${r1(-2.6 * u)}Z`
    + `M${P(x - 1 * u, y - 8 * u)}a${r1(u)} ${r1(u)} 0 1 0 ${r1(2 * u)} 0a${r1(u)} ${r1(u)} 0 1 0 ${r1(-2 * u)} 0Z`
    + `M${P(x - 1.3 * u, y - 8.2 * u)}Q${P(x, y - 10.6 * u)} ${P(x + 1.3 * u, y - 8.2 * u)}ZM${P(x - 1.9 * u, y - 8.4 * u)}h${r1(3.8 * u)}v${r1(0.5 * u)}h${r1(-3.8 * u)}Z`
    + `M${P(x - 3.4 * u, y - 7 * u)}h${r1(2.8 * u)}v${r1(2.6 * u)}l${r1(-1.4 * u)} ${r1(2.6 * u)}l${r1(-1.4 * u)} ${r1(-2.6 * u)}Z`
    + `M${P(x + 1.6 * u, y - 6.8 * u)}h${r1(1.2 * u)}v${r1(1 * u)}h${r1(-1.2 * u)}Z`
    + `M${P(x + 2.6 * u, y)}v${r1(-12.5 * u)}l${r1(0.4 * u)} ${r1(-1.6 * u)}l${r1(0.4 * u)} ${r1(1.6 * u)}v${r1(12.5 * u)}Z`;
};
const soldiers = (R, x0, x1, y, h) => { let d = ''; for (let x = x0; x <= x1; x += h * 0.85) d += tinySoldier(x + between(R, -1, 1), y, h * between(R, 0.9, 1.05)); return d; };

/* ------------------------------------------------------------------ dogs */

/**
 * A dog facing right, paws on y = 0, in local units (about 90 long).
 * o: leg (leg length), bulk (body depth), tuck (belly tuck-up), head [dx, dy], headSize, muzzle (length), jowl,
 * ear ('prick' | 'drop' | 'crop' | 'back'), tail ('brush' | 'sickle' | 'out' | 'thick'), open (jaw drop), legs (4 point lists overriding the stance), stride.
 */
/** Where the brisket (bb) and the top of the back sit for a leg length and body depth. */
const dogFrame = (L = 1, B = 1) => ({ bb: -21 * L, back: -21 * L - 21 * B });
const dog = (o = {}) => {
  const L = o.leg ?? 1, B = o.bulk ?? 1, tk = o.tuck ?? 1, k = o.headSize ?? 1, M = o.muzzle ?? 1, J = o.jowl ?? 0, op = o.open ?? 0;
  const { bb, back } = dogFrame(L, B), Dp = bb - back;
  const body = smooth([[-33, back + 0.35 * Dp], [-28, back + 0.03 * Dp], [-8, back + 0.1 * Dp], [10, back - 0.05 * Dp], [20, back + 0.05 * Dp], [27, back + 0.45 * Dp], [23, bb], [12, bb + 1.6], [0, bb], [-12, bb - 0.3 * Dp * tk], [-22, bb - 0.05 * Dp], [-30, bb - 0.2 * Dp], [-34, back + 0.6 * Dp]]);
  const hx = 35 + (o.head?.[0] ?? 0), hy = back - 9 + (o.head?.[1] ?? 0);
  const neck = taper([[14, back + 7, 17 * B], [(14 + hx) / 2 + 1, (back + 7 + hy) / 2 + 1, 12 * B], [hx - 1, hy + 1.5, 9 * B * k]]);
  const mx = hx + (6 + 8.5 * M) * k;
  const upper = [[hx - 5 * k, hy + 1 * k], [hx - 4 * k, hy - 3.8 * k], [hx, hy - 5.2 * k], [hx + 3.8 * k, hy - 4.6 * k], [hx + 5.8 * k, hy - 2.8 * k], [mx - 1.5 * k, hy - 1.8 * k], [mx, hy - 1 * k], [mx + 0.9 * k, hy + 0.6 * k, 0]];
  const head = op
    ? smooth([...upper, [mx - 0.6 * k, hy + 1.6 * k, 0], [hx + 5 * k, hy + 1.8 * k, 0], [mx - 1.5 * k, hy + (2.6 + op) * k, 0], [mx - 2.6 * k, hy + (3.8 + op) * k], [hx + 3.5 * k, hy + (4.2 + J) * k], [hx - 2.5 * k, hy + 4.6 * k]])
    : smooth([...upper, [mx, hy + (2.6 + J) * k], [mx - 2 * k, hy + (3.6 + J) * k], [hx + 3.5 * k, hy + (4.4 + J) * k], [hx - 2.5 * k, hy + 4.6 * k]]);
  const ear = {
    prick: `M${P(hx - 4.4 * k, hy - 3.2 * k)}L${P(hx - 4.2 * k, hy - 13 * k)}L${P(hx + 0.4 * k, hy - 4.6 * k)}Z` + `M${P(hx - 1.6 * k, hy - 4.4 * k)}L${P(hx - 0.6 * k, hy - 13.4 * k)}L${P(hx + 2.8 * k, hy - 4 * k)}Z`,
    drop: smooth([[hx - 3.8 * k, hy - 3.8 * k], [hx + 0.2 * k, hy - 4.2 * k], [hx + 1.2 * k, hy + 3 * k], [hx - 0.2 * k, hy + 8.5 * k], [hx - 3 * k, hy + 8 * k], [hx - 4.8 * k, hy + 1 * k]]),
    crop: `M${P(hx - 4 * k, hy - 2.6 * k)}L${P(hx - 4.8 * k, hy - 10.5 * k)}L${P(hx + 0.6 * k, hy - 4.4 * k)}Z`,
    soft: smooth([[hx - 4.6 * k, hy - 2.4 * k], [hx - 4.4 * k, hy - 7.4 * k], [hx - 2.2 * k, hy - 9.4 * k], [hx + 0.6 * k, hy - 9 * k], [hx + 3 * k, hy - 7.2 * k], [hx + 4.6 * k, hy - 4.8 * k, 0], [hx + 2 * k, hy - 5.4 * k], [hx + 0.4 * k, hy - 3.4 * k]]),
    fold: smooth([[hx - 4.6 * k, hy - 3 * k], [hx - 4.4 * k, hy - 8 * k], [hx - 2.4 * k, hy - 9.6 * k], [hx + 0.8 * k, hy - 8.4 * k, 0], [hx - 0.6 * k, hy - 6.8 * k], [hx + 0.8 * k, hy - 3.6 * k]]),
    back: smooth([[hx - 1.5 * k, hy - 4.4 * k], [hx - 8 * k, hy - 6.6 * k], [hx - 10.5 * k, hy - 5.4 * k, 0], [hx - 4 * k, hy - 1 * k]]),
  }[o.ear ?? 'prick'];
  const tail = {
    brush: taper([[-29, back + 4, 5], [-37, back + 9, 5.8], [-42, back + 17, 5], [-43, back + 25, 2.8], [-41, back + 30, 0.6]]),
    sickle: taper([[-29, back + 3, 3.2], [-38, back - 3, 2.4], [-42, back - 11, 1.5], [-40, back - 17, 0.5]]),
    out: taper([[-29, back + 3, 3.2], [-40, back + 1, 2.2], [-51, back - 1, 0.6]]),
    none: '',
    plume: taper([[-30, back + 3, 6], [-36, back + 8, 8.4], [-40, back + 16, 9], [-42, back + 25, 7], [-41, back + 32, 3.6], [-38, back + 36, 0.8]]),
    thick: taper([[-29, back + 4, 4.4], [-37, back + 9, 3.2], [-41, back + 18, 1.6], [-41, back + 24, 0.6]]),
  }[o.tail ?? 'sickle'];
  const sw = o.stride ?? 1;
  const front = (x0, s) => [[x0, bb - 0.35 * Dp], [x0 - 1 + s * 0.3, bb + 1], [x0 + s * 0.85, -5 * L], [x0 + s, -1.4]];
  const hind = (x0, s) => [[x0, back + 0.4 * Dp], [x0 + 7 + s * 0.4, bb + 2], [x0 - 4 + s * 0.75, -9 * L], [x0 - 3 + s, -1.4]];
  const legs = o.legs ?? [front(18, 4 * sw), front(12, -3 * sw), hind(-24, -2.5 * sw), hind(-15, 3 * sw)];
  const W = [5.8 * B, 5.8 * B, 7 * B, 7 * B];
  const legD = legs.map((pts, i) => {
    const m = i < 2 ? [1.7, 1.0, 0.62, 0.55] : [2.0, 1.15, 0.6, 0.52], q = pts[pts.length - 1];
    const paw = pts.raise ? `M${P(q[0] - 2.6, q[1])}a2.8 2.2 0 1 0 5.6 0a2.8 2.2 0 1 0 -5.6 0Z` : `M${P(q[0] - 2.6, 1.2)}Q${P(q[0] - 2.4, -2.2)} ${P(q[0] + 0.8, -2.4)}Q${P(q[0] + 3.6, -2.2)} ${P(q[0] + 3.8, 1.2)}Z`;
    return taper(pts.map(([x, y], j) => [x, y, W[i] * m[j]])) + paw;
  }).join('');
  const t = 0.74, nx0 = 15 + (hx - 16) * t, ny0 = back + 6 + (hy - 4.5 - back) * t;
  const ruff = o.ruff ? smooth([[hx - 4, hy + 1], [hx - 1, hy + 6], [hx + 1, hy + 12], [24, back + 0.55 * Dp, 0], [20, back + 0.62 * Dp], [16, back + 0.3 * Dp]]) : '';
  const shag = o.shaggy ? [
    tufts([-31, back + 1.5], [14, back - 1.5], 15, -3.4, -1.8, 3), tufts([hx - 5, hy + 1], [14, back - 1], 6, -3, -2, 3),
    tufts([-13, bb - 3], [20, bb + 1.5], 12, -2.4, 2.8, 3), tufts([-34, back + 0.45 * Dp], [-29, bb + 2], 6, -3.2, 2, 3),
    tufts([25, back + 0.4 * Dp], [20, bb + 2], 6, 1.4, 2.8, 3), tufts([hx - 2, hy + 4], [26, back + 0.4 * Dp], 5, 2, 2.4, 3),
    tufts([-41, back + 10], [-46, back + 30], 7, -3, 1.4, 3), tufts([-45, back + 30], [-40, back + 37], 3, -1.6, 2.6, 2.6), tufts([-37, back + 18], [-37, back + 32], 4, 2.6, 1.2, 2.6),
    tufts([-27, bb + 2], [-31, -8], 4, -2.6, 1, 2.6), tufts([11, bb + 1], [11, bb + 10], 4, -2.4, 0.8, 2.4),
  ].join('') : '';
  return { d: body + neck + head + ear + tail + legD + ruff + shag, hx, hy, back, bb, k, eye: [hx + 2.6 * k, hy - 1.8 * k], nose: [mx + 0.4 * k, hy - 0.2 * k], mouth: [hx + 5 * k, hy + 1.8 * k], mx, collar: [nx0, ny0], neckW: 11 * B };
};
/** A row of n ragged fur tufts along a to b, each a small spike pointing (tx, ty) away from the line, base width w. */
const tufts = (a, b, n, tx, ty, w) => Array.from({ length: n }, (_, i) => { const t = (i + 0.5) / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = ((b[0] - a[0]) / L) * w / 2, uy = ((b[1] - a[1]) / L) * w / 2, f = 0.55 + 0.9 * ((i * 37) % 11) / 11; return `M${P(x - ux, y - uy)}L${P(x + tx * f, y + ty * f)}L${P(x + ux, y + uy)}Z`; }).join('');
/** A collar across the neck at c, angled to the neck; spikes optional. */
const collar = (c, w, deg, color, spikes = 0) => {
  const a = (deg * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a), h = w / 2 + 0.6;
  let d = stroke(`M${P(c[0] - ca * h, c[1] - sa * h)}L${P(c[0] + ca * h, c[1] + sa * h)}`, 2.2, color);
  for (let i = 0; i < spikes; i++) { const f = -0.8 + (1.6 * i) / Math.max(1, spikes - 1), px = c[0] + ca * h * f, py = c[1] + sa * h * f; d += path(`M${P(px - sa * 1.4 - ca * 0.9, py + ca * 1.4 - sa * 0.9)}l${r1(ca * 1.8)} ${r1(sa * 1.8)}l${r1(-sa * 2.6 * -1 + ca * -0.9)} ${r1(ca * -2.6 + sa * -0.9)}Z`, color); }
  return d;
};

/** A woolly sheep facing left or right, standing at (x, y), muted for the middle distance. */
const sheep = (x, y, s, dir, wool, face) => {
  const puffs = [[-6, -9, 4], [-2, -11, 4.4], [3, -11, 4.4], [7, -9, 4], [-6, -6, 3.6], [6, -6, 3.6], [0, -7, 5]].map(([a, b, r]) => `M${P(x + a * s - r * s, y + b * s)}a${r1(r * s)} ${r1(r * s)} 0 1 0 ${r1(2 * r * s)} 0a${r1(r * s)} ${r1(r * s)} 0 1 0 ${r1(-2 * r * s)} 0Z`).join('');
  const legs = [-6, -3, 3, 6].map((a) => `M${P(x + a * s - 0.6 * s, y - 4 * s)}h${r1(1.2 * s)}v${r1(4 * s)}h${r1(-1.2 * s)}Z`).join('');
  const head = smooth([[x + dir * 9 * s, y - 12 * s], [x + dir * 13 * s, y - 11 * s], [x + dir * 14 * s, y - 8 * s], [x + dir * 11 * s, y - 7 * s], [x + dir * 8.5 * s, y - 9 * s]]);
  return path(legs, face) + path(puffs, wool) + path(head, face);
};

/** White Dog: a sturdy sheepdog in side profile with soft folded-down ears, a rounded muzzle, a fluffy chest ruff and a bushy low tail stands calmly in front of its flock on a golden hillside at dawn, a chapel on the far ridge. */
export function ndogw() {
  const R = rng(19101);
  const { bb, back } = dogFrame(1.0, 1.0);
  const legs = [
    [[13, bb - 7], [13, bb + 3], [13.5, -5], [14, -1.4]],
    [[19, bb - 7], [19, bb + 3], [19.5, -5], [20, -1.4]],
    [[-24, back + 8], [-16, bb + 2], [-26, -9], [-25, -1.4]],
    [[-15, back + 8], [-7, bb + 2], [-17, -9], [-16, -1.4]],
  ];
  const D = dog({ ear: 'drop', tail: 'none', bulk: 1.0, leg: 1.0, tuck: 0.8, muzzle: 0.62, headSize: 1.2, jowl: 0.9, head: [0, -1], legs, ruff: true });
  const X = 64, Y = 124, S = 1.2;
  const L = (p) => [X + p[0] * S, Y + p[1] * S];
  const dot = (x, y, r) => `M${P(x - r, y)}a${r1(r)} ${r1(r)} 0 1 0 ${r1(2 * r)} 0a${r1(r)} ${r1(r)} 0 1 0 ${r1(-2 * r)} 0Z`;
  const tail = taper([[-30, back + 4, 5.6], [-37, back + 10, 7.2], [-40, back + 19, 7.8], [-41, back + 28, 6.4], [-43, back + 35, 3], [-47, back + 37, 0.8]]);
  const ruffPuffs = [[25, back + 6, 3.4], [27, back + 11, 3.6], [26.5, back + 16, 3.4], [24, back + 20, 3], [21, bb + 1, 2.6]].map(([x, y, r]) => dot(x, y, r)).join('');
  return svg(defs([[0, '#e89a50'], [0.5, '#f8dc9c'], [1, '#f0e8c0']], '#fff2c8'), [
    rect('url(#sky)'), pool('sun', 150, 74, 60, '#fff6d8', 0.95), rays(150, 74, 16, 80, 18, '#fff4d0', 1, 0.35),
    ridge(R, 88, 3, 4, '#d8b070'), path('M160 88V74h10v14Z M157 75l8 -7 8 7Z M164 68v-8h2v8Z M161 62h8v1.4h-8Z', '#a07848'), path('M163.6 78h2.8v5h-2.8Z', '#fff0b0'),
    ridge(R, 100, 2.5, 4, '#c8a058'),
    sheep(146, 106, 0.85, -1, '#f0e2c4', '#6a5030'), sheep(164, 103, 0.75, 1, '#ecdcc0', '#6a5030'), sheep(182, 107, 0.9, -1, '#f4e6c8', '#6a5030'), sheep(196, 103, 0.75, 1, '#f0e2c4', '#6a5030'), sheep(170, 112, 1.0, -1, '#f6eacc', '#5a4028'),
    ridge(R, 114, 2, 3, '#a8803e'),
    g('filter="url(#rim)"', [place(X, Y, S, false, solid(D.d + tail + ruffPuffs)), ground(Y, SIL), grass(R, Y - 1, Y + 1, 40, SIL, 2, 6)]),
    stroke(`M${P(...L([D.hx - 3.8 * D.k, D.hy - 3.6 * D.k]))}Q${P(...L([D.hx + 1.4 * D.k, D.hy + 2 * D.k]))} ${P(...L([D.hx - 0.4 * D.k, D.hy + 8.4 * D.k]))}`, 0.6, '#fff2c8', 'opacity=".55"'),
    circ(...L(D.eye), 1.1, '#ffd860'),
    specks(R, 16, 20, 14, 180, 100, '#fff4d0', 0.3, 0.9, 0.6),
  ]);
}

/** Black Dog: a hulking guard mastiff with cropped ears, heavy jowls and an iron collar bares its fangs at a crypt gate under a violet moon, its chain running back to the gatepost. */
export function ndogb() {
  const R = rng(19102);
  const D = dog({ ear: 'crop', tail: 'thick', bulk: 1.3, leg: 0.9, tuck: 0.3, muzzle: 0.42, headSize: 1.55, jowl: 1.6, head: [-1, 5], stride: 0.8 });
  const X = 106, Y = 124, S = 1.12;
  const L = (p) => [X + p[0] * S, Y + p[1] * S];
  const c = L(D.collar), m = L(D.mouth), n = L(D.nose), k = D.k * S;
  const gate = 'M2 124V40h12v84Z M0 40h16l-8 -8Z M184 124V44h12v80Z M182 44h16l-8 -8Z' + Array.from({ length: 5 }, (_, i) => `M${17 + i * 6} 124V${54 + Math.abs(i - 2) * 4}l1.2 -4 1.2 4V124Z`).join('') + 'M14 64h32v2.4H14Z M14 100h32v2.4H14Z';
  return svg(defs([[0, '#0a0614'], [0.55, '#2e1850'], [1, '#6a4a8a']], '#d8b8ff'), [
    rect('url(#sky)'), moon(150, 30, 13, '#e8dcff'), pool('moonP', 150, 30, 50, '#b890ff', 0.45),
    path(cloud(60, 30, 14) + cloud(110, 22, 10), '#4a3470', 'opacity=".6" filter="url(#smoke)"'),
    ...[[60, 104, 6], [132, 104, 7], [166, 108, 6]].map(([x, y, w]) => path(`M${x - w} ${y + 14}V${y}Q${x} ${y - w * 1.4} ${x + w} ${y}V${y + 14}Z`, '#3a2858')),
    path('M136 98h-3v-6h-3v-3h3v-4h3v4h3v3h-3Z', '#3a2858'),
    g('filter="url(#rim)"', [path(gate, SIL), place(X, Y, S, false, solid(D.d)), ground(Y, SIL)]),
    stroke(`M${P(c[0] - 2, c[1] + 3)}Q${P(c[0] - 14, 136)} ${P(c[0] - 40, 124)}T14 112`, 1.4, '#6a5a80', 'stroke-dasharray="2.2 1.2"'),
    collar(c, 11 * 1.5 * S, 38, '#a898c8', 5),
    place(X, Y, S, false, (() => { const hx = D.hx, hy = D.hy, kk = D.k, mx = D.mx; return stroke(`M${P(hx + 3 * kk, hy + 2.6 * kk)}Q${P(hx + 6 * kk, hy + 1.6 * kk)} ${P(mx - 0.4 * kk, hy + 1.6 * kk)}`, 1.1 * kk, '#6a0a20') + path(`M${P(mx - 1.4 * kk, hy + 1.2 * kk)}l${r1(0.5 * kk)} ${r1(1.8 * kk)}l${r1(0.5 * kk)} ${r1(-1.8 * kk)}ZM${P(mx - 3.2 * kk, hy + 1.4 * kk)}l${r1(0.4 * kk)} ${r1(1.1 * kk)}l${r1(0.4 * kk)} ${r1(-1.1 * kk)}ZM${P(mx - 2.4 * kk, hy + 2.4 * kk)}l${r1(0.45 * kk)} ${r1(-1.5 * kk)}l${r1(0.45 * kk)} ${r1(1.5 * kk)}ZM${P(hx + 6 * kk, hy + 1.6 * kk)}l${r1(0.35 * kk)} ${r1(0.9 * kk)}l${r1(0.35 * kk)} ${r1(-0.9 * kk)}Z`, '#f0e8f8') + stroke(`M${P(hx + 6 * kk, hy - 3.4 * kk)}q1.5 1 3 0M${P(hx + 6.5 * kk, hy - 2.2 * kk)}q1.5 1 3 0`, 0.5, '#4a3a68'); })()),

    circ(...L(D.eye), 1.3, '#c070ff', 'filter="url(#soft)"'), circ(...L(D.eye), 0.8, '#f0d8ff'),
    path('M-6 126Q40 118 90 126T206 120V146H-6Z', '#8a70b8', 'opacity=".35" filter="url(#smoke)"'),
    specks(R, 18, 20, 10, 180, 110, '#d8b8ff', 0.3, 0.9, 0.6),
  ]);
}

/** Red Dog: a war hound in a studded leather harness and collar leaps at full stretch across a burning battlefield, ears pinned back and jaws open, torn banners and fire behind it. */
export function ndogr() {
  const R = rng(19103);
  const L1 = 1;
  const { bb, back } = dogFrame(L1, 1.05);
  const legs = [
    [[16, bb - 7], [25, bb + 1], [35, -7], [41, -5]],
    [[20, bb - 7], [29, bb - 1], [39, -11], [45, -10]],
    [[-24, back + 8], [-33, bb + 3], [-46, -5], [-52, -3]],
    [[-16, back + 8], [-25, bb + 5], [-37, -2], [-42, -1]],
  ];
  legs.forEach((l) => { l.raise = true; });
  const D = dog({ ear: 'back', tail: 'out', bulk: 1.05, leg: L1, tuck: 1.3, muzzle: 0.9, headSize: 1.25, open: 2.8, head: [5, 6], legs });
  const X = 100, Y = 112, S = 1.05, ROT = -7;
  const L = (p) => [X + p[0] * S, Y + p[1] * S];
  const c = L(D.collar), m = L(D.mouth), n = L(D.nose), k = D.k * S;
  const plate = smooth([[-26, back - 1], [-10, back - 1.4], [8, back - 2.4], [17, back - 1], [16, back + 9], [-6, back + 11], [-26, back + 9]]);
  const spikes = '';
  return svg(defs([[0, '#1a0604'], [0.5, '#7a1e0c'], [1, '#f08a2a']], '#ffb070'), [
    rect('url(#sky)'), pool('blaze', 100, 112, 90, '#ff7a20', 0.6),
    peaks(R, 92, 10, 30, 4, '#5a1a0c'),
    path(cloud(40, 40, 18) + cloud(150, 30, 20) + cloud(100, 54, 14), '#3a0e08', 'opacity=".6" filter="url(#smoke)"'),
    path(flames(R, 16, -6, 206, 112, 14, 34, 6, 12), 'url(#fire)', 'opacity=".95"'),
    g('opacity=".85"', [path('M22 112V58l2 -2v56Z M24 58l14 4l-4 5l6 5l-16 -2Z', '#2a0806'), path('M176 112l-8 -50l2 -1l8 51Z M170 62l13 -6l-1 7l6 3l-15 3Z', '#2a0806')]),
    g('filter="url(#rim)"', [`<g transform="rotate(${ROT} ${X} ${Y - 30})">` + place(X, Y, S, false, solid(D.d + plate + spikes)) + '</g>', ground(Y + 6, SIL)]),
    `<g transform="rotate(${ROT} ${X} ${Y - 30})">` + collar(c, 11 * 1.05 * S, 70, '#9a6a40', 4)
    + stroke(`M${P(...L([-26, back + 8]))}Q${P(...L([-6, back + 12]))} ${P(...L([16, back + 8]))}`, 0.9, '#c8703a', 'opacity=".8"') + path([-22, -16, -10, -4, 2, 8, 13].map((x) => { const [px, py] = L([x, back + 2.5]); return `M${P(px - 0.8, py)}a0.8 0.8 0 1 0 1.6 0a0.8 0.8 0 1 0 -1.6 0Z`; }).join(''), '#e8a060')
    + path(`M${P(n[0] - 0.6 * k, n[1] + 1.4 * k)}L${P(m[0], m[1])}L${P(n[0] - 2.2 * k, n[1] + 3.6 * k)}Z`, '#6a0a08')
    + path(`M${P(n[0] - 1.4 * k, n[1] + 1.2 * k)}l${r1(0.5 * k)} ${r1(1.2 * k)}l${r1(0.5 * k)} ${r1(-1.3 * k)}Z M${P(n[0] - 2.6 * k, n[1] + 3.6 * k)}l${r1(0.5 * k)} ${r1(-1.3 * k)}l${r1(0.5 * k)} ${r1(1.2 * k)}Z`, '#fff0e0')
    + circ(...L(D.eye), 1.1, '#ffd040') + '</g>',
    path(cloud(20, 120, 12) + cloud(40, 124, 8), '#c8704a', 'opacity=".5" filter="url(#smoke)"'),
    specks(R, 30, 10, 10, 190, 110, '#ffc060', 0.4, 1.2, 0.85),
  ]);
}

/** Green Dog: a lean hunting hound with long drop ears freezes on point in a sunlit forest glade, one foreleg folded, nose and tail in a straight line toward a bird bursting out of the ferns. */
export function ndogg() {
  const R = rng(19104);
  const { bb, back } = dogFrame(1.05, 0.9);
  const legs = [
    [[13, bb - 7], [17, bb + 2], [24, bb + 9], [21, bb + 14]],
    [[20, bb - 7], [20, bb + 4], [22, -5], [23, -1.4]],
    [[-24, back + 8], [-15, bb + 2], [-30, -10], [-28, -1.4]],
    [[-15, back + 8], [-6, bb + 2], [-19, -10], [-17, -1.4]],
  ];
  legs[0].raise = true;
  const D = dog({ ear: 'drop', tail: 'out', bulk: 0.9, leg: 1.05, tuck: 1.4, muzzle: 1.25, headSize: 1.1, head: [6, 9], legs });
  const X = 84, Y = 124, S = 1.14;
  const L = (p) => [X + p[0] * S, Y + p[1] * S];
  const bird = (x, y, s) => smooth([[x - 6 * s, y + 1 * s], [x - 1 * s, y - 2 * s], [x + 4 * s, y - 2 * s], [x + 7 * s, y - 4 * s], [x + 6.4 * s, y - 1 * s], [x + 3 * s, y + 2 * s], [x - 4 * s, y + 3 * s]])
    + smooth([[x - 1 * s, y - 1 * s], [x - 6 * s, y - 12 * s], [x - 1 * s, y - 9 * s], [x + 3 * s, y - 13 * s], [x + 3 * s, y - 1 * s]]) + `M${P(x - 6 * s, y + 1 * s)}L${P(x - 13 * s, y + 3 * s)}L${P(x - 5 * s, y + 3 * s)}Z`;
  return svg(defs([[0, '#0e2a14'], [0.5, '#3a7a34'], [1, '#d8e08a']], '#f4ffc0', [lin('shaft', [[0, '#fff8c0', 0.55], [1, '#fff8c0', 0]])]), [
    rect('url(#sky)'),
    g('opacity=".5"', [pine(10, 116, 70, '#1a4018'), pine(34, 110, 50, '#1a4018'), pine(196, 116, 74, '#1a4018'), oak(R, 64, 112, 50, '#1e4a1c')]),
    path('M110 -2h16l36 148h-22Z', 'url(#shaft)'), path('M60 -2h8l20 148h-12Z', 'url(#shaft)', 'opacity=".6"'),
    pool('glade', 150, 100, 50, '#f4ff9a', 0.55),
    g('filter="url(#rim)"', [place(X, Y, S, false, solid(D.d)), path(bird(162, 60, 1.6), SIL), fern(150, 128, 30, -1.4, 0.05, SIL, 10), fern(176, 128, 36, -1.9, -0.04, SIL, 10), fern(196, 128, 26, -1.6, 0.03, SIL, 9), fern(4, 128, 30, -1.3, 0.04, SIL, 10), ground(Y, SIL), grass(R, Y - 1, Y + 1, 40, SIL, 2, 7)]),
    stroke(`M${P(...L([D.hx - 3.8, D.hy - 3.6]))}Q${P(...L([D.hx + 1.4, D.hy + 2]))} ${P(...L([D.hx - 0.4, D.hy + 8.4]))}`, 0.6, '#f4ffc0', 'opacity=".55"'),
    circ(...L(D.eye), 1, '#ffe060'),
    ...[[150, 70], [140, 80], [158, 82], [170, 74]].map(([x, y]) => path(`M${x} ${y}q2 -1 3 1q-2 1 -3 -1Z`, '#4a3a1a', 'opacity=".8"')),
    sparkles(R, 8, 120, 40, 190, 110, '#fffad0', 1.6),
    specks(R, 20, 20, 20, 190, 110, '#f4ffc0', 0.3, 1, 0.7),
  ]);
}

/* ------------------------------------------------------------------ walls */

const kite = (x, top, w, h) => `M${P(x - w / 2, top + 3)}Q${P(x, top - 3)} ${P(x + w / 2, top + 3)}V${r1(top + h * 0.48)}Q${P(x + w / 2, top + h * 0.78)} ${P(x, top + h)}Q${P(x - w / 2, top + h * 0.78)} ${P(x - w / 2, top + h * 0.48)}Z`;
/** One kite shield drawn dark with a gold rim, an inner rim line and a round boss. */
const kiteShield = (x, top, w, h, boss = true) => path(kite(x, top, w, h), SIL) + path(kite(x, top, w, h), 'none', 'stroke="#ffd870" stroke-width="1.6"') + path(kite(x, top + 3, w - 6, h - 6), 'none', 'stroke="#a07a30" stroke-width=".7"')
  + (boss ? circ(x, top + h * 0.36, 4, '#2a2418', 'stroke="#ffd870" stroke-width="1"') + circ(x - 1, top + h * 0.36 - 1, 1.2, '#fff4c0') : '');

/** White Wall: a living shield wall of overlapping gold-rimmed kite shields with round bosses stands across a golden plain in blazing sunlight and a stern face with burning eyes in its great central shield, tiny soldiers at its foot. */
export function nwallw() {
  const R = rng(19201);
  const row = [[-6, 54], [194, 54], [14, 50], [174, 50], [34, 46], [154, 46], [54, 42], [134, 42], [74, 38], [116, 38]];
  const H = (top) => 126 - top;
  return svg(defs([[0, '#e8a040'], [0.5, '#fbe2a0'], [1, '#fff4d8']], '#fff8d0'), [
    rect('url(#sky)'), pool('sun', 100, 40, 90, '#fffbe8', 0.95), rays(100, 40, 20, 120, 24, '#fff4c8', 1.4, 0.45),
    ridge(R, 104, 2, 4, '#d8b070'),
    ...[30, 60, 100, 140, 170].map((x) => beam(x, 60, x + (x - 100) * 0.3, -10, 4, 18, '#fffbe0', 0.35)),
    g('filter="url(#rim)"', [path(row.map(([x, t]) => kite(x, t, 28, H(t))).join('') + kite(100, 18, 46, 110), SIL)]),
    ...row.map(([x, t]) => kiteShield(x, t, 28, H(t))), kiteShield(100, 18, 46, 110, false),
    circ(100, 92, 12, '#ffd040', 'opacity=".45" filter="url(#glow)"'), circ(100, 92, 5, '#fff4c0'), rays(100, 92, 7, 13, 12, '#ffe080', 1.2, 0.9),
    glowEye(91, 60, 4.2, 2.2, -1.2, '#ffd040', '#fffbe0'), glowEye(109, 60, 4.2, 2.2, 1.2, '#ffd040', '#fffbe0'),
    stroke('M86 52L96 56M114 52L104 56', 1.4, SIL),
    path('M-6 126H206V146H-6Z', '#a88040'), grass(R, 125, 128, 50, '#7a5a28', 2, 5),
    g('filter="url(#rim)"', [path(soldiers(R, 18, 56, 137, 12) + soldiers(R, 146, 184, 137, 12), SIL)]),
    sparkles(R, 10, 10, 10, 190, 60, '#fffbe0', 1.8),
    specks(R, 20, 10, 10, 190, 110, '#fff4d0', 0.3, 1, 0.7),
  ]);
}

/** Blue Wall: a great wall of pale, see-through crystal ice rises across a frozen bay under a storm, frost light running through its facets and two cold blue eyes glaring out of its central crystal as waves break white at its base. */
export function nwallu() {
  const R = rng(19202);
  const crystals = [[-2, 60, 18], [14, 48, 16], [30, 64, 18], [46, 44, 16], [62, 56, 16], [78, 34, 18], [100, 14, 30], [122, 36, 18], [138, 54, 16], [154, 42, 16], [170, 62, 18], [186, 46, 16], [202, 58, 18]];
  const lean = (x) => (x - 100) * 0.14;
  const shard = ([x, top, w]) => `M${P(x - w / 2, 126)}L${P(x - w / 2 + 1 + lean(x) * 0.6, top + w * 0.7)}L${P(x - w * 0.08 + lean(x), top)}L${P(x + w / 2 - 0.5 + lean(x) * 0.6, top + w * 0.9)}L${P(x + w / 2, 126)}Z`;
  const front = [[8, 92, 14], [34, 100, 12], [58, 88, 14], [146, 90, 14], [170, 100, 12], [194, 90, 14], [82, 102, 10], [120, 104, 10]];
  const tilt = ([x, top, w], i) => { const a = (i % 2 ? 1 : -1) * 7 + (x - 100) * 0.06, tx = x + a; return `M${P(x - w / 2, 130)}L${P(tx - w / 2 + 1, top + w * 0.6)}L${P(tx, top)}L${P(tx + w / 2 - 1, top + w * 0.8)}L${P(x + w / 2, 130)}Z`; };
  const facets = crystals.map(([x, top, w]) => `M${P(x - w * 0.08 + lean(x), top)}L${P(x + w * 0.12, 126)}M${P(x - w * 0.08 + lean(x), top)}L${P(x - w * 0.3 + lean(x) * 0.5, top + 30)}`).join('');
  const right = ([x, top, w]) => `M${P(x - w * 0.08 + lean(x), top)}L${P(x + w / 2 - 0.5 + lean(x) * 0.6, top + w * 0.9)}L${P(x + w / 2, 126)}L${P(x + w * 0.12, 126)}Z`;
  const main = crystals[6];
  return svg(defs([[0, '#04102a'], [0.5, '#123a6a'], [1, '#3a78a8']], '#c8f0ff', [lin('ice', [[0, '#f4fdff', 0.95], [0.35, '#b4e4f8', 0.85], [1, '#4a8ac0', 0.8]]), lin('iceC', [[0, '#ffffff'], [0.5, '#d4f4ff'], [1, '#7ac8f0']])]), [
    rect('url(#sky)'), pool('aur', 100, 30, 100, '#5ae0ff', 0.35),
    path(cloud(30, 20, 20) + cloud(90, 10, 22) + cloud(170, 18, 20), '#0a1a3a', 'opacity=".7" filter="url(#smoke)"'),
    zap(bolt(40, 4, 52, 40, 192, 6, 5), 1.0, '#8ac8ff', '#f4faff'),
    path(crystals.filter((c) => c !== main).map(shard).join(''), 'url(#ice)'),
    path(crystals.filter((c) => c !== main).map(right).join(''), '#1e5a90', 'opacity=".45"'),
    pool('core', 100, 60, 46, '#9af0ff', 0.7),
    path(shard(main), 'url(#iceC)'), path(right(main), '#5ab0e0', 'opacity=".4"'),
    stroke(facets, 0.7, '#ffffff', 'opacity=".7"'),
    stroke(crystals.map(([x, top, w]) => `M${P(x - w / 2 + 1 + lean(x) * 0.6, top + w * 0.7)}L${P(x - w * 0.08 + lean(x), top)}`).join(''), 1.2, '#ffffff', 'opacity=".95"'),
    path(crystals.map(shard).join(''), 'none', 'stroke="#0e3a6a" stroke-width=".6" opacity=".7"'),
    path(front.map(tilt).join(''), 'url(#ice)', 'stroke="#0e3a6a" stroke-width=".6"'), stroke(front.map((c, i) => { const [x, top, w] = c, tx = x + (i % 2 ? 1 : -1) * 7 + (x - 100) * 0.06; return `M${P(tx, top)}L${P(x - 1, 126)}`; }).join(''), 0.8, '#ffffff', 'opacity=".75"'),
    path('M84 50L98 56L95 61L84 57Z M116 50L102 56L105 61L116 57Z', '#0a2a6a'), circ(92, 56, 5, '#00c8ff', 'opacity=".8" filter="url(#glow)"'), circ(108, 56, 5, '#00c8ff', 'opacity=".8" filter="url(#glow)"'),
    almond(92, 56, 3.4, 1.6, -1, '#40e8ff'), almond(108, 56, 3.4, 1.6, 1, '#40e8ff'), circ(92, 55.6, 1, '#ffffff'), circ(108, 55.6, 1, '#ffffff'),
    stroke('M88 74L94 71L100 75L106 71L112 74', 1.4, '#0a2a6a'),
    path('M-6 122Q30 116 60 122T120 120T206 118V146H-6Z', '#1a4a7a'),
    wave(-6, 60, 126, 12, '#e8f8ff') + wave(60, 140, 124, 10, '#d0f0ff') + wave(130, 206, 126, 12, '#e8f8ff'),
    path('M-6 132Q50 126 100 132T206 130V146H-6Z', '#0e2e58'),
    specks(R, 40, 6, 6, 194, 130, '#f0faff', 0.3, 1.1, 0.85),
  ]);
}

/** Black Wall: a rampart of piled bones and grinning skulls blocks a moonlit swamp, ribs curling up along its crest and a giant skull at its centre with violet fire in its eye sockets. */
export function nwallb() {
  const R = rng(19203);
  let top = 'M-6 140V70';
  for (let x = 4; x <= 206; x += 10) top += `Q${x - 5} ${r1(62 + between(R, -4, 4))} ${x} ${r1(68 + between(R, -3, 3))}`;
  top += 'V140Z';
  const ribs = [10, 28, 46, 150, 168, 186].map((x, i) => { const d = i < 3 ? 1 : -1; return taper([[x, 70, 3.4], [x + d * 4, 50, 2.6], [x + d * 12, 38, 1.6], [x + d * 18, 40, 0.5]]); }).join('');
  const big = smooth([[72, 70], [70, 46], [80, 28], [100, 22], [120, 28], [130, 46], [128, 70], [123, 77], [118, 80, 0], [118, 96], [82, 96], [82, 80, 0], [77, 77]]);
  const smallSk = [[18, 88], [44, 84], [30, 108], [60, 112], [150, 86], [176, 92], [140, 112], [168, 114], [192, 110], [8, 118]];
  return svg(defs([[0, '#080414'], [0.55, '#2a1448'], [1, '#5a3a78']], '#d8c0ff'), [
    rect('url(#sky)'), moon(100, 26, 18, '#ece0ff', 4), pool('mp', 100, 26, 70, '#a070ff', 0.45),
    g('opacity=".6"', [path('M20 70V30l-6 -8M20 40l8 -8M180 70V36l6 -10M180 48l-8 -6', 'none', 'stroke="#2a1844" stroke-width="3"')]),
    g('filter="url(#rim)"', [path(top + ribs + big, SIL)]),
    stroke(Array.from({ length: 16 }, () => { const x = between(R, 0, 200), y = between(R, 78, 130), a = between(R, -0.4, 0.4), l = between(R, 10, 18); if (x > 76 && x < 124 && y < 100) return ''; return `M${P(x, y)}l${r1(l * Math.cos(a))} ${r1(l * Math.sin(a))}`; }).join(''), 1.4, '#3a2a50'),
    ...smallSk.map(([x, y]) => path(smooth([[x - 6, y + 1], [x - 6, y - 5], [x, y - 8], [x + 6, y - 5], [x + 6, y + 1], [x + 3.4, y + 3.4], [x + 3, y + 6], [x - 3, y + 6], [x - 3.4, y + 3.4]]), '#3a2c52')),
    ...smallSk.map(([x, y]) => path(`M${x - 4.4} ${y}a2 2 0 1 0 3.6 0a2 2 0 1 0 -3.6 0ZM${x + 0.8} ${y}a2 2 0 1 0 3.6 0a2 2 0 1 0 -3.6 0ZM${x - 0.8} ${y + 3.6}l0.8 -1.8l0.8 1.8Z`, '#0e0618') + circ(x - 2.6, y, 0.8, '#b070ff') + circ(x + 2.6, y, 0.8, '#b070ff')),
    stroke('M100 24l-3 8l4 5l-2 6', 0.9, '#3a2c52'),
    circ(88, 58, 9, '#b070ff', 'opacity=".55" filter="url(#glow)"'), circ(112, 58, 9, '#b070ff', 'opacity=".55" filter="url(#glow)"'),
    path('M80 58Q82 50 90 51Q96 54 95 60Q92 66 86 65Q80 63 80 58Z M120 58Q118 50 110 51Q104 54 105 60Q108 66 114 65Q120 63 120 58Z', '#2a0a48'),
    circ(88, 58.6, 2.6, '#e0b0ff'), circ(112, 58.6, 2.6, '#e0b0ff'),
    path('M100 66l-4 8h8Z', '#2a0a48'),
    path(Array.from({ length: 8 }, (_, i) => `M${85 + i * 4} 84h3v6q-1.5 1 -3 0Z`).join(''), '#c8b8dc'),
    stroke('M84 84H117M84 90.4H117', 0.6, '#2a0a48'),
    path('M-6 122Q40 114 100 122T206 118V146H-6Z', '#1a2a2a'), path('M-6 120Q50 112 100 120T206 116', 'none', 'stroke="#a080d0" stroke-width="6" opacity=".35" filter="url(#smoke)"'),
    ...[[30, 130], [160, 132]].map(([x, y]) => stroke(`M${x} ${y}q-2 -10 1 -16M${x + 3} ${y}q1 -8 -1 -13M${x + 6} ${y}q2 -9 4 -12`, 1, '#0e1414')),
    specks(R, 26, 10, 10, 190, 120, '#d8c0ff', 0.3, 1, 0.75),
  ]);
}

/** Red Wall: a wall of black volcanic rock crowned with roaring flames splits a burning valley, lava glowing in its cracks and a molten face with blazing eyes and a jagged mouth at its heart. */
export function nwallr() {
  const R = rng(19204);
  let top = 'M-6 140V62';
  for (let x = 6; x <= 206; x += 12) top += `L${x - 6} ${r1(50 + between(R, -6, 4))}L${x} ${r1(60 + between(R, -3, 3))}`;
  top += 'V140Z';
  const brow = 'M74 64L84 44L100 36L116 44L126 64Z';
  const cracks = Array.from({ length: 9 }, (_, i) => { const x = 12 + i * 22 + between(R, -4, 4); if (x > 70 && x < 130) return ''; return `M${x} ${r1(58 + between(R, 0, 6))}l${r1(between(R, -5, 5))} 14l${r1(between(R, -4, 4))} 12l${r1(between(R, -6, 6))} 18l${r1(between(R, -4, 4))} 20`; }).join('') + 'M74 78L66 96L72 112M126 78L134 96L128 112M100 104V122';
  return svg(defs([[0, '#1a0402'], [0.5, '#6a1208'], [1, '#e86a1e']], '#ffb070'), [
    rect('url(#sky)'), pool('heat', 100, 60, 110, '#ff6a1a', 0.55),
    path(cloud(30, 22, 18) + cloud(160, 16, 22) + cloud(100, 8, 16), '#2a0806', 'opacity=".7" filter="url(#smoke)"'),
    path(flames(R, 22, -6, 206, 64, 18, 40, 8, 16), 'url(#fire)', 'opacity=".95"'),
    path(flames(R, 6, 80, 120, 46, 26, 44, 10, 16), 'url(#fire)'),
    g('filter="url(#rim)"', [path(top + brow, SIL)]),
    glowLine(cracks, 1.0, '#ff6a1a', '#ffd080', 0.65),
    glowEye(88, 66, 6, 2.6, -2.2, '#ff6a1a', '#ffe8a0'), glowEye(112, 66, 6, 2.6, 2.2, '#ff6a1a', '#ffe8a0'),
    circ(100, 90, 16, '#ff5a10', 'opacity=".5" filter="url(#glow)"'),
    path('M84 84Q100 76 116 84Q117 100 100 106Q83 100 84 84Z', '#ff9a30'), path('M89 87Q100 82 111 87Q110 99 100 102Q90 99 89 87Z', '#fff0a0'), path('M86 82l3 8l3 -7l3 8l3 -9l2 0l3 9l3 -8l3 7l3 -8Z M88 100l4 -6l3 7l5 -8l5 8l3 -7l4 6Z', SIL),
    path('M-6 128Q40 120 100 126T206 122V146H-6Z', '#2a0a06'), stroke('M10 134q20 -4 40 0M120 136q24 -4 48 0', 1.4, '#ff7a2a', 'opacity=".7"'),
    path(flames(R, 8, -6, 206, 140, 6, 14, 4, 8), 'url(#fire)', 'opacity=".9"'),
    specks(R, 36, 6, 6, 194, 120, '#ffc060', 0.4, 1.2, 0.9),
  ]);
}

/** Green Wall: a living hedge of thick woven vines bristling with thorns grows across a forest path, leaves sprouting along its crest and a bark face with glowing knot-hole eyes peering out of the tangle. */
export function nwallg() {
  const R = rng(19205);
  const vine = (y0, amp, ph, w) => taper(Array.from({ length: 12 }, (_, i) => { const x = -12 + i * 20; return [x, y0 + amp * Math.sin(i * 0.9 + ph), w * (0.85 + 0.15 * Math.sin(i * 1.7 + ph))]; }));
  const ys = [[58, 6, 0, 12], [70, 7, 2, 13], [84, 6, 4, 14], [98, 7, 1, 14], [112, 6, 3, 14], [124, 4, 5, 14]];
  const trunks = [8, 40, 70, 130, 160, 192].map((x, i) => taper([[x, 130, 9], [x + (i % 2 ? 4 : -4), 90, 8], [x + (i % 2 ? -3 : 3), 56, 6], [x + (i % 2 ? 6 : -6), 36, 3], [x + (i % 2 ? 10 : -10), 26, 1]])).join('');
  const thorns = Array.from({ length: 40 }, () => { const x = between(R, -4, 204), y = 46 + 6 * Math.sin(x / 20) + between(R, -6, 2), a = between(R, -1.2, 1.2) - Math.PI / 2, l = between(R, 4, 7); return `M${P(x - 1.6, y + 1)}L${P(x + Math.cos(a) * l, y + Math.sin(a) * l)}L${P(x + 1.6, y + 1)}Z`; }).join('');
  const leaves = Array.from({ length: 16 }, () => { const x = between(R, 0, 200), y = between(R, 36, 52), a = between(R, -160, -20); return `<path d="M0 0Q4 -3 8 0Q4 3 0 0Z" transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(a)}) scale(1.4)"/>`; }).join('');
  const face = 'M78 50Q100 34 122 50L124 100Q100 108 76 100Z';
  return svg(defs([[0, '#0e2a12'], [0.5, '#3a7a2a'], [1, '#d0e080']], '#eaffb0', [lin('shaft', [[0, '#fff8c0', 0.5], [1, '#fff8c0', 0]])]), [
    rect('url(#sky)'),
    g('opacity=".55"', [pine(20, 70, 50, '#1a4018'), pine(180, 70, 54, '#1a4018'), pine(150, 66, 36, '#1a4018'), pine(50, 66, 36, '#1a4018')]),
    path('M86 -2h18l14 60h-30Z', 'url(#shaft)'), pool('sunG', 100, 20, 60, '#f8ffb0', 0.6),
    path('M-6 64H206V130H-6Z', '#14300f'),
    g('filter="url(#rim)"', [solid('M-6 140V58' + Array.from({ length: 12 }, (_, i) => `L${-12 + i * 20} ${r1(58 + 6 * Math.sin(i * 0.9))}`).join('') + 'L206 140Z' + ys.map(([y, a, p, w]) => vine(y, a, p, w)).join('') + trunks + thorns + face), `<g fill="${SIL}">${leaves}</g>`, ground(128, SIL)]),
    stroke(ys.slice(1).map(([y0, amp, ph, w]) => 'M' + Array.from({ length: 12 }, (_, i) => { const x = -12 + i * 20; return P(x, y0 + amp * Math.sin(i * 0.9 + ph) - w * 0.3); }).join('L')).join(''), 1.3, '#7ac04a', 'opacity=".75" stroke-linejoin="round"'),
    stroke(ys.map(([y0, amp, ph, w]) => 'M' + Array.from({ length: 12 }, (_, i) => { const x = -12 + i * 20; return P(x, y0 + amp * Math.sin(i * 0.9 + ph) + w * 0.38); }).join('L')).join(''), 1.6, '#020402', 'opacity=".9" stroke-linejoin="round"'),
    stroke('M82 60Q90 54 97 60M118 60Q110 54 103 60M100 62V80M86 96Q100 92 114 96', 1.2, '#3a5a24', 'opacity=".8"'),
    glowEye(90, 66, 4.4, 3, -1, '#c8ff40', '#f8ffc0'), glowEye(110, 66, 4.4, 3, 1, '#c8ff40', '#f8ffc0'),
    path('M90 86Q100 82 110 86Q106 92 100 92Q94 92 90 86Z', '#1a3a0c'), circ(100, 88, 6, '#a8ff40', 'opacity=".25" filter="url(#glow)"'),
    ...[[30, 80], [56, 104], [150, 76], [176, 102], [16, 112], [138, 110]].map(([x, y]) => path(`M${x} ${y}q3 -4 6 0q-3 4 -6 0Z`, '#8ac848', 'opacity=".7"')),
    sparkles(R, 8, 10, 10, 190, 40, '#f8ffc0', 1.6),
    specks(R, 24, 10, 10, 190, 120, '#eaffb0', 0.3, 1, 0.75),
  ]);
}

/** Colorless Wall: a riveted steel bulwark plated like a ship's hull blocks a ruined causeway in cold grey light, a single great lens-eye glowing pale at its centre and steam venting from its seams. */
export function nwallc() {
  const R = rng(19206);
  const xs = [-6, 22, 50, 78, 122, 150, 178, 206];
  let top = 'M-6 140V58';
  for (let i = 1; i < xs.length; i++) top += `L${xs[i - 1] + 4} 52H${xs[i] - 4}L${xs[i]} 58`;
  top += 'V140Z';
  const core = 'M72 140V48L82 34H118L128 48V140Z';
  const seams = xs.slice(1, -1).map((x) => `M${x} 58V124`).join('') + 'M-6 82H72M128 82H206M-6 104H72M128 104H206';
  const rivets = [];
  for (const x of xs.slice(1, -1)) for (let y = 64; y < 122; y += 9) rivets.push([x - 2.4, y], [x + 2.4, y]);
  for (let x = 2; x < 200; x += 9) if (x < 70 || x > 130) rivets.push([x, 79], [x, 85], [x, 101], [x, 107]);
  return svg(defs([[0, '#2a3038'], [0.55, '#7a848e'], [1, '#d8dce0']], '#e8f0f8'), [
    rect('url(#sky)'), pool('haze', 140, 30, 70, '#f4f8ff', 0.6),
    g('opacity=".6"', [path('M14 60V18h8v42Z M10 18h16v-4H10Z M178 60V26h8v34Z M174 26h16v-4h-16Z M150 60V40h6v20Z', '#5a646e'), path('M22 30l10 4v26h-10Z', '#5a646e')]),
    g('filter="url(#rim)"', [path(top + core, SIL)]),
    stroke(seams, 0.9, '#4a525c'), stroke('M72 48H128M82 34L72 48M118 34L128 48M72 116H128', 0.9, '#4a525c'),
    path(rivets.map(([x, y]) => `M${x - 0.9} ${y}a0.9 0.9 0 1 0 1.8 0a0.9 0.9 0 1 0 -1.8 0Z`).join(''), '#7a848e'),
    circ(100, 76, 16, '#3a424c'), circ(100, 76, 13, '#14181c'),
    circ(100, 76, 16, '#c8f0ff', 'opacity=".4" filter="url(#glow)"'), circ(100, 76, 9, '#a8e8ff'), circ(100, 76, 5, '#f0fcff'), circ(97, 73, 1.6, '#ffffff'),
    stroke('M84 76H72M116 76H128M100 60V48M100 92V104', 1.2, '#4a525c'),
    path(cloud(70, 60, 8) + cloud(132, 56, 7), '#e8eef4', 'opacity=".5" filter="url(#smoke)"'),
    path('M-6 124H206V146H-6Z', '#4a5058'), stroke('M-6 132H206M20 124l-6 22M60 124l-4 22M140 124l4 22M180 124l6 22', 0.8, '#30363c'),
    path('M30 124l6 -4l8 4Z M158 124l5 -5l7 5Z', '#2a3036'),
    specks(R, 18, 10, 10, 190, 60, '#f4f8ff', 0.3, 0.9, 0.6),
  ]);
}

/* ------------------------------------------------------------------ golem */

/** Colorless Golem: a hulking golem of carved stone blocks stands in a ruined temple court, glowing runes cut into its chest and forearms, a heavy carved block head with glowing eyes, one clenched stone fist raised and the other hanging at its knees. */
export function ngolemc() {
  const R = rng(19301);
  const torso = smooth([[86, 46, 0], [62, 50], [54, 62], [60, 80], [74, 96], [84, 102, 0], [116, 102, 0], [126, 96], [140, 80], [146, 62], [138, 50], [114, 46, 0]]);
  const head = 'M85 54V30L90 22H110L115 30V54Z';
  const fist = (cx, cy, up) => { const s = up ? -1 : 1; return smooth([[cx - 11, cy - 7 * s], [cx - 4, cy - 9 * s], [cx + 4, cy - 9 * s], [cx + 11, cy - 7 * s], [cx + 12.5, cy + 3 * s], [cx + 9, cy + 8 * s], [cx - 9, cy + 8 * s], [cx - 12.5, cy + 3 * s]]) + [-7.5, -2.5, 2.5, 7.5].map((dx) => `M${P(cx + dx - 3.2, cy + 8 * s)}a3.2 3 0 1 0 6.4 0a3.2 3 0 1 0 -6.4 0Z`).join(''); };
  const armL = taper([[62, 56, 20], [50, 76, 16], [46, 96, 14]]) + fist(46, 103, false);
  const armR = taper([[138, 56, 20], [158, 66, 16], [162, 44, 14]]) + fist(162, 34, true);
  const legs = taper([[88, 98, 22], [84, 112, 19], [82, 124, 19]]) + taper([[112, 98, 22], [116, 112, 19], [118, 124, 19]]) + 'M68 120h26v8H66Z M106 120h26l2 8H106Z';
  const plates = 'M70 60H130M66 76H134M84 56L80 102M116 56L120 102M50 76l14 4M150 62l14 -4M84 112h-10M116 112h10M85 30H115M85 46H115';
  const knuckles = [[46, 103, 1], [162, 34, -1]].map(([cx, cy, s]) => [-5, 0, 5].map((dx) => `M${P(cx + dx, cy + 10.5 * s)}V${r1(cy + 1 * s)}`).join('') + `M${P(cx - 11, cy + 4.5 * s)}H${r1(cx + 11)}M${P(cx - 12, cy - 1 * s)}Q${P(cx - 4, cy - 5 * s)} ${P(cx + 4, cy - 3 * s)}`).join('');
  return svg(defs([[0, '#262c34'], [0.55, '#6a7480'], [1, '#c8ccc8']], '#e4ecf4'), [
    rect('url(#sky)'), pool('cold', 100, 50, 80, '#e8f0ff', 0.55),
    g('opacity=".7"', [path('M8 128V40h12v88Z M4 40h20v-6H4Z M30 128V64h10v64Z M26 64h18v-5H26Z M168 128V52h12v76Z M164 52h20v-6h-20Z M186 128V70h10v58Z', '#4a525c'), path('M30 59l6 -8l8 8Z M20 34l10 -10h4l-8 10Z', '#4a525c')]),
    g('filter="url(#rim)"', [path(torso + head + armL + armR + legs, SIL), ground(127, SIL)]),
    stroke(plates, 0.9, '#3a424c'), stroke(knuckles, 1.1, '#4a545e'), stroke('M88 34L98 37M112 34L102 37', 1.6, '#4a545e'),
    glowEye(93, 40, 3.6, 1.8, -0.8, '#80e0ff', '#e8fbff'), glowEye(107, 40, 3.6, 1.8, 0.8, '#80e0ff', '#e8fbff'), stroke('M94 50h12', 1, '#80e0ff', 'opacity=".7"'),
    glyph(100, 68, 8, '#80e0ff', 6), circ(100, 68, 10, '#80e0ff', 'opacity=".35" filter="url(#glow)"'),
    glowLine('M48 84l4 4l-4 4l4 4M156 52l-2 -5l5 -1l-2 -5M94 88h12M97 92h6', 0.7, '#80e0ff', '#e8fbff', 0.55),
    path('M-6 128H206V146H-6Z', '#3a4048'), stroke('M-6 134H206M30 128l-4 18M70 128l-2 18M130 128l2 18M170 128l4 18', 0.8, '#262c32'),
    path('M140 128l4 -6l8 2l4 4Z M52 128l3 -4l6 1l2 3Z', '#2a3038'),
    path(cloud(48, 124, 8) + cloud(150, 126, 8), '#c8ccd0', 'opacity=".45" filter="url(#smoke)"'),
    specks(R, 18, 10, 10, 190, 110, '#e4ecf4', 0.3, 1, 0.6),
  ]);
}
