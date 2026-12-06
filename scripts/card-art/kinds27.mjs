// Creature kinds, part 27: Bears, Pilots, Djinn, Drones, Elders, Fungi, Hydras, Sorcerers and Boars, one clear rim-lit creature each.
import { svg, lin, blur, rect, path, g, circ, ridge, peaks, specks, smooth, rimFilter, rng, between, r1, moon, pine, blobPath, solid, eye } from './kit.mjs';
import { taper } from './anatomy.mjs';
import { cloud } from './pairs1.mjs';
import { fireGrad, flames, membraneWing } from './pairs2.mjs';
import { SIL, pool, fig, stroke, bolt, zap, beam, rays, sparkles, vortex } from './spellkit.mjs';
import { hero } from './pw5.mjs';

const defs = (stops, rim, extra = [], x2 = 0, y2 = 1) => [lin('sky', stops, x2, y2), fireGrad(), rimFilter('rim', rim, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), ...extra];
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
const P = (x, y) => `${r1(x)} ${r1(y)}`;
const D2R = Math.PI / 180;
/** Wraps parts in a local frame moved to (x, y), rotated by deg, scaled by s and mirrored when dir is -1. */
const at = (x, y, s, dir, kids, deg = 0) => `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(deg)}) scale(${r1(s * dir * 100) / 100} ${r1(s * 100) / 100})">${kids}</g>`;
/** Maps a point from a part's own frame (facing right) to the picture: scaled, flipped (f = -1 faces left), rotated, moved. */
const T = (x, y, deg, s, f = 1) => (px, py) => { const a = deg * D2R, X = px * s * f, Y = py * s; return [x + X * Math.cos(a) - Y * Math.sin(a), y + X * Math.sin(a) + Y * Math.cos(a)]; };
const tf = (x, y, deg, s, f = 1) => `transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(deg)}) scale(${r1(s * f * 100) / 100} ${r1(s * 100) / 100})"`;
const rotPts = (pts, cx, cy, deg) => { const a = deg * D2R; return pts.map(([x, y, t]) => [cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a), t]); };
const motes = (R, n, x0, y0, x1, y1, c) => specks(R, n, x0, y0, x1, y1, c, 0.3, 1.1);
const glowLine = (d, w, glowC, core, op = 0.55) => stroke(d, w * 3, glowC, `opacity="${op}" filter="url(#glow)"`) + stroke(d, w, core);
const tree = (R, x, y, h, fill) => { const t = h * 0.06; let d = `M${P(x - t, y)}L${P(x - t * 0.6, y - h * 0.5)}L${P(x - h * 0.2, y - h * 0.72)}L${P(x - h * 0.17, y - h * 0.75)}L${P(x, y - h * 0.58)}L${P(x + h * 0.16, y - h * 0.8)}L${P(x + h * 0.19, y - h * 0.77)}L${P(x + t * 0.6, y - h * 0.5)}L${P(x + t, y)}Z`; for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; d += blobPath(x + Math.cos(a) * h * 0.24, y - h * 0.78 + Math.sin(a) * h * 0.15, h * between(R, 0.1, 0.15)); } d += blobPath(x, y - h * 0.82, h * 0.18); return path(d, fill); };
/** A horned dragon head facing right, origin where the neck joins: long snout, swept-back horns, cheek frills, fangs; open = 0..1 drops the lower jaw. */
const dragonHead = (open = 0, horn = 1) => {
  const upper = smooth([[0, 5], [-2, -1], [2, -6], [9, -7.5], [15, -6.2], [22, -4.4], [28, -3], [30, -1, 0], [28, 1], [19, 1.6], [9, 3]]);
  const jaw = smooth(rotPts([[3, 3], [10, 2.4], [20, 2.4], [27, 2.2, 0], [24, 4.4], [14, 5.8], [5, 7]], 4, 3, open * 26));
  const fangs = 'M24 1l1 3.2 1-3.4ZM19 1.4l1 2.8 1-2.8Z' + (open > 0.2 ? smooth(rotPts([[21, 2.6, 0], [22, -0.6, 0], [23, 2.6, 0]], 4, 3, open * 26)) : '');
  const horns = taper([[3, -5, 3.6], [-4 * horn, -9 * horn - 1, 2.6], [-11 * horn, -11 * horn, 1.2], [-15 * horn, -9.5 * horn, 0.3]]) + taper([[7, -6.5, 2.6], [4, -11 * horn, 1.8], [1, -15 * horn, 0.4]]);
  const frills = 'M2 3L-7 6.5L1 7.5ZM1 -1L-7 -1.5L0 2.5ZM6 6L0 11L8 7Z';
  return upper + jaw + fangs + horns + frills;
};
/** Where the eye and the throat of a dragonHead sit, in its own frame. */
const DH_EYE = [12, -3.2], dhMouth = (open) => [26, 1.6 + open * 4.5];

/** Three hooked claws from a foot, pointing along dir (1 right, -1 left). */
const toes = (x, y, dir, s = 1) => [0, 1, 2].map((k) => taper([[x + dir * (k - 0.6) * 1.3 * s, y - 0.6 * s, 2.2 * s], [x + dir * (1.8 + k * 1.3) * s, y + 0.6 * s, 1.3 * s], [x + dir * (2.8 + k * 1.3) * s, y + 1.6 * s, 0.25 * s]])).join('');
/** A limb (points [x, y, width], hip to foot) ending in claws. */
const limb = (pts, dir, s = 1) => { const [x, y] = pts[pts.length - 1]; return taper(pts) + toes(x, y, dir, s); };
/** Triangular spines along the upper edge of a centerline of [x, y, width] points. */
const spines = (pts, h, every = 1) => { let d = ''; for (let i = 0; i < pts.length - 1; i += every) { const [ax, ay, aw] = pts[i], [bx, by] = pts[i + 1]; const tx = bx - ax, ty = by - ay, n = Math.hypot(tx, ty) || 1; let nx = ty / n, ny = -tx / n; if (ny > 0 || (ny === 0 && nx < 0)) { nx = -nx; ny = -ny; } const mx = (ax + bx) / 2, my = (ay + by) / 2, w = aw / 2 - 0.6, ux = tx / n, uy = ty / n, bw = Math.min(n * 0.4, 3.2); d += `M${r1(mx + nx * w - ux * bw)} ${r1(my + ny * w - uy * bw)}L${r1(mx + nx * (w + h) + ux * bw * 0.6)} ${r1(my + ny * (w + h) + uy * bw * 0.6)}L${r1(mx + nx * w + ux * bw)} ${r1(my + ny * w + uy * bw)}Z`; } return d; };
/** Densify a centerline so spines can be spaced evenly. */
const dense = (pts, k = 3) => { const out = []; for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < k; j++) { const t = j / k; out.push(pts[i].map((v, q) => v + (pts[i + 1][q] - v) * t)); } out.push(pts[pts.length - 1]); return out; };
/** An arrow-head spade at the end of a tail. */
const spade = (x, y, deg, s) => { const P = T(x, y, deg, s); const p = [[0, 0], [2, -3.5], [8, 0], [2, 3.5]].map(([a, b]) => P(a, b)); return `M${p.map((q) => q.map(r1).join(' ')).join('L')}Z`; };
const bearS = (x, y, s, flip) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">${solid(smooth([[-22, 4], [-22, -10], [-8, -18], [8, -18], [16, -12], [18, 2], [4, 8], [-14, 8]]) + smooth([[12, -14], [20, -20], [28, -18], [34, -12], [38, -9], [34, -5], [24, -4], [14, -6]]) + 'M19 -20a3.4 3.4 0 1 0 .01 0ZM25 -21a3 3 0 1 0 .01 0Z' + taper([[12, 4, 7], [16, 12, 5], [18, 16, 4]]) + taper([[2, 6, 7], [0, 12, 5], [-2, 16, 4]]) + taper([[-14, 4, 8], [-18, 12, 5.4], [-20, 16, 4]]) + taper([[-6, 6, 8], [-6, 12, 5.4], [-4, 16, 4]]), SIL)}</g>`;
const clipTop = (id, y, kids) => `<clipPath id="${id}"><rect x="-10" y="-10" width="220" height="${r1(y + 10)}"/></clipPath><g clip-path="url(#${id})">${kids}</g>`;
/** A nose and chin on the side of the head the figure faces (dir 1 right, -1 left). */
const face = (b, d = 1) => { const u = b.unit, [hx, hy] = b.head; return `M${P(hx + d * u * 0.28, hy - u * 0.3)}L${P(hx + d * u * 0.56, hy + u * 0.06)}L${P(hx + d * u * 0.34, hy + u * 0.14)}L${P(hx + d * u * 0.4, hy + u * 0.3)}L${P(hx + d * u * 0.22, hy + u * 0.5)}Z`; };

/* ------------------------------------------------------------------ Bear */

/** Bear, green: a great brown bear stands on all fours on a mossy riverbank in a sunlit old forest, head up and scenting the air, light beams falling through the canopy. */
export function nbearg() {
  const R = rng(27101);
  return svg(defs([[0, '#0c2a12'], [0.5, '#3f7a2c'], [1, '#e6dc8a']], '#eaffb0'), [
    rect('url(#sky)'), pool('sun', 140, 34, 72, '#fff2a0', 0.85),
    beam(150, -4, 124, 124, 6, 26, '#fff6c0', 0.25), beam(64, -4, 74, 124, 4, 14, '#fff6c0', 0.18),
    g('filter="url(#soft)" opacity=".55"', [tree(R, 34, 112, 84, '#2c5a26'), tree(R, 172, 110, 72, '#2c5a26'), pine(112, 106, 52, '#335f2a'), pine(70, 108, 40, '#3a6a2e')]),
    tree(R, -6, 140, 150, '#0c2210'), tree(R, 210, 138, 136, '#0c2210'),
    ground(121, '#1c3a16'), path('M-6 126Q60 122 110 127T206 125V146H-6Z', '#6aa0a0', 'opacity=".55"'),
    stroke('M10 130h30M70 134h40M130 131h44', 0.7, '#e8fff0', 'opacity=".55"'),
    g('filter="url(#rim)"', [path('M40 124Q60 114 100 116Q140 112 176 124Z', SIL), bearS(90, 98.5, 1.75, 1)]),
    eye(90 + 27 * 1.75, 98.5 - 14.5 * 1.75, 1, '#ffe04a'),
    path(Array.from({ length: 18 }, () => { const x = between(R, 0, 200); return taper([[x, 124, 1.6], [x + between(R, -2, 2), 124 - between(R, 4, 9), 0.3]]); }).join(''), '#0c2410'),
    sparkles(R, 8, 20, 20, 190, 100, '#f8ffd0', 2), motes(R, 26, 0, 0, 200, 118, '#f4ffc0'),
  ]);
}

/* ------------------------------------------------------------------ Pilots */

/** A leather flying cap over the head and the frame of a pair of goggles pushed up on the brow; returns the silhouette and where the lens sits. */
const capGoggles = (b, d = 1) => { const u = b.unit, [hx, hy] = b.head; const lc = [hx + d * u * 0.3, hy - u * 0.4]; return { d: smooth([[hx - d * u * 0.42, hy + u * 0.72], [hx - d * u * 0.72, hy + u * 0.1], [hx - d * u * 0.62, hy - u * 0.52], [hx - d * u * 0.2, hy - u * 0.8], [hx + d * u * 0.32, hy - u * 0.74], [hx + d * u * 0.6, hy - u * 0.4], [hx + d * u * 0.1, hy - u * 0.2], [hx - d * u * 0.12, hy + u * 0.66]]) + blobPath(lc[0], lc[1], u * 0.3), lens: lc, r: u * 0.21 }; };
const lensGlow = (G, c = '#ffd36a') => circ(G.lens[0], G.lens[1], G.r * 3, c, 'opacity=".5" filter="url(#glow)"') + circ(G.lens[0], G.lens[1], G.r, c) + circ(G.lens[0] - G.r * 0.3, G.lens[1] - G.r * 0.3, G.r * 0.35, '#ffffff');
/** A long scarf knotted at the neck and streaming back in the wind toward d. */
const scarf = (b, d = -1, wav = 1) => { const u = b.unit, x = b.head[0], y = b.shoulderY - u * 0.15; return taper([[x, y, u * 0.6], [x + d * u * 1.2, y + u * 0.1 * wav, u * 0.5], [x + d * u * 2.4, y - u * 0.4 * wav, u * 0.42], [x + d * u * 3.6, y + u * 0.05, u * 0.34], [x + d * u * 4.6, y - u * 0.35 * wav, u * 0.14]]) + taper([[x + d * u * 0.3, y + u * 0.2, u * 0.44], [x + d * u * 1.4, y + u * 0.6, u * 0.36], [x + d * u * 2.6, y + u * 0.4 * wav, u * 0.26], [x + d * u * 3.3, y + u * 0.7, u * 0.1]]); };

/** Pilot, white: a goggled aviator stands at the wheel of a small airship skiff, pointing ahead, the long gas envelope above him and golden clouds and sunlit plains far below. */
export function npilotw() {
  const R = rng(27201);
  const b = hero(98, 114, 50, { build: 1, armL: [0.6, 0.8, 1.0, 1.3], armR: [0.9, -0.3, 2.0, -1.0] });
  const G = capGoggles(b, 1);
  const hull = smooth([[42, 88], [100, 92], [158, 86], [168, 80, 0], [160, 96], [140, 108], [72, 109], [52, 101]]);
  const env = 'M44 30a56 16 0 1 0 112 0a56 16 0 1 0 -112 0Z' + 'M52 26L34 13L40 30L34 47L52 34Z' + 'M86 44h28l-4 5h-20Z';
  const ropes = 'M62 43L58 90M74 45L70 91M126 45L130 91M140 43L146 89';
  const wheel = `M${P(79, 86)}m-5 0a5 5 0 1 0 10 0a5 5 0 1 0 -10 0Zm1.2 0a3.8 3.8 0 1 1 7.6 0a3.8 3.8 0 1 1 -7.6 0Z` + 'M78.4 80h1.2v12h-1.2ZM73 85.4h12v1.2h-12Z' + 'M78 88h2v4h-2Z';
  const prop = 'M38 92h6v8h-6Z' + 'M36 95h4v2h-4Z';
  const flag = 'M163 82V64h1.2v18Z' + 'M164 64L178 67L172 70L178 73L164 74Z';
  return svg(defs([[0, '#5a78b8'], [0.45, '#f0c890'], [1, '#fff4d8']], '#fff2c8'), [
    rect('url(#sky)'), pool('sun', 176, 62, 60, '#fff6d0', 0.9), circ(176, 62, 9, '#fffbe8'), rays(176, 62, 12, 70, 18, '#fff8e0', 1, 0.3),
    path(cloud(24, 64, 16) + cloud(150, 116, 22) + cloud(40, 118, 18), '#fff6e8', 'opacity=".7" filter="url(#soft)"'),
    ridge(R, 122, 4, 8, '#d0a878'), ridge(R, 131, 3, 9, '#a88058'),
    path('M30 122V112h3v-6l2-4 2 4v6h3v10Z', '#8a6a50'), path('M178 124v-8h2v-4l1.5-3 1.5 3v4h2v8Z', '#8a6a50'),
    g('filter="url(#rim)"', [path(env, SIL), stroke(ropes, 0.8), clipTop('pw', 95, fig(b) + path(G.d + face(b, 1), SIL) + solid(scarf(b, -1))), path(wheel, SIL, 'fill-rule="evenodd"'), path(hull + prop + flag, SIL)]),
    stroke('M60 22Q100 14 140 22M56 34Q100 42 144 34', 0.6, '#ffe8b0', 'opacity=".5"'), stroke('M54 97Q100 101 152 93', 0.6, '#ffe8b0', 'opacity=".55"'),
    `<ellipse cx="34" cy="96" rx="1.6" ry="9" fill="#fff0c8" opacity=".45"/>`, lensGlow(G),
    path('M164 64L178 67L172 70L178 73L164 74Z', '#f4d070', 'opacity=".6"'),
    sparkles(R, 8, 10, 10, 190, 80, '#fffbe8', 2), motes(R, 20, 0, 0, 200, 120, '#fff8e0'),
  ]);
}

/** Pilot, red: a goggled aviator in a rattling propeller biplane climbs steeply over erupting volcanoes, scarf streaming, black exhaust smoke trailing behind. */
export function npilotr() {
  const R = rng(27202);
  const plane = taper([[-62, -2, 4], [-40, -2, 8], [-14, -3, 13], [18, -3, 15], [40, -3, 13], [53, -3, 9]])
    + 'M-56 -4L-67 -21L-60 -21L-46 -4Z' + taper([[-66, 0, 2.4], [-50, 0, 2.4]])
    + taper([[-16, -31, 3.4], [34, -31, 3.4]]) + taper([[-12, 6, 3.6], [32, 6, 3.6]])
    + taper([[-6, -31, 1.3], [-4, 6, 1.3]]) + taper([[24, -31, 1.3], [26, 6, 1.3]])
    + taper([[10, 4, 1.6], [7, 16, 1.4]]) + taper([[18, 4, 1.6], [9, 16, 1.4]]) + 'M3 17a4 4 0 1 0 8 0a4 4 0 1 0 -8 0Z'
    + blobPath(56, -3, 2.6) + 'M55 -3l2 -14 1.5 0 -1 14ZM55 -3l1 14 1.5 0 -.5 -14Z';
  const pilot = smooth([[-11, -5], [-12, -12], [-8, -15.5], [-2, -15.5], [1, -12], [1, -5]]) + blobPath(-4.5, -19.5, 4.2)
    + smooth([[-8.6, -17], [-8.8, -21], [-6, -24.2], [-2, -24], [0, -21.5], [-3, -20.5], [-6, -16]]) + blobPath(-1.4, -21.4, 1.8) + 'M-1 -20l2.2 1.2-1.6 1.6Z'
    + taper([[-2, -12, 2.8], [3, -9, 2.2], [7, -7, 1.6]])
    + taper([[-7, -15, 2.8], [-15, -17.5, 2.4], [-23, -14.5, 2], [-31, -18.5, 1.5], [-39, -15, 0.6]]) + taper([[-8, -14, 2], [-16, -12.5, 1.6], [-24, -9.5, 0.6]]);
  const smoke = Array.from({ length: 9 }, (_, i) => blobPath(-50 - i * 9, 6 + i * 3.2 + Math.sin(i * 1.7) * 2, 3 + i * 1.1)).join('');
  const volc = 'M-6 146L20 118L34 112L44 116L70 132L100 124L118 104L126 100L134 104L156 122L180 114L206 124V146Z';
  return svg(defs([[0, '#22070a'], [0.5, '#9a2c10'], [1, '#ffae4a']], '#ffd8a0'), [
    rect('url(#sky)'), pool('lava', 126, 100, 60, '#ff7a2a', 0.8), pool('lava2', 34, 112, 34, '#ff9a3a', 0.6),
    path('M120 100Q110 70 130 48Q150 30 140 8Q166 30 150 58Q140 80 132 100Z', '#3a1410', 'opacity=".55" filter="url(#smoke)"'),
    path(volc, '#2a0a08'), path(flames(R, 7, 118, 134, 104, 8, 20, 3, 5), 'url(#fire)'), path(flames(R, 4, 30, 40, 114, 5, 12, 2, 4), 'url(#fire)'),
    stroke('M126 102Q118 116 122 132M130 102Q140 116 136 128', 1.4, '#ff8a2a', 'opacity=".85" filter="url(#soft)"'),
    at(104, 64, 1.25, 1, path(smoke, '#1c0c0a', 'opacity=".75" filter="url(#soft)"') + path(flames(R, 3, 26, 34, 8, 3, 6, 1.5, 2.5), 'url(#fire)', 'transform="rotate(100 30 6)"'), -12),
    at(104, 64, 1.25, 1, g('filter="url(#rim)"', [solid(pilot), solid(plane)]), -12),
    at(104, 64, 1.25, 1, `<ellipse cx="57" cy="-3" rx="2.2" ry="16" fill="#ffe0a0" opacity=".3"/>` + circ(-1.4, -21.4, 3.6, '#ffd36a', 'opacity=".5" filter="url(#glow)"') + circ(-1.4, -21.4, 1.1, '#ffd36a') + stroke('M-14 -2H36', 0.5, '#ffb070', 'opacity=".5"'), -12),
    sparkles(R, 8, 10, 10, 190, 110, '#ffe8b0', 1.8), motes(R, 30, 0, 0, 200, 130, '#ffc070'),
  ]);
}

/** Pilot, multicolor: a goggled aviator hangs from the control bar of a ribbed glider wing, soaring from golden sunrise fields on one side toward a stormy blue sea on the other. */
export function npilotm() {
  const R = rng(27203);
  const b = hero(100, 106.5, 40, { build: 0.95, stance: 0.25, armL: [0.3, -1.3, 0.5, -2.6], armR: [0.3, -1.3, 0.5, -2.6] });
  const G = capGoggles(b, 1);
  const wing = 'M18 42Q56 18 100 13Q144 18 182 42L174 44Q140 31 100 30Q60 31 26 44Z';
  const frame = 'M100 30L88 62M100 30L112 62M86 62H114M100 13V30';
  return svg(defs([[0, '#f6c870'], [0.42, '#e8c8a0'], [0.6, '#8aa0c0'], [1, '#1a3e80']], '#fff4dc', [], 1, 0), [
    rect('url(#sky)'), pool('sun', 26, 74, 60, '#fff2b0', 0.9), circ(26, 74, 9, '#fffbe8'), rays(26, 74, 12, 64, 16, '#fff6d0', 1, 0.3),
    pool('storm', 176, 70, 50, '#6ab0ff', 0.45), path(cloud(170, 60, 22) + cloud(194, 40, 16), '#2a4470', 'opacity=".8" filter="url(#soft)"'),
    zap(bolt(176, 66, 186, 112, 27231, 6, 5), 1, '#8ac8ff', '#f4faff'),
    path(cloud(46, 108, 14), '#fff6e0', 'opacity=".6" filter="url(#soft)"'),
    path('M-6 124Q30 118 70 122Q96 124 104 126V146H-6Z', '#c8a05a'), path('M96 126Q140 120 206 124V146H96Z', '#2a5a8a'),
    stroke('M8 130h20M36 134h26M14 138h24', 0.6, '#fff0b0', 'opacity=".6"'), stroke('M112 130q6 -2 12 0t12 0M150 134q6 -2 12 0t12 0M124 139q6 -2 12 0t12 0', 0.7, '#cfeaff', 'opacity=".7"'),
    path('M40 124v-8h2v-5l2-3 2 3v5h2v8Z', '#8a6a40'),
    g('filter="url(#rim)"', [path(wing, SIL), stroke(frame, 1.3), fig(b), path(G.d + face(b, 1), SIL), solid(scarf(b, -1, 1.2))]),
    stroke('M40 34Q70 30 70 30M60 26L66 32M100 14V30M80 18L84 30M120 18L116 30M140 22L134 31M160 30L152 35M40 33L48 36', 0.5, '#ffe8c0', 'opacity=".55"'),
    lensGlow(G, '#ffe080'), sparkles(R, 6, 10, 10, 90, 100, '#fffbe8', 2), sparkles(R, 5, 120, 10, 190, 100, '#d8f0ff', 1.6), motes(R, 24, 0, 0, 200, 120, '#fff4e0'),
  ]);
}

/* ------------------------------------------------------------------ Djinn */

/** Djinn, blue: a broad-chested genie rises from an oil lamp on a moonlit dune, his lower body a swirling smoke tail, one palm held out and the other raising an orb of blue storm-light. */
export function ndjinnu() {
  const R = rng(27301);
  const b = hero(118, 92, 70, { build: 1.45, stance: 0.5, armL: [1.1, 0.5, 2.3, 0.0], armR: [0.6, -1.0, 1.0, -2.2] });
  const u = b.unit, [hx, hy] = b.head;
  const tail = taper([[118, b.hipY - 4, 26], [117, 70, 21], [108, 84, 15], [94, 96, 10], [82, 105, 6], [75, 110, 3]]);
  const lamp = smooth([[42, 117], [47, 111.5], [58, 109.5], [66, 110], [72, 109], [76, 107.5, 0], [73, 112], [66, 117], [56, 119.5]]) + taper([[62, 112, 3.6], [70, 109.5, 2.4], [76, 107.6, 1.4]]) + blobPath(53, 108.5, 3.6) + blobPath(53, 104.5, 1.3)
    + taper([[46, 112, 1.6], [40, 108.5, 1.6], [37, 112.5, 1.5], [43, 116.5, 1.6]]) + 'M50 119h12l2 3h-16Z';
  const knot = blobPath(hx + u * 0.05, hy - u * 0.85, u * 0.32) + taper([[hx + u * 0.1, hy - u * 0.95, u * 0.26], [hx + u * 0.8, hy - u * 1.3, u * 0.22], [hx + u * 1.5, hy - u * 0.9, u * 0.17], [hx + u * 1.9, hy - u * 0.1, u * 0.1], [hx + u * 2.4, hy + u * 0.3, u * 0.04]]);
  const ears = `M${P(hx + u * 0.6, hy - u * 0.05)}L${P(hx + u * 1.1, hy - u * 0.55)}L${P(hx + u * 0.6, hy + u * 0.3)}Z`;
  const goatee = smooth([[hx - u * 0.42, hy + u * 0.3], [hx - u * 0.3, hy + u * 1.3, 0], [hx + u * 0.1, hy + u * 0.5]]);
  const wrist = (s) => { const E = b.elbows[s], Hd = b.hands[s]; return [E[0] + (Hd[0] - E[0]) * 0.72, E[1] + (Hd[1] - E[1]) * 0.72]; };
  const orb = [b.hands.R[0] + 1, b.hands.R[1] - 6];
  return svg(defs([[0, '#050a24'], [0.55, '#1c3c80'], [1, '#6aa0d0']], '#a8e0ff'), [
    rect('url(#sky)'), moon(34, 26, 9, '#e8f4ff'), specks(R, 40, 0, 0, 200, 70, '#e8f4ff', 0.2, 0.8),
    path('M-6 104Q20 98 40 104T100 100Q130 96 160 104T206 100V146H-6Z', '#24406a', 'opacity=".75"'),
    path('M150 100v-8a6 6 0 0 1 12 0v8ZM166 100v-12a5 5 0 0 1 10 0v12ZM180 100v-6a4 4 0 0 1 8 0v6ZM160 82v-6h1v6Z', '#1a2c52'),
    pool('lampglow', 72, 108, 34, '#8ad0ff', 0.7), pool('djinnglow', 118, 50, 60, '#4a90ff', 0.5),
    path('M-6 122Q50 112 100 120T206 118V146H-6Z', '#0e1a34'), stroke('M-6 122Q50 112 100 120T206 118', 0.7, '#a8d8ff', 'opacity=".5"'),
    path(tail, '#6ab4ff', 'opacity=".35" filter="url(#smoke)"'),
    g('filter="url(#rim)"', [clipTop('dj', b.hipY, fig(b)), path(tail, SIL), path(knot + ears + goatee + face(b, -1), SIL), solid(lamp)]),
    stroke('M118 66q-14 6 -8 14t-8 14M104 88q-10 6 -16 12', 1.1, '#a8e4ff', 'opacity=".55" filter="url(#soft)"'),
    ...['L', 'R'].map((s) => { const w = wrist(s); return circ(w[0], w[1], u * 0.38, '#ffd36a', 'opacity=".9"') + circ(w[0], w[1], u * 0.24, SIL); }),
    eye(hx - u * 0.25, hy - u * 0.08, 1, '#e8f8ff', -1),
    circ(orb[0], orb[1], 11, '#6ac8ff', 'opacity=".55" filter="url(#glow)"'), circ(orb[0], orb[1], 5, '#e8f8ff'), vortex(orb[0], orb[1], 9, '#bfeaff', 4, 0.8),
    sparkles(R, 5, b.hands.L[0] - 10, b.hands.L[1] - 14, b.hands.L[0] + 4, b.hands.L[1] - 2, '#e8f8ff', 1.6),
    sparkles(R, 6, 20, 10, 190, 100, '#e8f4ff', 1.6), motes(R, 18, 50, 40, 140, 118, '#bfe6ff'),
  ]);
}

/* ------------------------------------------------------------------ Drone */

/** A small drone facing right in its own frame: a hunched shell, a one-eyed head, a curled abdomen, thin dangling legs and two short wing fins. */
const DRONE = smooth([[-15, 0], [-14, -9], [-6, -15], [5, -15], [13, -9], [16, 0], [10, 7], [-9, 7]])
  + smooth([[10, -4], [17, -6.5], [22.5, -2], [22.5, 5], [17, 9], [11, 6]])
  + taper([[20, 6, 1.4], [23, 11, 1], [21, 15, 0.5]]) + taper([[16, 7, 1.4], [16, 12, 1], [13, 15, 0.5]])
  + taper([[-13, -2, 6], [-20, 2, 4], [-23, 8, 2.4], [-21, 13, 0.8]])
  + [[-8, 0.6], [-2, -0.4], [4, 0.4], [9, -0.6]].map(([x, k]) => taper([[x, 5, 2.4], [x + 3 * k + 1, 11, 1.6], [x - 1, 16, 1.1], [x - 3, 18.5, 0.4]])).join('')
  + taper([[-3, -13, 2.2], [-6, -17, 1.4]]) + taper([[2, -14, 2.2], [1, -18, 1.4]])
  + 'M-8 -14l1 -4 2 3ZM-2 -15l1.5 -4 1.5 4ZM4 -14.5l2 -3.5 1 4Z';

/** Two long translucent insect wings swept back from the shell, in the drone's frame. */
const droneWings = (fill, op, vein) => path('M-5 -16Q-24 -30 -38 -26Q-30 -18 -6 -13ZM0 -17Q-12 -36 -26 -38Q-22 -26 -2 -14Z', fill, `opacity="${op}"`) + stroke('M-5 -15Q-22 -24 -34 -25M-1 -16Q-12 -30 -24 -35', 0.5, vein, 'opacity=".7"');

/** Drone, colorless: a small one-eyed servant creature hovers in a cold pale ruin, thin legs dangling, while the rest of its mindless swarm drifts through the grey light behind it. */
export function ndronec() {
  const R = rng(27401);
  const swarm = Array.from({ length: 14 }, (_, i) => { const x = between(R, 8, 192), y = between(R, 10, 96), s = between(R, 0.28, 0.6), dir = R() < 0.5 ? -1 : 1; return (Math.abs(x - 100) < 44 && y > 24) ? '' : at(x, y, s, dir, droneWings('#c8d4e0', 0.35, '#1a1d22') + path(DRONE, '#16191e') + circ(19, 1, 2.2, '#c8f0ff'), between(R, -15, 15)); }).join('');
  const col = (x, top, w) => `M${P(x - w / 2, 124)}V${top}l${r1(w * 0.3)} -3 ${r1(w * 0.3)} 4 ${r1(w * 0.4)} -2V124Z`;
  return svg(defs([[0, '#15171c'], [0.55, '#545c68'], [1, '#c6ccd2']], '#e0f2ff'), [
    rect('url(#sky)'), pool('pale', 100, 64, 70, '#e8f2ff', 0.6), beam(120, -4, 100, 124, 8, 30, '#f0f6ff', 0.18),
    path('M14 124V60a22 22 0 0 1 44 0V124H50V64a14 14 0 0 0 -28 0V124Z', '#3a404a', 'opacity=".75"'), path(col(150, 70, 12) + col(172, 88, 10) + col(188, 56, 9), '#3a404a', 'opacity=".75"'),
    g('opacity=".9"', [swarm]),
    ground(124, '#1e2228'), stroke('M-6 124H206', 0.6, '#e0ecf8', 'opacity=".45"'), path('M60 124l8 -4 6 2 4 -3 10 5ZM130 124l6 -3 5 1 8 2Z', '#2c3038'),
    `<ellipse cx="102" cy="127" rx="26" ry="2.6" fill="#000" opacity=".4"/>`,
    at(98, 70, 2.2, 1, `<g transform="translate(-2 -15) scale(.55) translate(2 15)">${droneWings('#e0f0ff', 0.35, '#e8f6ff')}</g>`),
    g('filter="url(#rim)"', [at(98, 70, 2.2, 1, path(DRONE, SIL))]),
    at(98, 70, 2.2, 1, circ(19, 1, 6, '#9ae6ff', 'opacity=".5" filter="url(#glow)"') + circ(19, 1, 2.4, '#d8f8ff') + circ(19, 1, 0.9, '#0b0a0c') ),
    stroke('M70 40q-6 -6 -2 -12M128 40q6 -6 2 -12', 0.6, '#dff2ff', 'opacity=".4"'),
    sparkles(R, 5, 20, 10, 190, 100, '#f0f8ff', 1.4), motes(R, 24, 0, 0, 200, 120, '#e8f2ff'),
  ]);
}

/* ------------------------------------------------------------------ Elder */

/** Elder, multicolor: an ancient elder dragon perches on a lonely peak under a sky split between blue night, violet dusk and red fire, long horns swept back, a beard of tendrils hanging from its chin, gazing down on a tiny castle far below. */
export function nelderm() {
  const R = rng(27501);
  const torso = taper([[86, 92, 20], [104, 86, 26], [124, 90, 20]]);
  const neckC = [[90, 88, 17], [80, 74, 13], [74, 60, 11], [75, 48, 9.5], [81, 40, 8.5]];
  const H = [81, 40, -8, 1.3, -1], open = 0.15;
  const M = T(...H);
  const tailC = [[124, 92, 15], [140, 98, 11], [152, 110, 8], [150, 122, 5], [138, 130, 3]];
  const legs = limb([[92, 94, 12], [86, 102, 8], [80, 106, 5]], -1, 1.1) + limb([[120, 94, 13], [126, 102, 8], [122, 110, 5]], 1, 1.1);
  const WN = membraneWing(110, 82, 60, 40, 1);
  const chin = M(6, 7), snout = M(24, 2);
  const beard = taper([[...chin, 4], [chin[0] - 1, chin[1] + 8, 3], [chin[0] + 2, chin[1] + 16, 2], [chin[0] - 1, chin[1] + 24, 0.6]]) + taper([[chin[0] - 4, chin[1] - 1, 3], [chin[0] - 7, chin[1] + 8, 2], [chin[0] - 6, chin[1] + 15, 0.5]])
    + taper([[...snout, 1.4], [snout[0] - 6, snout[1] + 8, 1.1], [snout[0] - 4, snout[1] + 18, 0.8], [snout[0] - 9, snout[1] + 26, 0.3]]);
  const peak = 'M24 146L66 114L84 104L102 98L118 102L134 112L182 146Z';
  return svg(defs([[0, '#122c6a'], [0.48, '#3a1c52'], [0.72, '#7a2a3a'], [1, '#e0602a']], '#ffe2c0', [], 1, 0), [
    rect('url(#sky)'), moon(28, 24, 8, '#e0ecff'), specks(R, 40, 0, 0, 120, 70, '#e0ecff', 0.2, 0.8),
    pool('fire', 186, 90, 60, '#ff8a3a', 0.7), pool('halo', 60, 40, 40, '#d8b8ff', 0.5), rays(60, 40, 18, 56, 16, '#f4e4ff', 0.8, 0.3),
    peaks(R, 130, 10, 26, 6, '#2a1838', 'opacity=".8"'),
    path('M14 130v-10h3v-6h2v-4l2-3 2 3v4h2v6h3v10Z', '#8a5a70'), path('M8 134h30v12H8Z', '#2a1838'), circ(22, 116, 1, '#ffd070'),
    g('filter="url(#rim)"', [path(peak, SIL), path(WN.skin, SIL), solid(taper(tailC) + spade(138, 130, 160, 1.1)), solid(legs), path(torso, SIL), solid(taper(neckC) + spines(dense(neckC), 3) + spines(dense([[86, 90, 20], [104, 84, 26], [124, 88, 20]]), 3) + spines(dense(tailC.slice(0, 3)), 2.4)), `<g fill="${SIL}"><path d="${dragonHead(open, 1.5)}" ${tf(...H)}/></g>`, solid(beard)]),
    stroke(WN.bones, 0.6, '#ffd8c0', 'opacity=".5"'),
    eye(...M(...DH_EYE), 1.1, '#fff2a0', -1),
    sparkles(R, 8, 10, 10, 190, 100, '#fff0e0', 1.8), motes(R, 26, 0, 0, 200, 120, '#ffe8d8'),
  ]);
}

/* ------------------------------------------------------------------ Fungus */

/** Fungus, green: a lumbering mushroom creature with a broad spotted cap, a thick stalk body and root feet trudges through a dim forest, spores drifting from its glowing gills. */
export function nfungusg() {
  const R = rng(27601);
  const cap = smooth([[-32, -48], [-24, -63], [0, -71], [24, -63], [32, -48], [18, -45.5], [0, -46.5], [-18, -45.5]]);
  const body = smooth([[-10, -47], [-14, -32], [-15, -16], [-11, -6], [11, -6], [15, -16], [14, -32], [10, -47]]);
  const feet = taper([[-8, -8, 8], [-11, -3, 6], [-16, 0, 3.4]]) + taper([[8, -8, 8], [11, -3, 6], [16, 0, 3.4]]) + taper([[-3, -6, 4], [-4, 0, 1.6]]) + taper([[-16, 0, 2], [-22, 1, 0.6]]) + taper([[16, 0, 2], [23, 1, 0.6]]);
  const arms = taper([[-12, -36, 7], [-22, -26, 5], [-25, -14, 3.8], [-23, -8, 2.2]]) + taper([[12, -36, 7], [23, -32, 5], [31, -40, 3.8], [33, -47, 2.2]]) + [-24, -22, -25].map((y, k) => taper([[-24 + k, -10, 1.4], [-27 + k * 2.2, -4, 0.5]])).join('');
  const shelves = 'M13 -24q9 -3 10 2q-6 0 -10 3ZM-13 -18q-8 -2 -9 2q5 0 9 2Z' + blobPath(-8, -42, 0) + 'M-26 -38q2 -6 5 0Z';
  const mini = (x, y, s) => smooth([[x - 6 * s, y - 6 * s], [x, y - 10 * s], [x + 6 * s, y - 6 * s], [x, y - 5 * s]]) + taper([[x, y - 6 * s, 2.4 * s], [x, y, 2.8 * s]]);
  const spots = [[-16, -58, 2.6], [-4, -64, 3], [10, -61, 2.4], [22, -54, 2], [-26, -51, 1.6], [2, -55, 1.8]];
  return svg(defs([[0, '#071a10'], [0.55, '#2a5a2a'], [1, '#a8c86a']], '#d8ffa0'), [
    rect('url(#sky)'), pool('glade', 100, 70, 70, '#c8f080', 0.55), beam(70, -4, 96, 124, 5, 20, '#f0ffc0', 0.2),
    g('filter="url(#soft)" opacity=".6"', [solid(taper([[20, 124, 14], [24, 40, 10], [22, -4, 8]]) + taper([[178, 124, 16], [176, 30, 10], [180, -4, 8]]) + taper([[150, 124, 8], [152, 40, 6], [150, -4, 5]]), '#1a3a1e')]),
    tree(R, -10, 130, 120, '#0a1e10'), tree(R, 214, 128, 110, '#0a1e10'),
    ground(122, '#152c14'), stroke('M-6 122H206', 0.6, '#d8ff9a', 'opacity=".45"'),
    g('filter="url(#rim)"', [at(100, 122, 1.4, 1, solid(cap + body + feet + arms + shelves)), solid(mini(40, 122, 1.4) + mini(52, 122, 0.9) + mini(156, 122, 1.2) + mini(166, 122, 0.8))]),
    at(100, 122, 1.4, 1, spots.map(([x, y, r]) => circ(x, y, r, '#b8e87a', 'opacity=".7"')).join('') + stroke('M-28 -47Q0 -42 28 -47', 1.6, '#e8ff80', 'opacity=".55" filter="url(#glow)"') + stroke('M-20 -46.5l1 2M-10 -46l.5 2M0 -46v2M10 -46l-.5 2M20 -46.5l-1 2', 0.6, '#e8ff9a', 'opacity=".7"') + circ(-5, -39, 1.4, '#f0ff80') + circ(5, -39, 1.4, '#f0ff80') + circ(-5, -39, 4, '#d8ff60', 'opacity=".4" filter="url(#glow)"') + circ(5, -39, 4, '#d8ff60', 'opacity=".4" filter="url(#glow)"')),
    specks(R, 40, 50, 10, 150, 60, '#e0ff9a', 0.4, 1.4, 0.8), sparkles(R, 6, 20, 10, 190, 100, '#f0ffc0', 1.6), motes(R, 20, 0, 60, 200, 120, '#d0ff90'),
  ]);
}

/* ------------------------------------------------------------------ Hydra */

/** Hydra, green: a five-headed hydra rises from a sunlit jungle river, each long neck ending in its own fanged serpent head, the heads fanned out hissing in every direction. */
export function nhydrag() {
  const R = rng(27701);
  const heads = [
    { neck: [[74, 102, 14], [58, 92, 11], [44, 80, 9], [36, 68, 7.5]], H: [36, 68, 12, 0.8, -1], open: 0.6 },
    { neck: [[86, 96, 14], [80, 78, 11], [68, 58, 9], [60, 44, 7.5]], H: [60, 44, -14, 0.8, -1], open: 0.2 },
    { neck: [[100, 94, 15], [103, 74, 11.5], [98, 52, 9.5], [100, 32, 8]], H: [100, 32, -34, 0.85, 1], open: 0.5 },
    { neck: [[114, 96, 14], [124, 78, 11], [134, 62, 9], [142, 50, 7.5]], H: [142, 50, 0, 0.8, 1], open: 0.15 },
    { neck: [[126, 102, 14], [144, 94, 11], [158, 84, 9], [164, 72, 7.5]], H: [164, 72, 16, 0.8, 1], open: 0.7 },
  ];
  const body = smooth([[54, 124], [60, 104], [80, 92], [120, 92], [140, 104], [148, 124]]);
  const necks = heads.map((h) => taper(h.neck) + spines(dense(h.neck, 2), 1.8)).join('');
  return svg(defs([[0, '#0a2410'], [0.5, '#3c7a2a'], [1, '#e6e090']], '#f0ffb0'), [
    rect('url(#sky)'), pool('sun', 100, 30, 70, '#fff2a0', 0.75), rays(100, 30, 14, 80, 20, '#fff8c0', 1, 0.25),
    g('filter="url(#soft)" opacity=".6"', [tree(R, 20, 112, 80, '#2a5626'), tree(R, 186, 110, 76, '#2a5626'), tree(R, 160, 112, 52, '#3a6a2e'), tree(R, 44, 114, 50, '#3a6a2e')]),
    tree(R, -14, 134, 130, '#0c2210'), tree(R, 216, 132, 124, '#0c2210'),
    path('M-6 114Q40 108 100 112T206 110V146H-6Z', '#20401c'),
    g('filter="url(#rim)"', [path(body, SIL), solid(necks), ...heads.map((h) => `<g fill="${SIL}"><path d="${dragonHead(h.open, 0.55)}" ${tf(...h.H)}/></g>`)]),
    path('M-6 118Q50 114 100 118T206 116V146H-6Z', '#5a8a6a', 'opacity=".7"'), stroke('M40 120q10 -2 20 0M80 122q14 -3 28 0M124 120q10 -2 20 0M20 128h30M120 130h40', 0.8, '#f0ffd0', 'opacity=".6"'),
    ...heads.map((h) => eye(...T(...h.H)(...DH_EYE), 0.8, '#fff04a', h.H[4])),
    sparkles(R, 8, 10, 10, 190, 100, '#f8ffd0', 1.8), motes(R, 26, 0, 0, 200, 118, '#f4ffc0'),
  ]);
}

/* ------------------------------------------------------------------ Sorcerers */

/** A tattered coat skirt from the waist to the knees, swept back toward d. */
const raggedCoat = (b, d = -1, len = 2.2) => { const u = b.unit, x = b.head[0], w = b.waistY - u * 0.3, k = b.hipY + u * len; let pts = [[x + u * 0.95, w], [x - u * 0.95, w], [x - u * 1.2 + d * u * 0.4, b.hipY + u * 0.6]]; for (let i = 0; i <= 5; i++) { const t = i / 5, xx = x - u * 1.4 + d * u * 1.6 * (1 - t) + u * 2.4 * t; pts.push([xx, k + (i % 2 ? -u * 0.5 : u * 0.1) - t * u * 0.6, 0]); } pts.push([x + u * 1.1, b.hipY + u * 0.5]); return `M${pts.map(([a, c]) => P(a, c)).join('L')}Z`; };
/** Wild hair whipping back from the head toward d like flame. */
const wildHair = (b, d = -1, lift = 0) => { const u = b.unit, [hx, hy] = b.head; return blobPath(hx - d * u * 0.08, hy - u * 0.32, u * 0.64) + [[-0.55, 1.15], [-0.15, 1.0], [0.25, 0.85]].map(([a, k]) => taper([[hx, hy + a * u * 0.8, u * 0.55], [hx + d * u * 1.0 * k, hy + a * u * 0.8 - u * (0.25 + lift), u * 0.36], [hx + d * u * 1.7 * k, hy + a * u * 0.9 - u * (0.1 + lift * 1.6), u * 0.2], [hx + d * u * 2.3 * k, hy + a * u * 1.1 - u * (0.35 + lift * 2), u * 0.05]])).join(''); };

/** Sorcerer, red: a wild-haired sorcerer braces on a volcanic ledge and thrusts both bare hands forward, a torrent of fire pouring straight from his palms with no book or staff. */
export function nsorcererr() {
  const R = rng(27801);
  const b = hero(60, 120, 70, { build: 1.05, stance: 1.2, armL: [-1.0, 0.7, -2.5, 0.9], armR: [1.2, 0.2, 2.7, -0.2] });
  const hL = b.hands.L, hR = b.hands.R;
  const cone = smooth([[hR[0] + 8, hR[1] - 2.5], [hR[0] + 30, hR[1] - 9], [hR[0] + 70, hR[1] - 18], [210, hR[1] - 30, 0], [210, hR[1] + 30, 0], [hR[0] + 60, hR[1] + 20], [hR[0] + 26, hR[1] + 12], [hL[0] + 8, hL[1] + 2.5]]);
  const torrent = (h, seed, len) => `<g transform="translate(${r1(h[0] + 5)} ${r1(h[1])}) rotate(90)">${path(flames(rng(seed), 6, -4, 4, 0, len * 0.5, len, 4, 8), 'url(#fire)')}</g>`;
  return svg(defs([[0, '#1e0606'], [0.55, '#8a2410'], [1, '#f4904a']], '#ffd8a8'), [
    rect('url(#sky)'), peaks(R, 114, 20, 44, 5, '#3a100c', 'opacity=".85"'), pool('lava', 30, 112, 36, '#ff7a2a', 0.6),
    path(flames(R, 6, 10, 50, 114, 6, 16, 2, 4), 'url(#fire)', 'opacity=".8"'),
    path('M-6 120L30 116L70 119L110 116L130 122L150 128L206 132V146H-6Z', '#140606'),
    pool('blaze', 150, 70, 70, '#ffb04a', 0.7),
    path(cone, '#ff6a1a', 'opacity=".45" filter="url(#smoke)"'),
    g('filter="url(#rim)"', [fig(b), path(raggedCoat(b, -1) + wildHair(b, -1, 0.15) + face(b, 1), SIL)]),
    path(cone, 'url(#fire)', 'opacity=".45" filter="url(#soft)"'), torrent(hR, 27811, 120), torrent(hL, 27812, 100),
    circ(hR[0] + 3, hR[1], 6, '#fff6c4', 'opacity=".8" filter="url(#glow)"'), circ(hL[0] + 3, hL[1], 5, '#fff6c4', 'opacity=".7" filter="url(#glow)"'),
    eye(b.head[0] + b.unit * 0.25, b.head[1] - b.unit * 0.05, 0.9, '#ffe04a'),
    sparkles(R, 10, 100, 20, 196, 110, '#fff0b0', 2), motes(R, 36, 60, 10, 200, 120, '#ffc070'),
  ]);
}

/** Sorcerer, multicolor: a sorcerer floats above a cliff where storm sea meets volcano, arms flung wide, blue lightning crackling from one hand and fire spiralling from the other. */
export function nsorcererm() {
  const R = rng(27802);
  const b = hero(100, 110, 60, { build: 1, stance: 0.3, armL: [1.3, -0.5, 2.6, -1.2], armR: [1.3, -0.5, 2.6, -1.2] });
  const u = b.unit, hL = b.hands.L, hR = b.hands.R;
  const sash = taper([[100 - u * 0.6, b.waistY, u * 0.4], [100 - u * 1.6, b.waistY + u * 1.4, u * 0.3], [100 - u * 2.4, b.waistY + u * 2.6, u * 0.1]]);
  const hair = wildHair(b, -1, 0.3);
  return svg(defs([[0, '#1a4a9a'], [0.45, '#4a3a6a'], [0.6, '#8a3a2a'], [1, '#f07a2a']], '#fff0e0', [], 1, 0), [
    rect('url(#sky)'), path(cloud(30, 30, 24) + cloud(10, 58, 16), '#1a2c52', 'opacity=".8" filter="url(#soft)"'),
    pool('volc', 180, 100, 50, '#ff8a2a', 0.8), path('M140 146L168 104L178 100L188 106L206 126V146Z', '#2a0c08'), path(flames(R, 5, 170, 188, 104, 6, 16, 2, 4), 'url(#fire)'),
    path('M-6 112Q20 106 46 112T96 110V146H-6Z', '#1a3a6a'), stroke('M6 118q6 -2 12 0t12 0M30 126q6 -2 12 0t12 0', 0.7, '#bfe6ff', 'opacity=".7"'),
    path('M70 146L76 126L96 122L126 124L136 146Z', '#140c12'), stroke('M76 126L96 122L126 124', 0.6, '#ffe0c0', 'opacity=".5"'),
    pool('under', 100, 118, 22, '#e0c0ff', 0.6),
    g('filter="url(#rim)"', [fig(b), path(sash + hair + raggedCoat(b, -1, 2.6), SIL)]),
    zap(bolt(hL[0] - 2, hL[1], 4, 30, 27811, 6, 6), 1.3, '#8ac8ff', '#f4faff'), zap(bolt(hL[0] - 2, hL[1] + 1, 18, 108, 27812, 6, 6), 1.1, '#8ac8ff', '#f4faff'),
    circ(hL[0], hL[1], 9, '#8ad0ff', 'opacity=".7" filter="url(#glow)"'), circ(hL[0], hL[1], 3, '#f4faff'),
    vortex(hR[0], hR[1] - 4, 12, '#ff9a3a', 4, 1.4), path(flames(R, 7, hR[0] - 7, hR[0] + 9, hR[1] + 1, 12, 30, 3, 6), 'url(#fire)'),
    circ(hR[0], hR[1], 9, '#ffb04a', 'opacity=".7" filter="url(#glow)"'), circ(hR[0], hR[1], 3, '#fff6c4'),
    eye(100 - u * 0.22, b.head[1], 0.8, '#f4e8ff'), eye(100 + u * 0.22, b.head[1], 0.8, '#f4e8ff'),
    sparkles(R, 6, 10, 10, 90, 100, '#d8f0ff', 1.6), sparkles(R, 6, 110, 10, 190, 100, '#ffe8b0', 1.6), motes(R, 26, 0, 0, 200, 120, '#fff0e0'),
  ]);
}

/* ------------------------------------------------------------------ Boars */

/** A boar facing right in its own frame, hooves on y = 16: heavy shoulders, a bristle ridge, a blunt snout; legs 'stand' or 'charge'. */
const boar = (pose = 'stand') => {
  const body = smooth([[-24, 2], [-26, -7], [-18, -14], [-4, -18], [10, -17.5], [18, -12], [21, -2], [14, 6], [-18, 6]]);
  const head = 'M13 -15L24 -11L32 -5.5L36 -4.5L36.5 3L30 4.5L20 3.5L13 2Z' + 'M15.5 -14.5L15.5 -19.5L19.5 -15Z';
  const back = [[-21, -11], [-17.5, -13.5], [-14, -15.4], [-10, -16.8], [-6, -17.6], [-2, -18.1], [2, -18.2], [6, -18], [10, -17.4], [13.5, -15.6]];
  const bristle = back.map(([x, y], i) => { const h = 1.4 + Math.sin((i / (back.length - 1)) * Math.PI) * 1.8; return `M${P(x - 1.8, y + 1.4)}L${P(x - 1.2, y - h)}L${P(x + 1.8, y + 1.4)}Z`; }).join('');
  const L = pose === 'charge'
    ? [[[14, 2, 5.8], [19.5, 7, 4.2], [24.5, 5.5, 3.2], [27.5, 9.5, 2.6]], [[8, 3, 5.8], [11, 9, 4.2], [10, 12, 3.2], [11.5, 15.4, 2.6]], [[-14, 2, 6.8], [-17, 9, 4.8], [-23, 12, 3.4], [-29, 14.6, 2.6]], [[-8, 3, 6.4], [-10, 9, 4.6], [-12.5, 12, 3.4], [-12, 15.4, 2.6]]]
    : [[[14, 2, 5.6], [15, 10, 4], [15, 15.5, 3]], [[8, 3, 5.6], [7, 10, 4], [7, 15.5, 3]], [[-14, 2, 6.6], [-17, 9, 4.6], [-17, 15.5, 3.2]], [[-8, 3, 6.2], [-8, 10, 4.4], [-8, 15.5, 3.2]]];
  const legs = L.map((p) => { const [x, y] = p[p.length - 1]; return taper(p) + `M${P(x - 1.9, y - 0.4)}h1.6l-.1 2.1h-1.9ZM${P(x + 0.3, y - 0.4)}h1.6l.4 2.1h-1.9Z`; }).join('');
  const tail = taper([[-24, -5, 1.8], [-27, -4, 1.2], [-28, -1.5, 0.9]]) + 'M-28.4 -2L-30 .6L-29.2 .4L-29.6 2.2L-28.4 .8L-27.8 2L-27.4 -1.4Z';
  return body + head + bristle + legs + tail;
};
/** The boar's white tusks, eye and nostril, drawn over the silhouette in the same frame. */
const boarFace = (eyeC = '#ff6a2a') => path('M29 3Q37.5 3 38.5 -8.5Q41 5 29 5.4Z', '#f4ecd6', 'stroke="#0b0a0c" stroke-width=".4"') + path('M25.5 3.4Q31 3.5 32 -3Q33.6 5 25.5 5Z', '#e8dcc0') + circ(21.5, -9.5, 1, eyeC) + stroke('M36.2 -3.4V2', 0.5, '#d8c8a8', 'opacity=".7"');

/** Boar, red: a bristle-backed wild boar charges headlong across scorched hills, white tusks bared, dust and embers flying from its hooves under a burning sky. */
export function nboarr() {
  const R = rng(27901);
  return svg(defs([[0, '#260808'], [0.55, '#9a3010'], [1, '#f6a24a']], '#ffd8a0'), [
    rect('url(#sky)'), pool('sun', 150, 70, 60, '#ffc060', 0.8), peaks(R, 112, 14, 34, 6, '#4a160c', 'opacity=".8"'),
    path(flames(R, 8, 10, 70, 116, 6, 16, 2, 4), 'url(#fire)', 'opacity=".7"'),
    ground(122, '#1e0806'), stroke('M-6 122H206', 0.6, '#ffc080', 'opacity=".5"'),
    path('M10 124Q30 106 54 116Q48 100 70 104Q72 112 66 124Z', '#7a3a20', 'opacity=".6" filter="url(#smoke)"'),
    g('filter="url(#rim)"', [at(96, 86, 2.25, 1, solid(boar('charge'))), path('M150 122l6 -4 4 2 6 -3 6 5Z', SIL)]),
    at(96, 86, 2.25, 1, boarFace('#ffd040')),
    sparkles(R, 6, 20, 20, 190, 100, '#fff0b0', 1.8), motes(R, 40, 0, 40, 200, 124, '#ffa040'),
  ]);
}

/** Boar, green: a huge tusked wild boar stands in a golden forest clearing among oaks and ferns, head low and snout lifted, its bristly back ridge lit by the sun. */
export function nboarg() {
  const R = rng(27902);
  return svg(defs([[0, '#102a10'], [0.55, '#4a7a2a'], [1, '#e8d880']], '#f4ffb8'), [
    rect('url(#sky)'), pool('sun', 60, 50, 64, '#fff0a0', 0.85), beam(56, -4, 80, 124, 6, 24, '#fff6c0', 0.25),
    g('filter="url(#soft)" opacity=".6"', [tree(R, 160, 112, 82, '#2c5626'), tree(R, 30, 110, 70, '#2c5626'), tree(R, 110, 108, 56, '#3a6a2e')]),
    tree(R, 214, 136, 140, '#0c2210'), tree(R, -12, 138, 120, '#0c2210'),
    ground(122, '#1c3a16'), stroke('M-6 122H206', 0.6, '#f0ffa0', 'opacity=".5"'),
    g('filter="url(#rim)"', [at(108, 87, 2.15, -1, solid(boar('stand')))]),
    at(108, 87, 2.15, -1, boarFace('#ffe04a')),
    path(Array.from({ length: 22 }, () => { const x = between(R, 0, 200); return taper([[x, 123, 1.6], [x + between(R, -2, 2), 123 - between(R, 4, 9), 0.3]]); }).join(''), '#0c2410'),
    sparkles(R, 8, 20, 20, 190, 100, '#f8ffd0', 2), motes(R, 26, 0, 0, 200, 118, '#f4ffc0'),
  ]);
}
