// Sorceries, part 2: red, green and colorless, one scene per cost (0-8).
import { svg, lin, blur, rect, path, g, circ, ridge, peaks, pine, oak, specks, smooth, rimFilter, rng, between, r1, eye, moon, sparkle, solid } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { cloud, spreadWing } from './pairs1.mjs';
import { blade, horns, fireGrad, flames, membraneWing } from './pairs2.mjs';
import { SIL, pool, fig, stroke, hoodOf, helmOf, bolt, zap, beam, glyph, vortex, tendrils, rays, sparkles, troop } from './spellkit.mjs';

const defsR = () => [lin('sky', [[0, '#14060a'], [0.55, '#5a1a14'], [1, '#e86a2a']]), fireGrad(), rimFilter('rim', '#ffc890', 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4)];
const defsG = () => [lin('sky', [[0, '#0e2a1a'], [0.55, '#4a7a3a'], [1, '#d8e0a0']]), rimFilter('rim', '#f0ffd0', 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4)];
const defsC = () => [lin('sky', [[0, '#12141a'], [0.55, '#3a3e4a'], [1, '#a8a8b0']]), rimFilter('rim', '#e8eef8', 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), lin('steel', [[0, '#ffffff'], [1, '#8a98b0']]), lin('brass', [[0, '#f0d080'], [1, '#8a6a2a']])];
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
const fireball = (x, y, r) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r * 1.8)}" fill="#ff8a2a" opacity=".35" filter="url(#glow)"/><circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="url(#fire)"/><circle cx="${r1(x - r * 0.2)}" cy="${r1(y - r * 0.2)}" r="${r1(r * 0.45)}" fill="#fff6c4"/>`;
const gearD = (x, y, r, n = 10) => { let d = ''; for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2, rr = i % 2 ? r : r * 1.28; d += `${i ? 'L' : 'M'}${r1(x + Math.cos(a) * rr)} ${r1(y + Math.sin(a) * rr)}`; } return d + `ZM${r1(x + r * 0.35)} ${r1(y)}a${r1(r * 0.35)} ${r1(r * 0.35)} 0 1 0 ${r1(-r * 0.7)} 0a${r1(r * 0.35)} ${r1(r * 0.35)} 0 1 0 ${r1(r * 0.7)} 0Z`; };
const gear = (x, y, r, n, fill = 'url(#brass)') => path(gearD(x, y, r, n), fill, `fill-rule="evenodd" stroke="${SIL}" stroke-width=".6"`);
const goblin = (x, ground, h, arms) => { const b = biped({ x, ground, h, build: 0.8, stance: 1.0, ...arms }); const u = b.unit, hx = b.head[0], hy = b.head[1] + u * 0.2; return fig(b) + path([-1, 1].map((s) => `M${r1(hx + s * u * 0.6)} ${r1(hy - u * 0.1)}L${r1(hx + s * u * 2.2)} ${r1(hy - u * 0.7)}L${r1(hx + s * u * 0.7)} ${r1(hy + u * 0.35)}Z`).join(''), SIL); };
const wurmD = (pts, w) => taper(pts.map(([x, y], i) => [x, y, w * (1 - (i / pts.length) * 0.5)]));
const city = (y) => path(`M0 ${y}V${y - 20}h12v-8h8v8h12V${y - 34}l6 -8 6 8v${34 - 0}ZM60 ${y}V${y - 24}h14v-12l6 -6 6 6v12h12V${y}ZM120 ${y}V${y - 18}h10v-8h8v8h10V${y - 30}l6 -8 6 8V${y}ZM170 ${y}V${y - 22}h30V${y}Z`, '#1a0a08');

const kneelLegs = (b, dir = -1, gy = b.ground) => { const u = b.unit, x = b.head[0], hy = b.hipY + u * 0.1, kx = x + dir * u * 1.8, w = u * 0.55; return taper([[x + dir * u * 0.2, hy, w * 1.25], [kx, hy - u * 0.1, w], [kx + dir * u * 0.1, gy - u * 0.3, w * 0.8]]) + `M${r1(kx - u * 0.3)} ${r1(gy - u * 0.5)}h${r1(u * 0.6)}l${r1(dir * u * 0.5)} ${r1(u * 0.5)}h${r1(-dir * u * 1.3)}Z` + taper([[x - dir * u * 0.2, hy, w * 1.25], [x - dir * u * 0.5, gy - u * 0.35, w], [x - dir * u * 2.3, gy - u * 0.25, w * 0.7]]); };
const cowl = (b, dir = 1) => { const u = b.unit, [hx, hy] = b.head, d = dir; return smooth([[hx - d * u * 0.4, hy + u * 0.7], [hx - d * u * 0.85, hy - u * 0.05], [hx - d * u * 0.4, hy - u * 0.95], [hx + d * u * 0.45, hy - u * 0.7], [hx + d * u * 0.78, hy + u * 0.05], [hx + d * u * 0.35, hy + u * 0.6]]); };
const bearS = (x, y, s, flip) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">${solid(smooth([[-22, 4], [-22, -10], [-8, -18], [8, -18], [16, -12], [18, 2], [4, 8], [-14, 8]]) + smooth([[12, -14], [20, -20], [28, -18], [34, -12], [38, -9], [34, -5], [24, -4], [14, -6]]) + 'M19 -20a3.4 3.4 0 1 0 .01 0ZM25 -21a3 3 0 1 0 .01 0Z' + taper([[12, 4, 7], [16, 12, 5], [18, 16, 4]]) + taper([[2, 6, 7], [0, 12, 5], [-2, 16, 4]]) + taper([[-14, 4, 8], [-18, 12, 5.4], [-20, 16, 4]]) + taper([[-6, 6, 8], [-6, 12, 5.4], [-4, 16, 4]]), SIL)}</g>`;

const bend = (b, deg, id) => `<clipPath id="${id}u"><rect x="-10" y="-10" width="220" height="${r1(b.hipY + 2)}"/></clipPath><clipPath id="${id}l"><rect x="-10" y="${r1(b.hipY - 2)}" width="220" height="200"/></clipPath><g clip-path="url(#${id}l)">${fig(b)}</g><g clip-path="url(#${id}u)"><g transform="rotate(${deg} ${r1(b.head[0])} ${r1(b.hipY)})">${fig(b)}${path(cowl(b, 1), SIL)}</g></g>`;

/* ------------------------------------------------------------------ red */

/** R sorcery 0: a single spark leaping onto the fuse of a powder keg, the fuse catching. */
export function sr0() {
  const R = rng(83000);
  return svg(defsR(), [
    rect('url(#sky)'), ground(124, '#1a0a06'),
    path('M86 124V96q0 -6 14 -6q14 0 14 6V124Z', '#4a2a14', `stroke="${SIL}" stroke-width="1"`), stroke('M86 104h28M86 116h28', 1.2, '#2a1408'),
    stroke('M100 90q4 -10 14 -12q8 -2 10 -10', 1.2, '#c8a070'), pool('s', 124, 68, 14, '#ffc04a', 0.95), path(sparkle(124, 68, 5), '#fff6c4'),
    specks(R, 20, 110, 50, 140, 80, '#ffb050', 0.3, 1),
  ]);
}

/** R sorcery 1: a grinning goblin touching a lit match to the fuse of a barrel of blasting powder. */
export function sr1() {
  const R = rng(83001);
  const b = biped({ x: 70, ground: 124, h: 46, build: 0.8, stance: 1.0, armL: [-0.4, 1.0, -0.6, 2.0], armR: [1.2, 0.2, 2.6, 0.6] });
  const u = b.unit, hx = b.head[0], hy = b.head[1] + u * 0.2, [mx, my] = b.hands.R;
  const ears = [-1, 1].map((s) => `M${r1(hx + s * u * 0.6)} ${r1(hy - u * 0.1)}L${r1(hx + s * u * 1.4)} ${r1(hy - u * 0.5)}L${r1(hx + s * u * 0.7)} ${r1(hy + u * 0.3)}Z`).join('');
  return svg(defsR(), [
    rect('url(#sky)'), ground(124, '#1a0a06'),
    path('M108 124V100q0 -8 16 -8q16 0 16 8V124Z', '#4a2a14', `stroke="${SIL}" stroke-width="1"`), stroke('M108 106h32M108 118h32', 1.4, '#2a1408'), path('M118 108l6 6l-6 2Z', '#c8a070'), stroke('M124 92q-6 -6 -14 -4', 1.2, '#c8a070'),
    g('filter="url(#rim)"', [fig(b), path(ears, SIL)]), stroke(`M${r1(mx)} ${r1(my)}L${r1(mx + 10)} ${r1(my - 6)}`, 1, '#c8a070'),
    pool('f', mx + 10, my - 7, 12, '#ffc04a', 0.95), path(`M${r1(mx + 10)} ${r1(my - 7)}c-2 -3 -1 -6 0 -8c1 2 2 5 0 8Z`, '#ffd060'),
    path(`M${r1(hx + u * 0.1)} ${r1(hy + u * 0.25)}l1.4 1l1.4 -1l1.4 1l1.4 -1`, 'none', 'stroke="#ffffff" stroke-width=".6"'), eye(hx + u * 0.35, hy - u * 0.15, 0.9, '#ffe04a'),
    specks(R, 20, 90, 60, 140, 100, '#ffb050', 0.3, 1),
  ]);
}

/** R sorcery 2: a blacksmith hammering a red-hot blade on the anvil, a fountain of sparks flying. */
export function sr2() {
  const R = rng(83002);
  const s = biped({ x: 70, ground: 126, h: 68, build: 1.3, stance: 1.2, armL: [0.9, 0.6, 1.8, 1.0], armR: [0.4, -1.2, 0.8, -2.4] });
  const [hx, hy] = s.hands.R;
  return svg(defsR(), [
    rect('url(#sky)'), ground(126, '#1a0a06'), pool('forge', 170, 110, 30, '#ff8a2a', 0.6),
    path('M100 126V114h40v12ZM92 108h56v6H92ZM96 100h48l-6 8H102Z', '#2a2a30', `stroke="${SIL}" stroke-width="1"`),
    g('filter="url(#rim)"', [fig(s), stroke(`M${r1(hx)} ${r1(hy)}l6 -10`, 2), path(`M${r1(hx + 2)} ${r1(hy - 16)}h10v6h-10Z`, SIL)]),
    stroke('M104 98H140', 3, '#ff6a2a', 'filter="url(#glow)"'), stroke('M104 98H140', 1.6, '#ffd08a'),
    ...Array.from({ length: 14 }, (_, i) => { const a = -2.8 + i * 0.2, l = 16 + (i % 3) * 12; return stroke(`M120 96q${r1(Math.cos(a) * l * 0.6)} ${r1(Math.sin(a) * l * 0.6 - 6)} ${r1(Math.cos(a) * l)} ${r1(Math.sin(a) * l + 6)}`, 0.8, '#ffc04a'); }).join(''),
    specks(R, 30, 60, 40, 180, 120, '#ffb050', 0.3, 1),
  ]);
}

/** R sorcery 3: a dragon's egg in a nest of flames, a small hatchling's snout and wing breaking out through a glowing jagged crack in its shell. */
export function sr3() {
  const R = rng(83003);
  const crack = 'M88 84L94 90L90 96L98 100L96 108M112 82L106 88L110 94L104 100';
  return svg(defsR(), [
    rect('url(#sky)'), ground(124, '#1a0a06'),
    path('M62 124Q100 108 138 124Z', '#2a1408'), path(flames(R, 10, 66, 134, 120, 8, 22, 4, 8), 'url(#fire)'),
    `<ellipse cx="100" cy="98" rx="20" ry="26" fill="#5a2a14" stroke="${SIL}" stroke-width="1.2"/>`,
    path('M92 84L100 76L108 80L106 88L98 92Z', '#1a0804'), pool('in', 100, 84, 12, '#ffd08a', 0.9),
    path('M96 84L104 76L112 76L116 80L110 82L114 86L104 86Z', SIL), eye(108, 79, 0.8, '#ffe04a'), path('M112 80l1 2 1 -2', 'none', 'stroke="#ffffff" stroke-width=".5"'),
    path('M94 86q-8 -8 -12 -14q2 8 6 12q-6 -2 -8 -6q2 8 10 10Z', SIL),
    stroke(crack, 1.8, '#ffd08a', 'filter="url(#glow)"'), stroke(crack, 0.7, '#fff6c4'),
    ...[[80, 70, -30], [120, 68, 20], [114, 60, 50]].map(([x, y, a]) => `<g transform="rotate(${a} ${x} ${y})">${path(`M${x} ${y}l6 -1 1 4 -5 2Z`, '#5a2a14', `stroke="${SIL}" stroke-width=".5"`)}</g>`).join(''),
    specks(R, 30, 50, 40, 150, 120, '#ffb050', 0.3, 1),
  ]);
}

/** R sorcery 4: an earthquake splitting the ground open into a river of lava, a stone tower toppling into it. */
export function sr4() {
  const R = rng(83004);
  return svg(defsR(), [
    rect('url(#sky)'), ground(112, '#2a1208'),
    path('M60 112L80 146H124L140 112Z', '#ff6a1a', 'filter="url(#glow)"'), path('M70 112L86 146H118L130 112L116 122L100 114L86 124Z', '#fff0a0'),
    path('M30 112L66 106L74 126L36 124ZM170 112L134 106L126 126L164 124Z', '#3a2210', `stroke="${SIL}" stroke-width=".8"`),
    `<g transform="rotate(24 128 106)">${path('M120 106V40h4v-6h4v6h4v-6h4v6h4V106Z', '#4a2a1a', `stroke="${SIL}" stroke-width="1"`)}${path('M126 60h6v8h-6Z', SIL)}</g>`,
    ...[[110, 70], [100, 88], [120, 96]].map(([x, y], i) => path(`M${x} ${y}h6v5h-6Z`, '#4a2a1a', `transform="rotate(${i * 30} ${x} ${y})"`)).join(''),
    troop(R, 0, 40, 112, 10, '#140806'), troop(R, 164, 200, 112, 10, '#140806'),
    specks(R, 40, 40, 40, 160, 120, '#ffb050', 0.3, 1.2),
  ]);
}

/** R sorcery 5: a towering fire elemental, a dark core wrapped in ragged streaming flame, arms flung wide over a forge city of smoking chimneys and glowing furnaces. */
export function sr5() {
  const R = rng(83005);
  const b = biped({ x: 100, ground: 140, h: 106, build: 1.4, stance: 0.8, armL: [-1.2, -0.7, -2.4, -1.3], armR: [1.2, -0.7, 2.4, -1.3] });
  const edge = [b.hands.L, b.hands.R, b.elbows.L, b.elbows.R, [b.head[0] - 22, b.shoulderY], [b.head[0] + 22, b.shoulderY], [b.head[0], b.head[1] - 6], [b.head[0] - 16, b.hipY - 10], [b.head[0] + 16, b.hipY - 10]];
  return svg(defsR(), [
    rect('url(#sky)'),
    `<g filter="url(#glow)" opacity=".8"><g fill="#ff6a1a">${b.far}${b.near}</g></g>`,
    ...edge.map(([x, y]) => path(flames(R, 3, x - 7, x + 7, y + 4, 8, 18, 3, 6), 'url(#fire)')).join(''),
    `<g fill="#2a0a04">${b.far}${b.near}</g>`, stroke(`M${r1(b.head[0] - 8)} ${r1(b.shoulderY + 10)}l4 14l-4 12M${r1(b.head[0] + 8)} ${r1(b.shoulderY + 14)}l-4 12l4 14`, 1.4, '#ffb04a'),
    eye(b.head[0] - 3, b.head[1] + 1, 1.4, '#fff6c4'), eye(b.head[0] + 3, b.head[1] + 1, 1.4, '#fff6c4', -1),
    ground(128, '#1a0a06'), city(128), path('M24 108V76h8v32ZM44 108V84h6v24ZM150 108V70h8v38ZM170 108V80h6v28Z', '#1a0a08'),
    ...[[28, 76], [47, 84], [154, 70], [173, 80]].map(([x, y]) => path(flames(R, 2, x - 3, x + 3, y, 6, 12, 2, 4), 'url(#fire)') + path(cloud(x, y - 16, 7), '#3a1a14', 'opacity=".7"')).join(''),
    path('M14 128v-6h10v6ZM60 128v-6h10v6ZM120 128v-6h10v6ZM176 128v-6h10v6Z', '#ff8a2a', 'filter="url(#glow)"'),
    specks(R, 40, 0, 0, 200, 126, '#ffb050', 0.3, 1.2),
  ]);
}

/** R sorcery 6: a volcano erupting over a valley, curtains of fire and burning rock raining onto the fields. */
export function sr6() {
  const R = rng(83006);
  return svg(defsR(), [
    rect('url(#sky)'), path(cloud(100, 14, 50) + cloud(60, 24, 30) + cloud(150, 20, 34), '#2a0e0a', 'filter="url(#smoke)"'),
    path('M20 120L80 40H120L180 120Z', '#1a0a06'), path('M80 40Q100 30 120 40L114 56Q100 48 86 56Z', '#ff8a2a', 'filter="url(#glow)"'), path(flames(R, 8, 80, 120, 44, 14, 34, 4, 9), 'url(#fire)'),
    path('M96 50L88 80L96 110M106 50L114 84L108 110', 'none', 'stroke="#ff6a1a" stroke-width="2.6" filter="url(#glow)"'),
    ...[[30, 70, 5], [170, 60, 6], [140, 100, 4], [50, 100, 4], [70, 20, 3]].map(([x, y, r]) => beam(100, 40, x, y, 0.5, r, 'url(#fire)', 0.6) + fireball(x, y, r)).join(''),
    ground(124, '#2a1208'), path(flames(R, 10, 0, 200, 124, 4, 12, 2, 5), 'url(#fire)', 'opacity=".8"'),
    specks(R, 40, 0, 0, 200, 124, '#ffb050', 0.3, 1.2),
  ]);
}

/** R sorcery 7: a great red dragon wheeling over a burning city, a wavy river of orange flame pouring from its jaws onto the rooftops. */
export function sr7() {
  const R = rng(83007);
  const WL = membraneWing(98, 46, 60, 36, -1), WR = membraneWing(106, 44, 60, 36, 1);
  const body = taper([[70, 60, 4], [86, 52, 9], [104, 46, 12], [124, 44, 9], [140, 48, 6]]) + taper([[72, 60, 4], [50, 70, 2.4], [36, 64, 1]]);
  const head = 'M136 42L150 36L164 40L172 46L162 48L170 54L154 54L140 52Z' + 'M146 36l-6 -10 10 6ZM152 36l0 -10 4 9Z';
  const breath = 'M166 50C176 64 170 78 178 92C186 106 176 116 186 128H150C158 116 152 104 158 92C164 80 156 66 162 52Z';
  return svg(defsR(), [
    rect('url(#sky)'),
    path(breath, '#ff6a1a', 'filter="url(#glow)"'), path(breath, 'url(#fire)'), stroke('M168 58q-4 14 4 28q6 14 -2 30', 1.4, '#fff6c4', 'opacity=".8"'),
    g('filter="url(#rim)"', [path(WL.skin + WR.skin + body + head, SIL)]), eye(156, 42, 1.1, '#ffe04a'), path('M160 50l2 3 2 -3M166 51l1 3 2 -3', 'none', 'stroke="#ffffff" stroke-width=".6"'),
    ground(128, '#1a0a06'), city(128), path(flames(R, 14, 120, 200, 110, 6, 20, 3, 7), 'url(#fire)'), pool('hit', 168, 122, 26, '#ffb04a', 0.8),
    specks(R, 40, 0, 0, 200, 126, '#ffb050', 0.3, 1.2),
  ]);
}

/** R sorcery 8+: the whole sky raining meteors down onto a burning world, mountains cracking open beneath them. */
export function sr8() {
  const R = rng(83008);
  const meteors = Array.from({ length: 9 }, (_, i) => [between(R, 0, 200), between(R, 20, 100), between(R, 3, 8)]);
  return svg(defsR(), [
    rect('url(#sky)'),
    ...meteors.map(([x, y, r]) => beam(x - 30, y - 60, x, y, 0.5, r, 'url(#fire)', 0.7) + fireball(x, y, r)).join(''),
    path('M-6 120L30 80L56 104L90 60L120 96L150 70L206 110V146H-6Z', '#1a0a06'), path('M56 104L64 120M90 60L94 90L88 120M150 70L146 100', 'none', 'stroke="#ff6a1a" stroke-width="2" filter="url(#glow)"'),
    path(flames(R, 16, 0, 200, 124, 6, 22, 3, 8), 'url(#fire)'),
    specks(R, 60, 0, 0, 200, 130, '#ffb050', 0.3, 1.2),
  ]);
}

/* ------------------------------------------------------------------ green */

/** G sorcery 0: a seed splitting open in a cupped hand of soil, a green shoot unfurling in a ray of light. */
export function sg0() {
  const R = rng(84000);
  return svg(defsG(), [
    rect('url(#sky)'), beam(100, -10, 100, 100, 6, 20, '#f0ffd0', 0.45), ground(124, '#3a2a14'),
    path('M70 124Q76 104 100 102Q124 104 130 124Z', '#5a4a24', `stroke="${SIL}" stroke-width=".8"`),
    path('M100 104q-2 -14 0 -22M100 92q-10 -4 -12 -12q10 0 12 8ZM100 86q10 -4 12 -12q-10 0 -12 8Z', '#8ae85a', 'stroke="#2a4a1a" stroke-width=".6"'), `<ellipse cx="100" cy="104" rx="5" ry="3" fill="#8a6a3a"/>`,
    pool('s', 100, 90, 20, '#f0ffd0', 0.6), sparkles(R, 10, 80, 60, 120, 110, '#ffffff', 2),
  ]);
}

/** G sorcery 1: a druid pressing a sapling into the earth as it shoots up into a young tree around her hands. */
export function sg1() {
  const R = rng(84001);
  const d = biped({ x: 70, ground: 126, h: 64, build: 0.95, robe: 1, armL: [-0.3, 1.1, -0.5, 2.1], armR: [0.9, 0.8, 1.8, 1.6] });
  return svg(defsG(), [
    rect('url(#sky)'), ground(126, '#3a4a1a'),
    path(taper([[114, 128, 5], [114, 90, 3.4], [112, 60, 2]]) + taper([[114, 96, 2.4], [98, 80, 1.4]]) + taper([[114, 84, 2.4], [130, 70, 1.4]]), '#2a3a14'),
    path(Array.from({ length: 14 }, (_, i) => { const a = i * 0.45, d = 12 + (i % 3) * 6; return `M${r1(114 + Math.cos(a) * d)} ${r1(70 + Math.sin(a) * d * 0.6)}q3 -4 6 0q-3 4 -6 0Z`; }).join(''), '#8ae85a'),
    g('filter="url(#rim)"', [fig(d), path(hoodOf(d), SIL)]), pool('h', d.hands.R[0], d.hands.R[1], 12, '#c8ff8a', 0.8),
    stroke('M106 120q4 -8 8 0M118 120q4 -8 8 0', 1, '#f0ffd0', 'opacity=".7"'), sparkles(R, 12, 90, 50, 140, 126, '#f0ffd0', 2),
  ]);
}

/** G sorcery 2: a ranger calling out at the treeline to a great bear that lumbers toward her out of the woods. */
export function sg2() {
  const R = rng(84002);
  const r = biped({ x: 50, ground: 126, h: 60, build: 1.0, stance: 1.0, armL: [-0.3, 1.1, -0.5, 2.1], armR: [0.8, -0.8, 1.4, -1.8] });
  return svg(defsG(), [
    rect('url(#sky)'), g('', Array.from({ length: 8 }, (_, i) => pine(i * 28 + 10, 128, between(R, 40, 64), '#1e3a1e'))), ground(128, '#2a3a1a'),
    g('filter="url(#rim)"', [fig(r), path(cowl(r, 1), SIL), bearS(144, 110, 1.5, -1)]), eye(115, 81, 1.1, '#ffe04a'),
    ...[0, 1, 2].map((k) => `<path d="M${r1(r.hands.R[0] + 4 + k * 6)} ${r1(r.hands.R[1] - 4)}q4 6 0 12" fill="none" stroke="#f0ffd0" stroke-width=".8" opacity="${r1(0.9 - k * 0.25)}"/>`).join(''),
    specks(R, 16, 0, 0, 200, 120, '#f0ffd0', 0.3, 0.8),
  ]);
}

/** G sorcery 3: a hunter kneeling at the rim of a vast sunken paw print, bigger than he is, laying his open hand inside it among deep claw gouges. */
export function sg3() {
  const R = rng(84003);
  const h = biped({ x: 128, ground: 138, h: 52, build: 1.0, stance: 0.4, armL: [1.4, 1.0, 3.0, 2.0], armR: [0.4, 1.0, 0.8, 1.8] });
  const [hx, hy] = h.hands.L;
  const pad = (cx, cy) => `<ellipse cx="${cx}" cy="${cy}" rx="40" ry="14" fill="#1e1e0e" stroke="#8a9a5a" stroke-width="1"/>` + [-1.5, -0.5, 0.5, 1.5].map((k) => `<ellipse cx="${r1(cx + k * 19)}" cy="${r1(cy - 18 + Math.abs(k) * 3)}" rx="7" ry="5" fill="#1e1e0e" stroke="#8a9a5a" stroke-width=".8"/>` + path(`M${r1(cx + k * 19)} ${r1(cy - 22 + Math.abs(k) * 3)}l${r1(k * 3)} -10l3 9Z`, '#1e1e0e', 'stroke="#8a9a5a" stroke-width=".6"')).join('');
  return svg([...defsG(), `<clipPath id="kn"><rect x="-10" y="-10" width="220" height="${r1(h.hipY + h.unit * 0.3 + 10)}"/></clipPath>`], [
    rect('url(#sky)'), g('', Array.from({ length: 7 }, (_, i) => oak(R, i * 32, 92, between(R, 40, 60), '#1e3a1e'))), ground(92, '#5a6a32'),
    pad(78, 122), pool('p', 78, 116, 44, '#c8ff8a', 0.3),
    g('filter="url(#rim)"', [`<g clip-path="url(#kn)">${fig(h)}${path(cowl(h, -1), SIL)}</g>`, path(kneelLegs(h, -1, 128) + `M${r1(hx - 4)} ${r1(hy)}l-4 2l4 1l-3 3l5 -1Z`, SIL), stroke(`M${r1(h.head[0] + 12)} 128V${r1(h.head[1] - 8)}`, 1.4), stroke(`M${r1(h.head[0] + 10)} ${r1(h.head[1] - 6)}q8 14 0 28`, 1.2)]),
    pool('touch', hx - 4, hy + 1, 8, '#e8ffb0', 0.8),
    specks(R, 16, 0, 0, 200, 90, '#f0ffd0', 0.3, 0.8),
  ]);
}

/** G sorcery 4: thick vines overrunning a ruined stone tower, splitting its walls and dragging stones down. */
export function sg4() {
  const R = rng(84004);
  return svg(defsG(), [
    rect('url(#sky)'), ground(128, '#3a4a24'),
    path('M76 128V40H88V30H96V40H104V30H112V40H124V128Z', '#6a6a5a', `stroke="${SIL}" stroke-width="1"`), path('M92 60L100 74L94 90L104 108', 'none', `stroke="${SIL}" stroke-width="1.4"`),
    path(tendrils(100, 128, 7, 100, 84041, 6), '#2a4a1a', 'stroke="#8ae85a" stroke-width=".5"'),
    path(Array.from({ length: 24 }, () => { const x = between(R, 70, 130), y = between(R, 30, 124); return `M${r1(x)} ${r1(y)}q3 -4 6 0q-3 4 -6 0Z`; }).join(''), '#6ac83a'),
    ...[[130, 80], [140, 104], [64, 96]].map(([x, y], i) => path(`M${x} ${y}h7v5h-7Z`, '#6a6a5a', `transform="rotate(${i * 30} ${x} ${y})" stroke="${SIL}" stroke-width=".5"`)).join(''),
    specks(R, 16, 0, 0, 200, 120, '#f0ffd0', 0.3, 0.8),
  ]);
}

/** G sorcery 5: a great migrating herd of horned beasts strung out across deep sunlit plains toward a glowing horizon, each animal whole and separate. */
export function sg5() {
  const R = rng(84005);
  const beast = (x, y, s, flip = 1) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">${solid(smooth([[-18, 2], [-18, -8], [-6, -14], [8, -14], [16, -6], [14, 4], [-12, 6]]) + 'M12 -10L24 -12L28 -6L22 -2L14 -2Z' + 'M22 -12C20 -20 14 -22 10 -20C14 -18 18 -16 18 -10ZM24 -12C28 -20 34 -20 36 -16C32 -16 28 -14 26 -10Z' + taper([[10, 2, 4], [14, 10, 3], [16, 14, 2.4]]) + taper([[4, 4, 4], [2, 12, 3], [2, 14, 2.4]]) + taper([[-12, 2, 5], [-18, 10, 3.4], [-20, 14, 2.4]]) + taper([[-6, 4, 5], [-6, 12, 3.4], [-4, 14, 2.4]]), SIL)}</g>`;
  const herd = [[20, 84, 0.25], [44, 86, 0.26], [70, 84, 0.25], [150, 85, 0.26], [176, 84, 0.25], [30, 94, 0.38], [74, 96, 0.4], [128, 95, 0.38], [168, 97, 0.4], [52, 110, 0.6], [138, 112, 0.62], [92, 128, 0.9]];
  return svg([...defsG(), lin('plain', [[0, '#c8d07a'], [1, '#6a7a32']], 0, 1)], [
    rect('url(#sky)'), circ(100, 82, 30, '#fff8d0', 'filter="url(#glow)"'), rays(100, 82, 20, 120, 20, '#fff8d0', 0.8, 0.35),
    path('M-6 82H206V146H-6Z', 'url(#plain)'), ridge(R, 82, 2, 6, '#8a9a4a', 'opacity=".7"'),
    `<g filter="url(#rim)">${herd.map(([x, y, s], i) => beast(x, y, s, i % 3 ? 1 : -1)).join('')}</g>`,
    path(cloud(92, 132, 14) + cloud(52, 114, 8) + cloud(138, 116, 8), '#d8d8a0', 'opacity=".4" filter="url(#smoke)"'),
    specks(R, 30, 0, 80, 200, 130, '#f0ffd0', 0.3, 0.8),
  ]);
}

/** G sorcery 6: an ancient treefolk with a bark body, branching arms and a crown of boughs awakening and stepping out of the forest, roots trailing soil. */
export function sg6() {
  const R = rng(84006);
  const body = taper([[100, 132, 20], [102, 96, 18], [104, 60, 14], [104, 40, 10]]);
  const legs = taper([[96, 104, 10], [84, 118, 8], [80, 130, 6]]) + taper([[108, 104, 10], [120, 116, 8], [126, 130, 6]]);
  const arms = taper([[96, 64, 8], [74, 72, 6], [56, 64, 4], [44, 56, 2]]) + taper([[112, 62, 8], [132, 56, 6], [146, 40, 4], [150, 28, 2]]) + taper([[56, 64, 3], [46, 70, 1.4]]) + taper([[146, 40, 3], [158, 36, 1.4]]);
  const crown = taper([[104, 42, 6], [90, 20, 3], [82, 8, 1.4]]) + taper([[104, 40, 6], [116, 18, 3], [126, 6, 1.4]]) + taper([[104, 36, 4], [104, 14, 2], [100, 2, 1]]) + taper([[96, 24, 2], [86, 22, 1]]) + taper([[112, 22, 2], [122, 24, 1]]);
  const roots = 'M80 130l-10 4l4 -4l-8 0ZM126 130l10 4l-4 -4l8 0Z';
  return svg(defsG(), [
    rect('url(#sky)'), g('', Array.from({ length: 8 }, (_, i) => oak(R, i * 28, 128, between(R, 50, 70), '#1e3a1e'))), ground(128, '#3a4a24'),
    g('filter="url(#rim)"', [solid(body + legs + arms + crown + roots, '#2a2414')]),
    path(Array.from({ length: 26 }, () => { const a = between(R, Math.PI, Math.PI * 2), d = between(R, 8, 26); return `M${r1(104 + Math.cos(a) * d * 1.2)} ${r1(22 + Math.sin(a) * d * 0.6 + 10)}q3 -4 6 0q-3 4 -6 0Z`; }).join(''), '#4a7a2a'),
    stroke('M100 120v-24M106 110v-30M102 76v-16M98 92l-4 -6M108 70l4 -6', 1, '#5a4a2a'),
    path('M96 50q4 -3 8 0', 'none', 'stroke="#1a140a" stroke-width="1.4"'), eye(99, 46, 1.3, '#c8ff6a'), eye(107, 46, 1.3, '#c8ff6a', -1),
    ...[[124, 122], [132, 116], [118, 112], [76, 120]].map(([x, y]) => path(`M${x} ${y}l3 -2 2 3 -3 2Z`, '#5a4a2a')).join(''),
    specks(R, 20, 0, 0, 200, 120, '#f0ffd0', 0.3, 0.8),
  ]);
}

/** G sorcery 7: a colossal wurm bursting up out of the forest floor, trees flung aside, earth showering down. */
export function sg7() {
  const R = rng(84007);
  const w = wurmD([[70, 150], [76, 110], [92, 74], [116, 50], [140, 40]], 24) + 'M134 30L160 22L176 34L162 40ZM134 50L160 52L174 44L160 40Z';
  return svg(defsG(), [
    rect('url(#sky)'), ground(124, '#3a4a24'),
    `<g transform="rotate(-30 40 124)">${pine(40, 124, 56, '#1e3a1e')}</g>`, `<g transform="rotate(36 170 124)">${pine(170, 124, 60, '#1e3a1e')}</g>`,
    path('M40 124L60 110L80 124ZM90 124L110 112L130 124Z', '#5a4a2a'),
    g('filter="url(#rim)"', [path(w, SIL)]), stroke('M80 120q8 -10 4 -20M92 90q10 -6 14 -16M112 64q10 -6 16 -12', 1, '#4a6a2a'),
    path('M146 34l2 4 2 -4M154 32l2 4 2 -4M146 46l2 -4 2 4M154 48l2 -4 2 4', 'none', 'stroke="#f0e8d0" stroke-width=".8"'), eye(148, 30, 1.2, '#c8ff6a'),
    ...Array.from({ length: 12 }, () => { const x = between(R, 40, 160), y = between(R, 20, 110); return path(`M${r1(x)} ${r1(y)}l4 -2 2 4 -4 2Z`, '#5a4a2a'); }).join(''),
    specks(R, 20, 0, 0, 200, 120, '#f0ffd0', 0.3, 0.8),
  ]);
}

/** G sorcery 8+: the world tree erupting from the earth and growing up into the sky, its roots spreading across the land. */
export function sg8() {
  const R = rng(84008);
  const trunk = taper([[100, 146, 40], [100, 100, 26], [100, 50, 16], [100, 0, 10]]);
  const branches = taper([[100, 50, 10], [60, 20, 6], [20, 0, 3]]) + taper([[100, 46, 10], [140, 18, 6], [184, 0, 3]]) + taper([[100, 70, 8], [50, 50, 4], [10, 44, 2]]) + taper([[100, 66, 8], [150, 46, 4], [196, 40, 2]]);
  const roots = taper([[90, 128, 10], [50, 132, 6], [0, 136, 3]]) + taper([[110, 128, 10], [150, 132, 6], [206, 136, 3]]);
  return svg(defsG(), [
    rect('url(#sky)'), ground(128, '#3a4a24'), troop(R, 0, 50, 128, 6, '#1e2a14'), troop(R, 150, 200, 128, 6, '#1e2a14'),
    g('filter="url(#rim)"', [solid(trunk + branches + roots, '#2a2414')]),
    path(Array.from({ length: 60 }, () => { const x = between(R, 0, 200), y = between(R, 0, 60); return `M${r1(x)} ${r1(y)}q3 -4 6 0q-3 4 -6 0Z`; }).join(''), '#6ac83a'),
    stroke('M94 140v-40M106 136v-50M100 100v-60', 1, '#8ae85a', 'opacity=".6"'), rays(100, 40, 20, 100, 20, '#f0ffd0', 0.8, 0.3),
    sparkles(R, 30, 0, 0, 200, 126, '#f0ffd0', 2.2),
  ]);
}

/* ------------------------------------------------------------------ colorless */

/** C sorcery 0: a single brass gear turning on a stone plinth, a faint glow at its hub. */
export function sc0() {
  const R = rng(85000);
  return svg(defsC(), [
    rect('url(#sky)'), ground(124, '#2a2e36'), path('M80 124V108H120V124ZM76 108h48v-4H76Z', '#4a4e58', `stroke="${SIL}" stroke-width=".8"`),
    gear(100, 84, 16, 12), pool('h', 100, 84, 12, '#fff4c0', 0.7), ...[0, 1].map((k) => `<path d="M${84 - k * 6} ${74 - k * 4}a${20 + k * 6} ${20 + k * 6} 0 0 1 ${20 + k * 6} -${8 + k * 2}" fill="none" stroke="#e8eef8" stroke-width=".8" opacity="${0.6 - k * 0.2}"/>`).join(''),
    specks(R, 16, 0, 0, 200, 110, '#e8eef8', 0.3, 0.8),
  ]);
}

/** C sorcery 1: a tinker pinching the wind-up key in the back of a little brass songbird, seen cleanly in side profile with beak, eye and fanned tail, as it lifts off a workbench strewn with tools. */
export function sc1() {
  const R = rng(85001);
  const t = biped({ x: 62, ground: 126, h: 62, build: 1.0, stance: 0.6, armL: [-0.3, 1.1, -0.5, 2.1], armR: [1.0, 0.4, 2.2, 0.6] });
  const [kx, ky] = t.hands.R, bx = kx + 20, by = ky - 4;
  const bird = `<g transform="translate(${r1(bx)} ${r1(by)})"><path d="M-2 -2L-6 -18L4 -6Z" fill="url(#brass)" stroke="${SIL}" stroke-width=".5"/><path d="M-10 2Q-4 -6 6 -4Q12 -6 14 -2L20 -1L14 1Q10 6 0 6Q-6 6 -10 2Z" fill="url(#brass)" stroke="${SIL}" stroke-width=".6"/><path d="M-10 2L-20 -4L-18 2L-22 6L-16 6Z" fill="url(#brass)" stroke="${SIL}" stroke-width=".5"/><path d="M-16 -2l-4 -4M-17 2l-5 0M-16 5l-4 3" stroke="${SIL}" stroke-width=".4"/>${circ(11, -3, 1, SIL)}${gear(0, 1, 2.2, 6, '#e8c070')}<path d="M2 6v4M6 6v4" stroke="#8a6a2a" stroke-width=".8"/></g>`;
  return svg(defsC(), [
    rect('url(#sky)'), ground(126, '#2a2e36'), path('M84 126V108h80v18ZM80 104h88v4H80Z', '#3a3020', `stroke="${SIL}" stroke-width=".8"`),
    path('M130 104l10 -3l2 2l-10 3ZM150 104v-6h4v6ZM146 98h12v-2h-12Z', '#8a98b0'), gear(120, 101, 2.4, 6, '#e8c070'),
    g('filter="url(#rim)"', [fig(t), path(cowl(t, 1), SIL)]),
    bird, stroke(`M${r1(kx + 2)} ${r1(ky)}H${r1(bx - 10)}`, 1.2, '#c8a060'), path(`M${r1(kx + 4)} ${r1(ky - 4)}h3v8h-3Z`, '#c8a060'),
    stroke(`M${r1(bx)} ${r1(by + 12)}v6`, 0.6, '#e8eef8', 'stroke-dasharray="1 1.4"'),
    specks(R, 16, 0, 0, 200, 110, '#e8eef8', 0.3, 0.8),
  ]);
}

/** C sorcery 2: an artificer assembling a small iron golem at a workbench, sparks at its open chest. */
export function sc2() {
  const R = rng(85002);
  const a = biped({ x: 50, ground: 126, h: 62, build: 1.0, stance: 0.8, armL: [-0.3, 1.1, -0.5, 2.1], armR: [1.0, 0.2, 2.0, 0.2] });
  const g1 = biped({ x: 130, ground: 126, h: 54, build: 1.5, stance: 0.8, armL: [-0.4, 1.0, -0.6, 2.0], armR: [0.4, 1.0, 0.6, 2.0] });
  return svg(defsC(), [
    rect('url(#sky)'), ground(126, '#2a2e36'),
    g('filter="url(#rim)"', [fig(a), path(hoodOf(a), SIL), fig(g1), path(`M${r1(g1.head[0] - 5)} ${r1(g1.head[1] + 4)}V${r1(g1.head[1] - 5)}h10V${r1(g1.head[1] + 4)}Z`, SIL)]),
    `<rect x="${r1(g1.head[0] - 5)}" y="${r1(g1.shoulderY + 6)}" width="10" height="10" fill="#3a3e48" stroke="#c8a060"/>`, gear(g1.head[0], g1.shoulderY + 11, 3, 8, '#e8c070'),
    pool('sp', a.hands.R[0] + 4, a.hands.R[1], 10, '#fff4c0', 0.95), path(sparkle(a.hands.R[0] + 4, a.hands.R[1], 4), '#ffffff'),
    stroke(`M${r1(g1.head[0] - 3)} ${r1(g1.head[1] - 1)}h6`, 1.2, '#c8d8f0'),
    specks(R, 16, 0, 0, 200, 110, '#e8eef8', 0.3, 0.8),
  ]);
}

/** C sorcery 3: a dark brass engine driving two pistons whose connecting rods are pinned to the crank of a great flywheel, sharp jets of steam blasting sideways from its valves. */
export function sc3() {
  const R = rng(85003);
  const c = [160, 92], cr = 12;
  const p1 = [c[0] + cr * Math.cos(-0.9), c[1] + cr * Math.sin(-0.9)], p2 = [c[0] + cr * Math.cos(2.2), c[1] + cr * Math.sin(2.2)];
  return svg(defsC(), [
    rect('url(#sky)'), pool('w', 110, 90, 80, '#ffd890', 0.35), ground(126, '#2a2e36'),
    g('filter="url(#rim)"', [path('M20 126V76H96V126ZM30 76V56h12v20ZM60 76V50h12v26Z', '#1e1c18'), path('M96 80h34v14h-34ZM96 100h34v14h-34Z', '#2a2620'), `<circle cx="${c[0]}" cy="${c[1]}" r="26" fill="none" stroke="#1e1c18" stroke-width="6"/>`, path(`M${c[0] - 3} ${c[1] - 24}h6v48h-6ZM${c[0] - 24} ${c[1] - 3}h48v6h-48Z`, '#1e1c18')]),
    stroke('M20 90H96M20 110H96', 0.8, '#c8a060', 'opacity=".7"'), ...[30, 50, 70, 90].flatMap((x) => [84, 118].map((y) => circ(x, y, 1, '#c8a060'))).join(''),
    path('M124 82h10v10h-10ZM124 102h10v10h-10Z', '#c8a060', `stroke="${SIL}" stroke-width=".6"`),
    stroke(`M134 87L${r1(p1[0])} ${r1(p1[1])}M134 107L${r1(p2[0])} ${r1(p2[1])}`, 3, '#c8a060'), circ(p1[0], p1[1], 3, '#e8c070'), circ(p2[0], p2[1], 3, '#e8c070'), circ(c[0], c[1], 5, '#c8a060'), stroke(`M${r1(p1[0])} ${r1(p1[1])}L${c[0]} ${c[1]}L${r1(p2[0])} ${r1(p2[1])}`, 2.4, '#c8a060'),
    path('M20 86L0 80L6 86L-4 92L20 94ZM96 96L112 90L106 96L116 102L96 102Z', '#ffffff', 'opacity=".9" filter="url(#glow)"'), path('M20 88L4 84L10 88L2 92L20 92ZM96 97L108 93L104 97L110 100L96 100Z', '#ffffff'),
    path(cloud(36, 46, 7) + cloud(66, 40, 7), '#c8ccd8', 'opacity=".6"'),
    specks(R, 16, 0, 0, 200, 110, '#e8eef8', 0.3, 0.8),
  ]);
}

/** C sorcery 4: a carved stone obelisk raising itself upright out of the ground, runes lighting one by one. */
export function sc4() {
  const R = rng(85004);
  const runes = 'M98 50h4M97 60l3 3 3 -3M98 72h4M100 68v8M97 86l6 4M98 100h4';
  return svg(defsC(), [
    rect('url(#sky)'), ground(124, '#2a2e36'),
    `<g transform="rotate(-12 100 124)">${path('M92 124L95 36L100 28L105 36L108 124Z', '#4a4e58', `stroke="${SIL}" stroke-width="1"`)}${stroke(runes, 1.4, '#c8d8f0', 'filter="url(#glow)"')}${stroke(runes, 0.6, '#ffffff')}</g>`,
    path('M70 124l10 -8 8 8ZM112 124l8 -10 12 10Z', '#3a3e48'), ...[[80, 110], [120, 106], [96, 104]].map(([x, y]) => path(`M${x} ${y}l4 -2 2 4 -4 2Z`, '#4a4e58')).join(''),
    path(cloud(80, 120, 12) + cloud(120, 120, 14), '#8a8e98', 'opacity=".5"'),
    specks(R, 16, 0, 0, 200, 110, '#e8eef8', 0.3, 0.8),
  ]);
}

/** C sorcery 5: a great mechanical walker towering in scaffolding on long plated legs with knee joints and broad feet, workers riveting them in bright showers of sparks. */
export function sc5() {
  const R = rng(85005);
  const leg = (x, d) => path(`M${x} 52L${x + d * 10} 86L${x - d * 2} 120L${x - d * 8} 120L${x - d * 8} 126H${x + d * 14}L${x + d * 12} 120L${x + d * 4} 120L${x + d * 18} 86L${x + d * 10} 52Z`, '#3a3e48', `stroke="${SIL}" stroke-width="1"`) + circ(x + d * 14, 86, 5, '#5a5e68') + circ(x + d * 5, 52, 4, '#5a5e68') + stroke(`M${x + d * 3} 62h${d * 10}M${x + d * 6} 74h${d * 10}M${x + d * 4} 98h${d * 10}M${x + d * 1} 110h${d * 10}`, 0.7, '#6a6e78');
  return svg(defsC(), [
    rect('url(#sky)'), ground(128, '#2a2e36'), pool('lamp', 100, 60, 80, '#ffd890', 0.3),
    path('M64 20H136V52H64ZM86 20V10H114V20Z', '#3a3e48', `stroke="${SIL}" stroke-width="1"`), stroke('M64 30H136M64 42H136M100 20V52', 0.8, '#5a5e68'), `<rect x="92" y="13" width="16" height="4" fill="#ff8a3a"/>`,
    leg(74, -1), leg(126, 1),
    stroke('M30 128V20M170 128V20M30 40H170M30 90H170', 1, '#6a5a3a'),
    ...[[48, 90, 16], [154, 90, 16], [44, 40, 14]].map(([x, y, h]) => fig(biped({ x, ground: y, h, armL: [-0.3, 1.1, -0.5, 2.1], armR: [0.9, 0.0, 1.6, 0.2] }))).join(''),
    ...[[58, 84], [146, 84], [56, 34]].map(([x, y]) => pool(`w${x}`, x, y, 10, '#fff4c0', 0.95) + path(sparkle(x, y, 4), '#ffffff') + stroke(Array.from({ length: 6 }, (_, i) => { const t = 0.4 + i * 0.4; return `M${x} ${y}l${r1(Math.cos(t) * 8)} ${r1(Math.sin(t) * 8)}`; }).join(''), 0.6, '#ffd08a')).join(''),
    path('M32 20l-6 6h12ZM168 20l6 6h-12Z', '#ffd890'), pool('l1', 32, 28, 16, '#ffd890', 0.6), pool('l2', 168, 28, 16, '#ffd890', 0.6),
    specks(R, 20, 30, 10, 170, 120, '#ffd08a', 0.3, 0.8),
  ]);
}

/** C sorcery 6: a great clockwork orrery of brass rings and glowing planets spinning above a dark observatory. */
export function sc6() {
  const R = rng(85006);
  return svg(defsC(), [
    rect('url(#sky)'), ground(124, '#2a2e36'), path('M70 124V100a30 30 0 0 1 60 0V124Z', '#1e2028'),
    ...[[0, 60, 20], [30, 50, 14], [-30, 40, 10]].map(([a, rx, ry]) => `<ellipse cx="100" cy="60" rx="${rx}" ry="${ry}" fill="none" stroke="url(#brass)" stroke-width="2" transform="rotate(${a} 100 60)"/>`).join(''),
    circ(100, 60, 8, '#fff4c0', 'filter="url(#glow)"'), circ(100, 60, 6, '#ffe08a'),
    ...[[160, 60, 4, '#8ac8ff'], [70, 34, 3, '#ff8a6a'], [120, 82, 3, '#c8ff8a']].map(([x, y, r, c]) => circ(x, y, r, c)).join(''),
    stroke('M100 68V100', 2, '#c8a060'), gear(100, 100, 6, 10),
    specks(R, 40, 0, 0, 200, 110, '#e8eef8', 0.3, 0.8),
  ]);
}

/** C sorcery 7: a colossal iron construct marching through a ruined city, buildings crumbling around its feet. */
export function sc7() {
  const R = rng(85007);
  const c = biped({ x: 100, ground: 132, h: 120, build: 1.7, stance: 1.4, armL: [-0.6, 1.0, -1.0, 2.0], armR: [0.6, 1.0, 1.0, 2.0] });
  return svg(defsC(), [
    rect('url(#sky)'), path(cloud(40, 30, 40) + cloud(160, 30, 40), '#4a4e58', 'opacity=".6" filter="url(#smoke)"'),
    g('filter="url(#rim)"', [`<g fill="#2a2e36">${c.far}${c.near}</g>`, path(`M${r1(c.head[0] - 8)} ${r1(c.head[1] + 6)}V${r1(c.head[1] - 8)}h16V${r1(c.head[1] + 6)}Z`, '#2a2e36')]),
    `<rect x="${r1(c.head[0] - 6)}" y="${r1(c.head[1] - 2)}" width="12" height="3" fill="#ff6a3a"/>`, circ(c.head[0], c.shoulderY + 16, 6, '#fff4c0', 'filter="url(#glow)"'),
    ground(130, '#2a2e36'), path('M0 130V110h12v-8h8v8h12V130ZM160 130V106h14v-10l6 -6 6 6v10h14V130Z', '#1a1c22'),
    ...[[40, 100], [56, 112], [150, 96], [140, 110]].map(([x, y], i) => path(`M${x} ${y}h6v5h-6Z`, '#3a3e48', `transform="rotate(${i * 30} ${x} ${y})"`)).join(''),
    specks(R, 30, 0, 0, 200, 120, '#e8eef8', 0.3, 0.8),
  ]);
}

/** C sorcery 8+: a vast portal of interlocking iron rings turning open in the sky onto a starry void. */
export function sc8() {
  const R = rng(85008);
  return svg(defsC(), [
    rect('url(#sky)'), ground(126, '#2a2e36'),
    `<circle cx="100" cy="62" r="42" fill="#06060e"/>`, specks(R, 40, 66, 28, 134, 96, '#ffffff', 0.3, 1),
    ...[[0, 44], [60, 50], [-60, 50]].map(([a, r]) => `<ellipse cx="100" cy="62" rx="${r}" ry="${r * 0.4}" fill="none" stroke="url(#steel)" stroke-width="4" transform="rotate(${a} 100 62)"/>`).join(''),
    `<circle cx="100" cy="62" r="46" fill="none" stroke="url(#brass)" stroke-width="5"/>`, ...Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return circ(100 + Math.cos(a) * 46, 62 + Math.sin(a) * 46, 2, '#5a4a2a'); }).join(''),
    beam(100, 100, 100, 126, 20, 60, '#c8d8f0', 0.25), troop(R, 0, 70, 126, 10, '#14161c'), troop(R, 130, 200, 126, 10, '#14161c'),
    specks(R, 20, 0, 0, 200, 120, '#e8eef8', 0.3, 0.8),
  ]);
}
