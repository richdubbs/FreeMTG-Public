// Creature kinds, part 8: birds and dragons, one generic portrait per kind and color.
import { svg, lin, blur, rect, path, g, circ, ridge, peaks, pine, specks, smooth, rimFilter, rng, between, r1, moon, solid, eye } from './kit.mjs';
import { taper } from './anatomy.mjs';
import { cloud, spreadWing } from './pairs1.mjs';
import { fireGrad, flames, membraneWing } from './pairs2.mjs';
import { SIL, pool, stroke, bolt, zap, beam, rays, sparkles } from './spellkit.mjs';
import { dot } from './pw5.mjs';

const defs = (sky, rim, extra = []) => [lin('sky', sky), fireGrad(), rimFilter('rim', rim, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), ...extra];
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
const D2R = Math.PI / 180;

/* ------------------------------------------------------------------ parts */

/** Maps a point from a part's own frame (facing right) to the picture: scaled, flipped (f = -1 faces left), rotated, moved. */
const T = (x, y, deg, s, f = 1) => (px, py) => { const a = deg * D2R, X = px * s * f, Y = py * s; return [x + X * Math.cos(a) - Y * Math.sin(a), y + X * Math.sin(a) + Y * Math.cos(a)]; };
const tf = (x, y, deg, s, f = 1) => `transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(deg)}) scale(${r1(s * f * 100) / 100} ${r1(s * 100) / 100})"`;
const rotPts = (pts, cx, cy, deg) => { const a = deg * D2R; return pts.map(([x, y, t]) => [cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a), t]); };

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

/** A cone of fire breath from the jaws at (x, y) along deg, length len. */
const breath = (x, y, deg, len, w) => { const P = T(x, y, deg, 1); const pts = [[0, -1.5], [len * 0.3, -w * 0.35], [len * 0.65, -w * 0.62], [len, -w * 0.4, 0], [len * 0.92, 0], [len, w * 0.45, 0], [len * 0.6, w * 0.6], [len * 0.3, w * 0.3], [0, 1.5]]; return smooth(pts.map(([a, b, t]) => [...P(a, b), t])); };

/** A bird head facing right, origin at the back of the skull: round crown and a beak (hook = 0 straight, 1 hooked raptor, heavy for corvids). */
const birdHead = (s, hook = 1, beakLen = 1, heavy = 1) => smooth([[-4, 4], [-5, -1], [-2, -5], [3, -6], [7, -4.6], [9, -2.8 * heavy], [9 + 6 * beakLen, -1.6 * heavy], [10 + 8 * beakLen, -0.4 + 1.4 * hook, 0], [9 + 6 * beakLen, 0.8 + hook * 0.4], [9 + 5 * beakLen, 1.2 * heavy], [7, 2.2], [3, 4.4], [-1, 6]].map(([x, y, t]) => [x * s, y * s, t]));
/** Scaly bird legs and gripping toes, hip to foot. */
const birdLeg = (x0, y0, x1, y1, w, dir = 1) => taper([[x0, y0, w * 2.2], [(x0 + x1) / 2, (y0 + y1) / 2, w], [x1, y1, w * 0.8]]) + [-1, 0, 1].map((k) => taper([[x1, y1, w * 0.8], [x1 + dir * k * w * 2.4 + (k === 0 ? dir * w * 2.6 : 0), y1 + w * 0.9, w * 0.5], [x1 + dir * k * w * 3.2 + (k === 0 ? dir * w * 3.4 : 0), y1 + w * 2, w * 0.15]])).join('') + taper([[x1, y1, w * 0.7], [x1 - dir * w * 2.4, y1 + w * 1.1, w * 0.4], [x1 - dir * w * 2.8, y1 + w * 2, 0.15]]);
/** A tail of n long feathers fanning from (x, y) toward deg. */
const tailFeathers = (x, y, deg, len, n, spread, w = 3.6) => Array.from({ length: n }, (_, i) => { const a = (deg + (i - (n - 1) / 2) * spread) * D2R; return taper([[x, y, w], [x + Math.cos(a) * len * 0.7, y + Math.sin(a) * len * 0.7, w * 1.05], [x + Math.cos(a) * len, y + Math.sin(a) * len, w * 0.4]]); }).join('');
/** A small distant bird for scale: a gull-wing stroke. */
const farBird = (x, y, s) => `M${r1(x - 5 * s)} ${r1(y)}Q${r1(x - 2.5 * s)} ${r1(y - 2.4 * s)} ${r1(x)} ${r1(y)}Q${r1(x + 2.5 * s)} ${r1(y - 2.4 * s)} ${r1(x + 5 * s)} ${r1(y)}`;

const leafy = (R, x, y, h, fill) => {
  let d = taper([[x, y, h * 0.1], [x + between(R, -2, 2), y - h * 0.45, h * 0.065], [x, y - h * 0.66, h * 0.04]]);
  d += taper([[x, y - h * 0.42, h * 0.045], [x - h * 0.2, y - h * 0.62, h * 0.025], [x - h * 0.3, y - h * 0.7, h * 0.01]]) + taper([[x, y - h * 0.38, h * 0.045], [x + h * 0.22, y - h * 0.58, h * 0.025], [x + h * 0.32, y - h * 0.66, h * 0.01]]);
  for (let i = 0; i < 26; i++) { const a = between(R, 0, Math.PI * 2), rr = Math.sqrt(R()); d += dot(x + Math.cos(a) * rr * h * 0.32, y - h * 0.78 + Math.sin(a) * rr * h * 0.17, h * between(R, 0.045, 0.085)); }
  return solid(d, fill);
};
const reeds = (R, x0, x1, y, hMin, hMax, n) => { let d = ''; for (let i = 0; i < n; i++) { const x = between(R, x0, x1), h = between(R, hMin, hMax), lean = between(R, -4, 4); d += taper([[x, y, 1.4], [x + lean * 0.5, y - h * 0.6, 1], [x + lean, y - h, 0.3]]); if (R() < 0.4) d += taper([[x + lean * 0.9, y - h * 0.8, 2.2], [x + lean, y - h * 0.92, 2.2]]); } return d; };

/* ------------------------------------------------------------------ birds */

/** Bird, white: a white eagle with both wings raised high in a heraldic spread lands on the gilded finial of a cathedral spire at sunrise, talons gripping, its hooked beak in profile, banners flying below. */
export function nbirdw() {
  const R = rng(50801);
  const body = smooth([[92, 60], [100, 56], [108, 60], [110, 72], [106, 86], [100, 92], [93, 86], [89, 72]]);
  const head = `<path d="${birdHead(1.6, 1.2, 1)}" ${tf(102, 50, -4, 1)}/>`;
  const neck = taper([[100, 66, 14], [102, 52, 12]]);
  const wings = spreadWing(94, 66, 60, 42, -1, 7) + spreadWing(106, 66, 60, 42, 1, 7);
  const tail = tailFeathers(100, 88, 90, 18, 5, 12, 4.2);
  const legs = birdLeg(96, 86, 95, 100, 2, -1) + birdLeg(104, 86, 105, 100, 2, 1);
  const spire = 'M90 146V128L96 110H104L110 128V146Z' + 'M97 110V104H103V110Z' + 'M93 104H107L105 101H95Z';
  const flag = (x, y, f) => path(`M${x} ${y}V${y + 30}M${x} ${y + 1}q${12 * f} -3 ${20 * f} 2q${-4 * f} 4 0 9q${-10 * f} -4 ${-20 * f} 0Z`, '#c8a050', `stroke="#3a2818" stroke-width="1"`);
  return svg(defs([[0, '#5a6aa8'], [0.45, '#f0c890'], [1, '#fff4d8']], '#fff4c8'), [
    rect('url(#sky)'), pool('sun', 100, 74, 90, '#fff2c0', 0.9), rays(100, 74, 26, 110, 22, '#fff8e0', 1.4, 0.35),
    path(cloud(30, 40, 18) + cloud(176, 30, 16), '#fff6e8', 'opacity=".7" filter="url(#soft)"'),
    ridge(R, 118, 4, 7, '#c89a70'),
    path('M20 146V118H34V110L40 100L46 110V118H58V146Z M140 146V116H152V106L158 94L164 106V116H178V146Z', '#8a6a58'),
    flag(40, 72, 1), flag(158, 66, -1),
    g('filter="url(#rim)"', [path(spire, SIL), solid(wings), solid(tail), solid(legs), solid(neck), path(body, SIL), `<g fill="${SIL}">${head}</g>`]),
    eye(...T(102, 50, -4, 1)(7.2, -2.6), 1.1, '#ffd040'),
    sparkles(R, 12, 20, 10, 180, 100, '#fffbe8', 2.4), specks(R, 24, 0, 0, 200, 120, '#fff8e0', 0.3, 1, 0.7),
  ]);
}

/** Bird, blue: a long-winged albatross soars low over a storm-tossed sea, wings stretched wide and tilted, beak open into the wind, waves breaking and lightning far behind. */
export function nbirdu() {
  const R = rng(50802);
  const body = smooth([[78, 70], [90, 64], [108, 63], [120, 66], [118, 72], [100, 76], [84, 75]]);
  const head = `<path d="${birdHead(1.3, 1.1, 1.7)}" ${tf(130, 72, 6, 1)}/>`;
  const neck = taper([[112, 69, 11], [122, 72, 9.5], [130, 72, 8.5]]);
  const wingL = smooth([[98, 64], [86, 52], [66, 42], [40, 36], [14, 34, 0], [34, 40], [56, 48], [76, 58], [92, 70]]) + [0, 1, 2, 3].map((k) => taper([[24 + k * 10, 38 + k * 3, 3.4], [16 + k * 10, 42 + k * 3.4, 0.6]])).join('');
  const wingR = smooth([[94, 64], [104, 50], [122, 38], [146, 28], [172, 18, 0], [154, 30], [132, 42], [112, 56], [100, 66]]) + [0, 1, 2].map((k) => taper([[160 - k * 12, 28 + k * 5, 3.2], [168 - k * 12, 30 + k * 5, 0.6]])).join('');
  const tail = smooth([[80, 70], [68, 68, 0], [70, 72], [66, 77, 0], [82, 75]]);
  const feet = taper([[86, 74, 2.4], [76, 78, 1.6], [72, 79, 1]]);
  const sea = Array.from({ length: 8 }, (_, i) => { const y = 104 + i * 5, x = between(R, -10, 180); return `M${r1(x)} ${r1(y)}q8 -5 16 0q6 3 14 -1`; }).join('');
  return svg(defs([[0, '#0a1a38'], [0.5, '#2a5a8a'], [1, '#8ac8e8']], '#cfeeff'), [
    rect('url(#sky)'), pool('break', 150, 40, 60, '#9ad8ff', 0.55),
    path(cloud(40, 22, 28) + cloud(120, 14, 30) + cloud(186, 26, 22), '#123058', 'opacity=".85" filter="url(#soft)"'),
    zap(bolt(158, 8, 170, 78, 8081, 6, 6), 1.1, '#8ac8ff', '#f0faff'),
    path('M-6 98Q30 86 60 96T120 92T206 94V146H-6Z', '#1a4a78'),
    path('M-6 110Q40 98 80 110T150 104T206 108V146H-6Z', '#0e3058'), path('M-6 124Q50 116 100 124T206 120V146H-6Z', '#081e3c'),
    stroke(sea, 0.9, '#bfe8ff', 'opacity=".55"'),
    path('M40 98q8 -10 20 -6q-6 0 -8 6Z M130 93q10 -9 22 -3q-8 0 -10 5Z', '#e4f6ff', 'opacity=".8"'),
    g('filter="url(#rim)"', [solid(wingR), solid(tail), solid(feet), path(body, SIL), solid(neck), `<g fill="${SIL}">${head}</g>`, solid(wingL)]),
    eye(...T(130, 72, 6, 1)(4.2, -2), 1, '#bfe8ff'),
    stroke(farBird(150, 84, 1.2) + farBird(170, 76, 0.9), 0.8, '#0a1a38'),
    specks(R, 30, 0, 60, 200, 140, '#e4f6ff', 0.3, 1, 0.7),
  ]);
}

/** Bird, black: a great raven perched on a cracked tombstone under a full violet moon, head cocked over its shoulder, heavy beak and wedge tail, a dead tree and crooked graves behind. */
export function nbirdb() {
  const R = rng(50803);
  const body = smooth([[86, 70], [96, 62], [110, 62], [120, 70], [124, 80], [130, 92, 0], [118, 90], [104, 92], [92, 88], [86, 80]]);
  const wing = smooth([[96, 66], [112, 64], [124, 74], [136, 92, 0], [120, 86], [104, 84]]);
  const tail = smooth([[118, 84], [140, 96], [146, 104, 0], [136, 104], [122, 94]]);
  const head = `<path d="${birdHead(1.3, 0.6, 0.9, 1.5)}" ${tf(90, 60, 8, 1, -1)}/>`;
  const neck = taper([[96, 72, 16], [90, 62, 12]]);
  const legs = birdLeg(98, 88, 96, 100, 1.8, -1) + birdLeg(106, 88, 106, 100, 1.8, -1);
  const stone = 'M84 146V112Q84 100 104 100Q124 100 124 112V146Z';
  const dead = taper([[30, 128, 6], [34, 90, 4], [28, 60, 2]]) + taper([[33, 96, 2.6], [50, 80, 1.6], [60, 78, 0.6]]) + taper([[31, 78, 2], [16, 64, 1.2], [10, 62, 0.4]]) + taper([[46, 82, 1.2], [50, 70, 0.4]]);
  const graves = (x, s) => `M${x - 5 * s} 130V${130 - 10 * s}Q${x} ${130 - 16 * s} ${x + 5 * s} ${130 - 10 * s}V130Z`;
  return svg(defs([[0, '#07030f'], [0.55, '#2a1046'], [1, '#6a3a8a']], '#e8ccff'), [
    rect('url(#sky)'), pool('mglow', 108, 52, 64, '#c8a0ff', 0.55), moon(108, 52, 30, '#efe4ff', 3),
    path(cloud(30, 30, 18) + cloud(176, 70, 18), '#3a1a5a', 'opacity=".7" filter="url(#soft)"'),
    ridge(R, 112, 6, 6, '#24103a'),
    path(graves(150, 1.2) + graves(172, 0.9) + graves(60, 1) + 'M186 130V112h-4v-3h4v-4h2.6v4h4v3h-4V130Z', '#1a0c2a'),
    path(dead, '#120820'),
    pool('fog', 100, 130, 90, '#a070d0', 0.45), ground(130, '#0e0618'),
    g('filter="url(#rim)"', [path(stone, SIL), solid(legs), path(tail, SIL), path(body, SIL), solid(neck), `<g fill="${SIL}">${head}</g>`, path(wing, SIL)]),
    stroke('M96 112l4 8-3 6 4 8', 0.6, '#5a3a7a'),
    eye(...T(90, 60, 8, 1, -1)(4.6, -2), 1.1, '#e0b0ff', -1),
    path(Array.from({ length: 3 }, (_, i) => farBird(150 + i * 14, 28 + i * 6, 0.9)).join(''), 'none', 'stroke="#140a22" stroke-width="1"'),
    specks(R, 22, 0, 60, 200, 140, '#d8b0ff', 0.3, 0.9, 0.6),
  ]);
}

/** Bird, green: a tall heron stands wading in a sunlit jungle pool, its long S-curved neck poised to strike, dagger beak, crest plumes, on stilt legs among reeds and lily pads. */
export function nbirdg() {
  const R = rng(50804);
  const body = smooth([[94, 64], [108, 58], [124, 62], [134, 72], [146, 82, 0], [128, 80], [110, 80], [98, 76]]);
  const neck = taper([[102, 66, 10], [92, 58, 7], [88, 46, 6], [94, 36, 6], [90, 28, 6.4]]);
  const head = `<path d="${smooth([[-4, 3], [-5, -2], [-1, -4.4], [4, -3.2], [24, -0.4, 0], [4, 1.6], [0, 3.6]])}" ${tf(88, 27, 14, 1.1, -1)}/>`;
  const plume = taper([[92, 25, 1.6], [102, 22, 1], [110, 24, 0.3]]) + taper([[92, 26, 1.4], [100, 26, 0.8], [106, 30, 0.2]]);
  const legs = taper([[112, 78, 3.6], [114, 98, 2], [116, 120, 1.6]]) + taper([[120, 78, 3.4], [126, 92, 2], [130, 98, 1.8], [124, 108, 1.4]]) + taper([[124, 108, 1], [120, 112, 0.6]]) + taper([[116, 120, 1.2], [108, 122, 0.5]]) + taper([[116, 120, 1.2], [124, 122, 0.5]]);
  const water = Array.from({ length: 7 }, (_, i) => `M${r1(between(R, 0, 170))} ${r1(122 + i * 3)}h${r1(between(R, 10, 30))}`).join('');
  const pads = [[60, 126, 8], [150, 130, 10], [176, 124, 6]].map(([x, y, s]) => `M${x} ${y}m${-s} 0a${s} ${s * 0.3} 0 1 0 ${s * 2} 0l${-s} 0Z`).join('');
  return svg(defs([[0, '#1a3a1a'], [0.5, '#6a9a3a'], [1, '#e8e08a']], '#f4ffc0'), [
    rect('url(#sky)'), pool('sun', 140, 30, 70, '#fff2b0', 0.85),
    beam(150, -4, 120, 120, 6, 18, '#fff6c0', 0.25), beam(176, -4, 160, 120, 4, 12, '#fff6c0', 0.2),
    g('filter="url(#soft)" opacity=".55"', [leafy(R, 40, 118, 90, '#2e5a28'), leafy(R, 176, 116, 70, '#2e5a28'), leafy(R, 70, 116, 60, '#3a6a2e')]),
    leafy(R, 6, 136, 150, '#0e2410'), leafy(R, 198, 134, 110, '#0e2410'),
    path('M-6 120H206V146H-6Z', '#2a5a38'), path('M-6 120H206', 'none', 'stroke="#f4ffc0" stroke-width=".8" opacity=".6"'),
    stroke(water, 0.7, '#e8f8c0', 'opacity=".55"'),
    path('M90 122h50', 'none', 'stroke="#000" stroke-width="3" opacity=".25"'),
    path(pads, '#123a18'),
    g('filter="url(#rim)"', [solid(reeds(R, 0, 50, 122, 18, 40, 9) + reeds(R, 150, 200, 122, 16, 36, 8)), solid(legs), path(body, SIL), solid(neck), solid(plume), `<g fill="${SIL}">${head}</g>`]),
    eye(...T(88, 27, 14, 1.1, -1)(1.5, -1.4), 0.9, '#fff04a', -1),
    sparkles(R, 10, 20, 20, 190, 110, '#f8ffd0', 2), specks(R, 26, 0, 0, 200, 120, '#f4ffc0', 0.3, 1, 0.7),
  ]);
}

/** Bird, multicolor: a hawk strikes with wings raised in a V and talons thrust forward, the sky split behind it between golden sunrise rays on one side and a blue lightning storm on the other. */
export function nbirdm() {
  const R = rng(50805);
  const body = smooth([[84, 84], [90, 74], [102, 70], [114, 74], [118, 82], [112, 92], [98, 96], [88, 94]]);
  const head = `<path d="${birdHead(1.3, 1.1, 0.7)}" ${tf(114, 70, 6, 1)}/>`;
  const neck = taper([[106, 78, 14], [114, 71, 10]]);
  const wingF = spreadWing(104, 76, 62, 60, 1, 7);
  const wingN = spreadWing(96, 78, 70, 58, -1, 7);
  const tail = tailFeathers(86, 90, 160, 22, 5, 9, 4);
  const legs = taper([[104, 92, 5], [114, 100, 3], [122, 102, 2.4]]) + taper([[98, 94, 5], [108, 104, 3], [116, 108, 2.4]]);
  const talons = (x, y) => [-1, 0, 1].map((k) => taper([[x, y, 2], [x + 4, y + k * 2.6, 1.2], [x + 6.5, y + k * 3 + 2, 0.2]])).join('') + taper([[x, y, 1.6], [x - 2, y + 3, 0.8], [x, y + 5, 0.2]]);
  return svg([lin('sky', [[0, '#14244a'], [1, '#4a7ab0']]), lin('gold', [[0, '#d0702a'], [0.5, '#f4c070'], [1, '#fff0c8']]), `<linearGradient id="split" x1="0" y1="0" x2="1" y2="0.25"><stop offset=".42" stop-color="#fff" stop-opacity="1"/><stop offset=".58" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="half"><rect x="-2" y="-2" width="204" height="144" fill="url(#split)"/></mask>`, fireGrad(), rimFilter('rim', '#f4f0e0', 0, -1), blur('soft', 1.4), blur('glow', 2.4)], [
    rect('url(#sky)'),
    path(cloud(150, 30, 30) + cloud(186, 60, 22) + cloud(120, 14, 22), '#1a3460', 'opacity=".9" filter="url(#soft)"'),
    zap(bolt(176, 4, 158, 90, 8085, 7, 7), 1.2, '#7ac0ff', '#f0faff'), zap(bolt(190, 30, 200, 100, 8086, 5, 4), 0.8, '#7ac0ff', '#f0faff'),
    g('mask="url(#half)"', [rect('url(#gold)'), pool('sun', 36, 112, 70, '#fff6d0', 0.95), rays(36, 112, 20, 140, 24, '#fff6d8', 1.4, 0.4)]),
    ridge(R, 120, 6, 7, '#2a2a3a', 'opacity=".9"'), ground(132, '#16141e'),
    path('M10 132l6-14 6 14ZM24 132l5-10 5 10Z', '#0e0c14'),
    g('filter="url(#rim)"', [solid(wingF), solid(tail), solid(legs + talons(122, 102) + talons(116, 108)), path(body, SIL), solid(neck), `<g fill="${SIL}">${head}</g>`, solid(wingN)]),
    eye(...T(114, 70, 6, 1)(4.8, -1.6), 1.1, '#ffd040'),
    sparkles(R, 8, 0, 20, 90, 120, '#fff8e0', 2.2), specks(R, 16, 110, 0, 200, 120, '#cfeaff', 0.3, 0.9, 0.7),
  ]);
}

/* ------------------------------------------------------------------ dragons */

/** Dragon, white: a golden dragon flies over sunlit plains and a bannered castle, both great wings swept high, its horned head raised and jaws parted, the sun blazing behind. */
export function ndragonw() {
  const R = rng(50811);
  const torso = taper([[74, 80, 18], [96, 74, 22], [116, 68, 18]]);
  const neckC = [[112, 70, 16], [126, 70, 12.5], [140, 64, 10.5], [150, 56, 9], [156, 50, 8]];
  const H = [155, 50, -18, 0.82, 1], open = 0.45;
  const tailC = [[76, 80, 14], [58, 88, 10], [40, 88, 7], [26, 80, 4.4], [18, 70, 2.4]];
  const legs = limb([[80, 82, 12], [84, 92, 7], [78, 100, 4.6]], -1, 1.1) + limb([[112, 72, 9], [120, 80, 5.6], [128, 80, 4]], 1, 1) + limb([[104, 74, 7], [110, 84, 4.6], [116, 86, 3.4]], 1, 0.9);
  const WF = membraneWing(96, 68, 50, 36, 1), WN = membraneWing(92, 72, 70, 40, -1);
  const castle = 'M60 146V126H66V120H70V126H76V112L82 104L88 112V126H96V120H100V126H106V146Z';
  return svg(defs([[0, '#4a68b0'], [0.45, '#f0c890'], [1, '#fff4d8']], '#fff2c0'), [
    rect('url(#sky)'), pool('sun', 150, 36, 64, '#fff6d0', 0.95), circ(150, 36, 12, '#fffbe8'), rays(150, 36, 16, 90, 20, '#fff8e0', 1.2, 0.35),
    path(cloud(40, 30, 18) + cloud(184, 74, 14), '#fff6e8', 'opacity=".7" filter="url(#soft)"'),
    ridge(R, 112, 5, 7, '#d0a070'), ridge(R, 124, 4, 8, '#a87a50'),
    `<g transform="translate(-40 0)">${path(castle, '#6a4a38')}${path('M82 104V94l10 3-10 3', '#e8c070', 'stroke="#6a4a38" stroke-width=".8"')}</g>`,
    path('M-6 132H206V146H-6Z', '#7a5a3a'),
    '<g transform="translate(0 8)">',
    g('filter="url(#rim)"', [path(WF.skin, SIL), solid(taper(tailC) + spade(18, 70, -110, 1.1)), solid(legs), path(torso, SIL), solid(taper(neckC) + spines(dense(neckC), 3) + spines(dense([[74, 78, 18], [96, 72, 22], [114, 66, 18]]), 2.6) + spines(dense(tailC), 2.4)), `<g fill="${SIL}"><path d="${dragonHead(open)}" ${tf(...H)}/></g>`, path(WN.skin, SIL)]),
    stroke(WN.bones + WF.bones, 0.6, '#ffe0a0', 'opacity=".55"'),
    eye(...T(...H)(...DH_EYE), 1, '#fff04a'), '</g>',
    sparkles(R, 10, 10, 10, 190, 110, '#fffbe8', 2.2), specks(R, 24, 0, 0, 200, 120, '#fff8e0', 0.3, 1, 0.7),
  ]);
}

/** Dragon, blue: a finned sea dragon rears its long neck out of a storm-tossed sea, coils breaking the waves behind it, webbed wing-fins spread, a bolt of blue lightning crackling from its open jaws. */
export function ndragonu() {
  const R = rng(50812);
  const neckC = [[112, 122, 20], [118, 100, 17], [114, 80, 14], [102, 64, 11], [88, 56, 9]];
  const H = [88, 55, 20, 0.95, -1], open = 0.7;
  const coil1 = taper([[46, 124, 10], [56, 108, 12], [70, 104, 12], [80, 116, 10], [82, 126, 9]]);
  const coil2 = taper([[146, 126, 9], [154, 112, 10], [168, 110, 9], [176, 120, 7], [180, 128, 6]]);
  const fin = taper([[182, 118, 3], [192, 104, 1]]) + 'M180 120L196 96L198 112Z';
  const WF = membraneWing(120, 96, 44, 34, 1), WN = membraneWing(112, 98, 40, 28, -1);
  const [mx, my] = T(...H)(...dhMouth(open));
  const sea = Array.from({ length: 9 }, (_, i) => { const y = 116 + i * 3.4, x = between(R, -10, 180); return `M${r1(x)} ${r1(y)}q8 -4 16 0q6 2 14 -1`; }).join('');
  return svg(defs([[0, '#040c22'], [0.5, '#1a3e70'], [1, '#5aa0d0']], '#bfe8ff'), [
    rect('url(#sky)'), pool('storm', 60, 40, 70, '#7ac0ff', 0.5),
    path(cloud(30, 16, 30) + cloud(110, 10, 34) + cloud(180, 22, 28), '#0e2448', 'opacity=".9" filter="url(#soft)"'),
    zap(bolt(176, 0, 190, 90, 8121, 6, 6), 0.9, '#8ac8ff', '#f0faff'),
    path('M-6 104Q40 94 80 104T150 100T206 102V146H-6Z', '#1a4a78'),
    g('filter="url(#rim)"', [path(WF.skin, SIL), solid(coil1 + spines(dense([[56, 108, 12], [70, 104, 12]], 3), 3) + coil2 + fin), solid(taper(neckC) + spines(dense(neckC.slice(1), 3), 3.6)), `<g fill="${SIL}"><path d="${dragonHead(open, 0.8)}" ${tf(...H)}/></g>`, path(WN.skin, SIL)]),
    stroke(WN.bones + WF.bones, 0.6, '#bfe8ff', 'opacity=".55"'),
    path('M-6 118Q40 110 80 120T150 116T206 118V146H-6Z', '#0e3058', 'opacity=".92"'),
    stroke(sea, 0.9, '#bfe8ff', 'opacity=".6"'),
    path('M100 120q10 -8 24 -2q-8 -1 -12 4ZM40 122q8 -8 20 -3q-6 0 -9 4ZM140 124q8 -7 20 -2q-7 0 -10 4Z', '#e4f6ff', 'opacity=".85"'),
    zap(bolt(mx, my, 6, 92, 8122, 7, 7), 1.6, '#8ac8ff', '#f4faff'), pool('jaw', mx, my, 10, '#bfe8ff', 0.8),
    eye(...T(...H)(...DH_EYE), 1, '#bff0ff', -1),
    specks(R, 30, 0, 40, 200, 140, '#e4f6ff', 0.3, 1, 0.7),
  ]);
}

/** Dragon, black: a lean dragon crouches on the roof of a moonlit crypt, one wing half raised, head lowered and jaws open as violet smoke pours out, its long tail draped down over the tomb door. */
export function ndragonb() {
  const R = rng(50813);
  const torso = taper([[132, 86, 18], [114, 80, 20], [98, 80, 16]]);
  const neckC = [[100, 80, 13], [90, 70, 10], [80, 66, 8.4], [72, 70, 7.4]];
  const H = [72, 71, 22, 0.8, -1], open = 0.55;
  const tailC = [[134, 86, 12], [148, 94, 8], [154, 108, 6], [148, 120, 4.4], [154, 132, 3], [162, 136, 1.8]];
  const legs = limb([[130, 84, 14], [140, 92, 9], [134, 99, 5.6]], -1, 1.1) + limb([[100, 82, 9], [96, 92, 6], [92, 99, 4.6]], -1, 1) + limb([[110, 84, 7], [108, 94, 5], [104, 99, 4]], -1, 0.9);
  const WN = membraneWing(116, 80, 60, 26, 1);
  const WF = membraneWing(110, 78, 44, 42, 1);
  const crypt = 'M64 146V104H156V146Z' + 'M60 104L110 90L160 104Z';
  const [mx, my] = T(...H)(...dhMouth(open));
  return svg(defs([[0, '#06030e'], [0.55, '#261040'], [1, '#5a3080']], '#e0c4ff'), [
    rect('url(#sky)'), pool('mglow', 40, 30, 50, '#c8a0ff', 0.55), moon(40, 30, 14, '#efe4ff', 3),
    path(cloud(70, 44, 16) + cloud(186, 60, 14), '#3a1a5a', 'opacity=".7" filter="url(#soft)"'),
    ridge(R, 116, 6, 6, '#1e0c34'),
    path('M20 130V116Q20 110 26 110Q32 110 32 116V130Z M176 130V118Q176 112 182 112Q188 112 188 118V130Z', '#160a26'),
    pool('fog', 100, 136, 90, '#a070d0', 0.5), ground(132, '#0e0618'),
    g('filter="url(#rim)"', [path(crypt, SIL), path(WF.skin, SIL), solid(taper(tailC) + spines(dense(tailC.slice(0, 3)), 2.4)), solid(legs), path(torso, SIL), solid(taper(neckC) + spines(dense(neckC), 2.6) + spines(dense([[98, 78, 16], [114, 78, 20], [132, 84, 18]]), 2.6)), `<g fill="${SIL}"><path d="${dragonHead(open)}" ${tf(...H)}/></g>`, path(WN.skin, SIL)]),
    stroke(WN.bones + WF.bones, 0.6, '#d8b8ff', 'opacity=".5"'),
    path('M98 112H122V146H98Z', '#1a0e2a'), path('M110 112V146', 'none', 'stroke="#6a4a8a" stroke-width=".6"'), stroke('M68 104H152', 0.6, '#6a4a8a', 'opacity=".7"'),
    g('filter="url(#smoke)"', [[[2, 1, 3], [-2, 5, 4], [-6, 11, 5], [-8, 18, 6], [-6, 26, 7], [-12, 32, 8], [-20, 36, 9]].map(([dx, dy, r]) => circ(mx + dx, my + dy, r, '#b484ec', 'opacity=".55"')).join('')]),
    stroke(`M${r1(mx)} ${r1(my + 1)}C${r1(mx - 4)} ${r1(my + 6)} ${r1(mx - 8)} ${r1(my + 12)} ${r1(mx - 7)} ${r1(my + 20)}`, 2, '#ecdcff', 'opacity=".75" filter="url(#soft)"'),
    eye(...T(...H)(...DH_EYE), 1, '#e8c0ff', -1),
    specks(R, 24, 0, 60, 200, 140, '#d8b0ff', 0.3, 0.9, 0.6),
  ]);
}

/** Dragon, red: a dragon rears up on a volcanic crag with wings flared wide, roaring a torrent of fire from its jaws across a sky of ash and lava light. */
export function ndragonr() {
  const R = rng(50814);
  const torso = taper([[120, 104, 20], [116, 88, 22], [110, 72, 17]]);
  const neckC = [[110, 74, 14], [104, 62, 11], [96, 52, 9], [86, 46, 7.6]];
  const H = [86, 46, 18, 0.85, -1], open = 0.85;
  const tailC = [[122, 108, 14], [140, 116, 10], [158, 114, 7], [170, 104, 4.4], [176, 92, 2.4]];
  const legs = limb([[122, 102, 14], [132, 110, 9], [124, 120, 6]], -1, 1.2) + limb([[110, 78, 8], [100, 86, 5.4], [94, 82, 4]], -1, 1) + limb([[114, 80, 7], [106, 92, 4.6], [100, 90, 3.4]], -1, 0.9);
  const WN = membraneWing(116, 76, 64, 36, 1), WF = membraneWing(108, 74, 50, 42, 1);
  const [mx, my] = T(...H)(...dhMouth(open));
  const crag = 'M70 146L92 124L104 122L118 118L136 122L150 130L168 146Z';
  return svg(defs([[0, '#1a0604'], [0.55, '#7a1a0a'], [1, '#f08a2a']], '#ffb070'), [
    rect('url(#sky)'), pool('lava', 100, 150, 100, '#ff7a1a', 0.85),
    path(cloud(160, 20, 26) + cloud(40, 110, 18), '#3a0a06', 'opacity=".8" filter="url(#soft)"'),
    path('M-6 146L20 104H36L60 146Z', '#2a0a06'), path(flames(R, 4, 22, 34, 106, 10, 22, 4, 7), 'url(#fire)'),
    path('M150 146L176 110H188L206 132V146Z', '#2a0a06'),
    g('filter="url(#rim)"', [path(WF.skin, SIL), path(crag, SIL), solid(taper(tailC) + spade(176, 92, -76, 1.2)), solid(legs), path(torso, SIL), solid(taper(neckC) + spines(dense(neckC), 3) + spines(dense([[122, 104, 20], [118, 88, 22], [112, 72, 17]]), 2.6)), `<g fill="${SIL}"><path d="${dragonHead(open)}" ${tf(...H)}/></g>`, path(WN.skin, SIL)]),
    stroke(WN.bones + WF.bones, 0.6, '#ffc080', 'opacity=".55"'),
    path(breath(mx, my, 196, 82, 30), 'url(#fire)', 'opacity=".92"'), path(breath(mx, my, 196, 60, 14), '#fff6c4', 'opacity=".7" filter="url(#soft)"'),
    path(flames(R, 8, 96, 150, 126, 4, 10, 3, 5), 'url(#fire)', 'opacity=".8"'),
    eye(...T(...H)(...DH_EYE), 1, '#fff04a', -1),
    specks(R, 36, 0, 0, 200, 140, '#ffb050', 0.3, 1),
  ]);
}

/** Dragon, green: a moss-backed forest dragon prowls on all four clawed legs through an ancient sunlit forest, head low and horned, wings folded along its back, its long tail curling between the trunks. */
export function ndragong() {
  const R = rng(50815);
  const torso = taper([[66, 96, 20], [90, 92, 24], [114, 94, 20]]);
  const neckC = [[114, 92, 15], [130, 88, 11], [142, 90, 9], [150, 96, 8]];
  const H = [150, 96, 12, 0.85, 1], open = 0.25;
  const tailC = [[66, 96, 15], [44, 102, 11], [26, 100, 7], [14, 88, 4.4], [16, 74, 2.4]];
  const far = limb([[70, 98, 10], [64, 110, 7], [58, 121, 4.6]], 1, 1) + limb([[118, 96, 7], [126, 108, 5], [130, 121, 4]], 1, 0.9);
  const near = limb([[74, 98, 15], [82, 110, 9], [76, 122, 5.6]], 1, 1.2) + limb([[108, 98, 10], [104, 110, 6.4], [110, 122, 4.8]], 1, 1.1);
  const wing = smooth([[78, 86], [96, 78], [118, 80, 0], [106, 84], [112, 88, 0], [98, 88], [102, 92, 0], [86, 92]]);
  const back = spines(dense([[66, 94, 20], [90, 90, 24], [114, 92, 20]], 3), 3) + spines(dense(neckC, 2), 3) + spines(dense(tailC.slice(0, 4), 2), 2.6);
  const mx = T(...H)(...dhMouth(open));
  return svg(defs([[0, '#0e2a10'], [0.5, '#4a8a30'], [1, '#e8e090']], '#f0ffb0'), [
    rect('url(#sky)'), pool('sun', 120, 40, 70, '#fff2a0', 0.8),
    beam(130, -4, 100, 124, 6, 22, '#fff6c0', 0.25), beam(170, -4, 160, 124, 4, 14, '#fff6c0', 0.22),
    g('filter="url(#soft)" opacity=".6"', [leafy(R, 60, 112, 90, '#2e5a28'), leafy(R, 150, 110, 84, '#2e5a28'), leafy(R, 110, 108, 66, '#3a6a2e')]),
    leafy(R, 4, 138, 150, '#0c2210'), leafy(R, 198, 136, 140, '#0c2210'),
    ground(122, '#1e3a18'), path('M-6 122H206', 'none', 'stroke="#e8f8a0" stroke-width=".7" opacity=".5"'),
    g('filter="url(#rim)"', [solid(far), solid(taper(tailC) + spade(16, 74, -95, 1.1)), path(torso, SIL), solid(taper(neckC) + back), solid(near), `<g fill="${SIL}"><path d="${dragonHead(open, 0.9)}" ${tf(...H)}/></g>`, path(wing, SIL)]),
    stroke('M82 90L116 81M88 91L108 86', 0.5, '#c8f0a0', 'opacity=".5"'),
    path(`M${r1(mx[0])} ${r1(mx[1])}c6 2 12 0 16 6c-6 -1 -10 2 -16 -2Z`, '#c8f08a', 'opacity=".45" filter="url(#soft)"'),
    solid(Array.from({ length: 14 }, () => { const x = between(R, 0, 200); return taper([[x, 123, 1.6], [x + between(R, -2, 2), 123 - between(R, 4, 9), 0.3]]); }).join(''), '#0e2410'),
    eye(...T(...H)(...DH_EYE), 1, '#f8ff6a'),
    sparkles(R, 8, 20, 20, 190, 110, '#f8ffd0', 2), specks(R, 26, 0, 0, 200, 120, '#f4ffc0', 0.3, 1, 0.7),
  ]);
}

/** Dragon, colorless: a clockwork steel dragon sits upright like a guardian statue on a broken plinth among pale ruins, plated body, riveted wing-struts half raised, gears turning at its hip and its horned head turned to look out. */
export function ndragonc() {
  const R = rng(50816);
  const torso = taper([[110, 104, 22], [104, 88, 20], [98, 72, 16]]);
  const neckC = [[98, 74, 12], [94, 62, 10], [86, 52, 8.4], [78, 48, 7.4]];
  const H = [78, 48, 6, 0.85, -1], open = 0.2;
  const tailC = [[114, 108, 12], [132, 112, 8], [146, 106, 6], [150, 96, 4], [144, 88, 2.4]];
  const haunch = smooth([[100, 96], [116, 90], [126, 100], [124, 112], [104, 112]]) + limb([[116, 106, 7], [122, 112, 5], [116, 114, 4]], -1, 1);
  const front = limb([[96, 80, 8], [92, 96, 6], [90, 112, 5], [88, 114, 4.4]], -1, 1) + limb([[102, 82, 7], [100, 98, 5], [98, 113, 4.2]], -1, 0.9);
  const WN = membraneWing(106, 76, 56, 46, 1), WF = membraneWing(100, 74, 46, 52, 1);
  const plinth = 'M76 146V120H72V114H138V120H134V146Z';
  const gear = (x, y, r) => { let d = ''; for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; d += `M${r1(x + Math.cos(a) * r)} ${r1(y + Math.sin(a) * r)}L${r1(x + Math.cos(a) * (r + 1.8))} ${r1(y + Math.sin(a) * (r + 1.8))}`; } return d + `M${r1(x + r)} ${y}A${r} ${r} 0 1 0 ${r1(x + r - 0.01)} ${y}M${r1(x + r * 0.35)} ${y}A${r1(r * 0.35)} ${r1(r * 0.35)} 0 1 0 ${r1(x + r * 0.35 - 0.01)} ${y}`; };
  const plates = 'M100 80L108 78M100 88L110 86M102 96L112 94M93 62L98 60M89 54L93 52M120 112l4 -2M132 112l4 -3';
  const ruin = (x, h) => `M${x} 130V${130 - h}h12V130Z M${x - 2} ${130 - h}h16v-4h-16Z`;
  return svg(defs([[0, '#2a2e36'], [0.55, '#7a8088'], [1, '#d8d8d0']], '#eef2f6'), [
    rect('url(#sky)'), pool('pale', 120, 44, 70, '#f4f4ec', 0.75), circ(120, 44, 11, '#f8f8f0', 'opacity=".85"'),
    path(cloud(40, 30, 20) + cloud(180, 60, 16), '#9aa0a8', 'opacity=".6" filter="url(#soft)"'),
    path(ruin(20, 56) + ruin(44, 40) + ruin(164, 50) + 'M180 130V96h10V130Z M140 130V112L148 104V130Z', '#4a4e56'),
    path('M14 66H70V72H14Z', '#4a4e56'),
    ground(130, '#3a3c42'), path('M-6 130H206', 'none', 'stroke="#d8dce0" stroke-width=".6" opacity=".6"'),
    path('M30 132l8 -4 6 4ZM150 134l10 -3 8 3Z', '#2a2c32'),
    g('filter="url(#rim)"', [path(plinth, SIL), path(WF.skin, SIL), solid(taper(tailC) + spines(dense(tailC.slice(0, 4)), 2)), solid(front), path(torso, SIL), solid(haunch), solid(taper(neckC) + spines(dense(neckC), 2.4) + spines(dense([[110, 102, 22], [104, 88, 20], [98, 72, 16]]), 2.2)), `<g fill="${SIL}"><path d="${dragonHead(open, 0.9)}" ${tf(...H)}/></g>`, path(WN.skin, SIL)]),
    stroke(WN.bones + WF.bones, 1, '#c8ccd4', 'opacity=".75"'),
    stroke(gear(114, 100, 5.4), 0.7, '#c8ccd4', 'opacity=".8"'), stroke(plates, 0.6, '#aab0b8', 'opacity=".8"'),
    stroke('M74 120H136M80 126V146M130 126V146', 0.5, '#8a9098', 'opacity=".7"'),
    eye(...T(...H)(...DH_EYE), 1.1, '#9ae8ff', -1),
    specks(R, 18, 0, 0, 200, 130, '#f4f4f0', 0.3, 0.9, 0.6),
  ]);
}

/** Dragon, multicolor: a dragon dives steeply between a burning volcano and a storm-blue sea, wings beating, fire pouring from its jaws on one side while lightning lights its wings on the other. */
export function ndragonm() {
  const R = rng(50817);
  const torso = taper([[126, 76, 18], [104, 70, 22], [84, 66, 18]]);
  const neckC = [[88, 68, 16], [76, 70, 12.5], [64, 70, 10.5], [54, 66, 9], [46, 62, 8]];
  const H = [47, 62, 6, 0.82, -1], open = 0.7;
  const tailC = [[124, 76, 14], [142, 84, 10], [160, 84, 7], [174, 76, 4.4], [184, 66, 2.4]];
  const legs = limb([[120, 78, 12], [116, 88, 7], [124, 96, 4.6]], 1, 1.1) + limb([[88, 70, 9], [80, 78, 5.6], [72, 78, 4]], -1, 1) + limb([[96, 72, 7], [90, 82, 4.6], [84, 84, 3.4]], -1, 0.9);
  const WF = membraneWing(114, 66, 50, 26, 1), WN = membraneWing(104, 70, 64, 22, 1);
  const [mx, my] = T(...H)(...dhMouth(open));
  return svg([lin('sky', [[0, '#14244a'], [1, '#5a8ac0']]), lin('ember', [[0, '#3a0a06'], [0.5, '#b03a10'], [1, '#ffa040']]), `<linearGradient id="split" x1="0" y1="0" x2="1" y2="0"><stop offset=".38" stop-color="#fff" stop-opacity="1"/><stop offset=".56" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="half"><rect x="-2" y="-2" width="204" height="144" fill="url(#split)"/></mask>`, fireGrad(), rimFilter('rim', '#fff0e0', 0, -1), blur('soft', 1.4), blur('glow', 2.4)], [
    rect('url(#sky)'),
    path(cloud(160, 20, 28) + cloud(190, 50, 20), '#1a3460', 'opacity=".9" filter="url(#soft)"'),
    zap(bolt(184, 0, 168, 76, 8171, 6, 6), 1.1, '#7ac0ff', '#f0faff'),
    path('M90 112Q140 104 206 110V146H90Z', '#1a4a78'), stroke('M120 118h18M150 124h22M130 130h26M170 116h20', 0.8, '#bfe8ff', 'opacity=".6"'),
    g('mask="url(#half)"', [rect('url(#ember)'), pool('lava', 30, 120, 70, '#ff7a1a', 0.9), path('M-6 146L22 100H40L70 146Z', '#2a0a06'), path(flames(R, 4, 24, 38, 102, 10, 24, 4, 7), 'url(#fire)'), path('M-6 132H120V146H-6Z', '#1a0604')]),
    `<g transform="rotate(-30 110 70) translate(4 14)">`,
    g('filter="url(#rim)"', [path(WF.skin, SIL), solid(taper(tailC) + spade(184, 66, -60, 1.1)), solid(legs), path(torso, SIL), solid(taper(neckC) + spines(dense(neckC), 3) + spines(dense([[126, 74, 18], [104, 68, 22], [86, 64, 18]]), 2.6) + spines(dense(tailC), 2.2)), `<g fill="${SIL}"><path d="${dragonHead(open)}" ${tf(...H)}/></g>`, path(WN.skin, SIL)]),
    stroke(WN.bones, 0.8, '#9ad8ff', 'opacity=".7"'), stroke(WF.bones, 0.6, '#ffc080', 'opacity=".55"'),
    zap(bolt(150, 30, 136, 52, 8172, 4, 3), 0.7, '#7ac0ff', '#f0faff'),
    path(breath(mx, my, 166, 50, 22), 'url(#fire)', 'opacity=".92"'), path(breath(mx, my, 166, 36, 10), '#fff6c4', 'opacity=".7" filter="url(#soft)"'),
    eye(...T(...H)(...DH_EYE), 1, '#fff04a', -1), '</g>',
    specks(R, 18, 0, 20, 90, 140, '#ffb050', 0.3, 1), specks(R, 16, 110, 0, 200, 120, '#cfeaff', 0.3, 0.9, 0.7),
  ]);
}
