// Instants, part 6: three-color and five-color, one scene per cost.
import { svg, lin, blur, rect, path, g, circ, ridge, pine, oak, specks, smooth, rimFilter, rng, between, r1, eye, moon, sparkle, solid } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { cloud, spreadWing } from './pairs1.mjs';
import { blade, horns, fireGrad, flames, membraneWing } from './pairs2.mjs';
import { SIL, pool, fig, stroke, hoodOf, helmOf, bolt, zap, beam, dome, glyph, vortex, tendrils, wave, rays, sparkles, troop } from './spellkit.mjs';

const base = (stops, rimC) => [lin('sky', stops), fireGrad(), rimFilter('rim', rimC, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4)];
const SKY = {
  brg: [[0, '#0a0604'], [0.5, '#5a1a0a'], [1, '#7a8a2a']], ubg: [[0, '#040a10'], [0.5, '#1a2a3a'], [1, '#3a5a3a']], ubr: [[0, '#04060e'], [0.5, '#2a1a3a'], [1, '#a83a2a']],
  urg: [[0, '#0a1a3a'], [0.5, '#8a4a2a'], [1, '#8ab04a']], wbg: [[0, '#0a0a10'], [0.5, '#3a4a3a'], [1, '#e8e0b0']], wbr: [[0, '#0a0408'], [0.5, '#5a1a2a'], [1, '#f0d0a0']],
  wrg: [[0, '#3a1a0a'], [0.5, '#c86a2a'], [1, '#c8e08a']], wub: [[0, '#06081a'], [0.5, '#3a4a7a'], [1, '#e0d8c0']], wug: [[0, '#0a2a3a'], [0.5, '#4a8a6a'], [1, '#f0f0c8']],
  wur: [[0, '#0a1a4a'], [0.5, '#6a6aa8'], [1, '#f0a060']], all: [[0, '#0a0a1a'], [0.5, '#3a2a4a'], [1, '#c8a878']],
};
const defs = (k, rimC = '#fff4e0') => base(SKY[k], rimC);
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
const fireball = (x, y, r) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r * 1.8)}" fill="#ff8a2a" opacity=".35" filter="url(#glow)"/><circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="url(#fire)"/><circle cx="${r1(x - r * 0.2)}" cy="${r1(y - r * 0.2)}" r="${r1(r * 0.45)}" fill="#fff6c4"/>`;
const skullD = (x, y, s) => `M${r1(x - 6 * s)} ${r1(y)}a${r1(6 * s)} ${r1(6 * s)} 0 1 1 ${r1(12 * s)} 0v${r1(3 * s)}l${r1(-2 * s)} ${r1(2 * s)}h${r1(-8 * s)}l${r1(-2 * s)} ${r1(-2 * s)}Z`;
const sockets = (x, y, s, col) => `<g fill="${col}"><ellipse cx="${r1(x - 2.4 * s)}" cy="${r1(y + 0.4 * s)}" rx="${r1(1.6 * s)}" ry="${r1(2 * s)}"/><ellipse cx="${r1(x + 2.4 * s)}" cy="${r1(y + 0.4 * s)}" rx="${r1(1.6 * s)}" ry="${r1(2 * s)}"/></g>`;
const MANA = { w: '#fff4d0', u: '#6ab0ff', b: '#b07ad8', r: '#ff6a3a', g: '#6ad85a' };
const boar = (x, y, s, flip = 1) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">${solid(smooth([[-22, 4], [-22, -8], [-10, -18], [6, -18], [16, -10], [18, 2], [4, 8], [-14, 8]]) + 'M14 -12L26 -14L34 -6L28 0L18 -2Z' + 'M18 -14l-2 -8 6 6Z' + taper([[12, 4, 6], [18, 12, 4.4], [22, 18, 3.4]]) + taper([[4, 6, 6], [2, 14, 4.4], [0, 18, 3.4]]) + taper([[-14, 4, 7], [-22, 12, 5], [-26, 18, 3.6]]) + taper([[-8, 6, 7], [-8, 14, 5], [-6, 18, 3.6]]), SIL)}<path d="M28 -2q6 -2 6 -10q2 8 -4 12Z" fill="#f0e8d0"/></g>`;
const flung = (x, y, a, h = 18) => `<g transform="rotate(${a} ${x} ${y})">${fig(biped({ x, ground: y, h, stance: 1.4, armL: [-1.2, -0.6, -2, -1.4], armR: [1.2, -0.6, 2, -1.4] }))}</g>`;

const kneelLegs = (b, dir = -1, gy = b.ground) => { const u = b.unit, x = b.head[0], hy = b.hipY + u * 0.1, kx = x + dir * u * 1.8, w = u * 0.55; return taper([[x + dir * u * 0.2, hy, w * 1.25], [kx, hy - u * 0.1, w], [kx + dir * u * 0.1, gy - u * 0.3, w * 0.8]]) + `M${r1(kx - u * 0.3)} ${r1(gy - u * 0.5)}h${r1(u * 0.6)}l${r1(dir * u * 0.5)} ${r1(u * 0.5)}h${r1(-dir * u * 1.3)}Z` + taper([[x - dir * u * 0.2, hy, w * 1.25], [x - dir * u * 0.5, gy - u * 0.35, w], [x - dir * u * 2.3, gy - u * 0.25, w * 0.7]]); };
const hipClip = (id, b) => `<clipPath id="${id}"><rect x="-10" y="-10" width="220" height="${r1(b.hipY + b.unit * 0.3 + 10)}"/></clipPath>`;
const house = (x, y, a, s = 1) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})"><path d="M-8 8V-2L0 -10L8 -2V8Z" fill="${SIL}" stroke="#4a8a6a" stroke-width=".5"/><path d="M-3 0h3v3h-3ZM2 -1h3v3h-3Z" fill="#ffd890"/></g>`;
const tusker = (x, y, s, flip = 1) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">${solid(smooth([[-22, 4], [-22, -8], [-12, -18], [4, -20], [14, -14], [18, -4], [14, 6], [-14, 8]]) + 'M12 -12L22 -10L30 -6L34 0L26 2L16 0Z' + 'M14 -14l-2 -8 5 5Z' + 'M-14 -16l2 -5 3 4 2 -5 3 4 2 -5 3 4 2 -4 3 4Z' + taper([[10, 4, 6], [14, 12, 4.4], [16, 18, 3.4]]) + taper([[2, 6, 6], [0, 12, 4.4], [-2, 18, 3.4]]) + taper([[-14, 4, 7], [-20, 12, 5], [-22, 18, 3.6]]) + taper([[-8, 6, 7], [-6, 12, 5], [-4, 18, 3.6]]) + taper([[-20, -2, 2.4], [-28, -2, 1.4]]), SIL)}<path d="M28 0q8 -2 8 -12q2 10 -6 14Z" fill="#f0e8d0"/><path d="M33 -2a1 1 0 1 0 .01 0" fill="#3a2a1a"/></g>`;

/* ------------------------------------------------------------------ black-red-green */

/** BRG instant 3: a savage hunter hurling a burning bone spear into a charging tusked boar. */
export function ibrg3() {
  const R = rng(66003);
  const h = biped({ x: 46, ground: 128, h: 64, build: 1.25, stance: 1.6, armL: [-0.8, 0.4, -1.6, 0.6], armR: [0.8, -1.2, 2.0, -1.8] });
  return svg(defs('brg', '#ffd0a0'), [
    rect('url(#sky)'), g('', Array.from({ length: 6 }, (_, i) => oak(R, i * 36, 128, between(R, 40, 60), '#1e1a0a'))), ground(128, '#2a1a0a'),
    g('filter="url(#rim)"', [fig(h), path(horns(h, 0.8), SIL), boar(150, 112, 1.3, -1)]),
    stroke('M70 70L128 96', 2, '#e0d0b8'), path(flames(R, 5, 116, 130, 96, 6, 12, 3, 5), 'url(#fire)', 'transform="rotate(66 124 94)"'), path(skullD(70, 70, 0.6), '#e0d0b8'),
    eye(118, 98, 0.9, '#ff6a3a'), beam(66, 66, 128, 96, 0.5, 3, '#ff8a2a', 0.4),
    specks(R, 30, 0, 20, 200, 126, '#ffb050', 0.3, 1),
  ]);
}

/** BRG instant 4: a lava-cracked wurm erupting from torn jungle ground, jaws snapping shut just behind a fleeing soldier. */
export function ibrg4() {
  const R = rng(66004);
  const body = taper([[50, 146, 24], [58, 110, 22], [76, 80, 18], [100, 62, 15]]);
  const head = 'M94 54L110 44L130 44L146 52L132 56L120 56ZM98 66L118 62L138 66L144 72L124 72L106 72Z';
  const s = biped({ x: 166, ground: 128, h: 42, build: 1.0, stance: 1.9, armL: [-0.8, 0.4, -0.4, 1.4], armR: [0.9, -0.2, 1.4, -1.0] });
  return svg(defs('brg', '#ffd0a0'), [
    rect('url(#sky)'), g('', Array.from({ length: 7 }, (_, i) => oak(R, i * 30, 128, between(R, 40, 56), '#1e1a0a'))), ground(128, '#2a1a0a'),
    path('M24 128L40 116L48 124L62 112L74 124L88 128Z', '#3a2410', `stroke="${SIL}" stroke-width=".8"`), path('M34 128L52 120L70 128Z', '#ff6a1a', 'filter="url(#glow)"'),
    g('filter="url(#rim)"', [path(body + head, SIL), `<g transform="rotate(10 166 128)">${fig(s)}${path(helmOf(s), SIL)}</g>`]),
    stroke('M54 132l6 -14l-4 -10M62 104l8 -10l-2 -8M76 84l10 -8M92 66l8 -4', 1.8, '#ff6a1a', 'filter="url(#glow)"'), stroke('M54 132l6 -14l-4 -10M62 104l8 -10l-2 -8M76 84l10 -8', 0.7, '#fff0a0'),
    path('M112 56l2 4 2 -4M120 56l2 4 2 -4M128 56l2 4 2 -4M112 62l2 -4 2 4M120 62l2 -4 2 4', 'none', 'stroke="#f0e8d0" stroke-width=".8"'), eye(118, 49, 1.2, '#ffb04a'),
    ...[[30, 108], [44, 100], [72, 106]].map(([x, y]) => path(`M${x} ${y}l4 -2 2 4 -4 2Z`, '#3a2410')).join(''),
    specks(R, 30, 30, 40, 160, 126, '#ffb050', 0.3, 1),
  ]);
}

/** BRG instant 8+: a horned beast-demon rising from a burning jungle, skulls caught in the vines wrapped around its arms. */
export function ibrg8() {
  const R = rng(66008);
  const d = biped({ x: 100, ground: 150, h: 112, build: 1.5, stance: 1.0, armL: [-0.8, -0.6, -1.4, -1.8], armR: [0.8, -0.6, 1.4, -1.8] });
  return svg(defs('brg', '#ffd0a0'), [
    rect('url(#sky)'), pool('f', 100, 120, 100, '#ff6a1a', 0.6),
    g('filter="url(#rim)"', [fig(d), path(horns(d, 1.4), SIL)]),
    eye(d.head[0] - 3, d.head[1], 1.6, '#ffb04a'), eye(d.head[0] + 3, d.head[1], 1.6, '#ffb04a', -1),
    stroke(`M${r1(d.elbows.L[0] - 6)} ${r1(d.elbows.L[1] + 8)}q8 -8 4 -16q-6 -8 4 -14M${r1(d.elbows.R[0] + 6)} ${r1(d.elbows.R[1] + 8)}q-8 -8 -4 -16q6 -8 -4 -14`, 2, '#4a8a2a'),
    ...[[d.elbows.L[0] - 2, d.elbows.L[1] - 6], [d.elbows.R[0] + 2, d.elbows.R[1] - 6]].map(([x, y]) => path(skullD(x, y, 0.7), '#e0d0b8') + sockets(x, y, 0.7, '#3a0a0a')).join(''),
    g('', Array.from({ length: 8 }, (_, i) => oak(R, i * 28, 136, between(R, 30, 46), '#0e0a04'))),
    path(flames(R, 14, 0, 200, 136, 10, 30, 5, 10), 'url(#fire)', 'opacity=".9"'),
    specks(R, 50, 0, 0, 200, 130, '#ffb050', 0.3, 1.2),
  ]);
}

/* ------------------------------------------------------------------ blue-black-green */

/** UBG instant 3: a serpent of black swamp water and vines lunging out of a blue-glowing pool at a hooded mage who leans back with both hands thrown up. */
export function iubg3() {
  const R = rng(67003);
  const m = biped({ x: 164, ground: 126, h: 66, build: 0.95, robe: 1, armL: [0.6, -1.0, 1.0, -2.2], armR: [0.8, -1.0, 1.4, -2.2] });
  const snake = taper([[50, 130, 13], [46, 104, 11], [60, 80, 9], [84, 64, 8], [102, 62, 6]]) + 'M98 54L114 50L128 56L114 60L100 64ZM100 66L114 66L126 74L112 72L100 70Z';
  return svg([...defs('ubg', '#c8f0e0'), lin('wat', [[0, '#1a3a5a'], [1, '#04080e']], 0, 1)], [
    rect('url(#sky)'), ground(126, '#06100e'), `<ellipse cx="50" cy="127" rx="36" ry="6" fill="#020408"/>`, pool('w', 50, 122, 40, '#4a8aff', 0.8),
    g('filter="url(#rim)"', [path(snake, 'url(#wat)'), `<g transform="rotate(-8 164 126)">${fig(m)}${path(hoodOf(m, 1.5), SIL)}</g>`]),
    stroke('M48 120q6 -10 -2 -18q-8 -10 6 -20q10 -6 18 -12q10 -6 20 -6', 1.2, '#6ad85a'), path('M64 86q-6 -4 -6 -8q6 0 8 6ZM50 108q-6 -2 -8 -6q6 0 8 4ZM84 66q-2 -6 2 -10q2 6 -2 10Z', '#6ad85a'),
    path('M54 132l-4 -8M44 130l2 -10M58 124q2 -6 0 -10', 'none', 'stroke="#8ac8ff" stroke-width=".8"'),
    eye(112, 54, 1, '#c8ff4a'), path('M104 60l2 4 2 -4M110 60l2 4 2 -4M104 66l2 -4 2 4', 'none', 'stroke="#f0e8d0" stroke-width=".7"'),
    stroke('M136 56l-6 -4M136 68l-8 0', 0.8, '#8ac8ff', 'opacity=".7"'),
    specks(R, 20, 0, 0, 200, 120, '#8ac8ff', 0.3, 0.9, 0.6),
  ]);
}

/** UBG instant 6: a columned temple on stepped tiers heaving up out of black swamp water, water sheeting off its steps, runes blazing, thick tentacles coiled around its outer pillars. */
export function iubg6() {
  const R = rng(67006);
  const cols = [52, 72, 92, 108, 128, 148];
  const tentBack = (x) => taper([[x - 16, 118, 7], [x - 10, 100, 6], [x + 8, 92, 5.4], [x + 10, 80, 4.6], [x - 8, 70, 3.6], [x - 4, 58, 2.4], [x + 6, 54, 1.4]]);
  const tentFront = (x) => taper([[x - 8, 98, 6], [x, 95, 5.8], [x + 8, 92, 5.4]]) + taper([[x + 8, 76, 4.4], [x, 73, 4.2], [x - 8, 70, 3.6]]);
  return svg(defs('ubg', '#c8f0e0'), [
    rect('url(#sky)'), moon(172, 20, 9, '#c8f0e0', 2), ground(116, '#04080a'),
    `<g transform="rotate(-5 100 116)">`,
    path('M30 116V108H170V116ZM36 108V100H164V108ZM42 100V94H158V94Z', '#4a6a6a', `stroke="${SIL}" stroke-width="1"`),
    g('filter="url(#rim)"', [solid(tentBack(52) + tentBack(148), SIL)]),
    ...cols.map((x) => `<path d="M${x - 5} 94V50h10v44Z" fill="#5a7a7a" stroke="${SIL}" stroke-width="1"/><path d="M${x - 7} 50h14v-4h-14ZM${x - 7} 94h14v-3h-14Z" fill="#6a8a8a"/>`).join(''),
    path('M40 46L100 20L160 46Z', '#4a6a6a', `stroke="${SIL}" stroke-width="1.2"`), path('M40 46h120v-3H40Z', '#6a8a8a'),
    stroke(cols.map((x) => `M${x - 2} 62h4M${x} 70v6M${x - 2} 82l4 3`).join('') + 'M92 34h16M100 28v12', 1.6, '#6af0c8', 'filter="url(#glow)"'), stroke(cols.map((x) => `M${x - 2} 62h4M${x} 70v6M${x - 2} 82l4 3`).join('') + 'M92 34h16M100 28v12', 0.6, '#ffffff'),
    g('filter="url(#rim)"', [solid(tentFront(52) + tentFront(148), SIL)]),
    path('M44 100v14M64 102v12M88 104v10M116 104v10M138 102v12M156 100v14M34 112l-4 8M166 112l4 8', 'none', 'stroke="#c8f0e0" stroke-width="1.2" opacity=".85"'),
    '</g>',
    path('M0 116q18 -10 30 -2M170 114q18 -10 30 0M40 118q60 -8 120 0', 'none', 'stroke="#c8f0e0" stroke-width="1.4"'), specks(R, 30, 20, 100, 180, 124, '#e8fff8', 0.4, 1.2),
    ...Array.from({ length: 6 }, () => { const x = between(R, 30, 170), y = between(R, 6, 30); return path(`M${r1(x)} ${r1(y)}l3 -2 2 3 -3 2Z`, '#4a6a6a'); }).join(''),
    specks(R, 30, 0, 0, 200, 110, '#c8f0e0', 0.3, 0.9, 0.6),
  ]);
}

/** UBG instant 7: a many-headed hydra of black water rising over a fen, each head dripping and hissing. */
export function iubg7() {
  const R = rng(67007);
  const heads = [[40, 40, -30], [80, 20, -10], [120, 18, 10], [160, 36, 30]];
  const necks = heads.map(([x, y]) => taper([[100, 130, 14], [100 + (x - 100) * 0.4, 90, 10], [x, y + 10, 6]])).join('');
  const headD = heads.map(([x, y, a]) => `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M-6 6L-4 -4L8 -6L18 0L8 4L16 8L2 10Z" fill="${SIL}"/></g>`).join('');
  return svg(defs('ubg', '#c8f0e0'), [
    rect('url(#sky)'), ground(124, '#060e0a'),
    g('filter="url(#rim)"', [path(necks, SIL), headD]),
    ...heads.map(([x, y]) => eye(x + 2, y, 0.9, '#c8ff4a') + path(`M${x + 6} ${y + 10}q-1 4 0 8`, 'none', 'stroke="#4aa88a" stroke-width="1"')).join(''),
    path('M0 124q20 -6 40 0q20 6 40 0q20 -6 40 0q20 6 40 0q20 -6 40 0', 'none', 'stroke="#4aa88a" stroke-width="1"'),
    path(Array.from({ length: 14 }, (_, i) => `M${i * 15} 124l-1 -14M${i * 15 + 4} 124l2 -10`).join(''), 'none', 'stroke="#1a2a1a" stroke-width="1.2"'),
    specks(R, 30, 0, 0, 200, 120, '#c8f0e0', 0.3, 0.9, 0.6),
  ]);
}

/** UBG instant 8+: a vast whirlpool funneling into a black heart, gnarled roots curling out of it and wrapping around tilted houses to drag them under. */
export function iubg8() {
  const R = rng(67008);
  const ring = (i) => `<ellipse cx="100" cy="${96 + i * 1.6}" rx="${102 - i * 12}" ry="${36 - i * 4.2}" fill="${['#1a4a5a', '#1a3a5a', '#2a2a4a', '#1a2a3a', '#14182a', '#0a0c18', '#04040a', '#000000'][i]}" stroke="${['#6af0c8', '#6a8af0', '#a86af0'][i % 3]}" stroke-width="${1.4 - i * 0.12}" stroke-opacity=".8"/>`;
  const home = (x, y, a, s) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})"><path d="M-9 0V-12H9V0Z" fill="#2a2a24" stroke="${SIL}" stroke-width=".8"/><path d="M-11 -12L0 -22L11 -12Z" fill="#4a2a1a" stroke="${SIL}" stroke-width=".8"/><path d="M-6 -9h4v4h-4ZM2 -9h4v4h-4Z" fill="#ffd890"/><path d="M-12 0q12 -3 24 0" stroke="#c8f0e0" stroke-width="1" fill="none"/></g>`;
  const houses = [[46, 86, 24, 1.6], [154, 84, -24, 1.6], [66, 116, 40, 1.3], [136, 118, -40, 1.3]];
  const root = (x, y, k) => { const mx = (100 + x) / 2 + (k % 2 ? 10 : -10), my = (100 + y) / 2 - 10; return taper([[100, 100, 5.4], [mx, my, 4], [x, y - 14, 2.6], [x + (x < 100 ? 10 : -10), y - 10, 1.8], [x + (x < 100 ? 8 : -8), y - 2, 1]]); };
  return svg(defs('ubg', '#c8f0e0'), [
    rect('url(#sky)'), path(cloud(60, 20, 40) + cloud(150, 16, 50), '#0a1410'), ground(64, '#0a1a14'),
    ...Array.from({ length: 8 }, (_, i) => ring(i)).join(''), vortex(100, 100, 40, '#6af0c8', 6, 1),
    houses.map(([x, y, a, s]) => home(x, y, a, s)).join(''),
    g('filter="url(#rim)"', [solid(houses.map(([x, y], k) => root(x, y, k)).join(''), '#2a1a0a')]),
    stroke(houses.map(([x, y], k) => { const mx = (100 + x) / 2; return `M${r1(mx - 3)} ${r1((100 + y) / 2 - 8)}l-3 -4M${r1(mx + 3)} ${r1((100 + y) / 2 - 6)}l3 -4`; }).join(''), 1.2, '#2a1a0a'),
    specks(R, 40, 0, 64, 200, 140, '#c8f0e0', 0.3, 1),
  ]);
}

/* ------------------------------------------------------------------ blue-black-red */

/** UBR instant 3: a masked sorcerer splitting a spell between his hands, blue lightning in one, black fire in the other. */
export function iubr3() {
  const R = rng(68003);
  const m = biped({ x: 100, ground: 126, h: 72, build: 1.0, robe: 1, armL: [1.2, -0.2, 2.4, -0.4], armR: [1.2, -0.2, 2.4, -0.4] });
  const [lx, ly] = m.hands.L, [rx, ry] = m.hands.R;
  return svg([...defs('ubr', '#e0d0ff'), lin('bf', [[0, '#ff6a2a'], [1, '#2a0a3a']], 0, 1)], [
    rect('url(#sky)'), ground(126, '#140a14'),
    g('filter="url(#rim)"', [fig(m), path(hoodOf(m, 1.6), SIL)]), path(`M${r1(m.head[0] - 4)} ${r1(m.head[1] - 1)}h8v3h-8Z`, '#e0d0ff'),
    zap(bolt(lx, ly, 20, 50, 68031, 6, 6), 1.4), zap(bolt(lx, ly, 26, 90, 68032, 5, 5), 1), pool('l', lx, ly, 12, '#6ab0ff', 0.9),
    path(flames(R, 6, rx - 4, rx + 12, ry, 10, 24, 4, 7), 'url(#bf)', `transform="rotate(30 ${r1(rx)} ${r1(ry)})"`), pool('r', rx, ry, 12, '#ff6a2a', 0.8),
    specks(R, 30, 0, 0, 200, 120, '#e0d0ff', 0.3, 1),
  ]);
}

/* ------------------------------------------------------------------ blue-red-green */

/** URG instant 3: a towering steam elemental of billowing vapor rising out of an erupting lava geyser, branching lightning flickering inside its body. */
export function iurg3() {
  const R = rng(69003);
  const b = biped({ x: 100, ground: 150, h: 116, build: 1.5, stance: 0.6, armL: [-0.9, -0.6, -1.6, -1.6], armR: [0.9, -0.6, 1.6, -1.6] });
  const edge = [[b.head[0] - 26, b.shoulderY + 2], [b.head[0] + 26, b.shoulderY + 2], [b.head[0] - 24, b.shoulderY + 20], [b.head[0] + 24, b.shoulderY + 20], [b.head[0] - 18, b.hipY - 6], [b.head[0] + 18, b.hipY - 6], b.elbows.L, b.elbows.R, b.hands.L, b.hands.R, [b.head[0], b.head[1] - 6], [b.head[0] - 8, b.head[1]], [b.head[0] + 8, b.head[1]]];
  const puffs = edge.map(([x, y]) => cloud(x, y, 10)).join('');
  return svg([...defs('urg', '#e0f0ff'), `<clipPath id="gey"><rect x="-10" y="-10" width="220" height="108"/></clipPath>`], [
    rect('url(#sky)'), ground(124, '#2a2a14'),
    path(puffs, '#9a9aa8', 'opacity=".5" filter="url(#smoke)"'),
    g('filter="url(#rim)"', [`<g clip-path="url(#gey)"><g fill="#4a4a58">${b.far}${b.near}</g></g>`, path(puffs, '#5a5a68')]),
    zap(bolt(b.head[0] - 4, b.shoulderY + 4, b.head[0] + 6, b.hipY - 4, 69036, 5, 6), 1, '#8ac8ff', '#e8f8ff'), zap(bolt(b.head[0] + 2, b.shoulderY + 14, b.elbows.R[0], b.elbows.R[1], 69037, 4, 4), 0.8, '#8ac8ff', '#e8f8ff'), zap(bolt(b.head[0] - 6, b.shoulderY + 10, b.elbows.L[0], b.elbows.L[1], 69038, 4, 4), 0.8, '#8ac8ff', '#e8f8ff'),
    eye(b.head[0] - 3, b.head[1] + 1, 1.3, '#ff8a2a'), eye(b.head[0] + 3, b.head[1] + 1, 1.3, '#ff8a2a', -1),
    path('M60 124L80 100H120L140 124Z', '#3a2a14'), path('M88 100L84 70L94 84L100 60L106 84L116 70L112 100Z', 'url(#fire)', 'filter="url(#glow)"'), path(flames(R, 8, 80, 120, 100, 10, 26, 3, 7), 'url(#fire)'),
    ...Array.from({ length: 10 }, () => { const x = between(R, 70, 130), y = between(R, 50, 96); return circ(x, y, between(R, 1, 2), '#ffb04a'); }).join(''),
    specks(R, 30, 40, 10, 160, 120, '#e0f0ff', 0.3, 1),
  ]);
}

/** URG instant 7: a colossal horned beast striding on long legs through a burning jungle in a storm, twisting fire tornadoes and lightning all around. */
export function iurg7() {
  const R = rng(69007);
  const twister = (x) => { let d = ''; for (let i = 0; i < 9; i++) { const y = 120 - i * 10, w = 4 + i * 2.6; d += `M${r1(x - w + Math.sin(i) * 3)} ${y}q${r1(w)} -6 ${r1(w * 2)} 0`; } return path(`M${x - 4} 124Q${x - 14} 80 ${x - 26} 36H${x + 26}Q${x + 14} 80 ${x + 4} 124Z`, 'url(#fire)', 'opacity=".6"') + stroke(d, 1.4, '#fff6c4', 'opacity=".8"'); };
  const beast = `<g transform="translate(96 84) scale(1.6)">${solid(smooth([[-24, 0], [-22, -12], [-8, -20], [10, -20], [20, -12], [22, 0], [8, 6], [-14, 6]]) + taper([[16, -12, 9], [26, -20, 7], [32, -22, 6]]) + 'M28 -28L42 -26L48 -20L44 -14L34 -14L28 -18Z' + 'M32 -26C30 -36 24 -40 18 -38C24 -36 28 -32 28 -26ZM38 -26C42 -36 48 -38 52 -34C46 -34 42 -30 40 -24Z' + taper([[14, 2, 6], [22, 14, 4.4], [28, 26, 3.4]]) + taper([[6, 4, 6], [4, 16, 4.4], [0, 26, 3.4]]) + taper([[-16, 2, 7], [-24, 14, 5], [-30, 26, 3.6]]) + taper([[-8, 4, 7], [-6, 14, 5], [-4, 26, 3.6]]) + taper([[-22, -6, 3], [-34, -2, 2], [-38, 6, 1.2]]) + 'M24 24h6v3h-6ZM-2 24h6v3h-6ZM-34 24h6v3h-6ZM-8 24h6v3h-6Z', SIL)}</g>`;
  return svg(defs('urg', '#e0f0ff'), [
    rect('url(#sky)'), path(cloud(40, 16, 50) + cloud(120, 10, 60) + cloud(190, 16, 40), '#1a1a2a'), ground(130, '#2a2a14'),
    twister(26), twister(180),
    `<g filter="url(#rim)">${beast}</g>`, eye(160, 44, 1.4, '#c8ff4a'),
    zap(bolt(110, 6, 100, 40, 69071, 5, 5), 1.4), zap(bolt(60, 10, 70, 46, 69072, 5, 5), 1.1),
    g('', Array.from({ length: 10 }, (_, i) => oak(R, i * 22, 142, between(R, 10, 16), '#0e1a08'))), path(flames(R, 10, 0, 200, 134, 6, 14, 3, 6), 'url(#fire)', 'opacity=".8"'),
    specks(R, 40, 0, 0, 200, 126, '#ffd08a', 0.3, 1.2),
  ]);
}

/* ------------------------------------------------------------------ white-black-green */

/** WBG instant 3: a priestess beneath a pale tree resting her hand over the bowed head of a warrior kneeling on one knee, a soft halo of light around him. */
export function iwbg3() {
  const R = rng(70003);
  const w = biped({ x: 118, ground: 134, h: 60, build: 1.15, stance: 0.4, armL: [0.3, 1.0, 0.6, 1.9], armR: [0.3, 1.0, 0.6, 1.9] });
  const p = biped({ x: 80, ground: 126, h: 66, build: 0.95, robe: 1, armL: [-0.3, 1.1, -0.5, 2.1], armR: [1.2, 0.0, 2.6, 0.5] });
  return svg([...defs('wbg', '#fff8e0'), hipClip('kn', w)], [
    rect('url(#sky)'), path(taper([[40, 126, 12], [40, 80, 8], [36, 50, 4]]), '#e8e0d0'), path(cloud(40, 40, 40), '#e8f0d0', 'opacity=".8"'),
    ground(126, '#1a1a10'), path(tendrils(40, 126, 6, 24, 70031, 3), '#0a0a06'),
    `<ellipse cx="${r1(w.head[0] - 2)}" cy="${r1(w.head[1])}" rx="16" ry="12" fill="#fff8e0" opacity=".45" filter="url(#glow)"/>`,
    g('filter="url(#rim)"', [fig(p), path(hoodOf(p), SIL), `<g clip-path="url(#kn)"><g transform="rotate(-12 ${r1(w.head[0])} ${r1(w.hipY)})">${fig(w)}${path(helmOf(w), SIL)}</g></g>`, path(kneelLegs(w, -1, 126), SIL)]),
    pool('hand', p.hands.R[0], p.hands.R[1] + 2, 8, '#ffffff', 0.8),
    specks(R, 20, 60, 20, 160, 120, '#c8ff8a', 0.3, 1.1), sparkles(R, 8, 96, 60, 140, 110, '#ffffff', 2),
  ]);
}

/** WBG instant 6: a vast ancient tree with skulls among its roots and white blossoms above, spirits streaming from its trunk. */
export function iwbg6() {
  const R = rng(70006);
  const trunk = taper([[100, 140, 34], [100, 90, 24], [100, 60, 18]]) + taper([[100, 70, 8], [60, 40, 5], [30, 30, 3]]) + taper([[100, 66, 8], [140, 36, 5], [176, 28, 3]]) + taper([[100, 60, 6], [100, 20, 3]]);
  const roots = taper([[90, 124, 8], [60, 130, 5], [30, 132, 3]]) + taper([[110, 124, 8], [140, 130, 5], [170, 132, 3]]);
  const ghost = (x, y) => path(`M${x - 5} ${y + 12}V${y}a5 6 0 0 1 10 0V${y + 12}l-2.4 -2.4l-2.6 2.4l-2.6 -2.4Z`, '#fff8e0', 'opacity=".7"');
  return svg(defs('wbg', '#fff8e0'), [
    rect('url(#sky)'), ground(128, '#1a1a10'),
    g('filter="url(#rim)"', [solid(trunk + roots, '#1a1a10')]),
    path(Array.from({ length: 40 }, () => { const a = between(R, 0, Math.PI), d = between(R, 30, 80); return `M${r1(100 + Math.cos(a) * d)} ${r1(40 - Math.sin(a) * d * 0.4)}a2 2 0 1 0 .01 0Z`; }).join(''), '#fff8e0'),
    ...[[84, 124, 1], [116, 126, 0.9], [64, 130, 0.8]].map(([x, y, s]) => path(skullD(x, y, s), '#c8c0a0') + sockets(x, y, s, '#1a1a10')).join(''),
    ghost(60, 70), ghost(140, 64), ghost(80, 50), ghost(124, 46),
    stroke('M100 90C80 80 70 76 60 74M100 86C120 76 130 70 140 68', 1, '#fff8e0', 'opacity=".5"'),
    specks(R, 20, 0, 0, 200, 120, '#c8ff8a', 0.3, 1),
  ]);
}

/** WBG instant 8+: a cathedral cracking open down its middle, holy light and thick black thorns bursting together out of the split. */
export function iwbg8() {
  const R = rng(70008);
  const half = (dir) => `<g transform="rotate(${dir * 6} ${100 + dir * 50} 128)"><path d="M100 128V${dir < 0 ? 52 : 50}L${100 + dir * 6} 44V128Z" fill="none"/>${path(dir < 0 ? 'M46 128V70L66 50V30L76 20L86 30V50L96 44L98 128Z' : 'M154 128V70L134 50V30L124 20L114 30V50L104 44L102 128Z', '#3a3a34', `stroke="${SIL}" stroke-width="1"`)}${path(dir < 0 ? 'M58 96h10v16h-10ZM72 76a5 5 0 0 1 10 0v12h-10Z' : 'M132 96h10v16h-10ZM118 76a5 5 0 0 1 10 0v12h-10Z', '#ffd890', 'opacity=".8"')}</g>`;
  const thorn = (x0, y0, x1, y1, w) => taper([[x0, y0, w], [(x0 + x1) / 2, (y0 + y1) / 2 - 6, w * 0.6], [x1, y1, 1]]) + `M${r1((x0 + x1) / 2)} ${r1((y0 + y1) / 2 - 6)}l${r1((x1 - x0) * 0.1 - 4)} -6l4 3Z`;
  return svg(defs('wbg', '#fff8e0'), [
    rect('url(#sky)'), ground(128, '#1a1a10'),
    beam(100, 128, 100, -20, 6, 60, '#fff8e0', 0.45), path('M100 30L94 60L104 84L96 128H106L112 84L104 60Z', '#fff8e0', 'filter="url(#glow)"'),
    half(-1), half(1),
    g('filter="url(#rim)"', [solid(thorn(100, 110, 40, 70, 6) + thorn(102, 96, 168, 54, 6) + thorn(100, 80, 60, 20, 5) + thorn(104, 70, 150, 16, 5) + thorn(98, 120, 16, 112, 5) + thorn(104, 122, 190, 116, 5), '#0a0a06')]),
    troop(R, 0, 34, 128, 10, '#0a0a06'), troop(R, 170, 200, 128, 10, '#0a0a06'),
    sparkles(R, 20, 60, 10, 140, 120, '#ffffff', 2),
  ]);
}

/* ------------------------------------------------------------------ white-black-red */

/** WBR instant 2: a dark paladin lashing out with a whip of fire. */
export function iwbr2() {
  const R = rng(71002);
  const k = biped({ x: 50, ground: 128, h: 66, build: 1.2, stance: 1.5, armL: [-0.6, 0.6, -1.0, 1.4], armR: [1.0, -0.6, 2.0, -1.2] });
  const [hx, hy] = k.hands.R;
  const whip = `M${r1(hx)} ${r1(hy)}C${r1(hx + 30)} ${r1(hy - 30)} ${r1(hx + 60)} ${r1(hy + 30)} 180 70`;
  return svg(defs('wbr', '#ffe0c0'), [
    rect('url(#sky)'), ground(128, '#2a0e0e'),
    g('filter="url(#rim)"', [fig(k), path(helmOf(k) + horns(k, 0.6), SIL)]),
    stroke(whip, 5, '#ff6a2a', 'opacity=".5" filter="url(#glow)"'), stroke(whip, 2, 'url(#fire)'), stroke(whip, 0.6, '#fff6c4'),
    pool('t', 180, 70, 12, '#ffb04a', 0.9), rays(180, 70, 4, 14, 10, '#fff6c4', 1, 0.8),
    specks(R, 30, 60, 20, 200, 126, '#ffb050', 0.3, 1),
  ]);
}

/** WBR instant 3: a hooded executioner's burning greatsword snapping the chains of a prisoner kneeling between two posts, links flying. */
export function iwbr3() {
  const R = rng(71003);
  const e = biped({ x: 56, ground: 128, h: 72, build: 1.3, stance: 1.3, armL: [0.4, -1.2, 1.2, -2.0], armR: [0.8, -1.0, 1.6, -2.0] });
  const p = biped({ x: 152, ground: 137, h: 58, build: 1.0, stance: 0.4, armL: [-1.0, -0.6, -1.8, -1.4], armR: [1.0, -0.6, 1.8, -1.4] });
  const [hx, hy] = e.hands.R, [lx, ly] = p.hands.L, [rx, ry] = p.hands.R;
  const links = (x0, y0, x1, y1) => Array.from({ length: 4 }, (_, i) => { const t = (i + 0.5) / 4; return `<ellipse cx="${r1(x0 + (x1 - x0) * t)}" cy="${r1(y0 + (y1 - y0) * t)}" rx="2.4" ry="1.4" fill="none" stroke="#c8c8d0" stroke-width="1"/>`; }).join('');
  return svg([...defs('wbr', '#ffe0c0'), hipClip('kn', p)], [
    rect('url(#sky)'), ground(128, '#2a0e0e'), path('M118 128V60h6v68ZM182 128V60h6v68ZM114 60h78v-6h-78Z', '#2a1a14'),
    g('filter="url(#rim)"', [fig(e), path(hoodOf(e, 1.8), SIL), `<g clip-path="url(#kn)">${fig(p)}</g>`, path(kneelLegs(p, -1, 128), SIL)]),
    links(lx, ly, 124, 70), links(rx, ry, 182, 70),
    `<path d="${blade(hx, hy, 26, 62, 5)}" fill="url(#fire)" filter="url(#glow)"/><path d="${blade(hx, hy, 26, 62, 2.6)}" fill="#fff6c4"/>`,
    pool('c', 122, 72, 16, '#ffd08a', 0.95), rays(122, 72, 4, 18, 12, '#fff6c4', 1, 0.9),
    ...[[116, 62, 30], [128, 60, -40], [114, 80, 70]].map(([x, y, a]) => `<ellipse cx="${x}" cy="${y}" rx="2.4" ry="1.4" fill="none" stroke="#ffd08a" stroke-width="1" transform="rotate(${a} ${x} ${y})"/>`).join(''),
    eye(e.head[0] + 2, e.head[1] + 1, 0.9, '#ff6a3a'),
    specks(R, 30, 80, 30, 200, 126, '#ffb050', 0.3, 1),
  ]);
}

/** WBR instant 4: a fallen angel diving head-first at a shielded knight, both hands driving a sword ahead of it, burning black wings swept back behind. */
export function iwbr4() {
  const R = rng(71004);
  const a = biped({ x: 0, ground: 0, h: 58, build: 1.0, stance: 0.4, armL: [0.2, -1.2, 0.4, -2.6], armR: [-0.2, -1.2, -0.4, -2.6] });
  const sy = a.shoulderY + 4;
  const wings = spreadWing(-4, 0, 50, 26, -1) + spreadWing(4, 0, 50, 26, 1);
  const k = biped({ x: 160, ground: 128, h: 58, build: 1.15, stance: 1.4, armL: [0.9, 0.4, 1.6, 0.4], armR: [0.6, 0.6, 1.0, 1.4] });
  return svg(defs('wbr', '#ffe0c0'), [
    rect('url(#sky)'), ground(128, '#2a0e0e'),
    stroke('M0 0Q30 20 64 44', 8, 'url(#fire)', 'opacity=".35" filter="url(#glow)"'),
    `<g transform="translate(62 44) rotate(128)"><g transform="translate(0 ${r1(sy)}) scale(1 -1)">${path(wings, 'none', 'stroke="#ff8a2a" stroke-width="5" opacity=".5" filter="url(#glow)"')}${solid(wings, '#140606')}${path(flames(R, 6, -50, -14, -10, 6, 14, 3, 5) + flames(R, 6, 14, 50, -10, 6, 14, 3, 5), 'url(#fire)')}</g><g filter="url(#rim)">${fig(a)}${path(hoodOf(a, 1.1), SIL)}</g><path d="${blade(0, a.hands.R[1] - 2, -90, 36, 3.4)}" fill="url(#fire)" filter="url(#glow)"/><path d="${blade(0, a.hands.R[1] - 2, -90, 36, 1.8)}" fill="#fff6c4"/></g>`,
    g('filter="url(#rim)"', [fig(k), path(helmOf(k), SIL), `<path d="M${r1(k.hands.L[0] - 10)} ${r1(k.hands.L[1] - 12)}h14v12q0 10 -7 16q-7 -6 -7 -16Z" fill="#3a1a14" stroke="${SIL}" stroke-width="1.2"/>`]),
    pool('hit', 136, 84, 14, '#ffd08a', 0.8),
    specks(R, 30, 0, 0, 200, 126, '#ffb050', 0.3, 1),
  ]);
}

/* ------------------------------------------------------------------ white-red-green */

/** WRG instant 3: a warrior leaping with spear raised before a blazing sun, vines and flame curling around the shaft. */
export function iwrg3() {
  const R = rng(72003);
  const w = biped({ x: 0, ground: 0, h: 62, build: 1.15, stance: 1.6, armL: [-0.8, -0.2, -1.6, -0.4], armR: [0.6, -1.2, 1.0, -2.4] });
  const [hx, hy] = w.hands.R;
  return svg(defs('wrg', '#fff8d0'), [
    rect('url(#sky)'), circ(100, 50, 30, '#fff6c4', 'filter="url(#glow)"'), circ(100, 50, 24, '#ffffff'), rays(100, 50, 30, 70, 20, '#fff6c4', 1, 0.6),
    ground(128, '#3a3a14'), g('', Array.from({ length: 7 }, (_, i) => oak(R, i * 32, 128, between(R, 20, 30), '#2a3a14'))),
    `<g filter="url(#rim)" transform="translate(100 112) rotate(-10)">${fig(w)}${path(helmOf(w), SIL)}${stroke(`M${r1(hx)} ${r1(hy + 20)}V${r1(hy - 30)}`, 1.6)}${path(`M${r1(hx - 2)} ${r1(hy - 30)}l2 -8 2 8Z`, SIL)}</g>`,
    stroke('M102 40q6 6 0 12q-6 6 0 12', 1.2, '#6ad85a'), path(flames(R, 3, 98, 106, 40, 6, 10, 2, 4), 'url(#fire)'),
    specks(R, 30, 0, 20, 200, 126, '#ffe08a', 0.3, 1),
  ]);
}

/* ------------------------------------------------------------------ white-blue-black */

/** WUB instant 3: three robed mages at the points of a glowing triangle, binding a demon in its center. */
export function iwub3() {
  const R = rng(73003);
  const pts = [[40, 126], [160, 126], [100, 70]];
  const mages = pts.map(([x, y], i) => biped({ x, ground: y, h: i === 2 ? 34 : 46, build: 0.95, robe: 1, armL: [-1.0, -0.4, -1.6, -1.2], armR: [1.0, -0.4, 1.6, -1.2] }));
  const d = biped({ x: 100, ground: 126, h: 40, build: 1.3, stance: 1.0, armL: [-0.8, 0.6, -1.4, 0.4], armR: [0.8, 0.6, 1.4, 0.4] });
  return svg(defs('wub', '#e8f0ff'), [
    rect('url(#sky)'), ground(126, '#14142a'),
    path('M40 100L160 100L100 54Z', 'none', 'stroke="#e8f0ff" stroke-width="1.6" filter="url(#glow)"'), path('M40 100L160 100L100 54Z', 'none', 'stroke="#ffffff" stroke-width=".7"'),
    glyph(100, 86, 18, '#b07ad8', 8),
    g('filter="url(#rim)"', [...mages.map((m) => fig(m) + path(hoodOf(m), SIL)), fig(d), path(horns(d, 1.2), SIL)]),
    eye(98, d.head[1], 0.8, '#ff4a3a'), eye(102, d.head[1], 0.8, '#ff4a3a', -1),
    specks(R, 20, 0, 0, 200, 120, '#e8f0ff', 0.3, 1),
  ]);
}

/** WUB instant 4: a floating citadel's beam of pale light striking a winged dragon, whose tail and wingtips crumble away into drifting ash. */
export function iwub4() {
  const R = rng(73004);
  const cit = 'M40 40H100V52L90 70H50L40 52ZM50 40V20h8v20M70 40V10h8v30M88 40V22h8v18';
  const dragon = `<g transform="translate(146 84) scale(1.2)">${solid(membraneWing(-4, -2, 40, 28, -1).skin + membraneWing(4, -2, 40, 28, 1).skin + smooth([[-14, 4], [-8, -4], [8, -6], [18, -2], [12, 6], [-6, 8]]) + taper([[14, -2, 5], [24, -12, 4], [28, -20, 3]]) + 'M24 -24L38 -22L42 -16L32 -14L26 -16Z' + 'M26 -24l-4 -6 6 3Z' + taper([[-12, 4, 4], [-26, 10, 2.6], [-34, 6, 1.2]]) + taper([[4, 6, 3], [6, 14, 2]]) + taper([[-6, 6, 3], [-8, 14, 2]]), SIL)}</g>`;
  return svg(defs('wub', '#e8f0ff'), [
    rect('url(#sky)'), ground(126, '#14142a'),
    path(cit, '#2a2a44', `stroke="${SIL}" stroke-width="1"`), path('M50 70L70 92L90 70Z', '#3a3a5a'),
    beam(70, 72, 146, 84, 2, 16, '#e8f0ff', 0.7), beam(70, 72, 146, 84, 1, 5, '#ffffff', 0.9),
    `<g filter="url(#rim)">${dragon}</g>`, eye(184, 62, 1, '#ff6a3a'),
    path(Array.from({ length: 40 }, () => { const x = between(R, 100, 140), y = between(R, 70, 110); return `M${r1(x)} ${r1(y)}l2 -1 1 2Z`; }).join(''), '#3a3a4a'), path(Array.from({ length: 20 }, () => { const x = between(R, 120, 200), y = between(R, 40, 64); return `M${r1(x)} ${r1(y)}l2 -1 1 2Z`; }).join(''), '#3a3a4a'),
    pool('hit', 146, 84, 22, '#ffffff', 0.85),
    specks(R, 20, 0, 0, 200, 120, '#e8f0ff', 0.3, 1),
  ]);
}

/* ------------------------------------------------------------------ white-blue-green */

/** WUG instant 3: a druid raising a shield of water and leaves over a squad of soldiers as arrows strike it. */
export function iwug3() {
  const R = rng(74003);
  const d = biped({ x: 60, ground: 126, h: 62, build: 0.95, robe: 1, armL: [-0.4, -1.0, -0.8, -2.2], armR: [0.4, -1.0, 0.8, -2.2] });
  const arrow = (x, y, a) => `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M0 0H-14" stroke="${SIL}" stroke-width="1"/><path d="M0 0l-4 -2v4Z" fill="${SIL}"/></g>`;
  return svg(defs('wug', '#f0fff0'), [
    rect('url(#sky)'), ground(126, '#1a3a2a'),
    dome(90, 126, 60, 66, '#a8f0e0'), path(Array.from({ length: 14 }, (_, i) => { const a = Math.PI + (i / 13) * Math.PI, x = 90 + Math.cos(a) * 58, y = 126 + Math.sin(a) * 64; return `M${r1(x)} ${r1(y)}q3 -3 6 0q-3 3 -6 0Z`; }).join(''), '#6ad85a'),
    troop(R, 70, 140, 126, 14, '#0a1a14'),
    g('filter="url(#rim)"', [fig(d), path(hoodOf(d), SIL)]),
    arrow(110, 60, 120), arrow(130, 72, 140), arrow(96, 58, 100), ...[[110, 60], [130, 72], [96, 58]].map(([x, y]) => pool(`a${x}`, x, y, 6, '#ffffff', 0.9)).join(''),
    specks(R, 20, 0, 0, 200, 120, '#f0fff0', 0.3, 1),
  ]);
}

/** WUG instant 5: a great crystal-leafed tree driving its branches into the base of a towering wave and heaving it up so its crest curls down over an advancing army. */
export function iwug5() {
  const R = rng(74005);
  const tree = taper([[32, 130, 16], [34, 96, 12], [40, 70, 8], [36, 44, 4]]) + taper([[36, 100, 8], [56, 104, 6], [78, 112, 4.4], [92, 116, 3]]) + taper([[38, 86, 7], [58, 84, 5], [80, 92, 3.6], [96, 100, 2.4]]) + taper([[40, 70, 6], [56, 60, 4], [72, 62, 2.6]]) + taper([[38, 56, 4], [24, 42, 2.4]]);
  const army = [138, 154, 170, 186].map((x) => biped({ x, ground: 128, h: 28, build: 1.1, stance: 1.2, armL: [-0.4, 1.0, -0.6, 2.0], armR: [0.3, -1.1, 0.4, -2.4] }));
  const crystals = [[24, 42], [72, 62], [36, 44], [56, 60]].map(([x, y]) => `M${x} ${y}l3 -6 3 6 -3 4ZM${x - 4} ${y + 2}l2 -4 2 4 -2 3Z`).join('');
  const wave = 'M84 128C84 96 92 60 114 36C136 14 170 14 182 30C190 42 182 56 172 56C178 46 170 38 160 42C150 46 150 58 158 66C140 64 128 76 124 96C122 110 120 120 120 128Z';
  return svg([...defs('wug', '#f0fff0'), lin('wall', [[0, '#e0fff8', 0.92], [1, '#4aa8a8', 0.8]], 0, 1)], [
    rect('url(#sky)'), ground(128, '#1a3a2a'),
    path(wave, 'url(#wall)'), stroke('M114 36C136 14 170 14 182 30C190 42 182 56 172 56', 1.6, '#ffffff'), stroke('M100 100q8 -4 14 0M104 70q8 -4 12 0', 0.8, '#ffffff', 'opacity=".7"'),
    g('filter="url(#rim)"', [path(tree, SIL), ...army.map((m) => fig(m) + path(helmOf(m), SIL) + stroke(`M${r1(m.hands.R[0])} ${r1(m.hands.R[1] + 10)}V${r1(m.hands.R[1] - 10)}`, 1))]),
    ...[[92, 116], [96, 100]].map(([x, y]) => pool(`b${y}`, x, y, 10, '#e0fff8', 0.9)).join(''), stroke('M92 116l6 -4M96 100l6 -4', 1, '#ffffff'),
    path(crystals, '#a8f0e0', 'stroke="#ffffff" stroke-width=".4"'),
    specks(R, 40, 100, 20, 186, 90, '#ffffff', 0.4, 1.2), path('M150 70l-2 6M162 64l-1 6M176 62l0 6', 'none', 'stroke="#e0fff8" stroke-width="1"'),
  ]);
}

/* ------------------------------------------------------------------ white-blue-red */

/** WUR instant 3: an armored battlemage flinging a braided bolt of white light, blue lightning and red fire. */
export function iwur3() {
  const R = rng(75003);
  const m = biped({ x: 46, ground: 126, h: 66, build: 1.1, stance: 1.4, armL: [-0.4, 1.0, -0.6, 2.0], armR: [1.2, -0.4, 2.4, -0.8] });
  const [hx, hy] = m.hands.R;
  return svg(defs('wur', '#f0f0ff'), [
    rect('url(#sky)'), ground(126, '#1a1a2a'),
    g('filter="url(#rim)"', [fig(m), path(helmOf(m), SIL)]),
    stroke(`M${r1(hx)} ${r1(hy)}Q120 60 180 70`, 4, '#fff4d0', 'opacity=".8" filter="url(#glow)"'), zap(bolt(hx, hy, 180, 66, 75031, 8, 4), 1, '#6ab0ff', '#e0f0ff'), stroke(`M${r1(hx)} ${r1(hy + 2)}Q120 80 180 74`, 2, 'url(#fire)'),
    pool('h', 180, 70, 16, '#ffffff', 0.9), rays(180, 70, 4, 16, 10, '#fff4d0', 1, 0.8),
    specks(R, 30, 0, 0, 200, 120, '#f0f0ff', 0.3, 1),
  ]);
}

/** WUR instant 5: a sky fortress firing a great cannon-beam of white light down onto a horde. */
export function iwur5() {
  const R = rng(75005);
  const fort = 'M40 30H120V44L104 60H56L40 44ZM50 30V14h8v16M76 30V4h8v26M102 30V16h8v14ZM100 44L126 50V56L100 52Z';
  return svg(defs('wur', '#f0f0ff'), [
    rect('url(#sky)'), path(cloud(80, 60, 50), '#c8c8e0', 'opacity=".6"'),
    path(fort, '#2a2a44', `stroke="${SIL}" stroke-width="1"`), path('M50 56l-4 8M110 56l4 8', 'none', 'stroke="#6ab0ff" stroke-width="2" filter="url(#glow)"'),
    beam(126, 53, 160, 126, 3, 24, '#fff4d0', 0.75), beam(126, 53, 160, 126, 1, 8, '#ffffff', 0.9),
    ground(126, '#1a1a2a'), troop(R, 110, 200, 126, 12, '#0a0a14'), pool('hit', 160, 122, 30, '#ffb04a', 0.8),
    path(flames(R, 8, 136, 186, 126, 6, 18, 3, 6), 'url(#fire)'),
    specks(R, 30, 0, 0, 200, 126, '#f0f0ff', 0.3, 1),
  ]);
}

/** WUR instant 6: a phoenix of lightning and white fire bursting up out of a stormy sea. */
export function iwur6() {
  const R = rng(75006);
  return svg([...defs('wur', '#f0f0ff'), lin('pf', [[0, '#ffffff'], [0.5, '#8ac8ff'], [1, '#ff8a3a']], 0, 1)], [
    rect('url(#sky)'), ground(112, '#0e1a3a'), wave(10, 80, 112, 20, '#2a4a7a'), wave(120, 200, 112, 22, '#2a4a7a'),
    `<g transform="translate(100 60)">${solid(spreadWing(0, 0, 60, 36, -1) + spreadWing(4, 0, 60, 36, 1) + smooth([[-6, 8], [0, -6], [8, -8], [12, 0], [6, 14], [-2, 16]]) + 'M6 -8L12 -14L16 -10Z' + taper([[0, 14, 6], [-4, 36, 10], [0, 52, 2]]), 'url(#pf)')}</g>`,
    zap(bolt(60, 40, 40, 90, 75061, 4, 4), 1), zap(bolt(140, 40, 160, 90, 75062, 4, 4), 1),
    pool('p', 100, 70, 40, '#ffffff', 0.5), specks(R, 40, 40, 20, 160, 112, '#ffffff', 0.3, 1.2),
  ]);
}

/** WUR instant 7: a storm angel with wings of lightning smiting an army with a spear of light. */
export function iwur7() {
  const R = rng(75007);
  const a = biped({ x: 70, ground: 96, h: 66, build: 1.0, robe: 1, armL: [-0.4, 1.0, -0.6, 2.0], armR: [1.0, -0.8, 2.0, -0.4] });
  const [hx, hy] = a.hands.R;
  return svg(defs('wur', '#f0f0ff'), [
    rect('url(#sky)'), path(cloud(60, 10, 60) + cloud(150, 14, 50), '#2a2a44'),
    ...[-1, 1].map((d) => [0, 1, 2, 3].map((i) => zap(bolt(70 + d * 6, a.shoulderY + 4, 70 + d * (40 + i * 6), a.shoulderY - 30 + i * 14, 75070 + i + (d + 1) * 5, 4, 3), 1)).join('')).join(''),
    g('filter="url(#rim)"', [fig(a), path(hoodOf(a), SIL)]),
    beam(hx, hy, 160, 126, 1, 6, '#fff4d0', 0.9), pool('hit', 160, 122, 30, '#ffb04a', 0.8),
    ground(126, '#1a1a2a'), troop(R, 110, 200, 126, 12, '#0a0a14'), path(flames(R, 8, 130, 190, 126, 6, 16, 3, 6), 'url(#fire)'),
    specks(R, 30, 0, 0, 200, 126, '#f0f0ff', 0.3, 1),
  ]);
}

/** WUR instant 8+: a meteor shower streaking down into a stormy sea, lightning and white light flashing on every impact. */
export function iwur8() {
  const R = rng(75008);
  const hits = [[30, 108], [76, 112], [120, 106], [166, 110]];
  return svg(defs('wur', '#f0f0ff'), [
    rect('url(#sky)'), path(cloud(40, 10, 50) + cloud(150, 6, 60), '#1a1a2a'), ground(110, '#0e1a3a'),
    ...hits.map(([x, y], i) => beam(x - 40, y - 100, x, y - 12, 1, 6, 'url(#fire)', 0.75) + fireball(x, y - 12, 6) + `<path d="M${x - 10} ${y}Q${x} ${y - 24} ${x + 10} ${y}Z" fill="#e8f8ff" opacity=".8"/>` + zap(bolt(x, y - 50, x + 4, y - 14, 75081 + i, 4, 4), 0.9)).join(''),
    wave(0, 60, 112, 12, '#2a4a7a'), wave(100, 160, 112, 14, '#2a4a7a'),
    specks(R, 50, 0, 20, 200, 110, '#ffffff', 0.3, 1.2),
  ]);
}

/* ------------------------------------------------------------------ five colors */

/** WUBRG instant 5: a prism shattering in a mage's hands, beams of all five colors of mana bursting out. */
export function iwubrg5() {
  const R = rng(76005);
  const m = biped({ x: 100, ground: 128, h: 70, build: 1.0, robe: 1, armL: [0.6, -0.4, 1.0, -1.2], armR: [0.6, -0.4, 1.0, -1.2] });
  const cx = 100, cy = m.hands.L[1] - 8;
  return svg(defs('all'), [
    rect('url(#sky)'), ground(128, '#1a1420'),
    ...Object.values(MANA).map((c, i) => { const a = -Math.PI / 2 + (i - 2) * 0.55; return beam(cx, cy, cx + Math.cos(a) * 120, cy + Math.sin(a) * 120, 1, 10, c, 0.7); }).join(''),
    g('filter="url(#rim)"', [fig(m), path(hoodOf(m), SIL)]),
    path(`M${cx} ${cy - 10}L${cx + 7} ${cy}L${cx} ${cy + 10}L${cx - 7} ${cy}Z`, '#ffffff', 'filter="url(#glow)"'), path(`M${cx} ${cy - 10}L${cx + 7} ${cy}L${cx} ${cy + 10}L${cx - 7} ${cy}Z`, '#e8e8ff', `stroke="${SIL}" stroke-width=".6"`),
    stroke(`M${cx - 4} ${cy - 4}l8 8M${cx + 3} ${cy - 6}l-4 10`, 0.6, SIL),
    ...Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return path(`M${r1(cx + Math.cos(a) * 16)} ${r1(cy + Math.sin(a) * 16)}l2 -3 1 4Z`, '#e8e8ff'); }).join(''),
    specks(R, 40, 0, 0, 200, 126, '#ffffff', 0.3, 1),
  ]);
}

/** WUBRG instant 7: five elemental spirits rushing together into a world-shaking burst: a winged white angel, a cresting blue wave, a black hooded shade, a red flame, a green stag. */
export function iwubrg7() {
  const R = rng(76007);
  const angel = `<g transform="translate(40 40)">${path(spreadWing(-2, -6, 20, 12, -1, 5) + spreadWing(2, -6, 20, 12, 1, 5) + smooth([[-5, 14], [-3, -4], [0, -8], [3, -4], [5, 14]]) + 'M0 -12a3 3 0 1 0 .01 0Z', MANA.w)}</g>`;
  const waveS = `<g transform="translate(160 40)">${path('M-16 14C-14 0 -6 -10 6 -12C14 -12 18 -6 14 0C10 -4 4 -2 6 4C2 4 0 10 2 14Z', MANA.u)}${stroke('M-10 6q6 -6 14 -4', 1, '#ffffff')}</g>`;
  const shade = `<g transform="translate(40 112)">${path('M-10 14C-10 0 -6 -12 0 -14C6 -12 10 0 10 14L6 10L2 14L-2 10L-6 14Z', '#1a0a24', 'stroke="#d8a8ff" stroke-width="1.2"')}${eye(-2, -6, 0.8, '#d8a8ff')}${eye(2, -6, 0.8, '#d8a8ff', -1)}</g>`;
  const flame = `<g transform="translate(160 112)">${path('M0 14C-12 10 -12 -2 -4 -10C-4 -2 0 -2 0 -6C2 -14 8 -16 6 -24C14 -14 14 2 6 14Z', 'url(#fire)')}</g>`;
  const stagS = `<g transform="translate(100 24) scale(.5)">${solid(smooth([[-20, 0], [-18, -12], [-4, -14], [10, -12], [16, -4], [10, 4], [-12, 4]]) + taper([[10, -10, 7], [18, -22, 5], [22, -28, 4]]) + 'M20 -32L30 -30L34 -26L26 -24L20 -26Z' + taper([[10, 2, 3.4], [14, 14, 2.4]]) + taper([[4, 2, 3.4], [6, 14, 2.4]]) + taper([[-14, 0, 4], [-16, 14, 2.6]]) + taper([[-8, 2, 4], [-10, 14, 2.6]]), MANA.g)}${stroke('M22 -32C18 -44 10 -48 4 -50M24 -32C28 -44 36 -50 42 -50', 2.4, MANA.g)}</g>`;
  const pts = [[40, 40, MANA.w], [160, 40, MANA.u], [40, 112, MANA.b], [160, 112, MANA.r], [100, 24, MANA.g]];
  return svg(defs('all'), [
    rect('url(#sky)'), ground(128, '#1a1420'),
    ...pts.map(([x, y, c]) => beam(x, y, 100, 80, 6, 1, c, 0.5)).join(''),
    `<g filter="url(#glow)" opacity=".6">${angel}${waveS}${flame}${stagS}</g>`, angel, waveS, shade, flame, stagS,
    `<circle cx="100" cy="80" r="24" fill="#ffffff" opacity=".6" filter="url(#glow)"/>`, circ(100, 80, 10, '#ffffff'),
    ...[0, 1, 2].map((k) => `<circle cx="100" cy="80" r="${34 + k * 22}" fill="none" stroke="#ffffff" stroke-width="${1.6 - k * 0.4}" opacity="${0.6 - k * 0.15}"/>`).join(''),
    troop(R, 0, 24, 128, 10, '#0a0a14'), troop(R, 176, 200, 128, 10, '#0a0a14'),
    specks(R, 50, 0, 0, 200, 126, '#ffffff', 0.3, 1.2),
  ]);
}
