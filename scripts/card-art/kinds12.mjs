// Creature kinds, part 12: Insects, Angels, Constructs and Giants, one clear rim-lit creature each.
import { svg, lin, blur, rect, path, g, circ, ridge, peaks, specks, smooth, rimFilter, rng, between, r1, pine, blobPath, moon, solid, browEyes, openHand } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { cloud, spreadWing } from './pairs1.mjs';
import { blade, fireGrad, flames } from './pairs2.mjs';
import { SIL, pool, fig, stroke, beam, rays, sparkles, bolt, zap } from './spellkit.mjs';
import { hero, shaft, pauldrons, soldier } from './pw5.mjs';

const defs = (stops, rim, extra = []) => [lin('sky', stops), fireGrad(), rimFilter('rim', rim, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), ...extra];
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
const P = (x, y) => `${r1(x)} ${r1(y)}`;
const D2R = Math.PI / 180;

/* ------------------------------------------------------------------ shared parts */

/** A nose and chin on the side of the head the figure faces (dir 1 right, -1 left). */
const face = (b, d = 1) => { const u = b.unit, [hx, hy] = b.head; return `M${P(hx + d * u * 0.28, hy - u * 0.3)}L${P(hx + d * u * 0.56, hy + u * 0.06)}L${P(hx + d * u * 0.34, hy + u * 0.14)}L${P(hx + d * u * 0.4, hy + u * 0.3)}L${P(hx + d * u * 0.22, hy + u * 0.5)}Z`; };
/** A full beard under the chin, toward dir (0 for a front view). */
const beard = (b, d = 1, k = 1) => { const u = b.unit, [hx, hy] = b.head; if (!d) return smooth([[hx - u * 0.62, hy + u * 0.05], [hx + u * 0.62, hy + u * 0.05], [hx + u * 0.55, hy + u * (0.8 + 0.3 * k)], [hx, hy + u * (1.1 + 0.6 * k), 0], [hx - u * 0.55, hy + u * (0.8 + 0.3 * k)]]); return smooth([[hx - d * u * 0.3, hy + u * 0.1], [hx + d * u * 0.42, hy + u * 0.2], [hx + d * u * 0.3, hy + u * (0.7 + 0.4 * k)], [hx + d * u * 0.05, hy + u * (1.0 + 0.5 * k), 0], [hx - d * u * 0.2, hy + u * 0.7]]); };
/** Long hair blowing out behind the head toward dir. */
const mane = (b, dir = -1, k = 1) => { const u = b.unit, [hx, hy] = b.head; return smooth([[hx - dir * u * 0.1, hy - u * 0.95], [hx + dir * u * 0.9, hy - u * 0.7], [hx + dir * u * (1.6 + 0.6 * k), hy - u * 0.2, 0], [hx + dir * u * 1.2, hy + u * 0.05], [hx + dir * u * (1.5 + 0.5 * k), hy + u * 0.55, 0], [hx + dir * u * 0.9, hy + u * 0.5], [hx + dir * u * 0.4, hy + u * 0.75], [hx + dir * u * 0.1, hy]]); };
/** A round open-faced helm with a nose guard. */
const capHelm = (b) => { const u = b.unit, [hx, hy] = b.head; return `M${P(hx - u * 0.6, hy + u * 0.05)}V${r1(hy - u * 0.35)}Q${P(hx - u * 0.57, hy - u * 1.05)} ${P(hx, hy - u * 1.07)}Q${P(hx + u * 0.57, hy - u * 1.05)} ${P(hx + u * 0.6, hy - u * 0.35)}V${r1(hy + u * 0.05)}ZM${P(hx - u * 0.12, hy - u * 0.4)}h${r1(u * 0.24)}v${r1(u * 0.7)}h${r1(-u * 0.24)}Z`; };
/** A belted kilt or loincloth from the waist to above the knees. */
const kilt = (b, len = 1.5, sweep = 0) => { const u = b.unit, x = b.head[0], w = b.waistY - u * 0.15, k = b.hipY + u * len; return smooth([[x - u * 1.0, w], [x - u * 1.3 + sweep * u * 0.5, b.hipY + u * 0.5], [x - u * 1.45 + sweep * u * 1.2, k, 0], [x - u * 0.5 + sweep * u, k - u * 0.25], [x + sweep * u, k + u * 0.1, 0], [x + u * 0.5 + sweep * u, k - u * 0.25], [x + u * 1.45 + sweep * u * 1.2, k, 0], [x + u * 1.3 + sweep * u * 0.5, b.hipY + u * 0.5], [x + u * 1.0, w]]); };
/** A robe skirt for angels: from the waist to the ground, hem swept toward dir. */
const gown = (b, sweep = 0, flare = 1) => { const u = b.unit, x = b.head[0], w = b.waistY - u * 0.1, gy = b.ground; return smooth([[x - u * 0.75, w], [x - u * (1.1 + 0.3 * flare) + sweep * u * 0.6, (w + gy) / 2], [x - u * (1.3 + 0.6 * flare) + sweep * u * 1.6, gy, 0], [x - u * 0.4 + sweep * u * 1.4, gy - u * 0.3], [x + u * 0.3 + sweep * u * 1.5, gy + u * 0.1, 0], [x + u * (1.3 + 0.6 * flare) + sweep * u * 1.6, gy, 0], [x + u * (1.1 + 0.3 * flare) + sweep * u * 0.6, (w + gy) / 2], [x + u * 0.75, w]]); };
/** Short hair framing a front-facing head. */
const hairCap = (b, long = 0) => { const u = b.unit, [hx, hy] = b.head; return smooth([[hx - u * 0.5, hy + u * (0.3 + long)], [hx - u * 0.62, hy - u * 0.5], [hx, hy - u * 1.08], [hx + u * 0.62, hy - u * 0.5], [hx + u * 0.5, hy + u * (0.3 + long)], [hx + u * 0.36, hy - u * 0.3], [hx - u * 0.36, hy - u * 0.3]]); };
/** A glowing halo ring. */
const halo = (x, y, rx, ry, c = '#ffe890', w = 1.4) => `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(rx)}" ry="${r1(ry)}" fill="none" stroke="${c}" stroke-width="${r1(w * 3)}" opacity=".55" filter="url(#glow)"/><ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(rx)}" ry="${r1(ry)}" fill="none" stroke="#fffbe8" stroke-width="${r1(w)}"/>`;
/** A leafy tree with a branching trunk and ragged canopy. */
const tree = (R, x, y, h, fill) => { const t = h * 0.06; let d = `M${P(x - t, y)}L${P(x - t * 0.6, y - h * 0.5)}L${P(x - h * 0.2, y - h * 0.72)}L${P(x - h * 0.17, y - h * 0.75)}L${P(x, y - h * 0.58)}L${P(x + h * 0.16, y - h * 0.8)}L${P(x + h * 0.19, y - h * 0.77)}L${P(x + t * 0.6, y - h * 0.5)}L${P(x + t, y)}Z`; for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; d += blobPath(x + Math.cos(a) * h * 0.24, y - h * 0.78 + Math.sin(a) * h * 0.15, h * between(R, 0.1, 0.15)); } d += blobPath(x, y - h * 0.82, h * 0.18); return path(d, fill); };
/** A bare, crooked dead tree. */
const deadTree = (x, y, h, fill) => solid(taper([[x, y, h * 0.09], [x + h * 0.04, y - h * 0.5, h * 0.06], [x - h * 0.02, y - h, h * 0.02]]) + taper([[x + h * 0.03, y - h * 0.5, h * 0.04], [x + h * 0.25, y - h * 0.72, h * 0.03], [x + h * 0.32, y - h * 0.9, h * 0.01]]) + taper([[x + h * 0.01, y - h * 0.68, h * 0.035], [x - h * 0.22, y - h * 0.86, h * 0.012]]), fill);
/** A tiny house with a pitched roof and a lit window. */
const house = (x, y, w, h, wall, roof, win) => path(`M${P(x, y)}V${r1(y - h)}H${r1(x + w)}V${r1(y)}Z`, wall) + path(`M${P(x - w * 0.12, y - h)}L${P(x + w / 2, y - h - w * 0.55)}L${P(x + w * 1.12, y - h)}Z`, roof) + (win ? path(`M${P(x + w * 0.3, y - h * 0.65)}h${r1(w * 0.3)}v${r1(h * 0.35)}h${r1(-w * 0.3)}Z`, win) : '');
/** A far flying bird. */
const farBird = (x, y, s) => `M${r1(x - 5 * s)} ${r1(y)}Q${r1(x - 2.5 * s)} ${r1(y - 2.4 * s)} ${r1(x)} ${r1(y)}Q${r1(x + 2.5 * s)} ${r1(y - 2.4 * s)} ${r1(x + 5 * s)} ${r1(y)}`;
/** A tiny sailing ship. */
const ship = (x, y, s) => `M${P(x - 7 * s, y)}L${P(x + 7 * s, y)}L${P(x + 5 * s, y + 3 * s)}L${P(x - 5 * s, y + 3 * s)}ZM${P(x - 0.4 * s, y)}V${r1(y - 11 * s)}h${r1(0.8 * s)}V${r1(y)}ZM${P(x + 0.6 * s, y - 10 * s)}Q${P(x + 6 * s, y - 6 * s)} ${P(x + 0.6 * s, y - 1.5 * s)}ZM${P(x - 0.6 * s, y - 9 * s)}Q${P(x - 5 * s, y - 5 * s)} ${P(x - 0.6 * s, y - 2 * s)}Z`;
/** An insect leg along jointed points, ending in a small hooked foot. */
const bugLeg = (pts) => { const [fx, fy, fw] = pts[pts.length - 1], [px, py] = pts[pts.length - 2], d = Math.sign(fx - px) || 1; return taper(pts) + taper([[fx, fy, fw * 0.8], [fx + d * 3, fy + 0.6, fw * 0.35]]); };
/** Bands across a tapered body between points a and b, at fractions ts with half widths ws. */
const bands = (a, b, ts, ws) => { const dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy), nx = -dy / n, ny = dx / n; return ts.map((t, i) => { const x = a[0] + dx * t, y = a[1] + dy * t, w = ws[i]; return `M${P(x - nx * w, y - ny * w)}L${P(x + nx * w, y + ny * w)}`; }).join(''); };
const motes = (R, n, x0, y0, x1, y1, c) => specks(R, n, x0, y0, x1, y1, c, 0.3, 1.1);
const glowEye = (x, y, s, color) => `${circ(x, y, s * 2.6, color, 'opacity=".3"')}${circ(x, y, s, color)}${circ(x, y, s * 0.4, '#ffffff')}`;

/* ------------------------------------------------------------------ Insects */

/** Black Insect: a great horned carrion beetle crawls over a heap of bones beside a skull in a moonlit graveyard, its shell gleaming violet under the moon. */
export function ninsectb() {
  const R = rng(51201);
  const shell = smooth([[58, 106], [60, 90], [76, 78], [98, 74], [117, 79], [126, 91], [124, 104], [96, 108]]);
  const prono = smooth([[116, 83], [129, 79], [140, 86], [141, 99], [124, 104]]);
  const head = smooth([[138, 90], [148, 88], [155, 95], [151, 103], [139, 101]]);
  const horn = taper([[147, 92, 6], [155, 83, 4.4], [159, 71, 2.8], [155, 60, 0.9]]);
  const horn2 = taper([[130, 83, 5], [137, 74, 3], [142, 68, 0.9]]);
  const jaw = taper([[152, 100, 2.2], [160, 103, 1.2]]);
  const ant = taper([[151, 95, 0.9], [161, 91, 0.7]]) + blobPath(162, 90.5, 1.5);
  const near = bugLeg([[134, 100, 4.6], [148, 104, 3.4], [152, 121, 2]]) + bugLeg([[110, 104, 5], [118, 108, 3.6], [120, 121, 2]]) + bugLeg([[84, 104, 5], [74, 108, 3.8], [72, 121, 2]]);
  const far = bugLeg([[128, 99, 3.6], [136, 106, 2.8], [138, 120, 1.6]]) + bugLeg([[100, 104, 4], [96, 110, 3], [98, 120, 1.6]]) + bugLeg([[76, 102, 4], [64, 104, 3], [58, 120, 1.6]]);
  const skull = smooth([[22, 122], [18, 108], [26, 98], [38, 97], [45, 105], [44, 114], [40, 116], [40, 122]]) + 'M24 122h14v3h-14Z';
  const bones = taper([[166, 124, 2.4], [190, 118, 2.2]]) + blobPath(166, 124, 2.2) + blobPath(190, 118, 2.2) + taper([[172, 116, 2], [186, 125, 2]]) + blobPath(172, 116, 1.8) + blobPath(186, 125, 1.8);
  const heap = 'M-6 122Q40 117 100 121Q160 118 206 122V146H-6Z';
  const stones = 'M150 100v-14q6 -8 12 0v14ZM176 102v-10h10v10ZM8 100v-12q5 -6 10 0v12ZM183 92h-4v-4h4Z';
  return svg(defs([[0, '#07040f'], [0.45, '#22103c'], [0.8, '#53306e'], [1, '#8a5a96']], '#d8b4ff'), [
    rect('url(#sky)'), moon(56, 34, 12, '#efe4ff', 3.2),
    path(cloud(120, 24, 26) + cloud(176, 40, 18), '#1a0c2c', 'opacity=".7" filter="url(#soft)"'),
    ridge(R, 92, 3, 5, '#2c1a44'), path(stones, '#24143a'), deadTree(34, 98, 34, '#22123a'), deadTree(188, 96, 30, '#22123a'),
    ridge(R, 104, 2, 6, '#1c1030'), pool('mist', 100, 104, 90, '#a070e0', 0.32),
    path('M-6 108Q60 102 110 108T206 106', 'none', 'stroke="#c8a0ff" stroke-width="5" opacity=".18" filter="url(#smoke)"'),
    path(heap, '#140a20'), pool('lit', 100, 92, 46, '#c090ff', 0.3),
    g('filter="url(#rim)"', [solid(far), solid(bones), solid(skull), solid(near + shell + prono + head + horn + horn2 + jaw + ant)]),
    circ(28, 108, 3.4, '#000'), circ(37, 108, 3.2, '#000'), circ(28, 108, 1.4, '#c080ff', 'filter="url(#soft)"'), circ(37, 108, 1.3, '#c080ff', 'filter="url(#soft)"'), path('M32 112l-1.5 3h3Z', '#000'),
    stroke('M68 90Q88 77 114 82', 1.4, '#e0c8ff', 'opacity=".6"'), stroke('M64 100Q92 96 122 99', 0.6, '#b890e8', 'opacity=".45"'), stroke('M124 86Q133 82 139 88', 0.9, '#e0c8ff', 'opacity=".55"'),
    glowEye(146, 94, 1.1, '#c890ff'),
    motes(R, 30, 0, 40, 200, 120, '#d8b8ff'),
  ]);
}

/** Red Insect: a giant fire wasp with a striped abdomen and a long stinger flies over a lava field, its glassy wings blurred and glowing in the volcanic light. */
export function ninsectr() {
  const R = rng(51202);
  const head = smooth([[136, 52], [146, 47], [155, 53], [153, 64], [143, 67], [134, 61]]);
  const thorax = smooth([[106, 62], [111, 52], [126, 49], [137, 55], [135, 68], [121, 74], [108, 71]]);
  const waist = taper([[109, 66, 5], [100, 71, 3]]);
  const abdA = [101, 71], abdB = [56, 102];
  const abd = taper([[101, 71, 6], [92, 76, 17], [78, 85, 18.5], [66, 94, 11], [57, 101, 3]]);
  const sting = taper([[58, 101, 2], [49, 110, 0.5]]);
  const mand = taper([[150, 64, 2.2], [156, 69, 1]]);
  const ant = taper([[146, 49, 1.3], [151, 38, 1], [161, 33, 0.6]]) + taper([[141, 49, 1.2], [141, 37, 0.9], [149, 27, 0.6]]);
  const legs = bugLeg([[128, 70, 3], [139, 82, 2.2], [137, 96, 1.2]]) + bugLeg([[120, 72, 3], [125, 86, 2.2], [119, 99, 1.2]]) + bugLeg([[112, 70, 3], [103, 83, 2.2], [95, 93, 1.2]]);
  const fore = smooth([[121, 52], [106, 34], [86, 19], [66, 15], [60, 22], [74, 35], [110, 57]]);
  const hind = smooth([[116, 57], [100, 47], [82, 42], [72, 47], [86, 56], [111, 61]]);
  const fore2 = smooth([[124, 52], [116, 32], [104, 14], [92, 10], [92, 18], [104, 34], [118, 55]]);
  const veins = 'M118 54L72 20M104 40L82 30M96 34L90 22M114 58L78 46M100 50L88 47';
  return svg(defs([[0, '#160402'], [0.45, '#5e1408'], [0.8, '#c4461a'], [1, '#ffa850']], '#ffcf90'), [
    rect('url(#sky)'), pool('erupt', 170, 70, 80, '#ff7a20', 0.6),
    path('M140 96L162 58h10l24 38Z', '#2a0c06'), path(flames(R, 5, 160, 174, 60, 8, 18, 4, 7), 'url(#fire)'), path(cloud(166, 40, 22), '#3a1408', 'opacity=".75" filter="url(#smoke)"'),
    peaks(R, 100, 10, 26, 6, '#3a1208'), ridge(R, 108, 3, 5, '#2a0c06'),
    ground(116, '#1e0804'), path('M-6 126Q40 118 90 124T206 120V128Q140 132 90 130T-6 134Z', '#ff8a24', 'opacity=".85"'), path('M-6 127Q40 121 90 126T206 123', 'none', 'stroke="#fff0b0" stroke-width=".8" opacity=".8"'), pool('lava', 100, 126, 70, '#ff6a20', 0.45),
    path(flames(R, 8, 4, 196, 118, 4, 9, 2, 4), 'url(#fire)', 'opacity=".8"'),
    g('opacity=".9"', [path(fore + fore2, '#ffd8a8', 'opacity=".22"'), path(hind, '#ffd8a8', 'opacity=".18"'), stroke(fore + fore2 + hind, 0.7, '#ffe8c0', 'opacity=".75"'), stroke(veins, 0.4, '#ffe8c0', 'opacity=".5"')]),
    pool('hero', 108, 64, 46, '#ffb060', 0.3),
    g('filter="url(#rim)"', [solid(legs + abd + sting + waist + thorax + head + mand + ant)]),
    stroke(bands(abdA, abdB, [0.28, 0.44, 0.6, 0.74], [7.5, 8.6, 7.4, 4.6]), 1.8, '#ff9a30', 'opacity=".85"'),
    glowEye(147, 56, 1.6, '#ffb040'),
    path(Array.from({ length: 22 }, () => { const x = between(R, 0, 200), y = between(R, 10, 120); return `M${P(x, y)}l${r1(between(R, -1, 1))} -3`; }).join(''), 'none', 'stroke="#ffc060" stroke-width=".7" opacity=".7"'),
    motes(R, 34, 0, 20, 200, 130, '#ffb060'),
  ]);
}

/** Green Insect: a slim praying mantis stands poised on a mossy jungle branch, its triangular head turned forward and its spiked forelegs folded and raised to strike, great leaves and shafts of gold-green light around it. */
export function ninsectg() {
  const R = rng(51203);
  const branch = taper([[-8, 122, 9], [60, 118, 8], [120, 114, 7], [206, 108, 6]]) + taper([[160, 110, 4], [182, 96, 2.4], [194, 88, 1]]);
  const abd = taper([[112, 90, 6], [132, 92, 9], [156, 96, 7.5], [176, 101, 2.6]]);
  const wing = smooth([[112, 87], [140, 87], [170, 97], [146, 94], [118, 91]]);
  const thorax = taper([[115, 91, 6.5], [104, 78, 4], [92, 62, 3.6]]);
  const head = smooth([[73, 45, 0], [86, 49], [100, 43, 0], [95, 52], [88, 61, 0], [80, 52]]) + blobPath(75, 46, 4) + blobPath(98, 44.5, 4);
  const ant = taper([[83, 46, 0.8], [96, 30, 0.6], [114, 22, 0.4]]) + taper([[90, 45, 0.8], [106, 32, 0.6], [126, 28, 0.4]]);
  const fore = (dx, dy) => {
    const C = [97 + dx, 70 + dy], K = [84 + dx, 82 + dy], T = [68 + dx, 62 + dy], E = [76 + dx, 80 + dy];
    const fem = taper([[...C, 3.6], [...K, 3.4]]) + taper([[...K, 4], [(K[0] + T[0]) / 2, (K[1] + T[1]) / 2, 4.2], [...T, 2.6]]);
    const spikes = [0.25, 0.45, 0.65, 0.85].map((t) => { const x = K[0] + (T[0] - K[0]) * t, y = K[1] + (T[1] - K[1]) * t; return `M${P(x - 1.2, y + 1.4)}L${P(x - 4.6, y + 3.6)}L${P(x + 0.8, y + 2.6)}Z`; }).join('');
    const tib = taper([[...T, 2.2], [(T[0] + E[0]) / 2 - 1, (T[1] + E[1]) / 2, 1.8], [...E, 1.2]]) + [0.35, 0.6, 0.85].map((t) => { const x = T[0] + (E[0] - T[0]) * t, y = T[1] + (E[1] - T[1]) * t; return `M${P(x + 0.6, y)}L${P(x + 3.6, y - 1.6)}L${P(x + 0.8, y + 1.6)}Z`; }).join('') + `M${P(E[0] - 1, E[1] - 0.6)}q4 1 3 5q-1 -3 -4 -3.4Z`;
    return fem + spikes + tib;
  };
  const legs = bugLeg([[110, 90, 2], [100, 82, 1.7], [94, 113, 1.1]]) + bugLeg([[114, 92, 1.8], [122, 82, 1.5], [124, 112, 1]]) + bugLeg([[124, 93, 2], [142, 80, 1.7], [152, 109, 1.1]]) + bugLeg([[128, 94, 1.8], [134, 84, 1.5], [138, 110, 1]]);
  const leaf = (x, y, L, a, w = 0.32) => { const c = Math.cos(a), s = Math.sin(a), nx = -s, ny = c, Q = (t, o) => P(x + c * L * t + nx * L * o, y + s * L * t + ny * L * o); return `M${Q(0, 0)}Q${Q(0.4, w)} ${Q(1, 0)}Q${Q(0.4, -w)} ${Q(0, 0)}Z`; };
  return svg(defs([[0, '#0c2410'], [0.5, '#2f6a2a'], [0.85, '#9ac050'], [1, '#e8e890']], '#e8ffb0'), [
    rect('url(#sky)'), pool('sun', 150, 30, 90, '#fff4b0', 0.55),
    beam(140, -4, 110, 140, 6, 22, '#fff8c0', 0.22), beam(176, -4, 160, 140, 4, 14, '#fff8c0', 0.18), beam(50, -4, 30, 140, 4, 16, '#f0ffb0', 0.14),
    tree(R, 14, 122, 104, '#16381a'), tree(R, 190, 124, 92, '#1a4220'), path(leaf(0, 62, 40, -0.5) + leaf(206, 52, 40, Math.PI + 0.5) + leaf(206, 124, 48, Math.PI - 0.3), '#1e4a22'),
    path(leaf(30, 146, 40, -1.2) + leaf(60, 148, 34, -1.6) + leaf(180, 148, 36, -1.9), '#143418'),
    pool('hero', 110, 76, 52, '#e8ff90', 0.32),
    g('filter="url(#rim)"', [solid(branch), solid(fore(7, 3)), solid(legs + abd + wing + thorax + ant + head), solid(fore(0, 0))]),
    stroke('M120 89Q144 88 164 95', 0.6, '#d8ff90', 'opacity=".6"'),
    glowEye(75, 46, 1.4, '#c8ff70'), glowEye(98, 44.5, 1.4, '#c8ff70'),
    path(leaf(10, 106, 26, -0.2) + leaf(190, 114, 22, Math.PI + 0.4), '#2a6030', 'opacity=".9"'),
    stroke('M-8 120Q60 115 206 106', 0.8, '#c8f080', 'opacity=".4"'),
    motes(R, 34, 0, 0, 200, 130, '#f4ffb0'), sparkles(R, 5, 130, 10, 196, 60, '#ffffe0', 1.5),
  ]);
}

/** Colorless Insect: a clockwork dragonfly of riveted steel with four lattice wings and glass lens eyes hovers above a ruined colonnade in cold pale light, a small gear turning in its back. */
export function ninsectc() {
  const R = rng(51204);
  const cy = 62;
  const head = blobPath(44, cy, 7.5);
  const thorax = smooth([[52, cy - 5], [64, cy - 8], [76, cy - 5], [78, cy + 5], [64, cy + 8], [52, cy + 5]]);
  let abd = '';
  for (let i = 0; i < 9; i++) { const x = 79 + i * 9, w = 6 - i * 0.4; abd += `M${P(x, cy - w / 2)}h7.6v${r1(w)}h-7.6Z`; }
  abd += `M${P(160, cy - 2)}l9 -4l-1 4l1 4l-9 -4Z`;
  const wingUp = (rx, tx, ty, w) => smooth([[rx - 2, cy - 4], [rx + (tx - rx) * 0.35 - w, cy - 4 - (cy - ty) * 0.4], [tx - w * 0.6, ty + 4], [tx, ty, 0], [tx + w * 0.7, ty + 6], [rx + (tx - rx) * 0.4 + w, cy - 4 - (cy - ty) * 0.35], [rx + 3, cy - 4]]);
  const mirror = (d) => d.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (_, x, y) => `${x} ${r1(2 * cy - Number(y))}`);
  const wU = wingUp(62, 46, 14, 7) + wingUp(72, 98, 18, 7);
  const wD = mirror(wU);
  const veinsU = `M60 ${cy - 4}L46 14M70 ${cy - 4}L98 18M56 40L51 40M54 30L49 30M78 40L84 40M84 30L90 30M58 ${cy - 14}L52 ${cy - 16}M76 ${cy - 14}L82 ${cy - 16}`;
  const veins = veinsU + mirror(veinsU);
  const legs = bugLeg([[58, cy + 5, 1.6], [56, cy + 12, 1.2], [50, cy + 16, 0.8]]) + bugLeg([[64, cy + 6, 1.6], [66, cy + 13, 1.2], [62, cy + 18, 0.8]]) + bugLeg([[70, cy + 5, 1.6], [76, cy + 12, 1.2], [76, cy + 18, 0.8]]);
  const cols = 'M120 122V60h10v62ZM146 122V44h10v78ZM172 122V52h10v70ZM118 60h14v-5h-14ZM144 44h14v-5h-14ZM170 52h14v-5h-14ZM146 44Q164 22 182 47h-6Q164 32 156 44Z';
  const broken = 'M10 122V84l4 -4 6 6v36ZM28 122V96l3 3 4 -5 2 3v25Z';
  return svg(defs([[0, '#22262e'], [0.5, '#5c6470'], [0.85, '#a8b0b8'], [1, '#d8dce0']], '#eef4fa'), [
    rect('url(#sky)'), circ(150, 36, 12, '#f4f6f8', 'filter="url(#soft)" opacity=".85"'), pool('sun', 150, 36, 70, '#e8eef4', 0.5),
    path(cloud(60, 30, 28) + cloud(180, 70, 20), '#8a929c', 'opacity=".5" filter="url(#smoke)"'),
    ridge(R, 104, 3, 5, '#6a727c'), path(cols, '#3c424a'), path(broken, '#3c424a'), path('M100 122l6 -8h14l4 8ZM40 122l3 -5h9l2 5Z', '#2c3038'),
    ground(120, '#262a30'), path('M-6 120H206', 'none', 'stroke="#c8d0d8" stroke-opacity=".35"'),
    `<ellipse cx="100" cy="126" rx="50" ry="3" fill="#000" opacity=".35"/>`,
    pool('hero', 90, cy, 60, '#dce8f4', 0.35),
    path(wU + wD, '#d8ecff', 'opacity=".2"'), stroke(veins, 0.4, '#e8f4ff', 'opacity=".55"'),
    g('filter="url(#rim)"', [stroke(wU + wD, 1.1, SIL), solid(legs + thorax + abd + head)]),
    `<circle cx="66" cy="${cy}" r="3.4" fill="none" stroke="#c8d4e0" stroke-width=".9" stroke-dasharray="1.2 .9"/>`, circ(66, cy, 1.2, '#e8f0f8'),
    ...[[56, cy - 3], [56, cy + 3], [74, cy - 3], [74, cy + 3]].map(([x, y]) => circ(x, y, 0.7, '#b8c4d0')),
    ...Array.from({ length: 9 }, (_, i) => circ(82.8 + i * 9, cy, 0.55, '#b8c4d0')).join(''),
    glowEye(42, cy - 4, 1.8, '#9ad8ff'), glowEye(42, cy + 4, 1.8, '#9ad8ff'),
    motes(R, 26, 0, 10, 200, 120, '#eef2f6'),
  ]);
}

/** Multicolor Insect: a great butterfly perches with wings spread on a tall flower where a golden-green forest morning on one side meets a red-violet sunset on the other, its wing eyespots glowing in both colors. */
export function ninsectm() {
  const R = rng(51205);
  const cx = 100;
  const foreL = smooth([[cx - 2, 64], [cx - 16, 42], [cx - 40, 26], [cx - 60, 24, 0], [cx - 64, 40], [cx - 54, 62], [cx - 22, 74]]);
  const hindL = smooth([[cx - 2, 74], [cx - 26, 78], [cx - 46, 92], [cx - 44, 108], [cx - 30, 112], [cx - 18, 102], [cx - 4, 86]]);
  const mir = (d) => d.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (_, x, y) => `${r1(2 * cx - Number(x))} ${y}`);
  const wings = foreL + hindL + mir(foreL + hindL);
  const body = taper([[cx, 58, 4.4], [cx, 70, 6], [cx, 92, 4.4], [cx, 102, 1.6]]) + blobPath(cx, 56, 4.2);
  const ant = taper([[cx - 1.5, 53, 0.9], [cx - 8, 40, 0.7], [cx - 14, 32, 0.6]]) + blobPath(cx - 14.5, 31.5, 1.6) + taper([[cx + 1.5, 53, 0.9], [cx + 8, 40, 0.7], [cx + 14, 32, 0.6]]) + blobPath(cx + 14.5, 31.5, 1.6);
  const legs = taper([[cx - 2, 80, 1.2], [cx - 6, 92, 1], [cx - 4, 104, 0.8]]) + taper([[cx + 2, 80, 1.2], [cx + 6, 92, 1], [cx + 4, 104, 0.8]]);
  const stem = taper([[cx + 4, 146, 3.6], [cx + 2, 124, 3], [cx, 108, 2.6]]) + `M${P(cx + 3, 128)}q14 -6 22 -18q-14 4 -22 14Z` + `M${P(cx + 1, 136)}q-14 -4 -20 -16q12 2 20 12Z`;
  const bloom = Array.from({ length: 7 }, (_, i) => { const a = Math.PI + (i / 6) * Math.PI; return blobPath(cx + Math.cos(a) * 9, 107 + Math.sin(a) * 4, 4.4); }).join('') + blobPath(cx, 108, 6);
  const spots = (color, side) => [[cx + side * 42, 42, 6.5], [cx + side * 28, 56, 3.6], [cx + side * 30, 96, 5]].map(([x, y, r]) => circ(x, y, r * 1.8, color, 'opacity=".35" filter="url(#glow)"') + `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="none" stroke="${color}" stroke-width="1.4"/>` + circ(x, y, r * 0.45, color)).join('');
  const veinsL = `M${cx - 3} 66L${cx - 56} 30M${cx - 3} 68L${cx - 60} 46M${cx - 3} 70L${cx - 46} 66M${cx - 4} 80L${cx - 40} 100M${cx - 4} 82L${cx - 24} 108`;
  return svg([lin('sky', [[0, '#3a7a2a'], [0.45, '#c8c050'], [0.55, '#e0703a'], [1, '#5a1a4a']], 1, 0), lin('fade', [[0, '#000', 0], [0.7, '#000', 0], [1, '#000', 0.45]]), rimFilter('rim', '#fff0d0', 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4)], [
    rect('url(#sky)'), rect('url(#fade)'), pool('sunL', 30, 30, 70, '#fff4b0', 0.55), pool('sunR', 172, 92, 70, '#ff6a3a', 0.6), circ(172, 92, 9, '#ffd0a0', 'filter="url(#soft)"'),
    beam(30, -4, 10, 140, 4, 18, '#fff8c0', 0.2), beam(54, -4, 50, 140, 3, 12, '#fff8c0', 0.16),
    tree(R, 14, 132, 90, '#1e4a1e'), pine(40, 134, 54, '#24521e'),
    peaks(R, 124, 6, 20, 4, '#4a1438', 'opacity=".9"').replace('M-10', 'M110').replace(/L-10 /, 'L110 '),
    path('M110 140L130 112L146 124L166 100L190 122L206 110V146H110Z', '#3a0e2e'),
    ground(132, '#1a1418'), path('M-6 132H100V146H-6Z', '#173a16'), path('M100 132H206V146H100Z', '#2a0c22'),
    pool('hero', cx, 70, 60, '#fff0d0', 0.3),
    g('filter="url(#rim)"', [solid(stem + bloom), solid(wings), solid(legs + body + ant)]),
    stroke(veinsL, 0.5, '#d0f080', 'opacity=".45"'), stroke(mir(veinsL), 0.5, '#ffb070', 'opacity=".45"'),
    spots('#c8ff60', -1), spots('#ff7a40', 1),
    path(`M${cx - 40} 30Q${cx - 60} 26 ${cx - 62} 40`, 'none', 'stroke="#f4ffb0" stroke-width=".8" opacity=".6"'), path(`M${cx + 40} 30Q${cx + 60} 26 ${cx + 62} 40`, 'none', 'stroke="#ffd0a0" stroke-width=".8" opacity=".6"'),
    motes(R, 18, 0, 10, 96, 130, '#f8ffc0'), motes(R, 18, 104, 10, 200, 130, '#ffb070'),
  ]);
}

/* ------------------------------------------------------------------ Angels */

/** White Angel: an armored angel with a halo hovers on great wings high above a cathedral town at dawn, a shining sword raised in one hand and the other hand stretched open in blessing over the tiny rooftops below. */
export function nangelw() {
  const R = rng(51206);
  const a = hero(100, 96, 62, { build: 0.95, stance: 0.4, armR: [1.2, -0.5, 1.9, -1.7], armL: [1.1, 0.5, 2.3, 0.9] });
  const u = a.unit, [hx, hy] = a.head, sy = a.shoulderY, [sx, syy] = a.hands.R, [lx, ly] = a.hands.L;
  const wings = spreadWing(hx - u * 0.5, sy + 3, 60, 28, -1, 7) + spreadWing(hx + u * 0.5, sy + 3, 60, 28, 1, 7);
  const gy = syy - 3, len = 31;
  const sw = blade(sx, gy, -90, len, 4);
  const hilt = `M${P(sx, syy + 3)}V${r1(gy)}`, guard = `M${P(sx - 6, gy)}H${r1(sx + 6)}`;
  const hand = openHand(lx - 1, ly + 0.5, 160, 6, SIL);
  const cath = 'M150 128V112l5 -5 5 5V128ZM160 128V114h18v14ZM178 128V106l4 -6V92l2 -8 2 8v8l4 6V128Z';
  let town = '';
  [[8, 128, 9, 7], [20, 128, 8, 9], [32, 128, 10, 6], [46, 128, 8, 8], [58, 128, 9, 6], [72, 128, 8, 7], [86, 128, 10, 6], [100, 128, 8, 8], [112, 128, 9, 6], [126, 128, 8, 7], [138, 128, 8, 6]].forEach(([x, y, w, h]) => { town += house(x, y, w, h, '#7a5a40', '#5a3e2c', '#ffe090'); });
  return svg(defs([[0, '#5a6aa8'], [0.45, '#d8b080'], [0.8, '#ffe4a8'], [1, '#fff6dc']], '#fff4c8'), [
    rect('url(#sky)'), rays(hx, sy, 16, 140, 30, '#fff4c8', 1.1, 0.3), pool('an', hx, sy + 6, 64, '#fff0b8', 0.8),
    path(cloud(26, 26, 22) + cloud(178, 22, 20), '#fff4e0', 'opacity=".6" filter="url(#soft)"'),
    ridge(R, 112, 3, 5, '#c89a6a'), ground(124, '#8a6440'), path('M-6 128H206V146H-6Z', '#5e4028'),
    path(cath, '#6a4a34'), path('M166 118h4v6h-4ZM183 108h3v6h-3Z', '#ffe090'), town,
    beam(lx - 4, ly + 2, 40, 126, 2, 24, '#fff4c8', 0.25),
    `<ellipse cx="${r1(hx)}" cy="122" rx="20" ry="2.4" fill="#fff4c8" opacity=".35" filter="url(#soft)"/>`,
    g('opacity=".7" filter="url(#smoke)"', [solid(wings, '#fff6c8')]),
    g('filter="url(#rim)"', [solid(wings), fig(a), path(gown(a, 0.3, 0.7), SIL), path(pauldrons(a, 0.45), SIL), path(hairCap(a, 0.5), SIL), path(face(a, -1), SIL), stroke(hilt, 2.2), stroke(guard, 2), circ(sx, syy + 3.6, 1.4, SIL), hand]),
    path(sw, '#ffe8a0', 'filter="url(#glow)" opacity=".8"'), path(sw, '#fffbe8'), stroke(`M${P(sx, gy - 2)}V${r1(gy - len * 0.85)}`, 0.5, '#d8b060'),
    halo(hx, hy - u * 1.25, u * 1.0, u * 0.3),
    sparkles(R, 10, 20, 70, 180, 118, '#fffbe8', 1.8), motes(R, 30, 0, 10, 200, 120, '#fff2c0'),
  ]);
}

/** Multicolor Angel: a long-haired angel stands on a sea cliff with her wings raised and a tall spear planted beside her, a golden dawn breaking behind her and a blue lightning storm rolling over the sea she guards. */
export function nangelm() {
  const R = rng(51207);
  const a = hero(78, 108, 64, { build: 0.95, stance: 0.5, armR: [0.8, 0.9, 1.7, 1.0], armL: [0.3, 1.3, 0.6, 2.4] });
  const u = a.unit, [hx, hy] = a.head, sy = a.shoulderY, [rx, ry] = a.hands.R;
  const wings = spreadWing(hx - u * 0.5, sy + 2, 44, 42, -1, 7) + spreadWing(hx + u * 0.5, sy + 2, 44, 42, 1, 7);
  const sp = shaft(a.hands.R, -90, 34, 108 - ry), [tx, ty] = sp.top;
  const tip = `M${P(tx - 2.4, ty + 2)}L${P(tx, ty - 9)}L${P(tx + 2.4, ty + 2)}Z`;
  const cliff = 'M-6 108H120L128 116L124 126L132 146H-6Z';
  const sea = Array.from({ length: 9 }, (_, i) => { const y = 112 + i * 3.6, x = between(R, 120, 190); return `M${r1(x)} ${r1(y)}q6 -2.4 12 0q5 2 10 -0.6`; }).join('');
  return svg([lin('sky', [[0, '#ffe8b0'], [0.4, '#e8b878'], [0.6, '#4a7ab0'], [1, '#0c2248']], 1, 0), lin('vfade', [[0, '#000', 0.35], [0.5, '#000', 0], [1, '#000', 0]]), fireGrad(), rimFilter('rim', '#fff4dc', 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4)], [
    rect('url(#sky)'), rect('url(#vfade)'), pool('sun', 30, 96, 80, '#fff0b8', 0.8), circ(30, 98, 10, '#fffbe8', 'filter="url(#soft)"'), rays(30, 98, 12, 120, 22, '#fff4c8', 1, 0.28),
    path(cloud(160, 22, 34) + cloud(196, 44, 26) + cloud(124, 14, 22), '#102a52', 'opacity=".9" filter="url(#soft)"'),
    zap(bolt(176, 30, 168, 108, 51270, 6, 7), 1, '#8ac8ff', '#f4faff'), zap(bolt(150, 34, 158, 70, 51271, 4, 5), 0.6, '#8ac8ff', '#f4faff'),
    path('M-6 104Q40 100 120 104V146H-6Z', '#c89868'), path('M112 106H206V146H112Z', '#1a4a7a'), stroke(sea, 0.8, '#bfe8ff', 'opacity=".55"'),
    path(cliff, '#3a2a26'), path('M-6 108H120', 'none', 'stroke="#ffe8b0" stroke-width=".8" opacity=".6"'),
    pool('hero', hx, sy + 6, 52, '#fff4d0', 0.4),
    g('filter="url(#rim)"', [solid(wings), fig(a), path(gown(a, 0.4, 0.7), SIL), path(hairCap(a, 1.3), SIL), path(face(a, 1), SIL), stroke(sp.d, 1.8), path(tip, SIL)]),
    halo(hx, hy - u * 1.2, u * 0.95, u * 0.28),
    circ(tx, ty - 3, 3, '#bfe8ff', 'filter="url(#glow)" opacity=".8"'),
    sparkles(R, 6, 4, 40, 90, 100, '#fffbe8', 1.6), motes(R, 18, 0, 20, 100, 110, '#fff0c0'), motes(R, 18, 110, 20, 200, 130, '#bfe8ff'),
  ]);
}

/* ------------------------------------------------------------------ Construct */

/** Colorless Construct: a hulking riveted iron construct with ball-jointed limbs, a visor slit and a glowing core in its chest stomps through a ruined stone hall, one great fist raised. */
export function nconstructc() {
  const R = rng(51208);
  const torso = smooth([[74, 50], [100, 46], [126, 50], [133, 62, 0], [122, 86], [78, 86], [67, 62, 0]]);
  const pelvis = 'M84 86H116L113 99H87Z';
  const head = 'M90 30Q100 25 110 30V46H90Z';
  const neck = 'M95 45H105V50H95Z';
  const shL = blobPath(70, 55, 10), shR = blobPath(130, 55, 10);
  const armL = taper([[68, 60, 10], [60, 78, 8]]) + blobPath(60, 80, 5.6) + taper([[60, 82, 9], [56, 100, 12]]) + 'M47 100h18v12l-3 3h-12l-3 -3Z';
  const armR = taper([[133, 60, 10], [148, 72, 8]]) + blobPath(149, 73, 5.6) + taper([[150, 72, 9], [154, 52, 12]]) + 'M145 52h18v-12l-3 -3h-12l-3 3Z';
  const legL = taper([[92, 98, 13], [86, 110, 10]]) + blobPath(86, 112, 6) + taper([[86, 114, 10], [82, 122, 12]]) + 'M70 121h22l1 7H68Z';
  const legR = taper([[109, 98, 13], [117, 110, 10]]) + blobPath(117, 112, 6) + taper([[117, 114, 10], [121, 122, 12]]) + 'M111 121h22l2 7h-25Z';
  const rivets = [[78, 54], [100, 50], [122, 54], [72, 66], [128, 66], [80, 80], [120, 80], [88, 90], [112, 90], [92, 34], [108, 34], [64, 52], [136, 52], [70, 47], [130, 47], [52, 106], [60, 106], [150, 46], [158, 46], [76, 124], [118, 124]];
  const seams = 'M78 70H122M100 50V62M100 78V86M86 92H114M90 40H110M47 106H65M145 46H163';
  const hall = 'M8 128V30h14v98ZM178 128V36h14v92ZM4 30h22v-6H4ZM174 36h22v-6h-22ZM26 38Q100 -6 174 44l-2 6Q100 4 26 46Z';
  return svg(defs([[0, '#1a1e26'], [0.5, '#4a525e'], [0.85, '#8a929c'], [1, '#c0c6cc']], '#e6eef6'), [
    rect('url(#sky)'), beam(150, -4, 120, 128, 8, 30, '#e8eef4', 0.18), beam(60, -4, 70, 128, 6, 20, '#e8eef4', 0.12),
    path(hall, '#2c3038'), path('M40 128V70h10v58ZM150 128V76h10v52Z', '#353a42'), path('M38 70h14v-4H38ZM148 76h14v-4h-14Z', '#353a42'), path('M150 76l4 -10 6 6Z', '#454a54'),
    ground(126, '#24272d'), path('M-6 126H206', 'none', 'stroke="#c8d0d8" stroke-opacity=".3"'), path('M20 130l8 -5h8l3 5ZM160 132l6 -6h10l2 6ZM60 134l3 -3h6l2 3Z', '#3a3f48'),
    `<ellipse cx="100" cy="128" rx="44" ry="3" fill="#000" opacity=".4"/>`,
    pool('hero', 100, 70, 60, '#d8e4f0', 0.3),
    g('filter="url(#rim)"', [solid(legL + legR + pelvis + armL + torso + neck + head + shL + shR + armR)]),
    stroke(seams, 0.6, '#8a96a4', 'opacity=".75"'), ...rivets.map(([x, y]) => circ(x, y, 0.9, '#b8c2cc')),
    ...[[60, 80], [149, 73], [86, 112], [117, 112]].map(([x, y]) => circ(x, y, 2.2, '#9ad8ff', 'opacity=".5" filter="url(#soft)"')),
    `<rect x="92" y="35" width="16" height="3.4" rx="1" fill="#9ad8ff" filter="url(#glow)"/><rect x="93" y="35.7" width="14" height="2" rx="1" fill="#eafbff"/>`,
    pool('core', 100, 66, 14, '#9ad8ff', 0.8), `<circle cx="100" cy="66" r="7" fill="none" stroke="#c8ecff" stroke-width="1.2"/>`, circ(100, 66, 3.2, '#eafbff'),
    stroke('M100 59v-3M100 73v3M93 66h-3M107 66h3', 0.8, '#c8ecff'),
    path(Array.from({ length: 10 }, () => { const x = between(R, 30, 170), y = between(R, 120, 128); return `M${P(x, y)}l${r1(between(R, -3, 3))} -${r1(between(R, 2, 5))}`; }).join(''), 'none', 'stroke="#a8b0b8" stroke-width=".8" opacity=".5"'),
    motes(R, 28, 0, 10, 200, 120, '#e8eef4'),
  ]);
}

/* ------------------------------------------------------------------ Giants */

/** White Giant: a towering bearded giant in a round helm stands guard behind a walled town at dawn, a huge round shield on one arm and a spear taller than the towers planted at his side, tiny soldiers on the walls at his feet. */
export function ngiantw() {
  const R = rng(51209);
  const b = hero(104, 128, 112, { build: 1.35, stance: 0.8, armL: [0.5, 1.3, 0.9, 2.3], armR: [0.6, 1.2, 1.3, 2.2] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L;
  const sp = shaft(b.hands.R, -90, 70, 128 - b.hands.R[1]), [tx, ty] = sp.top;
  const tip = `M${P(tx - 3, ty + 2)}L${P(tx, ty - 10)}L${P(tx + 3, ty + 2)}Z`;
  const shield = blobPath(lx - 2, ly - u * 0.6, u * 1.7);
  const wall = 'M18 128V116h6v-3h3v3h4v-3h3v3h4v-3h3v3h4v-3h3v3h4v-3h3v3h4v-3h3v3h4v-3h3v3h4v-3h3v3h4v-3h3v3h4v-3h3v3h4v-3h3v3h4v-3h3v3h4v-3h3v3h4v-3h3v3h4v-3h3v3h4v-3h3v3h4v-3h3v3h4v-3h3v3h4v-3h3v3h6V128Z';
  const towers = 'M40 128V106h8v22ZM38 106h12l-6 -7ZM100 128V108h10v20ZM98 108h14l-7 -8ZM160 128V104h8v24ZM158 104h12l-6 -7Z';
  return svg(defs([[0, '#4a5a98'], [0.4, '#d0a878'], [0.75, '#ffdc98'], [1, '#fff4d8']], '#fff0c4'), [
    rect('url(#sky)'), pool('sun', 160, 56, 90, '#fff2c0', 0.8), circ(160, 56, 12, '#fffbe8', 'filter="url(#soft)"'), rays(160, 56, 16, 150, 28, '#fff4c8', 1.1, 0.28),
    path(cloud(36, 40, 26) + cloud(186, 22, 20), '#fff0d8', 'opacity=".55" filter="url(#soft)"'),
    ridge(R, 110, 3, 5, '#c09466'), ground(124, '#8a6440'),
    pool('hero', hx, 60, 60, '#fff0c0', 0.3),
    g('filter="url(#rim)"', [fig(b), path(kilt(b, 1.4), SIL), path(pauldrons(b, 0.55), SIL), path(capHelm(b), SIL), path(beard(b, 0, 0.8), SIL), stroke(sp.d, 3), path(tip, SIL), path(shield, SIL)]),
    browEyes(hx, hy - u * 0.05, u, '#fff0b0'),
    `<circle cx="${r1(lx - 2)}" cy="${r1(ly - u * 0.6)}" r="${r1(u * 1.35)}" fill="none" stroke="#ffe8a8" stroke-width=".8" opacity=".55"/>`, circ(lx - 2, ly - u * 0.6, u * 0.35, '#ffe8a8', 'opacity=".7"'),
    path(wall, '#8a6a4c'), path(towers, '#7a5a40'), path('M18 116H190', 'none', 'stroke="#ffe8b0" stroke-width=".8" opacity=".7"'),
    path('M43 112h2v4h-2ZM104 114h2v4h-2ZM163 110h2v4h-2ZM70 120h2v3h-2ZM130 120h2v3h-2Z', '#ffe090'),
    path('M44 99V92l6 2-6 2M105 100V92l6 2-6 2M164 97V90l6 2-6 2', '#fff4d8', 'stroke="#7a5a40" stroke-width=".6"'),
    g('opacity=".95"', [soldier(60, 116, 5.5), soldier(82, 116, 5.2), soldier(128, 116, 5.5), soldier(146, 116, 5.2)].map((s) => s.replace(/#0b0a0c/g, '#4a3424'))),
    path('M-6 128H206V146H-6Z', '#5e4028'),
    motes(R, 30, 0, 10, 200, 120, '#fff2c0'),
  ]);
}

/** Blue Giant: a storm giant with streaming hair and beard wades knee-deep through a rough sea, one hand raised to catch a bolt of lightning and a trident in the other, tiny sailing ships tossing around his legs. */
export function ngiantu() {
  const R = rng(51210);
  const b = hero(100, 146, 124, { build: 1.35, stance: 0.8, armR: [1.2, -0.6, 1.6, -1.9], armL: [0.5, 1.3, 0.9, 2.4] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R, [lx, ly] = b.hands.L;
  const tri = shaft(b.hands.L, -90, 38, 40), [tx, ty] = tri.top;
  const prongs = `M${P(tx - 7, ty)}H${r1(tx + 7)}M${P(tx - 7, ty)}V${r1(ty - 9)}M${P(tx, ty)}V${r1(ty - 12)}M${P(tx + 7, ty)}V${r1(ty - 9)}`;
  const barbs = [-7, 0, 7].map((d) => `M${P(tx + d - 1.8, ty - (d ? 8 : 11))}L${P(tx + d, ty - (d ? 12 : 15))}L${P(tx + d + 1.8, ty - (d ? 8 : 11))}Z`).join('');
  const waves = Array.from({ length: 12 }, (_, i) => { const y = 108 + i * 3.2, x = between(R, -10, 190); return `M${r1(x)} ${r1(y)}q7 -3 14 0q6 2.4 12 -0.6`; }).join('');
  return svg(defs([[0, '#040c20'], [0.45, '#173c6a'], [0.8, '#4a86b8'], [1, '#9acde8']], '#cdeeff'), [
    rect('url(#sky)'), path(cloud(40, 14, 36) + cloud(110, 6, 30) + cloud(186, 18, 30), '#0a1a36', 'opacity=".9" filter="url(#soft)"'),
    pool('flash', rx, ry, 50, '#bfe8ff', 0.6),
    path('M-6 100Q60 94 120 100T206 98V146H-6Z', '#1e5080'),
    pool('hero', hx, 60, 70, '#a8dcff', 0.3),
    g('filter="url(#rim)"', [fig(b), path(hairCap(b, 0.9), SIL), path(beard(b, 1, 1.2), SIL), path(face(b, 1), SIL), stroke(tri.d, 3), stroke(prongs, 2.4), path(barbs, SIL)]),
    zap(bolt(rx + 30, -4, rx, ry - 3, 51210, 6, 8), 1.3, '#8ac8ff', '#f4faff'), circ(rx, ry - 2, 4, '#eaf8ff', 'filter="url(#glow)"'),
    path('M-6 110Q40 104 80 110T150 108T206 110V146H-6Z', '#123a64', 'opacity=".95"'), path('M-6 118Q60 112 120 118T206 116V146H-6Z', '#0c2c50'),
    stroke(waves, 0.8, '#bfe8ff', 'opacity=".55"'),
    path(`M${P(hx - u * 2.6, 110)}q6 -6 12 -1q6 -6 12 0M${P(hx + u * 0.2, 110)}q6 -6 12 -1q6 -6 12 0`, 'none', 'stroke="#eaf8ff" stroke-width="1.4" opacity=".75"'),
    path(ship(36, 116, 0.9) + ship(166, 120, 1.0) + ship(184, 108, 0.6), '#0b1426'), stroke('M30 119q6 -2 12 0M160 123q6 -2 12 0', 0.6, '#eaf8ff', 'opacity=".7"'),
    path(Array.from({ length: 34 }, () => { const x = between(R, -10, 200), y = between(R, -4, 110); return `M${P(x, y)}l-3 8`; }).join(''), 'none', 'stroke="#bfe0ff" stroke-width=".4" opacity=".35"'),
    motes(R, 20, 0, 90, 200, 140, '#eaf8ff'),
  ]);
}

/** Black Giant: a hunched, hulking giant with glowing violet eyes drags a huge spiked club through a moonlit swamp, a tiny cottage with one lit window and a fleeing lantern-bearer at its feet. */
export function ngiantb() {
  const R = rng(51211);
  const b = hero(104, 128, 104, { build: 1.5, stance: 0.9, armL: [0.6, 1.4, 1.1, 2.8], armR: [0.5, 1.3, 1.0, 2.5] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R;
  const club = taper([[rx - 2, ry - 2, 5], [rx + 16, ry + 16, 9], [rx + 30, 125, 15]]);
  const A = [rx + 16, ry + 16], B = [rx + 30, 125], dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L;
  const spikes = [[0.15, 1], [0.35, -1], [0.55, 1], [0.75, -1], [0.85, 1]].map(([t, sg]) => { const x = A[0] + dx * t, y = A[1] + dy * t, w = (9 + 6 * t) / 2; return `M${P(x + sg * nx * w * 0.8 - dx / L * 2, y + sg * ny * w * 0.8 - dy / L * 2)}L${P(x + sg * nx * (w + 5), y + sg * ny * (w + 5))}L${P(x + sg * nx * w * 0.8 + dx / L * 2, y + sg * ny * w * 0.8 + dy / L * 2)}Z`; }).join('');
  const hump = smooth([[hx - u * 1.2, b.shoulderY - u * 0.1], [hx - u * 0.4, b.shoulderY - u * 1.1], [hx + u * 0.9, b.shoulderY - u * 0.9], [hx + u * 1.5, b.shoulderY + u * 0.2]]);
  const brow = `M${P(hx - u * 0.75, hy - u * 0.2)}Q${P(hx, hy - u * 0.55)} ${P(hx + u * 0.75, hy - u * 0.2)}L${P(hx + u * 0.6, hy + u * 0.1)}H${r1(hx - u * 0.6)}Z`;
  const jaw = smooth([[hx - u * 0.75, hy + u * 0.1], [hx + u * 0.75, hy + u * 0.1], [hx + u * 0.6, hy + u * 0.85], [hx - u * 0.6, hy + u * 0.85]]);
  const tusks = `M${P(hx - u * 0.45, hy + u * 0.6)}l${r1(-u * 0.08)} ${r1(-u * 0.5)}l${r1(u * 0.22)} ${r1(u * 0.44)}ZM${P(hx + u * 0.45, hy + u * 0.6)}l${r1(u * 0.08)} ${r1(-u * 0.5)}l${r1(-u * 0.22)} ${r1(u * 0.44)}Z`;
  const lantern = biped({ x: 0, ground: 0, h: 7, build: 1, stance: 1.2, armL: [0.6, 0.2, 1.2, -0.4], armR: [0.6, 0.8, 1.4, 1.2] });
  return svg(defs([[0, '#06040e'], [0.45, '#1e1036'], [0.8, '#4a2c66'], [1, '#7a5a8e']], '#d4b0ff'), [
    rect('url(#sky)'), moon(150, 30, 13, '#f2eaff', 3.2),
    path(cloud(60, 20, 26) + cloud(186, 52, 18), '#140a24', 'opacity=".7" filter="url(#soft)"'),
    ridge(R, 100, 3, 5, '#24163a'), deadTree(20, 112, 34, '#1e1232'), deadTree(182, 110, 30, '#1e1232'), deadTree(160, 116, 18, '#1e1232'),
    ground(118, '#140c1e'), path('M-6 124Q40 120 100 124T206 122V146H-6Z', '#2a1a44'), stroke('M10 128h30M60 132h40M130 130h50', 0.8, '#b890ff', 'opacity=".4"'),
    pool('mist', 100, 116, 100, '#9a6ae0', 0.3),
    g(`transform="rotate(-9 104 128)"`, [
      pool('hero', hx, 60, 50, '#b080ff', 0.25),
      g('filter="url(#rim)"', [solid(club + spikes), fig(b), path(hump, SIL), path(kilt(b, 1.2, 0.2), SIL), path(brow + jaw, SIL), path(tusks, '#d8c8e8')]),
      glowEye(hx - u * 0.3, hy - u * 0.02, 1.2, '#c880ff'), glowEye(hx + u * 0.3, hy - u * 0.02, 1.2, '#c880ff'),
    ]),
    house(26, 128, 12, 8, '#3a2a4a', '#2a1c3a', '#ffd070'), stroke('M31 115v-4', 1.2, '#3a2a4a'),
    pool('lamp', 50, 123, 8, '#ffd070', 0.8),
    `<g transform="translate(46 128)" fill="#2a1c3a">${lantern.far}${lantern.near}</g>`, circ(46 + lantern.hands.L[0], 128 + lantern.hands.L[1] + 1, 1.1, '#ffe8a0'),
    path('M8 128h14M40 128h6', 'none', 'stroke="#3a2a4a" stroke-width="1"'),
    motes(R, 26, 0, 40, 200, 130, '#d8b8ff'),
  ]);
}

/** Red Giant: a bearded mountain giant hoists a huge boulder veined with lava over his head on a volcanic ridge, a tiny village and pines below his feet and the volcano erupting behind him. */
export function ngiantr() {
  const R = rng(51212);
  const b = hero(100, 132, 92, { build: 1.4, stance: 1.0, armL: [1.0, -0.8, 0.6, -2.3], armR: [1.0, -0.8, 0.6, -2.3] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const rock = smooth([[lx - 2, ly - 2], [lx - 4, ly - 14], [lx + 8, ly - 26], [100, ly - 30], [rx - 6, ly - 27], [rx + 5, ly - 14], [rx + 2, ry - 2], [100, ly + 3]]);
  const cracks = `M${P(lx + 6, ly - 16)}l8 4l6 -6l10 3M${P(100, ly - 26)}l-2 8l6 6l-3 8M${P(rx - 8, ly - 20)}l-6 6l3 7`;
  let vil = '';
  [[14, 132, 7, 5], [24, 132, 6, 6], [34, 132, 7, 4], [150, 132, 7, 5], [160, 132, 6, 6]].forEach(([x, y, w, h]) => { vil += house(x, y, w, h, '#4a1c10', '#341208', '#ffc050'); });
  return svg(defs([[0, '#160604'], [0.45, '#5a160a'], [0.8, '#b8401a'], [1, '#f09048']], '#ffd2a0'), [
    rect('url(#sky)'), pool('erupt', 168, 70, 80, '#ff6a20', 0.7),
    path('M128 112L160 64h14L200 112Z', '#2a0c06'), path(flames(R, 6, 158, 176, 66, 10, 22, 4, 8), 'url(#fire)'), stroke('M168 66Q174 90 170 112', 2, '#ff8a24', 'opacity=".9"'),
    path(cloud(160, 36, 26) + cloud(196, 30, 18), '#3a1208', 'opacity=".8" filter="url(#smoke)"'),
    peaks(R, 112, 8, 22, 6, '#3a1008'), ridge(R, 120, 2, 5, '#2a0c06'),
    ground(130, '#1e0804'), path('M-6 136Q60 132 120 136T206 134V146H-6Z', '#140604'),
    ...[[50, 132, 9], [58, 133, 7], [140, 133, 8], [178, 132, 10], [186, 133, 7]].map(([x, y, h]) => pine(x, y, h, '#2a0c06')), vil,
    pool('hero', 100, 40, 60, '#ffb060', 0.35),
    g('filter="url(#rim)"', [fig(b), path(kilt(b, 1.3), SIL), path(beard(b, 0, 1), SIL), path(hairCap(b, 0.3), SIL), solid(rock)]),
    stroke(cracks, 2.4, '#ff7a20', 'opacity=".7" filter="url(#soft)"'), stroke(cracks, 0.9, '#ffd070'),
    `<path d="M${P(hx - u * 0.38, hy - u * 0.05)}h${r1(u * 0.22)}M${P(hx + u * 0.16, hy - u * 0.05)}h${r1(u * 0.22)}" stroke="#ffb040" stroke-width="1.1" stroke-linecap="round"/>`,
    path(Array.from({ length: 10 }, () => { const x = between(R, 70, 130), y = between(R, 0, 10); return `M${P(x, y)}l${r1(between(R, -1, 1))} 2`; }).join(''), 'none', 'stroke="#ffc060" stroke-width=".8"'),
    motes(R, 40, 0, 0, 200, 130, '#ffb060'),
  ]);
}

/** Green Giant: a forest giant with a great mossy beard strides through a pine forest that only reaches his knees, leaning on an uprooted tree as a staff, leafy branches and moss growing from his shoulders and birds wheeling past his head. */
export function ngiantg() {
  const R = rng(51213);
  const b = hero(92, 130, 112, { build: 1.35, stance: 1.0, armR: [0.8, 1.0, 1.6, 1.4], armL: [0.4, 1.3, 0.6, 2.5] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R, sy = b.shoulderY;
  const tx = rx + 3;
  const trunk = taper([[tx, 130, 6], [tx, ry, 6.8], [tx - 1, 18, 8.5]]) + blobPath(tx - 1, 18, 5) + taper([[tx, 60, 3], [tx + 8, 54, 1.6]]) + taper([[tx, 96, 2.6], [tx - 7, 91, 1.4]]);
  const roots = [[-16, -6], [-9, -12], [0, -14], [9, -11], [15, -4], [-12, 2], [12, 4]].map(([dx, dy], i) => taper([[tx - 1, 16, 3], [tx - 1 + dx * 0.5, 16 + dy * 0.6, 2], [tx - 1 + dx, 16 + dy, 0.8], [tx - 1 + dx + (i % 2 ? 3 : -3), 18 + dy, 0.4]])).join('');
  const Q = (dx, dy, t) => (t === 0 ? [hx + dx * u, hy + dy * u, 0] : [hx + dx * u, hy + dy * u]);
  const brow = smooth([Q(-0.62, -0.1), Q(-0.4, -0.75), Q(0.1, -0.98), Q(0.52, -0.74), Q(0.66, -0.4, 0), Q(0.58, -0.24, 0), Q(0.7, -0.06), Q(0.88, 0.14, 0), Q(0.66, 0.22, 0), Q(0.7, 0.32, 0), Q(0.6, 0.39, 0), Q(0.68, 0.47, 0), Q(0.64, 0.68, 0), Q(0.25, 0.8), Q(-0.25, 0.72), Q(-0.56, 0.4)]);
  const nose = '';
  const bigBeard = smooth([Q(-0.34, 0.28), Q(0.1, 0.6), Q(0.62, 0.56, 0), Q(0.86, 0.95), Q(0.9, 1.75, 0), Q(0.62, 1.4), Q(0.42, 2.15, 0), Q(0.2, 1.5), Q(-0.04, 1.95, 0), Q(-0.22, 1.35), Q(-0.4, 1.6, 0), Q(-0.42, 0.8)]);
  const hair = smooth([Q(-0.05, -0.96), Q(-0.55, -0.72), Q(-0.78, 0.05), Q(-0.66, 0.5, 0), Q(-0.42, 0.1), Q(-0.2, -0.55)]);
  const crown = [-60, -30, 0, 30, 60, 90].map((a, i) => { const ang = (a - 90) * D2R, x = hx - u * 0.05 + Math.cos(ang) * u * 0.85, y = hy - u * 0.05 + Math.sin(ang) * u * 0.85; const c = Math.cos(ang), sn = Math.sin(ang), L = u * 0.42, W = 0.38; const F = (t, o) => P(x + c * L * t - sn * L * o, y + sn * L * t + c * L * o); return `M${F(0, 0)}Q${F(0.45, W)} ${F(1, 0)}Q${F(0.45, -W)} ${F(0, 0)}Z`; }).join('');
  const leaf = (x, y, L, ang) => { const c = Math.cos(ang), s = Math.sin(ang), Q = (t, o) => P(x + c * L * t - s * L * o, y + s * L * t + c * L * o); return `M${Q(0, 0)}Q${Q(0.45, 0.35)} ${Q(1, 0)}Q${Q(0.45, -0.35)} ${Q(0, 0)}Z`; };
  const shx = (d) => hx + d * u * 1.15 * 1.35 * 0.8;
  const sprig = (d) => { const x0 = shx(d), y0 = sy - u * 0.05, x1 = x0 + d * 5, y1 = y0 - 13, x2 = x0 + d * 11, y2 = y0 - 19; const stem = taper([[x0, y0, 2.4], [x1, y1, 1.5], [x2, y2, 0.7]]) + taper([[x1, y1, 1.2], [x1 - d * 5, y1 - 7, 0.5]]); const lv = [[x1, y1, -90 - d * 40], [x2, y2, -90 + d * 20], [x2, y2, -90 + d * 70], [x1 - d * 5, y1 - 7, -90 - d * 10], [(x0 + x1) / 2, (y0 + y1) / 2, -90 + d * 60]].map(([x, y, a]) => leaf(x, y, 7, a * D2R)).join(''); return { stem, lv }; };
  const SL = sprig(-1), SR = sprig(1);
  const moss = [-1, 1].map((d) => { const x0 = shx(d) - d * 8, x1 = shx(d) + d * 7; let m = `M${P(x0, sy - u * 0.15)}Q${P((x0 + x1) / 2, sy - u * 0.55)} ${P(x1, sy + u * 0.1)}`; for (let i = 0; i <= 5; i++) { const x = x1 + (x0 - x1) * (i / 5), y = sy + u * (0.25 + (i % 2) * 0.35); m += `L${P(x, y)}`; } return m + 'Z'; }).join('');
  return svg(defs([[0, '#0c2410'], [0.45, '#2e6a2c'], [0.8, '#a6c45a'], [1, '#f0eaa0']], '#eaffb8'), [
    rect('url(#sky)'), pool('sun', 156, 44, 80, '#fff4b0', 0.7), circ(156, 44, 9, '#fffbe0', 'filter="url(#soft)"'),
    beam(156, 44, 110, 140, 4, 26, '#fff8c0', 0.18), beam(156, 44, 196, 140, 4, 20, '#fff8c0', 0.14),
    ridge(R, 96, 4, 5, '#5a8a3a'), ...Array.from({ length: 16 }, (_, i) => pine(i * 13 + between(R, -3, 3), 104, between(R, 12, 18), '#3a6a2c')),
    ground(118, '#1e4220'),
    pool('hero', hx, 60, 60, '#eaff90', 0.3),
    g('filter="url(#rim)"', [solid(trunk + roots), fig(b), path(kilt(b, 1.4, 0.1), SIL), solid(hair + brow + bigBeard + crown), solid(SL.stem + SR.stem + SL.lv + SR.lv)]),
    path(SL.lv + SR.lv, '#7ab83e', 'opacity=".75"'), path(moss, '#3e7a2a'), stroke(moss, 0.5, '#a8e070', 'opacity=".6"'),
    path(bigBeard, '#3e7a2a', 'opacity=".9"'), stroke(bigBeard, 0.6, '#b8f080', 'opacity=".7"'), path(crown, '#8ac848', 'opacity=".85"'), stroke(Array.from({ length: 7 }, (_, i) => { const x = hx - u * 0.2 + i * u * 0.15; return `M${P(x, hy + u * 0.7)}q${r1(u * 0.05)} ${r1(u * 0.5)} ${r1(-u * 0.04)} ${r1(u * (0.8 + (i % 3) * 0.25))}`; }).join(''), 0.7, '#8ad050', 'opacity=".7"'),
    glowEye(hx + u * 0.42, hy - u * 0.2, 0.8, '#d8ff80'),
    stroke(`M${P(tx - 2, 30)}V${r1(ry - 10)}M${P(tx + 1.5, 40)}V${r1(ry - 6)}`, 0.5, '#c8f080', 'opacity=".35"'),
    ...Array.from({ length: 14 }, (_, i) => pine(-4 + i * 15 + between(R, -3, 3), 136, between(R, 18, 28), i % 2 ? '#1a3a1c' : '#204622')),
    path('M-6 132H206V146H-6Z', '#122a14'),
    stroke(farBird(hx + 34, hy - 10, 1) + farBird(hx + 46, hy - 2, 0.8) + farBird(hx - 40, hy + 6, 0.7), 0.9, '#1a3a1c'),
    motes(R, 34, 0, 0, 200, 130, '#f4ffb0'),
  ]);
}

/** Multicolor Giant: a horn-helmed giant strides across a river between two lands with a great axe on his shoulder, snowy blue hills and frosted cottages on one side and a burning red land of lava and fire on the other. */
export function ngiantm() {
  const R = rng(51214);
  const b = hero(100, 132, 100, { build: 1.35, stance: 1.3, armR: [0.6, 1.2, -0.2, 0.4], armL: [0.7, 1.2, 1.2, 2.4] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R;
  const ax = shaft(b.hands.R, -60, 36, 18), [tx, ty] = ax.top;
  const nx = -ax.s, ny = ax.c;
  const head = `M${P(tx - ax.c * 2, ty - ax.s * 2)}L${P(tx + nx * 13 - ax.c * 6, ty + ny * 13 - ax.s * 6)}Q${P(tx + nx * 18, ty + ny * 18)} ${P(tx + nx * 13 + ax.c * 8, ty + ny * 13 + ax.s * 8)}L${P(tx - ax.c * 12, ty - ax.s * 12)}Z`;
  const hornsD = [-1, 1].map((d) => `M${P(hx + d * u * 0.5, hy - u * 0.55)}C${P(hx + d * u * 1.3, hy - u * 0.8)} ${P(hx + d * u * 1.5, hy - u * 1.4)} ${P(hx + d * u * 1.2, hy - u * 1.9)}C${P(hx + d * u * 1.1, hy - u * 1.3)} ${P(hx + d * u * 0.8, hy - u * 1.05)} ${P(hx + d * u * 0.3, hy - u * 0.95)}Z`).join('');
  let left = '';
  [[10, 126, 8, 6], [22, 126, 7, 5], [44, 127, 8, 6]].forEach(([x, y, w, h]) => { left += house(x, y, w, h, '#3a5a7a', '#e8f4ff', '#ffe090'); });
  return svg([lin('sky', [[0, '#a8d0f0'], [0.42, '#5a8ac0'], [0.58, '#c04a1a'], [1, '#ffb050']], 1, 0), lin('vfade', [[0, '#000', 0.45], [0.6, '#000', 0], [1, '#000', 0]]), fireGrad(), rimFilter('rim', '#fff0e0', 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4)], [
    rect('url(#sky)'), rect('url(#vfade)'), pool('ice', 30, 60, 70, '#e8f6ff', 0.55), pool('fire', 176, 88, 70, '#ff7a20', 0.75),
    path('M-6 104L20 86L38 98L58 82L84 104Z', '#dcecf8'), path('M20 86L26 92L32 90L38 98L34 92ZM58 82L64 90L70 88', '#ffffff', 'opacity=".8"'),
    path('M118 106L146 74L160 84L178 66L206 98V108Z', '#3a0e06'), path(flames(R, 5, 172, 186, 70, 8, 16, 3, 6), 'url(#fire)'),
    path('M-6 106Q40 100 96 108V146H-6Z', '#b8d4ea'), path('M104 108Q150 100 206 106V146H104Z', '#3a1208'),
    path('M96 106Q100 120 92 146H112Q104 120 104 106Z', '#2a5a8a'), stroke('M98 112q2 8 -2 18M102 114q1 10 0 20', 0.6, '#bfe8ff', 'opacity=".6"'),
    stroke('M120 124Q150 118 180 126T206 122', 1.6, '#ff9a30', 'opacity=".85"'),
    path(flames(R, 8, 120, 200, 128, 4, 10, 2, 4), 'url(#fire)', 'opacity=".85"'),
    ...[[60, 126, 10], [70, 127, 8], [82, 126, 9]].map(([x, y, h]) => pine(x, y, h, '#2a4a6a')), left, path('M12 120h4M24 121h3', 'none', 'stroke="#fff" stroke-width=".6"'),
    ...[[140, 126, 9], [160, 127, 8], [188, 126, 10]].map(([x, y, h]) => pine(x, y, h, '#1e0804')),
    pool('hero', hx, 60, 60, '#fff0d8', 0.3),
    g('filter="url(#rim)"', [fig(b), path(kilt(b, 1.3, -0.1), SIL), path(capHelm(b) + hornsD, SIL), path(beard(b, 0, 1.1), SIL), stroke(ax.d, 3), path(head, SIL)]),
    motes(R, 22, 0, 10, 96, 130, '#f0faff'), motes(R, 22, 104, 10, 200, 130, '#ffb060'),
  ]);
}
