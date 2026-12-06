// Creature kinds, part 24: Mercenaries, Elephants, Nightmares, Gods and Detectives, one clear rim-lit creature each.
import { svg, lin, blur, rect, path, g, circ, ridge, peaks, specks, smooth, rimFilter, rng, between, r1, moon, pine, blobPath, solid, grass, fern } from './kit.mjs';
import { taper } from './anatomy.mjs';
import { cloud } from './pairs1.mjs';
import { blade, fireGrad, flames } from './pairs2.mjs';
import { SIL, pool, fig, stroke, beam, rays, sparkles, troop } from './spellkit.mjs';
import { hero, cape } from './pw5.mjs';
import { horseRider } from './horse.mjs';

const defs = (stops, rim, extra = [], x2 = 0, y2 = 1) => [lin('sky', stops, x2, y2), fireGrad(), rimFilter('rim', rim, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), ...extra];
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
const P = (x, y) => `${r1(x)} ${r1(y)}`;
/** Wraps parts drawn in a local frame: moved to (x, y), scaled by s and mirrored when dir is -1. */
const at = (x, y, s, dir, kids) => `<g transform="translate(${r1(x)} ${r1(y)}) scale(${r1(s * dir * 100) / 100} ${r1(s * 100) / 100})">${kids}</g>`;
/** Maps a local-frame point to the canvas for at(x, y, s, dir). */
const toW = (x, y, s, dir, [px, py]) => [x + px * s * dir, y + py * s];

/* ------------------------------------------------------------------ shared figure parts */

/** A nose and chin on the side of the head the figure faces (dir 1 right, -1 left). */
const face = (b, d = 1) => { const u = b.unit, [hx, hy] = b.head; return `M${P(hx + d * u * 0.28, hy - u * 0.3)}L${P(hx + d * u * 0.56, hy + u * 0.06)}L${P(hx + d * u * 0.34, hy + u * 0.14)}L${P(hx + d * u * 0.4, hy + u * 0.3)}L${P(hx + d * u * 0.22, hy + u * 0.5)}Z`; };
/** A short beard under the chin. */
const beard = (b, d = 1, k = 1) => { const u = b.unit, [hx, hy] = b.head; return smooth([[hx - d * u * 0.3, hy + u * 0.1], [hx + d * u * 0.42, hy + u * 0.2], [hx + d * u * 0.3, hy + u * (0.7 + 0.4 * k)], [hx + d * u * 0.05, hy + u * (1.0 + 0.5 * k), 0], [hx - d * u * 0.2, hy + u * 0.7]]); };
/** A small cowl hugging the head, open toward the face. */
const cowl = (b, d = 1) => { const u = b.unit, [hx, hy] = b.head; return smooth([[hx - d * u * 0.4, hy + u * 0.75], [hx - d * u * 0.9, hy - u * 0.05], [hx - d * u * 0.45, hy - u * 0.98], [hx + d * u * 0.4, hy - u * 0.78], [hx + d * u * 0.62, hy - u * 0.2], [hx + d * u * 0.2, hy + u * 0.05], [hx + d * u * 0.3, hy + u * 0.7]]); };
/** A kettle helm: a round cap with a brim. */
const kettle = (b) => { const u = b.unit, [hx, hy] = b.head; return `M${P(hx - u * 0.55, hy - u * 0.2)}Q${P(hx - u * 0.55, hy - u * 0.95)} ${P(hx, hy - u * 0.98)}Q${P(hx + u * 0.55, hy - u * 0.95)} ${P(hx + u * 0.55, hy - u * 0.2)}ZM${P(hx - u * 1.0, hy - u * 0.12)}Q${P(hx, hy - u * 0.42)} ${P(hx + u * 1.0, hy - u * 0.12)}L${P(hx + u * 0.85, hy + u * 0.02)}Q${P(hx, hy - u * 0.18)} ${P(hx - u * 0.85, hy + u * 0.02)}Z`; };
/** A detective's hat: a rounded crown with a dented top and a brim snapped down at the front (dir). */
const fedora = (b, d = 1) => { const u = b.unit, [hx, hy] = b.head; return `M${P(hx - u * 0.56, hy - u * 0.32)}Q${P(hx - u * 0.6, hy - u * 1.12)} ${P(hx - u * 0.1, hy - u * 1.08)}L${P(hx, hy - u * 0.95)}L${P(hx + u * 0.12, hy - u * 1.1)}Q${P(hx + u * 0.6, hy - u * 1.1)} ${P(hx + u * 0.58, hy - u * 0.32)}Z` + `M${P(hx - d * u * 1.15, hy - u * 0.42)}Q${P(hx, hy - u * 0.62)} ${P(hx + d * u * 1.2, hy - u * 0.2)}L${P(hx + d * u * 1.15, hy - u * 0.08)}Q${P(hx, hy - u * 0.28)} ${P(hx - d * u * 1.05, hy - u * 0.24)}Z`; };
/** A long coat skirt from the waist down to below the knees, flaring and swept toward sweep. */
const coat = (b, len = 2.4, sweep = 0, flare = 1) => { const u = b.unit, x = b.head[0], w = b.waistY - u * 0.4, k = b.hipY + u * len; return smooth([[x - u * 0.9, w], [x - u * (1.0 + 0.25 * flare) + sweep * u * 0.6, b.hipY + u * 0.7], [x - u * (1.1 + 0.45 * flare) + sweep * u * 1.4, k, 0], [x - u * 0.2 + sweep * u * 1.2, k - u * 0.35, 0], [x + u * 0.25 + sweep * u * 1.2, k + u * 0.1, 0], [x + u * (1.1 + 0.45 * flare) + sweep * u * 1.4, k, 0], [x + u * (1.0 + 0.25 * flare) + sweep * u * 0.6, b.hipY + u * 0.7], [x + u * 0.9, w]]); };
/** A coat collar turned up around the neck. */
const collar = (b) => { const u = b.unit, [hx] = b.head, s = b.shoulderY; return `M${P(hx - u * 0.9, s + u * 0.1)}L${P(hx - u * 0.55, s - u * 0.75)}L${P(hx - u * 0.15, s + u * 0.15)}ZM${P(hx + u * 0.9, s + u * 0.1)}L${P(hx + u * 0.55, s - u * 0.75)}L${P(hx + u * 0.15, s + u * 0.15)}Z`; };
/** A big spiked iron pauldron on one shoulder (side -1 left, 1 right). */
const spikePauldron = (b, side) => { const u = b.unit, x = b.head[0], y = b.shoulderY; const c = [x + side * u * 1.15, y + u * 0.2]; return smooth([[c[0] - side * u * 0.7, y - u * 0.2], [c[0] + side * u * 0.1, y - u * 0.55], [c[0] + side * u * 0.75, y], [c[0] + side * u * 0.8, y + u * 0.6, 0], [c[0] - side * u * 0.2, y + u * 0.75]]) + `M${P(c[0] + side * u * 0.0, y - u * 0.4)}L${P(c[0] + side * u * 0.2, y - u * 1.25)}L${P(c[0] + side * u * 0.45, y - u * 0.3)}ZM${P(c[0] + side * u * 0.5, y - u * 0.2)}L${P(c[0] + side * u * 0.95, y - u * 0.85)}L${P(c[0] + side * u * 0.75, y + u * 0.05)}Z`; };
/** A small round leather shoulder cap (the other, mismatched shoulder). */
const leatherCap = (b, side) => { const u = b.unit, x = b.head[0], y = b.shoulderY; return smooth([[x + side * u * 0.6, y - u * 0.1], [x + side * u * 1.2, y - u * 0.2], [x + side * u * 1.5, y + u * 0.3], [x + side * u * 1.35, y + u * 0.65, 0], [x + side * u * 0.8, y + u * 0.45]]); };
/** A mail skirt with a ragged hem from the waist to mid-thigh. */
const mailSkirt = (b) => { const u = b.unit, x = b.head[0], w = b.waistY - u * 0.1, k = b.hipY + u * 1.1; let d = `M${P(x - u * 0.85, w)}L${P(x - u * 1.05, k)}`; for (let i = 0; i < 6; i++) { const xx = x - u * 1.05 + (i + 0.5) * u * 0.35; d += `L${P(xx, k + u * 0.22)}L${P(xx + u * 0.175, k)}`; } return d + `L${P(x + u * 1.05, k)}L${P(x + u * 0.85, w)}Z`; };
/** A coin purse hanging from the belt at side, a fat sack with a tied neck. */
const purse = (b, side, k = 1) => { const u = b.unit, x = b.head[0] + side * u * 0.7, y = b.waistY + u * 0.15; return taper([[x, y - u * 0.1, u * 0.18], [x, y + u * 0.35, u * 0.18]]) + smooth([[x - u * 0.25 * k, y + u * 0.35], [x - u * 0.55 * k, y + u * 0.85], [x, y + u * 1.15 * k, 0], [x + u * 0.55 * k, y + u * 0.85], [x + u * 0.25 * k, y + u * 0.35]]); };
/** A sheathed sword hanging slanted from the hip. */
const scabbard = (b, side) => { const u = b.unit, x = b.head[0] + side * u * 0.8, y = b.waistY + u * 0.2; return taper([[x, y, u * 0.32], [x + side * u * 0.9, y + u * 2.8, u * 0.22]]) + taper([[x - side * u * 0.2, y - u * 0.25, u * 0.28], [x - side * u * 0.45, y - u * 0.9, u * 0.22]]) + `M${P(x - u * 0.45, y + u * 0.05)}L${P(x + u * 0.45, y - u * 0.15)}`; };
/** Gold coins: a little glinting disc. */
const coin = (x, y, r, c = '#ffd34a', edge = '#fff4b0') => circ(x, y, r * 2.4, c, 'opacity=".35" filter="url(#glow)"') + `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(r)}" ry="${r1(r * 0.8)}" fill="${c}" stroke="${edge}" stroke-width=".4"/>`;
/** A stack of n coins standing on y at x. */
const coinStack = (x, y, n, r = 2.2) => Array.from({ length: n }, (_, i) => `<ellipse cx="${r1(x)}" cy="${r1(y - i * 1.1)}" rx="${r1(r)}" ry="${r1(r * 0.42)}" fill="#e8b830" stroke="#fff0a0" stroke-width=".35"/>`).join('');
/** A magnifying glass whose handle sits in the hand at p, the lens at the end of it toward angle deg. Returns silhouette and lens parts. */
const lens = (p, deg, len, r) => { const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); const cx = p[0] + c * (len + r), cy = p[1] + s * (len + r); return { handle: taper([[p[0] - c * 2, p[1] - s * 2, 1.6], [p[0] + c * len, p[1] + s * len, 1.2]]), ring: `M${P(cx - r - 0.9, cy)}a${r1(r + 0.9)} ${r1(r + 0.9)} 0 1 0 ${r1(2 * r + 1.8)} 0a${r1(r + 0.9)} ${r1(r + 0.9)} 0 1 0 ${r1(-2 * r - 1.8)} 0Z`, c: [cx, cy], r }; };
const lensGlass = (L, glowC, core) => circ(L.c[0], L.c[1], L.r * 2.2, glowC, 'opacity=".5" filter="url(#glow)"') + circ(L.c[0], L.c[1], L.r, core, 'opacity=".85"') + path(`M${P(L.c[0] - L.r * 0.55, L.c[1] - L.r * 0.1)}Q${P(L.c[0] - L.r * 0.45, L.c[1] - L.r * 0.55)} ${P(L.c[0] - L.r * 0.05, L.c[1] - L.r * 0.6)}`, 'none', 'stroke="#ffffff" stroke-width=".7" opacity=".9"');
/** A hanging lantern held at p: a bail, a cap, a glass box and a base. */
const lantern = (p, s = 1) => { const [x, y] = p; return { frame: `M${P(x - 0.6, y)}v${r1(3 * s)}h1.2v${r1(-3 * s)}Z` + `M${P(x - 3 * s, y + 3 * s)}L${P(x, y + 1.6 * s)}L${P(x + 3 * s, y + 3 * s)}ZM${P(x - 2.8 * s, y + 3 * s)}h${r1(0.8 * s)}v${r1(6 * s)}h${r1(-0.8 * s)}ZM${P(x + 2 * s, y + 3 * s)}h${r1(0.8 * s)}v${r1(6 * s)}h${r1(-0.8 * s)}ZM${P(x - 3.4 * s, y + 9 * s)}h${r1(6.8 * s)}v${r1(1.4 * s)}h${r1(-6.8 * s)}Z`, light: [x, y + 6 * s] }; };
/** A leafy tree with a branching trunk and ragged canopy. */
const tree = (R, x, y, h, fill) => { const t = h * 0.06; let d = `M${P(x - t, y)}L${P(x - t * 0.6, y - h * 0.5)}L${P(x - h * 0.2, y - h * 0.72)}L${P(x - h * 0.17, y - h * 0.75)}L${P(x, y - h * 0.58)}L${P(x + h * 0.16, y - h * 0.8)}L${P(x + h * 0.19, y - h * 0.77)}L${P(x + t * 0.6, y - h * 0.5)}L${P(x + t, y)}Z`; for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; d += blobPath(x + Math.cos(a) * h * 0.24, y - h * 0.78 + Math.sin(a) * h * 0.15, h * between(R, 0.1, 0.15)); } d += blobPath(x, y - h * 0.82, h * 0.18); return path(d, fill); };
const motes = (R, n, x0, y0, x1, y1, c) => specks(R, n, x0, y0, x1, y1, c, 0.3, 1.1);
const glowLine = (d, w, glowC, core, op = 0.55) => stroke(d, w * 3, glowC, `opacity="${op}" filter="url(#glow)"`) + stroke(d, w, core);

/* ------------------------------------------------------------------ Mercenaries */

/** Black Mercenary: a hooded sellsword in mismatched armor, a spiked iron pauldron on one shoulder and plain leather on the other, leans on his planted greatsword in a moonlit swamp and weighs a fat coin purse in his raised hand, coins spilling between his fingers. */
export function nmercenaryb() {
  const R = rng(52401);
  const b = hero(96, 120, 80, { build: 1.12, stance: 0.9, armL: [1.0, 1.0, 1.6, 2.0], armR: [1.1, 0.4, 1.5, -1.1] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const sword = blade(lx + 0.5, ly + 3, 90, 120 - ly - 3, 3.6);
  const hilt = `M${P(lx + 0.5, ly - 6)}V${r1(ly + 3)}`, guardD = `M${P(lx - 5, ly + 3)}H${r1(lx + 6)}`;
  const bag = smooth([[rx - 1.4, ry + 1], [rx - 5.6, ry + 6], [rx - 4.4, ry + 12, 0], [rx + 4.4, ry + 12, 0], [rx + 5.6, ry + 6], [rx + 1.4, ry + 1]]) + `M${P(rx - 2.4, ry + 2)}h4.8v-1.2h-4.8Z`;
  return svg(defs([[0, '#07040e'], [0.5, '#24143e'], [0.82, '#5a3a7e'], [1, '#9a78b8']], '#e2c4ff'), [
    rect('url(#sky)'), pool('mg', 150, 32, 70, '#d8c0ff', 0.45), moon(150, 32, 11, '#f2e8ff', 3),
    path(cloud(60, 28, 26) + cloud(190, 50, 20), '#140a24', 'opacity=".8" filter="url(#soft)"'),
    tree(R, 20, 112, 70, '#160c26'), tree(R, 180, 110, 56, '#1a1030'),
    stroke('M30 70q-6 14 -2 30M176 74q4 10 0 22', 0.8, '#3a2a54', 'opacity=".7"'),
    path('M-6 108Q50 102 100 106T206 104V146H-6Z', '#1c1030'), path('M-6 120Q60 112 120 118T206 116V146H-6Z', '#110a1c'),
    path('M40 126Q90 120 150 126Q100 132 40 126Z', '#4a3470', 'opacity=".6"'), stroke('M56 126h20M110 125h26', 0.6, '#c8a8ff', 'opacity=".55"'),
    pool('hero', 92, 70, 46, '#c8a0ff', 0.35),
    g('filter="url(#rim)"', [fig(b), path(mailSkirt(b), SIL), path(spikePauldron(b, -1) + leatherCap(b, 1), SIL), path(cowl(b, 1), SIL), path(face(b, 1), SIL), path(purse(b, 1, 0.8), SIL), path(sword, SIL), stroke(hilt, 2.4), stroke(guardD, 2), path(bag, SIL)]),
    stroke(`M${P(lx + 0.5, ly + 8)}V${r1(116)}`, 0.5, '#c8a8ff', 'opacity=".6"'),
    coin(rx + 5.8, ry + 15, 1.4), coin(rx + 6.6, ry + 21, 1.2), coin(rx + 7.6, ry + 28, 1.1), coin(rx - 2, ry + 18, 1), coinStack(rx + 4, 118, 3, 2), stroke(`M${P(rx - 3, ry + 8)}q3 1.4 6 0`, 0.5, '#c8a8ff', 'opacity=".7"'),
    circ(b.head[0] + u * 0.32, b.head[1] - u * 0.1, 0.8, '#e8c8ff'),
    motes(R, 28, 0, 0, 200, 110, '#d8c0ff'),
  ]);
}

/** Red Mercenary: a burly bearded sellsword with a mismatched spiked pauldron and a dented kettle helm rests a battle-axe on his shoulder and flips a gold coin off his thumb, a burning village glowing on the hills behind him. */
export function nmercenaryr() {
  const R = rng(52402);
  const b = hero(100, 122, 80, { build: 1.3, stance: 1.0, armL: [-0.7, -0.4, -0.15, -1.3], armR: [1.0, 1.2, 1.5, 0.2] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  /* axe haft across the left shoulder, held at the hand, head behind the shoulder */
  const a0 = [lx + 4, ly + 9], a1 = [lx - 26, ly - 12];
  const haft = taper([[...a0, 2.2], [...a1, 2]]);
  const ax = a1[0] + 3, ay = a1[1] + 2;
  const head = `M${P(ax, ay - 2)}Q${P(ax - 6, ay - 12)} ${P(ax - 2, ay - 18)}Q${P(ax + 4, ay - 10)} ${P(ax + 6, ay - 6)}ZM${P(ax, ay + 2)}Q${P(ax - 8, ay + 4)} ${P(ax - 12, ay + 12)}Q${P(ax - 2, ay + 10)} ${P(ax + 4, ay + 4)}Z`;
  const thumb = taper([[rx, ry, 1.6], [rx + 2.4, ry - 1.4, 1]]);
  const fl = (x, base, h, w) => path(flames(R, 5, x - w, x + w, base, h * 0.6, h, w * 0.4, w * 0.7), 'url(#fire)');
  const houses = 'M22 96V88l5 -5 5 5v8ZM34 96V86l6 -6 6 6v10ZM150 94V86l5 -5 5 5v8ZM162 94V84l6 -6 6 6v10ZM176 94V88l4 -4 4 4v6Z';
  return svg(defs([[0, '#1a0604'], [0.5, '#6e1c0a'], [0.82, '#d8581a'], [1, '#ffb050']], '#ffd8a0'), [
    rect('url(#sky)'), pool('glowL', 36, 86, 60, '#ff7a20', 0.6), pool('glowR', 164, 84, 56, '#ff7a20', 0.55),
    path(cloud(40, 40, 30) + cloud(160, 36, 34) + cloud(100, 20, 26), '#2a0a06', 'opacity=".75" filter="url(#smoke)"'),
    ridge(R, 96, 4, 5, '#3a0e08'), path(houses, '#2a0a06'), fl(30, 88, 14, 6), fl(42, 84, 16, 6), fl(160, 86, 14, 6), fl(172, 82, 16, 6),
    path('M-6 106Q60 98 120 104T206 100V146H-6Z', '#2c0c06'), ground(122, '#180604'), path('M-6 122Q100 116 206 122V125H-6Z', '#5a1a0a'),
    pool('hero', 100, 76, 48, '#ff9a40', 0.35),
    g('filter="url(#rim)"', [path(cape(b, -1, 0.6, 0), SIL), fig(b), path(mailSkirt(b), SIL), path(spikePauldron(b, 1) + leatherCap(b, -1), SIL), path(kettle(b), SIL), path(beard(b, 1, 1.2), SIL), path(face(b, 1), SIL), path(purse(b, -1, 1), SIL), path(scabbard(b, 1), SIL), path(haft + head, SIL), path(thumb, SIL)]),
    stroke(`M${P(ax - 2, ay - 16)}Q${P(ax - 6, ay - 10)} ${P(ax - 1, ay - 3)}`, 0.6, '#ffd0a0', 'opacity=".7"'),
    stroke(`M${P(rx + 3, ry - 3)}Q${P(rx + 6, ry - 14)} ${P(rx + 9, ry - 20)}`, 0.5, '#ffe0a0', 'opacity=".55" stroke-dasharray="1.2 1.6"'),
    coin(rx + 9.6, ry - 22, 1.8),
    motes(R, 50, 0, 0, 200, 120, '#ffb050'),
  ]);
}

/** Multicolor Mercenary: a one-eyed sellsword in a patched cloak and a mix of mail and plate counts out his pay at a camp table, a stack of gold coins under one hand and an open purse in the other, violet night on one side of the camp and a red bonfire on the other. */
export function nmercenarym() {
  const R = rng(52403);
  const b = hero(104, 122, 78, { build: 1.15, stance: 0.8, armL: [-0.2, 1.4, -1.5, 2.3], armR: [0.6, 1.4, 1.5, 2.0] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const ty = ly + 2.2;
  const table = `M58 ${r1(ty)}H150V${r1(ty + 3)}H58ZM62 ${r1(ty + 3)}h3.4V122h-3.4ZM143 ${r1(ty + 3)}h3.4V122h-3.4Z`;
  const bag = smooth([[rx - 2, ry], [rx - 5.5, ry + 4], [rx - 4.5, ty, 0], [rx + 4.5, ty, 0], [rx + 5.5, ry + 4], [rx + 2, ry]]);
  const patch = `M${P(b.head[0] + u * 0.1, b.head[1] - u * 0.25)}L${P(b.head[0] - u * 0.7, b.head[1] - u * 0.65)}`;
  const pole = 'M176 122V60h2V122Z', banner = 'M178 62q10 2 18 0v18q-8 -3 -18 0Z';
  return svg(defs([[0, '#1a0a2a'], [0.5, '#4a2050'], [0.8, '#a04030'], [1, '#f0a050']], '#ffd8c0', [lin('split', [[0, '#3a1a6a', 0.55], [0.5, '#3a1a6a', 0], [0.5, '#ff5a1a', 0], [1, '#ff5a1a', 0.5]], 1, 0)]), [
    rect('url(#sky)'), rect('url(#split)'), moon(34, 28, 9, '#eee0ff', 3), pool('mg', 34, 28, 50, '#c8a8ff', 0.45), pool('fire', 176, 108, 50, '#ff7a20', 0.5),
    path('M8 104L22 82L36 104ZM30 104L42 88L54 104Z', '#24123e'), stroke('M22 82v-3M42 88v-3', 0.8, '#24123e'),
    path(cloud(150, 26, 24), '#2a0c10', 'opacity=".6" filter="url(#smoke)"'),
    path('M-6 108Q60 102 120 106T206 104V146H-6Z', '#2a1428'), ground(122, '#140a14'),
    path(flames(R, 7, 166, 188, 118, 14, 26, 4, 7), 'url(#fire)'), path('M162 120l28 -4l-2 4l-26 2Z', '#1a0806'),
    pool('lamp', 104, ty - 6, 44, '#ffc070', 0.4),
    g('filter="url(#rim)"', [path(cape(b, -1, 0.6, 0), SIL), fig(b), path(spikePauldron(b, -1) + leatherCap(b, 1), SIL), path(cowl(b, 1), SIL), path(face(b, 1), SIL), path(beard(b, 1, 0.6), SIL), path(scabbard(b, -1), SIL), path(table, SIL), path(bag, SIL), path(pole + banner, SIL)]),
    stroke(patch, 0.6, '#ffd8c0', 'opacity=".8"'),
    coinStack(lx - 1, ty - 0.4, 6), coinStack(lx + 9, ty - 0.4, 4), coinStack(lx + 15, ty - 0.4, 2), coin(rx, ry + 2, 1.2), coin(rx - 2, ry + 5, 1), coinStack(rx - 12, ty - 0.4, 3),
    sparkles(R, 4, lx - 6, ty - 14, lx + 18, ty - 4, '#fff4b0', 1.4),
    motes(R, 20, 0, 0, 100, 110, '#d8c0ff'), motes(R, 26, 110, 0, 200, 120, '#ffb050'),
  ]);
}

/* ------------------------------------------------------------------ Elephants */

/**
 * An elephant in its own frame: facing right, feet on y = 0, about 60 tall at the shoulder hump and 85 long with the trunk.
 * o.trunk: 'down' (hanging and curling forward), 'up' (raised high, trumpeting), 'spray' (lifted forward). o.stride: leg swing.
 */
const elephant = (o = {}) => {
  const { trunk = 'down', stride = 1 } = o;
  const body = smooth([[-34, -38], [-33, -53], [-22, -62], [-4, -65], [10, -63], [20, -56], [25, -42], [20, -30], [4, -27], [-16, -27], [-30, -30]]);
  const head = smooth([[12, -60], [20, -70], [30, -71], [37, -64], [39, -52], [36, -41], [28, -36], [18, -40]]);
  const ear = smooth([[20, -64], [10, -68], [3, -62], [1, -48], [5, -36], [12, -32], [18, -38]]);
  const leg = (x, fx, w) => taper([[x, -36, w * 1.25], [x + fx * 0.3, -24, w * 1.0], [x + fx * 0.7, -12, w * 0.92], [x + fx, -2, w * 0.98]]) + `M${P(x + fx - w * 0.52, -3)}h${r1(w * 1.04)}q${r1(w * 0.14)} 3 ${r1(w * 0.12)} 3h${r1(-w * 1.28)}q0 -3 ${r1(w * 0.12)} -3Z`;
  const legs = leg(-25, -3 * stride, 10.4) + leg(-14, 3 * stride, 9.6) + leg(8, -2.5 * stride, 9.6) + leg(17, 4 * stride, 10.4);
  const tr = {
    down: [[33, -48, 9.5], [37, -34, 7.5], [38, -20, 5.6], [40, -9, 4], [45, -5, 2.8], [47, -9, 2]],
    up: [[33, -50, 9.5], [41, -58, 7.4], [46, -69, 5.6], [45, -80, 4.2], [40, -86, 3.2], [37, -83, 2.6]],
    spray: [[33, -50, 9.5], [42, -52, 7.4], [51, -58, 5.6], [58, -66, 4.2], [62, -74, 3.2]],
  }[trunk];
  const tail = taper([[-33, -50, 2.6], [-38, -40, 1.6], [-38, -30, 1.2]]) + `M-40 -32l2 -1 2 1 -1 5 -2 0Z`;
  return body + head + ear + legs + taper(tr) + tail;
};
/** The elephant's curved ivory tusks, in its own frame. */
const TUSK = 'M32 -41C35 -32 43 -29 51 -33C44 -26 34 -27 29 -37Z';
/** The edge of the elephant's ear flap and wrinkle lines on its trunk, in its own frame (colored lines). */
const EAR_LINE = 'M19 -63Q10 -67 4 -60Q1 -48 5 -37Q11 -32 17 -38';
const EEYE = [31, -56];

/** White Elephant: a war elephant in a gold-trimmed caparison marches across the sunlit plains with a canopied howdah on its back, a spearman riding in it beneath a long white banner, a walled city with gilded domes on the horizon behind. */
export function nelephantw() {
  const R = rng(52404);
  const x = 96, gy = 124, s = 1.08, dir = 1;
  const T = (p) => toW(x, gy, s, dir, p);
  const how = 'M-22 -56H8V-53H-22ZM-20 -56V-68h2V-56ZM4 -56V-68h2V-56ZM-7 -56V-66h2V-56ZM-24 -68Q-7 -78 10 -68Z' + 'M-6 -76V-74h2V-76Z';
  const pole = 'M-2 -74V-100h1.4V-74Z';
  const rider = 'M-12 -56v-6a3 3 0 0 1 6 0v6Z' + 'M-11.4 -64.6a2.4 2.4 0 1 0 4.8 0a2.4 2.4 0 1 0 -4.8 0Z' + 'M-9 -67.6q0 -2 0 -2.4l2 0.4Z' + 'M-5 -58L2 -60' + '';
  const spear = 'M-14 -54L-16 -90l0.9 0L-13 -54Z';
  const domes = 'M140 96V86h8v10ZM144 86a4 4 0 0 0 -4 -4a4 4 0 0 0 4 -6a4 4 0 0 0 4 6a4 4 0 0 0 -4 4ZM152 96V80h12v16ZM158 80a6 6 0 0 0 -6 -5a6 6 0 0 0 6 -9a6 6 0 0 0 6 9a6 6 0 0 0 -6 5ZM166 96V88h20v8ZM170 88V84h2v4ZM180 88V84h2v4Z';
  return svg(defs([[0, '#5a6aa0'], [0.42, '#d8b47a'], [0.78, '#ffe8b0'], [1, '#fff8e4']], '#fff4c8'), [
    rect('url(#sky)'), pool('sun', 40, 40, 90, '#fff6d0', 0.8), rays(40, 40, 12, 140, 26, '#fffbe0', 1, 0.3),
    path(cloud(150, 30, 26) + cloud(80, 18, 18), '#fff4e0', 'opacity=".6" filter="url(#soft)"'),
    path(domes, '#b89468', 'opacity=".85"'), path('M136 96H196V98H136Z', '#a88458'),
    path('M-6 98Q60 92 120 96T206 94V146H-6Z', '#c8a46a'), path('M-6 108Q80 102 206 108V146H-6Z', '#a88450'),
    ground(gy, '#6a4a28'), path(`M-6 ${gy}Q100 ${gy - 4} 206 ${gy}V${gy + 3}H-6Z`, '#8a6438'),
    troop(R, 6, 40, 108, 7, '#6a4a30'), troop(R, 150, 196, 108, 6, '#6a4a30'),
    pool('hero', 96, 70, 56, '#fff0c0', 0.4),
    g('filter="url(#rim)"', [at(x, gy, s, dir, solid(elephant({ trunk: 'down' })) + `<g transform="translate(0 -8)">${solid(how + pole + rider + spear)}</g>`)]),
    at(x, gy, s, dir, path('M-30 -58Q-10 -68 8 -60L10 -38Q-10 -32 -30 -40Z', '#f4ecd0', 'opacity=".9"') + stroke('M-30 -40Q-10 -32 10 -38', 1.2, '#e0b040') + stroke('M-26 -52Q-10 -60 6 -52', 0.7, '#e0b040', 'opacity=".8"') + path('M-11 -48l3 -4 3 4 -3 4Z', '#e0b040') + path(TUSK, '#f6eed8') + stroke(EAR_LINE, 0.7, '#fff4c8', 'opacity=".75"') + path('M-0.6 -108q10 2 18 -1q-4 3 0 6q-9 2 -18 -1Z', '#fffbf0') + circ(EEYE[0], EEYE[1], 0.9, '#ffe8a0')),
    motes(R, 30, 0, 0, 200, 110, '#fff4d0'),
  ]);
}

/** Green Elephant: a wild bull elephant with long tusks stands at the edge of a jungle river and raises its trunk high to trumpet, ferns and hanging vines framing it, gold light falling through the canopy. */
export function nelephantg() {
  const R = rng(52405);
  const x = 90, gy = 122, s = 1.08, dir = 1;
  return svg(defs([[0, '#0a2410'], [0.5, '#2a6a28'], [0.82, '#9ac050'], [1, '#f0f0a8']], '#f0ffc0'), [
    rect('url(#sky)'), pool('sun', 130, 40, 80, '#fff8c0', 0.6),
    beam(120, -4, 100, 140, 4, 22, '#fff8c0', 0.2), beam(150, -4, 150, 140, 3, 16, '#fff8c0', 0.16),
    tree(R, 22, 112, 84, '#18401a'), tree(R, 184, 110, 78, '#1a461c'), pine(160, 110, 50, '#1e4a1e'), tree(R, 54, 108, 50, '#245424'),
    stroke('M40 -2q-4 30 4 50M60 -2q2 24 -4 40M170 -2q4 26 -2 44', 1, '#103010', 'opacity=".8"'),
    path('M-6 106Q60 100 120 104T206 102V146H-6Z', '#1e4a1a'),
    path('M-6 124Q60 118 120 122T206 120V146H-6Z', '#2a5a6a'), stroke('M10 130h24M70 134h30M140 128h28', 0.7, '#c8f0e0', 'opacity=".6"'),
    path(`M-6 ${gy}Q40 ${gy - 4} 100 ${gy}T170 ${gy}L160 ${gy + 6}H-6Z`, '#173a14'),
    pool('hero', 92, 70, 56, '#e8ffb0', 0.35),
    g('filter="url(#rim)"', [at(x, gy, s, dir, solid(elephant({ trunk: 'up', stride: 0.8 }))), fern(2, 126, 36, -1.0, 0.05, SIL), fern(8, 128, 30, -0.45, 0.06, SIL), fern(198, 126, 36, -2.14, -0.05, SIL), fern(192, 128, 28, -2.7, -0.06, SIL), grass(R, 116, 124, 30, SIL, 3, 8)]),
    at(x, gy, s, dir, path(TUSK, '#f2ead0') + stroke(EAR_LINE, 0.7, '#e8ffb0', 'opacity=".7"') + circ(EEYE[0], EEYE[1], 0.9, '#ffe080')),
    stroke(`M${P(...toW(x, gy, s, dir, [40, -92]))}l-3 -6M${P(...toW(x, gy, s, dir, [44, -90]))}l2 -7M${P(...toW(x, gy, s, dir, [35, -90]))}l-7 -3`, 0.8, '#f4ffd0', 'opacity=".7"'),
    motes(R, 34, 0, 0, 200, 110, '#e8ffb0'),
  ]);
}

/** Multicolor Elephant: a great elephant wades waist-deep through a broad river and sprays a fountain of water from its lifted trunk, a green jungle bank on one side and open blue water and sky on the other. */
export function nelephantm() {
  const R = rng(52406);
  const x = 86, gy = 134, s = 1.05, dir = 1;
  const tip = toW(x, gy, s, dir, [62, -74]);
  const spray = Array.from({ length: 7 }, (_, i) => { const a = -1.5 + i * 0.24; const L = 24 + (i % 3) * 6; return `M${P(...tip)}Q${P(tip[0] + Math.cos(a) * L * 0.7, tip[1] + Math.sin(a) * L)} ${P(tip[0] + Math.cos(a) * L * 1.3, tip[1] + Math.sin(a) * L * 0.4 + 10)}`; }).join('');
  return svg(defs([[0, '#0c3040'], [0.5, '#2a7a7a'], [0.82, '#a8d8a0'], [1, '#f0f8d0']], '#e8fff0', [lin('split', [[0, '#1e6a1e', 0.55], [0.45, '#1e6a1e', 0], [0.55, '#2a7ad8', 0], [1, '#2a7ad8', 0.5]], 1, 0)]), [
    rect('url(#sky)'), rect('url(#split)'), pool('sun', 150, 34, 60, '#f4fff0', 0.6),
    path(cloud(160, 26, 22) + cloud(190, 44, 16), '#f0faff', 'opacity=".6" filter="url(#soft)"'),
    tree(R, 14, 106, 80, '#14401a'), tree(R, 44, 104, 60, '#1a4a1e'), fern(0, 104, 34, -0.8, 0.05, '#123a14'),
    path('M-6 104Q30 98 70 104L80 108H-6Z', '#1a4a1a'), ridge(R, 104, 3, 5, '#3a7aa0', 'opacity=".6"'),
    path('M-6 108Q100 104 206 108V146H-6Z', '#2a7aa0'), pool('water', 150, 116, 70, '#8ad0ff', 0.4),
    pool('hero', 90, 76, 54, '#e0fff0', 0.35),
    g('filter="url(#rim)"', [at(x, gy, s, dir, solid(elephant({ trunk: 'spray', stride: 0.6 })))]),
    at(x, gy, s, dir, path(TUSK, '#f2ead0') + stroke(EAR_LINE, 0.7, '#e8fff0', 'opacity=".7"') + circ(EEYE[0], EEYE[1], 0.9, '#ffe080')),
    glowLine(spray, 0.9, '#9ad8ff', '#eaf8ff', 0.5), specks(R, 30, tip[0] - 6, tip[1] - 26, tip[0] + 40, tip[1] + 20, '#eaf8ff', 0.4, 1.1, 0.9),
    path('M-6 112Q40 106 90 112Q140 118 206 110V146H-6Z', '#1c6488', 'opacity=".92"'),
    stroke('M40 112q18 -4 36 0q16 4 30 0M120 116q14 -4 28 0', 1, '#d8f4ff', 'opacity=".75"'), stroke('M10 124h30M90 128h34M150 122h30M30 136h24', 0.6, '#c8ecff', 'opacity=".5"'),
    motes(R, 20, 0, 0, 90, 110, '#e8ffb0'), motes(R, 20, 110, 0, 200, 110, '#e0f4ff'),
  ]);
}

/* ------------------------------------------------------------------ Nightmares */

/** Smoky burning wisps streaming back from the horse's mane and tail, in the horse's frame (outside the rim group, colored). */
const horseSmoke = (color, core) => {
  const m = [[10, -42], [14, -47], [18, -51], [22.4, -55], [27, -58], [31, -61]];
  const wisps = m.map(([mx, my], i) => `M${P(mx, my)}Q${P(mx - 8, my - 8 - i)} ${P(mx - 18 - i * 2, my - 4 - i * 1.4)}Q${P(mx - 10, my - 2)} ${P(mx + 2, my + 1)}Z`).join('');
  const tail = 'M-27 -35Q-42 -48 -60 -42Q-48 -40 -56 -30Q-42 -36 -28 -31Z';
  return path(wisps + tail, color, 'opacity=".55" filter="url(#soft)"') + path(wisps, core, 'opacity=".6"');
};
const HEYE = [39.6, -54.6];
const HOOVES = [[44.6, -10], [13.2, -2.4], [-44, -0.4], [-7.2, -0.2]];
const NOSTRIL = [50.4, -42];

/** Blue Nightmare: a black dream horse with burning blue eyes and a mane of streaming blue smoke gallops across the night sky over a stormy sea, its hooves striking sparks of pale light from the clouds. */
export function nnightmareu() {
  const R = rng(52407);
  const x = 100, y = 104, s = 1.08;
  const h = horseRider(x, y, s, { rider: false });
  const [ex, ey] = toW(x, y, s, 1, HEYE);
  return svg(defs([[0, '#02061a'], [0.5, '#0e2a5a'], [0.85, '#2a6aa0'], [1, '#7ab0d8']], '#a8e0ff'), [
    rect('url(#sky)'), moon(40, 26, 10, '#e0f0ff', 3), pool('mg', 40, 26, 50, '#a8d0ff', 0.4),
    path(cloud(160, 20, 30) + cloud(20, 60, 20), '#06142e', 'opacity=".8" filter="url(#soft)"'),
    path('M-6 116Q60 110 120 114T206 112V146H-6Z', '#0a2444'), path('M-6 128Q50 120 110 128T206 124V146H-6Z', '#061a34'),
    stroke('M10 122q8 -4 16 0M60 118q8 -4 16 0M140 120q8 -4 16 0M100 132q10 -4 20 0', 0.8, '#a8d8ff', 'opacity=".55"'),
    path(cloud(70, 110, 26) + cloud(130, 112, 22), '#5a7ab0', 'opacity=".55" filter="url(#smoke)"'),
    pool('hero', 100, 70, 56, '#6ab0ff', 0.4),
    at(x, y, s, 1, horseSmoke('#4aa0ff', '#bfe8ff')),
    g('filter="url(#rim)"', [h.svg]),
    ...HOOVES.map((p) => { const [hx, hy] = toW(x, y, s, 1, p); return circ(hx, hy, 3.4, '#8ad0ff', 'opacity=".6" filter="url(#glow)"') + sparkles(R, 2, hx - 4, hy - 2, hx + 4, hy + 3, '#e8f8ff', 1.6); }),
    circ(ex, ey, 3, '#5ab8ff', 'opacity=".8" filter="url(#glow)"'), circ(ex, ey, 1.1, '#f0fbff'),
    circ(...toW(x, y, s, 1, NOSTRIL), 2.4, '#8ac8ff', 'opacity=".5" filter="url(#soft)"'),
    motes(R, 34, 0, 0, 200, 110, '#c8e8ff'),
  ]);
}

/**
 * A nightmare shadow beast in its own frame: facing right, feet on y = 20, about 90 long. A gaunt horned hound with a ridge of
 * spines, a wolfish head with its fanged jaw hanging open, and four jointed legs (elbow and wrist in front, stifle and hock behind)
 * in a stalking stride. Returns the silhouette, the fangs, the eyes, the mouth point and the points smoke pours from.
 */
const shadowBeast = () => {
  const paw = (x, y, d = 1) => smooth([[x - 3.4 * d, y - 2.6], [x + 2.6 * d, y - 3], [x + 5.2 * d, y - 0.6], [x + 5 * d, y, 0], [x - 3.8 * d, y, 0]]) + [0, 1, 2].map((k) => `M${P(x + (2.4 + k * 1.2) * d, y - 0.4)}l${r1(1.8 * d)} 0.6l${r1(-1.6 * d)} 0.4Z`).join('');
  const body = smooth([[-30, -6], [-27, -16], [-12, -18], [4, -21], [18, -20], [26, -10], [22, 1], [10, 3], [-4, -1], [-18, -1], [-28, 0]]);
  const neck = taper([[16, -12, 15], [24, -20, 12], [30, -26, 10]]);
  const skull = smooth([[24, -31], [30, -37], [38, -36], [44, -32], [50, -30], [53, -28.4], [53.6, -25], [50, -23.2], [42, -23], [32, -21], [25, -24]]);
  const jaw = smooth([[30, -22], [40, -21], [48, -16.4], [49.4, -13.6], [46, -12.6], [38, -14.6], [30, -17]]);
  const horns = taper([[29, -34, 3.8], [24, -42, 2.8], [15, -46, 1.6], [9, -43, 0.4]]) + taper([[34, -35, 3.2], [32, -44, 2.2], [25, -51, 0.5]]);
  const ear = 'M30 -35l-4 -6 7 3Z';
  const spines = [[-22, -15], [-14, -17], [-6, -19], [2, -21], [10, -22], [17, -21], [22, -27]].map(([sx, sy], i) => `M${P(sx - 2.6, sy + 1)}L${P(sx - 3.4 - i * 0.2, sy - 6 - (i % 2) * 2.4)}L${P(sx + 2, sy + 0.6)}Z`).join('');
  /* forelegs: shoulder, elbow, wrist, paw. Near one planted under the chest, far one stepping forward with the paw lifted. */
  const foreNear = taper([[17, -6, 10], [19, 3, 7], [16, 11, 4.8], [18, 17.6, 4]]) + paw(19, 20);
  const foreFar = taper([[12, -5, 9], [19, 2, 6.4], [27, 5, 4.6], [31, 11, 3.8]]) + paw(32, 14);
  /* hind legs: hip, stifle forward, hock high and back, paw */
  const hindNear = taper([[-20, -8, 13], [-13, 3, 8.6], [-23, 11, 5], [-20, 17.6, 4]]) + paw(-19, 20);
  const hindFar = taper([[-25, -8, 11], [-21, 4, 7.4], [-33, 9, 4.6], [-33, 17.6, 3.6]]) + paw(-32, 20);
  const tail = taper([[-28, -10, 5.4], [-38, -16, 4], [-46, -26, 2.8], [-44, -36, 1.6], [-38, -40, 0.6]]);
  const teeth = 'M40 -23l1 3 1 -3ZM44.4 -23.2l1 3.4 1 -3.4ZM48.4 -23.4l.8 2.6 .8 -2.6ZM40.4 -16.4l1 -3 1 3ZM44.6 -15.2l.9 -2.8 .9 2.8Z';
  return { far: foreFar + hindFar, d: tail + body + neck + skull + jaw + horns + ear + spines + foreNear + hindNear, teeth, eyes: [[37.6, -30.4]], mouth: [44, -19.6], vents: [[-26, -14], [-14, -18], [-2, -20], [10, -22], [20, -26], [26, -32], [-38, -40], [-44, -30]] };
};

/** Dark smoke pouring up and back off the beast's back, mane and tail: billowing puffs with violet-lit curling edges, in its own frame. */
const beastSmoke = (R, vents, fill, edge) => {
  let puffs = '', curls = '';
  for (const [x, y] of vents) {
    let px = x, py = y, r = between(R, 2.4, 3.4);
    const drift = between(R, -5, -2.5);
    for (let k = 0; k < 4; k++) {
      puffs += blobPath(px, py, r);
      if (k > 1) curls += `M${P(px - r * 0.9, py - r * 0.2)}A${r1(r)} ${r1(r)} 0 0 1 ${P(px + r * 0.5, py - r * 0.85)}`;
      px += drift + between(R, -1.5, 1.5); py -= r * 1.5; r *= 1.3;
    }
  }
  return path(puffs, fill, 'opacity=".7" filter="url(#smoke)"') + path(puffs, fill, 'opacity=".45" filter="url(#soft)"') + stroke(curls, 0.7, edge, 'opacity=".5"');
};

/** Black Nightmare: a gaunt horned shadow beast with a spined back stalks between the leaning tombstones of a moonlit graveyard, one forepaw lifted mid-step, its fanged jaw hanging open and its violet eyes burning, dark smoke pouring off its back, mane and tail in violet-lit wisps. */
export function nnightmareb() {
  const R = rng(52408);
  const x = 96, y = 100, s = 1.3, dir = 1;
  const B = shadowBeast();
  const stones = 'M10 112V100q4 -6 8 0V112ZM28 114V104q3 -4 6 0V114ZM166 112V98q5 -7 10 0V112ZM184 114V106h3V102h3v4h3v3h-3V114Z';
  const [mx, my] = toW(x, y, s, dir, B.mouth);
  return svg(defs([[0, '#06030c'], [0.5, '#24103a'], [0.85, '#5a3478'], [1, '#9a70b8']], '#dab0ff'), [
    rect('url(#sky)'), moon(150, 30, 13, '#f0e4ff', 4), pool('mg', 150, 30, 62, '#d8b8ff', 0.45),
    path(cloud(50, 24, 26) + cloud(196, 16, 20), '#120822', 'opacity=".85" filter="url(#soft)"'),
    tree(R, 22, 104, 58, '#180c28'),
    path('M-6 104Q60 98 120 102T206 100V146H-6Z', '#1c0e2c'), path(stones, '#2a1a3e'), stroke('M14 98v-6M11 95h6M171 96v-6M168 93h6', 1, '#2a1a3e'),
    ground(126, '#0e0618'), path('M-6 126Q100 119 206 126V128H-6Z', '#2a1840'),
    pool('hero', 96, 80, 56, '#b070ff', 0.35),
    at(x, y, s, dir, beastSmoke(rng(52418), B.vents, '#5a2e8c', '#d8b0ff')),
    pool('maw', mx, my, 9, '#d080ff', 0.8),
    g('filter="url(#rim)"', [at(x, y, s, dir, solid(B.far, '#16101e') + solid(B.d))]),
    at(x, y, s, dir, path(B.teeth, '#f0e4ff') + B.eyes.map(([ex, ey]) => circ(ex, ey, 2.6, '#c070ff', 'opacity=".85" filter="url(#glow)"') + circ(ex, ey, 0.9, '#fbeaff')).join('')),
    path(cloud(40, 130, 30) + cloud(160, 132, 34), '#6a4a8a', 'opacity=".45" filter="url(#smoke)"'),
    motes(R, 30, 0, 0, 200, 110, '#d8b8ff'),
  ]);
}

/** Multicolor Nightmare: a shadow horse with burning eyes and a mane of violet and blue smoke leaps out of a great swirling dream moon above a sleeping town, the sky half deep blue and half violet. */
export function nnightmarem() {
  const R = rng(52409);
  const x = 108, y = 96, s = 0.98;
  const h = horseRider(x, y, s, { rider: false, flip: true });
  const [ex, ey] = toW(x, y, s, -1, HEYE);
  const roofs = 'M-6 128V118l8 -6 8 6V128ZM14 128V114l6 -5 6 5V128ZM30 128V120h12V128ZM44 128V110l3 -8 3 8V128ZM56 128V118l7 -5 7 5V128ZM120 128V116l7 -6 7 6V128ZM136 128V120h10V128ZM150 128V112l6 -5 6 5V128ZM166 128V118l8 -6 8 6V128ZM184 128V114l4 -8 4 8V128ZM194 128V120h12V128Z';
  const windows = 'M18 120h2v2h-2ZM62 122h2v2h-2ZM154 118h2v2h-2ZM172 122h2v2h-2Z';
  return svg(defs([[0, '#040a26'], [0.5, '#1a2060'], [0.85, '#4a3a8a'], [1, '#8a70c0']], '#e0d0ff', [lin('split', [[0, '#1a5ad0', 0.45], [0.5, '#1a5ad0', 0], [0.5, '#9a30d0', 0], [1, '#9a30d0', 0.45]], 1, 0)]), [
    rect('url(#sky)'), rect('url(#split)'),
    pool('dm', 150, 48, 56, '#c8b0ff', 0.6), circ(150, 48, 26, '#2a1a5a', 'opacity=".6"'),
    ...[24, 18, 12].map((r, i) => `<circle cx="150" cy="48" r="${r}" fill="none" stroke="${i % 2 ? '#8ad0ff' : '#d8a8ff'}" stroke-width="1" stroke-dasharray="${8 - i * 2} 4" opacity=".7"/>`),
    path(cloud(30, 30, 24) + cloud(100, 14, 18), '#0a0a30', 'opacity=".7" filter="url(#soft)"'),
    path('M-6 112Q60 106 120 110T206 108V146H-6Z', '#140e30'), path(roofs, '#0e0a22'), path(windows, '#ffd890'),
    stroke('M47 102v-4', 0.8, '#0e0a22'),
    ground(130, '#08061a'),
    pool('hero', 100, 70, 50, '#a890ff', 0.35),
    at(x, y, s, -1, horseSmoke('#8a60ff', '#d8c8ff')),
    at(x, y, s, -1, path('M10 -42Q4 -56 -12 -52Q0 -50 -4 -44Z', '#4aa0ff', 'opacity=".5" filter="url(#soft)"')),
    g('filter="url(#rim)"', [h.svg]),
    circ(ex, ey, 3, '#ff9a3a', 'opacity=".8" filter="url(#glow)"'), circ(ex, ey, 1.1, '#fff0c0'),
    ...HOOVES.map((p) => { const [hx, hy] = toW(x, y, s, -1, p); return circ(hx, hy, 3, '#b090ff', 'opacity=".55" filter="url(#glow)"'); }),
    sparkles(R, 10, 0, 0, 200, 100, '#e8e0ff', 1.6), motes(R, 30, 0, 0, 200, 110, '#d8d0ff'),
  ]);
}

/* ------------------------------------------------------------------ Gods */

/** A colossal figure seen from the hips up behind the horizon: broad shoulders, two arms, a head with a crown band; returns hero parts. */
const colossus = (x, gy, h, armL, armR) => hero(x, gy, h, { build: 1.2, stance: 0.4, robe: 1, armL, armR });
/** A crown of pointed rays sitting on the brow band of the head (n points, height k head units). */
const rayCrown = (b, n = 7, k = 1) => { const u = b.unit, [hx, hy] = b.head; let d = `M${P(hx - u * 0.62, hy - u * 0.35)}Q${P(hx, hy - u * 0.62)} ${P(hx + u * 0.62, hy - u * 0.35)}L${P(hx + u * 0.6, hy - u * 0.62)}Q${P(hx, hy - u * 0.9)} ${P(hx - u * 0.6, hy - u * 0.62)}Z`; for (let i = 0; i < n; i++) { const t = (i / (n - 1)) * 2 - 1, bx = hx + t * u * 0.52, by = hy - u * (0.72 + 0.1 * (1 - Math.abs(t))); const tx = hx + t * u * 0.95, ty = by - u * k * (0.9 - Math.abs(t) * 0.35); d += `M${P(bx - u * 0.09, by + u * 0.05)}L${P(tx, ty)}L${P(bx + u * 0.09, by + u * 0.05)}Z`; } return d; };
/** A small pillared temple with a pediment and steps, centered on x with its base on y. */
const temple = (x, y, w) => { const h = w * 0.42, col = w / 13; let d = `M${P(x - w * 0.56, y)}H${r1(x + w * 0.56)}V${r1(y - col * 0.9)}H${r1(x - w * 0.56)}ZM${P(x - w * 0.5, y - col * 0.9)}H${r1(x + w * 0.5)}V${r1(y - col * 1.7)}H${r1(x - w * 0.5)}Z`; for (let i = 0; i < 6; i++) { const cx = x - w * 0.44 + i * (w * 0.88) / 5; d += `M${P(cx - col * 0.45, y - col * 1.7)}V${r1(y - h)}h${r1(col * 0.9)}V${r1(y - col * 1.7)}Z`; } d += `M${P(x - w * 0.52, y - h)}H${r1(x + w * 0.52)}V${r1(y - h - col)}H${r1(x - w * 0.52)}ZM${P(x - w * 0.55, y - h - col)}L${P(x, y - h - col - w * 0.18)}L${P(x + w * 0.55, y - h - col)}Z`; return d; };

/** Red God: a colossal god of fire rises behind a volcanic ridge with both arms raised, flames held in its open palms and a crown of blazing rays on its brow, towering over a small pillared temple and its tiny worshippers on the cliff below. */
export function ngodr() {
  const R = rng(52410);
  const b = colossus(100, 190, 152, [1.0, -0.9, 1.4, -2.3], [1.0, -0.9, 1.4, -2.3]);
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
    const fireIn = (x, y, h, w) => path(flames(R, 6, x - w, x + w, y, h * 0.6, h, w * 0.4, w * 0.7), 'url(#fire)');
  return svg(defs([[0, '#1e0604'], [0.45, '#7a1a08'], [0.78, '#e0601a'], [1, '#ffc060']], '#ffd890'), [
    rect('url(#sky)'), pool('aura', hx, hy + 20, 96, '#ff8a2a', 0.6), rays(hx, hy, 16, 150, 30, '#ffd080', 1.2, 0.35),
    path(cloud(30, 30, 26) + cloud(176, 26, 28), '#2a0a06', 'opacity=".65" filter="url(#smoke)"'),
    pool('crown', hx, hy - u * 1.3, u * 2.6, '#ffe080', 0.8),
    g('filter="url(#rim)"', [fig(b), path(rayCrown(b, 7, 1.2), SIL)]),
    fireIn(lx, ly - 1, 18, 5), fireIn(rx, ry - 1, 18, 5), path(flames(R, 5, hx - u * 0.9, hx + u * 0.9, hy - u * 1.4, 6, 12, 2, 3.4), 'url(#fire)'),
    circ(hx - u * 0.25, hy, 1.4, '#ffe8a0'), circ(hx + u * 0.25, hy, 1.4, '#ffe8a0'),
    peaks(R, 116, 10, 26, 6, '#2a0806'), path('M-6 118Q60 108 110 114T206 110V146H-6Z', '#200604'),
    stroke('M20 116q16 -6 34 -2M150 112q18 -4 36 0', 1.2, '#ff7a1a', 'opacity=".7"'),
    pool('tglow', 100, 118, 34, '#ffb050', 0.6),
    path('M58 146L74 124H126L142 146Z', '#140402'),
    path(temple(100, 124, 40), '#4a1a0e'), stroke('M82 124H118', 0.8, '#ffb060', 'opacity=".8"'), path('M96 124V112h8V124Z', '#ffd080', 'opacity=".9"'),
    troop(R, 76, 92, 129, 5, '#140402'), troop(R, 108, 124, 129, 5, '#140402'),
    motes(R, 50, 0, 0, 200, 120, '#ffb050'),
  ]);
}

/** Multicolor God: a colossal crowned deity with a radiant halo set with five colored lights stands behind a mountain temple with both arms spread wide in blessing, the sky behind it split into gold, blue, violet, red and green light. */
export function ngodm() {
  const R = rng(52411);
  const b = colossus(100, 196, 150, [1.4, 0.6, 2.6, 0.0], [1.4, 0.6, 2.6, 0.0]);
  const u = b.unit, [hx, hy] = b.head;
  const cols = ['#fff0a0', '#6ab8ff', '#b070ff', '#ff6a3a', '#6ad86a'];
  const halo = cols.map((c, i) => { const a = Math.PI + (i / 4) * Math.PI; const px = hx + Math.cos(a) * u * 1.9, py = hy + Math.sin(a) * u * 1.9 * 0.95; return circ(px, py, 5, c, 'opacity=".7" filter="url(#glow)"') + circ(px, py, 2, c); }).join('');
  return svg(defs([[0, '#1a1a4a'], [0.5, '#4a4a8a'], [0.8, '#d0a880'], [1, '#fff0c8']], '#fff4d8', [lin('split', [[0, '#3a9a3a', 0.5], [0.25, '#3a7ad0', 0.4], [0.5, '#fff0a0', 0.2], [0.75, '#8a3ad0', 0.4], [1, '#e04a2a', 0.5]], 1, 0)]), [
    rect('url(#sky)'), rect('url(#split)'), pool('aura', hx, hy + 10, 90, '#fff4d0', 0.6),
    ...cols.map((c, i) => { const a = Math.PI + (i / 4) * Math.PI; return beam(hx, hy, hx + Math.cos(a) * 150, hy + Math.sin(a) * 150, 1, 22, c, 0.18); }),
    `<circle cx="${r1(hx)}" cy="${r1(hy)}" r="${r1(u * 1.9)}" fill="none" stroke="#fff8e0" stroke-width="1.6" opacity=".9"/>`,
    halo,
    g('filter="url(#rim)"', [fig(b), path(rayCrown(b, 5, 0.8), SIL)]),
    circ(hx - u * 0.25, hy, 1.3, '#fff8d0'), circ(hx + u * 0.25, hy, 1.3, '#fff8d0'),
    path('M-6 112L30 92L60 106L84 96L100 104L120 94L150 108L178 90L206 104V146H-6Z', '#2a2a4a'),
    path('M-6 122Q50 112 100 116T206 114V146H-6Z', '#1a1a30'),
    pool('tglow', 100, 116, 34, '#fff0c0', 0.6),
    path('M60 146L76 120H124L140 146Z', '#121224'),
    path(temple(100, 120, 38), '#5a5070'), path('M96 120V109h8V120Z', '#fff0b0', 'opacity=".9"'),
    troop(R, 78, 92, 125, 5, '#121224'), troop(R, 108, 122, 125, 5, '#121224'),
    sparkles(R, 10, 10, 10, 190, 90, '#ffffff', 1.6), motes(R, 30, 0, 0, 200, 110, '#fff4d0'),
  ]);
}

/* ------------------------------------------------------------------ Detectives */

/** White Detective: an investigator in a long coat and a snap-brim hat stands in a sunlit cathedral hall and studies a torn letter through a magnifying glass, light from a tall rose window falling across the stone floor. */
export function ndetectivew() {
  const R = rng(52412);
  const b = hero(92, 122, 80, { build: 1.0, stance: 0.7, armL: [-0.5, 1.2, -1.9, 1.0], armR: [1.0, 0.9, 1.3, -0.2] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const L = lens([rx, ry], -150, 4, 4.6);
  const paper = `M${P(lx - 1, ly - 7)}L${P(lx + 8, ly - 8)}L${P(lx + 9, ly + 3)}L${P(lx + 6, ly + 2)}L${P(lx + 4, ly + 4)}L${P(lx, ly + 3)}Z`;
  const win = 'M152 18a18 18 0 0 1 36 0V96H152Z';
  return svg(defs([[0, '#6a5a70'], [0.45, '#c8a87a'], [0.8, '#f0dcb0'], [1, '#fff4dc']], '#fff4c8'), [
    rect('url(#sky)'),
    path('M-6 -2H40V112H-6ZM136 -2H206V112H136Z', '#8a6a50', 'opacity=".55"'), path('M40 -2Q100 30 136 -2Z', '#8a6a50', 'opacity=".45"'),
    path(win, '#fff2c0'), circ(170, 20, 12, '#ffd870', 'opacity=".8"'), stroke('M170 8v24M158 20h24M162 12l16 16M178 12l-16 16M170 40V96M160 40V96M180 40V96M152 60H188', 0.9, '#8a6a50'),
    path('M10 -2V112M26 -2V112', 'none', 'stroke="#6a4e3a" stroke-width="5" opacity=".5"'),
    beam(170, 30, 60, 140, 14, 34, '#fff6d0', 0.3), beam(170, 60, 120, 140, 8, 20, '#fff6d0', 0.2),
    ground(112, '#a8845a'), path('M-6 112H206V146H-6Z', '#7a5a38'), stroke('M-6 120H206M-6 130H206M20 112L0 146M60 112L50 146M100 112V146M140 112L150 146M180 112L200 146', 0.6, '#5a3e24', 'opacity=".6"'),
    path('M124 124h10l-2 3h-8ZM142 120l6 2-4 2Z', '#3a2414'),
    pool('hero', 92, 76, 50, '#fff0c0', 0.4),
    g('filter="url(#rim)"', [path(coat(b, 2.6, -0.2, 1), SIL), fig(b), path(collar(b), SIL), path(fedora(b, 1), SIL), path(face(b, 1), SIL), path(L.handle + L.ring, SIL)]),
    path(paper, '#f8f0dc'), stroke(`M${P(lx + 1, ly - 4)}h6M${P(lx + 1, ly - 2)}h6M${P(lx + 1, ly)}h4`, 0.4, '#8a6a50'),
    lensGlass(L, '#fff4c0', '#fffbe8'),
    motes(R, 30, 40, 0, 200, 112, '#fff8e0'),
  ]);
}

/** Blue Detective: a cloaked investigator in a long coat and hat raises a lantern over glowing footprints on the wet planks of a misty harbor dock at night, ships' masts and blue fog behind. */
export function ndetectiveu() {
  const R = rng(52413);
  const b = hero(96, 120, 76, { build: 1.0, stance: 1.0, armL: [-0.2, 0.9, 0.2, 2.2], armR: [0.9, -0.2, 1.8, -0.9] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const lamp = lantern([rx, ry], 1.1);
  const prints = [[134, 126], [146, 122], [158, 128], [170, 124], [184, 129]].map(([px, py], i) => `<ellipse cx="${px}" cy="${py}" rx="2.6" ry="1.1" fill="#8ae0ff" opacity="${0.9 - i * 0.12}"/>`).join('');
  const ship = 'M14 92V28h1.6V92ZM34 92V40h1.4V92ZM6 92H48L44 100H10Z' + 'M15 34h14v1.2H15ZM15 50h18v1.2H15Z';
  return svg(defs([[0, '#020818'], [0.5, '#0e2a4e'], [0.85, '#2a5a86'], [1, '#6a98c0']], '#b8e4ff'), [
    rect('url(#sky)'), moon(160, 24, 8, '#e0f0ff', 3), pool('mg', 160, 24, 44, '#a8d0ff', 0.4),
    path(ship, '#0e2440'), path('M170 96V48h1.4V96ZM158 96H194L190 102H162Z', '#0e2440'),
    path('M-6 100H206V146H-6Z', '#0a1e36'), stroke('M10 104q8 -2 16 0M60 106q8 -2 16 0M150 104q8 -2 16 0', 0.7, '#8ac0e8', 'opacity=".5"'),
    path('M-6 112H206V146H-6Z', '#1a2a3a'), stroke('M-6 118H206M-6 126H206M-6 136H206', 0.6, '#0a141e'), stroke('M30 112v34M80 112v34M130 112v34M180 112v34', 0.5, '#0a141e', 'opacity=".7"'),
    path('M186 112V92h4V112Z', '#0e1a28'),
    path(cloud(40, 110, 30) + cloud(160, 112, 34), '#6a98c0', 'opacity=".35" filter="url(#smoke)"'),
    prints, `<g filter="url(#glow)" opacity=".7">${prints}</g>`,
    pool('lamp', lamp.light[0], lamp.light[1], 50, '#ffd890', 0.55),
    g('filter="url(#rim)"', [path(coat(b, 2.6, -0.5, 1.2), SIL), fig(b), path(collar(b), SIL), path(fedora(b, 1), SIL), path(face(b, 1), SIL), path(lamp.frame, SIL)]),
    circ(lamp.light[0], lamp.light[1], 5, '#ffd070', 'opacity=".7" filter="url(#glow)"'), path(`M${P(lamp.light[0] - 2, lamp.light[1] - 3)}h4v6h-4Z`, '#fff0b0'),
    motes(R, 40, 0, 0, 200, 110, '#c8e8ff'),
  ]);
}

/** Multicolor Detective: an investigator in a coat and hat stands before a wall of pinned notes, maps and sketches joined by red string, holding a magnifying glass up to one clue, warm gold lamplight on one side and blue moonlight from a window on the other. */
export function ndetectivem() {
  const R = rng(52414);
  const b = hero(78, 124, 80, { build: 1.0, stance: 0.7, armL: [0.6, 1.3, 0.8, 2.5], armR: [1.0, 0.0, 2.3, -0.8] });
  const u = b.unit, [rx, ry] = b.hands.R;
  const L = lens([rx, ry], -40, 3.6, 4.4);
  const notes = [[110, 30, 16, 12], [134, 22, 14, 16], [156, 34, 18, 12], [116, 56, 14, 14], [140, 50, 16, 12], [164, 62, 14, 14], [128, 76, 18, 12], [152, 82, 14, 12]];
  const paper = notes.map(([x, y, w, h]) => `M${x} ${y}h${w}v${h}h${-w}Z`).join('');
  const pins = notes.map(([x, y, w]) => [x + w / 2, y + 2]);
  const string = 'M' + [0, 1, 4, 3, 6, 7, 5, 2, 1].map((i) => P(...pins[i])).join('L');
  return svg(defs([[0, '#1a1e3a'], [0.5, '#3a3a5a'], [0.85, '#7a6a6a'], [1, '#c0a080']], '#fff0d8', [lin('split', [[0, '#ffb040', 0.45], [0.5, '#ffb040', 0], [0.5, '#3a8ae0', 0], [1, '#3a8ae0', 0.45]], 1, 0)]), [
    rect('url(#sky)'), rect('url(#split)'),
    path('M100 14H190V100H100Z', '#4a3a30'), path(paper, '#e8dcc0'),
    stroke(notes.map(([x, y, w, h]) => `M${x + 2} ${y + 5}h${w - 4}M${x + 2} ${y + 8}h${w - 6}`).join(''), 0.4, '#6a5a4a'),
    path('M137 28l4 6 4 -4 3 6M160 38q4 -2 8 2t6 0', 'none', 'stroke="#6a5a4a" stroke-width=".5"'),
    stroke(string, 0.7, '#e03030'), ...pins.map(([x, y]) => circ(x, y, 1, '#ff4a3a')),
    path('M8 20h34v46H8Z', '#7ab8ff', 'opacity=".55"'), stroke('M25 20v46M8 43h34', 1.4, '#1a1e3a'), moon(25, 34, 5, '#eef6ff', 2),
    beam(25, 43, 60, 130, 14, 30, '#9ad0ff', 0.18),
    pool('lamp', 196, 112, 50, '#ffc060', 0.6), path('M188 124V104h3V124ZM182 104L190 96L198 104Z', '#1a1418'), circ(190, 106, 3, '#ffd080', 'filter="url(#soft)"'),
    ground(124, '#2a1e1e'), path('M-6 124H206V146H-6Z', '#1e1616'), stroke('M-6 132H206', 0.6, '#3a2a2a'),
    pool('hero', 80, 80, 46, '#ffe0b0', 0.3),
    g('filter="url(#rim)"', [path(coat(b, 2.6, 0, 1), SIL), fig(b), path(collar(b), SIL), path(fedora(b, 1), SIL), path(face(b, 1), SIL), path(L.handle + L.ring, SIL)]),
    lensGlass(L, '#ffe8b0', '#fff8e8'),
    motes(R, 20, 0, 0, 100, 120, '#c8e4ff'), motes(R, 20, 100, 0, 200, 120, '#ffd8a0'),
  ]);
}
