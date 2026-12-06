// Enchantments, part 3: green and colorless, one scene per cost.
import { svg, lin, blur, rect, path, g, circ, ridge, pine, oak, specks, grass, smooth, rimFilter, rng, between, r1, eye, moon, sparkle, solid } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { cloud } from './pairs1.mjs';
import { SIL, pool, fig, stroke, beam, glyph, tendrils, rays, sparkles, troop } from './spellkit.mjs';

const base = (stops, rimC, extra = []) => [lin('sky', stops), rimFilter('rim', rimC, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), ...extra];
const defsG = (extra) => base([[0, '#0e2a1a'], [0.55, '#4a7a3a'], [1, '#d8e0a0']], '#f0ffd0', extra);
const defsGN = (extra) => base([[0, '#04100a'], [0.6, '#1a3e24'], [1, '#5a7a3a']], '#d8ffb0', extra);
const defsC = (extra) => base([[0, '#12141a'], [0.55, '#3a3e4a'], [1, '#a8a8b0']], '#e8eef8', extra);
const defsCV = (extra) => base([[0, '#06060a'], [0.55, '#24262e'], [1, '#7a7a84']], '#dce4f0', extra);
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);

const cowl = (b, dir = 1) => { const u = b.unit, [hx, hy] = b.head, d = dir; return smooth([[hx - d * u * 0.4, hy + u * 0.7], [hx - d * u * 0.85, hy - u * 0.05], [hx - d * u * 0.4, hy - u * 0.95], [hx + d * u * 0.45, hy - u * 0.7], [hx + d * u * 0.78, hy + u * 0.05], [hx + d * u * 0.35, hy + u * 0.6]]); };
const kneelLegs = (b, dir = -1, gy = b.ground) => { const u = b.unit, x = b.head[0], hy = b.hipY + u * 0.1, kx = x + dir * u * 1.8, w = u * 0.55; return taper([[x + dir * u * 0.2, hy, w * 1.25], [kx, hy - u * 0.1, w], [kx + dir * u * 0.1, gy - u * 0.3, w * 0.8]]) + `M${r1(kx - u * 0.3)} ${r1(gy - u * 0.5)}h${r1(u * 0.6)}l${r1(dir * u * 0.5)} ${r1(u * 0.5)}h${r1(-dir * u * 1.3)}Z` + taper([[x - dir * u * 0.2, hy, w * 1.25], [x - dir * u * 0.5, gy - u * 0.35, w], [x - dir * u * 2.3, gy - u * 0.25, w * 0.7]]); };
const kneelR = (x, gy, h, dir, arms, rob = 0) => { const b = biped({ x, ground: gy + h * 0.147, h, build: 1.05, stance: 0.4, robe: rob, ...arms }); const id = `kr${x}${gy}`; return { b, svg: `<clipPath id="${id}"><rect x="-10" y="-10" width="220" height="${r1(b.hipY + b.unit * 0.3 + 10)}"/></clipPath><g clip-path="url(#${id})">${fig(b)}${path(cowl(b, -dir), SIL)}</g>${path(kneelLegs(b, dir, gy), SIL)}` }; };
const seated = (x, gy, h, arms, dir = 1) => { const b = biped({ x, ground: gy + h * 0.25, h, build: 0.95, robe: 1, ...arms }); const id = `st${x}${gy}`; const u = b.unit; return { b, svg: `<clipPath id="${id}"><rect x="-10" y="-10" width="220" height="${r1(b.hipY + 4)}"/></clipPath><g clip-path="url(#${id})">${fig(b)}${path(cowl(b, dir), SIL)}</g>${path(taper([[x, b.hipY, u * 0.8], [x + dir * u * 1.8, b.hipY + u * 0.2, u * 0.6], [x + dir * u * 2, gy, u * 0.5]]), SIL)}` }; };
const wolfP = (x, y, s, flip = 1) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">${solid(smooth([[-28, 0], [-24, -9], [-8, -12], [6, -12], [16, -6], [12, 4], [-10, 6], [-24, 5]]) + taper([[10, -8, 9], [20, -14, 7]]) + 'M16 -20L24 -22L32 -18L38 -15L32 -11L38 -9L28 -7L18 -11Z' + 'M18 -20l1 -8 5 6ZM22 -21l3 -7 3 6Z' + taper([[10, 0, 6], [18, 4, 4.4], [26, 4, 3.4], [32, 6, 2.6]]) + taper([[6, 2, 6], [12, 10, 4.4], [12, 18, 3.4], [16, 20, 2.6]]) + taper([[-20, 2, 7], [-26, 10, 5], [-22, 18, 3.6], [-26, 20, 2.6]]) + taper([[-16, 4, 7], [-26, 8, 5], [-36, 8, 3.6], [-42, 10, 2.6]]) + smooth([[-24, -4], [-36, -12], [-50, -8], [-42, 0], [-28, 2]]), SIL)}</g>`;
const bearS = (x, y, s, flip) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">${solid(smooth([[-22, 4], [-22, -10], [-8, -18], [8, -18], [16, -12], [18, 2], [4, 8], [-14, 8]]) + smooth([[12, -14], [20, -20], [28, -18], [34, -12], [38, -9], [34, -5], [24, -4], [14, -6]]) + 'M19 -20a3.4 3.4 0 1 0 .01 0ZM25 -21a3 3 0 1 0 .01 0Z' + taper([[12, 4, 7], [16, 12, 5], [18, 16, 4]]) + taper([[2, 6, 7], [0, 12, 5], [-2, 16, 4]]) + taper([[-14, 4, 8], [-18, 12, 5.4], [-20, 16, 4]]) + taper([[-6, 6, 8], [-6, 12, 5.4], [-4, 16, 4]]), SIL)}</g>`;

/** A deer facing right, hooves on y = 0, in local units; `antler` adds a stag's rack. */
const deerD = (antler) => smooth([[-19, -28], [-12, -34], [4, -34], [13, -32], [17, -25], [12, -18], [-4, -17], [-15, -18], [-20, -23]]) +
  taper([[11, -28, 9], [17, -38, 6], [20, -45, 4.6]]) + smooth([[17, -48], [22, -50], [28, -47], [33, -44], [34, -41, 0], [29, -40], [22, -41], [18, -43]]) +
  'M19 -47Q12 -53 9 -51Q13 -46 18 -45ZM21 -48Q19 -56 23 -58Q25 -52 23 -47Z' + taper([[-19, -28, 3], [-23, -26, 2]]) +
  taper([[12, -22, 5], [14, -12, 2.8], [13, -4, 2], [14, 0, 1.8]]) + taper([[7, -21, 5], [5, -11, 2.8], [6, -4, 2], [6, 0, 1.8]]) +
  taper([[-14, -24, 8], [-9, -14, 3.4], [-13, -5, 2.2], [-12, 0, 1.8]]) + taper([[-9, -22, 7], [-4, -13, 3.2], [-7, -5, 2.2], [-6, 0, 1.8]]) +
  (antler ? taper([[21, -49, 1.8], [19, -58, 1.4], [13, -66, 1], [10, -72, 0.6]]) + taper([[19, -57, 1.1], [25, -63, 0.7]]) + taper([[15, -63, 1], [16, -71, 0.6]]) + taper([[23, -49, 1.8], [27, -58, 1.4], [33, -64, 1], [38, -68, 0.6]]) + taper([[27, -58, 1], [25, -66, 0.6]]) : '');
const deer = (x, y, s, antler, flip = 1, fill = SIL) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">${solid(deerD(antler), fill)}</g>`;
/** One leaf from (x, y), length s, pointing at angle a (radians). */
const leaf = (x, y, s, a) => { const tx = x + Math.cos(a) * s, ty = y + Math.sin(a) * s, mx = (x + tx) / 2, my = (y + ty) / 2, nx = -Math.sin(a) * s * 0.32, ny = Math.cos(a) * s * 0.32; return `M${r1(x)} ${r1(y)}Q${r1(mx + nx)} ${r1(my + ny)} ${r1(tx)} ${r1(ty)}Q${r1(mx - nx)} ${r1(my - ny)} ${r1(x)} ${r1(y)}Z`; };
const leaves = (R, n, x0, y0, x1, y1, s) => Array.from({ length: n }, () => leaf(between(R, x0, x1), between(R, y0, y1), between(R, s * 0.6, s), between(R, 0, Math.PI * 2))).join('');
/** A lit glow-and-core stroke. */
const glowLine = (d, w, glowC, core) => stroke(d, w * 3, glowC, 'opacity=".55" filter="url(#glow)"') + stroke(d, w, core);
/** A rune ring laid flat in perspective. */
const flatGlyph = (cx, cy, r, sq, color, n = 8) => `<g transform="translate(${cx} ${cy}) scale(1 ${sq})">${glyph(0, 0, r, color, n)}</g>`;
/** Angular rune marks set around a circle. */
const runeRing = (R, cx, cy, r, n, sq = 1) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * sq, k = between(R, 1.6, 2.6); const v = Math.floor(R() * 4); return v === 0 ? `M${r1(x - k)} ${r1(y - k)}L${r1(x + k)} ${r1(y - k)}L${r1(x)} ${r1(y + k)}` : v === 1 ? `M${r1(x)} ${r1(y - k)}V${r1(y + k)}M${r1(x - k)} ${r1(y)}L${r1(x + k)} ${r1(y - k)}` : v === 2 ? `M${r1(x - k)} ${r1(y + k)}L${r1(x)} ${r1(y - k)}L${r1(x + k)} ${r1(y + k)}M${r1(x - k * 0.5)} ${r1(y)}h${r1(k)}` : `M${r1(x - k)} ${r1(y - k)}V${r1(y + k)}H${r1(x + k)}`; }).join('');
/** A floating crystal shard. */
const shard = (x, y, s, a) => `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(a)})">${path(`M0 ${-6 * s}L${2.4 * s} ${-1 * s}L0 ${6 * s}L${-2.4 * s} ${-1 * s}Z`, '#dceaff', 'opacity=".55" filter="url(#glow)"')}${path(`M0 ${-6 * s}L${2.4 * s} ${-1 * s}L0 ${6 * s}L${-2.4 * s} ${-1 * s}Z`, 'url(#cry)')}${path(`M0 ${-6 * s}L${0.6 * s} ${-1 * s}L0 ${6 * s}Z`, '#ffffff', 'opacity=".7"')}</g>`;
const cryGrad = () => lin('cry', [[0, '#ffffff'], [0.5, '#c8d8f0'], [1, '#7a8aa8']], 1, 1);

/** A wolf sitting upright facing right, rump on y = 0: long muzzle, pointed ears, a narrow tail laid along the ground behind. */
const sitWolf = smooth([[-16, 0], [-19, -10], [-15, -22], [-6, -27], [2, -22], [5, -10], [3, 0]]) +
  smooth([[-8, -22], [-4, -36], [4, -45], [12, -46], [17, -40], [16, -28], [12, -16], [8, -4], [0, -2]]) +
  taper([[11, -22, 5.4], [12, -10, 3.8], [13, -1, 3.4]]) + taper([[5, -20, 5.4], [5, -10, 3.8], [6, -1, 3.4]]) + 'M10 -2h7q1.5 0 1.5 2h-8.5ZM3 -2h7q1.5 0 1.5 2h-8.5Z' +
  smooth([[6, -46], [9, -52], [15, -54], [21, -52], [29, -50], [35, -48], [36, -46, 0], [31, -43.5], [22, -42], [13, -39]]) +
  'M9 -51L9 -63L15 -53ZM14 -53L18 -64L20 -52Z' + taper([[-15, -3, 5], [-24, -1, 3.6], [-32, 0, 2.4], [-37, -2, 1.2]]);
/** A big bear facing right, feet on y = 22: the bearS body and head (snout, round ears) on longer, separate legs. */
const bigBear = smooth([[-24, 4], [-24, -11], [-10, -19], [6, -20], [16, -15], [19, -2], [12, 8], [-18, 8]]) +
  smooth([[12, -12], [15, -20], [21, -24], [28, -22], [32, -17], [37, -15], [40, -12, 0], [37, -9], [29, -7], [16, -4]]) + 'M18 -23a3.8 3.8 0 1 0 .01 0ZM25 -24a3.4 3.4 0 1 0 .01 0Z' +
  [[15, 2, 16], [5, 4, 5], [-7, 4, -7], [-17, 2, -18]].map(([x0, y0, x1], k) => taper([[x0, y0, 8.4], [(x0 + x1) / 2, 12, 6.2], [x1, 20, 5.6]]) + `M${x1 - 3} 18h7q2.4 0 2.4 4h-9.4Z`).join('');

/* ------------------------------------------------------------------ green */

/** G enchantment 1: a lone sapling at the heart of a small fairy ring of mushrooms, the ring glowing soft green on the forest floor. */
export function eg1() {
  const R = rng(97101);
  const cx = 100, gy = 110;
  const ring = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2 + 0.25, sn = Math.sin(a); return { x: cx + Math.cos(a) * 46, y: gy + sn * 10, s: between(R, 0.9, 1.3) * (1 + sn * 0.25), back: sn < 0 }; });
  const shroom = ({ x, y, s }) => `M${r1(x - 0.9 * s)} ${r1(y)}v${r1(-4.5 * s)}h${r1(1.8 * s)}v${r1(4.5 * s)}ZM${r1(x - 3.6 * s)} ${r1(y - 4 * s)}Q${r1(x - 3 * s)} ${r1(y - 8.5 * s)} ${r1(x)} ${r1(y - 8.6 * s)}Q${r1(x + 3 * s)} ${r1(y - 8.5 * s)} ${r1(x + 3.6 * s)} ${r1(y - 4 * s)}Z`;
  const sap = taper([[cx, gy + 1, 3.2], [cx + 1, gy - 14, 2.2], [cx - 1, gy - 30, 1.2]]) + taper([[cx + 1, gy - 14, 1.4], [cx + 9, gy - 22, 0.8]]) + taper([[cx, gy - 20, 1.2], [cx - 8, gy - 27, 0.7]]) +
    leaf(cx - 1, gy - 30, 7, -1.9) + leaf(cx - 1, gy - 30, 6, -1.0) + leaf(cx + 9, gy - 22, 6, -0.5) + leaf(cx + 9, gy - 22, 5, -1.4) + leaf(cx - 8, gy - 27, 6, -2.6) + leaf(cx - 8, gy - 27, 5, -1.8) + leaf(cx + 1, gy - 10, 5, 0.1);
  const caps = (list) => list.map(({ x, y, s }) => circ(x - s, y - 6.4 * s, 0.6 * s, '#e8ffb0') + circ(x + 1.4 * s, y - 7 * s, 0.5 * s, '#e8ffb0')).join('');
  return svg(defsG(), [
    rect('url(#sky)'), g('opacity=".75"', Array.from({ length: 9 }, (_, i) => oak(R, i * 25 + 4, 92, between(R, 34, 52), '#24442a'))), ground(90, '#2e4420'), ridge(R, 96, 2, 6, '#3a5226'),
    beam(118, -10, 104, 100, 4, 24, '#f0ffd0', 0.3), pool('p', cx, gy, 60, '#b8ff7a', 0.45),
    `<ellipse cx="${cx}" cy="${gy}" rx="46" ry="10" fill="none" stroke="#c8ff8a" stroke-width="4" opacity=".5" filter="url(#glow)"/><ellipse cx="${cx}" cy="${gy}" rx="46" ry="10" fill="none" stroke="#e8ffc0" stroke-width=".8"/>`,
    g('filter="url(#rim)"', [solid(ring.filter((m) => m.back).map(shroom).join(''))]), caps(ring.filter((m) => m.back)),
    g('filter="url(#rim)"', [solid(sap)]), pool('core', cx, gy - 20, 18, '#e8ffc0', 0.5),
    g('filter="url(#rim)"', [solid(ring.filter((m) => !m.back).map(shroom).join(''))]), caps(ring.filter((m) => !m.back)),
    specks(R, 26, 54, 40, 146, 108, '#e8ffb0', 0.4, 1.1), sparkles(R, 6, 70, 50, 130, 96, '#ffffff', 1.8),
  ]);
}

/** G enchantment 2: a doe standing in a clearing wrapped in a living aura, a ring of glowing leaves spiraling around her body. */
export function eg2() {
  const R = rng(97102);
  const cx = 100, cy = 84;
  const pts = Array.from({ length: 22 }, (_, i) => { const a = (i / 22) * Math.PI * 2; return { x: cx + Math.cos(a) * 46, y: cy + Math.sin(a) * 12 - Math.cos(a) * 8, a, front: Math.sin(a) > 0 }; });
  const ringD = (front) => pts.filter((p) => p.front === front).map((p) => leaf(p.x, p.y, between(R, 5, 7), p.a + 1.9)).join('');
  const arc = (front) => `<path d="M${cx - 46} ${cy + 8}A46 12 0 0 ${front ? 0 : 1} ${cx + 46} ${cy - 8}" transform="rotate(0)" fill="none" stroke="#d8ffa0" stroke-width="${front ? 1.2 : 0.7}" opacity="${front ? 0.9 : 0.5}"/>`;
  return svg(defsG(), [
    rect('url(#sky)'), g('', Array.from({ length: 8 }, (_, i) => pine(i * 28 + 6, 108, between(R, 44, 66), '#1e3a1e'))), ground(106, '#344a22'), ridge(R, 112, 2, 6, '#2a3e1c'),
    pool('h', cx, cy, 58, '#c8ff8a', 0.55), arc(false), path(ringD(false), '#8ae05a', 'opacity=".75"'),
    g('filter="url(#rim)"', [deer(cx - 4, 122, 1.55, false)]), eye(cx + 37, 53, 0.9, '#e8ffb0'),
    arc(true), path(ringD(true), '#c8ff6a', 'filter="url(#soft)" opacity=".6"'), path(ringD(true), '#d8ff8a'),
    sparkles(R, 10, 50, 40, 150, 110, '#ffffff', 2), specks(R, 24, 0, 20, 200, 120, '#f0ffd0', 0.3, 0.9),
  ]);
}

/** G enchantment 3: a ranger resting her hand on top of the head of a great wolf sitting at her side, a ribbon of green light running from her chest to its chest. */
export function eg3() {
  const R = rng(97103);
  const r = biped({ x: 64, ground: 126, h: 62, build: 0.95, stance: 0.8, armL: [0.4, 1.0, 0.7, 2.0], armR: [1.3, -0.5, 2.6, -0.9] });
  const WX = 110, WS = 1.0, W = ([x, y]) => [WX - x * WS, 126 + y * WS];
  const hc = [r.head[0] + 1, r.shoulderY + r.unit * 1.3], wc = W([12, -30]);
  const bond = `M${r1(hc[0])} ${r1(hc[1])}C${r1(hc[0] + 10)} ${r1(hc[1] + 14)} ${r1(wc[0] - 10)} ${r1(wc[1] + 12)} ${r1(wc[0])} ${r1(wc[1])}`;
  return svg(defsG(), [
    rect('url(#sky)'), circ(160, 36, 14, '#fff8d0', 'filter="url(#glow)" opacity=".8"'), g('', Array.from({ length: 9 }, (_, i) => oak(R, i * 24, 104, between(R, 36, 56), '#1e3a1e'))), ground(104, '#3a4e24'), ridge(R, 114, 2, 6, '#2e4220'),
    flatGlyph(92, 124, 56, 0.18, '#c8ff8a', 10), pool('b', 90, 96, 58, '#b8ff7a', 0.4),
    g('filter="url(#rim)"', [`<g transform="translate(${WX} 126) scale(${-WS} ${WS})">${solid(sitWolf)}</g>`]), eye(...W([24, -48]), 1.1, '#e8ff8a', -1),
    g('filter="url(#rim)"', [fig(r), path(cowl(r, 1), SIL), stroke(`M${r1(r.hands.L[0] + 2)} 127L${r1(r.hands.L[0] - 2)} ${r1(r.head[1] - 10)}`, 1.6)]),
    glowLine(bond, 1.2, '#a8ff6a', '#f0ffd0'), circ(hc[0], hc[1], 2.6, '#f0ffd0', 'filter="url(#glow)"'), circ(wc[0], wc[1], 2.6, '#f0ffd0', 'filter="url(#glow)"'),
    path(Array.from({ length: 5 }, (_, i) => { const t = (i + 0.5) / 5, x = hc[0] + (wc[0] - hc[0]) * t, y = hc[1] + (wc[1] - hc[1]) * t + Math.sin(t * Math.PI) * 10; return leaf(x, y, 4, -1.2 + i * 0.7); }).join(''), '#c8ff6a'),
    pool('touch', r.hands.R[0], r.hands.R[1], 8, '#e8ffb0', 0.7), specks(R, 24, 30, 30, 180, 122, '#f0ffd0', 0.3, 1),
  ]);
}

/** G enchantment 4: a woodland cottage at night guarded by a dome of great thorned briars arching over it, golden blossoms glowing along the vines. */
export function eg4() {
  const R = rng(97104);
  const vine = (x0, x1, h, w, seed) => { const RR = rng(seed), pts = []; for (let i = 0; i <= 8; i++) { const t = i / 8, x = x0 + (x1 - x0) * t, y = 122 - Math.sin(t * Math.PI) * h + between(RR, -2, 2); pts.push([x, y, w * (1 - Math.abs(t - 0.5) * 0.9)]); } return { d: taper(pts), pts }; };
  const vs = [vine(30, 170, 84, 6, 1), vine(40, 158, 66, 5, 2), vine(22, 120, 60, 4.4, 3), vine(84, 182, 62, 4.4, 4), vine(50, 150, 92, 3.4, 5)];
  const thorns = vs.flatMap((v) => v.pts.slice(1, -1).flatMap(([x, y, w], i) => [`M${r1(x - 1.4)} ${r1(y - w * 0.4)}L${r1(x + 1)} ${r1(y - w * 0.5 - 4)}L${r1(x + 1.6)} ${r1(y - w * 0.4)}Z`, `M${r1(x + 2)} ${r1(y + w * 0.4)}L${r1(x + 4 + (i % 2) * 2)} ${r1(y + w * 0.5 + 3.4)}L${r1(x + 3.4)} ${r1(y + w * 0.3)}Z`])).join('');
  const bloom = (x, y, s) => path(Array.from({ length: 5 }, (_, i) => leaf(x, y, s, (i / 5) * Math.PI * 2)).join(''), '#ffe07a') + circ(x, y, s * 0.3, '#fff8d0');
  const cottage = 'M78 122V96L100 78L122 96V122ZM112 86V74h6v17Z';
  return svg(defsGN(), [
    rect('url(#sky)'), moon(160, 24, 7, '#f0ffd8', 2), specks(R, 30, 0, 0, 200, 60, '#ffffff', 0.2, 0.7),
    g('', Array.from({ length: 9 }, (_, i) => pine(i * 25, 112, between(R, 40, 60), '#0c2014'))), ground(118, '#1a2e16'),
    pool('d', 100, 90, 80, '#9ae86a', 0.3),
    g('filter="url(#rim)"', [solid(cottage)]), path('M83 100h7v7h-7ZM110 100h7v7h-7Z', '#ffc860'), pool('win', 100, 106, 16, '#ffc860', 0.6), path('M96 122v-13h8v13Z', '#ffb040'),
    g('filter="url(#rim)"', [solid(vs.map((v) => v.d).join('') + thorns)]),
    ...[[44, 76], [70, 46], [100, 34], [130, 48], [154, 76], [60, 88], [142, 92], [118, 64], [84, 60]].map(([x, y]) => pool(`bl${x}`, x, y, 9, '#ffe07a', 0.6) + bloom(x, y, 3.4)),
    specks(R, 30, 20, 30, 180, 120, '#e8ffb0', 0.3, 0.9),
  ]);
}

/** G enchantment 5: a sacred grove, a ring of ancient oaks around a glowing spring carved with a leaf sigil, two druids kneeling at its edge in shafts of gold light. */
export function eg5() {
  const R = rng(97105);
  const k1 = kneelR(58, 120, 40, 1, { armL: [-0.6, 0.8, -1.2, 1.2], armR: [1.0, 0.6, 2.2, 0.8] }, 1);
  const k2 = kneelR(142, 120, 40, -1, { armL: [1.0, 0.6, 2.2, 0.8], armR: [-0.6, 0.8, -1.2, 1.2] }, 1);
  const bigOak = (x, h, flip) => taper([[x, 124, 9], [x + flip * 2, 80, 6], [x + flip * 6, 50, 4]]) + taper([[x + flip * 2, 80, 4], [x + flip * 16, 62, 2]]) + `M${r1(x - flip * 6)} 124l${r1(-flip * 8)} 4l${r1(flip * 6)} -1Z`;
  return svg(defsG(), [
    rect('url(#sky)'), ...[[70, 6], [100, 8], [132, 6]].map(([x, w]) => beam(x + 10, -10, x - 4, 118, w, w * 3, '#fff8d0', 0.22)),
    g('opacity=".7"', Array.from({ length: 8 }, (_, i) => oak(R, i * 28 + 10, 102, between(R, 40, 54), '#2a4a2a'))), ground(102, '#3a5426'),
    g('filter="url(#rim)"', [solid(bigOak(18, 0, 1) + bigOak(182, 0, -1) + bigOak(40, 0, 1) + bigOak(160, 0, -1)), oak(R, 6, 128, 112, SIL), oak(R, 194, 128, 112, SIL)]),
    `<ellipse cx="100" cy="122" rx="34" ry="8" fill="#a8f0d0"/>`, pool('sp', 100, 118, 46, '#d8ffc0', 0.7), flatGlyph(100, 122, 26, 0.24, '#ffffff', 8),
    path(leaf(86, 122, 28, 0), 'none', 'stroke="#ffffff" stroke-width=".8" transform="translate(0 0) scale(1 1)"'),
    g('filter="url(#rim)"', [k1.svg, k2.svg]),
    stroke('M100 120V60', 6, '#e8ffd0', 'opacity=".25" filter="url(#smoke)"'),
    sparkles(R, 16, 60, 40, 140, 118, '#ffffff', 2), specks(R, 30, 0, 20, 200, 120, '#f0ffd0', 0.3, 1),
  ]);
}

/** G enchantment 6: a great bear swelling with wild growth, a crown of living branches sprouting from its back, as a small druid at its front paws pours green power up into it. */
export function eg6() {
  const R = rng(97106);
  const BX = 136, BY = 86, BS = 1.9, B = ([x, y]) => [BX - x * BS, BY + y * BS];
  const d = biped({ x: 34, ground: 126, h: 40, build: 0.95, robe: 1, armL: [-0.4, -0.9, -0.6, -2.0], armR: [1.0, -0.8, 1.9, -1.8] });
  const br = taper([[136, 50, 5], [134, 34, 3.4], [126, 20, 2], [120, 10, 1]]) + taper([[134, 36, 2.4], [146, 24, 1.4], [150, 14, 0.8]]) + taper([[154, 52, 4.4], [162, 36, 3], [174, 26, 1.6], [182, 20, 0.8]]) + taper([[162, 38, 2], [160, 24, 1]]) + taper([[120, 52, 3.6], [112, 40, 2.4], [104, 34, 1.2]]) + taper([[168, 58, 3.4], [184, 48, 1.8], [192, 42, 0.8]]);
  const lv = [[120, 10], [126, 20], [150, 14], [146, 24], [182, 20], [174, 26], [160, 24], [104, 34], [112, 40], [192, 42], [184, 48], [134, 26]];
  return svg(defsG(), [
    rect('url(#sky)'), g('', Array.from({ length: 8 }, (_, i) => pine(i * 28 + 4, 112, between(R, 40, 58), '#1e3a1e'))), ground(110, '#3a4e24'), ridge(R, 118, 2, 6, '#2e4220'),
    pool('aura', 140, 70, 72, '#b8ff6a', 0.5), ...[0, 1].map((k) => `<ellipse cx="146" cy="${104 - k * 10}" rx="${62 - k * 8}" ry="${10 - k * 2}" fill="none" stroke="#d8ff8a" stroke-width=".9" opacity="${r1(0.8 - k * 0.25)}"/>`).join(''),
    g('filter="url(#rim)"', [solid(br), `<g transform="translate(${BX} ${BY}) scale(${-BS} ${BS})">${solid(bigBear)}</g>`]), eye(...B([29, -17]), 1.3, '#e8ff6a', -1),
    g('filter="url(#rim)"', [fig(d), path(cowl(d, 1), SIL)]),
    path(lv.map(([x, y], i) => leaf(x, y, 6, -1.2 + i * 0.9) + leaf(x, y, 5, 0.4 + i * 0.7)).join(''), '#8ae85a'),
    glowLine(`M${r1(d.hands.R[0])} ${r1(d.hands.R[1])}C56 90 74 96 ${r1(B([14, 0])[0])} ${r1(B([14, 0])[1])}`, 1.2, '#a8ff6a', '#f0ffd0'), pool('h', d.hands.R[0], d.hands.R[1], 9, '#e8ffb0', 0.9), pool('h2', d.hands.L[0], d.hands.L[1], 7, '#e8ffb0', 0.7),
    sparkles(R, 14, 90, 6, 196, 110, '#ffffff', 2), specks(R, 30, 0, 0, 200, 120, '#f0ffd0', 0.3, 1),
  ]);
}

/** G enchantment 7: endless overgrowth, colossal flowering vines arching over a whole valley town beneath a great green sigil blazing in the sky. */
export function eg7() {
  const R = rng(97107);
  const town = 'M40 126V114h8v-6h6v6h8V126ZM66 126V110l6 -6 6 6V126ZM82 126V116h10v-4h6v4h6V126ZM110 126V108h6V100l4 -6 4 6v8h6V126ZM138 126V114h12v12ZM154 126V112l5 -5 5 5V126Z';
  const v1 = taper([[-10, 140, 22], [10, 80, 18], [50, 34, 13], [100, 22, 10], [150, 34, 7], [184, 70, 5], [196, 110, 3]]);
  const v2 = taper([[210, 140, 18], [190, 96, 14], [160, 62, 10], [120, 54, 6], [84, 64, 3.4]]);
  const v3 = taper([[-6, 120, 8], [22, 100, 5], [40, 104, 3], [52, 116, 1.4]]);
  const curls = taper([[50, 34, 4], [44, 50, 3], [50, 60, 2], [58, 56, 1]]) + taper([[150, 34, 3.4], [156, 50, 2.4], [148, 58, 1.4]]) + taper([[100, 22, 3], [98, 40, 2], [104, 48, 1]]);
  const fl = [[30, 60], [70, 28], [126, 24], [168, 48], [190, 88], [180, 92], [140, 58], [104, 56], [12, 92], [88, 22], [60, 44]];
  const bloom = (x, y, s, c) => path(Array.from({ length: 6 }, (_, i) => leaf(x, y, s, (i / 6) * Math.PI * 2)).join(''), c) + circ(x, y, s * 0.3, '#fff8d0');
  return svg(defsG(), [
    rect('url(#sky)'), glyph(100, 62, 24, '#e8ffb0', 12), pool('sig', 100, 62, 40, '#c8ff8a', 0.6), rays(100, 62, 26, 90, 24, '#f0ffd0', 0.7, 0.35), circ(100, 62, 6, '#f8ffe0', 'filter="url(#glow)"'),
    ridge(R, 104, 4, 5, '#4a6a32'), ground(118, '#3a5226'), troop(R, 92, 124, 128, 5, '#1a2a12'),
    g('filter="url(#rim)"', [solid(town), solid(v1 + v2 + v3 + curls)]), path('M44 118h3v3h-3ZM70 114h3v3h-3ZM114 112h3v3h-3ZM142 118h3v3h-3ZM157 116h3v3h-3Z', '#ffc860'),
    path(leaves(R, 40, 0, 16, 200, 100, 6), '#5aa83a', 'opacity=".9"'),
    ...fl.map(([x, y], i) => pool(`f${i}`, x, y, 8, '#ffe0a0', 0.6) + bloom(x, y, 3.6, i % 2 ? '#ffe07a' : '#f8f0c0')),
    sparkles(R, 14, 0, 10, 200, 110, '#ffffff', 2), specks(R, 40, 0, 0, 200, 126, '#f0ffd0', 0.3, 1),
  ]);
}

/** G enchantment 8+: a mountain-tall spirit stag whose antlers are whole living trees strides over a valley, a vast ring of green-gold light haloing its head as the land blooms beneath it. */
export function eg8() {
  const R = rng(97108);
  const ant = taper([[21, -49, 2.4], [16, -58, 2], [6, -64, 1.6], [-6, -68, 1.1], [-14, -74, 0.6]]) + taper([[14, -59, 1.4], [12, -70, 0.9], [8, -76, 0.5]]) + taper([[4, -64, 1.2], [-2, -76, 0.6]]) +
    taper([[24, -49, 2.4], [30, -58, 2], [40, -62, 1.6], [52, -66, 1.1], [60, -72, 0.6]]) + taper([[34, -60, 1.4], [38, -70, 0.9], [42, -76, 0.5]]) + taper([[46, -64, 1.2], [52, -74, 0.6]]);
  const tips = [[-14, -74], [8, -76], [-2, -76], [-6, -68], [60, -72], [42, -76], [52, -74], [52, -66], [12, -70], [38, -70]];
  const S = 1.55, X = 74, Y = 128;
  const W = ([x, y]) => [X + x * S, Y + y * S];
  return svg(defsG(), [
    rect('url(#sky)'), ...[0, 1, 2].map((k) => `<circle cx="${r1(X + 26 * S)}" cy="${r1(Y - 62 * S)}" r="${36 + k * 14}" fill="none" stroke="#f0ffc0" stroke-width="${1.4 - k * 0.4}" opacity="${r1(0.8 - k * 0.22)}"/>`).join(''),
    pool('halo', X + 26 * S, Y - 62 * S, 66, '#e8ffa0', 0.55), glyph(X + 26 * S, Y - 62 * S, 30, '#fff8d0', 12), rays(X + 26 * S, Y - 62 * S, 34, 110, 28, '#f0ffd0', 0.7, 0.3),
    ridge(R, 104, 4, 5, '#4a6a32', 'opacity=".9"'), ground(116, '#3a5226'),
    `<ellipse cx="${X + 4 * S}" cy="126" rx="90" ry="10" fill="none" stroke="#e8ff8a" stroke-width="1.4" opacity=".7"/><ellipse cx="${X + 4 * S}" cy="126" rx="60" ry="6" fill="none" stroke="#e8ff8a" stroke-width="1" opacity=".6"/>`,
    g('', Array.from({ length: 14 }, (_, i) => pine(i * 15 + 2, 120 + (i % 3) * 4, between(R, 8, 13), '#1a3014'))), troop(R, 150, 196, 132, 5, '#14200e'),
    g('filter="url(#rim)"', [`<g transform="translate(${X} ${Y}) scale(${S})">${solid(deerD(false) + ant)}</g>`]), eye(...W([31, -45]), 1.4, '#f0ff9a'),
    path(tips.flatMap(([x, y], i) => { const [wx, wy] = W([x, y]); return [leaf(wx, wy, 7, -1.6 + i * 0.7), leaf(wx, wy, 6, -0.2 + i * 0.5), leaf(wx, wy, 5, 2.2 + i * 0.4)]; }).join(''), '#6ac83a'),
    path(Array.from({ length: 22 }, () => { const x = between(R, 4, 196), y = between(R, 118, 138); return Array.from({ length: 5 }, (_, i) => leaf(x, y, 2.4, (i / 5) * Math.PI * 2)).join(''); }).join(''), '#ffe07a'),
    sparkles(R, 20, 0, 0, 200, 120, '#ffffff', 2.2), specks(R, 40, 0, 0, 200, 136, '#f0ffd0', 0.3, 1),
  ]);
}

/* ------------------------------------------------------------------ colorless */

/** C enchantment 0: a palm-sized river stone half sunk in grass and moss among a few pebbles, a single ancient rune carved into it glowing faint silver. */
export function ec0() {
  const R = rng(97200);
  const rune = 'M95 101L100 95L105 101M100 95V109M96 105h8';
  const pebbles = [[62, 118, 4, 2.4], [70, 122, 2.6, 1.6], [136, 120, 3.6, 2.2], [146, 116, 2.4, 1.5], [128, 126, 2.2, 1.4], [80, 128, 3, 1.8]].map(([x, y, rx, ry]) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${SIL}"/>`).join('');
  return svg(defsC(), [
    rect('url(#sky)'), ridge(R, 74, 3, 5, '#4a4e58'), ground(86, '#2e323a'), path(cloud(40, 60, 20) + cloud(160, 56, 22), '#8a8e98', 'opacity=".35" filter="url(#smoke)"'),
    grass(R, 88, 104, 80, '#3a3f48', 4, 9),
    pool('p', 100, 104, 44, '#dce8ff', 0.45), `<ellipse cx="100" cy="116" rx="34" ry="7" fill="#4a5a4e" opacity=".8"/>`, path(Array.from({ length: 20 }, (_, i) => { const a = Math.PI * (i / 19), x = 100 - Math.cos(a) * 33, y = 116 + Math.sin(a) * 6; return `M${r1(x - 1.4)} ${r1(y)}a1.4 1.2 0 1 0 2.8 0a1.4 1.2 0 1 0 -2.8 0Z`; }).join(''), '#6a7e6a'),
    g('filter="url(#rim)"', [path('M80 114Q80 96 98 92Q118 92 121 106Q122 116 102 118Q82 118 80 114Z', SIL), pebbles]),
    glowLine(rune, 1.1, '#b8c8ff', '#f4f8ff'),
    grass(R, 106, 120, 50, '#22252c', 5, 10), grass(R, 118, 142, 90, '#121318', 7, 16),
    specks(R, 18, 60, 60, 140, 110, '#e8eef8', 0.3, 0.8), sparkles(R, 4, 82, 72, 118, 94, '#ffffff', 1.5),
  ]);
}

/** C enchantment 2: a lone standing stone on a misty moor at moonrise, a spiral glyph glowing silver on its face. */
export function ec2() {
  const R = rng(97202);
  const spiral = Array.from({ length: 40 }, (_, i) => { const a = i * 0.42, rr = 1 + i * 0.32; return `${i ? 'L' : 'M'}${r1(100 + Math.cos(a) * rr)} ${r1(74 + Math.sin(a) * rr * 1.2)}`; }).join('');
  return svg(defsC(), [
    rect('url(#sky)'), moon(156, 30, 9, '#eef2fa', 2.5), specks(R, 30, 0, 0, 200, 60, '#ffffff', 0.2, 0.7),
    ridge(R, 98, 4, 5, '#3a3e48'), ground(110, '#22252c'),
    g('filter="url(#rim)"', [path('M86 122L84 70Q86 46 100 42Q114 46 116 70L114 122Z', SIL), path('M60 122l4 -6 6 6ZM132 122l6 -8 8 8Z', SIL)]),
    pool('s', 100, 74, 22, '#c8d8ff', 0.6), glowLine(spiral, 1, '#a8b8ff', '#f4f8ff'),
    path(cloud(50, 120, 22) + cloud(150, 122, 26) + cloud(100, 128, 20), '#a8acb8', 'opacity=".4" filter="url(#smoke)"'),
    sparkles(R, 6, 80, 40, 120, 100, '#ffffff', 1.6),
  ]);
}

/** C enchantment 3: a traveler sleeping on the ground with knees drawn up and head bowed, leaning back against a round boulder beside a campfire of crossed logs, a slow ring of floating crystal shards keeping watch around him. */
export function ec3() {
  const R = rng(97203);
  const cx = 96, cy = 56;
  const sh = Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * Math.PI * 2 + 0.3; return { x: cx + Math.cos(a) * 72, y: cy + Math.sin(a) * 12, a: between(R, -20, 20), s: 1.5 + Math.sin(a) * 0.35, front: Math.sin(a) > 0 }; });
  const links = sh.map((p, i) => { const q = sh[(i + 1) % sh.length]; return `M${r1(p.x)} ${r1(p.y)}L${r1(q.x)} ${r1(q.y)}`; }).join('');
  const boulder = smooth([[22, 122], [20, 102], [28, 82], [48, 72], [68, 76], [82, 92], [86, 110], [84, 122]]);
  const armD = taper([[93, 96, 6.2], [101, 108, 5.4], [116, 108, 4.6], [127, 104, 4.2]]);
  const headD = smooth([[92, 89], [95, 80], [103, 76], [111, 79], [115, 87], [111, 94], [102, 96]]);
  const man = taper([[87, 118, 16], [86, 106, 15], [90, 93, 13]]) + smooth([[86, 118], [84, 110], [92, 108], [96, 120]]) +
    taper([[90, 115, 12], [122, 91, 9]]) + taper([[122, 91, 8.6], [126, 118, 6.4]]) + taper([[116, 96, 7], [118, 119, 5.8]]) +
    'M121 117h11q3 0 3 3h-14ZM112 118h9l1 2h-10Z';
  const logs = taper([[130, 122, 4], [154, 113, 3]]) + taper([[154, 122, 4], [130, 113, 3]]) + taper([[134, 121, 3.4], [150, 121, 3.4]]) +
    [124, 131, 153, 160].map((x) => `M${x} 123a3 2.2 0 1 0 .01 0Z`).join('');
  return svg(defsC([cryGrad(), lin('stone', [[0, '#9a9eac'], [0.6, '#6a6e7c'], [1, '#4a4e5a']], 0.4, 1)]), [
    rect('url(#sky)'), specks(R, 40, 0, 0, 200, 70, '#ffffff', 0.2, 0.8), ridge(R, 92, 3, 5, '#3a3e48'), ground(104, '#2a2d34'),
    pool('w', cx, 80, 76, '#c8d8ff', 0.35), stroke(links, 0.6, '#dce8ff', 'opacity=".6" stroke-dasharray="2 2"'),
    ...sh.filter((p) => !p.front).map((p) => shard(p.x, p.y, p.s, p.a)),
    pool('ember', 156, 118, 16, '#ff8a3a', 0.35),
    path(boulder, 'url(#stone)', 'stroke="#c8d0e0" stroke-width=".8"'), path('M34 86Q46 76 62 78', 'none', 'stroke="#b8c0d0" stroke-width="2" opacity=".5" stroke-linecap="round"'), stroke('M40 96l6 8l-2 8M60 88l4 10M30 110l8 2', 0.7, '#3e424e'),
    g('filter="url(#rim)"', [solid(man), `<g transform="translate(14 0)">${solid(logs)}</g>`]), g('filter="url(#rim)"', [solid(armD)]), g('filter="url(#rim)"', [solid(headD)]),
    specks(R, 9, 150, 113, 162, 120, '#ff9a4a', 0.4, 0.9), circ(155, 117.5, 1.2, '#ffb060', 'opacity=".8"'), circ(159, 116.5, 0.9, '#ff7a30', 'opacity=".8"'),
    stroke('M155 110q3 -8 -1 -15q-3 -6 1 -12M159 109q-2 -6 2 -11', 0.7, '#c8ccd8', 'opacity=".4"'),
    ...sh.filter((p) => p.front).map((p) => shard(p.x, p.y, p.s, p.a)),
    sparkles(R, 8, 40, 70, 170, 116, '#ffffff', 1.6),
  ]);
}

/** C enchantment 4: a cloaked wanderer with a staff walking an old road, a ring of silver runes orbiting around him like a slow halo. */
export function ec4() {
  const R = rng(97204);
  const w = biped({ x: 100, ground: 124, h: 64, build: 1.0, stance: 1.1, robe: 0.4, armL: [0.5, 1.0, 0.9, 1.9], armR: [0.9, 0.6, 1.4, 0.2] });
  const cy = w.shoulderY + 10;
  const ring = (front) => `<path d="M46 ${cy}A54 12 0 0 ${front ? 0 : 1} 154 ${cy}" fill="none" stroke="#dce8ff" stroke-width="${front ? 1.4 : 0.8}" opacity="${front ? 0.95 : 0.5}"/>`;
  const RR = rng(97214);
  const marks = (front) => Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (front ? 0.08 : 1.08) + (i / 9) * Math.PI * 0.84, x = 100 + Math.cos(a) * 54, y = cy + Math.sin(a) * 12, k = 2.4; const v = i % 3; return v === 0 ? `M${r1(x - k)} ${r1(y - k)}L${r1(x + k)} ${r1(y - k)}L${r1(x)} ${r1(y + k)}` : v === 1 ? `M${r1(x)} ${r1(y - k)}V${r1(y + k)}M${r1(x - k)} ${r1(y)}L${r1(x + k)} ${r1(y - k)}` : `M${r1(x - k)} ${r1(y + k)}L${r1(x)} ${r1(y - k)}L${r1(x + k)} ${r1(y + k)}`; }).join('');
  return svg(defsC(), [
    rect('url(#sky)'), path('M14 100V64h8v-8h10v44ZM164 100V70l8 -6 8 6v30Z', '#4a4e58', 'opacity=".7"'), ridge(R, 96, 3, 5, '#3a3e48'), ground(104, '#2a2e36'),
    path('M60 146L92 104H108L140 146Z', '#3a3e48'), stroke('M84 116l2 -1M110 122l3 1M96 132l3 0', 1, '#4a4e58'),
    pool('a', 100, cy, 60, '#dce8ff', 0.35), ring(false), glowLine(marks(false), 0.6, '#a8b8e8', '#dce8ff'),
    g('filter="url(#rim)"', [fig(w), path(cowl(w, 1), SIL), stroke(`M${r1(w.hands.L[0] - 3)} 126L${r1(w.hands.L[0] + 3)} ${r1(w.head[1] - 6)}`, 1.8)]),
    circ(w.hands.L[0] + 3, w.head[1] - 7, 2, '#f4f8ff', 'filter="url(#glow)"'),
    ring(true), glowLine(marks(true), 0.8, '#b8c8ff', '#ffffff'), sparkles(RR, 8, 46, cy - 20, 154, cy + 14, '#ffffff', 1.6),
    specks(R, 20, 0, 0, 200, 110, '#e8eef8', 0.3, 0.8),
  ]);
}

/** C enchantment 5: an ancient stone archway atop worn steps, its opening filled by a turning silver rune circle, a small robed pilgrim climbing toward it. */
export function ec5() {
  const R = rng(97205);
  const p = biped({ x: 46, ground: 128, h: 30, build: 0.95, robe: 1, armL: [-0.3, 1.0, -0.4, 2.0], armR: [0.6, -0.4, 1.2, -1.2] });
  return svg(defsC(), [
    rect('url(#sky)'), path(cloud(40, 30, 26) + cloud(170, 40, 28), '#7a7e88', 'opacity=".4" filter="url(#smoke)"'), ridge(R, 96, 4, 5, '#3a3e48'), ground(108, '#2a2e36'),
    pool('gate', 110, 64, 56, '#dce8ff', 0.5), beam(110, 64, 110, 128, 20, 40, '#dce8ff', 0.18),
    circ(110, 64, 28, '#c8d4ec', 'opacity=".22"'), glyph(110, 64, 27, '#f4f8ff', 10), stroke(runeRing(R, 110, 64, 18, 8), 0.8, '#ffffff'), circ(110, 64, 4, '#ffffff', 'filter="url(#glow)"'),
    g('filter="url(#rim)"', [solid('M72 108V60Q72 24 110 22Q148 24 148 60V108H140V62Q140 32 110 30Q80 32 80 62V108ZM66 108h88v6H66ZM58 114h104v6H58ZM50 120h120v8H50ZM104 20l6 -8 6 8Z'), fig(p), path(cowl(p, 1), SIL)]),
    stroke('M84 70h-3M84 86h-3M139 70h-3M139 86h-3', 1, '#c8d4ec'),
    sparkles(R, 10, 70, 30, 150, 100, '#ffffff', 1.8), specks(R, 20, 0, 0, 200, 110, '#e8eef8', 0.3, 0.8),
  ]);
}

/** C enchantment 6: a ring of towering monoliths on a plain, a great rune circle hovering flat above them and pouring a pale column of light into the center, tiny figures among the stones. */
export function ec6() {
  const R = rng(97206);
  const stones = Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * Math.PI * 2 + 0.2, sn = Math.sin(a); return { x: 100 + Math.cos(a) * 70, y: 112 + sn * 12, h: 34 * (1 + sn * 0.25), w: 7 * (1 + sn * 0.2), back: sn < 0 }; });
  const mono = ({ x, y, h, w }) => `M${r1(x - w)} ${r1(y)}L${r1(x - w * 0.85)} ${r1(y - h)}Q${r1(x)} ${r1(y - h - w * 0.5)} ${r1(x + w * 0.85)} ${r1(y - h)}L${r1(x + w)} ${r1(y)}Z`;
  const lintel = `M${r1(stones[0].x - 4)} ${r1(stones[0].y - stones[0].h - 4)}h-30v5h30Z`;
  return svg(defsC(), [
    rect('url(#sky)'), ridge(R, 92, 3, 5, '#3a3e48'), ground(100, '#2a2e36'),
    g('filter="url(#rim)"', [solid(stones.filter((s) => s.back).map(mono).join(''))]),
    beam(100, 34, 100, 112, 40, 30, '#e8f0ff', 0.25), beam(100, 34, 100, 112, 14, 10, '#ffffff', 0.35), `<ellipse cx="100" cy="112" rx="40" ry="7" fill="#e8f0ff" opacity=".5" filter="url(#glow)"/>`,
    flatGlyph(100, 34, 60, 0.26, '#f4f8ff', 12), pool('top', 100, 34, 70, '#dce8ff', 0.45), stroke(runeRing(R, 100, 34, 48, 14, 0.26), 0.7, '#ffffff'),
    g('filter="url(#rim)"', [troop(R, 86, 112, 112, 7, SIL)]),
    g('filter="url(#rim)"', [solid(stones.filter((s) => !s.back).map(mono).join('') + lintel)]),
    specks(R, 30, 0, 0, 200, 120, '#e8eef8', 0.3, 0.9), sparkles(R, 10, 40, 20, 160, 110, '#ffffff', 1.8),
  ]);
}

/** C enchantment 7: a vast void sigil torn open in the grey sky, an empty black eye ringed by silver rune circles, pale tendrils reaching down over a ruined plain and tiny fleeing figures. */
export function ec7() {
  const R = rng(97207);
  const cx = 100, cy = 50;
  const ruins = 'M10 124V104h6v-6h4v26ZM30 124V110h10v14ZM150 124V100h5v-8h5v32ZM172 124V108h12v16ZM60 124V116h8v8Z';
  return svg(defsCV(), [
    rect('url(#sky)'), path(cloud(30, 40, 30) + cloud(170, 34, 34) + cloud(100, 96, 40), '#4a4c56', 'opacity=".5" filter="url(#smoke)"'),
    pool('v', cx, cy, 90, '#c8d0e8', 0.35), ...[0, 1, 2].map((k) => `<circle cx="${cx}" cy="${cy}" r="${34 + k * 12}" fill="none" stroke="#dce4f4" stroke-width="${1.2 - k * 0.3}" opacity="${r1(0.85 - k * 0.2)}" ${k === 1 ? 'stroke-dasharray="3 3"' : ''}/>`).join(''),
    stroke(runeRing(R, cx, cy, 40, 16), 0.9, '#f0f4ff'), rays(cx, cy, 58, 100, 24, '#dce4f4', 0.6, 0.35),
    `<path d="M${cx - 30} ${cy}Q${cx} ${cy - 22} ${cx + 30} ${cy}Q${cx} ${cy + 22} ${cx - 30} ${cy}Z" fill="#000" stroke="#f0f4ff" stroke-width="1.6"/>`, circ(cx, cy, 9, '#0a0a12', 'stroke="#c8d0e8" stroke-width=".8"'), specks(R, 16, cx - 22, cy - 8, cx + 22, cy + 8, '#ffffff', 0.2, 0.6),
    ...[[-14, -40, -64], [-6, -16, -26], [6, 18, 30], [14, 42, 66], [0, -2, 4]].map(([a, b, c], i) => { const d = taper([[cx + a, cy + 10, 4], [cx + b, cy + 36, 3], [cx + (b + c) / 2 + (i % 2 ? 6 : -6), cy + 56, 2], [cx + c, cy + 72, 0.8]]); return path(d, '#c8d0e8', 'opacity=".35" filter="url(#glow)"') + path(d, '#e8eef8', 'opacity=".55"'); }),
    ridge(R, 112, 3, 5, '#2a2c34'), ground(120, '#1e2026'), path('M40 124l20 -6 10 8 16 -4M120 126l18 -8 14 6', 'none', 'stroke="#dce4f4" stroke-width=".7" opacity=".6"'),
    g('filter="url(#rim)"', [solid(ruins), troop(R, 84, 120, 128, 7, SIL)]),
    specks(R, 30, 0, 0, 200, 120, '#e8eef8', 0.3, 0.9),
  ]);
}

/** C enchantment 8+: a colossal faceless stone guardian seated on the edge of the world, a sky-wide halo of concentric rune rings turning behind it as a tiny city sleeps at its feet. */
export function ec8() {
  const R = rng(97208);
  const cx = 100, hy = 36;
  const body = smooth([[92, 40], [91, 28], [95, 20], [100, 18], [105, 20], [109, 28], [108, 40]]) + 'M90 23L92 12L96 18L100 7L104 18L108 12L110 23Z' +
    smooth([[88, 40], [76, 45], [70, 54], [72, 76], [76, 94], [124, 94], [128, 76], [130, 54], [124, 45], [112, 40]]) +
    taper([[72, 50, 12], [57, 70, 9], [53, 92, 8], [60, 104, 7]]) + taper([[128, 50, 12], [143, 70, 9], [147, 92, 8], [140, 104, 7]]) +
    'M64 92H136V108H64ZM66 106H92L90 122H68ZM108 106H134L132 122H110ZM46 128L50 120H150L154 128Z';
  const city = 'M0 130V122h6v-6h5v6h6v8ZM20 130V118l4 -5 4 5v12ZM150 130V120h8v-6h4v6h6v10ZM172 130V116l5 -5 5 5v14ZM186 130V122h14v8Z';
  return svg(defsCV(), [
    rect('url(#sky)'), ...[0, 1, 2, 3].map((k) => `<circle cx="${cx}" cy="${hy}" r="${26 + k * 18}" fill="none" stroke="#e8eef8" stroke-width="${1.4 - k * 0.25}" opacity="${r1(0.9 - k * 0.18)}" ${k % 2 ? 'stroke-dasharray="4 3"' : ''}/>`).join(''),
    pool('halo', cx, hy, 100, '#dce4f4', 0.45), stroke(runeRing(R, cx, hy, 35, 14) + runeRing(R, cx, hy, 71, 24), 0.9, '#ffffff'), rays(cx, hy, 82, 140, 30, '#dce4f4', 0.6, 0.3),
    ridge(R, 112, 3, 5, '#2a2c34'), ground(122, '#1e2026'),
    g('filter="url(#rim)"', [solid(body, '#14151a')]), stroke('M76 70h48M66 100h68M100 46v46', 0.7, '#5a5e6a', 'opacity=".6"'), circ(100, 68, 5, '#f4f8ff', 'filter="url(#glow)"'), circ(100, 68, 2.4, '#ffffff'),
    g('filter="url(#rim)"', [solid(city), troop(R, 34, 60, 132, 4, SIL), troop(R, 132, 150, 132, 4, SIL)]), path('M3 124h2v2h-2ZM153 122h2v2h-2ZM190 124h2v2h-2Z', '#e8eef8'),
    specks(R, 40, 0, 0, 200, 120, '#e8eef8', 0.3, 0.9), sparkles(R, 10, 0, 0, 200, 110, '#ffffff', 1.8),
  ]);
}
