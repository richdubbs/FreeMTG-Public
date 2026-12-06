// Creature kinds, part 11: Scouts and Heroes, one clear rim-lit figure each.
import { svg, lin, blur, rect, path, g, circ, ridge, specks, smooth, rimFilter, rng, between, r1, pine, blobPath } from './kit.mjs';
import { taper } from './anatomy.mjs';
import { cloud, spreadWing } from './pairs1.mjs';
import { blade, fireGrad, flames } from './pairs2.mjs';
import { SIL, pool, fig, stroke, beam, rays, sparkles, bolt, zap } from './spellkit.mjs';
import { hero, shaft, cape, pauldrons } from './pw5.mjs';
import { horseRider } from './horse.mjs';

const defs = (stops, rim, extra = []) => [lin('sky', stops), fireGrad(), rimFilter('rim', rim, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), ...extra];
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
const P = (x, y) => `${r1(x)} ${r1(y)}`;
const D2R = Math.PI / 180;

/* ------------------------------------------------------------------ shared parts */

/** A nose and chin on the side of the head the figure faces (dir 1 right, -1 left). */
const face = (b, d = 1) => { const u = b.unit, [hx, hy] = b.head; return `M${P(hx + d * u * 0.28, hy - u * 0.3)}L${P(hx + d * u * 0.56, hy + u * 0.06)}L${P(hx + d * u * 0.34, hy + u * 0.14)}L${P(hx + d * u * 0.4, hy + u * 0.3)}L${P(hx + d * u * 0.22, hy + u * 0.5)}Z`; };
/** A small cowl hugging the head, open toward the face. */
const cowl = (b, d = 1) => { const u = b.unit, [hx, hy] = b.head; return smooth([[hx - d * u * 0.4, hy + u * 0.75], [hx - d * u * 0.9, hy - u * 0.05], [hx - d * u * 0.45, hy - u * 0.98], [hx + d * u * 0.4, hy - u * 0.78], [hx + d * u * 0.62, hy - u * 0.2], [hx + d * u * 0.2, hy + u * 0.05], [hx + d * u * 0.3, hy + u * 0.7]]); };
/** A round open-faced helm with a nose guard. */
const capHelm = (b, d = 1) => { const u = b.unit, [hx, hy] = b.head; return `M${P(hx - u * 0.58, hy + u * 0.05)}V${r1(hy - u * 0.35)}Q${P(hx - u * 0.55, hy - u * 1.02)} ${P(hx, hy - u * 1.04)}Q${P(hx + u * 0.55, hy - u * 1.02)} ${P(hx + u * 0.58, hy - u * 0.35)}V${r1(hy + u * 0.05)}ZM${P(hx + d * u * 0.3, hy - u * 0.4)}l${r1(d * u * 0.26)} ${r1(u * 0.7)}l${r1(-d * u * 0.12)} 0Z`; };
/** A plume swept back from the crown of a helm. */
const plume = (b, d = 1) => { const u = b.unit, [hx, hy] = b.head; return smooth([[hx - d * u * 0.1, hy - u * 0.95], [hx - d * u * 0.4, hy - u * 1.6], [hx - d * u * 1.3, hy - u * 1.7], [hx - d * u * 2.2, hy - u * 1.1, 0], [hx - d * u * 1.2, hy - u * 1.15], [hx - d * u * 0.5, hy - u * 0.8]]); };
/** Long hair flowing back from the head toward dir in wavy locks. */
const locks = (b, dir = -1, k = 1) => { const u = b.unit, [hx, hy] = b.head; return [0, 1, 2].map((i) => taper([[hx + dir * u * 0.2, hy - u * (0.7 - i * 0.45), u * 0.7], [hx + dir * u * (1.0 + i * 0.1) * k, hy - u * (0.6 - i * 0.5), u * 0.5], [hx + dir * u * (1.7 + i * 0.2) * k, hy - u * (0.3 - i * 0.55), u * 0.38], [hx + dir * u * (2.4 + i * 0.1) * k, hy + u * (0.1 + i * 0.5), u * 0.08]])).join(''); };
/** A coat or tunic skirt from the waist to the knees, swept toward dir. */
const skirt = (b, len = 1.8, sweep = 0, flare = 1) => { const u = b.unit, x = b.head[0], w = b.waistY - u * 0.1, k = b.hipY + u * len; return smooth([[x - u * 0.72, w], [x - u * (0.95 + 0.25 * flare) + sweep * u * 0.6, b.hipY + u * 0.6], [x - u * (1.05 + 0.5 * flare) + sweep * u * 1.5, k, 0], [x + sweep * u * 1.2, k + u * 0.15, 0], [x + u * (1.05 + 0.5 * flare) + sweep * u * 1.5, k, 0], [x + u * (0.95 + 0.25 * flare) + sweep * u * 0.6, b.hipY + u * 0.6], [x + u * 0.72, w]]); };
/** A cloak hanging from the shoulders and streaming toward dir, with a ragged hem. */
const streamCloak = (b, dir = -1, len = 3.6, drop = 1.4) => { const u = b.unit, [hx] = b.head, s = b.shoulderY; return smooth([[hx + dir * u * 0.8, s - u * 0.1], [hx + dir * u * 2.0, s + u * 0.3], [hx + dir * u * len, s + u * drop * 0.5, 0], [hx + dir * u * (len - 0.6), s + u * drop * 0.9], [hx + dir * u * (len + 0.3), s + u * drop * 1.4, 0], [hx + dir * u * (len - 1.0), s + u * drop * 1.6], [hx + dir * u * (len - 0.5), s + u * drop * 2.2, 0], [hx + dir * u * 1.2, b.hipY + u * 0.6], [hx + dir * u * 0.3, b.waistY]]); };
/** A kite shield, point down. */
const kite = (x, y, w, h) => `M${P(x - w / 2, y - h * 0.4)}Q${P(x, y - h * 0.55)} ${P(x + w / 2, y - h * 0.4)}Q${P(x + w * 0.45, y + h * 0.1)} ${P(x, y + h * 0.6)}Q${P(x - w * 0.45, y + h * 0.1)} ${P(x - w / 2, y - h * 0.4)}Z`;
/** A straight sword whose grip sits in the hand at p, blade pointing along deg: returns grip, crossguard and blade paths. */
const sword = (p, deg, len, w = 3.2, guardW = 5.5) => {
  const a = deg * D2R, c = Math.cos(a), s = Math.sin(a);
  const grip = `M${P(p[0] - c * 4, p[1] - s * 4)}L${P(p[0] + c * 3, p[1] + s * 3)}`;
  const gx = p[0] + c * 3, gy = p[1] + s * 3;
  const guardD = `M${P(gx - s * guardW, gy + c * guardW)}L${P(gx + s * guardW, gy - c * guardW)}`;
  const pommel = blobPath(p[0] - c * 4.6, p[1] - s * 4.6, 1.5);
  const bl = blade(gx, gy, deg, len, w);
  const fuller = `M${P(gx + c * 2, gy + s * 2)}L${P(gx + c * len * 0.85, gy + s * len * 0.85)}`;
  return { grip, guard: guardD, pommel, blade: bl, fuller, tip: [gx + c * len, gy + s * len] };
};
/** A glowing sword: the hilt in silhouette (inside the rim group) and the bright blade (outside it). */
const swordHilt = (S) => stroke(S.grip, 2.2) + stroke(S.guard, 2) + path(S.pommel, SIL);
const swordGlow = (S, glowC, core, line) => path(S.blade, glowC, 'filter="url(#glow)" opacity=".75"') + path(S.blade, core) + stroke(S.fuller, 0.5, line);
/** A quiver on the back with arrow fletchings, from the hip up toward dir. */
const quiver = (b, dir = -1) => { const u = b.unit, [hx] = b.head; return taper([[hx + dir * u * 0.7, b.hipY - u * 0.2, u * 0.6], [hx + dir * u * 1.25, b.shoulderY - u * 0.7, u * 0.72]]) + [0, 1, 2].map((i) => `M${P(hx + dir * u * (1.05 + i * 0.22), b.shoulderY - u * 0.75)}l${r1(dir * u * 0.35)} ${r1(-u * 0.75)}l${r1(-dir * u * 0.28)} ${r1(u * 0.1)}Z`).join(''); };
/** A leafy tree with a branching trunk and ragged canopy. */
const tree = (R, x, y, h, fill) => { const t = h * 0.06; let d = `M${P(x - t, y)}L${P(x - t * 0.6, y - h * 0.5)}L${P(x - h * 0.2, y - h * 0.72)}L${P(x - h * 0.17, y - h * 0.75)}L${P(x, y - h * 0.58)}L${P(x + h * 0.16, y - h * 0.8)}L${P(x + h * 0.19, y - h * 0.77)}L${P(x + t * 0.6, y - h * 0.5)}L${P(x + t, y)}Z`; for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; d += blobPath(x + Math.cos(a) * h * 0.24, y - h * 0.78 + Math.sin(a) * h * 0.15, h * between(R, 0.1, 0.15)); } d += blobPath(x, y - h * 0.82, h * 0.18); return path(d, fill); };
/** A small rooftop town on a line, for the horizon. */
const town = (x0, x1, y, R) => { let d = '', x = x0; while (x < x1) { const w = between(R, 5, 9), h = between(R, 4, 9); d += `M${P(x, y)}V${r1(y - h)}L${P(x + w / 2, y - h - w * 0.45)}L${P(x + w, y - h)}V${r1(y)}Z`; if (R() < 0.25) d += `M${P(x + w * 0.35, y - h)}V${r1(y - h - 7)}L${P(x + w * 0.5, y - h - 11)}L${P(x + w * 0.65, y - h - 7)}V${r1(y - h)}Z`; x += w + between(R, -0.5, 1); } return d; };
const farBird = (x, y, s) => `M${r1(x - 5 * s)} ${r1(y)}Q${r1(x - 2.5 * s)} ${r1(y - 2.4 * s)} ${r1(x)} ${r1(y)}Q${r1(x + 2.5 * s)} ${r1(y - 2.4 * s)} ${r1(x + 5 * s)} ${r1(y)}`;
const motes = (R, n, x0, y0, x1, y1, c) => specks(R, n, x0, y0, x1, y1, c, 0.3, 1.1);
/** A spyglass from the eye at e0 to e1, widening toward the far end. */
const spyglass = (e0, e1, w) => taper([[...e0, w * 0.65], [e0[0] + (e1[0] - e0[0]) * 0.45, e0[1] + (e1[1] - e0[1]) * 0.45, w * 0.78], [...e1, w]]);

/* ------------------------------------------------------------------ Scouts */

/** White Scout: a light-cloaked outrider on horseback reins in on a grassy ridge at sunrise and points ahead, a walled town and the long golden plains spread out below. */
export function nscoutw() {
  const R = rng(51501);
  const h = horseRider(94, 120, 1.0, { rider: true, lean: 0.35, arm: [6.5, -3.5, 13, -6] });
  const [hx, hy] = h.hand, [rx, ry] = h.head;
  const cloak = smooth([[rx - 2, ry + 3], [rx - 8, ry + 5], [rx - 16, ry + 4, 0], [rx - 12, ry + 8], [rx - 18, ry + 11, 0], [rx - 9, ry + 13], [rx - 2, ry + 12]]);
  const bow = taper([[rx - 6, ry + 2, 0.5], [rx - 9, ry + 8, 1.4], [rx - 8, ry + 15, 0.5]]);
  const finger = taper([[hx, hy, 1.4], [hx + 3, hy - 0.8, 0.8]]);
  return svg(defs([[0, '#4a5a90'], [0.4, '#e0a870'], [0.75, '#ffd890'], [1, '#fff4d8']], '#fff2c8'), [
    rect('url(#sky)'), pool('sun', 168, 70, 90, '#fff2c0', 0.85), circ(168, 70, 11, '#fffbe8', 'filter="url(#soft)"'), rays(168, 70, 14, 140, 26, '#fff4c8', 1.2, 0.32),
    path(cloud(40, 30, 30) + cloud(130, 22, 26), '#fff0d8', 'opacity=".55" filter="url(#soft)"'),
    path('M-6 88Q60 80 120 86T206 82V146H-6Z', '#d8b07a'), path(town(140, 196, 87, R), '#9a7458'), path('M150 70V60l7 2-7 2', '#fff4d8', 'stroke="#9a7458" stroke-width=".8"'),
    path('M-6 96Q80 90 206 94V146H-6Z', '#c09460', 'opacity=".9"'), stroke('M30 100Q90 96 150 104T206 108', 1.4, '#fff0c0', 'opacity=".45"'),
    path('M-6 112Q40 104 90 110Q140 114 206 108V146H-6Z', '#8a6038'), path('M-6 122Q100 114 206 124V146H-6Z', '#5e3e22'),
    path(Array.from({ length: 30 }, () => { const x = between(R, -4, 204), y = between(R, 112, 128); return `M${P(x, y)}q1 -4 0 -${r1(between(R, 4, 7))}`; }).join(''), 'none', 'stroke="#ffe0a0" stroke-width=".6" opacity=".6"'),
    pool('hero', 96, 84, 50, '#fff0c0', 0.35),
    g('filter="url(#rim)"', [path(cloak, SIL), h.svg, path(bow, SIL), path(finger, SIL)]), h.detail,
    stroke(farBird(60, 40, 1) + farBird(74, 34, 0.7), 0.8, '#4a3a4a'),
    motes(R, 36, 0, 10, 200, 110, '#fff4d0'), sparkles(R, 5, 120, 30, 196, 90, '#ffffff', 1.5),
  ]);
}

/** Blue Scout: a lookout in the crow's nest at the very top of a tall ship's mast peers through a long spyglass, the furled topsail yard and rope ladders running down out of the picture and the stormy blue sea far below with gulls wheeling over it. */
export function nscoutu() {
  const R = rng(51502);
  const b = hero(92, 84, 56, { build: 1.0, stance: 0.6, armL: [-0.2, 1.1, -1.2, 0.9], armR: [1.0, 0.2, 0.9, -0.95] });
  const u = b.unit, [hx, hy] = b.head;
  const e0 = [hx + u * 0.4, hy - u * 0.05], e1 = [hx + u * 3.8, hy - u * 0.55];
  const glass = spyglass(e0, e1, u * 0.55);
  const mast = 'M90 146V10h4V146Z';
  const nest = 'M76 62H108L104 88H80Z';
  const yard = 'M18 106h148v3.4h-148Z' + 'M16 104.5l4 1.5v3.4l-4 1.5ZM168 104.5l-4 1.5v3.4l4 1.5Z';
  const sail = Array.from({ length: 12 }, (_, i) => blobPath(26 + i * 11.6, 110.5 + (i % 2) * 0.8, 4.2 + (i % 3) * 0.5)).join('') + 'M22 109H162V113Q92 117 22 113Z';
  const ladder = [[[92, 88], [8, 146]], [[92, 88], [176, 146]]].map(([[x0, y0], [x1, y1]]) => Array.from({ length: 6 }, (_, i) => { const t = 0.15 + i * 0.14, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t; return `M${P(x - 1, y - 3.2)}L${P(x + 1, y + 3.2)}`; }).join('')).join('');
  const pennant = 'M94 12q12 -2 22 2q-6 2 -2 5q-10 -3 -20 -1Z';
  const shrouds = 'M92 88L2 146M92 88L14 146M92 88L170 146M92 88L184 146M92 88L-6 128M92 88L206 126M92 14L78 62M92 14L106 62M92 14L206 40M92 14L-6 44';
  const sea = Array.from({ length: 16 }, (_, i) => { const y = 82 + i * 4, x = between(R, -10, 190), w = 3 + i * 0.6; return `M${r1(x)} ${r1(y)}q${r1(w)} -2 ${r1(w * 2)} 0q${r1(w * 0.7)} 1 ${r1(w * 1.6)} -0.6`; }).join('');
  return svg(defs([[0, '#061632'], [0.5, '#245a94'], [0.85, '#7ab8e0'], [1, '#c8e8ff']], '#cfeeff'), [
    rect('url(#sky)'), pool('break', 160, 46, 60, '#bfe8ff', 0.55),
    path(cloud(30, 16, 30) + cloud(116, 8, 26) + cloud(186, 18, 22), '#0e2a52', 'opacity=".85" filter="url(#soft)"'),
    zap(bolt(24, 10, 34, 76, 15021, 6, 6), 0.9, '#8ac8ff', '#f0faff'),
    path('M-6 78Q100 75 206 78V146H-6Z', '#1e5288'), path('M-6 96Q100 90 206 96V146H-6Z', '#123e6c'), path('M-6 120Q100 112 206 120V146H-6Z', '#0a2a50'),
    path('M-6 78Q100 75 206 78', 'none', 'stroke="#bfe8ff" stroke-width=".8" opacity=".6"'),
    stroke(sea, 0.6, '#bfe8ff', 'opacity=".5"'), path('M150 84l3 -2 3 2ZM28 90l2.4 -1.6 2.4 1.6Z', '#0a2242'), path('M150 84h6v0.8h-6ZM153 82v-4l2 2.6Z', '#0a2242'),
    path('M140 100q5 -4 11 -1.6q-4 0 -5 2.4ZM34 106q5 -4 11 -1.4q-4 0 -5 2.2ZM100 128q6 -5 14 -2q-5 0 -6 3Z', '#e4f6ff', 'opacity=".7"'),
    stroke(shrouds, 0.9, '#0b0a0c'), stroke(ladder, 0.6, '#0b0a0c'),
    pool('hero', 96, 50, 40, '#9ad8ff', 0.4),
    g('filter="url(#rim)"', [path(mast + pennant, SIL), path(yard, SIL), solid2(sail), fig(b), path(cowl(b, 1), SIL), path(face(b, 1), SIL), path(glass, SIL), path(nest, SIL)]),
    stroke('M80 68H104M81 76H103M82 84H102', 0.6, '#9ad0f0', 'opacity=".55"'),
    circ(e1[0] + 0.4, e1[1], 1.3, '#f4fbff', 'filter="url(#soft)"'),
    stroke(farBird(140, 92, 0.8) + farBird(152, 98, 0.6) + farBird(48, 96, 0.7), 0.7, '#e4f6ff'),
    path(Array.from({ length: 30 }, () => { const x = between(R, -10, 200), y = between(R, -4, 100); return `M${P(x, y)}l-3 8`; }).join(''), 'none', 'stroke="#bfe0ff" stroke-width=".4" opacity=".35"'),
    motes(R, 26, 0, 80, 200, 140, '#e8f8ff'),
  ]);
}

/** Red Scout: a cloaked scout stands on a jagged crag shading his eyes with one hand, spear planted in the other, looking out over an erupting volcano and rivers of lava. */
export function nscoutr() {
  const R = rng(51503);
  const b = hero(72, 108, 72, { build: 1.0, stance: 1.0, armL: [1.0, 1.0, 1.7, 1.7], armR: [1.1, -0.5, -0.35, -1.45] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const sp = shaft(b.hands.L, -92, 18, b.ground - ly + 1), [tx, ty] = sp.top;
  const tip = `M${P(tx - 2, ty + 2)}L${P(tx, ty - 6)}L${P(tx + 2, ty + 2)}Z`;
  const palm = smooth([[rx - u * 0.2, ry + u * 0.15], [rx + u * 0.5, ry - u * 0.15], [rx + u * 0.9, ry + u * 0.05, 0], [rx + u * 0.3, ry + u * 0.35]]);
  const crag = 'M30 146L40 112L52 106H96L104 114L112 146Z';
  return svg(defs([[0, '#1a0404'], [0.45, '#7a1a0a'], [0.8, '#e0602a'], [1, '#ffb060']], '#ffcf90'), [
    rect('url(#sky)'), path(cloud(60, 18, 40) + cloud(170, 12, 46), '#3a0c08', 'opacity=".8" filter="url(#soft)"'),
    path('M110 104L146 58H166L200 104Z', '#3a120a'), pool('crater', 156, 58, 34, '#ffb040', 0.9), path(flames(R, 6, 146, 166, 62, 12, 26, 3, 7), 'url(#fire)'),
    path('M152 60Q148 80 140 104H146Q152 82 160 62Z', '#ff8a2a', 'opacity=".9"'),
    path('M150 48Q130 20 140 -4H180Q190 14 166 48Z', '#2a0a06', 'opacity=".6" filter="url(#smoke)"'),
    ridge(R, 106, 3, 6, '#2a0c06'), ground(118, '#1e0806'),
    path('M100 124Q140 116 170 124T206 120V128Q170 130 140 126Q120 128 100 128Z', '#ff7020', 'opacity=".85"'), pool('lava', 150, 124, 40, '#ff6020', 0.5),
    specks(R, 30, 110, 30, 200, 100, '#ffb060', 0.3, 1.1),
    pool('hero', 72, 76, 44, '#ff8030', 0.4),
    g('filter="url(#rim)"', [path(crag, SIL), path(streamCloak(b, -1, 2.3, 2.3), SIL), fig(b), path(skirt(b, 1.2, -0.3, 0.6), SIL), path(cowl(b, 1), SIL), path(face(b, 1), SIL), path(palm, SIL), stroke(sp.d, 2), path(tip, SIL)]),
    stroke('M52 106H96', 0.8, '#ff9040', 'opacity=".6"'),
    sparkles(R, 4, 120, 20, 196, 70, '#fff0c0', 1.4),
  ]);
}

/** Green Scout: a hooded pathfinder on a forest trail raises a gloved fist for a hawk landing with wings spread, longbow held low in the other hand, quiver on the back, gold light through the trees. */
export function nscoutg() {
  const R = rng(51504);
  const b = hero(104, 124, 76, { build: 1.0, stance: 0.9, armL: [1.2, -0.5, 1.5, -1.9], armR: [0.3, 1.2, 0.7, 2.4] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const top = [rx + 3, ry - u * 2.8], bot = [rx + 3, ry + u * 2.6];
  const bow = taper([[...top, 0.6], [rx + 0.5, ry - u * 1.4, 1.8], [rx, ry, 2.2], [rx + 0.5, ry + u * 1.4, 1.8], [...bot, 0.6]]);
  const string = `M${P(...top)}L${P(...bot)}`;
  const bx = lx - 1, by = ly - 5;
  const hawkBody = smooth([[bx - 3, by - 2], [bx + 1, by - 5], [bx + 4, by - 2], [bx + 3, by + 4], [bx, by + 7], [bx - 2, by + 4]]);
  const hawkHead = smooth([[bx - 1, by - 6], [bx + 1, by - 9], [bx + 4, by - 8.5], [bx + 6.5, by - 7, 0], [bx + 4, by - 6], [bx + 3, by - 4]]);
  const hawkTail = smooth([[bx - 2, by + 5], [bx - 5, by + 13], [bx + 1, by + 12, 0], [bx + 1, by + 6]]);
  const wings = spreadWing(bx - 2, by - 2, 24, 18, -1, 6) + spreadWing(bx + 3, by - 2, 20, 16, 1, 6);
  const talons = taper([[bx - 1, by + 4, 1.4], [lx - 0.5, ly - 0.8, 0.8]]) + taper([[bx + 1, by + 4, 1.4], [lx + 0.8, ly - 0.8, 0.8]]);
  return svg(defs([[0, '#0a1a0c'], [0.5, '#2a5a24'], [0.85, '#a8b850'], [1, '#e8e09a']], '#f0f4b0'), [
    rect('url(#sky)'), pool('sun', 150, 26, 90, '#fff4b0', 0.65),
    beam(150, -10, 124, 130, 4, 18, '#fff0a0', 0.25), beam(176, -10, 168, 130, 3, 12, '#fff0a0', 0.2), beam(70, -10, 46, 130, 3, 14, '#fff0a0', 0.16),
    tree(R, 26, 102, 80, '#24481c'), tree(R, 178, 100, 84, '#24481c'), pine(146, 100, 46, '#2e5a22'), pine(56, 102, 40, '#2e5a22'),
    ridge(R, 100, 2, 6, '#1e3e16'), ground(112, '#183212'),
    path('M70 146L94 112H118L150 146Z', '#3a5a22', 'opacity=".75"'), path('M-6 124Q40 118 70 124L60 146H-6ZM150 146L140 124Q170 118 206 124V146Z', '#10260c'),
    pool('hero', 104, 80, 46, '#f0f8a0', 0.35),
    g('filter="url(#rim)"', [path(quiver(b, 1), SIL), path(streamCloak(b, 1, 2.2, 2.2), SIL), fig(b), path(skirt(b, 1.4, 0, 0.6), SIL), path(cowl(b, -1), SIL), path(face(b, -1), SIL), path(bow, SIL), solid2(wings), path(hawkTail + hawkBody + hawkHead, SIL), path(talons, SIL)]),
    stroke(string, 0.5, '#f8f4c0', 'opacity=".9"'), circ(bx + 3.2, by - 7.3, 0.6, '#fff04a'),
    motes(R, 40, 0, 10, 200, 120, '#fff8b0'), sparkles(R, 6, 110, 10, 196, 80, '#ffffff', 1.5),
  ]);
}
const solid2 = (d) => d.split(/(?=M)/).filter(Boolean).map((p) => `<path d="${p}" fill="${SIL}"/>`).join('');

/** Multicolor Scout: a pathfinder with a pack studies an unrolled map at a crossroads signpost, green forest on one side of the road and red fire-lit mountains on the other. */
export function nscoutm() {
  const R = rng(51505);
  const b = hero(98, 124, 78, { build: 1.0, stance: 0.9, armL: [0.55, 1.1, 0.45, 1.9], armR: [0.55, 1.1, 0.45, 1.9] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const my0 = ly - u * 1.1, my1 = ly + u * 0.5;
  const map = `M${P(lx - 2, my0)}Q${P((lx + rx) / 2, my0 + 2)} ${P(rx + 2, my0)}L${P(rx + 2, my1)}Q${P((lx + rx) / 2, my1 + 2)} ${P(lx - 2, my1)}Z`;
  const rolls = blobPath(lx - 2, (my0 + my1) / 2, 0) + taper([[lx - 2, my0 - 1, 2.6], [lx - 2, my1 + 1, 2.6]]) + taper([[rx + 2, my0 - 1, 2.6], [rx + 2, my1 + 1, 2.6]]);
  const pack = smooth([[hx - u * 0.9, b.shoulderY], [hx - u * 1.8, b.shoulderY + u * 0.2], [hx - u * 1.9, b.waistY, 0], [hx - u * 1.0, b.waistY + u * 0.2]]) + `M${P(hx - u * 1.9, b.shoulderY - u * 0.4)}h${r1(u * 1.0)}v${r1(u * 0.45)}h${r1(-u * 1.0)}Z`;
  const post = 'M150 124V70h3V124Z';
  const signs = 'M138 74h22l5 3.5-5 3.5h-22ZM166 86h-22l-5 3.5 5 3.5h22ZM140 98h20l4 3-4 3h-20Z';
  const route = `M${P(lx + 1, my1 - 3)}Q${P(lx + 6, my0 + 2)} ${P((lx + rx) / 2, my0 + 6)}T${P(rx - 1, my0 + 3)}`;
  return svg([lin('sky', [[0, '#2a6a2a'], [0.45, '#b8c060'], [0.55, '#e08040'], [1, '#c0401a']], 1, 0), fireGrad(), rimFilter('rim', '#fff0c0', 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4)], [
    rect('url(#sky)'),
    pool('sunG', 30, 50, 70, '#f8f0a0', 0.6), pool('fireglow', 176, 80, 80, '#ff6a20', 0.7),
    tree(R, 20, 104, 64, '#164016'), tree(R, 54, 102, 50, '#1a4a18'), pine(76, 102, 34, '#1e5420'), pine(4, 100, 40, '#1e5420'),
    beam(30, -10, 50, 120, 3, 14, '#fff8b0', 0.25),
    path('M126 102L150 62L166 80L184 50L206 84V102Z', '#3a0c06'), path(flames(R, 6, 140, 206, 100, 8, 18, 3, 6), 'url(#fire)', 'opacity=".9"'), path(flames(R, 4, 178, 190, 54, 6, 12, 2, 4), 'url(#fire)'),
    path('M180 52Q184 36 176 20Q192 30 188 52Z', '#2a0806', 'opacity=".5" filter="url(#smoke)"'),
    path('M-6 104Q40 98 90 102L100 100V146H-6Z', '#10260e'), path('M100 100L120 102Q170 98 206 102V146H100Z', '#24100a'),
    path('M84 146L94 104H108L130 146Z', '#5a4630', 'opacity=".85"'), path('M100 104L206 112V118L104 108Z', '#5a4630', 'opacity=".7"'),
    pool('hero', 98, 84, 46, '#fff0c0', 0.35),
    g('filter="url(#rim)"', [path(pack, SIL), path(skirt(b, 1.6, 0, 0.8), SIL), fig(b), path(cowl(b, 1), SIL), path(face(b, 1), SIL), path(post + signs, SIL)]),
    pool('mapglow', (lx + rx) / 2, (my0 + my1) / 2, 18, '#ffe8b0', 0.5), path(map, '#e8cf98'), path(map, 'none', 'stroke="#0b0a0c" stroke-width=".6"'), path(rolls, SIL), stroke(`M${P(lx + 2, my0 + 4)}h4M${P(rx - 6, my1 - 3)}h3`, 0.5, '#7a5a3a'), path(`M${P(lx + 3, my1 - 2)}l2 -3l2 3ZM${P(rx - 5, my0 + 6)}l1.5 -2.5l1.5 2.5Z`, '#5a7a3a'),
    stroke(route, 0.7, '#a0301a', 'stroke-dasharray="1.4 1.2" opacity=".9"'), circ(rx - 1.5, my0 + 3, 1, '#ff7040'),
    motes(R, 26, 0, 20, 96, 120, '#f8ffb0'), specks(R, 30, 104, 20, 200, 120, '#ffb060', 0.3, 1.1),
  ]);
}

/* ------------------------------------------------------------------ Heroes */

/** White Hero: a caped champion in a winged helm raises a shining sword to the sky, kite shield on his arm, before a sunburst cathedral with gold banners. */
export function nherow() {
  const R = rng(51601);
  const b = hero(100, 126, 86, { build: 1.25, stance: 1.0, armL: [0.8, 1.0, 1.0, 2.0], armR: [0.7, -1.1, 0.5, -2.5] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const S = sword(b.hands.R, -88, 36, 3.4);
  const sx = lx - 1, sy = ly - 1;
  const church = 'M60 104V64L70 54V40L74 28L78 40V54L88 64V104ZM112 104V64L122 54V40L126 28L130 40V54L140 64V104ZM84 104V70H116V104Z';
  const banner = (x, y) => `M${P(x, y)}h8v20l-4 -4.5l-4 4.5Z`;
  return svg(defs([[0, '#5a6a9a'], [0.45, '#e8c080'], [0.8, '#fff0c0'], [1, '#fff8e8']], '#fff4d0'), [
    rect('url(#sky)'), pool('sun', S.tip[0], S.tip[1] + 4, 110, '#fffbe0', 0.85), rays(S.tip[0], S.tip[1], 10, 170, 32, '#fff4c8', 1.4, 0.35),
    path(cloud(24, 40, 30) + cloud(180, 46, 30), '#fff4e0', 'opacity=".6" filter="url(#soft)"'),
    path(church, '#c09a70'), path('M92 104V80Q100 72 108 80V104Z', '#fff0c0', 'opacity=".7"'), circ(100, 74, 0, '#fff'),
    path(banner(34, 70) + banner(158, 70), '#fff4d8'), stroke('M34 70V108M42 70V72M166 70V108', 1, '#7a5a3a'), path('M36 76h4v8h-4ZM160 76h4v8h-4Z', '#d8a040'),
    ground(108, '#b08a58'), path('M-6 116Q100 108 206 116V146H-6Z', '#7a5632'), path('M78 108L66 146H134L122 108Z', '#d8b080', 'opacity=".5"'),
    pool('hero', 100, 84, 50, '#fff4d0', 0.4),
    g('filter="url(#rim)"', [path(cape(b, -1, 1.2, 0.4), SIL), fig(b), path(skirt(b, 1.3, 0, 0.6), SIL), path(pauldrons(b, 0.6), SIL), path(plume(b, 1), SIL), path(capHelm(b, 1), SIL), swordHilt(S), path(kite(sx, sy, u * 2.4, u * 3.4), SIL)]),
    swordGlow(S, '#fff4c8', '#fffbea', '#d8b060'),
    stroke(`M${P(sx, sy - u * 1.4)}V${r1(sy + u * 1.7)}M${P(sx - u * 0.9, sy - u * 0.5)}H${r1(sx + u * 0.9)}`, 1.1, '#ffd070'),
    motes(R, 40, 0, 10, 200, 110, '#fff8d8'), sparkles(R, 8, 20, 10, 180, 70, '#ffffff', 1.7),
  ]);
}

/** Blue Hero: a caped hero stands tall on a sea cliff in a storm, both hands resting on the pommel of a broad shining great sword planted point-down before him, cape and hair whipping in the wind as lightning strikes the sea. */
export function nherou() {
  const R = rng(51602);
  const b = hero(92, 114, 84, { build: 1.25, stance: 1.25, armL: [0.45, 1.05, -0.8, 1.4], armR: [0.45, 1.05, -0.8, 1.4] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const cx = hx, hy0 = (ly + ry) / 2, top = hy0 - 5.6, gy = hy0 + 6, tipY = b.ground - 0.5;
  const bladeD = `M${P(cx - 5.4, gy)}H${r1(cx + 5.4)}L${P(cx + 4.6, tipY - 11)}L${P(cx, tipY)}L${P(cx - 4.6, tipY - 11)}Z`;
  const guardD = `M${P(cx - 14, gy - 2.2)}Q${P(cx, gy + 0.2)} ${P(cx + 14, gy - 2.2)}L${P(cx + 14.6, gy + 0.8)}Q${P(cx, gy + 3)} ${P(cx - 14.6, gy + 0.8)}Z`;
  const pommelD = blobPath(cx, top - 1.6, 2.6);
  const hands = blobPath(cx - 0.6, hy0 - 1.6, 3.4) + blobPath(cx + 0.6, hy0 + 2.4, 3.4);
  const wind = smooth([[hx + u * 0.8, b.shoulderY - u * 0.1], [hx + u * 2.4, b.shoulderY + u * 0.2], [hx + u * 4.6, b.shoulderY + u * 0.4, 0], [hx + u * 3.8, b.shoulderY + u * 1.1], [hx + u * 5.0, b.shoulderY + u * 1.8, 0], [hx + u * 3.6, b.shoulderY + u * 2.3], [hx + u * 4.4, b.waistY + u * 0.8, 0], [hx + u * 2.4, b.hipY + u * 0.6], [hx + u * 2.8, b.hipY + u * 1.6, 0], [hx + u * 1.2, b.hipY + u * 0.4], [hx + u * 0.7, b.waistY]]);
  const cliff = 'M-6 114H128Q134 120 132 128L138 146H-6Z';
  const sea = Array.from({ length: 8 }, (_, i) => { const y = 104 + i * 5, x = between(R, 120, 196); return `M${r1(x)} ${r1(y)}q6 -3 12 0q5 2 10 -1`; }).join('');
  return svg(defs([[0, '#04101e'], [0.5, '#164a7a'], [1, '#4a9ac8']], '#bfeaff'), [
    rect('url(#sky)'), path(cloud(40, 18, 50) + cloud(150, 12, 56) + cloud(100, 30, 36), '#0a2038', 'opacity=".85" filter="url(#soft)"'),
    pool('flash', 164, 40, 60, '#bfe8ff', 0.6), zap(bolt(160, 10, 176, 98, 16021, 7, 8), 1.5, '#8ad0ff', '#f4fbff'),
    path('M120 96Q160 90 206 94V146H120Z', '#103a66'), stroke(sea, 0.9, '#bfe8ff', 'opacity=".6"'),
    path('M136 110q8 -8 20 -3q-6 0 -9 5ZM170 120q8 -7 18 -2q-6 0 -8 4Z', '#e8f8ff', 'opacity=".8"'),
    path(cliff, '#0e2236'), path('M-6 114H128Q100 118 70 116Q30 120 -6 118Z', '#2a5a80'),
    path(Array.from({ length: 40 }, () => { const x = between(R, -10, 200), y = between(R, -4, 120); return `M${P(x, y)}l-3 9`; }).join(''), 'none', 'stroke="#bfe0ff" stroke-width=".4" opacity=".45"'),
    pool('hero', 92, 76, 48, '#8ad0ff', 0.4),
    g('filter="url(#rim)"', [path(wind, SIL), fig(b), path(skirt(b, 1.2, 0.3, 0.6), SIL), path(pauldrons(b, 0.55), SIL), path(locks(b, 1, 1), SIL)]),
    path(bladeD, '#9ad8ff', 'filter="url(#glow)" opacity=".7"'), path(bladeD, '#e8f6ff'), stroke(`M${P(cx, gy + 2)}V${r1(tipY - 8)}`, 1, '#7ab8e0'), path(bladeD, 'none', 'stroke="#0b0a0c" stroke-width=".5"'),
    stroke(`M${P(cx, top)}V${r1(gy)}`, 3.2, '#1a2a3a'), path(guardD, '#c8dcea', 'stroke="#0b0a0c" stroke-width=".6"'), path(pommelD, '#c8dcea', 'stroke="#0b0a0c" stroke-width=".6"'),
    path(hands, SIL, 'stroke="#bfeaff" stroke-width="1.2"'), path(hands, SIL),

    motes(R, 30, 100, 80, 200, 140, '#e8f8ff'),
  ]);
}

/** Red Hero: a champion braces behind a round shield against a roaring jet of dragon fire, sword drawn back to strike, cape flaring, a ruined burning keep behind. */
export function nheror() {
  const R = rng(51603);
  const b = hero(120, 124, 80, { build: 1.3, stance: 1.6, armL: [1.0, 0.1, 1.6, -0.6], armR: [1.0, 0.7, 1.9, 0.3] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const sx = lx - 2, sy = ly, sr = u * 2.0;
  const S = sword(b.hands.R, -40, 30, 3.2);
  const jet = `M-6 ${r1(sy - 10)}Q40 ${r1(sy - 14)} ${r1(sx - sr * 0.8)} ${r1(sy - sr * 1.1)}Q${r1(sx - sr * 1.3)} ${r1(sy)} ${r1(sx - sr * 0.8)} ${r1(sy + sr * 1.1)}Q40 ${r1(sy + 14)} -6 ${r1(sy + 12)}Z`;
  const splash = Array.from({ length: 9 }, (_, i) => { const a = (-150 + i * 37.5) * D2R, x0 = sx + Math.cos(a) * sr * 0.95, y0 = sy + Math.sin(a) * sr * 0.95; const L = between(R, 7, 14); return taper([[x0 - 2, y0, 3.2], [x0 + Math.cos(a) * L * 0.5 - 2, y0 + Math.sin(a) * L * 0.5 - 1, 2], [x0 + Math.cos(a) * L - 4, y0 + Math.sin(a) * L - 2, 0.3]]); }).filter((_, i) => i !== 4).join('');
  const keep = 'M140 108V60h10v-6h5v6h6v-6h5v6h8V108ZM150 60V44h16V60Z';
  return svg(defs([[0, '#1a0604'], [0.5, '#6a1a0a'], [0.85, '#d0501a'], [1, '#ffa050']], '#ffd8a0'), [
    rect('url(#sky)'), path(cloud(50, 18, 40) + cloud(170, 14, 44), '#3a0c08', 'opacity=".8" filter="url(#soft)"'),
    path(keep, '#3a140a'), path('M156 72h4v8h-4ZM144 82h4v8h-4Z', '#ffb040'), path(flames(R, 5, 142, 176, 62, 8, 18, 3, 6), 'url(#fire)', 'opacity=".9"'),
    path('M150 40Q140 16 156 -4H186Q186 20 168 40Z', '#2a0a06', 'opacity=".6" filter="url(#smoke)"'),
    ridge(R, 106, 3, 6, '#2a0c06'), ground(114, '#200a06'), path('M-6 122Q100 114 206 122V146H-6Z', '#140604'),
    pool('blast', sx - 10, sy, 60, '#ff8a20', 0.8),
    g('filter="url(#rim)"', [path(cape(b, 1, 1.8, 0.7), SIL), fig(b), path(skirt(b, 1.3, 0.2, 0.7), SIL), path(pauldrons(b, 0.6), SIL), path(plume(b, -1), SIL), path(capHelm(b, -1), SIL), swordHilt(S), path(blobPath(sx, sy, sr), SIL)]),
    swordGlow(S, '#ffb060', '#fff0c8', '#ff7030'),
    path(jet, 'url(#fire)', 'opacity=".95"'), path(`M-6 ${r1(sy - 3)}Q40 ${r1(sy - 5)} ${r1(sx - sr * 1.1)} ${r1(sy)}Q40 ${r1(sy + 5)} -6 ${r1(sy + 3)}Z`, '#fff6c4', 'opacity=".9"'),
    path(splash, 'url(#fire)'), circ(sx - sr * 1.05, sy, 5, '#fff6d0', 'filter="url(#soft)"'),
    circ(sx, sy, sr * 0.8, 'none', 'stroke="#ff9040" stroke-width=".8" opacity=".8"'),
    specks(R, 60, 0, 10, 200, 120, '#ffb060', 0.3, 1.2),
  ]);
}

/** Green Hero: a long-haired hero charges through a sunlit forest glade, sword thrust forward and round shield up, cape streaming behind. */
export function nherog() {
  const R = rng(51604);
  const b = hero(96, 124, 80, { build: 1.2, stance: 1.9, armL: [1.0, 0.9, 1.7, 0.5], armR: [1.3, -0.2, 2.6, -0.4] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const S = sword(b.hands.R, -14, 30, 3.2);
  const sx = lx - 1, sy = ly - 1, sr = u * 1.5;
  return svg(defs([[0, '#061a0c'], [0.45, '#1e5a2a'], [0.8, '#8ab84a'], [1, '#e0e890']], '#eaf8b0'), [
    rect('url(#sky)'), pool('sun', 160, 30, 90, '#fff8b0', 0.65),
    beam(160, -10, 140, 130, 4, 20, '#f8f8b0', 0.25), beam(120, -10, 90, 130, 3, 14, '#f8f8b0', 0.18),
    tree(R, 22, 104, 86, '#1a4a20'), tree(R, 184, 102, 80, '#1a4a20'), tree(R, 60, 100, 50, '#2a6a2a'), pine(144, 102, 44, '#2a6a2a'),
    ridge(R, 102, 2, 6, '#123a16'), ground(114, '#163a14'), path('M-6 122Q60 114 120 118Q170 120 206 126V146H-6Z', '#0c2a10'),
    path(Array.from({ length: 30 }, () => { const x = between(R, -4, 204), y = between(R, 116, 140); return `M${P(x, y)}q1 -4 0 -${r1(between(R, 4, 8))}`; }).join(''), 'none', 'stroke="#d8f080" stroke-width=".6" opacity=".55"'),
    pool('hero', 100, 82, 48, '#d8f080', 0.38),
    g('filter="url(#rim)"', [path(cape(b, -1, 1.5, 1.6), SIL), fig(b), path(skirt(b, 1.2, -0.3, 0.7), SIL), path(pauldrons(b, 0.5), SIL), path(locks(b, -1, 1), SIL), path(face(b, 1), SIL), swordHilt(S), path(blobPath(sx, sy, sr), SIL)]),
    swordGlow(S, '#f0ffb0', '#fcffe8', '#8ab84a'),
    circ(sx, sy, sr * 0.75, 'none', 'stroke="#d8f080" stroke-width=".8" opacity=".85"'), path(`M${P(sx, sy - 3)}q3 3 0 6q-3 -3 0 -6Z`, '#d8f080'),
    motes(R, 50, 0, 0, 200, 120, '#f8ffb0'), sparkles(R, 6, 110, 10, 196, 80, '#ffffff', 1.4),
  ]);
}

/** Multicolor Hero: a caped hero on a galloping warhorse lifts a gleaming sword high, the sky split between golden sunrise on one side and a blue lightning storm on the other. */
export function nherom() {
  const R = rng(51605);
  const h = horseRider(96, 122, 0.95, { rider: true, lean: 0.3, arm: [4, -8, 6, -17] });
  const [hx, hy] = h.hand, [rx, ry] = h.head;
  const S = sword(h.hand, -78, 30, 3.2);
  const capeD = smooth([[rx - 1, ry + 3], [rx - 10, ry + 2], [rx - 24, ry - 2, 0], [rx - 18, ry + 5], [rx - 28, ry + 8, 0], [rx - 16, ry + 12], [rx - 22, ry + 18, 0], [rx - 6, ry + 15], [rx, ry + 12]]);
  return svg([lin('sky', [[0, '#14244a'], [1, '#4a7ab0']]), lin('gold', [[0, '#d0702a'], [0.5, '#f4c070'], [1, '#fff0c8']]), `<linearGradient id="split" x1="0" y1="0" x2="1" y2="0.25"><stop offset=".42" stop-color="#fff" stop-opacity="1"/><stop offset=".58" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="half"><rect x="-2" y="-2" width="204" height="144" fill="url(#split)"/></mask>`, fireGrad(), rimFilter('rim', '#f4f0e0', 0, -1), blur('soft', 1.4), blur('glow', 2.4)], [
    rect('url(#sky)'),
    path(cloud(150, 26, 30) + cloud(186, 56, 22) + cloud(120, 12, 22), '#1a3460', 'opacity=".9" filter="url(#soft)"'),
    zap(bolt(178, 4, 160, 90, 16051, 7, 7), 1.2, '#7ac0ff', '#f0faff'),
    g('mask="url(#half)"', [rect('url(#gold)'), pool('sun', 30, 100, 70, '#fff6d0', 0.95), rays(30, 100, 18, 140, 24, '#fff6d8', 1.4, 0.4)]),
    ridge(R, 108, 5, 7, '#2a2a3a', 'opacity=".9"'), ground(120, '#1e1a24'), path('M-6 126Q100 118 206 126V146H-6Z', '#14121a'),
    pool('blade', S.tip[0], S.tip[1] + 10, 30, '#fff6d8', 0.6),
    g('filter="url(#rim)"', [path(capeD, SIL), h.svg, swordHilt(S)]), h.detail,
    swordGlow(S, '#fff4c8', '#fffbea', '#7ac0ff'),
    sparkles(R, 8, 0, 20, 90, 110, '#fff8e0', 2.2), specks(R, 20, 110, 0, 200, 120, '#cfeaff', 0.3, 0.9, 0.7),
  ]);
}
