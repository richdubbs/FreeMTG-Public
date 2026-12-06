// Creature kinds, part 28: Rhinos, Officers, Trolls, Oozes and Halflings, one clear rim-lit creature each.
import { svg, lin, blur, rect, path, g, circ, ridge, specks, smooth, rimFilter, rng, between, r1, pine, oak, blobPath, solid, fern, grass } from './kit.mjs';
import { taper } from './anatomy.mjs';
import { cloud } from './pairs1.mjs';
import { blade, fireGrad, flames } from './pairs2.mjs';
import { SIL, pool, fig, stroke, bolt, zap, beam, rays, sparkles } from './spellkit.mjs';
import { hero, pauldrons, soldier } from './pw5.mjs';
import { horseRider } from './horse.mjs';

const defs = (stops, rim, extra = [], x2 = 0, y2 = 1) => [lin('sky', stops, x2, y2), fireGrad(), rimFilter('rim', rim, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), ...extra];
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
const P = (x, y) => `${r1(x)} ${r1(y)}`;
const dot = (x, y, r) => `M${P(x - r, y)}a${r1(r)} ${r1(r)} 0 1 0 ${r1(2 * r)} 0a${r1(r)} ${r1(r)} 0 1 0 ${r1(-2 * r)} 0Z`;

/* ------------------------------------------------------------------ heavy beast body */

const rotP = ([x, y, w], [cx, cy], deg) => { const a = (deg * Math.PI) / 180, dx = x - cx, dy = y - cy; return [cx + dx * Math.cos(a) - dy * Math.sin(a), cy + dx * Math.sin(a) + dy * Math.cos(a), w]; };
/** Ease a rotated limb so its last point lands at height gy, leaving the top in place. */
const settle = (pts, gy) => { const n = pts.length, dy = gy - pts[n - 1][1]; return pts.map(([x, y, w], i) => [x, y + dy * (i / (n - 1)) ** 1.5, w]); };
/** A broad three-toed rhino foot on the ground line y. */
const rfoot = (x, y, w) => `M${P(x - w * 0.7, y - w * 1.0)}h${r1(w * 1.4)}l${r1(w * 0.5)} ${r1(w * 1.0)}h${r1(-w * 2.3)}Z` + [0, 1, 2].map((i) => `M${P(x - w * 0.9 + i * w * 0.9, y)}a${r1(w * 0.42)} ${r1(w * 0.35)} 0 0 1 ${r1(w * 0.84)} 0Z`).join('');

/**
 * A heavy four-legged beast facing right with its feet on y = 0, in its own frame.
 * o: len, leg, depth, hump, tuck, w (leg thickness), ang [nearFore, farFore, nearHind, farHind] degrees, neck [dx, dy], nw, head (path), hr, hs, eyeAt, tail.
 * Returns { front, hind, eye, at, S, H, N, top, rump }.
 */
const brute = (o) => {
  const { len = 50, leg = 26, depth = 24, hump = 0.3, tuck = 0.2, w = 7 } = o;
  const top = -leg - depth;
  const S = [len / 2, -leg - depth * 0.5], H = [-len / 2, -leg - depth * 0.5];
  const body = smooth([
    [H[0] - depth * 0.5, H[1] - depth * 0.05], [H[0] - depth * 0.15, top + depth * 0.04], [0, top + depth * (0.06 - hump * 0.06)],
    [S[0] - depth * 0.2, top - depth * hump * 0.45], [S[0] + depth * 0.45, S[1] - depth * 0.2], [S[0] + depth * 0.38, -leg + depth * 0.08],
    [S[0] - depth * 0.3, -leg + depth * 0.1], [0, -leg - depth * tuck * 0.5], [H[0] + depth * 0.2, -leg - depth * 0.02], [H[0] - depth * 0.45, H[1] + depth * 0.3],
  ]);
  const [aFn, aFf, aHn, aHf] = o.ang ?? [-10, 8, 10, -8];
  const fy = -w * 0.75;
  const LF = -S[1], LH = -H[1];
  const limb = (pts, pivot, a) => { const s = settle(pts.map((p) => rotP(p, pivot, a)), fy); const e = s[s.length - 1]; return `<path d="${taper(s)}"/><path d="${rfoot(e[0], 0, w * 0.8)}"/>`; };
  const fore = (dx, a) => limb([[S[0] + dx, S[1] - depth * 0.15, w * 1.9], [S[0] + dx - 1, S[1] + LF * 0.48, w * 1.2], [S[0] + dx + 0.5, S[1] + LF * 0.8, w * 0.95], [S[0] + dx + 1, fy, w * 0.95]], [S[0] + dx, S[1]], a);
  const hind = (dx, a) => limb([[H[0] + dx, H[1] - depth * 0.1, w * 2.6], [H[0] + dx + w * 0.9, H[1] + LH * 0.42, w * 1.45], [H[0] + dx - w * 0.6, H[1] + LH * 0.76, w * 0.95], [H[0] + dx - w * 0.3, fy, w * 0.95]], [H[0] + dx, H[1]], a);
  const [ndx, ndy] = o.neck ?? [depth * 0.6, -depth * 0.5];
  const N0 = [S[0] + depth * 0.05, S[1] - depth * 0.2], N = [S[0] + ndx, S[1] + ndy], nw = o.nw ?? 1;
  const neck = taper([[N0[0] - 2, N0[1] + 4, depth * 0.85 * nw], [(N0[0] + N[0]) / 2 + 1, (N0[1] + N[1]) / 2, depth * 0.6 * nw], [N[0], N[1], depth * 0.42 * nw]]);
  const hs = o.hs ?? depth / 14, hr = o.hr ?? 0;
  const head = o.head ? `<path d="${o.head}" transform="translate(${P(N[0], N[1])}) rotate(${hr}) scale(${r1(hs)})"/>` : '';
  const rump = [H[0] - depth * 0.45, H[1] - depth * 0.05];
  const tail = o.tail ? taper(o.tail.map(([dx, dy, tw]) => [rump[0] + dx, rump[1] + dy, tw])) : '';
  const a = (hr * Math.PI) / 180, [ex, ey] = o.eyeAt ?? [10, -3];
  const at = ([px, py]) => [N[0] + (px * Math.cos(a) - py * Math.sin(a)) * hs, N[1] + (px * Math.sin(a) + py * Math.cos(a)) * hs];
  const farH = `<g transform="translate(3 -1)">${hind(w * 0.9, aHf)}</g>`, farF = `<g transform="translate(3 -1)">${fore(w * 0.7, aFf)}</g>`;
  return {
    front: farF + [neck, body].map((d) => `<path d="${d}"/>`).join('') + fore(0, aFn) + head,
    hind: farH + (tail ? `<path d="${tail}"/>` : '') + hind(0, aHn),
    eye: at([ex, ey]), at, S, H, N, top, rump,
  };
};
/** Place a beast frame at (x, y) with scale s (flip faces it left). */
const place = (x, y, s, kids, flip = false) => `<g transform="translate(${P(x, y)}) scale(${r1((flip ? -s : s) * 100) / 100} ${s})">${kids.join('')}</g>`;
const W = (x, y, s, [px, py], flip = false) => [x + (flip ? -1 : 1) * px * s, y + py * s];
const glowEye = (id, x, y, c, r = 1) => pool(id, r1(x), r1(y), 5 * r, c, 0.9) + circ(x, y, 1.1 * r, c) + circ(x, y, 0.6 * r, '#ffffff');

/** A rhino head facing right from the neck end: heavy skull, square lip, a great curved front horn, a short back horn and a small pointed ear. */
const RHINO = smooth([[-3, 6], [-4, -4], [0, -9], [6, -10], [12, -8], [18, -5], [24, -3], [28, -1, 0], [28, 3, 0], [24, 5], [18, 6.4], [10, 8.6], [2, 9.4]])
  + 'M3 -8.6L1.6 -15L7 -9.6Z' + taper([[22, -3, 6], [25.6, -9, 4.2], [25.4, -16, 2.2], [22.6, -21.6, 0.5]]) + taper([[14.6, -5.6, 3.8], [16.6, -10, 2.4], [15.6, -13.4, 0.5]]);
/** Skin-fold lines over a rhino: the shoulder and haunch creases and a belly line, in the beast frame. */
const folds = (bz, depth) => { const { S, H, top } = bz; return `M${P(S[0] - depth * 0.25, top + 2)}q${r1(-4)} ${r1(depth * 0.5)} ${r1(1)} ${r1(depth * 0.95)}M${P(S[0] - depth * 0.05, top + depth * 0.2)}q-2 ${r1(depth * 0.3)} 2 ${r1(depth * 0.55)}M${P(H[0] + depth * 0.3, top + 1)}q${r1(4)} ${r1(depth * 0.5)} ${r1(-1)} ${r1(depth * 0.95)}M${P(H[0] + depth * 0.05, top + depth * 0.3)}q3 ${r1(depth * 0.25)} 0 ${r1(depth * 0.5)}`; };
/** A tiny perching bird facing right at (x, y). */
const perch = (x, y, s = 1) => smooth([[x - 4 * s, y + 0.6 * s], [x - 1.4 * s, y - 1.8 * s], [x + 1.6 * s, y - 2.8 * s], [x + 3.2 * s, y - 2.2 * s], [x + 4.6 * s, y - 1.6 * s, 0], [x + 2.8 * s, y - 0.8 * s], [x + 1.2 * s, y + 0.8 * s]]);

/** An acacia: a slim kinked trunk with flat spreading branches and a wide flat crown. */
const acacia = (R, x, y, h, fill) => { const tw = h * 0.06; let d = taper([[x, y, tw * 1.4], [x + h * 0.04, y - h * 0.5, tw], [x - h * 0.02, y - h * 0.78, tw * 0.7]]) + taper([[x + h * 0.03, y - h * 0.55, tw * 0.7], [x + h * 0.28, y - h * 0.8, tw * 0.5]]) + taper([[x, y - h * 0.65, tw * 0.6], [x - h * 0.3, y - h * 0.82, tw * 0.4]]);
  for (let i = 0; i < 9; i++) { const t = i / 8; d += blobPath(x - h * 0.42 + t * h * 0.84, y - h * 0.86 - Math.sin(t * Math.PI) * h * 0.06 + between(R, -1, 1), h * between(R, 0.08, 0.12)); }
  return solid(d, fill); };

/* ------------------------------------------------------------------ rhinos */

/** Green Rhino: a massive armored rhinoceros with a great curved nose horn, a short second horn, small ears and deep skin folds stands foursquare in a sun-shafted jungle clearing, a tick-bird perched on its back and ferns at its feet. */
export function nrhinog() {
  const R = rng(28101);
  const X = 92, Y = 121, s = 1.05, depth = 30;
  const bz = brute({ len: 58, leg: 22, depth, hump: 0.35, tuck: 0.05, w: 9, ang: [-6, 8, 6, -8], neck: [17, 6], nw: 1.2, head: RHINO, hr: 16, hs: 1.55, eyeAt: [11, -3.4],
    tail: [[0, 0, 3], [-4, 8, 2], [-5, 16, 1.2]] });
  const [ex, ey] = W(X, Y, s, bz.eye);
  const bird = perch(...W(X, Y, s, [-6, bz.top + 0.5]), 1.5);
  return svg(defs([[0, '#0c2a14'], [0.5, '#3a7a2a'], [0.85, '#c8d070'], [1, '#f0e8a8']], '#f0ffb0'), [
    rect('url(#sky)'), pool('sun', 150, 30, 90, '#fff4b0', 0.7),
    beam(150, -10, 120, 130, 6, 22, '#fff8c0', 0.22), beam(176, -10, 168, 130, 3, 14, '#fff8c0', 0.16), beam(40, -10, 54, 130, 3, 12, '#fff8c0', 0.12),
    g('opacity=".55"', [pine(14, 108, 70, '#1a4018'), pine(190, 108, 60, '#1a4018'), oak(R, 34, 104, 54, '#1e4a1c'), oak(R, 168, 102, 50, '#1e4a1c')]),
    acacia(R, 128, 102, 40, '#28561e'),
    path('M-6 104Q50 98 100 102T206 100V146H-6Z', '#4a7a2a'), path('M-6 112Q60 106 120 110T206 108V146H-6Z', '#36601e'),
    pool('back', X, 86, 56, '#fff8c0', 0.35),
    g('filter="url(#rim)"', [ground(121, SIL), place(X, Y, s, [`<g fill="${SIL}">${bz.hind}${bz.front}</g>`]), bird,
      fern(16, 124, 26, -70, 0.25, SIL), fern(26, 124, 20, -100, -0.3, SIL), fern(184, 124, 24, -110, -0.25, SIL), fern(176, 124, 18, -80, 0.3, SIL)]),
    place(X, Y, s, [stroke(folds(bz, depth), 0.9, '#c8e890', 'opacity=".55"')]),
    glowEye('eye', ex, ey, '#f0ff90', 0.8),
    grass(R, 122, 132, 30, '#1a2e10', 3, 7),
    specks(R, 30, 0, 10, 200, 110, '#f0ffc0', 0.3, 1, 0.7), sparkles(R, 4, 120, 10, 196, 60, '#fffbe0', 1.6),
  ]);
}

/** Multicolor Rhino: a great two-horned rhinoceros wades head-high across a wide river ford, water splashing round its thick legs, a golden sunrise over the green forest bank behind it and a blue storm with lightning rolling in on the other side. */
export function nrhinom() {
  const R = rng(28102);
  const X = 104, Y = 124, s = 1.0, depth = 30;
  const bz = brute({ len: 60, leg: 24, depth, hump: 0.3, tuck: 0.05, w: 9, ang: [-16, 10, 12, -10], neck: [18, -2], nw: 1.2, head: RHINO, hr: -4, hs: 1.6, eyeAt: [11, -3.4],
    tail: [[0, 0, 3], [-6, 6, 2], [-8, 14, 1.2]] });
  const [ex, ey] = W(X, Y, s, bz.eye, true);
  const wy = 110;
  const splash = (x, y, k) => path(`M${P(x - 9 * k, y)}q${r1(2 * k)} ${r1(-7 * k)} ${r1(4 * k)} ${r1(-11 * k)}q${r1(1 * k)} ${r1(6 * k)} ${r1(3 * k)} ${r1(8 * k)}q${r1(1 * k)} ${r1(-7 * k)} ${r1(4 * k)} ${r1(-12 * k)}q${r1(1 * k)} ${r1(8 * k)} ${r1(3 * k)} ${r1(10 * k)}q${r1(2 * k)} ${r1(-4 * k)} ${r1(4 * k)} ${r1(-6 * k)}q0 ${r1(6 * k)} ${r1(-1 * k)} ${r1(11 * k)}Z`, '#e8f6ff', 'opacity=".85"');
  return svg(defs([[0, '#183a5a'], [0.45, '#4a8a7a'], [0.8, '#e8c880'], [1, '#fff0c0']], '#fff4c8', [lin('skyR', [[0, '#06142e', 0.95], [0.6, '#1a4a7a', 0.6], [1, '#1a4a7a', 0]], 0, 1)], 1, 0.4), [
    rect('url(#sky)'), pool('sun', 40, 64, 70, '#fff0b0', 0.85), rays(40, 64, 10, 90, 20, '#fffbe0', 0.9, 0.3), circ(40, 64, 8, '#fffbe8', 'filter="url(#soft)"'),
    path('M110 -2H206V90Q160 70 110 80Z', 'url(#skyR)'), path(cloud(160, 14, 40) + cloud(196, 28, 26), '#0a1a36', 'opacity=".85" filter="url(#soft)"'),
    pool('flash', 178, 34, 34, '#bfe8ff', 0.5), zap(bolt(184, 6, 168, 78, 28111, 6, 6), 1.2, '#8ac8ff', '#f4faff'),
    ...[4, 16, 28, 62, 74].map((x, i) => pine(x, 98, 34 + (i % 3) * 8, '#1e4a22')), oak(R, 46, 96, 30, '#24562a'),
    path('M-6 96Q40 90 90 96L100 100H-6Z', '#2a5a2a'), path('M140 98Q170 94 206 96V102H140Z', '#2a4a4a'),
    path(`M-6 98H206V146H-6Z`, '#2a6a8a'), path(`M-6 ${wy}Q100 ${wy - 4} 206 ${wy}V146H-6Z`, '#1e5272'),
    stroke(Array.from({ length: 14 }, () => { const x = between(R, 0, 200), y = between(R, 100, 136); return `M${r1(x)} ${r1(y)}q4 -1.4 8 0`; }).join(''), 0.7, '#d8f0ff', 'opacity=".6"'),
    path('M10 102h40M150 104h40', 'none', 'stroke="#fff0b0" stroke-width="1" opacity=".6"'),
    pool('back', X, 90, 56, '#e8f0c0', 0.35),
    g('filter="url(#rim)"', [place(X, Y, s, [`<g fill="${SIL}">${bz.hind}${bz.front}</g>`], true)]),
    place(X, Y, s, [stroke(folds(bz, depth), 0.9, '#d8f0ff', 'opacity=".5"')], true),
    glowEye('eye', ex, ey, '#fff2a0', 0.8),
    path(`M-6 ${wy + 4}Q100 ${wy} 206 ${wy + 4}V146H-6Z`, '#1e5a7e', 'opacity=".82"'),
    stroke(`M30 ${wy + 3}q40 -3 80 0t80 0M10 ${wy + 12}q50 -3 100 0t90 0`, 0.8, '#bfe8ff', 'opacity=".7"'),
    splash(...W(X, wy + 3, s, [bz.S[0] + 6, 0], true), 1), splash(...W(X, wy + 4, s, [bz.H[0] - 2, 0], true), 0.8),
    specks(R, 20, 0, 0, 100, 100, '#fff4d0', 0.3, 0.9, 0.7), specks(R, 16, 100, 0, 200, 90, '#cfe8ff', 0.3, 0.9, 0.6),
  ]);
}

/* ------------------------------------------------------------------ officers */

/** A peaked officer's cap with a forward visor (toward dir) on a biped head. */
const peakCap = (b, dir = 1) => { const u = b.unit, [hx, hy] = b.head, d = dir; return `M${P(hx - u * 0.62, hy - u * 0.2)}L${P(hx - u * 0.95, hy - u * 0.85)}Q${P(hx, hy - u * 1.25)} ${P(hx + u * 0.95, hy - u * 0.85)}L${P(hx + u * 0.62, hy - u * 0.2)}Z`
  + `M${P(hx + d * u * 0.1, hy - u * 0.32)}Q${P(hx + d * u * 0.9, hy - u * 0.4)} ${P(hx + d * u * 1.25, hy - u * 0.05)}L${P(hx + d * u * 0.45, hy - u * 0.05)}Z`; };
/** A long officer's coat skirt flaring from the waist to the knees, split at the front. */
const coat = (b, flare = 1) => { const u = b.unit, x = b.head[0], wy = b.waistY; return smooth([[x - u * 0.8, wy - u * 0.2], [x - u * (1.1 + flare * 0.5), wy + u * 2.3], [x - u * 0.7, wy + u * 2.5, 0], [x - u * 0.1, wy + u * 0.9, 0], [x + u * 0.5, wy + u * 1.4, 0], [x + u * 0.8, wy - u * 0.2]]); };
/** Fringed epaulettes on both shoulders. */
const fringe = (b) => { const u = b.unit, x = b.head[0], y = b.shoulderY + u * 0.35; return [-1, 1].map((d) => [0, 1, 2, 3].map((i) => `M${P(x + d * u * (0.85 + i * 0.2), y)}v${r1(u * 0.5)}`).join('')).join(''); };
/** A small banner on a pole planted at (x, y), cloth streaming toward dir. */
const banner = (x, y, h, dir, fill) => stroke(`M${x} ${y}V${y - h}`, 0.8) + path(`M${P(x, y - h)}q${r1(dir * 6)} -2 ${r1(dir * 11)} 1l${r1(-dir * 2)} 3.5l${r1(dir * 2)} 3.5q${r1(-dir * 5)} -2 ${r1(-dir * 11)} 0Z`, fill);

/** White Officer: a commander in a peaked cap, a long fringed coat and a gold sash stands on a rocky rise at dawn, sword raised high to signal the advance while his other hand points down to ranks of tiny spear-carrying soldiers marching under banners on the plain below. */
export function nofficerw() {
  const R = rng(28201);
  const gy = 112;
  const b = hero(66, gy, 68, { build: 1.1, stance: 0.9, armL: [0.6, -1.4, 0.7, -2.9], armR: [1.3, 0.3, 2.6, 0.9] });
  const u = b.unit, x = b.head[0], [rx, ry] = b.hands.L, [px, py] = b.hands.R;
  const sw = blade(rx, ry - 1, -96, 26, 2.4);
  const finger = taper([[px, py, 2], [px + 4, py + 1.4, 1.1]]);
  const sash = `M${P(x - u * 0.85, b.shoulderY + u * 0.1)}L${P(x - u * 0.45, b.shoulderY - u * 0.05)}L${P(x + u * 0.85, b.waistY + u * 0.1)}L${P(x + u * 0.55, b.waistY + u * 0.45)}Z`;
  const ranks = [[110, 116, 12], [130, 116, 12], [150, 116, 12], [170, 116, 12], [190, 116, 12], [120, 126, 13.5], [140, 126, 13.5], [160, 126, 13.5], [180, 126, 13.5], [200, 126, 13.5]].map(([sx, sy, h]) => soldier(sx + between(R, -1.5, 1.5), sy, h)).join('');
  return svg(defs([[0, '#5a6aa0'], [0.4, '#e8b070'], [0.75, '#fff0c0'], [1, '#fffbe8']], '#fff2c4'), [
    rect('url(#sky)'), pool('sun', 150, 70, 80, '#fff4c8', 0.85), rays(150, 70, 10, 120, 26, '#fffbe0', 0.9, 0.3), circ(150, 70, 10, '#fffbe8', 'filter="url(#soft)"'),
    path(cloud(40, 22, 26) + cloud(170, 24, 20), '#fff0d8', 'opacity=".5" filter="url(#soft)"'),
    ridge(R, 96, 3, 6, '#c8a070'), path('M-6 102Q60 96 120 100T206 98V146H-6Z', '#b89058'), path('M-6 110Q80 104 206 108V146H-6Z', '#8a6a3a'),
    g('filter="url(#rim)"', [ranks, banner(126, 111, 22, 1, SIL), banner(176, 111, 24, 1, SIL)]),
    pool('hero', x, b.shoulderY + 8, 40, '#fff0b8', 0.45),
    g('filter="url(#rim)"', [path(`M-6 146V118Q10 110 30 ${gy}H96Q104 116 112 124L118 146Z`, SIL), fig(b), path(coat(b), SIL), path(pauldrons(b, 0.45), SIL), path(peakCap(b, 1), SIL),
      path(sw, SIL), stroke(`M${P(rx - 3.4, ry - 0.6)}L${P(rx + 3.4, ry - 0.6)}`, 1.4), finger]),
    path(sash, '#e8c060', 'opacity=".85"'), stroke(fringe(b), 0.5, '#f0d080', 'opacity=".9"'),
    stroke(`M${P(rx - 0.4, ry - 6)}L${P(rx - 2.4, ry - 25)}`, 0.5, '#fffbe0', 'opacity=".9"'), path(`M${P(x - u * 0.6, b.head[1] - u * 0.38)}h${r1(u * 1.2)}v${r1(u * 0.14)}h${r1(-u * 1.2)}Z`, '#e8c060'),
    sparkles(R, 3, rx - 6, ry - 30, rx + 2, ry - 22, '#ffffff', 2.4),
    specks(R, 30, 0, 0, 200, 110, '#fff6d8', 0.3, 0.9, 0.7),
  ]);
}

/** Multicolor Officer: a plumed cavalry commander on a galloping warhorse sweeps his sword forward to send a line of tiny pikemen charging across the field, the sky split between a fiery red battle-glow and a storm-blue dusk. */
export function nofficerm() {
  const R = rng(28202);
  const h = horseRider(84, 118, 0.98, { rider: true, lean: 0.35, arm: [6, -6, 13, -9] });
  const [hx, hy] = h.hand, [qx, qy] = h.head;
  const sw = blade(hx, hy, -28, 26, 2.2);
  const plume = taper([[qx, qy - 5, 2.6], [qx - 4, qy - 8, 3], [qx - 10, qy - 7, 2.2], [qx - 15, qy - 3, 0.6]]);
  const pikes = [[132, 120, 15], [146, 122, 16], [160, 120, 15], [174, 122, 16], [188, 120, 15], [124, 128, 17], [196, 128, 17]].map(([x, y, hh], i) => soldier(x + between(R, -1, 1), y, hh)).join('');
  return svg(defs([[0, '#3a0a10'], [0.5, '#a8341a'], [1, '#f8b060']], '#ffe8c8', [lin('blueSide', [[0, '#0a1a40', 0], [0.5, '#1a3a7a', 0.75], [1, '#0a1a40', 0.95]], 1, 0)], 1, 0), [
    rect('url(#sky)'), rect('url(#blueSide)'),
    pool('fireglow', 30, 96, 70, '#ff7a20', 0.6), pool('cold', 176, 40, 60, '#8ac0ff', 0.45), zap(bolt(190, -2, 176, 54, 28211, 5, 5), 1, '#8ac8ff', '#f4faff'),
    path(cloud(150, 18, 34) + cloud(196, 30, 22), '#0e1e44', 'opacity=".75" filter="url(#soft)"'), path(cloud(30, 30, 30), '#5a1408', 'opacity=".6" filter="url(#smoke)"'),
    ridge(R, 98, 3, 6, '#3a1a2a'), path('M-6 104Q60 98 120 102T206 100V146H-6Z', '#3a1a20'),
    path(flames(R, 6, 0, 46, 106, 6, 16, 3, 7), 'url(#fire)', 'opacity=".9"'),
    g('filter="url(#rim)"', [pikes, ...[[134, 120], [162, 120], [190, 120]].map(([x, y]) => stroke(`M${x + 2} ${y - 6}L${x + 10} ${y - 30}`, 0.6))]),
    path('M-6 118Q80 112 206 118V146H-6Z', '#24101a'),
    pool('hero', 90, 80, 48, '#ffd0a0', 0.35),
    g('filter="url(#rim)"', [ground(124, SIL), h.svg, path(plume, SIL), path(sw, SIL)]), h.detail,
    path(plume, '#ff6a4a', 'opacity=".45"'),
    stroke(`M${P(hx + 3, hy - 1.5)}L${P(hx + 22, hy - 11.6)}`, 0.5, '#fff0d0', 'opacity=".9"'),
    specks(R, 24, 0, 30, 100, 120, '#ffb060', 0.3, 1.0, 0.9), specks(R, 20, 100, 0, 200, 100, '#d0e4ff', 0.3, 0.8, 0.6),
  ]);
}

/* ------------------------------------------------------------------ trolls */

/**
 * A troll in its own frame: feet on y = 0, facing right, about 90 tall, hunched with long arms.
 * j overrides joints: hip, back (hump), sh (shoulder), head, kneeN, footN, kneeF, footF, elbowN, handN, elbowF, handF.
 * Returns { d (solid outline), warts, head, handN, handF, sh } in the frame.
 */
const troll = (j = {}) => {
  const hip = j.hip ?? [-4, -44], back = j.back ?? [-2, -70], sh = j.sh ?? [10, -70], hd = j.head ?? [24, -66];
  const kneeN = j.kneeN ?? [12, -24], footN = j.footN ?? [10, -3], kneeF = j.kneeF ?? [0, -22], footF = j.footF ?? [-10, -3];
  const elbowN = j.elbowN ?? [22, -48], handN = j.handN ?? [28, -24], elbowF = j.elbowF ?? [2, -50], handF = j.handF ?? [-2, -28];
  const foot = ([x, y]) => smooth([[x - 4, y - 1], [x + 1, y - 4], [x + 7, y - 2], [x + 10, y + 3, 0], [x - 5, y + 3, 0]]) + [0, 1, 2].map((i) => `M${P(x + 6 + i * 1.6, y + 1)}l2.6 1.8l-2.8 .3Z`).join('');
  const hand = ([x, y], [ex, ey]) => { const a = Math.atan2(y - ey, x - ex), c = Math.cos(a), s = Math.sin(a); const Q = (t, o) => P(x + c * t - s * o, y + s * t + c * o); return dot(x, y, 4) + [-1, 0, 1].map((k) => `M${Q(1, k * 2.6 - 1.2)}L${Q(8, k * 3.4)}L${Q(1.4, k * 2.6 + 1.2)}Z`).join(''); };
  let d = '';
  d += taper([[hip[0] - 2, hip[1], 11], [kneeF[0], kneeF[1], 7], [footF[0], footF[1], 5]]) + dot(kneeF[0], kneeF[1], 3.6) + foot(footF);
  d += taper([[sh[0] - 4, sh[1] + 2, 10], [elbowF[0], elbowF[1], 6.6], [handF[0], handF[1], 5]]) + dot(elbowF[0], elbowF[1], 2.9) + hand(handF, elbowF);
  d += smooth([[hip[0] - 9, hip[1] + 4], [hip[0] - 10, hip[1] - 8], [back[0] - 8, back[1] + 6], [back[0], back[1] - 4], [sh[0] + 4, sh[1] - 2], [sh[0] + 9, sh[1] + 6], [sh[0] + 4, sh[1] + 16], [hip[0] + 9, hip[1] - 4], [hip[0] + 8, hip[1] + 5]]);
  d += taper([[sh[0] + 2, sh[1] + 1, 11], [(sh[0] + hd[0]) / 2, (sh[1] + hd[1]) / 2, 8], [hd[0] - 4, hd[1] + 1, 6.4]]);
  /* head: low brow, long drooping nose, heavy jaw, pointed ear swept back */
  const [hx, hy] = hd;
  d += smooth([[hx - 7, hy + 3], [hx - 7, hy - 4], [hx - 2, hy - 8], [hx + 4, hy - 7.6], [hx + 7, hy - 4.6], [hx + 9, hy - 3.2], [hx + 13, hy - 1], [hx + 14.6, hy + 3.6, 0], [hx + 11, hy + 4.4], [hx + 9.4, hy + 3], [hx + 9.6, hy + 6.6], [hx + 6, hy + 8.6], [hx - 2, hy + 8]]);
  d += `M${P(hx - 4, hy - 3)}L${P(hx - 13, hy - 8)}L${P(hx - 4.4, hy + 1)}Z`;
  d += taper([[hip[0] + 2, hip[1], 12], [kneeN[0], kneeN[1], 7.6], [footN[0], footN[1], 5.4]]) + dot(kneeN[0], kneeN[1], 4) + foot(footN);
  d += taper([[sh[0] + 1, sh[1] + 3, 11], [elbowN[0], elbowN[1], 7.4], [handN[0], handN[1], 5.6]]) + dot(elbowN[0], elbowN[1], 3.2) + hand(handN, elbowN);
  const warts = [[back[0] - 4, back[1] - 1], [back[0] + 6, back[1] - 3], [hip[0] - 10, hip[1] - 3], [sh[0] + 7, sh[1] + 0.5], [(sh[0] + elbowN[0]) / 2 + 3, (sh[1] + elbowN[1]) / 2], [(kneeN[0] + footN[0]) / 2 + 3, (kneeN[1] + footN[1]) / 2], [hx + 1, hy - 7.8], [hx + 11, hy - 1.6]].map(([x, y]) => dot(x, y, 1.3)).join('');
  return { d: d + warts, head: hd, handN, handF, sh, back, hip, elbowN, elbowF };
};
/** Two upturned tusks and a glowing eye spot for a troll head at (x, y) in its frame. */
const tusks = ([x, y]) => `M${P(x + 7.6, y + 5)}q1.6 -3 .4 -6.4q2 2.6 1.4 6.6ZM${P(x + 4.4, y + 6)}q1 -2.4 0 -5q1.6 2 1.2 5.2Z`;
/** A glowing green regrowth: a bright wound with knitting threads at (x, y). */
const regrow = (x, y, len, deg, c = '#a8ff60') => { const a = (deg * Math.PI) / 180, dx = Math.cos(a) * len / 2, dy = Math.sin(a) * len / 2, nx = -Math.sin(a), ny = Math.cos(a);
  const threads = [-0.6, -0.2, 0.2, 0.6].map((t) => `M${P(x + dx * t * 2 - nx * 2.6, y + dy * t * 2 - ny * 2.6)}L${P(x + dx * t * 2 + nx * 2.6, y + dy * t * 2 + ny * 2.6)}`).join('');
  return pool(`rg${Math.round(x)}${Math.round(y)}`, r1(x), r1(y), len * 0.9, c, 0.7) + stroke(`M${P(x - dx, y - dy)}L${P(x + dx, y + dy)}`, 1.6, c) + stroke(threads, 0.5, '#f4ffd0', 'opacity=".9"'); };

/** Green Troll: a tall, lanky, hunched forest troll with a big drooping nose, upturned tusks and warty hide lopes through a mossy old-growth forest, knuckles nearly dragging, a knotted log club trailing from one long arm, deep gashes on its shoulder and arm already glowing green as they knit shut. */
export function ntrollg() {
  const R = rng(28301);
  const X = 92, Y = 122, s = 1.08;
  const t = troll({ elbowN: [24, -46], handN: [30, -18], footN: [16, -3], kneeN: [16, -24], kneeF: [-2, -22], footF: [-14, -3], elbowF: [-2, -50], handF: [-10, -30] });
  const T = (p) => W(X, Y, s, p);
  const [fx, fy] = T(t.handF), club = taper([[fx, fy, 4.6], [fx - 14, fy + 12, 6.4], [fx - 26, fy + 22, 8]]) + dot(fx - 22, fy + 18, 2) + dot(fx - 16, fy + 13, 1.8);
  const [ex, ey] = T([t.head[0] + 4, t.head[1] - 3.4]);
  const tk = place(X, Y, s, [path(tusks(t.head), '#f4ecd0')]);
  const w1 = T([t.back[0] + 7, t.back[1] + 4]), w2 = T([(t.sh[0] + t.elbowN[0]) / 2 + 1.5, (t.sh[1] + t.elbowN[1]) / 2 + 2]);
  return svg(defs([[0, '#061a0e'], [0.5, '#1e5a2a'], [0.85, '#8ab858'], [1, '#d8e8a0']], '#d8ff9a'), [
    rect('url(#sky)'), beam(130, -10, 110, 130, 5, 22, '#f0ffb0', 0.2), beam(60, -10, 70, 130, 3, 14, '#f0ffb0', 0.14),
    g('opacity=".6"', [pine(10, 112, 76, '#123a1a'), pine(188, 112, 80, '#123a1a'), pine(160, 108, 56, '#18461e'), pine(36, 108, 50, '#18461e')]),
    path('M146 112V30q-2 -10 2 -32h10q-2 22 0 32V112Z', '#163a18', 'opacity=".9"'), path('M20 112V40q2 -20 -2 -42h9q-3 20 1 42V112Z', '#163a18', 'opacity=".85"'),
    path('M-6 108Q60 102 120 106T206 104V146H-6Z', '#2a4a20'), pool('mist', 100, 112, 80, '#c8f0a0', 0.35),
    pool('back', 100, 70, 46, '#e0ffb0', 0.3),
    g('filter="url(#rim)"', [ground(122, SIL), place(X, Y, s, [solid(t.d)]), solid(club), fern(176, 124, 22, -110, -0.25, SIL), fern(186, 124, 18, -70, 0.25, SIL), fern(12, 124, 20, -80, 0.2, SIL)]),
    tk, glowEye('eye', ex, ey, '#e8ff60', 0.8),
    regrow(w1[0], w1[1], 9, 60), regrow(w2[0], w2[1], 7, -30),
    grass(R, 122, 132, 26, '#162a10', 3, 7),
    specks(R, 30, 0, 10, 200, 110, '#d8ffa0', 0.3, 1, 0.7),
  ]);
}

/** Multicolor Troll: a hulking long-armed mountain troll in a deep crouch on a rocky ledge heaves a great boulder over its head with both hands, its tusked head between its raised arms, broken arrows in its warty shoulders and the wounds glowing green as they close, a fiery red volcano sky on one side and a dark green forest valley on the other. */
export function ntrollm() {
  const R = rng(28302);
  const X = 98, Y = 121, s = 0.92;
  const foot = ([x, y], d) => smooth([[x - d * 6, y - 1], [x - d * 2, y - 6], [x + d * 6, y - 4], [x + d * 11, y - 1], [x + d * 13, y + 4, 0], [x - d * 7, y + 4, 0]]) + [0, 1, 2].map((i) => `M${P(x + d * (8 + i * 2.4), y + 2)}l${d * 4} 2l${d * -4.2} .4Z`).join('');
  const hand = ([x, y]) => dot(x, y, 6) + [-1, 0, 1].map((k) => taper([[x + k * 3.4, y - 3, 3], [x + k * 4.4, y - 8, 2]])).join('');
  const shN = [14, -58], shF = [-14, -58], elN = [30, -74], elF = [-30, -74], hN = [16, -92], hF = [-16, -92];
  const hipN = [10, -26], hipF = [-10, -26], knN = [38, -30], knF = [-38, -30], ftN = [26, -4], ftF = [-26, -4];
  const hx = 2, hy = -72;
  let d = '';
  d += taper([[hipF[0], hipF[1], 20], [(hipF[0] + knF[0]) / 2, (hipF[1] + knF[1]) / 2 - 1, 15], [knF[0], knF[1], 10]]) + dot(knF[0], knF[1], 6.4) + taper([[knF[0], knF[1], 12], [knF[0] - 2, knF[1] + 10, 11], [ftF[0] - 2, ftF[1] - 6, 7], [ftF[0], ftF[1] - 2, 7]]) + foot(ftF, -1);
  d += taper([[hipN[0], hipN[1], 20], [(hipN[0] + knN[0]) / 2, (hipN[1] + knN[1]) / 2 - 1, 15], [knN[0], knN[1], 10]]) + dot(knN[0], knN[1], 6.4) + taper([[knN[0], knN[1], 12], [knN[0] + 2, knN[1] + 10, 11], [ftN[0] + 2, ftN[1] - 6, 7], [ftN[0], ftN[1] - 2, 7]]) + foot(ftN, 1);
  d += smooth([[-20, -60], [-24, -48], [-20, -32], [-14, -20], [0, -16], [14, -20], [20, -32], [24, -48], [20, -60], [8, -67], [-8, -67]]);
  d += 'M-16 -30L-17 -18L-12 -21L-8 -15L-3 -19L1 -13L5 -19L9 -15L13 -21L17 -18L16 -30Z';
  d += taper([[0, -62, 11], [hx, hy + 4, 9]]);
  const H = (pts) => pts.map(([x, y, k]) => [hx + (x - hx) * 1.3, hy + (y - hy) * 1.3, k]);
  d += smooth(H([[hx - 6, hy + 3], [hx - 6.4, hy - 4], [hx - 2, hy - 7.6], [hx + 4, hy - 7], [hx + 6.6, hy - 4], [hx + 9, hy - 2.4], [hx + 12.6, hy + 0.4], [hx + 13.4, hy + 4.6, 0], [hx + 9.6, hy + 4.4], [hx + 8.4, hy + 4], [hx + 8.4, hy + 7], [hx + 4, hy + 8.6], [hx - 3, hy + 7.6]]));
  d += `M${P(hx - 4, hy - 2)}L${P(hx - 12, hy - 6)}L${P(hx - 4.4, hy + 2)}Z`;
  d += [[shF, elF, hF], [shN, elN, hN]].map(([a, b, c]) => taper([[a[0], a[1], 18], [b[0], b[1], 13], [c[0], c[1], 10]]) + dot(b[0], b[1], 6.4) + hand(c)).join('');
  d += [[-22, -56], [23, -52], [-32, -66], [33, -66], [-24, -40], [22, -38], [-44, -20], [44, -22], [hx + 3, hy - 7.4]].map(([x, y]) => dot(x, y, 1.4)).join('');
  const T = (p) => W(X, Y, s, p);
  const [ax, ay] = T(hN), [bx, by] = T(hF), cx = (ax + bx) / 2;
  const rock = `M${P(bx - 16, by - 4)}L${P(bx - 14, by - 14)}L${P(bx - 6, by - 20)}L${P(cx - 8, by - 27)}L${P(cx + 2, by - 24)}L${P(cx + 10, by - 29)}L${P(ax + 6, by - 21)}L${P(ax + 14, by - 15)}L${P(ax + 17, ay - 5)}L${P(ax + 9, ay + 1)}L${P(cx + 4, ay - 3)}L${P(cx - 6, ay + 1)}L${P(bx - 8, by + 1)}Z`;
  const cracks = `M${P(cx - 8, by - 27)}L${P(cx - 4, by - 18)}L${P(cx - 10, by - 10)}L${P(cx - 6, by - 4)}M${P(cx - 4, by - 18)}L${P(cx + 6, by - 14)}L${P(cx + 10, by - 6)}M${P(ax + 6, by - 21)}L${P(ax + 2, by - 12)}`;
  const [ex, ey] = T([hx + 5, hy - 4]);
  const arrows = [[[-22, -52], -150], [[-30, -70], -125], [[22, -46], -30]].map(([p, deg]) => { const [x, y] = T(p), a = (deg * Math.PI) / 180; return { d: `M${P(x, y)}L${P(x + Math.cos(a) * 10, y + Math.sin(a) * 10)}`, f: [x + Math.cos(a) * 10, y + Math.sin(a) * 10], p: [x, y], a }; });
  return svg(defs([[0, '#2a0a06'], [0.5, '#8a2a12'], [1, '#f0a050']], '#ffe0b0', [lin('greenSide', [[0, '#0a2a12', 0], [0.55, '#1e5a2a', 0.85], [1, '#0e3a18', 1]], 1, 0)], 1, 0), [
    rect('url(#sky)'), rect('url(#greenSide)'),
    path('M-6 96L22 50L34 42L46 52L76 96Z', '#3a0e06'), path(flames(R, 7, 22, 46, 48, 6, 20, 3, 6), 'url(#fire)'), stroke('M34 50q-4 14 -12 22t-10 22M38 52q4 12 12 20t8 22', 1.4, '#ff7a20', 'opacity=".8"'), pool('crater', 34, 44, 30, '#ff7020', 0.7),
    path(cloud(34, 20, 30) + cloud(60, 12, 20), '#2a0a06', 'opacity=".7" filter="url(#smoke)"'),
    ...[140, 154, 168, 182, 196, 208].map((x, i) => pine(x, 100, 34 + (i % 2) * 10, '#0e3216')), oak(R, 128, 100, 26, '#123c1a'),
    path('M-6 100Q50 94 100 98T206 96V146H-6Z', '#1e1a14'),
    specks(R, 24, 0, 10, 90, 100, '#ffb050', 0.3, 1.1, 0.9), specks(R, 18, 110, 10, 200, 100, '#c8ff90', 0.3, 0.9, 0.6),
    pool('back', X, 64, 54, '#ffe0a0', 0.35),
    g('filter="url(#rim)"', [path('M-6 146V124L20 118L44 121L60 117H146L164 121L184 118L206 122V146Z', SIL), place(X, Y, s, [solid(d)]), path(rock, SIL), ...arrows.map((a) => stroke(a.d, 0.9))]),
    stroke(cracks, 0.7, '#ffb070', 'opacity=".75"'),
    ...arrows.map((a) => path(`M${P(a.f[0], a.f[1])}l${r1(Math.cos(a.a + 2.6) * 3)} ${r1(Math.sin(a.a + 2.6) * 3)}l${r1(Math.cos(a.a - 2.6) * 3 - Math.cos(a.a + 2.6) * 3)} ${r1(Math.sin(a.a - 2.6) * 3 - Math.sin(a.a + 2.6) * 3)}Z`, '#f0e0c0', 'opacity=".9"')),
    ...arrows.map((a, i) => regrow(a.p[0], a.p[1] + 1, 5, 30 + i * 40)),
    place(X, Y, s, [path([[ftN, 1], [ftF, -1]].map(([[x, y], d]) => [0, 1, 2].map((i) => `M${P(x + d * (8 + i * 2.4), y + 1.6)}l${d * 4.4} 2.2l${d * -4.4} .6Z`).join('')).join(''), '#f0e0c0', 'opacity=".9"'), stroke([[knN, 1], [knF, -1]].map(([[x, y], d]) => `M${P(x - d * 2, y - 5)}q${d * 5} 3 ${d * 4} 9`).join(''), 0.7, '#ffe0b0', 'opacity=".6"')]),
    place(X, Y, s, [`<g transform="translate(${hx} ${hy}) scale(1.3) translate(${-hx} ${-hy})">${path(tusks([hx, hy]), '#f4ecd0')}</g>`]), glowEye('eye', ex, ey, '#ffd040', 0.8),
    specks(R, 10, 60, 10, 140, 60, '#ffe0a0', 0.4, 1.2, 0.6),
  ]);
}

/* ------------------------------------------------------------------ ooze */

/** Green Ooze: a great translucent, glowing green slime blob creeps across a dark forest-ruin floor, a pseudopod rising and curling from its top with slime dripping from its tip and its bulging sides, a skull, ribs, a rusted sword and a shield half-dissolved inside it among rising bubbles. */
export function noozeg() {
  const R = rng(28401);
  const blob = smooth([[24, 123], [21, 112], [28, 100], [42, 90], [56, 84], [66, 76], [80, 72], [94, 68], [104, 64], [107, 52], [110, 40], [116, 30], [124, 24], [133, 24], [139, 30], [137, 36], [131, 33], [125, 35], [120, 44], [119, 56], [122, 66], [136, 66], [148, 72], [162, 80], [176, 91], [183, 102], [177, 110], [166, 112], [163, 123]]);
  const drips = [[136, 35, 8], [171, 110, 6], [178, 107, 10], [26, 110, 5]].map(([x, y, l]) => taper([[x, y - 2, 3.6], [x + 0.2, y + l * 0.55, 1.8], [x + 0.3, y + l, 2.6]]) + dot(x + 0.3, y + l + 0.6, 2.2)).join('') + dot(136.4, 52, 1.3);
  const slime = `<radialGradient id="slime" gradientUnits="userSpaceOnUse" cx="100" cy="100" r="80"><stop offset="0" stop-color="#e8ff8a" stop-opacity=".85"/><stop offset=".55" stop-color="#7ae030" stop-opacity=".7"/><stop offset="1" stop-color="#2a8a1a" stop-opacity=".8"/></radialGradient>`;
  const skull = `M${P(66, 100)}a9 8.4 0 1 1 18 0q0 4 -3 5.4v3h-12v-3q-3 -1.4 -3 -5.4Z`;
  const ribs = [0, 1, 2, 3].map((i) => `M${P(118, 88 + i * 5)}q${r1(10 - i)} -1 ${r1(10 - i)} 4M${P(118, 88 + i * 5)}q${r1(-9 + i)} -1 ${r1(-9 + i)} 4`).join('') + `M118 86v22`;
  const sword = blade(160, 112, -150, 36, 2.6);
  const shield = `M${P(38, 102)}h13v7q0 6 -6.5 9q-6.5 -3 -6.5 -9Z`;
  const bits = [[96, 112], [102, 106], [138, 96], [90, 84]].map(([x, y]) => `M${P(x, y)}l3 -1l.6 1.4l-3 1Z`).join('');
  const bubbles = Array.from({ length: 18 }, () => [between(R, 40, 170), between(R, 74, 118), between(R, 0.8, 2.6)]);
  return svg(defs([[0, '#030c06'], [0.55, '#0e2a18'], [1, '#2a4a2a']], '#c8ff70', [slime]), [
    rect('url(#sky)'), beam(60, -10, 80, 130, 3, 14, '#e0ff9a', 0.1),
    path('M6 112V40h10v-8h8v80ZM176 112V30h8v-6h10v88Z', '#0c2414', 'opacity=".9"'), path('M28 112V60h6V112ZM160 112V56h6V112Z', '#10301a', 'opacity=".8"'),
    path('M-6 108Q60 102 120 106T206 104V146H-6Z', '#122612'),
    pool('halo', 104, 92, 96, '#8aff40', 0.45),
    g('filter="url(#rim)"', [ground(123, SIL), path('M190 123q4 -10 2 -18M196 123q2 -8 6 -12M10 123q-2 -8 -6 -14', 'none', `stroke="${SIL}" stroke-width="1.6"`)]),
    path('M8 123Q40 119 80 121Q120 118 160 121Q184 119 196 123Q160 128 100 128Q40 129 8 123Z', '#9aff50', 'opacity=".5"'),
    path(blob + drips, '#b8ff60', 'opacity=".55" filter="url(#glow)"'),
    path(blob + drips, 'url(#slime)'),
    `<g fill="#0c260c" opacity=".8">${path(skull, '#0c260c')}${stroke(ribs, 1.8, '#0c260c')}${path(sword, '#0c260c')}${path(shield, '#0c260c')}${path(bits, '#0c260c')}</g>`,
    circ(72, 99, 2.2, '#c8ff70'), circ(79, 99, 2.2, '#c8ff70'),
    path('M40 118Q100 108 160 118V123H40Z', '#9aff50', 'opacity=".35"'),
    path(blob + drips, 'none', 'stroke="#eaffb0" stroke-width="1.1" opacity=".9"'),
    ...bubbles.map(([x, y, r]) => circ(x, y, r, 'none', 'stroke="#f4ffd0" stroke-width=".5" opacity=".9"')),
    ...[[124, 16], [118, 10], [96, 56], [154, 62]].map(([x, y], i) => circ(x, y, 1.2 + (i % 2) * 0.6, 'none', 'stroke="#c8ff80" stroke-width=".5" opacity=".7"')),
    stroke('M40 96q20 -16 50 -24M112 54q0 -14 8 -22', 1.2, '#ffffff', 'opacity=".55"'),
    specks(R, 30, 0, 10, 200, 110, '#c8ff90', 0.3, 0.9, 0.7),
  ]);
}

/* ------------------------------------------------------------------ halfling */

/** Multicolor Halfling: a small, cheerful, curly-haired barefoot halfling with a bulging pack, bedroll and dangling pan strides away from a round green door in a grassy hill, the door twice his height, waving with one hand and planting a walking stick with the other, golden-white morning light on one side and green hills on the other. */
export function nhalflingm() {
  const R = rng(28501);
  const gy = 120, X = 86, s = 1.35;
  /* side view facing right in its own frame, feet on y = 0, about 36 tall */
  const hx = 2, hy = -29.5;
  let d = '';
  d += taper([[-1, -13, 4.6], [-4, -7, 3.6], [-6, -2, 3]]) + smooth([[-8.4, 0], [-8, -2.8], [-5, -3.6], [-0.6, -2.4], [1, 0, 0]]);
  d += taper([[0, -24, 3], [4, -20, 2.6], [10, -18, 2.2]]) + dot(10.4, -18, 1.7);
  d += smooth([[-3.6, -24], [-4.4, -18], [-2.6, -12], [3, -11], [6.4, -14], [6.6, -19], [4, -24], [0.4, -25.6]]);
  d += taper([[1, -24.6, 3.6], [1.6, -26.6, 3]]);
  d += smooth([[hx - 4.4, hy + 1], [hx - 4, hy - 3], [hx, hy - 4.6], [hx + 3.8, hy - 3], [hx + 4.6, hy - 0.6], [hx + 7, hy + 0.8, 0], [hx + 4.4, hy + 2], [hx + 3, hy + 4.2], [hx - 2, hy + 4]]);
  d += [[-3.6, -2.4], [-1.8, -4.2], [0.6, -4.8], [-4.6, 0], [-4, 2.6], [-2.2, -0.4]].map(([dx, dy]) => dot(hx + dx, hy + dy, 1.9)).join('');
  d += `M${P(hx - 0.6, hy)}l-1.6 -3.2l2.8 2.2Z`;
  d += taper([[1, -13, 4.6], [5, -7, 3.6], [6, -2, 3]]) + smooth([[3.4, 0], [3.8, -2.8], [7, -3.6], [11.2, -2.2], [13, 0, 0]]);
  d += taper([[2, -23, 3], [7, -28, 2.6], [12, -36, 2.2]]) + dot(12.3, -37, 1.8) + [-1, 0, 1].map((k) => taper([[12.3 + k * 1, -38, 0.9], [12.3 + k * 1.7, -40, 0.6]])).join('');
  const pack = smooth([[-3.6, -25], [-8, -25.6], [-11, -22], [-11.4, -16], [-9, -12.6], [-3.6, -13]]) + taper([[-11.6, -27.4, 3.6], [-3, -27.6, 3.6]]) + dot(-12, -14, 2.2) + taper([[-11.6, -16, 0.7], [-11, -19, 0.7]]);
  const tufts = 'M8 -3.2l.4 -1.4M9.6 -2.8l.6 -1.3M-5 -3.2l.2 -1.4M-3.4 -3l.6 -1.3';
  const L = (p) => [X + p[0] * s, gy + p[1] * s];
    const door = { x: 166, r: 25 }, dh = 36 * s * 2, dTop = gy - dh;
  const arch = (r, x0) => `M${x0 - r} ${gy}V${r1(dTop + r)}A${r} ${r} 0 0 1 ${x0 + r} ${r1(dTop + r)}V${gy}Z`;
  return svg(defs([[0, '#fffbe8'], [0.35, '#f8dc90'], [0.62, '#a8c878'], [1, '#2e6a34']], '#fff4c8', [], 1, 0.15), [
    rect('url(#sky)'), pool('sun', 26, 50, 80, '#fffbe0', 0.95), rays(26, 50, 10, 110, 24, '#fffbe0', 1, 0.4), circ(26, 50, 10, '#ffffff', 'filter="url(#soft)"'),
    path(cloud(70, 20, 22), '#fffaf0', 'opacity=".6" filter="url(#soft)"'),
    path('M-6 102Q40 96 80 100T150 92T206 86V146H-6Z', '#d8c878'), path('M60 104Q120 90 206 80V146H60Z', '#5a9a3a'),
    path('M-6 112Q30 106 70 110L96 120H-6Z', '#f0dca0', 'opacity=".8"'),
    oak(R, 100, 98, 12, '#3a6a2a'),
    path(`M112 ${gy}Q112 40 160 14Q186 4 210 8V${gy}Z`, '#3e7a30'), path('M112 120Q112 40 160 14Q186 4 210 8', 'none', 'stroke="#d8f090" stroke-width="1.2" opacity=".7"'),
    path(arch(door.r + 4, door.x), '#7a5a34'), path(arch(door.r, door.x), '#2e6a2a'),
    stroke(`M${door.x - 12} ${gy}V${r1(dTop + 8)}M${door.x - 4} ${gy}V${r1(dTop + 1.5)}M${door.x + 4} ${gy}V${r1(dTop + 1.5)}M${door.x + 12} ${gy}V${r1(dTop + 8)}`, 0.6, '#1e4a1e', 'opacity=".8"'),
    circ(door.x, gy - dh / 2, 2.6, '#f0d060'), pool('lamp', door.x - 34, dTop + 40, 12, '#ffd870', 0.8), circ(door.x - 34, dTop + 40, 3, '#ffe8a0'),
    pool('hero', X, gy - 20, 30, '#fff4c0', 0.6),
    g('filter="url(#rim)"', [path(`M-6 146V${gy}Q100 ${gy - 2} 206 ${gy}V146Z`, SIL), place(X, gy, s, [solid(pack + d)], true), stroke(`M${P(X - 16 * s, gy)}L${P(X - 6.6 * s, gy - 31 * s)}`, 1.4)]),
    place(X, gy, s, [stroke(tufts, 0.45, '#f0e0a0', 'opacity=".9"')], true),
    sparkles(R, 3, X - 26, gy - 62, X - 14, gy - 52, '#fffbe0', 1.8),
    specks(R, 20, 0, 0, 100, 110, '#fff6d8', 0.3, 0.9, 0.7), specks(R, 14, 110, 0, 200, 110, '#d8ff90', 0.3, 0.9, 0.6),
  ]);
}
