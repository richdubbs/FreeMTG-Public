// Planeswalkers, part 5: white-red and white-blue heroes who walk between worlds, one champion per cost.
import { svg, lin, blur, rect, path, g, circ, ridge, specks, smooth, rimFilter, rng, between, r1, sparkle, solid } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { cloud, spreadWing } from './pairs1.mjs';
import { blade, fireGrad, flames } from './pairs2.mjs';
import { SIL, pool, fig, stroke, helmOf, beam, glyph, vortex, rays, sparkles } from './spellkit.mjs';

const base = (stops, rims, extra = []) => [lin('sky', stops), fireGrad(), ...rims, blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), ...extra];
const defsWR = (stops, extra) => base(stops ?? [[0, '#2a0e0a'], [0.55, '#b0501a'], [1, '#fae4a4']], [rimFilter('rim', '#fff0c0', 0, -1)], extra);
const defsWU = (stops, extra) => base(stops ?? [[0, '#06143a'], [0.5, '#2a6aa8'], [0.8, '#d8b880'], [1, '#ffe8b0']], [rimFilter('rim', '#fff0c0', 0, -1), rimFilter('rimU', '#bfeaff', 0, -1)], extra);
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);

/* ------------------------------------------------------------------ hero parts */

const hero = (x, gy, h, o = {}) => biped({ x, ground: gy, h, build: 1, stance: 0.8, ...o });
const dot = (x, y, r) => `M${r1(x - r)} ${r1(y)}a${r1(r)} ${r1(r)} 0 1 0 ${r1(2 * r)} 0a${r1(r)} ${r1(r)} 0 1 0 ${r1(-2 * r)} 0Z`;
/** A straight shaft through point p at angle deg (toward the top end), reaching `up` beyond and `down` behind. */
const shaft = (p, deg, up, down) => { const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return { d: `M${r1(p[0] - c * down)} ${r1(p[1] - s * down)}L${r1(p[0] + c * up)} ${r1(p[1] + s * up)}`, top: [p[0] + c * up, p[1] + s * up], low: [p[0] - c * down, p[1] - s * down], c, s }; };
/** A cape hanging from the shoulders and sweeping out toward dir. */
const cape = (b, dir = -1, spread = 1, lift = 0) => {
  const u = b.unit, x = b.head[0], s = b.shoulderY + u * 0.1, gy = b.ground, m = (s + gy) / 2;
  const out = (k) => dir * spread * u * k;
  return smooth([[x - u * 0.9, s], [x - u * 1.3 + Math.min(0, out(1.2)), m - lift * u * 0.5], [x - u * 1.4 + Math.min(0, out(2.6)), gy - u * 0.3 - lift * u * 1.6, 0], [x + out(1.2), gy - lift * u * 1.4], [x + u * 1.4 + Math.max(0, out(2.6)), gy - u * 0.3 - lift * u * 1.6, 0], [x + u * 1.3 + Math.max(0, out(1.2)), m - lift * u * 0.5], [x + u * 0.9, s]]);
};
/** Round shoulder plates on both shoulders. */
const pauldrons = (b, k = 0.62) => { const u = b.unit, x = b.head[0], sw = u * 1.15 * 1.0; return [-1, 1].map((d) => smooth([[x + d * u * 0.5, b.shoulderY - u * 0.15], [x + d * u * 1.2, b.shoulderY - u * 0.35], [x + d * u * (1.2 + k), b.shoulderY + u * 0.3], [x + d * u * (1.1 + k), b.shoulderY + u * 0.85, 0], [x + d * u * 0.7, b.shoulderY + u * 0.6]])).join(''); };
/** A tiny soldier with a helmet, a shield and a spear, for scale. */
const soldier = (x, gy, h) => { const b = biped({ x, ground: gy, h, build: 1.15, stance: 0.5, armL: [0.3, 1.0, 0.7, 1.6], armR: [0.4, 0.4, 0.7, -0.4] }); const u = b.unit; return fig(b) + path(helmOf(b), SIL) + stroke(`M${r1(b.hands.R[0])} ${r1(b.hands.R[1] + u * 1.6)}V${r1(b.hands.R[1] - u * 2.6)}`, Math.max(0.5, u * 0.18)) + circ(b.hands.L[0] - u * 0.2, b.hands.L[1] - u * 0.3, u * 0.75, SIL); };
const glowLine = (d, w, glowC, core, op = 0.55) => stroke(d, w * 3, glowC, `opacity="${op}" filter="url(#glow)"`) + stroke(d, w, core);
const flatGlyph = (cx, cy, r, sq, color, n = 8) => `<g transform="translate(${cx} ${cy}) scale(1 ${sq})">${glyph(0, 0, r, color, n)}</g>`;
const glowGlyph = (x, y, r, c, n = 8) => `<g filter="url(#glow)" opacity=".7">${glyph(x, y, r, c, n)}</g>${glyph(x, y, r, c, n)}`;
/** Invented rune glyphs (no letters of any alphabet), drawn around (0, 0), about 10 units tall. */
const RUNES = [
  'M0 -5V5M-4 -2L0 -5L4 -2M-3 3h6',
  'M-4 4Q0 -8 4 4M0 -1v6',
  'M0 -5a5 5 0 1 0 .01 0M0 -2v4M-2 0h4',
  'M-4 0L0 -5L4 0L0 5ZM0 -5V-8M0 5V8',
  'M-5 -2L0 -6L5 -2M-5 2L0 6L5 2M0 -2v4',
  'M0 -6V6M0 -2L-4 -5M0 -2L4 -5M0 3L-3 6M0 3L3 6',
  'M-4 -4Q0 0 4 -4M-4 4Q0 0 4 4M0 -6v2M0 4v2',
  'M0 -6L4 -2L0 2L-4 -2ZM0 2V6M-3 6h6',
];
const rune = (x, y, s, i, glowC, core, a = 0) => `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${a}) scale(${s})">${stroke(RUNES[i % RUNES.length], 3, glowC, 'opacity=".5" filter="url(#glow)"')}${stroke(RUNES[i % RUNES.length], 0.9, core)}</g>`;
const runes = (list, glowC, core) => list.map(([x, y, s, a], i) => rune(x, y, s, i + Math.round(x), glowC, core, a ?? 0)).join('');
/** A ball of fire: glow, licking flames and a hot core. */
const fireball = (R, x, y, r, id) => pool(id, x, y, r * 3, '#ff6a20', 0.85) + path(flames(R, 6, x - r * 0.7, x + r * 0.7, y + r * 0.6, r * 1.6, r * 2.6, r * 0.7, r * 1.1), 'url(#fire)') + circ(x, y, r * 0.75, '#ffd070', 'filter="url(#soft)"') + circ(x, y, r * 0.45, '#fff6d0');
/** A small floating citadel on a rock: towers and spires above, a jagged rock below. */
const citadel = (x, y, s) => {
  const P = (dx, dy) => `${r1(x + dx * s)} ${r1(y + dy * s)}`;
  const rock = `M${P(-7, 0)}L${P(7, 0)}L${P(4, 4)}L${P(1, 10)}L${P(-2, 5)}L${P(-5, 3)}Z`;
  const wall = `M${P(-6, 0.2)}V${r1(y - 4 * s)}h${r1(1.2 * s)}v${r1(-1 * s)}h${r1(1 * s)}v${r1(1 * s)}h${r1(1.2 * s)}v${r1(-1 * s)}h${r1(1 * s)}v${r1(1 * s)}h${r1(1.2 * s)}v${r1(-1 * s)}h${r1(1 * s)}v${r1(1 * s)}h${r1(1.2 * s)}v${r1(-1 * s)}h${r1(1 * s)}v${r1(1 * s)}h${r1(1.2 * s)}V${r1(y + 0.2 * s)}Z`;
  const tower = (dx, w, h) => `M${P(dx - w / 2, -3)}V${r1(y - h * s)}H${r1(x + (dx + w / 2) * s)}V${r1(y - 3 * s)}ZM${P(dx - w / 2 - 0.6, -h)}L${P(dx, -h - w * 1.3)}L${P(dx + w / 2 + 0.6, -h)}Z`;
  return rock + wall + tower(-5, 2.4, 7) + tower(5, 2.4, 7) + tower(0, 3.2, 10);
};
/** A tiered pagoda temple on a floating rock. */
const pagoda = (x, y, s) => { let d = `M${r1(x - 9 * s)} ${r1(y)}H${r1(x + 9 * s)}L${r1(x + 4 * s)} ${r1(y + 6 * s)}L${r1(x)} ${r1(y + 12 * s)}L${r1(x - 4 * s)} ${r1(y + 6 * s)}Z`; let yy = y; for (let i = 0; i < 3; i++) { const w = (7 - i * 1.8) * s; d += `M${r1(x - w * 0.6)} ${r1(yy)}v${r1(-3 * s)}h${r1(w * 1.2)}v${r1(3 * s)}Z`; yy -= 3 * s; d += `M${r1(x - w - 2 * s)} ${r1(yy + 0.5 * s)}Q${r1(x)} ${r1(yy - 1.2 * s)} ${r1(x + w + 2 * s)} ${r1(yy + 0.5 * s)}L${r1(x + w * 0.6)} ${r1(yy - 1.6 * s)}H${r1(x - w * 0.6)}Z`; yy -= 1.6 * s; } return d + `M${r1(x - 0.4 * s)} ${r1(yy)}v${r1(-4 * s)}h${r1(0.8 * s)}v${r1(4 * s)}Z`; };
const isle = (x, y, w, fill) => path(`M${r1(x - w / 2)} ${r1(y)}Q${r1(x)} ${r1(y - w * 0.12)} ${r1(x + w / 2)} ${r1(y)}L${r1(x + w * 0.2)} ${r1(y + w * 0.25)}L${r1(x)} ${r1(y + w * 0.5)}L${r1(x - w * 0.22)} ${r1(y + w * 0.22)}Z`, fill);

/* ------------------------------------------------------------------ white-red */

/** WR planeswalker 4: a broad crusading war-priest in a flat-topped great helm with a sun crest and a long tabard strides across a burning battlefield, swinging a flanged mace wreathed in fire high in one fist while thrusting a blazing golden sun-amulet forward on its chain with the other. */
export function pwr4() {
  const R = rng(97504);
  const b = hero(96, 128, 90, { build: 1.25, stance: 1.1, armL: [1.4, 0.2, 2.5, -0.5], armR: [0.6, -1.3, 0.5, -2.7] });
  const u = b.unit, x = b.head[0], [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const m = shaft(b.hands.R, -62, 20, 8), [mx, my] = m.top;
  const head = (() => { let d = ''; for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; d += `M${r1(mx + Math.cos(a - 0.3) * 3)} ${r1(my + Math.sin(a - 0.3) * 3)}L${r1(mx + Math.cos(a) * 6.4)} ${r1(my + Math.sin(a) * 6.4)}L${r1(mx + Math.cos(a + 0.3) * 3)} ${r1(my + Math.sin(a + 0.3) * 3)}Z`; } return d + dot(mx, my, 4); })();
  const helm = `M${r1(hx - u * 0.56)} ${r1(hy + u * 0.62)}V${r1(hy - u * 0.45)}Q${r1(hx - u * 0.5)} ${r1(hy - u * 0.82)} ${r1(hx)} ${r1(hy - u * 0.84)}Q${r1(hx + u * 0.5)} ${r1(hy - u * 0.82)} ${r1(hx + u * 0.56)} ${r1(hy - u * 0.45)}V${r1(hy + u * 0.62)}Z`
    + [-0.35, 0, 0.35].map((k) => `M${r1(hx + k * u - u * 0.1)} ${r1(hy - u * 0.8)}L${r1(hx + k * u * 1.6)} ${r1(hy - u * (k ? 1.25 : 1.5))}L${r1(hx + k * u + u * 0.1)} ${r1(hy - u * 0.8)}Z`).join('');
  const tabard = `M${r1(x - u * 0.55)} ${r1(b.shoulderY + u * 0.3)}H${r1(x + u * 0.55)}L${r1(x + u * 0.62)} ${r1(b.hipY + u * 1.8)}L${r1(x)} ${r1(b.hipY + u * 2.3)}L${r1(x - u * 0.62)} ${r1(b.hipY + u * 1.8)}Z`;
  const am = [lx - 1, ly + 12];
  return svg(defsWR([[0, '#240808'], [0.5, '#9a3414'], [0.85, '#e8a050'], [1, '#fae0a0']]), [
    rect('url(#sky)'), beam(30, -10, 70, 128, 6, 26, '#ffe8a8', 0.22), beam(150, -10, 120, 128, 4, 20, '#ffe8a8', 0.16),
    path('M136 112V70l8 -14 8 14V112ZM156 112V82h14V112ZM124 112V86h10V112ZM144 60l0 -8', '#5a2414', 'opacity=".85"'), circ(144, 76, 3.4, '#ffd070', 'filter="url(#soft)"'),
    ridge(R, 110, 3, 6, '#4a1a10'), ground(116, '#3a160c'), path('M-6 128Q60 118 100 122Q150 118 206 126V146H-6Z', '#24100a'),
    path(flames(R, 7, 2, 40, 118, 8, 20, 4, 8) + flames(R, 6, 160, 198, 120, 8, 22, 4, 8), 'url(#fire)', 'opacity=".9"'), pool('f1', 20, 112, 26, '#ff6a20', 0.5), pool('f2', 180, 112, 26, '#ff6a20', 0.5),
    pool('hero', x, b.shoulderY + 10, 46, '#ffd890', 0.35),
    pool('mc', mx, my, 26, '#ff7a20', 0.8),
    g('filter="url(#rim)"', [fig(b), path(tabard, SIL), path(pauldrons(b, 0.75), SIL), path(helm, SIL), stroke(m.d, 2.6), path(head, SIL), stroke(`M${r1(lx)} ${r1(ly)}L${r1(am[0])} ${r1(am[1] - 4)}`, 0.7)]),
    stroke(`M${r1(hx - u * 0.42)} ${r1(hy - u * 0.05)}h${r1(u * 0.84)}`, 0.9, '#ffd070'),
    circ(x, b.shoulderY + u * 1.7, u * 0.3, '#ffc860'), rays(x, b.shoulderY + u * 1.7, u * 0.4, u * 0.75, 10, '#ffc860', 0.8, 0.95),
    path(flames(R, 7, mx - 5, mx + 5, my + 4, 10, 18, 3, 6), 'url(#fire)'), circ(mx, my, 2.2, '#fff2c0', 'filter="url(#soft)"'),
    pool('am', am[0], am[1], 20, '#ffe080', 0.95), rays(am[0], am[1], 5, 13, 12, '#ffe890', 1, 0.9), circ(am[0], am[1], 3.6, '#fff4c0'), circ(am[0], am[1], 2, '#ffffff'),
    runes([[30, 40, 0.8], [62, 24, 0.7], [170, 34, 0.75], [184, 70, 0.6]], '#ff9a40', '#fff0c8'),
    specks(R, 40, 0, 20, 200, 120, '#ffb060', 0.3, 1.1), sparkles(R, 8, 40, 20, 170, 90, '#fff4d0', 1.6),
  ]);
}

/** WR planeswalker 5: a lean sun-blade duelist with a topknot and a long headband streaming behind lunges deep across red desert mesas, her glowing golden sun-blade thrust far forward while her back hand holds a ball of red fire, a huge setting sun blazing behind her. */
export function pwr5() {
  const R = rng(97505);
  const b = hero(88, 126, 84, { build: 0.9, stance: 1.9, armL: [1.1, -0.7, 2.1, -1.8], armR: [1.3, -0.2, 2.7, -0.5] });
  const u = b.unit, x = b.head[0], [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const sb = blade(rx + 2, ry, -10, 52, 3.6), a = (-10 * Math.PI) / 180, tip = [rx + 2 + Math.cos(a) * 52, ry + Math.sin(a) * 52];
  const guard = `M${r1(rx + 2.4)} ${r1(ry - 5)}l2 0.4l-0.6 9.4l-2 -0.4Z`;
  const knot = dot(hx - u * 0.15, hy - u * 0.95, u * 0.3) + taper([[hx - u * 0.15, hy - u * 0.9, u * 0.3], [hx - u * 0.9, hy - u * 1.1, u * 0.28], [hx - u * 1.6, hy - u * 0.7, u * 0.06]]);
  const band = taper([[hx - u * 0.45, hy - u * 0.3, u * 0.28], [hx - u * 1.8, hy - u * 0.1, u * 0.3], [hx - u * 3.0, hy + u * 0.4, u * 0.22], [hx - u * 4.0, hy + u * 0.2, u * 0.06]]) + taper([[hx - u * 0.45, hy - u * 0.2, u * 0.24], [hx - u * 1.6, hy + u * 0.4, u * 0.26], [hx - u * 2.6, hy + u * 1.1, u * 0.18], [hx - u * 3.3, hy + u * 1.2, u * 0.05]]);
  const coat = smooth([[x - u * 0.6, b.waistY - u * 0.2], [x - u * 1.0, b.hipY + u * 0.2], [x - u * 2.2, b.hipY + u * 1.4, 0], [x - u * 0.2, b.hipY + u * 0.8], [x + u * 0.9, b.hipY + u * 1.0, 0], [x + u * 0.9, b.hipY + u * 0.1], [x + u * 0.6, b.waistY - u * 0.2]]);
  return svg(defsWR([[0, '#3a0c10'], [0.45, '#c04a1c'], [0.75, '#f0a050'], [1, '#ffe8b0']]), [
    rect('url(#sky)'), pool('sun', 96, 66, 90, '#fff0b0', 0.7), circ(96, 66, 32, '#ffe08a', 'filter="url(#glow)"'), circ(96, 66, 28, '#fff2c4'),
    rays(96, 66, 34, 130, 30, '#ffe0a0', 1.2, 0.35),
    path('M-6 104L4 92H26L32 104ZM40 108L48 84H70L76 96L82 108ZM150 106L156 88H180L186 98H200L206 106Z', '#7a2414'), path('M-6 104H206V112H-6Z', '#8a3018'),
    ground(110, '#9a3a18'), path('M-6 118Q60 112 120 116T206 114V146H-6Z', '#6a2410'), stroke('M10 124q20 -3 40 0M120 130q24 -3 50 0', 0.8, '#e88040', 'opacity=".5"'),
    pool('fb0', lx, ly, 26, '#ff4a10', 0.6),
    g('filter="url(#rim)"', [path(band, SIL), fig(b), path(coat, SIL), path(knot, SIL), path(guard, SIL)]),
    path(sb, '#ffe890', 'filter="url(#glow)" opacity=".9"'), path(sb, '#fff8d8'), stroke(`M${r1(rx + 6)} ${r1(ry - 0.2)}L${r1(tip[0] - 3)} ${r1(tip[1] + 0.4)}`, 0.6, '#ffffff'),
    pool('tp', tip[0], tip[1], 14, '#fff4c0', 0.9), path(sparkle(tip[0], tip[1], 6), '#ffffff'),
    stroke(`M${r1(rx + 8)} ${r1(ry + 6)}Q${r1(rx + 30)} ${r1(ry + 10)} ${r1(tip[0] - 6)} ${r1(tip[1] + 8)}`, 1, '#fff0b0', 'opacity=".6"'),
    fireball(R, lx - 1, ly - 5, 6, 'fb'),
    runes([[150, 26, 0.7, 10], [176, 74, 0.6], [24, 36, 0.7, -8]], '#ffb040', '#fff4d0'),
    specks(R, 30, 0, 60, 200, 140, '#ffc070', 0.3, 1), sparkles(R, 8, 110, 20, 196, 100, '#fffbe8', 1.6),
  ]);
}

/** WR planeswalker 6: a phoenix-winged general in a helm with a tall swept flame crest stands on a crag above his army, great wings of fire spread wide behind him, his pennoned war-spear raised high in one fist and his other arm flung forward to command the charge under a blazing red-gold sky. */
export function pwr6() {
  const R = rng(97506);
  const b = hero(100, 114, 70, { build: 1.2, stance: 1.0, armL: [1.2, -0.3, 2.5, -0.8], armR: [0.6, -1.0, 0.8, -2.3] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, sp = shaft(b.hands.R, -90, 26, 48), [tx, ty] = sp.top;
  const wings = spreadWing(hx - 3, b.shoulderY + 10, 68, 48, -1, 7) + spreadWing(hx + 3, b.shoulderY + 10, 68, 48, 1, 7);
  const helm = `M${r1(hx - u * 0.5)} ${r1(hy + u * 0.4)}V${r1(hy - u * 0.15)}Q${r1(hx)} ${r1(hy - u * 1.0)} ${r1(hx + u * 0.5)} ${r1(hy - u * 0.15)}V${r1(hy + u * 0.4)}Z`
    + smooth([[hx + u * 0.3, hy - u * 0.6], [hx, hy - u * 1.6], [hx - u * 0.6, hy - u * 2.4, 0], [hx - u * 0.7, hy - u * 1.6], [hx - u * 1.4, hy - u * 2.0, 0], [hx - u * 1.1, hy - u * 1.1], [hx - u * 1.9, hy - u * 1.1, 0], [hx - u * 0.6, hy - u * 0.5]]);
  const pennon = `M${r1(tx)} ${r1(ty + 6)}C${r1(tx + 8)} ${r1(ty + 3)} ${r1(tx + 14)} ${r1(ty + 9)} ${r1(tx + 22)} ${r1(ty + 6)}L${r1(tx + 16)} ${r1(ty + 11)}L${r1(tx + 21)} ${r1(ty + 16)}C${r1(tx + 13)} ${r1(ty + 18)} ${r1(tx + 7)} ${r1(ty + 14)} ${r1(tx)} ${r1(ty + 16)}Z`;
  const head = `M${r1(tx - 2.4)} ${r1(ty + 2)}L${r1(tx)} ${r1(ty - 9)}L${r1(tx + 2.4)} ${r1(ty + 2)}Z`;
  const army = [[10, 134], [21, 137], [32, 133], [43, 136], [150, 136], [161, 133], [172, 137], [183, 134], [194, 136]].map(([sx, sy]) => soldier(sx, sy, 12)).join('');
  return svg(defsWR([[0, '#1e0608'], [0.45, '#8a2410'], [0.8, '#e88a3a'], [1, '#ffe0a0']]), [
    rect('url(#sky)'), path(cloud(30, 22, 44) + cloud(176, 16, 46), '#4a1410', 'opacity=".8"'),
    pool('sun', hx, b.shoulderY, 100, '#ffc860', 0.6), rays(hx, b.shoulderY, 30, 150, 34, '#ffe0a0', 1.2, 0.35),
    ridge(R, 118, 4, 6, '#4a1a12'), path('M58 140L72 118L86 112H116L130 118L144 140Z', '#2e120c'), ground(130, '#3a1a10'),
    g('filter="url(#glow)" opacity=".75"', [solid(wings, '#ff7a1a')]), g('opacity=".95"', [solid(wings, 'url(#fire)')]),
    pool('tip', tx, ty - 3, 16, '#fff4c0', 0.9),
    g('filter="url(#rim)"', [path(cape(b, -1, 1.1, 0.4), SIL), fig(b), path(pauldrons(b, 0.6), SIL), path(helm, SIL), stroke(sp.d, 2.2), path(head, SIL), path(pennon, SIL), army]),
    path(flames(R, 5, hx - u * 1.6, hx - u * 0.2, hy - u * 1.2, 4, 9, 2, 3.5), 'url(#fire)', 'opacity=".85"'),
    pool('cmd', lx - 4, ly - 2, 14, '#fff0c0', 0.8), beam(lx - 3, ly, 10, ly + 30, 1, 10, '#ffe8a8', 0.3),
    runes([[22, 66, 0.7], [180, 62, 0.7, 12], [150, 96, 0.55]], '#ff9a40', '#fff4d0'),
    specks(R, 50, 0, 10, 200, 120, '#ffb060', 0.3, 1.2), sparkles(R, 12, 20, 0, 190, 70, '#fff8e0', 1.8),
  ]);
}

/* ------------------------------------------------------------------ white-blue */

/** WU planeswalker 3: a sky-knight in a pointed bascinet with a long streamer stands at the edge of a cloud island, a kite shield bearing a golden sun-wing on one arm and a long pennoned lance couched forward and up in the other, blue winds curling around him under a golden sun. */
export function pwu3() {
  const R = rng(97603);
  const b = hero(84, 122, 84, { build: 1.15, stance: 1.0, armL: [0.6, 0.8, 0.7, 1.5], armR: [0.8, 0.9, 1.7, 0.6] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const ln = shaft(b.hands.R, -38, 72, 16), [tx, ty] = ln.top, P = (t, o = 0) => [rx + ln.c * t - ln.s * o, ry + ln.s * t + ln.c * o];
  const lance = taper([[...P(-16), 2.6], [...P(-2), 2.8], [...P(3), 7.5], [...P(8), 4.4], [...P(40), 2.6], [...P(72), 0.4]]);
  const pn = [P(58, 0), P(62, -10), P(58, -9), P(54, -11), P(48, -1)];
  const pennon = `M${pn.map(([a, c]) => `${r1(a)} ${r1(c)}`).join('L')}Z`;
  const helm = `M${r1(hx - u * 0.52)} ${r1(hy + u * 0.5)}V${r1(hy - u * 0.1)}Q${r1(hx - u * 0.5)} ${r1(hy - u * 0.7)} ${r1(hx - u * 0.1)} ${r1(hy - u * 1.5)}Q${r1(hx + u * 0.4)} ${r1(hy - u * 0.8)} ${r1(hx + u * 0.56)} ${r1(hy - u * 0.1)}L${r1(hx + u * 0.95)} ${r1(hy + u * 0.25)}L${r1(hx + u * 0.5)} ${r1(hy + u * 0.55)}Z`
    + taper([[hx - u * 0.3, hy - u * 0.9, u * 0.22], [hx - u * 1.3, hy - u * 0.6, u * 0.3], [hx - u * 2.3, hy - u * 0.9, u * 0.26], [hx - u * 3.2, hy - u * 0.5, u * 0.06]]);
  const sx = lx - 1, sy0 = ly - 13;
  const shield = `M${r1(sx - 9)} ${r1(sy0)}Q${r1(sx)} ${r1(sy0 - 5)} ${r1(sx + 9)} ${r1(sy0)}Q${r1(sx + 9)} ${r1(sy0 + 16)} ${r1(sx)} ${r1(sy0 + 30)}Q${r1(sx - 9)} ${r1(sy0 + 16)} ${r1(sx - 9)} ${r1(sy0)}Z`;
  const emb = [sx, sy0 + 9];
  return svg(defsWU([[0, '#0a2a5a'], [0.5, '#3a7ab8'], [0.85, '#e0c890'], [1, '#fff0c0']]), [
    rect('url(#sky)'), pool('sun', 160, 30, 50, '#fff0b8', 0.7), circ(160, 30, 9, '#fff8dc', 'filter="url(#soft)"'),
    isle(30, 44, 22, '#2a5a8a'), isle(176, 74, 18, '#2a5a8a'),
    path(cloud(30, 122, 34) + cloud(170, 126, 40) + cloud(100, 140, 50), '#e8f0f8', 'opacity=".8"'),
    path('M30 140L42 122L60 116H124L138 124L150 140Z', '#1e3048'), path('M42 122L60 116H124L138 124', 'none', 'stroke="#8ab8e0" stroke-width=".8"'),
    stroke('M2 60Q40 48 70 64T140 56', 1.2, '#bfeaff', 'opacity=".55"'), stroke('M120 100Q150 88 196 96', 1, '#bfeaff', 'opacity=".5"'), vortex(84, 80, 50, '#9ad8ff', 4, 0.8),
    g('filter="url(#rim)"', [path(cape(b, -1, 1.2, 0.3), SIL), fig(b), path(pauldrons(b, 0.55), SIL), path(helm, SIL), solid(lance), path(pennon, SIL), path(shield, SIL)]),
    stroke(`M${r1(hx + u * 0.05)} ${r1(hy - u * 0.05)}h${r1(u * 0.6)}`, 0.8, '#bfeaff'),
    path(`M${r1(emb[0])} ${r1(emb[1] - 5)}L${r1(emb[0] + 2)} ${r1(emb[1])}L${r1(emb[0])} ${r1(emb[1] + 7)}L${r1(emb[0] - 2)} ${r1(emb[1])}Z`, '#ffd870'), stroke(`M${r1(emb[0] - 7)} ${r1(emb[1] - 2)}Q${r1(emb[0] - 3)} ${r1(emb[1] - 1)} ${r1(emb[0] - 1.5)} ${r1(emb[1] + 1)}M${r1(emb[0] + 7)} ${r1(emb[1] - 2)}Q${r1(emb[0] + 3)} ${r1(emb[1] - 1)} ${r1(emb[0] + 1.5)} ${r1(emb[1] + 1)}`, 0.9, '#ffd870'),
    pool('tip', tx, ty, 14, '#fff4c0', 0.95), path(sparkle(tx, ty, 5), '#ffffff'),
    runes([[150, 56, 0.6], [24, 90, 0.6]], '#6ac8ff', '#e8f8ff'),
    sparkles(R, 10, 10, 10, 190, 110, '#fff8e0', 1.6),
  ]);
}

/** WU planeswalker 4: a law-mage in a tall flat-topped magistrate's cap and a long stole holds open a glowing blue crystal codex on her palm while her other hand is raised high, drawing a golden ring of law from its pages in a hall of crystal pillars. */
export function pwu4() {
  const R = rng(97604);
  const b = hero(98, 128, 88, { build: 0.95, robe: 1, armL: [0.9, 1.2, 1.9, 1.0], armR: [0.9, -0.8, 1.1, -2.2] });
  const u = b.unit, x = b.head[0], [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const cap = `M${r1(hx - u * 0.5)} ${r1(hy - u * 0.25)}L${r1(hx - u * 0.66)} ${r1(hy - u * 1.75)}Q${r1(hx)} ${r1(hy - u * 1.95)} ${r1(hx + u * 0.66)} ${r1(hy - u * 1.75)}L${r1(hx + u * 0.5)} ${r1(hy - u * 0.25)}Z` + `M${r1(hx - u * 0.62)} ${r1(hy - u * 0.2)}h${r1(u * 1.24)}v${r1(-u * 0.3)}h${r1(-u * 1.24)}Z`;
  const stole = [-1, 1].map((d) => `M${r1(x + d * u * 0.2)} ${r1(b.shoulderY - u * 0.3)}L${r1(x + d * u * 1.2)} ${r1(b.shoulderY + u * 0.1)}L${r1(x + d * u * 0.7)} ${r1(b.hipY + u * 2.2)}L${r1(x + d * u * 0.5)} ${r1(b.hipY + u * 2.6)}L${r1(x + d * u * 0.2)} ${r1(b.hipY + u * 2.2)}Z`).join('');
  const cx = lx, cy = ly - 2;
  const pageL = `M${r1(cx)} ${r1(cy)}L${r1(cx - 12)} ${r1(cy - 4)}L${r1(cx - 12)} ${r1(cy - 13)}L${r1(cx)} ${r1(cy - 9)}Z`, pageR = `M${r1(cx)} ${r1(cy)}L${r1(cx + 11)} ${r1(cy - 5)}L${r1(cx + 11)} ${r1(cy - 14)}L${r1(cx)} ${r1(cy - 9)}Z`;
  const pillar = (px, w) => `M${px - w / 2} 128V22h${w}V128Z`;
  return svg(defsWU([[0, '#081a40'], [0.55, '#2a5a98'], [0.85, '#c8b088'], [1, '#f0dca8']], [lin('cry', [[0, '#e8f8ff'], [0.5, '#8ad8ff'], [1, '#3a8ad0']], 1, 0)]), [
    rect('url(#sky)'), path('M84 128V30a16 16 0 0 1 32 0V128Z', '#ffe8b0', 'opacity=".35"'), pool('win', 100, 40, 50, '#fff0c0', 0.5),
    ...[[18, 14], [48, 12], [152, 12], [182, 14]].map(([px, w]) => path(pillar(px, w), '#3a7ab8', 'opacity=".7"') + stroke(`M${px} 128V22`, 0.6, '#bfeaff', 'opacity=".6"')).join(''),
    path('M-6 22H206V16H-6Z', '#2a5a8a'), ground(128, '#1a2c48'), stroke('M-6 128H206M20 128L0 140M60 128L50 140M100 128V140M140 128L150 140M180 128L200 140', 0.6, '#8ab8e0', 'opacity=".6"'),
    `<g filter="url(#glow)" opacity=".6">${glyph(rx, ry - 14, 13, '#ffd860', 10)}</g>`, glyph(rx, ry - 14, 13, '#fff0b8', 10),
    g('filter="url(#rim)"', [fig(b), path(stole, SIL), path(cap, SIL)]),
    pool('cd', cx, cy - 8, 26, '#6ac8ff', 0.85), path(pageL, 'url(#cry)', 'opacity=".95"'), path(pageR, 'url(#cry)', 'opacity=".95"'), stroke(pageL + pageR, 0.6, '#ffffff'),
    stroke(`M${r1(cx - 9)} ${r1(cy - 8)}l7 2.4M${r1(cx - 9)} ${r1(cy - 5.5)}l6 2M${r1(cx + 2)} ${r1(cy - 6)}l7 -3M${r1(cx + 2)} ${r1(cy - 3.5)}l6 -2.6`, 0.5, '#1e5a9e'),
    path(`M${r1(cx - 1.6)} ${r1(cy + 0.6)}h3.2v2h-3.2Z`, SIL),
    stroke(`M${r1(cx + 2)} ${r1(cy - 14)}C${r1(cx + 10)} ${r1(cy - 40)} ${r1(rx - 14)} ${r1(ry - 6)} ${r1(rx - 10)} ${r1(ry - 16)}`, 0.9, '#ffe890', 'opacity=".8" stroke-dasharray="2 2"'),
    runes([[cx - 8, cy - 24, 0.6], [cx + 6, cy - 32, 0.55, 10], [cx - 16, cy - 40, 0.5, -10]], '#6ac8ff', '#e8f8ff'),
    runes([[rx + 14, ry + 6, 0.55], [rx - 2, ry - 34, 0.5]], '#ffd860', '#fff8e0'),
    pool('hand', rx, ry, 8, '#fff0c0', 0.8), sparkles(R, 10, 20, 20, 180, 110, '#e8f8ff', 1.6),
  ]);
}

/** WU planeswalker 5: a bald cloud-temple monk with a small topknot balances on one leg atop a stone pillar in the clouds, a long staff swept up behind him in one hand and his other palm thrust out unleashing a spiral of blue wind and gold light, tiered temples floating in the sky beyond. */
export function pwu5() {
  const R = rng(97605);
  const b = biped({ x: 100, ground: 118, h: 76, build: 0.95, stance: 0.3, armL: [1.3, 0.0, 2.6, -0.3], armR: [0.9, -0.9, 1.3, -2.1] });
  const u = b.unit, x = b.head[0], [hx, hy] = b.head, [lx, ly] = b.hands.L, gy = b.ground, hip = b.hipY, w = u * 0.62;
  const st = shaft(b.hands.R, -58, 22, 58);
  const legs = dot(x, hip, w * 0.9)
    + taper([[x + u * 0.3, hip, w * 1.5], [x + u * 0.4, hip + u * 1.7, w * 1.2], [x + u * 0.45, gy - u * 0.4, w * 0.75]]) + smooth([[x + u * 0.1, gy - u * 0.55], [x + u * 0.8, gy - u * 0.55], [x + u * 1.4, gy - u * 0.1], [x + u * 1.4, gy, 0], [x + u * 0.05, gy, 0]])
    + taper([[x - u * 0.3, hip, w * 1.5], [x - u * 1.9, hip + u * 0.25, w * 1.25]]) + dot(x - u * 1.9, hip + u * 0.25, w * 0.62)
    + taper([[x - u * 1.9, hip + u * 0.25, w * 1.1], [x - u * 1.7, hip + u * 1.9, w * 0.72]]) + smooth([[x - u * 1.95, hip + u * 1.8], [x - u * 1.4, hip + u * 1.75], [x - u * 1.5, hip + u * 2.35, 0], [x - u * 2.2, hip + u * 2.2, 0]]);
  const knot = dot(hx + u * 0.15, hy - u * 0.85, u * 0.26) + taper([[hx + u * 0.2, hy - u * 0.85, u * 0.2], [hx + u * 0.9, hy - u * 1.0, u * 0.18], [hx + u * 1.5, hy - u * 0.6, u * 0.05]]);
  const sash = taper([[x + u * 0.5, b.waistY, u * 0.4], [x + u * 1.6, b.waistY + u * 0.6, u * 0.36], [x + u * 2.6, b.waistY + u * 0.3, u * 0.28], [x + u * 3.4, b.waistY + u * 0.9, u * 0.06]]);
  const id = 'mk5';
  const gust = [-1, -0.4, 0.3, 1].map((k) => `M${r1(lx - 4)} ${r1(ly + k * 2)}C${r1(lx - 18)} ${r1(ly + k * 6)} ${r1(lx - 30)} ${r1(ly + k * 14 - 8)} ${r1(lx - 40)} ${r1(ly + k * 16)}c${r1(-5)} ${r1(3)} ${r1(-4)} ${r1(9)} ${r1(1)} ${r1(8)}`).join('');
  return svg(defsWU([[0, '#0e2a62'], [0.45, '#4a8ac8'], [0.8, '#f0d8a0'], [1, '#fff2c8']]), [
    rect('url(#sky)'), pool('sun', 150, 50, 70, '#fff0c0', 0.55), rays(150, 50, 14, 120, 24, '#fff4d0', 1, 0.3),
    g('filter="url(#rimU)"', [path(pagoda(160, 54, 1.4) + pagoda(34, 38, 1.0) + pagoda(186, 96, 0.7), '#1a3050')]),
    path('M154 46h2v2h-2ZM166 46h2v2h-2ZM160 38h2v2h-2ZM32 32h2v2h-2Z', '#ffd890'),
    path(cloud(30, 110, 40) + cloud(170, 116, 46) + cloud(100, 136, 60) + cloud(10, 134, 30) + cloud(196, 136, 30), '#eef4fa', 'opacity=".85"'),
    path(`M86 ${gy}h28l-2 4h-24Z`, '#2a3a50'), path(`M89 ${gy + 4}h22l2 40h-26Z`, '#22324a'), stroke(`M86 ${gy}h28`, 0.8, '#ffe8b0'),
    g('filter="url(#rim)"', [`<clipPath id="${id}"><rect x="-10" y="-10" width="220" height="${r1(hip + u * 0.2 + 10)}"/></clipPath><g clip-path="url(#${id})">${fig(b)}</g>`, solid(legs, SIL), path(knot, SIL), path(sash, SIL), stroke(st.d, 2.2)]),
    pool('palm', lx - 3, ly, 18, '#fff0b0', 0.9), glowLine(gust, 1.1, '#6ac8ff', '#e8f8ff', 0.6), vortex(lx - 44, ly + 2, 14, '#bfeaff', 4, 0.8),
    stroke(`M${r1(lx - 8)} ${r1(ly - 12)}Q${r1(lx - 30)} ${r1(ly - 20)} ${r1(lx - 50)} ${r1(ly - 10)}M${r1(lx - 8)} ${r1(ly + 12)}Q${r1(lx - 30)} ${r1(ly + 20)} ${r1(lx - 52)} ${r1(ly + 12)}`, 0.9, '#bfeaff', 'opacity=".6"'),
    pool('st', st.top[0], st.top[1], 10, '#fff4c0', 0.8), circ(st.top[0], st.top[1], 1.6, '#ffffff'),
    runes([[60, 30, 0.6], [128, 22, 0.55, 8], [140, 84, 0.5]], '#ffd860', '#fff8e0'),
    sparkles(R, 10, 10, 10, 190, 100, '#ffffff', 1.6),
  ]);
}

/** WU planeswalker 6: a towering masked archon of order with a halo of radiant blades and broad angular shoulder plates hovers over a stepped dais, holding a tall staff crowned with a balance of a golden sun and a blue drop in one hand and a blue law-sigil on the open palm of the other, vast golden rings of order turning behind. */
export function pwu6() {
  const R = rng(97606);
  const mask = smooth([[0, -1.2], [0.6, -0.95], [0.78, -0.2], [0.55, 0.65], [0, 1.15], [-0.55, 0.65], [-0.78, -0.2], [-0.6, -0.95]]);
  const b = hero(98, 116, 88, { build: 1.35, robe: 1, head: mask, armL: [1.3, 0.3, 2.4, -0.3], armR: [0.8, 0.9, 1.4, 1.6] });
  const u = b.unit, x = b.head[0], [hx, hy] = b.head, [lx, ly] = b.hands.L, st = shaft(b.hands.R, -90, 58, 34), [tx, ty] = st.top;
  const halo = (() => { let d = ''; for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2, L = i % 2 ? 2.0 : 2.6; d += `M${r1(hx + Math.cos(a - 0.1) * u * 1.0)} ${r1(hy + Math.sin(a - 0.1) * u * 1.0)}L${r1(hx + Math.cos(a) * u * L)} ${r1(hy + Math.sin(a) * u * L)}L${r1(hx + Math.cos(a + 0.1) * u * 1.0)} ${r1(hy + Math.sin(a + 0.1) * u * 1.0)}Z`; } return d; })();
  const mantle = [-1, 1].map((d) => `M${r1(x + d * u * 0.3)} ${r1(b.shoulderY - u * 0.2)}L${r1(x + d * u * 1.9)} ${r1(b.shoulderY - u * 0.9)}L${r1(x + d * u * 1.75)} ${r1(b.shoulderY + u * 0.5)}L${r1(x + d * u * 1.2)} ${r1(b.shoulderY + u * 1.0)}L${r1(x + d * u * 0.4)} ${r1(b.shoulderY + u * 0.8)}Z`).join('');
  const crest = `M${r1(hx - u * 0.2)} ${r1(hy - u * 0.5)}L${r1(hx)} ${r1(hy - u * 1.5)}L${r1(hx + u * 0.2)} ${r1(hy - u * 0.5)}Z`;
  const bar = ty + 6, pl = [tx - 13, bar + 13], pr = [tx + 13, bar + 9];
  const balance = `M${r1(tx - 14)} ${r1(bar - 1)}h28v2h-28Z` + `M${r1(tx - 3)} ${r1(ty + 2)}L${r1(tx)} ${r1(ty - 6)}L${r1(tx + 3)} ${r1(ty + 2)}Z`
    + [pl, pr].map(([px, py]) => `M${r1(px - 5)} ${r1(py)}Q${r1(px)} ${r1(py + 4)} ${r1(px + 5)} ${r1(py)}Z`).join('');
  const chains = [pl, pr].map(([px, py]) => `M${r1(px)} ${r1(bar)}L${r1(px - 4.6)} ${r1(py)}M${r1(px)} ${r1(bar)}L${r1(px + 4.6)} ${r1(py)}`).join('');
  return svg(defsWU([[0, '#06123a'], [0.5, '#2a5aa0'], [0.82, '#d8b880'], [1, '#ffe6a8']]), [
    rect('url(#sky)'), pool('back', 100, 58, 100, '#ffe8a8', 0.4),
    `<g filter="url(#glow)" opacity=".6">${glyph(100, 58, 62, '#ffd860', 16)}</g>`, glyph(100, 58, 62, '#fff0b8', 16), glyph(100, 58, 44, '#bfeaff', 12),
    stroke('M38 58H162M100 -4V120M56 14L144 102M144 14L56 102', 0.6, '#ffe8a8', 'opacity=".4"'),
    ridge(R, 120, 3, 6, '#2a4a78'), ground(124, '#1a2e50'),
    path('M50 140V132H150V140ZM62 132V126H138V132ZM74 126V122H126V126Z', '#2a4068'), stroke('M50 132H150M62 126H138M74 122H126', 0.8, '#bfeaff', 'opacity=".8"'),
    pool('lift', x, 120, 30, '#bfeaff', 0.6),
    g('filter="url(#rim)"', [path(halo, SIL), fig(b), path(mantle, SIL), path(crest, SIL), stroke(st.d, 2.4), path(balance, SIL), stroke(chains, 0.6)]),
    path(`M${r1(hx - u * 0.42)} ${r1(hy - u * 0.1)}h${r1(u * 0.3)}l${r1(-u * 0.05)} ${r1(u * 0.14)}Z M${r1(hx + u * 0.42)} ${r1(hy - u * 0.1)}h${r1(-u * 0.3)}l${r1(u * 0.05)} ${r1(u * 0.14)}Z`, '#bfeaff'),
    pool('pl', pl[0], pl[1] - 4, 12, '#ffd860', 0.9), circ(pl[0], pl[1] - 3.6, 2.8, '#fff4c0'), rays(pl[0], pl[1] - 3.6, 3.6, 6.4, 8, '#ffe890', 0.6, 0.9),
    pool('pr', pr[0], pr[1] - 4, 12, '#6ac8ff', 0.9), path(`M${r1(pr[0])} ${r1(pr[1] - 8.5)}Q${r1(pr[0] + 3)} ${r1(pr[1] - 4)} ${r1(pr[0])} ${r1(pr[1] - 1.6)}Q${r1(pr[0] - 3)} ${r1(pr[1] - 4)} ${r1(pr[0])} ${r1(pr[1] - 8.5)}Z`, '#c8f0ff'),
    pool('lh', lx, ly - 10, 18, '#6ac8ff', 0.85), glowGlyph(lx, ly - 11, 8, '#bfeaff', 6),
    runes([[24, 28, 0.7], [176, 30, 0.7, 10], [20, 96, 0.6], [182, 92, 0.6]], '#ffd860', '#fff8e0'),
    sparkles(R, 14, 10, 0, 190, 110, '#ffffff', 1.8),
  ]);
}

/** WU planeswalker 7: a celestial navigator in a tricorn hat and long tail-coat stands at the prow of a flying ship, both hands gripping the spokes of a great glowing wheel of stars, steering a river of stars across a night sky laced with golden constellations. */
export function pwu7() {
  const R = rng(97607);
  const W = [100, 76], wr = 15;
  const atW = (deg) => [W[0] + Math.cos((deg * Math.PI) / 180) * wr, W[1] + Math.sin((deg * Math.PI) / 180) * wr];
  const b0 = hero(100, 112, 74, { build: 1.0, stance: 0.9 }), u0 = b0.unit, shL = [100 - u0 * 1.15 * 0.92, b0.shoulderY + u0 * 0.25], shR = [100 + u0 * 1.15 * 0.92, b0.shoulderY + u0 * 0.25];
  const hL = atW(200), hR = atW(-55);
  const b = hero(100, 112, 74, { build: 1.0, stance: 0.9, armL: [1.0, 1.1, (shL[0] - hL[0]) / u0, (hL[1] - shL[1]) / u0], armR: [1.0, 0.3, (hR[0] - shR[0]) / u0, (hR[1] - shR[1]) / u0] });
  const u = b.unit, x = b.head[0], [hx, hy] = b.head;
  const hat = `M${r1(hx - u * 1.4)} ${r1(hy - u * 0.3)}Q${r1(hx - u * 0.6)} ${r1(hy - u * 0.2)} ${r1(hx)} ${r1(hy - u * 0.05)}Q${r1(hx + u * 0.6)} ${r1(hy - u * 0.2)} ${r1(hx + u * 1.4)} ${r1(hy - u * 0.3)}Q${r1(hx + u * 0.9)} ${r1(hy - u * 0.9)} ${r1(hx + u * 0.5)} ${r1(hy - u * 1.15)}Q${r1(hx)} ${r1(hy - u * 1.5)} ${r1(hx - u * 0.5)} ${r1(hy - u * 1.15)}Q${r1(hx - u * 0.9)} ${r1(hy - u * 0.9)} ${r1(hx - u * 1.4)} ${r1(hy - u * 0.3)}Z`
    + taper([[hx + u * 0.4, hy - u * 1.1, u * 0.2], [hx + u * 1.2, hy - u * 1.7, u * 0.28], [hx + u * 2.0, hy - u * 1.8, u * 0.06]]);
  const coat = smooth([[x - u * 0.7, b.waistY - u * 0.4], [x - u * 1.0, b.hipY], [x - u * 2.2, b.ground - u * 0.6, 0], [x - u * 0.9, b.hipY + u * 1.4], [x - u * 0.2, b.hipY + u * 0.5], [x + u * 0.2, b.hipY + u * 0.5], [x + u * 0.9, b.hipY + u * 1.4], [x + u * 2.4, b.ground - u * 0.9, 0], [x + u * 1.0, b.hipY], [x + u * 0.7, b.waistY - u * 0.4]]);
  const hull = 'M24 112H170L192 100L188 106L176 124Q130 136 60 132Q36 128 24 112Z';
  const rail = 'M24 112V106M40 112V106M56 112V106M140 112V106M156 112V106M172 110V104M22 106H174L190 96';
  const spokes = Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2 + 0.2; return `M${r1(W[0] + Math.cos(a) * 3)} ${r1(W[1] + Math.sin(a) * 3)}L${r1(W[0] + Math.cos(a) * (wr + 5))} ${r1(W[1] + Math.sin(a) * (wr + 5))}`; }).join('');
  const knobs = Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2 + 0.2; return sparkle(W[0] + Math.cos(a) * (wr + 6), W[1] + Math.sin(a) * (wr + 6), 2.6); }).join('');
  const river = (() => { let d = ''; const pts = []; for (let i = 0; i <= 40; i++) { const t = i / 40; pts.push([W[0] + 20 + t * 90 - Math.sin(t * 3) * 10, W[1] - 10 - t * 70 + Math.sin(t * 6) * 6]); } return smooth(pts, false); })();
  const stars = [[22, 18], [38, 30], [30, 46], [52, 22], [160, 20], [176, 36], [186, 16], [150, 44]];
  return svg(defsWU([[0, '#020820'], [0.6, '#0e2a5e'], [0.9, '#3a5a8a'], [1, '#c0a070']]), [
    rect('url(#sky)'), specks(R, 120, 0, 0, 200, 110, '#ffffff', 0.2, 0.9), vortex(100, 60, 110, '#3a6ab0', 6, 0.7),
    `<g filter="url(#glow)" opacity=".4">${glyph(100, 70, 58, '#6ac8ff', 12)}</g>`, glyph(100, 70, 58, '#8ad0ff', 12),
    stroke('M22 18L38 30L30 46M38 30L52 22M160 20L176 36L186 16M176 36L150 44', 0.6, '#ffe8a0', 'opacity=".75"'), ...stars.map(([sx, sy]) => path(sparkle(sx, sy, 2.4), '#fff4c8')),
    stroke(river, 9, '#6ac8ff', 'opacity=".35" filter="url(#smoke)"'), glowLine(river, 0.8, '#8ad8ff', '#e8f8ff', 0.5), specks(R, 50, 118, 4, 200, 70, '#ffffff', 0.4, 1.2),
    path(cloud(20, 128, 34) + cloud(180, 132, 36), '#3a5480', 'opacity=".8"'),
    g('filter="url(#rim)"', [path(hull, SIL), stroke(rail, 1.2), fig(b), path(coat, SIL), path(hat, SIL)]),
    stroke('M60 124Q110 128 172 118', 0.8, '#ffd890', 'opacity=".7"'),
    pool('wh', W[0], W[1], 30, '#8ad8ff', 0.6), `<circle cx="${W[0]}" cy="${W[1]}" r="${wr}" fill="none" stroke="#6ac8ff" stroke-width="4" opacity=".55" filter="url(#glow)"/>`,
    `<circle cx="${W[0]}" cy="${W[1]}" r="${wr}" fill="none" stroke="#e8f8ff" stroke-width="1.2"/>`, stroke(spokes, 0.8, '#bfeaff'), path(knobs, '#ffe890'), circ(W[0], W[1], 2.6, '#fff4c8'),
    ...[hL, hR].map(([px, py]) => path(`M${r1(px - 1.6)} ${r1(py)}a1.6 1.8 0 1 0 3.2 0a1.6 1.8 0 1 0 -3.2 0Z`, SIL)),
    runes([[20, 76, 0.6], [180, 80, 0.6, 10], [70, 10, 0.5]], '#ffd860', '#fff8e0'),
    sparkles(R, 14, 0, 0, 200, 100, '#ffffff', 1.8),
  ]);
}

/** WU planeswalker 8+: a colossal sky-empress in a sweeping gown stands above the clouds over a tiny city, a ring of small floating citadels orbiting the spiked circlet on her head, her scepter lifted high in one hand and her other palm raised to the side, as golden rays and blue rune-rings flood the whole sky. */
export function pwu8() {
  const R = rng(97608);
  const b = hero(100, 126, 92, { build: 1.0, robe: 1, armL: [1.0, -1.0, 1.3, -2.1], armR: [1.2, 0.6, 2.5, 0.8] });
  const u = b.unit, x = b.head[0], [hx, hy] = b.head, [rx, ry] = b.hands.R, sc = shaft(b.hands.L, -96, 16, 12), [tx, ty] = sc.top;
  const circlet = `M${r1(hx - u * 0.52)} ${r1(hy - u * 0.2)}L${r1(hx - u * 0.55)} ${r1(hy - u * 0.75)}L${r1(hx - u * 0.3)} ${r1(hy - u * 0.5)}L${r1(hx - u * 0.15)} ${r1(hy - u * 1.0)}L${r1(hx)} ${r1(hy - u * 0.6)}L${r1(hx + u * 0.15)} ${r1(hy - u * 1.0)}L${r1(hx + u * 0.3)} ${r1(hy - u * 0.5)}L${r1(hx + u * 0.55)} ${r1(hy - u * 0.75)}L${r1(hx + u * 0.52)} ${r1(hy - u * 0.2)}Z`;
  const gown = smooth([[x - u * 0.8, b.waistY], [x - u * 2.2, b.ground - u * 0.6], [x - u * 3.6, b.ground + u * 0.2, 0], [x, b.ground + u * 0.1], [x + u * 3.4, b.ground + u * 0.2, 0], [x + u * 2.2, b.ground - u * 0.6], [x + u * 0.8, b.waistY]]);
  const O = [hx, hy - u * 0.6], orx = u * 4.3, ory = u * 1.0;
  const cits = [0.55, 2.6, 4.4, 5.1].map((a) => { return { x: O[0] + Math.cos(a) * orx, y: O[1] + Math.sin(a) * ory, s: 0.8 + Math.sin(a) * 0.15, front: Math.sin(a) > 0.01 }; });
  const citSet = (front) => cits.filter((c) => c.front === front).map((c) => citadel(c.x, c.y - 2, c.s)).join('');
  const orbit = (front) => `<path d="M${r1(O[0] - orx)} ${r1(O[1])}A${r1(orx)} ${r1(ory)} 0 0 ${front ? 0 : 1} ${r1(O[0] + orx)} ${r1(O[1])}" fill="none" stroke="#ffe890" stroke-width="1" opacity=".9"/>`;
  const town = 'M-6 146V132h5v-5h4v5h6v-8l3 -5 3 5v8h6v-3h5v3h8v14ZM150 146V134h6v-4h5v4h6v-9l3 -5 3 5v9h6v-3h5v3h12v12Z';
  return svg(defsWU([[0, '#04103a'], [0.45, '#2a5aa8'], [0.8, '#e0c088'], [1, '#fff0c0']]), [
    rect('url(#sky)'), pool('em', hx, hy, 110, '#fff0c0', 0.55), rays(hx, hy, 20, 170, 40, '#fff4c8', 1.4, 0.35),
    flatGlyph(100, 70, 96, 0.3, '#bfeaff', 18), `<g filter="url(#glow)" opacity=".5">${flatGlyph(100, 70, 96, 0.3, '#6ac8ff', 18)}</g>`, flatGlyph(100, 40, 70, 0.3, '#ffe890', 14),
    g('opacity=".6"', [path(citadel(22, 34, 1.3) + citadel(178, 26, 1.1) + citadel(186, 78, 0.8), '#2a4a7a')]),
    path(cloud(20, 120, 40) + cloud(180, 118, 44) + cloud(100, 134, 70), '#eef4fa', 'opacity=".85"'),
    g('filter="url(#rimU)"', [path(town, SIL)]), path('M2 136h2v2h-2ZM18 130h2v2h-2ZM160 138h2v2h-2ZM176 130h2v2h-2Z', '#ffd890'),
    orbit(false), g('filter="url(#rimU)"', [path(citSet(false), SIL)]),
    g('filter="url(#rim)"', [path(gown, SIL), fig(b), path(circlet, SIL), stroke(sc.d, 2.2), circ(tx, ty - 2, 3.4, SIL), path(`M${r1(tx - 4)} ${r1(ty - 4)}L${r1(tx)} ${r1(ty - 12)}L${r1(tx + 4)} ${r1(ty - 4)}Z`, SIL)]),
    orbit(true), g('filter="url(#rimU)"', [path(citSet(true), SIL)]),
    path(cits.map((c) => `M${r1(c.x - 5.4 * c.s)} ${r1(c.y - 7 * c.s)}h1v1.2h-1ZM${r1(c.x - 0.5)} ${r1(c.y - 9 * c.s)}h1v1.4h-1ZM${r1(c.x + 4.6 * c.s)} ${r1(c.y - 7 * c.s)}h1v1.2h-1Z`).join(''), '#ffd890'),
    pool('sc', tx, ty - 6, 20, '#fff4c0', 0.95), path(sparkle(tx, ty - 8, 6), '#ffffff'),
    pool('rh', rx + 2, ry - 6, 22, '#6ac8ff', 0.9), glowGlyph(rx + 2, ry - 8, 7, '#e8f8ff', 6),
    runes([[30, 60, 0.7], [170, 56, 0.7, 10], [40, 96, 0.6], [164, 98, 0.6], [100, 8, 0.6]], '#ffd860', '#fff8e0'),
    sparkles(R, 24, 0, 0, 200, 120, '#ffffff', 2),
  ]);
}

export { hero, dot, shaft, cape, pauldrons, soldier, glowLine, runes, fireball, citadel, isle };
