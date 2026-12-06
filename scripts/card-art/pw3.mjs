// Planeswalkers, part 3: two-color black-green, black-red, red-green and blue-black heroes who walk between worlds, one champion per cost.
import { svg, lin, blur, rect, path, g, circ, ridge, peaks, pine, oak, fern, specks, smooth, rimFilter, rng, between, r1, sparkle, solid, blobPath, flame } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { cloud, astride } from './pairs1.mjs';
import { blade, horns, fireGrad, flames } from './pairs2.mjs';
import { SIL, pool, fig, stroke, bolt, zap, beam, glyph, vortex, rays, sparkles } from './spellkit.mjs';

const base = (stops, rimC, extra = []) => [lin('sky', stops), fireGrad(), rimFilter('rim', rimC, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), ...extra];
const defsBG = (stops, extra) => base(stops ?? [[0, '#0a0614'], [0.5, '#3a1a4e'], [1, '#4a6a24']], '#d4ffb4', extra);
const defsBR = (stops, extra) => base(stops ?? [[0, '#0c0410'], [0.5, '#46102e'], [1, '#c8441c']], '#ffc4a8', extra);
const defsRG = (stops, extra) => base(stops ?? [[0, '#12301a'], [0.5, '#6a5a1e'], [1, '#f0902a']], '#ffe8a8', extra);
const defsUB = (stops, extra) => base(stops ?? [[0, '#04061a'], [0.5, '#24205e'], [1, '#3a6aa8']], '#c4dcff', extra);
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);

/* ------------------------------------------------------------------ hero parts */

const hero = (x, gy, h, o = {}) => biped({ x, ground: gy, h, build: 1, stance: 0.8, ...o });
const cowl = (b, dir = 1) => { const u = b.unit, [hx, hy] = b.head, d = dir; return smooth([[hx - d * u * 0.4, hy + u * 0.7], [hx - d * u * 0.85, hy - u * 0.05], [hx - d * u * 0.4, hy - u * 0.95], [hx + d * u * 0.45, hy - u * 0.7], [hx + d * u * 0.78, hy + u * 0.05], [hx + d * u * 0.35, hy + u * 0.6]]); };
const cape = (b, dir = -1, spread = 1, lift = 0) => {
  const u = b.unit, x = b.head[0], s = b.shoulderY + u * 0.1, gy = b.ground, m = (s + gy) / 2;
  const out = (k) => dir * spread * u * k;
  return smooth([[x - u * 0.9, s], [x - u * 1.3 + Math.min(0, out(1.2)), m - lift * u * 0.5], [x - u * 1.4 + Math.min(0, out(2.6)), gy - u * 0.3 - lift * u * 1.6, 0], [x + out(1.2), gy - lift * u * 1.4], [x + u * 1.4 + Math.max(0, out(2.6)), gy - u * 0.3 - lift * u * 1.6, 0], [x + u * 1.3 + Math.max(0, out(1.2)), m - lift * u * 0.5], [x + u * 0.9, s]]);
};
const dome = (b, k = 1) => { const u = b.unit, [hx, hy] = b.head; return `M${r1(hx - u * 0.48)} ${r1(hy + u * 0.3)}V${r1(hy - u * 0.15)}Q${r1(hx)} ${r1(hy - u * 0.95 * k)} ${r1(hx + u * 0.48)} ${r1(hy - u * 0.15)}V${r1(hy + u * 0.3)}Z`; };
const hair = (b, dir = -1, len = 2, k = 1) => { const u = b.unit, [hx, hy] = b.head; return smooth([[hx - u * 0.45, hy - u * 0.1], [hx - u * 0.2, hy - u * 0.6], [hx + u * 0.3, hy - u * 0.58], [hx + u * 0.5, hy - u * 0.1], [hx + u * 0.45 + dir * u * 0.3 * k, hy + u * len * 0.6], [hx + dir * u * 1.4 * k, hy + u * len, 0], [hx + dir * u * 0.9 * k, hy + u * len * 0.5], [hx - u * 0.5, hy + u * 0.5]]); };
const beard = (b, k = 1) => { const u = b.unit, [hx, hy] = b.head; return smooth([[hx - u * 0.5, hy + u * 0.1], [hx + u * 0.5, hy + u * 0.1], [hx + u * 0.42 * k, hy + u * 1.3 * k], [hx, hy + u * 2.0 * k, 0], [hx - u * 0.42 * k, hy + u * 1.3 * k]]); };
/** A straight shaft through point p at angle deg (toward the top end), reaching `up` beyond and `down` behind. */
const shaft = (p, deg, up, down) => { const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return { d: `M${r1(p[0] - c * down)} ${r1(p[1] - s * down)}L${r1(p[0] + c * up)} ${r1(p[1] + s * up)}`, top: [p[0] + c * up, p[1] + s * up], low: [p[0] - c * down, p[1] - s * down] }; };
/** A shape drawn around (0,0) pointing up, placed at p and turned to face along deg. */
const at = (d, p, deg, s = 1, fill = SIL, extra = '') => `<path d="${d}" fill="${fill}" transform="translate(${r1(p[0])} ${r1(p[1])}) rotate(${r1(deg + 90)}) scale(${s})" ${extra}/>`;
const glowLine = (d, w, glowC, core, op = 0.55) => stroke(d, w * 3, glowC, `opacity="${op}" filter="url(#glow)"`) + stroke(d, w, core);
/** A spell glow mixing two colors, with a white-hot core. */
const orb2 = (id, x, y, r, c1, c2) => pool(id + 'a', x - r * 0.18, y + r * 0.05, r, c1, 0.9) + pool(id + 'b', x + r * 0.2, y - r * 0.08, r * 0.75, c2, 0.85) + circ(x, y, r * 0.16, '#ffffff');
const flatRing = (cx, cy, r, sq, glowC, core, n = 8) => `<g transform="translate(${cx} ${cy}) scale(1 ${sq})"><g filter="url(#glow)" opacity=".9">${glyph(0, 0, r, glowC, n)}</g>${glyph(0, 0, r, core, n)}</g>`;
const leaf = (x, y, s, a) => { const tx = x + Math.cos(a) * s, ty = y + Math.sin(a) * s, mx = (x + tx) / 2, my = (y + ty) / 2, nx = -Math.sin(a) * s * 0.32, ny = Math.cos(a) * s * 0.32; return `M${r1(x)} ${r1(y)}Q${r1(mx + nx)} ${r1(my + ny)} ${r1(tx)} ${r1(ty)}Q${r1(mx - nx)} ${r1(my - ny)} ${r1(x)} ${r1(y)}Z`; };
const leaves = (R, n, x0, y0, x1, y1, s) => Array.from({ length: n }, () => leaf(between(R, x0, x1), between(R, y0, y1), between(R, s * 0.6, s), between(R, 0, Math.PI * 2))).join('');
const capD = (x, top, w) => `M${r1(x - w / 2)} ${r1(top)}Q${r1(x - w * 0.48)} ${r1(top - w * 0.5)} ${r1(x)} ${r1(top - w * 0.52)}Q${r1(x + w * 0.48)} ${r1(top - w * 0.5)} ${r1(x + w / 2)} ${r1(top)}Q${r1(x)} ${r1(top - w * 0.1)} ${r1(x - w / 2)} ${r1(top)}Z`;
const stemD = (x, gy, h, w, lean = 0) => taper([[x, gy, w * 0.24], [x + lean * 0.5, gy - h * 0.5, w * 0.16], [x + lean, gy - h, w * 0.14]]);
const shroom = (x, gy, h, w, col, lean = 0) => path(stemD(x, gy, h, w, lean), '#1a1222') + path(capD(x + lean, gy - h, w), col, 'filter="url(#glow)" opacity=".7"') + path(capD(x + lean, gy - h, w), col, `stroke="${SIL}" stroke-width=".6"`) + circ(x + lean - w * 0.18, gy - h - w * 0.3, w * 0.05, '#f4ffe0') + circ(x + lean + w * 0.14, gy - h - w * 0.36, w * 0.04, '#f4ffe0');
const skullD = (x, y, s) => `M${r1(x - 6 * s)} ${r1(y)}a${r1(6 * s)} ${r1(6 * s)} 0 1 1 ${r1(12 * s)} 0v${r1(3 * s)}l${r1(-2 * s)} ${r1(2 * s)}h${r1(-8 * s)}l${r1(-2 * s)} ${r1(-2 * s)}Z`;
const skull = (x, y, s, bone = '#d8ccb0', glow = '#8aff5a') => path(skullD(x, y, s), bone, `stroke="${SIL}" stroke-width=".8"`) + `<g fill="${SIL}"><ellipse cx="${r1(x - 2.4 * s)}" cy="${r1(y + 0.4 * s)}" rx="${r1(1.6 * s)}" ry="${r1(2 * s)}"/><ellipse cx="${r1(x + 2.4 * s)}" cy="${r1(y + 0.4 * s)}" rx="${r1(1.6 * s)}" ry="${r1(2 * s)}"/></g>` + circ(x - 2.4 * s, y + 0.6 * s, 0.6 * s, glow) + circ(x + 2.4 * s, y + 0.6 * s, 0.6 * s, glow) + stroke(`M${r1(x - 3 * s)} ${r1(y + 3.4 * s)}v${r1(1.4 * s)}M${r1(x - s)} ${r1(y + 3.4 * s)}v${r1(1.6 * s)}M${r1(x + s)} ${r1(y + 3.4 * s)}v${r1(1.6 * s)}M${r1(x + 3 * s)} ${r1(y + 3.4 * s)}v${r1(1.4 * s)}`, 0.5 * s, SIL);
const tomb = (x, gy, w, h, a = 0, fill = SIL) => path(`M${r1(x - w / 2)} ${gy}V${r1(gy - h + w / 2)}a${r1(w / 2)} ${r1(w / 2)} 0 0 1 ${r1(w)} 0V${gy}Z`, fill, `transform="rotate(${a} ${x} ${gy})"`);
const deadTree = (x, gy, h, fill, dir = 1) => path(taper([[x, gy, h * 0.1], [x + dir * h * 0.05, gy - h * 0.6, h * 0.06], [x - dir * h * 0.05, gy - h, h * 0.02]]) + taper([[x + dir * h * 0.04, gy - h * 0.5, h * 0.04], [x + dir * h * 0.25, gy - h * 0.7, h * 0.025], [x + dir * h * 0.35, gy - h * 0.72, h * 0.012]]) + taper([[x, gy - h * 0.7, h * 0.03], [x - dir * h * 0.2, gy - h * 0.86, h * 0.018], [x - dir * h * 0.24, gy - h * 0.95, h * 0.01]]), fill);
const house = (x, gy, w, h) => `M${r1(x)} ${r1(gy)}V${r1(gy - h)}L${r1(x + w / 2)} ${r1(gy - h - w * 0.5)}L${r1(x + w)} ${r1(gy - h)}V${r1(gy)}Z`;
const wolfP = (x, y, s, flip = 1) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">${solid(smooth([[-28, 0], [-24, -9], [-8, -12], [6, -12], [16, -6], [12, 4], [-10, 6], [-24, 5]]) + taper([[10, -8, 9], [20, -14, 7]]) + 'M16 -20L24 -22L32 -18L38 -15L32 -11L38 -9L28 -7L18 -11Z' + 'M18 -20l1 -8 5 6ZM22 -21l3 -7 3 6Z' + taper([[10, 0, 6], [18, 4, 4.4], [26, 4, 3.4], [32, 6, 2.6]]) + taper([[6, 2, 6], [12, 10, 4.4], [12, 18, 3.4], [16, 20, 2.6]]) + taper([[-20, 2, 7], [-26, 10, 5], [-22, 18, 3.6], [-26, 20, 2.6]]) + taper([[-16, 4, 7], [-26, 8, 5], [-36, 8, 3.6], [-42, 10, 2.6]]) + smooth([[-24, -4], [-36, -12], [-50, -8], [-42, 0], [-28, 2]]), SIL)}</g>`;
const boarS = (x, y, s, flip = 1) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">${solid(smooth([[-24, 2], [-24, -8], [-14, -16], [0, -18], [12, -16], [20, -10], [20, 2], [-16, 6]]) + 'M16 -12L28 -10L36 -6L38 0L30 2L18 2Z' + 'M18 -14l-2 -6 5 3Z' + 'M-16 -14l2 -6 3 5 2 -6 3 5 2 -6 3 5 2 -6 3 5 2 -5 3 5Z' + taper([[14, 2, 4.4], [14, 10, 3.2], [16, 16, 2.4]]) + taper([[8, 3, 4.4], [6, 10, 3.2], [6, 16, 2.4]]) + taper([[-14, 2, 5], [-18, 10, 3.4], [-20, 16, 2.4]]) + taper([[-8, 4, 5], [-8, 10, 3.4], [-8, 16, 2.4]]) + taper([[-22, -2, 1.6], [-28, 0, 1]]), SIL)}</g>`;
const boarTusk = (x, y, s, flip = 1) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})"><path d="M30 0q8 -2 6 -12q4 10 -4 14Z" fill="#f0e8d0" stroke="${SIL}" stroke-width=".4"/><circle cx="31" cy="-7" r="1" fill="#ffcf5a"/></g>`;
const rex = (x, y, s, flip = 1) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">${solid(smooth([[-30, -30], [-12, -40], [8, -44], [22, -42], [26, -32], [14, -22], [-10, -18], [-30, -22]]) + 'M14 -42L20 -54L36 -62L54 -60L58 -54L42 -52L36 -50L52 -46L54 -42L38 -41L24 -32Z' + 'M20 -55l3 -5 4 3Z' + taper([[-26, -28, 14], [-48, -30, 9], [-72, -26, 4.4], [-92, -18, 1.4]]) + taper([[-4, -28, 16], [4, -12, 9], [-4, 2, 6], [2, 12, 5]]) + 'M-4 11L12 11L16 15L-6 15Z' + taper([[-16, -26, 14], [-24, -10, 8], [-16, 3, 5.4], [-22, 12, 4.4]]) + 'M-30 11L-16 11L-12 15L-32 15Z' + taper([[18, -34, 3.4], [26, -28, 2.2], [28, -24, 1.4]]) + 'M-10 -42l3 -5 3 4 3 -5 3 4 3 -5 3 4Z', SIL)}${path('M37 -51L52 -47L52 -43L38 -43Z', '#ff5a2a', 'opacity=".7" filter="url(#soft)"')}${path('M38 -52l1.2 2.6l1.2 -2.6M42 -51.6l1.2 2.6l1.2 -2.6M46 -51l1.2 2.6l1.2 -2.6M40 -41.4l1.2 -2.6l1.2 2.6M44 -41.4l1.2 -2.6l1.2 2.6', '#f0e8d0')}${circ(40, -57, 1.4, '#ffd04a')}</g>`;
/** A tiny soldier with a helmet, a shield and a spear, for scale. */
const soldier = (x, gy, h, fill = SIL) => { const b = biped({ x, ground: gy, h, build: 1.15, stance: 0.5, armL: [0.3, 1.0, 0.7, 1.6], armR: [0.4, 0.4, 0.7, -0.4] }); const u = b.unit, [hx, hy] = b.head; return `<g fill="${fill}">${b.far}${b.near}</g>` + path(`M${r1(hx - u * 0.6)} ${r1(hy + u * 0.6)}V${r1(hy - u * 0.3)}Q${r1(hx)} ${r1(hy - u * 1.1)} ${r1(hx + u * 0.6)} ${r1(hy - u * 0.3)}V${r1(hy + u * 0.6)}Z`, fill) + stroke(`M${r1(b.hands.R[0])} ${r1(b.hands.R[1] + u * 1.6)}V${r1(b.hands.R[1] - u * 2.6)}`, Math.max(0.5, u * 0.18), fill) + circ(b.hands.L[0] - u * 0.2, b.hands.L[1] - u * 0.3, u * 0.75, fill); };
/** A crow in flight: spread wings, wedge tail and a sharp beak. */
const crow = (x, y, s, dir = 1) => `<path d="M-10 -2Q-5 -7 -1 -1Q3 -8 9 -4Q4 -2 1 1L2.4 4.4L0 3.6L-1.8 4.6L-1.2 1Q-5 -1 -10 -2ZM0 -1.4L2 -3L4.6 -2.4L1.6 -1Z" fill="${SIL}" transform="translate(${x} ${y}) scale(${s * dir} ${s})"/>`;
const fireball = (x, y, r) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r * 1.8)}" fill="#ff8a2a" opacity=".35" filter="url(#glow)"/><circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="url(#fire)"/><circle cx="${r1(x - r * 0.2)}" cy="${r1(y - r * 0.2)}" r="${r1(r * 0.45)}" fill="#fff6c4"/>`;

/* ------------------------------------------------------------------ black-green */

/** BG planeswalker 0: a small young rot-druid in a leaf-tipped cowl leans on a crooked walking stick at dusk, a single tiny glowing mushroom sprouting from her open palm beside a mossy rotting log. */
export function pbg0() {
  const R = rng(97500);
  const b = hero(100, 124, 60, { build: 0.9, robe: 1, armL: [0.5, 1.1, 0.9, 2.2], armR: [1.0, 0.5, 1.9, -0.1] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R, st = shaft(b.hands.L, -94, 9, 34);
  const lcowl = cowl(b, 1) + taper([[hx, hy - u * 0.8, u * 0.16], [hx + u * 0.15, hy - u * 1.3, u * 0.12], [hx + u * 0.45, hy - u * 1.6, u * 0.08]]) + leaf(hx + u * 0.12, hy - u * 1.25, u * 0.75, -2.7) + leaf(hx + u * 0.3, hy - u * 1.45, u * 0.65, -0.4);
  return svg(defsBG([[0, '#120a22'], [0.55, '#43285a'], [1, '#7a8a48']]), [
    rect('url(#sky)'), ...[[16, 128, 52], [38, 128, 40], [168, 128, 50], [190, 128, 40]].map(([x, y, h]) => oak(R, x, y, h, '#24183a')).join(''),
    ridge(R, 118, 2, 6, '#2e2440'), ground(124, '#1a1424'),
    path('M128 124V112Q128 110 132 110H180V124Z', '#2a2030') + `<ellipse cx="180" cy="117" rx="4" ry="7" fill="#3a2c40" stroke="#5a4a60" stroke-width=".6"/>` + stroke('M136 115h30M140 120h24', 0.6, '#3e3048'), shroom(150, 112, 5, 7, '#9a7aff'), shroom(160, 112, 7, 9, '#7ad84a', 1), shroom(170, 113, 4, 6, '#9a7aff'),
    shroom(42, 124, 5, 7, '#7ad84a'), shroom(52, 124, 3, 5, '#9a7aff'),
    pool('m', rx, ry - 5, 16, '#a8ff7a', 0.55), pool('v', rx + 3, ry - 6, 10, '#c89aff', 0.6),
    g('filter="url(#rim)"', [fig(b), path(lcowl, SIL), stroke(st.d, 1.6), path(stemD(rx, ry - 1, 4, 6), SIL)]),
    path(capD(rx, ry - 5, 6), '#b8ff8a', `stroke="${SIL}" stroke-width=".5"`), circ(rx - 1, ry - 7, 0.5, '#f4ffe0'),
    sparkles(R, 6, rx - 14, ry - 24, rx + 14, ry - 6, '#e4ffd0', 1.2), specks(R, 22, 10, 40, 190, 120, '#d8b0ff', 0.3, 0.9), specks(R, 16, 10, 60, 190, 120, '#c8ff9a', 0.3, 0.9),
  ]);
}

/** BG planeswalker 3: a fungus queen crowned with a broad mushroom-cap hat stands in a long gown among towering glowing toadstools, one hand lifting a cloud of violet and green spores, the other holding a mushroom-topped scepter. */
export function pbg3() {
  const R = rng(97503);
  const b = hero(100, 128, 86, { build: 0.95, robe: 1, armL: [1.1, 0.2, 2.0, -0.9], armR: [0.9, 0.8, 1.3, 1.6] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, sc = shaft(b.hands.R, -90, 20, 36);
  const cap = capD(hx, hy - u * 0.35, u * 2.7);
  const swirl = `M${r1(lx)} ${r1(ly - 2)}C${r1(lx - 6)} ${r1(ly - 16)} ${r1(lx - 26)} ${r1(ly - 12)} ${r1(lx - 22)} ${r1(ly - 24)}C${r1(lx - 18)} ${r1(ly - 34)} ${r1(lx - 4)} ${r1(ly - 30)} ${r1(lx - 10)} ${r1(ly - 40)}`;
  return svg(defsBG(), [
    rect('url(#sky)'), pool('bg', 100, 70, 90, '#6a3a8a', 0.35),
    shroom(26, 128, 64, 46, '#8a5ae0', -4), shroom(178, 128, 56, 42, '#5ac04a', 4), shroom(52, 128, 30, 22, '#5ac04a', 2), shroom(152, 128, 28, 20, '#8a5ae0', -2),
    ground(128, '#140e1c'), path('M-6 128H206V131H-6Z', '#3a2a4a'),
    pool('sp', lx - 10, ly - 18, 30, '#b08aff', 0.6), pool('sp2', lx - 16, ly - 24, 20, '#8aff6a', 0.45),
    g('filter="url(#rim)"', [fig(b), path(hair(b, 1, 2.2, 0.8), SIL), path(cap, SIL), stroke(sc.d, 2), path(capD(sc.top[0], sc.top[1] + 1, 9), SIL)]),
    circ(hx - u * 0.6, hy - u * 1.0, u * 0.12, '#c8ff9a'), circ(hx + u * 0.2, hy - u * 1.25, u * 0.1, '#d8b0ff'), circ(hx + u * 0.8, hy - u * 0.8, u * 0.12, '#c8ff9a'),
    pool('sct', sc.top[0], sc.top[1] - 2, 10, '#a8ff7a', 0.9), circ(sc.top[0], sc.top[1] - 2, 1.2, '#f4ffe0'),
    glowLine(swirl, 1, '#b08aff', '#f0e4ff'), specks(R, 30, lx - 34, ly - 44, lx + 6, ly, '#c8ff9a', 0.4, 1.3), specks(R, 26, lx - 34, ly - 44, lx + 6, ly, '#e0c8ff', 0.4, 1.2),
    specks(R, 30, 0, 10, 200, 120, '#d8c0ff', 0.2, 0.8),
  ]);
}

/** BG planeswalker 4: a gravedigger-shaman in a horned beast-skull helm and long coat leans on his spade sunk in a fresh grave mound, his other arm raised high as green and violet spirit wisps rise from the graveyard toward his hand. */
export function pbg4() {
  const R = rng(97504);
  const b = hero(96, 124, 86, { build: 1.1, stance: 1.0, armL: [0.8, 1.0, 1.1, 1.9], armR: [1.0, -0.7, 1.4, -2.2] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R, sp = shaft(b.hands.L, -78, 10, 42);
  const ram = dome(b) + [-1, 1].map((d) => taper([[hx + d * u * 0.35, hy - u * 0.55, u * 0.5], [hx + d * u * 1.05, hy - u * 0.8, u * 0.45], [hx + d * u * 1.5, hy - u * 0.15, u * 0.36], [hx + d * u * 1.25, hy + u * 0.5, u * 0.26], [hx + d * u * 0.85, hy + u * 0.35, u * 0.14]])).join('');
  const spade = at('M-3.6 -1h7.2v7q-3.6 5 -7.2 0Z', sp.low, -78 + 180, 1);
  const wisp = (x0, y0, k) => `M${x0} ${y0}C${r1(x0 + k * 8)} ${r1(y0 - 20)} ${r1(x0 - k * 10)} ${r1(y0 - 34)} ${r1((x0 + rx) / 2)} ${r1((y0 + ry) / 2 - 10)}S${r1(rx + 6)} ${r1(ry + 2)} ${r1(rx)} ${r1(ry - 2)}`;
  return svg(defsBG([[0, '#0a0818'], [0.55, '#2e2048'], [1, '#56703a']]), [
    rect('url(#sky)'), circ(160, 30, 12, '#e8f4d8', 'filter="url(#glow)"'), circ(160, 30, 9, '#f4ffe8'),
    deadTree(22, 120, 70, '#1e1630', 1), deadTree(186, 118, 54, '#1e1630', -1),
    ground(124, '#16101e'), ...[[130, 124, 9, 16, 6], [152, 124, 10, 20, -4], [176, 124, 8, 14, 8], [40, 124, 9, 15, -8], [18, 124, 8, 12, 4]].map(([x, y, w, h, a]) => tomb(x, y, w, h, a, '#2a2238')).join(''),
    pool('h', rx, ry - 4, 22, '#b8ff9a', 0.6),
    g('filter="url(#rim)"', [path(cape(b, -1, 0.15), SIL), fig(b), path(ram, SIL), stroke(sp.d, 2), spade]),
    path('M30 126Q42 112 60 113Q74 114 82 126Z', '#2c2234'), stroke('M38 120q10 -5 22 -4', 0.6, '#5a4a68'),
    circ(hx - u * 0.18, hy - u * 0.05, u * 0.1, '#b8ff7a'), circ(hx + u * 0.18, hy - u * 0.05, u * 0.1, '#b8ff7a'),
    glowLine(wisp(152, 116, 1), 0.9, '#8aff5a', '#e8ffd8'), glowLine(wisp(132, 118, -1), 0.8, '#b08aff', '#f0e4ff'), glowLine(wisp(176, 118, -1), 0.7, '#b08aff', '#f0e4ff'),
    path(sparkle(rx, ry - 3, 4), '#ffffff'), specks(R, 30, 110, 40, 190, 124, '#c8ff9a', 0.3, 1.1), specks(R, 20, 110, 40, 190, 124, '#d8b0ff', 0.3, 1),
  ]);
}

/** BG planeswalker 5: a wild-haired spider-witch with eight long spider legs spreading from her back stands before a huge glowing web, one hand raised trailing a silk thread to a dangling spider, the other gripping a crescent sickle. */
export function pbg5() {
  const R = rng(97505);
  const b = hero(100, 126, 82, { build: 0.95, stance: 0.9, armL: [0.6, -1.1, 0.5, -2.5], armR: [1.0, 1.1, 1.9, 2.3] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R, sy = b.shoulderY;
  const legs = [-1, 1].flatMap((d) => [0, 1, 2, 3].map((i) => { const kx = hx + d * u * (1.7 + i * 0.75), ky = sy - u * (2.5 - i * 0.55), fx = hx + d * u * (2.7 + i * 1.0), fy = sy + u * (0.9 + i * 0.95); return taper([[hx + d * u * 0.5, sy + u * (0.4 + i * 0.25), u * 0.26], [(hx + d * u * 0.5 + kx * 2) / 3, (sy + u * (0.4 + i * 0.25) + ky * 2) / 3, u * 0.2], [kx, ky, u * 0.18]]) + taper([[kx, ky, u * 0.17], [(kx * 2 + fx) / 3, (ky * 2 + fy) / 3, u * 0.12], [fx, fy, u * 0.04]]); })).join('');
  const wild = smooth([[hx - u * 0.55, hy + u * 0.4], [hx - u * 1.3, hy + u * 1.2, 0], [hx - u * 0.9, hy + u * 0.1], [hx - u * 1.2, hy - u * 0.6, 0], [hx - u * 0.5, hy - u * 0.6], [hx - u * 0.5, hy - u * 1.3, 0], [hx, hy - u * 0.75], [hx + u * 0.5, hy - u * 1.3, 0], [hx + u * 0.5, hy - u * 0.6], [hx + u * 1.2, hy - u * 0.6, 0], [hx + u * 0.9, hy + u * 0.1], [hx + u * 1.3, hy + u * 1.2, 0], [hx + u * 0.55, hy + u * 0.4]]);
  const sick = `M${r1(rx - 1)} ${r1(ry)}L${r1(rx + 3)} ${r1(ry - 9)}C${r1(rx + 14)} ${r1(ry - 18)} ${r1(rx + 26)} ${r1(ry - 8)} ${r1(rx + 24)} ${r1(ry + 6)}C${r1(rx + 22)} ${r1(ry - 4)} ${r1(rx + 13)} ${r1(ry - 10)} ${r1(rx + 4.6)} ${r1(ry - 6)}L${r1(rx + 1)} ${r1(ry + 1)}Z`;
  const cx = 100, cy = 56;
  const spokes = Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * Math.PI * 2; return `M${cx} ${cy}L${r1(cx + Math.cos(a) * 130)} ${r1(cy + Math.sin(a) * 100)}`; }).join('');
  const rings = [18, 32, 48, 66, 86].map((r) => 'M' + Array.from({ length: 15 }, (_, i) => { const a = (i / 14) * Math.PI * 2; return `${r1(cx + Math.cos(a) * r)} ${r1(cy + Math.sin(a) * r * 0.8)}`; }).join('L')).join('');
  return svg(defsBG([[0, '#08040e'], [0.55, '#2c1240'], [1, '#3a5a20']]), [
    rect('url(#sky)'), circ(100, 56, 22, '#e8ffd8', 'opacity=".25" filter="url(#smoke)"'),
    stroke(spokes + rings, 1.8, '#9a6ae0', 'opacity=".45" filter="url(#glow)"'), stroke(spokes, 0.5, '#d8c0ff', 'opacity=".7"'), stroke(rings, 0.5, '#b8ff9a', 'opacity=".7"'),
    ground(126, '#120c18'), path('M-6 126Q40 118 70 124Q110 120 150 124Q180 118 206 124V146H-6Z', '#1e1428'),
    pool('h', lx, ly - 4, 14, '#b8ff9a', 0.7),
    g('filter="url(#rim)"', [path(legs, SIL), fig(b), path(wild, SIL), path(sick, SIL)]),
    glowLine(`M${r1(lx)} ${r1(ly)}Q${r1(lx - 10)} ${r1(ly - 14)} ${r1(lx - 4)} 2`, 0.5, '#c8ff9a', '#f4ffe8'), ...[[30, 40, 0.32], [168, 30, 0.28], [150, 96, 0.3]].map(([x, y, s]) => `<g transform="translate(${x} ${y}) scale(${s})" filter="url(#rim)">${path('M0 -6a8 9 0 1 0 .01 0ZM0 6a5 5 0 1 0 .01 0Z' + [-1, 1].flatMap((d) => [[-6, -10], [-2, -12], [2, -12], [6, -8]].map(([, bb], i) => taper([[d * 4, i * 3 - 2, 1.6], [d * (14 + i), bb + i * 4, 1.2], [d * (18 + i * 2), bb + 14 + i * 4, 0.8]]))).join(''), SIL)}</g>`).join(''),
    circ(hx - u * 0.18, hy - u * 0.05, u * 0.08, '#c8ff7a'), circ(hx + u * 0.18, hy - u * 0.05, u * 0.08, '#c8ff7a'),
    stroke(`M${r1(rx + 6)} ${r1(ry - 12)}C${r1(rx + 16)} ${r1(ry - 16)} ${r1(rx + 23)} ${r1(ry - 6)} ${r1(rx + 23)} ${r1(ry + 3)}`, 0.6, '#d8c0ff', 'opacity=".8"'),
    specks(R, 30, 10, 10, 190, 120, '#d8c0ff', 0.2, 0.8), sparkles(R, 8, 20, 20, 180, 110, '#e8ffd8', 1.4),
  ]);
}

/** BG planeswalker 6: a pointed-eared elf necromancer with long braided hair raises a bone staff crowned with a glowing skull in a moonlit elven forest, her other hand stretched over open graves as two skeletons climb out at her call. */
export function pbg6() {
  const R = rng(97506);
  const b = hero(80, 124, 88, { build: 0.95, robe: 1, armL: [0.9, -0.8, 1.2, -2.0], armR: [1.2, 0.1, 2.5, 0.5] });
  const u = b.unit, [hx, hy] = b.head, st = shaft(b.hands.L, -96, 26, 44), [rx, ry] = b.hands.R;
  const ears = [-1, 1].map((d) => `M${r1(hx + d * u * 0.6)} ${r1(hy - u * 0.05)}L${r1(hx + d * u * 1.3)} ${r1(hy - u * 0.35)}L${r1(hx + d * u * 0.72)} ${r1(hy + u * 0.22)}Z`).join('');
  const riser = (x, gy, h, armUp) => { const s = biped({ x, ground: gy + h * 0.42, h, build: 0.75, stance: 0.4, armL: armUp ? [0.6, -0.8, 0.5, -2.0] : [1.0, 0.2, 1.6, 0.9], armR: armUp ? [1.0, 0.0, 1.8, 0.6] : [0.7, -0.9, 0.6, -2.1] }); const id = `rs${x}`; const su = s.unit; return { s, svg: `<clipPath id="${id}"><rect x="-10" y="-10" width="220" height="${r1(gy + 10)}"/></clipPath><g clip-path="url(#${id})">${fig(s)}</g>`, ribs: stroke(`M${r1(x - su * 0.6)} ${r1(s.shoulderY + su * 0.6)}h${r1(su * 1.2)}M${r1(x - su * 0.55)} ${r1(s.shoulderY + su * 1.1)}h${r1(su * 1.1)}M${r1(x - su * 0.45)} ${r1(s.shoulderY + su * 1.6)}h${r1(su * 0.9)}M${r1(x)} ${r1(s.shoulderY + su * 0.3)}V${r1(gy)}`, 0.7, '#d8ccb0', 'opacity=".85"') + skull(x, s.head[1] - su * 0.1, su * 0.1, '#d8ccb0', '#8aff5a') }; };
  const s1 = riser(150, 118, 34, true), s2 = riser(178, 122, 30, false);
  return svg(defsBG([[0, '#0a0818'], [0.55, '#2a1c4a'], [1, '#2e5a3a']]), [
    rect('url(#sky)'), circ(150, 34, 16, '#e0d0ff', 'filter="url(#glow)"'), circ(150, 34, 12, '#f0e8ff'),
    ...[[10, 128, 110], [34, 128, 90], [196, 128, 100], [122, 128, 70]].map(([x, y, h]) => path(taper([[x, y, 6], [x + 1, y - h * 0.6, 4], [x - 1, y - h, 1.5]]), '#1c1830')).join(''),
    ...[[10, 48], [34, 54], [196, 40], [122, 68]].map(([x, y]) => path(blobPath(x - 6, y, 9) + blobPath(x + 6, y - 4, 10) + blobPath(x, y - 12, 9), '#1c2a30')).join(''),
    ground(124, '#140e1c'), path('M136 120Q150 116 164 120Q150 124 136 120ZM166 123Q178 119 190 123Q178 127 166 123Z', '#060408'),
    pool('h', rx + 20, ry + 14, 34, '#8aff5a', 0.35), pool('top', st.top[0], st.top[1], 16, '#c89aff', 0.85),
    g('filter="url(#rim)"', [path(hair(b, -1, 3.4, 1.0), SIL), fig(b), path(ears, SIL), stroke(st.d, 2), s1.svg, s2.svg]),
    skull(st.top[0], st.top[1] - 2, 0.75, '#e0d4c0', '#c89aff'), s1.ribs, s2.ribs,
    glowLine(`M${r1(rx)} ${r1(ry)}Q${r1(rx + 14)} ${r1(ry + 2)} 150 104M${r1(rx)} ${r1(ry)}Q${r1(rx + 30)} ${r1(ry - 2)} 178 108`, 0.6, '#8aff5a', '#e8ffd8'),
    specks(R, 30, 120, 70, 200, 124, '#b8ff9a', 0.3, 1.1), specks(R, 30, 0, 0, 200, 100, '#d8c0ff', 0.2, 0.8),
  ]);
}

/** BG planeswalker 7: a towering death-and-rebirth avatar with a branching antler crown floats above a valley, a violet skull-flame in one raised hand and a blooming green sapling in the other, its robe trailing into roots, the land below withered on one side and blossoming on the other. */
export function pbg7() {
  const R = rng(97507);
  const b = hero(100, 104, 78, { build: 1.2, robe: 1, armL: [1.2, -0.7, 2.3, -1.6], armR: [1.2, -0.7, 2.3, -1.6] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const antler = [-1, 1].map((d) => taper([[hx + d * u * 0.3, hy - u * 0.5, u * 0.35], [hx + d * u * 1.0, hy - u * 1.3, u * 0.26], [hx + d * u * 1.35, hy - u * 2.1, u * 0.14]]) + taper([[hx + d * u * 0.75, hy - u * 1.0, u * 0.2], [hx + d * u * 1.7, hy - u * 1.3, u * 0.1]]) + taper([[hx + d * u * 1.15, hy - u * 1.7, u * 0.15], [hx + d * u * 0.9, hy - u * 2.4, u * 0.08]]) + taper([[hx + d * u * 1.25, hy - u * 1.9, u * 0.12], [hx + d * u * 2.0, hy - u * 2.2, u * 0.06]])).join('');
  const roots = [-1.6, -0.8, 0, 0.8, 1.6].map((k, i) => taper([[hx + k * u * 0.7, b.ground - 2, u * 0.4], [hx + k * u * 1.2 + (i % 2 ? 3 : -3), b.ground + 12, u * 0.25], [hx + k * u * 2.6, b.ground + 24, u * 0.1]])).join('');
  const sap = taper([[rx, ry + 1, 1.6], [rx + 1, ry - 8, 1.2], [rx - 1, ry - 15, 0.6]]);
  return svg(defsBG([[0, '#0c0618'], [0.5, '#3a2060'], [1, '#5a8a3a']]), [
    rect('url(#sky)'), path('M-6 -6H100V146H-6Z', '#2a0a3a', 'opacity=".35"'), path('M100 -6H206V146H100Z', '#4aa02a', 'opacity=".14"'),
    pool('cv', 70, 60, 80, '#9a5aff', 0.4), pool('cg', 130, 60, 80, '#8aff5a', 0.32),
    `<path d="M100 2A58 58 0 0 0 100 118" fill="none" stroke="#b08aff" stroke-width="5" opacity=".6" filter="url(#glow)"/>`, `<path d="M100 2A58 58 0 0 1 100 118" fill="none" stroke="#8aff5a" stroke-width="5" opacity=".55" filter="url(#glow)"/>`,
    `<path d="M100 2A58 58 0 0 0 100 118" fill="none" stroke="#efe2ff" stroke-width="1"/>`, `<path d="M100 2A58 58 0 0 1 100 118" fill="none" stroke="#eaffd8" stroke-width="1"/>`,
    path('M-6 128L20 122L50 126L80 120L120 124L150 119L180 124L206 120V146H-6Z', '#1e1628'),
    ...[[8, 132, 14], [22, 134, 12], [40, 132, 16], [60, 134, 12]].map(([x, y, h], i) => deadTree(x, y, h, '#3a2a4a', i % 2 ? 1 : -1)).join(''),
    ...[[140, 132, 14], [158, 134, 12], [174, 131, 16], [192, 134, 13]].map(([x, y, h]) => pine(x, y, h, '#2a5a2a')).join(''),
    path(leaves(R, 14, 130, 118, 200, 140, 3), '#8ad85a', 'opacity=".9"'),
    g('filter="url(#rim)"', [path(roots, SIL), fig(b), path(antler, SIL), path(sap, SIL)]),
    path(leaves(R, 6, hx + u * 0.6, hy - u * 2.4, hx + u * 2.0, hy - u * 1.0, 3.2), '#7ad84a'),
    pool('sk', lx, ly - 7, 20, '#b08aff', 0.95), path(flame(lx, ly - 4, 8, 16, -1), '#c8a0ff', 'opacity=".85"'), skull(lx, ly - 7, 0.55, '#e8dcff', '#b08aff'),
    pool('sp', rx, ry - 10, 22, '#9aff6a', 0.9), path(leaf(rx, ry - 8, 7, -2.6) + leaf(rx, ry - 11, 7, -0.5) + leaf(rx - 1, ry - 15, 6, -1.7), '#9aff6a', `stroke="${SIL}" stroke-width=".4"`),
    circ(rx - 1, ry - 15, 1.6, '#ffe0f0'),
    path(leaves(R, 12, 104, 10, 196, 110, 2.6), '#9aff6a', 'opacity=".8"'), specks(R, 40, 4, 10, 96, 120, '#c8a8ff', 0.3, 1.1),
    sparkles(R, 14, 20, 10, 180, 110, '#ffffff', 1.8),
  ]);
}

/* ------------------------------------------------------------------ black-red */

/** BR planeswalker 3: a cowled warlock in a high-collared cape lifts a burning demon contract in one hand and holds a curved dagger low in the other, while a vast horned demon face of smoke and fire looms over his shoulder reaching a claw toward the pact. */
export function pbr3() {
  const R = rng(97603);
  const b = hero(76, 126, 86, { build: 1.0, stance: 1.0, armL: [1.0, 0.7, 1.8, 1.7], armR: [1.1, -0.5, 2.1, -1.4] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R, dg = blade(lx, ly, 120, 16, 2.4);
  const collar = [-1, 1].map((d) => `M${r1(hx + d * u * 0.45)} ${r1(b.shoulderY)}L${r1(hx + d * u * 1.1)} ${r1(hy - u * 0.5)}L${r1(hx + d * u * 1.25)} ${r1(b.shoulderY + u * 0.2)}Z`).join('');
  const demon = smooth([[128, 70], [118, 50], [120, 32], [110, 6, 0], [130, 24], [148, 18], [166, 24], [186, 6, 0], [178, 32], [180, 50], [170, 70], [156, 84], [142, 84]]);
  const claw = taper([[206, 104, 14], [180, 92, 10], [154, 78, 7]]) + [-1, 0, 1].map((k) => taper([[156, 78 + k * 3, 3], [146, 72 + k * 6, 2], [140, 66 + k * 7, 0.8]])).join('');
  const cx = rx + 1, cy = ry - 9;
  return svg(defsBR(), [
    rect('url(#sky)'), pool('fire', 150, 60, 80, '#ff6a2a', 0.45),
    path(demon, '#3a0a26', 'opacity=".85" filter="url(#soft)"'), path(demon, 'none', 'stroke="#ff7a3a" stroke-width="1.2" opacity=".55"'),
    path('M132 46l10 4 -10 3ZM166 46l-10 4 10 3Z', '#ffd04a', 'filter="url(#glow)"'), path('M132 46l10 4 -10 3ZM166 46l-10 4 10 3Z', '#fff2a0'),
    path('M136 66q13 8 26 0q-4 10 -13 10q-9 0 -13 -10Z', '#ff8a2a', 'opacity=".8"'), path(claw, '#3a0a26', 'opacity=".9"'), path(claw, 'none', 'stroke="#ff7a3a" stroke-width=".8" opacity=".55"'),
    path(flames(R, 22, -6, 206, 132, 6, 22, 5, 12), 'url(#fire)', 'opacity=".8"'), ground(128, '#1a0612'),
    g('filter="url(#rim)"', [path(cape(b, -1, 0.35), SIL), fig(b), path(cowl(b, 1), SIL), path(collar, SIL), path(dg, SIL)]),
    path(`M${r1(cx - 5)} ${r1(cy + 7)}L${r1(cx - 4)} ${r1(cy - 7)}L${r1(cx + 6)} ${r1(cy - 6)}L${r1(cx + 5)} ${r1(cy + 8)}Z`, '#f0d8a0', `stroke="${SIL}" stroke-width=".6"`),
    stroke(`M${r1(cx - 2.6)} ${r1(cy - 3)}h6M${r1(cx - 2.6)} ${r1(cy)}h6M${r1(cx - 2.6)} ${r1(cy + 3)}h4`, 0.5, '#8a2a1a'), circ(cx + 2, cy + 5, 1.2, '#c01a1a'),
    path(flame(cx, cy - 6, 9, 13, 1) + flame(cx - 3, cy - 6, 5, 8, -1), 'url(#fire)'), pool('ct', cx, cy - 8, 14, '#ffa04a', 0.6),
    pool('dg', lx - 4, ly + 6, 10, '#c86aff', 0.7), stroke(`M${r1(lx - 1)} ${r1(ly + 2)}L${r1(lx - 7)} ${r1(ly + 12)}`, 0.6, '#e8c0ff'),
    specks(R, 30, 0, 0, 200, 120, '#ffb080', 0.3, 1.1), specks(R, 20, 0, 0, 200, 120, '#d8a0ff', 0.3, 1),
  ]);
}

/** BR planeswalker 4: a lean blood duelist with a swept-back ponytail lunges forward in a fencer's stance, rapier thrust out and free hand raised behind, crimson and violet crescents of blood trailing the blade in a ruined cathedral under a red moon. */
export function pbr4() {
  const R = rng(97604);
  const b = hero(74, 126, 82, { build: 0.95, stance: 1.9, armL: [0.9, -0.7, 1.4, -1.6], armR: [1.3, -0.2, 2.6, -0.1] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R, rp = blade(rx, ry, -4, 56, 1.4);
  const tail = taper([[hx - u * 0.3, hy - u * 0.3, u * 0.6], [hx - u * 1.2, hy - u * 0.1, u * 0.45], [hx - u * 2.0, hy + u * 0.4, u * 0.2]]);
  const guardC = `M${r1(rx + 1)} ${r1(ry - 4)}a4 4.4 0 0 1 0 8.8Z`;
  const tip = [rx + Math.cos(-0.07) * 56, ry + Math.sin(-0.07) * 56];
  const arc = (k, c, w) => glowLine(`M${r1(rx + 10)} ${r1(ry - 12 * k)}Q${r1(rx + 34)} ${r1(ry - 22 * k)} ${r1(tip[0])} ${r1(tip[1] - 4 * k)}`, w, c, '#ffe8e0');
  const arch = (x) => path(`M${x} 128V54Q${x + 14} 26 ${x + 28} 54V128h-5V56Q${x + 14} 34 ${x + 5} 56V128Z`, '#2a0a1e');
  return svg(defsBR([[0, '#10040e'], [0.55, '#52122a'], [1, '#b03a1e']]), [
    rect('url(#sky)'), circ(150, 34, 16, '#ff5a3a', 'filter="url(#glow)"'), circ(150, 34, 12, '#ff9a6a'),
    arch(10), arch(116), arch(160), path('M-6 30H206V22H-6Z', '#2a0a1e'),
    ground(126, '#1a0612'), path('M-6 126H206V129H-6Z', '#4a1424'),
    g('filter="url(#rim)"', [path(tail, SIL), fig(b), path(rp, SIL), path(guardC, SIL), stroke(`M${r1(rx + 1)} ${r1(ry - 5)}v10`, 1.2)]),
    arc(1, '#ff3a3a', 1.2), arc(-1, '#b05aff', 0.9),
    stroke(`M${r1(rx + 8)} ${r1(ry)}L${r1(tip[0])} ${r1(tip[1])}`, 0.6, '#ffe0d8', 'opacity=".9"'), pool('tip', tip[0], tip[1], 10, '#ff6a5a', 0.85),
    ...[[150, 92], [158, 100], [146, 106], [164, 110]].map(([x, y]) => path(`M${x} ${y - 2.4}q1.6 2.4 1.6 3.6a1.6 1.6 0 0 1 -3.2 0q0 -1.2 1.6 -3.6Z`, '#e02020')).join(''),
    circ(hx + u * 0.25, hy - u * 0.05, u * 0.09, '#ff5a5a'),
    specks(R, 30, 0, 0, 200, 120, '#ff9a8a', 0.3, 1), specks(R, 16, 0, 0, 200, 120, '#c8a0ff', 0.3, 0.9),
  ]);
}

/** BR planeswalker 5: a hellfire cult leader in a tall spiked mask-mitre raises a wavy ritual dagger and swings a burning censer on a chain, a pillar of hellfire roaring up from a violet rune circle behind him as cowled cultists lift their arms on either side. */
export function pbr5() {
  const R = rng(97605);
  const b = hero(100, 124, 86, { build: 1.05, robe: 1, armL: [1.0, -0.9, 1.3, -2.3], armR: [1.2, 0.3, 2.2, 0.8] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const mitre = `M${r1(hx - u * 0.5)} ${r1(hy + u * 0.25)}L${r1(hx - u * 0.85)} ${r1(hy - u * 1.1)}L${r1(hx - u * 0.35)} ${r1(hy - u * 0.75)}L${r1(hx)} ${r1(hy - u * 2.1)}L${r1(hx + u * 0.35)} ${r1(hy - u * 0.75)}L${r1(hx + u * 0.85)} ${r1(hy - u * 1.1)}L${r1(hx + u * 0.5)} ${r1(hy + u * 0.25)}Z`;
  const kris = `M${r1(lx - 1.2)} ${r1(ly)}L${r1(lx - 1.6)} ${r1(ly - 4)}Q${r1(lx - 3)} ${r1(ly - 7)} ${r1(lx - 1)} ${r1(ly - 10)}Q${r1(lx - 3)} ${r1(ly - 13)} ${r1(lx)} ${r1(ly - 18)}Q${r1(lx + 3)} ${r1(ly - 13)} ${r1(lx + 1)} ${r1(ly - 10)}Q${r1(lx + 3)} ${r1(ly - 7)} ${r1(lx + 1.6)} ${r1(ly - 4)}L${r1(lx + 1.2)} ${r1(ly)}ZM${r1(lx - 3.4)} ${r1(ly - 3)}h6.8v1.6h-6.8Z`;
  const cz = [rx + 4, ry + 13];
  const cultist = (x, h, dir) => { const c = biped({ x, ground: 128, h, build: 0.95, robe: 1, armL: dir < 0 ? [0.8, -0.8, 1.0, -2.0] : [0.4, 1.0, 0.6, 2.0], armR: dir > 0 ? [0.8, -0.8, 1.0, -2.0] : [0.4, 1.0, 0.6, 2.0] }); return fig(c) + path(cowl(c, dir), SIL); };
  return svg(defsBR([[0, '#0a020c'], [0.5, '#3a0a2e'], [1, '#a02a14']]), [
    rect('url(#sky)'), pool('pil', 100, 60, 70, '#ff6a1a', 0.55),
    path('M70 124C64 80 84 50 76 -6H124C116 50 136 80 130 124Z', 'url(#fire)', 'opacity=".55" filter="url(#soft)"'), path('M84 124C80 80 94 50 88 -6H112C106 50 120 80 116 124Z', '#ffd07a', 'opacity=".45" filter="url(#glow)"'),
    path(flames(R, 26, 40, 160, 128, 10, 40, 6, 14), 'url(#fire)', 'opacity=".85"'),
    ground(126, '#14040e'), flatRing(100, 127, 62, 0.2, '#b04aff', '#e8c0ff', 10),
    g('filter="url(#rim)"', [fig(b), path(mitre, SIL), path(horns(b, 0.7), SIL), path(kris, SIL), cultist(26, 40, -1), cultist(48, 34, -1), cultist(152, 34, 1), cultist(174, 40, 1)]),
    stroke(`M${r1(rx)} ${r1(ry + 1)}L${r1(cz[0])} ${r1(cz[1] - 4)}`, 0.6, '#d8b0a0', 'stroke-dasharray="1 .7"'), circ(cz[0], cz[1], 3.6, SIL, 'stroke="#ff9a5a" stroke-width=".6"'),
    path(flame(cz[0], cz[1] - 2, 5, 10, -1), 'url(#fire)'), path(`M${r1(cz[0])} ${r1(cz[1] - 8)}c-6 -8 4 -14 -2 -24`, 'none', 'stroke="#c8a0ff" stroke-width="2" opacity=".35" filter="url(#soft)"'),
    pool('kr', lx, ly - 10, 12, '#c86aff', 0.8), circ(hx - u * 0.18, hy - u * 0.05, u * 0.09, '#ffb04a'), circ(hx + u * 0.18, hy - u * 0.05, u * 0.09, '#ffb04a'),
    specks(R, 40, 0, 0, 200, 124, '#ffc080', 0.3, 1.2), specks(R, 20, 0, 0, 200, 124, '#d8a0ff', 0.3, 1),
  ]);
}

/** BR planeswalker 6: a hulking demon-horned conqueror with spiked pauldrons and a sweeping cape raises a jagged flaming greatsword, his war banner planted beside him on a ridge above a burning city and the small spear-carrying ranks of his army. */
export function pbr6() {
  const R = rng(97606);
  const b = hero(100, 118, 70, { build: 1.35, stance: 1.2, armL: [1.0, 0.5, 1.6, 1.3], armR: [1.1, -0.8, 1.5, -2.1] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R, pole = shaft(b.hands.L, -90, 38, 30);
  const sw = blade(rx, ry, -64, 34, 4.4, true), ta = (-64 * Math.PI) / 180, tip = [rx + Math.cos(ta) * 34, ry + Math.sin(ta) * 34];
  const spikes = [-1, 1].map((d) => `M${r1(hx + d * u * 0.8)} ${r1(b.shoulderY)}L${r1(hx + d * u * 1.9)} ${r1(b.shoulderY - u * 1.1)}L${r1(hx + d * u * 1.7)} ${r1(b.shoulderY + u * 0.2)}L${r1(hx + d * u * 2.4)} ${r1(b.shoulderY - u * 0.2)}L${r1(hx + d * u * 1.6)} ${r1(b.shoulderY + u * 0.8)}Z`).join('');
  const [px, py] = pole.top;
  const flag = `M${r1(px)} ${r1(py)}L${r1(px - 24)} ${r1(py + 2)}L${r1(px - 20)} ${r1(py + 9)}L${r1(px - 26)} ${r1(py + 16)}L${r1(px - 16)} ${r1(py + 15)}L${r1(px - 12)} ${r1(py + 22)}L${r1(px)} ${r1(py + 18)}Z`;
  const city = 'M110 132V112h6v-8h4v8h8V100l4 -6 4 6v32ZM140 132V108h8v-10h3v10h8v24ZM162 132V96l5 -8 5 8v36ZM176 132v-18h10v-6h4v24ZM190 132V104h6l4 -6v34Z';
  return svg(defsBR([[0, '#0e0210'], [0.5, '#4a0e2a'], [1, '#e0561e']]), [
    rect('url(#sky)'), path(cloud(40, 24, 46) + cloud(160, 18, 50), '#3a1040', 'opacity=".85"'),
    pool('city', 158, 112, 70, '#ff7a2a', 0.7), path(city, '#2a0618'), path(flames(R, 18, 108, 206, 134, 8, 26, 4, 10), 'url(#fire)', 'opacity=".9"'),
    stroke('M150 96c-6 -14 8 -22 2 -40M178 96c4 -16 -8 -26 0 -46', 6, '#5a1a4a', 'opacity=".55" filter="url(#smoke)"'),
    path('M-6 134L30 120L56 114L78 112H124L150 120L170 140H-6Z', '#1e0814'),
    pool('sw', tip[0], tip[1] + 10, 30, '#ff8a2a', 0.75),
    g('filter="url(#rim)"', [path(cape(b, -1, 1.2, 0.5), SIL), fig(b), path(dome(b) + horns(b, 1.25), SIL), path(spikes, SIL), path(sw, SIL), `<path d="M-6 -1.2h12v2.4h-12Z" transform="translate(${r1(rx + Math.cos(ta) * 2)} ${r1(ry + Math.sin(ta) * 2)}) rotate(26)"/>`, stroke(pole.d, 2.2), path(flag, SIL),
      ...[[10, 138], [22, 140], [34, 138], [46, 140]].map(([x, y]) => soldier(x, y, 13)), ]),
    ...[0.35, 0.6, 0.85].map((k) => path(flame(rx + Math.cos(ta) * 34 * k + 2, ry + Math.sin(ta) * 34 * k, 5, 9, 2), 'url(#fire)', 'opacity=".9"')), stroke(`M${r1(rx + Math.cos(ta) * 8)} ${r1(ry + Math.sin(ta) * 8)}L${r1(tip[0])} ${r1(tip[1])}`, 1, '#ffd07a', 'opacity=".9"'),
    path(flame(tip[0], tip[1] + 6, 6, 14, 1), 'url(#fire)'), path(`M${r1(px - 16)} ${r1(py + 5)}l3 5 3 -5 -3 9Z`, '#c86aff', 'filter="url(#glow)"'), path(`M${r1(px - 16)} ${r1(py + 5)}l3 5 3 -5 -3 9Z`, '#f0d0ff'),
    circ(hx - u * 0.18, hy - u * 0.02, u * 0.09, '#ffd04a'), circ(hx + u * 0.18, hy - u * 0.02, u * 0.09, '#ffd04a'),
    specks(R, 40, 0, 0, 200, 120, '#ffb070', 0.3, 1.2), specks(R, 20, 0, 0, 200, 100, '#d8a0ff', 0.3, 1),
  ]);
}

/* ------------------------------------------------------------------ red-green */

/** RG planeswalker 2: a wild-maned berserker in a fur mantle plants his feet in a forest clearing, a bone club raised overhead and his other fist wreathed in fire, green leaves whirling around him. */
export function prg2() {
  const R = rng(97702);
  const b = hero(100, 126, 78, { build: 1.3, stance: 1.4, armL: [1.0, -0.9, 1.5, -2.2], armR: [1.2, 0.3, 2.0, 1.1] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R, cl = shaft(b.hands.L, -118, 22, 4);
  const mane = Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (0.95 + i * 0.137), L = i % 2 ? 1.2 : 1.55; return `M${r1(hx + Math.cos(a - 0.2) * u * 0.5)} ${r1(hy + Math.sin(a - 0.2) * u * 0.55)}L${r1(hx + Math.cos(a) * u * L)} ${r1(hy + Math.sin(a) * u * L)}L${r1(hx + Math.cos(a + 0.2) * u * 0.5)} ${r1(hy + Math.sin(a + 0.2) * u * 0.55)}Z`; }).join('') + dome(b, 0.9);
  const fur = smooth([[hx - u * 1.7, b.shoulderY + u * 0.5], [hx - u * 1.2, b.shoulderY - u * 0.25], [hx, b.shoulderY - u * 0.1], [hx + u * 1.2, b.shoulderY - u * 0.25], [hx + u * 1.7, b.shoulderY + u * 0.5], [hx + u * 1.3, b.shoulderY + u * 1.0, 0], [hx + u * 0.9, b.shoulderY + u * 0.6], [hx + u * 0.4, b.shoulderY + u * 1.1, 0], [hx, b.shoulderY + u * 0.7], [hx - u * 0.4, b.shoulderY + u * 1.1, 0], [hx - u * 0.9, b.shoulderY + u * 0.6], [hx - u * 1.3, b.shoulderY + u * 1.0, 0]]);
  const club = taper([[cl.low[0], cl.low[1], 2.4], [lx, ly, 2.8], [(lx + cl.top[0]) / 2, (ly + cl.top[1]) / 2, 4.2], [cl.top[0], cl.top[1], 6]]) + blobPath(cl.top[0], cl.top[1], 3.6);
  return svg(defsRG([[0, '#18301a'], [0.55, '#7a6a24'], [1, '#f0a040']]), [
    rect('url(#sky)'), ...[[14, 126, 70], [40, 126, 54], [164, 126, 60], [190, 126, 72]].map(([x, y, h]) => oak(R, x, y, h, '#24381e')).join(''),
    ground(126, '#2a2414'), path('M-6 126H206V129H-6Z', '#5a4a24'),
    pool('f', rx, ry, 16, '#ff8a2a', 0.8),
    g('filter="url(#rim)"', [fig(b), path(fur, SIL), path(mane, SIL), path(club, SIL)]),
    path(flame(rx, ry + 2, 7, 13, 1) + flame(rx + 3, ry + 1, 4, 8, 2), 'url(#fire)'), circ(rx, ry, 1.6, '#fff6c4'),
    stroke(`M${r1(hx - u * 0.6)} ${r1(b.shoulderY + u * 1.6)}l${r1(u * 0.5)} ${r1(u * 0.3)}M${r1(hx + u * 0.1)} ${r1(b.shoulderY + u * 1.6)}l${r1(u * 0.5)} ${r1(u * 0.3)}`, 0.8, '#8aff5a', 'opacity=".8"'),
    path(leaves(R, 16, 40, 30, 160, 120, 4), '#7ad84a', 'opacity=".9"'), specks(R, 20, 60, 40, 150, 120, '#ffb04a', 0.4, 1.1),
  ]);
}

/** RG planeswalker 3: a beast-rider shaman in a feathered headdress sits astride a huge charging tusked boar, a feather-hung totem spear thrust forward in one hand and a ball of green fire in the other. */
export function prg3() {
  const R = rng(97703);
  const bs = 1.7, bx = 100, by = 126 - 16 * bs;
  const b = hero(94, 0, 62, { build: 1.05, stance: 0.5, armL: [1.0, -0.7, 1.7, -1.6], armR: [1.2, 0.2, 2.3, -0.2] });
  const hipTarget = by - 15 * bs, dy = hipTarget - b.hipY;
  const rb = hero(94, dy, 62, { build: 1.05, stance: 0.5, armL: [1.0, -0.7, 1.7, -1.6], armR: [1.2, 0.2, 2.3, -0.2] });
  const u = rb.unit, [hx, hy] = rb.head, [lx, ly] = rb.hands.L, sp = shaft(rb.hands.R, -18, 30, 14);
  const fan = Array.from({ length: 7 }, (_, i) => { const a = Math.PI * (1.2 + i * 0.1); return taper([[hx + Math.cos(a) * u * 0.4, hy + Math.sin(a) * u * 0.45, u * 0.22], [hx + Math.cos(a) * u * 1.3, hy + Math.sin(a) * u * 1.4, u * 0.32], [hx + Math.cos(a) * u * 1.9, hy + Math.sin(a) * u * 1.95, u * 0.1]]); }).join('');
  const feathers = [6, 12].map((k) => taper([[sp.top[0] - k, sp.top[1] + 2 + k * 0.3, 1.2], [sp.top[0] - k - 1, sp.top[1] + 9 + k * 0.3, 1.6], [sp.top[0] - k, sp.top[1] + 13 + k * 0.3, 0.4]])).join('');
  return svg(defsRG([[0, '#1a3a1e'], [0.5, '#8a6a20'], [1, '#f4a040']]), [
    rect('url(#sky)'), peaks(R, 118, 10, 30, 6, '#5a4a2a'), ...[[12, 124, 40], [30, 124, 30], [176, 124, 44], [194, 124, 32]].map(([x, y, h]) => pine(x, y, h, '#2a4a24')).join(''),
    ground(124, '#3a2a14'), path('M-6 124H206V127H-6Z', '#6a5424'), stroke('M10 116q10 -6 20 -2M14 108q8 -4 16 0', 1.2, '#c89a5a', 'opacity=".5"'),
    `<clipPath id="up3"><rect x="-10" y="-10" width="220" height="${r1(rb.hipY + u * 0.35 + 10)}"/></clipPath>`,
    pool('gf', lx, ly - 4, 16, '#8aff4a', 0.85),
    g('filter="url(#rim)"', [boarS(bx, by, bs), `<g clip-path="url(#up3)">${fig(rb)}</g>`, path(astride(rb, 1), SIL), path(dome(rb) + fan, SIL), stroke(sp.d, 1.8), at('M0 -6L2 0L0 2L-2 0Z', sp.top, -18, 1.4), path(feathers, SIL)]),
    boarTusk(bx, by, bs), fireball(lx, ly - 5, 3.6), circ(lx, ly - 5, 6, '#8aff4a', 'opacity=".5" filter="url(#glow)"'),
    path(flame(lx, ly - 6, 6, 12, 1), '#9aff5a', 'opacity=".8"'),
    path(cloud(30, 128, 20) + cloud(56, 130, 14), '#c8a070', 'opacity=".55"'), stroke('M8 100h20M4 92h16M12 84h12', 1, '#ffe0a0', 'opacity=".5"'),
    specks(R, 20, 0, 20, 200, 120, '#ffd08a', 0.3, 1), path(leaves(R, 8, 120, 20, 196, 90, 3), '#7ad84a'),
  ]);
}

/** RG planeswalker 4: a bearded volcano druid in a leaf-trimmed cowl raises one glowing hand to call an eruption from the mountain behind him, lava rivers running down past green forest, his gnarled staff topped with a living green flame. */
export function prg4() {
  const R = rng(97704);
  const b = hero(110, 126, 86, { build: 1.05, robe: 1, armL: [1.0, -0.8, 1.6, -2.2], armR: [1.0, 0.6, 1.4, 1.4] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, st = shaft(b.hands.R, -88, 30, 34);
  const wreath = cowl(b, 1) + [-1, 1].map((d) => leaf(hx + d * u * 0.6, hy - u * 0.55, u * 0.75, d > 0 ? -0.5 : Math.PI + 0.5) + leaf(hx + d * u * 0.75, hy - u * 0.2, u * 0.65, d > 0 ? 0.1 : Math.PI - 0.1)).join('');
  const [tx, ty] = st.top;
  const twist = taper([[tx, ty + 4, 2.4], [tx - 4, ty - 2, 1.8], [tx - 1, ty - 7, 1.2]]) + taper([[tx, ty + 2, 2], [tx + 4, ty - 3, 1.4], [tx + 2, ty - 8, 0.8]]);
  return svg(defsRG([[0, '#1a1010'], [0.5, '#6a2a14'], [1, '#e08a2a']]), [
    rect('url(#sky)'), pool('er', 50, 22, 50, '#ffb040', 0.8),
    path('M-6 116L20 70L36 34H64L80 70L120 116Z', '#2a1810'), path('M36 34Q50 26 64 34L60 40Q50 36 40 40Z', '#ffd07a'),
    path('M50 36C44 56 56 70 44 90C40 100 30 108 24 116M54 38C60 58 52 76 70 96C76 104 86 110 92 116', 'none', 'stroke="url(#fire)" stroke-width="3" filter="url(#soft)"'), stroke('M50 36C44 56 56 70 44 90C40 100 30 108 24 116M54 38C60 58 52 76 70 96C76 104 86 110 92 116', 1, '#fff0a0'),
    path(cloud(50, 14, 30) + cloud(30, 4, 22) + cloud(76, 6, 24), '#4a2a2a', 'opacity=".85"'), ...[[44, 20], [58, 14], [36, 26], [64, 24]].map(([x, y]) => circ(x, y, 1.4, '#ffd07a')).join(''),
    ...[[140, 124, 40], [158, 124, 32], [176, 124, 46], [196, 124, 36]].map(([x, y, h]) => pine(x, y, h, '#1e4a22')).join(''),
    ground(124, '#2a1a10'), path('M-6 124H206V127H-6Z', '#5a3a1a'),
    pool('lh', lx, ly - 4, 20, '#ffa040', 0.9), pool('st', tx, ty - 6, 16, '#8aff5a', 0.85),
    g('filter="url(#rim)"', [fig(b), path(beard(b, 1.1), SIL), path(wreath, SIL), stroke(st.d, 2.2), path(twist, SIL)]),
    path(flame(tx, ty - 3, 5, 12, 0.5), '#9aff5a', 'opacity=".9"'), circ(tx, ty - 5, 1.2, '#f4ffd8'),
    path(flame(lx, ly - 1, 6, 12, -1), 'url(#fire)'), beam(lx - 2, ly - 6, 52, 30, 1, 6, '#ffc060', 0.35),
    specks(R, 40, 0, 0, 120, 110, '#ffc060', 0.3, 1.2), path(leaves(R, 10, 120, 30, 196, 110, 3.4), '#7ad84a', 'opacity=".9"'),
  ]);
}

/** RG planeswalker 5: a werewolf-hunter in a wide-brimmed hat and long coat stands under a full moon with a hand axe raised high and another swinging low, both blades glowing with fire runes, as a great wolf leaps at him out of the pine forest. */
export function prg5() {
  const R = rng(97705);
  const b = hero(58, 126, 84, { build: 1.15, stance: 1.4, armL: [1.1, -0.7, 1.4, -2.1], armR: [1.2, 0.2, 1.9, -0.3] });
  const u = b.unit, [hx, hy] = b.head, a1 = shaft(b.hands.L, -110, 13, 4), a2 = shaft(b.hands.R, -50, 13, 4);
  const hat = `M${r1(hx - u * 1.45)} ${r1(hy - u * 0.3)}Q${r1(hx)} ${r1(hy - u * 0.75)} ${r1(hx + u * 1.45)} ${r1(hy - u * 0.3)}Q${r1(hx)} ${r1(hy - u * 0.02)} ${r1(hx - u * 1.45)} ${r1(hy - u * 0.3)}Z` + `M${r1(hx - u * 0.55)} ${r1(hy - u * 0.4)}L${r1(hx - u * 0.45)} ${r1(hy - u * 1.25)}Q${r1(hx)} ${r1(hy - u * 1.45)} ${r1(hx + u * 0.45)} ${r1(hy - u * 1.25)}L${r1(hx + u * 0.55)} ${r1(hy - u * 0.4)}Z`;
  const axeHead = 'M-1 -2.4L2 -2Q6 -7 10 -6Q8.4 0 10 6Q6 6 2 2L-1 2.4Z';
  const runes = (p, deg) => at('M2 -1L5 0L3 3', p, deg, 1, 'none', 'stroke="#ffd07a" stroke-width=".7"');
  return svg(defsRG([[0, '#0a1a14'], [0.55, '#2a4a2a'], [1, '#c8702a']]), [
    rect('url(#sky)'), circ(150, 34, 22, '#fff0d0', 'filter="url(#glow)"'), circ(150, 34, 18, '#fff6e0'), circ(144, 30, 4, '#e8dcc0', 'opacity=".6"'), circ(156, 40, 3, '#e8dcc0', 'opacity=".6"'),
    ...[[110, 126, 60], [128, 126, 46], [186, 126, 66], [200, 126, 50], [8, 126, 56], [24, 126, 44]].map(([x, y, h]) => pine(x, y, h, '#163020')).join(''),
    ground(126, '#1a2414'), path('M-6 126H206V129H-6Z', '#3a4a24'),
    g('filter="url(#rim)"', [path(cape(b, -1, 1.0, 0.3), SIL), fig(b), path(hat, SIL), stroke(a1.d, 1.8), stroke(a2.d, 1.8), at(axeHead, a1.top, -110, 1.3), at(axeHead, a2.top, -50, 1.3), wolfP(156, 96, 1.0, -1)]),
    `<circle cx="${r1(a1.top[0])}" cy="${r1(a1.top[1])}" r="7" fill="#ff8a2a" opacity=".45" filter="url(#glow)"/>`, `<circle cx="${r1(a2.top[0])}" cy="${r1(a2.top[1])}" r="7" fill="#ff8a2a" opacity=".45" filter="url(#glow)"/>`,
    runes(a1.top, -110), runes(a2.top, -50), circ(156 - 30, 96 - 16, 1.1, '#ffd04a'),
    stroke(`M${r1(a2.top[0] + 4)} ${r1(a2.top[1] + 8)}q14 -4 22 -20`, 1, '#ffb04a', 'opacity=".6"'),
    path(leaves(R, 8, 90, 70, 200, 124, 3), '#6ac84a', 'opacity=".85"'), specks(R, 24, 0, 0, 200, 110, '#fff0c0', 0.3, 0.9),
  ]);
}

/** RG planeswalker 6: a dinosaur-caller in a finned crest helm stands on a jungle rock gripping a bone-tipped spear, her other hand thrust toward a roaring tyrant lizard as a glowing rune of command blazes between them and a volcano smokes beyond. */
export function prg6() {
  const R = rng(97706);
  const b = hero(46, 120, 80, { build: 1.0, stance: 1.0, armL: [0.8, 0.6, 1.0, 1.5], armR: [1.3, -0.6, 2.7, -0.9] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R, sp = shaft(b.hands.L, -92, 36, 40);
  const crest = dome(b, 1.05) + taper([[hx - u * 0.2, hy - u * 0.6, u * 0.5], [hx + u * 0.4, hy - u * 1.3, u * 0.42], [hx + u * 1.3, hy - u * 1.8, u * 0.34], [hx + u * 2.2, hy - u * 1.7, u * 0.2]]) + `M${r1(hx - u * 0.48)} ${r1(hy - u * 0.1)}L${r1(hx - u * 1.0)} ${r1(hy + u * 0.05)}L${r1(hx - u * 0.48)} ${r1(hy + u * 0.3)}Z`;
  const gx = rx + 14, gy = ry - 4;
  return svg(defsRG([[0, '#0e2a1a'], [0.5, '#5a6a24'], [1, '#f08a2a']]), [
    rect('url(#sky)'), path('M120 92L150 40H164L196 92Z', '#3a3a24'), path('M150 40Q157 34 164 40', 'none', 'stroke="#ffb040" stroke-width="2"'),
    stroke('M156 38c-6 -10 6 -16 -2 -30M160 36c6 -10 -2 -20 6 -32', 5, '#5a4a3a', 'opacity=".6" filter="url(#smoke)"'),
    ...[[6, 0.8], [190, 2], [120, -0.4]].map(([x, a]) => fern(x, 128, 40, -1.6 + a * 0.2, a * 0.04, '#1e4a24')).join(''),
    ground(124, '#1a2a14'), path('M20 140L30 122L40 118H56L66 124L76 140Z', '#2a2418'),
    g('filter="url(#rim)"', [rex(148, 113, 0.92, -1), fig(b), path(crest, SIL), stroke(sp.d, 1.8), at('M0 -8L2.4 0L0 2L-2.4 0Z', sp.top, -92, 1.2, '#f0e8d0', `stroke="${SIL}" stroke-width=".6"`)]),
    `<g filter="url(#glow)" opacity=".9">${glyph(gx, gy, 10, '#8aff4a', 6)}</g>`, glyph(gx, gy, 10, '#ffd07a', 6), pool('gl', gx, gy, 16, '#ffa040', 0.7),
    stroke(`M${r1(gx + 12)} ${r1(gy - 6)}q8 -6 14 -12M${r1(gx + 12)} ${r1(gy + 2)}q10 -2 16 -4`, 1, '#ffe0a0', 'opacity=".6"'),
    ...[0, 1, 2].map((i) => `<path d="M${88 - i * 5} ${52 - i * 4}q-6 8 0 16" fill="none" stroke="#ffe0a0" stroke-width=".9" opacity="${0.7 - i * 0.2}"/>`).join(''),
    specks(R, 20, 0, 0, 200, 110, '#ffe0a0', 0.3, 1), path(leaves(R, 8, 10, 20, 120, 110, 3), '#7ad84a', 'opacity=".85"'),
  ]);
}

/** RG planeswalker 7: a primal storm giant-mage with a standing-stone crown, long braids and a great beard towers over a tiny village and forest, one arm raised to pull orange and green lightning out of a churning storm, the other gripping an uprooted tree as his staff. */
export function prg7() {
  const R = rng(97707);
  const b = hero(100, 132, 104, { build: 1.3, stance: 1.0, armL: [1.2, -1.0, 1.8, -2.4], armR: [1.2, 0.3, 1.9, 1.5] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R, tr = shaft(b.hands.R, -92, 34, 34);
  const crown = `<path d="${dome(b, 0.8)}M${r1(hx - u * 0.62)} ${r1(hy - u * 0.2)}L${r1(hx - u * 0.66)} ${r1(hy - u * 0.75)}L${r1(hx - u * 0.42)} ${r1(hy - u * 0.62)}L${r1(hx - u * 0.3)} ${r1(hy - u * 1.0)}L${r1(hx - u * 0.08)} ${r1(hy - u * 0.75)}L${r1(hx + u * 0.12)} ${r1(hy - u * 1.08)}L${r1(hx + u * 0.3)} ${r1(hy - u * 0.72)}L${r1(hx + u * 0.5)} ${r1(hy - u * 0.9)}L${r1(hx + u * 0.66)} ${r1(hy - u * 0.62)}L${r1(hx + u * 0.62)} ${r1(hy - u * 0.2)}Z"/>`;
  const braids = [-1, 1].map((d) => taper([[hx + d * u * 0.5, hy, u * 0.3], [hx + d * u * 0.9, hy + u * 1.0, u * 0.26], [hx + d * u * 0.95, hy + u * 2.0, u * 0.18]])).join('');
  const [tx, ty] = tr.top, [bx, by] = tr.low;
  const tree = taper([[bx, by, 4.6], [rx, ry, 4], [tx, ty, 3]]) + [[-1, 0, 12, 10], [1, 2, 14, 12], [-1, 8, 9, 6], [1, 9, 8, 5]].map(([d, oy, w, h]) => taper([[tx, ty + oy, 2], [tx + d * w * 0.6, ty + oy - h * 0.6, 1.2], [tx + d * w, ty + oy - h, 0.5]])).join('') + blobPath(tx - 9, ty - 9, 5) + blobPath(tx + 11, ty - 10, 5.4) + blobPath(tx, ty - 4, 4.4) + blobPath(tx - 6, ty + 1, 3.6) + blobPath(tx + 8, ty - 1, 3.6) + [-1, 0, 1].map((k) => taper([[bx, by, 2.4], [bx + k * 6, by + 3, 1.4], [bx + k * 10, by + 2, 0.5]])).join('');
  return svg(defsRG([[0, '#0e1a14'], [0.5, '#3e3a24'], [1, '#c8702a']]), [
    rect('url(#sky)'), path(cloud(30, 14, 50) + cloud(110, 4, 56) + cloud(180, 16, 50), '#2a2a24', 'opacity=".9"'), pool('st', lx, ly - 10, 50, '#ffa040', 0.45), pool('st2', lx + 20, ly - 20, 40, '#8aff5a', 0.3),
    zap(bolt(lx, ly, 20, 2, 97771, 6, 8), 1.6, '#ff8a2a', '#fff0c0'), zap(bolt(lx, ly, 70, -2, 97772, 5, 6), 1.2, '#8aff5a', '#f0ffe0'), zap(bolt(lx, ly, 2, 40, 97773, 5, 6), 1.0, '#ff8a2a', '#fff0c0'),
    peaks(R, 124, 8, 18, 7, '#2a3020'), path('M-6 130H206V146H-6Z', '#1a2014'),
    ...[[10, 132], [18, 134], [26, 131], [150, 133], [160, 131], [168, 134], [176, 132], [190, 133]].map(([x, y]) => pine(x, y, 9, '#1e3a1e')).join(''),
    path(house(36, 134, 6, 4) + house(44, 135, 7, 5) + house(132, 134, 6, 4) + house(140, 135, 5, 4), '#3a2a1a'), specks(R, 6, 36, 128, 146, 134, '#ffd08a', 0.4, 0.7),
    g('filter="url(#rim)"', [fig(b), path(braids, SIL), path(beard(b, 1.2), SIL), `<g fill="${SIL}">${crown}</g>`, path(tree, SIL)]),
    path(leaves(R, 18, tx - 16, ty - 16, tx + 18, ty + 4, 3.6), '#5ac04a', 'opacity=".9"'), pool('tl', tx, ty - 6, 18, '#8aff5a', 0.5),
    pool('lh', lx, ly, 16, '#ffd07a', 0.95), circ(hx - u * 0.18, hy - u * 0.05, u * 0.07, '#ffd04a'), circ(hx + u * 0.18, hy - u * 0.05, u * 0.07, '#ffd04a'),
    sparkles(R, 12, 0, 0, 200, 80, '#fff0c0', 1.8),
  ]);
}

/* ------------------------------------------------------------------ blue-black */

/** UB planeswalker 3: a spymaster in a broad flat hat and high-collared cloak stands on a moonlit rooftop holding up a sealed secret letter that glows violet, a dagger held low in her other hand, watching eyes opening in the dark sky and crows wheeling over the city. */
export function pub3() {
  const R = rng(97803);
  const b = hero(96, 126, 86, { build: 1.0, stance: 0.9, armL: [0.9, 0.9, 1.3, 2.0], armR: [1.0, -0.5, 1.7, -1.6] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R, dg = blade(lx, ly, 104, 14, 2);
  const hat = `M${r1(hx - u * 1.6)} ${r1(hy - u * 0.3)}Q${r1(hx)} ${r1(hy - u * 0.6)} ${r1(hx + u * 1.6)} ${r1(hy - u * 0.3)}Q${r1(hx)} ${r1(hy - u * 0.15)} ${r1(hx - u * 1.6)} ${r1(hy - u * 0.3)}Z` + `M${r1(hx - u * 0.6)} ${r1(hy - u * 0.4)}V${r1(hy - u * 0.95)}H${r1(hx + u * 0.6)}V${r1(hy - u * 0.4)}Z`;
  const collar = [-1, 1].map((d) => `M${r1(hx + d * u * 0.4)} ${r1(b.shoulderY)}L${r1(hx + d * u * 0.95)} ${r1(hy - u * 0.15)}L${r1(hx + d * u * 1.2)} ${r1(b.shoulderY + u * 0.2)}Z`).join('');
  const ex = rx, ey = ry - 7;
  const eyeAt = (x, y, s) => `<path d="M${x - 8 * s} ${y}Q${x} ${y - 6 * s} ${x + 8 * s} ${y}Q${x} ${y + 6 * s} ${x - 8 * s} ${y}Z" fill="#8ac8ff" opacity=".35" filter="url(#glow)"/><path d="M${x - 8 * s} ${y}Q${x} ${y - 6 * s} ${x + 8 * s} ${y}Q${x} ${y + 6 * s} ${x - 8 * s} ${y}Z" fill="none" stroke="#c8e4ff" stroke-width=".8"/>${circ(x, y, 2.4 * s, '#b08aff')}${circ(x, y, 1 * s, '#0b0a0c')}`;
  return svg(defsUB([[0, '#03051a'], [0.55, '#1e1e58'], [1, '#3a5a9a']]), [
    rect('url(#sky)'), circ(40, 30, 13, '#e0e8ff', 'filter="url(#glow)"'), circ(40, 30, 10, '#f0f4ff'),
    eyeAt(150, 26, 1.2), eyeAt(178, 52, 0.8), eyeAt(20, 64, 0.7), eyeAt(120, 50, 0.6),
    path('M-6 140V92h18V80l6 -8 6 8v12h14V100h10V84h4V100h8V140ZM140 140V90h12V74h6V90h20V82l8 -10 8 10V140Z', '#121636'), specks(R, 10, 0, 86, 60, 120, '#b8a0ff', 0.6, 1), specks(R, 10, 140, 80, 200, 120, '#8ac8ff', 0.6, 1),
    path('M40 140L52 126H150L162 140Z', '#0c0e24'), path('M52 126H150', 'none', 'stroke="#6a7ab0" stroke-width=".8"'),
    pool('lt', ex, ey, 18, '#b08aff', 0.85),
    g('filter="url(#rim)"', [path(cape(b, 1, 0.7, 0.2), SIL), fig(b), path(collar, SIL), path(hat, SIL), path(dg, SIL), crow(130, 70, 0.9), crow(158, 84, 0.7, -1), crow(66, 46, 0.8)]),
    path(`M${r1(ex - 6)} ${r1(ey - 4)}h12v8h-12Z`, '#e8e4f8', `stroke="${SIL}" stroke-width=".6"`), stroke(`M${r1(ex - 6)} ${r1(ey - 4)}L${r1(ex)} ${r1(ey + 1)}L${r1(ex + 6)} ${r1(ey - 4)}`, 0.5, '#6a6a8a'), circ(ex, ey + 1, 1.8, '#8a3ae0'),
    stroke(`M${r1(lx - 1)} ${r1(ly + 3)}L${r1(lx - 4)} ${r1(ly + 14)}`, 0.5, '#c8e4ff'),
    specks(R, 30, 0, 0, 200, 80, '#e0e8ff', 0.2, 0.8),
  ]);
}

/** UB planeswalker 4: a drowned lich in a jagged crown and tattered sea-rotted robe stands on the sunken seabed before a wrecked ship, raising a violet soul-flame in one hand and holding a hooked staff hung with a blue drowned-light lantern in the other, kelp swaying and bubbles rising. */
export function pub4() {
  const R = rng(97804);
  const b = hero(96, 124, 88, { build: 0.95, robe: 1, armL: [1.1, -0.6, 1.7, -1.8], armR: [1.0, 0.6, 1.5, 1.3] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, st = shaft(b.hands.R, -90, 34, 30), [tx, ty] = st.top;
  const crown = dome(b, 0.9) + `M${r1(hx - u * 0.55)} ${r1(hy - u * 0.35)}L${r1(hx - u * 0.75)} ${r1(hy - u * 1.2)}L${r1(hx - u * 0.35)} ${r1(hy - u * 0.75)}L${r1(hx - u * 0.15)} ${r1(hy - u * 1.6)}L${r1(hx + u * 0.1)} ${r1(hy - u * 0.8)}L${r1(hx + u * 0.4)} ${r1(hy - u * 1.4)}L${r1(hx + u * 0.5)} ${r1(hy - u * 0.75)}L${r1(hx + u * 0.85)} ${r1(hy - u * 1.1)}L${r1(hx + u * 0.55)} ${r1(hy - u * 0.35)}Z`;
  const hook = `M${r1(tx)} ${r1(ty + 2)}C${r1(tx)} ${r1(ty - 10)} ${r1(tx + 14)} ${r1(ty - 12)} ${r1(tx + 13)} ${r1(ty - 2)}`;
  const lan = [tx + 13, ty + 7];
  const hem = Array.from({ length: 8 }, (_, i) => { const x = hx - u * 1.9 + i * u * 0.55; return taper([[x, b.ground - 3, 2.2], [x + (i % 2 ? 1 : -1), b.ground + 1, 1.2], [x, b.ground + 3, 0.4]]); }).join('');
  const weeds = [-1, 1].map((d) => taper([[hx + d * u * 0.9, b.shoulderY + u * 0.4, 1.6], [hx + d * u * 1.2, b.shoulderY + u * 2.4, 1.0], [hx + d * u * 1.0, b.shoulderY + u * 3.8, 0.4]])).join('');
  const kelp = (x, h, k) => path(taper([[x, 132, 3], [x + k * 4, 132 - h * 0.35, 2.4], [x - k * 3, 132 - h * 0.7, 1.8], [x + k * 2, 132 - h, 0.6]]), '#123a4a');
  return svg(defsUB([[0, '#0a2a4a'], [0.5, '#141a4a'], [1, '#080a20']]), [
    rect('url(#sky)'), ...[[-20, 0.35], [10, 0.25], [40, 0.3]].map(([dx, op], i) => beam(60 + i * 40, -6, 40 + dx + i * 50, 140, 4, 20, '#8ac8ff', op * 0.6)).join(''),
    path('M128 120L136 72L196 62L206 66V124Z', '#141c3a'), path('M150 70V20M176 66V30', 'none', 'stroke="#141c3a" stroke-width="3"'), stroke('M150 30L170 34M150 44L172 46', 1.2, '#141c3a'),
    kelp(16, 70, 1), kelp(30, 50, -1), kelp(184, 60, -1), kelp(198, 44, 1),
    ground(124, '#0a1022'), path('M-6 124Q50 118 100 124T206 122V128H-6Z', '#18203a'),
    pool('lan', lan[0], lan[1], 16, '#6ac8ff', 0.9), pool('sf', lx, ly - 6, 18, '#b06aff', 0.9),
    g('filter="url(#rim)"', [fig(b), path(hem, SIL), path(crown, SIL), stroke(st.d, 2), stroke(hook, 2), stroke(`M${r1(tx + 13)} ${r1(ty - 2)}V${r1(lan[1] - 3)}`, 0.6), path(`M${r1(lan[0] - 2.6)} ${r1(lan[1] - 3.6)}h5.2v7.2h-5.2Z`, SIL)]),
    path(weeds, '#2a6a5a', 'opacity=".85"'), circ(lan[0], lan[1], 1.8, '#c8f0ff'),
    circ(hx - u * 0.18, hy - u * 0.02, u * 0.1, '#8ad8ff'), circ(hx + u * 0.18, hy - u * 0.02, u * 0.1, '#8ad8ff'),
    path(flame(lx, ly - 1, 7, 14, 1) + flame(lx - 2, ly - 2, 4, 9, -1), '#c89aff', 'opacity=".9"'), circ(lx, ly - 4, 1.4, '#ffffff'),
    ...Array.from({ length: 16 }, (_, i) => { const x = 20 + ((i * 37) % 170), y = 20 + ((i * 53) % 100); return `<circle cx="${x}" cy="${y}" r="${1 + (i % 3) * 0.6}" fill="none" stroke="#b8e4ff" stroke-width=".5" opacity=".7"/>`; }).join(''),
    specks(R, 30, 0, 0, 200, 120, '#8ac8ff', 0.2, 0.8),
  ]);
}

/** UB planeswalker 5: a nightmare-weaver with a crescent-horned veil floats over a sleeping town with arms spread, a silver needle in one hand, glowing threads running from her fingers down into the houses while grinning nightmare faces form in the clouds behind her. */
export function pub5() {
  const R = rng(97805);
  const b = hero(100, 104, 74, { build: 0.9, stance: 0.3, armL: [1.2, -0.5, 2.3, -1.0], armR: [1.2, -0.5, 2.3, -1.0] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const cres = `M${r1(hx - u * 1.5)} ${r1(hy - u * 2.2)}A${r1(u * 2.0)} ${r1(u * 2.0)} 0 1 0 ${r1(hx + u * 1.5)} ${r1(hy - u * 2.2)}A${r1(u * 1.7)} ${r1(u * 1.7)} 0 1 1 ${r1(hx - u * 1.5)} ${r1(hy - u * 2.2)}Z`;
  const veil = smooth([[hx - u * 0.5, hy - u * 0.4], [hx + u * 0.5, hy - u * 0.4], [hx + u * 1.0, hy + u * 1.6], [hx + u * 2.4, hy + u * 3.6, 0], [hx + u * 1.1, hy + u * 3.0], [hx - u * 0.6, hy + u * 0.8]]);
  const gown = smooth([[hx - u * 0.9, b.shoulderY + u * 0.1], [hx + u * 0.9, b.shoulderY + u * 0.1], [hx + u * 1.5, b.hipY + u * 1.0], [hx + u * 2.2, b.ground + u * 0.6, 0], [hx + u * 0.9, b.ground], [hx, b.ground + u * 1.5, 0], [hx - u * 0.9, b.ground], [hx - u * 2.2, b.ground + u * 0.6, 0], [hx - u * 1.5, b.hipY + u * 1.0]]);
  const nd = shaft(b.hands.R, -60, 10, 3);
  const homes = [[18, 8, 7], [32, 10, 9], [52, 7, 6], [140, 8, 8], [158, 10, 7], [178, 8, 9]];
  const threads = homes.map(([x, w, h], i) => { const [sx, sy] = i < 3 ? [lx, ly] : [rx, ry]; return `M${r1(sx)} ${r1(sy)}C${r1(sx + (x + w / 2 - sx) * 0.2)} ${r1(sy + 30)} ${r1(x + w / 2)} ${r1(100)} ${r1(x + w / 2)} ${r1(134 - h - w * 0.5)}`; }).join('');
  const face = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})" opacity=".8"><path d="M-7 -2q3 -3 5 0q-2 2 -5 0ZM2 -2q3 -3 5 0q-2 2 -5 0Z" fill="#c8a0ff"/><path d="M-9 4Q0 14 9 4Q0 9 -9 4Z" fill="#c8a0ff"/></g>`;
  return svg(defsUB([[0, '#05041a'], [0.5, '#2a1a5a'], [1, '#2a4a8a']]), [
    rect('url(#sky)'), path(cloud(36, 30, 40) + cloud(166, 24, 44), '#2a2050', 'opacity=".9"'), face(36, 28, 1.4), face(166, 22, 1.6),
    pool('mn', 100, 50, 60, '#8a6aff', 0.35),
    path('M-6 140V132H206V140Z', '#0e1030'), path(homes.map(([x, w, h]) => house(x, 134, w, h)).join(''), '#141838'), ...homes.map(([x, w, h]) => path(`M${x + w * 0.3} ${134 - h * 0.6}h${r1(w * 0.3)}v${r1(h * 0.3)}h${r1(-w * 0.3)}Z`, '#ffe8a0', 'opacity=".8"')).join(''),
    glowLine(threads, 0.5, '#b08aff', '#e8dcff', 0.5),
    path(cres, '#c8b0ff', 'filter="url(#glow)" opacity=".8"'), path(cres, '#f0e8ff'),
    g('filter="url(#rim)"', [path(veil, SIL), path(gown, SIL), fig(b), path(dome(b, 0.9), SIL), stroke(nd.d, 1)]),
    pool('nd', nd.top[0], nd.top[1], 8, '#c8e4ff', 0.9), pool('lh', lx, ly, 10, '#8ac8ff', 0.85),
    specks(R, 40, 0, 0, 200, 120, '#d8c8ff', 0.2, 0.9), sparkles(R, 10, 20, 40, 180, 110, '#c8e4ff', 1.6),
  ]);
}

/** UB planeswalker 6: a tentacle-faced mind-flayer sorcerer with a towering ridged collar raises a pulsing psychic orb in one hand and grips a clawed staff in the other, vast blue and violet mind-rings spreading across the sky as rows of hypnotized thralls stand with glowing eyes in an alien city below. */
export function pub6() {
  const R = rng(97806);
  const b = hero(100, 122, 86, { build: 1.0, robe: 1, armL: [1.0, -0.8, 1.4, -2.2], armR: [1.2, 0.5, 2.0, 1.4] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, st = shaft(b.hands.R, -90, 32, 32), [tx, ty] = st.top;
  const cran = smooth([[hx - u * 0.55, hy], [hx - u * 0.7, hy - u * 0.9], [hx - u * 0.2, hy - u * 1.55], [hx + u * 0.4, hy - u * 1.45], [hx + u * 0.7, hy - u * 0.8], [hx + u * 0.55, hy]]);
  const tents = [-0.45, -0.15, 0.15, 0.45].map((k, i) => [[hx + k * u, hy + u * 0.3, u * 0.22], [hx + k * u * 1.5, hy + u * 1.0, u * 0.18], [hx + k * u * 2.6 + (i % 2 ? 1 : -1), hy + u * 1.6, u * 0.13], [hx + k * u * 3.6, hy + u * 1.5, u * 0.06]]);
  const collar = [-1, 1].map((d) => `M${r1(hx + d * u * 0.5)} ${r1(b.shoulderY + u * 0.2)}L${r1(hx + d * u * 1.6)} ${r1(hy - u * 1.4)}L${r1(hx + d * u * 1.3)} ${r1(hy - u * 0.2)}L${r1(hx + d * u * 2.0)} ${r1(hy - u * 0.6)}L${r1(hx + d * u * 1.5)} ${r1(b.shoulderY + u * 0.5)}Z`).join('');
  const claw = [-1, 0, 1].map((k) => taper([[tx, ty + 2, 1.6], [tx + k * 4, ty - 4, 1.2], [tx + k * 2, ty - 9, 0.4]])).join('');
  const thrall = (x, h) => { const t = biped({ x, ground: 130, h, build: 0.9, robe: 1, armL: [0.3, 1.0, 0.5, 2.1], armR: [0.3, 1.0, 0.5, 2.1] }); return { svg: fig(t), eyes: circ(x - t.unit * 0.2, t.head[1], 0.5, '#8ad8ff') + circ(x + t.unit * 0.2, t.head[1], 0.5, '#8ad8ff') }; };
  const th = [[14, 26], [30, 22], [46, 24], [154, 24], [170, 22], [186, 26]].map(([x, h]) => thrall(x, h));
  return svg(defsUB([[0, '#06021a'], [0.5, '#2a1460'], [1, '#2a5a9a']]), [
    rect('url(#sky)'), ...[90, 70, 52, 36].map((r, i) => `<circle cx="${r1(lx)}" cy="${r1(ly - 6)}" r="${r}" fill="none" stroke="${i % 2 ? '#8ac8ff' : '#b06aff'}" stroke-width="${2.4 - i * 0.3}" opacity=".5" filter="url(#glow)"/><circle cx="${r1(lx)}" cy="${r1(ly - 6)}" r="${r}" fill="none" stroke="${i % 2 ? '#d8f0ff' : '#ecd8ff'}" stroke-width=".6" opacity=".8"/>`).join(''),
    path('M4 130V70l6 -14 6 14V130ZM24 130V84l4 -18 4 18V130ZM168 130V76l5 -20 5 20V130ZM186 130V88l6 -12 6 12V130Z', '#1a1440'),
    ground(126, '#0a0820'), path('M-6 126H206V129H-6Z', '#2a2a5a'),
    pool('orb', lx, ly - 6, 22, '#b06aff', 0.95), pool('orb2', lx + 3, ly - 8, 14, '#6ac8ff', 0.9),
    g('filter="url(#rim)"', [path(collar, SIL), fig(b), path(cran, SIL), path(tents.map(taper).join(''), SIL), stroke(st.d, 2), path(claw, SIL), ...th.map((t) => t.svg)]),
    stroke(tents.map((p) => 'M' + p.map(([x, y]) => `${r1(x)} ${r1(y)}`).join('L')).join(''), 0.4, '#c8a0ff', 'opacity=".8"'),
    circ(hx - u * 0.22, hy - u * 0.1, u * 0.1, '#e8d8ff'), circ(hx + u * 0.22, hy - u * 0.1, u * 0.1, '#e8d8ff'),
    circ(lx, ly - 6, 4, '#e8d8ff'), stroke(`M${r1(lx - 2.6)} ${r1(ly - 6)}q1.3 -2 2.6 0q1.3 2 2.6 0`, 0.5, '#8a5ae0'), pool('cl', tx, ty - 4, 10, '#8ac8ff', 0.8),
    ...th.map((t) => t.eyes), specks(R, 30, 0, 0, 200, 120, '#d8c8ff', 0.2, 0.8),
  ]);
}
