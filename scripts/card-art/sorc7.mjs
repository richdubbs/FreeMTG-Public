// Sorceries, part 7: three-color black-red-green, blue-black-green, blue-black-red and blue-red-green, one scene per cost.
import { svg, lin, ramp, blur, rect, path, g, circ, ridge, pine, oak, fern, specks, smooth, rimFilter, rng, between, r1, eye, moon, solid } from './kit.mjs';
import { biped, taper, HEADS } from './anatomy.mjs';
import { cloud } from './pairs1.mjs';
import { horns, fireGrad, flames } from './pairs2.mjs';
import { SIL, pool, fig, stroke, bolt, zap, beam, glyph, vortex, tendrils, rays, sparkles, troop } from './spellkit.mjs';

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
const ship = (x, y, s, a = 0, fill = SIL) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})"><path d="M-20 0Q-16 8 0 8Q16 8 22 -2L24 -8L18 -2Z" fill="${fill}"/><path d="M0 0V-24M-10 0V-16" stroke="${fill}" stroke-width="1.6"/><path d="M1 -22Q12 -16 14 -4H1ZM-9 -15Q-2 -10 -1 -3H-9Z" fill="${fill}"/></g>`;
const house = (x, y, s = 1) => `M${r1(x)} ${r1(y)}v${r1(-5 * s)}l${r1(3.5 * s)} ${r1(-3.5 * s)}l${r1(3.5 * s)} ${r1(3.5 * s)}v${r1(5 * s)}Z`;
const tower = (x, y, w, h) => `M${r1(x - w / 2)} ${r1(y)}V${r1(y - h)}h${r1(w * 0.2)}v-2h${r1(w * 0.2)}v2h${r1(w * 0.2)}v-2h${r1(w * 0.2)}v2h${r1(w * 0.2)}V${r1(y)}Z`;
const kneelLegs = (b, dir = -1, gy = b.ground) => { const u = b.unit, x = b.head[0], hy = b.hipY + u * 0.1, kx = x + dir * u * 1.8, w = u * 0.55; return taper([[x + dir * u * 0.2, hy, w * 1.25], [kx, hy - u * 0.1, w], [kx + dir * u * 0.1, gy - u * 0.3, w * 0.8]]) + `M${r1(kx - u * 0.3)} ${r1(gy - u * 0.5)}h${r1(u * 0.6)}l${r1(dir * u * 0.5)} ${r1(u * 0.5)}h${r1(-dir * u * 1.3)}Z` + taper([[x - dir * u * 0.2, hy, w * 1.25], [x - dir * u * 0.5, gy - u * 0.35, w], [x - dir * u * 2.3, gy - u * 0.25, w * 0.7]]); };
const kneelR = (x, gy, h, dir, arms) => { const b = biped({ x, ground: gy + h * 0.147, h, build: 1.05, stance: 0.4, ...arms }); const id = `kr${x}${gy}`; return { b, svg: `<clipPath id="${id}"><rect x="-10" y="-10" width="220" height="${r1(b.hipY + b.unit * 0.3 + 10)}"/></clipPath><g clip-path="url(#${id})">${fig(b)}</g>${path(kneelLegs(b, dir, gy), SIL)}` }; };
const palm = (x, y, h, lean, fill) => { const tx = x + lean, ty = y - h; return path(taper([[x, y, h * 0.08], [x + lean * 0.4, y - h * 0.5, h * 0.06], [tx, ty, h * 0.05]]) + [200, 230, 265, 300, 335, 160, 20].map((a) => { const c = Math.cos((a * Math.PI) / 180), s = Math.sin((a * Math.PI) / 180), L = h * 0.42; return taper([[tx, ty, h * 0.07], [tx + c * L * 0.5, ty + s * L * 0.5 - h * 0.06, h * 0.06], [tx + c * L, ty + s * L * 0.6 + h * 0.1, h * 0.012]]); }).join(''), fill); };
const deadTree = (x, y, h, fill, dir = 1) => path(taper([[x, y, h * 0.1], [x + dir * h * 0.05, y - h * 0.5, h * 0.06], [x - dir * h * 0.05, y - h, h * 0.02]]) + taper([[x + dir * h * 0.04, y - h * 0.45, h * 0.04], [x + dir * h * 0.25, y - h * 0.7, h * 0.02], [x + dir * h * 0.4, y - h * 0.72, h * 0.01]]) + taper([[x, y - h * 0.65, h * 0.035], [x - dir * h * 0.22, y - h * 0.85, h * 0.01]]), fill);
const waves = (R, n, x0, x1, y0, y1, color, op = 0.6) => stroke(Array.from({ length: n }, () => { const x = between(R, x0, x1), y = between(R, y0, y1), w = between(R, 4, 10); return `M${r1(x)} ${r1(y)}q${r1(w / 2)} -2 ${r1(w)} 0`; }).join(''), 0.7, color, `opacity="${op}"`);
const flat = (cx, cy, k, body) => `<g transform="translate(${cx} ${cy}) scale(1 ${k}) translate(${-cx} ${-cy})">${body}</g>`;
const fork = (x0, y0, x1, y1, seed, w, glow, core) => { const R = rng(seed); const main = bolt(x0, y0, x1, y1, seed, 8, 8); const mx = x0 + (x1 - x0) * 0.5, my = y0 + (y1 - y0) * 0.5; return zap(main, w, glow, core) + zap(bolt(mx, my, mx + between(R, -24, 24), my + (y1 - y0) * 0.35, seed + 7, 4, 5), w * 0.6, glow, core); };

/* ------------------------------------------------------------------ creatures */

const panther = (x, y, s, flip = 1) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">${solid(smooth([[-26, -2], [-22, -10], [-6, -12], [8, -11], [16, -6], [14, 2], [-8, 4], [-22, 3]]) + smooth([[12, -9], [15, -15], [16, -21, 0], [20, -17], [24, -17], [27, -21, 0], [28, -15], [33, -12], [35, -9, 0], [31, -6], [22, -4], [14, -3]]) + taper([[12, 0, 5], [17, 8, 3.6], [19, 15, 2.8], [23, 17, 2.2]]) + taper([[6, 2, 5], [6, 10, 3.6], [4, 15, 2.8], [8, 17, 2.2]]) + taper([[-17, 0, 7], [-11, 8, 4.4], [-19, 15, 3], [-15, 17, 2.4]]) + taper([[-22, -1, 7], [-28, 8, 4.4], [-26, 15, 3], [-22, 17, 2.4]]) + taper([[-24, -6, 3], [-36, -12, 2.4], [-46, -8, 1.8], [-50, 0, 1.4]]), SIL)}</g>`;
const tigerLeap = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${solid(smooth([[-24, 0], [-20, -8], [-4, -10], [10, -10], [18, -6], [16, 2], [-6, 4], [-20, 4]]) + smooth([[14, -8], [17, -14], [18, -20, 0], [22, -16], [26, -16], [29, -20, 0], [30, -14], [35, -11], [38, -7, 0], [33, -4], [30, -2], [36, 0, 0], [26, 0], [16, -1]]) + taper([[12, -2, 5], [22, -6, 3.6], [32, -4, 2.6], [36, -2, 2]]) + taper([[8, 0, 5], [18, 4, 3.6], [28, 6, 2.6], [32, 8, 2]]) + taper([[-16, 0, 7], [-28, 4, 4.4], [-40, 8, 2.8], [-44, 10, 2.2]]) + taper([[-20, -2, 7], [-32, 0, 4.4], [-44, 0, 2.8], [-48, 2, 2.2]]) + taper([[-22, -6, 3], [-34, -14, 2.4], [-40, -24, 1.8], [-36, -30, 1.4]]), SIL)}</g>`;
const tigerStripes = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${stroke('M-14 -9l3 7M-8 -10l2 8M-2 -10l3 7M4 -10l1 7M10 -9l-1 6M-18 -6l3 6M20 -13l2 3M24 -14l1 3', 1.2, '#ff8a2a', 'opacity=".85"')}</g>`;
const croc = (x, y, s, a) => {
  const sil = solid(smooth([[-40, 2], [-30, -7], [-8, -11], [12, -10], [26, -7], [32, -2], [24, 4], [-8, 6], [-34, 6]]) + taper([[-34, 0, 12], [-56, 2, 7], [-78, 6, 2]]) + 'M24 -9L42 -16L64 -26L69 -22L46 -6L28 -2Z' + 'M28 1L46 3L66 6L66 10L44 10L26 6Z' + 'M26 -10l4 -5 5 4Z' + taper([[16, 2, 5], [24, 8, 3.6], [30, 8, 2.4]]) + taper([[8, 4, 5], [6, 12, 3.6], [12, 14, 2.4]]) + taper([[-24, 4, 6], [-30, 12, 4], [-24, 14, 3]]) + 'M-32 -7l3 -4 3 4 3 -4 3 4 3 -4 3 4 3 -4 3 4 3 -4 3 4 3 -4 3 4Z', SIL);
  const teeth = Array.from({ length: 6 }, (_, i) => { const t = i / 5, ux = 40 + t * 26, uy = -7.6 - t * 13, lx = 40 + t * 24, ly = 3.2 + t * 2.6; return `M${r1(ux)} ${r1(uy)}l1.4 3.4l1.6 -3.8ZM${r1(lx)} ${r1(ly)}l1.4 -3.4l1.6 3.6Z`; }).join('');
  const T = `transform="translate(${x} ${y}) rotate(${a}) scale(${s})"`;
  return { sil: `<g ${T}>${sil}</g>`, extra: `<g ${T}>${path('M44 -5L64 -18L64 4L44 4Z', '#ff4a2a', 'opacity=".55" filter="url(#glow)"')}${path(teeth, '#f0e8d0')}${circ(30, -11, 1.2, '#ffd04a')}</g>` };
};
const rex = (x, y, s, flip = 1) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">${solid(smooth([[-30, -30], [-12, -40], [8, -44], [22, -42], [26, -32], [14, -22], [-10, -18], [-30, -22]]) + 'M14 -42L20 -54L36 -62L54 -60L58 -54L42 -52L36 -50L52 -46L54 -42L38 -41L24 -32Z' + 'M20 -55l3 -5 4 3Z' + taper([[-26, -28, 14], [-48, -30, 9], [-72, -26, 4.4], [-92, -18, 1.4]]) + taper([[-4, -28, 16], [4, -12, 9], [-4, 2, 6], [2, 12, 5]]) + 'M-4 11L12 11L16 15L-6 15Z' + taper([[-16, -26, 14], [-24, -10, 8], [-16, 3, 5.4], [-22, 12, 4.4]]) + 'M-30 11L-16 11L-12 15L-32 15Z' + taper([[18, -34, 3.4], [26, -28, 2.2], [28, -24, 1.4]]) + 'M-10 -42l3 -5 3 4 3 -5 3 4 3 -5 3 4Z', SIL)}${path('M37 -51L52 -47L52 -43L38 -43Z', '#ff5a2a', 'opacity=".7" filter="url(#soft)"')}${path('M38 -52l1.2 2.6l1.2 -2.6M42 -51.6l1.2 2.6l1.2 -2.6M46 -51l1.2 2.6l1.2 -2.6M40 -41.4l1.2 -2.6l1.2 2.6M44 -41.4l1.2 -2.6l1.2 2.6', '#f0e8d0')}${circ(40, -57, 1.4, '#ffd04a')}</g>`;
const headAt = (d, x, y, rot, s, flip = 1) => `<path d="${d}" transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(rot)}) scale(${r1(s * flip)} ${r1(s)})"/>`;

/* ------------------------------------------------------------------ black-red-green */

/** BRG sorcery 3: a skull-masked shaman kneeling at a jungle fire pit inside a violet rune ring, dripping blood from his hand into the flames, as a panther slinks out of the ferns behind him. */
export function sbrg3() {
  const R = rng(97003);
  const s = kneelR(100, 122, 48, -1, { armL: [1.0, 0.2, 2.0, 0.2], armR: [0.2, -1.2, 0.5, -2.6] });
  const [lx, ly] = s.b.hands.L, [rx, ry] = s.b.hands.R, [hx, hy] = s.b.head;
  return svg(defsBRG(), [
    rect('url(#sky)'), moon(160, 30, 9, '#e8607a', 2),
    g('', Array.from({ length: 8 }, (_, i) => oak(R, i * 28 + 4, 112, between(R, 36, 50), '#1e2a12'))), ridge(R, 112, 2, 6, '#1a2410'),
    ground(118, '#2a1a10'),
    flat(60, 122, 0.32, glyph(60, 122, 26, '#c06aff', 10)), pool('pf', 60, 116, 30, '#ff8a2a', 0.7),
    path(flames(R, 9, 48, 72, 122, 10, 28, 4, 8), 'url(#fire)'),
    g('filter="url(#rim)"', [panther(150, 104, 0.95, -1), s.svg, path(skullD(hx, hy - 1, 0.62), SIL), stroke(`M${r1(rx)} ${r1(ry + 6)}V${r1(ry - 10)}`, 1.6, SIL)]),
    path(skullD(hx, hy - 1, 0.55), '#e8d8c0'), sockets(hx, hy - 1, 0.55, '#ff3a1a'),
    path(skullD(rx, ry - 13, 0.5), '#e8d8c0'), sockets(rx, ry - 13, 0.5, '#c06aff'),
    ...[0, 1, 2].map((k) => circ(lx - 1, ly + 5 + k * 4.5, 1 - k * 0.15, '#d01a2a')),
    fern(4, 122, 30, -1.3, 0.1, '#2a4a18'), fern(196, 122, 26, -1.9, -0.1, '#2a4a18'), fern(186, 124, 22, -1.2, 0.12, '#2a4a18'),
    eye(120, 89, 1.2, '#ffd04a', -1), sparkles(R, 8, 40, 60, 90, 100, '#d08aff', 1.6),
    specks(R, 30, 30, 50, 110, 120, '#ffb050', 0.3, 1),
  ]);
}

/** BRG sorcery 4: a huge crocodile bursting jaws-first out of a blood-red jungle river, a spear hunter falling back on the bank as the trees burn. */
export function sbrg4() {
  const R = rng(97004);
  const c = croc(108, 96, 1.05, -24);
  const h = biped({ x: 28, ground: 110, h: 34, build: 0.95, stance: 1.2, armL: [0.8, -0.2, 1.4, -0.9], armR: [-0.4, -1.0, 0.2, -2.2] });
  return svg(defsBRG([ramp('blood', 104, 146, ['#a01a2a', '#2a0410'])]), [
    rect('url(#sky)'), g('', Array.from({ length: 6 }, (_, i) => palm(i * 40 + 6, 104, between(R, 34, 46), between(R, -8, 8), '#1e2a12'))),
    path(flames(R, 14, 0, 200, 102, 8, 24, 3, 7), 'url(#fire)', 'opacity=".85"'), path(cloud(60, 40, 30) + cloud(150, 30, 26), '#3a0a2a', 'opacity=".55" filter="url(#smoke)"'),
    path('M-6 104H206V146H-6Z', 'url(#blood)'), path('M-6 104L50 106L36 116L-6 118Z', '#1a1a0a'),
    g('filter="url(#rim)"', [c.sil, `<g transform="rotate(-10 28 110)">${fig(h)}</g>`, stroke(`M${r1(h.hands.R[0] - 8)} ${r1(h.hands.R[1] + 16)}L${r1(h.hands.R[0] + 10)} ${r1(h.hands.R[1] - 20)}`, 1.4, SIL)]), c.extra,
    path('M-6 115Q100 110 206 113V146H-6Z', 'url(#blood)'), path('M-6 104L50 106L40 114L-6 117Z', '#1a1a0a'),
    path('M60 116Q66 100 74 112Q80 96 86 110Q94 94 100 112Q108 100 112 116Q90 124 60 116Z', '#e04a5a', 'opacity=".8"'), path('M50 120Q100 112 150 120Q100 126 50 120Z', '#3a0410'),
    ...Array.from({ length: 14 }, () => circ(between(R, 56, 140), between(R, 74, 104), between(R, 0.8, 2), '#e8607a', 'opacity=".85"')).join(''),
    stroke('M10 128q10 -2 20 0M120 132q14 -2 28 0M150 124q8 -2 16 0', 0.7, '#ff8a8a', 'opacity=".5"'),
    fern(196, 106, 26, -2.0, -0.08, '#2a4a18'), specks(R, 30, 0, 20, 200, 104, '#ffb050', 0.3, 1),
  ]);
}

/** BRG sorcery 5: a striped jungle tiger leaping over a roaring bonfire between skull totems as two tribal drummers beat the ritual under a blood moon. */
export function sbrg5() {
  const R = rng(97005);
  const d1 = biped({ x: 26, ground: 128, h: 40, build: 1.0, stance: 1.0, armL: [0.6, 0.2, 0.8, 1.2], armR: [1.0, -0.8, 1.6, 0.4] });
  const d2 = biped({ x: 176, ground: 128, h: 38, build: 1.0, stance: 1.0, armL: [1.0, -0.8, 1.6, 0.4], armR: [0.6, 0.2, 0.8, 1.2] });
  const drum = (x) => `M${x - 5} 112h10l-1 16h-8Z`;
  const totem = (x, h) => stroke(`M${x} 128V${128 - h}`, 2, SIL) + path(skullD(x, 128 - h - 4, 0.6), SIL);
  return svg(defsBRG(), [
    rect('url(#sky)'), moon(100, 34, 18, '#e8506a', 2.2), path(cloud(40, 30, 24) + cloud(166, 40, 22), '#4a1a5a', 'opacity=".6" filter="url(#smoke)"'),
    g('', Array.from({ length: 9 }, (_, i) => oak(R, i * 24, 124, between(R, 30, 44), '#1e2a12'))), ground(124, '#2a1a10'),
    pool('bf', 100, 112, 50, '#ff7a1a', 0.7), path(flames(R, 12, 80, 120, 128, 18, 46, 5, 10), 'url(#fire)'), path('M80 128l20 -6 20 6Z', '#2a1408'),
    g('filter="url(#rim)"', [fig(d1), fig(d2), path(drum(40) + drum(160), SIL), totem(58, 34), totem(142, 34), totem(14, 22), totem(192, 22), tigerLeap(100, 70, 1.35)]),
    tigerStripes(100, 70, 1.35), eye(146, 59, 1.2, '#ffd04a'),
    ...[58, 142].map((x) => path(skullD(x, 90, 0.52), '#e8d8c0') + sockets(x, 90, 0.52, '#c06aff')).join(''),
    sparkles(R, 10, 20, 40, 180, 100, '#d08aff', 1.4), specks(R, 40, 60, 40, 140, 120, '#ffb050', 0.3, 1.2),
  ]);
}

/** BRG sorcery 6: a huge tyrant lizard roaring in a burning jungle under a blood moon, tiny hunters fleeing between its feet. */
export function sbrg6() {
  const R = rng(97006);
  return svg(defsBRG(), [
    rect('url(#sky)'), moon(52, 32, 16, '#e8506a', 2.4), path(cloud(150, 30, 30) + cloud(30, 60, 20), '#3a0a2a', 'opacity=".6" filter="url(#smoke)"'),
    g('', Array.from({ length: 7 }, (_, i) => palm(i * 32 + 6, 124, between(R, 40, 56), between(R, -10, 10), '#1a2410'))),
    path(flames(R, 18, 0, 200, 122, 12, 34, 4, 9), 'url(#fire)', 'opacity=".9"'), ground(124, '#2a1a0c'),
    g('filter="url(#rim)"', [rex(116, 112, 1.2, -1), troop(R, 20, 44, 124, 8, SIL), troop(R, 150, 170, 124, 7, SIL)]),
    path('M60 126Q100 120 150 126', 'none', 'stroke="#ff6a2a" stroke-width=".8" opacity=".5"'),
    fern(4, 128, 22, -1.2, 0.1, '#2a4a18'), fern(196, 130, 22, -1.9, -0.1, '#2a4a18'),
    stroke('M40 44q-6 -4 -10 -2M36 50q-8 -2 -12 2M42 38q-4 -6 -8 -6', 0.8, '#ffd0a0', 'opacity=".5"'),
    specks(R, 50, 0, 20, 200, 124, '#ffb050', 0.3, 1.2), sparkles(R, 6, 120, 20, 200, 80, '#d08aff', 1.4),
  ]);
}

const dragonHead = (x, y, rot, s, flip = 1) => {
  const T = `transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(rot)}) scale(${r1(s * flip)} ${r1(s)})"`;
  const upper = smooth([[-3, 5], [-5, -4], [-1, -9], [-10, -19, 0], [5, -11], [10, -11.5], [16, -9], [26, -7], [31, -4, 0], [28, -1], [16, 0], [7, 2]]);
  const lower = smooth([[3, 4], [12, 5], [27, 12, 0], [24, 15], [11, 13], [1, 10]]);
  const frill = 'M-2 -4l-9 -1 6 -4ZM-3 2l-8 4 4 -6ZM3 -10l-2 -9 6 6Z';
  const teeth = [0, 1, 2, 3].map((k) => `M${r1(14 + k * 3.4)} ${r1(-0.4 - k * 0.2)}l1.1 3l1.1 -3ZM${r1(13 + k * 3.2)} ${r1(5.6 + k * 1.6)}l1 -2.8l1.2 2.6Z`).join('');
  const a = (rot * Math.PI) / 180, P = (lx, ly) => [x + Math.cos(a) * lx * s * flip - Math.sin(a) * ly * s, y + Math.sin(a) * lx * s * flip + Math.cos(a) * ly * s];
  return { sil: `<g ${T}>${solid(upper + lower + frill)}</g>`, extra: `<g ${T}>${path('M10 2L28 2L26 10L10 6Z', '#ff5a2a', 'opacity=".6" filter="url(#soft)"')}${path(teeth, '#f0e8d0')}${eye(12, -6, 1.6, '#ffd04a')}</g>`, mouth: P(27, 5), P };
};
const miniSoldier = (x, gy, h, flip = 1) => { const b = biped({ x: 0, ground: 0, h, build: 1.05, stance: 1.3, armL: [0.6, 0.6, 1.2, 0.2], armR: [0.5, 0.4, 0.4, 1.4] }); const u = b.unit, [hx, hy] = b.head, [sx, sy] = b.hands.R; return `<g transform="translate(${x} ${gy}) scale(${flip} 1)">${fig(b)}${path(`M${r1(hx - u * 0.7)} ${r1(hy + u * 0.1)}Q${r1(hx)} ${r1(hy - u * 1.3)} ${r1(hx + u * 0.7)} ${r1(hy + u * 0.1)}l${r1(u * 0.3)} ${r1(u * 0.2)}h${r1(-u * 2)}Z`, SIL)}${stroke(`M${r1(sx - u * 1.6)} ${r1(sy + u * 1.2)}L${r1(sx + u * 1.8)} ${r1(sy - u * 3.2)}`, u * 0.25, SIL)}</g>`; };

/** BRG sorcery 7: a three-headed black hydra rearing out of a boiling lava swamp, horned dragon heads with open fanged jaws, the left one blasting a torrent of fire and the right one drooling glowing violet venom, burning jungle and fleeing spearmen tiny below. */
export function sbrg7() {
  const R = rng(97007);
  const neckL = taper([[84, 118, 22], [70, 96, 15], [56, 78, 11], [50, 62, 9]]);
  const neckM = taper([[100, 112, 24], [104, 86, 16], [98, 62, 12], [100, 44, 9]]);
  const neckR = taper([[116, 118, 22], [130, 98, 15], [142, 80, 11], [148, 64, 9]]);
  const body = smooth([[54, 132], [68, 108], [100, 100], [132, 108], [148, 132]]);
  const hL = dragonHead(50, 62, 30, 1.25, -1), hM = dragonHead(100, 44, -40, 1.25), hR = dragonHead(148, 64, 28, 1.25);
  const [fx, fy] = hL.mouth, [vx, vy] = hR.mouth;
  return svg(defsBRG(), [
    rect('url(#sky)'), moon(100, 20, 11, '#e8506a', 2.6), path(cloud(30, 26, 26) + cloud(174, 22, 26), '#3a0a2a', 'opacity=".6" filter="url(#smoke)"'),
    g('', Array.from({ length: 10 }, (_, i) => palm(i * 22 + 2, 126, between(R, 22, 32), between(R, -6, 6), '#1a2410'))), path(flames(R, 16, 0, 200, 126, 6, 18, 3, 7), 'url(#fire)', 'opacity=".8"'),
    ground(124, '#3a0a08'), path('M-6 124Q100 116 206 124V146H-6Z', '#ff6a1a', 'opacity=".7" filter="url(#glow)"'), path('M-6 128Q100 122 206 128V146H-6Z', '#5a1008'),
    g('filter="url(#rim)"', [solid(neckL + neckM + neckR + body), hL.sil, hM.sil, hR.sil]), hL.extra, hM.extra, hR.extra,
    beam(fx, fy, 22, 126, 3, 20, '#ff5a1a', 0.45), beam(fx, fy, 22, 124, 2, 13, 'url(#fire)', 0.95), beam(fx, fy, 22, 122, 1, 5, '#fff6c4', 0.8), fireball(fx - 3, fy + 3, 3.4),
    path(flames(R, 8, 4, 40, 132, 8, 22, 3, 7), 'url(#fire)'),
    stroke(`M${r1(vx - 2)} ${r1(vy)}q-1 8 1 14M${r1(vx + 1)} ${r1(vy + 1)}q2 10 0 20M${r1(vx - 4)} ${r1(vy)}q-2 6 -1 10`, 3.2, '#c06aff', 'filter="url(#glow)"'),
    stroke(`M${r1(vx - 2)} ${r1(vy)}q-1 8 1 14M${r1(vx + 1)} ${r1(vy + 1)}q2 10 0 20M${r1(vx - 4)} ${r1(vy)}q-2 6 -1 10`, 1.4, '#e8c8ff'),
    ...[0, 1, 2, 3].map((k) => circ(vx + (k % 2 ? 1 : -1) * 1.5, vy + 26 + k * 7, 1.8 - k * 0.2, '#d08aff', 'filter="url(#soft)"') + circ(vx + (k % 2 ? 1 : -1) * 1.5, vy + 26 + k * 7, 1 - k * 0.1, '#f0e0ff')).join(''),
    `<ellipse cx="${r1(vx)}" cy="130" rx="14" ry="3" fill="#a04aff" opacity=".7" filter="url(#soft)"/>`,
    g('filter="url(#rim)"', [miniSoldier(30, 138, 14, -1), miniSoldier(44, 139, 13, -1), miniSoldier(170, 138, 14, 1), miniSoldier(184, 139, 13, 1)]),
    ...Array.from({ length: 8 }, () => circ(between(R, 60, 140), between(R, 120, 140), between(R, 1, 3), '#ffd04a', 'opacity=".8"')).join(''),
    specks(R, 50, 0, 0, 200, 124, '#ffb050', 0.3, 1.2),
  ]);
}

/* ------------------------------------------------------------------ blue-black-green */

/** UBG sorcery 3: a bog witch on a swamp bank stirring a glowing green cauldron with a long ladle, a violet skull of vapor rising and a small tentacle curling out of the brew. */
export function subg3() {
  const R = rng(97103);
  const w = biped({ x: 70, ground: 124, h: 54, build: 0.95, robe: 1, armL: [0.8, -0.8, 1.2, -2.0], armR: [1.2, 0.4, 2.4, 0.6] });
  const [hx, hy] = w.hands.R;
  const tent = taper([[118, 98, 4], [124, 88, 3], [120, 80, 2.2], [114, 80, 1.4], [114, 84, 1]]);
  return svg(defsUBG(), [
    rect('url(#sky)'), moon(160, 30, 10, '#d8f0e0', 2.4),
    deadTree(20, 112, 60, '#141e1e', 1), deadTree(184, 112, 70, '#141e1e', -1), path('M150 112V84l12 -10 12 10V112ZM150 112l-4 14M174 112l4 14M162 112v14', '#141e1e', 'stroke="#141e1e" stroke-width="1.4"'), path('M158 92h6v6h-6Z', '#d8ff8a'),
    path('M-6 112H206V146H-6Z', 'url(#sea)'), path('M-6 120L60 116L150 120L160 128H-6Z', '#1a2a1a'), waves(R, 12, 0, 200, 114, 140, '#8ae0d0', 0.5),
    pool('cg', 110, 96, 26, '#8aff6a', 0.55),
    `<g transform="translate(110 70)" opacity=".75">${path(skullD(0, 0, 1.4), '#a86aff', 'filter="url(#soft)"')}${sockets(0, 0, 1.4, '#1a0a2a')}</g>`, stroke('M104 92q-6 -8 2 -14M116 92q6 -8 -2 -14', 1.4, '#8aff6a', 'opacity=".6" filter="url(#soft)"'),
    g('filter="url(#rim)"', [`<g transform="rotate(6 70 124)">${fig(w)}${path(cowl(w, 1), SIL)}${stroke(`M${r1(hx - 4)} ${r1(hy - 6)}L${r1(108)} ${r1(104)}`, 1.6, SIL)}</g>`, path('M92 98h36q2 16 -8 22h-20q-10 -6 -8 -22Z', SIL), stroke('M98 118l-4 6M122 118l4 6', 2, SIL), path(tent, SIL)]),
    `<ellipse cx="110" cy="98" rx="18" ry="3" fill="#9aff7a"/>`, ...[0, 1, 2, 3].map((k) => circ(100 + k * 6, 96 - (k % 2) * 2, 1.4, '#d8ffc0')).join(''),
    sparkles(R, 6, 54, 42, 76, 64, '#8affd8', 1.8), specks(R, 30, 0, 20, 200, 112, '#c8b0ff', 0.3, 1),
  ]);
}

/** UBG sorcery 7: a drowned stepped temple heaving up out of a misty swamp, water pouring down its steps, giant tentacles coiled around its spire and violet light blazing from its door, a lone lantern boat below. */
export function subg7() {
  const R = rng(97107);
  const temple = 'M44 124V110H58V96H70V82H82V68H90V48L100 26L110 48V68H118V82H130V96H142V110H156V124Z';
  const t1 = taper([[30, 130, 12], [40, 100, 10], [62, 86, 8], [88, 78, 6], [112, 64, 5], [116, 54, 4], [104, 50, 3], [96, 56, 2]]);
  const t2 = taper([[176, 132, 12], [166, 104, 10], [142, 98, 8], [118, 96, 6], [100, 90, 5], [92, 82, 3], [98, 76, 2]]);
  const t3 = taper([[150, 130, 8], [182, 100, 6], [188, 74, 4], [178, 62, 2.4], [172, 68, 1.4]]);
  return svg(defsUBG(), [
    rect('url(#sky)'), moon(100, 18, 9, '#e0d0ff', 3), path(cloud(36, 30, 28) + cloud(168, 26, 26), '#3a2a5a', 'opacity=".6" filter="url(#smoke)"'),
    deadTree(8, 120, 54, '#1a2a24', 1), deadTree(194, 120, 60, '#1a2a24', -1),
    pool('tg', 100, 104, 30, '#b06aff', 0.7),
    g('filter="url(#rim)"', [path(temple + t1 + t2 + t3, SIL)]),
    path('M94 124V112Q100 104 106 112V124Z', '#d8a0ff'), path('M96 124V113Q100 108 104 113V124Z', '#ffffff', 'opacity=".7"'), beam(100, 118, 100, 140, 6, 16, '#b06aff', 0.35),
    stroke('M60 110v12M74 96v26M128 96v26M142 110v12M86 82v12M116 82v12', 1.2, '#8ad0ff', 'opacity=".7"'),
    path('M-6 122H206V146H-6Z', 'url(#sea)', 'opacity=".95"'), path(cloud(20, 124, 22) + cloud(176, 126, 22) + cloud(100, 132, 18), '#8ac8b0', 'opacity=".35" filter="url(#smoke)"'),
    waves(R, 16, 0, 200, 124, 140, '#8ae0d0', 0.6),
    g('filter="url(#rim)"', [path('M20 134q12 4 26 0l-2 -3h-22Z', SIL), fig(biped({ x: 30, ground: 132, h: 14, build: 0.9, robe: 1, armR: [0.6, -0.6, 1.0, -1.4] })), stroke('M36 120V132', 0.8, SIL)]),
    pool('lt', 37, 120, 6, '#ffe08a', 0.9), circ(37, 120, 1.2, '#fff0b0'),
    specks(R, 30, 0, 0, 200, 120, '#8affd8', 0.3, 1), sparkles(R, 8, 80, 20, 120, 60, '#d8b0ff', 1.6),
  ]);
}

/** UBG sorcery 8+: a colossal bog titan of mud and roots heaving up out of a drowned world, swamp water pouring off its raised arms, forest on its shoulders and mutant tendrils writhing from its back, flooded villages and boats tiny below. */
export function subg8() {
  const R = rng(97108);
  const t = biped({ x: 100, ground: 200, h: 170, build: 1.45, stance: 1, armL: [1.3, -0.4, 2.1, -1.6], armR: [1.3, -0.4, 2.1, -1.6] });
  const u = t.unit, [hx, hy] = t.head;
  const back = tendrils(100, t.shoulderY + 6, 5, 64, 97181, 9);
  const [lx, ly] = t.hands.L, [rx, ry] = t.hands.R;
  return svg(defsUBG(), [
    rect('url(#sky)'), moon(100, 22, 14, '#e0d0ff', 3), path(cloud(30, 50, 28) + cloud(176, 46, 28), '#3a2a5a', 'opacity=".55" filter="url(#smoke)"'),
    ridge(R, 104, 4, 6, '#1a2a2a'),
    g('filter="url(#rim)"', [path(back, SIL), fig(t), ...[[-2.2, 26], [-1.6, 20], [-2.8, 16], [1.6, 22], [2.3, 28], [2.9, 15]].map(([k, h]) => pine(hx + u * k, t.shoulderY + 4, h, SIL)), stroke(`M${r1(lx)} ${r1(ly)}l-4 -8M${r1(lx)} ${r1(ly)}l-8 -4M${r1(rx)} ${r1(ry)}l4 -8M${r1(rx)} ${r1(ry)}l8 -4`, 2, SIL)]),
    eye(hx - 4, hy + 2, 1.8, '#d08aff', -1), eye(hx + 4, hy + 2, 1.8, '#d08aff'), stroke(`M${r1(hx - 3)} ${r1(hy + 7)}q3 2 6 0`, 0.8, '#8aff6a'),
    stroke(`M${r1(lx + 8)} ${r1(ly + 10)}q-2 30 2 ${r1(110 - ly)}M${r1(lx + 18)} ${r1(ly + 20)}q-2 30 0 ${r1(100 - ly)}M${r1(rx - 8)} ${r1(ry + 10)}q2 30 -2 ${r1(110 - ry)}M${r1(rx - 18)} ${r1(ry + 20)}q2 30 0 ${r1(100 - ry)}`, 1.6, '#8ad8ff', 'opacity=".75"'),
    path('M-6 112H206V146H-6Z', 'url(#sea)'), path(cloud(70, 114, 22) + cloud(130, 114, 22), '#c8f0e8', 'opacity=".45" filter="url(#smoke)"'),
    g('filter="url(#rim)"', [path(house(8, 128) + house(20, 130, 0.8) + house(176, 128) + house(188, 126, 0.9), SIL), path('M140 134h12l-2 3h-8Z', SIL), stroke('M146 134v-8', 0.6, SIL)]),
    pool('h1', 14, 124, 6, '#ffe08a', 0.7), waves(R, 20, 0, 200, 114, 140, '#8ae0d0', 0.6), sparkles(R, 10, 10, 10, 190, 90, '#8affd8', 1.6), specks(R, 30, 0, 0, 200, 112, '#d8b0ff', 0.3, 1),
  ]);
}

/* ------------------------------------------------------------------ blue-black-red */

/** UBR sorcery 3: a crowned tyrant in a war room pressing a fingertip of dark fire onto a city on the map table, setting it alight, as lightning splits the storm outside the tall window. */
export function subr3() {
  const R = rng(97203);
  const t = biped({ x: 76, ground: 140, h: 82, build: 1.1, armL: [0.3, 1.2, 0.2, 2.4], armR: [1.0, 0.8, 2.2, 1.6] });
  const [fx, fy] = t.hands.R;
  return svg(defsUBR([lin('wall', [[0, '#1a1030'], [1, '#2a0e1e']]), lin('win', [[0, '#0a1440'], [1, '#3a2a7a']])]), [
    rect('url(#wall)'), path('M120 92V36Q146 6 172 36V92Z', 'url(#win)'), zap(bolt(150, 20, 140, 90, 97231, 6, 7), 1.6, '#8ac8ff', '#f4faff'),
    path(cloud(134, 40, 14) + cloud(162, 46, 12), '#2a2a5a', 'opacity=".8"'), stroke('M146 26V92M120 60H172', 2, SIL), path('M116 92V34Q146 0 176 34V92Z', 'none', `stroke="${SIL}" stroke-width="4"`),
    pool('fl', fx + 8, fy + 6, 26, '#ff6a1a', 0.55),
    g('filter="url(#rim)"', [path(cape(t, -1, 0.6), SIL), fig(t), path(crownOf(t), SIL), path('M20 104H180L196 146H4Z', SIL)]),
    path('M34 102H166L174 114H26Z', '#c8a878'), stroke('M40 108q20 -4 40 2t50 -2t30 4', 0.8, '#3a6aa8'), path(house(50, 110, 0.8) + house(70, 107, 0.7) + house(140, 110, 0.8) + house(156, 108, 0.6), '#5a3a2a'),
    path(flames(R, 5, fx + 2, fx + 14, fy + 12, 6, 16, 2, 4), 'url(#fire)'), circ(fx, fy, 2.4, '#c06aff', 'filter="url(#glow)"'),
    path(crownOf(t), '#e8c860', 'opacity=".35"'), eye(t.head[0] + 2, t.head[1] + 1, 1, '#ff6a3a'),
    specks(R, 16, fx - 10, fy - 30, fx + 30, fy + 10, '#ffb050', 0.3, 1),
  ]);
}

/** UBR sorcery 4: a sorcerer-king on his tower top raising both arms to a spiraling storm, forked red and blue lightning crashing down on a burning rebel village in the valley. */
export function subr4() {
  const R = rng(97204);
  const k = biped({ x: 40, ground: 84, h: 44, build: 1.0, stance: 1.0, armL: [0.4, -1.2, 0.5, -2.6], armR: [0.8, -1.2, 1.4, -2.6] });
  return svg(defsUBR(), [
    rect('url(#sky)'), vortex(120, 26, 70, '#6a5aaa', 6, 2.4), path(cloud(80, 20, 30) + cloud(150, 16, 34) + cloud(190, 30, 20), '#2a2048', 'opacity=".9"'),
    ridge(R, 112, 4, 5, '#1a1028'), ground(126, '#1a0e14'),
    fork(130, 30, 138, 118, 97241, 1.8, '#ff5a3a', '#fff0d0'), fork(170, 28, 168, 120, 97242, 1.4, '#8ac8ff', '#f4faff'), fork(100, 30, 112, 120, 97243, 1.2, '#b06aff', '#f8f0ff'),
    path(flames(R, 12, 104, 186, 124, 6, 18, 3, 6), 'url(#fire)'), pool('vf', 146, 118, 40, '#ff6a1a', 0.5),
    g('filter="url(#rim)"', [path(house(110, 124) + house(124, 125, 1.2) + house(140, 124) + house(156, 126, 1.1) + house(172, 124), SIL), path(tower(40, 146, 40, 62), SIL), path(cape(k, 1, 1.4), SIL), fig(k), path(crownOf(k), SIL)]),
    path('M34 104h4v6h-4Z', '#ffb040'),
    circ(k.hands.L[0], k.hands.L[1], 2.4, '#8ac8ff', 'filter="url(#glow)"'), circ(k.hands.R[0], k.hands.R[1], 2.4, '#ff6a3a', 'filter="url(#glow)"'),
    specks(R, 30, 90, 60, 200, 126, '#ffb050', 0.3, 1), sparkles(R, 6, 20, 10, 80, 40, '#c8d8ff', 1.4),
  ]);
}

/** UBR sorcery 5: a crowned tyrant admiral standing tall on the raised prow of his black flagship, long cape streaming behind him and sword raised toward a burning enemy ship, billowing sails and rigging above as red lightning strikes the stormy sea. */
export function subr5() {
  const R = rng(97205);
  const a = biped({ x: 150, ground: 92, h: 46, build: 1.05, stance: 0.9, armL: [0.9, 0.9, 0.3, 1.7], armR: [1.0, -1.1, 1.7, -2.3] });
  const u = a.unit, [hx, hy] = a.head, [sx, sy] = a.hands.R;
  const capeD = smooth([[hx - u * 0.9, a.shoulderY - u * 0.1], [hx + u * 0.5, a.shoulderY], [hx - u * 0.4, a.hipY], [hx - u * 1.6, a.ground - u * 0.9], [hx - u * 3.4, a.ground - u * 1.2], [hx - u * 5, a.ground - u * 2.6, 0], [hx - u * 3.8, a.hipY - u * 0.4], [hx - u * 2.6, a.shoulderY + u * 1.2], [hx - u * 1.6, a.shoulderY + u * 0.3]]);
  const hull = 'M14 96Q20 118 56 122H124Q150 118 162 100L170 92H134V98H40V86H14Z';
  const sail = (m, y0, y1, w) => `M${m - w} ${y0}Q${m} ${y0 - 3} ${m + w} ${y0}Q${m + w + 9} ${(y0 + y1) / 2} ${m + w + 3} ${y1}Q${m} ${y1 + 5} ${m - w - 2} ${y1}Q${m - w + 6} ${(y0 + y1) / 2} ${m - w} ${y0}Z`;
  const sails = sail(60, 40, 64, 16) + sail(60, 68, 90, 18) + sail(100, 34, 58, 15) + sail(100, 62, 86, 17) + 'M134 86L132 50Q118 70 116 84Z';
  const yards = 'M60 22V98M100 16V98M42 40H78M40 68H80M83 34H117M81 62H119M60 22l-2 -4h4ZM100 16l-2 -4h4Z';
  const rig = 'M60 22L16 86M60 22L100 98M100 16L40 86M100 16L134 50L168 92M100 16L134 86M60 40L44 86M100 34L84 86M60 68L42 86M100 62L82 86';
  return svg(defsUBR([lin('cloth', [[0, '#3a2a5a'], [1, '#1a1228']])]), [
    rect('url(#sky)'), path(cloud(30, 12, 30) + cloud(120, 6, 30) + cloud(190, 18, 22), '#1a1430', 'opacity=".95"'),
    fork(186, 22, 182, 88, 97251, 1.8, '#ff4a2a', '#fff0d0'), fork(24, 24, 30, 84, 97252, 1.1, '#8ac8ff', '#f4faff'),
    path('M-6 96H206V146H-6Z', 'url(#sea)'), waves(R, 16, 0, 200, 98, 140, '#8ab8ff', 0.5),
    g('filter="url(#rim)"', [ship(184, 96, 0.7, 6)]), path(flames(R, 8, 172, 196, 96, 6, 18, 3, 6), 'url(#fire)'), pool('sf', 184, 88, 20, '#ff6a1a', 0.5),
    stroke(rig, 0.5, '#8a9ac8', 'opacity=".75"'),
    path(sails, 'url(#cloth)', 'stroke="#b8c8ff" stroke-width=".7"'), stroke('M50 46q8 8 4 16M92 40q8 8 4 14M52 74q8 8 4 12M92 68q8 8 4 14', 0.5, '#8a7ab8', 'opacity=".7"'),
    g('filter="url(#rim)"', [stroke(yards, 2, SIL), path(hull, SIL), stroke('M40 86H14M134 86V98', 1.4, SIL)]),
    path('M50 104h4v4h-4ZM70 104h4v4h-4ZM90 104h4v4h-4ZM110 104h4v4h-4Z', '#ffb040', 'opacity=".8"'),
    g('filter="url(#rim)"', [path(capeD, SIL), fig(a), path(crownOf(a), SIL), stroke(`M${r1(sx - 2)} ${r1(sy + 2)}L${r1(sx + 14)} ${r1(sy - 16)}`, 1.8, SIL), stroke(`M${r1(sx - 3)} ${r1(sy - 3)}L${r1(sx + 3)} ${r1(sy + 3)}`, 1.6, SIL)]),
    zap(`M${r1(sx + 1)} ${r1(sy - 1)}L${r1(sx + 14)} ${r1(sy - 16)}`, 0.6, '#c06aff', '#f0e0ff'), pool('sw', sx + 14, sy - 16, 7, '#c06aff', 0.8),
    eye(hx + 1.5, hy + 0.5, 1, '#ff6a3a'),
    stroke('M-6 124q20 -8 40 0t40 0t40 0t40 0t40 0', 1, '#c8e0ff', 'opacity=".6"'),
    specks(R, 40, 0, 40, 200, 140, '#c8d8ff', 0.3, 0.9),
  ]);
}

/** UBR sorcery 6: a dark sorcerer on a floating rock beneath a violet storm vortex, hurling a roaring column of black fire wrapped in blue lightning down onto a burning city. */
export function subr6() {
  const R = rng(97206);
  const s = biped({ x: 56, ground: 76, h: 40, build: 0.95, robe: 1, armL: [0.6, -1.0, 0.8, -2.4], armR: [1.2, 0.0, 2.4, 0.4] });
  const [hx, hy] = s.hands.R;
  return svg(defsUBR(), [
    rect('url(#sky)'), vortex(140, 20, 80, '#8a6aff', 7, 2.6), circ(140, 20, 10, '#e8d8ff', 'filter="url(#glow)"'),
    ridge(R, 118, 3, 6, '#1a1028'), ground(128, '#14080e'),
    beam(140, 20, 148, 124, 6, 18, '#ff5a1a', 0.55), beam(140, 20, 148, 124, 3, 9, '#2a0a2a', 0.9), beam(hx + 2, hy, 146, 80, 2, 6, 'url(#fire)', 0.85),
    zap(bolt(136, 24, 140, 120, 97261, 9, 8), 1.4, '#8ac8ff', '#f4faff'), zap(bolt(146, 26, 156, 118, 97262, 8, 7), 1.2, '#8ac8ff', '#f4faff'),
    pool('cf', 148, 124, 46, '#ff6a1a', 0.7), path(flames(R, 14, 110, 190, 128, 8, 26, 3, 7), 'url(#fire)'),
    g('filter="url(#rim)"', [path(tower(116, 128, 10, 22) + tower(170, 128, 12, 26) + house(128, 128, 1.4) + house(182, 128), SIL), path('M28 76H86L78 86L64 98L52 92L40 96L32 84Z', SIL), fig(s), path(cowl(s, 1), SIL)]),
    circ(s.hands.L[0], s.hands.L[1] - 2, 2.6, '#8ac8ff', 'filter="url(#glow)"'), circ(hx, hy, 3, '#ff6a3a', 'filter="url(#glow)"'),
    path(cloud(70, 104, 12), '#4a3a6a', 'opacity=".5" filter="url(#smoke)"'),
    specks(R, 40, 100, 40, 200, 128, '#ffb050', 0.3, 1.1),
  ]);
}

/** UBR sorcery 7: a horned, crowned storm tyrant towering out of billowing thunderheads over a city, his raised left fist hurling blue lightning while his lowered right fist pours a torrent of dark violet fire down onto the burning towers. */
export function subr7() {
  const R = rng(97207);
  const t = biped({ x: 92, ground: 205, h: 165, build: 1.3, stance: 1, armL: [1.2, -0.2, 2.2, -1.2], armR: [1.5, 0.1, 2.0, 0.6] });
  const u = t.unit, [hx, hy] = t.head;
  const [lx, ly] = t.hands.L, [rx, ry] = t.hands.R;
  const fist = (x, y) => `M${r1(x - 5)} ${r1(y - 4)}h10v8l-2 2h-6l-2 -2Z`;
  const billow = (x, y, sz) => path(cloud(x, y, sz), '#2a2048') + path(cloud(x - sz * 0.1, y - sz * 0.15, sz * 0.8), '#4a3a7a', 'opacity=".8"') + path(cloud(x - sz * 0.2, y - sz * 0.3, sz * 0.5), '#8a7ab8', 'opacity=".45" filter="url(#soft)"');
  const stream = `M${r1(rx - 4)} ${r1(ry + 6)}Q${r1(rx - 6)} ${r1(ry + 22)} ${r1(rx - 20)} 134L${r1(rx + 20)} 134Q${r1(rx + 6)} ${r1(ry + 22)} ${r1(rx + 4)} ${r1(ry + 6)}Z`;
  return svg(defsUBR(), [
    rect('url(#sky)'), pool('tg', 92, 60, 80, '#8a4aff', 0.35),
    g('filter="url(#rim)"', [fig(t), path(horns(t, 0.55), SIL), path(crownOf(t, 0.9), SIL), path(fist(lx, ly) + fist(rx, ry), SIL)]),
    eye(hx - 3.5, hy + 1, 1.8, '#ff5a2a', -1), eye(hx + 3.5, hy + 1, 1.8, '#ff5a2a'),
    fork(lx, ly - 4, 30, 128, 97271, 1.8, '#8ac8ff', '#f4faff'), circ(lx, ly - 2, 5, '#8ac8ff', 'opacity=".6" filter="url(#glow)"'),
    billow(20, 126, 30), billow(70, 130, 30), billow(118, 132, 22),
    path(stream, '#ff3a2a', 'opacity=".55" filter="url(#glow)"'), path(stream, '#2a0a34'), stroke(`M${r1(rx - 2)} ${r1(ry + 10)}Q${r1(rx - 4)} 116 ${r1(rx - 8)} 130M${r1(rx + 3)} ${r1(ry + 10)}Q${r1(rx + 4)} 116 ${r1(rx + 10)} 130`, 0.9, '#c06aff'),
    `<g transform="matrix(1 0 0 -1 0 ${r1(2 * (ry + 6))})">${path(flames(R, 9, rx - 12, rx + 12, ry + 6, 22, 40, 5, 9), 'url(#fire)', 'opacity=".9"')}${path(flames(R, 6, rx - 8, rx + 8, ry + 6, 16, 32, 4, 7), '#2a0a34', 'stroke="#c06aff" stroke-width=".7"')}</g>`,
    circ(rx, ry + 2, 7, '#c06aff', 'opacity=".7" filter="url(#glow)"'),
    ...Array.from({ length: 6 }, () => { const x = between(R, rx - 22, rx + 22), y = between(R, ry + 14, 124); return fireball(x, y, between(R, 1.6, 2.4)) + circ(x, y, 1, '#2a0a34'); }).join(''),
    ground(134, '#120810'), pool('cf', rx, 132, 34, '#ff4a1a', 0.6),
    g('filter="url(#rim)"', [path(tower(rx - 20, 136, 8, 20) + tower(rx - 6, 136, 6, 14) + tower(rx + 12, 136, 10, 18) + tower(rx + 26, 136, 6, 12) + house(rx - 36, 136) + house(30, 136) + tower(14, 136, 6, 12), SIL)]),
    path(flames(R, 10, rx - 26, rx + 30, 136, 6, 16, 2, 5), 'url(#fire)'), path(flames(R, 6, rx - 16, rx + 18, 136, 8, 20, 2, 5), '#3a0a44', 'stroke="#ff5a2a" stroke-width=".6"'),
    specks(R, 40, 0, 0, 200, 132, '#c8d8ff', 0.3, 1),
  ]);
}

/** UBR sorcery 8+: a black citadel on a mountain spire at the eye of a world-wide hurricane of dark fire and lightning, the lands below flooded and burning. */
export function subr8() {
  const R = rng(97208);
  const cit = 'M84 64V44l3 -8 3 8V60h4V30l6 -14 6 14V60h4V44l3 -8 3 8V64Z';
  const mount = 'M54 140L80 96L84 64H116L120 96L146 140Z';
  return svg(defsUBR(), [
    rect('url(#sky)'), circ(100, 30, 40, '#3a1a5a', 'opacity=".6" filter="url(#glow)"'),
    ...[[96, 70, 30, 0], [92, 52, 20, -8], [86, 36, 12, 6], [70, 24, 6, -4]].map(([rx, ry, sw, rot], i) => `<g transform="rotate(${rot} 100 70)">${`<ellipse cx="100" cy="70" rx="${rx}" ry="${ry * 0.5}" fill="none" stroke="${i % 2 ? '#ff5a1a' : '#6a6aff'}" stroke-width="${sw * 0.25}" opacity=".45" filter="url(#glow)"/>`}<ellipse cx="100" cy="70" rx="${rx}" ry="${ry * 0.5}" fill="none" stroke="${i % 2 ? '#ffb070' : '#b8c8ff'}" stroke-width="1" stroke-dasharray="14 6" opacity=".8"/></g>`).join(''),
    fork(30, 20, 20, 128, 97281, 1.6, '#8ac8ff', '#f4faff'), fork(172, 18, 184, 126, 97282, 1.6, '#ff4a2a', '#fff0d0'), fork(140, 40, 152, 120, 97283, 1.0, '#b06aff', '#f8f0ff'),
    path('M-6 118L30 112L60 120L90 112H120L150 116L180 110L206 118V146H-6Z', '#140810'),
    path('M-6 128H60L52 146H-6ZM150 126H206V146H140Z', 'url(#sea)'), waves(R, 10, 0, 56, 128, 144, '#8ab8ff', 0.6), waves(R, 10, 144, 200, 128, 144, '#8ab8ff', 0.6),
    path(flames(R, 14, 56, 150, 124, 4, 14, 2, 5), 'url(#fire)'),
    g('filter="url(#rim)"', [path(mount + cit, SIL)]), path('M98 40h4v6h-4ZM88 50h2v4h-2ZM110 50h2v4h-2Z', '#ff6a3a'),
    circ(100, 14, 3, '#ff6a3a', 'filter="url(#glow)"'), zap('M100 16V26', 1, '#ff6a3a', '#fff0d0'),
    specks(R, 60, 0, 0, 200, 140, '#ffb050', 0.3, 1.1),
  ]);
}

/* ------------------------------------------------------------------ blue-red-green */

/** URG sorcery 3: a druid on a mossy sea cliff raising her staff to call a waterspout out of the bay, lightning and embers crackling inside it as the cliff-top tree bends in the wind. */
export function surg3() {
  const R = rng(97303);
  const d = biped({ x: 50, ground: 92, h: 40, build: 0.95, robe: 1, armL: [0.4, 0.8, 0.6, 1.8], armR: [0.8, -1.2, 1.6, -2.4] });
  const [sx, sy] = d.hands.R;
  const spout = 'M138 120Q132 90 128 66Q122 40 112 22Q136 26 168 22Q158 40 152 66Q148 90 146 120Z';
  return svg(defsURG(), [
    rect('url(#sky)'), path(cloud(140, 18, 34) + cloud(90, 14, 22), '#2a3a5a', 'opacity=".85"'),
    path('M-6 100H206V146H-6Z', 'url(#sea)'), waves(R, 14, 70, 200, 102, 140, '#c8f0ff', 0.6),
    path(spout, '#8ad0f0', 'opacity=".55"'), vortex(142, 70, 22, '#e0f8ff', 5, 1.2), vortex(140, 40, 26, '#e0f8ff', 4, 1), zap(bolt(140, 24, 144, 110, 97331, 7, 5), 1.0, '#ff8a3a', '#fff0d0'),
    path(cloud(142, 120, 14), '#e0f8ff', 'opacity=".7" filter="url(#soft)"'), sparkles(R, 10, 120, 30, 165, 110, '#ffd06a', 1.4),
    g('filter="url(#rim)"', [path('M-6 92H70L80 100L74 146H-6Z', SIL), `<g transform="rotate(14 16 92)">${oak(R, 16, 92, 36, SIL)}</g>`, fig(d), path(cowl(d, 1), SIL), stroke(`M${r1(sx - 3)} ${r1(sy + 18)}L${r1(sx + 3)} ${r1(sy - 12)}`, 1.6, SIL)]),
    circ(sx + 3, sy - 13, 2.4, '#a8ffb0', 'filter="url(#glow)"'), beam(sx + 3, sy - 13, 132, 30, 0.6, 3, '#a8ffb0', 0.4),
    path('M-6 92H70', 'none', 'stroke="#5a9a3a" stroke-width="2"'),
    ...Array.from({ length: 10 }, () => { const x = between(R, 30, 130), y = between(R, 30, 90); return path(`M${r1(x)} ${r1(y)}q2 -2 4 0q-2 2 -4 0Z`, '#6ac84a'); }).join(''),
    specks(R, 20, 100, 20, 180, 110, '#ffb050', 0.3, 1),
  ]);
}

/** URG sorcery 5: a hulking elemental of stone, lava and mossy vines striding up out of the crashing surf, steam boiling where its molten cracks meet the sea, a coastal forest tiny behind it. */
export function surg5() {
  const R = rng(97305);
  const e = biped({ x: 104, ground: 150, h: 128, build: 1.55, stance: 1.2, armL: [0.8, 0.6, 1.4, 1.8], armR: [1.4, -0.6, 2.2, -1.8] });
  const u = e.unit, [hx, hy] = e.head;
  const rocks = Array.from({ length: 8 }, () => { const x = between(R, hx - u * 1.4, hx + u * 1.4), y = between(R, e.shoulderY - 2, e.hipY); return `M${r1(x)} ${r1(y)}l${r1(between(R, 3, 6))} -3l3 4l-4 4Z`; }).join('');
  const [rx, ry] = e.hands.R;
  return svg(defsURG(), [
    rect('url(#sky)'), path(cloud(40, 24, 26) + cloud(170, 30, 24), '#e8c8a8', 'opacity=".5" filter="url(#smoke)"'),
    g('', Array.from({ length: 10 }, (_, i) => pine(i * 22 + 2, 98, between(R, 16, 24), '#1e3a1e'))), ground(98, '#1e3a1e'),
    g('filter="url(#rim)"', [fig(e), path(rocks + `M${r1(hx - u * 0.9)} ${r1(hy - u * 0.4)}l${r1(u * 0.4)} ${r1(-u * 0.8)}l${r1(u * 0.4)} ${r1(u * 0.5)}l${r1(u * 0.4)} ${r1(-u * 0.9)}l${r1(u * 0.4)} ${r1(u * 0.6)}l${r1(u * 0.3)} ${r1(-u * 0.5)}l${r1(u * 0.2)} ${r1(u * 0.9)}Z`, SIL)]),
    stroke(`M${r1(hx - 6)} ${r1(e.shoulderY + 6)}l5 10l-4 8l6 10M${r1(hx + 8)} ${r1(e.shoulderY + 4)}l-4 12l5 8M${r1(hx)} ${r1(e.waistY - 6)}l-3 10l4 6M${r1(rx - 14)} ${r1(ry + 18)}l6 -8l2 -8`, 2.4, '#ff6a1a', 'filter="url(#glow)"'),
    stroke(`M${r1(hx - 6)} ${r1(e.shoulderY + 6)}l5 10l-4 8l6 10M${r1(hx + 8)} ${r1(e.shoulderY + 4)}l-4 12l5 8M${r1(hx)} ${r1(e.waistY - 6)}l-3 10l4 6M${r1(rx - 14)} ${r1(ry + 18)}l6 -8l2 -8`, 0.9, '#fff0a0'),
    stroke(`M${r1(hx - u * 1.6)} ${r1(e.shoulderY)}q-4 14 2 26q-6 10 -2 20M${r1(hx + u * 1.8)} ${r1(e.shoulderY + 2)}q6 12 0 24`, 1.6, '#5ac83a'), ...[[-1.6, 10], [-1.4, 22], [1.9, 14]].map(([k, dy]) => path(`M${r1(hx + u * k)} ${r1(e.shoulderY + dy)}q3 -3 6 0q-3 3 -6 0Z`, '#7ae04a')).join(''),
    eye(hx - 3, hy + 1, 1.6, '#ffd04a', -1), eye(hx + 3, hy + 1, 1.6, '#ffd04a'), path(flames(R, 4, rx - 4, rx + 4, ry - 2, 6, 14, 2, 4), 'url(#fire)'),
    path('M-6 112H206V146H-6Z', 'url(#sea)'), path('M20 114Q60 100 80 112Q104 96 128 112Q150 100 186 114Q150 120 100 118Q50 120 20 114Z', '#e0f8ff', 'opacity=".8"'),
    path(cloud(76, 108, 18) + cloud(132, 106, 18), '#ffffff', 'opacity=".55" filter="url(#smoke)"'), waves(R, 18, 0, 200, 116, 142, '#e0f8ff', 0.6),
    specks(R, 30, 40, 20, 180, 110, '#ffb050', 0.3, 1),
  ]);
}

/** URG sorcery 6: a new island being born as a volcano erupts out of the open sea, lightning crackling in its ash cloud, lava hissing into the waves and fresh jungle already spilling down its slopes past a tiny tossing ship. */
export function surg6() {
  const R = rng(97306);
  return svg(defsURG(), [
    rect('url(#sky)'), path(cloud(100, 34, 44) + cloud(60, 26, 28) + cloud(146, 30, 30), '#3a2a2a', 'opacity=".9"'), path(cloud(100, 44, 24), '#ff7a2a', 'opacity=".35" filter="url(#smoke)"'),
    fork(80, 24, 62, 60, 97361, 1.2, '#8ac8ff', '#f4faff'), fork(126, 20, 150, 56, 97362, 1.0, '#8ac8ff', '#f4faff'),
    pool('er', 100, 52, 36, '#ff7a1a', 0.7), path(flames(R, 9, 88, 112, 68, 20, 44, 5, 10), 'url(#fire)'), ...Array.from({ length: 8 }, () => { const x = between(R, 60, 140), y = between(R, 22, 56); return fireball(x, y, between(R, 1.6, 3)); }).join(''),
    path('M-6 110H206V146H-6Z', 'url(#sea)'),
    g('filter="url(#rim)"', [path('M34 116L84 66H116L166 116Z', SIL), ...Array.from({ length: 9 }, (_, i) => { const x = 46 + i * 13, y = 116 - (i < 4 ? i * 9 : (8 - i) * 9) * 0.9; return palm(x, Math.min(116, y + 14), 14, between(R, -3, 3), SIL); }), ship(176, 124, 0.6, -14)]),
    ...Array.from({ length: 14 }, (_, i) => { const x = 46 + i * 8 + between(R, -2, 2), y = 116 - Math.min(x - 34, 166 - x) * 0.55 + between(R, 6, 14); return oak(R, x, Math.min(118, y + 6), between(R, 8, 12), i % 2 ? '#2a6a2a' : '#3a8a2a'); }).filter((_, i) => i < 4 || i > 9).join(''),
    stroke('M96 66Q92 84 84 96Q80 106 72 116M106 66Q110 88 120 100Q124 110 132 116', 2.4, '#ff6a1a', 'filter="url(#glow)"'), stroke('M96 66Q92 84 84 96Q80 106 72 116M106 66Q110 88 120 100Q124 110 132 116', 0.9, '#fff0a0'),
    path(cloud(70, 112, 14) + cloud(134, 112, 14), '#ffffff', 'opacity=".6" filter="url(#smoke)"'),
    path('M-6 118Q30 112 60 118T120 118T180 118T230 118V146H-6Z', '#1a4a6a', 'opacity=".6"'), waves(R, 20, 0, 200, 118, 142, '#c8f0ff', 0.6),
    specks(R, 40, 40, 10, 160, 110, '#ffb050', 0.3, 1.2),
  ]);
}

/** URG sorcery 7: a colossal hurricane funnel of seawater sweeping ashore, laced with lightning and fire and carrying uprooted trees and ships, as a lone shaman on a cliff calls it in beside an erupting volcano. */
export function surg7() {
  const R = rng(97307);
  const funnel = 'M96 130Q90 100 86 76Q76 40 50 10Q100 2 172 8Q144 40 132 76Q126 100 118 130Z';
  const s = biped({ x: 22, ground: 98, h: 26, build: 0.95, robe: 1, armL: [-0.2, -1.2, -0.4, -2.4], armR: [0.8, -1.2, 1.6, -2.2] });
  const tree = (x, y, a, h) => `<g transform="rotate(${a} ${x} ${y})">${oak(R, x, y, h, SIL)}${stroke(`M${x} ${y}l-3 4M${x} ${y}l3 4M${x} ${y}v5`, 0.8, SIL)}</g>`;
  return svg(defsURG(), [
    rect('url(#sky)'), path('M150 104L176 64H186L206 96V104Z', '#2a2010'), pool('vv', 181, 58, 16, '#ff7a1a', 0.7), path(flames(R, 5, 176, 186, 66, 10, 22, 3, 5), 'url(#fire)'), path(cloud(182, 22, 16), '#4a3a3a', 'opacity=".7"'),
    path(cloud(110, 8, 60) + cloud(40, 8, 36), '#1a2a4a', 'opacity=".9"'),
    path(funnel, '#5aa0d0', 'opacity=".6"'), vortex(110, 100, 22, '#e0f8ff', 5, 1.4), vortex(108, 70, 34, '#e0f8ff', 5, 1.4), vortex(108, 36, 52, '#e0f8ff', 6, 1.6),
    zap(bolt(100, 14, 106, 120, 97371, 9, 8), 1.6, '#8ac8ff', '#f4faff'), zap(bolt(130, 16, 116, 90, 97372, 6, 7), 1.2, '#ffd06a', '#fff8e0'),
    stroke('M84 50Q110 40 134 50M92 96Q108 90 124 96', 2.6, '#ff7a2a', 'opacity=".8" filter="url(#soft)"'), stroke('M84 50Q110 40 134 50M92 96Q108 90 124 96', 1, '#ffe08a'),
    path('M-6 112H206V146H-6Z', 'url(#sea)'), path(cloud(108, 126, 24), '#e0f8ff', 'opacity=".7" filter="url(#soft)"'),
    g('filter="url(#rim)"', [tree(70, 52, 50, 18), tree(146, 40, -70, 16), tree(122, 86, 120, 14), ship(90, 88, 0.55, 40), ship(150, 64, 0.45, -50), path('M-6 98H40L48 112L42 146H-6Z', SIL), fig(s), path(cowl(s, 1), SIL)]),
    circ(s.hands.R[0], s.hands.R[1], 2.2, '#a8ffb0', 'filter="url(#glow)"'), circ(s.hands.L[0], s.hands.L[1], 2.2, '#ff8a3a', 'filter="url(#glow)"'),
    waves(R, 18, 50, 200, 114, 142, '#e0f8ff', 0.6), ...Array.from({ length: 12 }, () => { const x = between(R, 60, 160), y = between(R, 20, 110); return path(`M${r1(x)} ${r1(y)}q2 -2 4 0q-2 2 -4 0Z`, '#6ac84a'); }).join(''),
    specks(R, 40, 40, 10, 180, 120, '#ffb050', 0.3, 1.1),
  ]);
}
