// Enchantments, part 8: three-color black-red-green, blue-black-green, blue-black-red and blue-red-green. Enchantments are lasting magic: auras, wards, blessings, curses, sigils, bonds.
import { svg, lin, ramp, blur, rect, path, g, circ, ridge, pine, oak, fern, specks, smooth, rimFilter, rng, between, r1, eye, moon, solid, blobPath } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { cloud } from './pairs1.mjs';
import { fireGrad, flames } from './pairs2.mjs';
import { SIL, pool, fig, stroke, bolt, zap, beam, glyph, vortex, sparkles } from './spellkit.mjs';

const base = (stops, rimC, extra = []) => [lin('sky', stops), fireGrad(), rimFilter('rim', rimC, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), ...extra];
const defsBRG = (x = []) => base([[0, '#14040e'], [0.45, '#5a0e1a'], [0.78, '#a8401a'], [1, '#c8a84a']], '#ffc890', x);
const defsUBG = (x = []) => base([[0, '#050a14'], [0.45, '#2a1e4a'], [0.78, '#24545a'], [1, '#7a9a4a']], '#b8ffd8', [lin('sea', [[0, '#3a7a7a'], [1, '#0a1a1e']]), ...x]);
const defsUBR = (x = []) => base([[0, '#04060e'], [0.45, '#22184a'], [0.78, '#6a1a3a'], [1, '#d0501a']], '#c8d8ff', [lin('sea', [[0, '#2a4a7a'], [1, '#060a1a']]), ...x]);
const defsURG = (x = []) => base([[0, '#0a2a5a'], [0.45, '#3a7aaa'], [0.75, '#e0803a'], [1, '#e8d070']], '#fff0c0', [lin('sea', [[0, '#3a8ab8'], [1, '#0a2a4a']]), ...x]);
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);

const fireball = (x, y, r) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r * 1.8)}" fill="#ff8a2a" opacity=".35" filter="url(#glow)"/><circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="url(#fire)"/><circle cx="${r1(x - r * 0.2)}" cy="${r1(y - r * 0.2)}" r="${r1(r * 0.45)}" fill="#fff6c4"/>`;
const cowl = (b, dir = 1) => { const u = b.unit, [hx, hy] = b.head, d = dir; return smooth([[hx - d * u * 0.4, hy + u * 0.7], [hx - d * u * 0.85, hy - u * 0.05], [hx - d * u * 0.4, hy - u * 0.95], [hx + d * u * 0.45, hy - u * 0.7], [hx + d * u * 0.78, hy + u * 0.05], [hx + d * u * 0.35, hy + u * 0.6]]); };
const crownOf = (b, k = 1) => { const u = b.unit * k, [hx, hy] = b.head; return `M${r1(hx - u * 0.6)} ${r1(hy - u * 0.45)}l0 ${r1(-u * 0.75)}l${r1(u * 0.3)} ${r1(u * 0.4)}l${r1(u * 0.3)} ${r1(-u * 0.6)}l${r1(u * 0.3)} ${r1(u * 0.6)}l${r1(u * 0.3)} ${r1(-u * 0.4)}v${r1(u * 0.75)}Z`; };
const cape = (b, dir = 1, flare = 1) => { const u = b.unit, x = b.head[0]; return smooth([[x - u * 0.9, b.shoulderY], [x + u * 0.9, b.shoulderY], [x + u * 1.6 - dir * u * flare, b.ground - u * 0.3], [x - dir * u * 2.6 * flare, b.ground, 0], [x - u * 1.6 - dir * u * 1.2 * flare, b.ground - u * 0.6]]); };
const skullD = (x, y, s) => `M${r1(x - 6 * s)} ${r1(y)}a${r1(6 * s)} ${r1(6 * s)} 0 1 1 ${r1(12 * s)} 0v${r1(3 * s)}l${r1(-2 * s)} ${r1(2 * s)}h${r1(-8 * s)}l${r1(-2 * s)} ${r1(-2 * s)}Z`;
const sockets = (x, y, s, col) => `<g fill="${col}"><ellipse cx="${r1(x - 2.4 * s)}" cy="${r1(y + 0.4 * s)}" rx="${r1(1.6 * s)}" ry="${r1(2 * s)}"/><ellipse cx="${r1(x + 2.4 * s)}" cy="${r1(y + 0.4 * s)}" rx="${r1(1.6 * s)}" ry="${r1(2 * s)}"/></g>`;
const house = (x, y, s = 1) => `M${r1(x)} ${r1(y)}v${r1(-5 * s)}l${r1(3.5 * s)} ${r1(-3.5 * s)}l${r1(3.5 * s)} ${r1(3.5 * s)}v${r1(5 * s)}Z`;
const tower = (x, y, w, h) => `M${r1(x - w / 2)} ${r1(y)}V${r1(y - h)}h${r1(w * 0.2)}v-2h${r1(w * 0.2)}v2h${r1(w * 0.2)}v-2h${r1(w * 0.2)}v2h${r1(w * 0.2)}V${r1(y)}Z`;
const ship = (x, y, s, a = 0, fill = SIL) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})"><path d="M-20 0Q-16 8 0 8Q16 8 22 -2L24 -8L18 -2Z" fill="${fill}"/><path d="M0 0V-24M-10 0V-16" stroke="${fill}" stroke-width="1.6"/><path d="M1 -22Q12 -16 14 -4H1ZM-9 -15Q-2 -10 -1 -3H-9Z" fill="${fill}"/></g>`;
const palm = (x, y, h, lean, fill) => { const tx = x + lean, ty = y - h; return path(taper([[x, y, h * 0.08], [x + lean * 0.4, y - h * 0.5, h * 0.06], [tx, ty, h * 0.05]]) + [200, 230, 265, 300, 335, 160, 20].map((a) => { const c = Math.cos((a * Math.PI) / 180), s = Math.sin((a * Math.PI) / 180), L = h * 0.42; return taper([[tx, ty, h * 0.07], [tx + c * L * 0.5, ty + s * L * 0.5 - h * 0.06, h * 0.06], [tx + c * L, ty + s * L * 0.6 + h * 0.1, h * 0.012]]); }).join(''), fill); };
const deadTree = (x, y, h, fill, dir = 1) => path(taper([[x, y, h * 0.1], [x + dir * h * 0.05, y - h * 0.5, h * 0.06], [x - dir * h * 0.05, y - h, h * 0.02]]) + taper([[x + dir * h * 0.04, y - h * 0.45, h * 0.04], [x + dir * h * 0.25, y - h * 0.7, h * 0.02], [x + dir * h * 0.4, y - h * 0.72, h * 0.01]]) + taper([[x, y - h * 0.65, h * 0.035], [x - dir * h * 0.22, y - h * 0.85, h * 0.01]]), fill);
const waves = (R, n, x0, x1, y0, y1, color, op = 0.6) => stroke(Array.from({ length: n }, () => { const x = between(R, x0, x1), y = between(R, y0, y1), w = between(R, 4, 10); return `M${r1(x)} ${r1(y)}q${r1(w / 2)} -2 ${r1(w)} 0`; }).join(''), 0.7, color, `opacity="${op}"`);
const flat = (cx, cy, k, body) => `<g transform="translate(${cx} ${cy}) scale(1 ${k}) translate(${-cx} ${-cy})">${body}</g>`;
const fork = (x0, y0, x1, y1, seed, w, glow, core) => { const R = rng(seed); const main = bolt(x0, y0, x1, y1, seed, 8, 8); const mx = x0 + (x1 - x0) * 0.5, my = y0 + (y1 - y0) * 0.5; return zap(main, w, glow, core) + zap(bolt(mx, my, mx + between(R, -24, 24), my + (y1 - y0) * 0.35, seed + 7, 4, 5), w * 0.6, glow, core); };
/** A lit glow-and-core stroke. */
const glowLine = (d, w, glowC, core) => stroke(d, w * 3, glowC, 'opacity=".55" filter="url(#glow)"') + stroke(d, w, core);
/** A rune ring laid flat in perspective, with a soft glow under it. */
const flatRing = (cx, cy, r, sq, glowC, core, n = 8) => `<g transform="translate(${cx} ${cy}) scale(1 ${sq})"><g filter="url(#glow)" opacity=".9">${glyph(0, 0, r, glowC, n)}</g>${glyph(0, 0, r, core, n)}</g>`;
/** One leaf from (x, y), length s, pointing at angle a (radians). */
const leaf = (x, y, s, a) => { const tx = x + Math.cos(a) * s, ty = y + Math.sin(a) * s, mx = (x + tx) / 2, my = (y + ty) / 2, nx = -Math.sin(a) * s * 0.32, ny = Math.cos(a) * s * 0.32; return `M${r1(x)} ${r1(y)}Q${r1(mx + nx)} ${r1(my + ny)} ${r1(tx)} ${r1(ty)}Q${r1(mx - nx)} ${r1(my - ny)} ${r1(x)} ${r1(y)}Z`; };
const leaves = (R, n, x0, y0, x1, y1, s) => Array.from({ length: n }, () => leaf(between(R, x0, x1), between(R, y0, y1), between(R, s * 0.6, s), between(R, 0, Math.PI * 2))).join('');
/** A vine drawn as a wavy line through points, with leaves along it. */
const vine = (R, pts, col, w = 1.2, leafC = '#6ad83a', n = 6) => { const d = 'M' + pts.map(([x, y]) => `${r1(x)} ${r1(y)}`).join('L'); let lv = ''; for (let i = 0; i < n; i++) { const k = Math.min(pts.length - 2, Math.floor((i / n) * (pts.length - 1))), t = R(); const [ax, ay] = pts[k], [bx, by] = pts[k + 1]; lv += leaf(ax + (bx - ax) * t, ay + (by - ay) * t, between(R, 2.6, 4), between(R, 0, Math.PI * 2)); } return stroke(d, w, col, 'stroke-linejoin="round"') + path(lv, leafC); };
const capD = (x, top, w) => `M${r1(x - w / 2)} ${r1(top)}Q${r1(x - w * 0.48)} ${r1(top - w * 0.5)} ${r1(x)} ${r1(top - w * 0.52)}Q${r1(x + w * 0.48)} ${r1(top - w * 0.5)} ${r1(x + w / 2)} ${r1(top)}Q${r1(x)} ${r1(top - w * 0.1)} ${r1(x - w / 2)} ${r1(top)}Z`;
const capGlow = (x, top, w, col, spot = '#f4ffe0') => path(capD(x, top, w), col, 'filter="url(#glow)" opacity=".7"') + path(capD(x, top, w), col, `stroke="${SIL}" stroke-width=".6"`) + circ(x - w * 0.18, top - w * 0.3, w * 0.05, spot) + circ(x + w * 0.12, top - w * 0.36, w * 0.04, spot);
/** A leafy tree crown of ragged blobs around (cx, cy). */
const canopy = (R, cx, cy, rx, ry, n, rMin, rMax) => {
  let d = `M${r1(cx - rx * 0.8)} ${r1(cy)}a${r1(rx * 0.8)} ${r1(ry * 0.75)} 0 1 0 ${r1(rx * 1.6)} 0a${r1(rx * 0.8)} ${r1(ry * 0.75)} 0 1 0 ${r1(-rx * 1.6)} 0Z`;
  for (let i = 0; i < n; i++) { const a = between(R, 0, Math.PI * 2), k = 0.55 + R() * 0.45, r = between(R, rMin, rMax) * (1.2 - k * 0.5); d += blobPath(cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k, r); }
  const m = Math.round(n * 1.4);
  for (let i = 0; i < m; i++) { const a = (i / m) * Math.PI * 2 + between(R, -0.1, 0.1), x = cx + Math.cos(a) * rx * 1.02, y = cy + Math.sin(a) * ry * 1.05; d += leaf(x - Math.cos(a) * 2, y - Math.sin(a) * 2, between(R, rMax * 0.6, rMax * 1.0), a + between(R, -0.5, 0.5)); }
  return d;
};

/* ------------------------------------------------------------------ creatures */

const panther = (x, y, s, flip = 1) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">${solid(smooth([[-26, -2], [-22, -10], [-6, -12], [8, -11], [16, -6], [14, 2], [-8, 4], [-22, 3]]) + smooth([[12, -9], [15, -15], [16, -21, 0], [20, -17], [24, -17], [27, -21, 0], [28, -15], [33, -12], [35, -9, 0], [31, -6], [22, -4], [14, -3]]) + taper([[12, 0, 5], [17, 8, 3.6], [19, 15, 2.8], [23, 17, 2.2]]) + taper([[6, 2, 5], [6, 10, 3.6], [4, 15, 2.8], [8, 17, 2.2]]) + taper([[-17, 0, 7], [-11, 8, 4.4], [-19, 15, 3], [-15, 17, 2.4]]) + taper([[-22, -1, 7], [-28, 8, 4.4], [-26, 15, 3], [-22, 17, 2.4]]) + taper([[-24, -6, 3], [-36, -12, 2.4], [-46, -8, 1.8], [-50, 0, 1.4]]), SIL)}</g>`;
/** A crocodile facing right in local units; `mouth` colors the glow in its open jaws. */
const croc = (x, y, s, a, mouth = '#ff4a2a', eyeC = '#ffd04a') => {
  const sil = solid(smooth([[-40, 2], [-30, -7], [-8, -11], [12, -10], [26, -7], [32, -2], [24, 4], [-8, 6], [-34, 6]]) + taper([[-34, 0, 12], [-56, 2, 7], [-78, 6, 2]]) + 'M24 -9L42 -16L64 -26L69 -22L46 -6L28 -2Z' + 'M28 1L46 3L66 6L66 10L44 10L26 6Z' + 'M26 -10l4 -5 5 4Z' + taper([[16, 2, 5], [24, 8, 3.6], [30, 8, 2.4]]) + taper([[8, 4, 5], [6, 12, 3.6], [12, 14, 2.4]]) + taper([[-24, 4, 6], [-30, 12, 4], [-24, 14, 3]]) + 'M-32 -7l3 -4 3 4 3 -4 3 4 3 -4 3 4 3 -4 3 4 3 -4 3 4 3 -4 3 4Z', SIL);
  const teeth = Array.from({ length: 6 }, (_, i) => { const t = i / 5, ux = 40 + t * 26, uy = -7.6 - t * 13, lx = 40 + t * 24, ly = 3.2 + t * 2.6; return `M${r1(ux)} ${r1(uy)}l1.4 3.4l1.6 -3.8ZM${r1(lx)} ${r1(ly)}l1.4 -3.4l1.6 3.6Z`; }).join('');
  const T = `transform="translate(${x} ${y}) rotate(${a}) scale(${s})"`;
  return { sil: `<g ${T}>${sil}</g>`, extra: `<g ${T}>${path('M44 -5L64 -18L64 4L44 4Z', mouth, 'opacity=".55" filter="url(#glow)"')}${path(teeth, '#f0e8d0')}${circ(30, -11, 1.2, eyeC)}</g>`, at: (px, py) => [x + px * s, y + py * s] };
};
const rex = (x, y, s, flip = 1) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">${solid(smooth([[-30, -30], [-12, -40], [8, -44], [22, -42], [26, -32], [14, -22], [-10, -18], [-30, -22]]) + 'M14 -42L20 -54L36 -62L54 -60L58 -54L42 -52L36 -50L52 -46L54 -42L38 -41L24 -32Z' + 'M20 -55l3 -5 4 3Z' + taper([[-26, -28, 14], [-48, -30, 9], [-72, -26, 4.4], [-92, -18, 1.4]]) + taper([[-4, -28, 16], [4, -12, 9], [-4, 2, 6], [2, 12, 5]]) + 'M-4 11L12 11L16 15L-6 15Z' + taper([[-16, -26, 14], [-24, -10, 8], [-16, 3, 5.4], [-22, 12, 4.4]]) + 'M-30 11L-16 11L-12 15L-32 15Z' + taper([[18, -34, 3.4], [26, -28, 2.2], [28, -24, 1.4]]) + 'M-10 -42l3 -5 3 4 3 -5 3 4 3 -5 3 4Z', SIL)}${path('M37 -51L52 -47L52 -43L38 -43Z', '#ff5a2a', 'opacity=".7" filter="url(#soft)"')}${path('M38 -52l1.2 2.6l1.2 -2.6M42 -51.6l1.2 2.6l1.2 -2.6M46 -51l1.2 2.6l1.2 -2.6M40 -41.4l1.2 -2.6l1.2 2.6M44 -41.4l1.2 -2.6l1.2 2.6', '#f0e8d0')}${circ(40, -57, 1.4, '#ffd04a')}</g>`;
const wolfP = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${solid(smooth([[-28, 0], [-24, -9], [-8, -12], [6, -12], [16, -6], [12, 4], [-10, 6], [-24, 5]]) + taper([[10, -8, 9], [20, -14, 7]]) + 'M16 -20L24 -22L32 -18L38 -15L32 -11L38 -9L28 -7L18 -11Z' + 'M18 -20l1 -8 5 6ZM22 -21l3 -7 3 6Z' + taper([[10, 0, 6], [18, 4, 4.4], [26, 4, 3.4], [32, 6, 2.6]]) + taper([[6, 2, 6], [12, 10, 4.4], [12, 18, 3.4], [16, 20, 2.6]]) + taper([[-20, 2, 7], [-26, 10, 5], [-22, 18, 3.6], [-26, 20, 2.6]]) + taper([[-16, 4, 7], [-26, 8, 5], [-36, 8, 3.6], [-42, 10, 2.6]]) + smooth([[-24, -4], [-36, -12], [-50, -8], [-42, 0], [-28, 2]]), SIL)}</g>`;

/* ------------------------------------------------------------------ black-red-green */

/** BRG enchantment 2: a black panther crouched on a mossy jungle rock, red claw-mark war paint glowing on its flank, a violet blood-rune burning on its shoulder and embers in its eyes. */
export function ebrg2() {
  const R = rng(98102);
  const P = (px, py) => `translate(${r1(98 + px * 1.15)} ${r1(82 + py * 1.15)})`;
  return svg(defsBRG(), [
    rect('url(#sky)'), moon(156, 28, 9, '#e8506a', 2.2), pool('v', 100, 70, 70, '#9a3ad8', 0.4),
    g('', Array.from({ length: 8 }, (_, i) => oak(R, i * 28 + 4, 108, between(R, 30, 44), '#1e3414'))),
    ground(106, '#1a2610'),
    pool('g', 100, 100, 50, '#7aff4a', 0.4),
    g('filter="url(#rim)"', [path('M44 132Q46 110 66 102Q100 96 134 102Q156 110 158 132Z', SIL), panther(98, 82, 1.15, 1)]),
    stroke('M50 116q20 -10 40 -12M110 103q20 1 40 12', 1.4, '#5ac83a', 'opacity=".85"'),
    path(leaves(R, 16, 52, 100, 150, 112, 3.4), '#6ad83a'),
    `<g transform="translate(98 82) scale(1.15)">${glowLine('M-16 -10l3 7M-10 -11l3 8M-4 -11l3 8', 0.8, '#ff2a1a', '#ffb090')}${`<g filter="url(#glow)">${glyph(6, -5, 3.6, '#c06aff', 4)}</g>`}${glyph(6, -5, 3.6, '#f0d8ff', 4)}</g>`,
    `<g transform="${P(25, -13)}">${eye(0, 0, 1.1, '#ff4a1a', -1)}</g>`, circ(98 + 25 * 1.15, 82 - 13 * 1.15, 3.4, '#ff4a1a', 'opacity=".5" filter="url(#glow)"'),
    ...Array.from({ length: 6 }, (_, i) => fireball(between(R, 80, 120), between(R, 50, 66) - i, between(R, 0.8, 1.4))).join(''),
    fern(4, 134, 32, -1.3, 0.1, '#2a5a18'), fern(196, 134, 30, -1.9, -0.1, '#2a5a18'), fern(186, 136, 22, -1.2, 0.12, '#24481a'),
    sparkles(R, 6, 60, 30, 140, 70, '#d08aff', 1.4), specks(R, 30, 30, 30, 170, 110, '#ffb050', 0.3, 1),
  ]);
}

/** BRG enchantment 3: a jungle totem of three stacked skulls bound in green vines, the horned top skull crowned in red fire, a violet rune ring glowing at its foot among the ferns. */
export function ebrg3() {
  const R = rng(98103);
  const sk = [[100, 58, 1.8], [100, 82, 1.7], [100, 105, 1.6]];
  return svg(defsBRG(), [
    rect('url(#sky)'), moon(42, 30, 10, '#e8506a', 2.4), pool('v', 100, 60, 80, '#8a2ab8', 0.45),
    g('', Array.from({ length: 7 }, (_, i) => palm(i * 32 + 6, 118, between(R, 34, 46), between(R, -8, 8), '#1e3414'))),
    ground(118, '#1e1a0e'),
    flatRing(100, 124, 46, 0.22, '#c06aff', '#f0d8ff', 10),
    pool('f', 100, 40, 30, '#ff6a1a', 0.7),
    path(flames(R, 9, 90, 110, 50, 10, 26, 3, 6), 'url(#fire)'),
    g('filter="url(#rim)"', [path('M96 126V50h8v76Z', SIL), path(sk.map(([x, y, s]) => skullD(x, y, s * 1.08)).join('') + 'M90 54Q76 48 76 34Q84 44 93 48ZM110 54Q124 48 124 34Q116 44 107 48Z', SIL)]),
    ...sk.map(([x, y, s], i) => path(skullD(x, y, s), '#e0d0b4', `stroke="${SIL}" stroke-width=".6"`) + sockets(x, y, s, SIL) + circ(x - 2.4 * s, y + 0.6 * s, 0.8 * s, i === 1 ? '#c06aff' : '#ff4a1a') + circ(x + 2.4 * s, y + 0.6 * s, 0.8 * s, i === 1 ? '#c06aff' : '#ff4a1a') + stroke(`M${r1(x - 2 * s)} ${r1(y + 3.6 * s)}v${r1(1.4 * s)}M${r1(x)} ${r1(y + 3.6 * s)}v${r1(1.6 * s)}M${r1(x + 2 * s)} ${r1(y + 3.6 * s)}v${r1(1.4 * s)}`, 0.5 * s, SIL)).join(''),
    circ(100 - 2.4 * 1.8, 58 + 1, 3, '#ff4a1a', 'opacity=".5" filter="url(#glow)"'), circ(100 + 2.4 * 1.8, 58 + 1, 3, '#ff4a1a', 'opacity=".5" filter="url(#glow)"'),
    path('M98 67q-1 4 0 7q2 -3 0 -7ZM103 67q-1 3 0 5q1.4 -2 0 -5Z', '#c8102a'),
    vine(R, [[86, 126], [110, 116], [88, 104], [112, 94], [88, 84], [112, 72], [92, 62]], '#2a6a1a', 1.1, '#7aea4a', 10),
    fern(10, 128, 30, -1.4, 0.1, '#2a5a18'), fern(60, 128, 22, -1.6, 0.1, '#2a5a18'), fern(142, 128, 22, -1.5, -0.1, '#2a5a18'), fern(192, 128, 30, -1.8, -0.1, '#2a5a18'),
    sparkles(R, 8, 50, 90, 150, 126, '#d08aff', 1.4), specks(R, 30, 60, 10, 140, 70, '#ffb050', 0.3, 1),
  ]);
}

/** BRG enchantment 6: a huge tyrant lizard roaring from the top of a crumbling vine-choked jungle temple, a vast violet blood sigil burning in the sky behind its head and fire raging through the palms below. */
export function ebrg6() {
  const R = rng(98106);
  const temple = 'M60 128V114H70V102H80V90H140V102H150V114H160V128Z';
  const broken = 'M134 90l4 -6 3 4 3 -3V90ZM80 90l2 -5 4 3 3 -4 2 6Z';
  return svg(defsBRG(), [
    rect('url(#sky)'), pool('sig', 70, 40, 60, '#b03aff', 0.5),
    `<g filter="url(#glow)" opacity=".9">${glyph(68, 40, 30, '#c06aff', 12)}</g>`, glyph(68, 40, 30, '#f0d0ff', 12),
    path(cloud(160, 26, 30) + cloud(186, 52, 20), '#3a0a2a', 'opacity=".6" filter="url(#smoke)"'),
    g('', Array.from({ length: 12 }, (_, i) => palm(i * 18 + 2, 126, between(R, 18, 28), between(R, -5, 5), '#2a4a18'))),
    path(flames(R, 22, 0, 200, 126, 8, 26, 3, 7), 'url(#fire)', 'opacity=".9"'),
    ground(126, '#2a1a0c'),
    pool('tf', 110, 110, 40, '#ff5a1a', 0.5),
    g('filter="url(#rim)"', [path(temple + broken + 'M54 128l6 -4 5 4ZM164 128l-4 -6 -6 6Z', SIL), rex(112, 76, 0.9, -1)]),
    path('M104 128V118Q110 110 116 118V128Z', '#ff8a2a'), path('M106 128V119Q110 114 114 119V128Z', '#fff0a0', 'opacity=".7"'),
    vine(R, [[62, 126], [66, 112], [74, 104], [78, 92]], '#2a6a1a', 1.3, '#7aea4a', 8), vine(R, [[158, 126], [154, 112], [148, 104], [144, 94]], '#2a6a1a', 1.3, '#7aea4a', 8),
    vine(R, [[92, 128], [96, 116], [90, 104], [96, 92]], '#2a6a1a', 1.1, '#7aea4a', 6),
    ...[[50, 120, 4], [168, 118, 3.4], [58, 108, 3]].map(([x, y, s]) => path(`M${x} ${y}l${s} -${s}l${s} ${s * 0.6}l-${s * 0.4} ${s}Z`, SIL, 'stroke="#ffb070" stroke-width=".4"')).join(''),
    fern(4, 136, 26, -1.3, 0.1, '#2a5a18'), fern(196, 136, 26, -1.9, -0.1, '#2a5a18'),
    path('M-6 132Q100 126 206 132V146H-6Z', '#1a1208'),
    specks(R, 50, 0, 20, 200, 126, '#ffb050', 0.3, 1.2), sparkles(R, 8, 30, 10, 110, 70, '#d08aff', 1.4),
  ]);
}

/* ------------------------------------------------------------------ blue-black-green */

/** UBG enchantment 3: a great stone idol head half sunk in a misty blue swamp, moss and glowing mushrooms growing over its brow and violet light burning in its eyes. */
export function eubg3() {
  const R = rng(98203);
  const head = 'M66 106C64 80 72 52 100 48C128 52 136 80 134 106Z';
  return svg(defsUBG(), [
    rect('url(#sky)'), moon(158, 26, 9, '#d8f0ff', 2.4), path(cloud(40, 30, 24) + cloud(170, 50, 18), '#2a2a5a', 'opacity=".6" filter="url(#smoke)"'),
    deadTree(18, 104, 66, '#122020', 1), deadTree(186, 104, 72, '#122020', -1), deadTree(40, 104, 40, '#16262a', -1),
    pool('v', 100, 76, 50, '#9a4aff', 0.5),
    g('filter="url(#rim)"', [path(head, SIL)]),
    stroke('M76 70Q88 64 98 68M102 68Q112 64 124 70M100 72V88l-4 4h8M88 96q12 4 24 0M80 58l6 8M120 56l-4 10', 1.1, '#2a3a3a'),
    `<ellipse cx="88" cy="76" rx="6" ry="4" fill="#b06aff" filter="url(#glow)"/>`, `<ellipse cx="112" cy="76" rx="6" ry="4" fill="#b06aff" filter="url(#glow)"/>`,
    `<ellipse cx="88" cy="76" rx="3" ry="2" fill="#f0d8ff"/>`, `<ellipse cx="112" cy="76" rx="3" ry="2" fill="#f0d8ff"/>`,
    path('M68 70C72 52 86 46 100 46C116 46 128 54 132 70C122 60 112 58 100 60C88 58 76 62 68 70Z', '#3a8a2a'), path(leaves(R, 22, 70, 46, 130, 62, 4), '#6ad83a'),
    stroke('M72 66q-2 10 0 18M80 60q-1 8 1 14M122 62q2 10 0 18M128 68q2 8 0 14', 1.2, '#4ab83a', 'opacity=".9"'),
    capGlow(84, 52, 9, '#9aff6a'), capGlow(98, 46, 11, '#b88aff', '#f0e0ff'), capGlow(114, 50, 8, '#9aff6a'),
    beam(88, 76, 80, 102, 1, 4, '#b06aff', 0.35), beam(112, 76, 120, 102, 1, 4, '#b06aff', 0.35),
    path('M-6 100H206V146H-6Z', 'url(#sea)'),
    path('M68 100C70 112 84 118 100 118C116 118 130 112 132 100Z', '#0a1414', 'opacity=".5"'),
    `<ellipse cx="88" cy="112" rx="5" ry="1.4" fill="#b06aff" opacity=".4"/>`, `<ellipse cx="112" cy="112" rx="5" ry="1.4" fill="#b06aff" opacity=".4"/>`,
    path(cloud(30, 102, 22) + cloud(170, 104, 24) + cloud(100, 104, 18), '#8ac8d0', 'opacity=".35" filter="url(#smoke)"'),
    waves(R, 18, 0, 200, 102, 140, '#8ae0f0', 0.6),
    path(leaves(R, 10, 20, 104, 180, 136, 3.4), '#5ac83a', 'opacity=".85"'),
    specks(R, 30, 0, 20, 200, 100, '#8affd8', 0.3, 1), sparkles(R, 6, 70, 30, 130, 60, '#d8b0ff', 1.4),
  ]);
}

/** UBG enchantment 4: a cunning swamp crocodile lying half-sunk in blue bog water, its back sprouting glowing green fungus and violet rune-scales, jaws open with a violet glow. */
export function eubg4() {
  const R = rng(98204);
  const c = croc(100, 98, 1.15, 0, '#b06aff', '#8aff6a');
  const back = [[-26, -8], [-12, -11], [2, -11], [16, -9]];
  return svg(defsUBG(), [
    rect('url(#sky)'), moon(40, 26, 10, '#e0d8ff', 2.4), path(cloud(150, 26, 26), '#2a2a5a', 'opacity=".6" filter="url(#smoke)"'),
    deadTree(166, 100, 70, '#122020', -1), deadTree(190, 100, 50, '#16262a', 1), deadTree(14, 100, 56, '#122020', 1),
    path('M150 100q-4 -10 -12 -14M160 100q2 -8 8 -12M174 100q4 -10 0 -18', 'none', 'stroke="#122020" stroke-width="2"'),
    pool('g', 90, 90, 60, '#6aff5a', 0.3),
    path('M-6 96H206V146H-6Z', 'url(#sea)'),
    g('filter="url(#rim)"', [c.sil]), c.extra,
    ...back.map(([px, py], i) => { const [x, y] = c.at(px, py); return i % 2 ? capGlow(x, y + 1, 9, '#9aff6a') : `<g filter="url(#glow)">${glyph(x, y - 2, 3.4, '#c06aff', 4)}</g>` + glyph(x, y - 2, 3.4, '#f0d8ff', 4); }).join(''),
    ...[[-34, -6], [-6, -11], [8, -10]].map(([px, py]) => { const [x, y] = c.at(px, py); return capGlow(x, y + 1, 5, '#b88aff', '#f0e0ff'); }).join(''),
    stroke(`M${r1(c.at(-22, -7)[0])} ${r1(c.at(-22, -7)[1])}q4 6 2 12M${r1(c.at(4, -10)[0])} ${r1(c.at(4, -10)[1])}q-2 8 2 14`, 1, '#5ac83a', 'opacity=".9"'),
    path('M-6 103H206V146H-6Z', 'url(#sea)', 'opacity=".92"'),
    stroke('M14 104q30 -3 60 0t60 0t60 0', 0.8, '#8ae0f0', 'opacity=".7"'), waves(R, 18, 0, 200, 106, 140, '#8ae0f0', 0.55),
    path(leaves(R, 12, 10, 108, 190, 138, 3.6) + 'M20 116a6 2 0 1 0 12 0a6 2 0 1 0 -12 0ZM150 124a7 2.2 0 1 0 14 0a7 2.2 0 1 0 -14 0Z', '#3aa82a', 'opacity=".9"'),
    `<ellipse cx="100" cy="112" rx="40" ry="4" fill="#9aff6a" opacity=".18" filter="url(#glow)"/>`,
    specks(R, 30, 0, 20, 200, 100, '#8affd8', 0.3, 1), sparkles(R, 6, 60, 50, 150, 80, '#d8b0ff', 1.3),
  ]);
}

/* ------------------------------------------------------------------ blue-black-red */

/** UBR enchantment 3: a crowned tyrant in a long cape on his storm-lashed balcony, gripping a scepter crowned with violet-red fire, blue lightning splitting the sky over the burning city below. */
export function eubr3() {
  const R = rng(98303);
  const t = biped({ x: 86, ground: 132, h: 76, build: 1.15, stance: 0.9, armL: [0.3, 1.2, 0.3, 2.3], armR: [1.1, 0.4, 2.0, -0.2] });
  const [sx, sy] = t.hands.R;
  return svg(defsUBR(), [
    rect('url(#sky)'), path(cloud(40, 18, 34) + cloud(130, 12, 36) + cloud(190, 26, 26), '#141030', 'opacity=".95"'),
    fork(168, 20, 176, 104, 98331, 1.6, '#8ac8ff', '#f4faff'), fork(20, 26, 30, 100, 98332, 1.0, '#8ac8ff', '#f4faff'),
    ridge(R, 104, 3, 6, '#1a1028'),
    path(flames(R, 16, 100, 200, 112, 4, 12, 2, 4), 'url(#fire)', 'opacity=".9"'), pool('cf', 150, 108, 40, '#ff5a1a', 0.5),
    path(tower(120, 112, 6, 14) + tower(146, 112, 8, 18) + tower(170, 112, 6, 12) + house(130, 112) + house(184, 112) + house(156, 112, 0.8), '#1a0c14'),
    ground(112, '#140a12'),
    pool('aura', 86, 80, 40, '#9a4aff', 0.45),
    g('filter="url(#rim)"', [path(cape(t, -1, 0.7), SIL), fig(t), path(crownOf(t), SIL), stroke(`M${r1(sx)} ${r1(sy + 18)}L${r1(sx)} ${r1(sy - 22)}`, 2, SIL), path(`M${r1(sx - 3)} ${r1(sy - 22)}h6l-3 -4Z`, SIL),
      path('M-6 118H206V146H-6ZM-6 118v-8h14v8ZM24 118v-8h14v8ZM54 118v-8h14v8ZM120 118v-8h14v8ZM150 118v-8h14v8ZM180 118v-8h14v8Z', SIL)]),
    fireball(sx, sy - 30, 4), circ(sx, sy - 30, 9, '#b04aff', 'opacity=".55" filter="url(#glow)"'), path(flames(R, 4, sx - 3, sx + 3, sy - 32, 6, 12, 2, 3), 'url(#fire)'),
    path(crownOf(t), '#e8c860', 'opacity=".35"'), eye(t.head[0] + 2, t.head[1] + 1, 1, '#ff6a3a'),
    specks(R, 30, 100, 40, 200, 112, '#ffb050', 0.3, 1), sparkles(R, 6, 60, 30, 120, 70, '#d8b0ff', 1.3),
  ]);
}

/** UBR enchantment 4: a broken watchtower on a sea cliff under a violet storm eye that keeps striking it with blue lightning, red fire pouring from its shattered top over the dark waves. */
export function eubr4() {
  const R = rng(98304);
  const tw = 'M50 96V54l4 -5 3 6 4 -9 4 7 3 -4 4 6V96Z';
  return svg(defsUBR(), [
    rect('url(#sky)'), path(cloud(30, 20, 30) + cloud(170, 18, 34), '#141030', 'opacity=".9"'),
    pool('eye', 130, 30, 50, '#8a4aff', 0.6), vortex(130, 30, 48, '#a88aff', 7, 2), `<g filter="url(#glow)">${glyph(130, 30, 16, '#c06aff', 8)}</g>`, glyph(130, 30, 16, '#f0d8ff', 8), circ(130, 30, 5, '#e8d8ff', 'filter="url(#glow)"'),
    zap(bolt(126, 38, 64, 50, 98341, 8, 7), 1.8, '#8ac8ff', '#f4faff'), zap(bolt(140, 42, 170, 100, 98342, 6, 6), 1, '#8ac8ff', '#f4faff'),
    path('M-6 100H206V146H-6Z', 'url(#sea)'), waves(R, 20, 70, 200, 102, 140, '#8ab8ff', 0.55),
    pool('tf', 62, 54, 30, '#ff5a1a', 0.7),
    g('filter="url(#rim)"', [path('M-6 146V98L14 92L50 94L80 96L98 108L92 122L104 146Z', SIL), path(tw, SIL)]),
    path('M60 64h3v6h-3ZM56 80h3v5h-3Z', '#ff7a2a'),
    path(flames(R, 10, 50, 74, 52, 10, 26, 3, 6), 'url(#fire)'),
    path(flames(R, 5, 74, 82, 70, 4, 10, 2, 3), 'url(#fire)', 'transform="rotate(30 78 70)"'),
    path(cloud(72, 30, 18), '#3a1a2a', 'opacity=".55" filter="url(#smoke)"'),
    ...Array.from({ length: 6 }, () => { const x = between(R, 70, 96), y = between(R, 60, 96); return path(`M${r1(x)} ${r1(y)}l2 -1l1 2l-2 1Z`, SIL, 'stroke="#ffb070" stroke-width=".3"'); }).join(''),
    stroke('M98 124q20 -8 40 0t40 0t40 0', 1, '#c8e0ff', 'opacity=".6"'),
    specks(R, 30, 40, 30, 120, 100, '#ffb050', 0.3, 1), sparkles(R, 6, 100, 10, 160, 60, '#c8d8ff', 1.3),
  ]);
}

/** UBR enchantment 5: a cowled sorcerer climbing the black stair of his tower, reaching up toward a floating crown of red fire ringed by blue lightning inside a violet storm. */
export function eubr5() {
  const R = rng(98305);
  const s = biped({ x: 84, ground: 104, h: 44, build: 0.95, robe: 1, stance: 1.0, armL: [0.4, 0.8, 0.6, 1.8], armR: [0.9, -1.0, 1.9, -2.2] });
  const [hx, hy] = s.hands.R;
  const crown = 'M128 46V28l7 7 7 -13 7 13 7 -7V46Z';
  return svg(defsUBR(), [
    rect('url(#sky)'), pool('v', 142, 36, 60, '#9a4aff', 0.6), vortex(142, 36, 54, '#8a6aff', 7, 2.2),
    path(cloud(30, 30, 26) + cloud(190, 60, 22), '#141030', 'opacity=".85"'),
    ridge(R, 118, 4, 6, '#1a1028'),
    pool('c', 142, 36, 24, '#ff5a1a', 0.75),
    path(crown, '#ff6a1a', 'filter="url(#glow)"'), path(crown, 'url(#fire)'), path('M128 46h28v-4h-28Z', '#a8180c'),
    ...[[135, 34], [142, 32], [149, 34]].map(([x, y]) => circ(x, y + 6, 1.6, '#c06aff')).join(''),
    `<ellipse cx="142" cy="36" rx="22" ry="8" fill="none" stroke="#8ac8ff" stroke-width="2.4" opacity=".5" filter="url(#glow)"/>`, `<ellipse cx="142" cy="36" rx="22" ry="8" fill="none" stroke="#e8f4ff" stroke-width=".8" stroke-dasharray="6 3"/>`,
    zap(bolt(120, 40, 104, 20, 98351, 4, 4), 0.8, '#8ac8ff', '#f4faff'), zap(bolt(164, 38, 184, 22, 98352, 4, 4), 0.8, '#8ac8ff', '#f4faff'),
    beam(142, 46, hx + 1, hy - 1, 6, 1, '#ff8a4a', 0.3),
    g('filter="url(#rim)"', [path('M-6 146V128H36V116H60V104H100V92H124V80H134V146Z', SIL), path(tower(170, 146, 34, 80), SIL), fig(s), path(cowl(s, 1), SIL)]),
    path('M166 86h4v8h-4ZM172 108h3v6h-3Z', '#ff7a2a'),
    circ(hx, hy, 2.2, '#8ac8ff', 'filter="url(#glow)"'), eye(s.head[0] + 1.4, s.head[1] + 0.6, 0.8, '#ff6a3a'),
    specks(R, 30, 100, 10, 190, 70, '#ffb050', 0.3, 1), sparkles(R, 8, 100, 10, 190, 70, '#c8d8ff', 1.4),
  ]);
}

/** UBR enchantment 6: the vast violet shadow of a crowned tyrant looming out of the storm over a burning city, red eyes blazing, one fist crackling with blue lightning and the other dripping fire on the towers. */
export function eubr6() {
  const R = rng(98306);
  const d = biped({ x: 100, ground: 206, h: 160, build: 1.35, stance: 1, armL: [1.3, -0.3, 2.3, -1.2], armR: [1.4, 0.2, 2.4, 0.8] });
  const [hx, hy] = d.head, [lx, ly] = d.hands.L, [rx, ry] = d.hands.R;
  const cr = `<g transform="translate(0 5)">${path(crownOf(d, 1.1), '#b04aff')}</g>`;
  const shade = `<g fill="#b04aff">${d.far}${d.near}</g>${cr}`;
  return svg(defsUBR(), [
    rect('url(#sky)'), path(cloud(30, 30, 30) + cloud(170, 24, 34), '#1a1438', 'opacity=".9"'),
    `<g opacity=".85" filter="url(#glow)">${shade}</g>`,
    `<g opacity=".9"><g fill="#2a0e44">${d.far}${d.near}</g><g transform="translate(0 5)">${path(crownOf(d, 1.1), '#2a0e44')}${path(crownOf(d, 1.1), 'none', 'stroke="#e8c860" stroke-width=".8" opacity=".8"')}</g></g>`,
    eye(hx - 4, hy + 1, 2.2, '#ff3a1a', -1), eye(hx + 4, hy + 1, 2.2, '#ff3a1a'), circ(hx, hy + 1, 9, '#ff3a1a', 'opacity=".25" filter="url(#glow)"'),
    fork(lx, ly - 2, 22, 122, 98361, 1.8, '#8ac8ff', '#f4faff'), circ(lx, ly, 6, '#8ac8ff', 'opacity=".7" filter="url(#glow)"'), circ(lx, ly, 2.4, '#f4faff'),
    circ(rx, ry, 7, '#ff5a1a', 'opacity=".7" filter="url(#glow)"'),
    ...Array.from({ length: 7 }, (_, i) => fireball(rx + between(R, -8, 8), ry + 10 + i * 6, between(R, 1.4, 2.4))).join(''),
    path(cloud(20, 118, 30) + cloud(100, 124, 36) + cloud(180, 118, 30), '#2a2048', 'opacity=".9"'),
    ground(126, '#120810'), pool('cf', rx, 122, 40, '#ff4a1a', 0.6),
    path(flames(R, 18, 100, 200, 126, 6, 18, 2, 5), 'url(#fire)'),
    g('filter="url(#rim)"', [path(tower(112, 132, 8, 22) + tower(130, 132, 10, 30) + tower(148, 132, 8, 18) + tower(166, 132, 12, 26) + tower(186, 132, 8, 16) + house(118, 132) + house(152, 132, 1.2) + house(174, 132) + tower(20, 132, 8, 14) + house(34, 132) + house(50, 132, 0.8) + tower(70, 132, 6, 12), SIL)]),
    path('M128 112h3v4h-3ZM164 116h3v4h-3ZM110 118h2v3h-2Z', '#ffb040'),
    path(flames(R, 10, 106, 194, 132, 4, 12, 2, 4), 'url(#fire)'),
    ground(132, '#0e060c'),
    specks(R, 40, 0, 0, 200, 130, '#c8d8ff', 0.3, 1), specks(R, 30, 100, 60, 200, 130, '#ffb050', 0.3, 1),
  ]);
}

/* ------------------------------------------------------------------ blue-red-green */

/** URG enchantment 3: a lone hilltop tree split open by a blue lightning bolt, its riven trunk glowing red with fire while fresh green shoots burst from the charred wood. */
export function eurg3() {
  const R = rng(98403);
  const L = taper([[95, 122, 9], [93, 100, 7], [86, 78, 5], [76, 58, 3.4], [64, 44, 1.6]]) + taper([[88, 84, 3], [70, 76, 2], [56, 70, 1]]) + taper([[80, 66, 2.4], [82, 50, 1.4], [78, 40, 0.8]]);
  const Rt = taper([[105, 122, 9], [107, 100, 7], [114, 80, 5], [126, 60, 3.4], [138, 46, 1.6]]) + taper([[112, 86, 3], [132, 80, 2], [146, 74, 1]]) + taper([[122, 66, 2.4], [122, 50, 1.4], [128, 40, 0.8]]);
  const crownL = canopy(R, 64, 50, 22, 13, 22, 3, 6), crownR = canopy(R, 136, 52, 22, 13, 22, 3, 6);
  const gap = 'M100 120Q96 104 98 92Q94 80 100 66Q106 80 102 92Q104 104 100 120Z';
  return svg(defsURG(), [
    rect('url(#sky)'), path(cloud(100, 14, 40) + cloud(40, 20, 26) + cloud(166, 18, 28), '#2a3a5a', 'opacity=".9"'),
    path('M-6 116H206V146H-6Z', 'url(#sea)'), waves(R, 10, 0, 200, 118, 130, '#c8f0ff', 0.5),
    pool('fire', 100, 94, 15, '#ff6a1a', 0.45),
    g('filter="url(#rim)"', [path('M-6 146V128Q40 116 100 114Q160 116 206 128V146Z', SIL), solid(L + Rt + crownL + crownR)]),
    path(leaves(R, 28, 46, 40, 88, 64, 3.6) + leaves(R, 28, 112, 42, 156, 66, 3.6), '#4ab83a', 'opacity=".75"'),
    path(gap, '#ff5a1a', 'filter="url(#glow)"'), path(gap, 'url(#fire)'), path(flames(R, 5, 96, 104, 72, 6, 14, 2, 3), 'url(#fire)'),
    zap(bolt(100, 0, 100, 68, 98431, 7, 7), 2, '#8ac8ff', '#f4faff'), circ(100, 68, 6, '#e0f4ff', 'opacity=".7" filter="url(#glow)"'),
    path(leaf(94, 116, 7, -2.4) + leaf(94, 114, 6, -1.8) + leaf(106, 116, 7, -0.7) + leaf(106, 114, 6, -1.3) + leaf(86, 96, 6, -2.8) + leaf(114, 98, 6, -0.3), '#8aff5a', `stroke="${SIL}" stroke-width=".4"`),
    pool('sh', 100, 116, 14, '#8aff5a', 0.6),
    path(leaves(R, 8, 60, 118, 140, 130, 3), '#6ad83a'),
    specks(R, 30, 60, 50, 140, 116, '#ffb050', 0.3, 1), sparkles(R, 6, 70, 20, 130, 60, '#c8f0ff', 1.4),
  ]);
}

/** URG enchantment 4: a wolf standing on a jungle crag wrapped in a wild mantle, blue lightning crackling along its spine, red fire streaming from its back and a green rune glowing on its shoulder. */
export function eurg4() {
  const R = rng(98404);
  const s = 1.3, X = 102, Y = 96, P = (px, py) => [X + px * s, Y + py * s];
  const spine = [[-40, -6], [-24, -12], [-10, -13], [4, -13], [16, -18], [26, -22]].map(([px, py]) => P(px, py - 2));
  const spineD = 'M' + spine.map(([x, y], i) => `${r1(x)} ${r1(y + (i % 2 ? -2 : 1))}`).join('L');
  return svg(defsURG(), [
    rect('url(#sky)'), path(cloud(40, 18, 30) + cloud(150, 14, 34), '#2a3a5a', 'opacity=".85"'),
    fork(170, 20, 184, 96, 98441, 1.3, '#8ac8ff', '#f4faff'), fork(26, 24, 16, 90, 98442, 1.0, '#8ac8ff', '#f4faff'),
    g('', Array.from({ length: 9 }, (_, i) => palm(i * 24 + 4, 112, between(R, 30, 42), between(R, -6, 6), '#1e3a14'))),
    ground(110, '#1a2a10'),
    pool('w', 100, 90, 50, '#ff7a2a', 0.5),
    g('filter="url(#rim)"', [path('M40 146V128Q50 116 70 118Q100 112 130 118Q152 116 160 128V146Z', SIL), wolfP(X, Y, s)]),
    `<g transform="translate(${X} ${Y}) scale(${s})"><g transform="translate(0 -11) skewX(40) translate(0 11)">${path(flames(R, 10, -24, 14, -10, 6, 20, 3, 6), 'url(#fire)')}</g><g transform="translate(0 -6) skewX(50) translate(0 6)">${path(flames(R, 4, -46, -34, -5, 4, 10, 2, 4), 'url(#fire)')}</g>${circ(31, -16, 1, '#ffe04a')}</g>`,
    zap(spineD, 1.3, '#8ac8ff', '#f4faff'), zap(bolt(P(-30, -12)[0], P(-30, -12)[1], P(-34, -30)[0], P(-34, -30)[1], 98445, 4, 4), 0.8, '#8ac8ff', '#f4faff'), zap(bolt(P(10, -16)[0], P(10, -16)[1], P(14, -34)[0], P(14, -34)[1], 98446, 4, 4), 0.8, '#8ac8ff', '#f4faff'),
    (() => { const [x, y] = P(6, -4); return `<g filter="url(#glow)">${glyph(x, y, 4.4, '#6aff3a', 5)}</g>` + glyph(x, y, 4.4, '#e0ffc0', 5); })(),
    path(leaves(R, 16, 20, 60, 180, 120, 4), '#7ad84a', 'opacity=".8"'),
    fern(4, 140, 30, -1.3, 0.1, '#2a5a18'), fern(196, 140, 30, -1.9, -0.1, '#2a5a18'),
    specks(R, 40, 0, 30, 200, 120, '#ffc060', 0.3, 1.1), sparkles(R, 6, 60, 40, 150, 80, '#c8f0ff', 1.3),
  ]);
}

/** URG enchantment 5: a ring-shaped storm turning forever over a jungle valley, a great rune circle glowing in its eye as blue lightning strikes the canopy and red fires and a smoking volcano light the treetops. */
export function eurg5() {
  const R = rng(98405);
  return svg(defsURG(), [
    rect('url(#sky)'),
    path('M120 92L150 48H164L196 92Z', '#3a2a24'), pool('vol', 157, 46, 20, '#ff6a1a', 0.8), path(flames(R, 5, 150, 164, 50, 6, 16, 2, 4), 'url(#fire)'), path(cloud(160, 34, 16), '#3a2a2a', 'opacity=".7" filter="url(#smoke)"'),
    stroke('M152 50q-4 14 -10 26M160 50q4 16 12 30', 1.6, '#ff6a1a', 'filter="url(#soft)"'),
    ...[[90, 30, 80, 0], [84, 22, 60, 1], [76, 16, 40, 0]].map(([rx, ry, _w, i]) => `<ellipse cx="86" cy="34" rx="${rx}" ry="${ry}" fill="none" stroke="#2a3a5a" stroke-width="${12 - i * 4}" opacity=".85"/>`).join(''),
    vortex(86, 34, 70, '#c8e8ff', 7, 1.6),
    flat(86, 34, 0.36, `<g filter="url(#glow)">${glyph(86, 34, 30, '#8aff5a', 12)}</g>` + glyph(86, 34, 30, '#e8ffd8', 12)),
    circ(86, 34, 6, '#e0f4ff', 'filter="url(#glow)"'),
    fork(60, 40, 44, 104, 98451, 1.4, '#8ac8ff', '#f4faff'), fork(104, 44, 118, 104, 98452, 1.2, '#8ac8ff', '#f4faff'), fork(30, 36, 14, 100, 98453, 0.9, '#8ac8ff', '#f4faff'),
    g('', Array.from({ length: 12 }, (_, i) => palm(i * 18 + 2, 108, between(R, 22, 32), between(R, -5, 5), '#2a5a1a'))),
    path(flames(R, 9, 32, 56, 106, 10, 26, 3, 6) + flames(R, 9, 106, 130, 106, 10, 26, 3, 6) + flames(R, 6, 4, 22, 104, 6, 18, 2, 4), 'url(#fire)'),
    pool('f1', 44, 98, 24, '#ff6a1a', 0.7), pool('f2', 118, 98, 24, '#ff6a1a', 0.7),
    g('filter="url(#rim)"', [path('M-6 146V112Q50 104 100 110Q150 104 206 112V146Z', SIL), ...Array.from({ length: 8 }, (_, i) => palm(i * 28 + 6, 114, between(R, 18, 26), between(R, -4, 4), SIL))]),
    path(leaves(R, 20, 0, 80, 200, 112, 3.4), '#6ad83a', 'opacity=".7"'),
    specks(R, 40, 0, 40, 200, 110, '#ffc060', 0.3, 1.1), sparkles(R, 8, 20, 10, 160, 60, '#e0f4ff', 1.4),
  ]);
}

/** URG enchantment 6: a colossal world-tree rising from a jungle island in the sea, its roots running with glowing lava, its vast green canopy wreathed in storm clouds and blue lightning, palms and a ship tiny at its feet. */
export function eurg6() {
  const R = rng(98406);
  const trunk = taper([[100, 124, 26], [98, 100, 18], [101, 76, 14], [100, 58, 10]]);
  const branches = taper([[100, 70, 8], [76, 52, 5], [52, 42, 2.4]]) + taper([[100, 66, 8], [126, 50, 5], [152, 40, 2.4]]) + taper([[100, 60, 6], [92, 40, 3.4], [84, 26, 1.4]]) + taper([[100, 60, 6], [110, 40, 3.4], [118, 26, 1.4]]) + taper([[84, 48, 3], [64, 30, 1.2]]) + taper([[118, 48, 3], [140, 30, 1.2]]);
  const roots = taper([[90, 120, 8], [74, 126, 5], [52, 130, 2]]) + taper([[110, 120, 8], [128, 126, 5], [150, 130, 2]]) + taper([[96, 122, 6], [86, 130, 3], [78, 134, 1]]) + taper([[104, 122, 6], [116, 130, 3], [124, 134, 1]]);
  const crown = canopy(R, 100, 34, 72, 20, 70, 4, 8);
  const lava = 'M92 122Q80 126 66 128Q56 130 46 132M108 122Q122 126 136 128Q146 130 156 132M98 118Q96 104 99 92Q102 80 100 68M96 124L84 134M104 124L118 134';
  return svg(defsURG(), [
    rect('url(#sky)'), path(cloud(30, 14, 30) + cloud(100, 6, 40) + cloud(176, 14, 30), '#2a3a5a', 'opacity=".9"'),
    pool('can', 100, 40, 80, '#8aff5a', 0.3),
    path('M-6 112H206V146H-6Z', 'url(#sea)'), waves(R, 16, 0, 200, 114, 142, '#c8f0ff', 0.55),
    path('M30 126Q60 112 100 112Q140 112 170 126Q140 134 100 134Q60 134 30 126Z', '#1e3a14'),
    g('', Array.from({ length: 10 }, (_, i) => palm(36 + i * 14 + between(R, -2, 2), 126, between(R, 8, 12), between(R, -2, 2), '#1a3010'))),
    pool('lv', 100, 122, 46, '#ff5a1a', 0.55),
    g('filter="url(#rim)"', [solid(trunk + branches + roots + crown)]),
    path(leaves(R, 70, 30, 16, 170, 52, 4), '#5ad83a', 'opacity=".8"'), path(leaves(R, 30, 40, 26, 160, 50, 3), '#9aff6a', 'opacity=".6"'),
    stroke(lava, 3, '#ff5a1a', 'filter="url(#glow)"'), stroke(lava, 1, '#fff0a0'),
    zap(bolt(60, 0, 74, 34, 98461, 5, 6), 1.4, '#8ac8ff', '#f4faff'), zap(bolt(150, 2, 132, 36, 98462, 5, 6), 1.4, '#8ac8ff', '#f4faff'), zap(bolt(100, 0, 104, 22, 98463, 4, 4), 1, '#8ac8ff', '#f4faff'),
    zap(bolt(30, 30, 10, 108, 98464, 7, 6), 1.2, '#8ac8ff', '#f4faff'),
    g('filter="url(#rim)"', [ship(176, 124, 0.42, -6)]),
    path(cloud(60, 118, 12) + cloud(140, 118, 12), '#ffffff', 'opacity=".45" filter="url(#smoke)"'),
    specks(R, 40, 20, 20, 180, 130, '#ffc060', 0.3, 1.1), sparkles(R, 8, 20, 4, 180, 40, '#e0f4ff', 1.4),
  ]);
}
