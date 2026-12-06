// Planeswalkers, part 2: black, red and green heroes who walk between worlds, one champion per cost.
import { svg, lin, blur, rect, path, g, circ, ridge, peaks, pine, specks, smooth, rimFilter, rng, between, r1, sparkle, solid, blobPath, eye, moon } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { cloud } from './pairs1.mjs';
import { blade, horns, fireGrad, flames, membraneWing } from './pairs2.mjs';
import { SIL, pool, fig, stroke, bolt, zap, beam, glyph, vortex, tendrils, rays, sparkles, flame } from './spellkit.mjs';

const base = (stops, rimC, extra = []) => [lin('sky', stops), fireGrad(), rimFilter('rim', rimC, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), ...extra];
const defsB = (stops, extra) => base(stops ?? [[0, '#05020a'], [0.55, '#2a1034'], [1, '#5a2a4e']], '#d8b0ff', extra);
const defsR = (stops, extra) => base(stops ?? [[0, '#14060a'], [0.55, '#661a10'], [1, '#f07a2a']], '#ffc890', extra);
const defsG = (stops, extra) => base(stops ?? [[0, '#0e2a1a'], [0.55, '#4a7a3a'], [1, '#d8e0a0']], '#f0ffd0', extra);
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);

/* ------------------------------------------------------------------ hero parts */

const hero = (x, gy, h, o = {}) => biped({ x, ground: gy, h, build: 1, stance: 0.8, ...o });
/** A small cowl hugging the head. */
const cowl = (b, dir = 1) => { const u = b.unit, [hx, hy] = b.head, d = dir; return smooth([[hx - d * u * 0.4, hy + u * 0.7], [hx - d * u * 0.85, hy - u * 0.05], [hx - d * u * 0.4, hy - u * 0.95], [hx + d * u * 0.45, hy - u * 0.7], [hx + d * u * 0.78, hy + u * 0.05], [hx + d * u * 0.35, hy + u * 0.6]]); };
/** A cape hanging from the shoulders and sweeping out toward dir. */
const cape = (b, dir = -1, spread = 1, lift = 0) => {
  const u = b.unit, x = b.head[0], s = b.shoulderY + u * 0.1, gy = b.ground, m = (s + gy) / 2;
  const out = (k) => dir * spread * u * k;
  return smooth([[x - u * 0.9, s], [x - u * 1.3 + Math.min(0, out(1.2)), m - lift * u * 0.5], [x - u * 1.4 + Math.min(0, out(2.6)), gy - u * 0.3 - lift * u * 1.6, 0], [x + out(1.2), gy - lift * u * 1.4], [x + u * 1.4 + Math.max(0, out(2.6)), gy - u * 0.3 - lift * u * 1.6, 0], [x + u * 1.3 + Math.max(0, out(1.2)), m - lift * u * 0.5], [x + u * 0.9, s]]);
};
const hair = (b, dir = -1, len = 2, k = 1) => { const u = b.unit, [hx, hy] = b.head; return smooth([[hx - u * 0.45, hy - u * 0.1], [hx - u * 0.2, hy - u * 0.6], [hx + u * 0.3, hy - u * 0.58], [hx + u * 0.5, hy - u * 0.1], [hx + u * 0.45 + dir * u * 0.3 * k, hy + u * len * 0.6], [hx + dir * u * 1.4 * k, hy + u * len, 0], [hx + dir * u * 0.9 * k, hy + u * len * 0.5], [hx - u * 0.5, hy + u * 0.5]]); };
/** A straight shaft through point p at angle deg (toward the top end), reaching `up` beyond and `down` behind. */
const shaft = (p, deg, up, down) => { const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return { d: `M${r1(p[0] - c * down)} ${r1(p[1] - s * down)}L${r1(p[0] + c * up)} ${r1(p[1] + s * up)}`, top: [p[0] + c * up, p[1] + s * up], low: [p[0] - c * down, p[1] - s * down] }; };
/** Pointed ears at both sides of the head, length k head-units. */
const ears = (b, k = 1, lift = 0.5) => { const u = b.unit, [hx, hy] = b.head; return [-1, 1].map((d) => `M${r1(hx + d * u * 0.3)} ${r1(hy - u * 0.15)}L${r1(hx + d * u * (0.4 + k))} ${r1(hy - u * (0.15 + lift * k))}L${r1(hx + d * u * 0.3)} ${r1(hy + u * 0.25)}Z`).join(''); };
/** A spiked crown sitting on the head. */
const spikeCrown = (b, n = 5, tall = 1) => { const u = b.unit, [hx, hy] = b.head, y0 = hy - u * 0.3; let d = `M${r1(hx - u * 0.5)} ${r1(y0 + u * 0.15)}`; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = hx - u * 0.5 + t * u, L = (i === (n - 1) / 2 ? 1.5 : i % 2 ? 0.9 : 1.15) * tall; d += `L${r1(x - u * 0.08)} ${r1(y0 - u * 0.2)}L${r1(x + (x - hx) * 0.35)} ${r1(y0 - u * L)}L${r1(x + u * 0.08)} ${r1(y0 - u * 0.2)}`; } return d + `L${r1(hx + u * 0.5)} ${r1(y0 + u * 0.15)}Z`; };
/** A fan of tall feathers rising behind the head. */
const featherFan = (b, n = 9, L = 2.2) => { const u = b.unit, [hx, hy] = b.head; let d = ''; for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (i - (n - 1) / 2) * 0.24, len = u * L * (1 - Math.abs(i - (n - 1) / 2) * 0.07); d += taper([[hx + Math.cos(a) * u * 0.3, hy - u * 0.2 + Math.sin(a) * u * 0.3, u * 0.22], [hx + Math.cos(a) * len * 0.6, hy - u * 0.2 + Math.sin(a) * len * 0.6, u * 0.34], [hx + Math.cos(a) * len, hy - u * 0.2 + Math.sin(a) * len, u * 0.08]]); } return d; };
/** Branching antlers rising from the head. */
const antlers = (b, k = 1) => { const u = b.unit * k, [hx, hy] = b.head; return [-1, 1].map((d) => taper([[hx + d * u * 0.3, hy - u * 0.5, u * 0.22], [hx + d * u * 0.8, hy - u * 1.2, u * 0.18], [hx + d * u * 1.0, hy - u * 2.0, u * 0.13], [hx + d * u * 1.5, hy - u * 2.6, u * 0.07]]) + taper([[hx + d * u * 0.75, hy - u * 1.1, u * 0.14], [hx + d * u * 1.5, hy - u * 1.4, u * 0.1], [hx + d * u * 1.9, hy - u * 1.9, u * 0.05]]) + taper([[hx + d * u * 0.98, hy - u * 1.9, u * 0.1], [hx + d * u * 0.7, hy - u * 2.5, u * 0.05]]) + taper([[hx + d * u * 1.25, hy - u * 2.3, u * 0.08], [hx + d * u * 2.0, hy - u * 2.5, u * 0.04]])).join(''); };
/** A ponytail or braid from the back of the head trailing toward dir. */
const tail = (b, dir = -1, len = 2.4, droop = 0.6) => { const u = b.unit, [hx, hy] = b.head; return dome(b) + taper([[hx - dir * u * 0.1, hy - u * 0.5, u * 0.42], [hx + dir * u * len * 0.45, hy - u * 0.2 + droop * u * 0.4, u * 0.34], [hx + dir * u * len, hy + droop * u * len * 0.5, u * 0.1]]); };
const dome = (b, k = 1) => { const u = b.unit, [hx, hy] = b.head; return `M${r1(hx - u * 0.48)} ${r1(hy + u * 0.1)}V${r1(hy - u * 0.15)}Q${r1(hx)} ${r1(hy - u * 0.95 * k)} ${r1(hx + u * 0.48)} ${r1(hy - u * 0.15)}V${r1(hy + u * 0.1)}Z`; };

/** A pointed cowl hugging the head, with a visible neck. */
const peakCowl = (b) => { const u = b.unit, [hx, hy] = b.head; return smooth([[hx - u * 0.75, hy + u * 0.75], [hx - u * 0.95, hy - u * 0.1], [hx - u * 0.45, hy - u * 0.9], [hx - u * 0.1, hy - u * 1.6, 0], [hx + u * 0.45, hy - u * 0.9], [hx + u * 0.9, hy - u * 0.1], [hx + u * 0.7, hy + u * 0.75]]); };
/** A ragged shoulder mantle with pointed ends. */
const mantleOf = (b) => { const u = b.unit, [hx] = b.head, y = b.shoulderY; return smooth([[hx - u * 1.5, y + u * 0.9, 0], [hx - u * 1.3, y - u * 0.2], [hx, y - u * 0.35], [hx + u * 1.3, y - u * 0.2], [hx + u * 1.5, y + u * 0.9, 0], [hx + u * 1.0, y + u * 0.5], [hx + u * 0.7, y + u * 1.2, 0], [hx + u * 0.2, y + u * 0.6], [hx - u * 0.3, y + u * 1.3, 0], [hx - u * 0.7, y + u * 0.6], [hx - u * 1.1, y + u * 1.2, 0]]); };
/** A pale soul wisp: a faceless teardrop with a trailing tail. */
const wisp = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})" opacity=".7"><path d="M0 -8Q5 -6 3 2Q1 10 -4 16Q-1 8 -3 2Q-5 -6 0 -8Z" fill="#d8c0ff" filter="url(#glow)"/><path d="M0 -6Q3 -4 2 2Q0 8 -3 13Q-1 7 -2 2Q-3 -4 0 -6Z" fill="#f4ecff"/></g>`;
/** A ponytail curving down from the back of the head. */
const curlTail = (b) => { const u = b.unit, [hx, hy] = b.head; return dome(b) + taper([[hx + u * 0.3, hy - u * 0.4, u * 0.42], [hx + u * 1.3, hy - u * 0.2, u * 0.36], [hx + u * 1.9, hy + u * 0.7, u * 0.28], [hx + u * 1.6, hy + u * 1.8, u * 0.12]]); };
/** Horns that grow from the head and curve back. */
const hornsOn = (b, k = 1) => { const u = b.unit, [hx, hy] = b.head; return [-1, 1].map((d) => taper([[hx + d * u * 0.35, hy - u * 0.3, u * 0.38], [hx + d * u * 0.9 * k, hy - u * 0.9 * k, u * 0.26], [hx + d * u * 0.7 * k, hy - u * 1.7 * k, u * 0.1]])).join(''); };
/** A horned bone staff top: two curved horns sweeping up from a small skull. */
const boneHorns = (x, y) => taper([[x, y, 2.6], [x - 6, y - 5, 2], [x - 8, y - 12, 1.2], [x - 5, y - 17, 0.4]]) + taper([[x, y, 2.6], [x + 6, y - 5, 2], [x + 8, y - 12, 1.2], [x + 5, y - 17, 0.4]]) + `M${x - 3} ${y + 2}a3 3 0 1 1 6 0v2h-6Z`;
/** A belted tunic shape over the hips, so the figure has a waist and a hem. */
const robeOf = (b) => { const u = b.unit, [hx] = b.head; return `M${r1(hx - u * 0.75)} ${r1(b.waistY)}h${r1(u * 1.5)}L${r1(hx + u * 1.1)} ${r1(b.hipY + u * 1.1)}L${r1(hx + u * 0.4)} ${r1(b.hipY + u * 0.8)}L${r1(hx)} ${r1(b.hipY + u * 1.3)}L${r1(hx - u * 0.4)} ${r1(b.hipY + u * 0.8)}L${r1(hx - u * 1.1)} ${r1(b.hipY + u * 1.1)}Z`; };
/** A great wolf sitting upright, facing right, paws on y = 0. */
const sitWolf = smooth([[-16, 0], [-19, -10], [-15, -22], [-6, -27], [2, -22], [5, -10], [3, 0]]) +
  smooth([[-8, -22], [-4, -36], [4, -45], [12, -46], [17, -40], [16, -28], [12, -16], [8, -4], [0, -2]]) +
  taper([[11, -22, 5.4], [12, -10, 3.8], [13, -1, 3.4]]) + taper([[5, -20, 5.4], [5, -10, 3.8], [6, -1, 3.4]]) + 'M10 -2h7q1.5 0 1.5 2h-8.5ZM3 -2h7q1.5 0 1.5 2h-8.5Z' +
  smooth([[6, -46], [9, -52], [15, -54], [21, -52], [29, -50], [35, -48], [36, -46, 0], [31, -43.5], [22, -42], [13, -39]]) +
  'M9 -51L9 -63L15 -53ZM14 -53L18 -64L20 -52Z' + taper([[-15, -3, 5], [-24, -1, 3.6], [-32, 0, 2.4], [-37, -2, 1.2]]);

const skullD = (x, y, s) => `M${r1(x - 6 * s)} ${r1(y)}a${r1(6 * s)} ${r1(6 * s)} 0 1 1 ${r1(12 * s)} 0v${r1(3 * s)}l${r1(-2 * s)} ${r1(2 * s)}h${r1(-8 * s)}l${r1(-2 * s)} ${r1(-2 * s)}Z`;
const sockets = (x, y, s, col) => `<g fill="${col}"><ellipse cx="${r1(x - 2.4 * s)}" cy="${r1(y + 0.4 * s)}" rx="${r1(1.6 * s)}" ry="${r1(2 * s)}"/><ellipse cx="${r1(x + 2.4 * s)}" cy="${r1(y + 0.4 * s)}" rx="${r1(1.6 * s)}" ry="${r1(2 * s)}"/></g>`;
const tomb = (x, gy, w, h, a = 0, fill = SIL) => path(`M${r1(x - w / 2)} ${gy}V${r1(gy - h + w / 2)}a${r1(w / 2)} ${r1(w / 2)} 0 0 1 ${r1(w)} 0V${gy}Z`, fill, `transform="rotate(${a} ${x} ${gy})"`);
const deadTree = (x, gy, h, fill, dir = 1) => path(taper([[x, gy, h * 0.1], [x + dir * h * 0.05, gy - h * 0.6, h * 0.06], [x - dir * h * 0.05, gy - h, h * 0.02]]) + taper([[x + dir * h * 0.04, gy - h * 0.5, h * 0.04], [x + dir * h * 0.25, gy - h * 0.7, h * 0.025], [x + dir * h * 0.35, gy - h * 0.72, h * 0.012]]) + taper([[x, gy - h * 0.7, h * 0.03], [x - dir * h * 0.2, gy - h * 0.86, h * 0.018], [x - dir * h * 0.24, gy - h * 0.95, h * 0.01]]), fill);
const ghost = (x, y, s, a = 0, col = '#d8c0ff', op = 0.75) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})" opacity="${op}"><path d="M-5 16Q-8 4 -5 -6Q-3 -11 0 -11Q3 -11 5 -6Q8 4 5 16Q3 11 1 16Q-1 11 -3 16Q-4 12 -5 16Z" fill="${col}" filter="url(#glow)"/><path d="M-5 16Q-8 4 -5 -6Q-3 -11 0 -11Q3 -11 5 -6Q8 4 5 16Q3 11 1 16Q-1 11 -3 16Q-4 12 -5 16Z" fill="${col}" opacity=".8"/><ellipse cx="-2" cy="-5" rx="1.1" ry="1.6" fill="#1a0820"/><ellipse cx="2" cy="-5" rx="1.1" ry="1.6" fill="#1a0820"/><ellipse cx="0" cy="0" rx="1.2" ry="2" fill="#1a0820"/></g>`;
const bat = (x, y, s) => `M${r1(x)} ${r1(y)}q${r1(-4 * s)} ${r1(-3 * s)} ${r1(-8 * s)} 0q${r1(2 * s)} 0 ${r1(3 * s)} ${r1(2 * s)}q${r1(2 * s)} ${r1(-2 * s)} ${r1(5 * s)} 0q${r1(3 * s)} ${r1(-2 * s)} ${r1(5 * s)} 0q${r1(1 * s)} ${r1(-2 * s)} ${r1(3 * s)} ${r1(-2 * s)}q${r1(-4 * s)} ${r1(-3 * s)} ${r1(-8 * s)} 0Z`;
const house = (x, gy, w, h) => `M${r1(x)} ${r1(gy)}V${r1(gy - h)}L${r1(x + w / 2)} ${r1(gy - h - w * 0.5)}L${r1(x + w)} ${r1(gy - h)}V${r1(gy)}Z`;
const fireball = (x, y, r) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r * 1.8)}" fill="#ff8a2a" opacity=".35" filter="url(#glow)"/><circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="url(#fire)"/><circle cx="${r1(x - r * 0.2)}" cy="${r1(y - r * 0.2)}" r="${r1(r * 0.45)}" fill="#fff6c4"/>`;
const glowLine = (d, w, glowC, core) => stroke(d, w * 3, glowC, 'opacity=".55" filter="url(#glow)"') + stroke(d, w, core);
const flatRing = (cx, cy, r, sq, glowC, core, n = 8) => `<g transform="translate(${cx} ${cy}) scale(1 ${sq})"><g filter="url(#glow)" opacity=".9">${glyph(0, 0, r, glowC, n)}</g>${glyph(0, 0, r, core, n)}</g>`;
/** A tiny soldier with a helmet, a shield and a spear, for scale. */
const soldier = (x, gy, h) => { const b = biped({ x, ground: gy, h, build: 1.15, stance: 0.5, armL: [0.3, 1.0, 0.7, 1.6], armR: [0.4, 0.4, 0.7, -0.4] }); const u = b.unit, [hx, hy] = b.head; return fig(b) + path(`M${r1(hx - u * 0.6)} ${r1(hy + u * 0.6)}V${r1(hy - u * 0.3)}Q${r1(hx)} ${r1(hy - u * 1.1)} ${r1(hx + u * 0.6)} ${r1(hy - u * 0.3)}V${r1(hy + u * 0.6)}Z`, SIL) + stroke(`M${r1(b.hands.R[0])} ${r1(b.hands.R[1] + u * 1.6)}V${r1(b.hands.R[1] - u * 2.6)}`, Math.max(0.5, u * 0.18)) + circ(b.hands.L[0] - u * 0.2, b.hands.L[1] - u * 0.3, u * 0.75, SIL); };

/** One leaf from (x, y), length s, pointing at angle a (radians). */
const leaf = (x, y, s, a) => { const tx = x + Math.cos(a) * s, ty = y + Math.sin(a) * s, mx = (x + tx) / 2, my = (y + ty) / 2, nx = -Math.sin(a) * s * 0.32, ny = Math.cos(a) * s * 0.32; return `M${r1(x)} ${r1(y)}Q${r1(mx + nx)} ${r1(my + ny)} ${r1(tx)} ${r1(ty)}Q${r1(mx - nx)} ${r1(my - ny)} ${r1(x)} ${r1(y)}Z`; };
/** A ragged leafy crown of blobs with a leafy fringe around (cx, cy). */
const canopy = (R, cx, cy, rx, ry, n, rMin, rMax) => {
  let d = `M${r1(cx - rx * 0.8)} ${r1(cy)}a${r1(rx * 0.8)} ${r1(ry * 0.75)} 0 1 0 ${r1(rx * 1.6)} 0a${r1(rx * 0.8)} ${r1(ry * 0.75)} 0 1 0 ${r1(-rx * 1.6)} 0Z`;
  for (let i = 0; i < n; i++) { const a = between(R, 0, Math.PI * 2), k = 0.55 + R() * 0.45, r = between(R, rMin, rMax) * (1.2 - k * 0.5); d += blobPath(cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k, r); }
  const m = Math.round(n * 1.4);
  for (let i = 0; i < m; i++) { const a = (i / m) * Math.PI * 2 + between(R, -0.1, 0.1), x = cx + Math.cos(a) * rx * 1.02, y = cy + Math.sin(a) * ry * 1.05; d += leaf(x - Math.cos(a) * 2, y - Math.sin(a) * 2, between(R, rMax * 0.6, rMax * 1.0), a + between(R, -0.5, 0.5)); }
  return d;
};
/** A broad background tree: a branching trunk under a ragged leafy crown. */
const bgTree = (R, x, gy, h, fill) => path(taper([[x, gy, h * 0.1], [x, gy - h * 0.55, h * 0.06]]) + taper([[x, gy - h * 0.45, h * 0.04], [x - h * 0.2, gy - h * 0.7, h * 0.02]]) + taper([[x, gy - h * 0.5, h * 0.04], [x + h * 0.22, gy - h * 0.72, h * 0.02]]) + canopy(R, x, gy - h * 0.75, h * 0.32, h * 0.2, 10, h * 0.06, h * 0.1), fill);
/** A wolf standing facing right, paws at y + 20 (scaled by s). */
const wolfP = (x, y, s, flip = 1) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">${solid(smooth([[-28, 0], [-24, -9], [-8, -12], [6, -12], [16, -6], [12, 4], [-10, 6], [-24, 5]]) + taper([[10, -8, 9], [20, -14, 7]]) + 'M16 -20L24 -22L32 -18L38 -15L32 -11L38 -9L28 -7L18 -11Z' + 'M18 -20l1 -8 5 6ZM22 -21l3 -7 3 6Z' + taper([[10, 0, 6], [18, 4, 4.4], [26, 4, 3.4], [32, 6, 2.6]]) + taper([[6, 2, 6], [12, 10, 4.4], [12, 18, 3.4], [16, 20, 2.6]]) + taper([[-20, 2, 7], [-26, 10, 5], [-22, 18, 3.6], [-26, 20, 2.6]]) + taper([[-16, 4, 7], [-26, 8, 5], [-36, 8, 3.6], [-42, 10, 2.6]]) + smooth([[-24, -4], [-36, -12], [-50, -8], [-42, 0], [-28, 2]]), SIL)}</g>`;
/** A tree-giant of bark and root, feet at (x, gy), about 120 tall before scaling by s; arms are [[x, y, w]...] branch limbs. */
const treant = (x, gy, s, o) => {
  const tw = (P, Q, len) => { const a = Math.atan2(P[1] - Q[1], P[0] - Q[0]); return [-0.7, 0, 0.6].map((k) => taper([[P[0], P[1], 2.4], [P[0] + Math.cos(a + k) * len, P[1] + Math.sin(a + k) * len, 0.8]])).join(''); };
  const arm = (pts, fingers = true) => taper(pts) + (fingers ? tw(pts[pts.length - 1], pts[pts.length - 2], 9) : '') + taper([[pts[1][0], pts[1][1], 3], [pts[1][0] + (pts[2][1] - pts[1][1]) * 0.5, pts[1][1] - 8, 1]]);
  const leg = (d) => taper([[d * 7, -44, 15], [d * 11, -24, 12], [d * 13, -6, 11], [d * 14, 0, 12]]) + [[-20, 3], [-6, 6], [10, 4], [22, 2]].map(([dx, dy]) => taper([[d * 14, -2, 7], [d * 14 + dx * 0.5, dy * 0.6, 3.4], [d * 14 + dx, dy, 1]])).join('');
  const torso = smooth([[-13, -40], [-15, -56], [-12, -70], [-16, -80], [-6, -86], [6, -86], [16, -80], [12, -70], [15, -56], [13, -40], [0, -36]]);
  const br = [[[0, -84, 9], [-10, -96, 5], [-20, -106, 2]], [[0, -84, 8], [1, -100, 4], [-2, -114, 1.6]], [[0, -84, 9], [11, -96, 5], [22, -104, 2]], [[-4, -88, 4.4], [-16, -92, 2.2], [-27, -90, 1]], [[4, -88, 4.4], [18, -92, 2.2], [29, -89, 1]]];
  let crown = br.map((pts) => taper(pts) + tw(pts[2], pts[1], 7)).join('');
  const R = rng(o.seed ?? 7);
  crown += canopy(R, 0, -104, 30, 13, 22, 3, 5);
  const body = `<g transform="translate(${x} ${gy}) scale(${s})">${solid(leg(-1) + leg(1) + torso + arm(o.armL, o.fingersL ?? true) + arm(o.armR, o.fingersR ?? true) + crown + (o.extra ?? ''))}</g>`;
  const over = `<g transform="translate(${x} ${gy}) scale(${s})">${stroke('M-8 -44q-2 -12 1 -22q2 -8 -1 -14M7 -42q3 -14 -1 -26M2 -56q-1 -8 2 -14M-10 -30q-1 -10 -3 -18M10 -30q2 -10 3 -16', 0.9, o.bark ?? '#4a3a24', 'opacity=".8"')}${eye(-4.6, -74, 1.5, o.eye ?? '#fff07a')}${eye(4.6, -74, 1.5, o.eye ?? '#fff07a', -1)}${stroke('M-3 -66q3 1.4 6 0', 1, o.eye ?? '#fff07a', 'opacity=".7"')}</g>`;
  return { body, over, at: (px, py) => [x + px * s, gy + py * s] };
};

/* ------------------------------------------------------------------ black */

/** B planeswalker 3: a cowled necromancer in a ragged mantle plants a staff crowned with a grinning skull among leaning graves, his other hand lifted with a violet flame of death magic curling from his palm. */
export function pb3() {
  const R = rng(98303);
  const b = hero(98, 128, 92, { build: 1.0, robe: 1, armL: [1.2, 0.0, 2.1, -1.1], armR: [1.0, 0.7, 1.4, 1.5] });
  const u = b.unit, st = shaft(b.hands.R, -90, 30, 128 - b.hands.R[1]), [lx, ly] = b.hands.L, [tx, ty] = st.top, sk = 0.85;
  return svg(defsB([[0, '#06020c'], [0.6, '#2e1240'], [1, '#6a3a6a']]), [
    rect('url(#sky)'), moon(160, 30, 11, '#e8d8ff', 2.4), ridge(R, 104, 3, 5, '#2a1638'),
    deadTree(24, 116, 60, '#1e0f2a'), deadTree(182, 114, 48, '#1e0f2a', -1),
    tomb(30, 124, 10, 16, -8, '#5a4278'), tomb(48, 122, 8, 12, 6, '#5a4278'), tomb(150, 124, 10, 18, 5, '#5a4278'), tomb(172, 122, 8, 12, -10, '#5a4278'),
    ground(124, '#140a1c'), `<ellipse cx="100" cy="124" rx="90" ry="6" fill="#b080e0" opacity=".25" filter="url(#smoke)"/>`,
    pool('lh', lx, ly - 6, 22, '#c890ff', 0.75), pool('sk', tx, ty - 6, 18, '#b080ff', 0.6),
    g('filter="url(#rim)"', [path(cape(b, -1, 0.3), SIL), fig(b), path(peakCowl(b), SIL), path(mantleOf(b), SIL), stroke(st.d, 2.4), path(skullD(tx, ty - 5 * sk, sk), SIL)]),
    sockets(tx, ty - 5 * sk, sk, '#e0b0ff'), circ(b.head[0] + u * 0.2, b.head[1], 0.8, '#e0b0ff'),
    path(flame(lx, ly - 1, 7, 18, -2), '#b070ff', 'opacity=".55" filter="url(#glow)"'), path(flame(lx, ly - 1, 5, 14, -2), '#d8a8ff'), path(flame(lx, ly - 1, 2.4, 8, -1), '#ffffff'),
    stroke(`M${r1(lx)} ${r1(ly - 14)}q-6 -8 2 -14q6 -6 -2 -12`, 0.8, '#d8b0ff', 'opacity=".6"'),
    specks(R, 26, 10, 20, 190, 120, '#d8b0ff', 0.3, 1),
  ]);
}

/** B planeswalker 4: a vampire lord with a tall spiked collar flings one arm wide to spread his scalloped cape like a bat wing, a thin rapier held low in his other hand, before a gothic castle under a pale moon full of bats. */
export function pb4() {
  const R = rng(98304);
  const b = hero(108, 128, 94, { build: 1.15, stance: 0.9, armL: [1.4, -0.5, 2.9, -0.9], armR: [1.0, 0.9, 2.0, 1.6] });
  const u = b.unit, x = b.head[0], [lx, ly] = b.hands.L, [rx, ry] = b.hands.R, [hx, hy] = b.head, gy = b.ground, sY = b.shoulderY;
  const vcape = smooth([[x + u * 0.8, sY + u * 0.1], [x - u * 0.5, sY - u * 0.2], [lx + u * 0.3, ly - u * 0.25], [lx - u * 0.3, ly + u * 0.3, 0], [lx + u * 0.1, ly + u * 1.3], [lx - u * 0.6, ly + u * 2.2, 0], [lx + u * 0.4, ly + u * 3.0], [lx - u * 0.3, ly + u * 4.0, 0], [lx + u * 0.9, ly + u * 4.6], [x - u * 2.2, gy - u * 0.2, 0], [x - u * 0.9, gy - u * 0.9], [x + u * 0.4, b.hipY]]);
  const collar = [-1, 1].map((d) => `M${r1(hx + d * u * 0.3)} ${r1(sY + u * 0.1)}L${r1(hx + d * u * 1.15)} ${r1(hy - u * 1.0)}L${r1(hx + d * u * 0.8)} ${r1(hy - u * 0.1)}L${r1(hx + d * u * 0.9)} ${r1(sY - u * 0.05)}Z`).join('');
  const peak = `M${r1(hx - u * 0.42)} ${r1(hy - u * 0.2)}Q${r1(hx - u * 0.4)} ${r1(hy - u * 0.62)} ${r1(hx)} ${r1(hy - u * 0.6)}Q${r1(hx + u * 0.4)} ${r1(hy - u * 0.62)} ${r1(hx + u * 0.42)} ${r1(hy - u * 0.2)}L${r1(hx)} ${r1(hy - u * 0.05)}Z`;
  const castle = 'M10 110V70h6v-6h4v6h4v-6h4v6h6V50l6 -12 6 12v60ZM150 110V62h8V40l6 -14 6 14v22h8V54l5 -10 5 10v56Z';
  return svg(defsB([[0, '#0a0214'], [0.55, '#3a1448'], [1, '#7a3a68']]), [
    rect('url(#sky)'), moon(132, 34, 16, '#f0e0ff', 2.2), path(castle, '#2a1236'), path('M40 110V86h110v24Z', '#2a1236'),
    path(bat(40, 26, 1.1) + bat(62, 18, 0.8) + bat(172, 22, 1) + bat(186, 40, 0.7) + bat(24, 44, 0.7) + bat(112, 14, 0.7), '#1a0822'),
    ground(116, '#1a0a22'), path('M-6 128H206V146H-6Z', '#100616'), pool('fl', 100, 120, 70, '#c070c0', 0.25),
    g('filter="url(#rim)"', [path(vcape, SIL), fig(b), path(collar, SIL), path(peak, SIL), path(blade(rx, ry, 62, 34, 1.6), SIL), stroke(`M${r1(rx - 3)} ${r1(ry + 2.6)}L${r1(rx + 3)} ${r1(ry - 2.6)}`, 1.4)]),
    stroke('M' + [[0.35, 0.5], [0.55, 1.6], [0.35, 2.7], [0.7, 3.6]].map(([a, k]) => `${r1(lx + u * a)} ${r1(ly + u * k)}`).join('L'), 0.6, '#d8a8ff', 'opacity=".45"'),
    circ(hx + u * 0.16, hy - u * 0.05, 0.9, '#ff3a5a', 'filter="url(#glow)"'), circ(hx + u * 0.16, hy - u * 0.05, 0.6, '#ffd0d8'), circ(hx - u * 0.2, hy - u * 0.05, 0.6, '#ffd0d8'),
    stroke(`M${r1(rx + 3)} ${r1(ry + 6)}L${r1(rx + 16)} ${r1(ry + 28)}`, 0.6, '#ffffff', 'opacity=".7"'),
    specks(R, 20, 0, 0, 200, 110, '#f0d8ff', 0.3, 0.9),
  ]);
}

/** B planeswalker 5: a hooded, masked shadow assassin lunges low across a moonlit rooftop, one dagger reversed high behind her and the other thrust forward, a long scarf and trails of violet shadow streaming behind. */
export function pb5() {
  const R = rng(98305);
  const b = hero(98, 126, 82, { build: 0.95, stance: 2.0, armL: [1.3, -0.7, 2.3, -1.9], armR: [1.4, 0.2, 2.9, 0.3] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R, [hx, hy] = b.head;
  const hood = smooth([[hx - u * 0.55, hy + u * 0.75], [hx - u * 0.9, hy - u * 0.1], [hx - u * 1.5, hy - u * 0.9, 0], [hx - u * 0.2, hy - u * 0.9], [hx + u * 0.6, hy - u * 0.55], [hx + u * 0.75, hy + u * 0.15], [hx + u * 0.4, hy + u * 0.7]]);
  const scarf = taper([[hx - u * 0.2, b.shoulderY - u * 0.2, u * 0.6], [hx - u * 2.2, b.shoulderY - u * 0.8, u * 0.5], [hx - u * 3.6, b.shoulderY - u * 0.2, u * 0.4], [hx - u * 5.0, b.shoulderY - u * 1.2, u * 0.1]]);
  const roofs = 'M-6 126L10 108L30 108L44 126ZM140 126L150 100H170L186 126ZM176 98v-10h6v10Z';
  return svg(defsB([[0, '#06030e'], [0.55, '#28123e'], [1, '#5e2e6e']]), [
    rect('url(#sky)'), moon(64, 40, 22, '#ecdcff', 1.6), path(cloud(150, 30, 26) + cloud(30, 70, 18), '#3a1e4a', 'opacity=".7"'),
    path('M-6 100h20v-14h10v14h16v-22h12v22h120v40H-6Z', '#1e0e2a'), path(roofs, '#24112f'),
    path('M30 140L50 122H170L190 140Z', '#120818'), stroke('M50 122H170', 1, '#9a6ab8', 'opacity=".7"'),
    path(taper([[hx - u * 0.5, b.waistY, u * 1.4], [hx - u * 3, b.waistY - u * 0.4, u * 1.1], [hx - u * 5.4, b.waistY + u * 0.2, u * 0.4]]) + taper([[hx - u * 0.5, b.hipY + u * 1, u * 1.2], [hx - u * 3.4, b.hipY + u * 1.4, u * 0.7], [hx - u * 5.8, b.hipY + u * 0.8, u * 0.2]]), '#9050d0', 'opacity=".45" filter="url(#smoke)"'),
    g('filter="url(#rim)"', [path(scarf, SIL), fig(b), path(hood, SIL), path(blade(lx, ly, -128, 17, 2.4), SIL), path(blade(rx, ry, 8, 19, 2.4), SIL), stroke(`M${r1(lx - 2)} ${r1(ly - 2)}L${r1(lx + 2)} ${r1(ly + 2)}M${r1(rx)} ${r1(ry - 3)}V${r1(ry + 3)}`, 1.4)]),
    path(`M${r1(hx + u * 0.05)} ${r1(hy - u * 0.12)}h${r1(u * 0.6)}l${r1(-u * 0.1)} ${r1(u * 0.14)}h${r1(-u * 0.5)}Z`, '#e8c0ff', 'filter="url(#soft)"'), path(`M${r1(hx + u * 0.05)} ${r1(hy - u * 0.12)}h${r1(u * 0.6)}l${r1(-u * 0.1)} ${r1(u * 0.14)}h${r1(-u * 0.5)}Z`, '#ffffff'),
    stroke(`M${r1(rx + 3)} ${r1(ry + 0.6)}L${r1(rx + 20)} ${r1(ry + 3)}`, 0.6, '#ffffff', 'opacity=".8"'), stroke(`M${r1(lx - 2)} ${r1(ly - 3)}L${r1(lx - 11)} ${r1(ly - 14)}`, 0.6, '#ffffff', 'opacity=".8"'),
    stroke(`M${r1(rx + 24)} ${r1(ry - 8)}q-10 6 -24 4M${r1(rx + 22)} ${r1(ry + 10)}q-10 -4 -22 -4`, 0.7, '#e0c0ff', 'opacity=".5"'),
    specks(R, 24, 0, 0, 200, 100, '#f0e0ff', 0.3, 0.9),
  ]);
}

/** B planeswalker 6: a death-priestess in a tall crescent headdress grips a great scythe upright beside her while lifting her other hand, drawing pale souls up out of the graves of a ruined cathedral into a violet rune circle. */
export function pb6() {
  const R = rng(98306);
  const b = hero(92, 128, 92, { build: 0.95, robe: 1, armL: [1.2, -0.3, 1.9, -1.6], armR: [1.1, 0.4, 1.7, 0.9] });
  const u = b.unit, [lx, ly] = b.hands.L, [hx, hy] = b.head, sc = shaft(b.hands.R, -90, 44, 128 - b.hands.R[1]), [tx, ty] = sc.top;
  const scy = `M${r1(tx + 1)} ${r1(ty + 1)}C${r1(tx + 14)} ${r1(ty - 8)} ${r1(tx + 34)} ${r1(ty - 2)} ${r1(tx + 44)} ${r1(ty + 16)}C${r1(tx + 32)} ${r1(ty + 4)} ${r1(tx + 16)} ${r1(ty + 2)} ${r1(tx + 1)} ${r1(ty + 6)}Z`;
  const cres = `M${r1(hx - u * 0.45)} ${r1(hy - u * 0.3)}C${r1(hx - u * 1.4)} ${r1(hy - u * 0.9)} ${r1(hx - u * 1.3)} ${r1(hy - u * 2.0)} ${r1(hx - u * 0.9)} ${r1(hy - u * 2.4)}C${r1(hx - u * 0.9)} ${r1(hy - u * 1.5)} ${r1(hx - u * 0.4)} ${r1(hy - u * 1.0)} ${r1(hx)} ${r1(hy - u * 1.0)}C${r1(hx + u * 0.4)} ${r1(hy - u * 1.0)} ${r1(hx + u * 0.9)} ${r1(hy - u * 1.5)} ${r1(hx + u * 0.9)} ${r1(hy - u * 2.4)}C${r1(hx + u * 1.3)} ${r1(hy - u * 2.0)} ${r1(hx + u * 1.4)} ${r1(hy - u * 0.9)} ${r1(hx + u * 0.45)} ${r1(hy - u * 0.3)}Z`;
  const arches = 'M8 124V58a14 14 0 0 1 28 0v66h-6V60a8 8 0 0 0 -16 0v64ZM160 124V54a14 14 0 0 1 28 0v70h-6V56a8 8 0 0 0 -16 0v68Z';
  const souls = [[40, 108, 0.7, -10], [56, 92, 0.8, 14], [150, 110, 0.7, 10], [138, 92, 0.8, -12], [70, 62, 0.75, 20], [44, 66, 0.6, -6]];
  return svg(defsB([[0, '#08020e'], [0.55, '#34163e'], [1, '#704070']]), [
    rect('url(#sky)'), path(arches, '#2c1838'), path('M36 60h124v-4H36Z', '#2c1838', 'opacity=".7"'),
    `<g filter="url(#glow)" opacity=".7">${glyph(lx + 8, ly - 8, 22, '#b070ff', 10)}</g>`, glyph(lx + 8, ly - 8, 22, '#e0c0ff', 10),
    ground(124, '#160a1e'), tomb(36, 126, 10, 15, -10, '#2a1834'), tomb(150, 126, 10, 16, 8, '#2a1834'), tomb(170, 126, 8, 11, -6, '#2a1834'),
    ...souls.map(([x, y, s, a]) => stroke(`M${x} ${y + 12}Q${r1((x + lx) / 2)} ${r1(y + 20)} ${r1(lx)} ${r1(ly - 10)}`, 0.6, '#e0c8ff', 'opacity=".35"')),
    ...souls.map(([x, y, s]) => wisp(x, y, s)),
    pool('lh', lx, ly - 4, 16, '#d0a0ff', 0.8),
    g('filter="url(#rim)"', [fig(b), path(hair(b, -1, 3.4, 0.9), SIL), path(spikeCrown(b, 5, 0.5), SIL), stroke(sc.d, 2.4), path(scy, SIL)]),
    path(`M${r1(hx - u * 0.9)} ${r1(hy - u * 2.1)}A${r1(u * 1.0)} ${r1(u * 1.0)} 0 0 0 ${r1(hx + u * 0.9)} ${r1(hy - u * 2.1)}A${r1(u * 0.8)} ${r1(u * 0.7)} 0 0 1 ${r1(hx - u * 0.9)} ${r1(hy - u * 2.1)}Z`, '#e8d0ff', 'filter="url(#soft)"'),
    
    stroke(`M${r1(tx + 4)} ${r1(ty + 4.4)}C${r1(tx + 16)} ${r1(ty + 1)} ${r1(tx + 32)} ${r1(ty + 4)} ${r1(tx + 43)} ${r1(ty + 15)}`, 0.7, '#ffffff', 'opacity=".75"'),
    specks(R, 26, 10, 10, 190, 120, '#e0c0ff', 0.3, 1),
  ]);
}

/** B planeswalker 7: a skull-faced lich queen in a tall spiked crown floats above a ruined town with both arms raised, a bone scepter in one hand, commanding a vast storm of ghosts that wheels through the violet sky around a great rune circle. */
export function pb7() {
  const R = rng(98307);
  const b = hero(100, 112, 80, { build: 1.0, robe: 1, armL: [1.2, -0.9, 1.9, -2.2], armR: [1.2, -0.6, 2.3, -1.6] });
  const u = b.unit, [lx, ly] = b.hands.L, [hx, hy] = b.head, sp = shaft(b.hands.R, -60, 18, 10), [tx, ty] = sp.top;
  const hem = `M${r1(hx - u * 1.6)} ${r1(b.ground - u * 0.2)}l${r1(u * 0.4)} ${r1(u * 1.4)}l${r1(u * 0.4)} ${r1(-u * 0.9)}l${r1(u * 0.5)} ${r1(u * 1.6)}l${r1(u * 0.5)} ${r1(-u * 1.3)}l${r1(u * 0.5)} ${r1(u * 1.5)}l${r1(u * 0.4)} ${r1(-u * 1.1)}l${r1(u * 0.5)} ${r1(u * 1.2)}l${r1(u * 0.3)} ${r1(-u * 2.4)}Z`;
  const ring = Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2, rr = 76 + (i % 3) * 6; return [100 + Math.cos(a) * rr, 52 + Math.sin(a) * rr * 0.5, 0.55 + (i % 2) * 0.2, (a * 180) / Math.PI + 90]; }).filter(([x, y]) => y < 96 && x > 6 && x < 194);
  const ruins = path(house(8, 136, 10, 8) + house(22, 136, 8, 6) + 'M34 136v-16h4v6h3v10Z' + house(158, 136, 10, 8) + house(172, 136, 8, 7) + 'M186 136v-14h4v14Z', '#24122e');
  return svg(defsB([[0, '#040108'], [0.5, '#2c103e'], [1, '#6a3a78']]), [
    rect('url(#sky)'), pool('sky', 100, 52, 100, '#a060e0', 0.4),
    `<g filter="url(#glow)" opacity=".8">${glyph(100, 50, 56, '#b070ff', 14)}</g>`, glyph(100, 50, 56, '#e8d0ff', 14), vortex(100, 50, 90, '#d8b0ff', 9, 1.2),
    ...ring.map(([x, y, s, a]) => ghost(r1(x), r1(y), s, r1(a), '#e0c8ff', 0.7)), ghost(30, 98, 0.6, -20), ghost(172, 96, 0.6, 20),
    peaks(R, 130, 4, 10, 8, '#2a1438'), ground(134, '#140a1c'), ruins, specks(R, 8, 6, 124, 194, 134, '#d8a0ff', 0.3, 0.7),
    beam(lx, ly, 52, 6, 1, 10, '#e0c0ff', 0.25), beam(tx, ty, 160, 12, 1, 10, '#e0c0ff', 0.25), pool('lq', 100, 70, 40, '#c890ff', 0.4),
    g('filter="url(#rim)"', [fig(b), path(hem, SIL), path(spikeCrown(b, 7, 1.2), SIL), stroke(sp.d, 2.2), path(skullD(tx, ty - 3, 0.5), SIL)]),
    sockets(hx, hy - u * 0.05, u * 0.12, '#f0d8ff'), sockets(tx, ty - 3, 0.5, '#e0b0ff'),
    pool('lh', lx, ly, 12, '#f0d8ff', 0.9), path(sparkle(lx, ly - 1, 5), '#ffffff'),
    sparkles(R, 14, 10, 0, 190, 100, '#ffffff', 1.6), specks(R, 30, 0, 0, 200, 110, '#e8d0ff', 0.3, 1),
  ]);
}

/* ------------------------------------------------------------------ red */

/** R planeswalker 2: a scrappy goblin pyromancer with huge pointed ears and a hooked nose grins as he holds a crackling fireball overhead, leaning on a crooked stick by his campfire in a red-lit canyon. */
export function pr2() {
  const R = rng(98402);
  const gob = smooth([[0, -1.0], [0.55, -0.9], [0.78, -0.5], [2.8, -1.0, 0], [0.9, 0.25], [1.7, 0.5, 0], [0.75, 0.62], [0.35, 0.95], [0, 1.0], [-0.35, 0.95], [-0.75, 0.55], [-0.9, 0.25], [-2.8, -1.0, 0], [-0.78, -0.5], [-0.55, -0.9]].map(([px, py, t]) => [px * 1.5, py * 1.4 - 0.35, t]));
  const b = hero(96, 126, 72, { build: 1.15, stance: 1.1, head: gob, armL: [1.0, 0.5, 1.4, 1.6], armR: [0.9, -1.0, 1.1, -2.6] });
  const u = b.unit, [rx, ry] = b.hands.R, st = shaft(b.hands.L, -96, 14, 26), [hx, hy] = b.head;
  return svg(defsR([[0, '#1a0806'], [0.55, '#7a2412'], [1, '#f08a3a']]), [
    rect('url(#sky)'), path('M-6 140V40L20 30L34 60L40 100L44 140ZM206 140V30L180 44L170 76L160 110L156 140Z', '#3a140c'), ridge(R, 108, 3, 4, '#5a2010'),
    ground(126, '#2a0e08'), pool('cf', 146, 120, 34, '#ffa040', 0.6),
    path(taper([[134, 126, 2.6], [158, 120, 2]]) + taper([[158, 126, 2.6], [134, 120, 2]]), SIL), path(flames(R, 5, 140, 152, 122, 8, 16, 3, 5), 'url(#fire)'),
    pool('fb', rx, ry - 8, 30, '#ffb040', 0.7),
    g('filter="url(#rim)"', [fig(b), stroke(st.d, 2.2), stroke(`M${r1(st.top[0])} ${r1(st.top[1])}q-3 -2 -2 -6`, 1.8)]),
    fireball(rx, ry - 9, 7), path(flames(R, 4, rx - 5, rx + 5, ry - 13, 6, 10, 2, 3), 'url(#fire)'),
    circ(hx + u * 0.35, hy - u * 0.3, 1.1, '#ffe070', 'filter="url(#glow)"'), circ(hx + u * 0.35, hy - u * 0.3, 0.7, '#fff6c0'), stroke(`M${r1(hx + u * 0.05)} ${r1(hy + u * 0.3)}q${r1(u * 0.3)} ${r1(u * 0.2)} ${r1(u * 0.6)} 0`, 0.7, '#ffc070'),
    specks(R, 30, rx - 30, 20, rx + 40, 120, '#ffd080', 0.3, 1),
  ]);
}

/** R planeswalker 3: a sword-dancer with a long streaming ponytail and flowing sashes spins in mid-dance on a sunset dune, one curved sword swept high and the other thrust out, each blade trailing a ribbon of flame. */
export function pr3() {
  const R = rng(98403);
  const b = hero(98, 128, 90, { build: 0.95, stance: 1.5, armL: [1.3, -0.6, 2.3, -1.9], armR: [1.4, 0.1, 2.9, -0.2] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R, x = b.head[0];
  const sashes = taper([[x + u * 0.5, b.waistY + u * 0.2, u * 0.4], [x - u * 1.8, b.waistY + u * 0.9, u * 0.35], [x - u * 2.6, b.waistY + u * 0.6, u * 0.15]]) + taper([[x + u * 0.5, b.waistY + u * 0.4, u * 0.35], [x - u * 1.4, b.hipY + u * 1.6, u * 0.3], [x - u * 2.4, b.hipY + u * 1.2, u * 0.1]]);
  const swL = `M${r1(lx)} ${r1(ly)}Q${r1(lx - 14)} ${r1(ly - 4)} ${r1(lx - 22)} ${r1(ly - 22)}Q${r1(lx - 10)} ${r1(ly - 8)} ${r1(lx + 1.2)} ${r1(ly - 2)}Z`;
  const swR = `M${r1(rx)} ${r1(ry - 1)}Q${r1(rx + 16)} ${r1(ry - 6)} ${r1(rx + 28)} ${r1(ry + 2)}Q${r1(rx + 14)} ${r1(ry + 0.2)} ${r1(rx)} ${r1(ry + 1.4)}Z`;
  const trail = `M${r1(lx - 22)} ${r1(ly - 22)}C${r1(lx - 6)} ${r1(ly - 44)} ${r1(rx + 10)} ${r1(ry - 50)} ${r1(rx + 28)} ${r1(ry + 2)}`;
  return svg(defsR([[0, '#2a0a10'], [0.5, '#a0301a'], [1, '#ffb050']]), [
    rect('url(#sky)'), circ(150, 96, 22, '#ffd890', 'filter="url(#glow)"'), circ(150, 96, 16, '#ffe8b0'),
    path('M-6 112Q40 98 90 108Q140 118 206 104V146H-6Z', '#8a3a1a'), path('M-6 124Q60 112 120 122Q170 130 206 120V146H-6Z', '#4a1a0c'),
    stroke(trail, 5, '#ff7a1a', 'opacity=".45" filter="url(#glow)"'), stroke(trail, 1.6, '#ffd070', 'opacity=".9"'),
    stroke(`M${r1(rx + 26)} ${r1(ry + 2)}Q${r1(rx + 6)} ${r1(ry + 18)} ${r1(rx - 20)} ${r1(ry + 12)}`, 4, 'url(#fire)', 'opacity=".8"'), stroke(`M${r1(lx - 22)} ${r1(ly - 22)}Q${r1(lx - 30)} ${r1(ly + 4)} ${r1(lx - 16)} ${r1(ly + 24)}`, 4, 'url(#fire)', 'opacity=".8"'),
    g('filter="url(#rim)"', [fig(b), path(curlTail(b), SIL), path(swL, SIL), path(swR, SIL), stroke(`M${r1(lx - 1)} ${r1(ly + 3)}L${r1(lx + 2)} ${r1(ly - 3)}M${r1(rx)} ${r1(ry - 3)}V${r1(ry + 3)}`, 1.3)]),
    stroke(`M${r1(lx - 3)} ${r1(ly - 3)}Q${r1(lx - 11)} ${r1(ly - 8)} ${r1(lx - 20)} ${r1(ly - 20)}`, 0.6, '#fff0c0', 'opacity=".8"'), stroke(`M${r1(rx + 3)} ${r1(ry - 1)}Q${r1(rx + 14)} ${r1(ry - 4)} ${r1(rx + 26)} ${r1(ry + 1.6)}`, 0.6, '#fff0c0', 'opacity=".8"'),
    path(flames(R, 3, lx - 26, lx - 18, ly - 18, 6, 10, 2, 3) + flames(R, 3, rx + 24, rx + 32, ry + 4, 6, 10, 2, 3), 'url(#fire)'),
    specks(R, 30, 0, 10, 200, 128, '#ffd080', 0.3, 1),
  ]);
}

/** R planeswalker 4: a horned dragon-blooded warrior with leathery wings and a long tail hefts a great double-bitted axe onto his shoulder, his other fist wreathed in fire, on a lava-streaked ridge below smoking volcanoes. */
export function pr4() {
  const R = rng(98404);
  const b = hero(96, 128, 90, { build: 1.3, stance: 1.2, armL: [1.2, 0.3, 2.3, 0.4], armR: [1.1, -0.1, 0.6, -1.5] });
  const u = b.unit, [lx, ly] = b.hands.L, ax = shaft(b.hands.R, -112, 20, 30), [tx, ty] = ax.top, sY = b.shoulderY, x = b.head[0];
  const axeHead = `<path d="M-2 -4H2V4H-2ZM-2 -3C-6 -3 -10 -7 -12 -11C-15 -5 -15 5 -12 11C-10 7 -6 3 -2 3ZM2 -3C6 -3 10 -7 12 -11C15 -5 15 5 12 11C10 7 6 3 2 3Z" transform="translate(${r1(ax.top[0] + Math.cos(-112 * Math.PI / 180) * -5)} ${r1(ax.top[1] + Math.sin(-112 * Math.PI / 180) * -5)}) rotate(-112)" fill="${SIL}"/>`;
  const wL = membraneWing(x - u * 0.5, sY, 50, 26, -1), wR = membraneWing(x + u * 0.5, sY, 40, 24, 1), wings = wL.skin + wR.skin;
  const dtail = taper([[x - u * 0.4, b.hipY + u * 0.3, u * 0.7], [x - u * 2.4, b.hipY + u * 1.8, u * 0.5], [x - u * 3.6, b.ground - u * 0.3, u * 0.3], [x - u * 5.0, b.ground - u * 0.6, u * 0.08]]);
  return svg(defsR([[0, '#160406'], [0.55, '#6a1a0e'], [1, '#e8682a']]), [
    rect('url(#sky)'), path('M20 104L48 60L56 64L84 104ZM120 104L156 48L164 52L196 104Z', '#3a120c'), path(`M48 60l4 -6 4 10ZM156 48l4 -6 4 10Z`, '#ff7a2a'),
    path(cloud(52, 46, 20) + cloud(160, 32, 24), '#2a0e0e', 'opacity=".8"'), pool('v1', 52, 56, 18, '#ff8a2a', 0.6), pool('v2', 160, 46, 20, '#ff8a2a', 0.6),
    ground(112, '#2a0c08'), stroke('M10 140Q40 124 60 128T110 118T190 124', 2.4, '#ff8a2a', 'opacity=".8" filter="url(#glow)"'), stroke('M10 140Q40 124 60 128T110 118T190 124', 0.9, '#ffe0a0'),
    path(wings, '#120606', 'stroke="#ff9a4a" stroke-width=".7"'), g('filter="url(#rim)"', [solid(dtail, SIL), fig(b), path(hornsOn(b, 0.9), SIL), stroke(ax.d, 2.6), axeHead]),
    stroke(wL.bones + wR.bones, 0.9, '#ff9a4a', 'opacity=".6"'), circ(x + u * 0.2, b.head[1] - u * 0.05, 0.9, '#ffe070'),
    pool('fist', lx, ly, 14, '#ffa040', 0.8), path(flames(R, 5, lx - 4, lx + 4, ly + 1, 7, 13, 2, 3.4), 'url(#fire)'),
    specks(R, 40, 0, 10, 200, 130, '#ffc070', 0.3, 1.1),
  ]);
}

/** R planeswalker 5: a sorceress with hair of living flame raises one hand high and stretches the other wide, spinning a ring of fire and orbiting fireballs around herself as red lightning cracks the storm above. */
export function pr5() {
  const R = rng(98405);
  const b = hero(100, 126, 86, { build: 0.95, robe: 0.7, armL: [1.2, -0.9, 1.6, -2.3], armR: [1.3, 0.0, 2.6, -0.6] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R, [hx, hy] = b.head;
  const ringD = `M30 ${r1(b.waistY)}A70 18 0 1 0 170 ${r1(b.waistY)}A70 18 0 1 0 30 ${r1(b.waistY)}`;
  const backRing = `M30 ${r1(b.waistY)}A70 18 0 0 1 170 ${r1(b.waistY)}`, frontRing = `M170 ${r1(b.waistY)}A70 18 0 0 1 30 ${r1(b.waistY)}`;
  return svg(defsR([[0, '#120408'], [0.5, '#6a1410'], [1, '#e86a2a']]), [
    rect('url(#sky)'), path(cloud(30, 14, 40) + cloud(170, 12, 46) + cloud(100, 0, 40), '#2a0a0a', 'opacity=".85"'),
    zap(bolt(lx, ly - 4, 40, -2, 98451, 6, 7), 1.3, '#ff5a2a', '#ffe0b0'), zap(bolt(lx, ly - 4, 150, -2, 98452, 6, 7), 1.1, '#ff5a2a', '#ffe0b0'),
    peaks(R, 112, 6, 20, 6, '#3a120c'), ground(126, '#240a08'), pool('aur', 100, 74, 70, '#ff7a2a', 0.4),
    stroke(backRing, 6, '#ff6a1a', 'opacity=".5" filter="url(#glow)"'), stroke(backRing, 2, '#ffc060'),
    pool('hr', hx, hy - 8, 22, '#ff8a2a', 0.7), path(flames(R, 9, hx - u * 0.9, hx + u * 0.9, hy + u * 0.6, 16, 30, 4, 7), 'url(#fire)', 'transform="rotate(-10 ' + r1(hx) + ' ' + r1(hy) + ')"'),
    g('filter="url(#rim)"', [fig(b), path(hair(b, -1, 1.6, 0.8), SIL)]),
    stroke(frontRing, 6, '#ff6a1a', 'opacity=".55" filter="url(#glow)"'), stroke(frontRing, 2.2, '#ffd070'), stroke(frontRing, 0.7, '#fff6d0'),
    fireball(lx, ly - 4, 5), pool('rh', rx, ry, 12, '#ffb040', 0.9),
    fireball(36, b.waistY - 14, 4), fireball(166, b.waistY + 14, 4.5), fireball(150, b.waistY - 16, 3), fireball(56, b.waistY + 16, 3.4),
    specks(R, 40, 10, 20, 190, 126, '#ffd080', 0.3, 1.1),
  ]);
}

/** R planeswalker 6: a volcano-shaman in a bone mask and a tall fan of feathers raises a horned bone staff on the crater rim, calling up a roaring eruption behind him while his other hand pulls a river of lava from the rock. */
export function pr6() {
  const R = rng(98406);
  const b = hero(78, 124, 86, { build: 1.15, stance: 1.0, armL: [1.0, 0.6, 1.9, 1.4], armR: [1.1, -0.2, 1.5, -1.0] });
  const u = b.unit, [lx, ly] = b.hands.L, st = shaft(b.hands.R, -88, 26, 124 - b.hands.R[1]), [tx, ty] = st.top, [hx, hy] = b.head;
  const staffTop = `M${r1(tx)} ${r1(ty + 2)}C${r1(tx - 8)} ${r1(ty - 2)} ${r1(tx - 8)} ${r1(ty - 10)} ${r1(tx - 4)} ${r1(ty - 14)}C${r1(tx - 4)} ${r1(ty - 8)} ${r1(tx - 2)} ${r1(ty - 4)} ${r1(tx)} ${r1(ty - 3)}C${r1(tx + 2)} ${r1(ty - 4)} ${r1(tx + 5)} ${r1(ty - 8)} ${r1(tx + 5)} ${r1(ty - 14)}C${r1(tx + 9)} ${r1(ty - 10)} ${r1(tx + 8)} ${r1(ty - 2)} ${r1(tx + 1)} ${r1(ty + 2)}Z`;
  const charms = stroke(`M${r1(tx - 3)} ${r1(ty + 4)}v6M${r1(tx + 3)} ${r1(ty + 4)}v8`, 0.6) + circ(tx - 3, ty + 11, 1.2, SIL) + circ(tx + 3, ty + 13, 1.2, SIL);
  return svg(defsR([[0, '#140404'], [0.5, '#5a140c'], [1, '#d85a24']]), [
    rect('url(#sky)'), path(cloud(150, 18, 50) + cloud(120, 6, 40) + cloud(186, 34, 30), '#2a0c0a', 'opacity=".9"'),
    path('M96 124L134 50H160L198 124Z', '#3a140c'), pool('cr', 147, 50, 40, '#ffa040', 0.8),
    path(flames(R, 9, 136, 158, 54, 18, 40, 4, 8), 'url(#fire)'), ...[[120, 30, 3], [176, 22, 2.6], [104, 50, 2.2], [190, 50, 2]].map(([x, y, r]) => fireball(x, y, r)),
    stroke('M140 54Q136 80 120 96T104 124M154 54Q160 84 176 104T190 124', 3, '#ff7a1a', 'opacity=".8" filter="url(#glow)"'), stroke('M140 54Q136 80 120 96T104 124M154 54Q160 84 176 104T190 124', 1, '#ffe0a0'),
    ground(124, '#2a0c08'), path('M-6 126L20 114L60 112L100 118L130 126V146H-6Z', '#1e0806'),
    stroke(`M${r1(lx + 2)} ${r1(ly + 4)}Q${r1(lx - 14)} ${r1(ly + 24)} ${r1(lx - 6)} 132`, 9, '#ff6a1a', 'opacity=".6" filter="url(#glow)"'), stroke(`M${r1(lx + 2)} ${r1(ly + 4)}Q${r1(lx - 14)} ${r1(ly + 24)} ${r1(lx - 6)} 132`, 4.5, 'url(#fire)'), pool('pool', lx - 6, 132, 16, '#ff8a2a', 0.8),
    g('filter="url(#rim)"', [path(featherFan(b, 9, 2.4), SIL), fig(b), path(cape(b, -1, 0.6), SIL), stroke(st.d, 2.4), path(boneHorns(tx, ty), SIL), charms, path(robeOf(b), SIL)]),
    path(`M${r1(hx - u * 0.32)} ${r1(hy - u * 0.15)}h${r1(u * 0.22)}v${r1(u * 0.12)}h${r1(-u * 0.22)}ZM${r1(hx + u * 0.1)} ${r1(hy - u * 0.15)}h${r1(u * 0.22)}v${r1(u * 0.12)}h${r1(-u * 0.22)}Z`, '#ffd070'),
    stroke(`M${r1(hx - u * 0.3)} ${r1(hy + u * 0.35)}h${r1(u * 0.6)}M${r1(hx)} ${r1(hy - u * 0.5)}v${r1(u * 0.25)}`, 0.5, '#ffb050', 'opacity=".8"'),
    pool('st', tx, ty - 6, 12, '#ffc060', 0.8), pool('lh', lx, ly, 10, '#ffa040', 0.8),
    specks(R, 40, 0, 0, 200, 126, '#ffc070', 0.3, 1.2),
  ]);
}

/** R planeswalker 7+: a burning titan-mage in a crown of flame towers over a tiny walled city, one arm thrust up to tear open the sky into a wheel of fire and the other flung out as meteors streak down onto the hills. */
export function pr7() {
  const R = rng(98407);
  const b = hero(100, 138, 108, { build: 1.35, stance: 1.0, armL: [1.2, -1.0, 1.5, -2.5], armR: [1.4, -0.3, 2.7, -0.9] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R, [hx, hy] = b.head;
  const meteors = [[24, 40, 44, 108], [176, 30, 158, 112], [140, 10, 186, 96], [60, 16, 18, 96]];
  const city = path('M2 140v-10h4v-4h4v4h6v-8l4 -4 4 4v8h6v10ZM150 140v-12h6v-6l4 -4 4 4v6h6v-8h4v8h6v12ZM176 140v-14l3 -4 3 4v14Z', '#3a120c');
  return svg(defsR([[0, '#1a0404'], [0.5, '#8a240e'], [1, '#ffa040']]), [
    rect('url(#sky)'), pool('sky', lx, ly, 80, '#ffd070', 0.6), `<g filter="url(#glow)">${glyph(lx, ly, 34, '#ff6a1a', 12)}</g>`, glyph(lx, ly, 34, '#ffe0a0', 12), rays(lx, ly, 36, 140, 28, '#ffd080', 1.4, 0.5),
    ...meteors.map(([x0, y0, x1, y1]) => stroke(`M${x0} ${y0}L${x1} ${y1}`, 4, '#ff7a1a', 'opacity=".5" filter="url(#glow)"') + stroke(`M${x0} ${y0}L${x1} ${y1}`, 1.2, '#ffe8b0') + fireball(x1, y1, 3)),
    peaks(R, 122, 6, 18, 7, '#4a160c'), ground(130, '#2a0c08'), pool('glow', 100, 130, 60, '#ff8a2a', 0.5),
    g('filter="url(#rim)"', [fig(b), path(spikeCrown(b, 5, 0.9), SIL)]),
    path(flames(R, 8, hx - u * 0.6, hx + u * 0.6, hy - u * 0.5, 10, 18, 3, 5), 'url(#fire)'),
    path(flames(R, 6, hx - u * 1.5, hx - u * 0.6, b.shoulderY + u * 0.1, 6, 14, 3, 5) + flames(R, 6, hx + u * 0.6, hx + u * 1.5, b.shoulderY + u * 0.1, 6, 14, 3, 5), 'url(#fire)', 'opacity=".9"'),
    stroke(`M${r1(hx)} ${r1(b.shoulderY + u * 0.8)}l${r1(-u * 0.4)} ${r1(u * 0.8)}l${r1(u * 0.6)} ${r1(u * 0.5)}l${r1(-u * 0.3)} ${r1(u * 1.0)}M${r1(hx - u * 0.6)} ${r1(b.waistY)}l${r1(u * 0.5)} ${r1(u * 0.4)}`, 1, '#ffb050', 'opacity=".8"'),
    circ(hx - u * 0.2, hy - u * 0.05, 1.2, '#fff0a0'), circ(hx + u * 0.2, hy - u * 0.05, 1.2, '#fff0a0'),
    pool('rh', rx, ry, 14, '#ffc060', 0.9), fireball(rx, ry - 2, 3), pool('lh', lx, ly, 14, '#ffffff', 0.7),
    city, path(flames(R, 6, 2, 34, 130, 4, 8, 2, 3) + flames(R, 6, 150, 186, 130, 4, 8, 2, 3), 'url(#fire)'),
    specks(R, 50, 0, 0, 200, 130, '#ffd080', 0.3, 1.2),
  ]);
}

/* ------------------------------------------------------------------ green */

/** G planeswalker 0: a small, gentle sprout spirit with two fresh leaves growing from its head cups a glowing seed in both hands in a mossy glade full of fireflies and soft golden light. */
export function pg0() {
  const R = rng(98500);
  const kid = smooth([[0, -1.3], [0.85, -1.1], [1.1, -0.3], [0.9, 0.5], [0.45, 1.0], [0, 1.1], [-0.45, 1.0], [-0.9, 0.5], [-1.1, -0.3], [-0.85, -1.1]]);
  const b = hero(100, 124, 62, { build: 0.8, robe: 0.6, head: kid, stance: 0.5, armL: [0.5, 1.2, -0.4, 1.9], armR: [0.5, 1.2, -0.4, 1.9] });
  const u = b.unit, [hx, hy] = b.head, sx = (b.hands.L[0] + b.hands.R[0]) / 2, sy = b.hands.L[1] - 1.5;
  const sprout = taper([[hx, hy - u * 0.5, u * 0.18], [hx + u * 0.1, hy - u * 1.3, u * 0.14]]) + leaf(hx + u * 0.1, hy - u * 1.25, u * 1.3, -0.5) + leaf(hx + u * 0.08, hy - u * 1.2, u * 1.1, Math.PI + 0.6);
  return svg(defsG([[0, '#0c2a18'], [0.55, '#3e7038'], [1, '#c8d890']]), [
    rect('url(#sky)'), ...[[10, 60], [40, 74], [170, 64], [196, 76]].map(([x, h]) => bgTree(R, x, 112, h, '#24502c')).join(''),
    beam(120, -4, 100, 110, 6, 30, '#fff4c0', 0.25), pool('sun', 100, 90, 60, '#ffeab0', 0.45), ground(118, '#24462a'), path('M-6 124Q100 112 206 124V146H-6Z', '#1a3a20'),
    path('M60 124a6 4 0 0 1 12 0ZM140 122a8 5 0 0 1 16 0ZM30 128a5 3 0 0 1 10 0Z', '#3a6a3a'),
    path('M150 122v-6h2v6ZM146 117q5 -6 10 0ZM48 126v-4h1.6v4ZM45 122.4q4 -4.5 8 0Z', '#e8d8b0', 'opacity=".8"'),
    pool('sd', sx, sy, 22, '#fff0a0', 0.85),
    g('filter="url(#rim)"', [fig(b), path(sprout, SIL)]),
    circ(sx, sy, 3, '#fff6c0', 'filter="url(#glow)"'), circ(sx, sy, 1.8, '#ffffff'), rays(sx, sy, 4, 9, 8, '#fff0b0', 0.6, 0.8),
    circ(hx - u * 0.22, hy, 0.9, '#f0ffd0'), circ(hx + u * 0.22, hy, 0.9, '#f0ffd0'),
    specks(R, 40, 0, 20, 200, 120, '#fff4a0', 0.4, 1.3),
  ]);
}

/** G planeswalker 3: a braided beast-tamer in a fur mantle rests her hand on the back of the great wolf standing at her side, a leaf-tipped spear planted in her other hand, at the golden edge of a pine forest. */
export function pg3() {
  const R = rng(98503);
  const b = hero(72, 128, 90, { build: 1.0, stance: 0.8, armL: [0.8, 1.0, 0.9, 2.0], armR: [1.0, 1.0, 2.2, 2.6] });
  const u = b.unit, sp = shaft(b.hands.L, -92, 34, 30), [tx, ty] = sp.top, [hx, hy] = b.head;
  const mantle = smooth([[hx - u * 1.4, b.shoulderY + u * 0.6], [hx - u * 1.2, b.shoulderY - u * 0.3], [hx, b.shoulderY - u * 0.4], [hx + u * 1.2, b.shoulderY - u * 0.3], [hx + u * 1.4, b.shoulderY + u * 0.6, 0], [hx + u * 0.9, b.shoulderY + u * 0.4], [hx + u * 0.6, b.shoulderY + u * 0.9, 0], [hx, b.shoulderY + u * 0.5], [hx - u * 0.6, b.shoulderY + u * 0.9, 0], [hx - u * 0.9, b.shoulderY + u * 0.4]]);
  const braid = hair(b, -1, 2.6, 0.6) + taper([[hx + u * 0.3, hy + u * 0.2, u * 0.34], [hx + u * 0.6, hy + u * 1.2, u * 0.3], [hx + u * 0.55, hy + u * 2.4, u * 0.18]]);
  return svg(defsG([[0, '#102a1c'], [0.55, '#5a8040'], [1, '#f0e09a']]), [
    rect('url(#sky)'), pool('sun', 150, 70, 70, '#fff0b0', 0.55),
    ...[[8, 120, 58], [24, 120, 74], [44, 120, 50], [176, 120, 64], [194, 120, 80], [160, 120, 44]].map(([x, y, h]) => pine(x, y, h, '#28502e')),
    ridge(R, 112, 2, 4, '#3a6030'), ground(124, '#2a4426'),
    `<ellipse cx="100" cy="128" rx="80" ry="3" fill="#000" opacity=".35"/>`,
    g('filter="url(#rim)"', [fig(b), path(mantle, SIL), path(braid, SIL), stroke(sp.d, 2.2), path(leaf(tx, ty + 2, 11, -Math.PI / 2 - 0.05), SIL), `<g transform="translate(122 128) scale(1.25)">${solid(sitWolf)}</g>`]),
    eye(122 + 24 * 1.25, 128 - 48 * 1.25, 1.2, '#e8ff8a'),
    circ(hx + u * 0.22, hy - u * 0.05, 0.7, '#f0ffd0'), pool('tip', tx, ty - 3, 10, '#f0ffb0', 0.7),
    specks(R, 30, 0, 20, 200, 120, '#fff4b0', 0.3, 1),
  ]);
}

/** G planeswalker 4: an antlered druid in a leaf-fringed robe plants a gnarled staff sprouting leaves and raises her other hand to wake a swirl of green-gold light in an ancient oak grove. */
export function pg4() {
  const R = rng(98504);
  const b = hero(96, 128, 86, { build: 1.0, robe: 1, armL: [1.2, -0.4, 2.0, -1.5], armR: [1.0, 0.6, 1.5, 1.4] });
  const u = b.unit, [lx, ly] = b.hands.L, st = shaft(b.hands.R, -88, 40, 32), [tx, ty] = st.top, [hx, hy] = b.head;
  const crown = Array.from({ length: 6 }, (_, i) => leaf(tx + between(R, -3, 3), ty + between(R, -2, 4), between(R, 5, 8), -Math.PI / 2 + (i - 2.5) * 0.55)).join('') + taper([[tx, ty + 6, 2.2], [tx - 3, ty - 2, 1.4], [tx - 1, ty - 6, 0.8]]);
  const fringe = Array.from({ length: 9 }, (_, i) => { const x = hx - u * 1.6 + i * u * 0.4; return leaf(x, b.ground - u * 0.3, u * 0.7, Math.PI / 2 + between(R, -0.3, 0.3)); }).join('');
  const swirl = `M${r1(lx)} ${r1(ly - 2)}c-14 -6 -20 10 -8 14c12 4 14 -14 0 -18c-16 -4 -26 16 -10 24`;
  return svg(defsG([[0, '#0c2416'], [0.55, '#3e6a34'], [1, '#c8d488']]), [
    rect('url(#sky)'), bgTree(R, 22, 120, 96, '#244a28'), bgTree(R, 178, 120, 100, '#244a28'), bgTree(R, 150, 116, 60, '#2e5a30'),
    beam(80, -4, 70, 120, 4, 22, '#fff2b0', 0.22), beam(130, -4, 140, 120, 4, 18, '#fff2b0', 0.18), ground(124, '#22401e'),
    flatRing(96, 126, 38, 0.18, '#a0ff6a', '#f0ffb0', 10),
    pool('lh', lx, ly - 4, 24, '#d8ff8a', 0.7), pool('st', tx, ty, 14, '#f0ffb0', 0.6),
    g('filter="url(#rim)"', [path(cape(b, -1, 0.6), SIL), fig(b), path(fringe, SIL), path(antlers(b, 0.9), SIL), path(hair(b, -1, 2.4, 0.8), SIL), stroke(st.d, 2.4), path(crown, SIL)]),
    glowLine(swirl, 1, '#b0ff6a', '#f8ffd0'), path(sparkle(lx, ly - 3, 4), '#ffffff'),
    circ(hx + u * 0.22, hy - u * 0.05, 0.7, '#f0ffd0'),
    path(Array.from({ length: 8 }, () => leaf(between(R, lx - 30, lx + 10), between(R, ly - 30, ly + 4), between(R, 2.4, 4), between(R, 0, 6.28))).join(''), '#c8f080', 'opacity=".85"'),
    specks(R, 30, 10, 10, 190, 124, '#fff4a0', 0.3, 1.1),
  ]);
}

/** G planeswalker 5: a pointed-eared elf ranger in a streaming hooded cloak draws a great longbow to her cheek on a mossy cliff edge, a glowing green arrow nocked and aimed out over a vast forest valley. */
export function pg5() {
  const R = rng(98505);
  const b = hero(76, 126, 88, { build: 0.95, stance: 1.3, armL: [0.9, -0.4, -1.4, -0.35], armR: [1.4, -0.2, 2.9, -0.35] });
  const u = b.unit, [dx, dy] = b.hands.L, [bx, by] = b.hands.R, [hx, hy] = b.head;
  const bowTop = [bx - 4, by - 30], bowBot = [bx - 4, by + 30];
  const bow = taper([[bowTop[0], bowTop[1], 0.8], [bx + 3, by - 18, 2.0], [bx + 2, by, 2.6], [bx + 3, by + 18, 2.0], [bowBot[0], bowBot[1], 0.8]]);
  const hood = smooth([[hx - u * 0.5, hy + u * 0.4], [hx - u * 1.3, b.shoulderY + u * 0.1], [hx - u * 0.4, b.shoulderY + u * 0.3]]) + ears(b, 0.7, 0.5).split('Z')[0] + 'Z';
  const cl = smooth([[hx - u * 0.7, b.shoulderY], [hx - u * 2.6, b.shoulderY + u * 0.6], [hx - u * 4.4, b.shoulderY + u * 1.2, 0], [hx - u * 3.4, b.shoulderY + u * 2.2], [hx - u * 4.6, b.shoulderY + u * 3.2, 0], [hx - u * 2.6, b.shoulderY + u * 3.4], [hx - u * 1.0, b.hipY]]);
  const quiver = taper([[hx - u * 0.9, b.waistY - u * 0.2, u * 0.6], [hx - u * 0.3, b.shoulderY - u * 0.6, u * 0.55]]) + [0, 1, 2].map((i) => taper([[hx - u * (0.3 - i * 0.15), b.shoulderY - u * 0.5, u * 0.12], [hx - u * (0.1 - i * 0.2), b.shoulderY - u * 1.3, u * 0.1]])).join('');
  const arrow = `M${r1(dx)} ${r1(dy)}L${r1(bx + 22)} ${r1(by)}`;
  return svg(defsG([[0, '#0a2018'], [0.5, '#3a7046'], [1, '#e8e4a0']]), [
    rect('url(#sky)'), pool('sun', 170, 84, 50, '#fff4c0', 0.7), circ(170, 84, 10, '#fff8d8', 'filter="url(#glow)"'),
    peaks(R, 100, 6, 18, 6, '#5a8a5a', 'opacity=".7"'), ...Array.from({ length: 16 }, (_, i) => pine(96 + i * 7 + between(R, -2, 2), 112, between(R, 10, 18), '#2e5a36')).join(''),
    path('M96 112H206V146H96Z', '#24482a'), path('M-6 126L20 120L60 118L100 122L116 140H-6Z', '#1a3420'), path('M100 122L110 132L104 146', 'none', 'stroke="#0e2014" stroke-width="2"'),
    ...[[6, 120, 70], [26, 118, 54]].map(([x, y, h]) => pine(x, y, h, '#1e4026')),
    g('filter="url(#rim)"', [path(cl, SIL), path(quiver, SIL), fig(b), path(hood, SIL), path(dome(b, 0.9), SIL), path(bow, SIL), stroke(`M${r1(bowTop[0])} ${r1(bowTop[1])}L${r1(dx)} ${r1(dy)}L${r1(bowBot[0])} ${r1(bowBot[1])}`, 0.5)]),
    glowLine(arrow, 0.9, '#a0ff6a', '#f8ffd0'), path(`M${r1(bx + 22)} ${r1(by - 2.4)}L${r1(bx + 28)} ${r1(by)}L${r1(bx + 22)} ${r1(by + 2.4)}Z`, '#f8ffd0'), pool('ah', bx + 26, by, 12, '#d0ff8a', 0.8),
    circ(hx + u * 0.24, hy - u * 0.05, 0.7, '#f0ffd0'),
    specks(R, 30, 0, 0, 200, 120, '#fff4b0', 0.3, 1),
  ]);
}

/** G planeswalker 6: a treefolk-shaman, an old walking tree with a leafy crown and glowing eyes, raises a staff of living wood tipped with a glowing seed in one branch-hand while spirit lights circle a green rune ring at its roots. */
export function pg6() {
  const R = rng(98506);
  const t = treant(96, 132, 0.92, { seed: 98516, armL: [[-13, -78, 9], [-28, -64, 6], [-38, -70, 4]], armR: [[13, -78, 9], [26, -86, 6], [32, -102, 4.4]], fingersR: false, bark: '#3a4a24', eye: '#e8ff7a' });
  const [hx, hy] = t.at(32, -102), st = shaft([hx, hy], -84, 22, 60), [tx, ty] = st.top;
  const [lx, ly] = t.at(-44, -72);
  return svg(defsG([[0, '#081e14'], [0.55, '#2e5a30'], [1, '#a8c078']]), [
    rect('url(#sky)'), ...[[10, 110, 80], [192, 112, 90], [168, 108, 56], [34, 108, 50]].map(([x, y, h]) => bgTree(R, x, y, h, '#1e4024')).join(''),
    pool('mist', 100, 110, 90, '#d0f0a0', 0.25), ground(126, '#1a3418'),
    flatRing(96, 130, 54, 0.2, '#8aff5a', '#e8ffb0', 12),
    ...Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * Math.PI * 2; return pool(`sl${i}`, r1(96 + Math.cos(a) * 52), r1(112 + Math.sin(a) * 14), 6, '#e8ffa0', 0.9) + circ(96 + Math.cos(a) * 52, 112 + Math.sin(a) * 14, 1.2, '#ffffff'); }),
    pool('seed', tx, ty, 22, '#f0ffa0', 0.85), pool('lh', lx, ly, 14, '#d0ff8a', 0.6),
    g('filter="url(#rim)"', [t.body, stroke(st.d, 2.6), path(taper([[hx - 3, hy - 1, 2.6], [hx + 3, hy + 1, 2.6]]), SIL)]),
    t.over, circ(tx, ty, 3, '#fffbd0', 'filter="url(#glow)"'), circ(tx, ty, 1.8, '#ffffff'), rays(tx, ty, 5, 12, 10, '#f0ffb0', 0.6, 0.8),
    glowLine(`M${r1(lx)} ${r1(ly)}c-8 -10 4 -16 -2 -26`, 0.7, '#b0ff6a', '#f8ffd0'),
    specks(R, 36, 0, 10, 200, 126, '#fff4a0', 0.3, 1.1),
  ]);
}

/** G planeswalker 7+: a world-tree avatar, a crowned giantess whose robe roots into the earth, lifts both arms as they grow into the branches of one colossal tree whose canopy spreads across the whole golden sky above tiny forests and a village. */
export function pg7() {
  const R = rng(98507);
  const b = hero(100, 124, 84, { build: 1.1, robe: 1, armL: [1.0, -1.0, 1.6, -2.3], armR: [1.0, -1.0, 1.6, -2.3] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R, [hx, hy] = b.head;
  const branches = taper([[lx, ly + 2, 3.6], [lx - 14, ly - 10, 2.6], [lx - 34, ly - 14, 1.6], [lx - 56, ly - 10, 0.8]]) + taper([[lx - 12, ly - 9, 2], [lx - 18, ly - 22, 1.2], [lx - 26, ly - 30, 0.6]]) + taper([[lx, ly, 2.6], [lx + 4, ly - 14, 1.6], [lx + 10, ly - 24, 0.8]]) +
    taper([[rx, ry + 2, 3.6], [rx + 14, ry - 10, 2.6], [rx + 34, ry - 14, 1.6], [rx + 56, ry - 10, 0.8]]) + taper([[rx + 12, ry - 9, 2], [rx + 18, ry - 22, 1.2], [rx + 26, ry - 30, 0.6]]) + taper([[rx, ry, 2.6], [rx - 4, ry - 14, 1.6], [rx - 10, ry - 24, 0.8]]);
  const roots = [-1, 1].map((d) => taper([[hx + d * u * 0.8, b.ground - 2, 6], [hx + d * u * 3, b.ground + 4, 4], [hx + d * u * 6, b.ground + 8, 2], [hx + d * u * 8.5, b.ground + 14, 0.6]]) + taper([[hx + d * u * 1.4, b.ground - 1, 4], [hx + d * u * 2.6, b.ground + 10, 2], [hx + d * u * 3.2, b.ground + 18, 0.6]])).join('');
  const crown = canopy(R, 100, 12, 104, 16, 60, 5, 9);
  const leafCrown = Array.from({ length: 7 }, (_, i) => leaf(hx + (i - 3) * u * 0.14, hy - u * 0.5, u * 0.9, -Math.PI / 2 + (i - 3) * 0.32)).join('');
  const village = path(house(14, 136, 6, 4) + house(24, 137, 5, 4) + house(172, 136, 6, 4) + house(182, 137, 5, 3), '#3a4a24');
  return svg(defsG([[0, '#102a14'], [0.45, '#6a8a3a'], [1, '#ffe8a0']]), [
    rect('url(#sky)'), pool('sun', hx, hy + 10, 90, '#fff0a0', 0.7), rays(hx, hy, 20, 140, 30, '#fff4c0', 1.2, 0.45),
    ridge(R, 118, 3, 5, '#4a6a30'), ...Array.from({ length: 12 }, (_, i) => pine(4 + i * 7 + between(R, -2, 2), 128, between(R, 6, 10), '#2e5026')).join(''), ...Array.from({ length: 10 }, (_, i) => pine(136 + i * 7 + between(R, -2, 2), 128, between(R, 6, 10), '#2e5026')).join(''),
    path('M60 140Q80 120 100 118Q120 120 140 140Z', '#2a4420'), ground(134, '#22381c'), village,
    g('filter="url(#rim)"', [solid(crown + branches + roots, SIL), fig(b), path(leafCrown, SIL)]),
    specks(R, 24, 6, 0, 194, 26, '#e8ffa0', 0.6, 1.6, 1), ...[[30, 14], [70, 6], [130, 8], [172, 16], [100, 20]].map(([x, y], i) => pool(`fr${i}`, x, y, 6, '#fff4a0', 0.8)),
    circ(hx - u * 0.22, hy - u * 0.05, 0.8, '#fff8c0'), circ(hx + u * 0.22, hy - u * 0.05, 0.8, '#fff8c0'),
    stroke(`M${r1(hx)} ${r1(b.shoulderY + u * 0.5)}v${r1(u * 3)}M${r1(hx - u * 0.6)} ${r1(b.waistY)}q${r1(u * 0.3)} ${r1(u * 1.2)} ${r1(-u * 0.2)} ${r1(u * 2.4)}M${r1(hx + u * 0.6)} ${r1(b.waistY)}q${r1(-u * 0.3)} ${r1(u * 1.2)} ${r1(u * 0.2)} ${r1(u * 2.4)}`, 0.8, '#c8e080', 'opacity=".6"'),
    sparkles(R, 16, 10, 30, 190, 120, '#fffbe0', 1.8),
  ]);
}
