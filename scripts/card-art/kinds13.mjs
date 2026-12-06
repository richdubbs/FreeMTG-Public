// Creature kinds, part 13: Nobles and Warlocks, one clear rim-lit figure each.
import { svg, lin, blur, rect, path, g, circ, specks, smooth, rimFilter, rng, between, r1, blobPath, moon } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { cloud } from './pairs1.mjs';
import { fireGrad, flames, horns } from './pairs2.mjs';
import { SIL, pool, fig, stroke, beam, glyph, rays, sparkles, bolt, zap } from './spellkit.mjs';
import { shaft, cape } from './pw5.mjs';

const defs = (stops, rim, extra = []) => [lin('sky', stops), fireGrad(), rimFilter('rim', rim, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), ...extra];
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
const P = (x, y) => `${r1(x)} ${r1(y)}`;

/* ------------------------------------------------------------------ shared parts */

/** A nose and chin on the side of the head the figure faces (dir 1 right, -1 left). */
const face = (b, d = 1) => { const u = b.unit, [hx, hy] = b.head; return `M${P(hx + d * u * 0.28, hy - u * 0.3)}L${P(hx + d * u * 0.56, hy + u * 0.06)}L${P(hx + d * u * 0.34, hy + u * 0.14)}L${P(hx + d * u * 0.4, hy + u * 0.3)}L${P(hx + d * u * 0.22, hy + u * 0.5)}Z`; };
/** A small cowl hugging the head, open toward the face. */
/** A pointed hood drooping back from the head and falling onto the shoulders, open toward the face. */
const hood = (b, d = 1) => { const u = b.unit, [hx, hy] = b.head; return smooth([[hx - d * u * 1.0, b.shoulderY + u * 0.4], [hx - d * u * 1.05, hy + u * 0.1], [hx - d * u * 0.95, hy - u * 0.8], [hx - d * u * 1.9, hy - u * 1.1, 0], [hx - d * u * 0.2, hy - u * 1.1], [hx + d * u * 0.62, hy - u * 0.4], [hx + d * u * 0.5, hy + u * 0.2], [hx + d * u * 0.5, hy + u * 0.8], [hx + d * u * 1.1, b.shoulderY + u * 0.4]]); };
const cowl = (b, d = 1) => { const u = b.unit, [hx, hy] = b.head; return smooth([[hx - d * u * 0.4, hy + u * 0.75], [hx - d * u * 0.9, hy - u * 0.05], [hx - d * u * 0.45, hy - u * 0.98], [hx + d * u * 0.4, hy - u * 0.78], [hx + d * u * 0.62, hy - u * 0.2], [hx + d * u * 0.2, hy + u * 0.05], [hx + d * u * 0.3, hy + u * 0.7]]); };
/** A five-point crown whose band sits on the brow. */
const crown = (b, k = 1) => { const u = b.unit, [hx, hy] = b.head, y = hy - u * 0.28, t = hy - u * (0.55 + 0.55 * k); return `M${P(hx - u * 0.56, y)}L${P(hx - u * 0.66, t)}L${P(hx - u * 0.33, y - u * 0.42)}L${P(hx - u * 0.17, t - u * 0.08)}L${P(hx, y - u * 0.46)}L${P(hx + u * 0.17, t - u * 0.08)}L${P(hx + u * 0.33, y - u * 0.42)}L${P(hx + u * 0.66, t)}L${P(hx + u * 0.56, y)}Z`; };
/** The gold of a crown drawn over the silhouette: band, points and gem. */
const crownGold = (b, k = 1, c = '#ffd860') => { const u = b.unit, [hx, hy] = b.head; return path(crown(b, k), c, 'opacity=".95"') + stroke(`M${P(hx - u * 0.56, hy - u * 0.36)}H${r1(hx + u * 0.56)}`, u * 0.1, '#fff4c0', 'opacity=".8"') + circ(hx, hy - u * 0.48, u * 0.1, '#fffbe8'); };
/** A thin circlet with a raised center gem, drawn in light over the brow. */
const circlet = (b, c, gem) => { const u = b.unit, [hx, hy] = b.head; return stroke(`M${P(hx - u * 0.46, hy - u * 0.18)}Q${P(hx, hy - u * 0.42)} ${P(hx + u * 0.46, hy - u * 0.18)}`, u * 0.12, c) + path(`M${P(hx, hy - u * 0.62)}l${r1(u * 0.14)} ${r1(u * 0.2)}l${r1(-u * 0.14)} ${r1(u * 0.2)}l${r1(-u * 0.14)} ${r1(-u * 0.2)}Z`, gem); };
/** Long hair falling down the back on side -d. */
const hairDown = (b, d = 1, len = 2.6) => { const u = b.unit, [hx, hy] = b.head; return taper([[hx - d * u * 0.2, hy - u * 0.5, u * 1.0], [hx - d * u * 0.75, hy + u * 0.4, u * 0.9], [hx - d * u * 0.95, b.shoulderY + u * 0.8, u * 0.75], [hx - d * u * 0.75, b.shoulderY + u * len * 0.75, u * 0.5], [hx - d * u * 0.9, b.shoulderY + u * len, u * 0.1]]); };
/** A long gown from the waist, flaring to the floor, with a train toward dir (0 for none). */
const gown = (b, dir = 0, train = 1, flare = 1) => { const u = b.unit, x = b.head[0], w = b.waistY - u * 0.1, gy = b.ground; const L = dir < 0 ? train * u * 3 : 0, Rr = dir > 0 ? train * u * 3 : 0; return smooth([[x - u * 0.62, w], [x - u * (0.95 + 0.2 * flare), b.hipY + u * 1.2], [x - u * (1.5 + 0.5 * flare) - L * 0.4, gy - u * 0.3], [x - u * (1.6 + 0.5 * flare) - L, gy + u * 0.05, 0], [x + u * (1.6 + 0.5 * flare) + Rr, gy + u * 0.05, 0], [x + u * (1.5 + 0.5 * flare) + Rr * 0.4, gy - u * 0.3], [x + u * (0.95 + 0.2 * flare), b.hipY + u * 1.2], [x + u * 0.62, w]]); };
/** Puffed sleeves on both shoulders. */
const puffs = (b) => { const u = b.unit, x = b.head[0]; return [-1, 1].map((d) => blobPath(x + d * u * 1.05, b.shoulderY + u * 0.4, u * 0.55)).join(''); };
/** A tall standing collar fanning out behind the head. */
const collar = (b) => { const u = b.unit, [hx] = b.head, s = b.shoulderY; return `M${P(hx - u * 0.9, s + u * 0.1)}L${P(hx - u * 1.5, s - u * 1.9)}L${P(hx - u * 0.9, s - u * 1.2)}L${P(hx - u * 0.75, s - u * 2.2)}L${P(hx - u * 0.45, s - u * 0.6)}L${P(hx + u * 0.45, s - u * 0.6)}L${P(hx + u * 0.75, s - u * 2.2)}L${P(hx + u * 0.9, s - u * 1.2)}L${P(hx + u * 1.5, s - u * 1.9)}L${P(hx + u * 0.9, s + u * 0.1)}Z`; };
/** A robe skirt from the waist to the floor for spellcasters, ragged at the hem. */
const robeHem = (b, sweep = 0) => { const u = b.unit, x = b.head[0], gy = b.ground; return smooth([[x - u * 0.7, b.waistY], [x - u * 1.4 + sweep * u, gy - u * 0.4], [x - u * 1.9 + sweep * u * 1.6, gy + u * 0.05, 0], [x - u * 0.8 + sweep * u, gy - u * 0.25, 0], [x + sweep * u, gy + u * 0.05, 0], [x + u * 0.8 + sweep * u, gy - u * 0.25, 0], [x + u * 1.9 + sweep * u * 1.6, gy + u * 0.05, 0], [x + u * 1.4 + sweep * u, gy - u * 0.4], [x + u * 0.7, b.waistY]]); };
/** An open book at (x, y): the dark cover (silhouette) and the lit pages. */
const bookCover = (x, y, s, a = 0) => `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${a}) scale(${s})"><path d="M-8 1L0 3.4L8 1L8.6 -6L0 -3.6L-8.6 -6Z" fill="${SIL}"/></g>`;
const bookPages = (x, y, s, a, c, glowC) => `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${a}) scale(${s})"><path d="M-7 -0.4L0 1.8L7 -0.4L7.4 -5.6L0 -3.4L-7.4 -5.6Z" fill="${glowC}" filter="url(#glow)" opacity=".8"/><path d="M-7 -0.4L0 1.8L7 -0.4L7.4 -5.6L0 -3.4L-7.4 -5.6Z" fill="${c}"/><path d="M0 1.8V-3.4M-6 -2.2L-1.2 -0.8M-6 -3.6L-1.2 -2.2M1.2 -0.8L6 -2.2M1.2 -2.2L6 -3.6" stroke="${SIL}" stroke-width=".45" opacity=".7"/></g>`;
/** A great horned shadow rising behind, as a translucent colored figure with glowing eyes. */
const shadowFiend = (x, gy, h, fill, eyeC, op = 0.85, arms = {}) => { const sh = biped({ x, ground: gy, h, build: 1.35, stance: 1.0, armL: [1.1, -0.4, 2.2, -1.3], armR: [1.1, -0.4, 2.2, -1.3], ...arms }); const u = sh.unit, [hx, hy] = sh.head; const claws = ['L', 'R'].map((k, i) => { const s = i ? 1 : -1, [cx, cy] = sh.hands[k]; return `M${P(cx, cy)}l${r1(s * u * 0.9)} ${r1(-u * 0.9)}l${r1(-s * u * 0.3)} ${r1(u * 0.7)}l${r1(s * u * 1.0)} ${r1(-u * 0.3)}l${r1(-s * u * 0.6)} ${r1(u * 0.6)}l${r1(s * u * 0.7)} ${r1(u * 0.3)}l${r1(-s * u * 0.9)} ${r1(u * 0.1)}Z`; }).join(''); return `<g fill="${fill}" opacity="${op}" filter="url(#soft)">${sh.far}${sh.near}<path d="${horns(sh, 1.25)}"/><path d="${claws}"/></g>` + circ(hx - u * 0.3, hy, u * 0.16, eyeC, 'filter="url(#soft)"') + circ(hx + u * 0.3, hy, u * 0.16, eyeC, 'filter="url(#soft)"') + circ(hx - u * 0.3, hy, u * 0.08, '#fff') + circ(hx + u * 0.3, hy, u * 0.08, '#fff'); };
/** A column with a base and capital. */
const column = (x, y0, y1, w) => `M${P(x - w / 2, y1)}V${r1(y0 + 4)}h${r1(-1.5)}v-4h${r1(w + 3)}v4h-1.5V${r1(y1 - 3)}h1.5v3h${r1(-w - 3)}v-3h1.5Z`;
/** A pointed arch window. */
const arch = (x, y, w, h) => `M${P(x - w / 2, y)}V${r1(y - h)}Q${P(x - w / 2, y - h - w * 0.75)} ${P(x, y - h - w * 0.95)}Q${P(x + w / 2, y - h - w * 0.75)} ${P(x + w / 2, y - h)}V${r1(y)}Z`;
/** A hanging banner with a swallow-tail end. */
const banner = (x, y, w, h) => `M${P(x - w / 2, y)}H${r1(x + w / 2)}V${r1(y + h)}L${P(x, y + h - w * 0.45)}L${P(x - w / 2, y + h)}Z`;
/** A stone balustrade: rail, posts and bulbous balusters. */
const balustrade = (x0, x1, y, h) => { let d = `M${P(x0, y)}H${r1(x1)}v4H${r1(x0)}ZM${P(x0, y + h - 4)}H${r1(x1)}v6H${r1(x0)}Z`; for (let x = x0 + 4; x < x1 - 2; x += 7) d += `M${P(x - 1.2, y + 4)}h2.4l1.4 ${r1((h - 8) * 0.45)}l-1.4 ${r1((h - 8) * 0.55)}h-2.4l-1.4 ${r1(-(h - 8) * 0.55)}Z`; return d; };
/** A brazier on a stand. */
const brazier = (x, y, s) => `M${P(x - 7 * s, y - 16 * s)}H${r1(x + 7 * s)}L${P(x + 4 * s, y - 10 * s)}H${r1(x - 4 * s)}ZM${P(x - 1 * s, y - 10 * s)}h${r1(2 * s)}V${r1(y - 2 * s)}l${r1(4 * s)} ${r1(2 * s)}h${r1(-10 * s)}l${r1(4 * s)} ${r1(-2 * s)}Z`;
/** A leafy tree with a branching trunk and ragged canopy. */
const tree = (R, x, y, h, fill) => { const t = h * 0.06; let d = `M${P(x - t, y)}L${P(x - t * 0.6, y - h * 0.5)}L${P(x - h * 0.2, y - h * 0.72)}L${P(x - h * 0.17, y - h * 0.75)}L${P(x, y - h * 0.58)}L${P(x + h * 0.16, y - h * 0.8)}L${P(x + h * 0.19, y - h * 0.77)}L${P(x + t * 0.6, y - h * 0.5)}L${P(x + t, y)}Z`; for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; d += blobPath(x + Math.cos(a) * h * 0.24, y - h * 0.78 + Math.sin(a) * h * 0.15, h * between(R, 0.1, 0.15)); } d += blobPath(x, y - h * 0.82, h * 0.18); return path(d, fill); };
/** Towers and roofs along a line, for a far city. */
const town = (x0, x1, y, R) => { let d = '', x = x0; while (x < x1) { const w = between(R, 5, 9), h = between(R, 4, 10); d += `M${P(x, y)}V${r1(y - h)}L${P(x + w / 2, y - h - w * 0.45)}L${P(x + w, y - h)}V${r1(y)}Z`; if (R() < 0.3) d += `M${P(x + w * 0.35, y - h)}V${r1(y - h - 8)}L${P(x + w * 0.5, y - h - 12)}L${P(x + w * 0.65, y - h - 8)}V${r1(y - h)}Z`; x += w + between(R, -0.5, 1); } return d; };
const ship = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-12 0Q-10 5 0 5Q10 5 13 -1L14 -4L10 -1Z" fill="#0e1a34"/><path d="M0 0V-16M1 -15Q8 -10 9 -2H1Z" fill="#0e1a34" stroke="#0e1a34" stroke-width="1"/></g>`;
const flatGlyph = (cx, cy, r, sq, color, n = 8) => `<g transform="translate(${cx} ${cy}) scale(1 ${sq})">${glyph(0, 0, r, color, n)}</g>`;
const motes = (R, n, x0, y0, x1, y1, c) => specks(R, n, x0, y0, x1, y1, c, 0.3, 1.1);
const candle = (x, y, h) => path(`M${P(x - 1, y)}v${-h}h2v${h}Z`, '#d8c8b0') + path(`M${P(x, y - h - 3.4)}q1.3 1.8 0 3.2q-1.3 -1.4 0 -3.2Z`, '#ffd080') + circ(x, y - h - 2, 2.6, '#ffb050', 'opacity=".35" filter="url(#soft)"');

/* ------------------------------------------------------------------ Nobles */

/** White Noble: a lady in a flowing gown with a gold circlet stands in a sunlit cathedral hall, a jeweled scepter planted at her side, white-and-gold banners and tall windows pouring light behind her. */
export function nnoblew() {
  const R = rng(51301);
  const b = biped({ x: 100, ground: 122, h: 70, build: 0.85, robe: 1, armL: [0.45, 1.3, 0.2, 2.5], armR: [0.6, 1.2, 1.5, 1.9] });
  const u = b.unit, [hx, hy] = b.head;
  const sc = shaft(b.hands.R, -90, 16, b.ground - b.hands.R[1]), [tx, ty] = sc.top;
  const orb = blobPath(tx, ty - 2, 2.6) + `M${P(tx - 0.5, ty - 4.4)}h1v-3h-1Z`;
  const wins = [42, 100, 158];
  return svg(defs([[0, '#6a5a70'], [0.45, '#d8c098'], [1, '#fff2d0']], '#fff4c8'), [
    rect('url(#sky)'),
    ...wins.map((x) => path(arch(x, 96, 22, 46), '#fff6dc', 'opacity=".9"')),
    ...wins.map((x) => stroke(`M${x} 96V36M${x - 11} 70H${x + 11}`, 1, '#b89a70', 'opacity=".7"')),
    ...wins.map((x) => beam(x, 60, x + 18, 128, 10, 22, '#fff4d0', 0.25)),
    pool('sun', 100, 60, 70, '#fffbe8', 0.6),
    path(column(14, 4, 122, 10) + column(71, 4, 122, 8) + column(129, 4, 122, 8) + column(186, 4, 122, 10), '#6a5040'),
    path(banner(71, 20, 12, 40) + banner(129, 20, 12, 40), '#f4ead0', 'stroke="#d8a840" stroke-width="1"'),
    path(`M${P(68, 30)}l3 -4 3 4-3 4Z M${P(126, 30)}l3 -4 3 4-3 4Z`, '#d8a840'),
    ground(122, '#a08060'), path('M30 122H170L180 130H20Z', '#c8a878'), path('M20 130H180L190 140H10Z', '#b8946a'),
    stroke('M-6 122H206', 0.8, '#fff0c0', 'opacity=".6"'),
    pool('hero', 100, 80, 46, '#fff6d8', 0.5),
    g('filter="url(#rim)"', [path(hairDown(b, 1, 2.8), SIL), fig(b), path(gown(b, -1, 0.9, 1), SIL), path(puffs(b), SIL), path(face(b, 1), SIL), stroke(sc.d, 2.2), path(orb, SIL)]),
    circlet(b, '#ffd860', '#ffffff'), circ(tx, ty - 2, 1.4, '#fff4c0', 'filter="url(#soft)"'),
    stroke(`M${P(hx - u * 0.6, b.shoulderY + u * 0.4)}Q${P(hx, b.shoulderY + u * 1.4)} ${P(hx + u * 0.6, b.shoulderY + u * 0.4)}`, 0.7, '#ffe090', 'opacity=".85"'),
    sparkles(R, 8, 20, 10, 180, 100, '#ffffff', 1.6), motes(R, 30, 0, 0, 200, 120, '#fff4d0'),
  ]);
}

/** Blue Noble: a crowned lord in a long cape stands at a palace balcony rail at dusk, one hand on the stone, the other sweeping out over a moonlit harbor of ships and spired towers. */
export function nnobleu() {
  const R = rng(51302);
  const b = biped({ x: 92, ground: 130, h: 74, build: 1.0, stance: 0.6, armL: [0.4, 1.3, 0.7, 2.6], armR: [1.2, 0.4, 2.7, -0.3] });
  const u = b.unit;
  return svg(defs([[0, '#061232'], [0.5, '#1e4a86'], [0.85, '#6a9ad0'], [1, '#b8d8f4']], '#cfeaff'), [
    rect('url(#sky)'), moon(160, 26, 9, '#eef6ff', 4), pool('mn', 160, 26, 40, '#cfe8ff', 0.4),
    path(cloud(40, 18, 30) + cloud(120, 12, 22), '#2a4a7a', 'opacity=".7" filter="url(#soft)"'),
    path('M-6 84H206V146H-6Z', '#123a6a'), path(town(110, 206, 84, R), '#0e2448'), path(town(-6, 40, 84, R), '#0e2448'),
    stroke('M150 86L160 140', 6, '#cfe8ff', 'opacity=".25" filter="url(#soft)"'),
    ship(60, 94, 0.9), ship(136, 100, 0.7), ship(30, 104, 0.6),
    stroke(Array.from({ length: 10 }, () => { const x = between(R, -6, 190), y = between(R, 90, 112); return `M${P(x, y)}q5 -2 10 0`; }).join(''), 0.6, '#bfe0ff', 'opacity=".5"'),
    path('M-6 6h20V112H-6Z M186 6h20V112h-20Z', '#0a1630'), path(banner(4, 10, 10, 40) + banner(196, 10, 10, 40), '#2a6ab0', 'stroke="#cfe8ff" stroke-width=".8"'),
    pool('hero', 92, 76, 46, '#9ad0ff', 0.45),
    g('filter="url(#rim)"', [path(cape(b, -1, 1.1, 0.2), SIL), fig(b), path(face(b, 1), SIL), path(crown(b, 1), SIL), path(balustrade(-6, 206, 100, 30), SIL)]),
    crownGold(b, 1, '#e8d080'),
    stroke('M-6 100H206', 0.8, '#bfe8ff', 'opacity=".6"'),
    sparkles(R, 6, 100, 10, 196, 60, '#ffffff', 1.4), motes(R, 24, 0, 0, 200, 90, '#e8f6ff'),
  ]);
}

/** Black Noble: a pale-crowned countess in a high spiked collar raises a goblet of glowing red wine in a moonlit gothic hall, violet light through a tall window behind her and candles guttering on iron stands. */
export function nnobleb() {
  const R = rng(51303);
  const b = biped({ x: 100, ground: 124, h: 68, build: 0.85, robe: 1, armL: [0.5, 1.3, 0.8, 2.4], armR: [0.9, 0.6, 0.9, -0.7] });
  const u = b.unit, [gx, gy] = b.hands.R;
  const cup = `M${P(gx - 2.6, gy - 6.5)}Q${P(gx, gy - 1)} ${P(gx + 2.6, gy - 6.5)}ZM${P(gx - 0.5, gy - 3.4)}h1v3h-1ZM${P(gx - 2, gy - 0.6)}h4v1h-4Z`;
  return svg(defs([[0, '#0c0418'], [0.55, '#2e1448'], [1, '#4a2a5a']], '#d8b0ff'), [
    rect('url(#sky)'),
    path(arch(100, 110, 50, 52), '#1a0c30'), path(arch(100, 108, 44, 50), '#5a3a9a'), pool('win', 100, 60, 46, '#b08aff', 0.6), moon(112, 38, 8, '#f0e8ff', 3),
    stroke('M100 110V34M78 80H122M82 54H118', 1.6, '#1a0c30'),
    path(arch(28, 100, 18, 40) + arch(172, 100, 18, 40), '#3a2468', 'opacity=".8"'),
    path(column(54, 0, 124, 9) + column(146, 0, 124, 9), '#160a26'),
    path(banner(10, 0, 14, 50) + banner(190, 0, 14, 50), '#4a1030', 'stroke="#8a5ab0" stroke-width=".7"'),
    ground(124, '#140a1e'), path('M40 124H160L170 132H30Z', '#24123a'),
    stroke('M38 124V96M34 96h8M162 124V96M158 96h8', 1.4, SIL), candle(35, 96, 5), candle(41, 96, 4), candle(159, 96, 4), candle(165, 96, 5),
    pool('hero', 100, 80, 44, '#a070ff', 0.45),
    g('filter="url(#rim)"', [path(collar(b), SIL), path(hairDown(b, -1, 2.0), SIL), fig(b), path(gown(b, 1, 0.8, 1.1), SIL), path(face(b, -1), SIL), path(crown(b, 0.8), SIL), path(cup, SIL)]),
    path(crown(b, 0.8), '#e8e0f8', 'opacity=".85"'), circ(b.head[0], b.head[1] - u * 0.48, u * 0.1, '#ff3060'),
    path(`M${P(gx - 2.2, gy - 6.2)}Q${P(gx, gy - 2.2)} ${P(gx + 2.2, gy - 6.2)}Z`, '#ff2a4a'), circ(gx, gy - 5.6, 3.4, '#ff2050', 'opacity=".45" filter="url(#soft)"'),
    motes(R, 26, 0, 0, 200, 120, '#e0c8ff'), sparkles(R, 4, 70, 20, 130, 70, '#f8f0ff', 1.3),
  ]);
}

/** Red Noble: a crowned king sits on a tall throne between blazing braziers, both hands resting on the pommel of a great sword planted between his knees, crimson banners and firelight filling the hall. */
export function nnobler() {
  const R = rng(51304);
  const kx = 100, gy = 122, h = 68, u0 = h / 7.5;
  const b = biped({ x: kx, ground: gy + u0 * 1.1, h, build: 1.05, armL: [0.25, 1.3, -0.75, 2.5], armR: [0.25, 1.3, -0.75, 2.5] });
  const u = b.unit, hp = b.hipY, [px, py] = [kx, b.hands.L[1]];
  const legs = [-1, 1].map((s) => { const kn = [kx + s * u * 1.1, hp + u * 0.6]; return taper([[kx + s * u * 0.42, hp, u * 0.85], [kn[0], kn[1], u * 0.75]]) + blobPath(kn[0], kn[1], u * 0.4) + taper([[kn[0], kn[1], u * 0.62], [kx + s * u * 1.2, gy - u * 0.35, u * 0.45]]) + smooth([[kx + s * u * 1.2 - u * 0.4, gy - u * 0.5], [kx + s * u * 1.2 + u * 0.4, gy - u * 0.5], [kx + s * u * 1.3 + s * u * 0.4, gy, 0], [kx + s * u * 1.2 - s * u * 0.55, gy, 0]]); }).join('');
  const sword = `M${P(px - 1.1, py - 4)}h2.2v4h-2.2ZM${P(px - 4.5, py + 0.4)}h9v1.6h-9ZM${P(px - 1.6, py + 2)}h3.2L${P(px + 0.8, gy - 1)}L${P(px, gy + 1)}L${P(px - 0.8, gy - 1)}Z` + blobPath(px, py - 4.6, 1.4);
  const throne = `M${kx - 22} ${gy}V${gy - 66}l7 -10 8 7 7 -12 7 12 8 -7 7 10V${gy}Z`;
  const mantle = smooth([[kx - u * 1.0, b.shoulderY], [kx - u * 2.0, b.shoulderY + u * 1.6], [kx - u * 2.2, hp + u * 0.3, 0], [kx + u * 2.2, hp + u * 0.3, 0], [kx + u * 2.0, b.shoulderY + u * 1.6], [kx + u * 1.0, b.shoulderY]]);
  return svg(defs([[0, '#1a0404'], [0.55, '#6a160c'], [1, '#c0481a']], '#ffcf90'), [
    rect('url(#sky)'),
    path(column(22, 0, gy, 10) + column(178, 0, gy, 10), '#2a0a06'),
    path(banner(52, 0, 18, 56) + banner(148, 0, 18, 56), '#a01818', 'stroke="#ffb040" stroke-width="1"'),
    path('M47 18l5 -6 5 6-5 6ZM143 18l5 -6 5 6-5 6Z', '#ffc050'),
    ground(gy, '#2a0c06'), path(`M${kx - 50} ${gy}h100l8 8h-116Z`, '#4a160a'), path(`M${kx - 60} ${gy + 8}h120l8 8h-136Z`, '#3a1008'),
    pool('kg', kx, gy - 40, 56, '#ff9040', 0.55),
    path(throne, '#5a120c', 'stroke="#ffb040" stroke-width="1.4"'), path(`M${kx - 15} ${gy - 8}V${gy - 62}h30V${gy - 8}Z`, '#8a1a14', 'stroke="#d07a30" stroke-width=".6"'),
    pool('b1', 40, 92, 26, '#ff8020', 0.8), pool('b2', 160, 92, 26, '#ff8020', 0.8),
    g('filter="url(#rim)"', [path(brazier(40, gy, 1.2) + brazier(160, gy, 1.2), SIL), `<clipPath id="kc13"><rect x="0" y="0" width="200" height="${r1(hp + u * 0.3)}"/></clipPath><g clip-path="url(#kc13)">${fig(b)}</g>`, path(mantle, SIL), path(legs, SIL), path(crown(b, 1.1), SIL), path(sword, SIL)]),
    path(flames(R, 6, 33, 47, gy - 19, 10, 20, 3, 6) + flames(R, 6, 153, 167, gy - 19, 10, 20, 3, 6), 'url(#fire)'),
    crownGold(b, 1.1), stroke(`M${P(px, py + 2.4)}V${r1(gy - 2)}`, 1.3, '#ffc070', 'opacity=".9"'), stroke(`M${P(px - 4.5, py + 1.2)}h9`, 0.8, '#ffd890'),
    specks(R, 30, 20, 30, 180, 110, '#ffb060', 0.3, 1.1), sparkles(R, 4, 60, 20, 140, 60, '#fff0c0', 1.3),
  ]);
}

/** Green Noble: a lady crowned with leaves walks through a forest court of great trees, a long train sweeping behind her, a flowering staff in one hand and the other held out as golden motes and a butterfly rise from her palm. */
export function nnobleg() {
  const R = rng(51305);
  const b = biped({ x: 104, ground: 122, h: 68, build: 0.85, robe: 1, armL: [0.3, 1.4, 0.4, 2.6], armR: [1.1, 0.7, 2.4, 0.5] });
  const u = b.unit, [hx, hy] = b.head, [ox, oy] = b.hands.R;
  const st = shaft(b.hands.L, -92, 18, b.ground - b.hands.L[1]), [tx, ty] = st.top;
  const bloom = [0, 1, 2, 3, 4].map((i) => { const a = (i / 5) * Math.PI * 2; return blobPath(tx + Math.cos(a) * 2.4, ty + Math.sin(a) * 2.4, 1.6); }).join('') + `M${P(tx, ty + 4)}q-4 -1 -5 -5q4 0 5 5ZM${P(tx, ty + 6)}q4 -1 5 -5q-4 0 -5 5Z`;
  const leaves = [-0.55, -0.28, 0, 0.28, 0.55].map((k) => `M${P(hx + k * u, hy - u * 0.4)}q${r1(k * u * 0.6 - u * 0.22)} ${r1(-u * 0.5)} ${r1(k * u * 0.5)} ${r1(-u * 0.9)}q${r1(u * 0.3)} ${r1(u * 0.5)} ${r1(-k * u * 0.5 + u * 0.1)} ${r1(u * 0.9)}Z`).join('');
  const fly = `M${P(ox + 8, oy - 12)}q-4 -5 -6 -1q2 3 6 1q-3 4 0 5q3 -2 0 -5q4 -4 6 -1q-2 3 -6 1Z`;
  return svg(defs([[0, '#0c2210'], [0.5, '#2e6a2a'], [1, '#d8d070']], '#f0f4b0'), [
    rect('url(#sky)'), pool('sun', 110, 40, 70, '#fff2a0', 0.6),
    beam(130, -4, 116, 122, 6, 18, '#fff4b0', 0.28), beam(80, -4, 70, 122, 4, 12, '#fff4b0', 0.22),
    tree(R, 30, 124, 110, '#14301a'), tree(R, 174, 124, 116, '#14301a'), tree(R, 62, 108, 60, '#2a5a2a'), tree(R, 150, 108, 64, '#2a5a2a'),
    ground(116, '#2e5a1e'), path('M40 122Q100 112 170 122L200 140H10Z', '#6a8a3a'), path('M50 128Q100 120 160 128', 'none', 'stroke="#d8d080" stroke-width=".8" opacity=".6"'),
    path(Array.from({ length: 16 }, () => blobPath(between(R, 0, 200), between(R, 118, 138), between(R, 0.8, 1.6))).join(''), '#f8e0f0', 'opacity=".85"'),
    pool('hero', 104, 80, 44, '#f0f0a0', 0.45),
    g('filter="url(#rim)"', [path(hairDown(b, 1, 2.4), SIL), fig(b), path(gown(b, -1, 1.2, 0.9), SIL), path(puffs(b), SIL), path(face(b, 1), SIL), path(leaves, SIL), stroke(st.d, 2), path(bloom, SIL)]),
    path(leaves, '#b8e070', 'opacity=".9"'), circ(tx, ty, 1.4, '#fff0f8'),
    path(fly, '#ffe070'), circ(ox + 4, oy - 6, 5, '#fff0a0', 'opacity=".4" filter="url(#soft)"'),
    specks(R, 16, ox, oy - 26, ox + 20, oy - 2, '#fff8c0', 0.4, 1.2), motes(R, 28, 0, 10, 200, 120, '#f4f8c0'),
  ]);
}

/** Multicolor Noble: a crowned queen stands at the top of palace stairs with arms opened in welcome, the hall behind her split between golden sunlit banners on one side and deep blue moonlit banners on the other. */
export function nnoblem() {
  const R = rng(51306);
  const b = biped({ x: 100, ground: 104, h: 64, build: 0.9, robe: 1, armL: [1.1, 0.7, 2.2, 0.6], armR: [1.1, 0.7, 2.2, 0.6] });
  const u = b.unit;
  return svg(defs([[0, '#1a1a3a'], [0.6, '#5a5a7a'], [1, '#a89a8a']], '#fff0d0', [lin('split', [[0, '#ffd27a'], [0.45, '#f8e6b8'], [0.55, '#9ac4f0'], [1, '#2a5aa8']], 1, 0)]), [
    rect('url(#sky)'), rect('url(#split)', 0.55),
    path(arch(40, 92, 26, 48), '#fff0c0', 'opacity=".9"'), path(arch(160, 92, 26, 48), '#1a3a78'), moon(160, 52, 7, '#eef6ff', 3), pool('sun', 40, 54, 44, '#fff4c0', 0.7), pool('mn', 160, 54, 40, '#9ad0ff', 0.5),
    beam(40, 60, 70, 140, 10, 24, '#fff0c0', 0.25), beam(160, 60, 130, 140, 10, 24, '#bfe0ff', 0.2),
    path(column(80, 0, 104, 8) + column(120, 0, 104, 8) + column(6, 0, 104, 10) + column(194, 0, 104, 10), '#2a2430'),
    path(banner(22, 0, 14, 44) + banner(64, 0, 12, 36), '#f4d060', 'stroke="#fff4c0" stroke-width=".8"'),
    path(banner(178, 0, 14, 44) + banner(136, 0, 12, 36), '#2a5ab0', 'stroke="#cfe8ff" stroke-width=".8"'),
    ground(104, '#3a3040'), path('M30 104H170L178 114H22Z', '#5a4a50'), path('M22 114H178L186 124H14Z', '#4a3c48'), path('M14 124H186L194 134H6Z', '#3e3240'), path('M6 134H194L200 146H0Z', '#322838'),
    stroke('M30 104H100M22 114H100M14 124H100M6 134H100', 0.7, '#ffe090', 'opacity=".6"'), stroke('M100 104H170M100 114H178M100 124H186M100 134H194', 0.7, '#9ad0ff', 'opacity=".6"'),
    pool('hero', 100, 66, 42, '#fff0e0', 0.45),
    g('filter="url(#rim)"', [path(cape(b, 0, 1.3, 0), SIL), fig(b), path(gown(b, 0, 0, 1.3), SIL), path(puffs(b), SIL), path(crown(b, 1.1), SIL)]),
    crownGold(b, 1.1), circ(b.hands.L[0], b.hands.L[1], 3, '#ffe090', 'opacity=".5" filter="url(#soft)"'), circ(b.hands.R[0], b.hands.R[1], 3, '#9ad0ff', 'opacity=".5" filter="url(#soft)"'),
    sparkles(R, 5, 10, 10, 90, 90, '#fff8d0', 1.5), sparkles(R, 5, 110, 10, 190, 90, '#e0f2ff', 1.5), motes(R, 30, 0, 0, 200, 110, '#ffffff'),
  ]);
}

/* ------------------------------------------------------------------ Warlocks */

/** Black Warlock: a hooded warlock in a candlelit crypt holds out an open grimoire burning with violet pact flames, his other clawed hand raised, while a huge horned shadow with burning eyes looms up behind him over a glowing summoning circle. */
export function nwarlockb() {
  const R = rng(51307);
  const b = biped({ x: 84, ground: 120, h: 66, build: 0.95, stance: 0.6, robe: 1, armL: [0.7, -0.4, 1.1, -1.8], armR: [0.9, 0.7, 2.1, 0.9] });
  const u = b.unit, [bx, by] = b.hands.R, [lx, ly] = b.hands.L;
  const claw = [-1, 0, 1].map((k) => `M${P(lx, ly)}l${r1(k * 1.4)} ${r1(-3.4)}`).join('');
  return svg(defs([[0, '#08040e'], [0.55, '#221036'], [1, '#3a1e4a']], '#d8a8ff'), [
    rect('url(#sky)'),
    path('M-6 0H40V120H-6Z M160 0H206V120H160Z', '#120a1c'), path(arch(18, 120, 26, 54) + arch(182, 120, 26, 54), '#1c1030'),
    shadowFiend(104, 132, 118, '#3a1068', '#ff60ff', 0.9),
    pool('pact', 100, 110, 60, '#a050ff', 0.45),
    ground(120, '#140a1e'), flatGlyph(100, 124, 46, 0.22, '#c080ff', 10), `<g filter="url(#glow)" opacity=".6">${flatGlyph(100, 124, 46, 0.22, '#a050ff', 10)}</g>`,
    candle(30, 122, 6), candle(36, 122, 4), candle(166, 122, 5), candle(172, 122, 7),
    path('M170 126a5 5 0 1 1 10 0v2l-2 2h-6l-2 -2Z', '#d8c8b8', 'opacity=".75"'), circ(173, 126, 1.1, '#140a1e'), circ(177, 126, 1.1, '#140a1e'),
    g('filter="url(#rim)"', [fig(b), path(robeHem(b, -0.2), SIL), path(hood(b, 1), SIL), path(face(b, 1), SIL), stroke(claw, 1.1), bookCover(bx + 2, by - 1.5, 0.75, -8)]),
    path(flames(R, 5, bx - 2, bx + 6, by - 4, 6, 14, 2, 4), '#b060ff', 'opacity=".85" filter="url(#soft)"'), path(flames(R, 4, bx - 1, bx + 5, by - 4, 4, 10, 1.4, 3), '#f0d0ff', 'opacity=".9"'),
    bookPages(bx + 2, by - 1.5, 0.75, -8, '#f4e0ff', '#b070ff'),
    circ(b.head[0] + u * 0.25, b.head[1] - u * 0.05, 0.8, '#ff80ff'),
    motes(R, 30, 20, 20, 180, 120, '#d0a0ff'), sparkles(R, 4, 60, 30, 150, 100, '#f8e8ff', 1.3),
  ]);
}

/** Red Warlock: a robed warlock on a volcanic ledge clutches a grimoire to his side and thrusts a hand into a roaring pact bonfire, a great horned demon face forming in the smoke and flame above it. */
export function nwarlockr() {
  const R = rng(51308);
  const b = biped({ x: 62, ground: 118, h: 70, build: 1.0, stance: 0.9, robe: 1, armL: [0.3, 1.2, -0.3, 2.0], armR: [1.2, 0.3, 2.9, 0.3] });
  const u = b.unit, [bx, by] = b.hands.L, [rx, ry] = b.hands.R;
  const book = `M${P(bx - 4, by - 6)}h8.5l1 1.5v9h-9.5Z`;
  const fx = 132, fb = 118;
  const demon = (() => { const s = 1; const hx = fx, hy = 52; return `M${P(hx - 22, hy + 30)}Q${P(hx - 26, hy)} ${P(hx - 14, hy - 12)}Q${P(hx - 30, hy - 26)} ${P(hx - 26, hy - 44)}Q${P(hx - 18, hy - 26)} ${P(hx - 8, hy - 18)}Q${P(hx, hy - 22)} ${P(hx + 8, hy - 18)}Q${P(hx + 18, hy - 26)} ${P(hx + 26, hy - 44)}Q${P(hx + 30, hy - 26)} ${P(hx + 14, hy - 12)}Q${P(hx + 26, hy)} ${P(hx + 22, hy + 30)}Q${P(hx, hy + 44 * s)} ${P(hx - 22, hy + 30)}Z`; })();
  return svg(defs([[0, '#140302'], [0.5, '#5a1008'], [0.85, '#c04418'], [1, '#ff9040']], '#ffc890'), [
    rect('url(#sky)'), path(cloud(40, 18, 40) + cloud(170, 10, 30), '#2a0804', 'opacity=".8" filter="url(#soft)"'),
    path('M-6 96L20 70L40 80L62 56L90 84L110 74L130 96Z', '#2a0a06'), path('M58 60l4 -4 4 4-2 14h-4Z', '#ff7020', 'opacity=".7"'),
    pool('dg', fx, 46, 52, '#ff7a30', 0.55),
    path(demon, '#1a0402', 'opacity=".9" filter="url(#smoke)"'), path(demon, '#2a0604', 'opacity=".85"'),
    circ(fx - 8, 50, 2.2, '#ffe070', 'filter="url(#soft)"'), circ(fx + 8, 50, 2.2, '#ffe070', 'filter="url(#soft)"'), circ(fx - 8, 50, 1, '#fff'), circ(fx + 8, 50, 1, '#fff'),
    path(`M${P(fx - 9, 70)}Q${P(fx, 76)} ${P(fx + 9, 70)}L${P(fx + 6, 72)}L${P(fx + 3, 70)}L${P(fx, 73)}L${P(fx - 3, 70)}L${P(fx - 6, 72)}Z`, '#ff9030', 'opacity=".8"'),
    ground(fb, '#1e0604'), path('M-6 118H206V122Q100 126 -6 122Z', '#3a0e06'),
    path('M150 132Q176 126 206 130V136Q176 134 150 136Z', '#ff6a1a', 'opacity=".8"'),
    pool('pyre', fx, fb - 16, 40, '#ff7020', 0.85),
    path(flames(R, 9, fx - 18, fx + 18, fb, 20, 44, 5, 10), 'url(#fire)'), path(flames(R, 5, fx - 8, fx + 8, fb, 12, 24, 3, 6), '#fff4c0', 'opacity=".8"'),
    g('filter="url(#rim)"', [path(`M${fx - 22} ${fb}l6 -6 8 3 8 -4 8 4 8 -3 6 6Z`, SIL), fig(b), path(robeHem(b, -0.4), SIL), path(hood(b, 1), SIL), path(face(b, 1), SIL), path(book, SIL)]),
    stroke(`M${P(bx - 3, by - 3)}h7`, 0.6, '#ff8030', 'opacity=".9"'), circ(rx + 1, ry, 4, '#ffd070', 'opacity=".6" filter="url(#soft)"'),
    specks(R, 40, 100, 20, 200, 116, '#ffc060', 0.3, 1.2), sparkles(R, 4, 110, 20, 190, 70, '#fff0c0', 1.4),
  ]);
}

/** Multicolor Warlock: on a storm-lashed sea cliff a cloaked warlock clasps hands with a huge horned shadow looming out of a blazing violet rift, its clawed fingers wrapped around his hand to seal the bargain, his grimoire open and floating at his side in blue light. */
export function nwarlockm() {
  const R = rng(51309);
  const b = biped({ x: 54, ground: 116, h: 66, build: 0.95, stance: 0.8, robe: 1, armL: [0.7, 0.9, 1.5, 1.6], armR: [1.1, 0.4, 2.7, 0.2] });
  const [rx, ry] = b.hands.R, [lx, ly] = b.hands.L;
  const cx = 156, cy = 74;
  const sh = biped({ x: 160, ground: 140, h: 110, build: 1.35, stance: 1.0, farArm: 'L', armL: [0.2, 1.4, 0.3, 2.6], armR: [0.6, -0.4, 0.8, 0.5] });
  const su = sh.unit, [shx, shy] = sh.head, [ax, ay] = sh.hands.R;
  const rClaws = [-1, 0, 1].map((k) => taper([[ax, ay, 2.2], [ax + 2 + k * 1.2, ay + 4, 1.4], [ax + 1 + k * 2.4, ay + 8, 0.2]])).join('');
  const brow = `M${P(shx - su * 0.7, shy - su * 0.15)}L${P(shx, shy + su * 0.1)}L${P(shx + su * 0.7, shy - su * 0.15)}L${P(shx + su * 0.6, shy - su * 0.45)}L${P(shx - su * 0.6, shy - su * 0.45)}Z`;
  const jaw = `M${P(shx - su * 0.5, shy + su * 0.5)}L${P(shx, shy + su * 1.15)}L${P(shx + su * 0.5, shy + su * 0.5)}Z`;
  const S0 = [sh.head[0] - su * 1.35 * 1.15 * 0.92, sh.shoulderY + su * 0.25], E = [118, 78], Wr = [rx + 11, ry - 1];
  const upperArm = taper([[S0[0], S0[1], 10], [E[0] + 4, E[1] - 2, 7], [E[0], E[1], 6.4]]);
  const forearm = taper([[E[0], E[1], 6.6], [E[0] - 6, E[1] - 3, 7.2], [E[0] - 14, E[1] - 6.5, 5.2], [Wr[0], Wr[1], 3.4]]) + `M${P(E[0] - 1, E[1] + 2)}L${P(E[0] + 3, E[1] + 9)}L${P(E[0] + 4, E[1] + 1)}Z` + `M${P(E[0] - 9, E[1] - 7)}l-2 -5l4 3ZM${P(E[0] - 14, E[1] - 9)}l-2 -4l4 3Z`;
  const back = taper([[Wr[0], Wr[1], 4], [rx + 4, ry - 3.6, 3.6], [rx - 3, ry - 3, 2.8]]);
  const fingers = [rx + 6, rx + 2, rx - 2].map((x) => taper([[x, ry - 3.4, 1.8], [x - 1.4, ry + 0.4, 1.4], [x - 0.6, ry + 3.6, 0.9], [x + 0.6, ry + 5.8, 0.2]])).join('');
  const thumb = taper([[Wr[0] - 1, Wr[1] + 1.5, 2.4], [rx + 4, ry + 4, 1.8], [rx, ry + 4.4, 1.0], [rx - 2, ry + 3.2, 0.2]]);
  const wHand = taper([[rx - 2, ry, 3.2], [rx + 3, ry + 0.6, 3.4], [rx + 7, ry + 1.6, 2.6], [rx + 9.5, ry + 2.6, 1.2]]);
  const bkx = lx - 12, bky = ly - 12;
  const cliff = 'M-6 116L10 108H90L102 116L112 146H-6Z';
  return svg(defs([[0, '#060a22'], [0.5, '#1e3466'], [1, '#4a5a8a']], '#cfe0ff', [lin('mix', [[0, '#3a8ad0'], [0.5, '#4a3a90'], [1, '#7a2ab0']], 1, 0), rimFilter('rimV', '#e8a8ff', 0, -1), `<radialGradient id="riftG" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fbe8ff"/><stop offset=".45" stop-color="#d890ff"/><stop offset="1" stop-color="#6a1aa8"/></radialGradient><clipPath id="riftC"><ellipse cx="${cx}" cy="${cy}" rx="35" ry="63"/></clipPath>`]), [
    rect('url(#sky)'), rect('url(#mix)', 0.45),
    path(cloud(30, 14, 34) + cloud(100, 8, 30) + cloud(186, 10, 30), '#141a3a', 'opacity=".85" filter="url(#soft)"'),
    zap(bolt(22, 4, 12, 56, 13091, 6, 6), 0.9, '#8ac8ff', '#f0faff'),
    path('M-6 96Q40 90 80 96T206 94V146H-6Z', '#0e2a52'), stroke(Array.from({ length: 8 }, () => { const x = between(R, -6, 120), y = between(R, 100, 130); return `M${P(x, y)}q6 -3 12 0`; }).join(''), 0.7, '#9ad0ff', 'opacity=".5"'),
    pool('rift', cx, cy, 80, '#a040ff', 0.75),
    `<ellipse cx="${cx}" cy="${cy}" rx="40" ry="68" fill="none" stroke="#c070ff" stroke-width="6" opacity=".55" filter="url(#glow)"/>`,
    `<ellipse cx="${cx}" cy="${cy}" rx="35" ry="63" fill="url(#riftG)" stroke="#f4d0ff" stroke-width="1.6"/>`,
    g('filter="url(#rimV)"', [`<g clip-path="url(#riftC)"><g fill="${SIL}">${sh.near}<path d="${horns(sh, 0.75)}"/></g>${path(rClaws, SIL)}</g>`]),
    path(brow, '#2a0a40', 'opacity=".9"'), path(jaw, '#2a0a40', 'opacity=".7"'),
    circ(shx - su * 0.32, shy + su * 0.05, 2.6, '#ff60ff', 'filter="url(#soft)"'), circ(shx + su * 0.32, shy + su * 0.05, 2.6, '#ff60ff', 'filter="url(#soft)"'), circ(shx - su * 0.32, shy + su * 0.05, 1.1, '#fff'), circ(shx + su * 0.32, shy + su * 0.05, 1.1, '#fff'),
    pool('hero', 54, 76, 40, '#8ac0ff', 0.4), pool('bk', bkx, bky, 16, '#8ad0ff', 0.8), pool('clasp', rx + 2, ry, 14, '#f0a0ff', 0.9),
    g('filter="url(#rimV)"', [path(upperArm, SIL)]),
    g('filter="url(#rim)"', [path(cape(b, -1, 1.2, 0.5), SIL), fig(b), path(robeHem(b, -0.3), SIL), path(hood(b, 1), SIL), path(face(b, 1), SIL), bookCover(bkx, bky, 0.8, 12), path(cliff, SIL)]),
    g('filter="url(#rimV)"', [path(forearm, SIL), path(back, SIL)]),
    g('filter="url(#rim)"', [path(wHand, SIL)]),
    g('filter="url(#rimV)"', [path(thumb, SIL), path(fingers, SIL)]),
    bookPages(bkx, bky, 0.8, 12, '#e8f6ff', '#6ab8ff'), stroke(`M${P(bkx - 2, bky - 4)}q-3 -6 1 -10M${P(bkx + 3, bky - 5)}q4 -5 0 -9`, 0.8, '#9ad8ff', 'opacity=".8"'),
    specks(R, 22, 120, 10, 196, 130, '#f0c0ff', 0.3, 1.1), motes(R, 22, 0, 20, 110, 110, '#cfe8ff'),
  ]);
}
