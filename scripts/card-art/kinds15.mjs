// Creature kinds, part 15: Allies and Advisors, one clear rim-lit figure each.
import { svg, lin, blur, rect, path, g, circ, ridge, specks, smooth, rimFilter, rng, between, r1, pine, blobPath, moon } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { cloud } from './pairs1.mjs';
import { fireGrad, flames } from './pairs2.mjs';
import { SIL, pool, fig, stroke, beam, rays, sparkles } from './spellkit.mjs';
import { hero, shaft } from './pw5.mjs';

const defs = (stops, rim, extra = [], x2, y2) => [lin('sky', stops, x2, y2), fireGrad(), rimFilter('rim', rim, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), ...extra];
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
/** A coat or tunic skirt from the waist to the knees. */
const skirt = (b, len = 1.8, sweep = 0, flare = 1) => { const u = b.unit, x = b.head[0], w = b.waistY - u * 0.1, k = b.hipY + u * len; return smooth([[x - u * 0.72, w], [x - u * (0.95 + 0.25 * flare) + sweep * u * 0.6, b.hipY + u * 0.6], [x - u * (1.05 + 0.5 * flare) + sweep * u * 1.5, k, 0], [x + sweep * u * 1.2, k + u * 0.15, 0], [x + u * (1.05 + 0.5 * flare) + sweep * u * 1.5, k, 0], [x + u * (0.95 + 0.25 * flare) + sweep * u * 0.6, b.hipY + u * 0.6], [x + u * 0.72, w]]); };
/** A cloak hanging from the shoulders and streaming toward dir, with a ragged hem. */
const streamCloak = (b, dir = -1, len = 3.6, drop = 1.4) => { const u = b.unit, [hx] = b.head, s = b.shoulderY; return smooth([[hx + dir * u * 0.8, s - u * 0.1], [hx + dir * u * 2.0, s + u * 0.3], [hx + dir * u * len, s + u * drop * 0.5, 0], [hx + dir * u * (len - 0.6), s + u * drop * 0.9], [hx + dir * u * (len + 0.3), s + u * drop * 1.4, 0], [hx + dir * u * (len - 1.0), s + u * drop * 1.6], [hx + dir * u * (len - 0.5), s + u * drop * 2.2, 0], [hx + dir * u * 1.2, b.hipY + u * 0.6], [hx + dir * u * 0.3, b.waistY]]); };
/** A kite shield, point down, rotated by deg about its center. */
const kiteAt = (x, y, w, h, deg) => `<path d="M${P(-w / 2, -h * 0.4)}Q${P(0, -h * 0.55)} ${P(w / 2, -h * 0.4)}Q${P(w * 0.45, h * 0.1)} ${P(0, h * 0.6)}Q${P(-w * 0.45, h * 0.1)} ${P(-w / 2, -h * 0.4)}Z" transform="translate(${r1(x)} ${r1(y)}) rotate(${deg})"/>`;
/** A pointed elf ear behind the face (d = facing). */
const elfEar = (b, d = 1) => { const u = b.unit, [hx, hy] = b.head; return `M${P(hx - d * u * 0.05, hy - u * 0.2)}L${P(hx - d * u * 0.6, hy - u * 1.35)}L${P(hx - d * u * 0.15, hy + u * 0.3)}Z`; };
/** A beard in profile toward d, or a full front beard when d is 0. */
const beard = (b, d = 1, len = 1) => {
  const u = b.unit, [hx, hy] = b.head;
  if (!d) return smooth([[hx - u * 0.62, hy - u * 0.05], [hx - u * 0.75, hy + u * 0.7], [hx - u * 0.45, hy + u * (1.1 + len * 0.6)], [hx, hy + u * (1.3 + len * 1.1), 0], [hx + u * 0.45, hy + u * (1.1 + len * 0.6)], [hx + u * 0.75, hy + u * 0.7], [hx + u * 0.62, hy - u * 0.05], [hx, hy + u * 0.45]]);
  return smooth([[hx - d * u * 0.3, hy + u * 0.2], [hx + d * u * 0.55, hy + u * 0.3], [hx + d * u * 0.5, hy + u * (0.8 + len * 0.5)], [hx + d * u * 0.25, hy + u * (1.0 + len * 1.1), 0], [hx - d * u * 0.25, hy + u * (0.8 + len * 0.5)], [hx - d * u * 0.4, hy + u * 0.5]]);
};
/** A wide sleeve hanging under the forearm on side s ('L' or 'R'). */
const sleeve = (b, s, drop = 0.9) => { const u = b.unit, E = b.elbows[s], H = b.hands[s]; return smooth([[E[0], E[1] - u * 0.3], [H[0] + (H[0] - E[0]) * 0.05, H[1] - u * 0.25], [H[0] - (H[0] - E[0]) * 0.1, H[1] + u * drop, 0], [E[0], E[1] + u * 0.45]]); };
/** A soft scholar's cap with a little tassel. */
const scholarCap = (b) => { const u = b.unit, [hx, hy] = b.head; return `M${P(hx - u * 0.7, hy - u * 0.3)}Q${P(hx - u * 0.75, hy - u * 1.2)} ${P(hx, hy - u * 1.25)}Q${P(hx + u * 0.75, hy - u * 1.2)} ${P(hx + u * 0.7, hy - u * 0.3)}Z`; };
/** A leafy tree with a branching trunk and ragged canopy. */
const tree = (R, x, y, h, fill) => { const t = h * 0.06; let d = `M${P(x - t, y)}L${P(x - t * 0.6, y - h * 0.5)}L${P(x - h * 0.2, y - h * 0.72)}L${P(x - h * 0.17, y - h * 0.75)}L${P(x, y - h * 0.58)}L${P(x + h * 0.16, y - h * 0.8)}L${P(x + h * 0.19, y - h * 0.77)}L${P(x + t * 0.6, y - h * 0.5)}L${P(x + t, y)}Z`; for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; d += blobPath(x + Math.cos(a) * h * 0.24, y - h * 0.78 + Math.sin(a) * h * 0.15, h * between(R, 0.1, 0.15)); } d += blobPath(x, y - h * 0.82, h * 0.18); return path(d, fill); };
const motes = (R, n, x0, y0, x1, y1, c) => specks(R, n, x0, y0, x1, y1, c, 0.3, 1.1);
const solid2 = (d, fill = SIL) => d.split(/(?=M)/).filter(Boolean).map((p) => `<path d="${p}" fill="${fill}"/>`).join('');
/** An arrow from tail to tip: shaft, head and fletching. */
const arrow = (x0, y0, x1, y1, w = 0.8) => { const a = Math.atan2(y1 - y0, x1 - x0), c = Math.cos(a), s = Math.sin(a); return stroke(`M${P(x0, y0)}L${P(x1, y1)}`, w) + path(`M${P(x1 + c * 4, y1 + s * 4)}L${P(x1 - s * 1.8 - c * 0.6, y1 + c * 1.8 - s * 0.6)}L${P(x1 + s * 1.8 - c * 0.6, y1 - c * 1.8 - s * 0.6)}Z`, SIL) + stroke(`M${P(x0 + c * 3, y0 + s * 3)}l${r1(-c * 2.4 - s * 1.2)} ${r1(-s * 2.4 + c * 1.2)}M${P(x0 + c * 3, y0 + s * 3)}l${r1(-c * 2.4 + s * 1.2)} ${r1(-s * 2.4 - c * 1.2)}`, w * 0.6); };
/** Kneeling legs: one thigh forward to a knee on the ground, the other shin folded back. */
const kneelLegs = (b, dir = -1, gy = b.ground) => { const u = b.unit, x = b.head[0], hy = b.hipY + u * 0.1, kx = x + dir * u * 1.8, w = u * 0.55; return taper([[x + dir * u * 0.2, hy, w * 1.25], [kx, hy - u * 0.1, w], [kx + dir * u * 0.1, gy - u * 0.3, w * 0.8]]) + `M${r1(kx - u * 0.3)} ${r1(gy - u * 0.5)}h${r1(u * 0.6)}l${r1(dir * u * 0.5)} ${r1(u * 0.5)}h${r1(-dir * u * 1.3)}Z` + taper([[x - dir * u * 0.2, hy, w * 1.25], [x - dir * u * 0.5, gy - u * 0.35, w], [x - dir * u * 2.3, gy - u * 0.25, w * 0.7]]); };
const kneeler = (x, gy, h, dir, arms) => { const b = biped({ x, ground: gy + h * 0.147, h, build: 1.05, stance: 0.4, ...arms }); const id = `kr${x}${gy}`; return { b, svg: `<clipPath id="${id}"><rect x="-10" y="-10" width="220" height="${r1(b.hipY + b.unit * 0.3 + 10)}"/></clipPath><g clip-path="url(#${id})">${fig(b)}</g>${path(kneelLegs(b, dir, gy), SIL)}` }; };
/** A torch: short shaft through the hand, flames drawn separately at .top. */
const torch = (p, deg, up = 9, down = 7) => { const s = shaft(p, deg, up, down); const [tx, ty] = s.top; return { d: s.d, top: s.top, head: taper([[tx - s.c * 3, ty - s.s * 3, 2.4], [tx, ty, 3.4]]) }; };
const torchFire = (R, id, x, y, k = 1) => pool(id, x, y - 4 * k, 34 * k, '#ff8a2a', 0.75) + path(flames(R, 5, x - 3.2 * k, x + 3.2 * k, y + 1, 7 * k, 13 * k, 2 * k, 3.5 * k), 'url(#fire)') + circ(x, y - 2 * k, 1.8 * k, '#fff2c0', 'filter="url(#soft)"');
/** An open book with two pale pages, tilted by deg, centered at (x, y). */
const book = (x, y, w, h, deg, page, line) => `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${deg})"><path d="M${P(-w / 2 - 1, -h / 2 + 1)}L0 ${r1(-h / 2 + 2)}L${P(w / 2 + 1, -h / 2 + 1)}V${r1(h / 2 + 1.4)}L0 ${r1(h / 2 + 2.2)}L${P(-w / 2 - 1, h / 2 + 1.4)}Z" fill="${SIL}"/><path d="M${P(-w / 2, -h / 2)}Q${P(-w / 4, -h / 2 - 1.2)} 0 ${r1(-h / 2 + 0.8)}V${r1(h / 2 + 0.8)}Q${P(-w / 4, h / 2 - 0.4)} ${P(-w / 2, h / 2)}ZM${P(w / 2, -h / 2)}Q${P(w / 4, -h / 2 - 1.2)} 0 ${r1(-h / 2 + 0.8)}V${r1(h / 2 + 0.8)}Q${P(w / 4, h / 2 - 0.4)} ${P(w / 2, h / 2)}Z" fill="${page}"/>${stroke(Array.from({ length: Math.max(2, Math.floor(h / 2.2)) }, (_, i) => { const yy = -h / 2 + 2 + i * 2.1; return yy > h / 2 - 1 ? '' : `M${P(-w / 2 + 1.4, yy)}h${r1(w / 2 - 3)}M${P(1.6, yy)}h${r1(w / 2 - 3)}`; }).join(''), 0.45, line)}</g>`;
/** A quill feather from the hand at p rising at deg. */
const quill = (p, deg, len) => { const a = deg * D2R, c = Math.cos(a), s = Math.sin(a), nx = -s, ny = c; const tip = [p[0] + c * len, p[1] + s * len]; return { shaft: `M${P(p[0] - c * 3, p[1] - s * 3)}L${P(...tip)}`, vane: smooth([[p[0] + c * len * 0.25, p[1] + s * len * 0.25], [p[0] + c * len * 0.6 + nx * 2.6, p[1] + s * len * 0.6 + ny * 2.6], [tip[0] + nx * 0.6, tip[1] + ny * 0.6, 0], [p[0] + c * len * 0.6 - nx * 1.2, p[1] + s * len * 0.6 - ny * 1.2]]), nib: [p[0] - c * 3, p[1] - s * 3] }; };
const candle = (x, y, h) => path(`M${P(x - 1.4, y)}V${r1(y - h)}h2.8V${r1(y)}Z`, '#efe0c0');
const flameAt = (x, y, s = 1) => path(`M${P(x, y - 5 * s)}Q${P(x + 2 * s, y - 1.5 * s)} ${P(x, y)}Q${P(x - 2 * s, y - 1.5 * s)} ${P(x, y - 5 * s)}Z`, '#ffd070') + circ(x, y - 1.4 * s, 0.9 * s, '#fffbe8');
const shelfBooks = (R, x0, x1, y, hMin, hMax) => { let d = '', x = x0; while (x < x1) { const w = between(R, 2, 3.6), h = between(R, hMin, hMax); d += R() < 0.15 ? `M${P(x, y)}L${P(x + h * 0.4, y - h)}l${r1(w)} 0.6L${P(x + w + 0.4, y)}Z` : `M${P(x, y)}V${r1(y - h)}h${r1(w)}V${r1(y)}Z`; x += w + 0.5; } return d; };

/** A soft scholar's cap slouching back from the brow (d = facing). */
const softCap = (b, d = 1) => { const u = b.unit, [hx, hy] = b.head; return smooth([[hx + d * u * 0.62, hy - u * 0.42], [hx + d * u * 0.5, hy - u * 1.0], [hx - d * u * 0.15, hy - u * 1.3], [hx - d * u * 1.0, hy - u * 1.1], [hx - d * u * 1.25, hy - u * 0.62, 0], [hx - d * u * 0.55, hy - u * 0.45]]); };
/** The pointed tail of a hood hanging behind the head. */
const hoodTail = (b, d = 1) => { const u = b.unit, [hx, hy] = b.head; return `M${P(hx - d * u * 0.2, hy - u * 0.95)}L${P(hx - d * u * 1.5, hy - u * 0.3)}L${P(hx - d * u * 0.85, hy + u * 0.2)}Z`; };
/** Short hair at the back of the neck. */
const nape = (b, d = 1) => { const u = b.unit, [hx, hy] = b.head; return taper([[hx - d * u * 0.35, hy - u * 0.4, u * 0.6], [hx - d * u * 0.6, hy + u * 0.2, u * 0.5], [hx - d * u * 0.55, hy + u * 0.7, u * 0.2]]); };
/** A long beard hanging from the chin and tapering to a point. */
const longBeard = (b, d = 1, len = 1) => { const u = b.unit, [hx, hy] = b.head; return smooth([[hx + d * u * 0.1, hy + u * 0.1], [hx + d * u * 0.5, hy + u * 0.35], [hx + d * u * 0.5, hy + u * (0.8 + len * 0.5)], [hx + d * u * 0.2, hy + u * (1.0 + len * 1.3), 0], [hx - d * u * 0.1, hy + u * (0.8 + len * 0.6)], [hx - d * u * 0.2, hy + u * 0.5]]); };
const beardLines = (b, d = 1, len = 1) => { const u = b.unit, [hx, hy] = b.head; return [0, 0.15, 0.3].map((k) => `M${P(hx + d * u * (0.05 + k), hy + u * 0.5)}Q${P(hx + d * u * (0.15 + k), hy + u * (0.8 + len * 0.5))} ${P(hx + d * u * (0.1 + k * 0.6), hy + u * (0.8 + len * 0.9))}`).join(''); };
/** A kneeling figure whose upper body leans by `lean` degrees about the hip; upper(extra) draws the torso group with extra parts. */
const kneelLean = (x, gy, h, arms, lean) => {
  const b = biped({ x, ground: gy + h * 0.147, h, build: 1.05, stance: 0.4, ...arms }), u = b.unit, pv = [x, b.hipY + u * 0.1], a = lean * D2R;
  const rot = (p) => { const dx = p[0] - pv[0], dy = p[1] - pv[1]; return [pv[0] + dx * Math.cos(a) - dy * Math.sin(a), pv[1] + dx * Math.sin(a) + dy * Math.cos(a)]; };
  const id = `kl${x}${gy}`;
  const upper = (extra) => `<g transform="rotate(${lean} ${r1(pv[0])} ${r1(pv[1])})"><clipPath id="${id}"><rect x="-10" y="-10" width="220" height="${r1(b.hipY + u * 0.4 + 10)}"/></clipPath>${extra}<g clip-path="url(#${id})" fill="${SIL}">${fig(b)}</g></g>`;
  return { b, rot, upper, legs: path(kneelLegs(b, 1, gy), SIL) };
};

/* ------------------------------------------------------------------ Allies */

/** White Ally: an armored knight braces a great kite shield high against a rain of arrows, his other hand on the shoulder of a wounded companion kneeling behind him, golden dawn over the plains. */
export function nallyw() {
  const R = rng(61501);
  const b = hero(116, 124, 80, { build: 1.15, stance: 1.1, armL: [1.3, 1.0, 2.45, 2.1], armR: [0.9, -0.6, 1.7, -1.45] });
  const u = b.unit, [rx, ry] = b.hands.R;
  const sx = rx + 6, sy = ry + 6;
  const c = kneeler(68, 124, 60, 1, { armR: [0.5, 1.1, 0.9, 2.0], armL: [0.2, 1.2, -0.3, 1.9] });
  const cu = c.b.unit;
  const fallen = `M${P(28, 122)}L${P(52, 117)}l0.6 1.6L${P(28.6, 123.6)}Z` + `M${P(51, 114.5)}l1.4 5l1.2 -0.4l-1.4 -5Z`;
  const stuck = [[sx - 4, sy - 8, -34], [sx + 4, sy - 2, -26], [sx - 1, sy + 7, -40]].map(([x, y, a]) => { const ax = Math.cos(a * D2R), ay = Math.sin(a * D2R); return arrow(x + ax * 14, y + ay * 14, x + ax * 1, y + ay * 1, 0.8); }).join('');
  const falling = [[176, 20, 150, 40], [196, 34, 172, 52], [190, 6, 166, 24], [160, 8, 140, 24], [198, 60, 182, 74]].map(([a, bb, cc, d]) => arrow(a, bb, cc, d, 0.7)).join('');
  const inGround = [[40, 126], [176, 130], [188, 124]].map(([x, y]) => arrow(x + 7, y - 10, x, y, 0.7)).join('');
  return svg(defs([[0, '#5a6aa0'], [0.4, '#e0a870'], [0.75, '#ffd890'], [1, '#fff4d8']], '#fff2c8'), [
    rect('url(#sky)'), pool('sun', 40, 64, 90, '#fff2c0', 0.85), circ(40, 64, 12, '#fffbe8', 'filter="url(#soft)"'), rays(40, 64, 16, 150, 26, '#fff4c8', 1.2, 0.3),
    path(cloud(150, 22, 30) + cloud(70, 16, 24), '#fff0d8', 'opacity=".5" filter="url(#soft)"'),
    path('M-6 96Q60 88 120 94T206 90V146H-6Z', '#d8b07a'), path('M150 94V70l4 -8 4 8V94ZM162 94V78h8V94ZM140 94V82h7V94Z', '#a88262'),
    path('M-6 108Q80 100 206 106V146H-6Z', '#b88a58'), path('M-6 120Q100 112 206 122V146H-6Z', '#7a5432'),
    g('opacity=".75"', [falling]),
    pool('hero', 100, 84, 56, '#fff0c0', 0.35), pool('sh', sx, sy, 30, '#fff6d0', 0.5),
    g('filter="url(#rim)"', [c.svg, path(face(c.b, 1), SIL), path(fallen, SIL), fig(b), path(skirt(b, 1.5, 0, 0.7), SIL), path(capHelm(b, 1), SIL), path(plume(b, 1), SIL), `<g fill="${SIL}">${kiteAt(sx, sy, 28, 42, 22)}</g>`, stuck, inGround]),
    `<g fill="none" stroke="#ffe090" stroke-width="1.1" opacity=".9">${kiteAt(sx, sy, 20, 32, 22)}</g>`,
    `<g transform="translate(${r1(sx)} ${r1(sy)}) rotate(22)">${stroke('M0 -12V14M-8 -3H8', 1.6, '#ffe090')}</g>`,
    motes(R, 36, 0, 10, 200, 110, '#fff4d0'), sparkles(R, 5, 10, 20, 90, 90, '#ffffff', 1.5),
  ]);
}

/** Blue Ally: a bearded wizard in a pointed hat lifts his staff high, a blue lantern hanging from its crook lighting a dark sea cave, and beckons the party after him with his other hand. */
export function nallyu() {
  const R = rng(61502);
  const b = hero(104, 124, 76, { robe: 1, build: 1.0, armR: [0.6, -1.2, 0.7, -2.6], armL: [1.2, 0.1, 2.2, -0.6] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R, [lx, ly] = b.hands.L;
  const st = shaft(b.hands.R, -88, 16, b.ground - ry), [tx, ty] = st.top;
  const crook = `M${P(tx, ty)}q1 -6 7 -5.4q4 0.6 4 5`;
  const lx0 = tx + 11, ly0 = ty + 8;
  const hat = `M${P(hx - u * 1.1, hy - u * 0.35)}Q${P(hx, hy - u * 0.75)} ${P(hx + u * 1.1, hy - u * 0.35)}Q${P(hx, hy - u * 0.15)} ${P(hx - u * 1.1, hy - u * 0.35)}Z` + smooth([[hx - u * 0.55, hy - u * 0.45], [hx - u * 0.3, hy - u * 1.4], [hx + u * 0.3, hy - u * 2.3], [hx + u * 1.3, hy - u * 2.6, 0], [hx + u * 0.5, hy - u * 1.7], [hx + u * 0.55, hy - u * 0.45]]);
  const fingers = [0, 1, 2].map((i) => taper([[lx - 0.5, ly - 0.5 + i * 0.9, 1.1], [lx - 3.2, ly - 2.6 + i * 1.5, 0.6]])).join('');
  const cave = 'M-6 -6H206V146H186Q190 96 176 58Q154 18 104 14Q52 18 30 58Q14 96 18 146H-6Z';
  const tites = 'M44 40l3 12 3 -14ZM64 24l2 10 3 -11ZM136 22l3 11 2 -12ZM158 36l2 12 4 -13ZM100 14l2 8 2 -8Z';
  return svg(defs([[0, '#020a1c'], [0.45, '#0e3a6a'], [0.8, '#3a8ab8'], [1, '#8ad0f0']], '#bfe8ff'), [
    rect('url(#sky)'), moon(150, 42, 7, '#e8f6ff', 3), specks(R, 30, 30, 20, 180, 70, '#e8f6ff', 0.2, 0.7),
    path('M-6 84Q100 80 206 84V146H-6Z', '#1e5a8a'), stroke('M40 88h30M110 90h40M70 96h50', 0.8, '#bfe8ff', 'opacity=".5"'),
    path('M-6 112Q60 104 110 110Q160 104 206 110V146H-6Z', '#0a2440'),
    path(cave, '#06101e'), path(tites, '#06101e'),
    path('M-6 124Q50 116 100 120Q150 116 206 122V146H-6Z', '#0c1c30'),
    pool('lan', lx0, ly0, 70, '#9ad8ff', 0.6), beam(lx0, ly0, lx0 - 6, 128, 2, 34, '#bfe8ff', 0.16),
    stroke('M60 130h20M120 132h34M30 136h18', 0.8, '#9ad8ff', 'opacity=".55"'),
    g('filter="url(#rim)"', [fig(b), path(beard(b, -1, 1.2), SIL), path(face(b, -1), SIL), path(hat, SIL), path(sleeve(b, 'L', 0.8), SIL), path(fingers, SIL), stroke(st.d, 2.2), stroke(crook, 1.8), stroke(`M${P(lx0, ty + 0.4)}V${r1(ly0 - 4)}`, 0.6)]),
    path(`M${P(lx0 - 3.4, ly0 - 4)}h6.8l-1 8h-4.8Z`, '#0b0a0c'), path(`M${P(lx0 - 2.4, ly0 - 3)}h4.8l-0.8 6h-3.2Z`, '#dff6ff'), circ(lx0, ly0, 5, '#bfeaff', 'filter="url(#glow)" opacity=".8"'), path(`M${P(lx0 - 4, ly0 - 4)}h8l-4 -3Z`, '#0b0a0c'),
    sparkles(R, 6, lx0 - 20, ly0 - 20, lx0 + 20, ly0 + 20, '#e8f8ff', 1.3), motes(R, 24, 20, 30, 180, 130, '#bfe8ff'),
  ]);
}

/** Black Ally: in clean side profile, a rogue in a pointed hood kneels on the moonlit rim of an open grave-pit, one hand braced on the ground, and reaches one straight arm down to grip the raised hand of a comrade climbing out of the dark. */
export function nallyb() {
  const R = rng(61503);
  const gy = 100, cx = 132, cy = 100;
  const head = [123, 58];
  const rogue = [
    taper([[113, 68, 5], [108, 83, 4.4], [106, 97.5, 3.6]]) + blobPath(106, 98.4, 2.4),
    smooth([[112, 63], [103, 65], [92, 73, 0], [98, 74], [91, 81, 0], [100, 79]]),
    taper([[98, 85, 10], [95, 93, 8.5], [93, 98, 7]]),
    taper([[93, 98, 6.5], [84, 98.2, 5.4], [75, 98.4, 4.4]]) + 'M76 95.6L69 100H78Z',
    taper([[99, 86, 10], [107, 87, 9], [113, 88, 8]]),
    taper([[113, 88, 7.6], [114.5, 93, 6.2], [116, 97, 5.2]]) + 'M111.6 95.4h7.4l4.6 4.6h-12Z',
    taper([[97, 86, 12.5], [106, 76, 13], [115, 66, 11]]),
    taper([[116, 66, 5.6], [119, 62, 4.6], [121, 60, 4]]),
    `M${head[0] - 5} ${head[1]}a5 5.6 0 1 0 10 0a5 5.6 0 1 0 -10 0Z` + `M${head[0] + 4} ${head[1] - 2}l2.6 3l-2 0.6l0.8 2.2l-2 1.4Z`,
    smooth([[117, 67], [113, 59], [114, 51], [103, 43.5, 0], [119, 47.5], [126, 49.5], [129.5, 54], [127.6, 56.4], [124, 53.4], [119.4, 56], [119.6, 63]]),
    taper([[116, 67, 6], [124, 83.5, 5], [131.5, 98.6, 4.2]]) + blobPath(cx, cy, 2.8),
  ].map((d) => solid2(d)).join('');
  const cu = 74 / 7.5, cs = [150 - 1.15 * 1.1 * cu * 0.92, 176 - 74 + cu * 1.75];
  const cl = hero(150, 176, 74, { build: 1.1, armL: [0.95, -0.9, (cs[0] - cx - 0.5) / cu, (cy + 1.2 - cs[1]) / cu], armR: [0.9, -0.2, 1.3, -1.2] });
  const climber = fig(cl) + path(capHelm(cl, -1), SIL) + path(face(cl, -1), SIL);
  const stones = 'M24 100V88q5 -6 10 0V100ZM52 100V92q3 -4 7 0V100ZM170 100V86l5 -1V82h3v3l5 1V100Z';
  const deadTree = taper([[10, 102, 5], [12, 76, 3.4], [6, 56, 2], [2, 46, 1]]) + taper([[12, 78, 2.4], [24, 64, 1.6], [32, 60, 0.8]]) + taper([[11, 66, 1.8], [-2, 58, 1.2]]) + taper([[22, 66, 1.2], [24, 54, 0.6]]);
  return svg(defs([[0, '#0a0618'], [0.5, '#2e1a4e'], [0.85, '#6a4a98'], [1, '#a888cc']], '#d8c0ff'), [
    rect('url(#sky)'), moon(160, 30, 11, '#efe6ff', 3), path(cloud(60, 24, 26) + cloud(196, 50, 18), '#2a1a44', 'opacity=".75" filter="url(#soft)"'),
    ridge(R, 90, 3, 6, '#24163a'), path(stones, '#1a1028'), path(deadTree, '#100a1a'),
    ground(gy, '#2a1c42'), path('M-6 112Q60 106 124 110V146H-6Z', '#1e1432'),
    path('M124 100H198L194 146H126Z', '#040208'), path('M124 100L126 146H132L130 104Z', '#140c22'),
    pool('pit', 160, 146, 46, '#8a5ad0', 0.55), pool('cl', cx, cy + 6, 24, '#c8a8ff', 0.5),
    g('filter="url(#rim)"', [climber]),
    stroke('M-6 100H124M198 100H206', 1.6, '#e0ccff'), stroke('M124 100L126 140M198 100L195 130', 0.9, '#b89ae8', 'opacity=".8"'),
    pool('hero', 108, 76, 44, '#b89ae8', 0.3),
    g('filter="url(#rim)"', [rogue]),
    circ(cx, cy, 5, '#e8d8ff', 'filter="url(#glow)" opacity=".4"'),
    motes(R, 30, 0, 10, 200, 96, '#e0d0ff'), sparkles(R, 4, 130, 10, 196, 60, '#ffffff', 1.4),
  ]);
}

/** Red Ally: a broad, bearded dwarf in a nose-guard helm lifts a blazing torch high to light a dark mine tunnel ahead, his axe held upright in his other fist. */
export function nallyr() {
  const R = rng(61504);
  const b = hero(98, 126, 66, { build: 1.45, stance: 1.0, armR: [0.5, -1.3, 0.6, -2.6], armL: [0.9, 0.8, 1.5, 1.5] });
  const u = b.unit, [rx, ry] = b.hands.R, [lx, ly] = b.hands.L;
  const t = torch(b.hands.R, -78, 9, 7), [tx, ty] = t.top;
  const ax = shaft(b.hands.L, -98, 26, 8), [ahx, ahy] = ax.top;
  const axeHead = `M${P(ahx - 1, ahy + 2)}L${P(ahx - 8, ahy - 3)}Q${P(ahx - 13, ahy + 5)} ${P(ahx - 8, ahy + 14)}L${P(ahx - 1, ahy + 8)}Z` + `M${P(ahx + 1, ahy + 2)}L${P(ahx + 8, ahy - 3)}Q${P(ahx + 13, ahy + 5)} ${P(ahx + 8, ahy + 14)}L${P(ahx + 1, ahy + 8)}Z` + `M${P(ahx - 1.4, ahy - 4)}h2.8v14h-2.8Z`;
  const frame = 'M22 146V24h7V146ZM171 146V24h7V146ZM14 18H186v8H14Z' + 'M29 34l14 -8h-6l-8 4ZM171 34l-14 -8h6l8 4Z';
  const rails = 'M86 146L98 100h2L92 146ZM120 146L104 100h2L126 146Z';
  const sleepers = Array.from({ length: 6 }, (_, i) => { const y = 104 + i * i * 1.3 + i * 2, w = 6 + i * 4; return `M${P(101 - w, y)}h${r1(w * 2 + 4)}v${r1(0.8 + i * 0.3)}h${r1(-w * 2 - 4)}Z`; }).join('');
  const cracks = 'M10 60l6 8 -3 8 5 10M190 50l-5 9 4 7 -6 12M40 10l6 6 8 -2M150 8l-6 7 -8 0';
  return svg(defs([[0, '#120404'], [0.5, '#3a1208'], [0.8, '#8a3a14'], [1, '#c8602a']], '#ffcf90'), [
    rect('url(#sky)'), pool('far', 102, 96, 30, '#ffb050', 0.55), path('M70 104Q100 70 132 104Z', '#2a0c06', 'opacity=".5"'),
    path('M-6 -6H206V146H150L132 104Q102 86 72 104L50 146H-6Z', '#1a0806'),
    stroke(cracks, 1.3, '#ff7a20', 'opacity=".85"'), stroke(cracks, 3.5, '#ff6a10', 'opacity=".35" filter="url(#glow)"'),
    ground(110, '#2a0e06'), path(sleepers, '#4a2010'), path(rails, '#8a4a20'),
    path(frame, '#120604'),
    torchFire(R, 'tf0', tx, ty, 1.6),
    g('filter="url(#rim)"', [fig(b), path(beard(b, 1, 1.6), SIL), path(face(b, 1), SIL), path(capHelm(b, 1), SIL), stroke(t.d, 2.4), path(t.head, SIL), stroke(ax.d, 2.2), path(axeHead, SIL)]),
    path(beard(b, 1, 1.6), 'none', 'stroke="#ffb060" stroke-width=".6" opacity=".7"'), stroke(`M${P(b.head[0] + u * 0.1, b.head[1] + u * 0.9)}q${r1(u * 0.1)} ${r1(u * 0.6)} 0 ${r1(u * 1.2)}M${P(b.head[0] + u * 0.35, b.head[1] + u * 0.8)}q${r1(u * 0.1)} ${r1(u * 0.5)} 0 ${r1(u * 1.0)}`, 0.5, '#ffb060', 'opacity=".6"'),
    path(flames(R, 6, tx - 4, tx + 4, ty + 1, 10, 18, 2.5, 4.5), 'url(#fire)'), circ(tx, ty - 3, 2.4, '#fff4c8', 'filter="url(#soft)"'),
    specks(R, 30, 40, 0, 160, 90, '#ffb060', 0.3, 1.1), sparkles(R, 5, tx - 18, ty - 30, tx + 18, ty, '#fff0c0', 1.3),
  ]);
}

/** Green Ally: a long-haired elf ranger with a bow on her back steps out along a mossy log over a forest stream and reaches out a hand to help a small halfling companion across. */
export function nallyg() {
  const R = rng(61505);
  const b = hero(80, 104, 70, { build: 0.9, stance: 0.8, armR: [1.1, 0.3, 2.3, 0.7], armL: [0.9, 0.7, 1.6, 1.5] });
  const u = b.unit, [rx, ry] = b.hands.R;
  const h = hero(148, 101, 40, { build: 1.1, stance: 0.8, armL: [1.0, 0.0, 1.9, -0.5], armR: [0.3, 1.1, 0.6, 2.0] });
  const hu = h.unit;
  const pack = smooth([[h.head[0] + hu * 0.8, h.shoulderY], [h.head[0] + hu * 2.0, h.shoulderY + hu * 0.1], [h.head[0] + hu * 2.0, h.waistY, 0], [h.head[0] + hu * 0.9, h.waistY + hu * 0.3]]);
  const bow = taper([[b.head[0] - u * 1.4, b.shoulderY - u * 1.0, 0.6], [b.head[0] - u * 1.0, b.shoulderY + u * 0.6, 1.6], [b.head[0] - u * 1.2, b.hipY + u * 0.4, 0.6]]);
  const log = 'M-6 104Q60 100 120 102T206 98V106Q140 109 100 109Q40 110 -6 112Z';
  const stubs = 'M40 102l-2 -6 3 0 1 6ZM170 100l3 -5 2 1 -2 4Z';
  return svg(defs([[0, '#0a1a0c'], [0.5, '#2a5a24'], [0.85, '#a8b850'], [1, '#e8e09a']], '#f0f4b0'), [
    rect('url(#sky)'), pool('sun', 120, 30, 90, '#fff4b0', 0.6),
    beam(120, -10, 96, 130, 4, 18, '#fff0a0', 0.22), beam(160, -10, 160, 130, 3, 12, '#fff0a0', 0.18), beam(50, -10, 36, 130, 3, 14, '#fff0a0', 0.14),
    tree(R, 18, 100, 86, '#1e4018'), tree(R, 186, 98, 90, '#1e4018'), pine(54, 96, 40, '#2e5a22'), pine(150, 96, 44, '#2e5a22'),
    path('M96 96Q100 70 104 40Q108 70 112 96Z', '#d0f0e0', 'opacity=".35"'),
    path('M-6 96Q40 90 70 96L60 146H-6ZM140 146L130 96Q170 90 206 96V146Z', '#183212'),
    path('M60 146L70 96H130L140 146Z', '#3a8a7a'), stroke('M70 118q10 -2 20 0M104 126q12 -2 24 0M78 136q14 -2 28 0M96 108q8 -2 16 0', 0.8, '#d8fff0', 'opacity=".6"'),
    pool('water', 100, 128, 40, '#bff8e0', 0.35),
    pool('hero', 110, 72, 50, '#f0f8a0', 0.35),
    g('filter="url(#rim)"', [path(log + stubs, SIL), path(bow, SIL), path(streamCloak(b, -1, 2.6, 1.8), SIL), fig(b), path(skirt(b, 1.1, 0, 0.5), SIL), path(locks(b, -1, 0.6), SIL), path(elfEar(b, 1), SIL), path(face(b, 1), SIL), path(pack, SIL), fig(h), path(face(h, -1), SIL), path(`M${P(h.head[0] - hu * 0.75, h.head[1] - hu * 0.2)}Q${P(h.head[0], h.head[1] - hu * 1.3)} ${P(h.head[0] + hu * 0.75, h.head[1] - hu * 0.2)}Z`, SIL)]),
    stroke(`M${P(b.head[0] - u * 1.4, b.shoulderY - u * 1.0)}L${P(b.head[0] - u * 1.2, b.hipY + u * 0.4)}`, 0.4, '#f8f4c0', 'opacity=".8"'),
    circ((rx + h.hands.L[0]) / 2, (ry + h.hands.L[1]) / 2, 6, '#fff8c0', 'filter="url(#glow)" opacity=".6"'),
    motes(R, 40, 0, 10, 200, 120, '#fff8b0'), sparkles(R, 5, 110, 10, 196, 80, '#ffffff', 1.4),
  ]);
}

/** Multicolor Ally: a shield-bearer plants his feet and holds up a round shield whose golden ward splits a torrent of red dragonfire, sheltering a wizard and an archer crouched behind him; fire light on one side, gold dawn on the other. */
export function nallym() {
  const R = rng(61506);
  const b = hero(88, 124, 76, { build: 1.15, stance: 1.3, armL: [1.0, -0.1, 1.9, -0.5], armR: [0.6, 1.1, 1.0, 2.0] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const scx = lx - 3, scy = ly;
  const w = kneeler(146, 124, 40, -1, { armL: [0.4, 1.0, 0.6, 1.9], armR: [0.4, 0.4, 0.5, -0.6] }), wb = w.b, wu = wb.unit;
  const wst = shaft(wb.hands.R, -90, 12, wb.ground - wb.hands.R[1] - 6);
  const wHat = `M${P(wb.head[0] - wu * 1.1, wb.head[1] - wu * 0.3)}H${r1(wb.head[0] + wu * 1.1)}L${P(wb.head[0] + wu * 0.4, wb.head[1] - wu * 0.5)}L${P(wb.head[0] + wu * 1.1, wb.head[1] - wu * 2.4)}L${P(wb.head[0] - wu * 0.5, wb.head[1] - wu * 0.5)}Z`;
  const a = kneeler(178, 124, 38, -1, { armL: [0.8, 0.4, 1.4, 0.2], armR: [0.6, 0.6, 0.2, 1.4] }), ab = a.b, au = ab.unit;
  const aBow = taper([[ab.hands.L[0] + 1, ab.hands.L[1] - 9, 0.5], [ab.hands.L[0] - 1, ab.hands.L[1], 1.4], [ab.hands.L[0] + 1, ab.hands.L[1] + 9, 0.5]]);
  const sword = shaft(b.hands.R, 70, 16, 4);
  const jet = [0, 1, 2, 3, 4].map((i) => taper([[-12, 14 + i * 9, 12 - i], [scx * 0.45, scy - 22 + i * 9 + (i % 2) * 4, 9 - i * 0.6], [scx - 22, scy - 14 + i * 7, 5]])).join('');
  const ward = `M${P(scx - 14, scy - 26)}A30 30 0 0 0 ${P(scx - 14, scy + 26)}`;
  return svg(defs([[0, '#3a0a06'], [0.35, '#d0501c'], [0.6, '#f0c070'], [1, '#fff2d0']], '#fff0c0', [], 1, 0), [
    rect('url(#sky)'), pool('dawn', 176, 54, 80, '#fff6d0', 0.8), rays(176, 54, 12, 120, 22, '#fff4c8', 1, 0.3),
    path('M-6 100L20 80L40 92L70 74L100 96V146H-6Z', '#4a120a'), path('M100 98Q150 90 206 96V146H100Z', '#c8a060'),
    ground(112, '#3a1a10'), path('M100 112Q150 108 206 112V146H100Z', '#7a5432'),
    path(jet, '#ff6a10', 'filter="url(#glow)" opacity=".7"'), solid2(jet, 'url(#fire)'), path(flames(R, 6, scx - 30, scx - 18, scy - 10, 8, 16, 3, 5), 'url(#fire)'),
    path(flames(R, 7, scx - 34, scx - 12, scy + 34, 8, 18, 3, 6), 'url(#fire)', 'opacity=".9"'),
    pool('wp', scx - 18, scy, 40, '#fff0b0', 0.7),
    stroke(ward, 7, '#ffe080', 'opacity=".55" filter="url(#glow)"'), stroke(ward, 2, '#fff8d8'),
    pool('hero', 110, 80, 54, '#fff0c0', 0.3),
    g('filter="url(#rim)"', [fig(b), path(skirt(b, 1.4, 0, 0.6), SIL), path(capHelm(b, -1), SIL), path(face(b, -1), SIL), circ(scx, scy, 14, SIL), stroke(sword.d, 2.4), w.svg, path(wHat, SIL), stroke(wst.d, 1.4), a.svg, path(face(ab, -1), SIL), path(aBow, SIL), path(cowl(ab, -1), SIL)]),
    circ(scx, scy, 10, 'none', 'stroke="#ffd070" stroke-width=".9" opacity=".9"'), circ(scx, scy, 2.4, '#ffd070'),
    circ(wst.top[0], wst.top[1], 2.2, '#bfe8ff', 'filter="url(#soft)"'),
    specks(R, 30, 0, 10, 90, 110, '#ffb060', 0.3, 1.1), motes(R, 24, 110, 10, 200, 110, '#fff4d0'),
  ]);
}

/* ------------------------------------------------------------------ Advisors */

/** White Advisor: a long-bearded court counselor in a soft scholar's cap and wide sleeves stands in a sunlit throne hall and holds out an unrolled royal decree, banners hanging between the columns. */
export function nadvisorw() {
  const R = rng(61511);
  const b = hero(100, 128, 82, { robe: 1, build: 1.05, armL: [0.6, 1.0, -0.15, 1.6], armR: [0.6, 1.0, -0.15, 1.6] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R, [hx, hy] = b.head;
  const top = ly + 1, bot = ly + u * 3.0;
  const paper = `M${P(lx - 2, top)}H${r1(rx + 2)}V${r1(bot)}Q${P((lx + rx) / 2, bot + 2)} ${P(lx - 2, bot)}Z`;
  const rods = taper([[lx - 4, top, 2.4], [rx + 4, top, 2.4]]) + taper([[lx - 4, bot + 0.8, 2.6], [rx + 4, bot + 0.8, 2.6]]);
  const text = Array.from({ length: 8 }, (_, i) => `M${P(lx + 1.5, top + 4 + i * 2.6)}h${r1(rx - lx - 3 - (i % 3) * 3)}`).join('');
  const banner = (x) => `M${P(x, 14)}h14v40l-7 -6l-7 6Z`;
  const cols = [20, 52, 148, 180].map((x) => `M${P(x - 5, 128)}V30h10V128ZM${P(x - 7, 30)}h14v-4h-14ZM${P(x - 7, 120)}h14v8h-14Z`).join('');
  const bd = longBeard(b, 1, 1.5);
  return svg(defs([[0, '#3a2a20'], [0.45, '#a07a40'], [0.8, '#f0d090'], [1, '#fff4d8']], '#fff2c8'), [
    rect('url(#sky)'), path('M76 120V40Q100 6 124 40V120Z', '#fff2c8'), pool('win', 100, 44, 70, '#fffbe8', 0.9), rays(100, 40, 20, 150, 28, '#fff4c8', 1.2, 0.3),
    stroke('M100 10V120M76 64H124M76 90H124', 1, '#c8a060', 'opacity=".6"'),
    path(cols, '#7a5a38'), path(banner(29) + banner(157), '#e8d0a0'), path('M33 24h6v8h-6ZM161 24h6v8h-6Z', '#c8a040'),
    ground(120, '#a88050'), stroke('M100 120L40 146M100 120L160 146M100 120L0 140M100 120L200 140M-6 128H206M-6 137H206', 0.6, '#7a5a38', 'opacity=".6"'),
    path('M70 120h60v-6h-60Z', '#8a6a44'),
    g('filter="url(#rim)"', [fig(b), path(sleeve(b, 'L'), SIL), path(sleeve(b, 'R'), SIL), path(nape(b, 1), SIL), path(face(b, 1), SIL), path(softCap(b, 1), SIL)]),
    g('filter="url(#rim)"', [path(bd, SIL)]), stroke(beardLines(b, 1, 1.5), 0.45, '#fff0c8', 'opacity=".6"'),
    stroke(`M${P(hx - u * 0.62, hy - u * 0.5)}L${P(hx + u * 0.62, hy - u * 0.46)}`, 1.1, '#e8c060'),
    path(paper, '#f4e4bc'), stroke(text, 0.6, '#8a6a44', 'opacity=".8"'), circ((lx + rx) / 2, bot - 4, 2.6, '#c84a30'),
    path(rods, SIL), circ(lx, top, 2.2, SIL), circ(rx, top, 2.2, SIL),
    pool('gl', (lx + rx) / 2, (top + bot) / 2, 26, '#fff4d0', 0.3),
    motes(R, 36, 0, 10, 200, 110, '#fff4d0'), sparkles(R, 5, 60, 10, 140, 60, '#ffffff', 1.4),
  ]);
}

/** Blue Advisor: a robed scholar-adviser in a soft cap stands at a council table under a tall sea window, a book in one hand, pointing with a white quill to a glowing sea chart beside a brass globe. */
export function nadvisoru() {
  const R = rng(61512);
  const b = hero(72, 134, 88, { robe: 1, build: 1.0, armR: [1.0, 0.9, 2.1, 2.3], armL: [0.5, 1.1, 0.0, 1.9] });
  const u = b.unit, [rx, ry] = b.hands.R, [lx, ly] = b.hands.L, [hx, hy] = b.head;
  const q = quill([rx + 1, ry - 1], -62, 17);
  const tableTop = 'M26 104L40 96H182L196 104Z';
  const front = 'M26 104H196V128H26Z';
  const chart = 'M92 97.5H150L156 102.5H88Z';
  const globe = blobPath(170, 82, 9) + 'M169 91v5h-5v1.6h12V96h-5v-5Z';
  return svg(defs([[0, '#040c20'], [0.5, '#10305a'], [1, '#2a5a8a']], '#bfe8ff'), [
    rect('url(#sky)'),
    path('M108 92V30Q134 0 160 30V92Z', '#3a7ab0'), path('M108 66H160V92H108Z', '#1a4a7a'), moon(144, 34, 6, '#eaf6ff', 2), stroke('M112 72h14M134 76h20M118 82h24', 0.8, '#bfe8ff', 'opacity=".6"'),
    path('M140 66l2 -5h1v-5l4 5h-4v5h4l2 0Z', '#0a1a30'), stroke('M134 30V92M108 50H160', 1.6, '#0a1a30'),
    pool('win', 134, 50, 50, '#9ad8ff', 0.35),
    path('M0 20H44V104H0Z', '#0a1a30'), path(shelfBooks(R, 2, 42, 40, 8, 14) + shelfBooks(R, 2, 42, 62, 8, 14) + shelfBooks(R, 2, 42, 84, 8, 14), '#28507a'), path('M0 40h44v2H0ZM0 62h44v2H0ZM0 84h44v2H0Z', '#081426'),
    ground(126, '#081426'),
    pool('hero', 80, 70, 46, '#9ad8ff', 0.35),
    '<clipPath id="tb"><rect x="-10" y="-10" width="220" height="115"/></clipPath>', g('clip-path="url(#tb)"', [g('filter="url(#rim)"', [fig(b), path(sleeve(b, 'R', 0.7), SIL), path(nape(b, 1), SIL), path(face(b, 1), SIL), path(softCap(b, 1), SIL)])]),
    g('filter="url(#rim)"', [path(longBeard(b, 1, 0.7), SIL)]),
    stroke(`M${P(hx - u * 0.62, hy - u * 0.5)}L${P(hx + u * 0.62, hy - u * 0.46)}`, 1, '#8ac8f0'),
    book(lx + 1, ly - 2, 14, 9, -12, '#cfe4f4', '#4a6a8a'),
    path(tableTop, '#14304e'), path(front, '#0b0a0c'),
    path(chart, '#d8e6e0'), path('M98 100.5q8 -2 14 0t14 -1q8 1 12 -1', 'none', 'stroke="#3a7ab0" stroke-width="1.6"'), path('M104 99.6l3 -1 1 2ZM130 101.5l2 -1 1 1.6Z', '#5a7a4a'),
    pool('cg', 122, 100, 24, '#bfeaff', 0.5),
    path(q.vane, '#bfeaff', 'filter="url(#glow)" opacity=".6"'), stroke(q.shaft, 0.8, '#f4fbff'), path(q.vane, '#f4fbff'), circ(q.nib[0], q.nib[1], 1.6, '#ffffff', 'filter="url(#soft)"'),
    g('filter="url(#rim)"', [circ(rx, ry, 2.4, SIL), path(globe, SIL)]), circ(170, 82, 9, 'none', 'stroke="#c8a060" stroke-width=".7"'), path('M161 82h18M170 73q-6 9 0 18q6 -9 0 -18', 'none', 'stroke="#c8a060" stroke-width=".5"'),
    candle(52, 96, 6), flameAt(52, 89, 1), pool('cdl', 52, 86, 14, '#ffe0a0', 0.6),
    motes(R, 20, 50, 20, 200, 110, '#d8f0ff'),
  ]);
}

/** Black Advisor: a hooded adviser at a desk in a moonlit crypt library writes with a quill in an open black ledger by candlelight while a raven perched on his shoulder leans in to whisper in his ear. */
export function nadvisorb() {
  const R = rng(61513);
  const b = hero(74, 134, 96, { robe: 1, build: 1.15, armR: [1.1, 1.1, 1.9, 1.9], armL: [-0.5, 1.4, -1.9, 2.1] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R, [hx, hy] = b.head;
  const q = quill([rx, ry], -58, 15);
  const raven = smooth([[-6, 1], [-2, -4], [3, -3.5], [4, 1], [0, 3.4]]) + smooth([[-4, 1], [-12, 8], [-9, 9, 0], [-2, 3]]) + smooth([[1, -3], [2, -8], [6, -9], [8, -7], [12.4, -6.2, 0], [7.5, -4.8], [5, -2]]) + 'M-1 3l-0.6 3h0.8l0.6 -3ZM1.4 3l0.2 3h0.8l-0.2 -3Z';
  const window = 'M8 86V34Q24 6 40 34V86Z';
  const shelves = 'M150 20H200V126H150Z';
  const skull = blobPath(166, 70, 4) + 'M163 72h6v4h-6Z';
  return svg(defs([[0, '#0a0618'], [0.5, '#2a1846'], [1, '#5a3a84']], '#d8c0ff'), [
    rect('url(#sky)'),
    path(window, '#7a5ab0'), moon(24, 40, 7, '#f0e8ff', 2), stroke('M24 14V86M8 56H40', 1.4, '#140c22'), pool('mw', 24, 50, 40, '#c8a8ff', 0.4), beam(24, 60, 60, 130, 8, 22, '#c8a8ff', 0.12),
    path(shelves, '#140c22'), path(shelfBooks(R, 152, 198, 44, 8, 14) + shelfBooks(R, 174, 198, 74, 8, 13), '#3a2458'), path(skull, '#c8b8e0'), circ(164.6, 70, 1, '#140c22'), circ(167.6, 70, 1, '#140c22'), path('M150 44h50v2h-50ZM150 74h50v2h-50Z', '#0a0612'),
    ground(122, '#140c22'),
    pool('hero', 80, 70, 46, '#b89ae8', 0.35),
    g('filter="url(#rim)"', [fig(b), path(sleeve(b, 'R', 0.8), SIL), path(cowl(b, 1), SIL), path(hoodTail(b, 1), SIL), path(face(b, 1), SIL)]),
    g('filter="url(#rim)"', [`<g transform="translate(54 52) rotate(8) scale(1.5)">${path(raven, SIL)}</g>`]), circ(66, 42.3, 1, '#e8d0ff'),
    stroke('M75 36q2 -2 4 0M76 32q3 -2 6 0', 0.6, '#e0c8ff', 'opacity=".85"'),
    path('M52 89L60 84H176L184 89Z', '#2a1a40'), path('M52 89H184V140H52Z', '#0b0a0c'), stroke('M52 89H184', 0.8, '#b89ae8', 'opacity=".7"'), stroke('M60 97H176V132H60ZM118 97V132M84 112h8M142 112h8', 0.7, '#4a3468', 'opacity=".9"'),
    book(98, 84.5, 26, 6, 0, '#d8c8b0', '#5a3a5a'),
    g('filter="url(#rim)"', [circ(lx, ly - 1, 2.6, SIL), circ(rx, ry, 2.4, SIL), stroke(q.shaft, 0.8), path(q.vane, SIL)]),
    path('M126 89V80h12v9Z', '#140c22'), path('M128 80l2 -4h8l-2 4Z', '#1e1230'),
    candle(162, 86, 7), flameAt(162, 78, 1.2), pool('cdl', 162, 76, 34, '#ffd890', 0.55),
    motes(R, 26, 0, 10, 200, 120, '#e0d0ff'),
  ]);
}

/** Green Advisor: an elder druid counselor in a leaf crown leans on a tall living staff beneath a great forest tree and gestures over a stone council table laid with a map, pebbles and leaf tokens. */
export function nadvisorg() {
  const R = rng(61514);
  const b = hero(72, 126, 80, { robe: 1, build: 1.0, armL: [0.7, 0.9, 0.9, 1.8], armR: [1.0, 0.6, 2.2, 1.5] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R, [hx, hy] = b.head;
  const st = shaft(b.hands.L, -90, ly - 30, b.ground - ly), [tx, ty] = st.top;
  const staffTop = taper([[tx, ty + 4, 2.2], [tx - 3, ty - 2, 1.6], [tx - 1, ty - 7, 1]]) + taper([[tx, ty + 2, 1.6], [tx + 4, ty - 3, 1.1], [tx + 3, ty - 7, 0.6]]);
  const leaves = [[tx - 4, ty - 6, -30], [tx + 5, ty - 6, 30], [tx - 6, ty + 1, -70], [tx + 6, ty, 70]].map(([x, y, a]) => `<path d="M0 0Q2.2 -3 0 -6Q-2.2 -3 0 0Z" transform="translate(${r1(x)} ${r1(y)}) rotate(${a})"/>`).join('');
  const crown = [-0.55, -0.2, 0.2, 0.55].map((k) => `<path d="M0 0Q1.6 -2.4 0 -4.6Q-1.6 -2.4 0 0Z" transform="translate(${r1(hx + k * u)} ${r1(hy - u * 0.75)}) rotate(${r1(k * 40)})"/>`).join('');
  const slab = 'M104 102L112 96H184L192 102V108H104Z';
  const legs = 'M114 108h12V126h-12ZM170 108h12V126h-12Z';
  const map = 'M118 97.6H176L181 101.6H113Z';
  const trunk = 'M-6 146V0H30Q24 40 30 70Q34 96 44 112Q50 122 64 126H-6Z' + taper([[30, 108, 6], [48, 122, 4], [60, 126, 2]]);
  return svg(defs([[0, '#0a1a0c'], [0.5, '#2a5a24'], [0.85, '#a8b850'], [1, '#e8e09a']], '#f0f4b0'), [
    rect('url(#sky)'), pool('sun', 150, 40, 90, '#fff4b0', 0.6),
    beam(150, -10, 130, 130, 4, 20, '#fff0a0', 0.22), beam(186, -10, 180, 130, 3, 12, '#fff0a0', 0.18),
    tree(R, 176, 96, 70, '#24481c'), pine(130, 92, 40, '#2e5a22'), pine(100, 94, 34, '#2e5a22'),
    path(Array.from({ length: 14 }, (_, i) => blobPath(between(R, -10, 120), between(R, -8, 14), between(R, 10, 18))).join(''), '#163a12'),
    ridge(R, 96, 2, 6, '#1e3e16'), ground(118, '#183212'), path('M-6 130Q100 124 206 130V146H-6Z', '#10260c'),
    path(trunk, '#0e200a'),
    pool('hero', 90, 70, 50, '#f0f8a0', 0.35), pool('tip', tx, ty - 2, 16, '#e8ff9a', 0.7),
    g('filter="url(#rim)"', [fig(b), path(sleeve(b, 'R', 0.8), SIL), path(beard(b, 1, 1.4), SIL), path(face(b, 1), SIL), path(locks(b, -1, 0.45), SIL), `<g fill="${SIL}">${crown}</g>`, stroke(st.d, 2.4), path(staffTop, SIL), path(slab + legs, SIL)]),
    `<g fill="#9ad850">${leaves}</g>`, circ(tx, ty - 3, 1.8, '#f4ffc0', 'filter="url(#soft)"'),
    path(map, '#e8dca8'), stroke('M124 99.8q6 -1.4 12 0t12 -0.6M150 99q8 2 18 0.4', 0.7, '#4a7a2a'),
    circ(130, 100.6, 1.2, '#8a8a7a'), circ(160, 99, 1.2, '#8a8a7a'), path('M142 100l1.4 -2.4l1.4 2.4Z', '#6ab83a'), path('M170 100.4l1.4 -2.4l1.4 2.4Z', '#6ab83a'),
    pool('mapg', 146, 100, 24, '#f8f0b0', 0.4),
    motes(R, 40, 0, 10, 200, 120, '#fff8b0'), sparkles(R, 4, 110, 10, 196, 80, '#ffffff', 1.4),
  ]);
}

/** Multicolor Advisor: a vizier in a tall hat stands on a palace balcony with a ledger under one arm and sweeps his other hand out over the city, gold sunset on one side and blue night with the moon on the other. */
export function nadvisorm() {
  const R = rng(61515);
  const b = hero(84, 134, 92, { robe: 1, build: 1.0, armR: [1.0, -0.3, 2.3, -0.9], armL: [0.3, 1.2, -0.4, 1.9] });
  const u = b.unit, [rx, ry] = b.hands.R, [lx, ly] = b.hands.L, [hx, hy] = b.head;
  const hat = `M${P(hx - u * 0.68, hy - u * 0.2)}L${P(hx - u * 0.5, hy - u * 1.9)}Q${P(hx, hy - u * 2.15)} ${P(hx + u * 0.5, hy - u * 1.9)}L${P(hx + u * 0.68, hy - u * 0.2)}Z`;
  const ledger = `M${P(lx - 4, ly - 7)}h9v14h-9Z`;
  const fingers = [0, 1, 2, 3].map((i) => taper([[rx + 0.5, ry - 0.6 + i * 0.7, 1], [rx + 3.6, ry - 2.6 + i * 1.3, 0.55]])).join('');
  const town = (() => { let d = '', x = -4; const r = rng(61599); while (x < 206) { const w = between(r, 6, 11), h = between(r, 6, 16); d += `M${P(x, 102)}V${r1(102 - h)}h${r1(w)}V102Z`; if (r() < 0.3) d += `M${P(x + w / 2, 102 - h - w * 0.55)}a${r1(w * 0.55)} ${r1(w * 0.55)} 0 0 1 0 0ZM${P(x, 102 - h)}a${r1(w / 2)} ${r1(w * 0.6)} 0 0 1 ${r1(w)} 0Z`; if (r() < 0.15) d += `M${P(x + w / 2 - 1.2, 102 - h)}v-14h2.4v14Z`; x += w + between(r, 0, 2); } return d; })();
  const windows = Array.from({ length: 26 }, () => { const x = between(R, 0, 200), y = between(R, 90, 100); return `M${P(x, y)}h1.4v1.8h-1.4Z`; }).join('');
  const rail = 'M-6 110H206V114H-6ZM-6 132H206V146H-6Z' + Array.from({ length: 16 }, (_, i) => { const x = -2 + i * 13.6; return `M${P(x, 114)}q-2.4 4 0 9q-2.4 4 0 9h5q2.4 -5 0 -9q2.4 -5 0 -9Z`; }).join('');
  return svg(defs([[0, '#f0a050'], [0.4, '#f0d090'], [0.6, '#4a6aa8'], [1, '#0a1a44']], '#fff0d0', [], 1, 0), [
    rect('url(#sky)'), pool('sun', 20, 80, 70, '#fff0b0', 0.85), circ(20, 84, 12, '#fff6d0', 'filter="url(#soft)"'),
    moon(170, 30, 7, '#eaf4ff', 3), specks(R, 26, 120, 4, 200, 70, '#eaf4ff', 0.2, 0.7),
    path(cloud(40, 30, 26), '#fff0d0', 'opacity=".4" filter="url(#soft)"'),
    path(town, '#3a2a40'), path(windows, '#ffd880', 'opacity=".9"'),
    pool('hero', 92, 70, 54, '#fff4d8', 0.25),
    g('filter="url(#rim)"', [fig(b), path(sleeve(b, 'R', 0.9), SIL), path(sleeve(b, 'L', 0.7), SIL), path(hat, SIL), path(beard(b, 1, 1.0), SIL), path(face(b, 1), SIL), path(fingers, SIL), path(ledger, SIL), path(rail, SIL)]),
    stroke(`M${P(hx - u * 0.62, hy - u * 0.5)}H${r1(hx + u * 0.62)}`, 1.2, '#e8b840'), circ(hx, hy - u * 1.1, 1.6, '#6ab0ff'),
    path(`M${P(lx - 6, ly - 9)}h13v18h-13Z`, SIL, 'stroke="#e8b840" stroke-width=".8"'), stroke(`M${P(lx + 7.6, ly - 8)}v16`, 1, '#f4e4bc'), circ(lx + 0.5, ly, 1.6, '#e8b840'), circ(lx - 6, ly - 1, 2.2, SIL),
    sparkles(R, 4, 130, 6, 196, 60, '#ffffff', 1.3), motes(R, 20, 0, 20, 90, 100, '#fff4d0'),
  ]);
}
