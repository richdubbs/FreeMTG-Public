// Creature kinds, part 16: Villains, Lizards and Pirates, one clear rim-lit figure each.
import { svg, lin, blur, rect, path, g, circ, specks, smooth, rimFilter, rng, between, r1, blobPath, moon, ridge, flame } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { cloud } from './pairs1.mjs';
import { fireGrad, flames } from './pairs2.mjs';
import { SIL, pool, fig, stroke, beam, glyph, rays, sparkles, bolt, zap } from './spellkit.mjs';
import { shaft, cape } from './pw5.mjs';

const defs = (stops, rim, extra = []) => [lin('sky', stops), fireGrad(), rimFilter('rim', rim, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), ...extra];
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
const P = (x, y) => `${r1(x)} ${r1(y)}`;
const motes = (R, n, x0, y0, x1, y1, c) => specks(R, n, x0, y0, x1, y1, c, 0.3, 1.1);

/* ------------------------------------------------------------------ shared parts */

/** A nose and chin on the side of the head the figure faces (dir 1 right, -1 left). */
const face = (b, d = 1) => { const u = b.unit, [hx, hy] = b.head; return `M${P(hx + d * u * 0.28, hy - u * 0.3)}L${P(hx + d * u * 0.56, hy + u * 0.06)}L${P(hx + d * u * 0.34, hy + u * 0.14)}L${P(hx + d * u * 0.4, hy + u * 0.3)}L${P(hx + d * u * 0.22, hy + u * 0.5)}Z`; };
/** A sharp pointed goatee under the chin. */
const goatee = (b, d = 1) => { const u = b.unit, [hx, hy] = b.head; return `M${P(hx + d * u * 0.05, hy + u * 0.4)}L${P(hx + d * u * 0.42, hy + u * 0.4)}L${P(hx + d * u * 0.3, hy + u * 1.05)}Z`; };
/** Slicked-back hair ending in a sharp widow's peak. */
const slick = (b, d = 1) => { const u = b.unit, [hx, hy] = b.head; return smooth([[hx + d * u * 0.3, hy - u * 0.3, 0], [hx + d * u * 0.2, hy - u * 0.62], [hx - d * u * 0.3, hy - u * 0.65], [hx - d * u * 0.9, hy - u * 0.3], [hx - d * u * 1.2, hy + u * 0.1, 0], [hx - d * u * 0.6, hy + u * 0.2]]); };
/** A tall standing collar fanning out behind the head. */
const collar = (b, k = 1) => { const u = b.unit, [hx] = b.head, s = b.shoulderY; return `M${P(hx - u * 0.9, s + u * 0.1)}L${P(hx - u * 1.6 * k, s - u * 2.0 * k)}L${P(hx - u * 0.9, s - u * 1.2)}L${P(hx - u * 0.75, s - u * 2.2 * k)}L${P(hx - u * 0.45, s - u * 0.6)}L${P(hx + u * 0.45, s - u * 0.6)}L${P(hx + u * 0.75, s - u * 2.2 * k)}L${P(hx + u * 0.9, s - u * 1.2)}L${P(hx + u * 1.6 * k, s - u * 2.0 * k)}L${P(hx + u * 0.9, s + u * 0.1)}Z`; };
/** A cape edge held out by one hand like a bat wing: from the shoulder to the hand and down to the floor (side -1 left, 1 right). */
const capeWing = (b, side, hand, flare = 1) => { const u = b.unit, x = b.head[0], gy = b.ground, [hx, hy] = hand; return smooth([[x + side * u * 0.8, b.shoulderY], [hx, hy - u * 0.2, 0], [hx + side * u * 0.9 * flare, hy + (gy - hy) * 0.45], [hx + side * u * 0.5 * flare, gy - u * 0.1, 0], [hx - side * u * 0.6, gy - u * 0.9], [x + side * u * 1.0, gy - u * 0.2, 0], [x + side * u * 0.6, b.waistY]]); };
/** A spiked crown band sitting on the brow. */
const spikes = (b, n = 5, k = 1) => { const u = b.unit, [hx, hy] = b.head, y = hy - u * 0.3; let d = `M${P(hx - u * 0.6, y + u * 0.12)}`; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = hx - u * 0.6 + t * u * 1.2; d += `L${P(x - u * 0.12, y)}L${P(x + (t - 0.5) * u * 0.6, y - u * (0.7 + (i % 2 ? 0 : 0.35)) * k)}L${P(x + u * 0.12, y)}`; } return d + `L${P(hx + u * 0.6, y + u * 0.12)}Z`; };
/** A long coat skirt from the waist to the knee, split and flaring. */
const coatSkirt = (b, flare = 1, sweep = 0) => { const u = b.unit, x = b.head[0], kn = b.hipY + u * 1.7; return smooth([[x - u * 0.85, b.waistY], [x - u * (1.2 + 0.4 * flare) + sweep * u, kn, 0], [x - u * 0.2 + sweep * u, kn - u * 0.3], [x + sweep * u * 0.5, b.hipY + u * 0.6, 0], [x + u * 0.2 + sweep * u, kn - u * 0.3], [x + u * (1.2 + 0.4 * flare) + sweep * u, kn, 0], [x + u * 0.85, b.waistY]]); };
/** A three-cornered pirate hat sitting on the head, brim curling up at the sides. */
const tricorn = (b, d = 1, k = 1) => { const u = b.unit * k, [hx, hy] = b.head, y = hy - b.unit * 0.3; return smooth([[hx - d * u * 1.45, y - u * 0.7, 0], [hx - d * u * 0.7, y + u * 0.05], [hx + d * u * 0.5, y + u * 0.1], [hx + d * u * 1.5, y - u * 0.45, 0], [hx + d * u * 1.0, y - u * 0.6], [hx + d * u * 0.55, y - u * 1.05], [hx - d * u * 0.2, y - u * 1.2], [hx - d * u * 0.7, y - u * 0.9]]); };
/** A tied head scarf with two knotted tails trailing behind (side -d). */
const bandana = (b, d = 1) => { const u = b.unit, [hx, hy] = b.head; return smooth([[hx + d * u * 0.62, hy - u * 0.15], [hx + d * u * 0.5, hy - u * 0.8], [hx - d * u * 0.2, hy - u * 1.12], [hx - d * u * 0.85, hy - u * 0.6], [hx - d * u * 0.8, hy - u * 0.05]]) + taper([[hx - d * u * 0.75, hy - u * 0.3, u * 0.35], [hx - d * u * 1.4, hy + u * 0.1, u * 0.3], [hx - d * u * 1.75, hy + u * 0.6, u * 0.08]]) + taper([[hx - d * u * 0.75, hy - u * 0.3, u * 0.3], [hx - d * u * 1.2, hy + u * 0.5, u * 0.26], [hx - d * u * 1.3, hy + u * 1.0, u * 0.06]]); };
/** A full beard hanging from the jaw. */
const beard = (b, d = 1, len = 1) => { const u = b.unit, [hx, hy] = b.head; return smooth([[hx - d * u * 0.55, hy + u * 0.1], [hx + d * u * 0.55, hy + u * 0.2], [hx + d * u * 0.45, hy + u * (0.75 + 0.3 * len)], [hx + d * u * 0.1, hy + u * (1.05 + 0.5 * len), 0], [hx - d * u * 0.35, hy + u * 0.8]]); };
/** A curved cutlass from the hand at angle deg: blade, guard and grip. */
const cutlass = (h, deg, len, w = 2.2) => { const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), nx = -s, ny = c, [x, y] = h; const at = (t, o) => [x + c * len * t + nx * o, y + s * len * t + ny * o]; const blade = taper([[...at(0.08, 0), w], [...at(0.45, w * 0.55), w * 1.25], [...at(0.8, w * 0.7), w * 0.95], [...at(1, w * 0.1), 0.3]]); const [g0x, g0y] = at(0.07, -w * 1.4), [g1x, g1y] = at(0.07, w * 1.4); const [p0x, p0y] = at(-0.12, 0); return blade + taper([[g0x, g0y, 1.1], [g1x, g1y, 1.1]]) + taper([[x, y, 1.4], [p0x, p0y, 1.3]]); };
/** The lit edge of a cutlass blade. */
const edge = (h, deg, len, w = 2.2, c = '#ffffff') => { const a = (deg * Math.PI) / 180, cc = Math.cos(a), s = Math.sin(a), nx = -s, ny = cc, [x, y] = h; const at = (t, o) => P(x + cc * len * t + nx * o, y + s * len * t + ny * o); return stroke(`M${at(0.12, -w * 0.4)}Q${at(0.55, w * 0.3)} ${at(0.97, w * 0.05)}`, 0.6, c, 'opacity=".85"'); };
/** A lizard head (unit coords for biped), snout pointing dir. */
const LHEAD = (d = 1) => smooth([[-0.85, 0.35], [-0.95, -0.4], [-0.45, -1.0], [0.4, -1.0], [1.1, -0.72], [2.0, -0.42], [2.55, -0.15], [2.6, 0.12, 0], [1.9, 0.32], [1.15, 0.5], [0.6, 0.95], [-0.1, 1.05], [-0.6, 0.85]].map(([x, y, s]) => s === 0 ? [x * d, y, 0] : [x * d, y]));
/** Crest spikes running back from the brow of a lizard head. */
const crest = (b, d = 1, k = 1) => { const u = b.unit, [hx, hy] = b.head; let s = ''; for (let i = 0; i < 4; i++) { const x = hx + d * u * (0.1 - i * 0.28), y = hy - u * (0.45 - i * 0.12); s += `M${P(x + d * u * 0.12, y)}L${P(x - d * u * 0.35, y - u * (0.6 - i * 0.08) * k)}L${P(x - d * u * 0.2, y + u * 0.15)}Z`; } return s; };
/** A long tapering lizard tail from the hip, sweeping out on side s along the ground and curling at the tip. */
const ltail = (b, s, len = 1, curl = 1) => { const u = b.unit, x = b.head[0], gy = b.ground; return taper([[x + s * u * 0.2, b.hipY + u * 0.1, u * 1.25], [x + s * u * 1.4, b.hipY + u * 1.1, u * 1.0], [x + s * u * 2.8 * len, gy - u * 0.55, u * 0.62], [x + s * u * 4.4 * len, gy - u * 0.25, u * 0.38], [x + s * u * 5.6 * len, gy - u * (0.6 + 0.8 * curl), u * 0.2], [x + s * u * 5.6 * len - s * u * 0.6 * curl, gy - u * (1.0 + 1.2 * curl), u * 0.06]]); };
/** Spines along the top of a lizard tail, matching ltail. */
const tailSpines = (b, s, len = 1) => { const u = b.unit, x = b.head[0], gy = b.ground; const pts = [[x + s * u * 1.4, b.hipY + u * 0.55], [x + s * u * 2.1 * len, gy - u * 1.75], [x + s * u * 2.8 * len, gy - u * 0.9], [x + s * u * 3.6 * len, gy - u * 0.62]]; return pts.map(([px, py], i) => `M${P(px - u * 0.3, py + u * 0.2)}L${P(px + s * u * 0.25, py - u * (0.55 - i * 0.08))}L${P(px + u * 0.35, py + u * 0.2)}Z`).join(''); };
/** Three hooked claws at a hand or foot. */
const clawsAt = (p, d, u, down = 1) => [-1, 0, 1].map((k) => `M${P(p[0] + k * u * 0.12, p[1])}q${r1(d * u * 0.35)} ${r1(down * u * 0.15 + k * u * 0.1)} ${r1(d * u * 0.5)} ${r1(down * u * 0.55 + k * u * 0.15)}`).join('');
/** A pointed arch window. */
const arch = (x, y, w, h) => `M${P(x - w / 2, y)}V${r1(y - h)}Q${P(x - w / 2, y - h - w * 0.75)} ${P(x, y - h - w * 0.95)}Q${P(x + w / 2, y - h - w * 0.75)} ${P(x + w / 2, y - h)}V${r1(y)}Z`;
/** A column with a base and capital. */
const column = (x, y0, y1, w) => `M${P(x - w / 2, y1)}V${r1(y0 + 4)}h${r1(-1.5)}v-4h${r1(w + 3)}v4h-1.5V${r1(y1 - 3)}h1.5v3h${r1(-w - 3)}v-3h1.5Z`;
/** A leafy tree with a branching trunk and ragged canopy. */
const tree = (R, x, y, h, fill) => { const t = h * 0.06; let d = `M${P(x - t, y)}L${P(x - t * 0.6, y - h * 0.5)}L${P(x - h * 0.2, y - h * 0.72)}L${P(x - h * 0.17, y - h * 0.75)}L${P(x, y - h * 0.58)}L${P(x + h * 0.16, y - h * 0.8)}L${P(x + h * 0.19, y - h * 0.77)}L${P(x + t * 0.6, y - h * 0.5)}L${P(x + t, y)}Z`; for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; d += blobPath(x + Math.cos(a) * h * 0.24, y - h * 0.78 + Math.sin(a) * h * 0.15, h * between(R, 0.1, 0.15)); } d += blobPath(x, y - h * 0.82, h * 0.18); return path(d, fill); };
/** A palm tree with a leaning trunk and drooping fronds. */
const palm = (x, y, h, lean, fill) => { const tx = x + lean, ty = y - h; return path(taper([[x, y, h * 0.08], [x + lean * 0.4, y - h * 0.5, h * 0.06], [tx, ty, h * 0.05]]) + [200, 230, 265, 300, 335, 160, 20].map((a) => { const c = Math.cos((a * Math.PI) / 180), s = Math.sin((a * Math.PI) / 180), L = h * 0.42; return taper([[tx, ty, h * 0.07], [tx + c * L * 0.5, ty + s * L * 0.5 - h * 0.06, h * 0.06], [tx + c * L, ty + s * L * 0.6 + h * 0.1, h * 0.012]]); }).join(''), fill); };
/** A far sailing ship. */
const ship = (x, y, s, a = 0, fill = SIL) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})"><path d="M-20 0Q-16 8 0 8Q16 8 22 -2L24 -8L18 -2Z" fill="${fill}"/><path d="M0 0V-24M-10 0V-16" stroke="${fill}" stroke-width="1.6"/><path d="M1 -22Q12 -16 14 -4H1ZM-9 -15Q-2 -10 -1 -3H-9Z" fill="${fill}"/></g>`;
/** Towers and roofs along a line, for a far city. */
const town = (x0, x1, y, R) => { let d = '', x = x0; while (x < x1) { const w = between(R, 5, 9), h = between(R, 4, 10); d += `M${P(x, y)}V${r1(y - h)}L${P(x + w / 2, y - h - w * 0.45)}L${P(x + w, y - h)}V${r1(y)}Z`; if (R() < 0.3) d += `M${P(x + w * 0.35, y - h)}V${r1(y - h - 8)}L${P(x + w * 0.5, y - h - 12)}L${P(x + w * 0.65, y - h - 8)}V${r1(y - h)}Z`; x += w + between(R, -0.5, 1); } return d; };
const candle = (x, y, h) => path(`M${P(x - 1, y)}v${-h}h2v${h}Z`, '#d8c8b0') + path(`M${P(x, y - h - 3.4)}q1.3 1.8 0 3.2q-1.3 -1.4 0 -3.2Z`, '#ffd080') + circ(x, y - h - 2, 2.6, '#ffb050', 'opacity=".35" filter="url(#soft)"');
const flatGlyph = (cx, cy, r, sq, color, n = 8) => `<g transform="translate(${cx} ${cy}) scale(1 ${sq})">${glyph(0, 0, r, color, n)}</g>`;
/** A small skull, front view. */
const skull = (x, y, s) => `M${P(x - 3 * s, y)}Q${P(x - 3.4 * s, y - 4.6 * s)} ${P(x, y - 4.8 * s)}Q${P(x + 3.4 * s, y - 4.6 * s)} ${P(x + 3 * s, y)}L${P(x + 1.8 * s, y + 0.8 * s)}V${r1(y + 2.2 * s)}H${r1(x - 1.8 * s)}V${r1(y + 0.8 * s)}Z`;
const sockets = (x, y, s, c) => circ(x - 1.3 * s, y - 1.5 * s, 0.9 * s, c) + circ(x + 1.3 * s, y - 1.5 * s, 0.9 * s, c);
/** A carnivorous trap plant: stalk and a pair of toothed jaws. */
/** A carnivorous trap plant: a curving stalk, two leaves and a pair of toothed jaws gaping toward dir. */
const trap = (x, y, h, lean, d = 1) => { const hx = x + lean, hy = y - h, L = h * 0.42; const lobe = (sg) => { const tip = [hx + d * L, hy + sg * L * (sg < 0 ? 0.62 : 0.28)], c1 = [hx + d * L * 0.2, hy + sg * L * 0.95], c2 = [hx + d * L * 0.55, hy + sg * L * 0.12]; let t = `M${P(hx, hy)}Q${P(c1[0], c1[1])} ${P(tip[0], tip[1])}Q${P(c2[0], c2[1])} ${P(hx, hy)}Z`; for (let i = 1; i <= 5; i++) { const k = i / 6, q = (a, b2, c) => (1 - k) * (1 - k) * a + 2 * (1 - k) * k * b2 + k * k * c; const px = q(tip[0], c2[0], hx), py = q(tip[1], c2[1], hy); t += `M${P(px - 1, py)}L${P(px + d * 0.6, py - sg * L * 0.22)}L${P(px + 1, py)}Z`; } return t; }; return taper([[x, y, h * 0.08], [x + lean * 0.2 - d * h * 0.08, y - h * 0.5, h * 0.06], [hx, hy, h * 0.06]]) + lobe(-1) + lobe(1) + `M${P(x, y - h * 0.25)}q${r1(-d * h * 0.3)} ${r1(-h * 0.05)} ${r1(-d * h * 0.38)} ${r1(-h * 0.25)}q${r1(d * h * 0.25)} 0 ${r1(d * h * 0.38)} ${r1(h * 0.25)}Z` + `M${P(x, y - h * 0.12)}q${r1(d * h * 0.3)} ${r1(-h * 0.02)} ${r1(d * h * 0.36)} ${r1(-h * 0.2)}q${r1(-d * h * 0.25)} 0 ${r1(-d * h * 0.36)} ${r1(h * 0.2)}Z`; };

/* ------------------------------------------------------------------ Villains */

/** Blue Villain: a sneering sorcerer in a high-collared cape stands on a storm-lashed sea tower, one arm flung high calling lightning down into his fingers, the other sweeping his cape out like a wing over the crashing waves. */
export function nvillainu() {
  const R = rng(51601);
  const b = biped({ x: 102, ground: 118, h: 70, build: 1.0, stance: 0.7, armL: [1.4, -0.1, 2.9, -0.4], armR: [0.7, -1.1, 0.9, -2.6] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const bl = bolt(rx + 2, -4, rx, ry - 2, 51611, 6, 5);
  return svg(defs([[0, '#020818'], [0.5, '#0e2c5a'], [1, '#3a6aa0']], '#bfe6ff', [lin('lining', [[0, '#3a5ab0'], [1, '#0e1a40']], 1, 0.4)]), [
    rect('url(#sky)'),
    path(cloud(40, 14, 44) + cloud(150, 10, 52) + cloud(100, 4, 40), '#162a4a', 'opacity=".9" filter="url(#soft)"'),
    zap(bolt(30, 0, 18, 70, 51612, 6, 7), 1, '#6ab0ff', '#e8f6ff'), zap(bolt(176, 0, 188, 64, 51613, 6, 7), 0.9, '#6ab0ff', '#e8f6ff'),
    stroke(Array.from({ length: 40 }, () => { const x = between(R, -10, 210), y = between(R, 0, 120); return `M${P(x, y)}l-3 9`; }).join(''), 0.4, '#a8d0ff', 'opacity=".35"'),
    path('M-6 96H206V146H-6Z', '#0c2444'),
    path(Array.from({ length: 9 }, (_, i) => { const x = i * 26 - 10, y = 98 + (i % 3) * 3; return `M${P(x, y + 6)}Q${P(x + 8, y - 6)} ${P(x + 18, y)}Q${P(x + 12, y)} ${P(x + 24, y + 6)}Z`; }).join(''), '#2a5a8a'),
    stroke(Array.from({ length: 9 }, (_, i) => { const x = i * 26 - 10, y = 98 + (i % 3) * 3; return `M${P(x + 4, y + 1)}Q${P(x + 9, y - 5)} ${P(x + 17, y - 1)}`; }).join(''), 0.8, '#d8f0ff', 'opacity=".7"'),
    path('M10 96V40h4l-1 -6h12l-1 6h4V96Z', '#0a1a34'), path('M17 54h4v6h-4ZM17 72h4v6h-4Z', '#ffe8a0'),
    pool('bolt', rx, ry - 6, 30, '#7ac8ff', 0.7),
    path('M50 146L56 118H150L160 146Z', '#0a1830'), path('M46 118h114v-4H46Z', '#1a3a64'), path('M50 114v-6h6v6ZM68 114v-6h6v6ZM86 114v-6h6v6ZM140 114v-6h6v6ZM122 114v-6h6v6Z', '#1a3a64'),
    pool('hero', 102, 76, 46, '#7ab8ff', 0.4),
    g('filter="url(#rim)"', [path(cape(b, -1, 1.3, 0.2), SIL), path(capeWing(b, -1, b.hands.L, 1.4), SIL)]),
    `<g opacity=".85" transform="translate(${r1(b.head[0] - u * 0.5)} ${r1(b.ground * 0.06)}) scale(.9 .94) translate(${r1(-(b.head[0] - u * 0.5))} 0)">${path(capeWing(b, -1, b.hands.L, 1.4), 'url(#lining)')}</g>`,
    g('filter="url(#rim)"', [path(collar(b, 1), SIL), fig(b), path(face(b, 1), SIL), path(goatee(b, 1), SIL), path(slick(b, 1), SIL)]),
    zap(bl, 1.4, '#6ab8ff', '#f4fbff'), circ(rx, ry - 1, 4, '#cfeaff', 'filter="url(#glow)"'), circ(rx, ry - 1, 1.6, '#ffffff'),
    circ(b.head[0] + u * 0.25, b.head[1] - u * 0.08, 0.7, '#cfefff'),
    sparkles(R, 6, rx - 14, ry - 14, rx + 14, ry + 10, '#e8f6ff', 1.4), motes(R, 20, 0, 0, 200, 110, '#bfe0ff'),
  ]);
}

/** Black Villain: a gaunt overlord in a spiked crown sits on a tall bone throne in a violet crypt, one hand gripping a skull-capped armrest and the other raised with a cold violet flame curling in his palm. */
export function nvillainb() {
  const R = rng(51602);
  const kx = 100, gy = 124, h = 66, u0 = h / 7.5;
  const b = biped({ x: kx, ground: gy + u0 * 1.1, h, build: 0.95, armL: [0.6, 1.6, 1.6, 1.2], stance: 0.6, armR: [1.2, 0.6, 1.6, -0.6] });
  const u = b.unit, hp = b.hipY, [fx, fy] = b.hands.R, [ax, ay] = b.hands.L;
  const legs = [-1, 1].map((s) => { const kn = [kx + s * u * 1.25, hp + u * 0.75], ft = kx + s * u * 1.35; return taper([[kx + s * u * 0.45, hp + u * 0.1, u * 0.95], [kn[0], kn[1], u * 0.78]]) + blobPath(kn[0], kn[1], u * 0.42) + taper([[kn[0], kn[1], u * 0.66], [ft, gy - u * 0.4, u * 0.46]]) + smooth([[ft - u * 0.45, gy - u * 0.6], [ft + u * 0.45, gy - u * 0.6], [ft + s * u * 0.9, gy, 0], [ft - s * u * 0.5, gy, 0]]); }).join('');
  const throne = `M${kx - 26} ${gy}V${gy - 60}L${kx - 32} ${gy - 84}L${kx - 20} ${gy - 70}L${kx - 14} ${gy - 94}L${kx - 6} ${gy - 74}L${kx} ${gy - 102}L${kx + 6} ${gy - 74}L${kx + 14} ${gy - 94}L${kx + 20} ${gy - 70}L${kx + 32} ${gy - 84}L${kx + 26} ${gy - 60}V${gy}Z`;
  const arms = `M${kx - 34} ${gy - 30}h16v4h-16ZM${kx + 18} ${gy - 30}h16v4h-16ZM${kx - 32} ${gy - 26}h4V${gy}h-4ZM${kx + 28} ${gy - 26}h4V${gy}h-4Z`;
  const sk = skull(kx - 30, gy - 32, 1.3) + skull(kx + 30, gy - 32, 1.3) + skull(kx, gy - 86, 1.5);
  const mantle = smooth([[kx - u * 0.9, b.shoulderY - u * 0.1], [kx - u * 1.7, b.shoulderY + u * 0.5], [kx - u * 1.5, b.shoulderY + u * 1.3, 0], [kx - u * 0.9, b.shoulderY + u * 0.9], [kx + u * 0.9, b.shoulderY + u * 0.9], [kx + u * 1.5, b.shoulderY + u * 1.3, 0], [kx + u * 1.7, b.shoulderY + u * 0.5], [kx + u * 0.9, b.shoulderY - u * 0.1]]);
  return svg(defs([[0, '#06020e'], [0.55, '#24103e'], [1, '#3c2050']], '#d8b4ff', [lin('tback', [[0, '#3a2068'], [0.5, '#6a44b0'], [1, '#4a2a80']])]), [
    rect('url(#sky)'),
    path(arch(100, 70, 60, 30), '#3a2266', 'opacity=".7"'), pool('win', 100, 40, 50, '#9a70ff', 0.45), moon(100, 34, 7, '#efe6ff', 3),
    path(column(22, 0, gy, 12) + column(178, 0, gy, 12), '#120820'),
    path(arch(54, 100, 16, 46) + arch(146, 100, 16, 46), '#2a1848', 'opacity=".8"'),
    ground(gy, '#120a1c'), path(`M${kx - 56} ${gy}h112l8 8h-128Z`, '#22133a'), path(`M${kx - 66} ${gy + 8}h132l8 8h-148Z`, '#1a0e2c'),
    stroke('M44 124V100M40 100h8M156 124V100M152 100h8', 1.4, SIL), candle(41, 100, 5), candle(47, 100, 4), candle(153, 100, 4), candle(159, 100, 6),
    path(Array.from({ length: 6 }, (_, i) => skull(30 + i * 28 + (i > 2 ? 20 : 0), 138, 1.1)).join(''), '#2a1a40'),
    pool('kg', kx, gy - 46, 54, '#8a50e0', 0.45),
    path(throne, '#1c0e30', 'stroke="#b890ff" stroke-width="1"'), path(`M${kx - 18} ${gy - 8}V${gy - 62}h36V${gy - 8}Z`, 'url(#tback)', 'stroke="#7a50c0" stroke-width=".6"'),
    pool('behind', kx, gy - 40, 34, '#c090ff', 0.55), path(`M${kx - 22} ${r1(hp + u * 0.35)}h44v5h-44Z`, '#24123c', 'stroke="#b890ff" stroke-width=".8"'),
    g('filter="url(#rim)"', [path(arms, SIL), path(sk, SIL), `<clipPath id="kc16b"><rect x="0" y="0" width="200" height="${r1(hp + u * 0.3)}"/></clipPath><g clip-path="url(#kc16b)">${fig(b)}</g>`, path(mantle, SIL), path(legs, SIL), path(collar(b, 0.8), SIL), path(spikes(b, 5, 1), SIL), path(face(b, 1), SIL)]),
    sockets(kx - 30, gy - 32, 1.3, '#b880ff') + sockets(kx + 30, gy - 32, 1.3, '#b880ff') + sockets(kx, gy - 86, 1.5, '#d8b0ff'),
    path(spikes(b, 5, 1), '#c8b0e8', 'opacity=".7"'),
    pool('fl', fx, fy - 6, 20, '#b070ff', 0.9),
    path(`M${P(fx - 3, fy - 1)}Q${P(fx - 5, fy - 8)} ${P(fx - 1, fy - 12)}Q${P(fx - 1, fy - 7)} ${P(fx + 1, fy - 9)}Q${P(fx + 2, fy - 13)} ${P(fx + 1, fy - 17)}Q${P(fx + 6, fy - 10)} ${P(fx + 3, fy - 1)}Z`, '#c49aff', 'filter="url(#soft)"'),
    path(`M${P(fx - 1.6, fy - 1.5)}Q${P(fx - 2.4, fy - 6)} ${P(fx, fy - 9)}Q${P(fx + 3, fy - 6)} ${P(fx + 1.6, fy - 1.5)}Z`, '#f4eaff'),
    circ(b.head[0] + u * 0.25, b.head[1] - u * 0.05, 0.8, '#e0c0ff'),
    motes(R, 26, 0, 0, 200, 120, '#d8c0ff'), sparkles(R, 4, fx - 12, fy - 24, fx + 12, fy - 4, '#f4eaff', 1.3),
  ]);
}

/** Red Villain: a warlord in a horned helm and a cape blown out like a banner flings both arms wide in triumph atop a volcanic crag, a burning city and rivers of lava below him. */
export function nvillainr() {
  const R = rng(51603);
  const b = biped({ x: 100, ground: 112, h: 64, build: 1.15, stance: 1.0, armL: [1.2, -0.3, 2.2, -1.6], armR: [1.2, -0.3, 2.2, -1.6] });
  const u = b.unit, [hx, hy] = b.head;
  const helm = `M${P(hx - u * 0.68, hy + u * 0.25)}V${r1(hy - u * 0.3)}Q${P(hx, hy - u * 1.25)} ${P(hx + u * 0.68, hy - u * 0.3)}V${r1(hy + u * 0.25)}L${P(hx + u * 0.4, hy + u * 0.7)}H${r1(hx - u * 0.4)}Z`;
  const hornsD = [-1, 1].map((d) => `M${P(hx + d * u * 0.5, hy - u * 0.4)}C${P(hx + d * u * 1.6, hy - u * 0.6)} ${P(hx + d * u * 1.9, hy - u * 1.3)} ${P(hx + d * u * 1.7, hy - u * 2.0)}C${P(hx + d * u * 1.5, hy - u * 1.3)} ${P(hx + d * u * 1.1, hy - u * 0.95)} ${P(hx + d * u * 0.45, hy - u * 0.8)}Z`).join('');
  const capeBlown = smooth([[hx - u * 1.0, b.shoulderY + u * 0.1], [hx - u * 3.2, b.shoulderY + u * 0.8], [hx - u * 5.6, b.shoulderY + u * 0.4, 0], [hx - u * 4.8, b.shoulderY + u * 2.0], [hx - u * 6.0, b.shoulderY + u * 3.0, 0], [hx - u * 4.0, b.shoulderY + u * 3.4], [hx - u * 4.6, b.hipY + u * 1.4, 0], [hx - u * 2.0, b.hipY + u * 1.0], [hx - u * 0.6, b.waistY]]);
  return svg(defs([[0, '#160202'], [0.5, '#6a1206'], [0.85, '#d0501a'], [1, '#ffa040']], '#ffd090'), [
    rect('url(#sky)'),
    path(cloud(40, 20, 40) + cloud(160, 16, 46), '#3a0a06', 'opacity=".75" filter="url(#smoke)"'),
    pool('sun', 100, 96, 90, '#ff8020', 0.5),
    path('M150 96L172 40L180 44L190 30L206 96Z', '#3a0c06'), pool('crater', 184, 34, 18, '#ffb040', 0.9), path(flames(R, 5, 178, 192, 38, 8, 18, 3, 5), 'url(#fire)'),
    stroke('M184 36Q178 60 170 96', 2, '#ff7a20', 'opacity=".9"'),
    ridge(R, 98, 6, 8, '#4a1206'),
    path(town(-6, 70, 104, R) + town(130, 206, 104, R), '#2a0804'),
    path(flames(R, 10, 0, 64, 104, 6, 16, 3, 6) + flames(R, 8, 136, 200, 104, 6, 14, 3, 6), 'url(#fire)'),
    path('M-6 104H206V146H-6Z', '#2a0804'),
    stroke('M-6 120Q40 112 70 124T140 118T206 126', 2.4, '#ff6a1a', 'opacity=".85"'), stroke('M-6 120Q40 112 70 124T140 118T206 126', 0.8, '#ffe0a0'),
    path('M40 146L60 112L80 108H124L142 114L160 146Z', '#140302'),
    pool('hero', 100, 70, 50, '#ff9a40', 0.45),
    g('filter="url(#rim)"', [path(capeBlown, SIL), fig(b), path(helm, SIL), path(hornsD, SIL), path(face(b, 1), SIL)]),
    path(`M${P(hx + u * 0.1, hy - u * 0.05)}h${r1(u * 0.5)}v${r1(u * 0.14)}h${r1(-u * 0.5)}Z`, '#ffb040'),
    path(flames(R, 7, 70, 130, 114, 5, 12, 2, 4), 'url(#fire)', 'opacity=".9"'),
    specks(R, 40, 0, 10, 200, 110, '#ffb060', 0.3, 1.2), sparkles(R, 4, 40, 10, 160, 60, '#fff0c0', 1.2),
  ]);
}

/** Green Villain: a sinister poisoner in a thorn-crowned leaf cape holds up a glowing green vial in his jungle lair, his other hand on a gnarled staff, giant carnivorous trap plants gaping on either side. */
export function nvillaing() {
  const R = rng(51604);
  const b = biped({ x: 100, ground: 122, h: 68, build: 0.95, stance: 0.7, armL: [0.9, 1.0, 1.2, 2.0], armR: [1.1, 0.1, 1.4, -1.5] });
  const u = b.unit, [vx, vy] = b.hands.R;
  const st = shaft(b.hands.L, -96, 14, b.ground - b.hands.L[1]), [tx, ty] = st.top;
  const knot = `M${P(tx, ty)}q-4 -3 -2 -7q2 3 3 2q-1 -4 2 -6q1 4 -1 6q3 0 3 -3q2 4 -1 8Z`;
  const vial = `M${P(vx - 0.8, vy - 3)}h1.6v-3h-1.6ZM${P(vx, vy - 3)}m-3 0a3 3.4 0 1 0 6 0a3 3.4 0 1 0 -6 0`;
  const leafCape = smooth([[100 - u * 0.9, b.shoulderY], [100 - u * 2.2, b.waistY], [100 - u * 2.8, b.ground - u * 0.2, 0], [100 - u * 2.0, b.ground - u * 0.8, 0], [100 - u * 1.4, b.ground, 0], [100, b.ground - u * 0.7, 0], [100 + u * 1.4, b.ground, 0], [100 + u * 2.0, b.ground - u * 0.8, 0], [100 + u * 2.6, b.ground - u * 0.2, 0], [100 + u * 2.0, b.waistY], [100 + u * 0.9, b.shoulderY]]);
  const thorns = spikes(b, 6, 0.8);
  return svg(defs([[0, '#020c06'], [0.5, '#143a1c'], [1, '#4a7a2a']], '#d0ff9a'), [
    rect('url(#sky)'), pool('glowbg', 100, 60, 80, '#6adf5a', 0.3),
    tree(R, 20, 124, 120, '#08180c'), tree(R, 180, 124, 120, '#08180c'), tree(R, 60, 110, 70, '#123018'), tree(R, 144, 110, 74, '#123018'),
    stroke('M30 0Q40 30 34 60M60 0Q56 20 64 40M140 0Q146 24 138 46M170 0Q164 30 172 66', 1.4, '#08180c'),
    ground(118, '#0e2410'), path('M-6 124Q100 112 206 124V146H-6Z', '#16341a'),
    path(Array.from({ length: 4 }, (_, i) => `M${30 + i * 44} 136q8 -4 18 0q-9 3 -18 0Z`).join(''), '#6adf5a', 'opacity=".25" filter="url(#smoke)"'),
    pool('hero', 100, 78, 46, '#8af07a', 0.4),
    g('filter="url(#rim)"', [path(trap(30, 122, 58, 6, 1), SIL), path(trap(172, 122, 54, -6, -1), SIL), path(leafCape, SIL), fig(b), path(face(b, 1), SIL), path(goatee(b, 1), SIL), path(thorns, SIL), stroke(st.d, 2.2), path(knot, SIL), path(vial, SIL)]),
    pool('vial', vx, vy - 3, 22, '#7aff5a', 0.85), circ(vx, vy - 3, 2.4, '#c8ff9a'), circ(vx - 0.8, vy - 4, 0.8, '#ffffff'),
    path(`M${P(vx - 1, vy - 7)}q-3 -6 1 -10q-1 5 2 6q-2 -5 2 -9`, 'none', 'stroke="#9aff7a" stroke-width=".8" opacity=".7"'),
    circ(tx + 0.5, ty - 4, 2, '#8aff6a', 'filter="url(#soft)"'),
    circ(b.head[0] + u * 0.25, b.head[1] - u * 0.05, 0.8, '#c8ff9a'),
    
    motes(R, 30, 0, 0, 200, 120, '#c8ff9a'), sparkles(R, 5, 70, 30, 140, 80, '#e8ffd0', 1.2),
  ]);
}

/** Multicolor Villain: a mastermind in a high collar and long cape bends over a crystal scrying orb on a pedestal in his tower study, one hand hovering above it, the room split between gold light from one window and violet shadow from another. */
export function nvillainm() {
  const R = rng(51605);
  const b = biped({ x: 86, ground: 124, h: 70, build: 1.0, stance: 0.6, armL: [0.9, 0.8, 0.7, 2.2], armR: [1.3, 0.6, 2.6, 0.8] });
  const u = b.unit, [hx, hy] = b.hands.R;
  const ox = hx + 2, oy = hy + 9;
  const ped = `M${P(ox - 6, 124)}h12l-2 -4h-8ZM${P(ox - 2, 120)}h4V${r1(oy + 8)}h-4ZM${P(ox - 6, oy + 8)}h12l-2 -3h-8Z`;
  return svg(defs([[0, '#140a20'], [0.6, '#2a1a34'], [1, '#3a2a30']], '#f4e0ff', [lin('split', [[0, '#ffd070'], [0.5, '#8a5a90'], [1, '#6a3ad0']], 1, 0)]), [
    rect('url(#sky)'), path('M-6 0H206V124H-6Z', 'url(#split)', 'opacity=".35"'),
    path(arch(34, 92, 30, 44), '#ffe6a0'), stroke('M34 92V36M19 64H49', 1.6, '#3a2010'), pool('wG', 34, 64, 60, '#ffd060', 0.55), beam(34, 64, 70, 130, 12, 30, '#ffe0a0', 0.22),
    path(arch(170, 92, 30, 44), '#7a4ae0'), stroke('M170 92V36M155 64H185', 1.6, '#1a0a30'), moon(176, 50, 6, '#f0e6ff', 2), pool('wV', 170, 64, 60, '#8a5aff', 0.5), beam(170, 64, 136, 130, 12, 30, '#a080ff', 0.2),
    path(column(4, 0, 124, 10) + column(102, 0, 30, 8) + column(196, 0, 124, 10), '#140a1c'),
    path('M116 40h30v4h-30ZM118 32h4v8h-4ZM126 30h3v10h-3ZM133 33h4v7h-4ZM140 31h3v9h-3Z', '#1a0f24'),
    ground(124, '#1a1020'), path('M20 124H180L190 134H10Z', '#2a1a2e'),
    flatGlyph(ox, 128, 22, 0.25, '#e0c0ff'),
    pool('orb', ox, oy, 34, '#c8a0ff', 0.6),
    pool('hero', 86, 80, 44, '#e8c0a0', 0.35),
    g('filter="url(#rim)"', [path(cape(b, -1, 1.2, 0.1), SIL), path(collar(b, 1.1), SIL), fig(b), path(face(b, 1), SIL), path(goatee(b, 1), SIL), path(slick(b, 1), SIL), path(ped, SIL)]),
    `<radialGradient id="orbG" cx=".35" cy=".35" r=".7"><stop offset="0" stop-color="#ffffff"/><stop offset=".35" stop-color="#ffd890"/><stop offset=".7" stop-color="#9a6aff"/><stop offset="1" stop-color="#4a20a0"/></radialGradient>`,
    circ(ox, oy, 7, 'url(#orbG)'), circ(ox, oy, 9, '#d8b0ff', 'opacity=".35" filter="url(#glow)"'),
    path(`M${P(ox - 3, oy + 1)}q3 -5 6 0q-3 3 -6 0Z`, '#2a1060', 'opacity=".6"'),
    stroke(`M${P(hx, hy + 1)}Q${P(hx + 3, hy + 4)} ${P(ox + 1, oy - 6)}`, 0.7, '#f0d8ff', 'opacity=".7"'),
    circ(b.head[0] + u * 0.25, b.head[1] - u * 0.05, 0.8, '#ffe8c0'),
    sparkles(R, 6, ox - 14, oy - 16, ox + 14, oy + 6, '#ffffff', 1.3), motes(R, 16, 0, 0, 100, 120, '#ffe8b0'), motes(R, 16, 100, 0, 200, 120, '#d8c0ff'),
  ]);
}

/* ------------------------------------------------------------------ Lizards */

/** Red Lizard: a crested lizardfolk warrior with a long spined tail rears up on volcanic rock, spear raised to strike and round shield braced, lava glowing in the cracks behind him. */
export function nlizardr() {
  const R = rng(51606);
  const b = biped({ x: 104, ground: 120, h: 64, build: 1.05, stance: 0.9, head: LHEAD(1), armL: [0.9, 0.8, 0.4, 1.7], armR: [1.0, -0.6, 1.2, -1.9] });
  const u = b.unit, [sx, sy] = b.hands.R, [lx, ly] = b.hands.L;
  const sp = shaft(b.hands.R, -20, 24, 26), [tx, ty] = sp.top;
  const head = `M${P(tx, ty)}l${r1(Math.cos(-20 * Math.PI / 180) * 7)} ${r1(Math.sin(-20 * Math.PI / 180) * 7)}`;
  const tip = (() => { const c = Math.cos(-20 * Math.PI / 180), s = Math.sin(-20 * Math.PI / 180), nx = -s, ny = c; return `M${P(tx + nx * 2, ty + ny * 2)}L${P(tx + c * 8, ty + s * 8)}L${P(tx - nx * 2, ty - ny * 2)}Z`; })();
  const shield = blobPath(lx - u * 0.1, ly - u * 0.3, u * 1.15);
  return svg(defs([[0, '#1a0402'], [0.5, '#6a1a08'], [1, '#d85a1a']], '#ffc070'), [
    rect('url(#sky)'),
    path(cloud(50, 18, 44) + cloud(160, 26, 40), '#2a0804', 'opacity=".7" filter="url(#smoke)"'),
    path('M-6 90L20 50L40 66L60 36L86 70L110 60L140 30L166 58L186 44L206 70V96H-6Z', '#3a0c06'),
    pool('lava0', 140, 34, 22, '#ff9a30', 0.8), path(flames(R, 4, 134, 146, 34, 6, 14, 2, 4), 'url(#fire)'),
    stroke('M140 32Q130 60 120 92M60 38Q66 60 58 92', 1.6, '#ff6a1a', 'opacity=".8"'),
    path('M-6 96H206V146H-6Z', '#200604'),
    stroke('M-6 132L30 124L50 130L80 126M120 128L150 122L176 130L206 124', 2, '#ff6a1a', 'opacity=".9" filter="url(#soft)"'), stroke('M-6 132L30 124L50 130L80 126M120 128L150 122L176 130L206 124', 0.7, '#ffe0a0'),
    path('M30 146L44 120H160L172 146Z', '#140302'),
    pool('hero', 100, 82, 48, '#ff9a40', 0.45),
    g('filter="url(#rim)"', [path(ltail(b, -1, 1, 1), SIL), path(tailSpines(b, -1, 1), SIL), fig(b), path(crest(b, 1, 1), SIL), stroke(sp.d, 2), path(tip, SIL), path(shield, SIL), stroke(clawsAt(b.hands.R, 1, u, -1), 0.7)]),
    circ(lx - u * 0.1, ly - u * 0.3, u * 0.25, '#ffb050'), stroke(`M${P(lx - u * 1.0, ly - u * 0.3)}A${r1(u * 0.9)} ${r1(u * 0.9)} 0 0 1 ${P(lx + u * 0.6, ly - u * 0.9)}`, 0.6, '#ffd090', 'opacity=".7"'),
    circ(b.head[0] + u * 0.3, b.head[1] - u * 0.3, 1.1, '#ffd040'), circ(b.head[0] + u * 0.3, b.head[1] - u * 0.3, 0.4, '#000'),
    stroke(`M${P(tx, ty)}L${P(tx + Math.cos(-20 * Math.PI / 180) * 7, ty + Math.sin(-20 * Math.PI / 180) * 7)}`, 0.6, '#ffe0a0', 'opacity=".8"'),
    specks(R, 36, 0, 10, 200, 120, '#ffb060', 0.3, 1.2),
  ]);
}

/** Green Lizard: a huge monitor lizard sprawls along a mossy fallen log beside a jungle river, long tail trailing, clawed legs splayed and forked tongue flicking out. */
export function nlizardg() {
  const R = rng(51607);
  const gy = 112;
  const body = taper([[8, gy - 4, 1], [26, gy - 7, 4], [50, gy - 11, 8], [74, gy - 16, 13], [96, gy - 19, 17], [118, gy - 19, 16], [134, gy - 18, 13], [146, gy - 20, 9], [154, gy - 23, 8]]);
  const head = smooth([[150, gy - 28], [158, gy - 30], [168, gy - 29], [180, gy - 25], [185, gy - 23, 0], [178, gy - 20], [166, gy - 18], [156, gy - 18], [150, gy - 20]]);
  const tongue = `M184 ${gy - 22}l6 1l3 -2l-2 2.6l3 1.6l-3.6 -1l-6 -0.4Z`;
  const legN = (x, y, kx, ky, fx, fy, w) => taper([[x, y, w], [kx, ky, w * 0.75], [fx, fy, w * 0.55]]);
  const toes = (x, y, d) => [-1, 0, 1].map((k) => taper([[x, y, 2], [x + d * 3 + k * 2, y + 2 + Math.abs(k) * 0.4, 1.2], [x + d * 5 + k * 3, y + 2.6, 0.5]])).join('');
  const farLegs = legN(126, gy - 20, 120, gy - 10, 124, gy, 6) + toes(124, gy, 1) + legN(92, gy - 22, 102, gy - 12, 98, gy, 7) + toes(98, gy, 1);
  const nearLegs = legN(132, gy - 14, 142, gy - 6, 138, gy + 2, 7) + toes(138, gy + 2, 1) + legN(86, gy - 12, 74, gy - 4, 80, gy + 2, 9) + toes(80, gy + 2, -1);
  return svg(defs([[0, '#06200e'], [0.5, '#2a6a2a'], [1, '#c8d070']], '#f0f4a0'), [
    rect('url(#sky)'), pool('sun', 120, 30, 70, '#fff0a0', 0.55),
    beam(140, -4, 120, 120, 6, 18, '#fff6b0', 0.25), beam(70, -4, 60, 120, 4, 12, '#fff6b0', 0.2),
    tree(R, 14, 120, 120, '#0e2a12'), tree(R, 188, 120, 116, '#0e2a12'), tree(R, 52, 96, 64, '#1e4a20'), tree(R, 150, 96, 70, '#1e4a20'),
    stroke('M40 0Q46 30 40 60M164 0Q158 26 166 50', 1.2, '#0e2a12'),
    path('M-6 112H206V146H-6Z', '#2a6a6a'), path('M-6 124Q60 118 120 126T206 122V146H-6Z', '#1a4a50'),
    stroke(Array.from({ length: 10 }, () => { const x = between(R, -6, 196), y = between(R, 118, 138); return `M${P(x, y)}q5 -1.5 10 0`; }).join(''), 0.6, '#e0f4c0', 'opacity=".55"'),
    path(`M-6 ${gy + 1}Q100 ${gy - 3} 206 ${gy + 2}V${gy + 10}Q100 ${gy + 7} -6 ${gy + 9}Z`, '#2a1a0c'), stroke(`M-6 ${gy + 1}Q100 ${gy - 3} 206 ${gy + 2}`, 1, '#a8c860', 'opacity=".8"'),
    pool('hero', 110, 90, 50, '#e8f0a0', 0.4),
    path(farLegs, '#1a1c14'),
    g('filter="url(#rim)"', [path(body, SIL), path(head, SIL), path(nearLegs, SIL), path(tongue, SIL), path(Array.from({ length: 12 }, (_, i) => { const x = 40 + i * 9; const y = gy - 11 - Math.min(9, i * 1.5) - (i > 6 ? 0 : 0); return `M${P(x - 1.5, y - 2)}l1.5 -2.4l1.5 2.4Z`; }).join(''), SIL)]),
    circ(162, gy - 26, 1.1, '#ffe060'), circ(162.4, gy - 26, 0.45, '#000'),
    stroke(Array.from({ length: 8 }, (_, i) => `M${P(70 + i * 9, gy - 20)}q3 1.5 6 0`).join(''), 0.5, '#e8f0a0', 'opacity=".5"'),
    path(Array.from({ length: 14 }, () => blobPath(between(R, 0, 200), between(R, 108, 114), between(R, 0.8, 1.6))).join(''), '#8ac850', 'opacity=".8"'),
    motes(R, 30, 0, 0, 200, 110, '#f8f4c0'), sparkles(R, 4, 100, 10, 180, 60, '#ffffff', 1.3),
  ]);
}

/** Multicolor Lizard: a frilled lizardfolk shaman with a fanned neck frill and a curling tail raises a glowing staff where a green jungle meets a red volcanic shore. */
export function nlizardm() {
  const R = rng(51608);
  const b = biped({ x: 96, ground: 122, h: 64, build: 0.95, stance: 0.7, head: LHEAD(-1), armL: [1.1, -0.2, 1.5, -1.4], armR: [0.8, 0.9, 1.1, 1.9] });
  const u = b.unit, [hx, hy] = b.head;
  const st = shaft(b.hands.L, -95, 14, b.ground - b.hands.L[1]), [tx, ty] = st.top;
  const frill = (() => { let d = `M${P(hx + u * 0.2, hy + u * 0.9)}`; const n = 9; for (let i = 0; i <= n; i++) { const a = Math.PI * 0.55 + (i / n) * Math.PI * 1.25, r = u * (1.9 + (i % 2) * 0.35); d += `L${P(hx + u * 0.35 + Math.cos(a) * r * -1, hy + u * 0.1 + Math.sin(a) * r)}`; } return d + `L${P(hx + u * 0.4, hy - u * 0.8)}Z`; })();
  const ribs = Array.from({ length: 6 }, (_, i) => { const a = Math.PI * 0.6 + ((i + 0.5) / 6) * Math.PI * 1.2, r = u * 1.8; return `M${P(hx + u * 0.35, hy + u * 0.1)}L${P(hx + u * 0.35 - Math.cos(a) * r, hy + u * 0.1 + Math.sin(a) * r)}`; }).join('');
  const charm = `M${P(tx - 3, ty)}l3 -4l3 4l-3 4Z`;
  return svg(defs([[0, '#0c1a0a'], [0.55, '#3a3a14'], [1, '#c06a28']], '#ffe4a0', [lin('lsplit', [[0, '#3aa040'], [0.45, '#8a8a30'], [0.6, '#c05a20'], [1, '#e03a10']], 1, 0)]), [
    rect('url(#sky)'), path('M-6 0H206V120H-6Z', 'url(#lsplit)', 'opacity=".45"'),
    tree(R, 16, 120, 110, '#0a2410'), tree(R, 52, 112, 70, '#1a4a1a'), stroke('M30 0Q36 30 28 56M60 0Q56 20 64 34', 1.2, '#0a2410'),
    path('M120 100L150 40L160 46L172 28L206 90V100Z', '#3a0c06'), pool('vol', 172, 28, 22, '#ffa030', 0.85), path(flames(R, 5, 164, 180, 32, 6, 16, 2, 5), 'url(#fire)'),
    stroke('M172 30Q160 60 150 100', 1.8, '#ff6a1a', 'opacity=".85"'),
    path('M-6 112H206V146H-6Z', '#1c1c0c'), path('M-6 112Q40 108 80 114V146H-6Z', '#1e3a14'), path('M120 116Q170 110 206 114V146H120Z', '#2a0a04'),
    stroke('M140 128L170 122L206 128', 1.6, '#ff6a1a', 'opacity=".8" filter="url(#soft)"'), stroke('M140 128L170 122L206 128', 0.6, '#ffe0a0'),
    path(Array.from({ length: 6 }, (_, i) => `M${4 + i * 12} 120q2 -8 0 -12q3 5 2 12Z`).join(''), '#2a5a1a'),
    pool('hero', 96, 80, 46, '#ffd080', 0.4),
    pool('staff', tx, ty - 4, 22, '#ffe070', 0.8),
    g('filter="url(#rim)"', [path(ltail(b, 1, 0.9, 1.2), SIL), path(frill, SIL), fig(b), path(crest(b, -1, 0.6), SIL), stroke(st.d, 2.2), path(charm, SIL), stroke(clawsAt(b.hands.R, -1, u), 0.7)]),
    stroke(ribs, 0.6, '#ffc060', 'opacity=".55"'),
    circ(tx, ty - 6, 3, '#fff0b0', 'filter="url(#soft)"'), circ(tx, ty - 6, 1.4, '#ffffff'),
    circ(hx - u * 0.3, hy - u * 0.3, 1.1, '#ffd040'), circ(hx - u * 0.35, hy - u * 0.3, 0.4, '#000'),
    sparkles(R, 6, tx - 14, ty - 20, tx + 14, ty + 6, '#fff6c0', 1.3), motes(R, 16, 0, 0, 100, 120, '#d0ffa0'), specks(R, 16, 100, 0, 200, 120, '#ffb060', 0.3, 1.1),
  ]);
}

/* ------------------------------------------------------------------ Pirates */

/** Blue Pirate: a pirate captain in a tricorn hat and long coat stands at the bow of her ship, one boot up on the rail and a spyglass raised to her eye, sails billowing over a bright blue sea. */
export function npirateu() {
  const R = rng(51609);
  const b = biped({ x: 98, ground: 116, h: 66, build: 0.95, stance: 0.9, armL: [0.9, 1.0, 0.3, 1.7], armR: [0.8, 0.3, -0.1, -1.2] });
  const u = b.unit, [hx, hy] = b.head, [gx, gy] = b.hands.R;
  const glass = taper([[gx - 1, gy + 0.5, 2.2], [gx + 10, gy - 2.2, 2.6], [gx + 16, gy - 3.6, 3.2]]);
  const sails = `M20 6Q44 20 40 56H18Q24 30 14 8ZM44 14Q66 26 62 58H44Z`;
  return svg(defs([[0, '#0a2c5a'], [0.55, '#3a80c0'], [1, '#bfe4f8']], '#e8f6ff'), [
    rect('url(#sky)'), pool('sun', 150, 30, 60, '#fff8e0', 0.55), circ(150, 30, 8, '#fffbea'),
    path(cloud(70, 24, 30) + cloud(176, 52, 24), '#eaf6ff', 'opacity=".75" filter="url(#soft)"'),
    path('M-6 84H206V146H-6Z', '#1a5a90'), stroke(Array.from({ length: 14 }, () => { const x = between(R, -6, 196), y = between(R, 86, 110); return `M${P(x, y)}q5 -2 10 0`; }).join(''), 0.6, '#e0f4ff', 'opacity=".6"'),
    ship(176, 86, 0.5, 0, '#123a64'), path('M160 70q3 -2 6 0q3 -2 6 0M130 50q2 -1.5 4 0q2 -1.5 4 0', 'none', 'stroke="#0e2a48" stroke-width=".8"'),
    path(sails, '#f4f0e0', 'opacity=".9"'), stroke('M30 0V116M54 10V116', 2, '#2a1a10'), stroke('M30 4L120 104M54 12L140 104M30 40L8 110', 0.5, '#2a1a10', 'opacity=".7"'),
    path('M-6 116H150Q170 116 186 100L192 102Q178 126 150 130H-6Z', '#2a1a10'), path('M-6 104H150Q168 104 182 92', 'none', 'stroke="#2a1a10" stroke-width="2.4"'),
    stroke('M10 104V116M30 104V116M50 104V116M70 104V116M90 104V116M110 104V116M130 104V116M150 104V116', 1.4, '#2a1a10'),
    pool('hero', 98, 76, 44, '#e8f6ff', 0.4),
    g('filter="url(#rim)"', [fig(b), path(coatSkirt(b, 1.1, -0.2), SIL), path(tricorn(b, 1), SIL), path(face(b, 1), SIL), path(glass, SIL), path(cutlass([b.hands.L[0] + 1, b.hands.L[1] + 1], 110, 14, 1.6), SIL), taper([[hx - u * 0.5, hy, u * 0.6], [hx - u * 0.9, hy + u * 0.8, u * 0.5], [hx - u * 0.8, hy + u * 1.6, u * 0.15]]).replace(/^/, '<path fill="' + SIL + '" d="') + '"/>']),
    circ(gx + 16.4, gy - 3.7, 1.4, '#ffffff', 'opacity=".9"'),
    stroke(`M${P(hx - u * 0.9, hy - u * 0.7)}Q${P(hx, hy - u * 0.25)} ${P(hx + u * 1.1, hy - u * 0.75)}`, 0.6, '#ffe8a0', 'opacity=".8"'),
    sparkles(R, 6, 100, 84, 200, 110, '#ffffff', 1.4), motes(R, 16, 0, 0, 200, 80, '#ffffff'),
  ]);
}

/** Black Pirate: a bearded pirate in a knotted head scarf holds a lantern over a half-buried treasure chest spilling gold on a moonlit cove, his shovel planted in the sand beside him. */
export function npirateb() {
  const R = rng(51610);
  const b = biped({ x: 84, ground: 120, h: 64, build: 1.15, stance: 0.9, armL: [0.8, 0.9, 0.5, 1.7], armR: [1.2, 0.3, 2.4, -0.2] });
  const u = b.unit, [lx, ly] = b.hands.R, [sx, sy] = b.hands.L;
  const sh = shaft(b.hands.L, -96, 8, b.ground - b.hands.L[1] + 2), [stx, sty] = sh.top, [slx, sly] = sh.low;
  const spade = `M${P(slx - 3, sly - 8)}h6v6l-3 4l-3 -4Z`;
  const grip = `M${P(stx - 2.4, sty - 1)}h4.8v1.6h-4.8Z`;
  const lan = `M${P(lx - 0.5, ly)}h1v2h-1ZM${P(lx - 2.6, ly + 2)}h5.2l-0.8 1h-3.6ZM${P(lx - 2.6, ly + 9)}h5.2l-0.8 -1h-3.6Z`;
  const cx = 138, cy = 120;
  const chest = `M${cx - 14} ${cy}V${cy - 10}H${cx + 14}V${cy}Z`;
  const lid = `M${cx - 14} ${cy - 10}L${cx - 16} ${cy - 24}Q${cx - 2} ${cy - 30} ${cx + 12} ${cy - 25}L${cx + 14} ${cy - 10}Z`;
  return svg(defs([[0, '#06030e'], [0.55, '#2a1650'], [1, '#5a3a7a']], '#d8b8ff'), [
    rect('url(#sky)'), moon(150, 26, 10, '#f2ecff', 4), pool('mn', 150, 26, 44, '#c8a8ff', 0.35),
    path(cloud(60, 20, 30) + cloud(186, 40, 22), '#3a2660', 'opacity=".7" filter="url(#soft)"'),
    path('M-6 92H206V146H-6Z', '#1a1236'), stroke('M150 94L154 112', 7, '#e0d0ff', 'opacity=".25" filter="url(#soft)"'),
    ship(36, 92, 0.6, -6, '#0e0820'), path('M170 92Q186 74 206 80V92Z', '#0e0820'),
    palm(186, 116, 60, -18, '#0b0a14'), palm(14, 112, 44, 12, '#120c22'),
    path('M-6 112Q60 104 120 110T206 112V146H-6Z', '#3a2a4a'), path('M-6 122Q80 116 206 124V146H-6Z', '#2a1c38'),
    pool('gold', cx, cy - 10, 40, '#ffc040', 0.75), pool('lan', lx, ly + 6, 30, '#ffb050', 0.6),
    g('filter="url(#rim)"', [fig(b), path(bandana(b, 1), SIL), path(beard(b, 1, 1), SIL), path(face(b, 1), SIL), stroke(sh.d, 2), path(spade + grip, SIL), path(lan, SIL), path(chest + lid, SIL), path(cutlass([b.head[0] - u * 0.9, b.hipY + u * 0.2], 120, 14, 1.6), SIL)]),
    path(`M${cx - 13} ${cy - 10}Q${cx} ${cy - 18} ${cx + 13} ${cy - 10}Z`, '#ffd060'), path(Array.from({ length: 9 }, () => blobPath(cx + between(R, -12, 12), cy - 11 + between(R, -2, 1), between(R, 1, 1.8))).join(''), '#fff0a0'),
    path(Array.from({ length: 6 }, () => blobPath(cx + between(R, -20, 22), cy + between(R, -1, 3), between(R, 0.9, 1.4))).join(''), '#ffd060'),
    stroke(`M${cx - 14} ${cy - 5}H${cx + 14}`, 0.8, '#ffb040', 'opacity=".7"'),
    path(`M${P(lx - 2, ly + 3)}h4v5h-4Z`, '#ffd890'), circ(lx, ly + 5.5, 4, '#ffc060', 'opacity=".55" filter="url(#soft)"'),
    sparkles(R, 7, cx - 16, cy - 34, cx + 16, cy - 10, '#fff4c0', 1.5), motes(R, 22, 0, 0, 200, 100, '#e8d8ff'),
  ]);
}

/** Red Pirate: a pirate in a tricorn hat swings across a burning ship on a rigging rope, cutlass flashing out ahead of him, flaming sails and sparks filling a blood-red sky. */
export function npirater() {
  const R = rng(51611);
  const b = biped({ x: 100, ground: 112, h: 62, build: 1.0, stance: 0.5, armL: [0.2, -1.2, 0.1, -2.6], armR: [1.3, -0.1, 2.6, -0.5] });
  const u = b.unit, [rx, ry] = b.hands.L, [cx, cy] = b.hands.R;
  const rot = 14, pivot = [rx, ry];
  const rotP = ([x, y]) => { const a = (rot * Math.PI) / 180, dx = x - pivot[0], dy = y - pivot[1]; return [pivot[0] + dx * Math.cos(a) - dy * Math.sin(a), pivot[1] + dx * Math.sin(a) + dy * Math.cos(a)]; };
  const blade = rotP([cx, cy]);
  const T = `transform="rotate(${rot} ${r1(pivot[0])} ${r1(pivot[1])})"`;
  return svg(defs([[0, '#1a0202'], [0.5, '#7a1608'], [1, '#e86a20']], '#ffd090'), [
    rect('url(#sky)'), path(cloud(50, 16, 46) + cloud(160, 20, 52), '#2a0604', 'opacity=".8" filter="url(#smoke)"'),
    stroke('M40 0V118M160 0V118', 3, '#1a0604'),
    path('M18 8Q48 22 44 64L36 58L30 66L24 60H16Q24 36 12 12ZM142 6Q176 22 170 66L162 60L156 68L150 62H142Z', '#8a2a10'),
    path(Array.from({ length: 9 }, (_, i) => { const t = i / 8; return flame(14 + t * 30 + between(R, -2, 2), 66 - t * 50 + between(R, -4, 4), between(R, 3, 6), between(R, 7, 16), between(R, -2, 2)) + flame(140 + t * 30 + between(R, -2, 2), 66 - t * 54 + between(R, -4, 4), between(R, 3, 6), between(R, 7, 16), between(R, -2, 2)); }).join(''), 'url(#fire)'),
    pool('f1', 34, 50, 34, '#ff7a20', 0.7), pool('f2', 156, 50, 36, '#ff7a20', 0.7),
    stroke('M40 4L110 -2M160 4L110 -2', 0.8, '#1a0604'),
    stroke(`M110 -2L${P(rx, ry)}`, 1, SIL),
    path('M-6 118H206V146H-6Z', '#2a0804'), path('M-6 118H206', 'none', 'stroke="#ffb060" stroke-width=".8" opacity=".7"'),
    stroke('M0 112H200M10 112V118M50 112V118M90 112V118M130 112V118M170 112V118', 1.6, '#1a0604'),
    path(flames(R, 12, 0, 200, 120, 8, 20, 3, 7), 'url(#fire)', 'opacity=".9"'),
    pool('hero', 100, 70, 44, '#ffb060', 0.4),
    g('filter="url(#rim)"', [`<g ${T}>${fig(b)}<path d="${coatSkirt(b, 1.3, -0.8)}" fill="${SIL}"/><path d="${tricorn(b, 1)}" fill="${SIL}"/><path d="${face(b, 1)}" fill="${SIL}"/><path d="${cutlass(b.hands.R, -30, 17, 2)}" fill="${SIL}"/></g>`]),
    `<g ${T}>${edge(b.hands.R, -30, 17, 2, '#fff0d0')}</g>`,
    circ(blade[0] + 13, blade[1] - 4, 2.5, '#fff6d0', 'filter="url(#soft)"'),
    specks(R, 50, 0, 0, 200, 120, '#ffc060', 0.3, 1.3), sparkles(R, 4, 120, 20, 190, 60, '#fff0c0', 1.2),
  ]);
}

/** Multicolor Pirate: a pirate captain with a parrot on his shoulder grips the great wheel of his ship as it heels through the waves, storm-blue sky on one side and a fiery sunset on the other. */
export function npiratem() {
  const R = rng(51612);
  const b = biped({ x: 84, ground: 124, h: 72, build: 1.05, stance: 0.9, armL: [0.9, 0.9, 0.4, 1.8], armR: [0.9, 1.0, 1.2, 1.8] });
  const u = b.unit, [hx, hy] = b.head;
  const wx = 119, wy = 92, wr = 13;
  const wheel = (() => { let d = `M${P(wx - wr, wy)}a${wr} ${wr} 0 1 0 ${2 * wr} 0a${wr} ${wr} 0 1 0 ${-2 * wr} 0ZM${P(wx - wr + 2.2, wy)}a${wr - 2.2} ${wr - 2.2} 0 1 1 ${2 * (wr - 2.2)} 0a${wr - 2.2} ${wr - 2.2} 0 1 1 ${-2 * (wr - 2.2)} 0Z`; return d; })();
  const spokes = Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2 + 0.2; return `M${P(wx, wy)}L${P(wx + Math.cos(a) * (wr + 4), wy + Math.sin(a) * (wr + 4))}`; }).join('');
  const sx = hx - u * 1.45, sy = b.shoulderY + u * 0.05, ps = 1.3;
  const parrot = `<g transform="translate(${r1(sx)} ${r1(sy)}) scale(${ps}) translate(${r1(-sx)} ${r1(-sy)})"><path d="${smooth([[sx - 2, sy], [sx - 3, sy - 5], [sx - 1.6, sy - 8], [sx + 0.8, sy - 9], [sx + 2.8, sy - 7.6], [sx + 3.6, sy - 6, 0], [sx + 2, sy - 5.4], [sx + 1.6, sy - 3], [sx + 1, sy], [sx - 2.6, sy + 11, 0], [sx - 3.6, sy + 10.4, 0]])}"/></g>`;
  return svg(defs([[0, '#0a1a3a'], [0.55, '#5a4a6a'], [1, '#f09040']], '#ffe8c0', [lin('psplit', [[0, '#1a4a8a'], [0.45, '#4a5a90'], [0.62, '#d0602a'], [1, '#ffa040']], 1, 0)]), [
    rect('url(#sky)'), path('M-6 0H206V100H-6Z', 'url(#psplit)', 'opacity=".55"'),
    zap(bolt(24, 0, 34, 50, 51621, 5, 6), 0.9, '#7ab8ff', '#eef8ff'), stroke(Array.from({ length: 24 }, () => { const x = between(R, -6, 80), y = between(R, 0, 90); return `M${P(x, y)}l-2 8`; }).join(''), 0.4, '#bfe0ff', 'opacity=".45"'),
    pool('sun', 176, 74, 50, '#ffd070', 0.75), circ(176, 76, 9, '#fff0b0'),
    path(cloud(40, 18, 40), '#1a2a4a', 'opacity=".85" filter="url(#soft)"'), path(cloud(160, 40, 30), '#e07a40', 'opacity=".55" filter="url(#soft)"'),
    `<g transform="rotate(-4 100 100)">${path('M-16 94H220V150H-16Z', '#183a5a')}${path('M120 94H220V104H120Z', '#d0702a', 'opacity=".5"')}${stroke(Array.from({ length: 14 }, () => { const x = between(R, -6, 196), y = between(R, 96, 108); return `M${P(x, y)}q5 -2 10 0`; }).join(''), 0.6, '#ffe8c0', 'opacity=".55"')}</g>`,
    path('M-6 124H206V146H-6Z', '#2a1a10'), path('M-6 110H40V124H-6Z', '#2a1a10'), stroke('M-6 110H40M4 110V124M16 110V124M28 110V124', 1.4, '#2a1a10'),
    path(`M${wx - 3} 124L${wx - 2} ${wy}h4L${wx + 3} 124Z`, '#2a1a10'),
    pool('hero', 90, 80, 46, '#ffd0a0', 0.4),
    g('filter="url(#rim)"', [fig(b), path(coatSkirt(b, 1.1, 0.2), SIL), path(tricorn(b, 1, 1.05), SIL), path(beard(b, 1, 0.6), SIL), path(face(b, 1), SIL), parrot.replace('<path ', `<path fill="${SIL}" `), path(wheel, SIL), stroke(spokes, 1.8), path(Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2 + 0.2; return blobPath(wx + Math.cos(a) * (wr + 4), wy + Math.sin(a) * (wr + 4), 1.4); }).join('') + blobPath(wx, wy, 2.6), SIL)]),
    path(`M${P(sx + 2.8 * ps, sy - 7.6 * ps)}l1.6 2.2l-1.8 0.3Z`, '#ffb040'), circ(sx + 1.2 * ps, sy - 7.2 * ps, 0.7, '#ffe8a0'),
    stroke(`M${P(hx - u * 0.9, hy - u * 0.7)}Q${P(hx, hy - u * 0.25)} ${P(hx + u * 1.1, hy - u * 0.75)}`, 0.6, '#ffe0a0', 'opacity=".8"'),
    motes(R, 14, 0, 0, 90, 100, '#cfe8ff'), specks(R, 14, 110, 0, 200, 100, '#ffd090', 0.3, 1.1), sparkles(R, 4, 140, 60, 200, 100, '#fff6d0', 1.4),
  ]);
}
