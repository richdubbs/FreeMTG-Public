// Instants, part 2: red, green and colorless, one scene per cost (0-8). Bigger costs show bigger effects.
import { svg, lin, blur, rect, path, g, circ, ridge, peaks, pine, oak, specks, smooth, rimFilter, rng, between, r1, shadow, eye, moon, grip, sparkle, solid, flame, grass } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { cloud } from './pairs1.mjs';
import { blade, horns, fireGrad, flames, membraneWing } from './pairs2.mjs';
import { SIL, pool, fig, stroke, hoodOf, helmOf, bolt, zap, beam, glyph, vortex, tendrils, rays, sparkles, troop } from './spellkit.mjs';

const skyR = () => lin('sky', [[0, '#14060a'], [0.55, '#5a1a14'], [1, '#e86a2a']]);
const skyG = () => lin('sky', [[0, '#0e2a1a'], [0.55, '#4a7a3a'], [1, '#d8e0a0']]);
const skyC = () => lin('sky', [[0, '#12141a'], [0.55, '#3a3e4a'], [1, '#a8a8b0']]);
const defsR = () => [skyR(), fireGrad(), rimFilter('rim', '#ffc890', 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4)];
const defsG = () => [skyG(), rimFilter('rim', '#f0ffd0', 0, -1), blur('soft', 1.4), blur('glow', 2.4)];
const defsC = () => [skyC(), rimFilter('rim', '#e8eef8', 0, -1), blur('soft', 1.4), blur('glow', 2.4), lin('steel', [[0, '#ffffff'], [1, '#8a98b0']])];
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
const fireball = (x, y, r) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r * 1.8)}" fill="#ff8a2a" opacity=".35" filter="url(#glow)"/><circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="url(#fire)"/><circle cx="${r1(x - r * 0.2)}" cy="${r1(y - r * 0.2)}" r="${r1(r * 0.45)}" fill="#fff6c4"/>`;
const trail = (x0, y0, x1, y1, w) => beam(x0, y0, x1, y1, 0.5, w, 'url(#fire)', 0.75);

const wolf = (x, y, s, flip = 1) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">${solid(smooth([[-30, 0], [-24, -8], [-6, -10], [8, -8], [14, -2], [8, 6], [-10, 6], [-26, 4]]) + taper([[8, -6, 9], [18, -12, 6]]) + 'M14 -16L22 -18L30 -14L36 -12L30 -8L36 -6L26 -4L16 -8ZM16 -16l2 -7 4 6Z' + taper([[8, 0, 5], [18, 6, 3.4], [28, 4, 2.4]]) + taper([[4, 2, 5], [14, 10, 3.4], [24, 10, 2.4]]) + taper([[-24, 0, 7], [-30, 8, 4], [-40, 10, 2.6]]) + taper([[-20, 2, 6], [-28, 10, 3.6], [-38, 14, 2.4]]) + smooth([[-28, -4], [-40, -10], [-54, -6], [-44, -1], [-30, 2]]), SIL)}</g>`;
const charger = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${solid(smooth([[-24, 8], [-26, -6], [-14, -18], [0, -22], [14, -16], [22, -6], [20, 8], [0, 12], [-18, 12]]) + 'M16 -8L30 -2L36 6L28 10L18 6ZM28 -2l6 -10 0 10ZM20 -6l2 -8 4 6Z' + taper([[14, 6, 7], [20, 14, 5], [26, 20, 4]]) + taper([[6, 8, 7], [4, 16, 5], [2, 22, 4]]) + taper([[-16, 6, 8], [-24, 14, 6], [-30, 20, 4.4]]) + taper([[-10, 8, 8], [-10, 16, 6], [-8, 22, 4.4]]) + taper([[-24, -2, 2.4], [-30, -4, 1.4]]) + 'M23 18h6v4h-6ZM-1 20h6v4h-6ZM-34 18h6v4h-6ZM-11 20h6v4h-6Z', SIL)}<path d="M31 8q8 -2 8 -10q2 8 -6 12Z" fill="#f0e8d0"/></g>`;
const gearD = (x, y, r, n = 10) => { let d = ''; for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2, rr = i % 2 ? r : r * 1.28; d += `${i ? 'L' : 'M'}${r1(x + Math.cos(a) * rr)} ${r1(y + Math.sin(a) * rr)}`; } return d + `ZM${r1(x + r * 0.35)} ${r1(y)}a${r1(r * 0.35)} ${r1(r * 0.35)} 0 1 0 ${r1(-r * 0.7)} 0a${r1(r * 0.35)} ${r1(r * 0.35)} 0 1 0 ${r1(r * 0.7)} 0Z`; };
const goblin = (x, ground, h) => { const b = biped({ x, ground, h, build: 0.8, stance: 1.0, armL: [-0.4, 1.0, -0.6, 2.0], armR: [1.2, 0.2, 2.4, 0.0] }); const u = b.unit, hx = b.head[0], hy = b.head[1] + u * 0.2; return { b, head: `<ellipse cx="${r1(hx + u * 0.15)}" cy="${r1(hy)}" rx="${r1(u * 0.8)}" ry="${r1(u * 0.72)}"/>`, ears: [-1, 1].map((s) => `M${r1(hx + s * u * 0.6)} ${r1(hy - u * 0.1)}L${r1(hx + s * u * 2.2)} ${r1(hy - u * 0.7)}L${r1(hx + s * u * 0.7)} ${r1(hy + u * 0.35)}Z`).join('') + `M${r1(hx + u * 0.8)} ${r1(hy)}l${r1(u * 0.6)} ${r1(u * 0.3)}l${r1(-u * 0.6)} ${r1(u * 0.2)}Z`, eye: [hx + u * 0.4, hy - u * 0.1] }; };
const noHead = (b) => `<g fill="${SIL}">${b.far}${b.near.replace(/<path d="[^"]*" transform="translate[^"]*"\/>$/, '')}</g>`;
const knightSide = (x, ground, h) => biped({ x, ground, h, build: 1.15, stance: 1.3, armL: [-0.5, 1.0, -0.7, 1.9], armR: [0.9, 0.2, 1.8, -0.2] });

const flung = (x, y, deg, s = 1) => { const b = biped({ x: 0, ground: 0, h: 24, build: 1, stance: 1.6, armL: [-1.2, -0.6, -2.0, -1.4], armR: [1.2, -0.6, 2.0, -1.4] }); return `<g transform="translate(${x} ${y}) rotate(${deg}) scale(${s})">${fig(b)}${stroke(`M${r1(b.hands.R[0])} ${r1(b.hands.R[1] + 8)}l6 -18`, 0.8)}</g>`; };
const claw = (x, y, deg, len = 5) => [-2, -1, 0, 1, 2].map((k) => { const a = ((deg + k * 22) * Math.PI) / 180; return `M${r1(x)} ${r1(y)}l${r1(Math.cos(a) * len)} ${r1(Math.sin(a) * len)}`; }).join('');

/* ------------------------------------------------------------------ red */

/** R instant 0: an armored fist clenching a steel striker, scraping it down a jagged flint, a long arc of sparks flying. */
export function ir0() {
  const R = rng(53000);
  const arm = taper([[10, 140, 14], [40, 118, 12], [64, 104, 11]]);
  const plates = 'M30 124l8 -10M42 116l8 -9M52 110l6 -7';
  const fist = smooth([[60, 96], [70, 90], [84, 92], [90, 100], [86, 112], [72, 116], [62, 110]]);
  const fingers = [0, 1, 2, 3].map((i) => `M${r1(78 + i * 0.8)} ${r1(93 + i * 5)}q8 -1 9 4q-1 3 -6 2Z`).join('');
  const thumb = taper([[70, 94, 4], [80, 86, 3], [88, 88, 2.2]]);
  const flint = 'M104 94L112 80L124 84L130 78L136 92L132 104L118 110L106 106Z';
  return svg(defsR(), [
    rect('url(#sky)'), ground(124, '#1a0a06'),
    path(flint, '#4a3a34', `stroke="${SIL}" stroke-width="1"`), path('M112 80L116 94L106 106M124 84L118 98L132 104M116 94L118 98', 'none', 'stroke="#2a1e1a" stroke-width=".8"'),
    g('filter="url(#rim)"', [solid(arm + fist + fingers + thumb, SIL), stroke('M84 100L104 92', 3.4, '#c8c8d0'), stroke(plates, 0.7, '#5a2a1a')]),
    stroke('M60 96l4 18M70 90l2 24', 0.6, '#5a2a1a'),
    pool('s', 104, 92, 24, '#ffc04a', 0.95), path(sparkle(104, 92, 8), '#fff6c4'),
    ...Array.from({ length: 12 }, (_, i) => { const a = -1.5 + i * 0.15, l = 22 + (i % 3) * 16; return stroke(`M104 92q${r1(Math.cos(a) * l * 0.6)} ${r1(Math.sin(a) * l * 0.6 - 6)} ${r1(Math.cos(a) * l)} ${r1(Math.sin(a) * l + 10)}`, 0.9, '#ffc04a', 'opacity=".9"'); }).join(''),
    specks(R, 20, 80, 40, 190, 118, '#ffb050', 0.3, 1),
  ]);
}

/** R instant 1: a hunched big-eared goblin loosing forked lightning from its splayed fingers into a scorched target. */
export function ir1() {
  const R = rng(53001);
  const G = goblin(54, 126, 46), [rx, ry] = G.b.hands.R;
  const fingers = [-1, 0, 1].map((k) => `M${r1(rx)} ${r1(ry)}l${r1(4)} ${r1(k * 2.4)}`).join('');
  return svg(defsR(), [
    rect('url(#sky)'), ground(126, '#1a0a06'),
    path('M150 126V96h20v30ZM146 96h28v-4h-28Z', '#2a1414'), pool('hit', 160, 104, 22, '#bfe8ff', 0.6),
    g('filter="url(#rim)"', [noHead(G.b), `<g fill="${SIL}">${G.head}</g>`, path(G.ears, SIL), stroke(fingers, 1.2)]),
    ...[-1, 0, 1].map((k, i) => zap(bolt(rx + 4, ry + k * 2.4, 158, 102 + k * 6, 53011 + i, 7, 6), 1.2 - Math.abs(k) * 0.3)).join(''),
    zap(bolt(120, 98, 140, 120, 53015, 4, 4), 0.6), pool('h', rx + 2, ry, 10, '#bfe8ff', 0.9),
    eye(G.eye[0], G.eye[1], 1, '#ffe04a'),
    specks(R, 20, 0, 0, 200, 120, '#ffb050', 0.3, 1),
  ]);
}

/** R instant 2: an armored knight crouched side-on behind a tall pointed kite shield, a fireball bursting against its face. */
export function ir2() {
  const R = rng(53002);
  const k = biped({ x: 132, ground: 126, h: 62, build: 1.2, stance: 1.7, armL: [0.7, 0.5, 1.2, 0.3], armR: [0.6, 1.0, 0.0, 1.4] });
  const u = k.unit, [hx, hy] = k.head, [lx, ly] = k.hands.L, sx = lx - 6, sy = ly - 4;
  const shield = `M${r1(sx - 11)} ${r1(sy - 22)}Q${r1(sx)} ${r1(sy - 26)} ${r1(sx + 11)} ${r1(sy - 22)}L${r1(sx + 10)} ${r1(sy + 6)}Q${r1(sx + 6)} ${r1(sy + 22)} ${r1(sx)} ${r1(sy + 34)}Q${r1(sx - 6)} ${r1(sy + 22)} ${r1(sx - 10)} ${r1(sy + 6)}Z`;
  const pauldrons = [-1, 1].map((s) => `<ellipse cx="${r1(hx + s * u * 0.95)}" cy="${r1(k.shoulderY + u * 0.15)}" rx="${r1(u * 0.55)}" ry="${r1(u * 0.38)}"/>`).join('');
  return svg(defsR(), [
    rect('url(#sky)'), ground(126, '#1a0a06'),
    g('filter="url(#rim)"', [fig(k), `<g fill="${SIL}">${pauldrons}</g>`, path(helmOf(k) + `M${r1(hx)} ${r1(hy - u * 0.9)}c4 -6 12 -6 16 0c-5 -2 -10 -1 -14 3Z`, SIL), path(shield, '#3a1a14', `stroke="${SIL}" stroke-width="1.4"`)]),
    stroke(`M${r1(hx - u * 0.6)} ${r1(hy)}h${r1(u * 0.7)}`, 0.8, '#ffc890'),
    path(`M${r1(sx)} ${r1(sy - 20)}V${r1(sy + 28)}M${r1(sx - 9)} ${r1(sy - 8)}H${r1(sx + 9)}`, 'none', 'stroke="#c8a060" stroke-width="1.4"'),
    trail(4, 34, sx - 16, sy - 4, 12), fireball(sx - 16, sy - 4, 11), rays(sx - 14, sy - 4, 8, 26, 14, '#ffd08a', 1.2, 0.85),
    path(flames(R, 6, sx - 20, sx - 10, sy + 26, 6, 14, 3, 5), 'url(#fire)'),
    specks(R, 30, 0, 20, 200, 126, '#ffb050', 0.3, 1),
  ]);
}

/** R instant 3: a berserker roaring as flames wreathe his raised axe. */
export function ir3() {
  const R = rng(53003);
  const b = biped({ x: 96, ground: 128, h: 74, build: 1.35, stance: 1.3, armL: [-0.6, 1.0, -1.0, 1.8], armR: [0.8, -1.0, 0.6, -2.4] });
  const [rx, ry] = b.hands.R, u = b.unit;
  const axe = `M${r1(rx)} ${r1(ry - 18)}c12 -4 16 8 10 16c-2 -4 -6 -6 -10 -6Z`;
  return svg(defsR(), [
    rect('url(#sky)'), pool('l', rx, ry - 16, 50, '#ff8a2a', 0.6), ground(128, '#1a0a06'),
    g('filter="url(#rim)"', [fig(b), path(horns(b, 0.8), SIL), stroke(`M${r1(rx)} ${r1(ry + 16)}V${r1(ry - 20)}`, 2.4), path(axe, SIL), grip(rx, ry, -90, u * 0.55, SIL, '#000')]),
    path(flames(R, 6, rx - 4, rx + 16, ry - 14, 10, 24, 5, 8), 'url(#fire)'), path(flames(R, 4, rx - 4, rx + 4, ry + 4, 6, 14, 4, 6), 'url(#fire)', 'opacity=".8"'),
    specks(R, 30, 0, 20, 200, 126, '#ffb050', 0.3, 1),
  ]);
}

/** R instant 4: lightning splitting a stone watchtower in two, the halves leaning apart, blocks falling. */
export function ir4() {
  const R = rng(53004);
  const halfL = 'M86 128V68H90V60H96V68H100V60L102 60L98 80L104 96L100 128Z';
  const halfR = 'M104 128L108 96L102 80L106 60H110V68H114V60H120V68H124V128Z';
  return svg([...defsR(), lin('stone', [[0, '#8a6a5a'], [1, '#4a2a24']])], [
    rect('url(#sky)'), path(cloud(80, 14, 50) + cloud(160, 10, 40), '#2a0e0e'), ground(128, '#1a0a06'),
    `<g transform="rotate(-7 92 128)">${path(halfL, 'url(#stone)', `stroke="${SIL}" stroke-width="1"`)}${path('M90 76h6v8h-6Z', SIL)}</g>`,
    `<g transform="rotate(7 112 128)">${path(halfR, 'url(#stone)', `stroke="${SIL}" stroke-width="1"`)}${path('M112 76h6v8h-6Z', SIL)}</g>`,
    path('M98 80L104 96L100 128', 'none', 'stroke="#ffd08a" stroke-width="2.4" filter="url(#glow)"'),
    zap(bolt(102, 6, 102, 80, 53041, 7, 6), 2.4, '#ffd08a', '#fffbe8'),
    ...[[80, 66], [126, 60], [76, 88], [132, 84]].map(([x, y], i) => path(`M${x} ${y}h6v5h-6Z`, '#6a4a3a', `transform="rotate(${i * 20} ${x} ${y})" stroke="${SIL}" stroke-width=".6"`)).join(''),
    specks(R, 30, 0, 20, 200, 126, '#ffb050', 0.3, 1),
  ]);
}

/** R instant 5: a volley of fireballs bursting against crenellated castle walls, defenders on the battlements. */
export function ir5() {
  const R = rng(53005);
  const wall = 'M0 128V88H8V80H16V88H24V80H32V88H40V80H48V88H56V80H64V88H72V128ZM120 128V84H128V76H136V84H144V76H152V84H160V76H168V84H176V76H184V84H192V76H200V128Z';
  const gate = 'M140 128V108a12 12 0 0 1 24 0V128Z';
  return svg(defsR(), [
    rect('url(#sky)'), ground(128, '#1a0a06'),
    path(wall, '#2a1414'), path(gate, '#140808'), path('M20 100v6M44 100v6M140 96v6M180 96v6', 'none', 'stroke="#140808" stroke-width="2"'),
    troop(R, 4, 66, 80, 6, '#2a1414'), troop(R, 124, 196, 76, 6, '#2a1414'),
    ...[[30, 82, 9], [160, 78, 10]].map(([x, y, r]) => pool(`b${x}`, x, y, r * 2.6, '#ffc04a', 0.9) + rays(x, y, r, r * 2.4, 12, '#ffd08a', 1.2, 0.8)).join(''),
    ...[[96, 50, 8], [70, 30, 6], [130, 26, 6]].map(([x, y, r]) => trail(x + 50, y - 50, x, y, r) + fireball(x, y, r)).join(''),
    path(flames(R, 8, 0, 70, 82, 8, 20, 5, 9) + flames(R, 8, 120, 200, 78, 8, 20, 5, 9), 'url(#fire)'),
    specks(R, 30, 0, 20, 200, 126, '#ffb050', 0.3, 1),
  ]);
}

/** R instant 6: a dragon's breath of fire washing over a fleeing army. */
export function ir6() {
  const R = rng(53006);
  return svg(defsR(), [
    rect('url(#sky)'), ground(126, '#1a0a06'), troop(R, 70, 200, 126, 12, '#2a1414'),
    path('M28 40C60 52 96 80 140 100C170 112 196 112 206 110V130C160 132 100 126 60 110C30 98 10 78 -6 70Z', 'url(#fire)', 'opacity=".9"'), path('M-6 48C40 60 80 84 130 102', 'none', 'stroke="#fff6c4" stroke-width="3" opacity=".7"'),
    g('filter="url(#rim)"', [path('M-6 14L14 22L30 32L22 38L32 44L12 48L-6 50Z', SIL), path('M4 18l-6 -12 12 8Z', SIL)]), eye(10, 28, 1.2, '#ffe04a'),
    specks(R, 40, 0, 20, 200, 126, '#ffb050', 0.3, 1.2),
  ]);
}

/** R instant 7: an erupting volcano hurling lava bombs over a burning town. */
export function ir7() {
  const R = rng(53007);
  let town = '';
  for (let i = 0; i < 10; i++) { const x = 4 + i * 20, h = between(R, 8, 14); town += `M${r1(x)} 132V${r1(132 - h)}l7 -7 7 7V132Z`; }
  return svg(defsR(), [
    rect('url(#sky)'), pool('v', 100, 50, 90, '#ff6a1a', 0.6),
    path('M40 132L90 50H110L160 132Z', '#2a1008'), path(flames(R, 8, 88, 112, 52, 20, 44, 8, 14), 'url(#fire)'), path('M94 54l-14 76M106 54l18 76', 'none', 'stroke="#ff8a2a" stroke-width="2.4"'),
    ...[[40, 30], [160, 24], [70, 14], [140, 50], [30, 70]].map(([x, y]) => fireball(x, y, 5) + trail(100, 50, x, y, 3)).join(''),
    ground(132, '#1a0a06'), path(town, '#2a1414'), path(flames(R, 12, 0, 200, 126, 6, 14, 4, 7), 'url(#fire)'),
    specks(R, 40, 0, 0, 200, 132, '#ffb050', 0.3, 1.2),
  ]);
}

/** R instant 8+: a meteor storm splitting the sky over a burning plain. */
export function ir8() {
  const R = rng(53008);
  return svg(defsR(), [
    rect('url(#sky)'), pool('g', 100, 130, 120, '#ff6a1a', 0.6),
    ...[[30, 100, 9], [80, 76, 12], [130, 96, 10], [170, 60, 8], [56, 40, 6], [150, 20, 5], [110, 36, 7]].map(([x, y, r]) => trail(x + 60, y - 70, x, y, r * 0.9) + fireball(x, y, r)).join(''),
    ground(130, '#1a0a06'), troop(R, 0, 200, 130, 7, '#2a1414'), path(flames(R, 20, -4, 204, 128, 8, 22, 5, 9), 'url(#fire)'),
    specks(R, 50, 0, 0, 200, 130, '#ffb050', 0.3, 1.2),
  ]);
}

/* ------------------------------------------------------------------ green */

/** G instant 0: a single seed sprouting a glowing shoot. */
export function ig0() {
  const R = rng(54000);
  return svg(defsG(), [
    rect('url(#sky)'), ground(116, '#2a3a1a'), path('M96 116q4 -4 8 0Z', '#4a3a24'),
    stroke('M100 116C100 104 96 96 100 86', 1.6, '#7ac85a'), path('M100 92c-8 -4 -10 -10 -6 -12c4 2 6 6 6 12ZM100 88c8 -4 10 -10 6 -12c-4 2 -6 6 -6 12Z', '#9ae87a'), pool('s', 100, 88, 20, '#c8ff8a', 0.7),
    sparkles(R, 6, 80, 70, 120, 110, '#f0ffd0', 2),
  ]);
}

/** G instant 1: an elf archer suddenly grown huge with green might. */
export function ig1() {
  const R = rng(54001);
  const b = biped({ x: 100, ground: 128, h: 80, build: 1.35, stance: 1.2, armL: [-0.8, -0.4, -1.2, -1.6], armR: [0.8, -0.4, 1.2, -1.6] });
  const [hx, hy] = b.head, u = b.unit;
  const ears = [-1, 1].map((s) => `M${r1(hx + s * u * 0.4)} ${r1(hy)}l${r1(s * 7)} -6l${r1(-s * 4)} 7Z`).join('');
  return svg(defsG(), [
    rect('url(#sky)'), ground(128, '#2a3a1a'), pool('m', 100, 80, 60, '#8aff6a', 0.5),
    `<g transform="translate(100 128) scale(1.3) translate(-100 -128)" opacity=".25" fill="#8aff6a">${b.far}${b.near}</g>`,
    g('filter="url(#rim)"', [fig(b), path(ears, SIL)]), rays(100, 80, 40, 70, 16, '#c8ff8a', 1, 0.5),
    sparkles(R, 12, 40, 30, 160, 120, '#f0ffd0', 2.4),
  ]);
}

/** G instant 2: thick roots erupting to coil around a horned raider's legs and axe arm as he struggles. */
export function ig2() {
  const R = rng(54002);
  const k = biped({ x: 100, ground: 128, h: 74, build: 1.2, stance: 1.2, armL: [-0.8, -0.2, -1.4, -0.8], armR: [0.9, -0.8, 1.2, -2.0] });
  const u = k.unit, [rx, ry] = k.hands.R;
  const coil = (cx, cy, w) => `M${r1(cx - w)} ${r1(cy)}q${r1(w)} 6 ${r1(w * 2)} 0`;
  const coils = [[k.head[0] - u * 0.6, k.ground - u * 1.5, u * 0.9], [k.head[0] + u * 0.9, k.ground - u * 1.2, u * 0.9], [k.head[0], k.hipY + u * 0.3, u * 1.3], [k.elbows.R[0], k.elbows.R[1] + 2, u * 0.6]];
  return svg(defsG(), [
    rect('url(#sky)'), g('', [pine(20, 128, 50, '#1e3a1e'), pine(180, 128, 56, '#1e3a1e')]), ground(128, '#2a3a1a'),
    g('filter="url(#rim)"', [fig(k), path(helmOf(k) + horns(k, 0.8), SIL), stroke(`M${r1(rx)} ${r1(ry + 10)}V${r1(ry - 16)}`, 2.2), path(`M${r1(rx)} ${r1(ry - 16)}c10 -4 12 6 8 12c-2 -3 -5 -4 -8 -4Z`, SIL)]),
    ...coils.map(([x, y, w]) => stroke(coil(x, y, w), 5, '#3a2a14') + stroke(coil(x, y, w), 0.8, '#c8e880')).join(''),
    path(tendrils(100, 130, 5, 40, 54021, 5), '#3a2a14', 'stroke="#c8e880" stroke-width=".7"'),
    path('M70 128l-8 -6 10 1ZM132 128l8 -6 -10 1ZM90 128l-4 -8 6 4Z', '#3a2a14'),
    sparkles(R, 8, 60, 60, 140, 120, '#f0ffd0', 2),
  ]);
}

/** G instant 3: a wolf pack leaping out of the treeline, jaws open, tails streaming. */
export function ig3() {
  const R = rng(54003);
  return svg(defsG(), [
    rect('url(#sky)'), moon(160, 24, 10, '#f0ffe0', 2), g('', Array.from({ length: 9 }, (_, i) => pine(i * 24 + between(R, -4, 4), 128, between(R, 40, 70), '#1e3a1e'))), ground(128, '#2a3a1a'),
    `<g filter="url(#rim)">${wolf(70, 92, 1.1)}${wolf(130, 70, 1.25)}${wolf(150, 112, 0.95)}</g>`,
    ...[[70, 92, 1.1], [130, 70, 1.25], [150, 112, 0.95]].map(([x, y, k]) => eye(x + 24 * k, y - 12 * k, 0.9, '#ffe04a')).join(''),
    specks(R, 16, 0, 0, 200, 120, '#f0ffd0', 0.3, 0.8),
  ]);
}

/** G instant 4: a dragon with spread membrane wings tangled in a giant web strung between two great trees. */
export function ig4() {
  const R = rng(54004);
  const cx = 100, cy = 64;
  let web = '';
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; web += `M${cx} ${cy}L${r1(cx + Math.cos(a) * 80)} ${r1(cy + Math.sin(a) * 64)}`; }
  for (let r = 10; r < 80; r += 10) { let d = ''; for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI * 2; d += `${i ? 'L' : 'M'}${r1(cx + Math.cos(a) * r)} ${r1(cy + Math.sin(a) * r * 0.8)}`; } web += d; }
  const body = taper([[70, 78, 6], [88, 68, 12], [106, 62, 11], [122, 50, 7], [130, 40, 5]]);
  const head = 'M126 40L134 32L146 34L156 40L144 42L152 46L138 48L128 46Z';
  const tail = taper([[72, 78, 6], [56, 90, 4], [44, 86, 2], [40, 76, 1]]);
  const WL = membraneWing(92, 64, 54, 34, -1), WR = membraneWing(102, 60, 54, 34, 1);
  return svg(defsG(), [
    rect('url(#sky)'), ground(128, '#2a3a1a'),
    path(taper([[14, 146, 18], [16, 60, 12], [10, 0, 10]]) + taper([[186, 146, 18], [184, 60, 12], [190, 0, 10]]), '#1e2a14'),
    path(web, 'none', 'stroke="#f0ffe0" stroke-width=".7" opacity=".8"'),
    g('filter="url(#rim)"', [path(WL.skin + WR.skin, SIL), path(tail + body + head, SIL), path('M132 34l-6 -10 10 6z', SIL)]),
    stroke(WL.bones + WR.bones, 0.6, '#c8e8a0', 'opacity=".6"'),
    stroke('M60 52l40 26M80 90l50 -40M110 30l-10 60M64 70l80 -10', 0.9, '#f0ffe0', 'opacity=".9"'),
    eye(140, 38, 1, '#ff6a3a'),
    specks(R, 16, 0, 0, 200, 120, '#f0ffd0', 0.3, 0.8),
  ]);
}

/** G instant 5: a stampede of tusked beasts pouring out of a jungle edge, a huge dust cloud billowing behind, shattered trees flying. */
export function ig5() {
  const R = rng(54005);
  const splinter = (x, y, a, l) => `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M0 -3L${l} -2L${l + 4} 0L${l} 1L${l + 3} 3L0 3Z" fill="#3a2a14" stroke="${SIL}" stroke-width=".6"/><path d="M${l * 0.4} -2l3 -6M${l * 0.7} 1l2 5" stroke="#3a2a14" stroke-width="1.4"/></g>`;
  const herd = [[20, 96, 0.55], [52, 92, 0.5], [84, 96, 0.55], [116, 90, 0.5], [146, 94, 0.55], [178, 92, 0.5], [36, 104, 0.65], [100, 104, 0.65], [164, 102, 0.65]];
  const leaders = [[50, 106, 1.0], [142, 108, 1.1]];
  return svg(defsG(), [
    rect('url(#sky)'), g('', Array.from({ length: 10 }, (_, i) => oak(R, i * 22, 92, between(R, 30, 44), '#1e3a1e'))), ground(124, '#3a4a24'),
    path(cloud(30, 70, 30) + cloud(90, 62, 36) + cloud(160, 68, 32) + cloud(60, 84, 26) + cloud(130, 82, 28), '#c8b880', 'opacity=".55" filter="url(#soft)"'),
    path(cloud(10, 96, 20) + cloud(80, 100, 18) + cloud(190, 98, 18), '#d8c890', 'opacity=".5"'),
    `<g opacity=".85">${herd.map(([x, y, s]) => charger(x, y, s)).join('')}</g>`,
    splinter(60, 30, -30, 22), splinter(116, 22, 20, 16), splinter(176, 40, -60, 14), splinter(28, 46, 50, 12),
    `<g filter="url(#rim)">${leaders.map(([x, y, s]) => charger(x, y, s)).join('')}</g>`,
    ...leaders.map(([x, y, s]) => `<path d="M${r1(x + 29 * s)} ${r1(y + 8 * s)}q${r1(12 * s)} -2 ${r1(12 * s)} ${r1(-14 * s)}q${r1(3 * s)} ${r1(12 * s)} ${r1(-9 * s)} ${r1(17 * s)}Z" fill="#f0e8d0"/>` + eye(x + 26 * s, y - 6 * s, 0.9, '#ffe04a')).join(''),
    path(Array.from({ length: 12 }, () => { const x = between(R, 20, 180), y = between(R, 124, 132); return `M${r1(x)} ${r1(y)}l2 -3 2 3Z`; }).join(''), '#5a4a30'),
    specks(R, 16, 0, 0, 200, 120, '#f0ffd0', 0.3, 0.8),
  ]);
}

/** G instant 6: solid trees of every size, sapling to giant, bursting up through cracked earth, clods of soil flying. */
export function ig6() {
  const R = rng(54006);
  const trees = [[30, 30], [62, 74], [92, 18], [120, 96], [152, 46], [180, 64]];
  const crack = (x, w) => `M${x - w} 128L${x - w * 0.4} 120L${x} 126L${x + w * 0.4} 118L${x + w} 128Z`;
  return svg(defsG(), [
    rect('url(#sky)'), g('', Array.from({ length: 8 }, (_, i) => pine(i * 28 + 10, 108, between(R, 24, 36), '#2a4a2a'))), ground(128, '#4a3a24'),
    ...trees.map(([x, h]) => path(crack(x, 8 + h * 0.14), '#1a1008') + path(`M${x - 6 - h * 0.12} 128l-6 -${r1(4 + h * 0.06)} 8 2ZM${x + 6 + h * 0.12} 128l6 -${r1(4 + h * 0.06)} -8 2Z`, '#5a4a30', `stroke="${SIL}" stroke-width=".5"`)).join(''),
    g('filter="url(#rim)"', trees.map(([x, h]) => pine(x, 128, h, '#1a3a1a'))),
    ...trees.map(([x, h]) => stroke(`M${x - 4} ${126 - h * 0.3}v${r1(-h * 0.25)}M${x + 4} ${126 - h * 0.4}v${r1(-h * 0.2)}`, 0.7, '#f0ffd0', 'opacity=".6"')).join(''),
    path(Array.from({ length: 22 }, () => { const x = between(R, 0, 200), y = between(R, 70, 122), s = between(R, 1.8, 3.6); return `M${r1(x)} ${r1(y)}l${r1(s)} ${r1(-s)}l${r1(s * 0.6)} ${r1(s)}l${r1(-s)} ${r1(s * 0.6)}Z`; }).join(''), '#5a4a30', `stroke="${SIL}" stroke-width=".4"`),
    sparkles(R, 14, 0, 30, 200, 128, '#f0ffd0', 2.2),
  ]);
}

/** G instant 7: a colossal hand of living wood bursting from the ground, fingers crushing a wheeled wooden siege tower. */
export function ig7() {
  const R = rng(54007);
  const arm = taper([[100, 150, 30], [100, 112, 26], [104, 84, 22]]);
  const fingers = [-1.5, -0.5, 0.5, 1.5].map((k) => taper([[104 + k * 9, 82, 8], [108 + k * 12, 60, 6], [116 + k * 7, 50, 4]])).join('') + taper([[92, 92, 8], [80, 80, 5], [86, 66, 3.4]]);
  const tower = `<g transform="translate(118 48) rotate(14) scale(1.6)"><path d="M-10 30L-8 -20H8L10 30Z" fill="#6a4a2a" stroke="${SIL}" stroke-width="1"/><path d="M-9 -10H9M-9 0H9M-9 10H9M-9 20H9M-4 -20V30M4 -20V30" stroke="${SIL}" stroke-width=".8"/><path d="M-10 -20L0 -28L10 -20Z" fill="#4a3a1e" stroke="${SIL}" stroke-width=".8"/><circle cx="-8" cy="32" r="4" fill="#3a2a14" stroke="${SIL}"/><circle cx="8" cy="32" r="4" fill="#3a2a14" stroke="${SIL}"/></g>`;
  return svg(defsG(), [
    rect('url(#sky)'), ground(132, '#2a3a1a'), troop(R, 0, 60, 132, 8, '#1e2a14'), troop(R, 150, 200, 132, 8, '#1e2a14'),
    path('M70 132l14 -8 8 8ZM112 132l10 -10 14 10Z', '#3a2a14'),
    tower,
    g('filter="url(#rim)"', [path(arm + fingers, '#2a3a1a')]), stroke('M96 140q4 -20 0 -40M106 130q-4 -20 2 -40M100 120l-6 -4M108 104l6 -6', 1, '#8ac85a', 'opacity=".8"'),
    path(Array.from({ length: 8 }, (_, i) => { const a = -2.4 + i * 0.4; return `M${r1(124 + Math.cos(a) * 10)} ${r1(54 + Math.sin(a) * 10)}l${r1(Math.cos(a) * 8)} ${r1(Math.sin(a) * 8)}`; }).join(''), 'none', 'stroke="#c8a060" stroke-width="1.4"'),
    sparkles(R, 10, 40, 20, 160, 130, '#f0ffd0', 2.2),
  ]);
}

/** G instant 8+: the land splitting open in a glowing rift, ground slabs tilting, a horned colossal beast rising from it. */
export function ig8() {
  const R = rng(54008);
  return svg(defsG(), [
    rect('url(#sky)'), ground(118, '#3a4a24'),
    path('M-6 118L60 120L76 146H124L140 120L206 118V146H-6Z', '#0a0e06'), pool('rift', 100, 136, 40, '#c8ff8a', 0.6),
    path('M40 118L76 112L80 128L44 126ZM160 118L124 112L120 128L156 126Z', '#4a5a30', `stroke="${SIL}" stroke-width=".8"`),
    g('', [`<g transform="rotate(-14 60 118)">${pine(60, 118, 60, '#1e3a1e')}</g>`, `<g transform="rotate(16 150 118)">${pine(150, 118, 54, '#1e3a1e')}</g>`]),
    g('filter="url(#rim)"', [path(taper([[100, 150, 40], [102, 100, 30], [108, 64, 20]]), SIL), path('M88 62L110 44L140 46L152 58L136 62L150 70L126 74L98 74Z', SIL), path('M98 52C88 36 76 32 66 38C78 38 86 46 92 58ZM116 46C120 28 132 20 142 24C132 28 126 36 124 48Z', SIL)]),
    eye(118, 56, 1.4, '#ffe04a'), path('M138 64l1 3 1 -3M144 66l1 3 1 -3', 'none', 'stroke="#f0ffd0" stroke-width=".6"'),
    troop(R, 0, 40, 118, 7, '#1e2a14'), troop(R, 170, 200, 118, 7, '#1e2a14'),
    path(Array.from({ length: 10 }, () => { const x = between(R, 70, 130), y = between(R, 80, 116); return `M${r1(x)} ${r1(y)}l3 -2 2 3 -3 2Z`; }).join(''), '#4a5a30'),
    sparkles(R, 14, 0, 20, 200, 118, '#f0ffd0', 2.2),
  ]);
}

/* ------------------------------------------------------------------ colorless */

/** C instant 0: an open brass locket on its chain, hinge at the middle, a coiled spring and gears sprung up inside. */
export function ic0() {
  const R = rng(55000);
  let spring = 'M80 88';
  for (let i = 0; i < 7; i++) spring += `L${i % 2 ? 76 : 88} ${r1(84 - i * 4)}`;
  return svg(defsC(), [
    rect('url(#sky)'), ground(124, '#2a2e36'),
    path('M120 50q-14 -30 -40 -30q-26 0 -50 20', 'none', 'stroke="#c8a060" stroke-width="1.6" stroke-dasharray="3 1.4"'),
    `<circle cx="120" cy="56" r="5" fill="none" stroke="#c8a060" stroke-width="2.4"/>`,
    `<circle cx="82" cy="90" r="24" fill="#c8a060" stroke="${SIL}" stroke-width="1.6"/><circle cx="82" cy="90" r="19" fill="#2a2216"/>`,
    `<circle cx="132" cy="90" r="24" fill="#d8b070" stroke="${SIL}" stroke-width="1.6"/><circle cx="132" cy="90" r="17" fill="none" stroke="#8a6a3a" stroke-width="1"/>`,
    path('M132 76l4 9 9 1 -7 6 2 9 -8 -5 -8 5 2 -9 -7 -6 9 -1Z', '#8a6a3a'),
    `<rect x="102" y="84" width="8" height="12" rx="2" fill="#8a6a3a" stroke="${SIL}"/>`, path('M102 88h8M102 92h8', 'none', `stroke="${SIL}" stroke-width=".6"`),
    path(gearD(76, 98, 5, 9), '#e8c070', `fill-rule="evenodd" stroke="${SIL}" stroke-width=".4"`), path(gearD(90, 96, 4, 8), '#e8c070', `fill-rule="evenodd" stroke="${SIL}" stroke-width=".4"`),
    stroke(spring, 1.4, '#e8e8f0'), pool('t', 82, 70, 22, '#fff4c0', 0.7), path(sparkle(82, 56, 6), '#ffffff'),
    specks(R, 16, 0, 0, 200, 110, '#e8eef8', 0.3, 0.8),
  ]);
}

/** C instant 1: a short clockwork dagger with a big gear and winding key in its hilt, spinning end over end into a target post. */
export function ic1() {
  const R = rng(55001);
  const dag = `<g transform="translate(104 70) rotate(-20) scale(1.7)"><path d="${blade(0, 0, 0, 16, 5)}" fill="url(#steel)" stroke="${SIL}" stroke-width=".6"/><path d="M-2 -7h3v14h-3Z" fill="#8a6a3a" stroke="${SIL}" stroke-width=".5"/><path d="M-14 -2h12v4h-12Z" fill="#8a6a3a" stroke="${SIL}" stroke-width=".5"/>${path(gearD(-8, 0, 4.4, 9), '#e8c070', `fill-rule="evenodd" stroke="${SIL}" stroke-width=".4"`)}<path d="M-14 0h-5" stroke="#e8c070" stroke-width="1.6"/><path d="M-19 -5a3 3 0 1 0 0 4.4M-19 5a3 3 0 1 1 0 -4.4" fill="none" stroke="#e8c070" stroke-width="1.4"/></g>`;
  return svg(defsC(), [
    rect('url(#sky)'), ground(124, '#2a2e36'),
    path('M164 124V58h12v66ZM158 68h24v6h-24Z', '#3a3020'), `<circle cx="170" cy="86" r="12" fill="#d8c8a8" stroke="${SIL}"/><circle cx="170" cy="86" r="8" fill="#a83a2a"/><circle cx="170" cy="86" r="4" fill="#d8c8a8"/><circle cx="170" cy="86" r="1.6" fill="#a83a2a"/>`,
    dag,
    ...[0, 1, 2].map((k) => `<path d="M${r1(70 + k * 6)} ${r1(48 - k * 2)}a34 34 0 0 1 ${r1(14 + k * 4)} ${r1(50 - k * 6)}" fill="none" stroke="#e8eef8" stroke-width="1" opacity="${0.3 + k * 0.2}"/>`).join(''),
    specks(R, 16, 0, 0, 200, 110, '#e8eef8', 0.3, 0.8),
  ]);
}

/** C instant 2: a warrior raising a round mirror shield, a bolt from a robed caster rebounding to strike him in a burst. */
export function ic2() {
  const R = rng(55002);
  const k = biped({ x: 56, ground: 126, h: 62, build: 1.1, stance: 1.2, armL: [-0.4, 1.0, -0.6, 1.9], armR: [0.9, 0.0, 1.6, -0.6] });
  const c = biped({ x: 172, ground: 126, h: 56, build: 0.95, robe: 1, armL: [-0.9, 0.0, -1.7, -0.4], armR: [0.3, 1.1, 0.5, 2.0] });
  const [rx, ry] = k.hands.R, [clx, cly] = c.hands.L;
  return svg(defsC(), [
    rect('url(#sky)'), ground(126, '#2a2e36'),
    g('filter="url(#rim)"', [fig(k), path(helmOf(k), SIL), fig(c), path(hoodOf(c), SIL)]),
    `<circle cx="${r1(rx + 5)}" cy="${r1(ry)}" r="13" fill="url(#steel)" stroke="${SIL}" stroke-width="1.6"/>`, path(`M${r1(rx)} ${r1(ry - 8)}q3 6 2 14`, 'none', 'stroke="#ffffff" stroke-width="1.4" opacity=".8"'),
    zap(bolt(clx - 2, cly, rx + 16, ry - 4, 55021, 6, 4), 1.1), zap(bolt(rx + 16, ry + 2, clx - 2, cly + 6, 55022, 6, 4), 1.4),
    pool('burst', clx - 2, cly + 4, 16, '#e8f4ff', 0.9), rays(clx - 2, cly + 4, 4, 14, 10, '#ffffff', 1, 0.9), pool('m', rx + 14, ry - 1, 8, '#ffffff', 0.9),
    specks(R, 16, 0, 0, 200, 110, '#e8eef8', 0.3, 0.8),
  ]);
}

/** C instant 3: a horned beast rearing on its hind legs, claws hooked on glowing bars as a cage of light slams down over it. */
export function ic3() {
  const R = rng(55003);
  const body = taper([[94, 112, 16], [100, 94, 15], [106, 76, 12]]) + 'M100 70L112 58L124 62L128 70L118 72L124 78L110 80L102 76Z' + 'M110 60C106 48 98 44 92 46C98 48 102 54 104 62ZM116 58C120 46 128 42 134 44C128 46 124 52 120 60Z'
    + taper([[106, 80, 6], [116, 74, 4.4], [126, 66, 3.4]]) + taper([[104, 90, 6], [116, 90, 4.4], [126, 86, 3.4]])
    + taper([[90, 108, 9], [84, 118, 6], [88, 124, 5]]) + taper([[100, 110, 9], [108, 118, 6], [106, 124, 5]]) + 'M82 122h8v3h-8ZM102 122h8v3h-8Z' + taper([[86, 112, 4], [70, 118, 2.4], [62, 112, 1.4]]);
  const claws = claw(126, 66, -30, 4) + claw(126, 86, 10, 4);
  const xs = Array.from({ length: 9 }, (_, i) => 52 + i * 12 - 4);
  const bars = xs.map((x, i) => `M${x} 124V${i % 2 ? 46 : 42}`).join('') + 'M44 124H152M44 40H152';
  return svg(defsC(), [
    rect('url(#sky)'), ground(124, '#2a2e36'),
    path(bars, 'none', 'stroke="#c8d8f0" stroke-width="2.6" filter="url(#glow)" opacity=".7"'),
    g('filter="url(#rim)"', [solid(body, SIL)]), stroke(claws, 1, SIL),
    path('M120 76l1.4 3 1.4 -3', 'none', 'stroke="#ffffff" stroke-width=".6"'), eye(116, 66, 1.1, '#ff6a3a'),
    path(bars, 'none', 'stroke="#ffffff" stroke-width="1"'),
    path('M44 40V22M152 40V22M100 16v14', 'none', 'stroke="#c8d8f0" stroke-width=".8" stroke-dasharray="2 2" opacity=".8"'),
    ...[[126, 66], [126, 86]].map(([x, y]) => pool(`g${y}`, x + 2, y, 8, '#ffffff', 0.8)).join(''),
    specks(R, 16, 0, 0, 200, 110, '#e8eef8', 0.3, 0.8),
  ]);
}

/** C instant 4: a riveted box-headed construct firing a beam from its glowing chest port, blasting a boulder apart. */
export function ic4() {
  const R = rng(55004);
  const b = biped({ x: 56, ground: 128, h: 80, build: 1.55, stance: 1.2, armL: [-0.4, 1.2, -0.4, 2.3], armR: [-0.2, 1.0, -0.6, 2.0] });
  const u = b.unit, [hx, hy] = b.head, cy = b.shoulderY + u * 1.2;
  const head = `M${r1(hx - u * 0.75)} ${r1(hy + u * 0.6)}V${r1(hy - u * 0.7)}H${r1(hx + u * 0.75)}V${r1(hy + u * 0.6)}Z`;
  const rivets = [-1, 1].flatMap((s) => [0.4, 1.0, 1.6, 2.2].map((k) => `<circle cx="${r1(hx + s * u * 1.05)}" cy="${r1(b.shoulderY + k * u)}" r=".8"/>`)).join('');
  return svg(defsC(), [
    rect('url(#sky)'), ground(128, '#2a2e36'),
    path('M168 128l6 -18 14 -4 10 10 2 12Z', '#3a3e48'), ...[[164, 100], [190, 92], [176, 84]].map(([x, y], i) => path(`M${x} ${y}l6 -2 2 5 -6 2Z`, '#3a3e48', `transform="rotate(${i * 30} ${x} ${y})"`)).join(''),
    pool('hit', 172, 112, 22, '#ffffff', 0.85),
    g('filter="url(#rim)"', [noHead(b), path(head, SIL)]),
    `<g fill="#c8a060">${rivets}</g>`, `<rect x="${r1(hx - u * 0.5)}" y="${r1(hy - u * 0.15)}" width="${r1(u)}" height="${r1(u * 0.25)}" fill="#c8d8f0"/>`,
    `<circle cx="${r1(hx + u * 0.4)}" cy="${r1(cy)}" r="${r1(u * 0.45)}" fill="#ffffff"/>`,
    beam(hx + u * 0.4, cy, 172, 112, 3, 12, '#e8f0ff', 0.85), beam(hx + u * 0.4, cy, 172, 112, 1, 4, '#ffffff', 1), pool('m', hx + u * 0.4, cy, 12, '#ffffff', 0.9),
    specks(R, 16, 0, 0, 200, 110, '#e8eef8', 0.3, 0.8),
  ]);
}

/** C instant 5: a riveted boiler tank cracking open, pipes bursting, toothed gears and saw blades blasting outward. */
export function ic5() {
  const R = rng(55005);
  const saw = (x, y, r) => { let d = ''; for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, rr = i % 2 ? r : r * 1.2; d += `${i ? 'L' : 'M'}${r1(x + Math.cos(a) * rr)} ${r1(y + Math.sin(a) * rr)}`; } return d + 'Z'; };
  const rivets = [70, 82, 94, 106, 118, 130].flatMap((x) => [92, 120].map((y) => `<circle cx="${x}" cy="${y}" r="1"/>`)).join('');
  return svg(defsC(), [
    rect('url(#sky)'), ground(126, '#2a2e36'),
    pool('b', 100, 104, 60, '#fff4c0', 0.6),
    `<rect x="62" y="88" width="76" height="36" rx="16" fill="#5a4a3a" stroke="${SIL}" stroke-width="1.2"/>`, path('M78 88v36M122 88v36', 'none', `stroke="${SIL}" stroke-width="1.6"`), `<g fill="#c8a060">${rivets}</g>`,
    path('M96 88L102 98L96 106L104 116L100 124', 'none', 'stroke="#fff4c0" stroke-width="3" filter="url(#glow)"'), path('M96 88L102 98L96 106L104 116L100 124', 'none', 'stroke="#ffffff" stroke-width="1"'),
    path('M84 88V70h6v18ZM78 66h18v4H78ZM138 100h14v6h-14ZM152 96v14h4V96Z', '#3a3e48', `stroke="${SIL}" stroke-width=".8"`), `<circle cx="146" cy="96" r="5" fill="none" stroke="#a83a2a" stroke-width="1.6"/>`,
    path(cloud(87, 58, 12) + cloud(150, 86, 8), '#c8ccd8', 'opacity=".6"'),
    ...Array.from({ length: 7 }, () => { const x = between(R, 30, 170), y = between(R, 14, 70); return path(gearD(x, y, between(R, 4, 7), 10), '#c8a060', `fill-rule="evenodd" stroke="${SIL}" stroke-width=".6"`); }).join(''),
    ...[[42, 46, 10], [160, 36, 11], [120, 20, 7]].map(([x, y, r]) => path(saw(x, y, r), 'url(#steel)', `stroke="${SIL}" stroke-width=".6"`) + circ(x, y, 2.4, SIL) + stroke(`M${x - r - 4} ${y + 2}a${r + 4} ${r + 4} 0 0 1 ${r} ${-r - 4}`, 0.8, '#ffffff', 'opacity=".6"')).join(''),
    rays(100, 96, 14, 80, 18, '#ffffff', 1, 0.4),
    specks(R, 20, 0, 0, 200, 110, '#fff4c0', 0.3, 0.9),
  ]);
}

/** C instant 6: a rune-carved obelisk pulsing a shockwave from its glowing tip, spearmen flung off their feet through the air. */
export function ic6() {
  const R = rng(55006);
  const runes = 'M98 44h4M97 54l3 3 3 -3M98 66h4M100 62v8M97 80l6 4M98 94h4M100 90v8M97 108l3 3 3 -3';
  return svg(defsC(), [
    rect('url(#sky)'), ground(128, '#2a2e36'),
    path('M92 128L96 30L100 22L104 30L108 128Z', '#1e2028', 'filter="url(#rim)"'),
    path(runes, 'none', 'stroke="#c8d8f0" stroke-width="1.4" filter="url(#glow)"'), path(runes, 'none', 'stroke="#ffffff" stroke-width=".6"'),
    pool('tip', 100, 24, 18, '#e8f0ff', 0.95),
    ...[0, 1, 2].map((k) => `<ellipse cx="100" cy="128" rx="${40 + k * 36}" ry="${6 + k * 4}" fill="none" stroke="#c8d8f0" stroke-width="${2 - k * 0.5}" opacity="${0.8 - k * 0.2}"/>`).join(''),
    `<g filter="url(#rim)">${flung(52, 100, -70)}${flung(30, 82, -110, 0.9)}${flung(150, 102, 70)}${flung(174, 80, 115, 0.9)}</g>`,
    stroke('M70 96l-10 -2M66 104l-12 0M130 96l10 -2M134 104l12 0', 0.6, '#e8eef8', 'opacity=".7"'),
    specks(R, 20, 0, 0, 200, 110, '#e8eef8', 0.3, 0.8),
  ]);
}

/** C instant 7: a ragged crack torn across the whole sky, void light spilling down in uneven shafts onto a smoking, rimmed crater glowing hot. */
export function ic7() {
  const R = rng(55007);
  let top = 'M-4 30', bot = '';
  for (let i = 1; i <= 13; i++) { const x = -4 + i * 16, w = 2 + Math.abs(Math.sin(i * 1.7)) * 3 + (i > 4 && i < 9 ? 6 : 0); top += `L${x} ${r1(30 + (i % 2 ? -7 : 5) - w)}`; bot = `L${x} ${r1(30 + (i % 2 ? -7 : 5) + w)}` + bot; }
  const tear = top + bot + 'Z';
  const shafts = [[78, 30, 82, 3, 8, 0.3], [94, 36, 96, 6, 16, 0.4], [110, 30, 106, 2, 10, 0.35], [124, 34, 116, 4, 8, 0.3], [62, 26, 86, 1, 5, 0.25]];
  return svg([...defsC(), lin('void', [[0, '#2a0a3e'], [1, '#04020a']], 0, 1), lin('heat', [[0, '#ffd08a'], [1, '#a83a1a']], 0, 1)], [
    rect('url(#sky)'), ground(124, '#2a2e36'),
    path(tear, '#c8b0ff', 'filter="url(#glow)" opacity=".9"'), path(tear, 'url(#void)', 'stroke="#f0e8ff" stroke-width="1.4"'),
    specks(R, 18, 40, 20, 160, 40, '#e8d8ff', 0.3, 0.8),
    ...shafts.map(([x0, y0, x1, w0, w1, o]) => beam(x0, y0, x1, 124, w0, w1, '#e0d0ff', o)).join(''),
    path('M48 132Q56 118 74 118Q100 110 126 118Q144 118 152 132Z', '#1a1a22', `stroke="${SIL}" stroke-width="1"`),
    `<ellipse cx="100" cy="122" rx="30" ry="5" fill="url(#heat)"/>`, `<ellipse cx="100" cy="121" rx="34" ry="7" fill="#ff8a3a" opacity=".35" filter="url(#glow)"/>`,
    path('M74 118l6 6M90 114l2 8M110 114l-2 8M126 118l-6 6', 'none', 'stroke="#ff8a3a" stroke-width=".8"'),
    path(cloud(84, 100, 10) + cloud(112, 92, 12) + cloud(96, 80, 9) + cloud(120, 70, 8), '#5a5a68', 'opacity=".6"'),
    ...Array.from({ length: 10 }, () => { const x = between(R, 50, 150), y = between(R, 60, 116); return path(`M${r1(x)} ${r1(y)}l4 -2 2 4 -4 2Z`, '#3a3e48'); }).join(''),
    troop(R, 0, 40, 124, 8, '#14161c'), troop(R, 160, 200, 124, 8, '#14161c'),
    specks(R, 20, 0, 40, 200, 110, '#e8eef8', 0.3, 0.8),
  ]);
}
