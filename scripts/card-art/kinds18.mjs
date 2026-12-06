// Creature kinds, part 18: Faeries, Assassins, Avatars and Berserkers, one clear rim-lit figure each.
import { svg, lin, blur, rect, path, g, circ, ridge, peaks, specks, smooth, rimFilter, rng, between, r1, moon, pine, blobPath, solid, sparkle } from './kit.mjs';
import { taper } from './anatomy.mjs';
import { cloud } from './pairs1.mjs';
import { blade, fireGrad, flames } from './pairs2.mjs';
import { SIL, pool, fig, stroke, beam, rays, sparkles, bolt, zap } from './spellkit.mjs';
import { hero, shaft, cape } from './pw5.mjs';

const defs = (stops, rim, extra = []) => [lin('sky', stops), fireGrad(), rimFilter('rim', rim, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), ...extra];
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
const P = (x, y) => `${r1(x)} ${r1(y)}`;

/* ------------------------------------------------------------------ shared parts */

/** A pointed hood hugging the head, its peak falling back and its opening toward the face. */
const cowl = (b, d = 1) => { const u = b.unit, [hx, hy] = b.head; return smooth([[hx - d * u * 0.5, hy + u * 0.95], [hx - d * u * 0.95, hy + u * 0.1], [hx - d * u * 1.0, hy - u * 0.45], [hx - d * u * 1.3, hy - u * 0.7, 0], [hx - d * u * 0.6, hy - u * 1.12], [hx - d * u * 0.05, hy - u * 1.05], [hx + d * u * 0.5, hy - u * 0.7], [hx + d * u * 0.72, hy + u * 0.05, 0], [hx + d * u * 0.2, hy - u * 0.2, 0], [hx + d * u * 0.05, hy + u * 0.4], [hx + d * u * 0.4, hy + u * 0.85]]); };
/** A nose and chin on the side of the head the figure faces. */
const face = (b, d = 1) => { const u = b.unit, [hx, hy] = b.head; return `M${P(hx + d * u * 0.28, hy - u * 0.3)}L${P(hx + d * u * 0.56, hy + u * 0.06)}L${P(hx + d * u * 0.34, hy + u * 0.14)}L${P(hx + d * u * 0.4, hy + u * 0.3)}L${P(hx + d * u * 0.22, hy + u * 0.5)}Z`; };
/** A tunic skirt from the waist to the knees. */
const skirt = (b, len = 1.4, sweep = 0, flare = 0.8) => { const u = b.unit, x = b.head[0], w = b.waistY - u * 0.1, k = b.hipY + u * len; return smooth([[x - u * 0.72, w], [x - u * (0.95 + 0.25 * flare) + sweep * u * 0.6, b.hipY + u * 0.6], [x - u * (1.05 + 0.5 * flare) + sweep * u * 1.5, k, 0], [x + sweep * u * 1.2, k + u * 0.15, 0], [x + u * (1.05 + 0.5 * flare) + sweep * u * 1.5, k, 0], [x + u * (0.95 + 0.25 * flare) + sweep * u * 0.6, b.hipY + u * 0.6], [x + u * 0.72, w]]); };
/** An axe head on the top end of a haft. */
const axeHead = (top, c, s, size, d = 1) => { const nx = -s * d, ny = c * d, A = (t, o) => P(top[0] - c * t + nx * o, top[1] - s * t + ny * o); return `M${A(1, 0)}L${A(0, size * 1.1)}Q${A(-size * 0.55, size * 1.25)} ${A(-size * 0.95, size * 0.95)}Q${A(-size * 0.5, size * 0.6)} ${A(-size * 0.65, 0)}L${A(-size * 0.3, -size * 0.35)}L${A(0, 0)}Z`; };
/** A leafy tree with a branching trunk and a ragged canopy. */
const tree = (R, x, y, h) => { const t = h * 0.06; let d = `M${P(x - t, y)}L${P(x - t * 0.6, y - h * 0.5)}L${P(x - h * 0.2, y - h * 0.72)}L${P(x - h * 0.17, y - h * 0.75)}L${P(x, y - h * 0.58)}L${P(x + h * 0.16, y - h * 0.8)}L${P(x + h * 0.19, y - h * 0.77)}L${P(x + t * 0.6, y - h * 0.5)}L${P(x + t, y)}Z`; for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; d += blobPath(x + Math.cos(a) * h * 0.24, y - h * 0.78 + Math.sin(a) * h * 0.15, h * between(R, 0.1, 0.15)); } return d + blobPath(x, y - h * 0.82, h * 0.18); };
/** A row of small houses with pointed roofs. */
const town = (R, x0, x1, y, hMin = 4, hMax = 8) => { let d = '', x = x0; while (x < x1) { const w = between(R, hMin, hMax), h = between(R, hMin * 0.8, hMax); d += `M${P(x, y)}V${r1(y - h)}L${P(x + w / 2, y - h - w * 0.5)}L${P(x + w, y - h)}V${r1(y)}Z`; x += w + between(R, -0.5, 1); } return d; };
/** Lit windows scattered over a band. */
const windows = (R, n, x0, x1, y0, y1, s = 0.9) => Array.from({ length: n }, () => `M${P(between(R, x0, x1), between(R, y0, y1))}h${s}v${r1(s * 1.3)}h${-s}Z`).join('');
/** A small cathedral: nave, two towers and a tall central spire. */
const cathedral = (x, y, s) => `M${P(x - 9 * s, y)}V${r1(y - 7 * s)}L${P(x - 4 * s, y - 10 * s)}H${r1(x + 4 * s)}L${P(x + 9 * s, y - 7 * s)}V${r1(y)}Z` + `M${P(x - 9 * s, y)}V${r1(y - 12 * s)}L${P(x - 7.5 * s, y - 17 * s)}L${P(x - 6 * s, y - 12 * s)}V${r1(y)}ZM${P(x + 6 * s, y)}V${r1(y - 12 * s)}L${P(x + 7.5 * s, y - 17 * s)}L${P(x + 9 * s, y - 12 * s)}V${r1(y)}Z` + `M${P(x - 2 * s, y - 9 * s)}V${r1(y - 15 * s)}L${P(x, y - 24 * s)}L${P(x + 2 * s, y - 15 * s)}V${r1(y - 9 * s)}Z`;
/** A tiny sailing ship. */
const ship = (x, y, s, d = 1) => `M${P(x - 7 * s, y - 2 * s)}H${r1(x + 7 * s)}L${P(x + 5 * s, y + 1 * s)}H${r1(x - 5 * s)}Z` + `M${P(x - 0.3 * s, y - 2 * s)}V${r1(y - 13 * s)}h${r1(0.6 * s)}V${r1(y - 2 * s)}Z` + `M${P(x + 0.4 * s * d, y - 12 * s)}Q${P(x + 5 * s * d, y - 8 * s)} ${P(x + 0.4 * s * d, y - 3.5 * s)}Z`;
/** Pointed elf-like ears on both sides of a frontal head. */
const ears = (b, k = 1) => { const u = b.unit, [hx, hy] = b.head; return [-1, 1].map((d) => `M${P(hx + d * u * 0.62, hy - u * 0.15)}L${P(hx + d * u * (0.95 + 0.4 * k), hy - u * (0.45 + 0.45 * k))}L${P(hx + d * u * 0.66, hy + u * 0.22)}Z`).join(''); };
/** Flowing hair streaming from the head toward dir. */
const flowHair = (b, d = 1, len = 1.6, lift = 0.3) => { const u = b.unit, [hx, hy] = b.head; return smooth([[hx - u * 0.62, hy + u * 0.1], [hx - u * 0.58, hy - u * 0.7], [hx, hy - u * 1.08], [hx + u * 0.58, hy - u * 0.7], [hx + d * u * 0.9, hy - u * 0.2], [hx + d * u * (0.9 + len * 0.6), hy - u * lift + u * 0.2], [hx + d * u * (0.9 + len), hy - u * lift + u * 0.9, 0], [hx + d * u * (0.6 + len * 0.5), hy + u * 0.8], [hx + d * u * 0.55, hy + u * 0.6]]); };

/** Four long dragonfly wings rooted at (x, y), drawn translucent with a vein down each. */
const dragonWings = (x, y, L, fill, vein, tilt = 0) => {
  let e = '', v = '';
  [[-26, 1], [12, 0.84]].forEach(([a, k]) => [-1, 1].forEach((d) => {
    const ang = d > 0 ? a + tilt : 180 - a + tilt, rad = (ang * Math.PI) / 180, len = L * k;
    const cx = x + Math.cos(rad) * len * 0.52, cy = y + Math.sin(rad) * len * 0.52;
    e += `<ellipse cx="${r1(cx)}" cy="${r1(cy)}" rx="${r1(len * 0.52)}" ry="${r1(len * 0.14)}" transform="rotate(${r1(ang)} ${r1(cx)} ${r1(cy)})"/>`;
    v += `M${P(x, y)}L${P(x + Math.cos(rad) * len, y + Math.sin(rad) * len)}`;
  }));
  return `<g fill="${fill}" opacity=".45" filter="url(#soft)">${e}</g><g fill="${fill}" opacity=".42" stroke="#ffffff" stroke-width=".5" stroke-opacity=".8">${e}</g>` + stroke(v, 0.45, vein, 'opacity=".8"');
};
/** One butterfly or moth wing (upper and lower lobes) rooted at (x, y) toward d. */
const lobeWing = (x, y, s, d, ragged = 0) => {
  const up = [[x, y], [x + d * s * 0.3, y - s * 0.8], [x + d * s * 0.95, y - s * 1.12], [x + d * s * 1.2, y - s * 0.75], [x + d * s * (1.05 - ragged * 0.2), y - s * 0.3, ragged ? 0 : 1], [x + d * s * (0.85 + ragged * 0.15), y - s * 0.18], [x + d * s * 0.55, y + s * 0.02]];
  const lo = [[x, y + s * 0.06], [x + d * s * 0.75, y + s * 0.12], [x + d * s * 0.85, y + s * 0.55], [x + d * s * (0.55 + ragged * 0.1), y + s * 0.6, ragged ? 0 : 1], [x + d * s * 0.45, y + s * 0.95, ragged ? 0 : 1], [x + d * s * 0.18, y + s * 0.6]];
  return smooth(up) + smooth(lo);
};

/** Running legs: the front leg reaching forward to a planted foot, the back leg kicking up behind. */
const runLegs = (b, d, gy) => {
  const u = b.unit, x = b.head[0], hy = b.hipY, w = u * 0.55;
  const fk = [x + d * u * 1.5, hy + u * 1.2], fa = [x + d * u * 1.25, gy - u * 0.3];
  const bk = [x - d * u * 0.55, hy + u * 1.65], ba = [x - d * u * 2.2, hy + u * 2.35];
  return taper([[x + d * u * 0.25, hy, w * 1.35], [fk[0], fk[1], w], [fa[0], fa[1], w * 0.72]]) + smooth([[fa[0] - d * u * 0.35, gy - u * 0.5], [fa[0] + d * u * 0.35, gy - u * 0.5], [fa[0] + d * u * 1.0, gy - u * 0.1], [fa[0] + d * u * 0.95, gy, 0], [fa[0] - d * u * 0.45, gy, 0]]) +
    taper([[x - d * u * 0.25, hy, w * 1.35], [bk[0], bk[1], w], [ba[0], ba[1], w * 0.72]]) + taper([[ba[0], ba[1] - u * 0.1, w * 0.85], [ba[0] - d * u * 0.25, ba[1] + u * 0.55, w * 0.7], [ba[0] - d * u * 0.05, ba[1] + u * 0.95, w * 0.3]]);
};
/** Lunging legs: the front knee bent forward over its foot, the back leg straight out behind. */
const lungeLegs = (b, d, gy) => {
  const u = b.unit, x = b.head[0], hy = b.hipY, w = u * 0.55;
  const fk = [x + d * u * 1.7, hy + u * 1.0], fa = [x + d * u * 1.9, gy - u * 0.3], ba = [x - d * u * 2.6, gy - u * 0.3];
  const foot = (fx, s) => smooth([[fx - s * u * 0.35, gy - u * 0.5], [fx + s * u * 0.35, gy - u * 0.5], [fx + s * u * 1.0, gy - u * 0.1], [fx + s * u * 0.95, gy, 0], [fx - s * u * 0.45, gy, 0]]);
  return taper([[x + d * u * 0.25, hy, w * 1.35], [fk[0], fk[1], w], [fa[0], fa[1], w * 0.72]]) + foot(fa[0], d) + taper([[x - d * u * 0.25, hy, w * 1.35], [x - d * u * 1.4, hy + u * 1.5, w * 0.95], [ba[0], ba[1], w * 0.72]]) + foot(ba[0], d);
};
/** Leaping legs: both knees tucked up under the body in mid-air. */
const leapLegs = (b, d) => {
  const u = b.unit, x = b.head[0], hy = b.hipY, w = u * 0.55;
  const fk = [x + d * u * 1.6, hy + u * 0.5], fa = [x + d * u * 1.3, hy + u * 2.1];
  const bk = [x - d * u * 0.3, hy + u * 1.7], ba = [x - d * u * 2.0, hy + u * 1.5];
  return taper([[x + d * u * 0.25, hy, w * 1.35], [fk[0], fk[1], w], [fa[0], fa[1], w * 0.72]]) + taper([[fa[0], fa[1], w * 0.8], [fa[0] + d * u * 0.9, fa[1] + u * 0.3, w * 0.5]]) +
    taper([[x - d * u * 0.25, hy, w * 1.35], [bk[0], bk[1], w], [ba[0], ba[1], w * 0.72]]) + taper([[ba[0], ba[1], w * 0.8], [ba[0] - d * u * 0.4, ba[1] + u * 0.7, w * 0.5]]);
};
/** A head in profile with the jaw dropped open in a howl, facing d (a unit head for biped's head option). */
const howlHead = (d = 1) => smooth([[-0.82, -0.2], [-0.62, -0.9], [0, -1.06], [0.62, -0.86], [0.86, -0.38], [1.18, -0.02, 0], [0.82, 0.14, 0], [0.42, 0.3, 0], [0.98, 0.78, 0], [0.5, 1.02], [-0.3, 0.92], [-0.74, 0.42]].map(([x, y, t]) => (t === undefined ? [x * d, y] : [x * d, y, t])));
/** Wild hair: ragged locks streaming back and up from the head, away from d. */
const wildHair = (b, d = 1, R, n = 7, k = 1) => { const u = b.unit, [hx, hy] = b.head; let s = smooth([[hx - d * u * 0.85, hy + u * 0.3], [hx - d * u * 0.8, hy - u * 0.75], [hx, hy - u * 1.12], [hx + d * u * 0.6, hy - u * 0.95], [hx + d * u * 0.4, hy - u * 0.5], [hx - d * u * 0.3, hy + u * 0.1]]); for (let i = 0; i < n; i++) { const a = (-0.55 + (i / (n - 1)) * 1.05) * Math.PI, len = u * between(R, 1.1, 1.9) * k, ax = -d * Math.cos(a + Math.PI / 2) * -1, c = Math.cos(a), sn = Math.sin(a); const bx = hx - d * u * 0.3, by = hy - u * 0.4; const tx = bx - d * Math.abs(sn) * len - d * u * 0.3, ty = by - c * len * 0.85; s += taper([[bx, by, u * 0.5], [(bx + tx) / 2 - d * u * 0.1, (by + ty) / 2 - u * 0.2, u * 0.32], [tx, ty, u * 0.06]]); void ax; } return s; };
/** Upper body of a biped, cut off at the hips, leaning by deg around the hip; extra parts lean with it. */
const leanUpper = (b, id, deg, parts = []) => `<clipPath id="${id}"><rect x="-10" y="-10" width="220" height="${r1(b.hipY + b.unit * 0.3 + 10)}"/></clipPath><g transform="rotate(${deg} ${r1(b.head[0])} ${r1(b.hipY)})"><g clip-path="url(#${id})">${fig(b)}</g>${parts.join('')}</g>`;
/** Rotates point p by deg around center c (SVG orientation). */
const rot = (p, c, deg) => { const a = (deg * Math.PI) / 180, dx = p[0] - c[0], dy = p[1] - c[1]; return [c[0] + dx * Math.cos(a) - dy * Math.sin(a), c[1] + dx * Math.sin(a) + dy * Math.cos(a)]; };
/** A torn cloak streaming back from the shoulders, away from d. */
const streamCloak = (b, d, len = 3.4, drop = 1.2) => { const u = b.unit, x = b.head[0], s = b.shoulderY; return smooth([[x - d * u * 0.2, s - u * 0.1], [x - d * u * 1.6, s + u * 0.1], [x - d * u * (1.2 + len * 0.6), s + u * drop * 0.6], [x - d * u * (1.2 + len), s + u * drop * 0.9, 0], [x - d * u * (0.9 + len * 0.85), s + u * drop * 1.5, 0], [x - d * u * (0.9 + len * 0.7), s + u * drop * 1.3, 0], [x - d * u * (0.8 + len * 0.55), s + u * drop * 2.0, 0], [x - d * u * 1.0, s + u * 2.4], [x - d * u * 0.3, s + u * 1.6]]); };
/** A curved sabre from (x, y) along deg degrees. */
const sabre = (x, y, deg, len, w) => { const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), nx = -s, ny = c, Q = (t, o) => P(x + c * t + nx * o, y + s * t + ny * o); return `M${Q(0, -w * 0.5)}Q${Q(len * 0.6, -w * 0.9)} ${Q(len, -len * 0.18)}Q${Q(len * 0.65, w * 0.4)} ${Q(0, w * 0.5)}Z`; };
/** A toadstool: a stem and a domed cap, base at (x, y). */
const toadstool = (x, y, h, w, lean = 0) => taper([[x, y, w * 0.26], [x + lean * 0.5, y - h * 0.45, w * 0.18], [x + lean, y - h * 0.8, w * 0.2]]) + `M${P(x + lean - w / 2, y - h * 0.8)}Q${P(x + lean - w * 0.47, y - h * 1.18)} ${P(x + lean, y - h * 1.2)}Q${P(x + lean + w * 0.47, y - h * 1.18)} ${P(x + lean + w / 2, y - h * 0.8)}Q${P(x + lean, y - h * 0.9)} ${P(x + lean - w / 2, y - h * 0.8)}Z`;
/** A glowing gill line under a toadstool cap. */
const gills = (x, y, h, w, lean = 0) => `M${P(x + lean - w * 0.46, y - h * 0.81)}Q${P(x + lean, y - h * 0.9)} ${P(x + lean + w * 0.46, y - h * 0.81)}`;
/** Long clawed fingers fanning from a hand toward d. */
const clawHand = (h, d, u, up = 0) => [-1.2, -0.4, 0.4, 1.2].map((k) => taper([[h[0], h[1], u * 0.22], [h[0] + d * u * 0.7, h[1] + k * u * 0.32 - up * u * 0.2, u * 0.13], [h[0] + d * u * 1.25, h[1] + k * u * 0.55 + u * 0.25 - up * u * 0.5, u * 0.03]])).join('');
/** A small leaf shape at (x, y) pointing at angle a. */
const leaf = (x, y, L, a, w = 0.35) => { const c = Math.cos(a), s = Math.sin(a), nx = -s, ny = c, Q = (t, o) => P(x + c * L * t + nx * L * o, y + s * L * t + ny * L * o); return `M${Q(0, 0)}Q${Q(0.4, w)} ${Q(1, 0)}Q${Q(0.4, -w)} ${Q(0, 0)}Z`; };
/** Tiny flying birds as little Vs. */
const birds = (R, n, x0, y0, x1, y1, s = 1.6) => Array.from({ length: n }, () => { const x = between(R, x0, x1), y = between(R, y0, y1), k = s * between(R, 0.7, 1.2); return `M${P(x - k, y - k * 0.5)}Q${P(x - k * 0.4, y - k * 0.7)} ${P(x, y)}Q${P(x + k * 0.4, y - k * 0.7)} ${P(x + k, y - k * 0.5)}`; }).join('');

/* ------------------------------------------------------------------ Faeries */

/** Blue Faerie: a tiny faerie with four glassy dragonfly wings hovers before an enormous full moon over a misty lake, raising a star-tipped wand that trails sparkles, tall reeds and cattails framing her. */
export function nfaerieu() {
  const R = rng(51801);
  const b = hero(100, 92, 30, { build: 0.78, stance: 0.18, armL: [1.0, -0.6, 1.4, -1.9], armR: [1.0, 0.5, 1.8, 0.4] });
  const u = b.unit, [lx, ly] = b.hands.L;
  const wtip = [lx - 3, ly - 6];
  const reed = (x, h, bend, cat) => taper([[x, 112, 1.6], [x + bend * 0.5, 112 - h * 0.6, 1.1], [x + bend, 112 - h, 0.5]]) + (cat ? taper([[x + bend * 0.92, 112 - h * 0.92, 1.8], [x + bend * 0.98, 112 - h * 0.78, 2.2], [x + bend * 0.88, 112 - h * 0.66, 1.6]]) : '');
  const reeds = reed(8, 70, 6, 1) + reed(16, 56, -4, 0) + reed(24, 80, 10, 1) + reed(32, 46, 2, 0) + reed(176, 64, -8, 1) + reed(186, 82, -4, 1) + reed(194, 50, 6, 0) + reed(168, 44, -2, 0);
  const pad = (x, y, r) => `M${P(x - r, y)}A${r1(r)} ${r1(r * 0.26)} 0 1 0 ${P(x + r, y)}A${r1(r)} ${r1(r * 0.26)} 0 1 0 ${P(x - r, y)}Z`;
  return svg(defs([[0, '#030a22'], [0.5, '#0e3260'], [0.8, '#2a6a9a'], [1, '#5a9ab8']], '#d4f2ff'), [
    rect('url(#sky)'), specks(R, 50, 0, 0, 200, 70, '#e8f4ff', 0.2, 0.7, 0.8),
    moon(100, 58, 36, '#eef7ff', 2.2), circ(88, 50, 6, '#d8e8f4', 'opacity=".5"'), circ(112, 70, 4, '#d8e8f4', 'opacity=".45"'), circ(110, 44, 3, '#d8e8f4', 'opacity=".4"'),
    path(cloud(40, 80, 26) + cloud(166, 76, 30), '#a8c8e0', 'opacity=".35" filter="url(#smoke)"'),
    ridge(R, 100, 3, 6, '#0a2240'), ground(104, '#0a2744'),
    `<g fill="#eef7ff" opacity=".55">${[0, 1, 2, 3, 4, 5].map((i) => `<ellipse cx="100" cy="${108 + i * 5}" rx="${r1(22 - i * 2.5)}" ry=".9"/>`).join('')}</g>`,
    path('M-6 112Q100 106 206 112V146H-6Z', '#071c34', 'opacity=".6"'), path(cloud(100, 106, 60), '#c8e4f4', 'opacity=".25" filter="url(#smoke)"'),
    pool('fae', 100, 76, 26, '#bfefff', 0.45),
    dragonWings(100, b.shoulderY + 2, 24, '#c8f0ff', '#5ab0e0'),
    g('filter="url(#rim)"', [fig(b), path(flowHair(b, 1, 1.4, 0.2), SIL), path(ears(b, 1.1), SIL), stroke(`M${P(lx, ly + 1)}L${P(wtip[0], wtip[1])}`, 0.7), path(reeds, SIL), path(pad(40, 124, 14) + pad(150, 128, 18) + pad(120, 136, 10), SIL)]),
    pool('wand', wtip[0], wtip[1], 7, '#ffffff', 0.9), path(sparkle(wtip[0], wtip[1], 3), '#ffffff'),
    path(`M${P(wtip[0], wtip[1])}Q60 30 46 64Q40 84 60 96`, 'none', 'stroke="#e8f8ff" stroke-width=".7" stroke-dasharray="1 2.4" opacity=".85"'),
    sparkles(R, 12, 40, 30, 80, 100, '#e8f8ff', 1.5), `<ellipse cx="100" cy="112" rx="8" ry="1.2" fill="#bfefff" opacity=".6"/>`,
    specks(R, 16, 20, 60, 180, 110, '#bfefff', 0.3, 0.9, 0.7),
  ]);
}

/** Black Faerie: a sly faerie with ragged violet moth wings stands on the cap of a giant glowing toadstool in a night swamp, a thorn spear planted beside her, a thin crescent moon and fireflies above the mist. */
export function nfaerieb() {
  const R = rng(51802);
  const b = hero(100, 59.5, 30, { build: 0.8, stance: 0.5, armL: [0.6, 1.0, 1.0, 1.9], armR: [0.7, 0.6, 1.3, 0.2] });
  const u = b.unit, [rx, ry] = b.hands.R;
  const sp = shaft(b.hands.R, -90, 12, 59.5 - ry);
  const thorn = `M${P(sp.top[0] - 1.4, sp.top[1] + 1)}L${P(sp.top[0], sp.top[1] - 6)}L${P(sp.top[0] + 1.4, sp.top[1] + 1)}Z` + `M${P(sp.top[0], sp.top[1] + 4)}l2.4 -1.6l-1 2.6Z`;
  const shrooms = [[100, 124, 56, 64, 0], [42, 124, 34, 38, -2], [158, 124, 40, 42, 3], [180, 126, 22, 22, -1], [20, 128, 18, 18, 1], [70, 128, 14, 14, 0]];
  const deadTree = (x, h, d) => taper([[x, 112, 3], [x + d * 2, 112 - h * 0.6, 2], [x + d * 6, 112 - h, 0.6]]) + taper([[x + d * 2, 112 - h * 0.55, 1.4], [x - d * 8, 112 - h * 0.8, 0.4]]) + taper([[x + d * 4, 112 - h * 0.82, 1], [x + d * 12, 112 - h * 0.9, 0.3]]);
  return svg(defs([[0, '#06020e'], [0.5, '#22103c'], [0.85, '#4a2a6a'], [1, '#6a4a8a']], '#e6ccff'), [
    rect('url(#sky)'), specks(R, 40, 0, 0, 200, 60, '#e8d8ff', 0.2, 0.6, 0.8),
    pool('mglow', 40, 26, 22, '#d8c0ff', 0.4), path('M40 15A11 11 0 1 0 40 37A14 14 0 0 1 40 15Z', '#efe4ff'),
    path(deadTree(16, 50, 1) + deadTree(182, 58, -1) + deadTree(140, 38, 1), '#2a1642'),
    path(cloud(60, 100, 40) + cloud(150, 98, 44), '#9a7ac8', 'opacity=".3" filter="url(#smoke)"'),
    ground(112, '#160a26'), stroke('M10 118h26M60 122h30M130 118h22M150 130h30', 0.7, '#a080d0', 'opacity=".5"'),
    pool('cap', 100, 74, 50, '#b080ff', 0.35),
    path(lobeWing(99, b.shoulderY + 1, 17, -1, 1) + lobeWing(101, b.shoulderY + 1, 17, 1, 1), '#a878e0', 'opacity=".55" stroke="#e8d0ff" stroke-width=".5"'),
    circ(100 - 11, b.shoulderY - 9, 2.2, '#2a1040', 'opacity=".7"'), circ(100 + 11, b.shoulderY - 9, 2.2, '#2a1040', 'opacity=".7"'), circ(100 - 11, b.shoulderY - 9, 0.9, '#f0c8ff'), circ(100 + 11, b.shoulderY - 9, 0.9, '#f0c8ff'),
    g('filter="url(#rim)"', [fig(b), path(flowHair(b, -1, 1.2, 0.1), SIL), path(ears(b, 1.2), SIL), path(face(b, 1), SIL), stroke(sp.d, 0.9), path(thorn, SIL), solid(shrooms.map(([x, y, h, w, l]) => toadstool(x, y, h, w, l)).join(''))]),
    stroke(shrooms.map(([x, y, h, w, l]) => gills(x, y, h, w, l)).join(''), 2.2, '#c080ff', 'opacity=".55" filter="url(#glow)"'), stroke(shrooms.map(([x, y, h, w, l]) => gills(x, y, h, w, l)).join(''), 0.6, '#e8c8ff'),
    path([[84, 68, 2], [112, 70, 2.4], [96, 74, 1.6], [124, 76, 1.5], [36, 92, 1.4], [48, 96, 1.2], [152, 88, 1.6], [164, 92, 1.2]].map(([x, y, r]) => blobPath(x, y, r)).join(''), '#c8a0ff', 'opacity=".6"'),
    specks(R, 24, 10, 50, 190, 110, '#d8ff9a', 0.4, 1.0, 0.85), sparkles(R, 5, 30, 30, 170, 80, '#f0e0ff', 1.3),
  ]);
}

/** Multicolor Faerie: a tiny faerie on blue-and-green butterfly wings darts toward a giant golden daisy, reaching for it, glowing bluebells arching on the other side, the light split between cool blue twilight and warm meadow gold. */
export function nfaeriem() {
  const R = rng(51803);
  const b = hero(92, 96, 30, { build: 0.8, stance: 0.35, armR: [1.0, -1.0, 1.7, -1.9], armL: [0.9, 0.6, 1.5, 1.3] });
  const u = b.unit, sh = [92, b.shoulderY + 1.5];
  const daisy = (x, y, r) => Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2; return leaf(x + Math.cos(a) * r * 0.25, y + Math.sin(a) * r * 0.25, r * 0.9, a, 0.18); }).join('');
  const bells = [[34, 46], [46, 54], [24, 60], [56, 66], [40, 72]];
  const bell = (x, y) => `M${P(x - 3, y)}Q${P(x - 3.4, y - 5)} ${P(x, y - 5.4)}Q${P(x + 3.4, y - 5)} ${P(x + 3, y)}L${P(x + 4, y + 1.6)}L${P(x + 1.5, y + 0.6)}L${P(x, y + 1.8)}L${P(x - 1.5, y + 0.6)}L${P(x - 4, y + 1.6)}Z`;
  const fly = `<g transform="rotate(38 92 ${r1(b.waistY)})">`;
  return svg(defs([[0, '#0a2848'], [0.5, '#2a6a88'], [1, '#a8d888']], '#f0ffe0', [lin('side', [[0, '#3a6ae0'], [1, '#f0d050']], 1, 0), lin('wingG', [[0, '#7ad0ff'], [1, '#c8f070']], 1, 0)]), [
    rect('url(#sky)'), rect('url(#side)', 0.4),
    pool('gold', 160, 64, 70, '#ffe080', 0.6), pool('blue', 34, 50, 60, '#80c0ff', 0.5),
    path([[20, 30, 6], [70, 20, 4], [130, 30, 5], [186, 100, 7], [60, 100, 5]].map(([x, y, r]) => blobPath(x, y, r)).join(''), '#ffffff', 'opacity=".12"'),
    path(tree(R, 120, 112, 40) + tree(R, 70, 112, 32) + tree(R, 186, 112, 36), '#2a5a3a', 'opacity=".7"'),
    ground(112, '#1a3a24'),
    stroke('M152 140Q150 110 156 72', 3, '#2a4a2a'), stroke('M154 104Q166 94 176 96', 1.6, '#2a4a2a'), path(leaf(156, 104, 22, -0.4, 0.22), '#2a5a2a'),
    path(daisy(156, 64, 24), '#fff6d8', 'stroke="#e8c860" stroke-width=".5"'), circ(156, 64, 7, '#f0b830'), circ(156, 64, 4, '#ffe070', 'filter="url(#soft)"'),
    stroke('M18 140Q14 70 40 40Q52 34 60 44', 2, '#1a3a4a', 'fill="none"'), stroke(bells.map(([x, y]) => `M${P(x, y - 5.4)}Q${P(x + 1, y - 10)} ${P(x + 3, y - 12)}`).join(''), 0.8, '#1a3a4a'),
    path(bells.map(([x, y]) => bell(x, y)).join(''), '#6ab0ff'), path(bells.map(([x, y]) => bell(x, y)).join(''), '#a8e0ff', 'opacity=".6" filter="url(#glow)"'),
    pool('fae', 100, 76, 26, '#e8ffd0', 0.45),
    fly, path(lobeWing(sh[0] - 1, sh[1], 15, -1) + lobeWing(sh[0] + 1, sh[1], 15, 1), 'url(#wingG)', 'opacity=".7" stroke="#ffffff" stroke-width=".5"'),
    circ(sh[0] - 9, sh[1] - 8, 1.6, '#ffffff', 'opacity=".7"'), circ(sh[0] + 9, sh[1] - 8, 1.6, '#ffffff', 'opacity=".7"'), '</g>',
    g('filter="url(#rim)"', [fly, fig(b), path(flowHair(b, -1, 1.6, 0.4), SIL), path(ears(b, 1.1), SIL), '</g>']), path(Array.from({ length: 40 }, (_, i) => { const x = -4 + i * 5.3 + between(R, -1, 1), h = between(R, 6, 14); return `M${P(x - 1.4, 146)}L${P(x + between(R, -2, 2), 146 - h - 8)}L${P(x + 1.4, 146)}Z`; }).join(''), '#0c2412'),
    sparkles(R, 10, 60, 50, 150, 110, '#ffffff', 1.4), specks(R, 30, 0, 20, 200, 120, '#fff6c0', 0.3, 1.0, 0.7),
  ]);
}

/* ------------------------------------------------------------------ Assassins */

/** Black Assassin: a cowled, masked assassin stands on a cathedral parapet against a huge violet moon, cloak streaming, one dagger held low in reverse grip and another ready across the chest, the sleeping city spires below. */
export function nassassinb() {
  const R = rng(51804);
  const b = hero(104, 114, 70, { build: 1.0, stance: 0.7, armL: [-1.5, 0.8, -3.0, 0.3], armR: [0.6, 1.2, 1.0, 2.3] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const dagL = blade(lx + 1, ly, -18, 15, 2.6) + `M${P(lx + 0.2, ly - 3.2)}l1.4 0l0 6.4l-1.4 0Z`;
  const dagR = blade(rx, ry + 1, 100, 15, 2.6) + `M${P(rx - 3, ry + 0.6)}h6v1.2h-6Z`;
  let city = '';
  [[20, 98, 26], [44, 100, 18], [150, 98, 30], [176, 100, 20], [66, 102, 12], [134, 102, 14]].forEach(([x, y, h]) => { city += `M${P(x - 4, 114)}V${r1(y)}L${P(x, y - h)}L${P(x + 4, y)}V114Z`; });
  city += town(R, -4, 200, 108, 5, 9);
  const parapet = 'M-6 146V114H206V146Z' + 'M-6 114V109h6v-3h6v3h8v-3h6v3h8v-3h6v3h8v-3h6v3h8v-3h6v3h8v-3h6v3h8v-3h6v3h8v-3h6v3h8v-3h6v3h8v-3h6v3h8v-3h6v3h8v-3h6v3h8v-3h6v3h8v-3h6v3h8V114Z';
  const gargoyle = smooth([[18, 110], [16, 100], [22, 94], [30, 94], [36, 98], [40, 96, 0], [38, 102], [34, 106], [30, 110]]) + `M${P(22, 95)}l-2 -6l4 4ZM${P(28, 94)}l1 -6l2 6Z`;
  return svg(defs([[0, '#05020b'], [0.55, '#1c0e34'], [0.85, '#45306a'], [1, '#6a5088']], '#e0d0ff'), [
    rect('url(#sky)'), specks(R, 40, 0, 0, 200, 70, '#e8d8ff', 0.2, 0.6, 0.8),
    moon(104, 52, 30, '#efe6ff', 2.4), circ(94, 46, 5, '#d0c0e8', 'opacity=".5"'), circ(114, 62, 4, '#d0c0e8', 'opacity=".4"'),
    path(cloud(40, 62, 30) + cloud(170, 50, 30), '#7a5aa0', 'opacity=".4" filter="url(#smoke)"'),
    path(city, '#1c1030'), path(windows(R, 30, 0, 200, 96, 110), '#e8b860', 'opacity=".85"'),
    path(cloud(100, 112, 70), '#9a7ac0', 'opacity=".28" filter="url(#smoke)"'),
    stroke(birds(R, 3, 140, 24, 180, 40, 2), 0.7, '#1c1030'),
    g('filter="url(#rim)"', [path(cape(b, -1, 1.4, 0.7), SIL), fig(b), path(cowl(b, 1), SIL), path(skirt(b, 1.2, -0.3, 0.6), SIL), path(dagL + dagR, SIL), path(parapet + gargoyle, SIL)]),
    path(`M${P(hx + u * 0.3, hy - u * 0.12)}h${r1(u * 0.22)}`, 'none', 'stroke="#e8c0ff" stroke-width=".8" stroke-linecap="round"'), circ(hx + u * 0.3, hy - u * 0.12, 2, '#d8a0ff', 'opacity=".35" filter="url(#soft)"'),
    stroke(`M${P(lx + 4, ly - 1.8)}l11 -3.6`, 0.5, '#f0e0ff', 'opacity=".8"'),
    specks(R, 16, 20, 60, 190, 112, '#c8a8ff', 0.3, 0.8, 0.6),
  ]);
}

/** Multicolor Assassin: a hooded assassin lunges out of a narrow alley with a curved blade thrust forward and a dagger drawn back, violet shadow behind him and the orange glare of a burning rooftop ahead. */
export function nassassinm() {
  const R = rng(51805);
  const gy = 122, h = 64, uu = h / 7.5;
  const b = hero(92, gy + uu * 0.55, h, { build: 1.05, stance: 0.6, armR: [1.2, -0.1, 2.4, -0.4], armL: [1.0, 0.5, 1.9, 1.1] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const sword = sabre(rx + 1, ry, -12, 30, 3) + `M${P(rx - 0.5, ry - 3.5)}l1.6 0l0 7l-1.6 0Z`;
  const dag = blade(lx - 1, ly + 1, 150, 11, 2) + `M${P(lx - 1, ly - 2.6)}l1.2 0.2l-.6 5l-1.2 -0.2Z`;
  const leftB = 'M-6 146V20h14v-6h18v6h10V146Z' + 'M30 146V44l8 -8l8 8V146Z';
  const rightB = 'M146 146V46h12l8 -12l8 12h8V40h30V146Z';
  return svg(defs([[0, '#0a040f'], [0.5, '#2e1430'], [0.85, '#8a3a2a'], [1, '#d0703a']], '#ffd8b0', [rimFilter('rimV', '#d8b8ff', 0, -1)]), [
    rect('url(#sky)'), pool('blaze', 172, 50, 90, '#ff7020', 0.75), pool('shade', 20, 70, 80, '#6a3ab0', 0.55),
    path('M160 50Q170 20 150 -4H196Q206 24 186 46Z', '#2a1010', 'opacity=".6" filter="url(#smoke)"'),
    path(`M60 146V60h12l4 -6l4 6h40V146Z`, '#2a1630'), path(windows(R, 8, 62, 116, 64, 100, 1.4), '#ffb860', 'opacity=".7"'),
    g('filter="url(#rimV)"', [path(leftB, SIL)]), path(windows(R, 6, 4, 26, 40, 90, 1.6) + windows(R, 3, 34, 42, 54, 90, 1.4), '#b088ff', 'opacity=".85"'),
    g('filter="url(#rim)"', [path(rightB, SIL)]), path(flames(R, 8, 150, 200, 48, 10, 26, 4, 8), 'url(#fire)'), path(windows(R, 6, 150, 196, 60, 110, 2), '#ffa040', 'opacity=".9"'),
    ground(gy, '#1a0c12'), path(`M40 ${gy}L10 146H190L150 ${gy}Z`, '#ff8040', 'opacity=".14"'), stroke(`M30 ${gy + 8}h20M70 ${gy + 4}h24M110 ${gy + 10}h30M150 ${gy + 5}h18`, 0.6, '#ffb080', 'opacity=".35"'),
    pool('hero', 96, 92, 44, '#ff9050', 0.3),
    g('filter="url(#rim)"', [path(cape(b, -1, 1.6, 0.9), SIL), fig(b), path(lungeLegs(b, 1, gy), SIL), path(cowl(b, 1), SIL), path(sword + dag, SIL)]),
    path(`M${P(hx + u * 0.3, hy - u * 0.1)}h${r1(u * 0.22)}`, 'none', 'stroke="#ffc890" stroke-width=".8" stroke-linecap="round"'), circ(hx + u * 0.4, hy - u * 0.1, 1.8, '#ff9050', 'opacity=".4" filter="url(#soft)"'),
    stroke(`M${P(rx + 6, ry - 2.4)}Q${P(rx + 20, ry - 5.4)} ${P(rx + 29, ry - 8)}`, 0.6, '#ffe0b0', 'opacity=".85"'),
    specks(R, 40, 110, 10, 200, 120, '#ffb060', 0.3, 1.1), specks(R, 14, 0, 20, 60, 120, '#c8a8ff', 0.3, 0.8, 0.6),
  ]);
}

/* ------------------------------------------------------------------ Avatars */

/** White Avatar: a colossal robed being of light, crowned and haloed by a blazing sun-ring, spreads its arms in blessing above a bank of glowing clouds, a tiny cathedral town on the hill before it bathed in its beams. */
export function navatarw() {
  const R = rng(51806);
  const b = hero(100, 140, 122, { build: 1.2, stance: 0.5, robe: 1, armL: [1.4, -0.5, 2.6, -1.1], armR: [1.4, -0.5, 2.6, -1.1] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const crown = `M${P(hx - u * 0.56, hy - u * 0.42)}L${P(hx - u * 0.62, hy - u * 0.95)}L${P(hx - u * 0.3, hy - u * 0.7)}L${P(hx, hy - u * 1.2)}L${P(hx + u * 0.3, hy - u * 0.7)}L${P(hx + u * 0.62, hy - u * 0.95)}L${P(hx + u * 0.56, hy - u * 0.42)}Z`;
  const sleeve = (h, d) => smooth([[h[0] - d * u * 1.7, h[1] + u * 0.45], [h[0] - d * u * 0.35, h[1] + u * 0.1], [h[0] - d * u * 0.1, h[1] + u * 0.55, 0], [h[0] - d * u * 0.7, h[1] + u * 1.3, 0], [h[0] - d * u * 1.8, h[1] + u * 1.1]]);
  return svg(defs([[0, '#5a6aa0'], [0.4, '#d8a070'], [0.72, '#ffe0a0'], [1, '#fff6e0']], '#fff4cc'), [
    rect('url(#sky)'), pool('halo', hx, hy, 70, '#fff2c0', 0.85), rays(hx, hy, 22, 120, 32, '#fff0c0', 1.4, 0.4),
    circ(hx, hy, 17, 'none', 'stroke="#fff6d8" stroke-width="2.2" opacity=".9"'), circ(hx, hy, 21, 'none', 'stroke="#ffe090" stroke-width=".8" opacity=".7"'),
    path(cloud(24, 40, 26) + cloud(180, 50, 30), '#fff0d0', 'opacity=".55"'),
    g('filter="url(#rim)"', [fig(b), path(crown, SIL), path(sleeve(b.hands.L, -1) + sleeve(b.hands.R, 1), SIL)]),
    pool('heart', 100, b.shoulderY + u * 1.0, 14, '#fff6d0', 0.9), circ(100, b.shoulderY + u * 1.0, 3, '#ffffff'),
    stroke(`M${P(100, b.shoulderY + u * 1.5)}V${r1(120)}`, 2.4, '#fff0c0', 'opacity=".5" filter="url(#glow)"'),
    circ(hx - u * 0.22, hy, 1.1, '#fff6d0'), circ(hx + u * 0.22, hy, 1.1, '#fff6d0'),
    pool('palmL', lx, ly, 12, '#ffffff', 0.85), pool('palmR', rx, ry, 12, '#ffffff', 0.85),
    beam(lx, ly, 70, 124, 2, 14, '#fff6d8', 0.25), beam(rx, ry, 130, 124, 2, 14, '#fff6d8', 0.25),
    path(cloud(30, 112, 40) + cloud(100, 108, 50) + cloud(170, 112, 42), '#fff4dc', 'opacity=".95"'), path(cloud(100, 118, 80), '#ffe8c0', 'opacity=".7" filter="url(#smoke)"'),
    path('M-6 146V128Q40 120 100 122Q160 120 206 130V146Z', '#a87850'),
    g('filter="url(#rim)"', [path(cathedral(100, 126, 0.9) + town(R, 60, 88, 127, 4, 6) + town(R, 112, 140, 127, 4, 6), SIL)]),
    path(windows(R, 10, 64, 138, 120, 125, 0.7), '#ffd070'),
    sparkles(R, 10, 20, 10, 180, 90, '#ffffff', 1.8), specks(R, 40, 0, 0, 200, 110, '#fff6d0', 0.3, 1.1, 0.8),
  ]);
}

/** Blue Avatar: a towering being of sea and storm rises waist-deep from the ocean, arms raised as lightning leaps from its hands into the clouds, tiny sailing ships and a lighthouse on a rock dwarfed below. */
export function navataru() {
  const R = rng(51807);
  const b = hero(100, 146, 116, { build: 1.2, stance: 0.5, armL: [1.4, -0.8, 2.0, -1.8], armR: [1.4, -0.8, 2.0, -1.8] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const sea = 96;
  const mane = Array.from({ length: 7 }, (_, i) => { const k = i - 3; return taper([[hx + k * u * 0.15, hy - u * 0.7, u * 0.34], [hx + k * u * 0.32, hy - u * 1.15 + Math.abs(k) * u * 0.08, u * 0.2], [hx + k * u * 0.55, hy - u * 1.6 + Math.abs(k) * u * 0.18, u * 0.03]]); }).join('');
  const veins = `M${P(100, b.shoulderY + 4)}Q${P(92, 62)} ${P(98, 80)}T${P(94, 96)}M${P(88, b.shoulderY + 8)}Q${P(80, 70)} ${P(84, 94)}M${P(112, b.shoulderY + 6)}Q${P(118, 70)} ${P(110, 94)}M${P(lx + 6, ly + 10)}Q${P(70, 40)} ${P(84, b.shoulderY + 6)}M${P(rx - 6, ry + 10)}Q${P(130, 40)} ${P(116, b.shoulderY + 6)}`;
  const tower = 'M10 94V76h6V94ZM9 76h8l-1 -3h-6ZM11 73h4v-3h-4Z' + 'M-6 102Q4 90 16 92Q26 94 30 102Z';
  return svg(defs([[0, '#030814'], [0.45, '#123050'], [0.8, '#3a78a6'], [1, '#88c0d8']], '#c4ecff', [`<clipPath id="above"><rect x="-10" y="-10" width="220" height="${sea + 12}"/></clipPath>`]), [
    rect('url(#sky)'), path(cloud(30, 14, 50) + cloud(100, 4, 60) + cloud(176, 16, 50), '#0a1a30', 'opacity=".9"'),
    pool('aura', 100, 60, 90, '#6ab8ff', 0.45),
    zap(bolt(lx, ly, 30, -4, 51871, 6, 6), 1.3), zap(bolt(rx, ry, 172, -4, 51872, 6, 6), 1.3), zap(bolt(lx, ly, hx - 8, hy - u * 2.4, 51873, 5, 5), 0.9), zap(bolt(rx, ry, hx + 8, hy - u * 2.4, 51874, 5, 5), 0.9),
    stroke(Array.from({ length: 26 }, () => { const x = between(R, -4, 204), y = between(R, 10, 90); return `M${P(x, y)}l-2 7`; }).join(''), 0.5, '#a8d0f0', 'opacity=".45"'),
    `<g clip-path="url(#above)">${g('filter="url(#rim)"', [fig(b), path(mane, SIL)])}</g>`,
    stroke(veins, 2.4, '#7ad0ff', 'opacity=".35" filter="url(#glow)"'), stroke(veins, 0.6, '#c8f0ff', 'opacity=".7"'),
    circ(hx - u * 0.24, hy, 2.4, '#8ae0ff', 'opacity=".5" filter="url(#soft)"'), circ(hx + u * 0.24, hy, 2.4, '#8ae0ff', 'opacity=".5" filter="url(#soft)"'), circ(hx - u * 0.24, hy, 1, '#e8fbff'), circ(hx + u * 0.24, hy, 1, '#e8fbff'),
    pool('handL', lx, ly, 12, '#c8f0ff', 0.8), pool('handR', rx, ry, 12, '#c8f0ff', 0.8),
    ground(sea, '#0c2c4c'), path(`M-6 ${sea + 8}Q100 ${sea + 2} 206 ${sea + 8}V146H-6Z`, '#082038'),
    path(`M54 ${sea + 1}Q66 ${sea - 9} 78 ${sea - 2}Q90 ${sea - 12} 100 ${sea - 4}Q112 ${sea - 12} 122 ${sea - 2}Q134 ${sea - 9} 146 ${sea + 1}Z`, '#d8f0ff', 'opacity=".75"'), path(cloud(100, sea + 2, 50), '#c8e8ff', 'opacity=".4" filter="url(#smoke)"'),
    stroke(`M8 ${sea + 14}q12 -3 24 0M60 ${sea + 22}q16 -4 32 0M120 ${sea + 16}q14 -3 28 0M160 ${sea + 28}q14 -3 28 0M20 ${sea + 34}q16 -3 32 0`, 0.8, '#9ad0f0', 'opacity=".6"'),
    beam(14, 74, 60, 64, 1, 7, '#fff0b0', 0.3),
    g('filter="url(#rim)"', [path(tower + ship(42, sea + 12, 0.75, 1) + ship(164, sea + 18, 0.9, -1) + ship(186, sea + 8, 0.5, -1), SIL)]),
    circ(13, 74.5, 1.2, '#fff0b0'),
    specks(R, 20, 40, sea - 14, 160, sea + 4, '#e8f8ff', 0.3, 1, 0.8),
  ]);
}

/** Black Avatar: an immense crowned shadow of death with a skull face and burning violet eyes looms over a tiny moonlit village and graveyard, its clawed hands spread wide as pale souls rise from the graves toward it. */
export function navatarb() {
  const R = rng(51808);
  const skull = smooth([[-0.85, -0.2], [-0.7, -0.88], [0, -1.08], [0.7, -0.88], [0.85, -0.2], [0.62, 0.3], [0.48, 0.95, 0], [-0.48, 0.95, 0], [-0.62, 0.3]]);
  const b = hero(100, 150, 128, { build: 1.3, stance: 0.4, robe: 1, head: skull, armL: [1.5, 0.3, 2.6, -0.2], armR: [1.5, 0.3, 2.6, -0.2] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const spikes = `M${P(hx - u * 0.42, hy - u * 0.3)}L${P(hx - u * 0.42, hy - u * 0.62)}` + [-0.3, -0.1, 0.1, 0.3].map((k, i) => `L${P(hx + k * u, hy - u * (i === 1 || i === 2 ? 1.35 : 1.0))}L${P(hx + (k + 0.1) * u, hy - u * 0.62)}`).join('') + `L${P(hx + u * 0.42, hy - u * 0.62)}L${P(hx + u * 0.42, hy - u * 0.3)}Z`;
  const hood = [-1, 1].map((d) => `M${P(hx + d * u * 0.55, hy + u * 1.2)}L${P(hx + d * u * 1.25, hy - u * 0.3)}L${P(hx + d * u * 1.0, hy + u * 0.4)}L${P(hx + d * u * 1.6, b.shoulderY + u * 0.2)}Z`).join('');
  const sleeve = (h, d) => smooth([[h[0] - d * u * 1.9, h[1] + u * 0.4], [h[0] - d * u * 0.35, h[1] - u * 0.05], [h[0] - d * u * 0.25, h[1] + u * 0.7, 0], [h[0] - d * u * 0.8, h[1] + u * 0.9, 0], [h[0] - d * u * 1.1, h[1] + u * 1.7, 0], [h[0] - d * u * 2.0, h[1] + u * 1.2]]);
  const graves = [[52, 126], [62, 128], [74, 127], [128, 127], [140, 128], [150, 126]];
  const stones = graves.map(([x, y], i) => (i % 2 ? `M${P(x - 0.6, y)}V${r1(y - 7)}h1.2V${r1(y)}ZM${P(x - 2.6, y - 5.4)}h5.2v1.2h-5.2Z` : `M${P(x - 2.4, y)}V${r1(y - 4)}Q${P(x, y - 7)} ${P(x + 2.4, y - 4)}V${r1(y)}Z`)).join('');
  const souls = graves.map(([x, y], i) => { const tx = i < 3 ? lx + 4 : rx - 4, ty = (i < 3 ? ly : ry) + 6; return `M${P(x, y - 6)}C${P(x + (i % 2 ? 8 : -6), y - 30)} ${P(tx + (i < 3 ? -10 : 10), ty + 30)} ${P(tx, ty)}`; }).join('');
  return svg(defs([[0, '#040108'], [0.5, '#1a0a2c'], [0.85, '#3a1c52'], [1, '#5a3a72']], '#dcc0ff'), [
    rect('url(#sky)'), specks(R, 40, 0, 0, 200, 70, '#e0d0ff', 0.2, 0.6, 0.8),
    moon(166, 24, 10, '#efe6ff', 2), pool('aura', 100, 50, 90, '#9a5ae0', 0.55),
    g('filter="url(#rim)"', [fig(b), path(hood, SIL), path(spikes, SIL), path(sleeve(b.hands.L, -1) + sleeve(b.hands.R, 1), SIL), path(clawHand(b.hands.L, -1, u * 0.9, 1) + clawHand(b.hands.R, 1, u * 0.9, 1), SIL)]),
    ...[-1, 1].map((d) => circ(hx + d * u * 0.3, hy + u * 0.05, 3.4, '#c070ff', 'opacity=".5" filter="url(#soft)"') + circ(hx + d * u * 0.3, hy + u * 0.05, 1.5, '#f0d8ff')),
    path(`M${P(hx - u * 0.06, hy + u * 0.35)}l${r1(u * 0.06)} ${r1(-u * 0.2)}l${r1(u * 0.06)} ${r1(u * 0.2)}Z`, '#8a50c0'),
    stroke(souls, 2.6, '#d8c8ff', 'opacity=".25" filter="url(#glow)"'), stroke(souls, 0.6, '#efe6ff', 'opacity=".6" stroke-dasharray="3 2"'),
    path(cloud(30, 112, 46) + cloud(100, 110, 60) + cloud(170, 112, 46), '#5a3a7a', 'opacity=".75" filter="url(#smoke)"'),
    path('M-6 146V124Q50 116 100 120Q150 116 206 124V146Z', '#120820'),
    g('filter="url(#rim)"', [path(cathedral(100, 122, 0.6) + town(R, 4, 44, 124, 4, 6) + town(R, 158, 198, 124, 4, 6) + stones + pine(84, 124, 10, SIL) + pine(116, 124, 9, SIL), SIL)]),
    path(windows(R, 10, 6, 196, 117, 121, 0.7), '#e8b860', 'opacity=".9"'),
    specks(R, 20, 20, 60, 180, 120, '#d8c8ff', 0.3, 0.9, 0.6),
  ]);
}

/** Green Avatar: a colossal antlered forest spirit of bark and moss strides through a pine forest that barely reaches its knees, arms open with vines trailing from them, a glowing green heart in its chest and golden leaves swirling around it. */
export function navatarg() {
  const R = rng(51809);
  const b = hero(100, 134, 104, { build: 1.3, stance: 0.9, armL: [1.4, 0.4, 2.6, 0.5], armR: [1.4, 0.4, 2.6, 0.5] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const antler = (d) => taper([[hx + d * u * 0.4, hy - u * 0.6, u * 0.28], [hx + d * u * 1.1, hy - u * 1.2, u * 0.2], [hx + d * u * 1.5, hy - u * 1.9, u * 0.05]]) + taper([[hx + d * u * 0.8, hy - u * 0.95, u * 0.16], [hx + d * u * 0.6, hy - u * 1.7, u * 0.04]]) + taper([[hx + d * u * 1.2, hy - u * 1.35, u * 0.14], [hx + d * u * 1.95, hy - u * 1.6, u * 0.04]]) + taper([[hx + d * u * 1.0, hy - u * 1.2, u * 0.12], [hx + d * u * 1.15, hy - u * 1.85, u * 0.04]]);
  const vine = (h, d) => taper([[h[0], h[1], 1.4], [h[0] + d * 2, h[1] + 10, 1.0], [h[0] - d * 1, h[1] + 20, 0.4]]) + taper([[h[0] - d * u * 1.2, h[1] - u * 0.3, 1.2], [h[0] - d * u * 1.0, h[1] + 12, 0.8], [h[0] - d * u * 1.3, h[1] + 22, 0.3]]);
  const shoulderMoss = [-1, 1].map((d) => blobPath(100 + d * u * 1.1, b.shoulderY, u * 0.45) + blobPath(100 + d * u * 1.5, b.shoulderY + u * 0.3, u * 0.35)).join('');
  const cracks = `M${P(100, b.shoulderY + u * 0.4)}l-3 8l4 7l-2 9M${P(92, b.waistY)}l-2 8l3 6M${P(108, b.waistY - 4)}l3 9l-2 6M${P(88, b.shoulderY + 10)}l-6 4M${P(112, b.shoulderY + 10)}l6 4`;
  let forest = '';
  for (let i = 0; i < 16; i++) { const x = -2 + i * 13.5 + between(R, -3, 3); forest += pine(x, 136, between(R, 22, 32), '#1c3c20'); }
  return svg(defs([[0, '#0a2a14'], [0.5, '#3a7a30'], [0.85, '#c0c868'], [1, '#f0e8a0']], '#e8ffb0'), [
    rect('url(#sky)'), pool('sun', 100, 40, 90, '#f8f0a0', 0.6), rays(100, 40, 18, 120, 24, '#f8f0b0', 1.2, 0.3),
    peaks(R, 108, 8, 22, 6, '#3a6a3a'), path(Array.from({ length: 14 }, (_, i) => pine(-4 + i * 15, 112, between(R, 12, 18), '#2a5a2a')).join(''), '#2a5a2a'),
    g('filter="url(#rim)"', [fig(b), path(antler(-1) + antler(1), SIL), path(shoulderMoss, SIL), path(vine(b.hands.L, -1) + vine(b.hands.R, 1), SIL)]),
    stroke(cracks, 2.4, '#a8f070', 'opacity=".35" filter="url(#glow)"'), stroke(cracks, 0.7, '#d8ff90', 'opacity=".8"'),
    pool('heart', 100, b.shoulderY + u * 1.1, 14, '#c8ff80', 0.9), circ(100, b.shoulderY + u * 1.1, 2.6, '#f0ffd0'),
    circ(hx - u * 0.24, hy, 1.1, '#e0ff90'), circ(hx + u * 0.24, hy, 1.1, '#e0ff90'),
    path(cloud(100, 112, 80), '#d8e8a0', 'opacity=".35" filter="url(#smoke)"'),
    forest && path(forest, '#1c3c20', 'opacity=".92"'), path(forest, 'none', 'stroke="#a8d870" stroke-width=".4" opacity=".5"'),
    ground(134, '#10240e'),
    stroke(birds(R, 6, 20, 20, 60, 44, 2), 0.7, '#163016'),
    path(Array.from({ length: 18 }, () => leaf(between(R, 10, 190), between(R, 20, 110), between(R, 2.5, 4.5), between(R, 0, 6.28))).join(''), '#f0d860', 'opacity=".85"'),
    specks(R, 30, 0, 10, 200, 120, '#f8f0b0', 0.3, 1.0, 0.7),
  ]);
}

/** Multicolor Avatar: a towering titan half of fire and half of forest strides between an erupting volcano and a jungle, one fist raised in a pillar of flame and a sapling growing from its other open palm, light split between lava orange and leaf green. */
export function navatarm() {
  const R = rng(51810);
  const b = hero(100, 134, 108, { build: 1.3, stance: 1.0, armL: [1.2, -1.0, 1.4, -2.3], armR: [1.4, 0.5, 2.5, 0.6] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const fig2 = [fig(b), path(skirt(b, 1.2, 0, 0.7), SIL), path(tree(R, rx + 1, ry - 1, 18), SIL)];
  const leafCrown = Array.from({ length: 6 }, (_, i) => leaf(hx + u * 0.1, hy - u * 0.5, u * 1.1, -0.2 - i * 0.28, 0.28)).join('');
  const halves = `<clipPath id="lh"><rect x="-10" y="-10" width="110" height="160"/></clipPath><clipPath id="rh"><rect x="100" y="-10" width="110" height="160"/></clipPath>`;
  let jungle = '';
  for (let i = 0; i < 6; i++) jungle += tree(R, 130 + i * 14 + between(R, -3, 3), 128, between(R, 22, 34));
  return svg(defs([[0, '#140806'], [0.55, '#4a2a14'], [1, '#c09050']], '#ffcc90', [rimFilter('rimG', '#c8ff90', 0, -1), halves]), [
    rect('url(#sky)'), pool('lava', 30, 70, 110, '#ff5a1a', 0.7), pool('leaf', 172, 70, 110, '#5ad040', 0.6),
    path('M-6 112L26 60h14L70 112Z', '#2a0c06'), path(flames(R, 5, 26, 40, 62, 10, 20, 4, 7), 'url(#fire)'), stroke('M33 62Q38 86 30 112', 2, '#ff8a24', 'opacity=".9"'),
    path(cloud(30, 30, 30), '#3a1208', 'opacity=".8" filter="url(#smoke)"'),
    path(jungle, '#1a4a1e', 'opacity=".9"'),
    `<g clip-path="url(#lh)">${g('filter="url(#rim)"', fig2)}</g><g clip-path="url(#rh)">${g('filter="url(#rimG)"', [...fig2, path(leafCrown, SIL)])}</g>`,
    pool('fist', lx, ly - 4, 20, '#ff8030', 0.9), path(flames(R, 7, lx - 7, lx + 7, ly + 2, 16, 30, 4, 7), 'url(#fire)'), circ(lx, ly, 3, '#fff0b0', 'filter="url(#soft)"'),
    path(flames(R, 5, hx - u * 0.9, hx - u * 0.1, hy - u * 0.5, 7, 14, 3, 5), 'url(#fire)'),
    circ(hx - u * 0.24, hy, 1.2, '#ffd070'), circ(hx + u * 0.24, hy, 1.2, '#d0ff90'),
    stroke(`M${P(100, b.shoulderY + 4)}l-4 10l3 8l-3 10`, 2, '#ff8a30', 'opacity=".5" filter="url(#glow)"'), stroke(`M${P(100, b.shoulderY + 4)}l-4 10l3 8l-3 10`, 0.7, '#ffd070'),
    ground(128, '#1a0e08'), path('M-6 128Q30 124 70 130L60 146H-6Z', '#140604'), path('M-6 132Q20 128 50 134Q30 138 -6 136Z', '#ff6a1a', 'opacity=".85"'), path('M120 130Q160 124 206 128V146H110Z', '#0e2410'),
    g('filter="url(#rim)"', [path(town(R, 8, 46, 129, 3, 5), SIL)]), g('filter="url(#rimG)"', [path(Array.from({ length: 6 }, (_, i) => pine(140 + i * 10, 131, between(R, 8, 12), SIL)).join(''), SIL)]),
    specks(R, 30, 0, 10, 100, 120, '#ffb060', 0.3, 1.1), specks(R, 20, 110, 10, 200, 120, '#e0ffa0', 0.3, 1.0, 0.7),
    path(Array.from({ length: 8 }, () => leaf(between(R, 130, 196), between(R, 20, 100), 3.5, between(R, 0, 6.28))).join(''), '#b0e060', 'opacity=".8"'),
  ]);
}

/* ------------------------------------------------------------------ Berserkers */

/** Black Berserker: a gaunt, bare-chested berserker with jutting ribs and tattered rags at his shoulders charges howling across a moonlit battlefield of broken spears, wild hair streaming, a curved blade raised high in one fist and another swung back in the other. */
export function nberserkerb() {
  const R = rng(51811);
  const gy = 122, lean = 14;
  const b = hero(98, gy, 72, { build: 0.95, stance: 0.6, head: howlHead(1), armR: [0.5, -1.3, 0.2, -2.6], armL: [1.2, 0.4, 2.2, 0.2] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const bR = sabre(rx, ry, -70, 26, 4) + `M${P(rx - 3, ry + 1.5)}l6 -3l.6 1l-6 3Z`, bL = sabre(lx, ly, 200, 22, 3.6) + `M${P(lx - 1.5, ly - 3)}l3 6l-1 .5l-3 -6Z`;
  const ribs = [0, 1, 2, 3].map((i) => { const y = b.shoulderY + u * (0.75 + i * 0.36); return [-1, 1].map((d) => `M${P(98 + d * u * 0.12, y)}Q${P(98 + d * u * 0.55, y - u * 0.12)} ${P(98 + d * u * (0.8 - i * 0.05), y + u * 0.22)}`).join(''); }).join('') + `M${P(98, b.shoulderY + u * 0.6)}V${r1(b.shoulderY + u * 1.9)}`;
  const rags = [-1, 1].map((k) => smooth([[98 + k * u * 0.4, b.shoulderY - u * 0.05], [98 + k * u * 1.35, b.shoulderY + u * 0.05], [98 + k * u * 1.45, b.shoulderY + u * 0.7, 0], [98 + k * u * 1.15, b.shoulderY + u * 0.45, 0], [98 + k * u * 1.0, b.shoulderY + u * 0.9, 0], [98 + k * u * 0.8, b.shoulderY + u * 0.4]])).join('');
  const spears = [[14, 124, -70], [30, 126, -100], [160, 124, -80], [176, 126, -60], [190, 124, -110], [50, 128, -55]].map(([x, y, a]) => { const s = shaft([x, y], a, 22, 0); return `M${P(x - 0.6, y)}L${P(s.top[0] - 0.4, s.top[1])}L${P(s.top[0] + 0.4, s.top[1])}L${P(x + 0.6, y)}Z`; }).join('');
  const eyeP = rot([hx + u * 0.4, hy - u * 0.2], [98, b.hipY], lean), mouthP = rot([hx + u * 0.38, hy + u * 0.25], [98, b.hipY], lean);
  return svg(defs([[0, '#050208'], [0.5, '#24102e'], [0.85, '#4e2c5e'], [1, '#7a5a80']], '#e4c8ff'), [
    rect('url(#sky)'), moon(150, 32, 14, '#efe2ff', 2.4), specks(R, 30, 0, 0, 200, 60, '#e0d0ff', 0.2, 0.6, 0.8),
    path(cloud(40, 40, 30) + cloud(186, 56, 26), '#6a4a80', 'opacity=".5" filter="url(#smoke)"'),
    ridge(R, 110, 4, 6, '#2a1636'), path(spears, '#2a1636'), ground(gy, '#160a1c'),
    path(cloud(30, 110, 40) + cloud(50, 118, 30), '#8a5ab0', 'opacity=".45" filter="url(#smoke)"'),
    pool('hero', 100, 84, 50, '#b070ff', 0.35),
    g('filter="url(#rim)"', [leanUpper(b, 'ub', lean, [path(streamCloak(b, 1, 1.3, 0.7), SIL), path(rags, SIL), path(wildHair(b, 1, R, 7, 1.1), SIL), path(bR + bL, SIL), path(skirt(b, 0.9, -0.4, 0.6), SIL)]), path(runLegs(b, 1, gy), SIL)]),
    `<g transform="rotate(${lean} 98 ${r1(b.hipY)})">${stroke(ribs, 1.6, '#a060e0', 'opacity=".45" filter="url(#soft)"')}${stroke(ribs, 0.55, '#d8b8ff', 'opacity=".85"')}</g>`, circ(eyeP[0], eyeP[1], 2.2, '#c070ff', 'opacity=".5" filter="url(#soft)"'), circ(eyeP[0], eyeP[1], 0.9, '#f0d8ff'), circ(mouthP[0] + 1, mouthP[1], 2.4, '#b060ff', 'opacity=".35" filter="url(#soft)"'),
    path([[8, 132, -80], [196, 136, -100]].map(([x, y, a]) => { const s = shaft([x, y], a, 18, 0); return `M${P(x - 0.8, y)}L${P(s.top[0], s.top[1])}L${P(x + 0.8, y)}Z`; }).join(''), SIL),
    specks(R, 20, 0, 60, 200, 120, '#c8a8ff', 0.3, 0.8, 0.6),
  ]);
}

/** Red Berserker: a huge bearded berserker charges howling through a burning mountain pass, a great axe wound up over his head in both hands, wild hair flying and embers swirling around him. */
export function nberserkerr() {
  const R = rng(51812);
  const gy = 124, lean = 12;
  const b = hero(96, gy, 76, { build: 1.4, stance: 0.6, head: howlHead(1), armL: [1.0, -1.5, 0.9, -3.1], armR: [0.7, -1.5, -0.1, -2.8] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const mid = [(lx + rx) / 2, (ly + ry) / 2];
  const ang = (Math.atan2(ly - ry, lx - rx) * 180) / Math.PI, ax = shaft(b.hands.R, ang, Math.hypot(lx - rx, ly - ry) + 12, 7), head = axeHead(ax.top, ax.c, ax.s, 12, 1) + axeHead(ax.top, ax.c, ax.s, 8, -1);
  const beard = smooth([[hx + u * 0.1, hy + u * 0.5], [hx + u * 0.8, hy + u * 0.85], [hx + u * 0.4, hy + u * 1.5, 0], [hx - u * 0.3, hy + u * 1.0]]);
  const eyeP = rot([hx + u * 0.4, hy - u * 0.2], [96, b.hipY], lean);
  return svg(defs([[0, '#1a0404'], [0.45, '#6a1608'], [0.8, '#d0561e'], [1, '#ffaa58']], '#ffd096'), [
    rect('url(#sky)'), pool('blaze', 150, 90, 90, '#ff7020', 0.6),
    peaks(R, 108, 30, 60, 5, '#3a1008'), path('M-6 112L30 50L58 112Z', '#2a0a06'), path('M150 112L176 54L206 90V112Z', '#2a0a06'),
    path(flames(R, 10, 110, 200, 114, 10, 24, 4, 8), 'url(#fire)'), path(flames(R, 6, -4, 50, 116, 8, 18, 4, 7), 'url(#fire)', 'opacity=".9"'),
    path(cloud(150, 40, 40) + cloud(40, 30, 30), '#3a0c08', 'opacity=".75" filter="url(#smoke)"'),
    ground(gy, '#1e0806'), path(`M-6 ${gy + 6}Q60 ${gy + 2} 120 ${gy + 8}T206 ${gy + 6}V146H-6Z`, '#140604'),
    pool('hero', 96, 84, 50, '#ff9040', 0.35),
    g('filter="url(#rim)"', [leanUpper(b, 'ur', lean, [path(wildHair(b, 1, R, 7, 0.85), SIL), path(beard, SIL), stroke(ax.d, 2.8), path(head, SIL), circ(lx, ly, u * 0.32, SIL), circ(rx, ry, u * 0.32, SIL), path(skirt(b, 1.0, -0.3, 0.8), SIL)]), path(runLegs(b, 1, gy), SIL)]),
    circ(eyeP[0], eyeP[1], 2, '#ffb040', 'opacity=".55" filter="url(#soft)"'), circ(eyeP[0], eyeP[1], 0.8, '#fff0c0'),
    specks(R, 70, 0, 10, 200, 124, '#ffb060', 0.3, 1.2), sparkles(R, 5, 20, 20, 180, 80, '#fff0c0', 1.4),
  ]);
}

/** Green Berserker: a berserker wearing a bear's head and pelt charges howling through a sunlit forest, a spiked wooden club raised ahead of him and his other hand clawed back, leaves flying in his wake. */
export function nberserkerg() {
  const R = rng(51813);
  const gy = 124, lean = -13, d = -1;
  const b = hero(104, gy, 74, { build: 1.35, stance: 0.6, head: howlHead(-1), armL: [1.1, -1.1, 1.5, -2.4], armR: [1.2, 0.5, 2.0, 1.1] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const club = shaft(b.hands.L, -125, 18, 3), cl = club.top;
  const clubD = taper([[club.low[0], club.low[1], 2], [cl[0], cl[1], 6]]) + [0, 1, 2, 3].map((i) => { const t = 0.55 + i * 0.13, x = club.low[0] + (cl[0] - club.low[0]) * t, y = club.low[1] + (cl[1] - club.low[1]) * t; return `M${P(x - 1.4, y)}L${P(x - 4, y - 3)}L${P(x + 1, y - 1.4)}ZM${P(x + 1.4, y + 1)}L${P(x + 3.6, y + 4)}L${P(x - 0.6, y + 1.8)}Z`; }).join('');
  const bear = smooth([[hx + u * 0.75, hy - u * 0.3], [hx + u * 0.5, hy - u * 1.2], [hx - u * 0.2, hy - u * 1.45], [hx - u * 0.9, hy - u * 1.22], [hx - u * 1.25, hy - u * 0.98], [hx - u * 1.85, hy - u * 0.88], [hx - u * 2.0, hy - u * 0.58, 0], [hx - u * 1.6, hy - u * 0.4], [hx - u * 1.0, hy - u * 0.42], [hx - u * 0.5, hy - u * 0.3], [hx + u * 0.2, hy - u * 0.05]]) +
    `M${P(hx + u * 0.0, hy - u * 1.3)}a${r1(u * 0.3)} ${r1(u * 0.3)} 0 1 1 ${r1(u * 0.55)} ${r1(u * 0.15)}ZM${P(hx - u * 1.55, hy - u * 0.45)}l${r1(u * 0.12)} ${r1(u * 0.35)}l${r1(u * 0.14)} ${r1(-u * 0.38)}ZM${P(hx - u * 1.05, hy - u * 0.42)}l${r1(u * 0.1)} ${r1(u * 0.3)}l${r1(u * 0.12)} ${r1(-u * 0.32)}Z` +
    smooth([[hx + u * 0.6, hy - u * 0.6], [hx + u * 1.4, hy + u * 0.4], [hx + u * 2.6, hy + u * 1.6], [hx + u * 2.8, hy + u * 2.8, 0], [hx + u * 2.2, hy + u * 2.4, 0], [hx + u * 1.9, hy + u * 3.0, 0], [hx + u * 1.2, hy + u * 2.0], [hx + u * 0.5, hy + u * 1.2]]);
  const claw = (h) => [-1, 0, 1].map((k) => taper([[h[0], h[1], u * 0.2], [h[0] + u * 0.5, h[1] + k * u * 0.3 + u * 0.2, u * 0.12], [h[0] + u * 0.75, h[1] + k * u * 0.4 + u * 0.55, u * 0.02]])).join('');
  const eyeP = rot([hx - u * 0.4, hy - u * 0.2], [104, b.hipY], lean), bearEye = rot([hx - u * 1.0, hy - u * 0.95], [104, b.hipY], lean);
  return svg(defs([[0, '#0a2210'], [0.5, '#2e6a2a'], [0.85, '#a8c060'], [1, '#e8e098']], '#efffb8'), [
    rect('url(#sky)'), pool('sun', 150, 30, 80, '#fff0a0', 0.6),
    beam(150, -4, 120, 124, 6, 24, '#fff6c0', 0.25), beam(176, -4, 168, 124, 4, 16, '#fff6c0', 0.2),
    path(tree(R, 20, 116, 70) + tree(R, 180, 118, 76) + tree(R, 146, 112, 44) + tree(R, 60, 112, 40), '#1e4a20', 'opacity=".9"'),
    ground(gy, '#14300e'), path(`M-6 ${gy + 5}Q80 ${gy} 206 ${gy + 6}V146H-6Z`, '#0c1e08'),
    pool('hero', 104, 84, 50, '#d8ff80', 0.3),
    g('filter="url(#rim)"', [leanUpper(b, 'ug', lean, [path(bear, SIL), path(clubD, SIL), path(claw(b.hands.R), SIL), path(skirt(b, 0.9, 0.4, 0.7), SIL)]), path(runLegs(b, d, gy), SIL), path(Array.from({ length: 9 }, (_, i) => { const x = 6 + i * 24 + between(R, -4, 4); return [-0.9, -0.5, -0.1].map((a) => leaf(x, 146, between(R, 10, 16), a * Math.PI - 0.3, 0.2)).join(''); }).join(''), SIL)]),
    circ(eyeP[0], eyeP[1], 2, '#e0ff80', 'opacity=".55" filter="url(#soft)"'), circ(eyeP[0], eyeP[1], 0.8, '#f8ffd0'), circ(bearEye[0], bearEye[1], 0.7, '#ffc050'),
    path(Array.from({ length: 14 }, () => leaf(between(R, 120, 196), between(R, 40, 118), between(R, 2.5, 4.5), between(R, 0, 6.28))).join(''), '#e8d860', 'opacity=".85"'),
    specks(R, 30, 0, 10, 200, 120, '#fff6c0', 0.3, 1.0, 0.7),
  ]);
}

/** Multicolor Berserker: a howling berserker leaps from a rocky ridge with an axe swung high in one hand and a round shield on the other arm, hair streaming, a fiery sky on one side and a deep green forest on the other. */
export function nberserkerm() {
  const R = rng(51814);
  const lean = 10;
  const b = hero(108, 104, 70, { build: 1.3, stance: 0.6, head: howlHead(1), armR: [0.6, -1.3, 0.1, -2.7], armL: [1.0, 0.2, 0.7, 1.0] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const ax = shaft(b.hands.R, -110, 14, 6), head = axeHead(ax.top, ax.c, ax.s, 8, -1);
  const shield = blobPath(lx + 1, ly - 3, u * 1.4);
  const eyeP = rot([hx + u * 0.4, hy - u * 0.2], [108, b.hipY], lean);
  const ridgeL = 'M-6 146V106L10 100L24 104L40 96L52 102L60 114L66 146Z';
  let forest = '';
  for (let i = 0; i < 7; i++) forest += tree(R, 112 + i * 15 + between(R, -3, 3), 130, between(R, 26, 40));
  return svg(defs([[0, '#140808'], [0.55, '#4a2a18'], [1, '#c09050']], '#ffe0a8', [lin('side', [[0, '#ff5020'], [0.5, '#a06030'], [1, '#2a8a3a']], 1, 0)]), [
    rect('url(#sky)'), rect('url(#side)', 0.45), pool('lava', 24, 70, 90, '#ff6020', 0.6), pool('leaf', 176, 70, 90, '#60d040', 0.5),
    path(flames(R, 7, -4, 50, 100, 10, 24, 4, 8), 'url(#fire)', 'opacity=".9"'), path(cloud(30, 30, 30), '#3a1208', 'opacity=".75" filter="url(#smoke)"'),
    path(forest, '#183e1a'), ground(130, '#10200c'),
    pool('hero', 108, 70, 46, '#ffc070', 0.3),
    path(cloud(88, 120, 40), '#c08050', 'opacity=".3" filter="url(#smoke)"'),
    g('filter="url(#rim)"', [path(ridgeL, SIL), leanUpper(b, 'um', lean, [path(wildHair(b, 1, R, 7, 1.2), SIL), stroke(ax.d, 2.2), path(head, SIL), path(shield, SIL), path(skirt(b, 0.9, -0.5, 0.7), SIL)]), path(leapLegs(b, 1), SIL)]),
    (() => { const c = rot([lx + 1, ly - 3], [108, b.hipY], lean); return circ(c[0], c[1], u * 0.45, '#ffb050', 'opacity=".9"') + circ(c[0], c[1], u * 1.1, 'none', 'stroke="#80d060" stroke-width=".8" opacity=".8"'); })(),
    circ(eyeP[0], eyeP[1], 2, '#ffc050', 'opacity=".55" filter="url(#soft)"'), circ(eyeP[0], eyeP[1], 0.8, '#fff0c0'),
    stroke('M20 100Q50 70 80 62', 0.6, '#ffd090', 'opacity=".5" stroke-dasharray="2 3"'),
    specks(R, 30, 0, 10, 100, 120, '#ffb060', 0.3, 1.1), path(Array.from({ length: 10 }, () => leaf(between(R, 120, 196), between(R, 20, 110), 3.2, between(R, 0, 6.28))).join(''), '#b8e060', 'opacity=".8"'),
  ]);
}
