// Creature kinds, part 10: Horrors, Merfolk and Artificers, one generic portrait per kind and color.
import { svg, lin, blur, rect, path, g, circ, ridge, specks, smooth, rimFilter, rng, between, r1, moon, solid, eye, blobPath, pine } from './kit.mjs';
import { taper } from './anatomy.mjs';
import { cloud } from './pairs1.mjs';
import { fireGrad, flames } from './pairs2.mjs';
import { SIL, pool, fig, stroke, bolt, zap, beam, rays, sparkles } from './spellkit.mjs';
import { hero, shaft } from './pw5.mjs';

const defs = (sky, rim, extra = [], x2 = 0, y2 = 1) => [lin('sky', sky, x2, y2), fireGrad(), rimFilter('rim', rim, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), ...extra];
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
const P = (x, y) => `${r1(x)} ${r1(y)}`;
const D2R = Math.PI / 180;

/* ------------------------------------------------------------------ shared parts */

/** Maps a point from a part's own frame (pointing right) to the picture: rotated by deg, scaled by s, moved to (x, y). */
const T = (x, y, deg, s = 1) => (px, py) => { const a = deg * D2R; return [x + (px * Math.cos(a) - py * Math.sin(a)) * s, y + (px * Math.sin(a) + py * Math.cos(a)) * s]; };
/** A closed polygon from part-frame points through a mapping. */
const poly = (M, pts) => `M${pts.map(([a, b]) => P(...M(a, b))).join('L')}Z`;
/** A nose and chin on the side of the head the figure faces (dir 1 right, -1 left). */
const face = (b, d = 1) => { const u = b.unit, [hx, hy] = b.head; return `M${P(hx + d * u * 0.28, hy - u * 0.3)}L${P(hx + d * u * 0.56, hy + u * 0.06)}L${P(hx + d * u * 0.34, hy + u * 0.14)}L${P(hx + d * u * 0.4, hy + u * 0.3)}L${P(hx + d * u * 0.22, hy + u * 0.5)}Z`; };
/** A small cowl hugging the head, open toward the face. */
const cowl = (b, d = 1) => { const u = b.unit, [hx, hy] = b.head; return smooth([[hx - d * u * 0.4, hy + u * 0.75], [hx - d * u * 0.9, hy - u * 0.05], [hx - d * u * 0.45, hy - u * 0.98], [hx + d * u * 0.4, hy - u * 0.78], [hx + d * u * 0.62, hy - u * 0.2], [hx + d * u * 0.2, hy + u * 0.05], [hx + d * u * 0.3, hy + u * 0.7]]); };
/** A coat skirt from the waist to the knees, swept toward the side given by sweep. */
const skirt = (b, len = 1.8, sweep = 0, flare = 1) => { const u = b.unit, x = b.head[0], w = b.waistY - u * 0.1, k = b.hipY + u * len; return smooth([[x - u * 0.72, w], [x - u * (0.95 + 0.25 * flare) + sweep * u * 0.6, b.hipY + u * 0.6], [x - u * (1.05 + 0.5 * flare) + sweep * u * 1.5, k, 0], [x + sweep * u * 1.2, k + u * 0.15, 0], [x + u * (1.05 + 0.5 * flare) + sweep * u * 1.5, k, 0], [x + u * (0.95 + 0.25 * flare) + sweep * u * 0.6, b.hipY + u * 0.6], [x + u * 0.72, w]]); };
/** A leather apron over the chest and down to the knees. */
const apron = (b) => { const u = b.unit, x = b.head[0]; return `M${P(x - u * 0.55, b.shoulderY + u * 0.5)}H${r1(x + u * 0.55)}L${P(x + u * 0.95, b.hipY + u * 1.7)}H${r1(x - u * 0.95)}Z`; };
/** A tool belt: a band at the waist with pouches and a hanging hammer loop. */
const toolbelt = (b) => { const u = b.unit, x = b.head[0], y = b.waistY; return `M${P(x - u * 0.85, y - u * 0.15)}H${r1(x + u * 0.85)}V${r1(y + u * 0.25)}H${r1(x - u * 0.85)}Z` + `M${P(x - u * 1.0, y + u * 0.1)}h${r1(u * 0.55)}v${r1(u * 0.75)}h${r1(-u * 0.55)}Z` + `M${P(x + u * 0.45, y + u * 0.1)}h${r1(u * 0.6)}v${r1(u * 0.6)}h${r1(-u * 0.6)}Z`; };
/** Goggles pushed up on the forehead: a strap round the head and a round lens on the side the figure faces. */
const goggles = (b, d = 1) => { const u = b.unit, [hx, hy] = b.head; const [lx, ly, lr] = lens(b, d); return `M${P(hx - u * 0.46, hy - u * 0.38)}L${P(hx + u * 0.46, hy - u * 0.48)}L${P(hx + u * 0.46, hy - u * 0.24)}L${P(hx - u * 0.46, hy - u * 0.14)}Z` + blobPath(lx, ly, lr * 1.35); };
/** Where the goggle lens sits: [x, y, glass radius]. */
const lens = (b, d = 1) => { const u = b.unit, [hx, hy] = b.head; return [hx + d * u * 0.32, hy - u * 0.4, u * 0.2]; };
/** A short cap of hair with a tuft at the back. */
const hairCap = (b, d = 1) => { const u = b.unit, [hx, hy] = b.head; return smooth([[hx + d * u * 0.3, hy - u * 0.45], [hx + d * u * 0.1, hy - u * 0.62], [hx - d * u * 0.35, hy - u * 0.6], [hx - d * u * 0.6, hy - u * 0.1], [hx - d * u * 0.6, hy + u * 0.45, 0], [hx - d * u * 0.2, hy + u * 0.1]]); };
/** A toothed gear outline with a hub hole (draw with fill-rule evenodd). */
const gearD = (x, y, r, n = 10, hole = 0.35) => { let d = ''; for (let i = 0; i < n * 4; i++) { const a = (i / (n * 4)) * Math.PI * 2, rr = i % 4 < 2 ? r * 1.2 : r; d += `${i ? 'L' : 'M'}${P(x + Math.cos(a) * rr, y + Math.sin(a) * rr)}`; } return d + `ZM${P(x + r * hole, y)}a${r1(r * hole)} ${r1(r * hole)} 0 1 0 ${r1(-r * hole * 2)} 0a${r1(r * hole)} ${r1(r * hole)} 0 1 0 ${r1(r * hole * 2)} 0Z`; };
const gearS = (x, y, r, n, fill, extra = '') => path(gearD(x, y, r, n), fill, `fill-rule="evenodd" ${extra}`);
/** A big spoked gear wheel ring, as a stroked outline. */
const wheel = (x, y, r, n, color, w = 1.4, op = 1) => gearS(x, y, r, n, 'none', `stroke="${color}" stroke-width="${w}" opacity="${op}"`) + stroke(Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2; return `M${P(x + Math.cos(a) * r * 0.3, y + Math.sin(a) * r * 0.3)}L${P(x + Math.cos(a) * r * 0.95, y + Math.sin(a) * r * 0.95)}`; }).join(''), w * 0.8, color, `opacity="${op}"`) + circ(x, y, r * 0.3, 'none', `stroke="${color}" stroke-width="${w}" opacity="${op}"`);
/** An open-jawed wrench gripped at (x, y), pointing along deg. */
const wrench = (x, y, deg, len, w) => { const M = T(x, y, deg); return poly(M, [[-len * 0.25, -w / 2], [len, -w / 2], [len, w / 2], [-len * 0.25, w / 2]]) + poly(M, [[len - w, -w * 1.4], [len + w * 1.8, -w * 1.7], [len + w * 1.8, -w * 0.55], [len + w * 0.6, -w * 0.55], [len + w * 0.6, w * 0.55], [len + w * 1.8, w * 0.55], [len + w * 1.8, w * 1.7], [len - w, w * 1.4]]); };
/** A hammer gripped at (x, y), its head at the far end along deg. */
const hammer = (x, y, deg, len, w) => { const M = T(x, y, deg); return poly(M, [[-len * 0.2, -w / 2], [len, -w / 2], [len, w / 2], [-len * 0.2, w / 2]]) + poly(M, [[len - w * 0.4, -w * 2.4], [len + w * 1.6, -w * 2.4], [len + w * 1.6, w * 1.8], [len - w * 0.4, w * 1.8]]); };
/** Clawed fingers fanning from (x, y) along deg. */
const claws = (x, y, deg, len, w = 1.6, n = 3, spread = 22) => Array.from({ length: n }, (_, i) => { const a = (deg + (i - (n - 1) / 2) * spread) * D2R, b = a + 0.35; return taper([[x, y, w], [x + Math.cos(a) * len * 0.6, y + Math.sin(a) * len * 0.6, w * 0.7], [x + Math.cos(b) * len, y + Math.sin(b) * len, 0.2]]); }).join('');
/** A tentacle from (x, y) heading a0 degrees, curling more and more (curl degrees per step) toward its tip. */
const tentacle = (x, y, a0, len, curl, w, n = 12) => { const pts = []; let px = x, py = y, a = a0 * D2R; const st = len / n; for (let i = 0; i <= n; i++) { pts.push([px, py, Math.max(0.5, w * (1 - i / (n + 1)))]); a += curl * D2R * (0.3 + 1.4 * i / n); px += Math.cos(a) * st; py += Math.sin(a) * st; } return taper(pts); };
/** A tail fluke: two pointed lobes spreading from (x, y) along deg. */
const fluke = (x, y, deg, s) => { const M = T(x, y, deg, s); return smooth([[0, -1.5], [3, -3], [7, -7], [11, -10, 0], [9, -4], [7, 0, 0], [9, 4], [11, 10, 0], [7, 7], [3, 3], [0, 1.5]].map(([a, b, t]) => [...M(a, b), t])); };
/** A spiky fin crest along the back of the head. */
const finCrest = (b, d = 1, k = 1) => { const u = b.unit, [hx, hy] = b.head; return smooth([[hx + d * u * 0.15, hy - u * 0.42], [hx - d * u * 0.2, hy - u * 0.9 * k], [hx - d * u * 1.3 * k, hy - u * 1.05 * k, 0], [hx - d * u * 0.75, hy - u * 0.5], [hx - d * u * 1.55 * k, hy - u * 0.35, 0], [hx - d * u * 0.85, hy - u * 0.02], [hx - d * u * 1.35 * k, hy + u * 0.45, 0], [hx - d * u * 0.4, hy + u * 0.35]]); };
/** A small fin on a forearm, between elbow e and hand h, pointing away along side n. */
const armFin = (e, h, n = 1, k = 1) => { const mx = (e[0] + h[0]) / 2, my = (e[1] + h[1]) / 2, dx = h[0] - e[0], dy = h[1] - e[1], L = Math.hypot(dx, dy) || 1, nx = (-dy / L) * n, ny = (dx / L) * n; return `M${P(e[0] + dx * 0.1, e[1] + dy * 0.1)}L${P(mx + nx * 4 * k - dx * 0.2, my + ny * 4 * k - dy * 0.2)}L${P(mx + dx * 0.3, my + dy * 0.3)}Z`; };
/** The upper body of a biped with the legs left out (for fish-tailed figures). */
const upperBody = (b) => `<g fill="${SIL}">${b.far}${b.near.split(/(?=<path)/).slice(4).join('')}</g>`;
/** A leafy tree with a branching trunk and ragged canopy. */
const tree = (R, x, y, h, fill) => { const t = h * 0.06; let d = `M${P(x - t, y)}L${P(x - t * 0.6, y - h * 0.5)}L${P(x - h * 0.2, y - h * 0.72)}L${P(x - h * 0.17, y - h * 0.75)}L${P(x, y - h * 0.58)}L${P(x + h * 0.16, y - h * 0.8)}L${P(x + h * 0.19, y - h * 0.77)}L${P(x + t * 0.6, y - h * 0.5)}L${P(x + t, y)}Z`; for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; d += blobPath(x + Math.cos(a) * h * 0.24, y - h * 0.78 + Math.sin(a) * h * 0.15, h * between(R, 0.1, 0.15)); } d += blobPath(x, y - h * 0.82, h * 0.18); return path(d, fill); };
/** A jungle broad leaf from (x, y) at angle a (radians). */
const leaf = (x, y, L, a, w = 0.35) => { const c = Math.cos(a), s = Math.sin(a), nx = -s, ny = c, Q = (t, o) => P(x + c * L * t + nx * L * o, y + s * L * t + ny * L * o); return `M${Q(0, 0)}Q${Q(0.4, w)} ${Q(1, 0)}Q${Q(0.4, -w)} ${Q(0, 0)}Z`; };
/** A dead tree with crooked bare branches. */
const deadTree = (x, y, h) => taper([[x, y, h * 0.09], [x + 2, y - h * 0.5, h * 0.06], [x - 2, y - h, h * 0.02]]) + taper([[x + 1, y - h * 0.45, h * 0.035], [x + h * 0.25, y - h * 0.7, h * 0.02], [x + h * 0.35, y - h * 0.72, 0.4]]) + taper([[x, y - h * 0.65, h * 0.03], [x - h * 0.22, y - h * 0.85, h * 0.015], [x - h * 0.3, y - h * 0.84, 0.3]]);
/** A rounded gravestone. */
const grave = (x, y, s) => `M${P(x - 5 * s, y)}V${r1(y - 9 * s)}Q${P(x, y - 15 * s)} ${P(x + 5 * s, y - 9 * s)}V${r1(y)}Z`;
/** A small sailing ship on the sea line, for scale. */
const ship = (x, y, s) => `M${P(x - 9 * s, y - 3 * s)}H${r1(x + 9 * s)}L${P(x + 6 * s, y)}H${r1(x - 6 * s)}Z` + `M${P(x - 0.4 * s, y - 3 * s)}V${r1(y - 17 * s)}h${r1(0.8 * s)}V${r1(y - 3 * s)}Z` + `M${P(x + 0.8 * s, y - 16 * s)}Q${P(x + 7 * s, y - 11 * s)} ${P(x + 0.8 * s, y - 5 * s)}Z` + `M${P(x - 0.8 * s, y - 14 * s)}Q${P(x - 6 * s, y - 10 * s)} ${P(x - 0.8 * s, y - 6 * s)}Z`;
/** Foam lines on water. */
const foam = (R, n, x0, x1, y0, y1) => Array.from({ length: n }, () => { const x = between(R, x0, x1), y = between(R, y0, y1), w = between(R, 8, 18); return `M${P(x, y)}q${r1(w / 2)} -3 ${r1(w)} 0`; }).join('');

/* ------------------------------------------------------------------ Horrors */

/** Horror, blue: a vast many-eyed sea horror heaves its bulbous head out of a storm-black ocean at night, curling tentacles rising all around it, a tiny sailing ship tossing in front of it and lightning splitting the clouds. */
export function nhorroru() {
  const R = rng(79101);
  const head = smooth([[78, 100], [76, 78], [84, 54], [100, 40], [120, 40], [136, 54], [142, 78], [140, 100]]);
  const brow = smooth([[86, 70], [110, 62], [134, 70], [128, 76], [110, 72], [92, 76]]);
  const tents = tentacle(80, 100, -112, 50, 7, 10) + tentacle(140, 100, -68, 50, -7, 10) + tentacle(64, 108, -78, 84, -6.5, 11, 14) + tentacle(158, 108, -102, 84, 6.5, 11, 14)
    + tentacle(26, 112, -70, 52, -9, 7) + tentacle(184, 112, -112, 50, 9, 7) + tentacle(98, 102, -96, 26, 14, 6, 8) + tentacle(122, 102, -84, 24, -15, 6, 8);
  const beard = [0, 1, 2, 3, 4].map((i) => tentacle(96 + i * 6.5, 86, 90 + (i - 2) * 8, 16, (i - 2) * 6, 3.6, 7)).join('');
  const eyesAt = [[96, 80, 2.4], [110, 77, 3.2], [124, 80, 2.4], [102, 88, 1.6], [118, 88, 1.6], [110, 92, 1.3]];
  return svg(defs([[0, '#02060f'], [0.5, '#0c2a50'], [1, '#2a6a9a']], '#a8e4ff'), [
    rect('url(#sky)'), pool('back', 110, 64, 90, '#3a8ac8', 0.5),
    path(cloud(30, 20, 34) + cloud(110, 10, 40) + cloud(180, 22, 32), '#0a1e3a', 'opacity=".9" filter="url(#soft)"'),
    zap(bolt(170, 0, 186, 88, 79111, 7, 6), 1.1, '#8ad0ff', '#f0faff'), zap(bolt(22, 4, 12, 80, 79112, 6, 5), 0.8, '#8ad0ff', '#f0faff'),
    path('M-6 100Q40 92 80 100T150 96T206 100V146H-6Z', '#123e6a'),
    g('filter="url(#rim)"', [solid(tents), path(head, SIL), solid(beard)]),
    path(brow, '#16243a', 'opacity=".8"'),
    ...eyesAt.map(([x, y, s]) => eye(x, y, s, '#aef4ff')),
    path('M-6 104Q30 96 70 104T140 102T206 104V146H-6Z', '#0c3058'), path('M-6 118Q50 110 100 118T206 114V146H-6Z', '#071e3c'),
    stroke(foam(R, 14, -4, 196, 102, 128), 0.9, '#cfeeff', 'opacity=".6"'),
    path('M70 104q10 -8 20 -2q8 -6 18 0q10 -6 20 0q8 -6 18 2', 'none', 'stroke="#e4f6ff" stroke-width="1.4" opacity=".75"'),
    g('filter="url(#rim)"', [path(ship(40, 118, 1.15), SIL)]),
    specks(R, 40, 0, 40, 200, 140, '#cfeeff', 0.3, 1, 0.7),
  ]);
}

/** Horror, black: a gaunt six-limbed horror with an eyeless skull and a fanged gaping jaw crawls out of a crypt doorway on long spider-jointed limbs, a spare clawed arm reaching up from its spine, under a violet moon among graves. */
export function nhorrorb() {
  const R = rng(79102);
  const torso = taper([[64, 90, 11], [78, 77, 16], [94, 72, 17], [110, 78, 14]]);
  const neck = taper([[108, 78, 9], [122, 84, 7], [132, 90, 6]]);
  const skull = smooth([[128, 84], [136, 80], [146, 83], [152, 88, 0], [146, 89], [136, 92], [129, 93]]);
  const jaw = smooth([[131, 93], [140, 95], [150, 99, 0], [140, 100], [131, 97]]);
  const limbs = taper([[110, 78, 6], [128, 58, 4.4], [150, 118, 3]]) + claws(150, 118, 70, 7, 1.6)
    + taper([[104, 82, 5.4], [114, 102, 4], [132, 122, 3]]) + claws(132, 122, 20, 7, 1.5)
    + taper([[68, 88, 8], [52, 66, 5], [46, 122, 3.4]]) + claws(46, 122, 60, 6, 1.6)
    + taper([[76, 90, 7], [90, 106, 5], [80, 123, 3.4]]) + claws(80, 123, 140, 6, 1.5)
    + taper([[92, 72, 4], [98, 50, 3], [114, 40, 1.8]]) + claws(114, 40, -30, 7, 1.3)
    + taper([[64, 88, 5], [50, 96, 3], [36, 92, 1.4], [30, 84, 0.5]]);
  const spines = [70, 78, 86, 94, 102].map((x, i) => `M${P(x - 2, 74 - (i === 0 ? -6 : i < 3 ? 2 : 0))}L${P(x - 3, 64 - (i < 3 ? i * 1.5 : 4 - i))}L${P(x + 2, 72 - (i < 3 ? 2 : 0))}Z`).join('');
  const teeth = [133, 137, 141, 145].map((x) => `M${P(x, 92.6)}l1 2.6l1 -2.4Z`).join('') + [134, 138, 142, 146].map((x) => `M${P(x, 95.6)}l1 -2.4l1 2.6Z`).join('');
  const crypt = 'M28 124V64L54 46L80 64V124Z', door = 'M42 124V84Q54 70 66 84V124Z';
  return svg(defs([[0, '#05020c'], [0.55, '#28103e'], [1, '#5a2a78']], '#e4c4ff'), [
    rect('url(#sky)'), pool('mg', 160, 32, 60, '#c8a0ff', 0.5), moon(160, 32, 16, '#efe4ff', 3),
    path(cloud(40, 24, 22) + cloud(120, 16, 18), '#2a1240', 'opacity=".75" filter="url(#soft)"'),
    ridge(R, 110, 5, 6, '#1e0c30'),
    path(crypt, '#1a0c2a'), path('M24 64L54 40L84 64Z', '#140820'), path(door, '#b07ae0', 'opacity=".55"'), pool('dg', 54, 104, 26, '#c890ff', 0.55),
    path(grave(168, 124, 1.2) + grave(186, 124, 0.9) + grave(12, 124, 0.9) + deadTree(184, 112, 50), '#140a20'),
    pool('fog', 100, 126, 90, '#8a5ab8', 0.4), ground(123, '#0c0614'),
    g('filter="url(#rim)"', [solid(limbs), solid(torso), path(spines, SIL), solid(neck), path(skull, SIL), path(jaw, SIL)]),
    path(teeth, '#e8dcff'), path('M132 94H148', 'none', 'stroke="#c080ff" stroke-width=".8" opacity=".7"'),
    path('M137 85.5l4 -0.6M142.5 85.4l3 0.5', 'none', 'stroke="#e4b4ff" stroke-width="1" opacity=".9"'),
    specks(R, 26, 0, 60, 200, 140, '#d8b0ff', 0.3, 0.9, 0.6),
  ]);
}

/** Horror, green: a hulking moss-backed bog horror with fungus caps on its shoulders, long knuckle-dragging arms trailing roots, and a glowing fanged maw splitting its chest, wades out of a dark jungle swamp in shafts of green light. */
export function nhorrorg() {
  const R = rng(79103);
  const body = smooth([[70, 118], [66, 90], [72, 62], [88, 46], [108, 44], [126, 54], [136, 74], [136, 98], [130, 118]]);
  const head = smooth([[92, 52], [96, 38], [106, 34], [114, 40], [114, 52]]);
  const arms = taper([[76, 62, 15], [58, 84, 11], [52, 104, 9], [50, 116, 7]]) + claws(50, 116, 110, 9, 2.4, 4, 18)
    + taper([[130, 62, 14], [146, 82, 10], [150, 104, 8], [154, 115, 6]]) + claws(154, 115, 70, 9, 2.2, 4, 18);
  const roots = [[60, 90], [56, 100], [66, 84], [140, 86], [148, 98], [134, 106], [90, 116], [112, 116]].map(([x, y], i) => tentacle(x, y, 90 + (i % 2 ? 12 : -12), between(R, 8, 16), i % 2 ? 8 : -8, 1.8, 5)).join('');
  const caps = [[80, 52, 7], [92, 44, 5], [124, 50, 6], [130, 58, 4]].map(([x, y, s]) => `M${P(x - s, y)}Q${P(x, y - s * 1.3)} ${P(x + s, y)}ZM${P(x - 1, y)}h2v${r1(s * 0.6)}h-2Z`).join('');
  const moss = Array.from({ length: 10 }, (_, i) => { const x = 74 + i * 6; return `M${P(x, 50 + Math.abs(i - 5) * 2)}l1.6 -4l1.6 4Z`; }).join('');
  const maw = smooth([[86, 78], [104, 70], [122, 78], [118, 94], [104, 100], [90, 94]]);
  const teeth = [88, 94, 100, 106, 112, 118].map((x, i) => `M${P(x, 77 - Math.sin((i / 5) * Math.PI) * 5)}l2.4 8l2.4 -8Z`).join('') + [92, 98, 104, 110, 116].map((x, i) => `M${P(x, 95 + Math.sin(((i + 0.5) / 5) * Math.PI) * 3)}l2.2 -7l2.2 7Z`).join('');
  return svg(defs([[0, '#050e06'], [0.55, '#1e3e18'], [1, '#5a7a2e']], '#d8ff9a'), [
    rect('url(#sky)'), pool('sun', 150, 20, 70, '#e8ff9a', 0.55),
    beam(150, -6, 120, 120, 4, 16, '#efffb0', 0.22), beam(176, -6, 170, 120, 3, 10, '#efffb0', 0.18), beam(40, -6, 30, 120, 3, 10, '#efffb0', 0.14),
    g('filter="url(#soft)" opacity=".6"', [tree(R, 30, 110, 80, '#1e3a18'), tree(R, 176, 108, 86, '#1e3a18'), tree(R, 150, 106, 56, '#28481e')]),
    tree(R, 4, 130, 120, '#081408'), tree(R, 200, 130, 110, '#081408'),
    path('M-6 112H206V146H-6Z', '#1a3a26'), stroke(foam(R, 10, 0, 190, 114, 136), 0.7, '#cfff9a', 'opacity=".4"'),
    pool('mawglow', 104, 86, 40, '#b8ff5a', 0.35),
    g('filter="url(#rim)"', [solid(arms), path(body, SIL), path(head, SIL), solid(roots), path(caps + moss, SIL)]),
    path(maw, '#8af04a'), pool('mg', 104, 86, 18, '#f0ffb0', 0.8), path(teeth, SIL),
    eye(100, 44, 1.5, '#d8ff6a'), eye(109, 43, 1.2, '#d8ff6a'), eye(105, 39, 0.9, '#d8ff6a'),
    path('M60 118h90', 'none', 'stroke="#000" stroke-width="3" opacity=".3"'), stroke('M56 118q20 -3 40 0t44 0', 0.8, '#d8ffa0', 'opacity=".5"'),
    specks(R, 30, 0, 10, 200, 120, '#e8ff9a', 0.4, 1.2, 0.85),
  ]);
}

/** Horror, multicolor: a colossal segmented lamprey-worm rears out of a glowing crack in the earth, its round maw ringed with teeth and feelers, the sky split between burning red fire on one side and violet darkness on the other, tiny houses and trees for scale. */
export function nhorrorm() {
  const R = rng(79104);
  const worm = taper([[118, 126, 30], [122, 104, 28], [116, 82, 26], [104, 64, 24], [96, 54, 23]]);
  const mx = 92, my = 46;
  const lip = `<ellipse cx="${mx}" cy="${my}" rx="17" ry="14" transform="rotate(-25 ${mx} ${my})" fill="${SIL}"/>`;
  const feelers = Array.from({ length: 9 }, (_, i) => { const a = (-200 + i * 26) * D2R; return tentacle(mx + Math.cos(a) * 15, my + Math.sin(a) * 12.5, -200 + i * 26, 10, (i - 4) * 3, 2.2, 5); }).join('');
  const ringTeeth = (r, n, c) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, b = a + Math.PI / n; return `M${P(mx + Math.cos(a) * r, my + Math.sin(a) * r * 0.82)}L${P(mx + Math.cos(b) * r * 0.55, my + Math.sin(b) * r * 0.45)}L${P(mx + Math.cos(a + (Math.PI * 2) / n) * r, my + Math.sin(a + (Math.PI * 2) / n) * r * 0.82)}Z`; }).join('');
  const segs = [0.2, 0.36, 0.52, 0.68, 0.84].map((t) => { const y = 126 - t * 70, x = 118 + Math.sin(t * 3) * 4 - t * 18, w = 15 - t * 3; return `M${P(x - w, y + 2)}Q${P(x, y + 6)} ${P(x + w, y - 1)}`; }).join('');
  const houses = 'M14 112v-7l4 -4l4 4v7ZM24 112v-5l3 -3l3 3v5ZM34 112v-8l4 -4l4 4v8Z';
  return svg(defs([[0, '#ff8a3a'], [0.4, '#a02a1a'], [0.58, '#3a1450'], [1, '#0c0418']], '#ffd8c4', [], 1, 0.2), [
    rect('url(#sky)'), path('M-6 -4H206V30H-6Z', '#000', 'opacity=".25"'),
    pool('fireglow', 20, 104, 70, '#ffb050', 0.7), pool('void', 176, 30, 60, '#a060e0', 0.4), moon(176, 26, 7, '#e8d8ff', 2),
    path(cloud(150, 16, 30) + cloud(190, 40, 20), '#1a0a2e', 'opacity=".8" filter="url(#soft)"'), path(cloud(40, 20, 26), '#7a1a10', 'opacity=".7" filter="url(#soft)"'),
    ridge(R, 112, 4, 7, '#2a0e1e'), path(houses, '#1a0810'), pine(50, 112, 12, '#1a0810'), pine(58, 112, 9, '#1a0810'),
    path(flames(R, 6, 12, 44, 104, 6, 12, 3, 5), 'url(#fire)', 'opacity=".9"'),
    path('M170 112l2 -14l1 6l3 -4l-2 12Z M184 112l1 -10l2 4l2 -3l-1 9Z', '#0e0618'),
    ground(118, '#140810'), path('M60 124L96 118L140 120L180 126L140 130L96 128Z', '#ff9a40'), pool('crack', 118, 124, 50, '#ffb050', 0.8),
    g('filter="url(#rim)"', [solid(worm), lip, solid(feelers)]),
    stroke(segs, 0.9, '#5a2a3a', 'opacity=".9"'),
    `<ellipse cx="${mx}" cy="${my}" rx="12.5" ry="10" transform="rotate(-25 ${mx} ${my})" fill="#ff7a3a"/>`, pool('throat', mx, my, 11, '#fff0b0', 0.95),
    `<g transform="rotate(-25 ${mx} ${my})">${path(ringTeeth(12.5, 14), '#f4e8e0')}${path(ringTeeth(7, 10), '#e8c8b8', 'opacity=".9"')}</g>`,
    path('M60 124L96 118L140 120L180 126', 'none', 'stroke="#fff0b0" stroke-width=".8" opacity=".8"'),
    specks(R, 26, 0, 40, 100, 130, '#ffc070', 0.4, 1.2, 0.9), specks(R, 18, 110, 0, 200, 110, '#d8b8ff', 0.3, 0.9, 0.6),
  ]);
}

/* ------------------------------------------------------------------ Merfolk */

/** Merfolk, blue: a fin-crested merman warrior sits tall on a sea rock with his scaled tail curling down into the surf, a three-pronged trident planted in one webbed hand, sea stacks and gulls under a bright blue sky. */
export function nmerfolku() {
  const R = rng(79201);
  const b = hero(92, 118, 80, { build: 1.15, stance: 0.5, armL: [0.6, 1.0, 0.1, 2.0], armR: [0.6, 1.0, 1.3, 1.3] });
  const u = b.unit, [rx, ry] = b.hands.R;
  const tail = taper([[92, b.hipY - 2, u * 1.5], [94, b.hipY + 12, u * 1.25], [102, 104, u * 1.0], [118, 109, u * 0.75], [134, 106, u * 0.55], [144, 96, u * 0.36], [148, 88, u * 0.26]]);
  const fl = fluke(148, 88, -72, 1.1);
  const sp = shaft(b.hands.R, -90, 40, 104 - ry), [tx, ty] = sp.top;
  const trident = `M${P(tx - 6, ty + 2)}H${r1(tx + 6)}V${r1(ty + 4)}H${r1(tx - 6)}Z` + [-5.2, 0, 5.2].map((o) => `M${P(tx + o - 1, ty + 3)}V${r1(ty - (o ? 5 : 8))}L${P(tx + o, ty - (o ? 9 : 12))}L${P(tx + o + 1, ty - (o ? 5 : 8))}V${r1(ty + 3)}Z`).join('');
  const fins = armFin(b.elbows.R, b.hands.R, -1) + armFin(b.elbows.L, b.hands.L, 1) + `M${P(b.head[0] + u * 0.3, b.head[1])}l${r1(u * 0.2)} ${r1(-u * 0.5)}l${r1(-u * 0.5)} ${r1(u * 0.6)}Z`;
  const rock = 'M52 146L58 114Q66 102 84 100Q104 98 116 106Q128 112 132 146Z';
  const stacks = 'M150 100V70Q154 60 160 62Q166 66 166 100ZM172 100V80Q176 74 180 78V100Z';
  return svg(defs([[0, '#2a6ab8'], [0.6, '#6ab4e8'], [1, '#d8f0ff']], '#f0faff'), [
    rect('url(#sky)'), pool('sun', 40, 30, 60, '#ffffff', 0.7), rays(40, 30, 10, 70, 18, '#ffffff', 1, 0.3),
    path(cloud(150, 24, 30) + cloud(70, 16, 20), '#f4faff', 'opacity=".75" filter="url(#soft)"'),
    path(stacks, '#4a7aa8'), path('M-6 100Q50 96 100 100T206 98V146H-6Z', '#2a78b8'),
    stroke('M150 30q3 -2 6 0q3 -2 6 0M168 42q2 -1.6 4 0q2 -1.6 4 0', 0.8, '#1a3a6a'),
    g('filter="url(#rim)"', [path(rock, SIL), solid(tail + fl), upperBody(b), path(finCrest(b, 1), SIL), path(face(b, 1), SIL), path(fins, SIL), stroke(sp.d, 2), path(trident, SIL)]),
    stroke(Array.from({ length: 8 }, (_, i) => { const t = i / 7; return `M${P(96 + t * 44, 100 + Math.sin(t * 3) * 3 - t * 4)}m-2 0a2.4 1.6 0 0 0 4 0`; }).join(''), 0.6, '#9ad8ff', 'opacity=".55"'),
    eye(b.head[0] + u * 0.2, b.head[1] - u * 0.1, 0.9, '#9af0ff'),
    path('M-6 116Q40 108 70 118L60 146H-6Z M126 118Q160 108 206 114V146H130Z', '#1a5a98'),
    stroke(foam(R, 14, -4, 196, 104, 136), 1, '#ffffff', 'opacity=".7"'),
    path('M50 118q6 -8 12 -2q4 -6 10 0 M120 116q6 -6 12 0q4 -6 10 0', 'none', 'stroke="#ffffff" stroke-width="1.6" opacity=".85"'),
    specks(R, 24, 0, 80, 200, 140, '#ffffff', 0.3, 1, 0.8),
  ]);
}

/** Merfolk, green: a long-haired merfolk woman rises from a jungle lagoon holding up a glowing lotus, her finned tail arching out of the water behind her among lily pads, mangrove roots and broad leaves in shafts of gold-green light. */
export function nmerfolkg() {
  const R = rng(79202);
  const b = hero(86, 122, 78, { build: 0.9, stance: 0.4, armL: [0.7, 1.2, 1.4, 2.3], armR: [1.0, -0.4, 0.9, -1.9] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R;
  const tail = taper([[86, b.hipY - 3, u * 1.45], [87, b.hipY + 7, u * 1.3], [83, 98, u * 1.1], [73, 102, u * 0.9], [61, 99, u * 0.7], [52, 90, u * 0.5], [48, 81, u * 0.34]]) + fluke(48, 81, -112, 1.2);
  const hair = taper([[hx - u * 0.1, hy - u * 0.5, u * 0.9], [hx - u * 0.6, hy + u * 0.3, u * 0.9], [hx - u * 0.9, b.shoulderY + u * 0.6, u * 0.7], [hx - u * 0.7, b.waistY - u * 0.4, u * 0.5], [hx - u * 1.0, b.waistY + u * 0.2, u * 0.2]])
    + taper([[hx - u * 0.4, hy - u * 0.2, u * 0.4], [hx - u * 1.3, b.shoulderY, u * 0.4], [hx - u * 1.6, b.shoulderY + u * 1.2, u * 0.15]]);
  const fins = armFin(b.elbows.L, b.hands.L, 1) + armFin(b.elbows.R, b.hands.R, -1, 0.8) + `M${P(hx + u * 0.2, hy)}l${r1(u * 0.5)} ${r1(-u * 0.4)}l${r1(-u * 0.4)} ${r1(u * 0.6)}Z`;
  const lotus = [-60, -90, -120, -30, -150].map((a, i) => { const L = i < 3 ? 7 : 5, A = a * D2R; return `M${P(rx - 1.6, ry - 1)}Q${P(rx + Math.cos(A - 0.4) * L, ry + Math.sin(A - 0.4) * L)} ${P(rx + Math.cos(A) * L * 1.2, ry + Math.sin(A) * L * 1.2)}Q${P(rx + Math.cos(A + 0.4) * L, ry + Math.sin(A + 0.4) * L)} ${P(rx + 1.6, ry - 1)}Z`; }).join('');
  const mangrove = (x, h) => taper([[x, 106 - h, 6], [x + 1, 100 - h * 0.4, 5], [x, 94, 4]]) + [-10, -4, 4, 10].map((o) => taper([[x, 96, 2.4], [x + o * 0.6, 100, 1.8], [x + o, 108, 1.4]])).join('');
  const pads = [[40, 116, 9], [122, 122, 8], [176, 116, 7], [64, 128, 6]].map(([x, y, s]) => `M${P(x - s, y)}a${r1(s)} ${r1(s * 0.3)} 0 1 0 ${r1(s * 2)} 0l${r1(-s)} 0Z`).join('');
  return svg(defs([[0, '#0c240e'], [0.5, '#3a7a2e'], [1, '#d8e07a']], '#f0ffb8'), [
    rect('url(#sky)'), pool('sun', 120, 20, 80, '#fff4b0', 0.7),
    beam(130, -6, 100, 110, 4, 16, '#fff6c0', 0.25), beam(160, -6, 150, 110, 3, 12, '#fff6c0', 0.2), beam(60, -6, 50, 110, 3, 10, '#fff6c0', 0.16),
    g('filter="url(#soft)" opacity=".6"', [tree(R, 40, 100, 70, '#24481c'), tree(R, 160, 96, 76, '#24481c')]),
    solid(mangrove(20, 40) + mangrove(178, 46), '#0e2410'),
    path(leaf(-2, 30, 34, 0.5) + leaf(-4, 52, 30, 0.1) + leaf(204, 24, 34, 2.7) + leaf(206, 50, 28, 3.1), '#0a1e0a'),
    path('M-6 104H206V146H-6Z', '#2a6a4a'), path('M-6 104H206', 'none', 'stroke="#f0ffc0" stroke-width=".8" opacity=".7"'),
    pool('lot', rx, ry - 4, 22, '#fff8b0', 0.75),
    g('filter="url(#rim)"', [solid(hair), solid(tail), upperBody(b), path(face(b, 1), SIL), path(fins, SIL)]),
    path(lotus, '#ffe8f0'), circ(rx, ry - 3, 1.6, '#fff4a0'),
    path('M34 106q10 -3 20 0M104 105q12 -3 24 0', 'none', 'stroke="#f0ffc0" stroke-width="1" opacity=".7"'),
    path('M58 108q14 4 28 0M128 108q8 3 16 0', 'none', 'stroke="#f0ffc0" stroke-width=".8" opacity=".6"'),
    path(pads, '#123a18'), stroke(foam(R, 10, 0, 190, 112, 138), 0.7, '#e8ffc0', 'opacity=".45"'),
    eye(hx + u * 0.2, hy - u * 0.1, 0.8, '#d8ffb0'),
    sparkles(R, 10, 60, 10, 160, 80, '#fffbd0', 2), specks(R, 30, 0, 0, 200, 110, '#f4ffc0', 0.3, 1, 0.7),
  ]);
}

/** Merfolk, multicolor: a merfolk hunter leaps clear of the waves in a long arc, spear thrust ahead in both hands and tail fluke trailing spray, the sky split between golden sunrise on one side and deep ocean blue on the other. */
export function nmerfolkm() {
  const R = rng(79203);
  const b = hero(100, 98, 70, { build: 1.1, stance: 0.4, armL: [-1.0, 0.3, -2.1, 0.0], armR: [0.3, -1.2, 0.5, -2.5] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R;
  const tail = taper([[100, b.hipY - 2, u * 1.5], [103, b.hipY + 12, u * 1.25], [100, b.hipY + 24, u * 0.95], [88, b.hipY + 32, u * 0.7], [76, b.hipY + 32, u * 0.5], [68, b.hipY + 26, u * 0.34]]) + fluke(68, b.hipY + 26, -140, 1.15);
  const sp = shaft(b.hands.R, 12, 30, 18), [tx, ty] = sp.top;
  const tip = poly(T(tx, ty, 12), [[-2, -2.6], [7, 0], [-2, 2.6]]);
  const fins = armFin(b.elbows.L, b.hands.L, -1) + armFin(b.elbows.R, b.hands.R, 1) + `M${P(hx + u * 0.3, hy)}l${r1(u * 0.2)} ${r1(-u * 0.5)}l${r1(-u * 0.5)} ${r1(u * 0.6)}Z`;
  const rot = `transform="rotate(10 100 ${r1(b.hipY)})"`;
  const spray = Array.from({ length: 18 }, (_, i) => { const t = i / 17, x = 70 + t * 70 + between(R, -4, 4), y = 104 - Math.sin(t * 3.1) * 10 + between(R, -3, 3); return blobPath(x, y, between(R, 0.6, 1.5)); }).join('');
  return svg([lin('sky', [[0, '#ffd27a'], [0.38, '#f0a060'], [0.6, '#3a7ac0'], [1, '#0e2a5a']], 1, 0.3), fireGrad(), rimFilter('rim', '#fff4e0', 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4)], [
    rect('url(#sky)'), pool('sun', 22, 96, 70, '#fff6d0', 0.9), circ(22, 96, 12, '#fffbe8'), rays(22, 96, 16, 120, 22, '#fff0c0', 1.2, 0.35),
    path(cloud(160, 26, 30) + cloud(196, 50, 20), '#1a3a70', 'opacity=".8" filter="url(#soft)"'), sparkles(R, 8, 140, 6, 200, 60, '#e8f4ff', 1.4),
    path('M-6 98Q40 94 80 98L100 100V146H-6Z', '#d89050'), path('M80 98Q140 94 206 98V146H90Z', '#1e5aa0'),
    path('M-6 108Q50 100 100 108T206 104V146H-6Z', '#2a6aaa', 'opacity=".9"'), path('M-6 108Q50 100 100 108', 'none', 'stroke="#ffe0a0" stroke-width="1.2" opacity=".8"'),
    path('M-6 122Q60 114 120 122T206 118V146H-6Z', '#123e78'),
    g('filter="url(#rim)"', [`<g ${rot}>${solid(tail)}${upperBody(b)}${path(finCrest(b, 1) + face(b, 1) + fins + tip, SIL)}${stroke(sp.d, 1.8)}</g>`]),
    path(spray, '#e8f6ff', 'opacity=".85"'), path('M70 104q6 -10 12 -2q6 -10 12 0q6 -10 12 0q6 -10 12 0q4 -6 8 2', 'none', 'stroke="#ffffff" stroke-width="1.6" opacity=".85"'),
    stroke(foam(R, 12, 0, 196, 108, 136), 0.9, '#ffffff', 'opacity=".55"'),
    specks(R, 24, 0, 40, 100, 130, '#fff0c0', 0.3, 1, 0.8),
  ]);
}

/* ------------------------------------------------------------------ Artificers */

/** A knee-high clockwork servant: boxy body, dome head with a round eye, stubby legs and one arm raised (faces left). */
const servant = (x, gy, s) => {
  const M = (a, b) => P(x + a * s, gy + b * s);
  return `M${M(-8, -16)}Q${M(-9, -30)} ${M(0, -31)}Q${M(9, -30)} ${M(8, -16)}Z` + `M${M(-6, -31)}Q${M(0, -42)} ${M(6, -31)}Z` + `M${M(-0.5, -40)}v${r1(-5 * s)}h${r1(1 * s)}v${r1(5 * s)}Z` + blobPath(x, gy - 45.6 * s, 1.4 * s)
    + taper([[x - 4 * s, gy - 16 * s, 4 * s], [x - 5 * s, gy - 8 * s, 3.4 * s], [x - 5 * s, gy - 1 * s, 3.4 * s]]) + taper([[x + 4 * s, gy - 16 * s, 4 * s], [x + 5 * s, gy - 8 * s, 3.4 * s], [x + 5 * s, gy - 1 * s, 3.4 * s]])
    + `M${M(-9, -1.4)}h${r1(7 * s)}v${r1(1.4 * s)}h${r1(-7 * s)}ZM${M(2, -1.4)}h${r1(7 * s)}v${r1(1.4 * s)}h${r1(-7 * s)}Z`
    + taper([[x - 8 * s, gy - 27 * s, 3 * s], [x - 14 * s, gy - 33 * s, 2.4 * s], [x - 14 * s, gy - 40 * s, 2 * s]]) + claws(x - 14 * s, gy - 40 * s, -100, 3 * s, 1.2 * s, 3, 30)
    + taper([[x + 8 * s, gy - 27 * s, 3 * s], [x + 11 * s, gy - 20 * s, 2.4 * s], [x + 10 * s, gy - 14 * s, 2 * s]]);
};
/** A clockwork thopter: a slim body with a beak and tail vanes, two fans of metal wing plates (up = wing lift). */
const thopter = (x, y, s, up = 1) => {
  const body = smooth([[x - 10 * s, y], [x - 4 * s, y - 3 * s], [x + 6 * s, y - 2.6 * s], [x + 12 * s, y - 0.6 * s, 0], [x + 6 * s, y + 2.4 * s], [x - 4 * s, y + 3 * s]]);
  const tailV = `M${P(x - 9 * s, y)}L${P(x - 17 * s, y - 5 * s)}L${P(x - 15 * s, y)}L${P(x - 17 * s, y + 5 * s)}Z`;
  const wing = (dir) => [0, 1, 2, 3].map((k) => { const a = (-90 + dir * (34 + k * 16) * up) * D2R, L = (22 - k * 3.5) * s; return taper([[x + (1 - k) * 2 * s, y - 1 * s, 3 * s], [x + (1 - k) * 2 * s + Math.cos(a) * L, y - 1 * s + Math.sin(a) * L, 1.6 * s]]); }).join('');
  return body + tailV + wing(-1) + wing(1);
};
/** A long mechanical hand and forearm lying on a table: jointed plates, knuckles and three curled fingers. */
const mechArm = (x, y, s) => taper([[x, y, 6 * s], [x + 14 * s, y - 1 * s, 5 * s], [x + 28 * s, y - 1 * s, 4.2 * s]]) + blobPath(x + 14 * s, y - 1 * s, 3.6 * s) + smooth([[x + 27 * s, y - 4 * s], [x + 36 * s, y - 5 * s], [x + 38 * s, y + 1 * s], [x + 28 * s, y + 2 * s]])
  + [0, 1, 2].map((k) => taper([[x + 36 * s, y - (4 - k * 2) * s, 2 * s], [x + 42 * s, y - (7 - k * 2.6) * s, 1.6 * s], [x + 46 * s, y - (4 - k * 2.2) * s, 1.1 * s]])).join('') + taper([[x + 31 * s, y - 4 * s, 2 * s], [x + 34 * s, y - 10 * s, 1.4 * s], [x + 38 * s, y - 11 * s, 1 * s]]);

/** Artificer, white: a goggled artificer in a long coat reaches out with a wrench to adjust the head of a small clockwork servant standing beside her in a sunlit marble workshop, a great golden gear window glowing behind them. */
export function nartificerw() {
  const R = rng(79301);
  const b = hero(74, 124, 82, { build: 1.0, stance: 0.6, armL: [0.4, 1.3, 0.3, 2.6], armR: [1.3, 1.1, 2.3, 2.0] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const wr = wrench(rx, ry, 4, 11, 2.2);
  const hm = hammer(lx, ly, 96, 10, 1.8);
  const cols = 'M6 124V20h12V124ZM182 124V20h12V124ZM2 20h20v-6H2ZM178 20h20v-6h-20Z';
  return svg(defs([[0, '#6a5a7a'], [0.45, '#e8c890'], [1, '#fff6e0']], '#fff4cc'), [
    rect('url(#sky)'), pool('win', 104, 50, 70, '#fff2c0', 0.85),
    path(gearD(104, 50, 30, 14, 0.25), '#fff8e0', 'fill-rule="evenodd" opacity=".9"'), wheel(104, 50, 22, 10, '#d8a040', 1.6, 0.9), gearS(104, 50, 8, 8, '#e8b850'),
    rays(104, 50, 38, 120, 26, '#fff4d0', 1.2, 0.3),
    path(cols, '#c8a888'), path('M0 104H206', 'none', 'stroke="#b89878" stroke-width="1"'),
    gearS(160, 92, 8, 10, '#b89060', 'opacity=".8"'), gearS(172, 104, 5, 8, '#b89060', 'opacity=".8"'), gearS(34, 96, 6, 9, '#b89060', 'opacity=".8"'),
    ground(124, '#c8a070'), path('M-6 124H206V146H-6Z', '#a07850'), stroke('M40 124L20 146M80 124L76 146M120 124L128 146M160 124L180 146', 0.6, '#ffe8c0', 'opacity=".5"'),
    pool('hero', 96, 96, 50, '#fff0c0', 0.3),
    g('filter="url(#rim)"', [fig(b), path(skirt(b, 2.2, -0.3, 0.8), SIL), path(hairCap(b, 1) + goggles(b, 1) + face(b, 1) + toolbelt(b), SIL), path(wr + hm, SIL), path(servant(126, 124, 0.95), SIL)]),
    circ(...lens(b, 1).slice(0, 2), lens(b, 1)[2], '#fff0a0'),
    eye(122.5, 124 - 24 * 0.95, 1.6, '#ffd860', -1), gearS(126, 124 - 22 * 0.95 + 8, 3, 8, '#ffd070'),
    sparkles(R, 8, 20, 10, 190, 80, '#ffffff', 1.8), specks(R, 36, 0, 10, 200, 120, '#fff4d0', 0.3, 1.1, 0.8),
  ]);
}

/** Artificer, blue: a caped artificer on a clifftop tower balcony launches a clockwork thopter from his raised hand into a deep blue evening sky over the sea, a rolled blueprint tucked under his other arm and glowing schematic lines in the air. */
export function nartificeru() {
  const R = rng(79302);
  const b = hero(80, 120, 80, { build: 1.0, stance: 0.8, armL: [0.9, 0.8, 0.4, 1.8], armR: [0.9, -1.1, 1.8, -2.3] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const roll = taper([[lx - 9, ly - 6, 4], [lx + 8, ly + 4, 4]]);
  const coat = skirt(b, 2.0, -0.6, 1.0);
  const tower = 'M40 146V120H124V146Z M36 120h92v-4H36Z' + [40, 52, 64, 76, 88, 100, 112, 122].map((x) => `M${x} 116v-6h4v6Z`).join('');
  const blue = [[150, 30, 10], [176, 54, 7], [130, 20, 6]].map(([x, y, r]) => wheel(x, y, r, 8, '#9ae0ff', 0.6, 0.6)).join('');
  return svg(defs([[0, '#060e2a'], [0.55, '#1a4a8a'], [1, '#6aaee0']], '#bfeaff'), [
    rect('url(#sky)'), sparkles(R, 14, 0, 0, 200, 50, '#e8f4ff', 1.4), moon(28, 24, 7, '#e8f4ff', 2),
    pool('glow', rx + 24, ry - 2, 40, '#8ad8ff', 0.5), blue, stroke('M136 20h30v18M150 30l26 24M120 60h40', 0.5, '#9ae0ff', 'opacity=".5" stroke-dasharray="2 2"'),
    path('M-6 104Q60 98 120 104T206 100V146H-6Z', '#0e3060'), stroke(foam(R, 12, 120, 200, 106, 140), 0.7, '#bfe8ff', 'opacity=".5"'),
    path('M140 104l2 -16l2 16Z M141 88h2v-3h-2Z', '#081a38'), pool('lh', 142, 86, 10, '#fff4c0', 0.8),
    path(tower, '#1a2a4a'),
    g('filter="url(#rim)"', [path(coat, SIL), fig(b), path(hairCap(b, 1) + goggles(b, 1) + face(b, 1) + toolbelt(b), SIL), solid(roll), path(thopter(rx + 24, ry - 2, 0.95, 1), SIL)]),
    circ(...lens(b, 1).slice(0, 2), lens(b, 1)[2], '#bff4ff'), gearS(rx + 24.5, ry - 2.6, 2, 7, '#9ae8ff'),
    stroke(`M${P(lx - 6, ly - 4.2)}L${P(lx + 6, ly + 2.6)}`, 0.4, '#bfe8ff', 'opacity=".7"'),
    specks(R, 26, 0, 40, 200, 140, '#cfeeff', 0.3, 1, 0.7),
  ]);
}

/** Artificer, black: a hunched, hooded artificer with glowing goggles bends over a crypt workbench, wiring a long mechanical hand with pliers by violet lantern light, cables running from it to bubbling jars on the shelves. */
export function nartificerb() {
  const R = rng(79303);
  const b = hero(64, 124, 78, { build: 1.05, stance: 0.6, armL: [0.6, 1.4, -0.6, 2.2], armR: [1.4, 1.0, 2.9, 1.2] });
  const u = b.unit, [rx, ry] = b.hands.R;
  const hunched = `<g transform="rotate(9 50 124)">`;
  const M = T(rx, ry, 30), pl = `M${P(...M(-6, -2.4))}L${P(...M(0, 0))}L${P(...M(-6, 2.4))}M${P(...M(0, 0))}L${P(...M(11, -0.8))}M${P(...M(0, 0))}L${P(...M(11, 0.8))}`;
  const body = fig(b) + path(skirt(b, 2.2, 0, 0.9) + cowl(b, 1) + face(b, 1), SIL) + stroke(pl, 1.1);
  const table = 'M92 102H176V106H92ZM96 106h4V124h-4ZM168 106h4V124h-4Z';
  const arm = mechArm(108, 98, 1.05);
  const jars = [[132, 56, 6], [150, 54, 5], [166, 58, 6], [184, 56, 5]];
  const shelf = 'M120 62H200V65H120ZM120 34H200V37H120Z';
  return svg(defs([[0, '#06030c'], [0.6, '#24103a'], [1, '#3e1e58']], '#e0bcff'), [
    rect('url(#sky)'), path('M-6 -4H206V146H-6Z', '#120a1c', 'opacity=".5"'),
    stroke('M10 0V30M30 0V20M10 30h20', 1, '#2a1640'), path('M20 46a10 14 0 1 0 .1 0Z', '#1a0c28'),
    path(shelf, '#2a1640'), ...jars.map(([x, y, r]) => path(`M${P(x - r, y + 6)}V${r1(y - r * 1.2)}h${r1(r * 2)}V${r1(y + 6)}Z`, '#6a3a9a', 'opacity=".55"')), ...jars.map(([x, y, r], i) => pool(`jar${i}`, x, y, r * 2.4, '#c080ff', 0.5)),
    gearS(140, 22, 7, 10, '#2a1640'), gearS(156, 26, 4, 8, '#2a1640'),
    pool('lamp', 112, 76, 50, '#c890ff', 0.55), path('M110 60v6h4v-6Z', '#140a20'), circ(112, 72, 4, '#e8c0ff'), stroke('M112 0V60', 0.6, '#2a1640'),
    ground(124, '#0e0816'),
    g('filter="url(#rim)"', [`${hunched}${body}${path(goggles(b, 1), SIL)}</g>`, path(table, SIL), path(arm, SIL)]),
    stroke('M116 96Q124 72 132 62M136 96Q150 74 166 64M120 99Q170 80 184 62', 0.9, '#140a20'),
    stroke('M116 96Q124 72 132 62M136 96Q150 74 166 64M120 99Q170 80 184 62', 0.4, '#a070d0', 'opacity=".6"'),
    `${hunched}${circ(...lens(b, 1).slice(0, 2), lens(b, 1)[2] * 1.1, '#e4b0ff')}</g>`,
    specks(R, 18, 90, 40, 200, 110, '#d8b0ff', 0.3, 0.9, 0.6), sparkles(R, 3, 140, 88, 156, 98, '#f0d8ff', 2.2),
  ]);
}

/** Artificer, red: a goggled artificer in a heavy apron sprays a roaring cutting torch at a riveted fire-cannon engine in a blazing foundry, a fuel tank on his back, sparks fountaining and pipes and gauges glowing behind. */
export function nartificerr() {
  const R = rng(79304);
  const b = hero(70, 124, 82, { build: 1.25, stance: 0.9, armL: [-0.4, 1.1, -1.9, 1.5], armR: [0.9, 0.9, 2.2, 0.6] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const tank = `M${P(b.head[0] - u * 1.9, b.shoulderY - u * 0.3)}h${r1(u * 1.1)}v${r1(u * 2.8)}h${r1(-u * 1.1)}Z` + blobPath(b.head[0] - u * 1.35, b.shoulderY - u * 0.3, u * 0.55);
  const torch = taper([[lx - 1, ly + 1, 2.4], [rx + 1, ry, 2.2], [rx + 9, ry - 1, 1.6]]);
  const hose = `M${P(b.head[0] - u * 1.35, b.shoulderY + u * 2.6)}Q${P(b.head[0] - u * 0.6, b.hipY + u * 2)} ${P(lx, ly + 1)}`;
  const nx = rx + 10, ny = ry - 1;
  const engine = 'M124 124V88Q124 76 138 76H170Q182 76 182 90V124Z' + 'M146 76V64h12V76Z M152 64V56h-3v8Z' + 'M170 92H204V102H170Z' + 'M130 124v-4h46v4Z';
  const rivets = [130, 140, 150, 160, 170].map((x) => `M${x} 82a1 1 0 1 0 .1 0Z M${x} 118a1 1 0 1 0 .1 0Z`).join('');
  const pipes = 'M0 40H60V44H0ZM20 0V40h4V0ZM196 0V60h-4V0ZM160 30H196v4H160Z';
  return svg(defs([[0, '#1a0604'], [0.55, '#5a180a'], [1, '#c8501a']], '#ffd8a0'), [
    rect('url(#sky)'), pool('back', 150, 90, 100, '#ff6a20', 0.5),
    path(pipes, '#2a0e08'), gearS(176, 40, 9, 10, '#3a140a'), gearS(40, 70, 6, 8, '#3a140a'),
    circ(36, 26, 7, '#3a140a'), circ(36, 26, 5, '#ffb050', 'opacity=".7"'), stroke('M36 26l3 -3', 0.8, '#2a0e08'),
    path(flames(R, 7, 140, 200, 140, 10, 22, 5, 8), 'url(#fire)', 'opacity=".75"'),
    ground(124, '#2a0e08'), path('M-6 124H206V146H-6Z', '#1a0804'),
    g('filter="url(#rim)"', [path(tank, SIL), fig(b), path(apron(b) + goggles(b, 1) + hairCap(b, 1) + face(b, 1), SIL), solid(torch), stroke(hose, 1.2), path(engine, SIL)]),
    path(rivets, '#ff9a40', 'opacity=".8"'), circ(...lens(b, 1).slice(0, 2), lens(b, 1)[2], '#ffd070'),
    circ(166, 100, 6, '#ff8a20', 'opacity=".9"'), circ(166, 100, 3, '#fff0b0'), path('M176 95H204', 'none', 'stroke="#ffb050" stroke-width="1" opacity=".7"'),
    path(`M${P(nx, ny)}L${P(nx + 14, ny - 4)}L${P(nx + 15, ny + 2)}Z`, 'url(#fire)'), pool('jet', nx + 12, ny, 14, '#fff0b0', 0.9),
    path(Array.from({ length: 22 }, () => { const a = between(R, -2.6, 1.4), L = between(R, 6, 26), x0 = nx + 16, y0 = ny; return `M${P(x0, y0)}L${P(x0 + Math.cos(a) * L, y0 + Math.sin(a) * L)}`; }).join(''), 'none', 'stroke="#ffd070" stroke-width=".7" stroke-linecap="round"'),
    specks(R, 40, 40, 10, 200, 120, '#ffb060', 0.3, 1.1),
  ]);
}

/** Artificer, green: a tinkerer at a workbench under a great tree holds a wooden gear up to the sunlight, a clockwork beetle of wood and brass on the bench before her and a mossy waterwheel turning in the stream behind. */
export function nartificerg() {
  const R = rng(79305);
  const b = hero(70, 122, 80, { build: 1.0, stance: 0.6, armL: [0.3, 1.3, -0.6, 2.4], armR: [1.0, -0.4, 1.4, -1.9] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const gx = rx + 2, gy = ry - 7;
  const bench = 'M96 100H170V104H96ZM100 104h4V122h-4ZM162 104h4V122h-4Z';
  const beetle = smooth([[122, 100], [124, 92], [134, 89], [144, 92], [146, 100]]) + blobPath(148, 96, 3) + [126, 134, 142].map((x, i) => taper([[x, 99, 1.2], [x + (i - 1) * 2, 103, 0.9], [x + (i - 1) * 3 - 2, 105, 0.6]])).join('') + taper([[150, 94, 0.8], [156, 88, 0.5]]) + taper([[150, 95, 0.8], [158, 92, 0.5]]);
  const wheelX = 170, wheelY = 80;
  const hut = 'M180 110V70H206V110Z M176 70L194 56L210 70Z';
  return svg(defs([[0, '#0c240e'], [0.5, '#3a6a2a'], [1, '#d8d47a']], '#f4ffb8'), [
    rect('url(#sky)'), pool('sun', 100, 20, 80, '#fff4b0', 0.7),
    beam(rx + 10, -6, gx, gy, 3, 6, '#fff6c0', 0.35), beam(150, -6, 140, 110, 3, 14, '#fff6c0', 0.18),
    g('filter="url(#soft)" opacity=".6"', [tree(R, 130, 100, 70, '#24481c'), pine(110, 100, 40, '#2e5a22')]),
    path(hut, '#1a3214'), wheel(wheelX, wheelY, 20, 12, '#0e2410', 3, 1), circ(wheelX, wheelY, 22, 'none', 'stroke="#0e2410" stroke-width="2"'),
    path('M140 112Q170 106 206 110V122H140Z', '#4a8a7a'), stroke('M150 112q8 -2 16 0M176 114q8 -2 16 0', 0.8, '#e8ffd0', 'opacity=".7"'),
    tree(R, 14, 124, 120, '#0c1e08'),
    ground(122, '#1e3a14'), path('M-6 126Q60 120 120 126T206 124V146H-6Z', '#142a0e'),
    path(leaf(30, 130, 18, -0.6) + leaf(190, 132, 16, -2.6), '#0a1806'),
    pool('gearglow', gx, gy, 18, '#fff4a0', 0.7),
    g('filter="url(#rim)"', [fig(b), path(skirt(b, 1.6, 0, 0.6) + hairCap(b, 1) + goggles(b, 1) + face(b, 1) + apron(b), SIL), path(gearD(gx, gy, 5.6, 9, 0.35), SIL, 'fill-rule="evenodd"'), path(bench, SIL), solid(beetle)]),
    circ(...lens(b, 1).slice(0, 2), lens(b, 1)[2], '#f4ffa0'), gearS(134, 95, 2.4, 7, '#ffd070'), eye(148, 95.6, 0.7, '#ffe080'),
    path(hammer(110, 99, 0, 8, 1.4) + wrench(156, 99.4, 180, 6, 1.2), SIL),
    sparkles(R, 8, 40, 10, 160, 80, '#fffbd0', 1.8), specks(R, 30, 0, 0, 200, 120, '#f4ffc0', 0.3, 1, 0.7),
  ]);
}

/** Artificer, multicolor: an artificer with a brass mechanical arm and a backpack of gears holds up a caged coil device that crackles with blue lightning and red fire, the sky split between a blue storm and a burning red glow. */
export function nartificerm() {
  const R = rng(79306);
  const b = hero(96, 124, 82, { build: 1.1, stance: 0.9, armL: [0.3, 1.3, 0.6, 2.5], armR: [1.0, -0.6, 1.5, -2.0] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const cx = rx + 1, cy = ry - 11;
  const cage = `M${P(cx - 5, cy + 8)}h10v2h-10ZM${P(cx - 5, cy - 8)}h10v-2h-10Z` + [-4.5, -1.5, 1.5, 4.5].map((o) => `M${P(cx + o - 0.4, cy - 8)}h0.8v16h-0.8Z`).join('') + `M${P(cx - 0.6, cy - 10)}v-4h1.2v4Z`;
  const pack = `M${P(b.head[0] - u * 1.9, b.shoulderY - u * 0.4)}h${r1(u * 1.3)}v${r1(u * 2.6)}h${r1(-u * 1.3)}Z`;
  const mech = [b.elbows.R, b.hands.R].map(([x, y]) => blobPath(x, y, u * 0.4)).join('') + wrench(lx, ly, 100, 10, 2);
  return svg([lin('sky', [[0, '#0e2a6a'], [0.42, '#3a6ab8'], [0.58, '#a83a1a'], [1, '#ff8a2a']], 1, 0.2), fireGrad(), rimFilter('rim', '#fff0e0', 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4)], [
    rect('url(#sky)'),
    path(cloud(30, 20, 30) + cloud(70, 10, 24), '#0a1a44', 'opacity=".85" filter="url(#soft)"'), zap(bolt(24, 0, 40, 70, 79316, 6, 6), 1, '#8ad0ff', '#f0faff'),
    pool('fire', 176, 110, 70, '#ffb050', 0.7), path(flames(R, 7, 150, 204, 112, 10, 22, 4, 7), 'url(#fire)', 'opacity=".9"'),
    path('M-6 112Q20 100 40 106T80 102L90 112Z', '#162a5a'), path('M110 112L130 96L150 104L170 92L206 104V112Z', '#3a120a'),
    ground(112, '#1a1218'), path('M-6 124H206V146H-6Z', '#100a10'),
    pool('dev', cx, cy, 34, '#ffffff', 0.45), pool('devb', cx - 6, cy, 22, '#8ad0ff', 0.6), pool('devr', cx + 6, cy, 22, '#ff8a3a', 0.6),
    g('filter="url(#rim)"', [path(pack, SIL), gearS(b.head[0] - u * 2.2, b.shoulderY - u * 0.1, u * 0.75, 9, SIL), gearS(b.head[0] - u * 2.6, b.shoulderY + u * 1.6, u * 0.5, 8, SIL), fig(b), path(skirt(b, 1.6, -0.3, 0.8) + hairCap(b, 1) + goggles(b, 1) + face(b, 1) + toolbelt(b) + mech, SIL), path(cage, SIL)]),
    circ(...lens(b, 1).slice(0, 2), lens(b, 1)[2], '#fff0c0'),
    stroke(`M${P(b.elbows.R[0], b.elbows.R[1])}L${P(rx, ry)}M${P(b.elbows.R[0] - 2.4, b.elbows.R[1] + 1)}L${P(rx - 2, ry + 1)}`, 0.6, '#ffc060', 'opacity=".8"'), circ(...b.elbows.R, 1.2, '#ffc060'),
    zap(bolt(cx - 2, cy - 6, cx - 30, cy - 30, 79317, 5, 5), 0.8, '#8ad0ff', '#f0faff'), zap(bolt(cx - 2, cy, cx - 34, cy + 6, 79318, 5, 5), 0.7, '#8ad0ff', '#f0faff'),
    zap(bolt(cx + 2, cy - 6, cx + 30, cy - 32, 79319, 5, 5), 0.8, '#ff9a4a', '#fff0c0'), zap(bolt(cx + 2, cy, cx + 34, cy + 4, 79320, 5, 5), 0.7, '#ff9a4a', '#fff0c0'),
    stroke(`M${P(cx, cy - 7)}c-3 2 3 4 0 6c-3 2 3 4 0 6`, 1.2, '#ffffff'),
    specks(R, 18, 0, 20, 90, 120, '#cfeeff', 0.3, 1, 0.8), specks(R, 18, 110, 20, 200, 120, '#ffc070', 0.3, 1, 0.8),
  ]);
}
