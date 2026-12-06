// Creature kinds, part 1: Humans and Warriors in every color, one clear rim-lit figure each.
import { svg, lin, blur, rect, path, g, circ, ridge, specks, smooth, rimFilter, rng, between, r1, sparkle, pine, oak, blobPath } from './kit.mjs';
import { taper } from './anatomy.mjs';
import { cloud } from './pairs1.mjs';
import { blade, fireGrad, flames } from './pairs2.mjs';
import { SIL, pool, fig, stroke, beam, rays, sparkles, bolt, zap } from './spellkit.mjs';
import { hero, shaft, cape, pauldrons, soldier } from './pw5.mjs';

const defs = (stops, rim, extra = []) => [lin('sky', stops), fireGrad(), rimFilter('rim', rim, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), ...extra];
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
const P = (x, y) => `${r1(x)} ${r1(y)}`;

/* ------------------------------------------------------------------ shared parts */

/** A nose and chin on the side of the head the figure faces (dir 1 right, -1 left). */
const face = (b, d = 1) => { const u = b.unit, [hx, hy] = b.head; return `M${P(hx + d * u * 0.28, hy - u * 0.3)}L${P(hx + d * u * 0.56, hy + u * 0.06)}L${P(hx + d * u * 0.34, hy + u * 0.14)}L${P(hx + d * u * 0.4, hy + u * 0.3)}L${P(hx + d * u * 0.22, hy + u * 0.5)}Z`; };
/** A full beard under the chin. */
const beard = (b, d = 1, k = 1) => { const u = b.unit, [hx, hy] = b.head; return smooth([[hx - d * u * 0.3, hy + u * 0.1], [hx + d * u * 0.42, hy + u * 0.2], [hx + d * u * 0.3, hy + u * (0.7 + 0.4 * k)], [hx + d * u * 0.05, hy + u * (1.0 + 0.5 * k), 0], [hx - d * u * 0.2, hy + u * 0.7]]); };
/** A small cowl hugging the head, open toward the face. */
const cowl = (b, d = 1) => { const u = b.unit, [hx, hy] = b.head; return smooth([[hx - d * u * 0.4, hy + u * 0.75], [hx - d * u * 0.9, hy - u * 0.05], [hx - d * u * 0.45, hy - u * 0.98], [hx + d * u * 0.4, hy - u * 0.78], [hx + d * u * 0.62, hy - u * 0.2], [hx + d * u * 0.2, hy + u * 0.05], [hx + d * u * 0.3, hy + u * 0.7]]); };
/** A kettle hat: a round cap with a wide brim. */
const kettle = (b) => { const u = b.unit, [hx, hy] = b.head; return `M${P(hx - u * 0.55, hy - u * 0.2)}Q${P(hx - u * 0.55, hy - u * 0.95)} ${P(hx, hy - u * 0.98)}Q${P(hx + u * 0.55, hy - u * 0.95)} ${P(hx + u * 0.55, hy - u * 0.2)}ZM${P(hx - u * 1.0, hy - u * 0.12)}Q${P(hx, hy - u * 0.42)} ${P(hx + u * 1.0, hy - u * 0.12)}L${P(hx + u * 0.85, hy + u * 0.02)}Q${P(hx, hy - u * 0.18)} ${P(hx - u * 0.85, hy + u * 0.02)}Z`; };
/** A wide-brimmed traveler's hat. */
const brimHat = (b, tilt = 0) => { const u = b.unit, [hx, hy] = b.head; return `M${P(hx - u * 0.5, hy - u * 0.35)}Q${P(hx - u * 0.45, hy - u * 1.15)} ${P(hx + u * 0.05, hy - u * 1.15)}Q${P(hx + u * 0.5, hy - u * 1.1)} ${P(hx + u * 0.52, hy - u * 0.35)}ZM${P(hx - u * 1.3, hy - u * 0.2 + tilt)}Q${P(hx, hy - u * 0.7)} ${P(hx + u * 1.3, hy - u * 0.2 - tilt)}Q${P(hx, hy - u * 0.25)} ${P(hx - u * 1.3, hy - u * 0.2 + tilt)}Z`; };
/** A round open-faced helm with a nose guard and a band. */
const capHelm = (b, d = 1) => { const u = b.unit, [hx, hy] = b.head; return `M${P(hx - u * 0.58, hy + u * 0.05)}V${r1(hy - u * 0.35)}Q${P(hx - u * 0.55, hy - u * 1.02)} ${P(hx, hy - u * 1.04)}Q${P(hx + u * 0.55, hy - u * 1.02)} ${P(hx + u * 0.58, hy - u * 0.35)}V${r1(hy + u * 0.05)}ZM${P(hx + d * u * 0.3, hy - u * 0.4)}l${r1(d * u * 0.26)} ${r1(u * 0.7)}l${r1(-d * u * 0.12)} 0Z`; };
/** A plume swept back from the crown of a helm. */
const plume = (b, d = 1) => { const u = b.unit, [hx, hy] = b.head; return smooth([[hx - d * u * 0.1, hy - u * 0.95], [hx - d * u * 0.4, hy - u * 1.6], [hx - d * u * 1.3, hy - u * 1.7], [hx - d * u * 2.2, hy - u * 1.1, 0], [hx - d * u * 1.2, hy - u * 1.15], [hx - d * u * 0.5, hy - u * 0.8]]); };
/** A round shield of radius r. */
const roundShield = (x, y, r) => blobPath(x, y, r);
/** A kite shield, point down. */
const kite = (x, y, w, h) => `M${P(x - w / 2, y - h * 0.4)}Q${P(x, y - h * 0.55)} ${P(x + w / 2, y - h * 0.4)}Q${P(x + w * 0.45, y + h * 0.1)} ${P(x, y + h * 0.6)}Q${P(x - w * 0.45, y + h * 0.1)} ${P(x - w / 2, y - h * 0.4)}Z`;
/** A coat or tunic skirt from the waist to the knees, swept toward dir. */
const skirt = (b, len = 1.8, sweep = 0, flare = 1) => { const u = b.unit, x = b.head[0], w = b.waistY - u * 0.1, k = b.hipY + u * len; return smooth([[x - u * 0.72, w], [x - u * (0.95 + 0.25 * flare) + sweep * u * 0.6, b.hipY + u * 0.6], [x - u * (1.05 + 0.5 * flare) + sweep * u * 1.5, k, 0], [x + sweep * u * 1.2, k + u * 0.15, 0], [x + u * (1.05 + 0.5 * flare) + sweep * u * 1.5, k, 0], [x + u * (0.95 + 0.25 * flare) + sweep * u * 0.6, b.hipY + u * 0.6], [x + u * 0.72, w]]); };
/** A small rooftop town on a line, for the horizon. */
const town = (x0, x1, y, R) => { let d = '', x = x0; while (x < x1) { const w = between(R, 7, 13), h = between(R, 7, 15); d += `M${P(x, y)}V${r1(y - h)}L${P(x + w / 2, y - h - w * 0.45)}L${P(x + w, y - h)}V${r1(y)}Z`; if (R() < 0.2) d += `M${P(x + w * 0.35, y - h)}V${r1(y - h - 12)}L${P(x + w * 0.5, y - h - 18)}L${P(x + w * 0.65, y - h - 12)}V${r1(y - h)}Z`; x += w + between(R, -1, 1.5); } return d; };
/** An axe head on the top of a haft. */
const axeHead = (top, c, s, size, d = 1) => { const nx = -s * d, ny = c * d, A = (t, o) => P(top[0] - c * t + nx * o, top[1] - s * t + ny * o); return `M${A(1, 0)}L${A(0, size * 1.1)}Q${A(-size * 0.55, size * 1.25)} ${A(-size * 0.95, size * 0.95)}Q${A(-size * 0.5, size * 0.6)} ${A(-size * 0.65, 0)}L${A(-size * 0.3, -size * 0.35)}L${A(0, 0)}Z`; };
/** Gold sparkles drifting in light. */
const motes = (R, n, x0, y0, x1, y1, c) => specks(R, n, x0, y0, x1, y1, c, 0.3, 1.1);
/** A jungle broad leaf at (x, y) pointing at angle a. */
const leaf = (x, y, L, a, w = 0.35) => { const c = Math.cos(a), s = Math.sin(a), nx = -s, ny = c, Q = (t, o) => P(x + c * L * t + nx * L * o, y + s * L * t + ny * L * o); return `M${Q(0, 0)}Q${Q(0.4, w)} ${Q(1, 0)}Q${Q(0.4, -w)} ${Q(0, 0)}Z`; };
/** A leafy tree with a branching trunk and ragged canopy. */
const tree = (R, x, y, h, fill) => { const t = h * 0.06; let d = `M${P(x - t, y)}L${P(x - t * 0.6, y - h * 0.5)}L${P(x - h * 0.2, y - h * 0.72)}L${P(x - h * 0.17, y - h * 0.75)}L${P(x, y - h * 0.58)}L${P(x + h * 0.16, y - h * 0.8)}L${P(x + h * 0.19, y - h * 0.77)}L${P(x + t * 0.6, y - h * 0.5)}L${P(x + t, y)}Z`; for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; d += blobPath(x + Math.cos(a) * h * 0.24, y - h * 0.78 + Math.sin(a) * h * 0.15, h * between(R, 0.1, 0.15)); } d += blobPath(x, y - h * 0.82, h * 0.18); return path(d, fill); };

/* ------------------------------------------------------------------ Humans */

/** White Human: a town guard in a kettle hat stands at the gate at dawn, spear planted beside him and a round sun-marked shield on his arm, banners hanging from the golden town walls behind. */
export function nhumanw() {
  const R = rng(51001);
  const b = hero(92, 126, 84, { build: 1.1, stance: 0.7, armL: [0.5, 1.2, 0.0, 2.2], armR: [0.7, 1.2, 1.3, 1.6] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const sp = shaft(b.hands.R, -90, 46, b.ground - ry), [tx, ty] = sp.top;
  const head = `M${P(tx - 2.4, ty + 3)}L${P(tx, ty - 8)}L${P(tx + 2.4, ty + 3)}Z`;
  const sx = lx + 2, sy = ly - 2, sr = u * 1.7;
  const wall = 'M-6 104V74h8v-4h5v4h6v-4h5v4h6v-4h5v4h6v-4h5v4h6V104ZM134 104V74h6v-4h5v4h6v-4h5v4h6v-4h5v4h6v-4h5v4h6v-4h5v4h8V104Z';
  const towers = 'M44 104V58h20V104ZM42 58L54 40L66 58ZM132 104V58h20V104ZM130 58L142 40L154 58Z';
  const gate = 'M64 104V70Q98 52 132 70V104Z';
  const banner = (x, y) => `M${P(x, y)}h7v18l-3.5 -4l-3.5 4Z`;
  return svg(defs([[0, '#3a4a7a'], [0.45, '#d89a60'], [0.75, '#ffd890'], [1, '#fff4d0']], '#fff2c8'), [
    rect('url(#sky)'), pool('sun', 98, 76, 110, '#fff0c0', 0.75), circ(98, 74, 16, '#fff6d8', 'filter="url(#soft)"'), rays(98, 74, 20, 140, 28, '#fff0c0', 1.2, 0.35),
    path(cloud(30, 30, 40) + cloud(170, 22, 46), '#f0c890', 'opacity=".6"'),
    path(wall + towers, '#8a5e48'), path(gate, '#6a4636'), path('M74 104V78Q98 66 122 78V104Z', '#ffe6b0', 'opacity=".75"'),
    path(banner(47, 62) + banner(56, 62) + banner(135, 62) + banner(144, 62), '#fff0c8', 'opacity=".9"'), path(`M${P(49.5, 66)}h2v6h-2ZM${P(137.5, 66)}h2v6h-2Z`, '#d8a040'),
    ground(104, '#a8724a'), path('M-6 112Q100 104 206 112V146H-6Z', '#7a4e34'), path('M70 104L58 146H138L126 104Z', '#c89060', 'opacity=".55"'),
    pool('hero', 92, 90, 50, '#fff0c0', 0.35),
    g('filter="url(#rim)"', [fig(b), path(skirt(b, 1.5, 0, 0.6), SIL), path(kettle(b), SIL), path(face(b, 1), SIL), stroke(sp.d, 2), path(head, SIL), path(roundShield(sx, sy, sr), SIL)]),
    circ(sx, sy, sr * 0.36, '#ffd070'), rays(sx, sy, sr * 0.45, sr * 0.78, 10, '#ffd070', 0.9, 0.95), circ(sx, sy, sr * 0.92, 'none', 'stroke="#d8a040" stroke-width=".8" opacity=".8"'),
    motes(R, 40, 0, 20, 200, 110, '#fff4d0'), sparkles(R, 6, 20, 10, 180, 60, '#ffffff', 1.6),
  ]);
}

/** Blue Human: a scholar in a long wind-blown coat stands on a sea cliff peering through a brass spyglass, a satchel of books at his hip, a lighthouse on the far headland under a bright blue sky. */
export function nhumanu() {
  const R = rng(51002);
  const b = hero(76, 112, 82, { build: 0.95, stance: 0.8, armL: [0.4, 1.3, 0.1, 2.3], armR: [1.2, 0.3, 0.75, -1.25] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R, [lx, ly] = b.hands.L;
  const e0 = [hx + u * 0.35, hy - u * 0.05], e1 = [hx + u * 3.4, hy - u * 0.5];
  const glass = taper([[...e0, u * 0.36], [e0[0] + (e1[0] - e0[0]) * 0.45, e0[1] + (e1[1] - e0[1]) * 0.45, u * 0.42], [...e1, u * 0.56]]);
  const coat = skirt(b, 2.6, -1.0, 1.2);
  const tails = taper([[hx - u * 0.3, b.shoulderY - u * 0.3, u * 0.4], [hx - u * 1.2, b.shoulderY - u * 0.2, u * 0.32], [hx - u * 2.0, b.shoulderY + u * 0.4, u * 0.22], [hx - u * 2.5, b.shoulderY + u * 0.3, u * 0.06]]);
  const satchel = `M${P(hx - u * 1.2, b.hipY - u * 0.2)}h${r1(u * 1.0)}v${r1(u * 1.1)}h${r1(-u * 1.0)}Z`;
  const cliff = 'M-6 112H118Q124 116 122 124L128 146H-6Z';
  const light = 'M170 96V70h5V96ZM168 70h9l-4.5 -6ZM166 96h13l-2 4h-9Z';
  return svg(defs([[0, '#0a2a5a'], [0.5, '#2f7ac0'], [0.8, '#8ac8ea'], [1, '#d8f0ff']], '#d8f2ff'), [
    rect('url(#sky)'), pool('sun', 150, 30, 70, '#f4fbff', 0.6), circ(150, 30, 9, '#ffffff', 'filter="url(#soft)"'),
    path(cloud(40, 22, 44) + cloud(118, 40, 30) + cloud(186, 52, 30), '#d8ecff', 'opacity=".55"'),
    path('M120 100Q160 96 206 98V146H120Z', '#1a5a96'), path('M150 100L160 94H190L206 98V102H150Z', '#123e6a'), path(light, '#123e6a'),
    beam(172, 66, 206, 58, 1, 8, '#fff4c0', 0.5), beam(172, 66, 130, 56, 1, 8, '#fff4c0', 0.4), circ(172.5, 66, 2.6, '#fff8d8', 'filter="url(#soft)"'),
    path('M-6 104Q60 98 206 102V146H-6Z', '#2a6aa8'), stroke('M130 112q10 -3 20 0M156 122q12 -3 24 0M136 132q14 -3 28 0', 1, '#d8f0ff', 'opacity=".7"'),
    path('M118 130Q140 120 160 128Q180 122 206 128V146H118Z', '#e8f6ff', 'opacity=".35"'),
    path(cliff, '#1c3a5a'), path('M-6 112H118Q100 116 70 114Q30 118 -6 116Z', '#3a6a8a'),
    g('filter="url(#rim)"', [path(tails, SIL), path(coat, SIL), fig(b), path(face(b, 1), SIL), path(glass, SIL), path(satchel, SIL), path(`M${P(lx - u * 0.5, ly - u * 0.45)}l${r1(u * 1.0)} ${r1(-u * 0.2)}l${r1(u * 0.12)} ${r1(u * 0.75)}l${r1(-u * 1.0)} ${r1(u * 0.2)}Z`, SIL), stroke(`M${P(hx - u * 0.7, b.shoulderY)}L${P(hx - u * 0.6, b.hipY - u * 0.2)}`, 0.8)]),
    circ(e1[0] + u * 0.1, e1[1], 1.2, '#fff8d8', 'filter="url(#soft)"'),
    path('M40 40l3 -2l3 2M58 30l2.4 -1.6l2.4 1.6M140 66l2.4 -1.6l2.4 1.6', 'none', 'stroke="#102040" stroke-width=".8"'),
    motes(R, 30, 110, 90, 200, 140, '#e8f8ff'), sparkles(R, 5, 120, 96, 196, 130, '#ffffff', 1.4),
  ]);
}

/** Black Human: a hooded cutthroat crouches low in a moonlit alley with a long knife drawn, her cloak trailing, purple lamplight leaking from shuttered windows on either side. */
export function nhumanb() {
  const R = rng(51003);
  const b = hero(98, 128, 76, { build: 0.95, stance: 1.7, armL: [1.1, 0.4, 1.9, -0.4], armR: [1.0, 1.0, 2.1, 0.9] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R, [lx, ly] = b.hands.L;
  const knife = blade(rx + 1, ry, -18, 18, 2.6);
  const cloak = smooth([[hx - u * 0.6, b.shoulderY - u * 0.1], [hx - u * 1.6, b.shoulderY + u * 1.2], [hx - u * 3.6, b.hipY + u * 0.6], [hx - u * 4.2, b.hipY + u * 1.6, 0], [hx - u * 3.2, b.hipY + u * 1.3], [hx - u * 2.6, b.hipY + u * 2.0, 0], [hx - u * 1.8, b.hipY + u * 1.4], [hx - u * 1.0, b.hipY + u * 1.6, 0], [hx - u * 0.4, b.hipY], [hx + u * 0.6, b.shoulderY]]);
  const wallL = 'M-6 -4H52V122L-6 130Z', wallR = 'M148 -4H206V130L148 122Z';
  const win = (x, y) => `M${P(x, y)}h9v13h-9Z`;
  return svg(defs([[0, '#0c0618'], [0.55, '#3a1a5a'], [1, '#7a4a9a']], '#e0c8ff'), [
    rect('url(#sky)'), pool('moon', 100, 30, 60, '#e8dcff', 0.55), circ(100, 30, 13, '#f2ecff'), circ(104, 27, 11, '#d8c8f4', 'opacity=".35"'),
    path('M52 96V40h14V30h10V96ZM120 96V36h10V26h18V96Z', '#24123a'), path(win(124, 42) + win(56, 50), '#c890ff', 'opacity=".5"'),
    path(wallL, '#1a0e28'), path(wallR, '#1a0e28'), path(win(16, 30) + win(16, 62) + win(168, 40), '#b878ff', 'opacity=".8"'), pool('w1', 20, 68, 22, '#a060ff', 0.4), pool('w2', 172, 46, 22, '#a060ff', 0.4),
    stroke('M20 36v13M164 46v13', 0.6, '#1a0e28'), path('M150 70h12v2h-12ZM160 72v6', '#0e0818'), circ(160, 82, 3, '#ffd0ff', 'filter="url(#soft)"'), pool('lamp', 160, 82, 18, '#e0a0ff', 0.6),
    path('M52 122L66 96H134L148 122L206 130V146H-6V130Z', '#2a1a3e'), stroke('M40 132h30M80 128h40M130 134h40M60 140h30', 0.6, '#6a4a8a', 'opacity=".6"'),
    path('M30 128q40 -8 70 -2q40 -4 80 4V146H30Z', '#c8b0ff', 'opacity=".12" filter="url(#smoke)"'),
    pool('fig', 98, 96, 44, '#a070e0', 0.3),
    g('filter="url(#rim)"', [path(cloak, SIL), fig(b), path(smooth([[hx - u * 0.9, b.shoulderY + u * 0.3], [hx - u * 1.0, hy], [hx - u * 0.7, hy - u * 0.9], [hx - u * 1.5, hy - u * 1.3, 0], [hx + u * 0.3, hy - u * 0.95], [hx + u * 0.75, hy - u * 0.1], [hx + u * 0.55, hy + u * 0.35, 0], [hx + u * 0.25, hy + u * 0.25], [hx + u * 0.35, b.shoulderY + u * 0.3]]), SIL), path(knife, SIL)]),
    stroke(`M${P(rx + 5, ry - 1.4)}L${P(rx + 17, ry - 5.3)}`, 0.7, '#f4ecff'), circ(hx + u * 0.35, hy - u * 0.05, 0.6, '#e8c8ff'),
    motes(R, 30, 50, 10, 150, 120, '#d8c0ff'),
  ]);
}

/** Red Human: a burly bearded blacksmith in a leather apron swings his hammer high over a glowing bar on the anvil, the forge mouth roaring with fire and sparks behind him. */
export function nhumanr() {
  const R = rng(51004);
  const b = hero(112, 126, 82, { build: 1.35, stance: 0.9, armL: [0.9, -0.9, 0.3, -2.3], armR: [-0.3, 1.2, -1.4, 2.0] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const hm = shaft(b.hands.L, -130, 15, 3), [mx, my] = hm.top;
  const hhead = taper([[mx - hm.s * 5, my + hm.c * 5, 5.2], [mx + hm.s * 5, my - hm.c * 5, 5.2]]);
  const anvil = 'M48 108h38q-2 5 -10 6l-2 4h-14l-2 -4q-12 0 -16 -4Q44 108 48 108ZM62 118h10v8h-10ZM56 126h22v2h-22Z';
  const tongs = `M${P(rx, ry)}L${P(74, 106.5)}M${P(rx + 0.6, ry + 1.6)}L${P(74, 107.5)}`;
  const apron = `M${P(hx - u * 0.6, b.shoulderY + u * 0.5)}H${r1(hx + u * 0.6)}L${P(hx + u * 0.9, b.hipY + u * 1.8)}H${r1(hx - u * 0.9)}Z`;
  const forge = 'M130 -4H206V110H130Z', mouth = 'M150 92V70Q168 56 186 70V92Z';
  return svg(defs([[0, '#1a0806'], [0.55, '#5a1a0c'], [1, '#c0501a']], '#ffd8a0'), [
    rect('url(#sky)'), pool('back', 168, 80, 110, '#ff6a20', 0.55),
    path(forge, '#2a120a'), path('M130 40h76M130 60h76M150 20v20M180 40v20M140 60v10M196 0v20', 'none', 'stroke="#140806" stroke-width=".8"'),
    path(mouth, '#ffb040'), pool('fm', 168, 82, 30, '#ffd070', 0.95), path(flames(R, 7, 154, 182, 92, 10, 20, 4, 7), 'url(#fire)'),
    path('M10 30h30v40h-30ZM14 40h22M14 50h22', 'none', 'stroke="#3a1a10" stroke-width="1.2"'), stroke('M18 30v-6M26 30v-8M34 30v-5', 1.2, '#3a1a10'),
    ground(126, '#2a120a'), path('M-6 126H206V146H-6Z', '#1e0c06'),
    pool('glowbar', 76, 106, 30, '#ff8a20', 0.85),
    g('filter="url(#rim)"', [path(anvil, SIL), fig(b), path(apron, SIL), path(beard(b, -1, 0.8), SIL), path(face(b, -1), SIL), stroke(hm.d, 2.4), path(hhead, SIL), stroke(tongs, 1)]),
    stroke('M66 106.6h14', 2.4, '#ffd070', 'filter="url(#soft)"'), stroke('M66 106.6h14', 1.4, '#fff4c0'),
    path(Array.from({ length: 16 }, () => { const a = between(R, -2.9, -0.2), L = between(R, 6, 22), x0 = 76 + Math.cos(a) * 3, y0 = 105 + Math.sin(a) * 3; return `M${P(x0, y0)}L${P(x0 + Math.cos(a) * L, y0 + Math.sin(a) * L)}`; }).join(''), 'none', 'stroke="#ffd070" stroke-width=".7" stroke-linecap="round"'),
    specks(R, 40, 40, 20, 200, 120, '#ffb060', 0.3, 1.1),
  ]);
}

/** Green Human: a hooded forest hunter draws a longbow to his cheek beneath tall trees, a quiver of arrows on his back and shafts of golden light falling through the leaves. */
export function nhumang() {
  const R = rng(51005);
  const b = hero(86, 126, 82, { build: 1.0, stance: 1.2, armL: [1.0, -0.4, -1.1, -1.0], armR: [1.4, -0.3, 2.8, -0.5] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const bx = rx + 0.5, top = [bx - 7, ry - u * 3.0], bot = [bx - 7, ry + u * 3.0];
  const bow = taper([[...top, 0.6], [bx + 1, ry - u * 1.6, 1.8], [bx + 1.5, ry, 2.2], [bx + 1, ry + u * 1.6, 1.8], [...bot, 0.6]]);
  const string = `M${P(...top)}L${P(lx, ly)}L${P(...bot)}`;
  const arrow = `M${P(lx - 3, ly)}L${P(bx + 10, ry - 0.3)}`;
  const tip = `M${P(bx + 9, ry - 2.2)}L${P(bx + 14, ry - 0.3)}L${P(bx + 9, ry + 1.6)}Z`;
  const quiver = taper([[hx - u * 0.9, b.hipY - u * 0.3, u * 0.7], [hx - u * 1.4, b.shoulderY - u * 0.8, u * 0.8]]) + [0, 1, 2].map((i) => `M${P(hx - u * (1.2 + i * 0.25), b.shoulderY - u * 0.8)}l${r1(-u * 0.4)} ${r1(-u * 0.8)}l${r1(u * 0.3)} ${r1(u * 0.1)}Z`).join('');
  const hood = cowl(b, 1);
  return svg(defs([[0, '#0a1a0c'], [0.5, '#2a5a24'], [0.85, '#a8b850'], [1, '#e8e09a']], '#f0f4b0'), [
    rect('url(#sky)'), pool('sun', 140, 30, 90, '#fff4b0', 0.6),
    beam(150, -10, 120, 130, 4, 18, '#fff0a0', 0.25), beam(176, -10, 160, 130, 3, 12, '#fff0a0', 0.2), beam(110, -10, 70, 130, 3, 14, '#fff0a0', 0.18),
    tree(R, 30, 100, 70, '#24481c'), tree(R, 176, 98, 78, '#24481c'), pine(140, 100, 50, '#2e5a22'), pine(56, 100, 44, '#2e5a22'),
    ridge(R, 100, 2, 6, '#1e3e16'), ground(116, '#183212'), path('M-6 120Q60 114 120 118T206 116V146H-6Z', '#10260c'),
    path(leaf(4, 124, 22, -1.0) + leaf(10, 128, 20, -0.4) + leaf(196, 124, 22, -2.2) + leaf(190, 128, 18, -2.8), '#0c1e08'),
    g('filter="url(#rim)"', [path(quiver, SIL), fig(b), path(skirt(b, 1.2, 0, 0.5), SIL), path(hood, SIL), path(bow, SIL), stroke(arrow, 0.9), path(tip, SIL)]),
    stroke(string, 0.5, '#f8f4c0', 'opacity=".9"'),
    motes(R, 40, 0, 10, 200, 120, '#fff8b0'), sparkles(R, 6, 100, 10, 196, 80, '#ffffff', 1.5),
  ]);
}

/** Multicolor Human: a traveler in a wide hat walks a long road with a staff and a pack, golden sunrise fields on one side of the road and a blue moonlit sea on the other. */
export function nhumanm() {
  const R = rng(51006);
  const b = hero(100, 124, 78, { build: 1.0, stance: 1.0, armL: [0.6, 1.1, 1.3, 1.6], armR: [0.6, 0.9, 1.4, 1.0] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const st = shaft(b.hands.R, -86, 16, b.ground - ry);
  const pack = smooth([[hx - u * 0.9, b.shoulderY], [hx - u * 1.9, b.shoulderY + u * 0.2], [hx - u * 2.0, b.waistY, 0], [hx - u * 1.0, b.waistY + u * 0.2]]) + `M${P(hx - u * 1.9, b.shoulderY - u * 0.5)}h${r1(u * 0.9)}v${r1(u * 0.5)}h${r1(-u * 0.9)}Z`;
  const cloak = skirt(b, 1.6, -0.5, 0.9);
  return svg([lin('sky', [[0, '#ffc860'], [0.45, '#f0a868'], [0.55, '#5a7ac8'], [1, '#14285a']], 1, 0), fireGrad(), rimFilter('rim', '#fff4e0', 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4)], [
    rect('url(#sky)'), path('M-6 -4H206V40H-6Z', '#0a0a20', 'opacity=".25"'),
    pool('sun', 26, 74, 70, '#fff0b0', 0.85), circ(26, 74, 12, '#fff8d8'), rays(26, 74, 16, 80, 20, '#fff0c0', 1, 0.35),
    pool('moon', 172, 30, 40, '#d8e8ff', 0.6), circ(172, 30, 8, '#eef4ff'), sparkles(R, 10, 120, 6, 200, 60, '#ffffff', 1.4),
    path('M-6 80Q30 74 70 80L96 82V146H-6Z', '#c89040'), path('M96 82L120 78Q160 72 206 78V146H96Z', '#1c3a78'),
    path('M110 84Q150 80 206 84V146H120Z', '#2a58a8'), stroke('M132 96q12 -3 24 0M160 108q14 -3 28 0M148 124q16 -3 32 0', 1, '#d8e8ff', 'opacity=".7"'), path('M150 98l4 -4l4 4h-2v3h-4v-3Z', '#14285a'),
    path('M-6 92Q40 86 80 92L90 146H-6Z', '#a8702c'), path(Array.from({ length: 26 }, () => { const x = between(R, -4, 80), y = between(R, 92, 138); return `M${P(x, y)}q1 -5 0 -${r1(between(R, 5, 9))}`; }).join(''), 'none', 'stroke="#ffd890" stroke-width=".7" opacity=".8"'),
    path('M96 82L104 82L150 146H64Z', '#d8b890'), path('M96 82L104 82L150 146H64Z', 'url(#sky)', 'opacity=".35"'), stroke('M100 84L104 146', 0.6, '#ffffff', 'opacity=".4" stroke-dasharray="3 4"'),
    oak(R, 40, 92, 30, '#5a3a1a'), pine(176, 80, 16, '#0e1e40'),
    g('filter="url(#rim)"', [path(pack, SIL), path(cloak, SIL), fig(b), path(brimHat(b, 0.15), SIL), path(face(b, 1), SIL), stroke(st.d, 1.8)]),
    motes(R, 25, 0, 50, 96, 130, '#fff0c0'), motes(R, 25, 104, 40, 200, 130, '#d8e8ff'),
  ]);
}

/* ------------------------------------------------------------------ Warriors */

/** White Warrior: a plumed swordsman in mail and tabard lifts a great two-handed sword high over his shoulder, ready to strike, beneath golden war banners on a sunlit plain. */
export function nwarriorw() {
  const R = rng(51101);
  const b = hero(100, 126, 86, { build: 1.2, stance: 1.3, armL: [-0.7, 0.2, -2.3, -1.2], armR: [0.9, -0.3, -0.05, -1.5] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const gp = [(lx + rx) / 2, (ly + ry) / 2];
  const ang = -62, sw = shaft(gp, ang, 4, 5), a = (ang * Math.PI) / 180;
  const bl = blade(gp[0] + Math.cos(a) * 4, gp[1] + Math.sin(a) * 4, ang, 44, 3.6);
  const cross = `M${P(gp[0] + Math.cos(a) * 4 - Math.sin(a) * 6, gp[1] + Math.sin(a) * 4 + Math.cos(a) * 6)}L${P(gp[0] + Math.cos(a) * 4 + Math.sin(a) * 6, gp[1] + Math.sin(a) * 4 - Math.cos(a) * 6)}`;
  const tabard = `M${P(hx - u * 0.6, b.shoulderY + u * 0.3)}H${r1(hx + u * 0.6)}L${P(hx + u * 0.7, b.hipY + u * 1.7)}L${P(hx, b.hipY + u * 2.1)}L${P(hx - u * 0.7, b.hipY + u * 1.7)}Z`;
  const bnr = (x, y, h) => `M${P(x, y + h + 18)}V${r1(y - 4)}M${P(x, y)}h10v${r1(h)}l-5 -4l-5 4Z`;
  return svg(defs([[0, '#5a6a9a'], [0.45, '#e8c080'], [0.8, '#fff0c0'], [1, '#fff8e8']], '#fff4d0'), [
    rect('url(#sky)'), pool('sun', 100, 50, 120, '#fffbe0', 0.8), rays(100, 50, 18, 160, 32, '#fff4c8', 1.4, 0.35),
    path(cloud(24, 28, 40) + cloud(180, 36, 40), '#fff4e0', 'opacity=".6"'),
    path('M-6 100Q50 92 100 98T206 96V146H-6Z', '#c8a068'), ground(112, '#a07a48'), path('M-6 120Q100 112 206 120V146H-6Z', '#7a5632'),
    stroke(bnr(20, 66, 20) + bnr(44, 72, 16) + bnr(156, 70, 18) + bnr(180, 64, 22), 1, '#5a3e22'),
    path(`M20 66h10v20l-5 -4l-5 4ZM44 72h10v16l-5 -4l-5 4ZM156 70h10v18l-5 -4l-5 4ZM180 64h10v22l-5 -4l-5 4Z`, '#fff4d8'), path('M23 72h4v8h-4ZM159 76h4v8h-4Z', '#d8a040'),
    pool('hero', 100, 80, 50, '#fff4d0', 0.4), pool('bl', gp[0] + 12, gp[1] - 22, 30, '#fff8d8', 0.6),
    g('filter="url(#rim)"', [path(cape(b, -1, 1.0, 0.2), SIL), fig(b), path(tabard, SIL), path(pauldrons(b, 0.6), SIL), path(plume(b, 1), SIL), path(capHelm(b, 1), SIL), stroke(sw.d, 2.4), stroke(cross, 2)]),
    path(bl, '#fff4c8', 'filter="url(#glow)" opacity=".8"'), path(bl, '#fffbea'), stroke(`M${P(gp[0] + Math.cos(a) * 6, gp[1] + Math.sin(a) * 6)}L${P(gp[0] + Math.cos(a) * 44, gp[1] + Math.sin(a) * 44)}`, 0.5, '#d8b060'),
    path(`M${P(hx - u * 0.35, b.shoulderY + u * 1.0)}h${r1(u * 0.7)}M${P(hx, b.shoulderY + u * 0.6)}v${r1(u * 1.4)}`, 'none', 'stroke="#ffd070" stroke-width="1"'),
    motes(R, 40, 0, 10, 200, 110, '#fff8d8'), sparkles(R, 7, 20, 10, 180, 70, '#ffffff', 1.6),
  ]);
}

/** Blue Warrior: a fin-helmed sea warrior lunges across wave-battered rocks, thrusting a long trident forward behind a round shield as lightning splits the storm over the sea. */
export function nwarrioru() {
  const R = rng(51102);
  const b = hero(84, 120, 80, { build: 1.15, stance: 1.8, armL: [0.9, 0.5, 0.6, 1.4], armR: [1.2, 0.2, 2.5, 0.1] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const td = shaft(b.hands.R, -8, 42, 26), [tx, ty] = td.top, c = td.c, s = td.s;
  const T = (t, o) => P(tx + c * t - s * o, ty + s * t + c * o);
  const prongs = `M${T(-4, -5)}L${T(-4, 5)}L${T(-3, 5)}L${T(-3, -5)}Z` + [-5, 0, 5].map((o) => `M${T(-4, o - 0.8)}L${T(o ? 7 : 10, o)}L${T(-4, o + 0.8)}Z`).join('');
  const fin = smooth([[hx - u * 0.4, hy - u * 0.9], [hx - u * 0.2, hy - u * 1.7], [hx - u * 1.6, hy - u * 1.4, 0], [hx - u * 0.9, hy - u * 0.6]]);
  const sx = lx + 1, sy = ly - 3;
  return svg(defs([[0, '#04101e'], [0.5, '#164a7a'], [1, '#4a9ac8']], '#bfeaff'), [
    rect('url(#sky)'), path(cloud(40, 18, 60) + cloud(150, 12, 66) + cloud(100, 30, 40), '#0a2038', 'opacity=".85"'),
    pool('flash', 160, 40, 60, '#bfe8ff', 0.6), zap(bolt(156, 14, 172, 86, 51102, 7, 8), 1.6, '#8ad0ff', '#f4fbff'),
    path('M-6 90Q40 82 80 88T150 84Q180 80 206 86V146H-6Z', '#103a66'), stroke('M10 96q14 -4 28 0M110 94q14 -4 28 0M160 100q14 -4 28 0', 1, '#bfe8ff', 'opacity=".6"'),
    path('M120 120Q140 70 176 76Q200 80 206 96V146H120Z', '#1a5a8a'), path('M136 102Q150 76 176 78Q160 86 150 102Z', '#d8f4ff', 'opacity=".7"'),
    path('M-6 120Q20 108 50 112L70 106Q100 108 120 116L140 124V146H-6Z', '#0e2236'), path('M-6 122Q40 116 80 120Q120 116 146 128', 'none', 'stroke="#5a9ac8" stroke-width="1" opacity=".5"'),
    path('M96 146Q130 122 176 126Q196 118 206 124V146Z', '#e8f8ff', 'opacity=".35"'),
    pool('hero', 90, 86, 48, '#8ad0ff', 0.35),
    g('filter="url(#rim)"', [path(cape(b, -1, 1.3, 0.5), SIL), fig(b), path(pauldrons(b, 0.5), SIL), path(fin, SIL), path(capHelm(b, 1), SIL), stroke(td.d, 2), path(prongs, SIL), path(roundShield(sx, sy, u * 1.6), SIL)]),
    circ(sx, sy, u * 1.15, 'none', 'stroke="#8ad0ff" stroke-width=".8" opacity=".9"'), path(`M${P(sx - 3, sy + 1)}q3 -4 6 0q-3 3 -6 0Z`, '#bfeaff'),
    path(Array.from({ length: 40 }, () => { const x = between(R, -10, 200), y = between(R, -4, 120); return `M${P(x, y)}l-3 9`; }).join(''), 'none', 'stroke="#bfe0ff" stroke-width=".4" opacity=".45"'),
    motes(R, 30, 100, 90, 200, 140, '#e8f8ff'),
  ]);
}

/** Black Warrior: a horned-helmed death knight in spiked armor and a tattered cloak raises a cruel great axe among crooked graves and dead trees under a violet moon. */
export function nwarriorb() {
  const R = rng(51103);
  const b = hero(96, 126, 84, { build: 1.25, stance: 1.0, armL: [0.9, 1.0, 1.6, 2.0], armR: [1.0, -0.6, 0.9, -1.8] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const ax = shaft(b.hands.R, -100, 22, 26), [tx, ty] = ax.top;
  const head = axeHead(ax.top, ax.c, ax.s, 9, 1) + axeHead(ax.top, ax.c, ax.s, 6, -1) + `M${P(tx - 1, ty)}L${P(tx + ax.c * 6, ty + ax.s * 6)}L${P(tx + 1, ty)}Z`;
  const helm = capHelm(b, 1) + [-1, 1].map((d) => `M${P(hx + d * u * 0.5, hy - u * 0.55)}C${P(hx + d * u * 1.2, hy - u * 0.7)} ${P(hx + d * u * 1.5, hy - u * 1.3)} ${P(hx + d * u * 1.3, hy - u * 1.9)}C${P(hx + d * u * 1.1, hy - u * 1.3)} ${P(hx + d * u * 0.8, hy - u * 1.0)} ${P(hx + d * u * 0.4, hy - u * 0.85)}Z`).join('');
  const spikes = [-1, 1].map((d) => [0, 1, 2].map((i) => `M${P(hx + d * u * (1.0 + i * 0.35), b.shoulderY - u * 0.1 + i * u * 0.12)}l${r1(d * u * 0.25)} ${r1(-u * 0.75)}l${r1(d * u * 0.2)} ${r1(u * 0.8)}Z`).join('')).join('');
  const rag = smooth([[hx - u * 0.9, b.shoulderY], [hx - u * 2.2, b.hipY], [hx - u * 2.8, b.ground - u * 0.4, 0], [hx - u * 2.0, b.ground - u * 0.9], [hx - u * 1.6, b.ground - u * 0.2, 0], [hx - u * 1.1, b.ground - u * 1.2], [hx - u * 0.4, b.waistY]]);
  const grave = (x, y, w, h, t) => `<path d="M${P(x - w / 2, y)}V${r1(y - h + w / 2)}A${r1(w / 2)} ${r1(w / 2)} 0 0 1 ${P(x + w / 2, y - h + w / 2)}V${r1(y)}Z" fill="#1c1030" transform="rotate(${t} ${r1(x)} ${r1(y)})"/>`;
  const cross = (x, y, h, t) => `<path d="M${P(x - 1, y)}v${r1(-h)}h2v${r1(h)}ZM${P(x - h * 0.3, y - h * 0.72)}h${r1(h * 0.6)}v2h${r1(-h * 0.6)}Z" fill="#1c1030" transform="rotate(${t} ${r1(x)} ${r1(y)})"/>`;
  const deadTree = (x, y, h, d) => taper([[x, y, 4], [x + d * 2, y - h * 0.5, 2.6], [x - d * 4, y - h, 0.6]]) + taper([[x + d * 1.5, y - h * 0.45, 2], [x + d * h * 0.35, y - h * 0.8, 0.5]]) + taper([[x + d * 0.5, y - h * 0.7, 1.4], [x - d * h * 0.3, y - h * 0.85, 0.4]]);
  return svg(defs([[0, '#0a0414'], [0.5, '#341650'], [0.85, '#6a3a8a'], [1, '#9a6ab8']], '#dcc0ff'), [
    rect('url(#sky)'), pool('moon', 150, 34, 60, '#e4d4ff', 0.6), circ(150, 34, 16, '#efe6ff'),
    path(cloud(60, 26, 40) + cloud(180, 60, 30), '#1a0c2a', 'opacity=".7"'),
    path(deadTree(22, 112, 60, 1) + deadTree(182, 112, 48, -1), '#140a22'),
    ridge(R, 104, 3, 5, '#24123a'), ground(112, '#1c0e2c'),
    grave(40, 114, 10, 16, -8), cross(60, 112, 14, 6), grave(140, 114, 11, 17, 7), cross(160, 116, 16, -10), grave(170, 120, 9, 13, -4),
    path('M-6 120q60 -10 110 -2q60 -6 102 4V146H-6Z', '#cdb4ff', 'opacity=".18" filter="url(#smoke)"'), path('M-6 126H206V146H-6Z', '#120822'),
    pool('hero', 96, 84, 46, '#9a60e0', 0.4), pool('ax', tx, ty, 20, '#c090ff', 0.6),
    g('filter="url(#rim)"', [path(rag, SIL), fig(b), path(pauldrons(b, 0.7), SIL), path(spikes, SIL), path(helm, SIL), stroke(ax.d, 2.4), path(head, SIL)]),
    circ(hx + u * 0.28, hy - u * 0.12, 0.7, '#e8b0ff', 'filter="url(#soft)"'), circ(hx + u * 0.28, hy - u * 0.12, 0.45, '#ffffff'),
    path(`M${P(lx, ly)}q-4 6 -2 12q-5 -4 -3 -10Z`, '#b070ff', 'opacity=".6" filter="url(#soft)"'),
    motes(R, 40, 0, 40, 200, 130, '#c8a8ff'),
  ]);
}

/** Red Warrior: a wild-haired bearded berserker roars with a hand axe raised in each fist, legs braced wide before an erupting volcano and rivers of lava. */
export function nwarriorr() {
  const R = rng(51104);
  const b = hero(100, 126, 82, { build: 1.35, stance: 1.6, armL: [1.3, -0.4, 1.5, -1.9], armR: [1.3, -0.4, 1.6, -1.8] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const aL = shaft(b.hands.L, -112, 13, 4), aR = shaft(b.hands.R, -68, 13, 4);
  const heads = axeHead(aL.top, aL.c, aL.s, 8, -1) + axeHead(aR.top, aR.c, aR.s, 8, 1);
  const hair = smooth([[hx - u * 0.6, hy - u * 0.1], [hx - u * 0.55, hy - u * 0.85], [hx, hy - u * 1.1], [hx + u * 0.55, hy - u * 0.85], [hx + u * 0.6, hy - u * 0.1], [hx + u * 1.1, hy + u * 0.6], [hx + u * 1.3, hy + u * 1.4, 0], [hx + u * 0.8, hy + u * 1.0], [hx + u * 0.9, hy + u * 1.5, 0], [hx + u * 0.4, hy + u * 0.8], [hx - u * 0.4, hy + u * 0.8], [hx - u * 0.9, hy + u * 1.5, 0], [hx - u * 0.8, hy + u * 1.0], [hx - u * 1.3, hy + u * 1.4, 0], [hx - u * 1.1, hy + u * 0.6]]);
  const beardF = smooth([[hx - u * 0.45, hy + u * 0.1], [hx + u * 0.45, hy + u * 0.1], [hx + u * 0.35, hy + u * 0.9], [hx, hy + u * 1.5, 0], [hx - u * 0.35, hy + u * 0.9]]);
  const kilt = skirt(b, 1.3, 0, 0.8) + `M${P(hx - u * 0.8, b.waistY)}h${r1(u * 1.6)}v${r1(u * 0.35)}h${r1(-u * 1.6)}Z`;
  return svg(defs([[0, '#1a0404'], [0.45, '#7a1a0a'], [0.8, '#e0602a'], [1, '#ffb060']], '#ffcf90'), [
    rect('url(#sky)'), path(cloud(40, 20, 50) + cloud(160, 14, 60), '#3a0c08', 'opacity=".8"'),
    path('M40 100L84 50H118L160 100Z', '#3a120a'), pool('crater', 101, 50, 40, '#ffb040', 0.9), path(flames(R, 7, 88, 114, 54, 14, 30, 4, 8), 'url(#fire)'),
    path('M96 52Q90 72 84 100H90Q96 76 104 54Z', '#ff8a2a', 'opacity=".9"'), path('M108 54Q116 78 132 100H126Q112 80 106 56Z', '#ff6a1a', 'opacity=".8"'),
    path('M90 40Q70 10 80 -4H130Q138 12 112 40Z', '#2a0a06', 'opacity=".6" filter="url(#smoke)"'),
    ridge(R, 104, 3, 6, '#2a0c06'), ground(114, '#1e0806'), path('M-6 122Q40 116 70 124T140 120Q180 116 206 124V146H-6Z', '#140604'),
    path('M-6 118Q30 112 60 120Q40 124 -6 122Z', '#ff7020', 'opacity=".85"'), path('M150 120Q180 114 206 116V120Q180 120 150 120Z', '#ff7020', 'opacity=".85"'), pool('lava', 20, 120, 30, '#ff6020', 0.5), pool('lava2', 186, 118, 30, '#ff6020', 0.5),
    pool('hero', 100, 84, 50, '#ff8030', 0.4),
    g('filter="url(#rim)"', [fig(b), path(kilt, SIL), path(hair, SIL), path(beardF, SIL), stroke(aL.d, 2), stroke(aR.d, 2), path(heads, SIL), path(pauldrons(b, 0.4), SIL)]),
    path(`M${P(hx - u * 0.2, hy + u * 0.25)}h${r1(u * 0.4)}l${r1(-u * 0.2)} ${r1(u * 0.3)}Z`, '#ff9040'),
    specks(R, 60, 0, 10, 200, 120, '#ffb060', 0.3, 1.2), sparkles(R, 5, 30, 20, 170, 80, '#fff0c0', 1.4),
  ]);
}

/** Green Warrior: a lean jungle warrior in a leaf kilt crouches on a mossy rise with a long spear drawn back to throw, one arm pointing ahead, giant leaves and green-gold light all around. */
export function nwarriorg() {
  const R = rng(51105);
  const b = hero(110, 124, 80, { build: 1.05, stance: 1.7, armL: [1.2, -0.3, 2.4, -0.4], armR: [1.1, -0.4, 1.0, -1.9] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const sp = shaft(b.hands.R, 194, 40, 22), [tx, ty] = sp.top;
  const tip = `M${P(tx + sp.s * 2.2, ty - sp.c * 2.2)}L${P(tx + sp.c * 8, ty + sp.s * 8)}L${P(tx - sp.s * 2.2, ty + sp.c * 2.2)}Z`;
  const kiltL = [0, 1, 2, 3, 4].map((i) => leaf(hx - u * 0.8 + i * u * 0.4, b.waistY, u * 1.8, Math.PI / 2 + (i - 2) * 0.22, 0.2)).join('');
  const braid = taper([[hx + u * 0.3, hy - u * 0.6, u * 0.5], [hx + u * 1.2, hy - u * 0.5, u * 0.35], [hx + u * 1.8, hy + u * 0.2, u * 0.3], [hx + u * 2.1, hy + u * 1.0, u * 0.1]]);
  const band = `M${P(hx - u * 0.5, hy - u * 0.5)}h${r1(u * 1.0)}v${r1(u * 0.22)}h${r1(-u * 1.0)}Z`;
  return svg(defs([[0, '#061a0c'], [0.45, '#1e5a2a'], [0.8, '#8ab84a'], [1, '#e0e890']], '#eaf8b0'), [
    rect('url(#sky)'), pool('sun', 40, 40, 90, '#fff8b0', 0.6),
    beam(30, -10, 70, 130, 4, 20, '#f8f8b0', 0.25), beam(70, -10, 120, 130, 3, 14, '#f8f8b0', 0.18),
    path('M150 -4H164V110H150Z', '#16401c'), path('M176 -4H186V110H176Z', '#1a4a20'), path('M10 -4H18V100H10Z', '#1a4a20'),
    path('M90 40L96 110H104L98 40Z', '#cfeaff', 'opacity=".35"'), path('M84 34Q96 28 108 36L104 42H90Z', '#1e5a2a'),
    path(leaf(150, 60, 40, -2.6) + leaf(164, 50, 36, -0.5) + leaf(18, 40, 36, -0.4) + leaf(14, 70, 30, -2.8) + leaf(180, 90, 30, -1.0), '#14401a'),
    ridge(R, 106, 3, 6, '#123a16'), path('M-6 124Q60 114 120 116Q170 118 206 128V146H-6Z', '#0c2a10'),
    path(leaf(-2, 130, 30, -0.6) + leaf(4, 136, 26, -0.1) + leaf(200, 132, 28, -2.6) + leaf(196, 138, 24, -3.0) + leaf(40, 140, 22, -1.2), '#06180a'),
    pool('hero', 110, 84, 46, '#d8f080', 0.35),
    g('filter="url(#rim)"', [path(braid, SIL), fig(b), path(kiltL, SIL), path(band, SIL), path(face(b, -1), SIL), stroke(sp.d, 1.8), path(tip, SIL)]),
    motes(R, 50, 0, 0, 200, 120, '#f8ffb0'), sparkles(R, 6, 10, 10, 120, 80, '#ffffff', 1.4),
  ]);
}

/** Multicolor Warrior: a cloaked swordsman stands on a ridge between two worlds, his long blade held low and ready, burning red mountains blazing on one side and a green-gold forest glowing on the other. */
export function nwarriorm() {
  const R = rng(51106);
  const b = hero(100, 120, 84, { build: 1.15, stance: 1.3, armL: [1.0, 0.7, 1.7, 1.8], armR: [1.1, 0.5, 2.3, 0.9] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const gp = [rx, ry], ang = 30, a = (ang * Math.PI) / 180;
  const hilt = shaft(gp, ang, 4, 5);
  const bl = blade(gp[0] + Math.cos(a) * 4, gp[1] + Math.sin(a) * 4, ang, 38, 3.4);
  const cross = `M${P(gp[0] + Math.cos(a) * 4 - Math.sin(a) * 5, gp[1] + Math.sin(a) * 4 + Math.cos(a) * 5)}L${P(gp[0] + Math.cos(a) * 4 + Math.sin(a) * 5, gp[1] + Math.sin(a) * 4 - Math.cos(a) * 5)}`;
  return svg([lin('sky', [[0, '#c0401a'], [0.45, '#e08040'], [0.55, '#b8c060'], [1, '#2a6a2a']], 1, 0), fireGrad(), rimFilter('rim', '#fff0c0', 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4)], [
    rect('url(#sky)'), path('M-6 -4H206V34H-6Z', '#100404', 'opacity=".35"'),
    pool('fireglow', 30, 80, 80, '#ff6a20', 0.7), pool('sunG', 170, 50, 70, '#f8f0a0', 0.6),
    path('M-6 100L14 64L30 80L48 52L72 96Z', '#3a0c06'), path(flames(R, 6, 0, 60, 98, 8, 18, 3, 6), 'url(#fire)', 'opacity=".9"'), path('M44 56Q48 40 40 24Q56 34 52 56Z', '#2a0806', 'opacity=".5" filter="url(#smoke)"'),
    path(flames(R, 5, 40, 52, 58, 6, 12, 2, 4), 'url(#fire)'),
    tree(R, 150, 100, 54, '#1a4a18'), tree(R, 184, 102, 62, '#164016'), pine(128, 100, 36, '#1e5420'), pine(204, 98, 40, '#1e5420'),
    beam(170, -10, 150, 120, 3, 14, '#fff8b0', 0.25),
    path('M-6 104Q40 98 70 100L100 98L130 100Q170 98 206 102V146H-6Z', '#24100a'), path('M100 98L130 100Q170 98 206 102V146H100Z', '#10260e'),
    path('M50 146L78 112Q100 104 122 112L150 146Z', '#140a08'),
    pool('hero', 100, 80, 50, '#fff0c0', 0.35),
    g('filter="url(#rim)"', [path(smooth([[hx - u * 0.9, b.shoulderY], [hx - u * 2.2, b.waistY], [hx - u * 3.6, b.hipY + u * 1.2, 0], [hx - u * 2.4, b.hipY + u * 0.9], [hx - u * 2.6, b.hipY + u * 1.8, 0], [hx - u * 1.0, b.hipY], [hx - u * 0.3, b.shoulderY + u * 0.4]]), SIL), fig(b), path(skirt(b, 1.4, 0, 0.6), SIL), path(pauldrons(b, 0.5), SIL), path(capHelm(b, 1), SIL), path(face(b, 1), SIL), stroke(hilt.d, 2.2), stroke(cross, 1.8)]),
    path(bl, '#ffe8a0', 'filter="url(#glow)" opacity=".7"'), path(bl, '#fff6d8'), stroke(`M${P(gp[0] + Math.cos(a) * 6, gp[1] + Math.sin(a) * 6)}L${P(gp[0] + Math.cos(a) * 38, gp[1] + Math.sin(a) * 38)}`, 0.6, '#ff9040'),
    specks(R, 30, 0, 20, 90, 120, '#ffb060', 0.3, 1.1), motes(R, 30, 110, 20, 200, 120, '#f8ffb0'),
  ]);
}
